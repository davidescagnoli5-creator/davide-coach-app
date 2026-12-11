-- r19-A: aggiunge il provider Grok (xAI) al BYOK "Collega la tua AI".
-- Additivo/idempotente, nessun dato toccato: allarga il CHECK dei provider e aggiorna
-- ai_save_connection (stessa logica di ai-byok.sql, provider 'xai' ammesso, modello
-- predefinito grok-4.3). La chiave resta solo in Supabase Vault; qui non cambia nulla
-- su cifratura, gating piani (ai_byok_ok_for) ed esenzioni ai_free/is_owner.

-- 1) CHECK provider: da (anthropic, openai, gemini, custom) a (+ xai)
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'user_ai_connections_provider_check') then
    alter table public.user_ai_connections drop constraint user_ai_connections_provider_check;
  end if;
  alter table public.user_ai_connections
    add constraint user_ai_connections_provider_check
    check (provider in ('anthropic', 'openai', 'gemini', 'xai', 'custom'));
end $$;

-- 2) salvataggio connessione con xai (identico ad ai-byok.sql salvo provider/modello default)
create or replace function public.ai_save_connection(p_provider text, p_model text, p_base_url text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles; c public.user_ai_connections; sid uuid; k text; mdl text; url text;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'accesso richiesto'; end if;
  if not public.ai_byok_ok_for(me.id) then raise exception 'BYOK_NON_INCLUSO'; end if;
  if p_provider not in ('anthropic', 'openai', 'gemini', 'xai', 'custom') then raise exception 'Provider non valido'; end if;
  mdl := btrim(coalesce(p_model, ''));
  if mdl = '' then mdl := case p_provider when 'anthropic' then 'claude-sonnet-4-5' when 'openai' then 'gpt-5-mini' when 'gemini' then 'gemini-2.5-flash' when 'xai' then 'grok-4.3' else '' end; end if;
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

-- verifica finale (sola lettura)
select pg_get_constraintdef(oid) as check_provider
  from pg_constraint where conname = 'user_ai_connections_provider_check';
