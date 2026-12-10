-- Step 21: Google Calendar completo nell'app (tutti i calendari, colori identici, modifica bidirezionale).
-- Si può rilanciare: nessun DROP di dati, solo aggiunte. Va eseguito una volta nel SQL Editor di Supabase
-- (oppure: supabase db push / psql "$DATABASE_URL" -f supabase/gcal2.sql).
-- La Edge Function "gcal" funziona anche prima di questo file (degrada al solo calendario primario):
-- con questo file, ogni calendario selezionato ha il suo syncToken e il suo canale watch, e gcal_busy
-- conserva calendario, colore ed etag di ogni evento. I clienti continuano a vedere SOLO gli orari
-- occupati (busy_slots restituisce starts_at/ends_at, mai titoli): titoli e note restano leggibili
-- solo dal coach proprietario (policy "google: coach legge" su pro_id = auth.uid()).

-- 1) registro dei calendari Google del coach (metadati, colori, syncToken e canale per calendario)
create table if not exists public.gcal_calendars (
  pro_id uuid not null references public.profiles(id) on delete cascade,
  calendar_id text not null,
  summary text not null default '',
  background text not null default '',
  foreground text not null default '',
  is_primary boolean not null default false,
  access_role text not null default 'reader',
  selected boolean not null default true,
  time_zone text not null default 'Europe/Rome',
  sync_token text,
  channel_id text,
  channel_res text,
  channel_token text,
  channel_exp timestamptz,
  updated_at timestamptz not null default now(),
  primary key (pro_id, calendar_id)
);
alter table public.gcal_calendars enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'gcal_calendars' and policyname = 'google: coach legge calendari') then
    create policy "google: coach legge calendari" on public.gcal_calendars for select to authenticated using (pro_id = auth.uid()); end if;
end $$;
grant select on public.gcal_calendars to authenticated;
create index if not exists gcal_calendars_channel_idx on public.gcal_calendars (channel_id) where channel_id is not null;

-- 2) gcal_busy: da blocco "occupato" del solo primario a specchio di tutti i calendari
alter table public.gcal_busy add column if not exists calendar_id text not null default 'primary';
alter table public.gcal_busy add column if not exists color_id text not null default '';
alter table public.gcal_busy add column if not exists color text not null default '';
alter table public.gcal_busy add column if not exists etag text not null default '';
alter table public.gcal_busy add column if not exists recurring_event_id text not null default '';
alter table public.gcal_busy add column if not exists location text not null default '';
alter table public.gcal_busy add column if not exists description text not null default '';
-- le righe vecchie del primario prendono l'id reale del calendario primario (email del collegamento)
update public.gcal_busy b set calendar_id = l.email
  from public.gcal_links l
  where l.pro_id = b.pro_id and b.calendar_id = 'primary' and l.email <> '';
-- chiave per calendario: lo stesso gid può esistere in calendari diversi
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'gcal_busy_pkey' and conrelid = 'public.gcal_busy'::regclass)
     and not exists (select 1 from pg_constraint where conname = 'gcal_busy_pkey2' and conrelid = 'public.gcal_busy'::regclass) then
    alter table public.gcal_busy drop constraint gcal_busy_pkey;
    alter table public.gcal_busy add constraint gcal_busy_pkey2 primary key (pro_id, calendar_id, gid);
  end if;
end $$;
create index if not exists gcal_busy_cal_idx on public.gcal_busy (pro_id, calendar_id, starts_at);

-- 3) busy_slots resta identica nella forma (solo orari, nessun titolo ai clienti):
--    già legge tutto gcal_busy, quindi ora copre automaticamente tutti i calendari selezionati.
--    La ricreo per sicurezza con lo stesso testo di gcal.sql.
create or replace function public.busy_slots(p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at from public.appointments a
  where a.pro_id = public.my_pro() and a.status <> 'cancelled' and a.starts_at < p_to and a.ends_at > p_from
  union all
  select b.starts_at, b.ends_at from public.gcal_busy b
  where b.pro_id = public.my_pro() and b.starts_at < p_to and b.ends_at > p_from
$$;
revoke execute on function public.busy_slots(timestamptz, timestamptz) from public, anon;
grant execute on function public.busy_slots(timestamptz, timestamptz) to authenticated;
