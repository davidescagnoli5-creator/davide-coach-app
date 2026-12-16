-- Step 60 · "Vedi come il cliente": il professionista entra nell'app esattamente come la vede un suo cliente,
-- in SOLA LETTURA. La sessione del cliente la crea la Edge Function "viewas" (solo per i clienti del coach
-- o del suo team); qui c'è tutto quello che serve lato database. Nessun DROP, nessun dato toccato:
-- si possono rieseguire senza problemi.

-- 1) registro delle visite: ogni sessione aperta da un coach "come cliente" (resta come storico)
create table if not exists public.viewas_sessions (
  session_id uuid primary key,
  coach_id uuid not null,
  client_id uuid not null,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
alter table public.viewas_sessions enable row level security;
create index if not exists viewas_sessions_coach on public.viewas_sessions (coach_id, created_at desc);
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'viewas_sessions' and policyname = 'viewas_sessions_coach_read') then
    create policy viewas_sessions_coach_read on public.viewas_sessions for select to authenticated using (coach_id = auth.uid());
  end if;
end $$;

-- 2) la richiesta arriva da una sessione "vedi come il cliente"?
create or replace function public.viewas_ro() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'session_id', '') <> ''
     and exists (select 1 from public.viewas_sessions v where v.session_id::text = auth.jwt() ->> 'session_id');
$$;
grant execute on function public.viewas_ro() to anon, authenticated;

-- 3) chi può guardare: solo il coach del cliente o un collaboratore del suo team (niente accesso "titolare app" su tutti)
create or replace function public.viewas_can(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_client is not null and auth.uid() is not null and p_client <> auth.uid()
     and not public.viewas_ro()
     and exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'pro')
     and exists (select 1 from public.profiles c where c.id = p_client and coalesce(c.role, 'client') <> 'pro'
                 and c.pro_id is not null and (c.pro_id = auth.uid() or c.pro_id = public.my_team_owner()));
$$;
grant execute on function public.viewas_can(uuid) to authenticated;

-- 4) sola lettura vera, lato server: su ogni tabella una regola RESTRITTIVA che vieta inserire/modificare/cancellare
--    alle sole sessioni "vedi come il cliente". Per tutti gli altri utenti viewas_ro() è falso e non cambia nulla.
create or replace function public.viewas_protect_all() returns int
language plpgsql security definer set search_path = public as $$
declare t record; n int := 0;
begin
  for t in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t.relname and policyname = 'viewas_ro_ins') then
      execute format('create policy viewas_ro_ins on public.%I as restrictive for insert to public with check (not public.viewas_ro())', t.relname); n := n + 1;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t.relname and policyname = 'viewas_ro_upd') then
      execute format('create policy viewas_ro_upd on public.%I as restrictive for update to public using (not public.viewas_ro()) with check (not public.viewas_ro())', t.relname); n := n + 1;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t.relname and policyname = 'viewas_ro_del') then
      execute format('create policy viewas_ro_del on public.%I as restrictive for delete to public using (not public.viewas_ro())', t.relname); n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.viewas_protect_all() from public, anon, authenticated;
select public.viewas_protect_all();

-- anche i file (foto, vocali, documenti): niente caricamenti né cancellazioni
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'viewas_ro_ins') then
    create policy viewas_ro_ins on storage.objects as restrictive for insert to public with check (not public.viewas_ro());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'viewas_ro_upd') then
    create policy viewas_ro_upd on storage.objects as restrictive for update to public using (not public.viewas_ro()) with check (not public.viewas_ro());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'viewas_ro_del') then
    create policy viewas_ro_del on storage.objects as restrictive for delete to public using (not public.viewas_ro());
  end if;
end $$;

-- 5) funzioni che l'app può chiamare durante la vista: solo quelle che per Postgres non possono scrivere (stable/immutable)
create or replace function public.viewas_safe_rpcs() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct p.proname::text order by p.proname::text), '{}')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f' and p.provolatile in ('s', 'i');
$$;
revoke execute on function public.viewas_safe_rpcs() from public, anon, authenticated;

-- 6) l'apertura della vista non deve risultare un accesso del cliente: si fotografano e si rimettono
--    ultimo accesso ed email confermata (servono al link universale per capire chi non è mai entrato)
create or replace function public.viewas_snapshot(p_uid uuid) returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object(
    'last', u.last_sign_in_at, 'conf', u.email_confirmed_at,
    'ident', coalesce((select jsonb_object_agg(i.id::text, i.last_sign_in_at) from auth.identities i where i.user_id = u.id), '{}'::jsonb))
  from auth.users u where u.id = p_uid;
$$;
create or replace function public.viewas_restore(p_uid uuid, p_snap jsonb) returns void
language plpgsql security definer set search_path = public, auth as $$
declare k text;
begin
  update auth.users set last_sign_in_at = (p_snap ->> 'last')::timestamptz, email_confirmed_at = (p_snap ->> 'conf')::timestamptz where id = p_uid;
  for k in select jsonb_object_keys(coalesce(p_snap -> 'ident', '{}'::jsonb)) loop
    update auth.identities set last_sign_in_at = (p_snap -> 'ident' ->> k)::timestamptz where id::text = k and user_id = p_uid;
  end loop;
  -- pulizia: le sessioni di vista più vecchie di 12 ore si chiudono comunque
  delete from auth.sessions s using public.viewas_sessions v where v.session_id = s.id and v.created_at < now() - interval '12 hours';
end $$;
-- chiusura della vista: la sessione del cliente aperta dal coach viene revocata subito
create or replace function public.viewas_end(p_session uuid, p_coach uuid) returns boolean
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.viewas_sessions where session_id = p_session and coach_id = p_coach) then return false; end if;
  update public.viewas_sessions set ended_at = coalesce(ended_at, now()) where session_id = p_session;
  delete from auth.sessions where id = p_session;
  return true;
end $$;
revoke execute on function public.viewas_snapshot(uuid) from public, anon, authenticated;
revoke execute on function public.viewas_restore(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.viewas_end(uuid, uuid) from public, anon, authenticated;
grant execute on function public.viewas_snapshot(uuid), public.viewas_restore(uuid, jsonb), public.viewas_end(uuid, uuid), public.viewas_safe_rpcs(), public.viewas_protect_all() to service_role;
