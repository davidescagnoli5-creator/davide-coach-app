// Test wearable: mapper API -> metriche normalizzate, dedup, campi assenti, guardie token, SQL.
// Esegui: node tools/test-wearables.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const fn = readFileSync(new URL('../supabase/functions/wearables/index.ts', import.meta.url), 'utf8');
const sql = readFileSync(new URL('../supabase/wearables.sql', import.meta.url), 'utf8');
const m = fn.match(/\/\* MAPPERS-START \*\/([\s\S]*?)\/\* MAPPERS-END \*\//);
assert(m, 'blocco mapper non trovato');
const { mapOura, mapFitbit, mapWithings, mapPolar, mapWhoop, finishDays } = eval(m[1] + '; ({ mapOura, mapFitbit, mapWithings, mapPolar, mapWhoop, finishDays })');
const day = (r, d) => r.days[d];
const has = (r, metric, v) => r.rows.some(x => x.metric === metric && x.value === v);

// --- Oura API v2 (fixture fedele alle risposte reali) ---
const oura = mapOura({
  daily_sleep: [{ day: '2026-12-09', score: 82, contributors: { deep_sleep: 90 } }],
  daily_readiness: [{ day: '2026-12-09', score: 78, temperature_deviation: 0.12, temperature_trend_deviation: -0.05 }],
  daily_activity: [{ day: '2026-12-09', steps: 9870, active_calories: 420, total_calories: 2450, equivalent_walking_distance: 7200, high_activity_time: 1800, medium_activity_time: 3600, sedentary_time: 28800 }],
  daily_spo2: [{ day: '2026-12-09', spo2_percentage: { average: 97.4 } }],
  daily_stress: [{ day: '2026-12-09', stress_high: 7200, recovery_high: 5400 }],
  sleep: [{ day: '2026-12-09', type: 'long_sleep', total_sleep_duration: 27720, time_in_bed: 30600, efficiency: 91, latency: 600, rem_sleep_duration: 5400, deep_sleep_duration: 6300, light_sleep_duration: 15900, awake_time: 1200, average_hrv: 68.4, lowest_heart_rate: 52, average_heart_rate: 57.2, average_breath: 14.2, bedtime_start: '2026-12-08T23:12:00+01:00', bedtime_end: '2026-12-09T07:42:00+01:00', sleep_phase_5_min: '4442211112223332221111222244333222211112222' },
          { day: '2026-12-09', type: 'sleep', total_sleep_duration: 1800, bedtime_end: '2026-12-09T15:00:00+01:00' }],
  heartrate: [{ bpm: 55, timestamp: '2026-12-09T03:00:00+01:00' }, { bpm: 120, timestamp: '2026-12-09T18:00:00+01:00' }, { bpm: 70, timestamp: '2026-12-09T19:00:00+01:00' }],
  workout: [{ activity: 'cycling', calories: 210.4, intensity: 'moderate', start_datetime: '2026-12-09T18:00:00+01:00', end_datetime: '2026-12-09T18:32:00+01:00' }],
});
finishDays(oura.days, oura.rows);
const od = day(oura, '2026-12-09');
assert.equal(od.sleepScore, 82); assert.equal(od.readiness, 78); assert.equal(od.skinTemp, 0.12);
assert.equal(od.sleepMin, 462); assert.equal(od.inBedMin, 510); assert.equal(od.sleepEff, 91); assert.equal(od.latencyMin, 10);
assert.equal(od.remMin, 90); assert.equal(od.deepMin, 105); assert.equal(od.lightMin, 265); assert.equal(od.awakeMin, 20);
assert.equal(od.hrv, 68); assert.equal(od.rhr, 52); assert.equal(od.sleepHrAvg, 57); assert.equal(od.resp, 14.2);
assert.equal(od.steps, 9870); assert.equal(od.activeKcal, 420); assert.equal(od.distKm, 7.2); assert.equal(od.activeMin, 90);
assert.equal(od.spo2, 97.4); assert.equal(od.stressMin, 120); assert.equal(od.bedStart, '23:12'); assert.equal(od.bedEnd, '07:42');
assert.equal(od.hrAvg, 82); assert.equal(od.hrMin, 55); assert.equal(od.hrMax, 120);
assert.equal(od.exMin, 32); assert.equal(od.exKcal, 210); assert.ok(od.workouts.includes('cycling'));
assert.ok(has(oura, 'bedStartMin', 23 * 60 + 12), 'orario letto come metrica numerica');
// segmenti fasi Oura -> metrica hyp5 con raw {p, step, t0}
const hypRow = oura.rows.find(r => r.metric === 'hyp5');
assert.ok(hypRow, 'riga hyp5 presente'); assert.equal(hypRow.raw.p, '4442211112223332221111222244333222211112222'); assert.equal(hypRow.raw.step, 5); assert.equal(hypRow.raw.t0, '2026-12-08T23:12:00+01:00');
// ricostruzione ipnogramma lato app (stessa logica di metricsToDays in devices.js)
const dev = readFileSync(new URL('../web/devices.js', import.meta.url), 'utf8');
assert.ok(dev.includes("r.metric==='hyp5'"), 'metricsToDays gestisce hyp5');
assert.ok(dev.includes("'1':'d','2':'l','3':'r','4':'a'"), 'mapping codici fasi Oura');
const st = 5, mp = { '1': 'd', '2': 'l', '3': 'r', '4': 'a' }, sg = [];
hypRow.raw.p.split('').forEach((c, i) => { const cd = mp[c] || 'l', l = sg[sg.length - 1]; if (l && l[2] === cd) l[1] += st; else sg.push([i * st, st, cd]); });
assert.deepEqual(sg[0], [0, 15, 'a']); assert.deepEqual(sg[1], [15, 10, 'l']); assert.deepEqual(sg[2], [25, 20, 'd']);
assert.equal(sg.reduce((a2, x) => a2 + x[1], 0), hypRow.raw.p.length * 5, 'durata totale segmenti');
// home categorizzata + modello sonno + card Salute robusta
assert.ok(dev.includes('function hCat'), 'categorie Dati salute');
assert.ok(dev.includes('dayDet(sel)'), 'modello sonno in home');
assert.ok(dev.includes('hStack(days)'), 'trend composizione fasi');
assert.ok(dev.includes('data-goto="dev-${d.k}"'), 'chip di navigazione dispositivi');
assert.ok(dev.includes('Scheda non caricata'), 'fallback per-scheda in devs');
assert.ok(dev.includes('tbl(S.wd[d.k],14,1)'), 'dati compatti nelle schede');
assert.ok(dev.includes('Salute — Health Connect / Apple Salute'), 'card Salute presente');
// il sonnellino (type sleep) non deve sovrascrivere il sonno principale
assert.equal(oura.rows.filter(r => r.metric === 'sleepMin').length, 1, 'solo long_sleep conta come sonno principale');
// dedup: chiavi (metric, ts) uniche
const keys = new Set(oura.rows.map(r => r.metric + '|' + r.ts));
assert.equal(keys.size, oura.rows.length, 'righe duplicate Oura');

// --- campi assenti: nessuna riga inventata ---
const empty = mapOura({ daily_sleep: [{ day: '2026-12-09' }], sleep: [{ day: '2026-12-09', type: 'long_sleep' }] });
assert.equal(empty.rows.length, 0, 'payload senza valori non produce metriche');
const emptyF = mapFitbit({}); assert.equal(emptyF.rows.length, 0);

// --- Fitbit ---
const fb = mapFitbit({
  sleep: [{ dateOfSleep: '2026-12-09', isMainSleep: true, minutesAsleep: 440, timeInBed: 480, efficiency: 92, startTime: '2026-12-08T23:30:00.000', endTime: '2026-12-09T07:30:00.000', levels: { summary: { deep: { minutes: 80 }, light: { minutes: 260 }, rem: { minutes: 100 }, wake: { minutes: 40 } } } }],
  heart: [{ dateTime: '2026-12-09', value: { restingHeartRate: 54 } }],
  steps: [{ dateTime: '2026-12-09', value: '10234' }], calories: [{ dateTime: '2026-12-09', value: '2600' }],
  spo2: [{ dateTime: '2026-12-09', value: { avg: 96.8 } }], hrv: [{ dateTime: '2026-12-09', value: { dailyRmssd: 61.7 } }],
  workouts: [{ activityName: 'Run', startTime: '2026-12-09T07:00:00.000', endTime: '2026-12-09T07:35:00.000', duration: 2100000, calories: 320 }],
  activeMin: [{ dateTime: '2026-12-09', value: 55 }],
});
finishDays(fb.days, fb.rows); const fd = day(fb, '2026-12-09');
assert.equal(fd.sleepMin, 440); assert.equal(fd.deepMin, 80); assert.equal(fd.rhr, 54); assert.equal(fd.steps, 10234);
assert.equal(fd.hrv, 62); assert.equal(fd.spo2, 96.8); assert.equal(fd.exMin, 35); assert.equal(fd.activeMin, 55);

// --- Withings ---
const wi = mapWithings({
  measuregrps: [{ date: 1765350000, measures: [{ type: 1, value: 80200, unit: -3 }, { type: 6, value: 15800, unit: -3 }, { type: 76, value: 34100, unit: -3 }, { type: 10, value: 118, unit: 0 }, { type: 9, value: 76, unit: 0 }] }],
  activity: [{ date: '2026-12-09', steps: 8500, calories: 2300, distance: 6100, intense: 1800, moderate: 1200 }],
  sleepSummary: [{ date: '2026-12-09', startdate: 1765314720, enddate: 1765344720, data: { totalsleep: 27000, lightsleep: 15000, deepsleep: 6000, remsleep: 6000, wakeupduration: 900, hr_min: 50, hr_average: 56, rr_average: 13.5, sleep_score: 88 } }],
});
finishDays(wi.days, wi.rows); const wd = Object.values(wi.days).find(d => d.weight != null) || {};
assert.equal(wd.weight, 80.2); assert.equal(wd.fat, 15.8); assert.equal(wd.bpSys, 118);
const wsd = day(wi, '2026-12-09'); assert.equal(wsd.sleepMin, 450); assert.equal(wsd.rhr, 50); assert.equal(wsd.sleepScore, 88); assert.equal(wsd.activeMin, 50);

// --- Polar ---
const po = mapPolar({
  sleep: [{ date: '2026-12-09', sleep_start_time: '2026-12-08T23:05:00', sleep_end_time: '2026-12-09T06:55:00', light_sleep: 'PT4H30M', deep_sleep: 'PT1H20M', rem_sleep: 'PT1H40M', sleep_score: 85 }],
  recharge: [{ date: '2026-12-09', hrv_avg: 66, breathing_rate_avg: 13.8, ans_charge: 2.4 }],
  physical: [{ date: '2026-12-09', weight: 79.8, height: 178 }],
  exercises: [{ start_time: '2026-12-09T18:00:00', duration: 'PT45M', calories: 300, sport: 'RUNNING' }],
});
finishDays(po.days, po.rows); const pd = day(po, '2026-12-09');
assert.equal(pd.sleepMin, 450); assert.equal(pd.deepMin, 80); assert.equal(pd.hrv, 66); assert.equal(pd.weight, 79.8); assert.equal(pd.exMin, 45);

// --- Whoop ---
const wh = mapWhoop({
  recovery: [{ created_at: '2026-12-09T08:00:00Z', score: { recovery_score: 76, hrv_rmssd_milli: 71.6, resting_heart_rate: 51, spo2_percentage: 97.1, skin_temp_celsius: 33.9 } }],
  sleep: [{ end: '2026-12-09T07:10:00Z', start: '2026-12-08T23:20:00Z', nap: false, score: { stage_summary: { total_light_sleep_time_milli: 14400000, total_slow_wave_sleep_time_milli: 5400000, total_rem_sleep_time_milli: 6000000, total_awake_time_milli: 1200000 }, sleep_efficiency_percentage: 93.2, sleep_performance_percentage: 88.4, respiratory_rate: 14.0 } }],
  cycles: [{ start: '2026-12-09T07:10:00Z', score: { strain: 14.2, kilojoule: 10460, average_heart_rate: 68, max_heart_rate: 165 } }],
  workouts: [{ start: '2026-12-09T18:00:00Z', end: '2026-12-09T18:50:00Z', sport_name: 'Running', score: { kilojoule: 1500 } }],
});
finishDays(wh.days, wh.rows); const hd = day(wh, '2026-12-09');
assert.equal(hd.recovery, 76); assert.equal(hd.hrv, 72); assert.equal(hd.sleepMin, 430); assert.equal(hd.strain, 14.2);
assert.equal(hd.totalKcal, 2500); assert.equal(hd.exMin, 50); assert.equal(hd.spo2, 97.1);

// --- guardie nella Edge Function ---
assert(fn.includes("conn.auth_type === 'pat'"), 'PAT senza refresh');
assert(fn.includes("e.code === 401"), 'gestione 401');
assert(fn.includes("status: 'error'"), 'connessione marcata in errore');
assert(fn.includes("Token Oura non valido"), 'messaggio PAT invalido');
assert(fn.includes("x-wear-key"), 'tick protetto da chiave');
assert(!/return J\(\{[^}]*ciphertext/.test(fn), 'ciphertext mai restituito');
assert(fn.includes("onConflict: 'user_id,provider,metric,ts'"), 'upsert con dedup');
assert(fn.includes("health_days"), 'rollup health_days per il coach');
assert(fn.includes("*/15") === false, 'cron nel SQL, non nella funzione');

// --- SQL ---
assert(sql.includes('create table if not exists public.wearable_connections'), 'tabella connessioni');
assert(sql.includes('create table if not exists public.wearable_metrics'), 'tabella metriche');
assert(sql.includes('unique (user_id, provider, metric, ts)'), 'dedup metriche');
assert(sql.includes('revoke all on public.wearable_tokens from anon, authenticated'), 'token inaccessibili al browser');
assert(!/create policy[^;]*wearable_tokens/.test(sql), 'nessuna policy sui token');
assert(sql.includes('is_my_client(user_id)'), 'coach legge le metriche dei suoi clienti');
assert(sql.includes("'*/15 * * * *'"), 'sync ogni 15 minuti');
assert(sql.includes('wear_enc_key'), 'chiave di cifratura');

// --- OAuth app-to-app: state firmato, URL di autorizzazione, callback ---
const om = fn.match(/\/\* OAUTH-START \*\/([\s\S]*?)\/\* OAUTH-END \*\//);
assert(om, 'blocco OAuth non trovato');
const { PROVIDERS, redirectUri, redirectUriPath, buildAuthorizeUrl, makeState, verifyState } = eval(om[1] + '; ({ PROVIDERS, redirectUri, redirectUriPath, buildAuthorizeUrl, makeState, verifyState })');
const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables';
for (const p of ['oura', 'fitbit', 'withings', 'polar', 'whoop']) {
  assert.equal(redirectUri(FN, p), FN + '?provider=' + p, 'redirect URI (forma produzione) ' + p);
  assert.equal(redirectUriPath(FN, p), FN + '/oauth/callback/' + p, 'redirect URI legacy ' + p);
  const url = buildAuthorizeUrl(p, 'CID-' + p, FN, 'STATE123456789');
  const u = new URL(url);
  assert.equal(u.searchParams.get('response_type'), 'code', p + ' response_type');
  assert.equal(u.searchParams.get('client_id'), 'CID-' + p, p + ' client_id');
  assert.equal(u.searchParams.get('redirect_uri'), FN + '?provider=' + p, p + ' redirect_uri in URL');
  assert.equal(u.searchParams.get('state'), 'STATE123456789', p + ' state in URL');
  assert.ok(u.searchParams.get('scope').length > 3, p + ' scope presente');
}
assert.ok(buildAuthorizeUrl('oura', 'X', FN, 'S').startsWith('https://developer.ouraring.com/authorize?'), 'Oura: URL universale che apre l\'app');
assert.ok(PROVIDERS.oura.scope.includes('daily') && PROVIDERS.oura.scope.includes('spo2') && PROVIDERS.oura.scope.includes('heartrate'), 'Oura scope per la sync');
assert.ok(PROVIDERS.whoop.scope.includes('offline'), 'Whoop: scope offline per i refresh token');
assert.equal(PROVIDERS.fitbit.token, 'https://api.fitbit.com/oauth2/token');
assert.equal(PROVIDERS.withings.token, 'https://wbsapi.withings.net/v2/oauth2');
assert.equal(PROVIDERS.polar.token, 'https://polarremote.com/v2/oauth2/token');
assert.equal(PROVIDERS.whoop.token, 'https://api.prod.whoop.com/oauth/oauth2/token');
const st1 = await makeState('chiave-test', 'user-123', 'oura', 'pro', 1000000);
assert.ok(st1.length >= 8, 'state Whoop-compatibile (>= 8 caratteri)');
const okSt = await verifyState('chiave-test', st1, 1000000 + 60000);
assert.equal(okSt.u, 'user-123'); assert.equal(okSt.p, 'oura'); assert.equal(okSt.r, 'pro'); assert.ok(okSt.n, 'nonce nello state');
assert.equal(await verifyState('chiave-test', st1, 1000000 + 11 * 60000), null, 'state scaduto rifiutato');
assert.equal(await verifyState('chiave-test', st1.slice(0, -3) + 'AAA', 1000000), null, 'state manomesso rifiutato');
assert.equal(await verifyState('altra-chiave', st1, 1000000), null, 'chiave sbagliata rifiutata');
assert.equal(await verifyState('chiave-test', 'garbage', 1000000), null, 'state malformato rifiutato');
const st2 = await makeState('chiave-test', 'user-123', 'oura', 'pro', 1000000);
assert.notEqual(st1, st2, 'nonce diverso a ogni state');
assert(fn.includes("'/oauth/callback/'"), 'callback legacy /oauth/callback/<provider> accettata');
assert(fn.includes("u.searchParams.get('provider')"), 'callback forma produzione ?provider=<provider>');
assert(fn.includes('oauth: configured(C, k)'), 'status: campo oauth (compatibilità frontend pubblicato)');
assert(fn.includes("connected: !!(mine[k] && mine[k].status === 'connected')"), 'status: campo connected');
assert(fn.includes("wear=${ok ? 'ok' : 'error'}"), 'ritorno all\'app con esito wear');
assert(fn.includes("b.action === 'oauth_start'"), 'azione oauth_start');
assert(fn.includes("p.toUpperCase() + '_CLIENT_ID'"), 'secret OURA_CLIENT_ID ecc. supportati');
assert(fn.includes('da ricollegare'), 'refresh fallito -> da ricollegare');

// --- interfaccia: niente incolla token, Collega app-to-app, Dispositivi anche per il professionista ---
const appJs = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8') + readFileSync(new URL('../web/devices.js', import.meta.url), 'utf8');
const coachAppJs = readFileSync(new URL('../web/coachapp.js', import.meta.url), 'utf8');
assert(!appJs.includes('Incolla il token'), 'UI senza incolla token');
assert(!appJs.includes('personal-access-tokens'), 'UI senza pagina token Oura');
assert(appJs.includes('Collega con '), 'pulsante Collega con <provider>');
assert(appJs.includes("['connect','oauth_start','auth_url','authorize']"), 'il pulsante chiama connect (produzione) con fallback oauth_start/auth_url/authorize');
assert(appJs.includes('In attivazione'), 'stato In attivazione senza secret');
assert(appJs.includes('wearReturn'), 'gestione ritorno wear=ok/error');
assert(/const PRO = \[[^\]]*'dispositivi'/.test(coachAppJs), 'Dispositivi nel menu professionista');
assert(!/CLIENT_ONLY = \[[^\]]*'dispositivi'/.test(coachAppJs), 'Dispositivi non più solo cliente');
const indexHtml = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
assert(indexHtml.includes('Dati salute') && indexHtml.includes('id="hsBody"'), 'sezione Dati salute in home (Oggi)');
assert(appJs.includes('function renderHealth()') && appJs.includes('renderHealth()}'), 'renderHealth collegata ad applyLive');
assert(appJs.includes('Salute — Health Connect / Apple Salute'), 'card Salute Health Connect / Apple Salute');
assert(appJs.includes('data-salute') && appJs.includes('saluteSteps'), 'pulsante Collega Salute con guida in PWA');
assert(!appJs.includes("k:'apple'") && !appJs.includes("k:'hc'"), 'card Apple/HC separate rimosse (unificate in Salute)');
assert(appJs.includes('function tbl(days,n=14,compact)'), 'tabella dati ultimi 14 giorni');
assert(appJs.includes('Nessun dato ancora: tocca Collega'), 'empty state dati con guida al collegamento');

// --- percorso dati di produzione: wearable_daily/health_days, status robusto, Dispositivi senza hang ---
const pm = dev.match(/\/\* PURE-START \*\/([\s\S]*?)\/\* PURE-END \*\//);
assert(pm, 'blocco puro devices.js non trovato');
const { buildHyp, dailyToDay, mergeDayLists, normalizeStatus } = eval(pm[1] + '; ({ buildHyp, dailyToDay, mergeDayLists, normalizeStatus })');
// riga Day di produzione (syncOura): sleep_min, sleep_score, hrv_ms, resting_hr, temp_dev
const pd1 = dailyToDay({ day: '2026-12-09', provider: 'oura', sleep_min: 483, sleep_score: 88, hrv_ms: 78, resting_hr: 54, temp_dev: 0.1, readiness: 93, spo2: 97, steps: 8412, rem_min: 128, deep_min: 70, light_min: 285, awake_min: 25, bedtime_start: '2026-12-09T02:08:00+01:00', bedtime_end: '2026-12-09T11:02:00+01:00', efficiency: 90, sleep_phase_5_min: '2221113332224442221111' });
assert.equal(pd1.provider, 'oura'); assert.equal(pd1.data.sleepMin, 483); assert.equal(pd1.data.sleepScore, 88);
assert.equal(pd1.data.hrv, 78); assert.equal(pd1.data.rhr, 54); assert.equal(pd1.data.skinTemp, 0.1);
assert.equal(pd1.data.remMin, 128); assert.equal(pd1.data.deepMin, 70); assert.equal(pd1.data.lightMin, 285);
assert.equal(pd1.data.bedStart, '02:08'); assert.equal(pd1.data.bedEnd, '11:02'); assert.equal(pd1.data.sleepEff, 90);
assert.ok(pd1.data.hyp && pd1.data.hyp.s.length >= 4, 'ipnogramma da sleep_phase_5_min');
assert.equal(pd1.data.hyp.s.reduce((a, x) => a + x[1], 0), 22 * 5, 'durata segmenti 5 min');
// riga health_days (percorso Statistiche): data json con chiavi modello giorno + hyp già presente
const pd2 = dailyToDay({ day: '2026-12-09', data: { sleepMin: 483, remMin: 128, deepMin: 70, lightMin: 285, hrv: 78, readiness: 93, hyp: { t0: '2026-12-09T02:08:00+01:00', s: [[0, 30, 'l'], [30, 20, 'd']] } }, updated_at: '2026-12-10T06:00:00Z' });
assert.equal(pd2.data.sleepMin, 483); assert.ok(pd2.data.hyp && pd2.data.hyp.s.length === 2, 'hyp di health_days preservato');
// merge: health_days (Statistiche) vince sui campi presenti, gli altri restano
const merged = mergeDayLists([[{ day: '2026-12-09', sleepMin: 400, steps: 8000 }], [{ day: '2026-12-09', sleepMin: 483, hrv: 78 }]]);
assert.equal(merged.length, 1); assert.equal(merged[0].sleepMin, 483); assert.equal(merged[0].steps, 8000); assert.equal(merged[0].hrv, 78);
// status: forma repo, forma per-provider, array, connections
const ns1 = normalizeStatus({ providers: [{ provider: 'oura', configured: true, connection: { status: 'connected', last_sync_at: '2026-12-10T18:20:35Z' } }] });
assert.equal(ns1.oura.connection.status, 'connected'); assert.equal(ns1.oura.configured, true);
const ns2 = normalizeStatus({ oura: { connected: true, configured: true, last_sync_at: '2026-12-10T18:20:35Z' }, fitbit: { connected: false, configured: false } });
assert.equal(ns2.oura.connection.status, 'connected'); assert.equal(ns2.fitbit.connection, null); assert.equal(ns2.fitbit.configured, false);
const ns3 = normalizeStatus([{ provider: 'oura', oauth: true, connected: true }]);
assert.equal(ns3.oura.connection.status, 'connected'); assert.equal(ns3.oura.configured, true);
const ns4 = normalizeStatus({ connections: [{ provider: 'oura', status: 'error', last_error: 'token scaduto' }] });
assert.equal(ns4.oura.connection.status, 'error'); assert.equal(ns4.oura.connection.last_error, 'token scaduto');
assert.deepEqual(normalizeStatus(null), {}); assert.deepEqual(normalizeStatus({}), {});
// init senza hang: rendering prima della rete, timeout sulle fetch, hmFmt definito, sorgenti reali lette
assert.ok(dev.indexOf('try{devs()}') > -1 && dev.indexOf('try{devs()}') < dev.indexOf("fetchT('/api/wear"), 'devs() prima della fetch di status');
assert.ok(dev.includes('AbortController'), 'timeout AbortController sulle fetch');
assert.ok(dev.includes('const hmFmt=fmtMin'), 'hmFmt definito (renderHealth non si rompe)');
assert.ok(dev.includes("from('wearable_daily')"), 'legge wearable_daily (sorgente di produzione)');
assert.ok(dev.includes("from('health_days')"), 'legge health_days (stesso percorso di Statistiche)');
assert.ok(dev.includes("wearCall('status').then") && dev.includes('normalizeStatus(v)'), 'status applicato subito e normalizzato in modo robusto');
assert.ok(dev.includes('loadWearSoon'), 'loadWear con retry finché DC.me è pronto');
assert.ok(dev.includes('renderHealthIn(el)'), 'renderHealth protetta da try/catch');
assert.ok(buildHyp('111222333444', 5, '2026-12-09T23:00:00').s.length === 4, 'buildHyp segmenti');

console.log('test-wearables: OK (Oura, Fitbit, Withings, Polar, Whoop, dedup, campi assenti, guardie, SQL, OAuth app-to-app, UI)');
