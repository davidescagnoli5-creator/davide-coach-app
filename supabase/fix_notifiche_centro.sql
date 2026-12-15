-- Step 54 (15/12, già eseguito in produzione): ripara il centro notifiche in-app e la notifica
-- dei cambi di stato delle segnalazioni. Solo aggiunte, idempotente, nessun dato toccato.
-- 1) La tabella notifications in produzione era una versione precedente senza "type" e "ref":
--    la Edge Function push non riusciva a salvare nulla nel centro (0 righe dal primo giorno).
alter table public.notifications add column if not exists type text not null default '';
alter table public.notifications add column if not exists ref text;
create unique index if not exists notifications_user_ref_uq on public.notifications (user_id, ref);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;
-- 2) Il trigger push_feedback in produzione scattava solo all'INSERT: i cambi di stato
--    (es. "Risolta, da verificare") non arrivavano all'autore.
create or replace trigger push_feedback after insert or update of status, reply on public.feedback
  for each row execute function public.push_event();
notify pgrst, 'reload schema';
