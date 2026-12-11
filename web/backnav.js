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
  const NAMES = { oggi: 'Oggi', dashboard: 'Dashboard', clienti: 'Clienti', piani: 'Piani', allenamento: 'Allenamento', nutrizione: 'Nutrizione', integrazione: 'Integrazione', mappa: 'Mappa strategica', messaggi: 'Messaggi', bacheca: 'Bacheca', community: 'Community', anamnesi: 'Questionari', progressi: 'Progressi', coach: 'Assistente del coach', checkin: 'Check-in', dispositivi: 'Dispositivi', profilo: 'Profilo', abbonamento: 'Abbonamento', idee: 'Idee e segnalazioni', agenda: 'Calendario', automazioni: 'Automazioni' };
  const routeOf = () => (location.hash.slice(1).split('&')[0] || 'oggi');
  const labelOf = h => NAMES[h] || h || 'Indietro';
  let stack = []; // [{hash, label, y, fields}] — ultima = sezione corrente
  let traversing = false; // true mentre stiamo tornando indietro (hashchange da back)
  const providers = {}; // hash -> {get, set} stato extra (settimana mappa, pasto aperto…)
  const registerState = (hash, get, set) => { providers[hash] = { get, set }; };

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
      window.scrollTo(0, entry.y || 0);
    };
    requestAnimationFrame(() => requestAnimationFrame(apply));
  }
  function goBack() {
    const ov = topOverlay();
    if (ov) { closeOverlay(ov); return; }
    if (stack.length < 2) return;
    traversing = true;
    history.back(); // l'hashchange risultante riallinea lo stack e ripristina lo stato
  }
  addEventListener('hashchange', () => {
    const h = routeOf();
    const prev = stack[stack.length - 2];
    if (traversing || (prev && prev.hash === h)) {
      // ritorno alla sezione precedente: pop e ripristino
      while (stack.length && stack[stack.length - 1].hash !== h) stack.pop();
      traversing = false;
      restore(stack[stack.length - 1]);
    } else {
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
    // usa il percorso di chiusura dell'overlay (conferme «modifiche non salvate» incluse)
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
.bnBack.on{display:inline-flex}`;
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
    const show = !!ov || !!prev;
    b.classList.toggle('on', show);
    if (!show) return;
    const dest = ov ? (stack[stack.length - 1] ? labelOf(stack[stack.length - 1].hash) : 'Indietro') : labelOf(prev.hash);
    b.innerHTML = '‹ ' + dest;
    b.title = 'Torna a ' + dest;
    b.setAttribute('aria-label', 'Torna a ' + dest);
  }

  // sezione corrente allo stack all'avvio (link diretto incluso)
  stack.push({ hash: routeOf(), label: labelOf(routeOf()), y: 0 });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { watchOverlays(); paint(); });
  else { watchOverlays(); paint(); }
  window.BACKNAV = { back: goBack, registerState, stack: () => stack.map(s => s.hash), depth: () => stack.length + overlays().length, paint };
})();
