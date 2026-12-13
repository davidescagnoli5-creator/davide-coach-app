/* Il mio clone: sezione #clone. Il clone nasce da foto o da un video di rotazione (creato con Gemini
   gratis o con la tua AI) e vive sul piedistallo 3D di clonemodel.js. Il cliente può vedere anche quello del coach.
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
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.2" r="2.4" fill="currentColor"/><path d="M9 9.2h6l-.6 6.3h-1.6l-.3 3.5h-1l-.3-3.5H9.6z" fill="currentColor"/><ellipse cx="12" cy="20.3" rx="7" ry="1.9" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  function section() {
    var main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode;
    if (!main) return null;
    var v = document.getElementById('v-clone');
    if (!v) { main.insertAdjacentHTML('beforeend', '<section class="view" id="v-clone"><div id="c3sec" class="c" style="max-width:640px;margin:0 auto"></div></section>'); v = document.getElementById('v-clone'); }
    return document.getElementById('c3sec');
  }
  function addNav() {
    [document.getElementById('side'), document.getElementById('tabs')].forEach(function (nav) {
      if (!nav || nav.querySelector('a[data-k="clone"]')) return;
      var a = document.createElement('a'); a.href = '#clone'; a.dataset.k = 'clone';
      a.innerHTML = ICON + (nav.id === 'tabs' ? '<span class="tabL">Il mio clone</span>' : 'Il mio clone');
      var ref = nav.querySelector('a[data-k="progressi"]') || nav.querySelector('a[data-k="agenda"]');
      if (ref) ref.after(a); else { var acc = nav.querySelector('.acc'); if (acc) nav.insertBefore(a, acc); else nav.appendChild(a); }
    });
    document.querySelectorAll('a[data-k="clone"]').forEach(function (a) { a.hidden = !dc().me; });
  }
  /* Nella Dashboard (pro) o in Oggi (cliente) resta solo un richiamo alla sezione «Il mio clone». */
  function teaser() {
    var v = document.getElementById(isPro() ? 'v-dashboard' : 'v-oggi') || document.getElementById('v-oggi') || document.getElementById('v-dashboard');
    if (!v) return;
    var h = document.getElementById('clone3dHost');
    if (!h) { h = document.createElement('div'); h.id = 'clone3dHost'; h.className = 'c'; h.style.cssText = 'margin:16px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap'; }
    if (h.parentNode !== v) { var hero = v.querySelector('.hero'); if (hero && hero.parentNode === v) hero.after(h); else v.appendChild(h); }
    h.innerHTML = '<div style="flex:1 1 200px"><h3 style="margin:0">🧍 Il mio clone</h3><p class="note" style="margin:4px 0 0">' + (S.model ? 'Il tuo clone è sul piedistallo: aprilo e giralo a 360°.' : 'Crea il tuo clone e guardalo girare sul piedistallo.') + '</p></div><a class="btn" href="#clone">Apri</a>';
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

  /* Scontorno nel browser (nessun servizio esterno, funziona anche col video caricato da Gemini):
     lo sfondo da studio è grigio chiaro e poco saturo. Si riempie a macchia d'olio dai bordi del fotogramma
     ridotto tutto ciò che è grigio e simile al vicino; quello che resta è la persona. Puro e testato. */
  function keyMask(px, w, h, opt) {
    opt = opt || {};
    var satMax = opt.satMax || 26, lumMin = opt.lumMin || 70, step = opt.step || 26;
    var n = w * h, bg = new Uint8Array(n), q = new Int32Array(n), qh = 0, qt = 0;
    var cand = function (i) { var o = i * 4, r = px[o], g = px[o + 1], b = px[o + 2]; var mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b); return (mx - mn) <= satMax && (r + g + b) / 3 >= lumMin; };
    var near = function (a, c) { var o = a * 4, p = c * 4; return Math.abs(px[o] - px[p]) + Math.abs(px[o + 1] - px[p + 1]) + Math.abs(px[o + 2] - px[p + 2]) <= step; };
    var seed = function (i) { if (!bg[i] && cand(i)) { bg[i] = 1; q[qt++] = i; } };
    for (var x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (var y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    while (qh < qt) {
      var i = q[qh++], ix = i % w;
      var nb = [ix > 0 ? i - 1 : -1, ix < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < n - w ? i + w : -1];
      for (var k = 0; k < 4; k++) { var j = nb[k]; if (j >= 0 && !bg[j] && cand(j) && near(i, j)) { bg[j] = 1; q[qt++] = j; } }
    }
    /* riquadro della persona: righe/colonne con abbastanza pixel non di sfondo (ignora il rumore) */
    var minRun = Math.max(2, Math.round(w * 0.01));
    var boxOf = function () {
      var x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (var yy = 0; yy < h; yy++) { var c = 0; for (var xx = 0; xx < w; xx++) if (!bg[yy * w + xx]) c++; if (c >= minRun) { if (yy < y0) y0 = yy; y1 = yy; } }
      for (var xx2 = 0; xx2 < w; xx2++) { var c2 = 0; for (var yy2 = 0; yy2 < h; yy2++) if (!bg[yy2 * w + xx2]) c2++; if (c2 >= minRun) { if (xx2 < x0) x0 = xx2; x1 = xx2; } }
      return x1 >= x0 && y1 >= y0 ? { x0: x0, y0: y0, x1: x1, y1: y1 } : null;
    };
    var box = boxOf(); if (!box) return { bg: bg, box: null };
    /* ombra a terra: nella fascia più bassa i pixel grigi sono pavimento, non piedi */
    var fy = box.y1 - Math.max(2, Math.round((box.y1 - box.y0) * 0.06));
    for (var sy = fy; sy <= box.y1; sy++) for (var sx = box.x0; sx <= box.x1; sx++) { var si = sy * w + sx; if (!bg[si] && cand(si)) bg[si] = 1; }
    /* buchi chiusi (tra gambe e braccia): zone grigie con lo stesso colore dello sfondo vicino */
    var sr = 0, sgc = 0, sb = 0, sn = 0;
    for (var ry = box.y0; ry <= box.y1; ry++) for (var rx = Math.max(0, box.x0 - 3); rx <= Math.min(w - 1, box.x1 + 3); rx++) { var ri = ry * w + rx; if (bg[ri]) { sr += px[ri * 4]; sgc += px[ri * 4 + 1]; sb += px[ri * 4 + 2]; sn++; } }
    if (sn) {
      sr /= sn; sgc /= sn; sb /= sn;
      var seen = new Uint8Array(n), maxA = (box.x1 - box.x0 + 1) * (box.y1 - box.y0 + 1) * 0.2;
      for (var hy = box.y0; hy <= box.y1; hy++) for (var hx = box.x0; hx <= box.x1; hx++) {
        var hi = hy * w + hx; if (bg[hi] || seen[hi] || !cand(hi)) continue;
        var comp = [hi], cr = 0, cg = 0, cb = 0; seen[hi] = 1;
        for (var ci = 0; ci < comp.length; ci++) {
          var e = comp[ci], ex = e % w; cr += px[e * 4]; cg += px[e * 4 + 1]; cb += px[e * 4 + 2];
          var nb2 = [ex > 0 ? e - 1 : -1, ex < w - 1 ? e + 1 : -1, e >= w ? e - w : -1, e < n - w ? e + w : -1];
          for (var k2 = 0; k2 < 4; k2++) { var f2 = nb2[k2]; if (f2 >= 0 && !bg[f2] && !seen[f2] && cand(f2) && near(e, f2)) { seen[f2] = 1; comp.push(f2); } }
        }
        var L = comp.length;
        if (L <= maxA && Math.abs(cr / L - sr) + Math.abs(cg / L - sgc) + Math.abs(cb / L - sb) <= 36) for (var z = 0; z < L; z++) bg[comp[z]] = 1;
      }
    }
    return { bg: bg, box: boxOf() };
  }

  /* ---------- sezione «Il mio clone» ---------- */
  var VIEWER = null;
  function proId() { var p = dc().prof || {}; return p.pro_id || p.coach_id || ''; }
  function wantsCoach() { var p = dc().prof || {}; return !!(p.prefs && p.prefs.clone_coach); }
  function showModel() {
    var box = document.getElementById('c3viewbox'); if (!box) return;
    if (VIEWER) { try { VIEWER.destroy(); } catch (e) {} VIEWER = null; }
    var m = S.tab === 'coach' ? S.coachModel : S.model;
    if (!m) {
      box.innerHTML = '<div style="border-radius:20px;padding:36px 18px;text-align:center;color:#cfe2fb;background:radial-gradient(ellipse 75% 60% at 50% 36%,#1d4f9a 0%,#0c1a33 55%,#05080f 100%)">' +
        (S.tab === 'coach' ? (S.coachLoaded ? 'Il tuo coach non ha ancora creato il suo clone.' : 'Carico il clone del tuo coach…') : (S.building ? esc(S.building) : 'Il tuo clone non c\'è ancora: crealo qui sotto.')) + '</div>';
      return;
    }
    VIEWER = window.CLONEMODEL.view(box, m, { onError: function () { st('Immagine del clone non caricata: riapri la sezione.', 'err'); } });
  }
  function draw() {
    var h = section(); if (!h) return;
    var coachOk = !isPro() && !!proId();
    if (!coachOk || !wantsCoach()) S.tab = 'mine';
    var mine = S.tab !== 'coach';
    h.innerHTML =
      '<h2 style="margin-top:0">🧍 Il mio clone</h2>' +
      (coachOk && wantsCoach() ? '<div class="seg" style="display:flex;gap:6px;margin:6px 0 10px"><button type="button" class="chip' + (mine ? ' on' : '') + '" data-c3tab="mine">Il mio</button><button type="button" class="chip' + (!mine ? ' on' : '') + '" data-c3tab="coach">Il mio coach</button></div>' : '') +
      '<div id="c3viewbox" style="max-width:420px;margin:0 auto"></div>' +
      '<p class="note" style="text-align:center;margin:8px 0 0">Trascina a destra o a sinistra per girarlo: continua da solo se lo lanci.</p>' +
      '<div class="st" id="c3st" style="margin-top:8px"></div>' +
      (mine && S.model && S.model.meta.n > 1 ? '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px"><button type="button" class="chip" id="c3flip">Gira al contrario rispetto al piedistallo</button></div>' : '') +
      (mine && S.model && S.model.meta.n === 1 ? '<p class="note" style="margin:6px 0">Con una sola foto il clone resta frontale. Per vederlo da tutti i lati carica un video di rotazione o 4-8 foto.</p>' : '') +
      (coachOk ? '<label class="note" style="display:flex;gap:8px;align-items:center;margin:12px 0 0"><input type="checkbox" id="c3coach"' + (wantsCoach() ? ' checked' : '') + '> Mostra anche il clone del mio coach</label>' : '') +
      (mine ? createHtml() : '');
    wireCreate(h);
    h.querySelectorAll('[data-c3tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.c3tab; draw(); if (S.tab === 'coach') loadCoach(); }; });
    var cc = h.querySelector('#c3coach'); if (cc) cc.onchange = function () { setCoachPref(cc.checked); };
    var fl = h.querySelector('#c3flip'); if (fl) fl.onclick = flipDir;
    showModel();
  }
  function createHtml() {
    return '<details id="c3make" style="margin-top:16px;border:1px solid var(--line,#ddd);border-radius:14px;padding:10px 14px"' + (!S.model || S.makeOpen ? ' open' : '') + '>' +
      '<summary style="cursor:pointer;font-weight:600">' + (S.model ? 'Aggiorna il tuo clone' : 'Crea il tuo clone') + '</summary>' +
      '<div id="c3anthro">' + anthroHtml() + '</div>' +
      '<h4 style="margin:12px 0 4px">1 · Dalle foto (gratis, subito)</h4>' +
      '<p class="note" style="margin:0 0 6px">Una foto ti mette sul piedistallo di fronte. Per girarti a 360° carica 4-8 foto a figura intera su sfondo chiaro e uniforme, in ordine: davanti, poi girandoti verso destra fino a tornare davanti.</p>' +
      '<label class="btn" style="cursor:pointer;margin:0">📷 Carica le foto<input type="file" id="c3views" accept="image/*" multiple hidden></label>' +
      '<h4 style="margin:14px 0 4px">2 · Dal video di rotazione</h4>' +
      '<p class="note" style="margin:0 0 6px">Il video ti dà il giro completo: l\'app ne ritaglia 36 viste e le mette sul piedistallo.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<label class="btn ghost" style="cursor:pointer;margin:0">Carica il video<input type="file" id="c3vfile" accept="video/mp4,video/webm,video/quicktime" hidden></label>' +
      (S.videoUrl ? '<button type="button" class="chip" id="c3rebuild">Rifai il clone dal tuo ultimo video</button>' : '') +
      '</div><p class="note" id="c3fst" style="margin:6px 0 0"></p>' +
      '<details style="margin-top:8px"><summary class="note" style="cursor:pointer">Il video lo crea Gemini: gratis dall\'app Gemini o con la tua AI collegata</summary>' +
      '<label style="display:block;margin:8px 0">Come vuoi apparire (abbigliamento e aspetto)' +
      '<textarea id="c3prompt" rows="2" placeholder="Es. tuta da allenamento nera aderente, scarpe bianche" style="width:100%">' + esc(S.prompt) + '</textarea></label>' +
      '<ol class="note" style="margin:6px 0 8px 18px;padding:0"><li>Tocca «Copia il prompt»: contiene le tue misure e l\'abbigliamento.</li><li>Apri Gemini o Google Vids, allega la tua foto e incolla il prompt.</li><li>Scarica il video e caricalo qui sopra con «Carica il video».</li></ol>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn" id="c3copy">Copia il prompt</button>' +
      '<a class="btn ghost" href="https://gemini.google.com/app" target="_blank" rel="noopener">Apri Gemini</a>' +
      '<a class="btn ghost" href="https://vids.google.com/" target="_blank" rel="noopener">Apri Google Vids</a></div>' +
      '<p class="note" style="margin:10px 0 4px">Oppure lo genera l\'app con la tua AI collegata (OpenRouter, circa 0,20 $ dal tuo account):</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<label class="btn ghost" style="cursor:pointer;margin:0">' + (S.photoB64 ? 'Cambia foto' : 'Scegli la foto') + '<input type="file" id="c3ph" accept="image/*" hidden></label>' +
      (S.photoB64 ? '<img id="c3thumb" alt="Foto scelta" style="height:56px;border-radius:10px">' : '') +
      '<button type="button" class="btn" id="c3go">✨ Genera il video</button></div>' +
      '</details></details>';
  }
  function wireCreate(h) {
    var mk = h.querySelector('#c3make'); if (mk) mk.ontoggle = function () { S.makeOpen = mk.open; };
    var th = h.querySelector('#c3thumb'); if (th && S.photoB64) th.src = 'data:' + S.mime + ';base64,' + S.photoB64;
    var ph = h.querySelector('#c3ph'); if (ph) ph.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) pickPhoto(f); };
    var pr = h.querySelector('#c3prompt'); if (pr) pr.oninput = function () { S.prompt = pr.value; };
    var go = h.querySelector('#c3go'); if (go) go.onclick = function () { start(); };
    var cp = h.querySelector('#c3copy'); if (cp) cp.onclick = function () { copyPrompt(); };
    var vf = h.querySelector('#c3vfile'); if (vf) vf.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) uploadVideo(f); };
    var vw = h.querySelector('#c3views'); if (vw) vw.onchange = function (ev) { var fs = [].slice.call(ev.target.files || []); ev.target.value = ''; if (fs.length) buildPhotos(fs); };
    var rb = h.querySelector('#c3rebuild'); if (rb) rb.onclick = function () { buildVideo(S.videoUrl); };
  }
  async function finishBuild(promise) {
    var d = dc();
    try {
      var built = await promise;
      S.building = 'Salvo il clone…'; st(S.building);
      var meta = await window.CLONEMODEL.save(d.sb, d.me.id, built);
      S.building = '';
      S.model = await window.CLONEMODEL.load(d.sb, d.me.id) || null;
      if (!S.model) { st('Clone creato ma non riletto dall\'archivio: riapri la sezione.', 'err'); return; }
      S.tab = 'mine'; S.makeOpen = false; draw(); teaser();
      st(meta.n > 1 ? 'Il tuo clone è sul piedistallo: trascinalo per girarlo.' : 'Il tuo clone è sul piedistallo.', 'ok');
    } catch (e) {
      S.building = ''; draw();
      var msg = (e && e.message) || '';
      st(/row-level|policy|403|Unauthorized/i.test(msg) ? 'Salvataggio non permesso dall\'archivio: avvisa Davide (manca un permesso).' : (msg && msg.length < 160 ? msg : 'Non sono riuscito a creare il clone: riprova.'), 'err');
    }
  }
  function buildVideo(url) {
    if (!url || S.building) return;
    S.building = 'Preparo il clone dal video…'; S.tab = 'mine'; draw(); st(S.building);
    return finishBuild(window.CLONEMODEL.fromVideo(url, function (t) { S.building = t; st(t); }));
  }
  function buildPhotos(files) {
    if (S.building) return;
    files = files.filter(function (f) { return /^image\//.test(f.type || ''); }).slice(0, 12);
    if (!files.length) { st('Scegli delle immagini.', 'err'); return; }
    S.building = 'Ritaglio le foto…'; S.tab = 'mine'; draw(); st(S.building);
    return finishBuild(window.CLONEMODEL.fromImages(files, function (t) { S.building = t; st(t); }));
  }
  async function flipDir() {
    if (!S.model || !VIEWER) return;
    var d = dc(), nd = -(S.model.meta.dir || 1); VIEWER.setDir(nd); S.model.meta.dir = nd;
    try { await d.sb.storage.from('clone3d').upload(d.me.id + '/model.json', new Blob([JSON.stringify(S.model.meta)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' }); st('Verso salvato.', 'ok'); }
    catch (e) { st('Verso cambiato solo per ora: non salvato.', 'err'); }
  }
  async function setCoachPref(on) {
    var d = dc(); var prefs = Object.assign({}, (d.prof && d.prof.prefs) || {}, { clone_coach: !!on });
    var r = await d.sb.from('profiles').update({ prefs: prefs }).eq('id', d.me.id);
    if (r.error) { st('Scelta non salvata: riprova.', 'err'); return; }
    d.prof.prefs = prefs; S.tab = on ? 'coach' : 'mine'; draw(); if (on) loadCoach();
  }
  async function loadCoach() {
    var d = dc(), pid = proId(); if (!pid || S.coachModel) return;
    try { S.coachModel = await window.CLONEMODEL.load(d.sb, pid); } catch (e) { S.coachModel = null; }
    S.coachLoaded = true; if (S.tab === 'coach') showModel();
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
          stopPoll(); S.videoUrl = r.j.video_url; buildVideo(S.videoUrl); return;
        }
        if (r.j && r.j.status === 'failed') { stopPoll(); st(r.j.error || 'Generazione non riuscita: riprova.', 'err'); return; }
        st('Gemini sta creando il video del tuo clone… di solito 1-3 minuti. Puoi lasciare la pagina: la generazione continua.');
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
      if (done.j && done.j.ok && done.j.video_url) { S.videoUrl = done.j.video_url; S.jobId = done.j.job_id; try { localStorage.setItem('clone3dJob', S.jobId); } catch (e) {} stopPoll(); buildVideo(S.videoUrl); return; }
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
    var d = dc(); if (!d.me || !d.sb) return;
    try { S.model = await window.CLONEMODEL.load(d.sb, d.me.id); } catch (e) { S.model = null; }
    S.loaded = true; draw(); teaser();
    if (wantsCoach()) loadCoach();
    try {
      var r = await callAi({ action: 'clone3d_latest' });
      if (r.j && r.j.prompt && !S.prompt) S.prompt = r.j.prompt;
      if (r.j && r.j.status === 'ready' && r.j.video_url) {
        S.videoUrl = r.j.video_url;
        // video già pronto ma clone mai messo sul piedistallo: lo prepara adesso
        if (!S.model && r.j.video_url) { buildVideo(S.videoUrl); return; }
        draw(); return;
      }
      if (r.j && r.j.status === 'running' && r.j.job_id) { S.jobId = r.j.job_id; draw(); poll(S.jobId); return; }
      if (r.j && r.j.status === 'failed' && !S.model) { st('L\'ultima generazione del video non è riuscita: prova con le foto o con un video caricato.', 'err'); }
    } catch (e) { /* sezione resta utilizzabile */ }
  }

  function open() { location.hash = '#clone'; }

  var inited = '';
  function show() {
    if (location.hash.slice(1).split('&')[0] !== 'clone') { if (VIEWER) { try { VIEWER.destroy(); } catch (e) {} VIEWER = null; } return; }
    if (!section()) return;
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-clone'); });
    document.querySelectorAll('[data-k]').forEach(function (a) { a.classList.toggle('on', a.dataset.k === 'clone'); });
    var d = dc(); if (!d.me) { var h = section(); h.innerHTML = '<p class="note">Accedi per vedere il tuo clone.</p>'; return; }
    if (inited !== d.me.id) { inited = d.me.id; S.model = null; S.coachModel = null; S.coachLoaded = false; draw(); loadAnthro().then(function () { var a = document.getElementById('c3anthro'); if (a) a.innerHTML = anthroHtml(); }); resume(); }
    else draw();
  }
  function init() {
    section(); addNav(); teaser();
    var d = dc();
    if (d.me && d.sb && !S.loaded && location.hash.slice(1) !== 'clone') window.CLONEMODEL.load(d.sb, d.me.id).then(function (m) { S.model = m; teaser(); }).catch(function () {});
    show();
  }
  addEventListener('dc-auth', function () { S.loaded = false; inited = ''; setTimeout(init, 300); });
  addEventListener('hashchange', function () { var k = location.hash.slice(1); if (k === 'oggi' || k === 'dashboard' || k === '') setTimeout(teaser, 200); show(); });
  addEventListener('dc-route', function () { setTimeout(show); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 500); });

  window.CLONE3D = { open: open, init: init, _pure: { anthroFrom: anthroFrom, scrubTime: scrubTime, gateMsg: gateMsg, geminiPrompt: geminiPrompt, keyMask: keyMask } };
})();
