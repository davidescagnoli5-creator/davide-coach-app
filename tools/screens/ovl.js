const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const ov = require('./ov');
const steps = [['anamnesi', '[data-xcl]'], ['clienti', 'text=Scheda ›'], ['piani', 'text=Nuovo piano alimentare'], ['allenamento', 'button:has-text("Schede")'], ['anamnesi', '[data-tab=modelli]', '[data-as]'], ['anamnesi', '[data-tab=modelli]', '[data-ed]']];
(async () => { const srv = await serve(8302); const b = await chromium.launch();
 for (const w of [390, 1440]) { const p = await page(b, { w, mobile: w < 600, h: w < 600 ? 844 : 900 });
  for (const [i, [h, ...cl]] of steps.entries()) { await p.goto('http://localhost:8302/#' + h); await p.reload(); await p.waitForTimeout(3000);
    for (const c of cl) { await p.locator(c).first().click({ timeout: 3000 }).catch(e => console.log('noclick', c)); await p.waitForTimeout(1200); }
    const r = await p.evaluate(`(${ov.toString()})()`); console.log(w, h, cl.join('>'), r.filter(x => !/LI\. ""/.test(x)).join('\n   '));
    await p.screenshot({ path: `${__dirname}/out/o-${w}-${i}.png` }); } }
 await b.close(); srv.close(); })();
