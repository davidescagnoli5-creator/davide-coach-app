// r240 (segnalazione Federica 20/12): nel Diario i pulsanti del pasto devono rispondere.
// Causa: la scheda pasto aveva data-mi="<indice>", stesso attributo delle spiegazioni
// parametro (metricinfo.js), che intercettava il clic in capture e lo fermava.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => {
  const srv = await serve(8996 + Math.floor(Math.random() * 9)); const o = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const w of [390, 1440]) {
    const p = await page(b, { role: 'client', w, h: 900, mobile: w < 500 });
    await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3200);
    await p.evaluate(() => { document.querySelectorAll('.pmC').forEach(x => x.remove()); const t = [...document.querySelectorAll('#nSeg button')].find(x => x.textContent.trim() === 'Diario'); if (t) t.click(); });
    await p.waitForTimeout(1200);
    const bad = await p.evaluate(() => [...document.querySelectorAll('#nDia [data-mi]')].map(x => x.getAttribute('data-mi')).filter(v => /^\d+$/.test(v)));
    ok(!bad.length, w + ' nessuna scheda pasto con data-mi (collisione metricinfo)', bad);
    await p.evaluate(() => document.querySelector('#nDia [data-pa="0"]').click()); await p.waitForTimeout(500);
    ok(await p.evaluate(() => { const x = document.querySelector('#nDia [data-x="0"]'); return x && !x.hidden && /25%/.test(x.textContent); }), w + ' «½ In parte» apre la scelta percentuale');
    await p.evaluate(() => document.querySelector('#nDia [data-fo="0"]').click()); await p.waitForTimeout(800);
    ok(await p.evaluate(() => !!document.querySelector('.dyO #dyQ')), w + ' «Cerca alimento» apre la ricerca');
    await p.evaluate(() => document.querySelectorAll('.dyO').forEach(x => x.remove()));
    await p.evaluate(() => document.querySelector('#nDia [data-sc="0"]').click()); await p.waitForTimeout(800);
    ok(await p.evaluate(() => !!document.querySelector('.dyO #dyC')), w + ' «Scansiona» apre lo scanner/codice');
    await p.evaluate(() => document.querySelectorAll('.dyO').forEach(x => x.remove()));
    ok(!(p._errs || []).length, w + ' nessun errore JS', p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
