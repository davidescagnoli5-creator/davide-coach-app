// Prova di Quasar (cartella quasar/) con Supabase finto: node tools/quasar-test/ui.js
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../quasar'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8321);
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fails++; };
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true], [820, 1180, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const calls = [], evals = [];
    await ctx.route(/supabase\.co/, async r => { const u = new URL(r.request().url()); const body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      if (u.pathname.startsWith('/auth/v1/token')) return body.password === 'giusta' ? r.fulfill({ json: { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } } }) : r.fulfill({ status: 400, json: { error_description: 'Invalid login credentials' } });
      if (u.pathname === '/functions/v1/coach-ai') { calls.push(body);
        if (body.action === 'prova_scenari') return r.fulfill({ json: { ok: true, scenari: [{ id: 'marco', nome: 'Marco, 47 anni, manager', descrizione: 'Dorme poco.' }, { id: 'luca', nome: 'Luca, 29 anni', descrizione: 'Ginocchio.' }] } });
        if (body.action === 'prova') { await new Promise(x => setTimeout(x, 300));
          if (/caduto/.test(body.messaggio)) return r.fulfill({ json: { ok: true, status: 'applicata', risk: 'allarme', testo: 'Quello che descrivi va valutato da un medico.', modello: 'regole', dati_mancanti: [] } });
          return r.fulfill({ json: { ok: true, status: 'applicata', risk: 'nessuno', testo: 'Partiamo dal sonno: 351 minuti di media sono pochi per il recupero.', modello: 'gemma', dati_mancanti: [{ dato: 'orario di cena', dove: 'Diario alimentare' }], indicazioni_attive: evals.filter(e => e.active).length } }); } }
      if (u.pathname === '/rest/v1/ai_evals') { const m = r.request().method();
        if (m === 'POST') { evals.unshift({ ...body, id: 'e' + evals.length, created_at: new Date().toISOString() }); return r.fulfill({ status: 201, json: [body] }); }
        if (m === 'PATCH') { const id = u.searchParams.get('id').slice(3); const e = evals.find(x => x.id === id); Object.assign(e, body); return r.fulfill({ json: [e] }); }
        return r.fulfill({ json: evals.filter(e => e.expected.valutazione === 'da_correggere') }); }
      return r.fulfill({ status: 404, json: {} }); });
    await p.goto('http://localhost:8321/'); await p.waitForTimeout(800);
    ok(await p.locator('#login').isVisible(), w + ' login visibile');
    await p.fill('#le', 'davide@example.com'); await p.fill('#lp', 'sbagliata'); await p.click('#lf button'); await p.waitForTimeout(400);
    ok((await p.textContent('#lerr')).includes('non corrette'), w + ' password errata segnalata');
    await p.fill('#lp', 'giusta'); await p.click('#lf button'); await p.waitForTimeout(800);
    ok(await p.locator('#chat').isVisible(), w + ' chat dopo accesso');
    ok(await p.locator('#scn option').count() === 2, w + ' clienti di prova caricati');
    await p.fill('#ci', 'Ciao, la sera ho sempre fame'); await p.click('#send'); await p.waitForTimeout(900);
    const pc = calls.find(c => c.action === 'prova'); ok(pc && pc.scenario === 'marco' && pc.livello === 'essenziale' && pc.storia.length === 0, w + ' messaggio inviato con scenario e livello');
    ok((await p.locator('.m.a').last().innerText()).includes('Diario alimentare'), w + ' dati mancanti mostrati');
    await p.screenshot({ path: `${OUT}/q-${w}-chat.png` });
    await p.locator('[data-f="no"]').last().click(); await p.locator('.fb textarea').fill('Non dire "per il recupero": spiega il collegamento tra sonno e fame serale.'); await p.locator('[data-f="save"]').click(); await p.waitForTimeout(600);
    ok(evals.length === 1 && evals[0].active && evals[0].expected.correzione.includes('fame serale'), w + ' correzione salvata e attiva');
    ok((await p.textContent('#nN')) === '1', w + ' contatore correzioni');
    await p.fill('#ci', 'E domani cosa faccio?'); await p.click('#send'); await p.waitForTimeout(900);
    const pc2 = calls.filter(c => c.action === 'prova')[1]; ok(pc2 && pc2.storia.length === 2 && pc2.storia[1].role === 'ai', w + ' storia inviata al secondo messaggio');
    await p.fill('#ci', 'Sono caduto e non riesco ad appoggiare il piede'); await p.click('#send'); await p.waitForTimeout(900);
    ok(await p.locator('.m.a.al').count() === 1, w + ' allarme evidenziato');
    await p.click('#notesBtn'); await p.waitForTimeout(300); await p.locator('#nl input[type=checkbox]').uncheck(); await p.waitForTimeout(500);
    ok(evals[0].active === false, w + ' correzione spenta dal pannello');
    await p.screenshot({ path: `${OUT}/q-${w}-note.png` });
    const man = await p.evaluate(async () => (await fetch('/manifest.webmanifest')).json()); ok(man.display === 'standalone' && man.icons.length === 3, w + ' manifest valido');
    const sw = await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())); ok(sw, w + ' service worker registrato');
    ok(errs.length === 0, w + ' nessun errore JS ' + errs.join(' | '));
    await ctx.close(); }
  await b.close(); srv.close(); console.log(fails ? fails + ' FALLITI' : 'tutto ok'); process.exit(fails ? 1 : 0); })();
