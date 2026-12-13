-- Step 43 (13/12): aggiornamento automatico della mappa strategica, vero lato server.
-- Cadenze: ogni giorno, giorni scelti, settimanale, ogni 2 settimane, mensile, solo su eventi; ora scelta (Roma).
-- Eventi: check-in compilato, nuovi progressi/misure, allenamenti fermi da 7 giorni, calo del recupero.
-- L'AI propone nel registro (il coach applica dall'anteprima) oppure applica da sola salvando la versione prima.
-- Gira sull'AI collegata del coach (suo account, suoi costi); per l'account owner solo AI gratuita.
-- Motore: pg_cron ogni 15 minuti -> map_auto_tick() -> pg_net -> Edge Function mapauto (un cliente per richiesta).
-- Nessun dato cancellato: si toglie solo il vecchio vincolo sulla cadenza per ammettere i valori nuovi.

-- 1) impostazioni in piu sulla riga coach (predefinita) e sulla riga cliente (override)
alter table public.map_auto_update drop constraint if exists map_auto_update_cadence_check;
alter table public.map_auto_update add constraint map_auto_update_cadence_check
  check (cadence in ('daily','custom','weekly','biweekly','monthly','events'));
alter table public.map_auto_update add column if not exists days smallint[] not null default '{1}';
alter table public.map_auto_update add column if not exists at_hour smallint not null default 7;
alter table public.map_auto_update add column if not exists events text[] not null default '{}';
alter table public.map_auto_update add column if not exists mode text not null default 'propose';
alter table public.map_auto_update add column if not exists rules text not null default '';
alter table public.map_auto_update add column if not exists model_pref text not null default '';
alter table public.map_auto_update add column if not exists max_month smallint not null default 31;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'map_auto_update_mode_check') then
    alter table public.map_auto_update add constraint map_auto_update_mode_check check (mode in ('propose','apply')); end if;
  if not exists (select 1 from pg_constraint where conname = 'map_auto_update_hour_check') then
    alter table public.map_auto_update add constraint map_auto_update_hour_check check (at_hour between 0 and 23); end if;
end $$;

-- 2) esecuzioni: una riga per ogni giro dell'AI (proposte comprese)
create table if not exists public.map_auto_runs (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  trigger text not null default 'schedule',
  status text not null default 'queued' check (status in ('queued','running','proposed','applied','nochange','skipped','failed','rejected','dismissed')),
  summary text not null default '',
  candidate jsonb,
  changes int not null default 0,
  sources text[] not null default '{}',
  provider text not null default '',
  model text not null default '',
  error text not null default '',
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  decided_at timestamptz
);
create index if not exists map_auto_runs_client_idx on public.map_auto_runs (client_id, created_at desc);
create index if not exists map_auto_runs_pro_idx on public.map_auto_runs (pro_id, status, created_at desc);
alter table public.map_auto_runs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'map_auto_runs' and policyname = 'map runs: coach legge') then
    create policy "map runs: coach legge" on public.map_auto_runs for select to authenticated using (pro_id = auth.uid() or public.is_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'map_auto_runs' and policyname = 'map runs: coach decide') then
    create policy "map runs: coach decide" on public.map_auto_runs for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
end $$;
revoke all on public.map_auto_runs from public, anon;
grant select, update on public.map_auto_runs to authenticated;
grant all on public.map_auto_runs to service_role;

-- 3) salvataggio impostazioni (la vecchia upsert dell'app non funzionava con gli indici parziali)
create or replace function public.map_auto_save(p_client uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r public.map_auto_update;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'pro') then raise exception 'solo professionista'; end if;
  if p_client is not null and not exists (select 1 from public.profiles where id = p_client and pro_id = me) then raise exception 'cliente non tuo'; end if;
  select * into r from public.map_auto_update where pro_id = me and client_id is not distinct from p_client;
  if r.id is null then
    insert into public.map_auto_update (pro_id, client_id) values (me, p_client) returning * into r;
  end if;
  update public.map_auto_update set
    enabled   = coalesce((p->>'enabled')::boolean, enabled),
    paused    = coalesce((p->>'paused')::boolean, paused),
    cadence   = coalesce(p->>'cadence', cadence),
    days      = coalesce((select array_agg(x::smallint) from jsonb_array_elements_text(p->'days') x where x ~ '^[1-7]$'), case when p ? 'days' then '{}'::smallint[] else days end),
    at_hour   = coalesce((p->>'at_hour')::smallint, at_hour),
    events    = coalesce((select array_agg(x) from jsonb_array_elements_text(p->'events') x where x in ('checkin','progress','workout_gap','recovery_drop')), case when p ? 'events' then '{}'::text[] else events end),
    mode      = coalesce(p->>'mode', mode),
    rules     = left(coalesce(p->>'rules', rules), 1500),
    model_pref= coalesce(p->>'model_pref', model_pref),
    max_month = greatest(1, least(62, coalesce((p->>'max_month')::smallint, max_month))),
    updated_at = now()
  where id = r.id returning * into r;
  return to_jsonb(r);
end $$;
revoke execute on function public.map_auto_save(uuid, jsonb) from public, anon;
grant execute on function public.map_auto_save(uuid, jsonb) to authenticated;

-- 4) impostazioni effettive per ogni cliente (cliente > coach) e coppie da far girare adesso
create or replace function public.map_auto_settings() returns table (
  pro_id uuid, client_id uuid, enabled boolean, paused boolean, cadence text, days smallint[], at_hour smallint,
  events text[], mode text, rules text, model_pref text, max_month smallint)
language sql stable security definer set search_path = public as $$
  select p.pro_id, p.id,
    coalesce(cl.enabled, co.enabled, false), coalesce(cl.paused, co.paused, false),
    coalesce(cl.cadence, co.cadence, 'weekly'), coalesce(cl.days, co.days, '{1}'), coalesce(cl.at_hour, co.at_hour, 7),
    coalesce(cl.events, co.events, '{}'), coalesce(cl.mode, co.mode, 'propose'), coalesce(cl.rules, co.rules, ''),
    coalesce(cl.model_pref, co.model_pref, ''), coalesce(cl.max_month, co.max_month, 31)
  from public.profiles p
  left join public.map_auto_update co on co.pro_id = p.pro_id and co.client_id is null
  left join public.map_auto_update cl on cl.pro_id = p.pro_id and cl.client_id = p.id
  where p.role = 'client' and p.pro_id is not null and (co.id is not null or cl.id is not null);
$$;
revoke execute on function public.map_auto_settings() from public, anon, authenticated;
grant execute on function public.map_auto_settings() to service_role;

drop function if exists public.map_auto_due();
create function public.map_auto_due() returns table (pro_id uuid, client_id uuid, trig text)
language plpgsql stable security definer set search_path = public as $$
declare
  s record; lr timestamptz; lrloc timestamp; nowloc timestamp := (now() at time zone 'Europe/Rome');
  dow int := extract(isodow from (now() at time zone 'Europe/Rome'))::int; t text; nmonth int;
begin
  for s in select * from public.map_auto_settings() x where x.enabled and not x.paused loop
    if not exists (select 1 from public.maps m where m.client_id = s.client_id and jsonb_array_length(coalesce(m.data->'phases','[]'::jsonb)) > 0) then continue; end if;
    select max(r.created_at) into lr from public.map_auto_runs r where r.client_id = s.client_id and r.pro_id = s.pro_id;
    -- mai due giri in corso, mai due giri nello stesso giorno, tetto mensile del coach
    if exists (select 1 from public.map_auto_runs r where r.client_id = s.client_id and r.status in ('queued','running') and r.created_at > now() - interval '30 minutes') then continue; end if;
    lrloc := lr at time zone 'Europe/Rome';
    if lr is not null and lrloc::date = nowloc::date then continue; end if;
    select count(*) into nmonth from public.map_auto_runs r where r.client_id = s.client_id and r.status not in ('skipped','failed') and r.created_at > date_trunc('month', now());
    if nmonth >= s.max_month then continue; end if;
    t := null;
    if extract(hour from nowloc) >= s.at_hour then
      if s.cadence = 'daily' then t := 'daily';
      elsif s.cadence = 'custom' and dow = any(s.days) then t := 'custom';
      elsif s.cadence = 'weekly' and dow = coalesce(s.days[1], 1) and (lr is null or lr < now() - interval '6 days') then t := 'weekly';
      elsif s.cadence = 'biweekly' and dow = coalesce(s.days[1], 1) and (lr is null or lr < now() - interval '13 days') then t := 'biweekly';
      elsif s.cadence = 'monthly' and (lr is null or lr < now() - interval '27 days') then t := 'monthly';
      end if;
    end if;
    -- eventi (valgono con qualsiasi cadenza): dal giro precedente, oppure ultimi 2 giorni se non ha mai girato
    if t is null and array_length(s.events, 1) > 0 then
      if 'checkin' = any(s.events) and exists (select 1 from public.form_assign f where f.client_id = s.client_id and f.kind in ('check','checkin') and f.done_at > coalesce(lr, now() - interval '2 days')) then t := 'event:checkin';
      elsif 'progress' = any(s.events) and exists (select 1 from public.progress_entries e where e.client_id = s.client_id and e.day > coalesce(lrloc::date, (nowloc - interval '2 days')::date)) then t := 'event:progress';
      elsif 'workout_gap' = any(s.events) and (lr is null or lr < now() - interval '7 days')
        and exists (select 1 from public.workout_logs w where w.client_id = s.client_id)
        and not exists (select 1 from public.workout_logs w where w.client_id = s.client_id and w.done_at > now() - interval '7 days') then t := 'event:workout_gap';
      elsif 'recovery_drop' = any(s.events) and (lr is null or lr < now() - interval '3 days') and (
        select avg(nullif((h.data->>'readiness')::numeric, 0)) filter (where h.day > (nowloc - interval '3 days')::date)
             < 0.85 * avg(nullif((h.data->>'readiness')::numeric, 0)) filter (where h.day <= (nowloc - interval '3 days')::date)
        from public.health_days h where h.client_id = s.client_id and h.day > (nowloc - interval '17 days')::date and (h.data->>'readiness') ~ '^[0-9.]+$') then t := 'event:recovery_drop';
      end if;
    end if;
    if t is not null then pro_id := s.pro_id; client_id := s.client_id; trig := t; return next; end if;
  end loop;
end $$;
revoke execute on function public.map_auto_due() from public, anon, authenticated;
grant execute on function public.map_auto_due() to service_role;

-- 5) chiamata al motore: una richiesta per cliente (in parallelo), al massimo 25 per giro
create or replace function public.map_auto_call(p_run uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/mapauto',
    body := jsonb_build_object('run_id', p_run),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-flows-key', (select v from public.push_cfg where k = 'flows_key')),
    timeout_milliseconds := 150000);
end $$;
revoke execute on function public.map_auto_call(uuid) from public, anon, authenticated;

create or replace function public.map_auto_tick() returns int language plpgsql security definer set search_path = public as $$
declare d record; rid uuid; n int := 0;
begin
  for d in select * from public.map_auto_due() limit 25 loop
    insert into public.map_auto_runs (pro_id, client_id, trigger) values (d.pro_id, d.client_id, d.trig) returning id into rid;
    perform public.map_auto_call(rid); n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.map_auto_tick() from public, anon, authenticated;

-- 6) "Prova ora" dal coach: un giro subito per un suo cliente (max 5 al giorno per cliente)
create or replace function public.map_auto_run_now(p_client uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rid uuid;
begin
  if me is null or not exists (select 1 from public.profiles where id = p_client and pro_id = me) then raise exception 'cliente non tuo'; end if;
  if not exists (select 1 from public.maps m where m.client_id = p_client and jsonb_array_length(coalesce(m.data->'phases','[]'::jsonb)) > 0) then raise exception 'Prima crea la mappa di questo cliente.'; end if;
  if (select count(*) from public.map_auto_runs where client_id = p_client and trigger = 'manual' and created_at > now() - interval '1 day') >= 5 then raise exception 'Hai già fatto 5 prove oggi per questo cliente: riprova domani.'; end if;
  insert into public.map_auto_runs (pro_id, client_id, trigger) values (me, p_client, 'manual') returning id into rid;
  perform public.map_auto_call(rid);
  return rid;
end $$;
revoke execute on function public.map_auto_run_now(uuid) from public, anon;
grant execute on function public.map_auto_run_now(uuid) to authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'map_auto_tick') then
    perform cron.schedule('map_auto_tick', '*/15 * * * *', 'select public.map_auto_tick()');
  end if;
end $$;

notify pgrst, 'reload schema';

-- verifica finale
select
  (select count(*) from information_schema.columns where table_name = 'map_auto_update' and column_name in ('days','at_hour','events','mode','rules','model_pref','max_month')) as colonne_nuove_7,
  (select count(*) from information_schema.tables where table_name = 'map_auto_runs') as tabella_esecuzioni_1,
  (select count(*) from cron.job where jobname = 'map_auto_tick') as cron_15min_1;
