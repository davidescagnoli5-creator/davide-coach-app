// Test sezione Modelli: "Vedi" apre il modello intero, "Modifica" entra nell'editor vero e salva.
// Esegui: node tools/test-modelli-vedi.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const cp = readFileSync(new URL('../web/coachpro.js', import.meta.url), 'utf8');
const pl = readFileSync(new URL('../web/plans.js', import.meta.url), 'utf8');

// 1) nella lista Modelli ogni modello ha il tasto Vedi, accanto a Modifica
assert(cp.includes('data-a="m-view:${t.id}">Vedi</button>'), 'tasto Vedi assente nella lista Modelli');
assert(cp.includes('data-a="m-edit:${t.id}">Modifica</button>'), 'tasto Modifica assente nella lista Modelli');

// 2) Vedi apre il contenuto intero: piano/giornata/pasto via mealHtml, integrazione via suppHtml, raccomandazione come testo
assert(cp.includes("a === 'm-view'"), 'handler m-view assente');
assert(cp.includes('P.mealHtml(tplPlanOf(t))'), 'Vedi non mostra il piano intero (mealHtml)');
assert(cp.includes('P.suppHtml(Object.assign({ name: t.name }, d))'), 'Vedi non mostra il protocollo intero (suppHtml)');
assert(cp.includes('data-x="edit">Modifica</button>'), 'dalla vista manca Modifica');
assert(cp.includes('data-x="use">'), 'dalla vista manca Assegna/Invia');

// 3) Modifica entra nell'editor vero con il modello (id + cartella + tipo), non solo nome/cartella
assert(cp.includes('P.suppEditor(null, \'\', tplPlanOf(t), tpl)'), 'Modifica integrazione non entra in suppEditor');
assert(cp.includes('P.mealEditor(null, \'\', tplPlanOf(t), tpl)'), 'Modifica piano non entra in mealEditor');
assert(cp.includes("const tpl = { id: t.id, folder: t.folder || '', kind: t.kind }"), 'tpl senza id/cartella/tipo');
assert(cp.includes("if (t.kind === 'advice')"), 'le raccomandazioni restano con la finestrella testo');

// 4) tplPlanOf (estratta, non riscritta): forme corrette per plan/day/meal/supp
const m = cp.match(/function tplPlanOf\(t\) \{[\s\S]*?\n  \}/);
assert(m, 'tplPlanOf non trovata');
const tplClone = v => JSON.parse(JSON.stringify(v || {}));
const tplPlanOf = eval('(' + m[0].replace('function tplPlanOf', 'function') + ')');
const plan = tplPlanOf({ kind: 'plan', name: 'Fase 1', data: { meals: [{ n: 'Pranzo', foods: [{ name: 'Pollo', g: 150 }] }], p: 150, c: 200, f: 60, kcal: 1940 } });
assert(plan.name === 'Fase 1' && plan.meals[0].foods[0].name === 'Pollo' && plan.kcal === 1940, 'plan: contenuto intero non conservato');
const day = tplPlanOf({ kind: 'day', name: 'Giornata tipo', data: { meals: [{ n: 'Colazione', p: 30, c: 50, f: 15, foods: [{ name: 'Uova', g: 100 }] }, { n: 'Cena', p: 40, c: 30, f: 20, foods: [] }] } });
assert(day.meals.length === 2 && day.p === 70 && day.kcal === 70 * 4 + 80 * 4 + 35 * 9, 'day: pasti e totali non corretti');
const meal = tplPlanOf({ kind: 'meal', name: 'Colazione proteica', data: { n: 'Colazione', p: 35, c: 40, f: 12, kcal: 408, foods: [{ name: 'Yogurt greco', g: 200 }] } });
assert(meal.meals.length === 1 && meal.meals[0].foods[0].name === 'Yogurt greco' && meal.kcal === 408, 'meal: pasto singolo non avvolto correttamente');
const supp = tplPlanOf({ kind: 'supp', name: 'Base', data: { items: [{ name: 'Creatina', dose: '5 g' }] } });
assert(supp.items[0].name === 'Creatina' && supp.name === 'Base', 'supp: items non conservati');
// la copia non muta il modello originale
plan.meals[0].foods[0].g = 999;
assert(tplPlanOf({ kind: 'plan', name: 'x', data: { meals: [{ foods: [{ g: 1 }] }] } }).meals[0].foods[0].g === 1, 'tplPlanOf deve clonare');

// 5) salvataggio dall'editor: il tipo di modello conserva la sua forma (meal = pasto, day = pasti, plan = piano)
assert(pl.includes("if (tpl.kind === 'meal') T = Object.assign(clone(P.meals[0] || {}), { name: P.name })"), 'salvataggio modello pasto: forma non preservata');
assert(pl.includes("else if (tpl.kind === 'day') T = { name: P.name, meals: clone(P.meals) }"), 'salvataggio modello giornata: forma non preservata');
assert(pl.includes("await saveTpl(tpl, 'plan', T, fo)"), 'salvataggio modello piano assente');
assert(pl.includes("await saveTpl(tpl, 'supp', T, fo)"), 'salvataggio modello integrazione assente');

// 6) gli editor globali inoltrano il modello (tpl) invece di perderlo
assert(pl.includes('window.mealEditor = (id, name, draft, tpl) => mealEditor(id, name, draft, tpl)'), 'window.mealEditor perde tpl');
assert(pl.includes('window.suppEditor = (id, name, draft, tpl) => suppEditor(id, name, draft, tpl)'), 'window.suppEditor perde tpl');

// 7) dopo il salvataggio la lista Modelli si aggiorna (dc-tpl) e la vista modelli in Piani usa "Vedi"
assert(cp.includes("addEventListener('dc-tpl', on)"), 'lista Modelli non si aggiorna dopo il salvataggio');
assert(pl.includes('data-tv="${t.id}">Vedi</button>'), 'lista modelli in Piani: tasto non rinominato Vedi');
assert(pl.includes("['Modifica', () => openEd(t)]]"), 'dalla vista modello manca Modifica verso l\'editor');

console.log('test-modelli-vedi: OK');
