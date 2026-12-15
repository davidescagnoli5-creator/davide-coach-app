// Lista Messaggi come WhatsApp: foto tonde, Tutti/Da leggere, anteprima lunga e tenendo premuto, spunte, menu colore solo dove serve.
// node tools/screens/msglist.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const ago = m => new Date(Date.now() - m * 6e4).toISOString();
const LONG = 'Ciao Davide, oggi ho fatto tutto l\'allenamento ma alla fine dello squat ho sentito un fastidio al ginocchio destro, niente di grave però volevo chiederti se domani devo cambiare qualcosa nella scheda o se posso andare avanti come previsto. Grazie!';
const msgs = (rr) => [
  { id: 1, client_id: CL(0), pro_id: PRO, sender: CL(0), body: LONG, created_at: ago(5), read_at: null, delivered_at: ago(4) },
  { id: 2, client_id: CL(1), pro_id: PRO, sender: PRO, body: 'Perfetto, ci sentiamo domani per il check', created_at: ago(30), read_at: ago(20), delivered_at: ago(29) },
  { id: 3, client_id: CL(2), pro_id: PRO, sender: PRO, body: 'Ti ho mandato il nuovo piano', created_at: ago(60), read_at: null, delivered_at: ago(59) },
  { id: 4, client_id: CL(3), pro_id: PRO, sender: PRO, body: 'Messaggio non ancora arrivato', created_at: ago(90), read_at: null, delivered_at: null },
  { id: 5, client_id: CL(4), pro_id: PRO, sender: CL(4), body: 'Domanda breve', created_at: ago(120), read_at: null, delivered_at: null },
  { id: 6, client_id: CL(0), pro_id: PRO, sender: PRO, body: 'Come va il ginocchio?', created_at: ago(300), read_at: ago(200), delivered_at: ago(290) },
];
const touch = (p, sel, ms) => p.evaluate(([sel, ms]) => new Promise(res => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const o = { bubbles: true, cancelable: true, pointerType: 'touch', clientX: x, clientY: y, pointerId: 7, isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => { el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('click', o)); res(); }, ms); }), [sel, ms]);
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // ---------- professionista, telefono ----------
  let p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true, extra: () => ({ messages: msgs() }) });
  const patches = [], rpcs = []; p.on('request', r => { if (/rpc\/mark_delivered/.test(r.url())) rpcs.push(r.url()); if (r.method() === 'PATCH' && /messages/.test(r.url())) patches.push(r.url() + ' ' + (r.postData() || '')); });
  await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3500);
  const N0 = await p.locator('#chLi [data-p]').count(); ok(N0 >= 6, 'lista: ' + N0 + ' chat');
  // foto: simulo quella messa da clienti.js (style sullo span)
  const av = await p.evaluate(() => { const a = document.querySelectorAll('#chLi .ch-av'); a[0].style.backgroundImage = 'url("/icon-192.png")'; a[0].classList.add('clxP'); a[1].style.backgroundImage = 'url("/icon-512.png")'; a[1].classList.add('clxP'); return [...a].slice(0, 3).map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(x).borderRadius]; }); });
  ok(av.every(([w, h]) => w === h && w === 48), 'foto tonde, non ovali: ' + JSON.stringify(av));
  ok(rpcs.some(u => /mark_delivered/.test(u)), 'all\'apertura i messaggi ricevuti diventano "consegnati"');
  // anteprima lunga
  const lines = await p.evaluate(() => { const lm = document.querySelector(`#chLi [data-p$="100"] .lm`); return Math.round(lm.getBoundingClientRect().height / parseFloat(getComputedStyle(lm).lineHeight)); });
  ok(lines >= 3, 'anteprima nella lista su ' + lines + ' righe');
  // spunte nella lista
  const tk = await p.evaluate(() => ({ r: !!document.querySelector('[data-p$="101"] .lm .ch-tk.r'), d: !!document.querySelector('[data-p$="102"] .lm .ch-tk.d'), s: !!document.querySelector('[data-p$="103"] .lm .ch-tk.s') }));
  ok(tk.r && tk.d && tk.s, 'spunte in lista: letto azzurro, consegnato grigio, inviato una ' + JSON.stringify(tk));
  await p.screenshot({ path: 'tools/screens/out/ml-pro-390.png' });
  // filtro
  ok(await p.locator('.ch-flt [data-flt=un] i').textContent() === '2', 'Da leggere: 2 chat');
  await p.locator('.ch-flt [data-flt=un]').click(); await p.waitForTimeout(300);
  ok(await p.locator('#chLi [data-p]').count() === 2, 'filtro Da leggere: solo 2 chat');
  await p.screenshot({ path: 'tools/screens/out/ml-pro-daleggere.png' });
  await p.reload(); await p.waitForTimeout(3000);
  ok(await p.locator('#chLi [data-p]').count() === 2 && await p.locator('.ch-flt [data-flt=un].on').count() === 1, 'filtro ricordato dopo il riavvio');
  await p.locator('.ch-flt [data-flt=all]').click(); await p.waitForTimeout(300);
  ok(await p.locator('#chLi [data-p]').count() === N0, 'Tutti: di nuovo tutte');
  // tenere premuto: anteprima, senza aprire la chat, senza segnare letto, senza menu colore
  patches.length = 0;
  await touch(p, '#chLi [data-p$="100"]', 700); await p.waitForTimeout(600);
  ok(await p.locator('.ch-pvO').isVisible(), 'tenendo premuto si apre l\'anteprima');
  ok(await p.locator('.ecM:visible').count() === 0, 'nessun pannello colore');
  ok(await p.locator('#chMs').count() === 0, 'la chat non si è aperta');
  const pvT = await p.locator('.ch-pvB').innerText(); ok(pvT.includes('fastidio al ginocchio') && pvT.includes('Grazie!'), 'anteprima con il messaggio intero');
  ok(await p.locator('.ch-pvB .ch-tk.r').count() === 1, 'anteprima: spunte sui miei messaggi');
  ok(!patches.some(u => /read_at/.test(u)), 'anteprima non segna come letto');
  await p.screenshot({ path: 'tools/screens/out/ml-pro-anteprima.png' });
  await p.locator('.ch-pvO [data-pv=open]').click(); await p.waitForTimeout(800);
  ok(await p.locator('#chMs').count() === 1 && await p.locator('.ch-pvO').count() === 0, 'Apri la chat dall\'anteprima');
  const bt = await p.evaluate(() => [...document.querySelectorAll('#chMs .ch-m.out .ch-tk')].map(x => x.className));
  ok(bt.length && bt.every(c => /\br\b/.test(c)), 'in chat: mio messaggio letto = spunte azzurre ' + JSON.stringify(bt));
  await p.screenshot({ path: 'tools/screens/out/ml-pro-chat.png' });
  await p.locator('#chBk').click(); await p.waitForTimeout(400);
  // tocco normale apre ancora la chat
  await touch(p, '#chLi [data-p$="104"]', 80); await p.waitForTimeout(800);
  ok(await p.locator('#chMs').count() === 1 && await p.locator('.ch-pvO').count() === 0, 'tocco breve apre la chat come prima');
  await p.locator('#chBk').click(); await p.waitForTimeout(400);
  // menu colore ancora disponibile su un testo normale, non su un blocco con gesto
  const ec = await p.evaluate(() => { const g = window.ELCOLOR_SKIP; const t = document.querySelector('.ch-top b'); const row = document.querySelector('#chLi [data-p] .nm'); return [g(t, true), g(row, true)]; });
  ok(ec[0] === false && ec[1] === true, 'valutazione: testo normale -> colore sì, riga chat -> no ' + JSON.stringify(ec));
  await touch(p, '.ch-top b', 800); await p.waitForTimeout(300);
  ok(await p.locator('.ecM').count() > 0 && await p.locator('.ecM').first().isVisible(), 'pressione lunga su un testo normale: pannello colore come prima');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // impostazione conferme
  await p.locator('.ch-flt [data-rr]').click(); await p.waitForTimeout(300);
  ok(await p.locator('.ch-rrB #chRrOn').isChecked(), 'conferme di lettura: predefinito visibili');
  await p.locator('.ch-rrB #chRrOn').uncheck(); await p.locator('.ch-rrB [data-rs]').click(); await p.waitForTimeout(500);
  ok((await p.locator('.ch-flt [data-rr]').textContent()).includes('nascoste'), 'salvato: nascoste');
  ok(!(p._errs || []).filter(e => !/postgres_changes|applyLive|call stack/.test(e)).length, 'nessun errore js ' + JSON.stringify(p._errs || []));
  // computer
  p = await page(b, { role: 'pro', w: 1440, h: 900, extra: () => ({ messages: msgs() }) });
  await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3500);
  await p.locator('#chLi [data-p$="100"]').click({ button: 'right' }); await p.waitForTimeout(600);
  ok(await p.locator('.ch-pvO').isVisible() && await p.locator('.ecM:visible').count() === 0, 'computer: tasto destro = anteprima, niente colore');
  await p.screenshot({ path: 'tools/screens/out/ml-pro-1440-anteprima.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(await p.locator('.ch-pvO').count() === 0, 'Esc chiude l\'anteprima');
  await p.screenshot({ path: 'tools/screens/out/ml-pro-1440.png' });
  // ---------- cliente: spunte del coach visibili o nascoste ----------
  for (const rr of [true, false]) {
    const cm = [{ id: 1, client_id: CL(0), pro_id: PRO, sender: CL(0), body: 'Ciao coach, fatto!', created_at: ago(10), read_at: ago(5), delivered_at: ago(9) }, { id: 2, client_id: CL(0), pro_id: PRO, sender: PRO, body: 'Bravo', created_at: ago(3), read_at: null }];
    p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: (role, { PRO }) => ({ messages: cm, profiles: [{ id: CL(0), role: 'client', name: 'Alessandra Pilloni', pro_id: PRO, created_at: ago(9999) }, { id: PRO, role: 'pro', name: 'Davide Scagnoli', created_at: ago(99999), read_receipts: rr }] }) });
    await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3500);
    const lt = await p.evaluate(() => (document.querySelector('#chLi .lm .ch-tk') || {}).className || '');
    await p.locator('#chLi [data-p]').first().click(); await p.waitForTimeout(800);
    const ct = await p.evaluate(() => [...document.querySelectorAll('#chMs .ch-m.out .ch-tk')].map(x => x.className));
    ok(rr ? /\br\b/.test(ct.join()) : ct.length && !/\br\b/.test(ct.join()) && /\bd\b/.test(ct.join()), `cliente, coach con conferme ${rr ? 'visibili' : 'nascoste'}: ${JSON.stringify(ct)} lista: ${lt}`);
    ok(await p.locator('.ch-flt [data-rr]').count() === 0, 'il cliente non ha l\'interruttore');
    await p.screenshot({ path: `tools/screens/out/ml-client-${rr ? 'rr' : 'norr'}.png` });
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
