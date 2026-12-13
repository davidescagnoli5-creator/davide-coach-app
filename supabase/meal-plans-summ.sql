-- Riepilogo leggero dei piani alimentari: la lista clienti del coach leggeva ~37 campi
-- dentro piani da 100-200 KB (2 MB compressi in tutto) e a freddo superava il timeout
-- (6-7 s), così la scheda mostrava "Nessun piano". Ora legge solo la colonna summ.
alter table public.meal_plans add column if not exists summ jsonb;
create or replace function public.meal_plan_summ(p jsonb) returns jsonb language sql immutable set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'mode', p->>'mode', 'kcal', p->'kcal', 'p', p->'p', 'c', p->'c', 'f', p->'f',
    'nweeks', p->'nweeks', 'start', p->'start', 'weeks', p->'weeks', 'name', p->>'name',
    'nm', case when jsonb_typeof(p->'meals') = 'array' then jsonb_array_length(p->'meals') else 0 end))
$$;
create or replace function public.meal_plans_summ() returns trigger language plpgsql set search_path = public as $$
begin new.summ := public.meal_plan_summ(new.plan); return new; end $$;
create or replace trigger meal_plans_summ before insert or update of plan on public.meal_plans for each row execute function public.meal_plans_summ();
update public.meal_plans set summ = public.meal_plan_summ(plan);
