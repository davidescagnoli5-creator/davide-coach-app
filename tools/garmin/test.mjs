// Test Edge Function wearables con Garmin (OAuth PKCE, webhook push/ping, backfill, pannello proprietario).
// Esegui: sh tools/garmin/run.sh  (trascrive index.ts con esbuild e usa un Supabase finto in memoria)
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const ENV = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a' };
let handler; globalThis.Deno = { env: { get: k => ENV[k] }, serve: h => { handler = h; } };
const { T } = await import('./mocksb.mjs');
T.push_cfg.push({ k: 'wear_key', v: 'k'.repeat(32) }, { k: 'wear_enc_key', v: 'e'.repeat(32) }, { k: 'admin_id', v: 'u-admin' }, { k: 'wear_oura_id', v: 'oid' }, { k: 'wear_oura_secret', v: 'osec' });
const calls = []; let lastChallenge = null;
globalThis.fetch = async (url, init = {}) => { url = String(url); calls.push({ url, init });
  const H = init.headers || {}; const auth = H.Authorization || H.authorization || '';
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  if (url === 'https://connectapi.garmin.com/di-oauth2-service/oauth/token') { const b = new URLSearchParams(init.body);
    if (b.get('grant_type') === 'authorization_code') { const ch = createHash('sha256').update(b.get('code_verifier')).digest('base64url');
      if (ch !== lastChallenge || b.get('client_secret') !== 'gsec-5678' || b.get('client_id') !== 'gid-1234') return j({ error: 'invalid_grant' }, 400);
      return j({ access_token: 'GA1', refresh_token: 'GR1', expires_in: 86400 }); }
    return j({ access_token: 'GA2', refresh_token: 'GR2', expires_in: 86400 }); }
  if (url.endsWith('/wellness-api/rest/user/id')) return auth === 'Bearer GA1' ? j({ userId: 'G1' }) : j({}, 401);
  if (url.includes('/wellness-api/rest/backfill/')) return new Response('', { status: 202 });
  if (url.startsWith('https://apis.garmin.com/wellness-api/rest/hrv?')) return auth === 'Bearer GA1' ? j([{ userId: 'G1', calendarDate: '2026-12-15', lastNightAvg: 61.4 }]) : j({}, 401);
  if (url.startsWith('https://apis.garmin.com/wellness-api/rest/activityFile?')) return auth.startsWith('Bearer GA') ? new Response(readFileSync('prova.fit')) : j({}, 401);
  if (url.endsWith('/wellness-api/rest/user/registration') && init.method === 'DELETE') return new Response('', { status: 204 });
  return j({ error: 'unmocked ' + url }, 404); };
await import('./wear.mjs');
const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables';
const post = async (body, tok) => { const r = await handler(new Request(FN, { method: 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body: JSON.stringify(body) })); return { s: r.status, j: await r.json() }; };
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

// 1 pannello proprietario
let r = await post({ action: 'admin_set', provider: 'garmin', client_id: 'gid-1234', client_secret: 'gsec-5678' }, 'tok-andrea');
t('cliente non può salvare credenziali', () => assert.equal(r.s, 403));
r = await post({ action: 'admin_cfg' }, 'tok-davide');
t('prima: Garmin non configurato, Oura sì', () => { assert.equal(r.j.providers.find(p => p.provider === 'garmin').configured, false); assert.equal(r.j.providers.find(p => p.provider === 'oura').configured, true); });
r = await post({ action: 'admin_set', provider: 'garmin', client_id: 'gid-1234', client_secret: 'gsec-5678' }, 'tok-davide');
t('proprietario salva Garmin', () => { const g = r.j.providers.find(p => p.provider === 'garmin'); assert.equal(g.configured, true); assert.equal(g.redirect_uri, FN + '?provider=garmin'); assert.ok(!JSON.stringify(r.j).includes('gsec-5678'), 'il segreto non torna mai al browser'); });
// 2 stato cliente
r = await post({ action: 'status' }, 'tok-andrea');
t('cliente vede Garmin attivabile', () => assert.equal(r.j.providers.find(p => p.provider === 'garmin').configured, true));
// 3 url di consenso
r = await post({ action: 'auth_url', provider: 'garmin', role: 'client' }, 'tok-andrea');
const au = new URL(r.j.url); lastChallenge = au.searchParams.get('code_challenge');
t('URL consenso Garmin con PKCE', () => { assert.equal(au.origin + au.pathname, 'https://connect.garmin.com/oauth2Confirm'); assert.equal(au.searchParams.get('code_challenge_method'), 'S256'); assert.ok(lastChallenge.length >= 43); assert.equal(au.searchParams.get('client_id'), 'gid-1234'); assert.equal(au.searchParams.has('scope'), false); assert.equal(au.searchParams.get('redirect_uri'), FN + '?provider=garmin'); });
// 4 ritorno dal consenso
let res = await handler(new Request(FN + '?provider=garmin&code=C0DE&state=' + encodeURIComponent(au.searchParams.get('state'))));
t('ritorno: rimanda all\'app collegato', () => { assert.equal(res.status, 302); assert.ok(res.headers.get('location').includes('wear=ok&provider=garmin')); assert.ok(res.headers.get('location').includes('ruolo=client')); });
const conn = T.wearable_connections.find(c => c.provider === 'garmin');
t('connessione salvata con id Garmin e token cifrato', () => { assert.equal(conn.user_id, 'u-andrea'); assert.equal(conn.external_id, 'G1'); assert.equal(conn.status, 'connected'); const tk = T.wearable_tokens.find(x => x.connection_id === conn.id); assert.ok(tk && !tk.ciphertext.includes('GA1')); });
const bf = calls.filter(c => c.url.includes('/backfill/'));
t('storico 30 giorni richiesto per 8 tipi (dettagli attività compresi)', () => { assert.equal(bf.length, 8); assert.ok(bf.some(c => c.url.includes('/backfill/activityDetails?'))); const q = new URL(bf[0].url).searchParams; const span = q.get('summaryEndTimeInSeconds') - q.get('summaryStartTimeInSeconds'); assert.ok(span <= 30 * 86400 + 5 && span > 29 * 86400); });
// state manomesso
res = await handler(new Request(FN + '?provider=garmin&code=C0DE&state=xxx.yyy'));
t('state falso rifiutato', () => assert.ok(res.headers.get('location').includes('wear=error')));
// 5 push
r = await post({ dailies: [{ userId: 'G1', calendarDate: '2026-12-15', steps: 10234, distanceInMeters: 7800, activeKilocalories: 512, bmrKilocalories: 1700, restingHeartRateInBeatsPerMinute: 51, averageHeartRateInBeatsPerMinute: 66, minHeartRateInBeatsPerMinute: 48, maxHeartRateInBeatsPerMinute: 151, floorsClimbed: 9, moderateIntensityDurationInSeconds: 1800, vigorousIntensityDurationInSeconds: 1200, averageStressLevel: 31, bodyBatteryHighestValue: 88, bodyBatteryLowestValue: 22 }],
  sleeps: [{ userId: 'G1', calendarDate: '2026-12-15', startTimeInSeconds: 1797289200, startTimeOffsetInSeconds: 3600, durationInSeconds: 27000, deepSleepDurationInSeconds: 5400, lightSleepDurationInSeconds: 15600, remSleepInSeconds: 6000, awakeDurationInSeconds: 900, overallSleepScore: { value: 84, qualifierKey: 'GOOD' }, sleepLevelsMap: { deep: [{ startTimeInSeconds: 1797289200, endTimeInSeconds: 1797290400 }], awake: [{ startTimeInSeconds: 1797290400, endTimeInSeconds: 1797290700 }] } }],
  activities: [{ userId: 'G1', summaryId: 'A9', activityType: 'RUNNING', startTimeInSeconds: 1797354000, startTimeOffsetInSeconds: 3600, durationInSeconds: 2700, activeKilocalories: 430, distanceInMeters: 7600, averageHeartRateInBeatsPerMinute: 152 }],
  bodyComps: [{ userId: 'G1', measurementTimeInSeconds: 1797320000, measurementTimeOffsetInSeconds: 3600, weightInGrams: 78450, bodyFatInPercent: 17.2, muscleMassInGrams: 36100, boneMassInGrams: 3200, bodyWaterInPercent: 57 }] });
const M = (m, d = '2026-12-15') => (T.wearable_metrics.find(x => x.user_id === 'u-andrea' && x.provider === 'garmin' && x.metric === m && x.day === d) || {}).value;
t('push: risposta 200', () => assert.equal(r.s, 200));
t('push: giornata', () => { assert.equal(M('steps'), 10234); assert.equal(M('distKm'), 7.8); assert.equal(M('totalKcal'), 2212); assert.equal(M('rhr'), 51); assert.equal(M('activeMin'), 50); assert.equal(M('bodyBatteryMax'), 88); });
t('push: sonno', () => { assert.equal(M('sleepMin'), 450); assert.equal(M('deepMin'), 90); assert.equal(M('remMin'), 100); assert.equal(M('sleepScore'), 84); assert.equal(M('inBedMin'), 465); const h = T.wearable_metrics.find(x => x.metric === 'hyp5'); assert.ok(h.raw.p.startsWith('11114')); assert.equal(h.raw.step, 5); });
t('push: allenamento e bilancia', () => { const w = T.wearable_metrics.find(x => x.metric === 'workout'); assert.equal(w.value, 45); assert.equal(w.raw.activity, 'Corsa'); assert.equal(w.raw.kcal, 430); assert.equal(M('weight'), 78.5); assert.equal(M('fat'), 17.2); assert.equal(M('water'), 44.7); });
const hd = T.health_days.find(x => x.client_id === 'u-andrea' && x.day === '2026-12-15');
t('push: riassunto giornaliero per il coach', () => { assert.equal(hd.data.steps, 10234); assert.equal(hd.data.bedStart, '00:00'); assert.ok(hd.data._src.includes('Garmin')); assert.ok(hd.data.workouts.includes('Corsa 45 min')); });
// riinvio stessi dati aggiornati: niente doppioni
const nBefore = T.wearable_metrics.length;
await post({ dailies: [{ userId: 'G1', calendarDate: '2026-12-15', steps: 11000 }] });
t('aggiornamento della giornata senza doppioni', () => { assert.equal(T.wearable_metrics.length, nBefore); assert.equal(M('steps'), 11000); });
// 6 ping
await post({ hrv: [{ userId: 'G1', callbackURL: 'https://apis.garmin.com/wellness-api/rest/hrv?uploadStartTimeInSeconds=1&uploadEndTimeInSeconds=2&token=z' }] });
t('ping: legge dal callback con il token dell\'utente', () => assert.equal(M('hrv'), 61));
// callback verso host esterno ignorato
const cN = calls.length; await post({ hrv: [{ userId: 'G1', callbackURL: 'https://evil.example/x' }] });
t('ping verso host non Garmin ignorato', () => assert.ok(!calls.slice(cN).some(c => c.url.includes('evil'))));
// utente sconosciuto
const mN = T.wearable_metrics.length; await post({ dailies: [{ userId: 'G-SCONOSCIUTO', calendarDate: '2026-12-15', steps: 5 }] });
t('utente sconosciuto ignorato', () => assert.equal(T.wearable_metrics.length, mN));
// header client sbagliato
const rr = await handler(new Request(FN, { method: 'POST', headers: { 'garmin-client-id': 'altro' }, body: JSON.stringify({ dailies: [{ userId: 'G1', calendarDate: '2026-12-16', steps: 1 }] }) }));
t('client Garmin diverso rifiutato', () => assert.equal(rr.status, 401));
// 7 dettaglio attività: riassunto, campioni e file FIT in messaggi separati e in ordine sparso
const T0 = Date.parse('2026-12-24T07:45:09Z') / 1000, nMet = T.wearable_metrics.length;
await post({ activityFiles: [{ userId: 'G1', activityId: 777, summaryId: '777-file', fileType: 'FIT', callbackURL: 'https://apis.garmin.com/wellness-api/rest/activityFile?id=1&token=z' }, { userId: 'G1', activityId: 778, fileType: 'FIT', callbackURL: 'https://evil.example/f' }] });
await post({ activityDetails: [{ userId: 'G1', activityId: 777, summaryId: '777-detail', summary: { activityType: 'E_BIKE_MOUNTAIN', activityName: 'Casalgrande eMountain Biking', startTimeInSeconds: T0, startTimeOffsetInSeconds: 3600, durationInSeconds: 1800 }, laps: [{ startTimeInSeconds: T0 }, { startTimeInSeconds: T0 + 900 }],
  samples: Array.from({ length: 901 }, (_, i) => ({ startTimeInSeconds: T0 + i * 2, timerDurationInSeconds: i * 2, heartRate: 100 + Math.round(i / 30), speedMetersPerSecond: 4, totalDistanceInMeters: i * 8, elevationInMeters: 100 + i / 10, latitudeInDegree: 44.5123 + i * 1e-5, longitudeInDegree: 10.7123, powerInWatts: 180, bikeCadenceInRPM: 80, airTemperatureCelcius: 7 })) }] });
await post({ activities: [{ userId: 'G1', activityId: 777, summaryId: '777', activityType: 'E_BIKE_MOUNTAIN', activityName: 'Casalgrande eMountain Biking', deviceName: 'fēnix 7', startTimeInSeconds: T0, startTimeOffsetInSeconds: 3600, durationInSeconds: 1800, activeKilocalories: 240, distanceInMeters: 7200, averageHeartRateInBeatsPerMinute: 120, maxHeartRateInBeatsPerMinute: 140, totalElevationGainInMeters: 90.4, averageBikeCadenceInRoundsPerMinute: 80 }] });
const dt = T.activity_details.filter(r => r.act_id !== 'A9');
t('dettaglio: una riga sola con le tre parti, avviso verso host esterno ignorato', () => { assert.equal(dt.length, 1); const r = dt[0]; assert.equal(r.client_id, 'u-andrea'); assert.equal(r.act_id, '777'); assert.equal(Date.parse(r.start_at) / 1000, T0); assert.ok(r.summary && r.detail && r.fit); });
t('dettaglio: riassunto con dispositivo, FC max, dislivello, cadenza', () => { const s = dt[0].summary; assert.equal(s.device, 'fēnix 7'); assert.equal(s.hrMax, 140); assert.equal(s.up, 90); assert.equal(s.bikeCad, 80); });
t('dettaglio: campioni → grafici da 240 punti, parziali, giri, FC per battito', () => { const d = dt[0].detail; assert.equal(d.series.t.length, 240); assert.equal(d.series.hr.length, 240); assert.equal(d.timer, 1800); assert.equal(d.dist, 7200); assert.equal(d.splits.length, 8); assert.equal(d.splits[0].s, 250); assert.equal(d.splits[0].m, 1000); assert.equal(d.splits[7].m, 200); assert.equal(d.laps.length, 2); assert.equal(d.np, 180); assert.ok(Math.abs(Object.values(d.hist).reduce((a, b) => a + b, 0) - 1800) <= 2); });
t('dettaglio: del percorso si salva solo la forma, mai le coordinate', () => { const s = JSON.stringify(dt[0]); assert.ok(dt[0].detail.track.length > 200 && dt[0].fit.track.length > 200); assert.ok(!/"lat|"lon|44\.51|10\.71/.test(s)); assert.deepEqual(dt[0].detail.track[0], [0, 0]); });
t('dettaglio: file FIT → training effect, carico, zone, potenza, serie', () => { const f = dt[0].fit; assert.equal(f.teAer, 2.8); assert.equal(f.teAna, 0.6); assert.equal(f.load, 74); assert.equal(f.np, 188); assert.equal(f.ftp, 230); assert.deepEqual(f.hz, [0, 600, 900, 300, 0, 0, 0]); assert.deepEqual(f.hzB, [98, 117, 137, 156, 176, 195]); assert.equal(f.laps.length, 2); assert.equal(f.laps[1].pw, 210); assert.deepEqual(f.sets, [{ n: 1, ex: 'Squat', s: 40, reps: 10, kg: 60, rest: 90 }]); assert.equal(f.respAvg, 22.4); assert.equal(f.tmpAvg, 7); });
t('dettaglio: allenamento con FC media e massima, un solo allenamento in più', () => { assert.equal(T.wearable_metrics.length, nMet + 1); const w = T.wearable_metrics.find(x => x.raw && x.raw.id === '777'); assert.equal(w.raw.avgHr, 120); assert.equal(w.raw.maxHr, 140); assert.equal(w.raw.elev, 90); });
await post({ activityFiles: [{ userId: 'G1', activityId: 777, fileType: 'FIT', callbackURL: 'https://apis.garmin.com/wellness-api/rest/hrv?x' }] });
t('file illeggibile: il dettaglio già salvato resta', () => assert.equal(dt[0].fit.teAer, 2.8));
await handler(new Request(FN, { method: 'POST', headers: { 'x-wear-key': 'k'.repeat(32) }, body: JSON.stringify({ action: 'tick' }) }));
t('chi era già collegato: dettagli dei 30 giorni chiesti da soli, una volta', () => assert.equal(T.wearable_connections.find(c => c.provider === 'garmin').meta.det, 'ok'));
// 8 tick: niente backfill ripetuto
const b0 = calls.filter(c => c.url.includes('/backfill/')).length;
await handler(new Request(FN, { method: 'POST', headers: { 'x-wear-key': 'k'.repeat(32) }, body: JSON.stringify({ action: 'tick' }) }));
t('tick ogni 15 min: nessuna richiesta a Garmin', () => assert.equal(calls.filter(c => c.url.includes('/backfill/')).length, b0));
// 9 sincronizza ora
r = await post({ action: 'sync', provider: 'garmin' }, 'tok-andrea');
t('Sincronizza ora: richiede gli ultimi giorni', () => { assert.equal(r.s, 200); assert.equal(calls.filter(c => c.url.includes('/backfill/')).length, b0 + 8); });
// 10 Oura invariato
r = await post({ action: 'auth_url', provider: 'oura' }, 'tok-andrea');
t('Oura invariato (scope, niente PKCE)', () => { const u = new URL(r.j.url); assert.ok(u.searchParams.get('scope').includes('daily')); assert.equal(u.searchParams.has('code_challenge'), false); });
// 11 scollega + deregistrazione
r = await post({ action: 'disconnect', provider: 'garmin' }, 'tok-andrea');
t('Scollega: revoca anche su Garmin, dati restano', () => { assert.ok(calls.some(c => c.url.endsWith('/user/registration') && c.init.method === 'DELETE')); assert.equal(T.wearable_connections.find(c => c.provider === 'garmin').status, 'revoked'); assert.ok(T.wearable_metrics.some(x => x.provider === 'garmin')); });
T.wearable_connections.find(c => c.provider === 'garmin').status = 'connected';
await post({ deregistrations: [{ userId: 'G1' }] });
t('deregistrazione da Garmin Connect', () => assert.equal(T.wearable_connections.find(c => c.provider === 'garmin').status, 'revoked'));
t('deregistrazione: i dettagli delle attività restano', () => assert.equal(T.activity_details.length, 2));
console.log(`\n${ok} controlli superati`);
