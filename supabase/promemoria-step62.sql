-- Step 62 · Promemoria acqua e integratori del cliente (segnalazione #13 della bacheca).
-- Solo aggiunte: due tabelle nuove, una funzione, un job ogni 5 minuti. Nessuna tabella esistente viene toccata.
-- - client_reminders: i promemoria che il cliente si imposta (acqua, integratori, altro), orari HH:MM ora italiana, giorni ISO 1-7.
-- - client_reminder_log: cosa è successo a ogni orario (inviato, fatto, saltato, rimandato) e i ml di acqua bevuti.
-- - reminders_tick(): crea la notifica nel centro notifiche e la manda come push tramite la funzione "push" (riga notifications).
-- Il coach legge (non modifica) promemoria e registro dei suoi clienti.

create table if not exists public.client_reminders (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'water' check (kind in ('water', 'supp', 'custom')),
  label text not null default '',
  times text[] not null default '{}',
  days int[] not null default '{1,2,3,4,5,6,7}',
  goal_ml int,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists client_reminders_user on public.client_reminders(user_id);
create index if not exists client_reminders_active on public.client_reminders(active) where active;

create table if not exists public.client_reminder_log (
  id bigserial primary key,
  reminder_id bigint references public.client_reminders(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null default ((now() at time zone 'Europe/Rome')::date),
  slot text not null default '',
  status text not null default 'done' check (status in ('pending', 'sent', 'done', 'skip')),
  amount_ml int,
  at timestamptz not null default now()
);
create unique index if not exists client_reminder_log_slot on public.client_reminder_log(reminder_id, day, slot);
create index if not exists client_reminder_log_user_day on public.client_reminder_log(user_id, day);

alter table public.client_reminders enable row level security;
alter table public.client_reminder_log enable row level security;

drop policy if exists cr_own on public.client_reminders;
create policy cr_own on public.client_reminders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists cr_coach on public.client_reminders;
create policy cr_coach on public.client_reminders for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = client_reminders.user_id and p.pro_id = (select auth.uid())));

drop policy if exists crl_own on public.client_reminder_log;
create policy crl_own on public.client_reminder_log for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists crl_coach on public.client_reminder_log;
create policy crl_coach on public.client_reminder_log for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = client_reminder_log.user_id and p.pro_id = (select auth.uid())));

grant select, insert, update, delete on public.client_reminders, public.client_reminder_log to authenticated;
grant usage, select on sequence public.client_reminders_id_seq, public.client_reminder_log_id_seq to authenticated;

-- ogni 5 minuti: orari arrivati negli ultimi 10 minuti (o rimandati e ora scaduti) e non ancora inviati
create or replace function public.reminders_tick() returns int language plpgsql security definer set search_path = public as $$
declare
  loc timestamp := now() at time zone 'Europe/Rome';
  d date := loc::date; hm text := to_char(loc, 'HH24:MI'); hm0 text := to_char(loc - interval '10 minutes', 'HH24:MI');
  r record; nid bigint; n int := 0; ttl text; bdy text; u text;
begin
  for r in
    select c.id, c.user_id, c.kind, c.label, c.goal_ml, s.slot
    from public.client_reminders c cross join lateral unnest(c.times) as s(slot)
    where c.active and extract(isodow from loc)::int = any(c.days)
      and s.slot ~ '^\d\d:\d\d$' and s.slot <= hm and (hm0 < hm and s.slot > hm0 or hm0 > hm and (s.slot > hm0 or s.slot <= hm))
      and not exists (select 1 from public.client_reminder_log l where l.reminder_id = c.id and l.day = d and l.slot = s.slot)
    union all
    select c.id, c.user_id, c.kind, c.label, c.goal_ml, l.slot
    from public.client_reminder_log l join public.client_reminders c on c.id = l.reminder_id
    where l.status = 'pending' and l.day = d and l.slot <= hm and c.active
  loop
    insert into public.client_reminder_log (reminder_id, user_id, day, slot, status) values (r.id, r.user_id, d, r.slot, 'sent')
      on conflict (reminder_id, day, slot) do update set status = 'sent', at = now() where client_reminder_log.status = 'pending';
    if not found then continue; end if;
    ttl := case r.kind when 'water' then 'È ora di bere' when 'supp' then 'Integratori' else coalesce(nullif(r.label, ''), 'Promemoria') end;
    bdy := case r.kind
      when 'water' then 'Un bicchiere d''acqua adesso. Tocca per segnarlo o cambiare i ml.'
      when 'supp' then coalesce(nullif(r.label, ''), 'Prendi gli integratori del piano') || '. Tocca per confermare.'
      else 'Tocca per segnarlo come fatto.' end;
    u := case r.kind when 'supp' then '/#integrazione' else '/#oggi' end || '&rem=' || r.id || '&slot=' || r.slot;
    insert into public.notifications (user_id, category, type, title, body, url, ref)
      values (r.user_id, 'promemoria', 'reminder', ttl, bdy, u, 'rem:' || r.id || ':' || d || ':' || r.slot)
      on conflict do nothing returning id into nid;
    if nid is not null then
      perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
        body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid),
        headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
      n := n + 1;
    end if;
  end loop;
  return n;
exception when others then raise warning 'reminders_tick: %', sqlerrm; return n;
end $$;
revoke execute on function public.reminders_tick() from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from cron.job where jobname = 'reminders_tick') then
    perform cron.schedule('reminders_tick', '4-59/5 * * * *', 'select public.reminders_tick()');
  end if;
end $$;

-- verifica: deve restituire 2 tabelle e 1 job
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('client_reminders', 'client_reminder_log')) as tabelle,
       (select count(*) from cron.job where jobname = 'reminders_tick') as job;
