/* Ipnogramma stile Oura: fasi del sonno nel tempo (Veglia, REM, Leggero, Profondo). Dati da mobile/health.ts (d.hyp = {t0, s:[[minDaInizio, durata, codice]]}).
   Zoom (CHARTZOOM): finestra in minuti [w0,w1]; blocchi/legenda/colori invariati, asse orari che si infittisce con lo zoom. */
window.HYPSVG = function (h, opt) {
  if (!h || !h.s || !h.s.length) return '';
  opt = opt || {};
  const rc = c => window.TH ? window.TH.rc(c) : c;
  const ROW = { a: 0, r: 1, l: 2, s: 2, d: 3 }, COL = { a: '#e8c7b0', r: rc('#9fd4ff'), l: rc('#3d9be9'), s: rc('#3d9be9'), d: rc('#1d4f86') };
  const NAMES = ['Veglia', 'REM', 'Leggero', 'Profondo'];
  const s = h.s.slice().sort((a, b) => a[0] - b[0]), end = Math.max(...s.map(x => x[0] + x[1])) || 1;
  const t0 = new Date(h.t0), hh = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  function inner(win) {
    const w0 = win ? win[0] : 0, w1 = win ? win[1] : end, span = Math.max(1, w1 - w0);
    const W = 340, LW = 58, H = 4 * 30 + 26, pw = W - LW - 8, X = m => LW + (m - w0) / span * pw, Y = r => 6 + r * 30;
    let g = '';
    NAMES.forEach((n, i) => { g += `<text x="0" y="${Y(i) + 16}" font-size="12" fill="currentColor" opacity=".65">${n}</text><line x1="${LW}" x2="${W - 8}" y1="${Y(i) + 11}" y2="${Y(i) + 11}" stroke="currentColor" opacity=".08"/>`; });
    // collegamenti verticali tra fasi consecutive (solo se il confine è nella finestra)
    for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; if (Math.abs(a[0] + a[1] - b[0]) > 3) continue; if (b[0] < w0 || b[0] > w1) continue; const ra = ROW[a[2]] ?? 2, rb = ROW[b[2]] ?? 2; if (ra === rb) continue;
      g += `<line x1="${X(b[0])}" x2="${X(b[0])}" y1="${Y(Math.min(ra, rb)) + 11}" y2="${Y(Math.max(ra, rb)) + 11}" stroke="currentColor" stroke-width="1" opacity=".22"/>`; }
    s.forEach(x => { const x1 = Math.max(x[0], w0), x2 = Math.min(x[0] + x[1], w1); if (x2 <= x1) return; const r = ROW[x[2]] ?? 2, w = Math.max(1.5, (x2 - x1) / span * pw);
      g += `<rect x="${X(x1)}" y="${Y(r)}" width="${w}" height="22" rx="${Math.min(5, w / 2)}" fill="${COL[x[2]] || COL.l}"><title>${NAMES[r]} ${Math.round(x[1])} min · ${hh(new Date(t0.getTime() + x[0] * 6e4))}</title></rect>`; });
    // asse orario: passo adattivo alla finestra (ore piene a tutto schermo, minuti da vicino)
    const step = span > 360 ? 120 : span > 180 ? 60 : span > 90 ? 30 : span > 45 ? 15 : span > 20 ? 10 : 5;
    const startAbs = t0.getTime() + w0 * 6e4, endAbs = t0.getTime() + w1 * 6e4;
    const firstTick = Math.ceil(startAbs / (step * 6e4)) * step * 6e4;
    for (let t = firstTick; t < endAbs - 8 * 6e4; t += step * 6e4) {
      const m = (t - t0.getTime()) / 6e4; if (m - w0 < span * .07) continue;
      const lab = step >= 60 ? String(new Date(t).getHours()) : hh(new Date(t));
      g += `<text x="${X(m)}" y="${H - 4}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".55">${lab}</text>`;
    }
    g += `<text x="${LW}" y="${H - 4}" font-size="11" fill="currentColor" opacity=".8" font-weight="700">${hh(new Date(startAbs))}</text><text x="${W - 8}" y="${H - 4}" font-size="11" text-anchor="end" fill="currentColor" opacity=".8" font-weight="700">${hh(new Date(endAbs))}</text>`;
    return `<svg class="hyp" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Fasi del sonno durante la notte" style="display:block;max-width:${opt.max || 560}px;margin:8px 0">${g}</svg>`;
  }
  if (opt.czKey && window.CHARTZOOM) {
    window.CHARTZOOM.reg(opt.czKey, { min: 0, max: end, minSpan: 15, render: inner });
    return window.CHARTZOOM.wrap(opt.czKey, inner(window.CHARTZOOM.winOf(opt.czKey)));
  }
  return inner(opt.win || null);
};
