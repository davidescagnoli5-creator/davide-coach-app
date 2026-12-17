/* Occhiello mostra/nascondi su ogni campo password (login, registrazione, cambio password). r171 Mirko 17/12. */
(() => {
  if (window.PWEYE) return; window.PWEYE = 1;
  const st = document.createElement('style');
  st.textContent = `.pwW{position:relative;display:block}.pwW>input{padding-right:46px!important;width:100%;box-sizing:border-box}
.pwE{position:absolute;right:4px;top:50%;transform:translateY(-50%);border:0;background:none;cursor:pointer;font-size:19px;line-height:1;padding:8px;min-height:40px;color:inherit;opacity:.75}`;
  document.head.appendChild(st);
  function wire(inp) {
    if (!inp || inp._pw || inp.type !== 'password') return; inp._pw = 1;
    const w = document.createElement('span'); w.className = 'pwW';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pwE';
    b.setAttribute('aria-label', 'Mostra la password'); b.title = 'Mostra/nascondi password'; b.textContent = '👁';
    b.onclick = () => { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.textContent = show ? '🙈' : '👁'; inp.focus(); };
    w.appendChild(b);
  }
  const scan = () => document.querySelectorAll('input[type="password"]').forEach(wire);
  scan(); new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
