-- Quasar (fase di prova): ponte verso l'AI gratuita dell'app (/api/coach, Cloudflare Gemma) senza esporre la chiave.
-- Solo il titolare. La chiave resta nel database (push_cfg.flows_ai_key); la richiesta parte con pg_net e il risultato si legge dopo.
create or replace function public.quasar_ai_start(p_system text, p_user text, p_max int default 500)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_key text; v_url text; v_id bigint;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_owner) then raise exception 'solo il titolare'; end if;
  select v into v_key from public.push_cfg where k = 'flows_ai_key';
  select v into v_url from public.push_cfg where k = 'flows_ai_url';
  if coalesce(v_key, '') = '' then raise exception 'AI non configurata'; end if;
  select net.http_post(
    url := coalesce(nullif(v_url, ''), 'https://app-salute-davide.vercel.app/api/coach'),
    body := jsonb_build_object('system', left(coalesce(p_system, ''), 8000), 'user', left(coalesce(p_user, ''), 12000), 'maxTokens', least(greatest(coalesce(p_max, 500), 50), 1000)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-flows-ai', v_key),
    timeout_milliseconds := 60000) into v_id;
  return v_id;
end $$;

create or replace function public.quasar_ai_result(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_owner) then raise exception 'solo il titolare'; end if;
  select status_code, content, error_msg into r from net._http_response where id = p_id;
  if not found then return null; end if;
  return jsonb_build_object('status', r.status_code, 'content', left(r.content, 20000), 'error', r.error_msg);
end $$;

revoke all on function public.quasar_ai_start(text, text, int) from public, anon;
revoke all on function public.quasar_ai_result(bigint) from public, anon;
grant execute on function public.quasar_ai_start(text, text, int) to authenticated;
grant execute on function public.quasar_ai_result(bigint) to authenticated;
