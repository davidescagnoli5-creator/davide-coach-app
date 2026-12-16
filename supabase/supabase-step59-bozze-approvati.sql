-- Step 59 (16/12): Bozze e Approvati per piani alimentari e di integrazione.
-- Solo aggiunte: una tabella nuova, nessun dato esistente toccato.
-- Una bozza è un piano preparato dall'AI o dal coach che il cliente NON vede finché il coach non lo invia.
create table if not exists public.plan_drafts (
  id bigint generated always as identity primary key,
  pro_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('meal','supp')),
  name text,
  plan jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','ok')), -- draft = da rivedere, ok = approvato
  made_by text not null default 'coach', -- coach | ai | claude
  sent_at timestamptz, -- quando è diventato il piano del cliente
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plan_drafts_pro on public.plan_drafts (pro_id, kind, status);
alter table public.plan_drafts enable row level security;
-- solo il coach che l'ha creata la vede e la modifica: il cliente non la legge mai
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'plan_drafts' and policyname = 'bozze: solo il coach') then
    create policy "bozze: solo il coach" on public.plan_drafts for all to authenticated
      using (pro_id = (select auth.uid()))
      with check (pro_id = (select auth.uid()) and (client_id is null or public.is_my_client(client_id)));
  end if;
end $$;
grant select, insert, update, delete on public.plan_drafts to authenticated;
select 'step59 ok' as esito, count(*) as bozze from public.plan_drafts;

-- Allenamento: le schede in bozza (archived = true e cycle.st = 'draft' o 'ok' non ancora inviate) non sono leggibili dal cliente,
-- nemmeno nello storico. Le schede inviate e quelle archiviate da sempre restano visibili come prima.
alter policy "schede: cliente legge" on public.workouts
  using (client_id = (select auth.uid()) and not (coalesce(archived, false) and coalesce(cycle->>'st', '') in ('draft', 'ok')));
alter policy "workouts_self_write" on public.workouts
  using (client_id = (select auth.uid()) and not (coalesce(archived, false) and coalesce(cycle->>'st', '') in ('draft', 'ok')));
