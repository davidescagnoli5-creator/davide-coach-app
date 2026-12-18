// Mirko 18/12: chat cliente carica anche se una query fallisce; dopo Colazione segnata si torna a tutti i pasti / prossimo.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => {
  const srv = await serve(8700 + Math.floor(Math.random() * 200)); const origin = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch(); const p = await page(b, { role: 'client', w: 540, h: 1170, mobile: true });
  await p.goto(origin + '/#messaggi'); await p.waitForTimeout(3500);
  let r = await p.evaluate(() => ({ txt: document.body.innerText.slice(0, 600), err: document.body.innerText.includes('Le chat non sono ancora arrivate') }));
  ok(!r.err && /Davide Scagnoli|Il tuo coach/.test(r.txt), 'chat cliente: coach visibile, niente errore database lento', r);
  await p.goto(origin + '/#nutrizione'); await p.waitForTimeout(3500);
  // apri Colazione (Finestre), segna fatto, poi usa nav in fondo scheda
  await p.evaluate(() => { const t = [...document.querySelectorAll('#meals [data-lko]')].find(x => /Colazione/.test(x.textContent)); if (t) t.click(); });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const t = document.querySelector('#meals [data-m="0"]'); if (t && !t.classList.contains('on')) t.click(); });
  await p.waitForTimeout(1200);
  r = await p.evaluate(() => ({ nav: [...document.querySelectorAll('#meals .lkNav button')].map(x => x.textContent.trim()), txt: document.querySelector('#meals')?.innerText.slice(0, 400) }));
  ok(r.nav.some(x => /Tutti i pasti/.test(x)) && r.nav.some(x => /Prossimo:/.test(x)), 'pasti: nav Tutti/Prossimo anche in fondo dopo segnata', r);
  await p.evaluate(() => { const t = [...document.querySelectorAll('#meals .lkNav button')].find(x => /Prossimo:/.test(x.textContent)); if (t) t.click(); });
  await p.waitForTimeout(800);
  r = await p.evaluate(() => document.querySelector('#meals')?.innerText.slice(0, 300));
  ok(/Pranzo/.test(r || ''), 'pasti: Prossimo apre Pranzo', r);
  await p.evaluate(() => { const t = [...document.querySelectorAll('#meals .lkNav button')].find(x => /Tutti i pasti/.test(x.textContent)); if (t) t.click(); });
  await p.waitForTimeout(800);
  r = await p.evaluate(() => document.querySelector('#meals')?.innerText.slice(0, 300));
  ok(/Colazione/.test(r || '') && /Pranzo/.test(r || ''), 'pasti: Tutti i pasti mostra elenco completo', r);
  await p.evaluate(() => { Object.keys(localStorage).filter(k => /^sb-.*-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); });
  await p.goto(origin + '/#oggi'); await p.reload(); await p.waitForTimeout(2500);
  r = await p.evaluate(() => ({ hash: location.hash, snap: !!document.querySelector('.dcSnap'), txt: document.body.innerText.slice(0, 500) }));
  ok(r.hash === '#messaggi' && !r.snap && /Accedi|password/i.test(r.txt), 'scollegato: login chiaro immediato, niente snapshot/logo senza contenuto', r);
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})();
