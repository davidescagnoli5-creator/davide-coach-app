-- Step 31: wearable collegati lato server (Oura, Fitbit, Withings, Polar, Whoop). Nessun DROP, si può rilanciare.
-- I token stanno cifrati in wearable_tokens: nessuna policy, li legge solo la Edge Function "wearables" (service role).
-- Le metriche normalizzate stanno in wearable_metrics; la funzione aggiorna anche health_days (riassunto giornaliero)
-- così il coach le vede nelle statistiche del cliente come già fa con i dati del telefono.
-- Ogni 15 minuti pg_cron chiama la funzione (action "tick") che sincronizza tutte le connessioni attive.
-- Credenziali delle app OAuth (client id/secret di ciascun provider) in push_cfg: wear_<provider>_id / wear_<provider>_secret.

create table if not exists public.wearable_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('oura','fitbit','withings','polar','whoop','garmin')),
  auth_type text not null default 'oauth' check (auth_type in ('oauth','pat')),
  status text not null default 'connected' check (status in ('connected','error','revoked')),
  external_id text not null default '',
  scopes text not null default '',
  last_sync_at timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);
create index if not exists wearable_conn_user_idx on public.wearable_connections (user_id);
alter table public.wearable_connections enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'wearable_connections' and policyname = 'wearable: utente') then
    create policy "wearable: utente" on public.wearable_connections for select to authenticated using (user_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'wearable_connections' and policyname = 'wearable: coach legge') then
    create policy "wearable: coach legge" on public.wearable_connections for select to authenticated using (public.is_my_client(user_id)); end if;
end $$;
grant select on public.wearable_connections to authenticated;

-- token cifrati (AES-256-GCM, chiave in push_cfg wear_enc_key): solo la Edge Function con service role li legge
create table if not exists public.wearable_tokens (
  connection_id uuid primary key references public.wearable_connections(id) on delete cascade,
  ciphertext text not null,
  updated_at timestamptz not null default now()
);
alter table public.wearable_tokens enable row level security; -- nessuna policy: solo service role
revoke all on public.wearable_tokens from anon, authenticated;

create table if not exists public.wearable_metrics (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null,
  metric text not null,
  value numeric,
  unit text not null default '',
  ts timestamptz not null,
  day date not null,
  source text not null default '',
  raw jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, provider, metric, ts)
);
create index if not exists wearable_metrics_idx on public.wearable_metrics (user_id, day desc, metric);
alter table public.wearable_metrics enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'wearable_metrics' and policyname = 'wearable metriche: utente') then
    create policy "wearable metriche: utente" on public.wearable_metrics for select to authenticated using (user_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'wearable_metrics' and policyname = 'wearable metriche: coach legge') then
    create policy "wearable metriche: coach legge" on public.wearable_metrics for select to authenticated using (public.is_my_client(user_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'wearable_metrics' and policyname = 'wearable metriche: utente cancella') then
    create policy "wearable metriche: utente cancella" on public.wearable_metrics for delete to authenticated using (user_id = auth.uid()); end if;
end $$;
grant select, delete on public.wearable_metrics to authenticated;

-- chiavi interne: chiamata cron→funzione e cifratura token (generate una volta, mai esposte)
insert into public.push_cfg (k, v) values ('wear_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (k) do nothing;
insert into public.push_cfg (k, v) values ('wear_enc_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (k) do nothing;

create or replace function public.wear_call(body jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables',
    body := body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-wear-key', (select v from public.push_cfg where k = 'wear_key')),
    timeout_milliseconds := 60000);
end $$;
revoke execute on function public.wear_call(jsonb) from public, anon, authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'wearables_tick') then
    perform cron.schedule('wearables_tick', '*/15 * * * *', $c$select public.wear_call('{"action":"tick"}'::jsonb) where exists (select 1 from public.wearable_connections where status = 'connected')$c$);
  end if;
end $$;

-- verifica finale
select
  (select count(*) from public.wearable_connections) as connessioni,
  (select count(*) from public.wearable_metrics) as metriche,
  (select count(*) from public.push_cfg where k in ('wear_key','wear_enc_key')) as chiavi_interne,
  (select count(*) from cron.job where jobname = 'wearables_tick') as cron_15min,
  (select count(*) from pg_policies where tablename = 'wearable_tokens') as policy_token_attese_0;
