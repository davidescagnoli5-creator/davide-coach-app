-- Step 41: due colonne che la funzione Oura in produzione usa ma che mancano nel database.
-- Solo aggiunte: non cancella e non modifica nessun dato.
alter table public.wearable_daily add column if not exists temp_dev numeric;
alter table public.wearable_connections add column if not exists meta jsonb;
select 'ok: colonne Oura aggiunte' as esito;
