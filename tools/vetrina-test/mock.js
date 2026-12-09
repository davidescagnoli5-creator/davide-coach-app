// Finto Supabase (REST, auth, storage, funzione greviews) sopra un Postgres VERO con RLS vere, + finto Google.
require('pg').types.setTypeParser(20, v => parseInt(v, 10)); require('pg').types.setTypeParser(1700, v => parseFloat(v));
const http = require('http'), fs = require('fs'), path = require('path'), { Pool } = require('pg');
const pool = new Pool({ host: '/tmp/pg', port: 5499, user: 'postgres', database: 'postgres', max: 8 });
const PORT = 54321, FILES = '/tmp/t/files'; fs.mkdirSync(FILES, { recursive: true });
const KEY = 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ', SERVICE = 'service-key';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub, role = 'authenticated') => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role, exp: Math.floor(Date.now() / 1000) + 86400, aud: 'authenticated', email: sub.slice(0, 4) + '@t.it' })}.sig`;
exports.jwt = jwt;
function who(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || req.headers.apikey || '';
  if (t === SERVICE) return { role: 'service_role' };
  if (t.split('.').length === 3) { try { const p = JSON.parse(Buffer.from(t.split('.')[1], 'base64url')); if (p.sub) return { role: 'authenticated', uid: p.sub }; } catch (e) {} }
  return { role: 'anon' };
}
async function tx(w, fn) {
  const c = await pool.connect();
  try { await c.query('begin'); await c.query(`set local role ${w.role}`); if (w.uid) await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [w.uid]); const r = await fn(c); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
const body = req => new Promise(ok => { const a = []; req.on('data', d => a.push(d)); req.on('end', () => ok(Buffer.concat(a))); });
const send = (res, s, o, h = {}) => { res.writeHead(s, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', ...h }); res.end(typeof o === 'string' || Buffer.isBuffer(o) ? o : JSON.stringify(o)); };
const id = s => '"' + String(s).replace(/"/g, '') + '"';
let TABLES = null;
async function cols(t) { if (!TABLES) { const r = await pool.query(`select table_name, json_object_agg(column_name, data_type) c from information_schema.columns where table_schema='public' group by 1`); TABLES = {}; r.rows.forEach(x => TABLES[x.table_name] = x.c); } return TABLES[t]; }
function where(q, C, P) {
  const W = [];
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k) || !C[k]) continue;
    const m = v.match(/^(not\.)?(eq|neq|gt|gte|lt|lte|in|is|ilike|like|cs)\.(.*)$/s); if (!m) continue;
    const [, not, op, val] = m; let s;
    if (op === 'in') { const arr = val.replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/^"|"$/g, '')); P.push(arr); s = `${id(k)}::text = any($${P.length}::text[])`; }
    else if (op === 'is') s = `${id(k)} is ${val === 'null' ? 'null' : val}`;
    else { P.push(val); const o = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', ilike: 'ilike', like: 'like' }[op]; s = `${id(k)}::text ${o} $${P.length}::text`; if (/^(gt|gte|lt|lte)$/.test(op)) s = `${id(k)} ${o} $${P.length}::${C[k] === 'date' ? 'date' : C[k].includes('timestamp') ? 'timestamptz' : 'numeric'}`; }
    W.push(not ? `not (${s})` : s);
  }
  return W.length ? ' where ' + W.join(' and ') : '';
}
function tail(q) {
  let s = ''; const o = q.get('order'); if (o) s += ' order by ' + o.split(',').map(x => { const [c, d, n] = x.split('.'); return `${id(c)} ${d === 'desc' ? 'desc' : 'asc'}${n === 'nullslast' ? ' nulls last' : n === 'nullsfirst' ? ' nulls first' : ''}`; }).join(',');
  if (q.get('limit')) s += ' limit ' + (+q.get('limit')); if (q.get('offset')) s += ' offset ' + (+q.get('offset')); return s;
}
async function rest(req, res, url) {
  const w = who(req), name = url.pathname.replace('/rest/v1/', ''), q = url.searchParams;
  const single = /vnd\.pgrst\.object/.test(req.headers.accept || '');
  const out = rows => { if (single) { if (rows.length !== 1) return send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }); return send(res, 200, rows[0]); } send(res, 200, rows); };
  try {
    if (name.startsWith('rpc/')) {
      const fn = name.slice(4), b = JSON.parse((await body(req)).toString() || '{}');
      const ex = await pool.query(`select p.proname, pg_get_function_identity_arguments(p.oid) a from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname=$1`, [fn]);
      if (!ex.rows.length) return send(res, 404, { code: 'PGRST202', message: 'Could not find the function public.' + fn + ' in the schema cache' });
      const keys = Object.keys(b); const P = keys.map(k => Array.isArray(b[k]) ? b[k] : b[k] === null ? null : typeof b[k] === 'object' ? JSON.stringify(b[k]) : b[k]);
      const r = await tx(w, c => c.query(`select public.${id(fn)}(${keys.map((k, i) => `${k} => $${i + 1}`).join(',')}) as r`, P));
      return send(res, 200, JSON.stringify(r.rows[0].r === undefined ? null : r.rows[0].r));
    }
    const C = await cols(name); if (!C) return send(res, 200, req.method === 'GET' ? [] : null);
    const P = [];
    if (req.method === 'GET' || req.method === 'HEAD') { const r = await tx(w, c => c.query(`select * from public.${id(name)}${where(q, C, P)}${tail(q)}`, P)); return out(r.rows); }
    if (req.method === 'DELETE') { const r = await tx(w, c => c.query(`delete from public.${id(name)}${where(q, C, P)} returning *`, P)); return send(res, 200, /return=representation/.test(req.headers.prefer || '') ? r.rows : ''); }
    const b = JSON.parse((await body(req)).toString() || '{}'); const rows = Array.isArray(b) ? b : [b];
    if (req.method === 'PATCH') { const ks = Object.keys(rows[0]).filter(k => C[k]); const set = ks.map(k => { P.push(val(rows[0][k], C[k])); return `${id(k)} = $${P.length}`; }).join(','); const r = await tx(w, c => c.query(`update public.${id(name)} set ${set}${where(q, C, P)} returning *`, P)); return out(r.rows); }
    if (req.method === 'POST') {
      const up = /merge-duplicates/.test(req.headers.prefer || ''), oc = q.get('on_conflict');
      const r = await tx(w, async c => { const all = []; for (const row of rows) { const ks = Object.keys(row).filter(k => C[k]); const PP = ks.map(k => val(row[k], C[k]));
        let s = `insert into public.${id(name)} (${ks.map(id).join(',')}) values (${ks.map((_, i) => `$${i + 1}`).join(',')})`;
        if (up) { const keys = oc ? oc.split(',') : (await c.query(`select a.attname from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey) where i.indrelid=$1::regclass and i.indisprimary`, ['public.' + name])).rows.map(x => x.attname);
          const upd = ks.filter(k => !keys.includes(k)); s += ` on conflict (${keys.map(id).join(',')}) do ${upd.length ? 'update set ' + upd.map(k => `${id(k)} = excluded.${id(k)}`).join(',') : 'nothing'}`; }
        const x = await c.query(s + ' returning *', PP); all.push(...x.rows); } return all; });
      return single ? out(r) : send(res, 201, /return=representation/.test(req.headers.prefer || '') ? r : '');
    }
  } catch (e) { return send(res, e.code === '42501' ? 403 : 400, { code: e.code, message: e.message, details: e.detail || null, hint: null }); }
}
const val = (v, t) => v === null || v === undefined ? null : (t === 'jsonb' || t === 'json') ? JSON.stringify(v) : Array.isArray(v) ? v : (typeof v === 'object' ? JSON.stringify(v) : v);
async function storage(req, res, url) {
  const w = who(req); let p = decodeURIComponent(url.pathname.replace('/storage/v1/object/', ''));
  try {
    if (p.startsWith('public/')) { const [bk, ...rest] = p.slice(7).split('/'); const b = await pool.query('select public from storage.buckets where id=$1', [bk]); const f = path.join(FILES, bk, rest.join('/'));
      if (!b.rows[0]?.public || !fs.existsSync(f)) return send(res, 404, { error: 'not found' }); return send(res, 200, fs.readFileSync(f), { 'content-type': 'image/jpeg' }); }
    if (p.startsWith('sign/')) { const [bk, ...rest] = p.slice(5).split('/');
      if (req.method === 'GET') { const f = path.join(FILES, bk, rest.join('/')); if (!fs.existsSync(f)) return send(res, 404, {}); return send(res, 200, fs.readFileSync(f), { 'content-type': 'image/jpeg' }); }
      const b = JSON.parse((await body(req)).toString()); const paths = b.paths || [rest.join('/')];
      const ok = await tx(w, c => c.query('select name from storage.objects where bucket_id=$1 and name = any($2)', [bk, paths]));
      const okN = ok.rows.map(r => r.name); const r = paths.map(x => okN.includes(x) ? { path: x, signedURL: `/object/sign/${bk}/${x}?token=t`, error: null } : { path: x, signedURL: null, error: 'Either the object does not exist or you do not have access to it' });
      return send(res, 200, b.paths ? r : { signedURL: r[0].signedURL });
    }
    if (p.startsWith('authenticated/')) p = p.slice(14);
    const [bk, ...rest] = p.split('/'); const name = rest.join('/');
    if (req.method === 'DELETE') { const b = JSON.parse((await body(req)).toString()); const r = await tx(w, c => c.query('delete from storage.objects where bucket_id=$1 and name = any($2) returning name', [bk, b.prefixes]));
      r.rows.forEach(x => { try { fs.unlinkSync(path.join(FILES, bk, x.name)); } catch (e) {} }); return send(res, 200, r.rows.map(x => ({ name: x.name }))); }
    if (req.method === 'POST' || req.method === 'PUT') { let data = await body(req); const ct = req.headers['content-type'] || ''; if (/multipart\/form-data/.test(ct)) { const fd = await new Response(data, { headers: { 'content-type': ct } }).formData(); for (const [k, v] of fd) if (typeof v !== 'string') data = Buffer.from(await v.arrayBuffer()); }
      await tx(w, c => c.query('insert into storage.objects (bucket_id, name, owner) values ($1,$2,$3)', [bk, name, w.uid || null]));
      const f = path.join(FILES, bk, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); return send(res, 200, { Key: `${bk}/${name}`, Id: name }); }
    if (req.method === 'GET') { const r = await tx(w, c => c.query('select name from storage.objects where bucket_id=$1 and name=$2', [bk, name])); if (!r.rows.length) return send(res, 400, { error: 'not found', statusCode: '404' });
      return send(res, 200, fs.readFileSync(path.join(FILES, bk, name)), { 'content-type': 'image/jpeg' }); }
  } catch (e) { return send(res, 400, { statusCode: '403', error: 'Unauthorized', message: e.message }); }
}
// ---------- finto Google ----------
const GOOGLE = { calls: [], places: [
  { id: 'ChIJplace123456789', displayName: { text: 'Studio Test Coach' }, formattedAddress: 'Via Roma 1, Milano', rating: 4.8, userRatingCount: 57, googleMapsUri: 'https://maps.google.com/?cid=1' }],
  reviews: Array.from({ length: 5 }, (_, i) => ({ rating: 5 - (i % 2), relativePublishTimeDescription: `${i + 1} settimane fa`, text: { text: `Recensione Places numero ${i + 1}: coach preparatissimo.` }, authorAttribution: { displayName: `Autore ${i + 1}`, uri: 'https://www.google.com/maps/contrib/' + i, photoUri: '' }, publishTime: '2026-11-0' + (i + 1) + 'T10:00:00Z' })),
  gbp: Array.from({ length: 63 }, (_, i) => ({ reviewId: 'r' + i, name: 'accounts/1/locations/9/reviews/r' + i, reviewer: { displayName: i === 3 ? '' : 'Cliente GBP ' + i, isAnonymous: i === 3, profilePhotoUrl: '' }, starRating: ['FIVE', 'FOUR', 'FIVE', 'THREE'][i % 4], comment: 'Testo GBP ' + i, createTime: new Date(Date.UTC(2026, 10, 30) - i * 864e5).toISOString(), updateTime: new Date(Date.UTC(2026, 10, 30) - i * 864e5).toISOString(), ...(i === 0 ? { reviewReply: { comment: 'Grazie!' } } : {}) })),
  gbpForbidden: false, badKey: false };
exports.GOOGLE = GOOGLE;
async function google(req, res, url) {
  const p = url.pathname.replace('/g', ''); GOOGLE.calls.push(req.method + ' ' + p + url.search);
  const key = req.headers['x-goog-api-key'];
  if (p.startsWith('/places')) {
    if (!key || GOOGLE.badKey) return send(res, 400, { error: { message: 'API key not valid. Please pass a valid API key.' } });
    if (p === '/places:searchText') { const b = JSON.parse((await body(req)).toString()); if (!req.headers['x-goog-fieldmask']) return send(res, 400, { error: { message: 'FieldMask is required' } }); return send(res, 200, { places: /nessun/.test(b.textQuery) ? [] : GOOGLE.places }); }
    const pid = decodeURIComponent(p.split('/')[2]); const pl = GOOGLE.places.find(x => x.id === pid); if (!pl) return send(res, 404, { error: { message: 'Not found' } });
    const mask = req.headers['x-goog-fieldmask'] || ''; return send(res, 200, { ...pl, ...(mask.includes('reviews') ? { reviews: GOOGLE.reviews } : {}) });
  }
  if (p === '/token') { const b = new URLSearchParams((await body(req)).toString()); if (b.get('grant_type') === 'authorization_code') return send(res, b.get('code') === 'good' ? 200 : 400, b.get('code') === 'good' ? { access_token: 'at1', refresh_token: 'rt1', expires_in: 3600 } : { error: 'invalid_grant' }); return send(res, 200, { access_token: 'at2', expires_in: 3600 }); }
  if (req.headers.authorization !== 'Bearer at1' && req.headers.authorization !== 'Bearer at2') return send(res, 401, { error: { message: 'unauth' } });
  if (GOOGLE.gbpForbidden) return send(res, 403, { error: { message: 'Google My Business API has not been used in project 1 before or it is disabled.', status: 'PERMISSION_DENIED' } });
  if (p === '/acc/accounts') return send(res, 200, { accounts: [{ name: 'accounts/1', accountName: 'Test' }] });
  if (p === '/info/accounts/1/locations') return send(res, 200, { locations: [{ name: 'locations/9', title: 'Studio Test Coach', metadata: { placeId: 'ChIJplace123456789', mapsUri: 'https://maps.google.com/?cid=1' }, storefrontAddress: { addressLines: ['Via Roma 1'], locality: 'Milano' } }, { name: 'locations/10', title: 'Seconda sede', metadata: { placeId: 'ChIJother' } }] });
  if (p === '/v4/accounts/1/locations/9/reviews') { const pt = +(url.searchParams.get('pageToken') || 0), ps = +url.searchParams.get('pageSize'); const sl = GOOGLE.gbp.slice(pt, pt + ps);
    return send(res, 200, { reviews: sl, averageRating: 4.6, totalReviewCount: GOOGLE.gbp.length, ...(pt + ps < GOOGLE.gbp.length ? { nextPageToken: String(pt + ps) } : {}) }); }
  return send(res, 404, { error: { message: 'no route ' + p } });
}
// ---------- funzione greviews (codice vero, impacchettato con esbuild) ----------
let handler = null;
async function loadFn() {
  Object.assign(process.env, { SUPABASE_URL: 'http://localhost:' + PORT, SUPABASE_SERVICE_ROLE_KEY: SERVICE, SUPABASE_ANON_KEY: KEY, GREVIEWS_FN_URL: 'http://localhost:' + PORT + '/functions/v1/greviews',
    PLACES_API: `http://localhost:${PORT}/g/places`.replace(/\/places$/, '') , GBP_ACC_API: `http://localhost:${PORT}/g/acc`, GBP_INFO_API: `http://localhost:${PORT}/g/info`, GBP_V4_API: `http://localhost:${PORT}/g/v4`, GOOGLE_OAUTH_TOKEN: `http://localhost:${PORT}/g/token` });
  process.env.PLACES_API = `http://localhost:${PORT}/g`;
  global.Deno = { env: { get: k => process.env[k] }, serve: h => { handler = h; } };
  require('esbuild').buildSync({ entryPoints: ['/home/user/davide-coach-app/supabase/functions/greviews/index.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: '/tmp/t/greviews.cjs', alias: { 'npm:@supabase/supabase-js@2': '@supabase/supabase-js' }, nodePaths: ['/tmp/t/node_modules'], logLevel: 'error' });
  delete require.cache['/tmp/t/greviews.cjs']; require('/tmp/t/greviews.cjs');
}
const origFetch = global.fetch;
global.fetch = (u, init) => { const s = String(u instanceof Request ? u.url : u); if (s.startsWith('https://oauth2.googleapis.com/revoke')) { GOOGLE.calls.push('revoke'); return Promise.resolve(new Response('{}')); } return origFetch(u, init); };
async function fnCall(req, res, url) {
  const b = await body(req); const r = new Request('http://localhost' + url.pathname + url.search, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : b });
  const out = await handler(r); const h = {}; out.headers.forEach((v, k) => h[k] = v); res.writeHead(out.status, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', ...h }); res.end(Buffer.from(await out.arrayBuffer()));
}
exports.start = async () => { await loadFn(); return new Promise(ok => { const srv = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 200, '');
  if (url.pathname.startsWith('/rest/v1/')) return rest(req, res, url);
  if (url.pathname.startsWith('/storage/v1/object/')) return storage(req, res, url);
  if (url.pathname === '/functions/v1/greviews') return fnCall(req, res, url);
  if (url.pathname.startsWith('/functions/v1/')) return send(res, 200, {});
  if (url.pathname.startsWith('/g/')) return google(req, res, url);
  if (url.pathname === '/auth/v1/user') { const w = who(req); return w.uid ? send(res, 200, { id: w.uid, aud: 'authenticated', role: 'authenticated', email: w.uid.slice(0, 4) + '@t.it' }) : send(res, 401, { message: 'invalid' }); }
  if (url.pathname.startsWith('/auth/v1/')) return send(res, 200, {});
  if (url.pathname.startsWith('/realtime')) return send(res, 404, {});
  send(res, 404, { message: 'mock: ' + url.pathname });
}).listen(PORT, () => ok(srv)); }); };
exports.pool = pool; exports.SERVICE = SERVICE; exports.KEY = KEY;
