/* Trascinamento dei blocchi con pressione prolungata (dito, mouse, penna).
   Vale ovunque un elenco ha i pulsanti Su/Giù (fasi della mappa, pasti, alimenti, integratori, esercizi,
   domande dei questionari, riscaldamento, colonne, barra…): tieni premuto il blocco ~0,4 s, trascinalo
   dove vuoi e lascia. Le frecce restano. Lo spostamento usa i pulsanti Su/Giù dell'editor stesso
   (uno scambio alla volta), così ogni editor salva e ridisegna con la sua logica, senza codice dedicato.
   window.REORDER: dirOf, blockAt, move (usati dai test). */
(() => {
  if (window.REORDER) return;
  const HOLD = 380, SLOP = 9;
  const st = document.createElement('style');
  st.textContent = `.roLift{position:relative;z-index:9000!important;box-shadow:0 14px 34px rgba(11,13,18,.28)!important;transform:translateY(var(--roY,0)) scale(1.015);transition:box-shadow .15s;opacity:.97;pointer-events:none;background:var(--bg,#fff)}
.roOn,.roOn *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important;cursor:grabbing!important}
.roLine{position:fixed;height:4px;border-radius:4px;background:var(--acc,#1572E8);z-index:9001;pointer-events:none;box-shadow:0 0 0 3px rgba(21,114,232,.18)}
.roArm{transition:transform .12s;transform:scale(.985)}`;
  document.head.appendChild(st);

  /* ---- riconoscimento dei pulsanti Su/Giù ---- */
  const UPL = /^(sposta )?(su|in alto|sopra)$|^sposta (su|in alto)\b|^move up$/;
  const DNL = /^(sposta )?(gi[uù]|in basso|sotto)$|^sposta (gi[uù]|in basso)\b|^move down$/;
  function dirOf(b) {
    if (!b || b.tagName !== 'BUTTON' || b.hasAttribute('data-vote') || b.closest('[data-vote],[data-noreorder]')) return 0;
    const lab = (b.getAttribute('aria-label') || b.getAttribute('title') || '').trim().toLowerCase();
    if (lab) { if (UPL.test(lab)) return -1; if (DNL.test(lab)) return 1; }
    const d = b.dataset;
    if ('maiUp' in d || 'wup' in d || d.a === 'up' || d.x === 'up' || 'up' in d) return -1;
    if ('maiDn' in d || 'wdn' in d || d.a === 'dn' || d.a === 'down' || d.x === 'down' || 'dn' in d) return 1;
    const mv = d.mv || d.qo; if (mv != null) { if (/(^|\|)-1$/.test(mv)) return -1; if (/(^|\|)1$/.test(mv)) return 1; }
    const t = (b.textContent || '').trim();
    if (/^(↑|▲|⬆)(\s*su)?$/i.test(t)) return -1;
    if (/^(↓|▼|⬇)(\s*gi[uù])?$/i.test(t)) return 1;
    return 0;
  }
  const sameKind = (a, b) => a.tagName === b.tagName && (a.classList[0] || '') === (b.classList[0] || '');
  // esercizi dentro i blocchi (blocchi.js): l'elenco è uno solo, anche se ogni blocco ha il suo contenitore
  const inBlk = el => { if (!el.matches('.trAcc')) return null; const cu = custom(el); return cu && cu.host.querySelector('.blkS') ? cu.host : null; };
  const sibsOf = el => inBlk(el) ? [...inBlk(el).querySelectorAll('.trAcc')] : el.parentElement ? [...el.parentElement.children].filter(c => sameKind(c, el) && !c.hidden) : [];
  const movesIn = el => [...el.querySelectorAll('button')].filter(b => dirOf(b));
  // il blocco a cui appartiene un pulsante: il primo antenato che ha fratelli dello stesso tipo
  function ownerOf(b) {
    for (let el = b.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el.parentElement && sibsOf(el).length >= 2) return el;
    }
    return null;
  }
  const ownMoves = el => movesIn(el).filter(b => ownerOf(b) === el);
  // elenchi a fisarmonica (frecce visibili solo a blocco aperto): l'editor espone _roMove(chiave, da, a) sul suo contenitore
  const KINDS = [['.plM', 'meal'], ['.plSw', 'supp'], ['.trAcc', 'ex'], ['.blkS', 'blk']];
  const custom = el => { const k = KINDS.find(x => el.matches(x[0])); if (!k) return null; for (let h = el.parentElement; h; h = h.parentElement) if (typeof h._roMove === 'function') return { host: h, key: k[1] }; return null; };
  // blocco riordinabile sotto il punto premuto (il più interno)
  function blockAt(t) {
    for (let el = t && t.nodeType === 1 ? t : t && t.parentElement; el && el !== document.body; el = el.parentElement) {
      if (!el.parentElement) break;
      if (el.matches('.blkS') && !t.closest('.blkH')) continue; // un blocco si trascina solo dall'intestazione
      if (custom(el) && (sibsOf(el).length >= 2 || inBlk(el))) return el;
      const s = sibsOf(el); if (s.length < 2 || !s.includes(el)) continue;
      if (s.some(x => ownMoves(x).length)) return el;
    }
    return null;
  }
  // percorso stabile verso il contenitore (gli editor ridisegnano con innerHTML a ogni scambio)
  const pathOf = el => { const p = []; for (; el && el !== document.body; el = el.parentElement) p.unshift([...el.parentElement.children].indexOf(el)); return p; };
  const resolve = p => { let el = document.body; for (const i of p) { el = el && el.children[i]; if (!el) return null; } return el; };
  // impronta del blocco per riconoscerlo dopo il ridisegno: valori dei campi + testo (senza pulsanti e numeri di posizione)
  const txtOf = el => { let t = ''; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('button,svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); while (w.nextNode()) t += w.currentNode.nodeValue + ' '; return t; };
  const sig = el => [...el.querySelectorAll('input,select,textarea')].map(x => x.type === 'checkbox' ? x.checked : x.value).join('\u0001') + '\u0002' + txtOf(el).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 200);
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // scambia il blocco in posizione i con quello in i+dir usando i pulsanti dell'editor
  function swapBtn(blocks, i, dir) {
    const pick = (el, d) => ownMoves(el).filter(b => dirOf(b) === d && !b.disabled && b.offsetParent !== null).sort((a, b) => depth(a, el) - depth(b, el))[0];
    if (dir < 0) return pick(blocks[i], -1) || (blocks[i - 1] && pick(blocks[i - 1], 1));
    return pick(blocks[i], 1) || (blocks[i + 1] && pick(blocks[i + 1], -1));
  }
  const depth = (b, root) => { let n = 0; for (let e = b; e && e !== root; e = e.parentElement) n++; return n; };

  async function move(block, to, y) {
    const cu = custom(block);
    if (cu) { const from = sibsOf(block).indexOf(block); if (from < 0) return false; if (from === to && (y == null || !inBlk(block))) return true; return cu.host._roMove(cu.key, from, to, y) !== false; }
    const listPath = pathOf(block.parentElement), proto = block;
    let blocks = sibsOf(block), cur = blocks.indexOf(block);
    if (cur < 0 || to === cur) return true;
    const S = sig(block);
    while (cur !== to) {
      const dir = to > cur ? 1 : -1;
      const list = resolve(listPath); if (!list) return false;
      blocks = [...list.children].filter(c => sameKind(c, proto) && !c.hidden);
      if (!blocks[cur] || !blocks[cur + dir]) return false;
      const b = swapBtn(blocks, cur, dir); if (!b) return false;
      b.click();
      // aspetta che l'editor abbia davvero ridisegnato (anche se salva prima sul server)
      let ok = false;
      for (let t = 0; t < 60 && !ok; t++) {
        await wait(t < 5 ? 16 : 50);
        const l2 = resolve(listPath); if (!l2) continue;
        const bl = [...l2.children].filter(c => sameKind(c, proto) && !c.hidden);
        if (bl[cur + dir] && sig(bl[cur + dir]) === S) ok = true;
      }
      if (!ok) return false;
      cur += dir;
    }
    return true;
  }

  /* ---- gesto ---- */
  let G = null;
  const scroller = el => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4) return e; } return null; };
  function down(e) {
    if (G || (e.pointerType === 'mouse' && e.button !== 0) || e.isPrimary === false) return;
    const t = e.target;
    if (!t || !t.closest || t.closest('.dcM') || (t.closest('button') && dirOf(t.closest('button'))) || t.closest('a,select,textarea,[contenteditable="true"],input[type=range],input[type=checkbox],input[type=radio],input[type=file],input[type=color],.leaflet-container,canvas,video,[data-noreorder]')) return;
    const blk = blockAt(t); if (!blk) return;
    G = { blk, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType, on: false, t: setTimeout(() => arm(), HOLD) };
    blk.classList.add('roArm');
  }
  function arm() {
    if (!G) return;
    const { blk } = G; blk.classList.remove('roArm');
    const s = sibsOf(blk); if (s.length < 2 && !inBlk(blk)) return cancel();
    if (blk.matches('.blkS')) { G.fold = custom(blk).host; G.fold.classList.add('blkDrag'); const r = blk.getBoundingClientRect(); G.y0 = r.top + r.height / 2; } // blocchi chiusi mentre se ne sposta uno
    G.on = true; G.sibs = s; G.host = (custom(blk) || {}).host; G.from = s.indexOf(blk); G.to = G.from; G.sc = scroller(blk); G.sy0 = G.sc ? G.sc.scrollTop : scrollY;
    const a = document.activeElement; if (a && blk.contains(a) && a.blur) a.blur();
    try { getSelection().removeAllRanges(); } catch (er) {}
    document.documentElement.classList.add('roOn'); blk.classList.add('roLift');
    G.line = document.createElement('div'); G.line.className = 'roLine'; document.body.appendChild(G.line);
    if (navigator.vibrate) try { navigator.vibrate(18); } catch (er) {}
    place(G.y);
    G.raf = requestAnimationFrame(auto);
  }
  function place(y) {
    const { blk, sibs } = G; G.y = y; if (G.y0 == null) G.y0 = y;
    const sNow = G.sc ? G.sc.scrollTop : scrollY;
    blk.style.setProperty('--roY', (y - G.y0 + (sNow - G.sy0)) + 'px');
    // posizione d'arrivo: confronto col centro degli altri blocchi
    const others = sibs.filter(x => x !== blk);
    let idx = 0; others.forEach(o => { const r = o.getBoundingClientRect(); if (y > r.top + r.height / 2) idx++; });
    G.to = idx;
    const sec = inBlk(blk) && window.BLK && BLK.secAt(G.host, y), near = [others[idx], others[idx - 1]].filter(Boolean);
    if (G.into && G.into !== sec) { G.into.classList.remove('roInto'); G.into = null; } if (sec) { sec.classList.add('roInto'); G.into = sec; }
    let ref = (sec && near.find(x => sec.contains(x))) || others[idx] || others[idx - 1]; if (!ref || (sec && !sec.contains(ref))) { G.line.style.display = 'none'; return; }
    const r = ref.getBoundingClientRect(), pr = ref.parentElement.getBoundingClientRect();
    const top = ref === others[idx] ? r.top - 4 : r.bottom + 1;
    Object.assign(G.line.style, { top: top + 'px', left: Math.max(0, pr.left) + 'px', width: Math.min(innerWidth, pr.width) + 'px', display: idx === G.from ? 'none' : 'block' });
  }
  function auto() {
    if (!G || !G.on) return;
    const m = 70, y = G.y; let v = 0;
    const box = G.sc ? G.sc.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    if (y < box.top + m) v = -Math.ceil((box.top + m - y) / 6); else if (y > box.bottom - m) v = Math.ceil((y - box.bottom + m) / 6);
    if (v) { if (G.sc) G.sc.scrollTop += v; else scrollBy(0, v); place(y); }
    G.raf = requestAnimationFrame(auto);
  }
  function mv(e) {
    if (!G || e.pointerId !== G.id) return;
    if (!G.on) { if (Math.hypot(e.clientX - G.x, e.clientY - G.y) > SLOP) cancel(); return; }
    e.preventDefault(); place(e.clientY);
  }
  async function up(e) {
    if (!G || (e && e.pointerId !== G.id)) return;
    if (!G.on) return cancel();
    const { blk, from, to, y } = G; cleanup();
    swallow();
    if (to === from && !inBlk(blk)) return;
    const ok = await move(blk, to, inBlk(blk) ? y : undefined);
    if (!ok) { const t = document.getElementById('toast'); if (t) { t.textContent = 'Spostamento non completato: usa le frecce'; t.hidden = false; clearTimeout(t._ro); t._ro = setTimeout(() => t.hidden = true, 3000); } }
  }
  function cleanup() {
    if (!G) return; clearTimeout(G.t); cancelAnimationFrame(G.raf);
    G.blk.classList.remove('roArm', 'roLift'); G.blk.style.removeProperty('--roY');
    if (G.into) G.into.classList.remove('roInto'); if (G.fold) G.fold.classList.remove('blkDrag');
    if (G.line) G.line.remove(); document.documentElement.classList.remove('roOn'); G = null;
  }
  function cancel() { cleanup(); }
  // il clic che segue il rilascio non deve aprire/attivare nulla nel blocco
  function swallow() { const f = ev => { if (!ev.isTrusted) return; ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', f, true); setTimeout(() => removeEventListener('click', f, true), 350); }

  addEventListener('pointerdown', down, true);
  addEventListener('pointermove', mv, { capture: true, passive: false });
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', e => { if (G && G.on && e.pointerId === G.id) return; if (G && e.pointerId === G.id) cancel(); }, true);
  // sul telefono: durante il trascinamento la pagina non scorre e non parte il menu del testo
  addEventListener('touchmove', e => { if (G && G.on) { e.preventDefault(); if (e.touches[0]) place(e.touches[0].clientY); } else if (G && e.touches[0] && Math.hypot(e.touches[0].clientX - G.x, e.touches[0].clientY - G.y) > SLOP) cancel(); }, { capture: true, passive: false });
  addEventListener('touchend', e => { if (G && G.on) { const t = e.changedTouches[0]; up({ pointerId: G.id, clientY: t ? t.clientY : G.y }); } }, true);
  addEventListener('contextmenu', e => { if (G) e.preventDefault(); }, true);
  addEventListener('selectstart', e => { if (G && G.on) e.preventDefault(); }, true);
  addEventListener('scroll', () => { if (G && !G.on) cancel(); }, true);

  window.REORDER = { dirOf, blockAt, move, ownMoves };
})();
