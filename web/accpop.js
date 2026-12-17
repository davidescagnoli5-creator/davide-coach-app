/* r165: fondo barra laterale desktop ridotto al solo nome (Davide, 17/12): Aspetto, La tua AI, Esci e
   le altre iconcine non si vedono di default e si aprono in finestrella cliccando il nome.
   La finestrella è quella account esistente (account.js, pulsante .accM): contiene già Aspetto,
   La tua AI, notifiche, Esci (iniettati dai loro moduli), quindi nessuna funzione viene persa.
   Corregge anche le sovrapposizioni note: pillola indietro sopra il logo (desktop: parte dopo la
   barra; telefono: sotto la barra superiore e sotto il menu), Ctrl K sopra il testo di
   «Cerca sezione», intestazione gruppo tagliata dal blocco profilo (barra scorrevole, profilo
   fissato in fondo). Nessuna modifica a badge, mobtop, sidetop. */
(() => {
  const st = document.createElement('style'); st.id = 'accPopStyle';
  st.textContent = `
@media(min-width:901px){
  nav.side{overflow-y:auto;overflow-x:hidden;scrollbar-width:thin}
  nav.side .acc{flex:none;position:sticky;bottom:-22px;background:var(--blk);cursor:pointer;border-radius:12px}
  nav.side .acc:hover{background:color-mix(in srgb,var(--blk) 90%,white)}
  nav.side .acc button,nav.side .acc a.lk{display:none!important}
  nav.side .acc::after{content:'⌃';flex:none;font-size:15px;opacity:.75;padding:0 2px}
  body:not(.nv-b):not(.nv-h) .bnBack{left:252px}
  .nsSide input{padding-right:74px}
}
@media(max-width:900px){
  body.mobPro .bnBack{top:calc(env(safe-area-inset-top,0px) + 66px);z-index:1100}
}`;
  document.head.appendChild(st);
  // clic sul nome (o avatar/ruolo) in fondo alla barra: apre la finestrella account esistente
  document.addEventListener('click', e => {
    if (innerWidth <= 900) return;
    const acc = e.target.closest && e.target.closest('nav.side .acc');
    if (!acc || e.target.closest('button,a')) return;
    const m = document.querySelector('.accM');
    if (m) m.click();
  });
  // accessibilità: il blocco nome è raggiungibile e azionabile da tastiera
  const tag = () => document.querySelectorAll('nav.side .acc:not([data-accpop])').forEach(a => {
    a.dataset.accpop = '1'; a.tabIndex = 0; a.setAttribute('role', 'button');
    a.setAttribute('aria-label', 'Account: apri Aspetto, La tua AI, Esci');
    a.title = 'Account: Aspetto, La tua AI, Esci';
    a.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const m = document.querySelector('.accM'); if (m) m.click(); } });
  });
  tag(); new MutationObserver(tag).observe(document.body, { childList: true, subtree: true });
})();
