-- Step 66: gruppi visibili ai clienti vs categorie organizzative private del coach.
-- Non distruttivo: aggiunge una colonna (predefinita privata), aggiorna una funzione e una regola di lettura.
-- Nessun dato cancellato, nessun gruppo o appartenenza toccati.

-- 1) Flag sui gruppi: false = categoria organizzativa (solo il coach la vede), true = gruppo visibile ai suoi membri.
alter table public.client_groups add column if not exists visible boolean not null default false;

-- 2) Il gruppo community "Percorso con Davide" resta visibile ai suoi membri.
update public.client_groups set visible = true where id = 17 and name = 'Percorso con Davide';

-- 3) Il cliente riceve solo i nomi dei gruppi visibili (prima riceveva anche le categorie private).
create or replace function public.my_groups() returns table (id bigint, name text, parent_id bigint)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.parent_id from public.client_groups g
  where g.visible and exists (select 1 from public.group_members m where m.client_id = auth.uid()
    and (m.group_id = g.id or m.group_id in (select x.id from public.client_groups x where x.parent_id = g.id)));
$$;
grant execute on function public.my_groups() to authenticated;

-- 4) Il cliente legge le proprie appartenenze solo ai gruppi visibili.
--    Accessi a spazi community, post per gruppo, schede e questionari per gruppo restano uguali:
--    passano da funzioni security definer (in_groups, in_group, invio schede del coach) che non dipendono da questa regola.
--    (funzione security definer: il cliente non può leggere client_groups, quindi una subquery diretta non vedrebbe nulla)
create or replace function public.group_visible(gid bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select g.visible from public.client_groups g where g.id = gid), false);
$$;
grant execute on function public.group_visible(bigint) to authenticated;
alter policy "membri: cliente vede i suoi" on public.group_members
  using (client_id = (select auth.uid()) and public.group_visible(group_id));
