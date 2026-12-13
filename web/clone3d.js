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
    pick('altezza', 'Altezza', 100, 250, 'cm', [[info.altezza, 'profilo'], [health.height, 'misure'], [info.cp_altezza, 'scheda']]);
    pick('peso', 'Peso', 30, 300, 'kg', [[health.weight, 'ultima misura'], [info.peso, 'profilo'], [info.cp_peso, 'scheda']]);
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
    if (code === 'no_key') return 'Per il clone con l’AI collega la tua AI: in «La tua AI» accedi con il tuo account OpenRouter (un tocco, nessuna chiave da incollare). Il video si paga con i crediti del tuo account, circa 0,20 $ a clone.';
    return '';
  }

  /* ---------- stato ---------- */
  var S = { photoB64: '', mime: 'image/jpeg', prompt: '', jobId: '', polling: null, anthro: null, videoUrl: '' };
  try { S.jobId = localStorage.getItem('clone3dJob') || ''; } catch (e) {}

  function isPro() { var d = dc(); return !!(d.prof && d.prof.role === 'pro'); }
  function st(t, cls) { var x = document.getElementById('c3st'); if (x) { x.textContent = t; x.className = 'c3st ' + (cls || ''); } }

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

  /* ---------- riquadro del clone nel Profilo ---------- */
  var VIEWER = null;
  function proId() { var p = dc().prof || {}; return p.pro_id || p.coach_id || ''; }
  var CSS = '#c3prof{margin:6px 0 18px}' +
    '.c3card{position:relative;display:grid;grid-template-columns:minmax(150px,44%) 1fr;gap:0;border-radius:22px;overflow:hidden;color:#eaf2ff;background:radial-gradient(120% 90% at 20% 30%,#1d4f9a 0%,#0c1a33 52%,#05080f 100%);box-shadow:0 18px 40px rgba(5,8,15,.35)}' +
    '.c3card::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(1px 1px at 12% 18%,#fff9,transparent),radial-gradient(1px 1px at 82% 12%,#fff7,transparent),radial-gradient(1.2px 1.2px at 64% 78%,#fff6,transparent),radial-gradient(1px 1px at 30% 88%,#fff5,transparent)}' +
    '.c3stage{position:relative;min-height:380px;height:100%}' +
    '.c3stage .c3empty{position:absolute;inset:0;display:grid;place-content:center;gap:10px;text-align:center;padding:14px;font-size:13px;color:#cfe2fb}' +
    '.c3seg{position:absolute;bottom:10px;left:10px;z-index:2;display:flex;background:rgba(5,8,15,.55);border:1px solid rgba(154,214,255,.35);border-radius:99px;padding:2px;backdrop-filter:blur(6px)}' +
    '.c3seg button{border:0;background:none;color:#cfe2fb;font-size:12px;font-weight:700;padding:5px 11px;border-radius:99px;cursor:pointer}.c3seg button.on{background:#1572e8;color:#fff}' +
    '.c3info{position:relative;z-index:1;padding:18px 18px 16px 6px;display:flex;flex-direction:column;gap:10px;min-width:0}' +
    '.c3tag{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#9ad6ff;font-weight:700}' +
    '.c3name{font-size:22px;font-weight:800;line-height:1.15;margin:0;color:#fff;overflow-wrap:anywhere}' +
    '.c3grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '.c3m{border:1px solid rgba(154,214,255,.22);background:rgba(231,241,253,.06);border-radius:12px;padding:8px 10px;min-width:0}' +
    '.c3m small{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#9fb9da}.c3m b{font-size:17px;color:#fff;font-variant-numeric:tabular-nums}.c3m i{font-style:normal;font-size:12px;color:#cfe2fb;margin-left:2px}' +
    '.c3foot{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:auto}' +
    '.c3btn{border:1px solid rgba(154,214,255,.45);background:rgba(21,114,232,.25);color:#fff;border-radius:99px;padding:7px 13px;font-size:13px;font-weight:700;cursor:pointer}.c3btn:hover{background:rgba(21,114,232,.45)}' +
    '.c3st{font-size:12.5px;color:#cfe2fb;min-height:0}.c3st.err{color:#ffb4b4}.c3st.ok{color:#a8f0c6}' +
    '.c3panel{margin-top:10px;border:1px solid var(--line,#dfe6f0);border-radius:16px;padding:12px 14px;display:grid;gap:10px}' +
    '.c3panel h4{margin:0;font-size:14px}.c3row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '#c3prof{container-type:inline-size}' +
    '@media(max-width:560px){.c3card{grid-template-columns:44% 1fr}.c3stage{min-height:330px}.c3info{padding:14px 12px 12px 0;gap:8px}.c3tag{font-size:9.5px;letter-spacing:.1em}.c3name{font-size:17px}.c3grid{grid-template-columns:1fr 1fr;gap:5px}.c3m{padding:5px 7px;border-radius:10px}.c3m small{font-size:8.5px;letter-spacing:.04em}.c3m b{font-size:14px}.c3m i{font-size:10px}.c3btn{padding:6px 11px;font-size:12px}.c3st{font-size:11.5px}}' +
    '@container (max-width:600px){.c3card{grid-template-columns:1fr}.c3seg{top:12px;bottom:auto;left:12px}.c3stage{min-height:440px;height:440px}.c3info{padding:2px 16px 16px}.c3name{font-size:20px}.c3grid{grid-template-columns:1fr 1fr 1fr;gap:6px}}' +
    '.c3credit{display:inline-block;margin-top:6px;color:#9ad6ff;font-weight:700;font-size:13px}';
  function host() {
    var v = document.getElementById('v-profilo'); if (!v) return null;
    if (!document.getElementById('c3css')) { var stl = document.createElement('style'); stl.id = 'c3css'; stl.textContent = CSS; document.head.appendChild(stl); }
    var h = document.getElementById('c3prof');
    if (!h) { h = document.createElement('div'); h.id = 'c3prof'; }
    if (h.parentNode !== v) { var box = document.getElementById('pfBox'); if (box && box.parentNode === v) v.insertBefore(h, box); else v.appendChild(h); }
    return h;
  }
  function age(info) {
    if (info.nascita) { var t = new Date(info.nascita); if (isFinite(t)) return Math.floor((Date.now() - t) / (365.25 * 864e5)); }
    var n = Number(info.cp_eta); return n > 5 && n < 110 ? Math.round(n) : null;
  }
  function metrics() {
    var d = dc(), info = (d.prof && d.prof.info) || {}, a = (S.anthro && S.anthro.anthro) || {}, out = [];
    var add = function (l, v, u) { if (v != null && v !== '' && isFinite(v)) out.push('<div class="c3m"><small>' + l + '</small><b>' + esc(String(v).replace('.', ',')) + '</b>' + (u ? '<i>' + u + '</i>' : '') + '</div>'); };
    add('Altezza', a.altezza, 'cm'); add('Peso', a.peso, 'kg'); add('Massa grassa', a.grasso, '%'); add('Massa magra', a.massa_magra, 'kg');
    add('BMI', a.bmi, ''); add('Età', age(info), 'anni');
    var bmr = Number(info.cp_bmr), tdee = Number(info.cp_tdee);
    if (bmr > 500) add('Metabolismo', Math.round(bmr), 'kcal'); if (tdee > 800) add('Fabbisogno', Math.round(tdee), 'kcal');
    return out.slice(0, 6).join('');
  }
  function draw() {
    var h = host(); if (!h) return;
    var d = dc(); if (!d.me) { h.innerHTML = ''; return; }
    var coachOk = !isPro() && !!proId(), coach = S.tab === 'coach' && coachOk, p = d.prof || {};
    var m = metrics();
    h.innerHTML = '<div class="c3card">' +
      '<div class="c3stage" id="c3viewbox"></div>' +
      (coachOk ? '<div class="c3seg"><button type="button" data-c3tab="mine"' + (coach ? '' : ' class="on"') + '>Tu</button><button type="button" data-c3tab="coach"' + (coach ? ' class="on"' : '') + '>Coach</button></div>' : '') +
      '<div class="c3info">' +
      '<div class="c3tag">' + (coach ? 'Il clone del tuo coach' : 'Stiamo lavorando qui') + '</div>' +
      '<h3 class="c3name">' + esc(coach ? (S.coachName || 'Il tuo coach') : (p.name || 'Il tuo profilo')) + '</h3>' +
      (coach ? '<p style="margin:0;font-size:13px;color:#cfe2fb">Trascinalo per girarlo.</p>' : (m ? '<div class="c3grid">' + m + '</div>' : '<p style="margin:0;font-size:13px;color:#cfe2fb">Aggiungi altezza e peso nel profilo: compaiono qui accanto al clone.</p>')) +
      '<div class="c3foot">' + (coach ? '' : '<button type="button" class="c3btn" id="c3open">' + (S.model ? 'Aggiorna il clone' : 'Crea il tuo clone') + '</button>') + '<span class="c3st" id="c3st"></span></div>' +
      (S.credits && !coach ? '<a class="c3credit" href="https://openrouter.ai/settings/credits" target="_blank" rel="noopener">Aggiungi crediti su OpenRouter →</a>' : '') +
      '</div></div>' + (S.panel && !coach ? panelHtml() : '');
    h.querySelectorAll('[data-c3tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.c3tab; draw(); if (S.tab === 'coach') loadCoach(); }; });
    var op = h.querySelector('#c3open'); if (op) op.onclick = function () { S.panel = !S.panel; draw(); if (S.panel && window.CLONEMODEL.warm) window.CLONEMODEL.warm(); };
    wireCreate(h);
    showModel();
    if (S.status) st(S.status[0], S.status[1]);
  }
  function showModel() {
    var box = document.getElementById('c3viewbox'); if (!box) return;
    if (VIEWER) { try { VIEWER.destroy(); } catch (e) {} VIEWER = null; }
    var coach = S.tab === 'coach', m = coach ? S.coachModel : S.model;
    if (!m) {
      box.innerHTML = '<div class="c3empty"><svg viewBox="0 0 60 120" width="54" height="108" aria-hidden="true"><circle cx="30" cy="14" r="10" fill="rgba(154,214,255,.35)"/><path d="M14 30h32l-4 44h-6l-2 40h-6l-2-40h-6z" fill="rgba(154,214,255,.25)"/><ellipse cx="30" cy="114" rx="26" ry="5" fill="none" stroke="#5fb4ff" stroke-width="2"/></svg>' +
        '<span>' + esc(coach ? (S.coachLoaded ? 'Il tuo coach non ha ancora creato il suo clone.' : 'Carico il clone del coach…') : (S.building || 'Il tuo clone apparirà qui, sul piedistallo.')) + '</span></div>';
      return;
    }
    VIEWER = window.CLONEMODEL.view(box, m, { onError: function () { st('Clone non caricato: riapri il profilo.', 'err'); } });
  }
  function panelHtml() {
    return '<div class="c3panel">' +
      '<h4>Clone realistico gratuito</h4>' +
      '<p class="note" style="margin:0">Va bene anche una foto a mezzo busto: l\'AI crea il corpo intero dalla testa ai piedi, davanti e di spalle, e lo mette sul piedistallo. Gratis.</p>' +
      '<div class="c3row"><label class="btn ghost" style="cursor:pointer;margin:0">' + (S.photoB64 ? '✓ Foto scelta' : '📷 Scegli la foto') + '<input type="file" id="c3ph" accept="image/*" hidden></label>' +
      '<button type="button" class="btn" id="c3nb"' + (S.building ? ' disabled' : '') + '>Crea il clone realistico</button></div>' +
      '<label style="display:block;margin:0">Come vuoi apparire (facoltativo)<textarea id="c3prompt" rows="2" placeholder="Es. tuta da allenamento nera aderente, scarpe bianche" style="width:100%">' + esc(S.prompt) + '</textarea></label>' +
      '<details style="margin-top:6px"><summary class="note" style="cursor:pointer">Qualità massima con Nano Banana 3 (a pagamento sul tuo OpenRouter)</summary>' +
      '<p class="note" style="margin:6px 0">Circa 0,10 $ a clone, servono crediti caricati sul tuo account OpenRouter. Usa la stessa foto scelta sopra.</p>' +
      '<button type="button" class="btn ghost" id="c3nbpay"' + (S.building ? ' disabled' : '') + '>Crea con Nano Banana 3</button></details>' +
      '<details style="margin-top:6px"><summary class="note" style="cursor:pointer">Altre opzioni (foto a figura intera o video)</summary>' +
      '<h4>Dalla tua foto così com\'è</h4>' +
      '<p class="note" style="margin:0">Foto a figura intera, in piedi, braccia leggermente staccate dal corpo, piedi visibili. Con una seconda foto di spalle il clone è completo anche dietro.</p>' +
      '<div class="c3row"><label class="btn" style="cursor:pointer;margin:0">📷 Foto di fronte<input type="file" id="c3front" accept="image/*" hidden></label>' +
      '<label class="btn ghost" style="cursor:pointer;margin:0">' + (S.backFile ? '✓ Foto di spalle' : '+ Foto di spalle (facoltativa)') + '<input type="file" id="c3back" accept="image/*" hidden></label></div>' +
      '<h4>Dal video di rotazione</h4>' +
      '<div class="c3row"><label class="btn ghost" style="cursor:pointer;margin:0">Carica il video<input type="file" id="c3vfile" accept="video/mp4,video/webm,video/quicktime" hidden></label>' +
      (S.videoUrl ? '<button type="button" class="chip" id="c3rebuild">Usa il tuo ultimo video</button>' : '') + '</div>' +
      '<p class="note" id="c3fst" style="margin:0"></p></details>' +
      '<details><summary class="note" style="cursor:pointer">Non hai il video? Crealo con Gemini</summary>' +
      '<div class="c3row" style="margin-top:8px"><button type="button" class="btn" id="c3copy">Copia il prompt</button><a class="btn ghost" href="https://gemini.google.com/app" target="_blank" rel="noopener">Apri Gemini</a>' +
      '<button type="button" class="btn ghost" id="c3go">Video con la tua AI (~0,20 $)</button></div>' +
      '<div id="c3anthro">' + anthroHtml() + '</div></details></div>';
  }
  function wireCreate(h) {
    var ph = h.querySelector('#c3ph'); if (ph) ph.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) pickPhoto(f); };
    var pr = h.querySelector('#c3prompt'); if (pr) pr.oninput = function () { S.prompt = pr.value; };
    var go = h.querySelector('#c3go'); if (go) go.onclick = function () { start(); };
    var nb = h.querySelector('#c3nb'); if (nb) nb.onclick = function () { freeClone(); };
    var nbp = h.querySelector('#c3nbpay'); if (nbp) nbp.onclick = function () { realistic(); };
    var cp = h.querySelector('#c3copy'); if (cp) cp.onclick = function () { copyPrompt(); };
    var vf = h.querySelector('#c3vfile'); if (vf) vf.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) uploadVideo(f); };
    var bk = h.querySelector('#c3back'); if (bk) bk.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) { S.backFile = f; if (S.frontFile) buildPhotos([S.frontFile, f]); else draw(); } };
    var fr = h.querySelector('#c3front'); if (fr) fr.onchange = function (ev) { var f = ev.target.files[0]; ev.target.value = ''; if (f) { S.frontFile = f; buildPhotos(S.backFile ? [f, S.backFile] : [f]); } };
    var rb = h.querySelector('#c3rebuild'); if (rb) rb.onclick = function () { buildVideo(S.videoUrl); };
  }
  async function finishBuild(promise) {
    var d = dc();
    try {
      var built = await promise;
      S.building = 'Salvo il clone…'; st(S.building);
      await window.CLONEMODEL.save(d.sb, d.me.id, built);
      S.building = '';
      S.model = await window.CLONEMODEL.load(d.sb, d.me.id) || null;
      if (!S.model) { S.status = ['Clone creato ma non riletto: riapri il profilo.', 'err']; draw(); return; }
      S.tab = 'mine'; S.panel = false;
      S.status = [built.meta.back ? 'Clone pronto: trascinalo per girarlo.' : 'Clone pronto. Aggiungi la foto di spalle per completarlo dietro.', 'ok'];
      draw();
    } catch (e) {
      S.building = '';
      var msg = (e && e.message) || '';
      S.status = [/row-level|policy|403|Unauthorized/i.test(msg) ? 'Salvataggio non permesso dall\'archivio: avvisa Davide.' : (msg && msg.length < 160 ? msg : 'Non sono riuscito a creare il clone: riprova.'), 'err'];
      draw();
    }
  }
  function buildVideo(url) {
    if (!url || S.building) return;
    S.building = 'Preparo il clone dal video…'; S.tab = 'mine'; S.status = null; draw(); st(S.building);
    return finishBuild(window.CLONEMODEL.fromVideo(url, function (t) { S.building = t; st(t); }));
  }
  function buildPhotos(files) {
    if (S.building) return;
    S.building = 'Preparo il clone dalla foto…'; S.tab = 'mine'; S.status = null; draw(); st(S.building);
    return finishBuild(window.CLONEMODEL.fromImages(files, function (t) { S.building = t; st(t); }));
  }
  async function loadCoach() {
    var d = dc(), pid = proId(); if (!pid || S.coachModel) return;
    try { S.coachModel = await window.CLONEMODEL.load(d.sb, pid); } catch (e) { S.coachModel = null; }
    try { var r = await d.sb.from('profiles').select('name').eq('id', pid).maybeSingle(); if (r && r.data && r.data.name) S.coachName = r.data.name; } catch (e) {}
    S.coachLoaded = true; if (S.tab === 'coach') draw();
  }

  function pickPhoto(f) {
    var img = new Image();
    img.onload = function () {
      var max = 1024, w = img.width, h = img.height, sc = Math.min(1, max / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      var url = c.toDataURL('image/jpeg', 0.85);
      S.photoB64 = url.split(',')[1] || ''; S.mime = 'image/jpeg';
      S.photoSmall = smallJpeg(img, 504);
      URL.revokeObjectURL(img.src); draw(); st('Foto pronta. Meglio se a figura intera, in piedi e ben illuminata.');
    };
    img.onerror = function () { st('Foto non leggibile: provane un’altra.', 'err'); };
    img.src = URL.createObjectURL(f);
  }

  function smallJpeg(src, max) { // il generatore gratuito accetta riferimenti sotto i 512 px
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, sc = Math.min(1, max / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1] || '';
  }
  async function token() {
    var d = dc(), sess = await d.sb.auth.getSession(), sn = sess && sess.data && sess.data.session;
    if (sn && sn.expires_at && sn.expires_at * 1000 - Date.now() < 60000) { try { var rr = await d.sb.auth.refreshSession(); if (rr && rr.data && rr.data.session) sn = rr.data.session; } catch (e) {} }
    return sn && sn.access_token;
  }
  async function freeImg(body) {
    var r = await fetch('/api/avatar3d?clone=1', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await token()) }, body: JSON.stringify(body) });
    var j = {}; try { j = await r.json(); } catch (e) {}
    return j;
  }
  function loadImg(src) { return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = ko; i.src = src; }); }
  // Clone realistico gratuito: FLUX.2 klein (Cloudflare, quota gratuita dell'app) crea davanti e spalle su fondo grigio,
  // poi lo scontorno nel browser lo stacca dallo sfondo e lo mette sul piedistallo.
  async function freeClone() {
    var d = dc();
    if (!d.me) { st('Accedi per creare il tuo clone.', 'err'); return; }
    if (S.building) return;
    if (!S.photoSmall) { st('Scegli prima la foto: va bene anche a mezzo busto, purché il viso si veda bene.', 'err'); return; }
    if (window.PRIVACY && !(await window.PRIVACY.ensure('avatar'))) { st('Foto non inviata: serve il consenso per il servizio esterno.', 'err'); return; }
    var pr = document.getElementById('c3prompt'); if (pr) S.prompt = pr.value;
    var an = S.anthro ? S.anthro.anthro : {};
    S.credits = false; S.building = 'Creo il tuo clone a figura intera (davanti)…'; S.tab = 'mine'; S.status = null; draw(); st(S.building);
    var fail = function (j) { S.building = ''; S.status = [(j && j.error) || 'Clone non creato: riprova tra poco.', 'err']; draw(); };
    try {
      var f = await freeImg({ image: S.photoSmall, view: 'front', outfit: S.prompt, anthro: an });
      if (!f.ok || !f.image) return fail(f);
      S.building = 'Ora di spalle…'; draw(); st(S.building);
      var fi = await loadImg('data:' + f.mime + ';base64,' + f.image);
      var b = await freeImg({ image: S.photoSmall, ref: smallJpeg(fi, 504), view: 'back', outfit: S.prompt, anthro: an });
      var files = [b64Blob(f.image, f.mime)];
      if (b.ok && b.image) files.push(b64Blob(b.image, b.mime));
      S.building = 'Metto il clone sul piedistallo…'; draw(); st(S.building);
      return finishBuild(window.CLONEMODEL.fromImages(files, function (t) { S.building = t; st(t); }));
    } catch (e) { fail({ error: 'Connessione assente o instabile: riprova.' }); }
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

  function b64Blob(b64, mime) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime || 'image/png' }); }
  // Clone realistico: Nano Banana 3 sul conto OpenRouter dell'utente crea davanti e spalle, poi il piedistallo.
  async function realistic() {
    var d = dc();
    if (!d.me) { st('Accedi per creare il tuo clone.', 'err'); return; }
    if (S.building) return;
    if (!S.photoB64) { st('Scegli prima la foto: a figura intera, in piedi, ben illuminata.', 'err'); return; }
    if (window.PRIVACY && !(await window.PRIVACY.ensure('avatar'))) { st('Foto non inviata: serve il consenso per il servizio esterno.', 'err'); return; }
    var pr = document.getElementById('c3prompt'); if (pr) S.prompt = pr.value;
    S.building = 'Nano Banana 3 sta creando il tuo clone (circa un minuto)…'; S.tab = 'mine'; S.status = null; draw(); st(S.building);
    var r;
    try { r = await callAi({ action: 'clone3d_image', image: S.photoB64, mime: S.mime, prompt: S.prompt, anthro: S.anthro ? S.anthro.anthro : {} }); }
    catch (e) { S.building = ''; S.status = ['Connessione assente o instabile: riprova.', 'err']; draw(); return; }
    var j = (r && r.j) || {};
    if (!j.ok || !j.front || !j.front.b64) {
      S.building = ''; S.credits = j.code === 'quota';
      S.status = [S.credits ? 'Il tuo account OpenRouter non ha crediti: aggiungine almeno 5 $ (un clone costa circa 0,10 $), poi premi di nuovo «Crea il clone realistico».' : (gateMsg(j.code) || j.error || 'Clone non creato: riprova tra poco.'), 'err']; draw();
      if (j.code === 'no_key' || j.code === 'key_rejected') aiBtn();
      return;
    }
    S.credits = false;
    var files = [b64Blob(j.front.b64, j.front.mime)];
    if (j.back && j.back.b64) files.push(b64Blob(j.back.b64, j.back.mime));
    S.building = 'Metto il clone sul piedistallo…'; draw(); st(S.building);
    return finishBuild(window.CLONEMODEL.fromImages(files, function (t) { S.building = t; st(t); }));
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
    S.loaded = true; draw();
    try {
      var r = await callAi({ action: 'clone3d_latest' });
      if (r.j && r.j.prompt && !S.prompt) S.prompt = r.j.prompt;
      if (r.j && r.j.status === 'ready' && r.j.video_url) { S.videoUrl = r.j.video_url; if (S.panel) draw(); return; } // mai più clone automatico dal video: lo sceglie l'utente
      if (r.j && r.j.status === 'running' && r.j.job_id) { S.jobId = r.j.job_id; poll(S.jobId); }
    } catch (e) { /* il riquadro resta utilizzabile */ }
  }

  function open() { location.hash = '#profilo'; S.panel = true; setTimeout(show, 300); }

  var inited = '';
  function show() {
    var k = location.hash.slice(1).split('&')[0];
    if (k === 'clone') { location.hash = '#profilo'; return; }
    if (k !== 'profilo') { if (VIEWER) { try { VIEWER.destroy(); } catch (e) {} VIEWER = null; } return; }
    var d = dc(); if (!d.me) return;
    if (inited !== d.me.id) { inited = d.me.id; S.model = null; S.coachModel = null; S.coachLoaded = false; S.tab = 'mine'; draw(); loadAnthro().then(function () { draw(); }); resume(); }
    else draw();
  }
  addEventListener('dc-auth', function () { S.loaded = false; inited = ''; setTimeout(show, 300); });
  addEventListener('hashchange', function () { setTimeout(show, 60); });
  addEventListener('dc-route', function () { setTimeout(show, 60); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(show, 500); });

  window.CLONE3D = { open: open, init: show, _pure: { anthroFrom: anthroFrom, scrubTime: scrubTime, gateMsg: gateMsg, geminiPrompt: geminiPrompt, keyMask: keyMask } };
})();
