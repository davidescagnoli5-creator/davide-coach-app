// Test: stampa ricetta funzionante + ricetta aggiunta al piano settimanale visibile nel diario.
// Esegui: node tools/test-ricette-diario-stampa.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const rc = readFileSync(new URL('../web/ricettario/app.js', import.meta.url), 'utf8');
const idx = readFileSync(new URL('../web/ricettario/index.html', import.meta.url), 'utf8');
const dy = readFileSync(new URL('../web/diary.js', import.meta.url), 'utf8');

/* ---------- 1) STAMPA: niente più window.print() nudo dentro l'iframe ---------- */
assert(!rc.includes("setTimeout(() => document.body.classList.remove('print-recipe'), 500)"), 'la classe di stampa non deve essere tolta dopo 500 ms');
assert(rc.includes('function recipePrintHtml(r)'), 'manca il documento di stampa dedicato');
assert(rc.includes("window.open('', '_blank')"), 'la stampa deve aprire una finestra nuova (gesto utente)');
assert(rc.includes("parent.postMessage({ t: 'rc-print', html }, '*')"), 'manca il fallback: stampa dalla pagina dell\'app');
assert(rc.includes("window.addEventListener('afterprint', done, { once: true })"), 'la classe di stampa va tolta a stampa finita');
assert(rc.includes('type="button" onclick="printRecipe()" style="cursor:pointer"'), 'il pulsante Stampa ricetta deve essere un button cliccabile');
assert(idx.includes('body.print-recipe #recipe-modal-content { max-height: none !important; overflow: visible !important;'), 'CSS stampa: contenuto ricetta non deve restare tagliato');

// comportamento: il documento di stampa contiene titolo, valori, ingredienti con quantità, procedimento
{
  const start = rc.indexOf('function recipePrintHtml(r)'), end = rc.indexOf('window.printRecipe = function');
  assert(start > 0 && end > start, 'blocco stampa non trovato');
  const code = `
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const qtyLabel = i => i.qty + ' ' + i.unit;
    const MEAL = { pranzo: 'Primo / Piatto unico' };
    const MD = { id: 'r1', view: { ings: [{ name: 'Petto di pollo', qty: 180, unit: 'g' }, { name: 'Riso', qty: 90, unit: 'g' }], adds: [{ name: 'Olio EVO', qty: 10, unit: 'g' }], est: { kcal: 620, p: 48, c: 70, f: 12 } } };
    const scaleFor = () => { throw new Error('scaleFor non deve servire con la vista corrente'); };
    ${rc.slice(start, end)}
    recipePrintHtml({ id: 'r1', title: 'Pollo e riso', meal: 'pranzo', style: 'fit', time: 25, emoji: '🍗', steps: ['Cuoci il riso.', 'Griglia il pollo.'], swapNote: 'Pollo ⇄ tacchino' });
  `;
  const html = vm.runInNewContext(code, {});
  for (const s of ['Pollo e riso', '620', '48 g', 'Petto di pollo', '180 g', 'Riso', '90 g', 'Olio EVO', 'Cuoci il riso.', 'Griglia il pollo.', 'window.print()']) assert(html.includes(s), 'documento di stampa senza: ' + s);
  assert(html.startsWith('<!DOCTYPE html>'), 'il documento di stampa deve essere autonomo');
}

/* ---------- 2) RICETTARIO → DIARIO: ogni aggiunta al piano viene inviata all'app ---------- */
assert(rc.includes('function diaryPayload(r, d, s)'), 'manca il payload per il diario');
assert(rc.includes("Object.assign({ t: 'rc-diary-add' }, diaryPayload(r, d, s))"), 'addToPlan deve inviare rc-diary-add');
assert(rc.includes('diaryAdd(byId(id), d, s);'), 'addToPlan/setPlan devono chiamare diaryAdd');
assert(rc.includes("parent.postMessage({ t: 'rc-diary-remove', dayIdx: +d, slot: s }, '*')"), 'togliere dallo slot deve togliere anche dal diario');
assert(rc.includes("{ t: 'rc-diary-plan', items }"), 'il menu compilato in automatico deve andare nel diario');
assert(rc.includes("{ t: 'rc-diary-plan-clear' }"), 'svuotare il menu deve svuotare le voci del piano nel diario');
assert(rc.includes('ingredients: list'), 'il payload deve portare gli ingredienti con i grammi');
assert(rc.includes('grams: list.reduce'), 'il payload deve portare i grammi totali');
assert(rc.includes('MD.view = { ings, adds, est: E };'), 'la vista corrente deve conservare i valori scalati per stampa e diario');

/* ---------- 3) DIARIO: riceve, scrive in food_diary e mostra la ricetta ---------- */
assert(dy.includes("if (e.origin !== location.origin) return;"), 'i messaggi vanno accettati solo dalla stessa origine');
for (const t of ['rc-diary-add', 'rc-diary-plan', 'rc-diary-remove', 'rc-diary-plan-clear', 'rc-print']) assert(dy.includes(`m.t === '${t}'`), 'listener diario senza ' + t);
assert(dy.includes("from('food_diary').insert"), 'la ricetta deve essere scritta in food_diary');
assert(dy.includes('rcId: m.rcId, rcPlan: 1'), 'la riga deve portare rcId/rcPlan per dedupe e rimozione');
assert(dy.includes("x.data.rcId === m.rcId && (x.meal || '') === meal"), 'ri-aggiungere la stessa ricetta deve sostituire, non duplicare');
assert(dy.includes("window.NUTRI.show('dia')"), 'dopo l\'aggiunta il diario deve aprirsi sul giorno scelto');
assert(dy.includes('day >= iso(Date.now() + 7 * 864e5)'), 'il diario deve poter mostrare i giorni futuri della settimana (ricette pianificate)');
assert(dy.includes("r.data.rcId ? 'Ricetta' : 'Alimento'"), 'nel diario la voce deve essere etichettata Ricetta');
assert(dy.includes('Ingredienti: ${r.data.ingredients'), 'nel diario devono comparire gli ingredienti della ricetta');
assert(dy.includes('function rcPrint(html)'), 'manca la stampa lato app (fallback rc-print)');

// comportamento: data della settimana (lun=0..dom=6), pasto dal piano, scrittura con dedupe
{
  const start = dy.indexOf('const RC_SLOTS'), end = dy.indexOf('async function rcShow');
  assert(start > 0 && end > start, 'blocco rc-* non trovato in diary.js');
  const code = `
    const R1 = n => Math.round((+n || 0) * 10) / 10;
    const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
    const lsKey = d => 'diary:' + d;
    const ls = new Map();
    const localStorage = { getItem: k => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, v) };
    let rows = [], day = '2026-12-09';
    const store = [];
    const sb = { from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ order: async () => ({ data: store.filter(x => x.day === day0), error: null }) }) }) }),
      insert: row => ({ select: () => ({ single: async () => { const r = { ...row, id: 'id' + store.length, created_at: new Date().toISOString() }; store.push(r); return { data: r, error: null }; } }) }),
      delete: () => ({ eq: async (k, v) => { const i = store.findIndex(x => x.id === v); if (i >= 0) store.splice(i, 1); return { error: null }; } })
    }) };
    let day0 = '2026-12-09';
    const dc = () => ({ me: { id: 'u1' }, prof: { role: 'client', pro_id: 'p1' }, sb });
    const plan = () => ({ meals: [{ n: 'Colazione' }, { n: 'Pranzo' }, { n: 'Merenda' }, { n: 'Cena' }] });
    const mealsOf = P => P.meals;
    ${dy.slice(start, end)}
    (async () => {
      const out = {};
      out.mon = rcDateFor(0, '2026-12-09'); out.wed = rcDateFor(2, '2026-12-09'); out.sun = rcDateFor(6, '2026-12-13');
      out.mealSpuntino = rcMealFor('spuntino'); out.mealCena = rcMealFor('cena'); out.mealPranzo = rcMealFor('pranzo');
      const m = { rcId: 'r1', title: 'Pollo e riso', dayIdx: 2, slot: 'pranzo', kcal: 620, p: 48, c: 70, f: 12, grams: 280, ingredients: [{ name: 'Petto di pollo', g: 180 }, { name: 'Riso', g: 90 }] };
      out.w1 = await rcWrite('2026-12-09', m);
      out.w2 = await rcWrite('2026-12-09', { ...m, kcal: 650 }); // stessa ricetta: sostituisce
      out.store = store.map(x => ({ day: x.day, meal: x.meal, name: x.name, kcal: x.kcal, rcId: x.data.rcId, ing: x.data.ingredients.length, client: x.client_id }));
      await rcDeleteWhere('2026-12-09', x => x.data && x.data.rcPlan && x.data.slot === 'pranzo');
      out.afterRemove = store.length;
      return out;
    })();
  `;
  const out = await vm.runInNewContext(code, { console });
  assert.equal(out.mon, '2026-12-07', 'lunedì della settimana di mer 2026-12-09');
  assert.equal(out.wed, '2026-12-09', 'mercoledì = giorno stesso');
  assert.equal(out.sun, '2026-12-13', 'domenica della stessa settimana');
  assert.equal(out.mealSpuntino, 'Merenda', 'spuntino ricettario → Merenda del piano');
  assert.equal(out.mealCena, 'Cena'); assert.equal(out.mealPranzo, 'Pranzo');
  assert(out.w1.ok && out.w2.ok, 'scritture nel diario fallite');
  assert.equal(out.store.length, 1, 'la stessa ricetta ri-aggiunta non deve duplicarsi');
  assert.deepEqual(out.store[0], { day: '2026-12-09', meal: 'Pranzo', name: 'Pollo e riso', kcal: 650, rcId: 'r1', ing: 2, client: 'u1' });
  assert.equal(out.afterRemove, 0, 'togliere dallo slot deve rimuovere la voce dal diario');
}

console.log('test-ricette-diario-stampa: OK');
