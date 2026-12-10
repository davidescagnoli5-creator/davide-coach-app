// Test UI Dispositivi/Dati salute senza rete (round 2):
// A) caricamento fresco: le schede si disegnano subito anche se /api/wear non risponde mai;
// B) S/$ assenti (asset misti da cache): render statico + dDemo aggiornato + pulsante Ricarica, nessun throw;
// C) funzioni pure allineate alla produzione: status {providers:[...]}, sync {ok,synced_days},
//    wearReturn ?wear=connected, wearable_daily (patient_id) -> ipnogramma da sleep_phase_5_min,
//    health_days (restingHr/respRate/tempDev/hyp) -> modello giorno;
// D) anti-cache: sw.js network-first + cache versionata, index con asset ?v= e meta dc-build.
// Esegui: node tools/test-devices-ui.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import vm from 'node:vm';

const devicesSrc = readFileSync(new URL('../web/devices.js', import.meta.url), 'utf8');
const hypnoSrc = readFileSync(new URL('../web/hypno.js', import.meta.url), 'utf8');
const swSrc = readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8');
const swrSrc = readFileSync(new URL('../web/swr.js', import.meta.url), 'utf8');
const indexSrc = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const appVer = JSON.parse(readFileSync(new URL('../web/app-version.json', import.meta.url), 'utf8'));

function mkCtx(withApp) {
  const els = {};
  const mkEl = () => ({ innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {}, addEventListener() {}, scrollIntoView() {} });
  const ctx = {
    console, setTimeout, clearTimeout, URLSearchParams, Date, JSON, Math, Promise, AbortController,
    document: { getElementById: id => (els[id] = els[id] || mkEl()), addEventListener() {} },
    addEventListener() {}, dispatchEvent() {}, Event: class { constructor(t) { this.type = t; } },
    localStorage: { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } },
    location: { search: '', hash: '#dispositivi', pathname: '/' },
    history: { replaceState() {} },
    fetch: () => new Promise(() => {}), // rete bloccata: non risolve mai
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  if (withApp) {
    ctx.$ = id => (els[id] = els[id] || mkEl());
    ctx.esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    ctx.rc = c => c; ctx.ring = () => {}; ctx.draw = () => {}; ctx.save = () => {};
    ctx.S = { wd: { oura: [{ day: '2026-12-09', sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, awakeMin: 25, inBedMin: 534, sleepEff: 90, bedStart: '02:08', bedEnd: '11:02', readiness: 93, hrv: 78, rhr: 54, spo2: 97, steps: 8412, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd'], [50, 25, 'r'], [75, 10, 'a'], [85, 40, 'l']] } }] }, csv: [], pr: [] };
  }
  vm.createContext(ctx);
  return { ctx, els };
}

/* ---- A) caricamento fresco con rete bloccata ---- */
{
  const { ctx, els } = mkCtx(true);
  vm.runInContext(hypnoSrc, ctx);
  vm.runInContext(devicesSrc, ctx);
  assert.equal(ctx.__DEVICES_OK, true, '__DEVICES_OK impostato');
  assert.ok(els.dDemo.textContent.includes('Collegamenti reali'), 'dDemo aggiornato subito');
  const h = els.devs.innerHTML;
  assert.ok(h.includes('Oura Ring'), 'scheda Oura disegnata senza rete');
  assert.ok(h.includes('Salute — Health Connect / Apple Salute'), 'scheda Salute disegnata senza rete');
  assert.ok(h.indexOf('Oura Ring') < h.indexOf('Salute — Health Connect'), 'Salute subito dopo Oura');
  assert.ok(h.includes('Collega Salute'), 'pulsante Collega Salute presente');
  assert.ok(h.includes('data-goto="dev-phone"'), 'chip di navigazione Salute presente');
  const hs = els.hsBody.innerHTML;
  assert.ok(hs.includes('Sonno'), 'categoria Sonno in home');
  assert.ok(hs.includes('Fasi del sonno durante la notte'), 'ipnogramma in home');
  assert.ok(hs.includes('Recupero') && hs.includes('Cuore e parametri vitali') && hs.includes('Attività') && hs.includes('Corpo'), 'categorie Dati salute complete');
  assert.ok(hs.includes('8 h 03 min'), 'durata sonno reale renderizzata');
  assert.ok(!hs.includes('non caricati'), 'renderHealth senza errori');
}

/* ---- B) S e $ assenti: fallback statico, nessun blocco ---- */
{
  const { ctx, els } = mkCtx(false);
  vm.runInContext(devicesSrc, ctx); // non deve lanciare
  assert.equal(ctx.__DEVICES_OK, true, '__DEVICES_OK anche senza S');
  assert.ok(els.dDemo.textContent.includes('Collegamenti reali'), 'dDemo aggiornato anche senza S');
  const h = els.devs.innerHTML;
  assert.ok(h.includes('Oura Ring') && h.includes('Salute — Health Connect'), 'schede statiche presenti senza S');
  assert.ok(h.indexOf('Oura Ring') < h.indexOf('Salute — Health Connect'), 'Salute seconda anche nel fallback');
  assert.ok(h.includes('Ricarica'), 'pulsante Ricarica nel fallback');
}

/* ---- C) funzioni pure allineate alla produzione ---- */
{
  const { ctx } = mkCtx(true);
  vm.runInContext(devicesSrc, ctx);
  // status di produzione
  const st = ctx.normalizeStatus({ providers: [
    { provider: 'oura', name: 'Oura Ring', pat: true, configured: true, oauth: true, connection: { status: 'connected', last_sync: '2026-12-10T18:00:00Z' }, connected: true },
    { provider: 'fitbit', name: 'Fitbit', pat: false, configured: false, oauth: false, connection: null, connected: false },
    { provider: 'withings', name: 'Withings', pat: false, configured: true, oauth: true, connection: { status: 'disconnected' }, connected: false },
  ] });
  assert.equal(st.oura.connection.status, 'connected', 'status produzione: Oura collegato');
  assert.equal(st.oura.connection.last_sync_at, '2026-12-10T18:00:00Z', 'status produzione: last_sync letto');
  assert.equal(st.fitbit.configured, false, 'status produzione: Fitbit non configurato');
  assert.equal(st.withings.connection, null, 'status produzione: disconnected -> nessun errore');
  // sync di produzione
  assert.equal(ctx.syncDaysOf({ ok: true, synced_days: 14 }), 14, 'sync: synced_days');
  assert.equal(ctx.syncDaysOf({ days: 3 }), 3, 'sync: fallback days');
  // ritorno OAuth di produzione
  assert.equal(ctx.wearReturnParse('?wear=connected&provider=oura').ok, true, 'wearReturn: ?wear=connected = successo');
  assert.equal(ctx.wearReturnParse('?wear=ok&provider=oura').ok, true, 'wearReturn: ?wear=ok = successo');
  assert.equal(ctx.wearReturnParse('?wear=error&provider=oura').ok, false, 'wearReturn: ?wear=error = fallimento');
  assert.equal(ctx.wearReturnParse('?ruolo=pro'), null, 'wearReturn: nessun parametro wear');
  // wearable_daily (patient_id) -> giorno con ipnogramma dai segmenti
  const m = ctx.dailyToDay({ patient_id: 'p1', provider: 'oura', day: '2026-12-09', sleep_min: 483, rem_min: 128, deep_min: 70, light_min: 285, awake_min: 25, in_bed_min: 534, efficiency: 90, hrv_ms: 78, resting_hr: 54, readiness: 93, spo2: 97, steps: 8412, resp: 14.2, bedtime_start: '2026-12-09T02:08:00+01:00', bedtime_end: '2026-12-09T11:02:00+01:00', sleep_phase_5_min: '222111333444222', sleep_phase_step: 5 });
  assert.equal(m.provider, 'oura', 'wearable_daily: provider');
  assert.equal(m.data.sleepMin, 483, 'wearable_daily: sleepMin');
  assert.equal(m.data.bedStart, '02:08', 'wearable_daily: bedStart');
  assert.ok(m.data.hyp && m.data.hyp.s.length >= 3, 'wearable_daily: ipnogramma dai segmenti');
  const codes = m.data.hyp.s.map(x => x[2]);
  assert.ok(codes.includes('d') && codes.includes('r') && codes.includes('a') && codes.includes('l'), 'wearable_daily: codici fasi d/r/a/l');
  // health_days (chiavi reali di Davide) -> modello giorno
  const hd = ctx.dailyToDay({ day: '2026-12-09', data: { sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, awakeMin: 25, bedStart: '02:08', bedEnd: '11:02', readiness: 93, hrv: 78, restingHr: 54, respRate: 14.2, tempDev: -0.2, fromOura: 1, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd']] } } });
  assert.equal(hd.provider, 'oura', 'health_days: fromOura -> oura');
  assert.equal(hd.data.rhr, 54, 'health_days: restingHr -> rhr');
  assert.equal(hd.data.resp, 14.2, 'health_days: respRate -> resp');
  assert.equal(hd.data.skinTemp, -0.2, 'health_days: tempDev -> skinTemp');
  assert.ok(hd.data.hyp && hd.data.hyp.s.length === 2, 'health_days: hyp preservato');
}

/* ---- D) anti-cache: SW network-first, asset versionati ---- */
assert.ok(/const BUILD = '20261210r\d+'/.test(swSrc), 'sw: build aggiornata');
assert.ok(swSrc.includes('netFirst'), 'sw: network-first presente');
assert.ok(swSrc.includes("t: 'sw-updated'"), 'sw: notifica aggiornamento all\'attivazione');
assert.ok(!swSrc.includes('dc-files-v1'), 'sw: vecchia cache rimossa');
assert.ok(swrSrc.includes("updateViaCache: 'none'"), 'swr: updateViaCache none');
assert.ok(swrSrc.includes('reg.update()'), 'swr: update forzato');
assert.ok(/\/devices\.js\?v=20261210r\d+/.test(indexSrc), 'index: devices.js versionato');
assert.ok(/name="dc-build" content="20261210r\d+"/.test(indexSrc), 'index: meta dc-build');
assert.ok(indexSrc.includes('__DEVICES_OK'), 'index: watchdog Dispositivi');
assert.match(appVer.web, /^20261210r\d+$/, 'app-version: web build aggiornata');

console.log('test-devices-ui: OK (render fresco senza rete, fallback senza S, produzione status/sync/wearReturn/daily, anti-cache SW+asset versionati)');
