/* Clone 3D nel Profilo: dalla foto (o da un video di rotazione) si ritaglia la persona con il
   riconoscimento persona di MediaPipe, che gira nel browser (file in /vendor/mediapipe, modello da Google).
   Dalla sagoma si costruisce un volume vero: superficie davanti con la foto, superficie dietro con la
   foto di spalle se c'è (altrimenti la stessa, scurita). Il visore Three.js lo mette su un piedistallo
   che gira con inerzia. Nessun servizio a pagamento. Archivio: bucket clone3d, <uid>/model.json + immagine. */
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  var MP_VER = '1.4.0';
  var POSE_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task';
  var MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';

  /* ---------- logica pura (testata) ---------- */
  // Distanza dal bordo della sagoma (chamfer 3-4) su una griglia booleana.
  function distField(inside, W, H) {
    var d = new Float32Array(W * H), BIG = 1e9, i, x, y;
    for (i = 0; i < W * H; i++) d[i] = inside[i] ? BIG : 0;
    var at = function (xx, yy) { return xx < 0 || yy < 0 || xx >= W || yy >= H ? 0 : d[yy * W + xx]; };
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = y * W + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4); }
    for (y = H - 1; y >= 0; y--) for (x = W - 1; x >= 0; x--) { i = y * W + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4); }
    for (i = 0; i < W * H; i++) d[i] /= 3;
    return d;
  }
  // Componente connessa più grande vicino al centro (toglie altre persone e briciole).
  function mainBlob(on, W, H) {
    var lab = new Int32Array(W * H), best = 0, bestScore = -1, n = 0, q = new Int32Array(W * H);
    for (var s = 0; s < W * H; s++) {
      if (!on[s] || lab[s]) continue;
      n++; var qh = 0, qt = 0, cnt = 0, cx = 0; q[qt++] = s; lab[s] = n;
      while (qh < qt) { var i = q[qh++], x = i % W; cnt++; cx += x;
        var nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < W * H - W ? i + W : -1];
        for (var k = 0; k < 4; k++) { var j = nb[k]; if (j >= 0 && on[j] && !lab[j]) { lab[j] = n; q[qt++] = j; } } }
      var off = Math.abs(cx / cnt - W / 2) / (W / 2), score = cnt * (1.2 - off * 0.7);
      if (score > bestScore) { bestScore = score; best = n; }
    }
    var out = new Uint8Array(W * H); for (var t = 0; t < W * H; t++) out[t] = lab[t] === best ? 1 : 0;
    return out;
  }
  // Profilo di spessore: tondo come un corpo, più sottile su braccia e gambe.
  function depthOf(d, dmax, maxZ) { if (d <= 0 || dmax <= 0) return 0; var r = Math.min(1, d / dmax); return maxZ * Math.sqrt(r * (2 - r)) * (0.45 + 0.55 * r); }

  /* ---------- riconoscimento persona ---------- */
  var segP = null;
  // Due modelli: sagoma fine della persona (selfie multiclasse) e sagoma per singola persona (posa),
  // che serve a separare chi è in primo piano da altre persone dietro.
  function segmenter() {
    if (segP) return segP;
    segP = (async function () {
      var mod = await import('/vendor/mediapipe/vision_bundle.mjs?v=' + MP_VER);
      var files = await mod.FilesetResolver.forVisionTasks('/vendor/mediapipe');
      var mk = function (del) { return mod.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL_URL, delegate: del }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true }); };
      var mkPose = function (del) { return mod.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: POSE_URL, delegate: del }, runningMode: 'IMAGE', numPoses: 4, outputSegmentationMasks: true }); };
      var seg, pose = null;
      seg = await mk('CPU'); // CPU sempre: su alcuni telefoni Android la GPU restituisce maschere sbagliate
      try { pose = await mkPose('CPU'); } catch (e2) { pose = null; }
      return { seg: seg, pose: pose };
    })();
    segP.catch(function () { segP = null; });
    return segP;
  }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // Alfa 0..1 della persona su una griglia mw x mh (riconoscimento persona; riserva: sfondo uniforme).
  async function personAlpha(src, W, H) {
    var mw = 256, mh = Math.max(1, Math.round(H * mw / W));
    var small = cv(mw, mh), sg = small.getContext('2d', { willReadFrequently: true }); sg.drawImage(src, 0, 0, mw, mh);
    var alpha = new Float32Array(mw * mh), used = 'mp';
    // immagine già scontornata (PNG trasparente, es. Nano Banana 3): usa la sua trasparenza
    var sd = sg.getImageData(0, 0, mw, mh).data, clear = 0;
    for (var a0 = 3; a0 < sd.length; a0 += 4) if (sd[a0] < 20) clear++;
    if (clear > mw * mh * 0.15) {
      for (var ai = 0; ai < mw * mh; ai++) alpha[ai] = sd[ai * 4 + 3] / 255;
      used = 'png';
    } else try {
      var mm = await segmenter();
      var res = mm.seg.segment(small), bg = res.confidenceMasks[0];
      var arr = bg.getAsFloat32Array(); for (var i = 0; i < arr.length; i++) alpha[i] = 1 - arr[i];
      if (res.close) res.close();
      if (mm.pose) {
        var pr = mm.pose.detect(small), ms = pr.segmentationMasks || [], bestA = 0, bestM = null;
        for (var pi = 0; pi < ms.length; pi++) {
          var pm = ms[pi].getAsFloat32Array(), area = 0, cxs = 0;
          for (var q = 0; q < pm.length; q++) if (pm[q] > 0.5) { area++; cxs += q % mw; }
          var sc = area ? area * (1.2 - Math.abs(cxs / area - mw / 2) / (mw / 2) * 0.7) : 0;
          if (sc > bestA) { bestA = sc; bestM = Float32Array.from(pm); }
        }
        if (pr.close) pr.close();
        if (bestM) for (var fi = 0; fi < alpha.length; fi++) if (bestM[fi] > alpha[fi]) alpha[fi] = bestM[fi]; // la posa recupera piedi e mani che la sagoma fine perde
        if (bestM && ms.length > 1) { // più persone: tiene solo la zona della persona principale (allargata di poco)
          var zone = new Uint8Array(mw * mh);
          for (var zy = 0; zy < mh; zy++) for (var zx = 0; zx < mw; zx++) if (bestM[zy * mw + zx] > 0.35) for (var ey = -3; ey <= 3; ey++) for (var ex = -3; ex <= 3; ex++) { var X = zx + ex, Y = zy + ey; if (X >= 0 && Y >= 0 && X < mw && Y < mh) zone[Y * mw + X] = 1; }
          for (var zi = 0; zi < alpha.length; zi++) if (!zone[zi]) alpha[zi] = 0;
          used = 'mp+pose';
        }
      }
    } catch (e) {
      // niente più ripiego sul colore di sfondo: su foto vere produceva ritagli sporchi
      console.error('clone segmenter', e);
      throw new Error('Il riconoscimento della persona non è partito su questo dispositivo (' + String((e && e.message) || e).slice(0, 60) + '). Usa «Crea il clone realistico».');
    }
    var on = new Uint8Array(mw * mh); for (var k = 0; k < on.length; k++) on[k] = alpha[k] > 0.5 ? 1 : 0;
    var keep = mainBlob(on, mw, mh);
    // tiene i bordi morbidi solo vicino alla persona scelta
    var near = new Uint8Array(mw * mh);
    for (var y = 0; y < mh; y++) for (var x = 0; x < mw; x++) if (keep[y * mw + x]) for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) { var xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < mw && yy < mh) near[yy * mw + xx] = 1; }
    for (var t = 0; t < alpha.length; t++) if (!near[t] || (!keep[t] && alpha[t] > 0.5)) alpha[t] = 0;
    return { alpha: alpha, mw: mw, mh: mh, used: used };
  }
  // Ritaglio: tela trasparente con la sola persona, tagliata al suo riquadro.
  async function cutout(src, W0, H0) {
    var sc = Math.min(1, 1100 / H0), W = Math.round(W0 * sc), H = Math.round(H0 * sc);
    var pa = await personAlpha(src, W0, H0), mw = pa.mw, mh = pa.mh;
    var x0 = mw, y0 = mh, x1 = -1, y1 = -1;
    for (var y = 0; y < mh; y++) for (var x = 0; x < mw; x++) if (pa.alpha[y * mw + x] > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) throw new Error('Non trovo una persona nella foto: usa una foto a figura intera, in piedi.');
    // controllo qualità: una persona in piedi riempie meno di 2/3 del suo riquadro e non tocca tutti i bordi della foto
    var fill = 0; for (var qy = y0; qy <= y1; qy++) for (var qx = x0; qx <= x1; qx++) if (pa.alpha[qy * mw + qx] > 0.5) fill++;
    fill /= Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1));
    var allEdges = x0 <= 1 && x1 >= mw - 2 && y0 <= 1 && y1 >= mh - 2;
    if (pa.used !== 'png' && y1 >= mh - 2) throw new Error('La foto non mostra i piedi: serve una foto a figura intera. Con «Crea il clone realistico» l’AI completa il corpo anche da una foto a mezzo busto.');
    if (fill > 0.7 || allEdges || (x1 - x0 + 1) > (y1 - y0 + 1) * 1.1) throw new Error('Non riesco a staccare la persona dallo sfondo: usa una foto a figura intera, in piedi, su uno sfondo semplice.');
    var mk = cv(mw, mh), mg = mk.getContext('2d'), md = mg.createImageData(mw, mh);
    for (var i = 0; i < mw * mh; i++) md.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, (pa.alpha[i] - 0.25) / 0.5)) * 255);
    mg.putImageData(md, 0, 0);
    var full = cv(W, H), fg = full.getContext('2d'); fg.drawImage(src, 0, 0, W, H);
    fg.globalCompositeOperation = 'destination-in'; fg.imageSmoothingEnabled = true; fg.drawImage(mk, 0, 0, W, H); fg.globalCompositeOperation = 'source-over';
    var f = W / mw, pad = 2 * f, bx = Math.max(0, x0 * f - pad), by = Math.max(0, y0 * f - pad), bw = Math.min(W, (x1 + 1) * f + pad) - bx, bh = Math.min(H, (y1 + 1) * f + pad) - by;
    var out = cv(Math.round(bw), Math.round(bh)); out.getContext('2d').drawImage(full, bx, by, bw, bh, 0, 0, out.width, out.height);
    return { canvas: out, used: pa.used, ratio: bh / Math.max(1, bw) };
  }
  // Davanti e (se c'è) dietro nella stessa immagine: due riquadri uguali, persona in piedi sul fondo.
  function pack(front, back, extra) {
    var th = 1024, tw = Math.round(Math.min(th * 0.95, Math.max(th * 0.3, th / front.ratio)));
    var cols = back ? 2 : 1, at = cv(tw * cols, th), g = at.getContext('2d'); g.imageSmoothingQuality = 'high';
    var sf = Math.min((tw - 4) / front.canvas.width, (th - 4) / front.canvas.height), fw = front.canvas.width * sf, fh = front.canvas.height * sf;
    g.drawImage(front.canvas, (tw - fw) / 2, th - 2 - fh, fw, fh);
    if (back) g.drawImage(back.canvas, tw + (tw - fw) / 2, th - 2 - fh, fw, fh); // dietro stirato sulla sagoma davanti
    var meta = { kind: 'vol', q: 2, tw: tw, th: th, back: !!back, v: Date.now() };
    for (var key in extra) meta[key] = extra[key];
    return { canvas: at, meta: meta };
  }
  async function fromImages(files, prog) {
    prog = prog || function () {};
    prog('Riconosco la persona nella foto…');
    var imgs = [];
    for (var i = 0; i < Math.min(files.length, 2); i++) imgs.push(await createImageBitmap(files[i]));
    var front = await cutout(imgs[0], imgs[0].width, imgs[0].height), back = null;
    if (imgs[1]) { prog('Ritaglio la foto di spalle…'); back = await cutout(imgs[1], imgs[1].width, imgs[1].height); }
    imgs.forEach(function (b) { if (b.close) b.close(); });
    prog('Costruisco il volume…');
    return pack(front, back, { src: 'foto', seg: front.used });
  }
  function waitEv(el, ev, ms) {
    return new Promise(function (ok, ko) {
      var t = setTimeout(function () { el.removeEventListener(ev, h); ko(new Error('timeout ' + ev)); }, ms || 8000);
      function h() { clearTimeout(t); el.removeEventListener(ev, h); ok(); }
      el.addEventListener(ev, h);
    });
  }
  async function seek(v, t) { var p = waitEv(v, 'seeked', 8000); v.currentTime = t; await p; }
  // Dal video di rotazione: fotogramma frontale (inizio) e di spalle (metà giro).
  async function fromVideo(url, prog) {
    prog = prog || function () {};
    var v = document.createElement('video'); v.crossOrigin = 'anonymous'; v.muted = true; v.playsInline = true; v.preload = 'auto';
    var ld = waitEv(v, 'loadeddata', 30000); v.src = url; await ld;
    var vw = v.videoWidth, vh = v.videoHeight, D = v.duration;
    if (!vw || !vh || !isFinite(D)) throw new Error('Video non leggibile.');
    try { var tc = cv(4, 4).getContext('2d'); tc.drawImage(v, 0, 0, 4, 4); tc.getImageData(0, 0, 1, 1); }
    catch (e) { throw new Error('Il video non si può leggere dal browser: caricalo di nuovo con «Video».'); }
    prog('Prendo la vista di fronte…'); await seek(v, 0.05);
    var front = await cutout(v, vw, vh);
    prog('Prendo la vista di spalle…'); await seek(v, Math.min(D - 0.05, D / 2));
    var back = null; try { back = await cutout(v, vw, vh); } catch (e) { back = null; }
    v.removeAttribute('src'); try { v.load(); } catch (e) {}
    prog('Costruisco il volume…');
    return pack(front, back, { src: 'video', seg: front.used });
  }

  /* ---------- archivio ---------- */
  function toBlob(c) {
    return new Promise(function (ok) {
      c.toBlob(function (b) {
        if (b && b.type === 'image/webp') return ok({ blob: b, ext: 'webp' });
        c.toBlob(function (p) { ok({ blob: p, ext: 'png' }); }, 'image/png');
      }, 'image/webp', 0.9);
    });
  }
  async function save(sb, uid, built) {
    var bb = await toBlob(built.canvas), file = 'model.' + bb.ext, meta = Object.assign({}, built.meta, { file: file });
    var st = sb.storage.from('clone3d');
    var u1 = await st.upload(uid + '/' + file, bb.blob, { upsert: true, contentType: bb.blob.type, cacheControl: '60' });
    if (u1.error) throw u1.error;
    var u2 = await st.upload(uid + '/model.json', new Blob([JSON.stringify(meta)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
    if (u2.error) throw u2.error;
    return meta;
  }
  async function load(sb, uid) {
    var st = sb.storage.from('clone3d');
    var m = await st.createSignedUrl(uid + '/model.json', 300);
    if (m.error || !m.data) return null;
    var r = await fetch(m.data.signedUrl, { cache: 'no-store' }); if (!r.ok) return null;
    var meta = await r.json().catch(function () { return null; }); if (!meta || !meta.file || meta.kind !== 'vol' || meta.q !== 2) return null; // i cloni creati prima del controllo qualità non si mostrano
    var a = await st.createSignedUrl(uid + '/' + meta.file, 3600);
    if (a.error || !a.data) return null;
    return { meta: meta, url: a.data.signedUrl };
  }

  /* ---------- volume dalla sagoma ---------- */
  function buildVolume(img, meta, hW) {
    var GW = 84, GH = Math.round(GW * meta.th / meta.tw), c = cv(GW, GH), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, meta.tw, meta.th, 0, 0, GW, GH);
    var px = g.getImageData(0, 0, GW, GH).data, inside = new Uint8Array(GW * GH), i;
    for (i = 0; i < GW * GH; i++) inside[i] = px[i * 4 + 3] > 40 ? 1 : 0;
    var d = distField(inside, GW, GH), dmax = 0; for (i = 0; i < d.length; i++) if (d[i] > dmax) dmax = d[i];
    var wW = hW * meta.tw / meta.th, cell = wW / GW, maxZ = Math.min(0.24, Math.max(0.08, dmax * cell * 1.0));
    var z = new Float32Array(GW * GH); for (i = 0; i < z.length; i++) z[i] = depthOf(d[i], dmax, maxZ);
    for (var pass = 0; pass < 2; pass++) { var z2 = new Float32Array(z); for (var y = 1; y < GH - 1; y++) for (var x = 1; x < GW - 1; x++) { var k = y * GW + x; if (!inside[k]) continue; z2[k] = (z[k] * 4 + z[k - 1] + z[k + 1] + z[k - GW] + z[k + GW]) / 8; } z = z2; }
    // nodi della griglia: z = media delle celle vicine (0 fuori), così il bordo si chiude da solo
    var NW = GW + 1, NH = GH + 1, nz = new Float32Array(NW * NH);
    for (var ny = 0; ny < NH; ny++) for (var nx = 0; nx < NW; nx++) { var s = 0, n = 0; for (var oy = -1; oy <= 0; oy++) for (var ox = -1; ox <= 0; ox++) { var cx = nx + ox, cy = ny + oy; n++; if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue; var ci = cy * GW + cx; s += inside[ci] ? z[ci] : 0; } nz[ny * NW + nx] = s / n; }
    var pos = [], uv = [], col = [], idx = [], map = new Int32Array(NW * NH * 2).fill(-1), cols = meta.back ? 2 : 1;
    var vert = function (vx, vy, side) {
      var key = (vy * NW + vx) * 2 + side; if (map[key] >= 0) return map[key];
      var u = vx / GW, v = 1 - vy / GH, zz = nz[vy * NW + vx] * (side ? -1 : 1);
      pos.push((u - 0.5) * wW, (1 - vy / GH) * hW, zz);
      if (side && meta.back) uv.push((1 + (1 - u)) / cols, v); else uv.push(u / cols, v);
      var shade = side && !meta.back ? 0.6 : 1; col.push(shade, shade, shade);
      map[key] = pos.length / 3 - 1; return map[key];
    };
    for (var yy = 0; yy < GH; yy++) for (var xx = 0; xx < GW; xx++) {
      if (!inside[yy * GW + xx]) { // celle di bordo: entrano se toccano la sagoma (l'alfa della foto ritaglia il resto)
        var touch = (xx > 0 && inside[yy * GW + xx - 1]) || (xx < GW - 1 && inside[yy * GW + xx + 1]) || (yy > 0 && inside[(yy - 1) * GW + xx]) || (yy < GH - 1 && inside[(yy + 1) * GW + xx]);
        if (!touch) continue;
      }
      for (var sd = 0; sd < 2; sd++) {
        var a = vert(xx, yy, sd), b = vert(xx + 1, yy, sd), c2 = vert(xx + 1, yy + 1, sd), e = vert(xx, yy + 1, sd);
        if (sd === 0) idx.push(a, e, b, b, e, c2); else idx.push(a, b, e, b, c2, e);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }

  /* ---------- visore 3D ---------- */
  function texCanvas(draw, w) { var c = cv(w, w); draw(c.getContext('2d'), w); return new THREE.CanvasTexture(c); }
  function view(host, model, opt) {
    opt = opt || {};
    if (!window.THREE) { host.innerHTML = '<p class="note">Visore 3D non disponibile su questo dispositivo.</p>'; return { destroy: function () {} }; }
    var meta = model.meta;
    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;height:100%;touch-action:pan-y;cursor:grab;user-select:none';
    host.appendChild(wrap);
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opt.keep }); }
    catch (e) { host.innerHTML = '<p class="note">Il tuo browser non supporta la grafica 3D (WebGL).</p>'; return { destroy: function () {} }; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    wrap.appendChild(renderer.domElement);
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 3 / 4, 0.1, 100);
    cam.position.set(0, 1.5, 6.6); cam.lookAt(0, 1.05, 0);
    scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x0b1a33, 0.85));
    var key = new THREE.DirectionalLight(0xffffff, 0.75); key.position.set(2.2, 3.5, 4); scene.add(key);
    var rim = new THREE.DirectionalLight(0x5fb4ff, 0.9); rim.position.set(-3, 2.5, -3.5); scene.add(rim);
    var under = new THREE.PointLight(0x5fb4ff, 1.1, 5); under.position.set(0, 0.5, 1.2); scene.add(under);
    var spin = new THREE.Group(); scene.add(spin);
    // piedistallo
    var topTex = texCanvas(function (g, w) {
      var r = w / 2, gr = g.createRadialGradient(r, r, r * 0.05, r, r, r);
      gr.addColorStop(0, '#f3f8ff'); gr.addColorStop(0.6, '#b8d6f8'); gr.addColorStop(0.88, '#5fb4ff'); gr.addColorStop(1, '#1572e8');
      g.fillStyle = gr; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = w * 0.012; g.beginPath(); g.arc(r, r, r * 0.93, 0, TAU); g.stroke();
      for (var i = 0; i < 60; i++) { var a = i / 60 * TAU, l = i % 5 ? 0.035 : 0.08; g.strokeStyle = i % 5 ? 'rgba(21,114,232,.45)' : 'rgba(11,13,18,.6)'; g.lineWidth = w * (i % 5 ? 0.004 : 0.008); g.beginPath(); g.moveTo(r + Math.cos(a) * r * 0.9, r + Math.sin(a) * r * 0.9); g.lineTo(r + Math.cos(a) * r * (0.9 - l), r + Math.sin(a) * r * (0.9 - l)); g.stroke(); }
    }, 512);
    var side = new THREE.MeshStandardMaterial({ color: 0x14294a, metalness: 0.7, roughness: 0.3 });
    var topM = new THREE.MeshStandardMaterial({ map: topTex, metalness: 0.1, roughness: 0.5, emissive: 0x1572e8, emissiveIntensity: 0.15 });
    var cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.9, 0.2, 80), [side, topM, side]); cyl.position.y = 0.1; spin.add(cyl);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.012, 8, 120), new THREE.MeshBasicMaterial({ color: 0x9ad6ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.18; spin.add(ring);
    var glowTex = texCanvas(function (g, w) { var r = w / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(95,180,255,.6)'); gr.addColorStop(1, 'rgba(95,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 128);
    var glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.004; scene.add(glow);
    var shTex = texCanvas(function (g, w) { var r = w / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(0,10,30,.55)'); gr.addColorStop(1, 'rgba(0,10,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 128);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.202; shadow.scale.set(1.1, 0.7, 1); spin.add(shadow);
    // clone
    var hW = 1.9, tex = new THREE.Texture();
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    var mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, roughness: 0.78, metalness: 0.0, side: THREE.FrontSide });
    var img = new Image(); img.crossOrigin = 'anonymous';
    var ready = false;
    img.onload = function () {
      tex.image = img; tex.needsUpdate = true;
      try { var body = new THREE.Mesh(buildVolume(img, meta, hW), mat); body.position.y = 0.2; spin.add(body); } catch (e) { if (opt.onError) opt.onError(e); }
      ready = true; kick(); if (opt.onReady) opt.onReady();
    };
    img.onerror = function () { if (opt.onError) opt.onError(); };
    img.src = model.url;
    // rotazione
    var swayPh = null, rot = opt.rot != null ? opt.rot : -0.35, vel = 0, drag = null, lastInput = 0, raf = 0, alive = true, visible = true, lastT = 0;
    var size = function () { var W = wrap.clientWidth || 260, H = wrap.clientHeight || Math.round(W * 4 / 3); renderer.setSize(W, H, false); cam.aspect = W / H; var k = Math.max(1, 0.56 / cam.aspect); cam.position.set(0, 1.25 + 0.25 * k, 6.6 * k); cam.lookAt(0, 1.05, 0); cam.updateProjectionMatrix(); };
    size();
    function frame(now) {
      raf = 0; if (!alive) return;
      var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016; lastT = now;
      if (!drag) {
        if (Math.abs(vel) > 0.02) { rot += vel * dt; vel *= Math.pow(0.15, dt); }
        else if (opt.auto !== false && now - lastInput > 2500) {
          if (meta.back) rot += 0.4 * dt;
          else { // senza foto di spalle oscilla davanti, dove il clone è fedele
            var base = Math.round(rot / TAU) * TAU, tgt = base + 0.75 * Math.sin((now - lastInput - 2500) / 1000 * 0.7 + (swayPh == null ? (swayPh = Math.asin(Math.max(-1, Math.min(1, (rot - base) / 0.75)))) : swayPh));
            rot += (tgt - rot) * Math.min(1, dt * 3);
          }
        }
      }
      spin.rotation.y = rot;
      renderer.render(scene, cam);
      if (visible && ready) kick();
    }
    function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
    var el = renderer.domElement, px = 0, pt = 0;
    el.addEventListener('pointerdown', function (e) { drag = 1; swayPh = null; px = e.clientX; pt = performance.now(); vel = 0; lastInput = pt; wrap.style.cursor = 'grabbing'; try { el.setPointerCapture(e.pointerId); } catch (_) {} kick(); });
    el.addEventListener('pointermove', function (e) {
      if (!drag) return; var now = performance.now(), W = el.clientWidth || 260, dd = (e.clientX - px) / W * TAU * 0.8;
      rot += dd; vel = vel * 0.6 + (dd / (Math.max(1, now - pt) / 1000)) * 0.4; px = e.clientX; pt = now; lastInput = now; kick();
    });
    var up = function () { if (!drag) return; drag = null; lastInput = performance.now(); if (performance.now() - pt > 80) vel = 0; vel = Math.max(-8, Math.min(8, vel)); wrap.style.cursor = 'grab'; kick(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { visible = es[0].isIntersecting && !document.hidden; if (visible) kick(); }) : null;
    if (io) io.observe(wrap);
    var vis = function () { visible = !document.hidden; if (visible) kick(); };
    document.addEventListener('visibilitychange', vis);
    var rs = function () { size(); kick(); }; addEventListener('resize', rs);
    var ro = window.ResizeObserver ? new ResizeObserver(rs) : null; if (ro) ro.observe(wrap);
    return {
      setRot: function (r) { rot = r; vel = 0; lastInput = performance.now(); kick(); },
      renderNow: function () { frame(performance.now()); },
      destroy: function () {
        alive = false; if (raf) cancelAnimationFrame(raf); if (io) io.disconnect(); if (ro) ro.disconnect();
        document.removeEventListener('visibilitychange', vis); removeEventListener('resize', rs);
        [topTex, glowTex, shTex, tex].forEach(function (t) { t.dispose(); });
        scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(function (m) { m.dispose(); }); });
        renderer.dispose(); host.innerHTML = '';
      }
    };
  }

  window.CLONEMODEL = { fromVideo: fromVideo, fromImages: fromImages, save: save, load: load, view: view, warm: function () { segmenter().catch(function () {}); }, _pure: { distField: distField, mainBlob: mainBlob, depthOf: depthOf } };
})();
