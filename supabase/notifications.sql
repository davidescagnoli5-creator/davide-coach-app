-- Step 22: centro notifiche in-app + eventi push completi (piani, progressioni, promemoria).
-- Da eseguire DOPO supabase/push.sql. Idempotente, nessun DROP di dati.
--
-- Modello: ogni evento crea una riga in public.notifications (visibile nel centro notifiche
-- dell'app) e la Edge Function "push" invia la notifica push rispettando le preferenze
-- (profiles.prefs.push = interruttore generale, profiles.prefs.pushCats = categorie:
-- piani, checkin, messaggi, promemoria, community). I testi push sono generici:
-- nessun dettaglio sanitario, i contenuti si leggono solo dentro l'app.

-- ---------- centro notifiche ----------
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'sistema' check (category in ('piani', 'checkin', 'messaggi', 'promemoria', 'community', 'sistema')),
  type text not null default '',
  title text not null,
  body text not null default '',
  url text not null default '/',
  ref text,                                   -- chiave anti-doppioni (unica per utente)
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists notifications_ref_uq on public.notifications (user_id, ref) where ref is not null;
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;
alter table public.notifications enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'notifications' and policyname = 'notifiche: mie') then
    create policy "notifiche: mie" on public.notifications for select to authenticated using (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'notifications' and policyname = 'notifiche: segno lette') then
    create policy "notifiche: segno lette" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'notifications' and policyname = 'notifiche: elimino le mie') then
    create policy "notifiche: elimino le mie" on public.notifications for delete to authenticated using (user_id = auth.uid());
  end if;
end $$;
-- inserimento solo dalla Edge Function con service role: nessun grant di insert agli utenti
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- push_seen ora segna lette anche le notifiche del centro (il numero sull'icona si azzera aprendo l'app)
create or replace function public.push_seen() returns void language sql security definer set search_path = public as $$
  update public.push_state set unread = 0, updated_at = now() where user_id = auth.uid();
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
grant execute on function public.push_seen() to authenticated;

-- segna lette solo alcune notifiche (click nel centro notifiche)
create or replace function public.notifications_read(ids bigint[] default null) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if ids is null then
    update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
  else
    update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and id = any(ids);
  end if;
  get diagnostics n = row_count;
  update public.push_state set unread = (select count(*) from public.notifications where user_id = auth.uid() and read_at is null), updated_at = now() where user_id = auth.uid();
  return n;
end $$;
grant execute on function public.notifications_read(bigint[]) to authenticated;

-- ---------- iscrizioni push: token Expo + ultimo uso ----------
alter table public.push_subs drop constraint if exists push_subs_kind_check;
alter table public.push_subs add constraint push_subs_kind_check check (kind in ('web', 'fcm', 'expo'));
alter table public.push_subs add column if not exists platform text not null default '';
alter table public.push_subs add column if not exists last_seen_at timestamptz not null default now();

-- ---------- eventi: push_event aggiornato (piani senza id numerico: passa client_id) ----------
create or replace function public.push_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
    body := jsonb_build_object('t', TG_TABLE_NAME, 'op', TG_OP, 'id', to_jsonb(new) -> 'id', 'cid', to_jsonb(new) -> 'client_id',
      'row', to_jsonb(new) - 'questions' - 'answers' - 'data' - 'items' - 'plan'),
    headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
  return new;
exception when others then return new; -- una notifica fallita non blocca mai il salvataggio
end $$;

-- nuovi eventi: piano alimentare e integrazione assegnati/aggiornati, note su esercizi, questionario completato
create or replace trigger push_meal_plans after insert or update on public.meal_plans for each row execute function public.push_event();
create or replace trigger push_supp_plans after insert or update on public.supp_plans for each row execute function public.push_event();
create or replace trigger push_exercise_notes after insert on public.exercise_notes for each row execute function public.push_event();
create or replace trigger push_form_done after update of status on public.form_assign for each row when (new.status = 'done' and old.status is distinct from 'done') execute function public.push_event();

-- ---------- promemoria giornalieri: piani in partenza, nuova settimana di progressione, scadenze ----------
create or replace function public.notifications_daily() returns int language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Europe/Rome')::date;
  r record; nid bigint; n int := 0;
begin
  -- helper inline: crea la notifica (se non esiste già) e chiede alla Edge Function di inviare la push
  for r in
    -- schede: partenza domani/oggi e avanzamento settimana
    select w.client_id as uid, 'piani' as cat,
      case when w.start_date = today + 1 then 'plan_start_tomorrow' when w.start_date = today then 'plan_start_today' else 'plan_week' end as typ,
      case when w.start_date = today + 1 then 'Domani parte la tua scheda'
           when w.start_date = today then 'Oggi parte la tua scheda'
           else 'Nuova settimana del tuo programma' end as title,
      case when w.start_date > today then 'Il tuo coach ha programmato una scheda: la trovi in Allenamento.'
           else 'Apri Allenamento per vedere la settimana in corso.' end as body,
      '/#allenamento' as url,
      'wk:' || w.id || ':' || today::text as ref
    from public.workouts w
    where not coalesce(w.archived, false) and w.start_date is not null
      and (w.start_date in (today, today + 1)
        or (coalesce(w.weeks, 1) > 1 and w.start_date < today and (today - w.start_date) % 7 = 0 and (today - w.start_date) / 7 < w.weeks))
    union all
    -- piano alimentare: partenza e nuova settimana (con progressione attiva)
    select m.client_id, 'piani',
      case when (m.plan ->> 'start')::date = today + 1 then 'meal_start_tomorrow' when (m.plan ->> 'start')::date = today then 'meal_start_today' else 'meal_week' end,
      case when (m.plan ->> 'start')::date = today + 1 then 'Domani parte il tuo piano alimentare'
           when (m.plan ->> 'start')::date = today then 'Oggi parte il tuo piano alimentare'
           else 'Progressione alimentare: nuova settimana' end,
      'Apri Nutrizione per vedere le quantità di questa settimana.', '/#nutrizione',
      'meal:' || m.client_id::text || ':' || today::text
    from public.meal_plans m
    where (m.plan ->> 'start') ~ '^\d{4}-\d{2}-\d{2}$'
      and ((m.plan ->> 'start')::date in (today, today + 1)
        or (coalesce((m.plan ->> 'nweeks')::int, 1) > 1 and coalesce(m.plan ->> 'prog', '') not in ('', 'null')
            and (m.plan ->> 'start')::date < today and (today - (m.plan ->> 'start')::date) % 7 = 0
            and (today - (m.plan ->> 'start')::date) / 7 < coalesce((m.plan ->> 'nweeks')::int, 1)))
    union all
    -- integrazione: partenza e nuova settimana
    select s.client_id, 'piani',
      case when (s.plan ->> 'start')::date = today + 1 then 'supp_start_tomorrow' when (s.plan ->> 'start')::date = today then 'supp_start_today' else 'supp_week' end,
      case when (s.plan ->> 'start')::date = today + 1 then 'Domani parte il tuo protocollo di integrazione'
           when (s.plan ->> 'start')::date = today then 'Oggi parte il tuo protocollo di integrazione'
           else 'Integrazione: nuova settimana' end,
      'Apri Integrazione per vedere le dosi di questa settimana.', '/#integrazione',
      'supp:' || s.client_id::text || ':' || today::text
    from public.supp_plans s
    where (s.plan ->> 'start') ~ '^\d{4}-\d{2}-\d{2}$'
      and ((s.plan ->> 'start')::date in (today, today + 1)
        or (coalesce((s.plan ->> 'nweeks')::int, 1) > 1
            and (s.plan ->> 'start')::date < today and (today - (s.plan ->> 'start')::date) % 7 = 0
            and (today - (s.plan ->> 'start')::date) / 7 < coalesce((s.plan ->> 'nweeks')::int, 1)))
    union all
    -- questionari e check-in in scadenza (domani o oggi, non completati)
    select f.client_id, 'promemoria', 'form_due',
      case when f.kind = 'check' then 'Check-in in scadenza' else 'Questionario in scadenza' end,
      case when f.due_date = today then 'Scade oggi: bastano pochi minuti.' else 'Scade domani: bastano pochi minuti.' end,
      '/#anamnesi', 'formdue:' || f.id || ':' || f.due_date::text
    from public.form_assign f
    where f.status <> 'done' and f.due_date in (today, today + 1)
  loop
    insert into public.notifications (user_id, category, type, title, body, url, ref)
    values (r.uid, r.cat, r.typ, r.title, r.body, r.url, r.ref)
    on conflict (user_id, ref) where ref is not null do nothing
    returning id into nid;
    if nid is not null then
      n := n + 1;
      begin
        perform net.http_post(
          url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
          body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid),
          headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
      exception when others then null;
      end;
    end if;
  end loop;
  -- pulizia: notifiche più vecchie di 180 giorni e iscrizioni push non usate da 180 giorni
  delete from public.notifications where created_at < now() - interval '180 days';
  delete from public.push_subs where last_seen_at < now() - interval '180 days';
  return n;
end $$;
revoke execute on function public.notifications_daily() from public, anon, authenticated;

create extension if not exists pg_cron;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'notifications_daily') then
    perform cron.schedule('notifications_daily', '30 5 * * *', 'select public.notifications_daily()');
  end if;
end $$;
