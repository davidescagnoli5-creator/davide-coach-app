-- Step 19: spazi della community stile "community di WhatsApp". Nessun DROP, si può rilanciare.
-- Nota: lo step 34 (community_access.sql) ridefinisce space_see; se rilanci questo file, rilancia poi anche quello.
-- Il coach crea spazi e sottospazi (es. Community libera → Ricette, Progressi; Gruppo Agonisti → Annunci),
-- sceglie chi li vede (tutti, gruppi di clienti, clienti scelti), se sono visibili, se scrivono tutti o solo lui,
-- se si può commentare, e chi è bloccato (legge ma non scrive). Blocco totale di un cliente: coach_clients.com_ban.
-- I post esistenti (space_id vuoto) restano nello spazio "Generale" con le regole di prima.

create table if not exists public.com_spaces (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id bigint references public.com_spaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  icon text not null default '💬' check (char_length(icon) <= 8),
  descr text not null default '' check (char_length(descr) <= 500),
  audience text not null default 'all' check (audience in ('all', 'groups', 'clients')),
  groups bigint[] not null default '{}',
  clients uuid[] not null default '{}',
  mode text not null default 'open' check (mode in ('open', 'read')),
  comments boolean not null default true,
  visible boolean not null default true,
  blocked_users uuid[] not null default '{}',
  blocked_groups bigint[] not null default '{}',
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists com_spaces_pro_idx on public.com_spaces (pro_id);
alter table public.com_posts add column if not exists space_id bigint references public.com_spaces(id) on delete cascade;
alter table public.com_posts add column if not exists pinned boolean not null default false;
create index if not exists com_posts_space_idx on public.com_posts (space_id);
alter table public.coach_clients add column if not exists com_ban boolean not null default false;

alter table public.com_spaces enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'com_spaces' and policyname = 'spazi: coach') then
    create policy "spazi: coach" on public.com_spaces for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
end $$;
grant select, insert, update, delete on public.com_spaces to authenticated;
grant update (pinned) on public.com_posts to authenticated;

-- il cliente appartiene a uno dei gruppi (o a un loro sottogruppo)?
create or replace function public.in_groups(arr bigint[]) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(array_length(arr, 1), 0) > 0 and exists (select 1 from public.group_members m join public.client_groups cg on cg.id = m.group_id
    where m.client_id = auth.uid() and (m.group_id = any (arr) or cg.parent_id = any (arr)));
$$;
create or replace function public.com_banned() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.coach_clients c where c.client_id = auth.uid() and c.com_ban);
$$;
-- catena spazio → genitori (massimo 10 livelli)
create or replace function public.space_chain(sid bigint) returns setof public.com_spaces language sql stable security definer set search_path = public as $$
  with recursive ch as (select s.id, s.parent_id, 0 as d from public.com_spaces s where s.id = sid
    union all select p.id, p.parent_id, ch.d + 1 from public.com_spaces p join ch on p.id = ch.parent_id where ch.d < 10)
  select s.* from public.com_spaces s where s.id in (select id from ch);
$$;
create or replace function public.space_see(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = auth.uid())
    or (exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = public.my_pro()) and public.community_on()
        and not exists (select 1 from public.space_chain(sid) c where not c.visible
          or not (c.audience = 'all' or (c.audience = 'groups' and public.in_groups(c.groups)) or (c.audience = 'clients' and auth.uid() = any (c.clients)))));
$$;
create or replace function public.space_blocked(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select public.com_banned() or exists (select 1 from public.space_chain(sid) c where auth.uid() = any (c.blocked_users) or public.in_groups(c.blocked_groups));
$$;
create or replace function public.space_write(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = auth.uid())
    or (public.space_see(sid) and (select mode = 'open' from public.com_spaces where id = sid) and not public.space_blocked(sid));
$$;
create or replace function public.space_comment(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = auth.uid())
    or (public.space_see(sid) and (select mode = 'open' or comments from public.com_spaces where id = sid) and not public.space_blocked(sid));
$$;
create or replace function public.post_comment_ok(p bigint) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select case when x.space_id is null then x.pro_id = auth.uid() or not public.com_banned() else public.space_comment(x.space_id) end
    from public.com_posts x where x.id = p), false);
$$;
create or replace function public.post_see(p bigint) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select x.space_id is null or public.space_see(x.space_id) from public.com_posts x where x.id = p), false);
$$;
-- spazi visibili al cliente, con cosa può fare (senza esporre liste di altri clienti)
create or replace function public.my_spaces() returns table (id bigint, parent_id bigint, name text, icon text, descr text, mode text, comments boolean, sort int, can_write boolean, can_comment boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.parent_id, s.name, s.icon, s.descr, s.mode, s.comments, s.sort, public.space_write(s.id), public.space_comment(s.id)
  from public.com_spaces s where s.pro_id = coalesce(public.my_pro(), auth.uid()) and public.space_see(s.id) order by s.sort, s.id;
$$;
do $$ declare f text; begin
  foreach f in array array['in_groups(bigint[])', 'com_banned()', 'space_chain(bigint)', 'space_see(bigint)', 'space_blocked(bigint)', 'space_write(bigint)', 'space_comment(bigint)', 'post_comment_ok(bigint)', 'post_see(bigint)', 'my_spaces()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- regole aggiuntive (restrittive: valgono insieme a quelle dello step 8)
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'com_posts' and policyname = 'spazi: vedo solo i miei spazi') then
    create policy "spazi: vedo solo i miei spazi" on public.com_posts as restrictive for select to authenticated using (space_id is null or public.space_see(space_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_posts' and policyname = 'spazi: scrivo dove posso') then
    create policy "spazi: scrivo dove posso" on public.com_posts as restrictive for insert to authenticated
      with check ((space_id is null and (pro_id = auth.uid() or not public.com_banned())) or (space_id is not null and public.space_write(space_id))); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_posts' and policyname = 'spazi: coach fissa') then
    create policy "spazi: coach fissa" on public.com_posts for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_comments' and policyname = 'spazi: commento dove posso') then
    create policy "spazi: commento dove posso" on public.com_comments as restrictive for insert to authenticated with check (public.post_comment_ok(post_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_comments' and policyname = 'spazi: leggo commenti dei miei spazi') then
    create policy "spazi: leggo commenti dei miei spazi" on public.com_comments as restrictive for select to authenticated using (public.post_see(post_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_reactions' and policyname = 'spazi: reazioni dei miei spazi') then
    create policy "spazi: reazioni dei miei spazi" on public.com_reactions as restrictive for all to authenticated using (public.post_see(post_id)) with check (public.post_see(post_id)); end if;
end $$;
