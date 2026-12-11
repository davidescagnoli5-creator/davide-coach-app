-- AW (r42): eliminazione utente con archivio 30 giorni (soft delete + purge schedulato)
-- Solo aggiunte: backup, colonne, funzioni, cron. Nessuna cancellazione immediata.
-- Eseguire in blocchi nell'SQL Editor: https://supabase.com/dashboard/project/cprxonxsgbtfdvszyais/sql/new

-- 1) Backup + colonne soft-delete
create table if not exists public._bak_profiles_20261211aw as select * from public.profiles;
alter table public.profiles add column if not exists deleted_at timestamptz;
alter table public.profiles add column if not exists deleted_by uuid;
create index if not exists profiles_deleted_at_idx on public.profiles (deleted_at) where deleted_at is not null;

-- 2) Eliminazione (soft): solo il professionista proprietario o collegato
create or replace function public.pro_delete_user(p_client uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_pro uuid := auth.uid(); v_name text;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  if not exists (select 1 from public.profiles where id = v_pro and role = 'pro') then
    raise exception 'Solo un professionista può eliminare utenti.';
  end if;
  select p.name into v_name from public.profiles p
   where p.id = p_client and p.role = 'client'
     and (p.pro_id = v_pro or exists (select 1 from public.coach_links cl where cl.client_id = p.id and cl.pro_id = v_pro));
  if v_name is null then raise exception 'Utente non trovato tra i tuoi clienti.'; end if;
  update public.profiles set deleted_at = now(), deleted_by = v_pro where id = p_client and deleted_at is null;
  if not found then raise exception 'Questo utente è già in archivio.'; end if;
  return jsonb_build_object('ok', true, 'client_id', p_client, 'name', v_name, 'deleted_at', now(), 'days_left', 30);
end $$;
revoke all on function public.pro_delete_user(uuid) from public, anon;
grant execute on function public.pro_delete_user(uuid) to authenticated;

-- 3) Ripristino dall'archivio
create or replace function public.pro_restore_user(p_client uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_pro uuid := auth.uid(); v_name text;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select p.name into v_name from public.profiles p
   where p.id = p_client and p.role = 'client' and p.deleted_at is not null
     and (p.pro_id = v_pro or p.deleted_by = v_pro or exists (select 1 from public.coach_links cl where cl.client_id = p.id and cl.pro_id = v_pro));
  if v_name is null then raise exception 'Utente in archivio non trovato.'; end if;
  update public.profiles set deleted_at = null, deleted_by = null where id = p_client;
  return jsonb_build_object('ok', true, 'client_id', p_client, 'name', v_name);
end $$;
revoke all on function public.pro_restore_user(uuid) from public, anon;
grant execute on function public.pro_restore_user(uuid) to authenticated;

-- 4) Elenco archivio del professionista (con email e giorni restanti)
create or replace function public.pro_archived_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_pro uuid := auth.uid(); v_out jsonb;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'client_id', p.id, 'name', p.name, 'email', lower(u.email),
           'deleted_at', p.deleted_at,
           'days_left', greatest(0, 30 - floor(extract(epoch from (now() - p.deleted_at)) / 86400)::int)
         ) order by p.deleted_at desc), '[]'::jsonb)
    into v_out
    from public.profiles p
    left join auth.users u on u.id = p.id
   where p.role = 'client' and p.deleted_at is not null
     and (p.pro_id = v_pro or p.deleted_by = v_pro or exists (select 1 from public.coach_links cl where cl.client_id = p.id and cl.pro_id = v_pro));
  return v_out;
end $$;
revoke all on function public.pro_archived_users() from public, anon;
grant execute on function public.pro_archived_users() to authenticated;

-- 5) Purge definitivo dopo 30 giorni.
--    Ordine sicuro: azzera i riferimenti nullable NON-cascade verso profiles, poi cancella
--    il profilo (le FK on delete cascade rimuovono i dati dipendenti), poi l'utente auth
--    (libera l'email per una nuova registrazione).
create or replace function public.purge_deleted_users() returns int
language plpgsql security definer set search_path = public as $$
declare r record; fk record; n int := 0;
begin
  for r in select id from public.profiles where deleted_at is not null and deleted_at < now() - interval '30 days' loop
    for fk in
      select tc.table_name, kcu.column_name
        from information_schema.table_constraints tc
        join information_schema.key_column_usage kcu
          on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
        join information_schema.constraint_column_usage ccu
          on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
        join information_schema.referential_constraints rc
          on rc.constraint_name = tc.constraint_name and rc.constraint_schema = tc.table_schema
        join information_schema.columns col
          on col.table_schema = tc.table_schema and col.table_name = tc.table_name and col.column_name = kcu.column_name
       where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
         and ccu.table_name = 'profiles' and ccu.column_name = 'id'
         and rc.delete_rule in ('NO ACTION', 'RESTRICT') and col.is_nullable = 'YES'
    loop
      execute format('update public.%I set %I = null where %I = $1', fk.table_name, fk.column_name, fk.column_name) using r.id;
    end loop;
    delete from public.profiles where id = r.id;
    delete from auth.users where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.purge_deleted_users() from public, anon, authenticated;

-- 6) Cron giornaliero 03:30 (solo se pg_cron è disponibile)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'purge_deleted_users') then
      perform cron.unschedule('purge_deleted_users');
    end if;
    perform cron.schedule('purge_deleted_users', '30 3 * * *', 'select public.purge_deleted_users()');
  end if;
end $$;

notify pgrst, 'reload schema';

-- Verifica (output atteso: 2 colonne, 4 funzioni, job presente se pg_cron attivo)
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name in ('deleted_at', 'deleted_by');
select proname from pg_proc where pronamespace = 'public'::regnamespace
   and proname in ('pro_delete_user', 'pro_restore_user', 'pro_archived_users', 'purge_deleted_users') order by proname;
