// Collegamenti wearable e bilance: OAuth + lettura dati. Token salvati in cookie cifrati (AES-256-GCM), nessun database.
const crypto = require('crypto');

const P = {
  oura: {
    name: 'Oura', env: 'OURA',
    auth: 'https://cloud.ouraring.com/oauth/authorize',
    token: 'https://api.ouraring.com/oauth/token',
    scope: 'email personal daily heartrate workout session spo2',
  },
  whoop: {
    name: 'Whoop', env: 'WHOOP',
    auth: 'https://api.prod.whoop.com/oauth/oauth2/auth',
    token: 'https://api.prod.whoop.com/oauth/oauth2/token',
    scope: 'offline read:recovery read:cycles read:sleep read:workout read:body_measurement read:profile',
  },
  withings: {
    name: 'Withings', env: 'WITHINGS',
    auth: 'https://account.withings.com/oauth2_user/authorize2',
    token: 'https://wbsapi.withings.net/v2/oauth2',
    scope: 'user.info,user.metrics,user.activity',
  },
};

const cred = p => ({ id: process.env[P[p].env + '_CLIENT_ID'], secret: process.env[P[p].env + '_CLIENT_SECRET'] });
const configured = p => { const c = cred(p); return !!(c.id && c.secret); };
const key = p => crypto.createHash('sha256').update((process.env.SESSION_SECRET || '') + '|' + cred(p).secret + '|app-salute').digest();
const enc = (p, obj) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(p), iv);
  const d = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64url'); };
const dec = (p, s) => { try { const b = Buffer.from(s, 'base64url'), d = crypto.createDecipheriv('aes-256-gcm', key(p), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString()); } catch (e) { return null; } };
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i), decodeURIComponent(x.slice(i + 1))]; }));
const setC = (res, name, val, maxAge) => { const prev = res.getHeader('Set-Cookie') || [];
  res.setHeader('Set-Cookie', [].concat(prev, `${name}=${val}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`)); };
const base = req => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
const redirectUri = (req, p) => `${base(req)}/cb/${p}`;
const day = d => d.toISOString().slice(0, 10);

async function tokenReq(p, params) {
  const c = cred(p);
  if (p === 'withings') {
    const r = await fetch(P[p].token, { method: 'POST', body: new URLSearchParams({ action: 'requesttoken', client_id: c.id, client_secret: c.secret, ...params }) });
    const j = await r.json(); if (j.status !== 0) throw new Error('withings token ' + j.status + ' ' + (j.error || ''));
    return j.body;
  }
  const r = await fetch(P[p].token, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, ...params }) });
  const t = await r.text(); if (!r.ok) throw new Error(p + ' token ' + r.status + ' ' + t.slice(0, 200));
  return JSON.parse(t);
}
const store = (res, p, t, old) => {
  const o = { a: t.access_token, r: t.refresh_token || (old && old.r), e: Date.now() + ((t.expires_in || 3600) - 60) * 1000 };
  setC(res, 'w_' + p, enc(p, o), 60 * 60 * 24 * 180); return o;
};
async function access(req, res, p) {
  const raw = cookies(req)['w_' + p]; if (!raw) return null;
  let o = dec(p, raw); if (!o) return null;
  if (Date.now() > o.e && o.r) {
    const t = await tokenReq(p, { grant_type: 'refresh_token', refresh_token: o.r });
    o = store(res, p, t, o);
  }
  return o.a;
}

async function getJ(url, tok) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + tok } });
  if (r.status === 401) { const e = new Error('unauthorized'); e.code = 401; throw e; }
  if (!r.ok) throw new Error(url.split('?')[0].split('/').slice(-1)[0] + ' ' + r.status);
  return r.json();
}

// Dati normalizzati per giorno: {day, sleepScore, readiness, hrv, rhr, sleepMin, steps, strain, recovery, weight, fat, muscle, water, bone, visceral}
async function pull(p, tok, days) {
  const end = new Date(), start = new Date(Date.now() - days * 864e5), out = {};
  const D = d => (out[d] = out[d] || { day: d });
  if (p === 'oura') {
    const q = `?start_date=${day(start)}&end_date=${day(new Date(Date.now() + 864e5))}`, B = 'https://api.ouraring.com/v2/usercollection/';
    const [ds, dr, da, sl] = await Promise.all(['daily_sleep', 'daily_readiness', 'daily_activity', 'sleep'].map(e => getJ(B + e + q, tok).catch(x => { if (x.code) throw x; return { data: [] }; })));
    ds.data.forEach(x => D(x.day).sleepScore = x.score);
    dr.data.forEach(x => { D(x.day).readiness = x.score; if (x.temperature_deviation != null) D(x.day).temp = x.temperature_deviation; });
    da.data.forEach(x => { D(x.day).steps = x.steps; D(x.day).activeKcal = x.active_calories; });
    sl.data.filter(x => x.type === 'long_sleep' || !x.type).forEach(x => { const o = D(x.day);
      if (x.average_hrv != null) o.hrv = Math.round(x.average_hrv); if (x.lowest_heart_rate != null) o.rhr = x.lowest_heart_rate;
      if (x.total_sleep_duration) o.sleepMin = Math.round(x.total_sleep_duration / 60); });
  } else if (p === 'whoop') {
    const q = `?limit=25&start=${start.toISOString()}&end=${end.toISOString()}`, B = 'https://api.prod.whoop.com/developer/v2/';
    const [rc, sl, cy] = await Promise.all(['recovery', 'activity/sleep', 'cycle'].map(e => getJ(B + e + q, tok).catch(x => { if (x.code) throw x; return { records: [] }; })));
    (rc.records || []).forEach(x => { const s = x.score || {}, o = D(day(new Date(x.created_at || x.updated_at)));
      o.recovery = s.recovery_score; if (s.hrv_rmssd_milli != null) o.hrv = Math.round(s.hrv_rmssd_milli); o.rhr = s.resting_heart_rate; });
    (sl.records || []).filter(x => !x.nap).forEach(x => { const st = (x.score || {}).stage_summary || {}, o = D(day(new Date(x.end)));
      const ms = (st.total_light_sleep_time_milli || 0) + (st.total_slow_wave_sleep_time_milli || 0) + (st.total_rem_sleep_time_milli || 0);
      if (ms) o.sleepMin = Math.round(ms / 60000); if ((x.score || {}).sleep_performance_percentage != null) o.sleepScore = x.score.sleep_performance_percentage; });
    (cy.records || []).forEach(x => { if (x.score && x.score.strain != null) D(day(new Date(x.start))).strain = Math.round(x.score.strain * 10) / 10; });
  } else if (p === 'withings') {
    const r = await fetch('https://wbsapi.withings.net/measure', { method: 'POST', headers: { Authorization: 'Bearer ' + tok },
      body: new URLSearchParams({ action: 'getmeas', meastypes: '1,5,6,8,76,77,88,170', category: '1', startdate: String(Math.floor(start / 1000)), enddate: String(Math.floor(end / 1000)) }) });
    const j = await r.json(); if (j.status === 401) { const e = new Error('unauthorized'); e.code = 401; throw e; }
    if (j.status !== 0) throw new Error('withings measure ' + j.status);
    const M = { 1: 'weight', 6: 'fat', 76: 'muscle', 77: 'water', 88: 'bone', 170: 'visceral', 5: 'ffm' };
    (j.body.measuregrps || []).sort((a, b) => a.date - b.date).forEach(g => { const o = D(day(new Date(g.date * 1000)));
      g.measures.forEach(m => { const k = M[m.type]; if (k) o[k] = Math.round(m.value * Math.pow(10, m.unit) * 10) / 10; }); });
  }
  return Object.values(out).sort((a, b) => a.day < b.day ? -1 : 1);
}

module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x'), a = u.searchParams.get('a') || 'status', p = u.searchParams.get('p');
  res.setHeader('Cache-Control', 'no-store');
  const json = (code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  try {
    if (a === 'status') {
      const c = cookies(req);
      return json(200, Object.fromEntries(Object.keys(P).map(k => [k, { name: P[k].name, configured: configured(k), connected: !!(c['w_' + k] && configured(k) && dec(k, c['w_' + k])) }])));
    }
    if (!P[p]) return json(400, { error: 'provider sconosciuto' });
    if (!configured(p)) return json(400, { error: `${P[p].name} non è ancora attivato: mancano ${P[p].env}_CLIENT_ID e ${P[p].env}_CLIENT_SECRET su Vercel.` });
    if (a === 'connect') {
      const st = crypto.randomBytes(16).toString('hex'); setC(res, 'st_' + p, st, 600);
      const q = new URLSearchParams({ response_type: 'code', client_id: cred(p).id, redirect_uri: redirectUri(req, p), scope: P[p].scope, state: st });
      res.statusCode = 302; res.setHeader('Location', P[p].auth + '?' + q); return res.end();
    }
    if (a === 'callback') {
      const back = m => { res.statusCode = 302; res.setHeader('Location', '/?m=' + encodeURIComponent(m) + '#dispositivi'); res.end(); };
      if (u.searchParams.get('error')) return back(`${P[p].name}: accesso negato (${u.searchParams.get('error')}).`);
      if (!u.searchParams.get('state') || u.searchParams.get('state') !== cookies(req)['st_' + p]) return back(`${P[p].name}: sessione scaduta, riprova a collegare.`);
      const t = await tokenReq(p, { grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: redirectUri(req, p) });
      store(res, p, t); setC(res, 'st_' + p, '', 0);
      return back(`${P[p].name} collegato.`);
    }
    if (a === 'data') {
      const tok = await access(req, res, p); if (!tok) return json(401, { error: 'non collegato' });
      try { return json(200, { provider: p, days: await pull(p, tok, Math.min(+u.searchParams.get('days') || 30, 120)) }); }
      catch (e) { if (e.code === 401) { setC(res, 'w_' + p, '', 0); return json(401, { error: 'autorizzazione scaduta, ricollega' }); } throw e; }
    }
    if (a === 'disconnect') { setC(res, 'w_' + p, '', 0); return json(200, { ok: true }); }
    return json(400, { error: 'azione sconosciuta' });
  } catch (e) { console.error('[wear]', p, a, e.message); return json(500, { error: e.message }); }
};
