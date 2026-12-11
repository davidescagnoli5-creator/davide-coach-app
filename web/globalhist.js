/* Annulla/Ripeti GLOBALE dell'app (Davide, 2026-12-11): storico delle azioni operative
   già salvate (piani, assegnazioni, calendario, questionari, impostazioni) con operazione
   inversa lato server. Ogni azione registrata porta con sé come annullarla e come riapplicarla:
   Annulla ripristina lo stato precedente anche se era già stato salvato, Ripeti riapplica.
   Una nuova azione azzera il ramo Ripeti. Minimo 50 passi di sessione.
   Le azioni distruttive/non reversibili si registrano come tali: Annulla spiega perché non
   può annullarle invece di fingere. I pulsanti globali sono sempre visibili in basso a destra
   (sopra la barra di navigazione), con etichetta dell'azione; tastiera Ctrl+Z / Ctrl+Shift+Z /
   Ctrl+Y (Cmd su Mac) fuori dai campi di testo in editing attivo. */
(() => {
  const LIMIT = 50;
  let stack = [], ix = -1, busy = false; // stack[ix] = ultima azione applicata
  const toast = m => { try { if (typeof window.toast === 'function') window.toast(m); } catch (e) {} };
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));

  function record(label, undo, redo, opts) {
    opts = opts || {};
    stack = stack.slice(0, ix + 1); // nuova azione: il ramo Ripeti si azzera
    stack.push({ label: label || 'Modifica', undo, redo, irreversible: !!opts.irreversible, why: opts.why || '' });
    if (stack.length > LIMIT) stack.shift();
    ix = stack.length - 1;
    paint();
    return true;
  }
  // azione che non si può annullare (es. eliminazione definitiva, invio messaggio): resta
  // nello storico come segnaposto, Annulla la salta spiegando il motivo
  const recordIrreversible = (label, why) => record(label, null, null, { irreversible: true, why });

  async function undo() {
    if (busy) return null;
    let j = ix;
    while (j >= 0 && stack[j].irreversible) j--;
    if (j < 0) { if (ix >= 0) toast('Non posso annullare: ' + (stack[ix].why || 'azione non reversibile')); return null; }
    busy = true;
    try {
      const skipped = ix - j;
      await stack[j].undo();
      ix = j - 1;
      toast('Annullato: ' + stack[j].label + (skipped ? ' (saltate ' + skipped + ' azioni non reversibili)' : ''));
      paint();
      return stack[j].label;
    } catch (e) { toast('Annullamento non riuscito: ' + ((e && e.message) || e)); return null; }
    finally { busy = false; }
  }
  async function redo() {
    if (busy) return null;
    let j = ix + 1;
    while (j < stack.length && stack[j].irreversible) j++;
    if (j >= stack.length) return null;
    busy = true;
    try {
      await stack[j].redo();
      ix = j;
      toast('Ripetuto: ' + stack[j].label);
      paint();
      return stack[j].label;
    } catch (e) { toast('Ripetizione non riuscita: ' + ((e && e.message) || e)); return null; }
    finally { busy = false; }
  }
  const canUndo = () => { for (let j = ix; j >= 0; j--) if (!stack[j].irreversible) return true; return false; };
  const canRedo = () => { for (let j = ix + 1; j < stack.length; j++) if (!stack[j].irreversible) return true; return false; };
  const undoLabel = () => { for (let j = ix; j >= 0; j--) if (!stack[j].irreversible) return stack[j].label; return ''; };
  const redoLabel = () => { for (let j = ix + 1; j < stack.length; j++) if (!stack[j].irreversible) return stack[j].label; return ''; };

  /* Annulla/Ripeti di default SOLO area professionisti (Davide, 2026-12-11):
     lato cliente niente pulsanti e niente scorciatoie (resta l'undo nativo del testo). */
  const undoOn = () => !!(window.DC && DC.prof && DC.prof.role === 'pro');
  /* ---- pulsanti globali sempre visibili ---- */
  let bar = null;
  function ensureBar() {
    if (!undoOn()) { if (bar) { bar.remove(); bar = null; } return null; }
    if (bar && bar.isConnected) return bar;
    if (!document.body) return null;
    const st = document.createElement('style');
    st.textContent = `.ghBar{position:fixed;right:10px;bottom:calc(var(--tabh,64px) + 10px);z-index:1200;display:flex;gap:6px;background:var(--bg,#fff);border:1.5px solid var(--line,#ccc);border-radius:999px;padding:5px;box-shadow:0 4px 18px rgba(0,0,0,.18)}
.ghBar button{border:0;background:none;font:inherit;font-size:13px;font-weight:700;color:var(--blu,#1572e8);cursor:pointer;padding:7px 10px;border-radius:999px;min-height:38px}
.ghBar button:disabled{color:var(--mut,#888);opacity:.55;cursor:default}
.ghBar button:not(:disabled):active{background:var(--ice,#e8f1fe)}
@media (min-width:901px){.ghBar{bottom:16px}}
/* AY r44: con un overlay o una conferma aperti la toolbar si nasconde: non deve mai coprire i pulsanti della conferma (es. «Esci») */
body.ghOv .ghBar{display:none}body.ghOv .asI{visibility:hidden}`;
    document.head.appendChild(st);
    bar = document.createElement('div');
    bar.className = 'ghBar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Annulla e ripeti');
    bar.innerHTML = `<button type="button" data-gh="undo">↩ Annulla</button><button type="button" data-gh="redo">Ripeti ↪</button>`;
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-gh]'); if (!b || b.disabled) return;
      if (b.dataset.gh === 'undo') undo(); else redo();
    });
    document.body.appendChild(bar);
    return bar;
  }
  /* AY r44: nascondi la toolbar quando un overlay/conferma è nel DOM (editor .plO, conferme, overlay allenamento): la conferma resta interamente visibile e cliccabile */
  const OV_SEL = '.plO,.pl-ov,.tr-ov,.xo,.dyO,.accS,[data-bn-overlay]';
  function syncOv() { if (document.body) document.body.classList.toggle('ghOv', !!document.querySelector(OV_SEL)); }
  if (typeof MutationObserver !== 'undefined') { let ovT = null; new MutationObserver(() => { clearTimeout(ovT); ovT = setTimeout(syncOv, 30); }).observe(document.documentElement, { childList: true, subtree: true }); }
  function paint() {
    syncOv();
    const b = ensureBar(); if (!b) return;
    const u = b.querySelector('[data-gh="undo"]'), r = b.querySelector('[data-gh="redo"]');
    if (!u || !r) return;
    u.disabled = !canUndo(); r.disabled = !canRedo();
    u.title = canUndo() ? 'Annulla: ' + undoLabel() + ' (Ctrl+Z)' : 'Niente da annullare';
    r.title = canRedo() ? 'Ripeti: ' + redoLabel() + ' (Ctrl+Shift+Z)' : 'Niente da ripetere';
    u.setAttribute('aria-label', u.title); r.setAttribute('aria-label', r.title);
  }

  /* ---- tastiera globale (capture): stessa regola degli editor piano (patch AN) ----
     L'annullamento nativo resta solo per un campo testo con modifiche non confermate
     (baseline PLANHIST); select, checkbox, pulsanti e campi senza testo pendente vanno
     all'Annulla globale, anche dopo operazioni strutturali (assegnazioni, spostamenti). */
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = String(e.key || '').toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    if (!undoOn()) return; // cliente: nessuna scorciatoia Annulla/Ripeti
    if (window.PLANHIST && PLANHIST.hasPendingText && PLANHIST.hasPendingText(e.target)) return; // testo pendente: nativo
    if (window.PLANHIST && PLANHIST.activeEditor && PLANHIST.activeEditor()) return; // editor piano attivo: agisce il suo storico
    if (document.querySelector('.plHist')) return; // fallback: editor piano aperto
    e.preventDefault(); e.stopPropagation();
    if (k === 'y' || (k === 'z' && e.shiftKey)) redo(); else undo();
  }, true);

  /* ---- helper di registrazione per i punti di salvataggio esistenti ---- */
  // piano (meal_plans/supp_plans, una riga per cliente): prima = piano precedente o null
  function recordPlan(sb, table, clientId, proId, before, after, label) {
    const b = clone(before), a = clone(after);
    if (JSON.stringify(b) === JSON.stringify(a)) return false;
    const apply = async plan => {
      if (plan == null) { const r = await sb.from(table).delete().eq('client_id', clientId); if (r.error) throw r.error; }
      else { const r = await sb.from(table).upsert({ client_id: clientId, pro_id: proId, plan, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }); if (r.error) throw r.error; }
      try { dispatchEvent(new CustomEvent('dc-plan')); } catch (e) {}
    };
    return record(label || 'Salvataggio piano', () => apply(b), () => apply(a));
  }
  // riga generica (workouts, forms, profiles.prefs…): before/after = oggetti riga o null
  function recordRow(sb, table, id, before, after, label, match) {
    const b = clone(before), a = clone(after);
    if (JSON.stringify(b) === JSON.stringify(a)) return false;
    const apply = async row => {
      if (row == null) { let q = sb.from(table).delete().eq('id', id); if (match) q = match(q); const r = await q; if (r.error) throw r.error; }
      else if (b == null && a != null) { const r = await sb.from(table).insert(row); if (r.error) throw r.error; }
      else { let q = sb.from(table).update(row).eq('id', id); if (match) q = match(q); const r = await q; if (r.error) throw r.error; }
    };
    return record(label || 'Modifica', () => apply(b), () => apply(a));
  }

  addEventListener('dc-auth', paint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
  window.GHIST = { record, recordIrreversible, undo, redo, canUndo, canRedo, undoLabel, redoLabel, recordPlan, recordRow, paint, LIMIT, _stack: () => stack, _ix: () => ix };
})();
