/* Blocchi riducibili (window.FOLD): ogni riquadro lungo si chiude e si riapre toccando il suo titolo, e l'app ricorda la scelta.
   Dove: Profilo (tutte le card: dati personali, ritmo circadiano, screening circadiano, profilo alimentare, dati salute, bilancia),
   Progressi (card con titolo), e nella scheda cliente del coach i riquadri di Ritmo circadiano, Screening circadiano e Profilo alimentare.
   Non cancella né sposta niente: nasconde solo il contenuto sotto il titolo (classe foldX). Si riapplica da solo quando un riquadro si ridisegna.
   Chiusi alla prima apertura: solo i due screening nel Profilo (sono i più lunghi); tutto il resto parte aperto.
   Dashboard (cliente in Oggi, coach in Dashboard): ogni sezione con titolo proprio ([data-sec] con h2/h3 come figlio diretto: La tua situazione,
   Da fare e completati, Dati salute, Da fare oggi, Nota del coach, Da fare, Compiti dei clienti, Segnali importanti...). Lì resta visibile anche
   quello che sta sopra il titolo (es. il banner "Novità dal tuo coach"); si nasconde solo quello che viene dopo.
   Altre pagine (17/12, idea #16): Integrazione, Mappa, Attività, Dispositivi, Questionari, Il mio coach, tutte aperte di default.
   Se dentro c'è qualcosa di nuovo ([data-fold-new]: screening da compilare, esito non letto) il riquadro si riapre da solo. */
(() => {
  const DASH = ['#v-oggi [data-sec]', '#v-dashboard [data-sec]', '#v-dashboard .caG > .c'];
  // #16 Federica (17/12): stesse sezioni richiudibili nelle altre pagine piene di informazioni (Integrazione, Mappa, Attività, Dispositivi, Questionari, Il mio coach)
  const MORE = ['#v-integrazione .grid > .c', '#v-integrazione > .c', '#v-mappa #mOut > .c', '#v-mappa > .c', '#v-attivita > .c', '#v-attivita .grid > .c', '#v-dispositivi > .c', '#v-dispositivi .grid > .c', '#v-anamnesi > .c', '#v-anamnesi .grid > .c', '#v-coach > .c', '#v-coach .grid > .c'];
  const SEL = ['#pfBox .grid > .c', '#v-progressi .grid > .c', '.fpx .fpB', '.crx .crB', ...DASH, ...MORE];
  const isDash = card => DASH.some(s => card.matches(s));
  const SHUT = { pfFoodBox: 1, pfCircScrBox: 1 }; // chiusi di default (finché l'utente non li apre)
  const PFX = 'fold:v1:';
  const css = document.createElement('style');
  css.textContent = `.foldX{display:none!important}
[data-foldh]{cursor:pointer;user-select:none;position:relative;padding-right:30px!important}
[data-foldh]:focus-visible{outline:2px solid var(--blu,#1572e8);outline-offset:3px;border-radius:6px}
[data-foldh]>.foldI{position:absolute;right:2px;top:50%;width:22px;height:22px;margin-top:-11px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--ice,#e7f1fd);color:var(--blu2,#0b4fb0);font-size:13px;line-height:1;transition:transform .15s}
[data-foldh]>.foldI::before{content:'▾'}
.folded [data-foldh]>.foldI{transform:rotate(-90deg)}
.folded [data-foldh]::after{content:'Tocca per aprire';display:block;font-size:12.5px;font-weight:400;opacity:.65;margin-top:2px}
.c.folded,.fpB.folded,.crB.folded{padding-bottom:10px}
#hmBox.folded h2,[data-sec].folded>h2{margin-bottom:0}`;
  document.head.appendChild(css);

  const store = (() => { try { const k = '__f'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }; } })();
  const slug = t => String(t || '').toLowerCase().replace(/[^a-z0-9àèéìòù]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

  function headOf(card) {
    if (isDash(card)) { const d = card.querySelector(':scope > h2, :scope > h3'); return d && !d.closest('dialog') ? d : null; }
    const h = card.querySelector('h2,h3,h4'); if (!h) return null;
    // il titolo deve stare in cima al riquadro: niente contenuto visibile prima (altrimenti si nasconderebbe roba sopra il titolo)
    for (let n = h; n && n !== card; n = n.parentElement) { let p = n.previousElementSibling; while (p) { if (p.offsetParent !== null || p.textContent.trim()) return null; p = p.previousElementSibling; } }
    if (h.closest('.crQ,.fpDone,dialog')) return null;
    return h;
  }
  function keyOf(card, h) {
    const view = (card.closest('.view') || {}).id || (card.closest('.fpOv') ? 'ov' : 'x');
    const inner = card.id || (isDash(card) && card.dataset.sec ? 'sec-' + card.dataset.sec : '') || (card.querySelector('[id^="pf"],[id$="Box"]') || {}).id || '';
    const body = card.closest('[data-cscid],[data-fpcid],[data-cr-cid]') ? 'cl' : '';
    return view + ':' + body + ':' + (inner || slug(h.textContent.replace(/Tocca per aprire/, '')));
  }
  function apply(card, h, shut) {
    card.classList.toggle('folded', shut);
    h.setAttribute('aria-expanded', shut ? 'false' : 'true');
    // nasconde tutto tranne il percorso fino al titolo
    card.querySelectorAll('.foldX').forEach(x => x.classList.remove('foldX'));
    if (!shut) return;
    if (h.parentElement === card && isDash(card)) { for (let c = h.nextElementSibling; c; c = c.nextElementSibling) c.classList.add('foldX'); return; }
    for (let n = h; n && n !== card; n = n.parentElement) { const par = n.parentElement; if (!par) break; [...par.children].forEach(c => { if (c !== n) c.classList.add('foldX'); }); if (par === card) break; }
  }
  function isShut(card, key) { const v = store.getItem(PFX + key); if (v != null) return v === '1'; const inner = card.id || (card.querySelector('[id]') || {}).id; return !!(SHUT[card.id] || SHUT[inner] || (window.FOLD_DEF && FOLD_DEF(key))); } // FOLD_DEF: chiusi di default aggiunti da altri moduli (vista semplice), la scelta dell'utente vince sempre
  function setup(card) {
    const h = headOf(card); if (!h) return;
    if (!h.hasAttribute('data-foldh')) {
      h.setAttribute('data-foldh', ''); h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.title = 'Riduci o espandi';
      const i = document.createElement('span'); i.className = 'foldI'; i.setAttribute('aria-hidden', 'true'); h.appendChild(i); // la freccia è disegnata dal CSS: il testo del titolo resta pulito (caselle Cerca, ricerca sezioni)
    }
    const key = keyOf(card, h); card.dataset.foldk = key;
    // qualcosa di nuovo dentro (screening da compilare, esito non ancora letto): si riapre e resta aperto finché l'utente non lo chiude
    if (card.querySelector('[data-fold-new]') && store.getItem(PFX + key) !== '0') store.setItem(PFX + key, '0');
    const shut = isShut(card, key);
    if (h.getAttribute('aria-expanded') !== (shut ? 'false' : 'true')) h.setAttribute('aria-expanded', shut ? 'false' : 'true');
    if (card.classList.contains('folded') !== shut || (shut && !card.querySelector('.foldX'))) apply(card, h, shut);
  }
  let queued = false;
  function scan() { queued = false; document.querySelectorAll(SEL.join(',')).forEach(c => { if (!c.hidden && !c.closest('.dcSnap')) setup(c); }); }
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  // solo nodi aggiunti o tolti (non gli attributi): le classi messe qui non fanno ripartire l'osservatore
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  function toggle(h) {
    const card = h.closest(SEL.join(',')); if (!card) return; const key = card.dataset.foldk || keyOf(card, h);
    const shut = !card.classList.contains('folded'); store.setItem(PFX + key, shut ? '1' : '0'); apply(card, h, shut);
  }
  document.addEventListener('click', e => { const h = e.target.closest('[data-foldh]'); if (!h || e.target.closest('a,button,input,select,textarea,label') && !e.target.closest('.foldI')) return; toggle(h); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const h = e.target.closest && e.target.closest('[data-foldh]'); if (!h || e.target !== h) return; e.preventDefault(); toggle(h); });
  later();
  window.FOLD = { scan, open: key => { store.setItem(PFX + key, '0'); scan(); }, close: key => { store.setItem(PFX + key, '1'); scan(); } };
})();
