// Test del messaggio guida dell'assistente del coach: di default visibile, spegnibile da Aspetto.
// Esegui: node tools/test-cg-guide.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const cg = readFileSync(new URL('../web/coachgen.js', import.meta.url), 'utf8');
const th = readFileSync(new URL('../web/theme.js', import.meta.url), 'utf8');

// 1) la regola di visibilità è quella vera di coachgen.js (estratta, non riscritta)
const m = cg.match(/const guideOn = \(\) => \{[^}]+\};/);
assert(m, 'guideOn non trovata in coachgen.js');
let prof = null; const store = {};
const dc = () => ({ prof });
const localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
const guideOn = eval(m[0].replace('const guideOn =', ''));

// default: nessuna preferenza salvata -> visibile
prof = { prefs: {} }; assert(guideOn() === true, 'default: messaggio guida visibile');
prof = null; assert(guideOn() === true, 'default senza profilo: visibile');

// toggle off: persiste in profiles.prefs.cgGuide e nasconde
prof = { prefs: { cgGuide: false } }; assert(guideOn() === false, 'cgGuide=false: nascosto');
// copia locale (dispositivo) coerente con la preferenza
store.cgGuide = '0'; prof = { prefs: {} }; assert(guideOn() === false, 'copia locale 0: nascosto');
// la preferenza sul profilo vince sulla copia locale
prof = { prefs: { cgGuide: true } }; assert(guideOn() === true, 'profilo true vince sulla copia locale');

// toggle on: ripristina
prof = { prefs: { cgGuide: true } }; store.cgGuide = '1'; assert(guideOn() === true, 'cgGuide=true: visibile di nuovo');
// altro professionista senza preferenza: non influenzato
prof = { prefs: {} }; delete store.cgGuide; assert(guideOn() === true, 'altro professionista: default visibile');

// 2) coachgen rispetta la preferenza all'ingresso e al cambio
assert(cg.includes("else if (guideOn()) bubble('a', '', guideText(), 'cg-guide')"), 'enter() non rispetta guideOn');
assert(cg.includes("addEventListener('dc-cgguide', syncGuide)"), 'syncGuide non agganciata al cambio toggle');
assert(cg.includes("addEventListener('dc-auth', syncGuide)"), 'syncGuide non agganciata al login');
assert(cg.includes("msgs.querySelector('.cg-guide')"), 'syncGuide non rimuove la bolla guida');
assert(cg.includes('Puoi chiedere modifiche alla proposta finché non ti convince.'), 'testo guida cambiato');
assert(cg.includes('Non hai ancora clienti collegati'), 'messaggio senza clienti rimosso');

// 3) Aspetto: toggle presente solo per i professionisti, con salvataggio in profiles.prefs
assert(th.includes('Mostra il messaggio guida dell\'assistente'), 'etichetta toggle assente in Aspetto');
assert(th.includes('id="thCgGuide"'), 'checkbox toggle assente');
assert(th.includes("DC.prof.role === 'pro'"), 'toggle non limitato ai professionisti');
assert(th.includes('{ cgGuide: v }'), 'salvataggio profiles.prefs.cgGuide assente');
assert(th.includes("localStorage.setItem('cgGuide'"), 'copia locale cgGuide assente');
assert(th.includes("new CustomEvent('dc-cgguide'"), 'evento dc-cgguide non emesso');
const m2 = th.match(/const cgGuideCur = \(\) => \{[^}]+\};/);
assert(m2, 'cgGuideCur non trovata in theme.js');
// theme e coachgen leggono la stessa chiave con lo stesso default
assert(m2[0].includes('prefs.cgGuide') && m2[0].includes("!== '0'"), 'cgGuideCur incoerente con guideOn');

console.log('test-cg-guide: tutti i controlli superati');
