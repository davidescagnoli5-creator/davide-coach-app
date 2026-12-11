-- Progressi manuali del cliente (patch Z, 2026-12-11)
-- Solo aggiunte: nuova tabella progress_entries, nessuna modifica a tabelle esistenti.
-- Backup preventivo: tabella nuova, non c'è nulla da copiare. health_days viene solo
-- aggiornata per fusione dal client (chiavi manuali marcate in data._man, rimovibili).
-- Senza questo SQL l'app usa il salvataggio locale dichiarato + specchio health_days.

create table if not exists public.progress_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  day date not null,
  metrics jsonb not null default '{}'::jsonb,
  note text not null default '',
  source text not null default 'manual' check (source in ('manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists progress_entries_client_day_source_key
  on public.progress_entries (client_id, day, source);

create index if not exists progress_entries_pro_day_idx
  on public.progress_entries (pro_id, day desc);

alter table public.progress_entries enable row level security;

-- Il cliente gestisce solo le proprie voci.
drop policy if exists progress_entries_client_all on public.progress_entries;
create policy progress_entries_client_all on public.progress_entries
  for all
  using (client_id = auth.uid())
  with check (client_id = auth.uid());

-- Il professionista legge le voci dei propri clienti (pro_id valorizzato dal client,
-- stesso pattern di progress_photos). Nessuna scrittura lato coach.
drop policy if exists progress_entries_pro_select on public.progress_entries;
create policy progress_entries_pro_select on public.progress_entries
  for select
  using (pro_id = auth.uid());
