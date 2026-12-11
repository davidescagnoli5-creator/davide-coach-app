#!/usr/bin/env bash
# Prova ai-core.sql su un Postgres locale con pgvector: applica, riapplica (idempotenza), testa RLS,
# poi ritorno indietro e nuova applicazione. Uso: PGHOST=/tmp PGPORT=5499 bash tools/ai-core-test/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGOPTIONS="-c client_min_messages=warning"
P="psql -X -q -v ON_ERROR_STOP=1 -U postgres"
$P -c "drop database if exists ai_core_test" -c "create database ai_core_test"
P="$P -d ai_core_test"
$P -f tools/ai-core-test/bootstrap.sql
$P -f supabase/ai-core.sql
$P -f supabase/ai-core.sql            # seconda volta: deve passare senza errori
$P -f tools/ai-core-test/tests.sql
$P -tA -c "select case when passed then 'OK   ' else 'FALLITO ' end || name from t.results order by n"
$P -tA -c "select 'TOTALE ' || count(*) filter (where passed) || ' superati, ' || count(*) filter (where not passed) || ' falliti' from t.results"
$P -f supabase/ai-core-rollback.sql
$P -tA -c "select 'tabelle ai_ nuove dopo il ritorno indietro: ' || count(*) from information_schema.tables where table_schema='public' and table_name in ('ai_decisions','ai_usage','ai_knowledge_docs','ai_credits')"
$P -f supabase/ai-core.sql
$P -tA -c "select 'riapplicazione dopo il ritorno indietro: ' || count(*) || ' tabelle' from information_schema.tables where table_schema='public' and table_name like 'ai\_%' and table_name not in ('ai_path_changes','ai_audit_log','ai_daily','ai_triangulation_runs')"
