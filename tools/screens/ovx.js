// sovrapposizioni reali: un testo/controllo visibile in parte e coperto in parte da un altro (esclusi i comandi flottanti spostabili)
module.exports = () => { const out = [], W = innerWidth, H = innerHeight;
  const FLOAT = '.bnBack,#ghBar,.ghBar,.fcBub,#fcBtn,#asFab,.asFab,#dvFab,.toast,.upd,nav,#tabs,.tabs';
  const desc = e => e.tagName + '.' + (typeof e.className === 'string' ? e.className.split(' ')[0] : '') + ' "' + (e.innerText || e.value || e.placeholder || '').trim().slice(0, 30).replace(/\s+/g, ' ') + '"';
  const leaf = [...document.querySelectorAll('body *')].filter(e => { if (/^(SCRIPT|STYLE|svg|path|OPTION)$/i.test(e.tagName) || e.closest('svg,canvas,[aria-hidden=true],' + FLOAT)) return false;
    if (/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) return true; return [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1); });
  const top = (x, y) => (x > 0 && y > 0 && x < W && y < H) ? document.elementFromPoint(x, y) : null;
  const mine = (e, t) => t && (t === e || e.contains(t) || (t.closest('button,label,a') && t.closest('button,label,a') === e.closest('button,label,a')));
  const items = leaf.map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width > 3 && r.height > 3 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W && mine(e, top(r.left + r.width / 2, r.top + Math.min(r.height / 2, 9))));
  for (const [a, ra] of items) for (const [b, rb] of items) { if (a === b || a.contains(b) || b.contains(a)) continue;
    const x1 = Math.max(ra.left, rb.left), x2 = Math.min(ra.right, rb.right), y1 = Math.max(ra.top, rb.top), y2 = Math.min(ra.bottom, rb.bottom); if (x2 - x1 < 5 || y2 - y1 < 5) continue;
    const t = top((x1 + x2) / 2, (y1 + y2) / 2); if (mine(a, t) && !mine(b, t)) { const k = 'SOVR ' + desc(a) + ' copre ' + desc(b); if (!out.includes(k)) out.push(k); } }
  return out.slice(0, 15); };
