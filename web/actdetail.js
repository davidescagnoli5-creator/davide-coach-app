/* Dettaglio di una singola attività (Davide 24/12, consulenza con Tiziano): toccando un'attività in Attività (cliente) o nella
   scheda del cliente (coach) si apre tutto quello che il dispositivo ha registrato: riepilogo, frequenza cardiaca e zone, ritmo o velocità,
   potenza, cadenza e tecnica, dislivello, effetto dell'allenamento, grafici nel tempo o sulla distanza, parziali, giri, serie, forma del percorso.
   Dati: riga di activities + tabella activity_details (step 73, scritta dalla funzione wearables: summary, detail, fit).
   Si mostra solo quello che c'è: un dato che il dispositivo non ha mandato non compare. */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (v, d = 0) => Number(v).toLocaleString('it-IT', { maximumFractionDigits: d });
  const pad = n => String(n).padStart(2, '0');
  const has = v => v != null && v !== '' && !(typeof v === 'number' && !isFinite(v));
  const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`; };
  document.head.insertAdjacentHTML('beforeend', `<style>
.adB{background:var(--bg);color:inherit;border-radius:18px;max-width:860px;width:100%;max-height:calc(100dvh - 24px - var(--sab,0px));overflow:auto;padding:0 16px 16px;box-shadow:0 12px 40px rgba(0,0,0,.3);overscroll-behavior:contain}
.adH{position:sticky;top:0;z-index:3;background:var(--bg);display:flex;gap:12px;align-items:center;padding:14px 0 10px;border-bottom:1px solid var(--line);margin:0 0 12px}
.adH .ic{width:44px;height:44px;border-radius:12px;background:var(--ice);display:grid;place-items:center;font-size:22px;flex:none}.adH div{flex:1;min-width:0}.adH h2{margin:0;font-size:20px;line-height:1.25;overflow-wrap:anywhere}.adH small{color:var(--mut);display:block}
.adH button{flex:none;width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:inherit;font-size:20px}
.adT{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:0 0 14px}.adT div{border:1px solid var(--line);border-radius:14px;padding:9px 12px}.adT small{color:var(--mut);display:block;font-size:13px}.adT b{font-size:20px;white-space:nowrap;line-height:1.25;display:block}
.adG{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:10px;margin:0 0 14px}
.adS{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 14px}.adG .adS{margin:0}.adS h3{margin:0 0 8px;font-size:16px}.adS p{margin:0 0 8px;color:var(--mut);font-size:14px}
.adS dl{margin:0;display:grid;grid-template-columns:1fr auto;gap:5px 12px;font-size:15px}.adS dt{color:var(--mut)}.adS dd{margin:0;font-weight:700;text-align:right}
.adZ{display:grid;grid-template-columns:minmax(98px,auto) 1fr auto;gap:7px 10px;align-items:center;font-size:14px}.adZ span:nth-child(3n){font-weight:700;text-align:right;white-space:nowrap}.adZ i{display:block;height:14px;border-radius:0 4px 4px 0;min-width:2px;background:var(--blu)}.adZ small{color:var(--mut);display:block;font-size:12px}
.adX{display:inline-flex;gap:4px;border:1px solid var(--line);border-radius:12px;padding:3px;margin:0 0 10px}.adX button{border:0;background:none;color:inherit;border-radius:9px;padding:7px 14px;min-height:38px;font-weight:600}.adX button.on{background:var(--blu);color:#fff}
.adC{margin:0 0 16px}.adC .cap{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin:0 0 4px}.adC .cap span{color:var(--mut);text-align:right}
.adP{position:relative;height:110px;touch-action:pan-y;cursor:crosshair;margin-left:46px}.adP svg{width:100%;height:100%;display:block;overflow:visible}.adP .y{position:absolute;right:calc(100% + 6px);font-size:12px;color:var(--mut);transform:translateY(-50%);white-space:nowrap}
.adP .ln{position:absolute;top:0;bottom:0;width:1px;background:var(--ink);opacity:.5;pointer-events:none}.adP .tip{position:absolute;top:-6px;transform:translate(-50%,-100%);background:var(--ink);color:var(--bg);font-size:12px;font-weight:700;border-radius:8px;padding:3px 8px;white-space:nowrap;pointer-events:none;z-index:2}
.adAx{display:flex;justify-content:space-between;font-size:12px;color:var(--mut);margin:3px 0 0 46px}
.adTb{overflow:auto;max-height:340px;border-radius:10px}.adTb table{width:100%;border-collapse:collapse;font-size:14px}.adTb th{position:sticky;top:0;background:var(--ice);text-align:right;padding:7px 9px;font-size:13px;white-space:nowrap}.adTb td{text-align:right;padding:7px 9px;border-top:1px solid var(--line);white-space:nowrap;font-variant-numeric:tabular-nums}.adTb :is(th,td):first-child{text-align:left}
.adTr svg{width:100%;max-height:260px;display:block}.adA{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
button.atvI .go{align-self:center;color:var(--mut);font-size:20px;flex:none}
@media(max-width:1100px){body.bnOv .atvO[data-ad-o]{padding-top:calc(env(safe-area-inset-top,0px) + 62px);align-items:flex-start}body.bnOv .adB{max-height:calc(100dvh - 74px - env(safe-area-inset-top,0px) - var(--sab,0px))}}
@media(max-width:900px){.adT{grid-template-columns:repeat(3,1fr)}}
@media(max-width:520px){.adT{grid-template-columns:1fr 1fr}.adB{padding:0 12px 14px}}
</style>`);

  const mem = {};
  /* sb: client Supabase. Una attività Garmin si cerca per id Garmin (extra.gid) o, per quelle vecchie, per orario d'inizio */
  const hasDet = a => a.source === 'garmin' || (a.source !== 'manual' && !!(a.extra && a.extra.gid)); // i file importati a mano portano extra.gid
  async function fetchDet(a) {
    const { sb } = dc(); if (!sb || !hasDet(a)) return null;
    if (mem[a.id]) return mem[a.id];
    const q = sb.from('activity_details').select('*').eq('client_id', a.client_id).eq('source', a.source), gid = a.extra && a.extra.gid;
    // l'orario d'inizio può essere stato corretto dal cliente: quello del dispositivo è in ext_id
    const r = await (gid ? q.eq('act_id', gid) : q.eq('start_at', a.ext_id || a.start_at)).limit(1); if (r.error) throw r.error;
    return r.data && r.data[0] ? (mem[a.id] = r.data[0]) : null;
  }
  async function extras(a) { // VO2max del giorno (Garmin lo manda come dato giornaliero) ed età per le zone
    const { sb } = dc(); const o = {}; if (!sb) return o;
    const [p, v] = await Promise.all([sb.from('profiles').select('info').eq('id', a.client_id).maybeSingle().then(r => r, () => ({})),
      a.source === 'garmin' ? sb.from('wearable_metrics').select('value,day').eq('user_id', a.client_id).eq('provider', 'garmin').eq('metric', 'vo2max').lte('day', a.day).order('day', { ascending: false }).limit(1).then(r => r, () => ({})) : {}]);
    const i = (p && p.data && p.data.info) || {}, b = i.nascita && new Date(i.nascita); o.age = b && !isNaN(b) ? Math.floor((new Date(a.day) - b) / 31557600000) : +(i.eta || i.cp_eta) || null;
    const x = v && v.data && v.data[0]; if (x && (new Date(a.day) - new Date(x.day)) / 864e5 <= 30) o.vo2 = +x.value; return o;
  }
  function merge(a, d) {
    const s = (d && d.summary) || {}, FF = a.extra && a.extra.fit, m = Object.assign({}, FF || {}, (d && d.detail) || {}, s, (d && d.fit) || {}); // i totali ufficiali di Garmin vincono su quelli ricalcolati dai campioni
    const f = (k, v) => { if (!has(m[k]) && has(v)) m[k] = v; };
    // file caricato (actfile.js) sopra un'attività che c'era già: i numeri in elenco, scritti dalla persona o dal dispositivo, restano quelli
    if (FF && !d && a.source !== 'file') [['dist', a.km ? a.km * 1000 : null], ['kcal', a.kcal], ['hrAvg', a.avg_hr], ['hrMax', a.max_hr], ['up', a.elev_m]].forEach(([k, v]) => { if (has(v)) m[k] = +v; });
    if (has(s.dur) && !has(((d && d.fit) || {}).timer)) m.timer = s.dur; const cx = s.runCadMax ?? s.bikeCadMax; if (has(cx) && !has(((d && d.fit) || {}).cadMax)) m.cadMax = cx; f('timer', a.min ? a.min * 60 : null); f('cadAvg', s.runCad ?? s.bikeCad ?? s.swimCad ?? s.pushCad);
    // dove Garmin non ha mandato il dato resta quello già in elenco
    f('dist', a.km ? a.km * 1000 : null); f('kcal', a.kcal); f('hrAvg', a.avg_hr ? +a.avg_hr : null); f('hrMax', a.max_hr ? +a.max_hr : null); f('up', a.elev_m ? +a.elev_m : null); f('steps', a.steps);
    if (has(s.kcal)) m.kcal = s.kcal; if (!m.dist) delete m.dist;
    if (!has(m.spdAvg) && m.dist && m.timer) m.spdAvg = m.dist / m.timer;
    return m;
  }
  const paceS = (mps, per) => mps > 0.3 ? clock(per / mps) : '–';
  const speed = (mps, mode) => mode === 'km' ? paceS(mps, 1000) + ' /km' : mode === '100m' ? paceS(mps, 100) + ' /100 m' : nf(mps * 3.6, 1) + ' km/h';
  const TE = v => v < 1 ? 'nessun effetto' : v < 2 ? 'leggero' : v < 3 ? 'mantiene la forma' : v < 4 ? 'migliora la forma' : v < 5 ? 'migliora molto' : 'eccessivo';

  function zonesHtml(m, x, ownMax) {
    let R = [], src = '';
    if (m.hz && m.hzB && m.hzB.length >= 5) { const B = m.hzB; src = 'Zone impostate sull\'orologio' + (m.hrTop ? `, FC massima ${m.hrTop} bpm` : '');
      R = [1, 2, 3, 4, 5].map(i => ({ n: 'Zona ' + i, r: i === 5 ? `oltre ${B[4]}` : `${B[i - 1] + 1}–${B[i]}`, s: m.hz[i] || 0 })); if (m.hz[0]) R.unshift({ n: 'Sotto zona 1', r: `fino a ${B[0]}`, s: m.hz[0] }); }
    else if (m.hist) { const est = x.age ? 220 - x.age : 0, top = Math.max(est, ownMax || 0, m.hrMax || 0); if (!top) return '';
      src = `Stima su FC massima di ${top} bpm (${top === est ? '220 meno l\'età' : 'la più alta registrata'}): le zone dell'orologio non sono arrivate`;
      const B = [.5, .6, .7, .8, .9].map(p => Math.round(top * p)), S = [0, 0, 0, 0, 0, 0]; Object.entries(m.hist).forEach(([h, s]) => { let z = 0; B.forEach((b, i) => { if (+h >= b) z = i + 1; }); S[z] += s; });
      R = [1, 2, 3, 4, 5].map(i => ({ n: 'Zona ' + i, r: i === 5 ? `da ${B[4]}` : `${B[i - 1]}–${B[i] - 1}`, s: S[i] })); if (S[0]) R.unshift({ n: 'Sotto zona 1', r: `sotto ${B[0]}`, s: S[0] }); }
    return zBars('Zone di frequenza cardiaca', src, R, 'bpm');
  }
  function zBars(title, src, R, u) {
    const tot = R.reduce((t, r) => t + r.s, 0); if (!tot) return ''; const mx = Math.max(...R.map(r => r.s));
    return `<section class="adS" data-ad="zone"><h3>${title}</h3><p>${esc(src)}</p><div class="adZ">${R.map(r => `<span>${r.n}<small>${r.r} ${u}</small></span><span><i style="width:${(r.s / mx * 100).toFixed(1)}%"></i></span><span>${clock(r.s)} · ${Math.round(r.s / tot * 100)}%</span>`).join('')}</div></section>`;
  }
  function group(title, rows) { const R = rows.filter(r => r && has(r[1])); return R.length ? `<section class="adS"><h3>${title}</h3><dl>${R.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>` : ''; }
  const u = (v, s, d = 0) => has(v) ? nf(v, d) + (s ? ' ' + s : '') : null;

  /* ---- grafici: uno per grandezza, stesso asse orizzontale, un solo mirino che scorre su tutti ---- */
  function chartDefs(m, mode, cadU) {
    const s = m.series || {}, pace = mode === 'km' || mode === '100m';
    return [['hr', 'Frequenza cardiaca', v => nf(v) + ' bpm'], ['spd', pace ? 'Ritmo' : 'Velocità', v => speed(v, mode)], ['pw', 'Potenza', v => nf(v) + ' W'], ['alt', 'Altitudine', v => nf(v) + ' m'], ['cad', 'Cadenza', v => nf(v) + ' ' + cadU],
      ['resp', 'Respirazione', v => nf(v, 1) + ' atti/min'], ['tmp', 'Temperatura', v => nf(v) + ' °C'], ['vo', 'Oscillazione verticale', v => nf(v / 10, 1) + ' cm'], ['gct', 'Contatto al suolo', v => nf(v) + ' ms'], ['stp', 'Lunghezza del passo', v => nf(v / 1000, 2) + ' m'], ['bat', 'Batteria della e-bike', v => nf(v) + '%']]
      .filter(([k]) => Array.isArray(s[k]) && s[k].filter(has).length > 2);
  }
  function chartsHtml(m, mode, cadU, by) {
    const s = m.series; if (!s || !s.t) return ''; const X = by === 'd' && s.d ? s.d : s.t, x0 = X[0], span = (X[X.length - 1] - x0) || 1, defs = chartDefs(m, mode, cadU); if (!defs.length) return '';
    const fx = v => by === 'd' ? nf(v / 1000, 1) + ' km' : clock(v);
    return defs.map(([k, n, f]) => { const V = s[k].map(v => has(v) ? v : null), S = V.filter(has); let lo = Math.min(...S), hi = Math.max(...S); if (k === 'spd' || k === 'pw' || k === 'cad') lo = Math.min(lo, 0); if (hi - lo < 1e-6) { hi += 1; lo -= k === 'spd' ? 0 : 1; }
      const Y = v => 100 - (v - lo) / (hi - lo) * 100; let p = '', on = false; V.forEach((v, i) => { if (v == null) { on = false; return; } p += `${on ? 'L' : 'M'}${((X[i] - x0) / span * 1000).toFixed(1)} ${Y(v).toFixed(1)}`; on = true; });
      const ax = [hi, (hi + lo) / 2, lo].map((v, i) => `<span class="y" style="top:${i * 50}%">${esc(f(v).replace(/ (bpm|km\/h|W|m|°C|ms|cm|passi\/min|rpm|bracc\.\/min|atti\/min|\/km|\/100 m)$/, ''))}</span>`).join('');
      return `<div class="adC" data-adc="${k}"><div class="cap"><b>${n}</b><span>${f(S.reduce((a, b) => a + b, 0) / S.length)} in media</span></div>
        <div class="adP" tabindex="0" role="img" aria-label="${n}: da ${esc(f(Math.min(...S)))} a ${esc(f(Math.max(...S)))}">${ax}<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">${[0, 50, 100].map(y => `<path d="M0 ${y}H1000" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('')}<path d="${p}" fill="none" stroke="var(--blu)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg></div>
        <div class="adAx"><span>${fx(x0)}</span><span>${fx(x0 + span / 2)}</span><span>${fx(x0 + span)}</span></div></div>`; }).join('');
  }
  function hover(o, m, mode, cadU, st) {
    const s = m.series, defs = chartDefs(m, mode, cadU); let idx = -1;
    const show = i => { idx = i; const X = st.by === 'd' && s.d ? s.d : s.t, x = (X[i] - X[0]) / ((X[X.length - 1] - X[0]) || 1) * 100;
      defs.forEach(([k, , f]) => { const p = o.querySelector(`[data-adc="${k}"] .adP`); if (!p) return; let l = p.querySelector('.ln'), t = p.querySelector('.tip'); if (!l) { p.insertAdjacentHTML('beforeend', '<i class="ln"></i><span class="tip"></span>'); l = p.querySelector('.ln'); t = p.querySelector('.tip'); }
        l.style.left = x + '%'; t.style.left = Math.min(88, Math.max(12, x)) + '%'; t.textContent = `${has(s[k][i]) ? f(s[k][i]) : '–'} · ${st.by === 'd' && s.d ? nf(X[i] / 1000, 2) + ' km' : clock(X[i])}`; }); };
    const off = () => { idx = -1; o.querySelectorAll('.adP .ln,.adP .tip').forEach(e => e.remove()); };
    const box = o.querySelector('[data-ad-ch]'); if (!box) return;
    const mv = e => { const p = e.target.closest('.adP'); if (!p) { if (e.type === 'pointermove') off(); return; } const r = p.getBoundingClientRect(), X = st.by === 'd' && s.d ? s.d : s.t, v = X[0] + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (X[X.length - 1] - X[0]); let b = 0; X.forEach((q, i) => { if (Math.abs(q - v) < Math.abs(X[b] - v)) b = i; }); show(b); };
    box.addEventListener('pointermove', mv); box.addEventListener('pointerdown', mv); box.addEventListener('pointerleave', off);
    box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || !e.target.closest('.adP')) return; e.preventDefault(); show(Math.min(s.t.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + d * 3))); });
  }
  function table(title, note, L, mode, cadU, first) {
    if (!L || !L.length) return ''; const any = k => L.some(r => has(r[k]) && r[k] !== 0);
    const C = [[first, (r, i) => first === 'Tratto' ? r._n : i + 1], ['Tempo', r => has(r.s) ? clock(r.s) : '–']];
    if (first !== 'Tratto' && any('m')) C.push(['Distanza', r => r.m >= 1000 ? nf(r.m / 1000, 2) + ' km' : nf(r.m || 0) + ' m']);
    if (any('m')) C.push([mode === 'kmh' ? 'Velocità' : 'Ritmo', r => r.m && r.s ? speed(r.m / r.s, mode) : '–']);
    if (any('hr')) C.push(['FC media', r => u(r.hr) || '–']); if (any('hrMax')) C.push(['FC max', r => u(r.hrMax) || '–']); if (any('pw')) C.push(['Watt', r => u(r.pw) || '–']); if (any('np')) C.push(['Watt norm.', r => u(r.np) || '–']);
    if (any('cad')) C.push(['Cadenza', r => u(r.cad) || '–']); if (any('up')) C.push(['Salita', r => '+' + nf(r.up || 0) + ' m']); if (any('down')) C.push(['Discesa', r => '−' + nf(r.down || 0) + ' m']); if (any('kcal')) C.push(['kcal', r => u(r.kcal) || '–']); if (any('swolf')) C.push(['SWOLF', r => u(r.swolf) || '–']);
    return `<section class="adS" data-ad="${first === 'Tratto' ? 'parziali' : 'giri'}"><h3>${title}</h3>${note ? `<p>${note}</p>` : ''}<div class="adTb" tabindex="0"><table><thead><tr>${C.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${L.map((r, i) => `<tr>${C.map(c => `<td>${c[1](r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
  }
  function trackHtml(T) {
    if (!T || T.length < 6) return ''; const x = T.map(p => p[0]), y = T.map(p => p[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), e = Math.max(...y), w = b - a, h = e - c, k = Math.max(w, h); if (k < 60) return '';
    const g = k * .05, P = T.map(p => `${p[0] - a + g} ${e - p[1] + g}`), dot = (p, f) => `<circle cx="${p[0] - a + g}" cy="${e - p[1] + g}" r="${k * .018}" fill="${f}" stroke="var(--bg)" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    return `<section class="adS adTr" data-ad="percorso"><h3>Forma del percorso</h3><p>Punto blu: partenza. Punto scuro: arrivo. Nord in alto. Le coordinate del luogo non vengono salvate.</p><svg viewBox="0 0 ${w + 2 * g} ${h + 2 * g}" role="img" aria-label="Forma del percorso"><path d="M${P.join('L')}" fill="none" stroke="var(--blu)" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${dot(T[T.length - 1], 'var(--ink)')}${dot(T[0], 'var(--blu)')}</svg></section>`;
  }

  /* opt: { t: voce del catalogo, name, src, own: può modificare, edit(), ownMax: FC più alta tra le attività } */
  function open(a, opt) {
    document.querySelectorAll('[data-ad-o]').forEach(e => e._close ? e._close() : e.remove());
    const t = opt.t, o = document.createElement('div'); o.className = 'atvO'; o.dataset.adO = a.id; o.dataset.bnOverlay = ''; o.dataset.nosearch = ''; o.dataset.noic = ''; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Dettaglio attività: ' + opt.name);
    const back = document.activeElement, st = { by: 't' };
    const close = o._close = () => { o.remove(); removeEventListener('keydown', k); try { back && back.isConnected && back.focus({ preventScroll: true }); } catch (e) {} }; const k = e => { if (e.key === 'Escape') close(); }; addEventListener('keydown', k);
    const when = new Date(a.day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (a.start_at ? ', ore ' + new Date(a.start_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '');
    let D = null, x = {}, state = hasDet(a) ? 'load' : 'ok', m;
    const draw = () => {
      m = merge(a, D); const mode = t.F.p || 'kmh', cadU = mode === 'km' ? 'passi/min' : mode === '100m' ? 'bracc./min' : 'rpm', sw = mode === '100m';
      const km = m.dist ? (sw ? nf(m.dist) + ' m' : nf(m.dist / 1000, 2) + ' km') : null, est = !has(m.kcal) && a.extra && a.extra.kcalEst;
      const tiles = [['Durata', m.timer ? clock(m.timer) : null], ['Distanza', km], [mode === 'kmh' ? 'Velocità media' : 'Ritmo medio', m.dist && m.spdAvg ? speed(m.spdAvg, mode) : null], ['FC media', u(m.hrAvg, 'bpm')], ['Potenza media', u(m.pwAvg, 'W')], ['Dislivello', has(m.up) && (m.up || m.dist) ? '+' + nf(m.up) + ' m' : null], ['Calorie', has(m.kcal) ? u(m.kcal, 'kcal') : est ? nf(est) + ' kcal (stima)' : null]].filter(r => r[1]);
      const deep = !!(m.series || m.splits || m.laps || m.hz), who = esc(opt.src);
      const spl = (m.splits || []).map((r, i) => { const U = m.unit, e = (i + 1) * U; const last = r.m < U * .98; return Object.assign({ _n: U === 100 ? (last ? `${i * U}–${i * U + r.m} m` : `${e} m`) : last ? `ultimi ${nf(r.m / 1000, 2)} km` : U === 5000 ? `${nf(i * 5)}–${nf(e / 1000)} km` : `${nf(e / 1000)}° km` }, r); });
      const pB = m.pzB || [], pz = m.pz && pB.length ? m.pz.map((s, i) => ({ n: i ? 'Zona ' + i : 'Sotto zona 1', r: i === 0 ? `fino a ${pB[0]}` : i < pB.length ? `${pB[i - 1] + 1}–${pB[i]}` : `oltre ${pB[pB.length - 1]}`, s })).filter((r, i) => i <= pB.length) : [];
      o.innerHTML = `<div class="adB"><header class="adH"><span class="ic" aria-hidden="true">${t.e}</span><div><h2>${esc(opt.name)}</h2><small>${esc(when)}</small>${opt.tm ? `<small>${esc(opt.tm[0].toUpperCase() + opt.tm.slice(1))}</small>` : ''}<small>${esc(m.device ? `${opt.src} · ${m.device}` : opt.src)}${a.name && a.source !== 'manual' && a.name !== opt.name ? ' · ' + esc(a.name) : ''}</small></div><button type="button" data-ad-x aria-label="Chiudi">✕</button></header>
        <div class="adT">${tiles.map(([n, v]) => `<div><small>${n}</small><b>${esc(v)}</b></div>`).join('')}</div>
        ${state === 'load' ? '<p class="note" role="status">Carico i dati del dispositivo…</p>' : state === 'err' ? '<p class="note" role="status">I dati approfonditi non si sono caricati. <button type="button" class="btn ghost" data-ad-re>Riprova</button></p>' : !deep && a.source === 'garmin' ? '<p class="note" role="status" data-ad="attesa">Garmin non ha ancora mandato grafici, zone e parziali di questa attività. Appena arrivano compaiono qui.</p>' : !deep && a.source !== 'manual' ? `<p class="note" role="status">${who} manda a Meridian solo questi dati per le singole attività.</p>` : ''}
        <div class="adG">${[
          group('Tempo e distanza', [['Tempo di attività', m.timer ? clock(m.timer) : null], ['Tempo in movimento', m.moving ? clock(m.moving) : null], ['Tempo totale con le pause', m.elapsed && Math.abs(m.elapsed - m.timer) > 5 ? clock(m.elapsed) : null], ['Distanza', km], ['Passi', u(m.steps)], [t.F.q && typeof t.F.q === 'string' ? t.F.q[0].toUpperCase() + t.F.q.slice(1) : 'Quantità', a.qty ? nf(a.qty) : null], [has(m.kcalRest) ? 'Calorie totali' : 'Calorie', u(m.kcal, 'kcal')], ['Calorie attive', has(m.kcalRest) && m.kcal > m.kcalRest ? u(m.kcal - m.kcalRest, 'kcal') : null], ['Calorie a riposo', u(m.kcalRest, 'kcal')]]),
          group('Frequenza cardiaca', [['Media', u(m.hrAvg, 'bpm')], ['Massima', u(m.hrMax, 'bpm')], ['Minima', u(m.hrMin, 'bpm')], ['Soglia lattacida', u(m.hrLthr, 'bpm')], ['HRV durante l\'attività (rMSSD)', u(m.rmssd, 'ms')], ['Respirazione media', u(m.respAvg, 'atti/min', 1)], ['Respirazione massima', u(m.respMax, 'atti/min', 1)], ['SpO2 media', u(m.spo2, '%')], ['Stress medio', u(m.stress)]]),
          group('Effetto dell\'allenamento', [['Training effect aerobico', has(m.teAer) ? `${nf(m.teAer, 1)} · ${TE(m.teAer)}` : null], ['Training effect anaerobico', has(m.teAna) ? `${nf(m.teAna, 1)} · ${TE(m.teAna)}` : null], ['Carico dell\'attività', u(m.load)], ['VO2max stimato da Garmin', u(x.vo2, '', 1)], ['Intensità percepita', a.intensity ? a.intensity + '/10' : null]]),
          m.dist ? group(mode === 'kmh' ? 'Velocità' : 'Ritmo', [[mode === 'kmh' ? 'Media' : 'Medio', m.spdAvg ? speed(m.spdAvg, mode) : null], ['In movimento', m.moving && m.dist && m.moving < (m.timer || Infinity) - 5 ? speed(m.dist / m.moving, mode) : null], [mode === 'kmh' ? 'Massima' : 'Migliore', m.spdMax ? speed(m.spdMax, mode) : null], mode !== 'kmh' && [ 'Velocità media', m.spdAvg ? speed(m.spdAvg, 'kmh') : null]]) : '',
          group('Potenza', [['Media', u(m.pwAvg, 'W')], ['Massima', u(m.pwMax, 'W')], ['Normalizzata', u(m.np, 'W')], ['FTP impostata', m.pwAvg ? u(m.ftp, 'W') : null], ['Intensity factor', u(m.ifa, '', 2)], ['Training stress score', u(m.tss, '', 1)], ['Lavoro', m.pwAvg ? u(m.work, 'kJ') : null]]),
          group('Cadenza e tecnica', [['Cadenza media', u(m.cadAvg, cadU)], ['Cadenza massima', u(m.cadMax, cadU)], ['Lunghezza del passo', m.stp ? nf(m.stp / 1000, 2) + ' m' : null], ['Oscillazione verticale', m.vo ? nf(m.vo / 10, 1) + ' cm' : null], ['Rapporto verticale', u(m.vr, '%', 1)], ['Contatto al suolo', u(m.gct, 'ms')], ['Vasche', u(m.lengths)], ['Lunghezza vasca', u(m.pool, 'm', 1)], ['SWOLF', u(m.swolf)], ['Bracciate', sw ? u(m.strokes) : null], ['Grit', u(m.grit, '', 1)], ['Flow', u(m.flow, '', 1)], ['Salti', u(m.jumps)]]),
          group('Dislivello e ambiente', [['Salita', has(m.up) ? '+' + nf(m.up) + ' m' : null], ['Discesa', has(m.down) ? '−' + nf(m.down) + ' m' : null], ['Quota minima', u(m.altMin, 'm')], ['Quota massima', u(m.altMax, 'm')], ['Temperatura media', u(m.tmpAvg, '°C')], ['Temperatura min / max', has(m.tmpMin) && has(m.tmpMax) ? `${nf(m.tmpMin)} / ${nf(m.tmpMax)} °C` : null]])].join('')}</div>
        ${zonesHtml(m, x, opt.ownMax)}${zBars('Zone di potenza', 'Zone impostate sull\'orologio', pz, 'W')}
        ${m.series ? `<section class="adS" data-ad="grafici"><h3>Grafici</h3><p>Scorri sui grafici per leggere i valori punto per punto.</p>${m.series.d && m.series.d[m.series.d.length - 1] ? `<div class="adX" role="group" aria-label="Asse orizzontale"><button type="button" data-ad-by="t">Tempo</button><button type="button" data-ad-by="d">Distanza</button></div>` : ''}<div data-ad-ch></div></section>` : ''}
        ${table('Parziali', '', spl, mode, cadU, 'Tratto')}${table('Giri', 'Segnati sull\'orologio, a mano o in automatico.', m.laps, mode, cadU, 'Giro')}
        ${m.sets && m.sets.length ? `<section class="adS" data-ad="serie"><h3>Serie registrate</h3><div class="adTb" tabindex="0"><table><thead><tr><th>Serie</th><th>Esercizio</th><th>Ripetizioni</th><th>Carico</th><th>Tempo</th><th>Recupero</th></tr></thead><tbody>${m.sets.map(s => `<tr><td>${s.n}</td><td>${esc(s.ex || '–')}</td><td>${u(s.reps) || '–'}</td><td>${u(s.kg, 'kg', 1) || '–'}</td><td>${s.s ? clock(s.s) : '–'}</td><td>${s.rest ? clock(s.rest) : '–'}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
        ${trackHtml(m.track)}
        ${a.note || a.feel ? `<section class="adS"><h3>Note${opt.own ? '' : ' del cliente'}</h3>${a.feel ? `<p>Sensazione: ${['', 'pessima', 'così così', 'normale', 'bene', 'benissimo'][a.feel]}</p>` : ''}<div style="white-space:pre-wrap">${esc(a.note || '')}</div></section>` : ''}
        <div class="adA">${opt.own ? '<button type="button" class="btn ghost" data-ad-ed>Note e modifica</button>' : ''}<button type="button" class="btn" data-ad-x>Chiudi</button></div></div>`;
      const ch = () => { const b = o.querySelector('[data-ad-ch]'); if (!b) return; b.innerHTML = chartsHtml(m, mode, cadU, st.by); o.querySelectorAll('[data-ad-by]').forEach(q => { const on = q.dataset.adBy === st.by; q.classList.toggle('on', on); q.setAttribute('aria-pressed', on); }); };
      o._ch = ch; ch(); if (m.series) hover(o, m, mode, cadU, st);
    };
    const load = async () => { if (!hasDet(a)) return; state = 'load'; draw(); try { [D, x] = await Promise.all([fetchDet(a), extras(a).catch(() => ({}))]); state = 'ok'; } catch (e) { console.warn('activity_details', e && e.message); state = 'err'; } if (o.isConnected) draw(); };
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-ad-x]')) return close(); if (e.target.closest('[data-ad-ed]')) { close(); return opt.edit(); } if (e.target.closest('[data-ad-re]')) return load(); const b = e.target.closest('[data-ad-by]'); if (b) { st.by = b.dataset.adBy; o._ch(); } });
    draw(); document.body.appendChild(o); o.querySelector('[data-ad-x]').focus({ preventScroll: true }); load(); return o;
  }
  window.ACTDET = { open, merge };
})();
