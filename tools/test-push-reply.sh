#!/usr/bin/env bash
# Prova supabase/notifica-risposta-step75.sql su un PostgreSQL vero e temporaneo (serve solo postgresql installato). Uso: bash tools/test-push-reply.sh
set -eu; cd "$(dirname "$0")/.."; B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); U=""; [ "$(id -u)" = 0 ] && U=postgres && chown postgres "$D"
run() { if [ -n "$U" ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
trap 'run "$B/pg_ctl -D $D/d -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
run "$B/initdb -D $D/d -A trust -U postgres" >/dev/null; run "$B/pg_ctl -D $D/d -o '-k $D -c listen_addresses=' -w start" >/dev/null
cp supabase/notifica-risposta-step75.sql "$D/s.sql"; chmod 644 "$D/s.sql"
cat > "$D/t.sql" <<'S'
\set ON_ERROR_STOP 1
\pset tuples_only on
set client_min_messages = warning;
create role anon; create role authenticated; create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid $$;
create table profiles(id uuid primary key, name text, role text, pro_id uuid, deleted_at timestamptz);
create table messages(id bigserial primary key, client_id uuid not null, pro_id uuid not null, sender uuid not null, body text not null default '', created_at timestamptz not null default now(), read_at timestamptz, kind text not null default 'text', file_name text, file_type text, sender_type text);
create table exercise_notes(id bigserial primary key, client_id uuid not null, pro_id uuid not null, exercise_id bigint not null, workout_id bigint, sender uuid not null, body text not null default '', created_at timestamptz default now(), read_at timestamptz);
create table workout_logs(id bigserial primary key, client_id uuid, pro_id uuid, seen_at timestamptz);
create table feedback(id bigserial primary key, user_id uuid); create table feedback_msgs(id bigserial primary key, feedback_id bigint, sender uuid, name text, body text);
create table com_comments(id bigserial primary key, post_id bigint, author uuid, author_name text, body text);
create table notifications(id bigserial primary key, user_id uuid, ref text, read_at timestamptz);
create table form_assign(id bigserial primary key, status text); create table spia(t text, id bigint);
create function push_event() returns trigger language plpgsql as $$ begin insert into spia values (tg_table_name, new.id); return new; end $$;
create trigger push_messages after insert on messages for each row execute function push_event();
create function can_feedback(f bigint) returns boolean language sql stable security definer as $$ select exists(select 1 from feedback where id = f and user_id = auth.uid()) or auth.uid() = '00000000-0000-0000-0000-00000000000a' $$;
create function can_see_post(p bigint) returns boolean language sql stable as $$ select p = 1 $$; create function post_comment_ok(p bigint) returns boolean language sql stable as $$ select true $$;
\ir s.sql
\ir s.sql
insert into profiles values ('00000000-0000-0000-0000-00000000000a','Coach','pro',null,null),('00000000-0000-0000-0000-00000000000c','Mario Prova','client','00000000-0000-0000-0000-00000000000a',null);
create function v(ok boolean, m text) returns text language sql as $$ select case when ok then 'OK  ' else 'ERR ' end || m $$;
\set A '00000000-0000-0000-0000-00000000000a'
\set C '00000000-0000-0000-0000-00000000000c'
insert into messages(client_id,pro_id,sender,body) values (:'C',:'A',:'C','ciao'),(:'C',:'A',:'C','ci sei?'); insert into messages(client_id,pro_id,sender,body) values (:'C',:'A',:'C','dopo');
insert into notifications(user_id,ref) values (:'A','msg:1'),(:'A','msg:2'),(:'A','msg:3'),(:'A','wl:5'); insert into workout_logs(id) values (5); insert into exercise_notes(client_id,pro_id,exercise_id,workout_id,sender,body) values (:'C',:'A',77,8,:'C','brucia'); insert into feedback(user_id) values (:'C');
insert into push_actions(tok,user_id,client_id,pro_id,kind,ref,nref,label) values
 ('00000000-0000-0000-0000-000000000001',:'A',:'C',:'A','msg','msg-2','msg:2',null),('00000000-0000-0000-0000-000000000002',:'A',:'C',:'A','att','wl-5','wl:5','Allenamento «Upper A»'),
 ('00000000-0000-0000-0000-000000000003',:'A',:'C',:'A','en','en-1','en:1',null),('00000000-0000-0000-0000-000000000004',:'C',:'C',:'A','fb','fb-1',null,null),('00000000-0000-0000-0000-000000000005',:'C',:'C',:'A','com','com-1',null,null),
 ('00000000-0000-0000-0000-000000000006',:'A',:'C',:'A','att','fd-00000000-0000-0000-0000-00000000000c-2026-12-25',null,'Pranzo'),('00000000-0000-0000-0000-000000000007',:'C',:'C',:'A','com','com-2',null,null);
insert into push_actions(tok,user_id,client_id,pro_id,kind,ref,expires_at) values ('00000000-0000-0000-0000-000000000009',:'A',:'C',:'A','msg','msg-2',now()-interval '1 minute');
truncate spia;
\set K '11111111-1111-1111-1111-111111111111'
set role anon;
create temp table r(k text, j jsonb);
insert into r values ('msg', push_reply('00000000-0000-0000-0000-000000000001','Arrivo! ',:'K')),('dop', push_reply('00000000-0000-0000-0000-000000000001','Arrivo!',:'K')),
 ('wl', push_reply('00000000-0000-0000-0000-000000000002','🔥',:'K')),('en', push_reply('00000000-0000-0000-0000-000000000003','scala il carico',:'K')),('fb', push_reply('00000000-0000-0000-0000-000000000004','ok',:'K')),
 ('com', push_reply('00000000-0000-0000-0000-000000000005','bravi',:'K')),('com2', push_reply('00000000-0000-0000-0000-000000000007','x',:'K')),('fd', push_reply('00000000-0000-0000-0000-000000000006','👏',:'K')),
 ('sca', push_reply('00000000-0000-0000-0000-000000000009','x',:'K')),('fin', push_reply('99999999-0000-0000-0000-000000000009','x',:'K')),('vuo', push_reply('00000000-0000-0000-0000-000000000001','  ','22222222-1111-1111-1111-111111111111'));
do $$ begin perform 1 from push_actions; raise exception 'LETTA'; exception when insufficient_privilege then null; end $$;
reset role;
select v((select (j->>'ok')::bool from r where k='msg') and (select count(*)=1 from messages where sender=:'A' and body='Arrivo!' and file_type is null),'risposta a un messaggio salvata in chat, come se scritta dall''app');
select v((select j->>'gia' from r where k='dop')='true','lo stesso invio ripetuto non crea doppioni');
select v((select read_at is not null from messages where id=1) and (select read_at is not null from messages where id=2) and (select read_at is null from messages where id=3),'segnati letti i messaggi fino a quello, non quello arrivato dopo');
select v((select count(*)=2 from notifications where ref in ('msg:1','msg:2') and read_at is not null) and (select read_at is null from notifications where ref='msg:3'),'e le loro notifiche');
select v((select count(*)=1 from messages where file_type='re/wl-5' and file_name='Allenamento «Upper A»' and body='🔥') and (select seen_at is not null from workout_logs where id=5) and (select read_at is not null from notifications where ref='wl:5'),'reazione a un allenamento: messaggio con la citazione, allenamento visto, notifica letta');
select v((select count(*)=1 from messages where file_type like 're/fd-%' and body='👏'),'reazione al diario (riferimento senza numero)');
select v((select count(*)=1 from exercise_notes where exercise_id=77 and workout_id=8 and sender=:'A') and (select read_at is not null from exercise_notes where id=1),'risposta a una nota: resta sotto lo stesso esercizio');
select v((select count(*)=1 from feedback_msgs where name='Mario Prova') and (select count(*)=1 from com_comments where author_name='Mario Prova'),'segnalazioni e community: risposta col nome');
select v((select j->>'err' from r where k='com2')='eliminato','post che non si può vedere: rifiutato');
select v((select j->>'err' from r where k='sca')='scaduto' and (select j->>'err' from r where k='fin')='scaduto' and (select j->>'err' from r where k='vuo')='vuoto','codice scaduto, inventato o testo vuoto: rifiutati');
select v((select count(*) from spia where t='messages')=3 and (select count(*) from spia where t='exercise_notes')=1,'ogni risposta fa partire la push alla persona');
update form_assign set status=status; insert into form_assign(status) values('todo'); update form_assign set status='done'; update form_assign set status='done';
select v((select count(*) from spia where t='form_assign')=1,'questionario compilato: un avviso solo');
select v((push_reply('00000000-0000-0000-0000-000000000006',null,null,true)->>'ok')='true' and (select count(*) from messages where file_type like 're/fd-%')=1,'«Segna letto» non scrive niente');
update profiles set pro_id=null where id=:'C';
select v((push_reply('00000000-0000-0000-0000-000000000002','x','33333333-1111-1111-1111-111111111111')->>'err')='scollegato','cliente non più collegato: rifiutato');
S
chmod 755 "$D"; chmod 644 "$D/t.sql"; O=$(run "$B/psql -h $D -U postgres -q -f $D/t.sql" 2>&1) || { echo "$O"; exit 1; }
echo "$O" | sed 's/^ //;/^$/d'; ! echo "$O" | grep -q 'ERR'
