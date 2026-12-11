/* Storico "torna indietro / vai avanti" e salvataggio automatico per gli editor dei piani
   (alimentazione, integrazione, allenamento). Snapshot dell'intero stato modificabile del piano:
   annulla/ripeti ripristinano grammi, macro, varianti, settimane ed esercizi in modo atomico.
   Lo storico vive nella sessione di modifica (si azzera a editor chiuso) e non viene salvato. */
(() => {
  const clone = o => JSON.parse(JSON.stringify(o));
  const LIMIT = 50;

  function createHist(get, set, opts) {
    opts = opts || {}; const limit = opts.limit || LIMIT;
    /* dataOf(stato) -> stringa dei soli DATI: lo stato di vista (righe espanse, settimana
       mostrata) resta nello snapshot per il ripristino ma non crea voci storico da solo */
    const dataOf = st => opts.dataOf ? opts.dataOf(st) : JSON.stringify(st);
    let stack = [{ label: 'Stato iniziale', s: JSON.stringify(get()), d: dataOf(get()) }], ix = 0;
    let savedSnap = stack[0].d, restoring = false, pendingLabel = '', lastKey = '', lastAt = 0;
    const cur = () => JSON.stringify(get());
    const curD = () => dataOf(get());
    function commit(label, key) {
      if (restoring) return false;
      const d = curD(); if (d === stack[ix].d) { stack[ix].s = cur(); return false; } // solo vista: nessuna voce, ma la vista corrente resta nello snapshot (Annulla non richiude le righe)
      const s = cur();
      const now = Date.now(), lb = label || pendingLabel || 'Modifica';
      if (key && key === lastKey && ix === stack.length - 1 && now - lastAt < 2000) { stack[ix] = { label: lb, s, d }; lastAt = now; pendingLabel = ''; return true; }
      stack = stack.slice(0, ix + 1); stack.push({ label: lb, s, d }); ix++;
      if (stack.length > limit + 1) { stack.shift(); ix--; }
      lastKey = key || ''; lastAt = now; pendingLabel = '';
      return true;
    }
    function restore(i) { restoring = true; try { set(clone(JSON.parse(stack[i].s))); } finally { restoring = false; } }
    return {
      commit,
      label: l => { pendingLabel = l || ''; },
      undo() { if (ix <= 0) return null; const lb = stack[ix].label; ix--; restore(ix); return lb; },
      redo() { if (ix >= stack.length - 1) return null; ix++; restore(ix); return stack[ix].label; },
      canUndo: () => ix > 0, canRedo: () => ix < stack.length - 1,
      undoLabel: () => ix > 0 ? stack[ix].label : '', redoLabel: () => ix < stack.length - 1 ? stack[ix + 1].label : '',
      depth: () => stack.length - 1, index: () => ix,
      isDirty: () => curD() !== savedSnap,
      markSaved() { savedSnap = curD(); },
      rebaseline() { stack = [{ label: 'Stato iniziale', s: cur(), d: curD() }]; ix = 0; lastKey = ''; pendingLabel = ''; savedSnap = stack[0].d; }, // reset completo: a riposo Indietro è disabilitato (niente voci fantasma dall'apertura)
      currentSnap: cur
    };
  }

  function createSaver(cfg) {
    const delay = cfg.delay || 1200; let tm = null, state = 'idle', lastAt = null, err = '', busy = false, again = false;
    const emit = () => { if (cfg.onState) cfg.onState(state, lastAt, err); };
    const set = st => { state = st; emit(); };
    async function run() {
      if (busy) { again = true; return; }
      if (!cfg.enabled()) { set('dirty'); return; }
      busy = true; set('saving');
      try { await cfg.save(); lastAt = new Date(); err = ''; set('saved'); }
      catch (e) { err = String((e && e.message) || e || 'errore'); set('error'); }
      busy = false; if (again) { again = false; schedule(); }
    }
    function schedule() { if (!cfg.enabled()) { set('dirty'); return; } set('dirty'); clearTimeout(tm); tm = setTimeout(run, delay); }
    return {
      schedule, flush() { clearTimeout(tm); return run(); }, retry: run,
      cancel() { clearTimeout(tm); }, state: () => state, lastAt: () => lastAt, error: () => err,
      saved() { lastAt = new Date(); err = ''; set('saved'); },
      dirty() { set('dirty'); }
    };
  }

  const proAutosave = () => {
    const p = window.DC && window.DC.prof && window.DC.prof.prefs;
    if (p && typeof p.autosave === 'boolean') return p.autosave;
    try { return localStorage.getItem('planAutosavePro') === '1'; } catch (e) { return false; }
  };
  const resolveAuto = planVal => typeof planVal === 'boolean' ? planVal : proAutosave();

  const hhmm = d => d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '';
  function statusText(hist, saver, autoOn) {
    if (saver && saver.state() === 'saving') return 'Salvataggio…';
    if (saver && saver.state() === 'error') return 'Non salvato: ' + saver.error();
    if (hist && hist.isDirty()) return autoOn ? 'Modifiche da salvare…' : 'Modifiche non salvate';
    if (saver && saver.lastAt()) return 'Salvato alle ' + hhmm(saver.lastAt());
    return 'Nessuna modifica';
  }

  // barra strumenti dell'editor: ancorata in basso nell'area di scorrimento (sticky), sempre
  // visibile anche su smartphone senza scorrere fino in fondo; pulsanti evidenti icona + etichetta
  // il piede dell'editor resta ancorato in basso: Annulla/Ripeti e Salva sono sempre a portata
  if (typeof document !== 'undefined' && !document.getElementById('plHistCss')) {
    const st = document.createElement('style'); st.id = 'plHistCss';
    st.textContent = '.plFt,.tr-ft{position:sticky;bottom:0;z-index:25;background:var(--bg,#fff);padding-top:6px}';
    document.head.appendChild(st);
  }
  const undoOn = () => !(window.DC && DC.prof && DC.prof.role === 'client');
  const barHtml = autoVal => `<span class="plHist" style="position:sticky;bottom:0;z-index:30;display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-right:auto;background:var(--bg,#fff);padding:6px 4px;border-top:1px solid var(--line,#ddd)">
    ${undoOn() ? `<button type="button" class="chip" data-ph="undo" title="Annulla" aria-label="Annulla" style="font-weight:700;min-height:40px;padding:8px 14px">↩ Annulla</button>
    <button type="button" class="chip" data-ph="redo" title="Ripeti" aria-label="Ripeti" style="font-weight:700;min-height:40px;padding:8px 14px">Ripeti ↪</button>` : ''}
    <span class="note" data-ph-status aria-live="polite"></span>
    <label style="display:inline-flex;gap:5px;align-items:center;font-size:13px">Salvataggio automatico
      <select data-ph-auto aria-label="Salvataggio automatico di questo piano" style="width:auto;min-height:38px">
        <option value="" ${autoVal == null ? 'selected' : ''}>Come le impostazioni (${proAutosave() ? 'attivo' : 'spento'})</option>
        <option value="1" ${autoVal === true ? 'selected' : ''}>Attivo per questo piano</option>
        <option value="0" ${autoVal === false ? 'selected' : ''}>Spento per questo piano</option>
      </select></label>
    <button type="button" class="chip" data-ph="retry" hidden>Riprova salvataggio</button></span>`;

  function paint(root, hist, saver, autoOn) {
    if (!root || !hist) return;
    const u = root.querySelector('[data-ph="undo"]'), r = root.querySelector('[data-ph="redo"]');
    if (u) { u.disabled = !hist.canUndo(); u.title = hist.canUndo() ? 'Annulla: ' + hist.undoLabel() + ' (Ctrl+Z)' : 'Niente da annullare'; u.setAttribute('aria-label', u.title); u.style.opacity = u.disabled ? .55 : ''; }
    if (r) { r.disabled = !hist.canRedo(); r.title = hist.canRedo() ? 'Ripeti: ' + hist.redoLabel() + ' (Ctrl+Shift+Z)' : 'Niente da ripetere'; r.setAttribute('aria-label', r.title); r.style.opacity = r.disabled ? .55 : ''; }
    const st = root.querySelector('[data-ph-status]'); if (st) st.textContent = statusText(hist, saver, autoOn);
    const rt = root.querySelector('[data-ph="retry"]'); if (rt) rt.hidden = !(saver && saver.state() === 'error');
  }

  /* ---- tastiera: Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y anche per le modifiche strutturali ----
     Causa del limite precedente: l'handler viveva sul contenitore dell'editor e usciva
     sempre quando il focus era in un campo (INPUT/SELECT inclusi). Dopo un'operazione
     strutturale (elimina/sposta/aggiungi) il ridisegno sostituisce il DOM: il pulsante
     cliccato sparisce, il focus cade sul body e il keydown non raggiunge più il
     contenitore; con focus in un campo quantità/select l'handler usciva a prescindere.
     Ora: un unico handler in capture su document, registro degli editor aperti, e regola
     stretta sul testo pendente: l'annullamento nativo resta SOLO se il campo testo ha
     modifiche non confermate dall'ultimo focus/commit (baseline). Select, checkbox,
     pulsanti e campi testo senza modifiche pendenti vanno all'Annulla dell'app. */
  const TEXT_TYPES = { '': 1, text: 1, number: 1, search: 1, email: 1, tel: 1, url: 1, password: 1 };
  const isTextField = t => !!t && (t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'INPUT' && TEXT_TYPES[String(t.type || '').toLowerCase()]));
  const textVal = t => t.isContentEditable ? (t.textContent || '') : String(t.value == null ? '' : t.value);
  const baselines = new Map(); // campo -> valore all'ultimo focus/commit confermato
  function pruneBaselines() { for (const el of baselines.keys()) if (el.isConnected === false) baselines.delete(el); }
  function hasPendingText(t) {
    if (!isTextField(t) || !baselines.has(t)) return false;
    return textVal(t) !== baselines.get(t);
  }
  function resetBaselines() { baselines.clear(); }
  if (typeof document !== 'undefined') {
    document.addEventListener('focusin', e => { if (isTextField(e.target)) { pruneBaselines(); baselines.set(e.target, textVal(e.target)); } }, true);
    document.addEventListener('change', e => { if (isTextField(e.target)) baselines.set(e.target, textVal(e.target)); }, true);
    document.addEventListener('focusout', e => { if (isTextField(e.target)) baselines.set(e.target, textVal(e.target)); }, true);
  }

  const editors = []; // editor piano aperti, in ordine di apertura: agisce l'ultimo attivo
  const activeEditor = () => editors.some(ed => ed.root && ed.root.isConnected !== false);
  let keysInstalled = false;
  function installKeys() {
    if (keysInstalled || typeof document === 'undefined') return; keysInstalled = true;
    document.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = String(e.key || '').toLowerCase();
      if (k !== 'z' && k !== 'y') return;
      if (!undoOn()) return; // cliente: Annulla/Ripeti solo area professionisti
      if (hasPendingText(e.target)) return; // testo non confermato: annullamento nativo del campo
      // editor bersaglio: quello che contiene il focus, altrimenti l'ultimo aperto
      // (dopo un ridisegno strutturale il focus è sul body: l'editor resta quello attivo)
      let ed = null;
      for (let i = editors.length - 1; i >= 0; i--) { const c = editors[i]; if (c.root && c.root.isConnected !== false && c.root.contains && c.root.contains(e.target)) { ed = c; break; } }
      if (!ed) for (let i = editors.length - 1; i >= 0; i--) { const c = editors[i]; if (c.root && c.root.isConnected !== false) { ed = c; break; } }
      if (!ed) return;
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      resetBaselines(); // il ripristino ricrea i campi: nessuna baseline vecchia deve sopravvivere
      if (k === 'y' || (k === 'z' && e.shiftKey)) ed.doRedo(); else ed.doUndo();
    }, true);
  }
  function bindKeys(root, doUndo, doRedo) {
    installKeys();
    const ed = { root, doUndo, doRedo };
    editors.push(ed);
    return ed;
  }

  /* conferma in-app per uscire con modifiche non salvate (il confirm() nativo in alcune
     sessioni viene annullato in automatico): usata da Chiudi/Esc/indietro degli editor */
  function confirmClose() {
    return new Promise(res => {
      if (typeof document === 'undefined') return res(true);
      const o = document.createElement('div'); o.className = 'plO';
      o.innerHTML = `<div class="plB"><h2>Modifiche non salvate</h2><p class="note">Ci sono modifiche non salvate: se chiudi ora, le perdi.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" data-cc="no">Resta e continua</button><button type="button" class="btn" data-cc="ok" style="background:#c62828;border-color:#c62828">Chiudi senza salvare</button></div></div>`;
      document.body.appendChild(o);
      o.addEventListener('click', e => { const b = e.target.closest('[data-cc]'); if (e.target === o) { o.remove(); return res(false); } if (!b) return; o.remove(); res(b.dataset.cc === 'ok'); });
    });
  }

  window.PLANHIST = { createHist, createSaver, proAutosave, resolveAuto, barHtml, paint, bindKeys, statusText, confirmClose, LIMIT, isTextField, hasPendingText, resetBaselines, activeEditor, _editors: () => editors };
})();
