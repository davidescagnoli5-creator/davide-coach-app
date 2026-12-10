// Cliente con piano in database e nessun piano salvato nel browser: Nutrizione deve mostrare il piano vero, non i dati di esempio.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch();
  const p = await page(b, { role: 'client', w: 1440, h: 900 });
  await p.goto(`http://localhost:${port}/#nutrizione`); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => ({ demo: !document.getElementById('nDemo') || document.getElementById('nDemo').hidden, tit: document.getElementById('nTit').textContent, plan: !!(JSON.parse(localStorage.getItem('appsalute') || '{}').myPlan) }));
  console.log(JSON.stringify(r)); await b.close(); srv.close(); process.exit(r.demo && r.plan ? 0 : 1); })();
