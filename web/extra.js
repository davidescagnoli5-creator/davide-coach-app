/* Profilo (foto, dati, avatar 3D), Anamnesi e questionari, Bacheca. Richiede supabase/profile_forms_board.sql (step 6). */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ini = n => (String(n || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('') || '?').toUpperCase();
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const dc = () => window.DC || {};
  const isPro = () => (dc().prof || {}).role === 'pro';
  const safe = n => String(n || 'file').normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80);
  const uid = () => Math.random().toString(36).slice(2, 8);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._x); t._x = setTimeout(() => t.hidden = true, 3500); } };
  const q = async p => { const r = await p; if (r.error) throw r.error; return r.data; };
  const signedCache = {};
  async function signed(bucket, path) {
    if (!path) return ''; const k = bucket + ':' + path; const c = signedCache[k]; if (c && c.t > Date.now()) return c.u;
    const { data } = await dc().sb.storage.from(bucket).createSignedUrl(path, 3600); const u = data && data.signedUrl || '';
    if (u) signedCache[k] = { u, t: Date.now() + 50 * 60e3 }; return u;
  }
  const avBucket = p => p && p.role === 'pro' ? 'media' : 'files';
  function overlay(html, cls) {
    const o = document.createElement('div'); o.className = 'xo'; o.setAttribute('role','dialog'); o.setAttribute('aria-modal','true'); o.innerHTML = `<div class="xb ${cls || ''}"><button type="button" class="xback" data-close aria-label="Torna alla pagina precedente">‹ Torna</button>${html}</div>`;
    document.body.appendChild(o); o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) o.remove(); }); return o;
  }
  function badge(k, n) {
    document.querySelectorAll(`[data-k="${k}"]`).forEach(a => { let b = a.querySelector('.x-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge x-nb'; a.appendChild(b); } b.textContent = n; });
  }
  const st = document.createElement('style');
  st.textContent = `.xo{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:60;display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box}
.xb{background:var(--bg);color:var(--ink);border-radius:20px;max-width:720px;width:100%;max-height:92dvh;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.3);box-sizing:border-box}
.xback{position:sticky;top:-20px;z-index:8;display:inline-flex;align-items:center;min-height:42px;margin:-6px 0 12px;padding:7px 14px;border:1.5px solid var(--line);border-radius:999px;background:var(--bg);color:var(--blu);font:inherit;font-weight:800;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.12)}
.xb.xnews{max-width:520px;border-top:6px solid var(--blu)}
.xb h2{margin:0 0 6px}.xb h3{margin:18px 0 8px;font-size:16px}.xb label{display:block;font-size:13px;font-weight:700;margin:10px 0 4px}
.xb input,.xb select,.xb textarea{width:100%;box-sizing:border-box}.xg{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}
.xft{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px;position:sticky;bottom:-20px;z-index:7;background:var(--bg);padding:10px 2px calc(10px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 14px -12px rgba(0,0,0,.45)}
.xprog{position:sticky;top:-20px;z-index:6;background:var(--bg);padding:14px 0 4px;margin:0 0 10px;box-shadow:0 8px 10px -10px rgba(0,0,0,.35)}
.xph{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.xph .pic{width:96px;height:96px;border-radius:50%;background:var(--blu) center/cover;color:var(--tx-onacc,#fff);display:grid;place-items:center;font-size:32px;font-weight:800;flex:none}
.x3d{background:var(--ice);border-radius:14px;padding:12px;margin-top:12px}.x3d .st{font-size:13px;font-weight:600;color:var(--mut);margin-top:6px}.x3d .st.err{color:var(--tx-err,#c62828)}.x3d .st.ok{color:var(--tx-ok,#1b7f3a)}
.xl{display:grid;gap:8px}.xi{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--bg);text-align:left;width:100%;color:inherit;font:inherit;cursor:pointer}
.xi .grow{flex:1;min-width:0}.xi small{display:block;color:var(--mut);font-size:13px}.xi .ic{width:40px;height:40px;border-radius:50%;background:var(--blu) center/cover;color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:800;flex:none}
.xtag{font-size:12px;font-weight:800;border-radius:99px;padding:3px 9px;background:var(--ice);color:var(--blu);white-space:nowrap}.xtag.ok{background:#e6f4ea;color:var(--tx-ok,#1b7f3a)}.xtag.new{background:var(--blu);color:var(--tx-onacc,#fff)}
.xseg{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}.xseg button{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:8px 14px;font:inherit;font-size:14px;cursor:pointer;color:inherit;min-height:40px}.xseg button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.xq{border:1px solid var(--line);border-radius:14px;padding:14px;margin:10px 0}.xq .qt{font-weight:800;font-size:16px;line-height:1.35}.xq .req{color:var(--tx-err,#c62828)}
.xopt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.xopt button{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:8px 12px;font:inherit;font-size:14px;cursor:pointer;color:inherit;min-height:40px}.xopt button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.xqe{border:1px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;display:grid;grid-template-columns:1fr 150px;gap:6px;align-items:center}.xqe .full{grid-column:1/-1}.xqe .row{display:flex;gap:6px;align-items:center;grid-column:1/-1;flex-wrap:wrap}
.xasg{display:inline-flex;gap:5px;align-items:center;margin-right:6px}.xasg .ic{width:22px;height:22px;font-size:10px}
.xph2{border:1.5px dashed var(--line);border-radius:12px;padding:9px 12px;margin:8px 0;font-size:13px;color:var(--mut);background:var(--ice2)}.xph2 b{color:var(--ink)}.xph2 .ok{color:var(--tx-ok,#1b7f3a);font-weight:700}.xph2 .ko{color:var(--tx-err,#c62828);font-weight:700}
.xwarn{color:var(--tx-err,#c62828);font-size:13px;font-weight:600}
.xans{white-space:pre-wrap;background:var(--ice2);border-radius:10px;padding:8px 10px;margin-top:6px}
.xpost{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);margin-bottom:12px}.xpost.unread{border-color:var(--blu);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu) 15%,transparent)}
.xpost h3{margin:0 0 4px;font-size:17px}.xpost .meta{font-size:12px;color:var(--mut);margin-bottom:8px}.xpost .bd{white-space:pre-wrap;line-height:1.5}
.xmed{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin-top:10px}.xmed img,.xmed video{width:100%;border-radius:10px;display:block;background:var(--blk);max-height:260px;object-fit:cover}
.xfile{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:none;color:inherit;font:inherit;cursor:pointer}
.xkv{display:grid;grid-template-columns:minmax(120px,38%) 1fr;gap:4px 12px;font-size:14px}.xkv dt{color:var(--mut)}.xkv dd{margin:0;font-weight:600}
@media(max-width:900px){.xo{top:0;bottom:var(--tabh,64px);align-items:flex-end;padding:calc(env(safe-area-inset-top,0px) + 10px) 8px 8px}.xb{max-height:100%;border-radius:18px}.xft{bottom:-16px}}
@media(max-width:600px){.xg{grid-template-columns:1fr}.xqe{grid-template-columns:1fr}.xb{padding:16px}.xback{top:-16px}.xft{justify-content:stretch}.xft>*{flex:1 1 auto}}`;
  document.head.appendChild(st);

  /* ===================== PROFILO ===================== */
  const FIELDS = [
    ['Anagrafica', [['nascita', 'Data di nascita', 'date'], ['sesso', 'Sesso', ['', 'Donna', 'Uomo', 'Altro']], ['telefono', 'Telefono', 'tel'], ['citta', 'Città', 'text'], ['lavoro', 'Professione', 'text'], ['tipo_lavoro', 'Il lavoro è', ['', 'Sedentario', 'In piedi', 'Fisico']]]],
    ['Corpo', [['altezza', 'Altezza (cm)', 'number'], ['peso', 'Peso (kg)', 'number'], ['grasso', 'Massa grassa (%)', 'number'], ['vita', 'Circonferenza vita (cm)', 'number']]],
    ['Obiettivi', [['obiettivo', 'Obiettivo principale', ['', 'Dimagrimento', 'Ricomposizione corporea', 'Aumento massa muscolare', 'Prestazione sportiva', 'Salute e benessere']], ['obiettivo_dett', 'In dettaglio', 'long'], ['scadenza', 'Entro quando', 'date']]],
    ['Allenamento', [['livello', 'Esperienza', ['', 'Principiante', 'Intermedio', 'Avanzato']], ['giorni', 'Allenamenti a settimana', 'number'], ['dove', 'Dove ti alleni', ['', 'Palestra', 'Casa', 'All\'aperto', 'Misto']], ['sport', 'Sport praticati', 'text']]],
    ['Salute', [['infortuni', 'Infortuni o dolori', 'long'], ['patologie', 'Patologie', 'long'], ['farmaci', 'Farmaci', 'long'], ['allergie', 'Allergie e intolleranze', 'long']]],
    ['Alimentazione e stile di vita', [['pasti', 'Pasti al giorno', 'number'], ['esclusi', 'Alimenti che non mangi', 'long'], ['sonno', 'Ore di sonno', 'number'], ['passi', 'Passi medi al giorno', 'number'], ['stress', 'Stress (1-5)', ['', '1', '2', '3', '4', '5']]]]
  ];
  const fieldInput = (k, lab, t, v) => Array.isArray(t)
    ? `<label>${lab}<select data-pf="${k}">${t.map(o => `<option ${o === (v || '') ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`
    : t === 'long' ? `<label>${lab}<textarea data-pf="${k}" rows="2">${esc(v)}</textarea></label>`
      : `<label>${lab}<input data-pf="${k}" type="${t}" ${t === 'number' ? 'inputmode="decimal" step="any"' : ''} value="${esc(v)}"></label>`;
  function infoHtml(info) { // riepilogo dati per il coach
    const rows = []; FIELDS.forEach(([, fs]) => fs.forEach(([k, lab]) => { if (info && info[k] !== undefined && String(info[k]).trim()) rows.push(`<dt>${esc(lab)}</dt><dd>${esc(k === 'nascita' || k === 'scadenza' ? fmtD(info[k]) + (k === 'nascita' ? ` (${Math.floor((Date.now() - new Date(info[k])) / 31557600000)} anni)` : '') : info[k])}</dd>`); }));
    return rows.length ? `<dl class="xkv">${rows.join('')}</dl>` : '<p class="note">Il cliente non ha ancora compilato i suoi dati.</p>';
  }
  async function resizeImg(file, max = 640) {
    const u = URL.createObjectURL(file); const im = new Image(); await new Promise((ok, ko) => { im.onload = ok; im.onerror = ko; im.src = u; });
    const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = im.naturalWidth * s | 0; c.height = im.naturalHeight * s | 0;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88));
  }
  function storePath(name) { const { me, prof } = dc(); return prof.role === 'pro' ? `${me.id}/${Date.now()}-${name}` : prof.pro_id ? `${me.id}/${prof.pro_id}/${Date.now()}-${name}` : null; }

  async function paintAv() {
    const { prof } = dc(); if (!prof || !prof.avatar_path) return;
    const u = await signed(avBucket(prof), prof.avatar_path); if (!u) return;
    document.querySelectorAll('.accM,.acc .av,.accS .av').forEach(x => { x.style.background = `var(--blu) url("${u}") center/cover`; x.style.color = 'transparent'; });
  }
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.classList.contains('accS') || n.classList.contains('acc') || n.classList.contains('accM'))))) { paintAv(); addProfileBtn(); } })
    .observe(document.body, { childList: true, subtree: true });
  function addProfileBtn() {
    const { me } = dc(); if (!me) return;
    document.querySelectorAll('.accS .bx').forEach(bx => { if (bx.querySelector('[data-prof]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.prof = 1; b.textContent = 'Il mio profilo'; b.onclick = () => { bx.parentNode.remove(); location.hash = '#profilo'; }; const out = bx.querySelector('[data-a="out"]'); out ? out.before(b) : bx.appendChild(b);
      const f = document.createElement('button'); f.type = 'button'; f.className = 'btn ghost'; f.dataset.profpic = 1; f.textContent = isPro() ? 'Cambia foto profilo' : 'Cambia foto o icona'; f.onclick = () => { bx.parentNode.remove(); openProfile(); }; b.after(f); });
    if (isPro()) document.querySelectorAll('.accS .bx').forEach(bx => { if (bx.querySelector('[data-myai]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.myai = 1; b.textContent = 'La mia AI'; b.onclick = openAI; const p = bx.querySelector('[data-prof]'); p ? p.after(b) : bx.appendChild(b); });
    document.querySelectorAll('.acc').forEach(a => { if (a.querySelector('[data-prof]')) return; const av = a.querySelector('.av'); if (!av) return; av.dataset.prof = 1; av.style.cursor = 'pointer'; av.title = 'Il mio profilo'; av.onclick = () => { location.hash = '#profilo'; }; const t = a.querySelector('.t'); if (t) { t.style.cursor = 'pointer'; t.onclick = () => { location.hash = '#profilo'; }; } });
    if (isPro()) document.querySelectorAll('.acc').forEach(a => { if (a.querySelector('[data-myai]')) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.myai = 1; b.title = 'La mia AI'; b.setAttribute('aria-label', 'La mia AI'); b.textContent = '🤖'; b.onclick = openAI; a.insertBefore(b, a.querySelector('button,a.lk')); });
  }

  // Avatar 3D gratuito. 1) Dal telefono/browser dell'utente verso gli Space pubblici su Hugging Face: ognuno usa la
  // quota GPU gratuita del proprio collegamento. 2) Se dal browser non va, ripiego sul server (api/avatar3d), che prova gli stessi Space.
  const SPACES = ['trellis-community/TRELLIS', 'microsoft/TRELLIS.2', 'frogleo/Image-to-3D'];
  const SPACE = SPACES[0];
  function hfArgs(ep, img) {
    return (ep.parameters || []).map(p => {
      const c = String(p.component || '').toLowerCase(), n = String(p.parameter_name || p.label || '').toLowerCase();
      if (c === 'image') return img; if (c === 'gallery') return []; if (c === 'state') return false;
      if (n === 'seed') return Math.floor(Math.random() * 100000);
      if (n === 'mesh_simplify') return 0.85; if (n === 'texture_size') return 2048;
      return p.parameter_has_default ? p.parameter_default : null;
    });
  }
  async function hfMake(space, blob, G) {
    const app = await G.Client.connect(space);
    const eps = (await app.view_api()).named_endpoints || {}; const ks = Object.keys(eps);
    const name = ks.find(k => /generate_and_extract_glb/.test(k)) || ks.find(k => /glb/.test(k)) || ks.find(k => /generate|gen_shape/.test(k));
    if (!name) throw new Error('interfaccia cambiata');
    if (eps['/start_session']) { try { await app.predict('/start_session', []); } catch (e) {} }
    let img = G.handle_file(blob);
    const pre = ks.find(k => /preprocess/.test(k));
    if (pre) { const r = await app.predict(pre, hfArgs(eps[pre], img)); if (r.data && r.data[0]) img = r.data[0]; }
    const r = await app.predict(name, hfArgs(eps[name], img));
    const files = (r.data || []).flat().filter(x => x && typeof x === 'object');
    const f = files.find(x => /\.glb($|\?)/i.test(String(x.url || x.path || x.orig_name || '')));
    if (!f || !f.url) throw new Error('nessun file 3D ricevuto');
    const g = await fetch(f.url); if (!g.ok) throw new Error('download non riuscito (' + g.status + ')');
    return g.arrayBuffer();
  }
  const errTxt = e => String((e && (e.message || e.error || e.title)) || e || '');
  // Passo 1: dalla foto qualsiasi (mezzo busto, camice, braccia incrociate) una figura intera in piedi come l'esempio Gemini.
  const NORM_SPACES = ['black-forest-labs/FLUX.1-Kontext-Dev', 'multimodalart/Qwen-Image-Edit-Fast', 'linoyts/Qwen-Image-Edit-2511-Fast'];
  const NORM_PROMPT = 'Full body photo of this same person, keep the exact face, skin tone, hair and body proportions. Standing upright, facing the camera, head to bare feet fully visible, arms relaxed slightly away from the body, legs slightly apart. Wearing a tight fitted royal blue sleeveless athletic tank top and black athletic shorts, barefoot. Plain light grey studio background, soft even lighting, sharp focus, photorealistic, no props, no text.';
  async function hfNorm(space, blob, G) {
    const app = await G.Client.connect(space);
    const eps = (await app.view_api()).named_endpoints || {}; const ks = Object.keys(eps);
    const name = ks.find(k => k === '/infer') || ks.find(k => /infer|edit|generate/.test(k)); if (!name) throw new Error('interfaccia cambiata');
    const img = G.handle_file(blob);
    const args = (eps[name].parameters || []).map(p => {
      const c = String(p.component || '').toLowerCase(), n = String(p.parameter_name || p.label || '').toLowerCase();
      if (c === 'image') return img; if (c === 'gallery') return [{ image: img, caption: null }];
      if (n === 'prompt') return NORM_PROMPT; if (n === 'seed') return Math.floor(Math.random() * 100000);
      if (n === 'randomize_seed') return false; if (n === 'rewrite_prompt') return false;
      if (n === 'width') return 768; if (n === 'height') return 1152;
      return p.parameter_has_default ? p.parameter_default : null;
    });
    const r = await app.predict(name, args);
    const all = (r.data || []).flat(2).map(x => x && x.image ? x.image : x).filter(x => x && typeof x === 'object' && (x.url || x.path));
    const f = all[0]; if (!f || !f.url) throw new Error('nessuna immagine ricevuta');
    const g = await fetch(f.url); if (!g.ok) throw new Error('download non riuscito (' + g.status + ')');
    return g.blob();
  }
  const toData = b => new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = ko; fr.readAsDataURL(b); });
  // La foto a figura intera la crea il server (/api/avatar3d, action fullbody): dal browser le
  // chiamate dirette agli Space Hugging Face falliscono (fetch bloccata verso hf.space).
  async function normalize(blob, G, say) {
    const key = 'avNorm:' + blob.size; const c = localStorage.getItem(key);
    if (c) return (await fetch(c)).blob();
    say && say();
    const { sb } = dc(); const { data } = await sb.auth.getSession();
    const b64 = await new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = ko; fr.readAsDataURL(blob); });
    const outfitEl = document.querySelector('[data-avout].on, .avOut .on');
    const outfit = outfitEl && outfitEl.dataset && outfitEl.dataset.avout === 'intimo' ? 'intimo' : 'vestiti';
    const kgEl = document.getElementById('wkL'); const kgM = kgEl && /([\d.,]+)\s*kg/.exec(kgEl.textContent || ''); const kg = kgM ? kgM[1].replace(',', '.') : null;
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 240000);
    let j;
    try {
      const r = await fetch('/api/avatar3d', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ action: 'fullbody', image: b64, outfit, kg }) });
      j = await r.json().catch(() => ({}));
      if (!r.ok || !j.image) throw new Error(j.error || (r.status === 504 ? 'il generatore ha impiegato troppo tempo: riprova' : 'generatore non raggiungibile (errore ' + r.status + ')'));
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('il generatore ha impiegato troppo tempo: riprova tra qualche minuto');
      if (/Failed to fetch|NetworkError/i.test(errTxt(e))) throw new Error('connessione interrotta durante la generazione: controlla la rete e riprova');
      throw e;
    } finally { clearTimeout(to); }
    const out = await (await fetch('data:image/webp;base64,' + j.image)).blob();
    const d = await toData(out);
    try { Object.keys(localStorage).filter(k => k.startsWith('avNorm:')).forEach(k => localStorage.removeItem(k)); localStorage.setItem(key, d); } catch (e) {}
    window.setAvatarPhoto && window.setAvatarPhoto(d); return out;
  }
  async function gen3D(blob, say) {
    // GDPR: la foto va a un servizio esterno (Hugging Face, fuori dall'UE): serve il consenso esplicito, una volta
    if (window.PRIVACY && !(await window.PRIVACY.ensure('avatar'))) throw new Error('foto non inviata: serve il consenso per il servizio esterno');
    const { sb, me, prof } = dc(); const p = storePath('avatar.glb');
    if (!p) throw new Error('collegati prima al tuo coach da Messaggi');
    const t0 = Date.now(); let fase = 'Creo il modello 3D con la GPU gratuita';
    const tick = setInterval(() => say(`${fase}… ${Math.round((Date.now() - t0) / 1000)} s (di solito 1-3 minuti, tieni aperta l'app)`), 1000);
    const errs = [];
    try {
      fase = 'Preparo la foto a figura intera, in piedi (canotta blu, pantaloncini neri)';
      try { blob = await normalize(blob); fase = 'Foto a figura intera pronta, creo il modello 3D'; }
      catch (e) { console.warn('avatar foto a figura intera:', e); throw new Error(errTxt(e) + ' Non creo il 3D dalla foto originale perché verrebbe a mezzo busto.'); }
      let G = null; try { G = await import('/gradio.js'); } catch (e) { errs.push('libreria: ' + errTxt(e)); }
      if (G) for (const sp of SPACES) {
        try { const buf = await hfMake(sp, blob, G); fase = 'Salvo il modello'; const m = await saveGLB(buf); if (m) throw new Error(m); return; }
        catch (e) { errs.push(sp.split('/')[0] + ': ' + errTxt(e).slice(0, 120)); console.warn('avatar', sp, e); fase = 'Provo un altro generatore'; }
      }
      fase = 'Provo dal server';
      const b64 = await new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = ko; fr.readAsDataURL(blob); });
      const { data } = await sb.auth.getSession();
      const r = await fetch('/api/avatar3d', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ image: b64, path: p, bucket: avBucket(prof) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.path) { errs.push('server: ' + (j.error || (r.status === 504 ? 'tempo scaduto' : 'errore ' + r.status))); throw new Error(errs.some(x => /quota|GPU|exceeded/i.test(x)) ? 'i generatori gratuiti sono al limite in questo momento, riprova tra un po\'' : errs.join(' · ')); }
      await q(sb.from('profiles').update({ glb_path: j.path }).eq('id', me.id)); prof.glb_path = j.path;
      const u = await signed(avBucket(prof), j.path); const buf = await (await fetch(u)).arrayBuffer();
      window.loadAvatarGLB && window.loadAvatarGLB(buf); localStorage.setItem('glbPath', j.path);
    } finally { clearInterval(tick); if (errs.length) console.warn('avatar3d tentativi:', errs); }
  }
  async function saveGLB(buf) {
    const { sb, me, prof } = dc(); window.loadAvatarGLB && window.loadAvatarGLB(buf);
    const p = storePath('avatar.glb'); if (!p) return 'Salvato su questo dispositivo (collegati a un coach per averlo su tutti i dispositivi).';
    const up = await sb.storage.from(avBucket(prof)).upload(p, new Blob([buf], { type: 'model/gltf-binary' }), { contentType: 'model/gltf-binary', upsert: true });
    if (up.error) throw up.error;
    await q(sb.from('profiles').update({ glb_path: p }).eq('id', me.id)); prof.glb_path = p; localStorage.setItem('glbPath', p); return '';
  }

  async function openProfile(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    const { sb, me, prof } = dc(); if (!me || !prof) return;
    const info = Object.assign({}, prof.info || {});
    const o = overlay(`<h2>Il mio profilo</h2>
      <div class="xph"><div class="pic" id="xPic">${esc(ini(prof.name))}</div><div><label class="chip" style="cursor:pointer;display:inline-flex;margin:0">📷 ${prof.avatar_path ? 'Cambia foto' : 'Aggiungi foto'}<input type="file" id="xPf" accept="image/*" hidden></label><p class="note" style="margin:6px 0 0">${prof.role === 'pro' ? 'La vedono i tuoi clienti in chat, sui messaggi scritti da te. L\'immagine del Coach AI si imposta in «La mia AI».' : 'La vede il tuo coach.'}</p></div></div>
      <label>Nome e cognome<input id="xNm" value="${esc(prof.name)}"></label>
      <div class="x3d" style="display:none"><b>Avatar 3D</b><p class="note" style="margin:4px 0 8px">Va bene una tua foto qualsiasi: prima creo una foto a figura intera in piedi (canotta blu, pantaloncini neri, sfondo neutro), poi il modello 3D ruotabile. Lo trovi in Dashboard.</p>
        <div class="xopt" style="margin:0"><button type="button" class="btn" id="xClone">🧍 Clone 3D video (Gemini)</button><label class="chip" style="cursor:pointer;margin:0">✨ Genera dalla foto<input type="file" id="xGen" accept="image/*" hidden></label><label class="chip" style="cursor:pointer;margin:0">Carica un file .glb<input type="file" id="xGlb" accept=".glb,model/gltf-binary" hidden></label>${prof.glb_path ? '<a class="chip" href="#oggi" data-close>Vedi in Dashboard</a>' : ''}</div>
        <div class="st" id="x3s"></div></div>
      ${FIELDS.map(([h, fs]) => `<h3>${h}</h3><div class="xg">${fs.map(([k, lab, t]) => fieldInput(k, lab, t, info[k])).join('')}</div>`).join('')}
      <div class="xft"><button type="button" class="chip" data-close>Chiudi</button><button type="button" class="btn" id="xSv">Salva</button></div>`);
    if (prof.avatar_path) signed(avBucket(prof), prof.avatar_path).then(u => { if (u) { const p = o.querySelector('#xPic'); p.style.backgroundImage = `url("${u}")`; p.textContent = ''; } });
    const s3 = (t, c) => { const x = o.querySelector('#x3s'); x.textContent = t; x.className = 'st ' + (c || ''); };
    o.querySelector('#xPf').onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
      try {
        const blob = await resizeImg(f, 640); const p = storePath('profilo.jpg');
        if (!p) throw new Error('collegati prima al tuo coach da Messaggi');
        const up = await sb.storage.from(avBucket(prof)).upload(p, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
        let up2 = await sb.from('profiles').update({ avatar_path: p, avatar_url: p }).eq('id', me.id);
        if (up2.error && /avatar_url|column/.test(up2.error.message || '')) up2 = await sb.from('profiles').update({ avatar_path: p }).eq('id', me.id);
        if (up2.error) throw up2.error; prof.avatar_path = p; prof.avatar_url = p;
        const u = await signed(avBucket(prof), p); const pic = o.querySelector('#xPic'); pic.style.backgroundImage = `url("${u}")`; pic.textContent = ''; paintAv(); dispatchEvent(new Event('dc-photo')); toast('Foto aggiornata');
      } catch (x) { toast('Foto non salvata: ' + (x.message || x)); }
    };
    { const xc = o.querySelector('#xClone'); if (xc) xc.onclick = () => { o.remove(); location.hash = prof.role === 'pro' ? '#dashboard' : '#oggi'; setTimeout(() => window.CLONE3D && window.CLONE3D.open(), 400); }; }
    o.querySelector('#xGen').onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
      try { const img = await resizeImg(f, 1024); await gen3D(img, t => s3(t)); s3('Avatar 3D pronto: lo trovi in Dashboard, ruotabile con il dito.', 'ok'); }
      catch (x) { s3(`Generazione non riuscita: ${window.ERRIT ? ERRIT(x) : (x.message || x)}. In alternativa crealo a mano su huggingface.co/spaces/${SPACE} e carica qui il file .glb.`, 'err'); }
    };
    o.querySelector('#xGlb').onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
      try { s3('Carico il modello…'); const w = await saveGLB(await f.arrayBuffer()); s3('Avatar 3D salvato. ' + (w || 'Lo trovi in Dashboard.'), 'ok'); } catch (x) { s3('Non salvato: ' + (window.ERRIT ? ERRIT(x) : (x.message || x)), 'err'); }
    };
    o.querySelector('#xSv').onclick = async () => {
      o.querySelectorAll('[data-pf]').forEach(x => { const v = x.value.trim(); if (v) info[x.dataset.pf] = x.type === 'number' ? +v.replace(',', '.') : v; else delete info[x.dataset.pf]; });
      const name = o.querySelector('#xNm').value.trim() || prof.name;
      try { await q(sb.from('profiles').update({ name, info }).eq('id', me.id)); prof.name = name; prof.info = info; toast('Profilo salvato'); o.remove(); dispatchEvent(new CustomEvent('dc-auth')); }
      catch (x) { toast('Non salvato: ' + (x.message || x) + (/info|column/.test(x.message || '') ? ' (manca l\'aggiornamento del database step 6)' : '')); }
    };
  }
  window.openProfile = openProfile;
  window.profileInfoHtml = infoHtml; // riepilogo dati personali riusato dalla sezione Profilo (profile.js)
  { const f1 = document.getElementById('g1f'); if (f1) f1.onchange = async ev => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; const n = document.getElementById('phN'); const say = t => { if (n) n.textContent = t; };
    try { const img = await resizeImg(f, 1024); await gen3D(img, say); say('Avatar 3D pronto. Trascina per ruotarlo.'); }
    catch (x) { say('Generazione non riuscita: ' + (x.message || x)); }
  }; }
  async function syncGLB() { // l'avatar salvato nel profilo arriva anche sugli altri dispositivi
    const { prof } = dc(); if (!prof || !prof.glb_path || localStorage.getItem('glbPath') === prof.glb_path || !window.loadAvatarGLB) return;
    try { const u = await signed(avBucket(prof), prof.glb_path); const buf = await (await fetch(u)).arrayBuffer(); window.loadAvatarGLB(buf); localStorage.setItem('glbPath', prof.glb_path); } catch (e) {}
  }


  /* ===================== LA MIA AI (solo coach) ===================== */
  const AIF = [['chi', 'Chi sei', 'Formazione, ruolo, storia, perché fai questo lavoro.', 4], ['metodo', 'Il tuo metodo', 'Fasi, principi, come imposti alimentazione, allenamento e integrazione.', 6], ['tono', 'Tono di voce', 'Come parli ai clienti: registro, parole, ritmo.', 4],
    ['target', 'I tuoi clienti', 'Chi segui, problemi ricorrenti, convinzioni da smontare.', 4], ['sempre', 'Cosa fare sempre', '', 4], ['mai', 'Cosa non fare mai', 'Parole e approcci da evitare.', 4], ['limiti', 'Limiti e sicurezza', 'Quando mandare dal medico, cosa non toccare.', 3], ['esempi', 'Esempi di risposta (facoltativo)', 'Una domanda tipica di un cliente e come risponderesti tu.', 4],
    ['progr', 'Come imposti programmi e piani (lo seguono Dave e Genera piani)', 'Struttura dei programmi, nomi, fasi, RIR, recuperi, note, progressioni; struttura dei piani alimentari, alternative, varianti di giornata. Non lo vedono i clienti.', 8]];
  async function openAI() {
    document.querySelectorAll('.accS').forEach(x => x.remove());
    const { sb, me, prof } = dc(); if (!me || !isPro()) return;
    let ai = {}; try { const r = await sb.from('profiles').select('ai').eq('id', me.id).single(); ai = (r.data && r.data.ai) || {}; } catch (e) {}
    const o = overlay(`<h2>La mia AI</h2><p class="note">Qui insegni all'AI chi sei e come lavori. La usano il Coach AI dei tuoi clienti, le bozze di risposta in chat e l'Assistente del coach. I clienti non vedono questa pagina.</p>
      <label>Nome dell'assistente<input data-ai="nome" value="${esc(ai.nome)}" placeholder="es. Coach AI di ${esc(prof.name || '')}"></label>
      <h3>Immagine del Coach AI</h3><div class="xph"><div class="pic" id="aiPic">${esc(ini(ai.nome || prof.name))}</div><div><label class="chip" style="cursor:pointer;display:inline-flex;margin:0">🤖 ${prof.avatar_ai_url ? 'Cambia immagine AI' : 'Aggiungi immagine AI'}<input type="file" id="aiPf" accept="image/*" hidden></label><p class="note" style="margin:6px 0 0">La vedono i clienti sui messaggi del Coach AI (chat e messaggio del mattino), diversa dalla tua foto personale: così sanno sempre con chi stanno parlando.</p><div class="st" id="aiPs"></div></div></div>
      ${AIF.map(([k, l, h, r]) => `<label>${l}${h ? `<small class="note" style="display:block;font-weight:400">${h}</small>` : ''}<textarea data-ai="${k}" rows="${r}">${esc(ai[k])}</textarea></label>`).join('')}
      <h3>Per i clienti</h3><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" data-aib="morning" ${ai.morning !== false ? 'checked' : ''} style="width:auto"> Messaggio del mattino: ogni giorno l'AI scrive a ogni cliente sui suoi dati</label>
      <label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" data-aib="show_avatar" ${ai.show_avatar !== false ? 'checked' : ''} style="width:auto"> I clienti vedono il mio avatar (foto e 3D)</label>
      <h3>Prova</h3><div class="xopt" style="margin:0"><input id="aiQ" placeholder="Scrivi una domanda come se fossi un cliente" style="flex:1"><button type="button" class="chip" id="aiT">Prova</button></div><div class="xans" id="aiA" hidden></div>
      <div class="xft"><button type="button" class="chip" data-close>Chiudi</button><button type="button" class="btn" id="aiS">Salva</button></div>`);
    const read = () => { const a = {}; o.querySelectorAll('[data-ai]').forEach(x => { if (x.value.trim()) a[x.dataset.ai] = x.value.trim(); }); o.querySelectorAll('[data-aib]').forEach(x => { a[x.dataset.aib] = x.checked; }); return a; };
    const aiPicShow = async () => { const v = prof.avatar_ai_url; if (!v) return; const u = /^https?:/.test(v) ? v : await signed('media', v); const pic = o.querySelector('#aiPic'); if (u && pic) { pic.style.backgroundImage = `url("${u}")`; pic.textContent = ''; } };
    aiPicShow();
    o.querySelector('#aiPf').onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; const ps = o.querySelector('#aiPs');
      try {
        const blob = await resizeImg(f, 640); const p = storePath('coach-ai.jpg'); if (!p) throw new Error('profilo non pronto');
        const up = await sb.storage.from('media').upload(p, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
        let r = await sb.from('profiles').update({ avatar_ai_url: p }).eq('id', me.id);
        if (r.error) { const prefs = Object.assign({}, prof.prefs || {}, { avatar_ai_url: p }); r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (!r.error) prof.prefs = prefs; }
        if (r.error) throw r.error;
        prof.avatar_ai_url = p; await aiPicShow(); ps.textContent = 'Immagine del Coach AI salvata: i clienti la vedono sui messaggi AI.'; ps.className = 'st ok'; toast('Immagine AI aggiornata');
      } catch (x) { ps.textContent = 'Non salvata: ' + (x.message || x); ps.className = 'st err'; }
    };
    o.querySelector('#aiT').onclick = async () => {
      const qq = o.querySelector('#aiQ').value.trim(); if (!qq) return; const A2 = o.querySelector('#aiA'); A2.hidden = false; A2.textContent = 'Sto pensando…';
      try { const { data } = await sb.auth.getSession(); const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ mode: 'chat', aiPreview: read(), messages: [{ role: 'user', content: qq }] }) });
        const j = await r.json().catch(() => ({})); A2.textContent = j.text || ('Non riuscito: ' + (j.error || r.status)); } catch (x) { A2.textContent = 'Non riuscito: ' + (x.message || x); }
    };
    o.querySelector('#aiS').onclick = async () => { try { const fk = new Set([...o.querySelectorAll('[data-ai],[data-aib]')].map(x => x.dataset.ai || x.dataset.aib)); const nai = { ...Object.fromEntries(Object.entries(ai || {}).filter(([k]) => !fk.has(k))), ...read() }; await q(sb.from('profiles').update({ ai: nai }).eq('id', me.id)); if (dc().prof) dc().prof.ai = nai; toast('La tua AI è aggiornata'); o.remove(); } catch (x) { toast('Non salvato: ' + (x.message || x) + (/ai|column/.test(x.message || '') ? ' (manca l\'aggiornamento del database step 7)' : '')); } };
  }
  window.openAI = openAI;

  /* ===================== ANAMNESI E QUESTIONARI ===================== */
  /* Tipi di domanda, condizioni (anche multiple), domande ripetute per voce, scale e media: web/forms2.js (window.QX) */
  const QX = window.QX || (() => {
    /* Fail-soft: forms2.js mancante non deve mai uccidere extra.js (Bacheca, profilo).
       Le funzioni questionari degradano in modo visibile, il resto continua a funzionare. */
    console.warn('forms2.js (window.QX) non caricato: questionari in modalità ridotta');
    const empty = v => v == null || v === '' || (Array.isArray(v) && !v.length);
    const NOTE = '<p class="note" style="border:1.5px solid var(--tx-err,#c62828);border-radius:10px;padding:10px">⚠ Modulo questionari non caricato: funzioni ridotte (niente condizioni né tipi avanzati). Ricarica la pagina; se il problema persiste, segnalalo.</p>';
    return {
      __missing: true,
      TYPES: { text: { l: 'Testo breve', g: 'Base', i: 'T', d: 'Risposta libera' }, long: { l: 'Testo lungo', g: 'Base', i: '¶', d: 'Risposta estesa' }, number: { l: 'Numero', g: 'Base', i: '#', d: 'Valore numerico' }, yesno: { l: 'Sì / No', g: 'Scelta', i: '✓', d: 'Due opzioni' }, choice: { l: 'Scelta singola', g: 'Scelta', i: '◉', d: 'Una opzione' }, multi: { l: 'Scelta multipla', g: 'Scelta', i: '☑', d: 'Più opzioni' }, scale: { l: 'Scala 1-5', g: 'Scala', i: '★', d: 'Valutazione' }, rating: { l: 'Scala numerica', g: 'Scala', i: '↕', d: 'Intervallo' }, date: { l: 'Data', g: 'Base', i: '📅', d: 'Giorno' }, contact: { l: 'Contatto', g: 'Avanzate', i: '👤', d: 'Schede contatto' }, info: { l: 'Testo informativo', g: 'Base', i: 'i', d: 'Solo da leggere' } },
      empty, condOps: () => ['eq', 'filled'], opLab: op => op, srcOpts: () => null,
      conds: x => Array.isArray(x.conds) ? x.conds : (x.cond ? [x.cond] : []),
      setConds: (x, cs) => { x.conds = cs; x.cond = cs[0] || undefined; },
      active: qs => qs || [], condTxt: () => '', cleanConds: () => {},
      answerable: x => x.t !== 'info', answered: (x, v) => x.t === 'contact' ? (Array.isArray(v) && v.some(c => c && ['n', 't', 'e'].some(f => String(c[f] ?? '').trim()))) : !empty(v),
      validate: () => [],
      split: q => ({ text: q || '', urls: [] }), title: x => esc(x.q || ''), mediaHtml: () => '',
      fmt: (x, v) => esc(Array.isArray(v) ? v.join(', ') : String(v ?? '')),
      byIdOf: qs => Object.fromEntries((qs || []).map(x => [x.id, x])),
      numOpts: () => [1, 10], editorExtra: () => '', editorSet: () => {},
      typeSelect: (x, i) => `<select data-qt="${i}" style="width:auto;max-width:220px">${Object.entries({ text: 'Testo breve', long: 'Testo lungo', number: 'Numero', yesno: 'Sì / No', choice: 'Scelta singola', multi: 'Scelta multipla', scale: 'Scala 1-5', rating: 'Scala numerica', date: 'Data', contact: 'Contatto', info: 'Testo informativo' }).map(([k, l]) => `<option value="${k}" ${x.t === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`,
      body: (x, ans, byId, ro) => x.t === 'info' ? '' : (ro ? `<div class="xans">${esc(Array.isArray(ans[x.id]) ? ans[x.id].join(', ') : String(ans[x.id] ?? ''))}</div>` : `<textarea data-qxfb="${esc(x.id)}" rows="2" style="resize:vertical" placeholder="Risposta">${esc(Array.isArray(ans[x.id]) ? ans[x.id].join(', ') : String(ans[x.id] ?? ''))}</textarea>`),
      bind: (root, ans, opt) => { root.querySelectorAll('[data-qxfb]').forEach(el => el.addEventListener('input', () => { ans[el.dataset.qxfb] = el.value; opt && opt.onChange && opt.onChange(); })); return {}; },
      payload: (qs, ans) => Object.fromEntries((qs || []).map(x => x.id).filter(id => !empty(ans[id])).map(id => [id, ans[id]]).filter(([id, v]) => { const x = (qs || []).find(y => y.id === id); return !(x && x.t === 'contact' && !(Array.isArray(v) && v.some(c => c && ['n', 't', 'e'].some(f => String(c[f] ?? '').trim())))); })),
      hydrate: o => { if (o && !o.querySelector('.qx-missing-note')) { const d = document.createElement('div'); d.className = 'qx-missing-note'; d.innerHTML = NOTE; const box = o.querySelector('.xb') || o; box.insertBefore(d, box.firstChild); } },
    };
  })();
  const TYPES = Object.fromEntries(Object.entries(QX.TYPES).map(([k, v]) => [k, v.l]));
  const Qx = (t, qq, opts, req, cond) => { const x = { id: uid(), t, q: qq, opts: opts || [], req: !!req }; if (cond) x.cond = cond; return x; };
  const condOps = s => QX.condOps(typeof s === 'string' ? { t: s } : s);
  const opLab = QX.opLab, srcOpts = QX.srcOpts, ansEmpty = QX.empty, activeQs = QX.active, condTxt = QX.condTxt, cleanConds = QX.cleanConds;
  /* Import/export questionari in JSON (per migrazioni, es. da CoachPlus): schema in docs/questionari-import.md.
     cond.src può essere: indice 0-based della domanda sorgente, il suo id nel file, o il suo testo esatto. */
  const TIPO_IT = { 'scala numerica': 'rating', 'stelle': 'stars', 'faccine': 'emoji', 'torta': 'alloc', 'classifica': 'rank', 'tabella': 'matrix', 'ora': 'time', 'file': 'file', 'foto': 'file', 'firma': 'sign', 'info': 'info', 'scelta con immagini': 'imgchoice', 'testo breve': 'text', 'testo': 'text', 'testo lungo': 'long', 'numero': 'number', 'scelta singola': 'choice', 'scelta multipla': 'multi', 'scala': 'scale', 'scala 1-5': 'scale', 'sì / no': 'yesno', 'sì/no': 'yesno', 'si/no': 'yesno', 'data': 'date', 'contatto': 'contact', 'contatti': 'contact' };
  const OP_IT = { '=': 'eq', '==': 'eq', 'è': 'eq', 'uguale': 'eq', '!=': 'neq', 'non è': 'neq', 'diverso': 'neq', 'contiene': 'has', 'non contiene': 'hasnt', '>': 'gt', 'maggiore': 'gt', '>=': 'gte', 'almeno': 'gte', '<': 'lt', 'minore': 'lt', '<=': 'lte', 'al massimo': 'lte', 'testo': 'txt', 'risposto': 'filled', 'qualsiasi': 'filled' };
  const XF = ['help', 'media', 'min', 'max', 'lmin', 'lmax', 'disp', 'unit', 'step', 'cols', 'imgs', 'many', 'accept', 'attach', 'logic'];
  function formToJson(f) {
    const qs = f.questions || []; const ix = id => qs.findIndex(y => y.id === id);
    return { title: f.title, kind: f.kind, intro: f.intro || '', questions: qs.map(x => { const o = { q: x.q, t: x.t, opts: x.opts || [], req: !!x.req };
      XF.forEach(k => { if (x[k] != null) o[k] = x[k]; });
      const cs = QX.conds(x).filter(c => ix(c.qid) >= 0).map(c => ({ src: ix(c.qid), op: c.op, val: c.val }));
      if (cs.length) { o.cond = cs[0]; if (cs.length > 1) o.conds = cs; }
      if (x.per && ix(x.per.qid) >= 0) o.per = { src: ix(x.per.qid), ex: x.per.ex || [] };
      return o; }) };
  }
  function jsonToForm(o) {
    if (!o || typeof o !== 'object') throw new Error('definizione non valida');
    const raw = o.questions || o.domande || []; if (!Array.isArray(raw) || !raw.length) throw new Error('nessuna domanda nella definizione');
    const idMap = {}; const all = raw.map(r => { const t0 = String(r.t || r.tipo || 'text').toLowerCase(); const t = TYPES[t0] ? t0 : (TIPO_IT[t0] || 'text');
      const x = Qx(t, String(r.q || r.domanda || r.testo || '').trim(), (r.opts || r.opzioni || []).map(String), !!(r.req ?? r.obbligatoria));
      XF.forEach(k => { if (r[k] != null) x[k] = r[k]; });
      if (r.id) idMap[r.id] = x.id; return x; });
    const qs = all.filter(x => x.q || x.t === 'info'); if (!qs.length) throw new Error('nessuna domanda con testo nella definizione');
    let dropped = 0;
    const srcId = c => { if (typeof c.src === 'number') return (all[c.src] || {}).id; if (c.qid && idMap[c.qid]) return idMap[c.qid]; if (c.src && idMap[c.src]) return idMap[c.src]; if (c.src) { const s = qs.find(y => y.q === String(c.src)); return s && s.id; } return null; };
    raw.forEach((r, i) => { const x = all[i]; const list = r.conds || r.condizioni || (r.cond || r.condizione ? [r.cond || r.condizione] : []);
      if (!x || (!x.q && x.t !== 'info')) { dropped += list.length; return; }
      delete x.cond; const cs = [];
      list.forEach(c => { const sid = srcId(c); if (!sid) { dropped++; return; } cs.push({ qid: sid, op: OP_IT[String(c.op || 'eq').toLowerCase()] || c.op || 'eq', val: c.val != null ? String(c.val) : '' }); });
      QX.setConds(x, cs); if (cs.length > 1 && r.logic) x.logic = r.logic === 'any' ? 'any' : 'all';
      if (r.per) { const sid = srcId(r.per); if (sid) x.per = { qid: sid, ex: (r.per.ex || []).map(String) }; else dropped++; } });
    dropped += cleanConds(qs);
    return { form: { title: String(o.title || o.titolo || 'Questionario importato').trim(), kind: ['anamnesi', 'questionario', 'check'].includes(o.kind || o.tipo) ? (o.kind || o.tipo) : 'questionario', intro: String(o.intro || o.introduzione || ''), questions: qs }, dropped };
  }
  const PRESETS = {
    anamnesi: { title: 'Anamnesi iniziale', kind: 'anamnesi', intro: 'Rispondi con calma: servono a costruire il tuo percorso. Le risposte le vede solo il tuo coach.', questions: () => {
      const dolori = Qx('yesno', 'Hai dolori articolari o infortuni in corso?');
      const fuma = Qx('yesno', 'Fumi?');
      const sig = Qx('number', 'Quante sigarette al giorno?', [], 0, { qid: fuma.id, op: 'eq', val: 'Sì' });
      const alcol = Qx('choice', 'Alcol', ['Mai', 'Occasionalmente', 'Ogni settimana', 'Ogni giorno']);
      const ciclo = Qx('yesno', 'Hai il ciclo mestruale?');
      return [
        Qx('choice', 'Obiettivo principale', ['Dimagrimento', 'Ricomposizione corporea', 'Aumento massa muscolare', 'Prestazione sportiva', 'Salute e benessere'], 1), Qx('long', 'Perché proprio adesso?'),
        Qx('choice', 'Esperienza in palestra', ['Nessuna', 'Meno di 1 anno', '1-3 anni', 'Oltre 3 anni'], 1), Qx('number', 'Quanti giorni a settimana puoi allenarti?', [], 1), Qx('number', 'Quanti minuti per seduta?'),
        Qx('multi', 'Dove ti alleni?', ['Palestra', 'Casa', 'All\'aperto']),
        dolori,
        Qx('text', 'In quale zona?', [], 1, { qid: dolori.id, op: 'eq', val: 'Sì' }),
        Qx('scale', 'Quanto fa male da 1 a 5?', [], 1, { qid: dolori.id, op: 'eq', val: 'Sì' }),
        Qx('long', 'Infortuni passati o interventi chirurgici'), Qx('long', 'Patologie diagnosticate'), Qx('long', 'Farmaci che assumi'),
        Qx('long', 'Allergie o intolleranze alimentari'), Qx('number', 'Quanti pasti fai al giorno?'), Qx('long', 'Cosa mangi in una giornata tipo?'), Qx('long', 'Alimenti che non mangi o non ti piacciono'),
        alcol,
        Qx('number', 'Quante volte a settimana bevi alcolici?', [], 0, { qid: alcol.id, op: 'neq', val: 'Mai' }),
        fuma, sig,
        Qx('scale', 'Quanto ti è difficile non fumare?', [], 0, { qid: sig.id, op: 'gte', val: '10' }),
        Qx('number', 'Ore di sonno per notte'), Qx('scale', 'Livello di stress'), Qx('choice', 'Il tuo lavoro è', ['Sedentario', 'In piedi', 'Fisico']),
        Qx('number', 'Passi medi al giorno'), Qx('long', 'Integratori che usi'), Qx('long', 'Diete provate: cosa ha funzionato e cosa no?'),
        ciclo,
        Qx('choice', 'Il ciclo è regolare?', ['Sì', 'No'], 1, { qid: ciclo.id, op: 'eq', val: 'Sì' }),
        Qx('date', 'Data dell\'ultima mestruazione', [], 0, { qid: ciclo.id, op: 'eq', val: 'Sì' }),
        Qx('long', 'Sintomi o dolori legati al ciclo?', [], 0, { qid: ciclo.id, op: 'eq', val: 'Sì' }),
        Qx('yesno', 'Acconsenti al trattamento dei tuoi dati sulla salute per seguire il percorso?', [], 1)]; } },
    get profilo_alim() { const T = window.FPCORE ? FPCORE.template() : null; return T ? { title: T.title, kind: T.kind, intro: T.intro, questions: () => FPCORE.questions() } : undefined; },
    get screen_circ() { const T = window.CSCORE ? CSCORE.template() : null; return T ? { title: T.title, kind: T.kind, intro: T.intro, questions: () => CSCORE.questions() } : undefined; },
    check: { title: 'Check mensile', kind: 'check', intro: 'Com\'è andato il mese? Bastano 3 minuti.', questions: () => [
      Qx('number', 'Peso medio dell\'ultima settimana (kg)'), Qx('scale', 'Aderenza al piano alimentare', [], 1), Qx('scale', 'Aderenza agli allenamenti', [], 1), Qx('scale', 'Energia durante il giorno'), Qx('scale', 'Qualità del sonno'),
      Qx('scale', 'Fame'), Qx('scale', 'Digestione'), Qx('long', 'Cosa è andato bene?'), Qx('long', 'Cosa ti ha messo in difficoltà?'), Qx('long', 'Domande per il coach')] }
  };
  let A = { forms: [], asg: [], asgTotal: 0, ckCfg: null, clients: [], groups: [], members: [], tab: 'modelli', qCat: 'all', qSort: 'recenti', qSeeAll: false, qAsgAll: false };
  const view = () => $('xAnam');
  async function loadA() {
    const { sb, me } = dc();
    if (isPro()) {
      /* AK perf: membri solo dei propri gruppi; form_assign con campi necessari e limite */
      const asgCols = 'id,form_id,client_id,pro_id,title,kind,intro,questions,status,answers,due_date,created_at,done_at,seen_at,period_key,cadence';
      const [f, a, c, g, cfg, tot] = await Promise.all([sb.from('forms').select('id,title,kind,intro,questions,pro_id,created_at,updated_at').eq('pro_id', me.id).order('updated_at', { ascending: false }), sb.from('form_assign').select(asgCols).eq('pro_id', me.id).order('created_at', { ascending: false }).limit(500),
        sb.from('profiles').select('id,name,avatar_path,info,glb_path').eq('pro_id', me.id).order('name'), sb.from('client_groups').select('*').eq('pro_id', me.id),
        sb.from('checkin_config').select('form_id,cadence,active').eq('pro_id', me.id).maybeSingle(),
        sb.from('form_assign').select('id', { count: 'exact', head: true }).eq('pro_id', me.id)]);
      const gids = (g.data || []).map(x => x.id);
      const m = gids.length ? await sb.from('group_members').select('group_id,client_id').in('group_id', gids) : { data: [] };
      A.asg = a.data || []; A.clients = c.data || []; A.groups = g.data || []; A.members = m.data || [];
      A.ckCfg = cfg && !cfg.error ? (cfg.data || null) : null;
      A.asgTotal = tot && typeof tot.count === 'number' ? tot.count : A.asg.length;
      /* Conteggi coerenti anche oltre le ultime 500 assegnazioni: periodo corrente e risposte
         nuove da visionare si caricano sempre per intero e si uniscono senza duplicati. */
      const mergeAsg = rows => { const seen = new Set(A.asg.map(x => String(x.id))); (rows || []).forEach(x => { if (!seen.has(String(x.id))) { seen.add(String(x.id)); A.asg.push(x); } }); };
      const cadence = (A.ckCfg && A.ckCfg.cadence) || 'weekly';
      const extraQueries = [sb.from('form_assign').select(asgCols).eq('pro_id', me.id).eq('status', 'done').is('seen_at', null).order('done_at', { ascending: false }).limit(500)];
      if (window.CHECKIN) extraQueries.push(sb.from('form_assign').select(asgCols).eq('pro_id', me.id).eq('period_key', CHECKIN.periodOf(cadence).key).order('created_at', { ascending: false }));
      const extraRows = await Promise.all(extraQueries);
      extraRows.forEach(r => { if (r && !r.error) mergeAsg(r.data); });
      if (A.asgTotal < A.asg.length) A.asgTotal = A.asg.length;
      /* Tutti i modelli visibili: propri + quelli richiamati dalle assegnazioni (anche creati con altro profilo
         professionista o non più leggibili in forms: si ricostruiscono dallo snapshot dell'assegnazione). */
      const byId = new Map((f.data || []).map(x => [String(x.id), x]));
      const missingIds = [...new Set(A.asg.map(x => x.form_id).filter(id => id != null && !byId.has(String(id))))];
      if (missingIds.length) { const r = await sb.from('forms').select('id,title,kind,intro,questions,pro_id,created_at,updated_at').in('id', missingIds); (r.data || []).forEach(x => byId.set(String(x.id), x)); }
      const seenSynth = new Set();
      A.asg.forEach(x => { const key = x.form_id != null ? String(x.form_id) : 'titolo:' + (x.title || '') + '|' + (x.kind || '');
        if (byId.has(key) || seenSynth.has(key)) return; seenSynth.add(key);
        byId.set(key, { id: x.form_id != null ? x.form_id : -Math.abs([...key].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7)), title: x.title || 'Questionario', kind: x.kind || 'questionario', intro: x.intro || '', questions: x.questions || [], pro_id: x.pro_id, created_at: x.created_at, updated_at: x.created_at, _fromAssign: true }); });
      A.forms = [...byId.values()].sort((x, y) => new Date(y.updated_at || y.created_at || 0) - new Date(x.updated_at || x.created_at || 0));
      A.err = a.error ? a.error.message : (f.error && !A.forms.length ? f.error.message : '');
    } else {
      const a = await sb.from('form_assign').select('id,form_id,pro_id,client_id,title,kind,intro,questions,answers,status,due_date,created_at,done_at,seen_at,period_key,cadence').eq('client_id', me.id).order('created_at', { ascending: false }).limit(200);
      A.err = a.error ? a.error.message : ''; A.asg = a.data || [];
    }
    badgeA();
  }
  const badgeA = () => badge('anamnesi', isPro() ? A.asg.filter(x => x.status === 'done' && !x.seen_at).length : A.asg.filter(x => x.status !== 'done' && !x.period_key).length);
  const stTag = a => { const ps=a.period_key&&typeof periodStateOf==='function'?periodStateOf(a):null; if(ps&&ps.closed) return `<span class="xtag ${a.status==='done'?'ok':''}">${a.status==='done'?'Completato · chiuso':'Periodo chiuso'}</span>`; return a.status === 'done' ? `<span class="xtag ${isPro() && !a.seen_at ? 'new' : 'ok'}">${isPro() && !a.seen_at ? 'Nuove risposte' : 'Completato'}</span>` : a.status === 'draft' ? '<span class="xtag">Iniziato</span>' : '<span class="xtag">Da compilare</span>'; };
  const clN = id => (A.clients.find(c => c.id === id) || {}).name || 'Cliente';
  /* --- assegnatari (AE): funzioni pure, testate in test-ae.mjs --- */
  const mineOf = (asg, form) => { const fid = form && typeof form === 'object' ? form.id : form; return (asg || []).filter(a => String(a.form_id) === String(fid) || (form && typeof form === 'object' && form._fromAssign && a.form_id == null && a.title === form.title && a.kind === form.kind)); };
  const asgClients = (asg, form) => { const seen = new Map(); mineOf(asg, form).forEach(a => { const prev = seen.get(a.client_id); if (!prev || new Date(a.created_at || 0) >= new Date(prev.created_at || 0)) seen.set(a.client_id, a); }); return [...seen.values()]; };
  const asgLabel = (asg, formId, nameOf) => { const l = asgClients(asg, formId); return l.length ? 'Assegnato a: ' + l.map(a => nameOf(a.client_id)).join(', ') : 'Non assegnato'; };
  const asgFilter = (forms, asg, f) => !f || f === 'all' ? forms : f === 'none' ? forms.filter(x => !asgClients(asg, x).length) : forms.filter(x => asgClients(asg, x).some(a => a.client_id === f));
  const asgGroups = (forms, asg, nameOf) => { const g = new Map(); (forms || []).forEach(x => { const l = asgClients(asg, x); if (!l.length) { if (!g.has('')) g.set('', []); g.get('').push(x); } l.forEach(a => { if (!g.has(a.client_id)) g.set(a.client_id, []); g.get(a.client_id).push(x); }); }); return [...g.entries()].map(([id, items]) => ({ id, name: id ? nameOf(id) : 'Non assegnato', items })); };
  /* --- fine assegnatari --- */
  const asgHtml = f => { const l = asgClients(A.asg, f); if (!l.length) return '<small><span class="xtag">Non assegnato</span></small>';
    return `<small>Assegnato a: ${l.map(a => { const c = A.clients.find(x => x.id === a.client_id) || {}; const st = a.status === 'done' ? 'compilato' : a.status === 'draft' ? 'iniziato' : 'da compilare'; return `<span class="xasg"><span class="ic" data-avp="${esc(c.avatar_path || '')}">${esc(ini(c.name))}</span>${esc(c.name || 'Cliente')} (${st})</span>`; }).join(' ')}</small>`; };
  const needDb = () => A.err ? `<p class="note" style="color:var(--tx-err,#c62828)">Sezione non ancora attiva: manca l'aggiornamento del database (file supabase-step6.sql). ${esc(A.err)}</p>` : '';
  /* r237+r260 Davide: Questionari pro riorganizzati: creati categorizzati e ordinabili,
     subito sotto gli ultimi compilati da visionare, poi gli assegnati. */
  const qCatOf = f => { const t = (f.title || '').toLowerCase();
    if (A.ckCfg && A.ckCfg.form_id != null && String(A.ckCfg.form_id) === String(f.id)) return 'check-' + ({ daily: 'giornaliero', weekly: 'settimanale', monthly: 'mensile' }[A.ckCfg.cadence] || 'settimanale');
    const cad = [...new Set(mineOf(A.asg, f).map(a => a.cadence).filter(Boolean))];
    if (/giornalier|daily|quotidian/.test(t) || cad.includes('daily')) return 'check-giornaliero';
    if (/settiman|weekly/.test(t) || cad.includes('weekly')) return 'check-settimanale';
    if (/mensil|monthly/.test(t) || cad.includes('monthly')) return 'check-mensile';
    if (f.kind === 'check' || /check.?in|check\b/.test(t)) return 'check';
    if (f.kind === 'profilo_alim' || f.kind === 'screen_circ' || /screening/.test(t)) return 'screening';
    if (f.kind === 'anamnesi' || /anamnesi/.test(t)) return 'anamnesi';
    return 'questionario'; };
  const QCATS = [['all','Tutti'],['check-giornaliero','Check-in giornaliero'],['check-settimanale','Check-in settimanale'],['check-mensile','Check-in mensile'],['check','Altri check'],['anamnesi','Anamnesi'],['screening','Screening'],['questionario','Questionari']];
  const cadenceOf = a => a.cadence || ({ D: 'daily', W: 'weekly', M: 'monthly' }[String(a.period_key || '')[0]] || 'weekly');
  const isCurrentPeriod = a => !!(a.period_key && window.CHECKIN && a.period_key === CHECKIN.periodOf(cadenceOf(a)).key);
  const periodStateOf = a => window.CHECKIN && CHECKIN.periodState ? CHECKIN.periodState(a,cadenceOf(a)) : {label:isCurrentPeriod(a)?'Periodo corrente':'',closed:false,current:isCurrentPeriod(a)};
  const periodTxt = a => a.period_key ? `${window.CHECKIN ? CHECKIN.periodLabel(a) : 'Check-in'} · ${periodStateOf(a).label}` : '';
  const qSortForms = (forms, mode) => { const mine = f => mineOf(A.asg, f);
    const by = { recenti: (x,y) => new Date(y.updated_at||y.created_at||0)-new Date(x.updated_at||x.created_at||0),
      cronologico: (x,y) => new Date(x.created_at||0)-new Date(y.created_at||0),
      nome: (x,y) => String(x.title).localeCompare(String(y.title),'it'),
      assegnati: (x,y) => mine(y).length-mine(x).length,
      compilati: (x,y) => mine(y).filter(a=>a.status==='done').length-mine(x).filter(a=>a.status==='done').length,
      dacompilare: (x,y) => mine(y).filter(a=>a.status!=='done').length-mine(x).filter(a=>a.status!=='done').length };
    return [...forms].sort(by[mode] || by.recenti); };
  async function drawA() {
    const v = view(); if (!v) return; const { me } = dc();
    if (!me) { if (!document.querySelector('#v-anamnesi .dcSnap')) v.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per vedere anamnesi e questionari.</p>'; return; }
    if (isPro()) {
      $('xAnamH').textContent = 'Anamnesi e questionari'; $('xAnamS').textContent = 'Crea anamnesi, check e questionari, assegnali ai clienti o ai gruppi e leggi le risposte. Qui trovi anche il profilo di ogni cliente.';
      v.innerHTML = `${needDb()}<div class="xseg caSeg"><button type="button" data-tab="modelli" class="${A.tab === 'modelli' ? 'on' : ''}">Questionari creati (${A.forms.length})</button><button type="button" data-tab="clienti" class="${A.tab === 'clienti' ? 'on' : ''}">Clienti (${A.clients.length})</button></div><div id="xAB"></div>`;
      const b = $('xAB');
      const fpDone = window.FOODPROF ? A.asg.filter(a => a.status === 'done' && FOODPROF.isScreening(a) && a.done_at && Date.now() - new Date(a.done_at) < 45 * 864e5).sort((x,y)=>new Date(y.done_at)-new Date(x.done_at)).filter((a, i, arr) => arr.findIndex(x => x.client_id === a.client_id) === i) : [];
      const fpBan = fpDone.length ? `<div class="c" style="margin:0 0 12px"><h3 style="margin:0 0 6px">Screening del profilo alimentare compilati</h3><div class="xl">${fpDone.map(a => `<div class="xi" style="cursor:default"><span class="grow"><b>${esc(clN(a.client_id))}</b><small>Compilato ${fmtD(a.done_at)}</small></span><button type="button" class="btn" data-fpo="${a.client_id}">Apri il profilo alimentare</button></div>`).join('')}</div></div>` : '';
      const csDone = window.CIRCSCR ? A.asg.filter(a => a.status === 'done' && CIRCSCR.isScreening(a) && a.done_at && Date.now() - new Date(a.done_at) < 45 * 864e5).sort((x,y)=>new Date(y.done_at)-new Date(x.done_at)).filter((a, i, arr) => arr.findIndex(x => x.client_id === a.client_id) === i) : [];
      const csBan = csDone.length ? `<div class="c" style="margin:0 0 12px"><h3 style="margin:0 0 6px">Screening circadiani compilati</h3><div class="xl">${csDone.map(a => `<div class="xi" style="cursor:default"><span class="grow"><b>${esc(clN(a.client_id))}</b><small>Compilato ${fmtD(a.done_at)}</small></span><button type="button" class="btn" data-cso="${a.client_id}">Apri lo screening circadiano</button></div>`).join('')}</div></div>` : '';
      if (A.tab === 'clienti') b.innerHTML = fpBan + csBan + `<div class="xl">${A.clients.map(c => { const mine = A.asg.filter(a => a.client_id === c.id); const nw = mine.filter(a => a.status === 'done' && !a.seen_at).length, todo = mine.filter(a => a.status !== 'done').length;
        return `<button type="button" class="xi" data-xcl="${c.id}"><span class="ic" data-avp="${esc(c.avatar_path || '')}">${esc(ini(c.name))}</span><span class="grow"><b>${esc(c.name || 'Senza nome')}</b><small>${c.info && c.info.obiettivo ? esc(c.info.obiettivo) + ' · ' : ''}${mine.length} questionari${todo ? ' · ' + todo + ' da compilare' : ''}</small></span>${nw ? `<span class="xtag new">${nw} nuove</span>` : ''}</button>`; }).join('') || '<p class="note">Nessun cliente collegato.</p>'}</div>`;
      else { const rowF = f => { const mine = mineOf(A.asg, f); const doneN = mine.filter(a => a.status === 'done').length; const qc = window.CHECKIN ? CHECKIN.countsLabel(f.questions || []) : `${(f.questions || []).length} domande`; return `<div class="xi" style="cursor:default"><span class="ic">📋</span><span class="grow"><b>${esc(f.title)}</b><small>${esc({ anamnesi: 'Anamnesi', check: 'Check', questionario: 'Questionario', profilo_alim: 'Screening profilo alimentare', screen_circ: 'Screening circadiano' }[f.kind] || f.kind)} · ${qc} · assegnato ${mine.length} volte · ${doneN} compilati · ${mine.length - doneN} da compilare${f._fromAssign ? ' · recuperato dalle assegnazioni' : ''}</small>${asgHtml(f)}</span><button type="button" class="chip" data-exp="${f.id}">Esporta</button><button type="button" class="chip" data-ed="${f.id}">${f._fromAssign ? 'Copia e modifica' : 'Modifica'}</button><button type="button" class="btn" data-as="${f.id}">Assegna</button></div>`; };
        const activeCat = A.qCat || 'all';
        const baseForms = asgFilter(A.forms, A.asg, A.asgF);
        const catN = c => baseForms.filter(f => qCatOf(f) === c).length;
        const shown = qSortForms(baseForms.filter(f => activeCat === 'all' || qCatOf(f) === activeCat), A.qSort || 'recenti');
        const listHtml = A.asgGroup ? `<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Raggruppati per assegnatario: un questionario assegnato a più clienti compare in ogni gruppo; i questionari unici mostrati sono ${shown.length}.</p>` + asgGroups(shown, A.asg, clN).map(g => `<h3 style="margin:14px 0 6px">${esc(g.name)} <small class="note">(${g.items.length})</small></h3><div class="xl">${g.items.map(rowF).join('')}</div>`).join('') : `<div class="xl">${shown.map(rowF).join('')}</div>`;
        const toSee = A.asg.filter(a => a.status === 'done' && !a.seen_at).sort((x,y) => new Date(y.done_at||y.created_at)-new Date(x.done_at||x.created_at));
        const assigned = [...A.asg].sort((x,y) => (isCurrentPeriod(y) - isCurrentPeriod(x)) || (new Date(y.created_at)-new Date(x.created_at)));
        const assignedTotal = Math.max(A.asgTotal || 0, assigned.length);
        const curAsg = A.asg.filter(isCurrentPeriod);
        const curDone = curAsg.filter(a => a.status === 'done').length;
        const curPeriod = window.CHECKIN ? CHECKIN.periodOf((A.ckCfg && A.ckCfg.cadence) || 'weekly') : null;
        const curSummary = A.ckCfg && A.ckCfg.active === false
          ? `Periodo corrente${curPeriod ? ` · ${curPeriod.label} (${CHECKIN.periodRange(curPeriod)})` : ''}: check-in periodico disattivato.`
          : curAsg.length
            ? `Periodo corrente${curPeriod ? ` · ${curPeriod.label} (${CHECKIN.periodRange(curPeriod)})` : ''}: ${curAsg.length} check-in · ${curDone} compilati · ${curAsg.length - curDone} da compilare. Sono in cima all'elenco Assegnati.`
            : `Periodo corrente${curPeriod ? ` · ${curPeriod.label} (${CHECKIN.periodRange(curPeriod)})` : ''}: nessun check-in generato ancora. Si crea quando il cliente apre la sezione Check-in.`;
        const seeShown = A.qSeeAll ? toSee : toSee.slice(0, 20);
        const asgShown = A.qAsgAll ? assigned : assigned.slice(0, 50);
        const asgRow = a => `<button type="button" class="xi" data-ans="${a.id}"><span class="ic">📋</span><span class="grow"><b>${esc(clN(a.client_id))} · ${esc(a.title)}</b><small>${periodTxt(a) ? esc(periodTxt(a)) + ' · ' : ''}Assegnato ${fmtD(a.created_at)}${a.done_at ? ' · compilato ' + fmtD(a.done_at) : ''}${a.due_date ? ' · entro ' + fmtD(a.due_date) : ''}</small></span>${stTag(a)}</button>`;
        const emptyCat = (QCATS.find(([c]) => c === activeCat) || [])[1] || 'questa categoria';
        b.innerHTML = `<div class="xopt" data-pt-keep="1" style="margin:0 0 14px" aria-label="Sezioni questionari"><button type="button" data-qjump="xQCreati">Creati ${A.forms.length}</button><button type="button" data-qjump="xQVisionare" style="${toSee.length?'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu);font-weight:800':''}">Da visionare ${toSee.length}</button><button type="button" data-qjump="xQAssegnati">Assegnati ${assignedTotal}</button></div>
        <h2 id="xQCreati" style="font-size:19px;margin:4px 0 8px;scroll-margin-top:90px">Questionari creati · ${esc(emptyCat)} (${shown.length}${shown.length !== baseForms.length ? ' di ' + baseForms.length : ''})</h2><p class="note" style="color:var(--ink);font-size:15px;font-weight:700;opacity:1;margin:0 0 8px">Filtro attivo: ${esc(emptyCat)}${A.asgF && A.asgF !== 'all' ? ' · assegnatario selezionato' : ''} · ${shown.length} mostrati</p>
        <div class="xopt" data-pt-keep="1" data-qcatbar="1" style="margin:0 0 10px;flex-wrap:nowrap;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:thin" role="group" aria-label="Categorie questionari">${QCATS.map(([c,l]) => { const on = activeCat === c; return `<button type="button" class="chip${on ? ' on' : ''}" data-qcat="${c}" aria-pressed="${on}" style="flex:none;${on ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu);font-weight:900;box-shadow:0 0 0 3px color-mix(in srgb,var(--blu) 28%,transparent)' : ''}">${l} ${c === 'all' ? baseForms.length : catN(c)}</button>`; }).join('')}</div>
        ${A.asgF && A.asgF !== 'all' ? `<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Conteggi categorie calcolati con il filtro assegnatario attivo: ${baseForms.length} questionari su ${A.forms.length} creati.</p>` : ''}
        <div class="xopt" data-pt-keep="1" style="margin:0 0 12px;align-items:center"><label style="margin:0">Ordina <select id="xQSort" style="width:auto">${[['recenti','Più recenti'],['cronologico','Cronologico (dal più vecchio)'],['nome','Nome A–Z'],['assegnati','Più assegnati'],['compilati','Più compilati'],['dacompilare','Più da compilare']].map(([v,l]) => `<option value="${v}" ${(A.qSort||'recenti')===v?'selected':''}>${l}</option>`).join('')}</select></label>
        <label style="margin:0">Assegnatario <select id="xAsgF" style="width:auto"><option value="all" ${!A.asgF || A.asgF === 'all' ? 'selected' : ''}>Tutti</option><option value="none" ${A.asgF === 'none' ? 'selected' : ''}>Non assegnato</option>${A.clients.map(c => `<option value="${c.id}" ${A.asgF === c.id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label><label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:600"><input type="checkbox" id="xAsgG" ${A.asgGroup ? 'checked' : ''} style="width:auto"> Raggruppa per assegnatario</label></div>
        ${shown.length ? listHtml : `<div role="status" style="border:1.5px solid var(--line);border-radius:14px;padding:16px;background:var(--bg);color:var(--ink);font-size:16px;font-weight:800;line-height:1.5;opacity:1">${A.forms.length ? `Nessun questionario in «${esc(emptyCat)}»${A.asgF && A.asgF !== 'all' ? ' con questo assegnatario' : ''}.` : 'Nessun questionario creato: usa «+ Nuovo questionario» o uno dei modelli qui sotto.'}${activeCat !== 'all' ? '<br><button type="button" class="chip" data-qcat="all" style="margin-top:10px">Mostra tutti i questionari</button>' : ''}</div>`}
        <h2 id="xQVisionare" style="font-size:19px;margin:22px 0 8px;scroll-margin-top:90px">Ultimi compilati da visionare (${toSee.length})</h2>
        ${toSee.length ? `<div class="xl">${seeShown.map(asgRow).join('')}</div>${seeShown.length < toSee.length ? `<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Mostrati i ${seeShown.length} più recenti di ${toSee.length}. <button type="button" class="chip" data-qmore="see">Mostra tutti (${toSee.length})</button></p>` : ''}` : '<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Nessuna risposta nuova da visionare.</p>'}
        <h2 id="xQAssegnati" style="font-size:19px;margin:22px 0 8px;scroll-margin-top:90px">Assegnati (${assignedTotal})</h2>
        <p class="note" style="color:var(--ink);font-size:15px;font-weight:700;opacity:1">${esc(curSummary)}</p>
        ${assigned.length ? `<div class="xl">${asgShown.map(asgRow).join('')}</div>${asgShown.length < assigned.length || assigned.length < assignedTotal ? `<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Mostrate ${asgShown.length} assegnazioni su ${assigned.length} caricate${assignedTotal > assigned.length ? `; totale storico ${assignedTotal}, periodo corrente e risposte nuove inclusi per intero` : ''}. ${asgShown.length < assigned.length ? `<button type="button" class="chip" data-qmore="asg">Mostra tutte quelle caricate (${assigned.length})</button>` : ''}</p>` : ''}` : '<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Nessun questionario assegnato.</p>'}
        <div class="c" id="ckCfg" style="margin:22px 0 14px"><h3 style="margin:0 0 4px">Check-in periodico</h3><p class="note" style="margin:0 0 10px">Il check-in che i clienti compilano da soli nella sezione Check-in. Scegli il questionario di tipo Check (le voci si modificano con «Modifica») e la cadenza: giornaliera, settimanale o mensile. Senza scelta vale il check-in base da 30 voci totali: 22 subito visibili e 8 condizionali sul dolore.</p><div id="ckCfgB"><p class="note">Carico…</p></div></div><div class="xopt" style="margin:0 0 12px"><button type="button" class="btn" data-new="">+ Nuovo questionario</button><button type="button" data-new="anamnesi">Usa l'anamnesi base</button><button type="button" data-new="check">Usa il check mensile</button><button type="button" data-new="profilo_alim">Usa lo screening del profilo alimentare</button><button type="button" data-new="screen_circ">Usa lo screening circadiano</button><button type="button" data-imp="1">Importa da JSON</button></div>`;
        const sf = b.querySelector('#xAsgF'); if (sf) sf.onchange = () => { A.asgF = sf.value; drawA(); };
        const qs = b.querySelector('#xQSort'); if (qs) qs.onchange = () => { A.qSort = qs.value; drawA(); };
        const sg = b.querySelector('#xAsgG'); if (sg) sg.onchange = () => { A.asgGroup = sg.checked; drawA(); }; ckCfgDraw(); }
      const actCat=v.querySelector('[data-qcat][aria-pressed="true"]'); if(actCat) requestAnimationFrame(()=>actCat.scrollIntoView({block:'nearest',inline:'center'}));
      v.querySelectorAll('[data-avp]').forEach(async x => { if (!x.dataset.avp) return; const u = await signed('files', x.dataset.avp); if (u) { x.style.backgroundImage = `url("${u}")`; x.textContent = ''; } });
      v.onclick = e => { const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.tab) { A.tab = t.dataset.tab; return drawA(); }
        if (t.dataset.qjump) { const el = document.getElementById(t.dataset.qjump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        if (t.dataset.qcat) { A.qCat = t.dataset.qcat; return drawA(); }
        if (t.dataset.qmore) { if (t.dataset.qmore === 'see') A.qSeeAll = true; else A.qAsgAll = true; return drawA(); }
        if (t.dataset.ans) return answers(A.asg.find(a => a.id === +t.dataset.ans));
        if (t.dataset.xcl) return clientSheet(t.dataset.xcl);
        if (t.dataset.fpo && window.FOODPROF) return FOODPROF.openCoach(t.dataset.fpo, clN(t.dataset.fpo));
        if (t.dataset.cso && window.CIRCSCR) return CIRCSCR.openCoach(t.dataset.cso, clN(t.dataset.cso));
        if (t.dataset.new != null) return formEditor(t.dataset.new ? Object.assign({}, PRESETS[t.dataset.new], { questions: PRESETS[t.dataset.new].questions() }) : { title: '', kind: 'questionario', intro: '', questions: [Qx('text', '')] });
        if (t.dataset.ed) { const f = A.forms.find(x => String(x.id) === String(t.dataset.ed)); return formEditor(f && f._fromAssign ? { title: f.title, kind: f.kind, intro: f.intro, questions: JSON.parse(JSON.stringify(f.questions || [])) } : f); }
        if (t.dataset.as) return assignDlg(A.forms.find(f => String(f.id) === String(t.dataset.as)));
        if (t.dataset.imp) return importDlg();
        if (t.dataset.exp) { const f = A.forms.find(x => String(x.id) === String(t.dataset.exp)); const blob = new Blob([JSON.stringify(formToJson(f), null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = safe(f.title) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return; } };
    } else {
      $('xAnamH').textContent = 'Questionari'; $('xAnamS').textContent = 'Anamnesi e check che ti manda il coach. Puoi salvare a metà e finire dopo.';
      const plain = A.asg.filter(a => !a.period_key); // i check-in periodici vivono nella sezione Check-in
      const todo = plain.filter(a => a.status !== 'done'), done = plain.filter(a => a.status === 'done').sort((x,y)=>new Date(y.done_at||y.created_at)-new Date(x.done_at||x.created_at));
      v.innerHTML = `${needDb()}<h2 style="font-size:24px;line-height:1.2;margin:0 0 6px;color:var(--ink)">Questionari</h2><p style="font-size:16px;line-height:1.5;margin:0 0 16px;color:var(--ink);font-weight:600">Anamnesi e check che ti manda il coach. Puoi salvare a metà e finire dopo.</p>${todo.length ? `<h2 style="font-size:18px">Da compilare</h2><div class="xl">${todo.map(a => `<button type="button" class="xi" data-fa="${a.id}"><span class="ic">📝</span><span class="grow"><b>${esc(a.title)}</b><small>Ricevuto ${fmtD(a.created_at)}${a.due_date ? ' · entro ' + fmtD(a.due_date) : ''} · ${window.CHECKIN ? CHECKIN.countsLabel(a.questions || []) : (a.questions || []).length + ' domande'}</small></span>${stTag(a)}</button>`).join('')}</div>` : '<p class="note" style="color:var(--ink);font-size:15px;font-weight:600;opacity:1">Nessun questionario da compilare.</p>'}
        ${done.length ? `<h2 style="font-size:18px;margin-top:22px">Completati</h2><div class="xl">${done.map(a => `<button type="button" class="xi" data-fa="${a.id}"><span class="ic">✓</span><span class="grow"><b>${esc(a.title)}</b><small>Inviato ${fmtD(a.done_at)}</small></span>${stTag(a)}</button>`).join('')}</div>` : ''}`;
      v.onclick = e => { const t = e.target.closest('[data-fa]'); if (t) fillForm(A.asg.find(a => a.id === +t.dataset.fa)); };
    }
  }
  async function ckCfgDraw() {
    const host = $('ckCfgB'); if (!host) return; const { sb, me } = dc();
    const checks = A.forms.filter(f => f.kind === 'check');
    const r = await sb.from('checkin_config').select('*').eq('pro_id', me.id).maybeSingle();
    if (r.error && /checkin_config/.test(r.error.message || '')) { host.innerHTML = '<p class="note" style="color:var(--tx-err,#c62828)">Manca l\'aggiornamento del database (file supabase/checkin-config.sql): il check-in base settimanale resta attivo.</p>'; return; }
    const cfg = (window.CHECKIN ? CHECKIN.resolveConfig(r.data) : { cadence: 'weekly', form_id: null, active: true });
    const cfgForm = checks.find(f => String(f.id) === String(cfg.form_id));
    const cfgOldBase = !!(cfgForm && window.CHECKIN && CHECKIN.isOldBase && CHECKIN.isOldBase(cfgForm.questions || [], cfgForm.title));
    if (cfgOldBase) cfg.form_id = null; /* r273: configurazione e cliente dicono entrambi base 30 voci */
    host.innerHTML = `<div class="xg"><label>Questionario check-in<select id="ckForm"><option value="">Check-in base (30 voci: 22 subito + 8 condizionali dolore)</option>${checks.filter(f=>!(window.CHECKIN&&CHECKIN.isOldBase&&CHECKIN.isOldBase(f.questions||[],f.title))).map(f => `<option value="${f.id}" ${String(cfg.form_id) === String(f.id) ? 'selected' : ''}>${esc(f.title)} · ${window.CHECKIN ? CHECKIN.countsLabel(f.questions || []) : (f.questions || []).length + ' domande'}</option>`).join('')}</select></label>
      <label>Cadenza<select id="ckCad">${Object.entries(window.CHECKIN ? CHECKIN.CADENCES : { daily: 'Giornaliero', weekly: 'Settimanale', monthly: 'Mensile' }).map(([k, l]) => `<option value="${k}" ${cfg.cadence === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="ckOn" ${cfg.active ? 'checked' : ''} style="width:auto"> Check-in attivo per i clienti</label>
      <div class="xft" style="position:static;background:none;padding:8px 0 0"><button type="button" class="chip" id="ckNew">Crea questionario check-in</button><button type="button" class="btn" id="ckSave">Salva check-in</button></div>
      <p class="note" style="color:var(--ink);font-size:15px;font-weight:700;opacity:1">${cfgOldBase ? 'La vecchia configurazione puntava al check-in base precedente: ora vale il base corrente da 30 voci, come lo vede il cliente. Salva per fissarlo anche nella configurazione.' : cfg.form_id ? 'Questionario personalizzato selezionato: il cliente vede esattamente queste voci.' : 'Check-in base selezionato: il cliente vede 30 voci totali, 22 subito e 8 condizionali sul dolore.'}</p><p class="note">Il cambio di cadenza o di voci vale dal periodo successivo: le risposte già inviate restano nello storico con le voci di allora.</p>`;
    host.querySelector('#ckNew').onclick = () => formEditor({ title: 'Check-in', kind: 'check', intro: 'Due minuti. Il coach lo legge insieme ai dati dei dispositivi.', questions: JSON.parse(JSON.stringify(window.CHECKIN ? CHECKIN.DEFAULT_QUESTIONS : [])) });
    host.querySelector('#ckSave').onclick = async () => { const btn = host.querySelector('#ckSave'); btn.disabled = true;
      try { await q(sb.from('checkin_config').upsert({ pro_id: me.id, form_id: host.querySelector('#ckForm').value ? +host.querySelector('#ckForm').value : null, cadence: host.querySelector('#ckCad').value, active: host.querySelector('#ckOn').checked, updated_at: new Date().toISOString() }, { onConflict: 'pro_id' })); toast('Check-in salvato: vale dal periodo successivo'); }
      catch (x) { toast('Non salvato: ' + (x.message || x)); } btn.disabled = false; };
  }
  function importDlg() {
    const o = overlay(`<h2>Importa questionario da JSON</h2><p class="note">Incolla la definizione JSON o carica un file .json. Formato: titolo, tipo, introduzione e domande con tipo, opzioni, obbligatorietà e condizioni (schema in docs/questionari-import.md). Puoi importare anche più questionari insieme con una lista.</p>
      <label>File JSON<input type="file" id="xImpF" accept=".json,application/json"></label>
      <label>Oppure incolla qui il JSON<textarea id="xImpT" rows="9" placeholder='{"title":"Anamnesi","kind":"anamnesi","questions":[{"q":"Fumi?","t":"yesno","req":true},{"q":"Quante sigarette al giorno?","t":"number","cond":{"src":0,"op":"eq","val":"Sì"}}]}'></textarea></label>
      <div class="xft"><button type="button" class="chip" data-close>Annulla</button><button type="button" class="btn" id="xImpGo">Importa</button></div>`);
    o.querySelector('#xImpF').onchange = async e => { const f = e.target.files[0]; if (f) o.querySelector('#xImpT').value = await f.text(); };
    o.querySelector('#xImpGo').onclick = async () => {
      let data; try { data = JSON.parse(o.querySelector('#xImpT').value); } catch (x) { toast('JSON non valido: ' + x.message); return; }
      const list = Array.isArray(data) ? data : (data.forms || data.questionari || [data]);
      const btn = o.querySelector('#xImpGo'); btn.disabled = true;
      try { const { sb, me } = dc(); const done = [];
        for (const item of list) { const { form, dropped } = jsonToForm(item);
          await q(sb.from('forms').insert({ ...form, pro_id: me.id, updated_at: new Date().toISOString() }));
          done.push(`«${form.title}» (${form.questions.length} domande${dropped ? `, ${dropped} ${dropped > 1 ? 'condizioni rimosse' : 'condizione rimossa'}` : ''})`); }
        o.remove(); A.tab = 'modelli'; await loadA(); drawA(); toast('Importato: ' + done.join(' · ')); }
      catch (x) { btn.disabled = false; toast('Importazione non riuscita: ' + (x.message || x)); } };
  }
  function formEditor(f) {
    const F = JSON.parse(JSON.stringify(f || {})); F.questions = F.questions || [];
    const o = overlay(`<h2>${F.id ? 'Modifica questionario' : 'Nuovo questionario'}</h2><div id="xFe"></div>`, '');
    const condRow = (x, i, c, j) => { const prev = F.questions.slice(0, i); const cs = F.questions.find(y => y.id === c.qid); const so = cs ? srcOpts(cs) : null;
      const numSrc = cs && QX.isNumLike && QX.isNumLike(cs) && !(cs.t === 'contact' && (c.op === 'eq' || c.op === 'neq'));
      const cval = !cs || c.op === 'filled' ? '' : numSrc ? `<input data-cv="${i}|${j}" type="number" step="any" inputmode="decimal" style="width:110px" value="${esc(c.val)}" placeholder="soglia" aria-label="Valore soglia">` : so ? `<select data-cv="${i}|${j}" style="width:auto;max-width:200px">${so.map(p => `<option value="${esc(p)}" ${String(c.val) === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : `<input data-cv="${i}|${j}" style="width:140px" ${cs.t === 'number' ? 'inputmode="decimal"' : cs.t === 'date' ? 'type="date"' : cs.t === 'time' ? 'type="time"' : ''} value="${esc(c.val)}" placeholder="valore">`;
      return `<div class="qx-cr"><select data-cs="${i}|${j}" style="width:auto;max-width:240px">${prev.map((p, k) => QX.answerable(p) ? `<option value="${p.id}" ${c.qid === p.id ? 'selected' : ''}>${k + 1}. ${esc((QX.split(p.q).text || p.q || 'Domanda ' + (k + 1)).slice(0, 40))}</option>` : '').join('')}</select>${cs ? `<select data-co="${i}|${j}" style="width:auto">${condOps(cs).map(op => `<option value="${op}" ${c.op === op ? 'selected' : ''}>${opLab(op, cs.t)}</option>`).join('')}</select>${cval}` : ''}<button type="button" class="chip" data-crm="${i}|${j}" aria-label="Togli condizione">✕</button></div>`; };
    const tiles = () => { const g = {}; Object.keys(QX.TYPES).forEach(t => (g[QX.TYPES[t].g] = g[QX.TYPES[t].g] || []).push(t));
      return `<div class="qx-tp">${Object.values(g).flat().map(t => `<button type="button" data-add="${t}"><i>${QX.TYPES[t].i}</i><b>${QX.TYPES[t].l}</b><small>${QX.TYPES[t].d}</small></button>`).join('')}</div>`; };
    const draw = () => { const sc = o.querySelector('.xb').scrollTop;
      o.querySelector('#xFe').innerHTML = `<div class="xg"><label>Titolo<input id="fT" value="${esc(F.title)}" placeholder="es. Anamnesi iniziale"></label><label>Tipo<select id="fK">${['anamnesi', 'questionario', 'check', 'profilo_alim', 'screen_circ'].map(k => `<option value="${k}" ${F.kind === k ? 'selected' : ''}>${{ anamnesi: 'Anamnesi', questionario: 'Questionario', check: 'Check periodico', profilo_alim: 'Screening profilo alimentare', screen_circ: 'Screening circadiano' }[k]}</option>`).join('')}</select></label></div>
        <label>Introduzione per il cliente<textarea id="fI" rows="2">${esc(F.intro)}</textarea></label><h3>Domande <small class="note" style="font-weight:400">${F.questions.length}</small></h3>
        ${F.questions.map((x, i) => { const cs = QX.conds(x); const ct = condTxt(x, F.questions);
          return `<div class="xqe" data-qe="${i}"><textarea data-qq="${i}" rows="${Math.min(4, Math.max(1, Math.ceil((x.q || '').length / 60)))}" placeholder="${x.t === 'info' ? 'Testo da mostrare' : 'Domanda ' + (i + 1)}" style="resize:vertical">${esc(x.q)}</textarea>${QX.typeSelect(x, i)}
          ${QX.editorExtra(x, i, F.questions)}
          ${i ? `<div class="row" style="border-top:1px dashed var(--line);padding-top:8px;display:grid;gap:6px"><span style="font-size:13px;font-weight:700">Visibilità: ${cs.length ? '' : '<span class="note" style="font-weight:400">sempre visibile</span>'}</span>
            ${cs.map((c, j) => condRow(x, i, c, j)).join('')}
            <div class="qx-cr">${cs.length > 1 ? `<select data-lg="${i}" style="width:auto"><option value="all" ${x.logic !== 'any' ? 'selected' : ''}>Devono valere tutte</option><option value="any" ${x.logic === 'any' ? 'selected' : ''}>Basta una</option></select>` : ''}<button type="button" class="chip" data-cadd="${i}">+ ${cs.length ? 'Altra condizione' : 'Mostra solo se…'}</button></div>
            ${ct ? `<small class="note">${esc(ct)}.${cs.length ? ' Se non vale, la domanda non compare e non è richiesta.' : ''}</small>` : ''}${QX.condWarn && QX.condWarn(x, F.questions) ? `<small class="xwarn">${esc(QX.condWarn(x, F.questions))}</small>` : ''}</div>` : ''}
          <div class="row">${QX.answerable(x) ? `<label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:600"><input type="checkbox" data-qr="${i}" ${x.req ? 'checked' : ''} style="width:auto"> Obbligatoria</label>` : ''}<span style="flex:1"></span><button type="button" class="chip" data-mv="${i}|-1" ${i ? '' : 'disabled'} aria-label="Sposta su">↑</button><button type="button" class="chip" data-mv="${i}|1" ${i < F.questions.length - 1 ? '' : 'disabled'} aria-label="Sposta giù">↓</button><button type="button" class="chip" data-dup="${i}">Duplica</button><button type="button" class="chip" data-del="${i}">Elimina</button></div></div>`; }).join('')}
        <h3>Aggiungi una domanda</h3>${tiles()}
        <div class="xft">${F.id ? '<button type="button" class="chip" id="fRm" style="color:var(--tx-err,#c62828)">Elimina questionario</button><span style="flex:1"></span>' : ''}<button type="button" class="chip" data-close>Annulla</button><button type="button" class="chip" id="fPv">Anteprima (non salva risposte)</button><button type="button" class="btn" id="fSv">Salva</button></div>`;
      QX.hydrate(o); o.querySelector('.xb').scrollTop = sc; };
    const ij = v => String(v).split('|').map(Number);
    draw();
    o.addEventListener('input', e => { const t = e.target, d = t.dataset;
      if (t.id === 'fT') F.title = t.value; else if (t.id === 'fI') F.intro = t.value;
      else if (d.qq != null) F.questions[+d.qq].q = t.value;
      else if (d.qf2 && t.tagName !== 'SELECT' && t.type !== 'checkbox') { const [i, k] = d.qf2.split('|'); QX.editorSet(F.questions[+i], k, t); }
      else if (d.cv) { const [i, j] = ij(d.cv); const x = F.questions[i]; const cs = QX.conds(x); cs[j].val = t.value; QX.setConds(x, cs); } });
    o.addEventListener('change', async e => { const t = e.target, d = t.dataset;
      if (t.id === 'fK') { F.kind = t.value; return; }
      if (d.qt != null) { const x = F.questions[+d.qt]; x.t = t.value; if (x.t === 'rating' && x.max == null) { const r = QX.numOpts(x); x.min = r ? r[0] : 1; x.max = r ? r[1] : 10; } cleanConds(F.questions); return draw(); }
      if (d.qf2) { const [i, k] = d.qf2.split('|'); QX.editorSet(F.questions[+i], k, t); if (t.tagName === 'SELECT' || t.type === 'checkbox' || ['opts', 'imgopts', 'min', 'max', 'media'].includes(k)) { cleanConds(F.questions); draw(); } return; }
      if (d.qr != null) { F.questions[+d.qr].req = t.checked; return; }
      if (d.qper != null) { const x = F.questions[+d.qper]; if (t.value) x.per = { qid: t.value, ex: [] }; else delete x.per; return draw(); }
      if (d.lg != null) { F.questions[+d.lg].logic = t.value; return draw(); }
      if (d.cs) { const [i, j] = ij(d.cs); const x = F.questions[i]; const cs = QX.conds(x); const s = F.questions.find(y => y.id === t.value); const so = s ? srcOpts(s) : null; cs[j] = { qid: t.value, op: s ? condOps(s)[0] : 'eq', val: so ? (so[0] || '') : '' }; QX.setConds(x, cs); return draw(); }
      if (d.co) { const [i, j] = ij(d.co); const x = F.questions[i]; const cs = QX.conds(x); cs[j].op = t.value; QX.setConds(x, cs); return draw(); }
      if (d.cv) return draw();
      if (d.qmup != null) { const fl = t.files[0]; if (!fl) return; const { sb, me } = dc(); const path = `${me.id}/forms/${Date.now()}_${safe(fl.name)}`;
        toast('Carico…'); const up = await sb.storage.from('media').upload(path, fl, { contentType: fl.type || 'application/octet-stream' });
        if (up.error) { toast('Non caricato: ' + up.error.message); return; } const x = F.questions[+d.qmup]; x.media = [...(x.media || []), 'media:' + path]; toast('Caricato'); return draw(); } });
    o.addEventListener('click', async e => { const t = e.target.closest('button'); if (!t || t.dataset.close != null || t.dataset.qxv) return; const d = t.dataset;
      if (d.add) { const x = Qx(d.add, ''); if (['choice', 'multi', 'alloc', 'rank'].includes(d.add)) x.opts = ['Opzione 1', 'Opzione 2', 'Opzione 3']; if (d.add === 'matrix') { x.opts = ['Riga 1', 'Riga 2']; x.cols = ['Mai', 'A volte', 'Spesso']; } if (d.add === 'imgchoice') { x.opts = ['Opzione 1', 'Opzione 2']; x.imgs = ['', '']; } if (d.add === 'rating') { x.min = 1; x.max = 10; x.disp = 'num'; }
        F.questions.push(x); draw(); const el = o.querySelector(`[data-qe="${F.questions.length - 1}"]`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => el.querySelector('textarea').focus(), 300); } return; }
      if (d.cadd != null) { const i = +d.cadd; const x = F.questions[i]; const prev = [...F.questions.slice(0, i)].reverse(); const src = prev.find(y => QX.answerable(y) && srcOpts(y)) || prev.find(QX.answerable); if (!src) return;
        const so = srcOpts(src); const cs = QX.conds(x); cs.push({ qid: src.id, op: so ? condOps(src)[0] : 'filled', val: so ? (so[0] || '') : '' }); QX.setConds(x, cs); return draw(); }
      if (d.crm) { const [i, j] = ij(d.crm); const x = F.questions[i]; const cs = QX.conds(x); cs.splice(j, 1); QX.setConds(x, cs); return draw(); }
      if (d.qex != null) { const x = F.questions[+d.qex]; const ex = x.per.ex = x.per.ex || []; const k = ex.indexOf(d.v); k < 0 ? ex.push(d.v) : ex.splice(k, 1); return draw(); }
      if (d.qmrm != null) { const x = F.questions[+d.qmrm]; x.media = (x.media || []).filter(u => u !== d.v); return draw(); }
      if (d.dup != null) { const i = +d.dup; const x = JSON.parse(JSON.stringify(F.questions[i])); x.id = uid(); F.questions.splice(i + 1, 0, x); return draw(); }
      if (d.del != null) { F.questions.splice(+d.del, 1); const n = cleanConds(F.questions); draw(); if (n) toast(`Condizione rimossa da ${n} ${n > 1 ? 'domande' : 'domanda'}: la domanda sorgente non esiste più`); return; }
      if (d.mv) { const [i, dd] = ij(d.mv); const x = F.questions.splice(i, 1)[0]; F.questions.splice(i + dd, 0, x); const n = cleanConds(F.questions); draw(); if (n) toast(`Condizione rimossa da ${n} ${n > 1 ? 'domande' : 'domanda'}: la sorgente deve stare prima`); return; }
      if (t.id === 'fPv') { const qs = JSON.parse(JSON.stringify(F.questions)); const dropped = cleanConds(qs); if (dropped) toast(`Anteprima: ${dropped} ${dropped > 1 ? 'condizioni incomplete rimosse' : 'condizione incompleta rimossa'} (sorgente o valore mancanti): controlla la sezione Visibilità`); return fillForm({ id: 0, title: F.title || 'Anteprima', intro: F.intro, questions: qs.filter(x => x.q.trim() || x.t === 'info'), answers: {}, status: 'preview' }); }
      if (t.id === 'fRm') { if (!confirm('Eliminare il questionario? Quelli già assegnati restano ai clienti.')) return; await dc().sb.from('forms').delete().eq('id', F.id); o.remove(); await loadA(); return drawA(); }
      if (t.id === 'fSv') { F.questions = F.questions.filter(x => x.q.trim() || (x.t === 'info' && (x.media || []).length)); const nc = cleanConds(F.questions); if (!F.title.trim() || !F.questions.length) { toast('Serve un titolo e almeno una domanda'); return; }
        const row = { title: F.title.trim(), kind: F.kind, intro: F.intro, questions: F.questions, updated_at: new Date().toISOString() };
        try { const { sb, me } = dc(); const prevF = F.id ? JSON.parse(JSON.stringify(F)) : null; let newF = null; if (F.id) await q(sb.from('forms').update(row).eq('id', F.id)); else newF = await q(sb.from('forms').insert({ ...row, pro_id: me.id }).select().single()); if (window.GHIST) GHIST.recordRow(sb, 'forms', F.id || (newF && newF.id), prevF, row, 'Questionario «' + (row.title || '') + '»'); o.remove(); A.tab = 'modelli'; await loadA(); drawA(); toast(nc ? `Questionario salvato (${nc} ${nc > 1 ? 'condizioni incomplete rimosse' : 'condizione incompleta rimossa'})` : 'Questionario salvato'); }
        catch (x) { toast('Non salvato: ' + (x.message || x)); } } });
  }
  function groupClients(gid) { const ids = new Set([gid, ...A.groups.filter(g => g.parent_id === gid).map(g => g.id)]); return A.members.filter(m => ids.has(m.group_id)).map(m => m.client_id); }
  function assignDlg(f, only) {
    const o = overlay(`<h2>Assegna «${esc(f.title)}»</h2><p class="note">Il cliente lo trova in Questionari e riceve un messaggio in chat.</p>
      ${A.groups.length ? `<h3>Gruppi</h3><div class="xopt">${A.groups.map(g => `<button type="button" data-g="${g.id}">${esc(g.name)}</button>`).join('')}</div>` : ''}
      <h3>Clienti</h3><div class="xopt" id="xCs">${A.clients.map(c => `<button type="button" data-c="${c.id}" class="${only === c.id ? 'on' : ''}">${esc(c.name || 'Senza nome')}</button>`).join('')}</div>
      <label>Da compilare entro (facoltativo)<input type="date" id="xDue"></label>
      <div class="xft"><button type="button" class="chip" data-close>Annulla</button><button type="button" class="btn" id="xGo">Assegna</button></div>`);
    o.addEventListener('click', async e => { const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.g) { t.classList.toggle('on'); const on = t.classList.contains('on'); groupClients(+t.dataset.g).forEach(id => { const b = o.querySelector(`[data-c="${id}"]`); if (b) b.classList.toggle('on', on); }); }
      if (t.dataset.c) t.classList.toggle('on');
      if (t.id === 'xGo') { const ids = [...o.querySelectorAll('[data-c].on')].map(b => b.dataset.c); if (!ids.length) { toast('Scegli almeno un cliente'); return; }
        t.disabled = true; const { sb, me } = dc(); const due = o.querySelector('#xDue').value || null;
        try { let formId = f.id; if (f._fromAssign) { const nf = await q(sb.from('forms').insert({ title: f.title, kind: f.kind, intro: f.intro || '', questions: f.questions || [], pro_id: me.id, updated_at: new Date().toISOString() }).select().single()); formId = nf.id; }
          const ins = await q(sb.from('form_assign').insert(ids.map(cid => ({ form_id: formId, pro_id: me.id, client_id: cid, title: f.title, kind: f.kind, intro: f.intro, questions: f.questions, due_date: due }))).select());
          await sb.from('messages').insert(ids.map(cid => ({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho inviato «${f.title}». Lo trovi nella sezione Questionari${due ? ', da compilare entro il ' + fmtD(due) : ''}.` })));
          if (window.GHIST && ins && ins.length) { const rows = JSON.parse(JSON.stringify(ins)), rids = rows.map(r => r.id);
            GHIST.record('Assegnazione questionario «' + f.title + '»',
              async () => { const r = await sb.from('form_assign').delete().in('id', rids); if (r.error) throw r.error; await loadA(); drawA(); },
              async () => { const r = await sb.from('form_assign').insert(rows); if (r.error) throw r.error; await loadA(); drawA(); }); }
          o.remove(); await loadA(); drawA(); toast(ids.length > 1 ? `Assegnato a ${ids.length} clienti` : 'Assegnato'); }
        catch (x) { t.disabled = false; toast('Non assegnato: ' + (x.message || x)); } } });
  }
  const ansTxt = (x, v, all) => QX.fmt(x, v, all);
  async function clientSheet(cid) {
    const c = A.clients.find(x => x.id === cid) || {}; const mine = A.asg.filter(a => a.client_id === cid);
    const o = overlay(`<div class="xph"><div class="pic" id="xCp">${esc(ini(c.name))}</div><div><h2>${esc(c.name || 'Cliente')}</h2>${c.glb_path ? '<span class="xtag ok">Avatar 3D creato</span>' : ''}</div></div>
      <h3>Dati personali</h3>${infoHtml(c.info)}
      ${window.FOODPROF && mine.some(a => a.status === 'done' && FOODPROF.isScreening(a)) ? `<div class="xft" style="justify-content:flex-start;margin:0 0 8px"><button type="button" class="btn" data-fpo="${cid}">Apri il profilo alimentare</button></div>` : ''}
      ${window.CIRCSCR && mine.some(a => a.status === 'done' && CIRCSCR.isScreening(a)) ? `<div class="xft" style="justify-content:flex-start;margin:0 0 8px"><button type="button" class="btn" data-cso="${cid}">Apri lo screening circadiano</button></div>` : ''}
      <h3>Anamnesi e questionari</h3><div class="xl">${mine.map(a => `<button type="button" class="xi" data-ans="${a.id}"><span class="grow"><b>${esc(a.title)}</b><small>${a.period_key && window.CHECKIN ? esc(CHECKIN.periodLabel(a)) + ' · ' : ''}Inviato ${fmtD(a.created_at)}${a.done_at ? ' · compilato ' + fmtD(a.done_at) : ''}</small></span>${stTag(a)}</button>`).join('') || '<p class="note">Nessun questionario assegnato.</p>'}</div>
      <div class="xft"><button type="button" class="chip" data-close>Chiudi</button>${A.forms.length ? `<select id="xPick" style="width:auto;max-width:220px">${A.forms.map(f => `<option value="${f.id}">${esc(f.title)}</option>`).join('')}</select><button type="button" class="btn" id="xAsg">Assegna</button>` : ''}</div>`);
    if (c.avatar_path) signed('files', c.avatar_path).then(u => { if (u) { const p = o.querySelector('#xCp'); p.style.backgroundImage = `url("${u}")`; p.textContent = ''; } });
    o.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.ans) { o.remove(); answers(A.asg.find(a => a.id === +t.dataset.ans)); }
      if (t.dataset.fpo && window.FOODPROF) { o.remove(); FOODPROF.openCoach(cid, c.name); }
      if (t.dataset.cso && window.CIRCSCR) { o.remove(); CIRCSCR.openCoach(cid, c.name); }
      if (t.id === 'xAsg') { o.remove(); assignDlg(A.forms.find(f => f.id === +o.querySelector('#xPick').value), cid); } });
  }
  async function answers(a) {
    const act = new Set(activeQs(a.questions, a.answers).map(x => x.id)); const AN = a.answers || {}; let n = 0;
    const ckSummary = (() => { if (!(a.period_key || a.kind === 'check')) return '';
      const prev = (A.asg || []).filter(x => x.id !== a.id && x.client_id === a.client_id && x.status === 'done' && (x.period_key || x.kind === 'check')).sort((x,y)=>String(y.done_at||y.created_at).localeCompare(String(x.done_at||x.created_at)))[0];
      const keys = [['ck_peso','Peso',' kg'],['ck_energia','Energia',''],['ck_sonno','Sonno',''],['ck_stress','Stress',''],['ck_aderenza','Aderenza alimentare',''],['ck_all_qualita','Qualità allenamenti',''],['ck_recupero','Recupero','']];
      const rows = keys.filter(([k]) => AN[k] != null && AN[k] !== '').map(([k,l,u]) => { const v=+AN[k], pv=prev && prev.answers ? +prev.answers[k] : NaN; return `<span>${l}: <b>${esc(AN[k])}${u}</b>${isFinite(pv) ? ` (${v-pv>=0?'+':''}${Math.round((v-pv)*10)/10} vs precedente)` : ''}</span>`; }).join(' · ');
      const flags=[]; if (AN.ck_dolore && AN.ck_dolore!=='Nessuno') flags.push('Dolore: '+AN.ck_dolore+(AN.ck_dolore_sede?' · '+AN.ck_dolore_sede:'')+(AN.ck_dolore_intensita!=null?' · '+AN.ck_dolore_intensita+'/10':'')); const rf=Array.isArray(AN.ck_dolore_redflag)?AN.ck_dolore_redflag.filter(x=>x!=='Nessuna di queste'):[]; if(rf.length)flags.push('Segnali dolore: '+rf.join(', ')); if(+AN.ck_stress>=8)flags.push('Stress alto'); if(+AN.ck_sonno<=4)flags.push('Sonno basso'); if(+AN.ck_energia<=4)flags.push('Energia bassa'); if(+AN.ck_aderenza<=4)flags.push('Aderenza alimentare bassa'); if(AN.ck_richiesta&&AN.ck_richiesta!=='Niente')flags.push('Richiesta: '+AN.ck_richiesta);
      return `<div class="note" style="border:1px solid var(--line);border-radius:12px;padding:10px;margin:10px 0"><b>Riepilogo check-in</b>${rows?'<br>'+rows:''}${flags.length?'<br><b>Da attenzionare:</b> '+esc(flags.join(' · ')):''}${prev?'':'<br>Nessun check-in precedente per il confronto.'}</div>`; })();
    const ac = A.clients.find(x => x.id === a.client_id) || {};
    const o = overlay(`<h2>${esc(a.title)}</h2><p class="note"><span class="xasg"><span class="ic" data-avp="${esc(ac.avatar_path || '')}">${esc(ini(ac.name))}</span><b>Assegnato a: ${esc(ac.name || clN(a.client_id))}</b></span> · ${a.period_key ? esc(periodStateOf(a).label) + ' · ' : ''}${a.status === 'done' ? 'compilato il ' + fmtD(a.done_at) : a.status === 'draft' ? 'iniziato, non ancora inviato' : 'non ancora compilato'}</p>${ckSummary}
      ${(a.questions || []).map(x => !QX.answerable(x) ? '' : `<div class="xq"><div class="qt">${++n}. ${QX.title(x)}</div>${QX.mediaHtml(QX.split(x.q).urls)}<div class="xans">${act.has(x.id) || !ansEmpty(AN[x.id]) ? ansTxt(x, AN[x.id], AN) : '<span class="note">Non applicabile: domanda condizionale non attivata dalle risposte precedenti</span>'}</div></div>`).join('')}
      <div class="xft">${a.status !== 'done' ? '<button type="button" class="chip" id="xRm" style="color:var(--tx-err,#c62828)">Ritira</button><span style="flex:1"></span>' : '<button type="button" class="chip" id="xUn" title="Torna tra i questionari da vedere, con il numero sulla voce">Segna da rivedere</button><span style="flex:1"></span>'}${a.status === 'done' && window.FOODPROF && FOODPROF.isScreening(a) ? '<button type="button" class="btn" id="xFp">Genera il profilo alimentare</button>' : ''}${a.status === 'done' && window.CIRCSCR && CIRCSCR.isScreening(a) ? '<button type="button" class="btn" id="xCs">Genera l\'esito dello screening circadiano</button>' : ''}<button type="button" class="${a.status === 'done' && ((window.FOODPROF && FOODPROF.isScreening(a)) || (window.CIRCSCR && CIRCSCR.isScreening(a))) ? 'btn ghost' : 'btn'}" data-close>Chiudi</button></div>`);
    const fpb = o.querySelector('#xFp'); if (fpb) fpb.onclick = () => { o.remove(); FOODPROF.openCoach(a.client_id, ac.name || clN(a.client_id)); };
    const csb = o.querySelector('#xCs'); if (csb) csb.onclick = () => { o.remove(); CIRCSCR.openCoach(a.client_id, ac.name || clN(a.client_id)); };
    QX.hydrate(o);
    o.querySelectorAll('[data-avp]').forEach(async x => { if (!x.dataset.avp) return; const u = await signed('files', x.dataset.avp); if (u) { x.style.backgroundImage = `url("${u}")`; x.textContent = ''; } });
    const un = o.querySelector('#xUn'); if (un) un.onclick = async () => { o.remove(); const was = a.seen_at; a.seen_at = null; badgeA(); drawA(); toast('Segnato da rivedere'); const r = await dc().sb.from('form_assign').update({ seen_at: null }).eq('id', a.id); if (r.error) { a.seen_at = was; badgeA(); drawA(); toast('Non salvato: ' + r.error.message); } };
    const rm = o.querySelector('#xRm'); if (rm) rm.onclick = async () => { const sb = dc().sb; let snap = null;
      try { const s = await sb.from('form_assign').select('*').eq('id', a.id).single(); snap = s.data || null; } catch (e) {}
      await sb.from('form_assign').delete().eq('id', a.id);
      if (window.GHIST && snap) GHIST.record('Ritiro questionario «' + (a.title || '') + '»',
        async () => { const r = await sb.from('form_assign').insert(snap); if (r.error) throw r.error; await loadA(); drawA(); },
        async () => { const r = await sb.from('form_assign').delete().eq('id', a.id); if (r.error) throw r.error; await loadA(); drawA(); });
      o.remove(); await loadA(); drawA(); };
    if (a.status === 'done' && !a.seen_at) { a.seen_at = new Date().toISOString(); await dc().sb.from('form_assign').update({ seen_at: a.seen_at }).eq('id', a.id); badgeA(); drawA(); }
  }
  /* compilazione: anche anteprima del professionista (status 'preview', niente salvataggi) */
  /* r145 (Mirko, 17/12: screening inviato ma in Questionari ancora «da fare»): il questionario aperto da Oggi, da una notifica
     o dal Profilo è una copia; inviato o salvato, si aggiorna anche la voce dell'elenco Questionari */
  const syncA = a => { const x = (A.asg || []).find(y => y.id === a.id); if (x && x !== a) Object.assign(x, { status: a.status, answers: a.answers, done_at: a.done_at }); };
  /* r209: apre un questionario preciso (notifica «questionario completato», campanella, push, Dashboard).
     Prima ogni notifica portava solo alla lista dei questionari (o a una pagina vuota). Il pro vede le risposte, il cliente il modulo. */
  async function openAsg(id) { id = +id; if (!id) return false; let a = A.asg.find(x => x.id === id);
    if (!a) { try { await Promise.race([loadA(), new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), 8000))]); } catch (e) {} a = A.asg.find(x => x.id === id); }
    if (!a) { try { const r = await dc().sb.from('form_assign').select('*').eq('id', id).maybeSingle(); a = r && r.data; } catch (e) {} }
    if (!a) return false; document.querySelectorAll('.xo').forEach(x => x.remove());
    if (isPro() && a.status !== 'preview') answers(a); else fillForm(a); return true; }
  function pendingAsg() { let id = ''; try { id = sessionStorage.getItem('xfOpen') || ''; sessionStorage.removeItem('xfOpen'); } catch (e) {}
    try { const u = new URL(location.href); const q = u.searchParams.get('xf'); if (q) { id = q; u.searchParams.delete('xf'); history.replaceState(history.state, '', u.toString()); } } catch (e) {}
    if (id && dc().me) openAsg(id); }
  window.XFORMS = { fill: a => fillForm(a), open: openAsg, reload: async () => { await loadA(); drawA(); } };
  function fillForm(a0) {
    const a = a0 && a0.period_key && window.CHECKIN && CHECKIN.upgrade ? CHECKIN.upgrade(a0) : a0;
    const pv = a.status === 'preview'; const ps = a.period_key ? periodStateOf(a) : null; const ro = a.status === 'done' || !!(ps && ps.closed && !pv); const ans = JSON.parse(JSON.stringify(a.answers || {}));
    const o = overlay(`<h2 style="font-size:26px;line-height:1.2;color:var(--ink);margin:0 0 8px">${pv ? 'Anteprima · ' : ''}${esc(a.title)}</h2>${a.period_key && window.CHECKIN ? `<p style="color:var(--ink);font-size:16px;line-height:1.45;font-weight:800;opacity:1;margin:0 0 8px">${esc(periodTxt(a))} · ${esc(CHECKIN.countsLabel(a.questions || []))}</p>` : ''}${ps && ps.closed && !pv ? '<p role="status" style="border:1.5px solid var(--line);border-radius:12px;padding:12px;background:var(--ice);color:var(--ink);font-size:16px;font-weight:800;line-height:1.45">Periodo chiuso: puoi consultare le risposte, ma non modificarle o inviarle.</p>' : ''}${pv ? '<p class="note" style="color:var(--blu)">Così lo vede il cliente. Prova pure a rispondere: niente viene salvato.</p>' : ''}${a.intro ? `<p style="color:var(--ink);font-size:16px;line-height:1.55;font-weight:600;opacity:1;margin:0 0 14px">${esc(a.intro)}</p>` : ''}<div id="xFF"></div>
      <div class="xft"><button type="button" class="chip" data-close>Chiudi</button>${ro || pv ? '' : '<span class="note" id="xAuto" aria-live="polite"></span><button type="button" class="chip" id="xDr">Salva e continua dopo</button><button type="button" class="btn" id="xSend">Invia al coach</button>'}</div>`);
    const QS = a.questions || []; const byId = QX.byIdOf(QS);
    const shown = ro ? QS.filter(x => activeQs(QS, ans).includes(x) || !ansEmpty(ans[x.id])) : QS;
    o.querySelector('#xFF').innerHTML = (ro ? '' : '<div class="xprog"><p class="note" id="xProg" style="margin:0 0 4px;color:var(--ink);font-weight:800;opacity:1"></p><div style="height:6px;border-radius:99px;background:var(--ice);overflow:hidden"><div id="xBar" style="height:100%;background:linear-gradient(90deg,var(--cry),var(--blu));width:0%;transition:width .3s"></div></div></div>') +
      shown.map(x => `<div class="xq" data-qid="${esc(x.id)}"><div class="qt">${QX.answerable(x) ? '<span class="qn"></span>. ' : ''}${QX.title(x)}${x.req && !ro && QX.answerable(x) ? ' <span class="req">*</span>' : ''}${x.per ? ' <span class="qx-tag">una risposta per ogni voce</span>' : ''}</div><div class="qx-b">${QX.body(x, ans, byId, ro)}</div></div>${pv && QX.conds(x).length ? `<div class="xph2" data-ph="${esc(x.id)}" hidden></div>` : ''}`).join('');
    QX.hydrate(o);
    let B = null;
    const refresh = () => { const act = activeQs(QS, ans); const ids = new Set(act.map(x => x.id)); let n = 0;
      if (B) B.refreshPer();
      o.querySelectorAll('[data-qid]').forEach(el => { const on = ro || ids.has(el.dataset.qid); el.style.display = on ? '' : 'none'; const qn = el.querySelector('.qn'); if (on && qn) qn.textContent = ++n; });
      /* solo anteprima: le domande condizionali nascoste mostrano perché, con l'esito di ogni condizione */
      if (pv && QX.condState) o.querySelectorAll('[data-ph]').forEach(el => { const x = byId[el.dataset.ph]; const on = ids.has(el.dataset.ph); el.hidden = on; if (!on && x) { const st = QX.condState(x, ans, byId); el.innerHTML = `👁 <b>Domanda condizionale nascosta</b> (il cliente non la vede finché le condizioni non valgono): ${esc(QX.title(x))}<br>${st.list.map(z => `<span class="${z.ok ? 'ok' : 'ko'}">${z.ok ? '✓' : '✗'}</span> ${esc(z.txt)}`).join('<br>')}${QX.conds(x).length > 1 ? `<br><small>${x.logic === 'any' ? 'Basta una condizione vera.' : 'Devono valere tutte.'}</small>` : ''}`; } });
      const pr = QX.progress ? QX.progress(QS, ans) : { done: 0, tot: 0, pct: 0 };
      const hiddenCond = QS.filter(x => QX.conds(x).length && !ids.has(x.id)).length;
      const p = o.querySelector('#xProg'), b = o.querySelector('#xBar');
      if (p) p.textContent = `Hai risposto a ${pr.done} di ${pr.tot} domande visibili · ${pr.pct}% · ${QS.length} voci totali${hiddenCond ? ` · ${hiddenCond} condizionali compaiono solo se servono` : ''}`;
      if (b) b.style.width = pr.pct + '%'; };
    if (!ro) {
      const upload = async f => { const { sb, me, prof } = dc(); if (pv) return { path: '', name: f.name, type: f.type };
        const path = `${me.id}/${prof.pro_id || a.pro_id}/forms/${a.id}/${Date.now()}_${safe(f.name)}`;
        const up = await sb.storage.from('files').upload(path, f, { contentType: f.type || 'application/octet-stream' }); if (up.error) throw up.error; return { path, name: f.name, type: f.type || '' }; };
      let autoT = null;
      const autoSave = () => { if (pv || ro || !a.id) return; clearTimeout(autoT); autoT = setTimeout(async () => { const el=o.querySelector('#xAuto'); try { await save('draft'); a.answers=payload(); a.status='draft'; syncA(a); if(el)el.textContent='Bozza salvata automaticamente'; } catch(e) { if(el)el.textContent='Bozza non salvata: '+(e.message||e); } }, 900); };
      B = QX.bind(o.querySelector('#xFF'), ans, { qs: QS, onChange: () => { refresh(); autoSave(); }, upload, toast });
    }
    refresh();
    const payload = () => QX.payload(QS, ans); // le risposte delle domande disattivate non vengono salvate
    const save = async status => { const { sb } = dc(); return q(sb.from('form_assign').update({ answers: payload(), status, questions: QS, intro: a.intro || '', title: a.title }).eq('id', a.id)); };
    o.addEventListener('click', async e => { const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'xDr') { try { await save('draft'); a.answers = payload(); a.status = 'draft'; o.remove(); drawA(); toast('Salvato: puoi finire quando vuoi'); } catch (x) { toast('Non salvato: ' + (x.message || x)); } }
      if (t.id === 'xSend') { const miss = activeQs(QS, ans).filter(x => x.req && !QX.answered(x, ans[x.id], ans, byId));
        if (miss.length) { const el = o.querySelector(`[data-qid="${CSS.escape(miss[0].id)}"]`); el && el.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (el) { el.style.borderColor = '#c62828'; setTimeout(() => el.style.borderColor = '', 2500); } toast(miss[0].t === 'alloc' ? 'Distribuisci esattamente il 100%' : miss[0].t === 'contact' ? 'Inserisci almeno un campo in un contatto' : miss[0].per ? 'Rispondi per ogni voce che hai scelto' : 'Rispondi alle domande con *'); return; }
        const bad = QX.validate ? QX.validate(QS, ans) : [];
        if (bad.length) { const el = o.querySelector(`[data-qid="${CSS.escape(bad[0].id)}"]`); el && el.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (el) { el.style.borderColor = '#c62828'; setTimeout(() => el.style.borderColor = '', 2500); } toast(bad[0].msg); return; }
        t.disabled = true; try { await save('done'); a.answers = payload(); a.status = 'done'; a.done_at = new Date().toISOString(); syncA(a); o.remove(); badgeA(); drawA(); try { dispatchEvent(new CustomEvent('dc-forms', { detail: { id: a.id } })); } catch (e) {} if (window.FOODPROF && FOODPROF.isScreening(a)) FOODPROF.afterSubmit(a); else if (window.CIRCSCR && CIRCSCR.isScreening(a)) CIRCSCR.afterSubmit(a); else toast('Inviato al coach'); } catch (x) { t.disabled = false; toast('Non inviato: ' + (x.message || x)); } } });
  }

  /* ===================== BACHECA ===================== */
  let P = { posts: [], groups: [] };
  const seenKey = () => 'boardSeen:' + ((dc().me || {}).id || '');
  async function loadB() {
    const { sb, me, prof } = dc(); const owner = isPro() ? me.id : prof.pro_id;
    if (!owner) { P.posts = []; return; }
    const r = await sb.from('posts').select('*').eq('pro_id', owner).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(100);
    P.err = r.error ? r.error.message : ''; P.posts = r.data || [];
    if (isPro()) { const g = await sb.from('client_groups').select('id,name,parent_id').eq('pro_id', me.id); P.groups = g.data || []; }
    else if (!P.coach) { try { const c = await sb.from('profiles').select('name').eq('id', owner).maybeSingle(); P.coach = c.data || {}; } catch (e) {} }
    badgeB();
  }
  const badgeB = () => { if (isPro()) return badge('bacheca', 0); const s = localStorage.getItem(seenKey()) || ''; badge('bacheca', P.posts.filter(p => p.created_at > s).length); };
  const fileView = f => /^image\//.test(f.type || '') ? `<img data-pm="${esc(f.path)}" alt="${esc(f.name)}">` : /^video\//.test(f.type || '') ? `<video controls playsinline preload="metadata" data-pm="${esc(f.path)}"></video>` : `<button type="button" class="xfile" data-po="${esc(f.path)}">📎 ${esc(f.name)}</button>`;
  function hyd(el) {
    el.querySelectorAll('[data-pm]').forEach(async x => { const u = await signed('media', x.dataset.pm); if (u) x.src = u; if (x.tagName === 'IMG') x.onclick = () => window.open(u, '_blank'); });
    el.querySelectorAll('[data-po]').forEach(x => x.onclick = async () => { const u = await signed('media', x.dataset.po); if (u) window.open(u, '_blank'); });
  }
  function drawB() {
    const v = $('xBoard'); if (!v) return; const { me, prof } = dc();
    // segnaposto ({nome}…) nella bacheca: il cliente li vede con i suoi dati, il coach li vede come scritti
    const postTxt = t => (!isPro() && window.MVARS) ? MVARS.fill(t, prof, (P.coach || {})) : String(t || '');
    if (!me) { v.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per vedere la bacheca.</p>'; return; }
    if (!isPro() && !prof.pro_id) { v.innerHTML = '<p class="sub">Collegati al tuo coach per vedere i suoi aggiornamenti.</p>'; return; }
    const seen = localStorage.getItem(seenKey()) || '';
    const gName = ids => !ids || !ids.length ? 'Tutti i clienti' : ids.map(id => (P.groups.find(g => g.id === id) || {}).name || 'gruppo').join(', ');
    v.innerHTML = `${P.err ? `<p class="note" style="color:var(--tx-err,#c62828)">Bacheca non ancora attiva: manca l'aggiornamento del database (file supabase-step6.sql). ${esc(P.err)}</p>` : ''}
      ${isPro() ? `<div class="xpost"><h3>Nuovo aggiornamento</h3><input id="bT" placeholder="Titolo, es. Briefing di dicembre" style="margin-top:8px"><textarea id="bB" rows="5" placeholder="Scrivi il messaggio per i tuoi clienti" style="margin-top:8px"></textarea>
        <div class="xopt"><label class="chip" style="cursor:pointer;margin:0">📎 Allegati<input type="file" id="bF" multiple hidden></label><span class="note" id="bFn"></span></div>
        <label style="font-size:13px;font-weight:700;margin:10px 0 4px;display:block">Chi lo vede</label><div class="xopt" id="bG"><button type="button" data-all class="on">Tutti i clienti</button>${P.groups.map(g => `<button type="button" data-bg="${g.id}">${esc(g.name)}</button>`).join('')}</div>
        <div class="xopt" style="justify-content:space-between;align-items:center"><label style="display:flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" id="bP" style="width:auto"> In evidenza</label><button type="button" class="btn" id="bGo">Pubblica</button></div></div>` : ''}
      ${P.posts.map(p => `<article class="xpost ${!isPro() && p.created_at > seen ? 'unread' : ''}" data-nlid="board-${p.id}"><h3>${p.pinned ? '📌 ' : ''}${esc(p.title)}</h3><div class="meta">${fmtD(p.created_at)}${isPro() ? ' · Visibile a: ' + esc(gName(p.groups)) : ''}${!isPro() && p.created_at > seen ? ' · <b style="color:var(--blu)">nuovo</b>' : ''}</div><div class="bd">${esc(postTxt(p.body))}</div>
        ${(p.files || []).length ? `<div class="xmed">${p.files.map(fileView).join('')}</div>` : ''}
        ${!isPro() && p.created_at <= seen ? `<div class="xopt"><button type="button" data-unrb="${esc(p.created_at)}">Segna come non letto</button></div>` : ''}${isPro() ? `<div class="xopt"><button type="button" data-pin="${p.id}">${p.pinned ? 'Togli evidenza' : 'Metti in evidenza'}</button><button type="button" data-rm="${p.id}" style="color:var(--tx-err,#c62828)">Elimina</button></div>` : ''}</article>`).join('') || (isPro() ? '' : '<p class="note">Il tuo coach non ha ancora pubblicato aggiornamenti.</p>')}`;
    hyd(v);
    let files = [];
    if (isPro()) {
      $('bF').onchange = e => { files = [...e.target.files]; $('bFn').textContent = files.map(f => f.name).join(', '); };
      $('bG').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.all != null) { $('bG').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); } else { b.classList.toggle('on'); $('bG').querySelector('[data-all]').classList.toggle('on', !$('bG').querySelector('[data-bg].on')); } };
      $('bGo').onclick = async () => {
        const title = $('bT').value.trim(), body = $('bB').value.trim(); if (!title) { toast('Serve un titolo'); return; }
        const b = $('bGo'); b.disabled = true; b.textContent = 'Pubblico…'; const { sb, me } = dc();
        try {
          const up = [];
          for (const f of files) { if (f.size > 50 * 1024 * 1024) throw new Error(f.name + ' supera 50 MB'); const p = `${me.id}/bacheca/${Date.now()}-${safe(f.name)}`; const r = await sb.storage.from('media').upload(p, f, { contentType: f.type || 'application/octet-stream' }); if (r.error) throw r.error; up.push({ path: p, name: f.name, type: f.type }); }
          const groups = [...$('bG').querySelectorAll('[data-bg].on')].map(x => +x.dataset.bg);
          await q(sb.from('posts').insert({ pro_id: me.id, title, body, files: up, groups: groups.length ? groups : null, pinned: $('bP').checked }));
          await loadB(); drawB(); toast('Pubblicato in bacheca');
        } catch (x) { b.disabled = false; b.textContent = 'Pubblica'; toast('Non pubblicato: ' + (x.message || x)); }
      };
      v.querySelectorAll('[data-pin]').forEach(b => b.onclick = async () => { const p = P.posts.find(x => x.id === +b.dataset.pin); await dc().sb.from('posts').update({ pinned: !p.pinned }).eq('id', p.id); await loadB(); drawB(); });
      v.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (!confirm('Eliminare questo aggiornamento?')) return; await dc().sb.from('posts').delete().eq('id', +b.dataset.rm); await loadB(); drawB(); });
    }
  }
  /* avviso grande al cliente per i post nuovi della bacheca (una volta per post, finché non lo apre) */
  const popKey = () => 'boardPop:' + ((dc().me || {}).id || '');
  function bigNews() {
    if (isPro() || location.hash === '#bacheca' || document.getElementById('xNews')) return;
    const seen = localStorage.getItem(seenKey()) || '', pop = localStorage.getItem(popKey()) || '';
    const L = P.posts.filter(p => p.created_at > seen && p.created_at > pop).sort((a, b) => a.created_at < b.created_at ? 1 : -1); if (!L.length) return;
    const p = L[0], body = String(p.body || '').slice(0, 280);
    const o = overlay(`<div style="text-align:center"><div style="font-size:46px;line-height:1">📣</div><p style="margin:8px 0 0;color:var(--blu);font-weight:800;letter-spacing:.04em;text-transform:uppercase;font-size:13px">Novità dal tuo coach</p>
      <h2 style="font-size:24px;margin:6px 0 10px">${esc(p.title)}</h2>${body ? `<p style="white-space:pre-wrap;text-align:left;margin:0 0 6px">${esc(body)}${String(p.body).length > 280 ? '…' : ''}</p>` : ''}
      ${(p.files || []).length ? `<p class="note">📎 ${p.files.length} ${p.files.length > 1 ? 'allegati' : 'allegato'}</p>` : ''}${L.length > 1 ? `<p class="note">Ci sono altri ${L.length - 1} aggiornamenti nuovi.</p>` : ''}
      <div class="xft" style="justify-content:center"><button type="button" class="chip" data-close>Dopo</button><button type="button" class="btn" id="xNewsGo">Leggi in bacheca</button></div></div>`, 'xnews');
    o.id = 'xNews';
    const done = () => localStorage.setItem(popKey(), L[0].created_at);
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) done(); });
    o.querySelector('#xNewsGo').onclick = () => { done(); o.remove(); location.hash = '#bacheca'; };
  }
  let keepB = false; // "segna come non letto": resta finché non riapri la bacheca
  addEventListener('hashchange', () => { if (location.hash === '#bacheca') keepB = false; });
  function markSeen() { if (!isPro() && P.posts[0] && !keepB) { const m = P.posts.reduce((a, p) => p.created_at > a ? p.created_at : a, ''); setTimeout(() => { if (keepB || location.hash !== '#bacheca') return; localStorage.setItem(seenKey(), m); badgeB(); drawB(); }, 4000); } }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-unrb]'); if (!b) return;
    // il segno "visto" torna a un attimo prima di questo aggiornamento: lui e i successivi sono di nuovo da leggere
    const t = new Date(Date.parse(b.dataset.unrb) - 1).toISOString(); keepB = true;
    try { localStorage.setItem(seenKey(), t); } catch (x) {} badgeB(); drawB(); toast('Segnato come non letto');
  });

  /* ===================== AVVIO ===================== */
  let chan = null, cur = null;
  function route() {
    const k = location.hash.slice(1);
    if (k === 'anamnesi' && dc().me) { if (A.asg.length) { drawA(); pendingAsg(); } Promise.race([loadA(), new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), 12000))]).then(() => { drawA(); pendingAsg(); }).catch(() => setTimeout(route, 4000)); } else if (k === 'anamnesi') drawA();
    if (k === 'bacheca' && dc().me) loadB().then(() => { drawB(); markSeen(); }); else if (k === 'bacheca') drawB();
  }
  addEventListener('hashchange', route);
  async function start() {
    const { sb, me, prof } = dc(); if (!me || !prof) { drawA(); drawB(); return; }
    if (cur === me.id) return; cur = me.id;
    paintAv(); addProfileBtn(); syncGLB();
    await Promise.allSettled([Promise.race([loadA(), new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), 12000))]), loadB()]); route(); bigNews();
    if (chan) sb.removeChannel(chan);
    chan = sb.channel('x-' + me.id);
    if (isPro()) chan.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'form_assign', filter: `pro_id=eq.${me.id}` }, ({ new: n }) => { const i = A.asg.findIndex(a => a.id === n.id); if (i >= 0) { const was = A.asg[i].status; A.asg[i] = n; if (n.status === 'done' && was !== 'done') toast(`${clN(n.client_id)} ha compilato «${n.title}»`); } badgeA(); if (location.hash === '#anamnesi') drawA(); });
    else {
      chan.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'form_assign', filter: `client_id=eq.${me.id}` }, ({ new: n }) => { A.asg.unshift(n); badgeA(); toast(`Nuovo questionario dal coach: «${n.title}»`); if (location.hash === '#anamnesi') drawA(); });
      if (prof.pro_id) chan.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts', filter: `pro_id=eq.${prof.pro_id}` }, async () => { await loadB(); if (location.hash === '#bacheca') { drawB(); markSeen(); } else bigNews(); if (window.HOMEDRAW) HOMEDRAW(); });
    }
    chan.subscribe();
  }
  addEventListener('dc-auth', () => { cur = null; start(); });
  if (window.DC) start(); else { drawA(); drawB(); }
})();
