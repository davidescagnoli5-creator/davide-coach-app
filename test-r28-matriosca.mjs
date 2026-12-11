// r28 — navigazione matriosca (Davide 2026-12-11 15:31 WET): indietro = sezione precedente
// reale (stack), overlay chiusi dal tasto indietro, stato preservato (scroll, campi,
// settimana mappa via provider), etichette destinazione. Percorsi simulati:
// Clienti→piani→editor(overlay)→pasto→alimento e ritorno; questionari→questionario;
// calendario→evento; messaggi→chat; Dati salute→categoria; mappa→fase.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let pass = 0, fail = 0;
const T = (n, c) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n); } };

// ---- DOM finto minimo ----
const listeners = {};
const scrolls = [];
let hash = '#oggi';
const histStack = [{ state: null, hash }];
let histIx = 0;
const overlays = [];
function mkOverlay(cls, withClose) {
  const o = { className: cls, isConnected: true, nodeType: 1, clicked: false, removed: false,
    matches: sel => sel.split(',').some(s => s.trim() === '.' + cls),
    querySelector: sel => (withClose && /data-a="close"|data-plx|data-x/.test(sel)) ? { click: () => { o.clicked = true; removeOverlay(o); } } : null,
    querySelectorAll: () => [],
    remove: () => removeOverlay(o) };
  overlays.push(o); moCb([{ addedNodes: [o], removedNodes: [] }]); return o;
}
function removeOverlay(o) { o.isConnected = false; o.removed = true; const i = overlays.indexOf(o); if (i >= 0) overlays.splice(i, 1); moCb([{ addedNodes: [], removedNodes: [o] }]); }
let moCb = () => {};
const fields = {}; // id -> {id,type,value,checked,dispatchEvent}
const documentStub = {
  readyState: 'complete',
  body: { appendChild: () => {} },
  head: { appendChild: () => {} },
  createElement: () => ({ className: '', style: {}, classList: { toggle: () => {} }, setAttribute: () => {}, addEventListener: () => {}, isConnected: true }),
  querySelectorAll: sel => {
    if (sel.includes('.view.on')) return Object.values(fields);
    if (sel.includes('.plO')) return overlays.slice();
    return [];
  },
  getElementById: id => fields[id] || null,
  addEventListener: () => {}
};
const sandbox = {
  console, setTimeout, clearTimeout,
  document: documentStub,
  location: { get hash() { return hash; }, href: 'https://app.test/' },
  history: {
    get state() { return histStack[histIx].state; },
    pushState: (st) => { histStack.length = histIx + 1; histStack.push({ state: st, hash }); histIx++; },
    back: () => { if (histIx > 0) { histIx--; const prev = histStack[histIx]; const changed = prev.hash !== hash; hash = prev.hash; fire('popstate', {}); if (changed) fire('hashchange', {}); } }
  },
  MutationObserver: class { constructor(cb) { moCb = cb; } observe() {} },
  requestAnimationFrame: cb => cb(),
  Event: class { constructor(t) { this.type = t; } },
  addEventListener: (t, cb) => { (listeners[t] = listeners[t] || []).push(cb); },
  scrollY: 0,
  scrollTo: (x, y) => scrolls.push(y)
};
sandbox.window = sandbox; sandbox.self = sandbox;
function fire(t, e) { (listeners[t] || []).forEach(cb => cb(e)); }
function go(h) { histStack.length = histIx + 1; histStack.push({ state: null, hash: h }); histIx++; hash = h; fire('hashchange', {}); }
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL('./web/backnav.js', import.meta.url), 'utf8'), sandbox);
const BN = sandbox.window.BACKNAV;
T('BACKNAV caricato', !!BN);
T('avvio: stack con sezione iniziale', BN.stack().join() === 'oggi');

// Percorso 1: Clienti → cliente (piani) → editor (overlay) → ritorno passo passo
go('#clienti');
fields.filtro = { id: 'filtro', type: 'text', value: 'rossi', dispatchEvent: () => {} };
sandbox.scrollY = 420;
go('#piani');
T('Clienti→Piani: stack', BN.stack().join() === 'oggi,clienti,piani');
const ed = mkOverlay('plO', true);
T('editor aperto: entra nello stack (depth+1)', BN.depth() === 4);
T('editor aperto: history marker dcOv', sandbox.history.state && sandbox.history.state.dcOv === 1);
BN.back(); // freccia indietro con overlay aperto: chiude l'overlay, non cambia sezione
T('indietro da editor: overlay chiuso via suo pulsante Chiudi', ed.clicked === true && ed.removed === true);
T('indietro da editor: sezione resta Piani', BN.stack().join() === 'oggi,clienti,piani');
BN.back(); // indietro di sezione: torna a Clienti con stato
T('indietro Piani→Clienti: stack pop', BN.stack().join() === 'oggi,clienti');
T('stato preservato: scroll Clienti ripristinato (420)', scrolls.includes(420));
T('stato preservato: filtro Clienti intatto', fields.filtro.value === 'rossi');

// Tasto indietro Android/browser (popstate) chiude l'overlay superiore senza uscire
go('#piani');
const ed2 = mkOverlay('plO', true);
sandbox.history.back();
T('popstate Android: overlay chiuso', ed2.removed === true);
T('popstate Android: resta in app (sezione Piani)', BN.stack().includes('piani'));

// Percorso 2: Questionari → questionario (overlay .xo) → indietro
go('#anamnesi');
const q = mkOverlay('xo', true);
BN.back();
T('questionario: indietro chiude il questionario', q.removed === true && BN.stack().at(-1) === 'anamnesi');

// Percorso 3: Calendario → evento (overlay) → indietro
go('#agenda');
const ev = mkOverlay('xo', true);
BN.back();
T('evento calendario: indietro chiude l\'evento', ev.removed === true && BN.stack().at(-1) === 'agenda');

// Percorso 4: Messaggi → chat (#messaggi&c=..) → indietro nativo alla lista
go('#messaggi');
go('#messaggi&c=42');
sandbox.history.back();
T('chat: indietro torna alla lista messaggi', BN.stack().at(-1) === 'messaggi');

// Percorso 5: Mappa → fase: settimana preservata via provider registerState
let mappaWk = 5;
BN.registerState('mappa', () => ({ wk: mappaWk }), v => { mappaWk = v.wk; });
go('#mappa'); mappaWk = 7;
go('#piani'); mappaWk = 0; // simulazione: lo stato vivo cambia altrove
BN.back();
T('mappa: settimana preservata al ritorno (7)', mappaWk === 7);

// Percorso 6: Dati salute → categoria: campi/scroll della vista preservati
go('#dispositivi');
fields.cat = { id: 'cat', type: 'text', value: 'sonno', dispatchEvent: () => {} };
sandbox.scrollY = 900;
go('#profilo');
BN.back();
T('Dati salute: categoria preservata al ritorno', fields.cat.value === 'sonno' && scrolls.includes(900));

// Overlay su overlay (editor → picker alimento): indietro chiude solo il superiore
go('#piani');
const edA = mkOverlay('plO', true);
const pk = mkOverlay('plO', true);
BN.back();
T('overlay su overlay: chiude solo il superiore', pk.removed === true && edA.removed === false);
BN.back();
T('overlay su overlay: poi chiude l\'editor', edA.removed === true);

// controlli sorgente: etichette destinazione e percorsi reali
const bn = readFileSync(new URL('./web/backnav.js', import.meta.url), 'utf8');
T('etichette destinazione (Clienti/Piani/Mappa)', /clienti: 'Clienti'/.test(bn) && /piani: 'Piani'/.test(bn) && /mappa: 'Mappa strategica'/.test(bn));
T('freccia in alto a sinistra con destinazione', /bnBack/.test(bn) && /'‹ ' \+ dest/.test(bn));
T('closeOverlay usa il percorso di chiusura dell\'editor', /data-a="close"/.test(bn) && /btn\.click\(\)/.test(bn));
const app = readFileSync(new URL('./web/app.js', import.meta.url), 'utf8');
T('provider settimana mappa registrato', /registerState\('mappa'/.test(app));
const pl = readFileSync(new URL('./web/plans.js', import.meta.url), 'utf8');
T('editor Piano: Chiudi con avviso in-app se modifiche non salvate', /plConfirm\('Modifiche non salvate'/.test(pl) && /data-a="close"/.test(pl));
const ix = readFileSync(new URL('./web/index.html', import.meta.url), 'utf8');
T('backnav incluso in index (build r28)', /backnav\.js\?v=20261211r28/.test(ix));

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
