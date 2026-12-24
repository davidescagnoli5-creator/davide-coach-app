// Edge Function "wearables" (verify_jwt: false): collegamento wearable lato server.
// POST { action: 'status' | 'oauth_start' | 'sync' | 'disconnect' | 'delete_data' } dal browser (token Supabase dell'utente verificato dentro la funzione)
// GET  ?provider=<provider>&code=&state=   ritorno dal consenso OAuth (state firmato HMAC con wear_key, nonce + scadenza 10 min)
//      (forma legacy /oauth/callback/<provider> accettata per i consensi già in volo)
//      -> scambia il codice, salva i token cifrati, importa i dati e rimanda il browser all'app (#dispositivi con wear=ok|error)
// POST { action: 'connect_pat' } resta solo lato server per eventuali connessioni PAT preesistenti: l'interfaccia non offre più l'incolla token.
// POST { action: 'tick' } con header x-wear-key da pg_cron ogni 15 minuti: sincronizza tutte le connessioni attive
// GET  ?verification_token=&challenge=  verifica webhook Oura; POST webhook Oura: sincronizza l'utente dell'evento
// Token cifrati AES-256-GCM in wearable_tokens (chiave wear_enc_key in push_cfg): mai restituiti al browser.
// Credenziali app OAuth: env <PROVIDER>_CLIENT_ID/_SECRET (secret della Edge Function), fallback push_cfg wear_<provider>_id / wear_<provider>_secret.
// Le metriche normalizzate vanno in wearable_metrics; il riassunto giornaliero aggiorna health_days (il coach lo legge).
// Provider "fitbit": dal 2026 la Fitbit Web API è spenta; i dati Fitbit/Pixel si leggono dalla Google Health API v4
// (health.googleapis.com/v4, OAuth Google con refresh token offline). Chiave provider resta 'fitbit' per compatibilità
// con connessioni, metriche e interfaccia esistenti.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { garminActId, garminSummary, garminDetail, fitDetail } from './garmin-detail.ts';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables';
const APP = 'https://app-salute-davide.vercel.app';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-wear-key', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const DAY = 864e5;
const page = (title: string, body: string, back = '') => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui;padding:32px;max-width:520px;margin:auto"><h2>${title}</h2><p>${body}</p>${back ? `<p><a href="${back}">Torna all'app</a></p><script>setTimeout(()=>location.href=${JSON.stringify(back)},1200)</script>` : ''}</body>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

/* OAUTH-START */
// Configurazione OAuth2 dei provider + costruzione URL di autorizzazione + state firmato HMAC.
// Flusso app-to-app: il tap "Collega" naviga (stessa scheda) all'URL di autorizzazione del provider;
// su mobile con l'app del provider installata, l'URL universale (Oura) apre il consenso dentro l'app,
// poi il provider rimanda il browser alla callback della funzione, che ritorna all'app collegata.
const PROVIDERS = {
  oura: { name: 'Oura Ring', auth: 'https://developer.ouraring.com/authorize', token: 'https://api.ouraring.com/oauth/token', scope: 'email personal daily heartrate workout tag session spo2' },
  fitbit: { name: 'Fitbit', auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', scope: 'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly https://www.googleapis.com/auth/googlehealth.sleep.readonly https://www.googleapis.com/auth/userinfo.profile', extra: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' } },
  withings: { name: 'Withings', auth: 'https://account.withings.com/oauth2_user/authorize2', token: 'https://wbsapi.withings.net/v2/oauth2', scope: 'user.info,user.metrics,user.activity' },
  polar: { name: 'Polar', auth: 'https://flow.polar.com/oauth2/authorization', token: 'https://polarremote.com/v2/oauth2/token', scope: 'accesslink.read_all', basic: true },
  garmin: { name: 'Garmin', auth: 'https://connect.garmin.com/oauth2Confirm', token: 'https://connectapi.garmin.com/di-oauth2-service/oauth/token', scope: '', pkce: true },
  whoop: { name: 'Whoop', auth: 'https://api.prod.whoop.com/oauth/oauth2/auth', token: 'https://api.prod.whoop.com/oauth/oauth2/token', scope: 'offline read:recovery read:cycles read:sleep read:workout read:body_measurement read:profile' },
};
const redirectUri = (fnBase, p) => fnBase + '?provider=' + p;
const redirectUriPath = (fnBase, p) => fnBase + '/oauth/callback/' + p;
function buildAuthorizeUrl(p, clientId, fnBase, state, more = {}) {
  const q = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: redirectUri(fnBase, p), scope: PROVIDERS[p].scope, state });
  if (!PROVIDERS[p].scope) q.delete('scope'); // Garmin: nessuno scope, i permessi si scelgono nella pagina di consenso
  Object.keys(more).forEach(k => q.set(k, more[k]));
  // parametri extra per provider (es. Google: access_type=offline + prompt=consent per ottenere il refresh token)
  const extra = PROVIDERS[p].extra || {}; Object.keys(extra).forEach(k => q.set(k, extra[k]));
  return PROVIDERS[p].auth + '?' + q;
}
const b64uEnc = s => btoa(unescape(encodeURIComponent(s))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
const b64uDec = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
async function hmacB64u(key, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
}
async function makeState(key, userId, p, role, now = Date.now()) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
  const payload = b64uEnc(JSON.stringify({ u: userId, p, n: nonce, r: role === 'pro' ? 'pro' : 'client', exp: now + 30 * 60000 }));
  return payload + '.' + await hmacB64u(key, payload);
}
async function verifyState(key, state, now = Date.now()) {
  const [payload, sig] = String(state || '').split('.');
  if (!payload || !sig || sig !== await hmacB64u(key, payload)) return null;
  let S; try { S = JSON.parse(b64uDec(payload)); } catch { return null; }
  if (!S.u || !PROVIDERS[S.p] || !S.n || S.exp < now) return null;
  return S;
}
// PKCE (Garmin): il code_verifier non si salva da nessuna parte, si ricava dal nonce dello state firmato
// (HMAC con wear_key, 43 caratteri base64url): stesso valore all'avvio e al ritorno dal consenso.
async function pkceVerifier(key, state) {
  let S; try { S = JSON.parse(b64uDec(String(state || '').split('.')[0])); } catch { return null; }
  return S && S.n ? hmacB64u(key, 'pkce|' + S.n) : null;
}
async function pkceChallenge(verifier) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return btoa(String.fromCharCode(...h)).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
}
/* OAUTH-END */

const P: Record<string, any> = PROVIDERS;

async function cfg() {
  const { data } = await db.from('push_cfg').select('k,v').like('k', 'wear%');
  const C: Record<string, string> = {}; (data || []).forEach((r: any) => C[r.k] = r.v);
  for (const p of Object.keys(P)) {
    C[p + '_id'] = Deno.env.get(p.toUpperCase() + '_CLIENT_ID') || Deno.env.get('WEAR_' + p.toUpperCase() + '_ID') || C['wear_' + p + '_id'] || '';
    C[p + '_secret'] = Deno.env.get(p.toUpperCase() + '_CLIENT_SECRET') || Deno.env.get('WEAR_' + p.toUpperCase() + '_SECRET') || C['wear_' + p + '_secret'] || '';
  }
  // Fitbit via Google Health API: accetta anche i secret GOOGLE_HEALTH_CLIENT_ID/_SECRET (stesso client Google)
  if (!C.fitbit_id) C.fitbit_id = Deno.env.get('GOOGLE_HEALTH_CLIENT_ID') || '';
  if (!C.fitbit_secret) C.fitbit_secret = Deno.env.get('GOOGLE_HEALTH_CLIENT_SECRET') || '';
  return C;
}
const configured = (C: any, p: string) => !!(C[p + '_id'] && C[p + '_secret']);

/* ---------- cifratura token ---------- */
async function encKey(C: any) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wear|' + (C.wear_enc_key || '')));
  return crypto.subtle.importKey('raw', h, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function enc(C: any, obj: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encKey(C), new TextEncoder().encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out);
}
async function dec(C: any, s: string) {
  try { const b = unb64(s); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await encKey(C), b.slice(12)); return JSON.parse(new TextDecoder().decode(pt)); }
  catch { return null; }
}
async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' } as any)[c]);
}
const b64u = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' } as any)[c]);
const unb64u = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

async function userOf(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!tok) return null;
  const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + tok } }, auth: { persistSession: false } });
  const { data } = await u.auth.getUser(tok); return data?.user || null;
}

/* ---------- connessioni e token ---------- */
async function saveConn(userId: string, p: string, authType: string, tokObj: any, C: any, externalId = '') {
  if (!externalId) { const { data: prev } = await db.from('wearable_connections').select('external_id').eq('user_id', userId).eq('provider', p).maybeSingle(); externalId = (prev && prev.external_id) || ''; }
  const { data: conn, error } = await db.from('wearable_connections').upsert(
    { user_id: userId, provider: p, auth_type: authType, status: 'connected', external_id: externalId || '', last_error: externalId ? '' : 'Collegato, ma Garmin non ha restituito il tuo ID: i dati automatici potrebbero non arrivare, riprova Collega tra poco.', updated_at: new Date().toISOString() },
    { onConflict: 'user_id,provider' }).select().single();
  if (error) throw new Error('salvataggio connessione: ' + error.message);
  const { error: e2 } = await db.from('wearable_tokens').upsert({ connection_id: conn.id, ciphertext: await enc(C, tokObj), updated_at: new Date().toISOString() }, { onConflict: 'connection_id' });
  if (e2) throw new Error('salvataggio token: ' + e2.message);
  return conn;
}
async function loadTok(conn: any, C: any) {
  const { data } = await db.from('wearable_tokens').select('ciphertext').eq('connection_id', conn.id).maybeSingle();
  return data ? dec(C, data.ciphertext) : null;
}
async function saveTok(conn: any, C: any, tokObj: any) {
  await db.from('wearable_tokens').upsert({ connection_id: conn.id, ciphertext: await enc(C, tokObj), updated_at: new Date().toISOString() }, { onConflict: 'connection_id' });
}

async function tokenReq(p: string, C: any, params: Record<string, string>) {
  if (p === 'withings') {
    const r = await fetch(P[p].token, { method: 'POST', body: new URLSearchParams({ action: 'requesttoken', client_id: C[p + '_id'], client_secret: C[p + '_secret'], ...params }) });
    const j = await r.json(); if (j.status !== 0) throw new Error('Withings token ' + j.status + ' ' + (j.error || ''));
    return j.body;
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'DavideCoach/1.0' };
  const body: Record<string, string> = { ...params };
  if (P[p].basic) { headers.Authorization = 'Basic ' + btoa(C[p + '_id'] + ':' + C[p + '_secret']); if (P[p].clientIdInBody) body.client_id = C[p + '_id']; }
  else { body.client_id = C[p + '_id']; body.client_secret = C[p + '_secret']; }
  const r = await fetch(P[p].token, { method: 'POST', headers, body: new URLSearchParams(body) });
  const t = await r.text(); if (!r.ok) throw new Error(P[p].name + ' token ' + r.status + ' ' + t.slice(0, 160));
  return JSON.parse(t);
}
async function accessToken(conn: any, C: any) {
  const t = await loadTok(conn, C); if (!t || !t.a) return null;
  if (conn.auth_type === 'pat' || conn.provider === 'polar') return t.a; // PAT e Polar non scadono
  if (t.e && Date.now() < t.e) return t.a;
  if (!t.r) return t.a;
  let nt: any;
  try { nt = await tokenReq(conn.provider, C, { grant_type: 'refresh_token', refresh_token: t.r }); }
  catch { const e: any = new Error('refresh token fallito: da ricollegare'); e.code = 401; throw e; }
  const o = { a: nt.access_token, r: nt.refresh_token || t.r, e: Date.now() + ((nt.expires_in || 3600) - 120) * 1000 };
  await saveTok(conn, C, o); return o.a;
}
async function getJ(url: string, tok: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: 'Bearer ' + tok, 'User-Agent': 'DavideCoach/1.0', ...(init.headers || {}) } });
  if (r.status === 401) { const e: any = new Error('unauthorized'); e.code = 401; throw e; }
  if (!r.ok) throw new Error(url.split('?')[0].split('/').slice(-1)[0] + ' ' + r.status);
  return r.json();
}

/* MAPPERS-START */
// Mapper puri: payload grezzi delle API -> righe wearable_metrics + riassunto giornaliero (chiavi del modello giorno dell'app).
// Nessun dato inventato: un campo assente nel payload non produce nessuna riga.
const dstr = d => (d instanceof Date ? d : new Date(d)).toISOString().slice(0, 10);
const noon = day => day + 'T12:00:00.000Z';
const hm = iso => { if (!iso) return null; const m = String(iso).match(/T(\d{2}):(\d{2})/); return m ? m[1] + ':' + m[2] : null; };
const hmin = iso => { const t = hm(iso); return t ? (+t.slice(0, 2)) * 60 + (+t.slice(3, 5)) : null; };
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
function mkRows() { const rows = [], days = {}; const D = day => (days[day] = days[day] || { day });
  const put = (day, metric, value, unit, ts, raw) => { if (value == null || value === '' || (typeof value === 'number' && !isFinite(value))) return; rows.push({ metric, value: typeof value === 'number' ? value : null, unit: unit || '', ts: ts || noon(day), day, raw: raw || null }); if (metric !== 'workout') D(day)[metric] = value; };
  return { rows, days, D, put }; }

function mapOura(x) { const { rows, days, D, put } = mkRows();
  (x.daily_sleep || []).forEach(s => put(s.day, 'sleepScore', s.score, ''));
  (x.daily_readiness || []).forEach(s => { put(s.day, 'readiness', s.score, ''); if (s.temperature_deviation != null) put(s.day, 'skinTemp', r1(s.temperature_deviation * 100) / 100, '°C'); if (s.temperature_trend_deviation != null) put(s.day, 'tempTrend', r1(s.temperature_trend_deviation * 100) / 100, '°C'); });
  (x.daily_activity || []).forEach(s => { put(s.day, 'steps', s.steps, ''); put(s.day, 'activeKcal', s.active_calories, 'kcal'); put(s.day, 'totalKcal', s.total_calories, 'kcal'); if (s.equivalent_walking_distance != null) put(s.day, 'distKm', r1(s.equivalent_walking_distance / 1000), 'km'); const am = ((s.high_activity_time || 0) + (s.medium_activity_time || 0)); if (am) put(s.day, 'activeMin', Math.round(am / 60), 'min'); if (s.sedentary_time != null) put(s.day, 'sedentaryMin', Math.round(s.sedentary_time / 60), 'min'); });
  (x.daily_spo2 || []).forEach(s => { const a = s.spo2_percentage && s.spo2_percentage.average; if (a != null) put(s.day, 'spo2', r1(a), '%'); });
  (x.daily_stress || []).forEach(s => { if (s.stress_high != null) put(s.day, 'stressMin', Math.round(s.stress_high / 60), 'min'); if (s.recovery_high != null) put(s.day, 'recoveryMin', Math.round(s.recovery_high / 60), 'min'); });
  (x.sleep || []).filter(s => s.type === 'long_sleep' || !s.type).forEach(s => { const day = s.day, ts = s.bedtime_end || noon(day), o = D(day);
    if (s.total_sleep_duration != null) put(day, 'sleepMin', Math.round(s.total_sleep_duration / 60), 'min', ts);
    if (s.time_in_bed != null) put(day, 'inBedMin', Math.round(s.time_in_bed / 60), 'min', ts);
    if (s.efficiency != null) put(day, 'sleepEff', s.efficiency, '%', ts);
    if (s.latency != null) put(day, 'latencyMin', Math.round(s.latency / 60), 'min', ts);
    if (s.rem_sleep_duration != null) put(day, 'remMin', Math.round(s.rem_sleep_duration / 60), 'min', ts);
    if (s.deep_sleep_duration != null) put(day, 'deepMin', Math.round(s.deep_sleep_duration / 60), 'min', ts);
    if (s.light_sleep_duration != null) put(day, 'lightMin', Math.round(s.light_sleep_duration / 60), 'min', ts);
    if (s.awake_time != null) put(day, 'awakeMin', Math.round(s.awake_time / 60), 'min', ts);
    if (s.average_hrv != null) put(day, 'hrv', Math.round(s.average_hrv), 'ms', ts);
    if (s.lowest_heart_rate != null) { put(day, 'rhr', s.lowest_heart_rate, 'bpm', ts); put(day, 'sleepHrLow', s.lowest_heart_rate, 'bpm', ts); }
    if (s.average_heart_rate != null) put(day, 'sleepHrAvg', Math.round(s.average_heart_rate), 'bpm', ts);
    if (s.average_breath != null) put(day, 'resp', r1(s.average_breath), 'atti/min', ts);
    const ph = s.sleep_phase_30_sec || s.sleep_phase_5_min; if (ph) put(day, 'hyp5', String(ph).length, '', ts, { p: String(ph), step: s.sleep_phase_30_sec ? 0.5 : 5, t0: s.bedtime_start || null });
    o.bedStart = hm(s.bedtime_start); o.bedEnd = hm(s.bedtime_end); if (hmin(s.bedtime_start) != null) put(day, 'bedStartMin', hmin(s.bedtime_start), 'min', ts); if (hmin(s.bedtime_end) != null) put(day, 'bedEndMin', hmin(s.bedtime_end), 'min', ts); });
  const hrByDay = {}; (x.heartrate || []).forEach(h => { if (h.bpm == null || !h.timestamp) return; const day = dstr(h.timestamp); (hrByDay[day] = hrByDay[day] || []).push(h.bpm); });
  Object.keys(hrByDay).forEach(day => { const v = hrByDay[day]; put(day, 'hrAvg', Math.round(v.reduce((a, b) => a + b, 0) / v.length), 'bpm'); put(day, 'hrMin', Math.min(...v), 'bpm'); put(day, 'hrMax', Math.max(...v), 'bpm'); });
  (x.workout || []).forEach(w => { if (!w.start_datetime) return; const day = dstr(w.start_datetime); const min = w.end_datetime ? Math.round((new Date(w.end_datetime) - new Date(w.start_datetime)) / 60000) : null;
    put(day, 'workout', min, 'min', w.start_datetime, { activity: w.activity || '', kcal: w.calories != null ? Math.round(w.calories) : null, intensity: w.intensity || '', end: w.end_datetime || null }); });
  return { rows, days }; }

// Oura consegna in "workout" solo le attività CONFERMATE dalla persona nella sua app. Quelle rilevate dall'anello e mai confermate
// restano però nei battiti, con source "workout": le ricostruisco da lì (orario, durata, battito; il tipo non si sa).
// Scarto i tratti sotto i 15 minuti, quello tagliato dall'inizio della finestra e quello che potrebbe essere ancora in corso.
function ouraDetected(hr, from) { const all = (hr || []).filter(h => h.timestamp && h.bpm != null).map(h => ({ t: Date.parse(h.timestamp), b: h.bpm, w: h.source === 'workout' })).sort((a, b) => a.t - b.t);
  const GAP = 10 * 60000, last = all.length ? all[all.length - 1].t : 0, segs = [];
  all.filter(h => h.w).forEach(h => { const l = segs[segs.length - 1]; if (l && h.t - l.e < GAP) { l.e = h.t; l.n++; l.sum += h.b; l.max = Math.max(l.max, h.b); } else segs.push({ s: h.t, e: h.t, n: 1, sum: h.b, max: h.b }); });
  return segs.filter(g => g.e - g.s >= 15 * 60000 && g.s - from >= GAP && last - g.e >= GAP).map(g => ({ s: g.s, e: g.e, hr: Math.round(g.sum / g.n), max: g.max })); }
// stessa attività: si sovrappongono per almeno metà della più corta
const sameSpan = (a, b) => { const o = Math.min(a.e, b.e) - Math.max(a.s, b.s); return o > 0 && o >= Math.min(a.e - a.s, b.e - b.s) / 2; };

// Mapper Google Health API v4 (provider 'fitbit'): payload dataPoints/dailyRollUp -> modello giorno dell'app.
// Giorni e orari letto/sveglia usano il tempo civile (fuso dell'utente) restituito dall'API, non l'UTC.
const gday = dt => !dt ? null : `${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`;
const gcivil = c => { if (!c || !c.date) return null; const t = c.time || {}; const hh = t.hours || 0, mm = t.minutes || 0; return { day: gday(c.date), hm: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), min: hh * 60 + mm }; };
const gnum = v => v == null || v === '' ? null : +v;
const r2 = v => v == null ? null : Math.round(v * 100) / 100;

function mapGoogleHealth(x) { const { rows, days, D, put } = mkRows();
  // totali giornalieri da dailyRollUp (finestre civili di 1 giorno, già riconciliati tra sorgenti)
  (x.roll || []).forEach(r => { const day = r.day; if (!day) return;
    if (r.steps != null) put(day, 'steps', Math.round(r.steps), '');
    if (r.distMm != null) put(day, 'distKm', r1(r.distMm / 1e6), 'km');
    if (r.totalKcal != null) put(day, 'totalKcal', Math.round(r.totalKcal), 'kcal');
    if (r.activeKcal != null) put(day, 'activeKcal', Math.round(r.activeKcal), 'kcal');
    if (r.activeMin != null) put(day, 'activeMin', Math.round(r.activeMin), 'min');
    if (r.hrAvg != null) put(day, 'hrAvg', Math.round(r.hrAvg), 'bpm');
    if (r.hrMin != null) put(day, 'hrMin', Math.round(r.hrMin), 'bpm');
    if (r.hrMax != null) put(day, 'hrMax', Math.round(r.hrMax), 'bpm');
    if (r.sedentarySec != null) put(day, 'sedentaryMin', Math.round(r.sedentarySec / 60), 'min'); });
  // sonno principale: riepilogo + fasi; efficienza = minuti asleep / minuti nel periodo di sonno (come Oura)
  (x.sleep || []).filter(s => { const md = s.metadata || {}; return !md.nap && md.mainSleep !== false; }).forEach(s => {
    const iv = s.interval || {}, ce = gcivil(iv.civilEndTime), cs = gcivil(iv.civilStartTime);
    const day = (ce && ce.day) || dstr(iv.endTime || new Date()), ts = iv.endTime || noon(day), o = D(day), sm = s.summary || {};
    const asleep = gnum(sm.minutesAsleep), inBed = gnum(sm.minutesInSleepPeriod);
    if (asleep != null) put(day, 'sleepMin', asleep, 'min', ts);
    if (inBed != null) put(day, 'inBedMin', inBed, 'min', ts);
    if (asleep != null && inBed) put(day, 'sleepEff', Math.round(asleep / inBed * 100), '%', ts);
    if (gnum(sm.minutesToFallAsleep) != null) put(day, 'latencyMin', gnum(sm.minutesToFallAsleep), 'min', ts);
    let awake = gnum(sm.minutesAwake);
    (sm.stagesSummary || []).forEach(st => { const m = gnum(st.minutes); if (m == null) return;
      if (st.type === 'LIGHT') put(day, 'lightMin', m, 'min', ts);
      else if (st.type === 'DEEP') put(day, 'deepMin', m, 'min', ts);
      else if (st.type === 'REM') put(day, 'remMin', m, 'min', ts);
      else if (st.type === 'AWAKE' && awake == null) awake = m; });
    if (awake != null) put(day, 'awakeMin', awake, 'min', ts);
    if (cs) { o.bedStart = cs.hm; put(day, 'bedStartMin', cs.min, 'min', ts); }
    if (ce) { o.bedEnd = ce.hm; put(day, 'bedEndMin', ce.min, 'min', ts); }
    // ipnogramma a passi di 5 minuti dai segmenti di fase (stessa codifica dell'ipnogramma Oura: 1 profondo, 2 leggero, 3 REM, 4 veglia)
    const stages = (s.stages || []).filter(sg => sg.startTime && sg.endTime);
    if (stages.length && iv.startTime && iv.endTime) { const t0 = Date.parse(iv.startTime), t1 = Date.parse(iv.endTime), DG = { DEEP: '1', LIGHT: '2', REM: '3', AWAKE: '4', ASLEEP: '2', RESTLESS: '4' }; let p = '';
      for (let t = t0 + 150000; t < t1 && p.length < 400; t += 300000) { const sg = stages.find(q => t >= Date.parse(q.startTime) && t < Date.parse(q.endTime)); p += (sg && DG[sg.type]) || '2'; }
      if (p) put(day, 'hyp5', p.length, '', ts, { p, step: 5, t0: iv.startTime }); } });
  // riassunti giornalieri (un valore per giorno, data nel fuso dell'utente)
  (x.rhr || []).forEach(s => { const day = gday(s.date), v = gnum(s.beatsPerMinute); if (day && v != null) put(day, 'rhr', Math.round(v), 'bpm'); });
  (x.hrv || []).forEach(s => { const day = gday(s.date); const v = s.averageHeartRateVariabilityMilliseconds != null ? s.averageHeartRateVariabilityMilliseconds : s.deepSleepRootMeanSquareOfSuccessiveDifferencesMilliseconds; if (day && v != null) put(day, 'hrv', Math.round(v), 'ms'); });
  (x.spo2 || []).forEach(s => { const day = gday(s.date); if (day && s.averagePercentage != null) put(day, 'spo2', r1(s.averagePercentage), '%'); });
  (x.resp || []).forEach(s => { const day = gday(s.date); if (day && s.breathsPerMinute != null) put(day, 'resp', r1(s.breathsPerMinute), 'atti/min'); });
  // temperatura cutanea notturna: scostamento dalla baseline 30 giorni (stessa semantica di skinTemp Oura)
  (x.temp || []).forEach(s => { const day = gday(s.date); if (day && s.nightlyTemperatureCelsius != null && s.baselineTemperatureCelsius != null) put(day, 'skinTemp', r2(s.nightlyTemperatureCelsius - s.baselineTemperatureCelsius), '°C'); });
  // allenamenti
  (x.exercise || []).forEach(w => { const iv = w.interval || {}; if (!iv.startTime) return; const cs = gcivil(iv.civilStartTime), day = (cs && cs.day) || dstr(iv.startTime), ms = w.metricsSummary || {};
    const min = w.activeDuration ? Math.round(parseFloat(w.activeDuration) / 60) : (iv.endTime ? Math.round((Date.parse(iv.endTime) - Date.parse(iv.startTime)) / 60000) : null);
    put(day, 'workout', min, 'min', iv.startTime, { activity: w.displayName || w.exerciseType || '', kcal: ms.caloriesKcal != null ? Math.round(ms.caloriesKcal) : null, end: iv.endTime || null, distKm: ms.distanceMillimeters != null ? r1(ms.distanceMillimeters / 1e6) : null, avgHr: gnum(ms.averageHeartRateBeatsPerMinute), steps: gnum(ms.steps) }); });
  // misure corporee (in ordine cronologico: l'ultima del giorno vince nel riassunto)
  const byTime = (a, b) => String((a.sampleTime || {}).physicalTime || '').localeCompare(String((b.sampleTime || {}).physicalTime || ''));
  (x.weight || []).slice().sort(byTime).forEach(s => { const st = s.sampleTime || {}, c = gcivil(st.civilTime), day = (c && c.day) || (st.physicalTime ? dstr(st.physicalTime) : null); if (day && s.weightGrams != null) put(day, 'weight', r1(s.weightGrams / 1000), 'kg', st.physicalTime || noon(day)); });
  (x.bodyFat || []).slice().sort(byTime).forEach(s => { const st = s.sampleTime || {}, c = gcivil(st.civilTime), day = (c && c.day) || (st.physicalTime ? dstr(st.physicalTime) : null); if (day && s.percentage != null) put(day, 'fat', r1(s.percentage), '%', st.physicalTime || noon(day)); });
  (x.height || []).slice().sort(byTime).forEach(s => { const st = s.sampleTime || {}, c = gcivil(st.civilTime), day = (c && c.day) || (st.physicalTime ? dstr(st.physicalTime) : null), v = gnum(s.heightMillimeters); if (day && v != null) put(day, 'height', r1(v / 10), 'cm', st.physicalTime || noon(day)); });
  return { rows, days }; }
function mapWithings(x) { const { rows, days, D, put } = mkRows();
  const M = { 1: ['weight', 'kg'], 6: ['fat', '%'], 76: ['muscle', 'kg'], 77: ['water', 'kg'], 88: ['bone', 'kg'], 170: ['visceral', ''], 5: ['lean', 'kg'], 10: ['bpSys', 'mmHg'], 9: ['bpDia', 'mmHg'], 11: ['rhr', 'bpm'], 54: ['spo2', '%'], 71: ['bodyTemp', '°C'], 73: ['skinTemp', '°C'] };
  (x.measuregrps || []).slice().sort((a, b) => a.date - b.date).forEach(g => { const ts = new Date(g.date * 1000).toISOString(), day = dstr(ts);
    (g.measures || []).forEach(m => { const k = M[m.type]; if (k) put(day, k[0], r1(m.value * Math.pow(10, m.unit)), k[1], ts); }); });
  (x.activity || []).forEach(a => { const day = a.date; put(day, 'steps', a.steps, ''); if (a.calories != null) put(day, 'totalKcal', Math.round(a.calories), 'kcal'); if (a.distance != null) put(day, 'distKm', r1(a.distance / 1000), 'km'); const am = (a.intense || 0) + (a.moderate || 0); if (am) put(day, 'activeMin', Math.round(am / 60), 'min'); });
  (x.sleepSummary || []).forEach(s => { const day = s.date, d = s.data || {}, ts = s.enddate ? new Date(s.enddate * 1000).toISOString() : noon(day), o = D(day);
    if (d.totalsleep != null) put(day, 'sleepMin', Math.round(d.totalsleep / 60), 'min', ts);
    if (d.lightsleep != null) put(day, 'lightMin', Math.round(d.lightsleep / 60), 'min', ts);
    if (d.deepsleep != null) put(day, 'deepMin', Math.round(d.deepsleep / 60), 'min', ts);
    if (d.remsleep != null) put(day, 'remMin', Math.round(d.remsleep / 60), 'min', ts);
    if (d.wakeupduration != null) put(day, 'awakeMin', Math.round(d.wakeupduration / 60), 'min', ts);
    if (d.hr_min != null) { put(day, 'sleepHrLow', d.hr_min, 'bpm', ts); put(day, 'rhr', d.hr_min, 'bpm', ts); }
    if (d.hr_average != null) put(day, 'sleepHrAvg', d.hr_average, 'bpm', ts);
    if (d.rr_average != null) put(day, 'resp', r1(d.rr_average), 'atti/min', ts);
    if (d.sleep_score != null) put(day, 'sleepScore', d.sleep_score, '', ts);
    if (s.startdate) { o.bedStart = hm(new Date(s.startdate * 1000).toISOString()); put(day, 'bedStartMin', hmin(new Date(s.startdate * 1000).toISOString()), 'min', ts); } if (s.enddate) { o.bedEnd = hm(new Date(s.enddate * 1000).toISOString()); put(day, 'bedEndMin', hmin(new Date(s.enddate * 1000).toISOString()), 'min', ts); } });
  return { rows, days }; }

function mapPolar(x) { const { rows, days, D, put } = mkRows();
  const sec = v => { if (v == null) return null; if (typeof v === 'number') return Math.round(v / 60); const m = String(v).match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/); return m ? Math.round((+(m[1] || 0)) * 60 + (+(m[2] || 0)) + (+(m[3] || 0)) / 60) : null; };
  (x.sleep || []).forEach(s => { const day = s.date, ts = s.sleep_end_time || noon(day), o = D(day);
    const tot = sec(s.light_sleep) != null || sec(s.deep_sleep) != null || sec(s.rem_sleep) != null ? (sec(s.light_sleep) || 0) + (sec(s.deep_sleep) || 0) + (sec(s.rem_sleep) || 0) : null;
    if (tot) put(day, 'sleepMin', tot, 'min', ts);
    if (sec(s.light_sleep) != null) put(day, 'lightMin', sec(s.light_sleep), 'min', ts);
    if (sec(s.deep_sleep) != null) put(day, 'deepMin', sec(s.deep_sleep), 'min', ts);
    if (sec(s.rem_sleep) != null) put(day, 'remMin', sec(s.rem_sleep), 'min', ts);
    if (s.sleep_score != null) put(day, 'sleepScore', s.sleep_score, '', ts);
    o.bedStart = hm(s.sleep_start_time); o.bedEnd = hm(s.sleep_end_time); if (hmin(s.sleep_start_time) != null) put(day, 'bedStartMin', hmin(s.sleep_start_time), 'min', ts); if (hmin(s.sleep_end_time) != null) put(day, 'bedEndMin', hmin(s.sleep_end_time), 'min', ts); });
  (x.recharge || []).forEach(s => { const day = s.date; if (s.hrv_avg != null) put(day, 'hrv', Math.round(s.hrv_avg), 'ms'); if (s.breathing_rate_avg != null) put(day, 'resp', r1(s.breathing_rate_avg), 'atti/min'); if (s.ans_charge != null) put(day, 'ansCharge', r1(s.ans_charge), ''); });
  (x.physical || []).forEach(s => { const day = s.date || dstr(new Date()); if (s.weight != null) put(day, 'weight', r1(s.weight), 'kg'); if (s.height != null) put(day, 'height', Math.round(s.height * 100) / 100, 'cm'); });
  (x.exercises || []).forEach(w => { if (!w.start_time) return; const day = dstr(w.start_time); put(day, 'workout', sec(w.duration), 'min', w.start_time, { activity: w.sport || '', kcal: w.calories != null ? Math.round(w.calories) : null, end: null }); });
  return { rows, days }; }

function mapWhoop(x) { const { rows, days, D, put } = mkRows();
  (x.recovery || []).forEach(r => { const s = r.score || {}, day = dstr(r.created_at || r.updated_at || new Date());
    if (s.recovery_score != null) put(day, 'recovery', s.recovery_score, '%');
    if (s.hrv_rmssd_milli != null) put(day, 'hrv', Math.round(s.hrv_rmssd_milli), 'ms');
    if (s.resting_heart_rate != null) put(day, 'rhr', s.resting_heart_rate, 'bpm');
    if (s.spo2_percentage != null) put(day, 'spo2', r1(s.spo2_percentage), '%');
    if (s.skin_temp_celsius != null) put(day, 'bodyTemp', r1(s.skin_temp_celsius), '°C'); });
  (x.sleep || []).filter(s => !s.nap).forEach(s => { const sc = s.score || {}, st = sc.stage_summary || {}, day = dstr(s.end), ts = s.end, o = D(day);
    const ms = (st.total_light_sleep_time_milli || 0) + (st.total_slow_wave_sleep_time_milli || 0) + (st.total_rem_sleep_time_milli || 0);
    if (ms) put(day, 'sleepMin', Math.round(ms / 60000), 'min', ts);
    if (st.total_light_sleep_time_milli != null) put(day, 'lightMin', Math.round(st.total_light_sleep_time_milli / 60000), 'min', ts);
    if (st.total_slow_wave_sleep_time_milli != null) put(day, 'deepMin', Math.round(st.total_slow_wave_sleep_time_milli / 60000), 'min', ts);
    if (st.total_rem_sleep_time_milli != null) put(day, 'remMin', Math.round(st.total_rem_sleep_time_milli / 60000), 'min', ts);
    if (st.total_awake_time_milli != null) put(day, 'awakeMin', Math.round(st.total_awake_time_milli / 60000), 'min', ts);
    if (sc.sleep_efficiency_percentage != null) put(day, 'sleepEff', Math.round(sc.sleep_efficiency_percentage), '%', ts);
    if (sc.sleep_performance_percentage != null) put(day, 'sleepScore', Math.round(sc.sleep_performance_percentage), '', ts);
    if (sc.respiratory_rate != null) put(day, 'resp', r1(sc.respiratory_rate), 'atti/min', ts);
    o.bedStart = hm(s.start); o.bedEnd = hm(s.end); if (hmin(s.start) != null) put(day, 'bedStartMin', hmin(s.start), 'min', ts); if (hmin(s.end) != null) put(day, 'bedEndMin', hmin(s.end), 'min', ts); });
  (x.cycles || []).forEach(c => { const s = c.score || {}, day = dstr(c.start); if (s.strain != null) put(day, 'strain', r1(s.strain), ''); if (s.kilojoule != null) put(day, 'totalKcal', Math.round(s.kilojoule / 4.184), 'kcal'); if (s.average_heart_rate != null) put(day, 'hrAvg', s.average_heart_rate, 'bpm'); if (s.max_heart_rate != null) put(day, 'hrMax', s.max_heart_rate, 'bpm'); });
  (x.workouts || []).forEach(w => { if (!w.start) return; const day = dstr(w.start), s = w.score || {}; put(day, 'workout', w.end ? Math.round((new Date(w.end) - new Date(w.start)) / 60000) : null, 'min', w.start, { activity: w.sport_name || '', kcal: s.kilojoule != null ? Math.round(s.kilojoule / 4.184) : null, end: w.end || null }); });
  return { rows, days }; }

// riassunto giornaliero finale: aggiunge conteggi allenamenti e stringa leggibile
// Garmin Health API (push/ping): dailies, sleeps, hrv, activities, bodyComps, pulseox, userMetrics.
// Giorno = calendarDate di Garmin (data locale dell'utente); orari locali = secondi UTC + offset del fuso.
const gLocal = (sec, off) => new Date((sec + (off || 0)) * 1000).toISOString();
const gHm = (sec, off) => sec == null ? null : gLocal(sec, off).slice(11, 16);
const GACT = { RUNNING: 'Corsa', TREADMILL_RUNNING: 'Corsa su tapis roulant', TRAIL_RUNNING: 'Trail', WALKING: 'Camminata', HIKING: 'Escursione', CYCLING: 'Bici', INDOOR_CYCLING: 'Bici indoor', MOUNTAIN_BIKING: 'Mountain bike', LAP_SWIMMING: 'Nuoto in piscina', OPEN_WATER_SWIMMING: 'Nuoto in acque libere', STRENGTH_TRAINING: 'Pesi', CARDIO: 'Cardio', YOGA: 'Yoga', PILATES: 'Pilates', HIIT: 'HIIT', ELLIPTICAL: 'Ellittica', INDOOR_ROWING: 'Vogatore', ROWING: 'Canottaggio', JUMP_ROPE: 'Corda', TENNIS: 'Tennis', PADEL: 'Padel', SOCCER: 'Calcio' };
function mapGarmin(x) { const { rows, days, D, put } = mkRows();
  (x.dailies || []).forEach(s => { const day = s.calendarDate; if (!day) return;
    put(day, 'steps', s.steps, ''); if (s.distanceInMeters != null) put(day, 'distKm', r1(s.distanceInMeters / 1000), 'km');
    put(day, 'activeKcal', s.activeKilocalories, 'kcal'); if (s.activeKilocalories != null && s.bmrKilocalories != null) put(day, 'totalKcal', s.activeKilocalories + s.bmrKilocalories, 'kcal');
    put(day, 'rhr', s.restingHeartRateInBeatsPerMinute, 'bpm'); put(day, 'hrAvg', s.averageHeartRateInBeatsPerMinute, 'bpm');
    put(day, 'hrMin', s.minHeartRateInBeatsPerMinute, 'bpm'); put(day, 'hrMax', s.maxHeartRateInBeatsPerMinute, 'bpm');
    put(day, 'floors', s.floorsClimbed, '');
    const am = (s.moderateIntensityDurationInSeconds || 0) + (s.vigorousIntensityDurationInSeconds || 0); if (s.moderateIntensityDurationInSeconds != null || s.vigorousIntensityDurationInSeconds != null) put(day, 'activeMin', Math.round(am / 60), 'min');
    if (s.averageStressLevel != null && s.averageStressLevel >= 0) put(day, 'stressAvg', s.averageStressLevel, '');
    put(day, 'bodyBatteryMax', s.bodyBatteryHighestValue, ''); put(day, 'bodyBatteryMin', s.bodyBatteryLowestValue, '');
    if (s.hydrationInMilliliters) put(day, 'hydrL', r1(s.hydrationInMilliliters / 100) / 10, 'L'); });
  (x.sleeps || []).forEach(s => { const day = s.calendarDate; if (!day) return; const o = D(day), off = s.startTimeOffsetInSeconds || 0;
    const deep = s.deepSleepDurationInSeconds, light = s.lightSleepDurationInSeconds, rem = s.remSleepInSeconds, awake = s.awakeDurationInSeconds;
    const tot = (deep || 0) + (light || 0) + (rem || 0); if (tot) put(day, 'sleepMin', Math.round(tot / 60), 'min'); else if (s.durationInSeconds) put(day, 'sleepMin', Math.round(s.durationInSeconds / 60), 'min');
    if (deep != null) put(day, 'deepMin', Math.round(deep / 60), 'min'); if (light != null) put(day, 'lightMin', Math.round(light / 60), 'min');
    if (rem != null) put(day, 'remMin', Math.round(rem / 60), 'min'); if (awake != null) put(day, 'awakeMin', Math.round(awake / 60), 'min');
    if (s.startTimeInSeconds != null && s.durationInSeconds != null) { const endS = s.startTimeInSeconds + s.durationInSeconds + (awake || 0);
      put(day, 'inBedMin', Math.round((s.durationInSeconds + (awake || 0)) / 60), 'min');
      o.bedStart = gHm(s.startTimeInSeconds, off); o.bedEnd = gHm(endS, off);
      put(day, 'bedStartMin', +o.bedStart.slice(0, 2) * 60 + +o.bedStart.slice(3), 'min'); put(day, 'bedEndMin', +o.bedEnd.slice(0, 2) * 60 + +o.bedEnd.slice(3), 'min');
      const L = s.sleepLevelsMap || {}, codes = { deep: '1', light: '2', rem: '3', awake: '4' }, n = Math.ceil((endS - s.startTimeInSeconds) / 300);
      if (n > 0 && n < 400 && Object.keys(codes).some(k => (L[k] || []).length)) { const a = Array(n).fill('2');
        Object.keys(codes).forEach(k => (L[k] || []).forEach(seg => { for (let t = seg.startTimeInSeconds; t < seg.endTimeInSeconds; t += 300) { const i = Math.floor((t - s.startTimeInSeconds) / 300); if (i >= 0 && i < n) a[i] = codes[k]; } }));
        put(day, 'hyp5', n, '', undefined, { p: a.join(''), step: 5, t0: gLocal(s.startTimeInSeconds, off).slice(0, 19) }); } }
    const sc = s.overallSleepScore && typeof s.overallSleepScore === 'object' ? s.overallSleepScore.value : s.overallSleepScore; put(day, 'sleepScore', sc, '');
    put(day, 'sleepHrAvg', s.averageHeartRate, 'bpm'); put(day, 'sleepHrLow', s.lowestHeartRate, 'bpm');
    if (s.respirationAvg != null) put(day, 'resp', r1(s.respirationAvg), 'atti/min'); if (s.avgOxygenSaturation != null) put(day, 'spo2', r1(s.avgOxygenSaturation), '%');
    if (s.sleepHRV != null) put(day, 'hrv', Math.round(s.sleepHRV), 'ms'); });
  (x.hrv || []).forEach(s => { if (s.calendarDate && s.lastNightAvg != null) put(s.calendarDate, 'hrv', Math.round(s.lastNightAvg), 'ms'); });
  (x.pulseox || x.pulseOx || []).forEach(s => { const v = Object.values(s.timeOffsetSpo2Values || {}).filter(n => typeof n === 'number'); if (s.calendarDate && v.length) put(s.calendarDate, 'spo2', r1(v.reduce((a, b) => a + b, 0) / v.length), '%'); });
  (x.userMetrics || []).forEach(s => { if (s.calendarDate && s.vo2Max != null) put(s.calendarDate, 'vo2max', r1(s.vo2Max), ''); });
  (x.bodyComps || []).forEach(s => { if (s.measurementTimeInSeconds == null) return; const ts = new Date(s.measurementTimeInSeconds * 1000).toISOString(), day = gLocal(s.measurementTimeInSeconds, s.measurementTimeOffsetInSeconds).slice(0, 10);
    const w = s.weightInGrams != null ? r1(s.weightInGrams / 1000) : null; put(day, 'weight', w, 'kg', ts); put(day, 'fat', s.bodyFatInPercent != null ? r1(s.bodyFatInPercent) : null, '%', ts);
    if (s.muscleMassInGrams != null) put(day, 'muscle', r1(s.muscleMassInGrams / 1000), 'kg', ts); if (s.boneMassInGrams != null) put(day, 'bone', r1(s.boneMassInGrams / 1000), 'kg', ts);
    if (s.bodyWaterInPercent != null && w) put(day, 'water', r1(w * s.bodyWaterInPercent / 100), 'kg', ts); if (s.bodyMassIndex != null) put(day, 'bmi', r1(s.bodyMassIndex), '', ts);
    if (s.basalMetabolicRateInKilocalories != null) put(day, 'bmr', s.basalMetabolicRateInKilocalories, 'kcal', ts); if (s.visceralFatMass != null) put(day, 'visceral', s.visceralFatMass, '', ts); });
  (x.activities || []).forEach(a => { if (a.startTimeInSeconds == null) return; const day = gLocal(a.startTimeInSeconds, a.startTimeOffsetInSeconds).slice(0, 10), ts = new Date(a.startTimeInSeconds * 1000).toISOString();
    const min = a.durationInSeconds != null ? Math.round(a.durationInSeconds / 60) : null, t = String(a.activityType || '').toUpperCase();
    put(day, 'workout', min, 'min', ts, { activity: GACT[t] || a.activityName || (t ? t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' ') : 'Allenamento'), kcal: a.activeKilocalories != null ? Math.round(a.activeKilocalories) : null, distKm: a.distanceInMeters != null ? r1(a.distanceInMeters / 1000) : null, hrAvg: a.averageHeartRateInBeatsPerMinute || null, avgHr: a.averageHeartRateInBeatsPerMinute || null, maxHr: a.maxHeartRateInBeatsPerMinute || null, elev: a.totalElevationGainInMeters != null ? Math.round(a.totalElevationGainInMeters) : null, steps: a.steps || null, end: a.durationInSeconds != null ? new Date((a.startTimeInSeconds + a.durationInSeconds) * 1000).toISOString() : null, id: String(a.summaryId || a.activityId || '') }); });
  return { rows, days }; }

function finishDays(days, rows) { const wk = {}; rows.filter(r => r.metric === 'workout').forEach(r => (wk[r.day] = wk[r.day] || []).push(r));
  Object.keys(wk).forEach(day => { const o = days[day] || (days[day] = { day }); const list = wk[day];
    o.exMin = list.reduce((a, r) => a + (r.value || 0), 0) || null; o.exKcal = list.reduce((a, r) => a + ((r.raw && r.raw.kcal) || 0), 0) || null;
    o.workouts = list.map(r => ((r.raw && r.raw.activity) || 'Allenamento') + (r.value ? ' ' + r.value + ' min' : '') + (r.raw && r.raw.kcal ? ' · ' + r.raw.kcal + ' kcal' : '')).join('; ');
    if (o.exMin == null) delete o.exMin; if (o.exKcal == null) delete o.exKcal; });
  return days; }
/* MAPPERS-END */

/* ---------- lettura dati dai provider ---------- */
async function pullOura(tok: string, start: Date, end: Date, conn: any) {
  const B = 'https://api.ouraring.com/v2/usercollection/';
  const q = `?start_date=${dstr(start)}&end_date=${dstr(new Date(end.getTime() + DAY))}`;
  const col = async (e: string, extra = '') => { try { const j = await getJ(B + e + q + extra, tok); return j.data || []; } catch (err: any) { if (err.code) throw err; return []; } };
  // attività confermate: guardo sempre 30 giorni indietro, perché si possono confermare nell'app Oura anche giorni dopo
  const wFrom = new Date(Math.min(start.getTime(), end.getTime() - 30 * DAY));
  const [daily_sleep, daily_readiness, daily_activity, daily_spo2, daily_stress, sleep, workoutAll] = await Promise.all(
    [...['daily_sleep', 'daily_readiness', 'daily_activity', 'daily_spo2', 'daily_stress', 'sleep'].map(e => col(e)),
      getJ(B + `workout?start_date=${dstr(wFrom)}&end_date=${dstr(new Date(end.getTime() + DAY))}`, tok).then((j: any) => j.data || []).catch((e: any) => { if (e.code) throw e; return []; })]);
  // dei giorni più vecchi della finestra normale tengo solo quelli con un'attività nuova (e allora tutto il giorno, per i totali)
  const { data: had } = await db.from('wearable_metrics').select('ts').eq('user_id', conn.user_id).eq('provider', 'oura').eq('metric', 'workout').gte('ts', new Date(wFrom.getTime() - DAY).toISOString());
  const known = new Set((had || []).map((r: any) => Date.parse(r.ts))), newDays = new Set(workoutAll.filter((w: any) => w.start_datetime && !known.has(Date.parse(w.start_datetime))).map((w: any) => dstr(w.start_datetime)));
  const workout = workoutAll.filter((w: any) => w.start_datetime && (dstr(w.start_datetime) >= dstr(start) || newDays.has(dstr(w.start_datetime))));
  // battiti: da mezzanotte (altrimenti la media del primo giorno sarebbe parziale) e tutte le pagine (Oura ne dà 1000 per volta).
  // La prima volta riprendo gli ultimi 30 giorni. Se una pagina manca non uso niente: meglio nessun dato che una media sbagliata.
  const first = !(conn.meta && conn.meta.ouraHr), hFrom = Date.parse(dstr(first ? new Date(end.getTime() - 30 * DAY) : new Date(Math.max(start.getTime(), end.getTime() - 30 * DAY))) + 'T00:00:00Z');
  const hrChunk = async (a: number, z: number) => { const out: any[] = []; let next = '';
    for (let i = 0; i < 60; i++) { const j = await getJ(B + `heartrate?start_datetime=${new Date(a).toISOString()}&end_datetime=${new Date(z).toISOString()}` + (next ? '&next_token=' + encodeURIComponent(next) : ''), tok);
      out.push(...(j.data || [])); next = j.next_token || ''; if (!next) return out; }
    throw new Error('battiti Oura: troppe pagine'); };
  let heartrate: any[] = [], hrOk = false;
  try { const jobs = []; for (let a = hFrom; a < end.getTime(); a += 7 * DAY) jobs.push(hrChunk(a, Math.min(a + 7 * DAY, end.getTime())));
    const seen = new Set(); heartrate = (await Promise.all(jobs)).flat().filter((h: any) => !seen.has(h.timestamp + h.source) && seen.add(h.timestamp + h.source)); hrOk = true; }
  catch (e: any) { if (e.code) throw e; console.error('[oura battiti]', e.message); }
  return { ...mapOura({ daily_sleep, daily_readiness, daily_activity, daily_spo2, daily_stress, sleep, workout, heartrate }),
    after: () => ouraActivities(conn, workoutAll, hrOk ? ouraDetected(heartrate, hFrom) : [], hFrom, hrOk && first) };
}
// Attività rilevate dall'anello ma non confermate: righe in activities con extra.det. Non tocca mai righe già presenti, nascoste comprese.
// Quando poi arriva la versione confermata, quella rilevata si nasconde e le passa nota e sensazione scritte dal cliente.
async function ouraActivities(conn: any, workouts: any[], det: any[], from: number, first: boolean) {
  const wFrom = new Date(Math.min(from, Date.now() - 31 * DAY)).toISOString().slice(0, 10);
  const { data, error } = await db.from('activities').select('id,day,start_at,min,type,source,ext_id,hidden,feel,note,extra').eq('client_id', conn.user_id).gte('day', wFrom);
  if (error) throw new Error('lettura attività: ' + error.message);
  const A = (data || []).map((a: any) => { const s = a.start_at ? Date.parse(a.start_at) : 0; return { ...a, s, e: s + (+a.min || 0) * 60000 }; });
  const conf = workouts.filter(w => w.start_datetime && w.end_datetime).map(w => ({ s: Date.parse(w.start_datetime), e: Date.parse(w.end_datetime) }));
  for (const a of A.filter((x: any) => x.source === 'oura' && x.extra && x.extra.det && !x.hidden)) {
    const c = conf.find(w => sameSpan(a, w)); if (!c) continue;
    const twin = A.find((x: any) => x.source === 'oura' && !(x.extra && x.extra.det) && x.s === c.s); if (!twin) continue;
    if ((a.note && !twin.note) || (a.feel && !twin.feel)) await db.from('activities').update({ note: twin.note || a.note || '', feel: twin.feel || a.feel || null }).eq('id', twin.id);
    await db.from('activities').update({ hidden: true, updated_at: new Date().toISOString() }).eq('id', a.id);
  }
  const day = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  const rows = det.filter(d => !conf.some(w => sameSpan(d, w)) && !A.some((a: any) => a.s ? sameSpan(d, a) : a.source === 'phone' && a.day === day(d.s) && Math.abs((+a.min || 0) - (d.e - d.s) / 60000) <= 5))
    .map(d => ({ client_id: conn.user_id, day: day(d.s), start_at: new Date(d.s).toISOString(), type: 'altro', name: 'Attività rilevata', min: Math.round((d.e - d.s) / 60000), avg_hr: d.hr, max_hr: d.max, source: 'oura', ext_id: 'det:' + new Date(d.s).toISOString(), extra: { det: 'new', at: Date.now(), end: new Date(d.e).toISOString() }, hidden: true }));
  // nascono nascoste e si mostrano al giro dopo (15 minuti): l'avviso al coach parte all'inserimento ma rilegge la riga qualche secondo dopo,
  // quindi mostrarle subito farebbe arrivare un avviso per ogni camminata non confermata
  if (rows.length) { const { error: e2 } = await db.from('activities').upsert(rows, { onConflict: 'client_id,source,ext_id', ignoreDuplicates: true }); if (e2) throw new Error('attività rilevate: ' + e2.message); }
  const { data: nw } = await db.from('activities').select('id,extra').eq('client_id', conn.user_id).eq('source', 'oura').eq('hidden', true).gte('day', wFrom);
  for (const a of (nw || []).filter((x: any) => x.extra && x.extra.det === 'new' && !(x.extra.at > Date.now() - 5 * 60000))) await db.from('activities').update({ hidden: false, extra: { ...a.extra, det: true } }).eq('id', a.id);
  if (first) await db.from('wearable_connections').update({ meta: { ...(conn.meta || {}), ouraHr: new Date().toISOString() } }).eq('id', conn.id);
}
async function pullGoogleHealth(tok: string, start: Date, end: Date) {
  // Google Health API v4: un'unica forma di risorsa per tutti i tipi di dato.
  // Totali giornalieri via dailyRollUp (finestre civili di 1 giorno; intervallo max 14 giorni per
  // total-calories/active-minutes/heart-rate, 90 per gli altri: si procede a blocchi di 14 giorni).
  // Sonno/allenamenti/riassunti giornalieri/misure via list con filtro AIP-160 e paginazione.
  // Un tipo che fallisce (es. scope non concesso: 403) non blocca gli altri; solo il 401 risale (da ricollegare).
  const B = 'https://health.googleapis.com/v4/users/me/dataTypes/';
  const s = dstr(start), e1 = dstr(new Date(end.getTime() + DAY));
  const ymd = (day: string) => { const [y, m, d] = day.split('-').map(Number); return { year: y, month: m, day: d }; };
  const postJ = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'DavideCoach/1.0' }, body: JSON.stringify(body) });
    if (r.status === 401) { const e: any = new Error('unauthorized'); e.code = 401; throw e; }
    if (!r.ok) throw new Error(url.split('/').slice(-2).join('/') + ' ' + r.status);
    return r.json();
  };
  const safe = async <T,>(fn: () => Promise<T>, empty: T): Promise<T> => { try { return await fn(); } catch (err: any) { if (err.code) throw err; return empty; } };
  // blocchi di 14 giorni civili [da, a) coperti dalla finestra di sync
  const chunks: [string, string][] = [];
  for (let t = Date.parse(s + 'T00:00:00Z'); t < Date.parse(e1 + 'T00:00:00Z'); t += 14 * DAY) chunks.push([dstr(new Date(t)), dstr(new Date(Math.min(t + 14 * DAY, Date.parse(e1 + 'T00:00:00Z'))))]);
  const rollByDay: Record<string, any> = {};
  const dailyRoll = async (type: string, pick: (v: any) => Record<string, number | null>) => {
    for (const [c0, c1] of chunks) {
      const j = await postJ(B + type + '/dataPoints:dailyRollUp', { range: { start: { date: ymd(c0) }, end: { date: ymd(c1) } }, windowSizeDays: 1, pageSize: 14 });
      (j.rollupDataPoints || []).forEach((p: any) => { const day = p.civilStartTime && p.civilStartTime.date ? `${p.civilStartTime.date.year}-${String(p.civilStartTime.date.month).padStart(2, '0')}-${String(p.civilStartTime.date.day).padStart(2, '0')}` : null; if (!day) return; Object.assign(rollByDay[day] = rollByDay[day] || { day }, pick(p)); });
    }
  };
  await Promise.all([
    safe(() => dailyRoll('steps', p => ({ steps: p.steps ? +p.steps.countSum : null })), null),
    safe(() => dailyRoll('distance', p => ({ distMm: p.distance ? +p.distance.millimetersSum : null })), null),
    safe(() => dailyRoll('total-calories', p => ({ totalKcal: p.totalCalories ? p.totalCalories.kcalSum : null })), null),
    safe(() => dailyRoll('active-energy-burned', p => ({ activeKcal: p.activeEnergyBurned ? p.activeEnergyBurned.kcalSum : null })), null),
    safe(() => dailyRoll('active-minutes', p => ({ activeMin: p.activeMinutes ? (p.activeMinutes.activeMinutesRollupByActivityLevel || []).filter((a: any) => !/SEDENTARY/i.test(a.activityLevel || '')).reduce((acc: number, a: any) => acc + (+a.activeMinutesSum || 0), 0) : null })), null),
    safe(() => dailyRoll('heart-rate', p => p.heartRate ? { hrAvg: p.heartRate.beatsPerMinuteAvg, hrMin: p.heartRate.beatsPerMinuteMin, hrMax: p.heartRate.beatsPerMinuteMax } : {}), null),
    safe(() => dailyRoll('sedentary-period', p => ({ sedentarySec: p.sedentaryPeriod ? parseFloat(p.sedentaryPeriod.durationSum) : null })), null),
  ]);
  const list = async (type: string, field: string, filter: string, pageSize: number) => {
    const out: any[] = []; let pageToken = '';
    for (let i = 0; i < 30; i++) {
      const q = new URLSearchParams({ filter, pageSize: String(pageSize) }); if (pageToken) q.set('pageToken', pageToken);
      const j = await getJ(B + type + '/dataPoints?' + q, tok);
      (j.dataPoints || []).forEach((dp: any) => { if (dp[field]) out.push(dp[field]); });
      pageToken = j.nextPageToken || ''; if (!pageToken) break;
    }
    return out;
  };
  const dailyF = (snake: string) => `${snake}.date >= "${s}" AND ${snake}.date < "${e1}"`;
  const sampleF = (snake: string) => `${snake}.sample_time.physical_time >= "${start.toISOString()}" AND ${snake}.sample_time.physical_time < "${new Date(end.getTime() + DAY).toISOString()}"`;
  const [sleep, rhr, hrv, spo2, resp, temp, exercise, weight, bodyFat, height] = await Promise.all([
    safe(() => list('sleep', 'sleep', `sleep.interval.civil_end_time >= "${s}" AND sleep.interval.civil_end_time < "${e1}"`, 25), []),
    safe(() => list('daily-resting-heart-rate', 'dailyRestingHeartRate', dailyF('daily_resting_heart_rate'), 500), []),
    safe(() => list('daily-heart-rate-variability', 'dailyHeartRateVariability', dailyF('daily_heart_rate_variability'), 500), []),
    safe(() => list('daily-oxygen-saturation', 'dailyOxygenSaturation', dailyF('daily_oxygen_saturation'), 500), []),
    safe(() => list('daily-respiratory-rate', 'dailyRespiratoryRate', dailyF('daily_respiratory_rate'), 500), []),
    safe(() => list('daily-sleep-temperature-derivations', 'dailySleepTemperatureDerivations', dailyF('daily_sleep_temperature_derivations'), 500), []),
    safe(() => list('exercise', 'exercise', `exercise.interval.end_time >= "${start.toISOString()}" AND exercise.interval.end_time < "${new Date(end.getTime() + DAY).toISOString()}"`, 25), []),
    safe(() => list('weight', 'weight', sampleF('weight'), 1000), []),
    safe(() => list('body-fat', 'bodyFat', sampleF('body_fat'), 1000), []),
    safe(() => list('height', 'height', sampleF('height'), 100), []),
  ]);
  return mapGoogleHealth({ roll: Object.values(rollByDay), sleep, rhr, hrv, spo2, resp, temp, exercise, weight, bodyFat, height });
}
async function pullWithings(tok: string, start: Date, end: Date) {
  const post = async (url: string, body: Record<string, string>) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + tok }, body: new URLSearchParams(body) });
    const j = await r.json(); if (j.status === 401) { const e: any = new Error('unauthorized'); e.code = 401; throw e; }
    if (j.status !== 0) throw new Error('withings ' + j.status); return j.body || {}; };
  const sd = String(Math.floor(start.getTime() / 1000)), ed = String(Math.floor(end.getTime() / 1000));
  const meas = await post('https://wbsapi.withings.net/measure', { action: 'getmeas', meastypes: '1,5,6,8,9,10,11,54,71,73,76,77,88,170', category: '1', startdate: sd, enddate: ed });
  let activity: any[] = [], sleepSummary: any[] = [];
  try { activity = (await post('https://wbsapi.withings.net/v2/measure', { action: 'getactivity', startdateymd: dstr(start), enddateymd: dstr(end) })).activities || []; } catch { /* attività facoltativa */ }
  try { sleepSummary = (await post('https://wbsapi.withings.net/v2/sleep', { action: 'getsummary', startdateymd: dstr(start), enddateymd: dstr(end) })).series || []; } catch { /* sonno facoltativo */ }
  return mapWithings({ measuregrps: meas.measuregrps || [], activity, sleepSummary });
}
async function pullPolar(tok: string, start: Date, end: Date, conn: any) {
  const B = 'https://www.polaraccesslink.com/v3';
  let pid = conn.external_id;
  if (!pid) { const t = await loadTok(conn, await cfg()); pid = t && t.pid; }
  if (!pid) throw new Error('utente Polar non registrato');
  const g = async (u: string) => { try { return await getJ(B + u, tok); } catch (e: any) { if (e.code) throw e; return null; } };
  const sl = await g(`/users/${pid}/sleep`), rc = await g(`/users/${pid}/nightly-recharge`), ph = await g(`/users/${pid}/physical-information`);
  const inRange = (arr: any[]) => (arr || []).filter(x => { const d = x.date || dstr(x.start_time || x.created || start); return d >= dstr(start) && d <= dstr(end); });
  let exercises: any[] = [];
  try {
    const r = await fetch(`${B}/users/${pid}/exercise-transactions`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok } });
    if (r.status === 201) { const tx = await r.json(); const list = await getJ(`${B}/users/${pid}/exercise-transactions/${tx['transaction-id']}`, tok);
      for (const u of (list.exercises || [])) { const ex = await getJ(u, tok); if (ex) exercises.push(ex); }
      await fetch(`${B}/users/${pid}/exercise-transactions/${tx['transaction-id']}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + tok } }); }
  } catch { /* esercizi facoltativi */ }
  return mapPolar({ sleep: inRange(sl && sl.nights), recharge: inRange(rc && rc.recharges), physical: inRange(ph && ph['physical-informations']), exercises: inRange(exercises) });
}
async function pullWhoop(tok: string, start: Date, end: Date) {
  const B = 'https://api.prod.whoop.com/developer/v2/';
  const q = `?limit=25&start=${start.toISOString()}&end=${end.toISOString()}`;
  const col = async (e: string) => { try { const j = await getJ(B + e + q, tok); return j.records || []; } catch (err: any) { if (err.code) throw err; return []; } };
  const [recovery, sleep, cycles, workouts] = await Promise.all(['recovery', 'activity/sleep', 'cycle', 'activity/workout'].map(col));
  return mapWhoop({ recovery, sleep, cycles, workouts });
}
// Garmin non si interroga a intervalli: manda i dati da sé al webhook (push o ping) appena l'orologio sincronizza.
// Al primo collegamento (e con "Sincronizza ora") chiedo lo storico con il backfill: Garmin lo consegna al webhook in pochi minuti.
const GBASE = 'https://apis.garmin.com/wellness-api/rest/';
const GTYPES = ['dailies', 'sleeps', 'hrv', 'activities', 'bodyComps', 'pulseOx', 'userMetrics', 'activityDetails'];
async function pullGarmin(tok: string, start: Date, end: Date, conn: any) {
  if (conn.last_sync_at && !conn._manual) { await askDetails(tok, conn); return { rows: [], days: {} }; }
  const from = Math.max(start.getTime(), Date.now() - 30 * DAY); // Garmin: massimo 30 giorni per richiesta
  const q = `?summaryStartTimeInSeconds=${Math.floor(from / 1000)}&summaryEndTimeInSeconds=${Math.floor(end.getTime() / 1000)}`;
  let ok = 0, unauthorized = false;
  for (const t of GTYPES) {
    try { const r = await fetch(GBASE + 'backfill/' + t + q, { headers: { Authorization: 'Bearer ' + tok } }); if (r.status === 401) unauthorized = true; if (r.status === 202 || r.status === 409 || r.ok) ok++; }
    catch { /* un tipo non disponibile non blocca gli altri */ }
  }
  if (!ok && unauthorized) { const e: any = new Error('unauthorized'); e.code = 401; throw e; }
  return { rows: [], days: {} };
}
// Chi ha collegato Garmin prima del dettaglio attività: chiedo una volta sola i dettagli degli ultimi 30 giorni.
// Se Garmin non li accetta (tipo non ancora attivo nel portale) riprovo al massimo ogni 6 ore.
async function askDetails(tok: string, conn: any) {
  const m = conn.meta || {}; if (m.det === 'ok' || (m.detTry && Date.now() - Date.parse(m.detTry) < 6 * 36e5)) return;
  const now = Date.now(), q = `?summaryStartTimeInSeconds=${Math.floor((now - 30 * DAY) / 1000)}&summaryEndTimeInSeconds=${Math.floor(now / 1000)}`; let st = 0;
  try { st = (await fetch(GBASE + 'backfill/activityDetails' + q, { headers: { Authorization: 'Bearer ' + tok } })).status; } catch { /* riprovo più tardi */ }
  await db.from('wearable_connections').update({ meta: { ...m, detTry: new Date(now).toISOString(), detSt: st, ...(st === 202 || st === 409 ? { det: 'ok' } : {}) } }).eq('id', conn.id);
}
const PULL: Record<string, any> = { garmin: pullGarmin, oura: pullOura, fitbit: pullGoogleHealth, withings: pullWithings, polar: pullPolar, whoop: pullWhoop };

/* ---------- sincronizzazione ---------- */
async function syncConn(conn: any, C: any) {
  const tok = await accessToken(conn, C);
  if (!tok) throw new Error('token assente: ricollega ' + P[conn.provider].name);
  const end = new Date();
  const start = conn.last_sync_at ? new Date(Math.min(Date.parse(conn.last_sync_at) - 2 * DAY, Date.now() - 3 * DAY)) : new Date(Date.now() - 60 * DAY);
  const { rows, days, after } = await PULL[conn.provider](tok, start, end, conn);
  await storeData(conn, rows, days);
  if (after) { try { await after(); } catch (e: any) { console.error('[wearables attività]', e.message); } } // un errore qui non ferma la sincronizzazione
  const now = new Date().toISOString();
  await db.from('wearable_connections').update({ status: 'connected', last_sync_at: now, last_error: '', updated_at: now }).eq('id', conn.id);
  return { metrics: rows.length, days: Object.keys(days).length };
}
async function storeData(conn: any, rows: any[], days: any) {
  finishDays(days, rows);
  const now = new Date().toISOString();
  if (rows.length) {
    const payload = rows.map(r => ({ user_id: conn.user_id, provider: conn.provider, metric: r.metric, value: r.value, unit: r.unit, ts: r.ts, day: r.day, source: P[conn.provider].name, raw: r.raw }));
    for (let i = 0; i < payload.length; i += 200) {
      const { error } = await db.from('wearable_metrics').upsert(payload.slice(i, i + 200), { onConflict: 'user_id,provider,metric,ts' });
      if (error) throw new Error('salvataggio metriche: ' + error.message);
    }
  }
  // riassunto giornaliero in health_days: unisce senza cancellare le chiavi di altre fonti (telefono, CSV)
  for (const day of Object.keys(days)) {
    const { data: ex } = await db.from('health_days').select('data').eq('client_id', conn.user_id).eq('day', day).maybeSingle();
    const merged: any = { ...(ex?.data || {}), ...days[day] };
    delete merged.day;
    const srcs = new Set(String(merged._src || '').split(',').filter(Boolean)); srcs.add(P[conn.provider].name);
    merged._src = [...srcs].join(','); merged._upd = now;
    await db.from('health_days').upsert({ client_id: conn.user_id, day, data: merged, updated_at: now }, { onConflict: 'client_id,day' });
  }
}
// Webhook Garmin: { dailies: [...], sleeps: [...], ... , deregistrations: [...], userPermissionsChange: [...] }.
// Push = dati dentro il messaggio; ping = callbackURL da leggere con il token dell'utente.
const GKEYS = ['dailies', 'sleeps', 'hrv', 'activities', 'bodyComps', 'pulseox', 'pulseOx', 'userMetrics', 'epochs', 'stressDetails', 'respiration', 'activityDetails', 'activityFiles', 'moveiq', 'skinTemp', 'healthSnapshot', 'bloodPressures', 'manuallyUpdatedActivities'];
const isGarminHook = (b: any) => b && typeof b === 'object' && !b.action && (GKEYS.some(k => Array.isArray(b[k])) || Array.isArray(b.deregistrations) || Array.isArray(b.userPermissionsChange));
async function garminHook(b: any, C: any) {
  const conns: Record<string, any> = {};
  const connOf = async (uid: string) => { if (!uid) return null; if (!(uid in conns)) { const { data } = await db.from('wearable_connections').select('*').eq('provider', 'garmin').eq('external_id', String(uid)).neq('status', 'revoked').maybeSingle(); conns[uid] = data || null; } return conns[uid]; };
  for (const d of (b.deregistrations || [])) { const c = await connOf(d.userId); if (!c) continue;
    await db.from('wearable_tokens').delete().eq('connection_id', c.id);
    await db.from('wearable_connections').update({ status: 'revoked', last_error: 'Collegamento tolto da Garmin Connect', updated_at: new Date().toISOString() }).eq('id', c.id); }
  for (const d of (b.userPermissionsChange || [])) { const c = await connOf(d.userId); if (!c) continue; const perms = d.permissions || [];
    await db.from('wearable_connections').update({ last_error: perms.includes('HEALTH_EXPORT') ? '' : 'In Garmin Connect è stata tolta la condivisione dei dati salute con Meridian.', updated_at: new Date().toISOString() }).eq('id', c.id); }
  const per: Record<string, any> = {}; // uid -> { tipo: [riassunti] }
  for (const k of GKEYS) for (const it of (Array.isArray(b[k]) ? b[k] : [])) {
    const c = await connOf(it.userId); if (!c) continue; const key = k === 'pulseOx' ? 'pulseox' : k === 'manuallyUpdatedActivities' ? 'activities' : k;
    if (key === 'activityFiles') { await saveFit(it, c, C); continue; }
    let list: any[] = [it];
    if (it.callbackURL && /^https:\/\/apis\.garmin\.com\//.test(it.callbackURL)) { // ping: leggo i dati dall'URL di Garmin
      try { const tok = await accessToken(c, C); const r = await fetch(it.callbackURL, { headers: tok ? { Authorization: 'Bearer ' + tok } : {} }); list = r.ok ? await r.json() : []; if (!Array.isArray(list)) list = []; } catch { list = []; } }
    ((per[it.userId] = per[it.userId] || {})[key] = per[it.userId][key] || []).push(...list);
  }
  let n = 0;
  for (const uid of Object.keys(per)) { await saveDetails(per[uid], conns[uid]); }
  for (const uid of Object.keys(per)) { const c = conns[uid]; const { rows, days } = mapGarmin(per[uid]); n += rows.length;
    try { await storeData(c, rows, days); const now = new Date().toISOString(); await db.from('wearable_connections').update({ status: 'connected', last_sync_at: now, updated_at: now }).eq('id', c.id); }
    catch (e: any) { console.error('[garmin hook]', e.message); } }
  return n;
}
// Dettaglio delle attività: una riga per attività in activity_details. Riassunto, campioni e file FIT arrivano in messaggi separati
// e in qualsiasi ordine: ognuno scrive solo la sua colonna, così nessuno cancella gli altri. Un errore qui non ferma il resto.
const detRow = (c: any, a: any, id: string) => ({ client_id: c.user_id, source: 'garmin', act_id: id, updated_at: new Date().toISOString(), ...(a.startTimeInSeconds != null ? { start_at: new Date(a.startTimeInSeconds * 1000).toISOString() } : {}) });
async function saveDetails(x: any, c: any) {
  const put = async (row: any) => { const { error } = await db.from('activity_details').upsert(row, { onConflict: 'client_id,source,act_id' }); if (error) console.error('[garmin dettaglio]', error.message); };
  for (const a of (x.activities || [])) { const id = garminActId(a); if (id && a.startTimeInSeconds != null) await put({ ...detRow(c, a, id), summary: garminSummary(a) }); }
  for (const d of (x.activityDetails || [])) { try { const s = d.summary || d, id = garminActId(d.activityId || d.summaryId ? d : s); if (!id) continue;
    await put({ ...detRow(c, s, id), ...(d.summary ? { summary: garminSummary(s) } : {}), detail: garminDetail(d) }); } catch (e: any) { console.error('[garmin dettaglio]', e.message); } }
}
async function saveFit(it: any, c: any, C: any) {
  try {
    const id = garminActId(it); if (!id || !it.callbackURL || !/^https:\/\/apis\.garmin\.com\//.test(it.callbackURL) || (it.fileType && String(it.fileType).toUpperCase() !== 'FIT')) return;
    const tok = await accessToken(c, C), r = await fetch(it.callbackURL, { headers: tok ? { Authorization: 'Bearer ' + tok } : {} }); if (!r.ok) throw new Error('file ' + r.status);
    const buf = await r.arrayBuffer(); if (buf.byteLength > 3e7) throw new Error('file troppo grande');
    const fit = fitDetail(buf); // l'inizio lo dice il file, non l'avviso
    const { error } = await db.from('activity_details').upsert({ ...detRow(c, { startTimeInSeconds: fit.start }, id), fit }, { onConflict: 'client_id,source,act_id' }); if (error) throw new Error(error.message);
  } catch (e: any) { console.error('[garmin file]', e.message); }
}
async function syncSafe(conn: any, C: any) {
  try { return { provider: conn.provider, ok: true, ...(await syncConn(conn, C)) }; }
  catch (e: any) {
    const msg = e.code === 401 ? 'Autorizzazione scaduta o revocata: ricollega ' + P[conn.provider].name + '.' : String(e.message || e).slice(0, 200);
    await db.from('wearable_connections').update({ status: 'error', last_error: msg, updated_at: new Date().toISOString() }).eq('id', conn.id);
    return { provider: conn.provider, ok: false, error: msg };
  }
}

/* ---------- handler ---------- */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const u = new URL(req.url);
  try {
    const C = await cfg();

    // verifica webhook Oura (GET con verification_token e challenge)
    if (req.method === 'GET' && u.searchParams.get('challenge')) {
      if (u.searchParams.get('verification_token') === (C.wear_oura_webhook_token || '')) return J({ challenge: u.searchParams.get('challenge') });
      return J({ error: 'token di verifica non valido' }, 401);
    }
    // ritorno dal consenso OAuth: GET ?provider=<provider>&code=&state= (forma registrata in produzione;
    // la forma legacy /oauth/callback/<provider> resta accettata, con redirect_uri coerente in scambio token)
    const cbSeg = u.pathname.split('/oauth/callback/')[1];
    const cbProv = cbSeg || u.searchParams.get('provider') || '';
    if (req.method === 'GET' && (cbSeg || u.searchParams.get('code') || (u.searchParams.get('state') && u.searchParams.get('error')))) {
      const backTo = (role: string, ok: boolean, p: string) =>
        new Response(null, { status: 302, headers: { location: `${APP}/?ruolo=${role === 'pro' ? 'pro' : 'client'}&wear=${ok ? 'ok' : 'error'}&provider=${encodeURIComponent(p || '')}#dispositivi` } });
      const S = await verifyState(C.wear_key || '', u.searchParams.get('state') || '');
      if (!S) return backTo('client', false, cbProv || '');
      if (cbProv && cbProv !== S.p) return backTo(S.r, false, S.p);
      if (u.searchParams.get('error') || !u.searchParams.get('code')) return backTo(S.r, false, S.p);
      try {
        const tp: Record<string, string> = { grant_type: 'authorization_code', code: u.searchParams.get('code')!, redirect_uri: cbSeg ? redirectUriPath(FN, S.p) : redirectUri(FN, S.p) };
        if (P[S.p].pkce) tp.code_verifier = (await pkceVerifier(C.wear_key || '', u.searchParams.get('state') || '')) || '';
        const t = await tokenReq(S.p, C, tp);
        const tokObj: any = { a: t.access_token, r: t.refresh_token || null, e: Date.now() + ((t.expires_in || 3600) - 120) * 1000 };
        let externalId = String(t.user_id || t.userid || '');
        if (S.p === 'polar') { // registrazione utente AccessLink (member-id = nostro id utente)
          const r = await fetch('https://www.polaraccesslink.com/v3/users', { method: 'POST', headers: { Authorization: 'Bearer ' + t.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ 'member-id': S.u }) });
          const j = await r.json().catch(() => ({})); externalId = String(j['polar-user-id'] || ''); tokObj.pid = externalId;
        }
        if (S.p === 'oura') { try { const me = await getJ('https://api.ouraring.com/v2/usercollection/personal_info', t.access_token); externalId = String(me.id || ''); } catch { /* facoltativo */ } }
        if (S.p === 'garmin') { for (let i = 0; i < 2 && !externalId; i++) { try { const me = await getJ(GBASE + 'user/id', t.access_token); externalId = String(me.userId || me.userID || me.id || ''); } catch (e: any) { console.error('[garmin user/id]', e.message); } } }
        if (S.p === 'fitbit') { try { const me = await getJ('https://www.googleapis.com/oauth2/v3/userinfo', t.access_token); externalId = String(me.sub || ''); } catch { /* facoltativo */ } }
        const conn = await saveConn(S.u, S.p, 'oauth', tokObj, C, externalId);
        await syncSafe(conn, C); // import iniziale (60 giorni)
        return backTo(S.r, true, S.p);
      } catch (e: any) { console.error('[wearables callback]', S.p, e.message); return backTo(S.r, false, S.p); }
    }

    const b: any = req.method === 'POST' ? await req.json().catch(() => ({})) : {};

    // webhook Garmin (push/ping): rispondo subito 200 e lavoro in sottofondo, come chiede Garmin
    if (isGarminHook(b)) {
      const gid = req.headers.get('garmin-client-id'); if (gid && C.garmin_id && gid !== C.garmin_id) return J({ error: 'client non valido' }, 401);
      const job = garminHook(b, C).catch((e: any) => console.error('[garmin hook]', e.message));
      // @ts-ignore EdgeRuntime esiste nel runtime Supabase
      if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) EdgeRuntime.waitUntil(job); else await job;
      return J({ ok: true });
    }
    // webhook Oura: sincronizza l'utente dell'evento (tempo reale, richiede app OAuth registrata)
    if (b && b.event_type && b.user_id) {
      const { data: conn } = await db.from('wearable_connections').select('*').eq('provider', 'oura').eq('external_id', String(b.user_id)).eq('status', 'connected').maybeSingle();
      if (conn) await syncSafe(conn, C);
      return J({ ok: true });
    }
    // tick da pg_cron
    if (b.action === 'tick') {
      if (req.headers.get('x-wear-key') !== (C.wear_key || 'x')) return J({ error: 'chiave non valida' }, 401);
      const { data: conns } = await db.from('wearable_connections').select('*').eq('status', 'connected');
      const out = [];
      for (const conn of (conns || [])) out.push(await syncSafe(conn, C));
      return J({ ok: true, synced: out });
    }

    const user = await userOf(req);
    if (!user) return J({ error: 'accesso richiesto' }, 401);
    const p = b.provider;

    if (b.action === 'status') {
      const { data: conns } = await db.from('wearable_connections').select('provider,auth_type,status,last_sync_at,last_error').eq('user_id', user.id);
      const mine: Record<string, any> = {}; (conns || []).forEach((c: any) => mine[c.provider] = c);
      // oauth/connected: campi di compatibilità letti dal frontend pubblicato (oauth = credenziali presenti)
      return J({ providers: Object.keys(P).map(k => ({ provider: k, name: P[k].name, configured: configured(C, k), oauth: configured(C, k), connected: !!(mine[k] && mine[k].status === 'connected'), connection: mine[k] || null })) });
    }
    if (b.action === 'admin_cfg' || b.action === 'admin_set') {
      const { data: ad } = await db.from('push_cfg').select('v').eq('k', 'admin_id').maybeSingle();
      if (!ad || ad.v !== user.id) return J({ error: 'solo il proprietario di Meridian' }, 403);
      if (b.action === 'admin_set') {
        if (!P[p]) return J({ error: 'dispositivo sconosciuto' }, 400);
        const id = String(b.client_id || '').trim(), sec = String(b.client_secret || '').trim();
        if (b.clear) { await db.from('push_cfg').delete().in('k', ['wear_' + p + '_id', 'wear_' + p + '_secret']); }
        else {
          if (id.length < 4 || sec.length < 4) return J({ error: 'Incolla sia Client ID sia Client Secret.' }, 400);
          const { error } = await db.from('push_cfg').upsert([{ k: 'wear_' + p + '_id', v: id }, { k: 'wear_' + p + '_secret', v: sec }], { onConflict: 'k' });
          if (error) return J({ error: 'salvataggio: ' + error.message }, 500);
        }
      }
      const C2 = await cfg();
      return J({ providers: Object.keys(P).map(k => ({ provider: k, name: P[k].name, configured: configured(C2, k), from_env: !!Deno.env.get(k.toUpperCase() + '_CLIENT_ID'), redirect_uri: redirectUri(FN, k), webhook: FN, client_id_hint: C2[k + '_id'] ? String(C2[k + '_id']).slice(0, 4) + '…' : '' })) });
    }
    if (!P[p]) return J({ error: 'dispositivo sconosciuto' }, 400);

    if (b.action === 'connect_pat') {
      if (p !== 'oura') return J({ error: 'il token personale è disponibile solo per Oura' }, 400);
      const token = String(b.token || '').trim();
      if (token.length < 10) return J({ error: 'Incolla il token generato su cloud.ouraring.com.' }, 400);
      let me: any; try { me = await getJ('https://api.ouraring.com/v2/usercollection/personal_info', token); }
      catch (e: any) { return J({ error: e.code === 401 ? 'Token Oura non valido: ricontrolla di averlo copiato tutto da cloud.ouraring.com.' : 'Oura non risponde: riprova tra poco.' }, 400); }
      const conn = await saveConn(user.id, 'oura', 'pat', { a: token }, C, String(me.id || ''));
      const r = await syncSafe(conn, C);
      return J({ ok: r.ok, sync: r, error: r.ok ? undefined : r.error });
    }
    if (b.action === 'auth_url' || b.action === 'oauth_start') {
      if (!configured(C, p)) return J({ error: P[p].name + ' è in attivazione: riprova a breve.' }, 400);
      const state = await makeState(C.wear_key || '', user.id, p, b.role);
      const more: Record<string, string> = {};
      if (P[p].pkce) { more.code_challenge = await pkceChallenge((await pkceVerifier(C.wear_key || '', state))!); more.code_challenge_method = 'S256'; }
      return J({ url: buildAuthorizeUrl(p, C[p + '_id'], FN, state, more), redirect_uri: redirectUri(FN, p) });
    }
    if (b.action === 'sync' || b.action === 'disconnect' || b.action === 'delete_data') {
      const { data: conn } = await db.from('wearable_connections').select('*').eq('user_id', user.id).eq('provider', p).maybeSingle();
      if (!conn) return J({ error: P[p].name + ' non è collegato.' }, 400);
      if (b.action === 'sync') { conn._manual = true; const r = await syncSafe(conn, C); return J(r, r.ok ? 200 : 502); }
      if (b.action === 'disconnect') { // revoca presso il provider (best-effort) + cancellazione locale del token; i dati storici restano con la fonte
        try {
          const t = await loadTok(conn, C);
          if (t && t.a && p === 'oura') await fetch('https://api.ouraring.com/oauth/revoke?access_token=' + encodeURIComponent(t.a), { headers: { 'User-Agent': 'DavideCoach/1.0' } });
          if (p === 'garmin') { const a = await accessToken(conn, C).catch(() => null); if (a) await fetch(GBASE + 'user/registration', { method: 'DELETE', headers: { Authorization: 'Bearer ' + a } }); }
          if (t && (t.r || t.a) && p === 'fitbit') await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t.r || t.a }) });
        } catch { /* la revoca locale vale comunque */ }
        await db.from('wearable_tokens').delete().eq('connection_id', conn.id);
        await db.from('wearable_connections').update({ status: 'revoked', last_error: '', updated_at: new Date().toISOString() }).eq('id', conn.id);
        return J({ ok: true });
      }
      await db.from('wearable_metrics').delete().eq('user_id', user.id).eq('provider', p);
      return J({ ok: true });
    }
    return J({ error: 'azione sconosciuta' }, 400);
  } catch (e: any) { console.error('[wearables]', e.message); return J({ error: String(e.message || e).slice(0, 200) }, 500); }
});
