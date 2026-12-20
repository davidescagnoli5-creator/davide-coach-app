// Funzione gcal r241 (calendario del cliente nei due sensi) con Google e Supabase finti: node tools/gcal/clients.test.mjs
import { execSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 300) : '')); if (!c) fail++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gcalt-'));
const src = fs.readFileSync(path.join(root, 'supabase/functions/gcal/index.ts'), 'utf8').replace("'npm:@supabase/supabase-js@2'", JSON.stringify(pathToFileURL(path.join(here, 'sbmock.mjs')).href));
fs.writeFileSync(path.join(tmp, 'g.ts'), src);
execSync(`npx -y esbuild ${path.join(tmp, 'g.ts')} --format=esm --platform=neutral --outfile=${path.join(tmp, 'g.mjs')}`, { stdio: 'pipe' });
const M = await import(pathToFileURL(path.join(here, 'sbmock.mjs')).href); const { T, setUser } = M;
const PRO = 'p1', CLI = 'c1', OTHER = 'c2', PRO2 = 'p2';
Object.assign(T, { profiles: [{ id: PRO, role: 'pro', name: 'Davide' }, { id: PRO2, role: 'pro', name: 'Altro' }, { id: CLI, role: 'client', name: 'Mario Rossi', pro_id: PRO }, { id: OTHER, role: 'client', name: 'Luca', pro_id: PRO2 }],
  push_cfg: [{ k: 'gcal_client_id', v: 'x.apps.googleusercontent.com' }, { k: 'gcal_client_secret', v: 'segretissimo' }, { k: 'gcal_key', v: 'k' }],
  gcal_links: [], gcal_busy: [], gcal_calendars: [], client_cal: [{ client_id: CLI, level: 'full', ai: true, coach_edit: false, events: [] }], client_cal_adds: [], notifications: [], appointments: [] });
setUser('tp', PRO); setUser('tc', CLI); setUser('tp2', PRO2);
// Google finto
const GEV = new Map(); let gid = 0; const pushes = [];
const day = new Date(); day.setHours(12, 0, 0, 0); const at = (h, m = 0) => { const x = new Date(day); x.setHours(h, m, 0, 0); return x.toISOString(); };
GEV.set('e1', { id: 'e1', etag: '1', summary: 'Riunione', start: { dateTime: at(9) }, end: { dateTime: at(12) }, status: 'confirmed' });
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a' })[k] }, serve: h => { globalThis.__h = h; } };
globalThis.fetch = async (u, init = {}) => {
  u = String(u); const meth = (init.method || 'GET').toUpperCase(); const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  if (u.includes('/functions/v1/push')) { pushes.push(JSON.parse(init.body)); return J({ ok: true }); }
  if (u.includes('oauth2.googleapis.com/token')) return J({ access_token: 'at', expires_in: 3600 });
  const p = u.replace('https://www.googleapis.com/calendar/v3', '');
  if (p.startsWith('/users/me/calendarList')) return J({ items: [{ id: 'mario@gmail.com', summary: 'Mario', primary: true, accessRole: 'owner', backgroundColor: '#039be5' }] });
  if (p.startsWith('/colors')) return J({ event: {}, calendar: {} });
  if (/\/events\/watch/.test(p)) return J({ resourceId: 'r1', expiration: String(Date.now() + 6 * 864e5) });
  if (p.startsWith('/channels/stop')) return J({});
  const m = p.match(/^\/calendars\/([^/]+)\/events(?:\/([^/?]+))?/);
  if (m) { const id = m[2] && decodeURIComponent(m[2]);
    if (meth === 'GET' && !id) return J({ items: [...GEV.values()], nextSyncToken: 'st' });
    if (meth === 'GET') return GEV.has(id) ? J(GEV.get(id)) : J({}, 404);
    if (meth === 'POST') { const e = { id: 'n' + (++gid), etag: 'e', status: 'confirmed', ...JSON.parse(init.body) }; GEV.set(e.id, e); return J(e); }
    if (meth === 'PATCH') { if (!GEV.has(id)) return J({}, 404); Object.assign(GEV.get(id), JSON.parse(init.body)); return J(GEV.get(id)); }
    if (meth === 'DELETE') { GEV.delete(id); return new Response(null, { status: 204 }); } }
  return J({ error: 'non previsto ' + meth + ' ' + p }, 500);
};
await import(pathToFileURL(path.join(tmp, 'g.mjs')).href + '?x=' + Date.now());
const call = async (token, body) => { const r = await globalThis.__h(new Request('https://f.test/gcal', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body) })); return { s: r.status, j: await r.json() }; };

// 1) il cliente usa la funzione per sé (prima: "accedi come coach")
let r = await call('tc', { action: 'status' }); ok(r.s === 200 && r.j.connected === false && r.j.configured === true, 'cliente: stato del suo Google (non più rifiutato)', r);
r = await call('tc', { action: 'auth_url', origin: 'https://app.test' }); ok(r.s === 200 && /accounts\.google\.com/.test(r.j.url || ''), 'cliente: link di collegamento a Google', r);
// simulo il collegamento completato del cliente
T.gcal_links.push({ pro_id: CLI, refresh_token: 'rt', access_token: 'at', expires_at: new Date(Date.now() + 3600e3).toISOString(), calendar_id: 'primary', email: 'mario@gmail.com', error: '' });
r = await call('tc', { action: 'events', timeMin: at(0), timeMax: at(23) }); ok(r.s === 200 && r.j.events.some(e => e.summary === 'Riunione'), 'cliente: legge i suoi eventi Google', r);
// 2) coach senza permesso
r = await call('tp', { action: 'status', client_id: CLI }); ok(r.s === 200 && r.j.connected === true && r.j.allowed === false, 'coach: vede che il cliente ha Google ma non il permesso', r);
r = await call('tp', { action: 'events', client_id: CLI }); ok(r.s === 403, 'coach: senza permesso non legge/modifica il Google del cliente', r);
// 3) estranei
r = await call('tp2', { action: 'status', client_id: CLI }); ok(r.s === 403, 'altro coach: rifiutato (non è suo cliente)', r);
r = await call('tc', { action: 'events', client_id: OTHER }); ok(r.s === 403, 'cliente che finge di essere coach: rifiutato', r);
// 4) permesso dato
T.client_cal[0].coach_edit = true;
r = await call('tp', { action: 'events', client_id: CLI, timeMin: at(0), timeMax: at(23) }); ok(r.s === 200 && r.j.events.length === 1, 'coach con permesso: legge il Google del cliente', r);
r = await call('tp', { action: 'event_create', client_id: CLI, by: 'ai', kind: 'train', calendarId: 'mario@gmail.com', event: { summary: 'Allenamento', start: at(18), end: at(19), timeZone: 'Europe/Rome' } });
const ne = r.j.event || {}; const g1 = GEV.get(ne.id) || {};
ok(r.s === 200 && g1.extendedProperties?.private?.dcBy === 'ai' && g1.extendedProperties.private.dcPro === PRO, 'coach: evento creato su Google del cliente, marcato AI + coach', r);
ok(T.client_cal_adds.some(a => a.gcal_id === ne.id && a.made_by === 'ai' && a.kind === 'train' && a.client_id === CLI), 'registro impegni Meridian aggiornato', T.client_cal_adds);
ok(T.notifications.some(n => n.user_id === CLI && /Davide \(con l'AI\) ha aggiunto «Allenamento»/.test(n.body) && n.url === '/#agenda'), 'avviso al cliente: aggiunto', T.notifications);
ok(pushes.length === 1 && pushes[0].t === 'notifications', 'push inviato al cliente', pushes);
r = await call('tp', { action: 'event_patch', client_id: CLI, calendarId: 'mario@gmail.com', eventId: 'e1', event: { start: at(10), end: at(13), timeZone: 'Europe/Rome' } });
ok(r.s === 200 && GEV.get('e1').start.dateTime === at(10) && T.notifications.some(n => /ha modificato «Riunione»/.test(n.body)), 'coach: sposta un impegno del cliente e il cliente è avvisato', r);
r = await call('tp', { action: 'event_delete', client_id: CLI, calendarId: 'mario@gmail.com', eventId: ne.id, summary: 'Allenamento' });
ok(r.s === 200 && !GEV.has(ne.id) && T.client_cal_adds.find(a => a.gcal_id === ne.id).status === 'cancelled' && T.notifications.some(n => /ha tolto «Allenamento»/.test(n.body)), 'coach: toglie l\'impegno, registro annullato, avviso', r);
// 5) sincronizzazione lato server → client_cal sempre aggiornato
r = await call('tp', { action: 'sync', client_id: CLI }); const cc = T.client_cal[0];
ok(r.s === 200 && cc.src === 'google' && cc.events.some(e => e.t === 'Riunione') && cc.synced_at, 'sync: agenda condivisa aggiornata dal server (non serve aprire l\'app)', cc);
T.client_cal[0].level = 'off'; T.client_cal[0].events = []; await call('tc', { action: 'sync' }); ok(T.client_cal[0].events.length === 0, 'sync: con "Non condividere" il server non scrive nulla', T.client_cal[0]);
// 6) il coach sul proprio calendario come prima
r = await call('tp', { action: 'status' }); ok(r.s === 200 && r.j.connected === false && 'admin' in r.j, 'coach: stato del proprio Google invariato', r);
r = await call('tc', { action: 'setup', client_id: undefined, client_secret: 'x' }); ok(r.s === 403, 'cliente: non può configurare le chiavi Google', r);
const v = await globalThis.__h(new Request('https://f.test/gcal?v=1')); const vj = await v.json(); ok(/r241/.test(vj.version) && vj.clients === true, 'versione r241', vj);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `\n${fail} ERRORI` : '\nTutto ok'); process.exit(fail ? 1 : 0);
