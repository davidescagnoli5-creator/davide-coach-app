// Scheda cliente del pro, Alimentazione (Davide 23/12): solo titolo e specifiche brevi, un clic apre la finestrella
// con il piano completo e i piani precedenti (inizio, fine, spostamenti, organizzazione). Nessuna scrittura.
// node tools/screens/alimentazione-finestrella.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const iso = d => new Date(Date.now() - d * 864e5).toISOString(), ymd = d => iso(d).slice(0, 10);
const it = d => new Date(ymd(d) + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const meals = (a, g) => [{ n: 'Colazione', kcal: 400, p: 30, c: 50, f: 9, foods: [{ n: 'Yogurt greco 0% bianco', g: 150 }] }, { n: 'Pranzo', kcal: 600, p: 40, c: 80, f: 12, foods: [{ n: a, g }] }];
const plan = (name, o, food = 'Farro', g = 80, dn = ['Giornata di Allenamento', 'Giornata di Riposo']) => Object.assign({ name, kcal: 1905, p: 131, c: 217, f: 57, days: dn.map(n => ({ n, kcal: 1905, p: 131, c: 217, f: 57, meals: meals(food, g) })), meals: meals(food, g) }, o);
const N = 'Alessandra Pilloni', OLD = N + ' - Piano Vegetariano - Novembre', CUR = N + ' - Ricomposizione Corporea - FASE 2: Piano Vegetariano';
const cur = plan(CUR, { start: ymd(3), nweeks: 4 }, 'Quinoa', 110, ['Giornata di Allenamento', 'Giornata di Riposo', 'Giornata Libera']);
const extra = (role, { PRO, CL }) => { const h = (id, d, p) => ({ id, client_id: CL(0), pro_id: PRO, kind: 'meal', name: p.name, plan: p, created_at: iso(d) });
  return { supp_plans: [], /* quello del mock non ha plan: rompe Piani e storico */ meal_plans: [{ id: 1, client_id: CL(0), pro_id: PRO, plan: cur, updated_at: iso(2) }, { id: 2, client_id: CL(1), pro_id: PRO, plan: { kcal: 1800, p: 120, c: 180, f: 60, meals: meals('Riso', 70) }, updated_at: iso(2) }],
    plan_history: [h(6, 2, cur), h(5, 3, plan(CUR, { start: ymd(3), nweeks: 4, kcal: 2000 }, 'Quinoa', 120)), h(4, 5, plan('Bozza sbagliata', { start: ymd(1), nweeks: 8 })),
      h(3, 20, plan(OLD, { start: ymd(18), nweeks: 6, kcal: 2020 })), h(2, 30, plan(OLD, { start: ymd(25), nweeks: 4, kcal: 2000 })), h(1, 40, plan(OLD, { kcal: 2000 }))] }; };
(async () => { const srv = await serve(9010 + Math.floor(Math.random() * 15)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  await Promise.all([[1440, 900], [820, 1180], [390, 844], [320, 640]].map(async ([w, h]) => { const p = await page(b, { role: 'pro', w, h, mobile: w < 900, extra }); const wr = [];
    p.on('request', r => { if (r.method() !== 'GET' && /rest\/v1\/(meal_plans|plan_history|plan_drafts)/.test(r.url())) wr.push(r.method() + ' ' + r.url()); });
    const shot = n => p.screenshot({ path: `tools/screens/out/alim-${n}-${w}.png` });
    const open = async i => { await p.evaluate(id => window.COACHAPP && COACHAPP.open(id, 'meal'), '00000000-0000-4000-8000-00000000010' + i); await p.waitForTimeout(3000);
      await p.evaluate(() => { const x = document.querySelector('.caClientTabs [data-t="meal"]'); if (x && !x.classList.contains('on')) x.click(); }); await p.waitForSelector('#caCB [data-mealwin]', { timeout: 15000 }); await p.waitForTimeout(800); };
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000); await open(0);
    let t = await p.locator('#caCB').innerText();
    ok(/Ricomposizione Corporea - FASE 2/.test(t) && /1905 kcal/.test(t) && /3 giornate/.test(t) && t.includes(it(3)), `${w} riquadro: titolo, kcal, giornate e date`, t);
    ok(!/Quinoa|Yogurt|Colazione|Giornata di Allenamento/.test(t) && !await p.locator('#caCB input').count(), `${w} riquadro: niente elenco dei pasti`, t);
    ok(await p.locator('#caCB [data-a^="meal:"]').count() === 1, `${w} «Modifica piano alimentare» c'è ancora`);
    const box = await p.locator('#caCB .c').first().boundingBox(); const pl = await p.locator('#caCB .plMealC').boundingBox(); /* il totale comprende i tasti Modifica e Assegna nuovo piano */ ok(pl.height < (w < 380 ? 270 : 210) && box.height < (w < 380 ? 480 : 400) && box.x + box.width <= w + 1, `${w} riquadro compatto e dentro lo schermo`, [pl, box]);
    await p.locator('#caCB [data-mealwin]').scrollIntoViewIfNeeded(); await shot('riquadro');
    await p.locator('#caCB [data-mealwin]').click(); await p.waitForSelector('#plMW .plMd'); await p.waitForTimeout(400);
    t = await p.locator('#plMW').innerText();
    ok(/Piano attuale/.test(t) && /Quinoa/.test(t) && /Giornata Libera/.test(t) && /prevista/.test(t), `${w} finestrella: contenuto completo e date del piano attuale`, t.slice(0, 400));
    ok(await p.locator('#plMW .plDD').count() === 3, `${w} finestrella: una riga apribile per giornata`);
    await shot('attuale');
    await p.locator('#plMW .plMv summary').click(); t = await p.locator('#plMW .plMv').innerText();
    ok(/Calorie da 2000 a 1905 kcal/.test(t) && /Giornate aggiunte: Giornata Libera/.test(t), `${w} modifiche del piano attuale con data`, t);
    await p.locator('#plMW [data-mw="old"]').click(); await p.waitForTimeout(300);
    ok(await p.locator('#plMW .plOld').count() === 2 && /Piani precedenti \(2\)/.test(await p.locator('#plMW').innerText()), `${w} piani precedenti: versioni dello stesso piano raggruppate`);
    t = await p.locator('#plMW .plOld').nth(0).innerText(); ok(/mai iniziato, sostituito il/.test(t), `${w} piano sostituito prima dell'inizio: detto chiaramente`, t);
    const o2 = p.locator('#plMW .plOld').nth(1); t = await o2.innerText(); ok(t.includes(it(18)) && t.includes(it(5)), `${w} piano precedente: inizio e fine`, t);
    await o2.locator('summary').first().click(); await o2.locator('.plMv summary').click(); t = await o2.innerText();
    ok(t.includes(`Inizio spostato dal ${it(25)} al ${it(18)}`) && t.includes(`Inizio impostato al ${it(25)}`) && /Durata da 4 settimane a 6 settimane/.test(t), `${w} spostamenti di date e durata`, t);
    await shot('precedenti');
    ok(await p.evaluate(() => { const B = document.querySelector('.plMWb'); return B.scrollWidth <= B.clientWidth + 1 && [...B.querySelectorAll('button,dd,summary')].every(x => { const r = x.getBoundingClientRect(); return !r.width || r.right <= innerWidth + 1; }); }), `${w} niente tagliato a destra`);
    await o2.locator(':scope > [data-mv]').click(); await p.waitForTimeout(400);
    t = await p.locator('.plO').last().innerText(); ok(/Farro/.test(t) && /Usa come base e modifica/.test(t), `${w} piano precedente completo`, t.slice(0, 300));
    await p.locator('.plO').last().locator('.plX').click(); ok(await p.locator('#plMW').count() === 1, `${w} chiudendo il dettaglio si torna alla finestrella`);
    await p.locator('#plMW [data-mw="pl"]').click(); await p.waitForTimeout(2500);
    ok(await p.locator('.caClientTabs [data-t="pl"].on').count() === 1, `${w} «Storico completo e ripristino» apre Piani e storico`);
    await open(1); t = await p.locator('#caCB').innerText(); ok(/Piano senza titolo/.test(t) && /1800 kcal/.test(t), `${w} piano senza titolo né storico`, t);
    await p.locator('#caCB [data-mealwin]').click(); await p.waitForSelector('#plMW .plMd'); await p.locator('#plMW [data-mw="old"]').click(); ok(/Nessun piano precedente/.test(await p.locator('#plMW').innerText()), `${w} nessun precedente: detto chiaramente`);
    await p.locator('.plO .plX').first().click();
    await open(2); await p.locator('#caCB [data-mealwin]').click(); await p.waitForTimeout(1200); ok(/Crea piano alimentare/.test(await p.locator('#plMW').innerText()), `${w} cliente senza piano: finestrella con «Crea piano»`);
    ok(!wr.length, `${w} nessuna scrittura sui piani`, wr); ok(!(p._errs || []).length, `${w} nessun errore JavaScript`, p._errs);
    await p.context().close(); }));
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
