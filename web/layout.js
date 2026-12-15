/* Pagine personalizzabili: ogni utente (cliente o coach) sceglie quali riquadri vedere e in che ordine.
   Contenitori con data-lay="chiave", riquadri figli con data-sec="id" e data-sec-l="Nome". Bottone "Personalizza" in alto a destra della pagina.
   Scelte in localStorage dcLay + profiles.prefs.layout. Applicate anche dopo ogni nuovo disegno della pagina (MutationObserver). */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let L = {}; try { L = JSON.parse(localStorage.getItem('dcLay') || '{}'); } catch (e) {}
  const save = () => { localStorage.setItem('dcLay', JSON.stringify(L)); const d = window.DC;
    if (d && d.sb && d.me && d.prof) { const prefs = Object.assign({}, d.prof.prefs || {}, { layout: L }); d.prof.prefs = prefs; d.sb.from('profiles').update({ prefs }).eq('id', d.me.id).then(() => {}, () => {}); } };
  const secs = c => [...c.children].filter(x => x.dataset && x.dataset.sec);
  function apply(c) {
    const k = c.dataset.lay, cfg = L[k] || {}, S = secs(c); if (!S.length) return;
    const H = new Set(cfg.h || []); S.forEach(x => { const hid = H.has(x.dataset.sec); if (x.classList.contains('layH') !== hid) x.classList.toggle('layH', hid); });
    const O = cfg.o || []; if (!O.length) return;
    const pos = id => { const i = O.indexOf(id); return i < 0 ? 1e3 + S.findIndex(x => x.dataset.sec === id) : i; };
    const want = S.slice().sort((a, b) => pos(a.dataset.sec) - pos(b.dataset.sec));
    if (want.every((x, i) => x === S[i])) return;
    const slots = S.map(x => { const m = document.createComment('s'); c.insertBefore(m, x); return m; }); // posizioni originali dei riquadri
    want.forEach((x, i) => c.insertBefore(x, slots[i])); slots.forEach(m => m.remove());
  }
  const view = el => el.closest('.view') || el.closest('section') || document.body;
  function button(v) {
    if (v.querySelector(':scope > .layBtn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'layBtn'; b.textContent = '⚙ Personalizza'; b.title = 'Scegli cosa vedere in questa pagina e in che ordine';
    b.onclick = () => panel(v); v.prepend(b);
  }
  let busy = false, q = 0;
  function scan() { if (busy) return; busy = true; try { document.querySelectorAll('[data-lay]').forEach(c => { apply(c); if (secs(c).length) button(view(c)); }); } finally { busy = false; } }
  new MutationObserver(() => { if (busy) return; cancelAnimationFrame(q); q = requestAnimationFrame(scan); }).observe(document.body, { childList: true, subtree: true });
  function panel(v) {
    const o = document.createElement('div'); o.className = 'layO'; document.body.appendChild(o);
    const close = () => { o.remove(); };
    const draw = () => {
      const C = (v.matches && v.matches('[data-lay]') ? [v] : []).concat([...v.querySelectorAll('[data-lay]')]).filter(c => secs(c).length);
      o.innerHTML = `<div class="bx"><div class="hd"><h2>Personalizza la pagina</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        <p class="note">Togli la spunta per nascondere un riquadro, usa le frecce per cambiare l'ordine. Vale solo per te, su tutti i tuoi dispositivi.</p>
        ${C.map(c => `<div class="layG">${C.length > 1 && c.dataset.layL ? `<h3>${esc(c.dataset.layL)}</h3>` : ''}${secs(c).map((x, i, A) => `<div class="layR"><label><input type="checkbox" data-k="${esc(c.dataset.lay)}" data-s="${esc(x.dataset.sec)}" ${x.classList.contains('layH') ? '' : 'checked'}> ${esc(x.dataset.secL || x.dataset.sec)}</label>
          <button type="button" data-up="${esc(c.dataset.lay)}|${esc(x.dataset.sec)}" ${i ? '' : 'disabled'} aria-label="Sposta su">↑</button><button type="button" data-dn="${esc(c.dataset.lay)}|${esc(x.dataset.sec)}" ${i < A.length - 1 ? '' : 'disabled'} aria-label="Sposta giù">↓</button></div>`).join('')}</div>`).join('')}
        <div style="display:flex;gap:8px;margin-top:14px"><button type="button" class="btn ghost" data-rs>Ripristina</button><button type="button" class="btn" data-x style="flex:1">Fatto</button></div></div>`;
    };
    const cont = k => v.matches(`[data-lay="${CSS.escape(k)}"]`) ? v : v.querySelector(`[data-lay="${CSS.escape(k)}"]`);
    o.addEventListener('change', e => { const t = e.target; if (!t.dataset.k) return; const cfg = L[t.dataset.k] = L[t.dataset.k] || {}; const H = new Set(cfg.h || []);
      t.checked ? H.delete(t.dataset.s) : H.add(t.dataset.s); cfg.h = [...H]; save(); apply(cont(t.dataset.k)); });
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) return close();
      const b = e.target.closest('[data-up],[data-dn]'); if (b) { const [k, s] = (b.dataset.up || b.dataset.dn).split('|'), c = cont(k); const ids = secs(c).map(x => x.dataset.sec), i = ids.indexOf(s), j = i + (b.dataset.up ? -1 : 1);
        if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; (L[k] = L[k] || {}).o = ids; save(); apply(c); draw(); return; }
      if (e.target.closest('[data-rs]')) { [v, ...v.querySelectorAll('[data-lay]')].forEach(c => c.dataset && c.dataset.lay && delete L[c.dataset.lay]); save(); location.reload(); } });
    draw();
  }
  const st = document.createElement('style');
  st.textContent = `.layH{display:none!important}
.layBtn{display:block;margin:0 0 8px auto;width:max-content;position:relative;z-index:4;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer;min-height:34px}
@media(max-width:900px){.layBtn{margin-right:52px}}
.layO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:85;display:flex;align-items:flex-end;justify-content:center}
.layO .bx{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:520px;max-height:88vh;overflow:auto;padding:16px 16px 24px}
@media(min-width:700px){.layO{align-items:center}.layO .bx{border-radius:20px}}
.layO .hd{display:flex;justify-content:space-between;align-items:center}.layO h2{margin:0;font-size:19px}.layO h3{font-size:14px;margin:14px 0 4px;color:var(--blu2)}
.layO .x{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit}
.layR{display:flex;align-items:center;gap:6px;border-top:1px solid var(--line);padding:6px 0}.layR label{flex:1;display:flex;gap:8px;align-items:center;font-weight:600;cursor:pointer}
.layR input{width:20px;height:20px}.layR button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:10px;width:36px;height:36px;cursor:pointer;font-size:16px}.layR button:disabled{opacity:.3}`;
  document.head.appendChild(st);
  addEventListener('dc-auth', () => { const p = window.DC && window.DC.prof, r = p && p.prefs && p.prefs.layout; if (r && JSON.stringify(r) !== JSON.stringify(L)) { L = r; localStorage.setItem('dcLay', JSON.stringify(L)); scan(); } });
  /* un riquadro in cima alla sua pagina (es. Foto progressi in Dashboard) o di nuovo al suo posto */
  function first(k, s, on) {
    const c = document.querySelector(`[data-lay="${CSS.escape(k)}"]`); const ids = c ? secs(c).map(x => x.dataset.sec) : ((L[k] || {}).o || []).slice();
    const rest = ids.filter(x => x !== s); const cfg = L[k] = L[k] || {};
    if (on) cfg.o = [s, ...rest]; else { const def = ((c && c.dataset.layDef) || '').split(',').filter(Boolean); cfg.o = rest; if (cfg.o.length) { const i = Math.min(def.indexOf(s) < 0 ? 1 : def.indexOf(s), cfg.o.length); cfg.o.splice(i, 0, s); } }
    cfg.h = (cfg.h || []).filter(x => x !== s); save(); if (c) apply(c);
  }
  const isFirst = (k, s) => { const c = document.querySelector(`[data-lay="${CSS.escape(k)}"]`); const S = c ? secs(c).filter(x => !x.classList.contains('layH')) : []; return S.length ? S[0].dataset.sec === s : (((L[k] || {}).o || [])[0] === s); };
  window.LAYOUT = { apply: scan, first, isFirst };
  scan();
})();
