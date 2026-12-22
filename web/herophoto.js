/* Home: al posto di avatar 3D, manichino e clone resta solo la foto della persona (foto del profilo). */
(function () {
  const css = document.createElement('style');
  css.textContent = '#stage .sttop,#stage .stbot,#stage #av,#stage #gbox,#hmAv,#mnAv3{display:none!important}' +
    '#stage{cursor:default;background:radial-gradient(ellipse 70% 60% at 50% 38%,#1d4e89 0%,#10243f 55%,#060a12 100%)!important;color:#fff}#hpBox{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px}' +
    '#hpImg{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}' +
    '#hpIni{width:132px;height:132px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:52px;font-weight:700;background:color-mix(in srgb,var(--cry,#1572E8) 35%,transparent);border:2px solid color-mix(in srgb,var(--cry,#1572E8) 70%,white)}' +
    '#hpBtn{position:absolute;left:16px;bottom:16px;z-index:2}#hpBox.empty #hpBtn{position:static}#hpBox p{margin:0;text-align:center;opacity:.85;font-size:14px;max-width:280px}';
  document.head.appendChild(css);
  const dc = () => window.DC || {};
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  let last = null;
  async function draw() {
    const cvb = document.getElementById('cvb'); if (!cvb) return;
    let box = document.getElementById('hpBox');
    if (!box) { box = document.createElement('div'); box.id = 'hpBox'; cvb.appendChild(box); }
    const { sb, prof } = dc(); const path = prof && prof.avatar_path;
    let url = null;
    if (path && sb) { try { const { data } = await sb.storage.from(prof.role === 'pro' ? 'media' : 'files').createSignedUrl(path, 3600); url = data && data.signedUrl; } catch (e) {} }
    const av = prof && prof.role !== 'pro' ? String((prof.prefs || {}).av || '') : '';
    const pre = av.startsWith('p:') && window.CLX && (CLX.presets || []).find(p => p[0] === av.slice(2));
    if (pre) url = null;
    const key = (url ? path : '') + '|' + (prof && prof.name) + '|' + av;
    if (key === last && box.childElementCount) return; last = key;
    box.className = url ? '' : 'empty';
    box.innerHTML = url
      ? '<img id="hpImg" alt="La tua foto: tocca per cambiarla nel profilo" role="button" tabindex="0" style="cursor:pointer">' // segnalazione #16: niente pulsante "Cambia foto" in dashboard, la foto si cambia dal profilo (o toccandola)
      : '<div id="hpIni"></div><p>Aggiungi una tua foto: la vedi qui e nel tuo profilo.</p><button type="button" class="btn lt" id="hpBtn">Aggiungi la tua foto</button>';
    if (url) box.querySelector('#hpImg').src = url;
    else { const i = box.querySelector('#hpIni'); if (pre) { i.textContent = pre[1]; i.style.background = pre[2]; i.style.fontSize = '72px'; box.querySelector('p').textContent = 'Hai scelto un\'icona. Puoi cambiarla o mettere una tua foto.'; box.querySelector('#hpBtn').textContent = 'Cambia foto o icona'; } else i.textContent = ini(prof && prof.name); }
    const go = () => { if (window.openProfile) window.openProfile(); };
    const btn = box.querySelector('#hpBtn') || box.querySelector('#hpImg'); btn.onclick = go; btn.onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  addEventListener('dc-auth', () => { last = null; draw(); });
  addEventListener('dc-photo', () => { last = null; draw(); });
  addEventListener('hashchange', () => { if (location.hash === '#oggi' || location.hash === '') draw(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', draw); else draw();
  window.HEROPHOTO = { draw };
})();
