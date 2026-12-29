/* Barra di navigazione: posizione a scelta (sinistra, destra, in basso) e a scomparsa con uno swipe o un tocco.
   Scelta di ogni utente: localStorage dcNav + profiles.prefs.nav. Vale su telefono, tablet e desktop. */
(function () {
  const DEF = { pos: null, hid: false }; // pos null = predefinita: sinistra su schermi larghi, in basso su telefono
  let S = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse(localStorage.getItem('dcNav') || '{}')); } catch (e) {}
  const wide = () => matchMedia('(min-width:901px)').matches;
  const pos = () => S.pos || (wide() ? 'l' : 'b');

  const st = document.createElement('style');
  st.textContent = `
.tabs,nav.side{transition:transform .25s ease}
.nvH{position:fixed;z-index:12;display:none;align-items:center;justify-content:center;background:var(--blk);color:var(--tx-onacc,#fff);border:0;box-shadow:0 4px 18px rgba(0,0,0,.28);cursor:pointer;touch-action:none}
.nvH::before{content:'';background:color-mix(in srgb,var(--blk) 38%,white);border-radius:3px}
body.nv-h .nvH{display:flex}
body.nv-h.nv-b .nvH{left:50%;bottom:0;transform:translateX(-50%);width:84px;height:26px;border-radius:14px 14px 0 0;padding-bottom:var(--sab)}
body.nv-h.nv-b .nvH::before{width:36px;height:4px}
body.nv-h.nv-l .nvH{left:0;top:50%;transform:translateY(-50%);width:26px;height:84px;border-radius:0 14px 14px 0}
body.nv-h.nv-r .nvH{right:0;top:50%;transform:translateY(-50%);width:26px;height:84px;border-radius:14px 0 0 14px}
body.nv-h.nv-l .nvH::before,body.nv-h.nv-r .nvH::before{width:4px;height:36px}
/* Il pulsante "Barra" resta SEMPRE visibile: fisso sul bordo della barra, fuori dallo scorrimento delle voci.
   Con "mostra tutto" le voci sono tante e la barra scorre: senza questo, il pulsante (ultimo in fila) finiva fuori vista. */
.tabs .nvCfg{color:var(--tx-onacc,color-mix(in srgb,var(--blk) 34%,white))}
.tabs .nvCfg{position:sticky;right:0;bottom:0;z-index:3;flex:0 0 auto;min-width:64px;background:var(--bar,var(--blk));box-shadow:-10px 0 14px -8px rgba(0,0,0,.55),0 -8px 14px -10px rgba(0,0,0,.55);border-left:1px solid color-mix(in srgb,var(--blk) 78%,white)}
nav.side{overflow-y:auto}
nav.side .nvCfg{margin-top:6px;position:sticky;bottom:0;z-index:3;background:var(--bar,var(--blk));box-shadow:0 -10px 16px -10px rgba(0,0,0,.6)}
.tabs{scrollbar-width:thin}
.nvP{position:fixed;z-index:70;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.3);padding:14px;width:min(300px,92vw);left:50%;top:50%;transform:translate(-50%,-50%)}
.nvP b{display:block;margin-bottom:8px}.nvP .g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
.nvP button{border:1.5px solid var(--line);background:var(--bg);border-radius:12px;padding:10px 6px;min-height:44px;font-weight:700;cursor:pointer}
.nvP button.on{border-color:var(--blu);background:var(--ice)}
.nvP .w{width:100%}.nvP p{margin:0 0 10px;font-size:13px;color:var(--mut)}
.nvBk{position:fixed;inset:0;z-index:69;background:rgba(11,13,18,.35)}
@media(min-width:901px){
 body.nv-r .app{grid-template-columns:minmax(0,1fr) 240px} body.nv-r nav.side{order:2}
 body.nv-b .app,body.nv-h .app{grid-template-columns:minmax(0,1fr)} body.nv-b nav.side,body.nv-h nav.side{display:none}
 body.nv-b .tabs{display:flex;position:fixed;left:0;right:0;bottom:0;background:var(--bar,var(--blk));padding:6px 4px;z-index:9;overflow-x:auto;justify-content:safe center}
 body.nv-b .tabs a{flex:0 0 84px;color:var(--tx-onacc,color-mix(in srgb,var(--blk) 34%,white));text-decoration:none;font-size:12px;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:10px;min-height:48px}
 body.nv-b .tabs a svg{width:21px;height:21px} body.nv-b .tabs a.on{color:var(--tx-onacc,#fff);background:var(--blu)}
 body.nv-h.nv-b .tabs{transform:translateY(110%)}
}
@media(max-width:900px){
 body.nv-l .tabs,body.nv-r .tabs{top:0;bottom:0;left:auto;right:auto;width:78px;flex-direction:column;overflow-x:hidden;overflow-y:auto;padding:calc(8px + env(safe-area-inset-top)) 4px calc(8px + var(--sab))}
 body.nv-l .tabs{left:0} body.nv-r .tabs{right:0}
 body.nv-l .tabs a,body.nv-r .tabs a{flex:0 0 auto;min-height:56px;text-align:center;line-height:1.15;white-space:normal;overflow-wrap:anywhere}
 body.nv-l:not(.nv-h) main{padding-left:92px} body.nv-r:not(.nv-h) main{padding-right:92px}
 body.nv-l:not(.nv-h) .accM{right:12px} body.nv-r:not(.nv-h) .accM{right:90px}
 body:not(.nv-b) main,body.nv-h main{padding-bottom:40px}
 body.nv-h.nv-b .tabs{transform:translateY(110%)} body.nv-h.nv-l .tabs{transform:translateX(-110%)} body.nv-h.nv-r .tabs{transform:translateX(110%)}
 body:not(.nv-b) #toast,body.nv-h #toast{bottom:24px}
}`;
  document.head.appendChild(st);

  function apply() {
    const b = document.body; if (!b) return;
    const p = pos();
    b.classList.remove('nv-l', 'nv-r', 'nv-b'); b.classList.add('nv-' + p); b.classList.toggle('nv-h', !!S.hid);
  }
  function save(remote = true) {
    localStorage.setItem('dcNav', JSON.stringify(S)); apply();
    const dc = window.DC; if (remote && dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { nav: S }); dc.prof.prefs = prefs; dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id).then(() => {}, () => {}); }
  }
  const setHid = h => { S.hid = !!h; save(); };
  window.NAVPOS = { set: p => { S.pos = p; S.hid = false; save(); }, hide: () => setHid(true), show: () => setHid(false), get: () => ({ pos: pos(), hid: !!S.hid }) };

  // swipe: verso il bordo nasconde, dal bordo verso il centro mostra
  function swipe(el, fn) {
    let x0 = 0, y0 = 0, on = false;
    el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; on = true; }, { passive: true });
    el.addEventListener('touchend', e => { if (!on) return; on = false; const t = e.changedTouches[0]; fn(t.clientX - x0, t.clientY - y0); }, { passive: true });
  }
  const T = 40;
  function init() {
    apply();
    const h = document.createElement('button'); h.type = 'button'; h.className = 'nvH'; h.setAttribute('aria-label', 'Mostra la barra di navigazione'); h.title = 'Mostra la barra';
    h.onclick = () => setHid(false);
    swipe(h, (dx, dy) => { const p = pos(); if ((p === 'b' && dy < -T / 2) || (p === 'l' && dx > T / 2) || (p === 'r' && dx < -T / 2)) setHid(false); });
    document.body.appendChild(h);
    ['tabs', 'side'].forEach(id => {
      const n = document.getElementById(id); if (!n) return;
      swipe(n, (dx, dy) => { const p = pos(); if ((p === 'b' && dy > T && Math.abs(dy) > Math.abs(dx)) || (p === 'l' && dx < -T && Math.abs(dx) > Math.abs(dy)) || (p === 'r' && dx > T && Math.abs(dx) > Math.abs(dy))) setHid(true); });
      const add = () => {
        if (n.querySelector('.nvCfg')) return;
        const a = document.createElement('a'); a.href = '#'; a.className = 'nvCfg'; a.setAttribute('role', 'button');
        a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/></svg>Barra';
        a.title = 'Modifica la barra: posizione e stile del menu'; a.setAttribute('aria-label', a.title); a.onclick = e => { e.preventDefault(); openCfg(); };
        n.appendChild(a); // sempre in fondo: con position:sticky resta ancorato e visibile anche con la barra piena
      };
      add(); new MutationObserver(add).observe(n, { childList: true });
    });
    addEventListener('resize', apply);
    addEventListener('dc-auth', () => { const p = window.DC && window.DC.prof; const r = p && p.prefs && p.prefs.nav; if (r && JSON.stringify(r) !== JSON.stringify(S)) { S = Object.assign({}, DEF, r); save(false); } });
  }
  function openCfg() {
    const bk = document.createElement('div'); bk.className = 'nvBk';
    const d = document.createElement('div'); d.className = 'nvP'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Barra di navigazione');
    const p = pos();
    d.innerHTML = `<b>Dove vuoi la barra?</b><div class="g">${[['l', '◧ Sinistra'], ['b', '⬓ In basso'], ['r', '◨ Destra']].map(([k, t]) => `<button type="button" data-p="${k}" class="${k === p ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p>Per nasconderla trascinala verso il bordo. Per riaprirla tocca o trascina la linguetta che resta sul bordo. Il pulsante "Barra" resta sempre visibile in fondo alla barra, anche con "mostra tutto".</p>
      <button type="button" class="w" data-h>Nascondi ora</button>`;
    const close = () => { bk.remove(); d.remove(); };
    bk.onclick = close;
    d.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { window.NAVPOS.set(b.dataset.p); close(); });
    d.querySelector('[data-h]').onclick = () => { setHid(true); close(); };
    document.body.append(bk, d);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
