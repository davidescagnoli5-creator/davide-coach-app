// Calendario.
//  GET /api/ical?t=TOKEN          → feed iCal personale (appuntamenti, spesa, pasti, integratori, allenamenti fatti) per Google, Apple, Outlook.
//  GET /api/ical?a=imp (Bearer)    → legge l'indirizzo iCal del calendario personale salvato dall'utente e restituisce gli eventi in JSON.
// Nessuna chiave segreta: il feed passa dalla funzione cal_feed (token segreto), l'import usa il token dell'utente (RLS).
import { SB, KEY, hdr, tokenOf, userOf } from './_sb.mjs';

const TZ = 'Europe/Rome';
const pad = n => String(n).padStart(2, '0');
const utc = d => { d = new Date(d); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`; };
const escT = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = l => { const out = []; let s = l; while (Buffer.byteLength(s) > 74) { let n = 74; while (Buffer.byteLength(s.slice(0, n)) > 74) n--; out.push(s.slice(0, n)); s = ' ' + s.slice(n); } out.push(s); return out.join('\r\n'); };
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const VTZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Rome', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const hm = t => { const m = String(t || '').match(/(\d{1,2})[:.](\d{2})/); return m ? [Math.min(23, +m[1]), Math.min(59, +m[2])] : null; };
const today = () => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); return p.replace(/-/g, ''); };
const firstOn = dows => { const t = today(); const d0 = new Date(Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8))); for (let k = 0; k < 7; k++) { const x = new Date(d0); x.setUTCDate(d0.getUTCDate() + k); if (dows.includes(x.getUTCDay())) return `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}`; } return t; };
const addMin = (h, m, add) => { const t = h * 60 + m + add; return [Math.floor(t / 60) % 24, t % 60]; };

function feed(F, host) {
  const o = F.opts || {}, now = utc(new Date()), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//App Salute//Calendario//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escT('App salute' + (F.name ? ' · ' + F.name : ''))}`, 'X-WR-TIMEZONE:Europe/Rome', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...VTZ];
  const ev = (uid, lines) => L.push('BEGIN:VEVENT', `UID:${uid}@${host}`, `DTSTAMP:${now}`, ...lines, 'END:VEVENT');
  const alarm = (min, txt) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escT(txt)}`, `TRIGGER:-PT${min}M`, 'END:VALARM'];
  (F.appts || []).forEach(a => ev('appt-' + a.id, [`DTSTART:${utc(a.start)}`, `DTEND:${utc(a.end)}`, `SUMMARY:${escT((a.title || 'Appuntamento') + (a.with ? ' · ' + a.with : ''))}`,
    a.place ? `LOCATION:${escT(a.place)}` : '', `STATUS:${a.status === 'requested' ? 'TENTATIVE' : 'CONFIRMED'}`, ...alarm(60, 'Appuntamento tra un\'ora')].filter(Boolean)));
  const S = F.shop;
  if (o.shop !== false && S && S.trip && Array.isArray(S.trip.dow) && S.trip.dow.length) {
    const t = hm(S.trip.time) || [10, 0], e = addMin(t[0], t[1], +S.trip.dur || 60);
    const left = (S.items || []).filter(i => !i.done).map(i => '- ' + i.n).slice(0, 60).join('\n');
    const d1 = firstOn(S.trip.dow);
    ev('shop-' + S.trip.dow.join(''), [`DTSTART;TZID=${TZ}:${d1}T${pad(t[0])}${pad(t[1])}00`, `DTEND;TZID=${TZ}:${d1}T${pad(e[0])}${pad(e[1])}00`, `RRULE:FREQ=WEEKLY;BYDAY=${S.trip.dow.map(d => BYDAY[d]).join(',')}`,
      'SUMMARY:Spesa', `DESCRIPTION:${escT((left ? 'Da prendere:\n' + left + '\n\n' : '') + 'Lista completa nell\'app: https://' + host + '/#nutrizione')}`, ...alarm(30, 'Spesa tra 30 minuti')]);
  }
  const P = F.plan;
  if (o.meals && P && Array.isArray(P.meals) && P.mode !== 'macros') P.meals.forEach((m, i) => { const t = hm(m.t); if (!t) return; const e = addMin(t[0], t[1], 30);
    const foods = Array.isArray(m.foods) && m.foods.length ? m.foods.map(f => `${f.n}${f.g ? ' ' + f.g + ' g' : f.q ? ' ' + f.q + ' ' + (f.u || '') : ''}`).join(', ') : (m.note || '');
    ev('meal-' + i, [`DTSTART;TZID=${TZ}:${today()}T${pad(t[0])}${pad(t[1])}00`, `DTEND;TZID=${TZ}:${today()}T${pad(e[0])}${pad(e[1])}00`, 'RRULE:FREQ=DAILY', `SUMMARY:${escT('🍽 ' + (m.n || 'Pasto'))}`, foods ? `DESCRIPTION:${escT(foods)}` : '', 'TRANSP:TRANSPARENT'].filter(Boolean)); });
  const SP = F.supp, SI = SP && (SP.items || SP.supps || SP.list);
  if (o.supps && Array.isArray(SI)) {
    const byT = {}; SI.forEach(s => { const w = String(s.time || s.t || s.when || s.timing || ''); const t = hm(w) || (/colazion|mattin|risveglio/i.test(w) ? [8, 0] : /pranzo/i.test(w) ? [13, 0] : /merenda|pomerigg/i.test(w) ? [17, 0] : /cena/i.test(w) ? [20, 0] : /sera|letto|dormire/i.test(w) ? [22, 30] : null); if (!t) return; const k = pad(t[0]) + pad(t[1]); (byT[k] = byT[k] || []).push(`${s.n || s.name || ''}${s.dose ? ' ' + s.dose : ''}`); });
    Object.entries(byT).forEach(([k, L2]) => { const e = addMin(+k.slice(0, 2), +k.slice(2), 5);
      ev('supp-' + k, [`DTSTART;TZID=${TZ}:${today()}T${k}00`, `DTEND;TZID=${TZ}:${today()}T${pad(e[0])}${pad(e[1])}00`, 'RRULE:FREQ=DAILY', `SUMMARY:${escT('💊 ' + L2.join(', '))}`, 'TRANSP:TRANSPARENT']); });
  }
  // r241: impegni messi da Meridian nella giornata (coach, AI confermata dal coach o "Metti in calendario" del cliente)
  (F.adds || []).forEach(a => ev('add-' + a.id, [`DTSTART:${utc(a.start)}`, `DTEND:${utc(a.end)}`, `SUMMARY:${escT(a.title || 'Impegno')}`,
    `DESCRIPTION:${escT((a.note ? a.note + '\n\n' : '') + (a.by === 'client' ? 'Messo da te con Meridian.' : a.by === 'ai' ? 'Proposto dall\'AI e confermato dal coach in Meridian.' : 'Messo dal coach in Meridian.'))}`, ...alarm(15, a.title || 'Impegno')]));
  if (o.workouts !== false) (F.logs || []).forEach(l => { const s = new Date(l.at); ev('wlog-' + l.id, [`DTSTART:${utc(s.getTime() - 3600e3)}`, `DTEND:${utc(s)}`, `SUMMARY:${escT('✓ ' + (l.name || 'Allenamento'))}`, 'TRANSP:TRANSPARENT']); });
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

/* ---------- lettura di un calendario iCal esterno ---------- */
function unfold(t) { return t.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, ''); }
function prop(line) { const i = line.indexOf(':'); if (i < 0) return null; const head = line.slice(0, i), val = line.slice(i + 1); const [name, ...ps] = head.split(';'); const P = {}; ps.forEach(p => { const [k, v] = p.split('='); P[k.toUpperCase()] = (v || '').replace(/"/g, ''); }); return { name: name.toUpperCase(), P, val }; }
function tzOff(tz, ms) { // minuti di differenza tra il fuso e UTC in quel momento
  try { const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms) / 6e4; } catch (e) { return tzOff(TZ, ms); }
}
const WIN = { 'W. Europe Standard Time': 'Europe/Rome', 'Central Europe Standard Time': 'Europe/Rome', 'Romance Standard Time': 'Europe/Paris', 'GMT Standard Time': 'Europe/London', 'UTC': 'UTC' };
function wall(y, mo, d, h, mi, s, tz) { const z = WIN[tz] || tz || TZ; const guess = Date.UTC(y, mo, d, h, mi, s); let ms = guess - tzOff(z, guess) * 6e4; ms = guess - tzOff(z, ms) * 6e4; return ms; }
function parseDT(p) {
  const v = p.val.trim(), m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/); if (!m) return null;
  const parts = [+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)];
  if (!m[4] || p.P.VALUE === 'DATE') return { allDay: true, parts, ms: Date.UTC(parts[0], parts[1], parts[2]) };
  if (m[7]) return { parts, ms: Date.UTC(...parts) };
  return { parts, tz: p.P.TZID || TZ, ms: wall(...parts, p.P.TZID || TZ) };
}
function dur(v) { const m = String(v).match(/^-?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/); if (!m) return 3600e3; return ((+m[1] || 0) * 7 * 864e5) + ((+m[2] || 0) * 864e5) + ((+m[3] || 0) * 3600e3) + ((+m[4] || 0) * 6e4) + ((+m[5] || 0) * 1e3); }
function parseIcs(text, from, to) {
  const lines = unfold(text).split('\n'); const evs = []; let cur = null, depth = 0;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') { cur = { ex: [] }; depth = 0; continue; }
    if (!cur) continue; if (l.startsWith('BEGIN:')) { depth++; continue; } if (l.startsWith('END:') && l !== 'END:VEVENT') { depth--; continue; }
    if (l === 'END:VEVENT') { evs.push(cur); cur = null; continue; } if (depth) continue;
    const p = prop(l); if (!p) continue;
    if (p.name === 'DTSTART') cur.s = parseDT(p); else if (p.name === 'DTEND') cur.e = parseDT(p); else if (p.name === 'DURATION') cur.dur = dur(p.val);
    else if (p.name === 'SUMMARY') cur.t = p.val.replace(/\\n/g, ' ').replace(/\\([,;\\])/g, '$1'); else if (p.name === 'LOCATION') cur.loc = p.val.replace(/\\([,;\\])/g, '$1');
    else if (p.name === 'RRULE') cur.rr = Object.fromEntries(p.val.split(';').map(x => x.split('='))); else if (p.name === 'UID') cur.uid = p.val;
    else if (p.name === 'EXDATE') p.val.split(',').forEach(v => { const d = parseDT({ val: v, P: p.P }); if (d) cur.ex.push(d.ms); });
    else if (p.name === 'RECURRENCE-ID') cur.rid = parseDT(p); else if (p.name === 'STATUS') cur.st = p.val; else if (p.name === 'TRANSP') cur.tr = p.val;
  }
  const over = new Set(evs.filter(e => e.rid).map(e => e.uid + '|' + e.rid.ms)); const out = [];
  for (const e of evs) {
    if (!e.s || e.st === 'CANCELLED') continue;
    const len = e.e ? e.e.ms - e.s.ms : e.dur != null ? e.dur : e.s.allDay ? 864e5 : 3600e3;
    const push = ms => { if (ms + len <= from || ms >= to) return; out.push({ s: new Date(ms).toISOString(), e: new Date(ms + len).toISOString(), t: e.t || '(senza titolo)', loc: e.loc || '', allDay: !!e.s.allDay, free: e.tr === 'TRANSPARENT' }); };
    if (!e.rr || e.rid) { push(e.s.ms); continue; }
    const fq = e.rr.FREQ, iv = +(e.rr.INTERVAL || 1), cnt = e.rr.COUNT ? +e.rr.COUNT : Infinity; const until = e.rr.UNTIL ? (parseDT({ val: e.rr.UNTIL, P: {} }) || {}).ms : Infinity;
    const days = e.rr.BYDAY ? e.rr.BYDAY.split(',').map(x => BYDAY.indexOf(x.replace(/^[-+\d]+/, ''))).filter(x => x >= 0) : null;
    const [y, mo, d, h, mi, s] = e.s.parts; let n = 0;
    const at = (Y, M, Dd) => e.s.allDay ? Date.UTC(Y, M, Dd) : e.s.tz ? wall(Y, M, Dd, h, mi, s, e.s.tz) : Date.UTC(Y, M, Dd, h, mi, s);
    for (let k = 0; k < 3000 && n < cnt; k++) {
      let cands = [];
      if (fq === 'DAILY') { const x = new Date(Date.UTC(y, mo, d + k * iv)); cands = [[x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]]; }
      else if (fq === 'WEEKLY') { const w0 = new Date(Date.UTC(y, mo, d - new Date(Date.UTC(y, mo, d)).getUTCDay() + k * 7 * iv)); cands = (days || [new Date(Date.UTC(y, mo, d)).getUTCDay()]).sort().map(wd => { const x = new Date(w0); x.setUTCDate(x.getUTCDate() + wd); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; }); }
      else if (fq === 'MONTHLY') { const x = new Date(Date.UTC(y, mo + k * iv, 1)); if (new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), d)).getUTCMonth() === x.getUTCMonth()) cands = [[x.getUTCFullYear(), x.getUTCMonth(), d]]; }
      else if (fq === 'YEARLY') cands = [[y + k * iv, mo, d]]; else break;
      let past = false;
      for (const c of cands) { const ms = at(...c); if (ms < e.s.ms) continue; if (ms > until || n >= cnt) { past = true; break; } n++; if (ms > to) { past = true; break; } if (!e.ex.includes(ms) && !over.has(e.uid + '|' + ms)) push(ms); }
      if (past) break;
    }
  }
  return out.sort((a, b) => a.s < b.s ? -1 : 1).slice(0, 1500);
}
function okUrl(u) { try { const x = new URL(u.replace(/^webcals?:\/\//i, 'https://')); if (x.protocol !== 'https:') return null; const h = x.hostname;
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(h) || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':') || h.startsWith('[')) return null; return x.toString(); } catch (e) { return null; } }

/* stessi eventi del feed, nel formato del calendario del telefono (app Android: expo-calendar) */
function toNative(text) {
  const un = v => v.replace(/\\n/g, '\n').replace(/\\([,;\\])/g, '$1');
  const out = []; let cur = null, inA = false;
  for (const l of unfold(text).split('\n')) {
    if (l === 'BEGIN:VEVENT') { cur = {}; continue; } if (!cur) continue;
    if (l === 'BEGIN:VALARM') { inA = true; continue; } if (l === 'END:VALARM') { inA = false; continue; }
    if (l === 'END:VEVENT') { if (cur.s) out.push({ title: cur.t || 'Evento', start: new Date(cur.s.ms).toISOString(), end: new Date((cur.e || cur.s).ms).toISOString(), notes: cur.d || '', loc: cur.loc || '', alarm: cur.al, weekly: cur.wk, daily: cur.dl || undefined, allDay: !!cur.s.allDay }); cur = null; continue; }
    const p = prop(l); if (!p) continue;
    if (inA) { const m = p.name === 'TRIGGER' && p.val.match(/^-PT(\d+)M$/); if (m) cur.al = +m[1]; continue; }
    if (p.name === 'DTSTART') cur.s = parseDT(p); else if (p.name === 'DTEND') cur.e = parseDT(p);
    else if (p.name === 'SUMMARY') cur.t = un(p.val); else if (p.name === 'DESCRIPTION') cur.d = un(p.val); else if (p.name === 'LOCATION') cur.loc = un(p.val);
    else if (p.name === 'RRULE') { const r = Object.fromEntries(p.val.split(';').map(x => x.split('='))); if (r.FREQ === 'DAILY') cur.dl = true; else if (r.FREQ === 'WEEKLY' && r.BYDAY) cur.wk = r.BYDAY.split(',').map(d => BYDAY.indexOf(d)).filter(i => i >= 0); }
  }
  return out;
}

export default async function handler(req, res) {
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'app-salute-davide.vercel.app';
  try {
    if (q.a === 'imp') {
      const tok = tokenOf(req), u = await userOf(tok); if (!u) return res.status(401).json({ error: 'Accesso richiesto' });
      let url = q.u ? okUrl(String(q.u)) : null;
      if (!url) { const r = await fetch(`${SB}/rest/v1/cal_feeds?select=import_url&user_id=eq.${u.id}`, { headers: hdr(tok) }); const j = await r.json(); url = j && j[0] && okUrl(j[0].import_url || ''); }
      if (!url) return res.status(200).json({ events: [], linked: false });
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
      let r; try { r = await fetch(url, { signal: ac.signal, redirect: 'follow', headers: { accept: 'text/calendar,*/*' } }); } finally { clearTimeout(to); }
      if (!r.ok) return res.status(200).json({ events: [], linked: true, error: `Il calendario risponde ${r.status}: controlla l'indirizzo` });
      const text = (await r.text()).slice(0, 4e6);
      if (!text.includes('BEGIN:VCALENDAR')) return res.status(200).json({ events: [], linked: true, error: 'L\'indirizzo non è un calendario iCal (.ics)' });
      const from = Date.now() - 7 * 864e5, until = Date.now() + 60 * 864e5;
      const cal = (text.match(/X-WR-CALNAME:(.*)/) || [])[1];
      res.setHeader('cache-control', 'private, max-age=300');
      return res.status(200).json({ events: parseIcs(text, from, until), linked: true, name: cal ? cal.trim() : '' });
    }
    const t = String(q.t || '').replace(/\.ics$/, '');
    if (!/^[a-f0-9]{20,80}$/.test(t)) return res.status(404).send('Calendario non trovato');
    const r = await fetch(`${SB}/rest/v1/rpc/cal_feed`, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_token: t }) });
    const F = r.ok ? await r.json() : null; if (!F) return res.status(404).send('Calendario non trovato o link rigenerato');
    try { const ra = await fetch(`${SB}/rest/v1/rpc/cal_feed_adds`, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_token: t }) }); if (ra.ok) { const A = await ra.json(); if (Array.isArray(A)) F.adds = A; } } catch (e) {} // step 69 non ancora applicato: il feed resta com'era
    if (q.f === 'native') { res.setHeader('cache-control', 'private, no-store'); return res.status(200).json({ events: toNative(feed(F, host)) }); }
    res.setHeader('content-type', 'text/calendar; charset=utf-8'); res.setHeader('cache-control', 'public, max-age=900'); res.setHeader('content-disposition', 'inline; filename="app-salute.ics"');
    return res.status(200).send(feed(F, host));
  } catch (e) { return res.status(500).json({ error: String(e.message || e) }); }
}
export { parseIcs, feed, toNative };
