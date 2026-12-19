/* Tasto indietro del telefono (app Android: BackHandler → window.__nativeBack) e del browser:
   1) chiude la finestra aperta in primo piano (scelta alimento, impostazioni, dettagli…);
   2) torna dalla scheda aperta all'elenco (chat, scheda allenamento, scheda cliente);
   3) torna alla sezione vista prima; 4) dalla prima sezione va a Oggi/Dashboard. Non chiude mai l'app. */
(() => {
  const vis = el => !!el && el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  function topOverlay() {
    const L = [...document.body.querySelectorAll('body > *, body > * > .fsx, .fsx')].filter(el => {
      if (!vis(el) || el.id === 'toast' || el.matches('.tabs,.side,script,style') || el.closest('[data-keep-open]')) return false;
      const s = getComputedStyle(el); if (s.position !== 'fixed') return false; const r = el.getBoundingClientRect();
      return Math.min(r.right, innerWidth) - Math.max(r.left, 0) >= innerWidth * .9 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= innerHeight * .8; }); // solo la parte sullo schermo: il pannello di Dave chiuso (spostato a destra, fuori schermo) non conta
    return L.sort((a, b) => (+getComputedStyle(b).zIndex || 0) - (+getComputedStyle(a).zIndex || 0))[0] || null;
  }
  function closeOverlay(o) {
    // stesso percorso del tocco fuori (outclose.js): conferme del modulo e «modifiche non salvate» comprese
    if (!o.classList.contains('fsx') && window.OUTCLOSE) return OUTCLOSE.dismiss(o);
    if (o.classList.contains('fsx')) { const b = o.querySelector('.tr-fs'); if (b) { b.click(); return true; } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return true; }
    const b = [...o.querySelectorAll('[data-x],[data-close],.x,[aria-label="Chiudi"],button')].find(x => vis(x) && (x.matches('[data-x],[data-close],.x,[aria-label="Chiudi"]') || /^(×|✕|Chiudi|Annulla)$/.test(x.textContent.trim())));
    if (b) { b.click(); if (!o.isConnected || !vis(o)) return true; }
    o.dispatchEvent(new MouseEvent('click', { bubbles: true })); // molte finestre si chiudono toccando lo sfondo
    if (o.isConnected && vis(o)) o.remove();
    return true;
  }
  function innerBack() {
    const v = document.querySelector('.view.on') || document.querySelector('.view:not([hidden])') || document;
    const b = [...v.querySelectorAll('#chBk,#gBk,#trBack,.caBack,[data-back]')].find(vis);
    if (b) { b.click(); return true; }
    return false;
  }
  let depth = 0; // sezioni visitate dentro l'app in questa sessione
  addEventListener('hashchange', () => { if (!popping) depth++; popping = false; });
  let popping = false;

  /* r210 (Davide 18/12): «indietro» annulla l'ultima azione fatta, qualunque sia, e non fa uscire dalle schede
     principali. Oltre a finestre e schede aperte, ricorda in ordine:
     - pannelli/menu aperti con un pulsante (aria-expanded, menu laterale del telefono): indietro li richiude;
     - linguette dentro una sezione ([data-tab], role=tab): indietro torna alla linguetta di prima;
     - sezioni: stack proprio degli hash, così anche le sezioni aperte con replace (notifiche, app Android)
       tornano alla sezione vista prima invece di saltare a Oggi/Dashboard. */
  const ACT = []; // [{t:'tog'|'tab', el, prev, hash}] ultima = azione più recente
  const H = [location.hash || '']; let hBack = false;
  addEventListener('hashchange', () => {
    const h = location.hash || '';
    if (hBack) { hBack = false; return; }
    if (H[H.length - 1] !== h) { H.push(h); if (H.length > 60) H.shift(); }
  });
  const tabKey = el => el.getAttribute('data-tab') != null ? '[data-tab="' + el.getAttribute('data-tab') + '"]' : null;
  // la sezione ridisegna le linguette a ogni cambio: le ritrovo per valore dentro lo stesso contenitore
  const refind = (a, key, old) => { if (old.isConnected) return old; if (!key) return null; const v = document.querySelector('.view.on') || document; const box = a.box ? [...v.querySelectorAll('.' + a.box.trim().split(/\s+/).join('.'))] : [v]; for (const c of box) { const x = c.querySelector(key); if (x && vis(x)) return x; } return null; };
  const onCls = el => el.classList.contains('on') || el.classList.contains('active') || el.classList.contains('sel') || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'page' || el.getAttribute('aria-pressed') === 'true';
  addEventListener('click', e => {
    if (!e.isTrusted) return;
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    const tab = t.closest('[data-tab],[role=tab]');
    if (tab && tab.parentElement && !tab.closest('#tabs,.tabs,nav,#side,#mobMenu')) {
      const prev = [...tab.parentElement.children].find(x => x !== tab && x.matches('[data-tab],[role=tab]') && onCls(x));
      if (prev) ACT.push({ t: 'tab', el: tab, prev, hash: location.hash, k: tabKey(tab), pk: tabKey(prev), box: tab.parentElement.className });
    }
    const tg = t.closest('[aria-expanded="false"]');
    if (tg && !tg.closest('[data-etog],.trAcc,details')) setTimeout(() => { if (tg.isConnected && tg.getAttribute('aria-expanded') === 'true') ACT.push({ t: 'tog', el: tg, hash: location.hash }); }, 0);
    if (ACT.length > 40) ACT.splice(0, ACT.length - 40);
  }, true);
  function mobMenuOpen() { const m = document.getElementById('mobMenu'); return m && m.classList.contains('on') && vis(m) ? m : null; }
  function undoAction() {
    const mm = mobMenuOpen(); // menu del telefono aperto: si richiude
    if (mm) { const x = mm.querySelector('[data-mm="x"],.mmX,[aria-label="Chiudi"],[data-x]'); if (x && vis(x)) x.click(); else mm.classList.remove('on'); return true; }
    while (ACT.length) {
      const a = ACT.pop();
      if (a.hash !== location.hash) continue; // azione di un'altra sezione
      if (a.t === 'tog') { if (!a.el.isConnected || a.el.getAttribute('aria-expanded') !== 'true') continue; a.el.click(); return true; }
      if (a.t === 'tab') { const cur = refind(a, a.k, a.el), prev = refind(a, a.pk, a.prev); if (!cur || !prev || !onCls(cur) || onCls(prev)) continue; prev.click(); return true; }
    }
    return false;
  }
  function sectionBack() {
    const cur = location.hash || '';
    while (H.length && H[H.length - 1] === cur) H.pop();
    const prev = H.length ? H[H.length - 1] : null;
    if (prev == null) { H.push(cur); return false; }
    hBack = true; popping = true; location.replace(prev || '#');
    return true;
  }
  window.__nativeBack = () => {
    const fe = document.fullscreenElement || document.webkitFullscreenElement; // video a schermo intero: esce e resta nel punto della pagina
    if (fe) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} return true; }
    const o = topOverlay(); if (o) return closeOverlay(o);
    if (window.BACKNAV && BACKNAV.hasInternal && BACKNAV.hasInternal()) { BACKNAV.back(); return true; }
    if (undoAction()) return true;
    if (innerBack()) return true;
    if (sectionBack()) { if (depth > 0) depth--; return true; }
    if (depth > 0) { depth--; popping = true; history.back(); return true; }
    const home = (window.DC && window.DC.prof && window.DC.prof.role === 'pro') ? '#dashboard' : '#oggi';
    if (location.hash && location.hash !== home) { popping = true; location.replace(home); return true; }
    return false;
  };
  window.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = topOverlay(); if (o) closeOverlay(o); } });
})();
