/* Clone sul piedistallo: dal video di rotazione (o da più foto) si ricavano viste ritagliate,
   impacchettate in un'unica immagine (atlante). Il visore Three.js mette il clone fermo su un
   piedistallo 3D e lo gira in modo fluido: tra due viste vicine c'è una dissolvenza, rotazione con
   inerzia e giro automatico lento. Tutto nel browser: nessun servizio esterno.
   Usa CLONE3D._pure.keyMask per lo scontorno. Archivio: bucket clone3d, <uid>/model.json + atlante. */
(function () {
  'use strict';
  var TAU = Math.PI * 2;

  /* ---------- logica pura (testata) ---------- */
  // Spostamento orizzontale tra due profili di colonna: positivo = il contenuto va a destra.
  function profileShift(a, b, maxS) {
    var best = 0, bestE = Infinity, n = Math.min(a.length, b.length);
    for (var s = -maxS; s <= maxS; s++) {
      var e = 0, c = 0;
      for (var i = maxS; i < n - maxS; i++) { var d = a[i] - b[i + s]; e += d * d; c++; }
      if (c && e / c < bestE) { bestE = e / c; best = s; }
    }
    return best;
  }
  // Durata di un giro: il fotogramma più simile al primo dopo almeno il 45% del video.
  function findPeriod(desc, times, dur) {
    if (desc.length < 8) return dur;
    var d0 = desc[0], diffs = [];
    for (var i = 1; i < desc.length; i++) { var e = 0; for (var k = 0; k < d0.length; k++) e += Math.abs(d0[k] - desc[i][k]); diffs.push({ t: times[i], e: e / d0.length }); }
    var late = diffs.filter(function (x) { return x.t >= dur * 0.45; });
    if (!late.length) return dur;
    var best = late.reduce(function (p, c) { return c.e < p.e ? c : p; });
    var sorted = diffs.map(function (x) { return x.e; }).sort(function (a, b) { return a - b; });
    var med = sorted[Math.floor(sorted.length / 2)];
    return best.e < med * 0.55 ? best.t : dur;
  }
  // Riquadro della vista k nell'atlante, in coordinate UV (texture con flipY: v=1 è in alto).
  function tileUV(k, cols, rows) {
    var c = k % cols, r = Math.floor(k / cols);
    return [c / cols, 1 - (r + 1) / rows, 1 / cols, 1 / rows];
  }
  // Angolo del piedistallo -> due viste vicine e quanto mescolarle.
  function viewsAt(rot, dir, n) {
    if (n <= 1) return { a: 0, b: 0, m: 0 };
    var f = (rot * (dir || 1) / TAU) * n; f = ((f % n) + n) % n;
    var a = Math.floor(f); return { a: a, b: (a + 1) % n, m: f - a };
  }

  /* ---------- costruzione delle viste ---------- */
  function keyMask() { return window.CLONE3D._pure.keyMask.apply(null, arguments); }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Da un'immagine/fotogramma: ritaglio con trasparenza, riquadro e asse dei piedi (pivot).
  function cutout(src, sw0, sh0, maxH) {
    var sc = Math.min(1, maxH / sh0), W = Math.round(sw0 * sc), H = Math.round(sh0 * sc);
    var full = cv(W, H), fg = full.getContext('2d'); fg.drawImage(src, 0, 0, W, H);
    var mw = 240, mh = Math.max(1, Math.round(H * mw / W)), sm = cv(mw, mh), sg = sm.getContext('2d', { willReadFrequently: true });
    sg.drawImage(src, 0, 0, mw, mh);
    var id = sg.getImageData(0, 0, mw, mh), km = keyMask(id.data, mw, mh), f = W / mw;
    if (!km.box) return { canvas: full, box: { x0: 0, y0: 0, x1: W - 1, y1: H - 1 }, pivot: W / 2, plain: true, prof: null };
    var mk = cv(mw, mh), mg = mk.getContext('2d'), md = mg.createImageData(mw, mh);
    for (var i = 0; i < mw * mh; i++) md.data[i * 4 + 3] = km.bg[i] ? 0 : 255;
    mg.putImageData(md, 0, 0);
    fg.globalCompositeOperation = 'destination-in'; fg.filter = 'blur(' + Math.max(0.6, f * 0.5).toFixed(1) + 'px)';
    fg.drawImage(mk, 0, 0, W, H); fg.filter = 'none'; fg.globalCompositeOperation = 'source-over';
    var b = km.box, sx = 0, sn = 0, y0l = Math.round(b.y0 + (b.y1 - b.y0) * 0.55);
    for (var y = y0l; y <= b.y1; y++) for (var x = b.x0; x <= b.x1; x++) if (!km.bg[y * mw + x]) { sx += x; sn++; }
    // profilo di luminosità del busto (per capire il verso di rotazione)
    var prof = new Float32Array(mw), ya = Math.round(b.y0 + (b.y1 - b.y0) * 0.2), yb = Math.round(b.y0 + (b.y1 - b.y0) * 0.55);
    for (var px = 0; px < mw; px++) { var s = 0, c = 0; for (var py = ya; py <= yb; py++) { var j = py * mw + px; if (!km.bg[j]) { var o = j * 4; s += id.data[o] + id.data[o + 1] + id.data[o + 2]; c++; } } prof[px] = c ? s / c / 3 : 0; }
    return { canvas: full, box: { x0: b.x0 * f, y0: b.y0 * f, x1: (b.x1 + 1) * f, y1: (b.y1 + 1) * f }, pivot: (sn ? sx / sn + 0.5 : (b.x0 + b.x1) / 2) * f, plain: false, prof: prof };
  }
  function pack(views, dir, extra) {
    var n = views.length, th = 420, H = 1;
    views.forEach(function (v) { H = Math.max(H, v.box.y1 - v.box.y0); });
    var s = th * 0.98 / H, half = 10;
    views.forEach(function (v) { half = Math.max(half, (v.pivot - v.box.x0) * s, (v.box.x1 - v.pivot) * s); });
    var tw = Math.min(Math.round(th * 0.95), Math.max(Math.round(th * 0.4), Math.ceil(half * 2) + 6));
    var cols = Math.min(6, n), rows = Math.ceil(n / cols), at = cv(tw * cols, th * rows), g = at.getContext('2d');
    g.imageSmoothingQuality = 'high';
    views.forEach(function (v, k) {
      var c = k % cols, r = Math.floor(k / cols), bw = (v.box.x1 - v.box.x0) * s, bh = (v.box.y1 - v.box.y0) * s;
      g.save(); g.beginPath(); g.rect(c * tw + 1, r * th + 1, tw - 2, th - 2); g.clip();
      g.drawImage(v.canvas, v.box.x0, v.box.y0, v.box.x1 - v.box.x0, v.box.y1 - v.box.y0, c * tw + tw / 2 - (v.pivot - v.box.x0) * s, r * th + th - 2 - bh, bw, bh);
      g.restore();
    });
    var meta = { n: n, cols: cols, rows: rows, tw: tw, th: th, dir: dir, v: Date.now() };
    for (var k in extra) meta[k] = extra[k];
    return { canvas: at, meta: meta };
  }
  function toBlob(c) {
    return new Promise(function (ok) {
      c.toBlob(function (b) {
        if (b && b.type === 'image/webp') return ok({ blob: b, ext: 'webp' });
        c.toBlob(function (p) { ok({ blob: p, ext: 'png' }); }, 'image/png');
      }, 'image/webp', 0.88);
    });
  }
  function waitEv(el, ev, ms) {
    return new Promise(function (ok, ko) {
      var t = setTimeout(function () { el.removeEventListener(ev, h); ko(new Error('timeout ' + ev)); }, ms || 8000);
      function h() { clearTimeout(t); el.removeEventListener(ev, h); ok(); }
      el.addEventListener(ev, h);
    });
  }
  async function seek(v, t) { if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) return; var p = waitEv(v, 'seeked', 8000); v.currentTime = t; await p; }

  async function fromVideo(url, prog) {
    prog = prog || function () {};
    var v = document.createElement('video'); v.crossOrigin = 'anonymous'; v.muted = true; v.playsInline = true; v.preload = 'auto';
    var ld = waitEv(v, 'loadeddata', 30000); v.src = url; await ld;
    var vw = v.videoWidth, vh = v.videoHeight, D = Math.max(0.5, v.duration - 0.05);
    if (!vw || !vh || !isFinite(D)) throw new Error('video non leggibile');
    try { var tc = cv(4, 4).getContext('2d'); tc.drawImage(v, 0, 0, 4, 4); tc.getImageData(0, 0, 1, 1); }
    catch (e) { throw new Error('Il video non si può leggere dal browser (protezione del server): ricaricalo con «Carica il video».'); }
    // 1) quando si chiude il giro
    var M = 40, desc = [], times = [];
    for (var i = 0; i < M; i++) {
      var t = i * D / M; await seek(v, t); prog('Cerco il giro completo… ' + Math.round(i / M * 40) + '%');
      var cu = cutout(v, vw, vh, 260), b = cu.box;
      times.push(t); // descrittore sul riquadro della persona
      var c2 = cv(12, 20), g2 = c2.getContext('2d', { willReadFrequently: true });
      g2.drawImage(cu.canvas, b.x0, b.y0, Math.max(1, b.x1 - b.x0), Math.max(1, b.y1 - b.y0), 0, 0, 12, 20);
      var dd = g2.getImageData(0, 0, 12, 20).data, o = []; for (var q = 0; q < dd.length; q += 4) o.push(dd[q] * dd[q + 3] / 255, dd[q + 1] * dd[q + 3] / 255, dd[q + 2] * dd[q + 3] / 255);
      desc.push(o);
    }
    var period = findPeriod(desc, times, D);
    // 2) 36 viste distribuite sul giro
    var N = 36, views = [];
    for (var k = 0; k < N; k++) {
      await seek(v, k * period / N); prog('Ritaglio le viste… ' + (40 + Math.round(k / N * 55)) + '%');
      views.push(cutout(v, vw, vh, 720));
    }
    // 3) verso di rotazione dal movimento del busto
    var sum = 0;
    for (var j = 0; j + 1 < views.length; j++) if (views[j].prof && views[j + 1].prof) sum += profileShift(views[j].prof, views[j + 1].prof, 6);
    var dir = sum < 0 ? -1 : 1;
    prog('Preparo il clone… 97%');
    v.removeAttribute('src'); try { v.load(); } catch (e) {}
    return pack(views, dir, { src: 'video', period: Math.round(period * 100) / 100 });
  }
  async function fromImages(files, prog) {
    prog = prog || function () {};
    var views = [];
    for (var i = 0; i < files.length; i++) {
      prog('Ritaglio la foto ' + (i + 1) + ' di ' + files.length + '…');
      var bmp = await createImageBitmap(files[i]);
      views.push(cutout(bmp, bmp.width, bmp.height, 900));
      if (bmp.close) bmp.close();
    }
    return pack(views, 1, { src: 'foto' });
  }

  /* ---------- archivio ---------- */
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
    var meta = await r.json().catch(function () { return null; }); if (!meta || !meta.file) return null;
    var a = await st.createSignedUrl(uid + '/' + meta.file, 3600);
    if (a.error || !a.data) return null;
    return { meta: meta, url: a.data.signedUrl };
  }

  /* ---------- visore 3D ---------- */
  function texCanvas(draw, w, h) { var c = cv(w, h || w); draw(c.getContext('2d'), w, h || w); var t = new THREE.CanvasTexture(c); return t; }
  function view(host, model, opt) {
    opt = opt || {};
    if (!window.THREE) { host.innerHTML = '<p class="note">Visore 3D non disponibile su questo dispositivo.</p>'; return { destroy: function () {} }; }
    var meta = model.meta, dir = meta.dir || 1;
    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;border-radius:20px;overflow:hidden;touch-action:none;cursor:grab;user-select:none;background:radial-gradient(ellipse 75% 60% at 50% 36%,#1d4f9a 0%,#0c1a33 55%,#05080f 100%)';
    host.appendChild(wrap);
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opt.keep }); }
    catch (e) { host.innerHTML = '<p class="note">Il tuo browser non supporta la grafica 3D (WebGL).</p>'; return { destroy: function () {} }; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.domElement.style.cssText = 'display:block;width:100%;height:auto';
    wrap.appendChild(renderer.domElement);
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 3 / 4, 0.1, 100);
    cam.position.set(0, 1.45, 6.4); cam.lookAt(0, 1.02, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    var dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(1.5, 4, 5); scene.add(dl);
    var pl = new THREE.PointLight(0x5fb4ff, 1.2, 6); pl.position.set(0, 0.6, 1.4); scene.add(pl);
    // piedistallo
    var ped = new THREE.Group(); scene.add(ped);
    var topTex = texCanvas(function (g, w) {
      var r = w / 2, gr = g.createRadialGradient(r, r, r * 0.05, r, r, r);
      gr.addColorStop(0, '#f3f8ff'); gr.addColorStop(0.62, '#a9cdf6'); gr.addColorStop(0.9, '#5fb4ff'); gr.addColorStop(1, '#1572e8');
      g.fillStyle = gr; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = w * 0.012; g.beginPath(); g.arc(r, r, r * 0.93, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(21,114,232,.55)'; g.lineWidth = w * 0.006; g.beginPath(); g.arc(r, r, r * 0.72, 0, TAU); g.stroke();
      for (var i = 0; i < 48; i++) { var a = i / 48 * TAU, l = i % 4 ? 0.04 : 0.09; g.strokeStyle = i % 4 ? 'rgba(255,255,255,.55)' : 'rgba(11,13,18,.55)'; g.lineWidth = w * (i % 4 ? 0.004 : 0.008); g.beginPath(); g.moveTo(r + Math.cos(a) * r * 0.93, r + Math.sin(a) * r * 0.93); g.lineTo(r + Math.cos(a) * r * (0.93 - l), r + Math.sin(a) * r * (0.93 - l)); g.stroke(); }
    }, 512);
    var side = new THREE.MeshStandardMaterial({ color: 0x1b3558, metalness: 0.65, roughness: 0.32 });
    var topM = new THREE.MeshStandardMaterial({ map: topTex, metalness: 0.15, roughness: 0.45, emissive: 0x1572e8, emissiveIntensity: 0.12 });
    var cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.22, 72), [side, topM, side]); cyl.position.y = 0.11; ped.add(cyl);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0x8fd0ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; ped.add(ring);
    var haloTex = texCanvas(function (g, w) { var r = w / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(95,180,255,.55)'); gr.addColorStop(1, 'rgba(95,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 128);
    var halo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.005; scene.add(halo);
    var shTex = texCanvas(function (g, w) { var r = w / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 128);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.222; shadow.scale.set(1, 0.45, 1); scene.add(shadow);
    // clone
    var tex = new THREE.Texture(), uniforms = { map: { value: tex }, a: { value: new THREE.Vector4(0, 0, 1, 1) }, b: { value: new THREE.Vector4(0, 0, 1, 1) }, m: { value: 0 } };
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform sampler2D map;uniform vec4 a;uniform vec4 b;uniform float m;varying vec2 vUv;void main(){vec4 ca=texture2D(map,a.xy+vUv*a.zw);vec4 cb=texture2D(map,b.xy+vUv*b.zw);float al=mix(ca.a,cb.a,m);if(al<0.02)discard;vec3 c=mix(ca.rgb*ca.a,cb.rgb*cb.a,m)/al;gl_FragColor=vec4(c,al);}'
    });
    var hW = 1.95, plane = new THREE.Mesh(new THREE.PlaneGeometry(hW * meta.tw / meta.th, hW), mat);
    plane.position.set(0, 0.215 + hW / 2, 0.05); scene.add(plane);
    var img = new Image(); img.crossOrigin = 'anonymous';
    var ready = false; img.onload = function () { tex.image = img; tex.needsUpdate = true; ready = true; kick(); if (opt.onReady) opt.onReady(); };
    img.onerror = function () { if (opt.onError) opt.onError(); };
    img.src = model.url;
    // stato rotazione
    var rot = opt.rot || 0.0, vel = 0, drag = null, lastInput = 0, raf = 0, alive = true, visible = true, lastT = 0;
    var size = function () { var W = wrap.clientWidth || 320, H = Math.round(W * 4 / 3); renderer.setSize(W, H, false); renderer.domElement.style.height = H + 'px'; cam.aspect = W / H; cam.updateProjectionMatrix(); };
    size();
    function frame(now) {
      raf = 0; if (!alive) return;
      var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016; lastT = now;
      if (!drag) {
        if (Math.abs(vel) > 0.02) { rot += vel * dt; vel *= Math.pow(0.12, dt); }
        else if (opt.auto !== false && now - lastInput > 2500) rot += 0.35 * dt;
      }
      ped.rotation.y = rot;
      var w = viewsAt(rot, dir, meta.n), ta = tileUV(w.a, meta.cols, meta.rows), tb = tileUV(w.b, meta.cols, meta.rows);
      uniforms.a.value.set(ta[0], ta[1], ta[2], ta[3]); uniforms.b.value.set(tb[0], tb[1], tb[2], tb[3]); uniforms.m.value = w.m;
      renderer.render(scene, cam);
      if (opt.onAngle) opt.onAngle(rot);
      if (visible && ready) kick();
    }
    function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
    var el = renderer.domElement, px = 0, pt = 0;
    el.addEventListener('pointerdown', function (e) { drag = { x: e.clientX }; px = e.clientX; pt = performance.now(); vel = 0; lastInput = pt; wrap.style.cursor = 'grabbing'; try { el.setPointerCapture(e.pointerId); } catch (_) {} kick(); });
    el.addEventListener('pointermove', function (e) {
      if (!drag) return; var now = performance.now(), W = el.clientWidth || 300, d = (e.clientX - px) / W * TAU * 0.9;
      rot += d; var dtt = Math.max(1, now - pt); vel = vel * 0.6 + (d / (dtt / 1000)) * 0.4; px = e.clientX; pt = now; lastInput = now; kick();
    });
    var up = function () { if (!drag) return; drag = null; lastInput = performance.now(); if (performance.now() - pt > 80) vel = 0; vel = Math.max(-9, Math.min(9, vel)); wrap.style.cursor = 'grab'; kick(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { visible = es[0].isIntersecting && !document.hidden; if (visible) kick(); }) : null;
    if (io) io.observe(wrap);
    var vis = function () { visible = !document.hidden; if (visible) kick(); };
    document.addEventListener('visibilitychange', vis);
    var rs = function () { size(); kick(); }; addEventListener('resize', rs);
    return {
      setDir: function (d) { dir = d; meta.dir = d; kick(); },
      getDir: function () { return dir; },
      setRot: function (r) { rot = r; vel = 0; lastInput = performance.now(); kick(); },
      renderNow: function () { frame(performance.now()); },
      destroy: function () {
        alive = false; if (raf) cancelAnimationFrame(raf); if (io) io.disconnect();
        document.removeEventListener('visibilitychange', vis); removeEventListener('resize', rs);
        [topTex, haloTex, shTex, tex].forEach(function (t) { t.dispose(); });
        scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(function (m) { m.dispose(); }); });
        renderer.dispose(); host.innerHTML = '';
      }
    };
  }

  window.CLONEMODEL = { fromVideo: fromVideo, fromImages: fromImages, save: save, load: load, view: view, _pure: { profileShift: profileShift, findPeriod: findPeriod, tileUV: tileUV, viewsAt: viewsAt } };
})();
