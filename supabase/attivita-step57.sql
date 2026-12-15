-- Step 57: attività extra del cliente (corsa, camminata, bici, nuoto, salto della corda e qualsiasi altra).
-- Nessun DROP e nessuna cancellazione: crea una tabella nuova, una funzione e un trigger. Si può rilanciare.
-- Fonti: inserimento a mano del cliente (source 'manual'), telefono Health Connect / Apple Salute (source 'phone', scritto dall'app),
-- wearable collegati lato server (oura, whoop, withings, fitbit, polar): ogni allenamento che arriva in wearable_metrics
-- (metric 'workout', ogni 15 minuti dal cron wearables_tick) diventa subito una riga qui grazie al trigger.
-- Il coach legge le attività dei suoi clienti (is_my_client). Realtime attivo: cliente e coach le vedono comparire senza ricaricare.

create table if not exists public.activities (
  id bigint generated always as identity primary key,
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null,
  start_at timestamptz,
  type text not null default 'altro',
  name text not null default '',
  min numeric check (min is null or (min >= 0 and min <= 2880)),
  km numeric check (km is null or (km >= 0 and km <= 1000)),
  kcal numeric check (kcal is null or (kcal >= 0 and kcal <= 20000)),
  intensity smallint check (intensity is null or intensity between 1 and 10),
  avg_hr numeric, max_hr numeric,
  steps integer, elev_m numeric,
  qty numeric, qty_unit text not null default '',
  feel smallint check (feel is null or feel between 1 and 5),
  note text not null default '' check (char_length(note) <= 2000),
  extra jsonb not null default '{}'::jsonb,
  source text not null default 'manual',
  ext_id text,
  hidden boolean not null default false,   -- "tolta" dal cliente: le righe dei wearable non si cancellano, così non tornano alla sincronizzazione dopo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, source, ext_id)
);
create index if not exists activities_client_day_idx on public.activities (client_id, day desc);
alter table public.activities enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'activities' and policyname = 'attivita: cliente') then
    create policy "attivita: cliente" on public.activities for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'activities' and policyname = 'attivita: coach legge') then
    create policy "attivita: coach legge" on public.activities for select to authenticated using (public.is_my_client(client_id)); end if;
end $$;
grant select, insert, update, delete on public.activities to authenticated;

-- tipo di attività dal nome che arriva dal wearable (inglese o italiano); 'altro' se non riconosciuto (il nome originale resta in name)
create or replace function public.act_guess(n text) returns text language sql immutable as $$
  select case
    when n ~* 'treadmill|tapis' then 'tapis'
    when n ~* 'trail' then 'trail'
    when n ~* 'run|corsa|jog' then 'corsa'
    when n ~* 'hik|escurs|trek' then 'escursione'
    when n ~* 'nordic' then 'nordic'
    when n ~* 'walk|cammin' then 'camminata'
    when n ~* 'spin|indoor.?cycl|stationary|cyclette|indoor.?bik' then 'cyclette'
    when n ~* 'mountain|mtb' then 'mtb'
    when n ~* 'cycl|bik|bici|cicl' then 'bici'
    when n ~* 'open.?water|acque libere' then 'nuoto_libero'
    when n ~* 'swim|nuot|piscina' then 'nuoto'
    when n ~* 'jump.?rope|rope|corda' then 'corda'
    when n ~* 'hiit|interval|tabata' then 'hiit'
    when n ~* 'crossfit|functional|funzional|bootcamp' then 'funzionale'
    when n ~* 'strength|weight|pesi|forza|palestra|calisthen|calisten' then 'forza'
    when n ~* 'ellipt|ellitt' then 'ellittica'
    when n ~* 'row|vogat|canott' then 'vogatore'
    when n ~* 'stair|scale|stepper' then 'scale'
    when n ~* 'yoga' then 'yoga'
    when n ~* 'pilates' then 'pilates'
    when n ~* 'stretch|mobil|flexib' then 'stretching'
    when n ~* 'padel' then 'padel'
    when n ~* 'tennis' then 'tennis'
    when n ~* 'soccer|football|calcio|calcetto' then 'calcio'
    when n ~* 'basket' then 'basket'
    when n ~* 'volley|pallavolo' then 'pallavolo'
    when n ~* 'ski|sci' then 'sci'
    when n ~* 'danc|ballo|danza|zumba' then 'ballo'
    when n ~* 'box|kick' then 'boxe'
    when n ~* 'martial|marzial|judo|karate|bjj|jiu' then 'arti_marziali'
    when n ~* 'climb|arramp|boulder' then 'arrampicata'
    when n ~* 'golf' then 'golf'
    when n ~* 'surf' then 'surf'
    when n ~* 'skat|pattin' then 'pattinaggio'
    when n ~* 'medit|breath|respir' then 'respirazione'
    else 'altro' end $$;

-- ogni allenamento dei wearable (inserito o aggiornato) diventa un'attività; non tocca note, intensità e sensazione scritte dal cliente
create or replace function public.act_from_wearable() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := coalesce(new.raw, '{}'::jsonb); nm text := coalesce(nullif(r->>'activity', ''), 'Allenamento'); it text := lower(coalesce(r->>'intensity', ''));
begin
  if new.metric <> 'workout' then return new; end if;
  insert into public.activities (client_id, day, start_at, type, name, min, km, kcal, intensity, avg_hr, steps, source, ext_id, extra)
  values (new.user_id, new.day, new.ts, public.act_guess(nm), nm, new.value,
    nullif(r->>'distKm', '')::numeric, nullif(r->>'kcal', '')::numeric,
    case when it in ('easy', 'low', 'facile') then 3 when it in ('moderate', 'medium', 'media') then 5 when it in ('hard', 'high', 'intense', 'alta') then 8 end,
    nullif(r->>'avgHr', '')::numeric, nullif(r->>'steps', '')::numeric::int,
    new.provider, to_char(new.ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    jsonb_strip_nulls(jsonb_build_object('end', r->>'end', 'intensity', nullif(r->>'intensity', ''))))
  on conflict (client_id, source, ext_id) do update set
    min = excluded.min, km = coalesce(excluded.km, activities.km), kcal = coalesce(excluded.kcal, activities.kcal),
    avg_hr = coalesce(excluded.avg_hr, activities.avg_hr), steps = coalesce(excluded.steps, activities.steps),
    intensity = coalesce(activities.intensity, excluded.intensity), extra = activities.extra || excluded.extra, updated_at = now();
  return new;
exception when others then
  raise warning 'act_from_wearable: %', sqlerrm; return new; -- mai bloccare la sincronizzazione dei wearable
end $$;
revoke execute on function public.act_from_wearable() from public, anon, authenticated;
create or replace trigger act_from_wearable after insert or update on public.wearable_metrics for each row execute function public.act_from_wearable();

-- storico: gli allenamenti dei wearable già arrivati entrano subito nella sezione Attività
insert into public.activities (client_id, day, start_at, type, name, min, km, kcal, intensity, avg_hr, steps, source, ext_id, extra)
select distinct on (m.user_id, m.provider, m.ts) m.user_id, m.day, m.ts, public.act_guess(coalesce(nullif(m.raw->>'activity', ''), 'Allenamento')),
  coalesce(nullif(m.raw->>'activity', ''), 'Allenamento'), m.value, nullif(m.raw->>'distKm', '')::numeric, nullif(m.raw->>'kcal', '')::numeric,
  case when lower(m.raw->>'intensity') in ('easy', 'low') then 3 when lower(m.raw->>'intensity') in ('moderate', 'medium') then 5 when lower(m.raw->>'intensity') in ('hard', 'high') then 8 end,
  nullif(m.raw->>'avgHr', '')::numeric, nullif(m.raw->>'steps', '')::numeric::int, m.provider, to_char(m.ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  jsonb_strip_nulls(jsonb_build_object('end', m.raw->>'end', 'intensity', nullif(m.raw->>'intensity', '')))
from public.wearable_metrics m where m.metric = 'workout'
order by m.user_id, m.provider, m.ts, m.id desc
on conflict (client_id, source, ext_id) do nothing;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'activities') then
    alter publication supabase_realtime add table public.activities; end if;
end $$;
notify pgrst, 'reload schema';

-- verifica finale
select (select count(*) from public.activities) as attivita,
  (select count(*) from public.activities where source <> 'manual') as da_wearable,
  (select count(*) from pg_trigger where tgname = 'act_from_wearable') as trigger_1,
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'activities') as realtime_1;
