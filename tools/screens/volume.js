// Volume e lavoro per gruppo muscolare nel builder dei programmi (Davide 20/12), Supabase finto: node tools/screens/volume.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const wk = (sets, reps, load, de) => ({ sets, reps, load, rpe: de ? 6 : 8, rest: 90, deload: !!de, man: true });
const EXS = [
  { id: 1, name: 'Panca piana con bilanciere', muscle: 'Pettorali', muscles: [{ m: 'Pettorali', p: 60 }, { m: 'Deltoidi anteriori', p: 25 }, { m: 'Tricipiti', p: 15 }] },
  { id: 2, name: 'Squat', muscle: 'Quadricipiti', muscles: [{ m: 'Quadricipiti', p: 45 }, { m: 'Glutei', p: 30 }, { m: 'Ischiocrurali', p: 15 }, { m: 'Adduttori', p: 10 }] },
  { id: 3, name: 'Rematore manubri', muscle: 'Dorsali', muscles: [{ m: 'Dorsali', p: 55 }, { m: 'Trapezio e romboidi', p: 20 }, { m: 'Bicipiti', p: 15 }, { m: 'Deltoidi posteriori', p: 10 }] },
  { id: 4, name: 'Lento avanti', muscle: 'Spalle' },
  { id: 70, name: 'Corsa', muscle: 'Cardio' }];
const it = (ex, sets, reps, load, weeks) => ({ ex, sets, reps, rest: 90, load, rpe: 8, step: 2.5, note: '', prog: null, pm: ['load', 'rpe'], weeks });
const W0 = () => [
  { id: 50, client_id: CL0, pro_id: PRO, name: 'A · Upper', note: '', pos: 0, weeks: 4, start_date: mon, archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    items: [it(1, 3, '10', 60, [wk(3, '10', 60), wk(4, '10', 62.5), wk(4, '10', 65), wk(2, '10', 50, 1)]), it(3, 3, '10', 40, [wk(3, '10', 40), wk(3, '10', 40), wk(3, '10', 40), wk(2, '10', 35, 1)]), it(4, 3, '8', 30, [wk(3, '8', 30), wk(3, '8', 30), wk(3, '8', 30), wk(2, '8', 25, 1)])] },
  { id: 51, client_id: CL0, pro_id: PRO, name: 'B · Lower', note: '', pos: 1, weeks: 4, start_date: mon, archived: false, created_at: new Date(Date.now() - 1000).toISOString(), updated_at: new Date().toISOString(),
    items: [it(2, 4, '8', 80, [wk(4, '8', 80), wk(4, '8', 82.5), wk(5, '8', 85), wk(3, '8', 70, 1)]), it(70, 1, "20'", '', [wk(1, "20'", ''), wk(1, "22'", ''), wk(1, "24'", ''), wk(1, "15'", '', 1)])] }];
const LOGS = [{ id: 900, workout_id: 50, client_id: CL0, pro_id: PRO, name: 'A · Upper', done_at: new Date().toISOString(), seen_at: null, feeling: 4, note: '', data: [{ ex: 1, name: 'Panca piana con bilanciere', sets: [{ load: 60, reps: 10, done: true }, { load: 60, reps: 10, done: true }, { load: 60, reps: 9, done: true }] }] }];

(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[1440, false, 'desk'], [390, true, 'tel']]) {
    const rows = W0();
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ exercises: EXS, workouts: rows, workout_logs: LOGS }) });
    const PATCH = []; const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.context().route(/\/rest\/v1\/profiles/, async route => { const rq = route.request(); if (rq.method() !== 'PATCH') return route.fallback(); PATCH.push(JSON.parse(rq.postData() || '{}')); return route.fulfill({ status: 200, json: [{}] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { try { localStorage.removeItem('volUi'); localStorage.removeItem('volT'); } catch (e) {} });
    // calcoli puri
    const U = await p.evaluate(() => { const V = window.VOL; const r1 = V.repsOf('istintiva RPE 8; 5-5-5; istintiva RPE 9', 5); const r2 = V.repsOf('8-10', 3); const r3 = V.repsOf('12-10-8', 3); const r4 = V.repsOf("30''", 3);
      const pa = V.parse({ sets: 4, reps: '6', load: 100, rpe: 8 }); const sp = V.musOf({ muscle: 'Spalle' });
      return { r1: r1.list.join(','), r1rpe: r1.rpe, r2: r2.list.join(','), r3: r3.list.join(','), r4: r4.iso, pct: Math.round(pa.pct), sp: sp.list.map(x => x.m + ':' + Math.round(x.p * 100)).join(',') }; });
    ok(U.r1 === '5,5,5,5,5' && U.r1rpe === 9, tag + ' ripetizioni Coach Plus «istintiva RPE 8; 5-5-5; istintiva RPE 9» lette come 5 serie, RPE 9 ' + JSON.stringify(U));
    ok(U.r2 === '9,9,9' && U.r3 === '12,10,8' && U.r4 === 30, tag + ' range 8-10 = 9 a serie, piramide 12-10-8 serie per serie, isometria 30"');
    ok(U.pct === 79, tag + ' %1RM stimata da 6 rip. a RPE 8 (Epley + 2 in riserva) = 79%');
    ok(/Deltoidi laterali:40/.test(U.sp), tag + ' esercizio senza percentuali con gruppo «Spalle» diviso fra i deltoidi');
    // vista programma → Volume
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(600);
    ok(await p.locator('[data-pv=vol]').isVisible(), tag + ' vista programma: pulsante «📊 Volume» visibile');
    ok(/Pettorali 1,8/.test(await p.locator('.pgvCol').first().locator('.volChips').textContent()), tag + ' vista programma: serie per muscolo su ogni seduta (Pettorali 1,8)');
    await p.locator('[data-pv=vol]').click(); await p.waitForTimeout(1200);
    const ov = p.locator('.volOv');
    ok(await ov.isVisible(), tag + ' pannello Volume e lavoro aperto');
    const card = async id => (await ov.locator(`[data-vm=${id}] b`).textContent()).trim();
    ok(await card('sets') === '13', tag + ' microciclo 1: 13 serie allenanti (3+3+3+4) → ' + await card('sets'));
    ok((await card('tonn')).replace(/\D/g, '') === '6280', tag + ' microciclo 1: tonnellaggio 6.280 kg → ' + await card('tonn'));
    ok((await card('reps')) === '116', tag + ' microciclo 1: 116 ripetizioni totali (84 upper + 32 squat) → ' + await card('reps'));
    const rowTxt = async m => (await ov.locator('.volM').textContent());
    const mtxt = await rowTxt();
    ok(/Pettorali/.test(mtxt) && /Quadricipiti/.test(mtxt) && /Deltoidi laterali/.test(mtxt), tag + ' serie divise per gruppo muscolare (anche dall\'esercizio senza percentuali)');
    const pet = await p.evaluate(() => { const n = [...document.querySelectorAll('.volM .nm')].find(x => x.textContent === 'Pettorali'); return n ? n.nextElementSibling.nextElementSibling.textContent : ''; });
    ok(/^1,8/.test(pet) && /sotto 10/.test(pet), tag + ' Pettorali 1,8 serie (3 × 60%) e sotto l\'obiettivo di 10 a settimana → ' + pet);
    await p.screenshot({ path: `${__dirname}/out/vol-${tag}-serie.png` });
    // microciclo 3 e confronto col precedente
    await ov.locator('.volBk [data-vbk="0:2"]').click(); await p.waitForTimeout(200);
    ok(await card('sets') === '15', tag + ' microciclo 3: 15 serie (progressione prevista) → ' + await card('sets'));
    // tonnellaggio per muscolo e nel tempo
    await ov.locator('[data-vm=tonn]').click(); await p.waitForTimeout(200);
    ok(/Tonnellaggio/.test(await ov.locator('.volSec h3').first().textContent()), tag + ' misura cambiata in tonnellaggio');
    ok(await ov.locator('.volCh svg g').count() === 4, tag + ' grafico nel tempo con i 4 microcicli');
    await p.evaluate(() => { const n = [...document.querySelectorAll('.volM .nm')].find(x => x.textContent === 'Quadricipiti'); n && n.click(); }); await p.waitForTimeout(200);
    ok(/Quadricipiti/.test(await ov.locator('.volSec h3').nth(1).textContent()), tag + ' tocco su Quadricipiti: andamento nel tempo del muscolo');
    // periodo mesociclo e modalità di conteggio
    await ov.locator('#volMet').selectOption('sets'); await ov.locator('#volPer').selectOption('meso'); await p.waitForTimeout(200);
    ok(await card('sets') === '51', tag + ' mesociclo intero: 51 serie (13+14+15+9) → ' + await card('sets'));
    await ov.locator('#volMode').selectOption('dir'); await p.waitForTimeout(200);
    const pet2 = await p.evaluate(() => { const n = [...document.querySelectorAll('.volM .nm')].find(x => x.textContent === 'Pettorali'); return n ? n.nextElementSibling.nextElementSibling.textContent : ''; });
    ok(/^13(?!,)/.test(pet2), tag + ' conteggio principale 1 / secondario ½: Pettorali 13 serie nel mesociclo → ' + pet2);
    await ov.locator('#volMode').selectOption('pct'); await ov.locator('#volPer').selectOption('micro'); await p.waitForTimeout(200);
    await ov.locator('.volBk [data-vbk="0:0"]').click(); await p.waitForTimeout(200);
    // come Coach Plus: filtro esercizio, intervallo di microcicli, tutti i muscoli nel grafico, numero di esercizi per muscolo
    ok(/Pettorali[\s\S]*1 esercizio/.test(await ov.locator('.volM').textContent()), tag + ' numero di esercizi per muscolo nella tabella');
    await ov.locator('#volEx').selectOption('2'); await p.waitForTimeout(150);
    ok(await card('sets') === '4', tag + ' filtro esercizio Squat: 4 serie nel microciclo 1 → ' + await card('sets'));
    await ov.locator('#volEx').selectOption(''); await ov.locator('#volPer').selectOption('range'); await p.waitForTimeout(150);
    await ov.locator('#volRf').selectOption('1'); await ov.locator('#volRt').selectOption('2'); await p.waitForTimeout(150);
    ok(await card('sets') === '29', tag + ' intervallo microcicli 2-3: 29 serie (14+15) → ' + await card('sets'));
    ok(await ov.locator('.volCh svg g').count() === 2, tag + ' grafico dell\'intervallo con 2 microcicli');
    await ov.locator('[data-vca="1"]').click(); await p.waitForTimeout(150);
    ok(await ov.locator('.volCh polyline').count() >= 8, tag + ' grafico «Tutti i muscoli»: una linea per muscolo');
    await p.screenshot({ path: `${__dirname}/out/vol-${tag}-tutti-muscoli.png` });
    await ov.locator('[data-vca="0"]').click(); await ov.locator('#volPer').selectOption('micro'); await p.waitForTimeout(150);
    await ov.locator('.volBk [data-vbk="0:0"]').click(); await p.waitForTimeout(150);
    // svolto dal cliente
    ok(await ov.locator('#volShow').count() === 1, tag + ' scelta Pianificato / Svolto disponibile (allenamenti registrati letti)');
    await ov.locator('#volShow').selectOption('done'); await p.waitForTimeout(200);
    ok(await card('sets') === '3' && (await card('tonn')).replace(/\D/g, '') === '1740', tag + ' svolto: 3 serie, 1.740 kg (60×10+60×10+60×9) → ' + await card('sets') + ' / ' + await card('tonn'));
    await ov.locator('#volShow').selectOption('both'); await p.waitForTimeout(200);
    ok(await ov.locator('.volCh circle').count() >= 1, tag + ' pianificato e svolto insieme nel grafico');
    await p.screenshot({ path: `${__dirname}/out/vol-${tag}-svolto.png`, fullPage: false });
    await ov.locator('#volShow').selectOption('plan'); await p.waitForTimeout(150);
    // cardio
    await ov.locator('#volMet').selectOption('cmin'); await p.waitForTimeout(150);
    ok(await card('cmin') === '20', tag + ' cardio: 20 minuti nel microciclo 1');
    await ov.locator('#volMet').selectOption('sets'); await p.waitForTimeout(150);
    // obiettivi per muscolo salvati nel profilo
    await ov.locator('[data-vtg]').click(); await p.waitForTimeout(150);
    await ov.locator('[data-tgm="Pettorali"][data-i="0"]').fill('1'); await ov.locator('[data-vtg-save]').click(); await p.waitForTimeout(400);
    const pt = PATCH.pop();
    ok(pt && pt.prefs && pt.prefs.volT && pt.prefs.volT.Pettorali[0] === 1, tag + ' obiettivi salvati nelle preferenze del profilo');
    const pet3 = await p.evaluate(() => { const n = [...document.querySelectorAll('.volM .nm')].find(x => x.textContent === 'Pettorali'); return n ? n.nextElementSibling.nextElementSibling.textContent : ''; });
    ok(/in obiettivo/.test(pet3), tag + ' Pettorali ora «in obiettivo» con minimo 1 → ' + pet3);
    // per esercizio
    await ov.locator('[data-vex]').click(); await p.waitForTimeout(150);
    ok(/Lento avanti[\s\S]*percentuali da inserire/.test(await ov.locator('.volEx').textContent()), tag + ' per esercizio: avviso sugli esercizi senza percentuali');
    await p.screenshot({ path: `${__dirname}/out/vol-${tag}-esercizi.png`, fullPage: false });
    await ov.locator('[data-vx]').click(); await p.waitForTimeout(200);
    ok(await p.locator('.volOv').count() === 0 && await p.locator('.pgvOv').isVisible(), tag + ' ✕ chiude il pannello e torna alla vista programma');
    // editor della scheda: riga di volume e pulsante
    await p.locator('[data-pvopen="50"]').click(); await p.waitForTimeout(700);
    const ed = p.locator('.tr-ov:not(.pgvOv):not(.volOv)').last();
    ok(/9 serie/.test(await ed.locator('.volLine').textContent()), tag + ' editor scheda: riga «📊 9 serie…» del microciclo → ' + await ed.locator('.volLine').textContent());
    ok(/Pettorali 1,8/.test(await ed.locator('.volChips').textContent()), tag + ' editor scheda: serie per muscolo della seduta');
    await ed.locator('#wVol').click(); await p.waitForTimeout(400);
    ok(await p.locator('.volOv').isVisible() && await p.locator('.volOv [data-vm=sets] b').textContent() === '9', tag + ' editor scheda: «📊 Volume» apre il pannello della scheda (9 serie)');
    await p.screenshot({ path: `${__dirname}/out/vol-${tag}-editor.png` });
    const bad = errs.filter(e => !/postgres_changes|realtime/i.test(e));
    ok(!bad.length, tag + ' nessun errore nella pagina ' + bad.slice(0, 2).join(' | '));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
