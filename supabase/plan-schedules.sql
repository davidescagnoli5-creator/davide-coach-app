-- Invio programmato dei piani (Davide 22/12, completato 24/12 step 71). Tabella e job creati il 22-23/12; questo file è la versione completa.
-- Il coach programma una bozza (programma di allenamento, piano alimentare, integrazione); ogni minuto plan_schedules_tick()
-- invia quelle scadute: piano visibile al cliente, messaggio in chat (push dal trigger push_messages), conferma al coach.
create extension if not exists pg_cron;
create table if not exists public.plan_schedules (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('wk','meal','supp')),
  draft_id bigint references public.plan_drafts(id) on delete cascade,
  workout_ids bigint[] not null default '{}',
  title text not null default '',
  message text not null check (char_length(message) between 1 and 4000),
  send_at timestamptz not null,
  remind_at timestamptz,
  archive_prev boolean not null default true,
  status text not null default 'scheduled' check (status in ('scheduled','sending','sent','cancelled','failed')),
  attempts integer not null default 0,
  next_try_at timestamptz,
  reminded_at timestamptz,
  sent_at timestamptz,
  sent_message_id bigint references public.messages(id) on delete set null,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'wk' and draft_id is null and cardinality(workout_ids) > 0) or (kind in ('meal','supp') and draft_id is not null and cardinality(workout_ids) = 0))
);
create unique index if not exists plan_schedules_draft_active_uq on public.plan_schedules (draft_id) where draft_id is not null and status in ('scheduled','sending','failed');
create unique index if not exists plan_schedules_workout_active_uq on public.plan_schedules (pro_id, client_id, workout_ids) where kind = 'wk' and status in ('scheduled','sending','failed');
create index if not exists plan_schedules_due_idx on public.plan_schedules (status, send_at, next_try_at);
alter table public.plan_schedules enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'plan_schedules' and policyname = 'invii programmati: solo coach') then
    create policy "invii programmati: solo coach" on public.plan_schedules for all to authenticated
      using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()) and public.is_my_client(client_id));
  end if;
end $$;
grant select, insert, update, delete on public.plan_schedules to authenticated;

create or replace function public.plan_schedules_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then -- coach dall'app; il job del server ha auth.uid() nullo
    if tg_op = 'INSERT' and new.status <> 'scheduled' then raise exception 'stato iniziale deve essere scheduled'; end if;
    if tg_op = 'UPDATE' and (old.status in ('sent','cancelled','sending') or new.status in ('sent','sending')) then raise exception 'invio già partito o chiuso: non modificabile'; end if;
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'plan_schedules_guard' and tgrelid = 'public.plan_schedules'::regclass) then
    create trigger plan_schedules_guard before insert or update on public.plan_schedules for each row execute function public.plan_schedules_guard();
  end if;
end $$;

-- avviso al coach: centro notifiche + push (stesso percorso dei promemoria). Mai doppio (ref), mai motivo di errore per l'invio
create or replace function public.plan_schedules_note(p_user uuid, p_cat text, p_type text, p_title text, p_body text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  insert into public.notifications (user_id, category, type, title, body, url, ref) values (p_user, p_cat, p_type, p_title, p_body, '/#piani', p_ref)
    on conflict do nothing returning id into nid;
  if nid is not null then
    perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
      body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid), headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
  end if;
exception when others then raise warning 'plan_schedules_note: %', sqlerrm;
end $$;
revoke execute on function public.plan_schedules_note(uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.plan_schedules_tick() returns integer language plpgsql security definer set search_path = public as $$
declare s public.plan_schedules%rowtype; d public.plan_drafts%rowtype; n int := 0; ids bigint[]; mid bigint; names jsonb; who text; lbl text;
begin
  -- promemoria al coach, una sola volta
  for s in select * from public.plan_schedules
    where status = 'scheduled' and reminded_at is null and remind_at <= now() and send_at > now() order by remind_at limit 100 for update skip locked loop
    select coalesce(nullif(trim(name), ''), 'il cliente') into who from public.profiles where id = s.client_id;
    perform public.plan_schedules_note(s.pro_id, 'promemoria', 'plan_schedule_reminder', 'Invio piano programmato',
      '«' || coalesce(nullif(s.title, ''), 'Piano') || '» parte per ' || who || ' il ' || to_char(s.send_at at time zone 'Europe/Rome', 'DD/MM/YYYY "alle" HH24:MI') || '. Puoi ancora modificarlo o annullarlo.',
      'plan-schedule-remind:' || s.id || ':' || extract(epoch from s.send_at)::bigint);
    update public.plan_schedules set reminded_at = now(), updated_at = now() where id = s.id;
  end loop;

  for s in select * from public.plan_schedules
    where (status = 'scheduled' and send_at <= now()) or (status = 'failed' and next_try_at <= now()) or (status = 'sending' and updated_at < now() - interval '10 minutes')
    order by send_at limit 50 for update skip locked loop
    update public.plan_schedules set status = 'sending', attempts = attempts + 1, updated_at = now() where id = s.id returning * into s;
    lbl := coalesce(nullif(s.title, ''), 'Piano');
    begin
      select coalesce(nullif(trim(name), ''), 'il cliente') into who from public.profiles where id = s.client_id and pro_id = s.pro_id;
      if not found then raise exception 'cliente non più collegato al coach'; end if;
      if s.kind = 'wk' then
        -- le sedute tolte dal coach dopo aver programmato non bloccano l'invio delle altre
        select array_agg(id) into ids from public.workouts where id = any (s.workout_ids) and pro_id = s.pro_id and client_id = s.client_id;
        if ids is null then raise exception 'il programma non esiste più'; end if;
        -- solo bozze e approvati: un programma già inviato a mano, o già passato in archivio, non riparte
        select array_agg(id) into ids from public.workouts where id = any (ids) and archived and coalesce(cycle ->> 'st', '') in ('draft', 'ok');
        if ids is null then
          update public.plan_schedules set status = 'cancelled', last_error = 'già inviato a mano', next_try_at = null, updated_at = now() where id = s.id; continue;
        end if;
        if s.archive_prev then -- come l'invio a mano: i mesocicli dello stesso macrociclo restano
          update public.workouts w set archived = true, cycle = coalesce(w.cycle, '{}'::jsonb) || jsonb_build_object('st', 'arch', 'archAt', now())
          where w.pro_id = s.pro_id and w.client_id = s.client_id and not coalesce(w.archived, false) and not (w.id = any (ids))
            and not exists (select 1 from public.workouts x where x.id = any (ids) and x.cycle -> 'macro' ->> 'id' = w.cycle -> 'macro' ->> 'id');
        end if;
        update public.workouts set archived = false, cycle = coalesce(cycle, '{}'::jsonb) || jsonb_build_object('st', 'ok', 'stAt', now(), 'sentAt', now(), 'scheduleId', s.id), updated_at = now() where id = any (ids);
        names := jsonb_build_object('wk', left(lbl, 200), 'ids', to_jsonb(ids), 'scheduleId', s.id);
      else
        select * into d from public.plan_drafts where id = s.draft_id and pro_id = s.pro_id and client_id = s.client_id and kind = s.kind for update;
        if not found then raise exception 'bozza programmata non trovata'; end if;
        if d.sent_at is not null then
          update public.plan_schedules set status = 'cancelled', last_error = 'già inviato a mano', next_try_at = null, updated_at = now() where id = s.id; continue;
        end if;
        lbl := coalesce(nullif(d.plan ->> 'name', ''), nullif(d.name, ''), lbl); -- nome attuale, se il coach l'ha cambiato dopo
        if s.kind = 'meal' then
          insert into public.meal_plans (client_id, pro_id, plan, updated_at) values (s.client_id, s.pro_id, d.plan, now())
            on conflict (client_id) do update set pro_id = excluded.pro_id, plan = excluded.plan, updated_at = now();
        else
          insert into public.supp_plans (client_id, pro_id, plan, updated_at) values (s.client_id, s.pro_id, d.plan, now())
            on conflict (client_id) do update set pro_id = excluded.pro_id, plan = excluded.plan, updated_at = now();
        end if;
        update public.plan_drafts set status = 'ok', sent_at = now(), updated_at = now() where id = d.id;
        names := jsonb_build_object(s.kind, left(lbl, 200), 'scheduleId', s.id);
      end if;
      insert into public.messages (client_id, pro_id, sender, body, file_type, file_name)
        values (s.client_id, s.pro_id, s.pro_id, s.message, 'plan/' || s.kind, names::text) returning id into mid;
      update public.plan_schedules set status = 'sent', sent_at = now(), sent_message_id = mid, last_error = null, next_try_at = null, updated_at = now() where id = s.id;
      n := n + 1;
      perform public.plan_schedules_note(s.pro_id, 'piani', 'plan_schedule_sent', 'Piano inviato', '«' || lbl || '» inviato a ' || who || ' come programmato.', 'plan-schedule-sent:' || s.id);
    exception when others then -- niente è cambiato per il cliente: si riprova da solo, fino a 10 volte
      update public.plan_schedules set status = 'failed', last_error = left(sqlerrm, 500),
        next_try_at = case when attempts >= 10 then null else now() + make_interval(mins => least(60, attempts * 5)) end, updated_at = now() where id = s.id;
      perform public.plan_schedules_note(s.pro_id, 'piani', 'plan_schedule_failed', 'Invio programmato da verificare', '«' || lbl || '»: ' || left(sqlerrm, 300), 'plan-schedule-failed:' || s.id || ':' || extract(epoch from s.send_at)::bigint);
    end;
  end loop;
  return n;
end $$;
revoke execute on function public.plan_schedules_tick() from public, anon, authenticated;
-- il cliente non deve sapere in anticipo degli invii: la vecchia funzione resta, ma non è più chiamabile da lui
do $$ begin
  if to_regprocedure('public.my_plan_schedules()') is not null then revoke execute on function public.my_plan_schedules() from public, anon, authenticated; end if;
end $$;

do $$ begin
  if not exists (select 1 from cron.job where jobname = 'plan_schedules_tick') then perform cron.schedule('plan_schedules_tick', '* * * * *', 'select public.plan_schedules_tick()'); end if;
end $$;
