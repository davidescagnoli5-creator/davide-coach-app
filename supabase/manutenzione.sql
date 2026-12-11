-- AS · Manutenzione a costo zero (2026-12-11). Da eseguire in finestra tranquilla (sera/notte):
-- VACUUM (ANALYZE) aggiorna le statistiche del planner e recupera spazio morto; su Nano da
-- 0,5 GB va fatto una tabella alla volta per non saturare la memoria.

-- 0) Fotografia prima: dimensioni, tuple morte, bloat stimato
select relname, pg_size_pretty(pg_total_relation_size(relid)) as dimensione,
       n_live_tup, n_dead_tup, last_autovacuum, last_analyze
from pg_stat_user_tables
order by pg_total_relation_size(relid) desc limit 20;

-- 0b) Job pg_cron attivi in produzione (verifica: i sync wearables/gcal possono avere job
--     creati fuori dagli SQL del repo)
select jobname, schedule, active from cron.job order by jobname;

-- 0c) Indice duplicato segnalato dal Performance Advisor (1 occorrenza): individuarlo
select indexrelid::regclass as indice, indrelid::regclass as tabella, pg_get_indexdef(indexrelid) as definizione
from pg_index where indrelid in (
  select indrelid from pg_index group by indrelid, indkey having count(*) > 1)
order by tabella, indice;

-- 1) VACUUM (ANALYZE) sulle tabelle più calde — eseguire UNA riga alla volta
vacuum (analyze) public.meal_plans;
vacuum (analyze) public.workouts;
vacuum (analyze) public.form_assign;
vacuum (analyze) public.health_days;
vacuum (analyze) public.wearable_daily;
vacuum (analyze) public.messages;

-- 2) Rimozione indice duplicato — SOLO dopo aver visto l'output di 0c e con backup della definizione.
--    Sostituire <nome_indice> con l'indice ridondante (quello senza vincolo UNIQUE/PRIMARY KEY):
-- create table if not exists public._bak_indexes_20261211as as
--   select indexname, indexdef from pg_indexes where indexname = '<nome_indice>';
-- drop index if exists public.<nome_indice>;
-- Ripristino: eseguire la indexdef salvata nel backup.
