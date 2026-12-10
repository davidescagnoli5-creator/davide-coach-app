-- Blindatura Area Owner (2026-12-10, richiesta Davide): l'Area Owner deve averla SOLO
-- Davide nel suo account personale da professionista. Nessun altro utente — clienti
-- classici, clienti autonomi e altri professionisti — deve vederla o accedervi,
-- né da interfaccia né chiamando direttamente le funzioni.
-- Idempotente: nessun DROP di dati, nessuna cifra cambiata.
--
-- Difetto corretto: my_plan() restituiva owner=true anche ai clienti il cui coach è
-- il proprietario (ereditarietà sul campo 'owner'), quindi i clienti di Davide
-- vedevano la voce "Area Owner" nel menu. Ora 'owner' = solo is_owner del proprio
-- profilo; moduli e AI dei clienti del proprietario restano inclusi tramite
-- pro_modules / client_effective / ai_plan_ok (invariati).

-- 1) proprietari: i due account di Davide + amministratore configurato
update public.profiles set is_owner = true
where id = (select v::uuid from public.push_cfg where k = 'admin_id' and v ~ '^[0-9a-f-]{36}$')
   or id in (select id from auth.users where lower(email) in ('dsmultiverse26@gmail.com', 'davidescagnoli5@gmail.com'));

-- 2) is_owner() / is_admin(): solo il proprietario in persona
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_owner from public.profiles where id = auth.uid()), false)
      or exists (select 1 from public.push_cfg where k = 'admin_id' and v = auth.uid()::text)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_owner()
$$;
revoke execute on function public.is_owner() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- 3) il flag is_owner non è modificabile dagli utenti (né via colonna né via trigger)
revoke update (is_owner) on public.profiles from anon, authenticated;
create or replace function public.protect_is_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_owner is distinct from old.is_owner and auth.uid() is not null then
    raise exception 'is_owner non modificabile';
  end if;
  return new;
end $$;
drop trigger if exists profiles_protect_is_owner on public.profiles;
create trigger profiles_protect_is_owner before update on public.profiles
  for each row execute function public.protect_is_owner();

-- 4) my_plan: 'owner' solo per il proprietario in persona (base account-enterprise)
create or replace function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pid uuid; s public.pro_subs; t public.team_members; own public.pro_subs; owner_name text; ncl int; isown boolean; eff jsonb; atype text; comp jsonb;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then return null; end if;
  pid := case when me.role = 'pro' then me.id else me.pro_id end;
  isown := coalesce(me.is_owner, false); -- SOLO il proprietario in persona: mai ereditato dal coach
  eff := case when me.role = 'client' then public.client_effective(me.id) else null end;
  if pid is null then return jsonb_build_object('role', me.role, 'owner', isown, 'modules', to_jsonb(array['training','nutrition']),
    'mode', eff->>'mode', 'cplan', eff->>'plan', 'cai', coalesce((eff->>'ai')::boolean, false), 'coach', null, 'csub', eff->'sub',
    'account_type', 'singolo', 'company', null); end if;
  select * into s from public.pro_subs where pro_id = pid;
  select * into t from public.team_members where member_id = pid and status = 'active' limit 1;
  if t.id is not null then
    select * into own from public.pro_subs where pro_id = t.owner_id;
    select name into owner_name from public.profiles where id = t.owner_id;
  end if;
  select count(*) into ncl from public.profiles where pro_id = pid and role = 'client';
  select coalesce(account_type, 'singolo'),
         case when coalesce(account_type, 'singolo') = 'enterprise'
              then jsonb_build_object('name', company_name, 'logo', company_logo, 'desc', company_desc, 'site', company_site,
                                      'seats', public.enterprise_seats(pid)) end
    into atype, comp from public.profiles where id = pid;
  return jsonb_build_object(
    'role', me.role, 'owner', isown,
    'code', (select code from public.profiles where id = pid),
    'modules', to_jsonb(public.pro_modules(pid)),
    'mode', eff->>'mode', 'cplan', eff->>'plan', 'cai', coalesce((eff->>'ai')::boolean, false),
    'coach', case when me.role = 'client' then jsonb_build_object('id', eff->>'coach_id', 'name', eff->>'coach_name') else null end,
    'csub', eff->'sub',
    'account_type', atype, 'company', comp,
    'brand', case when coalesce((own.brand->>'on')::boolean, (s.brand->>'on')::boolean, false)
                  then coalesce(case when t.id is not null then own.brand end, s.brand) else null end,
    'team', case when t.id is null then null else jsonb_build_object('owner', owner_name, 'billing', t.billing, 'id', t.id) end,
    'sub', case when me.role = 'pro' then jsonb_build_object('status', s.status, 'trial_end', s.trial_end, 'current_end', s.current_end,
             'tier', s.tier, 'addons', to_jsonb(s.addons), 'modules', to_jsonb(s.modules), 'modules_set', s.modules_set,
             'nut_decl', s.nut_decl, 'featured_until', s.featured_until, 'requested_at', s.requested_at, 'clients', ncl,
             'brand', s.brand, 'monthly', public.pro_monthly_price(pid)) else null end);
end $$;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- 5) funzioni Area Owner: rifiuto lato database per chi non è proprietario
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
        'account_type', coalesce(p.account_type, 'singolo'), 'company_name', p.company_name,
        'seats', public.enterprise_seats(p.id),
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
  pmrr numeric; cmrr numeric; emrr numeric; smrr numeric;
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into pmrr from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now());
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into emrr
    from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
    where s.status = 'active' and (s.current_end is null or s.current_end > now()) and coalesce(pp.account_type, 'singolo') = 'enterprise';
  smrr := pmrr - emrr;
  select coalesce(sum(case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end), 0) into cmrr
    from public.client_app_subs cs where cs.status = 'active' and (cs.current_end is null or cs.current_end > now());
  return jsonb_build_object(
    'days', d, 'at', now(),
    'mrr', pmrr + cmrr, 'mrr_pros', pmrr, 'mrr_clients', cmrr,
    'mrr_singoli', smrr, 'mrr_enterprise', emrr,
    'enterprise', jsonb_build_object(
      'accounts', (select count(*) from public.profiles where role = 'pro' and coalesce(account_type, 'singolo') = 'enterprise'),
      'active', (select count(*) from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.status = 'active' and (s.current_end is null or s.current_end > now()) and coalesce(pp.account_type, 'singolo') = 'enterprise'),
      'collaborators', (select count(*) from public.team_members t join public.profiles pp on pp.id = t.owner_id
                        where t.status = 'active' and coalesce(pp.account_type, 'singolo') = 'enterprise'),
      'mrr', emrr),
    'active_subs', (select count(*) from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) and not coalesce((select is_owner from public.profiles where id = s.pro_id), false)),
    'trial_subs', (select count(*) from public.pro_subs where status = 'trial'),
    'by_tier', (select coalesce(jsonb_agg(x order by x->>'n' desc), '[]') from (
      select jsonb_build_object('tier', s.tier, 'n', count(*), 'mrr', coalesce(sum(public.pro_monthly_price(s.pro_id)), 0)) x
      from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) group by s.tier) q),
    'clients', jsonb_build_object(
      'with_coach', (select count(*) from public.profiles where role = 'client' and pro_id is not null),
      'solo', (select count(*) from public.profiles where role = 'client' and pro_id is null),
      'by_plan', (select coalesce(jsonb_agg(x order by x->>'plan'), '[]') from (
        select jsonb_build_object('plan', cs.plan, 'n', count(*), 'trial', count(*) filter (where cs.status = 'trial'),
          'mrr', coalesce(sum(case when cs.status = 'active' then (case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end) else 0 end), 0)) x
        from public.client_app_subs cs where cs.status in ('trial', 'active') and (cs.current_end is null or cs.current_end > now()) group by cs.plan) q3),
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
      'active', (select count(*) from public.client_subs where status = 'active'),
      'monthly_equiv', (select coalesce(sum(price * case period when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end), 0) from public.client_subs where status = 'active' and price is not null)));
end $$;
revoke execute on function public.owner_billing(int) from public, anon;
grant execute on function public.owner_billing(int) to authenticated;

create or replace function public.admin_pros() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'status', s.status, 'trial_end', s.trial_end, 'current_end', s.current_end,
      'tier', s.tier, 'modules', s.modules, 'addons', s.addons, 'featured_until', s.featured_until, 'requested_at', s.requested_at, 'nut_decl', s.nut_decl,
      'clients', (select count(*) from public.profiles c where c.pro_id = p.id and c.role = 'client'),
      'seats', (select count(*) from public.team_members t where t.owner_id = p.id and t.status in ('active', 'invited')),
      'team_of', (select o.name from public.team_members t join public.profiles o on o.id = t.owner_id where t.member_id = p.id and t.status = 'active' limit 1))
      order by s.requested_at desc nulls last, p.created_at desc), '[]')
    from public.profiles p left join public.pro_subs s on s.pro_id = p.id left join auth.users u on u.id = p.id where p.role = 'pro');
end $$;
revoke execute on function public.admin_pros() from public, anon;
grant execute on function public.admin_pros() to authenticated;

create or replace function public.admin_set_pro(p_pro uuid, p_action text, p_days int default 30) returns void
language plpgsql security definer set search_path = public as $$
declare amt numeric;
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  if p_days is null or p_days < 1 or p_days > 400 then raise exception 'giorni non validi'; end if;
  insert into public.pro_subs (pro_id) values (p_pro) on conflict (pro_id) do nothing;
  if p_action = 'activate' then
    update public.pro_subs set status = 'active', current_end = greatest(coalesce(current_end, now()), now()) + make_interval(days => p_days), updated_at = now() where pro_id = p_pro;
    amt := round(public.pro_monthly_price(p_pro) * p_days / 30.0, 2);
    if amt > 0 then insert into public.payments (pro_id, amount_cents, period_start, period_end, note)
      values (p_pro, round(amt * 100)::int, now(), now() + make_interval(days => p_days), 'Attivazione manuale ' || p_days || ' giorni (prezzo di listino)'); end if;
  elsif p_action = 'feature' then
    update public.pro_subs set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => p_days), updated_at = now() where pro_id = p_pro;
  elsif p_action = 'unfeature' then
    update public.pro_subs set featured_until = null, updated_at = now() where pro_id = p_pro;
  elsif p_action = 'expire' then
    update public.pro_subs set status = 'expired', updated_at = now() where pro_id = p_pro;
  else raise exception 'azione non valida'; end if;
end $$;
revoke execute on function public.admin_set_pro(uuid, text, int) from public, anon;
grant execute on function public.admin_set_pro(uuid, text, int) to authenticated;

create or replace function public.admin_set_client(p_client uuid, p_action text, p_days int default 30) returns void
language plpgsql security definer set search_path = public as $$
declare s public.client_app_subs; amt numeric;
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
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

-- 6) listino: lettura per tutti (i prezzi sono mostrati nelle pagine abbonamento), scrittura solo proprietario
drop policy if exists "listino: admin modifica" on public.price_list;
create policy "listino: admin modifica" on public.price_list for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- 7) pagamenti: proprietario tutto, ciascuno i propri (riasserzione)
alter table public.payments enable row level security;
drop policy if exists "pagamenti: owner tutto" on public.payments;
create policy "pagamenti: owner tutto" on public.payments for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
drop policy if exists "pagamenti: i miei" on public.payments;
create policy "pagamenti: i miei" on public.payments for select to authenticated using (pro_id = auth.uid());

notify pgrst, 'reload schema';

-- verifica finale: proprietari, serrature presenti, my_plan senza ereditarietà
select
  (select string_agg(u.email, ', ' order by u.email) from public.profiles p join auth.users u on u.id = p.id where p.is_owner) as proprietari,
  (select count(*) from public.profiles where is_owner) as owner_attivi,
  (select prosrc like '%isown := coalesce(me.is_owner, false);%' from pg_proc where proname = 'my_plan' and pronamespace = 'public'::regnamespace) as my_plan_solo_se_stesso,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
     and proname in ('owner_users', 'owner_billing', 'admin_pros', 'admin_set_pro', 'admin_set_client')
     and prosrc like '%if not public.is_owner() then raise exception%') as funzioni_owner_blindate,
  (select count(*) from pg_trigger where tgname = 'profiles_protect_is_owner' and not tgisinternal) as trigger_protezione_is_owner,
  (select count(*) from pg_policies where tablename = 'price_list' and policyname = 'listino: admin modifica' and qual like '%is_owner%') as listino_scrittura_solo_owner;
