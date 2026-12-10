-- PROGRESSIONI: gruppi, ambito base/personale e pulizia doppioni (step 28). Si può eseguire più volte.
-- Versione eseguita in produzione il 2026-12-10 (dedupe corretta e rieseguita con successo: 25 progressioni, 15 CoachPlus;
-- poi import 151 progressioni CoachPlus: 166 personali CoachPlus, 176 totali nel profilo di Davide).
-- r11 (2026-12-11): ripristinata questa versione nel repo (la variante serale aveva perso policy e dedupe),
-- aggiunti indice scope e marcatura esplicita delle 15 CoachPlus preesistenti. Nessuna riesecuzione automatica.

alter table public.progressions add column if not exists scope text not null default 'personal' check (scope in ('base','personal'));
alter table public.progressions add column if not exists grp text;
alter table public.progressions add column if not exists src text;

drop policy if exists "progressioni: coach" on public.progressions;
drop policy if exists "progressioni: lettura" on public.progressions;
drop policy if exists "progressioni: scrittura" on public.progressions;
create policy "progressioni: lettura" on public.progressions for select to authenticated using (pro_id = auth.uid() or scope = 'base');
create policy "progressioni: scrittura" on public.progressions for insert to authenticated with check (pro_id = auth.uid());
create policy "progressioni: modifica" on public.progressions for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid());
create policy "progressioni: elimina" on public.progressions for delete to authenticated using (pro_id = auth.uid());

-- Pulizia doppioni: stessa progressione (proprietario, tipo, nome, regola) tenuta una volta sola.
-- I riferimenti nelle schede (workouts.items[].prog) vengono rimappati sulla copia tenuta prima di eliminare le altre.
do $$
declare m record;
begin
  create temp table if not exists _prog_map (dup bigint primary key, keep bigint) on commit drop;
  truncate _prog_map;
  insert into _prog_map (dup, keep)
  select p.id, k.keep_id
  from public.progressions p
  join (select pro_id, kind, lower(trim(name)) as n, rule::text as r, min(id) as keep_id
        from public.progressions group by pro_id, kind, lower(trim(name)), rule::text) k
    on k.pro_id = p.pro_id and k.kind = p.kind and k.n = lower(trim(p.name)) and k.r = p.rule::text
  where p.id <> k.keep_id;

  for m in select * from _prog_map loop
    update public.workouts w
    set items = (select coalesce(jsonb_agg(case when (i->>'prog') ~ '^[0-9]+$' and (i->>'prog')::bigint = m.dup then jsonb_set(i, '{prog}', to_jsonb(m.keep)) else i end order by ord), '[]'::jsonb)
                 from jsonb_array_elements(w.items) with ordinality as t(i, ord))
    where w.items::text like '%"prog": ' || m.dup || '%' or w.items::text like '%"prog":' || m.dup || '%';
  end loop;

  delete from public.progressions p using _prog_map m where p.id = m.dup;
end $$;

select 'ok step 28' as esito,
  count(*) as progressioni,
  count(*) filter (where scope = 'base') as di_base,
  count(*) filter (where scope = 'personal') as personali,
  count(*) filter (where src = 'coachplus') as da_coachplus
from public.progressions;
create index if not exists progressions_scope_idx on public.progressions (scope, pro_id);

-- Le 15 progressioni CoachPlus già presenti nel profilo di Davide (importate prima di queste colonne):
-- marcate personal/coachplus con gruppo Radice.
update public.progressions
set scope = 'personal', src = 'coachplus', grp = coalesce(grp, 'Radice')
where pro_id = (select id from auth.users where email = 'dsmultiverse26@gmail.com')
and name in (
  'Alzate Laterali Classiche - 6 Settimane - 4 Serie',
  'Alzate Laterali con Rotazione Completa - 4 Settimane - 3 Serie',
  'Alzate Laterali con Rotazione Completa - 4 Settimane - 4 Serie',
  'Alzate Laterali con Rotazione Completa - 6 Settimane - 3 Serie',
  'Alzate Laterali con Rotazione Completa - 6 Settimane - 4 Serie',
  'Aumento Reps a Carico Fisso (Carico Fisso) - 3 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Carico Fisso) - 3 serie - 6 Settimane',
  'Aumento Reps a Carico Fisso (Carico Fisso) - 4 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Fisso) - 4 serie - 6 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 3 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 3 serie - 6 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 4 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 4 serie - 6 Settimane',
  'Intensificazione Generalizzata Classica - Medie Reps - 6 Settimane - 4 Serie',
  'Trazioni - FASE 1 - 6 Settimane'
);
