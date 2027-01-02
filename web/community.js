/* Community dei clienti di un coach, a spazi come le community di WhatsApp.
   Spazi e sottospazi creati dal coach (tabella com_spaces, step 19): chi li vede (tutti, gruppi, clienti scelti), visibili o nascosti,
   scrivono tutti o solo il coach, commenti sì/no, bloccati (leggono ma non scrivono), blocco totale di un cliente (coach_clients.com_ban).
   Lo spazio "Generale" tiene i post di prima (space_id vuoto) con la scelta del gruppo come prima.
   Partecipazione a scelta (profiles.prefs.community). Post con foto/video (bucket 'community'), commenti, reazioni, post fissati.
   Step 34 (supabase/community_access.sql): ogni spazio principale è una community a sé (barra in alto); spazi o community riservati
   visibili in anteprima bloccata, sbloccabili pagando (link del coach + conferma) o chiedendo l'accesso (com_access), o con un pacchetto attivo.
   Step 44 (supabase/community_proposte.sql): il cliente propone un nuovo spazio (com_space_requests: nome, descrizione, scopo, dove);
   il coach approva così com'è, approva con modifiche o rifiuta (rpc space_req_decide); notifica push a entrambi (funzione push).
   Step 68 (supabase/community_media.sql): post con più foto/video/vocali (com_posts.media) e commenti con foto, video e vocali
   (com_comments.media) in ogni community e spazio; i permessi restano quelli dello spazio (can_write / can_comment). */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._c); t._c = setTimeout(() => t.hidden = true, 3500); } };
  const fmt = d => new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const safe = n => String(n || 'file').normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80);
  const box = $('cmBox'); if (!box) return;
  const EMO = ['👍', '❤️', '🔥', '💪', '👏'];
  const FREE = [['Community libera', '🌍', 'Lo spazio di tutti: presentati, racconta, chiedi.'], ['Ricette', '🥗', 'Le vostre ricette e idee per i pasti.'], ['Progressi', '📈', 'Foto e traguardi: festeggiamoli insieme.'], ['Allenamenti', '🏋️', 'Video, esecuzioni e consigli tra voi.'], ['Domande', '❓', 'Chiedi qualsiasi cosa al coach e agli altri.']];

  const st = document.createElement('style');
  st.textContent = `#cmBox{max-width:1100px}
#cmBox .cmW{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}
#cmBox .cmS{border:1px solid var(--line);border-radius:18px;background:var(--bg);padding:8px;position:sticky;top:12px;display:grid;gap:2px;align-content:start}
#cmBox .cmS .hd{display:flex;gap:6px;align-items:center;justify-content:space-between;padding:4px 6px 8px;font-weight:800}
#cmBox .cmS a{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:12px;color:inherit;text-decoration:none;cursor:pointer;min-height:44px;box-sizing:border-box}
#cmBox .cmS a.cmSub{padding-left:28px}#cmBox .cmS a:hover{background:var(--ice)}#cmBox .cmS a.on{background:var(--blu);color:var(--tx-onacc,#fff)}#cmBox .cmS a.on small{color:var(--tx-onacc,#fff)}
#cmBox .cmS a .ic{width:32px;height:32px;border-radius:10px;background:var(--ice);display:grid;place-items:center;font-size:17px;flex:none}#cmBox .cmS a.cmSub .ic{width:26px;height:26px;font-size:14px}
#cmBox .cmS a .tx{flex:1;min-width:0;display:grid}#cmBox .cmS a .tx b{font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cmBox .cmS a small{color:var(--mut);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cmBox .cmS a .nb{background:#22a06b;color:var(--tx-onacc,#fff);border-radius:999px;font-size:11px;font-weight:800;padding:1px 7px}
#cmBox .cmS .tools{display:flex;gap:6px;flex-wrap:wrap;padding:8px 6px 4px;border-top:1px solid var(--line);margin-top:6px}
#cmBox .cmSH{display:flex;gap:10px;align-items:center;margin-bottom:10px}#cmBox .cmSH .ic{font-size:26px}#cmBox .cmSH h2{margin:0;font-size:20px}#cmBox .cmSH p{margin:2px 0 0;color:var(--mut);font-size:13px}
/* r358ct (Mirko 29/12): nome e descrizione non si stringono mai tra i tasti. Quando la colonna è stretta (telefono, barra di lato, finestre)
   i tasti stanno sopra e nome e descrizione sotto, a tutta larghezza; conta lo spazio vero, non la misura dello schermo */
#cmBox .cmHw{container-type:inline-size}#cmBox .cmSH .cmTi{flex:1;min-width:0}#cmBox .cmSH :is(h2,p){overflow-wrap:break-word;word-break:normal}#cmBox .cmSH>button{flex:none;white-space:nowrap}
@container (max-width:620px){#cmBox .cmSH{flex-wrap:wrap;gap:5px 10px}#cmBox .cmSH::before{content:"";order:1;flex:0 0 100%;height:0}#cmBox .cmSH>.ic{order:2}#cmBox .cmSH .cmTi{order:3}}
#cmBox .cmBack{display:none}
#cmBox .cmInfo{background:var(--ice);border-radius:12px;padding:8px 12px;font-size:13px;margin-bottom:12px}
#cmBox .cmCo{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 12px;scrollbar-width:thin}
#cmBox .cmCo button{flex:none;display:flex;gap:7px;align-items:center;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;padding:7px 14px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;min-height:40px}
#cmBox .cmCo button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}#cmBox .cmCo button .nb{background:#22a06b;color:var(--tx-onacc,#fff);border-radius:999px;font-size:11px;padding:1px 7px}
#cmBox .cmCo button.add{border-style:dashed;color:var(--blu)}
#cmBox .cmS a.lk .tx b{opacity:.8}#cmBox .cmS a.cmSub2{padding-left:46px}
#cmBox .cmLock{border:1px solid var(--line);border-radius:18px;padding:22px 20px;background:var(--bg);display:grid;gap:10px;justify-items:start}
#cmBox .cmLock .big{width:54px;height:54px;border-radius:16px;background:var(--ice);display:grid;place-items:center;font-size:26px}
#cmBox .cmLock h3{margin:0;font-size:18px}#cmBox .cmLock p{margin:0;line-height:1.45}#cmBox .cmLock .pr{font-size:24px;font-weight:800}
#cmBox .cmLock .acts{display:flex;gap:8px;flex-wrap:wrap}#cmBox .cmLock a.btn{text-decoration:none}#cmBox .cmPm{display:flex;gap:10px;align-items:flex-start;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}#cmBox .cmPm:has(input:checked){border-color:var(--blu);background:var(--ice)}#cmBox .cmPm input{width:20px;height:20px;accent-color:var(--blu);margin-top:1px;flex:none}#cmBox .cmPm small{color:var(--mut);line-height:1.5}#cmBox .cmLock textarea{min-height:70px}
.cmE .rq{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:8px 10px}.cmE .rq .who{flex:1;min-width:160px}.cmE .rq small{display:block;color:var(--mut)}
#cmBox .cmC{border:1px solid var(--line);border-radius:18px;padding:14px 16px;background:var(--bg);margin-bottom:12px}
#cmBox .cmC.new{border-left:4px solid var(--blu)}#cmBox .cmC.pin{border-color:var(--blu)}
#cmBox .cmH{display:flex;gap:10px;align-items:center;margin-bottom:8px}#cmBox .cmH .av{width:38px;height:38px;border-radius:50%;background:var(--ice);display:grid;place-items:center;font-weight:800;color:var(--blu2);flex:none}
#cmBox .cmH small{display:block;color:var(--mut);font-size:12px}
#cmBox .cmB{white-space:pre-wrap;line-height:1.45}
#cmBox .cmM img,#cmBox .cmM video{max-width:100%;border-radius:14px;margin-top:8px;display:block;max-height:460px}
#cmBox .cmM audio{width:100%;max-width:420px;margin-top:8px;display:block}#cmBox .cmM img{cursor:zoom-in}
#cmBox .cmM.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}#cmBox .cmM.grid img,#cmBox .cmM.grid video{margin-top:0;width:100%;height:190px;object-fit:cover}#cmBox .cmM.grid{margin-top:8px}#cmBox .cmM.grid audio{grid-column:1/-1}
#cmBox .cmM.sm img,#cmBox .cmM.sm video{max-height:240px;max-width:min(100%,320px)}#cmBox .cmM.sm.grid img,#cmBox .cmM.sm.grid video{height:120px}#cmBox .cmM.sm.grid{grid-template-columns:repeat(auto-fill,minmax(110px,1fr));max-width:400px}
#cmBox .cmAs{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}#cmBox .cmAs:empty{display:none}#cmBox .cmA{display:inline-flex;gap:4px;align-items:center;background:var(--ice);border-radius:999px;padding:3px 4px 3px 10px;font-size:13px;max-width:100%}#cmBox .cmA span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px}#cmBox .cmA button{border:0;background:none;cursor:pointer;color:var(--mut);font-size:16px;min-width:28px;min-height:28px}
#cmBox .cmMb{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;cursor:pointer;font-weight:700;min-height:38px;min-width:40px;padding:4px 10px;display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:14px;flex:none}#cmBox .cmMb.rec{background:#c62828;border-color:#c62828;color:#fff}
#cmBox .cmK .k .cmM{margin-left:0}#cmBox .cmK form.cmCw{display:block;margin-top:6px}#cmBox .cmK .cmCw .row{display:flex;gap:6px;align-items:center}#cmBox .cmK .cmCw .row input[type=text],#cmBox .cmK .cmCw .row input:not([type]){flex:1;min-width:0}
@media(max-width:520px){#cmBox .cmK .cmCw .row{flex-wrap:wrap}#cmBox .cmK .cmCw .row input:not([type]){flex-basis:100%}#cmBox .cmMb .lb{display:none}}
#cmBox .cmR{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#cmBox .cmR button,#cmBox .cmT button:not(.btn){border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 10px;cursor:pointer;font-weight:700;min-height:34px}
#cmBox .cmR button.on{border-color:var(--blu);background:var(--ice)}
#cmBox .cmK{margin-top:10px;border-top:1px solid var(--line);padding-top:8px}
#cmBox .cmK .k{font-size:14px;padding:6px 0}#cmBox .cmK .k b{margin-right:6px}#cmBox .cmK .k small{color:var(--mut);margin-left:6px}
#cmBox .cmK form{display:flex;gap:6px;margin-top:6px}#cmBox .cmK input{flex:1}
#cmBox .cmT{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}#cmBox .cmT button:not(.btn).on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
#cmBox textarea{width:100%;box-sizing:border-box}
#cmBox .cmX{border:0;background:none;cursor:pointer;color:var(--mut);font-size:17px;min-width:34px;min-height:34px}
.cmE .bx{max-height:88vh;overflow:auto}.cmE label{font-size:13px;color:var(--mut);display:grid;gap:4px}
.cmE :is(input:not([type=checkbox]):not([type=radio]),select,textarea){border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;background:var(--bg);color:inherit;font:inherit;font-size:16px;box-sizing:border-box;width:100%}
.cmE .row{display:grid;grid-template-columns:80px 1fr;gap:8px}.cmE fieldset{border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;display:grid;gap:6px;margin:0}
.cmE legend{font-size:13px;font-weight:700;padding:0 4px}.cmE label.ck{display:flex;gap:8px;align-items:center;color:var(--ink);font-size:14.5px}
.cmE .ck input{width:20px;height:20px;accent-color:var(--blu);flex:none}.cmE .lst{display:grid;gap:4px;max-height:170px;overflow:auto;padding-left:4px}
@media(max-width:899px){#cmBox .cmW{grid-template-columns:1fr}#cmBox .cmW.feed .cmS{display:none}#cmBox .cmW.list .cmF{display:none}#cmBox .cmS{position:static}#cmBox .cmBack{display:inline-flex}}`;
  document.head.appendChild(st);

  let reqs = null, me = null, prof = null, posts = [], coms = [], reacts = [], groups = [], spaces = null, clients = [], bans = {}, acc = null, offers = [], pms = null, err = '', chan = null, files = [], grp = null, started = null;
  let cFiles = {}; // allegati dei commenti non ancora inviati, per post
  let cur = null, mView = 'list', gView = null; // r213 gruppo cliente visibile come conversazione Community
  const owner = () => isPro() ? me.id : prof.pro_id;
  const on = () => isPro() || !!((prof.prefs || {}).community);
  const sKey = s => s == null ? 'g' : String(s);
  const seenGet = () => { try { return JSON.parse(localStorage.getItem('comSeen2:' + me.id) || '{}'); } catch (e) { return {}; } };
  const seenOf = k => seenGet()[k] || (k === 'g' ? localStorage.getItem('comSeen:' + me.id) || '' : '');
  const signedC = {};
  async function signed(p) { if (signedC[p]) return signedC[p]; const r = await dc().sb.storage.from('community').createSignedUrl(p, 3600); const u = r.data && r.data.signedUrl || ''; if (u) signedC[p] = u; return u; }
  const spOf = p => p.space_id == null ? null : p.space_id;
  /* ---------------- foto, video e vocali (post e commenti) ---------------- */
  const MAXF = 6, MAXB = 50 * 1024 * 1024;
  const kindOf = t => /^video\//.test(t || '') ? 'video' : /^audio\//.test(t || '') ? 'audio' : 'image';
  // menzioni con @ (mention.js)
  const mnH = x => window.MENTION ? MENTION.html(esc(x.body), x.mentions) : esc(x.body);
  const mnIns = (t, row, ctx) => window.MENTION ? MENTION.insert(dc().sb, t, row, ctx) : dc().sb.from(t).insert(row).select('*').single();
  const ctxNew = () => cur != null ? { space: cur } : { group: gView != null ? gView : grp };
  const ctxPost = pid => { const p = posts.find(x => x.id === pid) || {}; return { space: p.space_id, group: p.group_id }; };
  const ICONLY = /^(?:📷|🎬|🎤| )+$/u;
  const icoOf = t => ({ video: '🎬', audio: '🎤', image: '📷' })[kindOf(t)];
  const mediaOf = x => Array.isArray(x.media) && x.media.length ? x.media.filter(m => m && m.path) : (x.media_path ? [{ path: x.media_path, type: x.media_type }] : []);
  const dur = ms => { const t = Math.round(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  function mediaHtml(list, small) {
    if (!list.length) return ''; const vis = list.filter(m => kindOf(m.type) !== 'audio').length;
    return `<div class="cmM${small ? ' sm' : ''}${vis > 1 ? ' grid' : ''}">${list.map(m => { const k = kindOf(m.type), P = esc(m.path);
      return k === 'video' ? `<video controls playsinline preload="metadata" data-m="${P}"></video>` : k === 'audio' ? `<audio controls preload="metadata" data-m="${P}"></audio>` : `<img alt="${esc(m.name || 'Foto')}" loading="lazy" data-m="${P}">`; }).join('')}</div>`;
  }
  const chips = (list, key) => list.map((f, i) => `<span class="cmA">${icoOf(f.type)} <span>${esc(f._lbl || f.name)}</span><button type="button" data-rmf="${key}:${i}" aria-label="Togli allegato" title="Togli">×</button></span>`).join('');
  function addFiles(list, add) {
    for (const f of add) { if (list.length >= MAXF) { toast(`Massimo ${MAXF} allegati per volta`); break; } if (f.size > MAXB && !(window.VIDSHRINK && VIDSHRINK.isVideo(f))) { toast(`«${f.name}» supera 50 MB`); continue; } list.push(f); }
    return list;
  }
  async function uploadAll(list, pre) {
    const out = [], sb = dc().sb;
    for (const f of list) { if (f.size > MAXB && !(window.VIDSHRINK && VIDSHRINK.isVideo(f))) throw new Error(`«${f.name}» supera 50 MB`);
      const path = `${owner()}/${me.id}/${pre}${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${safe(f.name)}`, type = f.type || 'application/octet-stream';
      const u = await sb.storage.from('community').upload(path, f, { contentType: type }); if (u.error) throw u.error;
      out.push({ path, type, name: f._lbl || f.name }); }
    return out;
  }
  // vocale: tocca per registrare e ritocca per allegare, oppure tieni premuto come su WhatsApp (holdmic.js: su = blocca, sinistra = annulla)
  const REC = { b: null, want: false, mr: null, st: null, ch: [], iv: 0, t0: 0, cancel: false, onFile: null, lbl: '', pend: false };
  function recReset() {
    clearInterval(REC.iv); const b = REC.b; if (b) { b.classList.remove('rec'); b.innerHTML = REC.lbl; b.setAttribute('aria-pressed', 'false'); }
    if (REC.st) REC.st.getTracks().forEach(t => t.stop());
    Object.assign(REC, { b: null, want: false, mr: null, st: null });
    if (REC.pend) { REC.pend = false; draw(); }
  }
  async function recStart(b, onFile) {
    if (REC.want) recStop(true);
    Object.assign(REC, { b, want: true, ch: [], cancel: false, onFile, lbl: b.innerHTML });
    b.classList.add('rec'); b.setAttribute('aria-pressed', 'true'); b.textContent = '⏺ 0:00';
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!REC.want || REC.b !== b) { st.getTracks().forEach(t => t.stop()); return; }
      const mr = new MediaRecorder(st, window.voiceMime && voiceMime() ? { mimeType: voiceMime() } : undefined); REC.st = st; REC.mr = mr;
      mr.ondataavailable = e => { if (e.data && e.data.size) REC.ch.push(e.data); };
      mr.onstop = async () => { const ms = Date.now() - REC.t0, ch = REC.ch, cb = REC.onFile, cx = REC.cancel; recReset();
        if (cx || !ch.length) return;
        const raw = (mr.mimeType || 'audio/webm').split(';')[0];
        const vb = window.voiceBlob ? await voiceBlob(new Blob(ch, { type: raw }), raw) : { blob: new Blob(ch, { type: raw }), mime: raw, ext: 'webm' };
        const f = new File([vb.blob], `vocale-${Date.now()}.${vb.ext}`, { type: vb.mime }); f._lbl = 'Vocale ' + dur(ms); cb(f); };
      REC.t0 = Date.now(); REC.iv = setInterval(() => { if (REC.b) REC.b.textContent = '⏹ ' + dur(Date.now() - REC.t0); }, 500);
      mr.start(250);
    } catch (e) { recReset(); toast('Microfono non disponibile: controlla il permesso del microfono'); }
  }
  function recStop(cancel) { REC.want = false; REC.cancel = !!cancel; if (REC.mr && REC.mr.state !== 'inactive') REC.mr.stop(); else recReset(); }
  function recWire(b, onFile) {
    if (!b) return; const o = { active: () => REC.b === b && REC.want, start: () => recStart(b, onFile), stop: () => recStop(false), cancel: () => recStop(true) };
    if (window.HOLDMIC) window.HOLDMIC.wire(b, o); else b.onclick = () => o.active() ? o.stop() : o.start();
  }
  // le bozze (testo dei commenti e del post) restano quando la pagina si ridisegna (nuovi post in tempo reale, reazioni…)
  function drafts() { const d = { t: ($('cmTxt') || {}).value || '', c: {} }; box.querySelectorAll('form[data-c]').forEach(f => { const a = f.closest('[data-p]'), i = f.querySelector('input:not([type=file])'); if (a && i && i.value) d.c[a.dataset.p] = i.value; }); return d; }
  function restore(d) { const t = $('cmTxt'); if (t && d.t) t.value = d.t; Object.entries(d.c).forEach(([pid, v]) => { const i = box.querySelector(`[data-p="${pid}"] form[data-c] input:not([type=file])`); if (i) i.value = v; }); }
  const unread = k => { const s = seenOf(k); return posts.filter(p => sKey(spOf(p)) === k && p.author !== me.id && p.created_at > s).length; };
  function badge() {
    const n = on() && me ? posts.filter(p => p.author !== me.id && p.created_at > seenOf(sKey(spOf(p)))).length + (isPro() ? propsPending().length : 0) + (window.GAMI ? window.GAMI.unread() : 0) : 0;
    document.querySelectorAll('[data-k="community"]').forEach(a => { let b = a.querySelector('.cm-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge cm-nb'; a.appendChild(b); } b.textContent = n; });
  }
  window.__cmBadge = () => badge(); // gami.js: traguardi nuovi nel numero della voce Community
  const space = id => (spaces || []).find(s => s.id === id);
  const propsPending = () => (reqs || []).filter(r => r.status === 'pending');
  const canWrite = () => cur == null ? (isPro() || !bans.me) : (isPro() || !!(space(cur) || {}).can_write);
  const canComment = p => p.space_id == null ? (isPro() || !bans.me) : (isPro() || !!(space(p.space_id) || {}).can_comment);

  async function load() {
    const sb = dc().sb; if (!owner() || !on()) { posts = []; badge(); return; }
    const r = await sb.from('com_posts').select('*').eq('pro_id', owner()).order('created_at', { ascending: false }).limit(200);
    if (r.error) { err = r.error.message; posts = []; return; } err = ''; posts = r.data || []; if (window.MSGINFO) window.MSGINFO.delivered(posts);
    const ids = posts.map(p => p.id);
    if (ids.length) { const [c, x] = await Promise.all([sb.from('com_comments').select('*').in('post_id', ids).order('created_at'), sb.from('com_reactions').select('*').in('post_id', ids)]); coms = c.data || []; reacts = x.data || []; } else { coms = []; reacts = []; }
    if (isPro()) {
      const [g, s, c, cc] = await Promise.all([sb.from('client_groups').select('*').eq('pro_id', me.id).order('name'), sb.from('com_spaces').select('*').eq('pro_id', me.id).order('sort').order('id'),
        sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'), sb.from('coach_clients').select('client_id,com_ban').eq('pro_id', me.id)]);
      groups = g.data || []; spaces = s.error ? null : (s.data || []).map(x => Object.assign(x, { can_write: true, can_comment: true })); clients = c.data || [];
      bans = {}; (cc.data || []).forEach(x => { if (x.com_ban) bans[x.client_id] = true; });
      // step 34: richieste d'accesso e pacchetti (se il database non è aggiornato acc resta null e le opzioni d'accesso non compaiono)
      const [a, o] = await Promise.all([sb.from('com_access').select('*').eq('pro_id', me.id).order('created_at', { ascending: false }), sb.from('sub_offers').select('id,name,price,period,active').eq('pro_id', me.id).order('pos')]);
      acc = a.error ? null : (a.data || []); offers = o.error ? [] : (o.data || []);
      const pm = await sb.from('pay_methods').select('*').eq('pro_id', me.id).order('sort').order('id'); pms = pm.error ? null : (pm.data || []);
    } else {
      try { const g = await sb.rpc('my_groups'); groups = Array.isArray(g.data) ? g.data : []; } catch (e) { groups = []; }
      spaces = null;
      try { const s = await sb.rpc('my_spaces2'); if (!s.error && Array.isArray(s.data)) spaces = s.data; } catch (e) {}
      if (spaces === null) try { const s = await sb.rpc('my_spaces'); spaces = s.error || !Array.isArray(s.data) ? null : s.data; } catch (e) { spaces = null; }
      if ((spaces || []).some(x => x.locked && x.unlock === 'pay')) { const pm = await sb.from('pay_methods').select('*').eq('pro_id', prof.pro_id).eq('active', true).order('sort').order('id'); pms = pm.error ? null : (pm.data || []); }
      // blocco totale: il cliente lo deduce dal fatto che non può scrivere in nessuno spazio aperto
      bans = {}; const open = (spaces || []).filter(x => x.mode === 'open' && !x.locked); if (open.length && open.every(x => !x.can_write)) bans.me = true;
    }
    // step 44: proposte di nuovi spazi (se il database non è aggiornato reqs resta null e il pulsante non compare)
    try { const q = await sb.from('com_space_requests').select('*').eq(isPro() ? 'pro_id' : 'client_id', me.id).order('created_at', { ascending: false }).limit(100); reqs = q.error ? null : (q.data || []); } catch (e) { reqs = null; }
    if (cur != null && !space(cur)) cur = null;
    if (cur == null && !showGen() && roots().length) cur = roots()[0].id;
    badge();
  }
  const gName = id => id == null ? 'Tutti' : ((groups.find(g => g.id === id) || {}).name || 'Gruppo');
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const roots = () => (spaces || []).filter(s => !s.parent_id || !space(s.parent_id));
  const kids = id => (spaces || []).filter(s => s.parent_id === id);
  const rootOf = id => { let x = space(id), n = 0; while (x && x.parent_id && space(x.parent_id) && n++ < 10) x = space(x.parent_id); return x ? x.id : null; };
  const levelOf = id => { let x = space(id), n = 0; while (x && x.parent_id && space(x.parent_id) && n < 10) { x = space(x.parent_id); n++; } return n; };
  const inComm = (sid, rid) => sid != null && rootOf(sid) === rid;
  // lo spazio "Generale" (post senza spazio) resta solo se non ci sono community o se ha dei post
  const showGen = () => !roots().length || posts.some(p => p.space_id == null);
  const eur = v => v == null || v === '' ? '' : Number(v).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
  const lockTxt = s => s.unlock === 'pay' ? (s.price != null ? eur(s.price) : 'a pagamento') : s.unlock === 'request' ? 'su richiesta' : 'riservato';
  const pending = () => (acc || []).filter(a => a.status === 'pending');
  function spTags(s) {
    if (!isPro()) return s.locked ? '🔒 ' + (lockTxt(space(s.lock_id) || s)) : s.mode === 'read' ? 'Solo il coach scrive' : (s.can_write ? '' : 'Puoi solo leggere');
    const t = []; if (s.visible === false) t.push('nascosto'); if (s.mode === 'read') t.push('solo tu scrivi');
    t.push(!s.audience || s.audience === 'all' ? 'tutti' : s.audience === 'groups' ? (s.groups || []).map(gName).join(', ') || 'nessun gruppo' : (s.clients || []).length ? (s.clients || []).length + ' clienti' : 'solo chi ha l\'accesso');
    if (s.lock_preview) t.unshift('🔒 ' + lockTxt(s)); if ((s.offers || []).length) t.push('con pacchetto');
    const nb = (s.blocked_users || []).length + (s.blocked_groups || []).length; if (nb) t.push('bloccati ' + nb); return t.join(' · ');
  }
  function lastTxt(k) { const p = posts.find(x => sKey(spOf(x)) === k); return p ? (p.author_name || '') + ': ' + (p.body || '📷').slice(0, 40) : ''; }
  function item(s, sub, label) {
    const k = sKey(s ? s.id : null), n = unread(k), tg = s ? spTags(s) : '', lt = lastTxt(k);
    const small = s && (isPro() || s.locked) ? tg : (lt || tg || (s ? s.descr : 'Post di tutta la community'));
    return `<a data-sp="${k}" class="${sub === 2 ? 'cmSub cmSub2' : sub ? 'cmSub' : ''} ${s && s.locked ? 'lk' : ''} ${sKey(cur) === k ? 'on' : ''}" role="button" tabindex="0"><span class="ic">${s ? esc(s.icon || '💬') : '💬'}</span><span class="tx"><b>${esc(label || (s ? s.name : 'Generale'))}</b><small>${esc(small)}</small></span>${n ? `<span class="nb">${n}</span>` : ''}</a>`;
  }
  // barra delle community: ogni spazio principale è una community a sé
  function commBar() {
    const R = roots(); if (!R.length && !isPro() && !groups.some(g=>g.visible!==false)) return '';
    const cr = cur == null ? null : rootOf(cur);
    const unC = rid => rid == null ? unread('g') : (spaces || []).filter(x => inComm(x.id, rid)).reduce((a, x) => a + unread(sKey(x.id)), 0);
    const tab = r => { const k = r ? String(r.id) : 'g', n = unC(r ? r.id : null); return `<button type="button" role="tab" aria-selected="${(r ? r.id : null) === cr}" data-co="${k}" class="${(r ? r.id : null) === cr ? 'on' : ''}"><span>${r ? esc(r.icon || '💬') : '💬'}</span>${esc(r ? r.name : 'Generale')}${r && r.locked ? ' 🔒' : ''}${n ? `<span class="nb">${n}</span>` : ''}</button>`; };
    const vg = groups.filter(g=>!isPro()||g.visible===true); return `<div class="cmCo" role="tablist" aria-label="Community">${showGen() ? tab(null) : ''}${vg.map(g=>`<button type="button" role="tab" aria-selected="${gView===g.id}" data-cg="${g.id}" class="${gView===g.id?'on':''}"><span>👥</span>${esc(g.name)}</button>`).join('')}${R.map(tab).join('')}${isPro() && spaces !== null ? '<button type="button" class="add" data-cm="newc">+ Community</button>' : ''}</div>`;
  }
  function listHtml() {
    const cr = cur == null ? null : rootOf(cur), r = cr == null ? null : space(cr);
    let h = `<div class="hd"><span>${r ? esc(r.name) : 'Spazi'}</span></div>`;
    if (!r) h += item(null);
    else { h += item(r, false, 'Bacheca'); kids(r.id).forEach(c => { h += item(c, true); kids(c.id).forEach(g => { h += item(g, 2); }); }); }
    if (isPro()) { const np = pending().length;
      h += `<div class="tools">${spaces === null ? '<span class="note">Gli spazi si attivano con l\'aggiornamento del database (step 19).</span>' : `${r ? '<button class="btn ghost" data-cm="new">+ Spazio</button>' : ''}${spaces.some(s => s.name === FREE[0][0]) ? '' : '<button class="chip" data-cm="free">Crea la community libera</button>'}${acc !== null ? `<button class="chip" data-cm="reqs">Accessi${np ? ` <span class="nb" style="background:#22a06b;color:var(--tx-onacc,#fff);border-radius:999px;padding:0 7px">${np}</span>` : ''}</button>` : ''}${pms !== null ? '<button class="chip" data-cm="pms">Pagamenti</button>' : ''}<button class="chip" data-cm="people">Persone e blocchi</button>${propBtn()}`}</div>`; }
    else if (reqs !== null && !bans.me) h += `<div class="tools">${propBtn()}</div>`;
    return h;
  }
  // spazio riservato: anteprima e modo per entrare
  function lockHtml(S) {
    const L = space(S.lock_id) || S, own = L.id === S.id, req = L.my_req, on = (L.offer_names || []).filter(Boolean);
    const M = (pms || []).filter(m => m.active !== false), canPay = L.unlock === 'pay' && (L.pay_url || M.length);
    const ask = L.unlock === 'request' || (L.unlock === 'pay' && !canPay);
    return `<div class="cmLock"><span class="big">🔒</span><h3>${own ? (L.parent_id ? 'Spazio riservato' : 'Community riservata') : `Fa parte di «${esc(L.name)}», riservata`}</h3>
      ${L.teaser ? `<p>${esc(L.teaser)}</p>` : `<p class="note">Vedi il titolo, ma i contenuti e la conversazione sono per chi ha l'accesso.</p>`}
      ${on.length ? `<p>Incluso ${on.length > 1 ? 'nei pacchetti' : 'nel pacchetto'} <b>${on.map(esc).join(', ')}</b>.</p><div class="acts"><a class="btn ghost" href="#abbonamento">Vedi i pacchetti</a></div>` : ''}
      ${req === 'pending' ? `<div class="cmInfo" style="margin:0">${L.req_kind === 'pay' ? 'Hai segnalato il pagamento: il coach lo controlla e ti attiva l\'accesso.' : 'Richiesta inviata: il coach la valuta e ti risponde in chat.'}</div><div class="acts"><button class="chip" data-cm="cancel:${L.id}">Annulla la richiesta</button></div>`
      : L.unlock === 'pay' ? `${L.price != null ? `<span class="pr">${eur(L.price)}</span>` : ''}${canPay ? payHtml(L, M) : '<p class="note">Il coach ti dirà come pagare: invia la richiesta.</p>'}`
      : L.unlock === 'request' ? `${L.contact ? `<p>${esc(L.contact)}</p>` : ''}` : (on.length ? '' : '<p class="note">L\'accesso lo dà il coach.</p>')}
      ${req !== 'pending' && ask ? `<textarea id="cmAskT" rows="2" maxlength="900" placeholder="Scrivi al coach perché vuoi entrare (facoltativo)"></textarea><div class="acts"><button class="btn" data-cm="ask:${L.id}">Chiedi l'accesso</button></div>` : ''}
      ${req === 'rejected' ? '<p class="note">La richiesta precedente non è stata approvata. Puoi riprovare o scrivere al coach in chat.</p>' : ''}</div>`;
  }
  // modi di pagare scelti dal coach: link dello spazio + i suoi metodi (link di qualsiasi provider, bonifico, altro)
  function payHtml(L, M) {
    const caus = m => m.notes || `${L.name} - ${prof.name || ''}`.trim();
    const opts = (L.pay_url ? [{ id: 'sp', label: 'Pagamento online', kind: 'link', url: payLink(L) }] : []).concat(M);
    return `<p class="note">Paga con uno di questi metodi, poi premi «Ho pagato»: il coach controlla e ti apre l'accesso.</p>
      <div style="display:grid;gap:8px;width:100%">${opts.map((m, i) => `<label class="cmPm"><input type="radio" name="cmPm" value="${esc(m.label)}" ${i ? '' : 'checked'}><span style="flex:1;display:grid;gap:3px"><b>${esc(m.label)}</b>
        ${m.kind === 'link' && m.url ? `<a class="btn" style="justify-self:start;font-size:14px;padding:7px 14px" data-cm="pay:${L.id}" href="${esc(m.id === 'sp' ? m.url : m.url)}" target="_blank" rel="noopener">Apri e paga${L.price != null ? ' ' + eur(L.price) : ''}</a>${m.notes ? `<small>${esc(m.notes)}</small>` : ''}` : ''}
        ${m.kind === 'bank' ? `<small>${m.holder ? 'Intestato a <b>' + esc(m.holder) + '</b><br>' : ''}IBAN <b style="user-select:all">${esc(m.iban)}</b> <button type="button" class="chip" style="min-height:28px;padding:2px 9px" data-copy="${esc(m.iban)}">Copia</button>${m.bank ? '<br>' + esc(m.bank) : ''}<br>Causale: <b>${esc(caus(m))}</b></small>` : ''}
        ${m.kind === 'other' && m.notes ? `<small>${esc(m.notes)}</small>` : ''}</span></label>`).join('')}</div>
      <textarea id="cmAskT" rows="2" maxlength="900" placeholder="Nota per il coach (facoltativa), es. data del bonifico"></textarea>
      <div class="acts"><button class="btn" data-cm="paid:${L.id}">Ho pagato</button></div>`;
  }
  // link di pagamento: a Stripe passiamo chi paga e per cosa (client_reference_id), utile per lo sblocco automatico futuro
  function payLink(L) {
    let u = String(L.pay_url || ''); if (!/^https:\/\//i.test(u)) return '#';
    if (/(^|\.)stripe\.com\//i.test(u.replace(/^https:\/\//i, '')) && !/client_reference_id=/.test(u)) u += (u.includes('?') ? '&' : '?') + 'client_reference_id=' + encodeURIComponent('sp' + L.id + '_' + me.id);
    return u;
  }

  function draw() {
    if (REC.want && REC.b && box.contains(REC.b)) { REC.pend = true; return; } // non interrompo un vocale in registrazione
    const dft = box.querySelector('#cmTxt, form[data-c]') ? drafts() : null;
    if (!me) { box.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per entrare nella community.</p>'; return; }
    if (!isPro() && !prof.pro_id) { box.innerHTML = '<p class="sub">Collegati al tuo coach per entrare nella sua community.</p>'; return; }
    if (!on()) {
      box.innerHTML = `<div class="cmC"><h3 style="margin:0 0 6px">Vuoi partecipare?</h3><p class="note" style="margin:0 0 10px">Nella community vedi i post del coach e degli altri clienti che hanno scelto di partecipare, e loro vedono i tuoi post con il tuo nome. I tuoi dati (peso, misure, wearable) restano privati: si vede solo quello che pubblichi tu.</p><button class="btn" id="cmJoin" type="button">Partecipa alla community</button></div>`;
      $('cmJoin').onclick = () => setOn(true); return;
    }
    const hasSp = (spaces || []).length > 0 || isPro() || groups.some(g=>isPro()?g.visible===true:true);
    const S = cur == null ? null : space(cur), k = sKey(cur), seen = seenOf(k);
    const mine = (pid, e) => reacts.some(r => r.post_id === pid && r.user_id === me.id && r.emoji === e);
    const P = posts.filter(p => gView!=null ? (p.space_id==null && p.group_id===gView) : sKey(spOf(p)) === k).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.created_at < b.created_at ? 1 : -1));
    const info = S ? (S.mode === 'read' ? (isPro() ? 'Spazio di annunci: solo tu pubblichi' + (S.comments ? ', i clienti possono commentare.' : ', i clienti leggono soltanto.') : 'Qui pubblica solo il coach' + (S.can_comment ? ': puoi commentare.' : '.')) : (!S.can_write ? 'Puoi leggere ma non scrivere in questo spazio.' : '')) : (!canWrite() ? 'Puoi leggere ma non scrivere nella community.' : '');
    const feed = `${err ? `<p class="note" style="color:var(--tx-err,#c62828)">Community non ancora attiva: manca l'aggiornamento del database. ${esc(err)}</p>` : ''}
      <div class="cmHw"><div class="cmSH">${hasSp ? '<button class="chip cmBack" data-cm="list" aria-label="Torna agli spazi">‹ Spazi</button>' : ''}<span class="ic">${gView!=null?'👥':S ? esc(S.icon) : '💬'}</span><div class="cmTi"><h2>${gView!=null?esc(gName(gView)):S ? esc(S.name) : 'Generale'}</h2><p>${esc(gView!=null?'Gruppo · stessa conversazione dei Messaggi':S ? S.descr : 'Lo spazio di tutta la community')}</p></div>${posts.some(p => sKey(spOf(p)) === k && p.author !== me.id) ? '<button class="chip" data-cm="unr" title="La notifica torna finché non riapri lo spazio">Segna non letto</button>' : ''}${S && isPro() ? `<button class="chip" data-cm="edit:${S.id}">Modifica</button>` : ''}</div></div>
      ${isPro() && propsPending().length ? `<div class="cmInfo" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1">💡 ${propsPending().length === 1 ? 'Un cliente propone' : propsPending().length + ' proposte di'} nuovi spazi da valutare.</span><button class="btn" data-cm="props" style="padding:6px 14px">Valuta</button></div>` : ''}${!isPro() && !hasSp && reqs !== null && !bans.me ? `<div class="cmT" style="margin:-4px 0 10px">${propBtn()}</div>` : ''}
      ${info ? `<div class="cmInfo">${esc(info)}</div>` : ''}${S && isPro() && S.lock_preview ? `<div class="cmInfo">🔒 Riservato (${esc(lockTxt(S))}): chi non ha l'accesso vede titolo e anteprima, non i post.</div>` : ''}
      ${canWrite() ? `<div class="cmC"><textarea id="cmTxt" rows="3" placeholder="${isPro() ? 'Scrivi ai tuoi clienti: sfida della settimana, consiglio, domanda…' : 'Racconta un progresso, fai una domanda, condividi una ricetta…'}"></textarea>
        <div class="cmT"><label class="cmMb" title="Allega foto"><span aria-hidden="true">📷</span> Foto<input type="file" id="cmFi" accept="image/*" multiple hidden></label><label class="cmMb" title="Allega video"><span aria-hidden="true">🎬</span> Video<input type="file" id="cmFv" accept="video/*" multiple hidden></label><button type="button" class="cmMb" id="cmMic" title="Tocca per registrare, ritocca per allegare. Oppure tieni premuto." aria-pressed="false"><span aria-hidden="true">🎤</span> Vocale</button><button type="button" class="cmMb" id="cmCam" data-noelcolor title="Apri la fotocamera e registra un video"><span aria-hidden="true">🎥</span> Registra video</button><label class="chip" style="cursor:pointer;margin:0">📎 Foto, video o audio<input type="file" id="cmF" accept="image/*,video/*,audio/*" multiple hidden></label></div><div class="cmAs" id="cmFn">${chips(files, 'p')}</div>
        ${cur == null && gView==null && groups.length ? `<div class="cmT"><span class="note">Chi lo vede:</span><button type="button" data-g="" class="${grp == null ? 'on' : ''}">${isPro() ? 'Tutti' : 'Tutta la community'}</button>${groups.map(g => `<button type="button" data-g="${g.id}" class="${grp === g.id ? 'on' : ''}">${g.parent_id ? '↳ ' : ''}${isPro() && g.visible === false ? '🔒 ' : ''}${esc(g.name)}</button>`).join('')}</div>` : ''}
        <div class="cmT" style="justify-content:space-between">${isPro() ? '<span></span>' : '<button type="button" id="cmOff" style="font-weight:600">Esci dalla community</button>'}<button class="btn" id="cmGo" type="button">Pubblica</button></div></div>` : (isPro() ? '' : '<div class="cmT" style="justify-content:flex-start;margin:0 0 12px"><button type="button" id="cmOff" style="font-weight:600">Esci dalla community</button></div>')}
      ${P.map(p => { const K = coms.filter(c => c.post_id === p.id), isNew = p.author !== me.id && p.created_at > seen;
        return `<article class="cmC ${isNew ? 'new' : ''} ${p.pinned ? 'pin' : ''}" data-p="${p.id}"><div class="cmH"><span class="av">${esc(ini(p.author_name))}</span><div style="flex:1"><b>${esc(p.author_name || 'Utente')}${p.author === p.pro_id ? ' · coach' : ''}</b><small>${p.pinned ? '📌 Fissato · ' : ''}${fmt(p.created_at)}${p.space_id == null && (isPro() || (p.group_id != null && groups.some(g => g.id === p.group_id))) ? ' · ' + esc(gName(p.group_id)) : ''}</small></div>
          ${isPro() && spaces !== null ? `<button type="button" class="cmX" data-pin title="${p.pinned ? 'Togli dai fissati' : 'Fissa in alto'}" aria-label="${p.pinned ? 'Togli dai fissati' : 'Fissa in alto'}">📌</button>` : ''}${p.author === me.id || isPro() ? '<button type="button" class="cmX" data-rm title="Elimina" aria-label="Elimina">🗑</button>' : ''}</div>
          ${p.body ? `<div class="cmB">${mnH(p)}</div>` : ''}
          ${mediaHtml(mediaOf(p))}
          <div class="cmR">${EMO.map(e => { const n = reacts.filter(r => r.post_id === p.id && r.emoji === e).length; return `<button type="button" data-e="${e}" class="${mine(p.id, e) ? 'on' : ''}">${e}${n ? ' ' + n : ''}</button>`; }).join('')}</div>${window.MSGINFO ? window.MSGINFO.btn(p) : ''}
          <div class="cmK">${K.map(c => `<div class="k"><b>${esc(c.author_name || 'Utente')}</b>${mediaOf(c).length && ICONLY.test(c.body || '') ? '' : mnH(c)}${mediaHtml(mediaOf(c), true)}<small>${fmt(c.created_at)}</small>${c.author === me.id || isPro() ? ` <button type="button" data-rc="${c.id}" style="border:0;background:none;cursor:pointer;color:var(--mut)" aria-label="Elimina commento">×</button>` : ''}</div>`).join('')}
          ${canComment(p) ? `<form data-c class="cmCw"><div class="row"><input placeholder="Scrivi un commento" aria-label="Commento"><label class="cmMb" title="Foto nel commento" aria-label="Foto nel commento"><span aria-hidden="true">📷</span><input type="file" data-cf="${p.id}" accept="image/*" multiple hidden></label><label class="cmMb" title="Video nel commento" aria-label="Video nel commento"><span aria-hidden="true">🎬</span><input type="file" data-cf="${p.id}" accept="video/*" multiple hidden></label><button type="button" class="cmMb" data-ccam="${p.id}" data-noelcolor title="Registra un video con la fotocamera" aria-label="Registra un video nel commento"><span aria-hidden="true">🎥</span></button><button type="button" class="cmMb" data-cmic="${p.id}" title="Vocale: tocca per registrare, ritocca per allegare (o tieni premuto)" aria-label="Vocale nel commento" aria-pressed="false"><span aria-hidden="true">🎤</span></button><button class="btn lt" type="submit">Invia</button></div><div class="cmAs" data-cas="${p.id}">${chips(cFiles[p.id] || [], 'c' + p.id)}</div></form>` : ''}</div></article>`; }).join('') || `<p class="note">${canWrite() ? 'Ancora nessun post. Inizia tu.' : 'Ancora nessun post qui.'}</p>`}`;
    const lockedFeed = S && S.locked && !isPro() ? `<div class="cmHw"><div class="cmSH">${hasSp ? '<button class="chip cmBack" data-cm="list" aria-label="Torna agli spazi">‹ Spazi</button>' : ''}<span class="ic">${esc(S.icon)}</span><div class="cmTi"><h2>${esc(S.name)}</h2><p>${esc(S.descr)}</p></div></div></div>${lockHtml(S)}` : '';
    box.innerHTML = hasSp ? `${commBar()}<div class="cmW ${mView}"><nav class="cmS" aria-label="Spazi della community">${listHtml()}</nav><div class="cmF">${lockedFeed || feed}</div></div>` : feed;
    if (dft) restore(dft);
    if (window.MSGINFO) { window.MSGINFO.wire(box, id => posts.find(p => p.id === id)); window.MSGINFO.watch([...box.querySelectorAll('article[data-p]')].map(el => [el, posts.find(p => p.id === +el.dataset.p)])); if (location.hash === '#community') window.MSGINFO.counts(); }
    box.querySelectorAll('[data-m]').forEach(async el => { const u = await signed(el.dataset.m); if (u) { el.src = el.tagName === 'VIDEO' && window.VIDCAM ? VIDCAM.frame(u) : u; if (el.tagName === 'IMG') el.onclick = () => window.open(u, '_blank'); } });
    const pChips = () => { const n = $('cmFn'); if (n) n.innerHTML = chips(files, 'p'); };
    ['cmF', 'cmFi', 'cmFv'].forEach(id => { const fi = $(id); if (fi) fi.onchange = e => { addFiles(files, [...e.target.files]); e.target.value = ''; pChips(); }; });
    const cChips = pid => { const n = box.querySelector(`[data-cas="${pid}"]`); if (n) n.innerHTML = chips(cFiles[pid] || [], 'c' + pid); };
    box.querySelectorAll('[data-cf]').forEach(fi => fi.onchange = e => { const pid = fi.dataset.cf; cFiles[pid] = addFiles(cFiles[pid] || [], [...e.target.files]); e.target.value = ''; cChips(pid); });
    box.querySelectorAll('[data-cmic]').forEach(b => recWire(b, f => { const pid = b.dataset.cmic; cFiles[pid] = addFiles(cFiles[pid] || [], [f]); cChips(pid); }));
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { grp = b.dataset.g ? +b.dataset.g : null; box.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === b)); });
    // fotocamera (vidcam.js): il video registrato si aggiunge agli allegati del post o del commento
    const cam = add => window.VIDCAM && VIDCAM.open({ title: 'Video per la community', label: 'Allega', caption: false, onSend: add });
    if ($('cmCam')) $('cmCam').onclick = () => cam(f => { addFiles(files, [f]); const n = $('cmFn'); if (n) n.innerHTML = chips(files, 'p'); });
    box.querySelectorAll('[data-ccam]').forEach(b => b.onclick = () => { const pid = b.dataset.ccam; cam(f => { cFiles[pid] = addFiles(cFiles[pid] || [], [f]); const n = box.querySelector(`[data-cas="${pid}"]`); if (n) n.innerHTML = chips(cFiles[pid], 'c' + pid); }); });
    recWire($('cmMic'), f => { addFiles(files, [f]); pChips(); });
    const off = $('cmOff'); if (off) off.onclick = () => setOn(false);
    const go = $('cmGo'); if (go) go.onclick = publish;
    if (window.MENTION) { MENTION.wire($('cmTxt'), ctxNew); box.querySelectorAll('form[data-c]').forEach(f => { const pid = +f.closest('[data-p]').dataset.p; MENTION.wire(f.querySelector('input:not([type=file])'), () => ctxPost(pid)); }); }
  }
  function openSpace(k) { keepC.delete(String(k)); gView=null; cur = k === 'g' ? null : +k; mView = 'feed'; files = []; draw(); markSeen(); if (innerWidth < 900) scrollTo({ top: 0 }); }
  // cambio community: su telefono mostra prima l'elenco dei suoi spazi
  function openComm(k) { keepC.delete(String(k)); gView=null; cur = k === 'g' ? null : +k; mView = innerWidth < 900 && (k === 'g' ? false : kids(+k).length) ? 'list' : 'feed'; files = []; draw(); markSeen(); }
  box.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-sp]')) { e.preventDefault(); openSpace(e.target.dataset.sp); } });
  box.addEventListener('click', async e => {
    const sp = e.target.closest('[data-sp]'); if (sp) { openSpace(sp.dataset.sp); return; }
    const cg = e.target.closest('[data-cg]'); if (cg) { gView=+cg.dataset.cg; grp=gView; cur=null; mView='feed'; files=[]; draw(); return; }
    const co = e.target.closest('[data-co]'); if (co) { openComm(co.dataset.co); return; }
    const cp = e.target.closest('[data-copy]'); if (cp) { e.preventDefault(); try { await navigator.clipboard.writeText(cp.dataset.copy); toast('Copiato'); } catch (x) { toast(cp.dataset.copy); } return; }
    const cm = e.target.closest('[data-cm]'); if (cm) { const [a, id] = cm.dataset.cm.split(':');
      if (a === 'pay') return; // il link si apre da solo
      e.preventDefault();
      if (a === 'list') { mView = 'list'; draw(); } if (a === 'unr') markUnread(); if (a === 'new') editSpace({ parent_id: cur == null ? null : rootOf(cur) }); if (a === 'newc') editSpace({ parent_id: null, _comm: true });
      if (a === 'edit') editSpace(space(+id)); if (a === 'free') makeFree(); if (a === 'people') people(); if (a === 'reqs') requests(); if (a === 'pms') payMethods(); if (a === 'props') isPro() ? proposals() : propose();
      if (a === 'ask' || a === 'paid') askAccess(+id, a === 'paid' ? 'pay' : (space(+id) || {}).unlock === 'pay' ? 'pay' : 'request', cm);
      if (a === 'cancel') { cm.disabled = true; const r = await dc().sb.from('com_access').delete().eq('space_id', +id).eq('client_id', me.id); if (r.error) { cm.disabled = false; return toast(r.error.message); } await load(); draw(); toast('Richiesta annullata'); }
      return; }
    const rf = e.target.closest('[data-rmf]'); if (rf) { e.preventDefault(); const [k, i] = rf.dataset.rmf.split(':');
      if (k === 'p') { files.splice(+i, 1); const n = $('cmFn'); if (n) n.innerHTML = chips(files, 'p'); }
      else { const pid = k.slice(1); (cFiles[pid] || []).splice(+i, 1); const n = box.querySelector(`[data-cas="${pid}"]`); if (n) n.innerHTML = chips(cFiles[pid] || [], k); }
      return; }
    const art = e.target.closest('[data-p]'); if (!art) return; const pid = +art.dataset.p, sb = dc().sb;
    const em = e.target.closest('[data-e]');
    if (em) { const x = em.dataset.e, had = reacts.some(r => r.post_id === pid && r.user_id === me.id && r.emoji === x);
      const r = had ? await sb.from('com_reactions').delete().eq('post_id', pid).eq('user_id', me.id).eq('emoji', x) : await sb.from('com_reactions').insert({ post_id: pid, user_id: me.id, emoji: x });
      if (r.error) return toast(r.error.message);
      reacts = had ? reacts.filter(r => !(r.post_id === pid && r.user_id === me.id && r.emoji === x)) : reacts.concat({ post_id: pid, user_id: me.id, emoji: x }); draw(); return; }
    if (e.target.closest('[data-pin]')) { const p = posts.find(x => x.id === pid), nv = !p.pinned; const r = await sb.from('com_posts').update({ pinned: nv }).eq('id', pid); if (r.error) return toast(r.error.message); p.pinned = nv; toast(nv ? 'Fissato in alto' : 'Tolto dai fissati'); draw(); return; }
    if (e.target.closest('[data-rm]')) { if (!confirm('Eliminare il post?')) return; const r = await sb.from('com_posts').delete().eq('id', pid); if (r.error) return toast(r.error.message); posts = posts.filter(p => p.id !== pid); draw(); return; }
    const rc = e.target.closest('[data-rc]'); if (rc) { const r = await sb.from('com_comments').delete().eq('id', +rc.dataset.rc); if (r.error) return toast(r.error.message); coms = coms.filter(c => c.id !== +rc.dataset.rc); draw(); }
  });
  box.addEventListener('submit', async e => {
    const f = e.target.closest('[data-c]'); if (!f) return; e.preventDefault();
    const pid = +f.closest('[data-p]').dataset.p, inp = f.querySelector('input:not([type=file])'), body = inp.value.trim(), att = cFiles[pid] || [];
    if (!body && !att.length) return; if (REC.want) return toast('Prima ferma il vocale');
    const btn = f.querySelector('[type=submit]'); if (btn.disabled) return; btn.disabled = true; btn.textContent = att.length ? 'Carico…' : 'Invio…';
    try {
      // com_comments.body vuole almeno 1 carattere: un commento con soli allegati salva le loro icone (nascoste sotto i media)
      const row = { post_id: pid, author: me.id, author_name: prof.name || '', body: body || [...new Set(att.map(f => icoOf(f.type)))].join(' ') };
      if (att.length) row.media = await uploadAll(att, 'c-');
      const r = await mnIns('com_comments', row, ctxPost(pid));
      if (r.error) throw (/row-level/.test(r.error.message) ? new Error('qui non puoi commentare') : /media/.test(r.error.message) ? new Error('foto, video e vocali nei commenti non sono ancora attivi (manca l\'aggiornamento del database)') : r.error);
      inp.value = ''; delete cFiles[pid]; coms.push(r.data); draw(); if (window.DCPOINTS && !isPro()) window.DCPOINTS.award('community', 'c' + r.data.id, 2);
    } catch (x) { btn.disabled = false; btn.textContent = 'Invia'; toast('Non inviato: ' + (x.message || x)); }
  });
  async function publish() {
    const body = $('cmTxt').value.trim(); if (!body && !files.length) { toast('Scrivi qualcosa o aggiungi foto, video o audio'); return; }
    const b = $('cmGo'); b.disabled = true; b.textContent = 'Pubblico…'; const sb = dc().sb;
    try {
      if (REC.want) throw new Error('prima ferma il vocale');
      if (files.length) b.textContent = files.length > 1 ? `Carico ${files.length} file…` : 'Carico…';
      const med = await uploadAll(files, '');
      // il primo allegato resta in media_path/media_type (Messaggi di gruppo e versioni precedenti), tutti in media
      const row = { pro_id: owner(), author: me.id, author_name: prof.name || '', group_id: cur == null ? (gView!=null ? gView : grp) : null, body, media_path: med[0] ? med[0].path : null, media_type: med[0] ? med[0].type : null };
      if (med.length > 1) row.media = med;
      if (cur != null) row.space_id = cur;
      let r = await mnIns('com_posts', row, ctxNew());
      if (r.error && row.media && /media/.test(r.error.message)) { delete row.media; r = await sb.from('com_posts').insert(row).select('*').single(); if (!r.error) toast('Pubblicato solo il primo allegato: manca l\'aggiornamento del database'); }
      if (r.error) throw (/row-level/.test(r.error.message) ? new Error('qui non puoi pubblicare') : r.error);
      posts.unshift(r.data); files = []; $('cmTxt').value = ''; draw(); toast('Pubblicato');
      if (window.DCPOINTS && !isPro()) window.DCPOINTS.award('community', 'p' + r.data.id, 5);
    } catch (x) { b.disabled = false; b.textContent = 'Pubblica'; toast('Non pubblicato: ' + (x.message || x)); }
  }

  /* ---------------- cliente: chiedere l'accesso a uno spazio riservato ---------------- */
  async function askAccess(id, kind, btn) {
    const L = space(id); if (!L) return; const sb = dc().sb, t = $('cmAskT'), pm = box.querySelector('input[name=cmPm]:checked');
    const note = ((kind === 'pay' && pm ? 'Metodo: ' + pm.value + (t && t.value.trim() ? ' · ' : '') : '') + (t ? t.value.trim() : '')).slice(0, 900);
    if (btn) btn.disabled = true;
    if (L.my_req) await sb.from('com_access').delete().eq('space_id', id).eq('client_id', me.id); // richiesta rifiutata: si riprova
    const r = await sb.from('com_access').insert({ space_id: id, client_id: me.id, pro_id: prof.pro_id, kind, note });
    if (r.error) { if (btn) btn.disabled = false; return toast('Richiesta non inviata: ' + (/row-level|duplicate/.test(r.error.message) ? 'non è possibile chiedere l\'accesso a questo spazio' : r.error.message)); }
    const body = kind === 'pay' ? `Ho pagato${L.price != null ? ' ' + eur(L.price) : ''}${pm ? ' con ' + pm.value : ''} per entrare in «${L.name}» della community: puoi attivarmi l'accesso?` : `Vorrei entrare in «${L.name}» della community.`;
    const extra = t ? t.value.trim() : '';
    await sb.from('messages').insert({ client_id: me.id, pro_id: prof.pro_id, sender: me.id, body: body + (kind === 'pay' ? (extra ? '\n' + extra : '') : (note ? '\n' + note : '')) });
    await load(); draw(); toast(kind === 'pay' ? 'Segnalato al coach: ti attiva l\'accesso appena controlla il pagamento' : 'Richiesta inviata al coach');
  }
  /* ---------------- coach: richieste e accessi agli spazi riservati ---------------- */
  function requests() {
    const sb = dc().sb, cN = id => (clients.find(c => c.id === id) || {}).name || 'Cliente', sN = id => { const x = space(id); return x ? x.icon + ' ' + x.name : 'Spazio'; };
    const KIND = { pay: 'dice di aver pagato', request: 'chiede di entrare', manual: 'aggiunto da te' };
    const res = (spaces || []).filter(x => x.lock_preview || (x.audience !== 'all'));
    const body = () => { const P = pending(), A = (acc || []).filter(a => a.status === 'active');
      return `<b>Accessi agli spazi riservati</b>
      <fieldset><legend>Da approvare (${P.length})</legend>${P.map(a => `<div class="rq"><span class="who"><b>${esc(cN(a.client_id))}</b> ${KIND[a.kind]} · ${esc(sN(a.space_id))}${(space(a.space_id) || {}).unlock === 'pay' && a.kind === 'pay' && space(a.space_id).price != null ? ' · ' + eur(space(a.space_id).price) : ''}<small>${fmt(a.created_at)}${a.note ? ' · «' + esc(a.note) + '»' : ''}</small></span><button class="btn" data-ok="${a.id}">Approva</button><button class="btn ghost" data-ko="${a.id}">Rifiuta</button></div>`).join('') || '<span class="note">Nessuna richiesta in attesa.</span>'}</fieldset>
      <fieldset><legend>Hanno l'accesso (${A.length})</legend>${A.map(a => `<div class="rq"><span class="who"><b>${esc(cN(a.client_id))}</b> · ${esc(sN(a.space_id))}<small>${KIND[a.kind]}${a.decided_at ? ' · dal ' + fmt(a.decided_at) : ''}</small></span><button class="btn ghost" data-rv="${a.id}">Togli l'accesso</button></div>`).join('') || '<span class="note">Nessuno per ora. Chi ha un pacchetto incluso entra da solo e non compare qui.</span>'}</fieldset>
      ${res.length ? `<fieldset><legend>Dai l'accesso a mano</legend><label>Spazio<select data-f="as">${res.map(x => `<option value="${x.id}">${esc(x.icon + ' ' + x.name)}</option>`).join('')}</select></label><label>Cliente<select data-f="ac">${clients.map(c => `<option value="${c.id}">${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label><button class="btn ghost" data-add>Dai l'accesso</button></fieldset>` : ''}
      <div class="caA"><button class="btn ghost" data-x="no">Chiudi</button></div>`; };
    const o = modal(body(), async (e, o) => {
      const t = e.target, id = +(t.dataset.ok || t.dataset.ko || t.dataset.rv || 0); let r = null, msg = '', a = (acc || []).find(x => x.id === id);
      if (t.dataset.ok) { r = await sb.from('com_access').update({ status: 'active', decided_at: new Date().toISOString() }).eq('id', id); msg = 'Accesso attivato'; if (!r.error && a) await sb.from('messages').insert({ client_id: a.client_id, pro_id: me.id, sender: me.id, body: `Ti ho dato l'accesso a «${(space(a.space_id) || {}).name || 'spazio'}» nella community.` }); }
      else if (t.dataset.ko) { r = await sb.from('com_access').update({ status: 'rejected', decided_at: new Date().toISOString() }).eq('id', id); msg = 'Richiesta rifiutata'; }
      else if (t.dataset.rv) { if (!confirm('Togliere l\'accesso? Il cliente vedrà di nuovo lo spazio bloccato.')) return; r = await sb.from('com_access').delete().eq('id', id); msg = 'Accesso tolto'; }
      else if (t.dataset.add !== undefined) { const sid = +o.querySelector('[data-f="as"]').value, cid = o.querySelector('[data-f="ac"]').value; if (!sid || !cid) return;
        r = await sb.from('com_access').upsert({ space_id: sid, client_id: cid, pro_id: me.id, kind: 'manual', status: 'active', decided_at: new Date().toISOString() }, { onConflict: 'space_id,client_id' }); msg = 'Accesso dato'; }
      if (!r) return; if (r.error) return toast('Non salvato: ' + r.error.message);
      await load(); o.querySelector('.bx').innerHTML = body(); draw(); toast(msg);
    });
  }

  /* ---------------- proposte di nuovi spazi (step 44) ---------------- */
  const PST = { pending: ['In attesa del coach', '#b26a00'], approved: ['Approvato: lo spazio è attivo', '#22a06b'], approved_edit: ['Approvato con modifiche: lo spazio è attivo', '#22a06b'], rejected: ['Non approvato', 'var(--tx-err,#c62828)'] };
  function propBtn() {
    if (reqs === null) return '';
    if (isPro()) { const n = propsPending().length; return `<button class="chip" data-cm="props">Proposte${n ? ` <span class="nb" style="background:#22a06b;color:var(--tx-onacc,#fff);border-radius:999px;padding:0 7px">${n}</span>` : ''}</button>`; }
    const n = propsPending().length; return `<button class="chip" data-cm="props">💡 Proponi uno spazio${n ? ` <span class="nb" style="background:#b26a00;color:#fff;border-radius:999px;padding:0 7px">${n}</span>` : ''}</button>`;
  }
  // dove può nascere: una community (o, per il coach, anche uno spazio di primo livello)
  const whereName = id => { if (id == null) return 'Una community nuova'; const x = space(id); return x ? x.icon + ' ' + x.name : 'Community non più disponibile'; };
  // cliente: modulo di proposta + le sue proposte
  function propose() {
    const sb = dc().sb, R = roots().filter(x => !x.locked), cr = cur == null ? null : rootOf(cur);
    const def = R.some(x => x.id === cr) ? cr : (R[0] ? R[0].id : '');
    const mine = () => (reqs || []).map(r => `<div class="rq"><span class="who"><b>${esc(r.icon + ' ' + r.name)}</b> <span style="color:${PST[r.status][1]};font-weight:700;font-size:13px">· ${PST[r.status][0]}</span>
        <small>${fmt(r.created_at)} · ${esc(whereName(r.parent_id))}${r.reply ? '<br>Il coach: «' + esc(r.reply) + '»' : ''}</small></span>
        ${r.status === 'pending' ? `<button class="btn ghost" data-pr="del:${r.id}">Ritira</button>` : r.space_id && space(r.space_id) ? `<button class="btn ghost" data-pr="open:${r.space_id}">Apri</button>` : ''}</div>`).join('');
    const body = () => { const np = propsPending().length;
      return `<b>Proponi uno spazio nella community</b><p class="note" style="margin:0">Il coach riceve la proposta e decide: se la approva così com'è lo spazio nasce come l'hai descritto, altrimenti lo adatta e lo attiva, oppure ti spiega perché no.</p>
      ${np >= 3 ? '<div class="cmInfo" style="margin:0">Hai già 3 proposte in attesa: aspetta la risposta del coach o ritirane una.</div>' : `<div class="row"><label>Icona<input data-f="icon" value="💬" maxlength="4"></label><label>Nome dello spazio<input data-f="name" maxlength="80" placeholder="es. Corsa del weekend, Ricette vegane, Mamme in forma"></label></div>
      <label>Descrizione (cosa si fa lì, la vedono tutti)<input data-f="descr" maxlength="500" placeholder="es. Uscite di corsa insieme e percorsi da condividere"></label>
      <label>Perché lo vuoi creare (lo legge solo il coach)<textarea data-f="purpose" rows="3" maxlength="1000" placeholder="es. Siamo in 5 a correre la domenica e vorremmo organizzarci qui invece che su WhatsApp"></textarea></label>
      <label>Dove<select data-f="parent">${R.map(x => `<option value="${x.id}" ${x.id === def ? 'selected' : ''}>Dentro a ${esc(x.icon + ' ' + x.name)}</option>`).join('')}<option value="" ${def === '' ? 'selected' : ''}>Una community nuova</option></select></label>
      <div class="caA" style="margin:4px 0 0"><button class="btn" data-pr="send">Invia al coach</button></div>`}
      ${(reqs || []).length ? `<fieldset><legend>Le tue proposte</legend>${mine()}</fieldset>` : ''}
      <div class="caA"><button class="btn ghost" data-x="no">Chiudi</button></div>`; };
    const o = modal(body(), async (e, o) => {
      const a = e.target.dataset && e.target.dataset.pr; if (!a) return; const v = f => o.querySelector(`[data-f="${f}"]`);
      if (a.startsWith('open:')) { o.remove(); openSpace(a.slice(5)); return; }
      let r, msg;
      if (a.startsWith('del:')) { if (!confirm('Ritirare la proposta?')) return; r = await sb.from('com_space_requests').delete().eq('id', +a.slice(4)); msg = 'Proposta ritirata'; }
      if (a === 'send') { const row = { pro_id: prof.pro_id, client_id: me.id, name: v('name').value.trim(), icon: v('icon').value.trim() || '💬', descr: v('descr').value.trim(), purpose: v('purpose').value.trim(), parent_id: v('parent').value ? +v('parent').value : null };
        if (!row.name) return toast('Dai un nome allo spazio'); if (!row.purpose) return toast('Scrivi al coach perché vuoi creare questo spazio');
        e.target.disabled = true; r = await sb.from('com_space_requests').insert(row); msg = 'Proposta inviata al coach'; if (r.error) e.target.disabled = false; }
      if (!r) return; if (r.error) return toast('Non inviata: ' + (/row-level/.test(r.error.message) ? 'in questo momento non puoi proporre spazi' : r.error.message));
      await load(); o.querySelector('.bx').innerHTML = body(); draw(); toast(msg);
    });
  }
  // coach: valuta le proposte
  function proposals() {
    const sb = dc().sb, cN = id => (clients.find(c => c.id === id) || {}).name || 'Cliente';
    let ed = null, ko = null;
    const where = sel => { const opts = []; roots().forEach(r => { opts.push([r.id, 'Dentro a ' + r.icon + ' ' + r.name]); kids(r.id).forEach(k => opts.push([k.id, '↳ dentro a ' + k.icon + ' ' + k.name])); });
      return `<select data-f="parent">${opts.map(([id, l]) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="" ${sel == null ? 'selected' : ''}>Community nuova a sé</option></select>`; };
    const card = r => `<div class="rq" style="display:grid;gap:6px;align-items:start"><span class="who"><b>${esc(cN(r.client_id))}</b> propone <b>${esc(r.icon + ' ' + r.name)}</b><small>${fmt(r.created_at)} · ${esc(whereName(r.parent_id))}</small></span>
        ${r.descr ? `<span style="font-size:14px">${esc(r.descr)}</span>` : ''}<span style="font-size:14px;background:var(--ice);border-radius:10px;padding:6px 10px"><b>Scopo:</b> ${esc(r.purpose || '—')}</span>
        ${ed === r.id ? `<div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:8px"><div class="row"><label>Icona<input data-f="icon" value="${esc(r.icon)}" maxlength="4"></label><label>Nome<input data-f="name" value="${esc(r.name)}" maxlength="80"></label></div>
          <label>Descrizione<input data-f="descr" value="${esc(r.descr)}" maxlength="500"></label><label>Dove${where(r.parent_id != null && space(r.parent_id) ? r.parent_id : null)}</label>
          <label>Chi scrive<select data-f="mode"><option value="open">Tutti (comunicazione attiva)</option><option value="read">Solo io (annunci)</option></select></label>
          <label>Messaggio al cliente (facoltativo)<input data-f="reply" maxlength="600" placeholder="es. L'ho messo dentro Allenamenti e cambiato nome"></label>
          <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-pp="edok:${r.id}">Approva con modifiche</button><button class="btn ghost" data-pp="cancel">Annulla</button></div></div>`
        : ko === r.id ? `<div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:8px"><label>Motivo per il cliente (facoltativo)<textarea data-f="reply" rows="2" maxlength="600" placeholder="es. Esiste già uno spazio simile: usa Ricette"></textarea></label>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-pp="kook:${r.id}">Conferma rifiuto</button><button class="btn ghost" data-pp="cancel">Annulla</button></div></div>`
        : `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-pp="ok:${r.id}">Approva così com'è</button><button class="btn ghost" data-pp="ed:${r.id}">Modifica e approva</button><button class="btn ghost" data-pp="ko:${r.id}">Rifiuta</button></div>`}</div>`;
    const body = () => { const P = propsPending(), D = (reqs || []).filter(r => r.status !== 'pending');
      return `<b>Proposte di nuovi spazi</b><p class="note" style="margin:0">I clienti propongono spazi con descrizione e scopo. Approvando così com'è lo spazio nasce subito come l'hanno previsto (visibile a tutti nella community scelta); con le modifiche lo adatti e si attiva lo stesso. Il cliente riceve la notifica dell'esito. Potrai sempre cambiarlo da Modifica.</p>
      <fieldset><legend>Da valutare (${P.length})</legend>${P.map(card).join('') || '<span class="note">Nessuna proposta in attesa.</span>'}</fieldset>
      ${D.length ? `<fieldset><legend>Già decise (${D.length})</legend>${D.map(r => `<div class="rq"><span class="who"><b>${esc(r.icon + ' ' + r.name)}</b> da ${esc(cN(r.client_id))} <span style="color:${PST[r.status][1]};font-weight:700;font-size:13px">· ${r.status === 'rejected' ? 'rifiutata' : r.status === 'approved' ? 'approvata' : 'approvata con modifiche'}</span><small>${r.decided_at ? fmt(r.decided_at) : ''}${r.reply ? ' · «' + esc(r.reply) + '»' : ''}</small></span>${r.space_id && space(r.space_id) ? `<button class="btn ghost" data-pp="open:${r.space_id}">Apri</button>` : ''}<button class="btn ghost" data-pp="rm:${r.id}" aria-label="Togli dall'elenco">✕</button></div>`).join('')}</fieldset>` : ''}
      <div class="caA"><button class="btn ghost" data-x="no">Chiudi</button></div>`; };
    const redraw = o => { o.querySelector('.bx').innerHTML = body(); };
    const o = modal(body(), async (e, o) => {
      const a = e.target.dataset && e.target.dataset.pp; if (!a) return; const [k, id] = a.split(':'), v = f => o.querySelector(`[data-f="${f}"]`);
      if (k === 'ed') { ed = +id; ko = null; return redraw(o); } if (k === 'ko') { ko = +id; ed = null; return redraw(o); } if (k === 'cancel') { ed = ko = null; return redraw(o); }
      if (k === 'open') { o.remove(); openSpace(id); return; }
      let r, msg;
      if (k === 'rm') { r = await sb.from('com_space_requests').delete().eq('id', +id); msg = 'Tolta dall\'elenco'; }
      else { e.target.disabled = true;
        const args = k === 'ok' ? { rid: +id, act: 'approve' } : k === 'edok' ? { rid: +id, act: 'approve_edit', p_name: v('name').value.trim(), p_icon: v('icon').value.trim(), p_descr: v('descr').value.trim(), p_parent: v('parent').value ? +v('parent').value : null, p_mode: v('mode').value, p_reply: v('reply').value.trim() } : { rid: +id, act: 'reject', p_reply: v('reply').value.trim() };
        if (k === 'edok' && !args.p_name) { e.target.disabled = false; return toast('Dai un nome allo spazio'); }
        r = await sb.rpc('space_req_decide', args); msg = k === 'kook' ? 'Proposta rifiutata: il cliente riceve la notifica' : 'Spazio creato e attivo: il cliente riceve la notifica';
        if (r.error) e.target.disabled = false; }
      if (r.error) return toast('Non salvato: ' + r.error.message);
      ed = ko = null; await load(); redraw(o); draw(); toast(msg);
    });
  }

  /* ---------------- coach: i suoi metodi di pagamento (qualsiasi provider, bonifico, altro) ---------------- */
  function payMethods() {
    const sb = dc().sb, KN = { link: 'Link di pagamento', bank: 'Bonifico bancario', other: 'Altro (istruzioni)' };
    let ed = null;
    const form = m => `<fieldset><legend>${m.id ? 'Modifica metodo' : 'Nuovo metodo'}</legend>
      <label>Tipo<select data-f="kind">${Object.entries(KN).map(([k, l]) => `<option value="${k}" ${m.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Nome che vede il cliente<input data-f="label" maxlength="80" value="${esc(m.label || '')}" placeholder="es. Carta (Stripe), Whop, PayPal, Bonifico, Contanti in studio"></label>
      <label data-k="link">Link (https://…)<input data-f="url" maxlength="500" value="${esc(m.url || '')}" placeholder="https://whop.com/… , https://buy.stripe.com/… , https://paypal.me/…"></label>
      <label data-k="bank">Intestatario<input data-f="holder" maxlength="120" value="${esc(m.holder || '')}"></label>
      <label data-k="bank">IBAN<input data-f="iban" maxlength="40" value="${esc(m.iban || '')}" placeholder="IT00 X000 0000 0000 0000 0000 000"></label>
      <label data-k="bank">Banca (facoltativo)<input data-f="bank" maxlength="120" value="${esc(m.bank || '')}"></label>
      <label><span data-n>${m.kind === 'bank' ? 'Causale (vuota = nome dello spazio e del cliente)' : m.kind === 'other' ? 'Istruzioni per il cliente' : 'Nota (facoltativa)'}</span><textarea data-f="notes" rows="2" maxlength="600">${esc(m.notes || '')}</textarea></label>
      <label class="ck"><input type="checkbox" data-f="active" ${m.active !== false ? 'checked' : ''}> Attivo (lo vedono i clienti)</label>
      <div class="caA" style="margin:4px 0 0"><button class="btn" data-pm="save">Salva</button>${m.id ? '<button class="btn ghost" data-pm="del">Elimina</button>' : ''}<button class="btn ghost" data-pm="cancel">Annulla</button></div></fieldset>`;
    const body = () => `<b>I tuoi metodi di pagamento</b><p class="note" style="margin:0">Li vedono i clienti quando devono pagare uno spazio riservato. Aggiungi quelli che usi: link di qualsiasi servizio (Stripe, Whop, PayPal, Satispay, SumUp…), bonifico, contanti o altro. Il pagamento arriva a te; nell'app confermi tu l'accesso.</p>
      ${(pms || []).map(m => `<div class="rq"><span class="who"><b>${esc(m.label)}</b>${m.active ? '' : ' (disattivato)'}<small>${KN[m.kind]}${m.kind === 'bank' && m.iban ? ' · ' + esc(m.iban) : m.url ? ' · ' + esc(m.url) : ''}</small></span><button class="btn ghost" data-pm="ed:${m.id}">Modifica</button></div>`).join('') || '<span class="note">Nessun metodo ancora.</span>'}
      ${ed ? form(ed) : '<button class="btn ghost" data-pm="new" style="justify-self:start">+ Aggiungi metodo</button>'}
      <div class="caA"><button class="btn ghost" data-x="no">Chiudi</button></div>`;
    const sync = o => { const k = o.querySelector('[data-f="kind"]'); if (!k) return; o.querySelectorAll('[data-k]').forEach(x => x.hidden = x.dataset.k !== k.value);
      o.querySelector('[data-n]').textContent = k.value === 'bank' ? 'Causale (vuota = nome dello spazio e del cliente)' : k.value === 'other' ? 'Istruzioni per il cliente' : 'Nota (facoltativa)'; };
    const redraw = o => { o.querySelector('.bx').innerHTML = body(); sync(o); };
    const o = modal(body(), async (e, o) => {
      const a = e.target.dataset && e.target.dataset.pm; if (!a) return;
      if (a === 'new') { ed = { kind: 'link', active: true }; return redraw(o); } if (a === 'cancel') { ed = null; return redraw(o); }
      if (a.startsWith('ed:')) { ed = Object.assign({}, pms.find(m => m.id === +a.slice(3))); return redraw(o); }
      let r;
      if (a === 'del') { if (!confirm('Eliminare questo metodo di pagamento?')) return; r = await sb.from('pay_methods').delete().eq('id', ed.id); }
      if (a === 'save') { const v = f => o.querySelector(`[data-f="${f}"]`);
        const row = { kind: v('kind').value, label: v('label').value.trim(), url: v('url').value.trim(), holder: v('holder').value.trim(), iban: v('iban').value.replace(/\s+/g, ' ').trim().toUpperCase(), bank: v('bank').value.trim(), notes: v('notes').value.trim(), active: v('active').checked };
        if (row.kind !== 'link') row.url = ''; if (row.kind !== 'bank') { row.holder = ''; row.iban = ''; row.bank = ''; }
        if (!row.label) return toast('Dai un nome al metodo'); if (row.kind === 'link' && !/^https:\/\/\S+$/i.test(row.url)) return toast('Il link deve iniziare con https://');
        if (row.kind === 'bank' && row.iban.replace(/\s/g, '').length < 15) return toast('IBAN non valido'); if (row.kind === 'other' && !row.notes) return toast('Scrivi le istruzioni per il cliente');
        r = ed.id ? await sb.from('pay_methods').update(row).eq('id', ed.id) : await sb.from('pay_methods').insert(Object.assign({ pro_id: me.id, sort: (pms || []).length }, row)); }
      if (!r) return; if (r.error) return toast('Non salvato: ' + r.error.message);
      ed = null; const pm = await sb.from('pay_methods').select('*').eq('pro_id', me.id).order('sort').order('id'); pms = pm.data || []; redraw(o); toast(a === 'del' ? 'Metodo eliminato' : 'Metodo salvato');
    });
    o.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.f === 'kind') sync(o); });
  }

  /* ---------------- coach: spazi, community libera, blocchi ---------------- */
  function modal(html, onClick) {
    const o = document.createElement('div'); o.className = 'pshO cmE'; o.innerHTML = `<div class="bx" role="dialog">${html}</div>`; document.body.appendChild(o);
    o.addEventListener('click', e => { if (e.target === o || (e.target.dataset && e.target.dataset.x === 'no')) return o.remove(); onClick(e, o); }); return o;
  }
  const ckList = (name, items, sel) => `<div class="lst">${items.map(i => `<label class="ck"><input type="checkbox" name="${name}" value="${esc(i.id)}" ${sel.includes(i.id) ? 'checked' : ''}> ${i.parent_id ? '↳ ' : ''}${i.visible === false ? '🔒 ' : ''}${esc(i.name)}</label>`).join('') || '<span class="note">Nessuno</span>'}</div>`;
  function editSpace(s) {
    s = Object.assign({ name: '', icon: '💬', descr: '', parent_id: null, audience: 'all', groups: [], clients: [], mode: 'open', comments: true, visible: true, blocked_users: [], blocked_groups: [], sort: (spaces || []).length,
      lock_preview: false, unlock: 'none', price: null, pay_url: '', contact: '', teaser: '', offers: [] }, s || {});
    const isComm = s.id ? !s.parent_id : (s._comm || !s.parent_id), accOk = acc !== null;
    const aud = s.id && s.audience === 'clients' && !(s.clients || []).length ? 'none' : s.audience;
    // "Dentro a": le community e i loro spazi (al massimo community → spazio → sottospazio)
    const par = [], hgt = id => kids(id).length ? 1 + Math.max(...kids(id).map(k => hgt(k.id))) : 0;
    roots().filter(x => x.id !== s.id).forEach(r => { par.push([r, '']); kids(r.id).filter(x => x.id !== s.id).forEach(k => par.push([k, '↳ '])); });
    modal(`<b>${s.id ? (isComm ? 'Modifica community' : 'Modifica spazio') : (isComm ? 'Nuova community' : 'Nuovo spazio')}</b>
      ${isComm && !s.id ? '<p class="note" style="margin:0">Una community è separata dalle altre: ha la sua bacheca e i suoi spazi. Es. una libera per tutti e una privata per chi ha un pacchetto.</p>' : ''}
      <div class="row"><label>Icona<input data-f="icon" value="${esc(s.icon)}" maxlength="4"></label><label>Nome<input data-f="name" value="${esc(s.name)}" maxlength="80" placeholder="${isComm ? 'es. Community libera, Community privata' : 'es. Ricette, Dirette riservate'}"></label></div>
      <label>Descrizione<input data-f="descr" value="${esc(s.descr)}" maxlength="500"></label>
      <label>Dentro a<select data-f="parent_id"><option value="">Nessuno: è una community a sé</option>${par.map(([p, pre]) => `<option value="${p.id}" ${p.id === s.parent_id ? 'selected' : ''}>${pre}${esc(p.icon + ' ' + p.name)}</option>`).join('')}</select></label>
      <fieldset><legend>Chi ha accesso</legend>${[['all', 'Tutti i clienti nella community'], ['groups', 'Solo alcuni gruppi'], ['clients', 'Solo alcuni clienti']].concat(accOk ? [['none', 'Solo chi ottiene l\'accesso (pagamento, richiesta o pacchetto)']] : []).map(([v, l]) => `<label class="ck"><input type="radio" name="aud" value="${v}" ${aud === v ? 'checked' : ''}> ${l}</label>`).join('')}
        <div data-aud="groups" ${aud === 'groups' ? '' : 'hidden'}>${groups.some(g => g.visible === false) ? '<p class="note" style="margin:4px 0">🔒 = tua categoria privata: i membri entrano nello spazio ma non vedono il nome della categoria.</p>' : ''}${ckList('g', groups, s.groups || [])}</div><div data-aud="clients" ${aud === 'clients' ? '' : 'hidden'}>${ckList('c', clients, s.clients || [])}</div>
        <label class="ck"><input type="checkbox" data-f="visible" ${s.visible ? 'checked' : ''}> Visibile ai clienti (togli la spunta per prepararlo in privato)</label>${s.parent_id ? '<span class="note">Se la community o lo spazio che lo contiene è nascosto o riservato, vale anche per questo.</span>' : ''}</fieldset>
      ${accOk ? `<fieldset><legend>Chi non ha accesso</legend>
        <label class="ck"><input type="radio" name="lp" value="0" ${s.lock_preview ? '' : 'checked'}> Non vede ${isComm ? 'questa community' : 'questo spazio'}</label>
        <label class="ck"><input type="radio" name="lp" value="1" ${s.lock_preview ? 'checked' : ''}> Lo vede bloccato: titolo e anteprima, non i contenuti né la conversazione</label>
        <div data-lp ${s.lock_preview ? '' : 'hidden'} style="display:grid;gap:8px">
          <label>Anteprima (cosa trova chi entra)<textarea data-f="teaser" rows="2" maxlength="1000" placeholder="es. Dirette settimanali, schede extra e Q&A con me.">${esc(s.teaser)}</textarea></label>
          <span class="note">Come si entra</span>
          ${[['pay', 'Pagando una somma'], ['request', 'Chiedendo a te: approvi tu chi entra'], ['none', 'Nessuna richiesta: l\'accesso lo dai solo tu']].map(([v, l]) => `<label class="ck"><input type="radio" name="un" value="${v}" ${s.unlock === v ? 'checked' : ''}> ${l}</label>`).join('')}
          <div data-un="pay" ${s.unlock === 'pay' ? '' : 'hidden'} style="display:grid;gap:8px"><div class="row" style="grid-template-columns:110px 1fr"><label>Prezzo €<input data-f="price" type="number" min="0" step="0.01" value="${s.price == null ? '' : esc(s.price)}"></label><label>Link di pagamento solo per questo (facoltativo)<input data-f="pay_url" value="${esc(s.pay_url)}" maxlength="500" placeholder="https://… (Stripe, Whop, PayPal, Satispay, qualsiasi)"></label></div>
            <span class="note">Il cliente vede questo link e ${pms && pms.filter(m => m.active).length ? 'i tuoi metodi di pagamento (' + pms.filter(m => m.active).map(m => esc(m.label)).join(', ') + ')' : 'i metodi che aggiungi in Pagamenti (bonifico, link, altro)'}, paga e preme «Ho pagato»: ti arriva in Accessi e in chat, controlli e approvi.</span></div>
          <div data-un="request" ${s.unlock === 'request' ? '' : 'hidden'}><label>Contatto o istruzioni per chi chiede<input data-f="contact" value="${esc(s.contact)}" maxlength="300" placeholder="es. Scrivimi perché vuoi entrare, oppure WhatsApp 333…"></label></div>
        </div>
        ${offers.length ? `<span class="note">Entra subito chi ha attivo uno di questi pacchetti</span>${ckList('of', offers.map(x => ({ id: x.id, name: x.name + (x.active ? '' : ' (nascosto)') })), s.offers || [])}` : '<span class="note">Quando crei dei pacchetti in Abbonamento potrai includere questo accesso in un pacchetto.</span>'}
      </fieldset>` : ''}
      <fieldset><legend>Chi scrive</legend><label class="ck"><input type="radio" name="mode" value="open" ${s.mode === 'open' ? 'checked' : ''}> Tutti (comunicazione attiva)</label><label class="ck"><input type="radio" name="mode" value="read" ${s.mode === 'read' ? 'checked' : ''}> Solo io (annunci, sola lettura)</label>
        <label class="ck"><input type="checkbox" data-f="comments" ${s.comments ? 'checked' : ''}> I clienti possono commentare</label></fieldset>
      <fieldset><legend>Bloccati: leggono ma non scrivono né commentano</legend><span class="note">Clienti</span>${ckList('bu', clients, s.blocked_users || [])}<span class="note">Gruppi</span>${ckList('bg', groups, s.blocked_groups || [])}</fieldset>
      <label>Ordine<input type="number" data-f="sort" value="${+s.sort || 0}" min="0" max="999"></label>
      <div class="caA"><button class="btn" data-x="ok">Salva</button>${s.id ? '<button class="btn ghost" data-x="del">Elimina</button>' : ''}<button class="btn ghost" data-x="no">Annulla</button></div>`, async (e, o) => {
      const x = e.target.dataset && e.target.dataset.x;
      if (e.target.name === 'aud') o.querySelectorAll('[data-aud]').forEach(d => d.hidden = d.dataset.aud !== e.target.value);
      if (e.target.name === 'lp') o.querySelector('[data-lp]').hidden = e.target.value !== '1';
      if (e.target.name === 'un') o.querySelectorAll('[data-un]').forEach(d => d.hidden = d.dataset.un !== e.target.value);
      const sb = dc().sb;
      if (x === 'del') { if (!confirm(`Eliminare «${s.name}», ${isComm ? 'tutti i suoi spazi' : 'i suoi sottospazi'} e tutti i loro post?`)) return; const r = await sb.from('com_spaces').delete().eq('id', s.id); if (r.error) return toast(r.error.message); o.remove(); cur = null; await load(); draw(); toast(isComm ? 'Community eliminata' : 'Spazio eliminato'); }
      if (x !== 'ok') return;
      const v = f => o.querySelector(`[data-f="${f}"]`); const ck = n => [...o.querySelectorAll(`input[name="${n}"]:checked`)].map(i => i.value);
      let au = (o.querySelector('input[name=aud]:checked') || {}).value || 'all';
      const row = { name: v('name').value.trim(), icon: v('icon').value.trim() || '💬', descr: v('descr').value.trim(), parent_id: v('parent_id').value ? +v('parent_id').value : null,
        audience: au === 'none' ? 'clients' : au, groups: ck('g').map(Number), clients: au === 'none' ? [] : ck('c'), mode: (o.querySelector('input[name=mode]:checked') || {}).value || 'open',
        comments: v('comments').checked, visible: v('visible').checked, blocked_users: ck('bu'), blocked_groups: ck('bg').map(Number), sort: +v('sort').value || 0, updated_at: new Date().toISOString() };
      if (accOk) {
        const un = (o.querySelector('input[name=un]:checked') || {}).value || 'none', pr = v('price').value.trim(), pu = v('pay_url').value.trim();
        Object.assign(row, { lock_preview: (o.querySelector('input[name=lp]:checked') || {}).value === '1', unlock: un, price: pr === '' ? null : Math.round(+pr * 100) / 100, pay_url: pu, contact: v('contact').value.trim(), teaser: v('teaser').value.trim(), offers: ck('of').map(Number) });
        if (pr !== '' && !(isFinite(+pr) && +pr >= 0)) return toast('Prezzo non valido');
        if (pu && !/^https:\/\/\S+$/i.test(pu)) return toast('Il link di pagamento deve iniziare con https://');
        if (row.lock_preview && un === 'pay' && row.price == null) return toast('Metti il prezzo');
      }
      if (!row.name) return toast(isComm && !row.parent_id ? 'Dai un nome alla community' : 'Dai un nome allo spazio');
      if (row.audience === 'groups' && !row.groups.length) return toast('Scegli almeno un gruppo');
      if (au === 'clients' && !row.clients.length) return toast('Scegli almeno un cliente');
      if (row.parent_id && s.id && levelOf(row.parent_id) + 1 + hgt(s.id) > 2) return toast('Troppi livelli: al massimo community → spazio → sottospazio');
      e.target.disabled = true;
      const r = s.id ? await sb.from('com_spaces').update(row).eq('id', s.id).select().single() : await sb.from('com_spaces').insert(Object.assign({ pro_id: me.id }, row)).select().single();
      if (r.error) { e.target.disabled = false; return toast('Non salvato: ' + r.error.message); }
      o.remove(); await load(); cur = r.data.id; mView = 'feed'; draw(); toast(row.parent_id ? 'Spazio salvato' : 'Community salvata');
    });
  }
  async function makeFree() {
    const sb = dc().sb; const base = (spaces || []).length;
    const p = await sb.from('com_spaces').insert({ pro_id: me.id, name: FREE[0][0], icon: FREE[0][1], descr: FREE[0][2], sort: base, audience: 'all', mode: 'open', comments: true, visible: true }).select().single();
    if (p.error) return toast('Non creato: ' + p.error.message);
    const r = await sb.from('com_spaces').insert(FREE.slice(1).map((f, i) => ({ pro_id: me.id, parent_id: p.data.id, name: f[0], icon: f[1], descr: f[2], sort: i, audience: 'all', mode: 'open', comments: true, visible: true }))).select();
    if (r.error) toast('Sottospazi non creati: ' + r.error.message); else toast('Community libera creata: rinomina o aggiungi sezioni da Modifica');
    await load(); cur = p.data.id; mView = 'feed'; draw();
  }
  function people() {
    modal(`<b>Persone e blocchi</b><p class="note" style="margin:0">Un cliente bloccato in tutta la community legge ma non può pubblicare né commentare da nessuna parte. Per bloccarlo solo in uno spazio usa Modifica su quello spazio.</p>
      <div class="lst" style="max-height:50vh">${clients.map(c => `<label class="ck"><input type="checkbox" data-ban="${c.id}" ${bans[c.id] ? 'checked' : ''}> ${esc(c.name)}</label>`).join('') || '<span class="note">Nessun cliente.</span>'}</div>
      <div class="caA"><button class="btn ghost" data-x="no">Chiudi</button></div>`, async e => {
      const b = e.target.dataset && e.target.dataset.ban; if (!b) return;
      const v = e.target.checked; const r = await dc().sb.from('coach_clients').upsert({ client_id: b, pro_id: me.id, com_ban: v }, { onConflict: 'client_id' });
      if (r.error) { e.target.checked = !v; return toast('Non salvato: ' + r.error.message); } if (v) bans[b] = true; else delete bans[b]; toast(v ? 'Bloccato nella community' : 'Sbloccato');
    });
  }

  async function setOn(v) {
    const sb = dc().sb; const prefs = Object.assign({}, prof.prefs || {}, { community: v });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return; }
    prof.prefs = prefs; if (v) { await load(); toast('Benvenuto nella community'); } else { posts = []; toast('Sei uscito dalla community'); }
    badge(); draw(); sub();
  }
  // "segna non letto": l'ultimo post degli altri in questo spazio torna da leggere, finché non riapri lo spazio
  const keepC = new Set();
  addEventListener('hashchange', () => { if (location.hash === '#community') keepC.clear(); });
  function markUnread() {
    const k = sKey(cur), L = posts.filter(p => sKey(spOf(p)) === k && p.author !== me.id); if (!L.length) return;
    const m = L.reduce((a, p) => p.created_at > a ? p.created_at : a, '');
    const s = seenGet(); s[k] = new Date(Date.parse(m) - 1).toISOString(); try { localStorage.setItem('comSeen2:' + me.id, JSON.stringify(s)); } catch (e) {}
    keepC.add(k); if (innerWidth < 900) mView = 'list'; badge(); draw(); toast('Segnato come non letto');
  }
  function markSeen() {
    if (!me) return; const k = sKey(cur); if (keepC.has(k)) return; const m = posts.filter(p => sKey(spOf(p)) === k).reduce((a, p) => p.created_at > a ? p.created_at : a, ''); if (!m) return;
    setTimeout(() => { if (location.hash === '#community' && sKey(cur) === k && !keepC.has(k) && (mView === 'feed' || innerWidth >= 900 || !((spaces || []).length > 0 || isPro()))) { const s = seenGet(); s[k] = m; localStorage.setItem('comSeen2:' + me.id, JSON.stringify(s)); badge(); box.querySelectorAll(`[data-sp="${k}"] .nb`).forEach(x => x.remove()); } }, 3000);
  }
  function sub() {
    const sb = dc().sb; if (chan) { sb.removeChannel(chan); chan = null; } if (!owner() || !on()) return;
    chan = sb.channel('com-' + me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'com_posts', filter: `pro_id=eq.${owner()}` }, async ({ new: n }) => { if (n.author === me.id) return; await load(); if (!posts.some(p => p.id === n.id)) return; const s = n.space_id != null ? space(n.space_id) : null; toast(`${n.author_name || 'Nuovo post'} ha pubblicato in ${s ? s.name : 'community'}`); if (location.hash === '#community') { draw(); markSeen(); } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'com_comments' }, async ({ new: n }) => { if (n.author === me.id || !posts.some(p => p.id === n.post_id)) return; coms.push(n); if (posts.some(p => p.id === n.post_id && p.author === me.id)) toast(`${n.author_name || 'Qualcuno'} ha commentato il tuo post`); if (location.hash === '#community') draw(); })
      // accessi agli spazi riservati: al coach arrivano le richieste, al cliente l'esito
      .on('postgres_changes', isPro() ? { event: 'INSERT', schema: 'public', table: 'com_access', filter: `pro_id=eq.${me.id}` } : { event: '*', schema: 'public', table: 'com_access', filter: `client_id=eq.${me.id}` }, async ({ new: n }) => {
        const was = isPro() ? null : JSON.stringify((spaces || []).map(x => [x.id, x.locked])); await load();
        if (isPro()) { if (n && n.status === 'pending') toast(`${(clients.find(c => c.id === n.client_id) || {}).name || 'Un cliente'} chiede l'accesso a «${(space(n.space_id) || {}).name || 'uno spazio'}»`); }
        else if (n && n.status === 'active' && was !== JSON.stringify((spaces || []).map(x => [x.id, x.locked]))) toast(`Accesso attivato: «${(space(n.space_id) || {}).name || 'spazio'}»`);
        if (location.hash === '#community') draw(); })
      // proposte di nuovi spazi: al coach arrivano le nuove, al cliente l'esito
      .on('postgres_changes', { event: '*', schema: 'public', table: 'com_space_requests', filter: `${isPro() ? 'pro_id' : 'client_id'}=eq.${me.id}` }, async ({ eventType, new: n }) => {
        await load();
        if (isPro() && eventType === 'INSERT') toast(`${(clients.find(c => c.id === n.client_id) || {}).name || 'Un cliente'} propone lo spazio «${n.name}»`);
        if (!isPro() && eventType === 'UPDATE' && n && n.status !== 'pending') toast(n.status === 'rejected' ? `Proposta «${n.name}» non approvata` : `Il tuo spazio è attivo: «${(space(n.space_id) || n).name}»`);
        if (location.hash === '#community') draw(); else badge(); })
      .subscribe();
  }
  async function start() {
    const d = dc(); me = d.me; prof = d.prof; if (!me || !prof) { draw(); return; }
    if (started === me.id) return; started = me.id; cur = null; mView = 'list';
    await load(); sub(); if (location.hash === '#community') { draw(); markSeen(); }
  }
  addEventListener('hashchange', () => { if (location.hash === '#community') { if (me) load().then(() => { draw(); markSeen(); }); else draw(); } });
  addEventListener('dc-auth', () => { started = null; start(); });
  if (window.DC) start(); else draw();
})();
