-- Mappa strategica: generazione/modifica solo professionista (Davide, 2026-12-11).
-- Solo aggiunte: backup policy, trigger di guardia su maps, lettura cliente dei registri.
-- Il cliente continua a leggere la propria mappa e ad aggiungere feedback (fb).

create table if not exists public._bak_policies_20261211r40 as
  select * from pg_policies where schemaname = 'public' and tablename in ('maps','map_ai_log','map_versions');

-- Guardia server: un utente cliente non puo' creare una mappa ne' cambiarne le fasi.
create or replace function public.maps_client_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role = 'client' then
    if tg_op = 'INSERT' then
      raise exception 'La mappa la genera il professionista.';
    end if;
    if (new.data -> 'phases') is distinct from (old.data -> 'phases')
       or (new.data -> 'start') is distinct from (old.data -> 'start')
       or (new.data -> 'weeks') is distinct from (old.data -> 'weeks') then
      raise exception 'La mappa la modifica il professionista: puoi aggiungere i tuoi commenti.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists maps_client_guard_trg on public.maps;
create trigger maps_client_guard_trg
  before insert or update on public.maps
  for each row execute function public.maps_client_guard();

-- Lettura cliente (sola lettura) dei registri della propria mappa: aggiornamenti ricevuti.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='map_ai_log' and policyname='map_ai_log_client_read') then
    create policy map_ai_log_client_read on public.map_ai_log
      for select to authenticated using ((select auth.uid()) = client_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='map_versions' and policyname='map_versions_client_read') then
    create policy map_versions_client_read on public.map_versions
      for select to authenticated using ((select auth.uid()) = client_id);
  end if;
end $$;

notify pgrst, 'reload schema';

-- Verifica:
-- select tgname from pg_trigger where tgname = 'maps_client_guard_trg';
-- select policyname from pg_policies where tablename in ('map_ai_log','map_versions') and policyname like '%client_read';
