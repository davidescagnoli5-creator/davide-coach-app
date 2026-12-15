-- Step 55 · Gamification condivisa nella community (15/12/2026)
-- 50 livelli in 5 categorie, livello di partenza calcolato sulle prime 4 settimane del percorso (storico Coach Plus compreso)
-- su più fattori (allenamento, salute con consenso, organizzazione, costanza), crescita = livello attuale - livello di partenza.
-- Traguardi (gami_events) visibili nella community solo per chi sceglie di mostrarsi (profiles.prefs.gami = true),
-- complimenti (gami_cheers) e commenti (gami_comments), avvisi nel centro notifiche + push.
-- Solo aggiunte: nessun DROP, nessun dato cancellato. Si può rilanciare (create if not exists / or replace / on conflict).

-- ---------- funzioni di base ----------
create or replace function public.gami_num(t text) returns numeric language sql immutable as $$
  select case when t ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' then t::numeric end $$;
create or replace function public.gami_xp(l int) returns int language sql immutable as $$ select (20 * power(greatest(l, 1) - 1, 2))::int $$;
create or replace function public.gami_lv(x int) returns int language sql immutable as $$ select least(50, floor(sqrt(greatest(x, 0) / 20.0))::int + 1) $$;
create or replace function public.gami_tier(l int) returns text language sql immutable as $$
  select (array['Fondamenta','Ritmo','Costanza','Padronanza','Leggenda'])[least(5, (greatest(l, 1) - 1) / 10 + 1)] $$;
create or replace function public.gami_clamp(v numeric) returns numeric language sql immutable as $$ select case when v is null then null else greatest(0, least(100, v)) end $$;

-- chi ha scelto di mostrarsi (e partecipa alla community)
create or replace function public.gami_public(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce((prefs->>'gami')::boolean, false) and coalesce((prefs->>'community')::boolean, false) from public.profiles where id = u), false) $$;
grant execute on function public.gami_public(uuid) to authenticated;
-- chi può vedere i traguardi di u (pro = coach di u): lui, il suo coach, i clienti dello stesso coach in community se u si mostra
create or replace function public.gami_can_see(u uuid, pro uuid) returns boolean language sql stable security definer set search_path = public as $$
  select u = auth.uid() or (pro is not null and pro = auth.uid())
      or (pro is not null and pro = public.my_pro() and public.community_on() and public.gami_public(u)) $$;
grant execute on function public.gami_can_see(uuid, uuid) to authenticated;

-- ---------- tabelle ----------
create table if not exists public.gami_scores (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  start_date date, start_auto int not null default 1, start_override int check (start_override between 1 and 50),
  start_lvl int not null default 1, lvl int not null default 1, xp int not null default 0, path_xp int not null default 0, week_xp int not null default 0,
  f_start jsonb not null default '{}', f_now jsonb not null default '{}', parts jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.gami_scores enable row level security;
do $$ begin
  if not exists (select 1 from pg_policy where polrelid = 'public.gami_scores'::regclass and polname = 'gami: punteggio mio o dei miei clienti') then
    create policy "gami: punteggio mio o dei miei clienti" on public.gami_scores for select to authenticated using (user_id = (select auth.uid()) or pro_id = (select auth.uid()));
  end if; end $$;
grant select on public.gami_scores to authenticated;

create table if not exists public.gami_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('level', 'tier', 'badge', 'bonus', 'start')),
  code text not null default '', title text not null default '', emoji text not null default '🏆',
  lvl int, quiet boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, kind, code)
);
create index if not exists gami_events_pro on public.gami_events (pro_id, created_at desc);
alter table public.gami_events enable row level security;
do $$ begin
  if not exists (select 1 from pg_policy where polrelid = 'public.gami_events'::regclass and polname = 'gami: traguardi visibili') then
    create policy "gami: traguardi visibili" on public.gami_events for select to authenticated using (public.gami_can_see(user_id, pro_id));
  end if; end $$;
grant select on public.gami_events to authenticated;

create table if not exists public.gami_cheers (
  event_id bigint not null references public.gami_events(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👏', '🔥', '💪', '🎉', '❤️')),
  name text not null default '',
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, emoji)
);
alter table public.gami_cheers enable row level security;
create table if not exists public.gami_comments (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.gami_events(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null default '', body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists gami_comments_ev on public.gami_comments (event_id);
alter table public.gami_comments enable row level security;

create or replace function public.gami_ev_ok(e bigint, writing boolean) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.gami_events g where g.id = e and public.gami_can_see(g.user_id, g.pro_id))
    and (not writing or not exists (select 1 from public.coach_clients c where c.client_id = auth.uid() and c.com_ban)) $$;
grant execute on function public.gami_ev_ok(bigint, boolean) to authenticated;
do $$ begin
  if not exists (select 1 from pg_policy where polrelid = 'public.gami_cheers'::regclass and polname = 'gami: vedo i complimenti') then
    create policy "gami: vedo i complimenti" on public.gami_cheers for select to authenticated using (public.gami_ev_ok(event_id, false));
    create policy "gami: faccio i complimenti" on public.gami_cheers for insert to authenticated with check (user_id = (select auth.uid()) and public.gami_ev_ok(event_id, true)
      and not exists (select 1 from public.gami_events g where g.id = event_id and g.user_id = (select auth.uid())));
    create policy "gami: tolgo i miei complimenti" on public.gami_cheers for delete to authenticated using (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policy where polrelid = 'public.gami_comments'::regclass and polname = 'gami: vedo i commenti') then
    create policy "gami: vedo i commenti" on public.gami_comments for select to authenticated using (public.gami_ev_ok(event_id, false));
    create policy "gami: commento" on public.gami_comments for insert to authenticated with check (user_id = (select auth.uid()) and public.gami_ev_ok(event_id, true));
    create policy "gami: cancello commento mio o del mio cliente" on public.gami_comments for delete to authenticated using (user_id = (select auth.uid())
      or exists (select 1 from public.gami_events g where g.id = event_id and g.pro_id = (select auth.uid())));
  end if; end $$;
grant select, insert, delete on public.gami_cheers, public.gami_comments to authenticated;

-- ---------- fattori (0-100) su un periodo ----------
create or replace function public.gami_factors(u uuid, a date, b date, hc boolean) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  days int := greatest(1, b - a + 1); wk numeric := greatest(1, (b - a + 1) / 7.0);
  nw int; vo numeric; slp numeric; stp numeric; rhr numeric; hrv numeric; asg int; dn int; dd int; td int; aw int;
  perf numeric; hl numeric; org numeric; cons numeric; hs numeric[] := '{}';
begin
  select count(*) into nw from public.workout_logs where client_id = u and done_at::date between a and b;
  select avg(public.gami_num(data->>'vo2max')), avg(public.gami_num(data->>'sleepMin')), avg(public.gami_num(data->>'steps')),
         avg(coalesce(public.gami_num(data->>'rhr'), public.gami_num(data->>'restingHr'))), avg(public.gami_num(data->>'hrv')), count(*)
    into vo, slp, stp, rhr, hrv, td from public.health_days where client_id = u and day between a and b;
  if nw > 0 or vo is not null then
    perf := case when vo is not null and hc then 0.65 * least(1, nw / wk / 4) * 100 + 0.35 * public.gami_clamp((vo - 25) / 30 * 100) else least(1, nw / wk / 4) * 100 end;
  end if;
  if hc then
    if slp > 0 then hs := hs || (case when slp between 420 and 540 then 100 else public.gami_clamp(100 - abs(slp - case when slp < 420 then 420 else 540 end) / 1.8) end); end if;
    if stp > 0 then hs := hs || least(100, stp / 100); end if;
    if rhr > 0 then hs := hs || public.gami_clamp((80 - rhr) / 30 * 100); end if;
    if hrv > 0 then hs := hs || public.gami_clamp((hrv - 20) / 60 * 100); end if;
    if array_length(hs, 1) > 0 then select avg(x) into hl from unnest(hs) x; end if;
  end if;
  select count(*), count(*) filter (where status = 'done') into asg, dn from public.form_assign
    where client_id = u and status <> 'draft' and coalesce(due_date, created_at::date) between a and b;
  select count(distinct day) into dd from public.food_diary where client_id = u and day between a and b;
  if asg > 0 then org := 100 * (0.6 * dn::numeric / asg + 0.4 * least(1, (dd + td) / (days * 0.6)));
  elsif dd + td > 0 then org := 100 * least(1, (dd + td) / (days * 0.6)); end if;
  select count(*) into aw from (
    select date_trunc('week', x) w from (select done_at x from public.workout_logs where client_id = u and done_at::date between a and b
      union all select done_at from public.form_assign where client_id = u and status = 'done' and done_at::date between a and b) q group by 1) z;
  if nw + coalesce(dn, 0) > 0 then cons := 100 * least(1, aw / ceil(wk)); end if;
  return jsonb_strip_nulls(jsonb_build_object('perf', round(perf), 'health', round(hl), 'org', round(org), 'cons', round(cons), 'wk_workouts', round(nw / wk, 1)));
end $$;

create or replace function public.gami_score(f jsonb) returns numeric language sql immutable as $$
  select coalesce(sum(v * w) / nullif(sum(w), 0), 0) from (values
    ((f->>'perf')::numeric, 0.30), ((f->>'health')::numeric, 0.25), ((f->>'org')::numeric, 0.25), ((f->>'cons')::numeric, 0.20)) t(v, w) where v is not null $$;
-- punteggio di partenza: media pesata dei fattori presenti, ridotta se mancano dati (la salute conta solo con il consenso)
create or replace function public.gami_score2(f jsonb, hc boolean) returns numeric language sql immutable as $$
  select coalesce(sum(v * w) / nullif(sum(w), 0), 0) * (0.4 + 0.6 * coalesce(sum(w), 0) / (case when hc then 1.0 else 0.75 end))
  from (values ((f->>'perf')::numeric, 0.30), ((f->>'health')::numeric, case when hc then 0.25 end), ((f->>'org')::numeric, 0.25), ((f->>'cons')::numeric, 0.20)) t(v, w)
  where v is not null and w is not null $$;

-- ---------- ricalcolo di un cliente ----------
create or replace function public.gami_recalc(u uuid) returns int language plpgsql security definer set search_path = public as $$
declare
  p record; old record; st date; hc boolean; f0 jsonb; f1 jsonb; s0 numeric; sa int; sl int;
  x_w int; x_c int; x_d int; x_h int; x_ph int; x_wk int; x_st int; x_imp int; x_load int; x_pts int; pathx int; tot int; lv int; wkx int;
  c_w int; c_ck int; c_ph int; best int; c_ch int; c_rc int; c_note int; c_com int; c_bon int; has_ph1 boolean; has_half boolean;
  isnew boolean; q boolean; frozen boolean;
begin
  select id, pro_id, role, created_at into p from public.profiles where id = u;
  if p.id is null or p.role = 'pro' then return null; end if;
  select * into old from public.gami_scores where user_id = u;
  isnew := old.user_id is null;
  -- partenza = primo allenamento o check compilato (storico Coach Plus compreso); poi primi dati salute, inizio del percorso, iscrizione
  st := coalesce(least((select min(done_at)::date from public.workout_logs where client_id = u),
                       (select min(done_at)::date from public.form_assign where client_id = u and status = 'done')),
                 (select min(day) from public.health_days where client_id = u),
                 (select min(start_date) from public.client_records where client_id = u), p.created_at::date);
  hc := coalesce((select granted from public.consents where user_id = u and kind = 'health' order by created_at desc limit 1), false);
  -- la partenza si fissa dopo le prime 4 settimane: da lì in poi ogni salita è crescita del percorso
  frozen := not isnew and old.start_date = st and coalesce((old.parts->>'start_frozen')::boolean, false);
  if frozen then f0 := old.f_start; sa := old.start_auto;
  else
    f0 := public.gami_factors(u, st, st + 27, hc);
    s0 := public.gami_score2(f0, hc);
    sa := 1 + round(19 * power(s0 / 100, 1.25))::int;
  end if;
  f1 := public.gami_factors(u, greatest(st, current_date - 27), current_date, hc);
  sl := coalesce(old.start_override, sa);

  -- percorso (dalla partenza a oggi)
  select count(*) into c_w from public.workout_logs where client_id = u;
  x_w := c_w * 20;
  select coalesce(sum(case when kind = 'check' and (cadence = 'daily' or period_key like 'CP:H:%') then 2 when kind = 'check' then 15 else 10 end), 0),
         count(*) filter (where kind = 'check') into x_c, c_ck from public.form_assign where client_id = u and status = 'done';
  select count(distinct day) * 8 into x_d from public.food_diary where client_id = u;
  select count(*) * 2 into x_h from public.health_days where client_id = u;
  select count(distinct coalesce(taken_on, created_at::date)) into c_ph from public.progress_photos where client_id = u;
  x_ph := c_ph * 10;
  -- settimane attive e serie (settimane consecutive)
  with w as (select distinct date_trunc('week', x)::date w from (select done_at x from public.workout_logs where client_id = u
               union all select done_at from public.form_assign where client_id = u and status = 'done') q where x is not null),
       g as (select w, w - (row_number() over (order by w) * 7)::int grp from w),
       r as (select w, row_number() over (partition by grp order by w) k, count(*) over (partition by grp) n from g)
  select count(*) * 15, coalesce(sum(2 * least(k, 10)), 0), coalesce(max(n), 0) into x_wk, x_st, best from r;
  -- miglioramento dei fattori rispetto all'inizio (mai negativo)
  x_imp := coalesce((select sum(greatest(0, (f1->>k)::numeric - (f0->>k)::numeric)) from unnest(array['perf','health','org','cons']) k
                     where f1 ? k and f0 ? k), 0)::int * 12;
  -- aumento dei carichi: esercizi con 1RM stimato più alto nelle ultime 4 settimane rispetto alle prime 4
  with s1 as (select l.done_at::date d, (e->>'ex') ex, max(coalesce(public.gami_num(z->>'load'), 0) * (1 + coalesce(public.gami_num(z->>'reps'), 0) / 30.0)) v
             from public.workout_logs l, jsonb_array_elements(case when jsonb_typeof(l.data) = 'array' then l.data else '[]' end) e,
                  jsonb_array_elements(case when jsonb_typeof(e->'sets') = 'array' then e->'sets' else '[]' end) z
             where l.client_id = u and jsonb_typeof(e) = 'object' and e ? 'ex' and jsonb_typeof(z) = 'object' group by 1, 2),
       m as (select ex, max(v) filter (where d <= st + 27) a, max(v) filter (where d > greatest(st + 27, current_date - 28)) b from s1 group by ex)
  select (count(*) filter (where b > a * 1.02) * 100.0 / nullif(count(*), 0))::int into x_load from m where a > 0 and b is not null;
  x_load := coalesce(x_load, 0) * 15;
  -- punti dell'app che non si ricalcolano dai dati (community, mappa, premi del coach, complimenti)
  select coalesce(sum(pts), 0), count(*) filter (where kind = 'community' and ref like 'gc%'), count(*) filter (where kind = 'map_note'),
         count(*) filter (where kind = 'community' and ref not like 'gc%'), count(*) filter (where kind = 'bonus'),
         bool_or(kind = 'badge' and ref = 'phase1'), bool_or(kind = 'badge' and ref = 'half')
    into x_pts, c_ch, c_note, c_com, c_bon, has_ph1, has_half
    from public.points where user_id = u and kind not in ('workout', 'checkin', 'diary', 'streak');
  select count(*) into c_rc from public.gami_cheers x join public.gami_events e on e.id = x.event_id where e.user_id = u;
  pathx := x_w + x_c + x_d + x_h + x_ph + x_wk + x_st + x_imp + x_load + x_pts;
  tot := public.gami_xp(sl) + pathx;
  lv := greatest(sl, public.gami_lv(tot));
  -- ultimi 7 giorni (classifica della settimana)
  wkx := (select count(*) * 20 from public.workout_logs where client_id = u and done_at > now() - interval '7 days')
       + (select coalesce(sum(case when kind = 'check' and (cadence = 'daily' or period_key like 'CP:H:%') then 2 when kind = 'check' then 15 else 10 end), 0) from public.form_assign where client_id = u and status = 'done' and done_at > now() - interval '7 days')
       + (select count(distinct day) * 8 from public.food_diary where client_id = u and day > current_date - 7)
       + (select count(*) * 2 from public.health_days where client_id = u and day > current_date - 7)
       + (select count(*) * 10 from public.progress_photos where client_id = u and created_at > now() - interval '7 days')
       + (select coalesce(sum(pts), 0) from public.points where user_id = u and kind not in ('workout', 'checkin', 'diary', 'streak') and created_at > now() - interval '7 days');

  insert into public.gami_scores as g (user_id, pro_id, start_date, start_auto, start_lvl, lvl, xp, path_xp, week_xp, f_start, f_now, parts, updated_at)
  values (u, p.pro_id, st, sa, sl, lv, tot, pathx, wkx, f0, f1, jsonb_build_object('workout', x_w, 'check', x_c, 'diary', x_d, 'health', x_h, 'photo', x_ph,
          'weeks', x_wk, 'streak', x_st, 'improve', x_imp, 'load', x_load, 'app', x_pts, 'best_streak', best, 'health_consent', hc,
          'start_frozen', current_date > st + 28), now())
  on conflict (user_id) do update set pro_id = excluded.pro_id, start_date = excluded.start_date, start_auto = excluded.start_auto,
    start_lvl = coalesce(g.start_override, excluded.start_auto), lvl = excluded.lvl, xp = excluded.xp, path_xp = excluded.path_xp, week_xp = excluded.week_xp,
    f_start = excluded.f_start, f_now = excluded.f_now, parts = excluded.parts, updated_at = now();

  -- traguardi: al primo calcolo restano silenziosi (storico), poi ogni novità va nella community
  q := isnew;
  insert into public.gami_events as ge (user_id, pro_id, kind, code, title, emoji, lvl, quiet)
    values (u, p.pro_id, 'start', 'start', 'Livello di partenza ' || sl || ' · ' || public.gami_tier(sl), '🚩', sl, true)
    on conflict (user_id, kind, code) do update set title = excluded.title, lvl = excluded.lvl where ge.lvl is distinct from excluded.lvl;
  if not isnew and lv > old.lvl then
    insert into public.gami_events (user_id, pro_id, kind, code, title, emoji, lvl, quiet)
      values (u, p.pro_id, 'level', 'l' || lv, 'Livello ' || lv || ' · ' || public.gami_tier(lv) || ' (+' || (lv - sl) || ' dalla partenza)', '⭐', lv, false) on conflict do nothing;
    if public.gami_tier(lv) <> public.gami_tier(old.lvl) then
      insert into public.gami_events (user_id, pro_id, kind, code, title, emoji, lvl, quiet)
        values (u, p.pro_id, 'tier', 't' || ((lv - 1) / 10 + 1), 'Nuova categoria: ' || public.gami_tier(lv), '🏅', lv, false) on conflict do nothing;
    end if;
  end if;
  insert into public.gami_events (user_id, pro_id, kind, code, title, emoji, lvl, quiet)
  select u, p.pro_id, 'badge', b.code, b.title, b.emoji, lv, q from (values
    ('w1', 'Primo allenamento', '🏋️', c_w >= 1), ('w10', '10 allenamenti', '🔟', c_w >= 10), ('w50', '50 allenamenti', '🏆', c_w >= 50),
    ('w100', '100 allenamenti', '💯', c_w >= 100), ('w250', '250 allenamenti', '🦾', c_w >= 250),
    ('ck1', 'Primo check-in', '📋', c_ck >= 1), ('ck25', '25 check-in', '🗂️', c_ck >= 25), ('ck100', '100 check-in', '📚', c_ck >= 100),
    ('st4', '4 settimane di fila', '🔥', best >= 4), ('st12', '12 settimane di fila', '🌋', best >= 12), ('st26', '6 mesi senza fermarsi', '☄️', best >= 26),
    ('ph1', 'Prima foto dei progressi', '📸', c_ph >= 1), ('ph10', '10 foto dei progressi', '🖼️', c_ph >= 10),
    ('phase1', 'Prima fase completata', '🗺️', coalesce(has_ph1, false)), ('half', 'Metà percorso', '⛰️', coalesce(has_half, false)),
    ('n1', 'Ha detto la sua', '💬', c_note >= 1), ('cm5', 'Voce della community', '🤝', c_com >= 5), ('bn', 'Premiato dal coach', '⭐', c_bon >= 1),
    ('ch10', 'Motivatore: 10 complimenti fatti', '👏', c_ch >= 10), ('rc10', 'Ispirazione: 10 complimenti ricevuti', '🌟', c_rc >= 10),
    ('g5', '+5 livelli dalla partenza', '📈', lv - sl >= 5), ('g10', '+10 livelli dalla partenza', '🚀', lv - sl >= 10), ('g20', '+20 livelli dalla partenza', '🌠', lv - sl >= 20)
  ) b(code, title, emoji, ok) where b.ok
  on conflict (user_id, kind, code) do nothing;
  return lv;
end $$;
revoke execute on function public.gami_recalc(uuid) from public, anon, authenticated;

-- il cliente aggiorna il suo punteggio all'apertura (al massimo ogni 2 minuti), il coach quello di un suo cliente
create or replace function public.gami_refresh(u uuid default null) returns int language plpgsql security definer set search_path = public as $$
declare t uuid := coalesce(u, auth.uid());
begin
  if t <> auth.uid() and not public.is_my_client(t) then return null; end if;
  if exists (select 1 from public.gami_scores where user_id = t and updated_at > now() - interval '2 minutes') then return (select lvl from public.gami_scores where user_id = t); end if;
  return public.gami_recalc(t);
end $$;
grant execute on function public.gami_refresh(uuid) to authenticated;

-- il coach corregge il livello di partenza (null = automatico)
create or replace function public.gami_set_start(u uuid, l int) returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.is_my_client(u) then raise exception 'non è un tuo cliente'; end if;
  if l is not null and (l < 1 or l > 50) then raise exception 'livello fra 1 e 50'; end if;
  perform public.gami_recalc(u);
  update public.gami_scores set start_override = l where user_id = u;
  return public.gami_recalc(u);
end $$;
grant execute on function public.gami_set_start(uuid, int) to authenticated;

-- ---------- classifica e feed ----------
create or replace function public.gami_board() returns table (user_id uuid, name text, avatar text, lvl int, start_lvl int, xp int, week_xp int, badges int, visible boolean, me boolean)
language sql stable security definer set search_path = public as $$
  with m as (select auth.uid() id, (select role from public.profiles where id = auth.uid()) role, public.my_pro() pro, public.community_on() con)
  select s.user_id, p.name, coalesce(p.avatar_url, ''), s.lvl, s.start_lvl, s.xp, s.week_xp,
         (select count(*)::int from public.gami_events e where e.user_id = s.user_id and e.kind = 'badge'), public.gami_public(s.user_id), s.user_id = m.id
  from public.gami_scores s join public.profiles p on p.id = s.user_id, m
  where p.deleted_at is null and (s.user_id = m.id or (m.role = 'pro' and p.pro_id = m.id)
    or (m.role <> 'pro' and m.pro is not null and p.pro_id = m.pro and m.con and public.gami_public(s.user_id)))
  order by s.lvl desc, s.xp desc $$;
grant execute on function public.gami_board() to authenticated;

create or replace function public.gami_feed(p_user uuid default null, p_limit int default 60)
returns table (id bigint, user_id uuid, name text, avatar text, kind text, code text, title text, emoji text, lvl int, start_lvl int, quiet boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.user_id, p.name, coalesce(p.avatar_url, ''), e.kind, e.code, e.title, e.emoji, e.lvl, s.start_lvl, e.quiet, e.created_at
  from public.gami_events e join public.profiles p on p.id = e.user_id left join public.gami_scores s on s.user_id = e.user_id
  where public.gami_can_see(e.user_id, e.pro_id) and (p_user is null or e.user_id = p_user) and (p_user is not null or not e.quiet)
  order by e.created_at desc, e.id desc limit least(greatest(coalesce(p_limit, 60), 1), 300) $$;
grant execute on function public.gami_feed(uuid, int) to authenticated;

-- ---------- avvisi (centro notifiche + push) ----------
create or replace function public.gami_notify(u uuid, t text, b text, r text) returns void language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  insert into public.notifications (user_id, title, body, url, category, type, ref) values (u, t, b, '/#community', 'community', 'gami', r) returning id into nid;
  begin
    perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
      body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', nid), headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
  exception when others then null; end;
exception when others then null; -- un avviso fallito non blocca mai il resto
end $$;

create or replace function public.gami_after_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.quiet then perform public.gami_notify(new.user_id, new.emoji || ' ' || case when new.kind = 'badge' then 'Nuovo badge: ' else '' end || new.title,
    'Lo vede la community' || case when public.gami_public(new.user_id) then ': arriveranno i complimenti.' else ' solo se scegli di mostrare i tuoi traguardi.' end, 'gami:' || new.id); end if;
  return null;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'gami_events_notify') then
    create trigger gami_events_notify after insert on public.gami_events for each row execute function public.gami_after_event();
  end if; end $$;

-- complimenti: nome dal profilo, 1 punto a chi li fa (una volta per traguardo), avviso a chi li riceve
create or replace function public.gami_before_social() returns trigger language plpgsql security definer set search_path = public as $$
begin new.name := coalesce((select name from public.profiles where id = new.user_id), ''); return new; end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'gami_cheers_name') then
    create trigger gami_cheers_name before insert on public.gami_cheers for each row execute function public.gami_before_social();
    create trigger gami_comments_name before insert on public.gami_comments for each row execute function public.gami_before_social();
  end if; end $$;
create or replace function public.gami_after_cheer() returns trigger language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select * into e from public.gami_events where id = new.event_id;
  if e.user_id is null or e.user_id = new.user_id then return null; end if;
  if (select role from public.profiles where id = new.user_id) <> 'pro' then
    insert into public.points (user_id, pro_id, kind, ref, pts) values (new.user_id, (select pro_id from public.profiles where id = new.user_id), 'community', 'gc' || new.event_id, 1)
      on conflict do nothing;
  end if;
  if not exists (select 1 from public.notifications where user_id = e.user_id and ref = 'gc:' || new.event_id || ':' || new.user_id) then
    perform public.gami_notify(e.user_id, new.emoji || ' ' || coalesce(nullif(new.name, ''), 'Qualcuno') || ' ti fa i complimenti', e.title, 'gc:' || new.event_id || ':' || new.user_id);
  end if;
  -- badge "Ispirazione" a chi riceve
  if (select count(*) from public.gami_cheers x join public.gami_events g on g.id = x.event_id where g.user_id = e.user_id) >= 10 then
    insert into public.gami_events (user_id, pro_id, kind, code, title, emoji, lvl) select e.user_id, e.pro_id, 'badge', 'rc10', 'Ispirazione: 10 complimenti ricevuti', '🌟',
      (select lvl from public.gami_scores where user_id = e.user_id) on conflict do nothing;
  end if;
  return null;
end $$;
create or replace function public.gami_after_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select * into e from public.gami_events where id = new.event_id;
  if e.user_id is not null and e.user_id <> new.user_id then
    perform public.gami_notify(e.user_id, '💬 ' || coalesce(nullif(new.name, ''), 'Qualcuno') || ' ha commentato il tuo traguardo', left(new.body, 140), 'gm:' || new.id);
  end if;
  return null;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'gami_cheers_after') then
    create trigger gami_cheers_after after insert on public.gami_cheers for each row execute function public.gami_after_cheer();
    create trigger gami_comments_after after insert on public.gami_comments for each row execute function public.gami_after_comment();
  end if; end $$;

-- nuovi punti dall'app (community, mappa, premi del coach): ricalcolo subito dei clienti toccati
create or replace function public.gami_after_points() returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select distinct user_id from nt loop perform public.gami_recalc(r.user_id); end loop;
  return null;
exception when others then return null;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'gami_points_recalc') then
    create trigger gami_points_recalc after insert on public.points referencing new table as nt for each statement execute function public.gami_after_points();
  end if; end $$;

-- i punti degli altri clienti si leggono solo se si mostrano (prima li vedeva tutta la clientela del coach)
alter policy "punti: lettura" on public.points using (user_id = (select auth.uid()) or pro_id = (select auth.uid()) or (pro_id = public.my_pro() and public.gami_public(user_id)));

-- realtime per il feed della community
do $$ begin alter publication supabase_realtime add table public.gami_events; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.gami_cheers; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.gami_comments; exception when duplicate_object then null; end $$;

-- ricalcolo periodico di tutti i clienti (dati che arrivano senza aprire l'app: wearable, check, allenamenti)
create or replace function public.gami_tick() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.profiles where role <> 'pro' and deleted_at is null loop
    begin perform public.gami_recalc(r.id); n := n + 1; exception when others then null; end;
  end loop;
  return n;
end $$;
revoke execute on function public.gami_tick() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and not exists (select 1 from cron.job where jobname = 'gami_tick') then
    perform cron.schedule('gami_tick', '7,37 * * * *', 'select public.gami_tick()');
  end if; end $$;

-- primo calcolo per tutti (traguardi dello storico silenziosi)
select public.gami_tick() as clienti_calcolati;
