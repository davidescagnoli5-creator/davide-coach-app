-- PROGRAMMI A SETTIMANE E PROGRESSIONI (step 5). Si può eseguire più volte.

-- Libreria progressioni del coach: esercizi, alimentazione, integrazione
create table if not exists public.progressions (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('exercise','meal','supp')),
  name text not null,
  rule jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.progressions enable row level security;
drop policy if exists "progressioni: coach" on public.progressions;
create policy "progressioni: coach" on public.progressions for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
grant select, insert, update, delete on public.progressions to authenticated;

-- Schede su più settimane: durata, data di inizio (le settimane calcolate stanno dentro items[].weeks)
alter table public.workouts add column if not exists weeks int not null default 1;
alter table public.workouts add column if not exists start_date date;

-- Protocollo di integrazione per cliente (anche su più settimane)
create table if not exists public.supp_plans (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  plan jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.supp_plans enable row level security;
drop policy if exists "integrazione: la vedono cliente e coach" on public.supp_plans;
create policy "integrazione: la vedono cliente e coach" on public.supp_plans for select to authenticated using (auth.uid() in (client_id, pro_id));
drop policy if exists "integrazione: la scrive il coach" on public.supp_plans;
create policy "integrazione: la scrive il coach" on public.supp_plans for insert to authenticated with check (pro_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "integrazione: la aggiorna il coach" on public.supp_plans;
create policy "integrazione: la aggiorna il coach" on public.supp_plans for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id));
grant select, insert, update on public.supp_plans to authenticated;
