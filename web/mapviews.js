/* Mappa strategica in tre viste, scelta con un clic (coach e cliente):
   1) Timeline (quella di sempre)  2) Percorso 3D in prima persona: scorri e cammini dentro il percorso
   3) Plancia dall'alto: territori delle fasi, tappe, verifiche, obiettivo, pedina "sei qui".
   Legge i dati da window.MAPAPI (app.js). Scelta salvata in localStorage mapView. */
(function () {
  const out = document.getElementById('mOut'); if (!out) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const rcN = n => parseInt((window.TH ? window.TH.rc('#' + n.toString(16).padStart(6, '0')) : '#' + n.toString(16).padStart(6, '0')).slice(1), 16);
  const rc = c => (window.TH ? window.TH.rc(c) : c), RC = s => (window.TH ? window.TH.recolor(s) : s);
  const FRC = { all: ['#0b4fb0', '#1572e8'], ali: ['#1572e8', '#5fb4ff'], int: ['#1d2636', '#56657e'], vita: ['#3d8fd6', '#9fd0ff'] };
  const FRS = { all: 'Allenamento', ali: 'Alimentazione', int: 'Integrazione', vita: 'Stile di vita' };
  let view = localStorage.getItem('mapView') || 'tl', sig = '', three = null;

  const st = document.createElement('style');
  st.textContent = `
.mvSw{margin:16px 0 0}.mvSw button{display:inline-flex;align-items:center;gap:6px}
#mOut.mv-x>.c:first-child{display:none}
.mvBox{margin-top:12px;border-radius:18px;overflow:hidden;border:1px solid var(--line);position:relative;background:var(--ice)}
.mv3{height:min(68vh,560px);position:relative;touch-action:none;user-select:none}
.mv3 canvas{display:block;width:100%;height:100%;cursor:grab}
.mvHud{position:absolute;left:12px;top:12px;right:12px;display:flex;justify-content:space-between;gap:10px;pointer-events:none;flex-wrap:wrap}
.mvHud div{background:rgba(11,13,18,.78);color:#fff;border-radius:12px;padding:8px 12px;font-size:13px;line-height:1.35;max-width:72%}
.mvHud b{display:block;font-size:15px}
.mvCtl{display:flex;gap:8px;align-items:center;padding:10px 12px;background:var(--bg);border-top:1px solid var(--line);flex-wrap:wrap}
.mvCtl input{flex:1 1 160px;accent-color:var(--blu)}
.mvCtl button{border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:6px 12px;min-height:40px;font-weight:700;cursor:pointer}
.mvTip{font-size:12px;color:var(--mut);padding:0 12px 10px;background:var(--bg)}
.mvB{overflow:auto;-webkit-overflow-scrolling:touch;background:var(--ice2)}
.mvB svg{display:block;min-width:960px;width:100%;height:auto}
.mvB .rg{cursor:pointer}.mvB .rg:hover .bl{filter:brightness(1.04)}
.mvB text{font-family:"Plus Jakarta Sans",system-ui,sans-serif}
@media(prefers-reduced-motion:reduce){.mvB .pw{animation:none!important}}`;
  document.head.appendChild(st);

  const sw = document.createElement('div'); sw.className = 'nseg mvSw'; sw.setAttribute('role', 'tablist'); sw.setAttribute('aria-label', 'Vista della mappa');
  sw.innerHTML = [['tl', '▤ Timeline'], ['3d', '⛰ Percorso 3D'], ['bd', '🗺 Plancia']].map(([k, t]) => `<button type="button" role="tab" data-v="${k}">${t}</button>`).join('');
  const box = document.createElement('div'); box.className = 'mvBox'; box.hidden = true;
  out.before(sw); out.before(box);
  sw.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; localStorage.setItem('mapView', view); sig = ''; render(); };

  function data() {
    const A = window.MAPAPI; const M = A && A.get(); if (!M || !M.phases) return null;
    const st0 = new Date(M.start + 'T12:00'), N = M.weeks, now = (Date.now() - st0) / (7 * 864e5);
    const dOf = w => new Date(+st0 + w * 7 * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    const stat = p => now >= p.w1 ? 'done' : now >= p.w0 ? 'now' : 'fut';
    const tp = [{ w: 0, l: 'Esami e test iniziali', k: 'big' }];
    M.phases.forEach((p, i) => { for (let w = p.w0 + 4; w < p.w1 - 1; w += 4) tp.push({ w, l: 'Check-in mensile', k: 'sm', ph: i }); if (i < M.phases.length - 1) tp.push({ w: p.w1, l: `Verifica dati: si decide la fase ${p.n + 1}`, k: 'big', ph: i + 1 }); });
    return { M, N, now, dOf, stat, tp, goal: (A.goals || {})[M.goal] || 'Obiettivo' };
  }
  const openPh = i => { window.MAPAPI.open(i); const t = out.querySelector('.ptabs'); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  function render() {
    const D = data();
    sw.hidden = !D; sw.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === view); b.setAttribute('aria-selected', b.dataset.v === view); });
    out.classList.toggle('mv-x', !!D && view !== 'tl');
    if (!D || view === 'tl') { stop3(); box.hidden = true; box.innerHTML = ''; sig = ''; return; }
    const s = view + (window.TH ? window.TH.key() : '') + JSON.stringify([D.M.start, D.M.weeks, D.M.phases.map(p => [p.name, p.w0, p.w1, p.lab])]);
    if (s === sig) return; sig = s; box.hidden = false;
    if (view === '3d') walk(D); else { stop3(); board(D); }
  }
  addEventListener('dc-theme', () => { if (sig) render(); });
  new MutationObserver(() => render()).observe(out, { childList: true });
  addEventListener('hashchange', () => { if (location.hash !== '#mappa') stop3(); else if (view === '3d' && !three) { sig = ''; render(); } });

  /* ---------------- Plancia dall'alto ---------------- */
  function board(D) {
    const P = D.M.phases.length, W = Math.max(980, 150 + P * 230), H = 640;
    const cx = i => 150 + i * (W - 300) / Math.max(1, P - 1), cy = i => i % 2 ? 420 : 215;
    const blob = (x, y, r, seed) => { let d = ''; for (let k = 0; k <= 36; k++) { const a = k / 36 * Math.PI * 2, rr = r * (1 + .09 * Math.sin(a * 3 + seed) + .06 * Math.sin(a * 5 + seed * 2.3)) ; const px = x + Math.cos(a) * rr * 1.08, py = y + Math.sin(a) * rr * .86; d += (k ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1); } return d + 'Z'; };
    const fill = { done: '#cfe3fb', now: '#9fcbff', fut: '#f6f9fd' }, strk = { done: '#1572e8', now: '#0b4fb0', fut: '#9fb0c8' };
    // punti di ancoraggio della strada: inizio, centro di ogni fase, obiettivo
    // la strada entra in ogni territorio dal basso a sinistra ed esce in basso a destra, sotto le scritte
    const anc = []; D.M.phases.forEach((p, i) => { anc.push({ w: p.w0, x: cx(i) - 96, y: cy(i) + 74 }); anc.push({ w: p.w1, x: cx(i) + 96, y: cy(i) + 74 }); });
    const seg = (a, b) => { const mx = (a.x + b.x) / 2; return `M${a.x} ${a.y} C${mx} ${a.y + (b.y > a.y ? -60 : 60)} ${mx} ${b.y + (b.y > a.y ? 60 : -60)} ${b.x} ${b.y}`; };
    const segs = anc.slice(1).map((b, i) => seg(anc[i], b));
    const svgNS = 'http://www.w3.org/2000/svg';
    const meas = document.createElementNS(svgNS, 'svg'); meas.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden'; document.body.appendChild(meas);
    const pts = segs.map(d => { const e = document.createElementNS(svgNS, 'path'); e.setAttribute('d', d); meas.appendChild(e); return e; });
    const at = w => { w = Math.max(0, Math.min(D.N, w)); let i = anc.findIndex((a, k) => k > 0 && w <= a.w && anc[k - 1].w < a.w); if (i < 1) i = anc.length - 1; const a = anc[i - 1], b = anc[i], e = pts[i - 1], L = e.getTotalLength(), q = e.getPointAtLength(L * ((w - a.w) / Math.max(1e-6, b.w - a.w))); return { x: q.x, y: q.y }; };
    const tiles = []; for (let w = 1; w < D.N; w++) { if (D.tp.some(t => t.w === w)) continue; const q = at(w); tiles.push(`<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="6.5" fill="${w <= D.now ? '#1572e8' : '#fff'}" stroke="${w <= D.now ? '#0b4fb0' : '#9fb0c8'}" stroke-width="2"><title>Settimana ${w + 1} · ${D.dOf(w)}</title></circle>`); }
    const ms = D.tp.map(t => { const q = at(t.w), ok = t.w <= D.now;
      if (t.k === 'sm') return `<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})"><rect x="-8" y="-8" width="16" height="16" rx="3" fill="${ok ? '#1572e8' : '#fff'}" stroke="#0b4fb0" stroke-width="2" transform="rotate(45)"/><title>${esc(t.l)} · ${D.dOf(t.w)}</title></g>`;
      return `<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})"><path d="M-11 6 L-11 -12 L-7 -12 L-7 -8 L-2 -8 L-2 -12 L2 -12 L2 -8 L7 -8 L7 -12 L11 -12 L11 6 Z" fill="${ok ? '#0b4fb0' : '#fff'}" stroke="#0b0d12" stroke-width="1.8"/><rect x="-3" y="-1" width="6" height="7" fill="${ok ? '#9fd4ff' : '#c9d6e8'}"/><text y="24" text-anchor="middle" font-size="11" font-weight="700" fill="#0b0d12">${esc(t.w === 0 ? 'Partenza: esami' : 'Verifica')}</text><title>${esc(t.l)} · ${D.dOf(t.w)}</title></g>`; }).join('');
    const regions = D.M.phases.map((p, i) => { const s = D.stat(p), x = cx(i), y = cy(i), r = 104;
      const lines = ['all', 'ali', 'int', 'vita'].map((k, j) => `<g transform="translate(${x - 82} ${y + 4 + j * 17})"><circle r="5" cx="5" cy="-4" fill="${FRC[k][0]}"/><text x="15" font-size="11.5" fill="#1d2636"><tspan font-weight="700">${FRS[k]}:</tspan> ${esc(String(p.lab[k] || '').slice(0, 26))}</text></g>`).join('');
      return `<g class="rg" data-ph="${i}" role="button" tabindex="0" aria-label="Fase ${p.n}: ${esc(p.name)}">
        <path class="bl" d="${blob(x, y, r, i * 1.7 + 1)}" fill="${fill[s]}" stroke="${strk[s]}" stroke-width="${s === 'now' ? 3.5 : 2}" ${s === 'fut' ? 'stroke-dasharray="7 6"' : ''}/>
        <rect x="${x - 92}" y="${y - 72}" width="184" height="44" rx="10" fill="${s === 'fut' ? '#fff' : '#0b0d12'}" stroke="${strk[s]}" stroke-width="1.5"/>
        <text x="${x}" y="${y - 54}" text-anchor="middle" font-size="11" font-weight="700" fill="${s === 'fut' ? '#5b6b82' : '#9fd4ff'}">FASE ${p.n} · ${s === 'done' ? 'CONQUISTATA' : s === 'now' ? 'IN CORSO' : 'DA ESPLORARE'}</text>
        <text x="${x}" y="${y - 37}" text-anchor="middle" font-size="13.5" font-weight="800" fill="${s === 'fut' ? '#0b0d12' : '#fff'}">${esc(p.name.length > 24 ? p.name.slice(0, 23) + '…' : p.name)}</text>
        <text x="${x}" y="${y - 12}" text-anchor="middle" font-size="11" fill="#5b6b82">${D.dOf(p.w0)} → ${D.dOf(p.w1)} · ${p.w1 - p.w0} sett.</text>${lines}</g>`; }).join('');
    const me = at(Math.max(0, Math.min(D.N, D.now))), started = D.now >= 0;
    const deco = Array.from({ length: Math.round(W / 45) }, (_, k) => { const x = (k * 97.3) % (W - 40) + 20, y = (k * 211.7) % (H - 120) + 40; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l6 -11 l6 11 z" fill="#d7e6f7" opacity=".9"/>`; }).join('');
    box.innerHTML = `<div class="mvB"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Plancia del percorso vista dall'alto">
      <defs><pattern id="mvG" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#dbe7f5" stroke-width="1"/></pattern>
      <filter id="mvS" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".35"/></filter></defs>
      <rect width="${W}" height="${H}" fill="#f3f8fe"/><rect width="${W}" height="${H}" fill="url(#mvG)"/>${deco}
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="16" fill="none" stroke="#0b0d12" stroke-width="3"/><rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="12" fill="none" stroke="#1572e8" stroke-width="1.2"/>
      <g transform="translate(34 34)"><rect width="300" height="46" rx="10" fill="#0b0d12"/><text x="14" y="19" font-size="11" fill="#9fd4ff" font-weight="700">MAPPA DEL PERCORSO · ${D.N} SETTIMANE</text><text x="14" y="36" font-size="15" fill="#fff" font-weight="800">Scopo: ${esc(D.goal)}</text></g>
      ${(() => { const e = anc[anc.length - 1]; return `<path d="M${e.x} ${e.y} C${e.x + 40} ${e.y - 60} ${W - 120} 170 ${W - 70} 125" fill="none" stroke="#0b0d12" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`; })()}${segs.map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#0b0d12" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`).join('')}
      ${regions}${tiles.join('')}${ms}
      <g transform="translate(${W - 70} 95)"><circle r="30" fill="#0b0d12"/><path d="M-15 8 L-18 -10 L-8 -2 L0 -16 L8 -2 L18 -10 L15 8 Z" fill="#ffd166" stroke="#fff" stroke-width="1.5"/><text y="50" text-anchor="middle" font-size="12" font-weight="800" fill="#0b0d12">Obiettivo</text><text y="65" text-anchor="middle" font-size="11" fill="#5b6b82">${D.dOf(D.N)}</text></g>
      <g transform="translate(${W - 90} ${H - 90})" opacity=".85"><circle r="34" fill="#fff" stroke="#0b0d12" stroke-width="1.5"/><path d="M0 -28 L6 0 L0 28 L-6 0 Z" fill="#1572e8"/><path d="M-28 0 L0 -6 L28 0 L0 6 Z" fill="#9fb0c8"/><text y="-36" text-anchor="middle" font-size="11" font-weight="800">N</text></g>
      ${started ? `<g class="pw" transform="translate(${me.x.toFixed(1)} ${me.y.toFixed(1)})" filter="url(#mvS)"><ellipse cy="4" rx="13" ry="5" fill="rgba(11,13,18,.25)"/><path d="M-10 2 Q0 -6 10 2 L6 -18 Q0 -24 -6 -18 Z" fill="#1572e8" stroke="#0b0d12" stroke-width="1.5"/><circle cy="-26" r="8" fill="#1572e8" stroke="#0b0d12" stroke-width="1.5"/><g transform="translate(0 -44)"><rect x="-30" y="-12" width="60" height="20" rx="10" fill="#0b0d12"/><text y="3" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">Sei qui</text></g></g>` : ''}
      <g transform="translate(34 ${H - 44})" font-size="11.5" fill="#1d2636"><circle r="6" cx="6" fill="#1572e8"/><text x="18" y="4">Settimana fatta</text><circle r="6" cx="128" fill="#fff" stroke="#9fb0c8" stroke-width="2"/><text x="140" y="4">Da fare</text><rect x="210" y="-7" width="13" height="13" rx="2" fill="#fff" stroke="#0b4fb0" stroke-width="2" transform="rotate(45 216 0)"/><text x="232" y="4">Check-in</text><path d="M306 6 L306 -8 L310 -8 L310 -5 L314 -5 L314 -8 L318 -8 L318 6 Z" fill="#fff" stroke="#0b0d12" stroke-width="1.5"/><text x="326" y="4">Verifica: si decide la fase dopo</text></g>
    </svg></div><div class="mvTip">Tocca un territorio per aprire la fase con obiettivi, struttura e consigli. Su telefono scorri la plancia di lato.</div>`;
    meas.remove();
    if (window.TH && window.TH.key() !== '#1572e8#0b0d12') box.innerHTML = RC(box.innerHTML);
    box.querySelectorAll('.rg').forEach(g => { g.onclick = () => openPh(+g.dataset.ph); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPh(+g.dataset.ph); } }; });
    const sc = box.querySelector('.mvB'); if (sc && started) sc.scrollLeft = Math.max(0, me.x / W * sc.scrollWidth - sc.clientWidth / 2);
  }

  /* ---------------- Percorso 3D in prima persona ---------------- */
  function stop3() { if (!three) return; cancelAnimationFrame(three.raf); three.off(); try { three.R.dispose(); } catch (e) {} three = null; }
  function label(T, lines, opt = {}) {
    const w = opt.w || 512, h = opt.h || 256, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = rc(opt.bg || '#0b0d12'); const r = 28; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
    if (opt.bar) { g.fillStyle = rc(opt.bar); g.fillRect(0, 0, 18, h); }
    let y = 0; lines.forEach(([t, size, col, bold]) => { g.font = `${bold ? 800 : 500} ${size}px "Plus Jakarta Sans",system-ui,sans-serif`; g.fillStyle = rc(col || '#fff'); y += size * 1.25;
      const words = String(t).split(' '); let line = ''; const out = [];
      words.forEach(wd => { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > w - 70 && line) { out.push(line); line = wd; } else line = t2; }); out.push(line);
      out.slice(0, 3).forEach((l, k) => { if (k) y += size * 1.2; g.fillText(l, 40, y + 18); }); });
    const tx = new T.CanvasTexture(c); tx.anisotropy = 4; return tx;
  }
  function walk(D) {
    stop3();
    const T = window.THREE;
    if (!T) { box.innerHTML = '<p class="note" style="padding:16px">La vista 3D non è disponibile in questo browser.</p>'; return; }
    box.innerHTML = `<div class="mv3"><canvas aria-label="Percorso 3D: scorri per camminare lungo le fasi"></canvas><div class="mvHud"><div id="mvH1"></div><div id="mvH2"></div></div></div>
      <div class="mvCtl"><button type="button" data-g="-1" aria-label="Fase precedente">◀ Fase</button><input type="range" min="0" max="1000" value="0" aria-label="Posizione nel percorso"><button type="button" data-g="1" aria-label="Fase successiva">Fase ▶</button><button type="button" data-g="now">Vai a oggi</button></div>
      <div class="mvTip">Scorri con il dito in su o con la rotella per camminare avanti, in giù per tornare indietro. Tocca un cartello per aprire la fase.</div>`;
    const wrap = box.querySelector('.mv3'), cv = wrap.querySelector('canvas'), rng = box.querySelector('input[type=range]');
    let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { box.innerHTML = '<p class="note" style="padding:16px">Vista 3D non disponibile (WebGL spento).</p>'; return; }
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const sc = new T.Scene(), sky = new T.Color(rc('#dcebfb')); sc.background = sky; sc.fog = new T.Fog(sky, 18, 95);
    const cam = new T.PerspectiveCamera(62, 1, .1, 400);
    sc.add(new T.HemisphereLight(0xffffff, rcN(0xb9cde6), .95)); const sun = new T.DirectionalLight(0xffffff, .6); sun.position.set(20, 40, 10); sc.add(sun);
    const N = D.N, STEP = 7, pts = [];
    for (let w = -2; w <= N + 3; w++) pts.push(new T.Vector3(Math.sin(w * .55) * 7 + Math.sin(w * .21) * 5, Math.sin(w * .3) * .6, -w * STEP));
    const curve = new T.CatmullRomCurve3(pts);
    const U = w => (w + 2) / (N + 5); // settimana → posizione sulla curva
    const P = w => curve.getPointAt(Math.max(0, Math.min(1, U(w))));
    const side = (w, d) => { const u = Math.max(0, Math.min(1, U(w))), t = curve.getTangentAt(u); return P(w).add(new T.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(d)); };
    // terreno
    const gr = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshLambertMaterial({ color: rcN(0xd3e4f6) })); gr.rotation.x = -Math.PI / 2; gr.position.set(0, -.6, -N * STEP / 2); sc.add(gr);
    // strada: nastro con colori fatto/da fare
    const SEG = (N + 5) * 12, pos = [], col = [], idx = [], cDone = new T.Color(rc('#1572e8')), cFut = new T.Color(rc('#8a9bb4')), cNow = new T.Color(rc('#5fb4ff'));
    for (let i = 0; i <= SEG; i++) { const u = i / SEG, p = curve.getPointAt(u), t = curve.getTangentAt(u), n = new T.Vector3(-t.z, 0, t.x).normalize(), w = u * (N + 5) - 2;
      [1.7, -1.7].forEach(s => { pos.push(p.x + n.x * s, p.y - .45, p.z + n.z * s); const c = w <= D.now ? cDone : (w < D.now + 1 ? cNow : cFut); col.push(c.r, c.g, c.b); });
      if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); rg.setIndex(idx); rg.computeVertexNormals();
    sc.add(new T.Mesh(rg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
    // tacche delle settimane
    const tick = new T.MeshBasicMaterial({ color: 0xffffff });
    for (let w = 0; w <= N; w++) { const m = new T.Mesh(new T.BoxGeometry(3.4, .05, .25), tick); const p = P(w); m.position.set(p.x, p.y - .42, p.z); m.lookAt(P(w + .2).x, p.y - .42, P(w + .2).z); sc.add(m); }
    const clickable = [];
    const sign = (tx, wpx, hpx, at, rotY) => { const m = new T.Mesh(new T.PlaneGeometry(wpx, hpx), new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide })); m.position.copy(at); if (rotY != null) m.rotation.y = rotY; sc.add(m); return m; };
    const face = (from, w) => { const a = P(w - 2); return Math.atan2(a.x - from.x, a.z - from.z); };
    // porte delle fasi
    D.M.phases.forEach((p, i) => {
      const s = D.stat(p), c = s === 'done' ? rcN(0x1572e8) : s === 'now' ? rcN(0x0b4fb0) : rcN(0x9fb0c8), mat = new T.MeshLambertMaterial({ color: c });
      const L = side(p.w0, -3), Rr = side(p.w0, 3);
      [L, Rr].forEach(q => { const col = new T.Mesh(new T.CylinderGeometry(.28, .34, 6, 12), mat); col.position.set(q.x, q.y + 2.5, q.z); sc.add(col); });
      const mid = P(p.w0), beam = new T.Mesh(new T.BoxGeometry(6.8, .5, .5), mat); beam.position.set(mid.x, mid.y + 5.6, mid.z); beam.lookAt(Rr.x, mid.y + 5.6, Rr.z); beam.rotateY(Math.PI / 2); sc.add(beam);
      const tx = label(T, [[`FASE ${p.n} · ${s === 'done' ? 'COMPLETATA' : s === 'now' ? 'IN CORSO' : 'PREVISIONE'}`, 26, '#9fd4ff', 1], [p.name, 44, '#fff', 1], [`${D.dOf(p.w0)} → ${D.dOf(p.w1)} · ${p.w1 - p.w0} settimane`, 26, '#c9d6e8']]);
      const sg = sign(tx, 5.6, 2.8, new T.Vector3(mid.x, mid.y + 7.6, mid.z), face(mid, p.w0)); sg.userData.ph = i; clickable.push(sg);
      // cartelli dei quattro fronti lungo la fase
      ['all', 'ali', 'int', 'vita'].forEach((k, j) => {
        const w = p.w0 + (p.w1 - p.w0) * (j + 1) / 5, q = side(w, j % 2 ? -5 : 5);
        const post = new T.Mesh(new T.CylinderGeometry(.08, .08, 2.2, 8), new T.MeshLambertMaterial({ color: rcN(0x0b0d12) })); post.position.set(q.x, q.y + .6, q.z); sc.add(post);
        const ob = String((p.fr && p.fr[k] && p.fr[k].ob) || '');
        const t2 = label(T, [[FRS[k].toUpperCase(), 26, '#fff', 1], [p.lab[k] || '', 40, '#fff', 1], [ob.length > 90 ? ob.slice(0, 88) + '…' : ob, 22, '#e7f1fd']], { bg: FRC[k][0], bar: FRC[k][1] });
        const m = sign(t2, 3.4, 1.7, new T.Vector3(q.x, q.y + 2.3, q.z), face(q, w)); m.userData.ph = i; clickable.push(m);
      });
    });
    // tappe: check-in e verifiche
    D.tp.forEach(t => { const ok = t.w <= D.now, q = side(t.w, t.k === 'big' ? -2.6 : 2.4);
      const m = t.k === 'big' ? new T.Mesh(new T.OctahedronGeometry(.7), new T.MeshLambertMaterial({ color: ok ? rcN(0x1572e8) : 0xffffff, emissive: ok ? rcN(0x0b4fb0) : 0x000000, emissiveIntensity: .35 })) : new T.Mesh(new T.CylinderGeometry(.35, .35, 1.2, 16), new T.MeshLambertMaterial({ color: ok ? rcN(0x1572e8) : 0xffffff }));
      m.position.set(q.x, q.y + (t.k === 'big' ? 1.4 : .2), q.z); m.userData.spin = t.k === 'big'; sc.add(m);
      if (t.k === 'big') { const tx = label(T, [[t.l, 34, '#fff', 1], [D.dOf(t.w), 26, '#9fd4ff']], { w: 512, h: 160 }); sign(tx, 2.8, .9, new T.Vector3(q.x, q.y + 2.7, q.z), face(q, t.w)); } });
    // sei qui
    if (D.now >= 0 && D.now <= N) { const q = P(D.now); const ring = new T.Mesh(new T.TorusGeometry(1.4, .12, 10, 40), new T.MeshBasicMaterial({ color: rcN(0x5fb4ff) })); ring.rotation.x = Math.PI / 2; ring.position.set(q.x, q.y - .3, q.z); ring.userData.pulse = 1; sc.add(ring);
      const qs = side(D.now, 2.6); sign(label(T, [['SEI QUI', 40, '#fff', 1], ['Settimana ' + (Math.floor(D.now) + 1) + ' di ' + N, 26, '#9fd4ff']], { w: 512, h: 150 }), 2.2, .64, new T.Vector3(qs.x, qs.y + 1.2, qs.z), face(qs, D.now)); }
    // obiettivo finale
    { const q = P(N + .6), m = new T.MeshLambertMaterial({ color: rcN(0x0b0d12) });
      const base = new T.Mesh(new T.CylinderGeometry(1.6, 2, 1, 6), m); base.position.set(q.x, q.y, q.z); sc.add(base);
      const pole = new T.Mesh(new T.CylinderGeometry(.1, .1, 7, 8), m); pole.position.set(q.x, q.y + 4, q.z); sc.add(pole);
      const fl = new T.Mesh(new T.PlaneGeometry(2.6, 1.5), new T.MeshLambertMaterial({ color: rcN(0x1572e8), side: T.DoubleSide })); fl.position.set(q.x + 1.35, q.y + 6.6, q.z); fl.userData.flag = 1; sc.add(fl);
      sign(label(T, [['OBIETTIVO', 28, '#9fd4ff', 1], [D.goal, 46, '#fff', 1], [D.dOf(N), 26, '#c9d6e8']]), 5, 2.5, new T.Vector3(q.x, q.y + 9.4, q.z), face(q, N)); }
    // paesaggio: alberi stilizzati e cristalli ai lati
    const tm = new T.MeshLambertMaterial({ color: rcN(0xa9c9ec) }), tm2 = new T.MeshLambertMaterial({ color: rcN(0x7fb2e8) });
    for (let k = 0; k < (N + 5) * 5; k++) { const w = k / 5 - 2, d = (k % 2 ? 1 : -1) * (8 + (k * 7.31) % 14), q = side(w, d), h = 2 + (k * 3.7) % 4;
      const c = new T.Mesh(new T.ConeGeometry(.9 + (k % 3) * .3, h, 6), k % 3 ? tm : tm2); c.position.set(q.x, q.y + h / 2 - .5, q.z); sc.add(c); }
    // movimento
    let tW = Math.max(-1.5, Math.min(N, D.now >= 0 ? D.now - 1.6 : -1.5)), cW = tW - 1;
    const clamp = w => Math.max(-1.5, Math.min(N + .2, w));
    const setT = w => { tW = clamp(w); rng.value = Math.round((tW + 1.5) / (N + 1.7) * 1000); };
    setT(tW);
    const onWheel = e => { e.preventDefault(); setT(tW + e.deltaY * .006); };
    let ty = null, tx0 = null, moved = 0;
    const onTs = e => { ty = e.touches[0].clientY; tx0 = e.touches[0].clientX; moved = 0; };
    const onTm = e => { if (ty == null) return; e.preventDefault(); const y = e.touches[0].clientY, d = ty - y; ty = y; moved += Math.abs(d); setT(tW + d * .025); };
    const onTe = () => { ty = null; };
    let md = null; const onMd = e => { md = { y: e.clientY, x: e.clientX, m: 0 }; cv.style.cursor = 'grabbing'; };
    const onMm = e => { if (!md) return; const d = md.y - e.clientY; md.m += Math.abs(d); md.y = e.clientY; setT(tW + d * .02); };
    const onMu = () => { md && setTimeout(() => md = null, 0); cv.style.cursor = 'grab'; };
    const ray = new T.Raycaster(), v2 = new T.Vector2();
    const pick = (x, y) => { const r = cv.getBoundingClientRect(); v2.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(v2, cam); const h = ray.intersectObjects(clickable)[0]; if (h && h.distance < 60) openPh(h.object.userData.ph); };
    const onClick = e => { if (md && md.m > 6) return; pick(e.clientX, e.clientY); };
    const onKey = e => { if (location.hash !== '#mappa') return; if (e.key === 'ArrowUp') { setT(tW + .5); e.preventDefault(); } if (e.key === 'ArrowDown') { setT(tW - .5); e.preventDefault(); } };
    cv.addEventListener('wheel', onWheel, { passive: false }); cv.addEventListener('touchstart', onTs, { passive: true }); cv.addEventListener('touchmove', onTm, { passive: false }); cv.addEventListener('touchend', onTe);
    cv.addEventListener('mousedown', onMd); addEventListener('mousemove', onMm); addEventListener('mouseup', onMu); cv.addEventListener('click', onClick); addEventListener('keydown', onKey);
    rng.oninput = () => { tW = rng.value / 1000 * (N + 1.7) - 1.5; };
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = b.dataset.g, ph = D.M.phases;
      if (g === 'now') return setT(D.now - 1.6);
      const cur = ph.findIndex(p => tW + .9 >= p.w0 && tW + .9 < p.w1); const i = Math.max(0, Math.min(ph.length - 1, (cur < 0 ? (tW < 0 ? -1 : ph.length) : cur) + +g)); setT(ph[i].w0 - .5); });
    const h1 = box.querySelector('#mvH1'), h2 = box.querySelector('#mvH2');
    const hud = () => { const w = cW + 1.1, p = D.M.phases.find(q => w >= q.w0 && w < q.w1) || (w < 0 ? D.M.phases[0] : D.M.phases[D.M.phases.length - 1]);
      h1.innerHTML = `<b>Fase ${p.n}: ${esc(p.name)}</b>Settimana ${Math.max(1, Math.min(N, Math.floor(w) + 1))} di ${N} · ${D.dOf(Math.max(0, w))}`;
      h2.innerHTML = w <= D.now ? 'Strada già percorsa' : w < D.now + 1 ? 'Sei qui' : 'Previsione: si conferma con i dati'; };
    const size = () => { const r = wrap.getBoundingClientRect(); R.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(size); ro.observe(wrap); size();
    let last = 0, lastHud = '';
    const loop = t => { three.raf = requestAnimationFrame(loop);
      if (document.hidden || !wrap.isConnected) return;
      const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
      cW += (tW - cW) * Math.min(1, dt * 4);
      const p = P(cW), a = P(cW + 1.4); cam.position.set(p.x, p.y + 1.7 + Math.sin(cW * 6) * .04, p.z); cam.lookAt(a.x, a.y + 1.4, a.z);
      sc.traverse(o => { if (o.userData.spin) o.rotation.y += dt * 1.2; if (o.userData.pulse) { const s = 1 + Math.sin(t / 300) * .12; o.scale.set(s, s, s); } if (o.userData.flag) o.rotation.y = Math.sin(t / 500) * .25; });
      R.render(sc, cam); const k = Math.round(cW * 4); if (k !== lastHud) { lastHud = k; hud(); } };
    three = { R, raf: requestAnimationFrame(loop), off: () => { ro.disconnect(); removeEventListener('mousemove', onMm); removeEventListener('mouseup', onMu); removeEventListener('keydown', onKey); sc.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); } };
    hud();
  }
  render();
})();
