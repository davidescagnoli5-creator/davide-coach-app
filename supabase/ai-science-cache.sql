-- Cache letteratura scientifica Meridian (solo articoli pubblici, nessun dato cliente).
create table if not exists public.ai_science_cache (
  cache_key text primary key,
  retrieved_at timestamptz not null default now(),
  papers jsonb not null default '[]'::jsonb
);
alter table public.ai_science_cache enable row level security;
-- Nessuna policy pubblica: legge/scrive solo service role Edge Function.
-- Refresh giornaliero: pianificare POST Edge ai {action:'science_refresh',user_id:'<owner-id>'}
-- con service role da Supabase Cron/pg_cron+pg_net, oppure scheduler esterno. Il retrieval
-- a richiesta resta attivo anche senza cron e usa sempre PubMed/Europe PMC aggiornati.
notify pgrst, 'reload schema';
