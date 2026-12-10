-- Clienti: modalità "con coach" / "autonomo", storico collegamenti, codice coach, abbonamenti clienti autonomi.
-- Idempotente, nessun DROP di dati. I dati restano sempre del cliente: scollegarsi non cancella nulla.

-- 1) modalità esplicita sul profilo cliente
alter table public.profiles add column if not exists mode text check (mode in ('coach', 'solo'));
update public.profiles set mode = case when pro_id is not null then 'coach' else 'solo' end
where role = 'client' and mode is null;

-- 2) storico collegamenti cliente <-> coach
create table if not exists public.coach_links (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by text check (ended_by in ('client', 'pro', 'system'))
);
create unique index if not exists coach_links_active_uq on public.coach_links (client_id) where status = 'active';
create index if not exists coach_links_pro_idx on public.coach_links (pro_id, status);
insert into public.coach_links (client_id, pro_id, started_at)
select id, pro_id, created_at from public.profiles where role = 'client' and pro_id is not null
on conflict do nothing;
alter table public.coach_links enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'coach_links' and policyname = 'collegamenti: cliente legge i suoi') then
    create policy "collegamenti: cliente legge i suoi" on public.coach_links for select to authenticated using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'coach_links' and policyname = 'collegamenti: coach legge i suoi') then
    create policy "collegamenti: coach legge i suoi" on public.coach_links for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'coach_links' and policyname = 'collegamenti: owner tutto') then
    create policy "collegamenti: owner tutto" on public.coach_links for all to authenticated using (public.is_owner()) with check (public.is_owner()); end if;
end $$;
grant select on public.coach_links to authenticated;

-- 3) abbonamento piattaforma del cliente autonomo
create table if not exists public.client_app_subs (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  plan text not null default 'base' check (plan in ('base', 'plus')),
  status text not null default 'pending' check (status in ('trial', 'active', 'pending', 'expired', 'canceled')),
  period text not null default 'mese' check (period in ('mese', 'anno')),
  trial_end timestamptz, current_end timestamptz, grace_until timestamptz,
  trial_used boolean not null default false,
  requested_at timestamptz, updated_at timestamptz not null default now()
);
alter table public.client_app_subs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'client_app_subs' and policyname = 'abbonamento cliente: il mio') then
    create policy "abbonamento cliente: il mio" on public.client_app_subs for select to authenticated using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'client_app_subs' and policyname = 'abbonamento cliente: owner tutto') then
    create policy "abbonamento cliente: owner tutto" on public.client_app_subs for all to authenticated using (public.is_owner()) with check (public.is_owner()); end if;
end $$;
grant select on public.client_app_subs to authenticated;

-- pagamenti: il pagante può essere un cliente autonomo
alter table public.payments add column if not exists client_id uuid references public.profiles(id) on delete set null;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'payments' and policyname = 'pagamenti cliente: i miei') then
    create policy "pagamenti cliente: i miei" on public.payments for select to authenticated using (client_id = auth.uid()); end if;
end $$;

-- 4) listino clienti (modificabile dall'owner in Abbonamento > Admin)
insert into public.price_list (k, v) values
 ('client_plans', '{"trial_days":14,"plans":[
   {"id":"base","name":"Autonomo Base","month":4.99,"year":49,"ai":false,"features":["Diario alimentare e progressi","Schede tue da modelli e libreria esercizi","Ricette e libreria alimenti","Storico completo dei tuoi dati"]},
   {"id":"plus","name":"Autonomo Plus","month":9.99,"year":99,"ai":true,"features":["Tutto Autonomo Base","Assistente AI (Coach AI)","Piani e ricette generati/adattati con AI","Adattamenti automatici delle schede"]}
 ]}'::jsonb)
on conflict (k) do nothing;

create or replace function public.client_price(p_plan text, p_period text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare val numeric; raw text;
begin
  begin
    select case when p_period = 'anno' then x->>'year' else x->>'month' end into raw
      from public.price_list pl, jsonb_array_elements(pl.v->'plans') x
     where pl.k = 'client_plans' and x->>'id' = p_plan
     limit 1;
    val := nullif(btrim(coalesce(raw, '')), '')::numeric;
  exception when others then
    val := null;
  end;
  if val is not null then return val; end if;
  return case p_plan
           when 'base' then case when p_period = 'anno' then 49 else 4.99 end
           when 'plus' then case when p_period = 'anno' then 99 else 9.99 end
           else 0 end;
end $$;
revoke execute on function public.client_price(text, text) from public, anon;
grant execute on function public.client_price(text, text) to authenticated;

-- piano effettivo del cliente: coach | base | plus | grace | none (+ AI sì/no)
create or replace function public.client_effective(p uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; s public.client_app_subs; plan text; ai boolean := false; cname text;
begin
  select * into me from public.profiles where id = p;
  if me.id is null or me.role <> 'client' then return null; end if;
  select name into cname from public.profiles where id = me.pro_id;
  if me.pro_id is not null and exists (select 1 from public.coach_links where client_id = p and status = 'active') then
    plan := 'coach';
    ai := coalesce((select is_owner from public.profiles where id = me.pro_id), false)
       or exists (select 1 from public.pro_subs ps where ps.pro_id = coalesce((select owner_id from public.team_members t where t.member_id = me.pro_id and t.status = 'active' limit 1), me.pro_id)
                  and ps.status = 'active' and (ps.current_end is null or ps.current_end > now())
                  and (ps.tier in ('pro', 'studio', 'team') or 'ai' = any(coalesce(ps.addons, '{}'))));
  else
    select * into s from public.client_app_subs where client_id = p;
    if s.client_id is not null and s.status in ('trial', 'active') and (s.current_end is null or s.current_end > now()) then
      plan := s.plan; ai := (s.plan = 'plus');
    elsif s.client_id is not null and s.grace_until is not null and s.grace_until > now() then
      plan := 'grace';
    else
      plan := 'none';
    end if;
  end if;
  return jsonb_build_object('mode', case when plan = 'coach' then 'coach' else 'solo' end, 'plan', plan, 'ai', ai,
    'coach_id', me.pro_id, 'coach_name', cname,
    'sub', case when s.client_id is null then null else jsonb_build_object('plan', s.plan, 'status', s.status, 'period', s.period,
      'trial_end', s.trial_end, 'current_end', s.current_end, 'grace_until', s.grace_until, 'trial_used', s.trial_used, 'requested_at', s.requested_at) end);
end $$;
revoke execute on function public.client_effective(uuid) from public, anon, authenticated;

-- 5) codice coach: anteprima, collegamento, scollegamento, rigenerazione
create or replace function public.coach_by_code(code_in text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'name', name) from public.profiles
  where role = 'pro' and code = upper(trim(coalesce(code_in, ''))) limit 1
$$;
revoke execute on function public.coach_by_code(text) from public, anon;
grant execute on function public.coach_by_code(text) to authenticated;

create or replace function public.link_coach(code_in text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p uuid; pname text; cur uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then raise exception 'Solo i clienti possono collegarsi a un coach'; end if;
  select id, name into p, pname from public.profiles where role = 'pro' and code = upper(trim(coalesce(code_in, '')));
  if p is null then raise exception 'Codice non valido'; end if;
  select pro_id into cur from public.profiles where id = auth.uid();
  if cur is distinct from p then
    update public.coach_links set status = 'ended', ended_at = now(), ended_by = 'client'
    where client_id = auth.uid() and status = 'active';
    insert into public.coach_links (client_id, pro_id) values (auth.uid(), p);
    update public.profiles set pro_id = p, mode = 'coach' where id = auth.uid();
  end if;
  return jsonb_build_object('id', p, 'name', pname, 'effective', public.client_effective(auth.uid()));
end $$;
revoke execute on function public.link_coach(text) from public, anon;
grant execute on function public.link_coach(text) to authenticated;

-- compatibilità: join_coach (già usato in registrazione e chat) passa dal nuovo collegamento con storico
create or replace function public.join_coach(code_in text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.link_coach(code_in);
  return (r->>'id')::uuid;
end $$;
revoke execute on function public.join_coach(text) from public, anon;
grant execute on function public.join_coach(text) to authenticated;

create or replace function public.unlink_coach() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then raise exception 'Solo i clienti possono scollegarsi'; end if;
  update public.coach_links set status = 'ended', ended_at = now(), ended_by = 'client'
  where client_id = auth.uid() and status = 'active';
  update public.profiles set pro_id = null, mode = 'solo' where id = auth.uid();
  -- periodo di grazia: 30 giorni per scegliere un altro coach o un piano autonomo, dati sempre leggibili
  insert into public.client_app_subs (client_id, grace_until) values (auth.uid(), now() + interval '30 days')
  on conflict (client_id) do update set grace_until = greatest(coalesce(public.client_app_subs.grace_until, now()), now() + interval '30 days'), updated_at = now()
  where public.client_app_subs.status not in ('trial', 'active');
  return public.client_effective(auth.uid());
end $$;
revoke execute on function public.unlink_coach() from public, anon;
grant execute on function public.unlink_coach() to authenticated;

create or replace function public.regen_my_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'pro') then raise exception 'Solo i professionisti hanno un codice coach'; end if;
  loop
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.profiles where code = c);
  end loop;
  update public.profiles set code = c where id = auth.uid();
  return c;
end $$;
revoke execute on function public.regen_my_code() from public, anon;
grant execute on function public.regen_my_code() to authenticated;

-- 6) scelta del piano autonomo (prova 14 giorni immediata; poi attivazione owner, come per i professionisti)
create or replace function public.set_client_plan(p_plan text, p_period text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles; s public.client_app_subs; td int;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.role <> 'client' then raise exception 'Solo i clienti possono scegliere un piano autonomo'; end if;
  if me.pro_id is not null then raise exception 'Sei collegato a un coach: il piano autonomo serve quando usi l''app da solo'; end if;
  if p_plan not in ('base', 'plus') then raise exception 'Piano non valido'; end if;
  if coalesce(p_period, 'mese') not in ('mese', 'anno') then raise exception 'Periodo non valido'; end if;
  select * into s from public.client_app_subs where client_id = me.id;
  select coalesce((v->>'trial_days')::int, 14) into td from public.price_list where k = 'client_plans';
  if s.client_id is null or not s.trial_used then
    insert into public.client_app_subs (client_id, plan, status, period, trial_end, current_end, trial_used, requested_at)
    values (me.id, p_plan, 'trial', coalesce(p_period, 'mese'), now() + make_interval(days => td), now() + make_interval(days => td), true, now())
    on conflict (client_id) do update set plan = excluded.plan, status = 'trial', period = excluded.period,
      trial_end = excluded.trial_end, current_end = excluded.current_end, trial_used = true, requested_at = now(), updated_at = now();
  else
    update public.client_app_subs set plan = p_plan, period = coalesce(p_period, 'mese'),
      status = case when status in ('trial', 'active') and (current_end is null or current_end > now()) then status else 'pending' end,
      requested_at = now(), updated_at = now() where client_id = me.id;
  end if;
  return public.client_effective(me.id);
end $$;
revoke execute on function public.set_client_plan(text, text) from public, anon;
grant execute on function public.set_client_plan(text, text) to authenticated;

create or replace function public.admin_set_client(p_client uuid, p_action text, p_days int default 30) returns void
language plpgsql security definer set search_path = public as $$
declare s public.client_app_subs; amt numeric;
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
  if p_days is null or p_days < 1 or p_days > 400 then raise exception 'giorni non validi'; end if;
  insert into public.client_app_subs (client_id) values (p_client) on conflict (client_id) do nothing;
  if p_action = 'activate' then
    update public.client_app_subs set status = 'active', current_end = greatest(coalesce(current_end, now()), now()) + make_interval(days => p_days), updated_at = now() where client_id = p_client
    returning * into s;
    amt := case when p_days >= 360 then public.client_price(s.plan, 'anno') else round(public.client_price(s.plan, 'mese') * p_days / 30.0, 2) end;
    if amt > 0 then insert into public.payments (pro_id, client_id, kind, amount_cents, period_start, period_end, note)
      values (p_client, p_client, 'client_sub', round(amt * 100)::int, now(), now() + make_interval(days => p_days), 'Abbonamento cliente autonomo ' || s.plan || ' ' || p_days || ' giorni (prezzo di listino)'); end if;
  elsif p_action = 'expire' then
    update public.client_app_subs set status = 'expired', updated_at = now() where client_id = p_client;
  else raise exception 'azione non valida'; end if;
end $$;
revoke execute on function public.admin_set_client(uuid, text, int) from public, anon;
grant execute on function public.admin_set_client(uuid, text, int) to authenticated;

-- 7) my_plan e ai_plan_ok conoscono le modalità cliente
create or replace function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pid uuid; s public.pro_subs; t public.team_members; own public.pro_subs; owner_name text; ncl int; isown boolean; eff jsonb;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then return null; end if;
  pid := case when me.role = 'pro' then me.id else me.pro_id end;
  isown := coalesce(me.is_owner, false); -- SOLO il proprietario in persona: mai ereditato dal coach (blindatura Area Owner 2026-12-10)
  eff := case when me.role = 'client' then public.client_effective(me.id) else null end;
  if pid is null then return jsonb_build_object('role', me.role, 'owner', isown, 'modules', to_jsonb(array['training','nutrition']),
    'mode', eff->>'mode', 'cplan', eff->>'plan', 'cai', coalesce((eff->>'ai')::boolean, false), 'coach', null, 'csub', eff->'sub'); end if;
  select * into s from public.pro_subs where pro_id = pid;
  select * into t from public.team_members where member_id = pid and status = 'active' limit 1;
  if t.id is not null then
    select * into own from public.pro_subs where pro_id = t.owner_id;
    select name into owner_name from public.profiles where id = t.owner_id;
  end if;
  select count(*) into ncl from public.profiles where pro_id = pid and role = 'client';
  return jsonb_build_object(
    'role', me.role, 'owner', isown,
    'code', (select code from public.profiles where id = pid),
    'modules', to_jsonb(public.pro_modules(pid)),
    'mode', eff->>'mode', 'cplan', eff->>'plan', 'cai', coalesce((eff->>'ai')::boolean, false),
    'coach', case when me.role = 'client' then jsonb_build_object('id', eff->>'coach_id', 'name', eff->>'coach_name') else null end,
    'csub', eff->'sub',
    'brand', case when coalesce((own.brand->>'on')::boolean, (s.brand->>'on')::boolean, false)
                  then coalesce(case when t.id is not null then own.brand end, s.brand) else null end,
    'team', case when t.id is null then null else jsonb_build_object('owner', owner_name, 'billing', t.billing, 'id', t.id) end,
    'sub', case when me.role = 'pro' then jsonb_build_object('status', s.status, 'trial_end', s.trial_end, 'current_end', s.current_end,
             'tier', s.tier, 'addons', to_jsonb(s.addons), 'modules', to_jsonb(s.modules), 'modules_set', s.modules_set,
             'nut_decl', s.nut_decl, 'featured_until', s.featured_until, 'requested_at', s.requested_at, 'clients', ncl,
             'brand', s.brand) else null end);
end $$;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

create or replace function public.ai_plan_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pro uuid; adm text;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) then return true; end if;
  if me.role = 'client' and me.pro_id is null then
    return coalesce((public.client_effective(me.id)->>'ai')::boolean, false);
  end if;
  pro := case when me.role = 'pro' then me.id else me.pro_id end;
  if pro is null then return false; end if;
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  select v into adm from public.push_cfg where k = 'admin_id';
  if adm is not null and (adm = pro::text or adm = me.id::text) then return true; end if;
  pro := coalesce((select owner_id from public.team_members t where t.member_id = pro and t.status = 'active' limit 1), pro);
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  if adm is not null and adm = pro::text then return true; end if;
  return exists (select 1 from public.pro_subs s where s.pro_id = pro and s.status = 'active'
                 and (s.current_end is null or s.current_end > now())
                 and (s.tier in ('pro', 'studio', 'team') or 'ai' = any(coalesce(s.addons, '{}'))));
end $$;
revoke execute on function public.ai_plan_ok() from public, anon;
grant execute on function public.ai_plan_ok() to authenticated;

-- 8) registrazione: il collegamento col codice crea anche lo storico; senza codice il cliente nasce autonomo
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','client');
        c text; p uuid;
begin
  if r not in ('client','pro') then r := 'client'; end if;
  if r = 'pro' then
    loop
      c := upper(substr(md5(random()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where code = c);
    end loop;
  else
    select id into p from public.profiles
      where role = 'pro' and code = upper(trim(coalesce(new.raw_user_meta_data->>'coach','')));
  end if;
  insert into public.profiles (id, role, name, code, pro_id, mode)
  values (new.id, r, coalesce(new.raw_user_meta_data->>'name',''), c, p, case when r = 'client' then case when p is null then 'solo' else 'coach' end end);
  if r = 'client' and p is not null then
    insert into public.coach_links (client_id, pro_id) values (new.id, p);
  end if;
  return new;
end $$;

-- 9) schede e log del cliente autonomo (pro_id = se stesso): crea, modifica ed esegue le sue schede
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'workouts' and policyname = 'schede: autonomo') then
    create policy "schede: autonomo" on public.workouts for all to authenticated
      using (client_id = auth.uid() and pro_id = auth.uid()) with check (client_id = auth.uid() and pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'workout_logs' and policyname = 'log: autonomo') then
    create policy "log: autonomo" on public.workout_logs for insert to authenticated
      with check (client_id = auth.uid() and pro_id = auth.uid()); end if;
end $$;

-- 10) Area Owner: clienti divisi con coach / autonomi, entrate clienti nel MRR
create or replace function public.owner_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  return jsonb_build_object(
    'pros', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'created_at', p.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'owner', coalesce(p.is_owner, false), 'status', s.status, 'tier', s.tier, 'modules', to_jsonb(s.modules), 'addons', to_jsonb(s.addons),
        'trial_end', s.trial_end, 'current_end', s.current_end, 'featured_until', s.featured_until, 'requested_at', s.requested_at,
        'monthly', public.pro_monthly_price(p.id), 'code', p.code,
        'clients', (select count(*) from public.profiles c where c.pro_id = p.id and c.role = 'client'),
        'team_of', (select o.name from public.team_members t join public.profiles o on o.id = t.owner_id where t.member_id = p.id and t.status = 'active' limit 1)) x
      from public.profiles p left join public.pro_subs s on s.pro_id = p.id left join auth.users u on u.id = p.id where p.role = 'pro') q),
    'clients', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'created_at', p.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'pro_id', p.pro_id, 'pro_name', (select name from public.profiles where id = p.pro_id),
        'mode', (public.client_effective(p.id)->>'mode'), 'cplan', (public.client_effective(p.id)->>'plan'),
        'csub', (select jsonb_build_object('plan', cs.plan, 'status', cs.status, 'period', cs.period, 'trial_end', cs.trial_end, 'current_end', cs.current_end, 'grace_until', cs.grace_until, 'requested_at', cs.requested_at)
                 from public.client_app_subs cs where cs.client_id = p.id),
        'links', (select count(*) from public.coach_links l where l.client_id = p.id),
        'sub', (select jsonb_build_object('name', cs.name, 'price', cs.price, 'period', cs.period, 'status', cs.status, 'end_date', cs.end_date)
                from public.client_subs cs where cs.client_id = p.id order by (cs.status = 'active') desc, cs.created_at desc limit 1)) x
      from public.profiles p left join auth.users u on u.id = p.id where p.role = 'client') q2));
end $$;
revoke execute on function public.owner_users() from public, anon;
grant execute on function public.owner_users() to authenticated;

create or replace function public.owner_billing(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 400)); t0 timestamptz := now() - make_interval(days => d); t1 timestamptz := now() - make_interval(days => 2 * d);
  pmrr numeric; cmrr numeric;
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into pmrr from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now());
  -- MRR clienti: solo autonomi paganti (esclusi i clienti con coach attivo: accesso incluso)
  select coalesce(sum(case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end), 0) into cmrr
    from public.client_app_subs cs
    join public.profiles cp on cp.id = cs.client_id
    where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
      and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'));
  return jsonb_build_object(
    'days', d, 'at', now(),
    'mrr', pmrr + cmrr, 'mrr_pros', pmrr, 'mrr_clients', cmrr,
    'active_subs', (select count(*) from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) and not coalesce((select is_owner from public.profiles where id = s.pro_id), false)),
    'trial_subs', (select count(*) from public.pro_subs where status = 'trial'),
    'by_tier', (select coalesce(jsonb_agg(x order by x->>'n' desc), '[]') from (
      select jsonb_build_object('tier', s.tier, 'n', count(*), 'mrr', coalesce(sum(public.pro_monthly_price(s.pro_id)), 0)) x
      from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) group by s.tier) q),
    'clients', jsonb_build_object(
      'with_coach', (select count(*) from public.profiles where role = 'client' and pro_id is not null),
      'solo', (select count(*) from public.profiles where role = 'client' and pro_id is null),
      'coach_included', (select count(*) from public.client_app_subs cs join public.profiles cp on cp.id = cs.client_id
        where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
          and cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active')),
      'by_plan', (select coalesce(jsonb_agg(x order by x->>'plan'), '[]') from (
        select jsonb_build_object('plan', cs.plan, 'n', count(*), 'trial', count(*) filter (where cs.status = 'trial'),
          'mrr', coalesce(sum(case when cs.status = 'active' then (case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end) else 0 end), 0)) x
        from public.client_app_subs cs
        join public.profiles cp on cp.id = cs.client_id
        where cs.status in ('trial', 'active') and (cs.current_end is null or cs.current_end > now())
          and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'))
        group by cs.plan) q3),
      'pending', (select count(*) from public.client_app_subs where status = 'pending'),
      'grace', (select count(*) from public.client_app_subs where grace_until > now() and status not in ('trial', 'active'))),
    'revenue', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t0),
    'revenue_prev', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t1 and paid_at < t0),
    'new_pros', (select count(*) from public.profiles where role = 'pro' and created_at >= t0),
    'new_clients', (select count(*) from public.profiles where role = 'client' and created_at >= t0),
    'churn', (select count(*) from public.pro_subs where status in ('expired', 'canceled') and updated_at >= t0),
    'expiring_7d', (select count(*) from public.pro_subs where status in ('trial', 'active') and coalesce(current_end, trial_end) between now() and now() + interval '7 days'),
    'payments', (select coalesce(jsonb_agg(x order by x->>'paid_at' desc), '[]') from (
      select jsonb_build_object('id', pay.id, 'kind', pay.kind, 'pro_name', (select name from public.profiles where id = coalesce(pay.client_id, pay.pro_id)), 'amount', pay.amount_cents / 100.0,
        'currency', pay.currency, 'status', pay.status, 'source', pay.source, 'paid_at', pay.paid_at, 'note', pay.note) x
      from public.payments pay order by pay.paid_at desc limit 20) q2),
    'client_packages', jsonb_build_object(
      'active', (select count(*) from public.client_subs where lower(btrim(status)) = 'active'),
      'monthly_equiv', (select coalesce(sum(price * case lower(btrim(period)) when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end), 0)
                        from public.client_subs where lower(btrim(status)) = 'active' and price is not null),
      'one_time_n', (select count(*) from public.client_subs where lower(btrim(status)) = 'active' and lower(btrim(period)) = 'una tantum'),
      'one_time_total', (select coalesce(sum(price), 0) from public.client_subs where lower(btrim(status)) = 'active' and lower(btrim(period)) = 'una tantum' and price is not null),
      'pending', (select count(*) from public.client_subs where lower(btrim(status)) = 'pending'),
      'paused', (select count(*) from public.client_subs where lower(btrim(status)) = 'paused')));
end $$;
revoke execute on function public.owner_billing(int) from public, anon;
grant execute on function public.owner_billing(int) to authenticated;

-- verifica finale
select (select count(*) from public.profiles where role = 'client' and mode = 'coach') as clienti_con_coach,
       (select count(*) from public.profiles where role = 'client' and mode = 'solo') as clienti_autonomi,
       (select count(*) from public.coach_links where status = 'active') as collegamenti_attivi,
       (select count(*) from public.client_app_subs) as abbonamenti_clienti,
       (select count(*) from public.profiles where role = 'pro' and code is not null) as codici_coach;
