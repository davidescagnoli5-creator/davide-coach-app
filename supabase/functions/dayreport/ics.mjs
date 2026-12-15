// GENERATO da tools/dayreport/build.mjs da web/api/ical.mjs: non modificare a mano.
const TZ = 'Europe/Rome';
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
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


export { parseIcs, okUrl, tzOff };
