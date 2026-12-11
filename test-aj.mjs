import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let pass = 0, fail = 0;
const T = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };

// DOM minimo
function fakeEl() {
  return { children: [], style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, appendChild(c) { this.children.push(c); return c; }, addEventListener() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, remove() {}, isConnected: true };
}
const listeners = {};
const documentStub = {
  readyState: 'complete', body: fakeEl(), head: fakeEl(),
  createElement: () => fakeEl(), getElementById: () => null,
  addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
  querySelector: () => null, querySelectorAll: () => []
};
const sandbox = { console, setTimeout, clearTimeout, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } } };
sandbox.window = sandbox; sandbox.document = documentStub; sandbox.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
sandbox.dispatchEvent = () => true; sandbox.addEventListener = () => {};
sandbox.window.DC = { prof: { prefs: {} } };
vm.createContext(sandbox);
const load = f => vm.runInContext(readFileSync(new URL('./web/' + f, import.meta.url), 'utf8'), sandbox);
load('planhist.js'); load('globalhist.js'); load('foodpreset.js');
const PH = sandbox.window.PLANHIST, GH = sandbox.window.GHIST, FP = sandbox.window.FOODPRE;

// 1) Indietro disabilitato a riposo anche dopo normalizzazione all'apertura (rebaseline reset)
let st = { g: 100 };
const h = PH.createHist(() => JSON.parse(JSON.stringify(st)), s => { st = s; });
st.g = 101; h.commit('Modifica'); // normalizzazione fantasma all'apertura
h.rebaseline();
T('a riposo canUndo=false', h.canUndo() === false);
T('a riposo canRedo=false', h.canRedo() === false);
T('a riposo non dirty', h.isDirty() === false);
st.g = 150; h.commit('Quantità alimento');
T('dopo modifica canUndo=true', h.canUndo() === true);
T('undoLabel', h.undoLabel() === 'Quantità alimento');
T('undo ripristina', h.undo() === 'Quantità alimento' && st.g === 101);
T('redo riapplica', h.redo() === 'Quantità alimento' && st.g === 150);
T('status Salvato alle', PH.statusText({ isDirty: () => false }, { state: () => 'saved', lastAt: () => new Date(2026, 11, 11, 9, 5) }, true) === 'Salvato alle 09:05');
T('autosave default spento', PH.proAutosave() === false);
T('override piano prevale (true)', PH.resolveAuto(true) === true);
T('override piano prevale (false)', PH.resolveAuto(false) === false);
T('barHtml con Annulla/Ripeti', /↩ Annulla/.test(PH.barHtml(null)) && /Ripeti ↪/.test(PH.barHtml(null)));
T('barHtml Salvataggio automatico', /Salvataggio automatico/.test(PH.barHtml(null)));

// 2) Storico globale: inverse lato server (mock sb)
const db = { meal_plans: new Map(), workouts: new Map() };
const sb = { from: t => ({
  upsert: async row => { db[t].set(row.client_id, row.plan); return { error: null }; },
  delete: () => ({ eq: async (c, v) => { db[t].delete(v); return { error: null }; } }),
  update: row => ({ eq: async (c, v) => { const cur = db[t].get(v) || {}; db[t].set(v, { ...cur, ...row }); return { error: null }; } }),
  insert: async row => { db[t].set(row.id, row); return { error: null }; }
}) };
db.meal_plans.set('c1', { kcal: 3000 });
GH.recordPlan(sb, 'meal_plans', 'c1', 'pro1', { kcal: 3000 }, { kcal: 3200 }, 'Piano alimentare');
db.meal_plans.set('c1', { kcal: 3200 }); // salvataggio già avvenuto
await GH.undo();
T('annulla piano ripristina lato server', db.meal_plans.get('c1').kcal === 3000);
await GH.redo();
T('ripeti piano riapplica', db.meal_plans.get('c1').kcal === 3200);
// assegnazione annullata rimuove
GH.recordPlan(sb, 'meal_plans', 'c2', 'pro1', null, { kcal: 2000 }, 'Assegnazione «Base»');
db.meal_plans.set('c2', { kcal: 2000 });
await GH.undo();
T('annulla assegnazione rimuove', !db.meal_plans.has('c2'));
// spostamento calendario annullato ripristina
let ev = { s: '10:00', e: '11:00' };
GH.record('Spostamento «Check-in»', async () => { ev = { s: '10:00', e: '11:00' }; }, async () => { ev = { s: '12:00', e: '13:00' }; });
ev = { s: '12:00', e: '13:00' };
await GH.undo();
T('annulla spostamento ripristina orario', ev.s === '10:00');
// nuova azione azzera il ramo Ripeti
GH.record('Nuova azione', async () => {}, async () => {});
T('ramo Ripeti azzerato', GH.canRedo() === false);
// non reversibili escluse con messaggio
GH.recordIrreversible('Eliminazione definitiva', 'eliminazione definitiva non reversibile');
T('non reversibile: undo salta alla precedente', GH.canUndo() === true);
await GH.undo(); // annulla 'Nuova azione'
T('dopo annulla, redo disponibile', GH.canRedo() === true);
// limite 50
for (let i = 0; i < 60; i++) GH.record('A' + i, async () => {}, async () => {});
T('storico limitato a 50', GH._stack().length === 50);

// 3) Ricerca «pol»: pollo sopra MI POL GEL
const L = [
  { name: 'MI POL GEL', brand: 'Prozis', kcal: 319 },
  { name: 'Petto di pollo', kcal: 165 },
  { name: 'Pollo all\'ananas', kcal: 140 },
  { name: 'Proteine in polvere', kcal: 380 }
];
const ranked = FP.rank(L, 'pol', { fav: [], recent: {} });
T('pol: primo risultato è pollo', /pollo/i.test(ranked[0].name));
T('pol: MI POL GEL non primo', ranked[0].name !== 'MI POL GEL');
const favRanked = FP.rank(L, 'pol', { fav: [FP.foodKey(L[0])], recent: {} });
T('preferiti restano primi (regole Y)', favRanked[0].name === 'MI POL GEL');

// 4) Ascolta/Guida: presenza nei sorgenti patchati
const cv = readFileSync(new URL('./web/coachvoice.js', import.meta.url), 'utf8');
const cg = readFileSync(new URL('./web/coachgen.js', import.meta.url), 'utf8');
T('Ascolta su ogni bolla (bubbleText robusto)', /bubbleText/.test(cv) && /▶ Ascolta/.test(cv));
T('nessun autoplay guida', /cg-guide/.test(cv) && /autoSpeakDecision/.test(cv));
T('Guida evidente', /❓ Guida/.test(cg));
const tr = readFileSync(new URL('./web/train.js', import.meta.url), 'utf8');
T('soloEditor con PLANHIST', /function soloEditor/.test(tr) && /createHist\(snap/.test(tr));
T('soloEditor autosave selezionabile', /soloAuto:/.test(tr) && /resolveAuto\(autoVal\)/.test(tr));
T('soloEditor chiusura con conferma se dirty', /PLANHIST\.confirmClose\(\)/.test(tr) && /isDirty\(\)/.test(tr));
const th = readFileSync(new URL('./web/theme.js', import.meta.url), 'utf8');
T('impostazione base etichetta chiara', /Salvataggio automatico piani/.test(th) && /Predefinito: spento/.test(th));

console.log(`${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
