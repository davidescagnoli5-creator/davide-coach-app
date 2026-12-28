#!/bin/bash
# Prova delle regole di supabase/attivita-guidate-step79.sql su un Postgres vero e vuoto (locale, usa e getta).
# Uso: PGBIN=/usr/lib/postgresql/16/bin bash tools/guidate/rls.sh
set -eo pipefail; cd "$(dirname "$0")/../.."
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"; D=$(mktemp -d); chmod 777 "$D"; PORT=${PORT:-54392}
AS=""; [ "$(id -u)" = 0 ] && AS="runuser -u postgres --"
$AS "$PGBIN/initdb" -D "$D/db" -U postgres >/dev/null
$AS "$PGBIN/pg_ctl" -D "$D/db" -o "-p $PORT -k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null
trap '$AS "$PGBIN/pg_ctl" -D "$D/db" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
P="psql -h $D -p $PORT -U postgres -v ON_ERROR_STOP=1 -q -At"
$P -f tools/guidate/rls-base.sql
$P -f supabase/attivita-guidate-step79.sql | grep -qx '7|12' && echo "ok  7 tabelle, 12 regole"
$P -f supabase/attivita-guidate-step79.sql >/dev/null && echo "ok  si può rieseguire"
$P -f tools/guidate/rls-test.sql 2>&1 | sed 's/^.*NOTICE:  //' | grep -E "^ok|NO |ERROR"
