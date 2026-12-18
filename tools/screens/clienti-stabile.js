// Clienti desktop: elenco immediato e stabile a ricarica, mai solo banner primo accesso (Davide 18/12)
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1440, h: 900, mobile: false });
  for (let i = 0; i < 2; i++) {
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(5000);
    const r = await p.evaluate(() => { const v = document.querySelector('#v-clienti'); const rows = v ? [...v.querySelectorAll('.caL .caI,table tr td')].filter(x => x.getBoundingClientRect().height > 0) : [];
      return { n: rows.length, txt: v ? v.innerText.slice(0, 300) : '' }; });
    ok(r.n > 0, 'ricarica ' + (i + 1) + ' elenco Clienti visibile', r);
    await p.reload(); await p.waitForTimeout(5000);
  }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
