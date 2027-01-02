/* Converte una registrazione (webm/opus, mp4…) in WAV mono 16 kHz, formato che Gemini legge sempre.
   window.toWav(blob, maxSec) → Promise<{ b64, mime: 'audio/wav', dur }> */
(function () {
  async function toWav(blob, maxSec = 90, rate = 16000) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('questo dispositivo non decodifica l\'audio');
    const ac = new AC();
    let buf;
    const ab = await blob.arrayBuffer();
    buf = await new Promise((ok, ko) => { const p = ac.decodeAudioData(ab, ok, ko); if (p && p.then) p.then(ok, ko); });
    try { ac.close(); } catch (e) {}
    const dur = Math.min(buf.duration, maxSec), len = Math.max(1, Math.floor(dur * rate));
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(1, len, rate);
    const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start(0);
    const out = await off.startRendering();
    const pcm = out.getChannelData(0);
    const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) { const x = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
    const bytes = new Uint8Array(v.buffer); let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { b64: btoa(bin), mime: 'audio/wav', dur };
  }
  window.toWav = toWav;
  /* r376 (Davide 02/01): il vocale deve suonare ovunque, come su WhatsApp.
     Android registra webm/opus, che l'iPhone non riproduce; l'iPhone registra mp4/aac, che Android riproduce.
     Quindi: si registra mp4 quando il dispositivo lo sa fare; se registra webm/ogg, prima dell'invio
     si converte in WAV mono 16 kHz (riproducibile ovunque). Se la conversione fallisce si invia l'originale:
     meglio un vocale che parte che uno perso. */
  window.voiceMime = () => ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
    .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  window.voiceBlob = async (blob, mime) => {
    const m = String(mime || blob.type || '').split(';')[0];
    const extOf = x => /mp4|aac|m4a/.test(x) ? 'm4a' : /ogg/.test(x) ? 'ogg' : /wav/.test(x) ? 'wav' : 'webm';
    if (/mp4|aac|m4a|wav|mpeg/.test(m)) return { blob, mime: m === 'audio/m4a' ? 'audio/mp4' : m, ext: extOf(m), converted: false };
    try {
      const wv = await toWav(blob, 600, 16000);
      const bin = atob(wv.b64), buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      return { blob: new Blob([buf], { type: 'audio/wav' }), mime: 'audio/wav', ext: 'wav', converted: true };
    } catch (e) { return { blob, mime: m || 'audio/webm', ext: extOf(m), converted: false }; }
  };
  /* Ripiego in riproduzione per i vocali vecchi (webm già in archivio): scarica, converte in WAV, restituisce un URL blob.
     Usato dai lettori semplici (chat in finestra, note esercizio) che non hanno il ripiego della chat principale. */
  window.voicePlayable = async src => {
    const blob = await (await fetch(src)).blob();
    const v = await window.voiceBlob(blob, blob.type);
    return URL.createObjectURL(v.blob);
  };
})();
