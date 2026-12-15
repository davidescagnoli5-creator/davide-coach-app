// Riquadri riducibili in Dashboard (cliente Oggi con tocco da tablet, telefono, coach) e Profilo invariato
// node tools/fold/dash.test.js
const M = require('../screens/mock.js'); const { chromium } = require('playwright');
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) { ok++; console.log('ok', n); } else { ko++; console.log('FAIL', n, JSON.stringify(x || '')); } };
const tap = async (cdp, x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
const U = 'http://localhost:9601';
(async () => {
  const srv = await M.serve(9601); const b = await chromium.launch();
  // tablet Android con tocco, vista cliente
  const p = await M.page(b, { role: 'client', w: 1480, h: 924, mobile: false });
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.goto(U + '/#oggi'); await p.waitForTimeout(5000);
  const heads = await p.$$eval('#v-oggi [data-foldh]', a => a.map(x => x.textContent.replace('▾', '').trim().slice(0, 30)));
  t('titoli riducibili in Oggi', ['La tua situazione', 'Da fare e completati', 'Dati salute', 'Da fare oggi', 'Nota del coach'].every(n => heads.some(h => h.startsWith(n))), heads);
  for (const id of ['#hmBox', '#cmpBox']) {
    const h = await p.$(id + ' > h2'); await h.scrollIntoViewIfNeeded(); const bb = await h.boundingBox();
    await tap(cdp, bb.x + 40, bb.y + bb.height / 2); await p.waitForTimeout(400);
    const st = await p.evaluate(id => { const c = document.querySelector(id); return { f: c.classList.contains('folded'), hid: [...c.children].filter(x => x.tagName !== 'H2').every(x => getComputedStyle(x).display === 'none'), hh: c.getBoundingClientRect().height }; }, id);
    t('tocco riduce ' + id, st.f && st.hid, st);
  }
  await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: '' + __dirname + '/../screens/out/fold-oggi-ridotti.png' });
  await p.reload(); await p.waitForTimeout(5000);
  t('ricordato dopo ricarica', await p.evaluate(() => document.querySelector('#hmBox').classList.contains('folded') && document.querySelector('#cmpBox').classList.contains('folded')));
  const h = await p.$('#hmBox > h2'); await h.scrollIntoViewIfNeeded(); const bb = await h.boundingBox(); await tap(cdp, bb.x + 40, bb.y + bb.height / 2); await p.waitForTimeout(400);
  t('tocco riapre', await p.evaluate(() => !document.querySelector('#hmBox').classList.contains('folded') && getComputedStyle(document.querySelector('#hmBox .hm-g')).display !== 'none'));
  await p.click('#hmBox .hm-t[href="#progressi"]'); await p.waitForTimeout(800); t('riquadri ancora cliccabili', /progressi/.test(p.url()), p.url());
  // telefono
  const q = await M.page(b, { role: 'client', w: 390, h: 844, mobile: true }); await q.goto(U + '/#oggi'); await q.waitForTimeout(5000);
  await q.tap('#cmpBox > h2'); await q.waitForTimeout(400); t('telefono: riduce Da fare e completati', await q.evaluate(() => document.querySelector('#cmpBox').classList.contains('folded')));
  await q.screenshot({ path: '' + __dirname + '/../screens/out/fold-tel.png' });
  // dashboard coach
  const c = await M.page(b, { role: 'pro', w: 1440, h: 900 }); await c.goto(U + '/#dashboard'); await c.waitForTimeout(5000);
  const ch = await c.$$eval('#v-dashboard [data-foldh]', a => a.map(x => x.textContent.replace('▾', '').trim().slice(0, 30))); t('coach: titoli riducibili', ch.length >= 3, ch);
  await c.click('#caCmpAll > h2'); await c.waitForTimeout(400); t('coach: riduce Compiti', await c.evaluate(() => document.querySelector('#caCmpAll').classList.contains('folded')));
  await c.screenshot({ path: '' + __dirname + '/../screens/out/fold-coach.png' });
  // profilo come prima
  await p.goto(U + '/#profilo'); await p.waitForTimeout(3500);
  t('profilo ancora riducibile', (await p.$$('#pfBox .grid > .c h2[data-foldh]')).length >= 4);
  console.log(ok, 'ok', ko, 'ko'); await b.close(); srv.close();
})();
