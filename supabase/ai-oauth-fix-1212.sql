-- Fix 12/12: "Collegamento non avviato" su «Accedi con il tuo account».
-- Causa: il verifier PKCE resta in Vault con nome fisso 'ai-oauth-<utente>' quando la riga di stato
-- viene cancellata senza la sua secret (pulizia scaduti di un altro utente): il create_secret successivo
-- viola secrets_name_idx (23505) e ogni nuovo tentativo fallisce per sempre.
-- Ora: si cancellano le secret orfane per nome, la pulizia dei scaduti cancella anche le loro secret,
-- e il nome include l'inizio dello state (mai più collisioni).
create or replace function public.ai_oauth_begin(p_user uuid, p_provider text, p_state_hash text, p_verifier text, p_model text, p_return_to text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare sid uuid;
begin
  if p_user is null or p_provider <> 'openrouter' then raise exception 'oauth non valido'; end if;
  if coalesce(p_state_hash, '') = '' or coalesce(p_verifier, '') = '' then raise exception 'oauth non valido'; end if;
  if not public.ai_byok_ok_for(p_user) then raise exception 'BYOK_NON_INCLUSO'; end if;
  delete from vault.secrets where id in (select verifier_secret_id from public.ai_oauth_states
    where verifier_secret_id is not null and ((user_id = p_user and provider = p_provider) or expires_at < now()));
  delete from public.ai_oauth_states where (user_id = p_user and provider = p_provider) or expires_at < now();
  delete from vault.secrets where name like 'ai-oauth-' || p_user::text || '%';
  sid := vault.create_secret(p_verifier, 'ai-oauth-' || p_user::text || '-' || left(p_state_hash, 12), 'Verifier PKCE temporaneo (Collega la tua AI)');
  insert into public.ai_oauth_states (state_hash, user_id, provider, verifier_secret_id, model, return_to, expires_at)
  values (p_state_hash, p_user, p_provider, sid, coalesce(p_model, ''), coalesce(p_return_to, ''), now() + interval '10 minutes');
end $$;
