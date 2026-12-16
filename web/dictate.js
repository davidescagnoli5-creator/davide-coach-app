/* Dettatura a voce nei campi di testo dei piani (note e obiettivi delle fasi della mappa, indicazioni per l'AI,
   note dei microcicli…). Un microfono accanto al campo: tocchi, parli, il testo si aggiunge a quello che c'è.
   Modi, dal migliore: app Android con riconoscimento del telefono (ponte stt), riconoscimento del browser
   (SpeechRecognition, Chrome/Edge/Safari), altrimenti registrazione + trascrizione /api/transcribe (come Dave).
   Si aggancia da solo ai campi con data-dict o ai selettori in SEL. window.DICT: attach, SEL. */
(() => {
  if (window.DICT) return;
  const SEL = '[data-dict],[data-mai-pt],[data-mai-person],[data-mai-prompt],[data-mai-edit],input[data-c$="|note"],#wuNo';
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  const NA = () => window.__NATIVE_APP || {};
  const natStt = () => !!(NA().stt && window.ReactNativeWebView);
  const natPost = m => { try { window.ReactNativeWebView.postMessage(JSON.stringify(m)); } catch (e) {} };
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._dc); t._dc = setTimeout(() => t.hidden = true, 3600); } };
  const MIC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>';
  const st = document.createElement('style');
  st.textContent = `.dcW{display:flex;align-items:center;gap:6px;min-width:0;box-sizing:border-box}.dcW>input,.dcW>textarea{flex:1;min-width:0;width:auto!important;margin:0}
.dcW.ta{align-items:flex-start}
button.dcM{flex:0 0 auto;width:38px;height:38px;min-width:38px;min-height:38px!important;padding:0!important;border-radius:50%!important;border:1.5px solid var(--line,#cfd8e3)!important;background:var(--bg,#fff)!important;color:var(--acc,#1572E8)!important;display:grid;place-items:center;cursor:pointer}
button.dcM.rec{background:#c62828!important;border-color:#c62828!important;color:#fff!important;animation:dcP 1.2s infinite}
button.dcM.busy{opacity:.6}
@media(max-width:700px){.mai .ph>.dcW{flex:1 1 100%!important}}
@keyframes dcP{0%{box-shadow:0 0 0 0 rgba(198,40,40,.45)}100%{box-shadow:0 0 0 10px rgba(198,40,40,0)}}`;
  document.head.appendChild(st);

  let A = null; // dettatura attiva: { el, btn, stop }
  // unisce il testo dettato a quello che c'è: niente spazio prima di punteggiatura o di un a capo
  const join = (a, b) => { a = String(a || ''); b = String(b || '').replace(/^[ \t]+|[ \t]+$/g, ''); if (!b) return a;
    if (/^[\n.,;:!?]/.test(b)) return a.replace(/[ \t]+$/, '') + b; return a && !/\s$/.test(a) ? a + ' ' + b : a + b; };
  // maiuscola all'inizio, dopo un punto o dopo un a capo (anche se la frase comincia in grassetto)
  const cap = (base, s) => (!String(base).trim() || /[.!?\n][ \t]*$/.test(base)) ? s.replace(/^([\s*]*)(\p{Ll})/u, (m, p, c) => p + c.toUpperCase()) : s;
  /* Comandi a voce nei campi di testo lunghi (Davide 16/12):
     «a capo» / «vai a capo» = riga nuova; «nuovo paragrafo» / «riga vuota» = riga vuota in mezzo; «punto e a capo» = punto e riga nuova.
     Solo nei campi con data-dictfmt (messaggio dell'invio piani): «scrivi in grassetto …» mette in **grassetto** le parole che seguono
     fino a «fine grassetto» (o «chiudi grassetto»), alla fine della frase, a un a capo o alla fine della dettatura. */
  const RX = {
    pac: /[ \t]*[,;.]?[ \t]*\b(?:punto e a capo|punto a capo)\b[ \t]*[,.;:]?[ \t]*/gi,
    par: /[ \t]*[,;.]?[ \t]*\b(?:nuovo paragrafo|nuovo capoverso|riga vuota|doppio a capo)\b[ \t]*[,.;:]?[ \t]*/gi,
    nl: /[ \t]*,?[ \t]*\b(?:(?:vai|va|andare|torna|tornare)\s+)?a capo\b[ \t]*[,.;:]?[ \t]*/gi,
    bOpen: /[ \t]*\b(?:scrivi|scrivere|scriviamo|metti|mettere)\s+(?:in\s+|il\s+)?grassetto\b[ \t]*[,.;:]?[ \t]*/i,
    bClose: /[ \t]*[,.;]?[ \t]*\b(?:fine|chiudi|chiudere|stop|basta|togli|termina)\s+(?:il\s+|del\s+)?grassetto\b[ \t]*[,;:]?/i
  };
  function voiceCmd(el, s) {
    if (!el || el.tagName !== 'TEXTAREA') return s;
    s = String(s || '').replace(RX.pac, '.\n').replace(RX.par, '\n\n').replace(RX.nl, '\n');
    if (el.hasAttribute('data-dictfmt')) {
      let out = '', rest = s, m, guard = 0;
      while ((m = RX.bOpen.exec(rest)) && guard++ < 20) {
        out += rest.slice(0, m.index).replace(RX.bClose, '') + (m.index ? ' ' : ''); rest = rest.slice(m.index + m[0].length);
        const c = RX.bClose.exec(rest), e = /[.!?\n]/.exec(rest);
        let end = rest.length, skip = 0;
        if (c && (!e || c.index <= e.index)) { end = c.index; skip = c[0].length; } else if (e) end = e.index;
        const w = rest.slice(0, end).trim(); out += w ? '**' + w + '**' : ''; rest = rest.slice(end + skip); if (w && /^[^\s.,;:!?]/.test(rest)) out += ' ';
      }
      s = out + rest.replace(new RegExp(RX.bClose.source, 'gi'), '');
    } else s = s.replace(RX.bOpen, ' ');
    return s.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/ {2,}/g, ' ').replace(/([.!?][ \t]+|\n)(\**)(\p{Ll})/gu, (m, a, b, c) => a + b + c.toUpperCase());
  }
  function setVal(el, v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
  function done() { if (!A) return; const { el, btn } = A; btn.classList.remove('rec', 'busy'); btn.title = btn.getAttribute('aria-label'); el.dispatchEvent(new Event('change', { bubbles: true })); A = null; }

  async function transcribe(blob) {
    const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
    const D = window.DC || {}; let tok = '';
    try { const { data } = await D.sb.auth.getSession(); tok = data.session && data.session.access_token; } catch (e) {}
    const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ audio: b64, mime: blob.type }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return String(j.text || '').trim();
  }

  function start(el, btn) {
    if (A) { const same = A.el === el; A.stop(); if (same) return; }
    let base = el.value; const base0 = base;
    btn.classList.add('rec'); btn.title = 'Sto ascoltando: tocca per fermare';
    if (natStt()) {
      let acc = '';
      A = { el, btn, mode: 'stt', base0, stop: () => { natPost({ t: 'stt-stop' }); done(); }, kill: () => { A.onStt = null; natPost({ t: 'stt-abort' }); done(); } };
      const me = A;
      A.onStt = m => {
        if (m.ev === 'result') { const x = String(m.text || '').trim(); if (m.final) acc = join(acc, x); setVal(el, join(base, cap(base, voiceCmd(el, join(acc, m.final ? '' : x))))); }
        else if ((m.ev === 'end' || (m.ev === 'error' && /no-speech|speech-timeout/.test(m.error))) && me.held && A === me) { base = el.value; acc = ''; natPost({ t: 'stt-start', lang: 'it-IT' }); } // dito ancora sul microfono: continua ad ascoltare dopo una pausa
        else if (m.ev === 'end' || m.ev === 'error') done();
      };
      natPost({ t: 'stt-start', lang: 'it-IT' }); return;
    }
    if (SR) {
      const r = new SR(); r.lang = 'it-IT'; r.continuous = true; r.interimResults = true;
      let fin = '', got = false;
      A = { el, btn, mode: 'sr', base0, stop: () => { try { r.stop(); } catch (e) {} }, kill: () => { r.onresult = null; r.onend = null; r.onerror = null; try { r.abort(); } catch (e) {} done(); } };
      r.onresult = ev => { got = true; let part = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const x = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin = join(fin, x); else part = join(part, x); } setVal(el, join(base, cap(base, voiceCmd(el, join(fin, part))))); };
      r.onerror = ev => { if (/not-allowed|service-not-allowed/.test(ev.error)) { toast('Permesso del microfono negato'); } else if (!got && canRec && ev.error !== 'no-speech' && ev.error !== 'aborted') { const a = A; r.onend = null; done(); return rec(el, btn); } };
      const me = A;
      r.onend = () => { if (A === me && me.held) { base = el.value; fin = ''; try { r.start(); return; } catch (e) {} } if (A && A.el === el) done(); }; // dito ancora sul microfono: continua dopo una pausa
      try { r.start(); } catch (e) { done(); if (canRec) rec(el, btn); }
      return;
    }
    if (canRec) return rec(el, btn);
    btn.classList.remove('rec'); toast('Il microfono non è disponibile su questo dispositivo');
  }
  async function rec(el, btn) {
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { btn.classList.remove('rec'); return toast('Microfono non disponibile: ' + (e.message || e)); }
    const chunks = [], mr = new MediaRecorder(stream), t0 = Date.now();
    btn.classList.add('rec'); btn.title = 'Registro: tocca per fermare e scrivere';
    A = { el, btn, mode: 'rec', base0: el.value, stop: () => { try { mr.stop(); } catch (e) {} } };
    const me = A;
    A.fin = new Promise(ok => { A.finOk = ok; });
    const cap2 = setTimeout(() => { try { mr.stop(); } catch (e) {} }, 120e3);
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = async () => {
      clearTimeout(cap2); stream.getTracks().forEach(x => x.stop()); btn.classList.remove('rec');
      if (me.cancel) { done(); return; } // annullato scorrendo a sinistra: niente trascrizione
      btn.classList.add('busy');
      const ph = el.placeholder; el.placeholder = 'Trascrivo…';
      try { const txt = await transcribe(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); if (txt && !/^\[audio non comprensibile\]$/.test(txt)) setVal(el, join(el.value, cap(el.value, voiceCmd(el, txt)))); else toast('Non ho capito, riprova'); }
      catch (e) { toast('Vocale non trascritto: ' + (e.message || e)); }
      finally { el.placeholder = ph; const fo = A && A.finOk; done(); if (fo) fo(el.value); }
    };
    mr.start();
  }
  // ponte dettatura dell'app Android: le risposte vanno alla dettatura attiva, il resto a chi c'era prima (Dave)
  const prev = window.__nativeStt;
  window.__nativeStt = m => { if (A && A.mode === 'stt' && A.onStt) return A.onStt(m); return prev && prev(m); };
  // se assist.js si carica dopo e sovrascrive il ponte, lo riprendo restando in catena
  setTimeout(() => { const cur = window.__nativeStt; if (cur && !cur._dc) { const w = m => { if (A && A.mode === 'stt' && A.onStt) return A.onStt(m); return cur(m); }; w._dc = 1; window.__nativeStt = w; } }, 0);
  window.__nativeStt._dc = 1;

  function attach(el) {
    if (!el || el._dc || el.disabled || el.readOnly || !el.parentElement) return;
    el._dc = 1;
    const cs = getComputedStyle(el), par = el.parentElement;
    const w = document.createElement('span'); w.className = 'dcW' + (el.tagName === 'TEXTAREA' ? ' ta' : '');
    // il contenitore prende il posto del campo nel layout (flex della riga, larghezza piena)
    w.style.flex = cs.flex; if (cs.flexBasis === '100%' || el.offsetWidth >= par.clientWidth - 30 || cs.display === 'block') w.style.width = '100%';
    if (parseFloat(cs.minWidth) > 0) w.style.minWidth = cs.minWidth;
    w.style.marginTop = cs.marginTop; w.style.marginBottom = cs.marginBottom;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dcM'; b.innerHTML = MIC; b.setAttribute('data-noreorder', '');
    b.setAttribute('aria-label', 'Detta a voce'); b.title = 'Detta a voce';
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); start(el, b); });
    par.insertBefore(w, el); w.appendChild(el); w.appendChild(b);
    hold(b, el);
  }
  // tieni premuto come i vocali di WhatsApp (holdmic.js); il tocco breve resta come prima
  let recWait = null; // registrazione che sta aprendo il microfono
  function hold(b, el, onStop) {
    if (!window.HOLDMIC || b._hm) return;
    HOLDMIC.wire(b, {
      active: () => !!(A && A.btn === b) || recWait === b,
      start: () => { const p = start(el, b); if (p && p.then) { recWait = b; p.then(() => { if (recWait === b) recWait = null; if (A && A.btn === b && b._hmPend) { const c = b._hmPend; b._hmPend = null; c === 'x' ? cancel(b) : A.stop(); } }); } },
      stop: () => { if (A && A.btn === b) { A.held = false; A.stop(); if (onStop) onStop(); } else if (recWait === b) b._hmPend = 's'; },
      cancel: () => { if (A && A.btn === b) cancel(b); else if (recWait === b) b._hmPend = 'x'; },
      held: on => { if (A && A.btn === b) A.held = on; }
    });
  }
  function cancel(b) {
    if (!A || A.btn !== b) return; const a = A; a.held = false; a.cancel = true;
    if (a.mode === 'rec') { a.stop(); setVal(a.el, a.base0); return; }
    a.kill ? a.kill() : a.stop(); setVal(a.el, a.base0);
  }
  let q = 0;
  const scan = () => { q = 0; document.querySelectorAll(SEL).forEach(el => { if ((el.tagName === 'INPUT' && ['text', 'search'].includes(el.type)) || el.tagName === 'TEXTAREA') attach(el); });
    // microfono di Dave (assist.js): stessa dettatura, ora anche tenendo premuto
    document.querySelectorAll('.asF [data-a="mic"]:not(.hmB)').forEach(b => { const ta = b.closest('form') && b.closest('form').querySelector('textarea'); if (ta) hold(b, ta, () => { try { ta.focus({ preventScroll: true }); } catch (e) {} }); }); };
  new MutationObserver(() => { if (!q) q = requestAnimationFrame(scan); }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
  // Invia mentre si sta ancora dettando: ferma subito l'ascolto e restituisce il testo del campo (con le parole appena dette).
  // Con la registrazione (senza riconoscimento live) aspetta la trascrizione e poi restituisce il testo.
  function finish(el) {
    if (!A || (el && A.el !== el)) return Promise.resolve(el ? el.value : '');
    const a = A, e = a.el;
    if (a.mode === 'rec') { const p = a.fin || Promise.resolve(e.value); a.stop(); return p; }
    a.kill ? a.kill() : a.stop(); return Promise.resolve(e.value);
  }
  window.DICT = { attach, SEL, start, finish, active: () => A, voiceCmd, join, cap };
})();
