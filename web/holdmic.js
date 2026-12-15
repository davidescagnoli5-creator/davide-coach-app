/* Microfono come i vocali di WhatsApp, per i microfoni di dettatura (Genera piani con AI, Dave, campi dei piani).
   - Tocco breve: come prima (tocca per ascoltare, ritocca per fermare).
   - Tieni premuto: ascolta finché tieni il dito; rilasci = si ferma.
   - Mentre tieni premuto scorri in su: resta acceso senza tenere (bloccato); tocchi di nuovo per fermare.
   - Mentre tieni premuto scorri a sinistra: annulla, il testo detto sparisce.
   Il dito sul microfono non fa più scorrere la pagina né apre il menu del tasto premuto.
   window.HOLDMIC.wire(btn, { active(), start(), stop(), cancel(), held(on) }) */
(() => {
  if (window.HOLDMIC) return;
  const TAP_MS = 350, LOCK_PX = 60, CANCEL_PX = 110;
  const st = document.createElement('style');
  st.textContent = `.hmB{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.hmTip{position:fixed;z-index:2147483000;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;transform:translate(-50%,-100%);font:600 13px/1.25 system-ui,-apple-system,sans-serif}
.hmTip .lk{background:var(--bg,#fff);color:var(--ink,#0b1b2b);border:1.5px solid var(--line,#cfd8e3);border-radius:22px;padding:8px 10px;font-size:18px;line-height:1.1;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.18);transition:transform .12s}
.hmTip .tx{background:rgba(11,27,43,.88);color:#fff;border-radius:999px;padding:6px 12px;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.2)}
.hmTip.near .lk{transform:scale(1.18);border-color:var(--blu,#1572E8)}
.hmTip.cx .tx{background:#c62828}`;
  document.head.appendChild(st);

  let H = null, eat = null, tip = null;
  const place = (el, b) => { const r = b.getBoundingClientRect(), w = el.offsetWidth || 260, vw = document.documentElement.clientWidth || innerWidth; el.style.left = Math.min(Math.max(r.left + r.width / 2, w / 2 + 8), vw - w / 2 - 8) + 'px'; el.style.top = (r.top - 10) + 'px'; };
  const showTip = b => {
    hideTip(); tip = document.createElement('div'); tip.className = 'hmTip';
    tip.innerHTML = '<div class="lk">🔒<br>⬆</div><div class="tx">Scorri su per bloccare · ‹ annulla</div>';
    document.body.appendChild(tip); place(tip, b);
  };
  const hideTip = () => { if (tip) { tip.remove(); tip = null; } };
  const flash = (b, t) => { const s = document.createElement('div'); s.className = 'hmTip'; s.innerHTML = '<div class="tx">' + t + '</div>'; document.body.appendChild(s); place(s, b); setTimeout(() => s.remove(), 2200); };

  // il click che segue il dito non deve riattivare il vecchio comportamento a tocco (l'ho già gestito qui)
  addEventListener('click', e => { if (eat && eat.b.contains(e.target) && Date.now() - eat.t < 900) { e.preventDefault(); e.stopImmediatePropagation(); eat = null; } }, true);

  function wire(b, o) {
    if (!b || b._hm) return; b._hm = o; b.classList.add('hmB'); b.setAttribute('data-noelcolor', ''); // tenere premuto = vocale, non il menu colore
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('pointerdown', e => {
      if (H || b.disabled || (e.button != null && e.button > 0)) return;
      e.preventDefault(); // niente scorrimento, selezione o fuoco che sposta la pagina
      try { b.setPointerCapture(e.pointerId); } catch (x) {}
      eat = { b, t: Date.now() };
      if (o.active()) { H = { b, o, id: e.pointerId, stopTap: true }; return; } // già acceso (bloccato o a tocco): questo tocco lo ferma
      H = { b, o, id: e.pointerId, x: e.clientX, y: e.clientY, t0: Date.now(), locked: false };
      o.start();
      try { o.held && o.held(true); } catch (x) {}
      H.tipT = setTimeout(() => { if (H && H.b === b && !H.locked && !H.stopTap) showTip(b); }, 220);
    });
    b.addEventListener('pointermove', e => {
      if (!H || H.b !== b || e.pointerId !== H.id || H.stopTap || H.locked) return;
      const dy = H.y - e.clientY, dx = H.x - e.clientX;
      if (tip) { tip.classList.toggle('near', dy > LOCK_PX / 2); tip.classList.toggle('cx', dx > CANCEL_PX / 2); }
      if (dy > LOCK_PX) { H.locked = true; clearTimeout(H.tipT); hideTip(); try { o.held && o.held(false); } catch (x) {} b.classList.add('hmLk'); flash(b, '🔒 Bloccato: tocca il microfono per fermare'); return; }
      if (dx > CANCEL_PX) { const h = H; H = null; clearTimeout(h.tipT); hideTip(); try { o.held && o.held(false); } catch (x) {} o.cancel ? o.cancel() : o.stop(); flash(b, 'Annullato'); }
    });
    const up = (e, cancelled) => {
      if (!H || H.b !== b || e.pointerId !== H.id) return;
      const h = H; H = null; clearTimeout(h.tipT); hideTip(); eat = { b, t: Date.now() };
      if (h.stopTap) { b.classList.remove('hmLk'); if (o.active()) o.stop(); return; }
      try { o.held && o.held(false); } catch (x) {}
      if (h.locked) return; // resta acceso finché ritocchi
      if (cancelled) { if (o.active()) o.stop(); return; } // il telefono ha interrotto il gesto: fermo e tengo il testo
      if (Date.now() - h.t0 < TAP_MS) return; // tocco breve: resta acceso come prima, si ferma col prossimo tocco
      if (o.active()) o.stop(); // rilascio dopo averlo tenuto premuto
    };
    b.addEventListener('pointerup', e => up(e, false));
    b.addEventListener('pointercancel', e => up(e, true));
    b.addEventListener('lostpointercapture', e => { if (H && H.b === b && e.pointerId === H.id && !H.locked && !H.stopTap) up(e, true); });
  }
  window.HOLDMIC = { wire, held: () => !!(H && !H.locked && !H.stopTap) };
})();
