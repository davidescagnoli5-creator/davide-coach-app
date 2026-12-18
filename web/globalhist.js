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
body.ghOv .ghBar{display:none}body.ghOv .asI{visibility:hidden}
/* r99: barra spostabile (trascinandola da qualunque punto) e riducibile a un tondino */
.ghBar{touch-action:none;user-select:none;-webkit-user-select:none;align-items:center}
.ghBar.drag{cursor:grabbing;box-shadow:0 8px 26px rgba(0,0,0,.28);opacity:.94}
.ghBar .ghG{display:flex;align-items:center;justify-content:center;width:18px;min-height:38px;color:var(--mut,#888);cursor:grab;font-size:15px;letter-spacing:-2px}
.ghBar button.ghMin{color:var(--mut,#777);font-size:17px;padding:7px 9px;min-width:34px}
.ghBar button.ghOpen{display:none;font-size:15px;padding:0;width:44px;height:44px;min-height:44px}
.ghBar.min{padding:3px;gap:0}.ghBar.min>*{display:none}.ghBar.min button.ghOpen{display:flex;align-items:center;justify-content:center}`;
    document.head.appendChild(st);
    bar = document.createElement('div');
    bar.className = 'ghBar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Annulla e ripeti');
    bar.innerHTML = `<span class="ghG" aria-hidden="true" title="Trascina per spostare">⋮⋮</span><button type="button" data-gh="undo">↩ Annulla</button><button type="button" data-gh="redo">Ripeti ↪</button><button type="button" class="ghMin" data-gh="min" title="Riduci" aria-label="Riduci Annulla e Ripeti">–</button><button type="button" class="ghOpen" data-gh="open" title="Apri Annulla e Ripeti" aria-label="Apri Annulla e Ripeti">↩↪</button>`;
    bar.addEventListener('click', e => {
      if (D.eat && Date.now() - D.eat < 600) { D.eat = 0; e.preventDefault(); e.stopPropagation(); return; } // fine trascinamento o tocco già eseguito
      act(e.target);
    });
    bar.addEventListener('pointerdown', dragStart);
    bar.addEventListener('contextmenu', e => e.preventDefault());
    bar.addEventListener('dragstart', e => e.preventDefault());
    document.body.appendChild(bar);
    if (readMin()) bar.classList.add('min');
    restoreBar();
    return bar;
  }

  /* ---- spostare e ridurre la barra (Davide, 2026-12-15) ----
     Si trascina col dito, il mouse o la penna da qualunque punto (soglia 8 px: un tocco resta un tocco
     su Annulla/Ripeti). Il pulsante – la riduce a un tondino ↩↪ che si sposta allo stesso modo e con un
     tocco la riapre. Posizione (frazioni dello schermo, ancorata al bordo destro) e stato ridotto restano
     anche dopo il riavvio, su ogni dispositivo, sempre dentro l'area sicura (--sab e intaglio in alto). */
  const POS_K = 'ghBarPos', MIN_K = 'ghBarMin', DRAG_PX = 8, FM = 8;
  const D = { id: null, sx: 0, sy: 0, ox: 0, oy: 0, moved: false, eat: 0 };
  let probe = null;
  const insets = () => {
    if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;visibility:hidden;pointer-events:none;height:var(--sab,0px);padding-top:env(safe-area-inset-top,0px);box-sizing:content-box'; document.body.appendChild(probe); }
    const t = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    const mt = document.getElementById('mobTop'); let tb = 0; // r211: mai sotto la barra in alto del telefono (stesso livello, la copriva e i tocchi andavano a Messaggi)
    if (mt && getComputedStyle(mt).display !== 'none' && getComputedStyle(mt).position === 'fixed') { const r = mt.getBoundingClientRect(); if (r.top <= 1 && r.bottom > 0 && r.bottom < innerHeight / 3) tb = r.bottom; }
    return { t: Math.max(t, tb), b: Math.max(0, probe.offsetHeight - t) };
  };
  const vw = () => document.documentElement.clientWidth || innerWidth;
  function place(x, y) {
    const w = bar.offsetWidth || 180, h = bar.offsetHeight || 48, i = insets();
    x = Math.min(Math.max(x, FM), Math.max(FM, vw() - w - FM));
    y = Math.min(Math.max(y, i.t + FM), Math.max(i.t + FM, innerHeight - i.b - h - FM));
    bar.style.left = x + 'px'; bar.style.top = y + 'px'; bar.style.right = 'auto'; bar.style.bottom = 'auto';
    return { x, y };
  }
  const readPos = () => { try { const p = JSON.parse(localStorage.getItem(POS_K) || 'null'); return p && isFinite(p.fr) && isFinite(p.fy) ? p : null; } catch (e) { return null; } };
  const readMin = () => { try { return localStorage.getItem(MIN_K) === '1'; } catch (e) { return false; } };
  function savePos() {
    const r = bar.getBoundingClientRect(), h = r.height || 48, sp = innerHeight - h;
    try { localStorage.setItem(POS_K, JSON.stringify({ fr: vw() > 0 ? r.right / vw() : 1, fy: sp > 0 ? r.top / sp : 1 })); } catch (e) {}
  }
  // il bordo destro resta fermo: ridotta o aperta la barra non salta dall'altra parte dello schermo
  function restoreBar() {
    if (!bar || !bar.isConnected) return;
    const p = readPos(); if (!p) return; // mai spostata: resta in basso a destra come prima
    const w = bar.offsetWidth || 180, h = bar.offsetHeight || 48;
    place(p.fr * vw() - w, p.fy * (innerHeight - h));
  }
  function setMin(on) {
    if (!bar) return;
    const r = bar.getBoundingClientRect(), moved = !!readPos();
    bar.classList.toggle('min', on);
    try { localStorage.setItem(MIN_K, on ? '1' : '0'); } catch (e) {}
    if (moved) { place(r.right - bar.offsetWidth, r.top + (r.height - bar.offsetHeight) / 2); savePos(); }
    const f = bar.querySelector(on ? '[data-gh="open"]' : '[data-gh="undo"]'); try { f && f.focus({ preventScroll: true }); } catch (e) {}
  }
  function dragStart(e) {
    if (e.button > 0) return;
    if (e.pointerType === 'mouse') e.preventDefault(); // niente selezione nativa che annullerebbe il puntatore
    const r = bar.getBoundingClientRect();
    D.t = e.target; D.id = e.pointerId; D.sx = e.clientX; D.sy = e.clientY; D.ox = r.left; D.oy = r.top; D.moved = false; D.eat = 0; // nuovo tocco: il click arriva
  }
  function dragMove(e) {
    if (D.id == null || D.id !== e.pointerId) return;
    const dx = e.clientX - D.sx, dy = e.clientY - D.sy;
    if (!D.moved && Math.hypot(dx, dy) < DRAG_PX) return;
    // cattura solo a trascinamento iniziato: un tocco semplice deve arrivare al pulsante sotto il dito
    if (!D.moved) { D.moved = true; bar.classList.add('drag'); try { bar.setPointerCapture(e.pointerId); } catch (_) {} }
    e.preventDefault(); place(D.ox + dx, D.oy + dy);
  }
  function act(t) {
    const b = t && t.closest && t.closest('[data-gh]'); if (!b || b.disabled || !bar.contains(b)) return;
    const a = b.dataset.gh;
    if (a === 'min') setMin(true); else if (a === 'open') setMin(false);
    else if (a === 'undo') undo(); else redo();
  }
  function dragEnd(e) {
    if (D.id == null || D.id !== e.pointerId || !bar) return;
    D.id = null; bar.classList.remove('drag');
    try { bar.releasePointerCapture(e.pointerId); } catch (_) {}
    D.eat = Date.now();
    if (D.moved) { savePos(); return; }
    /* tocco col dito: eseguo subito al rilascio. Chrome su Android a volte non manda il click
       se il tocco arriva appena dopo un trascinamento; il click che segue viene ignorato (D.eat) */
    if (e.type === 'pointerup' && e.pointerType !== 'mouse') { const el = document.elementFromPoint(e.clientX, e.clientY); act(el && bar.contains(el) ? el : (D.t && bar.contains(D.t) ? D.t : e.target)); } // r211: un avviso sopra il dito non fa perdere il tocco
    else D.eat = 0; // mouse/penna: lascio fare al click normale
  }
  // movimento e rilascio ascoltati su tutta la finestra: col mouse il puntatore esce subito dalla barra
  addEventListener('pointermove', dragMove, { passive: false });
  addEventListener('pointerup', dragEnd);
  addEventListener('pointercancel', dragEnd);
  addEventListener('resize', () => restoreBar());
  addEventListener('orientationchange', () => setTimeout(restoreBar, 250));
  /* AY r44: nascondi la toolbar quando un overlay/conferma è nel DOM (editor .plO, conferme, overlay allenamento): la conferma resta interamente visibile e cliccabile */
  const OV_SEL = '.plO,.pl-ov,.tr-ov,.xo,.dyO,.accS,.pmC,[data-bn-overlay]';
  function syncOv() { if (document.body) document.body.classList.toggle('ghOv', !!document.querySelector(OV_SEL)); }
  if (typeof MutationObserver !== 'undefined') { let ovT = null; new MutationObserver(() => { clearTimeout(ovT); ovT = setTimeout(syncOv, 30); }).observe(document.documentElement, { childList: true, subtree: true }); }
  function paint() {
    syncOv();
    const b = ensureBar(); if (!b) return;
    const u = b.querySelector('[data-gh="undo"]'), r = b.querySelector('[data-gh="redo"]');
    if (!u || !r) return;
    u.disabled = !canUndo(); r.disabled = !canRedo(); b.style.display = ''; // r210: sempre visibile (pulsanti spenti se non c'è niente), richiesta di Davide 18/12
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
