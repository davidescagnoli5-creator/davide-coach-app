// Prova della voce dal vivo con microfono finto (file WAV) e risposta in streaming finta: node tools/quasar-test/live.js /tmp/qt/voce.wav
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../quasar'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const WAV = process.argv[2] || '/tmp/qt/voce.wav';
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f) || p.startsWith('/api')) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8326);
const FAKE = () => {
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  let cur = null;
  const SS = { getVoices: () => [{ lang: 'it-IT', name: 'Google italiano' }, { lang: 'it-IT', name: 'Microsoft Elsa Online (Natural)' }, { lang: 'en-US', name: 'Samantha' }], speaking: false,
    speak(u) { window.__spoken.push({ text: u.text, rate: u.rate, pitch: u.pitch, voice: u.voice && u.voice.name, t: Date.now() }); cur = u; u._t = setTimeout(() => { if (cur === u) { cur = null; u.onend && u.onend(); } }, u.text.trim() ? 600 : 5); },
    cancel() { if (cur) clearTimeout(cur._t); cur = null; }, addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: SS, configurable: true });
  delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
};
const sse = evs => evs.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-audio-capture=' + WAV, '--autoplay-policy=no-user-gesture-required'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fails++; };
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    console.log('— ' + w + 'px');
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, permissions: ['microphone'] });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(FAKE);
    const lives = []; let t0 = 0;
    await ctx.route('**/api/coach?live=1', async r => { const body = JSON.parse(r.request().postData()); lives.push({ ...body, at: Date.now() });
      if (body.testo && /dovevi/.test(body.testo)) return r.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse([{ t: 'heard', text: body.testo }, { t: 'coach', tipo: 'correzione', regola: 'Fai una domanda alla volta.', risposta: 'Ok, una domanda alla volta.', rifai: true, saved: true, testo: body.testo }, { t: 'redo', testo: 'Stasera ho fame' }, { t: 'risk', risk: 'nessuno' }, { t: 'd', x: 'Capito. ' }, { t: 'd', x: 'Cosa ceni di solito?' }, { t: 'end', text: 'Capito. Cosa ceni di solito?', model: 'gemma-4' }]) });
      return r.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse([{ t: 'heard', text: body.testo || 'Stasera ho fame e sono stanco' }, { t: 'risk', risk: 'nessuno' }, { t: 'd', x: 'Ti capisco, ' }, { t: 'd', x: 'la sera la fame sale. ' }, { t: 'd', x: 'Cosa hai mangiato a pranzo?' }, { t: 'end', text: 'Ti capisco, la sera la fame sale. Cosa hai mangiato a pranzo?', model: 'gemma-4' }]) }); });
    await ctx.route(/supabase\.co/, async r => { const u = new URL(r.request().url());
      if (u.pathname.startsWith('/auth/v1/token')) return r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u2' } } });
      if (u.pathname === '/rest/v1/profiles') return r.fulfill({ json: [{ role: 'pro', is_owner: false }] });
      if (u.pathname === '/functions/v1/coach-ai') return r.fulfill({ status: 403, json: { error: 'solo il titolare' } });
      return r.fulfill({ json: [] }); });
    await p.goto('http://localhost:8326/'); await p.waitForTimeout(400);
    await p.fill('#le', 'pro@example.com'); await p.fill('#lp', 'x'); await p.click('#lf button'); await p.waitForTimeout(700);
    ok((await p.$$eval('#scn option', o => o.length)) === 5, 'professionista: 5 clienti di prova senza la funzione del titolare');
    await p.click('#talk'); t0 = Date.now();
    const labels = new Set(); const iv = setInterval(async () => { try { labels.add(await p.textContent('#vcS')); } catch (e) {} }, 80);
    await p.waitForFunction(() => window.__spoken.some(s => /pranzo/.test(s.text)), null, { timeout: 15000 }).catch(() => {});
    clearInterval(iv);
    const sp = await p.evaluate(() => __spoken.map(s => s.text));
    ok(lives.length === 1 && lives[0].audio && lives[0].voce === true, 'una sola richiesta con l\'audio della frase');
    if (lives[0]) { const buf = Buffer.from(lives[0].audio, 'base64'); const dur = (buf.length - 44) / 32000;
      ok(buf.toString('ascii', 0, 4) === 'RIFF' && buf.readUInt32LE(24) === 16000, 'WAV 16 kHz valido');
      ok(dur > 1.3 && dur < 3.2, 'durata registrata ' + dur.toFixed(2) + ' s (frase 1,4 s + inizio + pausa)'); fs.writeFileSync(path.join(OUT, 'mic-' + w + '.wav'), buf);
      console.log('    risposta richiesta a ' + ((lives[0].at - t0) / 1000).toFixed(2) + ' s dall\'apertura (voce finta inizia a 3,0 s e dura 1,4 s)'); }
    ok(sp.includes('Ti capisco, la sera la fame sale.') && sp.includes('Cosa hai mangiato a pranzo?'), 'risposta letta frase per frase: ' + JSON.stringify(sp));
    ok(![...labels].some(l => /penso/i.test(l)), 'nessun "Ci penso": ' + JSON.stringify([...labels]));
    ok((await p.$$eval('#msgs .m.u', x => x.map(e => e.textContent))).some(t => /Stasera ho fame/.test(t)), 'in chat la frase capita');
    ok((await p.$$eval('#msgs .m.a .tx', x => x.map(e => e.textContent))).some(t => /pranzo\?$/.test(t)), 'in chat la risposta intera');
    await p.screenshot({ path: path.join(OUT, 'live-' + w + '.png') });
    // impostazioni voce
    await p.click('#vc .btn.ghost.sm:not([data-chi])'); await p.waitForTimeout(200);
    ok(await p.isVisible('#vset'), 'pannello Voce di Quasar aperto');
    const opts = await p.$$eval('#vset [data-v=voice] option', o => o.map(x => x.textContent));
    ok(opts.length === 4 && opts.some(t => /Elsa/.test(t)), 'voci elencate: ' + opts.join(' | '));
    await p.click('#vset [data-p=calda]'); await p.waitForTimeout(150);
    await p.selectOption('#vset [data-v=voice]', 'Microsoft Elsa Online (Natural)'); await p.waitForTimeout(150);
    const last = await p.evaluate(() => __spoken[__spoken.length - 1]);
    ok(last.rate === 0.96 && last.pitch === 0.86 && last.voice === 'Microsoft Elsa Online (Natural)', 'prova con voce scelta, velocità e tono: ' + JSON.stringify(last));
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('quasar-voce')));
    ok(saved.preset === 'calda' && saved.voice === 'Microsoft Elsa Online (Natural)', 'impostazioni salvate sul dispositivo');
    await p.screenshot({ path: path.join(OUT, 'voce-' + w + '.png') });
    await p.click('#vset [data-v=x]'); await p.click('#vcEnd'); await p.waitForTimeout(200);
    // chat scritta del professionista: stessa via dal vivo, correzione e risposta rifatta
    await p.fill('#ci', 'no, dovevi fare una domanda sola'); await p.click('#send'); await p.waitForTimeout(500);
    const l2 = lives[lives.length - 1]; ok(l2.testo && l2.voce === false && l2.storia.length === 2, 'chat scritta: testo, storia di 2 turni');
    ok(await p.$eval('#msgs', m => /regola salvata e attiva/.test(m.textContent) && /Risposta rifatta/.test(m.textContent) && /Cosa ceni di solito\?/.test(m.textContent)), 'correzione salvata e risposta rifatta');
    await p.screenshot({ path: path.join(OUT, 'chat-' + w + '.png') });
    ok(!errs.length, 'nessun errore JS ' + errs.join(' ; '));
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(fails ? fails + ' errori' : 'tutto ok'); process.exit(fails ? 1 : 0);
})();
