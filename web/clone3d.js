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

  function viewerHtml() {
    if (!S.videoUrl) return '';
    return '<div id="c3view" style="max-width:380px;margin:10px auto">' +
      '<div id="c3stage" style="position:relative;border-radius:18px;overflow:hidden;touch-action:none;cursor:grab;background:radial-gradient(ellipse 70% 60% at 50% 38%,#1d4f9a 0%,#0c1a33 55%,#05080f 100%)">' +
      '<canvas id="c3cv" style="display:block;width:100%;aspect-ratio:3/4"></canvas>' +
      '<video id="c3vid" crossorigin="anonymous" src="' + esc(S.videoUrl) + '" loop muted playsinline preload="auto" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;pointer-events:none"></video>' +
      '</div>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:8px">' +
      '<button type="button" class="chip" id="c3play">⏸ Pausa</button>' +
      '<input type="range" id="c3seek" min="0" max="1000" value="0" style="flex:1" aria-label="Ruota il clone">' +
      '<span class="note" id="c3ang">0°</span></div>' +
      '<label class="note" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="c3orig"> Mostra lo sfondo originale del video</label>' +
      '<p class="note" style="margin:6px 0">Trascina sul clone (o usa il cursore) per ruotarlo a 360° sul piedistallo.</p></div>';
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

  /* Piedistallo circolare luminoso (blu cristallo) disegnato sotto i piedi del clone. */
  function drawPedestal(g, cx, top, rx) {
    var ry = rx * 0.22, hgt = rx * 0.32;
    var glow = g.createRadialGradient(cx, top, rx * 0.2, cx, top, rx * 1.9);
    glow.addColorStop(0, 'rgba(95,180,255,.35)'); glow.addColorStop(1, 'rgba(95,180,255,0)');
    g.fillStyle = glow; g.beginPath(); g.ellipse(cx, top + hgt * 0.5, rx * 1.9, ry * 3, 0, 0, Math.PI * 2); g.fill();
    var side = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
    side.addColorStop(0, '#0b1626'); side.addColorStop(0.5, '#27466e'); side.addColorStop(1, '#0b1626');
    g.fillStyle = side; g.beginPath(); g.ellipse(cx, top + hgt, rx, ry, 0, 0, Math.PI); g.lineTo(cx - rx, top); g.ellipse(cx, top, rx, ry, 0, Math.PI, 0, true); g.closePath(); g.fill();
    var face = g.createRadialGradient(cx, top - ry * 0.3, rx * 0.1, cx, top, rx);
    face.addColorStop(0, '#e7f1fd'); face.addColorStop(0.7, '#9cc6f5'); face.addColorStop(1, '#5fb4ff');
    g.fillStyle = face; g.beginPath(); g.ellipse(cx, top, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1.5, rx * 0.02); g.beginPath(); g.ellipse(cx, top, rx * 0.98, ry * 0.98, 0, 0, Math.PI * 2); g.stroke();
  }

  function wireViewer() {
    var v = document.getElementById('c3vid'); if (!v) return;
    var cv = document.getElementById('c3cv'), stage = document.getElementById('c3stage'), orig = document.getElementById('c3orig');
    var play = document.getElementById('c3play'), seek = document.getElementById('c3seek'), ang = document.getElementById('c3ang');
    var setAng = function () { if (ang && v.duration) ang.textContent = Math.round(v.currentTime / v.duration * 360) + '°'; };
    var g = cv.getContext('2d'), full = document.createElement('canvas'), fg = full.getContext('2d'), sm = document.createElement('canvas'), sg = sm.getContext('2d', { willReadFrequently: true }), mk = document.createElement('canvas'), mg = mk.getContext('2d');
    var lock = null, tainted = false, raf = 0;
    var render = function () {
      raf = 0;
      var W = cv.clientWidth || 340, H = Math.round(W * 4 / 3), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      var CW = cv.width, CH = cv.height; g.clearRect(0, 0, CW, CH);
      var vw = v.videoWidth, vh = v.videoHeight; if (!vw || !vh) return;
      var cx = CW / 2, top = CH * 0.86, rx = CW * 0.3;
      if (orig && orig.checked || tainted) { var s0 = Math.min(CW / vw, CH / vh); g.drawImage(v, (CW - vw * s0) / 2, (CH - vh * s0) / 2, vw * s0, vh * s0); return; }
      full.width = vw; full.height = vh; fg.globalCompositeOperation = 'source-over'; fg.drawImage(v, 0, 0);
      var sw = 320, sh = Math.max(1, Math.round(vh * sw / vw)); sm.width = sw; sm.height = sh; sg.drawImage(v, 0, 0, sw, sh);
      var id; try { id = sg.getImageData(0, 0, sw, sh); } catch (e) { tainted = true; render(); return; }
      var km = keyMask(id.data, sw, sh);
      if (!km.box) { var s1 = Math.min(CW / vw, CH / vh); g.drawImage(v, (CW - vw * s1) / 2, (CH - vh * s1) / 2, vw * s1, vh * s1); return; }
      var md = mg.createImageData(sw, sh); for (var i = 0; i < sw * sh; i++) md.data[i * 4 + 3] = km.bg[i] ? 0 : 255;
      mk.width = sw; mk.height = sh; mg.putImageData(md, 0, 0);
      fg.globalCompositeOperation = 'destination-in'; fg.imageSmoothingEnabled = true; fg.filter = 'blur(' + Math.max(0.6, vw / sw * 0.5).toFixed(1) + 'px)'; fg.drawImage(mk, 0, 0, vw, vh); fg.filter = 'none'; fg.globalCompositeOperation = 'source-over';
      var b = km.box, f = vw / sw, bx0 = b.x0 * f, by0 = b.y0 * f, bw = (b.x1 - b.x0 + 1) * f, bh = (b.y1 - b.y0 + 1) * f;
      /* scala bloccata sull'altezza massima vista: il clone non "respira" mentre ruota */
      if (!lock || bh > lock.h) lock = { h: bh };
      var sc = (CH * 0.74) / lock.h, dw = bw * sc, dh = bh * sc;
      drawPedestal(g, cx, top, rx);
      var sh0 = g.createRadialGradient(cx, top, 2, cx, top, rx * 0.55); sh0.addColorStop(0, 'rgba(0,0,0,.35)'); sh0.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh0; g.beginPath(); g.ellipse(cx, top, rx * 0.55, rx * 0.12, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(full, bx0, by0, bw, bh, cx - dw / 2, top - dh + rx * 0.04, dw, dh);
    };
    var req = function () { if (!raf) raf = requestAnimationFrame(render); };
    var loop = function () { req(); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop); else v.addEventListener('timeupdate', req);
    ['loadeddata', 'seeked', 'play', 'pause'].forEach(function (ev) { v.addEventListener(ev, req); });
    if (orig) orig.onchange = req;
    addEventListener('resize', req);
    v.addEventListener('timeupdate', function () { if (seek && v.duration && document.activeElement !== seek) seek.value = Math.round(v.currentTime / v.duration * 1000); setAng(); });
    v.play().catch(function () {});
    if (play) play.onclick = function () { if (v.paused) { v.play(); play.textContent = '⏸ Pausa'; } else { v.pause(); play.textContent = '▶ Ruota'; } };
    if (seek) seek.oninput = function () { if (v.duration) { v.currentTime = seek.value / 1000 * v.duration; setAng(); req(); } };
    var drag = null, tgt = stage || v;
    tgt.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, t: v.currentTime, was: !v.paused }; v.pause(); try { tgt.setPointerCapture(e.pointerId); } catch (_) {} });
    tgt.addEventListener('pointermove', function (e) { if (!drag || !v.duration) return; v.currentTime = scrubTime(drag.t, e.clientX - drag.x, tgt.clientWidth || 300, v.duration); setAng(); if (seek) seek.value = Math.round(v.currentTime / v.duration * 1000); });
    tgt.addEventListener('pointerup', function () { if (drag && drag.was) v.play(); drag = null; });
    tgt.addEventListener('pointercancel', function () { drag = null; });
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

  window.CLONE3D = { open: open, init: init, _pure: { anthroFrom: anthroFrom, scrubTime: scrubTime, gateMsg: gateMsg, geminiPrompt: geminiPrompt, keyMask: keyMask } };
})();
