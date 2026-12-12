// Prova della voce di Quasar con dettatura e sintesi finte: node tools/quasar-test/natural.js
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../quasar'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8325);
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
  // microfono finto per la misura del volume: window.__level = livello attuale
  window.__level = 0.005; window.__gum = 0;
  navigator.mediaDevices.getUserMedia = async () => { window.__gum++; return { getTracks: () => [{ stop() {} }] }; };
  window.AudioContext = class { constructor() { this.state = 'running'; } createAnalyser() { return { fftSize: 512, getFloatTimeDomainData(b) { for (let i = 0; i < b.length; i++) b[i] = (i % 2 ? 1 : -1) * window.__level; } }; }
    createMediaStreamSource() { return { connect() {} }; } resume() { return Promise.resolve(); } close() {} };
};
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fails++; };
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(FAKE);
    const calls = []; let slow = 300;
    await ctx.route('**/api/coach', async r => { const body = JSON.parse(r.request().postData()); calls.push({ ...body, action: 'coach' }); await new Promise(x => setTimeout(x, 300));
      if (/aiutare/.test(body.messaggio)) return r.fulfill({ json: { ok: true, tipo: 'cliente', regola: '', risposta: '', rifai: false } });
      if (/dirmelo tu/.test(body.messaggio) && !body.forza) return r.fulfill({ json: { ok: true, tipo: 'ambiguo', regola: '', risposta: 'Era una correzione per me o parla il cliente?', rifai: false } });
      return r.fulfill({ json: { ok: true, tipo: 'correzione', regola: 'Fai una domanda alla volta.', risposta: 'Ok, una domanda alla volta.', rifai: body.storia.length > 0, id: 'e1' } }); });
    await ctx.route(/supabase\.co/, async r => { const u = new URL(r.request().url()); const body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      if (u.pathname.startsWith('/auth/v1/token')) return r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } } });
      if (u.pathname === '/functions/v1/coach-ai') { calls.push(body);
        if (body.action === 'prova_scenari') return r.fulfill({ json: { ok: true, scenari: [{ id: 'marco', nome: 'Marco', descrizione: 'Dorme poco.' }] } });
        await new Promise(x => setTimeout(x, slow));
        return r.fulfill({ json: { ok: true, status: 'applicata', risk: 'nessuno', testo: 'Risposta ' + calls.filter(c => c.action === 'prova').length + ': ti capisco, partiamo dalla cena. Cosa mangi di solito la sera?', modello: 'gemma', dati_mancanti: [] } }); }
      return r.fulfill({ json: [] }); });
    await p.goto('http://localhost:8325/'); await p.waitForTimeout(500);
    await p.fill('#le', 'd@example.com'); await p.fill('#lp', 'x'); await p.click('#lf button'); await p.waitForTimeout(700);
    const of = a => calls.filter(c => c.action === a); const st = () => p.textContent('#vcS'); const sp = () => p.evaluate(() => __spoken.join(' | '));
    await p.click('#talk'); await p.waitForTimeout(200);
    // pausa naturale: a metà frase ("e") aspetta di più
    await p.evaluate(() => __say('la sera ho fame e', true)); await p.waitForTimeout(1500);
    ok(of('prova').length === 0 && (await st()) === 'Ti ascolto', w + ' frase a metà: aspetta senza rispondere');
    // riprende a parlare mentre pensa: annulla e unisce
    await p.evaluate(() => __say('anche di notte', true)); slow = 1500; await p.waitForTimeout(1700);
    ok(of('prova').length === 1 && (await st()) === 'Ci penso…', w + ' dopo la pausa pensa');
    ok(of('prova').length >= 1, w + ' messaggio inoltrato a Quasar dopo la pausa');
    await p.evaluate(() => __say('soprattutto dopo cena', false)); await p.waitForTimeout(150);
    ok((await st()) === 'Ti ascolto' && (await p.locator('#msgs .typing').count()) === 0, w + ' riprendi a parlare mentre pensa: cede la parola');
    await p.evaluate(() => __say('soprattutto dopo cena', true)); slow = 300; await p.waitForTimeout(2100);
    ok(of('prova').length === 2 && of('prova')[1].messaggio === 'la sera ho fame e anche di notte soprattutto dopo cena', w + ' unisce le frasi in un solo turno: ' + (of('prova')[1] || {}).messaggio);
    ok((await p.locator('#msgs .m.a:not(.co)').count()) === 1 + 1 /*benvenuto*/ - 0 && (await p.locator('#msgs .m.u').count()) === 1, w + ' la risposta annullata non resta in chat');
    // interruzione con il volume del microfono (solo PC)
    if (!mobile) { for (let i = 0; i < 20 && (await st()) !== 'Quasar parla'; i++) await p.waitForTimeout(100); ok((await st()) === 'Quasar parla', w + ' sta parlando ' + (await st()) + ' ' + (await sp()));
      await p.evaluate(() => { window.__level = 0.25; }); await p.waitForTimeout(350);
      ok((await st()) === 'Ti ascolto' && !(await p.evaluate(() => speechSynthesis.speaking)), w + ' voce rilevata dal microfono: tace subito');
      await p.evaluate(() => { window.__level = 0.005; }); }
    else ok((await p.evaluate(() => __gum)) === 0, w + ' su telefono niente misura del volume (solo dettatura)');
    await p.waitForTimeout(2500);
    // correzione implicita (senza "Quasar"/"Correzione")
    const before = of('prova').length;
    await p.evaluate(() => __say('no devi fare una domanda alla volta', true)); await p.waitForTimeout(1900);
    const c1 = of('coach')[0]; ok(c1 && !c1.forza && c1.fonte === 'voce', w + ' correzione implicita riconosciuta e mandata a Quasar');
    ok((await sp()).includes('Ok, una domanda alla volta.'), w + ' conferma in una frase');
    await p.waitForTimeout(2200); ok(of('prova').length === before + 1, w + ' rifà subito la risposta');
    await p.waitForTimeout(2200);
    // "devi" detto dal cliente: Quasar capisce che è il cliente
    await p.evaluate(() => __say('mi devi aiutare con la cena', true)); await p.waitForTimeout(2600);
    ok(of('coach').at(-1).messaggio === 'mi devi aiutare con la cena' && of('prova').at(-1).messaggio === 'mi devi aiutare con la cena', w + ' "devi" del cliente: risponde al cliente');
    await p.waitForTimeout(2200);
    // ambiguo: chiede in mezza frase, poi procede
    await p.evaluate(() => __say('non lo so dovresti dirmelo tu', true)); await p.waitForTimeout(1900);
    ok((await sp()).includes('Era una correzione per me o parla il cliente?'), w + ' ambiguo: chiede in mezza frase');
    await p.waitForTimeout(1600);
    await p.evaluate(() => __say('correzione', true)); await p.waitForTimeout(1900);
    ok(of('coach').at(-1).forza === 'coach' && of('coach').at(-1).messaggio === 'non lo so dovresti dirmelo tu', w + ' risposto "correzione": procede come correzione');
    await p.click('#vcEnd');
    // nuovo invio o scrittura mentre legge: tace
    await p.locator('.m.a .say').last().click(); await p.waitForTimeout(100); await p.fill('#ci', 'x');
    ok(!(await p.evaluate(() => speechSynthesis.speaking)), w + ' scrivere nella chat ferma la lettura');
    ok(errs.length === 0, w + ' nessun errore JS ' + errs.join(' | '));
    await ctx.close(); }
  await b.close(); srv.close(); console.log(fails ? fails + ' FALLITI' : 'tutto ok'); process.exit(fails ? 1 : 0); })();
