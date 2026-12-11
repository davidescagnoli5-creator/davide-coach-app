-- Clone 3D video (Gemini Omni): job di generazione + bucket video privato.
-- Solo aggiunte: nessuna DROP/DELETE. Backup prima di ogni modifica.
-- Eseguito in produzione: (da compilare dopo l'esecuzione)

-- Backup tabelle toccate (solo se esistono gia')
create table if not exists public._bak_storage_buckets_20261211c3 as
  select * from storage.buckets;

create table if not exists public.clone3d_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'running' check (status in ('running','ready','failed')),
  provider text not null default 'gemini',
  model text,
  interaction_id text,
  prompt text,
  anthro jsonb not null default '{}'::jsonb,
  key_source text,
  video_path text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clone3d_jobs_user_created_idx
  on public.clone3d_jobs (user_id, created_at desc);
alter table public.clone3d_jobs enable row level security;

drop policy if exists clone3d_jobs_own_select on public.clone3d_jobs;
create policy clone3d_jobs_own_select on public.clone3d_jobs
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists clone3d_jobs_own_insert on public.clone3d_jobs;
create policy clone3d_jobs_own_insert on public.clone3d_jobs
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists clone3d_jobs_own_update on public.clone3d_jobs;
create policy clone3d_jobs_own_update on public.clone3d_jobs
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Bucket privato per i video del clone: lettura solo del proprietario (cartella = uid)
insert into storage.buckets (id, name, public)
values ('clone3d', 'clone3d', false)
on conflict (id) do nothing;

drop policy if exists clone3d_own_read on storage.objects;
create policy clone3d_own_read on storage.objects
  for select to authenticated
  using (bucket_id = 'clone3d' and (storage.foldername(name))[1] = (select auth.uid())::text);

notify pgrst, 'reload schema';

-- Verifica:
-- select count(*) as jobs from public.clone3d_jobs;
-- select id, public from storage.buckets where id = 'clone3d';
