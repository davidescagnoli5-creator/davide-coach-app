-- Step 55 (15/12): chi scrive un'idea o una segnalazione riceve una notifica ogni volta che ci si agisce sopra.
-- Solo aggiunte, idempotente, nessun dato toccato. Coperti: cambio di stato, risposta, unione a una simile,
-- pubblicazione, priorità, messaggi nella conversazione (già attivo) e commenti pubblici (nuovo).

-- 1) come push_event, ma per le modifiche manda anche i valori di prima: la Edge Function capisce cosa è cambiato
create or replace function public.push_event_fb()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
    body := jsonb_build_object('t', TG_TABLE_NAME, 'op', TG_OP, 'id', new.id, 'row', to_jsonb(new) - 'files',
      'old', jsonb_build_object('status', old.status, 'reply', old.reply, 'dup_of', old.dup_of, 'shared', old.shared, 'prio', old.prio)),
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;

-- 2) nuove segnalazioni: come prima (solo INSERT); modifiche: solo quando un valore cambia davvero
create or replace trigger push_feedback after insert on public.feedback
  for each row execute function public.push_event();
create or replace trigger push_feedback_upd after update of status, reply, dup_of, shared, prio on public.feedback
  for each row when (old.status is distinct from new.status or old.reply is distinct from new.reply
    or old.dup_of is distinct from new.dup_of or old.shared is distinct from new.shared or old.prio is distinct from new.prio)
  execute function public.push_event_fb();

-- 3) commenti pubblici → autore della segnalazione e amministratore
create or replace trigger push_feedback_comments after insert on public.feedback_comments
  for each row execute function public.push_event();

select (select count(*) from pg_trigger where tgname in ('push_feedback','push_feedback_upd','push_feedback_comments') and not tgisinternal) as trigger_ok;
