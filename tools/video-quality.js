// Quanto pesa e quanto resta fedele un video dopo VIDSHRINK.smart, su video veri.
// node tools/video-quality.js file.mp4 [altro.mp4 …]   → MB prima/dopo, MB al minuto, SSIM rispetto all'originale ridotto alla stessa misura, secondi impiegati
const { chromium } = require('playwright'); const { execFileSync, spawnSync } = require('child_process'); const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const WEB = path.join(__dirname, '../web');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(WEB, q.url.split('?')[0]); if (/\.js$/.test(f) && fs.existsSync(f)) { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(fs.readFileSync(f)); } r.writeHead(200, { 'content-type': 'text/html' }); r.end('<input type=file><script src="/vidshrink.js"></script>'); }).listen(0);
  await new Promise(r => srv.once('listening', r)); const b = await chromium.launch(), p = await b.newPage(); p.on('console', m => console.log('  ', m.text())); await p.goto(`http://localhost:${srv.address().port}/`);
  const probe = f => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames:format=duration', '-of', 'json', f]));
  for (const f of process.argv.slice(2)) {
    await p.setInputFiles('input', f); const dl = p.waitForEvent('download');
    const r = await p.evaluate(async () => { const f = document.querySelector('input').files[0], t = performance.now(); let n = 0; const o = await VIDSHRINK.smart(f, { onProgress: () => n++ }); const a = document.createElement('a'); a.href = URL.createObjectURL(o); a.download = 'x.mp4'; a.click(); return { a: f.size, b: o.size, same: o === f, s: (performance.now() - t) / 1000, n }; });
    const out = path.join(os.tmpdir(), 'vq-' + path.basename(f, path.extname(f)) + '.mp4'); await (await dl).saveAs(out);
    const i = probe(f), o = probe(out), v = o.streams.find(s => s.codec_type === 'video'), d = +o.format.duration;
    let ssim = ''; if (!r.same) { const x = spawnSync('ffmpeg', ['-hide_banner', '-i', out, '-i', f, '-lavfi', `[0:v]fps=${v.r_frame_rate},settb=AVTB,setpts=PTS-STARTPTS[a];[1:v]fps=${v.r_frame_rate},scale=${v.width}:${v.height},settb=AVTB,setpts=PTS-STARTPTS[b];[a][b]ssim`, '-f', 'null', '-'], { encoding: 'utf8' }); ssim = (/All:([\d.]+)/.exec(x.stderr) || [])[1]; }
    console.log(`${path.basename(f)}: ${(r.a / 1e6).toFixed(1)} → ${(r.b / 1e6).toFixed(1)} MB${r.same ? ' (già leggero)' : ''}, ${(r.b / 1e6 / d * 60).toFixed(1)} MB/min, ${v.width}x${v.height}, durata ${(+i.format.duration).toFixed(1)} → ${d.toFixed(1)} s, audio ${!!i.streams.find(s => s.codec_type === 'audio')} → ${!!o.streams.find(s => s.codec_type === 'audio')}, SSIM ${ssim}, ${r.s.toFixed(1)} s`);
  }
  await b.close(); srv.close();
})();
