// Vocali in chat (Davide 27/12): la barra segue la voce, i vocali si riascoltano quante volte si vuole e si passa dall'uno all'altro.
// I vocali sono registrati davvero da Chromium (webm senza durata, come quelli del telefono). node tools/screens/vocali-chat.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out', DUR = { 1: 5, 2: 3, 3: 4 };
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
async function record(b, origin) {
  const p = await b.newPage(); await p.goto(origin + '/icon-192.png');
  await p.goto(origin + '/app-version.json');
  const r = await p.evaluate(async D => { const c = new AudioContext(), out = {}; await Promise.all(Object.entries(D).map(async ([k, s]) => { const o = c.createOscillator(), d = c.createMediaStreamDestination(); o.frequency.value = 200 + 100 * k; o.connect(d); o.start(); const m = new MediaRecorder(d.stream, { mimeType: 'audio/webm;codecs=opus' }), L = []; m.ondataavailable = e => L.push(e.data); m.start(); await new Promise(z => setTimeout(z, s * 1e3)); await new Promise(z => { m.onstop = z; m.stop(); }); let t = ''; new Uint8Array(await new Blob(L).arrayBuffer()).forEach(v => t += String.fromCharCode(v)); out[k] = btoa(t); })); return out; }, DUR);
  await p.close(); return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Buffer.from(v, 'base64')]));
}
async function run(b, origin, F, role, w, ios) {
  const T = `${role} ${w}${ios ? ' iPhone' : ''}: `, me = role === 'pro' ? PRO : CL0;
  const rows = [[1, PRO], [2, CL0], [3, PRO]].map(([i, s]) => ({ id: 500 + i, client_id: CL0, pro_id: PRO, sender: s, body: null, kind: 'audio', audio_path: `${CL0}/${PRO}/${i}.webm`, duration: DUR[i], transcript: null, created_at: new Date(Date.now() - (10 - i) * 6e4).toISOString(), read_at: new Date().toISOString() }));
  const p = await page(b, { role, w, h: w < 700 ? 844 : 900, mobile: w < 700, extra: () => ({ messages: rows }) }); p.setDefaultTimeout(8000); let wait = 0;
  await p.addInitScript(ios => { if (ios) Object.defineProperty(navigator, 'userAgent', { get: () => ios }); }, ios ? IOS : '');
  await p.route(/rest\/v1\/messages/, r => r.request().method() !== 'GET' ? r.fallback() : /read_at=is\.null|file_type=like/.test(r.request().url()) ? r.fulfill({ json: [] }) : r.fulfill({ json: /order=created_at\.desc/.test(r.request().url()) ? rows.slice().reverse() : rows }));
  await p.route(/storage\/v1\/object\/.*voice/, async r => { const m = r.request().url().match(/\/(\d)\.webm/); if (wait) await new Promise(z => setTimeout(z, wait)); return m ? r.fulfill({ body: F[m[1]], contentType: 'audio/webm' }) : r.fulfill({ status: 404, body: '' }); });
  await p.goto(`${origin}/#messaggi`); await p.waitForSelector('#chLi [data-p]', { state: 'attached' }); await p.waitForTimeout(1500);
  if (!await p.locator('.ch-au').first().isVisible().catch(() => false)) await p.locator(`#chLi [data-p="${role === 'pro' ? CL0 : PRO}"]`).first().click();
  await p.waitForSelector('.ch-au[data-id="503"]'); await p.waitForTimeout(500);
  const st = id => p.evaluate(id => { const a = document.querySelector(`.ch-au[data-id="${id}"]`), pl = a.querySelector('.ch-pl'), bar = a.querySelector('.ch-bar').getBoundingClientRect(); return { btn: !!pl && pl.getBoundingClientRect().width > 30, on: !!pl && pl.getAttribute('aria-label') === 'Pausa', pct: a.querySelector('.ch-bar i').getBoundingClientRect().width / bar.width * 100, t: a.querySelector('.ch-t').textContent, n: performance.now() }; }, id);
  const play = id => p.locator(`.ch-au[data-id="${id}"] .ch-pl`).click();
  const started = id => p.waitForFunction(id => { const i = document.querySelector(`.ch-au[data-id="${id}"] .ch-bar i`); return i && parseFloat(i.style.width) > 0; }, id, { timeout: 6000 }).then(() => true, () => false);
  const moves = async (id, dur, sp, lab) => { ok(await started(id), T + lab + ': parte'); const a = await st(id); await p.waitForTimeout(700); const z = await st(id); const want = (z.n - a.n) / 1000 * sp / dur * 100, got = z.pct - a.pct; ok(a.btn && z.btn && z.on, T + lab + ': il tasto resta e diventa Pausa', z); ok(Math.abs(got - want) < 9 && got > 0, T + lab + `: la barra avanza quanto la voce (${got.toFixed(0)}% su ${want.toFixed(0)}% attesi)`, { a, z }); };
  await play(502); await moves(502, 3, 1, 'vocale ricevuto'); if (w < 700) await p.screenshot({ path: `${OUT}/vocali-${role}-${w}${ios ? '-ios' : ''}.png` });
  await p.waitForFunction(() => document.querySelector('.ch-au[data-id="502"] .ch-pl').getAttribute('aria-label') === 'Ascolta', null, { timeout: 6000 }); let s = await st(502); ok(s.pct === 0 && s.t === '0:03', T + 'finito: barra all\'inizio e durata intera', s);
  await play(501); await moves(501, 5, 1, 'vocale inviato');
  await play(503); await moves(503, 4, 1, 'cambio mentre ne ascolto un altro'); s = await st(501); ok(!s.on && s.pct === 0 && s.btn, T + 'quello di prima si ferma e torna all\'inizio', s);
  await play(503); await p.waitForTimeout(300); const f = await st(503); await p.waitForTimeout(400); s = await st(503); ok(!s.on && s.pct === f.pct && s.pct > 0, T + 'pausa: la barra resta dov\'è', s);
  await play(503); await p.waitForTimeout(300); s = await st(503); ok(s.on && s.pct >= f.pct, T + 'riprende dal punto di pausa', s);
  for (let i = 0; i < 4; i++) await p.locator('.ch-au[data-id="502"] .ch-sp').click(); await play(502); await moves(502, 3, 2, 'riascolto a 2x');
  const bb = await p.locator('.ch-au[data-id="501"] .ch-bar').boundingBox(); await p.mouse.click(bb.x + bb.width * .5, bb.y + bb.height / 2 + 9); await p.waitForTimeout(350); s = await st(501); ok(s.on && s.pct > 48 && s.pct < 85, T + 'tocco a metà barra: parte da lì', s);
  await p.locator('.ch-au[data-id="501"] .ch-stop').click(); await p.waitForTimeout(200); s = await st(501); ok(!s.on && s.pct === 0 && s.btn, T + 'Ferma riporta all\'inizio', s);
  ok(await p.locator('.ch-au iframe').count() === 0, T + 'nessun riquadro video dentro i vocali');
  // rete lenta e tocchi veloci: vince l'ultimo scelto
  await p.reload(); await p.waitForSelector('#chLi [data-p]', { state: 'attached' }); await p.waitForTimeout(1500); if (!await p.locator('.ch-au').first().isVisible().catch(() => false)) await p.locator(`#chLi [data-p="${role === 'pro' ? CL0 : PRO}"]`).first().click(); await p.waitForSelector('.ch-au[data-id="503"]');
  wait = 700; await play(501); await p.waitForTimeout(150); await play(503); ok(await started(503), T + 'rete lenta, due tocchi: parte l\'ultimo scelto'); await p.waitForTimeout(700); s = await st(501); ok((await st(503)).on && !s.on && s.pct === 0, T + 'rete lenta: il primo non si sovrappone', s); wait = 0;
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs);
  if (role === 'pro') { // chat in finestra: lettore del browser con durata e barra vere, un vocale alla volta
    await p.evaluate(c => FCHAT.open(c, 'Alessandra Pallini'), CL0); await p.waitForSelector('.fcW .fcM'); await p.waitForTimeout(900);
    const B = p.locator('.fcW').getByRole('button', { name: /vocale/i }).first();
    if (await B.count()) { await B.click(); await p.waitForSelector('.fcW audio'); await p.waitForTimeout(1500); const x = await p.evaluate(() => { const a = document.querySelector('.fcW audio'); return { d: a.duration, t: a.currentTime, p: a.paused }; }); ok(isFinite(x.d) && x.d > 2 && x.t > .2 && !x.p, T + 'chat in finestra: durata nota e riproduzione avviata', x); ok(!(await st(503)).on, T + 'chat in finestra: l\'altro vocale va in pausa'); }
    else ok(false, T + 'chat in finestra: vocale non trovato', await p.locator('.fcW .fcM').innerHTML());
    // il video di un esercizio si apre ancora al tocco
    ok(await p.evaluate(() => { const d = document.createElement('div'); d.className = 'tr-vid'; d.innerHTML = '<button type="button" data-play="about:blank">v</button>'; document.body.appendChild(d); d.firstChild.click(); const r = !!d.querySelector('iframe'); d.remove(); return r; }), T + 'i video degli esercizi si aprono come prima'); }
  await p.context().close();
}
(async () => {
  const srv = await serve(8500 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const F = await record(b, origin);
  await Promise.all([['pro', 412], ['client', 390], ['client', 390, 1], ['pro', 1440]].map(a => run(b, origin, F, ...a).catch(e => ok(false, a.join(' ') + ': ' + e.message.slice(0, 1400)))));
  await b.close(); srv.close(); console.log(fail ? `ERR ${fail} errori` : 'Tutto ok'); process.exit(fail ? 1 : 0);
})();
