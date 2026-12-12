// Prova della voce di Quasar con dettatura e sintesi finte: node tools/quasar-test/voice.js
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../quasar'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8322);
// dettatura finta: window.__say(testo, finale) manda risultati all'ultimo riconoscitore avviato
const FAKE = () => {
  window.__recs = []; window.__spoken = [];
  class FR { constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.alive = false; this.res = []; }
    start() { this.alive = true; window.__recs.push(this); }
    stop() { if (!this.alive) return; this.alive = false; setTimeout(() => this.onend && this.onend(), 20); }
    abort() { this.alive = false; } }
  window.SpeechRecognition = FR; window.webkitSpeechRecognition = FR;
  window.__say = (txt, fin = true) => { const r = [...window.__recs].reverse().find(x => x.alive); if (!r) return false;
    if (fin) r.res = r.res.filter(x => x.isFinal); else r.res = r.res.filter(x => x.isFinal);
    r.res.push(Object.assign([{ transcript: txt }], { isFinal: fin })); r.onresult && r.onresult({ results: r.res }); return true; };
  window.__alive = () => window.__recs.filter(x => x.alive).length;
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  let cur = null;
  const SS = { getVoices: () => [{ lang: 'it-IT', name: 'Google italiano' }], speaking: false,
    speak(u) { window.__spoken.push(u.text); cur = u; this.speaking = true; u._t = setTimeout(() => { if (cur === u) { this.speaking = false; cur = null; u.onend && u.onend(); } }, u.text.trim() ? 1500 : 5); },
    cancel() { if (cur) clearTimeout(cur._t); cur = null; this.speaking = false; } };
  Object.defineProperty(window, 'speechSynthesis', { value: SS, configurable: true });
};
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fails++; };
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true], [820, 1180, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(FAKE);
    const calls = [];
    await ctx.route(/supabase\.co/, async r => { const u = new URL(r.request().url()); const body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      if (u.pathname.startsWith('/auth/v1/token')) return r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } } });
      if (u.pathname === '/functions/v1/coach-ai') { calls.push(body);
        if (body.action === 'prova_scenari') return r.fulfill({ json: { ok: true, scenari: [{ id: 'marco', nome: 'Marco', descrizione: 'Dorme poco.' }] } });
        await new Promise(x => setTimeout(x, 300));
        return r.fulfill({ json: { ok: true, status: 'applicata', risk: 'nessuno', testo: 'Risposta numero ' + calls.length + '. Partiamo dal sonno, che oggi pesa più del resto sul tuo recupero serale.', modello: 'gemma', dati_mancanti: [] } }); }
      if (u.pathname === '/rest/v1/ai_evals') return r.fulfill({ json: [] });
      return r.fulfill({ status: 404, json: {} }); });
    await p.goto('http://localhost:8322/'); await p.waitForTimeout(500);
    await p.fill('#le', 'd@example.com'); await p.fill('#lp', 'x'); await p.click('#lf button'); await p.waitForTimeout(700);
    const prova = () => calls.filter(c => c.action === 'prova');
    // nota vocale
    await p.click('#mic'); await p.waitForTimeout(200);
    ok(await p.locator('#rec').isVisible() && !(await p.locator('#ci').isVisible()), w + ' registrazione nota avviata');
    await p.evaluate(() => __say('la sera ho sempre', false)); await p.waitForTimeout(100);
    ok((await p.textContent('#recX')).includes('la sera'), w + ' testo dettato visibile mentre parli');
    await p.evaluate(() => __say('la sera ho sempre fame dopo il lavoro', true));
    // pausa: il riconoscitore si chiude da solo e deve ripartire continuando la nota
    await p.evaluate(() => { const r = __recs[__recs.length - 1]; r.alive = false; r.onend(); }); await p.waitForTimeout(100);
    await p.evaluate(() => __say('e mangio dolci', true));
    await p.screenshot({ path: `${OUT}/v-${w}-nota.png` });
    await p.click('#send'); await p.waitForTimeout(900);
    ok(prova()[0] && prova()[0].messaggio === 'la sera ho sempre fame dopo il lavoro e mangio dolci', w + ' nota inviata intera dopo la pausa: ' + (prova()[0] || {}).messaggio);
    ok((await p.locator('.m.u .vn').count()) === 1, w + ' bolla segnata come nota vocale');
    ok((await p.locator('.m.a .say').count()) === 1, w + ' tasto Ascolta sulla risposta');
    await p.locator('.m.a .say').last().click(); await p.waitForTimeout(50);
    ok((await p.evaluate(() => __spoken.join(' '))).includes('Partiamo dal sonno'), w + ' Ascolta legge la risposta');
    await p.locator('.m.a .say').last().click();
    // annulla nota
    await p.click('#mic'); await p.evaluate(() => __say('questa non va', true)); await p.click('#recCancel'); await p.waitForTimeout(300);
    ok(prova().length === 1 && await p.locator('#ci').isVisible(), w + ' nota annullata non inviata');
    // conversazione
    await p.click('#talk'); await p.waitForTimeout(150);
    ok(/Eccomi/.test(await p.textContent('#vcT')), w + ' saluto breve all\'apertura');
    await p.waitForFunction(() => document.getElementById('vcS').textContent === 'Ti ascolto', null, { timeout: 5000 }).catch(() => {});
    ok(await p.locator('#vc').isVisible() && (await p.textContent('#vcS')) === 'Ti ascolto', w + ' conversazione aperta in ascolto');
    await p.evaluate(() => __say('domani ho una cena di lavoro', true)); await p.waitForTimeout(1900);
    ok(prova()[1] && prova()[1].messaggio === 'domani ho una cena di lavoro' && prova()[1].storia.length === 2, w + ' frase inviata dopo la pausa, con la storia');
    await p.waitForTimeout(500);
    ok((await p.textContent('#vcS')) === 'Quasar parla', w + ' risponde a voce');
    await p.screenshot({ path: `${OUT}/v-${w}-conv.png` });
    // eco della propria voce: non deve interrompere
    await p.evaluate(() => __say('partiamo dal sonno', false)); await p.waitForTimeout(100);
    ok((await p.textContent('#vcS')) === 'Quasar parla', w + ' la sua eco non lo interrompe');
    // interruzione vera
    await p.evaluate(() => __say('aspetta ma io non dormo male', false)); await p.waitForTimeout(150);
    ok((await p.textContent('#vcS')) === 'Ti ascolto' && !(await p.evaluate(() => speechSynthesis.speaking)), w + ' si zittisce appena parli');
    await p.evaluate(() => __say('in realtà dormo bene ma tardi', true)); await p.waitForTimeout(2000);
    ok(prova()[2] && /dormo bene/.test(prova()[2].messaggio), w + ' dopo l\'interruzione ascolta la nuova frase');
    // fine giro: torna ad ascoltare
    await p.waitForTimeout(2200);
    ok((await p.textContent('#vcS')) === 'Ti ascolto' && (await p.evaluate(() => __alive())) >= 1, w + ' finita la risposta torna ad ascoltare');
    await p.click('#vcEnd'); await p.waitForTimeout(100);
    ok(!(await p.locator('#vc').isVisible()) && (await p.evaluate(() => __alive())) === 0, w + ' chiusa: microfono spento');
    ok(errs.length === 0, w + ' nessun errore JS ' + errs.join(' | '));
    await ctx.close(); }
  // browser senza dettatura (Firefox)
  const ctx = await b.newContext(); const p = await ctx.newPage(); await p.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await ctx.route(/supabase\.co/, r => { const u = new URL(r.request().url()); if (u.pathname.startsWith('/auth')) return r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600 } }); if (u.pathname.includes('coach-ai')) return r.fulfill({ json: { ok: true, scenari: [] } }); return r.fulfill({ json: [] }); });
  await p.goto('http://localhost:8322/'); await p.fill('#le', 'd@example.com'); await p.fill('#lp', 'x'); await p.click('#lf button'); await p.waitForTimeout(600);
  await p.click('#mic'); await p.waitForTimeout(100); ok((await p.textContent('#toast')).includes('Chrome'), 'senza dettatura: messaggio chiaro');
  await b.close(); srv.close(); console.log(fails ? fails + ' FALLITI' : 'tutto ok'); process.exit(fails ? 1 : 0); })();
