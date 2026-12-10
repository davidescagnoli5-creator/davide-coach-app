// Test round 6: Readiness e FC a riposo da wearable_daily (caso reale provato 2026-12-10).
// health_days del 2026-12-09 NON contiene chiavi readiness né FC riposo (solo sonno/HRV 72):
// readiness 93 e FC riposo 50 arrivano dalla riga wearable_daily scritta dal sync Oura
// (daily_readiness -> readiness, sleep lowest_heart_rate -> resting_hr).
// Asserisce: fusione -> readiness 93 / rhr 50 / hrv 78; Statistiche pro "Cuore e recupero"
// con card "ultimo 93" e "ultimo 50 bpm"; anteprima cliente Recupero/Cuore con gli stessi valori.
// Esegui: node tools/test-readiness-wearable-daily.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const R = p => readFileSync(new URL(p, import.meta.url), 'utf8');

/* ---------- parte pura: mergeHealthRows con le chiavi reali ---------- */
const devSrc = R('../web/devices.js');
const pure = devSrc.match(/\/\* PURE-START \*\/([\s\S]*?)\/\* PURE-END \*\//);
assert(pure, 'sezione pura devices.js non trovata');
const { mergeHealthRows } = eval(pure[1] + '; ({ mergeHealthRows })');

// chiavi reali health_days 2026-12-09 (SELECT Supabase 2026-12-10): nessuna readiness, nessuna FC riposo
const hdReal = [{ day: '2026-12-09', data: { hrv: 72, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd'], [50, 25, 'r'], [75, 50, 'a'], [125, 358, 'l']] }, hrAvg: 44, hrMax: 47, hrMin: 40, steps: 8412, bedEnd: '11:02', distKm: 6.1, remMin: 128, deepMin: 70, awakeMin: 50, bedStart: '02:08', fromOura: 1, inBedMin: 534, lightMin: 285, sleepEff: 91, sleepMin: 483, activeKcal: 320, sleepHrAvg: 44, sleepHrLow: 40 } }];

// senza wearable_daily: readiness e FC riposo restano assenti (il gap è nei dati, non nel frontend)
let H = mergeHealthRows(hdReal, [], []);
assert.equal(H['2026-12-09'].readiness, undefined, 'senza wearable_daily: readiness assente');
assert.equal(H['2026-12-09'].rhr, undefined, 'senza wearable_daily: FC riposo assente');
assert.equal(H['2026-12-09'].hrv, 72, 'hrv health_days presente');

// con la riga wearable_daily del sync Oura (readiness da daily_readiness, resting_hr da lowest_heart_rate)
const daily = [{ day: '2026-12-09', provider: 'oura', patient_id: 'client1', readiness: 93, resting_hr: 50, hrv_ms: 78 }];
H = mergeHealthRows(hdReal, daily, []);
assert.equal(H['2026-12-09'].readiness, 93, 'wearable_daily.readiness -> readiness 93');
assert.equal(H['2026-12-09'].rhr, 50, 'wearable_daily.resting_hr -> rhr 50');
assert.equal(H['2026-12-09'].hrv, 78, 'wearable_daily.hrv_ms vince su hrv health_days (72)');
assert.equal(H['2026-12-09'].sleepMin, 483, 'sonno health_days conservato');
assert.equal(H['2026-12-09'].awakeMin, 50, 'veglia reale conservata');
assert.equal(H['2026-12-09'].sleepEff, 91, 'efficienza reale conservata');
console.log('mergeHealthRows readiness/FC da wearable_daily: OK');

/* ---------- boot: Statistiche pro + anteprima con le fixture reali ---------- */
const indexSrc = R('../web/index.html');
const ids = new Set([...indexSrc.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
const viewIds = [...indexSrc.matchAll(/<section class="view" id="([^"]+)"/g)].map(m => m[1]);

function mkEl(id) {
  const cls = new Set(); const kids = {};
  const el = {
    id: id || '', innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {}, value: '',
    clientWidth: 320, clientHeight: 200, children: [],
    parentNode: { hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } },
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, f) => { f ? cls.add(c) : cls.delete(c); }, contains: c => cls.has(c) },
    addEventListener() {}, removeEventListener() {}, appendChild(c) { el.children.push(c); }, insertAdjacentHTML() {},
    setAttribute() {}, getAttribute() { return null; },
    querySelectorAll() { return []; }, querySelector(sel) { return kids[sel] = kids[sel] || mkEl(''); },
    closest() { return null; }, scrollIntoView() {}, focus() {}, click() {}, remove() {},
    getBoundingClientRect() { return { width: 320, height: 200, left: 0, top: 0 }; },
    setPointerCapture() {}, after() {}, before() {},
  };
  return el;
}

const hdRow = { day: '2026-12-09', data: hdReal[0].data, updated_at: '2026-12-10T10:00:00Z' };
const dailyRow = { day: '2026-12-09', provider: 'oura', patient_id: 'client1', readiness: 93, resting_hr: 50, hrv_ms: 78, sleep_min: 483, rem_min: 128, deep_min: 70, light_min: 285, steps: 8412 };

const els = {};
const getEl = id => { if (!ids.has(id)) return null; return els[id] = els[id] || mkEl(id); };
viewIds.forEach(v => getEl(v));
const listeners = {};
const on = (t, f) => (listeners[t] = listeners[t] || []).push(f);
const fire = (t, ev) => (listeners[t] || []).slice().forEach(f => { try { f(ev || { type: t }); } catch (e) { console.log('  [listener', t, 'throw]', e.message); } });
const lsStore = { appsalute: JSON.stringify({ wd: {}, csv: [], pr: [] }) };
const appended = [];
const bodyEl = mkEl('body'); bodyEl.appendChild = c => appended.push(c);
const ctx = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, URLSearchParams, URL, Date, JSON, Math, Promise, AbortController, Number, String, Array, Object, RegExp, Error, TypeError, ReferenceError, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
  document: {
    getElementById: getEl, addEventListener: on, createElement: () => mkEl(''),
    head: mkEl('head'), body: bodyEl, documentElement: mkEl('html'), visibilityState: 'visible',
    querySelectorAll: sel => sel === '.view' ? viewIds.map(v => getEl(v)) : [],
    querySelector: () => null,
  },
  addEventListener: on, removeEventListener() {},
  dispatchEvent: ev => { fire(ev.type, ev); return true; },
  Event: class { constructor(t) { this.type = t; } },
  CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: k => lsStore[k] ?? null, setItem: (k, v) => { lsStore[k] = String(v); }, removeItem: k => delete lsStore[k], key: i => Object.keys(lsStore)[i] || null, get length() { return Object.keys(lsStore).length; } },
  location: { search: '?ruolo=pro', hash: '#clienti', pathname: '/', href: 'https://app-salute-davide.vercel.app/?ruolo=pro#clienti' },
  history: { replaceState() {} },
  scrollTo() {}, confirm: () => true, alert() {}, navigator: {},
  ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  MutationObserver: class { observe() {} disconnect() {} },
  IntersectionObserver: class { observe() {} disconnect() {} },
  requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame: clearTimeout,
  fetch: async (url, opts = {}) => {
    const u = String(url);
    const J = (j, status = 200) => ({ ok: status < 300, status, json: async () => j, text: async () => JSON.stringify(j) });
    if (u.includes('/api/wear')) return J({ oura: { configured: false, connected: false } });
    if (u.includes('functions/v1/wearables')) return J({ providers: [{ provider: 'oura', configured: true, oauth: true, connection: null, connected: false }] });
    return J({});
  },
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx; ctx.chart = getEl('chart');
vm.createContext(ctx);
const run = (name, src) => { try { vm.runInContext(src, ctx, { filename: name }); } catch (e) { console.log('  [boot]', name, 'THROW', e.message); throw e; } };
run('hypno.js', R('../web/hypno.js'));
run('app.js', R('../web/app.js'));
run('devices.js', devSrc);
const builder = t => {
  const f = {}; const b = {
    select: () => b, eq: (k, v) => { f[k] = v; return b; }, gte: () => b, order: () => b, limit: () => b,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (res, rej) => Promise.resolve({
      data: t === 'health_days' ? (f.client_id === 'client1' ? [hdRow] : [])
        : t === 'wearable_daily' ? (f.patient_id === 'client1' ? [dailyRow] : [])
        : t === 'profiles' ? [{ id: 'client1', name: 'Davide Scagnoli' }] : [],
      error: null
    }).then(res, rej)
  }; return b;
};
ctx.DC = {
  sb: { supabaseKey: 'anon', from: builder, auth: { getSession: async () => ({ data: { session: { access_token: 'tok', expires_at: Math.floor(Date.now() / 1000) + 3600 } } }), refreshSession: async () => ({ data: { session: { access_token: 'tok2', expires_at: Math.floor(Date.now() / 1000) + 3600 } } }) } },
  me: { id: 'pro1' }, prof: { role: 'pro', name: 'Davide Scagnoli' },
};
run('stats.js', R('../web/stats.js'));
run('preview.js', R('../web/preview.js'));
assert.ok(ctx.WEARDAYS && ctx.WEARDAYS.mergeHealthRows, 'WEARDAYS esposto');
assert.ok(ctx.CLIENTPREVIEW, 'CLIENTPREVIEW esposto');

const tick = () => new Promise(r => setTimeout(r, 30));
fire('dc-auth', { type: 'dc-auth' }); await tick();
fire('dc-stats', { type: 'dc-stats', detail: { who: 'client1' } }); await tick(); await tick();
const stHtml = getEl('stBox').innerHTML;
assert.ok(stHtml.includes('Cuore e recupero'), 'sezione Cuore e recupero presente');
assert.ok(stHtml.includes('Readiness'), 'card Readiness presente in Statistiche');
assert.ok(stHtml.includes('ultimo 93'), 'Readiness "ultimo 93" da wearable_daily.readiness');
assert.ok(stHtml.includes('FC a riposo'), 'card FC a riposo presente');
assert.ok(stHtml.includes('ultimo 50 bpm'), 'FC riposo "ultimo 50 bpm" da wearable_daily.resting_hr');
assert.ok(stHtml.includes('ultimo 78 ms'), 'HRV "ultimo 78 ms" da wearable_daily.hrv_ms');
assert.ok(stHtml.includes('Fasi del sonno'), 'ipnogramma presente (regressione r5 intatta)');
assert.ok(stHtml.includes('ultimo 50 min'), 'Veglia 50 min reale in Statistiche');
assert.ok(stHtml.includes('ultimo 91 %'), 'Efficienza 91% reale in Statistiche');
console.log('Statistiche pro: Readiness 93 / FC riposo 50 da wearable_daily OK');

await ctx.CLIENTPREVIEW('client1', 'Davide Scagnoli'); await tick();
const ov = appended[appended.length - 1];
assert.ok(ov, 'overlay anteprima creato');
const pvHtml = ov.querySelector('[data-pv-body]').innerHTML;
for (const s of ['Sonno', 'Recupero', 'Cuore e parametri vitali', 'Attività', 'Corpo']) assert.ok(pvHtml.includes(s), 'categoria ' + s + ' in anteprima');
assert.ok(pvHtml.includes('Readiness:</b> 93'), 'anteprima Recupero: Readiness 93 da wearable_daily');
assert.ok(pvHtml.includes('FC a riposo:</b> 50 bpm'), 'anteprima Cuore: FC a riposo 50 bpm da wearable_daily');
assert.ok(pvHtml.includes('HRV:</b> 78 ms'), 'anteprima: HRV 78 ms da wearable_daily');
assert.ok(pvHtml.split('Recupero').pop().includes('Readiness'), 'voce Readiness dentro la categoria Recupero');
assert.ok(pvHtml.split('Cuore e parametri vitali').pop().includes('FC a riposo'), 'voce FC a riposo dentro Cuore e parametri vitali');
console.log('Anteprima cliente: Readiness/FC da wearable_daily OK');
console.log('TUTTI I TEST ROUND 6 PASSATI');
