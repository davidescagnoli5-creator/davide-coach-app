const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const ov = require('./ov');
const [role = 'pro', w = '1440', tag = 'x', only = ''] = process.argv.slice(2);
(async () => { const srv = await serve(8124 + Math.floor(Math.random() * 500)).catch(() => null); const port = srv.address().port; const b = await chromium.launch();
  const mob = +w < 600; const p = await page(b, { role, w: +w, h: mob ? 844 : 900, mobile: mob });
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(3500);
  let hs = await p.$$eval('nav.side a[href^="#"], #tabs a[href^="#"]', as => [...new Set(as.map(a => a.getAttribute('href')))].filter(h => h.length > 1));
  if (only) hs = only.split(',').map(x => '#' + x);
  for (const h of hs) { await p.evaluate(h => location.hash = h, h); await p.waitForTimeout(1300);
    const r = await p.evaluate(`(${ov.toString()})()`); if (r.length) console.log(h, '\n  ' + r.join('\n  '));
    await p.screenshot({ path: `${__dirname}/out/${tag}-${role}-${w}-${h.slice(1)}.png`, fullPage: false }); }
  console.log('errori', [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)).slice(0, 5)); await b.close(); srv.close(); })();
