-- Step 9: diario alimentare, gruppi visibili al cliente (community), messaggio AI del mattino.
create table if not exists public.food_diary (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  day date not null default current_date,
  meal text not null default '',
  kind text not null default 'food' check (kind in ('plan', 'partial', 'food')),
  name text not null default '' check (length(name) <= 300),
  grams numeric, kcal numeric not null default 0, p numeric not null default 0, c numeric not null default 0, f numeric not null default 0,
  barcode text, note text default '', data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists food_diary_day on public.food_diary (client_id, day);
alter table public.food_diary enable row level security;
drop policy if exists "diario: cliente" on public.food_diary;
create policy "diario: cliente" on public.food_diary for all to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "diario: coach legge" on public.food_diary;
create policy "diario: coach legge" on public.food_diary for select to authenticated using (pro_id = auth.uid() and public.is_my_client(client_id));
grant select, insert, update, delete on public.food_diary to authenticated;

-- gruppi del cliente (nome compreso), per pubblicare in community nel proprio gruppo
create or replace function public.my_groups() returns table (id bigint, name text, parent_id bigint) language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.parent_id from public.client_groups g
  where exists (select 1 from public.group_members m where m.client_id = auth.uid() and (m.group_id = g.id or m.group_id in (select x.id from public.client_groups x where x.parent_id = g.id)));
$$;
grant execute on function public.my_groups() to authenticated;

-- messaggio del mattino generato dall'AI del coach (uno al giorno per cliente)
create table if not exists public.ai_daily (
  client_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  pro_id uuid references public.profiles(id) on delete set null,
  body text not null default '',
  created_at timestamptz not null default now(),
  primary key (client_id, day)
);
alter table public.ai_daily enable row level security;
drop policy if exists "ai mattino: cliente" on public.ai_daily;
create policy "ai mattino: cliente" on public.ai_daily for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "ai mattino: coach legge" on public.ai_daily;
create policy "ai mattino: coach legge" on public.ai_daily for select to authenticated using (pro_id = auth.uid());
grant select, insert, update on public.ai_daily to authenticated;
