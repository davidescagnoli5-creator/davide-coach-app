// Test round 4: fusione multi-sorgente salute (health_days alias + wearable_metrics + wearable_daily),
// card Readiness in Statistiche pro con ultimo valore e data, anteprima "Vedi come cliente" con categorie.
// Esegui: node tools/test-health-merge.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const R = p => readFileSync(new URL(p, import.meta.url), 'utf8');

/* ---------- parte pura: mergeHealthRows ---------- */
const devSrc = R('../web/devices.js');
const pure = devSrc.match(/\/\* PURE-START \*\/([\s\S]*?)\/\* PURE-END \*\//);
assert(pure, 'sezione pura devices.js non trovata');
const { mergeHealthRows } = eval(pure[1] + '; ({ mergeHealthRows })');

// health_days con chiavi alias (come gli import Oura): readiness_score, restingHr, respRate, tempDev
const hd = [{ day: '2026-12-09', data: { sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, awakeMin: 25, readiness_score: 93, hrv: 72, restingHr: 54, respRate: 14.2, tempDev: -0.2, steps: 8412, floors: 9, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd']] } } }];
let H = mergeHealthRows(hd, [], []);
assert.equal(H['2026-12-09'].readiness, 93, 'readiness_score -> readiness');
assert.equal(H['2026-12-09'].rhr, 54, 'restingHr -> rhr');
assert.equal(H['2026-12-09'].resp, 14.2, 'respRate -> resp');
assert.equal(H['2026-12-09'].skinTemp, -0.2, 'tempDev -> skinTemp');
assert.equal(H['2026-12-09'].hrv, 72, 'hrv health_days conservata');
assert.equal(H['2026-12-09'].floors, 9, 'chiavi grezze conservate');
assert.ok(H['2026-12-09'].hyp, 'ipnogramma conservato');

// wearable_daily (sorgente server fresca) vince per chiave
const daily = [{ day: '2026-12-09', provider: 'oura', readiness: 93, hrv: 78, resting_hr: 50, sleep_min: 483 }];
H = mergeHealthRows(hd, daily, []);
assert.equal(H['2026-12-09'].hrv, 78, 'wearable_daily vince su hrv');
assert.equal(H['2026-12-09'].rhr, 50, 'wearable_daily vince su rhr');
assert.equal(H['2026-12-09'].readiness, 93, 'readiness 93');
assert.equal(H['2026-12-09'].steps, 8412, 'chiavi solo health_days restano');

// wearable_metrics: giorno solo metriche + readiness poi sovrascritta da wearable_daily
const met = [
  { provider: 'oura', metric: 'readiness', value: 91, day: '2026-12-09' },
  { provider: 'oura', metric: 'readiness', value: 88, day: '2026-12-08' },
  { provider: 'oura', metric: 'hrv', value: 70, day: '2026-12-08' }
];
H = mergeHealthRows(hd, daily, met);
assert.equal(H['2026-12-09'].readiness, 93, 'daily vince sulle metrics');
assert.equal(H['2026-12-08'].readiness, 88, 'giorno solo metrics presente');
assert.equal(H['2026-12-08'].hrv, 70, 'hrv da metrics');
console.log('mergeHealthRows: OK');

/* ---------- caso live round 5: health_days con valori annidati/alias reali,
   wearable_daily senza readiness (colonne produzione hrv_ms/sleep_min), veglia da derivare ---------- */
const hdLive = [{ day: '2026-12-09', data: { sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, bedStart: '02:08', bedEnd: '11:02', sleepEff: 100, readiness: { score: 93, contributors: { hrv_balance: 90 } }, restingHeartRate: 50, hrv: 72, hrAvg: 44, hrMin: 40, hrMax: 47, sleepHrLow: 40, sleepHrAvg: 44, steps: 8412, fromOura: 1, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd'], [50, 25, 'r'], [75, 408, 'l']] } } }];
const dailyLive = [{ day: '2026-12-09', provider: 'oura', patient_id: 'client1', hrv_ms: 78, sleep_min: 483, rem_min: 128, deep_min: 70, light_min: 285, steps: 8412 }];
H = mergeHealthRows(hdLive, dailyLive, []);
assert.equal(H['2026-12-09'].readiness, 93, 'live: readiness annidata {score} -> 93');
assert.equal(H['2026-12-09'].rhr, 50, 'live: restingHeartRate -> rhr 50');
assert.equal(H['2026-12-09'].hrv, 78, 'live: hrv_ms wearable_daily vince (78)');
assert.equal(H['2026-12-09'].inBedMin, 534, 'live: tempo a letto derivato da bedStart/bedEnd');
assert.equal(H['2026-12-09'].awakeMin, 51, 'live: veglia = a letto - sonno (segmenti wake assenti)');
assert.equal(H['2026-12-09'].sleepEff, 90, 'live: efficienza ricalcolata (100 incoerente con veglia)');

/* varianti plausibili dei nomi chiave reali */
const variant = (data) => mergeHealthRows([{ day: '2026-12-09', data }], [], [])['2026-12-09'];
assert.equal(variant({ score: 93, contributors: { hrv_balance: 90, resting_heart_rate: 88 } }).readiness, 93, 'score Oura readiness dai contributors');
const sleepScoreDay = variant({ score: 88, contributors: { deep_sleep: 90, rem_sleep: 85 } });
assert.equal(sleepScoreDay.sleepScore, 88, 'score Oura sonno dai contributors -> sleepScore');
assert.equal(sleepScoreDay.readiness, undefined, 'score sonno non diventa readiness');
assert.equal(variant({ heart: { restingHeartRate: 50 } }).rhr, 50, 'rhr annidato heart.restingHeartRate');
assert.equal(variant({ hrRest: 50 }).rhr, 50, 'alias hrRest');
assert.equal(variant({ fcRiposo: 50 }).rhr, 50, 'alias fcRiposo');
assert.equal(variant({ metrics: [{ metric: 'readiness', value: 93 }, { metric: 'rhr', value: 50 }] }).readiness, 93, 'array metrics: readiness');
assert.equal(variant({ metrics: [{ metric: 'readiness', value: 93 }, { metric: 'rhr', value: 50 }] }).rhr, 50, 'array metrics: rhr');
assert.equal(variant({ recoveryScore: 93 }).readiness, 93, 'recoveryScore -> readiness');
/* veglia dai segmenti wake dell'ipnogramma e valori memorizzati preservati */
const hypWake = variant({ sleepMin: 483, inBedMin: 534, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 50, 'a'], [80, 403, 'l']] } });
assert.equal(hypWake.awakeMin, 50, 'veglia dai segmenti wake ipnogramma');
const stored = variant({ sleepMin: 483, inBedMin: 534, awakeMin: 50, sleepEff: 91 });
assert.equal(stored.awakeMin, 50, 'veglia memorizzata preservata');
assert.equal(stored.sleepEff, 91, 'efficienza memorizzata preservata');
/* wearable_metrics con nomi alias */
H = mergeHealthRows([], [], [{ provider: 'oura', metric: 'resting_hr', value: 50, day: '2026-12-09' }, { provider: 'oura', metric: 'readiness_score', value: 93, day: '2026-12-09' }]);
assert.equal(H['2026-12-09'].rhr, 50, 'metrics resting_hr -> rhr');
assert.equal(H['2026-12-09'].readiness, 93, 'metrics readiness_score -> readiness');
console.log('caso live + varianti alias: OK');

/* ---------- boot: Statistiche pro + anteprima ---------- */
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

/* fixture = caso live round 5: readiness annidata, restingHeartRate, wearable_daily senza readiness */
const hdRow = { day: '2026-12-09', data: { sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, sleepEff: 100, bedStart: '02:08', bedEnd: '11:02', readiness: { score: 93, contributors: { hrv_balance: 90 } }, restingHeartRate: 50, hrv: 72, hrAvg: 44, hrMin: 40, hrMax: 47, sleepHrLow: 40, sleepHrAvg: 44, respRate: 14.2, tempDev: -0.2, spo2: 97, steps: 8412, fromOura: 1, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd'], [50, 25, 'r'], [75, 408, 'l']] } }, updated_at: '2026-12-10T10:00:00Z' };
const hdRowOld = { day: '2026-10-24', data: { weight: 82.0 }, updated_at: '2026-10-24T10:00:00Z' };
const dailyRow = { day: '2026-12-09', provider: 'oura', patient_id: 'client1', hrv_ms: 78, sleep_min: 483, rem_min: 128, deep_min: 70, light_min: 285, steps: 8412 };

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
      data: t === 'health_days' ? (f.client_id === 'client1' ? [hdRowOld, hdRow] : [])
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
assert.ok(stHtml.includes('Readiness'), 'card Readiness presente in Statistiche');
assert.ok(stHtml.includes('ultimo 93'), 'Readiness ultimo 93 con data');
assert.ok(stHtml.includes('HRV'), 'card HRV presente');
assert.ok(stHtml.includes('ultimo 78 ms'), 'HRV ultimo 78 ms da wearable_daily');
assert.ok(stHtml.includes('FC a riposo'), 'card FC a riposo presente');
assert.ok(stHtml.includes('ultimo 50 bpm'), 'FC riposo ultimo 50 bpm (restingHeartRate health_days)');
assert.ok(stHtml.includes('Fasi del sonno'), 'ipnogramma presente');
assert.ok(stHtml.includes('ultimo 51 min'), 'Veglia derivata a letto-sonno in Statistiche');
assert.ok(stHtml.includes('ultimo 90 %'), 'Efficienza allineata in Statistiche');
console.log('Statistiche pro: Readiness/HRV/FC con ultimo valore e data OK');

// rientro in Statistiche senza reload: render immediato dai dati in memoria (niente area vuota)
fire('dc-stats', { type: 'dc-stats', detail: { who: 'client1' } });
assert.ok(getEl('stBox').innerHTML.includes('Readiness'), 'rientro: card presenti subito, senza attendere la rete');
assert.ok(getEl('stBox').innerHTML.includes('Fasi del sonno'), 'rientro: ipnogramma subito');
await tick(); await tick();
assert.ok(getEl('stBox').innerHTML.includes('Fasi del sonno'), 'ipnogramma anche alla seconda apertura');
console.log('Statistiche seconda apertura: OK');

// anteprima cliente
await ctx.CLIENTPREVIEW('client1', 'Davide Scagnoli'); await tick();
const ov = appended[appended.length - 1];
assert.ok(ov, 'overlay anteprima creato');
const pvHtml = ov.querySelector('[data-pv-body]').innerHTML;
for (const s of ['Sonno', 'Recupero', 'Cuore e parametri vitali', 'Attività', 'Corpo']) assert.ok(pvHtml.includes(s), 'categoria ' + s + ' in anteprima');
assert.ok(pvHtml.includes('Readiness:</b> 93'), 'Readiness 93 in anteprima Recupero');
assert.ok(pvHtml.includes('HRV:</b> 78 ms'), 'HRV 78 in anteprima');
assert.ok(pvHtml.includes('FC a riposo:</b> 50 bpm'), 'FC riposo 50 in anteprima');
assert.ok(pvHtml.includes('<svg'), 'grafici/ipnogramma SVG in anteprima');
assert.ok(pvHtml.includes('Veglia') && pvHtml.includes('REM') && pvHtml.includes('Profondo'), 'fasi sonno in anteprima');
assert.ok(pvHtml.includes('02:08') && pvHtml.includes('11:02'), 'orari sonno in anteprima');
assert.ok(pvHtml.includes('Veglia 0 h 51'), 'anteprima: veglia derivata coerente con Statistiche');
assert.ok(pvHtml.includes('efficienza 90%'), 'anteprima: efficienza coerente con Statistiche');
assert.ok(pvHtml.includes('Peso:</b> 82,0 kg'), 'anteprima Corpo: peso con data');
assert.ok(pvHtml.split('Corpo').pop().includes('<svg'), 'anteprima Corpo: grafico temporale presente anche con un solo punto');
console.log('Anteprima cliente: categorie e valori OK');

/* ---------- rientro scheda cliente: i nodi prestati sopravvivono ai re-render ---------- */
const caSrc = R('../web/coachapp.js');
assert.ok(caSrc.includes('const n = $(id) || borrowed[id]'), 'coachapp: borrow ritrova il nodo anche se scollegato dal re-render');
const dcIdx = caSrc.indexOf('const c = D.cl.find(x => x.id === selC)');
assert.ok(dcIdx > 0 && caSrc.slice(dcIdx, dcIdx + 400).includes('giveBack();'), 'coachapp: giveBack prima del re-render della scheda');
console.log('Scheda cliente rientro Statistiche: OK');
console.log('TUTTI I TEST ROUND 5 PASSATI');
