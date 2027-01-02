/* Chat flottanti (lato professionista): una o più chat con i clienti aperte sopra qualsiasi sezione
   (anche sopra l'editor del piano), spostabili, ridimensionabili, riducibili alla sola barra del titolo,
   e che restano aperte cambiando sezione o riavviando l'app (localStorage fchat:<uid>).
   Telefono (≤ 700 px): ogni chat è una bolla con la foto/iniziali; un tocco la apre dal basso, "Riduci" la rimette a bolla.
   Aperture: FCHAT.open(cid, nome); pulsante "In finestra" nella chat di Messaggi; "Chat in finestra" nella scheda cliente;
   menu del nome (cnlink.js, tasto destro / pressione prolungata); pulsante 💬 flottante con elenco clienti; Ctrl+Shift+M.
   I messaggi sono gli stessi della sezione Messaggi (tabella messages): stesso invio, stessi segnaposto {nome}. */
(() => {
  if (window.FCHAT) return;
  const Z = 2147470000, MOB = matchMedia('(max-width:700px)'), MINW = 260, MINH = 240;
  const css = `
.fcW{position:fixed;z-index:${Z};display:flex;flex-direction:column;background:var(--card,#fff);color:var(--tx,#0b1b33);border:1px solid rgba(11,79,176,.18);border-radius:14px;box-shadow:0 18px 48px rgba(11,40,90,.28),0 3px 10px rgba(0,0,0,.12);overflow:hidden;resize:both;min-width:${MINW}px;min-height:${MINH}px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);font-size:14px}
.fcW.min{resize:none;height:auto!important;min-height:0;width:260px!important}
.fcW.min .fcM,.fcW.min .fcF{display:none}
.fcH{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 10px;background:linear-gradient(180deg,var(--blu,#1572e8),#0b5fd0);color:#fff;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;flex:none}
.fcW.drag .fcH{cursor:grabbing}
.fcAv{flex:none;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.22);display:grid;place-items:center;font:700 12px/1 system-ui;overflow:hidden;color:#fff}
.fcAv img,.fcBub img{width:100%;height:100%;object-fit:cover;display:block}
.fcN{flex:1;min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fcH .cnL{color:#fff;text-decoration-color:rgba(255,255,255,.6)}.fcH .cnL:hover{color:#fff}
.fcU{flex:none;min-width:20px;height:20px;border-radius:10px;background:#d93025;color:#fff;font:700 11px/20px system-ui;text-align:center;padding:0 5px}
.fcH button{flex:none;width:30px;height:30px;border:0;border-radius:8px;background:rgba(255,255,255,.14);color:#fff;font:600 16px/1 system-ui;cursor:pointer;display:grid;place-items:center;padding:0}
.fcH button:hover{background:rgba(255,255,255,.28)}
.fcH button svg{width:16px;height:16px}
.fcW>.fdBox{flex:none!important;margin:0!important;padding:6px 8px;background:var(--card,#fff);border-bottom:1px solid rgba(11,79,176,.1)}.fcW>.fdBox input.fdQ{min-height:38px}.fcW>.fdN{flex:none;margin:0;padding:2px 10px 4px}
.fcW:not(.fcS)>.fdBox,.fcW:not(.fcS)>.fdN,.fcW.min>.fdBox,.fcW.min>.fdN{display:none!important}
.fcH button.on{background:#fff;color:var(--blu,#1572e8)}
.fcM{flex:1;min-height:0;overflow-y:auto;padding:10px;background:var(--bg2,#f3f7fd);overscroll-behavior:contain}
.fcD{text-align:center;font-size:11.5px;opacity:.6;margin:8px 0 4px}
.fcB{max-width:85%;margin:3px 0;padding:7px 10px;border-radius:12px;white-space:pre-wrap;word-wrap:break-word;line-height:1.35;background:var(--card,#fff);border:1px solid rgba(11,79,176,.1);width:fit-content}
.fcB.out{margin-left:auto;background:var(--blu,#1572e8);color:#fff;border-color:transparent}
.fcB.out .ch-tk{color:rgba(255,255,255,.72)}.fcB.out .ch-tk.r{color:#7df3ff;filter:drop-shadow(0 0 1px rgba(0,0,0,.35))}
.fcB.ai{border-style:dashed}
.fcB small{display:block;font-size:10.5px;opacity:.7;margin-top:3px;text-align:right}
.fcB img{max-width:100%;border-radius:8px;display:block;cursor:pointer}
.fcB a{color:inherit;text-decoration:underline}
.fcB .fcPl{border:0;background:rgba(0,0,0,.08);color:inherit;border-radius:8px;padding:5px 9px;font:inherit;cursor:pointer}
.fcB.out .fcPl{background:rgba(255,255,255,.2)}
.fcB audio{width:220px;max-width:100%;height:34px;display:block}
.fcB .fcTr{font-size:12.5px;opacity:.85;margin-top:4px;font-style:italic}
.fcE{opacity:.65;text-align:center;padding:20px 8px;font-size:13px}
.fcMore{display:block;margin:0 auto 6px;border:0;background:none;color:var(--blu,#1572e8);font:600 12.5px system-ui;cursor:pointer}
.fcF{flex:none;display:flex;gap:6px;align-items:flex-end;padding:8px;border-top:1px solid rgba(11,79,176,.1);background:var(--card,#fff)}
.fcF .fcMic{flex:none;width:36px;height:36px;padding:0;border-radius:50%;background:var(--card,#fff);color:var(--blu,#1572e8);border:1px solid rgba(11,79,176,.25);display:grid;place-items:center;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.fcF .fcMic svg{width:19px;height:19px;pointer-events:none}
.fcF.rec .fcMic{background:#e53935;color:#fff;border-color:#e53935;transform:scale(1.15)}
.fcF.rec .fcCam{display:none}
.fcB video{max-width:100%;max-height:280px;border-radius:8px;display:block;background:#000}
.fcRec{display:none;flex:1;align-items:center;gap:8px;min-height:36px;font-weight:700;font-variant-numeric:tabular-nums;overflow:hidden}
.fcRec i{width:10px;height:10px;border-radius:50%;background:#e53935;flex:none;animation:fcRp 1s infinite}@keyframes fcRp{50%{opacity:.3}}
.fcRec .h{font-weight:500;font-size:12px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fcF .fcRec .fcRx{display:none;margin-left:auto;background:transparent;color:inherit;border:1px solid rgba(11,79,176,.25);height:32px;padding:0 10px;font-weight:600}
.fcF.rec .fcRec{display:flex}.fcF.rec textarea{display:none}.fcF.rec.lock .fcRec .h{display:none}.fcF.rec.lock .fcRx{display:block}
.fcF:not(.rec):not(.lock) .fcRec{display:none}
.fcF textarea{flex:1;resize:none;border:1px solid rgba(11,79,176,.2);border-radius:10px;padding:8px 10px;font:inherit;max-height:120px;min-height:36px;background:var(--card,#fff);color:inherit}
.fcF button{flex:none;border:0;border-radius:10px;background:var(--blu,#1572e8);color:#fff;font:600 13.5px system-ui;padding:0 12px;height:36px;cursor:pointer}
.fcBub{position:fixed;z-index:${Z};width:52px;height:52px;border-radius:50%;border:3px solid #fff;background:var(--blu,#1572e8);color:#fff;display:grid;place-items:center;font:700 15px/1 system-ui;box-shadow:0 8px 22px rgba(11,79,176,.35),0 2px 6px rgba(0,0,0,.18);touch-action:none;-webkit-user-select:none;user-select:none;cursor:pointer;padding:0;overflow:visible}
.fcBub>span.i{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center}
.fcBub .fcU{position:absolute;top:-5px;right:-5px;border:2px solid #fff}
.fcBub.drag{transform:scale(1.08)}
#fcBtn{position:fixed;right:22px;bottom:calc(var(--sab,0px) + 166px);z-index:${Z + 5000};width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:#0b1b33;color:#fff;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.28);cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none;padding:0}
#fcBtn svg{width:22px;height:22px;pointer-events:none}
#fcBtn[hidden]{display:none}
.fcPk{position:fixed;z-index:${Z + 6000};width:300px;max-width:calc(100vw - 16px);max-height:min(440px,70vh);display:flex;flex-direction:column;background:var(--card,#fff);color:var(--tx,#0b1b33);border:1px solid rgba(11,79,176,.18);border-radius:14px;box-shadow:0 18px 48px rgba(11,40,90,.3);overflow:hidden}
.fcPk b{padding:10px 12px 4px;font-size:13px}
.fcPk input{margin:6px 10px;padding:8px 10px;border:1px solid rgba(11,79,176,.2);border-radius:10px;font:inherit;background:var(--card,#fff);color:inherit}
.fcPk .l{overflow-y:auto;padding:0 6px 8px}
.fcPk .l button{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;color:inherit;text-align:left;padding:8px;border-radius:8px;font:inherit;cursor:pointer}
.fcPk .l button:hover,.fcPk .l button.on{background:rgba(21,114,232,.09)}
.fcPk .l .fcAv{background:var(--blu,#1572e8)}
@media (max-width:700px){
 .fcW{left:0!important;right:0!important;top:auto!important;bottom:0!important;width:auto!important;height:min(72vh,600px)!important;border-radius:16px 16px 0 0;resize:none;padding-bottom:var(--sab,0px);min-width:0;max-width:none;max-height:none}
 .fcW.min{display:none}
 body.fcSheet #asFab,body.fcSheet #fcBtn,body.fcSheet .fcBub{display:none!important}
}
@media (min-width:701px){.fcBub{display:none}}
@media print{.fcW,.fcBub,#fcBtn,.fcPk{display:none!important}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || '?';
  const tm = d => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const dy = d => new Date(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const isPro = () => !!(window.DC && DC.prof && DC.prof.role === 'pro' && DC.me && DC.sb);
  const IC = {
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 4h6v6M20 4l-8 8M10 20H4v-6M4 20l8-8"/></svg>',
    min: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 15l6-6 6 6"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
    find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1.1-4.6A8 8 0 1121 12z"/><path d="M12 9v6M9 12h6"/></svg>'
  };

  let S = { wins: [], act: null, btn: null }; // wins: {cid,name,x,y,w,h,min,by}
  const M = {}; // cid -> {list, done, loading}
  const DOM = {}; // cid -> {w (finestra), b (bolla)}
  let me = null, sb = null, chan = null, zTop = 0, ready = false;
  const KEY = () => 'fchat:' + (me && me.id);
  const save = () => { try { localStorage.setItem(KEY(), JSON.stringify({ wins: S.wins, act: S.act, btn: S.btn })); } catch (e) {} };
  const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY()) || 'null'); if (o && Array.isArray(o.wins)) S = { wins: o.wins.filter(w => w && w.cid).slice(0, 8), act: o.act || null, btn: o.btn || null }; } catch (e) {} };
  const win = cid => S.wins.find(w => w.cid === cid);
  const vw = () => document.documentElement.clientWidth || innerWidth, vh = () => innerHeight;
  const mobile = () => MOB.matches;

  /* ---------- dati ---------- */
  const avOf = cid => { const el = document.querySelector(`.ch-av[data-cid="${CSS.escape(cid)}"] img, .clxAv[data-cid="${CSS.escape(cid)}"] img`); return el && el.src && !/^data:,?$/.test(el.src) ? el.src : ''; };
  async function fetchMsgs(cid, older) {
    const box = M[cid] || (M[cid] = { list: [], done: false });
    let q = sb.from('messages').select('*').eq('client_id', cid).eq('pro_id', me.id).order('created_at', { ascending: false }).limit(60);
    if (!older) { q = q.gt('id', -1); /* r341: sempre dal server, mai la copia salvata da perf.js */ if (!box.loaded && window.chatCached && !box.list.length) { box.list = window.chatCached(cid); if (box.list.length) { box.loaded = true; paintMsgs(cid, true); } } }
    const first = older && box.list.find(m => !m.pending); if (older && first) q = q.lt('created_at', first.created_at);
    const { data, error } = await q; if (error) { box.err = error.message; return; }
    const L = (data || []).reverse(); if (L.length < 60) box.done = true;
    if (older) box.list = L.concat(box.list); else { const ids = new Set(L.map(m => m.id)), over = L.length >= 60 && box.list.some(m => ids.has(m.id)), keep = box.list.filter(m => m.pending), old = over ? box.list.filter(m => !m.pending && !ids.has(m.id) && m.created_at < L[0].created_at) : []; box.list = old.concat(L, keep); }
    box.loaded = true; box.err = null;
  }
  const unread = cid => ((M[cid] && M[cid].list) || []).filter(m => m.sender !== me.id && !m.read_at && !m.pending).length;
  const expanded = cid => { const w = win(cid); return !!w && (mobile() ? S.act === cid : !w.min); };
  async function markRead(cid) {
    if (!expanded(cid) || document.hidden) return;
    const L = ((M[cid] && M[cid].list) || []).filter(m => m.sender !== me.id && !m.read_at && !m.pending && !String(m.id).startsWith('tmp'));
    if (!L.length) return;
    const now = new Date().toISOString(); L.forEach(m => { m.read_at = now; });
    paintHead(cid);
    try { await sb.from('messages').update({ read_at: now }).in('id', L.map(m => m.id)); } catch (e) {}
    dispatchEvent(new CustomEvent('dc-fchat-read', { detail: { cid, ids: L.map(m => m.id), at: now } }));
  }
  async function insMsg(row) { const r = await sb.from('messages').insert({ ...row, sender_type: 'coach' }).select().single(); if (!r.error) return r; if (/sender_type/.test(r.error.message || '')) return sb.from('messages').insert(row).select().single(); return r; }
  async function send(cid, text) {
    let body = text; if (window.MVARS && MVARS.has && MVARS.has(text)) { try { body = await MVARS.fillFor(text, cid); } catch (e) {} }
    const row = { client_id: cid, pro_id: me.id, sender: me.id, body }, tmp = { ...row, id: 'tmp' + Date.now() + Math.random(), created_at: new Date().toISOString(), pending: true };
    const box = M[cid] || (M[cid] = { list: [] }); box.list.push(tmp); paintMsgs(cid, true);
    const { data, error } = await insMsg(row);
    const i = box.list.indexOf(tmp);
    if (error) { if (i >= 0) box.list.splice(i, 1); paintMsgs(cid); const t = DOM[cid] && DOM[cid].w && DOM[cid].w.querySelector('textarea'); if (t && !t.value) t.value = text; toast('Messaggio non inviato: ' + error.message); return; }
    if (i >= 0) { if (data && box.list.find(x => x.id === data.id)) box.list.splice(i, 1); else box.list[i] = data || Object.assign(tmp, { pending: false }); }
    paintMsgs(cid);
  }
  /* ---------- video dalla fotocamera (vidcam.js): stessa coda e stessa cartella di Messaggi ---------- */
  async function sendVideo(cid, file, cap) {
    if (cap && window.MVARS && MVARS.has && MVARS.has(cap)) { try { cap = await MVARS.fillFor(cap, cid); } catch (e) {} }
    VIDCAM.queue({ key: 'm:' + cid, bucket: 'files', dir: [cid, me.id], file, caption: cap, insert: async r => {
      FU[r.path] = r.url;
      const { data, error } = await insMsg({ client_id: cid, pro_id: me.id, sender: me.id, kind: 'file', file_path: r.path, file_name: r.name, file_type: r.type, body: cap || '' }); if (error) return { error };
      const box = M[cid]; if (box && data && !box.list.find(x => x.id === data.id)) box.list.push(data); return {};
    } });
  }
  addEventListener('dc-vidcam', e => { const k = e.detail.key; if (/^m:/.test(k) && win(k.slice(2))) paintMsgs(k.slice(2), !!e.detail.add); });
  /* ---------- vocali (come nella chat di Messaggi) ----------
     Tieni premuto il microfono e parla: rilasci = invia, scorri a sinistra = annulla.
     Un tocco breve: registra a mani libere, poi «Invia» (o Annulla). Stesso bucket voice e stessa trascrizione di chat.js. */
  const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  let VR = null; // {cid, f, mr, stream, chunks, t0, timer, send, lock}
  function wireMic(cid, f) {
    const b = f.querySelector('.fcMic'); if (!b) return;
    f.querySelector('.fcRx').addEventListener('click', () => stopVoice(false));
    let P = null;
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('pointerdown', async e => {
      if (e.button > 0) return; e.preventDefault(); e.stopPropagation();
      if (VR) { if (VR.cid === cid && VR.lock) stopVoice(true); return; } // a mani libere: il microfono invia
      P = { id: e.pointerId, x: e.clientX, t: Date.now(), up: false }; try { b.setPointerCapture(e.pointerId); } catch (x) {}
      const ok = await startVoice(cid, f); if (!ok) { P = null; return; }
      if (P && P.up) { if (Date.now() - P.t < 350 && !P.cancel) setLock(); else stopVoice(!P.cancel); P = null; } // rilasciato mentre il microfono si accendeva
    });
    b.addEventListener('pointermove', e => { if (!P || P.id !== e.pointerId) return; if (P.x - e.clientX > 70) { P.cancel = true; P = null; if (VR) stopVoice(false); toast('Vocale annullato'); } });
    const up = e => { if (!P || P.id !== e.pointerId) return; P.up = true; if (!VR) return; if (Date.now() - P.t < 350) setLock(); else stopVoice(true); P = null; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', e => { if (P && P.id === e.pointerId) { P = null; if (VR && !VR.lock) stopVoice(false); } });
  }
  function setLock() { if (!VR) return; VR.lock = true; VR.f.classList.add('lock'); }
  async function startVoice(cid, f) {
    if (!canRec()) { toast('Microfono non disponibile qui: apri Meridian nel browser del telefono e consenti il microfono.'); return false; }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { toast(e && e.name === 'NotAllowedError' ? 'Permesso microfono negato: nelle impostazioni del sito nel browser consenti il microfono per Meridian e riprova.' : e && e.name === 'NotFoundError' ? 'Nessun microfono trovato su questo dispositivo.' : 'Microfono non avviato: chiudi altre app che lo usano e riprova.'); return false; }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    let mr; try { mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined); } catch (e) { stream.getTracks().forEach(t => t.stop()); toast('Registrazione non disponibile su questo dispositivo.'); return false; }
    VR = { cid, f, mr, stream, chunks: [], t0: Date.now(), send: false, lock: false };
    mr.ondataavailable = e => { if (e.data && e.data.size && VR) VR.chunks.push(e.data); };
    const me0 = VR; mr.onstop = () => finishVoice(me0);
    mr.start(250); f.classList.add('rec');
    const tl = f.querySelector('.fcRec .t'); tl.textContent = '0:00';
    VR.timer = setInterval(() => { const s = Math.floor((Date.now() - me0.t0) / 1000); tl.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (s >= 600) stopVoice(true); }, 250);
    return true;
  }
  function stopVoice(send) { const r = VR; if (!r) return; r.send = send; clearInterval(r.timer); r.f.classList.remove('rec', 'lock'); VR = null; try { r.mr.stop(); } catch (e) { finishVoice(r); } r.stream.getTracks().forEach(t => t.stop()); }
  async function finishVoice(r) {
    if (r.done) return; r.done = true;
    const dur = (Date.now() - r.t0) / 1000; if (!r.send) return;
    if (dur < 0.8 || !r.chunks.length) { toast('Vocale troppo corto: tieni premuto mentre parli.'); return; }
    const rawMime = (r.mr.mimeType || r.chunks[0].type || 'audio/webm').split(';')[0];
    const rawBlob = new Blob(r.chunks, { type: rawMime });
    const conv = window.toWavBlob ? await window.toWavBlob(rawBlob) : null;
    const blob = (conv && conv.blob) || rawBlob;
    const mime = (conv && conv.mime) || (blob.type || rawMime || 'audio/webm').split(';')[0];
    const ext = (conv && conv.ext) || (/wav/.test(mime) ? 'wav' : /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm');
    const cid = r.cid;
    const path = `${cid}/${me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const box = M[cid] || (M[cid] = { list: [] }); const tmp = { client_id: cid, pro_id: me.id, sender: me.id, kind: 'audio', duration: Math.round(dur * 10) / 10, body: '', id: 'tmp' + Date.now(), created_at: new Date().toISOString(), pending: true };
    box.list.push(tmp); paintMsgs(cid, true);
    const drop = m => { const i = box.list.indexOf(tmp); if (i >= 0) box.list.splice(i, 1); paintMsgs(cid); toast(m); };
    const up = await sb.storage.from('voice').upload(path, blob, { contentType: mime === 'audio/m4a' ? 'audio/mp4' : mime, upsert: false });
    if (up.error) return drop('Vocale non inviato: ' + up.error.message);
    const { data, error } = await insMsg({ client_id: cid, pro_id: me.id, sender: me.id, kind: 'audio', audio_path: path, duration: tmp.duration, body: '' });
    if (error) { sb.storage.from('voice').remove([path]).catch(() => {}); return drop('Vocale non inviato: ' + error.message); }
    const i = box.list.indexOf(tmp); if (i >= 0) { if (data && box.list.find(x => x.id === data.id)) box.list.splice(i, 1); else box.list[i] = data; }
    paintMsgs(cid);
    if (data) transcribeVoice(cid, data, blob);
  }
  async function transcribeVoice(cid, m, blob) { // come chat.js: il testo del vocale serve al coach, alla bozza AI e alle anteprime
    try {
      const { data } = await sb.auth.getSession(); let payload = { id: m.id };
      try { if (window.toWav) { const wv = await window.toWav(blob, 180, 8000); payload = { id: m.id, audio: wv.b64, mime: wv.mime }; } } catch (x) {}
      const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({})); if (r.ok && j.text) { m.transcript = j.text; paintMsgs(cid); }
    } catch (e) {}
  }
  function toast(m) { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 4000); } }
  function subscribe() {
    if (chan || !sb.channel) return;
    try {
      chan = sb.channel('fchat-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `pro_id=eq.${me.id}` }, ({ new: m }) => {
        const box = M[m.client_id]; if (!box || !box.loaded) return;
        if (box.list.find(x => x.id === m.id)) return;
        const tmp = m.sender === me.id && box.list.find(x => x.pending && x.body === m.body && !x.kind);
        if (tmp) box.list[box.list.indexOf(tmp)] = m; else box.list.push(m);
        if (win(m.client_id)) { paintMsgs(m.client_id); markRead(m.client_id); }
      }).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `pro_id=eq.${me.id}` }, ({ new: m }) => {
        const box = M[m.client_id]; const x = box && box.list.find(y => y.id === m.id); if (!x) return;
        const ch = x.read_at !== m.read_at || x.delivered_at !== m.delivered_at || x.transcript !== m.transcript || x.body !== m.body; Object.assign(x, m); if (ch && win(m.client_id)) paintMsgs(m.client_id);
      }).on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old: o }) => {
        if (!o || !o.id) return; for (const cid in M) { const i = M[cid].list.findIndex(x => x.id === o.id); if (i >= 0) { M[cid].list.splice(i, 1); if (win(cid)) paintMsgs(cid); } }
      }).subscribe();
    } catch (e) { chan = null; }
  }
  // la chat di Messaggi ha segnato come letti: i numeri delle finestre si allineano
  addEventListener('dc-chat-read', e => { const d = e.detail || {}; const box = M[d.cid]; if (!box) return; box.list.forEach(m => { if (m.sender !== me.id && !m.read_at) m.read_at = d.at || new Date().toISOString(); }); paintHead(d.cid); });

  /* ---------- disegno ---------- */
  function msgHtml(m) {
    const out = m.sender === me.id, ai = out && (m.sender_type === 'ai' || m.kind === 'welcome');
    let inner;
    if (m.kind === 'audio') inner = `<button type="button" class="fcPl" data-au="${esc(m.id)}">▶ Messaggio vocale${m.duration ? ' · ' + Math.floor(m.duration / 60) + ':' + String(Math.round(m.duration % 60)).padStart(2, '0') : ''}</button>${m.transcript ? `<div class="fcTr">${esc(m.transcript)}</div>` : ''}`;
    else if (m.kind === 'file' || m.file_path) { const img = /^image\//.test(m.file_type || ''), vid = /^video\//.test(m.file_type || ''); inner = (vid ? `<video data-fp="${esc(m.file_path)}" controls playsinline preload="metadata"></video>` : img ? `<img data-fp="${esc(m.file_path)}" alt="${esc(m.file_name || 'immagine')}">` : `<a data-fp="${esc(m.file_path)}" target="_blank" rel="noopener">📎 ${esc(m.file_name || 'Allegato')}</a>`) + (m.body ? `<div>${esc(m.body)}</div>` : ''); }
    else inner = (window.MSGLINK && MSGLINK.quote ? MSGLINK.quote(m) : '') + ((window.PLANMSG && PLANMSG.fmt) ? PLANMSG.fmt(m.body || '') : esc(m.body || '')) + (window.MSGLINK ? MSGLINK.html(m) : ''); // grassetto **parole**; r223 tasto «Apri» (msglink.js)
    return `<div class="fcB ${out ? 'out' : 'in'}${ai ? ' ai' : ''}">${inner}<small>${ai ? 'Coach AI · ' : ''}${tm(m.created_at)}${m.pending ? ' · invio…' : out ? (window.CHTICK ? window.CHTICK(m, true) : m.read_at ? ' · letto' : '') : ''}</small></div>`;
  }
  function paintMsgs(cid, toEnd) {
    const d = DOM[cid]; if (!d || !d.w) return; const box = M[cid]; const ms = d.w.querySelector('.fcM'); if (!ms) return;
    if (window.VIDCAM && VIDCAM.busy(ms, () => paintMsgs(cid))) return; // video a schermo intero
    const going = window.VIDCAM ? VIDCAM.bubbles('m:' + cid, (x, j) => `<div class="fcB out">${x}<small>${tm(j.at)}</small></div>`) : '';
    const atEnd = toEnd || ms.scrollHeight - ms.scrollTop - ms.clientHeight < 60, keep = ms.scrollHeight - ms.scrollTop;
    let h = '';
    if (!box || !box.loaded) h = `<div class="fcE">${box && box.err ? 'Messaggi non caricati: ' + esc(box.err) : 'Carico i messaggi…'}</div>`;
    else if (!box.list.length && !going) h = '<div class="fcE">Nessun messaggio ancora. Scrivi tu per primo.</div>';
    else { if (!box.done) h += '<button type="button" class="fcMore" data-more>Messaggi precedenti</button>'; let last = ''; box.list.forEach(m => { const g = dy(m.created_at); if (g !== last) { h += `<div class="fcD">${g}</div>`; last = g; } h += msgHtml(m); }); h += going; }
    if (ms._h !== h) { const vk = window.VIDCAM && VIDCAM.keep(ms); ms.innerHTML = h; ms._h = h; if (vk) vk(); } // idempotente
    hydrate(ms);
    ms.scrollTop = atEnd ? ms.scrollHeight : ms.scrollHeight - keep;
    paintHead(cid);
  }
  function paintHead(cid) {
    const d = DOM[cid]; if (!d) return; const n = unread(cid);
    [d.w && d.w.querySelector('.fcH'), d.b].forEach(host => { if (!host) return; let u = host.querySelector(':scope > .fcU'); if (!n) { u && u.remove(); return; } if (!u) { u = document.createElement('span'); u.className = 'fcU'; host.querySelector(':scope > button') ? host.insertBefore(u, host.querySelector(':scope > button')) : host.appendChild(u); } if (u.textContent !== String(n)) u.textContent = n; });
  }
  const FU = {};
  function hydrate(scope) {
    scope.querySelectorAll('[data-fp]').forEach(async el => {
      if (el.dataset.ok) return; el.dataset.ok = 1; const p = el.dataset.fp;
      try { let u = FU[p]; if (!u) { const { data, error } = await sb.storage.from('files').createSignedUrl(p, 6 * 3600); if (error) throw error; u = FU[p] = data.signedUrl; } if (el.tagName === 'A') el.href = u; else if (el.tagName === 'VIDEO') el.src = window.VIDCAM ? VIDCAM.frame(u) : u; else { el.src = u; el.onclick = () => window.open(u, '_blank'); } } catch (e) { el.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Allegato non disponibile' })); }
    });
  }
  async function playAudio(cid, id, btn) {
    const m = ((M[cid] && M[cid].list) || []).find(x => String(x.id) === String(id)); if (!m || !m.audio_path) return;
    btn.textContent = 'Carico il vocale…';
    try {
      const p = String(m.audio_path).replace(/^\/+/, '').replace(/^voice\//, '');
      let u = ''; const dl = await sb.storage.from('voice').download(p);
      if (!dl.error && dl.data && dl.data.size) u = URL.createObjectURL(dl.data); else { const s = await sb.storage.from('voice').createSignedUrl(p, 6 * 3600); u = s.data && s.data.signedUrl; }
      if (!u) throw new Error('x');
      const a = document.createElement('audio'); a.controls = true; a.src = u; btn.replaceWith(a); a.play().catch(() => {});
    } catch (e) { btn.textContent = 'Vocale non disponibile qui: aprilo in Messaggi'; btn.onclick = () => full(cid); }
  }

  function place(w, o) {
    if (mobile()) return;
    const W = o.min ? 260 : Math.max(MINW, Math.min(o.w || 340, vw() - 16)), H = o.min ? 46 : Math.max(MINH, Math.min(o.h || 460, vh() - 16));
    o.x = Math.min(Math.max(8, o.x), Math.max(8, vw() - Math.min(W, 140) - 8)); // resta afferrabile anche se esce in parte
    o.y = Math.min(Math.max(8, o.y), Math.max(8, vh() - 46 - 8));
    w.style.left = o.x + 'px'; w.style.top = o.y + 'px';
    if (!o.min) { w.style.width = W + 'px'; w.style.height = H + 'px'; }
  }
  function front(cid) { const d = DOM[cid]; if (d && d.w) d.w.style.zIndex = Z + (++zTop); if (zTop > 900) { zTop = 0; } }
  function build(o) {
    const cid = o.cid; const d = DOM[cid] || (DOM[cid] = {});
    if (!d.w) {
      const w = document.createElement('div'); w.className = 'fcW'; w.dataset.fc = cid; w.dataset.nocn = ''; w.dataset.keepOpen = '';
      w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Chat con ' + (o.name || 'cliente'));
      const av = avOf(cid);
      w.innerHTML = `<div class="fcH"><span class="fcAv">${av ? `<img src="${esc(av)}" alt="">` : esc(ini(o.name))}</span><span class="fcN"><span class="cnL" data-cnid="${esc(cid)}" role="link" tabindex="0" title="Apri la scheda cliente">${esc(o.name || 'Cliente')}</span></span><button type="button" data-a="find" title="Cerca nei messaggi" aria-label="Cerca nei messaggi" aria-pressed="false">${IC.find}</button><button type="button" data-a="full" title="Apri nella sezione Messaggi (vocali, allegati, AI)" aria-label="Apri in Messaggi">${IC.full}</button><button type="button" data-a="min" title="Riduci" aria-label="Riduci">${IC.min}</button><button type="button" data-a="x" title="Chiudi" aria-label="Chiudi">${IC.x}</button></div>
        <div class="fcM"></div>
        <form class="fcF"><button type="button" class="fcMic" data-noelcolor data-lp="vocale" aria-label="Messaggio vocale: tieni premuto e parla" title="Vocale: tieni premuto e parla, rilascia per inviare (scorri a sinistra per annullare). Un tocco: registra a mani libere">${IC.mic}</button><button type="button" class="fcMic fcCam" data-noelcolor aria-label="Registra un video" title="Registra un video con la fotocamera e invialo">${window.VIDCAM ? VIDCAM.ICON : '🎥'}</button><div class="fcRec" aria-live="polite"><i></i><span class="t">0:00</span><span class="h">‹ scorri per annullare</span><button type="button" class="fcRx">Annulla</button></div><textarea rows="1" placeholder="Scrivi a ${esc(String(o.name || '').split(' ')[0] || 'cliente')}…" aria-label="Messaggio"></textarea><button type="submit">Invia</button></form>`;
      document.body.appendChild(w); d.w = w; wireWin(w, cid);
      if (window.ResizeObserver) { let t = 0; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { const o2 = win(cid); if (!o2 || o2.min || mobile() || !w.isConnected) return; const r = w.getBoundingClientRect(); if (r.width && r.height && (Math.abs(r.width - (o2.w || 0)) > 2 || Math.abs(r.height - (o2.h || 0)) > 2)) { o2.w = Math.round(r.width); o2.h = Math.round(r.height); save(); } }, 250); }).observe(w); }
    }
    if (!d.b) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fcBub'; b.dataset.fc = cid; b.dataset.keepOpen = ''; b.title = 'Chat con ' + (o.name || 'cliente'); b.setAttribute('aria-label', b.title);
      const av = avOf(cid); b.innerHTML = `<span class="i">${av ? `<img src="${esc(av)}" alt="">` : esc(ini(o.name))}</span>`;
      document.body.appendChild(b); d.b = b; wireBub(b, cid);
    }
    layout(o);
  }
  function layout(o) {
    const d = DOM[o.cid]; if (!d) return;
    d.w.classList.toggle('min', !!o.min && !mobile());
    const btn = d.w.querySelector('[data-a="min"]'); if (btn) { const up = o.min && !mobile(); btn.innerHTML = up ? IC.up : IC.min; btn.title = up ? 'Riapri' : 'Riduci'; }
    if (mobile()) { d.w.style.display = S.act === o.cid ? '' : 'none'; d.b.style.display = ''; placeBub(o); }
    else { d.w.style.display = ''; d.b.style.display = 'none'; place(d.w, o); }
    document.body.classList.toggle('fcSheet', mobile() && !!S.act && !!win(S.act));
    paintHead(o.cid);
  }
  function placeBub(o) {
    const d = DOM[o.cid]; if (!d || !d.b) return; const i = S.wins.indexOf(o);
    const y = o.by != null ? o.by * (vh() - 52) : vh() * 0.22 + i * 62;
    d.b.style.left = '8px'; d.b.style.top = Math.min(Math.max(8, y), vh() - 60) + 'px';
  }
  function relayout() { S.wins.forEach(layout); paintBtn(); }

  function wireWin(w, cid) {
    const H = w.querySelector('.fcH');
    w.addEventListener('pointerdown', () => front(cid), true);
    const D = { id: null };
    H.addEventListener('pointerdown', e => {
      if (e.button > 0 || mobile() || e.target.closest('button')) return;
      if (e.pointerType === 'mouse') e.preventDefault();
      const o = win(cid); if (!o) return; D.id = e.pointerId; D.sx = e.clientX; D.sy = e.clientY; D.ox = o.x; D.oy = o.y; D.moved = false;
      try { H.setPointerCapture(e.pointerId); } catch (_) {}
    });
    H.addEventListener('pointermove', e => { if (D.id !== e.pointerId) return; const dx = e.clientX - D.sx, dy = e.clientY - D.sy; if (!D.moved && Math.hypot(dx, dy) < 5) return; D.moved = true; w.classList.add('drag'); const o = win(cid); o.x = D.ox + dx; o.y = D.oy + dy; place(w, o); });
    const end = e => { if (D.id !== e.pointerId) return; D.id = null; w.classList.remove('drag'); try { H.releasePointerCapture(e.pointerId); } catch (_) {} if (D.moved) { save(); eatClick(); } };
    H.addEventListener('pointerup', end); H.addEventListener('pointercancel', end);
    H.addEventListener('dblclick', e => { if (e.target.closest('button,.cnL') || mobile()) return; toggleMin(cid); });
    H.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); const a = b.dataset.a; if (a === 'x') close(cid); else if (a === 'min') toggleMin(cid); else if (a === 'full') full(cid); else if (a === 'find') find(cid, b); });
    const ms = w.querySelector('.fcM');
    ms.addEventListener('click', async e => {
      const mo = e.target.closest('[data-more]'); if (mo) { mo.textContent = 'Carico…'; const before = ms.scrollHeight; await fetchMsgs(cid, true); paintMsgs(cid); ms.scrollTop = ms.scrollHeight - before; return; }
      const au = e.target.closest('[data-au]'); if (au) playAudio(cid, au.dataset.au, au);
    });
    const f = w.querySelector('.fcF'), t = f.querySelector('textarea');
    t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; });
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); f.requestSubmit(); } });
    t.addEventListener('focus', () => markRead(cid));
    wireMic(cid, f);
    f.querySelector('.fcCam').addEventListener('click', () => { if (!window.VIDCAM || VR) return; VIDCAM.open({ title: 'Video per ' + ((win(cid) || {}).name || 'la chat'), text: t.value.trim(), onSend: (v, cap) => { t.value = ''; t.style.height = 'auto'; sendVideo(cid, v, cap); } }); });
    f.addEventListener('submit', e => { e.preventDefault(); if (VR && VR.cid === cid) { stopVoice(true); return; } const v = t.value.trim(); if (!v) return; t.value = ''; t.style.height = 'auto'; send(cid, v); t.focus(); });
  }
  // dopo un trascinamento iniziato sul nome il clic non deve aprire la scheda (cnlink.js ascolta in cattura su document)
  function eatClick() { const f = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(() => removeEventListener('click', f, true), 300); }
  function wireBub(b, cid) {
    const D = { id: null };
    b.addEventListener('pointerdown', e => { if (e.button > 0) return; if (e.pointerType === 'mouse') e.preventDefault(); const r = b.getBoundingClientRect(); D.id = e.pointerId; D.sy = e.clientY; D.sx = e.clientX; D.oy = r.top; D.moved = false; try { b.setPointerCapture(e.pointerId); } catch (_) {} });
    b.addEventListener('pointermove', e => { if (D.id !== e.pointerId) return; const dy = e.clientY - D.sy; if (!D.moved && Math.hypot(e.clientX - D.sx, dy) < 8) return; D.moved = true; b.classList.add('drag'); e.preventDefault(); b.style.top = Math.min(Math.max(8, D.oy + dy), vh() - 60) + 'px'; });
    const end = e => { if (D.id !== e.pointerId) return; D.id = null; b.classList.remove('drag'); try { b.releasePointerCapture(e.pointerId); } catch (_) {} if (D.moved) { D.eat = Date.now(); const o = win(cid); if (o) { o.by = (parseFloat(b.style.top) || 0) / Math.max(1, vh() - 52); save(); } } };
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', e => { if (D.eat && Date.now() - D.eat < 400) { D.eat = 0; return; } S.act = S.act === cid ? null : cid; save(); relayout(); if (S.act === cid) { paintMsgs(cid, true); markRead(cid); } });
  }

  async function open(cid, name, opts) {
    if (!isPro() || !cid) return;
    if (!ready) init();
    name = name || (window.CNLINK && CNLINK.nameOf(cid)) || (win(cid) || {}).name || 'Cliente';
    let o = win(cid);
    if (!o) {
      const n = S.wins.length, W = 340, Hh = Math.min(460, vh() - 120);
      o = { cid, name, w: W, h: Hh, x: vw() - (W + 16) * (n + 1) - 84, y: vh() - Hh - 24, min: false };
      if (o.x < 8) o.x = 8 + (n * 24) % 200;
      if (S.wins.length >= 8) { const old = S.wins.shift(); remove(old.cid); }
      S.wins.push(o);
    } else { o.name = name; o.min = false; }
    if (mobile() && !(opts && opts.quiet)) S.act = cid;
    save(); build(o); front(cid); paintBtn();
    const box = M[cid];
    if (!box || !box.loaded) { paintMsgs(cid); await fetchMsgs(cid); }
    paintMsgs(cid, true); markRead(cid);
    if (!mobile() && !(opts && opts.quiet)) { const t = DOM[cid].w.querySelector('textarea'); if (t && matchMedia('(pointer:fine)').matches) t.focus({ preventScroll: true }); }
  }
  function remove(cid) { const d = DOM[cid]; if (d) { d.w && d.w.remove(); d.b && d.b.remove(); delete DOM[cid]; } }
  // Cerca nei messaggi: la casella (findall.js) resta nascosta finché non si tocca la lente, così i messaggi hanno tutto lo spazio
  function find(cid, b) {
    const d = DOM[cid]; if (!d || !d.w) return; const w = d.w; const on = !w.classList.contains('fcS');
    w.classList.toggle('fcS', on); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    let box = w.querySelector(':scope>.fdBox'); if (on && !box && window.FINDALL) { FINDALL.scan(); box = w.querySelector(':scope>.fdBox'); }
    const inp = box && box.querySelector('input');
    if (on) { if (inp) inp.focus(); else { b.title = 'Pochi messaggi: niente da cercare'; setTimeout(() => { w.classList.remove('fcS'); b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.title = 'Cerca nei messaggi'; }, 1800); } }
    else if (inp && inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input')); }
  }
  function close(cid) { if (VR && VR.cid === cid) stopVoice(false); S.wins = S.wins.filter(w => w.cid !== cid); if (S.act === cid) S.act = null; remove(cid); save(); relayout(); }
  function toggleMin(cid) {
    const o = win(cid); if (!o) return;
    if (mobile()) { S.act = null; save(); relayout(); return; }
    o.min = !o.min; save(); layout(o); if (!o.min) { paintMsgs(cid, true); markRead(cid); }
  }
  function full(cid) {
    const o = win(cid); if (o && !mobile()) { o.min = true; layout(o); } if (mobile()) S.act = null; save(); relayout();
    if (window.chatOpen) chatOpen(cid); else location.hash = '#messaggi';
  }

  /* ---------- pulsante 💬 e elenco clienti ---------- */
  let btn = null, pk = null;
  function paintBtn() {
    if (!btn) return; const was = btn.hidden; btn.hidden = !isPro() || (window.DC && DC.prof && DC.prof.prefs && DC.prof.prefs.fc_btn === false);
    if (!btn.hidden && S.btn && isFinite(S.btn.fx)) { btn.style.left = Math.max(8, S.btn.fx * (vw() - 46)) + 'px'; btn.style.top = Math.max(8, S.btn.fy * (vh() - 46)) + 'px'; btn.style.right = 'auto'; btn.style.bottom = 'auto'; }
    if (was !== btn.hidden) {}
  }
  function makeBtn() {
    if (btn) return; btn = document.createElement('button'); btn.id = 'fcBtn'; btn.type = 'button'; btn.dataset.keepOpen = ''; btn.title = 'Apri una chat in finestra (resta aperta mentre usi l\'app) · Ctrl+Shift+M'; btn.setAttribute('aria-label', 'Apri una chat in finestra'); btn.innerHTML = IC.chat; btn.hidden = true; document.body.appendChild(btn);
    const D = { id: null };
    btn.addEventListener('pointerdown', e => { if (e.button > 0) return; if (e.pointerType === 'mouse') e.preventDefault(); const r = btn.getBoundingClientRect(); D.id = e.pointerId; D.sx = e.clientX; D.sy = e.clientY; D.ox = r.left; D.oy = r.top; D.moved = false; try { btn.setPointerCapture(e.pointerId); } catch (_) {} });
    btn.addEventListener('pointermove', e => { if (D.id !== e.pointerId) return; const dx = e.clientX - D.sx, dy = e.clientY - D.sy; if (!D.moved && Math.hypot(dx, dy) < 8) return; D.moved = true; e.preventDefault(); btn.style.left = Math.min(Math.max(8, D.ox + dx), vw() - 54) + 'px'; btn.style.top = Math.min(Math.max(8, D.oy + dy), vh() - 54) + 'px'; btn.style.right = 'auto'; btn.style.bottom = 'auto'; });
    const end = e => { if (D.id !== e.pointerId) return; D.id = null; try { btn.releasePointerCapture(e.pointerId); } catch (_) {} if (D.moved) { D.eat = Date.now(); const r = btn.getBoundingClientRect(); S.btn = { fx: r.left / Math.max(1, vw() - 46), fy: r.top / Math.max(1, vh() - 46) }; save(); } };
    btn.addEventListener('pointerup', end); btn.addEventListener('pointercancel', end);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('click', e => { if (D.eat && Date.now() - D.eat < 400) { D.eat = 0; return; } e.stopPropagation(); pk ? closePk() : picker(btn); });
  }
  let pkTok = 0;
  // chiude sempre TUTTI gli elenchi: due tocchi veloci sul pulsante creavano due elenchi e uno restava orfano, impossibile da chiudere
  function closePk() { pkTok++; document.querySelectorAll('.fcPk').forEach(x => x.remove()); pk = null; }
  function hookBack() { // tasto indietro del telefono: prima chiude l'elenco
    const prev = window.__nativeBack; if (!prev || prev.__fcPk) return;
    const f = function () { if (pk || document.querySelector('.fcPk')) { closePk(); return true; } return prev.apply(this, arguments); }; f.__fcPk = true; window.__nativeBack = f;
  }
  async function clientList() {
    let L = window.CNLINK ? CNLINK.clients() : [];
    if (!L.length) { try { const r = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'); L = (r.data || []).filter(x => x.name); } catch (e) {} }
    return L.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'it'));
  }
  async function picker(anchor) {
    closePk(); const tok = pkTok; const L = await clientList(); if (tok !== pkTok) return; // nel frattempo è stato chiuso o riaperto
    hookBack();
    pk = document.createElement('div'); pk.className = 'fcPk'; pk.dataset.nocn = ''; pk.dataset.keepOpen = ''; pk.dataset.nosearch = ''; // ha già la sua casella Cerca cliente
    pk.innerHTML = `<b>Apri una chat in finestra</b><input type="search" placeholder="Cerca cliente…" aria-label="Cerca cliente"><div class="l" role="listbox"></div>`;
    document.body.appendChild(pk);
    const inp = pk.querySelector('input'), box = pk.querySelector('.l');
    let sel = 0, cur = L;
    L.forEach(c => { if (!c._low) c._low = String(c.name).toLowerCase(); }); // r305cs: nomi normalizzati una volta
    const paint = () => { const q = inp.value.trim().toLowerCase(); cur = L.filter(c => !q || c._low.includes(q)).slice(0, 40); sel = Math.min(sel, Math.max(0, cur.length - 1)); box.innerHTML = cur.length ? cur.map((c, i) => `<button type="button" data-c="${esc(c.id)}" class="${i === sel ? 'on' : ''}"><span class="fcAv">${esc(ini(c.name))}</span>${esc(c.name)}${win(c.id) ? ' <small style="opacity:.6">· aperta</small>' : ''}</button>`).join('') : '<div class="fcE">Nessun cliente trovato</div>'; };
    paint();
    const r = anchor ? anchor.getBoundingClientRect() : { left: vw() / 2 - 150, top: vh() / 3, bottom: vh() / 3 };
    const pr = pk.getBoundingClientRect();
    pk.style.left = Math.max(8, Math.min(r.left + 46 - pr.width, vw() - pr.width - 8)) + 'px';
    pk.style.top = (r.top - pr.height - 8 > 8 ? r.top - pr.height - 8 : Math.min(r.bottom + 8, vh() - pr.height - 8)) + 'px';
    let pkT = 0, pkR = 0; inp.addEventListener('input', e => { sel = 0; if (e.isComposing) return; clearTimeout(pkT); cancelAnimationFrame(pkR); pkT = setTimeout(() => { pkR = requestAnimationFrame(paint); }, 90); }); // r305cs: debounce+frame, digitazione fluida
    inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, cur.length - 1); paint(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); paint(); e.preventDefault(); } else if (e.key === 'Enter') { paint(); if (cur[sel]) { const c = cur[sel]; closePk(); open(c.id, c.name); } } else if (e.key === 'Escape') closePk(); });
    box.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = cur.find(x => x.id === b.dataset.c); closePk(); if (c) open(c.id, c.name); });
    if (matchMedia('(pointer:fine)').matches) inp.focus();
  }
  document.addEventListener('pointerdown', e => { if (document.querySelector('.fcPk') && !e.target.closest('.fcPk,#fcBtn')) closePk(); }, true);
  addEventListener('hashchange', () => { if (pk) closePk(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && pk) { closePk(); return; } if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'M' || e.key === 'm') && isPro()) { e.preventDefault(); pk ? closePk() : picker(btn && !btn.hidden ? btn : null); } });

  /* ---------- pulsanti nelle altre sezioni ---------- */
  function inject() {
    if (!isPro()) return;
    // scheda cliente: accanto a "Chat"
    const row = document.querySelector('#caCl .caA');
    if (row && !row.querySelector('[data-fcopen]')) { const cb = row.querySelector('[data-a^="chat:"]'); const cid = cb && cb.dataset.a.slice(5); if (cid) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.fcopen = cid; b.textContent = 'Chat in finestra'; b.title = 'La chat resta aperta mentre lavori sui piani o cambi sezione'; b.onclick = e => { e.preventDefault(); e.stopPropagation(); const nm = ((document.querySelector('#caCl .caH h1') || {}).innerText || '').trim(); open(cid, nm); }; row.insertBefore(b, cb.nextSibling); } }
  }
  let it = 0; new MutationObserver(() => { clearTimeout(it); it = setTimeout(inject, 200); }).observe(document.body, { childList: true, subtree: true });

  function init() {
    if (!isPro()) return;
    const uid = DC.me.id;
    if (ready && me && me.id === uid) return;
    if (ready) { Object.keys(DOM).forEach(remove); if (chan) { try { sb.removeChannel(chan); } catch (e) {} chan = null; } }
    me = DC.me; sb = DC.sb; ready = true;
    load(); makeBtn(); subscribe();
    S.wins.forEach(o => build(o)); relayout();
    S.wins.forEach(o => { fetchMsgs(o.cid).then(() => { paintMsgs(o.cid, true); markRead(o.cid); }); });
  }
  addEventListener('dc-auth', () => setTimeout(() => { if (isPro()) init(); else { Object.keys(DOM).forEach(remove); if (btn) btn.hidden = true; } }, 400));
  if (isPro()) setTimeout(init, 400);
  addEventListener('resize', () => { if (ready) relayout(); });
  MOB.addEventListener && MOB.addEventListener('change', () => { if (ready) relayout(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ready) S.wins.forEach(o => { markRead(o.cid); if (expanded(o.cid)) fetchMsgs(o.cid).then(() => { paintMsgs(o.cid); markRead(o.cid); }); }); }); // tornando nell'app: i messaggi arrivati nel frattempo

  window.FCHAT = { open, close, min: toggleMin, picker: () => picker(btn), list: () => S.wins.map(w => ({ ...w })) };
})();
