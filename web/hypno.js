/* Ipnogramma stile Oura: fasi del sonno nel tempo (Veglia, REM, Leggero, Profondo). Dati da mobile/health.ts (d.hyp = {t0, s:[[minDaInizio, durata, codice]]}). */
window.HYPSVG = function (h, opt) {
  if (!h || !h.s || !h.s.length) return '';
  const rc = c => window.TH ? window.TH.rc(c) : c;
  const ROW = { a: 0, r: 1, l: 2, s: 2, d: 3 }, COL = { a: '#e8c7b0', r: rc('#9fd4ff'), l: rc('#3d9be9'), s: rc('#3d9be9'), d: rc('#1d4f86') };
  const NAMES = ['Veglia', 'REM', 'Leggero', 'Profondo'];
  const s = h.s.slice().sort((a, b) => a[0] - b[0]), end = Math.max(...s.map(x => x[0] + x[1])) || 1;
  const W = 340, LW = 58, H = 4 * 30 + 26, pw = W - LW - 8, X = m => LW + m / end * pw, Y = r => 6 + r * 30;
  const t0 = new Date(h.t0), hh = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  let g = '';
  NAMES.forEach((n, i) => { g += `<text x="0" y="${Y(i) + 16}" font-size="12" fill="currentColor" opacity=".65">${n}</text><line x1="${LW}" x2="${W - 8}" y1="${Y(i) + 11}" y2="${Y(i) + 11}" stroke="currentColor" opacity=".08"/>`; });
  // collegamenti verticali tra fasi consecutive
  for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; if (Math.abs(a[0] + a[1] - b[0]) > 3) continue; const ra = ROW[a[2]] ?? 2, rb = ROW[b[2]] ?? 2; if (ra === rb) continue;
    g += `<line x1="${X(b[0])}" x2="${X(b[0])}" y1="${Y(Math.min(ra, rb)) + 11}" y2="${Y(Math.max(ra, rb)) + 11}" stroke="currentColor" stroke-width="1" opacity=".22"/>`; }
  s.forEach(x => { const r = ROW[x[2]] ?? 2, w = Math.max(1.5, x[1] / end * pw);
    g += `<rect x="${X(x[0])}" y="${Y(r)}" width="${w}" height="22" rx="${Math.min(5, w / 2)}" fill="${COL[x[2]] || COL.l}"><title>${NAMES[r]} ${Math.round(x[1])} min · ${hh(new Date(t0.getTime() + x[0] * 6e4))}</title></rect>`; });
  // asse orario: inizio, ore piene, fine
  const tl = []; const first = new Date(t0); first.setMinutes(60, 0, 0);
  for (let t = first.getTime(); t < t0.getTime() + end * 6e4 - 20 * 6e4; t += 36e5) tl.push(t);
  const step = tl.length > 5 ? 2 : 1;
  g += tl.filter((_, i) => i % step === 0).map(t => { const m = (t - t0) / 6e4; return m < 25 ? '' : `<text x="${X(m)}" y="${H - 4}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".55">${new Date(t).getHours()}</text>`; }).join('');
  g += `<text x="${LW}" y="${H - 4}" font-size="11" fill="currentColor" opacity=".8" font-weight="700">${hh(t0)}</text><text x="${W - 8}" y="${H - 4}" font-size="11" text-anchor="end" fill="currentColor" opacity=".8" font-weight="700">${hh(new Date(t0.getTime() + end * 6e4))}</text>`;
  return `<svg class="hyp" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Fasi del sonno durante la notte" style="display:block;max-width:${(opt && opt.max) || 560}px;margin:8px 0">${g}</svg>`;
};
