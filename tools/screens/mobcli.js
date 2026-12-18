// Cliente smartphone: barra superiore utile come pro, contenuto tutta altezza, barra fondo safe-area (Davide 18/12)
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const role of ['client', 'pro']) {
    const p = await page(b, { role, w: 390, h: 844, mobile: true });
    await p.goto(origin + (role === 'pro' ? '/#dashboard' : '/#oggi')); await p.waitForTimeout(5000);
    const r = await p.evaluate(() => { const bar = document.querySelector('#mobTop'), main = document.querySelector('main'), tabs = document.querySelector('#tabs');
      return { bar: bar && getComputedStyle(bar).display, btns: bar ? [...bar.querySelectorAll('[data-mt]')].map(x => x.dataset.mt) : [],
        mainTop: main ? Math.round(main.getBoundingClientRect().top) : -1, padTop: main ? parseFloat(getComputedStyle(main).paddingTop) : 0,
        tabs: tabs ? getComputedStyle(tabs).display : 'none', cls: document.body.className }; });
    ok(r.bar === 'flex' && ['cerca','messaggi','notifiche','account','menu'].every(k => r.btns.includes(k)), role + ' barra superiore cerca/messaggi/notifiche/avatar/menu', r);
    ok(r.padTop >= 56, role + ' contenuto sotto barra senza vuoto sopra', r);
    if (role === 'client') ok(r.tabs !== 'none', 'cliente barra contatto fondo resta', r);
    await p.context().close();
  }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
