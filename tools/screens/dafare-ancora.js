// Davide 19/12: Dashboard del cliente. «Da fare ancora» chiuso a ogni ingresso col numeretto, apribile dal titolo;
// riepilogo del mattino a elenco puntato (allenamento solo col nome della seduta, alimentazione, integrazione, giornata).
// node tools/screens/dafare-ancora.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const start = ymd(new Date(Date.now() - 2 * 864e5)), PROG = 'Programma 8 Settimane - Davide Scagnoli (Fase 1)';
(async () => { const srv = await serve(8500 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra: () => ({
      messages: [{ id: 9, client_id: CL0, pro_id: PRO, sender: PRO, body: 'Come va?', created_at: new Date().toISOString(), read_at: null }],
      workouts: ['Upper A', 'Legs B'].map((s, i) => ({ id: 70 + i, client_id: CL0, pro_id: PRO, name: PROG + ' · ' + s, items: [{ ex: 1, sets: 3, reps: '8' }], weeks: 4, start_date: start, pos: i, archived: false, created_at: new Date().toISOString(), cycle: null })),
      workout_logs: [], health_days: [],
      supp_plans: [{ id: 1, client_id: CL0, pro_id: PRO, plan: { name: 'Integrazione', start, nweeks: 4, items: [{ name: 'Creatina monoidrato (Creapure)', dose: '5 g' }, { name: 'Vitamina D3', dose: '2000 UI' }] } }]
    }) });
    await p.addInitScript(() => { const f = d => { const z = new Date(Date.now() - d * 864e5); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
      const days = [{ day: f(0), hrv: 45, readiness: 70, sleepMin: 416 }, ...[2, 3, 4, 5, 6].map(d => ({ day: f(d), hrv: 55, readiness: 82, sleepMin: 450 }))];
      if (!localStorage.getItem('appsalute')) localStorage.setItem('appsalute', JSON.stringify({ _uid: '00000000-0000-4000-8000-000000000100', wd: { oura: days } })); });
    await p.goto(`${origin}/#oggi`); await p.waitForTimeout(4000); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => (x.closest('[data-bn-overlay]') || x).remove()));
    const st = () => p.evaluate(() => { const b = document.getElementById('cmpBox'); if (!b) return null; const h = b.querySelector('h2');
      return { h2: h.textContent.replace(/\d+|Tocca per aprire/g, '').trim(), cnt: +((h.querySelector('.cm-cnt') || {}).textContent || 0), folded: b.classList.contains('folded'), vis: [...b.querySelectorAll('.cm-now .cm-i')].filter(x => x.offsetParent).length, n: b.querySelectorAll('.cm-now .cm-i').length }; });
    let r = await st();
    ok(r && r.h2 === 'Da fare ancora', w + ': titolo «Da fare ancora»', r);
    ok(r && r.cnt >= 1 && r.cnt === r.n, w + ': numeretto = cose da fare (' + (r && r.cnt) + ')', r);
    ok(r && r.folded && r.vis === 0, w + ': chiuso all\'ingresso', r);
    const m = await p.evaluate(() => { const c = document.getElementById('mnCard'); return c && !c.hidden ? [...c.querySelectorAll('ul.tx li')].map(x => x.textContent) : null; });
    ok(m && m.length >= 3, w + ': riepilogo del mattino a elenco puntato (' + (m && m.length) + ' punti)', m);
    ok(m && m.some(t => t === 'Allenamento: Upper A.'), w + ': allenamento solo col nome della seduta', m);
    ok(m && !m.join(' ').includes('Programma 8'), w + ': niente nome del programma', m);
    ok(m && m.some(t => /^Alimentazione:/.test(t)), w + ': punto alimentazione', m);
    ok(m && m.some(t => /^Integrazione: Creatina monoidrato, Vitamina D3/.test(t)), w + ': punto integrazione', m);
    ok(m && m.some(t => /^Corpo: HRV 45 \(sotto la media 55\), prontezza 70 ↓.*intensità moderata/.test(t)), w + ': punto wearable direzionale (HRV sotto la media → intensità moderata)', m);
    await p.locator('#mnCard').screenshot({ path: `tools/screens/out/dafare-mattino-${w}.png` }); await p.locator('#cmpBox').screenshot({ path: `tools/screens/out/dafare-chiuso-${w}.png` });
    await p.locator('#cmpBox h2').click(); await p.waitForTimeout(400);
    r = await st(); ok(r && !r.folded && r.vis === r.n, w + ': si apre toccando il titolo', r);
    await p.locator('#cmpBox').screenshot({ path: `tools/screens/out/dafare-aperto-${w}.png` });
    await p.evaluate(() => { location.hash = '#profilo'; }); await p.waitForTimeout(700);
    await p.evaluate(() => { location.hash = '#oggi'; }); await p.waitForTimeout(1200);
    r = await st(); ok(r && r.folded, w + ': di nuovo chiuso tornando in Dashboard', r);
    await p.reload(); await p.waitForTimeout(4000);
    r = await st(); ok(r && r.folded && r.cnt >= 1, w + ': chiuso anche riaprendo l\'app', r);
    ok(!(p._errs || []).length, w + ': nessun errore JS', p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
