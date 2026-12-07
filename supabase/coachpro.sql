-- Step 13: lato coach da professionista (confronto con Coach Plus). Nessun DROP, si può rilanciare.
-- Scheda cliente (tipologia, stato, note, azioni da fare, obiettivi, eventi, foto progressi), segnali,
-- automazioni e questionari ricorrenti (pg_cron ogni giorno alle 7 italiane), agenda e prenotazioni,
-- modelli nutrizione e raccomandazioni, link di pagamento (Stripe Payment Link) sui pacchetti.

-- ---------- scheda cliente ----------
create table if not exists public.coach_clients (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  ctype text not null default '',
  active boolean not null default true,
  notes text not null default '',
  updated_at timestamptz not null default now()
);
create table if not exists public.client_tasks (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due date, done_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.client_events (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'nota',
  title text not null default '',
  body text not null default '',
  day date not null default current_date,
  created_at timestamptz not null default now()
);
create table if not exists public.client_goals (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  target text not null default '',
  due date, done_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.progress_photos (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete cascade,
  path text not null,
  angle text not null default 'fronte',
  taken_on date not null default current_date,
  weight numeric(5,1),
  note text not null default '',
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists client_tasks_idx on public.client_tasks (pro_id, client_id);
create index if not exists client_events_idx on public.client_events (pro_id, client_id);
create index if not exists client_goals_idx on public.client_goals (client_id);
create index if not exists progress_photos_idx on public.progress_photos (client_id, taken_on);

-- ---------- segnali (stato deciso dal coach) ----------
create table if not exists public.signal_state (
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  status text not null default 'done' check (status in ('done', 'snoozed', 'ignored')),
  until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (pro_id, client_id, kind)
);

-- ---------- automazioni e questionari ricorrenti ----------
create table if not exists public.automations (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('welcome', 'birthday', 'inactive', 'never_started', 'program_end', 'sub_end')),
  active boolean not null default false,
  days int not null default 7 check (days between 1 and 90),
  message text not null default '',
  updated_at timestamptz not null default now(),
  unique (pro_id, kind)
);
create table if not exists public.automation_runs (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  ref text not null default '',
  created_at timestamptz not null default now(),
  unique (pro_id, client_id, kind, ref)
);
create table if not exists public.form_recur (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  form_id bigint not null references public.forms(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  group_id bigint references public.client_groups(id) on delete cascade,
  every_days int not null default 7 check (every_days between 1 and 365),
  next_on date not null default current_date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (client_id is not null or group_id is not null)
);

-- ---------- agenda e prenotazioni ----------
create table if not exists public.appointments (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  title text not null default '',
  kind text not null default 'visita',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  place text not null default '',
  note text not null default '',
  status text not null default 'confirmed' check (status in ('requested', 'confirmed', 'cancelled')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists appointments_idx on public.appointments (pro_id, starts_at);
create table if not exists public.pro_hours (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  booking boolean not null default false,
  slot_min int not null default 60 check (slot_min between 15 and 240),
  hours jsonb not null default '{}'::jsonb,      -- {"1":[["09:00","13:00"],["15:00","19:00"]], ... } 1 = lunedì
  absences jsonb not null default '[]'::jsonb,   -- [{"from":"2026-12-24","to":"2026-12-27"}]
  kinds text not null default 'Visita, Consulenza online, Allenamento',
  updated_at timestamptz not null default now()
);

-- ---------- modelli nutrizione ----------
create table if not exists public.nutrition_templates (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('plan', 'day', 'meal', 'supp', 'advice')),
  name text not null check (char_length(name) between 1 and 120),
  folder text not null default '',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists nutrition_templates_idx on public.nutrition_templates (pro_id, kind);

-- ---------- pagamento online dei pacchetti ----------
alter table public.sub_offers add column if not exists pay_url text not null default '';

-- ---------- permessi ----------
alter table public.coach_clients enable row level security;
alter table public.client_tasks enable row level security;
alter table public.client_events enable row level security;
alter table public.client_goals enable row level security;
alter table public.progress_photos enable row level security;
alter table public.signal_state enable row level security;
alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
alter table public.form_recur enable row level security;
alter table public.appointments enable row level security;
alter table public.pro_hours enable row level security;
alter table public.nutrition_templates enable row level security;

do $$ begin
  -- solo il coach
  if not exists (select 1 from pg_policies where tablename = 'coach_clients' and policyname = 'scheda: coach') then
    create policy "scheda: coach" on public.coach_clients for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'client_tasks' and policyname = 'azioni: coach') then
    create policy "azioni: coach" on public.client_tasks for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'client_events' and policyname = 'eventi: coach') then
    create policy "eventi: coach" on public.client_events for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'signal_state' and policyname = 'segnali: coach') then
    create policy "segnali: coach" on public.signal_state for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'automations' and policyname = 'automazioni: coach') then
    create policy "automazioni: coach" on public.automations for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'automation_runs' and policyname = 'esecuzioni automazioni: coach legge') then
    create policy "esecuzioni automazioni: coach legge" on public.automation_runs for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'form_recur' and policyname = 'ricorrenze: coach') then
    create policy "ricorrenze: coach" on public.form_recur for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'nutrition_templates' and policyname = 'modelli: coach') then
    create policy "modelli: coach" on public.nutrition_templates for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  -- obiettivi: il coach li gestisce, il cliente li legge
  if not exists (select 1 from pg_policies where tablename = 'client_goals' and policyname = 'obiettivi: coach') then
    create policy "obiettivi: coach" on public.client_goals for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'client_goals' and policyname = 'obiettivi: cliente legge') then
    create policy "obiettivi: cliente legge" on public.client_goals for select to authenticated using (client_id = auth.uid()); end if;
  -- foto progressi: il cliente carica e vede le sue, il coach vede e segna come viste
  if not exists (select 1 from pg_policies where tablename = 'progress_photos' and policyname = 'foto: cliente') then
    create policy "foto: cliente" on public.progress_photos for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'progress_photos' and policyname = 'foto: coach legge') then
    create policy "foto: coach legge" on public.progress_photos for select to authenticated using (public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'progress_photos' and policyname = 'foto: coach segna') then
    create policy "foto: coach segna" on public.progress_photos for update to authenticated using (public.is_my_client(client_id)) with check (public.is_my_client(client_id)); end if;
  -- appuntamenti: il coach gestisce tutto, il cliente vede i suoi, chiede una prenotazione o la annulla
  if not exists (select 1 from pg_policies where tablename = 'appointments' and policyname = 'agenda: coach') then
    create policy "agenda: coach" on public.appointments for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and (client_id is null or public.is_my_client(client_id))); end if;
  if not exists (select 1 from pg_policies where tablename = 'appointments' and policyname = 'agenda: cliente legge') then
    create policy "agenda: cliente legge" on public.appointments for select to authenticated using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'appointments' and policyname = 'agenda: cliente prenota') then
    create policy "agenda: cliente prenota" on public.appointments for insert to authenticated with check (client_id = auth.uid() and pro_id = public.my_pro() and status = 'requested'); end if;
  if not exists (select 1 from pg_policies where tablename = 'appointments' and policyname = 'agenda: cliente annulla') then
    create policy "agenda: cliente annulla" on public.appointments for update to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid() and status = 'cancelled'); end if;
  if not exists (select 1 from pg_policies where tablename = 'pro_hours' and policyname = 'orari: coach') then
    create policy "orari: coach" on public.pro_hours for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'pro_hours' and policyname = 'orari: clienti leggono') then
    create policy "orari: clienti leggono" on public.pro_hours for select to authenticated using (pro_id = public.my_pro()); end if;
end $$;

grant select, insert, update, delete on public.coach_clients, public.client_tasks, public.client_events, public.client_goals,
  public.progress_photos, public.signal_state, public.automations, public.form_recur, public.appointments, public.pro_hours,
  public.nutrition_templates to authenticated;
grant select on public.automation_runs to authenticated;

-- orari occupati del coach (solo inizio e fine, senza nomi) per far prenotare i clienti
create or replace function public.busy_slots(p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at from public.appointments a
  where a.pro_id = public.my_pro() and a.status <> 'cancelled' and a.starts_at < p_to and a.ends_at > p_from
$$;
revoke execute on function public.busy_slots(timestamptz, timestamptz) from public, anon;
grant execute on function public.busy_slots(timestamptz, timestamptz) to authenticated;

-- ---------- lavoro giornaliero: automazioni e questionari ricorrenti ----------
create or replace function public.coach_daily_jobs() returns int language plpgsql security definer set search_path = public as $$
declare a record; c record; r record; n int := 0; msg text; today date := (now() at time zone 'Europe/Rome')::date;
begin
  -- questionari ricorrenti
  for r in select fr.*, f.title, f.kind, f.intro, f.questions from public.form_recur fr join public.forms f on f.id = fr.form_id
           where fr.active and fr.next_on <= today loop
    for c in select p.id from public.profiles p where p.pro_id = r.pro_id and (p.id = r.client_id or (r.group_id is not null and p.id in (
               select gm.client_id from public.group_members gm where gm.group_id in (
                 with recursive g as (select id from public.client_groups where id = r.group_id union all select cg.id from public.client_groups cg join g on cg.parent_id = g.id)
                 select id from g)))) loop
      insert into public.form_assign (form_id, pro_id, client_id, title, kind, intro, questions, due_date)
      values (r.form_id, r.pro_id, c.id, r.title, r.kind, r.intro, r.questions, today + 3);
      n := n + 1;
    end loop;
    update public.form_recur set next_on = greatest(next_on, today) + every_days where id = r.id;
  end loop;

  -- automazioni (messaggio in chat dal coach; {nome} = nome del cliente)
  for a in select * from public.automations where active and message <> '' loop
    for c in select p.id, p.name, p.created_at, p.info from public.profiles p
             left join public.coach_clients cc on cc.client_id = p.id
             where p.pro_id = a.pro_id and p.role is distinct from 'pro' and coalesce(cc.active, true) loop
      r := null;
      if a.kind = 'welcome' and c.created_at > now() - interval '3 days' then
        select 'w' as ref into r;
      elsif a.kind = 'birthday' and c.info ? 'nascita' and to_char((c.info->>'nascita')::date, 'MM-DD') = to_char(today, 'MM-DD') then
        select to_char(today, 'YYYY') as ref into r;
      elsif a.kind = 'never_started' and c.created_at < now() - make_interval(days => a.days)
            and not exists (select 1 from public.workout_logs l where l.client_id = c.id)
            and not exists (select 1 from public.food_diary d where d.client_id = c.id) then
        select 'n' as ref into r;
      elsif a.kind = 'inactive' and c.created_at < now() - make_interval(days => a.days)
            and (exists (select 1 from public.workout_logs l where l.client_id = c.id) or exists (select 1 from public.food_diary d where d.client_id = c.id)) then
        select coalesce(greatest(
                 (select max(done_at) from public.workout_logs l where l.client_id = c.id),
                 (select max(day)::timestamptz from public.food_diary d where d.client_id = c.id),
                 (select max(created_at) from public.messages m where m.client_id = c.id and m.sender = c.id)), c.created_at)::date::text as ref into r;
        if r.ref::date > today - a.days then r := null; end if;
      elsif a.kind = 'program_end' then
        select (w.start_date + w.weeks * 7)::text as ref into r from public.workouts w
          where w.client_id = c.id and not coalesce(w.archived, false) and w.start_date is not null and coalesce(w.weeks, 0) > 0
            and w.start_date + w.weeks * 7 between today and today + a.days
          order by w.start_date + w.weeks * 7 limit 1;
      elsif a.kind = 'sub_end' then
        select s.end_date::text as ref into r from public.client_subs s
          where s.client_id = c.id and s.status = 'active' and s.end_date between today and today + a.days limit 1;
      end if;
      if r is not null and r.ref is not null then
        insert into public.automation_runs (pro_id, client_id, kind, ref) values (a.pro_id, c.id, a.kind, r.ref) on conflict do nothing;
        if found then
          msg := replace(a.message, '{nome}', coalesce(split_part(c.name, ' ', 1), ''));
          insert into public.messages (client_id, pro_id, sender, body) values (c.id, a.pro_id, a.pro_id, msg);
          n := n + 1;
        end if;
      end if;
    end loop;
  end loop;
  return n;
end $$;
revoke execute on function public.coach_daily_jobs() from public, anon, authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'coach_daily_jobs') then
    perform cron.schedule('coach_daily_jobs', '0 6 * * *', 'select public.coach_daily_jobs()');
  end if;
end $$;
-- Avvisi: prenotazioni, conferme e foto passano da un messaggio in chat, che usa le notifiche push già attive.
