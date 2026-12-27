-- Step 76 · Sezione Viaggi (r343vg).
-- Solo aggiunte: sei tabelle nuove con le loro regole e quattro funzioni. Nessuna tabella o riga esistente viene toccata. Si può rieseguire.
--   trips           il viaggio, con la sola parte destinata al cliente (data). Il cliente lo legge quando il coach lo attiva
--   trip_private    note interne e blocchi «solo coach» o spenti: il cliente non ha nessun modo di leggerli
--   trip_marks      spunte della checklist, quantità già in casa e comprate (si scrive solo da trip_mark)
--   trip_notes      note condivise tra coach e cliente
--   trip_history    com'era il viaggio prima di ogni modifica (solo coach), per ritrovarlo e riprenderlo
--   trip_templates  modelli salvati dal coach
-- Stati: bozza → attiva → conclusa; archiviata da bozza o conclusa. Da attiva si può tornare in bozza (il cliente non la vede più).
-- Nessun trigger di notifica: l'unico avviso al cliente è il messaggio in chat che il coach sceglie di mandare.

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 160),
  kind text not null default 'altro' check (length(kind) <= 40),
  status text not null default 'draft' check (status in ('draft','active','done','archived')),
  starts date,
  ends date,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 400000),
  rev integer not null default 1,
  activated_at timestamptz,
  concluded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_dates check (starts is null or ends is null or ends >= starts),
  constraint trips_live_dates check (status not in ('active','done') or (starts is not null and ends is not null))
);
create index if not exists trips_client on public.trips (client_id, starts desc);
create index if not exists trips_pro on public.trips (pro_id, updated_at desc);

create table if not exists public.trip_private (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '' check (length(note) <= 20000),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 400000),
  notes_seen_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.trip_marks (
  trip_id uuid not null references public.trips(id) on delete cascade,
  key text not null check (key ~ '^(ck|buy|have):[A-Za-z0-9_-]{1,40}$'),
  val numeric not null default 1 check (val >= 0 and val <= 1000000),
  by_id uuid references public.profiles(id) on delete set null,
  at timestamptz not null default now(),
  primary key (trip_id, key)
);

create table if not exists public.trip_notes (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 4000),
  at timestamptz not null default now()
);
create index if not exists trip_notes_trip on public.trip_notes (trip_id, at);

create table if not exists public.trip_history (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  part text not null check (part in ('trip','private')),
  snap jsonb not null,
  by_id uuid references public.profiles(id) on delete set null,
  at timestamptz not null default now()
);
create index if not exists trip_history_trip on public.trip_history (trip_id, at desc);

create table if not exists public.trip_templates (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  kind text not null default 'altro' check (length(kind) <= 40),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trip_templates_pro on public.trip_templates (pro_id, name);

-- passaggi di stato e dati che non si cambiano dopo la creazione
create or replace function public.trips_guard() returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.status := 'draft'; new.rev := 1; new.activated_at := null; new.concluded_at := null; new.created_at := now(); return new;
  end if;
  new.id := old.id; new.client_id := old.client_id; new.pro_id := old.pro_id; new.created_at := old.created_at;
  new.rev := old.rev + 1; new.activated_at := old.activated_at; new.concluded_at := old.concluded_at;
  if new.status is distinct from old.status then
    if not ((old.status = 'draft' and new.status in ('active','archived'))
         or (old.status = 'active' and new.status in ('done','draft'))
         or (old.status = 'done' and new.status in ('active','archived'))
         or (old.status = 'archived' and new.status = case when old.activated_at is null then 'draft' else 'done' end)) then
      raise exception 'trip_status: passaggio da % a % non previsto', old.status, new.status;
    end if;
    if new.status = 'active' then new.activated_at := coalesce(old.activated_at, now()); new.concluded_at := null; end if;
    if new.status = 'done' and old.status = 'active' then new.concluded_at := now(); end if;
    if new.status = 'draft' then new.activated_at := null; new.concluded_at := null; end if;
  elsif old.status = 'archived' then
    raise exception 'trip_status: un viaggio archiviato si ripristina prima di modificarlo';
  end if;
  return new;
end $$;

-- storico: salva com'era prima. Più ritocchi in 10 minuti contano come una modifica sola; un cambio di stato o di date si salva sempre
create or replace function public.trips_keep() returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb := to_jsonb(old); n jsonb := to_jsonb(new); p text := tg_argv[0]; tid uuid; big boolean;
begin
  if p = 'trip' then
    tid := old.id; o := o - 'rev' - 'updated_at' - 'pro_id' - 'client_id'; n := n - 'rev' - 'updated_at' - 'pro_id' - 'client_id';
    big := old.status is distinct from new.status or old.starts is distinct from new.starts or old.ends is distinct from new.ends;
  else
    tid := old.trip_id; o := o - 'updated_at' - 'notes_seen_at' - 'pro_id'; n := n - 'updated_at' - 'notes_seen_at' - 'pro_id'; big := false;
  end if;
  if o = n then return null; end if;
  if big or not exists (select 1 from public.trip_history h where h.trip_id = tid and h.part = p and h.at > now() - interval '10 minutes') then
    insert into public.trip_history (trip_id, part, snap, by_id) values (tid, p, o, auth.uid());
  end if;
  return null;
end $$;
revoke execute on function public.trips_keep() from public, anon, authenticated;

do $t$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trips_guard' and tgrelid = 'public.trips'::regclass) then
    create trigger trips_guard before insert or update on public.trips for each row execute function public.trips_guard();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'trips_keep' and tgrelid = 'public.trips'::regclass) then
    create trigger trips_keep after update on public.trips for each row execute function public.trips_keep('trip');
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'trip_private_keep' and tgrelid = 'public.trip_private'::regclass) then
    create trigger trip_private_keep after update on public.trip_private for each row execute function public.trips_keep('private');
  end if;
end $t$;

-- l'elemento con quell'id dentro la parte del cliente (null se non c'è: per esempio sta in un blocco solo coach)
create or replace function public.trip_item(d jsonb, item text) returns jsonb
language sql immutable set search_path = public as $$
  select i from jsonb_array_elements(case when jsonb_typeof(d -> 'blocks') = 'array' then d -> 'blocks' else '[]'::jsonb end) b,
    jsonb_array_elements(case when jsonb_typeof(b -> 'items') = 'array' then b -> 'items' else '[]'::jsonb end) i
  where i ->> 'id' = item limit 1;
$$;
grant execute on function public.trip_item(jsonb, text) to authenticated;

-- salvataggio in un colpo solo (parte cliente + parte interna). Con rev vecchia si ferma: qualcuno ha salvato nel frattempo.
-- L'id lo decide l'app, così un secondo invio per rete lenta non crea un doppione.
create or replace function public.trip_save(p_id uuid, p_rev integer, p_client uuid, p_trip jsonb, p_priv jsonb)
returns public.trips language plpgsql security invoker set search_path = public as $$
declare r public.trips; me uuid := auth.uid();
begin
  if coalesce(p_rev, 0) = 0 then
    insert into public.trips (id, client_id, pro_id, title, kind, starts, ends, data)
    values (p_id, p_client, me, p_trip ->> 'title', coalesce(p_trip ->> 'kind', 'altro'), (p_trip ->> 'starts')::date, (p_trip ->> 'ends')::date, coalesce(p_trip -> 'data', '{}'::jsonb))
    on conflict (id) do nothing returning * into r;
    if r.id is null then
      select * into r from public.trips where id = p_id and pro_id = me and rev = 1;
      if r.id is null then raise exception 'trip_conflict'; end if;
      return r;
    end if;
  else
    update public.trips set title = p_trip ->> 'title', kind = coalesce(p_trip ->> 'kind', 'altro'), starts = (p_trip ->> 'starts')::date,
      ends = (p_trip ->> 'ends')::date, data = coalesce(p_trip -> 'data', '{}'::jsonb)
    where id = p_id and pro_id = me and rev = p_rev returning * into r;
    if r.id is null then raise exception 'trip_conflict'; end if;
  end if;
  insert into public.trip_private (trip_id, pro_id, note, data) values (r.id, me, coalesce(p_priv ->> 'note', ''), coalesce(p_priv -> 'data', '{}'::jsonb))
  on conflict (trip_id) do update set note = excluded.note, data = excluded.data, updated_at = now();
  return r;
end $$;
revoke execute on function public.trip_save(uuid, integer, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.trip_save(uuid, integer, uuid, jsonb, jsonb) to authenticated;

-- spunte e scorte: il cliente solo sul suo viaggio attivo, solo su elementi che vede e, nella checklist, solo su quelli affidati a lui
create or replace function public.trip_mark(p_trip uuid, p_key text, p_val numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare t public.trips; me uuid := auth.uid(); i jsonb; own boolean;
begin
  if me is null or public.viewas_ro() then raise exception 'trip_mark: non permesso'; end if;
  if p_key is null or p_key !~ '^(ck|buy|have):[A-Za-z0-9_-]{1,40}$' then raise exception 'trip_mark: elemento non valido'; end if;
  select * into t from public.trips where id = p_trip;
  own := t.id is not null and t.pro_id = me and public.is_my_client(t.client_id);
  if t.id is null or not (own or (t.client_id = me and t.status = 'active')) then raise exception 'trip_mark: non permesso'; end if;
  if t.status = 'archived' then raise exception 'trip_mark: viaggio archiviato'; end if;
  if not own then
    i := public.trip_item(t.data, split_part(p_key, ':', 2));
    if i is null or (p_key like 'ck:%' and coalesce(i ->> 'who', 'client') <> 'client') then raise exception 'trip_mark: non permesso'; end if;
  end if;
  if p_val is null then delete from public.trip_marks where trip_id = p_trip and key = p_key;
  else
    insert into public.trip_marks (trip_id, key, val, by_id, at) values (p_trip, p_key, p_val, me, now())
    on conflict (trip_id, key) do update set val = excluded.val, by_id = excluded.by_id, at = excluded.at;
  end if;
end $$;
revoke execute on function public.trip_mark(uuid, text, numeric) from public, anon;
grant execute on function public.trip_mark(uuid, text, numeric) to authenticated;

alter table public.trips enable row level security;
alter table public.trip_private enable row level security;
alter table public.trip_marks enable row level security;
alter table public.trip_notes enable row level security;
alter table public.trip_history enable row level security;
alter table public.trip_templates enable row level security;

do $p$
declare t text; x record;
begin
  for x in select * from (values
    ('trips', 'viaggi: il cliente vede i suoi', 'for select to authenticated using (client_id = (select auth.uid()) and activated_at is not null and status <> ''draft'')'),
    ('trips', 'viaggi: il coach vede i suoi', 'for select to authenticated using (pro_id = (select auth.uid()))'),
    ('trips', 'viaggi: il coach crea', 'for insert to authenticated with check (pro_id = (select auth.uid()) and public.is_my_client(client_id))'),
    ('trips', 'viaggi: il coach modifica', 'for update to authenticated using (pro_id = (select auth.uid()) and public.is_my_client(client_id)) with check (pro_id = (select auth.uid()) and public.is_my_client(client_id))'),
    ('trips', 'viaggi: il coach elimina le bozze', 'for delete to authenticated using (pro_id = (select auth.uid()) and status = ''draft'')'),
    ('trip_private', 'viaggi interni: solo coach', 'for all to authenticated using (pro_id = (select auth.uid()) and exists (select 1 from public.trips v where v.id = trip_id and v.pro_id = (select auth.uid()))) with check (pro_id = (select auth.uid()) and exists (select 1 from public.trips v where v.id = trip_id and v.pro_id = (select auth.uid())))'),
    ('trip_marks', 'viaggi spunte: lettura', 'for select to authenticated using (exists (select 1 from public.trips v where v.id = trip_id and (v.pro_id = (select auth.uid()) or public.trip_item(v.data, split_part(key, '':'', 2)) is not null)))'),
    ('trip_notes', 'viaggi note: lettura', 'for select to authenticated using (exists (select 1 from public.trips v where v.id = trip_id))'),
    ('trip_notes', 'viaggi note: scrittura', 'for insert to authenticated with check (author = (select auth.uid()) and exists (select 1 from public.trips v where v.id = trip_id and v.status in (''active'',''done'')))'),
    ('trip_notes', 'viaggi note: toglie le proprie', 'for delete to authenticated using (author = (select auth.uid()))'),
    ('trip_history', 'viaggi storico: solo coach', 'for select to authenticated using (exists (select 1 from public.trips v where v.id = trip_id and v.pro_id = (select auth.uid())))'),
    ('trip_templates', 'viaggi modelli: solo del coach', 'for all to authenticated using (pro_id = (select auth.uid())) with check (pro_id = (select auth.uid()) and exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role = ''pro''))')
  ) v(tab, nome, regola) loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = x.tab and policyname = x.nome) then
      execute format('create policy %I on public.%I %s', x.nome, x.tab, x.regola);
    end if;
  end loop;
  -- «Vedi come il cliente» resta in sola lettura anche qui (stesse regole di viewas-step60.sql)
  foreach t in array array['trips','trip_private','trip_marks','trip_notes','trip_history','trip_templates'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'viewas_ro_ins') then
      execute format('create policy viewas_ro_ins on public.%I as restrictive for insert to public with check (not public.viewas_ro())', t); end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'viewas_ro_upd') then
      execute format('create policy viewas_ro_upd on public.%I as restrictive for update to public using (not public.viewas_ro()) with check (not public.viewas_ro())', t); end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'viewas_ro_del') then
      execute format('create policy viewas_ro_del on public.%I as restrictive for delete to public using (not public.viewas_ro())', t); end if;
  end loop;
end $p$;

revoke all on public.trips, public.trip_private, public.trip_marks, public.trip_notes, public.trip_history, public.trip_templates from anon;
revoke all on public.trip_marks, public.trip_history, public.trip_notes from authenticated;
grant select, insert, update, delete on public.trips, public.trip_private, public.trip_templates to authenticated;
grant select on public.trip_marks, public.trip_history to authenticated;
grant select, insert, delete on public.trip_notes to authenticated;

-- verifica: 6 tabelle, 30 regole
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('trips','trip_private','trip_marks','trip_notes','trip_history','trip_templates')) as tabelle,
       (select count(*) from pg_policies where schemaname = 'public' and tablename in ('trips','trip_private','trip_marks','trip_notes','trip_history','trip_templates')) as regole;
