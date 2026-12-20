\set ON_ERROR_STOP 0
\pset tuples_only on
\set P '00000000-0000-0000-0000-0000000000a1'
\set C '00000000-0000-0000-0000-0000000000c1'
\set P2 '00000000-0000-0000-0000-0000000000a2'
-- cliente sceglie full, coach_edit
set role authenticated; select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1"}',false);
insert into client_cal(client_id, level, ai, coach_edit) values (:'C','busy',true,true);
select 'T1 busy forza coach_edit=false', coach_edit = false from client_cal;
update client_cal set level='full', coach_edit=true; select 'T2 full + coach_edit', coach_edit from client_cal;
-- coach inserisce
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1"}',false);
insert into client_cal_adds(client_id,pro_id,made_by,kind,title,starts_at,ends_at) values (:'C',:'P','ai','train','Allenamento', now()+interval '1 day', now()+interval '1 day 1 hour');
select 'T3 coach inserisce', count(*)=1 from client_cal_adds;
update client_cal_adds set starts_at=starts_at+interval '1 hour', ends_at=ends_at+interval '1 hour';
-- altro coach
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a2"}',false);
select 'T5 altro coach non vede', count(*)=0 from client_cal_adds;
insert into client_cal_adds(client_id,pro_id,made_by,title,starts_at,ends_at) values (:'C',:'P2','coach','x', now(), now()+interval '1 hour');
-- revoca
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1"}',false);
update client_cal set coach_edit=false;
select 'T6 cliente vede gli impegni del coach', count(*)=1 from client_cal_adds;
insert into client_cal_adds(client_id,made_by,title,starts_at,ends_at) values (:'C','client','Spesa', now()+interval '2 day', now()+interval '2 day 1 hour');
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1"}',false);
insert into client_cal_adds(client_id,pro_id,made_by,title,starts_at,ends_at) values (:'C',:'P','coach','dopo revoca', now(), now()+interval '1 hour');
select 'T7 coach legge ancora (sola lettura)', count(*)=2 from client_cal_adds;
update client_cal_adds set title='hack' where made_by='client'; select 'T8 dopo revoca il coach non modifica', count(*)=0 from client_cal_adds where title='hack';
reset role;
select 'T9 avvisi al cliente (aggiunto+spostato, non il suo)', string_agg(body, ' | ' order by id) from notifications;
select 'T10 push chiamate', count(*) from net.calls;
set role anon; select 'T11 feed iCal', jsonb_array_length(cal_feed_adds(repeat('ab',16))) = 2, cal_feed_adds('nope') is null; reset role;
