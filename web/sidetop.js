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
#sideTop{display:flex;gap:8px;padding:9px 6px 14px 2px}
#sideTop a{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:8px;
 min-height:44px;padding:10px 6px;border-radius:11px;background:rgba(255,255,255,.12);
 color:#fff;text-decoration:none;font-weight:700;font-size:14px}
#sideTop a:hover{background:rgba(255,255,255,.2)}
#sideTop a.on{background:var(--blu)}
#sideTop .stB{position:absolute;top:-8px;right:2px;z-index:3;background:#e53935;color:#fff;font-size:13px;
 font-weight:800;line-height:20px;min-width:20px;padding:0 5px;border-radius:99px;text-align:center;box-shadow:0 0 0 1.5px #fff}
#sideTop .stS{position:absolute;bottom:-7px;right:2px;z-index:3;background:#fff;color:#c62828;font-size:9px;
 font-weight:800;line-height:13px;min-width:13px;padding:0 3px;border-radius:99px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.3)}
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
      const k = a.dataset.st;
      const p = (() => { try { return window.NB && NB.pair ? NB.pair(k) : { big: cnt(k), small: 0 }; } catch (e) { return { big: cnt(k), small: 0 }; } })();
      a.classList.toggle('on', cur === k);
      let b = a.querySelector('.stB'), s = a.querySelector('.stS');
      if (p.big > 0) { if (!b) { b = document.createElement('span'); b.className = 'stB'; a.appendChild(b); } const t = p.big > 99 ? '99+' : String(p.big); if (b.textContent !== t) b.textContent = t; } /* r297al: riscrivere lo stesso numero ogni 2 s svegliava tutti gli osservatori della pagina */
      else if (b) b.remove();
      if (p.small > 0) { if (!s) { s = document.createElement('span'); s.className = 'stS'; a.appendChild(s); } const t = p.small > 99 ? '99+' : String(p.small); if (s.textContent !== t) s.textContent = t; }
      else if (s) s.remove();
    });
  }
  addEventListener('hashchange', paint);
  setInterval(paint, 2000); addEventListener('dc-nb', paint); // il numero cambia subito, senza aspettare il giro
  paint();
})();
