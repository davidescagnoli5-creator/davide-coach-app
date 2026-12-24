// Test Edge Function wearables con Oura: attività confermate anche in ritardo, attività rilevate e mai confermate, battiti a pagine.
// Esegui: sh tools/garmin/run.sh
import assert from 'node:assert';
const ENV = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a' };
let handler; globalThis.Deno = { env: { get: k => ENV[k] }, serve: h => { handler = h; } };
const { T } = await import('./mocksb.mjs');
T.push_cfg.push({ k: 'wear_key', v: 'k' }, { k: 'wear_enc_key', v: 'e' }, { k: 'wear_oura_id', v: 'o' }, { k: 'wear_oura_secret', v: 's' });
const MIN = 60000, DAY = 864e5, N0 = Date.parse(new Date(Date.now() - DAY).toISOString().slice(0, 10) + 'T00:00:00Z'); // ieri 00:00 UTC
const iso = t => new Date(t).toISOString(), at = (d, h, m = 0) => N0 - d * DAY + (h * 60 + m) * MIN;
let HR = [], WK = [], calls = [], hrFail = false;
const seg = (s, min, bpm) => { for (let t = s; t <= s + min * MIN; t += 30000) HR.push({ timestamp: iso(t), bpm, source: 'workout' }); };
const awake = (from, to) => { for (let t = from; t < to; t += 15 * MIN) HR.push({ timestamp: iso(t + 1000), bpm: 60, source: 'awake' }); };
globalThis.fetch = async url => { url = new URL(String(url)); calls.push(url); const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s }), q = k => url.searchParams.get(k);
  const e = url.pathname.split('/').pop();
  if (e === 'workout') return j({ data: WK.filter(w => w.start_datetime.slice(0, 10) >= q('start_date') && w.start_datetime.slice(0, 10) <= q('end_date')) });
  if (e === 'heartrate') { if (hrFail && q('next_token')) return j({}, 429); const all = HR.filter(h => Date.parse(h.timestamp) >= Date.parse(q('start_datetime')) && Date.parse(h.timestamp) <= Date.parse(q('end_datetime'))).sort((a, b) => a.timestamp < b.timestamp ? -1 : 1), i = +(q('next_token') || 0); return j({ data: all.slice(i, i + 50), next_token: all.length > i + 50 ? String(i + 50) : null }); }
  return j({ data: [] }); };
await import('./wear.mjs');
// token cifrato come fa la funzione
const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wear|e')), key = await crypto.subtle.importKey('raw', h, { name: 'AES-GCM' }, false, ['encrypt']), iv = new Uint8Array(12);
const ct = Buffer.concat([Buffer.from(iv), Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ a: 'tok', e: Date.now() + DAY }))))]).toString('base64');
T.wearable_connections.push({ id: 'c1', user_id: 'u1', provider: 'oura', auth_type: 'oauth', status: 'connected', last_sync_at: iso(Date.now() - 15 * MIN), meta: null });
T.wearable_tokens.push({ connection_id: 'c1', ciphertext: ct });
const tick = async () => { const r = await (await handler(new Request('https://f/', { method: 'POST', headers: { 'x-wear-key': 'k' }, body: '{"action":"tick"}' }))).json(); assert.ok(r.synced[0].ok, JSON.stringify(r)); };
// il trigger act_from_wearable del database, rifatto qui: workout → activities
const trigger = () => T.wearable_metrics.filter(r => r.metric === 'workout').forEach(r => { const x = iso(Date.parse(r.ts)).replace('.000', ''); if (!T.activities.some(a => a.ext_id === x)) T.activities.push({ id: 'w' + x, client_id: r.user_id, day: r.day, start_at: r.ts, type: 'camminata', min: r.value, source: 'oura', ext_id: x, hidden: false, extra: {} }); });
const wk = (s, min) => ({ activity: 'walking', calories: 98, intensity: 'moderate', source: 'confirmed', start_datetime: iso(s), end_datetime: iso(s + min * MIN) });
const det = () => T.activities.filter(a => a.extra.det), vis = () => det().filter(a => !a.hidden);
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

awake(at(12, 0), at(0, 23)); // battito a riposo per tutti i giorni
seg(at(10, 13, 14), 26, 70); WK.push(wk(at(10, 13, 14), 25));           // confermata
seg(at(5, 9, 30), 27, 74); seg(at(5, 14), 8, 70);                       // rilevata; troppo corta
seg(at(3, 19, 26), 39, 78);                                            // coincide con una inserita a mano
T.activities.push({ id: 'man', client_id: 'u1', day: iso(at(3, 19)).slice(0, 10), start_at: iso(at(3, 19, 35)), type: 'trail', min: 45, source: 'manual', ext_id: null, hidden: false, extra: {} });
seg(at(1, 21, 30), 24, 120);                                           // rilevata dopo cena
seg(at(0, 22, 40), 25, 70); HR = HR.filter(x => Date.parse(x.timestamp) <= at(0, 23, 5)); // ultima cosa ricevuta: può essere in corso
await tick(); trigger();
t('rilevate: nel primo giro restano nascoste (nessun avviso al coach)', () => { assert.equal(det().length, 2); assert.equal(vis().length, 0); });
await tick(); assert.equal(vis().length, 0); // un secondo giro subito dopo non le mostra ancora
det().forEach(a => a.extra.at -= 6 * MIN); await tick(); trigger(); // giro dopo
t('confermata: dal giorno 10, fuori dalla vecchia finestra di 3 giorni', () => assert.equal(T.wearable_metrics.filter(r => r.metric === 'workout').length, 1));
t('rilevate: 2 visibili, con orario, durata e battito', () => { assert.equal(vis().length, 2); const a = vis().find(x => x.start_at === iso(at(5, 9, 30))); assert.equal(a.min, 27); assert.equal(a.avg_hr, 74); assert.equal(a.type, 'altro'); assert.equal(a.extra.det, true); assert.equal(a.source, 'oura'); });
t('non doppia quella a mano, né la confermata, né quella ancora in corso', () => assert.ok(!det().some(a => [at(3, 19, 26), at(10, 13, 14), at(0, 22, 40), at(5, 14)].includes(Date.parse(a.start_at)))));
t('FC del giorno da tutte le pagine', () => { const d = iso(at(1, 12)).slice(0, 10); assert.equal(T.wearable_metrics.find(r => r.metric === 'hrMax' && r.day === d).value, 120); assert.ok(calls.some(c => c.searchParams.get('next_token'))); });
// il cliente nasconde una rilevata e scrive una nota sull'altra
const [A, B] = vis(); A.hidden = true; B.note = 'giro col cane'; const n = T.activities.length;
calls = []; await tick(); trigger();
t('secondo giro: niente doppioni, la nascosta resta nascosta, note intatte', () => { assert.equal(T.activities.length, n); assert.equal(A.hidden, true); assert.equal(B.note, 'giro col cane'); assert.equal(B.hidden, false); });
t('secondo giro: battiti solo degli ultimi giorni', () => assert.ok(calls.filter(c => c.pathname.endsWith('heartrate')).every(c => Date.parse(c.searchParams.get('start_datetime')) >= Date.now() - 4 * DAY)));
// conferma in ritardo nell'app Oura
WK.push(wk(Date.parse(B.start_at) - 2 * MIN, B.min + 3)); await tick(); trigger(); await tick();
t('confermata dopo: resta solo quella confermata, con la nota', () => { assert.equal(B.hidden, true); const c = T.activities.find(a => !a.extra.det && a.source === 'oura' && Math.abs(Date.parse(a.start_at) - Date.parse(B.start_at)) < 5 * MIN); assert.equal(c.note, 'giro col cane'); assert.equal(c.hidden, false); });
// pagina di battiti mancante: nessuna media sbagliata
T.wearable_metrics.length = 0; hrFail = true; await tick();
t('Oura si blocca a metà dei battiti: nessun valore parziale salvato', () => assert.ok(!T.wearable_metrics.some(r => /^hr/.test(r.metric))));
console.log(`\n${ok} controlli Oura superati`);
