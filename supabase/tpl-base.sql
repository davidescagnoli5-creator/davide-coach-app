-- Modelli (nutrition_templates) di base: visibili a tutti i professionisti come punto di partenza,
-- modificabili solo dal proprietario; chi li usa ne salva copie personali. Stessa regola delle progressioni.
-- Esegui tutto il file una volta sola: e' idempotente (i modelli di base non si duplicano).

alter table public.nutrition_templates add column if not exists scope text not null default 'personal' check (scope in ('base','personal'));

-- lettura: propri modelli + modelli di base (scrittura resta solo del proprietario, policy esistente "modelli: coach")
drop policy if exists "modelli: lettura base" on public.nutrition_templates;
create policy "modelli: lettura base" on public.nutrition_templates for select to authenticated using (scope = 'base');

-- modelli di integrazione di base, derivati dalla pratica di Davide (piano Enrico Ialongo e standard clinici):
-- per ciascuno: integratori, dosaggi, momenti, perche', interazioni da controllare e marcatore di verifica.
-- Personalizzare sempre su farmaci, patologie ed esami prima di assegnare.
with pro as (select p.id from public.profiles p join auth.users u on u.id = p.id where u.email = 'dsmultiverse26@gmail.com' limit 1),
seed(name, data) as (values
('Base quotidiana', '{"name":"Base quotidiana","nweeks":1,"note":"Modello di base: personalizzare su farmaci, patologie ed esami. Per ogni integratore: perche'' per lui, forma e dose, orario, interazioni controllate, marcatore di verifica, quando si rivaluta (4-8 settimane).","items":[
 {"name":"Omega-3 (EPA+DHA)","dose":"2 capsule","timing":"Colazione o pasto principale","why":"Supporto cardiovascolare e antinfiammatorio. Marcatore: omega-3 index. Attenzione con anticoagulanti e antiaggreganti; stop prima di interventi."},
 {"name":"Vitamina D3 + K2","dose":"1 capsula","timing":"Colazione, con grassi","why":"Osso e sistema immunitario. Marcatore: 25(OH)D. Vitamina K: attenzione con warfarin."},
 {"name":"Multivitaminico","dose":"1 capsula","timing":"Colazione","why":"Copertura dei micronutrienti. B12 e folati da esami: se bassi, integrazione mirata."},
 {"name":"Magnesio bisglicinato","dose":"2 capsule","timing":"Sera, prima di dormire","why":"Sonno, recupero e regolarita''. Orari separati da levotiroxina e alcuni antibiotici."}]}'::jsonb),
('Sonno e recupero', '{"name":"Sonno e recupero","nweeks":1,"note":"Modello di base per sonno e recupero serale. Rivalutare dopo 4 settimane con dati di sonno e recupero. Controllare farmaci sedativi e patologie tiroidee prima di assegnare.","items":[
 {"name":"Magnesio bisglicinato","dose":"2 capsule","timing":"Sera, 1 ora prima di dormire","why":"Rilassamento e qualita'' del sonno. Orari separati da levotiroxina e alcuni antibiotici."},
 {"name":"Melatonina","dose":"1-2 mg","timing":"30-60 minuti prima di dormire","why":"Addormentamento e ritmo circadiano. Attenzione con sedativi, anticoagulanti e immunosoppressori."},
 {"name":"Ashwagandha","dose":"300-600 mg","timing":"Sera, con la cena","why":"Gestione dello stress e recupero. Cicli di 6-8 settimane poi rivalutare. Attenzione: tiroide, malattie autoimmuni, gravidanza, fegato."}]}'::jsonb),
('Performance e allenamento', '{"name":"Performance e allenamento","nweeks":1,"note":"Modello di base per chi si allena con costanza. La creatina si prende ogni giorno, anche nei giorni di riposo. Rivalutare forza, recupero e composizione corporea dopo 6-8 settimane.","items":[
 {"name":"Creatina monoidrato","dose":"5 g","timing":"Ogni giorno, orario libero, con acqua","why":"Forza, massa muscolare e recupero. Insufficienza renale: decide il medico."},
 {"name":"Proteine whey","dose":"25-30 g","timing":"Post-allenamento o spuntino proteico","why":"Solo se serve a raggiungere la quota proteica del piano: prima il cibo, poi l''integratore."},
 {"name":"Omega-3 (EPA+DHA)","dose":"2 capsule","timing":"Pasto principale","why":"Recupero e salute articolare. Attenzione con anticoagulanti e antiaggreganti."},
 {"name":"Magnesio bisglicinato","dose":"2 capsule","timing":"Sera, prima di dormire","why":"Recupero muscolare e sonno."}]}'::jsonb),
('Articolazioni e tessuti', '{"name":"Articolazioni e tessuti","nweeks":1,"note":"Modello di base per articolazioni, tendini e tessuti connettivi. Rivalutare dolore e funzione dopo 8-12 settimane. Dolore persistente o in peggioramento: valutazione medica o fisioterapica.","items":[
 {"name":"Collagene peptidi","dose":"10-15 g","timing":"Colazione o lontano dai pasti proteici","why":"Supporto a tendini, legamenti e cartilagine."},
 {"name":"Vitamina C","dose":"500 mg","timing":"Con il collagene","why":"Cofattore della sintesi del collagene."},
 {"name":"Omega-3 (EPA+DHA)","dose":"2 capsule","timing":"Pasto principale","why":"Modulazione dell''infiammazione articolare. Attenzione con anticoagulanti e antiaggreganti."},
 {"name":"Curcuma (curcuminoidi)","dose":"500 mg","timing":"Ai pasti principali","why":"Supporto antinfiammatorio. Attenzione con anticoagulanti; stop prima di interventi."}]}'::jsonb),
('Digestione e intestino', '{"name":"Digestione e intestino","nweeks":1,"note":"Modello di base per regolarita'' e benessere intestinale. Personalizzare su sintomi, farmaci ed esami. Sintomi persistenti o segni d''allarme: valutazione medica.","items":[
 {"name":"Fibre (psillio)","dose":"5 g","timing":"Mattina o sera, con abbondante acqua, lontano dai farmaci","why":"Regolarita'' intestinale e controllo glicemico. Aumentare gradualmente."},
 {"name":"Probiotici","dose":"1 capsula","timing":"Colazione","why":"Equilibrio del microbiota (Lactobacillus e Bifidobacterium). Cicli di 4-8 settimane poi rivalutare."},
 {"name":"Magnesio bisglicinato","dose":"2 capsule","timing":"Sera, prima di dormire","why":"Regolarita'' e rilassamento serale."}]}'::jsonb),
('Energia e focus', '{"name":"Energia e focus","nweeks":1,"note":"Modello di base per efficienza metabolica ed energia mentale. Marcatori: glicemia, insulina (HOMA-IR), HbA1c. Controllare farmaci per il diabete e statine prima di assegnare.","items":[
 {"name":"Berberina","dose":"500 mg, 2 volte al giorno","timing":"Ai pasti principali","why":"Supporto al controllo glicemico. Attenzione: farmaci per il diabete (ipoglicemia) e interazioni via enzimi epatici; con statine solo dopo valutazione."},
 {"name":"Creatina monoidrato","dose":"5 g","timing":"Ogni giorno, orario libero","why":"Energia muscolare e supporto cognitivo. Insufficienza renale: decide il medico."},
 {"name":"Vitamina B12 e folati","dose":"Secondo esami","timing":"Colazione","why":"Solo se B12 o folati risultano bassi agli esami: dose e forma si decidono sul valore."}]}'::jsonb)
)
insert into public.nutrition_templates (pro_id, kind, name, folder, data, scope)
select pro.id, 'supp', seed.name, 'Modelli di base', seed.data, 'base'
from seed cross join pro
where not exists (select 1 from public.nutrition_templates t where t.kind = 'supp' and t.scope = 'base' and t.name = seed.name);

-- controllo finale
select scope, count(*) as modelli from public.nutrition_templates where kind = 'supp' group by scope;
