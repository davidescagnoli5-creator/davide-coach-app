#!/bin/bash
# Prova dello step 78 su un Postgres locale vuoto: nessun contatto con il database vero. bash tools/promemoria/prova.sh
cd "$(dirname "$0")/../.." || exit 2
B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); chmod 777 "$D"; P=54$((RANDOM % 90 + 10)); AS="su postgres -c"; [ "$(id -u)" = 0 ] || AS="bash -c"
$AS "$B/initdb -D $D/d -A trust -E UTF8 --locale=C.UTF-8 >/dev/null && $B/pg_ctl -D $D/d -o '-p $P -k $D' -l $D/log -w start >/dev/null" || exit 2
trap '$AS "$B/pg_ctl -D $D/d -m immediate stop >/dev/null"; rm -rf "$D"' EXIT
Q="psql -h $D -p $P -U postgres -v ON_ERROR_STOP=1 -q"
$Q <<'S' || exit 1
create role anon; create role authenticated; create schema auth; create schema net; create schema cron;
create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
create table public.profiles(id uuid primary key, pro_id uuid);
create table public.notifications(id bigserial primary key, user_id uuid not null, title text, body text, url text, category text, read_at timestamptz, created_at timestamptz default now(), type text, ref text);
create unique index on public.notifications(user_id, ref);
create table net.sent(body jsonb); create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.sent values (body); select 1::bigint $$;
create table cron.job(jobname text, schedule text, command text); create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ insert into cron.job values (a, b, c); select 1::bigint $$;
S
$Q -f supabase/promemoria-step62.sql >/dev/null && $Q -f supabase/notifica-azioni-step74.sql >/dev/null || exit 1
U=11111111-1111-1111-1111-111111111111
# prima dello step 78: una occorrenza di ieri confermata ma con notifica ancora «da leggere», una di ieri senza risposta
$Q <<S || exit 1
insert into auth.users values ('$U'); insert into profiles values ('$U', null);
insert into client_reminders(id, user_id, kind, times) values (1, '$U', 'water', array[to_char(now() at time zone 'Europe/Rome', 'HH24:MI')]), (2, '$U', 'water', array[to_char(now() at time zone 'Europe/Rome', 'HH24:MI')]);
insert into client_reminder_log(reminder_id, user_id, day, slot, status, amount_ml) select 1, '$U', (now() at time zone 'Europe/Rome')::date - 1, s, x, y from (values ('09:00', 'done', 250), ('11:00', 'sent', null::int)) v(s, x, y);
insert into notifications(user_id, type, ref) select '$U', 'reminder', 'rem:1:' || day || ':' || slot from client_reminder_log;
S
PRIMA=$($Q -At -c "select (select count(*) from notifications) || '/' || (select count(*) from client_reminder_log)")
$Q -f supabase/promemoria-occorrenze-step78.sql >/dev/null && $Q -f supabase/promemoria-occorrenze-step78.sql >/dev/null || exit 1 # due volte: si può rilanciare
$Q <<S || exit 1
create function ok(c boolean, m text) returns void language plpgsql as \$\$ begin if c is not true then raise exception 'ERR %', m; end if; raise notice 'OK  %', m; end \$\$;
grant execute on function ok(boolean, text) to authenticated;
select ok('$PRIMA' = (select count(*) from notifications) || '/' || (select count(*) from client_reminder_log), 'nessuna riga persa');
select ok((select read_at is not null from notifications where ref like '%:09:00'), 'ieri confermato: notifica letta'); select ok((select read_at is null from notifications where ref like '%:11:00'), 'ieri senza risposta: resta da vedere');
select reminders_tick(); select reminders_tick();
select ok((select count(*) = 1 from client_reminder_log where day = (now() at time zone 'Europe/Rome')::date), 'due giri e due promemoria uguali: una sola occorrenza');
select ok((select count(*) = 1 from net.sent), 'e un solo invio');
select ok((select title ~ '^È ora di bere · (lun|mar|mer|gio|ven|sab|dom) \d+ [a-z]{3}, \d\d:\d\d\$' and body ~ '^Promemoria di .+ \d+ [a-z]+, ore \d\d:\d\d\. ' and url ~ '&day=\d{4}-\d\d-\d\d\$' from notifications order by id desc limit 1), 'giorno e ora in titolo, testo e indirizzo');
-- risposta del cliente con i suoi permessi
set role authenticated; set test.uid = '$U'; reset role; grant select, insert, update on notifications to authenticated; grant select on profiles to authenticated; set role authenticated; set test.uid = '$U';
update client_reminder_log set status = 'done', amount_ml = 250 where day = (now() at time zone 'Europe/Rome')::date;
select ok((select read_at is not null from notifications order by id desc limit 1), 'OK: letta quella occorrenza'); select ok((select read_at is null from notifications where ref like '%:11:00'), 'OK: le altre non cambiano');
update client_reminder_log set status = 'sent', amount_ml = null where day = (now() at time zone 'Europe/Rome')::date;
select ok((select read_at is null from notifications order by id desc limit 1), 'Togli: torna da vedere');
update client_reminder_log set archived_at = now() where slot = '11:00'; select ok((select read_at is not null from notifications where ref like '%:11:00') and (select status = 'sent' from client_reminder_log where slot = '11:00'), 'Archivia: letta, stato conservato');
reset role;
-- tasto nella notifica Android, rimandato, secondo dispositivo
select ok((reminder_quick(tok, 330) ->> 'ok')::boolean, 'tasto nella notifica') from client_reminder_log where day = (now() at time zone 'Europe/Rome')::date;
select ok((select read_at is not null from notifications order by id desc limit 1), 'tasto nella notifica: letta'); select ok((reminder_quick(tok, 500) ->> 'gia')::boolean, 'seconda risposta da un altro dispositivo: non conta due volte') from client_reminder_log where day = (now() at time zone 'Europe/Rome')::date;
insert into client_reminder_log(reminder_id, user_id, day, slot, status) values (1, '$U', (now() at time zone 'Europe/Rome')::date, '00:00', 'pending'); select reminders_tick(); select ok((select count(*) = 1 from notifications where ref like '%:00:00'), 'rimandato: parte una volta'); select reminders_tick(); select ok((select count(*) = 2 from net.sent), 'e un solo invio');
S
echo "Tutto OK"
