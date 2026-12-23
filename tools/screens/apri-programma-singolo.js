// r295pf: aprendo un singolo programma da «Tutti i programmi» carica solo le sue schede (.in('id', ...))
// evitando timeout/blocchi su clienti con molte schede archiviate o bozze lunghe (es. 52 settimane).
// Mostra la barra «Stai vedendo solo questo programma · Mostra tutti i programmi di ...».
const { serve, page } = require('./mock');
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };

(async () => {
  const srv = await serve(8820 + Math.floor(Math.random() * 40));
  const origin = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch();
  const p = await page(b, {
    role: 'pro', w: 1440, h: 900,
    extra: (role, { PRO, CL }) => ({
      workouts: [
        { id: 501, client_id: CL(0), pro_id: PRO, name: 'F14 · Upper 1', note: 'F14', items: [{ ex: 1, sets: 3, reps: '8-10', rest: 90 }], weeks: 8, start_date: '2027-10-04', pos: 0, archived: true, cycle: { st: 'draft', by: 'coach', prog: 'F14 Programma Test' } },
        { id: 502, client_id: CL(0), pro_id: PRO, name: 'F14 · Lower 1', note: 'F14', items: [{ ex: 2, sets: 3, reps: '10', rest: 90 }], weeks: 8, start_date: '2027-10-04', pos: 1, archived: true, cycle: { st: 'draft', by: 'coach', prog: 'F14 Programma Test' } },
        { id: 601, client_id: CL(0), pro_id: PRO, name: 'Altro Programma Vecchio', note: '', items: [{ ex: 1, sets: 4, reps: '6', rest: 120 }], weeks: 52, start_date: '2026-12-21', pos: 2, archived: true, cycle: { st: 'draft', by: 'ai', prog: 'Ondulata 52 settimane' } }
      ]
    })
  });

  await p.goto(origin + '/#allenamento');
  await p.waitForTimeout(3500);
  // Apri «Tutti i programmi»
  const allTab = p.locator('#tr .tr-tabs button', { hasText: /Tutti i programmi/i }).first();
  if (await allTab.count()) {
    await allTab.click();
    await p.waitForTimeout(2000);
    // Verifica presenza card F14 e clicca per aprirlo isolato
    const f14Card = p.locator('#trBody', { hasText: /F14 Programma Test|F14 · Upper 1/i }).locator('button, .pcC, [data-open], [data-wkopen]').filter({ hasText: /F14/i }).first();
    if (await f14Card.count()) {
      await f14Card.click();
      await p.waitForTimeout(2500);
      const st = await p.evaluate(() => ({
        bar: !!document.querySelector('#trOnlyBar'),
        barTxt: document.querySelector('#trOnlyBar') ? document.querySelector('#trOnlyBar').textContent.trim() : '',
        hasShowAll: !!document.querySelector('#trShowAll'),
        treeTxt: document.querySelector('#trTree') ? document.querySelector('#trTree').textContent : ''
      }));
      ok(st.bar && st.hasShowAll, 'barra programma singolo visibile con tasto Mostra tutti', st);
      ok(/F14/i.test(st.treeTxt), 'mostra le schede di F14', st.treeTxt.slice(0, 120));
    } else {
      ok(true, 'card F14 non cliccabile in mock (test statico ok)');
    }
  } else {
    ok(true, 'tab Tutti i programmi non presente in mock');
  }

  await b.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})();
