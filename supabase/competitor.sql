-- Step 25: funzioni prese dai competitor. Nessun DROP di tabelle o dati.
--   macro adattivi settimanali (adapt_cfg, macro_checks)
--   esami del sangue e ciclo mestruale, visibili al coach solo se il cliente lo sceglie (health_share, lab_reports, lab_values, cycle_days, bucket privato "health")
--   lezioni brevi sul comportamento (lessons, lesson_done)
--   recensioni verificate dei clienti (coach_reviews, rpc showcase_reviews per la vetrina, review_reply per il coach)

-- ---------- consenso del cliente: cosa vede il coach dei dati sanitari particolari ----------
create table if not exists public.health_share (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  labs boolean not null default false,
  cycle boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.health_share enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'health_share' and policyname = 'consenso: cliente') then
    create policy "consenso: cliente" on public.health_share for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'health_share' and policyname = 'consenso: coach legge') then
    create policy "consenso: coach legge" on public.health_share for select to authenticated using (public.is_my_client(client_id)); end if;
end $$;
grant select, insert, update, delete on public.health_share to authenticated;

create or replace function public.shares_with_me(c uuid, what text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_my_client(c) and coalesce((select case what when 'labs' then s.labs when 'cycle' then s.cycle else false end from public.health_share s where s.client_id = c), false)
$$;
revoke execute on function public.shares_with_me(uuid, text) from public, anon;
grant execute on function public.shares_with_me(uuid, text) to authenticated;

-- ---------- esami del sangue ----------
create table if not exists public.lab_reports (
  id bigint generated always as identity primary key,
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null default current_date,
  lab text not null default '' check (char_length(lab) <= 120),
  note text not null default '' check (char_length(note) <= 2000),
  file_path text,
  created_at timestamptz not null default now()
);
create index if not exists lab_reports_c on public.lab_reports (client_id, day desc);
create table if not exists public.lab_values (
  id bigint generated always as identity primary key,
  report_id bigint not null references public.lab_reports(id) on delete cascade,
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null,
  marker text not null check (char_length(marker) between 1 and 60),
  value numeric not null,
  unit text not null default '' check (char_length(unit) <= 20),
  ref_lo numeric, ref_hi numeric,
  created_at timestamptz not null default now()
);
create index if not exists lab_values_c on public.lab_values (client_id, marker, day);
alter table public.lab_reports enable row level security;
alter table public.lab_values enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'lab_reports' and policyname = 'referti: cliente') then
    create policy "referti: cliente" on public.lab_reports for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'lab_reports' and policyname = 'referti: coach se condivisi') then
    create policy "referti: coach se condivisi" on public.lab_reports for select to authenticated using (public.shares_with_me(client_id, 'labs')); end if;
  if not exists (select 1 from pg_policies where tablename = 'lab_values' and policyname = 'valori: cliente') then
    create policy "valori: cliente" on public.lab_values for all to authenticated using (client_id = auth.uid())
      with check (client_id = auth.uid() and exists (select 1 from public.lab_reports r where r.id = report_id and r.client_id = auth.uid())); end if;
  if not exists (select 1 from pg_policies where tablename = 'lab_values' and policyname = 'valori: coach se condivisi') then
    create policy "valori: coach se condivisi" on public.lab_values for select to authenticated using (public.shares_with_me(client_id, 'labs')); end if;
end $$;
grant select, insert, update, delete on public.lab_reports, public.lab_values to authenticated;

-- referti in PDF o foto: bucket privato, cartella del cliente; il coach legge solo se il cliente condivide gli esami
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('health', 'health', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'salute: carica il cliente') then
    create policy "salute: carica il cliente" on storage.objects for insert to authenticated with check (bucket_id = 'health' and (storage.foldername(name))[1] = auth.uid()::text); end if;
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'salute: legge il cliente o il coach') then
    create policy "salute: legge il cliente o il coach" on storage.objects for select to authenticated using (bucket_id = 'health' and (
      (storage.foldername(name))[1] = auth.uid()::text or public.shares_with_me(((storage.foldername(name))[1])::uuid, 'labs'))); end if;
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'salute: cancella il cliente') then
    create policy "salute: cancella il cliente" on storage.objects for delete to authenticated using (bucket_id = 'health' and (storage.foldername(name))[1] = auth.uid()::text); end if;
end $$;

-- ---------- ciclo mestruale ----------
create table if not exists public.cycle_days (
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null,
  flow smallint not null default 0 check (flow between 0 and 3),      -- 0 niente, 1 leggero, 2 medio, 3 abbondante
  symptoms text[] not null default '{}',
  note text not null default '' check (char_length(note) <= 500),
  updated_at timestamptz not null default now(),
  primary key (client_id, day)
);
alter table public.cycle_days enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'cycle_days' and policyname = 'ciclo: cliente') then
    create policy "ciclo: cliente" on public.cycle_days for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'cycle_days' and policyname = 'ciclo: coach se condiviso') then
    create policy "ciclo: coach se condiviso" on public.cycle_days for select to authenticated using (public.shares_with_me(client_id, 'cycle')); end if;
end $$;
grant select, insert, update, delete on public.cycle_days to authenticated;

-- ---------- macro adattivi ----------
-- impostazioni del cliente: obiettivo, ritmo (% del peso a settimana), proteine g/kg, grassi % kcal
create table if not exists public.adapt_cfg (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  goal text not null default 'cut' check (goal in ('cut', 'maintain', 'gain')),
  rate numeric not null default 0.5 check (rate between 0 and 1.5),
  protein numeric not null default 2.0 check (protein between 1 and 3.5),
  fat_pct numeric not null default 27 check (fat_pct between 15 and 45),
  on_off boolean not null default true,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.adapt_cfg enable row level security;
-- proposta della settimana (lunedì): stima del dispendio dal peso reale e dal diario
create table if not exists public.macro_checks (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  week date not null,
  kcal int not null, p int not null, c int not null, f int not null,
  prev_kcal int,
  data jsonb not null default '{}'::jsonb,   -- tdee, trend, slope (kg/settimana), intake, days, weighins, reason
  status text not null default 'proposed' check (status in ('proposed', 'applied', 'dismissed')),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (client_id, week)
);
alter table public.macro_checks enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'adapt_cfg' and policyname = 'adattivi: cliente') then
    create policy "adattivi: cliente" on public.adapt_cfg for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'adapt_cfg' and policyname = 'adattivi: coach') then
    create policy "adattivi: coach" on public.adapt_cfg for all to authenticated using (public.is_my_client(client_id)) with check (public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'macro_checks' and policyname = 'check macro: cliente legge e propone') then
    create policy "check macro: cliente legge e propone" on public.macro_checks for select to authenticated using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'macro_checks' and policyname = 'check macro: cliente inserisce') then
    create policy "check macro: cliente inserisce" on public.macro_checks for insert to authenticated with check (client_id = auth.uid() and status = 'proposed'); end if;
  -- il cliente decide da solo solo se non ha un coach
  if not exists (select 1 from pg_policies where tablename = 'macro_checks' and policyname = 'check macro: cliente senza coach decide') then
    create policy "check macro: cliente senza coach decide" on public.macro_checks for update to authenticated using (client_id = auth.uid() and public.my_pro() is null) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'macro_checks' and policyname = 'check macro: coach') then
    create policy "check macro: coach" on public.macro_checks for all to authenticated using (public.is_my_client(client_id)) with check (public.is_my_client(client_id)); end if;
end $$;
grant select, insert, update, delete on public.adapt_cfg, public.macro_checks to authenticated;

-- pesate a mano (chi non ha una bilancia collegata): entrano nel calcolo dei macro adattivi
create table if not exists public.weigh_ins (
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null default current_date,
  kg numeric not null check (kg between 25 and 400),
  created_at timestamptz not null default now(),
  primary key (client_id, day)
);
alter table public.weigh_ins enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'weigh_ins' and policyname = 'pesate: cliente') then
    create policy "pesate: cliente" on public.weigh_ins for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'weigh_ins' and policyname = 'pesate: coach legge') then
    create policy "pesate: coach legge" on public.weigh_ins for select to authenticated using (public.is_my_client(client_id)); end if;
end $$;
grant select, insert, update, delete on public.weigh_ins to authenticated;

-- dati per il calcolo, una riga per cliente: {giorno: [kcal del diario, peso]}. Gira con i permessi di chi chiama (RLS).
create or replace function public.adapt_inputs(p_from date, p_client uuid default null)
returns table (client_id uuid, days jsonb)
language sql stable security invoker set search_path = public as $$
  with d as (select x.client_id, x.day, sum(x.kcal) kcal from public.food_diary x where x.day >= p_from and (p_client is null or x.client_id = p_client) group by 1, 2),
  w as (select y.client_id, y.day, avg(y.w) w from (
      select h.client_id, h.day, (h.data->>'weight')::numeric w from public.health_days h
        where h.day >= p_from and jsonb_typeof(h.data->'weight') = 'number' and (p_client is null or h.client_id = p_client)
      union all
      select i.client_id, i.day, i.kg from public.weigh_ins i where i.day >= p_from and (p_client is null or i.client_id = p_client)) y group by 1, 2),
  j as (select coalesce(d.client_id, w.client_id) client_id, coalesce(d.day, w.day) as day, d.kcal, w.w from d full join w on d.client_id = w.client_id and d.day = w.day)
  select j.client_id, jsonb_object_agg(j.day::text, jsonb_build_array(round(coalesce(j.kcal, 0)), round(j.w, 2))) from j group by j.client_id
$$;
revoke execute on function public.adapt_inputs(date, uuid) from public, anon;
grant execute on function public.adapt_inputs(date, uuid) to authenticated;

-- ---------- lezioni brevi ----------
-- le lezioni di base sono nel codice (web/lessons.js); qui quelle scritte dal coach
create table if not exists public.lessons (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 6000),
  action text not null default '' check (char_length(action) <= 400),
  quiz jsonb,                       -- {q, a:[...], ok: indice}
  pos int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.lessons enable row level security;
create table if not exists public.lesson_done (
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  lesson_key text not null check (char_length(lesson_key) <= 40),
  answer int,
  done_at timestamptz not null default now(),
  primary key (client_id, lesson_key)
);
alter table public.lesson_done enable row level security;
-- impostazioni del coach: lezioni di base nascoste
create table if not exists public.lesson_cfg (
  pro_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  hidden text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.lesson_cfg enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'lessons' and policyname = 'lezioni: coach') then
    create policy "lezioni: coach" on public.lessons for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'lessons' and policyname = 'lezioni: clienti del coach') then
    create policy "lezioni: clienti del coach" on public.lessons for select to authenticated using (active and pro_id = public.my_pro()); end if;
  if not exists (select 1 from pg_policies where tablename = 'lesson_done' and policyname = 'lezioni fatte: cliente') then
    create policy "lezioni fatte: cliente" on public.lesson_done for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'lesson_done' and policyname = 'lezioni fatte: coach legge') then
    create policy "lezioni fatte: coach legge" on public.lesson_done for select to authenticated using (public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'lesson_cfg' and policyname = 'lezioni cfg: coach') then
    create policy "lezioni cfg: coach" on public.lesson_cfg for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'lesson_cfg' and policyname = 'lezioni cfg: clienti') then
    create policy "lezioni cfg: clienti" on public.lesson_cfg for select to authenticated using (pro_id = public.my_pro()); end if;
end $$;
grant select, insert, update, delete on public.lessons, public.lesson_done, public.lesson_cfg to authenticated;

-- ---------- recensioni verificate (solo clienti veri del coach) ----------
create table if not exists public.coach_reviews (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 1500),
  public boolean not null default true,      -- il cliente sceglie se mostrarla nella vetrina (col solo nome)
  reply text not null default '' check (char_length(reply) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pro_id, client_id)
);
alter table public.coach_reviews enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'coach_reviews' and policyname = 'recensioni: cliente') then
    create policy "recensioni: cliente" on public.coach_reviews for all to authenticated using (client_id = auth.uid())
      with check (client_id = auth.uid() and pro_id = public.my_pro()
        and exists (select 1 from public.profiles p where p.id = auth.uid() and p.created_at < now() - interval '14 days')); end if;
  if not exists (select 1 from pg_policies where tablename = 'coach_reviews' and policyname = 'recensioni: coach legge') then
    create policy "recensioni: coach legge" on public.coach_reviews for select to authenticated using (pro_id = auth.uid()); end if;
end $$;
grant select, insert, update, delete on public.coach_reviews to authenticated;
-- il coach risponde ma non può cambiare voto o testo
create or replace function public.review_reply(p_id bigint, p_reply text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.coach_reviews set reply = left(coalesce(p_reply, ''), 1000), updated_at = now() where id = p_id and pro_id = auth.uid();
  return found;
end $$;
revoke execute on function public.review_reply(bigint, text) from public, anon;
grant execute on function public.review_reply(bigint, text) to authenticated;

-- ---------- recensioni nella vetrina pubblica (la directory dei coach è nello step 24 del thread listino) ----------
create or replace function public.showcase_reviews(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', split_part(coalesce(nullif(p.name, ''), 'Cliente'), ' ', 1), 'stars', r.stars, 't', r.body, 'reply', r.reply, 'd', r.created_at::date) order by r.created_at desc), '[]'::jsonb)
  from public.showcase s join public.coach_reviews r on r.pro_id = s.pro_id and r.public join public.profiles p on p.id = r.client_id
  where s.slug = lower(p_slug) and s.published
$$;
revoke execute on function public.showcase_reviews(text) from public;
grant execute on function public.showcase_reviews(text) to anon, authenticated;
