-- Audit 10/12: due correzioni al database. Non cancella nessun dato.
-- 1) Periodizzazione (step 30 mai applicato): le schede salvano macrociclo, mesociclo e microcicli.
alter table public.workouts add column if not exists cycle jsonb;

-- 2) Messaggi in chat: il controllo vecchio accettava solo testo o vocali, quindi bloccava
--    allegati (kind = 'file') e il messaggio di benvenuto del Coach AI (kind = 'welcome').
--    Nuova regola: solo i vocali devono avere il file audio.
alter table public.messages drop constraint if exists messages_audio_check;
alter table public.messages add constraint messages_audio_check check (kind <> 'audio' or audio_path is not null) not valid;

select 'ok: periodizzazione e chat sistemate' as esito
where exists (select 1 from information_schema.columns where table_schema='public' and table_name='workouts' and column_name='cycle')
  and exists (select 1 from pg_constraint where conname='messages_audio_check' and pg_get_constraintdef(oid) like '%<>%');
