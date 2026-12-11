/* Ricorrenze appuntamenti (r20-B): regole tipo Google Calendar, parità RRULE.
   Modello: evento master con campo rrule (stringa RRULE senza prefisso, es. "FREQ=WEEKLY;BYDAY=MO,WE")
   + eccezioni per singola occorrenza (override o cancellazione) identificate dall'orario originale.
   Tutta la logica è pura e lavora sull'ora di parete locale dell'evento (stesso orario a ogni occorrenza,
   anche con cambio ora legale: le occorrenze si costruiscono da componenti locali, mai sommando ms fissi).
   window.RECUR: parse, build, expand, describe, preset, applyEdit, applyDelete, reminders, exdates. */
(() => {
  const DOW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']; // indice = Date.getDay()
  const DOW_IT = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const ORD_IT = { 1: 'primo', 2: 'secondo', 3: 'terzo', 4: 'quarto', 5: 'quinto', '-1': 'ultimo' };
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const atTime = (d, ref) => { const x = new Date(d); x.setHours(ref.getHours(), ref.getMinutes(), ref.getSeconds() || 0, 0); return x; };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dim = (y, m) => new Date(y, m + 1, 0).getDate(); // giorni nel mese (m 0-based)

  /* ---------- parse / build RRULE ---------- */
  function parse(rrule) {
    if (!rrule) return null;
    const s = String(rrule).replace(/^RRULE:/i, '').trim(); if (!s) return null;
    const r = { freq: '', interval: 1, byday: [], bymonthday: [], bymonth: [], bysetpos: [], count: null, until: null, wkst: 'MO' };
    s.split(';').forEach(p => {
      const i = p.indexOf('='); if (i < 0) return;
      const k = p.slice(0, i).trim().toUpperCase(), v = p.slice(i + 1).trim();
      if (k === 'FREQ') r.freq = v.toUpperCase();
      else if (k === 'INTERVAL') r.interval = Math.max(1, parseInt(v, 10) || 1);
      else if (k === 'COUNT') r.count = Math.max(1, parseInt(v, 10) || 1);
      else if (k === 'UNTIL') r.until = parseUntil(v);
      else if (k === 'WKST') r.wkst = v.toUpperCase();
      else if (k === 'BYDAY') r.byday = v.split(',').map(x => { const m = x.trim().match(/^(-?\d+)?([A-Z]{2})$/i); return m ? { ord: m[1] ? parseInt(m[1], 10) : null, dow: DOW.indexOf(m[2].toUpperCase()) } : null; }).filter(x => x && x.dow >= 0);
      else if (k === 'BYMONTHDAY') r.bymonthday = v.split(',').map(x => parseInt(x, 10)).filter(n => n >= -31 && n <= 31 && n !== 0);
      else if (k === 'BYMONTH') r.bymonth = v.split(',').map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 12);
      else if (k === 'BYSETPOS') r.bysetpos = v.split(',').map(x => parseInt(x, 10)).filter(n => n !== 0);
    });
    return r.freq ? r : null;
  }
  function parseUntil(v) { // 20261231 | 20261231T235959Z | 20261231T100000
    const m = String(v).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/); if (!m) return null;
    if (m[7]) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59), +(m[6] || 59)));
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59), +(m[6] || 59));
  }
  const untilStr = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; // solo data: Google accetta UNTIL a data per eventi con ora? no: serve datetime UTC -> usiamo fine giornata UTC
  function build(r) {
    if (!r || !r.freq) return '';
    const p = ['FREQ=' + r.freq];
    if (r.interval > 1) p.push('INTERVAL=' + r.interval);
    if (r.bymonth && r.bymonth.length) p.push('BYMONTH=' + r.bymonth.join(','));
    if (r.byday && r.byday.length) p.push('BYDAY=' + r.byday.map(b => (b.ord != null ? b.ord : '') + DOW[b.dow]).join(','));
    if (r.bymonthday && r.bymonthday.length) p.push('BYMONTHDAY=' + r.bymonthday.join(','));
    if (r.bysetpos && r.bysetpos.length) p.push('BYSETPOS=' + r.bysetpos.join(','));
    if (r.count) p.push('COUNT=' + r.count);
    else if (r.until) { const u = new Date(r.until); p.push('UNTIL=' + `${u.getUTCFullYear()}${pad(u.getUTCMonth() + 1)}${pad(u.getUTCDate())}T${pad(u.getUTCHours())}${pad(u.getUTCMinutes())}${pad(u.getUTCSeconds())}Z`); }
    return p.join(';');
  }

  /* ---------- espansione occorrenze ---------- */
  function monthDays(y, m, r, refDay) { // giorni del mese (date locali a mezzanotte) secondo la regola mensile
    const out = [], n = dim(y, m);
    const push = d => { if (d >= 1 && d <= n) out.push(new Date(y, m, d)); };
    if (r.byday && r.byday.length) { // per giorno della settimana: ordinale (1MO) o tutti i quel giorno
      r.byday.forEach(b => {
        const all = []; for (let d = 1; d <= n; d++) if (new Date(y, m, d).getDay() === b.dow) all.push(d);
        if (b.ord == null) all.forEach(push);
        else if (b.ord > 0) push(all[b.ord - 1]);
        else push(all[all.length + b.ord]);
      });
    } else if (r.bymonthday && r.bymonthday.length) { // per data
      r.bymonthday.forEach(d => push(d > 0 ? d : n + d + 1));
    } else push(refDay); // stesso giorno del mese del master (mesi corti: salta, come Google)
    return [...new Map(out.map(d => [+d, d])).values()].sort((a, b) => a - b);
  }
  function expand(rrule, start, from, to, exdates) {
    const r = typeof rrule === 'string' ? parse(rrule) : rrule;
    const s0 = new Date(start); if (!r || isNaN(s0)) return [];
    const ex = new Set((exdates || []).map(x => +new Date(x)));
    const out = []; let made = 0; const cap = 2000; // tetto di sicurezza
    const ok = d => { // d = inizio occorrenza (con ora del master)
      if (d < s0) return false;
      if (r.until && d > r.until) return false;
      made++; if (r.count && made > r.count) return false;
      if (d >= from && d < to && !ex.has(+d)) out.push(new Date(d));
      return !(r.count && made >= r.count);
    };
    const step = () => made < cap && !(r.count && made >= r.count);
    if (r.freq === 'DAILY') {
      for (let d = day0(s0); step() && d < to; d = addD(d, r.interval)) { if (!ok(atTime(d, s0))) break; if (r.until && atTime(d, s0) > r.until) break; }
    } else if (r.freq === 'WEEKLY') {
      const days = (r.byday && r.byday.length ? r.byday.map(b => b.dow) : [s0.getDay()]).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      let mon = day0(s0); mon = addD(mon, -((mon.getDay() + 6) % 7)); // lunedì della settimana del master
      outer: for (; step() && mon < to; mon = addD(mon, 7 * r.interval)) {
        for (const dow of days) { const d = addD(mon, (dow + 6) % 7); if (d >= to && atTime(d, s0) >= to && !(r.count)) break outer; if (!ok(atTime(d, s0))) { if (r.until && atTime(d, s0) > r.until) break outer; if (r.count && made >= r.count) break outer; } }
      }
    } else if (r.freq === 'MONTHLY') {
      let y = s0.getFullYear(), m = s0.getMonth();
      outer: for (; step();) {
        for (const d of monthDays(y, m, r, s0.getDate())) { const t = atTime(d, s0); if (t >= to && !r.count) break outer; if (!ok(t)) { if (r.until && t > r.until) break outer; if (r.count && made >= r.count) break outer; } }
        m += r.interval; y += Math.floor(m / 12); m = m % 12;
        if (new Date(y, m, 1) >= to && !r.count) break;
      }
    } else if (r.freq === 'YEARLY') {
      const months = (r.bymonth && r.bymonth.length ? r.bymonth : [s0.getMonth() + 1]).slice().sort((a, b) => a - b);
      outer: for (let y = s0.getFullYear(); step(); y += r.interval) {
        for (const mm of months) for (const d of monthDays(y, mm - 1, r, s0.getDate())) { const t = atTime(d, s0); if (t >= to && !r.count) break outer; if (!ok(t)) { if (r.until && t > r.until) break outer; if (r.count && made >= r.count) break outer; } }
        if (new Date(y + r.interval, 0, 1) >= to && !r.count) break;
      }
    }
    return out.sort((a, b) => a - b);
  }
  const exdates = exceptions => (exceptions || []).map(x => x.origStart); // ogni eccezione (override o cancellazione) esclude l'occorrenza originale

  /* ---------- occorrenze con eccezioni applicate ---------- */
  function occurrences(master, exceptions, from, to) {
    // master: {starts_at, ends_at, rrule}; exceptions: [{origStart, cancelled, starts_at?, ends_at?, title?, place?, note?}]
    const s0 = new Date(master.starts_at), dur = new Date(master.ends_at) - s0;
    if (!master.rrule) return [{ master, origStart: s0, s: s0, e: new Date(+s0 + dur), ex: null }];
    const base = expand(master.rrule, s0, from, to, exdates(exceptions));
    const rawSet = new Set(expand(master.rrule, s0, new Date(0), to, []).map(d => +d)); // occorrenze reali della regola: eccezioni fuori regola (es. dopo un taglio "successive") non creano fantasmi
    const out = base.map(s => ({ master, origStart: s, s, e: new Date(+s + dur), ex: null }));
    (exceptions || []).forEach(x => {
      if (x.cancelled || !rawSet.has(+new Date(x.origStart))) return;
      const s = new Date(x.starts_at || x.origStart);
      if (s >= from && s < to) out.push({ master, origStart: new Date(x.origStart), s, e: new Date(x.ends_at || (+s + dur)), ex: x });
    });
    return out.sort((a, b) => a.s - b.s);
  }

  /* ---------- descrizione in italiano ---------- */
  function describe(rrule, start) {
    const r = typeof rrule === 'string' ? parse(rrule) : rrule; if (!r) return 'Non si ripete';
    const s0 = new Date(start); let t = '';
    if (r.freq === 'DAILY') t = r.interval > 1 ? `Ogni ${r.interval} giorni` : 'Ogni giorno';
    else if (r.freq === 'WEEKLY') {
      const days = (r.byday && r.byday.length ? r.byday.map(b => DOW_IT[b.dow]) : [DOW_IT[s0.getDay()]]);
      t = (r.interval > 1 ? `Ogni ${r.interval} settimane` : 'Ogni settimana') + ' · ' + days.join(', ');
    } else if (r.freq === 'MONTHLY') {
      const base = r.interval > 1 ? `Ogni ${r.interval} mesi` : 'Ogni mese';
      if (r.byday && r.byday.length) t = base + ' · ' + r.byday.map(b => b.ord != null ? `${ORD_IT[b.ord] || b.ord + '°'} ${DOW_IT[b.dow]}` : `ogni ${DOW_IT[b.dow]}`).join(', ');
      else t = base + ' · giorno ' + ((r.bymonthday && r.bymonthday[0]) || s0.getDate());
    } else if (r.freq === 'YEARLY') t = (r.interval > 1 ? `Ogni ${r.interval} anni` : 'Ogni anno') + ' · ' + s0.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
    if (r.count) t += ` · ${r.count} volte`;
    else if (r.until) t += ' · fino al ' + new Date(r.until).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
    return t;
  }
  const nthWeekday = d => Math.ceil(d.getDate() / 7); // ordinale del giorno nel mese (1..5); Google usa 1..4/-1: 5 -> -1 se è l'ultimo
  function preset(name, start) {
    const s0 = new Date(start);
    if (name === 'daily') return { freq: 'DAILY', interval: 1, byday: [], bymonthday: [], bymonth: [], count: null, until: null };
    if (name === 'weekly') return { freq: 'WEEKLY', interval: 1, byday: [{ ord: null, dow: s0.getDay() }], bymonthday: [], bymonth: [], count: null, until: null };
    if (name === 'monthly-date') return { freq: 'MONTHLY', interval: 1, byday: [], bymonthday: [s0.getDate()], bymonth: [], count: null, until: null };
    if (name === 'monthly-weekday') { const n = nthWeekday(s0); const isLast = s0.getDate() + 7 > dim(s0.getFullYear(), s0.getMonth()); return { freq: 'MONTHLY', interval: 1, byday: [{ ord: n === 5 || (n === 4 && isLast) ? -1 : n, dow: s0.getDay() }], bymonthday: [], bymonth: [], count: null, until: null }; }
    if (name === 'yearly') return { freq: 'YEARLY', interval: 1, byday: [], bymonthday: [s0.getDate()], bymonth: [s0.getMonth() + 1], count: null, until: null };
    return null;
  }

  /* ---------- operazioni con ambito sul modello dati app ----------
     Stato: { masters: [...], exceptions: [...] } (arrays nuovi, input non mutati).
     edit: {scope:'instance'|'following'|'series', masterId, origStart, patch:{starts_at,ends_at,title,place,note,rrule?}}
     delete: {scope, masterId, origStart} */
  const clone = x => JSON.parse(JSON.stringify(x));
  function truncateBefore(rrule, occStart, masterStart) { // regola del master vecchio quando si taglia "da questa in poi"
    const r = parse(rrule); if (!r) return rrule;
    const before = expand(r, masterStart, new Date(0), occStart, []);
    if (r.count) { r.count = Math.max(1, before.length); }
    else r.until = new Date(+occStart - 1000);
    return build(r);
  }
  function applyEdit(state, op) {
    const st = clone(state); const m = st.masters.find(x => x.id === op.masterId); if (!m) return st;
    const p = op.patch || {};
    if (!m.rrule || op.scope === 'series') { Object.assign(m, p); if (op.scope === 'series' && p.rrule !== undefined) m.rrule = p.rrule; return st; }
    if (op.scope === 'instance') {
      const ex = { masterId: m.id, origStart: new Date(op.origStart).toISOString(), cancelled: false, starts_at: p.starts_at || new Date(op.origStart).toISOString(), ends_at: p.ends_at || null, title: p.title, place: p.place, note: p.note };
      st.exceptions = st.exceptions.filter(x => !(x.masterId === m.id && +new Date(x.origStart) === +new Date(op.origStart))); st.exceptions.push(ex); return st;
    }
    // following: chiudi la serie vecchia prima dell'occorrenza, crea un master nuovo dall'occorrenza
    const occ = new Date(op.origStart);
    let newRule = p.rrule !== undefined ? p.rrule : m.rrule;
    if (p.rrule === undefined) { const r0 = parse(m.rrule); if (r0 && r0.count) { r0.count = Math.max(1, r0.count - expand(r0, m.starts_at, new Date(0), occ, []).length); newRule = build(r0); } } // COUNT residuo, come Google
    const nm = Object.assign(clone(m), p, { id: op.newId || (m.id + '-s' + (+occ)), starts_at: p.starts_at || occ.toISOString(), rrule: newRule });
    if (p.starts_at && !p.ends_at) nm.ends_at = new Date(+new Date(p.starts_at) + (new Date(m.ends_at) - new Date(m.starts_at))).toISOString();
    m.rrule = truncateBefore(m.rrule, occ, m.starts_at);
    st.exceptions = st.exceptions.filter(x => !(x.masterId === m.id && +new Date(x.origStart) >= +occ));
    st.masters.push(nm); return st;
  }
  function applyDelete(state, op) {
    const st = clone(state); const m = st.masters.find(x => x.id === op.masterId); if (!m) return st;
    if (!m.rrule || op.scope === 'series') { st.masters = st.masters.filter(x => x.id !== m.id); st.exceptions = st.exceptions.filter(x => x.masterId !== m.id); return st; }
    if (op.scope === 'instance') {
      st.exceptions = st.exceptions.filter(x => !(x.masterId === m.id && +new Date(x.origStart) === +new Date(op.origStart)));
      st.exceptions.push({ masterId: m.id, origStart: new Date(op.origStart).toISOString(), cancelled: true }); return st;
    }
    const occ = new Date(op.origStart);
    m.rrule = truncateBefore(m.rrule, occ, m.starts_at);
    st.exceptions = st.exceptions.filter(x => !(x.masterId === m.id && +new Date(x.origStart) >= +occ));
    return st;
  }

  /* ---------- promemoria: un promemoria per occorrenza ---------- */
  function reminders(master, exceptions, reminderMinutes, from, to) {
    if (reminderMinutes == null || reminderMinutes === '') return [];
    return occurrences(master, exceptions, from, to).map(o => ({ at: new Date(+o.s - (+reminderMinutes) * 6e4), occStart: o.s, origStart: o.origStart, masterId: master.id, moved: !!o.ex }));
  }

  const RECUR = { parse, build, expand, describe, preset, occurrences, applyEdit, applyDelete, reminders, exdates, truncateBefore, DOW, DOW_IT, ymd, nthWeekday };
  if (typeof window !== 'undefined') window.RECUR = RECUR;
  if (typeof module !== 'undefined' && module.exports) module.exports = RECUR;
})();
