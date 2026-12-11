-- "Collega la tua AI" a un click (Davide, 2026-12-11): provider OpenRouter con OAuth PKCE
-- e provisioning automatico della chiave lato server. Additivo/idempotente, nessun dato
-- cancellato: backup in testa, CHECK allargato, colonne nuove con default, RPC nuove.
-- La chiave OpenRouter provisionata sta SOLO in Supabase Vault (come le chiavi manuali):
-- nel database applicativo restano provider/modello/metodo e le ultime 4 cifre.
-- Gate piani (ai_byok_ok_for) ed esenzioni ai_free/is_owner invariati.

-- 0) Copia di sicurezza della tabella toccata
create table if not exists public._bak_user_ai_connections_20261211ag as
  select * from public.user_ai_connections;

-- 1) Metadati connessione: metodo (chiave manuale / un click), stato prova automatica
alter table public.user_ai_connections add column if not exists auth_method text not null default 'key';
alter table public.user_ai_connections add column if not exists oauth_provider text not null default '';
alter table public.user_ai_connections add column if not exists connected_at timestamptz;
alter table public.user_ai_connections add column if not exists last_test_at timestamptz;
alter table public.user_ai_connections add column if not exists last_test_ok boolean;
alter table public.user_ai_connections add column if not exists last_test_code text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'user_ai_connections_auth_method_check') then
    alter table public.user_ai_connections
      add constraint user_ai_connections_auth_method_check check (auth_method in ('key', 'oauth'));
  end if;
end $$;

-- 2) CHECK provider: aggiunge 'openrouter'
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'user_ai_connections_provider_check') then
    alter table public.user_ai_connections drop constraint user_ai_connections_provider_check;
  end if;
  alter table public.user_ai_connections
    add constraint user_ai_connections_provider_check
    check (provider in ('anthropic', 'openai', 'gemini', 'xai', 'openrouter', 'custom'));
end $$;

-- 3) Stati OAuth temporanei (PKCE): il verifier sta in Vault, qui solo il riferimento.
--    Nessun accesso per anon/authenticated: solo service_role (Edge Function).
create table if not exists public.ai_oauth_states (
  state_hash text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('openrouter')),
  verifier_secret_id uuid,
  model text not null default '',
  return_to text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes')
);
alter table public.ai_oauth_states enable row level security;
revoke all on public.ai_oauth_states from public, anon, authenticated;
grant all on public.ai_oauth_states to service_role;
-- nessuna policy: accesso solo via RPC service role qui sotto

-- avvio: crea lo stato (un solo tentativo attivo per utente/provider), verifier in Vault
create or replace function public.ai_oauth_begin(p_user uuid, p_provider text, p_state_hash text, p_verifier text, p_model text, p_return_to text) returns void
language plpgsql security definer set search_path = public as $$
declare old public.ai_oauth_states; sid uuid;
begin
  if p_user is null or p_provider <> 'openrouter' then raise exception 'oauth non valido'; end if;
  if coalesce(p_state_hash, '') = '' or coalesce(p_verifier, '') = '' then raise exception 'oauth non valido'; end if;
  if not public.ai_byok_ok_for(p_user) then raise exception 'BYOK_NON_INCLUSO'; end if;
  for old in select * from public.ai_oauth_states where user_id = p_user and provider = p_provider loop
    if old.verifier_secret_id is not null then
      begin delete from vault.secrets where id = old.verifier_secret_id; exception when others then null; end;
    end if;
  end loop;
  delete from public.ai_oauth_states where user_id = p_user and provider = p_provider;
  delete from public.ai_oauth_states where expires_at < now();
  sid := vault.create_secret(p_verifier, 'ai-oauth-' || p_user::text, 'Verifier PKCE temporaneo (Collega la tua AI)');
  insert into public.ai_oauth_states (state_hash, user_id, provider, verifier_secret_id, model, return_to, expires_at)
  values (p_state_hash, p_user, p_provider, sid, coalesce(p_model, ''), coalesce(p_return_to, ''), now() + interval '10 minutes');
end $$;
revoke execute on function public.ai_oauth_begin(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.ai_oauth_begin(uuid, text, text, text, text, text) to service_role;

-- consumo: monouso. Con state_hash verifica lo stato esatto; senza, usa il tentativo
-- attivo dell'utente (il ritorno OpenRouter puo' non conservare i parametri extra).
create or replace function public.ai_oauth_consume(p_user uuid, p_provider text, p_state_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.ai_oauth_states; ver text;
begin
  if coalesce(p_state_hash, '') <> '' then
    select * into st from public.ai_oauth_states
     where state_hash = p_state_hash and user_id = p_user and provider = p_provider;
  else
    select * into st from public.ai_oauth_states
     where user_id = p_user and provider = p_provider
     order by created_at desc limit 1;
  end if;
  if st.state_hash is null then return null; end if;
  delete from public.ai_oauth_states where state_hash = st.state_hash;
  if st.verifier_secret_id is not null then
    select decrypted_secret into ver from vault.decrypted_secrets where id = st.verifier_secret_id;
    begin delete from vault.secrets where id = st.verifier_secret_id; exception when others then null; end;
  end if;
  if st.expires_at < now() or ver is null then return null; end if;
  return jsonb_build_object('user_id', st.user_id, 'provider', st.provider, 'verifier', ver, 'model', st.model, 'return_to', st.return_to);
end $$;
revoke execute on function public.ai_oauth_consume(uuid, text, text) from public, anon, authenticated;
grant execute on function public.ai_oauth_consume(uuid, text, text) to service_role;

-- salvataggio chiave provisionata (solo service role): Vault + connessione oauth attiva
create or replace function public.ai_oauth_save(p_user uuid, p_provider text, p_model text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.user_ai_connections; sid uuid; k text; mdl text;
begin
  if p_user is null or p_provider <> 'openrouter' then raise exception 'oauth non valido'; end if;
  if not public.ai_byok_ok_for(p_user) then raise exception 'BYOK_NON_INCLUSO'; end if;
  k := btrim(coalesce(p_key, ''));
  if char_length(k) < 8 or char_length(k) > 512 then raise exception 'Chiave API non valida'; end if;
  mdl := btrim(coalesce(p_model, ''));
  if mdl = '' then mdl := 'anthropic/claude-sonnet-4.6'; end if;
  select * into c from public.user_ai_connections where user_id = p_user;
  if c.secret_id is not null then
    perform vault.update_secret(c.secret_id, k, 'byok-' || p_user::text, 'Chiave AI personale (BYOK)');
    sid := c.secret_id;
  else
    sid := vault.create_secret(k, 'byok-' || p_user::text, 'Chiave AI personale (BYOK)');
  end if;
  insert into public.user_ai_connections (user_id, provider, model, base_url, secret_id, key_last4, enabled, auth_method, oauth_provider, connected_at, updated_at)
  values (p_user, 'openrouter', mdl, '', sid, right(k, 4), true, 'oauth', 'openrouter', now(), now())
  on conflict (user_id) do update set provider = excluded.provider, model = excluded.model, base_url = '',
    secret_id = excluded.secret_id, key_last4 = excluded.key_last4, enabled = true,
    auth_method = 'oauth', oauth_provider = 'openrouter', connected_at = now(), updated_at = now();
  return jsonb_build_object('connected', true, 'provider', 'openrouter', 'model', mdl, 'key_last4', right(k, 4), 'auth_method', 'oauth');
end $$;
revoke execute on function public.ai_oauth_save(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.ai_oauth_save(uuid, text, text, text) to service_role;

-- esito prova automatica (solo service role)
create or replace function public.ai_oauth_record_test(p_user uuid, p_ok boolean, p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.user_ai_connections
     set last_test_at = now(), last_test_ok = coalesce(p_ok, false), last_test_code = coalesce(p_code, '')
   where user_id = p_user;
end $$;
revoke execute on function public.ai_oauth_record_test(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.ai_oauth_record_test(uuid, boolean, text) to service_role;

-- 4) salvataggio manuale: aggiunge openrouter e marca auth_method='key'
create or replace function public.ai_save_connection(p_provider text, p_model text, p_base_url text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles; c public.user_ai_connections; sid uuid; k text; mdl text; url text;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'accesso richiesto'; end if;
  if not public.ai_byok_ok_for(me.id) then raise exception 'BYOK_NON_INCLUSO'; end if;
  if p_provider not in ('anthropic', 'openai', 'gemini', 'xai', 'openrouter', 'custom') then raise exception 'Provider non valido'; end if;
  mdl := btrim(coalesce(p_model, ''));
  if mdl = '' then mdl := case p_provider when 'anthropic' then 'claude-sonnet-4-5' when 'openai' then 'gpt-5-mini' when 'gemini' then 'gemini-2.5-flash' when 'xai' then 'grok-4.3' when 'openrouter' then 'anthropic/claude-sonnet-4.6' else '' end; end if;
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
  insert into public.user_ai_connections (user_id, provider, model, base_url, secret_id, key_last4, enabled, auth_method, oauth_provider, connected_at, updated_at)
  values (me.id, p_provider, mdl, url, sid, case when k = '' then c.key_last4 else right(k, 4) end, true,
          case when k = '' then coalesce(c.auth_method, 'key') else 'key' end,
          case when k = '' then coalesce(c.oauth_provider, '') else '' end,
          case when k = '' then c.connected_at else now() end, now())
  on conflict (user_id) do update set provider = excluded.provider, model = excluded.model, base_url = excluded.base_url,
    secret_id = excluded.secret_id, key_last4 = excluded.key_last4,
    auth_method = excluded.auth_method, oauth_provider = excluded.oauth_provider,
    connected_at = excluded.connected_at, updated_at = now();
  return public.ai_my_connection();
end $$;
revoke execute on function public.ai_save_connection(text, text, text, text) from public, anon;
grant execute on function public.ai_save_connection(text, text, text, text) to authenticated;

-- 5) lettura propria connessione: aggiunge metodo/stato prova (chiave mai esposta)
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
    'auth_method', coalesce(c.auth_method, 'key'),
    'oauth_provider', coalesce(c.oauth_provider, ''),
    'connected_at', c.connected_at,
    'last_test_at', c.last_test_at, 'last_test_ok', c.last_test_ok, 'last_test_code', coalesce(c.last_test_code, ''),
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

notify pgrst, 'reload schema';

-- verifica finale (sola lettura)
select pg_get_constraintdef(oid) as check_provider
  from pg_constraint where conname = 'user_ai_connections_provider_check';
