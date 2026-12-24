// Finestra d'invio di un piano (r306): quando arrivano i dati del cliente la finestra si ridisegna;
// se succede mentre il dito è su «Invia», il tocco non deve andare perso. node tools/screens/invio-tocco.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => { const srv = await serve(9300 + Math.floor(Math.random() * 90)); const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1440, h: 900 }); const sent = []; let free = null, hold = false;
  await p.context().route(/\/rest\/v1\/(meal_plans|messages)(\?|$)/, async r => {
    if (r.request().method() === 'POST') { sent.push(r.request().postDataJSON()); return r.fulfill({ status: 201, json: [] }); }
    if (hold && /select=client_id/.test(r.request().url())) await new Promise(k => { free = k; });
    return r.fallback(); });
  await p.goto(`http://localhost:${srv.address().port}/#dashboard`); await p.waitForFunction(() => window.PLANMSG && window.DC && DC.me && (DC.prof || {}).role === 'pro', null, { timeout: 30000 }); await p.waitForTimeout(3000);
  hold = true; await p.evaluate(() => { PLANMSG.compose({ cid: '00000000-0000-4000-8000-000000000100', cname: 'Anna Prova', kinds: ['meal'] }); });
  await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(400); await p.fill('#pmT', 'Nuovo piano pronto.');
  const bb = await p.locator('#pmS').boundingBox(); await p.mouse.move(bb.x + 8, bb.y + 8); await p.mouse.down();
  ok(!!free, 'i dati del cliente sono ancora in arrivo mentre si preme Invia'); if (free) free(); hold = false; await p.waitForTimeout(1200); await p.mouse.up(); await p.waitForTimeout(1500);
  ok(sent.filter(x => /plan\//.test(x.file_type || '')).length === 1, 'il tocco su Invia vale anche se la finestra si aggiorna nel frattempo', sent);
  ok(!await p.locator('.pmOv #pmS').count(), 'la finestra si chiude dopo l\'invio');
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.message); process.exit(1); });
