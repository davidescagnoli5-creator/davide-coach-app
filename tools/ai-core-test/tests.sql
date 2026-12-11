-- Test di isolamento e regole per ai-core.sql. Ogni riga di t.results è un controllo.
create schema if not exists t;
create table if not exists t.results (n serial, name text, passed boolean, detail text);
grant usage on schema t to anon, authenticated, service_role;
grant all on t.results to anon, authenticated, service_role;
grant all on sequence t.results_n_seq to anon, authenticated, service_role;
create or replace function t.ok(p_name text, p_cond boolean, p_detail text default '') returns void language sql security definer as
$$ insert into t.results (name, passed, detail) values (p_name, coalesce(p_cond, false), p_detail) $$;
grant execute on function t.ok(text, boolean, text) to anon, authenticated, service_role;
-- esegue sql come un utente e dice se ha dato errore
create or replace function t.fails(p_sql text) returns boolean language plpgsql as $$
begin execute p_sql; return false; exception when others then return true; end $$;
grant execute on function t.fails(text) to anon, authenticated, service_role;

-- persone di prova
insert into auth.users values
 ('00000000-0000-0000-0000-0000000000ad','admin@x'),('00000000-0000-0000-0000-00000000000a','proa@x'),
 ('00000000-0000-0000-0000-00000000000b','prob@x'),('00000000-0000-0000-0000-00000000000c','collab@x'),
 ('00000000-0000-0000-0000-0000000000a1','a1@x'),('00000000-0000-0000-0000-0000000000a2','a2@x'),
 ('00000000-0000-0000-0000-0000000000b1','b1@x'),('00000000-0000-0000-0000-0000000000f1','z@x');
insert into public.profiles (id, role, name, is_owner) values ('00000000-0000-0000-0000-0000000000ad','pro','Admin',true);
insert into public.profiles (id, role, name) values ('00000000-0000-0000-0000-00000000000a','pro','Pro A'),('00000000-0000-0000-0000-00000000000b','pro','Pro B'),('00000000-0000-0000-0000-00000000000c','pro','Collab A');
insert into public.profiles (id, role, name, pro_id) values
 ('00000000-0000-0000-0000-0000000000a1','client','A1','00000000-0000-0000-0000-00000000000a'),
 ('00000000-0000-0000-0000-0000000000a2','client','A2','00000000-0000-0000-0000-00000000000a'),
 ('00000000-0000-0000-0000-0000000000b1','client','B1','00000000-0000-0000-0000-00000000000b'),
 ('00000000-0000-0000-0000-0000000000f1','client','Autonomo',null);
insert into public.team_members (owner_id, member_id, status) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000c','active');
insert into public.pro_subs values ('00000000-0000-0000-0000-00000000000a','active',null,'pro','{}');  -- A ha l'AI, B no

-- dati di prova (come proprietario, senza RLS)
insert into public.ai_client_memory (client_id, pro_id, profile) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-00000000000a','{"corporeo":{"peso":80}}'),
 ('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-00000000000a','{}'),
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-00000000000b','{}');
insert into public.ai_client_events (client_id, pro_id, kind, body, client_visible, created_by) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-00000000000a','nota','visibile',true,null),
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-00000000000a','nota','nota interna del coach',false,null);
insert into public.ai_decisions (id, requested_by, pro_id, client_id, action, status, risk, client_visible) values
 ('d0000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','genera_piano','proposta','nessuno',false),
 ('d0000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000b1','genera_piano','proposta','nessuno',false),
 ('d0000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000f1',null,'00000000-0000-0000-0000-0000000000f1','rispondi_domanda','proposta','nessuno',false),
 ('d0000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-0000000000f1',null,'00000000-0000-0000-0000-0000000000f1','rispondi_domanda','proposta','allarme',false);
insert into public.ai_usage (payer_id, pro_id, client_id, feature, cost_usd, charged_usd) values
 ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','genera_piano',0.1,0.3),
 ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000b1','genera_piano',0.1,0.3);
insert into public.ai_credits (user_id, balance_usd) values ('00000000-0000-0000-0000-0000000000a1', 1.00);
-- metodo: un documento condiviso approvato, uno condiviso in bozza, uno privato di A
insert into public.ai_knowledge_docs (id, owner_id, shared, slug, title, universe, status, body) values
 ('c0000000-0000-0000-0000-000000000001', null, true, 'cinque-universi', 'I cinque universi', 'trasversale', 'approvato', 'x'),
 ('c0000000-0000-0000-0000-000000000002', null, true, 'bozza-condivisa', 'Bozza condivisa', 'corporeo', 'bozza', 'x'),
 ('c0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', false, 'metodo-di-a', 'Metodo privato di A', 'nutrizionale', 'approvato', 'x');
insert into public.ai_knowledge_chunks (doc_id, owner_id, shared, universe, pos, content, embedding)
select d.id, d.owner_id, d.shared, d.universe, 0, d.title,
       ('[' || array_to_string(array(select case when i = k then 1 else 0 end from generate_series(1,1024) i), ',') || ']')::extensions.vector
from (values ('c0000000-0000-0000-0000-000000000001'::uuid, 1), ('c0000000-0000-0000-0000-000000000002'::uuid, 2), ('c0000000-0000-0000-0000-000000000003'::uuid, 3)) v(id, k)
join public.ai_knowledge_docs d on d.id = v.id;

-- ── come Pro A ──
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select t.ok('A vede la memoria dei suoi 2 clienti e non di B', (select count(*) from public.ai_client_memory) = 2 and not exists (select 1 from public.ai_client_memory where client_id = '00000000-0000-0000-0000-0000000000b1'));
select t.ok('A non può scrivere memoria per un cliente di B', t.fails($$insert into public.ai_client_memory (client_id, profile) values ('00000000-0000-0000-0000-0000000000b1','{}')$$));
select t.ok('A vede anche la nota interna del suo cliente', (select count(*) from public.ai_client_events) = 2);
select t.ok('A vede solo la decisione del suo cliente', (select array_agg(id::text) from public.ai_decisions) = array['d0000000-0000-0000-0000-0000000000a1']);
select t.ok('A non può inserire decisioni direttamente', t.fails($$insert into public.ai_decisions (pro_id, client_id, action) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','genera_piano')$$));
select t.ok('A non può modificare una decisione senza ai_decide', (select count(*) from (select 1) x where not t.fails($$update public.ai_decisions set status='applicata'$$)) = 1 and (select status from public.ai_decisions where id='d0000000-0000-0000-0000-0000000000a1') = 'proposta');
select t.ok('A non può approvare la decisione di un cliente di B', t.fails($$select public.ai_decide('d0000000-0000-0000-0000-0000000000b1','approvata')$$));
select t.ok('A approva la decisione del suo cliente', (select status from public.ai_decide('d0000000-0000-0000-0000-0000000000a1','approvata','ok')) = 'approvata');
select t.ok('Una decisione approvata non si riapprova', t.fails($$select public.ai_decide('d0000000-0000-0000-0000-0000000000a1','approvata')$$));
select t.ok('A vede solo i consumi suoi', (select count(*) from public.ai_usage) = 1);
select t.ok('A (con piano AI) vede metodo condiviso approvato + il suo, non la bozza', (select array_agg(slug order by slug) from public.ai_knowledge_docs) = array['cinque-universi','metodo-di-a']);
select t.ok('Ricerca nel metodo per A: 2 risultati, il più vicino primo', (select array_agg(slug) from public.ai_kb_search(('[' || array_to_string(array(select case when i = 3 then 1 else 0 end from generate_series(1,1024) i), ',') || ']')::extensions.vector, 5)) = array['metodo-di-a','cinque-universi']);
select t.ok('A non può creare un documento condiviso', t.fails($$insert into public.ai_knowledge_docs (owner_id, shared, slug, title) values (null, true, 'furbo', 'Furbo')$$));
select t.ok('A non può attivare una regola non approvata', t.fails($$insert into public.ai_rules (owner_id, code, kind, name, active) values ('00000000-0000-0000-0000-00000000000a','X-1','soglia','x',true)$$));
select t.ok('A non può mettere in automatico azioni diverse dal messaggio del mattino', t.fails($$insert into public.ai_auto_modes (owner_id, action, enabled) values ('00000000-0000-0000-0000-00000000000a','genera_piano',true)$$));
select t.ok('A può attivare il messaggio del mattino automatico per un suo cliente', not t.fails($$insert into public.ai_auto_modes (owner_id, client_id, action, enabled) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','messaggio_mattino',true)$$));
select t.ok('A non può attivarlo per un cliente di B', t.fails($$insert into public.ai_auto_modes (owner_id, client_id, action, enabled) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000b1','messaggio_mattino',true)$$));
select t.ok('A non può addebitare crediti', t.fails($$select public.ai_charge('00000000-0000-0000-0000-0000000000a1', 0.1, null)$$));
select t.ok('A non può ricaricare crediti', t.fails($$select public.ai_topup('00000000-0000-0000-0000-00000000000a', 100)$$));
commit;

-- ── come collaboratore di A ──
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select t.ok('Il collaboratore vede i clienti del titolare, non quelli di B', (select count(*) from public.ai_client_memory) = 2);
select t.ok('Il collaboratore vede il metodo privato dello studio', exists (select 1 from public.ai_knowledge_docs where slug = 'metodo-di-a'));
commit;

-- ── come Pro B (senza piano AI) ──
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select t.ok('B vede solo il suo cliente', (select array_agg(client_id::text) from public.ai_client_memory) = array['00000000-0000-0000-0000-0000000000b1']);
select t.ok('B non vede decisioni di A', not exists (select 1 from public.ai_decisions where pro_id = '00000000-0000-0000-0000-00000000000a'));
select t.ok('B senza piano AI non vede il metodo condiviso né quello di A', (select count(*) from public.ai_knowledge_docs) = 0);
select t.ok('Ricerca nel metodo per B: nessun risultato', (select count(*) from public.ai_kb_search(('[' || array_to_string(array(select case when i = 1 then 1 else 0 end from generate_series(1,1024) i), ',') || ']')::extensions.vector, 5)) = 0);
commit;

-- ── come cliente A1 ──
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select t.ok('A1 vede solo la propria memoria', (select array_agg(client_id::text) from public.ai_client_memory) = array['00000000-0000-0000-0000-0000000000a1']);
select t.ok('A1 non vede la nota interna del coach', (select array_agg(body) from public.ai_client_events) = array['visibile']);
select t.ok('A1 può segnalare un dolore', not t.fails($$insert into public.ai_client_events (client_id, kind, body) values ('00000000-0000-0000-0000-0000000000a1','dolore','spalla destra 5/10 da ieri')$$));
select t.ok('A1 non può scrivere eventi per A2', t.fails($$insert into public.ai_client_events (client_id, kind, body) values ('00000000-0000-0000-0000-0000000000a2','dolore','x')$$));
select t.ok('A1 non può scriversi una consulenza (riservata al coach)', t.fails($$insert into public.ai_client_events (client_id, kind, body) values ('00000000-0000-0000-0000-0000000000a1','consulenza','x')$$));
select t.ok('A1 non può modificare la propria memoria', (select count(*) from (select 1) x where not t.fails($$update public.ai_client_memory set profile='{}'$$)) = 1 and (select profile->'corporeo'->>'peso' from public.ai_client_memory) = '80');
select t.ok('A1 non vede la decisione non ancora visibile', (select count(*) from public.ai_decisions) = 0);
select t.ok('A1 non può cambiare il proprio saldo', t.fails($$update public.ai_credits set balance_usd = 999$$));
select t.ok('A1 può cambiare la soglia di avviso', not t.fails($$update public.ai_credits set alert_at_pct = 30$$));
select t.ok('A1 vede il proprio saldo', (public.ai_my_wallet()->>'saldo_usd')::numeric = 1.00);
commit;

-- ── come cliente autonomo ──
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select t.ok('Il cliente autonomo vede le proprie richieste', (select count(*) from public.ai_decisions) = 2);
select t.ok('Il cliente autonomo approva la propria proposta', (select status from public.ai_decide('d0000000-0000-0000-0000-0000000000f1','approvata')) = 'approvata');
select t.ok('Con segnale d''allarme il cliente autonomo non può approvare', t.fails($$select public.ai_decide('d0000000-0000-0000-0000-0000000000f2','approvata')$$));
select t.ok('Il cliente autonomo non vede memoria di altri', (select count(*) from public.ai_client_memory) = 0);
commit;

-- ── anonimo ──
begin; set local role anon;
select t.ok('Anonimo: nessun accesso alle decisioni', t.fails($$select count(*) from public.ai_decisions$$));
select t.ok('Anonimo: nessun accesso alla memoria', t.fails($$select count(*) from public.ai_client_memory$$));
commit;

-- ── service role (Edge Function) ──
begin; set local role service_role; set local request.jwt.claim.role = 'service_role';
select t.ok('Addebito consentito entro il saldo', public.ai_charge('00000000-0000-0000-0000-0000000000a1', 0.40, null, 'prova') = 0.60);
select t.ok('Addebito oltre il saldo rifiutato', t.fails($$select public.ai_charge('00000000-0000-0000-0000-0000000000a1', 5, null)$$));
select t.ok('Ricarica da service role', public.ai_topup('00000000-0000-0000-0000-0000000000a1', 2, 'ricarica') = 2.60);
commit;
select t.ok('Movimenti registrati: 1 consumo + 1 ricarica', (select count(*) from public.ai_credit_moves where user_id = '00000000-0000-0000-0000-0000000000a1') = 2);

-- ── amministratore ──
begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select t.ok('L''amministratore crea il metodo condiviso', not t.fails($$insert into public.ai_knowledge_docs (owner_id, shared, slug, title) values (null, true, 'nuovo-doc', 'Nuovo')$$));
select t.ok('L''amministratore regala crediti', public.ai_topup('00000000-0000-0000-0000-0000000000b1', 1, 'omaggio') = 1);
commit;
