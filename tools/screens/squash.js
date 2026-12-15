// rileva testi schiacciati (una o due parole per riga), testi troppo piccoli e pagine più larghe dello schermo
module.exports = () => { const out = [], W = innerWidth;
  const desc = e => e.tagName + '.' + (typeof e.className === 'string' ? e.className.split(' ')[0] : '') + ' "' + (e.innerText || '').trim().slice(0, 34).replace(/\s+/g, ' ') + '"';
  const rgb = c => { const m = c.match(/rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  function contrast(e, cs) { const fg = rgb(cs.color); if (!fg || fg[3] < .5 || +cs.opacity < 1) return 0; let a = e, bg = null;
    for (; a; a = a.parentElement) { const c = getComputedStyle(a); if (c.backgroundImage !== 'none' || +c.opacity < 1) return 0; const b = rgb(c.backgroundColor); if (b && b[3] > .9) { bg = b; break; } }
    if (!bg) bg = [255, 255, 255]; const L1 = lum(fg), L2 = lum(bg); return (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); }
  const els = [...document.querySelectorAll('body *')].filter(e => !/^(SCRIPT|STYLE|svg|path|OPTION|CANVAS)$/i.test(e.tagName) && !e.closest('svg,canvas,[aria-hidden=true]'));
  for (const e of els) { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight * 4) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.writingMode !== 'horizontal-tb') continue;
    const tn = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()); if (!tn.length) continue;
    const txt = tn.map(n => n.textContent).join(' ').trim(), words = txt.split(/\s+/).length;
    if (words >= 3) { const rg = document.createRange(); let tops = new Set(); tn.forEach(n => { rg.selectNodeContents(n); [...rg.getClientRects()].forEach(q => q.width > 0 && tops.add(Math.round(q.top))); });
      const lines = tops.size; if (lines >= 3 && words / lines <= 1.6 && txt.length / lines < 12) out.push('SCHIACCIATO ' + lines + ' righe, ' + Math.round(r.width) + 'px ' + desc(e)); }
    if (txt.length > 2 && !e.closest('button:disabled,[disabled],.off,input::placeholder')) { const ct = contrast(e, cs); if (ct && ct < 2.6) out.push('CONTRASTO ' + ct.toFixed(1) + ' ' + desc(e)); }
    const fs = parseFloat(cs.fontSize); if (fs < 10.5 && txt.length > 2 && !e.closest('nav,#tabs,.tabs,sup,sub')) out.push('PICCOLO ' + fs + 'px ' + desc(e));
  }
  if (document.documentElement.scrollWidth > W + 2) out.push('LARGA pagina ' + document.documentElement.scrollWidth + 'px su ' + W);
  return [...new Set(out)].slice(0, 30); };
