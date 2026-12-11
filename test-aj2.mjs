import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let pass = 0, fail = 0;
const T = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL:', name); } };

function fakeEl() {
  const el = { children: [], style: {}, dataset: {}, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    setAttribute() {}, appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, addEventListener() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, remove() { this.isConnected = false; }, isConnected: true, innerHTML: '', textContent: '' };
  return el;
}
const listeners = {};
const body = fakeEl(); const head = fakeEl();
const documentStub = {
  readyState: 'complete', body, head,
  createElement: () => fakeEl(), getElementById: () => null,
  addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
  querySelector: () => null, querySelectorAll: () => []
};
const loc = { hash: '#dashboard', href: 'https://x/#dashboard' };
const hist = { state: null, stack: [], pushState(s) { this.state = s; this.stack.push(s); }, back() { this.state = this.stack.pop() || null; (listeners.popstate || []).forEach(f => f({ state: this.state })); } };
const sandbox = { console, setTimeout, clearTimeout, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, Event: class { constructor(t) { this.type = t; } } };
sandbox.window = sandbox; sandbox.document = documentStub; sandbox.location = loc; sandbox.history = hist;
sandbox.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
sandbox.sessionStorage = sandbox.localStorage;
sandbox.dispatchEvent = () => true;
sandbox.addEventListener = (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); };
sandbox.requestAnimationFrame = fn => fn();
sandbox.MutationObserver = class { constructor(fn) { this.fn = fn; } observe() {} };
sandbox.scrollTo = () => {}; sandbox.window.scrollY = 0;
vm.createContext(sandbox);
const load = f => vm.runInContext(readFileSync(new URL('./web/' + f, import.meta.url), 'utf8'), sandbox);
load('backnav.js'); load('perf.js');
const BN = sandbox.window.BACKNAV, PF = sandbox.window.PERF;

T('stack iniziale dashboard', BN.stack().join() === 'dashboard');
// entra in Clienti poi scheda (hash con sotto-stato)
loc.hash = '#clienti'; (listeners.hashchange || []).forEach(f => f());
T('push clienti', BN.stack().join() === 'dashboard,clienti');
loc.hash = '#piani'; (listeners.hashchange || []).forEach(f => f());
T('push piani (matriosca)', BN.stack().join() === 'dashboard,clienti,piani');
// indietro: torna alla sezione precedente reale
BN.back(); // history.back stub -> popstate, ma hashchange simulato sotto
loc.hash = '#clienti'; (listeners.hashchange || []).forEach(f => f());
T('indietro torna a clienti', BN.stack().join() === 'dashboard,clienti');
// stato preservato: provider settimana mappa
let wk = 3;
BN.registerState('mappa', () => wk, v => { wk = v; });
loc.hash = '#mappa'; (listeners.hashchange || []).forEach(f => f());
wk = 5; // utente cambia settimana: snapshot al push successivo
loc.hash = '#piani'; (listeners.hashchange || []).forEach(f => f());
wk = 0;
loc.hash = '#mappa'; (listeners.hashchange || []).forEach(f => f());
T('stato settimana ripristinato', wk === 5);
// perf: misura click->paint
PF.mark('clienti');
T('perf registra tempo', PF.last() && PF.last().route === 'clienti' && PF.last().ms >= 0);
T('perf report per rotta', PF.report().some(r => r.route === 'clienti'));
// sorgenti: overlay nello stack + Android back
const bn = readFileSync(new URL('./web/backnav.js', import.meta.url), 'utf8');
T('overlay pushState dedicato', /pushState\(\{ dcOv:/.test(bn));
T('popstate chiude overlay', /addEventListener\('popstate'/.test(bn));
T('freccia indietro in alto a sinistra', /bnBack/.test(bn) && /left:10px/.test(bn));
const cp = readFileSync(new URL('./web/coachpro.js', import.meta.url), 'utf8');
T('coachpro due ondate', /prima ondata/.test(cp) && /seconda ondata in sottofondo/.test(cp));
T('prefetch idle registrato', /PERF\.prefetch/.test(cp));
const ap = readFileSync(new URL('./web/app.js', import.meta.url), 'utf8');
T('route senza scroll forzato con BACKNAV', /if\(!window\.BACKNAV\)window\.scrollTo\(0,0\)/.test(ap));

console.log(`${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
