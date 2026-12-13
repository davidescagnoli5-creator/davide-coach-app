-- Segnaposto nei messaggi ai clienti + automazioni pronte come Coach AI (13/12/2026)
-- {nome} {cognome} {nome_completo} {eta} {peso} {altezza} {scadenza} {coach} {coach_nome} {oggi} {giorno}
-- Sostituiti dal database su OGNI messaggio del professionista che li contiene (chat, automazioni pronte,
-- benvenuto, flussi, connettore Claude, assistente): stessa logica di web/msgvars.js e della Edge Function flows.
-- Nessun dato cancellato. Si può rieseguire.

-- 1) Foto del coach e immagine del Coach AI: le colonne non erano modificabili dall'app
--    ("permission denied for table profiles"), quindi il salvataggio falliva. Ognuno modifica solo il proprio profilo (regola già attiva).
grant update (avatar_url, avatar_ai_url, welcome_text) on public.profiles to authenticated;
-- quello che era finito di ripiego nelle preferenze passa nelle colonne giuste
update public.profiles set
  avatar_url    = coalesce(avatar_url,    nullif(prefs->>'avatar_url', '')),
  avatar_ai_url = coalesce(avatar_ai_url, nullif(prefs->>'avatar_ai_url', '')),
  welcome_text  = coalesce(welcome_text,  nullif(prefs->>'welcome_text', ''))
where role = 'pro' and (prefs ? 'avatar_url' or prefs ? 'avatar_ai_url' or prefs ? 'welcome_text');

-- 2) Segnaposto

create or replace function public.msg_vars(p_text text, p_client uuid, p_pro uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  c record; v_coach text; v_sub date; v_now date := (now() at time zone 'Europe/Rome')::date;
  v_first text; v_last text; v_full text; v_cf text; v_eta numeric; v_peso numeric; v_alt numeric;
  mesi text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
  giorni text[] := array['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
  t text := p_text; m text[]; k text; val text;
begin
  if t is null or position('{' in t) = 0 then return t; end if;
  select name, info into c from public.profiles where id = p_client;
  select name into v_coach from public.profiles where id = p_pro;
  select end_date into v_sub from public.client_subs where client_id = p_client and status = 'active' order by end_date desc nulls last limit 1;
  v_full := btrim(regexp_replace(coalesce(c.name, ''), '\s+', ' ', 'g'));
  v_first := split_part(v_full, ' ', 1);
  v_last := btrim(substr(v_full, length(v_first) + 1));
  v_coach := btrim(coalesce(v_coach, ''));
  v_cf := nullif(split_part(v_coach, ' ', 1), '');
  begin v_eta := nullif(replace(coalesce(c.info->>'cp_eta', c.info->>'eta'), ',', '.'), '')::numeric; exception when others then v_eta := null; end;
  begin v_peso := nullif(replace(coalesce(c.info->>'cp_peso', c.info->>'peso'), ',', '.'), '')::numeric; exception when others then v_peso := null; end;
  begin v_alt := nullif(replace(coalesce(c.info->>'cp_altezza', c.info->>'altezza'), ',', '.'), '')::numeric; exception when others then v_alt := null; end;
  for m in select regexp_matches(t, '(\{\s*([A-Za-zÀ-ÿ_ ]{2,30}?)\s*\})', 'g') loop
    k := lower(regexp_replace(btrim(m[2]), '\s+', '_', 'g'));
    k := case k when 'età' then 'eta' when 'nomecompleto' then 'nome_completo' when 'nome_e_cognome' then 'nome_completo' when 'cliente' then 'nome_completo'
                when 'coachnome' then 'coach_nome' when 'data' then 'oggi' when 'scadenza_abbonamento' then 'scadenza' else k end;
    val := case k
      when 'nome' then v_first
      when 'cognome' then v_last
      when 'nome_completo' then v_full
      when 'eta' then case when v_eta > 0 then round(v_eta)::text else '' end
      when 'peso' then case when v_peso > 0 then replace(trim(trailing '.' from trim(trailing '0' from round(v_peso, 1)::text)), '.', ',') || ' kg' else '' end
      when 'altezza' then case when v_alt > 0 then round(v_alt)::text || ' cm' else '' end
      when 'scadenza' then case when v_sub is null then '' else extract(day from v_sub)::int || ' ' || mesi[extract(month from v_sub)::int] || case when extract(year from v_sub) <> extract(year from v_now) then ' ' || extract(year from v_sub)::int else '' end end
      when 'coach' then coalesce(nullif(v_coach, ''), 'il tuo coach')
      when 'coach_nome' then coalesce(v_cf, 'il tuo coach')
      when 'oggi' then extract(day from v_now)::int || ' ' || mesi[extract(month from v_now)::int]
      when 'giorno' then giorni[extract(dow from v_now)::int + 1]
      else null end;
    if val is not null then t := replace(t, m[1], val); end if;
  end loop;
  t := regexp_replace(t, '[ \t]+([,.!?;:])', '\1', 'g');
  t := regexp_replace(t, '[ \t]{2,}', ' ', 'g');
  return t;
end $$;
revoke all on function public.msg_vars(text, uuid, uuid) from public, anon;

create or replace function public.messages_fill_vars()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.sender = new.pro_id then
    if new.body is not null and position('{' in new.body) > 0 then new.body := public.msg_vars(new.body, new.client_id, new.pro_id); end if;
    if new.transcript is not null and position('{' in new.transcript) > 0 then new.transcript := public.msg_vars(new.transcript, new.client_id, new.pro_id); end if;
  end if;
  return new;
end $$;
drop trigger if exists messages_fill_vars on public.messages;
create trigger messages_fill_vars before insert on public.messages for each row execute function public.messages_fill_vars();

-- automazioni pronte (Compleanno, Cliente sparito, ecc.): ora arrivano come Coach AI, con la sua immagine
create or replace function public.coach_daily_jobs()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare a record; c record; r record; n int := 0; msg text; today date := (now() at time zone 'Europe/Rome')::date;
begin
  for r in select fr.*, f.title, f.kind, f.intro, f.questions from public.form_recur fr join public.forms f on f.id = fr.form_id
           where fr.active and fr.next_on <= today loop
    for c in select p.id from public.profiles p where p.pro_id = r.pro_id and (p.id = r.client_id or (r.group_id is not null and p.id in (
               select gm.client_id from public.group_members gm where gm.group_id in (
                 with recursive g as (select id from public.client_groups where id = r.group_id union all select cg.id from public.client_groups cg join g on cg.parent_id = g.id)
                 select id from g)))) loop
      insert into public.form_assign (form_id, pro_id, client_id, title, kind, intro, questions, due_date)
      values (r.form_id, r.pro_id, c.id, r.title, r.kind, r.intro, r.questions, today + 3);
      n := n + 1;
    end loop;
    update public.form_recur set next_on = greatest(next_on, today) + every_days where id = r.id;
  end loop;
  for a in select * from public.automations where active and message <> '' loop
    for c in select p.id, p.name, p.created_at, p.info from public.profiles p
             left join public.coach_clients cc on cc.client_id = p.id
             where p.pro_id = a.pro_id and p.role is distinct from 'pro' and coalesce(cc.active, true) loop
      r := null;
      if a.kind = 'welcome' and c.created_at > now() - interval '3 days' then
        select 'w' as ref into r;
      elsif a.kind = 'birthday' and c.info ? 'nascita' and to_char((c.info->>'nascita')::date, 'MM-DD') = to_char(today, 'MM-DD') then
        select to_char(today, 'YYYY') as ref into r;
      elsif a.kind = 'never_started' and c.created_at < now() - make_interval(days => a.days)
            and not exists (select 1 from public.workout_logs l where l.client_id = c.id)
            and not exists (select 1 from public.food_diary d where d.client_id = c.id) then
        select 'n' as ref into r;
      elsif a.kind = 'inactive' and c.created_at < now() - make_interval(days => a.days)
            and (exists (select 1 from public.workout_logs l where l.client_id = c.id) or exists (select 1 from public.food_diary d where d.client_id = c.id)) then
        select coalesce(greatest(
                 (select max(done_at) from public.workout_logs l where l.client_id = c.id),
                 (select max(day)::timestamptz from public.food_diary d where d.client_id = c.id),
                 (select max(created_at) from public.messages m where m.client_id = c.id and m.sender = c.id)), c.created_at)::date::text as ref into r;
        if r.ref::date > today - a.days then r := null; end if;
      elsif a.kind = 'program_end' then
        select (w.start_date + w.weeks * 7)::text as ref into r from public.workouts w
          where w.client_id = c.id and not coalesce(w.archived, false) and w.start_date is not null and coalesce(w.weeks, 0) > 0
            and w.start_date + w.weeks * 7 between today and today + a.days
          order by w.start_date + w.weeks * 7 limit 1;
      elsif a.kind = 'sub_end' then
        select s.end_date::text as ref into r from public.client_subs s
          where s.client_id = c.id and s.status = 'active' and s.end_date between today and today + a.days limit 1;
      end if;
      if r is not null and r.ref is not null then
        insert into public.automation_runs (pro_id, client_id, kind, ref) values (a.pro_id, c.id, a.kind, r.ref) on conflict do nothing;
        if found then
          msg := public.msg_vars(a.message, c.id, a.pro_id);
          insert into public.messages (client_id, pro_id, sender, sender_type, body) values (c.id, a.pro_id, a.pro_id, 'ai', msg);
          n := n + 1;
        end if;
      end if;
    end loop;
  end loop;
  return n;
end $function$;

-- 3) Benvenuto del Coach AI: legge anche il testo salvato nelle preferenze; i segnaposto li sostituisce msg_vars
create or replace function public.send_welcome_if_needed()
 returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare v_client uuid := auth.uid(); v_pro uuid; v_text text;
begin
  if v_client is null then return false; end if;
  select pro_id into v_pro from public.profiles where id = v_client and role = 'client';
  if v_pro is null then return false; end if;
  if not exists (select 1 from public.automations where pro_id = v_pro and kind = 'welcome' and active) then return false; end if;
  if exists (select 1 from public.messages where client_id = v_client and pro_id = v_pro and kind = 'welcome') then return false; end if;
  select coalesce(nullif(btrim(welcome_text), ''), nullif(btrim(prefs->>'welcome_text'), '')) into v_text from public.profiles where id = v_pro;
  if v_text is null then
    v_text := 'Ciao {nome}, benvenuto! Sono il Coach AI di {coach}: ti accompagno ogni giorno con promemoria, risposte rapide e i prossimi passi del tuo percorso. Quando vuoi parlare direttamente con {coach}, scrivi pure qui: legge e risponde personalmente.';
  end if;
  insert into public.messages (client_id, pro_id, sender, sender_type, kind, body)
  values (v_client, v_pro, v_pro, 'ai', 'welcome', public.msg_vars(v_text, v_client, v_pro));
  return true;
end $function$;
