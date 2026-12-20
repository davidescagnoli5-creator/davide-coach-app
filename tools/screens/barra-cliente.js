// r236 Federica «Menu in basso inutilizzabile»: cliente telefono barra semplice 4 voci + Altro,
// etichette leggibili senza sovrapposizioni; le altre sezioni in Altro. Pro invariato.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => { const srv = await serve(8750 + Math.floor(Math.random() * 40)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'client', w: 392, h: 844, mobile: true });
  await p.goto(origin + '/#oggi'); await p.waitForTimeout(5000);
  const r = await p.evaluate(() => { const tabs = document.querySelector('#tabs');
    const vis = [...tabs.querySelectorAll(':scope > a')].filter(a => !a.hidden && getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().width > 0);
    return { n: vis.length, labels: vis.map(a => a.textContent.trim().replace(/\d+$/, '')), widths: vis.map(a => Math.round(a.getBoundingClientRect().width)),
      rects: vis.map(a => { const x = a.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right)]; }) }; });
  ok(r.n >= 4 && r.n <= 6, 'cliente barra bassa poche voci (4+Altro)', r);
  ok(r.widths.every(w => w >= 56), 'ogni voce larga almeno 56px', r);
  const sorted=[...r.rects].sort((a,b)=>a[0]-b[0]); ok(sorted.every((x, i) => i === 0 || x[0] >= sorted[i - 1][1] - 1), 'nessuna sovrapposizione voci', r);
  ok(r.labels.some(l => /Altro/.test(l)), 'voce Altro presente', r);
  const altro = p.locator('#tabs .nvMore'); if (await altro.count()) { await altro.first().evaluate(e => e.click()); await p.waitForTimeout(600);
    const sheet = await p.evaluate(() => { const s = document.querySelector('.nvMs'); return s ? s.textContent : ''; });
    ok(/Integrazione|Community|Profilo/.test(sheet), 'Altro contiene le altre sezioni', sheet.slice(0, 200)); }
  else ok(false, 'Altro cliccabile');
  await p.screenshot({ path: `${__dirname}/out/barra-cliente-telefono.png` });
  await p.context().close();
  const p2 = await page(b, { role: 'pro', w: 1440, h: 900 });
  await p2.goto(origin + '/#segnali'); await p2.waitForTimeout(6000);
  const sg = await p2.evaluate(() => { const f = document.querySelector('.sgFilters'), q = document.querySelector('[data-sg-search]'), ns = document.querySelector('.nsSide');
    return { filters: !!f, sticky: f && getComputedStyle(f).position, search: !!q, nsSticky: ns && getComputedStyle(ns).position,
      inPtLine: !!(f && f.closest('.ptLine')), sub: document.querySelectorAll('[data-sk]').length }; });
  ok(sg.filters && sg.sticky === 'sticky' && sg.search && !sg.inPtLine, 'Segnali PC barra ricerca/filtri fissa stabile fuori ptLine', sg);
  ok(sg.nsSticky === 'sticky', 'ricerca laterale PC fissa', sg);
  if (sg.sub > 1) { const before = await p2.evaluate(() => document.querySelectorAll('#cp-segnali .sgC').length);
    await p2.locator('[data-sk]').nth(1).click(); await p2.waitForTimeout(1200);
    const after = await p2.evaluate(() => ({ on: document.querySelector('[data-sk].on') && document.querySelector('[data-sk].on').dataset.sk, cards: document.querySelectorAll('#cp-segnali .sgC').length }));
    ok(after.on && after.on !== 'all', 'clic sottocategoria Segnali funziona', { before, after }); }
  await p2.screenshot({ path: `${__dirname}/out/segnali-pc.png` });
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
