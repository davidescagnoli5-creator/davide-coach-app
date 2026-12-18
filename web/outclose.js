/* Tocco fuori = chiudi (Davide 15/12): in tutta l'app, coach e cliente, qualsiasi finestra che si apre
   sopra la pagina (editor piani, schede allenamento, dettagli, scelte, impostazioni…) si chiude toccando
   lo sfondo intorno, e si torna a vedere quello che c'era dietro. Vale anche per le finestre nuove: la
   regola è generica (elemento fisso che copre lo schermo con sfondo velato), non un elenco di classi.
   Niente dati persi: se nella finestra è stato scritto qualcosa e il suo modulo non ha già una conferma
   propria (editor piani/schede la hanno), prima di chiudere chiede «Salva e chiudi / Chiudi senza salvare /
   Resta». Le finestre che devono restare aperte (chat flottanti) si escludono con data-keep-open.
   Lo stesso percorso lo usano il tasto indietro Android/browser e Esc (back.js, backnav.js). */
(() => {
  if (window.OUTCLOSE) return;
  const KEEP = '[data-keep-open],.fcW,.fcBub,#fcBtn,.fcPk,.cnMn,[data-oc-own],.fsx,#dcBgL,#toast,.bnBack,.tabs,.side,#side,#tabs';
  const CTRL = 'button,a,input,textarea,select,label,option,canvas,video,audio,img,iframe,svg,[contenteditable=""],[contenteditable=true],[role=button],[role=slider]';
  const vis = el => !!el && el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  const big = (r, fw = .9, fh = .8) => Math.min(r.right, innerWidth) - Math.max(r.left, 0) >= innerWidth * fw && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= innerHeight * fh; // parte davvero sullo schermo (i pannelli spostati fuori schermo non contano)
  // finestra = antenato position:fixed che copre lo schermo
  function ovOf(el) {
    for (let n = el; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.position === 'fixed') { return big(n.getBoundingClientRect()) && !n.closest(KEEP) ? n : null; }
    }
    return null;
  }
  const alpha = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return c === 'transparent' ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  // sfondo velato: colore semitrasparente o sfocatura su uno degli strati tra il punto toccato e la finestra
  function scrim(t, ov) {
    for (let n = t; n; n = n.parentElement) {
      const s = getComputedStyle(n); const a = alpha(s.backgroundColor);
      if ((a > .02 && a < .985) || (s.backdropFilter && s.backdropFilter !== 'none') || (s.webkitBackdropFilter && s.webkitBackdropFilter !== 'none')) return true;
      if (n === ov) break;
    }
    return false;
  }
  // il punto toccato è "fuori": sullo strato di sfondo (grande quanto la finestra) e fuori da ogni suo figlio visibile
  function outside(t, ov, x, y) {
    if (!t || t.closest(KEEP) || t.matches(CTRL) || t.closest('button,a,input,textarea,select,label')) return false;
    const r = t.getBoundingClientRect(), R = ov.getBoundingClientRect();
    if (r.width * r.height < R.width * R.height * .8) return false;
    for (const c of t.children) {
      if (/^(STYLE|SCRIPT|TEMPLATE)$/.test(c.tagName)) continue;
      for (const q of c.getClientRects()) if (x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1) return false;
    }
    return scrim(t, ov);
  }
  const alive = o => vis(o);

  /* ---- modifiche non salvate (campi di testo scritti dentro la finestra) ---- */
  const SEARCH = /cerca|search|filtra|trova|find/i;
  const textual = el => el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|range|color|button|submit|reset|hidden|search)$/i.test(el.type || 'text'));
  addEventListener('focusin', e => { const t = e.target; if (t && t.nodeType === 1 && textual(t) && t.__ocInit === undefined) t.__ocInit = t.value; }, true);
  addEventListener('input', e => {
    const t = e.target; if (!t || t.nodeType !== 1 || !textual(t) || t.closest('[data-nodirty]')) return;
    if (t.__ocInit === undefined) t.__ocInit = t.defaultValue ?? '';
    if (String(t.value) === String(t.__ocInit)) return; // espansione/focus senza cambi: nessuna modifica
    if (SEARCH.test([t.placeholder, t.getAttribute('aria-label'), t.name, t.id, t.className].join(' '))) return;
    const ov = ovOf(t); if (ov) ov.__ocDirty = true;
  }, true);
  addEventListener('change', e => { const t = e.target; if (t && t.type === 'file') { const ov = ovOf(t); if (ov) ov.__ocDirty = true; } }, true);
  const SAVE = /^\s*(💾\s*)?(Salva|Invia|Conferma|Applica|Crea|Aggiungi|Assegna|Pubblica|Fatto|Registra)\b/i;
  addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('button,[role=button],a.btn'); if (!b) return; if (SAVE.test(b.textContent || '')) { const ov = ovOf(b); if (ov) ov.__ocDirty = false; } }, true);
  const saveBtn = o => [...o.querySelectorAll('button,[role=button],a.btn')].find(b => vis(b) && /^\s*(💾\s*)?Salva\b(?!\s+come)/i.test(b.textContent || ''));

  /* ---- chiusura ---- */
  const CLOSE = '[data-plx],[data-x],[data-close],[data-a="x"],[data-a="close"],#swX,.plX,.x,[aria-label="Chiudi"],[title="Chiudi"]';
  function closeBtn(o) {
    return [...o.querySelectorAll(CLOSE + ',button')].find(b => vis(b) && (b.matches(CLOSE) || /^(×|✕|✖|Chiudi|Annulla|‹ Indietro|Indietro)$/.test((b.textContent || '').trim())));
  }
  function forceClose(o) {
    const b = closeBtn(o), mark = added.length;
    if (b) { synthetic = true; try { b.click(); } finally { synthetic = false; } }
    setTimeout(() => { if (alive(o) && !newOverlaySince(mark)) o.remove(); }, 60); // nessun pulsante o pulsante che non chiude: tolgo la finestra
  }
  function confirmLeave(o) {
    return new Promise(res => {
      const sv = saveBtn(o);
      const c = document.createElement('div'); c.className = 'ocC'; c.setAttribute('data-oc-own', '');
      c.innerHTML = `<div class="ocB" role="dialog" aria-modal="true"><h2>Modifiche non salvate</h2><p>Hai scritto qualcosa in questa finestra. Cosa faccio?</p><div class="ocA">${sv ? '<button type="button" class="btn" data-oc="save">Salva e chiudi</button>' : ''}<button type="button" class="btn ghost" data-oc="stay">Resta e continua</button><button type="button" class="btn ocD" data-oc="drop">Chiudi senza salvare</button></div></div>`;
      document.body.appendChild(c);
      c.addEventListener('click', e => {
        const b = e.target.closest('[data-oc]');
        if (e.target === c) { c.remove(); return res('stay'); }
        if (!b) return; c.remove(); res(b.dataset.oc);
      });
    });
  }
  // __ocGuard: conferma propria del modulo (editor piani, schede, flussi). Se il modulo vede modifiche chiede lui;
  // se non le vede ma qui c'è testo scritto (es. titolo non ancora registrato dal modulo) chiedo io
  const guardSays = o => { const g = o.__ocGuard; try { return typeof g === 'function' ? !!g() : !!g; } catch (e) { return false; } };
  const needAsk = o => !!o.__ocDirty && !guardSays(o);
  async function ask(o) { // true = si può chiudere
    const k = await confirmLeave(o);
    if (k === 'stay' || !alive(o)) return false;
    if (k === 'save') { const b = saveBtn(o); if (b) { synthetic = true; try { b.click(); } finally { synthetic = false; } } return false; } // se il salvataggio riesce il modulo chiude da sé, se no la finestra resta coi dati
    o.__ocDirty = false; return true;
  }
  function fallback(o) { if (alive(o)) forceClose(o); }
  // percorso del modulo (clic sullo sfondo, con le sue conferme), poi la regola generale se il modulo non ha fatto nulla
  function viaModule(o) {
    const mark = added.length;
    synthetic = true; try { o.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); } finally { synthetic = false; }
    setTimeout(() => { if (alive(o) && !newOverlaySince(mark)) fallback(o); }, 90);
  }

  // nodi aggiunti dopo un tocco: serve a capire se il modulo ha aperto la sua conferma
  const added = [];
  new MutationObserver(L => L.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { added.push(n); if (added.length > 400) added.splice(0, 200); } }))).observe(document.documentElement, { childList: true, subtree: true });
  function newOverlaySince(i) {
    for (const n of added.slice(i)) {
      if (!n.isConnected) continue;
      const s = getComputedStyle(n); if (s.position === 'fixed' && big(n.getBoundingClientRect(), .5, .3)) return true;
      if (n.querySelector) for (const c of n.querySelectorAll('*')) { if (getComputedStyle(c).position === 'fixed' && big(c.getBoundingClientRect(), .5, .3)) return true; }
    }
    return false;
  }

  /* chiude la finestra come farebbe un tocco sullo sfondo: prima il modulo (con le sue conferme), poi la regola generale */
  let synthetic = false;
  function dismiss(o) {
    if (!o || !alive(o)) return false;
    if (o.matches('.ocC')) { o.remove(); return true; }
    if (needAsk(o)) { ask(o).then(go => { if (go) viaModule(o); }); return true; }
    viaModule(o);
    return true;
  }

  let down = null;
  addEventListener('pointerdown', e => { down = e.target; }, true);
  addEventListener('click', e => {
    if (synthetic || !e.isTrusted || e.button) return;
    const t = e.target; if (!t || t.nodeType !== 1) return;
    if (down && down !== t) return; // trascinamento iniziato dentro la finestra (es. selezione testo)
    const ov = ovOf(t); if (!ov || !outside(t, ov, e.clientX, e.clientY)) return;
    if (needAsk(ov)) { // testo scritto e nessuna conferma del modulo: chiedo prima che il modulo chiuda e lo perda
      e.stopImmediatePropagation(); e.preventDefault();
      ask(ov).then(go => { if (go) viaModule(ov); }); return;
    }
    const mark = added.length;
    setTimeout(() => { if (alive(ov) && !newOverlaySince(mark)) fallback(ov); }, 90); // il modulo ha avuto il suo turno: se non ha chiuso né chiesto, chiudo io
  }, true);

  const st = document.createElement('style');
  st.textContent = `.ocC{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px}
.ocB{background:var(--bg,#fff);color:var(--ink,#111);border-radius:18px;max-width:420px;width:100%;padding:18px 18px 16px;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.ocB h2{margin:0 0 6px;font-size:18px}.ocB p{margin:0 0 12px}.ocA{display:flex;gap:8px;flex-wrap:wrap}.ocA .ocD{background:#c62828;border-color:#c62828;color:#fff}`;
  (document.head || document.documentElement).appendChild(st);

  window.OUTCLOSE = { dismiss, ovOf, isDirty: o => !!(o && o.__ocDirty), keep: el => el && el.setAttribute('data-keep-open', '') };
})();
