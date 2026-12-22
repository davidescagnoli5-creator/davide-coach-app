/* Menu filtro a tendina (Federica 22/12): toccando fuori si chiude e la pagina dietro non scorre.
   Vale per i <select> nativi (es. periodo "Ultimi 30 giorni" in Salute/Attività) e per i menu
   custom marcati data-dropdown / role=menu / role=listbox. Nessuna funzione rimossa. */
(function () {
  if (window.DCSELECTCLOSE) return;
  let openSel = null, savedY = 0, lockN = 0;
  const st = document.createElement('style');
  st.textContent = 'html.dcSelLock,html.dcSelLock body{overflow:hidden!important;overscroll-behavior:none!important}';
  document.head.appendChild(st);
  function lock(on) {
    lockN = Math.max(0, lockN + (on ? 1 : -1));
    const root = document.documentElement;
    if (lockN && !root.classList.contains('dcSelLock')) { savedY = scrollY; root.classList.add('dcSelLock'); }
    if (!lockN && root.classList.contains('dcSelLock')) { root.classList.remove('dcSelLock'); if (Math.abs(scrollY - savedY) > 2) scrollTo(0, savedY); }
  }
  function closeSel() { if (!openSel) return; const s = openSel; openSel = null; lock(false); if (document.activeElement === s) s.blur(); }
  addEventListener('focusin', e => {
    const t = e.target;
    if (t && t.tagName === 'SELECT' && !t.disabled) { if (openSel !== t) { if (openSel) lock(false); openSel = t; lock(true); } }
  }, true);
  addEventListener('focusout', e => { if (e.target === openSel) setTimeout(() => { if (document.activeElement !== openSel) closeSel(); }, 0); }, true);
  addEventListener('change', e => { if (e.target === openSel) setTimeout(closeSel, 0); }, true);
  addEventListener('pointerdown', e => {
    if (openSel && e.target !== openSel && !openSel.contains(e.target)) closeSel();
    document.querySelectorAll('[data-dropdown][open],[data-dropdown].on,details[data-dropdown][open]').forEach(m => {
      if (!m.contains(e.target)) { m.removeAttribute('open'); m.classList.remove('on'); m.dispatchEvent(new CustomEvent('dc-dropdown-close', { bubbles: true })); }
    });
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSel(); }, true);
  addEventListener('touchmove', e => {
    if (openSel && e.target !== openSel) e.preventDefault(); // sfondo fermo mentre la tendina è aperta
  }, { passive: false, capture: true });
  addEventListener('wheel', e => { if (openSel && e.target !== openSel) e.preventDefault(); }, { passive: false, capture: true });
  window.DCSELECTCLOSE = { close: closeSel, get open() { return openSel; } };
})();
