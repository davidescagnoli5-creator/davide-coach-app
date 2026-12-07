/* Tasto indietro del telefono (app Android: BackHandler → window.__nativeBack) e del browser:
   1) chiude la finestra aperta in primo piano (scelta alimento, impostazioni, dettagli…);
   2) torna dalla scheda aperta all'elenco (chat, scheda allenamento, scheda cliente);
   3) torna alla sezione vista prima; 4) dalla prima sezione va a Oggi/Dashboard. Non chiude mai l'app. */
(() => {
  const vis = el => !!el && el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  function topOverlay() {
    const L = [...document.body.querySelectorAll('body > *, body > * > .fsx, .fsx')].filter(el => {
      if (!vis(el) || el.id === 'toast' || el.matches('.tabs,.side,script,style')) return false;
      const s = getComputedStyle(el); if (s.position !== 'fixed') return false; const r = el.getBoundingClientRect();
      return r.width >= innerWidth * .9 && r.height >= innerHeight * .8; });
    return L.sort((a, b) => (+getComputedStyle(b).zIndex || 0) - (+getComputedStyle(a).zIndex || 0))[0] || null;
  }
  function closeOverlay(o) {
    if (o.classList.contains('fsx')) { const b = o.querySelector('.tr-fs'); if (b) { b.click(); return true; } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return true; }
    const b = [...o.querySelectorAll('[data-x],[data-close],.x,[aria-label="Chiudi"],button')].find(x => vis(x) && (x.matches('[data-x],[data-close],.x,[aria-label="Chiudi"]') || /^(×|✕|Chiudi|Annulla)$/.test(x.textContent.trim())));
    if (b) { b.click(); if (!o.isConnected || !vis(o)) return true; }
    o.dispatchEvent(new MouseEvent('click', { bubbles: true })); // molte finestre si chiudono toccando lo sfondo
    if (o.isConnected && vis(o)) o.remove();
    return true;
  }
  function innerBack() {
    const v = document.querySelector('.view.on') || document.querySelector('.view:not([hidden])') || document;
    const b = [...v.querySelectorAll('#chBk,#trBack,.caBack,[data-back]')].find(vis);
    if (b) { b.click(); return true; }
    return false;
  }
  let depth = 0; // sezioni visitate dentro l'app in questa sessione
  addEventListener('hashchange', () => { if (!popping) depth++; popping = false; });
  let popping = false;
  window.__nativeBack = () => {
    const fe = document.fullscreenElement || document.webkitFullscreenElement; // video a schermo intero: esce e resta nel punto della pagina
    if (fe) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} return true; }
    const o = topOverlay(); if (o) return closeOverlay(o);
    if (innerBack()) return true;
    if (depth > 0) { depth--; popping = true; history.back(); return true; }
    const home = (window.DC && window.DC.prof && window.DC.prof.role === 'pro') ? '#dashboard' : '#oggi';
    if (location.hash && location.hash !== home) { popping = true; location.replace(home); return true; }
    return false;
  };
  window.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = topOverlay(); if (o) closeOverlay(o); } });
})();
