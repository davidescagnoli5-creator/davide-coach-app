/* Storico "torna indietro / vai avanti" e salvataggio automatico per gli editor dei piani
   (alimentazione, integrazione, allenamento). Snapshot dell'intero stato modificabile del piano:
   annulla/ripeti ripristinano grammi, macro, varianti, settimane ed esercizi in modo atomico.
   Lo storico vive nella sessione di modifica (si azzera a editor chiuso) e non viene salvato. */
(() => {
  const clone = o => JSON.parse(JSON.stringify(o));
  const LIMIT = 50;

  function createHist(get, set, opts) {
    opts = opts || {}; const limit = opts.limit || LIMIT;
    let stack = [{ label: 'Stato iniziale', s: JSON.stringify(get()) }], ix = 0;
    let savedSnap = stack[0].s, restoring = false, pendingLabel = '', lastKey = '', lastAt = 0;
    const cur = () => JSON.stringify(get());
    function commit(label, key) {
      if (restoring) return false;
      const s = cur(); if (s === stack[ix].s) return false;
      const now = Date.now(), lb = label || pendingLabel || 'Modifica';
      if (key && key === lastKey && ix === stack.length - 1 && now - lastAt < 2000) { stack[ix] = { label: lb, s }; lastAt = now; pendingLabel = ''; return true; }
      stack = stack.slice(0, ix + 1); stack.push({ label: lb, s }); ix++;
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
      isDirty: () => cur() !== savedSnap,
      markSaved() { savedSnap = cur(); },
      rebaseline() { stack[ix] = { label: stack[ix].label, s: cur() }; savedSnap = stack[ix].s; },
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
    if (saver && saver.lastAt()) return 'Salvato ' + hhmm(saver.lastAt());
    return 'Nessuna modifica';
  }

  const barHtml = autoVal => `<span class="plHist" style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;margin-right:auto">
    <button type="button" class="chip" data-ph="undo" title="Torna indietro">↩ Indietro</button>
    <button type="button" class="chip" data-ph="redo" title="Vai avanti">Avanti ↪</button>
    <span class="note" data-ph-status aria-live="polite"></span>
    <label style="display:inline-flex;gap:5px;align-items:center;font-size:13px">Salvataggio automatico
      <select data-ph-auto aria-label="Salvataggio automatico di questo piano" style="width:auto;min-height:34px">
        <option value="" ${autoVal == null ? 'selected' : ''}>Come le impostazioni (${proAutosave() ? 'attivo' : 'spento'})</option>
        <option value="1" ${autoVal === true ? 'selected' : ''}>Attivo per questo piano</option>
        <option value="0" ${autoVal === false ? 'selected' : ''}>Spento per questo piano</option>
      </select></label>
    <button type="button" class="chip" data-ph="retry" hidden>Riprova salvataggio</button></span>`;

  function paint(root, hist, saver, autoOn) {
    if (!root || !hist) return;
    const u = root.querySelector('[data-ph="undo"]'), r = root.querySelector('[data-ph="redo"]');
    if (u) { u.disabled = !hist.canUndo(); u.title = hist.canUndo() ? 'Torna indietro: ' + hist.undoLabel() + ' (Ctrl+Z)' : 'Niente da annullare'; u.style.opacity = u.disabled ? .45 : ''; }
    if (r) { r.disabled = !hist.canRedo(); r.title = hist.canRedo() ? 'Vai avanti: ' + hist.redoLabel() + ' (Ctrl+Y)' : 'Niente da ripetere'; r.style.opacity = r.disabled ? .45 : ''; }
    const st = root.querySelector('[data-ph-status]'); if (st) st.textContent = statusText(hist, saver, autoOn);
    const rt = root.querySelector('[data-ph="retry"]'); if (rt) rt.hidden = !(saver && saver.state() === 'error');
  }

  const inField = t => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  function bindKeys(root, doUndo, doRedo) {
    root.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = String(e.key || '').toLowerCase();
      if (k !== 'z' && k !== 'y') return;
      if (inField(e.target)) return; // nei campi di testo resta l'annulla nativo del campo
      e.preventDefault();
      if (k === 'y' || (k === 'z' && e.shiftKey)) doRedo(); else doUndo();
    });
  }

  window.PLANHIST = { createHist, createSaver, proAutosave, resolveAuto, barHtml, paint, bindKeys, statusText, LIMIT };
})();
