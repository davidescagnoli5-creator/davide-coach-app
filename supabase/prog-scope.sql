-- PROGRESSIONI: ambito (base/personale), gruppo/cartella e sorgente. Si può eseguire più volte.
-- base = visibile a tutti i professionisti; personal = solo nel profilo del professionista proprietario.
-- Le importate da CoachPlus sono personal con src='coachplus' (solo profilo Davide Scagnoli).

alter table public.progressions add column if not exists scope text not null default 'base' check (scope in ('base','personal'));
alter table public.progressions add column if not exists grp text;
alter table public.progressions add column if not exists src text;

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

select count(*) as personali_davide_coachplus from public.progressions where src = 'coachplus' and scope = 'personal' and pro_id = (select id from auth.users where email = 'dsmultiverse26@gmail.com');
