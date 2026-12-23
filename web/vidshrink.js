/* Riduce un video troppo pesante prima del caricamento (limite Supabase piano gratuito: 50 MB per file).
   window.VIDSHRINK.fit(file, { max, vbr, onProgress, cancelled }) -> Promise<File>
   - se il file sta già sotto `max` lo restituisce com'è;
   - altrimenti lo riproduce senza suono in casse, lo ridisegna a max 1280 px sul lato lungo e lo registra
     con MediaRecorder a un bitrate calcolato sulla durata, così il risultato sta sotto `max`.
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
  if (!file || file.size <= max) return file;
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
      dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)); if (ac.state === 'suspended') await ac.resume();
    } catch (e) { v.muted = true; }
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
    try { await v.play(); } catch (e) { v.muted = true; await v.play(); } // audio non permesso senza un tocco recente: meglio il video muto che niente
    await ended; draw();
    if (rec.state !== 'inactive') rec.stop(); await done;
    const blob = new Blob(parts, { type: type.split(';')[0] });
    if (blob.size > LIMIT) throw new Error('anche ridotto supera 50 MB: accorcia il video');
    const ext = /mp4/.test(type) ? 'mp4' : 'webm';
    if (opt.onProgress) opt.onProgress(100);
    return new File([blob], String(file.name || 'video').replace(/\.[^.]+$/, '') + '-ridotto.' + ext, { type: blob.type });
  } finally { clean(); }
}
window.VIDSHRINK = { fit, can, LIMIT };
})();
