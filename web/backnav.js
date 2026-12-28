/* Navigazione indietro a ogni livello («matriosca», Davide 2026-12-11): ogni volta che si
   entra più all'interno (sezione → scheda cliente → editor, lista → dettaglio, overlay su
   overlay) c'è sempre il tasto per tornare alla sezione precedente reale, con stack di
   navigazione, tasto/gesto indietro Android e browser integrati, e stato preservato
   (scroll, filtri e campi della vista, settimana/pasto aperti via provider registrati).
   È distinta dall'Annulla/Ripeti delle modifiche (globalhist.js/planhist.js):
   qui si torna indietro di SEZIONE, lì si annulla una MODIFICA.
   Meccanica: le sezioni sono rotte hash (#...): lo stack segue gli hashchange e ripristina
   scroll/stato al ritorno. Gli overlay (editor, dettagli: .plO/.tr-ov/.xo e affini) entrano
   nello stack con una voce di history dedicata: il tasto indietro Android/browser chiude
   l'overlay superiore (con la sua eventuale conferma «modifiche non salvate») invece di
   uscire dall'app. La freccia «‹ Indietro» in alto a sinistra mostra dove si torna. */
(() => {
  const NAMES = { oggi: 'Oggi', dashboard: 'Dashboard', clienti: 'Clienti', piani: 'Piani', allenamento: 'Allenamento', nutrizione: 'Nutrizione', integrazione: 'Integrazione', mappa: 'Mappa strategica', messaggi: 'Messaggi', bacheca: 'Bacheca', community: 'Community', anamnesi: 'Questionari', questionari: 'Questionari', progressi: 'Progressi', coach: 'Assistente del coach', checkin: 'Check-in', dispositivi: 'Dispositivi', profilo: 'Profilo', abbonamento: 'Abbonamento', idee: 'Idee e segnalazioni', agenda: 'Calendario', viaggi: 'Viaggi', guidate: 'Attività guidate', automazioni: 'Automazioni' };
  const ALIAS = { questionari: 'anamnesi', questionario: 'anamnesi', calendario: 'agenda' };
  const ROOTS = { dashboard: 1, oggi: 1 }; // livelli radice: la pillola indietro non compare mai
  const routeOf = () => { const h = location.hash.slice(1).split(/[?&]/)[0] || 'oggi'; return ALIAS[h] || h; };
  // r100: sezioni senza nome in elenco: nome della voce di menu, altrimenti iniziale maiuscola (mai «‹ quasar» in minuscolo)
  const navName = h => { try { const a = document.querySelector(`nav a[href="#${h}"], #tabs a[href="#${h}"]`); const t = a && (a.querySelector('.tabL') || a).textContent.replace(/\s+/g, ' ').replace(/\d+$/, '').trim(); return t && t.length < 30 ? t : ''; } catch (e) { return ''; } };
  const labelOf = h => NAMES[h] || navName(h) || (h ? h.charAt(0).toUpperCase() + h.slice(1) : 'Indietro');
  let stack = []; // [{hash, label, y, fields}] — ultima = sezione corrente
  let traversing = false; // true mentre stiamo tornando indietro (hashchange da back)
  let navJump = false; // true quando il cambio sezione arriva dalla barra di navigazione principale
  const providers = {}; // hash -> {get, set} stato extra (settimana mappa, pasto aperto…)
  const registerState = (hash, get, set) => { providers[hash] = { get, set }; };
  const viewScroll = {}; // chiave -> y, per navigazioni interne alla stessa sezione (lista -> scheda -> lista)
  let restoring = false, restoreTimers = [];
  function cancelRestore() { restoring = false; restoreTimers.forEach(clearTimeout); restoreTimers = []; }
  // ripristino scroll robusto: la lista può ridisegnarsi in modo asincrono (dati in arrivo),
  // quindi si ritenta finché l'altezza della pagina consente la posizione salvata (max ~2 s);
  // qualsiasi scorrimento manuale dell'utente annulla il ripristino
  function scrollRestore(y) {
    cancelRestore();
    if (!y) { window.scrollTo(0, 0); return; }
    restoring = true;
    const t0 = Date.now();
    const attempt = () => {
      if (!restoring) return;
      window.scrollTo(0, y);
      const done = Math.abs((window.scrollY || 0) - y) < 4;
      if (done || Date.now() - t0 > 2000) { restoring = false; return; }
      restoreTimers.push(setTimeout(attempt, 120));
    };
    requestAnimationFrame(() => requestAnimationFrame(attempt));
  }
  ['wheel', 'touchmove', 'pointerdown'].forEach(ev => addEventListener(ev, () => { if (restoring) cancelRestore(); }, { passive: true }));
  // scroll salvato in continuo sulla voce corrente: anche le aperture in-sezione (scheda
  // cliente dentro #clienti) e i ridisegni async trovano la posizione giusta al ritorno
  let scrollRaf = false;
  addEventListener('scroll', () => {
    if (restoring || scrollRaf) return; scrollRaf = true;
    requestAnimationFrame(() => { scrollRaf = false; const t = stack[stack.length - 1]; if (t && !restoring) t.y = window.scrollY || 0; });
  }, { passive: true });
  const saveViewScroll = key => { viewScroll[key] = window.scrollY || 0; return viewScroll[key]; };
  const restoreViewScroll = key => { if (viewScroll[key] != null) scrollRestore(viewScroll[key]); };

  function saveFields() {
    const out = {};
    document.querySelectorAll('.view.on input[id], .view.on select[id], .view.on textarea[id]').forEach(el => {
      out[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return out;
  }
  function restoreFields(f) {
    if (!f) return;
    Object.keys(f).forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      if (el.type === 'checkbox') el.checked = !!f[id]; else if (el.value !== f[id]) { el.value = f[id]; el.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }
  function snapshotTop() {
    const t = stack[stack.length - 1]; if (!t) return;
    t.y = window.scrollY || 0;
    t.fields = saveFields();
    const p = providers[t.hash]; if (p && p.get) { try { t.extra = p.get(); } catch (e) {} }
  }
  function push(hash) {
    if (stack.length && stack[stack.length - 1].hash === hash) { paint(); return; }
    snapshotTop();
    stack.push({ hash, label: labelOf(hash), y: 0 });
    if (stack.length > 40) stack.shift();
    paint();
  }
  function restore(entry) {
    if (!entry) return;
    const apply = () => {
      restoreFields(entry.fields);
      const p = providers[entry.hash]; if (p && p.set && entry.extra !== undefined) { try { p.set(entry.extra); } catch (e) {} }
      scrollRestore(entry.y || 0); // con retry: la vista può finire di disegnarsi dopo (dati async)
    };
    requestAnimationFrame(() => requestAnimationFrame(apply));
  }
  // cambio sezione dalla barra principale (tab/sidebar): è un salto nuovo, non un passo
  // della matriosca — lo stack riparte dalla sezione scelta e la pillola si nasconde
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('#tabs a[data-k], #side a[data-k], nav a[data-k]');
    if (a) navJump = true;
  }, true);
  let enterSeq = 0;
  function enter(label, backFn) {
    snapshotTop();
    const id = ++enterSeq;
    stack.push({ hash: routeOf(), label: label || labelOf(routeOf()), y: 0, backFn, enterId: id });
    if (stack.length > 40) stack.shift();
    try { history.pushState({ dcNav: id }, '', location.href); } catch (e) {}
    paint();
  }
  function goBack() {
    const ov = topOverlay();
    if (ov) { closeOverlay(ov); return; }
    const top = stack[stack.length - 1];
    if (top && top.backFn) { stack.pop(); const fn = top.backFn; paint(); try { fn(); } catch (e) {} if (history.state && history.state.dcNav === top.enterId) { suppressPop = true; history.back(); } paint(); return; }
    if (stack.length < 2) return;
    traversing = true;
    const h0 = location.hash, prev = stack[stack.length - 2];
    history.back(); // l'hashchange risultante riallinea lo stack e ripristina lo stato
    /* r145 (Mirko, 17/12: «‹ Oggi» in alto nella chat non funzionava): se nella cronologia non c'è la voce precedente
       (sezione aperta con replace, da notifica o nell'app Android) history.back() non cambia pagina: si va lì direttamente */
    clearTimeout(goBack.t); goBack.t = setTimeout(() => { if (traversing && location.hash === h0 && prev) location.hash = '#' + prev.hash; }, 450);
  }
  addEventListener('hashchange', () => {
    const h = routeOf();
    while (stack.length > 1 && stack[stack.length - 1].backFn && stack[stack.length - 1].hash !== h) stack.pop();
    const prev = stack[stack.length - 2];
    if (!traversing && (navJump || ROOTS[h])) {
      // salto dalla barra principale o arrivo a un livello radice: stack nuovo, niente pillola
      navJump = false;
      stack = [{ hash: h, label: labelOf(h), y: 0 }];
      cancelRestore(); window.scrollTo(0, 0);
    } else if (traversing || (prev && prev.hash === h)) {
      // ritorno alla sezione precedente: pop e ripristino
      while (stack.length && stack[stack.length - 1].hash !== h) stack.pop();
      traversing = false; navJump = false;
      restore(stack[stack.length - 1]);
    } else {
      navJump = false;
      push(h);
      window.scrollTo(0, 0);
    }
    paint();
  });

  /* ---- overlay: entrano nello stack con voce di history dedicata ---- */
  const OVSEL = '.plO,.tr-ov,.xo,[data-bn-overlay]';
  const overlays = () => [...document.querySelectorAll(OVSEL)].filter(o => o.isConnected);
  const topOverlay = () => { const L = overlays(); return L.length ? L[L.length - 1] : null; };
  let ovSeq = 0, ovOpen = new Map(); // overlay -> history marker
  function closeOverlay(o) {
    // usa il percorso di chiusura dell'overlay (conferme «modifiche non salvate» incluse), come il tocco fuori
    if (window.OUTCLOSE) { OUTCLOSE.dismiss(o); return; }
    const btn = o.querySelector('[data-plx],[data-a="x"],[data-a="close"],[data-x],[data-close],#swX,.plX[data-a]');
    if (btn) { btn.click(); return; }
    o.remove();
  }
  function watchOverlays() {
    new MutationObserver(muts => {
      let changed = false;
      muts.forEach(m => {
        m.addedNodes.forEach(n => {
          if (n.nodeType !== 1) return;
          const hits = n.matches && n.matches(OVSEL) ? [n] : [...(n.querySelectorAll ? n.querySelectorAll(OVSEL) : [])];
          hits.forEach(o => {
            if (ovOpen.has(o)) return;
            const id = ++ovSeq; ovOpen.set(o, id);
            try { history.pushState({ dcOv: id }, '', location.href); } catch (e) {}
            changed = true;
          });
        });
        m.removedNodes.forEach(n => {
          if (n.nodeType !== 1) return;
          const hits = ovOpen.has(n) ? [n] : [...(n.querySelectorAll ? n.querySelectorAll(OVSEL) : [])].filter(o => ovOpen.has(o));
          hits.forEach(o => {
            const id = ovOpen.get(o); ovOpen.delete(o); changed = true;
            // chiusura da interfaccia: consuma la voce di history dell'overlay senza riaprirla
            if (history.state && history.state.dcOv === id) { suppressPop = true; history.back(); }
          });
        });
      });
      if (changed) paint();
    }).observe(document.body, { childList: true, subtree: true });
  }
  let suppressPop = false;
  addEventListener('popstate', e => {
    if (suppressPop) { suppressPop = false; return; }
    const top = stack[stack.length - 1];
    if (top && top.backFn && !(e.state && e.state.dcNav === top.enterId)) { stack.pop(); try { top.backFn(); } catch (x) {} paint(); return; }
    const ov = topOverlay();
    if (ov) { closeOverlay(ov); paint(); }
  });

  /* ---- freccia Indietro in alto a sinistra ---- */
  let btn = null;
  function ensureBtn() {
    if (btn && btn.isConnected) return btn;
    if (!document.body) return null;
    const st = document.createElement('style');
    st.textContent = `.bnBack{position:fixed;left:10px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:1300;display:none;align-items:center;gap:4px;background:var(--bg,#fff);border:1.5px solid var(--line,#ccc);border-radius:999px;padding:8px 14px 8px 10px;font:inherit;font-size:14px;font-weight:700;color:var(--blu,#1572e8);cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,.16);min-height:42px}
.bnBack.on{display:inline-flex}
.bnBack.on.bnUnder{display:none}
/* AY r44: con la pillola visibile il contenuto scende sotto di lei: il titolo della sezione (es. «Mappa») non viene più coperto */
body.bnOn main{padding-top:calc(clamp(18px,3vw,40px) + 54px)}`;
    document.head.appendChild(st);
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'bnBack';
    btn.addEventListener('click', goBack);
    document.body.appendChild(btn);
    return btn;
  }
  function paint() {
    const b = ensureBtn(); if (!b) return;
    const ov = topOverlay();
    const prev = stack[stack.length - 2];
    const cur = stack[stack.length - 1];
    const show = !!ov || (!!prev && (!(cur && ROOTS[cur.hash]) || !!(cur && cur.backFn))); // mai pillola ai livelli radice (Dashboard/Oggi)
    b.classList.toggle('on', show);
    document.body.classList.toggle('bnOn', show && !ov);
    document.body.classList.toggle('bnOv', show && !!ov); // r100: finestra aperta con la pillola: su telefono la finestra parte sotto la pillola /* AY r44: spazio al titolo solo quando la pillola è sulla pagina (con overlay aperto la pagina è coperta comunque) */
    if (!show) return;
    const dest = ov ? (stack[stack.length - 1] ? (stack[stack.length - 1].label || labelOf(stack[stack.length - 1].hash)) : 'Indietro') : (prev.label || labelOf(prev.hash));
    b.innerHTML = '‹ ' + dest;
    underCheck();
    b.title = 'Torna a ' + dest;
    b.setAttribute('aria-label', 'Torna a ' + dest);
  }

  /* r100: la pillola della pagina non deve finire sopra le finestre aperte non tracciate (es. Traguardi in Community):
     se un livello fisso a tutto schermo copre il suo angolo, si nasconde finché la finestra resta aperta (X e indietro di Android la chiudono) */
  let ucT = 0;
  function coverAt(b) {
    const r = b.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (!r.width) return false;
    const pts = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    for (const e of pts) {
      if (e === b || b.contains(e) || e === document.body || e === document.documentElement) continue;
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        if (getComputedStyle(a).position !== 'fixed') continue;
        const q = a.getBoundingClientRect();
        if (q.width >= W * .85 && q.height >= H * .85) return true;
      }
    }
    return false;
  }
  function underCheck() {
    const b = btn; if (!b || !b.classList.contains('on')) return;
    const was = b.classList.contains('bnUnder');
    if (was) b.classList.remove('bnUnder'); // misura con la pillola visibile
    const want = !topOverlay() && coverAt(b);
    if (want) b.classList.add('bnUnder'); // toggle solo a stato cambiato: niente giri a vuoto dell'osservatore
    else if (!was) return;
  }
  function watchUnder() {
    new MutationObserver(ms => { if (ms.every(m => m.target === btn)) return; clearTimeout(ucT); ucT = setTimeout(underCheck, 120); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  }

  // sezione corrente allo stack all'avvio (link diretto incluso)
  stack.push({ hash: routeOf(), label: labelOf(routeOf()), y: 0 });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { watchOverlays(); watchUnder(); paint(); });
  else { watchOverlays(); watchUnder(); paint(); }
  window.BACKNAV = { back: goBack, enter, registerState, stack: () => stack.map(s => s.hash), depth: () => stack.length + overlays().length, hasInternal: () => !!(stack[stack.length - 1] && stack[stack.length - 1].backFn), paint, saveViewScroll, restoreViewScroll, scrollRestore, _setStack: s => { stack = s; paint(); } };
})();
