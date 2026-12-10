-- Catalogo notifiche completo + badge in tempo reale (2026-12-10).
-- Idempotente, nessun DROP di dati. Da eseguire dopo supabase/push.sql e supabase/notifications.sql.
--
-- 1) Le categorie del centro notifiche diventano il catalogo completo selezionabile in app:
--    messaggi, idee, clienti_nuovi, questionari, allenamenti, risposte, dolore, agenda,
--    pagamenti, wearable, ai, piani, promemoria, community, sistema (checkin resta per le righe vecchie).
-- 2) Nuovi eventi push: appuntamenti, nuovi clienti, abbonamenti/pagamenti, automazioni AI, dati wearable/salute.
-- 3) Realtime su notifications/feedback/feedback_msgs: il numeretto sul menu si aggiorna senza ricaricare.
-- 4) notifications_read_section: segna lette le notifiche di una sezione (apertura sezione = numeretto a zero).

-- ---------- 1) categorie ----------
alter table public.notifications drop constraint if exists notifications_category_check;
alter table public.notifications add constraint notifications_category_check
  check (category in ('messaggi','idee','clienti_nuovi','questionari','allenamenti','risposte','dolore','agenda','pagamenti','wearable','ai','piani','promemoria','community','sistema','checkin'));

-- ---------- 2) nuovi eventi ----------
create or replace trigger push_appointments after insert or update of status on public.appointments for each row execute function public.push_event();
create or replace trigger push_client_subs after insert or update on public.client_subs for each row execute function public.push_event();
create or replace trigger push_automation_runs after insert on public.automation_runs for each row execute function public.push_event();
create or replace trigger push_health_days after insert on public.health_days for each row execute function public.push_event();
create or replace trigger push_profiles_newclient_ins after insert on public.profiles for each row when (new.role = 'client' and new.pro_id is not null) execute function public.push_event();
create or replace trigger push_profiles_newclient_upd after update of pro_id on public.profiles for each row when (old.pro_id is null and new.pro_id is not null and new.role = 'client') execute function public.push_event();
-- wearable_metrics arriva con il collegamento wearable: trigger solo se la tabella esiste già
do $$ begin
  if to_regclass('public.wearable_metrics') is not null then
    execute 'create or replace trigger push_wearable_metrics after insert on public.wearable_metrics for each row execute function public.push_event()';
  end if;
end $$;

-- ---------- 3) realtime per i numeretti ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feedback') then
    alter publication supabase_realtime add table public.feedback;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feedback_msgs') then
    alter publication supabase_realtime add table public.feedback_msgs;
  end if;
end $$;

-- ---------- 4) segna lette le notifiche di una sezione ----------
create or replace function public.notifications_read_section(p_sec text) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and url like '/#' || p_sec || '%';
  get diagnostics n = row_count;
  update public.push_state set unread = (select count(*) from public.notifications where user_id = auth.uid() and read_at is null), updated_at = now() where user_id = auth.uid();
  return n;
end $$;
grant execute on function public.notifications_read_section(text) to authenticated;

-- ---------- verifica ----------
select
  (select pg_get_constraintdef(oid) from pg_constraint where conname = 'notifications_category_check') as vincolo_categorie,
  (select count(*) from pg_trigger where tgname in ('push_appointments','push_client_subs','push_automation_runs','push_health_days','push_profiles_newclient_ins','push_profiles_newclient_upd')) as trigger_nuovi,
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('notifications','feedback','feedback_msgs')) as tabelle_realtime,
  (select count(*) from pg_proc where proname = 'notifications_read_section') as rpc_sezione;
