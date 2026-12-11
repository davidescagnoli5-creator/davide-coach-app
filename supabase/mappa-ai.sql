-- Mappa strategica AI (patch AF, Davide 2026-12-11): modelli fasi, versioni mappa,
-- registro modifiche AI, auto-update opt-in + tabelle triangolazione (passo O, riusate).
-- Solo aggiunte: backup prima, CREATE IF NOT EXISTS, RLS attiva, nessun DROP/DELETE.
-- Eseguire DOPO il merge della patch AF. Finche non e eseguito, l'app usa il registro locale.

-- 0) copie di sicurezza delle tabelle toccate
create table if not exists public._bak_maps_20261211af as select * from public.maps;


-- 1) interruttori per sorgente: default del coach (client_id null) + override per cliente
create table if not exists public.ai_source_switches (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  source text not null check (source in ('app_data','wearables','questionnaires','messages','crm_squad','gemini_notes','whatsapp')),
  enabled boolean not null default false,
  note text not null default '',
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create unique index if not exists ai_source_switches_coach_uq on public.ai_source_switches (pro_id, source) where client_id is null;
create unique index if not exists ai_source_switches_client_uq on public.ai_source_switches (pro_id, client_id, source) where client_id is not null;
alter table public.ai_source_switches enable row level security;

-- 2) stato connessioni esterne per sorgente (OAuth/connector/API key lato server: qui solo stato + ref Vault)
create table if not exists public.ai_source_connections (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('crm_squad','gemini_notes','whatsapp')),
  auth_kind text not null default 'oauth' check (auth_kind in ('oauth','api_key','connector')),
  status text not null default 'not_connected' check (status in ('not_connected','connected','revoked','error')),
  secret_id uuid,
  scopes text[] not null default '{}',
  external_account text not null default '',
  connected_at timestamptz,
  last_sync_at timestamptz,
  last_error text not null default '',
  updated_at timestamptz not null default now(),
  unique (pro_id, source)
);
alter table public.ai_source_connections enable row level security;

-- 3) esecuzioni di triangolazione (una lettura ragionata per cliente)
create table if not exists public.ai_triangulation_runs (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  trigger_kind text not null default 'manual' check (trigger_kind in ('manual','scheduled','event')),
  sources_used text[] not null default '{}',
  provider text not null default '',
  model text not null default '',
  status text not null default 'completed' check (status in ('completed','partial','failed')),
  summary text not null default '',
  created_at timestamptz not null default now()
);
alter table public.ai_triangulation_runs enable row level security;

-- 4) registro modifiche AI al percorso: cosa / quando / sorgenti / prima-dopo / esito
create table if not exists public.ai_path_changes (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.ai_triangulation_runs(id) on delete set null,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  target_kind text not null check (target_kind in ('map_phase','map_week','plan_adjustment','training_adjustment','checkin','note')),
  target_ref text not null default '',
  before_state jsonb not null default '{}'::jsonb,
  after_state jsonb not null default '{}'::jsonb,
  rationale text not null default '',
  sources text[] not null default '{}',
  status text not null default 'proposed' check (status in ('proposed','applied','rejected','reverted')),
  client_visible boolean not null default false,
  applied_at timestamptz,
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.ai_path_changes enable row level security;

-- 5) audit delle letture (solo nomi dei campi/sorgenti e scopo: mai contenuti)
create table if not exists public.ai_audit_log (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.ai_triangulation_runs(id) on delete set null,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  source text not null,
  purpose text not null default '',
  fields text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.ai_audit_log enable row level security;

-- RLS: il coach vede/gestisce le proprie righe; il cliente vede solo le modifiche applicate
-- marcate visibili; l'owner vede tutto. Scritture applicative via service role / RPC (passo successivo).
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'ai_source_switches' and policyname = 'ai switches: coach') then
    create policy "ai switches: coach" on public.ai_source_switches for all to authenticated
      using (pro_id = auth.uid() or public.is_owner()) with check (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'ai_source_connections' and policyname = 'ai conn: coach legge') then
    create policy "ai conn: coach legge" on public.ai_source_connections for select to authenticated
      using (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'ai_triangulation_runs' and policyname = 'ai runs: coach') then
    create policy "ai runs: coach" on public.ai_triangulation_runs for select to authenticated
      using (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'ai_path_changes' and policyname = 'ai changes: coach') then
    create policy "ai changes: coach" on public.ai_path_changes for select to authenticated
      using (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'ai_path_changes' and policyname = 'ai changes: cliente visibili') then
    create policy "ai changes: cliente visibili" on public.ai_path_changes for select to authenticated
      using (client_id = auth.uid() and client_visible and status = 'applied'); end if;
  if not exists (select 1 from pg_policies where tablename = 'ai_audit_log' and policyname = 'ai audit: coach') then
    create policy "ai audit: coach" on public.ai_audit_log for select to authenticated
      using (pro_id = auth.uid() or public.is_owner()); end if;
end $$;

revoke all on public.ai_source_switches, public.ai_source_connections, public.ai_triangulation_runs, public.ai_path_changes, public.ai_audit_log from public, anon;
grant select, insert, update on public.ai_source_switches to authenticated;
grant select on public.ai_source_connections, public.ai_triangulation_runs, public.ai_path_changes, public.ai_audit_log to authenticated;
grant all on public.ai_source_switches, public.ai_source_connections, public.ai_triangulation_runs, public.ai_path_changes, public.ai_audit_log to service_role;

-- sorgente attiva? override cliente > default coach > spento
create or replace function public.ai_source_enabled(p_pro uuid, p_client uuid, p_source text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select enabled from public.ai_source_switches where pro_id = p_pro and client_id = p_client and source = p_source),
    (select enabled from public.ai_source_switches where pro_id = p_pro and client_id is null and source = p_source),
    false);
$$;
revoke execute on function public.ai_source_enabled(uuid, uuid, text) from public, anon;
grant execute on function public.ai_source_enabled(uuid, uuid, text) to authenticated, service_role;

-- 6) modelli di struttura fasi salvati dal coach (riusabili per altri clienti)
create table if not exists public.map_phase_templates (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  goal text not null default '',
  phases jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.map_phase_templates enable row level security;

-- 7) storico versioni della mappa (ripristino sempre possibile)
create table if not exists public.map_versions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  by_kind text not null default 'coach' check (by_kind in ('coach','ai','manual','auto')),
  reason text not null default '',
  sources text[] not null default '{}',
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists map_versions_client_idx on public.map_versions (client_id, created_at desc);
alter table public.map_versions enable row level security;

-- 8) registro trasparente generazioni/modifiche AI della mappa
create table if not exists public.map_ai_log (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('generazione','modifica','rifiutata','ripristino','auto')),
  summary text not null default '',
  sources text[] not null default '{}',
  provider text not null default '',
  model text not null default '',
  client_visible boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists map_ai_log_client_idx on public.map_ai_log (client_id, created_at desc);
alter table public.map_ai_log enable row level security;

-- 9) auto-update opt-in: riga coach (client_id null) + override per cliente; default spento
create table if not exists public.map_auto_update (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  cadence text not null default 'weekly' check (cadence in ('weekly','biweekly','monthly')),
  paused boolean not null default false,
  last_run_at timestamptz,
  updated_at timestamptz not null default now()
);
create unique index if not exists map_auto_update_coach_uq on public.map_auto_update (pro_id) where client_id is null;
create unique index if not exists map_auto_update_client_uq on public.map_auto_update (pro_id, client_id) where client_id is not null;
alter table public.map_auto_update enable row level security;

-- RLS: il coach gestisce le proprie righe; il cliente legge versioni/registro propri
do $$ begin
  if not exists (select 1 from pg_policies where tablename='map_phase_templates' and policyname='map tpl: coach') then
    create policy "map tpl: coach" on public.map_phase_templates for all to authenticated
      using (pro_id = auth.uid() or public.is_owner()) with check (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename='map_versions' and policyname='map ver: coach') then
    create policy "map ver: coach" on public.map_versions for all to authenticated
      using (pro_id = auth.uid() or public.is_owner()) with check (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename='map_versions' and policyname='map ver: cliente legge') then
    create policy "map ver: cliente legge" on public.map_versions for select to authenticated
      using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename='map_ai_log' and policyname='map log: coach') then
    create policy "map log: coach" on public.map_ai_log for all to authenticated
      using (pro_id = auth.uid() or public.is_owner()) with check (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename='map_ai_log' and policyname='map log: cliente visibili') then
    create policy "map log: cliente visibili" on public.map_ai_log for select to authenticated
      using (client_id = auth.uid() and client_visible); end if;
  if not exists (select 1 from pg_policies where tablename='map_auto_update' and policyname='map auto: coach') then
    create policy "map auto: coach" on public.map_auto_update for all to authenticated
      using (pro_id = auth.uid() or public.is_owner()) with check (pro_id = auth.uid() or public.is_owner()); end if;
end $$;

revoke all on public.map_phase_templates, public.map_versions, public.map_ai_log, public.map_auto_update from public, anon;
grant select, insert, update, delete on public.map_phase_templates to authenticated;
grant select, insert on public.map_versions, public.map_ai_log to authenticated;
grant select, insert, update on public.map_auto_update to authenticated;
grant all on public.map_phase_templates, public.map_versions, public.map_ai_log, public.map_auto_update to service_role;

-- coppie coach/cliente con auto-update attivo e cadenza scaduta (per il futuro passo server schedulato)
create or replace function public.map_auto_due() returns table (pro_id uuid, client_id uuid, cadence text)
language sql stable security definer set search_path = public as $$
  select c.pro_id, c.client_id, c.cadence from (
    select p.id as client_id, p.pro_id,
      coalesce(cl.cadence, co.cadence, 'weekly') as cadence,
      coalesce(cl.enabled, co.enabled, false) as enabled,
      coalesce(cl.paused, co.paused, false) as paused,
      coalesce(cl.last_run_at, co.last_run_at) as last_run_at
    from public.profiles p
    left join public.map_auto_update co on co.pro_id = p.pro_id and co.client_id is null
    left join public.map_auto_update cl on cl.pro_id = p.pro_id and cl.client_id = p.id
    where p.role = 'client' and p.pro_id is not null
  ) c
  where c.enabled and not c.paused
    and (c.last_run_at is null or c.last_run_at < now() - case c.cadence when 'monthly' then interval '30 days' when 'biweekly' then interval '14 days' else interval '7 days' end);
$$;
revoke execute on function public.map_auto_due() from public, anon, authenticated;
grant execute on function public.map_auto_due() to service_role;

notify pgrst, 'reload schema';

-- verifiche (sola lettura, da eseguire dopo):
-- select count(*) from public.map_versions; select count(*) from public.map_auto_update;
-- select * from public.map_auto_due();
