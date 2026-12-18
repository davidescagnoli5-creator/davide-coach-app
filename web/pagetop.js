/* r181: niente scritta nera in alto, contenuto diretto, selettori/azioni/filtri/ricerca
   in UNA linea compatta scorrevole all'apice, form creazione collassati (Davide 18/12). */
(() => {
  const st = document.createElement('style');
  st.textContent = `
.ptHide{display:none!important}
main .view>h1,main .view>.sub,main .view>.demo,main .view>div>h1:first-child,
#fbBox>h1,#fbBox>.sub,#cp-notifiche>h1,#cp-notifiche>.sub{display:none!important}
main{padding-top:clamp(8px,2vw,16px)}
@media(max-width:900px){main,body.bnOn main{padding-top:calc(env(safe-area-inset-top,0px) + 56px)}
 body.mobPro main{padding-top:58px}body.mobPro.bnOn main{padding-top:96px}
 .nsBtn,.accM{display:none!important}}
/* una sola linea all'apice: selettori, azioni, filtri, ricerca */
.ptLine{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden;
 scrollbar-width:none;gap:5px!important;align-items:center;margin:0 0 8px!important;padding:2px!important;
 max-width:100%;box-sizing:border-box;-webkit-overflow-scrolling:touch}
.ptLine::-webkit-scrollbar{display:none}
.ptLine>*{flex:none!important;margin:0!important}
.ptLine .caSeg,.ptLine .fbMo,.ptLine .fbK,.ptLine .fbSd,.ptLine .fbSo,.ptLine .fbBar,.ptLine .nseg,
.ptLine .seg,.ptLine .ntFlt,.ptLine .ntUnread,.ptLine .cpRow,.ptLine [role="tablist"]{
 display:flex!important;flex-wrap:nowrap!important;overflow:visible!important;gap:4px!important;
 margin:0!important;padding:2px!important;align-items:center}
.ptLine button,.ptLine .btn,.ptLine .chip{flex:none!important;white-space:nowrap!important;
 min-height:30px!important;padding:5px 10px!important;font-size:13px!important;line-height:1.15!important}
.ptLine select,.ptLine input{min-height:30px!important;padding:4px 8px!important;font-size:13px!important}
.ptLine input[type="search"]{width:150px!important;min-width:120px!important}
.ptLine label{display:flex!important;align-items:center;gap:5px;white-space:nowrap;font-size:13px}
.ptLine small{display:none!important}
main .caSeg,main .fbMo,main .fbK,main .fbSd,main .fbSo,main .nseg,main .seg,main [role="tablist"]{
 flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none}
main .fbHint{display:none!important}
/* titoli dentro card: leggibili, mai neri su sfondo */
main .c h2,main .c h3,main .card h2,main .card h3,main .fbTi,main .xi h2,main .xi h3{
 color:var(--ink)!important}
.layBtn{padding:3px 9px!important;font-size:11px!important;min-height:26px!important;margin:0 0 6px auto!important}
.bnBack{padding:5px 11px!important;font-size:13px!important}
main .view{min-width:0;max-width:100%}
.ptFocus{outline:3px solid var(--blu)!important;outline-offset:2px}
`;
  document.head.appendChild(st);
  const BAR = '.caSeg,.fbMo,.fbK,.fbSd,.fbSo,.fbBar,.nseg,.seg,.ntFlt,.ntUnread,.cpRow,[role="tablist"]';
  const inCard = el => el.closest('.c,.card,form,[role="dialog"],.layO,.fbC,.fbO,.ntList');
  const depth = (el, v) => { let d = 0, n = el; while (n && n !== v) { d++; n = n.parentElement; } return d; };
  const isBar = el => {
    if (!el || el.classList.contains('ptLine') || inCard(el)) return false;
    if (el.matches(BAR)) return true;
    if (!/^(DIV|NAV|SECTION)$/.test(el.tagName)) return false;
    const ctrls = el.querySelectorAll(':scope > button,:scope > select,:scope > input,:scope > a.btn,:scope > a.chip,:scope > label');
    if (ctrls.length < 2 || el.querySelector('.c,.card,ul,table')) return false;
    return (el.textContent || '').trim().length < 260;
  };
  const mergeBars = v => {
    /* raccoglie le barre dell'apice (prima del contenuto vero) e le mette in una linea */
    const bars = [...v.querySelectorAll(BAR + ',div,nav')].filter(el =>
      isBar(el) && depth(el, v) <= 4 && !el.closest('.ptLine') &&
      ![...el.querySelectorAll(BAR)].some(b => b !== el && isBar(b) && b.parentElement !== el));
    const top = [];
    for (const b of bars) {
      if (top.some(t => t.contains(b))) continue;
      /* solo apice: nessuna card/lista di contenuto prima della barra nella vista */
      const content = v.querySelector('.c,.card,.fbL,.ntList,ul,table,.xi');
      if (content && (b.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_PRECEDING)) continue;
      top.push(b);
    }
    if (top.length < 2) { if (top[0]) top[0].classList.add('ptLine'); return; }
    const line = document.createElement('div'); line.className = 'ptLine';
    top[0].before(line);
    top.forEach(b => line.appendChild(b));
  };
  const collapseForms = v => {
    v.querySelectorAll('.c,.card,form,div').forEach(el => {
      if (el.dataset.ptCol || inCard(el.parentElement || el) && el.tagName !== 'FORM') return;
      const h = el.querySelector(':scope > h2,:scope > h3');
      if (!h || !/^(nuov|crea|aggiungi|invita)/i.test(h.textContent.trim())) return;
      if (!el.querySelector('input,select,textarea')) return;
      const content = v.querySelector('.fbL,.ntList,ul,table');
      el.dataset.ptCol = '1';
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip ptNewBtn';
      btn.textContent = '+ ' + h.textContent.trim();
      el.before(btn); el.classList.add('ptHide');
      btn.onclick = () => { el.classList.toggle('ptHide'); btn.textContent =
        (el.classList.contains('ptHide') ? '+ ' : '− ') + h.textContent.trim(); };
      /* il tasto + va nella linea dell'apice se esiste */
      const line = v.querySelector('.ptLine'); if (line) line.prepend(btn);
    });
  };
  const fixActive = v => {
    const hash = (location.hash || '').slice(1);
    const want = { anamnesi: 'questionari', questionari: 'questionari', clienti: 'clienti',
      piani: 'piani', allenamento: 'allenamento', idee: 'idee', notifiche: 'notifiche' }[hash];
    if (!want) return;
    v.querySelectorAll('.ptLine button,.caSeg button,[role="tablist"] button').forEach(b => {
      const t = b.textContent.trim().toLowerCase();
      if (t.startsWith('questionari')) b.classList.toggle('on', want === 'questionari');
      else if (t.startsWith('clienti')) b.classList.toggle('on', want === 'clienti');
    });
  };
  const clean = () => {
    document.querySelectorAll('main .view').forEach(v => {
      v.querySelectorAll('h1,.sub,.demo').forEach(h => {
        if (!inCard(h) && depth(h, v) <= 4) h.classList.add('ptHide');
      });
      mergeBars(v); collapseForms(v); fixActive(v);
    });
  };
  let queued = false;
  const queue = () => { if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; clean(); }); };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', queue);
  clean();
})();
