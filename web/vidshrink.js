/* Riduce un video troppo pesante prima del caricamento (limite Supabase piano gratuito: 50 MB per file).
   window.VIDSHRINK.fit(file, { max, vbr, onProgress, cancelled }) -> Promise<File>
   - se il file sta già sotto `max` lo restituisce com'è;
   - altrimenti lo riproduce senza suono in casse, lo ridisegna a max 1280 px sul lato lungo e lo registra
     con MediaRecorder a un bitrate calcolato sulla durata, così il risultato sta sotto `max`.
   window.VIDSHRINK.smart(file, { onProgress, cancelled }) -> Promise<File>   (Davide 25/12: «ogni singolo video sempre compresso al minimo»)
   - ricomprime QUALSIASI video in MP4 H.264, lato lungo max 1280 px, max 30 fotogrammi al secondo, più veloce della sua durata (WebCodecs, vendor/mediabunny);
   - se è già leggero, o se il risultato non è più piccolo o è incompleto (durata, audio), restituisce l'originale: un video non si perde mai.
   Serve un tocco dell'utente prima (il pulsante Salva), perché il browser permetta di far partire il video con l'audio. */
(() => {
const LIMIT = 50 * 1024 * 1024;
const pickType = () => {
  const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  if (typeof MediaRecorder === 'undefined') return '';
  return c.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '';
};
const can = () => typeof MediaRecorder !== 'undefined' && !!pickType() && !!HTMLCanvasElement.prototype.captureStream;

function realDur(v) { return new Promise(res => { let done = false; const end = () => { if (done) return; done = true; v.ontimeupdate = v.ondurationchange = null; v.currentTime = 0; setTimeout(res, 120); };
  v.ondurationchange = () => { if (isFinite(v.duration)) end(); }; v.ontimeupdate = () => { if (isFinite(v.duration)) end(); }; try { v.currentTime = 1e7; } catch (x) { end(); } setTimeout(end, 8000); }); }
function meta(v) { return new Promise((res, rej) => { if (v.readyState >= 1 && v.duration) return res(); v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error('questo formato video non si apre nel browser')); }); }

async function fit(file, opt = {}) {
  const max = opt.max || LIMIT - 2 * 1024 * 1024; // margine di 2 MB
  if (!file || (file.size <= max && !opt.force)) return file;
  if (!/^video\//.test(file.type || '') && !/\.(mp4|mov|m4v|webm|mkv|3gp)$/i.test(file.name || '')) throw new Error('file oltre 50 MB');
  if (!can()) throw new Error('questo browser non riesce a ridurre il video: prova da Chrome o accorcialo sotto 50 MB');
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.src = url; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
  v.setAttribute('playsinline', ''); v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none;z-index:-1';
  document.body.appendChild(v);
  let ac = null, timer = 0, watch = 0, stopped = false;
  const clean = () => { stopped = true; clearInterval(timer); clearInterval(watch); v.onpause = null; try { v.pause(); } catch (e) {} v.remove(); URL.revokeObjectURL(url); if (ac) ac.close().catch(() => {}); };
  try {
    await meta(v);
    if (!isFinite(v.duration)) await realDur(v); // WebM registrati dal telefono/browser: durata Infinity finché non si salta in fondo
    const dur = v.duration && isFinite(v.duration) ? v.duration : 0; if (!dur) throw new Error('durata del video non leggibile');
    const W0 = v.videoWidth || 1280, H0 = v.videoHeight || 720; const long = Math.max(W0, H0);
    // bitrate: tutto lo spazio disponibile meno audio e contenitore, tetto 5 Mbps (oltre non serve per un esercizio)
    const audio = 96000; let vbr = Math.floor((max * 8 * 0.9) / dur) - audio; vbr = Math.min(vbr, opt.vbr || 5000000);
    if (vbr < 250000) throw new Error(`video troppo lungo (${Math.round(dur / 60)} min): per stare sotto 50 MB tienilo entro 15-20 minuti o caricalo su YouTube/Drive e incolla il link`);
    const side = vbr < 900000 ? 854 : vbr < 1800000 ? 1280 : 1920; const k = Math.min(1, side / long);
    const W = Math.max(2, Math.round(W0 * k / 2) * 2), H = Math.max(2, Math.round(H0 * k / 2) * 2);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const stream = cv.captureStream(30);
    try { // audio dal file, senza passare dalle casse
      const AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); const src = ac.createMediaElementSource(v); const dst = ac.createMediaStreamDestination(); src.connect(dst);
      dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)); if (ac.state === 'suspended') await (opt.strict ? Promise.race([ac.resume(), new Promise(r => setTimeout(r, 1500))]) : ac.resume());
      if (opt.strict && ac.state !== 'running') throw new Error('audio bloccato');
    } catch (e) { if (opt.strict) throw e; v.muted = true; }
    const type = pickType(); const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: vbr, audioBitsPerSecond: audio });
    const parts = []; rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const done = new Promise((res, rej) => { rec.onstop = res; rec.onerror = e => rej(e.error || new Error('registrazione interrotta')); });
    const draw = () => { if (stopped) return; try { g.drawImage(v, 0, 0, W, H); } catch (e) {} if (opt.onProgress) opt.onProgress(Math.min(99, Math.round(v.currentTime / dur * 100))); };
    if (v.requestVideoFrameCallback) { const loop = () => { draw(); if (!stopped && !v.ended) v.requestVideoFrameCallback(loop); }; v.requestVideoFrameCallback(loop); }
    timer = setInterval(draw, 1000 / 30); // anche a schermo spento o scheda in secondo piano
    // Se il telefono mette in pausa il video (schermo spento, altra app) la registrazione si ferma con lui e riparte al ritorno;
    // se per 20 s a schermo acceso non avanza, si chiude con un errore invece di restare fermo per sempre.
    let lastT = -1, lastAt = Date.now();
    const ended = new Promise((res, rej) => { v.onended = res;
      v.onpause = () => { if (!v.ended && rec.state === 'recording') rec.pause(); };
      v.onplaying = () => { if (rec.state === 'paused') rec.resume(); };
      v.onerror = () => rej(new Error('il telefono non riesce a leggere questo video'));
      watch = setInterval(() => {
        if (opt.cancelled && opt.cancelled()) return rej(new Error('annullato'));
        if (document.hidden || v.currentTime !== lastT) { lastT = v.currentTime; lastAt = Date.now(); if (document.hidden) return; }
        if (v.paused && !v.ended) v.play().catch(() => {});
        if (Date.now() - lastAt > 20000) rej(new Error('la riduzione del video si è bloccata: riprova, oppure accorcia il video'));
      }, 1000); });
    rec.start(1000);
    try { await v.play(); } catch (e) { if (opt.strict) throw e; v.muted = true; await v.play(); } // audio non permesso senza un tocco recente: meglio il video muto che niente
    await ended; draw();
    if (rec.state !== 'inactive') rec.stop(); await done;
    const blob = new Blob(parts, { type: type.split(';')[0] });
    if (blob.size > LIMIT) throw new Error('anche ridotto supera 50 MB: accorcia il video');
    const ext = /mp4/.test(type) ? 'mp4' : 'webm';
    if (opt.onProgress) opt.onProgress(100);
    return new File([blob], String(file.name || 'video').replace(/\.[^.]+$/, '') + '-ridotto.' + ext, { type: blob.type });
  } finally { clean(); }
}

/* ---- compressione di ogni video (WebCodecs) ---- */
const LIB = '/vendor/mediabunny/mediabunny-1.66.8.js';
const BASE = 900000, ABR = 64000; // bit al secondo per 1280x720: misurato con tools/video-quality.js (tecnica leggibile come nell'originale)
let lib = null; const load = () => lib || (lib = import(LIB).catch(e => { lib = null; throw e; }));
const isVideo = f => !!f && (/^video\//.test(f.type || '') || (!/^\w+\/\w/.test(f.type || '') || f.type === 'application/octet-stream') && /\.(mp4|mov|m4v|webm|mkv|3gp)$/i.test(f.name || ''));
const even = n => Math.max(2, Math.round(n / 2) * 2);
const target = (w, h) => Math.round(BASE * Math.pow(Math.min(1, w * h / 921600), 0.75)); // video più piccolo = meno bit
const done = new WeakMap(); // file già passato di qui (Riprova, o doppio passaggio): non si ricomprime

async function look(M, input) {
  const v = await input.getPrimaryVideoTrack(); if (!v) throw new Error('nessuna traccia video');
  const a = await input.getPrimaryAudioTrack();
  const dur = (await input.getDurationFromMetadata()) || (await input.computeDuration());
  return { v, a, dur, w: await v.getDisplayWidth(), h: await v.getDisplayHeight(), codec: await v.getCodec() };
}
async function codecs(file, opt) {
  const M = await load();
  const input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
  let conv = null, watch = 0;
  try {
    const i = await look(M, input); if (!(i.dur > 0)) throw new Error('durata non leggibile');
    const k = Math.min(1, 1280 / Math.max(i.w, i.h)); let W = even(i.w * k), H = even(i.h * k);
    const mp4 = /mp4|quicktime|m4v/.test(file.type || '') || /\.(mp4|mov|m4v)$/i.test(file.name || '');
    let vbr = target(W, H); const room = Math.floor((LIMIT - 2 * 1024 * 1024) * 8 * 0.92 / i.dur) - ABR; // un video lunghissimo deve comunque stare nel limite del server
    if (room < 250000) throw Object.assign(new Error(`video troppo lungo (${Math.round(i.dur / 60)} min): dividilo in parti più corte`), { stop: file.size > LIMIT });
    if (room < vbr) { vbr = room; if (vbr < 900000) { const s = Math.min(1, 854 / Math.max(W, H)); W = even(W * s); H = even(H * s); } }
    if (mp4 && i.codec === 'avc' && file.size <= LIMIT && file.size * 8 / i.dur <= (vbr + ABR) * 1.25) return file; // già leggero: ricomprimerlo toglierebbe solo qualità
    if (!(await M.canEncodeVideo('avc', { width: W, height: H, quality: new M.Quality({ bitrate: vbr }) }))) throw new Error('H.264 non disponibile');
    const fps = (await i.v.computePacketStats(150)).averagePacketRate, hdr = await i.v.hasHighDynamicRange().catch(() => false);
    const video = { codec: 'avc', width: W, height: H, fit: 'contain', quality: new M.Quality({ bitrate: vbr, bitrateMode: 'variable' }), forceTranscode: true, allowTransformationMetadata: false, keyFrameInterval: 4 };
    if (fps > 33) video.frameRate = 30;
    if (hdr && k === 1) { video.width = W - 2; delete video.height; delete video.fit; } // HDR dell'iPhone: il ridimensionamento lo porta ai colori normali
    let audio = {};
    if (i.a) { // la voce si ricomprime solo se il dispositivo sa farlo in AAC, altrimenti resta identica
      const st = await i.a.computePacketStats(150), aac = await M.canEncodeAudio('aac', { numberOfChannels: 1, sampleRate: 48000, quality: new M.Quality({ bitrate: ABR }) }).catch(() => false);
      if (aac && (st.averageBitrate > ABR * 1.5 || await i.a.getCodec() !== 'aac')) audio = { codec: 'aac', numberOfChannels: 1, sampleRate: 48000, quality: new M.Quality({ bitrate: ABR }), forceTranscode: true };
    }
    if (opt.onProgress) opt.onProgress(0); // la percentuale compare subito
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
    conv = await M.Conversion.init({ input, output: out, tracks: 'primary', video, audio, tags: {}, showWarnings: false }); // tags vuoti: via anche la posizione GPS
    if (!conv.isValid || !conv.utilizedTracks.includes(i.v) || (i.a && !conv.utilizedTracks.includes(i.a))) throw new Error('traccia non convertibile');
    let at = Date.now(), pc = -1;
    conv.onProgress = x => { at = Date.now(); const n = Math.min(99, Math.round(x * 100)); if (n !== pc) { pc = n; if (opt.onProgress) opt.onProgress(n); } };
    const guard = new Promise((_, rej) => { watch = setInterval(() => {
      if (opt.cancelled && opt.cancelled()) return rej(Object.assign(new Error('annullato'), { stop: true }));
      if (document.hidden) at = Date.now(); else if (Date.now() - at > 30000) rej(new Error('compressione ferma'));
    }, 500); });
    await Promise.race([conv.execute(), guard]); conv = null;
    const buf = out.target.buffer; if (!buf || !buf.byteLength) throw new Error('risultato vuoto');
    // controllo prima di fidarsi: stessa durata, audio presente se c'era
    const chk = new M.Input({ source: new M.BufferSource(buf), formats: M.ALL_FORMATS });
    try { const o = await look(M, chk); if (Math.abs(o.dur - i.dur) > Math.max(0.7, i.dur * 0.02) || (i.a && !o.a)) throw new Error('risultato incompleto'); } finally { chk.dispose(); }
    if (buf.byteLength > LIMIT) throw new Error('ancora troppo grande');
    if (file.size <= LIMIT && buf.byteLength > file.size * 0.9) return file;
    if (opt.onProgress) opt.onProgress(100);
    return new File([buf], String(file.name || 'video').replace(/\.[^.]+$/, '') + (file.size > LIMIT ? '-ridotto' : '') + '.mp4', { type: 'video/mp4' });
  } finally { clearInterval(watch); if (conv) await conv.cancel().catch(() => {}); input.dispose(); }
}
async function slow(file, opt) { // telefoni senza WebCodecs: riduzione in tempo reale, solo se l'audio resta e il risultato è MP4
  if (!can() || !/avc1/.test(pickType())) return file;
  const u = URL.createObjectURL(file), v = document.createElement('video'); v.preload = 'metadata'; v.src = u; let dur = 0, t = 0;
  try { await Promise.race([meta(v), new Promise((_, r) => setTimeout(() => r(new Error('non leggibile')), 8000))]); dur = v.duration; t = target(v.videoWidth * Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)), v.videoHeight * Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight))); } finally { v.removeAttribute('src'); URL.revokeObjectURL(u); }
  if (!isFinite(dur) || !(dur > 0) || dur > 240 || file.size * 8 / dur <= (t + ABR) * 1.6) return file; // guadagno piccolo o attesa troppo lunga
  const f = await fit(file, { ...opt, force: true, strict: true, vbr: t }); return f.size < file.size * 0.9 ? f : file;
}
async function smart(file, opt = {}) {
  if (!isVideo(file)) return file;
  if (done.has(file)) return done.get(file);
  const keep = f => { done.set(file, f); done.set(f, f); return f; };
  if (typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined') {
    try { return keep(await codecs(file, opt)); } catch (e) { if (e.stop) throw e; console.warn('[vidshrink]', e && e.message); }
  }
  if (opt.cancelled && opt.cancelled()) throw new Error('annullato');
  if (file.size > LIMIT) return keep(await window.VIDSHRINK.fit(file, { ...opt, vbr: 2200000 }));
  try { return keep(await slow(file, opt)); } catch (e) { if (opt.cancelled && opt.cancelled()) throw e; console.warn('[vidshrink]', e && e.message); return keep(file); } // meglio l'originale che nessun video
}
window.VIDSHRINK = { fit, smart, isVideo, can, LIMIT };
/* Rete di sicurezza: tutto ciò che passa da sb.storage (bacheca, questionari, ricette, idee, community, sezioni future)
   comprime da solo i video prima di caricarli. Chiamata da chat.js appena creato il client. */
window.VIDSHRINK.wrap = sb => {
  const st = sb.storage, from = st.from.bind(st);
  st.from = b => {
    const api = from(b), hook = (name, i) => { const f0 = api[name].bind(api); api[name] = async (...a) => {
      const f = a[i], o = a[i + 1] || {};
      if (!(f instanceof Blob) || !(isVideo(f) || (/^video\//.test(o.contentType || '') && !f.type))) return f0(...a);
      let g; try { g = await (window.VIDUP ? VIDUP.shrink(f) : smart(f)); } catch (e) { return { data: null, error: e }; }
      if (g !== f) { a[i] = g; a[i + 1] = { ...o, contentType: g.type }; }
      return f0(...a);
    }; };
    hook('upload', 1); hook('uploadToSignedUrl', 2); return api;
  };
};
})();
