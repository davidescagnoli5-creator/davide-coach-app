// Ogni video, da qualunque sezione, si comprime prima di partire (Davide 25/12: «ogni singolo video sempre compresso al minimo»).
// Video veri fatti con ffmpeg: si controllano i byte arrivati al server, non solo il messaggio. Supabase finto.
// node tools/screens/video-compress.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'vz-')), F = n => path.join(T, n), OUT = __dirname + '/out';
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const has = (f, k) => execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate:format=duration:format_tags', '-of', 'json', f]).toString();
const info = f => { const j = JSON.parse(has(f)), v = j.streams.find(s => s.codec_type === 'video'), a = j.streams.find(s => s.codec_type === 'audio'), [n, d] = v.avg_frame_rate.split('/'); return { w: v.width, h: v.height, c: v.codec_name, a: a && a.codec_name, fps: n / d, dur: +j.format.duration, tags: JSON.stringify(j.format.tags || {}) }; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // come dal telefono: verticale con rotazione nei metadati, 1080p a 60 fps, posizione GPS, .mov
  ff('-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=60:d=4', '-f', 'lavfi', '-i', 'sine=d=4', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-b:v', '16M', '-minrate', '16M', '-maxrate', '16M', '-bufsize', '8M', '-x264-params', 'nal-hrd=cbr', '-c:a', 'aac', F('a.mp4'));
  ff('-display_rotation', '90', '-i', F('a.mp4'), '-c', 'copy', '-metadata', 'location=+45.0000+009.0000/', F('telefono.mov'));
  ff('-f', 'lavfi', '-i', 'testsrc=s=640x360:r=25:d=4', '-f', 'lavfi', '-i', 'sine=d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-b:v', '200k', '-c:a', 'aac', '-b:a', '48k', F('leggero.mp4'));
  fs.writeFileSync(F('rotto.mp4'), Buffer.alloc(300000, 7));
  fs.copyFileSync(F('telefono.mov'), F('enorme.mov')); fs.appendFileSync(F('enorme.mov'), Buffer.concat([Buffer.from([3, 0x40, 0, 0]), Buffer.from('free'), Buffer.alloc(0x3400000 - 8 + 0xC00000)])); // oltre 50 MB
  const srv = await serve(9300 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  try {
    const UP = []; const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: () => ({ messages: [] }) }); p.setDefaultTimeout(20000);
    await p.route(/supabase\.co\/storage\/v1\/object\/(files|community|media|feedback)\//, async r => { if (r.request().method() !== 'POST') return r.fallback();
      const q = r.request(), body = q.postDataBuffer(), s = body.toString('latin1'), i = s.indexOf('filename='), h = s.indexOf('\r\n\r\n', i) + 4, e = s.lastIndexOf('\r\n--'), n = F('up' + UP.length + '.mp4'); fs.writeFileSync(n, body.subarray(h, e));
      UP.push({ u: decodeURIComponent(q.url().split('/object/')[1]), f: n, size: e - h, type: (/Content-Type: ([^\r]+)/i.exec(s.slice(i, h)) || [])[1] }); return r.fulfill({ json: { Key: 'x' } }); });
    await p.goto(origin + '/#messaggi'); await p.waitForFunction(() => window.DC && DC.sb && DC.me && window.VIDUP && window.VIDSHRINK, null, { timeout: 20000 });
    await p.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'vzF'; document.body.appendChild(i); });
    const via = async (file, how) => { const n = UP.length; await p.setInputFiles('#vzF', F(file)); const r = await p.evaluate(async how => { const f = document.querySelector('#vzF').files[0]; window.__pc = []; window.__pill = false; const t = setInterval(() => { const e = document.querySelector('#vidupPill'); if (e && !e.hidden && /Riduco/.test(e.textContent)) window.__pill = true; }, 40);
      try { if (how === 'send') { const o = await VIDUP.send(DC.me.id, DC.prof.pro_id, f, s => { if (s.st === 'shrink') __pc.push(s.pc); }); return { name: o.name, type: o.type, pc: __pc.length, pill: __pill }; }
        const o = await DC.sb.storage.from(how).upload(DC.me.id + '/' + Date.now() + '-' + f.name, f, { contentType: f.type }); return { err: o.error && o.error.message, pill: __pill }; } catch (e) { return { err: e.message }; } finally { clearInterval(t); } }, how); return [r, UP[n], UP.length - n]; };
    const src = fs.statSync(F('telefono.mov')).size;
    { const [r, u] = await via('telefono.mov', 'send'); const i = u && info(u.f);
      ok(u && u.size < src * .25, `allenamento e chat: ${(src / 1e6).toFixed(1)} → ${u && (u.size / 1e6).toFixed(1)} MB`, [r, u]);
      ok(i && i.h === 1280 && i.w === 720 && i.c === 'h264' && i.a && Math.abs(i.dur - 4) < .3 && i.fps < 31, 'verticale resta verticale, 720p, H.264, audio e durata intatti, 30 fps', i);
      ok(i && !/45\.0/.test(i.tags), 'la posizione GPS del telefono non parte', i && i.tags);
      ok(r.type === 'video/mp4' && /\.mp4$/.test(r.name) && u.type === 'video/mp4' && r.pc > 0, 'tipo MP4 e percentuale mostrata', [r, u && u.type]); }
    for (const k of ['community', 'media', 'feedback']) { const [r, u, n] = await via('telefono.mov', k); const i = u && info(u.f);
      ok(!r.err && n === 1 && u.size < src * .25 && u.type === 'video/mp4' && i.a && r.pill, `caricamento diretto in «${k}»: compresso, con l'avviso in basso`, [r, u]); }
    { const [r, u] = await via('leggero.mp4', 'send'); ok(!r.err && u && u.size === fs.statSync(F('leggero.mp4')).size, 'video già leggero: parte identico', [r, u]); }
    { const [r, u] = await via('rotto.mp4', 'send'); ok(!r.err && u && u.size === 300000, 'video che il browser non sa leggere: parte l\'originale, non si perde', [r, u]); }
    { const [r, u] = await via('enorme.mov', 'media'); ok(!r.err && u && u.size < 5e6, 'oltre 50 MB da qualunque sezione: ridotto e caricato', [r, u]); }
    { const [r, u] = await p.evaluate(async () => { const f = new File([new Uint8Array(5000)], 'foto.jpg', { type: 'image/jpeg' }); const o = await DC.sb.storage.from('files').upload('x/y.jpg', f, { contentType: 'image/jpeg' }); return [o.error, 0]; }); const l = UP[UP.length - 1]; ok(!r && l.size === 5000, 'foto e altri file non cambiano', l); }
    // senza WebCodecs (telefoni vecchi): il video deve arrivare comunque
    { await p.evaluate(() => { window.VideoEncoder = undefined; }); const [r, u] = await via('leggero.mp4', 'send'); ok(!r.err && u && u.size > 1000, 'telefono senza WebCodecs: il video arriva', [r, u]); }
    ok(!(p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)).length, 'nessun errore JS', p._errs);
  } catch (e) { ok(false, 'eccezione ' + e.message); }
  await b.close(); srv.close(); fs.rmSync(T, { recursive: true, force: true }); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
