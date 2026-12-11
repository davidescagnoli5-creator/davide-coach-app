/* CHARTZOOM: zoom/pan generico per tutti i grafici dell'app (richiesta Davide 2026-12-11).
   Un solo meccanismo per ipnogramma, barre, linee, trend, circadiano e timeline:
   pizzico (touch), rotella (desktop), trascinamento per spostarsi, doppio tocco/click
   per zoom/reset, pulsanti + / − / ⤾ sempre visibili sul rettangolo del grafico.
   Lo zoom agisce sul dominio visibile: ogni renderer ridisegna solo la finestra
   visibile (assi ed etichette si riadattano), dati/colori/estetica invariati.
   Le funzioni di dominio (clampWin/zoomAt/panBy/ticks) sono pure e testabili in Node. */
(() => {
  /* ---------- dominio (puro) ---------- */
  const clampWin = (w, min, max, minSpan) => {
    const full = max - min, ms = Math.min(full, Math.max(0, minSpan || 0));
    let a = +w[0], b = +w[1];
    if (!isFinite(a) || !isFinite(b) || b <= a) return [min, max];
    let span = Math.min(full, Math.max(ms, b - a));
    a = Math.min(Math.max(a, min), max - span);
    return [a, a + span];
  };
  const zoomAt = (w, factor, anchor01, min, max, minSpan) => {
    const span = w[1] - w[0], c = w[0] + span * Math.min(1, Math.max(0, anchor01));
    const ns = span / factor;
    return clampWin([c - ns * Math.min(1, Math.max(0, anchor01)), c + ns * (1 - Math.min(1, Math.max(0, anchor01)))], min, max, minSpan);
  };
  const panBy = (w, delta, min, max, minSpan) => clampWin([w[0] + delta, w[1] + delta], min, max, minSpan);
  const ticks = (w, n) => { const out = []; if (n < 2) return [w[0]]; for (let i = 0; i < n; i++) out.push(w[0] + (w[1] - w[0]) * i / (n - 1)); return out; };
  const isFull = (w, min, max) => w[0] <= min + 1e-9 && w[1] >= max - 1e-9;

  const api = { clampWin, zoomAt, panBy, ticks, isFull };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof window === 'undefined') return;

  /* ---------- registro renderer ---------- */
  const R = {}, S = {};
  const winOf = k => S[k] || (R[k] ? [R[k].min, R[k].max] : [0, 1]);
  function reg(key, cfg) { R[key] = cfg; if (S[key]) S[key] = clampWin(S[key], cfg.min, cfg.max, cfg.minSpan); }
  function wrap(key, inner) {
    if (!R[key]) return inner;
    return `<div class="czW"><div class="czBtns" role="group" aria-label="Zoom grafico"><button type="button" data-czb="out" aria-label="Allontana">−</button><button type="button" data-czb="in" aria-label="Avvicina">+</button><button type="button" data-czb="reset" aria-label="Reimposta zoom">⤾</button></div><div class="cz" data-czk="${key}" tabindex="0" role="application" aria-label="Grafico zoomabile: pizzica o usa la rotella per zoomare, trascina per spostarti, doppio tocco per reimpostare">${inner}</div></div>`;
  }
  function setWin(key, w, el) {
    const cfg = R[key]; if (!cfg) return;
    S[key] = clampWin(w, cfg.min, cfg.max, cfg.minSpan);
    const host = el || document.querySelector(`[data-czk="${CSS.escape(key)}"]`);
    if (host) schedule(host, () => { host.innerHTML = cfg.render(S[key]); syncBtns(host); });
  }
  function syncBtns(host) {
    const w = host.closest('.czW'); if (!w) return; const key = host.dataset.czk, cfg = R[key]; if (!cfg) return;
    const full = isFull(winOf(key), cfg.min, cfg.max);
    w.querySelectorAll('[data-czb]').forEach(b => { if (b.dataset.czb === 'out' || b.dataset.czb === 'reset') b.disabled = full; });
  }
  let rafQ = new Map();
  function schedule(host, fn) {
    rafQ.set(host, fn);
    if (schedule._on) return; schedule._on = true;
    requestAnimationFrame(() => { schedule._on = false; const q = [...rafQ.values()]; rafQ.clear(); q.forEach(f => { try { f(); } catch (e) { console.error('[chartzoom]', e); } }); });
  }

  /* ---------- gesti ---------- */
  function attach(el) {
    if (!el || el._cz) return; el._cz = true;
    const key = el.dataset.czk;
    const frac = e => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))); };
    const P = new Map(); let g = null, lastTap = 0;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('[data-czb]')) return;
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      if (P.size === 1) g = { t: Date.now(), x0: e.clientX, y0: e.clientY, w0: winOf(key).slice(), moved: false, pinch: 0, N0: 0 };
      if (P.size === 2 && g) { const [a, b] = [...P.values()]; g.pinch = Math.hypot(a.x - b.x, a.y - b.y) || 1; g.N0 = g.w0[1] - g.w0[0]; g.moved = true; }
    });
    el.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId) || !g) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const cfg = R[key]; if (!cfg) return;
      if (P.size >= 2 && g.pinch) { const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y) || 1; const r = el.getBoundingClientRect(); const anchor = Math.min(1, Math.max(0, ((a.x + b.x) / 2 - r.left) / (r.width || 1))); setWin(key, zoomAt(g.w0, d / g.pinch, anchor, cfg.min, cfg.max, cfg.minSpan), el); return; }
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (!g.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) g.moved = true;
      if (g.moved && !g.pinch) { const r = el.getBoundingClientRect(); const span = g.w0[1] - g.w0[0]; setWin(key, panBy(g.w0, -dx / (r.width || 1) * span, cfg.min, cfg.max, cfg.minSpan), el); }
    });
    const up = e => {
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
      const cfg = R[key];
      if (g && !g.moved && P.size === 0 && cfg) {
        const now = Date.now();
        if (now - lastTap < 350) { lastTap = 0; const w = winOf(key); setWin(key, isFull(w, cfg.min, cfg.max) ? zoomAt(w, 2.2, frac(e), cfg.min, cfg.max, cfg.minSpan) : [cfg.min, cfg.max], el); }
        else { lastTap = now; if (cfg.onTap) cfg.onTap(frac(e), e, el); }
      }
      if (P.size === 0) g = null; else if (g) g.pinch = 0;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { const cfg = R[key]; if (!cfg) return; e.preventDefault(); setWin(key, zoomAt(winOf(key), e.deltaY < 0 ? 1.18 : 1 / 1.18, frac(e), cfg.min, cfg.max, cfg.minSpan), el); }, { passive: false });
    el.addEventListener('dblclick', e => { const cfg = R[key]; if (!cfg) return; e.preventDefault(); const w = winOf(key); setWin(key, isFull(w, cfg.min, cfg.max) ? zoomAt(w, 2.2, frac(e), cfg.min, cfg.max, cfg.minSpan) : [cfg.min, cfg.max], el); });
    el.addEventListener('keydown', e => {
      const cfg = R[key]; if (!cfg) return; const w = winOf(key), span = w[1] - w[0];
      if (e.key === '+' || e.key === '=') { e.preventDefault(); setWin(key, zoomAt(w, 1.3, .5, cfg.min, cfg.max, cfg.minSpan), el); }
      else if (e.key === '-') { e.preventDefault(); setWin(key, zoomAt(w, 1 / 1.3, .5, cfg.min, cfg.max, cfg.minSpan), el); }
      else if (e.key === '0') { e.preventDefault(); setWin(key, [cfg.min, cfg.max], el); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setWin(key, panBy(w, -span * .15, cfg.min, cfg.max, cfg.minSpan), el); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setWin(key, panBy(w, span * .15, cfg.min, cfg.max, cfg.minSpan), el); }
    });
    const wrapEl = el.closest('.czW');
    if (wrapEl && !wrapEl._czb) {
      wrapEl._czb = true;
      wrapEl.addEventListener('click', e => {
        const b = e.target.closest('[data-czb]'); if (!b) return; const cfg = R[key]; if (!cfg) return; const w = winOf(key);
        if (b.dataset.czb === 'in') setWin(key, zoomAt(w, 1.5, .5, cfg.min, cfg.max, cfg.minSpan), el);
        else if (b.dataset.czb === 'out') setWin(key, zoomAt(w, 1 / 1.5, .5, cfg.min, cfg.max, cfg.minSpan), el);
        else setWin(key, [cfg.min, cfg.max], el);
      });
    }
    syncBtns(el);
  }
  function scan(root) { (root || document).querySelectorAll('[data-czk]').forEach(attach); }
  /* aggancio automatico: ogni grafico inserito nel DOM viene collegato senza toccare i siti di rendering */
  if (typeof MutationObserver !== 'undefined' && document.body) {
    let t = null;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => scan(document), 60); }).observe(document.body, { childList: true, subtree: true });
  }
  document.addEventListener('DOMContentLoaded', () => scan(document));
  if (document.readyState !== 'loading') scan(document);

  const st = document.createElement('style');
  st.textContent = `.czW{position:relative}.cz{touch-action:none;cursor:grab;outline-offset:2px}.cz:active{cursor:grabbing}.cz:focus-visible{outline:2px solid var(--blu,#1572e8)}
.czBtns{position:absolute;top:2px;right:2px;z-index:6;display:flex;gap:4px}
.czBtns button{width:28px;height:28px;border-radius:8px;border:1px solid var(--line,#d7dde6);background:var(--bg,#fff);color:inherit;font-size:15px;font-weight:800;line-height:1;cursor:pointer;opacity:.92;padding:0}
.czBtns button:disabled{opacity:.3;cursor:default}.czBtns button:active{transform:scale(.94)}`;
  (document.head || document.documentElement).appendChild(st);

  window.CHARTZOOM = Object.assign(api, { reg, wrap, scan, attach, winOf, setWin, reset: k => { const c = R[k]; if (c) setWin(k, [c.min, c.max]); } });
})();
