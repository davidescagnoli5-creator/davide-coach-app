-- PROPOSTA (da approvare, NON eseguita): persistenza lato server dell'override
-- «Salvataggio automatico» per singola scheda di allenamento.
-- Oggi l'override allenamento vive in localStorage (wkAuto:<id>, soloAuto:<id>):
-- funziona sullo stesso dispositivo ma non segue l'utente su altri dispositivi.
-- Solo aggiunte: nessuna DROP/DELETE. Eseguire solo con il sì di Davide.
-- Copia di sicurezza preventiva (regola app: backup prima di ogni modifica DB):
create table if not exists public._bak_workouts_20261211aj as
  select * from public.workouts;

alter table public.workouts
  add column if not exists autosave boolean; -- null = come le impostazioni, true/false = scelta sulla scheda

notify pgrst, 'reload schema';

-- Verifica (sola lettura):
-- select column_name, data_type, is_nullable from information_schema.columns
--  where table_schema='public' and table_name='workouts' and column_name='autosave';
