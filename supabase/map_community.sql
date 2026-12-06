-- Step 8: mappa condivisa coach/cliente (commenti e proposte), punti e community.
-- Mappa strategica di ogni cliente, condivisa col suo coach
create table if not exists public.maps (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.maps enable row level security;
drop policy if exists "mappe: coppia" on public.maps;
create policy "mappe: coppia" on public.maps for all to authenticated
  using ((client_id = auth.uid() and pro_id = public.my_pro()) or (pro_id = auth.uid() and public.is_my_client(client_id)))
  with check ((client_id = auth.uid() and pro_id = public.my_pro()) or (pro_id = auth.uid() and public.is_my_client(client_id)));
grant select, insert, update, delete on public.maps to authenticated;

-- Commenti e proposte sulla mappa (per fase e fronte); il coach approva o rifiuta
create table if not exists public.map_notes (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  phase int, front text, kind text not null default 'comment' check (kind in ('comment', 'proposal')),
  body text not null check (length(body) between 1 and 4000),
  status text not null default 'open' check (status in ('open', 'approved', 'rejected')),
  reply text, seen_by_pro boolean not null default false, seen_by_client boolean not null default false,
  decided_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists map_notes_pair on public.map_notes (client_id, pro_id, created_at);
alter table public.map_notes enable row level security;
drop policy if exists "note mappa: lettura" on public.map_notes;
create policy "note mappa: lettura" on public.map_notes for select to authenticated using (auth.uid() in (client_id, pro_id));
drop policy if exists "note mappa: scrivo" on public.map_notes;
create policy "note mappa: scrivo" on public.map_notes for insert to authenticated with check (author = auth.uid() and (
  (client_id = auth.uid() and pro_id = public.my_pro()) or (pro_id = auth.uid() and public.is_my_client(client_id))));
drop policy if exists "note mappa: aggiorno" on public.map_notes;
create policy "note mappa: aggiorno" on public.map_notes for update to authenticated using (auth.uid() in (client_id, pro_id)) with check (auth.uid() in (client_id, pro_id));
drop policy if exists "note mappa: cancello le mie" on public.map_notes;
create policy "note mappa: cancello le mie" on public.map_notes for delete to authenticated using (author = auth.uid());
grant select, insert, update, delete on public.map_notes to authenticated;

-- Punti (una riga per azione premiata, senza doppioni)
create table if not exists public.points (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('workout', 'checkin', 'map_week', 'map_note', 'community', 'diary', 'streak', 'badge', 'bonus')),
  ref text not null default '', pts int not null check (pts between 0 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
alter table public.points enable row level security;
drop policy if exists "punti: miei" on public.points;
create policy "punti: miei" on public.points for insert to authenticated with check (user_id = auth.uid() and (pro_id is null or pro_id = public.my_pro()) and (kind <> 'bonus'));
drop policy if exists "punti: bonus del coach" on public.points;
create policy "punti: bonus del coach" on public.points for insert to authenticated with check (pro_id = auth.uid() and kind = 'bonus' and public.is_my_client(user_id));
drop policy if exists "punti: lettura" on public.points;
create policy "punti: lettura" on public.points for select to authenticated using (user_id = auth.uid() or pro_id = auth.uid() or pro_id = public.my_pro());
grant select, insert on public.points to authenticated;

-- Community: post, commenti, reazioni; visibili a tutti i clienti del coach o solo a un gruppo (e ai suoi sottogruppi)
create or replace function public.in_group(g bigint) returns boolean language sql stable security definer set search_path = public as $$
  select g is null or exists (select 1 from public.group_members m join public.client_groups cg on cg.id = m.group_id
    where m.client_id = auth.uid() and (m.group_id = g or cg.parent_id = g));
$$;
grant execute on function public.in_group(bigint) to authenticated;
create or replace function public.community_on() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'pro' or coalesce((prefs->>'community')::boolean, false) from public.profiles where id = auth.uid()), false);
$$;
grant execute on function public.community_on() to authenticated;

create table if not exists public.com_posts (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '', group_id bigint references public.client_groups(id) on delete cascade,
  body text not null default '' check (length(body) <= 4000), media_path text, media_type text,
  created_at timestamptz not null default now()
);
create table if not exists public.com_comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.com_posts(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '', body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table if not exists public.com_reactions (
  post_id bigint not null references public.com_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (length(emoji) <= 8),
  primary key (post_id, user_id, emoji)
);
create or replace function public.can_see_post(p bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_posts x where x.id = p and (x.pro_id = auth.uid() or (x.pro_id = public.my_pro() and public.community_on() and public.in_group(x.group_id))));
$$;
grant execute on function public.can_see_post(bigint) to authenticated;
alter table public.com_posts enable row level security;
alter table public.com_comments enable row level security;
alter table public.com_reactions enable row level security;
drop policy if exists "community: leggo" on public.com_posts;
create policy "community: leggo" on public.com_posts for select to authenticated using (pro_id = auth.uid() or (pro_id = public.my_pro() and public.community_on() and public.in_group(group_id)));
drop policy if exists "community: pubblico" on public.com_posts;
create policy "community: pubblico" on public.com_posts for insert to authenticated with check (author = auth.uid() and (
  (pro_id = auth.uid() and (group_id is null or exists (select 1 from public.client_groups g where g.id = group_id and g.pro_id = auth.uid())))
  or (pro_id = public.my_pro() and public.community_on() and public.in_group(group_id))));
drop policy if exists "community: cancello" on public.com_posts;
create policy "community: cancello" on public.com_posts for delete to authenticated using (author = auth.uid() or pro_id = auth.uid());
drop policy if exists "commenti: leggo" on public.com_comments;
create policy "commenti: leggo" on public.com_comments for select to authenticated using (public.can_see_post(post_id));
drop policy if exists "commenti: scrivo" on public.com_comments;
create policy "commenti: scrivo" on public.com_comments for insert to authenticated with check (author = auth.uid() and public.can_see_post(post_id));
drop policy if exists "commenti: cancello" on public.com_comments;
create policy "commenti: cancello" on public.com_comments for delete to authenticated using (author = auth.uid() or exists (select 1 from public.com_posts x where x.id = post_id and x.pro_id = auth.uid()));
drop policy if exists "reazioni: leggo" on public.com_reactions;
create policy "reazioni: leggo" on public.com_reactions for select to authenticated using (public.can_see_post(post_id));
drop policy if exists "reazioni: metto" on public.com_reactions;
create policy "reazioni: metto" on public.com_reactions for insert to authenticated with check (user_id = auth.uid() and public.can_see_post(post_id));
drop policy if exists "reazioni: tolgo" on public.com_reactions;
create policy "reazioni: tolgo" on public.com_reactions for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.com_posts, public.com_comments, public.com_reactions to authenticated;

-- Foto e video della community: cartella <coach>/<autore>/file
insert into storage.buckets (id, name, public, file_size_limit) values ('community', 'community', false, 52428800) on conflict (id) do nothing;
drop policy if exists "community: carico" on storage.objects;
create policy "community: carico" on storage.objects for insert to authenticated with check (bucket_id = 'community'
  and (storage.foldername(name))[2] = auth.uid()::text and (storage.foldername(name))[1] in (auth.uid()::text, public.my_pro()::text));
drop policy if exists "community: leggo" on storage.objects;
create policy "community: leggo" on storage.objects for select to authenticated using (bucket_id = 'community'
  and ((storage.foldername(name))[1] = auth.uid()::text or ((storage.foldername(name))[1] = public.my_pro()::text and public.community_on())));
drop policy if exists "community: cancello" on storage.objects;
create policy "community: cancello" on storage.objects for delete to authenticated using (bucket_id = 'community' and owner = auth.uid());

-- notifiche in tempo reale
do $$ begin alter publication supabase_realtime add table public.maps; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.map_notes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.com_posts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.com_comments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.points; exception when duplicate_object then null; end $$;
