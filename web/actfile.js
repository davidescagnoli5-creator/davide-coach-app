/* Attività da file (.fit, .tcx, .gpx, anche .gz): per gli allenamenti che stanno solo su Strava, Zwift, Technogym o un ciclocomputer.
   Le regole dell'API Strava (dal 1 giugno 2026) vietano di mostrare i dati al coach e di tenerli oltre 7 giorni: il file invece è del
   cliente, che lo scarica da dove si è allenato e lo carica in #attivita. Si legge tutto nel browser: il file non viene inviato a nessuno,
   in tabella activities finiscono solo i numeri (source 'file', dettaglio e grafici in extra.fit, che apre actdetail.js).
   Stessa attività già arrivata da Garmin, telefono o inserita a mano (orari sovrapposti): non si crea un doppione, si completano i campi vuoti. */
(() => {
  const sum = A => A.reduce((s, x) => s + x, 0);
  const maxOf = A => A.length ? A.reduce((m, x) => x > m ? x : m, -Infinity) : null;
  const rd = (v, d = 0) => v == null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
  const strip = o => { Object.keys(o).forEach(k => { if (o[k] == null || o[k] === '' || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; }); return o; };
  const FSPORT = { 1: 'corsa', 2: 'bici', 4: 'altro', 5: 'nuoto', 6: 'basket', 7: 'calcio', 8: 'tennis', 10: 'altro', 11: 'camminata', 12: 'sci_fondo', 13: 'sci', 14: 'snowboard', 15: 'vogatore', 17: 'escursione', 19: 'kayak', 21: 'ebike', 25: 'golf', 27: 'equitazione', 30: 'pattinaggio', 31: 'arrampicata', 32: 'vela', 33: 'pattinaggio_ghiaccio', 35: 'ciaspole', 37: 'sup', 38: 'surf', 41: 'kayak', 47: 'boxe', 48: 'scale', 62: 'hiit' };
  function fitType(sp, sub) {
    if (sp === 1) return sub === 1 || sub === 45 ? 'tapis' : sub === 3 ? 'trail' : 'corsa';
    if (sp === 2) return sub === 5 ? 'spinning' : sub === 6 || sub === 58 ? 'cyclette' : sub === 8 ? 'mtb' : sub === 28 ? 'ebike' : sub === 47 ? 'ebike' : 'bici';
    if (sp === 5) return sub === 18 ? 'nuoto_libero' : 'nuoto';
    if (sp === 4) return sub === 14 ? 'vogatore' : sub === 15 ? 'ellittica' : sub === 16 ? 'scale' : 'altro';
    if (sp === 10) return sub === 20 ? 'forza' : sub === 43 ? 'yoga' : sub === 44 ? 'pilates' : sub === 19 ? 'stretching' : sub === 62 ? 'respirazione' : 'altro';
    return FSPORT[sp] || 'altro';
  }
  /* FIT: lo legge fitread.js, lo stesso lettore dei file Garmin lato server (generato da supabase/functions/wearables/garmin-detail.ts) */
  function parseFit(buf) {
    let M; try { M = FITREAD.parseFit(buf); } catch (e) { throw new Error('Il file .fit è rovinato o incompleto.'); }
    const S = M[18] || [], one = x => Array.isArray(x) ? x[0] : x; if (!S.length && !(M[20] || []).length) throw new Error('Questo .fit non contiene un\'attività svolta (è un percorso o un allenamento programmato).');
    const s = S.slice().sort((a, b) => (b[8] || 0) - (a[8] || 0))[0] || {};
    return finish(FITREAD.fitDetail(buf), { type: fitType(one(s[5]), one(s[6])) });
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
    const own = (l, name) => { const x = [...l.children].find(c => c.localName === name); return x && isFinite(+x.textContent) ? +x.textContent : null; };
    const sp = a.getAttribute('Sport') || '', nt = [...a.children].find(c => c.localName === 'Notes'), type = /run/i.test(sp) ? 'corsa' : /bik/i.test(sp) ? 'bici' : gt(sp);
    const P = kids(a, 'Trackpoint').map(p => ({ t: Date.parse(txt(p, 'Time')) / 1000, hr: hrOf(p, 'HeartRateBpm') || null, pw: num(p, 'Watts'), cad: num(p, 'Cadence') ?? (num(p, 'RunCadence') == null ? null : num(p, 'RunCadence') * 2), spd: num(p, 'Speed'), alt: num(p, 'AltitudeMeters'), dist: num(p, 'DistanceMeters'), lat: num(p, 'LatitudeDegrees'), lon: num(p, 'LongitudeDegrees') })).filter(p => p.t);
    const laps = L.map(l => strip({ s: rd(own(l, 'TotalTimeSeconds')), m: rd(own(l, 'DistanceMeters')), hr: hrOf(l, 'AverageHeartRateBpm'), hrMax: hrOf(l, 'MaximumHeartRateBpm'), pw: num(l, 'AvgWatts'), kcal: own(l, 'Calories') || null }));
    const tot = f => { const A = laps.map(l => l[f]).filter(x => x != null); return A.length ? sum(A) : null; }, lh = laps.filter(l => l.hr), start = Date.parse(txt(a, 'Id')) / 1000 || (P[0] || {}).t;
    return finish(points(P, type, strip({ start, timer: tot('s'), dist: tot('m'), kcal: tot('kcal'), hrMax: maxOf(lh.map(l => l.hrMax).filter(x => x)), hrAvg: lh.length ? rd(sum(lh.map(l => l.hr * (l.s || 1))) / sum(lh.map(l => l.s || 1))) : null, laps: laps.length > 1 ? laps.slice(0, 300) : null })), { type, name: nt ? nt.textContent.trim().slice(0, 80) : '' });
  }
  const dist = (a, b) => { const R = Math.PI / 180, x = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lon - a.lon) * R / 2) ** 2; return 12742000 * Math.asin(Math.min(1, Math.sqrt(x))); };
  function parseGpx(s) {
    const d = xml(s), tr = kids(d, 'trk')[0]; if (!tr) throw new Error('Nel file .gpx non c\'è nessuna traccia.');
    let prev = null, m = 0; const P = kids(tr, 'trkpt').map(p => { const q = { lat: +p.getAttribute('lat'), lon: +p.getAttribute('lon') }; if (prev) m += dist(prev, q); prev = q; return Object.assign(q, { t: Date.parse(txt(p, 'time')) / 1000, hr: num(p, 'hr') || null, pw: num(p, 'power'), cad: num(p, 'cad'), spd: null, alt: num(p, 'ele'), tmp: num(p, 'atemp'), dist: m }); }).filter(p => p.t);
    if (!P.length) throw new Error('Il .gpx non ha gli orari: è un percorso, non un allenamento svolto.');
    const own = n => { const x = [...tr.children].find(c => c.localName === n); return x ? x.textContent.trim() : ''; }, ty = gt(own('type')) !== 'altro' ? gt(own('type')) : gt(own('name'));
    return finish(points(P, ty, { start: P[0].t }), { type: ty, name: own('name').slice(0, 80) });
  }
  /* punti di TCX e GPX nella stessa forma del FIT; velocità mancante dalla distanza su 5 s (contro i salti del GPS), salita a passi di 3 m */
  function points(P, type, decl) {
    P.sort((a, b) => a.t - b.t); let j = 0; const has = P.some(p => p.spd != null);
    if (!has) for (let i = 1; i < P.length; i++) { while (j < i - 1 && P[i].t - P[j].t > 5) j++; const w = P[i].t - P[j].t; if (w > 0 && P[i].dist != null && P[j].dist != null) P[i].spd = Math.max(0, (P[i].dist - P[j].dist) / w); }
    const g = FITREAD.digest(P, [], /nuoto/.test(type) ? 'SWIM' : /bici|mtb|ebike|cyclette|spinning|rulli/.test(type) ? 'BIKING' : ''), al = P.map(p => p.alt).filter(x => x != null);
    if (al.length) { let ref = al[0], up = 0; al.forEach(a => { if (a - ref >= 3) { up += a - ref; ref = a; } else if (a < ref) ref = a; }); g.up = Math.round(up); }
    const vm = maxOf(P.map(p => p.spd).filter(x => x != null)); if (vm) g.spdMax = rd(vm, 3);
    return Object.assign(g, decl);
  }
  function finish(f, o) {
    if (!f.start) throw new Error('Il file non dice quando si è svolta l\'attività.');
    if (f.start < 9e8) throw new Error('La data nel file è sbagliata (l\'orologio del dispositivo non era impostato).');
    // tempo in movimento non dichiarato: i tratti del grafico sopra 0,5 m/s
    const s = f.series; if (!f.moving && f.dist && s && s.spd) { let mv = 0; for (let i = 0; i < s.t.length; i++) if (s.spd[i] > 0.5) mv += s.t[i] - (i ? s.t[i - 1] : 0); if (mv) f.moving = Math.min(Math.round(mv), f.timer || Infinity); }
    if (f.moving && f.timer && f.timer - f.moving < f.timer * 0.01) f.moving = f.timer; // arrotondamento dei tratti
    if (!f.pwMax) { delete f.pwAvg; delete f.pwMax; delete f.np; }
    return Object.assign({ fit: f }, o);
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
  function toRow(o, fname) {
    const f = o.fit, st = new Date(f.start * 1000), sec = f.elapsed || f.timer || 0, lim = (v, m) => v == null || v < 0 || v > m ? null : v;
    const T = (window.ATTIVITA || {}).catalog || {}, ty = T[o.type] ? o.type : 'altro';
    return { day: ymd(st), start_at: st.toISOString(), type: ty, name: o.name || (T[ty] || {}).n || 'Allenamento', min: lim(rd(sec / 60, 1), 2880), km: f.dist ? lim(rd(f.dist / 1000, 2), 1000) : null, kcal: f.kcal ? lim(rd(f.kcal), 20000) : null,
      avg_hr: rd(f.hrAvg), max_hr: rd(f.hrMax), elev_m: f.up ? rd(f.up) : null, source: 'file', ext_id: st.toISOString().slice(0, 19) + 'Z', extra: { end: new Date((f.start + sec) * 1000).toISOString(), file: String(fname || '').slice(0, 120), fit: f } };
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
    p.extra = Object.assign({}, old.extra || {}, { file: row.extra.file, fit: Object.assign({}, (old.extra || {}).fit || {}, row.extra.fit) }); if (p.kcal != null) p.extra.kcalEst = null;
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
    const f = r.extra.fit, F = [], sec = f.elapsed || f.timer, kmh = v => v ? nf(v * 3.6, 1) + ' km/h' : null;
    const add = (l, v) => { if (v != null && v !== '') F.push([l, v]); };
    add('Distanza', r.km ? nf(r.km, 2) + ' km' : null); add('Tempo totale', sec ? hms(sec) : null); add('In movimento', f.moving ? hms(f.moving) : null);
    add('Velocità media', f.dist && sec ? kmh(f.dist / sec) : null); add('Media in movimento', f.dist && f.moving && f.moving < sec ? kmh(f.dist / f.moving) : null); add('Velocità massima', f.dist ? kmh(f.spdMax) : null);
    add('Dislivello', r.elev_m ? '+' + nf(r.elev_m) + ' m' : null); add('Quota massima', f.altMax ? nf(f.altMax) + ' m' : null); add('Calorie', r.kcal ? nf(r.kcal) + ' kcal' : null);
    add('FC media', r.avg_hr ? nf(r.avg_hr) + ' bpm' : null); add('FC massima', r.max_hr ? nf(r.max_hr) + ' bpm' : null); add('Potenza media', f.pwAvg ? nf(f.pwAvg) + ' W' : null); add('Potenza massima', f.pwMax ? nf(f.pwMax) + ' W' : null); add('Cadenza', f.cadAvg ? nf(f.cadAvg) + ' al min' : null);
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
