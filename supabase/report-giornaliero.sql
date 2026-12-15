-- Step 54 (15/12): report quotidiano dell'AI per il coach, nella chat di Dave.
-- Ogni mattina (ora scelta, Roma) il server legge per ogni cliente wearable, allenamenti, check-in e calendario condiviso,
-- prepara il report con considerazioni e indicazioni per oggi e lo mette nella chat dell'assistente del coach (assist_chats).
-- Il coach risponde "sì" (o tocca "Applica") e le indicazioni arrivano ai clienti in Oggi con una notifica; oppure scrive cosa cambiare.
-- Gira sull'AI collegata del coach (suoi costi); per l'owner solo AI gratuita. Senza AI il report parte con le regole fisse.
-- Motore: pg_cron ogni 15 minuti -> day_report_tick() -> pg_net -> Edge Function dayreport (un coach per richiesta).
-- Solo aggiunte: tabelle e funzioni nuove, nessun DROP, nessun dato esistente toccato.

-- 1) impostazioni del coach (una riga per coach)
create table if not exists public.day_report_cfg (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default true,
  at_hour smallint not null default 7 check (at_hour between 4 and 12),
  excluded uuid[] not null default '{}',
  rules text not null default '',
  model_pref text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.day_report_cfg enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'day_report_cfg' and policyname = 'report cfg: coach') then
    create policy "report cfg: coach" on public.day_report_cfg for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
end $$;
revoke all on public.day_report_cfg from public, anon;
grant select, insert, update on public.day_report_cfg to authenticated;
grant all on public.day_report_cfg to service_role;

-- 2) report: uno al giorno per coach (più le prove a mano)
create table if not exists public.day_reports (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  trigger text not null default 'schedule',
  status text not null default 'queued' check (status in ('queued','running','ready','approved','dismissed','failed','skipped')),
  text text not null default '',
  data jsonb not null default '{}'::jsonb,
  chat_id text,
  provider text not null default '',
  model text not null default '',
  error text not null default '',
  revisions int not null default 0,
  sent int not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  decided_at timestamptz
);
create unique index if not exists day_reports_sched_uq on public.day_reports (pro_id, day) where trigger = 'schedule';
create index if not exists day_reports_pro_idx on public.day_reports (pro_id, created_at desc);
alter table public.day_reports enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'day_reports' and policyname = 'day reports: coach legge') then
    create policy "day reports: coach legge" on public.day_reports for select to authenticated using (pro_id = auth.uid()); end if;
end $$;
revoke all on public.day_reports from public, anon;
grant select on public.day_reports to authenticated;
grant all on public.day_reports to service_role;

-- 3) indicazioni del giorno per il cliente (si aggiungono al piano, non lo cambiano)
create table if not exists public.day_adjust (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.day_reports(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  items jsonb not null default '[]'::jsonb,
  status text not null default 'proposed' check (status in ('proposed','sent','dismissed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  seen_at timestamptz,
  reply text not null default '',
  reply_at timestamptz
);
create unique index if not exists day_adjust_uq on public.day_adjust (report_id, client_id);
create index if not exists day_adjust_client_idx on public.day_adjust (client_id, day desc);
alter table public.day_adjust enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'day_adjust' and policyname = 'day adjust: coach legge') then
    create policy "day adjust: coach legge" on public.day_adjust for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'day_adjust' and policyname = 'day adjust: cliente legge le sue inviate') then
    create policy "day adjust: cliente legge le sue inviate" on public.day_adjust for select to authenticated using (client_id = auth.uid() and status = 'sent'); end if;
end $$;
revoke all on public.day_adjust from public, anon;
grant select on public.day_adjust to authenticated;
grant all on public.day_adjust to service_role;

-- 4) notifica nel centro notifiche + push (stessa strada dei promemoria giornalieri)
create or replace function public.day_report_notify(p_user uuid, p_title text, p_body text, p_url text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  insert into public.notifications (user_id, category, type, title, body, url, ref)
  values (p_user, 'promemoria', 'day_report', p_title, p_body, p_url, p_ref)
  on conflict (user_id, ref) where ref is not null do nothing returning id into nid;
  if nid is not null then
    begin
      perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
        body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid),
        headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
    exception when others then null; end;
  end if;
end $$;
revoke execute on function public.day_report_notify(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.day_report_notify(uuid, text, text, text, text) to service_role;

-- 5) il coach decide: "sì" manda le indicazioni ai clienti, "no" le scarta (il report resta)
create or replace function public.day_report_decide(p_report uuid, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r public.day_reports; a record; n int := 0;
begin
  select * into r from public.day_reports where id = p_report;
  if r.id is null or r.pro_id is distinct from me then raise exception 'report non tuo'; end if;
  if r.status not in ('ready') then return jsonb_build_object('ok', false, 'status', r.status, 'sent', r.sent); end if;
  if not p_ok then
    update public.day_adjust set status = 'dismissed' where report_id = r.id and status = 'proposed';
    update public.day_reports set status = 'dismissed', decided_at = now() where id = r.id;
    return jsonb_build_object('ok', true, 'status', 'dismissed', 'sent', 0);
  end if;
  for a in select * from public.day_adjust where report_id = r.id and status = 'proposed' and jsonb_array_length(items) > 0 loop
    update public.day_adjust set status = 'sent', sent_at = now() where id = a.id;
    perform public.day_report_notify(a.client_id, 'Indicazioni per oggi', 'Il tuo coach ha adattato la giornata ai tuoi dati: aprile in Oggi.', '/#oggi', 'dayadj:' || a.id);
    n := n + 1;
  end loop;
  update public.day_reports set status = 'approved', decided_at = now(), sent = n where id = r.id;
  return jsonb_build_object('ok', true, 'status', 'approved', 'sent', n);
end $$;
revoke execute on function public.day_report_decide(uuid, boolean) from public, anon;
grant execute on function public.day_report_decide(uuid, boolean) to authenticated;

-- 6) il cliente segna come viste le indicazioni e può rispondere in una riga
create or replace function public.day_adjust_seen(p_id uuid, p_reply text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.day_adjust set seen_at = coalesce(seen_at, now()),
    reply = case when p_reply is null then reply else left(p_reply, 500) end,
    reply_at = case when p_reply is null then reply_at else now() end
  where id = p_id and client_id = auth.uid() and status = 'sent';
end $$;
revoke execute on function public.day_adjust_seen(uuid, text) from public, anon;
grant execute on function public.day_adjust_seen(uuid, text) to authenticated;

-- 7) motore: chi deve ricevere il report adesso
create or replace function public.day_report_call(p_report uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/dayreport',
    body := jsonb_build_object('report_id', p_report),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-flows-key', (select v from public.push_cfg where k = 'flows_key')),
    timeout_milliseconds := 150000);
end $$;
revoke execute on function public.day_report_call(uuid) from public, anon, authenticated;

create or replace function public.day_report_tick() returns int language plpgsql security definer set search_path = public as $$
declare c record; rid uuid; n int := 0; nowloc timestamp := (now() at time zone 'Europe/Rome');
begin
  for c in select * from public.day_report_cfg where enabled loop
    if extract(hour from nowloc) < c.at_hour or extract(hour from nowloc) >= 14 then continue; end if;
    if exists (select 1 from public.day_reports d where d.pro_id = c.pro_id and d.day = nowloc::date and d.trigger = 'schedule') then continue; end if;
    insert into public.day_reports (pro_id, day, trigger) values (c.pro_id, nowloc::date, 'schedule') on conflict do nothing returning id into rid;
    if rid is not null then perform public.day_report_call(rid); n := n + 1; end if;
    exit when n >= 20;
  end loop;
  return n;
end $$;
revoke execute on function public.day_report_tick() from public, anon, authenticated;

-- 8) "Fammi il report adesso" dal coach (max 5 al giorno)
create or replace function public.day_report_run_now() returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rid uuid;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'pro') then raise exception 'solo professionista'; end if;
  if (select count(*) from public.day_reports where pro_id = me and trigger = 'manual' and created_at > now() - interval '1 day') >= 5 then raise exception 'Hai già chiesto 5 report oggi: il prossimo arriva domattina.'; end if;
  insert into public.day_report_cfg (pro_id) values (me) on conflict do nothing;
  insert into public.day_reports (pro_id, day, trigger) values (me, (now() at time zone 'Europe/Rome')::date, 'manual') returning id into rid;
  perform public.day_report_call(rid);
  return rid;
end $$;
revoke execute on function public.day_report_run_now() from public, anon;
grant execute on function public.day_report_run_now() to authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'day_report_tick') then
    perform cron.schedule('day_report_tick', '*/15 * * * *', 'select public.day_report_tick()');
  end if;
end $$;

-- 9) report già attivo per l'account owner (Davide), alle 7
insert into public.day_report_cfg (pro_id, enabled, at_hour)
select id, true, 7 from public.profiles where is_owner and role = 'pro' and code = 'VUUVTM'
on conflict (pro_id) do nothing;

notify pgrst, 'reload schema';

-- verifica finale
select
  (select count(*) from information_schema.tables where table_name in ('day_report_cfg','day_reports','day_adjust')) as tabelle_3,
  (select count(*) from pg_policies where tablename in ('day_report_cfg','day_reports','day_adjust')) as regole_4,
  (select count(*) from cron.job where jobname = 'day_report_tick') as cron_1;
