// Test round 6 (Dashboard): rinomina "Oggi" -> "Dashboard" lato cliente e professionista,
// atterraggio di default del cliente sulla Dashboard, vecchi link #oggi funzionanti.
// Esegui: node tools/test-dashboard-r6.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const R = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const appSrc = R('../web/app.js');
const coachappSrc = R('../web/coachapp.js');
const coachproSrc = R('../web/coachpro.js');
const indexSrc = R('../web/index.html');
const extraSrc = R('../web/extra.js');

/* ---- A) etichette: la sezione oggi si chiama Dashboard ovunque è un'etichetta/titolo ---- */
assert.ok(appSrc.includes("oggi:'Dashboard'"), 'app.js: N.oggi = Dashboard');
assert.ok(!appSrc.includes("oggi:'Oggi'"), 'app.js: nessuna etichetta Oggi residua');
assert.ok(coachappSrc.includes("oggi: 'Dashboard'"), 'coachapp.js: LAB_CLI oggi = Dashboard');
assert.ok(coachproSrc.includes("['Dashboard', ['dashboard', 'segnali', 'agenda']]"), 'coachpro.js: gruppo pro rinominato Dashboard');
assert.ok(!coachproSrc.includes("['Oggi',"), 'coachpro.js: nessun gruppo Oggi residuo');
assert.ok(!extraSrc.includes('in Oggi'), 'extra.js: testi "in Oggi" aggiornati');
assert.ok(indexSrc.includes('Dashboard, Progressi e avatar si aggiornano da soli'), 'index: testo Dispositivi aggiornato');
assert.ok(appSrc.includes("'<h2>Integrazione di oggi</h2>'"), 'app.js: card integrazione rinominata');

/* ---- B) routing app.js: default e deep link legacy ---- */
const ids = new Set([...indexSrc.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
const viewIds = [...indexSrc.matchAll(/<section class="view" id="([^"]+)"/g)].map(m => m[1]);
function mkEl(id) {
  const cls = new Set();
  return {
    id: id || '', innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {}, value: '',
    clientWidth: 320, clientHeight: 200, children: [], childNodes: [],
    parentNode: { hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } },
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, f) => { f ? cls.add(c) : cls.delete(c); }, contains: c => cls.has(c) },
    addEventListener() {}, removeEventListener() {}, appendChild() {}, prepend() {}, insertAdjacentHTML() {},
    setAttribute() {}, getAttribute() { return null; }, querySelectorAll() { return []; }, querySelector() { return null; },
    closest() { return null; }, scrollIntoView() {}, focus() {}, click() {},
    getBoundingClientRect() { return { width: 320, height: 200, left: 0, top: 0 }; },
    setPointerCapture() {}, after() {}, before() {},
  };
}
function bootApp(hash) {
  const els = {};
  const views = viewIds.map(id => mkEl(id));
  const replaced = [];
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, JSON, Promise,
    URLSearchParams, URL, AbortController, Number, String, Array, Object, RegExp, Error, TypeError, ReferenceError, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} disconnect() {} },
    confirm: () => true, alert() {},
    Event: class { constructor(t) { this.type = t; } },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    dispatchEvent: () => true,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { hash, search: '', pathname: '/', replace: u => replaced.push(u), reload() {} },
    history: { replaceState() {} },
    navigator: {},
    document: {
      getElementById: id => (ids.has(id) ? (els[id] = els[id] || mkEl(id)) : null),
      querySelectorAll: sel => (sel === '.view' ? views : []),
      querySelector: () => null,
      createElement: () => mkEl(''),
      addEventListener() {},
      body: mkEl('body'),
      head: mkEl('head'),
      documentElement: mkEl('html'),
    },
    addEventListener() {}, removeEventListener() {},
    fetch: () => Promise.reject(new Error('offline')),
    requestAnimationFrame: f => f(),
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    scrollTo() {},
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  ctx.chart = els.chart = mkEl('chart');
  vm.createContext(ctx);
  vm.runInContext(appSrc, ctx, { filename: 'app.js' });
  return { ctx, els, views, replaced };
}
const onView = views => views.filter(v => v.classList.contains('on')).map(v => v.id);

// boot fresco senza hash: atterra sulla Dashboard (vista oggi)
let b = bootApp('');
assert.deepEqual(onView(b.views), ['v-oggi'], 'boot senza hash -> Dashboard (v-oggi)');
// vecchio deep link #oggi: funziona
b = bootApp('#oggi');
assert.deepEqual(onView(b.views), ['v-oggi'], 'deep link #oggi -> Dashboard');
// etichetta nav generata: link oggi con testo Dashboard (side + tabs)
assert.ok(/data-k="oggi">[^<]*<svg[^>]*>.*?<\/svg>Dashboard</.test(b.els.side.innerHTML.replace(/\s+/g, ' ')) || b.els.side.innerHTML.includes('data-k="oggi"') && b.els.side.innerHTML.includes('Dashboard'), 'side: etichetta Dashboard presente');
assert.ok(b.els.tabs.innerHTML.includes('data-k="oggi"') && b.els.tabs.innerHTML.includes('Dashboard'), 'tabs: etichetta Dashboard presente');
assert.ok(!/>Oggi</.test(b.els.side.innerHTML) && !/>Oggi</.test(b.els.tabs.innerHTML), 'nav: nessuna etichetta Oggi');
// route() esplicita verso altre sezioni resta intatta
b.ctx.location.hash = '#dispositivi'; b.ctx.route();
assert.deepEqual(onView(b.views), ['v-dispositivi'], 'route #dispositivi intatta');
b.ctx.location.hash = '#oggi'; b.ctx.route();
assert.deepEqual(onView(b.views), ['v-oggi'], 'route #oggi -> Dashboard');

/* ---- C) guard per ruolo (codice reale estratto da coachapp.js) ---- */
const arr = name => {
  const m = coachappSrc.match(new RegExp(`const ${name} = (\\[[^\\]]*\\]);`));
  assert.ok(m, 'coachapp: ' + name + ' presente');
  return m[1];
};
const guardSrc = coachappSrc.match(/function guard\(\) \{[\s\S]*?\n  \}/)[0];
function runGuard({ pro, hash, me = { id: 'u1' } }) {
  const replaced = [];
  const ctx = {
    console,
    location: { hash, replace: u => replaced.push(u) },
    dc: () => ({ me, prof: { role: pro ? 'pro' : 'client' } }),
    isPro: () => pro,
  };
  vm.createContext(ctx);
  vm.runInContext(`const CLIENT_ONLY = ${arr('CLIENT_ONLY')}; const PRO_ONLY = ${arr('PRO_ONLY')}; ${guardSrc}; guard();`, ctx);
  return replaced;
}
assert.deepEqual(runGuard({ pro: false, hash: '' }), [], 'cliente senza hash: resta sulla Dashboard');
assert.deepEqual(runGuard({ pro: false, hash: '#oggi' }), [], 'cliente #oggi (vecchio link): resta');
assert.deepEqual(runGuard({ pro: false, hash: '#dashboard' }), ['#oggi'], 'cliente #dashboard -> Dashboard cliente');
assert.deepEqual(runGuard({ pro: false, hash: '#clienti' }), ['#oggi'], 'cliente su sezione pro -> Dashboard');
assert.deepEqual(runGuard({ pro: true, hash: '' }), ['#dashboard'], 'pro senza hash -> sua Dashboard');
assert.deepEqual(runGuard({ pro: true, hash: '#oggi' }), ['#dashboard'], 'pro #oggi -> sua Dashboard');
assert.deepEqual(runGuard({ pro: true, hash: '#dashboard' }), [], 'pro #dashboard: resta');

/* ---- D) liste nav per ruolo: cliente vede Dashboard per prima, pro la sua Dashboard ---- */
assert.ok(arr('CLIENT').startsWith("['oggi'"), 'CLIENT: prima voce = Dashboard (oggi)');
assert.ok(arr('PRO').startsWith("['dashboard'"), 'PRO: prima voce = dashboard');

/* ---- E) build r6 coerente ---- */
assert.ok(indexSrc.includes('name="dc-build" content="20261210r6"'), 'index: meta dc-build r6');
assert.ok(R('../web/sw.js').includes("const BUILD = '20261210r6'"), 'sw: BUILD r6');
assert.equal(JSON.parse(R('../web/app-version.json')).web, '20261210r6', 'app-version: r6');

console.log('test-dashboard-r6: OK (etichette Dashboard pro+cliente, default cliente su Dashboard, #oggi legacy, guard ruoli, build r6)');
