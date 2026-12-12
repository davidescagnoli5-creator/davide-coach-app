-- Quasar: lettura delle foto dei pasti con il modello con visione gratuito dell'app coach (Cloudflare llama-4-scout).
-- Stesso ponte di quasar_ai_start: solo il titolare, la chiave resta nel database, la foto non viene salvata.
create or replace function public.quasar_ai_start_img(p_system text, p_user text, p_image text, p_mime text default 'image/jpeg', p_max int default 900)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_key text; v_url text; v_id bigint;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_owner) then raise exception 'solo il titolare'; end if;
  if coalesce(p_image, '') = '' or length(p_image) > 2000000 then raise exception 'foto mancante o troppo grande'; end if;
  select v into v_key from public.push_cfg where k = 'flows_ai_key';
  select v into v_url from public.push_cfg where k = 'flows_ai_url';
  if coalesce(v_key, '') = '' then raise exception 'AI non configurata'; end if;
  select net.http_post(
    url := coalesce(nullif(v_url, ''), 'https://app-salute-davide.vercel.app/api/coach'),
    body := jsonb_build_object('system', left(coalesce(p_system, ''), 8000), 'user', left(coalesce(p_user, ''), 12000),
      'image', p_image, 'mime', case when p_mime in ('image/png', 'image/webp') then p_mime else 'image/jpeg' end,
      'maxTokens', least(greatest(coalesce(p_max, 900), 50), 1000)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-flows-ai', v_key),
    timeout_milliseconds := 60000) into v_id;
  return v_id;
end $$;
revoke all on function public.quasar_ai_start_img(text, text, text, text, int) from public, anon;
grant execute on function public.quasar_ai_start_img(text, text, text, text, int) to authenticated;
