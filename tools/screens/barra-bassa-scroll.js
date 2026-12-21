// r252bb (Davide 21/12): barra in basso cliente su telefono con molte voci personalizzate:
// ogni voce resta larga almeno 64px con scorrimento orizzontale, mai icone schiacciate e illeggibili.
// Inoltre un oggetto tabs vuoto in navEdit mantiene la barra semplice di default (4 voci + Altro).
const { serve, page } = require('./mock');
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };

(async () => {
  const srv = await serve(8790 + Math.floor(Math.random() * 40));
  const origin = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch();

  // Caso 1: cliente con barra personalizzata con tante voci visibili (10+ voci) -> nessuna voce schiacciata (<60px), barra scorrevole
  const p1 = await page(b, { role: 'client', w: 390, h: 844, mobile: true });
  await p1.addInitScript(() => {
    const keys = ['oggi','allenamento','nutrizione','integrazione','progressi','checkin','messaggi','bacheca','community','anamnesi','mappa','coach','dispositivi','profilo'];
    const vis = {}; keys.forEach(k => { vis['k:' + k] = true; });
    localStorage.setItem('dcNavE:00000000-0000-4000-8000-000000000100', JSON.stringify({
      side: { order: [], vis: {}, items: [] },
      tabs: { order: keys.map(k => 'k:' + k), vis, items: [] },
      at: Date.now()
    }));
  });
  await p1.goto(origin + '/#oggi');
  await p1.waitForTimeout(4500);
  const r1 = await p1.evaluate(() => {
    const tabs = document.querySelector('#tabs');
    const vis = [...tabs.querySelectorAll(':scope > a')].filter(a => !a.hidden && getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().width > 0);
    const widths = vis.map(a => Math.round(a.getBoundingClientRect().width));
    return {
      n: vis.length,
      minW: Math.min(...widths),
      scrollW: tabs.scrollWidth,
      clientW: tabs.clientWidth,
      overflowX: getComputedStyle(tabs).overflowX
    };
  });
  ok(r1.n >= 10, 'barra personalizzata mostra molte voci', r1);
  ok(r1.minW >= 60, 'nessuna voce schiacciata sotto 60px anche con 10+ voci', r1);
  ok(r1.scrollW > r1.clientW && /auto|scroll/.test(r1.overflowX), 'barra scorre orizzontalmente invece di comprimere le icone', r1);
  await p1.screenshot({ path: `${__dirname}/out/barra-bassa-scroll.png` });
  await p1.context().close();

  // Caso 2: cliente con E.tabs vuoto salvato -> resta barra semplice di default (4 voci + Altro)
  const p2 = await page(b, { role: 'client', w: 390, h: 844, mobile: true });
  await p2.addInitScript(() => {
    localStorage.setItem('dcNavE:00000000-0000-4000-8000-000000000100', JSON.stringify({
      side: { order: [], vis: {}, items: [] },
      tabs: { order: [], vis: {}, items: [] },
      at: Date.now()
    }));
  });
  await p2.goto(origin + '/#oggi');
  await p2.waitForTimeout(4500);
  const r2 = await p2.evaluate(() => {
    const tabs = document.querySelector('#tabs');
    const vis = [...tabs.querySelectorAll(':scope > a')].filter(a => !a.hidden && getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().width > 0);
    return { n: vis.length, minW: Math.min(...vis.map(a => Math.round(a.getBoundingClientRect().width))) };
  });
  ok(r2.n >= 4 && r2.n <= 6 && r2.minW >= 60, 'E.tabs vuoto mantiene la barra semplice leggibile', r2);
  await p2.context().close();

  await b.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})();
