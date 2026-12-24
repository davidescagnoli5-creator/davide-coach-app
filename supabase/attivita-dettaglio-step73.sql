-- Step 73: dettaglio di ogni attività (Garmin). Nessun DROP e nessuna cancellazione. Si può rilanciare.
-- Tabella separata da activities: l'elenco resta leggero, il dettaglio si legge solo quando si apre un'attività.
-- summary = riassunto Garmin; detail = grafici, parziali e giri dai campioni; fit = dati del file originale dell'orologio
-- (training effect, zone, potenza normalizzata, serie). Scrive solo la funzione wearables (service role).
create table if not exists public.activity_details (
  client_id uuid not null references public.profiles(id) on delete cascade,
  source text not null default 'garmin',
  act_id text not null,
  start_at timestamptz,
  summary jsonb, detail jsonb, fit jsonb,
  updated_at timestamptz not null default now(),
  primary key (client_id, source, act_id)
);
create index if not exists activity_details_start_idx on public.activity_details (client_id, source, start_at);
alter table public.activity_details enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'activity_details' and policyname = 'dettaglio attivita: legge') then
    create policy "dettaglio attivita: legge" on public.activity_details for select to authenticated using (client_id = (select auth.uid()) or public.is_my_client(client_id)); end if;
end $$;
revoke all on public.activity_details from anon, authenticated;
grant select on public.activity_details to authenticated;
grant select, insert, update, delete on public.activity_details to service_role;

-- come lo step 57, più: FC media anche dalla chiave hrAvg (Garmin la mandava così e andava persa), FC massima, dislivello e id Garmin.
-- FC massima e dislivello corretti a mano dal cliente non vengono sovrascritti.
create or replace function public.act_from_wearable() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := coalesce(new.raw, '{}'::jsonb); nm text := coalesce(nullif(r->>'activity', ''), 'Allenamento'); it text := lower(coalesce(r->>'intensity', ''));
begin
  if new.metric <> 'workout' then return new; end if;
  insert into public.activities (client_id, day, start_at, type, name, min, km, kcal, intensity, avg_hr, max_hr, elev_m, steps, source, ext_id, extra)
  values (new.user_id, new.day, new.ts, public.act_guess(nm), nm, new.value,
    nullif(r->>'distKm', '')::numeric, nullif(r->>'kcal', '')::numeric,
    case when it in ('easy', 'low', 'facile') then 3 when it in ('moderate', 'medium', 'media') then 5 when it in ('hard', 'high', 'intense', 'alta') then 8 end,
    coalesce(nullif(r->>'avgHr', ''), nullif(r->>'hrAvg', ''))::numeric, nullif(r->>'maxHr', '')::numeric, nullif(r->>'elev', '')::numeric, nullif(r->>'steps', '')::numeric::int,
    new.provider, to_char(new.ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    jsonb_strip_nulls(jsonb_build_object('end', r->>'end', 'intensity', nullif(r->>'intensity', ''), 'gid', case when new.provider = 'garmin' then nullif(r->>'id', '') end)))
  on conflict (client_id, source, ext_id) do update set
    min = excluded.min, km = coalesce(excluded.km, activities.km), kcal = coalesce(excluded.kcal, activities.kcal),
    avg_hr = coalesce(excluded.avg_hr, activities.avg_hr), steps = coalesce(excluded.steps, activities.steps),
    max_hr = coalesce(activities.max_hr, excluded.max_hr), elev_m = coalesce(activities.elev_m, excluded.elev_m),
    intensity = coalesce(activities.intensity, excluded.intensity), extra = activities.extra || excluded.extra, updated_at = now();
  return new;
exception when others then
  raise warning 'act_from_wearable: %', sqlerrm; return new; -- mai bloccare la sincronizzazione dei wearable
end $$;
revoke execute on function public.act_from_wearable() from public, anon, authenticated;
notify pgrst, 'reload schema';
