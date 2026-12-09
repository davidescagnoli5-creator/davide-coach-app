-- Step 30: periodizzazione (macrocicli, mesocicli, microcicli).
-- Aggiunge a ogni scheda (workouts) le informazioni sulla fase: macrociclo, mesociclo, microcicli e scarichi.
-- Non tocca i dati esistenti: le schede attuali restano come sono (colonna vuota).
alter table public.workouts add column if not exists cycle jsonb;
comment on column public.workouts.cycle is 'Periodizzazione: {macro:{id,name,n}, meso:{i,name,phase,goal}, micro:[{deload,note,days}], tab:[microcicli della struttura], ses}';
select 'ok: colonna cycle presente' as esito from information_schema.columns where table_schema = 'public' and table_name = 'workouts' and column_name = 'cycle';
