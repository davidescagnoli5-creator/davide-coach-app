-- ALLENAMENTO (stile Coach Plus): esercizi, schede, allenamenti completati, note per esercizio, allegati, gruppi.
-- Si può eseguire più volte.

-- helper: il cliente appartiene a questo coach?
create or replace function public.is_my_client(c uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = c and pro_id = auth.uid()) $$;
grant execute on function public.is_my_client(uuid) to authenticated;

-- Libreria esercizi del coach
create table if not exists public.exercises (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  muscle text default '',
  equipment text default '',
  video_url text default '',      -- link YouTube/Vimeo/altro
  video_path text default '',     -- video caricato (bucket media)
  notes text default '',
  alts bigint[] not null default '{}', -- esercizi alternativi
  created_at timestamptz not null default now()
);
alter table public.exercises enable row level security;
drop policy if exists "esercizi: coach" on public.exercises;
create policy "esercizi: coach" on public.exercises for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
drop policy if exists "esercizi: clienti del coach" on public.exercises;
create policy "esercizi: clienti del coach" on public.exercises for select to authenticated using (pro_id = public.my_pro());
grant select, insert, update, delete on public.exercises to authenticated;

-- Gruppi e sottogruppi di clienti
create table if not exists public.client_groups (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  parent_id bigint references public.client_groups(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id bigint not null references public.client_groups(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  primary key (group_id, client_id)
);
alter table public.client_groups enable row level security;
alter table public.group_members enable row level security;
drop policy if exists "gruppi: coach" on public.client_groups;
create policy "gruppi: coach" on public.client_groups for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
drop policy if exists "membri: coach" on public.group_members;
create policy "membri: coach" on public.group_members for all to authenticated
  using (exists (select 1 from public.client_groups g where g.id = group_id and g.pro_id = auth.uid()))
  with check (exists (select 1 from public.client_groups g where g.id = group_id and g.pro_id = auth.uid()) and public.is_my_client(client_id));
grant select, insert, update, delete on public.client_groups, public.group_members to authenticated;

-- Schede (allenamenti) assegnate a un cliente
create table if not exists public.workouts (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  note text default '',
  items jsonb not null default '[]', -- [{ex, sets, reps:"8-10", rest, load, rpe, step, note}]
  pos int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.workouts enable row level security;
drop policy if exists "schede: coach" on public.workouts;
create policy "schede: coach" on public.workouts for all to authenticated
  using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "schede: cliente legge" on public.workouts;
create policy "schede: cliente legge" on public.workouts for select to authenticated using (client_id = auth.uid());
grant select, insert, update, delete on public.workouts to authenticated;

-- Allenamenti completati
create table if not exists public.workout_logs (
  id bigint generated always as identity primary key,
  workout_id bigint references public.workouts(id) on delete set null,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default '',
  data jsonb not null default '[]',  -- [{ex, name, sets:[{reps, load, done}], note}]
  feeling int,                       -- 1-5
  note text default '',
  done_at timestamptz not null default now(),
  seen_at timestamptz
);
alter table public.workout_logs enable row level security;
drop policy if exists "log: cliente scrive" on public.workout_logs;
create policy "log: cliente scrive" on public.workout_logs for insert to authenticated
  with check (client_id = auth.uid() and pro_id = public.my_pro());
drop policy if exists "log: lettura" on public.workout_logs;
create policy "log: lettura" on public.workout_logs for select to authenticated using (auth.uid() in (client_id, pro_id));
drop policy if exists "log: coach segna visto" on public.workout_logs;
create policy "log: coach segna visto" on public.workout_logs for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
grant select, insert on public.workout_logs to authenticated;
grant update (seen_at) on public.workout_logs to authenticated;

-- Note e risposte per singolo esercizio (con allegato)
create table if not exists public.exercise_notes (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id bigint not null references public.exercises(id) on delete cascade,
  workout_id bigint references public.workouts(id) on delete set null,
  sender uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  file_path text, file_name text, file_type text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
alter table public.exercise_notes enable row level security;
drop policy if exists "note es: lettura" on public.exercise_notes;
create policy "note es: lettura" on public.exercise_notes for select to authenticated using (auth.uid() in (client_id, pro_id));
drop policy if exists "note es: scrittura" on public.exercise_notes;
create policy "note es: scrittura" on public.exercise_notes for insert to authenticated with check (
  sender = auth.uid() and ((client_id = auth.uid() and pro_id = public.my_pro()) or (pro_id = auth.uid() and public.is_my_client(client_id))));
drop policy if exists "note es: letto" on public.exercise_notes;
create policy "note es: letto" on public.exercise_notes for update to authenticated using (auth.uid() in (client_id, pro_id)) with check (auth.uid() in (client_id, pro_id));
drop policy if exists "note es: cancello le mie" on public.exercise_notes;
create policy "note es: cancello le mie" on public.exercise_notes for delete to authenticated using (sender = auth.uid());
grant select, insert, delete on public.exercise_notes to authenticated;
grant update (read_at) on public.exercise_notes to authenticated;

-- Allegati in chat
alter table public.messages add column if not exists file_path text;
alter table public.messages add column if not exists file_name text;
alter table public.messages add column if not exists file_type text;
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text','audio','file'));
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check check (char_length(body) <= 4000 and (kind in ('audio','file') or char_length(body) >= 1));

-- Bucket: "files" (allegati chat e note, percorso client/pro/...) e "media" (video esercizi, percorso pro/...)
insert into storage.buckets (id, name, public, file_size_limit) values ('files', 'files', false, 52428800) on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', false, 52428800) on conflict (id) do nothing;

drop policy if exists "files: carico" on storage.objects;
create policy "files: carico" on storage.objects for insert to authenticated with check (bucket_id = 'files' and (
  ((storage.foldername(name))[1] = auth.uid()::text and (storage.foldername(name))[2] = public.my_pro()::text)
  or ((storage.foldername(name))[2] = auth.uid()::text and public.is_my_client(((storage.foldername(name))[1])::uuid))));
drop policy if exists "files: leggo" on storage.objects;
create policy "files: leggo" on storage.objects for select to authenticated using (bucket_id = 'files' and auth.uid()::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));
drop policy if exists "files: cancello i miei" on storage.objects;
create policy "files: cancello i miei" on storage.objects for delete to authenticated using (bucket_id = 'files' and owner = auth.uid());

drop policy if exists "media: coach carica" on storage.objects;
create policy "media: coach carica" on storage.objects for insert to authenticated with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media: coach cancella" on storage.objects;
create policy "media: coach cancella" on storage.objects for delete to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media: leggono coach e clienti" on storage.objects;
create policy "media: leggono coach e clienti" on storage.objects for select to authenticated using (bucket_id = 'media' and (
  (storage.foldername(name))[1] = auth.uid()::text or (storage.foldername(name))[1] = public.my_pro()::text));

-- notifiche in tempo reale
do $$ begin alter publication supabase_realtime add table public.workout_logs; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.exercise_notes; exception when duplicate_object then null; end $$;
