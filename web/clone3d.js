/* Clone 3D video: da 1 foto + misure in app, Gemini crea un video di rotazione 360°
   a figura intera. Viewer: trascina per ruotare (scrub), play/pausa.
   Server: Edge Function ai, azioni clone3d_start/clone3d_status/clone3d_latest.
   Gate piano e chiave Gemini sono decisi lato server; qui solo messaggi chiari. */
(function () {
  'use strict';
  var dc = function () { return window.DC || {}; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- logica pura (testata) ---------- */
  function num(v, lo, hi) { var n = Number(v); if (!isFinite(n) || n < lo || n > hi) return null; return Math.round(n * 10) / 10; }
  function anthroFrom(info, health) {
    info = info || {}; health = health || {};
    var a = {}, used = [], missing = [];
    var pick = function (key, label, lo, hi, unit, vals) {
      for (var i = 0; i < vals.length; i++) { var n = num(vals[i][0], lo, hi); if (n) { a[key] = n; used.push({ k: key, label: label, value: n, unit: unit, source: vals[i][1] }); return; } }
      missing.push({ k: key, label: label });
    };
    pick('altezza', 'Altezza', 100, 250, 'cm', [[info.altezza, 'profilo'], [health.height, 'misure']]);
    pick('peso', 'Peso', 30, 300, 'kg', [[health.weight, 'ultima misura'], [info.peso, 'profilo']]);
    pick('grasso', 'Massa grassa', 2, 70, '%', [[health.fatPct, 'ultima misura'], [info.grasso, 'profilo']]);
    pick('vita', 'Circonferenza vita', 40, 250, 'cm', [[info.vita, 'profilo']]);
    if (a.peso && a.grasso) { a.massa_magra = Math.round(a.peso * (1 - a.grasso / 100) * 10) / 10; used.push({ k: 'massa_magra', label: 'Massa magra', value: a.massa_magra, unit: 'kg', source: 'calcolata' }); }
    if (a.peso && a.altezza) { a.bmi = Math.round(a.peso / Math.pow(a.altezza / 100, 2) * 10) / 10; used.push({ k: 'bmi', label: 'BMI', value: a.bmi, unit: '', source: 'calcolato' }); }
    return { anthro: a, used: used, missing: missing };
  }
  function scrubTime(startT, dx, width, duration) {
    if (!duration || !width) return startT;
    var t = startT + (dx / width) * duration;
    t = t % duration; if (t < 0) t += duration;
    return t;
  }
  /* Prompt pronto da incollare nell'app Gemini o in Google Vids: misure solo se presenti, mai inventate. */
  function geminiPrompt(anthro, outfit) {
    var a = anthro || {}, m = [];
    if (a.altezza) m.push('altezza ' + a.altezza + ' cm');
    if (a.peso) m.push('peso ' + a.peso + ' kg');
    if (a.grasso) m.push('massa grassa ' + a.grasso + '%');
    if (a.massa_magra) m.push('massa magra ' + a.massa_magra + ' kg');
    if (a.vita) m.push('circonferenza vita ' + a.vita + ' cm');
    var o = String(outfit || '').trim();
    return [
      'Crea un video fotorealistico verticale (9:16) di 8 secondi della stessa persona della foto che ti allego, a figura intera dalla testa ai piedi, in uno studio con sfondo grigio chiaro uniforme e luce morbida.',
      'La persona ruota lentamente su se stessa di 360 gradi a velocità costante (fronte, fianco, schiena, fianco, fronte), braccia rilassate lungo i fianchi, piedi uniti. Telecamera ferma, niente zoom, corpo sempre tutto inquadrato.',
      m.length ? 'Le proporzioni del corpo devono rispettare queste misure reali, senza snellire né ingrossare: ' + m.join(', ') + '.' : 'Mantieni le proporzioni del corpo esattamente come nella foto.',
      o ? 'Abbigliamento e aspetto: ' + o + '.' : 'Abbigliamento: canotta blu aderente e pantaloncini neri, a piedi nudi.',
      'Stesso volto e stessa identità della foto per tutto il video. Niente testo, niente filigrane, nessun\'altra persona.'
    ].join(' ');
  }
  function gateMsg(code) {
    if (code === 'not_included') return 'Il Clone 3D video è incluso nei piani con AI. Attiva l’add-on AI o passa a un piano che lo include: lo trovi in Abbonamento.';
    if (code === 'no_key') return 'Per generare il Clone 3D collega la tua AI: in «La tua AI» accedi con il tuo account OpenRouter (un tocco, nessuna chiave da incollare). Il video si paga con i crediti del tuo account, circa 0,20 $ a clone.';
    return '';
  }

  /* ---------- stato ---------- */
  var S = { photoB64: '', mime: 'image/jpeg', prompt: '', jobId: '', polling: null, anthro: null, videoUrl: '' };
  try { S.jobId = localStorage.getItem('clone3dJob') || ''; } catch (e) {}

  function isPro() { var d = dc(); return !!(d.prof && d.prof.role === 'pro'); }
  function host() {
    /* AX r43: lato professionista la sezione vive nella Dashboard pro (v-dashboard); prima finiva in v-oggi (sezione cliente nascosta) e il pro non la vedeva mai. Se l'host esiste nella sezione sbagliata, viene spostato. */
    var v = document.getElementById(isPro() ? 'v-dashboard' : 'v-oggi') || document.getElementById('v-oggi') || document.getElementById('v-dashboard');
    if (!v) return null;
    var h = document.getElementById('clone3dHost');
    if (h && h.parentNode === v) return h;
    if (!h) { h = document.createElement('div'); h.id = 'clone3dHost'; h.className = 'c'; h.style.cssText = 'margin:16px 0'; }
    var hero = v.querySelector('.hero');
    if (hero && hero.parentNode === v) hero.after(h); else v.appendChild(h);
    return h;
  }
  function st(t, cls) { var x = document.getElementById('c3st'); if (x) { x.textContent = t; x.className = 'st ' + (cls || ''); } }

  async function loadAnthro() {
    var d = dc(); var info = (d.prof && d.prof.info) || {}; var health = {};
    try {
      if (d.sb && d.me) {
        var r = await d.sb.from('health_days').select('data,day').eq('client_id', d.me.id).order('day', { ascending: false }).limit(30);
        var rows = (r && r.data) || [];
        for (var i = 0; i < rows.length; i++) {
          var x = rows[i].data || {};
          if (!health.weight && x.weight) health.weight = x.weight;
          if (!health.fatPct && x.fatPct) health.fatPct = x.fatPct;
          if (!health.height && x.height) health.height = x.height;
        }
      }
    } catch (e) { /* misure opzionali: si usa solo la foto, dichiarato */ }
    S.anthro = anthroFrom(info, health);
    return S.anthro;
  }

  function anthroHtml() {
    if (!S.anthro) return '<p class="note">Leggo le tue misure…</p>';
    var u = S.anthro.used, m = S.anthro.missing;
    var h = '';
    if (u.length) h += '<p class="note" style="margin:6px 0">Misure usate per le proporzioni: ' + u.map(function (x) { return esc(x.label) + ' <b>' + esc(x.value) + (x.unit ? ' ' + esc(x.unit) : '') + '</b> (' + esc(x.source) + ')'; }).join(' · ') + '.</p>';
    else h += '<p class="note" style="margin:6px 0">Nessuna misura in app: il clone userà solo la foto.</p>';
    if (m.length) h += '<p class="note" style="margin:6px 0">Mancano: ' + m.map(function (x) { return esc(x.label); }).join(', ') + '. Puoi aggiungerle in <a href="#profilo">Profilo</a> per proporzioni più fedeli: non vengono mai inventate.</p>';
    return h;
  }

  function viewerHtml() {
    if (!S.videoUrl) return '';
    return '<div id="c3view" style="max-width:340px;margin:10px auto">' +
      '<video id="c3vid" src="' + esc(S.videoUrl) + '" loop muted playsinline preload="auto" style="width:100%;border-radius:14px;background:#111;touch-action:none;cursor:grab"></video>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:8px">' +
      '<button type="button" class="chip" id="c3play">⏸ Pausa</button>' +
      '<input type="range" id="c3seek" min="0" max="1000" value="0" style="flex:1" aria-label="Ruota il clone">' +
      '<span class="note" id="c3ang">0°</span></div>' +
      '<p class="note" style="margin:6px 0">Trascina sul video (o usa il cursore) per ruotare il clone a 360°.</p></div>';
  }

  function draw() {
    var h = host(); if (!h) return;
    h.innerHTML =
      '<h3 style="margin-top:0">🧍 Clone 3D video</h3>' + (isPro() ? '<p class="note" style="margin:6px 0">Il tuo clone personale da professionista: stessa generazione dei clienti, gratuita per te come owner.</p>' : '') +
      '<p class="note" style="margin:4px 0 8px">Da una tua foto, Gemini crea un video a figura intera con rotazione completa: lo ruoti trascinando, come un modello 3D. Le proporzioni seguono le misure che hai in app.</p>' +
      '<div id="c3anthro">' + anthroHtml() + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0">' +
      '<label class="btn" style="cursor:pointer;margin:0">📷 ' + (S.photoB64 ? 'Cambia foto' : 'Scegli la foto') + '<input type="file" id="c3ph" accept="image/*" hidden></label>' +
      (S.photoB64 ? '<img id="c3thumb" alt="Foto scelta" style="height:56px;border-radius:10px">' : '') +
      '</div>' +
      '<label style="display:block;margin:8px 0">Come vuoi apparire (abbigliamento e aspetto)' +
      '<textarea id="c3prompt" rows="2" placeholder="Es. tuta da allenamento nera aderente, scarpe bianche" style="width:100%">' + esc(S.prompt) + '</textarea></label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn" id="c3go">✨ Genera il clone 3D</button>' +
      (S.videoUrl ? '<button type="button" class="chip" id="c3regen">Cambia abbigliamento e rigenera</button>' : '') +
      '</div>' +
      '<div class="st" id="c3st" style="margin-top:8px"></div>' +
      viewerHtml() +
      '<details id="c3free" style="margin-top:12px;border:1px solid var(--line,#ddd);border-radius:12px;padding:10px 12px"' + (S.freeOpen ? ' open' : '') + '>' +
      '<summary style="cursor:pointer;font-weight:600">Gratis con il tuo Gemini: crealo lì e caricalo qui</summary>' +
      '<ol class="note" style="margin:8px 0 8px 18px;padding:0">' +
      '<li>Tocca «Copia il prompt»: contiene già le tue misure e l\'abbigliamento scritto sopra.</li>' +
      '<li>Apri l\'app Gemini (con il tuo piano Google AI) oppure Google Vids, che genera video gratis con qualsiasi account Google. Allega la tua foto e incolla il prompt.</li>' +
      '<li>Scarica il video e caricalo qui con «Carica il video»: lo ruoti trascinando come gli altri cloni.</li></ol>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn" id="c3copy">Copia il prompt</button>' +
      '<a class="btn ghost" href="https://gemini.google.com/app" target="_blank" rel="noopener">Apri Gemini</a>' +
      '<a class="btn ghost" href="https://vids.google.com/" target="_blank" rel="noopener">Apri Google Vids</a>' +
      '<label class="btn ghost" style="cursor:pointer;margin:0">Carica il video<input type="file" id="c3vfile" accept="video/mp4,video/webm,video/quicktime" hidden></label>' +
      '</div><p class="note" id="c3fst" style="margin:6px 0 0"></p></details>';
    var th = h.querySelector('#c3thumb'); if (th && S.photoB64) th.src = 'data:' + S.mime + ';base64,' + S.photoB64;
    var ph = h.querySelector('#c3ph');
    if (ph) ph.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) pickPhoto(f); };
    var pr = h.querySelector('#c3prompt'); if (pr) pr.oninput = function () { S.prompt = pr.value; };
    var go = h.querySelector('#c3go'); if (go) go.onclick = function () { start(); };
    var rg = h.querySelector('#c3regen'); if (rg) rg.onclick = function () { start(); };
    var fr = h.querySelector('#c3free'); if (fr) fr.ontoggle = function () { S.freeOpen = fr.open; };
    var cp = h.querySelector('#c3copy'); if (cp) cp.onclick = function () { copyPrompt(); };
    var vf = h.querySelector('#c3vfile'); if (vf) vf.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) uploadVideo(f); };
    wireViewer();
  }

  function wireViewer() {
    var v = document.getElementById('c3vid'); if (!v) return;
    var play = document.getElementById('c3play'), seek = document.getElementById('c3seek'), ang = document.getElementById('c3ang');
    var setAng = function () { if (ang && v.duration) ang.textContent = Math.round(v.currentTime / v.duration * 360) + '°'; };
    v.addEventListener('timeupdate', function () { if (seek && v.duration && document.activeElement !== seek) seek.value = Math.round(v.currentTime / v.duration * 1000); setAng(); });
    v.play().catch(function () {});
    if (play) play.onclick = function () { if (v.paused) { v.play(); play.textContent = '⏸ Pausa'; } else { v.pause(); play.textContent = '▶ Ruota'; } };
    if (seek) seek.oninput = function () { if (v.duration) { v.currentTime = seek.value / 1000 * v.duration; setAng(); } };
    var drag = null;
    v.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, t: v.currentTime, was: !v.paused }; v.pause(); v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', function (e) { if (!drag || !v.duration) return; v.currentTime = scrubTime(drag.t, e.clientX - drag.x, v.clientWidth || 300, v.duration); setAng(); if (seek) seek.value = Math.round(v.currentTime / v.duration * 1000); });
    v.addEventListener('pointerup', function () { if (drag && drag.was) v.play(); drag = null; });
    v.addEventListener('pointercancel', function () { drag = null; });
  }

  function pickPhoto(f) {
    var img = new Image();
    img.onload = function () {
      var max = 1024, w = img.width, h = img.height, sc = Math.min(1, max / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      var url = c.toDataURL('image/jpeg', 0.85);
      S.photoB64 = url.split(',')[1] || ''; S.mime = 'image/jpeg';
      URL.revokeObjectURL(img.src); draw(); st('Foto pronta. Meglio se a figura intera, in piedi e ben illuminata.');
    };
    img.onerror = function () { st('Foto non leggibile: provane un’altra.', 'err'); };
    img.src = URL.createObjectURL(f);
  }

  async function callAi(body) {
    var d = dc();
    var sess = await d.sb.auth.getSession();
    var sn = sess && sess.data && sess.data.session;
    if (sn && sn.expires_at && sn.expires_at * 1000 - Date.now() < 60000) { try { var rr = await d.sb.auth.refreshSession(); if (rr && rr.data && rr.data.session) sn = rr.data.session; } catch (e) {} }
    var tok = sn && sn.access_token;
    var r = await fetch('https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/ai', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok, apikey: (d.sb && d.sb.supabaseKey) || window.SUPABASE_ANON || '' },
      body: JSON.stringify(body)
    });
    var j = {}; try { j = await r.json(); } catch (e) {}
    return { http: r.status, j: j };
  }

  function stopPoll() { if (S.polling) { clearInterval(S.polling); S.polling = null; } }
  function poll(jobId) {
    stopPoll();
    var t0 = Date.now();
    var tick = async function () {
      if (Date.now() - t0 > 12 * 60 * 1000) { stopPoll(); st('Sta impiegando più del previsto: riapri questa sezione tra qualche minuto, la generazione continua sul server.', 'err'); return; }
      try {
        var r = await callAi({ action: 'clone3d_status', job_id: jobId });
        if (r.j && r.j.status === 'ready' && r.j.video_url) {
          stopPoll(); S.videoUrl = r.j.video_url; draw(); st('Clone 3D pronto: trascina sul video per ruotarlo.', 'ok'); return;
        }
        if (r.j && r.j.status === 'failed') { stopPoll(); st(r.j.error || 'Generazione non riuscita: riprova.', 'err'); return; }
        st('Sto creando il tuo clone 3D con Gemini Omni… di solito 1–3 minuti. Puoi lasciare la pagina: la generazione continua.');
      } catch (e) { st('Controllo in corso…'); }
    };
    tick();
    S.polling = setInterval(tick, 8000);
  }

  function fst(t, bad) { var x = document.getElementById('c3fst'); if (x) { x.textContent = t; x.style.color = bad ? 'var(--bad,#c0392b)' : ''; } }
  async function copyPrompt() {
    var pr = document.getElementById('c3prompt'); if (pr) S.prompt = pr.value;
    var txt = geminiPrompt(S.anthro ? S.anthro.anthro : {}, S.prompt);
    try { await navigator.clipboard.writeText(txt); fst('Prompt copiato: incollalo in Gemini insieme alla tua foto.'); }
    catch (e) { window.prompt('Copia il prompt:', txt); }
  }
  async function uploadVideo(f) {
    var d = dc();
    if (!d.me || !d.sb) { fst('Accedi per caricare il video.', true); return; }
    if (!/^video\/(mp4|webm|quicktime)$/.test(f.type || '')) { fst('Carica un video MP4, WebM o MOV.', true); return; }
    if (f.size > 200 * 1024 * 1024) { fst('Video troppo grande: massimo 200 MB.', true); return; }
    fst('Preparo il caricamento…');
    try {
      var pr = document.getElementById('c3prompt'); if (pr) S.prompt = pr.value;
      var r = await callAi({ action: 'clone3d_upload_url', mime: f.type, size: f.size, prompt: S.prompt, anthro: S.anthro ? S.anthro.anthro : {} });
      if (!r.j || !r.j.ok) { fst((r.j && r.j.error) || 'Caricamento non preparato: riprova.', true); return; }
      fst('Carico il video…');
      var up = await d.sb.storage.from('clone3d').uploadToSignedUrl(r.j.path, r.j.token, f, { contentType: f.type });
      if (up && up.error) { fst('Caricamento non riuscito: ' + (up.error.message || 'riprova') + '.', true); return; }
      var done = await callAi({ action: 'clone3d_upload_done', job_id: r.j.job_id });
      if (done.j && done.j.ok && done.j.video_url) { S.videoUrl = done.j.video_url; S.jobId = done.j.job_id; try { localStorage.setItem('clone3dJob', S.jobId); } catch (e) {} stopPoll(); draw(); st('Clone 3D caricato: trascina sul video per ruotarlo.', 'ok'); return; }
      fst((done.j && done.j.error) || 'Video caricato ma non registrato: riprova.', true);
    } catch (e) { fst('Connessione assente o instabile: riprova.', true); }
  }

  /* Pulsante che apre «La tua AI» (Aspetto) quando serve collegare o ricollegare l'account. */
  function aiBtn() {
    var x = document.getElementById('c3st'); if (!x) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.style.cssText = 'display:block;margin-top:8px'; b.textContent = 'Apri «La tua AI»';
    b.onclick = function () { var t = document.querySelector('[data-xth]'); if (t) t.click(); else st('Apri Aspetto dal menu account: sezione La tua AI.'); };
    x.appendChild(b);
  }

  async function start() {
    var d = dc();
    if (!d.me) { st('Accedi per generare il tuo clone 3D.', 'err'); return; }
    if (!S.photoB64) { st('Scegli prima la foto: meglio a figura intera, in piedi e ben illuminata.', 'err'); return; }
    if (window.PRIVACY && !(await window.PRIVACY.ensure('avatar'))) { st('Foto non inviata: serve il consenso per il servizio esterno.', 'err'); return; }
    var pr = document.getElementById('c3prompt'); if (pr) S.prompt = pr.value;
    st('Avvio la generazione con Gemini…');
    try {
      var r = await callAi({ action: 'clone3d_start', image: S.photoB64, mime: S.mime, prompt: S.prompt, anthro: S.anthro ? S.anthro.anthro : {} });
      if (r.j && r.j.ok && r.j.job_id) {
        S.jobId = r.j.job_id; try { localStorage.setItem('clone3dJob', S.jobId); } catch (e) {}
        st('Generazione avviata con Gemini…'); poll(S.jobId); return;
      }
      var code = r.j && r.j.code;
      var gm = gateMsg(code);
      st(gm || (r.j && r.j.error) || 'Generazione non avviata: riprova tra poco.', 'err');
      if (code === 'no_key' || code === 'quota' || code === 'key_rejected') aiBtn();
    } catch (e) { st('Connessione assente o instabile: riprova.', 'err'); }
  }

  async function resume() {
    var d = dc(); if (!d.me) return;
    try {
      var r = await callAi({ action: 'clone3d_latest' });
      if (r.j && r.j.status === 'ready' && r.j.video_url) { S.videoUrl = r.j.video_url; if (r.j.prompt && !S.prompt) S.prompt = r.j.prompt; draw(); st('Il tuo clone 3D: trascina sul video per ruotarlo.', 'ok'); return; }
      if (r.j && r.j.status === 'running' && r.j.job_id) { S.jobId = r.j.job_id; draw(); poll(S.jobId); return; }
      if (r.j && r.j.status === 'failed') { draw(); st('L’ultima generazione non è riuscita: riprova con una foto a figura intera.', 'err'); return; }
    } catch (e) { /* sezione resta utilizzabile */ }
    draw();
  }

  function open() {
    var h = host(); if (!h) return;
    h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    var ph = h.querySelector('#c3ph'); if (ph) ph.click();
  }

  function init() {
    if (!host()) return;
    draw();
    loadAnthro().then(function () { var a = document.getElementById('c3anthro'); if (a) a.innerHTML = anthroHtml(); });
    resume();
  }
  addEventListener('dc-auth', function () { setTimeout(init, 300); });
  addEventListener('hashchange', function () { var k = location.hash.slice(1); if (k === 'oggi' || k === 'dashboard' || k === '') setTimeout(init, 200); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 500); });

  window.CLONE3D = { open: open, init: init, _pure: { anthroFrom: anthroFrom, scrubTime: scrubTime, gateMsg: gateMsg, geminiPrompt: geminiPrompt } };
})();
