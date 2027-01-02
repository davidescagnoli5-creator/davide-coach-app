/* r209: indirizzi delle notifiche con un elemento preciso, es. #anamnesi?xf=123 (questionario 123). Si toglie la parte dopo «?»
   prima che le sezioni leggano l'indirizzo e si ricorda l'elemento da aprire. Funziona anche con l'app Android, che cambia solo il #. */
(function () { function norm() { const m = /^#([\w-]+)\?(.*)$/.exec(location.hash); if (!m) return; const q = new URLSearchParams(m[2]); const xf = q.get('xf'), n = q.get('n'), ref = q.get('ref');
    if (!xf && !n && !ref) return;
    try { if (xf) sessionStorage.setItem('xfOpen', xf); if (n || ref) sessionStorage.setItem('nlGo', JSON.stringify({ sec: m[1], n: n || '', ref: ref || '', t: Date.now() })); } catch (e) {}
    history.replaceState(history.state, '', location.pathname + location.search + '#' + m[1]);
    if (n || ref) setTimeout(() => { try { dispatchEvent(new Event('dc-nlink')); } catch (e) {} }, 0); } /* r213: n=elemento preciso della notifica (wl-ID, en-ID, chat-ID…), lo apre notiflink.js */
  norm(); addEventListener('hashchange', norm); })();
/* Aspetto: tema chiaro/scuro e colori personali (anche generati dall'AI). Caricato nell'<head> per evitare lampi di colore. */
(function () {
  const DEF = { mode: 'auto', blu: '#1572e8', blk: '#0b0d12', ice: '#e7f1fd', bg: '#ffffff', txGreet: '', txHero: '', txHead: '', txBody: '', txMut: '', txAcc: '', txOnacc: '', txErr: '', txOk: '', txWarn: '', txW: {}, el: {} }; // tx*: colori dei testi scelti dal coach (vuoto = colore originale); el: colori per singolo elemento (tasto destro / pressione lunga)
  const PRESETS = [['Blu cristallo', DEF], ['Smeraldo', { blu: '#0f9d6e', blk: '#0c1512', ice: '#e3f6ee', bg: '#ffffff' }], ['Viola', { blu: '#7b4dff', blk: '#120d1f', ice: '#efe9ff', bg: '#ffffff' }],
    ['Corallo', { blu: '#e8553f', blk: '#1a0f0d', ice: '#fdece8', bg: '#ffffff' }], ['Oro', { blu: '#c28a12', blk: '#14110a', ice: '#fbf3df', bg: '#fffdf8' }], ['Grafite', { blu: '#3d4a5c', blk: '#0e1014', ice: '#eceff3', bg: '#ffffff' }]];
  const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : null;
  // contrasto WCAG: serve per avvisare quando un testo scelto si legge male sullo sfondo
  const mix = (a, b, w) => { const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = n(a), B = n(b); return '#' + A.map((v, i) => Math.round(v * w + B[i] * (1 - w)).toString(16).padStart(2, '0')).join(''); };
  const lum = h => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(parseInt(h.slice(1, 3), 16)) + 0.7152 * f(parseInt(h.slice(3, 5), 16)) + 0.0722 * f(parseInt(h.slice(5, 7), 16)); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // colori effettivi (testo e fondo) di ogni ruolo nei temi chiaro e scuro, con la palette t
  function eff(t) {
    const B = hex(t.blu) || DEF.blu, K = hex(t.blk) || DEF.blk, I = hex(t.ice) || DEF.ice, W = hex(t.bg) || DEF.bg;
    const D = mix(K, '#000000', 0.88), inkL = mix(K, '#000000', 0.92), inkD = '#eef3fa', bluD = mix(B, '#ffffff', 0.75), blu2L = mix(B, '#000000', 0.7), blu2D = mix(B, '#ffffff', 0.5);
    const base = { txBody: [inkL, inkD], txMut: ['#5b6472', '#a9b4c6'], txAcc: [blu2L, blu2D], txOnacc: ['#ffffff', '#ffffff'], txErr: ['#c62828', '#ffb4b4'], txOk: ['#1b7f3a', '#bfe5cb'], txWarn: ['#8a5a00', '#e2a33a'] };
    base.txHead = base.txBody; base.txGreet = base.txBody; base.txHero = base.txMut;
    const out = {};
    for (const k in base) { const c = hex(t[k]); out[k] = { fg: c ? [c, c] : base[k], bg: k === 'txOnacc' ? [B, bluD] : [W, D] }; }
    return out;
  }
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
  window.TH = { rc, recolor: str => CUR.same ? str : String(str).replace(/#[0-9a-f]{6}\b/gi, rc), key: () => CUR.B + CUR.K, get: () => T, els: () => (T && T.el) || {}, setEl: (k, v) => { T.el = T.el || {}; if (v && (v.fg || v.bg || v.w)) T.el[k] = v; else delete T.el[k]; save(T, true); } };

  // spessori dei testi (r19): stessa granularita' dei colori tx* — categoria generale qui, singolo elemento in elcolor (v.w)
  const TXW_OK = [400, 500, 600, 700, 800];
  const TXW_SEL = { txBody: 'body', txHead: ':where(h1,h2,h3,h4,h5,h6)', txGreet: '#oH,.dc-greet', txHero: '#v-oggi .sub,.dc-greet-sub,#hmBox h2', txMut: ':where(.note,.sub,small)', txAcc: '.lnk,.btn.ghost', txOnacc: '.btn:not(.ghost),nav.side a,#toast', txErr: ':where(.err,.error,.thM.err)', txOk: ':where(.ok,.success)', txWarn: ':where(.warn,.warning)' };
  function txWeightCss(txW) {
    if (!txW || typeof txW !== 'object') return '';
    return Object.keys(TXW_SEL).filter(k => TXW_OK.includes(+txW[k])).map(k => `${TXW_SEL[k]}{font-weight:${+txW[k]}}`).join('');
  }
  const tag = document.createElement('style'); tag.id = 'dcThemeVars'; document.head.appendChild(tag);
  function apply(t) {
    const B = hex(t.blu) || DEF.blu, K = hex(t.blk) || DEF.blk, I = hex(t.ice) || DEF.ice, W = hex(t.bg) || DEF.bg;
    document.documentElement.dataset.theme = t.mode === 'light' || t.mode === 'dark' ? t.mode : '';
    if (!document.documentElement.dataset.theme) delete document.documentElement.dataset.theme;
    const same = B === DEF.blu && K === DEF.blk && I === DEF.ice && W === DEF.bg;
    const D = `color-mix(in srgb,${K} 88%,black)`; // sfondo scuro
    // colori dei testi: entrano solo se il coach li ha scelti; senza scelte restano quelli originali.
    // r380: in tema scuro, se un colore personalizzato ha contrasto WCAG < 4.5 su sfondo scuro, usa automaticamente
    // una variante leggibile (light-dark) senza mai cancellare la scelta salvata per il tema chiaro.
    const lum = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0); };
    const ctr = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
    const best = bg => ctr('#ffffff', bg) >= ctr('#0b0d12', bg) ? '#ffffff' : '#0b0d12';
    const DARK_BG = '#0c0f15';
    const ld = (col, darkFb) => `light-dark(${col},${ctr(col, DARK_BG) >= 4.5 ? col : darkFb})`;
    const tx = k => hex(t[k]);
    let txCss = '';
    if (tx('txBody') || tx('txMut') || tx('txAcc') || tx('txHead') || tx('txGreet') || tx('txHero') || tx('txOnacc') || tx('txErr') || tx('txOk') || tx('txWarn')) {
      const v = [];
      if (tx('txBody')) { const c = ld(tx('txBody'), '#eef3fa'); v.push(`--ink:${c};--tx-body:${c}`); }
      if (tx('txMut')) { const c = ld(tx('txMut'), '#b8c7dc'); v.push(`--mut:${c};--tx-mut:${c}`); }
      if (tx('txAcc')) { const c = ld(tx('txAcc'), '#7ab3ff'); v.push(`--blu2:${c}`); }
      if (tx('txHead')) v.push(`--tx-head:${ld(tx('txHead'), '#eef3fa')}`);
      if (tx('txGreet')) v.push(`--tx-greet:${ld(tx('txGreet'), '#eef3fa')}`);
      if (tx('txHero')) v.push(`--tx-hero:${ld(tx('txHero'), '#b8c7dc')}`);
      if (tx('txOnacc')) v.push(`--tx-onacc:${tx('txOnacc')}`);
      if (tx('txErr')) v.push(`--tx-err:${ld(tx('txErr'), '#ffb4b4')}`);
      if (tx('txOk')) v.push(`--tx-ok:${ld(tx('txOk'), '#9be6b2')}`);
      if (tx('txWarn')) v.push(`--tx-warn:${ld(tx('txWarn'), '#f3c46b')}`);
      txCss = `:root{${v.join(';')}}` + (tx('txAcc') ? `.lnk,.btn.ghost{color:${ld(tx('txAcc'), '#7ab3ff')}}` : '');
    }
    // barra di navigazione sempre leggibile (segnalazione #14): se il testo scelto per pulsanti e menu si confonde con lo sfondo
    // della barra (es. nero su nero o su blu scuro), sulla barra si usa bianco o nero, quello che si legge meglio. Le scelte restano salvate.
    const on = tx('txOnacc'); let navCss = '';
    if (on && ctr(on, K) < 3) navCss += `.tabs a:not(.on),nav.side a:not(.on){color:${best(K)}!important}`;
    if (on && ctr(on, B) < 3) navCss += `.tabs a.on,nav.side a.on{color:${best(B)}!important}`;
    tag.textContent = navCss + txWeightCss(t.txW) + (same ? '' : `:root{--bg:light-dark(${W},${D});--ice:light-dark(${I},color-mix(in srgb,${B} 14%,${D}));--ice2:light-dark(color-mix(in srgb,${I} 45%,${W}),color-mix(in srgb,${B} 7%,${D}));
--ink:light-dark(color-mix(in srgb,${K} 92%,black),#eef3fa);--line:light-dark(color-mix(in srgb,${B} 18%,${W}),color-mix(in srgb,${B} 24%,${D}));
--blu:light-dark(${B},color-mix(in srgb,${B} 75%,white));--blu2:light-dark(color-mix(in srgb,${B} 70%,black),color-mix(in srgb,${B} 50%,white));--cry:color-mix(in srgb,${B} 55%,white);
--blk:light-dark(${K},color-mix(in srgb,${K} 60%,black));--bar:light-dark(${K},color-mix(in srgb,${K} 60%,black));--mut:light-dark(#566173,#b8c7dc)}`) + txCss;
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = K;
    CUR = { B, K, same }; if (window.BGIMG) window.BGIMG.show(t.img); try { dispatchEvent(new CustomEvent('dc-theme')); } catch (e) {}
  }
  apply(T);
  // r143: scrive UNA scelta in profiles.prefs partendo dalle preferenze attuali sul server (non dalla copia in memoria,
  // che all'apertura è quella dell'ultima visita): così salvare il tema non riporta indietro la barra e viceversa.
  // Aggiorna anche la copia del profilo usata all'apertura successiva.
  window.PREFS_PUT = async function (key, val) {
    const d = window.DC; if (!(d && d.sb && d.me && d.prof)) return { error: null };
    let base = null;
    try { const r = await d.sb.from('profiles').select('prefs').eq('id', d.me.id).maybeSingle(); if (r && !r.error && r.data) base = r.data.prefs || {}; } catch (e) {}
    const prefs = Object.assign({}, base || d.prof.prefs || {}, { [key]: val });
    d.prof.prefs = prefs;
    let r; try { r = await d.sb.from('profiles').update({ prefs }).eq('id', d.me.id); } catch (e) { r = { error: e }; }
    if (r && !r.error && window.SWR) { try { SWR.set('prof:' + d.me.id, JSON.parse(JSON.stringify(d.prof))); } catch (e) {} }
    return r || { error: null };
  };
  function save(t, remote) {
    T = Object.assign({}, DEF, t); localStorage.setItem('dcTheme', JSON.stringify(T)); apply(T);
    const dc = window.DC; if (remote && dc && dc.sb && dc.me && dc.prof) { dc.prof.prefs = Object.assign({}, dc.prof.prefs || {}, { theme: T });
      const v = T, put = n => window.PREFS_PUT('theme', v).then(r => { if (r && r.error && n < 2) setTimeout(() => put(n + 1), 1500); }, () => { if (n < 2) setTimeout(() => put(n + 1), 1500); });
      put(0); }
  }
  // al login il tema del server vince sui colori generali, ma i colori per elemento locali non si perdono:
  // si uniscono (locale vince sulle singole chiavi) e se il server è indietro lo si aggiorna
  const syncSrv = () => { const p = window.DC && window.DC.prof; if (!p || !p.prefs || !p.prefs.theme) { if (T.el && Object.keys(T.el).length) save(T, true); return; }
    const srv = p.prefs.theme, merged = Object.assign({}, srv, { el: Object.assign({}, srv.el || {}, T.el || {}) });
    if (JSON.stringify(merged) === JSON.stringify(T)) return;
    save(merged, JSON.stringify(merged) !== JSON.stringify(srv)); };
  addEventListener('dc-auth', syncSrv);
  addEventListener('dc-prof', syncSrv); // r143: profilo aggiornato dal server (dopo quello dell'ultima visita)

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // default professionista per le equivalenze alimentari (livello 1 della cascata): profiles.prefs.altRef + copia locale
  const altRefCur = () => { const p = window.DC && DC.prof && DC.prof.prefs && DC.prof.prefs.altRef; return ['kcal', 'p', 'c', 'f'].includes(p) ? p : (localStorage.getItem('altRefPro') || 'kcal'); };
  window.ALTREF = { get: altRefCur };
  const autosaveCur = () => { const p = window.DC && DC.prof && DC.prof.prefs; if (p && typeof p.autosave === 'boolean') return p.autosave; try { return localStorage.getItem('planAutosavePro') === '1'; } catch (e) { return false; } };
  // messaggio guida dell'assistente del coach: di default visibile, spegnibile da Aspetto (profiles.prefs.cgGuide)
  const cgGuideCur = () => { const p = window.DC && DC.prof && DC.prof.prefs && DC.prof.prefs.cgGuide; return p === true; }; // default OFF per tutti (Davide 2026-12-11)
  // tasto Invio nelle note esercizio su PC (Davide 20/12): 'newline' (predefinito, com'era) o 'send'; profiles.prefs.noteEnter + copia locale
  const noteEnterCur = () => { const p = window.DC && DC.prof && DC.prof.prefs && DC.prof.prefs.noteEnter; if (p === 'send' || p === 'newline') return p; try { return localStorage.getItem('noteEnter') === 'send' ? 'send' : 'newline'; } catch (e) { return 'newline'; } };
  window.NOTEENTER = { get: noteEnterCur };
  const cvAutoCur = () => { const p = window.DC && DC.prof && DC.prof.prefs && DC.prof.prefs.cvAutoRead; return p === true; }; // lettura vocale automatica: default OFF
  let welcomeOnCache = false; // interruttore Messaggio iniziale AI: stato da automations (kind welcome), caricato all'apertura di Aspetto
  const loadWelcomeOn = async () => { const dc = window.DC; if (!dc || !dc.sb || !dc.me) return; try { const { data } = await dc.sb.from('automations').select('active').eq('pro_id', dc.me.id).eq('kind', 'welcome').maybeSingle(); welcomeOnCache = !!(data && data.active); const c = document.querySelector('#thWelcomeOn'); if (c) c.checked = welcomeOnCache; } catch (e) {} };
  // chat trasparente: foto personale del coach, immagine del Coach AI, testo di benvenuto ({nome})
  const chWelcome = () => { const p = window.DC && DC.prof; if (!p) return ''; return p.welcome_text || (p.prefs && p.prefs.welcome_text) || ''; };
  // anteprima nelle impostazioni: solo l'immagine di quella voce (niente ripiego sulla foto del coach, così si capisce se è salvata)
  const chOwn = (ai) => { const p = window.DC && DC.prof; if (!p) return ''; const pf = p.prefs || {}; return ai ? (p.avatar_ai_url || pf.avatar_ai_url || '') : (p.avatar_url || pf.avatar_url || p.avatar_path || ''); };
  const chAvBox = (ai) => { const u = chOwn(ai); const isUrl = /^(https?:|data:|blob:)/.test(u); return `<div style="display:flex;gap:10px;align-items:center;margin:6px 0"><span style="width:44px;height:44px;border-radius:50%;background:var(--blu);display:grid;place-items:center;overflow:hidden;flex:none;position:relative">${u ? `<img ${isUrl ? `src="${esc(u)}"` : `data-thav="${esc(u)}"`} alt="" style="width:100%;height:100%;object-fit:cover">` : ''}${ai ? '<span style="position:absolute;right:0;bottom:0;background:var(--blu);color:#fff;font-size:9px;font-weight:800;border-radius:99px;padding:1px 5px">AI</span>' : ''}</span><label style="font-size:14px;font-weight:600">${ai ? 'Immagine del Coach AI' : 'La tua foto personale'}<small style="display:block;font-weight:400;color:var(--mut)">${u ? 'Salvata. Scegli un altro file per cambiarla.' : 'Nessuna immagine ancora.'}</small><input type="file" accept="image/*" id="${ai ? 'thAvAi' : 'thAvCoach'}" style="display:block;margin-top:4px;font-weight:400"></label></div>`; };
  // percorsi nello storage privato (bucket media, es. immagine AI caricata da «La mia AI»): URL firmato dopo il disegno
  const chAvResolve = async (root) => { const dc = window.DC; if (!dc || !dc.sb || !root) return; for (const im of root.querySelectorAll('img[data-thav]')) { try { const r = await dc.sb.storage.from('media').createSignedUrl(im.dataset.thav, 3600); if (r.data && r.data.signedUrl) im.src = r.data.signedUrl; } catch (e) {} } };
  // foto ridimensionata (lato lungo max px) in JPEG: caricamento veloce anche da telefono; se il browser non decodifica, file originale
  const shrinkImg = (f, max) => new Promise(ok => { const orig = { blob: f, type: f.type || 'image/jpeg', ext: ((f.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg' };
    try { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { try { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => ok(b ? { blob: b, type: 'image/jpeg', ext: 'jpg' } : orig), 'image/jpeg', 0.86); } catch (e) { ok(orig); } };
      im.onerror = () => { URL.revokeObjectURL(u); ok(orig); }; im.src = u; } catch (e) { ok(orig); } });
  // section: 'tema' | 'byok' | 'assistente' | 'autosave' | 'chat' | 'aicol' — apre Aspetto già scorrrato a quella sezione
  function open(section) {
    document.querySelectorAll('.accS').forEach(x => x.remove());
    const start = JSON.parse(JSON.stringify(T)); let cur = JSON.parse(JSON.stringify(T));
    const st = document.createElement('style'); st.textContent = `.thO{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:60;display:flex;align-items:center;justify-content:center;padding:14px}
.thB{background:var(--bg);color:var(--ink);border-radius:20px;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.thB h2{margin:0 0 4px}.thB h3{font-size:15px;margin:18px 0 8px}.thS{display:flex;gap:6px;flex-wrap:wrap}.thS button{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:8px 14px;font:inherit;font-size:14px;cursor:pointer;min-height:40px;display:inline-flex;gap:8px;align-items:center}
.thS button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}.thS i{width:16px;height:16px;border-radius:50%;display:inline-block;border:1px solid rgba(0,0,0,.15)}
.thC{display:grid;grid-template-columns:1fr 1fr;gap:10px}.thC label{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:14px;font-weight:600}
.thC input[type=color]{width:42px;height:36px;border:0;padding:0;background:none;cursor:pointer;flex:none}.thC small{display:block;font-weight:400;color:var(--mut);font-size:12px}
.thA{display:flex;gap:8px}.thA input{flex:1}.thM{font-size:13px;font-weight:600;color:var(--mut);margin-top:6px}.thM.err{color:var(--tx-err,#c62828)}
.thF{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:18px}
.thT{display:grid;grid-template-columns:1fr 1fr;gap:10px}.thT .thTi{border:1px solid var(--line);border-radius:12px;padding:8px 10px}.thT .thTi>b{display:block;font-size:14px}.thT .thTi small{display:block;color:var(--mut);font-size:12px;margin-bottom:6px}
.thT .thRow{display:flex;gap:6px;align-items:center}.thT input[type=color]{width:42px;height:36px;border:0;padding:0;background:none;cursor:pointer;flex:none}.thT input[type=text]{width:86px;flex:none}
.thW{display:none;font-size:12px;font-weight:600;color:var(--tx-err,#c62828);margin-top:6px}.thW.on{display:block}.thW button{margin-left:6px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
.thIdx{position:sticky;top:-20px;z-index:3;display:flex;gap:6px;flex-wrap:wrap;background:var(--bg);margin:10px -20px 4px;padding:10px 20px;border-bottom:1px solid var(--line)}
.thIdx button{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;min-height:36px}
.thFlash{outline:2px solid var(--blu);outline-offset:4px;border-radius:6px}`;
    const o = document.createElement('div'); o.className = 'thO'; o.appendChild(st);
    const box = document.createElement('div'); box.className = 'thB'; o.appendChild(box); document.body.appendChild(o);
    const C = [['blu', 'Colore principale', 'pulsanti, link, evidenze'], ['blk', 'Accento scuro', 'menu laterale, sfondo del tema scuro'], ['ice', 'Sfondo tenue', 'riquadri e schede'], ['bg', 'Sfondo', 'pagina nel tema chiaro']];
    const TX = [['txGreet', 'Saluto in dashboard', 'il «Buongiorno» con il tuo nome'], ['txHero', 'Testi sulla dashboard', 'data e riquadri in evidenza'], ['txHead', 'Titoli', 'titoli di pagine e sezioni'], ['txBody', 'Testo principale', 'testi e paragrafi'], ['txMut', 'Testo secondario', 'note e didascalie'], ['txAcc', 'Testo in evidenza', 'link e pulsanti secondari'], ['txOnacc', 'Testo su pulsanti e menu', 'pulsanti pieni, menu, badge'], ['txErr', 'Testo errori', 'messaggi di errore'], ['txOk', 'Testo successo', 'conferme e valori positivi'], ['txWarn', 'Testo avvisi', 'avvisi e valori da controllare']];
    let draw = () => {
      const isPro = !!(window.DC && DC.prof && DC.prof.role === 'pro'), logged = !!(window.DC && DC.me);
      const idx = [['tema', 'Tema e colori']]; if (logged) idx.push(['byok', '🤖 La tua AI']); if (isPro && window.MCPCONN && MCPCONN.ok) idx.push(['mcp', '🔌 Meridian in Claude']); if (isPro) idx.push(['assistente', 'Assistente'], ['autosave', 'Salvataggio automatico piani'], ...(window.EXSWAP ? [['swap', 'Sostituzione esercizi']] : []), ['noteenter', 'Note degli esercizi'], ['chat', 'Chat con i clienti']); idx.push(['aicol', "Crea i colori con l'AI"]);
      box.innerHTML = `<h2>Aspetto</h2><p class="note" style="margin:0">Vale solo per il tuo account, su tutti i tuoi dispositivi.</p>
        <nav class="thIdx" aria-label="Sezioni di Aspetto">${idx.map(([k, n]) => `<button type="button" data-thgo="${k}">${n}</button>`).join('')}</nav>
        <h3 id="thSecTema">Tema</h3><div class="thS" id="thMode">${[['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([k, n]) => `<button type="button" data-m="${k}" class="${cur.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <h3>Colori</h3><div class="thS">${PRESETS.map(([n, p], i) => `<button type="button" data-p="${i}" class="${p.blu === cur.blu && p.blk === cur.blk && p.ice === cur.ice && p.bg === cur.bg ? 'on' : ''}"><i style="background:${p.blu}"></i>${n}</button>`).join('')}</div>
        <div class="thC" style="margin-top:10px">${C.map(([k, n, d]) => `<label><input type="color" data-c="${k}" value="${esc(cur[k])}"><span>${n}<small>${d}</small></span></label>`).join('')}</div>
        <h3>Colori e spessore dei testi</h3><p class="note" style="margin:0 0 8px">Ogni testo può avere il suo colore e il suo spessore. Se lasci «Automatico» resta l'originale.</p>
        <div class="thEc" style="border:1.5px solid var(--line);border-radius:14px;padding:12px;margin:0 0 12px"><b style="display:block;font-size:14px">Colori dei singoli elementi</b><p class="note" style="margin:2px 0 8px">Per cambiare colore a un pulsante, un titolo o una casella precisa: accendi la modalità e tocca l'elemento. Tocchi «Fine» quando hai finito.</p><button type="button" class="btn" id="thEcMode">🎨 Personalizza colori</button>
        <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:10px"><input type="checkbox" id="thLpColor" ${(window.ELCOLOR && ELCOLOR.lpOn()) ? 'checked' : ''}> Anche tenendo premuto un elemento (o col tasto destro) si aprono i colori</label><p class="note" style="margin:4px 0 0">Di norma è spento, così tenendo premuto non compare il pannello per sbaglio. Vale solo per il tuo account.</p><div class="thM" id="thLpMsg"></div></div>
        <div class="thT">${TX.map(([k, n, d]) => { const e = eff(cur)[k]; const dark = cur.mode === 'dark' || (cur.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); const val = hex(cur[k]) || e.fg[dark ? 1 : 0]; return `<div class="thTi"><b>${n}</b><small>${d}</small><div class="thRow"><input type="color" data-tx="${k}" value="${val}"><input type="text" data-txh="${k}" placeholder="Automatico" maxlength="7" value="${hex(cur[k]) || ''}" spellcheck="false">${hex(cur[k]) ? `<button type="button" class="chip" data-txauto="${k}">Automatico</button>` : ''}</div><div class="thRow" style="margin-top:6px"><span style="font-size:12px;color:var(--mut)">Spessore</span><select data-txwgt="${k}" aria-label="Spessore ${n}">${[['', 'Automatico'], [400, '400 Normale'], [500, '500 Medio'], [600, '600 Semibold'], [700, '700 Bold'], [800, '800 Extra Bold']].map(([v, l]) => `<option value="${v}" ${String((cur.txW || {})[k] || '') === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select><span data-txpv="${k}" style="font-size:14px;font-weight:${(cur.txW || {})[k] || 400}">Testo di prova</span></div><div class="thW" data-txw="${k}"></div></div>`; }).join('')}</div>
        <div id="thImgSlot"></div>
        ${(window.DC && DC.prof && DC.prof.role === 'pro') ? `<h3>Piani alimentari</h3><p class="note" style="margin:0 0 8px">Le equivalenze tra alimenti alternativi si calcolano per questo criterio: è il punto di partenza di ogni tuo piano. Nel piano, sul gruppo di un alimento e sulla singola variante puoi sempre scegliere diversamente.</p><label style="display:block;font-size:14px">Equivalenze calcolate per<select id="thAltRef" style="margin-top:4px">${[['kcal', 'calorie'], ['p', 'proteine'], ['c', 'carboidrati'], ['f', 'grassi']].map(([k, n]) => `<option value="${k}" ${altRefCur() === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><div class="thM" id="thAltMsg"></div>
        <h3 id="thSecAuto">Salvataggio automatico piani</h3><label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="thAutosave" ${autosaveCur() ? 'checked' : ''}> Salva automaticamente le modifiche ai piani (impostazione di base)</label><p class="note" style="margin:4px 0 0">Predefinito: spento. È il punto di partenza per piano alimentare, integrazione, schede di allenamento e schede autonome: se lo attivi, ogni modifica viene salvata da sola dopo pochi secondi, senza avvisare il cliente in chat. In ogni piano, vicino ai tasti Annulla/Ripeti, puoi scegliere diversamente: la scelta del singolo piano prevale su questa. Con il salvataggio automatico spento, salvi tu con il pulsante «Salva».</p><div class="thM" id="thAutoMsg"></div>${window.EXSWAP ? `<h3 id="thSecSwap">Programmi di allenamento</h3><label style="display:block;font-size:14px">Quando sostituisci un esercizio in un programma con più microcicli<select id="thSwapEx" style="margin-top:4px">${EXSWAP.MODES.map(([v, l]) => `<option value="${v}" ${EXSWAP.general() === v ? 'selected' : ''}>${l}${v === 'all' ? ' (predefinito)' : ''}</option>`).join('')}</select></label><p class="note" style="margin:4px 0 0">«In tutti i microcicli» è come prima: cambi l'esercizio una volta e cambia in tutto il mesociclo. Con «Chiedi ogni volta» scegli tu se cambiarlo in tutti, solo nel microciclo aperto, da lì in poi o in quelli che spunti. In ogni scheda, vicino al numero di microcicli, puoi scegliere diversamente: la scelta della scheda prevale su questa.</p><div class="thM" id="thSwapMsg"></div>` : ''}${window.MCP ? `<label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:10px"><input type="checkbox" id="thNewSes" ${MCP.newAll() ? 'checked' : ''}> Quando crei una nuova seduta in un microciclo, creala in tutti i microcicli del mesociclo</label><p class="note" style="margin:4px 0 0">Predefinito: sì. Se lo togli, la nuova seduta compare solo nel microciclo in cui la crei (a te e al cliente). Puoi sempre scegliere diversamente nella finestra «Nuova seduta».</p><div class="thM" id="thNewSesMsg"></div>` : ''}` : ''}
        ${(window.DC && DC.prof && DC.prof.role === 'pro') ? `<h3 id="thSecNoteEnter">Note degli esercizi</h3><p class="note" style="margin:0 0 6px">Cosa fa il tasto Invio della tastiera del computer quando rispondi alle note di un esercizio. Sul telefono Invio va sempre a capo e si invia col pulsante.</p><label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="radio" name="thNoteEnter" value="newline" ${noteEnterCur() !== 'send' ? 'checked' : ''}> Invio va a capo, invio col pulsante «Invia»</label><label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:6px"><input type="radio" name="thNoteEnter" value="send" ${noteEnterCur() === 'send' ? 'checked' : ''}> Invio manda la nota (Maiusc+Invio va a capo)</label><div class="thM" id="thNoteEnterMsg"></div>` : ''}
        ${(window.DC && DC.prof && DC.prof.role === 'pro') ? `<h3 id="thSecAsst">Assistente del coach</h3><label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="thCgGuide" ${cgGuideCur() ? 'checked' : ''}> Mostra il messaggio guida dell'assistente</label><p class="note" style="margin:4px 0 0">È il messaggio «Scegli il cliente e cosa preparare…» dell'assistente. Di norma è spento: compare solo se lo attivi qui o lo chiedi con il pulsante «Guida» nell'assistente. Nessuna voce parte mai da sola all'apertura dell'app.</p><div class="thM" id="thCgMsg"></div>
        <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:10px"><input type="checkbox" id="thCvAuto" ${cvAutoCur() ? 'checked' : ''}> Leggi le risposte dell'assistente ad alta voce</label><p class="note" style="margin:4px 0 0">Vale solo per le risposte alle tue domande nell'assistente, mai all'apertura dell'app e mai per la guida. Di norma è spento; ogni risposta ha comunque il pulsante «Ascolta».</p><div class="thM" id="thCvMsg"></div>
        <h3 id="thSecChat">Chat con i clienti</h3><p class="note" style="margin:0 0 6px">I tuoi clienti vedono sempre chi scrive: i messaggi del Coach AI (automazioni e benvenuto) portano la sua immagine e l'etichetta «Coach AI»; i tuoi messaggi veri portano la tua foto e il tuo nome.</p>
        ${chAvBox(false)}${chAvBox(true)}
        <label style="display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600;margin-top:10px"><input type="checkbox" id="thWelcomeOn" ${welcomeOnCache ? 'checked' : ''}> Messaggio iniziale AI</label><p class="note" style="margin:4px 0 0">Se attivo, i nuovi clienti ricevono il messaggio di benvenuto del Coach AI al primo collegamento. Se spento, nessun messaggio iniziale viene inviato. Lo stesso interruttore è in Automazioni.</p><div class="thM" id="thWelcomeMsg"></div>
        <label style="display:block;font-size:14px;font-weight:600;margin-top:8px">Testo del messaggio iniziale AI<textarea id="thWelcome" rows="3" style="width:100%;margin-top:4px" placeholder="Ciao {nome}, benvenuto! Sono il Coach AI del tuo coach…">${esc(chWelcome())}</textarea></label>
        <p class="note" style="margin:4px 0 0">Parte da solo quando un cliente entra nell'app o si collega a te. Con i pulsanti sotto il testo inserisci nome, cognome e gli altri dati del cliente: al momento dell'invio diventano i suoi. Se lo lasci vuoto usiamo un testo standard.</p>
        <button type="button" class="chip" id="thWelcomeSave" style="margin-top:6px">Salva benvenuto</button><div class="thM" id="thChatMsg"></div>` : ''}
        ${(window.DC && DC.me) ? `<h3 id="thSecByok">La tua AI</h3><div id="thByokSlot"></div>` : ''}${(window.DC && DC.me) ? `<div id="thMcpSlot"></div>` : ''}
        <h3 id="thSecAiCol">Crea i colori con l'AI</h3><div class="thA"><input id="thP" placeholder="es. mare al tramonto, sobrio ed elegante" maxlength="200"><button type="button" class="btn" id="thG">Genera</button></div><div class="thM" id="thMsg"></div>
        <div class="thF"><button type="button" class="chip" id="thR">Ripristina originale</button><span style="flex:1"></span><button type="button" class="chip" id="thX">Annulla</button><button type="button" class="btn" id="thOk">Salva</button></div>`;
    };
    // immagine di sfondo: l'editor (bgimg.js) resta lo stesso anche quando la finestra si ridisegna
    const imgHost = document.createElement('div');
    const mcpHost = document.createElement('div'); // "Meridian in Claude" (mcpconn.js)
    const byokHost = document.createElement('div'); // "La tua AI" (byok.js): resta lo stesso anche quando la finestra si ridisegna
    // scorri a una sezione dell'indice (tenendo conto dell'indice fisso in alto) e segnalala un attimo
    const SECID = { tema: 'thSecTema', byok: 'thSecByok', mcp: 'thSecMcp', assistente: 'thSecAsst', autosave: 'thSecAuto', swap: 'thSecSwap', chat: 'thSecChat', noteenter: 'thSecNoteEnter', aicol: 'thSecAiCol' };
    const scrollToSec = (key, flash) => {
      const el = box.querySelector('#' + SECID[key]) || (key === 'byok' ? byokHost : null); if (!el) return;
      const idxEl = box.querySelector('.thIdx'), off = (idxEl ? idxEl.clientHeight : 0) + 10;
      const r = el.getBoundingClientRect(), br = box.getBoundingClientRect();
      box.scrollTo({ top: Math.max(0, box.scrollTop + r.top - br.top - off), behavior: 'smooth' });
      if (flash) { el.classList.add('thFlash'); setTimeout(() => el.classList.remove('thFlash'), 1600); }
    };
    const msg = (t, err) => { const m = box.querySelector('#thMsg'); if (m) { m.className = 'thM' + (err ? ' err' : ''); m.textContent = t; } };
    // salvaguardia di contrasto: avvisa e propone un colore leggibile, senza mai sostituire la scelta del coach
    const refreshWarn = () => {
      const E = eff(cur);
      TX.forEach(([k]) => {
        const w = box.querySelector(`[data-txw="${k}"]`); if (!w) return;
        const themes = cur.mode === 'light' ? [0] : cur.mode === 'dark' ? [1] : [0, 1];
        const min = Math.min(...themes.map(i => ratio(E[k].fg[i], E[k].bg[i])));
        const need = (k === 'txGreet' || k === 'txHead') ? 3 : 4.5;
        if (min >= need) { w.className = 'thW'; w.innerHTML = ''; return; }
        const i = themes.reduce((a, b) => ratio(E[k].fg[a], E[k].bg[a]) <= ratio(E[k].fg[b], E[k].bg[b]) ? a : b);
        const sug = ratio('#ffffff', E[k].bg[i]) >= ratio('#000000', E[k].bg[i]) ? '#ffffff' : '#000000';
        w.className = 'thW on'; w.innerHTML = `Contrasto basso (${min.toFixed(1).replace('.', ',')}:1) su questo sfondo: il testo potrebbe non leggersi.<button type="button" data-txfix="${k}" data-v="${sug}">Usa ${sug === '#ffffff' ? 'bianco' : 'nero'}</button>`;
      });
    };
    const _draw = draw; draw = () => { _draw(); const sl = box.querySelector('#thImgSlot'); if (sl) sl.replaceWith(imgHost); const bs = box.querySelector('#thByokSlot'); if (bs) bs.replaceWith(byokHost); const ms = box.querySelector('#thMcpSlot'); if (ms) ms.replaceWith(mcpHost); refreshWarn(); chAvResolve(box); };
    if (window.BGIMG) window.BGIMG.editor(imgHost, cur, msg);
    draw();
    if (window.BYOK) { const mp = window.BYOK.mount(byokHost); if (mp && mp.then) mp.then(() => { if (section === 'byok') scrollToSec('byok', true); }); }
    if (window.MCPCONN) { const mm = window.MCPCONN.mount(mcpHost); if (mm && mm.then) mm.then(() => { if (section === 'mcp') scrollToSec('mcp', true); }); }
    if (section && SECID[section]) { scrollToSec(section, true); if (section === 'byok') setTimeout(() => scrollToSec('byok', true), 350); }
    const live = () => apply(cur);
    box.addEventListener('input', e => {
      const k = e.target.dataset.c; if (k) { cur[k] = e.target.value; live(); refreshWarn(); box.querySelectorAll('[data-p]').forEach(b => b.classList.remove('on')); return; }
      const wgk = e.target.dataset.txwgt; if (wgk) { cur.txW = cur.txW || {}; if (e.target.value) cur.txW[wgk] = +e.target.value; else delete cur.txW[wgk]; live(); const pv = box.querySelector(`[data-txpv="${wgk}"]`); if (pv) pv.style.fontWeight = e.target.value || 400; return; }
      const txk = e.target.dataset.tx; if (txk) { cur[txk] = e.target.value; live(); refreshWarn(); const h = box.querySelector(`[data-txh="${txk}"]`); if (h) h.value = e.target.value; return; }
      const hx = e.target.dataset.txh; if (hx) { const v = e.target.value.trim(); const norm = v && v[0] !== '#' ? '#' + v : v; if (hex(norm)) { cur[hx] = hex(norm); live(); refreshWarn(); const c = box.querySelector(`[data-tx="${hx}"]`); if (c) c.value = hex(norm); } }
    });
    const close = () => o.remove();
    box.addEventListener('change', async e => { if (e.target.id === 'thNewSes' && window.MCP) { const m = box.querySelector('#thNewSesMsg'), r = await MCP.setNewAll(e.target.checked); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : e.target.checked ? 'Salvato: nuove sedute in tutti i microcicli.' : 'Salvato: nuove sedute solo nel microciclo in cui le crei.'; return; } if (e.target.id === 'thSwapEx' && window.EXSWAP) { const m = box.querySelector('#thSwapMsg'), r = await EXSWAP.setGeneral(e.target.value); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : 'Salvato: ' + EXSWAP.label(e.target.value).toLowerCase() + '.'; return; }
      if (e.target.id === 'thAutosave') { const v = e.target.checked, m = box.querySelector('#thAutoMsg');
      try { localStorage.setItem('planAutosavePro', v ? '1' : '0'); } catch (er) {} const dc = window.DC;
      const prevAuto = autosaveCur();
      if (dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { autosave: v }); dc.prof.prefs = prefs; if (window.GHIST) GHIST.record('Salvataggio automatico piani: ' + (v ? 'attivo' : 'spento'), async () => { const p2 = Object.assign({}, dc.prof.prefs || {}, { autosave: prevAuto }); dc.prof.prefs = p2; await dc.sb.from('profiles').update({ prefs: p2 }).eq('id', dc.me.id); try { dispatchEvent(new CustomEvent('dc-autosave', { detail: prevAuto })); } catch (x) {} }, async () => { const p3 = Object.assign({}, dc.prof.prefs || {}, { autosave: v }); dc.prof.prefs = p3; await dc.sb.from('profiles').update({ prefs: p3 }).eq('id', dc.me.id); try { dispatchEvent(new CustomEvent('dc-autosave', { detail: v })); } catch (x) {} });
        const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : (v ? 'Salvato: i piani si salvano da soli mentre li modifichi.' : 'Salvato: i piani si salvano solo con il pulsante Salva.'); }
      else if (m) m.textContent = 'Salvato su questo dispositivo.';
      try { dispatchEvent(new CustomEvent('dc-autosave', { detail: v })); } catch (x) {} return; }
      if (e.target.name === 'thNoteEnter') { const v = e.target.value === 'send' ? 'send' : 'newline', m = box.querySelector('#thNoteEnterMsg'); const dc = window.DC;
      try { localStorage.setItem('noteEnter', v); } catch (er) {}
      if (dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { noteEnter: v }); dc.prof.prefs = prefs;
        const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : (v === 'send' ? 'Salvato: su computer Invio manda la nota, Maiusc+Invio va a capo.' : 'Salvato: Invio va a capo, la nota parte col pulsante Invia.'); }
      else if (m) m.textContent = 'Salvato su questo dispositivo.';
      return; }
      if (e.target.id === 'thCgGuide') { const v = e.target.checked, m = box.querySelector('#thCgMsg');
      localStorage.setItem('cgGuide', v ? '1' : '0'); const dc = window.DC;
      if (dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { cgGuide: v }); dc.prof.prefs = prefs;
        const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : (v ? 'Salvato: il messaggio guida è visibile.' : 'Salvato: il messaggio guida non apparirà più.'); }
      else if (m) m.textContent = 'Salvato su questo dispositivo.';
      try { dispatchEvent(new CustomEvent('dc-cgguide', { detail: v })); } catch (x) {} return; }
      if (e.target.id === 'thLpColor') { const v = e.target.checked, m = box.querySelector('#thLpMsg'); const dc = window.DC;
      try { localStorage.setItem('ecLp', v ? '1' : '0'); } catch (er) {}
      if (dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { lpColor: v }); dc.prof.prefs = prefs;
        const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : (v ? 'Salvato: tenendo premuto un elemento si aprono i colori.' : 'Salvato: i colori si cambiano solo con «Personalizza colori».'); }
      else if (m) m.textContent = 'Salvato su questo dispositivo.';
      return; }
      if (e.target.id === 'thCvAuto') { const v = e.target.checked, m = box.querySelector('#thCvMsg'); const dc = window.DC;
      try { localStorage.setItem('cvSpeak', v ? '1' : '0'); } catch (er) {}
      if (dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { cvAutoRead: v }); dc.prof.prefs = prefs;
        const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : (v ? 'Salvato: le risposte alle tue domande verranno lette ad alta voce.' : 'Salvato: nessuna lettura vocale automatica.'); }
      else if (m) m.textContent = 'Salvato su questo dispositivo.';
      try { dispatchEvent(new CustomEvent('dc-cvautoread', { detail: v })); } catch (x) {} return; }
      if (e.target.id === 'thWelcomeOn') { const v = e.target.checked, m = box.querySelector('#thWelcomeMsg'); const dc = window.DC; welcomeOnCache = v;
      if (!dc || !dc.sb || !dc.me) { if (m) m.textContent = 'Accedi per salvare.'; return; }
      const ta = box.querySelector('#thWelcome'); const msg = ta ? (ta.value || '').trim() : '';
      const r = await dc.sb.from('automations').upsert({ pro_id: dc.me.id, kind: 'welcome', active: v, days: 7, message: msg || 'Ciao {nome}, benvenuto! Da qui in poi mi trovi in chat per qualsiasi cosa. Come primo passo compila l\'anamnesi nella sezione Questionari.', updated_at: new Date().toISOString() }, { onConflict: 'pro_id,kind' });
      if (m) m.textContent = r.error ? 'Non salvato: ' + r.error.message : (v ? 'Salvato: i nuovi clienti riceveranno il messaggio iniziale AI.' : 'Salvato: nessun messaggio iniziale verrà inviato.'); return; }
      if (e.target.id === 'thAvCoach' || e.target.id === 'thAvAi') { const ai = e.target.id === 'thAvAi', f = e.target.files && e.target.files[0], m = box.querySelector('#thChatMsg'); if (!f) return;
        const dc = window.DC; if (!dc || !dc.sb || !dc.me) { if (m) m.textContent = 'Accedi per caricare l\'immagine.'; return; }
        if (m) m.textContent = 'Carico l\'immagine…';
        try { /* il bucket showcase accetta solo file nella cartella dell'utente (<id>/…): prima il percorso era avatars/… e l'upload veniva rifiutato */
          const img = await shrinkImg(f, 512); const path = `${dc.me.id}/chat-${ai ? 'ai' : 'coach'}-${Date.now()}.${img.ext}`;
          const up = await dc.sb.storage.from('showcase').upload(path, img.blob, { contentType: img.type, upsert: true }); if (up.error) throw up.error;
          const url = dc.sb.storage.from('showcase').getPublicUrl(path).data.publicUrl; const col = ai ? 'avatar_ai_url' : 'avatar_url';
          let r = await dc.sb.from('profiles').update({ [col]: url }).eq('id', dc.me.id);
          if (r.error) { const prefs = Object.assign({}, dc.prof.prefs || {}, { [col]: url }); dc.prof.prefs = prefs; r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (r.error) throw r.error; }
          else dc.prof[col] = url;
          try { dispatchEvent(new CustomEvent('dc-avatar', { detail: { ai, url } })); } catch (x) {}
          if (m) m.textContent = ai ? 'Immagine del Coach AI salvata: i clienti la vedono sui messaggi automatici.' : 'Foto personale salvata: i clienti la vedono sui tuoi messaggi.';
          draw(); } catch (x) { if (m) m.textContent = 'Immagine non salvata: ' + (x.message || x); } return; }
      if (e.target.id !== 'thAltRef') return; const v = e.target.value, m = box.querySelector('#thAltMsg');
      localStorage.setItem('altRefPro', v); const dc = window.DC;
      if (dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { altRef: v }); dc.prof.prefs = prefs;
        const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); if (m) m.textContent = r.error ? 'Salvato su questo dispositivo (sincronizzazione non riuscita: ' + r.error.message + ')' : 'Salvato: vale per i nuovi piani e per le varianti senza scelta diversa.'; }
      else if (m) m.textContent = 'Salvato su questo dispositivo.';
      try { dispatchEvent(new CustomEvent('dc-altref', { detail: v })); } catch (x) {} });
    loadWelcomeOn();
    box.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.thgo) { scrollToSec(t.dataset.thgo, true); return; }
      if (t.dataset.txfix) { cur[t.dataset.txfix] = t.dataset.v; live(); draw(); }
      if (t.dataset.txauto) { cur[t.dataset.txauto] = ''; live(); draw(); }
      if (t.dataset.m) { cur.mode = t.dataset.m; live(); draw(); }
      if (t.dataset.p) { Object.assign(cur, PRESETS[+t.dataset.p][1], { mode: cur.mode }); live(); draw(); }
      if (t.id === 'thWelcomeSave') { const m = box.querySelector('#thChatMsg'), ta = box.querySelector('#thWelcome'), dc = window.DC; const v = (ta.value || '').trim();
        if (!dc || !dc.sb || !dc.me) { if (m) m.textContent = 'Accedi per salvare il benvenuto.'; return; }
        let r = await dc.sb.from('profiles').update({ welcome_text: v || null }).eq('id', dc.me.id);
        if (r.error) { const prefs = Object.assign({}, dc.prof.prefs || {}, { welcome_text: v }); dc.prof.prefs = prefs; r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); }
        else dc.prof.welcome_text = v || null;
        if (m) m.textContent = r.error ? 'Benvenuto non salvato: ' + r.error.message : 'Testo salvato: parte al primo collegamento dei nuovi clienti solo se «Messaggio iniziale AI» è attivo.'; return; }
      if (t.id === 'thEcMode') { // le modifiche al tema fatte qui si tengono (come Salva), poi parte la modalità
        if (cur.img && /^pend:/.test(cur.img.path || '')) { msg('Prima tocca Salva per caricare l\'immagine di sfondo, poi riapri Aspetto.', true); return; }
        if (JSON.stringify(cur) !== JSON.stringify(start)) save(cur, true);
        close(); if (window.ELCOLOR && ELCOLOR.mode) ELCOLOR.mode(true); return; }
      if (t.id === 'thR') { Object.assign(cur, DEF, { mode: cur.mode }); live(); draw(); } // l'immagine resta: si toglie con Rimuovi immagine
      if (t.id === 'thX') { if (window.BGIMG) window.BGIMG.discard(); apply(start); close(); }
      if (t.id === 'thOk') {
        t.disabled = true; const lb = t.textContent;
        try { if (window.BGIMG) { if (cur.img && /^pend:/.test(cur.img.path)) { t.textContent = 'Carico l\'immagine…'; } await window.BGIMG.commit(cur, start.img); }
          save(cur, true); close(); }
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
  window.openMcp = () => open('mcp'); // scorciatoia alla sezione "Meridian in Claude"
  window.openMyAI = () => open('byok'); // scorciatoia diretta alla sezione "La tua AI"
  // pulsanti account con etichetta visibile: «🎨 Aspetto» e «🤖 La tua AI» (barra laterale e menu account mobile)
  const add = () => {
    const logged = !!(window.DC && DC.me);
    document.querySelectorAll('.accS .bx').forEach(bx => {
      if (!bx.querySelector('[data-xth]')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.xth = 1; b.textContent = '⚙ Impostazioni e Aspetto'; b.title = 'Impostazioni e Aspetto: tema, colori e sfondo'; b.onclick = () => open(); const x = bx.querySelector('[data-a="x"]'); x ? x.before(b) : bx.appendChild(b); }
      if (logged && !bx.querySelector('[data-xai]')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.xai = 1; b.textContent = '🤖 La tua AI'; b.title = 'Collega la tua AI: Claude, ChatGPT, Gemini, Grok'; b.onclick = () => open('byok'); const th = bx.querySelector('[data-xth]'); th ? th.after(b) : bx.appendChild(b); }
    });
    document.querySelectorAll('.acc').forEach(a => {
      if (!a.querySelector('[data-xth]')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.xth = 1; b.title = 'Aspetto: tema, colori e sfondo'; b.setAttribute('aria-label', 'Impostazioni e Aspetto'); b.textContent = '⚙ Impostazioni'; b.onclick = () => open(); a.insertBefore(b, a.querySelector('button,a.lk')); }
      if (logged && !a.querySelector('[data-xai]')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.xai = 1; b.title = 'Collega la tua AI: Claude, ChatGPT, Gemini, Grok'; b.setAttribute('aria-label', 'La tua AI'); b.textContent = '🤖 La tua AI'; b.onclick = () => open('byok'); const th = a.querySelector('[data-xth]'); th ? th.after(b) : a.appendChild(b); }
    });
  };
  const boot = () => { const s = document.createElement('style'); s.id = 'xthStyle'; s.textContent = '.acc [data-xth],.acc [data-xai]{white-space:nowrap;font:inherit;cursor:pointer}'; document.head.appendChild(s); add(); addEventListener('dc-auth', add); new MutationObserver(add).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) boot(); else addEventListener('DOMContentLoaded', boot);
})();
