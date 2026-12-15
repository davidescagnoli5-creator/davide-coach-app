// Vista completa del programma + barra dell'editor riducibile, Supabase finto: node tools/screens/progview.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const extra = () => ({
  exercises: [{ id: 1, name: 'Panca piana con bilanciere', cat: 'Petto' }, { id: 2, name: 'Squat', cat: 'Gambe' }, { id: 3, name: 'Rematore manubri', cat: 'Schiena' }, { id: 4, name: 'Piegamenti a terra', cat: 'Petto' }],
  workouts: ['A · Upper', 'B · Lower', 'C · Total body'].map((n, j) => ({ id: 50 + j, client_id: CL0, pro_id: PRO, name: n, note: '', pos: j, weeks: 4, start_date: mon, archived: false, created_at: new Date(Date.now() - j * 1000).toISOString(), updated_at: new Date().toISOString(), cycle: null, items: [it(1 + j % 2, 3, '6-12'), it(3, 2, '8-12'), it(4, 2, '5-10')] })),
});
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'desk']]) {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra });
    const PATCH = [];
    await p.context().route(/\/rest\/v1\/workouts/, async route => { const rq = route.request(); if (rq.method() !== 'PATCH') return route.fallback();
      const u = new URL(rq.url()), id = +(u.searchParams.get('id') || '').replace('eq.', ''), body = JSON.parse(rq.postData() || '{}'); PATCH.push({ id, body });
      const row = Object.assign({}, extra().workouts.find(x => x.id === id), body); return route.fulfill({ json: (rq.headers()['accept'] || '').includes('pgrst.object') ? row : [row] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (window.DC && DC.prof) DC.prof.prefs = Object.assign({}, DC.prof.prefs, { autosave: true }); });
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    const full = p.locator('[data-gfull]').first();
    ok(await full.isVisible(), tag + ' freccia › sul programma visibile'); await p.screenshot({ path: `${__dirname}/out/pv-${tag}-albero.png` });
    await full.click(); await p.waitForTimeout(500);
    const ov = p.locator('.pgvOv'); ok(await ov.isVisible(), tag + ' vista completa aperta');
    ok(await p.locator('.pgvCol').count() === 3, tag + ' tre allenamenti affiancati');
    ok((await p.locator('.pgvNv .g b').textContent()).includes('Microciclo 1 di 4'), tag + ' parte dal microciclo in corso (1)');
    await p.screenshot({ path: `${__dirname}/out/pv-${tag}-micro1.png` });
    await p.locator('[data-pvd="1"]').click(); await p.waitForTimeout(200);
    ok((await p.locator('.pgvNv .g b').textContent()).includes('Microciclo 2'), tag + ' freccia › passa al microciclo 2');
    const inp = p.locator('[data-pvc="51|0|1"]'); await inp.fill('4x5 @100 R8'); await inp.press('Tab'); await p.waitForTimeout(2200);
    const pt = PATCH.find(x => x.id === 51);
    ok(pt && pt.body.items[0].weeks[1].sets === 4 && pt.body.items[0].weeks[1].load === 100 && pt.body.items[0].weeks[1].man, tag + ' modifica microciclo 2 di B salvata da sola (autosave)');
    ok(pt && pt.body.items[0].weeks[0].sets === 3, tag + ' microciclo 1 non toccato');
    if (mob) { const sx = await p.locator('.pgvCols').evaluate(e => e.scrollWidth > e.clientWidth); ok(sx, tag + ' allenamenti scorrevoli di lato sul telefono'); }
    // azioni ⋯ : sposta giù e togli, poi annulla
    await p.locator('[data-pvmo="50|0"]').click(); await p.waitForTimeout(150);
    await p.locator('[data-pvrm="50|0"]').click(); await p.waitForTimeout(150);
    ok(await p.locator('[data-pvcol="0"] .pgvR').count() === 2, tag + ' esercizio tolto');
    await p.locator('[data-pv=undo]').click(); await p.waitForTimeout(150);
    ok(await p.locator('[data-pvcol="0"] .pgvR').count() === 3, tag + ' Annulla lo rimette');
    // vista per allenamento
    await p.locator('[data-pvm=wk]').click(); await p.waitForTimeout(200);
    ok(await p.locator('.pgvTb input').count() === 12, tag + ' un allenamento in tutti i 4 microcicli (3 esercizi × 4)');
    await p.screenshot({ path: `${__dirname}/out/pv-${tag}-allenamento.png` });
    await p.locator('[data-pvm=micro]').click(); await p.waitForTimeout(200);
    // Apri scheda completa e ritorno
    await p.locator('[data-pvopen="52"]').click(); await p.waitForTimeout(500);
    ok(await p.locator('.tr-ov:not(.pgvOv) #wS').isVisible(), tag + ' «Apri» porta all\'editor completo della scheda');
    ok(await p.locator('.tr-ov:not(.pgvOv) .trWkT .on').textContent().then(t => t.includes('Micro 2')), tag + ' editor aperto sullo stesso microciclo');
    // barra in basso
    const ft = p.locator('.tr-ov:not(.pgvOv) .tr-ft');
    if (mob) {
      const h0 = (await ft.boundingBox()).height; await p.screenshot({ path: `${__dirname}/out/pv-${tag}-barra-completa.png` });
      await ft.locator('.ftTg').click(); await p.waitForTimeout(200);
      const h1 = (await ft.boundingBox()).height; ok(h1 < h0 / 2, tag + ` barra essenziale (${Math.round(h0)} → ${Math.round(h1)} px)`);
      ok(await ft.locator('#wS').isVisible() && await ft.locator('[data-ph=undo]').isVisible() && !(await ft.locator('#wC').isVisible()), tag + ' essenziale: Annulla e Salva scheda sì, Assegna no');
      await p.screenshot({ path: `${__dirname}/out/pv-${tag}-barra-essenziale.png` });
      await ft.locator('.ftTg').click(); await p.waitForTimeout(200);
      ok(!(await ft.isVisible()) && await p.locator('.ftPill:not([hidden])').isVisible(), tag + ' barra nascosta, resta il tondino');
      await p.screenshot({ path: `${__dirname}/out/pv-${tag}-barra-nascosta.png` });
      await p.locator('.tr-ov:not(.pgvOv) [data-tvk="0"]').click(); await p.waitForTimeout(200);
      ok(!(await ft.isVisible()), tag + ' resta nascosta dopo un ridisegno');
      await p.locator('.ftPill:not([hidden])').click(); await p.waitForTimeout(200);
      ok(await ft.locator('#wS').isVisible() && await p.locator('.tr-ov:not(.pgvOv)').count() === 1, tag + ' il tondino la riapre (editor ancora aperto)');
      await p.evaluate(() => FTMIN.set('full')); await p.waitForTimeout(100); // torna completa
    } else ok(!(await ft.locator('.ftTg').isVisible()) && await ft.locator('#wC').isVisible(), tag + ' su computer barra completa come prima');
    await p.locator('.tr-ov:not(.pgvOv) [data-x]').first().click(); await p.waitForTimeout(400);
    ok(await p.locator('.tr-ov:not(.pgvOv)').count() === 0 && await ov.isVisible(), tag + ' chiuso l\'editor si torna alla vista completa');
    await p.locator('[data-pv=x]').click(); await p.waitForTimeout(400);
    ok(!(await ov.count()), tag + ' ✕ chiude la vista');
    const errs = (p._errs || []).filter(m => !/realtime|postgres_changes/.test(m)); ok(!errs.length, tag + ' nessun errore JS (esclusi quelli del realtime finto) ' + errs.join(' | '));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
