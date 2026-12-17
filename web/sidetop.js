/* Scorciatoie Messaggi/Notifiche all'apice della barra laterale sinistra,
   computer/tablet, solo professionista (Davide, 2026-12-17, stile CoachPlus).
   Icone subito sotto il logo, sempre visibili senza scorrere il menu, badge
   reali NB.count (assenti se 0). Sono scorciatoie aggiuntive: le voci nei
   gruppi restano. Mobile pro (mobtop.js) e lato cliente invariati. */
(() => {
  const isPro = () => { const p = (window.DC || {}).prof; return !!(p && p.role === 'pro'); };
  const cnt = k => { try { return window.NB ? NB.count(k) : 0; } catch (e) { return 0; } };
  const st = document.createElement('style');
  st.textContent = `
#sideTop{display:flex;gap:8px;padding:2px 2px 12px}
#sideTop a{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:8px;
 min-height:44px;padding:10px 6px;border-radius:11px;background:rgba(255,255,255,.12);
 color:#fff;text-decoration:none;font-weight:700;font-size:14px}
#sideTop a:hover{background:rgba(255,255,255,.2)}
#sideTop a.on{background:var(--blu)}
#sideTop .stB{position:absolute;top:-5px;right:-3px;background:#e53935;color:#fff;font-size:11px;
 font-weight:800;line-height:17px;min-width:17px;padding:0 4px;border-radius:99px;text-align:center}
@media (max-width:900px){#sideTop{display:none!important}}`;
  document.head.appendChild(st);
  function paint() {
    const side = document.getElementById('side'); if (!side) return;
    let row = document.getElementById('sideTop');
    if (!isPro()) { if (row) row.remove(); return; }
    if (!row || row.parentNode !== side) {
      row = document.createElement('div'); row.id = 'sideTop';
      row.innerHTML = `<a href="#messaggi" data-st="messaggi" aria-label="Messaggi">💬 Messaggi</a>
        <a href="#notifiche" data-st="notifiche" aria-label="Notifiche">🔔 Notifiche</a>`;
      const brand = side.querySelector('.brand');
      if (brand && brand.nextSibling) side.insertBefore(row, brand.nextSibling);
      else if (brand) side.appendChild(row);
      else side.insertBefore(row, side.firstChild);
    }
    const cur = location.hash.slice(1);
    row.querySelectorAll('a[data-st]').forEach(a => {
      const k = a.dataset.st, n = cnt(k);
      a.classList.toggle('on', cur === k);
      let b = a.querySelector('.stB');
      if (n > 0) { if (!b) { b = document.createElement('span'); b.className = 'stB'; a.appendChild(b); } b.textContent = n > 99 ? '99+' : n; }
      else if (b) b.remove();
    });
  }
  addEventListener('hashchange', paint);
  setInterval(paint, 2000);
  paint();
})();
