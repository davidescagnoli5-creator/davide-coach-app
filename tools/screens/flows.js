// Percorsi a clic: scheda cliente (tutte le tab), editor piano, anteprima cliente; lato cliente pasti e varianti.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const role = process.argv[2] || 'pro';
(async () => { const srv = await serve(9600 + Math.floor(Math.random() * 300)); const port = srv.address().port; const b = await chromium.launch();
  const p = await page(b, { role, w: 1440, h: 900 }); const errs = []; p.on('pageerror', e => errs.push(e.message)); const R = {};
  const txt = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').length : -1; }, sel);
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(4000);
  if (role === 'pro') {
    await p.evaluate(() => location.hash = '#clienti'); await p.waitForTimeout(2500);
    const opened = await p.evaluate(() => { const r = document.querySelector('#caCl [data-a^="cl:"]'); if (r) r.click(); return !!r; }); await p.waitForTimeout(2000); R.apriCliente = opened;
    const tabs = await p.$$eval('#caCl .caSeg [data-t]', bs => bs.map(b => b.dataset.t + ':' + b.textContent.trim()));
    R.tabs = tabs;
    for (const t of tabs) { const k = t.split(':')[0]; errs.length = 0; await p.evaluate(k => document.querySelector(`#caCl .caSeg [data-t="${k}"]`).click(), k); await p.waitForTimeout(1800);
      R['tab ' + t] = { testo: await txt('#caCl'), carico: await p.evaluate(() => /Carico…/.test(document.querySelector('#caCl').innerText)), err: [...new Set(errs)].filter(e => !/postgres_changes/.test(e)).slice(0, 2) }; }
    errs.length = 0; await p.evaluate(() => { const b = document.querySelector('#caCl [data-a^="meal:"]'); b && b.click(); }); await p.waitForTimeout(2500);
    R.editorPiano = { aperto: await p.evaluate(() => !!document.querySelector('.plO')), testo: await txt('.plO'), err: errs.filter(e => !/postgres_changes/.test(e)).slice(0, 2) };
    await p.evaluate(() => document.querySelectorAll('.plO').forEach(o => o.remove()));
    errs.length = 0; await p.evaluate(() => { const b = document.querySelector('#caCl [data-a^="asclient:"]'); b && b.click(); }); await p.waitForTimeout(2500);
    R.vediComeCliente = { testo: await txt('.plO'), err: errs.filter(e => !/postgres_changes/.test(e)).slice(0, 2) };
  } else {
    await p.evaluate(() => location.hash = '#nutrizione'); await p.waitForTimeout(3000);
    R.nutri = { demo: await p.evaluate(() => !document.getElementById('nDemo').hidden), pasti: await p.evaluate(() => document.querySelectorAll('#meals > *').length) };
    errs.length = 0; const c = await p.evaluate(() => { const m = document.querySelector('#meals [data-pm], #meals .lkM, #meals details, #meals button:not(.chk)'); if (m) m.click(); return m ? m.outerHTML.slice(0, 80) : null; }); await p.waitForTimeout(1500);
    R.clicPasto = { el: c, testo: await txt('#meals'), err: errs.slice(0, 2) };
    for (const h of ['#integrazione', '#allenamento', '#progressi', '#checkin', '#mappa', '#anamnesi', '#oggi']) { errs.length = 0; await p.evaluate(h => location.hash = h, h); await p.waitForTimeout(2000); R[h] = { demo: await p.evaluate(() => [...document.querySelectorAll('.demo')].filter(x => x.offsetParent).length), err: errs.filter(e => !/postgres_changes/.test(e)).slice(0, 2) }; }
  }
  console.log(JSON.stringify(R, null, 1)); await b.close(); srv.close(); })();
