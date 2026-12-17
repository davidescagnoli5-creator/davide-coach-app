-- r162qq: indici additivi badge/elenco/allenamento (nessuna cancellazione, backup non necessario: solo CREATE INDEX IF NOT EXISTS)
-- Blocco unico da eseguire in SQL Editor Supabase, poi verifica in fondo.
create index if not exists idx_messages_unread_pro on public.messages (pro_id, read_at, sender, client_id) where read_at is null;
create index if not exists idx_messages_unread_client on public.messages (client_id, read_at, sender, pro_id) where read_at is null;
create index if not exists idx_messages_pro_created on public.messages (pro_id, created_at desc);
create index if not exists idx_messages_pair_created on public.messages (client_id, pro_id, created_at desc);
create index if not exists idx_notifications_unread_user on public.notifications (user_id, read_at, url) where read_at is null;
create index if not exists idx_workouts_client_pro_pos on public.workouts (client_id, pro_id, pos, created_at);
create index if not exists idx_exercises_pro_name on public.exercises (pro_id, name, id);
create index if not exists idx_workout_logs_pro_done on public.workout_logs (pro_id, done_at desc);
create index if not exists idx_exercise_notes_pro_created on public.exercise_notes (pro_id, created_at desc);
create index if not exists idx_profiles_pro_name on public.profiles (pro_id, name);
-- verifica
select indexname from pg_indexes where schemaname='public' and indexname like 'idx_%' order by indexname;
