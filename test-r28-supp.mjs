// r28 — fix Ripeti editor Integrazione (verifica live 2026-12-11):
// l'espansione di un elemento non deve creare voci storico «Modifica» fantasma,
// le modifiche a dose/campi testo devono essere tracciate e ripetibili (undo/redo).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let pass = 0, fail = 0;
const T = (n, c) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n); } };

const sandbox = { console, setTimeout, clearTimeout };
sandbox.window = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL('./web/planhist.js', import.meta.url), 'utf8'), sandbox);
const PH = sandbox.window.PLANHIST;
T('PLANHIST caricato', !!PH && typeof PH.createHist === 'function');

// --- simulazione editor Integrazione: stato {P, openS, sv}, dataOf = solo P ---
let st = { P: { name: 'Protocollo', items: [{ name: 'Creatina', dose: 5 }] }, openS: [], sv: null };
let applied = null;
const hist = PH.createHist(
  () => JSON.parse(JSON.stringify(st)),
  s => { st = JSON.parse(JSON.stringify(s)); applied = st; },
  { dataOf: s => JSON.stringify(s.P) }
);

// espansione elemento (solo vista): nessuna voce storico, Indietro resta spento
st.openS = [0]; hist.commit('Modifica');
T('espansione elemento: nessuna voce storico', hist.canUndo() === false && hist.isDirty() === false);
T('espansione elemento: Indietro spento a riposo', hist.canUndo() === false);

// collasso: idem
st.openS = []; hist.commit('Modifica');
T('collasso elemento: nessuna voce storico', hist.canUndo() === false);

// modifica dose 5g -> 6g tracciata (l'espansione passa da histTick come nell'editor)
st.openS = [0]; hist.commit('');
st.P.items[0].dose = 6; hist.commit('Dose Creatina', 'dose:0');
T('dose 5->6: voce storico creata', hist.canUndo() === true && hist.isDirty() === true);

// Annulla: torna 5g (vista preservata)
const lb = hist.undo();
T('Annulla: etichetta dose', lb === 'Dose Creatina');
T('Annulla: dose torna 5', st.P.items[0].dose === 5);
T('Annulla: espansione preservata (vista nello snapshot)', JSON.stringify(st.openS) === '[0]');

// Ripeti: riapplica 6g (il difetto live: restava 5g)
const lb2 = hist.redo();
T('Ripeti: etichetta dose', lb2 === 'Dose Creatina');
T('Ripeti: dose riapplicata 6', st.P.items[0].dose === 6);

// nome protocollo tracciato
st.P.name = 'Protocollo A'; hist.commit('Nome del protocollo', 'spNm');
hist.undo();
T('nome protocollo: annullato', st.P.name === 'Protocollo');
hist.redo();
T('nome protocollo: ripetuto', st.P.name === 'Protocollo A');

// coalescenza digitazione dose: 6 -> 65 -> 650 una sola voce
hist.rebaseline();
st.P.items[0].dose = 65; hist.commit('Dose Creatina', 'dose:0');
st.P.items[0].dose = 650; hist.commit('Dose Creatina', 'dose:0');
hist.undo();
T('coalescenza: un solo passo indietro alla dose iniziale', st.P.items[0].dose === 6 && hist.canUndo() === false);

// --- editor pasti: cambiare giornata attiva (dIx) non crea voci ---
let meal = { P: { meals: [{ n: 'Colazione' }] }, dIx: 0, act: [0] };
const mh = PH.createHist(() => JSON.parse(JSON.stringify(meal)), s => { meal = JSON.parse(JSON.stringify(s)); }, { dataOf: s => JSON.stringify(s.P) });
meal.dIx = 1; mh.commit('Modifica');
T('pasti: cambio giornata attiva senza voce storico', mh.canUndo() === false);
meal.P.meals[0].n = 'Pranzo'; mh.commit('Nome pasto');
mh.undo(); T('pasti: annulla nome', meal.P.meals[0].n === 'Colazione');
mh.redo(); T('pasti: ripeti nome', meal.P.meals[0].n === 'Pranzo');

// --- editor allenamento: cambio microciclo (tv) non crea voci ---
let wk = { W: { name: 'Upper', items: [{ sets: 3 }] }, tv: 0, openE: [] };
const wh = PH.createHist(() => JSON.parse(JSON.stringify(wk)), s => { wk = JSON.parse(JSON.stringify(s)); }, { dataOf: s => JSON.stringify(s.W) });
wk.tv = 1; wk.openE = [0]; wh.commit('Modifica');
T('allenamento: cambio microciclo/espansione senza voce storico', wh.canUndo() === false);
wk.W.items[0].sets = 4; wh.commit('Serie');
wh.undo(); T('allenamento: annulla serie', wk.W.items[0].sets === 3);
wh.redo(); T('allenamento: ripeti serie', wk.W.items[0].sets === 4);

// --- controlli sorgente plans.js: tracciamento live integrazione ---
const pl = readFileSync(new URL('./web/plans.js', import.meta.url), 'utf8');
T('plans: dataOf su P in entrambi gli editor', (pl.match(/dataOf: st => JSON\.stringify\(st\.P\)/g) || []).length === 2);
T('plans: listener input traccia dose in tempo reale', /addEventListener\('input'/.test(pl) && /Dose /.test(pl));
T('plans: nome protocollo tracciato (spNm/spNo)', /spNm/.test(pl) && /Nome del protocollo/.test(pl));
T('plans: stog/sv senza etichetta Modifica', /a === 'stog'/.test(pl) && !/stog: 'Modifica'/.test(pl));
T('plans: chiusura con conferma in-app (plConfirm)', /plConfirm\('Modifiche non salvate'/.test(pl));
const tr = readFileSync(new URL('./web/train.js', import.meta.url), 'utf8');
T('train: dataOf su W', /dataOf: st => JSON\.stringify\(st\.W\)/.test(tr));
T('train: conferma in-app PLANHIST.confirmClose', /PLANHIST\.confirmClose\(\)/.test(tr));
T('planhist: confirmClose esportata', typeof PH.confirmClose === 'function');

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
