// Voce di Quasar, tutta gratuita.
// Ascolto: microfono con cancellazione dell'eco e rilevamento della voce nel browser; a fine frase l'audio va in una sola richiesta
// che trascrive (Whisper large v3 turbo, italiano) e risponde in streaming (Gemma). La prima frase si sente mentre il resto arriva.
// Se il microfono non si apre così, ripiega sulla dettatura del browser (Web Speech API).
// Voce: sintesi del dispositivo, voce/velocità/tono/volume scelti dall'utente (impostazioni salvate sul dispositivo).
// 1) Nota vocale: tocchi il microfono, parli, tocchi Invia. 2) Conversazione dal vivo: ascolta, risponde, si ferma appena parli.
(() => {
  const $ = id => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TTS = 'speechSynthesis' in window;
  const AC_ = window.AudioContext || window.webkitAudioContext;
  const MIC = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AC_);
  const words = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) || [];
  const HUSH = /^(stop|basta|zitto|zitta|fermati|silenzio|ok basta|aspetta|pausa|ferma)(?=$|[\s,.!;:])/i;
  const toast = m => window.QAPP && QAPP.toast(m);
  const noSR = () => toast('Questo browser non ha né microfono né dettatura utilizzabili. Usa Chrome o Edge su PC e Android, Safari su iPhone e iPad.');
  const micErr = e => toast(e === 'not-allowed' || e === 'service-not-allowed' || e === 'NotAllowedError' ? 'Microfono non permesso: consentilo nelle impostazioni del browser per questo sito.' : 'Non ti ho sentito bene, riprova.');

  // ── impostazioni della voce (sul dispositivo) ──
  const PRESETS = { naturale: ['Naturale', 1, 1], calda: ['Calda', 0.96, 0.86], energica: ['Energica', 1.14, 1.08], calma: ['Calma', 0.88, 0.95], profonda: ['Profonda', 0.95, 0.7], brillante: ['Brillante', 1.06, 1.25] };
  const PAUSE = { corta: 550, normale: 750, lunga: 1150 };
  const DEF = { voice: '', rate: 1.05, pitch: 1, vol: 1, preset: 'naturale', pausa: 'normale', ascolto: MIC ? 'whisper' : 'browser', barge: true };
  let S = { ...DEF }; try { S = { ...DEF, ...JSON.parse(localStorage.getItem('quasar-voce') || '{}') }; } catch (e) {}
  const saveS = () => localStorage.setItem('quasar-voce', JSON.stringify(S));
  const voices = () => { try { return speechSynthesis.getVoices() || []; } catch (e) { return []; } };
  const good = v => /google|natural|neural|premium|enhanced|online|siri/i.test(v.name);
  function pickVoice() { const vs = voices(); return (S.voice && vs.find(v => v.name === S.voice)) || vs.find(v => /^it/i.test(v.lang) && good(v)) || vs.find(v => /^it/i.test(v.lang)) || null; }
  if (TTS) { try { speechSynthesis.getVoices(); speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', () => fillVoices()) : (speechSynthesis.onvoiceschanged = () => fillVoices()); } catch (e) {} }

  // ── sintesi vocale con coda: le frasi si accodano mentre la risposta arriva ──
  let sayId = 0; const Q = { list: [], busy: false, done: null, id: 0 };
  const cleanT = t => String(t || '').replace(/\[[^\]]*\]/g, '').replace(/[*#_`>•]/g, '').replace(/\s+/g, ' ').trim();
  function utter(text, onend) {
    const u = new SpeechSynthesisUtterance(text); const v = pickVoice();
    u.lang = v ? v.lang : 'it-IT'; if (v) u.voice = v; u.rate = S.rate; u.pitch = S.pitch; u.volume = S.vol;
    let fired = false; const end = () => { if (fired) return; fired = true; clearTimeout(u._wd); onend(); };
    u.onend = end; u.onerror = end;
    // alcune voci non mandano onend: chiudo io dopo il tempo massimo atteso
    u._wd = setTimeout(end, 2500 + text.length * 110 / Math.max(0.5, S.rate));
    speechSynthesis.speak(u);
  }
  function qNext() {
    if (Q.id !== sayId) return; const t = Q.list.shift();
    if (t === undefined) { Q.busy = false; if (Q.closed && Q.done) { const d = Q.done; Q.done = null; d(); } return; }
    Q.busy = true; utter(t, qNext);
  }
  // apre una lettura a pezzi: push(frase), close(done)
  function stream() {
    const id = ++sayId; if (TTS) try { speechSynthesis.cancel(); } catch (e) {}
    Object.assign(Q, { list: [], busy: false, done: null, closed: false, id });
    return { id, push(t) { t = cleanT(t); if (!t || id !== sayId) return; if (!TTS) return; Q.list.push(t); if (!Q.busy) qNext(); },
      close(done) { if (id !== sayId) return; Q.closed = true; Q.done = done || null; if (!Q.busy && !Q.list.length) { Q.done = null; done && done(); } } };
  }
  function speak(text, done) {
    const s = stream(); if (!TTS || !text) { done && done(); return s.id; }
    const parts = cleanT(text).match(/[^.!?;:]+[.!?;:]*/g) || [cleanT(text)];
    let cur = ''; for (const p of parts) { if ((cur + p).length > 170 && cur) { s.push(cur); cur = p; } else cur += p; } if (cur.trim()) s.push(cur);
    s.close(done); return s.id;
  }
  function stopSpeak() { sayId++; Q.list = []; Q.busy = false; Q.done = null; if (TTS) try { speechSynthesis.cancel(); } catch (e) {} }
  // spezza lo streaming in frasi da leggere subito
  function splitter(push) {
    let buf = '';
    return { add(x) { buf += x; let m; while ((m = buf.match(/^([\s\S]*?[.!?…](?=\s|$)|[\s\S]{90,}?[,;:](?=\s))\s*/)) && m[1].trim().length >= 2) { push(m[1]); buf = buf.slice(m[0].length); } },
      end() { if (buf.trim()) push(buf); buf = ''; } };
  }

  // "Ascolta" sotto ogni risposta
  function addListen(d, text) {
    if (!TTS) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost sm say'; b.textContent = 'Ascolta';
    b.onclick = () => { if (b.dataset.on) { stopSpeak(); b.dataset.on = ''; b.textContent = 'Ascolta'; return; }
      document.querySelectorAll('.say[data-on]').forEach(x => { x.dataset.on = ''; x.textContent = 'Ascolta'; });
      b.dataset.on = '1'; b.textContent = 'Ferma'; speak(text, () => { b.dataset.on = ''; b.textContent = 'Ascolta'; }); };
    const fb = d.querySelector('.fb'); d.insertBefore(b, fb || null);
  }

  // ── 1) nota vocale (dettatura del browser) ──
  const N = { r: null, text: '', part: '', t0: 0, tick: null, stop: false, cancel: false };
  function noteUi(on) {
    $('cf').classList.toggle('recording', on); $('rec').hidden = !on; $('recCancel').hidden = !on; $('mic').classList.toggle('on', on);
    $('mic').setAttribute('aria-label', on ? 'Ferma la nota vocale e inviala' : 'Registra una nota vocale');
    if (!on) { clearInterval(N.tick); $('recX').textContent = ''; }
  }
  function noteStart() {
    if (!SR) return noSR(); if (QAPP.busy()) return toast('Aspetta la risposta in corso.');
    stopSpeak(); Object.assign(N, { text: '', part: '', t0: Date.now(), stop: false, cancel: false });
    noteUi(true); $('recT').textContent = '0:00';
    N.tick = setInterval(() => { const s = Math.round((Date.now() - N.t0) / 1000); $('recT').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (s >= 180) noteStop(); }, 250);
    noteRec();
  }
  function noteRec() {
    const r = N.r = new SR(); r.lang = 'it-IT'; r.continuous = true; r.interimResults = true;
    let base = N.text;
    r.onresult = e => { let fin = '', part = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (e.results[i].isFinal) fin += ' ' + x; else part += ' ' + x; }
      N.text = (base + ' ' + fin).replace(/\s+/g, ' ').trim(); N.part = part.trim(); $('recX').textContent = (N.text + ' ' + N.part).trim().slice(-120); };
    r.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; N.stop = true; N.cancel = true; noteUi(false); micErr(e.error); };
    r.onend = () => { if (N.r !== r) return; if (!N.stop) { N.text = (N.text + ' ' + N.part).trim(); N.part = ''; try { noteRec(); } catch (e) {} return; } noteDone(); };
    try { r.start(); } catch (e) { N.stop = true; noteUi(false); micErr(''); }
  }
  function noteStop(cancel) { if (!N.r) return; N.stop = true; N.cancel = !!cancel; const r = N.r; try { r.stop(); } catch (e) { noteDone(); } setTimeout(() => { if (N.r === r) noteDone(); }, 1500); }
  function noteDone() {
    const r = N.r; N.r = null; if (!r) return; try { r.onend = r.onresult = r.onerror = null; } catch (e) {}
    const s = Math.round((Date.now() - N.t0) / 1000), text = (N.text + ' ' + N.part).replace(/\s+/g, ' ').trim(); noteUi(false);
    if (N.cancel) return; if (!text) return toast('Non ho sentito parole: riprova più vicino al microfono.');
    QAPP.handle(text, { nota: true, durata: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') });
  }
  $('mic').onclick = () => N.r ? noteStop() : noteStart();
  $('recCancel').onclick = () => noteStop(true);
  $('cf').addEventListener('submit', e => { if (N.r) { e.preventDefault(); e.stopImmediatePropagation(); noteStop(); } }, true);

  // ── 2) conversazione dal vivo ──
  // fasi: 'l' ascolta, 'p' sta rispondendo (richiesta in corso), 's' parla. In ogni fase, se parli tu, Quasar si ferma e ti ascolta.
  const V = { on: false, phase: '', turn: 0, spoken: '', engine: '', rec: null, barge: null, carry: [], vad: null };
  const vs = (s, label, text) => { V.phase = s; $('vc').dataset.s = s; $('vcS').textContent = label; if (text !== undefined) $('vcT').textContent = text; };
  function isEcho(t) { const w = words(t); if (!w.length) return true; const said = new Set(words(V.spoken)); const hit = w.filter(x => said.has(x)).length; return hit / w.length >= 0.6 || (w.length <= 2 && hit === w.length); }
  let AC = null;
  function tick(f = 660) { try { AC = AC || new AC_(); const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.04, AC.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.12); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.14); } catch (e) {} }
  function syncChi() { const c = QAPP.chi(); $('vc').dataset.chi = c; document.querySelectorAll('#vc [data-chi]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.chi === c))); }

  // un turno: audio (Whisper) o testo (dettatura) -> risposta in streaming letta frase per frase
  async function turn(input, bargedIn) {
    if (!V.on) return; const t = ++V.turn;
    vs('p', input.testo ? 'Quasar risponde' : 'Ti ho sentito', input.testo || '');
    tick();
    let sp = null, said = '';
    const sentence = s => { if (t !== V.turn) return; if (!sp) { sp = stream(); V.spoken = ''; vs('s', 'Quasar parla'); } V.spoken += ' ' + s; said += ' ' + s; $('vcT').textContent = said.trim(); sp.push(s); };
    const cut = splitter(sentence);
    const res = await QAPP.live({ ...input, voce: true }, {
      onHeard: h => { if (t !== V.turn) return false; V.carry = []; if (bargedIn && isEcho(h)) return false; if (HUSH.test(h) && words(h).length <= 3) return false; $('vcT').textContent = h; vs('p', 'Quasar risponde'); return true; },
      onDelta: x => cut.add(x),
      onCoach: r => sentence(r),
    });
    if (t !== V.turn || !V.on) return;
    syncChi();
    if (!res || res.annullata || res.vuoto || res.eco) return listen();
    if (res.error && !sp) { sentence(res.say || 'Non riesco a rispondere ora.'); }
    else if (res.switch) sentence(res.say);
    cut.end();
    if (!sp) return listen();
    sp.close(() => { if (t === V.turn && V.on) listen(); });
  }

  // ── motore 'whisper': microfono, eco cancellata, rilevamento voce, WAV 16 kHz ──
  async function micOpen() {
    if (V.vad) return V.vad;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const ac = new AC_(); if (ac.state === 'suspended') await ac.resume().catch(() => {});
    const src = ac.createMediaStreamSource(stream); const proc = ac.createScriptProcessor(2048, 1, 1);
    const E = V.vad = { stream, ac, src, proc, sr: ac.sampleRate, floor: 0.006, echo: 0, hot: 0, quiet: 0, cap: null, capMs: 0, voiced: 0, pre: [], preMs: 0 };
    proc.onaudioprocess = e => { const x = e.inputBuffer.getChannelData(0); onFrame(new Float32Array(x)); try { e.outputBuffer.getChannelData(0).fill(0); } catch (er) {} };
    src.connect(proc); proc.connect(ac.destination);
    return E;
  }
  function micClose() { const E = V.vad; V.vad = null; if (!E) return; try { E.proc.onaudioprocess = null; E.src.disconnect(); E.proc.disconnect(); E.stream.getTracks().forEach(t => t.stop()); E.ac.close(); } catch (e) {} }
  function onFrame(x) {
    const E = V.vad; if (!E || !V.on) return;
    let sum = 0; for (let i = 0; i < x.length; i++) sum += x[i] * x[i]; const rms = Math.sqrt(sum / x.length), dt = x.length / E.sr * 1000;
    $('orb').style.setProperty('--lv', Math.min(1, rms * 18).toFixed(2));
    const speaking = V.phase === 's';
    if (speaking) E.echo = Math.max(rms, E.echo * 0.97); else E.echo *= 0.9;
    let th = Math.max(E.floor * 3.2, 0.012);
    if (speaking) th = Math.max(th, E.echo * 1.9, 0.035);
    if (!E.cap) {
      E.pre.push(x); E.preMs += dt; while (E.preMs > 450 && E.pre.length > 1) { E.preMs -= E.pre.shift().length / E.sr * 1000; }
      if (rms < th && !speaking) E.floor = Math.min(0.05, Math.max(0.001, E.floor * 0.97 + rms * 0.03));
      E.hot = rms > th ? E.hot + dt : Math.max(0, E.hot - dt);
      const need = speaking ? 240 : V.phase === 'p' ? 200 : 110;
      if (E.hot >= need && (!speaking || S.barge)) {
        // inizio frase: se Quasar parlava o stava rispondendo, si ferma e ti ascolta (l'audio di prima si unisce)
        const barged = V.phase !== 'l';
        if (barged) { V.turn++; QAPP.liveCancel(); stopSpeak(); }
        E.cap = E.pre.slice(); E.capMs = E.preMs; E.voiced = E.hot; E.quiet = 0; E.barged = barged; E.pre = []; E.preMs = 0; E.hot = 0;
        vs('l', 'Ti ascolto…', '');
      }
      return;
    }
    E.cap.push(x); E.capMs += dt;
    if (rms < th * 0.8) E.quiet += dt; else { E.quiet = 0; E.voiced += dt; }
    if (E.quiet >= (PAUSE[S.pausa] || 750) || E.capMs > 25000) {
      const cap = E.cap; E.cap = null; const barged = E.barged;
      if (E.voiced < 260) { if (!V.carry.length) vs('l', 'Ti ascolto'); return; } // colpo di tosse, rumore breve
      const all = V.carry.concat(cap);
      // se riprendi a parlare prima che Quasar abbia capito, questo audio si unisce al nuovo (V.carry); si azzera appena capisce
      V.carry = all; turn({ audio: wav(all, E.sr) }, barged);
    }
  }
  // Float32 (frequenza della scheda audio) -> WAV PCM 16 bit, 16 kHz mono, base64
  function wav(chunks, sr) {
    let n = 0; for (const c of chunks) n += c.length; const all = new Float32Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    const k = sr / 16000, m = Math.floor(n / k), pcm = new Int16Array(m);
    for (let i = 0; i < m; i++) { const a = Math.floor(i * k), b = Math.min(n, Math.floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += all[j]; const v = s / Math.max(1, b - a); pcm[i] = Math.max(-1, Math.min(1, v)) * 32767; }
    const buf = new ArrayBuffer(44 + m * 2), d = new DataView(buf); const w = (p, s) => { for (let i = 0; i < s.length; i++) d.setUint8(p + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); d.setUint32(4, 36 + m * 2, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, m * 2, true);
    new Int16Array(buf, 44).set(pcm);
    const u8 = new Uint8Array(buf); let bin = ''; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  // ── motore 'browser': dettatura del browser (ripiego) ──
  function stopRec(r) { if (!r) return; try { r.onend = r.onresult = r.onerror = null; r.abort(); } catch (e) {} }
  function newRec() { const r = new SR(); r.lang = 'it-IT'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1; return r; }
  const incomplete = t => /\b(e|ma|che|perche|pero|quindi|poi|di|a|da|in|con|su|per|il|lo|la|i|gli|le|un|una|mi|ti|se|tipo|cioe|allora|anche)$/i.test(words(t).slice(-1)[0] || '');
  function srListen(prefix = '') {
    if (!V.on) return; stopRec(V.rec); const r = V.rec = newRec(); let got = prefix, idle = null, sent = false;
    const finish = () => { if (sent || V.rec !== r) return; sent = true; clearTimeout(idle); stopRec(r); V.rec = null; const t = got.trim(); if (!t || (HUSH.test(t) && words(t).length <= 3)) return listen(); turn({ testo: t }, false); };
    r.onresult = e => { if (V.rec !== r) return; let all = ''; for (let i = 0; i < e.results.length; i++) all += ' ' + e.results[i][0].transcript; got = (prefix + ' ' + all).replace(/\s+/g, ' ').trim();
      if (V.phase !== 'l') { if (words(got).length < 2 || (V.phase === 's' && isEcho(got))) return; V.turn++; QAPP.liveCancel(); stopSpeak(); vs('l', 'Ti ascolto…'); }
      $('vcT').textContent = got; clearTimeout(idle); idle = setTimeout(finish, (PAUSE[S.pausa] || 750) + (incomplete(got) ? 900 : 300)); };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micErr(e.error); end(); } };
    r.onend = () => { if (V.rec !== r || sent) return; if (got && V.phase === 'l') finish(); else setTimeout(() => { if (V.on && V.rec === r) srListen(V.phase === 'l' ? got : ''); }, 200); };
    try { r.start(); } catch (e) { setTimeout(() => V.on && srListen(prefix), 400); }
  }

  function listen() {
    if (!V.on) return; V.carry = [];
    vs('l', 'Ti ascolto', '');
    if (V.engine === 'browser' && (!V.rec)) srListen();
  }
  async function start() {
    if (!MIC && !SR) return noSR(); if (N.r) noteStop(true);
    if (TTS) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {} } // sblocca l'audio su iPhone
    V.on = true; V.turn++; $('vc').hidden = false; syncChi(); vs('p', 'Accendo il microfono…', '');
    V.engine = (S.ascolto === 'browser' && SR) || !MIC ? 'browser' : 'whisper';
    if (V.engine === 'whisper') { try { await micOpen(); } catch (e) { if (SR) { V.engine = 'browser'; toast('Uso la dettatura del browser: il microfono diretto non si è aperto.'); } else { micErr(e && e.name); return end(); } } }
    if (!V.on) return micClose();
    const t0 = V.turn; const hello = QAPP.chi() === 'coach' ? 'Modalità coach, ti ascolto.' : 'Eccomi.';
    if (TTS) { V.spoken = hello; vs('s', 'Quasar parla', hello); speak(hello, () => V.on && V.turn === t0 && listen()); if (V.engine === 'browser') srListen(); } else listen();
  }
  function end() { V.on = false; V.turn++; QAPP.liveCancel && QAPP.liveCancel(); stopRec(V.rec); V.rec = null; micClose(); stopSpeak(); V.carry = []; $('vc').hidden = true; }
  $('talk').onclick = start; $('vcEnd').onclick = end;
  document.querySelectorAll('#vc [data-chi]').forEach(b => b.addEventListener('click', () => setTimeout(syncChi)));
  // tocco sulla sfera: se parla o risponde si ferma e ascolta; se stai parlando chiude la frase subito
  $('orb').onclick = () => { if (!V.on) return;
    if (V.phase === 's' || V.phase === 'p') { V.turn++; QAPP.liveCancel(); stopSpeak(); return listen(); }
    const E = V.vad; if (E && E.cap) { E.quiet = 99999; onFrame(new Float32Array(2048)); } else if (V.rec) { try { V.rec.stop(); } catch (e) {} } };
  addEventListener('keydown', e => { if (e.key === 'Escape' && V.on && $('vset').hidden) end(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && V.on) end(); });

  // ── pannello "Voce di Quasar" ──
  const panel = document.createElement('section'); panel.id = 'vset'; panel.className = 'glass vset'; panel.hidden = true; panel.setAttribute('aria-label', 'Voce di Quasar');
  panel.innerHTML = `<div class="dh"><h2>Voce di Quasar</h2><button class="btn ghost" type="button" data-v="x">Chiudi</button></div>
    <label class="sel"><span>Voce</span><select data-v="voice"></select></label>
    <p class="muted vsN" data-v="note"></p>
    <div class="vsP" role="group" aria-label="Carattere della voce">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="btn ghost sm" data-p="${k}">${p[0]}</button>`).join('')}</div>
    <label class="rng"><span>Velocità <b data-o="rate"></b></span><input type="range" min="0.6" max="1.6" step="0.02" data-v="rate"></label>
    <label class="rng"><span>Tono <b data-o="pitch"></b></span><input type="range" min="0.5" max="1.6" step="0.02" data-v="pitch"></label>
    <label class="rng"><span>Volume <b data-o="vol"></b></span><input type="range" min="0.2" max="1" step="0.05" data-v="vol"></label>
    <label class="sel"><span>Pausa prima che risponda</span><select data-v="pausa"><option value="corta">Corta (più veloce)</option><option value="normale">Normale</option><option value="lunga">Lunga (se fai pause mentre pensi)</option></select></label>
    <label class="sel"><span>Ascolto</span><select data-v="ascolto"><option value="whisper">Preciso: Whisper, capisce meglio l'italiano</option><option value="browser">Dettatura del browser</option></select></label>
    <label class="chk"><input type="checkbox" data-v="barge"> Fermalo quando parlo sopra</label>
    <div class="vsA"><button class="btn" type="button" data-v="test">Prova la voce</button><button class="btn ghost" type="button" data-v="reset">Valori iniziali</button></div>`;
  document.body.appendChild(panel);
  const q = s => panel.querySelector(s);
  function fillVoices() {
    const sel = q('[data-v=voice]'); if (!sel) return; const vs_ = voices();
    const it = vs_.filter(v => /^it/i.test(v.lang)), other = vs_.filter(v => !/^it/i.test(v.lang));
    const opt = v => `<option value="${v.name.replace(/"/g, '&quot;')}">${v.name.replace(/</g, '&lt;')}${good(v) ? ' · naturale' : ''}${/^it/i.test(v.lang) ? '' : ' (' + v.lang + ')'}</option>`;
    sel.innerHTML = '<option value="">Automatica (la migliore italiana)</option>' + (it.length ? `<optgroup label="Italiano">${it.map(opt).join('')}</optgroup>` : '') + (other.length ? `<optgroup label="Altre lingue (accento straniero)">${other.map(opt).join('')}</optgroup>` : '');
    sel.value = S.voice && vs_.some(v => v.name === S.voice) ? S.voice : '';
    q('[data-v=note]').textContent = vs_.length ? `${it.length} voci italiane su questo dispositivo, ${vs_.length} in tutto. Su PC con Edge trovi le voci naturali Microsoft (Isabella, Elsa, Diego, Giuseppe); su Android installa altre voci da Impostazioni › Sintesi vocale.` : 'Questo dispositivo non ha voci di sintesi.';
  }
  function paint() {
    fillVoices();
    for (const k of ['rate', 'pitch', 'vol']) { q(`[data-v=${k}]`).value = S[k]; q(`[data-o=${k}]`).textContent = k === 'vol' ? Math.round(S[k] * 100) + '%' : (+S[k]).toFixed(2) + '×'; }
    q('[data-v=pausa]').value = S.pausa; q('[data-v=ascolto]').value = S.ascolto; q('[data-v=barge]').checked = !!S.barge;
    q('[data-v=ascolto]').disabled = !(MIC && SR);
    panel.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === S.preset)));
  }
  const sample = () => speak(QAPP.chi() === 'coach' ? 'Ok, ricevuto. Da adesso faccio così.' : 'Ciao, sono Quasar. Partiamo da una cosa sola: cosa hai mangiato ieri sera?');
  panel.addEventListener('input', e => { const k = e.target.dataset.v; if (!k) return;
    if (['rate', 'pitch', 'vol'].includes(k)) { S[k] = +e.target.value; S.preset = ''; }
    else if (k === 'barge') S.barge = e.target.checked; else if (k === 'voice' || k === 'pausa' || k === 'ascolto') S[k] = e.target.value;
    saveS(); paint(); if (k === 'voice') sample(); });
  panel.addEventListener('change', e => { if (['rate', 'pitch', 'vol'].includes(e.target.dataset.v)) sample(); });
  panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { const p = PRESETS[b.dataset.p]; Object.assign(S, { preset: b.dataset.p, rate: p[1], pitch: p[2] }); saveS(); paint(); sample(); }
    else if (b.dataset.v === 'x') panel.hidden = true; else if (b.dataset.v === 'test') sample();
    else if (b.dataset.v === 'reset') { S = { ...DEF }; saveS(); paint(); sample(); } });
  const openSet = () => { paint(); panel.hidden = false; q('[data-v=voice]').focus(); };
  const vb = document.createElement('button'); vb.type = 'button'; vb.className = 'btn ghost'; vb.id = 'voiceBtn'; vb.textContent = 'Voce'; vb.onclick = openSet;
  $('talk').insertAdjacentElement('afterend', vb);
  const vb2 = document.createElement('button'); vb2.type = 'button'; vb2.className = 'btn ghost sm'; vb2.textContent = 'Voce e ascolto'; vb2.onclick = openSet;
  $('vcEnd').insertAdjacentElement('beforebegin', vb2);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) panel.hidden = true; });

  window.QVOICE = { addListen, speak, stopSpeak, stream, splitter, settings: () => ({ ...S }), _V: V, _N: N, _wav: wav, _frame: onFrame };
})();
