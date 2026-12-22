/* Zoom della mappa strategica in tutte le viste (come le statistiche: due dita, ctrl+rotella, tasti + e −).
   Timeline: più zoom = più dettaglio dentro le barre (obiettivi, poi tutte le sottosezioni della fase).
   Tocco su una barra (o su una fase): si apre un riquadro dentro la timeline, sotto la riga toccata, con tutte le sottosezioni
   aperte. Nessuno scorrimento verso le schede in basso. Secondo tocco sulla stessa barra o × lo chiude. */
(function () {
  const out = document.getElementById('mOut'); if (!out) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SEC = [['ob', 'Obiettivi'], ['st', 'Struttura'], ['co', 'Consigli pratici'], ['pr', 'Previsione strategica']];
  const Z = { tl: +localStorage.getItem('mapZtl') || 1, bd: +localStorage.getItem('mapZbd') || 1, '3d': 1 };
  const LIM = { tl: [.5, 6], bd: [.6, 3.5], '3d': [.4, 2.5] };
  const clamp = (k, v) => Math.max(LIM[k][0], Math.min(LIM[k][1], v));
  const st = document.createElement('style');
  st.textContent = `#v-mappa{max-width:100%;overflow-x:clip;box-sizing:border-box;overscroll-behavior-x:contain}
#v-mappa,#v-mappa *{touch-action:pan-x pan-y}
#v-mappa #mOut,#v-mappa .tl,#v-mappa .mvBox{max-width:100%;box-sizing:border-box}
#v-mappa .tl,#v-mappa .mvB{overscroll-behavior:contain}
#v-mappa .mv3,#v-mappa .mv3 *,#v-mappa canvas{touch-action:none}
#v-mappa input,#v-mappa textarea,#v-mappa select,#v-mappa [contenteditable]{touch-action:auto}
.mzb{display:inline-flex;align-items:center;gap:4px;background:var(--bg);border:1px solid var(--line);border-radius:99px;padding:3px;box-shadow:0 2px 8px rgba(11,13,18,.08)}
.mzb button{border:0;background:var(--ice);color:var(--ink);border-radius:99px;min-width:36px;height:34px;font-size:18px;font-weight:800;cursor:pointer;padding:0 10px}
.mzb button.fit{font-size:12.5px}.mzb span{min-width:46px;text-align:center;font-size:12.5px;font-weight:800;color:var(--mut);font-variant-numeric:tabular-nums}
.mzrow{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px}.mzrow .note{margin:0}
.mvBox .mzb{position:absolute;top:10px;right:10px;z-index:6}
.tl.z2 .tl-t.tg:not(.tst){height:96px}.tl.z2 .tph{height:74px}.tl.z3 .tl-t.tg:not(.tst){height:176px}.tl.z3 .tph{height:84px}
.tl.z2 .tb,.tl.z2 .tp{overflow:clip}.tl.z2 .tb{top:6px;bottom:6px;border-radius:14px;flex-direction:column;align-items:flex-start;justify-content:flex-start;padding:8px 12px;gap:3px}
.tl.z2 .tb>span{white-space:normal;line-height:1.2}.tl.z2 .tb svg{position:absolute;top:8px;right:8px}
.tb .tbx{position:relative;display:block;font-size:11.5px;font-weight:500;line-height:1.3;white-space:normal;text-align:left;opacity:.95;overflow:hidden}
.tl.z2 .tb .tbx{max-height:3.9em}.tl.z3 .tb .tbx{max-height:none}
.tb .tbs{display:block;position:relative;font-size:11px;line-height:1.25;font-weight:500;text-align:left;border-radius:8px;padding:3px 6px;margin-top:2px;background:rgba(255,255,255,.16);overflow:hidden;max-height:2.6em;cursor:pointer}
.tb.fut .tbs{background:color-mix(in srgb,var(--c1) 10%,transparent)}.tb .tbs b{font-weight:800}
.tl.z2 .tp{flex-direction:column;align-items:flex-start;justify-content:center;gap:2px}.tp small.tpx{font-size:11.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.tl.z2 .tb>span,.tl.z2 .tb .tbx,.tl.z2 .tb .tbs,.tl.z2 .tp>b,.tl.z2 .tp>span,.tl.z2 .tp .tpx{position:sticky;left:calc(var(--lb) + 10px);max-width:min(520px,calc(100% - 8px));box-sizing:border-box}
.mfr.mz-hl{box-shadow:0 0 0 3px var(--blu);transition:box-shadow .3s}
.mzP{position:sticky;left:0;z-index:7;width:var(--tlw,100%);box-sizing:border-box;border-bottom:1px solid var(--line);background:var(--ice2,#f5f9ff);padding:12px 14px;animation:mzIn .18s ease-out}
@keyframes mzIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.mzP .hd{display:flex;gap:10px;align-items:flex-start;margin-bottom:8px}.mzP .hd b{flex:1;font-size:15px;line-height:1.3}.mzP .hd small{display:block;color:var(--mut);font-weight:600;font-size:12.5px}
.mzP .x{border:0;background:var(--bg);border:1px solid var(--line);border-radius:99px;width:34px;height:34px;font-size:18px;cursor:pointer;flex:none}
.mzP .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}
.mzP .s{background:var(--bg);border:1px solid var(--line);border-left:4px solid var(--c1,var(--blu));border-radius:12px;padding:9px 11px;font-size:14px;line-height:1.45;white-space:pre-wrap}
.mzP .s h4{margin:0 0 4px;font-size:12.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--blu2,var(--blu))}.mzP .s.on{box-shadow:0 0 0 2px var(--blu)}
.mzP .fr{margin-top:10px}.mzP .fr:first-of-type{margin-top:0}.mzP .fr>b{display:block;font-size:13.5px;margin:0 0 6px}
.tb.mzOn,.tp.mzOn{outline:3px solid var(--blk,#0b0d12);outline-offset:1px;z-index:3}
@media(max-width:700px){.tl{--lb:92px}.tl.mTop{transform:none;box-shadow:none}.tl-l{font-size:11.5px;padding:0 6px}.tb{font-size:13px;padding:0 8px}.tp{font-size:12px;padding:0 6px}.tm{font-size:11px}.mzP{width:calc(100vw - 28px);max-width:calc(100vw - 28px);padding:12px}.mzP .g{grid-template-columns:1fr}.mzrow .note{font-size:12px;flex:1 1 150px}.mzb button{min-width:40px;height:40px}}`;
  document.head.appendChild(st);
  const bar = (k, label) => `<div class="mzb" data-mz="${k}" role="group" aria-label="Zoom ${label}"><button type="button" data-zd="-1" aria-label="Riduci">−</button><span>${Math.round(Z[k] * 100)}%</span><button type="button" data-zd="1" aria-label="Ingrandisci">+</button><button type="button" class="fit" data-zd="0">Adatta</button></div>`;
  const setTxt = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  const M = () => window.MAPAPI && window.MAPAPI.get();
  const txt = (m, i, f, s) => { const v = ((m.ed || {})[`${i}.${f}.${s}`]); const d = m.phases[i] && m.phases[i].fr && m.phases[i].fr[f] && m.phases[i].fr[f][s]; return String(v ?? d ?? '').replace(/\s+/g, ' ').trim(); };

  /* ---------- Timeline ---------- */
  function decorateTl() {
    const tl = out.querySelector('.tl'), m = M(); if (!tl || !m) return;
    if (!localStorage.getItem('mapZtl') && innerWidth <= 700) Z.tl = clamp('tl', Math.max(1.15, (tl.clientWidth - 92) / 240));
    const z = Z.tl, N = m.weeks, inn = tl.querySelector('.tl-in');
    if (inn) inn.style.minWidth = `max(100%, calc(var(--lb) + ${Math.round(N * 30 * z)}px))`;
    tl.classList.toggle('z2', z >= 1.8); tl.classList.toggle('z3', z >= 3.2);
    if (!out.querySelector('.mzrow')) { const r = document.createElement('div'); r.className = 'mzrow'; r.innerHTML = `<span class="note">Zoom: due dita, ctrl + rotella o i tasti. Più ingrandisci, più dettagli vedi dentro le fasi.</span>${bar('tl', 'timeline')}`; tl.before(r); }
    else setTxt(out.querySelector('.mzrow [data-mz] span'), Math.round(z * 100) + '%');
    const FR = (window.MAPAPI.fronts || []).map(f => f[0]);
    // barre dei fronti: righe dopo quella delle fasi, nell'ordine dei fronti
    const lanes = [...tl.querySelectorAll('.tl-r')].filter(r => r.querySelector('.tb'));
    lanes.forEach((row, fi) => row.querySelectorAll('.tb').forEach(b => {
      b.dataset.fr = FR[fi] || '';
      b.querySelectorAll('.tbx,.tbs').forEach(x => x.remove());
      if (z < 1.8) return;
      const i = +b.dataset.ph, f = FR[fi];
      if (z < 3.2) { const t = txt(m, i, f, 'ob'); if (t) b.insertAdjacentHTML('beforeend', `<small class="tbx">${esc(t.slice(0, 160))}</small>`); }
      else b.insertAdjacentHTML('beforeend', SEC.map(([k, l]) => { const t = txt(m, i, f, k); return t ? `<span class="tbs" data-sub="${k}"><b>${l}:</b> ${esc(t.slice(0, 120))}</span>` : ''; }).join(''));
    }));
    tl.querySelectorAll('.tp').forEach(b => { b.querySelectorAll('.tpx').forEach(x => x.remove()); if (z < 1.8) return; const p = m.phases[+b.dataset.ph]; if (p) b.insertAdjacentHTML('beforeend', `<small class="tpx">${p.w1 - p.w0} sett.${p.kcal ? ' · ' + Math.round(p.kcal) + ' kcal' : ''}${p.pr ? ' · proteine ' + p.pr + ' g' : ''}</small>`); });
    tl.style.setProperty('--tlw', tl.clientWidth + 'px');
    panel(tl, m, FR);
    if (!tl._mz) { tl._mz = 1; gestures(tl, 'tl'); }
  }
  /* riquadro aperto dentro la timeline */
  let openP = null; // {ph, f (fronte o '' per la fase intera), s (sottosezione toccata)}
  function secHtml(m, i, f, hi) {
    const L = SEC.map(([k, l]) => { const t = txt(m, i, f, k); return t ? `<div class="s${hi === k ? ' on' : ''}"><h4>${l}</h4>${esc(t)}</div>` : ''; }).join('');
    return L || '<p class="note" style="margin:0">Nessun dettaglio scritto per questa fase.</p>';
  }
  function panel(tl, m, FR) {
    tl.querySelectorAll('.mzP').forEach(x => x.remove()); tl.querySelectorAll('.mzOn').forEach(x => x.classList.remove('mzOn'));
    if (!openP) return; const i = openP.ph, p = m.phases[i]; if (!p) { openP = null; return; }
    const F = window.MAPAPI.fronts || []; let row, head, body;
    if (openP.f) {
      const fi = FR.indexOf(openP.f); const lanes = [...tl.querySelectorAll('.tl-r')].filter(r => r.querySelector('.tb')); row = lanes[fi]; if (!row) return;
      const b = row.querySelector(`.tb[data-ph="${i}"]`); if (b) b.classList.add('mzOn');
      head = `${esc((F[fi] || [])[1] || '')} · fase ${p.n}: ${esc((p.lab || {})[openP.f] || p.name)}`;
      body = `<div class="g" style="${b ? b.getAttribute('style').match(/--c1:[^;]+/)?.[0] + ';' : ''}">${secHtml(m, i, openP.f, openP.s)}</div>`;
    } else {
      row = [...tl.querySelectorAll('.tl-r')].find(r => r.querySelector('.tp')); if (!row) return;
      const b = row.querySelector(`.tp[data-ph="${i}"]`); if (b) b.classList.add('mzOn');
      head = `Fase ${p.n}: ${esc(p.name)}`;
      body = F.map(f => `<div class="fr"><b>${esc(f[1])}${p.lab && p.lab[f[0]] ? ' · ' + esc(p.lab[f[0]]) : ''}</b><div class="g">${secHtml(m, i, f[0])}</div></div>`).join('');
    }
    const d = document.createElement('div'); d.className = 'mzP'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Dettagli');
    d.innerHTML = `<div class="hd"><b>${head}<small>Settimane ${p.w0 + 1}-${p.w1} · ${p.w1 - p.w0} sett.</small></b><button type="button" class="x" data-mzx aria-label="Chiudi">×</button></div>${body}`;
    row.after(d);
  }
  function setTl(z, fx) {
    const tl = out.querySelector('.tl'); if (!tl) return;
    const lb = parseFloat(getComputedStyle(tl).getPropertyValue('--lb')) || 120, w0 = tl.scrollWidth - lb;
    const px = fx == null ? (tl.clientWidth - lb) / 2 : fx - tl.getBoundingClientRect().left - lb;
    const frac = (tl.scrollLeft + px) / Math.max(1, w0);
    Z.tl = clamp('tl', z); localStorage.setItem('mapZtl', Z.tl); decorateTl();
    const w1 = tl.scrollWidth - lb; tl.scrollLeft = Math.max(0, frac * w1 - px);
  }
  /* ---------- Plancia ---------- */
  function decorateBd() {
    const box = document.querySelector('.mvBox'); const sc = box && box.querySelector('.mvB'); const svg = sc && sc.querySelector('svg'); if (!svg) return;
    if (!box.querySelector('[data-mz]')) box.insertAdjacentHTML('afterbegin', bar('bd', 'plancia'));
    setTxt(box.querySelector('[data-mz] span'), Math.round(Z.bd * 100) + '%');
    const w = `max(100%, ${Math.round(Math.max(960, sc.clientWidth) * Z.bd)}px)`; if (svg.style.width !== w) { svg.style.width = w; svg.style.minWidth = '0'; }
    if (!sc._mz) { sc._mz = 1; gestures(sc, 'bd'); }
  }
  function setBd(z, fx, fy) {
    const sc = document.querySelector('.mvBox .mvB'); if (!sc) return;
    const r = sc.getBoundingClientRect(), px = fx == null ? sc.clientWidth / 2 : fx - r.left, py = fy == null ? sc.clientHeight / 2 : fy - r.top;
    const fxr = (sc.scrollLeft + px) / sc.scrollWidth, fyr = (sc.scrollTop + py) / sc.scrollHeight;
    Z.bd = clamp('bd', z); localStorage.setItem('mapZbd', Z.bd); decorateBd();
    sc.scrollLeft = fxr * sc.scrollWidth - px; sc.scrollTop = fyr * sc.scrollHeight - py;
  }
  /* ---------- Percorso 3D: zoom = campo visivo della camera ---------- */
  function decorate3d() {
    const box = document.querySelector('.mvBox'); const cv = box && box.querySelector('canvas'); if (!cv) return;
    if (!box.querySelector('[data-mz]')) box.insertAdjacentHTML('afterbegin', bar('3d', 'percorso 3D'));
    setTxt(box.querySelector('[data-mz] span'), Math.round(Z['3d'] * 100) + '%');
    if (!cv._mz) { cv._mz = 1; gestures(cv, '3d'); set3d(Z['3d']); }
  }
  function set3d(z) { Z['3d'] = clamp('3d', z); const c = window.MAPVIEW && window.MAPVIEW.cam(); if (c) { c.fov = 60 / Z['3d']; c.updateProjectionMatrix(); } setTxt(document.querySelector('.mvBox [data-mz="3d"] span'), Math.round(Z['3d'] * 100) + '%'); }
  const setZ = (k, z, x, y) => k === 'tl' ? setTl(z, x) : k === 'bd' ? setBd(z, x, y) : set3d(z);
  /* ---------- zoom pagina contenuto nella mappa (Davide 19/12) ----------
     Su smartphone il pinch deve ingrandire/ridurre solo timeline, plancia o percorso 3D.
     Fuori da queste superfici non deve ridurre l'intera pagina lasciando vuoto a destra:
     touch-action sopra esclude pinch-zoom del browser e qui blocchiamo gesture/touch a due dita.
     Dentro le superfici restano i gesti personalizzati qui sotto. */
  const mapView = document.getElementById('v-mappa');
  const zoomSurface = t => t && t.closest && t.closest('.tl,.mvBox');
  if (mapView) {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(type => mapView.addEventListener(type, e => { e.preventDefault(); e.stopPropagation(); }, { passive: false, capture: true }));
    mapView.addEventListener('touchmove', e => {
      if (e.touches.length > 1 && !zoomSurface(e.target)) { e.preventDefault(); e.stopPropagation(); }
    }, { passive: false, capture: true });
  }
  /* ---------- gesti: due dita e ctrl + rotella ---------- */
  function gestures(el, k) {
    el.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); e.stopPropagation(); setZ(k, Z[k] * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY); }, { passive: false });
    let p0 = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    el.addEventListener('touchstart', e => { if (e.touches.length === 2) p0 = { d: dist(e.touches), z: Z[k] }; }, { passive: true });
    el.addEventListener('touchmove', e => { if (!p0 || e.touches.length !== 2) return; e.preventDefault(); e.stopPropagation(); const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2, cy = (e.touches[0].clientY + e.touches[1].clientY) / 2; setZ(k, p0.z * dist(e.touches) / p0.d, cx, cy); }, { passive: false, capture: true });
    el.addEventListener('touchend', e => { if (e.touches.length < 2) p0 = null; }, { passive: true });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mz] [data-zd]'); if (!b) return;
    const k = b.closest('[data-mz]').dataset.mz, d = +b.dataset.zd;
    setZ(k, d === 0 ? 1 : Z[k] * (d > 0 ? 1.35 : 1 / 1.35));
  });
  /* ---------- tocco su una barra o fase: riquadro dentro la timeline ---------- */
  out.addEventListener('click', e => {
    if (e.target.closest('[data-mzx]')) { openP = null; e.stopPropagation(); const tl = out.querySelector('.tl'); if (tl) panel(tl, M(), (window.MAPAPI.fronts || []).map(f => f[0])); return; }
    const b = e.target.closest('.tb[data-ph],.tp[data-ph]'); if (!b || !out.querySelector('.tl')) return;
    const s = e.target.closest('[data-sub]'), ph = +b.dataset.ph, f = b.classList.contains('tb') ? (b.dataset.fr || '') : '';
    openP = openP && openP.ph === ph && openP.f === f && !s ? null : { ph, f, s: s ? s.dataset.sub : null };
    setTimeout(() => { const tl = out.querySelector('.tl'); if (tl && M()) panel(tl, M(), (window.MAPAPI.fronts || []).map(x => x[0])); }, 0);
  }, true);
  addEventListener('dc-mapdraw', () => decorateTl());
  const box = () => document.querySelector('.mvBox');
  new MutationObserver(() => { const b = box(); if (!b || b.hidden) return; if (b.querySelector('.mvB svg')) decorateBd(); else if (b.querySelector('canvas')) decorate3d(); }).observe(document.getElementById('v-mappa') || document.body, { childList: true, subtree: true });
  addEventListener('resize', () => { if (box() && !box().hidden && box().querySelector('.mvB svg')) decorateBd(); });
  decorateTl();
})();
