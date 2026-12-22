// Nuova seduta nel microciclo e Copia microciclo con progressione di blocco, Supabase finto: node tools/screens/microcp.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 90, load: 40, rpe: 7, step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const EXS = [{ id: 1, name: 'Panca piana con bilanciere', cat: 'Petto' }, { id: 2, name: 'Squat', cat: 'Gambe' }, { id: 3, name: 'Rematore manubri', cat: 'Schiena' }, { id: 70, name: 'Corsa', cat: 'Cardio' }];
const W0 = (cl, more) => ['A · Upper', 'B · Lower'].map((n, j) => ({ id: 50 + j, client_id: cl, pro_id: PRO, name: n, note: '', pos: j, weeks: 4, start_date: mon, archived: false, created_at: new Date(Date.now() - j * 1000).toISOString(), updated_at: new Date().toISOString(), cycle: null, items: [it(1 + j, 3, '10'), it(3, 2, '8-12')] })).concat(more || []);
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[1440, false, 'desk'], [390, true, 'tel']]) {
    const rows = W0(CL0); let nid = 90;
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ exercises: EXS, workouts: rows }) });
    const PATCH = [], POST = []; const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.context().route(/\/rest\/v1\/(workouts|profiles)/, async route => { const rq = route.request(), m = rq.method(); if (m !== 'PATCH' && m !== 'POST') return route.fallback();
      const u = new URL(rq.url()), prof = /profiles/.test(u.pathname), body = JSON.parse(rq.postData() || '{}');
      let row; if (m === 'POST') { row = Object.assign({ id: ++nid, created_at: new Date().toISOString(), archived: false }, body); if (!prof) { rows.push(row); POST.push(row); } }
      else { const id = (u.searchParams.get('id') || '').replace('eq.', ''); PATCH.push({ t: prof ? 'p' : 'w', id: prof ? id : +id, body }); row = prof ? Object.assign({ id }, body) : Object.assign(rows.find(x => x.id === +id) || {}, body); }
      return route.fulfill({ status: m === 'POST' ? 201 : 200, json: (rq.headers()['accept'] || '').includes('pgrst.object') ? row : [row] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (window.DC && DC.prof) DC.prof.prefs = Object.assign({}, DC.prof.prefs, { autosave: true }); try { localStorage.removeItem('newSesAll'); } catch (e) {} });
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    ok(await p.evaluate(() => MCP.newAll()) === true, tag + ' impostazione di base: nuova seduta in tutti i microcicli');
    // 1) vista completa → + Seduta → Corsa Interval Training, in tutti i microcicli
    await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(500);
    ok(await p.locator('[data-pv=addses]').isVisible(), tag + ' vista programma: tasto «+ Seduta» visibile');
    ok(await p.locator('[data-pv=cpmc]').isVisible(), tag + ' vista programma: tasto «Copia microciclo» visibile');
    await p.screenshot({ path: `${__dirname}/out/mc-${tag}-vista.png` });
    await p.locator('[data-pv=addses]').click(); await p.waitForTimeout(300);
    await p.screenshot({ path: `${__dirname}/out/mc-${tag}-nuova-seduta.png` });
    await p.locator('input[name=mcpS][value=int]').check(); await p.locator('#mcpGo').click(); await p.waitForTimeout(600);
    const ed = p.locator('.tr-ov:not(.pgvOv)').last();
    ok((await ed.locator('#wN').inputValue()).includes('Corsa Interval Training'), tag + ' editor della nuova seduta aperto con il nome giusto');
    await ed.locator('#wS').click(); await p.waitForTimeout(800);
    let po = POST.pop();
    ok(po && po.weeks === 4 && po.items[0].ex === 70 && po.items[0].weeks.map(x => x.sets).join() === '7,8,9,10' && !(po.cycle && po.cycle.only), tag + ' salvata: Corsa, 7→10 ripetute, in tutti i microcicli ' + JSON.stringify(po && po.items[0].weeks.map(x => x.sets)));
    await p.waitForTimeout(400);
    ok(await p.locator('.pgvCol').count() === 3, tag + ' vista programma: ora 3 sedute nel microciclo');
    // 2) + Seduta vuota solo nel microciclo 2
    await p.locator('[data-pv=addses]').click(); await p.waitForTimeout(300);
    await p.locator('input[name=mcpS][value=w50]').check(); await p.locator('#mcpK').selectOption({ value: '1' }); await p.locator('#mcpN').fill('D · Mobilità'); await p.locator('#mcpGo').click(); await p.waitForTimeout(600);
    await p.locator('.tr-ov:not(.pgvOv)').last().locator('#wS').click(); await p.waitForTimeout(800);
    po = POST.pop();
    ok(po && po.cycle && JSON.stringify(po.cycle.only) === '[1]' && /Mobilità/.test(po.name), tag + ' seduta solo nel microciclo 2 (cycle.only=[1])');
    ok(await p.locator('.pgvCol').count() === 4, tag + ' microciclo 2: 4 sedute');
    await p.locator('[data-pvd="1"]').click(); await p.waitForTimeout(200);
    ok(await p.locator('.pgvCol').count() === 3, tag + ' microciclo 3: la seduta del solo microciclo 2 non c\'è');
    await p.locator('[data-pvs="0"]').click(); await p.waitForTimeout(200);
    // 3) Copia microciclo 1 → tutti, con +1 serie a microciclo (volume)
    await p.locator('[data-pv=cpmc]').click(); await p.waitForTimeout(300);
    await p.locator('#mcpB').selectOption('vol'); await p.waitForTimeout(200);
    ok((await p.locator('.mcpPv').textContent()).includes('6x10'), tag + ' anteprima: 3x10 diventa 6x10 al microciclo 4');
    await p.screenshot({ path: `${__dirname}/out/mc-${tag}-copia.png` });
    await p.locator('#mcpOk').click(); await p.waitForTimeout(2600);
    const pa = PATCH.filter(x => x.id === 50).pop(), pb = PATCH.filter(x => x.id === 51).pop();
    ok(pa && pa.body.items[0].weeks.map(x => x.sets).join() === '3,4,5,6', tag + ' A salvata: serie 3,4,5,6 ' + JSON.stringify(pa && pa.body.items[0].weeks.map(x => x.sets)));
    ok(pb && pb.body.items[1].weeks.map(x => x.sets).join() === '2,3,4,5', tag + ' B salvata: serie 2,3,4,5');
    // 4) editor della scheda: Copia microciclo con accumulo e scarico, anche nelle altre sedute
    await p.locator('[data-pvopen="50"]').click(); await p.waitForTimeout(600);
    const e2 = p.locator('.tr-ov:not(.pgvOv)').last();
    ok(await e2.locator('[data-wns]').isVisible(), tag + ' editor: tasto «+ Seduta» accanto a Copia microciclo');
    const n0 = PATCH.length;
    await e2.locator('[data-wcp]').click(); await p.waitForTimeout(300);
    ok(await p.locator('#mcpB').isVisible(), tag + ' editor: Copia microciclo apre la scelta con progressione');
    await p.locator('#mcpB').selectOption('acc'); await p.waitForTimeout(200);
    ok(await p.locator('#mcpDe').isChecked(), tag + ' accumulo: scarico finale spuntato da solo');
    await p.locator('#mcpOk').click(); await p.waitForTimeout(3000);
    const p51 = PATCH.slice(n0).filter(x => x.id === 51).pop(), p50 = PATCH.slice(n0).filter(x => x.id === 50).pop();
    ok(p51 && p51.body.items[0].weeks[3].deload === true && p51.body.items[0].weeks[2].sets === 4, tag + ' altra seduta salvata con accumulo e scarico ' + JSON.stringify(p51 && p51.body.items[0].weeks.map(x => x.sets + (x.deload ? 'd' : ''))));
    ok(p50 && p50.body.items[0].weeks[3].deload === true, tag + ' questa seduta salvata in automatico con lo scarico');
    // 5) impostazione: nuova seduta solo nel microciclo
    await p.evaluate(() => MCP.setNewAll(false)); await p.waitForTimeout(200);
    ok(PATCH.some(x => x.t === 'p' && x.body.prefs && x.body.prefs.newSesAll === false), tag + ' impostazione salvata nel profilo (prefs.newSesAll)');
    await e2.locator('[data-wns]').click(); await p.waitForTimeout(300);
    ok(await p.locator('input[name=mcpA][value="0"]').isChecked(), tag + ' con l\'impostazione spenta la finestra propone «solo nel microciclo»');
    await p.locator('[data-mx]').last().click();
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS ' + errs.slice(0, 2).join(' | '));
    await p.close();
  }
  // cliente: la seduta solo nel microciclo 2 non compare nel microciclo 1
  { const extra = () => ({ exercises: EXS, workouts: W0(CL0, [{ id: 60, client_id: CL0, pro_id: PRO, name: 'C · Solo micro 2', note: '', pos: 3, weeks: 4, start_date: mon, archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), cycle: { only: [1] }, items: [it(2, 3, '10')] }]) });
    const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra }); const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    for (let n = 0; n < 3 && await p.locator('.pmC [data-go=""]').count(); n++) { await p.locator('.pmC [data-go=""]').first().click(); await p.waitForTimeout(300); }
    await p.locator('#trTree details.cyOth > summary').click(); await p.waitForTimeout(600); // settimane lazy: si caricano all'apertura
    const m1 = await p.locator('#trTree .cyMi').nth(0).innerHTML(), m2 = await p.locator('#trTree .cyMi').nth(1).innerHTML();
    ok(!m1.includes('Solo micro 2') && m2.includes('Solo micro 2'), 'cliente: la seduta compare solo nel microciclo 2');
    await p.screenshot({ path: `${__dirname}/out/mc-cliente.png` });
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, 'cliente nessun errore JS ' + errs.slice(0, 2).join(' | '));
    await p.close(); }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
