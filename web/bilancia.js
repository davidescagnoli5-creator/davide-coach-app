/* BILANCIA (window.BILANCIA): sezione dedicata ai valori della bilancia impedenziometrica, con una statistica per
   ogni valore (ultimo, variazione dall'ultima pesata, a 30 giorni e dall'inizio, minimo/massimo, grafico).
   Usata in Progressi e Profilo (dati del telefono + voci manuali/report, window.HDAYS) e nella scheda cliente
   del coach (health_days). I valori che la bilancia non manda ma che si ricavano con una formula esatta
   (kg da %, BMI, peso standard) sono "calcolati"; quelli solo approssimabili sono "stima" e lo dicono.
   Il nucleo puro (complete/series/stats) gira anche in Node per i test. */
(function (root) {
  // [chiave, etichetta, unità, decimali, gruppo, meglio se sale (1) / scende (-1) / neutro (0)]
  const M = [
    ['weight', 'Peso', 'kg', 1, 'c', 0], ['bmi', 'BMI', '', 1, 'c', 0], ['fat', 'Massa grassa', '%', 1, 'c', -1], ['fatKg', 'Massa grassa', 'kg', 1, 'c', -1],
    ['subcut', 'Grasso sottocutaneo', '%', 1, 'c', -1], ['visceral', 'Grasso viscerale', '', 1, 'c', -1],
    ['lean', 'Massa magra', 'kg', 1, 'm', 1], ['muscle', 'Massa muscolare', 'kg', 1, 'm', 1], ['musclePct', 'Muscolo', '%', 1, 'm', 1],
    ['skm', 'Muscolo scheletrico', 'kg', 1, 'm', 1], ['skmPct', 'Muscolo scheletrico', '%', 1, 'm', 1], ['bone', 'Massa ossea', 'kg', 1, 'm', 0],
    ['protein', 'Proteine', '%', 1, 'm', 1], ['proteinKg', 'Massa proteica', 'kg', 1, 'm', 1],
    ['water', 'Acqua corporea', '%', 1, 'a', 0], ['waterKg', 'Acqua corporea', 'kg', 1, 'a', 0], ['bmr', 'Metabolismo basale', 'kcal', 0, 'a', 1],
    ['bodyAge', 'Età corporea', 'anni', 0, 'a', -1], ['stdWeight', 'Peso standard', 'kg', 1, 'a', 0]
  ];
  const G = { c: 'Peso e grasso', m: 'Muscoli, ossa e proteine', a: 'Acqua e metabolismo' };
  const KEYS = M.map(m => m[0]);
  const DAY = 864e5;
  const n = v => (v === null || v === undefined || v === '' || !isFinite(+v) || +v <= 0) ? null : +v;
  const r1 = v => Math.round(v * 10) / 10;

  /* Completa un giorno: valori misurati + calcolati (formula esatta) + stime. src: k -> 'm' misurato, 'c' calcolato, 's' stima */
  function complete(d, hCm) {
    const v = {}, src = {};
    KEYS.forEach(k => { const x = n(d && d[k]); if (x != null) { v[k] = x; src[k] = 'm'; } });
    const hh = n(hCm) || n(d && d.height), w = v.weight, h = hh ? (hh < 3 ? hh : hh / 100) : null;
    const put = (k, val, s) => { if (v[k] == null && val != null && isFinite(val) && val > 0) { v[k] = r1(val); src[k] = s; } };
    if (w) {
      put('fatKg', v.fat != null ? w * v.fat / 100 : null, 'c'); put('fat', v.fatKg != null ? v.fatKg / w * 100 : null, 'c');
      put('waterKg', v.water != null ? w * v.water / 100 : null, 'c'); put('water', v.waterKg != null ? v.waterKg / w * 100 : null, 'c');
      put('lean', v.fatKg != null ? w - v.fatKg : null, 'c');
      put('skm', v.skmPct != null ? w * v.skmPct / 100 : null, 'c'); put('skmPct', v.skm != null ? v.skm / w * 100 : null, 'c');
      put('proteinKg', v.protein != null ? w * v.protein / 100 : null, 'c'); put('protein', v.proteinKg != null ? v.proteinKg / w * 100 : null, 'c');
      if (h) { put('bmi', w / (h * h), 'c'); put('stdWeight', 22 * h * h, 'c'); }
      // stime da composizione: massa muscolare ≈ magra − ossa; proteine ≈ magra − acqua − ossa
      if (v.lean != null && v.bone != null) put('muscle', v.lean - v.bone, 's');
      if (v.lean != null && v.bone != null && v.waterKg != null && v.lean - v.waterKg - v.bone > 0) { put('proteinKg', v.lean - v.waterKg - v.bone, 's'); if (src.proteinKg === 's') put('protein', v.proteinKg / w * 100, 's'); }
      put('musclePct', v.muscle != null ? v.muscle / w * 100 : null, src.muscle === 's' ? 's' : 'c');
    }
    return { v, src };
  }

  /* giorni [{day, ...}] -> serie per chiave [{day, v, s}] in ordine di data */
  function series(days, hCm) {
    const S = {}; KEYS.forEach(k => { S[k] = []; });
    (days || []).filter(d => d && d.day).slice().sort((a, b) => a.day < b.day ? -1 : 1).forEach(d => {
      if (!n(d.weight) && !KEYS.some(k => k !== 'weight' && n(d[k]))) return;
      const c = complete(d, hCm);
      Object.keys(c.v).forEach(k => S[k].push({ day: String(d.day).slice(0, 10), v: c.v[k], s: c.src[k] }));
    });
    return S;
  }
  const t = day => new Date(day + 'T12:00').getTime();
  function stats(pts, now) {
    if (!pts.length) return null;
    now = now || Date.now();
    const last = pts[pts.length - 1], prev = pts.length > 1 ? pts[pts.length - 2] : null, first = pts[0];
    const at = days => { const lim = t(last.day) - days * DAY; let b = null; pts.forEach(p => { if (t(p.day) <= lim) b = p; }); return b; };
    const d30 = at(30), d90 = at(90);
    const vs = pts.map(p => p.v), min = Math.min(...vs), max = Math.max(...vs);
    const r30 = pts.filter(p => t(p.day) >= t(last.day) - 30 * DAY).map(p => p.v);
    return { last, prev, first, n: pts.length, min, max, avg30: r30.reduce((a, b) => a + b, 0) / r30.length, dPrev: prev ? last.v - prev.v : null, d30: d30 ? last.v - d30.v : null, d90: d90 ? last.v - d90.v : null, dAll: pts.length > 1 ? last.v - first.v : null, ageDays: Math.round((now - t(last.day)) / DAY) };
  }

  /* ---------- vista ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, dec) => v == null ? '–' : (+v).toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const fmtD = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: '2-digit' });
  const SRC = { m: 'misurato', c: 'calcolato', s: 'stima' };
  function delta(x, m, lab) {
    if (x == null) return '';
    const z = Math.abs(x) < Math.pow(10, -m[3]) / 2; const good = z || !m[5] ? '' : (x > 0) === (m[5] > 0) ? 'up' : 'dn';
    return `<span class="bzD ${good}">${lab} ${z ? '=' : (x > 0 ? '+' : '−') + fmt(Math.abs(x), m[3])}</span>`;
  }
  function spark(pts) {
    const p = pts.slice(-30); if (p.length < 2) return '';
    const vs = p.map(x => x.v), lo = Math.min(...vs), hi = Math.max(...vs), sp = hi - lo || 1, t0 = t(p[0].day), t1 = t(p[p.length - 1].day) || t0 + 1;
    const pt = p.map(x => `${(2 + 116 * (t(x.day) - t0) / Math.max(1, t1 - t0)).toFixed(1)},${(26 - 22 * (x.v - lo) / sp).toFixed(1)}`).join(' ');
    return `<svg class="bzSp" viewBox="0 0 120 28" aria-hidden="true"><polyline points="${pt}" fill="none" stroke="var(--blu,#1572e8)" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  function bigChart(pts, m, win) {
    const lim = win ? t(pts[pts.length - 1].day) - win * DAY : -Infinity, p = pts.filter(x => t(x.day) >= lim);
    if (!p.length) return '<p class="note">Nessun valore in questo periodo.</p>';
    const W = 360, H = 190, pl = 40, pr = 12, pt = 10, pb = 24, vs = p.map(x => x.v), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.15 || Math.max(0.5, hi * 0.01);
    const t0 = t(p[0].day), t1 = t(p[p.length - 1].day), X = x => pl + (W - pl - pr) * (p.length < 2 ? 0.5 : (t(x.day) - t0) / Math.max(1, t1 - t0)), Y = v => pt + (H - pt - pb) * (1 - (v - lo + pad) / (hi - lo + 2 * pad));
    let g = ''; for (let k = 0; k <= 3; k++) { const v = hi + pad - (hi - lo + 2 * pad) * k / 3, y = Y(v); g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--line,#dde6ee)"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--mut,#667)">${fmt(v, m[3])}</text>`; }
    const dots = p.map(x => `<circle cx="${X(x).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="3.5" fill="${x.s === 'm' ? 'var(--blu,#1572e8)' : 'var(--bg,#fff)'}" stroke="var(--blu,#1572e8)" stroke-width="2"><title>${fmtD(x.day)} · ${fmt(x.v, m[3])} ${m[2]} · ${SRC[x.s]}</title></circle>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Andamento ${esc(m[1])}">${g}<polyline points="${p.map(x => X(x).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' ')}" fill="none" stroke="var(--blu,#1572e8)" stroke-width="2.5"/>${dots}<text x="${pl}" y="${H - 6}" font-size="11" fill="var(--mut,#667)">${fmtD(p[0].day)}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end" font-size="11" fill="var(--mut,#667)">${fmtD(p[p.length - 1].day)}</text></svg>`;
  }
  function detail(pts, m, win) {
    const s = stats(pts);
    const rows = pts.slice(-12).reverse().map(x => `<tr><td>${fmtD(x.day)}</td><td><b>${fmt(x.v, m[3])}</b> ${esc(m[2])}</td><td class="note">${SRC[x.s]}</td></tr>`).join('');
    return `<div class="bzDet"><div class="bzWin">${[[30, '30 giorni'], [90, '90 giorni'], [182, '6 mesi'], [365, '1 anno'], [0, 'Tutto']].map(([d, l]) => `<button type="button" class="chip${(win || 0) === d ? ' on' : ''}" data-bzwin="${d}">${l}</button>`).join('')}</div>
      ${bigChart(pts, m, win)}
      <p class="note">Minimo ${fmt(s.min, m[3])} · massimo ${fmt(s.max, m[3])} · media ultimi 30 giorni ${fmt(s.avg30, m[3])} · ${s.n} ${s.n === 1 ? 'valore' : 'valori'} dal ${fmtD(s.first.day)}${s.d90 != null ? ' · a 90 giorni ' + (s.d90 >= 0 ? '+' : '−') + fmt(Math.abs(s.d90), m[3]) : ''}</p>
      <table class="bzTab">${rows}</table></div>`;
  }

  if (typeof document !== 'undefined' && !document.getElementById('bzCss')) {
    const css = document.createElement('style'); css.id = 'bzCss';
    css.textContent = `.bzGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:6px 0 14px}
.bzMc{display:block!important;border:1.5px solid var(--line,#dde6ee);border-radius:14px;padding:10px 12px;background:var(--bg,#f7fafd);cursor:pointer;text-align:left;font:inherit;color:inherit}
.bzMc.on{border-color:var(--blu,#1572e8);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu,#1572e8) 25%,transparent)}
.bzMc b,.bzMc i{display:inline!important;margin:0!important;line-height:1.1}.bzMc .bzR{display:flex;flex-wrap:wrap;gap:0 6px;margin-top:2px}.bzMc small{display:block;line-height:1.25;font-size:13px;color:var(--mut,#667)}.bzMc b{font-size:21px}.bzMc i{font-style:normal;font-size:13px;margin-left:3px}
.bzMc em{display:inline-block;font-style:normal;font-size:11px;padding:1px 6px;border-radius:8px;background:var(--line,#e4ecf3);margin-left:4px;vertical-align:2px}
.bzD{display:inline-block;font-size:12px;margin-right:6px;color:var(--mut,#667)}.bzD.up{color:#138a4b}.bzD.dn{color:#c0392b}
.bzSp{width:100%;height:28px;margin-top:4px}.bzDet{grid-column:1/-1;border:1.5px solid var(--blu,#1572e8);border-radius:14px;padding:10px 12px;background:var(--card,var(--bg,#fff));color:var(--ink,inherit)}
.bzWin{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}.bzWin .chip{background:var(--ice);color:var(--ink,inherit)}.bzWin .chip.on{background:var(--blu,#1572e8);color:#fff}
.bzTab{width:100%;border-collapse:collapse;font-size:14px}.bzTab td{padding:4px 6px;border-top:1px solid var(--line,#e4ecf3)}
.bzH{margin:12px 0 2px;font-size:15px}`;
    document.head.appendChild(css);
  }

  const ST = new WeakMap();
  /* host: elemento; days: [{day, weight, fat, ...}]; opt: {h: altezza cm, who: 'tu'|'cliente'} */
  function render(host, days, opt) {
    if (!host) return;
    opt = opt || {};
    const S = series(days, opt.h), st = ST.get(host) || { sel: null, win: 90 }; ST.set(host, st);
    const has = M.filter(m => S[m[0]].length);
    if (!S.weight.length && !has.length) { host.innerHTML = `<p class="note">Ancora nessuna pesata. ${opt.who === 'cliente' ? 'Appena il cliente si pesa con una bilancia collegata a Salute/Health Connect, o carica il report, i valori compaiono qui.' : 'Pesati con la bilancia collegata a Health Connect, oppure carica il report in Progressi: ogni valore compare qui con la sua statistica.'}</p>`; return; }
    const lastDay = S.weight.length ? S.weight[S.weight.length - 1].day : has[0] && S[has[0][0]].slice(-1)[0].day;
    const missing = M.filter(m => !S[m[0]].length).map(m => m[1] + (m[2] && m[2] !== 'kcal' && m[2] !== 'anni' ? ' (' + m[2] + ')' : ''));
    const lw = (days || []).filter(d => d && String(d.day).slice(0, 10) === lastDay && d.weightAt && !/manuale/.test(d._src || '') && !(Array.isArray(d._man) && d._man.includes('weight'))).pop();
    const lwT = lw && !isNaN(new Date(lw.weightAt)) ? ' alle ' + new Date(lw.weightAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + (lw.weightSrc && root.STARFIT ? ', arrivata da sola da ' + esc(root.STARFIT.appName(lw.weightSrc)) : '') : '';
    let html = `<p class="note" style="margin:0">Ultima pesata ${fmtD(lastDay)}${lwT}. Tocca un valore per il grafico e lo storico. <span class="bzD">misurato</span> arriva dalla bilancia o dal report, <em style="font-style:normal">calcolato</em> si ricava con una formula esatta, <em style="font-style:normal">stima</em> è un'approssimazione.</p>`;
    Object.keys(G).forEach(g => {
      const ms = has.filter(m => m[4] === g); if (!ms.length) return;
      html += `<h3 class="bzH">${G[g]}</h3><div class="bzGrid">` + ms.map(m => {
        const pts = S[m[0]], s = stats(pts), on = st.sel === m[0];
        const card = `<div role="button" tabindex="0" class="bzMc${on ? ' on' : ''}" data-bz="${m[0]}"><small>${esc(m[1])}${m[2] === '%' ? ' %' : ''}${s.last.s !== 'm' ? `<em>${SRC[s.last.s]}</em>` : ''}</small><b>${fmt(s.last.v, m[3])}</b><i>${m[2] && m[2] !== '%' ? esc(m[2]) : ''}</i><span class="bzR">${delta(s.dPrev, m, 'ultima')}${delta(s.d30, m, '30 gg')}${s.dAll != null && s.d30 == null ? delta(s.dAll, m, 'inizio') : ''}${s.last.day !== lastDay ? `<span class="bzD">al ${fmtD(s.last.day)}</span>` : ''}</span>${spark(pts)}</div>`;
        return card + (on ? detail(pts, m, st.win) : '');
      }).join('') + '</div>';
    });
    if (missing.length) html += `<p class="note">Non ancora disponibili: ${esc(missing.join(', '))}. ${opt.auto === false ? '' : 'Health Connect riceve dalla bilancia solo peso, grasso, acqua, massa magra, ossa e metabolismo: gli altri valori arrivano leggendo il report.'}</p>`;
    host.innerHTML = html;
    if (!host.dataset.bz) {
      host.dataset.bz = '1';
      host.addEventListener('click', e => {
        const c = e.target.closest('[data-bz]'), w = e.target.closest('[data-bzwin]'); const s = ST.get(host); if (!s) return;
        if (c) { s.sel = s.sel === c.dataset.bz ? null : c.dataset.bz; render(host, host._bzDays, host._bzOpt); }
        if (w) { s.win = +w.dataset.bzwin; render(host, host._bzDays, host._bzOpt); }
      });
    }
    host._bzDays = days; host._bzOpt = opt;
  }
  const api = { M, complete, series, stats, render };
  root.BILANCIA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
