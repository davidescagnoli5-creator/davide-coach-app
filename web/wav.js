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
})();
