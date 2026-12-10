// Test boot reale round 3: app.js -> devices.js -> stats.js in vm con DOM fedele
// (getElementById null per id assenti da index.html), DC iniettato come chat.js.
// Scenari: boot diretto #dispositivi, status 200 -> pulsante Collega, 401->refresh->200,
// status appeso -> Ricarica immediato e stato errore dopo timeout, status connected,
// Statistiche aperta due volte.
// Esegui: node tools/test-boot-r3.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const R = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const indexSrc = R('../web/index.html');
const ids = new Set([...indexSrc.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
const viewIds = [...indexSrc.matchAll(/<section class="view" id="([^"]+)"/g)].map(m => m[1]);

function mkEl(id) {
  const cls = new Set();
  return {
    id: id || '', innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {}, value: '',
    clientWidth: 320, clientHeight: 200, children: [],
    parentNode: { hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } },
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, f) => { f ? cls.add(c) : cls.delete(c); }, contains: c => cls.has(c) },
    addEventListener() {}, removeEventListener() {}, appendChild() {}, insertAdjacentHTML() {},
    setAttribute() {}, getAttribute() { return null; }, querySelectorAll() { return []; }, querySelector() { return null; },
    closest() { return null; }, scrollIntoView() {}, focus() {}, click() {},
    getBoundingClientRect() { return { width: 320, height: 200, left: 0, top: 0 }; },
    setPointerCapture() {}, after() {}, before() {},
  };
}

const hdRow = { day: '2026-12-09', data: { sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, awakeMin: 25, inBedMin: 534, sleepEff: 90, bedStart: '02:08', bedEnd: '11:02', readiness: 93, hrv: 78, restingHr: 54, respRate: 14.2, tempDev: -0.2, spo2: 97, steps: 8412, fromOura: 1, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd'], [50, 25, 'r'], [75, 10, 'a'], [85, 448, 'l']] } }, updated_at: '2026-12-10T10:00:00Z' };

function mkWorld(wearFetch, hangTables = []) {
  const els = {};
  const getEl = id => { if (!ids.has(id)) return null; return els[id] = els[id] || mkEl(id); };
  viewIds.forEach(v => getEl(v));
  const listeners = {};
  const on = (t, f) => (listeners[t] = listeners[t] || []).push(f);
  const fire = (t, ev) => (listeners[t] || []).slice().forEach(f => { try { f(ev || { type: t }); } catch (e) { console.log('  [listener', t, 'throw]', e.message); } });
  const lsStore = { appsalute: JSON.stringify({ wd: {}, csv: [], pr: [] }) };
  const stats = { refresh: 0, wearPosts: 0 };
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, URLSearchParams, URL, Date, JSON, Math, Promise, AbortController, Number, String, Array, Object, RegExp, Error, TypeError, ReferenceError, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    document: {
      getElementById: getEl, addEventListener: on, createElement: () => mkEl(''),
      head: mkEl('head'), body: mkEl('body'), documentElement: mkEl('html'), visibilityState: 'visible',
      querySelectorAll: sel => sel === '.view' ? viewIds.map(v => getEl(v)) : [],
      querySelector: () => null,
    },
    addEventListener: on, removeEventListener() {},
    dispatchEvent: ev => { fire(ev.type, ev); return true; },
    Event: class { constructor(t) { this.type = t; } },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    localStorage: { getItem: k => lsStore[k] ?? null, setItem: (k, v) => { lsStore[k] = String(v); }, removeItem: k => delete lsStore[k], key: i => Object.keys(lsStore)[i] || null, get length() { return Object.keys(lsStore).length; } },
    location: { search: '?ruolo=pro', hash: '#dispositivi', pathname: '/', href: 'https://app-salute-davide.vercel.app/?ruolo=pro#dispositivi' },
    history: { replaceState() {} },
    scrollTo() {}, confirm: () => true, alert() {}, navigator: {},
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame: clearTimeout,
    fetch: async (url, opts = {}) => {
      const u = String(url);
      const J = (j, status = 200) => ({ ok: status < 300, status, json: async () => j, text: async () => JSON.stringify(j) });
      if (u.includes('/api/wear')) return J({ oura: { configured: false, connected: false }, fitbit: { configured: false, connected: false }, whoop: { configured: false, connected: false }, withings: { configured: false, connected: false }, polar: { configured: false, connected: false } });
      if (u.includes('functions/v1/wearables')) { stats.wearPosts++; return wearFetch(J, JSON.parse(opts.body || '{}'), stats); }
      return J({});
    },
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx; ctx.chart = getEl('chart');
  vm.createContext(ctx);
  const run = (name, src) => { try { vm.runInContext(src, ctx, { filename: name }); } catch (e) { console.log('  [boot]', name, 'THROW', e.message); throw e; } };
  run('hypno.js', R('../web/hypno.js'));
  run('app.js', R('../web/app.js'));
  run('devices.js', R('../web/devices.js'));
  const builder = t => { const f = {}; const b = { select: () => b, eq: (k, v) => { f[k] = v; return b; }, gte: () => b, order: () => b, limit: () => b, maybeSingle: async () => ({ data: null, error: null }), then: (res, rej) => hangTables.includes(t) ? new Promise(() => {}) : Promise.resolve({ data: t === 'health_days' ? (f.client_id === 'client1' ? [hdRow] : []) : t === 'profiles' ? [{ id: 'client1', name: 'Davide Scagnoli' }] : [], error: null }).then(res, rej) }; return b; };
  ctx.DC = {
    sb: { supabaseKey: 'anon', from: builder, auth: { getSession: async () => ({ data: { session: { access_token: 'tok', expires_at: Math.floor(Date.now() / 1000) + 3600 } } }), refreshSession: async () => { stats.refresh++; return { data: { session: { access_token: 'tok2', expires_at: Math.floor(Date.now() / 1000) + 3600 } } }; } } },
    me: { id: 'pro1' }, prof: { role: 'pro', name: 'Davide Scagnoli' },
  };
  run('stats.js', R('../web/stats.js'));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  return { ctx, els, fire, wait, stats, getEl };
}

const statusOk = (J, body) => body.action === 'status' ? J({ providers: [
  { provider: 'oura', name: 'Oura Ring', pat: true, configured: true, oauth: true, connection: null, connected: false },
  { provider: 'fitbit', name: 'Fitbit', pat: false, configured: false, oauth: false, connection: null, connected: false },
  { provider: 'whoop', name: 'Whoop', pat: false, configured: false, oauth: false, connection: null, connected: false },
  { provider: 'withings', name: 'Withings', pat: false, configured: false, oauth: false, connection: null, connected: false },
  { provider: 'polar', name: 'Polar', pat: false, configured: false, oauth: false, connection: null, connected: false },
  { provider: 'garmin', name: 'Garmin', pat: false, configured: false, oauth: false, connection: null, connected: false },
] }) : J({ ok: true });

/* ---- 1) boot + status 200 ---- */
{
  const w = mkWorld(statusOk);
  assert.equal(vm.runInContext('typeof S', w.ctx), 'object', 'S esposto su window da app.js');
  assert.equal(vm.runInContext('typeof applyLive', w.ctx), 'function', 'applyLive top-level');
  assert.equal(vm.runInContext('typeof renderHealth', w.ctx), 'function', 'renderHealth top-level');
  assert.equal(vm.runInContext('typeof HDAYS', w.ctx), 'function', 'HDAYS top-level');
  assert.ok(w.getEl('v-dispositivi').classList.contains('on'), 'boot diretto #dispositivi: view attiva');
  w.fire('dc-auth');
  await w.wait(400);
  const h = w.els.devs.innerHTML;
  assert.ok(h.includes('Collega con Oura Ring'), 'status 200: pulsante Collega con Oura Ring');
  assert.ok(h.includes('data-oauth="oura"'), 'status 200: handler oauth sul pulsante');
  assert.ok(!h.includes('Carico i collegamenti'), 'status 200: nessun blocco su Carico i collegamenti');
  assert.ok(h.includes('Collega Salute'), 'scheda Salute con Collega Salute');
  assert.ok(h.indexOf('Oura Ring') < h.indexOf('Salute — Health Connect'), 'Salute subito dopo Oura');
  assert.ok(h.includes('In attivazione'), 'provider non configurati: In attivazione');
  console.log('1) boot + status 200: OK');
}

/* ---- 2) 401 -> refresh -> 200 ---- */
{
  let first = true;
  const w = mkWorld((J, body) => { if (body.action === 'status' && first) { first = false; return J({ error: 'unauthorized' }, 401); } return statusOk(J, body); });
  w.fire('dc-auth');
  await w.wait(500);
  assert.equal(w.stats.refresh, 1, '401: refreshSession chiamato una volta');
  assert.ok(w.els.devs.innerHTML.includes('Collega con Oura Ring'), '401->refresh->200: pulsante presente');
  console.log('2) 401 -> refresh -> 200: OK');
}

/* ---- 3) status appeso: Ricarica immediato, errore dopo timeout ---- */
{
  const w = mkWorld(() => new Promise(() => {}));
  w.fire('dc-auth');
  await w.wait(300);
  let h = w.els.devs.innerHTML;
  assert.ok(h.includes('data-reload'), 'status appeso: pulsante Ricarica immediato');
  assert.ok(h.includes('Verifico lo stato'), 'status appeso: nota di verifica');
  assert.ok(!h.includes('Carico i collegamenti'), 'status appeso: nessun testo bloccato');
  await w.wait(10300);
  h = w.els.devs.innerHTML;
  assert.ok(h.includes('Non sono riuscito a verificare'), 'timeout 10s: stato errore chiaro');
  assert.ok(h.includes('Collega con Oura Ring'), 'timeout 10s: Collega Oura comunque offerto');
  assert.ok(h.includes('data-reload'), 'timeout 10s: Ricarica presente');
  console.log('3) status appeso -> timeout errore: OK');
}

/* ---- 4) status connected ---- */
{
  const w = mkWorld((J, body) => body.action === 'status' ? J({ providers: [{ provider: 'oura', configured: true, oauth: true, connection: { status: 'connected', last_sync: '2026-12-10T18:00:00Z' }, connected: true }] }) : J({ ok: true }));
  w.fire('dc-auth');
  await w.wait(400);
  const h = w.els.devs.innerHTML;
  assert.ok(h.includes('Sincronizza ora'), 'connected: Sincronizza ora');
  assert.ok(h.includes('Collegato'), 'connected: stato Collegato');
  console.log('4) status connected: OK');
}

/* ---- 5) Statistiche due aperture ---- */
{
  const w = mkWorld(statusOk);
  w.fire('dc-auth');
  await w.wait(200);
  w.ctx.location.hash = '#progressi'; w.fire('hashchange');
  w.fire('dc-stats', { type: 'dc-stats', detail: { who: 'client1' } });
  await w.wait(300);
  assert.ok(w.els.stBox.innerHTML.includes('Fasi del sonno'), 'Statistiche 1a apertura: ipnogramma');
  assert.ok(w.els.stBox.innerHTML.includes('8 h 03'), 'Statistiche 1a apertura: durata sonno');
  w.fire('dc-stats', { type: 'dc-stats', detail: { who: 'client1' } });
  await w.wait(300);
  assert.ok(w.els.stBox.innerHTML.includes('Fasi del sonno'), 'Statistiche 2a apertura: ipnogramma (non bianca)');
  console.log('5) Statistiche due aperture: OK');
}

/* ---- 6) Statistiche con query appesa: non resta vuota ---- */
{
  const w = mkWorld(statusOk, ['health_days']);
  w.fire('dc-auth');
  await w.wait(200);
  w.ctx.location.hash = '#progressi'; w.fire('hashchange');
  w.fire('dc-stats', { type: 'dc-stats', detail: { who: 'client1' } });
  await w.wait(300);
  assert.ok(w.els.stBox.innerHTML.includes('Carico…'), 'query appesa: stato Carico visibile');
  await w.wait(12500);
  const h = w.els.stBox.innerHTML;
  assert.ok(h.includes('stC'), 'query appesa: vista renderizzata dopo timeout');
  assert.ok(!h.includes('Carico…'), 'query appesa: non bloccata su Carico');
  console.log('6) Statistiche query appesa -> timeout: OK');
}

console.log('test-boot-r3: OK (boot diretto, status applicato, 401 retry, timeout fail-safe, connected, Statistiche x2, query appesa)');
process.exit(0);
