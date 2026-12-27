-- Prova di supabase/client-live.sql su un Postgres locale: psql -f tools/calclient/pg/base.sql -f (viewas_ro finta) -f supabase/client-live.sql (due volte) -f questo file
\set ON_ERROR_STOP 1
create function pg_temp.chk(b boolean, m text) returns void language plpgsql as $$ begin if b is not true then raise exception 'ERR %', m; end if; raise notice 'OK %', m; end $$;
set role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1"}',false);
insert into client_live(k,v,t) values ('trDraft:x','{"a":1}',100);
select pg_temp.chk((select count(*)=1 from client_live),'il cliente legge la sua');
insert into client_live(k,v,t,b) values ('trDraft:x','{"a":2}',200,100) on conflict(user_id,k) do update set v=excluded.v,t=excluded.t,b=excluded.b,gone=excluded.gone;
select pg_temp.chk((select v->>'a'='2' and t=200 from client_live),'aggiornamento dalla versione giusta');
insert into client_live(k,v,t,b) values ('trDraft:x','{"a":9}',300,100) on conflict(user_id,k) do update set v=excluded.v,t=excluded.t,b=excluded.b,gone=excluded.gone;
select pg_temp.chk((select v->>'a'='2' and t=200 from client_live),'dispositivo indietro: non sovrascrive');
do $$ begin begin insert into client_live(user_id,k,v,t) values ('00000000-0000-0000-0000-0000000000c2','z','1',1); raise exception 'ERR scritto per un altro'; exception when insufficient_privilege then raise notice 'OK non scrive per un altro'; end; end $$;
do $$ begin begin delete from client_live; raise exception 'ERR cancellato'; exception when insufficient_privilege then raise notice 'OK nessuna cancellazione possibile'; end; end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1"}',false);
select pg_temp.chk((select count(*)=0 from client_live),'il coach non legge le bozze');
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","ro":"1"}',false);
do $$ begin begin insert into client_live(k,v,t) values ('ro','1',1); raise exception 'ERR vista cliente scrive'; exception when insufficient_privilege then raise notice 'OK in sola lettura non scrive'; end; end $$;
reset role; set role anon; do $$ begin begin perform * from client_live; raise exception 'ERR anon legge'; exception when insufficient_privilege then raise notice 'OK anon niente'; end; end $$;
