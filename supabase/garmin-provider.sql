-- Garmin: il vincolo provider di wearable_connections non includeva 'garmin',
-- quindi il salvataggio del collegamento veniva rifiutato dal database
-- (Tiziano Belli e Andrea Bianchini arrivavano in fondo e non succedeva niente).
-- Backup prima, nessuna cancellazione di dati. Idempotente.
create table if not exists public._bak_wearable_connections_20261217 as
  select * from public.wearable_connections;
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.wearable_connections'::regclass
     and contype = 'c' and pg_get_constraintdef(oid) ilike '%provider%';
  if c is not null then
    execute format('alter table public.wearable_connections drop constraint %I', c);
  end if;
  alter table public.wearable_connections
    add constraint wearable_connections_provider_check
    check (provider in ('oura','fitbit','withings','polar','whoop','garmin'));
end $$;
-- Verifica: deve restituire la definizione con 'garmin' incluso.
select conname, pg_get_constraintdef(oid) as definizione
  from pg_constraint
 where conrelid = 'public.wearable_connections'::regclass and contype = 'c';
