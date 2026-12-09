-- Step 39 · Profilo circadiano del cliente (cronotipo che si aggiorna nel tempo).
-- Solo aggiunte: tre tabelle nuove, nessuna cancellazione di tabelle, policy o dati. Si può rieseguire.
--   circ_profiles  una riga per cliente: tipo calcolato (auto), scelta del coach, note, impostazioni, indicazioni applicate
--   circ_hist      storico del tipo nel tempo (per il grafico)
--   circ_entries   dati raccolti: questionario (quest), check brevi (check), diario del sonno (sleep),
--                  orari degli impegni dal calendario senza titoli (cal), preferenze del cliente (pref)
-- Export GDPR e cancellazione account: coperti da my_export() (colonna client_id) e da "on delete cascade".

create table if not exists public.circ_profiles (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  auto jsonb not null default '{}'::jsonb,
  type text check (type is null or type in ('mm','m','i','s','ss')),
  pattern text check (pattern is null or pattern in ('regolare','variabile','turni')),
  note text not null default '' check (length(note) <= 4000), -- nota per il cliente
  cfg jsonb not null default '{}'::jsonb,
  mods jsonb not null default '[]'::jsonb,
  shared boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.circ_hist (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  at timestamptz not null default now(),
  type text, pattern text, msfsc numeric, sjl numeric, conf numeric,
  src text not null default 'auto' check (src in ('auto','coach')),
  note text not null default '' check (length(note) <= 1000)
);
create index if not exists circ_hist_client on public.circ_hist (client_id, at desc);

create table if not exists public.circ_entries (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default current_date,
  kind text not null check (kind in ('quest','check','sleep','cal','pref')),
  data jsonb not null default '{}'::jsonb,
  by_pro boolean not null default false,
  created_at timestamptz not null default now(),
  unique (client_id, kind, day)
);
create index if not exists circ_entries_client on public.circ_entries (client_id, kind, day desc);

alter table public.circ_profiles enable row level security;
alter table public.circ_hist enable row level security;
alter table public.circ_entries enable row level security;

do $p$ begin
  -- profilo: il coach del cliente legge e scrive; il cliente legge il suo (l'app gli mostra il tipo solo se shared;
  -- la nota privata del coach non sta qui ma in client_events kind 'clin:circ', che il cliente non legge)
  if not exists (select 1 from pg_policies where tablename = 'circ_profiles' and policyname = 'circ: coach') then
    create policy "circ: coach" on public.circ_profiles for all to authenticated
      using (public.is_my_client(client_id)) with check (public.is_my_client(client_id) and pro_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'circ_profiles' and policyname = 'circ: cliente legge') then
    create policy "circ: cliente legge" on public.circ_profiles for select to authenticated
      using (client_id = auth.uid());
  end if;
  -- storico: solo il coach (il cliente vede il suo tipo attuale nel profilo)
  if not exists (select 1 from pg_policies where tablename = 'circ_hist' and policyname = 'circ storico: coach') then
    create policy "circ storico: coach" on public.circ_hist for all to authenticated
      using (public.is_my_client(client_id)) with check (public.is_my_client(client_id));
  end if;
  -- dati raccolti: il cliente gestisce i suoi; il coach li legge e può compilare il questionario insieme al cliente
  if not exists (select 1 from pg_policies where tablename = 'circ_entries' and policyname = 'circ dati: cliente') then
    create policy "circ dati: cliente" on public.circ_entries for all to authenticated
      using (client_id = auth.uid()) with check (client_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'circ_entries' and policyname = 'circ dati: coach legge') then
    create policy "circ dati: coach legge" on public.circ_entries for select to authenticated
      using (public.is_my_client(client_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'circ_entries' and policyname = 'circ dati: coach compila') then
    create policy "circ dati: coach compila" on public.circ_entries for insert to authenticated
      with check (public.is_my_client(client_id) and kind in ('quest','check','sleep') and by_pro);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'circ_entries' and policyname = 'circ dati: coach corregge') then
    create policy "circ dati: coach corregge" on public.circ_entries for update to authenticated
      using (public.is_my_client(client_id) and by_pro) with check (public.is_my_client(client_id) and by_pro);
  end if;
end $p$;

grant select, insert, update, delete on public.circ_profiles to authenticated;
grant select, insert, update, delete on public.circ_hist to authenticated;
grant select, insert, update, delete on public.circ_entries to authenticated;

-- verifica: deve restituire 3
select count(*) as tabelle_circadiane from information_schema.tables where table_schema = 'public' and table_name in ('circ_profiles','circ_hist','circ_entries');
