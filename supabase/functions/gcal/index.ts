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
  if (role === 'pro' || role === 'coach' || role === 'professional') return { user: data.user };
  return { err: 'profilo non professionista (ruolo: ' + (role || 'nessun profilo') + ')' };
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

/* ---------- ricorrenze (r37): RRULE verso Google, taglio "successive", COUNT residuo ---------- */
function cleanRecurrence(v: any): string[] | undefined { // solo righe RRULE:/EXDATE:/RDATE: ben formate, max 12
  if (!Array.isArray(v)) return undefined;
  const out = v.map(x => String(x || '').trim()).filter(x => /^(RRULE|EXDATE|RDATE)(;[^:]*)?:/i.test(x) && x.length < 500).slice(0, 12);
  return out;
}
const DOWC: any = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
function parseRRule(s: string) {
  const r: any = { interval: 1, byday: [], bymonthday: [], bymonth: [] };
  String(s || '').replace(/^RRULE:/i, '').split(';').forEach(p => { const i = p.indexOf('='); if (i < 0) return; const k = p.slice(0, i).toUpperCase(), val = p.slice(i + 1);
    if (k === 'FREQ') r.freq = val.toUpperCase(); else if (k === 'INTERVAL') r.interval = Math.max(1, +val || 1);
    else if (k === 'COUNT') r.count = +val || null; else if (k === 'UNTIL') r.until = val;
    else if (k === 'BYDAY') r.byday = val.split(',').map(x => { const m = x.trim().match(/^([+-]?\d+)?([A-Z]{2})$/); return m ? { ord: m[1] ? +m[1] : null, dow: DOWC[m[2]] } : null; }).filter(Boolean);
    else if (k === 'BYMONTHDAY') r.bymonthday = val.split(',').map(Number).filter(Boolean);
    else if (k === 'BYMONTH') r.bymonth = val.split(',').map(Number).filter(Boolean); });
  return r.freq ? r : null;
}
function buildRRule(r: any) {
  const p = ['FREQ=' + r.freq]; if (r.interval > 1) p.push('INTERVAL=' + r.interval);
  if (r.byday && r.byday.length) p.push('BYDAY=' + r.byday.map((b: any) => (b.ord != null ? b.ord : '') + Object.keys(DOWC).find(k => DOWC[k] === b.dow)).join(','));
  if (r.bymonthday && r.bymonthday.length) p.push('BYMONTHDAY=' + r.bymonthday.join(','));
  if (r.bymonth && r.bymonth.length) p.push('BYMONTH=' + r.bymonth.join(','));
  if (r.count) p.push('COUNT=' + r.count); else if (r.until) p.push('UNTIL=' + r.until);
  return 'RRULE:' + p.join(';');
}
function wallParts(d: Date, tz: string) { // componenti di parete nel fuso dell'evento (per contare le occorrenze come Google)
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz || TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const o: any = {}; f.formatToParts(d).forEach(x => o[x.type] = +x.value); return o;
}
function countBefore(rruleStr: string, masterStart: any, origStart: string): number { // occorrenze con inizio < origStart (ora di parete)
  const r = parseRRule(rruleStr); if (!r) return 0;
  const allDay = !!masterStart?.date;
  const s0 = allDay ? new Date(masterStart.date + 'T00:00:00Z') : new Date(masterStart.dateTime);
  const orig = allDay ? new Date(String(origStart).slice(0, 10) + 'T00:00:00Z') : new Date(origStart);
  const tz = masterStart?.timeZone || TZ;
  const w0 = allDay ? { year: s0.getUTCFullYear(), month: s0.getUTCMonth() + 1, day: s0.getUTCDate(), hour: 0, minute: 0, second: 0 } : wallParts(s0, tz);
  const wo = allDay ? { year: orig.getUTCFullYear(), month: orig.getUTCMonth() + 1, day: orig.getUTCDate(), hour: 0, minute: 0, second: 0 } : wallParts(orig, tz);
  const mk = (y: number, mo: number, d: number) => Date.UTC(y, mo - 1, d, w0.hour, w0.minute, w0.second);
  const t0 = mk(w0.year, w0.month, w0.day), tOrig = Date.UTC(wo.year, wo.month - 1, wo.day, wo.hour, wo.minute, wo.second);
  const dim = (y: number, mo: number) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const out: number[] = []; let guard = 0;
  const push = (t: number) => { if (t >= t0 && t < tOrig) out.push(t); };
  if (r.freq === 'DAILY') { for (let t = t0; t < tOrig && guard++ < 5000; t += r.interval * 864e5) push(t); }
  else if (r.freq === 'WEEKLY') { const days = r.byday.length ? r.byday.map((b: any) => b.dow) : [new Date(t0).getUTCDay()]; const base = t0 - new Date(t0).getUTCDay() * 864e5;
    for (let w = 0; guard++ < 5000; w += r.interval) { let any = false; for (const dow of days) { const t = base + (w * 7 + dow) * 864e5; if (t < tOrig + 7 * 864e5) any = true; push(t); } if (!any || base + w * 7 * 864e5 >= tOrig) break; } }
  else if (r.freq === 'MONTHLY' || r.freq === 'YEARLY') { const step = r.freq === 'YEARLY' ? 12 * r.interval : r.interval;
    for (let k = 0; guard++ < 5000; k++) { const y = w0.year + Math.floor((w0.month - 1 + k * step) / 12), mo = ((w0.month - 1 + k * step) % 12) + 1; if (Date.UTC(y, mo - 1, 1) >= tOrig + 32 * 864e5) break;
      if (r.freq === 'YEARLY' && r.bymonth.length && !r.bymonth.includes(mo)) continue;
      if (r.byday.length) for (const b of r.byday) { const first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(); let d = 1 + ((b.dow - first + 7) % 7); if (b.ord == null) { for (; d <= dim(y, mo); d += 7) push(mk(y, mo, d)); } else if (b.ord > 0) { d += (b.ord - 1) * 7; if (d <= dim(y, mo)) push(mk(y, mo, d)); } else { let last = d; while (last + 7 <= dim(y, mo)) last += 7; push(mk(y, mo, last + (b.ord + 1) * 7)); } }
      else (r.bymonthday.length ? r.bymonthday : [w0.day]).forEach((md: number) => { const d = md > 0 ? md : dim(y, mo) + md + 1; if (d >= 1 && d <= dim(y, mo)) push(mk(y, mo, d)); }); } }
  return out.length;
}
function truncateRecurrence(recurrence: string[], masterStart: any, origStart: string): string[] { // master vecchio: finisce prima dell'occorrenza (COUNT residuo o UNTIL)
  return (recurrence || []).map(line => {
    if (!/^RRULE:/i.test(line)) return line;
    const r = parseRRule(line); if (!r) return line;
    if (r.count) { r.count = Math.max(1, countBefore(line, masterStart, origStart)); r.until = null; }
    else if (masterStart?.date) { const d = new Date(String(origStart).slice(0, 10) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); r.until = d.toISOString().slice(0, 10).replace(/-/g, ''); }
    else r.until = new Date(Date.parse(origStart) - 1000).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    return buildRRule(r);
  });
}
function residualRecurrence(recurrence: string[], masterStart: any, origStart: string): string[] { // master nuovo: COUNT residuo come Google
  return (recurrence || []).map(line => { if (!/^RRULE:/i.test(line)) return line; const r = parseRRule(line); if (r && r.count) { r.count = Math.max(1, r.count - countBefore(line, masterStart, origStart)); return buildRRule(r); } return line; });
}
const evStartIso = (t: any) => t?.dateTime || (t?.date ? t.date + 'T00:00:00Z' : '');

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
async function sync(L: any, C: any) { return syncAll(L, C); } // compatibilità: tutti i chiamanti storici passano di qui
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
  if (own && ev.recurringEventId) { // r37: occorrenza di un master app — non sovrascrivere il master; resta visibile come impegno Google
    if (ev.status === 'cancelled' || ev.transparency === 'transparent') { await delBusy(L, c, ev.id); return; }
    const s = evTime(ev.start), e = evTime(ev.end); if (!s || !e) return;
    await upsertBusy(L, c, ev, s, e); return;
  }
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
  recurringEventId: ev.recurringEventId || '', originalStartTime: ev.originalStartTime?.dateTime || ev.originalStartTime?.date || '', recurrence: Array.isArray(ev.recurrence) ? ev.recurrence : [], status: ev.status || 'confirmed',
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
  const rec = cleanRecurrence(e.recurrence); if (rec !== undefined) o.recurrence = rec; // r37: RRULE/EXDATE verso Google ([] = togli la ricorrenza)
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
  // r37: le occorrenze espanse non portano la RRULE del master: la recupero una volta per serie e la allego
  const mids = [...new Set(out.map((e: any) => e.recurringEventId).filter(Boolean))].slice(0, 40);
  if (mids.length) { const byMid = new Map<string, string[]>();
    await Promise.all(mids.map(async (mid: string) => { try { const mr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(mid)}`); if (mr.ok && Array.isArray(mr.j.recurrence)) byMid.set(mid, mr.j.recurrence); } catch (_) {} }));
    out.forEach((e: any) => { if (e.recurringEventId && byMid.has(e.recurringEventId)) e.recurrence = byMid.get(e.recurringEventId); }); }
  return out;
}
async function evAction(L: any, C: any, b: any) {
  const list = await calList(L, C); const c = list.find(x => x.id === b.calendarId) || (b.calendarId === 'primary' ? list.find(x => x.primary) : null);
  if (!c) return J({ error: 'calendario non trovato' }, 404);
  const refresh = async () => { try { await saveCalendars(L, list); const rows = await calRows(L); await syncCalendar(L, C, c, rows.find((r: any) => r.calendar_id === c.id)); } catch (_) {} };
  if (b.action === 'event_create') {
    if (!writable(c)) return J({ error: 'questo calendario è in sola lettura' }, 403);
    const r = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify(buildEv(b.event || {})) });
    if (!r.ok) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
    await refresh(); return J({ ok: true, event: norm(r.j, c) });
  }
  if (b.action === 'event_patch') {
    // come per l'eliminazione: il calendario dell'app è nostro, la scrittura si tenta anche se calendarList lo dichiara reader
    if (!writable(c) && c.id !== L.calendar_id) return J({ error: 'questo calendario è in sola lettura' }, 403);
    const series = b.scope === 'series' && b.recurringEventId;
    const following = b.scope === 'following' && b.recurringEventId && b.originalStartTime;
    if (following) { // r37: tronca il master prima dell'occorrenza e crea un master nuovo da lì (come Google)
      const mr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(b.recurringEventId)}`);
      if (!mr.ok) return J({ error: 'Google: ' + (mr.j?.error?.message || mr.status) }, 502);
      const master = mr.j; const mStartIso = evStartIso(master.start);
      const isFirst = mStartIso && Math.abs(Date.parse(mStartIso) - Date.parse(evStartIso({ dateTime: b.originalStartTime, date: /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? b.originalStartTime : undefined }))) < 1000;
      if (!isFirst) {
        const tr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(b.recurringEventId)}`, { method: 'PATCH', body: JSON.stringify({ recurrence: truncateRecurrence(master.recurrence || [], master.start, b.originalStartTime) }) });
        if (!tr.ok) return J({ error: 'Google: ' + (tr.j?.error?.message || tr.status) }, 502);
        const durMs = Date.parse(evStartIso(master.end)) - Date.parse(mStartIso);
        const nb: any = { summary: master.summary, location: master.location || '', description: master.description || '', colorId: master.colorId, reminders: master.reminders, extendedProperties: master.extendedProperties };
        const patchBody = buildEv(b.event || {}, true);
        Object.assign(nb, patchBody);
        if (!nb.start) { const sIso = /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? null : b.originalStartTime;
          if (sIso) { nb.start = { dateTime: sIso, timeZone: master.start?.timeZone || TZ }; nb.end = { dateTime: new Date(Date.parse(sIso) + durMs + (+b.event?.endShiftMs || 0)).toISOString(), timeZone: master.start?.timeZone || TZ }; }
          else { nb.start = { date: b.originalStartTime }; nb.end = { date: new Date(Date.parse(b.originalStartTime + 'T00:00:00Z') + durMs).toISOString().slice(0, 10) }; } }
        else if (b.event?.endShiftMs != null && nb.end?.dateTime) nb.end = { dateTime: new Date(Date.parse(nb.end.dateTime) + (+b.event.endShiftMs || 0)).toISOString(), timeZone: nb.end.timeZone || TZ };
        nb.recurrence = cleanRecurrence(b.event?.recurrence) ?? residualRecurrence(master.recurrence || [], master.start, b.originalStartTime);
        if (nb.colorId == null) delete nb.colorId; if (!nb.reminders) delete nb.reminders; if (!nb.extendedProperties) delete nb.extendedProperties;
        const cr = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify(nb) });
        if (!cr.ok) return J({ error: 'Google: ' + (cr.j?.error?.message || cr.status) }, 502);
        await refresh(); return J({ ok: true, event: norm(cr.j, c) });
      } // prima occorrenza: "successive" = tutta la serie, prosegue come patch serie
    }
    const target = (series || following) ? b.recurringEventId : b.eventId; if (!target) return J({ error: 'evento non indicato' }, 400);
    let body = buildEv(b.event || {}, true);
    if ((series || following) && b.originalStartTime && body.start?.dateTime && !(b.event && (b.event.shiftMs != null || b.event.endShiftMs != null))) { // editor serie: sposta il DTSTART del master dello stesso delta dell'occorrenza, senza perdere le occorrenze passate
      const gr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`);
      if (gr.ok && gr.j.start?.dateTime) { const delta = Date.parse(body.start.dateTime) - Date.parse(b.originalStartTime); const durB = Date.parse(body.end.dateTime) - Date.parse(body.start.dateTime);
        body.start = { dateTime: new Date(Date.parse(gr.j.start.dateTime) + delta).toISOString(), timeZone: gr.j.start.timeZone || TZ };
        body.end = { dateTime: new Date(Date.parse(body.start.dateTime) + durB).toISOString(), timeZone: gr.j.start.timeZone || TZ }; } }
    if (b.event && (b.event.shiftMs != null || b.event.endShiftMs != null)) { // trascinamento di una serie: sposta inizio/fine dell'evento madre dello stesso delta
      const gr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`);
      if (!gr.ok) return J({ error: 'Google: ' + (gr.j?.error?.message || gr.status) }, 502);
      const sh = +b.event.shiftMs || 0, esh = +b.event.endShiftMs || 0;
      const shiftT = (t: any, ms: number) => t && t.date ? { date: new Date(Date.parse(t.date + 'T00:00:00Z') + ms).toISOString().slice(0, 10) } : { dateTime: new Date(Date.parse(t.dateTime) + ms).toISOString(), timeZone: t.timeZone || TZ };
      body = { start: shiftT(gr.j.start, sh), end: shiftT(gr.j.end, sh + esh) };
    }
    let r = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`, { method: 'PATCH', body: JSON.stringify(body) });
    if (!r.ok && !series && !following && b.recurringEventId && b.originalStartTime) { // occorrenza singola: creo l'eccezione
      const orig = /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? { date: b.originalStartTime } : { dateTime: b.originalStartTime };
      r = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify({ ...body, recurringEventId: b.recurringEventId, originalStartTime: orig }) });
    }
    if (!r.ok) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
    await refresh(); return J({ ok: true, event: norm(r.j, c) });
  }
  if (b.action === 'event_delete') {
    // il calendario dell'app (quello dove vivono gli appuntamenti) è nostro: l'eliminazione si tenta anche se
    // calendarList lo dichiara reader; se Google rifiuta davvero, l'errore Google viene riportato com'è
    if (!writable(c) && c.id !== L.calendar_id) return J({ error: 'questo calendario è in sola lettura' }, 403);
    const series = b.scope === 'series' && b.recurringEventId;
    if (b.scope === 'following' && b.recurringEventId && b.originalStartTime) { // r37: elimina da questa occorrenza in poi = tronca il master
      const mr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(b.recurringEventId)}`);
      if (!mr.ok) return J({ error: 'Google: ' + (mr.j?.error?.message || mr.status) }, 502);
      const mStartIso = evStartIso(mr.j.start); const oIso = /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? b.originalStartTime + 'T00:00:00Z' : b.originalStartTime;
      if (mStartIso && Math.abs(Date.parse(mStartIso) - Date.parse(oIso)) < 1000) { const dr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(b.recurringEventId)}`, { method: 'DELETE' }); if (!dr.ok && dr.status !== 404 && dr.status !== 410) return J({ error: 'Google: ' + (dr.j?.error?.message || dr.status) }, 502); }
      else { const tr = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(b.recurringEventId)}`, { method: 'PATCH', body: JSON.stringify({ recurrence: truncateRecurrence(mr.j.recurrence || [], mr.j.start, b.originalStartTime) }) }); if (!tr.ok) return J({ error: 'Google: ' + (tr.j?.error?.message || tr.status) }, 502); }
      await refresh(); return J({ ok: true });
    }
    const target = series ? b.recurringEventId : b.eventId; if (!target) return J({ error: 'evento non indicato' }, 400);
    let r = await g(L, C, `/calendars/${enc(c.id)}/events/${enc(target)}`, { method: 'DELETE' });
    if (!r.ok && !series && b.recurringEventId && b.originalStartTime) {
      const orig = /^\d{4}-\d{2}-\d{2}$/.test(b.originalStartTime) ? { date: b.originalStartTime } : { dateTime: b.originalStartTime };
      r = await g(L, C, `/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify({ recurringEventId: b.recurringEventId, originalStartTime: orig, status: 'cancelled' }) });
    }
    if (!r.ok && r.status !== 404 && r.status !== 410) return J({ error: 'Google: ' + (r.j?.error?.message || r.status) }, 502);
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
  const ev: any = { summary: (a.status === 'requested' ? 'Richiesta: ' : '') + (a.title || a.kind) + (who ? ' · ' + who : ''), location: a.place || '', description: (a.note ? a.note + '\n\n' : '') + 'Dall\'agenda dell\'app coach.',
    start: { dateTime: a.starts_at }, end: { dateTime: a.ends_at }, status: a.status === 'requested' ? 'tentative' : 'confirmed', extendedProperties: { private: { dcApp: String(a.id) } } };
  // r37: ricorrenza dell'appuntamento app → Google (RRULE + EXDATE per le occorrenze annullate; override come eccezioni)
  let exs: any[] = [];
  if ('rrule' in a) { try { const xr = await db.from('appointment_exceptions').select('*').eq('appointment_id', a.id); exs = xr.data || []; } catch (_) {}
    const zfmt = (d: string) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    ev.recurrence = a.rrule ? ['RRULE:' + a.rrule, ...exs.filter((x: any) => x.cancelled).map((x: any) => 'EXDATE:' + zfmt(x.orig_start))] : []; }
  let r = a.gcal_id ? await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(a.gcal_id)}`, { method: 'PATCH', body: JSON.stringify(ev) }) : null;
  if (!r || r.status === 404 || r.status === 410) r = await g(L, C, `/calendars/${cal(L)}/events`, { method: 'POST', body: JSON.stringify(ev) });
  if (!r.ok) { await db.from('gcal_links').update({ error: 'Invio a Google non riuscito (' + r.status + ')' }).eq('pro_id', L.pro_id); return { error: r.status }; }
  await db.from('appointments').update({ gcal_id: r.j.id, gcal_etag: r.j.etag }).eq('id', a.id);
  if (a.rrule) for (const x of exs.filter((y: any) => !y.cancelled && y.starts_at)) { // occorrenze spostate/modificate: eccezioni Google (best effort)
    try { const zfmt = (d: string) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
      const instId = r.j.id + '_' + zfmt(x.orig_start);
      const xb = { summary: (x.title || a.title || a.kind) + (who ? ' · ' + who : ''), location: x.place || a.place || '', description: ev.description, start: { dateTime: x.starts_at }, end: { dateTime: x.ends_at || new Date(Date.parse(x.starts_at) + (Date.parse(a.ends_at) - Date.parse(a.starts_at))).toISOString() }, status: 'confirmed' };
      let xr2 = await g(L, C, `/calendars/${cal(L)}/events/${encodeURIComponent(instId)}`, { method: 'PATCH', body: JSON.stringify(xb) });
      if (!xr2.ok) await g(L, C, `/calendars/${cal(L)}/events`, { method: 'POST', body: JSON.stringify({ ...xb, recurringEventId: r.j.id, originalStartTime: { dateTime: x.orig_start } }) });
    } catch (_) {} }
  return { ok: true };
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
  if (req.method === 'GET' && url.searchParams.get('v')) return J({ version: 'gcal-2026-12-11-r6-ricorrenze', actions: ['status', 'auth_url', 'sync', 'calendars', 'events', 'event_create', 'event_patch', 'event_delete', 'event_move', 'disconnect', 'setup'] });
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
            if (L) { const list = await calList(L, C); const c = list.find(x => x.id === row.calendar_id); if (c) { await syncCalendar(L, C, c, row); await db.from('gcal_links').update({ last_sync: new Date().toISOString() }).eq('pro_id', L.pro_id); done = true; } }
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
  const uo = await userOf(req); if (!uo.user) return J({ error: 'accedi come coach (' + uo.err + ')' }, 401); const user = uo.user;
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
