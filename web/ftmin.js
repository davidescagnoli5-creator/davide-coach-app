/* Barra in basso degli editor di piani e schede (Annulla/Ripeti, Salvataggio automatico, Elimina, Chiudi,
   Salva come modello, Assegna, Salva) riducibile su telefono: Completa, Essenziale (Annulla, Ripeti, stato,
   Avvisa in chat e il pulsante principale) o Nascosta (resta un tondino in basso a sinistra che la riapre).
   Vale per ogni barra .tr-ft/.plFt che contiene .plHist (editor scheda, scheda autonoma, piano alimentare,
   integrazione). La scelta resta salvata sul dispositivo (localStorage ftMin). Sopra i 700 px la barra resta
   sempre completa. Gli editor ridisegnano la barra a ogni modifica: un MutationObserver la riprende. */
(function () {
  const KEY = 'ftMin', NARROW = '(max-width:700px)';
  const get = () => { try { const v = localStorage.getItem(KEY); return v === 'ess' || v === 'hid' ? v : 'full'; } catch (e) { return 'full'; } };
  const set = v => { try { if (v === 'full') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) {} };
  const narrow = () => !!(window.matchMedia && matchMedia(NARROW).matches);
  if (!document.getElementById('ftMinCss')) {
    const st = document.createElement('style'); st.id = 'ftMinCss';
    st.textContent = `.ftTg{display:none}
@media ${NARROW}{
.ftTg{display:inline-flex;align-items:center;gap:4px;border:1.5px solid var(--line,#ddd);background:var(--bg,#fff);color:inherit;border-radius:99px;min-height:36px;padding:4px 11px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.ftOn.ftEss{padding-top:2px!important}
.ftOn.ftEss>*:not(.plHist):not(.ftKeep):not(.ftTg){display:none!important}
.ftOn.ftEss .plHist{border-top:0!important;padding:2px 0!important;position:static!important}
.ftOn.ftEss .plHist>label,.ftOn.ftEss .plHist [data-ph-status]{display:none!important}
.ftOn.ftEss .plHist .chip{min-height:36px!important;padding:6px 11px!important}
.ftOn.ftEss .ftKeep.btn{min-height:40px;padding:8px 16px}
.ftOn.ftHid{display:none!important}
.ftPill{position:fixed;left:12px;bottom:calc(var(--sab,0px) + 14px);z-index:200;border:0;border-radius:99px;background:var(--blu,#1565c0);color:var(--tx-onacc,#fff);font:inherit;font-weight:700;font-size:14px;min-height:44px;padding:8px 16px;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer}
}
@media not all and ${NARROW}{.ftPill{display:none!important}}`;
    document.head.appendChild(st);
  }
  const LBL = { full: 'Riduci', ess: 'Nascondi', hid: 'Completa' };
  const ICON = { full: '▾ Riduci barra', ess: '▾ Nascondi', hid: '▴ Barra' };
  // il pulsante principale (Salva scheda / Salva piano…): l'ultimo .btn non ghost della barra
  function keepers(ft) {
    ft.querySelectorAll('.ftKeep').forEach(x => x.classList.remove('ftKeep'));
    const bt = [...ft.children].filter(x => x.matches('button.btn:not(.ghost)'));
    if (bt.length) bt[bt.length - 1].classList.add('ftKeep');
    ft.querySelectorAll(':scope > .ftSend').forEach(x => x.classList.add('ftKeep')); // «Invia al cliente» resta anche con la barra ridotta
    [...ft.children].forEach(x => { if (x.matches('label') && x.querySelector('input[type=checkbox]')) x.classList.add('ftKeep'); }); // «Avvisa in chat» resta visibile
  }
  function pillFor(ft) {
    const host = ft.closest('.tr-ov,.plO,.dyO,.arO,.shrO') || ft.parentElement;
    let p = host && host.querySelector(':scope > .ftPill, :scope .ftPill');
    if (!p && host) { p = document.createElement('button'); p.type = 'button'; p.className = 'ftPill'; p.dataset.ocOwn = '1'; p.textContent = '▴ Barra'; p.title = 'Riapri la barra con Salva, Assegna e le altre azioni'; p.setAttribute('aria-label', p.title); host.appendChild(p); p.onclick = e => { e.stopPropagation(); set('ess'); applyAll(); }; }
    return p;
  }
  function apply(ft) {
    if (!ft.querySelector('.plHist')) return;
    ft.classList.add('ftOn');
    let tg = ft.querySelector(':scope > .ftTg');
    if (!tg) { tg = document.createElement('button'); tg.type = 'button'; tg.className = 'ftTg'; ft.insertBefore(tg, ft.firstChild);
      tg.onclick = e => { e.stopPropagation(); const m = get(); set(m === 'full' ? 'ess' : m === 'ess' ? 'hid' : 'full'); applyAll(); }; }
    const m = get();
    const want = m === 'ess' ? 'ftEss' : m === 'hid' ? 'ftHid' : '';
    ['ftEss', 'ftHid'].forEach(c => { if (c !== want && ft.classList.contains(c)) ft.classList.remove(c); });
    if (want && !ft.classList.contains(want)) ft.classList.add(want);
    const lab = m === 'full' ? ICON.full : m === 'ess' ? ICON.ess : ICON.hid;
    if (tg.textContent !== lab) tg.textContent = lab;
    tg.title = m === 'full' ? 'Riduci la barra all’essenziale (Annulla, Ripeti e Salva)' : 'Nascondi la barra: resta un tondino per riaprirla prima di salvare o inviare';
    keepers(ft);
    const p = pillFor(ft);
    if (p) p.hidden = m !== 'hid';
  }
  function applyAll() { document.querySelectorAll('.tr-ft, .plFt').forEach(apply); document.querySelectorAll('.ftPill').forEach(p => { if (!p.isConnected) return; const host = p.parentElement; if (!host.querySelector('.ftOn')) p.hidden = true; }); }
  let tq = 0;
  const sched = () => { if (tq) return; tq = requestAnimationFrame(() => { tq = 0; applyAll(); }); };
  new MutationObserver(muts => { for (const m of muts) { for (const n of m.addedNodes) { if (n.nodeType === 1 && (n.matches('.tr-ft,.plFt,.plHist') || n.querySelector && n.querySelector('.plHist'))) return sched(); } } }).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('resize', sched);
  window.FTMIN = { get, set: v => { set(v); applyAll(); }, applyAll, LBL };
})();
