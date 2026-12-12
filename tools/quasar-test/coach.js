// Prova della voce di Quasar con dettatura e sintesi finte: node tools/quasar-test/coach.js
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../quasar'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8323);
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
    const calls = []; let evals = 0;
    await ctx.route('**/api/coach', async r => { const body = JSON.parse(r.request().postData()); calls.push({ ...body, action: 'prova_coach' }); await new Promise(x => setTimeout(x, 300));
      if (/perch/i.test(body.messaggio)) return r.fulfill({ json: { ok: true, tipo: 'domanda', regola: '', risposta: 'Ho parlato di proteine perché non ho il diario della cena.', rifai: false, id: null } });
      evals++; return r.fulfill({ json: { ok: true, tipo: 'correzione', regola: 'Prima di consigliare, chiedi cosa mangia a cena.', risposta: 'Giusto, prima chiedo cosa mangia.', rifai: body.storia.length > 0, id: 'e' + evals } }); });
    await ctx.route(/supabase\.co/, async r => { const u = new URL(r.request().url()); const body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      if (u.pathname.startsWith('/auth/v1/token')) return r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } } });
      if (u.pathname === '/functions/v1/coach-ai') { calls.push(body);
        if (body.action === 'prova_scenari') return r.fulfill({ json: { ok: true, scenari: [{ id: 'marco', nome: 'Marco', descrizione: 'Dorme poco.' }] } });
        await new Promise(x => setTimeout(x, 300));
        if (body.action === 'prova_coach') {
          if (/perch/i.test(body.messaggio)) return r.fulfill({ json: { ok: true, tipo: 'domanda', regola: '', risposta: 'Ho parlato di proteine perché non ho il diario della cena.', rifai: false, id: null } });
          evals++; return r.fulfill({ json: { ok: true, tipo: 'correzione', regola: 'Prima di consigliare, chiedi cosa mangia a cena.', risposta: 'Giusto, prima chiedo cosa mangia.', rifai: body.storia.length > 0, id: 'e' + evals } }); }
        const n = calls.filter(c => c.action === 'prova').length;
        return r.fulfill({ json: { ok: true, status: 'applicata', risk: 'nessuno', testo: n === 1 ? 'Aumenta le proteine a pranzo.' : 'Cosa mangi di solito a cena?', modello: 'gemma', dati_mancanti: [] } }); }
      if (u.pathname === '/rest/v1/ai_evals') return r.fulfill({ json: Array.from({ length: evals }, (_, i) => ({ id: 'e' + i, title: 't', expected: { correzione: 'Prima di consigliare, chiedi cosa mangia a cena.' }, active: true, created_at: new Date().toISOString() })) });
      return r.fulfill({ status: 404, json: {} }); });
    await p.goto('http://localhost:8323/'); await p.waitForTimeout(500);
    await p.fill('#le', 'd@example.com'); await p.fill('#lp', 'x'); await p.click('#lf button'); await p.waitForTimeout(700);
    const of = a => calls.filter(c => c.action === a);
    // conversazione a voce: cliente, poi correzione detta a voce, poi risposta rifatta
    await p.click('#talk'); await p.waitForTimeout(200);
    await p.evaluate(() => __say('la sera ho sempre fame', true)); await p.waitForTimeout(2000);
    ok(of('prova').length === 1, w + ' messaggio da cliente a voce');
    await p.waitForTimeout(1700); // finisce di parlare
    await p.evaluate(() => __say('Quasar, no: prima dovevi chiedergli cosa mangia a cena', true)); await p.waitForTimeout(2000);
    const c1 = of('prova_coach')[0];
    ok(c1 && c1.fonte === 'voce' && c1.storia.length === 2 && /cosa mangia/.test(c1.messaggio), w + ' correzione a voce inviata come coach, con la conversazione');
    ok((await p.evaluate(() => __spoken.join(' | '))).includes('Giusto, prima chiedo'), w + ' conferma la correzione a voce ' + await p.evaluate(() => __spoken.join(' | ')) + ' / ' + await p.textContent('#vcS'));
    await p.waitForTimeout(2200);
    const p2 = of('prova')[1];
    ok(p2 && p2.messaggio === 'la sera ho sempre fame' && p2.storia.length === 0, w + ' rifà la risposta all\'ultimo messaggio del cliente');
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => __spoken.join(' | '))).includes('Cosa mangi di solito a cena?'), w + ' legge la risposta rifatta');
    ok(await p.locator('.m.a.old').count() === 1 && await p.locator('.vn.re').count() === 1, w + ' vecchia risposta segnata, nuova evidenziata');
    ok((await p.textContent('#nN')) === '1', w + ' contatore correzioni aggiornato');
    await p.waitForTimeout(1800);
    // passaggio a coach a voce e domanda
    await p.evaluate(() => __say('modalità coach', true)); await p.waitForTimeout(1900);
    ok(await p.locator('#vc [data-chi="coach"][aria-pressed="true"]').count() === 1, w + ' "modalità coach" a voce cambia modalità');
    await p.waitForTimeout(1700);
    await p.evaluate(() => __say('perché prima avevi parlato di proteine', true)); await p.waitForTimeout(2000);
    ok(of('prova_coach').length === 2 && of('prova').length === 2, w + ' in modalità coach la domanda va a Quasar, non al cliente');
    await p.screenshot({ path: `${OUT}/c-${w}-voce.png` });
    await p.waitForTimeout(2000);
    await p.evaluate(() => __say('torno cliente', true)); await p.waitForTimeout(1900);
    ok(await p.locator('#vc [data-chi="cliente"][aria-pressed="true"]').count() === 1, w + ' "torno cliente" riprende la simulazione');
    await p.click('#vcEnd');
    // in chat scritta: tasto Coach
    await p.click('.chi:not(#vc .chi) [data-chi="coach"]'); await p.fill('#ci', 'Usa frasi più corte'); await p.click('#send'); await p.waitForTimeout(1500);
    ok(of('prova_coach').length === 3 && of('prova_coach')[2].fonte === 'chat', w + ' correzione scritta in modalità coach');
    await p.click('.chi:not(#vc .chi) [data-chi="cliente"]'); await p.fill('#ci', 'ok grazie'); await p.click('#send'); await p.waitForTimeout(900);
    ok(of('prova').at(-1).messaggio === 'ok grazie', w + ' tornato cliente nella chat scritta');
    await p.screenshot({ path: `${OUT}/c-${w}-chat.png` });
    ok(errs.length === 0, w + ' nessun errore JS ' + errs.join(' | '));
    await ctx.close(); }
  await b.close(); srv.close(); console.log(fails ? fails + ' FALLITI' : 'tutto ok'); process.exit(fails ? 1 : 0); })();
