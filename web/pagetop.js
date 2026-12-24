/* r194: ricarica scheda (route query), residui elenco nascosti in scheda, contrasti cristallo, nome chat intero, Idee Nuova visibile, vista cliente floaters sopra barra. r193: freccette PC sempre visibili in overflow, attiva resta in vista dopo il clic, trascinamento mouse senza selezione, nome cliente libero dai widget flottanti. r192: selettori scheda cliente scorrevole dito/freccette PC o tutti visibili (Davide 18/12). r182: apice una linea vera (Davide 18/12). Radice r181: pagetop raccoglieva solo
   classi note e saltava barre dopo la prima card: Allenamento .tr-tabs, Piani
   .caNew+.pcBar, Clienti <p> azioni+invito+ricerca restavano fuori. Ora raccolta
   per posizione prima del contenuto elenco, Personalizza icona in linea. */
(() => {
  const st = document.createElement('style');
  st.textContent = `
.ptHide{display:none!important}
main .view>h1,main .view>.sub,main .view>.demo,main .view>div>h1:first-child,
#fbBox>h1,#fbBox>.sub,#cp-notifiche>h1,#cp-notifiche>.sub{display:none!important}
main{padding-top:clamp(8px,2vw,16px)}
@media(max-width:900px){main,body.bnOn main{padding-top:calc(env(safe-area-inset-top,0px) + 56px)}
 body.mobPro main{padding-top:58px}body.mobPro.bnOn main{padding-top:58px}
 body.mobPro .nsBtn,body.mobPro .accM{display:none!important} /* r197: solo dove c'è la barra superiore pro (mobtop); il cliente su telefono tiene lente e account con Esci */
 .bnBack{position:static!important;margin:0 0 6px 2px;min-height:32px!important;padding:4px 12px!important;font-size:13px!important;box-shadow:none!important}
 main{padding-bottom:calc(130px + var(--sab,0px))!important}}
.ptLine{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden;
 scrollbar-width:none;gap:5px!important;align-items:center;margin:0 0 8px!important;padding:2px!important;
 max-width:100%;box-sizing:border-box;-webkit-overflow-scrolling:touch;color:var(--ink,inherit)}
.ptLine::-webkit-scrollbar{display:none}
.ptLine>*{flex:none!important;margin:0!important}
.ptLine .caSeg,.ptLine .xseg,.ptLine .clxModes,.ptLine .clxBar,.ptLine .xopt,.ptLine .fbMo,.ptLine .fbK,.ptLine .fbSd,.ptLine .fbSo,.ptLine .fbBar,.ptLine .nseg,
.ptLine .seg,.ptLine .ntFlt,.ptLine .ntUnread,.ptLine .cpRow,.ptLine .tr-tabs,.ptLine .caNew,
.ptLine .pcBar,.ptLine [role="tablist"]{
 display:flex!important;flex-wrap:nowrap!important;overflow:visible!important;gap:4px!important;
 margin:0!important;padding:2px!important;align-items:center;width:auto!important;max-width:none!important}
.ptLine button,.ptLine .btn,.ptLine .chip{flex:none!important;white-space:nowrap!important;
 min-height:30px!important;padding:5px 10px!important;font-size:13px!important;line-height:1.15!important;width:auto!important}
.ptLine select,.ptLine input{min-height:30px!important;padding:4px 8px!important;font-size:13px!important;width:auto!important}
.ptLine input[type="search"],.ptLine .caSrch,.ptLine .pcQ{width:150px!important;min-width:120px!important}
.ptLine label{display:flex!important;align-items:center;gap:5px;white-space:nowrap;font-size:13px;
 color:var(--ink,inherit)!important;font-weight:600}
.ptLine small{display:none!important}.ptLine .caK small{display:block!important}
.ptLine .layBtn{order:-1;position:sticky;left:0;z-index:3;background:var(--bg)!important;padding:3px 8px!important;font-size:14px!important;min-height:30px!important;width:auto!important}
main .caSeg,main .fbMo,main .fbK,main .fbSd,main .fbSo,main .nseg,main .seg,main .tr-tabs,
main [role="tablist"]{flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none}
/* r208: nelle barre a scorrimento le linguette non si stringono più (scritte tagliate, pulsanti altissimi su telefono) */
main :is(.caSeg,.fbMo,.fbK,.fbSd,.fbSo,.nseg,.seg,.tr-tabs,[role="tablist"])>:is(button,a,label,[role="tab"]){flex:0 0 auto!important;white-space:nowrap!important;width:auto!important;max-width:none!important}
main :is(.caSeg,.fbMo,.fbK,.fbSd,.fbSo,.nseg,.seg,.tr-tabs,[role="tablist"])>select{flex:0 0 auto!important;min-width:150px;max-width:70vw}
main .fbHint{display:none!important}
.ptLine{position:relative;padding-right:20px!important;scroll-padding-right:20px}
.ptLine .ptInv summary{list-style:none;white-space:nowrap}.ptLine .ptInv[open]{position:relative}
.ptLine .ptInv .ptInvBody{position:absolute;left:0;top:36px;z-index:30;width:min(86vw,420px);background:var(--bg);border:1.5px solid var(--line);border-radius:14px;padding:12px;box-shadow:0 14px 34px rgba(0,0,0,.22);white-space:normal}
.ptEmpty{display:none!important}
main .c h2,main .c h3,main .card h2,main .card h3,main .fbTi,main .xi h2,main .xi h3{color:var(--ink)!important}
.layBtn{padding:3px 9px!important;font-size:11px!important;min-height:26px!important;margin:0 0 6px auto!important}
.bnBack{padding:5px 11px!important;font-size:13px!important}
main .view{min-width:0;max-width:100%}
.caClientHead,.caClientHead .caH,.caClientHead .caViewAs{display:flex!important;visibility:visible!important;opacity:1!important}.caClientHead h1{display:block!important}.caClientTabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;visibility:visible!important;opacity:1!important}.caClientTabs button{display:inline-flex!important;visibility:visible!important;opacity:1!important;flex:none!important}#caCl .caG>.c{display:block!important;visibility:visible!important;opacity:1!important}
.ptFocus{outline:3px solid var(--blu)!important;outline-offset:2px}
.ptLine{width:100%;padding-right:28px!important;scroll-padding-right:28px}.ptLine>*:last-child{margin-right:18px!important}
main .tr-tabs,main .caSeg,main [role="tablist"]{max-width:100%;padding-right:24px!important;scroll-padding-right:24px;box-sizing:border-box}
.bnBack{position:static!important;z-index:auto!important;max-width:100%}
@media(max-width:900px){main{padding-bottom:calc(176px + var(--sab,0px))!important}
body.ptChatOpen :is(#asFab,.ghBar,#fcBtn),body:has(#mobMenu.on) :is(#asFab,.ghBar,#fcBtn,.bnPill,.bnBack){display:none!important}
#asFab{bottom:calc(var(--sab,0px) + 86px)!important}main{padding-bottom:150px!important}.ghBar:not([style*="left"]):not([style*="inset"]){bottom:calc(var(--tabh,64px) + 54px)!important}}

.ptTabsWrap{display:flex!important;align-items:center;gap:4px;width:100%;max-width:100%;min-width:0;box-sizing:border-box;margin:0 0 10px}
.ptTabsWrap .caClientTabs{flex:1 1 auto!important;min-width:0!important;width:auto!important;max-width:100%!important;margin:0!important;padding:2px 14px 2px 2px!important;scroll-padding-inline:14px;touch-action:pan-x pan-y;overscroll-behavior-x:contain;scroll-behavior:smooth}
.ptTabsWrap .caClientTabs button{touch-action:pan-x pan-y}
.ptTabArrow{display:none;flex:none;width:34px;height:34px;border:1.5px solid var(--line);border-radius:99px;background:var(--bg);color:var(--blu);font-size:22px;line-height:1;cursor:pointer;align-items:center;justify-content:center;padding:0}
.ptTabArrow:disabled{opacity:.28;cursor:default}
@media(min-width:701px){.ptTabsWrap.ptOverflow .ptTabArrow{display:inline-flex!important;visibility:visible!important;opacity:1}}
.ptTabsWrap.ptAll .caClientTabs{flex-wrap:wrap!important;overflow-x:visible!important;overflow-y:visible;padding-right:2px!important}
.ptTabsWrap.ptAll .caClientTabs button{padding:6px 10px!important;font-size:13px!important;min-height:32px!important}
.ptTabsWrap.ptAll .ptTabArrow{display:none!important}
.ptTabsWrap .caClientTabs{cursor:grab;user-select:none;-webkit-user-select:none}.ptTabsWrap .caClientTabs.ptDrag{cursor:grabbing;scroll-behavior:auto!important}.ptTabsWrap .caClientTabs.ptDrag button{pointer-events:none}
@media(min-width:701px){body.nv-b .caClientHead,body.nv-h .caClientHead{padding-right:118px!important;box-sizing:border-box}.caClientHead .caH h1{overflow-wrap:anywhere}}
/* r196 nome cliente leggibile desktop/telefono: testa scheda su fondo pieno, mai scuro su cristallo scuro */
.caClientHead{background:var(--bg)!important;border:1.5px solid var(--line);border-radius:16px;padding:10px 12px!important;box-shadow:0 8px 24px rgba(0,0,0,.14)}
.caClientHead .caH h1,.caClientHead .caH .note{color:var(--ink)!important}
/* r194 contrasti cristallo: primario blu scuro/testo bianco, secondario fondo chiaro/testo blu scuro */
main .btn:not(.ghost),main .btn.ok{background:#0b4fb0!important;color:#fff!important;border-color:#0b4fb0!important}
main .btn.ghost,main .chip{background:var(--bg)!important;color:#0b4fb0!important;border:1.5px solid #0b4fb0!important}
html.dark main .btn.ghost,html.dark main .chip,body.dark main .btn.ghost,body.dark main .chip{color:#8cc0ff!important;border-color:#8cc0ff!important}
main .caClientTabs button.on{background:#0b4fb0!important;color:#fff!important;border-color:#0b4fb0!important}
/* nome chat intero, mai tagliato */
.ch-hd .ch-nm{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere;line-height:1.2}
.ch-top>div{min-width:0}.ch-top b{white-space:normal;overflow-wrap:anywhere}
/* Idee: Nuova richiesta sempre visibile in linea, indietro su riga propria */
.ptLine .fbBar{order:-1}.ptLine button[data-new]{position:sticky;left:38px;z-index:4;background:#0b4fb0!important;color:#fff!important}
main .view>.bnBack{display:inline-flex;margin:0 0 8px 2px}
/* vista cliente: card/avvisi e floaters sopra la barra Messaggi, mai sopra */
html.viewas main{padding-bottom:calc(190px + var(--sab,0px))!important}
html.viewas #toast{bottom:calc(var(--tabh,64px) + 76px)!important;z-index:60!important}
html.viewas #asFab{bottom:calc(var(--sab,0px) + 150px)!important}
html.viewas .ghBar:not([style*="left"]):not([style*="inset"]){bottom:calc(var(--tabh,64px) + 118px)!important}
@media(max-width:900px){#toast{bottom:calc(var(--tabh,64px) + 70px)}}
.ptLine{cursor:grab;user-select:none;-webkit-user-select:none}.ptLine.ptDrag{cursor:grabbing}.ptLine.ptDrag>*{pointer-events:none}
.ptLineWrap{display:flex;align-items:center;gap:4px;width:100%;max-width:100%;min-width:0;box-sizing:border-box}
.ptLineWrap .ptLine{flex:1 1 auto;min-width:0;width:auto;margin:0!important;touch-action:pan-x pan-y;overscroll-behavior-x:contain;scroll-behavior:smooth}
.ptLineWrap .ptTabArrow{display:none}
@media(min-width:701px){.ptLineWrap.ptOverflow .ptTabArrow{display:inline-flex!important}}
.ptScrollHint{height:3px;border-radius:99px;background:var(--line);margin:0 0 8px;overflow:hidden;display:none}
.ptScrollHint i{display:block;height:100%;background:var(--blu);border-radius:99px}
.ptLineWrap.ptOverflow + .ptScrollHint{display:block}
[data-tabbar]{touch-action:pan-x pan-y;overscroll-behavior-x:contain;scrollbar-width:none}
[data-tabbar]::-webkit-scrollbar{display:none}
`;
  document.head.appendChild(st);
  const BAR = '.ptInv,.caSeg,.xseg,.clxModes,.clxBar,.xopt,.fbMo,.fbK,.fbSd,.fbSo,.fbBar,.nseg,.seg,.ntFlt,.ntUnread,.cpRow,.tr-tabs,.caNew,.pcBar,[role="tablist"]';
  const CONTENT = '.caL,.fbL,.ntList,.caT,table,.pcL,.xi';
  const inCard = el => el.closest('.c,.card,form,[role="dialog"],.layO,.fbC,.fbO,.ntList,.caL');
  const depth = (el, v) => { let d = 0, n = el; while (n && n !== v) { d++; n = n.parentElement; } return d; };
  let firstC = null; // r297al: primo contenuto della vista, cercato una volta per passata e non per ogni elemento
  const contentOf = v => { if (firstC && firstC.v === v) return firstC.c;
    return [...v.querySelectorAll(CONTENT)].find(x => !x.closest('.dcSnap') && x.textContent.trim().length > 40); };
  const beforeContent = (v, el) => {
    const c = contentOf(v);
    return !c || (el.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
  };
  const isBar = (v, el) => {
    if (!el || depth(el, v) > 6 || el.classList.contains('ptLine') || el.closest('.ptLine,.dcSnap')) return false; // prima il controllo più economico
    if (el.closest('#meals,.msgs,.tr-list,.mtk,#rmBox,.vsT,.lkNav,.lkM,.tr-ex,.tr-fold,.tr-tiles,.tr-tile,[data-pt-keep],[role="dialog"],.layO,.fbO,.ntList,.caL,form,.caClientHead,.caClientTabs,.ptTabsWrap,.caClientActions,#chL,.ch-flt,.ch-top,#chat,.caK,#caDash [data-sec]')) return false;
    if (el.classList.contains('caK') || el.hasAttribute('data-sec')) return false; // r189: contatori e sezioni Dashboard non sono barre controlli
    if (el.matches('.c,.card') || el.closest('.grid > .c,.grid > .card')) return false; // r223: un riquadro intero (es. Nuova misurazione in Progressi) non è mai una barra: finiva nella riga a scorrimento e lasciava un vuoto
    if (!beforeContent(v, el)) return false;
    if (el.matches(BAR)) return true;
    if (!/^(DIV|NAV|SECTION|P)$/.test(el.tagName)) return false;
    if (el.querySelector('.c,.card,ul,table,.caL')) return false;
    const ctrls = el.querySelectorAll(':scope > button,:scope > select,:scope > input,:scope > a.btn,:scope > a.chip');
    return ctrls.length >= 1 && (el.textContent || '').trim().length < 200 &&
      ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 30);
  };
  const mergeBars = v => {
    let line = [...v.querySelectorAll('.ptLine')].find(x => !x.closest('.dcSnap')); /* r196 snapshot apice visibile, controlli veri separati */
    firstC = null; firstC = { v, c: contentOf(v) };
    const bars = [...v.querySelectorAll(BAR + ',div,nav,p')].filter(el => isBar(v, el) &&
      ![...el.querySelectorAll(BAR)].some(b => b !== el && isBar(v, b)));
    let top = [];
    for (const b of bars) { if (!top.some(t => t.contains(b))) top.push(b); }
    /* r199: si spostano nella riga in alto solo barre sorelle della riga (stesso contenitore).
       Una barra più in profondità ha i suoi eventi sul proprio contenitore (es. filtri Piani, Bozze/Approvati,
       Raggruppa per): spostata fuori smetteva di funzionare e al ridisegno la copia nuova veniva cancellata. */
    const home = (line && line.parentElement) || (top[0] && top[0].parentElement) || null;
    top = top.filter(b => b.parentElement === home);
    const loose = [...v.querySelectorAll('input[type="search"],input.caSrch,input.pcQ,label')].filter(el =>
      !el.closest('.ptLine,[data-pt-keep],[role="dialog"],form,.caL,.ntList') && depth(el, v) <= 6 && beforeContent(v, el) &&
      (el.tagName !== 'LABEL' || el.querySelector('select,input')) && el.parentElement === home); /* r199+r201 */
    firstC = null; // da qui gli elementi si spostano
    const lay = [...v.querySelectorAll('.layBtn')].find(x => !x.closest('.dcSnap'));
    if (!top.length && !loose.length && !lay) return;
    if (!line) {
      line = document.createElement('div'); line.className = 'ptLine';
      const anchor = top[0] || loose[0] || lay;
      if (anchor && anchor.parentElement) anchor.before(line); else v.prepend(line);
    }
    const seenBar = new Set([...line.children].map(x => x.className + '|' + x.textContent.trim()));
    top.forEach(b => { const k = b.className + '|' + b.textContent.trim();
      if (b.parentElement !== line && seenBar.has(k)) { b.remove(); return; } seenBar.add(k);
      b.classList.toggle('ptEmpty',!b.querySelector('button,select,input,a')); if (b.parentElement !== line) line.appendChild(b); });
    loose.forEach(el => { if (!line.contains(el)) line.appendChild(el); });
    if (lay) { lay.classList.remove('ptHide','layH'); lay.removeAttribute('hidden');
      if (lay.textContent.trim() !== '⚙') { lay.textContent = '⚙'; lay.title = 'Personalizza questa pagina'; lay.setAttribute('aria-label', 'Personalizza'); }
      if (lay.parentElement !== line) line.appendChild(lay);
    }
  };
  const collapseInvite = v => {
    v.querySelectorAll('p.note,div.note,p').forEach(el => {
      if (el.dataset.ptInv || el.closest('.caL,[role="dialog"]')) return;
      const t = el.textContent || '';
      if (!/link (con codice|universale)|codice.*collegato/i.test(t) || !el.querySelector('code,button')) return;
      el.dataset.ptInv = '1'; el.classList.add('ptHide');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip ptInvBtn'; btn.textContent = '🔗 Invito';
      btn.onclick = () => el.classList.toggle('ptHide');
      const line = [...v.querySelectorAll('.ptLine')].find(x => !x.closest('.dcSnap'));
      if (line) { line.appendChild(btn); line.after(el); } else el.before(btn);
    });
  };
  const collapseForms = v => {
    v.querySelectorAll('.c,.card,form,div').forEach(el => {
      if (el.dataset.ptCol || (inCard(el.parentElement || el) && el.tagName !== 'FORM')) return;
      const h = el.querySelector(':scope > h2,:scope > h3');
      if (!h || !/^(nuov|crea|aggiungi|invita)/i.test(h.textContent.trim())) return;
      if (!el.querySelector('input,select,textarea')) return;
      el.dataset.ptCol = '1';
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip ptNewBtn';
      btn.textContent = '+ ' + h.textContent.trim();
      el.before(btn); el.classList.add('ptHide');
      btn.onclick = () => { el.classList.toggle('ptHide'); btn.textContent =
        (el.classList.contains('ptHide') ? '+ ' : '− ') + h.textContent.trim(); };
      const line = [...v.querySelectorAll('.ptLine')].find(x => !x.closest('.dcSnap')); if (line) line.prepend(btn);
    });
  };
  const fixActive = v => {
    const want = { anamnesi: 'questionari', questionari: 'questionari', clienti: 'clienti' }[(location.hash || '').slice(1)];
    if (!want) return;
    v.querySelectorAll('.ptLine button,.caSeg button,[role="tablist"] button').forEach(b => { if (b.dataset.tab) return; /* r237: tab interni Questionari/Clienti gestiti dalla pagina, mai sovrascritti */
      const t = b.textContent.trim().toLowerCase();
      if (t.startsWith('questionari')) b.classList.toggle('on', want === 'questionari');
      else if (t.startsWith('clienti')) b.classList.toggle('on', want === 'clienti');
    });
  };
  const dedupe = v => { const seenBtn=new Set(); [...v.querySelectorAll('.ptLine button,.ptLine a.btn')].filter(b=>!b.closest('.dcSnap')).forEach(b=>{const k=b.textContent.trim().replace(/\s+/g,' '); if(/^(Dashboard|\+? ?Nuovo cliente)$/i.test(k)){if(seenBtn.has(k.toLowerCase()))b.remove();else seenBtn.add(k.toLowerCase());}});
    ['.layBtn','.ptNewBtn','.ptInvBtn','button[data-new]'].forEach(sel=>{const seen=new Set();[...v.querySelectorAll(sel)].filter(x=>!x.closest('.dcSnap')).forEach(x=>{const k=x.textContent.trim();if(seen.has(k))x.remove();else seen.add(k);});});};
  const fixDash = v => { // r189: snapshot vecchi con contatori dentro la linea apice o duplicati
    if (v.id !== 'v-dashboard') return;
    const ks = [...v.querySelectorAll('.caK')];
    ks.slice(0, -1).forEach(x => x.remove()); // resta solo l'ultimo disegno, valori freschi
    const k = ks[ks.length - 1], line = k && k.closest('.ptLine');
    if (k && line) line.after(k);
  };
  document.addEventListener('click',e=>{const b=e.target.closest('.ptLine button'); if(b&&/^(Clienti|Questionari)$/.test(b.textContent.trim())&&['#anamnesi','#clienti'].includes(location.hash.split('?')[0])){e.preventDefault();location.hash=b.textContent.trim()==='Clienti'?'#clienti':'#anamnesi';}
    const m=e.target.closest('[data-k="messaggi"],[data-mt="messaggi"]'); if(m&&location.hash==='#messaggi')dispatchEvent(new CustomEvent('dc-chat-list'));},true);

  const tabsMode = () => { try { return JSON.parse(localStorage.getItem('dcLay') || '{}').clientTabsMode === 'all' ? 'all' : 'scroll'; } catch (e) { return 'scroll'; } };
  const enhanceClientTabs = () => {
    document.querySelectorAll('.caClientTabs').forEach(tabs => {
      let wrap = tabs.parentElement && tabs.parentElement.classList.contains('ptTabsWrap') ? tabs.parentElement : null;
      if (!wrap) {
        wrap = document.createElement('div'); wrap.className = 'ptTabsWrap';
        const mk = (dir, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ptTabArrow'; b.textContent = dir < 0 ? '‹' : '›';
          b.setAttribute('aria-label', label); b.onclick = () => tabs.scrollBy({ left: dir * Math.max(180, tabs.clientWidth * .75), behavior: 'smooth' }); return b; };
        tabs.before(wrap); wrap.append(mk(-1, 'Sezioni precedenti'), tabs, mk(1, 'Sezioni successive'));
        tabs.addEventListener('scroll', () => requestAnimationFrame(() => syncTabs(wrap, tabs)), { passive: true });
        // r193: trascinamento col mouse = scorrimento, mai selezione testo né clic accidentale al rilascio
        let drag = null;
        tabs.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return;
          drag = { x: e.clientX, sl: tabs.scrollLeft, moved: false }; });
        tabs.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x;
          if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; tabs.classList.add('ptDrag'); try { tabs.setPointerCapture(e.pointerId); } catch (x) {} }
          if (drag.moved) { e.preventDefault(); tabs.scrollLeft = drag.sl - dx; } });
        const endDrag = () => { if (!drag) return; const moved = drag.moved; drag = null; tabs.classList.remove('ptDrag');
          if (moved) { tabs.dataset.ptSuppress = '1'; setTimeout(() => delete tabs.dataset.ptSuppress, 250); } syncTabs(wrap, tabs); };
        tabs.addEventListener('pointerup', endDrag); tabs.addEventListener('pointercancel', endDrag);
        tabs.addEventListener('click', e => { if (tabs.dataset.ptSuppress) { e.preventDefault(); e.stopPropagation(); } }, true);
      }
      const mode = tabsMode(); wrap.classList.toggle('ptAll', mode === 'all');
      syncTabs(wrap, tabs);
      requestAnimationFrame(() => syncTabs(wrap, tabs)); setTimeout(() => syncTabs(wrap, tabs), 150);
      const on = tabs.querySelector('button.on'), key = on ? (on.dataset.t || on.textContent.trim()) : '';
      if (mode === 'scroll' && on && tabs.dataset.ptActive !== key) { tabs.dataset.ptActive = key; tabs._ptSeenAt = Date.now(); }
      // r193: appena cliccata (anche l'ultima) l'attiva resta in vista nonostante i ridisegni; dopo, lo scorrimento è dell'utente
      if (mode === 'scroll' && on && tabs._ptSeenAt && Date.now() - tabs._ptSeenAt < 900 && !tabs.classList.contains('ptDrag')) {
        const ensure = () => { if (!tabs.isConnected || !on.isConnected) return;
          const max = Math.max(0, tabs.scrollWidth - tabs.clientWidth);
          if (on.offsetLeft < tabs.scrollLeft + 36 || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth - 36)
            tabs.scrollLeft = Math.max(0, Math.min(max, on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2));
          syncTabs(wrap, tabs); };
        ensure(); requestAnimationFrame(ensure); setTimeout(ensure, 160); setTimeout(ensure, 450);
      }
    });
  };
  const syncTabs = (wrap, tabs) => {
    const max = Math.max(0, tabs.scrollWidth - tabs.clientWidth), over = max > 2 && !wrap.classList.contains('ptAll');
    wrap.classList.toggle('ptOverflow', over);
    const a = wrap.querySelectorAll('.ptTabArrow');
    if (a[0]) a[0].disabled = !over || tabs.scrollLeft <= 2;
    if (a[1]) a[1].disabled = !over || tabs.scrollLeft >= max - 2;
  };
  addEventListener('dc-client-tabs-mode', () => { document.querySelectorAll('.caClientTabs').forEach(t => delete t.dataset.ptActive); enhanceClientTabs(); });
  addEventListener('resize', () => document.querySelectorAll('.ptTabsWrap').forEach(w => { const t = w.querySelector('.caClientTabs'); if (t) syncTabs(w, t); }));
  let ptDragWired = false;
  const wireLineDrag = () => { if (ptDragWired) return; ptDragWired = true; let drag = null;
    document.addEventListener('pointerdown', e => { const line = e.target.closest && e.target.closest('.ptLine');
      if (!line || e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('input,select,textarea')) return;
      drag = { line, x: e.clientX, sl: line.scrollLeft, moved: false }; });
    document.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; drag.line.classList.add('ptDrag'); }
      if (drag.moved) { e.preventDefault(); drag.line.scrollLeft = drag.sl - dx; } });
    const end = () => { if (!drag) return; const { line, moved } = drag; drag = null; line.classList.remove('ptDrag');
      if (moved) { line.dataset.ptSuppress = '1'; setTimeout(() => delete line.dataset.ptSuppress, 250); } };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    document.addEventListener('click', e => { const line = e.target.closest && e.target.closest('.ptLine');
      if (line && line.dataset.ptSuppress) { e.preventDefault(); e.stopPropagation(); } }, true); };
  const enhanceLines = () => {
    document.querySelectorAll('.ptLine').forEach(line => {
      if (line.closest('.dcSnap')) return;
      let wrap = line.parentElement && line.parentElement.classList.contains('ptLineWrap') ? line.parentElement : null;
      if (!wrap) {
        wrap = document.createElement('div'); wrap.className = 'ptLineWrap';
        const mk = (dir, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ptTabArrow'; b.textContent = dir < 0 ? '‹' : '›';
          b.setAttribute('aria-label', label); b.onclick = () => line.scrollBy({ left: dir * Math.max(180, line.clientWidth * .75), behavior: 'smooth' }); return b; };
        const hint = document.createElement('div'); hint.className = 'ptScrollHint'; hint.innerHTML = '<i></i>'; hint.setAttribute('aria-hidden', 'true');
        line.before(wrap); wrap.append(mk(-1, 'Schede precedenti'), line, mk(1, 'Schede successive')); wrap.after(hint);
        line.addEventListener('scroll', () => requestAnimationFrame(() => syncLine(wrap, line)), { passive: true });
      }
      syncLine(wrap, line);
    });
  };
  const syncLine = (wrap, line) => {
    const max = Math.max(0, line.scrollWidth - line.clientWidth), over = max > 2;
    wrap.classList.toggle('ptOverflow', over);
    const a = wrap.querySelectorAll(':scope > .ptTabArrow');
    if (a[0]) a[0].disabled = !over || line.scrollLeft <= 2;
    if (a[1]) a[1].disabled = !over || line.scrollLeft >= max - 2;
    const hint = wrap.nextElementSibling && wrap.nextElementSibling.classList.contains('ptScrollHint') ? wrap.nextElementSibling : null;
    if (hint && hint.firstElementChild) { const w = line.scrollWidth ? Math.max(12, line.clientWidth / line.scrollWidth * 100) : 100;
      hint.firstElementChild.style.width = w + '%'; hint.firstElementChild.style.marginLeft = (max ? line.scrollLeft / max * (100 - w) : 0) + '%'; }
  };
  /* r297al (Davide 24/12, Allenamento bloccato su telefono): a ogni modifica si ripassavano tutte le sezioni, anche nascoste e
     non toccate. Ora solo quelle cambiate dall'ultima passata più quella aperta. */
  const dirty = new Set(); let all = true;
  const clean = () => {
    const VS = [...document.querySelectorAll('main .view')].filter(v => all || dirty.has(v) || v.classList.contains('on')); all = false; dirty.clear();
    wireLineDrag();
    enhanceClientTabs();
    // r194: in scheda cliente i controlli dell'elenco (ricerca, Nuovo, filtri, Esci residui) non restano sopra la scheda
    VS.forEach(v => {
      const inCard = !!v.querySelector('.caClientHead');
      v.querySelectorAll('.ptLine > *').forEach(el => {
        if (el.classList.contains('layBtn')) return;
        if (inCard) { el.dataset.ptResid = '1'; el.classList.add('ptHide'); }
        else if (el.dataset.ptResid) { delete el.dataset.ptResid; el.classList.remove('ptHide'); }
      });
      // duplicati snapshot: una sola ricerca e un solo Esci per vista
      const seenId = new Set();
      v.querySelectorAll('input[id],select[id]').forEach(el => { if (seenId.has(el.id)) el.remove(); else seenId.add(el.id); });
      const esci = [...v.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Esci');
      esci.slice(1).forEach(b => b.remove());
    });
    document.body.classList.toggle('ptChatOpen',location.hash==='#messaggi'&&!!document.querySelector('#chBk,#gBk'));
    document.querySelectorAll('main .view.on p,main .view.on small,main .view.on span').forEach(el=>{if(el.children.length)return;const t=el.textContent;const n=t.replace(/\b1 nuove\b/g,'1 nuova').replace(/\b1 questionari\b/g,'1 questionario');if(n!==t)el.textContent=n;});
    /* pillola indietro in flusso nella vista attiva: mai sovrapposta (overlay escluso) */
    const bb = document.querySelector('.bnBack'), av = document.querySelector('main .view.on');
    if (bb && av && bb.classList.contains('on') && !document.body.classList.contains('bnOv') && bb.parentElement !== av) av.prepend(bb);
    if (bb && document.body.classList.contains('bnOv') && bb.parentElement !== document.body) document.body.appendChild(bb);
    VS.forEach(v => {
      v.querySelectorAll('h1,.sub,.demo').forEach(h => {
        if (!inCard(h) && !h.closest('.caClientHead') && depth(h, v) <= 5) h.classList.add('ptHide');
      });
      dedupe(v); fixDash(v); mergeBars(v); collapseInvite(v); collapseForms(v); fixActive(v); dedupe(v); fixDash(v);
      if (v.id === 'v-clienti') { const list = v.querySelector('.caL,.clxBar + .c,table');
        ['ciBox','faBox'].forEach(id => { const bx = v.querySelector('#' + id); if (!bx) return;
          if (id === 'ciBox' && !bx.dataset.ptOpen) bx.classList.add('ptHide');
          if (list && bx.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) list.after(bx); }); }
    });
    enhanceLines();
  };
  let queued = false;
  const queue = () => { if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; clean(); }); };
  new MutationObserver(ms => { for (const m of ms) { const v = m.target.closest && m.target.closest('main .view'); if (v) dirty.add(v); else if (m.target.tagName === 'MAIN') all = true; } queue(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', queue);
  clean();
})();
