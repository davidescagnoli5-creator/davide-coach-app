// Prova della voce di Quasar con dettatura e sintesi finte: node tools/quasar-test/foto.js
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../quasar'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8324);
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
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(FAKE);
    const calls = []; let fotoReq = null;
    await ctx.route('**/api/foto', async r => { fotoReq = { auth: r.request().headers().authorization, body: JSON.parse(r.request().postData()) }; await new Promise(x => setTimeout(x, 300));
      r.fulfill({ json: { ok: true, e_cibo: true, piatto: 'Carbonara al ristorante', alimenti: [{ nome: 'Spaghetti', porzione: '120 g crudi circa', kcal: 430 }, { nome: 'Guanciale e uovo', porzione: '', kcal: 350 }], kcal_stima: 780, kcal_min: 650, kcal_max: 950, proteine_g: 30, carboidrati_g: 90, grassi_g: 32, affidabilita: 'media', dubbi: 'quantità di pecorino e grasso', modello: 'google/gemini-2.5-flash' } }); });
    await ctx.route(/supabase\.co/, async r => { const u = new URL(r.request().url()); const body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      if (u.pathname.startsWith('/auth/v1/token')) return r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } } });
      if (u.pathname === '/functions/v1/coach-ai') { calls.push(body);
        if (body.action === 'prova_scenari') return r.fulfill({ json: { ok: true, scenari: [{ id: 'marco', nome: 'Marco', descrizione: 'Dorme poco.' }] } });
        return r.fulfill({ json: { ok: true, status: 'applicata', risk: 'nessuno', testo: 'Dalla foto stimo circa 780 kcal. C\'era olio?', modello: 'gemma', dati_mancanti: [] } }); }
      return r.fulfill({ json: [] }); });
    await p.goto('http://localhost:8324/'); await p.waitForTimeout(500);
    await p.fill('#le', 'd@example.com'); await p.fill('#lp', 'x'); await p.click('#lf button'); await p.waitForTimeout(700);
    await p.fill('#ci', 'cena fuori con amici');
    await p.setInputFiles('#camIn', path.join(ROOT, 'icons/icon-512.png')); await p.waitForTimeout(1500);
    ok(fotoReq && fotoReq.auth === 'Bearer x' && fotoReq.body.image.length > 1000 && fotoReq.body.nota === 'cena fuori con amici', w + ' foto ridotta e inviata con la nota');
    ok((await p.locator('.m.u .ph').count()) === 1 && (await p.locator('.m.u .est').innerText()).includes('780 kcal'), w + ' stima mostrata sotto la foto');
    const pr = calls.filter(c => c.action === 'prova');
    ok(pr.length === 1 && /Foto del pasto: Carbonara/.test(pr[0].messaggio) && /circa 780 kcal, tra 650 e 950/.test(pr[0].messaggio), w + ' Quasar riceve la stima nel messaggio');
    ok((await p.locator('.m.u').count()) === 1, w + ' niente bolla doppia');
    await p.fill('#ci', 'sì, parecchio olio'); await p.click('#send'); await p.waitForTimeout(500);
    ok(calls.filter(c => c.action === 'prova')[1].storia[0].text.includes('780'), w + ' la stima resta nella conversazione');
    await p.screenshot({ path: `${OUT}/f-${w}.png` });
    ok(errs.length === 0, w + ' nessun errore JS ' + errs.join(' | '));
    await ctx.close(); }
  await b.close(); srv.close(); console.log(fails ? fails + ' FALLITI' : 'tutto ok'); process.exit(fails ? 1 : 0); })();
