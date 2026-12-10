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
