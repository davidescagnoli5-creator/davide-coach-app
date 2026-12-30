// Video nelle note esercizio e nell'allenamento (Nicolò Tedeschi 22/12: «una volta che li carico non vedo nulla»).
// Il server di prova è lento e a volte rifiuta: si deve sempre vedere cosa succede e il video deve arrivare. Supabase finto.
// node tools/screens/video-note.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out';
const W = { id: 77, client_id: CL0, pro_id: PRO, name: 'Spalle e Braccia', created_at: new Date().toISOString(), weeks: 1, items: [{ ex: 1, sets: 2, reps: '8-10', rest: 0 }, { ex: 2, sets: 2, reps: '10', rest: 0 }] };
const vid = (name, n) => ({ name, mimeType: 'video/mp4', buffer: Buffer.alloc(n || 200000, 7) });
async function open(b, origin, w) {
  const p = await page(b, { role: 'client', w, h: 844, mobile: w < 500, extra: () => ({ messages: [], workouts: [W], workout_logs: [], exercise_notes: [] }) });
  p.setDefaultTimeout(8000);
  const S = { up: [], notes: [], logs: [], patch: [], mode: [], delay: 1500 }; let id = 500;
  await p.route(/supabase\.co\/storage\/v1\/object\/files\//, async r => { if (r.request().method() !== 'POST') return r.fallback();
    const m = S.mode.shift(); await new Promise(z => setTimeout(z, S.delay)); S.up.push({ m: m || 'ok', u: decodeURIComponent(r.request().url().split('/files/')[1]), h: r.request().headers() });
    if (m === 'net') return r.abort('connectionreset').catch(() => {}); if (m === 'rls') return r.fulfill({ status: 400, json: { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' } }).catch(() => {});
    return r.fulfill({ json: { Key: 'files/x' } }).catch(() => {}); });
  await p.route(/supabase\.co\/rest\/v1\/(exercise_notes|workout_logs)/, async r => { const q = r.request(), m = q.method(), t = /exercise_notes/.test(q.url()) ? 'notes' : 'logs';
    if (m === 'POST') { const row = Object.assign({ id: ++id, done_at: new Date().toISOString(), created_at: new Date().toISOString() }, JSON.parse(q.postData())); S[t].push(row); return r.fulfill({ status: 201, json: (q.headers().accept || '').includes('pgrst.object') ? row : [row] }); }
    if (m === 'PATCH' && t === 'logs') { S.patch.push(JSON.parse(q.postData())); return r.fulfill({ status: 204, body: '' }); }
    return r.fallback(); });
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2800);
  return [p, S];
}
const enter = async p => { await p.evaluate(() => { sessionStorage.setItem('trOpen', JSON.stringify({ w: 77, y: 0, k: 0 })); }); await p.reload(); await p.waitForSelector('#tr [data-upf="0"]', { state: 'attached', timeout: 15000 }); await p.waitForTimeout(1200); };
async function run(b, origin, w) {
  const T = w + ': '; let [p, S] = await open(b, origin, w); await enter(p);
  const med = k => p.locator(`#tr [data-med="${k}"]`);
  // 1) si vede subito, e resta visibile mentre registro le serie
  S.delay = 3500; await p.setInputFiles('#tr [data-upf="0"]', [vid('serie1.mp4')]); await p.waitForTimeout(500);
  ok(/Carico \d+%/.test(await med(0).innerText()) && /serie1\.mp4/.test(await med(0).innerText()), T + 'il video scelto si vede subito con la percentuale', await med(0).innerText());
  await med(0).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/vn-carico-${w}.png` });
  await p.fill('#tr input[data-i="0"][data-j="0"][data-f="load"]', '38'); await p.fill('#tr textarea[data-i="0"][data-f="note"]', 'video tutte le serie');
  await p.click('#tr .tr-ex[data-k="0"] [data-add]'); await p.waitForTimeout(200);
  ok(/serie1\.mp4/.test(await med(0).innerText()), T + 'resta visibile quando la scheda si ridisegna');
  await p.waitForFunction(() => document.querySelector('#tr [data-med="0"] video'), null, { timeout: 15000 });
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('trDraft:')))));
  ok(d.items[0].files.length === 1 && d.items[0].files[0].path && String(d.items[0].sets[0].load) === '38' && d.items[0].note === 'video tutte le serie' && d.items[0].sets.length === 3, T + 'video nella bozza senza perdere serie e note scritte intanto', d.items[0]);
  ok(S.notes.length === 1 && S.notes[0].file_type === 'video/mp4' && S.notes[0].exercise_id === 1, T + 'il coach riceve la nota col video');
  ok(S.up[0].u.startsWith(CL0 + '/' + PRO + '/') && /^Bearer /.test(S.up[0].h.authorization), T + 'cartella e accesso corretti');
  // 2) rete che cade: riprova da solo
  S.delay = 100; S.mode = ['net']; await p.setInputFiles('#tr [data-upf="0"]', [vid('serie2.mp4')]);
  await p.waitForFunction(() => document.querySelectorAll('#tr [data-med="0"] video').length === 2, null, { timeout: 20000 }).then(() => ok(true, T + 'rete caduta: riprova da solo e arriva'), () => ok(false, T + 'rete caduta: riprova da solo e arriva'));
  // 3) rifiuto: motivo e Riprova
  S.mode = ['rls']; await p.setInputFiles('#tr [data-upf="0"]', [vid('serie3.mp4')]); await p.waitForSelector('#tr [data-upre]', { timeout: 8000 });
  ok(/Non caricato/.test(await med(0).innerText()) && /permesso/.test(await med(0).innerText()), T + 'errore: resta scritto il motivo', await med(0).innerText());
  await med(0).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/vn-errore-${w}.png` });
  await p.click('#tr [data-upre]'); await p.waitForFunction(() => document.querySelectorAll('#tr [data-med="0"] video').length === 3, null, { timeout: 8000 }).then(() => ok(true, T + '«Riprova» carica il video'), () => ok(false, T + '«Riprova» carica il video'));
  // 4) app chiusa a metà: al ritorno si vede cosa manca
  S.delay = 20000; await p.setInputFiles('#tr [data-upf="0"]', [vid('serie4.mp4')]); await p.waitForTimeout(400);
  p.on('dialog', x => x.accept().catch(() => {})); await p.reload(); await p.waitForSelector('#tr [data-upre][data-lost]', { timeout: 15000 }).then(() => ok(true, T + 'dopo una chiusura: video mancante segnalato'), () => ok(false, T + 'dopo una chiusura: video mancante segnalato'));
  await p.click('#tr [data-updrop]'); ok(await p.locator('#tr [data-upj]').count() === 0, T + '«Togli» lo elimina dalla lista');
  // 5) allenamento chiuso con il video ancora in viaggio
  await p.waitForTimeout(800); S.delay = 5000; S.patch.length = 0; await p.setInputFiles('#tr [data-upf="1"]', [vid('ultimo.mp4')]); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('#trEnd').click(); }); await p.waitForTimeout(2600);
  ok(S.logs.length === 1 && await p.locator('#vidupPill').isVisible(), T + 'allenamento inviato, avviso di caricamento in vista');
  await p.screenshot({ path: `${OUT}/vn-chiuso-${w}.png` });
  await p.waitForTimeout(4500);
  ok(S.patch.some(x => x.data && (x.data[1].files || []).some(f => /ultimo/.test(f.path)) && x.data[0].files.length === 3), T + 'il video arrivato dopo entra nell\'allenamento inviato', S.patch);
  ok(!(await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('trDraft:')))), T + 'la bozza chiusa non ricompare');
  await p.locator('#tr [data-late]').first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${OUT}/vn-lista-${w}.png` });
  // 6) aggiungere un video dallo Storico
  S.delay = 300; await p.locator('#tr [data-late]').first().click(); await p.setInputFiles('.tr-ov [data-upf="0"]', [vid('dopo.mp4')]);
  await p.waitForFunction(() => document.querySelectorAll('.tr-ov [data-med="0"] video').length === 4, null, { timeout: 8000 }).then(() => ok(true, T + 'dallo Storico si aggiunge un video a un allenamento chiuso'), () => ok(false, T + 'dallo Storico si aggiunge un video'));
  await p.screenshot({ path: `${OUT}/vn-storico-${w}.png` }); await p.click('.tr-ov [data-x]');
  // 7) Note e risposte: tipo mancante (Android), percentuale, errore scritto, secondo Invia
  await p.evaluate(() => window.trainThread ? trainThread(1) : null); if (!await p.locator('.tr-ov #trFi').count()) { await p.evaluate(() => { sessionStorage.setItem('trOpen', JSON.stringify({ w: 77, y: 0, k: 0 })); }); await p.reload(); await p.waitForSelector('#tr [data-th="1"]', { timeout: 15000 }); await p.waitForTimeout(1200); await p.locator('#tr [data-th="1"]').first().click(); }
  await p.waitForSelector('.tr-ov #trFi', { state: 'attached' }); S.notes.length = 0; S.mode = ['rls']; S.delay = 700;
  await p.setInputFiles('#trFi', { name: 'nota.mov', mimeType: '', buffer: Buffer.alloc(9000, 1) }); await p.click('#trSe'); await p.waitForTimeout(350);
  ok(/nota\.mov · Carico/.test(await p.locator('#trFn').innerText()), T + 'nota: si vede il caricamento', await p.locator('#trFn').innerText());
  await p.waitForTimeout(1200); ok(/Non inviato/.test(await p.locator('#trFn').innerText()), T + 'nota: l\'errore resta scritto');
  await p.click('#trSe'); await p.waitForTimeout(1500);
  ok(S.notes.length === 1 && S.notes[0].file_type === 'video/quicktime' && (await p.locator('#trFn').innerText()) === '', T + 'nota: secondo Invia riuscito, riconosciuto come video', S.notes);
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs);
  await p.context().close();
}
async function big(b, origin) { // video vero oltre 50 MB: si riduce, si vede la percentuale, arriva
  const f = path.join(os.tmpdir(), 'vn-grosso.webm');
  if (!fs.existsSync(f)) { try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25:d=6', '-f', 'lavfi', '-i', 'sine=d=6', '-c:v', 'libvpx', '-deadline', 'realtime', '-b:v', '1M', '-c:a', 'libopus', f]); fs.appendFileSync(f, Buffer.from('ec4fffff', 'hex')); const pad = Buffer.alloc(1048576); for (let i = 0; i < 52; i++) fs.appendFileSync(f, pad); } catch (e) { console.log('--  ffmpeg assente: salto la prova del video oltre 50 MB'); return; } }
  const [p, S] = await open(b, origin, 390); await enter(p); S.delay = 50;
  await p.evaluate(() => { window.__rid = []; setInterval(() => { const e = document.querySelector('#tr [data-med="0"]'); if (e && /Riduco/.test(e.innerText)) __rid.push(e.innerText); }, 20); }); // la riduzione ora dura meno di 3 s: si guarda mentre lavora, non dopo
  await p.setInputFiles('#tr [data-upf="0"]', f); await p.waitForTimeout(3000); const t = (await p.evaluate(() => __rid)).join('\n'); ok(/Riduco il video \d+%/.test(t), 'oltre 50 MB: «Riduco il video» con la percentuale', t);
  await p.waitForFunction(() => document.querySelector('#tr [data-med="0"] video'), null, { timeout: 60000 }).catch(() => {});
  ok(S.up.length === 1 && /ridotto/.test(S.up[0].u) && S.notes.length === 1, 'oltre 50 MB: ridotto e caricato', [S.up, await p.locator('#tr [data-med="0"]').innerText()]);
  await p.context().close();
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(9100 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { const go = async f => { try { await f(); } catch (e) { ok(false, 'eccezione ' + e.message.split('\n').slice(0, 4).join(' ')); } }; await Promise.all([go(() => run(b, origin, 390)), go(() => run(b, origin, 1440)), go(() => big(b, origin))]); } catch (e) { ok(false, 'eccezione ' + e.message); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
