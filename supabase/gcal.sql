-- Step 20: Agenda collegata a Google Calendar, nei due sensi. Nessun DROP, si può rilanciare.
-- App → Google: un trigger su appointments chiama la Edge Function "gcal" (pg_net) che crea, modifica o cancella l'evento.
-- Google → App: Google avvisa la funzione a ogni modifica (canale "watch"); la funzione legge le novità con il syncToken.
--   Gli appuntamenti nati nell'app vengono aggiornati; gli altri eventi diventano blocchi "occupato" (gcal_busy),
--   visibili solo al coach e usati per non far prenotare i clienti in quegli orari.
-- Ogni 10 minuti pg_cron rinnova i canali in scadenza e fa una sincronizzazione di sicurezza.
-- Le credenziali dell'app Google (client id e secret) stanno in push_cfg (solo service role) o nelle env della funzione.

create table if not exists public.gcal_links (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null default '',
  calendar_id text not null default 'primary',
  refresh_token text,
  access_token text,
  expires_at timestamptz,
  sync_token text,
  channel_id text,
  channel_res text,
  channel_token text,
  channel_exp timestamptz,
  last_sync timestamptz,
  error text not null default '',
  created_at timestamptz not null default now()
);
alter table public.gcal_links enable row level security; -- nessuna policy: solo la funzione (service role) legge i token

create table if not exists public.gcal_busy (
  pro_id uuid not null references public.profiles(id) on delete cascade,
  gid text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  summary text not null default '',
  all_day boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (pro_id, gid)
);
create index if not exists gcal_busy_idx on public.gcal_busy (pro_id, starts_at);
alter table public.gcal_busy enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'gcal_busy' and policyname = 'google: coach legge') then
    create policy "google: coach legge" on public.gcal_busy for select to authenticated using (pro_id = auth.uid()); end if;
end $$;
grant select on public.gcal_busy to authenticated;

alter table public.appointments add column if not exists gcal_id text;
alter table public.appointments add column if not exists gcal_etag text;

-- stato del collegamento per il coach (senza token)
create or replace function public.gcal_status() returns table (connected boolean, email text, last_sync timestamptz, error text)
language sql stable security definer set search_path = public as $$
  select true, l.email, l.last_sync, l.error from public.gcal_links l where l.pro_id = auth.uid();
$$;
revoke execute on function public.gcal_status() from public, anon;
grant execute on function public.gcal_status() to authenticated;

-- i clienti non prenotano negli orari occupati su Google
create or replace function public.busy_slots(p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as $$
  select a.starts_at, a.ends_at from public.appointments a
  where a.pro_id = public.my_pro() and a.status <> 'cancelled' and a.starts_at < p_to and a.ends_at > p_from
  union all
  select b.starts_at, b.ends_at from public.gcal_busy b
  where b.pro_id = public.my_pro() and b.starts_at < p_to and b.ends_at > p_from
$$;
revoke execute on function public.busy_slots(timestamptz, timestamptz) from public, anon;
grant execute on function public.busy_slots(timestamptz, timestamptz) to authenticated;

insert into public.push_cfg (k, v) values ('gcal_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (k) do nothing;

create or replace function public.gcal_call(body jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/gcal',
    body := body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gcal-key', (select v from public.push_cfg where k = 'gcal_key')),
    timeout_milliseconds := 20000);
end $$;
revoke execute on function public.gcal_call(jsonb) from public, anon, authenticated;

-- app → Google: solo per i coach collegati; un cambio arrivato da Google (gcal_etag nuovo) non rimbalza indietro
create or replace function public.gcal_appt_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare r public.appointments;
begin
  r := case when tg_op = 'DELETE' then old else new end;
  if not exists (select 1 from public.gcal_links l where l.pro_id = r.pro_id) then return null; end if;
  if tg_op = 'UPDATE' then
    if new.gcal_etag is distinct from old.gcal_etag then return null; end if;
    if (new.starts_at, new.ends_at, new.title, new.kind, new.place, new.note, new.status, new.client_id) is not distinct from
       (old.starts_at, old.ends_at, old.title, old.kind, old.place, old.note, old.status, old.client_id) then return null; end if;
  end if;
  perform public.gcal_call(jsonb_build_object('action', 'push', 'op', tg_op, 'id', r.id, 'pro_id', r.pro_id, 'gcal_id', r.gcal_id));
  return null;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'gcal_appt') then
    create trigger gcal_appt after insert or update or delete on public.appointments for each row execute function public.gcal_appt_trg(); end if;
end $$;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'gcal_tick') then
    perform cron.schedule('gcal_tick', '*/10 * * * *', $c$select public.gcal_call('{"action":"tick"}'::jsonb) where exists (select 1 from public.gcal_links)$c$);
  end if;
end $$;
