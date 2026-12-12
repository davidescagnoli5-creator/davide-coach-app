// Voce di Quasar, tutta gratuita: dettatura e sintesi vocale del dispositivo (Web Speech API), niente servizi a pagamento.
// 1) Nota vocale: tocchi il microfono, parli, tocchi Invia. Il testo dettato va all'AI come messaggio del cliente.
// 2) Conversazione in tempo reale: ascolta di continuo, risponde a voce, si ferma appena parli tu (anche mentre parla).
(() => {
  const $ = id => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TTS = 'speechSynthesis' in window;
  const words = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) || [];
  const HUSH = /^(stop|basta|zitto|zitta|fermati|silenzio|ok basta|aspetta|pausa|ferma)(?=$|[\s,.!;:])/i;
  const toast = m => window.QAPP && QAPP.toast(m);
  const noSR = () => toast('Questo browser non ha la dettatura vocale. Usa Chrome o Edge su PC e Android, Safari su iPhone e iPad.');
  const micErr = e => toast(e === 'not-allowed' || e === 'service-not-allowed' ? 'Microfono non permesso: consentilo nelle impostazioni del browser per questo sito.' : 'Non ti ho sentito bene, riprova.');

  // ── sintesi vocale ──
  function itVoice() { const vs = speechSynthesis.getVoices(); return vs.find(v => /^it/i.test(v.lang) && /google|natural|neural|premium|enhanced|online|alice|federica/i.test(v.name)) || vs.find(v => /^it/i.test(v.lang)); }
  if (TTS) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } catch (e) {} }
  let sayId = 0;
  function speak(text, done) {
    const id = ++sayId;
    if (!TTS || !text) { done && done(); return id; }
    speechSynthesis.cancel();
    const clean = String(text).replace(/[*#_`>•]/g, '').replace(/\s+/g, ' ').trim();
    // frasi brevi: Chrome interrompe da solo le letture lunghe
    const parts = clean.match(/[^.!?;:]+[.!?;:]*/g) || [clean]; const chunks = []; let cur = '';
    for (const p of parts) { if ((cur + p).length > 180 && cur) { chunks.push(cur); cur = p; } else cur += p; } if (cur.trim()) chunks.push(cur);
    const v = itVoice(); let i = 0;
    const next = () => { if (id !== sayId) return; if (i >= chunks.length) { done && done(); return; }
      const u = new SpeechSynthesisUtterance(chunks[i++].trim()); u.lang = 'it-IT'; if (v) u.voice = v; u.rate = 1.03;
      u.onend = next; u.onerror = () => { if (id === sayId) { done && done(); } }; speechSynthesis.speak(u); };
    next(); return id;
  }
  function stopSpeak() { sayId++; if (TTS) try { speechSynthesis.cancel(); } catch (e) {} }

  // "Ascolta" sotto ogni risposta
  function addListen(d, text) {
    if (!TTS) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost sm say'; b.textContent = 'Ascolta';
    b.onclick = () => { if (b.dataset.on) { stopSpeak(); b.dataset.on = ''; b.textContent = 'Ascolta'; return; }
      document.querySelectorAll('.say[data-on]').forEach(x => { x.dataset.on = ''; x.textContent = 'Ascolta'; });
      b.dataset.on = '1'; b.textContent = 'Ferma'; speak(text, () => { b.dataset.on = ''; b.textContent = 'Ascolta'; }); };
    const fb = d.querySelector('.fb'); d.insertBefore(b, fb || null);
  }

  // ── 1) nota vocale ──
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
    // il riconoscimento si chiude da solo dopo una pausa: se la nota è ancora aperta riparte e continua il testo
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

  // ── 2) conversazione in tempo reale ──
  // Turni: ascolta finché non fai una pausa naturale, poi risponde breve. Se riprendi a parlare mentre pensa, annulla e aspetta.
  // Interruzione: mentre parla resta in ascolto (dettatura) e, su PC, misura anche il volume del microfono: appena parli, tace.
  const V = { on: false, rec: null, barge: null, speaking: false, spoken: '', busy: false, turn: 0, vad: null };
  const vs = (s, label, text) => { $('vc').dataset.s = s; $('vcS').textContent = label; if (text !== undefined) $('vcT').textContent = text; };
  function isEcho(t) { const w = words(t); if (!w.length) return true; const said = new Set(words(V.spoken)); const hit = w.filter(x => said.has(x)).length; return hit / w.length >= 0.6 || (w.length <= 2 && hit === w.length); }
  const incomplete = t => /\b(e|ma|che|perche|pero|quindi|poi|di|a|da|in|con|su|per|il|lo|la|i|gli|le|un|una|mi|ti|se|tipo|cioe|allora|anche)$/i.test(words(t).slice(-1)[0] || '');
  const PAUSA = 1100, PAUSA_LUNGA = 2100; // pausa naturale; più lunga se la frase sembra a metà
  const real = t => { const w = words(t); return w.length >= 2 || (w[0] || '').length >= 3; };
  const textOf = (e, noEcho) => { let all = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (!noEcho || !isEcho(x)) all += ' ' + x; } return all.trim(); };

  function stopRec(r) { if (!r) return; try { r.onend = r.onresult = r.onerror = null; r.abort(); } catch (e) {} }
  function newRec() { const r = new SR(); r.lang = 'it-IT'; r.continuous = true; r.interimResults = true; return r; }
  // ascolta un turno; prefix = parole già dette, r = riconoscitore già acceso da riusare (così non si perdono le prime parole)
  function listen(prefix = '', r = null, noEcho = false) {
    if (!V.on) return; if (V.rec && V.rec !== r) stopRec(V.rec);
    r = r || newRec(); V.rec = r; let got = prefix, idle = null, sent = false;
    vs('l', 'Ti ascolto', prefix);
    const finish = () => { if (sent || V.rec !== r) return; sent = true; clearTimeout(idle); stopRec(r); V.rec = null; heard(got); };
    const wait = () => { clearTimeout(idle); idle = setTimeout(finish, incomplete(got) ? PAUSA_LUNGA : PAUSA); };
    r.onresult = e => { if (V.rec !== r) return; const t = textOf(e, noEcho); got = (prefix + ' ' + t).trim(); $('vcT').textContent = got; wait(); };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micErr(e.error); end(); } };
    r.onend = () => { if (V.rec !== r || sent) return; if (got) finish(); else setTimeout(() => { if (V.on && V.rec === r) listen(); }, 250); };
    if (got) wait();
    if (!r._on) { try { r.start(); r._on = true; } catch (e) { setTimeout(() => V.on && listen(prefix), 400); } }
  }
  // segnale breve e discreto: ho capito che hai finito, ci penso (come in una chiamata vera)
  let AC = null;
  function tick(f = 660) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.05, AC.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.14); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.16); } catch (e) {} }
  async function heard(text) {
    if (!V.on) return; text = String(text || '').trim();
    if (!text || (HUSH.test(text) && words(text).length <= 3)) return listen();
    const turn = ++V.turn; V.busy = true; vs('p', 'Ci penso…', text); tick();
    watchWhileThinking(text, turn);
    const res = await QAPP.handle(text, { voce: true });
    if (turn !== V.turn || !V.on) return; // hai ripreso a parlare: questa risposta non serve più
    V.busy = false; stopRec(V.rec); V.rec = null; syncChi();
    if (res && res.annullata) return listen();
    const say = res ? res.say : '';
    const after = async () => { if (!V.on || turn !== V.turn) return;
      if (res && res.then) { vs('p', 'Rifaccio la risposta…', ''); watchWhileThinking('', turn); const s2 = await res.then; if (turn !== V.turn || !V.on) return; stopRec(V.rec); V.rec = null; if (s2) return talk(s2, () => V.on && turn === V.turn && listen()); }
      listen(); };
    if (!say) return after();
    talk(say, after);
  }
  // mentre pensa resta in ascolto: se riprendi a parlare, annulla la risposta e continua ad ascoltarti
  function watchWhileThinking(prefix, turn) {
    if (!V.on) return; stopRec(V.rec); const r = newRec(); V.rec = r;
    r.onresult = e => { if (V.rec !== r || turn !== V.turn) return; const t = textOf(e, true); if (!real(t)) return;
      V.turn++; QAPP.cancel(); stopSpeak(); V.speaking = false; V.busy = false; listen(prefix, r, true); r.onresult(e); };
    r.onerror = () => {}; r.onend = () => { if (V.rec === r && turn === V.turn && V.busy) { try { r.start(); } catch (e) {} } };
    try { r.start(); r._on = true; } catch (e) {}
  }
  // a voce niente monologhi: al massimo circa 40 parole, e se la risposta finiva con una domanda la domanda resta. Il testo intero resta in chat.
  function brief(t, max = 40) {
    const fr = String(t || '').replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]*/g) || []; const n = x => words(x).length;
    if (n(t) <= max + 10) return String(t || '').trim();
    const out = []; let c = 0; for (const f of fr) { if (out.length && c + n(f) > max) break; out.push(f.trim()); c += n(f); }
    const q = fr.filter(f => /\?\s*$/.test(f)).pop(); if (q && !out.includes(q.trim()) && c + n(q) <= max + 20) out.push(q.trim());
    return out.join(' ');
  }
  function talk(say, done) {
    say = brief(say);
    V.speaking = true; V.spoken = say; vs('s', 'Quasar parla', say);
    const id = speak(say, () => { if (id !== sayId) return; V.speaking = false; bargeOff(); done && done(); });
    bargeOn();
  }
  // interrompere: ferma subito la voce, annulla il resto e passa ad ascoltare
  function interrupt(r) { if (!V.speaking) return; stopSpeak(); V.speaking = false; V.turn++; bargeOff(r); }
  function syncChi() { const c = QAPP.chi(); $('vc').dataset.chi = c; document.querySelectorAll('#vc [data-chi]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.chi === c))); }
  function bargeOn() {
    bargeOff(); if (!V.on) return;
    if (SR) { const r = V.barge = newRec();
      r.onresult = e => { if (V.barge !== r || !V.speaking) return; const all = textOf(e, true); if (!real(all)) return;
        interrupt(r); if (HUSH.test(all) && words(all).length <= 3) { stopRec(r); return listen(); }
        listen('', r, true); r.onresult(e); };
      r.onerror = () => {}; r.onend = () => { if (V.barge === r && V.speaking) { try { r.start(); } catch (e) {} } };
      try { r.start(); r._on = true; } catch (e) { V.barge = null; } }
    vadOn();
  }
  function bargeOff(keep) { const r = V.barge; V.barge = null; if (r && r !== keep) stopRec(r); V.vadArm = false; }
  // misura del volume (solo PC): parte in pochi decimi di secondo, prima che la dettatura riconosca le parole.
  // Sui telefoni il microfono non si può condividere in modo affidabile con la dettatura, quindi lì resta solo la dettatura.
  const VAD_OK = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext)) && !matchMedia('(pointer:coarse)').matches;
  async function vadOn() {
    if (!VAD_OK || !V.on) return;
    try {
      if (!V.vad) { const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        const ac = new (window.AudioContext || window.webkitAudioContext)(); const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an);
        V.vad = { stream, ac, an, buf: new Float32Array(an.fftSize) }; }
      const v = V.vad; if (v.ac.state === 'suspended') await v.ac.resume().catch(() => {});
      const id = sayId; let t0 = performance.now(), floor = 0, hot = 0, last = t0; V.vadArm = true;
      const loop = () => { if (!V.vadArm || id !== sayId || !V.speaking) return; const now = performance.now(), dt = now - last; last = now;
        v.an.getFloatTimeDomainData(v.buf); let sum = 0; for (const x of v.buf) sum += x * x; const rms = Math.sqrt(sum / v.buf.length);
        if (now - t0 < 350) floor = Math.max(floor, rms); // primi decimi: livello dell'eco della voce di Quasar
        else { hot = rms > Math.max(floor * 1.8, 0.02) ? hot + dt : Math.max(0, hot - dt / 2); if (hot >= 160) { const r = V.barge; interrupt(r); if (r) listen('', r, true); else listen(); return; } }
        requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    } catch (e) { /* microfono non condivisibile: resta l'interruzione con la dettatura */ }
  }
  function vadOff() { const v = V.vad; V.vad = null; V.vadArm = false; if (!v) return; try { v.stream.getTracks().forEach(t => t.stop()); v.ac.close(); } catch (e) {} }
  function start() {
    if (!SR) return noSR(); if (N.r) noteStop(true);
    if (TTS) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {} } // sblocca l'audio su iPhone
    V.on = true; V.turn++; $('vc').hidden = false; syncChi();
    const t0 = V.turn; if (TTS) talk(QAPP.chi() === 'coach' ? 'Modalità coach, ti ascolto.' : 'Eccomi, ti ascolto.', () => V.on && V.turn === t0 && listen()); else listen();
  }
  function end() { V.on = false; V.turn++; stopRec(V.rec); V.rec = null; bargeOff(); vadOff(); stopSpeak(); V.speaking = false; V.busy = false; $('vc').hidden = true; }
  $('talk').onclick = start; $('vcEnd').onclick = end;
  document.querySelectorAll('#vc [data-chi]').forEach(b => b.addEventListener('click', () => setTimeout(syncChi)));
  // tocco sulla sfera: se parla tace e ascolta; se ascolta chiude il turno e risponde
  $('orb').onclick = () => { if (!V.on) return; if (V.speaking) { interrupt(); listen(); } else if (V.rec && !V.busy) { V.rec.stop(); } };
  addEventListener('keydown', e => { if (e.key === 'Escape' && V.on) end(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && V.on) end(); });

  window.QVOICE = { addListen, speak, stopSpeak, _V: V, _N: N };
})();
