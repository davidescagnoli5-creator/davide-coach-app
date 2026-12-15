/* Vocali nel Coach AI: microfono → testo → domanda; risposte lette ad alta voce (sintesi vocale del dispositivo, gratis). */
(function () {
  const $ = id => document.getElementById(id);
  const form = $('cf'), ta = $('ci'), msgs = $('msgs');
  if (!form || !ta || !msgs) return;
  const st = document.createElement('style');
  st.textContent = `.cv-mic{width:48px;min-width:48px;height:48px;border-radius:50%;border:1.5px solid var(--line);background:var(--bg);color:var(--blu);display:grid;place-items:center;cursor:pointer}
.cv-mic svg{width:22px;height:22px}.cv-mic.rec{background:#c62828;border-color:var(--tx-err,#c62828);color:var(--tx-onacc,#fff);animation:cvP 1.2s infinite}
@keyframes cvP{50%{box-shadow:0 0 0 8px rgba(198,40,40,.15)}}
.cv-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 0}
.cv-bar button{border:1.5px solid var(--line);background:var(--bg);border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;min-height:36px}
.cv-bar button.on{background:var(--ice);border-color:var(--blu);color:var(--ink)}
.cv-st{font-size:14px;color:var(--mut);font-weight:600}.cv-st.err{color:var(--tx-err,#c62828)}
.m.a .cv-say{display:flex;width:fit-content;align-items:center;gap:4px;margin-top:8px;border:1.5px solid var(--line);background:var(--bg);border-radius:999px;color:var(--blu);font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:6px 12px;min-height:36px}
.cv-say.on{background:#c0392b;color:#fff;border-color:#c0392b;font-weight:700}`;
  document.head.appendChild(st);

  const tts = 'speechSynthesis' in window;
  let speakOn = false; // default OFF per tutti (Davide 2026-12-11): nessuna voce AI parte da sola all'apertura
  const speakPref = () => { const p = window.DC && window.DC.prof && window.DC.prof.prefs; return !!(p && p.cvAutoRead === true); };
  let userTurns = 0; // risposte lette da sole solo dopo una domanda dell'utente in questa sessione
  const autoSpeakDecision = o => !!(o && !o.guide && !o.done && o.hasText && (o.wantSpeak || (o.speakOn && o.userTurns > 0)));
  let wantSpeak = false;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

  const mic = document.createElement('button');
  mic.type = 'button'; mic.className = 'cv-mic'; mic.title = 'Parla con il Coach AI'; mic.setAttribute('aria-label', 'Fai una domanda a voce');
  mic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>';
  form.insertBefore(mic, form.querySelector('button.btn'));
  const bar = document.createElement('div'); bar.className = 'cv-bar';
  bar.innerHTML = `<button type="button" id="cvAu"></button>${tts ? `<button type="button" id="cvSp">🔊 Leggi le risposte ad alta voce</button>` : ''}<span class="cv-st" id="cvSt"></span>`;
  form.parentNode.insertAdjacentElement('afterend', bar);
  const status = (t, err) => { const e = $('cvSt'); e.textContent = t || ''; e.classList.toggle('err', !!err); };
  const paintSp = () => { const b = $('cvSp'); if (b) { b.classList.toggle('on', speakOn); b.textContent = speakOn ? '🔊 Risposte lette ad alta voce: sì' : '🔈 Leggi le risposte ad alta voce'; } };
  const setSpeak = (v, remote) => { speakOn = !!v; try { localStorage.setItem('cvSpeak', speakOn ? '1' : '0'); } catch (e) {} if (!speakOn && tts) speechSynthesis.cancel(); paintSp();
    const dc = window.DC; if (remote && dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { cvAutoRead: speakOn }); dc.prof.prefs = prefs; dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id).then(() => {}, () => {}); } };
  if ($('cvSp')) $('cvSp').onclick = () => setSpeak(!speakOn, true);
  addEventListener('dc-auth', () => setSpeak(speakPref(), false));
  addEventListener('dc-cvautoread', e => setSpeak(!!(e.detail), false));
  paintSp();
  // Invio automatico dopo una pausa: scelta di ogni utente (localStorage + profiles.prefs.voice_auto). Predefinito: sì.
  let autoSend = localStorage.getItem('cvAuto') !== '0';
  const paintAu = () => { const b = $('cvAu'); b.classList.toggle('on', autoSend); b.textContent = autoSend ? '⏱ Invio automatico dopo una pausa: sì' : '✋ Invio solo con il tasto Invia'; b.title = autoSend ? 'Dopo qualche secondo di silenzio il messaggio parte da solo' : 'Il microfono ascolta finché lo tocchi di nuovo; poi puoi correggere il testo e premere Invia'; };
  const setAuto = (v, remote) => {
    autoSend = !!v; localStorage.setItem('cvAuto', autoSend ? '1' : '0'); paintAu();
    const dc = window.DC; if (remote && dc && dc.sb && dc.me && dc.prof) { const prefs = Object.assign({}, dc.prof.prefs || {}, { voice_auto: autoSend }); dc.prof.prefs = prefs; dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id).then(() => {}, () => {}); }
  };
  $('cvAu').onclick = () => setAuto(!autoSend, true);
  addEventListener('dc-auth', () => { const p = window.DC && window.DC.prof; if (p && p.prefs && typeof p.prefs.voice_auto === 'boolean' && p.prefs.voice_auto !== autoSend) setAuto(p.prefs.voice_auto, false); });
  paintAu();

  /* ---- sintesi vocale ---- */
  function voice() { const vs = speechSynthesis.getVoices(); return vs.find(v => /^it/i.test(v.lang) && /google|natural|neural|premium|enhanced/i.test(v.name)) || vs.find(v => /^it/i.test(v.lang)); }
  let speakBtn = null; // pulsante «Ascolta» in riproduzione: diventa «Ferma» (Davide 2026-12-11)
  function paintSpeakBtn() { document.querySelectorAll('.cv-say').forEach(b => { const on = b === speakBtn; b.textContent = on ? '⏹ Ferma la lettura' : '▶ Ascolta'; b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Ferma la lettura' : 'Ascolta la risposta'); }); }
  function stopSpeak() { if (tts) speechSynthesis.cancel(); speakBtn = null; paintSpeakBtn(); }
  function speak(text, btn) {
    if (!text) return;
    if (!tts) { /* AX r43: senza sintesi vocale del browser si prova il ponte nativo dell'app; altrimenti messaggio chiaro, mai un pulsante morto */ try { if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'vx-say', text })); return; } } catch (e) {} status('Lettura vocale non disponibile in questo browser.', true); return; }
    if (btn && btn === speakBtn) { stopSpeak(); return; } // tocco di nuovo: stop immediato
    speechSynthesis.cancel();
    const clean = text.replace(/[*#_`>]/g, '').replace(/\s+/g, ' ').trim();
    // frasi brevi: alcuni browser interrompono le letture lunghe
    const parts = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const v = voice();
    speakBtn = btn || null; paintSpeakBtn();
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p.trim()); u.lang = 'it-IT'; if (v) u.voice = v; u.rate = 1.03;
      if (i === parts.length - 1) { u.onend = () => { if (speakBtn === btn) { speakBtn = null; paintSpeakBtn(); } }; u.onerror = u.onend; }
      speechSynthesis.speak(u); });
  }
  if (tts) speechSynthesis.onvoiceschanged = () => {};

  /* ---- risposte: bottone "Ascolta" e lettura automatica ---- */
  let tmr = null;
  const bubbleText = m => { const c = m.cloneNode(true); c.querySelectorAll('.who,.cv-say').forEach(x => x.remove()); return c.textContent.trim(); }; /* AX r43: testo completo della bolla (il primo span poteva essere vuoto e il pulsante non nasceva) */
  const decorate = () => {
    msgs.querySelectorAll('.m.a').forEach(m => {
      const txt = bubbleText(m); if (!txt || /^Sto pensando/.test(txt)) return; /* AX r43: il pulsante nasce sempre; speak() gestisce l'assenza di sintesi vocale */
      if (m.classList.contains('cg-guide')) m.dataset.cvDone = 1; // la guida non viene mai letta da sola: solo con il pulsante Ascolta
      if (!m.querySelector('.cv-say')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'cv-say'; b.textContent = '▶ Ascolta';
        if (!tts && !window.ReactNativeWebView) { b.disabled = true; b.title = 'Sintesi vocale non disponibile su questo dispositivo'; b.setAttribute('aria-label', 'Ascolta (voce non disponibile su questo dispositivo)'); m.appendChild(b);
          const n = document.createElement('span'); n.className = 'cv-novoice'; n.textContent = 'Voce non disponibile su questo dispositivo'; n.style.cssText = 'display:block;font-size:12px;color:var(--mut);margin-top:4px'; m.appendChild(n); }
        else { b.title = 'Leggi questa risposta ad alta voce'; b.setAttribute('aria-label', 'Ascolta la risposta'); b.onclick = () => speak(bubbleText(m), b); m.appendChild(b); } }
    });
  };
  new MutationObserver(() => {
    decorate(); /* AX r43: pulsante subito, senza attendere la fine dello streaming */
    clearTimeout(tmr);
    tmr = setTimeout(() => {
      decorate();
      const last = [...msgs.querySelectorAll('.m.a')].pop(); if (!last) return;
      const s = last.querySelector('span:not(.who)'); const txt = s ? s.textContent.trim() : '';
      if (!txt || /^Sto pensando/.test(txt) || last.dataset.cvDone) return;
      last.dataset.cvDone = 1;
      if (tts && autoSpeakDecision({ guide: last.classList.contains('cg-guide'), done: false, hasText: !!txt, wantSpeak, speakOn, userTurns })) speak(txt, last.querySelector('.cv-say'));
      wantSpeak = false;
    }, 700);
  }).observe(msgs, { childList: true, subtree: true, characterData: true });
  msgs.querySelectorAll('.m.a').forEach(m => { m.dataset.cvDone = 1; }); decorate();

  /* ---- domanda a voce ---- */
  form.addEventListener('submit', () => { userTurns++; });
  const send = text => { ta.value = text; wantSpeak = true; status(''); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); };
  const logged = () => !!(window.DC && window.DC.me && window.DC.sb);
  let rec = null, sr = null, recStarting = false, recStopAsked = false, recCancelAsked = false;

  async function startRecord() {
    if (tts) speechSynthesis.cancel(); // parli tu: la lettura si ferma subito
    recStarting = true; recStopAsked = false; recCancelAsked = false;
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { recStarting = false; status('Microfono non disponibile: controlla i permessi.'); return; }
    recStarting = false;
    const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, mt ? { mimeType: mt } : undefined);
    rec = { mr, stream, chunks: [], t0: Date.now() };
    mr.ondataavailable = e => e.data.size && rec && rec.chunks.push(e.data);
    mr.onstop = finish;
    mr.start(250); mic.classList.add('rec'); status('Ti ascolto… tocca di nuovo il microfono per inviare.');
    rec.timer = setInterval(() => { const s = Math.round((Date.now() - rec.t0) / 1000); status(`Ti ascolto… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} (tocca il microfono per inviare)`); if (s >= 90) stopRecord(); }, 500);
    if (recCancelAsked) { rec.cancel = true; stopRecord(); } else if (recStopAsked) stopRecord(); // dito già rilasciato mentre il telefono apriva il microfono
  }
  function stopRecord() { if (!rec) return; clearInterval(rec.timer); mic.classList.remove('rec'); try { rec.mr.stop(); } catch (e) {} rec.stream.getTracks().forEach(t => t.stop()); }
  async function finish() {
    const r = rec; rec = null; if (!r || r.cancel || !r.chunks.length || Date.now() - r.t0 < 700) { status(r && r.cancel ? 'Vocale annullato.' : ''); return; }
    const mime = (r.mr.mimeType || r.chunks[0].type || 'audio/webm').split(';')[0];
    const blob = new Blob(r.chunks, { type: mime });
    const ph = ta.placeholder; status('Trascrivo…'); ta.placeholder = 'Trascrivo il vocale…'; mic.disabled = true;
    try {
      let b64, sendMime = mime;
      try { const wv = await window.toWav(blob, 90); b64 = wv.b64; sendMime = wv.mime; }
      catch (x) { b64 = await new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = ko; fr.readAsDataURL(blob); }); }
      const { data } = await window.DC.sb.auth.getSession();
      const res = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ audio: b64, mime: sendMime }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.text) throw new Error(j.error || 'trascrizione non riuscita');
      if (/audio non comprensibile/i.test(j.text)) { status('Non ho sentito bene, riprova parlando più vicino al telefono.', true); return; }
      if (autoSend) send(j.text); else { ta.value = (ta.value.trim() + ' ' + j.text).trim(); ta.dispatchEvent(new Event('input')); status('Testo pronto: correggilo se serve e premi Invia.'); ta.focus(); }
    } catch (e) { status('Vocale non trascritto: ' + (e.message || e), true); }
    finally { mic.disabled = false; ta.placeholder = ph; }
  }
  /* ---- dettatura dal vivo: il testo compare mentre parli ---- */
  const nativeStt = () => !!(window.__NATIVE_APP && window.__NATIVE_APP.stt && window.ReactNativeWebView);
  let live = null;
  const post = m => window.ReactNativeWebView.postMessage(JSON.stringify(m));
  function paint() { if (!live) return; ta.value = (live.base + ' ' + live.done + ' ' + live.part).replace(/\s+/g, ' ').trim(); ta.scrollTop = ta.scrollHeight; ta.dispatchEvent(new Event('input')); }
  function arm() { // si ferma da solo dopo una pausa: 2,5 s se hai già parlato, 10 s se non hai detto niente
    clearTimeout(live.idle); if (!autoSend || live.held) return; /* mentre tieni premuto il microfono non si ferma da solo */ const said = (live.done + live.part).trim();
    live.idle = setTimeout(() => stopLive(), said ? 2500 : 10000);
  }
  const liveMsg = () => autoSend ? 'Ti ascolto… parla pure, il testo compare qui sopra. Tocca il microfono per inviare.' : 'Ti ascolto… tocca il microfono per fermare e correggere, oppure Invia per mandare subito.';
  function startLive() {
    live = { base: ta.value.trim(), done: '', part: '', mode: nativeStt() ? 'native' : 'web', stopping: false, t0: Date.now() };
    mic.classList.add('rec'); status(liveMsg());
    if (live.mode === 'native') { post({ t: 'stt-start', lang: 'it-IT' }); arm(); return; }
    sr = new SR(); sr.lang = 'it-IT'; sr.interimResults = true; sr.continuous = true; sr.maxAlternatives = 1;
    sr.onresult = e => { if (!live) return; let d = '', p = ''; for (const r of e.results) { if (r.isFinal) d += r[0].transcript + ' '; else p += r[0].transcript; } live.done = d; live.part = p; paint(); arm(); };
    sr.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; live && (live.err = e.error === 'not-allowed' ? 'Microfono non consentito: controlla i permessi.' : 'Dettatura interrotta (' + e.error + ').'); };
    sr.onend = () => { if (live && !live.stopping && (!autoSend || live.held) && !live.err && Date.now() - live.t0 < 600000) return restart(); endLive(); };
    try { sr.start(); arm(); } catch (e) { endLive(); }
  }
  // senza invio automatico il riconoscimento del telefono si chiude da solo dopo un silenzio: riparto tenendo il testo
  function restart() {
    if (Date.now() - (live.rs || 0) < 800) return; live.rs = Date.now();
    live.base = ta.value.trim(); live.done = ''; live.part = '';
    if (live.mode === 'native') { post({ t: 'stt-start', lang: 'it-IT' }); return; }
    try { sr.start(); } catch (e) { endLive(); }
  }
  function stopLive() {
    if (!live || live.stopping) return; live.stopping = true; clearTimeout(live.idle);
    if (live.mode === 'native') { post({ t: 'stt-stop' }); live.fb = setTimeout(endLive, 2500); } else if (sr) { try { sr.stop(); } catch (e) { endLive(); } }
  }
  function endLive() {
    if (!live) return; const l = live; live = null; sr = null; clearTimeout(l.idle); clearTimeout(l.fb); mic.classList.remove('rec');
    const said = (l.done + ' ' + l.part).trim(); const t = ta.value.trim();
    if (said && t && !autoSend) { status('Testo pronto: correggilo se serve e premi Invia.'); ta.focus(); return; }
    if (said && t) send(t); else status(l.err || (said ? '' : 'Non ho sentito niente, riprova.'), !!l.err);
  }
  // eventi dal riconoscimento vocale del telefono (app Android)
  window.__nativeStt = m => {
    if (!live || live.mode !== 'native' || !m) return;
    if (m.ev === 'result') { if (m.final) { live.done += ' ' + m.text; live.part = ''; } else live.part = m.text; paint(); if (!live.stopping) arm(); }
    else if (m.ev === 'error') { if ((m.error === 'no-speech' || m.error === 'speech-timeout') && !live.stopping && (!autoSend || live.held) && Date.now() - live.t0 < 600000) return restart(); if (m.error !== 'no-speech' && m.error !== 'speech-timeout' && m.error !== 'aborted') live.err = m.error === 'not-allowed' ? 'Microfono non consentito: controlla i permessi dell\'app.' : 'Dettatura non riuscita (' + (m.message || m.error) + ').'; endLive(); }
    else if (m.ev === 'end') { if (!live.stopping && (!autoSend || live.held) && !live.err && Date.now() - live.t0 < 600000) restart(); else endLive(); }
  };
  // Invia mentre il microfono ascolta: chiudo la dettatura senza toccare il testo e il messaggio parte subito
  document.addEventListener('submit', e => { // sul documento: in «Genera piani con AI» coachgen.js ferma l'evento prima che arrivi al form
    if (e.target !== form || !live) return; const l = live; live = null; clearTimeout(l.idle); clearTimeout(l.fb); mic.classList.remove('rec'); status('');
    if (l.mode === 'native') post({ t: 'stt-stop' }); else if (sr) { const r = sr; sr = null; r.onend = null; r.onresult = null; try { r.abort(); } catch (e) {} }
  }, true);
  function micStart() {
    if (nativeStt() || SR) return startLive();
    if (logged() && canRec) return startRecord(); // ripiego: registra e trascrive con Gemini
    if (canRec) { status('Per i vocali accedi al tuo account (sezione Messaggi).'); return; }
    status('Questo dispositivo non permette di registrare audio.');
  }
  mic.onclick = () => { // tastiera e lettori di schermo: tocca per iniziare, ritocca per fermare
    if (tts) speechSynthesis.cancel();
    if (live) return stopLive();
    if (rec) return stopRecord();
    micStart();
  };
  // annulla (dito scorso a sinistra): il testo detto sparisce, nulla parte
  function cancelMic() {
    if (live) { const l = live; live = null; clearTimeout(l.idle); clearTimeout(l.fb); mic.classList.remove('rec');
      if (l.mode === 'native') post({ t: 'stt-stop' }); else if (sr) { const r = sr; sr = null; r.onend = null; r.onresult = null; r.onerror = null; try { r.abort(); } catch (e) {} }
      ta.value = l.base; ta.dispatchEvent(new Event('input')); status('Dettatura annullata.'); return; }
    if (rec) { rec.cancel = true; stopRecord(); return; }
    if (recStarting) recCancelAsked = true;
  }
  // tieni premuto come i vocali di WhatsApp: rilasci = fermo, scorri su = bloccato, scorri a sinistra = annulla
  if (window.HOLDMIC) HOLDMIC.wire(mic, {
    active: () => !!(live || rec || recStarting),
    start: () => { if (tts) speechSynthesis.cancel(); micStart(); if (live) { live.held = true; status('Ti ascolto… rilascia per fermare, scorri su per bloccare, a sinistra per annullare.'); } },
    stop: () => { if (live) return stopLive(); if (rec) return stopRecord(); if (recStarting) recStopAsked = true; },
    cancel: cancelMic,
    held: on => { if (!live) return; live.held = on; if (!on && !live.stopping) { status(liveMsg()); arm(); } }
  });
})();
