// a fine pagina nessun comando deve restare sotto i pulsanti flottanti (Dave, chat, Annulla/Ripeti, barra in basso)
module.exports = () => { const out = [], H = innerHeight, W = innerWidth;
  const FLOAT = '.bnBack,#ghBar,.ghBar,.fcBub,#fcBtn,#asFab,.asFab,.nvEdB,nav,#tabs,.tabs,[class*="Fab"],[id*="Fab"],[id^="gh"]';
  const els = [...document.querySelectorAll('main button, main input, main select, main textarea, main a[href]')];
  for (const e of els) { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > H) continue;
    if (e.closest(FLOAT)) continue;
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2]];
    const cov = pts.filter(([x, y]) => { const t = document.elementFromPoint(Math.min(Math.max(x, 1), W - 1), y); return t && !e.contains(t) && t.closest(FLOAT); });
    if (cov.length >= 2) { const t = document.elementFromPoint(pts[0][0], pts[0][1]); out.push('COPERTO ' + e.tagName + ' "' + (e.innerText || e.placeholder || e.value || '').trim().slice(0, 30).replace(/\s+/g, ' ') + '" da ' + (t && t.closest(FLOAT) ? (t.closest(FLOAT).id || t.closest(FLOAT).className.toString().split(' ')[0]) : '?')); } }
  return [...new Set(out)].slice(0, 10); };
