// Nomi cliccabili (cnlink.js) e chat flottanti (fchat.js) con Supabase finto: node tools/screens/fchat.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // ---------- computer ----------
  let p = await page(b, { role: 'pro', w: 1440, h: 900 });
  await p.route(/rest\/v1\/messages/, r => { if (r.request().method() !== 'POST') return r.fallback(); const row = JSON.parse(r.request().postData()); const o = Object.assign({ id: 9000 + Math.floor(Math.random()*999), created_at: new Date().toISOString() }, Array.isArray(row) ? row[0] : row); globalThis.sent = o; r.fulfill({ status: 201, json: o }); });
  await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => !!window.FCHAT && !!window.CNLINK), 'moduli caricati');
  const nL = await p.evaluate(() => document.querySelectorAll('.cnL').length); ok(nL > 0, 'dashboard: nomi cliccabili ' + nL);
  ok(await p.evaluate(() => !document.querySelector('#side .cnL')), 'nessun nome toccato nella barra laterale');
  // anti-loop: nessuna mutazione continua
  const muts = await p.evaluate(() => new Promise(r => { let n = 0; const mo = new MutationObserver(x => n += x.length); mo.observe(document.body, { childList: true, subtree: true, characterData: true }); setTimeout(() => { mo.disconnect(); r(n); }, 3000); }));
  ok(muts < 40, 'mutazioni a riposo in 3 s: ' + muts);
  await p.screenshot({ path: 'tools/screens/out/fc-dash.png' });
  // clic su un nome -> scheda
  const nm = await p.evaluate(() => { const s = [...document.querySelectorAll('.cnL')].find(x => x.offsetParent); return s.textContent; });
  await p.locator('.view:not([hidden]) .cnL:visible').first().click(); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => location.hash) === '#clienti', 'clic sul nome apre Clienti');
  const h1 = await p.evaluate(() => (document.querySelector('#caCl .caH h1') || {}).innerText || '');
  ok(h1.trim() === nm.trim(), 'scheda del cliente giusto: ' + h1);
  ok(await p.locator('[data-fcopen]').count() === 1, 'scheda: pulsante Chat in finestra');
  // Messaggi -> chat -> nome nell'intestazione
  await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(1500);
  await p.locator('#chLi [data-p]').nth(1).click(); await p.waitForTimeout(800);
  ok(await p.locator('.ch-hd .cnL').count() === 1, 'intestazione chat: nome cliccabile');
  ok(await p.locator('#chFl').count() === 1, 'pulsante In finestra');
  await p.screenshot({ path: 'tools/screens/out/fc-msg.png' });
  const hn = await p.locator('.ch-hd .cnL').textContent();
  await p.locator('.ch-hd .cnL').click(); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => location.hash) === '#clienti', 'nome in chat -> scheda');
  ok(await p.locator('.fcW').count() === 1 && await p.locator('.fcW').isVisible(), 'la chat resta aperta in finestra');
  ok((await p.locator('.fcW .fcN').textContent()).trim() === hn.trim(), 'finestra del cliente giusto');
  ok(await p.locator('.fcW .fcB').count() > 0, 'messaggi caricati nella finestra');
  // seconda chat dal pulsante 💬
  await p.locator('#fcBtn').click(); await p.waitForTimeout(400);
  ok(await p.locator('.fcPk').isVisible(), 'elenco clienti dal pulsante');
  await p.keyboard.type('Luca'); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  ok(await p.locator('.fcW').count() === 2, 'due chat aperte insieme');
  // trascina la prima
  const w0 = p.locator('.fcW').first(), h0 = w0.locator('.fcH'); const r0 = await w0.boundingBox();
  await p.mouse.move(r0.x + 70, r0.y + 22); await p.mouse.down(); await p.mouse.move(r0.x - 300, r0.y - 250, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
  const r1 = await w0.boundingBox(); ok(Math.abs(r1.x - (r0.x - 370)) < 4 && Math.abs(r1.y - (r0.y - 272)) < 4, `trascinata (${Math.round(r0.x)},${Math.round(r0.y)} -> ${Math.round(r1.x)},${Math.round(r1.y)})`);
  // riduci
  await w0.locator('[data-a=min]').click(); await p.waitForTimeout(200);
  const r2 = await w0.boundingBox(); ok(r2.height < 60, 'ridotta alla barra: h=' + Math.round(r2.height));
  // invio
  const w1 = p.locator('.fcW').nth(1); await w1.locator('textarea').fill('Ciao {nome}, ho visto il messaggio'); await w1.locator('textarea').press('Enter'); await p.waitForTimeout(800);
  ok(await w1.locator('.fcB.out').count() > 0, 'messaggio inviato dalla finestra: ' + (await w1.locator('.fcB.out').last().innerText()).slice(0, 60));
  // naviga altrove: restano
  await p.goto(`${origin}/#piani`).catch(() => {}); await p.evaluate(() => location.hash = '#piani'); await p.waitForTimeout(800);
  ok(await p.locator('.fcW').count() === 2, 'cambiando sezione restano aperte');
  await p.screenshot({ path: 'tools/screens/out/fc-piani-2chat.png' });
  // ricarica: restano con posizione
  await p.reload(); await p.waitForTimeout(3500);
  const r3 = await p.locator('.fcW').first().boundingBox();
  ok(await p.locator('.fcW').count() === 2 && Math.abs(r3.x - r1.x) < 4 && r3.height < 60, 'dopo il riavvio: stesse finestre, posizione e riduzione');
  await p.locator('.fcW').first().locator('[data-a=min]').click(); await p.waitForTimeout(500);
  ok((await p.locator('.fcW').first().boundingBox()).height > 200, 'riaperta');
  // sopra l'editor piano: z-index
  const z = await p.evaluate(() => { const w = document.querySelector('.fcW'); const r = w.getBoundingClientRect(); const el = document.elementFromPoint(r.left + 40, r.top + 100); return !!el.closest('.fcW'); });
  ok(z, 'finestra sopra la pagina');
  // menu tasto destro
  await p.evaluate(() => location.hash = '#dashboard'); await p.waitForTimeout(1500);
  await p.locator('.cnL:visible').first().click({ button: 'right' }); await p.waitForTimeout(200);
  ok(await p.locator('.cnMn').isVisible(), 'menu del nome (tasto destro)');
  await p.screenshot({ path: 'tools/screens/out/fc-menu.png' });
  await p.keyboard.press('Escape');
  // chiudi
  await p.locator('.fcW').nth(1).locator('[data-a=x]').dispatchEvent('click'); await p.waitForTimeout(200); ok(await p.locator('.fcW').count() === 1, 'chiusa');
  ok(!(p._errs || []).filter(x => !/postgres_changes/.test(x)).length, 'nessun errore JS ' + (p._errs || []).join(' | ').slice(0, 300));
  await p.context().close();
  // ---------- telefono ----------
  p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true });
  await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(3500);
  ok(await p.locator('#fcBtn').isVisible(), 'tel: pulsante chat visibile');
  await p.screenshot({ path: 'tools/screens/out/fc-tel-dash.png' });
  await p.locator('#fcBtn').tap(); await p.waitForTimeout(400); await p.locator('.fcPk .l button').first().tap(); await p.waitForTimeout(900);
  const sh = await p.locator('.fcW').boundingBox(); ok(sh && sh.width >= 380 && sh.y > 150, 'tel: chat dal basso a tutta larghezza ' + JSON.stringify(sh));
  ok(!(await p.locator('#asFab').isVisible()), 'tel: Dave nascosto mentre la chat è aperta');
  await p.screenshot({ path: 'tools/screens/out/fc-tel-sheet.png' });
  await p.locator('.fcW [data-a=min]').tap(); await p.waitForTimeout(300);
  ok(!(await p.locator('.fcW').isVisible()) && await p.locator('.fcBub').isVisible(), 'tel: ridotta a bolla');
  await p.evaluate(() => location.hash = '#clienti'); await p.waitForTimeout(800);
  ok(await p.locator('.fcBub').isVisible(), 'tel: bolla resta cambiando sezione');
  await p.screenshot({ path: 'tools/screens/out/fc-tel-bolla.png' });
  await p.locator('.fcBub').tap(); await p.waitForTimeout(500); ok(await p.locator('.fcW').isVisible(), 'tel: tocco sulla bolla riapre');
  ok(!(p._errs || []).filter(x => !/postgres_changes/.test(x)).length, 'tel: nessun errore JS ' + (p._errs || []).join(' | ').slice(0, 300));
  console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); await b.close(); srv.close(); })();
