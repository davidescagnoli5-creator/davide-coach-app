-- Step 78 (27/12, segnalazione di un cliente): ogni promemoria ha giorno e ora, e la risposta chiude solo quella occorrenza.
-- Solo aggiunte: due colonne, un trigger, reminders_tick riscritta con le stesse regole. Nessuna riga cancellata, nessuna tabella ricreata.
-- - archived_at: scaduto tolto dall'elenco dal cliente, resta nello storico.
-- - moved_to: «Rimanda 30 minuti» chiude l'orario di partenza e scrive quello nuovo (prima l'orario di partenza restava da confermare).
alter table public.client_reminder_log add column if not exists archived_at timestamptz;
alter table public.client_reminder_log add column if not exists moved_to text;

-- Risposta data da qualunque parte (app, tasto nella notifica Android, altro dispositivo): letta solo la notifica con lo stesso ref.
-- «Togli» su un promemoria di oggi la riporta da vedere.
create or replace function public.reminder_log_sync() returns trigger language plpgsql security definer set search_path = public as $$
declare r text := 'rem:' || new.reminder_id || ':' || new.day || ':' || new.slot;
begin
  if new.slot !~ '^\d\d:\d\d$' then return null; end if;
  if new.status in ('done', 'skip') or new.archived_at is not null then
    update public.notifications set read_at = now() where user_id = new.user_id and ref = r and read_at is null;
  elsif tg_op = 'UPDATE' and old.status in ('done', 'skip') and new.status = 'sent' and new.day = (now() at time zone 'Europe/Rome')::date then
    update public.notifications set read_at = null where user_id = new.user_id and ref = r and read_at is not null;
  end if;
  return null;
exception when others then raise warning 'reminder_log_sync: %', sqlerrm; return null; -- la risposta del cliente si salva comunque
end $$;
revoke execute on function public.reminder_log_sync() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'reminder_log_sync' and tgrelid = 'public.client_reminder_log'::regclass) then
    create trigger reminder_log_sync after insert or update of status, archived_at on public.client_reminder_log for each row execute function public.reminder_log_sync();
  end if;
end $$;

-- Come step 62, in più: giorno e ora nel titolo e nel testo, giorno nell'indirizzo, un solo avviso se due promemoria uguali
-- (stesso tipo e nome, creati per sbaglio due volte) hanno lo stesso orario.
create or replace function public.reminders_tick() returns int language plpgsql security definer set search_path = public as $$
declare
  loc timestamp := now() at time zone 'Europe/Rome';
  d date := loc::date; hm text := to_char(loc, 'HH24:MI'); hm0 text := to_char(loc - interval '10 minutes', 'HH24:MI');
  gg text := (array['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'])[extract(isodow from loc)::int];
  mm text := (array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'])[extract(month from loc)::int];
  r record; nid bigint; n int := 0; ttl text; bdy text; u text;
begin
  for r in
    select c.id, c.user_id, c.kind, c.label, c.goal_ml, s.slot
    from public.client_reminders c cross join lateral unnest(c.times) as s(slot)
    where c.active and extract(isodow from loc)::int = any(c.days)
      and s.slot ~ '^\d\d:\d\d$' and s.slot <= hm and (hm0 < hm and s.slot > hm0 or hm0 > hm and (s.slot > hm0 or s.slot <= hm))
      and not exists (select 1 from public.client_reminder_log l where l.reminder_id = c.id and l.day = d and l.slot = s.slot)
      and not exists (select 1 from public.client_reminders g where g.user_id = c.user_id and g.id < c.id and g.active and g.kind = c.kind
        and (g.kind = 'water' or g.label = c.label) and s.slot = any(g.times) and extract(isodow from loc)::int = any(g.days))
    union all
    select c.id, c.user_id, c.kind, c.label, c.goal_ml, l.slot
    from public.client_reminder_log l join public.client_reminders c on c.id = l.reminder_id
    where l.status = 'pending' and l.day = d and l.slot <= hm and c.active
  loop
    insert into public.client_reminder_log (reminder_id, user_id, day, slot, status) values (r.id, r.user_id, d, r.slot, 'sent')
      on conflict (reminder_id, day, slot) do update set status = 'sent', at = now() where client_reminder_log.status = 'pending';
    if not found then continue; end if;
    ttl := case r.kind when 'water' then 'È ora di bere' when 'supp' then 'Integratori' else coalesce(nullif(r.label, ''), 'Promemoria') end
      || ' · ' || left(gg, 3) || ' ' || extract(day from loc)::int || ' ' || left(mm, 3) || ', ' || r.slot;
    bdy := 'Promemoria di ' || gg || ' ' || extract(day from loc)::int || ' ' || mm || ', ore ' || r.slot || '. ' || case r.kind
      when 'water' then 'Un bicchiere d''acqua adesso: tocca per segnarlo o cambiare i ml.'
      when 'supp' then coalesce(nullif(r.label, ''), 'Prendi gli integratori del piano') || '. Tocca per confermare.'
      else 'Tocca per segnarlo come fatto.' end;
    u := case r.kind when 'supp' then '/#integrazione' else '/#oggi' end || '&rem=' || r.id || '&slot=' || r.slot || '&day=' || d;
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

-- Riallinea il passato: le notifiche di promemoria già confermati o saltati, rimaste «da leggere», diventano lette. Non cambia altro.
update public.notifications n set read_at = l.at from public.client_reminder_log l
where l.status in ('done', 'skip') and n.user_id = l.user_id and n.ref = 'rem:' || l.reminder_id || ':' || l.day || ':' || l.slot and n.read_at is null;

-- verifica: 2 colonne, 1 trigger, 0 notifiche da leggere già confermate
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'client_reminder_log' and column_name in ('archived_at', 'moved_to')) as colonne,
  (select count(*) from pg_trigger where tgname = 'reminder_log_sync') as trigger,
  (select count(*) from public.notifications n join public.client_reminder_log l on n.user_id = l.user_id and n.ref = 'rem:' || l.reminder_id || ':' || l.day || ':' || l.slot where l.status in ('done', 'skip') and n.read_at is null) as da_riallineare;
