// Test Edge Function wearables con Garmin (OAuth PKCE, webhook push/ping, backfill, pannello proprietario).
// Esegui: sh tools/garmin/run.sh  (trascrive index.ts con esbuild e usa un Supabase finto in memoria)
import assert from 'node:assert';
import { createHash } from 'node:crypto';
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
t('storico 30 giorni richiesto per 7 tipi', () => { assert.equal(bf.length, 7); const q = new URL(bf[0].url).searchParams; const span = q.get('summaryEndTimeInSeconds') - q.get('summaryStartTimeInSeconds'); assert.ok(span <= 30 * 86400 + 5 && span > 29 * 86400); });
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
// 8 tick: niente backfill ripetuto
const b0 = calls.filter(c => c.url.includes('/backfill/')).length;
await handler(new Request(FN, { method: 'POST', headers: { 'x-wear-key': 'k'.repeat(32) }, body: JSON.stringify({ action: 'tick' }) }));
t('tick ogni 15 min: nessuna richiesta a Garmin', () => assert.equal(calls.filter(c => c.url.includes('/backfill/')).length, b0));
// 9 sincronizza ora
r = await post({ action: 'sync', provider: 'garmin' }, 'tok-andrea');
t('Sincronizza ora: richiede gli ultimi giorni', () => { assert.equal(r.s, 200); assert.equal(calls.filter(c => c.url.includes('/backfill/')).length, b0 + 7); });
// 10 Oura invariato
r = await post({ action: 'auth_url', provider: 'oura' }, 'tok-andrea');
t('Oura invariato (scope, niente PKCE)', () => { const u = new URL(r.j.url); assert.ok(u.searchParams.get('scope').includes('daily')); assert.equal(u.searchParams.has('code_challenge'), false); });
// 11 scollega + deregistrazione
r = await post({ action: 'disconnect', provider: 'garmin' }, 'tok-andrea');
t('Scollega: revoca anche su Garmin, dati restano', () => { assert.ok(calls.some(c => c.url.endsWith('/user/registration') && c.init.method === 'DELETE')); assert.equal(T.wearable_connections.find(c => c.provider === 'garmin').status, 'revoked'); assert.ok(T.wearable_metrics.some(x => x.provider === 'garmin')); });
T.wearable_connections.find(c => c.provider === 'garmin').status = 'connected';
await post({ deregistrations: [{ userId: 'G1' }] });
t('deregistrazione da Garmin Connect', () => assert.equal(T.wearable_connections.find(c => c.provider === 'garmin').status, 'revoked'));
console.log(`\n${ok} controlli superati`);
