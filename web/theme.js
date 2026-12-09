/* Aspetto: tema chiaro/scuro e colori personali (anche generati dall'AI). Caricato nell'<head> per evitare lampi di colore. */
(function () {
  const DEF = { mode: 'auto', blu: '#1572e8', blk: '#0b0d12', ice: '#e7f1fd', bg: '#ffffff' };
  const PRESETS = [['Blu cristallo', DEF], ['Smeraldo', { blu: '#0f9d6e', blk: '#0c1512', ice: '#e3f6ee', bg: '#ffffff' }], ['Viola', { blu: '#7b4dff', blk: '#120d1f', ice: '#efe9ff', bg: '#ffffff' }],
    ['Corallo', { blu: '#e8553f', blk: '#1a0f0d', ice: '#fdece8', bg: '#ffffff' }], ['Oro', { blu: '#c28a12', blk: '#14110a', ice: '#fbf3df', bg: '#fffdf8' }], ['Grafite', { blu: '#3d4a5c', blk: '#0e1014', ice: '#eceff3', bg: '#ffffff' }]];
  const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : null;
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('dcTheme') || '{}')); } catch (e) { return Object.assign({}, DEF); } };
  let T = load(), CUR = { B: DEF.blu, K: DEF.blk, same: true };
  // Ricolora un colore pensato per la palette originale (blu cristallo) verso la palette scelta: grafici, mappa, 3D.
  const toHsl = h => { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let H = 0, S = 0; if (d) { S = d / (1 - Math.abs(2 * l - 1)); H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H = (H * 60 + 360) % 360; } return [H, S, l]; };
  const toHex = (H, S, l) => { H = (H % 360 + 360) % 360; S = Math.max(0, Math.min(1, S)); l = Math.max(0, Math.min(1, l)); const c = (1 - Math.abs(2 * l - 1)) * S, x = c * (1 - Math.abs((H / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = H < 60 ? [c, x, 0] : H < 120 ? [x, c, 0] : H < 180 ? [0, c, x] : H < 240 ? [0, x, c] : H < 300 ? [x, 0, c] : [c, 0, x]; return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); };
  const memo = {};
  function rc(col) {
    const h = hex(col); if (!h || CUR.same) return col;
    const key = CUR.B + CUR.K + h; if (memo[key]) return memo[key];
    if (h === DEF.blk) return memo[key] = CUR.K;
    const [H, S, L] = toHsl(h), [h0, s0, l0] = toHsl(DEF.blu), [h1, s1, l1] = toHsl(CUR.B), [hk, sk] = toHsl(CUR.K);
    let out = h;
    if (S > 0.12 && H > 185 && H < 245) { const w = 1 - Math.abs(2 * L - 1); out = toHex(H + (h1 - h0), s0 ? S * (s1 / s0) : S, L + (l1 - l0) * w); }
    else if (L < 0.3 && H > 185 && H < 245) out = toHex(hk + (H - 218), sk, L); // grigi-blu scuri → accento scuro
    return memo[key] = out;
  }
  window.TH = { rc, recolor: str => CUR.same ? str : String(str).replace(/#[0-9a-f]{6}\b/gi, rc), key: () => CUR.B + CUR.K, get: () => T, set: patch => save(Object.assign({}, T, patch), true) };
  const tag = document.createElement('style'); tag.id = 'dcThemeVars'; document.head.appendChild(tag);
  function apply(t) {
    const B = hex(t.blu) || DEF.blu, K = hex(t.blk) || DEF.blk, I = hex(t.ice) || DEF.ice, W = hex(t.bg) || DEF.bg;
    document.documentElement.dataset.theme = t.mode === 'light' || t.mode === 'dark' ? t.mode : '';
    if (!document.documentElement.dataset.theme) delete document.documentElement.dataset.theme;
    const same = B === DEF.blu && K === DEF.blk && I === DEF.ice && W === DEF.bg;
    const D = `color-mix(in srgb,${K} 88%,black)`; // sfondo scuro
    tag.textContent = same ? '' : `:root{--bg:light-dark(${W},${D});--ice:light-dark(${I},color-mix(in srgb,${B} 14%,${D}));--ice2:light-dark(color-mix(in srgb,${I} 45%,${W}),color-mix(in srgb,${B} 7%,${D}));
--ink:light-dark(color-mix(in srgb,${K} 92%,black),#eef3fa);--line:light-dark(color-mix(in srgb,${B} 18%,${W}),color-mix(in srgb,${B} 24%,${D}));
--blu:light-dark(${B},color-mix(in srgb,${B} 75%,white));--blu2:light-dark(color-mix(in srgb,${B} 70%,black),color-mix(in srgb,${B} 50%,white));--cry:color-mix(in srgb,${B} 55%,white);
--blk:light-dark(${K},color-mix(in srgb,${K} 60%,black))}`;
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = K;
    CUR = { B, K, same }; if (window.BGIMG) window.BGIMG.show(t.img); if (window.TXT) window.TXT.apply(t); try { dispatchEvent(new CustomEvent('dc-theme')); } catch (e) {}
  }
  apply(T);
  function save(t, remote) {
    T = Object.assign({}, DEF, t); localStorage.setItem('dcTheme', JSON.stringify(T)); apply(T);
    const dc = window.DC; if (remote && dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { theme: T }); dc.prof.prefs = prefs; dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id).then(() => {}, () => {}); }
  }
  addEventListener('dc-auth', () => { const p = window.DC && window.DC.prof; if (p && p.prefs && p.prefs.theme && JSON.stringify(p.prefs.theme) !== JSON.stringify(T)) save(p.prefs.theme, false); });

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function open() {
    document.querySelectorAll('.accS').forEach(x => x.remove());
    const start = JSON.parse(JSON.stringify(T)); let cur = JSON.parse(JSON.stringify(T));
    const st = document.createElement('style'); st.textContent = `.thO{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:60;display:flex;align-items:center;justify-content:center;padding:14px}
.thB{background:var(--bg);color:var(--ink);border-radius:20px;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.thB h2{margin:0 0 4px}.thB h3{font-size:15px;margin:18px 0 8px}.thS{display:flex;gap:6px;flex-wrap:wrap}.thS button{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:8px 14px;font:inherit;font-size:14px;cursor:pointer;min-height:40px;display:inline-flex;gap:8px;align-items:center}
.thS button.on{background:var(--blu);color:#fff;border-color:var(--blu)}.thS i{width:16px;height:16px;border-radius:50%;display:inline-block;border:1px solid rgba(0,0,0,.15)}
.thC{display:grid;grid-template-columns:1fr 1fr;gap:10px}.thC label{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:14px;font-weight:600}
.thC input[type=color]{width:42px;height:36px;border:0;padding:0;background:none;cursor:pointer;flex:none}.thC small{display:block;font-weight:400;color:var(--mut);font-size:12px}
.thA{display:flex;gap:8px}.thA input{flex:1}.thM{font-size:13px;font-weight:600;color:var(--mut);margin-top:6px}.thM.err{color:#c62828}
.thF{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:18px}`;
    const o = document.createElement('div'); o.className = 'thO'; o.appendChild(st);
    const box = document.createElement('div'); box.className = 'thB'; o.appendChild(box); document.body.appendChild(o);
    const C = [['blu', 'Colore principale', 'pulsanti, link, evidenze'], ['blk', 'Accento scuro', 'menu laterale, sfondo del tema scuro'], ['ice', 'Sfondo tenue', 'riquadri e schede'], ['bg', 'Sfondo', 'pagina nel tema chiaro']];
    let draw = () => {
      box.innerHTML = `<h2>Aspetto</h2><p class="note" style="margin:0">Vale solo per il tuo account, su tutti i tuoi dispositivi.</p>
        <h3>Tema</h3><div class="thS" id="thMode">${[['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([k, n]) => `<button type="button" data-m="${k}" class="${cur.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <h3>Colori</h3><div class="thS">${PRESETS.map(([n, p], i) => `<button type="button" data-p="${i}" class="${p.blu === cur.blu && p.blk === cur.blk && p.ice === cur.ice && p.bg === cur.bg ? 'on' : ''}"><i style="background:${p.blu}"></i>${n}</button>`).join('')}</div>
        <div class="thC" style="margin-top:10px">${C.map(([k, n, d]) => `<label><input type="color" data-c="${k}" value="${esc(cur[k])}"><span>${n}<small>${d}</small></span></label>`).join('')}</div>
        <div id="thImgSlot"></div><div id="thTxtSlot"></div>
        <h3>Crea i colori con l'AI</h3><div class="thA"><input id="thP" placeholder="es. mare al tramonto, sobrio ed elegante" maxlength="200"><button type="button" class="btn" id="thG">Genera</button></div><div class="thM" id="thMsg"></div>
        <div class="thF"><button type="button" class="chip" id="thR">Ripristina originale</button><span style="flex:1"></span><button type="button" class="chip" id="thX">Annulla</button><button type="button" class="btn" id="thOk">Salva</button></div>`;
    };
    // immagine di sfondo: l'editor (bgimg.js) resta lo stesso anche quando la finestra si ridisegna
    const imgHost = document.createElement('div');
    const msg = (t, err) => { const m = box.querySelector('#thMsg'); if (m) { m.className = 'thM' + (err ? ' err' : ''); m.textContent = t; } };
    const txtHost = document.createElement('div'); let txtDraw = null;
    const _draw = draw; draw = () => { _draw(); const sl = box.querySelector('#thImgSlot'); if (sl) sl.replaceWith(imgHost); const st = box.querySelector('#thTxtSlot'); if (st) { st.replaceWith(txtHost); if (txtDraw) txtDraw(); } };
    if (window.BGIMG) window.BGIMG.editor(imgHost, cur, msg);
    // colori delle scritte (txtcol.js); "singola scritta" salva quello che c'è e chiude la finestra per scegliere sulla pagina
    const commit = async () => { if (window.BGIMG) await window.BGIMG.commit(cur, start.img); save(cur, true); };
    if (window.TXT) txtDraw = window.TXT.editor(txtHost, cur, () => apply(cur), async () => {
      try { await commit(); close(); window.TXT.pick(); } catch (x) { msg('Non salvato: ' + (x.message || x), true); } });
    draw();
    const live = () => apply(cur);
    box.addEventListener('input', e => { const k = e.target.dataset.c; if (k) { cur[k] = e.target.value; live(); box.querySelectorAll('[data-p]').forEach(b => b.classList.remove('on')); } });
    const close = () => o.remove();
    box.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.m) { cur.mode = t.dataset.m; live(); draw(); }
      if (t.dataset.p) { Object.assign(cur, PRESETS[+t.dataset.p][1], { mode: cur.mode }); live(); draw(); }
      if (t.id === 'thR') { Object.assign(cur, DEF, { mode: cur.mode }); live(); draw(); } // l'immagine resta: si toglie con Rimuovi immagine
      if (t.id === 'thX') { if (window.BGIMG) window.BGIMG.discard(); apply(start); close(); }
      if (t.id === 'thOk') {
        t.disabled = true; const lb = t.textContent;
        try { if (cur.img && /^pend:/.test(cur.img.path)) t.textContent = 'Carico l\'immagine…';
          await commit(); close(); }
        catch (x) { msg('Immagine non salvata: ' + (x.message || x) + '. Riprova tra poco.', true); t.disabled = false; t.textContent = lb; }
      }
      if (t.id === 'thG') {
        const p = box.querySelector('#thP').value.trim(); const m = box.querySelector('#thMsg'); if (!p) { m.textContent = 'Descrivi lo stile che vuoi.'; return; }
        t.disabled = true; m.className = 'thM'; m.textContent = 'Creo la palette…';
        try {
          let au = {}; try { const D = window.DC; if (D && D.sb) { const { data } = await D.sb.auth.getSession(); if (data.session) au = { authorization: 'Bearer ' + data.session.access_token }; } } catch (x) {}
          const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', ...au }, body: JSON.stringify({ mode: 'palette', prompt: p }) });
          const j = await r.json().catch(() => ({})); if (!r.ok || !hex(j.blu)) throw new Error(j.error || 'risposta non valida');
          ['blu', 'blk', 'ice', 'bg'].forEach(k => { if (hex(j[k])) cur[k] = hex(j[k]); }); live(); draw();
          const m2 = box.querySelector('#thMsg'); m2.textContent = (j.name ? '«' + j.name + '». ' : '') + 'Se ti piace premi Salva, altrimenti ritocca i colori o rigenera.'; box.querySelector('#thP').value = p;
        } catch (x) { const m2 = box.querySelector('#thMsg'); m2.className = 'thM err'; m2.textContent = 'Non riuscito: ' + (x.message || x); t.disabled = false; }
      }
    });
    o.addEventListener('click', e => { if (e.target === o) { if (window.BGIMG) window.BGIMG.discard(); apply(start); close(); } });
  }
  window.openTheme = open;
  // pulsante "Aspetto" nel menu account (mobile) e nella barra laterale
  const add = () => {
    document.querySelectorAll('.accS .bx').forEach(bx => { if (bx.querySelector('[data-xth]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.xth = 1; b.textContent = 'Aspetto: tema, colori e sfondo'; b.onclick = open; const x = bx.querySelector('[data-a="x"]'); x ? x.before(b) : bx.appendChild(b); });
    document.querySelectorAll('.acc').forEach(a => { if (a.querySelector('[data-xth]')) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.xth = 1; b.title = 'Aspetto: tema, colori e sfondo'; b.setAttribute('aria-label', 'Aspetto'); b.textContent = '🎨'; b.onclick = open; a.insertBefore(b, a.querySelector('button,a.lk')); });
  };
  const boot = () => { add(); new MutationObserver(add).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) boot(); else addEventListener('DOMContentLoaded', boot);
})();
