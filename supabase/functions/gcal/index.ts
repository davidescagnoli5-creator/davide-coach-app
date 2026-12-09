// Edge Function "gcal" (verify_jwt: false): Agenda ↔ Google Calendar nei due sensi.
// GET  ?code=&state=            ritorno dal consenso Google (state firmato con gcal_key)
// POST header X-Goog-Channel-*  notifica di Google: legge le novità del calendario del coach
// POST { action: 'status' | 'auth_url' | 'sync' | 'disconnect' | 'setup' }  dal coach (token Supabase)
// POST { action: 'push' | 'tick' } con header x-gcal-key  dal database (trigger su appointments, pg_cron)
// Credenziali dell'app Google: env GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET, oppure push_cfg gcal_client_id / gcal_client_secret.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/gcal';
const API = 'https://www.googleapis.com/calendar/v3';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const DAY = 864e5;

async function cfg() { const { data } = await db.from('push_cfg').select('k,v').in('k', ['gcal_client_id', 'gcal_client_secret', 'gcal_key', 'admin_id']); const C: Record<string, string> = {}; (data || []).forEach((r: any) => C[r.k] = r.v);
  C.id = Deno.env.get('GOOGLE_CLIENT_ID') || C.gcal_client_id || ''; C.secret = Deno.env.get('GOOGLE_CLIENT_SECRET') || C.gcal_client_secret || ''; return C; }
async function hmac(key: string, msg: string) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' } as any)[c]); }
const b64u = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' } as any)[c]);
const unb64u = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const page = (title: string, body: string, back = '') => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui;padding:32px;max-width:520px;margin:auto"><h2>${title}</h2><p>${body}</p>${back ? `<p><a href="${back}">Torna all'app</a></p><script>setTimeout(()=>location.href=${JSON.stringify(back)},1200)</script>` : ''}</body>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

async function userOf(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!tok) return null;
  const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + tok } }, auth: { persistSession: false } });
  const { data } = await u.auth.getUser(tok); if (!data?.user) return null;
  const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle(); return Object.assign(data.user, { pro: p?.role === 'pro' });
}
const isPro = async (id: string) => { const { data: p } = await db.from('profiles').select('role').eq('id', id).maybeSingle(); return p?.role === 'pro'; };

/* ---------- calendario completo (vista Agenda come Google Calendar) ----------
   L'API dà ancora la tavolozza classica (#9fe1e7…): la converto nei colori che Google mostra oggi (Pavone #039be5…). */
const CAL_NEW: Record<string, string> = { '#ac725e': '#795548', '#d06b64': '#e67c73', '#f83a22': '#d50000', '#fa573c': '#f4511e', '#ff7537': '#ef6c00', '#ffad46': '#f09300',
  '#42d692': '#009688', '#16a765': '#0b8043', '#7bd148': '#7cb342', '#b3dc6c': '#c0ca33', '#fbe983': '#e4c441', '#fad165': '#f6bf26', '#92e1c0': '#33b679', '#9fe1e7': '#039be5',
  '#9fc6e7': '#4285f4', '#4986e7': '#3f51b5', '#9a9cff': '#7986cb', '#b99aff': '#b39ddb', '#c2c2c2': '#616161', '#cabdbf': '#a79b8e', '#cca6ac': '#ad1457', '#f691b2': '#d81b60',
  '#cd74e6': '#8e24aa', '#a47ae2': '#9e69af' };
const EV_COL: [string, string, string][] = [['1', '#7986cb', 'Lavanda'], ['2', '#33b679', 'Salvia'], ['3', '#8e24aa', 'Uva'], ['4', '#e67c73', 'Fenicottero'], ['5', '#f6bf26', 'Banana'],
  ['6', '#f4511e', 'Mandarino'], ['7', '#039be5', 'Pavone'], ['8', '#616161', 'Grafite'], ['9', '#3f51b5', 'Mirtillo'], ['10', '#0b8043', 'Basilico'], ['11', '#d50000', 'Pomodoro']];
const calCol = (c: string) => { c = String(c || '').toLowerCase(); return CAL_NEW[c] || c || '#039be5'; };
const splitId = (v: string) => { const i = String(v || '').lastIndexOf('|'); return i < 0 ? ['primary', String(v)] : [v.slice(0, i), v.slice(i + 1)]; };
async function gCals(L: any, C: any) {
  const r = await g(L, C, '/users/me/calendarList?maxResults=250'); if (!r.ok) throw new Error('elenco calendari ' + r.status);
  return (r.j.items || []).filter((c: any) => !c.hidden && !c.deleted).map((c: any) => ({ id: c.id, title: c.summaryOverride || c.summary || c.id, color: calCol(c.backgroundColor),
    w: c.accessRole === 'owner' || c.accessRole === 'writer', main: !!c.primary, primary: !!c.primary, google: true, acc: L.email || '', sel: c.selected !== false }));
}
async function gRead(L: any, C: any, b: any) {
  const from = new Date(b.from || Date.now() - 60 * DAY), to = new Date(b.to || Date.now() + 180 * DAY);
  if (!(+to > +from) || +to - +from > 500 * DAY) throw new Error('intervallo non valido');
  const cals = await gCals(L, C), out: any[] = [];
  await Promise.all(cals.filter((c: any) => c.sel).map(async (c: any) => {
    let pageToken = '';
    for (let i = 0; i < 10; i++) {
      const q = new URLSearchParams({ singleEvents: 'true', maxResults: '2500', timeMin: from.toISOString(), timeMax: to.toISOString(), orderBy: 'startTime' }); if (pageToken) q.set('pageToken', pageToken);
      const r = await g(L, C, `/calendars/${encodeURIComponent(c.id)}/events?${q}`); if (!r.ok) { c.err = r.status; return; }
      for (const ev of r.j.items || []) {
        if (ev.status === 'cancelled' || ev.extendedProperties?.private?.dcApp) continue; // gli appuntamenti dell'app li disegna già l'app
        const ad = !ev.start?.dateTime, ec = ev.colorId && EV_COL.find(x => x[0] === ev.colorId);
        out.push({ id: c.id + '|' + ev.id, calId: c.id, s: ad ? ev.start.date : ev.start.dateTime, e: ad ? ev.end.date : ev.end.dateTime, allDay: ad, t: ev.summary || '(senza titolo)',
          loc: ev.location || '', notes: ev.description || '', rec: !!ev.recurringEventId, cal: c.title, colorKey: ec ? ec[0] : '', color: ec ? ec[1] : c.color, free: ev.transparency === 'transparent', link: ev.htmlLink || '' });
      }
      pageToken = r.j.nextPageToken || ''; if (!pageToken) break;
    }
  }));
  return { calendars: cals, events: out, email: L.email || '' };
}
function gBody(x: any) {
  const ev: any = {};
  if (x.title != null) ev.summary = String(x.title).slice(0, 500);
  if (x.loc != null) ev.location = String(x.loc); if (x.notes != null) ev.description = String(x.notes);
  if (x.s && x.e) { if (x.allDay) { ev.start = { date: String(x.s).slice(0, 10), dateTime: null }; ev.end = { date: String(x.e).slice(0, 10), dateTime: null }; }
    else { ev.start = { dateTime: new Date(x.s).toISOString(), date: null, timeZone: x.tz || 'Europe/Rome' }; ev.end = { dateTime: new Date(x.e).toISOString(), date: null, timeZone: x.tz || 'Europe/Rome' }; } }
  if (x.colorKey !== undefined) ev.colorId = x.colorKey ? String(x.colorKey) : null;
  return ev;
}
async function gSave(L: any, C: any, x: any) {
  if (!x || typeof x !== 'object') throw new Error('evento mancante');
  if (x.id) {
    let [cid, eid] = splitId(x.id); let moved = false;
    if (x.calId && x.calId !== cid) { // un altro calendario: Google sposta l'evento intero
      const m = await g(L, C, `/calendars/${encodeURIComponent(cid)}/events/${encodeURIComponent(eid)}/move?destination=${encodeURIComponent(x.calId)}`, { method: 'POST' });
      if (!m.ok) throw new Error('spostamento non riuscito (' + m.status + ')'); cid = x.calId; moved = true; }
    const r = await g(L, C, `/calendars/${encodeURIComponent(cid)}/events/${encodeURIComponent(eid)}`, { method: 'PATCH', body: JSON.stringify(gBody(x)) });
    if (!r.ok) throw new Error('Google ha risposto ' + r.status + (r.j?.error?.message ? ': ' + r.j.error.message : ''));
    return { evId: cid + '|' + r.j.id, moved };
  }
  const cid = x.calId || 'primary', body = gBody(x); if (!body.start) throw new Error('date mancanti');
  if (x.alarm) body.reminders = { useDefault: false, overrides: [{ method: 'popup', minutes: Math.max(0, Math.min(40320, +x.alarm || 0)) }] };
  const r = await g(L, C, `/calendars/${encodeURIComponent(cid)}/events`, { method: 'POST', body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Google ha risposto ' + r.status + (r.j?.error?.message ? ': ' + r.j.error.message : ''));
  return { evId: cid + '|' + r.j.id };
}
async function gDel(L: any, C: any, b: any) {
  const [cid, eid] = splitId(b.evId); const r = await g(L, C, `/calendars/${encodeURIComponent(cid)}/events/${encodeURIComponent(eid)}`, { method: 'DELETE' });
  if (!r.ok && r.status !== 410 && r.status !== 404) throw new Error('Google ha risposto ' + r.status); return { ok: true };
}

/* ---------- token Google ---------- */
async function token(L: any, C: any): Promise<string> {
  if (L.access_token && L.expires_at && Date.parse(L.expires_at) > Date.now() + 60e3) return L.access_token;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: C.id, client_secret: C.secret, refresh_token: L.refresh_token, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!r.ok) { await db.from('gcal_links').update({ error: 'Collegamento scaduto: ricollega Google Calendar (' + (j.error || r.status) + ')' }).eq('pro_id', L.pro_id); throw new Error('refresh ' + (j.error || r.status)); }
  L.access_token = j.access_token; L.expires_at = new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString();
  await db.from('gcal_links').update({ access_token: L.access_token, expires_at: L.expires_at }).eq('pro_id', L.pro_id); return L.access_token;
}
async function g(L: any, C: any, path: string, init: RequestInit = {}) {
  const t = await token(L, C); const r = await fetch(API + path, { ...init, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json', ...(init.headers || {}) } });
  const txt = await r.text(); let j: any = null; try { j = txt ? JSON.parse(txt) : null; } catch (_) { j = txt; } return { ok: r.ok, status: r.status, j };
}
const cal = (L: any) => encodeURIComponent(L.calendar_id || 'primary');

/* ---------- Google → app ---------- */
async function sync(L: any, C: any) {
  let pageToken = '', next = L.sync_token || '', full = !L.sync_token, n = 0;
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ singleEvents: 'true', showDeleted: 'true', maxResults: '250' });
    if (full) q.set('timeMin', new Date(Date.now() - 30 * DAY).toISOString()); else q.set('syncToken', L.sync_token);
    if (pageToken) q.set('pageToken', pageToken);
    const r = await g(L, C, `/calendars/${cal(L)}/events?${q}`);
    if (r.status === 410) { await db.from('gcal_busy').delete().eq('pro_id', L.pro_id); L.sync_token = null; full = true; pageToken = ''; continue; }
    if (!r.ok) throw new Error('lettura eventi ' + r.status + ' ' + JSON.stringify(r.j).slice(0, 200));
    for (const ev of r.j.items || []) { await applyEvent(L, ev); n++; }
    pageToken = r.j.nextPageToken || ''; if (r.j.nextSyncToken) next = r.j.nextSyncToken; if (!pageToken) break;
  }
  L.sync_token = next; await db.from('gcal_links').update({ sync_token: next, last_sync: new Date().toISOString(), error: '' }).eq('pro_id', L.pro_id);
  return n;
}
const evTime = (t: any) => t?.dateTime || (t?.date ? t.date + 'T00:00:00Z' : null);
async function applyEvent(L: any, ev: any) {
  const own = ev.extendedProperties?.private?.dcApp;
  if (own) { // appuntamento nato nell'app
    const { data: a } = await db.from('appointments').select('*').eq('id', +own).eq('pro_id', L.pro_id).maybeSingle(); if (!a) return;
    if (a.gcal_etag === ev.etag) return;
    if (ev.status === 'cancelled') { if (a.status !== 'cancelled') await db.from('appointments').update({ status: 'cancelled', gcal_etag: ev.etag }).eq('id', a.id); return; }
    const s = evTime(ev.start), e = evTime(ev.end); if (!s || !e) return;
    const patch: any = { gcal_etag: ev.etag, gcal_id: ev.id };
    if (Date.parse(s) !== Date.parse(a.starts_at)) patch.starts_at = s; if (Date.parse(e) !== Date.parse(a.ends_at)) patch.ends_at = e;
    if ((ev.location || '') !== (a.place || '')) patch.place = ev.location || '';
    await db.from('appointments').update(patch).eq('id', a.id); return;
  }
  if (ev.status === 'cancelled' || ev.transparency === 'transparent') { await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).eq('gid', ev.id); return; }
  const s = evTime(ev.start), e = evTime(ev.end); if (!s || !e) return;
  await db.from('gcal_busy').upsert({ pro_id: L.pro_id, gid: ev.id, starts_at: s, ends_at: e, summary: String(ev.summary || 'Occupato').slice(0, 200), all_day: !ev.start?.dateTime, updated_at: new Date().toISOString() }, { onConflict: 'pro_id,gid' });
}

/* ---------- app → Google ---------- */
async function push(b: any) {
  const C = await cfg(); const { data: L } = await db.from('gcal_links').select('*').eq('pro_id', b.pro_id).maybeSingle(); if (!L || !C.id) return { skip: true };
  if (b.op === 'DELETE') { if (b.gcal_id) await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(b.gcal_id)}`, { method: 'DELETE' }); return { deleted: true }; }
  const { data: a } = await db.from('appointments').select('*').eq('id', b.id).maybeSingle(); if (!a) return { skip: true };
  if (a.status === 'cancelled') { if (a.gcal_id) { await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(a.gcal_id)}`, { method: 'DELETE' }); await db.from('appointments').update({ gcal_id: null, gcal_etag: 'deleted:' + Date.now() }).eq('id', a.id); } return { deleted: true }; }
  let who = ''; if (a.client_id) { const { data: p } = await db.from('profiles').select('name').eq('id', a.client_id).maybeSingle(); who = p?.name || ''; }
  const ev = { summary: (a.status === 'requested' ? 'Richiesta: ' : '') + (a.title || a.kind) + (who ? ' · ' + who : ''), location: a.place || '', description: (a.note ? a.note + '\n\n' : '') + 'Dall\'agenda dell\'app coach.',
    start: { dateTime: a.starts_at }, end: { dateTime: a.ends_at }, status: a.status === 'requested' ? 'tentative' : 'confirmed', extendedProperties: { private: { dcApp: String(a.id) } } };
  let r = a.gcal_id ? await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(a.gcal_id)}`, { method: 'PATCH', body: JSON.stringify(ev) }) : null;
  if (!r || r.status === 404 || r.status === 410) r = await g(L, C, `/calendars/${cal(L)}/events`, { method: 'POST', body: JSON.stringify(ev) });
  if (!r.ok) { await db.from('gcal_links').update({ error: 'Invio a Google non riuscito (' + r.status + ')' }).eq('pro_id', L.pro_id); return { error: r.status }; }
  await db.from('appointments').update({ gcal_id: r.j.id, gcal_etag: r.j.etag }).eq('id', a.id); return { ok: true };
}

/* ---------- canale di notifica (watch) ---------- */
async function watch(L: any, C: any) {
  if (L.channel_id) await g(L, C, '/channels/stop', { method: 'POST', body: JSON.stringify({ id: L.channel_id, resourceId: L.channel_res }) }).catch(() => {});
  const id = crypto.randomUUID(), tk = crypto.randomUUID().replace(/-/g, '');
  const r = await g(L, C, `/calendars/${cal(L)}/events/watch`, { method: 'POST', body: JSON.stringify({ id, type: 'web_hook', address: FN, token: tk, params: { ttl: '604800' } }) });
  if (!r.ok) { await db.from('gcal_links').update({ error: 'Aggiornamenti in tempo reale non attivi (' + r.status + '): sincronizzo ogni 10 minuti' }).eq('pro_id', L.pro_id); return; }
  Object.assign(L, { channel_id: id, channel_res: r.j.resourceId, channel_token: tk, channel_exp: new Date(+r.j.expiration || Date.now() + 6 * DAY).toISOString() });
  await db.from('gcal_links').update({ channel_id: id, channel_res: L.channel_res, channel_token: tk, channel_exp: L.channel_exp }).eq('pro_id', L.pro_id);
}
async function pushExisting(L: any) { // appuntamenti futuri già in agenda al momento del collegamento
  const { data } = await db.from('appointments').select('id').eq('pro_id', L.pro_id).neq('status', 'cancelled').is('gcal_id', null).gte('ends_at', new Date().toISOString()).limit(200);
  for (const a of data || []) await push({ op: 'UPDATE', id: a.id, pro_id: L.pro_id });
}

async function tick() {
  const C = await cfg(); if (!C.id) return { skip: 'non configurato' };
  const { data } = await db.from('gcal_links').select('*'); let ok = 0;
  for (const L of data || []) {
    if (!(await isPro(L.pro_id))) continue; // per i clienti il calendario si legge al momento, niente "occupato"
    try { if (!L.channel_exp || Date.parse(L.channel_exp) < Date.now() + DAY) await watch(L, C); await sync(L, C); ok++; }
    catch (e) { console.error('gcal tick', L.pro_id, e); await db.from('gcal_links').update({ error: String((e as Error).message || e).slice(0, 200) }).eq('pro_id', L.pro_id); }
  }
  return { links: (data || []).length, ok };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  // ritorno dal consenso Google
  if (req.method === 'GET' && (url.searchParams.get('code') || url.searchParams.get('error'))) {
    const C = await cfg(); const st = url.searchParams.get('state') || ''; const [raw, sig] = st.split('.');
    let s: any = {}; try { s = JSON.parse(unb64u(raw)); } catch (_) {}
    if (!raw || !sig || sig !== await hmac(C.gcal_key, raw) || Date.now() - (s.t || 0) > 15 * 60e3) return page('Collegamento non valido', 'Il link è scaduto o non è corretto. Riprova dall\'Agenda.');
    const back = (s.o || '') + '/#agenda';
    if (url.searchParams.get('error')) return page('Collegamento annullato', 'Google Calendar non è stato collegato.', back);
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: url.searchParams.get('code')!, client_id: C.id, client_secret: C.secret, redirect_uri: FN, grant_type: 'authorization_code' }) });
    const j = await r.json(); if (!r.ok) return page('Collegamento non riuscito', 'Google ha risposto: ' + (j.error_description || j.error || r.status), back);
    const { data: old } = await db.from('gcal_links').select('refresh_token').eq('pro_id', s.p).maybeSingle();
    const L: any = { pro_id: s.p, refresh_token: j.refresh_token || old?.refresh_token, access_token: j.access_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), calendar_id: 'primary', sync_token: null, error: '' };
    if (!L.refresh_token) return page('Collegamento incompleto', 'Google non ha dato l\'accesso permanente. Rimuovi l\'app da myaccount.google.com/permissions e ricollega.', back);
    const pr = await fetch(API + '/calendars/primary', { headers: { authorization: 'Bearer ' + j.access_token } }).then(x => x.json()).catch(() => ({}));
    L.email = pr.id || ''; await db.from('gcal_links').upsert(L, { onConflict: 'pro_id' });
    if (await isPro(s.p)) try { await watch(L, C); await sync(L, C); await pushExisting(L); } catch (e) { console.error('primo sync', e); }
    return page('Google Calendar collegato', 'Da ora agenda e calendario restano allineati nei due sensi.', back);
  }
  // notifica di Google
  const chId = req.headers.get('x-goog-channel-id');
  if (chId) {
    const { data: L } = await db.from('gcal_links').select('*').eq('channel_id', chId).maybeSingle();
    if (!L || req.headers.get('x-goog-channel-token') !== L.channel_token) return new Response('', { status: 200 });
    if (req.headers.get('x-goog-resource-state') !== 'sync') { try { await sync(L, await cfg()); } catch (e) { console.error('notifica', e); } }
    return new Response('', { status: 200 });
  }
  let b: any = {}; try { b = await req.json(); } catch (_) {}
  if (b.action === 'push' || b.action === 'tick') {
    const C = await cfg(); if (!C.gcal_key || req.headers.get('x-gcal-key') !== C.gcal_key) return J({ error: 'non autorizzato' }, 401);
    try { return J(b.action === 'tick' ? await tick() : await push(b)); } catch (e) { console.error(b.action, e); return J({ error: String(e) }, 500); }
  }
  if (!b.action) return J({ ok: true, info: 'Google Calendar' });
  const user: any = await userOf(req); if (!user) return J({ error: 'accedi di nuovo' }, 401);
  const C = await cfg(); const admin = !!C.admin_id && C.admin_id === user.id;
  if (b.action === 'status') {
    const { data: L } = await db.from('gcal_links').select('email,last_sync,error,channel_exp').eq('pro_id', user.id).maybeSingle();
    return J({ configured: !!(C.id && C.secret), admin, redirect: FN, connected: !!L, email: L?.email || '', last_sync: L?.last_sync || null, error: L?.error || '', live: !!(L?.channel_exp && Date.parse(L.channel_exp) > Date.now()) });
  }
  if (b.action === 'setup') {
    if (!admin) return J({ error: 'solo l\'amministratore' }, 403);
    const id = String(b.client_id || '').trim(), sec = String(b.client_secret || '').trim();
    if (!/\.apps\.googleusercontent\.com$/.test(id) || sec.length < 10) return J({ error: 'Controlla i dati: l\'ID client finisce con .apps.googleusercontent.com' }, 400);
    await db.from('push_cfg').upsert([{ k: 'gcal_client_id', v: id }, { k: 'gcal_client_secret', v: sec }], { onConflict: 'k' }); return J({ ok: true });
  }
  if (!C.id || !C.secret) return J({ error: 'non configurato' }, 409);
  if (b.action === 'auth_url') {
    const o = String(b.origin || ''); if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(o) && !/^http:\/\/localhost(:\d+)?$/.test(o)) return J({ error: 'origine non valida' }, 400);
    const raw = b64u(JSON.stringify({ p: user.id, o, t: Date.now() })); const state = raw + '.' + await hmac(C.gcal_key, raw);
    const q = new URLSearchParams({ client_id: C.id, redirect_uri: FN, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state, login_hint: b.hint || '' });
    return J({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + q });
  }
  const { data: L } = await db.from('gcal_links').select('*').eq('pro_id', user.id).maybeSingle(); if (!L) return J({ error: 'non collegato' }, 404);
  if (b.action === 'g_read' || b.action === 'g_save' || b.action === 'g_del' || b.action === 'g_colors') {
    try {
      if (b.action === 'g_read') return J(await gRead(L, C, b));
      if (b.action === 'g_save') return J(await gSave(L, C, b.ev));
      if (b.action === 'g_del') return J(await gDel(L, C, b));
      return J({ colors: EV_COL.map(([key, color, name]) => ({ key, color, name })) });
    } catch (e) { const m = String((e as Error).message || e); return J({ error: /refresh/.test(m) ? 'Collegamento con Google scaduto: ricollega Google Calendar' : m }, 502); }
  }
  if (b.action === 'sync' && !user.pro) return J({ ok: true, n: 0 });
  if (b.action === 'sync') { try { if (!L.channel_exp || Date.parse(L.channel_exp) < Date.now() + DAY) await watch(L, C); const n = await sync(L, C); await pushExisting(L); return J({ ok: true, n }); } catch (e) { return J({ error: String((e as Error).message || e) }, 502); } }
  if (b.action === 'disconnect') {
    try { if (L.channel_id) await g(L, C, '/channels/stop', { method: 'POST', body: JSON.stringify({ id: L.channel_id, resourceId: L.channel_res }) }); } catch (_) {}
    if (L.refresh_token) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(L.refresh_token), { method: 'POST' }).catch(() => {});
    await db.from('gcal_links').delete().eq('pro_id', user.id); await db.from('gcal_busy').delete().eq('pro_id', user.id);
    await db.from('appointments').update({ gcal_id: null, gcal_etag: null }).eq('pro_id', user.id).not('gcal_id', 'is', null);
    return J({ ok: true });
  }
  return J({ error: 'azione sconosciuta' }, 400);
});
