// Impronta di ogni sezione (testo visibile, badge "Dati di esempio", pulsanti, errori) per confrontare due versioni.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const [role = 'client', w = '1440'] = process.argv.slice(2);
(async () => { const srv = await serve(9000 + Math.floor(Math.random() * 500)); const port = srv.address().port; const b = await chromium.launch();
  const p = await page(b, { role, w: +w, h: 900, mobile: +w < 600 }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4000);
  const hs = await p.$$eval('nav.side a[href^="#"], #tabs a[href^="#"]', as => [...new Set(as.map(a => a.getAttribute('href')))].filter(h => h.length > 1));
  const out = {};
  for (const h of hs) { errs.length = 0; await p.evaluate(h => location.hash = h, h); await p.waitForTimeout(1800);
    out[h] = await p.evaluate(() => { const v = [...document.querySelectorAll('main section, main > div, .view')].find(x => x.offsetParent && x.getBoundingClientRect().height > 50) || document.querySelector('main');
      const t = (v ? v.innerText : '').replace(/\s+/g, ' ');
      return { len: t.length, demo: [...document.querySelectorAll('.demo')].filter(x => x.offsetParent).length, btn: v ? v.querySelectorAll('button').length : 0, head: t.slice(0, 90), carico: /Carico…|Caricamento/.test(t) }; });
    out[h].err = [...new Set(errs)].slice(0, 2); }
  console.log(JSON.stringify(out)); await b.close(); srv.close(); })();
