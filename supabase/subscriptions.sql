-- Step 11: abbonamenti. Coach: prova gratuita automatica (30 giorni), poi piano a pagamento (da definire).
-- Clienti: pacchetti che il coach propone (sub_offers) e abbonamento di ogni cliente (client_subs). Nessun DROP.

-- abbonamento del professionista all'app
create table if not exists public.pro_subs (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  plan text not null default 'trial',
  status text not null default 'trial' check (status in ('trial', 'active', 'expired', 'canceled')),
  trial_end timestamptz not null default now() + interval '30 days',
  current_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pro_subs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'pro_subs' and policyname = 'abbonamento coach: il mio') then
    create policy "abbonamento coach: il mio" on public.pro_subs for select to authenticated using (pro_id = auth.uid());
  end if;
end $$;
grant select on public.pro_subs to authenticated;

-- ogni nuovo professionista parte in prova gratuita
create or replace function public.pro_trial() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'pro' then insert into public.pro_subs (pro_id) values (new.id) on conflict (pro_id) do nothing; end if;
  return new;
end $$;
create or replace trigger pro_trial after insert on public.profiles for each row execute function public.pro_trial();
-- professionisti già registrati: prova di 30 giorni da oggi
insert into public.pro_subs (pro_id) select id from public.profiles where role = 'pro' on conflict (pro_id) do nothing;

-- pacchetti che il coach propone ai clienti
create table if not exists public.sub_offers (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  price numeric(10,2),
  period text not null default 'mese' check (period in ('mese', 'trimestre', 'semestre', 'anno', 'una tantum')),
  features text not null default '',
  active boolean not null default true,
  pos int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.sub_offers enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'sub_offers' and policyname = 'pacchetti: coach') then
    create policy "pacchetti: coach" on public.sub_offers for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'sub_offers' and policyname = 'pacchetti: clienti del coach') then
    create policy "pacchetti: clienti del coach" on public.sub_offers for select to authenticated using (active and pro_id = public.my_pro());
  end if;
end $$;
grant select, insert, update, delete on public.sub_offers to authenticated;

-- abbonamento di ogni cliente con il suo coach (il coach lo attiva; il cliente può solo chiederlo)
create table if not exists public.client_subs (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  offer_id bigint references public.sub_offers(id) on delete set null,
  name text not null default '',
  price numeric(10,2),
  period text not null default 'mese',
  status text not null default 'pending' check (status in ('pending', 'active', 'paused', 'ended')),
  start_date date, end_date date,
  note text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists client_subs_pro_idx on public.client_subs (pro_id, client_id);
alter table public.client_subs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'client_subs' and policyname = 'abbonamenti clienti: coach') then
    create policy "abbonamenti clienti: coach" on public.client_subs for all to authenticated
      using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'client_subs' and policyname = 'abbonamenti clienti: il mio') then
    create policy "abbonamenti clienti: il mio" on public.client_subs for select to authenticated using (client_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'client_subs' and policyname = 'abbonamenti clienti: richiesta') then
    create policy "abbonamenti clienti: richiesta" on public.client_subs for insert to authenticated
      with check (client_id = auth.uid() and pro_id = public.my_pro() and status = 'pending');
  end if;
end $$;
grant select, insert, update, delete on public.client_subs to authenticated;
