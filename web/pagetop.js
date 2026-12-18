/* r179: niente titolo/descrizione nera in alto in nessuna pagina (Davide 18/12).
   Apertura diretta sul contenuto; gruppi selezionabili in una linea compatta all'apice. */
(() => {
  const st = document.createElement('style');
  st.textContent = `
.ptHide{display:none!important}
main .view>h1,main .view>.sub,main .view>.demo,
main .view>div>h1:first-child,main .view>div>.sub:nth-child(2),
#fbBox>h1,#fbBox>.sub,#cp-notifiche>h1,#cp-notifiche>.sub{display:none!important}
main{padding-top:clamp(10px,2vw,18px)}
@media(max-width:900px){main,body.bnOn main{padding-top:calc(env(safe-area-inset-top,0px) + 58px)}
 body.mobPro main{padding-top:60px}body.mobPro.bnOn main{padding-top:100px}
 .nsBtn,.accM{display:none!important}}
/* gruppi selezionabili: una sola linea compatta, scorrevole se serve */
main .caSeg,main .fbMo,main .fbK,main .fbSd,main .fbSo,main .nseg,main .seg,
main [role="tablist"]{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;
 overflow-y:hidden;scrollbar-width:none;gap:4px!important;margin:0 0 8px!important;padding:3px!important;
 max-width:100%;box-sizing:border-box;-webkit-overflow-scrolling:touch}
main .caSeg::-webkit-scrollbar,main .fbMo::-webkit-scrollbar,main .fbK::-webkit-scrollbar,
main .fbSd::-webkit-scrollbar,main [role="tablist"]::-webkit-scrollbar{display:none}
main .caSeg button,main .fbMo button,main .fbK button,main .fbSd button,main .fbSo button,
main .nseg button,main .seg button,main [role="tablist"] button{flex:none!important;white-space:nowrap!important;
 min-height:30px!important;padding:5px 10px!important;font-size:13px!important;line-height:1.15!important}
/* barre azioni/filtri/ricerca compatte in linea */
main .fbBar,main .cpRow{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;
 scrollbar-width:none;gap:6px!important;margin:0 0 8px!important;align-items:center;max-width:100%}
main .fbBar::-webkit-scrollbar,main .cpRow::-webkit-scrollbar{display:none}
main .fbBar>*{flex:none}main .fbBar input[type="search"]{flex:1 1 140px!important;min-width:130px!important}
main .fbBar .btn,main .fbBar .chip,main .cpRow .btn,main .cpRow .chip{min-height:32px!important;
 padding:6px 11px!important;font-size:13px!important;white-space:nowrap}
main .fbBar select,main .fbBar input,main .cpRow select,main .cpRow input{min-height:32px!important;
 padding:5px 9px!important;font-size:13px!important}
main .fbHint{display:none!important}
/* Personalizza piccolo, mai sopra il contenuto */
.layBtn{padding:3px 9px!important;font-size:11px!important;min-height:26px!important;margin:0 0 6px auto!important}
.bnBack{padding:5px 11px!important;font-size:13px!important}
main .view{min-width:0;max-width:100%}
`;
  document.head.appendChild(st);
  const clean = () => {
    document.querySelectorAll('main .view').forEach(v => {
      const h = [...v.querySelectorAll('h1')].find(x =>
        !x.closest('.c,.card,form,[role="dialog"],.layO') &&
        (() => { let d = 0, n = x; while (n && n !== v) { d++; n = n.parentElement; } return d <= 3; })());
      if (h) { h.classList.add('ptHide');
        const s = h.nextElementSibling;
        if (s && s.classList.contains('sub')) s.classList.add('ptHide'); }
    });
  };
  let queued = false;
  const queue = () => { if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; clean(); }); };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', queue);
  clean();
})();
