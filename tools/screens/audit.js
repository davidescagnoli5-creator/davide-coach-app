// controllo leggibilità: tutte le sezioni per ruolo e larghezza. node tools/screens/audit.js pro,client 360,390,768,1280 [tag] [sezioni]
const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const ov = require('./ovx'), sq = require('./squash'), bot = require('./bottom');
const [roles = 'pro,client', ws = '360,390,768,1280', tag = 'au', only = ''] = process.argv.slice(2);
(async () => { const srv = await serve(8500 + Math.floor(Math.random() * 400)); const port = srv.address().port; const b = await chromium.launch(); let tot = 0;
  require('fs').mkdirSync(`${__dirname}/out`, { recursive: true });
  for (const role of roles.split(',')) for (const w of ws.split(',').map(Number)) { const mob = w < 700; const p = await page(b, { role, w, h: mob ? 800 : 900, mobile: mob });
    await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(3500); await p.addStyleTag({ content: '.upd{display:none!important}' }).catch(() => {});
    let hs = await p.$$eval('nav.side a[href^="#"], #tabs a[href^="#"]', as => [...new Set(as.map(a => a.getAttribute('href')))].filter(h => h && h.length > 1 && !/\s/.test(h)));
    if (only) hs = only.split(',').map(x => '#' + x);
    for (const h of hs) { await p.evaluate(h => location.hash = h, h); await p.waitForTimeout(1200);
      const r = (await p.evaluate(`(${ov.toString()})()`)).concat(await p.evaluate(`(${sq.toString()})()`));
      await p.screenshot({ path: `${__dirname}/out/${tag}-${role}-${w}-${h.slice(1)}.png` });
      await p.evaluate(() => { const m = document.scrollingElement; m.scrollTop = m.scrollHeight; document.querySelectorAll('main, .view.on').forEach(x => x.scrollTop = x.scrollHeight); }); await p.waitForTimeout(250);
      r.push(...(await p.evaluate(`(${bot.toString()})()`)).map(x => x + ' (fondo pagina)'));
      if (r.length) { tot += r.length; console.log(`${role} ${w} ${h}\n  ` + r.join('\n  ')); }
      await p.screenshot({ path: `${__dirname}/out/${tag}-${role}-${w}-${h.slice(1)}-fondo.png` }); }
    await p.close(); }
  console.log('segnalazioni', tot); await b.close(); srv.close(); })();
