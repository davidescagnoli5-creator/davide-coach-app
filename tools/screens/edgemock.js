// Esegue davvero una Edge Function (TypeScript del repo) con database e invii finti: usato da push-rispondi.js.
// load(file, DB) → { call(body, headers), sent } ; sent = invii Web Push e chiamate fetch (FCM).
const fs = require('fs'), path = require('path');
exports.load = (file, DB, o = {}) => {
  const sent = [], ts = v => /^\d{4}-/.test(String(v)) ? Date.parse(v) : v, get = (x, k) => k.split('->').reduce((a, b) => a && a[b.replace(/^>/, '')], x); let handler = null;
  const from = t => { let R = (DB[t] = DB[t] || []).slice(), up = null, single = false, cnt = false, wr = null; const f = g => { R = R.filter(g); return api; };
    const api = { select: (c, q) => { if (q && q.count) cnt = true; return api; }, eq: (k, v) => f(x => get(x, k) === v), not: (k, op, v) => f(x => (v === null ? get(x, k) != null : get(x, k) !== v)), neq: (k, v) => f(x => x[k] !== v),
      lt: (k, v) => f(x => ts(x[k]) < ts(v)), gt: (k, v) => f(x => ts(x[k]) > ts(v)), gte: (k, v) => f(x => ts(x[k]) >= ts(v)), lte: (k, v) => f(x => ts(x[k]) <= ts(v)), is: (k, v) => f(x => (x[k] == null) === (v === null)), in: (k, v) => f(x => v.includes(x[k])), or: () => api,
      order: (k, q) => { R.sort((a, b) => (ts(a[k]) < ts(b[k]) ? -1 : 1) * (q && q.ascending === false ? -1 : 1)); return api; }, limit: n => { R = R.slice(0, n); return api; }, maybeSingle: () => { single = true; return api; }, single: () => { single = true; return api; },
      insert: x => { const A = [].concat(x); if (o.missing && o.missing.includes(t)) up = { data: null, error: { message: 'relation does not exist' } };
        else if (t === 'push_log' && DB[t].some(y => y.k === A[0].k)) up = { data: null, error: { message: 'dup' } }; else { A.forEach(y => { const z = Object.assign({ created_at: new Date().toISOString() }, t === 'push_actions' ? { tok: '11111111-1111-4111-8111-' + String(DB[t].length + 1).padStart(12, '0') } : {}, y); DB[t].push(z); R = [z]; }); } return api; },
      update: x => { wr = x; return api; }, delete: () => { wr = 'del'; return api; },
      upsert: (x, q) => { const key = y => (q && q.onConflict ? q.onConflict.split(',') : ['user_id']).map(k => y[k]).join('|'); R = [].concat(x).filter(y => { const old = DB[t].find(z => key(z) === key(y)); if (old) { if (!(q && q.ignoreDuplicates)) Object.assign(old, y); return false; } DB[t].push(Object.assign({ created_at: new Date().toISOString(), read_at: null }, y)); return true; }); return api; },
      then: (a, b) => { if (wr === 'del') DB[t] = DB[t].filter(x => !R.includes(x)); else if (wr) R.forEach(x => Object.assign(x, wr)); return Promise.resolve(up || (o.missing && o.missing.includes(t) ? { data: null, error: { message: 'relation does not exist' } } : { data: single ? R[0] || null : R, count: cnt ? R.length : null, error: null })).then(a, b); } }; return api; };
  const src = (o.src || fs.readFileSync(path.join(__dirname, '../../', file), 'utf8')).replace(/^import .*$/gm, ''), js = require('module').stripTypeScriptTypes(src);
  const web = { setVapidDetails() {}, sendNotification: async (s, d) => { sent.push({ to: s.endpoint, web: JSON.parse(d) }); } };
  const F = async (u, q) => { if (/oauth2/.test(u)) return new Response('{"access_token":"x","expires_in":3000}'); if (/fcm\.googleapis/.test(u)) { const m = JSON.parse(q.body).message; sent.push({ to: m.token, fcm: m, size: q.body.length }); return new Response('{}'); } return new Response('{}'); };
  const cry = { subtle: { importKey: async () => 1, sign: async () => new ArrayBuffer(4) }, randomUUID: () => require('crypto').randomUUID() };
  if (o.signals) new Function(fs.readFileSync(path.join(__dirname, '../../supabase/functions/notify/signals.js'), 'utf8')).call(globalThis);
  new Function('createClient', 'webpush', 'Deno', 'fetch', 'crypto', js)(() => ({ from, auth: {}, rpc: async (n, a) => o.rpc && o.rpc[n] ? o.rpc[n](a) : { data: null, error: { message: 'function does not exist' } } }), web, { env: { get: k => /^VAPID/.test(k) ? 'x' : 'http://x' }, serve: h => { handler = h; } }, F, cry);
  return { sent, call: async (body, headers) => (await handler(new Request('http://x', { method: 'POST', headers: headers || {}, body: JSON.stringify(body) }))).json() };
};
