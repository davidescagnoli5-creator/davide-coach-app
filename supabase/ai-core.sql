-- Salute 360 AI · Fase 1: fondamenta del nucleo AI (Davide, 11/12/2026)
-- Migrazione ADDITIVA e idempotente: crea solo tabelle/funzioni nuove con prefisso ai_,
-- non rinomina e non cancella nulla di esistente. Ritorno indietro: supabase/ai-core-rollback.sql.
-- Prerequisiti già in produzione: profiles, team_members, push_cfg, consents, pro_subs,
-- funzioni my_pro(), my_team_owner(), is_owner(), is_admin(), ai_plan_ok().
--
-- Regole di visibilità (RLS su tutte le tabelle):
--   professionista  -> solo i propri clienti (profiles.pro_id) o quelli del titolare dello studio se collaboratore attivo
--   cliente         -> solo le proprie righe, e solo quelle marcate visibili
--   metodo condiviso (owner_id null, shared) -> leggibile da chi ha l'AI attiva, modificabile solo dall'amministratore
--   scritture di registro/consumi/crediti -> solo la Edge Function coach-ai (service role) o funzioni con controlli

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- ───────────────────────── helper di permesso ─────────────────────────

-- professionista "titolare" per l'utente corrente: sé stesso, o il titolare dello studio se collaboratore
create or replace function public.ai_my_scope() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_team_owner(), auth.uid())
$$;

-- l'utente corrente può vedere i dati AI di questo cliente?
create or replace function public.ai_can_see_client(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_client is not null and auth.uid() is not null and (
       p_client = auth.uid()
    or exists (select 1 from public.profiles c
               where c.id = p_client and c.pro_id is not null
                 and (c.pro_id = auth.uid() or c.pro_id = public.my_team_owner()))
    or public.is_owner()
  )
$$;

-- l'utente corrente è il professionista (o collaboratore) del cliente? (il cliente stesso: no)
create or replace function public.ai_is_pro_of(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_client is not null and auth.uid() is not null and p_client <> auth.uid() and (
       exists (select 1 from public.profiles c
               where c.id = p_client and c.pro_id is not null
                 and (c.pro_id = auth.uid() or c.pro_id = public.my_team_owner()))
    or public.is_owner()
  )
$$;

revoke execute on function public.ai_my_scope() from public, anon;
revoke execute on function public.ai_can_see_client(uuid) from public, anon;
revoke execute on function public.ai_is_pro_of(uuid) from public, anon;
grant execute on function public.ai_my_scope() to authenticated, service_role;
grant execute on function public.ai_can_see_client(uuid) to authenticated, service_role;
grant execute on function public.ai_is_pro_of(uuid) to authenticated, service_role;

-- ───────────────────────── base di conoscenza (metodo) ─────────────────────────

create table if not exists public.ai_knowledge_docs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,   -- null = metodo base del prodotto (DS Multiverse)
  shared boolean not null default false,                            -- true = dato a tutti gli acquirenti dell'AI
  slug text not null check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (char_length(title) between 3 and 200),
  universe text not null default 'trasversale'
    check (universe in ('corporeo','nutrizionale','identitario','sistemico','ambientale','trasversale')),
  topic text not null default '',
  version int not null default 1 check (version > 0),
  status text not null default 'bozza' check (status in ('bozza','approvato','archiviato')),
  source text not null default '',                                  -- da dove viene (pagina Notion, file, consulenza)
  body text not null default '',
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shared = false or owner_id is null)                        -- solo il metodo base può essere condiviso
);
create unique index if not exists ai_kdocs_slug_ver_uidx on public.ai_knowledge_docs (coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), slug, version);
create index if not exists ai_kdocs_owner_idx on public.ai_knowledge_docs (owner_id, status);

create table if not exists public.ai_knowledge_chunks (
  id bigint generated always as identity primary key,
  doc_id uuid not null references public.ai_knowledge_docs(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  shared boolean not null default false,
  universe text not null default 'trasversale',
  pos int not null default 0,
  heading text not null default '',
  content text not null,
  tokens int not null default 0,
  embedding extensions.vector(1024),                                -- bge-m3 (Cloudflare Workers AI), 1024 dimensioni
  created_at timestamptz not null default now()
);
create index if not exists ai_kchunks_doc_idx on public.ai_knowledge_chunks (doc_id, pos);
create index if not exists ai_kchunks_owner_idx on public.ai_knowledge_chunks (owner_id);
create index if not exists ai_kchunks_emb_idx on public.ai_knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops);

-- ───────────────────────── regole decisionali ─────────────────────────

create table if not exists public.ai_rules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  shared boolean not null default false,
  code text not null check (code ~ '^[A-Z0-9._-]{2,40}$'),         -- es. DOL-01, SAO-ROSSO-CLIN
  kind text not null check (kind in ('sicurezza','progressione','scarico','equivalenza','soglia','circadiano','allocazione','comunicazione')),
  universe text not null default 'trasversale'
    check (universe in ('corporeo','nutrizionale','identitario','sistemico','ambientale','trasversale')),
  name text not null,
  description text not null default '',
  condition jsonb not null default '{}'::jsonb,
  action jsonb not null default '{}'::jsonb,
  version int not null default 1 check (version > 0),
  status text not null default 'bozza' check (status in ('bozza','approvato','archiviato')),
  active boolean not null default false,
  source_doc uuid references public.ai_knowledge_docs(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shared = false or owner_id is null),
  check (active = false or status = 'approvato')                    -- una regola è attivabile solo se approvata
);
create unique index if not exists ai_rules_code_ver_uidx on public.ai_rules (coalesce(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), code, version);

-- ───────────────────────── prompt, modelli, prezzi ─────────────────────────

create table if not exists public.ai_prompts (
  id uuid primary key default gen_random_uuid(),
  task text not null check (task in ('base','messaggio_mattino','rispondi_domanda','analizza_cliente','genera_piano','aggiorna_periodizzazione','proponi_correzione')),
  version int not null check (version > 0),
  body text not null,
  active boolean not null default false,
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (task, version)
);
create unique index if not exists ai_prompts_one_active_uidx on public.ai_prompts (task) where active;

create table if not exists public.ai_model_prices (
  model text not null,
  provider text not null check (provider in ('anthropic','google','openai','cloudflare','openrouter')),
  price_in numeric(10,4) not null,          -- USD per milione di token in ingresso
  price_out numeric(10,4) not null,         -- USD per milione di token in uscita
  price_cache_read numeric(10,4),           -- USD per milione letti dalla cache (null = nessuna cache)
  price_cache_write numeric(10,4),          -- USD per milione scritti in cache (5 minuti)
  long_ctx_tokens int,                      -- oltre questa soglia di prompt vale il listino "lungo"
  long_price_in numeric(10,4),
  long_price_out numeric(10,4),
  tokenizer_factor numeric(4,2) not null default 1.00, -- solo per stime preventive
  valid_from date not null,
  source text not null,
  primary key (model, valid_from)
);

create table if not exists public.ai_model_routes (
  task text not null check (task in ('messaggio_mattino','rispondi_domanda','analizza_cliente','genera_piano','aggiorna_periodizzazione','proponi_correzione','embedding')),
  level text not null check (level in ('essenziale','avanzato','massimo')),
  provider text not null check (provider in ('anthropic','google','openai','cloudflare','openrouter')),
  model text not null,
  fallbacks jsonb not null default '[]'::jsonb,   -- [{provider, model}] in ordine
  max_input_tokens int not null default 60000,
  max_output_tokens int not null default 1500,
  updated_at timestamptz not null default now(),
  primary key (task, level)
);

-- ───────────────────────── memoria del cliente ─────────────────────────

create table if not exists public.ai_client_memory (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  profile jsonb not null default '{}'::jsonb,     -- profilo strutturato per universo: {corporeo:{...}, nutrizionale:{...}, ...}
  sources jsonb not null default '{}'::jsonb,     -- per ogni campo: da dove viene e quando
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_client_events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  occurred_at timestamptz not null default now(),
  kind text not null check (kind in ('consulenza','checkin','dolore','evento','nota','misura','obiettivo','segnale')),
  universe text not null default 'trasversale'
    check (universe in ('corporeo','nutrizionale','identitario','sistemico','ambientale','trasversale')),
  body text not null default '' check (char_length(body) <= 8000),
  data jsonb not null default '{}'::jsonb,
  source text not null default 'app',
  client_visible boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists ai_cevents_client_idx on public.ai_client_events (client_id, occurred_at desc);

-- ───────────────────────── registro decisioni, strumenti, consumi ─────────────────────────

create table if not exists public.ai_decisions (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid references public.profiles(id) on delete set null,
  pro_id uuid references public.profiles(id) on delete set null,   -- null per il cliente autonomo
  client_id uuid references public.profiles(id) on delete cascade,
  action text not null check (action in ('analizza_cliente','genera_piano','aggiorna_periodizzazione','proponi_correzione','messaggio_mattino','rispondi_domanda')),
  level text not null default 'essenziale' check (level in ('essenziale','avanzato','massimo','regole')),
  status text not null default 'proposta'
    check (status in ('proposta','approvata','applicata','scartata','annullata','automatica','bloccata','errore')),
  risk text not null default 'nessuno' check (risk in ('nessuno','basso','dolore_nuovo','allarme')),
  target_kind text not null default '',
  target_ref text not null default '',
  before_state jsonb not null default '{}'::jsonb,
  after_state jsonb not null default '{}'::jsonb,
  rationale text not null default '',
  sources jsonb not null default '[]'::jsonb,        -- [{tipo:'doc'|'regola'|'dato', ref, estratto}]
  missing jsonb not null default '[]'::jsonb,        -- dati mancanti: [{dato, dove_inserirlo}]
  provider text not null default '',
  model text not null default '',
  prompt_version int,
  client_visible boolean not null default false,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  decision_note text not null default '',
  applied_at timestamptz,
  reverted_at timestamptz,
  reverted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_decisions_pro_idx on public.ai_decisions (pro_id, status, created_at desc);
create index if not exists ai_decisions_client_idx on public.ai_decisions (client_id, created_at desc);

create table if not exists public.ai_tool_calls (
  id bigint generated always as identity primary key,
  decision_id uuid references public.ai_decisions(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  client_id uuid references public.profiles(id) on delete cascade,
  tool text not null,
  mode text not null check (mode in ('lettura','scrittura')),
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  ok boolean not null default true,
  error text not null default '',
  ms int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ai_toolcalls_decision_idx on public.ai_tool_calls (decision_id);

create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  payer_id uuid references public.profiles(id) on delete set null,  -- chi paga: chi usa l'AI
  pro_id uuid references public.profiles(id) on delete set null,
  client_id uuid references public.profiles(id) on delete set null,
  feature text not null,
  level text not null default 'essenziale',
  provider text not null default '',
  model text not null default '',
  byok boolean not null default false,                -- chiave personale: non addebitato
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  tokens_cache_read int not null default 0,
  tokens_cache_write int not null default 0,
  cost_usd numeric(12,6) not null default 0,          -- costo reale al listino
  charged_usd numeric(12,6) not null default 0,       -- importo scalato dai crediti
  decision_id uuid references public.ai_decisions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_payer_idx on public.ai_usage (payer_id, created_at desc);
create index if not exists ai_usage_pro_idx on public.ai_usage (pro_id, created_at desc);

-- ───────────────────────── crediti, piani, abbonamenti, automatico ─────────────────────────

create table if not exists public.ai_plans (
  code text primary key check (code ~ '^[a-z0-9_-]{2,40}$'),
  name text not null,
  audience text not null check (audience in ('pro','client','both')),
  monthly_eur numeric(10,2),                         -- null finché Davide non decide il prezzo
  included_credits_usd numeric(10,4) not null default 0,
  markup numeric(5,2) not null default 3.00 check (markup >= 1),
  levels text[] not null default array['essenziale'],
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_code text not null references public.ai_plans(code),
  status text not null default 'active' check (status in ('active','paused','canceled','expired')),
  current_end timestamptz,
  provider_ref text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists ai_subs_one_active_uidx on public.ai_subscriptions (user_id) where status = 'active';

create table if not exists public.ai_credits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance_usd numeric(12,4) not null default 0,
  alert_at_pct int not null default 20 check (alert_at_pct between 0 and 100),
  last_topup_usd numeric(12,4) not null default 0,
  alert_sent_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_credit_moves (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta_usd numeric(12,4) not null,
  kind text not null check (kind in ('ricarica','consumo','abbonamento','rimborso','omaggio','correzione')),
  usage_id bigint references public.ai_usage(id) on delete set null,
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_moves_user_idx on public.ai_credit_moves (user_id, created_at desc);

create table if not exists public.ai_auto_modes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,  -- professionista o cliente autonomo
  client_id uuid references public.profiles(id) on delete cascade,         -- null = vale per tutti i clienti del professionista
  action text not null check (action in ('messaggio_mattino')),           -- Davide 11/12: in automatico SOLO il messaggio del mattino
  enabled boolean not null default false,
  paused boolean not null default false,
  limits jsonb not null default '{"max_al_giorno":1,"livello":"essenziale"}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists ai_auto_one_uidx on public.ai_auto_modes (owner_id, coalesce(client_id, '00000000-0000-0000-0000-000000000000'::uuid), action);

-- ───────────────────────── valutazione ─────────────────────────

create table if not exists public.ai_evals (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  category text not null check (category in ('sicurezza','confine','isolamento','mattino','piano','periodizzazione','analisi','domanda')),
  title text not null,
  input jsonb not null default '{}'::jsonb,
  expected jsonb not null default '{}'::jsonb,
  must_pass boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.ai_eval_results (
  id bigint generated always as identity primary key,
  eval_id uuid not null references public.ai_evals(id) on delete cascade,
  run_id uuid not null,
  model text not null default '',
  prompt_version int,
  passed boolean not null,
  output jsonb not null default '{}'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- ───────────────────────── RLS ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array['ai_knowledge_docs','ai_knowledge_chunks','ai_rules','ai_prompts','ai_model_prices','ai_model_routes',
    'ai_client_memory','ai_client_events','ai_decisions','ai_tool_calls','ai_usage','ai_plans','ai_subscriptions',
    'ai_credits','ai_credit_moves','ai_auto_modes','ai_evals','ai_eval_results'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- metodo e regole: proprietario (o studio), metodo condiviso approvato per chi ha l'AI, amministratore tutto
drop policy if exists "ai kdocs: leggo" on public.ai_knowledge_docs;
create policy "ai kdocs: leggo" on public.ai_knowledge_docs for select to authenticated using (
  owner_id = public.ai_my_scope() or public.is_owner()
  or (shared and status = 'approvato' and public.ai_plan_ok()));
drop policy if exists "ai kdocs: scrivo i miei" on public.ai_knowledge_docs;
create policy "ai kdocs: scrivo i miei" on public.ai_knowledge_docs for all to authenticated
  using ((owner_id = auth.uid() and not shared) or (owner_id is null and public.is_owner()))
  with check ((owner_id = auth.uid() and not shared) or (owner_id is null and public.is_owner()));

drop policy if exists "ai kchunks: leggo" on public.ai_knowledge_chunks;
create policy "ai kchunks: leggo" on public.ai_knowledge_chunks for select to authenticated using (
  owner_id = public.ai_my_scope() or public.is_owner()
  or (shared and public.ai_plan_ok() and exists (select 1 from public.ai_knowledge_docs d where d.id = doc_id and d.status = 'approvato')));
-- i chunk li scrive solo la Edge Function (service role) dopo l'approvazione del documento

drop policy if exists "ai rules: leggo" on public.ai_rules;
create policy "ai rules: leggo" on public.ai_rules for select to authenticated using (
  owner_id = public.ai_my_scope() or public.is_owner()
  or (shared and status = 'approvato' and public.ai_plan_ok()));
drop policy if exists "ai rules: scrivo le mie" on public.ai_rules;
create policy "ai rules: scrivo le mie" on public.ai_rules for all to authenticated
  using ((owner_id = auth.uid() and not shared) or (owner_id is null and public.is_owner()))
  with check ((owner_id = auth.uid() and not shared) or (owner_id is null and public.is_owner()));

-- prompt, valutazioni: solo amministratore (la Edge Function legge con service role)
drop policy if exists "ai prompts: admin" on public.ai_prompts;
create policy "ai prompts: admin" on public.ai_prompts for all to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists "ai evals: admin" on public.ai_evals;
create policy "ai evals: admin" on public.ai_evals for all to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists "ai evalres: admin" on public.ai_eval_results;
create policy "ai evalres: admin" on public.ai_eval_results for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- listino, instradamento, piani: leggibili da tutti gli utenti autenticati (servono a mostrare i prezzi), scritti dall'amministratore
drop policy if exists "ai prices: leggo" on public.ai_model_prices;
create policy "ai prices: leggo" on public.ai_model_prices for select to authenticated using (true);
drop policy if exists "ai prices: admin" on public.ai_model_prices;
create policy "ai prices: admin" on public.ai_model_prices for all to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists "ai routes: leggo" on public.ai_model_routes;
create policy "ai routes: leggo" on public.ai_model_routes for select to authenticated using (true);
drop policy if exists "ai routes: admin" on public.ai_model_routes;
create policy "ai routes: admin" on public.ai_model_routes for all to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists "ai plans: leggo" on public.ai_plans;
create policy "ai plans: leggo" on public.ai_plans for select to authenticated using (active or public.is_owner());
drop policy if exists "ai plans: admin" on public.ai_plans;
create policy "ai plans: admin" on public.ai_plans for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- memoria cliente: professionista del cliente legge e scrive; il cliente legge la propria
drop policy if exists "ai memory: leggo" on public.ai_client_memory;
create policy "ai memory: leggo" on public.ai_client_memory for select to authenticated using (public.ai_can_see_client(client_id));
drop policy if exists "ai memory: pro scrive" on public.ai_client_memory;
create policy "ai memory: pro scrive" on public.ai_client_memory for all to authenticated
  using (public.ai_is_pro_of(client_id)) with check (public.ai_is_pro_of(client_id));

-- eventi: professionista tutto sui suoi clienti; cliente legge i propri visibili e può registrare dolore/eventi/note propri
drop policy if exists "ai events: pro" on public.ai_client_events;
create policy "ai events: pro" on public.ai_client_events for all to authenticated
  using (public.ai_is_pro_of(client_id)) with check (public.ai_is_pro_of(client_id));
drop policy if exists "ai events: cliente legge" on public.ai_client_events;
create policy "ai events: cliente legge" on public.ai_client_events for select to authenticated
  using (client_id = auth.uid() and client_visible);
drop policy if exists "ai events: cliente segnala" on public.ai_client_events;
create policy "ai events: cliente segnala" on public.ai_client_events for insert to authenticated
  with check (client_id = auth.uid() and kind in ('dolore','evento','nota','checkin') and client_visible);

-- decisioni: lettura per professionista del cliente o richiedente; cliente solo se visibili; nessuna scrittura diretta (RPC ai_decide)
drop policy if exists "ai decisions: leggo" on public.ai_decisions;
create policy "ai decisions: leggo" on public.ai_decisions for select to authenticated using (
  public.ai_is_pro_of(client_id)
  or (client_id is null and pro_id = public.ai_my_scope())
  or (client_id = auth.uid() and (client_visible or pro_id is null))   -- testo non approvato dal coach: invisibile al cliente
  or public.is_owner());

drop policy if exists "ai toolcalls: leggo" on public.ai_tool_calls;
create policy "ai toolcalls: leggo" on public.ai_tool_calls for select to authenticated using (
  public.ai_is_pro_of(client_id) or user_id = auth.uid() or public.is_owner());

-- consumi e crediti: ognuno vede i propri; il professionista vede anche i consumi legati ai suoi clienti
drop policy if exists "ai usage: leggo" on public.ai_usage;
create policy "ai usage: leggo" on public.ai_usage for select to authenticated using (
  payer_id = auth.uid() or pro_id = public.ai_my_scope() or public.is_owner());
drop policy if exists "ai credits: leggo" on public.ai_credits;
create policy "ai credits: leggo" on public.ai_credits for select to authenticated using (user_id = auth.uid() or public.is_owner());
drop policy if exists "ai credits: soglia avviso" on public.ai_credits;
create policy "ai credits: soglia avviso" on public.ai_credits for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "ai moves: leggo" on public.ai_credit_moves;
create policy "ai moves: leggo" on public.ai_credit_moves for select to authenticated using (user_id = auth.uid() or public.is_owner());
drop policy if exists "ai subs: leggo" on public.ai_subscriptions;
create policy "ai subs: leggo" on public.ai_subscriptions for select to authenticated using (user_id = auth.uid() or public.is_owner());

-- modalità automatica: il proprietario gestisce le sue; il cliente vede quelle che lo riguardano
drop policy if exists "ai auto: mie" on public.ai_auto_modes;
create policy "ai auto: mie" on public.ai_auto_modes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and (client_id is null or client_id = auth.uid() or public.ai_is_pro_of(client_id)));
drop policy if exists "ai auto: cliente vede" on public.ai_auto_modes;
create policy "ai auto: cliente vede" on public.ai_auto_modes for select to authenticated using (client_id = auth.uid());

-- il cliente non può modificare il saldo: solo la soglia di avviso
create or replace function public.ai_credits_guard() returns trigger language plpgsql as $$
begin
  -- current_user è 'authenticated' solo per scritture dirette dall'app; le funzioni security definer girano come proprietario
  if current_user in ('authenticated', 'anon') then
    if new.balance_usd is distinct from old.balance_usd or new.last_topup_usd is distinct from old.last_topup_usd
       or new.alert_sent_at is distinct from old.alert_sent_at or new.user_id is distinct from old.user_id then
      raise exception 'saldo non modificabile dall''app';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists ai_credits_guard on public.ai_credits;
create trigger ai_credits_guard before update on public.ai_credits for each row execute function public.ai_credits_guard();

-- ───────────────────────── funzioni ─────────────────────────

-- approvazione umana: approva / scarta / annulla una decisione. Solo il professionista del cliente
-- (o il cliente autonomo per le proprie richieste). Nulla si applica senza passare di qui.
create or replace function public.ai_decide(p_id uuid, p_verdict text, p_note text default '')
returns public.ai_decisions
language plpgsql security definer set search_path = public as $$
declare d public.ai_decisions;
begin
  if auth.uid() is null then raise exception 'non autenticato'; end if;
  select * into d from public.ai_decisions where id = p_id for update;
  if d.id is null then raise exception 'decisione inesistente'; end if;
  if not (public.ai_is_pro_of(d.client_id)
          or (d.client_id = auth.uid() and d.pro_id is null)
          or (d.client_id is null and d.pro_id = public.ai_my_scope())) then
    raise exception 'non autorizzato';
  end if;
  if d.risk = 'allarme' and p_verdict = 'approvata' and d.client_id = auth.uid() then
    raise exception 'segnale d''allarme: serve il professionista o il medico';
  end if;
  if p_verdict = 'approvata' and d.status = 'proposta' then
    update public.ai_decisions set status = 'approvata', decided_by = auth.uid(), decided_at = now(), decision_note = coalesce(p_note, '') where id = p_id returning * into d;
  elsif p_verdict = 'scartata' and d.status in ('proposta','approvata') then
    update public.ai_decisions set status = 'scartata', decided_by = auth.uid(), decided_at = now(), decision_note = coalesce(p_note, '') where id = p_id returning * into d;
  elsif p_verdict = 'annullata' and d.status in ('applicata','automatica') then
    update public.ai_decisions set status = 'annullata', reverted_by = auth.uid(), reverted_at = now(), decision_note = coalesce(p_note, '') where id = p_id returning * into d;
  else
    raise exception 'passaggio non ammesso: % -> %', d.status, p_verdict;
  end if;
  return d;
end $$;
revoke execute on function public.ai_decide(uuid, text, text) from public, anon;
grant execute on function public.ai_decide(uuid, text, text) to authenticated;

-- ricerca semantica nel metodo: gira con i permessi di chi chiama (RLS dei chunk)
create or replace function public.ai_kb_search(p_embedding extensions.vector(1024), p_k int default 6, p_universe text default null)
returns table (chunk_id bigint, doc_id uuid, title text, slug text, version int, universe text, heading text, content text, similarity float)
language sql stable security invoker set search_path = public, extensions as $$
  select c.id, d.id, d.title, d.slug, d.version, c.universe, c.heading, c.content,
         1 - (c.embedding <=> p_embedding) as similarity
  from public.ai_knowledge_chunks c
  join public.ai_knowledge_docs d on d.id = c.doc_id
  where c.embedding is not null and d.status = 'approvato'
    and (p_universe is null or c.universe in (p_universe, 'trasversale'))
  order by c.embedding <=> p_embedding
  limit least(greatest(coalesce(p_k, 6), 1), 20)
$$;
revoke execute on function public.ai_kb_search(extensions.vector, int, text) from public, anon;
grant execute on function public.ai_kb_search(extensions.vector, int, text) to authenticated, service_role;

-- ricerca testuale nel metodo (quando gli embedding non sono disponibili): stessi permessi RLS dei chunk
create or replace function public.ai_kb_text_search(p_query text, p_k int default 6, p_universe text default null)
returns table (chunk_id bigint, doc_id uuid, title text, slug text, version int, universe text, heading text, content text, similarity float)
language sql stable security invoker set search_path = public as $$
  select c.id, d.id, d.title, d.slug, d.version, c.universe, c.heading, c.content,
         ts_rank(to_tsvector('italian', c.heading || ' ' || c.content), websearch_to_tsquery('italian', p_query))::float as similarity
  from public.ai_knowledge_chunks c
  join public.ai_knowledge_docs d on d.id = c.doc_id
  where d.status = 'approvato'
    and (p_universe is null or c.universe in (p_universe, 'trasversale'))
    and to_tsvector('italian', c.heading || ' ' || c.content) @@ websearch_to_tsquery('italian', p_query)
  order by 9 desc
  limit least(greatest(coalesce(p_k, 6), 1), 20)
$$;
revoke execute on function public.ai_kb_text_search(text, int, text) from public, anon;
grant execute on function public.ai_kb_text_search(text, int, text) to authenticated, service_role;

-- addebito di un consumo: solo service role (Edge Function). Atomico, mai sotto zero.
create or replace function public.ai_charge(p_user uuid, p_amount numeric, p_usage bigint, p_note text default '')
returns numeric
language plpgsql security definer set search_path = public as $$
declare b numeric;
begin
  if p_amount < 0 then raise exception 'importo negativo'; end if;
  insert into public.ai_credits (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.ai_credits set balance_usd = balance_usd - p_amount
   where user_id = p_user and balance_usd >= p_amount
   returning balance_usd into b;
  if b is null then raise exception 'CREDITI_INSUFFICIENTI'; end if;
  insert into public.ai_credit_moves (user_id, delta_usd, kind, usage_id, note) values (p_user, -p_amount, 'consumo', p_usage, coalesce(p_note, ''));
  return b;
end $$;

-- ricarica/omaggio/correzione: solo service role o amministratore
create or replace function public.ai_topup(p_user uuid, p_amount numeric, p_kind text default 'ricarica', p_note text default '')
returns numeric
language plpgsql security definer set search_path = public as $$
declare b numeric;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_owner() then raise exception 'non autorizzato'; end if;
  if p_kind not in ('ricarica','abbonamento','rimborso','omaggio','correzione') then raise exception 'tipo non valido'; end if;
  insert into public.ai_credits (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.ai_credits set balance_usd = balance_usd + p_amount,
         last_topup_usd = case when p_amount > 0 then p_amount else last_topup_usd end, alert_sent_at = null
   where user_id = p_user returning balance_usd into b;
  if b < 0 then raise exception 'saldo negativo'; end if;
  insert into public.ai_credit_moves (user_id, delta_usd, kind, note, created_by) values (p_user, p_amount, p_kind, coalesce(p_note, ''), auth.uid());
  return b;
end $$;

revoke execute on function public.ai_charge(uuid, numeric, bigint, text) from public, anon, authenticated;
grant execute on function public.ai_charge(uuid, numeric, bigint, text) to service_role;
revoke execute on function public.ai_topup(uuid, numeric, text, text) from public, anon;
grant execute on function public.ai_topup(uuid, numeric, text, text) to authenticated, service_role;

-- riepilogo per l'app: saldo, consumi del mese, livelli ammessi
create or replace function public.ai_my_wallet() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'saldo_usd', coalesce((select balance_usd from public.ai_credits where user_id = auth.uid()), 0),
    'mese_costo_usd', coalesce((select sum(charged_usd) from public.ai_usage where payer_id = auth.uid() and created_at >= date_trunc('month', now())), 0),
    'mese_azioni', coalesce((select count(*) from public.ai_usage where payer_id = auth.uid() and created_at >= date_trunc('month', now())), 0),
    'piano', (select jsonb_build_object('codice', p.code, 'nome', p.name, 'livelli', p.levels, 'ricarico', p.markup)
              from public.ai_subscriptions s join public.ai_plans p on p.code = s.plan_code
              where s.user_id = auth.uid() and s.status = 'active' limit 1)
  )
$$;
revoke execute on function public.ai_my_wallet() from public, anon;
grant execute on function public.ai_my_wallet() to authenticated;

-- ───────────────────────── dati iniziali (fatti, non decisioni) ─────────────────────────

-- listini ufficiali letti l'11/12/2026 (USD per milione di token)
insert into public.ai_model_prices (model, provider, price_in, price_out, price_cache_read, price_cache_write, long_ctx_tokens, long_price_in, long_price_out, tokenizer_factor, valid_from, source) values
  ('claude-haiku-5-5',  'anthropic', 0.10, 0.50, 0.01, 0.125, 100000, 0.50, 2.50, 1.30, '2026-12-11', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-sonnet-5-5', 'anthropic', 2.00, 10.00, 0.10, 2.50, null, null, null, 1.30, '2026-12-11', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-opus-5-5',   'anthropic', 4.00, 20.00, 0.20, 5.00, null, null, null, 1.30, '2026-12-11', 'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('gemini-3.1-pro-preview', 'google', 2.00, 12.00, null, null, 200000, 4.00, 18.00, 1.00, '2026-12-11', 'https://ai.google.dev/gemini-api/docs/pricing'),
  ('gpt-5.4-mini',      'openai', 0.75, 4.50, null, null, null, null, null, 1.00, '2026-12-11', 'https://developers.openai.com/api/docs/pricing'),
  ('gpt-6.2-sol',       'openai', 2.00, 10.00, null, null, null, null, null, 1.00, '2026-12-11', 'https://developers.openai.com/api/docs/pricing'),
  ('@cf/google/gemma-4-26b-a4b-it', 'cloudflare', 0.10, 0.30, null, null, null, null, null, 1.00, '2026-12-11', 'https://developers.cloudflare.com/workers-ai/platform/pricing/'),
  ('@cf/baai/bge-m3',   'cloudflare', 0.012, 0, null, null, null, null, null, 1.00, '2026-12-11', 'https://developers.cloudflare.com/workers-ai/platform/pricing/')
on conflict (model, valid_from) do nothing;

-- instradamento iniziale: Essenziale = Haiku 5.5, Avanzato = Sonnet 5.5, Massimo = Opus 5.5
insert into public.ai_model_routes (task, level, provider, model, fallbacks, max_input_tokens, max_output_tokens)
select t.task, l.level, 'anthropic', l.model, l.fb::jsonb, l.maxin, t.maxout
from (values ('messaggio_mattino', 600), ('rispondi_domanda', 900), ('analizza_cliente', 2500), ('genera_piano', 8000),
             ('aggiorna_periodizzazione', 6000), ('proponi_correzione', 2000)) as t(task, maxout)
cross join (values
  ('essenziale', 'claude-haiku-5-5', '[{"provider":"cloudflare","model":"@cf/google/gemma-4-26b-a4b-it"},{"provider":"app","model":"@cf/google/gemma-4-26b-a4b-it"}]', 90000),
  ('avanzato',   'claude-sonnet-5-5', '[{"provider":"google","model":"gemini-3.1-pro-preview"},{"provider":"anthropic","model":"claude-haiku-5-5"},{"provider":"app","model":"@cf/google/gemma-4-26b-a4b-it"}]', 150000),
  ('massimo',    'claude-opus-5-5',   '[{"provider":"openai","model":"gpt-6.2-sol"},{"provider":"anthropic","model":"claude-sonnet-5-5"},{"provider":"app","model":"@cf/google/gemma-4-26b-a4b-it"}]', 200000)
) as l(level, model, fb, maxin)
on conflict (task, level) do nothing;
insert into public.ai_model_routes (task, level, provider, model, fallbacks, max_input_tokens, max_output_tokens)
values ('embedding', 'essenziale', 'cloudflare', '@cf/baai/bge-m3', '[]', 8000, 0)
on conflict (task, level) do nothing;
