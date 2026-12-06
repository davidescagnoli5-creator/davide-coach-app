-- Piano alimentare che il coach scrive per ogni cliente; il cliente lo legge e lo collega al ricettario.
create table if not exists public.meal_plans (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  plan jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.meal_plans enable row level security;

drop policy if exists "piano: lo vedono cliente e coach" on public.meal_plans;
create policy "piano: lo vedono cliente e coach" on public.meal_plans for select to authenticated
  using (auth.uid() in (client_id, pro_id));

drop policy if exists "piano: lo scrive il coach del cliente" on public.meal_plans;
create policy "piano: lo scrive il coach del cliente" on public.meal_plans for insert to authenticated
  with check (pro_id = auth.uid() and exists (select 1 from public.profiles p where p.id = client_id and p.pro_id = auth.uid()));

drop policy if exists "piano: lo aggiorna il coach del cliente" on public.meal_plans;
create policy "piano: lo aggiorna il coach del cliente" on public.meal_plans for update to authenticated
  using (pro_id = auth.uid())
  with check (pro_id = auth.uid() and exists (select 1 from public.profiles p where p.id = client_id and p.pro_id = auth.uid()));

grant select, insert, update on public.meal_plans to authenticated;
