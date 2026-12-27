// Video dalla fotocamera nelle chat, come su WhatsApp (Davide 25/12): singole, gruppi, chat flottanti, Community.
// Fotocamera finta di Chromium: registrazione, caricamento e riproduzione sono veri; Supabase è finto ma conserva i file.
// node tools/screens/video-chat.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out';
const SP = [{ id: 1, pro_id: PRO, name: 'Percorso con Davide', icon: '👥', sort: 1, descr: '', can_write: true, can_comment: true, locked: false, mode: 'open', comments: true }];
const POSTS = [{ id: 5, pro_id: PRO, author: PRO, author_name: 'Davide Scagnoli', space_id: 1, group_id: null, body: 'Ciao a tutti', created_at: new Date(Date.now() - 6e5).toISOString() }];
async function open(b, origin, role, w, hash) {
  const mob = w < 700, p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ ...(role === 'client' ? { profiles: [{ id: CL0, role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: { community: true }, created_at: POSTS[0].created_at, active: true, info: {} }, { id: PRO, role: 'pro', name: 'Davide Scagnoli', coach_code: 'E189C1' }] } : {}), com_spaces: SP, com_posts: POSTS.slice(), com_comments: [], com_reactions: [], client_groups: [], messages: [{ id: 1, client_id: CL0, pro_id: PRO, sender: role === 'pro' ? CL0 : PRO, body: 'Mandami un video dello squat', created_at: new Date(Date.now() - 9e5).toISOString(), read_at: new Date().toISOString() }] }) });
  p.setDefaultTimeout(10000); const S = { files: {}, up: [], rows: [], mode: [], delay: 0 }; let id = 9000;
  await p.route(/rpc\/my_spaces2/, r => r.fulfill({ json: SP }));
  await p.route(/supabase\.co\/storage\/v1\/object\//, async r => { const q = r.request(), u = decodeURIComponent(q.url()), k = u.split('/storage/v1/object/')[1].split('?')[0];
    if (q.method() === 'POST' && k.startsWith('sign/')) return r.fulfill({ json: { signedURL: '/object/sign/' + k.slice(5) + '?token=x' } });
    if (q.method() === 'POST') { const m = S.mode.shift(); if (S.delay) await new Promise(z => setTimeout(z, S.delay)); if (m === 'net') return r.abort('connectionreset').catch(() => {});
      if (m === 'rls') return r.fulfill({ status: 400, json: { statusCode: '403', message: 'new row violates row-level security policy' } }).catch(() => {});
      const body = q.postDataBuffer() || Buffer.alloc(0); S.up.push({ k, n: body.length }); S.files[k] = body; return r.fulfill({ json: { Key: k } }).catch(() => {}); }
    return r.fulfill({ status: 404, body: '' }); });
  await p.route(/rest\/v1\/(messages|com_posts|com_comments)/, r => { const q = r.request(); if (q.method() === 'GET' && /read_at=is\.null|file_type=like/.test(q.url())) return r.fulfill({ json: [] }); if (q.method() !== 'POST') return r.fallback(); const d = JSON.parse(q.postData()), row = Object.assign({ id: ++id, created_at: new Date().toISOString() }, Array.isArray(d) ? d[0] : d); S.rows.push([q.url().split('/rest/v1/')[1].split('?')[0], row]); return r.fulfill({ status: 201, json: row }); });
  await p.goto(`${origin}/#${hash}`); await p.waitForTimeout(3500); return [p, S];
}
const O = '.vcO';
async function shoot(p, ms, hold) { // registra davvero per ms
  await p.waitForSelector(`${O} [data-v="rec"]:not([disabled])`);
  const R = p.locator(`${O} [data-v="rec"]`);
  if (hold) { const x = await R.boundingBox(); await p.mouse.move(x.x + 30, x.y + 30); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); }
  else { await R.click(); await p.waitForTimeout(ms); ok(await p.locator(`${O} .vcTi`).isVisible(), 'durante la registrazione si vede il tempo'); await R.click(); }
  await p.waitForSelector(`${O} [data-v="send"]`, { state: 'visible' });
}
const plays = (p, sel) => p.evaluate(async s => { const L = [...document.querySelectorAll(s)], v = L[L.length - 1]; if (!v) return { no: 1 }; for (let i = 0; i < 40 && v.readyState < 2; i++) await new Promise(r => setTimeout(r, 100)); v.muted = true; try { await v.play(); } catch (e) { return { e: e.message }; } await new Promise(r => setTimeout(r, 900)); const r = v.getBoundingClientRect(); return { t: v.currentTime, w: v.videoWidth, bw: r.width, right: r.right }; }, sel);
const camOff = p => p.evaluate(() => window.__trk.every(t => t.readyState === 'ended'));
async function solo(b, origin, role, w) {
  const T = `${role} ${w}: `, [p, S] = await open(b, origin, role, w, 'messaggi');
  await p.evaluate(() => { window.__trk = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async c => { const s = await g(c); window.__trk.push(...s.getTracks()); return s; }; });
  if (!await p.locator('#chCam').isVisible().catch(() => false)) { await p.locator('#chLi [data-p]:visible').first().click(); await p.waitForTimeout(700); }
  ok(await p.locator('#chCam').isVisible() && await p.locator('#chMic').isVisible() && await p.locator('#chClip').isVisible() && await p.locator('#chSend').isVisible(), T + 'videocamera accanto a microfono, graffetta e Invia');
  const box = await p.evaluate(() => { const f = document.querySelector('#chS').getBoundingClientRect(), t = document.querySelector('#chT').getBoundingClientRect(); return { r: f.right, t: t.width, sw: document.documentElement.scrollWidth, over: [...document.querySelectorAll('#chS>button')].some(x => x.getBoundingClientRect().right > f.right + 1) }; });
  ok(!box.over && box.t >= 90 && box.sw <= w, T + 'la riga di scrittura ci sta tutta', box); await p.screenshot({ path: `${OUT}/vc-riga-${role}-${w}.png` });
  await p.fill('#chT', 'Guarda la mia tecnica'); await p.click('#chCam'); await p.waitForSelector(`${O} [data-v="rec"]:not([disabled])`); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/vc-camera-${role}-${w}.png` });
  await shoot(p, 2600); ok(await p.inputValue('.vcCap') === 'Guarda la mia tecnica', T + 'il testo già scritto diventa la didascalia');
  ok(await camOff(p), T + 'finita la registrazione la fotocamera si spegne');
  await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/vc-anteprima-${role}-${w}.png` });
  S.delay = 2500; await p.click(`${O} [data-v="send"]`); await p.waitForTimeout(700);
  ok(await p.locator(O).count() === 0 && /(Riduco il video|Carico) \d+%/.test(await p.locator('#chMs .vcT').innerText().catch(() => '')), T + 'la bolla compare subito con la percentuale'); await p.screenshot({ path: `${OUT}/vc-carico-${role}-${w}.png` });
  await p.fill('#chT', 'scrivo intanto'); await p.waitForFunction(() => !document.querySelector('#chMs .vcT') && document.querySelector('#chMs video[data-fp]'));
  ok(await p.inputValue('#chT') === 'scrivo intanto', T + 'mentre carica posso scrivere, il testo resta'); await p.fill('#chT', ''); S.delay = 0;
  const [tb, row] = S.rows.find(x => x[1].kind === 'file') || []; ok(tb === 'messages' && /^video\//.test(row.file_type) && row.body === 'Guarda la mia tecnica' && row.client_id === CL0 && row.file_path.startsWith(CL0 + '/' + PRO + '/'), T + 'messaggio video nella conversazione giusta', row);
  ok(S.up.length === 1 && S.up[0].n > 20000 && S.up[0].k === 'files/' + row.file_path, T + 'il file registrato arriva al server', S.up);
  let r = await plays(p, '#chMs video[data-fp]'); ok(r.t > .3 && r.w > 0 && r.right <= w, T + 'il video si riproduce nella bolla', r); await p.screenshot({ path: `${OUT}/vc-bolla-${role}-${w}.png` });
  // un messaggio scritto mentre guardo: il video non si ferma
  await p.evaluate(() => { const L = document.querySelectorAll('#chMs video[data-fp]'), v = window.__v = L[L.length - 1]; v.loop = true; v.play(); }); await p.fill('#chT', 'ok'); await p.click('#chSend'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => window.__v.isConnected && !window.__v.paused), T + 'un messaggio nuovo non interrompe il video');
  // tenendo premuto, poi errore del server e Riprova
  S.mode = ['rls']; await p.click('#chCam'); await shoot(p, 1500, true); ok(true, T + 'tieni premuto: al rilascio si ferma'); await p.click(`${O} [data-v="send"]`);
  await p.waitForSelector('#chMs [data-vcre]'); ok(/permesso/.test(await p.locator('#chMs .vcE').innerText()), T + 'se non parte resta scritto il motivo'); await p.screenshot({ path: `${OUT}/vc-errore-${role}-${w}.png` });
  await p.click('#chMs [data-vcre]'); await p.waitForFunction(() => !document.querySelector('#chMs .vcT')); ok(S.rows.filter(x => x[1].kind === 'file').length === 2, T + '«Riprova» lo manda, una volta sola');
  // indietro con un video girato: chiede, e «Elimina» non manda nulla
  await p.click('#chCam'); await shoot(p, 1100); await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(400);
  ok(await p.locator('.vcQ').isVisible(), T + 'tasto indietro: chiede prima di buttare il video'); await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(400);
  ok(await p.locator('.vcQ').count() === 0 && await p.locator(O).count() === 1, T + 'secondo indietro: il video resta'); await p.click(`${O} [data-x]`); await p.click('.vcQ [data-q="drop"]');
  ok(await p.locator(O).count() === 0 && await camOff(p) && S.rows.filter(x => x[1].kind === 'file').length === 2, T + '«Elimina» chiude e non manda nulla');
  await p.click('#chCam'); await p.waitForSelector(`${O} [data-v="rec"]:not([disabled])`); await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(400); ok(await p.locator(O).count() === 0 && await camOff(p), T + 'indietro senza video: si chiude e la fotocamera si spegne');
  // graffetta con un video dalla galleria: stessa bolla; foto e documenti come prima
  const f = Object.values(S.files)[0]; const gal = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vc-')), 'galleria.mp4'); fs.writeFileSync(gal, Buffer.alloc(27 * 1024 * 1024, 7)); /* da file: passarlo in memoria prende 8-10 s con più test insieme e scade */ await p.setInputFiles('#chF', gal); await p.waitForFunction(() => !document.querySelector('#chMs .vcT')); await p.waitForTimeout(300);
  ok(S.rows.some(x => /galleria/.test(x[1].file_name || '')), T + 'graffetta: video oltre 25 MB non più rifiutato');
  await p.setInputFiles('#chF', { name: 'foto.png', mimeType: 'image/png', buffer: fs.readFileSync(__dirname + '/../../web/icon-192.png') }); await p.waitForSelector('#chMs img[data-fp]', { state: 'attached', timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900); /* su GitHub 0,9 s fissi non bastavano */ ok(S.rows.some(x => x[1].file_type === 'image/png') && await p.locator('#chMs img[data-fp]').count() === 1, T + 'graffetta: le foto funzionano come prima');
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs); await p.context().close();
}
async function gruppo(b, origin, role, w) {
  const T = `gruppo ${role} ${w}: `, [p, S] = await open(b, origin, role, w, 'messaggi');
  await p.evaluate(() => chatOpenGroup('s:1')); await p.waitForSelector('#gCam');
  const box = await p.evaluate(() => ({ t: document.querySelector('#gT').getBoundingClientRect().width, sw: document.documentElement.scrollWidth, all: ['gMic', 'gCam', 'gClip', 'gSend'].every(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.width > 30 && r.right <= innerWidth; }) }));
  ok(box.all && box.t >= 90 && box.sw <= w, T + 'microfono, videocamera, graffetta e Invia in vista', box); await p.screenshot({ path: `${OUT}/vc-gruppo-riga-${role}-${w}.png` });
  await p.click('#gCam'); await shoot(p, 2200); await p.fill('.vcCap', 'Buon Natale'); S.delay = 1500; await p.click(`${O} [data-v="send"]`); await p.waitForTimeout(500);
  ok(/(Riduco il video|Carico) \d+%/.test(await p.locator('#gMs .vcT').innerText().catch(() => '')), T + 'la bolla compare subito'); await p.fill('#gT', 'a metà'); await p.waitForFunction(() => !document.querySelector('#gMs .vcT') && document.querySelector('#gMs video[data-gm]'));
  ok(await p.inputValue('#gT') === 'a metà', T + 'il testo che sto scrivendo resta');
  const [tb, row] = S.rows[S.rows.length - 1]; ok(tb === 'com_posts' && row.space_id === 1 && row.body === 'Buon Natale' && /^video\//.test(row.media_type) && row.media_path.startsWith(PRO + '/' + row.author + '/') && S.up[0].k === 'community/' + row.media_path, T + 'post video nel gruppo giusto', row);
  const r = await plays(p, '#gMs video[data-gm]'); ok(r.t > .3 && r.w > 0 && r.right <= w, T + 'il video si riproduce nel gruppo', r); await p.screenshot({ path: `${OUT}/vc-gruppo-${role}-${w}.png` });
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs); await p.context().close();
}
async function altre(b, origin) {
  for (const w of [1440, 390]) { const T = `chat flottante ${w}: `, [p, S] = await open(b, origin, 'pro', w, 'dashboard'); await p.evaluate(c => FCHAT.open(c, 'Alessandra Pallini'), CL0); await p.waitForSelector('.fcCam'); await p.waitForTimeout(500); await p.click('.fcCam'); await shoot(p, 1800); await p.click(`${O} [data-v="send"]`);
    await p.waitForFunction(() => document.querySelector('.fcW video[data-fp]')); const row = S.rows[S.rows.length - 1][1]; ok(row.kind === 'file' && row.client_id === CL0 && /^video\//.test(row.file_type), T + 'video inviato', row); const r = await plays(p, '.fcW video[data-fp]'); ok(r.t > .3 && r.w > 0 && r.right <= w, T + 'si riproduce', r); await p.screenshot({ path: `${OUT}/vc-flottante-${w}.png` });
    const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs); await p.context().close(); }
  const [p, S] = await open(b, origin, 'client', 390, 'community'); if (!await p.locator('#cmCam').isVisible().catch(() => false)) { await p.locator('[data-sp="1"]').first().click(); await p.waitForTimeout(600); }
  await p.click('#cmCam'); await shoot(p, 1500); await p.click(`${O} [data-v="send"]`); ok(/Video/.test(await p.locator('#cmFn').innerText()), 'Community: il video registrato è tra gli allegati'); await p.screenshot({ path: `${OUT}/vc-community.png` });
  await p.click('#cmGo'); await p.waitForFunction(() => document.querySelector('#cmBox .cmM video')); ok(S.rows.some(x => x[0] === 'com_posts' && /^video\//.test(x[1].media_type)), 'Community: post pubblicato col video');
  await p.locator('[data-ccam]').first().click(); await shoot(p, 1200); await p.click(`${O} [data-v="send"]`); await p.locator('form[data-c] [type=submit]').first().click(); await p.waitForTimeout(1200); ok(S.rows.some(x => x[0] === 'com_comments' && x[1].media && /^video\//.test(x[1].media[0].type)), 'Community: commento col video'); await p.context().close();
}
async function negata(origin) { // permesso negato: spiegazione e altre strade
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream'] }); const [p, S] = await open(b, origin, 'client', 390, 'messaggi');
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotAllowedError'); }; }); if (!await p.locator('#chCam').isVisible().catch(() => false)) { await p.locator('#chLi [data-p]:visible').first().click(); await p.waitForTimeout(700); }
  await p.click('#chCam'); await p.waitForSelector('.vcMsg [data-v="sys"]'); ok(/permesso/.test(await p.locator('.vcMsg').innerText()) && await p.locator('.vcMsg [data-v="gal2"]').isVisible(), 'permesso negato: dice cosa fare e offre la fotocamera del telefono o la galleria'); await p.screenshot({ path: `${OUT}/vc-negata.png` });
  await p.setInputFiles('.vcO [data-v="cap"]', { name: 'tel.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(90000, 3) }); await p.click(`${O} [data-v="send"]`); await p.waitForTimeout(900); ok(S.rows.some(x => /tel\.mp4/.test(x[1].file_name || '')), 'video dalla fotocamera del telefono inviato'); await b.close();
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(9300 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const go = async f => { try { await f(); } catch (e) { ok(false, 'eccezione ' + e.message.split('\n').slice(0, 4).join(' ')); } };
  // tre gruppi insieme: ogni pagina ha la sua fotocamera finta
  await Promise.all([
    (async () => { await go(() => solo(b, origin, 'client', 390)); await go(() => gruppo(b, origin, 'client', 390)); })(),
    (async () => { await go(() => solo(b, origin, 'pro', 390)); await go(() => gruppo(b, origin, 'pro', 390)); await go(() => negata(origin)); })(),
    (async () => { await go(() => solo(b, origin, 'pro', 1440)); await go(() => gruppo(b, origin, 'pro', 1440)); })(),
    go(() => altre(b, origin)),
  ]);
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
