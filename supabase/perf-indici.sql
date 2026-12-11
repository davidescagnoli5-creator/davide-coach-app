-- Performance: indici additivi (Davide, 2026-12-11)
-- Solo CREATE INDEX IF NOT EXISTS: nessuna modifica a dati o strutture esistenti.
-- Obiettivo: ridurre Disk IO e tempi delle query più frequenti (audit patch AK).
-- Eseguire DOPO il merge. Gli indici su tabelle piccole sono innocui; su tabelle
-- grandi la creazione può richiedere qualche secondo (nessun blocco prolungato
-- con CONCURRENTLY dove supportato dall'editor: qui forma semplice, tabelle app).

-- Copia di sicurezza: elenco indici esistenti prima della modifica
create table if not exists public._bak_indexes_20261211ak as
  select schemaname, tablename, indexname, indexdef
    from pg_indexes where schemaname = 'public';

-- Dati salute / wearable (filtri client_id + day, ordinamento day)
create index if not exists idx_health_days_client_day on public.health_days (client_id, day desc);
create index if not exists idx_wearable_daily_patient_day on public.wearable_daily (patient_id, day desc);
create index if not exists idx_wearable_daily_user_day on public.wearable_daily (user_id, day desc);
create index if not exists idx_wearable_metrics_user_day on public.wearable_metrics (user_id, day desc);
create index if not exists idx_weigh_ins_client_day on public.weigh_ins (client_id, day desc);

-- Messaggi (conversazione client_id+pro_id, ordinamento created_at; conteggi non letti)
create index if not exists idx_messages_pair_created on public.messages (client_id, pro_id, created_at desc);
create index if not exists idx_messages_pro_created on public.messages (pro_id, created_at desc);

-- Questionari (liste pro/cliente ordinate per creazione, stato)
create index if not exists idx_form_assign_pro_created on public.form_assign (pro_id, created_at desc);
create index if not exists idx_form_assign_client_created on public.form_assign (client_id, created_at desc);
create index if not exists idx_form_assign_pro_status on public.form_assign (pro_id, status);
create index if not exists idx_forms_pro_updated on public.forms (pro_id, updated_at desc);

-- Coach: clienti, compiti, eventi, obiettivi, foto, appuntamenti, log
create index if not exists idx_profiles_pro_name on public.profiles (pro_id, name);
create index if not exists idx_client_tasks_pro_created on public.client_tasks (pro_id, created_at desc);
create index if not exists idx_client_events_pro_day on public.client_events (pro_id, day desc);
create index if not exists idx_client_goals_pro_created on public.client_goals (pro_id, created_at desc);
create index if not exists idx_progress_photos_pro_taken on public.progress_photos (pro_id, taken_on desc);
create index if not exists idx_progress_photos_client_taken on public.progress_photos (client_id, taken_on desc);
create index if not exists idx_appointments_pro_starts on public.appointments (pro_id, starts_at);
create index if not exists idx_appointments_client_starts on public.appointments (client_id, starts_at);
create index if not exists idx_workout_logs_pro_done on public.workout_logs (pro_id, done_at desc);
create index if not exists idx_workout_logs_client_done on public.workout_logs (client_id, done_at desc);
create index if not exists idx_food_diary_pro_day on public.food_diary (pro_id, day desc);
create index if not exists idx_group_members_group on public.group_members (group_id, client_id);
create index if not exists idx_circ_hist_client_at on public.circ_hist (client_id, at desc);
create index if not exists idx_posts_pro_created on public.posts (pro_id, created_at desc);

notify pgrst, 'reload schema';

-- Verifica (da leggere dopo l'esecuzione):
-- select count(*) as indici_perf from pg_indexes where schemaname='public' and indexname like 'idx_%';
