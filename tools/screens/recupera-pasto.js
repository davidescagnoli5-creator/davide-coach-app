// #11 (Mirko 15/12, approvata da Davide il 24/12): dopo una quantità diversa dal piano una finestrella chiede in quale pasto recuperare.
// Cambiano solo le quantità di oggi in quel pasto, mai il piano del coach. node tools/screens/recupera-pasto.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const F = (name, g, kcal, p, c, f) => ({ name, n: name, g, u: 'g', kcal, p, c, f });
const M = (n, foods) => ({ n, foods, ...foods.reduce((a, x) => ({ kcal: a.kcal + x.kcal * x.g / 100, p: a.p + x.p * x.g / 100, c: a.c + x.c * x.g / 100, f: a.f + x.f * x.g / 100 }), { kcal: 0, p: 0, c: 0, f: 0 }) });
const MEALS = [M('Colazione', [F('Avena', 80, 380, 13, 60, 7), F('Latte', 200, 46, 3.3, 5, 1.6)]), M('Pranzo', [F('Riso', 90, 350, 7, 78, 0.6), F('Pollo', 150, 110, 23, 0, 1.5)]),
  M('Merenda', [F('Yogurt greco', 170, 60, 10, 4, 0.4), F('Mela', 150, 52, 0.3, 14, 0.2)]), M('Cena', [F('Pane', 100, 270, 9, 55, 1.5), F('Merluzzo', 200, 80, 18, 0, 0.7)])];
(async () => {
  const srv = await serve(9000 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const tot = p => p.evaluate(() => NUTRI.meals().map((m, i) => PLANS.cliTot(m, i).kcal));
  const piano = p => p.evaluate(() => JSON.stringify((S.myPlan.data || S.myPlan).meals.map(m => m.foods.map(f => f.g))));
  await Promise.all([[392, 800, true], [1440, 900, false]].map(async ([w, h, mobile]) => { const T = w + ': ', p = await page(b, { role: 'client', w, h, mobile });
    p.on('pageerror', e => ok(false, T + 'nessun errore nella pagina', e.message));
    await p.goto(O + '/#nutrizione'); await p.waitForFunction(() => window.PLANS && window.S && S.myPlan && window.NUTRI && NUTRI.meals().length); await p.waitForTimeout(1500); await p.addStyleTag({ content: '.upd,.pmC{display:none!important}' });
    await p.evaluate(M => { const P = S.myPlan; delete P.days; P.meals = M; if (P.data) { delete P.data.days; P.data.meals = JSON.parse(JSON.stringify(M)); } __planView(); }, MEALS); await p.waitForTimeout(400);
    const t0 = await tot(p), g0 = await piano(p); ok(t0.length === 4 && t0[0] > 380, T + 'piano di prova con 4 pasti', t0);
    const scrivi = async (key, v) => { if (!await p.locator(`[data-pvg="${key}"]`).isVisible()) await p.locator('#v-nutrizione').getByText('Colazione', { exact: true }).first().click(); await p.locator(`[data-pvg="${key}"]`).click(); await p.locator(`[data-pvgi="${key}"]`).fill(String(v)); await p.locator(`[data-pvgs="${key}"]`).click(); await p.waitForTimeout(300); };
    const fatto = async () => { await p.getByRole('button', { name: 'Segna come fatto' }).first().click(); await p.waitForTimeout(500); };
    await scrivi('0:0:0:0', 40); const W = p.locator('.pvW'); ok(!await W.count() && await p.locator('.pvAsk [data-pvrj]').count() === 3, T + 'mentre corregge gli alimenti: scelta sotto il pasto, nessuna finestrella');
    await fatto(); ok(await W.isVisible(), T + 'pasto segnato con mezza avena: si apre la finestrella'); const tx = await W.innerText().catch(() => ''); ok(/In quale pasto li vuoi recuperare/.test(tx) && ['Pranzo', 'Merenda', 'Cena', 'tutti i pasti dopo', 'Lascia così'].every(x => tx.includes(x)) && !/Colazione/.test(tx) && /152 kcal in meno/.test(tx), T + 'pasti dopo, tutti, o lascia così', tx);
    await p.screenshot({ path: `${OUT}/recupera-${w}.png` });
    const B = await W.locator('.bx').boundingBox(); ok(B.x >= 0 && B.y >= (mobile ? 56 : 0) && B.x + B.width <= w && B.y + B.height <= h, T + 'finestrella tutta nello schermo', B);
    await W.locator('[data-pvrj="1"]').click(); await p.waitForTimeout(400);
    let t = await tot(p); ok(Math.abs(t[1] - t0[1] - 152) < 45 && t[2] === t0[2] && t[3] === t0[3], T + 'recupera tutto a pranzo, merenda e cena uguali', [t0, t]); ok(await piano(p) === g0, T + 'il piano del coach non cambia');
    ok(!await W.count(), T + 'la finestrella si chiude');
    // cambia idea: riscrive la quantità, la finestrella non insiste, la scelta resta sotto il pasto; niente doppio recupero
    await scrivi('0:0:0:0', 41); ok(!await W.count(), T + 'seconda modifica: niente finestrella ripetuta');
    await p.locator('.pvAsk [data-pvrj="3"]').click(); await p.waitForTimeout(400); t = await tot(p); ok(t[1] === t0[1] && Math.abs(t[3] - t0[3] - 148) < 45, T + 'spostato a cena: il pranzo torna come da piano', [t0, t]);
    // un pasto già segnato non si propone e non si tocca
    await p.evaluate(() => { const o = MEALTRACK.done; MEALTRACK.done = (m, i) => i === 1 ? true : o(m, i); }); await scrivi('0:0:0:0', 20);
    ok(!await p.locator('.pvAsk [data-pvrj="1"]').count() && await p.locator('.pvAsk [data-pvrj="2"]').count() === 1, T + 'pranzo già segnato: non proposto');
    await p.locator('.pvAsk [data-pvrc]:not([data-pvrj])').click(); await p.waitForTimeout(400); const t2 = await tot(p); ok(t2[1] === t0[1] && t2[2] > t0[2] && t2[3] > t0[3], T + 'su tutti: merenda e cena, il pranzo segnato resta', t2);
    // di più del piano: si alleggerisce; «Lascia così» non cambia niente
    await p.evaluate(() => { localStorage.removeItem('plSel:' + DC.me.id); __planView(); }); await p.reload(); await p.waitForFunction(() => window.PLANS && window.S && S.myPlan && window.NUTRI && NUTRI.meals().length); await p.waitForTimeout(1500); await p.addStyleTag({ content: '.upd,.pmC{display:none!important}' });
    await p.evaluate(M => { const P = S.myPlan; delete P.days; P.meals = M; if (P.data) { delete P.data.days; P.data.meals = JSON.parse(JSON.stringify(M)); } __planView(); }, MEALS); await p.waitForTimeout(400);
    await scrivi('0:0:0:0', 130); await fatto(); ok(/alleggerire/.test(await W.innerText()), T + 'più del piano: chiede dove alleggerire'); await W.locator('[data-pvrcx]').click(); await p.waitForTimeout(300); t = await tot(p); ok(t.slice(1).join() === t0.slice(1).join() && !await W.count(), T + '«Lascia così» non cambia niente', t);
    await p.context().close(); }));
  await b.close(); srv.close(); console.log(bad ? `${bad} ERRORI` : 'TUTTO OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
