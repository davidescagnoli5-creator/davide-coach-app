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
  const V = { on: false, rec: null, barge: null, speaking: false, spoken: '', busy: false };
  const vs = (s, label, text) => { $('vc').dataset.s = s; $('vcS').textContent = label; if (text !== undefined) $('vcT').textContent = text; };
  function isEcho(t) { const w = words(t); if (!w.length) return true; const said = new Set(words(V.spoken)); const hit = w.filter(x => said.has(x)).length; return hit / w.length >= 0.6 || (w.length <= 2 && hit === w.length); }
  const incomplete = t => /\b(e|ma|che|perche|pero|quindi|poi|di|a|da|in|con|su|per|il|lo|la|i|gli|le|un|una|mi|ti|se)$/i.test(words(t).slice(-1)[0] || '');

  function stopRec(r) { if (!r) return; try { r.onend = r.onresult = r.onerror = null; r.abort(); } catch (e) {} }
  function listen() {
    if (!V.on) return; stopRec(V.rec); vs('l', 'Ti ascolto', '');
    const r = V.rec = new SR(); r.lang = 'it-IT'; r.continuous = true; r.interimResults = true; let got = '', idle = null, sent = false;
    const finish = () => { if (sent || V.rec !== r) return; sent = true; clearTimeout(idle); stopRec(r); V.rec = null; heard(got); };
    r.onresult = e => { let all = ''; for (let i = 0; i < e.results.length; i++) all += ' ' + e.results[i][0].transcript; got = all.trim(); $('vcT').textContent = got;
      clearTimeout(idle); idle = setTimeout(finish, incomplete(got) ? 1900 : 1100); };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micErr(e.error); end(); } };
    r.onend = () => { if (V.rec !== r || sent) return; if (got) finish(); else setTimeout(() => { if (V.on && V.rec === r) listen(); }, 250); };
    try { r.start(); } catch (e) { setTimeout(() => V.on && listen(), 400); }
  }
  async function heard(text) {
    if (!V.on) return; text = String(text || '').trim();
    if (!text || (HUSH.test(text) && words(text).length <= 3)) return listen();
    V.busy = true; vs('p', 'Ci penso…', text);
    const res = await QAPP.handle(text, { voce: true }); V.busy = false; if (!V.on) return;
    syncChi();
    const say = res ? res.say : 'Aspetta, sto ancora rispondendo al messaggio di prima.';
    const after = async () => { if (!V.on) return;
      if (res && res.then) { vs('p', 'Rifaccio la risposta…', ''); const s2 = await res.then; if (V.on && s2) return talk('Ecco come risponderei al cliente. ' + s2, () => V.on && listen()); }
      listen(); };
    if (!say) return after();
    talk(say, after);
  }
  function talk(say, done) {
    V.speaking = true; V.spoken = say; vs('s', 'Quasar parla', say);
    const id = speak(say, () => { if (id !== sayId) return; V.speaking = false; bargeOff(); done && done(); });
    bargeOn();
  }
  function syncChi() { const c = QAPP.chi(); $('vc').dataset.chi = c; document.querySelectorAll('#vc [data-chi]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.chi === c))); }
  // mentre parla resta in ascolto: se senti parole vere (non l'eco della sua voce) si zittisce e ascolta te
  function bargeOn() {
    bargeOff(); if (!V.on || !SR) return;
    const r = V.barge = new SR(); r.lang = 'it-IT'; r.continuous = true; r.interimResults = true;
    r.onresult = e => { if (V.barge !== r || !V.speaking) return; let all = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (!isEcho(x)) all += ' ' + x; } all = all.trim();
      const w = words(all); if (!w.length || !(w.length >= 2 || w[0].length >= 3)) return;
      stopSpeak(); V.speaking = false; bargeOff();
      if (HUSH.test(all) && w.length <= 3) return listen();
      listen(); $('vcT').textContent = all; };
    r.onerror = () => {}; r.onend = () => { if (V.barge === r && V.speaking) { try { r.start(); } catch (e) {} } };
    try { r.start(); } catch (e) { V.barge = null; }
  }
  function bargeOff() { const r = V.barge; V.barge = null; stopRec(r); }
  function start() {
    if (!SR) return noSR(); if (N.r) noteStop(true);
    if (TTS) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {} } // sblocca l'audio su iPhone
    V.on = true; $('vc').hidden = false; syncChi(); listen();
  }
  function end() { V.on = false; stopRec(V.rec); V.rec = null; bargeOff(); stopSpeak(); V.speaking = false; $('vc').hidden = true; }
  $('talk').onclick = start; $('vcEnd').onclick = end;
  document.querySelectorAll('#vc [data-chi]').forEach(b => b.addEventListener('click', () => setTimeout(syncChi)));
  $('orb').onclick = () => { if (!V.on) return; if (V.speaking) { stopSpeak(); V.speaking = false; bargeOff(); listen(); } else if (V.rec) { V.rec.stop(); } };
  addEventListener('keydown', e => { if (e.key === 'Escape' && V.on) end(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && V.on) end(); });

  window.QVOICE = { addListen, speak, stopSpeak, _V: V, _N: N };
})();
