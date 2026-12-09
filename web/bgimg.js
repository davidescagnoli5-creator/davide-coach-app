/* Immagine di sfondo personale (finestra Aspetto). Sta dietro a tutta l'app, sopra il colore di sfondo:
   la trasparenza decide quanto colore si vede attraverso. Configurazione in T.img di theme.js
   { path, x, y, z, t }: x/y spostamento in frazioni dello schermo, z zoom rispetto a "copre lo schermo", t trasparenza 0..0.95.
   Il file sta nel bucket privato "sfondi" (<id utente>/<ora>.webp) e in IndexedDB per l'apertura istantanea e offline. */
(function () {
  const BUCKET = 'sfondi', MAXSIDE = 2560, MAXPX = 2560 * 1700;
  const URLS = {}, DIM = {};
  let pend = null; // immagine scelta ma non ancora salvata {path, blob}
  // --- IndexedDB: blob per percorso ---
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('dcBg', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const idb = (mode, fn) => db().then(d => new Promise((res, rej) => { const tx = d.transaction('f', mode), q = fn(tx.objectStore('f')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }));
  const getB = p => idb('readonly', s => s.get(p)).catch(() => null);
  const putB = (p, b) => idb('readwrite', s => s.put(b, p)).catch(() => null);
  const delB = p => idb('readwrite', s => s.delete(p)).catch(() => null);

  const sb = () => window.DC && window.DC.sb && window.DC.me ? window.DC : null;
  const LOADING = {};
  function urlFor(path) {
    if (!path) return Promise.resolve(null);
    if (URLS[path]) return Promise.resolve(URLS[path]);
    return LOADING[path] || (LOADING[path] = load(path).finally(() => { delete LOADING[path]; }));
  }
  async function load(path) {
    if (pend && pend.path === path) return URLS[path] = URL.createObjectURL(pend.blob);
    let b = await getB(path);
    if (!b && !/^(local|pend):/.test(path) && sb()) {
      const r = await sb().sb.storage.from(BUCKET).download(path);
      if (r.data) { b = r.data; putB(path, b); }
    }
    return b ? (URLS[path] = URL.createObjectURL(b)) : null;
  }
  const dims = url => DIM[url] ? Promise.resolve(DIM[url]) : new Promise((res, rej) => { const i = new Image(); i.onload = () => res(DIM[url] = [i.naturalWidth || 1920, i.naturalHeight || 1080]); i.onerror = rej; i.src = url; });

  // posizione: l'immagine a zoom 1 copre l'area (come background-size:cover), poi zoom e spostamento
  function place(img, W, H, d, c) {
    const s = Math.max(W / d[0], H / d[1]) * (c.z || 1), w = d[0] * s, h = d[1] * s;
    img.style.width = w + 'px'; img.style.height = h + 'px';
    img.style.left = ((W - w) / 2 + (c.x || 0) * W) + 'px'; img.style.top = ((H - h) / 2 + (c.y || 0) * H) + 'px';
    img.style.opacity = String(1 - Math.min(0.95, Math.max(0, c.t ?? 0.6)));
  }

  // --- livello dietro all'app ---
  const css = document.createElement('style');
  css.textContent = `#dcBgL{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}#dcBgL img,.thFr img{position:absolute;max-width:none;max-height:none;user-select:none;-webkit-user-drag:none}
.thI{display:grid;gap:10px}.thFr{position:relative;overflow:hidden;border-radius:14px;border:1px solid var(--line);background:var(--page,var(--bg));touch-action:none;cursor:grab;width:100%;max-height:300px;margin:0 auto}
.thFr.drag{cursor:grabbing}.thFr .hint{position:absolute;left:8px;bottom:8px;font-size:12px;font-weight:600;background:rgba(11,13,18,.62);color:#fff;border-radius:8px;padding:3px 8px;pointer-events:none}
.thFr .mk{position:absolute;inset:14% 12% auto 30%;height:34%;border-radius:12px;background:var(--bg);box-shadow:0 6px 18px rgba(0,0,0,.18);pointer-events:none;opacity:.96}
.thFr .mk.b{inset:auto 12% 12% 30%;height:28%}.thFr .mk.s{inset:0 auto 0 0;width:18%;height:auto;border-radius:0;background:var(--blk)}
.thSl{display:grid;grid-template-columns:110px 1fr 52px;align-items:center;gap:8px;font-size:14px;font-weight:600}.thSl output{font-size:13px;color:var(--mut);text-align:right}
.thSl input[type=range]{width:100%}.thI .note{margin:0;font-size:12.5px}`;
  document.head.appendChild(css);
  let layer = null, lImg = null, cfg = null, tok = 0;
  const bgEv = () => { try { dispatchEvent(new Event('dc-bg')); } catch (e) {} }; // txtcol.js ricalcola il contrasto delle scritte
  function ensure() {
    if (layer || !document.body) return layer;
    layer = document.createElement('div'); layer.id = 'dcBgL'; layer.setAttribute('aria-hidden', 'true');
    layer.hidden = true; lImg = document.createElement('img'); lImg.alt = ''; lImg.decoding = 'async'; lImg.onload = bgEv; layer.appendChild(lImg);
    document.body.prepend(layer); return layer;
  }
  async function show(c) {
    cfg = c && c.path ? c : null; const my = ++tok;
    if (!document.body) return addEventListener('DOMContentLoaded', () => show(cfg), { once: true });
    if (!cfg) { if (layer) layer.hidden = true; document.documentElement.classList.remove('dcBgOn'); bgEv(); return; }
    ensure();
    const u = await urlFor(cfg.path).catch(() => null); if (my !== tok) return;
    if (!u) { layer.hidden = true; return; }
    const d = await dims(u).catch(() => null); if (my !== tok) return; if (!d) { layer.hidden = true; return; }
    if (lImg.getAttribute('src') !== u) lImg.src = u;
    place(lImg, innerWidth, innerHeight, d, cfg); layer.hidden = false; document.documentElement.classList.add('dcBgOn'); bgEv();
  }
  addEventListener('resize', () => { if (cfg) show(cfg); });
  // nuovo dispositivo: il file arriva da Supabase solo dopo l'accesso
  addEventListener('dc-auth', () => { const t = window.TH && TH.get && TH.get(); if (t && t.img) show(t.img); });

  // --- da qualsiasi formato a un'immagine leggera (lato più lungo 2560 px) ---
  let heic = null;
  const loadHeic = () => heic || (heic = new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/vendor/heic-to.js'; s.onload = () => window.HeicTo ? res(window.HeicTo) : rej(new Error('convertitore HEIC non disponibile')); s.onerror = () => rej(new Error('convertitore HEIC non scaricato')); document.head.appendChild(s); }));
  const decode = blob => new Promise((res, rej) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => res(i); i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('formato non leggibile')); }; i.src = u; });
  const isHeicName = f => /\.(heic|heif)$/i.test(f.name || '') || /hei[cf]/i.test(f.type || '');
  async function prep(file) {
    let img = null;
    if (!isHeicName(file)) img = await decode(file).catch(() => null);
    if (!img) {
      const H = await loadHeic().catch(e => { if (isHeicName(file)) throw e; return null; });
      const conv = H && (typeof H === 'function' ? H : H.heicTo), isH = H && (H.isHeic || (typeof H.heicTo === 'object' && H.heicTo.isHeic));
      if (!conv || !(isHeicName(file) || (isH && await isH(file).catch(() => false)))) throw new Error('questo file non è un\'immagine che il browser sa aprire');
      img = await decode(await conv({ blob: file, type: 'image/jpeg', quality: 0.92 }));
    }
    let w = img.naturalWidth || 1920, h = img.naturalHeight || 1080;
    const k = Math.min(1, MAXSIDE / Math.max(w, h), Math.sqrt(MAXPX / (w * h)));
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cw, ch);
    URL.revokeObjectURL(img.src);
    const out = (t, q) => new Promise(r => cv.toBlob(b => r(b), t, q));
    let b = await out('image/webp', 0.86);
    if (!b || b.type !== 'image/webp') b = await out('image/jpeg', 0.88);
    if (!b) throw new Error('compressione non riuscita');
    return b;
  }

  // --- editor dentro la finestra Aspetto: cur.img viene modificato sul posto ---
  function editor(host, cur, onMsg) {
    const fi = document.createElement('input'); fi.type = 'file'; fi.hidden = true;
    fi.accept = 'image/*,.heic,.heif,.avif,.webp,.tif,.tiff,.bmp,.gif,.svg,.jpg,.jpeg,.png';
    const draw = () => {
      const c = cur.img;
      host.innerHTML = `<h3>Immagine di sfondo</h3><div class="thI">${c ? `
        <div class="thFr" id="thFr">${innerWidth > 900 ? '<i class="mk s"></i>' : ''}<img alt="" draggable="false"><i class="mk"></i><i class="mk b"></i><span class="hint">Trascina per spostare · rotella o due dita per lo zoom</span></div>
        <label class="thSl">Zoom<input type="range" id="thZ" min="20" max="400" step="1" value="${Math.round((c.z || 1) * 100)}"><output id="thZo">${Math.round((c.z || 1) * 100)}%</output></label>
        <label class="thSl">Trasparenza<input type="range" id="thT" min="0" max="95" step="1" value="${Math.round((c.t ?? 0.6) * 100)}"><output id="thTo">${Math.round((c.t ?? 0.6) * 100)}%</output></label>
        <p class="note">Più trasparenza = più colore di sfondo e meno immagine. Le finestrelle restano piene, quindi sempre leggibili.</p>
        <div class="thS"><button type="button" id="thIP">Cambia immagine</button><button type="button" id="thIC">Centra</button><button type="button" id="thID">Rimuovi immagine</button></div>`
        : `<div class="thS"><button type="button" id="thIP">Scegli un'immagine</button></div>
        <p class="note">Una foto del tuo studio, un paesaggio, il tuo logo: va bene qualsiasi immagine (anche HEIC dell'iPhone). Se è molto grande la riduco io.</p>`}</div>`;
      host.appendChild(fi);
      if (c) frame();
    };
    let fr = null, fImg = null, fd = null;
    async function frame() {
      fr = host.querySelector('#thFr'); fImg = fr.querySelector('img');
      const u = await urlFor(cur.img.path); if (!u || !fr.isConnected) return;
      fd = await dims(u).catch(() => null); if (!fd) return onMsg('Questa immagine non si apre più: scegline un\'altra.', true); fImg.src = u; size(); sync();
    }
    const size = () => { const W = fr.clientWidth || 300; fr.style.height = Math.min(300, W * innerHeight / innerWidth) + 'px'; };
    let raf = 0;
    function sync() {
      if (!cur.img) return;
      if (fr && fd) { const W = fr.clientWidth, H = fr.clientHeight; place(fImg, W, H, fd, cur.img); }
      const z = host.querySelector('#thZ'), zo = host.querySelector('#thZo');
      if (z && document.activeElement !== z) z.value = Math.round(cur.img.z * 100); if (zo) zo.textContent = Math.round(cur.img.z * 100) + '%';
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => show(cur.img));
    }
    const zoomBy = f => { cur.img.z = Math.min(4, Math.max(0.2, cur.img.z * f)); sync(); };
    host.addEventListener('input', e => {
      if (!cur.img) return;
      if (e.target.id === 'thZ') { cur.img.z = e.target.value / 100; sync(); }
      if (e.target.id === 'thT') { cur.img.t = e.target.value / 100; host.querySelector('#thTo').textContent = e.target.value + '%'; sync(); }
    });
    host.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'thIP') fi.click();
      if (b.id === 'thIC') { Object.assign(cur.img, { x: 0, y: 0, z: 1 }); sync(); }
      if (b.id === 'thID') { cur.img = null; show(null); draw(); }
    });
    fi.addEventListener('change', async () => {
      const f = fi.files && fi.files[0]; fi.value = ''; if (!f) return;
      const bt = host.querySelector('#thIP'); if (bt) { bt.disabled = true; bt.textContent = 'Preparo l\'immagine…'; }
      onMsg('');
      try {
        const blob = await prep(f);
        pend = { path: 'pend:' + Date.now(), blob };
        cur.img = Object.assign({ x: 0, y: 0, z: 1, t: 0.6 }, cur.img && { t: cur.img.t }, { path: pend.path });
        draw(); show(cur.img);
        onMsg('Spostala e regola zoom e trasparenza, poi premi Salva.');
      } catch (x) { onMsg('Non riesco ad aprire questa immagine: ' + (x.message || x), true); draw(); }
    });
    // trascinamento, rotella e pizzico (due dita)
    const P = new Map(); let pinch = 0;
    host.addEventListener('pointerdown', e => { if (!e.target.closest('#thFr') || !cur.img) return; fr.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); fr.classList.add('drag'); if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    host.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId) || !cur.img) return; const o = P.get(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) { cur.img.x = Math.max(-1.5, Math.min(1.5, cur.img.x + (e.clientX - o[0]) / fr.clientWidth)); cur.img.y = Math.max(-1.5, Math.min(1.5, cur.img.y + (e.clientY - o[1]) / fr.clientHeight)); sync(); }
      else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; }
    });
    const up = e => { P.delete(e.pointerId); pinch = 0; if (!P.size && fr) fr.classList.remove('drag'); };
    host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
    host.addEventListener('wheel', e => { if (!e.target.closest('#thFr') || !cur.img) return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    const ro = new ResizeObserver(() => { if (fr && fr.isConnected) { size(); sync(); } }); ro.observe(host);
    draw();
  }

  // Al Salva: carica l'immagine nuova (se c'è) e cancella quella vecchia. Lancia un errore se il caricamento fallisce.
  async function commit(cur, old) {
    const oldP = old && old.path;
    if (cur.img && pend && cur.img.path === pend.path) {
      const D = sb(); let path;
      if (D) {
        const ext = pend.blob.type === 'image/webp' ? 'webp' : 'jpg';
        path = `${D.me.id}/${Date.now()}.${ext}`;
        const r = await D.sb.storage.from(BUCKET).upload(path, pend.blob, { contentType: pend.blob.type, cacheControl: '31536000', upsert: false });
        if (r.error) throw new Error(r.error.message || 'caricamento non riuscito');
      } else path = 'local:' + Date.now();
      await putB(path, pend.blob); URLS[path] = URLS[pend.path] || URL.createObjectURL(pend.blob);
      cur.img.path = path; pend = null;
    }
    const newP = cur.img && cur.img.path;
    if (oldP && oldP !== newP) { delB(oldP); const D = sb(); if (D && !/^(local|pend):/.test(oldP)) D.sb.storage.from(BUCKET).remove([oldP]).then(() => {}, () => {}); }
  }
  const discard = () => { pend = null; };

  window.BGIMG = { show, editor, commit, discard, prep, place };
  if (window.TH && TH.get) { const t = TH.get(); if (t && t.img) show(t.img); }
})();
