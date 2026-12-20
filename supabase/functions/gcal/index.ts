// Edge Function "gcal" (verify_jwt: false): Agenda ↔ Google Calendar nei due sensi, TUTTI i calendari.
// GET  ?code=&state=            ritorno dal consenso Google (state firmato con gcal_key)
// POST header X-Goog-Channel-*  notifica di Google: legge le novità del calendario che è cambiato
// POST { action: 'status' | 'auth_url' | 'sync' | 'disconnect' | 'setup' }  dal coach (token Supabase)
// POST { action: 'calendars' | 'events' | 'event_create' | 'event_patch' | 'event_delete' | 'event_move' }
//      calendario completo modificabile dall'app: elenco calendari con colori Google, palette, lettura eventi
//      di ogni calendario selezionato, crea/modifica/cancella/sposta (anche singola occorrenza di un ricorrente)
// POST { action: 'push' | 'tick' } con header x-gcal-key  dal database (trigger su appointments, pg_cron)
// Lo schema nuovo (gcal2.sql: gcal_calendars + colonne colore su gcal_busy) è opzionale a runtime:
// senza, la funzione degrada al comportamento precedente (solo primario) senza rompersi.
// r241 calendario del cliente nei due sensi: anche il cliente collega il suo Google (stesse azioni, sul suo account).
//   Il coach passa { client_id } con calendars/events/event_*: vale solo se è il suo cliente e il cliente ha dato
//   il permesso (client_cal.level = 'full' e coach_edit = true). Gli eventi creati dal coach o dall'AI portano
//   extendedProperties.private.dcBy e restano in client_cal_adds; il cliente riceve un avviso per ogni modifica.
//   Dopo ogni sincronizzazione del cliente, client_cal.events si aggiorna dal server (niente più "solo quando apre l'app").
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
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!tok) return { err: 'manca il token di sessione' };
  const { data, error } = await db.auth.getUser(tok);
  if (error || !data?.user) return { err: 'sessione non valida' + (error ? ': ' + error.message : '') };
  const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  const role = p?.role || '';
  if (!role) return { err: 'nessun profilo' };
  // r241: anche i clienti collegano il proprio Google Calendar (nei due sensi); il coach agisce sul loro solo col permesso
  return { user: data.user, role, pro: role === 'pro' || role === 'coach' || role === 'professional' };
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
const TZ = 'Europe/Rome';
const enc = encodeURIComponent;

/* ---------- calendari e colori Google ---------- */
async function calList(L: any, C: any) {
  const out: any[] = []; let pageToken = '';
  for (let i = 0; i < 10; i++) {
    const q = new URLSearchParams({ maxResults: '250', showHidden: 'false' }); if (pageToken) q.set('pageToken', pageToken);
    const r = await g(L, C, `/users/me/calendarList?${q}`); if (!r.ok) throw new Error('elenco calendari ' + r.status);
    out.push(...(r.j.items || [])); pageToken = r.j.nextPageToken || ''; if (!pageToken) break;
  }
  return out.map(c => ({ id: c.id, summary: c.summaryOverride || c.summary || c.id, description: c.description || '', backgroundColor: c.backgroundColor || '#7a8699', foregroundColor: c.foregroundColor || '#ffffff', colorId: c.colorId || '', primary: !!c.primary, accessRole: c.accessRole || 'reader', writable: c.accessRole === 'owner' || c.accessRole === 'writer' || !!c.primary, selected: c.selected !== false, timeZone: c.timeZone || TZ }));
}
async function colorsOf(L: any, C: any) { const r = await g(L, C, '/colors'); return r.ok ? r.j : { calendar: {}, event: {} }; }
const writable = (c: any) => c.accessRole === 'owner' || c.accessRole === 'writer';
async function saveCalendars(L: any, list: any[]) { // best effort: senza gcal2.sql la tabella non c'è e si continua
  try { await db.from('gcal_calendars').upsert(list.map(c => ({ pro_id: L.pro_id, calendar_id: c.id, summary: c.summary, background: c.backgroundColor, foreground: c.foregroundColor, is_primary: c.primary, access_role: c.accessRole, selected: c.selected, time_zone: c.timeZone, updated_at: new Date().toISOString() })), { onConflict: 'pro_id,calendar_id' }); } catch (_) {}
}
async function calRows(L: any) { try { const { data, error } = await db.from('gcal_calendars').select('*').eq('pro_id', L.pro_id); return error ? [] : (data || []); } catch (_) { return []; } }

/* ---------- Google → app (per calendario, con i suoi colori) ---------- */
async function syncCalendar(L: any, C: any, c: any, row?: any) {
  let token0 = row?.sync_token || (c.primary ? L.sync_token : '') || '', pageToken = '', next = token0, full = !token0, n = 0;
  const nowIso = new Date().toISOString();
  const seen = new Set<string>(); let winMax = ''; // r4: nel full sync ricordo cosa Google ha restituito, per potare il resto
  const flush = async (rows: any[], dels: string[]) => { // scritture a blocchi: niente centinaia di upsert sequenziali (WORKER_RESOURCE_LIMIT)
    for (let i = 0; i < rows.length; i += 100) { const r = await db.from('gcal_busy').upsert(rows.slice(i, i + 100), { onConflict: 'pro_id,calendar_id,gid' }); if (r.error) throw new Error('scrittura impegni ' + r.error.message); }
    for (let i = 0; i < dels.length; i += 100) await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).eq('calendar_id', c.id).in('gid', dels.slice(i, i + 100));
  };
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ singleEvents: 'true', showDeleted: 'true', maxResults: '250' });
    if (full) { q.set('timeMin', new Date(Date.now() - 30 * DAY).toISOString()); winMax = new Date(Date.now() + 180 * DAY).toISOString(); q.set('timeMax', winMax); } else q.set('syncToken', token0);
    if (pageToken) q.set('pageToken', pageToken);
    const r = await g(L, C, `/calendars/${enc(c.id)}/events?${q}`);
    if (r.status === 410) { await delBusyCal(L, c.id); token0 = ''; next = ''; full = true; pageToken = ''; continue; }
    if (!r.ok) throw new Error('lettura eventi ' + c.summary + ' ' + r.status + ' ' + JSON.stringify(r.j).slice(0, 160));
    const rows: any[] = [], dels: string[] = [];
    for (const ev of r.j.items || []) {
      n++;
      if (full) seen.add(ev.id);
      if (ev.extendedProperties?.private?.dcApp) { await applyEvent(L, ev, c); continue; } // appuntamenti dell'app: rari, percorso singolo
      if (ev.status === 'cancelled' || ev.transparency === 'transparent') { dels.push(ev.id); continue; }
      const s = evTime(ev.start), e = evTime(ev.end); if (!s || !e) continue;
      rows.push({ pro_id: L.pro_id, calendar_id: c.id, gid: ev.id, starts_at: s, ends_at: e, summary: String(ev.summary || 'Occupato').slice(0, 200), all_day: !ev.start?.dateTime, color_id: ev.colorId || '', color: c.backgroundColor || '', etag: ev.etag || '', recurring_event_id: ev.recurringEventId || '', location: String(ev.location || '').slice(0, 300), description: String(ev.description || '').slice(0, 2000), updated_at: nowIso });
    }
    await flush(rows, dels);
    pageToken = r.j.nextPageToken || ''; if (r.j.nextSyncToken) next = r.j.nextSyncToken; if (!pageToken) break;
  }
    if (full && winMax) { // r4: pota le righe di questo calendario che il full sync non ha restituito (cancellate/spostate fuori finestra su Google)
    try {
      const stale: string[] = [];
      for (let off = 0; off < 20000; off += 1000) { const { data, error } = await db.from('gcal_busy').select('gid,starts_at').eq('pro_id', L.pro_id).eq('calendar_id', c.id).range(off, off + 999); if (error || !data || !data.length) break; data.forEach((r: any) => { if (!seen.has(r.gid) && String(r.starts_at) <= winMax) stale.push(r.gid); }); if (data.length < 1000) break; }
      for (let i = 0; i < stale.length; i += 100) await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).eq('calendar_id', c.id).in('gid', stale.slice(i, i + 100));
    } catch (e) { console.error('potatura full sync', c.id, e); }
  }
try { await db.from('gcal_calendars').update({ sync_token: next }).eq('pro_id', L.pro_id).eq('calendar_id', c.id); } catch (_) {}
  if (c.primary) { L.sync_token = next; await db.from('gcal_links').update({ sync_token: next }).eq('pro_id', L.pro_id); }
  return n;
}
async function pruneGoneCalendars(L: any, list: any[]) { // r4: righe busy di calendari rimossi da Google (o riaggiunti con altro id) non devono ricomparire in Agenda
  if (!list.length) return; // elenco vuoto = lettura sospetta: non potare nulla
  const keep = new Set(list.map(c => c.id));
  try {
    const gone = new Set<string>();
    for (let off = 0; off < 20000; off += 1000) { const { data, error } = await db.from('gcal_busy').select('calendar_id,gid').eq('pro_id', L.pro_id).range(off, off + 999); if (error || !data || !data.length) break;
      data.forEach((r: any) => { const cid = r.calendar_id || (String(r.gid || '').includes('|') ? String(r.gid).split('|')[0] : ''); if (cid && !keep.has(cid)) gone.add(cid); }); if (data.length < 1000) break; }
    for (const cid of gone) await delBusyCal(L, cid);
  } catch (e) { console.error('potatura calendari rimossi', e); }
}
async function syncAll(L: any, C: any) {
  const list = await calList(L, C); await saveCalendars(L, list); await pruneGoneCalendars(L, list);
  const rows = await calRows(L); const byId = new Map(rows.map((r: any) => [r.calendar_id, r]));
  let n = 0, errs = 0;
  for (const c of list.filter(x => x.selected)) { try { n += await syncCalendar(L, C, c, byId.get(c.id)); await db.from('gcal_links').update({ last_sync: new Date().toISOString() }).eq('pro_id', L.pro_id); } catch (e) { errs++; console.error('sync calendario', c.id, e); } }
  await db.from('gcal_links').update({ last_sync: new Date().toISOString(), error: errs ? 'Alcuni calendari non si sono aggiornati: riprovo tra poco' : '' }).eq('pro_id', L.pro_id);
  return n;
}
async function sync(L: any, C: any) { const n = await syncAll(L, C); await refreshClientCal(L); return n; } // compatibilità: tutti i chiamanti storici passano di qui
// r241: cliente con Google collegato e calendario condiviso → impegni da 7 giorni fa a 21 avanti in client_cal (il trigger toglie i titoli con "solo orari")
async function refreshClientCal(L: any) {
  try {
    const { data: cc } = await db.from('client_cal').select('level').eq('client_id', L.pro_id).maybeSingle();
    if (!cc || cc.level === 'off') return;
    const t0 = new Date(Date.now() - 7 * DAY).toISOString(), t1 = new Date(Date.now() + 21 * DAY).toISOString();
    const { data } = await db.from('gcal_busy').select('starts_at,ends_at,summary,all_day,location,calendar_id').eq('pro_id', L.pro_id).lt('starts_at', t1).gt('ends_at', t0).order('starts_at').limit(400);
    const ev = (data || []).map((r: any) => { const o: any = { s: r.starts_at, e: r.ends_at }; if (r.all_day) o.allDay = true; if (r.summary) o.t = String(r.summary).slice(0, 120); if (r.location) o.loc = String(r.location).slice(0, 120); return o; });
    await db.from('client_cal').update({ events: ev, synced_at: new Date().toISOString(), src: 'google' }).eq('client_id', L.pro_id);
  } catch (e) { console.error('client_cal', e); }
}
// r241: avviso al cliente (centro notifiche + push) quando il coach o l'AI cambiano il suo calendario
async function notifyClient(cid: string, proId: string, body: string) {
  try {
    const { data: p } = await db.from('profiles').select('name').eq('id', proId).maybeSingle();
    const ref = 'calg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const { data: n } = await db.from('notifications').insert({ user_id: cid, category: 'promemoria', type: 'cal_edit', title: 'Calendario aggiornato', body: (p?.name || 'Il coach') + ' ' + body, url: '/#agenda', ref }).select('id').maybeSingle();
    if (n?.id) await fetch(URL_SB + '/functions/v1/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: 'notifications', op: 'INSERT', id: n.id }) }).catch(() => {});
  } catch (e) { console.error('avviso cliente', e); }
}
const whenIt = (iso: string) => { try { return new Date(iso).toLocaleString('it-IT', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' alle'); } catch (_) { return ''; } };
async function delBusyCal(L: any, calId: string) {
  const r = await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).eq('calendar_id', calId);
  if (r.error) await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).like('gid', calId + '|%'); // schema vecchio: gid prefissato
}
async function upsertBusy(L: any, c: any, ev: any, s: string, e: string) {
  const full: any = { pro_id: L.pro_id, calendar_id: c.id, gid: ev.id, starts_at: s, ends_at: e, summary: String(ev.summary || 'Occupato').slice(0, 200), all_day: !ev.start?.dateTime, color_id: ev.colorId || '', color: c.backgroundColor || '', etag: ev.etag || '', recurring_event_id: ev.recurringEventId || '', location: String(ev.location || '').slice(0, 300), description: String(ev.description || '').slice(0, 2000), updated_at: new Date().toISOString() };
  const r = await db.from('gcal_busy').upsert(full, { onConflict: 'pro_id,calendar_id,gid' });
  if (!r.error) return;
  const gid = c.primary ? ev.id : c.id + '|' + ev.id; // schema vecchio (prima di gcal2.sql)
  await db.from('gcal_busy').upsert({ pro_id: L.pro_id, gid, starts_at: s, ends_at: e, summary: full.summary, all_day: full.all_day, updated_at: full.updated_at }, { onConflict: 'pro_id,gid' });
}
async function delBusy(L: any, c: any, evId: string) {
  const r = await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).eq('calendar_id', c.id).eq('gid', evId);
  if (r.error) await db.from('gcal_busy').delete().eq('pro_id', L.pro_id).in('gid', [evId, c.id + '|' + evId]);
}
const evTime = (t: any) => t?.dateTime || (t?.date ? t.date + 'T00:00:00Z' : null);
async function applyEvent(L: any, ev: any, c: any = { id: 'primary', primary: true, backgroundColor: '' }) {
  const own = ev.extendedProperties?.private?.dcApp;
  if (own) { // appuntamento nato nell'app (vive sul calendario dell'app)
    const { data: a } = await db.from('appointments').select('*').eq('id', +own).eq('pro_id', L.pro_id).maybeSingle();
    // appuntamento annullato o inesistente: la copia Google è orfana e va eliminata, non lasciata in sola lettura
    if (!a || a.status === 'cancelled') {
      if (ev.status !== 'cancelled') await g(L, await cfg(), `/calendars/${enc(c.id)}/events/${enc(ev.id)}`, { method: 'DELETE' }).catch(() => {});
      await delBusy(L, c, ev.id);
      if (a && a.gcal_id) await db.from('appointments').update({ gcal_id: null, gcal_etag: 'deleted:' + Date.now() }).eq('id', a.id);
      return;
    }
    if (a.gcal_etag === ev.etag) return;
    if (ev.status === 'cancelled') { if (a.status !== 'cancelled') await db.from('appointments').update({ status: 'cancelled', gcal_etag: ev.etag }).eq('id', a.id); return; }
    const s = evTime(ev.start), e = evTime(ev.end); if (!s || !e) return;
    const patch: any = { gcal_etag: ev.etag, gcal_id: ev.id };
    if (Date.parse(s) !== Date.parse(a.starts_at)) patch.starts_at = s; if (Date.parse(e) !== Date.parse(a.ends_at)) patch.ends_at = e;
    if ((ev.location || '') !== (a.place || '')) patch.place = ev.location || '';
    await db.from('appointments').update(patch).eq('id', a.id); return;
  }
  if (ev.status === 'cancelled' || ev.transparency === 'transparent') { await delBusy(L, c, ev.id); return; }
  const s = evTime(ev.start), e = evTime(ev.end); if (!s || !e) return;
  await upsertBusy(L, c, ev, s, e);
}

/* ---------- calendario completo: lettura e scrittura eventi ---------- */
const norm = (ev: any, c: any) => ({ id: ev.id, calendarId: c.id, etag: ev.etag || '', summary: ev.summary || '', description: ev.description || '', location: ev.location || '',
  start: ev.start?.dateTime || ev.start?.date || '', end: ev.end?.dateTime || ev.end?.date || '', allDay: !ev.start?.dateTime, colorId: ev.colorId || '',
  recurringEventId: ev.recurringEventId || '', originalStartTime: ev.originalStartTime?.dateTime || ev.originalStartTime?.date || '', status: ev.status || 'confirmed',
  transparency: ev.transparency || 'opaque', htmlLink: ev.htmlLink || '', timeZone: ev.start?.timeZone || c.timeZone || TZ, dcApp: ev.extendedProperties?.private?.dcApp || '',
  attendees: (ev.attendees || []).filter((a: any) => !a.self).slice(0, 12).map((a: any) => a.displayName || a.email || '') });
function buildEv(e: any, forPatch = false) {
  const o: any = {};
  if (!forPatch || 'summary' in e) o.summary = String(e.summary || 'Evento').slice(0, 300);
  if (!forPatch || 'location' in e) o.location = String(e.location || '').slice(0, 300);
  if (!forPatch || 'description' in e) o.description = String(e.description || '').slice(0, 4000);
  if ('colorId' in e) o.colorId = e.colorId ? String(e.colorId) : null; // null = torna al colore del calendario
  const tz = e.timeZone || TZ;
  if (e.allDay) { o.start = { date: e.startDate }; o.end = { date: e.endDate }; }
  else if (e.start && e.end) { o.start = { dateTime: e.start, timeZone: tz }; o.end = { dateTime: e.end, timeZone: tz }; }
  if (e.reminderMinutes != null && e.reminderMinutes !== '') o.reminders = { useDefault: false, overrides: [{ method: 'popup', minutes: Math.max(0, +e.reminderMinutes || 0) }] };
  return o;
}
async function listEvents(L: any, C: any, c: any, timeMin: string, timeMax: string) {
  const out: any[] = []; let pageToken = '';
  for (let i = 0; i < 8; i++) {
    const q = new URLSearchParams({ singleEvents: 'true', showDeleted: 'false', orderBy: 'startTime', maxResults: '250', timeMin, timeMax }); if (pageToken) q.set('pageToken', pageToken);
    const r = await g(L, C, `/calendars/${enc(c.id)}/events?${q}`); if (!r.ok) throw new Error('eventi ' + c.summary + ' ' + r.status);
    (r.j.items || []).forEach((ev: any) => { if (ev.status !== 'cancelled') out.push(norm(ev, c)); });
    pageToken = r.j.nextPageToken || ''; if (!pageToken) break;
  }
  return out;
}
async function evAction(L: any, C: any, b: any, as?: { cid: string, pro: string, by: string }) {
  const list = await calList(L, C); const c = list.find(x => x.id === b.calendarId) || (b.calendarId === 'primary' ? list.find(x => x.primary) : null);
  if (!c) return J({ error: 'calendario non trovato' }, 404);
  const refresh = async () => { try { await saveCalendars(L, list); const rows = await calRows(L); await syncCalendar(L, C, c, rows.find((r: any) => r.calendar_id === c.id)); } catch (_) {} };
  if (b.action === 'event_create') {
    if (!writable(c)) return J({ error: 'questo calendario è in sola lettura' }, 403);
    const body0: any = buildEv(b.event || {}); if (as) body0.extendedProperties = { private: { dcBy: as.by, dcPro: as.pro } };
    const r = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify(body0) });
    if (!r.ok) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
    if (as) { const e = norm(r.j, c);
      try { if (e.start && e.end && !e.allDay) await db.from('client_cal_adds').insert({ client_id: as.cid, pro_id: as.pro, made_by: as.by === 'ai' ? 'ai' : 'coach', kind: ['train', 'meal', 'supp', 'shop', 'info'].includes(b.kind) ? b.kind : 'other', title: (e.summary || 'Evento').slice(0, 200), note: (e.description || '').slice(0, 2000), starts_at: e.start, ends_at: e.end, gcal_id: e.id, gcal_cal: c.id }); } catch (_) {}
      await notifyClient(as.cid, as.pro, (as.by === 'ai' ? '(con l\'AI) ' : '') + 'ha aggiunto «' + (e.summary || 'Evento') + '» ' + whenIt(e.start)); }
    await refresh(); return J({ ok: true, event: norm(r.j, c) });
  }
  if (b.action === 'event_patch') {
    // come per l'eliminazione: il calendario dell'app è nostro, la scrittura si tenta anche se calendarList lo dichiara reader
    if (!writable(c) && c.id !== L.calendar_id) return J({ error: 'questo calendario è in sola lettura' }, 403);
    const series = b.scope === 'series' && b.recurringEventId;
    const target = series ? b.recurringEventId : b.eventId; if (!target) return J({ error: 'evento non indicato' }, 400);
    let body = buildEv(b.event || {}, true);
    if (b.event && (b.event.shiftMs != null || b.event.endShiftMs != null)) { // trascinamento di una serie: sposta inizio/fine dell'evento madre dello stesso delta
      const gr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`);
      if (!gr.ok) return J({ error: 'Google: ' + (gr.j?.error?.message || gr.status) }, 502);
      const sh = +b.event.shiftMs || 0, esh = +b.event.endShiftMs || 0;
      const shiftT = (t: any, ms: number) => t && t.date ? { date: new Date(Date.parse(t.date + 'T00:00:00Z') + ms).toISOString().slice(0, 10) } : { dateTime: new Date(Date.parse(t.dateTime) + ms).toISOString(), timeZone: t.timeZone || TZ };
      body = { start: shiftT(gr.j.start, sh), end: shiftT(gr.j.end, sh + esh) };
    }
    let r = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`, { method: 'PATCH', body: JSON.stringify(body) });
    if (!r.ok && !series && b.recurringEventId && b.originalStartTime) { // occorrenza singola: creo l'eccezione
      const orig = /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? { date: b.originalStartTime } : { dateTime: b.originalStartTime };
      r = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify({ ...body, recurringEventId: b.recurringEventId, originalStartTime: orig }) });
    }
    if (!r.ok) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
    if (as) { const e = norm(r.j, c); try { await db.from('client_cal_adds').update({ title: (e.summary || 'Evento').slice(0, 200), starts_at: e.start, ends_at: e.end, updated_at: new Date().toISOString() }).eq('client_id', as.cid).eq('gcal_id', e.id); } catch (_) {}
      await notifyClient(as.cid, as.pro, 'ha modificato «' + (e.summary || 'Evento') + '»' + (e.start && !e.allDay ? ': ' + whenIt(e.start) : '')); }
    await refresh(); return J({ ok: true, event: norm(r.j, c) });
  }
  if (b.action === 'event_delete') {
    // il calendario dell'app (quello dove vivono gli appuntamenti) è nostro: l'eliminazione si tenta anche se
    // calendarList lo dichiara reader; se Google rifiuta davvero, l'errore Google viene riportato com'è
    if (!writable(c) && c.id !== L.calendar_id) return J({ error: 'questo calendario è in sola lettura' }, 403);
    const series = b.scope === 'series' && b.recurringEventId;
    const target = series ? b.recurringEventId : b.eventId; if (!target) return J({ error: 'evento non indicato' }, 400);
    let r = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`, { method: 'DELETE' });
    if (!r.ok && !series && b.recurringEventId && b.originalStartTime) {
      const orig = /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? { date: b.originalStartTime } : { dateTime: b.originalStartTime };
      r = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify({ recurringEventId: b.recurringEventId, originalStartTime: orig, status: 'cancelled' }) });
    }
    if (!r.ok && r.status !== 404 && r.status !== 410) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
    if (as) { try { await db.from('client_cal_adds').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('client_id', as.cid).eq('gcal_id', b.eventId); } catch (_) {}
      await notifyClient(as.cid, as.pro, 'ha tolto «' + String(b.summary || 'un impegno').slice(0, 120) + '» dal tuo calendario'); }
    await refresh(); return J({ ok: true });
  }
  if (b.action === 'event_move') {
    const dst = list.find(x => x.id === b.destinationId); if (!dst || !writable(dst) || !writable(c)) return J({ error: 'calendario di destinazione non scrivibile' }, 403);
    const r = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(b.eventId)}/move?destination=${enc(dst.id)}`, { method: 'POST' });
    if (!r.ok) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
    await refresh(); try { await syncCalendar(L, C, dst); } catch (_) {}
    return J({ ok: true, event: norm(r.j, dst) });
  }
  return J({ error: 'azione sconosciuta' }, 400);
}

/* ---------- app → Google ---------- */
async function push(b: any) {
  const C = await cfg(); const { data: L } = await db.from('gcal_links').select('*').eq('pro_id', b.pro_id).maybeSingle(); if (!L || !C.id) return { skip: true };
  if (b.op === 'DELETE') { if (b.gcal_id) await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(b.gcal_id)}`, { method: 'DELETE' }); return { deleted: true }; }
  const { data: a } = await db.from('appointments').select('*').eq('id', b.id).maybeSingle(); if (!a) return { skip: true };
  if (a.status === 'cancelled') {
    if (a.gcal_id) { await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(a.gcal_id)}`, { method: 'DELETE' }); }
    else { // copia Google senza gcal_id registrato (vecchie versioni): cercala per marcatore dcApp e eliminala
      const q = new URLSearchParams({ privateExtendedProperty: 'dcApp=' + a.id, showDeleted: 'false', maxResults: '10' });
      const r = await g(L, C, `/calendars/${cal(L)}/events?${q}`);
      for (const ev of (r.j?.items || [])) await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(ev.id)}`, { method: 'DELETE' });
    }
    await db.from('appointments').update({ gcal_id: null, gcal_etag: 'deleted:' + Date.now() }).eq('id', a.id); return { deleted: true }; }
  let who = ''; if (a.client_id) { const { data: p } = await db.from('profiles').select('name').eq('id', a.client_id).maybeSingle(); who = p?.name || ''; }
  const ev = { summary: (a.status === 'requested' ? 'Richiesta: ' : '') + (a.title || a.kind) + (who ? ' · ' + who : ''), location: a.place || '', description: (a.note ? a.note + '\n\n' : '') + 'Dall\'agenda dell\'app coach.',
    start: { dateTime: a.starts_at }, end: { dateTime: a.ends_at }, status: a.status === 'requested' ? 'tentative' : 'confirmed', extendedProperties: { private: { dcApp: String(a.id) } } };
  let r = a.gcal_id ? await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(a.gcal_id)}`, { method: 'PATCH', body: JSON.stringify(ev) }) : null;
  if (!r || r.status === 404 || r.status === 410) r = await g(L, C, `/calendars/${cal(L)}/events`, { method: 'POST', body: JSON.stringify(ev) });
  if (!r.ok) { await db.from('gcal_links').update({ error: 'Invio a Google non riuscito (' + r.status + ')' }).eq('pro_id', L.pro_id); return { error: r.status }; }
  await db.from('appointments').update({ gcal_id: r.j.id, gcal_etag: r.j.etag }).eq('id', a.id); return { ok: true };
}

/* ---------- canali di notifica (watch): uno per calendario ---------- */
async function watch(L: any, C: any) { // storico: canale sul primario, tenuto per compatibilità col webhook esistente
  if (L.channel_id) await g(L, C, '/channels/stop', { method: 'POST', body: JSON.stringify({ id: L.channel_id, resourceId: L.channel_res }) }).catch(() => {});
  const id = crypto.randomUUID(), tk = crypto.randomUUID().replace(/-/g, '');
  const r = await g(L, C, `/calendars/${cal(L)}/events/watch`, { method: 'POST', body: JSON.stringify({ id, type: 'web_hook', address: FN, token: tk, params: { ttl: '604800' } }) });
  if (!r.ok) { await db.from('gcal_links').update({ error: 'Aggiornamenti in tempo reale non attivi (' + r.status + '): sincronizzo ogni 10 minuti' }).eq('pro_id', L.pro_id); return; }
  Object.assign(L, { channel_id: id, channel_res: r.j.resourceId, channel_token: tk, channel_exp: new Date(+r.j.expiration || Date.now() + 6 * DAY).toISOString() });
  await db.from('gcal_links').update({ channel_id: id, channel_res: L.channel_res, channel_token: tk, channel_exp: L.channel_exp }).eq('pro_id', L.pro_id);
}
async function watchAll(L: any, C: any) {
  const list = await calList(L, C); await saveCalendars(L, list);
  const rows = await calRows(L); const byId = new Map(rows.map((r: any) => [r.calendar_id, r]));
  for (const c of list.filter(x => x.selected)) {
    const row = byId.get(c.id); if (row?.channel_exp && Date.parse(row.channel_exp) > Date.now() + DAY) continue;
    if (row?.channel_id) await g(L, C, '/channels/stop', { method: 'POST', body: JSON.stringify({ id: row.channel_id, resourceId: row.channel_res }) }).catch(() => {});
    const id = crypto.randomUUID(), tk = crypto.randomUUID().replace(/-/g, '');
    const r = await g(L, C, `/calendars/${enc(c.id)}/events/watch`, { method: 'POST', body: JSON.stringify({ id, type: 'web_hook', address: FN, token: tk, params: { ttl: '604800' } }) });
    if (!r.ok) continue;
    try { await db.from('gcal_calendars').update({ channel_id: id, channel_res: r.j.resourceId, channel_token: tk, channel_exp: new Date(+r.j.expiration || Date.now() + 6 * DAY).toISOString() }).eq('pro_id', L.pro_id).eq('calendar_id', c.id); } catch (_) {}
  }
}
async function pushExisting(L: any) { // appuntamenti futuri già in agenda al momento del collegamento
  const { data } = await db.from('appointments').select('id').eq('pro_id', L.pro_id).neq('status', 'cancelled').is('gcal_id', null).gte('ends_at', new Date().toISOString()).limit(25); // a blocchi: il resto arriva ai tick successivi
  for (const a of data || []) await push({ op: 'UPDATE', id: a.id, pro_id: L.pro_id });
}

async function tick() {
  const C = await cfg(); if (!C.id) return { skip: 'non configurato' };
  const { data } = await db.from('gcal_links').select('*'); let ok = 0;
  for (const L of data || []) {
    try { if (!L.channel_exp || Date.parse(L.channel_exp) < Date.now() + DAY) await watch(L, C); await watchAll(L, C); await sync(L, C); ok++; }
    catch (e) { console.error('gcal tick', L.pro_id, e); await db.from('gcal_links').update({ error: String((e as Error).message || e).slice(0, 200) }).eq('pro_id', L.pro_id); }
  }
  return { links: (data || []).length, ok };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  if (req.method === 'GET' && url.searchParams.get('v')) return J({ version: 'gcal-2026-12-20-r241', clients: true, actions: ['status', 'auth_url', 'sync', 'calendars', 'events', 'event_create', 'event_patch', 'event_delete', 'event_move', 'disconnect', 'setup'] });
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
    // Callback leggero: la prima sincronizzazione completa gira in background (o al primo tick),
    // così il ritorno dal consenso non esplode per limiti di risorse.
    const firstSync = (async () => { try { await watch(L, C); await watchAll(L, C); await sync(L, C); await pushExisting(L); } catch (e) { console.error('primo sync', e); } })();
    try { (globalThis as any).EdgeRuntime?.waitUntil(firstSync); } catch (_) { await firstSync; }
    return page('Google Calendar collegato', 'Da ora agenda e calendario restano allineati nei due sensi. La prima sincronizzazione può richiedere qualche minuto.', back);
  }
  // notifica di Google
  const chId = req.headers.get('x-goog-channel-id');
  if (chId) {
    if (req.headers.get('x-goog-resource-state') !== 'sync') {
      try {
        const C = await cfg();
        let done = false;
        try { const { data: row } = await db.from('gcal_calendars').select('*').eq('channel_id', chId).maybeSingle();
          if (row && req.headers.get('x-goog-channel-token') === row.channel_token) {
            const { data: L } = await db.from('gcal_links').select('*').eq('pro_id', row.pro_id).maybeSingle();
            if (L) { const list = await calList(L, C); const c = list.find(x => x.id === row.calendar_id); if (c) { await syncCalendar(L, C, c, row); await db.from('gcal_links').update({ last_sync: new Date().toISOString() }).eq('pro_id', L.pro_id); await refreshClientCal(L); done = true; } }
          } } catch (_) {}
        if (!done) { const { data: L } = await db.from('gcal_links').select('*').eq('channel_id', chId).maybeSingle();
          if (L && req.headers.get('x-goog-channel-token') === L.channel_token) await sync(L, C); }
      } catch (e) { console.error('notifica', e); }
    }
    return new Response('', { status: 200 });
  }
  let b: any = {}; try { b = await req.json(); } catch (_) {}
  if (b.action === 'push' || b.action === 'tick') {
    const C = await cfg(); if (!C.gcal_key || req.headers.get('x-gcal-key') !== C.gcal_key) return J({ error: 'non autorizzato' }, 401);
    try { return J(b.action === 'tick' ? await tick() : await push(b)); } catch (e) { console.error(b.action, e); return J({ error: String(e) }, 500); }
  }
  if (!b.action) { if (req.method === 'GET') return J({ ok: true, info: 'Google Calendar' }); return J({ error: 'azione mancante nella richiesta' }, 400); }
  const uo: any = await userOf(req); if (!uo.user) return J({ error: 'accedi di nuovo (' + uo.err + ')' }, 401); const user = uo.user;
  const C = await cfg(); const admin = !!C.admin_id && C.admin_id === user.id;
  // r241: il coach agisce sul Google Calendar del suo cliente, solo con il permesso del cliente
  if (b.client_id) {
    const cid = String(b.client_id);
    if (!uo.pro) return J({ error: 'solo il coach può modificare il calendario di un cliente' }, 403);
    const { data: cp } = await db.from('profiles').select('id,pro_id').eq('id', cid).maybeSingle();
    if (!cp || cp.pro_id !== user.id) return J({ error: 'non è un tuo cliente' }, 403);
    const { data: cc } = await db.from('client_cal').select('level,coach_edit').eq('client_id', cid).maybeSingle();
    const allowed = !!(cc && cc.level === 'full' && cc.coach_edit);
    const { data: LC } = await db.from('gcal_links').select('*').eq('pro_id', cid).maybeSingle();
    if (b.action === 'status') return J({ configured: !!(C.id && C.secret), connected: !!LC, email: LC?.email || '', last_sync: LC?.last_sync || null, error: LC?.error || '', allowed, level: cc?.level || 'off' });
    if (!allowed) return J({ error: 'il cliente non ha dato il permesso di modificare il suo calendario' }, 403);
    if (!LC) return J({ error: 'il cliente non ha collegato Google Calendar' }, 404);
    if (!C.id || !C.secret) return J({ error: 'non configurato' }, 409);
    const as = { cid, pro: user.id, by: b.by === 'ai' ? 'ai' : 'coach' };
    try {
      if (b.action === 'calendars') { const list = await calList(LC, C); list.forEach((c: any) => { if (c.id === LC.calendar_id) c.writable = true; }); const colors = await colorsOf(LC, C); return J({ ok: true, calendars: list, colors, primaryId: (list.find(x => x.primary) || {}).id || 'primary' }); }
      if (b.action === 'events') {
        const list = await calList(LC, C); list.forEach((c: any) => { if (c.id === LC.calendar_id) c.writable = true; });
        const timeMin = b.timeMin || new Date(Date.now() - 30 * DAY).toISOString(), timeMax = b.timeMax || new Date(Date.now() + 180 * DAY).toISOString();
        const events: any[] = []; for (const c of list.filter(x => x.selected)) { try { events.push(...await listEvents(LC, C, c, timeMin, timeMax)); } catch (e) { console.error('events cliente', c.id, e); } if (events.length > 4000) break; }
        return J({ ok: true, events, calendars: list });
      }
      if (b.action === 'event_create' || b.action === 'event_patch' || b.action === 'event_delete' || b.action === 'event_move') return await evAction(LC, C, b, as);
      if (b.action === 'sync') { const n = await sync(LC, C); return J({ ok: true, n }); }
    } catch (e) { return J({ error: String((e as Error).message || e) }, 502); }
    return J({ error: 'azione non disponibile sul calendario del cliente' }, 400);
  }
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
  if (b.action === 'sync') { try { if (!L.channel_exp || Date.parse(L.channel_exp) < Date.now() + DAY) await watch(L, C); await watchAll(L, C); const n = await sync(L, C); await pushExisting(L); return J({ ok: true, n }); } catch (e) { return J({ error: String((e as Error).message || e) }, 502); } }
  if (b.action === 'calendars') { try { const list = await calList(L, C); list.forEach((c: any) => { if (c.id === L.calendar_id) c.writable = true; }); await saveCalendars(L, list); const colors = await colorsOf(L, C); return J({ ok: true, calendars: list, colors, primaryId: (list.find(x => x.primary) || {}).id || 'primary' }); } catch (e) { return J({ error: String((e as Error).message || e) }, 502); } }
  if (b.action === 'events') {
    try {
      const list = await calList(L, C); list.forEach((c: any) => { if (c.id === L.calendar_id) c.writable = true; }); await saveCalendars(L, list);
      const want = Array.isArray(b.calendarIds) && b.calendarIds.length ? new Set(b.calendarIds) : null;
      const timeMin = b.timeMin || new Date(Date.now() - 30 * DAY).toISOString(), timeMax = b.timeMax || new Date(Date.now() + 180 * DAY).toISOString();
      const events: any[] = [];
      for (const c of list.filter(x => x.selected && (!want || want.has(x.id)))) { try { events.push(...await listEvents(L, C, c, timeMin, timeMax)); } catch (e) { console.error('events', c.id, e); } if (events.length > 4000) break; }
      return J({ ok: true, events, calendars: list });
    } catch (e) { return J({ error: String((e as Error).message || e) }, 502); }
  }
  if (b.action === 'event_create' || b.action === 'event_patch' || b.action === 'event_delete' || b.action === 'event_move') { try { return await evAction(L, C, b); } catch (e) { return J({ error: String((e as Error).message || e) }, 502); } }
  if (b.action === 'disconnect') {
    try { if (L.channel_id) await g(L, C, '/channels/stop', { method: 'POST', body: JSON.stringify({ id: L.channel_id, resourceId: L.channel_res }) }); } catch (_) {}
    try { for (const r of await calRows(L)) if (r.channel_id) await g(L, C, '/channels/stop', { method: 'POST', body: JSON.stringify({ id: r.channel_id, resourceId: r.channel_res }) }).catch(() => {}); } catch (_) {}
    if (L.refresh_token) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(L.refresh_token), { method: 'POST' }).catch(() => {});
    try { await db.from('gcal_calendars').delete().eq('pro_id', user.id); } catch (_) {}
    await db.from('gcal_links').delete().eq('pro_id', user.id); await db.from('gcal_busy').delete().eq('pro_id', user.id);
    await db.from('appointments').update({ gcal_id: null, gcal_etag: null }).eq('pro_id', user.id).not('gcal_id', 'is', null);
    return J({ ok: true });
  }
  return J({ error: 'azione sconosciuta' }, 400);
});
