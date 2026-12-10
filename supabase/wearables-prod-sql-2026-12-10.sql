-- Wearables/Oura: SQL eseguito in produzione il 2026-12-10 (allineamento schema + patch).
-- File di archivio per il ramo muse-20261210: raccoglie gli statement eseguiti dal SQL Editor
-- che non erano ancora versionati come file singoli nel repo. Idempotente dove possibile.
-- Nessun valore segreto è incluso: le credenziali Oura restano in Supabase Edge Function secrets
-- e in public.push_cfg lato server; qui compaiono solo i nomi chiave e placeholder.

-- 1) wearable_daily: tabella giornaliera di produzione (chiave paziente/giorno/provider).
create table if not exists public.wearable_daily (
  patient_id uuid not null,
  day date not null,
  provider text not null default 'oura',
  sleep_min int,
  sleep_score numeric,
  hrv_ms numeric,
  resting_hr numeric,
  temp_dev numeric,
  readiness numeric,
  spo2 numeric,
  weight_kg numeric,
  calories numeric,
  total_calories numeric,
  active_calories numeric,
  latency_min numeric,
  movement_30_sec text,
  dist_km numeric,
  workouts int,
  steps int,
  rem_min int,
  deep_min int,
  light_min int,
  awake_min int,
  in_bed_min int,
  efficiency numeric,
  resp numeric,
  bedtime_start text,
  bedtime_end text,
  sleep_phase_5_min text,
  sleep_phase_step numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (patient_id, day, provider)
);

alter table public.wearable_daily
  add column if not exists readiness numeric,
  add column if not exists resting_hr numeric,
  add column if not exists temp_dev numeric,
  add column if not exists weight_kg numeric,
  add column if not exists calories numeric,
  add column if not exists total_calories numeric,
  add column if not exists active_calories numeric,
  add column if not exists latency_min numeric,
  add column if not exists movement_30_sec text,
  add column if not exists dist_km numeric,
  add column if not exists workouts int,
  add column if not exists rem_min int,
  add column if not exists deep_min int,
  add column if not exists light_min int,
  add column if not exists awake_min int,
  add column if not exists in_bed_min int,
  add column if not exists efficiency numeric,
  add column if not exists resp numeric,
  add column if not exists bedtime_start text,
  add column if not exists bedtime_end text,
  add column if not exists sleep_phase_5_min text,
  add column if not exists sleep_phase_step numeric;

alter table public.wearable_daily enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'wearable_daily' and policyname = 'wearable_daily: utente patient') then
    create policy "wearable_daily: utente patient" on public.wearable_daily
      for select to authenticated using (patient_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'wearable_daily' and policyname = 'wearable_daily: coach legge patient') then
    create policy "wearable_daily: coach legge patient" on public.wearable_daily
      for select to authenticated using (public.is_my_client(patient_id));
  end if;
end $$;
grant select on public.wearable_daily to authenticated;

-- 2) wearable_oauth_states: stati OAuth usa-e-getta per la callback di produzione.
create table if not exists public.wearable_oauth_states (
  state text primary key,
  provider text not null,
  patient_id uuid,
  role text,
  nonce text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.wearable_oauth_states enable row level security;

-- 3) wearable_connections: completamento colonne usate dalla funzione di produzione.
alter table public.wearable_connections
  add column if not exists patient_id uuid,
  add column if not exists access_token text,
  add column if not exists refresh_token text,
  add column if not exists expires_at timestamptz,
  add column if not exists last_sync timestamptz,
  add column if not exists last_error text,
  add column if not exists meta jsonb;

do $$ begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'wearable_connections'
      and column_name = 'user_id' and is_nullable = 'NO'
  ) then
    alter table public.wearable_connections alter column user_id drop not null;
  end if;
end $$;

create unique index if not exists wearable_connections_patient_provider_uidx
  on public.wearable_connections (patient_id, provider)
  where patient_id is not null;

-- 4) Credenziali app Oura in push_cfg (fallback della funzione; valori NON versionati).
-- Eseguito in produzione con i valori reali da Supabase secrets; nel repo restano solo i nomi.
insert into public.push_cfg (k, v) values
  ('wear_oura_id', '<OURA_CLIENT_ID da Supabase secrets>'),
  ('wear_oura_secret', '<OURA_CLIENT_SECRET da Supabase secrets>')
on conflict (k) do update set v = excluded.v;

-- ============================================================================
-- 5) Trigger Oura -> health_days (definizioni estratte in sola lettura dal
--    database di produzione il 2026-12-10 sera, pg_get_triggerdef /
--    pg_get_functiondef). Nota: tra le 21:37 e le 21:38 WET lo schema è
--    cambiato durante l'estrazione (funzioni oura_precedence() e
--    sync_wearable_daily_to_health_days() sostituite); qui sotto è riportato
--    lo stato attuale verificato alle 21:42 WET.
-- ============================================================================

-- Precedenza Oura in health_days: se esiste la riga Oura del giorno, i suoi
-- valori vincono sull'import storico.
create or replace function public.oura_precedence_health_days()
 returns trigger
 language plpgsql
as $function$
declare w public.wearable_daily;
begin
select * into w from public.wearable_daily where patient_id = NEW.client_id and day = NEW.day and provider = 'oura';
if found then NEW.data := coalesce(NEW.data,'{}'::jsonb) || public.oura_day_json(w); end if;
return NEW;
end; $function$;

create or replace trigger oura_precedence before insert or update on public.health_days
  for each row execute function public.oura_precedence_health_days();

-- Ogni riga Oura in wearable_daily viene riversata in health_days.
create or replace function public.oura_push_health_days()
 returns trigger
 language plpgsql
as $function$
begin
  if NEW.provider = 'oura' then
    insert into public.health_days (client_id, day, data, updated_at) values (NEW.patient_id, NEW.day, public.oura_day_json(NEW), now())
      on conflict (client_id, day) do update set data = public.health_days.data || excluded.data, updated_at = now();
  end if;
  return NEW;
end; $function$;

create or replace trigger oura_push_health_days after insert or update on public.wearable_daily
  for each row execute function public.oura_push_health_days();

-- public.oura_day_json(wearable_daily): definizione estratta in sola lettura
-- dal database di produzione e riportata qui sotto (vedi sezione 6).

-- Discrepanze rilevate all'estrazione 2026-12-10 21:35-21:48 WET rispetto
-- alla Edge Function wearables in produzione:
-- - wearable_daily NON ha la colonna temp_dev, che syncOura scrive quando
--   Oura restituisce temperature_deviation: l'upsert rischia di fallire.
-- - wearable_connections NON ha la colonna meta, che pat_connect scrive e
--   il webhook Oura legge: quel percorso rischia di fallire.
-- Le colonne temp_dev e meta sono incluse nelle sezioni 1) e 3) qui sopra.

-- ============================================================================
-- 6) oura_day_json + policy RLS (stato di produzione estratto in sola
--    lettura il 2026-12-10 21:53-21:56 WET)
-- ============================================================================

create or replace function public.oura_day_json(w public.wearable_daily)
 returns jsonb
 language plpgsql
 immutable
as $function$
begin
  return jsonb_strip_nulls(jsonb_build_object(
    'steps', w.steps, 'activeKcal', w.active_calories, 'totalKcal', w.total_calories, 'distKm', w.dist_km,
    'sleepMin', w.sleep_min, 'remMin', w.rem_min, 'deepMin', w.deep_min, 'lightMin', w.light_min,
    'awakeMin', w.awake_min, 'inBedMin', w.in_bed_min, 'efficiency', w.efficiency, 'latencyMin', w.latency_min,
    'restingHr', w.resting_hr, 'hrv', w.hrv_ms, 'readiness', w.readiness, 'sleepScore', w.sleep_score,
    'respRate', w.resp, 'tempDev', w.temp_dev, 'spo2', w.spo2, 'movement30', w.movement_30_sec, 'fromOura', true));
end; $function$;

-- ATTENZIONE: oura_day_json legge w.temp_dev, ma wearable_daily NON ha la
-- colonna temp_dev nello stato estratto: in plpgsql il campo inesistente di
-- un tipo composito viene risolto a runtime e può far fallire la funzione e
-- i trigger oura_push_health_days / oura_precedence_health_days.

-- Policy RLS effettive in produzione (RLS attiva su tutte e tre le tabelle;
-- wearable_oauth_states: RLS attiva, nessuna policy -> API anon/authenticated
-- negata di default, la Edge Function usa la service role):
-- wearable_connections | "wearable: coach legge" | SELECT | authenticated | is_my_client(user_id)
-- wearable_connections | "wearable: utente"      | SELECT | authenticated | (user_id = auth.uid())
-- wearable_daily       | "wearable_daily: cliente"    | ALL    | authenticated | (patient_id = auth.uid()) / check (patient_id = auth.uid())
-- wearable_daily       | "wearable_daily: coach legge" | SELECT | authenticated | is_my_client(patient_id)
-- Nota: le policy di wearable_connections sono ancora su user_id (vecchia
-- generazione di schema), non su patient_id.
