// Controllo di riserva della versione (swr.js + app-build.json): node tools/screens/build-check.js
// Pagina con data-build vecchio e app-build.json nuovo → una sola ricarica, cache svuotate, nessun ciclo.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [pub, tag] of [['nuova1', 'versione nuova'], ['vecchia', 'stessa versione']]) {
    const p = await page(b, { role: 'pro', w: 1480, h: 924, mobile: true });
    let navs = 0, builds = 0;
    await p.route(u => new URL(u).pathname === '/app-build.json', r => { builds++; r.fulfill({ json: { b: pub } }); });
    await p.route(u => { const x = new URL(u); return x.origin === origin && (x.pathname === '/' || x.pathname === '/index.html'); }, async r => {
      navs++; const res = await r.fetch(); let t = await res.text();
      t = t.replace('data-build="dev"', 'data-build="' + (navs === 1 ? 'vecchia' : pub) + '"'); r.fulfill({ response: res, body: t });
    });
    await p.goto(origin + '/#dashboard'); await p.waitForTimeout(9000);
    if (pub === 'vecchia') ok(navs === 1, tag + ': nessuna ricarica', navs);
    else {
      ok(navs === 2, tag + ': una sola ricarica verso la versione pubblicata', navs);
      ok(await p.evaluate(() => document.documentElement.getAttribute('data-build')) === pub, tag + ': dopo la ricarica la pagina è quella nuova');
    }
    ok(builds >= 1, tag + ': app-build.json letto', builds);
    await p.context().close();
  }
  // pagina che resta vecchia anche dopo la ricarica (es. copia intermedia): niente ciclo
  { const p = await page(b, { role: 'pro', w: 1480, h: 924, mobile: true }); let navs = 0;
    await p.route(u => new URL(u).pathname === '/app-build.json', r => r.fulfill({ json: { b: 'nuova2' } }));
    await p.route(u => { const x = new URL(u); return x.origin === origin && (x.pathname === '/' || x.pathname === '/index.html'); }, async r => { navs++; const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('data-build="dev"', 'data-build="vecchia"') }); });
    await p.goto(origin + '/#dashboard'); await p.waitForTimeout(14000);
    ok(navs <= 2, 'pagina che resta vecchia: al massimo una ricarica, nessun ciclo', navs); await p.context().close(); }
  // pagina toccata subito: non si ricarica sotto le dita
  { const p = await page(b, { role: 'pro', w: 1480, h: 924, mobile: true }); let navs = 0;
    await p.route(u => new URL(u).pathname === '/app-build.json', r => r.fulfill({ json: { b: 'nuova3' } }));
    await p.route(u => { const x = new URL(u); return x.origin === origin && (x.pathname === '/' || x.pathname === '/index.html'); }, async r => { navs++; const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('data-build="dev"', 'data-build="vecchia"') }); });
    await p.goto(origin + '/#dashboard'); await p.waitForTimeout(400); await p.mouse.click(700, 500);
    for (let i = 0; i < 8; i++) { await p.waitForTimeout(1000); await p.mouse.move(600 + i * 5, 400); await p.mouse.down(); await p.mouse.up(); }
    ok(navs === 1, 'mentre si usa l\'app non ricarica', navs); await p.context().close(); }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
