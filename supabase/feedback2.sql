-- Idee e segnalazioni, parte 2: conversazione dentro ogni segnalazione e allegati più grandi (video con audio, note vocali).
-- Nessun DROP. Richiede feedback.sql (step 14) e push.sql.

update storage.buckets set file_size_limit = 52428800 where id = 'feedback'; -- 50 MB per file

create table if not exists public.feedback_msgs (
  id bigint generated always as identity primary key,
  feedback_id bigint not null references public.feedback(id) on delete cascade,
  sender uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text,
  body text,
  files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists feedback_msgs_fb on public.feedback_msgs (feedback_id, created_at);
alter table public.feedback_msgs enable row level security;
grant select, insert, delete on public.feedback_msgs to authenticated;

-- può scrivere e leggere chi ha aperto la segnalazione e l'amministratore
create or replace function public.can_feedback(f bigint) returns boolean language sql stable security definer set search_path = public as
$$ select public.is_admin() or exists (select 1 from public.feedback where id = f and user_id = auth.uid()) $$;
grant execute on function public.can_feedback(bigint) to authenticated;

do $$ begin
  create policy "conversazione: leggo" on public.feedback_msgs for select to authenticated using (public.can_feedback(feedback_id));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "conversazione: scrivo" on public.feedback_msgs for insert to authenticated with check (sender = auth.uid() and public.can_feedback(feedback_id));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "conversazione: cancello i miei" on public.feedback_msgs for delete to authenticated using (sender = auth.uid());
exception when duplicate_object then null; end $$;

-- l'amministratore legge anche gli allegati della conversazione (stesso bucket, percorso <mittente>/...): già coperto da "feedback: leggo i miei o admin".
-- chi ha aperto la segnalazione deve poter vedere gli allegati che manda l'amministratore:
do $$ begin
  create policy "feedback: leggo allegati della mia conversazione" on storage.objects for select to authenticated using (bucket_id = 'feedback' and exists (
    select 1 from public.feedback_msgs m join public.feedback f on f.id = m.feedback_id
    where f.user_id = auth.uid() and m.files @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))));
exception when duplicate_object then null; end $$;

create or replace trigger push_feedback_msgs after insert on public.feedback_msgs for each row execute function public.push_event();
