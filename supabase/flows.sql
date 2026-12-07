-- Step 18: automazioni costruibili dal coach (flussi a mappa). Nessun DROP, si può rilanciare.
-- flows: un flusso = innesco + passi (attese, messaggi, questionari, azioni, tipologia, condizioni sì/no).
-- flow_runs: un cliente dentro un flusso (dove si trova e quando riparte). Il motore è la Edge Function "flows",
-- chiamata da pg_cron ogni 10 minuti con una chiave segreta salvata in push_cfg (k = 'flows_key').

create table if not exists public.flows (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null default 'Nuovo flusso' check (char_length(name) between 1 and 120),
  active boolean not null default false,
  trigger jsonb not null default '{"type":"manual"}'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  activated_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists flows_pro_idx on public.flows (pro_id);

create table if not exists public.flow_runs (
  id bigint generated always as identity primary key,
  flow_id bigint not null references public.flows(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  ref text not null default '',
  pos jsonb not null default '[0]'::jsonb,
  wake_at timestamptz not null default now(),
  status text not null default 'running' check (status in ('running', 'done', 'stopped', 'failed')),
  log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (flow_id, client_id, ref)
);
create index if not exists flow_runs_wake_idx on public.flow_runs (status, wake_at);
create index if not exists flow_runs_flow_idx on public.flow_runs (flow_id);

alter table public.flows enable row level security;
alter table public.flow_runs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'flows' and policyname = 'flussi: coach') then
    create policy "flussi: coach" on public.flows for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'flow_runs' and policyname = 'flussi in corso: coach legge') then
    create policy "flussi in corso: coach legge" on public.flow_runs for select to authenticated using (pro_id = auth.uid()); end if;
  -- avvio manuale: il coach mette un suo cliente all'inizio di un suo flusso, o ferma un percorso
  if not exists (select 1 from pg_policies where tablename = 'flow_runs' and policyname = 'flussi in corso: coach avvia') then
    create policy "flussi in corso: coach avvia" on public.flow_runs for insert to authenticated
      with check (pro_id = auth.uid() and public.is_my_client(client_id) and exists (select 1 from public.flows f where f.id = flow_id and f.pro_id = auth.uid())); end if;
  if not exists (select 1 from pg_policies where tablename = 'flow_runs' and policyname = 'flussi in corso: coach ferma') then
    create policy "flussi in corso: coach ferma" on public.flow_runs for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
end $$;
grant select, insert, update, delete on public.flows to authenticated;
grant select, insert, update on public.flow_runs to authenticated;

-- chiave segreta per il motore (resta solo nel database, mai nel codice)
insert into public.push_cfg (k, v) values ('flows_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (k) do nothing;

create or replace function public.flows_tick() returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/flows',
    body := '{"action":"tick"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-flows-key', (select v from public.push_cfg where k = 'flows_key')),
    timeout_milliseconds := 55000);
end $$;
revoke execute on function public.flows_tick() from public, anon, authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'flows_tick') then
    perform cron.schedule('flows_tick', '*/10 * * * *', 'select public.flows_tick()');
  end if;
end $$;
