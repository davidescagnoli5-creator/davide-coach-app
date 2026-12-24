/* Attività da file (.fit, .tcx, .gpx, anche .gz): per gli allenamenti che stanno solo su Strava, Zwift, Technogym o un ciclocomputer.
   Le regole dell'API Strava (dal 1 giugno 2026) vietano di mostrare i dati al coach e di tenerli oltre 7 giorni: il file invece è del
   cliente, che lo scarica da dove si è allenato e lo carica in #attivita. Si legge tutto nel browser: il file non viene inviato a nessuno,
   in tabella activities finiscono solo i numeri (source 'file', dettaglio in extra.det).
   Stessa attività già arrivata da Garmin, telefono o inserita a mano (orari sovrapposti): non si crea un doppione, si completano i campi vuoti. */
(() => {
  const sum = A => A.reduce((s, x) => s + x, 0);
  const avg = A => A.length ? sum(A) / A.length : null;
  const maxOf = A => A.length ? A.reduce((m, x) => x > m ? x : m, -Infinity) : null;
  const rd = (v, d = 0) => v == null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
  const FIT0 = 631065600; // 31/12/1989 00:00 UTC, inizio del tempo FIT

  /* ---------- FIT (binario Garmin, usato da Zwift, Wahoo, Strava "originale") ---------- */
  const SIZE = { 0: 1, 1: 1, 2: 1, 3: 2, 4: 2, 5: 4, 6: 4, 7: 1, 8: 4, 9: 8, 10: 1, 11: 2, 12: 4, 13: 1, 14: 8, 15: 8, 16: 8 };
  function val(dv, o, t, le) {
    switch (t) {
      case 0: case 2: case 13: { const v = dv.getUint8(o); return v === 0xff ? null : v; }
      case 1: { const v = dv.getInt8(o); return v === 0x7f ? null : v; }
      case 3: { const v = dv.getInt16(o, le); return v === 0x7fff ? null : v; }
      case 4: { const v = dv.getUint16(o, le); return v === 0xffff ? null : v; }
      case 5: { const v = dv.getInt32(o, le); return v === 0x7fffffff ? null : v; }
      case 6: { const v = dv.getUint32(o, le); return v === 0xffffffff ? null : v; }
      case 8: { const v = dv.getFloat32(o, le); return isFinite(v) ? v : null; }
      case 9: { const v = dv.getFloat64(o, le); return isFinite(v) ? v : null; }
      case 10: return dv.getUint8(o) || null;
      case 11: return dv.getUint16(o, le) || null;
      case 12: return dv.getUint32(o, le) || null;
      default: return null;
    }
  }
  function fitMessages(buf) {
    const dv = new DataView(buf), out = {}; let base = 0;
    const isFit = o => o + 12 <= dv.byteLength && dv.getUint8(o + 8) === 46 && dv.getUint8(o + 9) === 70 && dv.getUint8(o + 10) === 73 && dv.getUint8(o + 11) === 84;
    if (!isFit(0)) throw new Error('Il file non è un .fit valido.');
    while (isFit(base)) {
      const hs = dv.getUint8(base), end = Math.min(base + hs + dv.getUint32(base + 4, true), dv.byteLength);
      let p = base + hs, last = 0; const defs = {};
      try {
        while (p < end) {
          const h = dv.getUint8(p++);
          if (!(h & 0x80) && (h & 0x40)) { // definizione
            p++; const le = dv.getUint8(p++) === 0, num = dv.getUint16(p, le); p += 2; const n = dv.getUint8(p++), F = [];
            for (let i = 0; i < n; i++, p += 3) F.push([dv.getUint8(p), dv.getUint8(p + 1), dv.getUint8(p + 2) & 0x1f]);
            let dev = 0; if (h & 0x20) { const k = dv.getUint8(p++); for (let i = 0; i < k; i++, p += 3) dev += dv.getUint8(p + 1); }
            defs[h & 15] = { le, num, F, dev }; continue;
          }
          const d = defs[h & 0x80 ? (h >> 5) & 3 : h & 15]; if (!d) throw new Error('definizione mancante');
          const m = {};
          for (const [num, size, t] of d.F) {
            const s = SIZE[t] || 1;
            if (t !== 7) { if (size === s) { const v = val(dv, p, t, d.le); if (v != null) m[num] = v; } else if (size > s && size % s === 0) { const A = []; for (let i = 0; i < size; i += s) A.push(val(dv, p + i, t, d.le)); m[num] = A; } }
            p += size;
          }
          p += d.dev;
          if (h & 0x80) { const off = h & 31; last = (last & ~31) + off + (off < (last & 31) ? 32 : 0); m[253] = last; } else if (typeof m[253] === 'number') last = m[253];
          (out[d.num] = out[d.num] || []).push(m);
        }
      } catch (e) { if (!(out[20] || out[18])) throw new Error('Il file .fit è rovinato o incompleto.'); } // file troncato: si tiene quello letto
      base = end + 2;
    }
    return out;
  }
  const FSPORT = { 1: 'corsa', 2: 'bici', 4: 'altro', 5: 'nuoto', 6: 'basket', 7: 'calcio', 8: 'tennis', 10: 'altro', 11: 'camminata', 12: 'sci_fondo', 13: 'sci', 14: 'snowboard', 15: 'vogatore', 17: 'escursione', 19: 'kayak', 21: 'ebike', 25: 'golf', 27: 'equitazione', 30: 'pattinaggio', 31: 'arrampicata', 32: 'vela', 33: 'pattinaggio_ghiaccio', 35: 'ciaspole', 37: 'sup', 38: 'surf', 41: 'kayak', 47: 'boxe', 48: 'scale', 62: 'hiit' };
  function fitType(sp, sub) {
    if (sp === 1) return sub === 1 || sub === 45 ? 'tapis' : sub === 3 ? 'trail' : 'corsa';
    if (sp === 2) return sub === 5 ? 'spinning' : sub === 6 || sub === 58 ? 'cyclette' : sub === 8 ? 'mtb' : sub === 28 ? 'ebike' : sub === 47 ? 'ebike' : 'bici';
    if (sp === 5) return sub === 18 ? 'nuoto_libero' : 'nuoto';
    if (sp === 4) return sub === 14 ? 'vogatore' : sub === 15 ? 'ellittica' : sub === 16 ? 'scale' : 'altro';
    if (sp === 10) return sub === 20 ? 'forza' : sub === 43 ? 'yoga' : sub === 44 ? 'pilates' : sub === 19 ? 'stretching' : sub === 62 ? 'respirazione' : 'altro';
    return FSPORT[sp] || 'altro';
  }
  function parseFit(buf) {
    const M = fitMessages(buf), S = M[18] || [], fid = (M[0] || [])[0] || {};
    if (fid[0] != null && fid[0] !== 4 && !S.length) throw new Error('Questo .fit non contiene un\'attività (è un percorso, un allenamento programmato o altro).');
    const T = t => t == null ? null : (t + FIT0) * 1000, k = (o, n, s = 1, off = 0) => typeof o[n] === 'number' ? o[n] / s - off : null;
    const rec = (M[20] || []).filter(r => typeof r[253] === 'number').map(r => ({ t: T(r[253]), hr: k(r, 3), w: k(r, 7), cad: k(r, 4), v: k(r, 73, 1000) ?? k(r, 6, 1000), alt: k(r, 78, 5, 500) ?? k(r, 2, 5, 500), km: k(r, 5, 1e5) }));
    const laps = (M[19] || []).map(l => ({ s: k(l, 8, 1000) ?? k(l, 7, 1000), km: k(l, 9, 1e5), hr: k(l, 15), hrMax: k(l, 16), w: k(l, 19), kcal: k(l, 11), up: k(l, 21) }));
    const o = { rec, laps, sub: 'fit' };
    if (S.length) { // più sessioni (multisport): somme sui totali, medie pesate sulla durata
      const add = (n, s) => { const A = S.map(x => k(x, n, s)).filter(x => x != null); return A.length ? sum(A) : null; };
      const wavg = n => { const A = S.map(x => [k(x, n), k(x, 8, 1000) ?? k(x, 7, 1000) ?? 1]).filter(x => x[0] != null); const w = sum(A.map(x => x[1])); return w ? sum(A.map(x => x[0] * x[1])) / w : null; };
      const mx = (n, s) => maxOf(S.map(x => k(x, n, s)).filter(x => x != null));
      const f = S[0];
      Object.assign(o, { start: T(f[2]) ?? (rec[0] || {}).t, type: S.length > 1 ? 'altro' : fitType(f[5], f[6]), elapsed: add(7, 1000), timer: add(8, 1000), move: add(59, 1000), km: add(9, 1e5), kcal: add(11), hr: wavg(16), hrMax: mx(17), w: wavg(20), wMax: mx(21), np: k(f, 34), cad: wavg(18), up: add(22), down: add(23), vMax: mx(125, 1000) ?? mx(15, 1000),
        te: k(f, 24, 10), teAn: k(f, 137, 10) });
      const z = f[65]; if (Array.isArray(z) && z.some(x => x)) o.zones = z.map(x => Math.round((x || 0) / 1000));
      const zh = (M[8] || []).map(x => k(x, 1)).filter(x => x); if (zh.length) o.zoneTop = zh;
    }
    const tz = (M[216] || []).find(x => x[0] === 18 && Array.isArray(x[2])); if (tz && !o.zones && tz[2].some(x => x)) { o.zones = tz[2].map(x => Math.round((x || 0) / 1000)); if (Array.isArray(tz[6])) o.zoneTop = tz[6]; }
    return finish(o);
  }

  /* ---------- TCX e GPX (XML) ---------- */
  const kids = (n, name) => [...n.getElementsByTagNameNS('*', name)];
  const txt = (n, name) => { const x = n && kids(n, name)[0]; return x ? x.textContent.trim() : null; };
  const num = (n, name) => { const s = txt(n, name); return s == null || s === '' || !isFinite(+s) ? null : +s; };
  const xml = s => { const d = new DOMParser().parseFromString(s.replace(/^\s+/, ''), 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('Il file è rovinato: non si riesce a leggere.'); return d; };
  const gt = s => (window.ATTIVITA && s ? ATTIVITA.guess(s) : 'altro');
  function parseTcx(s) {
    const d = xml(s), a = kids(d, 'Activity')[0]; if (!a) throw new Error('Nel file .tcx non c\'è nessuna attività.');
    const L = kids(a, 'Lap'), hrOf = (n, name) => { const x = kids(n, name)[0]; return x ? num(x, 'Value') : null; };
    const rec = kids(a, 'Trackpoint').map(p => ({ t: Date.parse(txt(p, 'Time')), hr: hrOf(p, 'HeartRateBpm'), w: num(p, 'Watts'), cad: num(p, 'Cadence') ?? num(p, 'RunCadence'), v: num(p, 'Speed'), alt: num(p, 'AltitudeMeters'), km: num(p, 'DistanceMeters') == null ? null : num(p, 'DistanceMeters') / 1000 })).filter(r => r.t);
    const own = (l, name) => { const x = [...l.children].find(c => c.localName === name); return x && isFinite(+x.textContent) ? +x.textContent : null; };
    const laps = L.map(l => ({ s: own(l, 'TotalTimeSeconds'), km: own(l, 'DistanceMeters') == null ? null : own(l, 'DistanceMeters') / 1000, hr: hrOf(l, 'AverageHeartRateBpm'), hrMax: hrOf(l, 'MaximumHeartRateBpm'), w: num(l, 'AvgWatts'), kcal: own(l, 'Calories') }));
    const tot = f => { const A = laps.map(l => l[f]).filter(x => x != null); return A.length ? sum(A) : null; };
    const lh = laps.filter(l => l.hr), sp = a.getAttribute('Sport') || '', nt = [...a.children].find(c => c.localName === 'Notes');
    return finish({ rec, laps, start: Date.parse(txt(a, 'Id')) || (rec[0] || {}).t, name: nt ? nt.textContent.trim().slice(0, 80) : '', type: /run/i.test(sp) ? 'corsa' : /bik/i.test(sp) ? 'bici' : gt(sp), timer: tot('s'), km: tot('km'), kcal: tot('kcal') || null, hr: lh.length ? sum(lh.map(l => l.hr * (l.s || 1))) / sum(lh.map(l => l.s || 1)) : null, hrMax: maxOf(laps.map(l => l.hrMax).filter(x => x)), sub: 'tcx' });
  }
  const dist = (a, b) => { const R = Math.PI / 180, x = Math.sin((b.la - a.la) * R / 2) ** 2 + Math.cos(a.la * R) * Math.cos(b.la * R) * Math.sin((b.lo - a.lo) * R / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };
  function parseGpx(s) {
    const d = xml(s), tr = kids(d, 'trk')[0]; if (!tr) throw new Error('Nel file .gpx non c\'è nessuna traccia.');
    let prev = null, km = 0; const rec = kids(tr, 'trkpt').map(p => { const q = { la: +p.getAttribute('lat'), lo: +p.getAttribute('lon') }; if (prev) km += dist(prev, q); prev = q; return { t: Date.parse(txt(p, 'time')), hr: num(p, 'hr'), w: num(p, 'power'), cad: num(p, 'cad'), v: null, alt: num(p, 'ele'), km }; }).filter(r => r.t);
    if (!rec.length) throw new Error('Il .gpx non ha gli orari: è un percorso, non un allenamento svolto.');
    const own = n => { const x = [...tr.children].find(c => c.localName === n); return x ? x.textContent.trim() : ''; };
    return finish({ rec, laps: [], start: rec[0].t, name: own('name').slice(0, 80), type: gt(own('type')) !== 'altro' ? gt(own('type')) : gt(own('name')), km: rec[rec.length - 1].km, sub: 'gpx' });
  }

  /* ---------- totali che il file non dichiara, ricavati dai punti ---------- */
  function finish(o) {
    const R = o.rec.sort((a, b) => a.t - b.t), get = f => R.map(r => r[f]).filter(x => x != null);
    if (o.start == null && R.length) o.start = R[0].t;
    if (!o.start) throw new Error('Il file non dice quando si è svolta l\'attività.');
    if (o.elapsed == null) o.elapsed = R.length > 1 ? (R[R.length - 1].t - R[0].t) / 1000 : o.timer;
    if (o.km == null) o.km = maxOf(get('km'));
    // velocità mancante: dalla distanza tra i punti (finestra di 5 s contro i salti del GPS)
    let mv = 0; let j = 0;
    for (let i = 1; i < R.length; i++) { const dt = (R[i].t - R[i - 1].t) / 1000; if (R[i].v == null && R[i].km != null) { while (j < i - 1 && R[i].t - R[j].t > 5000) j++; const w = (R[i].t - R[j].t) / 1000; if (w > 0 && R[j].km != null) R[i].v = Math.max(0, (R[i].km - R[j].km) * 1000 / w); } if (dt > 0 && dt <= 30 && R[i].v > 0.5) mv += dt; }
    if (o.move == null && get('v').length > 1 && o.km) o.move = mv || null;
    const cap = Math.min(...[o.timer, o.elapsed].filter(x => x)); if (o.move != null && isFinite(cap) && o.move > cap) o.move = cap;
    if (o.hr == null) o.hr = avg(get('hr').filter(x => x > 0));
    if (o.hrMax == null) o.hrMax = maxOf(get('hr'));
    if (o.w == null) o.w = avg(get('w')); if (o.wMax == null) o.wMax = maxOf(get('w')); if (!o.wMax) { o.w = null; o.wMax = null; }
    if (o.cad == null) o.cad = avg(get('cad').filter(x => x > 0));
    if (o.vMax == null) o.vMax = maxOf(get('v'));
    const al = get('alt'); if (al.length) { o.altMax = maxOf(al); if (o.up == null) { let ref = al[0], up = 0; al.forEach(a => { if (a - ref >= 3) { up += a - ref; ref = a; } else if (a < ref) ref = a; }); o.up = up; } }
    return o;
  }

  async function read(file) {
    if (file.size > 60e6) throw new Error('File troppo grande (massimo 60 MB).');
    let buf = await file.arrayBuffer(), name = file.name || '';
    const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
    if (b[0] === 0x1f && b[1] === 0x8b) { if (!window.DecompressionStream) throw new Error('Questo telefono non apre i file .gz: scompattalo prima.'); buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); name = name.replace(/\.gz$/i, ''); }
    const c = new Uint8Array(buf);
    if (c[8] === 46 && c[9] === 70 && c[10] === 73 && c[11] === 84) return parseFit(buf);
    if (c[0] === 80 && c[1] === 75) throw new Error('È uno .zip: aprilo e carica il singolo file dell\'allenamento.');
    const s = new TextDecoder().decode(buf);
    if (/<([a-z0-9]+:)?TrainingCenterDatabase/i.test(s)) return parseTcx(s);
    if (/<([a-z0-9]+:)?gpx[\s>]/i.test(s)) return parseGpx(s);
    throw new Error('Formato non riconosciuto. Servono file .fit, .tcx o .gpx.');
  }
  /* ---------- riga per activities ---------- */
  const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const strip = o => { Object.keys(o).forEach(k => { if (o[k] == null || o[k] === '' || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; }); return o; };
  function toRow(o, fname) {
    const st = new Date(o.start), sec = o.elapsed || o.timer || 0, lim = (v, m) => v == null || v < 0 || v > m ? null : v;
    // grafici: al massimo 120 punti, media di ogni tratto
    const R = o.rec, n = Math.max(1, Math.ceil(R.length / 120)), ser = [];
    for (let i = 0; i < R.length; i += n) { const B = R.slice(i, i + n), a = (f, d) => rd(avg(B.map(x => x[f]).filter(x => x != null)), d); ser.push([Math.round((B[0].t - o.start) / 1000), a('hr'), a('w'), a('v') == null ? null : rd(avg(B.map(x => x.v).filter(x => x != null)) * 3.6, 1), a('alt', 0), a('cad')]); }
    const det = strip({ movSec: rd(o.move), timerSec: rd(o.timer), elapsedSec: rd(sec), avgKmh: o.km && sec ? rd(o.km / (sec / 3600), 1) : null, movKmh: o.km && (o.move || o.timer) ? rd(o.km / ((o.move || o.timer) / 3600), 1) : null, maxKmh: o.vMax ? rd(o.vMax * 3.6, 1) : null,
      avgW: rd(o.w), maxW: rd(o.wMax), np: rd(o.np), cad: rd(o.cad), altMax: rd(o.altMax), downM: rd(o.down), te: o.te || null, teAn: o.teAn || null, zones: o.zones, zoneTop: o.zoneTop,
      laps: o.laps.length > 1 ? o.laps.slice(0, 200).map(l => strip({ s: rd(l.s), km: rd(l.km, 2), hr: rd(l.hr), hrMax: rd(l.hrMax), w: rd(l.w), kcal: rd(l.kcal), up: rd(l.up) })) : null, ser: ser.length > 2 ? ser : null });
    const T = (window.ATTIVITA || {}).catalog || {}, ty = T[o.type] ? o.type : 'altro';
    return { day: ymd(st), start_at: st.toISOString(), type: ty, name: o.name || (T[ty] || {}).n || 'Allenamento', min: lim(rd(sec / 60, 1), 2880), km: o.km ? lim(rd(o.km, 2), 1000) : null, kcal: o.kcal ? lim(rd(o.kcal), 20000) : null,
      avg_hr: rd(o.hr), max_hr: rd(o.hrMax), elev_m: o.up ? rd(o.up) : null, source: 'file', ext_id: st.toISOString().slice(0, 19) + 'Z', extra: { end: new Date(o.start + sec * 1000).toISOString(), file: String(fname || '').slice(0, 120), det } };
  }

  /* Stessa attività? Orari sovrapposti per almeno metà della più breve; quelle inserite a mano hanno l'ora scritta a occhio,
     quindi si accetta anche mezz'ora di differenza all'inizio con durata simile (entro il 25%). */
  const span = a => { if (!a.start_at) return null; const s = Date.parse(a.start_at); return [s, s + (+a.min || 0) * 60000]; };
  function same(a, b) {
    const A = span(a), B = span(b); if (!A || !B) return false;
    const short = Math.min(A[1] - A[0], B[1] - B[0]); if (short <= 0) return Math.abs(A[0] - B[0]) < 3e5;
    if (Math.min(A[1], B[1]) - Math.max(A[0], B[0]) >= short / 2) return true;
    const man = a.source === 'manual' || b.source === 'manual', long = Math.max(A[1] - A[0], B[1] - B[0]);
    return man && Math.abs(A[0] - B[0]) <= 18e5 && short / long >= 0.75;
  }
  /* completa i campi vuoti dell'attività che c'è già: niente di scritto dalla persona o dal dispositivo viene cambiato */
  function merge(old, row) {
    const p = {}; ['km', 'kcal', 'avg_hr', 'max_hr', 'elev_m', 'min', 'start_at'].forEach(k => { if ((old[k] == null || old[k] === '') && row[k] != null) p[k] = row[k]; });
    p.extra = Object.assign({}, old.extra || {}, { file: row.extra.file, det: Object.assign({}, row.extra.det, (old.extra || {}).det || {}) }); if (p.kcal != null) p.extra.kcalEst = null;
    p.updated_at = new Date().toISOString(); return p;
  }
  async function store(row) {
    const { sb, me } = window.DC || {}; if (!sb || !me) throw new Error('Entra con il tuo account per caricare l\'attività.');
    const d0 = new Date(row.start_at), a = new Date(d0), b = new Date(d0); a.setDate(a.getDate() - 1); b.setDate(b.getDate() + 1);
    const q = await sb.from('activities').select('*').eq('client_id', me.id).gte('day', ymd(a)).lte('day', ymd(b)); if (q.error) throw new Error(q.error.message);
    const all = q.data || [], own = all.find(x => x.source === 'file' && x.ext_id === row.ext_id), old = own || all.filter(x => !x.hidden && same(x, row)).sort((x, y) => (x.source === 'manual') - (y.source === 'manual'))[0];
    if (old) { const p = merge(old, row); if (old.hidden) p.hidden = false; const r = await sb.from('activities').update(p).eq('id', old.id).select().maybeSingle(); if (r.error) throw new Error(r.error.message); return { merged: old }; }
    const r = await sb.from('activities').insert(Object.assign({ client_id: me.id }, row)).select().maybeSingle(); if (r.error) throw new Error(r.error.message); return { row: r.data };
  }

  /* ---------- finestra ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (v, d = 0) => Number(v).toLocaleString('it-IT', { maximumFractionDigits: d });
  const hms = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${pad(m)} min` : m ? `${m} min ${pad(s % 60)} s` : `${s} s`; };
  const say = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => t.hidden = true, 4000); } };
  function facts(r) {
    const d = r.extra.det, F = [];
    const add = (l, v) => { if (v != null && v !== '') F.push([l, v]); };
    add('Distanza', r.km ? nf(r.km, 2) + ' km' : null); add('Tempo totale', d.elapsedSec ? hms(d.elapsedSec) : null); add('In movimento', d.movSec ? hms(d.movSec) : null);
    add('Velocità media', d.avgKmh ? nf(d.avgKmh, 1) + ' km/h' : null); add('Media in movimento', d.movKmh && d.movSec ? nf(d.movKmh, 1) + ' km/h' : null); add('Velocità massima', d.maxKmh ? nf(d.maxKmh, 1) + ' km/h' : null);
    add('Dislivello', r.elev_m ? '+' + nf(r.elev_m) + ' m' : null); add('Quota massima', d.altMax ? nf(d.altMax) + ' m' : null); add('Calorie', r.kcal ? nf(r.kcal) + ' kcal' : null);
    add('FC media', r.avg_hr ? nf(r.avg_hr) + ' bpm' : null); add('FC massima', r.max_hr ? nf(r.max_hr) + ' bpm' : null); add('Potenza media', d.avgW ? nf(d.avgW) + ' W' : null); add('Potenza massima', d.maxW ? nf(d.maxW) + ' W' : null); add('Cadenza', d.cad ? nf(d.cad) + ' al min' : null);
    return F;
  }
  const HELP = `<details class="afH"><summary>Dove trovo il file?</summary>
    <p><b>Strava</b>: apri strava.com dal browser (nell'app il comando non c'è), entra nella tua attività, tocca i tre puntini e poi «Esporta originale». Se non compare, «Esporta GPX».</p>
    <p><b>Zwift</b>: apri my.zwift.com o l'app Zwift Companion, entra nell'attività, tocca i tre puntini e poi «Export to FIT».</p>
    <p><b>Ciclocomputer e altri programmi</b>: cerca «Esporta» e scegli FIT, TCX o GPX.</p></details>`;
  function open() {
    if (!(window.DC || {}).me) { location.hash = '#messaggi'; return; }
    const o = document.createElement('div'); o.className = 'atvO'; o.dataset.keepOpen = '1'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Carica un allenamento da file'); document.body.appendChild(o);
    let rows = [], busy = false;
    const close = () => { if (busy) return; o.remove(); removeEventListener('keydown', key); }, key = e => { if (e.key === 'Escape') close(); }; addEventListener('keydown', key);
    const T = () => (window.ATTIVITA || {}).catalog || {};
    const draw = errs => { o.innerHTML = `<div class="atvF"><h2>Carica un allenamento da file</h2>
      ${rows.length ? '' : `<p style="margin:0 0 10px">Per gli allenamenti che stanno solo su Strava, Zwift o un altro programma. Il tuo coach li vede come tutte le altre attività.</p>${HELP}`}
      ${(errs || []).map(e => `<p class="afE">${esc(e)}</p>`).join('')}
      ${rows.map((r, i) => `<div class="afR"><b>${esc(new Date(r.start_at).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}</b>
        <label>Attività<select data-af-ty="${i}">${Object.values(T()).map(t => `<option value="${t.k}" ${t.k === r.type ? 'selected' : ''}>${esc(t.n)}</option>`).join('')}</select></label>
        <dl>${facts(r).map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`).join('')}
      <label class="btn ${rows.length ? 'ghost' : ''} afB">${rows.length ? 'Scegli altri file' : 'Scegli il file'}<input type="file" multiple data-af-in></label>
      <div class="ac"><button type="button" class="btn ghost" data-af-x>Annulla</button>${rows.length ? `<button type="button" class="btn" data-af-ok>Salva ${rows.length > 1 ? rows.length + ' attività' : 'attività'}</button>` : ''}</div></div>`; };
    draw();
    o.addEventListener('change', async e => {
      if (e.target.matches('[data-af-ty]')) { const r = rows[+e.target.dataset.afTy], old = T()[r.type]; r.type = e.target.value; if (!r.name || (old && r.name === old.n)) r.name = (T()[r.type] || {}).n || r.name; return; }
      if (!e.target.matches('[data-af-in]')) return; const errs = [], F = [...e.target.files]; if (!F.length) return;
      for (const f of F) { try { const r = toRow(await read(f), f.name); if (Date.parse(r.start_at) > Date.now() + 864e5) throw new Error('La data è nel futuro.'); if (!rows.some(x => x.ext_id === r.ext_id)) rows.push(r); } catch (x) { errs.push(`${f.name}: ${x.message}`); } }
      draw(errs);
    });
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-af-x]')) return close();
      const ok = e.target.closest('[data-af-ok]'); if (!ok || busy) return; busy = true; ok.disabled = true; ok.textContent = 'Salvo…';
      const errs = []; let add = 0, mer = 0, last = null; const left = [];
      for (const r of rows) { try { const x = await store(r); if (x.merged) { mer++; last = x.merged; } else add++; } catch (x) { errs.push('Non salvata: ' + x.message); left.push(r); } }
      busy = false; rows = left; try { await ATTIVITA.reload(); } catch (x) {}
      try { dispatchEvent(new CustomEvent('dc-activity', {})); } catch (x) {}
      if (errs.length) return draw(errs); close();
      say([add ? (add > 1 ? add + ' attività salvate' : 'Attività salvata') : '', mer ? (mer > 1 ? mer + ' c\'erano già: ho completato i dati mancanti' : `C'era già${last && last.source === 'garmin' ? ' da Garmin' : ''}: ho completato i dati mancanti`) : ''].filter(Boolean).join('. '));
    });
  }
  document.head.insertAdjacentHTML('beforeend', `<style>
.afH{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px}.afH summary{cursor:pointer;font-weight:700;min-height:28px}.afH p{margin:8px 0;font-size:14px}
.afE{border:1.5px solid #c0392b;border-radius:10px;padding:8px 10px;margin:0 0 10px;font-size:14px;overflow-wrap:anywhere}
.afR{border:1px solid var(--line);border-radius:14px;padding:12px;margin:0 0 12px}.afR>b{display:block;margin:0 0 8px}.afR>b::first-letter{text-transform:uppercase}
.afR dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:0}.afR dt{font-size:12px;color:var(--mut)}.afR dd{margin:0;font-weight:700}
.atvF label.afB{display:flex;justify-content:center;align-items:center;cursor:pointer;font-size:16px;position:relative;margin:0 0 8px}.atvF label.afB:not(.ghost){color:#fff}.atvF .afB input{position:absolute;inset:0;opacity:0;cursor:pointer;margin:0;min-height:0;height:100%}
</style>`);
  document.addEventListener('click', e => { if (e.target.closest('[data-atv-file]')) { e.preventDefault(); open(); } });
  window.ACTFILE = { read, parseFit, parseTcx, parseGpx, toRow, same, merge, open };
})();
