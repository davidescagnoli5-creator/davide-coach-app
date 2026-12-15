// Sostituzione esercizio solo in alcuni microcicli, Supabase finto: node tools/screens/exswap.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const EXS = [{ id: 1, name: 'Panca piana con bilanciere', cat: 'Petto' }, { id: 2, name: 'Squat', cat: 'Gambe' }, { id: 3, name: 'Rematore manubri', cat: 'Schiena' }, { id: 4, name: 'Piegamenti a terra', cat: 'Petto' }, { id: 5, name: 'Trazioni alla sbarra', cat: 'Schiena' }];
const extra = (cl, exw) => () => ({
  exercises: EXS,
  workouts: ['A · Upper', 'B · Lower'].map((n, j) => ({ id: 50 + j, client_id: cl, pro_id: PRO, name: n, note: '', pos: j, weeks: 4, start_date: mon, archived: false, created_at: new Date(Date.now() - j * 1000).toISOString(), updated_at: new Date().toISOString(), cycle: null, items: [Object.assign(it(1 + j, 3, '6-12'), j === 0 && exw ? { exw } : {}), it(3, 2, '8-12')] })),
});
const pick = async (p, name) => { await p.waitForSelector('#pL [data-pk]'); await p.locator('#pL .xl-it', { hasText: name }).first().click(); await p.waitForTimeout(250); };
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'desk']]) {
    const ex = extra(CL0);
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: ex });
    const PATCH = []; const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.context().route(/\/rest\/v1\/(workouts|profiles)/, async route => { const rq = route.request(); if (rq.method() !== 'PATCH') return route.fallback();
      const u = new URL(rq.url()), id = (u.searchParams.get('id') || '').replace('eq.', ''), body = JSON.parse(rq.postData() || '{}'); PATCH.push({ t: /profiles/.test(u.pathname) ? 'p' : 'w', id: /profiles/.test(u.pathname) ? id : +id, body });
      const row = /profiles/.test(u.pathname) ? Object.assign({ id }, body) : Object.assign({}, ex().workouts.find(x => x.id === +id), body); return route.fulfill({ json: (rq.headers()['accept'] || '').includes('pgrst.object') ? row : [row] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (window.DC && DC.prof) DC.prof.prefs = Object.assign({}, DC.prof.prefs, { autosave: true }); try { localStorage.removeItem('swapExPro'); } catch (e) {} });
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    // 1) vista completa, predefinito «tutti»: nessuna domanda, cambia in tutti i microcicli (come prima)
    await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(500);
    await p.locator('[data-pvsw="50|0"]').first().click(); await pick(p, 'Piegamenti');
    ok(!(await p.locator('[data-esw]').count()), tag + ' predefinito: nessuna domanda');
    await p.waitForTimeout(2200);
    let pt = PATCH.filter(x => x.id === 50).pop();
    ok(pt && pt.body.items[0].ex === 4 && !pt.body.items[0].exw, tag + ' predefinito: cambiato in tutti i microcicli (ex=4, nessuna eccezione)');
    // 2) impostazione generale «chiedi ogni volta» (Aspetto)
    await p.evaluate(() => EXSWAP.setGeneral('ask')); await p.waitForTimeout(200);
    ok(PATCH.some(x => x.t === 'p' && x.body.prefs && x.body.prefs.swapEx === 'ask'), tag + ' impostazione generale salvata nel profilo (prefs.swapEx)');
    await p.locator('[data-pvd="1"]').click(); await p.waitForTimeout(200); // microciclo 2
    await p.locator('[data-pvsw="50|0"]').first().click(); await pick(p, 'Trazioni');
    ok(await p.locator('[data-esw="one"]').isVisible(), tag + ' «chiedi»: compare la scelta dei microcicli');
    await p.screenshot({ path: `${__dirname}/out/xs-${tag}-domanda.png` });
    await p.locator('[data-esw="one"]').click(); await p.waitForTimeout(2200);
    pt = PATCH.filter(x => x.id === 50).pop();
    ok(pt && pt.body.items[0].ex === 4 && pt.body.items[0].exw && pt.body.items[0].exw['1'] === 5 && Object.keys(pt.body.items[0].exw).length === 1, tag + ' solo microciclo 2: base resta 4, eccezione {1:5}');
    ok((await p.locator('[data-pvcol="0"] .pgvR .nm').first().textContent()).includes('Trazioni'), tag + ' microciclo 2 mostra Trazioni');
    await p.locator('[data-pvd="1"]').click(); await p.waitForTimeout(200);
    ok((await p.locator('[data-pvcol="0"] .pgvR .nm').first().textContent()).includes('Piegamenti'), tag + ' microciclo 3 resta Piegamenti');
    // «dal microciclo in poi» dal 3
    await p.locator('[data-pvsw="50|0"]').first().click(); await pick(p, 'Panca');
    await p.locator('[data-esw="from"]').click(); await p.waitForTimeout(2200);
    pt = PATCH.filter(x => x.id === 50).pop();
    ok(pt && JSON.stringify(pt.body.items[0].exw) === JSON.stringify({ 1: 5, 2: 1, 3: 1 }), tag + ' dal microciclo 3 in poi: ' + JSON.stringify(pt && pt.body.items[0].exw));
    // vista per allenamento: segnalino delle eccezioni
    await p.locator('[data-pvm=wk]').click(); await p.waitForTimeout(200);
    ok((await p.locator('.pgvTb .exswT').first().textContent()).includes('micro 2'), tag + ' tabella: segnala gli esercizi diversi per microciclo');
    await p.screenshot({ path: `${__dirname}/out/xs-${tag}-tabella.png` });
    await p.locator('[data-pvm=micro]').click(); await p.waitForTimeout(200);
    // annulla nella vista completa
    await p.locator('[data-pv=undo]').click(); await p.waitForTimeout(2200);
    pt = PATCH.filter(x => x.id === 50).pop();
    ok(pt && JSON.stringify(pt.body.items[0].exw) === JSON.stringify({ 1: 5 }), tag + ' Annulla rimette com\'era');
    // 3) editor della scheda: impostazione della scheda «solo microciclo aperto» prevale
    await p.locator('[data-pvopen="51"]').click(); await p.waitForTimeout(600);
    const ed = p.locator('.tr-ov:not(.pgvOv)').last();
    ok(await ed.locator('#wSwM').isVisible(), tag + ' editor: scelta «Quando sostituisci un esercizio» visibile');
    await ed.locator('#wSwM').selectOption('one'); await p.waitForTimeout(200);
    await ed.locator('[data-exsw="0"]').click(); await pick(p, 'Trazioni');
    ok(!(await p.locator('[data-esw]').count()), tag + ' scheda «solo microciclo aperto»: niente domanda');
    await p.screenshot({ path: `${__dirname}/out/xs-${tag}-editor.png` });
    ok((await ed.locator('.exswT').first().textContent()).includes('solo in questo microciclo'), tag + ' editor: etichetta «solo in questo microciclo»');
    await p.waitForTimeout(2500);
    pt = PATCH.filter(x => x.id === 51).pop();
    ok(pt && pt.body.items[0].ex === 2 && pt.body.items[0].exw && Object.keys(pt.body.items[0].exw).length === 1 && Object.values(pt.body.items[0].exw)[0] === 5, tag + ' editor: salvato solo nel microciclo aperto ' + JSON.stringify(pt && pt.body.items[0].exw));
    ok(pt && pt.body.cycle && pt.body.cycle.swap === 'one', tag + ' scelta della scheda salvata (cycle.swap)');
    ok(PATCH.some(x => x.id === 50 && x.body.cycle && x.body.cycle.swap === 'one'), tag + ' scelta copiata nell\'altra scheda del programma');
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS ' + errs.slice(0, 2).join(' | '));
    await p.close();
  }
  // cliente: vede l'esercizio del microciclo in corso
  for (const [w, mob, tag] of [[390, true, 'tel']]) {
    const CLc = '00000000-0000-4000-8000-000000000100';
    const p = await page(b, { role: 'client', w, h: 844, mobile: mob, extra: extra(CLc, { 0: 5 }) });
    const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    for (let n = 0; n < 3 && await p.locator('.pmC [data-go=""]').count(); n++) { await p.locator('.pmC [data-go=""]').first().click(); await p.waitForTimeout(300); }
    const card = p.locator('[data-w="50"]').first();
    if (await card.count()) { await card.click(); await p.waitForTimeout(600); }
    else { const tr = p.locator('#trTree [data-gk], #trTree [data-wid], #trTree button').first(); if (await tr.count()) { await tr.click(); await p.waitForTimeout(600); } }
    const body = await p.locator('body').textContent();
    ok(body.includes('Trazioni alla sbarra') && !body.includes('Panca piana con bilanciere'), 'cliente: nel microciclo 1 vede Trazioni (eccezione) e non Panca');
    await p.screenshot({ path: `${__dirname}/out/xs-cliente-${tag}.png` });
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, 'cliente nessun errore JS ' + errs.slice(0, 2).join(' | '));
    await p.close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
