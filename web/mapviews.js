/* Mappa strategica in tre viste, scelta con un clic (coach e cliente), ordine Davide 23/12:
   1) Percorso 3D in prima persona (prima visione per entrambi): scorri e cammini dentro il percorso,
      cliccando una fase vedi caratterizzazione/specifiche e il tasto piano (roadmap.js)
   2) Timeline  3) Plancia dall'alto: territori delle fasi, tappe, verifiche, obiettivo, pedina "sei qui".
   Legge i dati da window.MAPAPI (app.js). Scelta salvata in localStorage mapView2
   (chiave nuova r294/r303: la vecchia scelta Timeline non ruba la prima visione 3D). */
(function () {
  const out = document.getElementById('mOut'); if (!out) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const rcN = n => parseInt((window.TH ? window.TH.rc('#' + n.toString(16).padStart(6, '0')) : '#' + n.toString(16).padStart(6, '0')).slice(1), 16);
  const rc = c => (window.TH ? window.TH.rc(c) : c), RC = s => (window.TH ? window.TH.recolor(s) : s);
  const FRC = { all: ['#0b4fb0', '#1572e8'], ali: ['#1572e8', '#5fb4ff'], int: ['#1d2636', '#56657e'], vita: ['#3d8fd6', '#9fd0ff'] };
  const FRS = { all: 'Allenamento', ali: 'Alimentazione', int: 'Integrazione', vita: 'Stile di vita' };
  let view = (window.ROADMAP ? ROADMAP.resolveView(localStorage.getItem(ROADMAP.VIEW_KEY)) : '3d'), sig = '', three = null;
  /* ---------------- Temi della mappa (preset + creati con l'AI) ---------------- */
  const MAPTH = {
    ice: { n: 'Ghiaccio', sky: ['#6fa8f0', '#eef6ff'], fog: '#dfeefc', g1: '#eef5fc', g2: '#c3d8ef', road: '#fbfdff', done: '#1572e8', now: '#5fb4ff', fut: '#9fb0c8', gate: '#e4f0fd', metal: .55, glow: '#5fb4ff', sign: '#0b0d12', signT: '#9fd4ff', ink: '#0b0d12', paper: '#f3f8fe', deco: 'crystal', part: 'snow', sun: '#ffffff', night: false },
    future: { n: 'Futuristico', sky: ['#04040c', '#1c1046'], fog: '#120a2c', g1: '#0b0a1c', g2: '#221a52', road: '#141032', done: '#00e5ff', now: '#ff2bd6', fut: '#4a4278', gate: '#1c1846', metal: .9, glow: '#00e5ff', sign: '#07061a', signT: '#00e5ff', ink: '#e8e6ff', paper: '#0d0b22', deco: 'pylon', part: 'spark', sun: '#a9a0ff', night: true },
    medieval: { n: 'Medievale', sky: ['#e99b52', '#fde6bd'], fog: '#f1d6a6', g1: '#8a9a52', g2: '#5f6f37', road: '#c9a46a', done: '#8b3a1e', now: '#e0a82e', fut: '#b9a582', gate: '#7a6a58', metal: .05, glow: '#ffbf47', sign: '#3b2a1a', signT: '#f3d9a4', ink: '#3b2a1a', paper: '#f1e3c2', deco: 'pine', part: 'leaves', sun: '#ffe2b0', night: false },
    nature: { n: 'Natura', sky: ['#3f97e0', '#dff1ff'], fog: '#d6ecf7', g1: '#7cc576', g2: '#3f8f4d', road: '#e2d3b2', done: '#2e7d32', now: '#ffb300', fut: '#a8a58c', gate: '#8d6e63', metal: .1, glow: '#ffd54f', sign: '#1f3322', signT: '#c8f2b5', ink: '#1f3322', paper: '#eef7e6', deco: 'tree', part: 'fireflies', sun: '#fff4d6', night: false }
  };
  const DECOS = ['crystal', 'pylon', 'pine', 'tree'], PARTS = ['snow', 'spark', 'leaves', 'fireflies'];
  const hx = v => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : null;
  function loadTheme() {
    let t = null; try { t = JSON.parse(localStorage.getItem('mapTheme') || 'null'); } catch (e) {}
    const p = window.DC && window.DC.prof && window.DC.prof.prefs && window.DC.prof.prefs.mapTheme; if (p) t = p;
    if (!t) return Object.assign({ key: 'ice' }, MAPTH.ice);
    if (t.key && MAPTH[t.key] && !t.custom) return Object.assign({ key: t.key }, MAPTH[t.key]);
    return Object.assign({ key: 'ai' }, MAPTH.ice, t);
  }
  let MT = loadTheme();
  // nel tema Ghiaccio i colori seguono la palette personale dell'utente
  const tc = c => (MT.key === 'ice' ? rc(c) : c);
  function saveTheme(t) {
    MT = t; const keep = t.key === 'ai' ? Object.assign({ custom: 1 }, t) : { key: t.key };
    localStorage.setItem('mapTheme', JSON.stringify(keep));
    const dc = window.DC; if (dc && dc.sb && dc.me && dc.prof) { dc.prof.prefs = Object.assign({}, dc.prof.prefs || {}, { mapTheme: keep }); dc.sb.from('profiles').update({ prefs: dc.prof.prefs }).eq('id', dc.me.id).then(() => {}, () => {}); }
    sig = ''; render();
  }
  addEventListener('dc-auth', () => { const n = loadTheme(); if (JSON.stringify(n) !== JSON.stringify(MT)) { MT = n; sig = ''; render(); } });
  function themePicker() {
    document.querySelectorAll('.mvTp').forEach(x => x.remove());
    const o = document.createElement('div'); o.className = 'mvTp';
    o.innerHTML = `<div class="mvTpB" role="dialog" aria-label="Tema della mappa"><b>Tema della mappa</b>
      <div class="mvTpL">${Object.entries(MAPTH).map(([k, t]) => `<button type="button" data-k="${k}" class="${MT.key === k ? 'on' : ''}"><i style="background:linear-gradient(135deg,${t.sky[0]},${t.g2} 60%,${t.done})"></i>${t.n}</button>`).join('')}${MT.key === 'ai' ? `<button type="button" class="on"><i style="background:linear-gradient(135deg,${MT.sky[0]},${MT.g2} 60%,${MT.done})"></i>${esc(MT.n || 'Creato con l\'AI')}</button>` : ''}</div>
      <label class="mvTpA">Crealo con l'AI<span><input id="mvTpP" maxlength="160" placeholder="es. vulcano al tramonto, foresta incantata, spazio"><button type="button" id="mvTpG">Genera</button></span></label>
      <div class="mvTpM" id="mvTpM"></div><div style="text-align:right"><button type="button" data-x>Chiudi</button></div></div>`;
    document.body.appendChild(o);
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return o.remove();
      const b = e.target.closest('[data-k]'); if (b) { saveTheme(Object.assign({ key: b.dataset.k }, MAPTH[b.dataset.k])); return o.remove(); }
      if (e.target.id === 'mvTpG') {
        const p = o.querySelector('#mvTpP').value.trim(), m = o.querySelector('#mvTpM'); if (!p) { m.textContent = 'Descrivi lo stile che vuoi.'; return; }
        e.target.disabled = true; m.textContent = 'Creo il tema…';
        try {
          let au = {}; try { const D = window.DC; if (D && D.sb) { const { data } = await D.sb.auth.getSession(); if (data.session) au = { authorization: 'Bearer ' + data.session.access_token }; } } catch (x) {}
          const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', ...au }, body: JSON.stringify({ mode: 'maptheme', prompt: p }) });
          const j = await r.json().catch(() => ({})); if (!r.ok || !hx(j.done)) throw new Error(j.error || 'risposta non valida');
          const t = Object.assign({}, MAPTH.ice, { key: 'ai', n: String(j.name || p).slice(0, 40) });
          ['fog', 'g1', 'g2', 'road', 'done', 'now', 'fut', 'gate', 'glow', 'sign', 'signT', 'ink', 'paper', 'sun'].forEach(k => { if (hx(j[k])) t[k] = hx(j[k]); });
          if (Array.isArray(j.sky) && hx(j.sky[0]) && hx(j.sky[1])) t.sky = [hx(j.sky[0]), hx(j.sky[1])];
          if (DECOS.includes(j.deco)) t.deco = j.deco; if (PARTS.includes(j.part)) t.part = j.part; t.night = !!j.night; t.metal = Math.max(0, Math.min(1, +j.metal || .3));
          saveTheme(t); o.remove();
        } catch (x) { m.textContent = 'Non riuscito: ' + (x.message || x); e.target.disabled = false; }
      }
    });
  }
  // Plancia: i colori di base diventano quelli del tema
  function boardColors(svg) {
    if (MT.key === 'ice') return RC(svg);
    const mix = (a, b, k) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const f = s => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k); return '#' + [16, 8, 0].map(s => f(s).toString(16).padStart(2, '0')).join(''); };
    const map = { '#f3f8fe': MT.paper, '#dbe7f5': mix(MT.paper, MT.ink, .1), '#d7e6f7': mix(MT.paper, MT.g2, .35), '#cfe3fb': mix(MT.paper, MT.done, .25), '#9fcbff': mix(MT.paper, MT.now, .55), '#f6f9fd': mix(MT.paper, '#ffffff', .4),
      '#1572e8': MT.done, '#0b4fb0': mix(MT.done, '#000000', .3), '#9fb0c8': MT.fut, '#0b0d12': MT.sign, '#9fd4ff': MT.signT, '#c9d6e8': mix(MT.signT, MT.sign, .3), '#1d2636': MT.ink, '#5b6b82': mix(MT.ink, MT.paper, .35), '#ffffff': mix('#ffffff', MT.paper, .15), '#fff': mix('#ffffff', MT.paper, .15) };
    return svg.replace(/#[0-9a-f]{6}\b|#fff\b/gi, c => map[c.toLowerCase()] || c);
  }

  const st = document.createElement('style');
  st.textContent = `
.mvSw{margin:16px 0 0}.mvSw button{display:inline-flex;align-items:center;gap:6px}
#mOut.mv-x>.c:first-child{display:none}
.mvBox{margin-top:12px;border-radius:18px;overflow:hidden;border:1px solid var(--line);position:relative;background:var(--ice)}
.mv3{height:min(68vh,560px);position:relative;touch-action:none;user-select:none}
.mv3 canvas{display:block;width:100%;height:100%;cursor:grab}
.mvHud{position:absolute;left:12px;top:12px;right:12px;display:flex;justify-content:space-between;gap:10px;pointer-events:none;flex-wrap:wrap}
.mvHud div{background:rgba(11,13,18,.78);color:var(--tx-onacc,#fff);border-radius:12px;padding:8px 12px;font-size:13px;line-height:1.35;max-width:72%}
.mvHud b{display:block;font-size:15px}
.mvCtl{display:flex;gap:8px;align-items:center;padding:10px 12px;background:var(--bg);border-top:1px solid var(--line);flex-wrap:wrap}
.mvCtl input{flex:1 1 160px;accent-color:var(--blu)}
.mvCtl button{border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:6px 12px;min-height:40px;font-weight:700;cursor:pointer}
.mvTip{font-size:12px;color:var(--mut);padding:0 12px 10px;background:var(--bg)}
.mvDir{display:inline-flex;border:1.5px solid var(--line);border-radius:999px;overflow:hidden}.mvDir button{border:0!important;border-radius:0!important;min-height:40px;padding:6px 12px;background:var(--bg);font-weight:700;cursor:pointer;color:inherit}.mvDir button.on{background:var(--blu);color:#fff}
.mvPh{position:absolute;inset:10px;z-index:8;background:color-mix(in srgb,var(--bg) 96%,transparent);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow:hidden;touch-action:pan-y;user-select:text;animation:mvIn .18s ease-out}
@keyframes mvIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
.mvPh .hd{display:flex;gap:8px;align-items:flex-start;padding:12px 14px;border-bottom:1px solid var(--line)}.mvPh .hd div{flex:1;min-width:0}.mvPh .hd h3{margin:0;font-size:18px}.mvPh .hd small{color:var(--mut);display:block;margin-top:2px}
.mvPh .hd button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;min-width:40px;min-height:40px;font-weight:800;cursor:pointer}
.mvPh .bd{overflow:auto;padding:10px 14px 14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;align-content:start}
.mvPh .fr{border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--bg)}.mvPh .fr h4{margin:0 0 4px;font-size:15px;display:flex;align-items:center;gap:6px}.mvPh .fr h4 i{width:10px;height:10px;border-radius:3px}
.mvPh details{border-top:1px solid var(--line);padding:6px 0}.mvPh details:first-of-type{border-top:0}.mvPh summary{cursor:pointer;font-weight:700;font-size:13px}.mvPh .tx{white-space:pre-wrap;font-size:13.5px;line-height:1.45;margin-top:4px}
.mvPh .tg{display:inline-block;font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--ice);color:var(--blu2);margin-left:6px}
.mvPh .ft{display:flex;gap:8px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--line)}.mvPh .ft button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;padding:6px 12px;min-height:40px;font-weight:700;cursor:pointer}.mvPh .ft .pri{background:var(--blu);color:#fff;border-color:var(--blu)}
.mvPh .meta{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;font-size:13px}.mvPh .meta span{background:var(--ice);border-radius:10px;padding:6px 10px}
@media(max-width:700px){.mvPh{position:fixed;inset:calc(8px + env(safe-area-inset-top,0px)) 8px calc(70px + var(--sab,0px)) 8px;z-index:90}.mvPh .bd{grid-template-columns:1fr}.mvPh .hd h3{font-size:16px}.mvPh .hd small{font-size:12px}}
.mvB{overflow:auto;-webkit-overflow-scrolling:touch;background:var(--ice2)}
.mvB svg{display:block;min-width:960px;width:100%;height:auto}
.mvB .rg{cursor:pointer}.mvB .rg:hover .bl{filter:brightness(1.04)}
.mvB text{font-family:"Plus Jakarta Sans",system-ui,sans-serif}
.mvThB{margin:16px 0 0 8px;vertical-align:top}
.mvOb{max-width:520px;max-height:calc(100vh - 28px);overflow:auto}.mvObN{font-size:13px;color:var(--mut);margin:0}
.mvObL{display:grid;gap:8px}.mvObI{display:flex;gap:8px;align-items:center;border:1px solid var(--line);border-left:4px solid #e5484d;border-radius:12px;padding:8px 10px}.mvObI.au{border-left-color:#f5a524}
.mvObI div{flex:1;min-width:0}.mvObI small{display:block;color:var(--mut);font-size:12px}.mvObI span{font-size:14px;font-weight:600}
.mvObI button,.mvObA .pri{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;min-height:40px;font-weight:700;cursor:pointer}.mvObA .pri{background:var(--blu);color:#fff;border-color:var(--blu)}
.mvObA{display:grid;gap:8px;border-top:1px solid var(--line);padding-top:10px}.mvObA label{display:grid;gap:4px;font-size:13px;font-weight:700}
.mvTop{position:absolute;inset:0;pointer-events:none;overflow:hidden}.mvTop>*{position:absolute;white-space:nowrap;pointer-events:auto;border:0;border-radius:10px;padding:4px 9px;font:700 12px/1.3 "Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.28);cursor:pointer;max-width:46%;overflow:hidden;text-overflow:ellipsis}
.mvTop .ph{background:#0b0d12;color:#fff}.mvTop .ph.done{background:var(--blu);color:#fff}.mvTop .ph.now{background:#fff;color:#0b0d12;outline:2px solid var(--blu)}.mvTop .ph small{display:block;font-weight:500;opacity:.8;font-size:11px}@media(max-width:600px){.mvTop>*{font-size:11px;padding:3px 7px;max-width:62%}.mvTop .ph small{display:none}}
.mvTop .ob{background:#e5484d;color:#fff}.mvTop .ob.au{background:#f5a524;color:#1a1200}.mvTop .me{background:#fff;color:#0b0d12;outline:2px solid #e5484d}.mvTop .gl{background:#ffd166;color:#1a1200}
.mvTp{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:70;display:flex;align-items:center;justify-content:center;padding:14px}
.mvTpB{background:var(--bg);color:var(--ink);border-radius:18px;padding:18px;max-width:460px;width:100%;display:grid;gap:12px}
.mvTpL{display:flex;flex-wrap:wrap;gap:8px}.mvTpL button,.mvTpB [data-x],#mvTpG{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:8px 12px;font-weight:700;cursor:pointer;display:inline-flex;gap:8px;align-items:center}
.mvTpL button.on{border-color:var(--blu);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu) 25%,transparent)}.mvTpL i{width:18px;height:18px;border-radius:50%;display:inline-block}
.mvTpA{display:grid;gap:6px;font-weight:700;font-size:14px}.mvTpA span{display:flex;gap:8px}.mvTpA input{flex:1;min-width:0}.mvTpM{font-size:13px;color:var(--mut)}
@media(prefers-reduced-motion:reduce){.mvB .pw{animation:none!important}}`;
  document.head.appendChild(st);

  const sw = document.createElement('div'); sw.className = 'nseg mvSw'; sw.setAttribute('role', 'tablist'); sw.setAttribute('aria-label', 'Vista della mappa');
  sw.innerHTML = (window.ROADMAP ? ROADMAP.VIEW_ORDER.map(v => [v.k, v.label]) : [['3d', '⛰ Percorso 3D'], ['tl', '▤ Timeline'], ['bd', '🗺 Plancia']]).map(([k, t]) => `<button type="button" role="tab" data-v="${k}">${t}</button>`).join('');
  const box = document.createElement('div'); box.className = 'mvBox'; box.hidden = true;
  const thb = document.createElement('button'); thb.type = 'button'; thb.className = 'chip mvThB'; thb.textContent = '🎨 Tema mappa'; thb.onclick = themePicker;
  const obb = document.createElement('button'); obb.type = 'button'; obb.className = 'chip mvThB'; obb.textContent = '🧱 Ostacoli'; obb.onclick = () => obstPanel();
  out.before(sw); sw.after(thb); thb.after(obb); out.before(box);
  const rmBox = document.createElement('div'); rmBox.className = 'rmBox'; rmBox.hidden = true; box.after(rmBox);
  /* Roadmap stratificata (roadmap.js): fasi numerate/datate, allenamento/alimentazione/
     integrazione numerati/datati con stato; cliente whitelist specifiche, tasto piano
     che cambia quando il coach assegna o scatta l'assegnazione programmata. */
  let RM = { key: '', html: '', strat: null, busy: false };
  const rmWho = () => isProU() ? (window.MAPWHO && window.MAPWHO()) : (window.DC && window.DC.me && window.DC.me.id);
  async function rmLoad(D) {
    if (!window.ROADMAP || !D) { rmBox.hidden = true; return; }
    const cid = rmWho(), sb = window.DC && window.DC.sb;
    const key = [cid, D.M.start, D.M.phases.length, isProU()].join('|');
    if (RM.key === key && RM.html) { rmBox.hidden = false; if (rmBox.innerHTML !== RM.html) rmBox.innerHTML = RM.html; return; }
    if (RM.busy) return; RM.busy = true;
    try {
      const { plans, schedules } = await ROADMAP.loadPlans(sb, cid, { coach: isProU() });
      const strat = ROADMAP.stratify({ clientId: cid, phases: ROADMAP.fromMap(D.M), plans, schedules });
      RM = { key, strat, busy: false, html: '<h2 style="margin:18px 0 10px">Roadmap completa</h2>' + ROADMAP.renderHTML(strat, { coach: isProU() }) };
      rmBox.hidden = false; rmBox.innerHTML = RM.html;
    } catch (e) { RM.busy = false; console.error('[roadmap]', e); }
  }
  const rmFocus = i => { const d = rmBox.querySelector('[data-rm-phase="' + (i + 1) + '"]'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  addEventListener('dc-plan', () => { RM.key = ''; render(); });
  addEventListener('dc-plan-schedule', () => { RM.key = ''; render(); });
  addEventListener('dc-map', () => { RM.key = ''; });
  sw.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; localStorage.setItem(window.ROADMAP ? ROADMAP.VIEW_KEY : 'mapView2', view); sig = ''; render(); };

  function data() {
    const A = window.MAPAPI; const M = A && A.get(); if (!M || !M.phases) return null;
    const st0 = new Date(M.start + 'T12:00'), N = M.weeks, now = (Date.now() - st0) / (7 * 864e5);
    const dOf = w => new Date(+st0 + w * 7 * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    const stat = p => now >= p.w1 ? 'done' : now >= p.w0 ? 'now' : 'fut';
    const tp = [{ w: 0, l: 'Esami e test iniziali', k: 'big' }];
    M.phases.forEach((p, i) => { for (let w = p.w0 + 4; w < p.w1 - 1; w += 4) tp.push({ w, l: 'Check-in mensile', k: 'sm', ph: i }); if (i < M.phases.length - 1) tp.push({ w: p.w1, l: `Verifica dati: si decide la fase ${p.n + 1}`, k: 'big', ph: i + 1 }); });
    return { M, N, now, dOf, stat, tp, goal: (A.goals || {})[M.goal] || 'Obiettivo' };
  }
  /* ---------------- Ostacoli: li mette il coach, oppure compaiono da soli se il cliente sta rallentando ----------------
     Dati nella mappa (tabella maps, campo data): obst = [{id, w, t, at}] messi dal coach; obstOff = {until} = proposta automatica
     eliminata dal coach (non ricompare fino a quella data). Solo il coach li gestisce: il cliente salva soltanto i suoi feedback. */
  const isProU = () => !!(window.DC && window.DC.prof && window.DC.prof.role === 'pro');
  const SLOW = { uid: null, at: 0, v: null, busy: false };
  const slowUid = () => (isProU() ? (window.MAPWHO && window.MAPWHO()) : (window.DC && window.DC.me && window.DC.me.id)) || null;
  async function slowCheck() {
    const uid = slowUid(), sb = window.DC && window.DC.sb;
    if (!uid || !sb) { if (SLOW.uid !== uid) { SLOW.uid = uid; SLOW.v = null; } return; }
    if (SLOW.busy || (SLOW.uid === uid && Date.now() - SLOW.at < 6e5)) return;
    SLOW.busy = true; if (SLOW.uid !== uid) SLOW.v = null; SLOW.uid = uid;
    try {
      const d56 = new Date(Date.now() - 56 * 864e5).toISOString();
      const [wl, fa] = await Promise.all([sb.from('workout_logs').select('done_at').eq('client_id', uid).gte('done_at', d56).limit(500), sb.from('form_assign').select('status,due_date,created_at').eq('client_id', uid).neq('status', 'done').limit(50)]);
      const why = [], now = Date.now(), ago = d => (now - new Date(d)) / 864e5;
      const L = (wl.data || []).map(r => ago(r.done_at)), rec = L.filter(a => a <= 14).length, base = L.filter(a => a > 14).length / 3;
      if (base >= 2 && rec <= base * .5) why.push(`${rec === 1 ? '1 allenamento' : rec + ' allenamenti'} nelle ultime 2 settimane (prima circa ${Math.round(base)})`);
      const late = (fa.data || []).filter(a => a.status !== 'done' && (a.due_date ? ago(a.due_date + 'T23:59') > 2 : ago(a.created_at) > 7));
      if (late.length) { const g = Math.round(Math.max(...late.map(a => ago(a.due_date ? a.due_date + 'T23:59' : a.created_at)))); why.push(late.length > 1 ? `${late.length} check-in in attesa (il più vecchio da ${g} giorni)` : `check-in in attesa da ${g} giorni`); }
      SLOW.v = why.length ? why : null;
    } catch (e) { SLOW.v = null; }
    SLOW.at = Date.now(); SLOW.busy = false;
    sig = ''; render();
    try { const A = window.MAPAPI; if (A && A.get() && view === 'tl') A.set(A.get(), true); } catch (e) {}
  }
  function obstList(M, now) {
    const L = (Array.isArray(M.obst) ? M.obst : []).filter(o => o && o.t).map(o => Object.assign({}, o, { w: Math.max(0, Math.min(M.weeks, +o.w || 0)) }));
    const off = M.obstOff && M.obstOff.until && Date.now() < new Date(M.obstOff.until).getTime();
    if (SLOW.v && SLOW.uid === slowUid() && !off && now >= 0 && now < M.weeks && !L.some(o => Math.abs(o.w - now) < 1.5))
      L.push({ id: 'auto', auto: 1, w: Math.min(M.weeks, Math.max(0, now) + .8), t: (isProU() ? 'Il cliente sta rallentando: ' : 'Stai rallentando: ') + SLOW.v.join(' e ') });
    return L.sort((a, b) => a.w - b.w);
  }
  window.MAPOBST = { list: () => { const A = window.MAPAPI, M = A && A.get(); if (!M || !M.start) return []; return obstList(M, (Date.now() - new Date(M.start + 'T12:00')) / (7 * 864e5)); }, manage: () => obstPanel() };
  function obstSave(fn) {
    const A = window.MAPAPI, M = A && A.get(); if (!M) return;
    const m = JSON.parse(JSON.stringify(M)); fn(m); A.set(m, true); dispatchEvent(new Event('dc-map')); sig = ''; render();
  }
  function obstPanel() {
    if (!isProU()) return; const D = data(); if (!D) return;
    document.querySelectorAll('.mvTp').forEach(x => x.remove());
    const o = document.createElement('div'); o.className = 'mvTp';
    const paint = () => { const D2 = data(); if (!D2) return o.remove(); const L = obstList(D2.M, D2.now), wNow = Math.max(0, Math.min(D2.N - 1, Math.floor(D2.now) + 1));
      o.innerHTML = `<div class="mvTpB mvOb" role="dialog" aria-label="Ostacoli sul percorso"><b>Ostacoli sul percorso</b>
        <p class="mvObN">Li vede anche il cliente, nel 3D, nella Plancia e nella Timeline. Compaiono solo se li metti tu oppure quando il cliente sta rallentando (allenamenti in calo o check-in in ritardo): in quel caso decidi tu se tenerli o eliminarli.</p>
        <div class="mvObL">${L.length ? L.map(x => `<div class="mvObI${x.auto ? ' au' : ''}"><div><small>${x.auto ? 'Proposto dal sistema' : 'Messo da te'} · settimana ${Math.floor(x.w) + 1} (${D2.dOf(Math.floor(x.w))})</small><span>${esc(x.t)}</span></div>${x.auto ? '<button type="button" data-ok>Tienilo</button>' : ''}<button type="button" data-del="${esc(x.id)}">Elimina</button></div>`).join('') : '<p class="mvObN" style="margin:0">Nessun ostacolo: il percorso è libero.</p>'}</div>
        <div class="mvObA"><b style="font-size:14px">Aggiungi un ostacolo</b><label>Settimana<select id="mvObW">${Array.from({ length: D2.N }, (_, k) => `<option value="${k}"${k === wNow ? ' selected' : ''}>Settimana ${k + 1} · ${D2.dOf(k)}</option>`).join('')}</select></label>
        <label>Cosa deve superare<input id="mvObT" maxlength="140" placeholder="es. Completa il check-in di fine mese"></label><button type="button" class="pri" data-add>Metti l'ostacolo</button></div>
        <div class="mvTpM" id="mvObM"></div><div style="text-align:right"><button type="button" data-x>Chiudi</button></div></div>`; };
    paint(); document.body.appendChild(o);
    o.addEventListener('click', e => {
      if (e.target === o || e.target.closest('[data-x]')) return o.remove();
      const del = e.target.closest('[data-del]');
      if (del) { const id = del.dataset.del; obstSave(m => { if (id === 'auto') m.obstOff = { until: new Date(Date.now() + 14 * 864e5).toISOString() }; else m.obst = (m.obst || []).filter(x => String(x.id) !== id); }); return paint(); }
      if (e.target.closest('[data-ok]')) { const D2 = data(), a = obstList(D2.M, D2.now).find(x => x.auto); if (a) obstSave(m => { (m.obst = m.obst || []).push({ id: 'o' + Date.now().toString(36), w: Math.round(a.w * 10) / 10, t: a.t.replace(/^Il cliente sta rallentando: /, 'Stai rallentando: '), at: new Date().toISOString() }); }); return paint(); }
      if (e.target.closest('[data-add]')) { const t = o.querySelector('#mvObT').value.trim(), w = +o.querySelector('#mvObW').value; if (!t) { o.querySelector('#mvObM').textContent = 'Scrivi cosa deve superare il cliente.'; o.querySelector('#mvObT').focus(); return; }
        obstSave(m => { (m.obst = m.obst || []).push({ id: 'o' + Date.now().toString(36), w, t, at: new Date().toISOString() }); }); paint(); }
    });
  }
  const openPh = i => { window.MAPAPI.open(i); rmFocus(i); const t = out.querySelector('.ptabs'); if (view === 'tl' && t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  function render() {
    const D = data();
    sw.hidden = !D; thb.hidden = !D || view === 'tl'; obb.hidden = !D || !isProU(); if (!D) rmBox.hidden = true; if (D) { slowCheck(); rmLoad(D); } sw.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === view); b.setAttribute('aria-selected', b.dataset.v === view); });
    out.classList.toggle('mv-x', !!D && view !== 'tl');
    if (!D || view === 'tl') { stop3(); box.hidden = true; box.innerHTML = ''; sig = ''; return; }
    const s = view + (window.TH ? window.TH.key() : '') + JSON.stringify(MT) + JSON.stringify([D.M.start, D.M.weeks, D.M.phases.map(p => [p.name, p.w0, p.w1, p.lab]), obstList(D.M, D.now).map(o => [o.id, o.w, o.t]), isProU()]);
    if (s === sig) return; sig = s; box.hidden = false;
    try { if (view === '3d') walk(D); else { stop3(); board(D); } }
    catch (e) { console.error('[mapviews]', e); stop3(); sig = '';
      box.innerHTML = '<div style="padding:16px"><p class="note" style="margin:0 0 8px">La vista ' + (view === '3d' ? '3D' : 'Plancia') + ' non si è avviata su questo dispositivo. La Timeline resta disponibile qui sotto.</p><button type="button" class="btn" data-mvretry>Riprova</button> <button type="button" class="btn ghost" data-mvtl>Vai alla Timeline</button></div>';
      const rb = box.querySelector('[data-mvretry]'); if (rb) rb.onclick = () => { sig = ''; render(); };
      const tb = box.querySelector('[data-mvtl]'); if (tb) tb.onclick = () => { view = 'tl'; localStorage.setItem(window.ROADMAP ? ROADMAP.VIEW_KEY : 'mapView2', view); sig = ''; render(); }; }
  }
  window.MAPVIEW = { cam: () => three && three.cam, view: () => view };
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
      return `<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})"><path d="M-11 6 L-11 -12 L-7 -12 L-7 -8 L-2 -8 L-2 -12 L2 -12 L2 -8 L7 -8 L7 -12 L11 -12 L11 6 Z" fill="${ok ? '#0b4fb0' : '#fff'}" stroke="#0b0d12" stroke-width="1.8"/><rect x="-3" y="-1" width="6" height="7" fill="${ok ? '#9fd4ff' : '#c9d6e8'}"/><text y="24" text-anchor="middle" font-size="11" font-weight="700" style="fill:var(--tx-body,#0b0d12)">${esc(t.w === 0 ? 'Partenza: esami' : 'Verifica')}</text><title>${esc(t.l)} · ${D.dOf(t.w)}</title></g>`; }).join('');
    const regions = D.M.phases.map((p, i) => { const s = D.stat(p), x = cx(i), y = cy(i), r = 104;
      const lines = ['all', 'ali', 'int', 'vita'].map((k, j) => `<g transform="translate(${x - 82} ${y + 4 + j * 17})"><circle r="5" cx="5" cy="-4" fill="${FRC[k][0]}"/><text x="15" font-size="11.5" style="fill:var(--tx-body,#1d2636)"><tspan font-weight="700">${FRS[k]}:</tspan> ${esc(String(p.lab[k] || '').slice(0, 26))}</text></g>`).join('');
      return `<g class="rg" data-ph="${i}" role="button" tabindex="0" aria-label="Fase ${p.n}: ${esc(p.name)}">
        <path class="bl" d="${blob(x, y, r, i * 1.7 + 1)}" fill="${fill[s]}" stroke="${strk[s]}" stroke-width="${s === 'now' ? 3.5 : 2}" ${s === 'fut' ? 'stroke-dasharray="7 6"' : ''}/>
        <rect x="${x - 92}" y="${y - 72}" width="184" height="44" rx="10" fill="${s === 'fut' ? '#fff' : '#0b0d12'}" stroke="${strk[s]}" stroke-width="1.5"/>
        <text x="${x}" y="${y - 54}" text-anchor="middle" font-size="11" font-weight="700" fill="${s === 'fut' ? '#5b6b82' : '#9fd4ff'}">FASE ${p.n} · ${s === 'done' ? 'CONQUISTATA' : s === 'now' ? 'IN CORSO' : 'DA ESPLORARE'}</text>
        <text x="${x}" y="${y - 37}" text-anchor="middle" font-size="13.5" font-weight="800" fill="${s === 'fut' ? '#0b0d12' : '#fff'}">${esc(p.name.length > 24 ? p.name.slice(0, 23) + '…' : p.name)}</text>
        <text x="${x}" y="${y - 12}" text-anchor="middle" font-size="11" style="fill:var(--tx-mut,#5b6b82)">${D.dOf(p.w0)} → ${D.dOf(p.w1)} · ${p.w1 - p.w0} sett.</text>${lines}</g>`; }).join('');
    const me = at(Math.max(0, Math.min(D.N, D.now))), started = D.now >= 0;
    const deco = Array.from({ length: Math.round(W / 45) }, (_, k) => { const x = (k * 97.3) % (W - 40) + 20, y = (k * 211.7) % (H - 120) + 40; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l6 -11 l6 11 z" fill="#d7e6f7" opacity=".9"/>`; }).join('');
    box.innerHTML = `<div class="mvB"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Plancia del percorso vista dall'alto">
      <defs><pattern id="mvG" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#dbe7f5" stroke-width="1"/></pattern>
      <filter id="mvS" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".35"/></filter></defs>
      <rect width="${W}" height="${H}" fill="#f3f8fe"/><rect width="${W}" height="${H}" fill="url(#mvG)"/>${deco}
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="16" fill="none" stroke="#0b0d12" stroke-width="3"/><rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="12" fill="none" stroke="#1572e8" stroke-width="1.2"/>
      <g transform="translate(34 34)"><rect width="300" height="46" rx="10" fill="#0b0d12"/><text x="14" y="19" font-size="11" style="fill:var(--tx-onacc,#9fd4ff)" font-weight="700">MAPPA DEL PERCORSO · ${D.N} SETTIMANE</text><text x="14" y="36" font-size="15" style="fill:var(--tx-onacc,#fff)" font-weight="800">Scopo: ${esc(D.goal)}</text></g>
      ${(() => { const e = anc[anc.length - 1]; return `<path d="M${e.x} ${e.y} C${e.x + 40} ${e.y - 60} ${W - 120} 170 ${W - 70} 125" fill="none" stroke="#0b0d12" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`; })()}${segs.map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#0b0d12" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`).join('')}
      ${regions}${tiles.join('')}${ms}
      ${obstList(D.M, D.now).map(ob => { const q = at(ob.w), c = ob.auto ? ['#f5a524', '#8a5a00', '#8a5a00'] : ['#e5484d', '#8f1d22', '#c62828'];
        return `<g class="mvObG" transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})" ${isProU() ? 'role="button" tabindex="0" style="cursor:pointer"' : ''}><g fill="${c[0]}" stroke="${c[1]}" stroke-width="1.5">${[-14, 0, 14].map(x => `<rect x="${x - 6}" y="-16" width="12" height="9" rx="2"/>`).join('')}${[-7, 7].map(x => `<rect x="${x - 6}" y="-6" width="12" height="9" rx="2"/>`).join('')}${[-14, 0, 14].map(x => `<rect x="${x - 6}" y="4" width="12" height="9" rx="2"/>`).join('')}</g><text y="-24" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c[2]}">Ostacolo</text><title>Ostacolo, settimana ${Math.floor(ob.w) + 1}: ${esc(ob.t)}${ob.auto ? ' (proposto dal sistema)' : ' (messo dal coach)'}</title></g>`; }).join('')}
      <g transform="translate(${W - 70} 95)"><circle r="30" fill="#0b0d12"/><path d="M-15 8 L-18 -10 L-8 -2 L0 -16 L8 -2 L18 -10 L15 8 Z" fill="#ffd166" stroke="#fff" stroke-width="1.5"/><text y="50" text-anchor="middle" font-size="12" font-weight="800" style="fill:var(--tx-body,#0b0d12)">Obiettivo</text><text y="65" text-anchor="middle" font-size="11" style="fill:var(--tx-mut,#5b6b82)">${D.dOf(D.N)}</text></g>
      <g transform="translate(${W - 90} ${H - 90})" opacity=".85"><circle r="34" fill="#fff" stroke="#0b0d12" stroke-width="1.5"/><path d="M0 -28 L6 0 L0 28 L-6 0 Z" fill="#1572e8"/><path d="M-28 0 L0 -6 L28 0 L0 6 Z" fill="#9fb0c8"/><text y="-36" text-anchor="middle" font-size="11" font-weight="800">N</text></g>
      ${started ? `<g class="pw" transform="translate(${me.x.toFixed(1)} ${me.y.toFixed(1)})" filter="url(#mvS)"><ellipse cy="4" rx="13" ry="5" fill="rgba(11,13,18,.25)"/><path d="M-10 2 Q0 -6 10 2 L6 -18 Q0 -24 -6 -18 Z" fill="#1572e8" stroke="#0b0d12" stroke-width="1.5"/><circle cy="-26" r="8" fill="#1572e8" stroke="#0b0d12" stroke-width="1.5"/><g transform="translate(0 -44)"><rect x="-30" y="-12" width="60" height="20" rx="10" fill="#0b0d12"/><text y="3" text-anchor="middle" font-size="11" font-weight="800" style="fill:var(--tx-onacc,#fff)">Sei qui</text></g></g>` : ''}
      <g transform="translate(34 ${H - 44})" font-size="11.5" style="fill:var(--tx-body,#1d2636)"><circle r="6" cx="6" fill="#1572e8"/><text x="18" y="4">Settimana fatta</text><circle r="6" cx="128" fill="#fff" stroke="#9fb0c8" stroke-width="2"/><text x="140" y="4">Da fare</text><rect x="210" y="-7" width="13" height="13" rx="2" fill="#fff" stroke="#0b4fb0" stroke-width="2" transform="rotate(45 216 0)"/><text x="232" y="4">Check-in</text><path d="M306 6 L306 -8 L310 -8 L310 -5 L314 -5 L314 -8 L318 -8 L318 6 Z" fill="#fff" stroke="#0b0d12" stroke-width="1.5"/><text x="326" y="4">Verifica: si decide la fase dopo</text></g>
    </svg></div><div class="mvTip">Tocca un territorio per aprire la fase con obiettivi, struttura e consigli. Su telefono scorri la plancia di lato.</div>`;
    meas.remove();
    if (MT.key !== 'ice' || (window.TH && window.TH.key() !== '#1572e8#0b0d12')) box.innerHTML = boardColors(box.innerHTML);
    if (isProU()) box.querySelectorAll('.mvObG').forEach(g => { g.onclick = () => obstPanel(); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); obstPanel(); } }; });
    box.querySelectorAll('.rg').forEach(g => { g.onclick = () => openPh(+g.dataset.ph); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPh(+g.dataset.ph); } }; });
    const sc = box.querySelector('.mvB'); if (sc && started) sc.scrollLeft = Math.max(0, me.x / W * sc.scrollWidth - sc.clientWidth / 2);
  }

  /* ---------------- Percorso 3D in prima persona ---------------- */
  function stop3() { if (!three) return; cancelAnimationFrame(three.raf); three.off(); try { three.R.dispose(); } catch (e) {} three = null; }
  function label(T, lines, opt = {}) {
    const w = opt.w || 512, h = opt.h || 256, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = tc(opt.bg || '#0b0d12'); const r = 28; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
    if (opt.bar) { g.fillStyle = tc(opt.bar); g.fillRect(0, 0, 18, h); }
    let y = 0; lines.forEach(([t, size, col, bold]) => { g.font = `${bold ? 800 : 500} ${size}px "Plus Jakarta Sans",system-ui,sans-serif`; g.fillStyle = tc(col || '#fff'); y += size * 1.25;
      const words = String(t).split(' '); let line = ''; const out = [];
      words.forEach(wd => { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > w - 70 && line) { out.push(line); line = wd; } else line = t2; }); out.push(line);
      out.slice(0, 3).forEach((l, k) => { if (k) y += size * 1.2; g.fillText(l, 40, y + 18); }); });
    const tx = new T.CanvasTexture(c); tx.anisotropy = 4; return tx;
  }
  /* verso di scorrimento del 3D: salvato sul dispositivo e nel profilo */
  function dirGet() { const p = window.DC && window.DC.prof && window.DC.prof.prefs; const v = p && p.map3dDir != null ? p.map3dDir : +localStorage.getItem('map3dDir'); return v === -1 ? -1 : 1; }
  function dirSet(v) { localStorage.setItem('map3dDir', String(v)); const dc = window.DC; if (dc && dc.sb && dc.me && dc.prof) { dc.prof.prefs = Object.assign({}, dc.prof.prefs || {}, { map3dDir: v }); dc.sb.from('profiles').update({ prefs: dc.prof.prefs }).eq('id', dc.me.id).then(() => {}, () => {}); } }
  /* dettaglio della fase dentro la vista 3D: fronti, obiettivi, struttura, consigli, previsione, tappe */
  function phClose() { const p = document.querySelector('.mvPh'); if (p) p.remove(); }
  // Tasti piano della fase dentro la mappa: assegnato cliccabile, programmato con data,
  // altrimenti non ancora assegnato (cliente) / stato vero (coach). Da roadmap.js.
  function rmButtons(i) {
    if (!window.ROADMAP || !RM.strat || !RM.strat.phases[i]) return '';
    return RM.strat.phases[i].items.map(it => { const b = ROADMAP.planButton(it, isProU());
      return b.clickable ? `<a class="pri" style="display:inline-flex;align-items:center;min-height:40px;padding:6px 12px;border-radius:999px;text-decoration:none" href="${esc(b.href)}">${esc(b.label)}</a>`
        : `<button type="button" disabled data-rm-state="${esc(b.state)}">${esc(b.label)}</button>`; }).join('');
  }
  function phPanel(D, wrap, i, goTo) {
    phClose(); const A = window.MAPAPI, M = A.get(); if (!M || !M.phases[i]) return;
    const P = M.phases[i], FR = A.fronts || [], SEC = A.secs || [['ob', 'Obiettivi'], ['st', 'Struttura'], ['co', 'Consigli pratici'], ['pr', 'Previsione strategica']];
    const FC = { all: '#1572e8', ali: '#5fb4ff', int: '#56657e', vita: '#7cc3ff' };
    const txt = (f, s) => { const e = (M.ed || {})[`${i}.${f}.${s}`]; return e != null ? e : ((P.fr || {})[f] || {})[s] || ''; };
    const st = D.stat(P), stL = st === 'done' ? 'Completata' : st === 'now' ? 'In corso' : 'Prevista';
    const fb = M.fb || {}, tp = D.tp.filter(t => t.w >= P.w0 && t.w <= P.w1);
    const el = document.createElement('div'); el.className = 'mvPh'; el.setAttribute('data-nosearch', ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Fase ' + P.n + ': ' + P.name);
    el.innerHTML = `<div class="hd"><div><h3>Fase ${P.n}: ${esc(P.name)}<span class="tg">${stL}</span></h3><small>${D.dOf(P.w0)} → ${D.dOf(P.w1)} · ${P.w1 - P.w0} settimane${st === 'fut' && i > 0 ? ' · previsione, si conferma con i dati della fase prima' : ''}</small></div>
      <button type="button" data-pv aria-label="Fase precedente" ${i ? '' : 'disabled'}>◀</button><button type="button" data-nx aria-label="Fase successiva" ${i < M.phases.length - 1 ? '' : 'disabled'}>▶</button><button type="button" data-cl aria-label="Chiudi">✕</button></div>
      <div class="bd"><div class="meta">${P.kcal ? `<span>${Math.round(P.kcal)} kcal</span>` : ''}${P.pr ? `<span>Proteine ${P.pr} g</span>` : ''}${FR.map(f => P.lab && P.lab[f[0]] ? `<span>${esc(f[1].split(' ')[0])}: ${esc(P.lab[f[0]])}</span>` : '').join('')}</div>
      ${FR.map(f => { const n = (fb[i + '.' + f[0]] || []).length; return `<div class="fr"><h4><i style="background:${FC[f[0]] || '#1572e8'}"></i>${esc(f[1])}</h4>${SEC.map(s => { const t = txt(f[0], s[0]); return t ? `<details ${s[0] === 'ob' || s[0] === 'st' ? 'open' : ''}><summary>${esc(s[1])}</summary><div class="tx">${esc(t)}</div></details>` : ''; }).join('') || '<p class="note" style="margin:4px 0">Ancora da scrivere.</p>'}${n ? `<p class="note" style="margin:6px 0 0">${n} messaggi in Feedback e comunicazione</p>` : ''}</div>`; }).join('')}
      ${tp.length ? `<div class="fr" style="grid-column:1/-1"><h4>Tappe di questa fase</h4>${tp.map(t => `<div class="tx">Settimana ${t.w + 1} (${D.dOf(t.w)}): ${esc(t.l)}</div>`).join('')}</div>` : ''}</div>
      <div class="ft"><button type="button" class="pri" data-go>Cammina fino all'inizio della fase</button><button type="button" data-fb>Commenti e modifiche</button>${rmButtons(i)}</div>`;
    wrap.appendChild(el);
    ['wheel', 'touchstart', 'touchmove', 'mousedown', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    el.querySelector('[data-cl]').onclick = phClose;
    el.querySelector('[data-pv]').onclick = () => phPanel(D, wrap, i - 1, goTo);
    el.querySelector('[data-nx]').onclick = () => phPanel(D, wrap, i + 1, goTo);
    el.querySelector('[data-go]').onclick = () => { phClose(); goTo(P.w0 - .5); };
    el.querySelector('[data-fb]').onclick = () => { phClose(); openPh(i); };
    el.querySelector('[data-cl]').focus({ preventScroll: true });
  }
  function walk(D) {
    stop3();
    const T = window.THREE;
    if (!T && window.load3D && !walk.tried) { walk.tried = 1; box.innerHTML = '<div style="padding:16px"><p class="note" style="margin:0">Carico la vista 3D…</p></div>';
      window.load3D().then(() => { sig = ''; render(); }, () => { sig = ''; render(); }); return; }
    if (!T) { box.innerHTML = '<div style="padding:16px"><p class="note" style="margin:0 0 8px">La vista 3D si sta caricando o non è disponibile in questo browser. La Timeline resta disponibile qui sotto.</p><button type="button" class="btn" data-mvretry>Riprova la vista 3D</button></div>';
      const rb = box.querySelector('[data-mvretry]'); if (rb) rb.onclick = () => { sig = ''; render(); }; return; }
    box.innerHTML = `<div class="mv3"><canvas aria-label="Percorso 3D: scorri per camminare lungo le fasi"></canvas><div class="mvHud"><div id="mvH1"></div><div id="mvH2"></div></div></div>
      <div class="mvCtl"><button type="button" data-g="-1" aria-label="Fase precedente">◀ Fase</button><input type="range" min="0" max="1000" value="0" aria-label="Posizione nel percorso"><button type="button" data-g="1" aria-label="Fase successiva">Fase ▶</button><button type="button" data-g="now">Vai a oggi</button><button type="button" data-top aria-pressed="false">🛰 Vista dall'alto</button><span class="mvDir" role="group" aria-label="Verso per andare avanti"><button type="button" data-dir="1">Avanti scorrendo giù</button><button type="button" data-dir="-1">Avanti scorrendo su</button></span></div>
      <div class="mvTip"></div>`;
    const wrap = box.querySelector('.mv3'), cv = wrap.querySelector('canvas'), rng = box.querySelector('input[type=range]');
    let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { box.innerHTML = '<div style="padding:16px"><p class="note" style="margin:0 0 8px">Vista 3D non disponibile (WebGL spento su questo dispositivo). Puoi usare Timeline e Plancia, che mostrano lo stesso percorso.</p><button type="button" class="btn ghost" data-mvbd>Apri la Plancia dall\'alto</button></div>';
      const bb = box.querySelector('[data-mvbd]'); if (bb) bb.onclick = () => { view = 'bd'; localStorage.setItem(window.ROADMAP ? ROADMAP.VIEW_KEY : 'mapView2', view); sig = ''; render(); }; return; }
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = MT.night ? 1.15 : 1.0;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const C = c => new T.Color(tc(c)), sc = new T.Scene();
    sc.fog = new T.FogExp2(C(MT.fog), MT.night ? .016 : .011); sc.background = C(MT.fog);
    const cam = new T.PerspectiveCamera(60, 1, .1, 700);
    // cielo sfumato
    { const g = new T.SphereGeometry(500, 32, 16), m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
        uniforms: { a: { value: C(MT.sky[0]) }, b: { value: C(MT.sky[1]) } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 a; uniform vec3 b; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+.15,0.,1.); gl_FragColor = vec4(mix(b,a,pow(h,.8)),1.); }' });
      const s = new T.Mesh(g, m); s.userData.sky = 1; sc.add(s); }
    sc.add(new T.HemisphereLight(C(MT.sky[1]), C(MT.g2), MT.night ? .55 : .75));
    const sun = new T.DirectionalLight(C(MT.sun), MT.night ? .5 : 1.05); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -.0008; sc.add(sun, sun.target);
    const N = D.N, STEP = 7, pts = [];
    for (let w = -2; w <= N + 3; w++) pts.push(new T.Vector3(Math.sin(w * .55) * 7 + Math.sin(w * .21) * 5, Math.sin(w * .3) * .6, -w * STEP));
    const curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
    const U = w => (w + 2) / (N + 5);
    const P = w => curve.getPointAt(Math.max(0, Math.min(1, U(w))));
    const side = (w, d) => { const u = Math.max(0, Math.min(1, U(w))), t = curve.getTangentAt(u); return P(w).add(new T.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(d)); };
    // terreno morbido: colline lontano dalla strada, pianura vicino
    const samp = []; for (let i = 0; i <= (N + 5) * 6; i++) samp.push(curve.getPointAt(i / ((N + 5) * 6)));
    const near = (x, z) => { let b = 1e9, y = 0; for (const q of samp) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) { b = d; y = q.y; } } return [Math.sqrt(b), y]; };
    const hill = (x, z) => Math.sin(x * .045) * Math.cos(z * .038) * 5 + Math.sin(x * .11 + z * .07) * 1.6 + Math.cos(z * .17 - x * .05) * .9;
    const zLen = N * STEP + 140, GW = 190, gx = 70, gz = Math.round(zLen / 4);
    const tg = new T.PlaneGeometry(GW, zLen, gx, gz); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -N * STEP / 2);
    const tp = tg.attributes.position, tcol = [], c1 = C(MT.g1), c2 = C(MT.g2), tmpc = new T.Color();
    const groundY = (x, z) => { const [d, ry] = near(x, z), k = Math.min(1, Math.max(0, (d - 4) / 14)); return (ry - .62) * (1 - k) + (hill(x, z) * (.35 + .65 * Math.min(1, d / 60)) - .62) * k; };
    for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), y = groundY(x, z); tp.setY(i, y); tmpc.copy(c1).lerp(c2, Math.max(0, Math.min(1, (y + 1.5) / 7))); tcol.push(tmpc.r, tmpc.g, tmpc.b); }
    tg.setAttribute('color', new T.Float32BufferAttribute(tcol, 3)); tg.computeVertexNormals();
    const ground = new T.Mesh(tg, new T.MeshStandardMaterial({ vertexColors: true, roughness: MT.deco === 'crystal' ? .55 : .95, metalness: MT.deco === 'pylon' ? .3 : 0 })); ground.receiveShadow = true; sc.add(ground);
    if (MT.deco === 'pylon') { const gh = new T.GridHelper(GW, 60, C(MT.done), C(MT.fut)); gh.position.set(0, -.55, -N * STEP / 2); gh.scale.z = zLen / GW; gh.material.transparent = true; gh.material.opacity = .25; sc.add(gh); }
    // strada: nastro morbido con bordi luminosi nel tratto già fatto
    const SEG = (N + 5) * 16, pos = [], col = [], idx = [], cDone = C(MT.done), cFut = C(MT.fut), cNow = C(MT.now), cRoad = C(MT.road);
    for (let i = 0; i <= SEG; i++) { const u = i / SEG, p = curve.getPointAt(u), t = curve.getTangentAt(u), n = new T.Vector3(-t.z, 0, t.x).normalize(), w = u * (N + 5) - 2;
      const st = w <= D.now ? cDone : (w < D.now + 1 ? cNow : cFut);
      [1.9, 1.55, -1.55, -1.9].forEach((s, j) => { pos.push(p.x + n.x * s, p.y - .45 + (j === 0 || j === 3 ? .03 : 0), p.z + n.z * s); const c = j === 0 || j === 3 ? st : tmpc.copy(cRoad).lerp(st, .18); col.push(c.r, c.g, c.b); });
      if (i < SEG) { const a = i * 4; for (let j = 0; j < 3; j++) idx.push(a + j, a + j + 1, a + j + 4, a + j + 1, a + j + 5, a + j + 4); } }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); rg.setIndex(idx); rg.computeVertexNormals();
    const road = new T.Mesh(rg, new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .05, side: T.DoubleSide })); road.receiveShadow = true; sc.add(road);
    if (D.now > -2) { const u1 = Math.max(.002, Math.min(1, U(Math.min(D.now, N + 3)))), sub = []; for (let k = 0; k <= 80; k++) sub.push(curve.getPointAt(u1 * k / 80));
      const glowM = new T.MeshBasicMaterial({ color: C(MT.glow), transparent: true, opacity: .85 });
      [1.95, -1.95].forEach(d => { const off = sub.map((p, k) => { const t = curve.getTangentAt(u1 * k / 80), n = new T.Vector3(-t.z, 0, t.x).normalize(); return p.clone().add(n.multiplyScalar(d)).add(new T.Vector3(0, -.38, 0)); });
        if (off.length > 2) sc.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(off), 160, .06, 6, false), glowM)); }); }
    const clickable = [];
    const sign = (tx, wpx, hpx, at, rotY) => { const m = new T.Mesh(new T.PlaneGeometry(wpx, hpx), new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide, fog: true })); m.position.copy(at); if (rotY != null) m.rotation.y = rotY; m.userData.sg = 1; m.userData.q0 = m.quaternion.clone(); sc.add(m); return m; };
    const face = (from, w) => { const a = P(w - 2); return Math.atan2(a.x - from.x, a.z - from.z); };
    const LB = { bg: MT.sign };
    // porte delle fasi: archi morbidi
    D.M.phases.forEach((p, i) => {
      const s = D.stat(p), c = s === 'done' ? MT.done : s === 'now' ? MT.now : MT.gate;
      const mat = new T.MeshStandardMaterial({ color: C(c), metalness: MT.metal, roughness: MT.metal > .5 ? .25 : .8, emissive: C(s === 'fut' ? '#000000' : c), emissiveIntensity: s === 'now' ? .45 : s === 'done' ? .12 : 0 });
      const mid = P(p.w0), t = curve.getTangentAt(Math.max(0, Math.min(1, U(p.w0))));
      const g = new T.Group(); g.position.set(mid.x, mid.y - .5, mid.z); g.rotation.y = Math.atan2(t.x, t.z);
      const arch = new T.Mesh(new T.TorusGeometry(3.3, .28, 20, 64, Math.PI), mat); arch.position.y = 3; arch.castShadow = true; g.add(arch);
      [-3.3, 3.3].forEach(x => { const col = new T.Mesh(new T.CylinderGeometry(.34, .44, 3, 24), mat); col.position.set(x, 1.5, 0); col.castShadow = true; g.add(col);
        const base = new T.Mesh(new T.CylinderGeometry(.6, .7, .3, 24), mat); base.position.set(x, .15, 0); g.add(base); });
      if (s !== 'fut') { const lt = new T.PointLight(C(MT.glow), s === 'now' ? 1.4 : .6, 14, 2); lt.position.y = 5.5; g.add(lt); }
      sc.add(g);
      const tx = label(T, [[`FASE ${p.n} · ${s === 'done' ? 'COMPLETATA' : s === 'now' ? 'IN CORSO' : 'PREVISIONE'}`, 26, MT.signT, 1], [p.name, 44, '#fff', 1], [`${D.dOf(p.w0)} → ${D.dOf(p.w1)} · ${p.w1 - p.w0} settimane`, 26, '#d8dee8']], LB);
      const sg = sign(tx, 5.6, 2.8, new T.Vector3(mid.x, mid.y + 8.2, mid.z), face(mid, p.w0)); sg.userData.ph = i; clickable.push(sg);
      ['all', 'ali', 'int', 'vita'].forEach((k, j) => {
        const w = p.w0 + (p.w1 - p.w0) * (j + 1) / 5, q = side(w, j % 2 ? -5 : 5);
        const post = new T.Mesh(new T.CylinderGeometry(.07, .09, 2.4, 12), new T.MeshStandardMaterial({ color: C(MT.sign), roughness: .5 })); post.position.set(q.x, q.y + .5, q.z); post.castShadow = true; sc.add(post);
        const ob = String((p.fr && p.fr[k] && p.fr[k].ob) || '');
        const t2 = label(T, [[FRS[k].toUpperCase(), 26, '#fff', 1], [p.lab[k] || '', 40, '#fff', 1], [ob.length > 90 ? ob.slice(0, 88) + '…' : ob, 22, '#eef2f7']], MT.key === 'ice' ? { bg: FRC[k][0], bar: FRC[k][1] } : { bg: MT.sign, bar: [MT.done, MT.now, MT.fut, MT.glow][j] });
        const m = sign(t2, 3.4, 1.7, new T.Vector3(q.x, q.y + 2.3, q.z), face(q, w)); m.userData.ph = i; clickable.push(m);
      });
    });
    // OSTACOLI: solo quelli messi dal coach o proposti perché il cliente sta rallentando (gestiti dal coach)
    const OB = obstList(D.M, D.now), obPos = [];
    OB.forEach(ob => { const mid = P(ob.w), t = curve.getTangentAt(Math.max(0, Math.min(1, U(ob.w))));
      const g = new T.Group(); g.position.set(mid.x, mid.y - .5, mid.z); g.rotation.y = Math.atan2(t.x, t.z);
      const wallM = new T.MeshStandardMaterial({ color: C(ob.auto ? '#f5a524' : '#e5484d'), roughness: .6, emissive: C(ob.auto ? '#f5a524' : '#e5484d'), emissiveIntensity: .25 });
      for (let r2 = 0; r2 < 3; r2++) for (let cx2 = -2; cx2 <= 2; cx2++) { const b = new T.Mesh(new T.BoxGeometry(1.25, .62, .5), wallM); b.position.set(cx2 * 1.3 + (r2 % 2 ? .6 : 0), .35 + r2 * .66, 0); b.castShadow = true; g.add(b); }
      const txo = label(T, [['🧱 OSTACOLO', 34, ob.auto ? '#ffe2a8' : '#ffb3b8', 1], [ob.t, 26, '#fff', 1], [ob.auto ? (isProU() ? 'Proposto dal sistema: tocca per tenerlo o eliminarlo' : 'Segnalato perché stai rallentando') : (isProU() ? 'Messo da te: tocca per gestirlo' : 'Messo dal tuo coach'), 22, ob.auto ? '#ffe2a8' : '#ffd9db']], { bg: ob.auto ? '#3a2606' : '#3a0d12', w: 640, h: 220 });
      const sg = sign(txo, 5.2, 1.8, new T.Vector3(mid.x, mid.y + 4.6, mid.z), face(mid, ob.w)); sg.userData.ob = 1; clickable.push(sg);
      obPos.push({ ob, v: new T.Vector3(mid.x, mid.y + 3, mid.z) });
      sc.add(g); });
    // tappe: check-in (lanterne) e verifiche (cristalli che ruotano)
    D.tp.forEach(t => { const ok = t.w <= D.now, q = side(t.w, t.k === 'big' ? -4.2 : 2.8);
      if (t.k === 'big') { const m = new T.Mesh(new T.IcosahedronGeometry(.7, 1), new T.MeshStandardMaterial({ color: C(ok ? MT.done : '#ffffff'), emissive: C(ok ? MT.glow : MT.fut), emissiveIntensity: ok ? .7 : .15, metalness: .2, roughness: .15, flatShading: true }));
        m.position.set(q.x, q.y + 1.5, q.z); m.userData.spin = 1; m.castShadow = true; sc.add(m);
        const ped = new T.Mesh(new T.CylinderGeometry(.35, .55, .9, 24), new T.MeshStandardMaterial({ color: C(MT.gate), roughness: .7 })); ped.position.set(q.x, q.y - .05, q.z); sc.add(ped);
        sign(label(T, [[t.l, 34, '#fff', 1], [D.dOf(t.w), 26, MT.signT]], Object.assign({ w: 512, h: 160 }, LB)), 2.8, .9, new T.Vector3(q.x, q.y + 2.9, q.z), face(q, t.w)); }
      else { const post = new T.Mesh(new T.CylinderGeometry(.06, .06, 1.3, 10), new T.MeshStandardMaterial({ color: C(MT.sign) })); post.position.set(q.x, q.y + .1, q.z); sc.add(post);
        const lamp = new T.Mesh(new T.SphereGeometry(.22, 20, 14), new T.MeshStandardMaterial({ color: C(ok ? MT.glow : '#ffffff'), emissive: C(ok ? MT.glow : '#000000'), emissiveIntensity: ok ? 1.2 : 0 })); lamp.position.set(q.x, q.y + .85, q.z); sc.add(lamp); } });
    // sei qui: anello pulsante, fascio di luce
    if (D.now >= 0 && D.now <= N) { const q = P(D.now);
      const ring = new T.Mesh(new T.TorusGeometry(1.4, .09, 16, 64), new T.MeshBasicMaterial({ color: C(MT.now) })); ring.rotation.x = Math.PI / 2; ring.position.set(q.x, q.y - .35, q.z); ring.userData.pulse = 1; sc.add(ring);
      const beam = new T.Mesh(new T.CylinderGeometry(.35, .6, 14, 32, 1, true), new T.MeshBasicMaterial({ color: C(MT.now), transparent: true, opacity: .07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); beam.position.set(q.x, q.y + 6.6, q.z); beam.userData.beam = 1; sc.add(beam);
      const pl = new T.PointLight(C(MT.now), 1.6, 12, 2); pl.position.set(q.x, q.y + 1.5, q.z); sc.add(pl);
      const qs = side(D.now, 2.7); sign(label(T, [['SEI QUI', 40, '#fff', 1], ['Settimana ' + (Math.floor(D.now) + 1) + ' di ' + N, 26, MT.signT]], Object.assign({ w: 512, h: 150 }, LB)), 2.2, .64, new T.Vector3(qs.x, qs.y + 1.2, qs.z), face(qs, D.now)); }
    // obiettivo: torre con corona luminosa
    { const q = P(N + .6), m = new T.MeshStandardMaterial({ color: C(MT.sign), metalness: MT.metal, roughness: .4 });
      const base = new T.Mesh(new T.CylinderGeometry(1.5, 2.1, 1.2, 40), m); base.position.set(q.x, q.y, q.z); base.castShadow = true; sc.add(base);
      const tower = new T.Mesh(new T.CylinderGeometry(.45, .9, 6, 40), m); tower.position.set(q.x, q.y + 3.5, q.z); tower.castShadow = true; sc.add(tower);
      const crown = new T.Mesh(new T.TorusGeometry(1, .14, 16, 48), new T.MeshStandardMaterial({ color: C('#ffd166'), emissive: C('#ffb300'), emissiveIntensity: .6, metalness: .8, roughness: .2 })); crown.position.set(q.x, q.y + 7.1, q.z); crown.rotation.x = Math.PI / 2; crown.userData.spin = 1; sc.add(crown);
      const gl = new T.PointLight(C('#ffd166'), 2, 20, 2); gl.position.set(q.x, q.y + 7.5, q.z); sc.add(gl);
      const fl = new T.Mesh(new T.PlaneGeometry(2.6, 1.5, 12, 1), new T.MeshStandardMaterial({ color: C(MT.done), side: T.DoubleSide, roughness: .7 })); fl.position.set(q.x + 1.35, q.y + 5.6, q.z); fl.userData.flag = 1; sc.add(fl);
      sign(label(T, [['OBIETTIVO', 28, MT.signT, 1], [D.goal, 46, '#fff', 1], [D.dOf(N), 26, '#d8dee8']], LB), 5, 2.5, new T.Vector3(q.x, q.y + 10.2, q.z), face(q, N)); }
    // paesaggio a istanze (alberi, cristalli, pini, piloni) a seconda del tema
    { const n = (N + 5) * 7, dm = new T.Object3D(), parts = [];
      const add = (geo, mat, cast) => { const im = new T.InstancedMesh(geo, mat, n); im.castShadow = !!cast; parts.push(im); sc.add(im); return im; };
      let A, B;
      if (MT.deco === 'crystal') { A = add(new T.OctahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: C(MT.g2), metalness: .1, roughness: .08, transparent: true, opacity: .88, flatShading: true }), 1); B = add(new T.OctahedronGeometry(.6, 0), new T.MeshStandardMaterial({ color: C(MT.glow), emissive: C(MT.glow), emissiveIntensity: .25, roughness: .1, flatShading: true }), 1); }
      else if (MT.deco === 'pylon') { A = add(new T.CylinderGeometry(.08, .12, 1, 10), new T.MeshStandardMaterial({ color: C(MT.gate), metalness: .9, roughness: .3 }), 1); B = add(new T.SphereGeometry(.25, 16, 12), new T.MeshBasicMaterial({ color: C(MT.glow) })); }
      else if (MT.deco === 'pine') { A = add(new T.ConeGeometry(1, 1, 20), new T.MeshStandardMaterial({ color: C(MT.g2), roughness: .9 }), 1); B = add(new T.DodecahedronGeometry(.7, 1), new T.MeshStandardMaterial({ color: C('#8c8478'), roughness: 1 }), 1); }
      else { A = add(new T.IcosahedronGeometry(1, 2), new T.MeshStandardMaterial({ color: C(MT.g2), roughness: .85 }), 1); B = add(new T.CylinderGeometry(.12, .18, 1, 10), new T.MeshStandardMaterial({ color: C('#6d4c41'), roughness: .9 }), 1); }
      for (let k = 0; k < n; k++) { const w = k / 7 - 2, d = (k % 2 ? 1 : -1) * (9.5 + (k * 7.31) % 26), q = side(w + ((k * 1.37) % 1), d), y = groundY(q.x, q.z), h = 1.5 + (k * 3.7) % 3.5, r = (k * 2.1) % 6.28;
        if (MT.deco === 'crystal') { dm.position.set(q.x, y + h * .5, q.z); dm.scale.set(.6 + (k % 3) * .2, h, .6 + (k % 2) * .2); dm.rotation.set(0, r, ((k % 5) - 2) * .06); dm.updateMatrix(); A.setMatrixAt(k, dm.matrix); dm.position.set(q.x + 1, y + .35, q.z + .6); dm.scale.setScalar(.7); dm.updateMatrix(); B.setMatrixAt(k, dm.matrix); }
        else if (MT.deco === 'pylon') { dm.position.set(q.x, y + h, q.z); dm.scale.set(1, h * 2, 1); dm.rotation.set(0, 0, 0); dm.updateMatrix(); A.setMatrixAt(k, dm.matrix); dm.position.set(q.x, y + h * 2 + .2, q.z); dm.scale.setScalar(1); dm.updateMatrix(); B.setMatrixAt(k, dm.matrix); }
        else if (MT.deco === 'pine') { dm.position.set(q.x, y + h * .9, q.z); dm.scale.set(.9 + (k % 3) * .2, h * 1.8, .9 + (k % 3) * .2); dm.rotation.set(0, r, 0); dm.updateMatrix(); A.setMatrixAt(k, dm.matrix); dm.position.set(q.x + 2.2, y, q.z - 1); dm.scale.set(1, .55, 1.2); dm.updateMatrix(); B.setMatrixAt(k, dm.matrix); }
        else { dm.position.set(q.x, y + h + .6, q.z); dm.scale.set(1.2 + (k % 3) * .3, 1.1 + (k % 2) * .4, 1.2 + (k % 3) * .3); dm.rotation.set(0, r, 0); dm.updateMatrix(); A.setMatrixAt(k, dm.matrix); dm.position.set(q.x, y + (h + .6) / 2, q.z); dm.scale.set(1, h + .6, 1); dm.rotation.set(0, 0, 0); dm.updateMatrix(); B.setMatrixAt(k, dm.matrix); } }
      parts.forEach(p => { p.instanceMatrix.needsUpdate = true; }); }
    // particelle: neve, scintille, foglie o lucciole
    const PN = 700, pg = new T.BufferGeometry(), pp = new Float32Array(PN * 3);
    for (let i = 0; i < PN; i++) { pp[i * 3] = (Math.random() - .5) * 60; pp[i * 3 + 1] = Math.random() * 18; pp[i * 3 + 2] = (Math.random() - .5) * 60; }
    pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    const pc = { snow: '#ffffff', spark: MT.glow, leaves: '#d9822b', fireflies: '#fff59d' }[MT.part] || '#ffffff';
    const parts = new T.Points(pg, new T.PointsMaterial({ color: C(pc), size: MT.part === 'leaves' ? .16 : .09, transparent: true, opacity: .85, depthWrite: false, blending: MT.part === 'snow' || MT.part === 'leaves' ? T.NormalBlending : T.AdditiveBlending }));
    parts.userData.parts = 1; sc.add(parts);
    // movimento
    let tW = Math.max(-1.5, Math.min(N, D.now >= 0 ? D.now - 1.6 : -1.5)), cW = tW - 1;
    const clamp = w => Math.max(-1.5, Math.min(N + .2, w));
    const setT = w => { tW = clamp(w); rng.value = Math.round((tW + 1.5) / (N + 1.7) * 1000); };
    setT(tW);
    // verso scelto dall'utente: 1 = avanti scorrendo giù (rotella verso di sé, dito che sale), -1 = avanti scorrendo su
    let dir = dirGet();
    const tip = box.querySelector('.mvTip');
    const dirPaint = () => { box.querySelectorAll('[data-dir]').forEach(b => { const on = +b.dataset.dir === dir; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      tip.textContent = (dir === 1 ? 'Scorri giù (rotella verso di te, dito verso l\'alto) per andare avanti, su per tornare indietro.' : 'Scorri su (rotella in avanti, dito verso il basso) per andare avanti, giù per tornare indietro.') + ' Tocca un cartello per aprire la fase qui dentro.'; };
    box.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => { dir = +b.dataset.dir; dirSet(dir); dirPaint(); });
    dirPaint();
    const onWheel = e => { e.preventDefault(); setT(tW + dir * e.deltaY * .006); };
    let ty = null, tx0 = null, moved = 0;
    const onTs = e => { ty = e.touches[0].clientY; tx0 = e.touches[0].clientX; moved = 0; };
    const onTm = e => { if (ty == null || e.touches.length > 1) return; e.preventDefault(); const y = e.touches[0].clientY, d = ty - y; ty = y; moved += Math.abs(d); setT(tW + dir * d * .025); };
    const onTe = () => { ty = null; };
    let md = null; const onMd = e => { md = { y: e.clientY, x: e.clientX, m: 0 }; cv.style.cursor = 'grabbing'; };
    const onMm = e => { if (!md) return; const d = md.y - e.clientY; md.m += Math.abs(d); md.y = e.clientY; setT(tW + dir * d * .02); };
    const onMu = () => { md && setTimeout(() => md = null, 0); cv.style.cursor = 'grab'; };
    const ray = new T.Raycaster(), v2 = new T.Vector2();
    const pick = (x, y) => { const r = cv.getBoundingClientRect(); v2.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(v2, cam); const h = ray.intersectObjects(clickable)[0]; if (!h || (h.distance > 60 && !topOn)) return; if (h.object.userData.ob) { if (isProU()) obstPanel(); return; } phPanel(D, wrap, h.object.userData.ph, w => setT(w)); };
    const onClick = e => { if (md && md.m > 6) return; pick(e.clientX, e.clientY); };
    const onKey = e => { if (location.hash !== '#mappa') return; if (e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable="true"]')) return; if (e.key === 'Escape') { phClose(); return; } if (e.key === 'ArrowUp') { setT(tW - dir * .5); e.preventDefault(); } if (e.key === 'ArrowDown') { setT(tW + dir * .5); e.preventDefault(); } };
    cv.addEventListener('wheel', onWheel, { passive: false }); cv.addEventListener('touchstart', onTs, { passive: true }); cv.addEventListener('touchmove', onTm, { passive: false }); cv.addEventListener('touchend', onTe);
    cv.addEventListener('mousedown', onMd); addEventListener('mousemove', onMm); addEventListener('mouseup', onMu); cv.addEventListener('click', onClick); addEventListener('keydown', onKey);
    rng.oninput = () => { tW = rng.value / 1000 * (N + 1.7) - 1.5; };
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = b.dataset.g, ph = D.M.phases;
      if (g === 'now') return setT(D.now - 1.6);
      const cur = ph.findIndex(p => tW + .9 >= p.w0 && tW + .9 < p.w1); const i = Math.max(0, Math.min(ph.length - 1, (cur < 0 ? (tW < 0 ? -1 : ph.length) : cur) + +g)); setT(ph[i].w0 - .5); });
    let topOn = false, lift = 0; const topBtn = box.querySelector('[data-top]');
    // vista dall'alto: bounding box dell'intero percorso (partenza → obiettivo, cartelli compresi)
    const TB = (() => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i <= 200; i++) { const q = P(-1.5 + (N + 3) * i / 200); x0 = Math.min(x0, q.x - 7); x1 = Math.max(x1, q.x + 7); z0 = Math.min(z0, q.z - 4); z1 = Math.max(z1, q.z + 4); } return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, wx: x1 - x0, lz: z1 - z0 }; })();
    const fogD = sc.fog.density, upN = new T.Vector3(0, 1, 0), upT = new T.Vector3(); let lastSg = true;
    const topPath = [[-1.5, Math.max(-1.4, Math.min(N, D.now)), MT.done], [Math.max(-1.5, Math.min(N, D.now)), N + .6, MT.fut]].filter(x => x[1] - x[0] > .05).map(([w0, w1, c]) => {
      const q = []; for (let k = 0; k <= 120; k++) { const v = P(w0 + (w1 - w0) * k / 120); v.y -= .2; q.push(v); }
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q), 240, .75, 8, false), new T.MeshBasicMaterial({ color: C(c), transparent: true, opacity: 0, depthWrite: false, fog: false })); m.visible = false; sc.add(m); return m; });
    const topLay = document.createElement('div'); topLay.className = 'mvTop'; topLay.hidden = true; wrap.appendChild(topLay);
    const topItems = [];
    D.M.phases.forEach((p, i) => { const s = D.stat(p), m = P((p.w0 + p.w1) / 2); topItems.push({ v: new T.Vector3(m.x, m.y + 1, m.z), html: `<button type="button" class="ph ${s}" data-tph="${i}">Fase ${p.n} · ${esc(p.name)}<small>${D.dOf(p.w0)} → ${D.dOf(p.w1)}</small></button>` }); });
    obPos.forEach(o => topItems.push({ v: o.v, html: `<button type="button" class="ob${o.ob.auto ? ' au' : ''}" data-tob title="${esc(o.ob.t)}">🧱 ${esc(o.ob.t.length > 42 ? o.ob.t.slice(0, 40) + '…' : o.ob.t)}</button>` }));
    if (D.now >= 0 && D.now <= N) { const q = P(D.now); topItems.push({ v: new T.Vector3(q.x, q.y + 1, q.z), html: `<button type="button" class="me" data-tme>📍 Sei qui · sett. ${Math.floor(D.now) + 1}</button>` }); }
    { const q = P(N + .6); topItems.push({ v: new T.Vector3(q.x, q.y + 8, q.z), html: `<button type="button" class="gl" data-tgl>🏁 Obiettivo · ${D.dOf(N)}</button>` }); }
    topLay.innerHTML = topItems.map(x => x.html).join('');
    const topPri = el => el.classList.contains('me') ? 0 : el.classList.contains('ob') ? 1 : el.classList.contains('gl') ? 2 : 3;
    const topEls = [...topLay.children], pv = new T.Vector3(), hudBox = wrap.querySelector('.mvHud');
    topLay.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tph != null) phPanel(D, wrap, +b.dataset.tph, w => { if (topOn) topBtn.click(); setT(w); }); else if (b.hasAttribute('data-tob')) { if (isProU()) obstPanel(); } else if (b.hasAttribute('data-tme')) topBtn.click(); };
    ['wheel', 'touchstart', 'touchmove', 'mousedown'].forEach(ev => topLay.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    if (topBtn) topBtn.onclick = () => { topOn = !topOn; topBtn.setAttribute('aria-pressed', topOn); topBtn.textContent = topOn ? '↩ Torna sul percorso' : "🛰 Vista dall'alto"; };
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
      const p = P(cW), a = P(cW + 1.4);
      lift += ((topOn ? 1 : 0) - lift) * Math.min(1, dt * 2.2);
      if (lift < .01) { cam.up.copy(upN); cam.position.set(p.x, p.y + 1.7 + Math.sin(cW * 6) * .04, p.z); cam.lookAt(a.x, a.y + 1.4, a.z); }
      else { const e = lift * lift * (3 - 2 * lift), land = cam.aspect > 1.05, tv = Math.tan(30 * Math.PI / 180);
        // percorso lungo il lato lungo dello schermo: in orizzontale su PC (partenza a sinistra), in verticale sul telefono (partenza in basso)
        const along = TB.lz * (land ? 1.16 : 1.42), across = TB.wx * 1.3, H = Math.max(40, land ? Math.max(along / 2 / (tv * cam.aspect), across / 2 / tv) : Math.max(along / 2 / tv, across / 2 / (tv * cam.aspect)));
        const off = H * .18, tx = land ? TB.cx + off : TB.cx, tz = land ? TB.cz : TB.cz + off;
        upT.set(land ? -1 : 0, land ? 0 : 0, land ? 0 : -1).multiplyScalar(e).add(upN.clone().multiplyScalar(1 - e)).normalize(); cam.up.copy(upT);
        cam.position.set(p.x + (tx - p.x) * e, p.y + 1.7 + (H - 1.7) * e, p.z + (tz - p.z) * e);
        const lz = TB.cz - (land ? 0 : TB.lz * .1); cam.lookAt(a.x + (TB.cx - a.x) * e, a.y + 1.4 - 1.4 * e, a.z + (lz - a.z) * e); }
      sc.fog.density = fogD * Math.max(0, 1 - lift * 1.15);
      // dall'alto i cartelli 3D diventano illeggibili: li sostituiscono le etichette HTML; il tracciato si vede come una linea colorata
      { const sgV = lift < .45; if (sgV !== lastSg) { lastSg = sgV; sc.traverse(o => { if (o.userData.sg) o.visible = sgV; }); } topPath.forEach(m => { m.visible = lift > .02; m.material.opacity = Math.min(1, lift * 1.3); }); }
      topLay.hidden = lift < .6; hudBox.style.visibility = lift > .6 ? 'hidden' : '';
      if (!topLay.hidden) { cam.updateMatrixWorld(); const r = wrap.getBoundingClientRect(), placed = [];
        // etichette senza sovrapposizioni: prima "sei qui", ostacoli e obiettivo, poi le fasi; se si toccano scorrono su o giù
        const ord = topItems.map((it, k) => k).sort((a, b) => topPri(topEls[a]) - topPri(topEls[b]));
        ord.forEach(k => { const el = topEls[k]; pv.copy(topItems[k].v).project(cam); const vis = pv.z < 1 && Math.abs(pv.x) < 1.05 && Math.abs(pv.y) < 1.05; el.style.display = vis ? '' : 'none'; if (!vis) return;
          const w = el._w || (el._w = el.offsetWidth), h = el._h || (el._h = el.offsetHeight), x = (pv.x + 1) / 2 * r.width, y = (1 - pv.y) / 2 * r.height;
          let L = Math.max(4, Math.min(r.width - w - 4, x - w / 2)), Tp = el.classList.contains('me') ? y + 14 : el.classList.contains('ob') ? y - h / 2 : y - h - 8;
          const hit = t => placed.some(q => L < q[0] + q[2] + 4 && L + w + 4 > q[0] && t < q[1] + q[3] + 3 && t + h + 3 > q[1]);
          for (let n = 1, t0 = Tp; hit(Tp) && n < 9; n++) Tp = t0 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (h + 4);
          placed.push([L, Tp, w, h]); el.style.left = L.toFixed(0) + 'px'; el.style.top = Tp.toFixed(0) + 'px'; }); }
      if (topBtn && lift > .5) h2.textContent = 'Vista dall\'alto: tutto il percorso in un colpo d\'occhio';
      sun.position.set(p.x + 18, p.y + 34, p.z + 12); sun.target.position.set(p.x, p.y, p.z - 10);
      parts.position.set(p.x, 0, p.z - 14); { const a2 = parts.geometry.attributes.position; for (let i = 0; i < a2.count; i++) { let y = a2.getY(i) - dt * (MT.part === 'snow' ? .9 : MT.part === 'leaves' ? .6 : -.25); if (y < -.5) y = 18; if (y > 18) y = -.4; a2.setY(i, y); if (MT.part === 'fireflies' || MT.part === 'spark') a2.setX(i, a2.getX(i) + Math.sin(t / 700 + i) * dt * .4); } a2.needsUpdate = true; }
      sc.traverse(o => { if (o.userData.beam) { const d = Math.hypot(o.position.x - p.x, o.position.z - p.z); o.material.opacity = .07 * Math.min(1, Math.max(0, (d - 18) / 25)); o.visible = d > 18; } if (o.userData.spin) o.rotation.y += dt * 1.2; if (o.userData.pulse) { const s = 1 + Math.sin(t / 300) * .12; o.scale.set(s, s, s); } if (o.userData.flag) { o.rotation.y = Math.sin(t / 500) * .25; const fp = o.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 2 + t / 250) * .12 * (fp.getX(i) + 1.3)); fp.needsUpdate = true; } });
      R.render(sc, cam); const k = Math.round(cW * 4); if (k !== lastHud) { lastHud = k; hud(); } };
    three = { R, cam, raf: requestAnimationFrame(loop), off: () => { ro.disconnect(); removeEventListener('mousemove', onMm); removeEventListener('mouseup', onMu); removeEventListener('keydown', onKey); sc.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); } };
    hud();
  }
  render();
})();
