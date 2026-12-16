/* Segnalazione #10: in un menu a tendina, in un pannello o in una finestra che scorre, arrivati in fondo alla lista
   non deve scorrere anche la pagina sotto. Al primo tocco (o rotella) su una lista che scorre dentro un livello fisso
   (menu, pannello, finestra) la lista riceve overscroll-behavior: contain. Le liste della pagina normale non cambiano. */
(function () {
  const done = new WeakSet();
  function fix(t) {
    let sc = null;
    for (let a = t && t.nodeType === 1 ? t : t && t.parentElement, i = 0; a && a !== document.body && i < 25; a = a.parentElement, i++) {
      const cs = getComputedStyle(a);
      if (!sc && /(auto|scroll)/.test(cs.overflowY) && a.scrollHeight > a.clientHeight + 2) sc = a;
      if (sc && (cs.position === 'fixed' || cs.position === 'sticky' || a.getAttribute('role') === 'dialog' || a.getAttribute('role') === 'listbox' || a.getAttribute('role') === 'menu')) {
        if (!done.has(sc)) { done.add(sc); if (getComputedStyle(sc).overscrollBehaviorY === 'auto') sc.style.overscrollBehaviorY = 'contain'; }
        return;
      }
    }
  }
  addEventListener('touchstart', e => fix(e.target), { passive: true, capture: true });
  addEventListener('wheel', e => fix(e.target), { passive: true, capture: true });
})();
