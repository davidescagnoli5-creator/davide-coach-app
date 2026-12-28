-- Step 79 · Attività guidate (r355ag): allenamenti prescritti fuori dalla sala pesi (bici, camminata, corsa, tai chi, yoga e simili).
-- Solo aggiunte: sette tabelle nuove con le loro regole, nove funzioni e un controllo ogni 5 minuti per gli invii programmati.
-- Nessuna tabella o riga esistente viene modificata. Si può rieseguire.
--   activity_templates               modelli del coach (quelli dell'app stanno nel codice)
--   activity_programs                il programma di un cliente. Il cliente lo legge solo dopo la firma
--   activity_sessions                le sedute, una riga ciascuna. Il cliente legge solo le settimane già aperte dal coach (week <= open)
--   activity_logs                    com'è andata ogni seduta
--   activity_benchmarks              i risultati dei test, sempre con lo stesso protocollo
--   activity_progression_proposals   le decisioni sulla settimana dopo. Il cliente legge solo quelle approvate
--   activity_history                 com'era il programma prima di ogni modifica (solo coach)
-- Le scritture passano solo dalle funzioni: il cliente non può scrivere da nessuna parte se non con activity_log_save.
-- Dalla firma parte un messaggio in chat (file_type 'plan/atp'), lo stesso percorso di avviso e pop-up degli altri piani.

create table if not exists public.activity_templates (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  family text not null check (length(family) between 1 and 40),
  discipline text not null check (length(discipline) between 1 and 40),
  status text not null default 'active' check (status in ('draft','active','archived')),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists activity_templates_pro on public.activity_templates (pro_id, name);

create table if not exists public.activity_programs (
  id uuid primary key,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 160),
  family text not null check (length(family) between 1 and 40),
  discipline text not null check (length(discipline) between 1 and 40),
  act_type text not null default 'altro' check (length(act_type) <= 40),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  starts date,
  weeks integer not null default 4 check (weeks between 1 and 52),
  open integer not null default 1 check (open between 1 and 53),
  phase jsonb check (phase is null or (jsonb_typeof(phase) = 'object' and length(phase::text) <= 1000)),
  template text check (length(template) <= 60),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 100000),
  hold jsonb,
  rev integer not null default 1,
  signed_at timestamptz,
  send_at timestamptz,
  send_msg text check (length(send_msg) <= 4000),
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists activity_programs_client on public.activity_programs (client_id, starts desc);
create index if not exists activity_programs_pro on public.activity_programs (pro_id, updated_at desc);
create index if not exists activity_programs_due on public.activity_programs (send_at) where send_at is not null;

create table if not exists public.activity_sessions (
  program_id uuid not null references public.activity_programs(id) on delete cascade,
  sid text not null check (sid ~ '^[A-Za-z0-9_-]{1,40}$'),
  week integer not null check (week between 1 and 52),
  sort integer not null default 0,
  dow integer check (dow between 1 and 7),
  title text not null check (length(btrim(title)) between 1 and 160),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 60000),
  primary key (program_id, sid)
);

create table if not exists public.activity_logs (
  id uuid primary key,
  program_id uuid not null references public.activity_programs(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  sid text not null,
  week integer not null,
  day date not null,
  status text not null check (status in ('done','partial','stopped','skipped')),
  started_at timestamptz,
  ended_at timestamptz,
  min numeric check (min is null or (min >= 0 and min <= 1440)),
  rpe numeric check (rpe is null or (rpe >= 0 and rpe <= 10)),
  feel text check (feel is null or feel in ('easy','right','hard')),
  pain integer check (pain is null or (pain between 0 and 10)),
  pain_kind text check (pain_kind is null or pain_kind in ('doms','known','new')),
  pain_site text check (length(pain_site) <= 120),
  red jsonb not null default '[]'::jsonb check (jsonb_typeof(red) = 'array' and length(red::text) <= 1000),
  tech integer check (tech is null or (tech between 1 and 5)),
  energy integer check (energy is null or (energy between 1 and 5)),
  note text check (length(note) <= 4000),
  media jsonb not null default '[]'::jsonb check (jsonb_typeof(media) = 'array' and length(media::text) <= 8000),
  segs jsonb not null default '[]'::jsonb check (jsonb_typeof(segs) = 'array' and length(segs::text) <= 40000),
  metrics jsonb not null default '{}'::jsonb check (jsonb_typeof(metrics) = 'object' and length(metrics::text) <= 8000),
  target jsonb not null default '{}'::jsonb,
  stop boolean not null default false,
  activity_id bigint,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, sid)
);
create index if not exists activity_logs_client on public.activity_logs (client_id, day desc);

create table if not exists public.activity_benchmarks (
  id bigint generated always as identity primary key,
  program_id uuid not null references public.activity_programs(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  log_id uuid not null unique references public.activity_logs(id) on delete cascade,
  proto text not null check (length(proto) between 1 and 60),
  week integer not null,
  day date not null,
  vals jsonb not null check (jsonb_typeof(vals) = 'object' and length(vals::text) <= 4000),
  created_at timestamptz not null default now()
);
create index if not exists activity_benchmarks_client on public.activity_benchmarks (client_id, proto, day);

create table if not exists public.activity_progression_proposals (
  id bigint generated always as identity primary key,
  program_id uuid not null references public.activity_programs(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  week integer not null,
  kind text not null check (kind in ('volume','intensity','repeat','down','deload','stop')),
  proposed text check (proposed is null or proposed in ('volume','intensity','repeat','down','deload','stop')),
  pct numeric,
  why text not null default '' check (length(why) <= 2000),
  data jsonb not null default '{}'::jsonb check (length(data::text) <= 20000),
  status text not null default 'draft' check (status in ('draft','approved','archived')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists activity_proposals_prog on public.activity_progression_proposals (program_id, week);

create table if not exists public.activity_history (
  id bigint generated always as identity primary key,
  program_id uuid not null references public.activity_programs(id) on delete cascade,
  why text not null default 'save',
  snap jsonb not null,
  by_id uuid references public.profiles(id) on delete set null,
  at timestamptz not null default now()
);
create index if not exists activity_history_prog on public.activity_history (program_id, at desc);

-- avviso dentro l'app e push (stesso percorso degli invii programmati): se la push non parte la riga in Notifiche resta
create or replace function public.activity_note(p_user uuid, p_cat text, p_type text, p_title text, p_body text, p_url text, p_ref text)
returns void language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  insert into public.notifications (user_id, category, type, title, body, url, ref) values (p_user, p_cat, p_type, p_title, p_body, p_url, p_ref)
    on conflict do nothing returning id into nid;
  if nid is null then return; end if;
  begin
    perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
      body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid), headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
  exception when others then raise warning 'activity_note: %', sqlerrm; end;
end $$;

-- com'era prima: programma e sedute insieme. In bozza i ritocchi fatti entro 10 minuti contano come una modifica sola
create or replace function public.activity_keep(p_id uuid, p_why text) returns void language plpgsql security definer set search_path = public as $$
declare p public.activity_programs;
begin
  select * into p from public.activity_programs where id = p_id;
  if p_why = 'save' and p.status = 'draft' and exists (select 1 from public.activity_history h where h.program_id = p_id and h.at > now() - interval '10 minutes') then return; end if;
  insert into public.activity_history (program_id, why, snap, by_id) values (p_id, p_why,
    jsonb_build_object('title', p.title, 'status', p.status, 'starts', p.starts, 'weeks', p.weeks, 'open', p.open, 'phase', p.phase, 'data', p.data, 'rev', p.rev,
      'sessions', (select coalesce(jsonb_agg(jsonb_build_object('sid', s.sid, 'week', s.week, 'sort', s.sort, 'dow', s.dow, 'title', s.title, 'data', s.data) order by s.week, s.sort), '[]'::jsonb) from public.activity_sessions s where s.program_id = p_id)), auth.uid());
end $$;

-- salvataggio in un colpo solo. Con rev vecchia si ferma. L'id lo decide l'app: un secondo invio per rete lenta non crea un doppione.
-- Una seduta già registrata dal cliente non si toglie, non cambia settimana e non cambia contenuto.
create or replace function public.activity_save(p_id uuid, p_rev integer, p_client uuid, p_prog jsonb, p_sessions jsonb)
returns public.activity_programs language plpgsql security definer set search_path = public as $$
declare r public.activity_programs; me uuid := auth.uid();
begin
  if me is null or public.viewas_ro() then raise exception 'activity_denied'; end if;
  if jsonb_typeof(p_sessions) is distinct from 'array' or jsonb_array_length(p_sessions) > 400 then raise exception 'activity_sessions'; end if;
  if coalesce(p_rev, 0) = 0 then
    if not public.is_my_client(p_client) then raise exception 'activity_denied'; end if;
    insert into public.activity_programs (id, client_id, pro_id, title, family, discipline, act_type, starts, weeks, phase, template, data)
    values (p_id, p_client, me, p_prog ->> 'title', p_prog ->> 'family', p_prog ->> 'discipline', coalesce(p_prog ->> 'act_type', 'altro'), (p_prog ->> 'starts')::date,
      coalesce((p_prog ->> 'weeks')::int, 4), nullif(p_prog -> 'phase', 'null'::jsonb), p_prog ->> 'template', coalesce(p_prog -> 'data', '{}'::jsonb))
    on conflict (id) do nothing returning * into r;
    if r.id is null then
      select * into r from public.activity_programs where id = p_id and pro_id = me and rev = 1;
      if r.id is null then raise exception 'activity_conflict'; end if;
      return r;
    end if;
  else
    select * into r from public.activity_programs where id = p_id and pro_id = me for update;
    if r.id is null or not public.is_my_client(r.client_id) then raise exception 'activity_denied'; end if;
    if r.rev <> p_rev then raise exception 'activity_conflict'; end if;
    if r.status = 'archived' then raise exception 'activity_archived'; end if;
    perform public.activity_keep(p_id, 'save');
    update public.activity_programs set title = p_prog ->> 'title', family = p_prog ->> 'family', discipline = p_prog ->> 'discipline', act_type = coalesce(p_prog ->> 'act_type', 'altro'),
      starts = coalesce((p_prog ->> 'starts')::date, case when r.status = 'active' then r.starts end), weeks = coalesce((p_prog ->> 'weeks')::int, r.weeks),
      phase = nullif(p_prog -> 'phase', 'null'::jsonb), data = coalesce(p_prog -> 'data', '{}'::jsonb), rev = r.rev + 1, updated_at = now()
    where id = p_id returning * into r;
  end if;
  if exists (select 1 from public.activity_logs l where l.program_id = p_id and not exists (select 1 from jsonb_array_elements(p_sessions) s where s ->> 'sid' = l.sid and (s ->> 'week')::int = l.week)) then
    raise exception 'activity_logged';
  end if;
  delete from public.activity_sessions x where x.program_id = p_id and not exists (select 1 from jsonb_array_elements(p_sessions) s where s ->> 'sid' = x.sid);
  insert into public.activity_sessions (program_id, sid, week, sort, dow, title, data)
    select p_id, s ->> 'sid', (s ->> 'week')::int, coalesce((s ->> 'sort')::int, 0), (s ->> 'dow')::int, s ->> 'title', coalesce(s -> 'data', '{}'::jsonb) from jsonb_array_elements(p_sessions) s
    on conflict (program_id, sid) do update set week = excluded.week, sort = excluded.sort, dow = excluded.dow, title = excluded.title, data = excluded.data
      where not exists (select 1 from public.activity_logs l where l.program_id = p_id and l.sid = excluded.sid);
  return r;
end $$;

-- il passaggio da bozza ad attivo, con il messaggio in chat del coach. Lo chiamano solo la firma e il controllo degli invii programmati
create or replace function public.activity_go(p_id uuid) returns public.activity_programs language plpgsql security definer set search_path = public as $$
declare r public.activity_programs; d date := (now() at time zone 'Europe/Rome')::date; m text;
begin
  select * into r from public.activity_programs where id = p_id and status = 'draft' for update;
  if r.id is null then raise exception 'activity_status'; end if;
  m := coalesce(nullif(btrim(r.send_msg), ''), 'Ho preparato «' || r.title || '». Aprilo e guarda la prima seduta.');
  update public.activity_programs set status = 'active', activated_at = now(), send_at = null, rev = r.rev + 1, updated_at = now(),
    starts = case when r.starts is null or r.starts < d and not exists (select 1 from public.activity_logs l where l.program_id = p_id) then d else r.starts end
  where id = p_id returning * into r;
  insert into public.messages (client_id, pro_id, sender, body, file_type, file_name)
    values (r.client_id, r.pro_id, r.pro_id, m, 'plan/atp', jsonb_build_object('atp', r.title, 'atpId', r.id)::text);
  return r;
end $$;

-- firma del coach: subito oppure alla data scelta. Fino ad allora il cliente non vede niente e non riceve niente
create or replace function public.activity_sign(p_id uuid, p_rev integer, p_msg text, p_at timestamptz, p_open integer)
returns public.activity_programs language plpgsql security definer set search_path = public as $$
declare r public.activity_programs; me uuid := auth.uid(); n int;
begin
  if me is null or public.viewas_ro() then raise exception 'activity_denied'; end if;
  select * into r from public.activity_programs where id = p_id and pro_id = me for update;
  if r.id is null or not public.is_my_client(r.client_id) then raise exception 'activity_denied'; end if;
  if r.rev <> p_rev then raise exception 'activity_conflict'; end if;
  if r.status <> 'draft' then raise exception 'activity_status'; end if;
  n := greatest(1, least(coalesce(p_open, 1), r.weeks));
  if exists (select 1 from generate_series(1, n) w where not exists (select 1 from public.activity_sessions s where s.program_id = p_id and s.week = w)) then raise exception 'activity_empty'; end if;
  perform public.activity_keep(p_id, 'sign');
  update public.activity_programs set signed_at = now(), send_at = p_at, send_msg = p_msg, open = n, rev = r.rev + 1, updated_at = now() where id = p_id returning * into r;
  if p_at is null or p_at <= now() then return public.activity_go(p_id); end if;
  return r;
end $$;

-- gli altri passaggi: draft (ritira o annulla l'invio programmato), archived, restore, resume (dopo un blocco per dolore), delete (solo bozze mai svolte)
create or replace function public.activity_state(p_id uuid, p_rev integer, p_to text)
returns public.activity_programs language plpgsql security definer set search_path = public as $$
declare r public.activity_programs; me uuid := auth.uid();
begin
  if me is null or public.viewas_ro() then raise exception 'activity_denied'; end if;
  select * into r from public.activity_programs where id = p_id and pro_id = me for update;
  if r.id is null then raise exception 'activity_denied'; end if;
  if r.rev <> p_rev then raise exception 'activity_conflict'; end if;
  if p_to = 'delete' then
    if r.status <> 'draft' or exists (select 1 from public.activity_logs l where l.program_id = p_id) then raise exception 'activity_status'; end if;
    delete from public.activity_programs where id = p_id; return r;
  end if;
  if not public.is_my_client(r.client_id) then raise exception 'activity_denied'; end if;
  perform public.activity_keep(p_id, p_to);
  if p_to = 'draft' and r.status in ('draft', 'active') then
    update public.activity_programs set status = 'draft', signed_at = null, send_at = null, activated_at = null, rev = r.rev + 1, updated_at = now() where id = p_id returning * into r;
  elsif p_to = 'archived' and r.status <> 'archived' then
    update public.activity_programs set status = 'archived', send_at = null, rev = r.rev + 1, updated_at = now() where id = p_id returning * into r;
  elsif p_to = 'restore' and r.status = 'archived' then
    update public.activity_programs set status = case when r.activated_at is null then 'draft' else 'active' end, rev = r.rev + 1, updated_at = now() where id = p_id returning * into r;
  elsif p_to = 'resume' and r.hold is not null then
    update public.activity_programs set hold = null, rev = r.rev + 1, updated_at = now() where id = p_id returning * into r;
    if r.status = 'active' then
      perform public.activity_note(r.client_id, 'piani', 'atp_resume', 'puoi riprendere «' || r.title || '»', 'Il coach ha riaperto le sedute.', '/#guidate?n=ga-' || r.id, 'gares:' || r.id || ':' || r.rev);
    end if;
  else raise exception 'activity_status'; end if;
  return r;
end $$;

-- decisione sulla settimana p_week: salva le sedute nuove, apre la settimana dopo e lo dice al cliente. Con 'stop' non apre niente
create or replace function public.activity_decide(p_id uuid, p_rev integer, p_week integer, p_dec jsonb, p_prog jsonb, p_sessions jsonb)
returns public.activity_programs language plpgsql security definer set search_path = public as $$
declare r public.activity_programs; k text := p_dec ->> 'kind'; pid bigint;
begin
  r := public.activity_save(p_id, p_rev, null, p_prog, p_sessions);
  if coalesce(p_rev, 0) = 0 or r.status <> 'active' then raise exception 'activity_status'; end if;
  if p_week < 1 or p_week > r.open then raise exception 'activity_status'; end if;
  if k <> 'stop' and r.hold is not null then raise exception 'activity_hold'; end if;
  insert into public.activity_progression_proposals (program_id, client_id, pro_id, week, kind, proposed, pct, why, data, status, decided_at)
    values (p_id, r.client_id, r.pro_id, p_week, k, p_dec ->> 'proposed', (p_dec ->> 'pct')::numeric, coalesce(p_dec ->> 'why', ''), coalesce(p_dec -> 'data', '{}'::jsonb), 'approved', now()) returning id into pid;
  if k = 'stop' then
    update public.activity_programs set hold = coalesce(hold, jsonb_build_object('at', now(), 'by', 'coach')) where id = p_id returning * into r;
  else
    update public.activity_programs set open = greatest(open, least(p_week + 1, weeks)) where id = p_id returning * into r;
  end if;
  perform public.activity_note(r.client_id, 'piani', 'atp_step', case when k = 'stop' then 'ha messo in pausa «' || r.title || '»' else 'ha aggiornato «' || r.title || '»' end,
    case when k = 'stop' then 'Leggi cosa fare adesso.' else 'Il prossimo passo è pronto, con il motivo.' end, '/#guidate?n=ga-' || r.id, 'gadec:' || pid);
  return r;
end $$;

-- fine seduta del cliente. Scrive il resoconto, la riga in Attività, il test; se c'è un dolore da fermarsi blocca il programma e avvisa il coach
create or replace function public.activity_log_save(p jsonb) returns public.activity_logs language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g public.activity_programs; s public.activity_sessions; l public.activity_logs; o public.activity_logs; st boolean; nm text; aid bigint; ex jsonb; done boolean; mt jsonb := coalesce(p -> 'metrics', '{}'::jsonb);
begin
  if me is null or public.viewas_ro() then raise exception 'activity_denied'; end if;
  select * into g from public.activity_programs where id = (p ->> 'program')::uuid and client_id = me and status = 'active' for update;
  if g.id is null then raise exception 'activity_denied'; end if;
  select * into s from public.activity_sessions where program_id = g.id and sid = p ->> 'sid' and week <= g.open;
  if s.sid is null then raise exception 'activity_denied'; end if;
  select * into o from public.activity_logs where program_id = g.id and sid = s.sid;
  if o.id is not null and o.id <> (p ->> 'id')::uuid then return o; end if; -- già registrata da un altro dispositivo: vale la prima
  st := coalesce(p ->> 'status', '') <> 'skipped' and (jsonb_array_length(case when jsonb_typeof(p -> 'red') = 'array' then p -> 'red' else '[]'::jsonb end) > 0
    or coalesce((p ->> 'pain')::int, 0) >= 6 or (coalesce((p ->> 'pain')::int, 0) > 0 and p ->> 'pain_kind' = 'new'));
  if (p ->> 'day')::date > (now() at time zone 'Europe/Rome')::date + 1 then raise exception 'activity_day'; end if;
  insert into public.activity_logs (id, program_id, client_id, sid, week, day, status, started_at, ended_at, min, rpe, feel, pain, pain_kind, pain_site, red, tech, energy, note, media, segs, metrics, target, stop)
  values ((p ->> 'id')::uuid, g.id, me, s.sid, s.week, (p ->> 'day')::date, p ->> 'status', (p ->> 'started_at')::timestamptz, (p ->> 'ended_at')::timestamptz, (p ->> 'min')::numeric, (p ->> 'rpe')::numeric,
    p ->> 'feel', (p ->> 'pain')::int, p ->> 'pain_kind', p ->> 'pain_site', coalesce(p -> 'red', '[]'::jsonb), (p ->> 'tech')::int, (p ->> 'energy')::int, p ->> 'note', coalesce(p -> 'media', '[]'::jsonb),
    coalesce(p -> 'segs', '[]'::jsonb), mt, jsonb_build_object('title', s.title, 'data', s.data), st)
  on conflict (id) do update set day = excluded.day, status = excluded.status, min = excluded.min, rpe = excluded.rpe, feel = excluded.feel, pain = excluded.pain, pain_kind = excluded.pain_kind, pain_site = excluded.pain_site,
    red = excluded.red, tech = excluded.tech, energy = excluded.energy, note = excluded.note, media = excluded.media, metrics = excluded.metrics, stop = activity_logs.stop or excluded.stop, seen_at = null, updated_at = now()
    where activity_logs.client_id = me
  returning * into l;
  if l.id is null then raise exception 'activity_denied'; end if;

  -- la stessa seduta in Attività, così conta con le altre e non si segna due volte. extra.run è il formato del cronometro: activity.js la riconosce se arriva anche dall'orologio
  if l.status <> 'skipped' and coalesce(l.min, 0) >= 1 then
    ex := jsonb_build_object('atp', jsonb_build_object('p', g.id, 's', s.sid));
    if l.started_at is not null and l.ended_at is not null then ex := ex || jsonb_build_object('run', jsonb_build_object('end', l.ended_at, 'pause', greatest(0, round(extract(epoch from l.ended_at - l.started_at) - l.min * 60)))); end if;
    insert into public.activities (client_id, day, start_at, type, name, min, km, intensity, avg_hr, steps, note, extra, source, ext_id)
    values (me, l.day, l.started_at, g.act_type, left(s.title, 80), round(l.min), (mt ->> 'km')::numeric, case when l.rpe >= 1 then round(l.rpe) end, (mt ->> 'hr')::numeric, (mt ->> 'steps')::numeric::int, left(coalesce(l.note, ''), 2000), ex, 'manual', 'atp:' || l.id)
    on conflict (client_id, source, ext_id) do update set day = excluded.day, min = excluded.min, km = excluded.km, intensity = excluded.intensity, avg_hr = excluded.avg_hr, steps = excluded.steps, note = excluded.note
    returning id into aid;
    update public.activity_logs set activity_id = aid where id = l.id returning * into l;
  end if;

  if jsonb_typeof(p -> 'bench') = 'object' and s.data -> 'bench' ->> 'proto' is not null and l.status in ('done', 'partial') then
    insert into public.activity_benchmarks (program_id, client_id, log_id, proto, week, day, vals) values (g.id, me, l.id, s.data -> 'bench' ->> 'proto', s.week, l.day, p -> 'bench')
    on conflict (log_id) do update set vals = excluded.vals, day = excluded.day;
  end if;

  select coalesce(nullif(btrim(name), ''), 'Un cliente') into nm from public.profiles where id = me;
  if l.stop and not coalesce(o.stop, false) then
    update public.activity_programs set hold = jsonb_build_object('at', now(), 'by', 'pain', 'log', l.id, 'sid', s.sid, 'week', s.week) where id = g.id;
    perform public.activity_note(g.pro_id, 'dolore', 'atp_stop', nm || ': dolore da valutare', '«' || s.title || '», ' || case when jsonb_array_length(l.red) > 0 then 'segnale di allarme, aprilo subito. Dolore ' || coalesce(l.pain, 0) || '/10' else 'dolore ' || coalesce(l.pain, 0) || '/10' end || coalesce(', ' || nullif(l.pain_site, ''), '') || '. Le sedute sono ferme finché non decidi.', '/#guidate?n=ga-' || g.id, 'gastop:' || l.id);
  end if;
  done := not exists (select 1 from public.activity_sessions x where x.program_id = g.id and x.week = s.week and not exists (select 1 from public.activity_logs y where y.program_id = g.id and y.sid = x.sid));
  if done and not l.stop and s.week = g.open then
    perform public.activity_note(g.pro_id, 'allenamenti', 'atp_week', nm || ': settimana ' || s.week || ' completata', '«' || g.title || '»: guarda gli esiti e decidi il passo dopo.', '/#guidate?n=ga-' || g.id, 'gaweek:' || g.id || ':' || s.week);
  end if;
  return l;
end $$;

create or replace function public.activity_seen(p_id uuid) returns void language sql security definer set search_path = public as $$
  update public.activity_logs l set seen_at = now() from public.activity_programs p where l.program_id = p_id and p.id = p_id and p.pro_id = auth.uid() and l.seen_at is null and not public.viewas_ro();
$$;

-- invii programmati: un programma che non parte non ferma gli altri
create or replace function public.activity_tick() returns integer language plpgsql security definer set search_path = public as $$
declare x record; n int := 0;
begin
  for x in select id from public.activity_programs where send_at is not null and send_at <= now() and status = 'draft' and signed_at is not null order by send_at limit 50 loop
    begin perform public.activity_go(x.id); n := n + 1; exception when others then raise warning 'activity_tick %: %', x.id, sqlerrm; end;
  end loop;
  return n;
end $$;

revoke execute on function public.activity_note(uuid, text, text, text, text, text, text), public.activity_keep(uuid, text), public.activity_go(uuid), public.activity_tick() from public, anon, authenticated;
revoke execute on function public.activity_save(uuid, integer, uuid, jsonb, jsonb), public.activity_sign(uuid, integer, text, timestamptz, integer), public.activity_state(uuid, integer, text),
  public.activity_decide(uuid, integer, integer, jsonb, jsonb, jsonb), public.activity_log_save(jsonb), public.activity_seen(uuid) from public, anon;
grant execute on function public.activity_save(uuid, integer, uuid, jsonb, jsonb), public.activity_sign(uuid, integer, text, timestamptz, integer), public.activity_state(uuid, integer, text),
  public.activity_decide(uuid, integer, integer, jsonb, jsonb, jsonb), public.activity_log_save(jsonb), public.activity_seen(uuid) to authenticated;

alter table public.activity_templates enable row level security;
alter table public.activity_programs enable row level security;
alter table public.activity_sessions enable row level security;
alter table public.activity_logs enable row level security;
alter table public.activity_benchmarks enable row level security;
alter table public.activity_progression_proposals enable row level security;
alter table public.activity_history enable row level security;

do $p$
declare t text; x record;
begin
  for x in select * from (values
    ('activity_templates', 'attività guidate modelli: solo del coach', 'for all to authenticated using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()) and exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role = ''pro''))'),
    ('activity_programs', 'attività guidate: il coach vede le sue', 'for select to authenticated using (pro_id = (select auth.uid()))'),
    ('activity_programs', 'attività guidate: il cliente vede solo quelle firmate', 'for select to authenticated using (client_id = (select auth.uid()) and activated_at is not null and status <> ''draft'')'),
    ('activity_sessions', 'attività guidate sedute: cliente solo settimane aperte', 'for select to authenticated using (exists (select 1 from public.activity_programs v where v.id = program_id and (v.pro_id = (select auth.uid()) or week <= v.open)))'),
    ('activity_logs', 'attività guidate esiti: cliente e coach', 'for select to authenticated using (client_id = (select auth.uid()) or exists (select 1 from public.activity_programs v where v.id = program_id and v.pro_id = (select auth.uid())))'),
    ('activity_benchmarks', 'attività guidate test: cliente e coach', 'for select to authenticated using (client_id = (select auth.uid()) or exists (select 1 from public.activity_programs v where v.id = program_id and v.pro_id = (select auth.uid())))'),
    ('activity_progression_proposals', 'attività guidate decisioni: coach tutte', 'for select to authenticated using (pro_id = (select auth.uid()))'),
    ('activity_progression_proposals', 'attività guidate decisioni: il cliente solo le approvate', 'for select to authenticated using (client_id = (select auth.uid()) and status = ''approved'' and exists (select 1 from public.activity_programs v where v.id = program_id))'),
    ('activity_history', 'attività guidate storico: solo coach', 'for select to authenticated using (exists (select 1 from public.activity_programs v where v.id = program_id and v.pro_id = (select auth.uid())))')
  ) v(tab, nome, regola) loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = x.tab and policyname = x.nome) then
      execute format('create policy %I on public.%I %s', x.nome, x.tab, x.regola);
    end if;
  end loop;
  -- «Vedi come il cliente» resta in sola lettura (stesse regole di viewas-step60.sql). Sulle altre tabelle nessuno scrive direttamente
  t := 'activity_templates';
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'viewas_ro_ins') then
    execute format('create policy viewas_ro_ins on public.%I as restrictive for insert to public with check (not public.viewas_ro())', t); end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'viewas_ro_upd') then
    execute format('create policy viewas_ro_upd on public.%I as restrictive for update to public using (not public.viewas_ro()) with check (not public.viewas_ro())', t); end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'viewas_ro_del') then
    execute format('create policy viewas_ro_del on public.%I as restrictive for delete to public using (not public.viewas_ro())', t); end if;
end $p$;

revoke all on public.activity_templates, public.activity_programs, public.activity_sessions, public.activity_logs, public.activity_benchmarks, public.activity_progression_proposals, public.activity_history from anon, authenticated;
grant select, insert, update, delete on public.activity_templates to authenticated;
grant select on public.activity_programs, public.activity_sessions, public.activity_logs, public.activity_benchmarks, public.activity_progression_proposals, public.activity_history to authenticated;

do $c$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'activity_tick') then
      perform cron.schedule('activity_tick', '1-59/5 * * * *', 'select public.activity_tick()');
    end if;
  end if;
end $c$;

-- verifica: 7 tabelle, 12 regole
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('activity_templates','activity_programs','activity_sessions','activity_logs','activity_benchmarks','activity_progression_proposals','activity_history')) as tabelle,
       (select count(*) from pg_policies where schemaname = 'public' and tablename in ('activity_templates','activity_programs','activity_sessions','activity_logs','activity_benchmarks','activity_progression_proposals','activity_history')) as regole;
