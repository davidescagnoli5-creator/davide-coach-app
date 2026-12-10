-- Step owner: Davide (proprietario) ha tutto gratuito e completo, AI inclusa senza limiti.
-- Area Owner: utenti (professionisti/clienti) + fatturazione live. Idempotente, nessun DROP di dati.

-- 1) flag owner sul profilo
alter table public.profiles add column if not exists is_owner boolean not null default false;

-- owner = amministratore già configurato (push_cfg.admin_id) e/o account Davide
update public.profiles set is_owner = true
where id = (select v::uuid from public.push_cfg where k = 'admin_id' and v ~ '^[0-9a-f-]{36}$')
   or id in (select id from auth.users where lower(email) = 'dsmultiverse26@gmail.com');

-- l'owner ha un abbonamento "completo" senza scadenza: così ogni controllo esistente lo lascia passare
insert into public.pro_subs (pro_id, plan, status, tier, addons, modules, modules_set, current_end)
select id, 'owner', 'active', 'team', array['ai'], array['training','nutrition'], true, null
from public.profiles where is_owner
on conflict (pro_id) do update set plan = 'owner', status = 'active', tier = 'team',
  addons = array['ai'], modules = array['training','nutrition'], modules_set = true, current_end = null, updated_at = now();

-- 2) is_owner() / is_admin(): l'owner è sempre admin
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
grant execute on function public.is_owner() to authenticated;

-- 3) moduli e piano: owner = tutto attivo
create or replace function public.pro_modules(p uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select case when coalesce((select is_owner from public.profiles where id = p), false) then array['training','nutrition']::text[]
    else coalesce(
      (select case when t.modules is null then s.modules else array(select unnest(s.modules) intersect select unnest(t.modules)) end
       from public.team_members t join public.pro_subs s on s.pro_id = t.owner_id
       where t.member_id = p and t.status = 'active' limit 1),
      (select modules from public.pro_subs where pro_id = p),
      array['training','nutrition']::text[]) end
$$;
revoke execute on function public.pro_modules(uuid) from public, anon;

create or replace function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pid uuid; s public.pro_subs; t public.team_members; own public.pro_subs; owner_name text; ncl int; isown boolean;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then return null; end if;
  pid := case when me.role = 'pro' then me.id else me.pro_id end;
  isown := coalesce(me.is_owner, false); -- SOLO il proprietario in persona: mai ereditato dal coach (blindatura Area Owner 2026-12-10)
  if pid is null then return jsonb_build_object('role', me.role, 'owner', isown, 'modules', to_jsonb(array['training','nutrition'])); end if;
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

-- 4) AI: owner (e i suoi clienti) sempre inclusi, senza limiti di piano
create or replace function public.ai_plan_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pro uuid; adm text;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) then return true; end if;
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

-- 5) pagamenti (pronti per Stripe; oggi registrati a mano all'attivazione)
create table if not exists public.payments (
  id bigint generated always as identity primary key,
  pro_id uuid references public.profiles(id) on delete set null,
  kind text not null default 'platform_sub' check (kind in ('platform_sub', 'client_sub', 'extra')),
  source text not null default 'manual' check (source in ('manual', 'stripe')),
  stripe_customer_id text, stripe_subscription_id text, stripe_price_id text, stripe_payment_id text,
  amount_cents int, currency text not null default 'eur',
  status text not null default 'paid' check (status in ('paid', 'pending', 'failed', 'refunded')),
  period_start timestamptz, period_end timestamptz, paid_at timestamptz not null default now(),
  note text not null default '', created_at timestamptz not null default now()
);
create index if not exists payments_paid_idx on public.payments (paid_at desc);
alter table public.payments enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'payments' and policyname = 'pagamenti: owner tutto') then
    create policy "pagamenti: owner tutto" on public.payments for all to authenticated using (public.is_owner()) with check (public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'payments' and policyname = 'pagamenti: i miei') then
    create policy "pagamenti: i miei" on public.payments for select to authenticated using (pro_id = auth.uid()); end if;
end $$;
grant select, insert, update, delete on public.payments to authenticated;

-- prezzo mensile di listino di un professionista (fascia per moduli + extra AI/logo/In evidenza + posti studio)
create or replace function public.pro_monthly_price(p uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare s public.pro_subs; tiers jsonb; ex jsonb; t jsonb; m numeric := 0; seats int;
begin
  select * into s from public.pro_subs where pro_id = p; if s.pro_id is null then return 0; end if;
  if coalesce((select is_owner from public.profiles where id = p), false) then return 0; end if;
  select v into tiers from public.price_list where k = 'tiers';
  select v into ex from public.price_list where k = 'extras';
  select x into t from jsonb_array_elements(coalesce(tiers, '[]')) x where x->>'id' = s.tier limit 1;
  if t is null then return 0; end if;
  m := coalesce((case when cardinality(coalesce(s.modules, '{}')) >= 2 then t->>'both' else t->>'one' end)::numeric, 0);
  if 'ai' = any(coalesce(s.addons, '{}')) then m := m + coalesce((t->>'ai')::numeric, 0); end if;
  if coalesce((s.brand->>'on')::boolean, false) and not coalesce((t->>'brand')::boolean, false) then m := m + coalesce((ex->>'brand')::numeric, 0); end if;
  if s.featured_until is not null and s.featured_until > now() then m := m + coalesce((ex->>'featured')::numeric, 0); end if;
  select count(*) into seats from public.team_members where owner_id = p and status in ('active', 'invited') and billing = 'owner';
  m := m + seats * coalesce((ex->>'seat_owner')::numeric, 0);
  return m;
end $$;
revoke execute on function public.pro_monthly_price(uuid) from public, anon, authenticated;

-- attivazione admin: registra anche il pagamento di listino per il periodo concesso
create or replace function public.admin_set_pro(p_pro uuid, p_action text, p_days int default 30) returns void
language plpgsql security definer set search_path = public as $$
declare amt numeric;
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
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

-- 6) Area Owner: tutti gli utenti, divisi professionisti / clienti
create or replace function public.owner_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  return jsonb_build_object(
    'pros', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'created_at', p.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'owner', coalesce(p.is_owner, false), 'status', s.status, 'tier', s.tier, 'modules', to_jsonb(s.modules), 'addons', to_jsonb(s.addons),
        'trial_end', s.trial_end, 'current_end', s.current_end, 'featured_until', s.featured_until, 'requested_at', s.requested_at,
        'monthly', public.pro_monthly_price(p.id),
        'clients', (select count(*) from public.profiles c where c.pro_id = p.id and c.role = 'client'),
        'team_of', (select o.name from public.team_members t join public.profiles o on o.id = t.owner_id where t.member_id = p.id and t.status = 'active' limit 1)) x
      from public.profiles p left join public.pro_subs s on s.pro_id = p.id left join auth.users u on u.id = p.id where p.role = 'pro') q),
    'clients', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'created_at', p.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'pro_id', p.pro_id, 'pro_name', (select name from public.profiles where id = p.pro_id),
        'sub', (select jsonb_build_object('name', cs.name, 'price', cs.price, 'period', cs.period, 'status', cs.status, 'end_date', cs.end_date)
                from public.client_subs cs where cs.client_id = p.id order by (cs.status = 'active') desc, cs.created_at desc limit 1)) x
      from public.profiles p left join auth.users u on u.id = p.id where p.role = 'client') q2));
end $$;
revoke execute on function public.owner_users() from public, anon;
grant execute on function public.owner_users() to authenticated;

-- 7) Dashboard fatturazione: numeri calcolati live
create or replace function public.owner_billing(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 400)); t0 timestamptz := now() - make_interval(days => d); t1 timestamptz := now() - make_interval(days => 2 * d);
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  return jsonb_build_object(
    'days', d, 'at', now(),
    'mrr', (select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now())),
    'active_subs', (select count(*) from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) and not coalesce((select is_owner from public.profiles where id = s.pro_id), false)),
    'trial_subs', (select count(*) from public.pro_subs where status = 'trial'),
    'by_tier', (select coalesce(jsonb_agg(x order by x->>'n' desc), '[]') from (
      select jsonb_build_object('tier', s.tier, 'n', count(*), 'mrr', coalesce(sum(public.pro_monthly_price(s.pro_id)), 0)) x
      from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) group by s.tier) q),
    'revenue', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t0),
    'revenue_prev', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t1 and paid_at < t0),
    'new_pros', (select count(*) from public.profiles where role = 'pro' and created_at >= t0),
    'new_clients', (select count(*) from public.profiles where role = 'client' and created_at >= t0),
    'churn', (select count(*) from public.pro_subs where status in ('expired', 'canceled') and updated_at >= t0),
    'expiring_7d', (select count(*) from public.pro_subs where status in ('trial', 'active') and coalesce(current_end, trial_end) between now() and now() + interval '7 days'),
    'payments', (select coalesce(jsonb_agg(x order by x->>'paid_at' desc), '[]') from (
      select jsonb_build_object('id', pay.id, 'pro_name', (select name from public.profiles where id = pay.pro_id), 'amount', pay.amount_cents / 100.0,
        'currency', pay.currency, 'status', pay.status, 'source', pay.source, 'paid_at', pay.paid_at, 'note', pay.note) x
      from public.payments pay order by pay.paid_at desc limit 20) q2),
    'client_packages', jsonb_build_object(
      'active', (select count(*) from public.client_subs where status = 'active'),
      'monthly_equiv', (select coalesce(sum(price * case period when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end), 0) from public.client_subs where status = 'active' and price is not null)));
end $$;
revoke execute on function public.owner_billing(int) from public, anon;
grant execute on function public.owner_billing(int) to authenticated;

-- verifica finale
select (select count(*) from public.profiles where is_owner) as owner_attivi,
       (select count(*) from public.profiles where role = 'pro') as professionisti,
       (select count(*) from public.profiles where role = 'client') as clienti,
       (select count(*) from public.payments) as pagamenti_registrati;
