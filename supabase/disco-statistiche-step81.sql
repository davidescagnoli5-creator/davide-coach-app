-- Step 81: azzera ogni settimana le statistiche interne delle query (pg_stat_statements).
-- Non tocca clienti, piani, messaggi o altri dati di Meridian. Si può rieseguire.
-- Perché: il monitoraggio di Supabase le rilegge ogni minuto e, quando crescono, scrive circa 3 GB al giorno di file temporanei.

-- 1) subito
select extensions.pg_stat_statements_reset();

-- 2) poi ogni lunedì alle 03:50 UTC
select cron.schedule('stats_reset_weekly', '50 3 * * 1', 'select extensions.pg_stat_statements_reset()');
