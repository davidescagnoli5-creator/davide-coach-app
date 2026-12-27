#!/bin/bash
# Prova delle regole di supabase/viaggi-step76.sql su un Postgres vero e vuoto (locale, usa e getta).
# Uso: PGBIN=/usr/lib/postgresql/16/bin bash tools/viaggi/rls.sh
set -e; cd "$(dirname "$0")/../.."
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"; D=$(mktemp -d); chmod 777 "$D"; PORT=${PORT:-54391}
AS=""; [ "$(id -u)" = 0 ] && AS="runuser -u postgres --"
$AS "$PGBIN/initdb" -D "$D/db" -U postgres >/dev/null
$AS "$PGBIN/pg_ctl" -D "$D/db" -o "-p $PORT -k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null
trap '$AS "$PGBIN/pg_ctl" -D "$D/db" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
P="psql -h $D -p $PORT -U postgres -v ON_ERROR_STOP=1 -q -At"
$P -f tools/viaggi/rls-base.sql
$P -f supabase/viaggi-step76.sql | grep -qx '6|30' && echo "ok  6 tabelle, 30 regole"
$P -f supabase/viaggi-step76.sql >/dev/null && echo "ok  si può rieseguire"
$P -f tools/viaggi/rls-test.sql 2>&1 | sed 's/^.*NOTICE:  //'
