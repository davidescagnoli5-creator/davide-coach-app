-- Step 13: Idee e segnalazioni (proposte, nuove funzioni, errori) da clienti e coach, con notifica all'amministratore.
-- L'amministratore è push_cfg.admin_id. Ogni utente vede solo le sue segnalazioni; l'amministratore le vede tutte e risponde.

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.push_cfg where k = 'admin_id' and v = auth.uid()::text) $$;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  role text,
  name text,
  kind text not null default 'idea' check (kind in ('idea', 'feature', 'bug')),
  title text not null,
  body text,
  page text,
  device text,
  files jsonb not null default '[]'::jsonb,
  prio text check (prio in ('bassa', 'media', 'alta')),
  status text not null default 'new' check (status in ('new', 'planned', 'doing', 'done', 'rejected')),
  reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists feedback_user on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;
grant select, insert, update, delete on public.feedback to authenticated;

do $$ begin
  create policy "segnalazioni: le mie o admin" on public.feedback for select to authenticated using (user_id = auth.uid() or public.is_admin());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "segnalazioni: invio" on public.feedback for insert to authenticated with check (user_id = auth.uid());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "segnalazioni: modifico le mie nuove o admin" on public.feedback for update to authenticated using ((user_id = auth.uid() and status = 'new') or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "segnalazioni: cancello le mie nuove o admin" on public.feedback for delete to authenticated using ((user_id = auth.uid() and status = 'new') or public.is_admin());
exception when duplicate_object then null; end $$;

-- screenshot: bucket privato "feedback", percorso <utente>/...
insert into storage.buckets (id, name, public, file_size_limit) values ('feedback', 'feedback', false, 20971520) on conflict (id) do nothing;
do $$ begin
  create policy "feedback: carico" on storage.objects for insert to authenticated with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "feedback: leggo i miei o admin" on storage.objects for select to authenticated using (bucket_id = 'feedback' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
exception when duplicate_object then null; end $$;

-- notifiche: nuova segnalazione → amministratore; risposta o cambio stato → chi l'ha inviata
create or replace trigger push_feedback after insert or update of status, reply on public.feedback for each row execute function public.push_event();

-- nome di chi scrive (copiato al momento dell invio, l amministratore non legge i profili di tutti)
alter table public.feedback add column if not exists name text;
