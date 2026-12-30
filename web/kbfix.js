/* r367 (Tiziano 30/12, iPhone): dopo aver scritto peso e ripetizioni la barra in basso restava a metà schermo, sopra le serie.
   iOS alza gli elementi fissi insieme alla tastiera e a volte non li riporta giù (visualViewport.offsetTop resta sopra zero:
   developer.apple.com/forums/thread/800125). Qui: con la tastiera aperta la barra in basso non si vede, quando si chiude torna al
   suo posto con un ricalcolo. KBFIX.close() chiude la tastiera prima di un comando che cambia la pagina o apre un avviso. */
(() => {
  if (window.KBFIX) return;
  const vv = window.visualViewport, apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const text = el => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|range|color|button|submit|reset|hidden|file|image)$/i.test(el.type || 'text')));
  const st = document.createElement('style'); st.textContent = '@media(max-width:900px){body.dcKb .tabs{visibility:hidden!important;pointer-events:none!important}}'; document.head.appendChild(st);
  let full = 0, wide = 0, T = [];
  const h = () => vv ? vv.height * (vv.scale || 1) : innerHeight;
  function look() {
    if (wide !== innerWidth) { wide = innerWidth; full = 0; } // telefono ruotato: si riparte dalla nuova altezza
    full = Math.max(full, h(), innerHeight); const on = navigator.maxTouchPoints > 0 && text(document.activeElement) && full - h() > 120;
    if (document.body && document.body.classList.contains('dcKb') !== on) { document.body.classList.toggle('dcKb', on); if (!on) settle(); }
    return on;
  }
  // un pixel giù e uno su: obbliga iOS a rimettere barre e finestre fisse dove devono stare, la pagina resta dov'era
  const nudge = () => { if (!apple || text(document.activeElement)) return; const y = scrollY; scrollTo(0, y + 1); if (scrollY === y) scrollTo(0, Math.max(0, y - 1)); requestAnimationFrame(() => scrollTo(0, y)); };
  function settle() { T.forEach(clearTimeout); T = [80, 380, 800].map((ms, i) => setTimeout(() => { look(); if (!i || (vv && vv.offsetTop > 1)) nudge(); }, ms)); }
  document.addEventListener('focusin', () => setTimeout(look, 0));
  document.addEventListener('focusout', () => setTimeout(() => { if (!text(document.activeElement)) { look(); settle(); } }, 0));
  if (vv) vv.addEventListener('resize', look); addEventListener('resize', look); look();
  window.KBFIX = { close() { const a = document.activeElement; if (!text(a)) return false; const was = look(); a.blur(); return was; }, open: () => look() };
})();
