/* Mostra/nascondi password (Mirko, 17/12: sul telefono si sbaglia a scrivere e non si vede l'errore).
   Sotto ogni campo password compare "Mostra password": cambia solo il tipo del campo (password/testo), niente viene salvato. */
(() => {
  const st = document.createElement('style');
  st.textContent = '.pwE{display:inline-block;margin:4px 0 2px;border:0;background:none;color:var(--blu,#1572e8);font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:4px 0;min-height:30px}';
  document.head.appendChild(st);
  function add() {
    document.querySelectorAll('input[type=password]:not([data-pwe])').forEach(i => {
      i.setAttribute('data-pwe', '');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pwE'; b.textContent = '👁 Mostra password';
      b.setAttribute('aria-label', 'Mostra o nascondi la password');
      b.onclick = () => { const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? '🙈 Nascondi password' : '👁 Mostra password'; i.focus(); };
      i.after(b);
    });
  }
  let q = 0; new MutationObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(add); }).observe(document.body, { childList: true, subtree: true });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', add); else add();
})();
