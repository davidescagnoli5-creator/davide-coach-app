-- Step 8 (r42): mappa condivisa coach/cliente + punti. Solo aggiunte, idempotente.
-- Se le tabelle esistono già non cambia nulla (create if not exists, policy ricreate uguali).
-- Eseguire in blocchi: 1 backup+maps, 2 map_notes, 3 points, 4 realtime+verifica.

-- BLOCCO 1: backup (solo se le tabelle esistono) + maps
do $$ begin
  if to_regclass('public.maps') is not null then
    execute 'create table if not exists public._bak_maps_20261211r42 as select * from public.maps';
  end if;
  if to_regclass('public.map_notes') is not null then
    execute 'create table if not exists public._bak_map_notes_20261211r42 as select * from public.map_notes';
  end if;
  if to_regclass('public.points') is not null then
    execute 'create table if not exists public._bak_points_20261211r42 as select * from public.points';
  end if;
end $$;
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
  using ((client_id = (select auth.uid()) and pro_id = public.my_pro()) or (pro_id = (select auth.uid()) and public.is_my_client(client_id)))
  with check ((client_id = (select auth.uid()) and pro_id = public.my_pro()) or (pro_id = (select auth.uid()) and public.is_my_client(client_id)));
grant select, insert, update, delete on public.maps to authenticated;

-- BLOCCO 2: map_notes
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
create policy "note mappa: lettura" on public.map_notes for select to authenticated using ((select auth.uid()) in (client_id, pro_id));
drop policy if exists "note mappa: scrivo" on public.map_notes;
create policy "note mappa: scrivo" on public.map_notes for insert to authenticated with check (author = (select auth.uid()) and (
  (client_id = (select auth.uid()) and pro_id = public.my_pro()) or (pro_id = (select auth.uid()) and public.is_my_client(client_id))));
drop policy if exists "note mappa: aggiorno" on public.map_notes;
create policy "note mappa: aggiorno" on public.map_notes for update to authenticated using ((select auth.uid()) in (client_id, pro_id)) with check ((select auth.uid()) in (client_id, pro_id));
drop policy if exists "note mappa: cancello le mie" on public.map_notes;
create policy "note mappa: cancello le mie" on public.map_notes for delete to authenticated using (author = (select auth.uid()));
grant select, insert, update, delete on public.map_notes to authenticated;

-- BLOCCO 3: points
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
create policy "punti: miei" on public.points for insert to authenticated with check (user_id = (select auth.uid()) and (pro_id is null or pro_id = public.my_pro()) and (kind <> 'bonus'));
drop policy if exists "punti: bonus del coach" on public.points;
create policy "punti: bonus del coach" on public.points for insert to authenticated with check (pro_id = (select auth.uid()) and kind = 'bonus' and public.is_my_client(user_id));
drop policy if exists "punti: lettura" on public.points;
create policy "punti: lettura" on public.points for select to authenticated using (user_id = (select auth.uid()) or pro_id = (select auth.uid()) or pro_id = public.my_pro());
grant select, insert on public.points to authenticated;

-- BLOCCO 4: realtime + verifica
do $$ begin alter publication supabase_realtime add table public.maps; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.map_notes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.points; exception when duplicate_object then null; end $$;
notify pgrst, 'reload schema';
select 'maps' as t, count(*) as righe from public.maps
union all select 'map_notes', count(*) from public.map_notes
union all select 'points', count(*) from public.points;
