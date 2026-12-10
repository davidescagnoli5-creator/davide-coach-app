-- "Collega la tua AI" (BYOK): ogni utente può collegare la propria AI (Claude, ChatGPT, Gemini o
-- endpoint compatibile OpenAI) e far girare tutte le funzioni AI dell'app con la sua chiave.
-- La chiave sta SOLO in Supabase Vault: nel database applicativo restano provider/modello e le ultime
-- 4 cifre. La chiave decifrata la legge solo la Edge Function "ai" (service role, rpc ai_secret_for
-- non eseguibile dagli utenti). Idempotente: rieseguibile senza danni.

-- 1) esenzione AI per account specifici (i due account di Davide: owner già esente via is_owner)
alter table public.profiles add column if not exists ai_free boolean not null default false;
update public.profiles set ai_free = true
 where id in (select id from auth.users where lower(email) in ('back2bro25@gmail.com', 'dsmultiverse26@gmail.com'));

-- 2) Vault (chiavi cifrate lato server)
create extension if not exists supabase_vault;

-- 3) connessione AI dell'utente (niente chiave qui: solo riferimento al segreto Vault + ultime 4 cifre)
create table if not exists public.user_ai_connections (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('anthropic', 'openai', 'gemini', 'custom')),
  model text not null default '',
  base_url text not null default '',
  secret_id uuid,
  key_last4 text not null default '',
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.user_ai_connections enable row level security;
revoke all on public.user_ai_connections from public, anon, authenticated;
grant all on public.user_ai_connections to service_role;
-- nessuna policy per authenticated: si legge/scrive solo tramite le rpc qui sotto (chiave mai esposta)

-- 4) add-on generici dell'utente (per i clienti: 'byok'; i professionisti usano pro_subs.addons)
create table if not exists public.user_addons (
  user_id uuid not null references public.profiles(id) on delete cascade,
  addon_key text not null,
  status text not null default 'active' check (status in ('active', 'pending', 'expired', 'canceled')),
  period text not null default 'mese' check (period in ('mese', 'anno')),
  requested_at timestamptz,
  current_end timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, addon_key)
);
alter table public.user_addons enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'user_addons' and policyname = 'add-on: i miei') then
    create policy "add-on: i miei" on public.user_addons for select to authenticated using (user_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'user_addons' and policyname = 'add-on: owner tutto') then
    create policy "add-on: owner tutto" on public.user_addons for all to authenticated using (public.is_owner()) with check (public.is_owner()); end if;
end $$;
grant select on public.user_addons to authenticated;
grant all on public.user_addons to service_role;

-- 5) listino BYOK (modificabile dall'owner in Abbonamento > Admin)
insert into public.price_list (k, v) values
 ('byok', '{"pro_addon_month":9.9,"pro_addon_year":99,"client_addon_month":4.99,"client_addon_year":49}'::jsonb)
on conflict (k) do nothing;

-- Plus dichiara la funzione tra le sue caratteristiche (una sola volta)
update public.price_list
   set v = jsonb_set(v, '{plans}', (
     select jsonb_agg(case when x->>'id' = 'plus' and not (x->'features' @> '["Collega la tua AI (Claude, ChatGPT…)"]'::jsonb)
                           then jsonb_set(x, '{features}', (x->'features') || '["Collega la tua AI (Claude, ChatGPT…)"]'::jsonb)
                           else x end)
       from jsonb_array_elements(v->'plans') x))
 where k = 'client_plans' and v ? 'plans';

create or replace function public.byok_price(p_who text, p_period text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare val numeric; raw text;
begin
  begin
    select v->>(case when p_who = 'pro' then 'pro_addon_' else 'client_addon_' end || case when p_period = 'anno' then 'year' else 'month' end)
      into raw from public.price_list where k = 'byok';
    val := nullif(btrim(coalesce(raw, '')), '')::numeric;
  exception when others then val := null;
  end;
  if val is not null then return val; end if;
  return case when p_who = 'pro' then case when p_period = 'anno' then 99 else 9.9 end
              else case when p_period = 'anno' then 49 else 4.99 end end;
end $$;
revoke execute on function public.byok_price(text, text) from public, anon;
grant execute on function public.byok_price(text, text) to authenticated;

-- 6) chi può collegare la propria AI: owner/ai_free sempre; pro da Pro in su (o enterprise) o add-on;
--    clienti Plus inclusi, gli altri con add-on attivo
create or replace function public.ai_byok_ok_for(p uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pid uuid; adm text; eff jsonb;
begin
  if p is null then return false; end if;
  select * into me from public.profiles where id = p;
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) or coalesce(me.ai_free, false) then return true; end if;
  select v into adm from public.push_cfg where k = 'admin_id';
  if adm is not null and adm = p::text then return true; end if;
  if me.role = 'pro' then
    pid := coalesce((select owner_id from public.team_members t where t.member_id = p and t.status = 'active' limit 1), p);
    if coalesce((select is_owner from public.profiles where id = pid), false) then return true; end if;
    if adm is not null and adm = pid::text then return true; end if;
    if coalesce((select account_type from public.profiles where id = pid), 'singolo') = 'enterprise' then
      return exists (select 1 from public.pro_subs s where s.pro_id = pid and s.status = 'active' and (s.current_end is null or s.current_end > now()));
    end if;
    return exists (select 1 from public.pro_subs s where s.pro_id = pid and s.status = 'active'
                   and (s.current_end is null or s.current_end > now())
                   and (s.tier in ('pro', 'studio', 'team') or 'byok' = any(coalesce(s.addons, '{}'))));
  end if;
  -- cliente: Plus incluso; coach/Base/grace con add-on attivo
  eff := public.client_effective(p);
  if coalesce(eff->>'plan', '') = 'plus' then return true; end if;
  return exists (select 1 from public.user_addons a where a.user_id = p and a.addon_key = 'byok'
                 and a.status = 'active' and (a.current_end is null or a.current_end > now()));
end $$;
revoke execute on function public.ai_byok_ok_for(uuid) from public, anon, authenticated;
grant execute on function public.ai_byok_ok_for(uuid) to service_role;

create or replace function public.ai_byok_ok() returns boolean
language sql stable security definer set search_path = public as $$ select public.ai_byok_ok_for(auth.uid()) $$;
revoke execute on function public.ai_byok_ok() from public, anon;
grant execute on function public.ai_byok_ok() to authenticated;

-- AI dell'app inclusa nel piano, per un utente qualsiasi (stessa regola di ai_plan_ok, senza auth.uid)
create or replace function public.ai_plan_ok_for(p uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pro uuid; adm text;
begin
  if p is null then return false; end if;
  select * into me from public.profiles where id = p;
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) or coalesce(me.ai_free, false) then return true; end if;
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
  if coalesce((select ai_free from public.profiles where id = pro), false) then return true; end if;
  if adm is not null and adm = pro::text then return true; end if;
  return exists (select 1 from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.pro_id = pro and s.status = 'active'
                 and (s.current_end is null or s.current_end > now())
                 and (s.tier in ('pro', 'studio', 'team') or pp.account_type = 'enterprise' or 'ai' = any(coalesce(s.addons, '{}'))));
end $$;
revoke execute on function public.ai_plan_ok_for(uuid) from public, anon, authenticated;
grant execute on function public.ai_plan_ok_for(uuid) to service_role;

-- ai_plan_ok() (usata dalle API Vercel con il token dell'utente): stessa logica + esenzione ai_free
create or replace function public.ai_plan_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pro uuid; adm text;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) or coalesce(me.ai_free, false) then return true; end if;
  if me.role = 'client' and me.pro_id is null then
    return coalesce((public.client_effective(me.id)->>'ai')::boolean, false);
  end if;
  pro := case when me.role = 'pro' then me.id else me.pro_id end;
  if pro is null then return false; end if;
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  if coalesce((select ai_free from public.profiles where id = pro), false) then return true; end if;
  select v into adm from public.push_cfg where k = 'admin_id';
  if adm is not null and (adm = pro::text or adm = me.id::text) then return true; end if;
  pro := coalesce((select owner_id from public.team_members t where t.member_id = pro and t.status = 'active' limit 1), pro);
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  if coalesce((select ai_free from public.profiles where id = pro), false) then return true; end if;
  if adm is not null and adm = pro::text then return true; end if;
  return exists (select 1 from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.pro_id = pro and s.status = 'active'
                 and (s.current_end is null or s.current_end > now())
                 and (s.tier in ('pro', 'studio', 'team') or pp.account_type = 'enterprise' or 'ai' = any(coalesce(s.addons, '{}'))));
end $$;
revoke execute on function public.ai_plan_ok() from public, anon;
grant execute on function public.ai_plan_ok() to authenticated;

-- set_my_plan: l'add-on 'byok' entra tra gli add-on salvabili del piano professionista
create or replace function public.set_my_plan(p_modules text[], p_tier text, p_addons text[], p_decl jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok_tiers text[];
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'pro') then raise exception 'solo professionisti'; end if;
  if p_modules is null or cardinality(p_modules) = 0 or not (p_modules <@ array['training','nutrition']::text[]) then raise exception 'scegli almeno un modulo'; end if;
  if 'nutrition' = any(p_modules) and (p_decl is null or coalesce(p_decl->>'kind', '') = '') then
    if not exists (select 1 from public.pro_subs where pro_id = auth.uid() and nut_decl is not null) then raise exception 'per la nutrizione serve la dichiarazione'; end if;
  end if;
  select array_agg(x->>'id') into ok_tiers from public.price_list, jsonb_array_elements(v) x where k = 'tiers';
  if p_tier is null or not (p_tier = any(coalesce(ok_tiers, array['start']))) then raise exception 'fascia non valida'; end if;
  if p_tier = 'free' and cardinality(p_modules) > 1 then raise exception 'il piano gratis ha un solo modulo'; end if;
  insert into public.pro_subs (pro_id) values (auth.uid()) on conflict (pro_id) do nothing;
  update public.pro_subs set modules = p_modules, modules_set = true, tier = p_tier,
    addons = coalesce((select array_agg(a) from unnest(coalesce(p_addons, '{}')) a where a in ('ai', 'brand', 'featured', 'launch', 'year', 'byok')), '{}'),
    nut_decl = case when p_decl is not null and coalesce(p_decl->>'kind', '') <> '' then p_decl || jsonb_build_object('at', now()) else nut_decl end,
    requested_at = now(), updated_at = now()
  where pro_id = auth.uid();
  return public.my_plan();
end $$;
revoke execute on function public.set_my_plan(text[], text, text[], jsonb) from public, anon;
grant execute on function public.set_my_plan(text[], text, text[], jsonb) to authenticated;

-- pro_monthly_price: l'add-on Collega la tua AI entra nel prezzo mensile (Start; incluso da Pro in su)
create or replace function public.pro_monthly_price(p uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare s public.pro_subs; tiers jsonb; ex jsonb; ent jsonb; t jsonb; m numeric := 0; seats int; atype text; yearly boolean;
begin
  select * into s from public.pro_subs where pro_id = p; if s.pro_id is null then return 0; end if;
  if coalesce((select is_owner from public.profiles where id = p), false) then return 0; end if;
  select account_type into atype from public.profiles where id = p;
  select v into ex from public.price_list where k = 'extras';
  yearly := 'year' = any(coalesce(s.addons, '{}'));
  if atype = 'enterprise' then
    select v into ent from public.price_list where k = 'enterprise';
    seats := public.enterprise_seats(p);
    if yearly then
      m := coalesce((ent->>'base_year')::numeric, 1490) / 12.0 + seats * coalesce((ent->>'seat_year')::numeric, 199) / 12.0;
    else
      m := coalesce((ent->>'base_month')::numeric, 149) + seats * coalesce((ent->>'seat_month')::numeric, 19.9);
    end if;
    if s.featured_until is not null and s.featured_until > now() then m := m + coalesce((ex->>'featured')::numeric, 0); end if;
    return round(m, 2);
  end if;
  select v into tiers from public.price_list where k = 'tiers';
  select x into t from jsonb_array_elements(coalesce(tiers, '[]')) x where x->>'id' = s.tier limit 1;
  if t is null then return 0; end if;
  m := coalesce((case when cardinality(coalesce(s.modules, '{}')) >= 2 then t->>'both' else t->>'one' end)::numeric, 0);
  if 'ai' = any(coalesce(s.addons, '{}')) then m := m + coalesce((t->>'ai')::numeric, 0); end if;
  if 'byok' = any(coalesce(s.addons, '{}')) and not (s.tier in ('pro', 'studio', 'team')) then m := m + public.byok_price('pro', case when yearly then 'year' else 'month' end) / (case when yearly then 12.0 else 1 end); end if;
  if coalesce((s.brand->>'on')::boolean, false) and not coalesce((t->>'brand')::boolean, false) then m := m + coalesce((ex->>'brand')::numeric, 0); end if;
  if s.featured_until is not null and s.featured_until > now() then m := m + coalesce((ex->>'featured')::numeric, 0); end if;
  select count(*) into seats from public.team_members where owner_id = p and status in ('active', 'invited') and billing = 'owner';
  m := m + seats * coalesce((ex->>'seat_owner')::numeric, 0);
  return round(m, 2);
end $$;
revoke execute on function public.pro_monthly_price(uuid) from public, anon, authenticated;

-- 7) lettura/scrittura della propria connessione (la chiave non torna mai indietro: solo ultime 4 cifre)
create or replace function public.ai_my_connection() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; c public.user_ai_connections; ok boolean; who text; ad public.user_addons; sub public.pro_subs;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return null; end if;
  select * into c from public.user_ai_connections where user_id = me.id;
  ok := public.ai_byok_ok_for(me.id);
  who := case when me.role = 'pro' then 'pro' else 'client' end;
  select * into ad from public.user_addons where user_id = me.id and addon_key = 'byok';
  select * into sub from public.pro_subs where pro_id = me.id;
  return jsonb_build_object(
    'connected', c.user_id is not null and c.secret_id is not null,
    'provider', c.provider, 'model', c.model, 'base_url', c.base_url,
    'key_last4', c.key_last4, 'enabled', coalesce(c.enabled, false),
    'byok_ok', ok,
    'app_ai_ok', public.ai_plan_ok_for(me.id),
    'free', coalesce(me.is_owner, false) or coalesce(me.ai_free, false),
    'role', me.role,
    'addon', jsonb_build_object(
      'active', case when me.role = 'pro' then ('byok' = any(coalesce(sub.addons, '{}')))
                     else coalesce(ad.status = 'active' and (ad.current_end is null or ad.current_end > now()), false) end,
      'price_month', public.byok_price(who, 'mese'),
      'price_year', public.byok_price(who, 'anno')));
end $$;
revoke execute on function public.ai_my_connection() from public, anon;
grant execute on function public.ai_my_connection() to authenticated;

create or replace function public.ai_save_connection(p_provider text, p_model text, p_base_url text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles; c public.user_ai_connections; sid uuid; k text; mdl text; url text;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'accesso richiesto'; end if;
  if not public.ai_byok_ok_for(me.id) then raise exception 'BYOK_NON_INCLUSO'; end if;
  if p_provider not in ('anthropic', 'openai', 'gemini', 'custom') then raise exception 'Provider non valido'; end if;
  mdl := btrim(coalesce(p_model, ''));
  if mdl = '' then mdl := case p_provider when 'anthropic' then 'claude-sonnet-4-5' when 'openai' then 'gpt-5-mini' when 'gemini' then 'gemini-2.5-flash' else '' end; end if;
  if mdl = '' then raise exception 'Indica il modello da usare'; end if;
  url := '';
  if p_provider = 'custom' then
    url := regexp_replace(btrim(coalesce(p_base_url, '')), '/+$', '');
    if url !~ '^https://[A-Za-z0-9.-]+(:[0-9]+)?(/.*)?$' then raise exception 'URL base non valida: serve un indirizzo https'; end if;
  end if;
  select * into c from public.user_ai_connections where user_id = me.id;
  k := btrim(coalesce(p_key, ''));
  if k = '' then
    if c.secret_id is null then raise exception 'Inserisci la chiave API'; end if;
    if c.provider is distinct from p_provider then raise exception 'Hai cambiato provider: inserisci la nuova chiave API'; end if;
    sid := c.secret_id;
  else
    if char_length(k) < 8 or char_length(k) > 512 then raise exception 'Chiave API non valida'; end if;
    if c.secret_id is not null then
      perform vault.update_secret(c.secret_id, k, 'byok-' || me.id::text, 'Chiave AI personale (BYOK)');
      sid := c.secret_id;
    else
      sid := vault.create_secret(k, 'byok-' || me.id::text, 'Chiave AI personale (BYOK)');
    end if;
  end if;
  insert into public.user_ai_connections (user_id, provider, model, base_url, secret_id, key_last4, enabled, updated_at)
  values (me.id, p_provider, mdl, url, sid, case when k = '' then c.key_last4 else right(k, 4) end, true, now())
  on conflict (user_id) do update set provider = excluded.provider, model = excluded.model, base_url = excluded.base_url,
    secret_id = excluded.secret_id, key_last4 = excluded.key_last4, updated_at = now();
  return public.ai_my_connection();
end $$;
revoke execute on function public.ai_save_connection(text, text, text, text) from public, anon;
grant execute on function public.ai_save_connection(text, text, text, text) to authenticated;

create or replace function public.ai_set_enabled(p_enabled boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.user_ai_connections set enabled = coalesce(p_enabled, false), updated_at = now() where user_id = auth.uid();
  return public.ai_my_connection();
end $$;
revoke execute on function public.ai_set_enabled(boolean) from public, anon;
grant execute on function public.ai_set_enabled(boolean) to authenticated;

create or replace function public.ai_delete_connection() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.user_ai_connections;
begin
  select * into c from public.user_ai_connections where user_id = auth.uid();
  if c.secret_id is not null then
    begin perform vault.update_secret(c.secret_id, encode(gen_random_bytes(32), 'hex'), 'byok-revocata-' || auth.uid()::text, 'Chiave BYOK rimossa dall''utente'); exception when others then null; end;
    begin delete from vault.secrets where id = c.secret_id; exception when others then null; end;
  end if;
  delete from public.user_ai_connections where user_id = auth.uid();
  return public.ai_my_connection();
end $$;
revoke execute on function public.ai_delete_connection() from public, anon;
grant execute on function public.ai_delete_connection() to authenticated;

-- 8) attivazione/disattivazione add-on (pagamenti manuali come il resto dei piani: richiesta subito attiva,
--    conferma a pagamento dell'owner; l'owner può scadere/attivare con admin_set_byok)
create or replace function public.byok_addon_set(p_active boolean, p_period text default 'mese') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles; per text := case when p_period = 'anno' then 'anno' else 'mese' end;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'accesso richiesto'; end if;
  if me.role = 'pro' then
    insert into public.pro_subs (pro_id) values (me.id) on conflict (pro_id) do nothing;
    if coalesce(p_active, false) then
      update public.pro_subs set addons = (select array(select distinct unnest(coalesce(addons, '{}') || array['byok']))),
        requested_at = now(), updated_at = now() where pro_id = me.id;
    else
      update public.pro_subs set addons = (select coalesce(array_agg(x), '{}') from unnest(coalesce(addons, '{}')) x where x <> 'byok'),
        updated_at = now() where pro_id = me.id;
    end if;
  else
    if coalesce(p_active, false) then
      insert into public.user_addons (user_id, addon_key, status, period, requested_at, current_end, updated_at)
      values (me.id, 'byok', 'active', per, now(), now() + case when per = 'anno' then interval '1 year' else interval '30 days' end, now())
      on conflict (user_id, addon_key) do update set status = 'active', period = excluded.period,
        requested_at = now(), current_end = excluded.current_end, updated_at = now();
    else
      update public.user_addons set status = 'canceled', updated_at = now() where user_id = me.id and addon_key = 'byok';
    end if;
  end if;
  return public.ai_my_connection();
end $$;
revoke execute on function public.byok_addon_set(boolean, text) from public, anon;
grant execute on function public.byok_addon_set(boolean, text) to authenticated;

create or replace function public.admin_set_byok(p_user uuid, p_action text, p_days int default 30) returns void
language plpgsql security definer set search_path = public as $$
declare amt numeric; per text;
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
  if p_days is null or p_days < 1 or p_days > 400 then raise exception 'giorni non validi'; end if;
  if p_action = 'activate' then
    insert into public.user_addons (user_id, addon_key, status, period, current_end, updated_at)
    values (p_user, 'byok', 'active', 'mese', now() + make_interval(days => p_days), now())
    on conflict (user_id, addon_key) do update set status = 'active',
      current_end = greatest(coalesce(public.user_addons.current_end, now()), now()) + make_interval(days => p_days), updated_at = now()
    returning period into per;
    amt := case when p_days >= 360 then public.byok_price('client', 'anno') else round(public.byok_price('client', 'mese') * p_days / 30.0, 2) end;
    if amt > 0 then insert into public.payments (pro_id, client_id, kind, amount_cents, period_start, period_end, note)
      values (p_user, p_user, 'byok_addon', round(amt * 100)::int, now(), now() + make_interval(days => p_days), 'Add-on Collega la tua AI ' || p_days || ' giorni (prezzo di listino)'); end if;
  elsif p_action = 'expire' then
    update public.user_addons set status = 'expired', updated_at = now() where user_id = p_user and addon_key = 'byok';
  else raise exception 'azione non valida'; end if;
end $$;
revoke execute on function public.admin_set_byok(uuid, text, int) from public, anon;
grant execute on function public.admin_set_byok(uuid, text, int) to authenticated;

-- 9) lettura segreto SOLO per la Edge Function (service role): mai eseguibile dagli utenti
create or replace function public.ai_secret_for(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.user_ai_connections; sec text;
begin
  select * into c from public.user_ai_connections where user_id = p_user;
  if c.secret_id is not null then
    select decrypted_secret into sec from vault.decrypted_secrets where id = c.secret_id;
  end if;
  return jsonb_build_object(
    'connected', c.user_id is not null and sec is not null,
    'provider', c.provider, 'model', c.model, 'base_url', c.base_url,
    'key', sec, 'enabled', coalesce(c.enabled, false),
    'byok_ok', public.ai_byok_ok_for(p_user),
    'app_ai_ok', public.ai_plan_ok_for(p_user));
end $$;
revoke execute on function public.ai_secret_for(uuid) from public, anon, authenticated;
grant execute on function public.ai_secret_for(uuid) to service_role;

-- verifica finale
select
  (select count(*) from public.user_ai_connections) as connessioni_byok,
  (select count(*) from public.user_addons where addon_key = 'byok' and status = 'active') as addon_clienti_attivi,
  public.byok_price('pro', 'mese') as addon_pro_mese,
  public.byok_price('pro', 'anno') as addon_pro_anno,
  public.byok_price('client', 'mese') as addon_cliente_mese,
  public.byok_price('client', 'anno') as addon_cliente_anno,
  (select jsonb_agg(jsonb_build_object('email', u.email, 'ai_free', p.ai_free, 'is_owner', p.is_owner,
      'byok_ok', public.ai_byok_ok_for(p.id)) order by u.email)
     from auth.users u join public.profiles p on p.id = u.id
    where lower(u.email) in ('back2bro25@gmail.com', 'dsmultiverse26@gmail.com')) as account_davide;
