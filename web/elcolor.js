/* Colore per singolo elemento, stile Canva: tasto destro (desktop) o pressione lunga (touch) su una casella o un testo
   apre il menu colore (testo + sfondo, palette + selettore libero, ripristina predefinito).
   Le scelte vivono nel tema personale (profiles.prefs.theme.el, via TH.setEl): restano al reload e sugli altri dispositivi.
   Il click normale non cambia: il menu si apre solo con tasto destro o pressione lunga. */
(function () {
  const PAL = ['#0b0d12', '#5b6472', '#ffffff', '#1572e8', '#0f9d6e', '#7b4dff', '#e8553f', '#c28a12', '#c62828', '#1b7f3a', '#e7f1fd', '#fff3cd', '#fdece8', '#e3f6ee', '#efe9ff', '#eceff3'];
  const SKIP = 'input,textarea,select,[contenteditable="true"],.ecM,.thO,.cvOv,.gcOv,.cvPop,.voiceOv';
  const CAND = 'h1,h2,h3,h4,p,span,b,strong,small,button,a,li,td,th,label,.cpI,.gcB,.cvE,.cvChip,.card,.chip,.btn,div';
  let menu = null, target = null, suppressClick = false;

  function colorable(el) {
    if (!el || el === document.body || el === document.documentElement) return null;
    let n = el.nodeType === 1 ? el : el.parentElement;
    if (!n || n.closest(SKIP)) return null;
    n = n.closest(CAND);
    if (!n || n === document.body) return null;
    // per i div generici richiedi testo diretto o ruolo da casella, così il tasto destro resta libero sui contenitori
    if (n.tagName === 'DIV') {
      const own = [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      const box = /(^|\s)(cpI|gcB|cvE|cvChip|card|chip|btn|box|tile|row|item)(\s|$)/.test(n.className || '');
      if (!own && !box) { const up = n.parentElement && n.parentElement.closest('button,a,li,.cpI,.gcB,.card'); return up || null; }
    }
    return n;
  }
  function keyOf(el) {
    // chiave stabile per le card rigenerate a ogni render (Agenda, schede, libreria): data-dck è l'identità
    // dell'elemento (id appuntamento/evento/esercizio), non cambia con ordine, filtri o ricaricamenti
    if (el.dataset && el.dataset.dck) return 'dck:' + el.dataset.dck;
    const anc = el.closest && el.closest('[data-dck]');
    if (anc && anc !== el) {
      const cls = (el.className && typeof el.className === 'string') ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.') : '';
      const own = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      return 'dck:' + anc.dataset.dck + '>' + el.tagName.toLowerCase() + (cls ? '.' + cls : '') + '|' + own;
    }
    const seg = [];
    let n = el;
    while (n && n !== document.body && seg.length < 8) {
      let s = n.tagName.toLowerCase();
      if (n.id) { seg.unshift(s + '#' + n.id); break; }
      const cls = (n.className && typeof n.className === 'string') ? n.className.trim().split(/\s+/).filter(c => c && !/^on$|^sel$/.test(c)).slice(0, 2) : [];
      if (cls.length) s += '.' + cls.join('.');
      const sib = n.parentElement ? [...n.parentElement.children].filter(c => c.tagName === n.tagName) : [];
      if (sib.length > 1) s += ':nth-of-type(' + (sib.indexOf(n) + 1) + ')';
      seg.unshift(s);
      n = n.parentElement;
    }
    const disc = (el.dataset && (el.dataset.a || el.dataset.gc)) || '';
    const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return seg.join('>') + '|' + disc + '|' + txt;
  }
  function applyOne(el, v) {
    if (v && v.fg) el.style.setProperty('color', v.fg, 'important'); else el.style.removeProperty('color');
    if (v && v.bg) el.style.setProperty('background', v.bg, 'important'); else el.style.removeProperty('background');
    if (v && [400, 500, 600, 700, 800].includes(+v.w)) el.style.setProperty('font-weight', String(+v.w), 'important'); else el.style.removeProperty('font-weight');
    el.dataset.dcEl = v ? '1' : '';
    if (!v) delete el.dataset.dcEl;
  }
  function applyAll() {
    const els = (window.TH && TH.els()) || {};
    document.querySelectorAll('[data-dc-el]').forEach(el => { if (!els[keyOf(el)]) applyOne(el, null); });
    const keys = Object.keys(els); if (!keys.length) return;
    document.querySelectorAll(CAND).forEach(el => { const k = keyOf(el); if (els[k]) applyOne(el, els[k]); });
  }
  let moT = null;
  const mo = new MutationObserver(() => { clearTimeout(moT); moT = setTimeout(applyAll, 250); });
  function watch() { mo.observe(document.body, { childList: true, subtree: true }); applyAll(); }
  if (document.body) watch(); else addEventListener('DOMContentLoaded', watch);
  addEventListener('dc-theme', () => setTimeout(applyAll, 60));

  function closeMenu() { if (menu) { menu.remove(); menu = null; } target = null; }
  function openMenu(el, x, y) {
    closeMenu(); target = el;
    const k = keyOf(el); const cur = Object.assign({}, (TH.els() || {})[k] || {});
    const cs = getComputedStyle(el);
    const toHex = c => { const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(c || ''); return m ? '#' + m.slice(1).map(v => (+v).toString(16).padStart(2, '0')).join('') : '#1572e8'; };
    const fg0 = cur.fg || toHex(cs.color), bg0 = cur.bg || toHex(cs.backgroundColor);
    menu = document.createElement('div'); menu.className = 'ecM';
    menu.innerHTML = `<style>.ecM{position:fixed;z-index:95;background:var(--bg);color:var(--ink);border:1.5px solid var(--line);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.28);padding:14px;width:264px;font:inherit}
.ecM h4{margin:0 0 2px;font-size:14px}.ecM p{margin:0 0 10px;font-size:12px;color:var(--mut)}
.ecM .ecS{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.ecM .ecS button{width:26px;height:26px;border-radius:50%;border:1.5px solid rgba(0,0,0,.18);cursor:pointer;padding:0}
.ecM .ecR{display:flex;gap:8px;align-items:center;margin:4px 0 2px}.ecM .ecR b{font-size:13px;flex:1}
.ecM input[type=color]{width:40px;height:32px;border:0;padding:0;background:none;cursor:pointer}
.ecM .ecW{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}.ecM .ecW button{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer;min-height:34px}.ecM .ecW button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.ecM .ecF{display:flex;gap:8px;margin-top:12px}.ecM .ecF button{flex:1;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:8px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:38px}
.ecM .ecF button.ecOk{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}</style>
<h4>Colore e spessore elemento</h4><p>${(el.textContent || '').trim().slice(0, 46) || 'Casella selezionata'}</p>
<div class="ecR"><b>Colore testo</b><input type="color" id="ecFg" value="${fg0}"></div><div class="ecS" data-t="fg">${PAL.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
<div class="ecR"><b>Colore sfondo</b><input type="color" id="ecBg" value="${bg0}"></div><div class="ecS" data-t="bg">${PAL.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
<div class="ecR"><b>Spessore testo</b></div><div class="ecW" id="ecW">${[['', 'Predefinito'], [400, '400'], [500, '500'], [600, '600'], [700, '700'], [800, '800']].map(([v, l]) => `<button type="button" data-w="${v}" class="${String(cur.w || '') === String(v) ? 'on' : ''}" style="font-weight:${v || 400}">${l}</button>`).join('')}</div><div class="ecF"><button type="button" id="ecReset">Ripristina predefinito</button><button type="button" class="ecOk" id="ecDone">Fatto</button></div>`;
    document.body.appendChild(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    const save = () => { const has = cur.fg || cur.bg || cur.w; TH.setEl(k, has ? cur : null); applyOne(el, has ? cur : null); };
    menu.querySelectorAll('.ecS').forEach(s => s.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cur[s.dataset.t] = b.dataset.c; menu.querySelector(s.dataset.t === 'fg' ? '#ecFg' : '#ecBg').value = b.dataset.c; save(); }));
    menu.querySelector('#ecFg').addEventListener('input', e => { cur.fg = e.target.value; save(); });
    menu.querySelector('#ecBg').addEventListener('input', e => { cur.bg = e.target.value; save(); });
    menu.querySelector('#ecW').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; if (b.dataset.w) cur.w = +b.dataset.w; else delete cur.w; menu.querySelectorAll('#ecW button').forEach(x => x.classList.toggle('on', x === b)); save(); });
    menu.querySelector('#ecReset').addEventListener('click', () => { delete cur.fg; delete cur.bg; delete cur.w; save(); closeMenu(); });
    menu.querySelector('#ecDone').addEventListener('click', closeMenu);
    menu.addEventListener('pointerdown', e => e.stopPropagation());
  }
  /* Valutazione generale: il menu colore si apre solo se la pressione lunga (o il tasto destro) non ha già un significato.
     Niente menu quando l'elemento:
     - dichiara un suo gesto: [data-lp] (es. anteprima della chat), [draggable=true], [data-noelcolor];
     - fa parte di un elenco che si riordina trascinando (reorder.js) o un trascinamento è già partito;
     - è un messaggio di una chat (lì tenere premuto serve a selezionare e copiare il testo);
     - c'era già del testo evidenziato prima della pressione;
     - un altro modulo risponde all'evento 'dc-longpress' con preventDefault() (modo per i moduli futuri di prenotare il gesto).
     Il tasto destro rispetta anche chi l'ha già gestito prima (preventDefault di un altro menu, es. nomi clienti). */
  const GESTURE = '[data-lp],[draggable="true"],[data-noelcolor],.ch-m,.fcB,.asMs,#msgs .m,.ch-pvO,.fcW .fcH,.fcBub';
  function ownGesture(t, touch) {
    if (!t || !t.closest) return true;
    if (t.closest(GESTURE)) return true;
    if (document.documentElement.classList.contains('roOn')) return true;
    if (touch && window.REORDER && window.REORDER.blockAt) { try { if (window.REORDER.blockAt(t)) return true; } catch (e) {} }
    const ev = new CustomEvent('dc-longpress', { bubbles: true, cancelable: true, detail: { touch } });
    t.dispatchEvent(ev); return ev.defaultPrevented;
  }
  window.ELCOLOR_SKIP = ownGesture; // usato dai test
  // in ascolto sulla window (ultima a ricevere l'evento): se un altro gestore del tasto destro l'ha già usato, non apro
  window.addEventListener('contextmenu', e => {
    if (e.defaultPrevented) return;
    if (lpOpened && Date.now() - lpAt < 1500) { lpOpened = false; e.preventDefault(); return; } // menu già aperto dalla pressione lunga
    const el = colorable(e.target); if (!el) return;
    const touch = e.pointerType === 'touch' || !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) || Date.now() - lpDown < 1500;
    if (ownGesture(e.target, touch)) return;
    if (touch && hadSel) return;
    e.preventDefault(); openMenu(el, e.clientX, e.clientY);
  });
  // pressione lunga su touch: 550 ms senza muoversi; il tap normale e lo scroll restano intatti
  let lpT = null, lpX = 0, lpY = 0, lpEl = null, lpTgt = null, lpOpened = false, lpAt = 0, lpDown = 0, hadSel = false;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    lpDown = Date.now(); clearTimeout(lpT);
    const sel = window.getSelection && getSelection(); hadSel = !!(sel && !sel.isCollapsed && String(sel).trim());
    lpEl = colorable(e.target); if (!lpEl) return;
    lpTgt = e.target; lpX = e.clientX; lpY = e.clientY;
    lpT = setTimeout(() => {
      if (hadSel || ownGesture(lpTgt, true)) return;
      suppressClick = true; lpOpened = true; lpAt = Date.now(); openMenu(lpEl, lpX, lpY); if (navigator.vibrate) navigator.vibrate(12);
    }, 550);
  }, { passive: true });
  const lpCancel = e => { if (e && (Math.abs(e.clientX - lpX) > 10 || Math.abs(e.clientY - lpY) > 10)) clearTimeout(lpT); };
  document.addEventListener('pointermove', lpCancel, { passive: true });
  document.addEventListener('pointerup', () => clearTimeout(lpT), { passive: true });
  document.addEventListener('pointercancel', () => clearTimeout(lpT), { passive: true });
  document.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
    if (menu && !menu.contains(e.target)) closeMenu();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
})();
