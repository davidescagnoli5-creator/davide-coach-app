/* Ricerca ovunque: ogni elenco, scelta o selezione con abbastanza voci riceve una casella "Cerca", senza toccare le singole sezioni.
   - Finestre (modali, fogli): una sola casella in cima che filtra tutte le voci della finestra (es. Gruppi + Clienti in "Assegna").
   - Pagine: una casella sopra ogni elenco lungo (righe, schede, chip, tabelle).
   Salta gli elenchi che hanno già una loro ricerca, le barre di navigazione, i calendari, gli editor con campi da compilare
   e tutto ciò che sta dentro [data-nosearch]. Usa SMART (search.js): parole in qualsiasi ordine, accenti, piccoli errori.
   window.FINDALL = { scan, audit } */
(function () {
  const MIN_DLG = 5, MIN_PAGE = 7; // voci minime: finestra / pagina
  const css = document.createElement('style');
  css.textContent = `.fdBox{display:flex;align-items:center;gap:8px;margin:6px 0 10px;position:relative;grid-column:1/-1;flex-basis:100%}
.fdBox.in{position:sticky;top:0;z-index:2;background:var(--bg);margin:0;padding:8px}.fdN.in{padding:0 8px}
.fdBox input.fdQ{flex:1;min-width:0;min-height:44px;border-radius:14px;padding:10px 38px 10px 40px;border:1.5px solid var(--line);background:var(--bg) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' fill='none' stroke='%238a94a6' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='8' cy='8' r='6'/%3E%3Cpath d='m12.5 12.5 4 4'/%3E%3C/svg%3E") no-repeat 13px center;font:inherit;color:var(--ink);width:100%}
.fdBox input.fdQ::-webkit-search-cancel-button{display:none}
.fdBox input.fdQ:focus{outline:none;border-color:var(--blu)}
.fdBox .fdX{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:none;color:var(--mut);font-size:20px;width:34px;height:34px;border-radius:50%;cursor:pointer;display:none}
.fdBox.on .fdX{display:block}
.fdN{display:block;color:var(--mut);font-size:13px;margin:-4px 2px 10px}
.fdH{display:none!important}`;
  document.head.appendChild(css);

  const SKIP = '.accS,[role=alertdialog],nav,header,footer,svg,select,datalist,[role=tablist],[role=menubar],[data-nosearch],.fdBox,.lkSl,.lkM,.caSeg,.ch-seg,.ch-role,.lkNav,.tabs,.bn,#bnav,.navb,.cal,.calG,.hyp,.lkStrip,.tr-tabs,.trTabs,.pl-tabs,.lkTabs,.cpTabs,.caTabs,.xseg,.nseg,.cg-seg,.seg'; // barre di schede: non sono elenchi da cercare (cercare «Mirko» filtrava i nomi delle schede di Allenamento)
  const SRCH = /cerca|trova|filtra|search|ricerca/i;
  const FIELD = 'input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not(.fdQ),textarea,select,[contenteditable=""],[contenteditable=true]';
  const txt = el => (el.textContent || '').replace(/\s+/g, ' ').trim();
  const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const STATE = new Set(['on', 'active', 'sel', 'selected', 'ok', 'done', 'open', 'cur', 'new', 'off', 'hide', 'fdH', 'is-on', 'checked', 'unread', 'nw', 'x']);
  const sig = el => el.tagName + '.' + ([...el.classList].find(c => !STATE.has(c)) || ''); // le classi di stato (selezionato, letto…) non cambiano il tipo di voce
  const isSearchInput = i => i && i.tagName === 'INPUT' && !i.classList.contains('fdQ') && (i.type === 'search' || SRCH.test(i.placeholder || '') || SRCH.test(i.getAttribute('aria-label') || ''));

  // finestra (modale / foglio) che contiene l'elemento, se c'è: il riquadro dentro un contenitore a posizione fissa
  function dialogOf(el) {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const par = p.parentElement; if (!par || par === document.body) { if (p.getAttribute && p.getAttribute('role') === 'dialog') return p; continue; }
      if (p.getAttribute('role') === 'dialog') return p;
      if (par.parentElement === document.body && getComputedStyle(par).position === 'fixed' && !par.matches('#root,#app,main')) return p;
    }
    return null;
  }

  // elenco: un contenitore con molte voci "sorelle" dello stesso tipo, con testo vero
  function items(g) {
    const kids = [...g.children].filter(k => !k.classList.contains('fdBox') && !k.classList.contains('fdN') && k.tagName !== 'TEMPLATE' && k.tagName !== 'SCRIPT' && k.tagName !== 'STYLE');
    if (kids.length < MIN_DLG) return null;
    const cnt = {}; kids.forEach(k => { const s = sig(k); cnt[s] = (cnt[s] || 0) + 1; });
    const [top, n] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (n < MIN_DLG || n / kids.length < 0.6) return null;
    const L = kids.filter(k => sig(k) === top && !k.querySelector('th'));
    if (L.length < MIN_DLG) return null;
    const T = L.map(txt); const avg = T.reduce((a, t) => a + t.length, 0) / T.length;
    if (avg < 3) return null;
    if (T.filter(t => /^[\d\s.,:/%+-]*$/.test(t)).length > L.length / 3) return null; // giorni del calendario, numeri, orari
    if (new Set(T).size < L.length * 0.5) return null; // voci tutte uguali (es. icone, separatori)
    if (T.filter(t => /^(lun|mar|mer|gio|ven|sab|dom)(edì|tedì|coledì|vedì|erdì|ato|enica)?\.?(\s*\d{1,2})?(\s|$|\d)/i.test(t)).length > L.length / 2) return null; // giorni della settimana
    if (L.filter(k => k.tagName === 'A' && /^#[a-z]/.test(k.getAttribute('href') || '')).length > L.length / 2) return null; // scorciatoie del menu
    if (L.filter(k => k.querySelector(FIELD) || k.matches(FIELD)).length > L.length / 3) return null; // editor con campi da compilare
    return L;
  }

  function existingSearch(g, dlg) {
    if (dlg) return [...dlg.querySelectorAll('input')].some(i => isSearchInput(i) && visible(i));
    let p = g;
    for (let up = 0; up < 4 && p && p !== document.body; up++, p = p.parentElement) {
      for (const i of p.querySelectorAll('input')) if (isSearchInput(i) && visible(i) && !g.contains(i) && (i.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING)) return true;
    }
    return false;
  }

  const recent = new Map(); // chiave → { q, t } per ritrovare la ricerca quando la sezione si ridisegna
  const keyOf = (scope, g) => (location.hash || '') + '|' + (scope ? txt(scope.querySelector('h1,h2,h3,b') || scope).slice(0, 60) : '') + '|' + (g ? sig(g) + '>' + sig(g.firstElementChild || g) : '');
  const heading = el => { const p = el.previousElementSibling; return p && /^(H2|H3|H4|H5|B|STRONG|SMALL|P|LABEL)$/.test(p.tagName) && !p.querySelector('input,button') && txt(p).length < 40 ? p : null; };
  const BOX = new Set();
  const byScope = new WeakMap(), byGroup = new WeakMap(); // dedupe per identità: la casella può stare FUORI dall'elemento scope/elenco (inserita nel genitore), cercarla dentro non basta
  function prevHeading(el) { // titolo più vicino sopra l'elenco (es. "Clienti", "Messaggi"), per il testo della casella
    for (let p = el, up = 0; p && up < 5 && p !== document.body; p = p.parentElement, up++) {
      for (let s = p.previousElementSibling; s; s = s.previousElementSibling) {
        const H = s.matches('h1,h2,h3,h4') ? [s] : [...s.querySelectorAll('h1,h2,h3,h4')]; const t = H.length && txt(H[H.length - 1]);
        if (t) return t.length < 28 && !/[,!?]/.test(t) ? t.replace(/[:\s]+$/, '') : '';
      }
    }
    return '';
  }

  function makeBox(where, before, scope, groups) {
    const labs = groups.map(g => heading(g)).filter(Boolean).map(h => txt(h).toLowerCase().replace(/[:\s]+$/, ''));
    const h = !scope && !labs.length && prevHeading(before);
    const ph = labs.length && labs.every(l => l.length < 22) ? 'Cerca tra ' + [...new Set(labs)].join(' e ') : h ? 'Cerca in ' + h.toLowerCase() : 'Cerca…';
    const b = document.createElement('div'); b.className = 'fdBox';
    b.innerHTML = `<input type="search" class="fdQ" placeholder="${ph.replace(/"/g, '&quot;')}" autocomplete="off" enterkeyhint="search" aria-label="${ph.replace(/"/g, '&quot;')}"><button type="button" class="fdX" aria-label="Cancella ricerca">×</button>`;
    const n = document.createElement('div'); n.className = 'fdN fdH';
    where.insertBefore(b, before); where.insertBefore(n, before);
    { const cs = getComputedStyle(where); if (cs.display.includes('flex') && cs.flexDirection.startsWith('column')) { b.style.flex = 'none'; n.style.flex = 'none'; } } // in una colonna flex «flex-basis:100%» prendeva tutta l'altezza (chat in finestra con spazio bianco)
    const st = { box: b, note: n, scope, groups, key: keyOf(scope, scope ? null : groups[0]), q: '' };
    b._fd = st; BOX.add(st);
    if (scope) byScope.set(scope, st); else groups.forEach(g => byGroup.set(g, st));
    const inp = b.querySelector('input');
    const rc = recent.get(st.key); if (rc && Date.now() - rc.t < 4000 && rc.q) { inp.value = rc.q; st.q = rc.q; }
    let fdT = 0, fdR = 0; // r305cs: digitazione mai bloccata — filtro in debounce+frame, input/focus/caret intatti
    const queue = () => { clearTimeout(fdT); cancelAnimationFrame(fdR); fdT = setTimeout(() => { fdR = requestAnimationFrame(() => apply(st)); }, 90); };
    st.queue = queue;
    inp.addEventListener('input', e => { st.q = inp.value; if (!e.isComposing) queue(); });
    inp.addEventListener('compositionend', () => { st.q = inp.value; queue(); });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape' && inp.value) { e.stopPropagation(); inp.value = ''; st.q = ''; apply(st); } if (e.key === 'Enter') e.preventDefault(); });
    b.querySelector('.fdX').onclick = () => { inp.value = ''; st.q = ''; apply(st); inp.focus(); }; // cancella: subito, è un tocco non digitazione
    b.addEventListener('click', e => e.stopPropagation()); // non chiude il foglio e non attiva gli handler della sezione
    if (st.q) apply(st);
    return st;
  }

  const P = new WeakMap();
  // r305cs: testo voce calcolato una volta per elemento (le righe cliente non cambiano mentre si scrive);
  // elementi nuovi da un ridisegno hanno cache nuova da soli.
  const hay = el => { let c = P.get(el); if (!c) { const t = txt(el) + ' ' + (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.dataset.s || ''); c = { t, low: t.toLowerCase(), p: window.SMART ? SMART.prep(t) : null }; P.set(el, c); } return c; };
  const IC = new WeakMap(); // voci per elenco, ricalcolate solo se cambia il numero di figli o primo/ultimo
  const itemsOf = g => { const c = IC.get(g); if (c && c.n === g.childElementCount && c.f === g.firstElementChild && c.l === g.lastElementChild) return c.L; const L = items(g) || [...g.children].filter(k => !k.classList.contains('fdBox') && !k.classList.contains('fdN')); IC.set(g, { n: g.childElementCount, f: g.firstElementChild, l: g.lastElementChild, L }); return L; };
  function apply(st) {
    const q = st.q.trim(); st.box.classList.toggle('on', !!q);
    recent.set(st.key, { q: st.q, t: Date.now() });
    const Q = q && window.SMART ? SMART.qWords(q) : null; let shown = 0, tot = 0;
    if (st.scope) st.scope.querySelectorAll('.fdH').forEach(e => { if (e !== st.note) e.classList.remove('fdH'); });
    const groups = (st.scope ? st.groups : st.groups).filter(g => g.isConnected); // r305cs: niente scansione intera pagina a ogni lettera; gli elenchi li aggiorna scan()
    groups.forEach(g => {
      const L = itemsOf(g);
      let vis = 0;
      const ql = q.toLowerCase(); L.forEach(it => { const h = hay(it); const ok = !q || (Q ? SMART.score(Q, h.p) > 0 : h.low.includes(ql)); if (it.classList.contains('fdH') === ok) it.classList.toggle('fdH', !ok); if (ok) vis++; });
      shown += vis; tot += L.length;
      if (st.scope) { const hd = heading(g); const off = !!q && !vis; g.classList.toggle('fdH', off); if (hd) hd.classList.toggle('fdH', off); }
    });
    st.note.classList.toggle('fdH', !q);
    const nt = q ? (shown ? `${shown} su ${tot}` : `Nessun risultato per «${q}»`) : ''; if (st.note.textContent !== nt) st.note.textContent = nt; // r297al: solo se cambia, altrimenti l'osservatore si richiama da solo
  }

  // tutti gli elenchi dentro una radice (pagina o finestra), solo i più esterni
  function groupsIn(root) {
    const out = [];
    root.querySelectorAll('div,ul,ol,tbody,section,form,fieldset,article,aside').forEach(g => {
      if (g.childElementCount < MIN_DLG || g.closest(SKIP) || !visible(g)) return;
      if (out.some(o => o.contains(g))) return;
      if (!items(g)) return;
      const cs = getComputedStyle(g); if (/auto|scroll/.test(cs.overflowX) && (cs.flexWrap === 'nowrap' || cs.whiteSpace === 'nowrap' || cs.gridAutoFlow === 'column') && g.scrollHeight < 90) return; // barra di schede/filtri che scorre di lato
      out.push(g);
    });
    return out;
  }

  // punto di inserimento nel flusso: sale finché il genitore è un contenitore a blocco/griglia/colonna,
  // così la casella sta sopra l'elenco a piena larghezza e non diventa un elemento flex che restringe il contenuto
  function flowAnchor(anchor, scope) {
    let a = anchor;
    for (let up = 0; up < 6 && a.parentElement && a.parentElement !== document.body; up++) {
      const cs = getComputedStyle(a.parentElement);
      if (cs.display === 'flex' && cs.flexDirection === 'row' && cs.flexWrap === 'nowrap') { if (scope && a.parentElement === scope) return null; a = a.parentElement; continue; }
      return a;
    }
    return a.parentElement ? a : null;
  }
  // editor con campi da compilare (piani, ricette, schede): niente casella iniettata, la ricerca è già dell'editor
  const isEditor = dlg => [...dlg.querySelectorAll(FIELD)].filter(i => !isSearchInput(i) && visible(i)).length >= 3;

  let busy = false;
  function scan() {
    busy = true;
    try {
      for (const st of [...BOX]) {
        const alive = st.scope ? st.scope.isConnected : st.groups.some(g => g.isConnected);
        if (!st.box.isConnected || !alive) { st.box.remove(); st.note.remove(); BOX.delete(st); } // niente caselle orfane quando la sezione si ridisegna
        else { if (st.scope) st.groups = groupsIn(st.scope); apply(st); }
      }
      const all = groupsIn(document.body);
      const hasDlg = all.some(g => dialogOf(g) && !g.closest('.fcW')); // le chat flottanti non sono un velo: le ricerche della pagina restano // con una finestra aperta: niente barre di pagina dietro il velo
      for (const st of BOX) st.box.style.display = hasDlg && !dialogOf(st.box) ? 'none' : '';
      const seenDlg = new Set();
      for (const g of all) {
        const dlg = dialogOf(g);
        if (dlg) {
          if (seenDlg.has(dlg)) continue; seenDlg.add(dlg);
          const ex = byScope.get(dlg); if (ex && ex.box.isConnected) continue; // una sola casella per finestra, anche se inserita fuori da dlg
          if (dlg.querySelector(':scope .fdBox') || existingSearch(g, dlg) || isEditor(dlg)) continue;
          const gs = all.filter(x => dialogOf(x) === dlg);
          const n = gs.reduce((a, x) => a + items(x).length, 0); if (n < MIN_DLG) continue;
          const first = gs[0], hd = heading(first), anchor0 = hd || (first.tagName === 'TBODY' ? first.closest('table') : first);
          const anchor = flowAnchor(anchor0, dlg); if (!anchor) continue;
          makeBox(anchor.parentElement, anchor, dlg, gs);
        } else {
          if (hasDlg) continue;
          const exg = byGroup.get(g); if (exg && exg.box.isConnected) continue; // già servito: niente doppioni a ogni scan
          if (items(g).length < MIN_PAGE) continue;
          const anchor0 = g.tagName === 'TBODY' ? g.closest('table') : g;
          const prev = anchor0.previousElementSibling; if (prev && prev.classList.contains('fdN') && prev.previousElementSibling && prev.previousElementSibling._fd) continue;
          if (g.firstElementChild && g.firstElementChild.classList.contains('fdBox')) continue;
          if (existingSearch(anchor0, null)) continue;
          const oy = getComputedStyle(g).overflowY; // elenco che scorre da solo (es. conversazioni): la ricerca sta dentro, in alto
          if (g === anchor0 && /auto|scroll/.test(oy) && g.scrollHeight > g.clientHeight + 4) { const st = makeBox(g, g.firstChild, null, [g]); st.box.classList.add('in'); st.note.classList.add('in'); }
          else { const anchor = flowAnchor(anchor0, null); if (anchor) makeBox(anchor.parentElement, anchor, null, [g]); }
        }
      }
    } finally { setTimeout(() => { busy = false; }, 0); }
  }

  let tm = 0;
  // r305cs: mentre si scrive in una casella Cerca niente scan completo (era il microblocco dopo la prima lettera):
  // lo scan aspetta una pausa nella digitazione.
  const later = () => { if (busy) return; clearTimeout(tm); const typing = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('fdQ'); tm = setTimeout(scan, typing ? 800 : 180); };
  new MutationObserver(R => { if (busy) return; if (R.some(r => r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && !(n.classList && (n.classList.contains('fdBox') || n.classList.contains('fdN')))))) later(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('hashchange', later); addEventListener('resize', later);
  if (document.readyState !== 'loading') later(); else addEventListener('DOMContentLoaded', later);

  // per i controlli: elenco di ciò che c'è a video e se ha la ricerca
  function audit() {
    return groupsIn(document.body).filter(g => items(g).length >= (dialogOf(g) ? MIN_DLG : MIN_PAGE)).map(g => {
      const dlg = dialogOf(g); const L = items(g);
      const has = dlg ? !!(byScope.get(dlg) && byScope.get(dlg).box.isConnected) || !!dlg.querySelector('.fdBox') || existingSearch(g, dlg) : !!(byGroup.get(g) && byGroup.get(g).box.isConnected) || existingSearch(g.tagName === 'TBODY' ? g.closest('table') : g, null) || !!(((g.tagName === 'TBODY' ? g.closest('table') : g).previousElementSibling || {}).classList || { contains: () => false }).contains('fdN');
      return { dlg: !!dlg, n: L.length, sig: sig(g) + ' > ' + sig(L[0]), first: txt(L[0]).slice(0, 40), search: has };
    });
  }
  window.FINDALL = { scan, audit };
})();

/* r305cs: eliminazione commento note esercizio con dialogo in-app.
   Il confirm() nativo può essere soppresso (iframe/PWA): il tasto Elimina sembrava morto.
   Qui intercettiamo il clic prima del gestore di train.js, mostriamo Annulla/Conferma,
   e solo alla conferma rilanciamo il clic con confirm temporaneamente vero:
   delete mirata id+sender, verifica righe e badge restano quelli di train.js. */
(function(){
  let bypass=false;
  document.addEventListener('click',e=>{
    const b=e.target&&e.target.closest?e.target.closest('[data-ndel]'):null;
    if(!b||b.disabled||bypass)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    if(document.getElementById('dcNdel'))return;
    const o=document.createElement('div');o.id='dcNdel';o.className='dyO';
    o.style.cssText='position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:140;display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML='<div role="alertdialog" aria-modal="true" aria-label="Eliminare questo tuo commento?" style="background:var(--bg,#fff);color:var(--ink,#111);border-radius:18px;width:100%;max-width:420px;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.35)"><h2 style="margin:0 0 8px;font-size:19px">Eliminare questo tuo commento?</h2><p style="margin:0 0 16px;line-height:1.5">Sparisce anche per l\u2019altra persona e non si può annullare.</p><div style="display:flex;gap:10px"><button type="button" class="chip" id="dcNdelNo" style="flex:1;min-height:46px">Annulla</button><button type="button" class="btn" id="dcNdelYes" style="flex:1;min-height:46px;background:var(--tx-err,#c62828);color:#fff">Conferma</button></div></div>';
    document.body.appendChild(o);
    const close=()=>o.remove();
    o.querySelector('#dcNdelNo').onclick=close;
    o.addEventListener('click',ev=>{if(ev.target===o)close()});
    o.querySelector('#dcNdelYes').onclick=()=>{close();const old=window.confirm;window.confirm=()=>true;bypass=true;try{b.click()}finally{bypass=false;setTimeout(()=>{window.confirm=old},0)}};
  },true);
})();

/* r320fx: il marcatore [correzione archiviata] è un segnale di sistema, non un
   messaggio: resta nel database (tiene archiviata la correzione fissata, badge
   già lo esclude) ma non compare nel thread note esercizio. */
(function(){
  const hide=()=>{document.querySelectorAll('#trTh .tr-msg').forEach(m=>{
    if(m.style.display!=='none'&&/^\[correzione archiviata\]/i.test((m.textContent||'').trim())) m.style.display='none';});};
  let t=0; new MutationObserver(()=>{clearTimeout(t);t=setTimeout(hide,30);})
    .observe(document.documentElement,{childList:true,subtree:true});
  hide();
})();
