/* Video dalla fotocamera nelle chat, come su WhatsApp (Davide 25/12).
   «Voglio che nelle chat, di gruppo e singole, si possa aprire la telecamera e mandare video direttamente.»
   VIDCAM.open({ title, label, caption, onSend(file, didascalia) })  apre la fotocamera a tutto schermo: registra, rivedi, invia
   VIDCAM.queue({ key, bucket, dir, file, caption, insert(res) })     manda il video in sottofondo: la bolla compare subito con la percentuale
   VIDCAM.bubbles(key, wrap)                                          le bolle ancora in viaggio di una chat
   VIDCAM.keep(box) / VIDCAM.busy(box, again)                         la chat si ridisegna senza interrompere un video in riproduzione
   Evento «dc-vidcam» { key } quando una bolla in viaggio compare, sparisce o va in errore. Il caricamento è di vidup.js. */
(() => {
if (window.VIDCAM) return;
const MAX_S = 180, MAX_B = 46 * 1024 * 1024, VBR = 1100000, ABR = 64000; // circa 9 MB al minuto: lo spazio di Supabase è limitato
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const svg = (d, o) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${o || ''}>${d}</svg>`;
const ICON = svg('<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3.2v9.4l-6-3.2z"/>');
const IFLIP = svg('<path d="M20 11a8 8 0 00-14.3-4L3 9.5M3 4.5v5h5M4 13a8 8 0 0014.3 4l2.7-2.5M21 19.5v-5h-5"/>');
const IGAL = svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 9l5 3-5 3z"/>');
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const types = () => typeof MediaRecorder === 'undefined' ? [] : TYPES.filter(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
const live = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && types().length);

const st = document.createElement('style'); st.textContent = `
.vcO{position:fixed;inset:0;z-index:2147480000;background:#0b0d12;color:#fff;display:flex;flex-direction:column;font:500 15px/1.35 inherit;overscroll-behavior:contain;-webkit-user-select:none;user-select:none}
.vcO button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.vcO [hidden]{display:none!important}
.vcTop{flex:none;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px}
.vcTop b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px}
.vcR{flex:none;width:46px;height:46px;border-radius:50%;border:0;background:rgba(255,255,255,.16);display:grid;place-items:center;padding:0}
.vcR svg{width:23px;height:23px}
.vcSt{flex:1;min-height:0;position:relative;display:grid;place-items:center;overflow:hidden}
.vcSt video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.vcSt video.mir{transform:scaleX(-1)}
.vcTi{position:absolute;top:10px;left:50%;transform:translateX(-50%);background:#d32f2f;color:#fff;border-radius:99px;padding:5px 13px;font-weight:700;font-variant-numeric:tabular-nums;z-index:1;white-space:nowrap}
.vcMsg{position:relative;z-index:1;max-width:420px;padding:20px;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:stretch}
.vcMsg p{margin:0 0 6px}
.vcB{border:0;border-radius:12px;min-height:46px;padding:10px 16px;font-weight:700!important;background:rgba(255,255,255,.16);color:#fff}
.vcB.go{background:#1572e8;color:#fff}
.vcBo{flex:none;padding:12px 16px calc(max(var(--sab,0px),env(safe-area-inset-bottom,0px)) + 14px)}
.vcRow{display:flex;align-items:center;justify-content:space-between;gap:10px;max-width:560px;margin:0 auto}
.vcRec{flex:none;width:76px;height:76px;border-radius:50%;border:5px solid #fff;background:transparent;padding:0;display:grid;place-items:center;touch-action:none}
.vcRec i{width:54px;height:54px;border-radius:50%;background:#e53935;transition:all .15s}
.vcO.rec .vcRec i{width:28px;height:28px;border-radius:7px}
.vcRec:disabled{opacity:.35}
.vcHi{text-align:center;font-size:13px;opacity:.8;margin:8px 0 0}
.vcCap{display:block;width:100%;max-width:560px;margin:0 auto 10px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.12);color:#fff;border-radius:12px;padding:11px 12px;font:inherit;font-size:16px;-webkit-user-select:text;user-select:text}
.vcCap::placeholder{color:rgba(255,255,255,.7)}
.vcQ{position:fixed;inset:0;z-index:2147480001;background:rgba(0,0,0,.6);display:grid;place-items:center;padding:20px}
.vcQ>div{background:#1a1e27;color:#fff;border-radius:16px;padding:18px;max-width:340px;display:flex;flex-direction:column;gap:10px}
.vcP{position:relative;display:block;width:fit-content;max-width:100%}
.vcP video{display:block;max-width:100%;border-radius:10px}
.vcP .vcT{position:absolute;left:8px;top:8px;background:rgba(0,0,0,.68);color:#fff;border-radius:99px;padding:3px 10px;font-size:12px;font-weight:700}
.vcE{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;font-size:13px;white-space:normal}
.vcE button{border:1px solid currentColor;background:transparent;color:inherit;border-radius:99px;min-height:34px;padding:4px 12px;font:inherit;font-weight:700;cursor:pointer}
.ch-m video.ch-fimg{margin-left:0;margin-right:0;width:auto;max-width:min(260px,100%);max-height:340px;background:#000;cursor:default}
`; document.head.appendChild(st);

/* ---------- fotocamera ---------- */
let O = null; // finestra aperta: una sola alla volta
const facePref = () => { try { return localStorage.getItem('vcFace') || 'environment'; } catch (e) { return 'environment'; } };
const touch = () => matchMedia('(pointer:coarse)').matches;
function why(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'Meridian non ha il permesso di usare fotocamera e microfono. Consentili nelle impostazioni del telefono o del browser, poi tocca Riprova.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Non trovo una fotocamera su questo dispositivo.';
  if (n === 'NotReadableError' || n === 'AbortError') return 'La fotocamera è occupata da un\'altra app. Chiudila e tocca Riprova.';
  return 'La fotocamera non si apre qui dentro. Puoi usare quella del telefono o scegliere un video già fatto.';
}
function open(opt) {
  if (O) O.close();
  const o = document.createElement('div'); o.className = 'vcO'; o.dataset.noelcolor = ''; o.dataset.nocn = ''; o.dataset.nodirty = ''; o.dataset.noreorder = ''; o.dataset.noic = '';
  o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Registra un video');
  o.innerHTML = `<div class="vcTop"><button type="button" class="vcR x" data-x aria-label="Chiudi">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button><b>${esc(opt.title || 'Video')}</b><button type="button" class="vcR" data-v="flip" aria-label="Gira la fotocamera" title="Gira la fotocamera" hidden>${IFLIP}</button></div>
    <div class="vcSt"><video playsinline muted></video><span class="vcTi" role="timer" hidden>0:00</span><div class="vcMsg"></div></div>
    <div class="vcBo"><div data-v="shoot"><div class="vcRow"><button type="button" class="vcR" data-v="gal" aria-label="Scegli un video già fatto" title="Scegli un video già fatto">${IGAL}</button><button type="button" class="vcRec" data-v="rec" aria-label="Registra" disabled><i></i></button><span style="width:46px"></span></div><p class="vcHi"></p></div>
    <div data-v="review" hidden>${opt.caption === false ? '' : '<input class="vcCap" maxlength="500" placeholder="Aggiungi un testo (facoltativo)" aria-label="Testo da mandare con il video">'}<div class="vcRow"><button type="button" class="vcB" data-v="again">Rifai</button><button type="button" class="vcB go" data-v="send">${esc(opt.label || 'Invia')}</button></div></div></div>
    <input type="file" data-v="file" accept="video/*" hidden><input type="file" data-v="cap" accept="video/*" capture="environment" hidden>`;
  document.body.appendChild(o);
  const $ = k => o.querySelector(`[data-v="${k}"]`), v = o.querySelector('video'), ti = o.querySelector('.vcTi'), msg = o.querySelector('.vcMsg'), hint = o.querySelector('.vcHi');
  let face = facePref(), devs = [], devI = 0, stream = null, rec = null, chunks = [], size = 0, t0 = 0, file = null, url = '', off = false, turn = 0, note = '';
  if (opt.text) { const c = o.querySelector('.vcCap'); if (c) c.value = opt.text; }

  const stopStream = () => { turn++; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const freeUrl = () => { if (url) URL.revokeObjectURL(url); url = ''; };
  const say = h => { msg.innerHTML = h; msg.hidden = !h; };
  function close() { if (off) return; off = true; clearInterval(tick); document.removeEventListener('visibilitychange', onVis); if (rec && rec.state !== 'inactive') { rec.onstop = null; try { rec.stop(); } catch (e) {} } rec = null; stopStream(); v.srcObject = null; v.removeAttribute('src'); freeUrl(); o.remove(); if (O === me) O = null; }
  const me = { close }; O = me;

  async function start() {
    stopStream(); const my = turn; freeUrl(); file = null; v.controls = false; v.muted = true; v.loop = false; v.removeAttribute('src'); v.classList.remove('mir');
    $('shoot').hidden = false; $('review').hidden = true; $('rec').disabled = true; $('flip').hidden = true; ti.hidden = true; hint.textContent = '';
    if (!live()) return fail(null);
    say('<p>Apro la fotocamera…</p>');
    const dim = { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 30, max: 30 } }, snd = { echoCancellation: true, noiseSuppression: true };
    const want = devs.length && !touch() ? { ...dim, deviceId: { exact: devs[devI % devs.length] } } : { ...dim, facingMode: { ideal: face } };
    let s; note = '';
    try { s = await navigator.mediaDevices.getUserMedia({ video: want, audio: snd }); }
    catch (e) {
      if (my !== turn || off) return;
      // computer senza microfono: il video parte lo stesso, muto e detto chiaramente
      const L = await (navigator.mediaDevices.enumerateDevices ? navigator.mediaDevices.enumerateDevices().catch(() => []) : []);
      if (e.name === 'NotFoundError' && L.some(d => d.kind === 'videoinput') && !L.some(d => d.kind === 'audioinput')) { try { s = await navigator.mediaDevices.getUserMedia({ video: want }); note = 'Nessun microfono trovato: il video sarà senza audio.'; } catch (x) { return fail(x); } }
      else return fail(e);
    }
    if (my !== turn || off) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s; v.srcObject = s;
    const set = (s.getVideoTracks()[0] || {}).getSettings ? s.getVideoTracks()[0].getSettings() : {};
    v.classList.toggle('mir', set.facingMode ? set.facingMode === 'user' : !touch()); // davanti ci si vede allo specchio, il video inviato resta dritto
    s.getVideoTracks()[0].onended = () => { if (stream !== s) return; if (rec && rec.state === 'recording') stop(); else if (!file) fail({ name: 'NotReadableError' }); };
    try { await v.play(); } catch (e) {}
    if (my !== turn || off) return;
    say(''); $('rec').disabled = false; hint.textContent = note || 'Tocca per registrare e ritocca per fermare, oppure tieni premuto';
    try { const L = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); if (my !== turn || off) return; const ids = L.map(d => d.deviceId).filter(Boolean); if (!devs.length && ids.length) { devs = ids; devI = Math.max(0, ids.indexOf(set.deviceId)); } $('flip').hidden = L.length < 2 || !!(rec && rec.state === 'recording'); } catch (e) {}
  }
  function fail(e) {
    stopStream(); v.srcObject = null; $('rec').disabled = true; $('flip').hidden = true; hint.textContent = '';
    say(`<p>${why(e)}</p>${live() ? '<button type="button" class="vcB go" data-v="retry">Riprova</button>' : ''}${touch() ? '<button type="button" class="vcB" data-v="sys">Usa la fotocamera del telefono</button>' : ''}<button type="button" class="vcB" data-v="gal2">Scegli un video</button>`);
    if (e) console.warn('[vidcam]', e.name, e.message);
  }
  function begin() {
    if (!stream || rec || file) return;
    chunks = []; size = 0; let mr = null;
    for (const mimeType of types()) { try { mr = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: VBR, audioBitsPerSecond: ABR }); mr.start(1000); break; } catch (e) { mr = null; } } // se il telefono dichiara un formato ma poi non lo registra, passo al successivo
    if (!mr) return fail({ name: 'x' });
    rec = mr; t0 = Date.now();
    mr.ondataavailable = e => { if (e.data && e.data.size) { chunks.push(e.data); size += e.data.size; } };
    mr.onerror = e => { console.warn('[vidcam]', e.error || e); stop(); };
    mr.onstop = () => { rec = null; o.classList.remove('rec'); $('rec').setAttribute('aria-label', 'Registra');
      if (off) return;
      if (!size) { stopStream(); return fail({ name: 'x' }); }
      const type = (mr.mimeType || 'video/webm').split(';')[0], d = new Date(), p = n => String(n).padStart(2, '0');
      review(new File(chunks, `Video ${p(d.getDate())}-${p(d.getMonth() + 1)} ${p(d.getHours())}.${p(d.getMinutes())}.${/mp4/.test(type) ? 'mp4' : 'webm'}`, { type })); chunks = []; };
    o.classList.add('rec'); $('rec').setAttribute('aria-label', 'Ferma'); $('flip').hidden = true; $('gal').style.visibility = 'hidden'; ti.hidden = false; ti.textContent = '0:00'; hint.textContent = 'Tocca per fermare · massimo ' + MAX_S / 60 + ' minuti';
  }
  function stop() { if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} } }
  function review(f) {
    stopStream(); file = f; freeUrl(); url = URL.createObjectURL(f); say(''); ti.hidden = true; $('gal').style.visibility = '';
    v.srcObject = null; v.classList.remove('mir'); v.src = url; v.controls = true; v.muted = false; v.loop = false;
    $('shoot').hidden = true; $('review').hidden = false; $('flip').hidden = true;
    v.play().catch(() => {}); // parte da solo per rivederlo; se il telefono non lo permette resta il tasto play
  }
  // chiudere con un video già girato lo butterebbe via: prima lo chiedo
  function leave() {
    if (!file && !(rec && rec.state === 'recording')) return close();
    if (document.querySelector('.vcQ')) return; // domanda già aperta: mai due, una sopra l'altra
    if (rec) stop();
    const q = document.createElement('div'); q.className = 'vcQ'; q.dataset.noelcolor = ''; q.innerHTML = '<div role="alertdialog" aria-label="Eliminare il video?"><b>Eliminare il video?</b><span>Non è ancora stato inviato.</span><button type="button" class="vcB go" data-q="stay">Tienilo</button><button type="button" class="vcB" data-q="drop">Elimina</button></div>';
    document.body.appendChild(q); q.onclick = e => { const b = e.target.closest('[data-q]'); if (!b && e.target !== q) return; q.remove(); if (b && b.dataset.q === 'drop') close(); };
  }
  function send() {
    if (!file || off) return; const f = file, c = o.querySelector('.vcCap'), cap = c ? c.value.trim() : '';
    close(); opt.onSend(f, cap);
  }
  const tick = setInterval(() => {
    if (!o.isConnected) return close(); // tolta da fuori: la fotocamera si spegne
    if (!rec || rec.state !== 'recording') return;
    const s = (Date.now() - t0) / 1000; ti.textContent = clock(s) + (s > MAX_S - 30 ? ' / ' + clock(MAX_S) : ''); if (s >= MAX_S || size > MAX_B) stop();
  }, 200);
  // app in secondo piano o chiamata in arrivo: la registrazione si ferma e resta da rivedere, la fotocamera si riapre al ritorno
  const onVis = () => { if (document.hidden) { if (rec) stop(); else if (stream) stopStream(); } else if (!file && !rec && !stream && msg.hidden) start(); };
  document.addEventListener('visibilitychange', onVis);

  const R = $('rec'); let P = null;
  R.addEventListener('contextmenu', e => e.preventDefault());
  R.addEventListener('pointerdown', e => { if (e.button > 0 || R.disabled) return; if (rec) { P = { stop: 1 }; return; } P = { t: Date.now() }; try { R.setPointerCapture(e.pointerId); } catch (x) {} begin(); });
  const up = () => { if (P && P.t && Date.now() - P.t > 600) stop(); if (P) P.done = Date.now(); };
  R.addEventListener('pointerup', up); R.addEventListener('pointercancel', up);
  o.addEventListener('click', e => {
    if (e.target === o) { if (!e.isTrusted) leave(); return; } // tasto indietro ed Esc (outclose.js)
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-x]')) return leave();
    const k = b.dataset.v;
    if (k === 'rec') { const p = P; P = null; if (p && p.t) return; rec ? stop() : begin(); } // il primo tocco ha già avviato in pointerdown; da tastiera arriva solo il clic
    else if (k === 'flip') { if (touch()) { face = face === 'user' ? 'environment' : 'user'; try { localStorage.setItem('vcFace', face); } catch (x) {} } else devI++; start(); }
    else if (k === 'gal' || k === 'gal2') $('file').click();
    else if (k === 'sys') $('cap').click();
    else if (k === 'retry' || k === 'again') start();
    else if (k === 'send') send();
  });
  ['file', 'cap'].forEach(k => $(k).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) review(f); });
  const cap = o.querySelector('.vcCap'); if (cap) cap.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
  start();
  return me;
}

/* ---------- invio in sottofondo ---------- */
const Q = []; let seq = 0; const chain = {};
const fire = (key, add) => dispatchEvent(new CustomEvent('dc-vidcam', { detail: { key, add } }));
const text = j => j.st === 'err' ? 'Non inviato' : j.st === 'save' ? 'Invio…' : window.VIDUP ? VIDUP.label(j) : 'Invio…';
function queue(o) { const j = { ...o, id: 'vc' + (++seq), st: 'q', pc: 0, url: URL.createObjectURL(o.file), at: Date.now(), ctl: {} }; Q.push(j); fire(j.key, true); go(j); return j; }
function go(j) { chain[j.key] = (chain[j.key] || Promise.resolve()).then(() => work(j)); } // uno alla volta per chat: arrivano nell'ordine in cui sono partiti
async function work(j) {
  if (!Q.includes(j)) return;
  const upd = s => { j.st = s.st; j.pc = s.pc; document.querySelectorAll(`[data-vcq="${j.id}"] .vcT`).forEach(e => { e.textContent = text(j); }); };
  try {
    if (!j.res) j.res = await VIDUP.send(j.dir[0], j.dir[1], j.file, upd, j.ctl, j.bucket);
    if (!Q.includes(j)) return;
    upd({ st: 'save', pc: 100 }); j.res.url = j.url;
    const { error } = await j.insert(j.res); if (error) throw error;
    Q.splice(Q.indexOf(j), 1); fire(j.key);
  } catch (e) { if (!Q.includes(j)) return; console.warn('[vidcam]', e); j.st = 'err'; j.err = window.ERRIT ? ERRIT(e) : (e.message || String(e)); fire(j.key); }
}
const inner = j => `<span class="vcP" data-vcq="${j.id}" data-upst><video class="ch-fimg" src="${j.url}#t=0.001" data-vk="${j.id}" controls playsinline preload="metadata"></video><span class="vcT">${esc(text(j))}</span></span>${j.caption ? `<div class="ch-cap">${esc(j.caption)}</div>` : ''}${j.st === 'err' ? `<div class="vcE"><span>${esc(j.err || '')}</span><button type="button" data-vcre="${j.id}">Riprova</button><button type="button" data-vcrm="${j.id}">Elimina</button></div>` : ''}`;
const bubbles = (key, wrap) => Q.filter(j => j.key === key).map(j => wrap(inner(j), j)).join('');
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-vcre],[data-vcrm]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  const j = Q.find(x => x.id === (b.dataset.vcre || b.dataset.vcrm)); if (!j) return;
  if (b.dataset.vcre) { if (j.st !== 'err') return; j.st = 'q'; j.pc = 0; fire(j.key); go(j); }
  else { Q.splice(Q.indexOf(j), 1); j.ctl.off = true; if (j.ctl.abort) j.ctl.abort(); if (j.res) DC.sb.storage.from(j.bucket).remove([j.res.path]).catch(() => {}); URL.revokeObjectURL(j.url); fire(j.key); }
}, true);

/* ---------- riproduzione che resiste ai ridisegni della chat ---------- */
const kOf = v => v.dataset.vk || v.dataset.fp || v.dataset.gm;
function keep(box) {
  const M = new Map(); if (box) box.querySelectorAll('video').forEach(v => { if (kOf(v) && (!v.paused || v.currentTime > .1)) M.set(kOf(v), [v, !v.paused]); });
  const back = nb => { if (M.size) (nb || box).querySelectorAll('video').forEach(n => { const o = M.get(kOf(n)); if (o && n !== o[0]) { n.replaceWith(o[0]); if (o[1]) o[0].play().catch(() => {}); } }); };
  back.playing = [...M.values()].some(x => x[1]); return back;
}
const wait = new Map();
function busy(box, again) { // video a schermo intero: il ridisegno aspetta che si esca
  const f = document.fullscreenElement || document.webkitFullscreenElement; if (!f || !box || !box.contains(f)) return false;
  wait.set(box, again); return true;
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, () => { if (document.fullscreenElement || document.webkitFullscreenElement) return; const L = [...wait.values()]; wait.clear(); L.forEach(f => f()); }));
window.VIDCAM = { open, queue, bubbles, keep, busy, ICON, frame: u => u + (/#/.test(u) ? '' : '#t=0.001'), MAX_S }; // #t: il telefono mostra il primo fotogramma invece di un riquadro nero
})();
