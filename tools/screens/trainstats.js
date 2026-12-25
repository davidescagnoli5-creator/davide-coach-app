// Andamento allenamento nel tempo (Davide 25/12), Supabase finto: node tools/screens/trainstats.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const d0 = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 84); return d; })(), plus = n => { const d = new Date(d0); d.setDate(d.getDate() + n); d.setHours(12, 0, 0, 0); return d.toISOString(); };
const EXS = [
  { id: 1, name: 'Panca piana con bilanciere', kind: 'Forza', muscle: 'Pettorali', muscles: [{ m: 'Pettorali', p: 60 }, { m: 'Deltoidi anteriori', p: 25 }, { m: 'Tricipiti', p: 15 }] },
  { id: 2, name: 'Squat', kind: 'Forza', muscle: 'Quadricipiti', muscles: [{ m: 'Quadricipiti', p: 60 }, { m: 'Glutei', p: 40 }] },
  { id: 3, name: 'Panca inclinata', kind: 'Forza', muscle: 'Pettorali', muscles: [{ m: 'Pettorali', p: 100 }] }, { id: 4, name: 'Plank', kind: 'Forza', muscle: 'Addominali', muscles: [{ m: 'Addominali', p: 100 }] }];
const it = (ex, load) => ({ ex, sets: 3, reps: '10', rest: 90, load, rpe: 8, tut: '3-1-1-0', note: '', weeks: Array.from({ length: 6 }, () => ({ sets: 3, reps: '10', load, rpe: 8, rest: 90 })) });
const wk = (id, name, off, items, x) => Object.assign({ id, client_id: CL0, pro_id: PRO, name, note: '', pos: 0, weeks: 6, start_date: plus(off).slice(0, 10), archived: false, created_at: plus(off), updated_at: plus(off), items }, x || {});
const WK = [wk(50, 'Blocco Uno · A', 0, [it(1, 60), it(2, 80)], { archived: true }), wk(51, 'Blocco Due · A', 42, [it(3, 50), it(2, 90), it(4, '')]), wk(52, 'Blocco Bozza · A', 84, [it(1, 70)], { archived: true, cycle: { st: 'draft' } })];
const S = (kg, r, n) => Array.from({ length: n || 3 }, () => ({ load: kg, reps: r, done: true }));
const LOGS = Array.from({ length: 12 }, (_, w) => ({ id: 900 + w, workout_id: w < 6 ? 50 : 51, client_id: CL0, pro_id: PRO, name: (w < 6 ? 'Blocco Uno' : 'Blocco Due') + ' · A · sett. ' + (w % 6 + 1), done_at: plus(w * 7), feeling: 4, note: w === 11 ? 'Durata effettiva 1:00:00 · Bene' : '',
  data: w < 6 ? [{ ex: 1, name: 'Panca piana con bilanciere', sets: S(60 + w * 2, 10) }, { ex: 2, name: 'Squat', sets: S(80, 10, w === 3 ? 6 : 3) }] : [{ ex: 3, name: 'Panca inclinata', sets: S(50 + (w - 6), 10) }, { ex: 2, name: 'Squat', sets: S(90, 10) }, { ex: 4, name: 'Plank', sets: S(0, 60) }] }));
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  await Promise.all([[1440, false, 'desk'], [390, true, 'tel']].map(async ([w, mob, tag]) => {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 1000, mobile: mob, extra: () => ({ exercises: EXS, workouts: WK, workout_logs: LOGS }) }), writes = [];
    p.on('request', r => { if (r.method() !== 'GET' && /rest\/v1\/(workouts|workout_logs|exercises)/.test(r.url())) writes.push(r.method() + r.url()); });
    await p.goto(`${origin}/#clienti?c=${CL0}&t=wk`); await p.waitForTimeout(2500);
    // lettura delle serie scritte a mano e conti
    const U = await p.evaluate(async cid => { const X = TSTAT.setOf, s = (l, r) => X({ load: l, reps: r }); const R = TSTAT.build(await TSTAT.load(cid));
      const o = { gran: 'week', dim: 'mus', mode: 'pct', avgWeek: true, lo: R.done[0].date, hi: R.done[R.done.length - 1].date }; o.B = TSTAT.bucketsOf('week', o.lo, o.hi, R.programs); const F = TSTAT.frame(R.done, o), M = id => TSTAT.METRICS.find(m => m.id === id), v = (id, k) => F.val(M(id), k);
      return { virg: s('1,5', '10').kg, drop: s('45+35', '8+7').kg, lista: s('60,45,35', '10-8-6').kg, lato: s(10, '10-10').reps, inter: s(10, '7-12').reps, clus: s(10, '6,6,6').kg, en: s('E. nero', '12').kg, err: s('2565', 10).bad, durA: TSTAT.durOf('Durata effettiva 1:17:28 · x'), durB: TSTAT.durOf('Durata effettiva 2:57'),
        cl: (v => [v.iso, v.reps[0]])(VOL.parse({ sets: 3, reps: "6+6+6 con 30'' di rest", load: 50 })), cl2: VOL.parse({ sets: 2, reps: "6-5-4 rest 30''" }).reps[0], isoOk: VOL.parse({ sets: 2, reps: "45''" }).iso, n: F.B.length, tonn: v('tonn', null), pet: v('sets', 'Pettorali'), quad: v('sets', 'Quadricipiti'), forza: v('force', 'Pettorali'), quadF: v('force', 'Quadricipiti'), rpe: v('rpe', null)[0], rest: v('rest', null)[0], min: v('min', null), freq: v('freq', 'Pettorali')[0], pct: v('pct', 'Quadricipiti')[0], tut: v('tut', 'Addominali')[11], repsAdd: v('reps', 'Addominali')[11], dens: v('dens', null)[11] }; }, CL0);
    ok(U.virg === 15 && U.drop === 45 * 8 + 35 * 7 && U.lista === 60 * 10 + 45 * 8 + 35 * 6 && U.clus === 180, tag + ' carichi scritti a mano: 1,5 · 45+35 · 60,45,35 · 6,6,6 letti serie per serie');
    ok(U.lato === 10 && U.inter === 9.5 && U.en === null && U.err === true, tag + ' «10-10» per lato, «7-12» intervallo, elastico senza kg, 2565 kg scartato');
    ok(Math.round(U.durA) === 77 && U.durB === null, tag + ' durata vera letta dalle note, 2 minuti e 57 ignorati');
    ok(U.n === 12 && U.tonn[0] === 4200 && U.tonn[3] === 66 * 30 + 80 * 60, tag + ' tonnellaggio settimanale esatto (4.200 kg la prima, 6.780 la quarta)');
    ok(Math.abs(U.pet[0] - 1.8) < 1e-9 && Math.abs(U.quad[3] - 3.6) < 1e-9 && U.pet[6] === 3, tag + ' serie per muscolo nel tempo con le percentuali (Pettorali 1,8 poi 3)');
    ok(Math.round(U.forza[5] * 10) / 10 === 116.7 && Math.abs(U.forza[6] - U.forza[5]) < 1e-6 && Math.round(U.forza[11] * 10) / 10 === Math.round(70 / 60 * 55 / 50 * 1000) / 10, tag + ' indice di forza: +16,7% sul primo blocco, nessun salto al cambio esercizio, poi continua');
    ok(U.quadF[5] === 100 && Math.round(U.quadF[6] * 10) / 10 === 112.5, tag + ' indice di forza Quadricipiti da 80 a 90 kg = 112,5');
    ok(U.rpe === 8 && U.rest === 90 && U.freq === 1 && Math.abs(U.pct - 75) < 1e-6 && Math.round(U.min[11]) === 60, tag + ' RPE 8, recupero 90 s, frequenza 1, 75% del massimale stimato, 60 minuti misurati');
    ok(U.cl[0] === 0 && U.cl[1] === 18 && U.cl2 === 15 && U.isoOk === 45, tag + ' «6+6+6 con 30\'\' di rest» = 18 ripetizioni per serie, «45\'\'» resta isometria');
    ok(U.tut === 3 && U.repsAdd === 0, tag + ' plank: 3 × 60 s = 3 minuti sotto tensione e zero ripetizioni');
    // scheda cliente
    await p.locator('#caCB [data-t=tst]').first().click(); await p.waitForTimeout(1200); const H = p.locator('[data-tst]');
    ok(await p.locator('.caClientTabs [data-t=tst]').count() === 1 && await p.locator('.caClientTabs [data-t=st]').count() === 1, tag + ' scheda cliente: linguetta «Andamento allenamento», «Statistiche» resta');
    ok(await H.locator('[data-tsmain] path[data-s]').count() === 6, tag + ' linee: una per gruppo muscolare');
    ok(await H.locator('[data-f=scope]').inputValue() === 'all' && await H.locator('[data-f=scope] option').count() === 4, tag + ' tutto lo storico di base, più i singoli programmi');
    const box = H.locator('[data-tsmain] .tsP').first(); await box.scrollIntoViewIfNeeded(); const r = await box.boundingBox(); if (mob) await p.touchscreen.tap(r.x + r.width / 2, r.y + 80); else await p.mouse.move(r.x + r.width / 2, r.y + 80); await p.waitForTimeout(150);
    ok(/Settimana[\s\S]*Quadricipiti/.test(await box.locator('.tsTip').innerText().catch(() => '')), tag + ' tocco sul grafico: valori di tutti i muscoli in quella settimana');
    await H.locator('[data-tk="Glutei"]').click(); ok(await H.locator('[data-tsmain] path[data-s]').count() === 5, tag + ' una voce si spegne dalla legenda');
    await H.locator('[data-tk="Glutei"]').click();
    for (const [v, sel, n] of [['multi', '.tsM > div', 5], ['flow', 'path[data-s]', 5], ['heat', 'td.h', 60], ['tab', 'tbody tr', 6]]) { await H.locator(`[data-tv=${v}]`).click(); await p.waitForTimeout(120); const c = await H.locator('[data-tsmain] ' + sel).count(); ok(c >= n, `${tag} vista ${v}: ${c}`); }
    const [dl] = await Promise.all([p.waitForEvent('download'), H.locator('[data-tcsv]').click()]); ok(/andamento-.*sets\.csv/.test(dl.suggestedFilename()), tag + ' tabella scaricabile in CSV');
    await H.locator('[data-tv=line]').click(); await H.locator('[data-f=src]').selectOption('both'); await p.waitForTimeout(150);
    ok(await H.locator('[data-tsmain] path[stroke-dasharray]').count() >= 3, tag + ' pianificato (tratteggio) e svolto insieme');
    await H.locator('[data-f=src]').selectOption('done');
    ok(await H.locator('.tsKc').count() >= 16 && /Densità di carico/.test(await H.locator('[data-tscards]').innerText()), tag + ' tutti i parametri: volume, intensità, densità, carico interno, frequenza');
    ok(/r = /.test(await H.locator('[data-tscorr]').innerText()) && await H.locator('[data-tscorr] circle').count() >= 10, tag + ' volume e carico a confronto con correlazione');
    await H.locator('[data-tm=tonn]').click(); await p.waitForTimeout(200); ok(/Tonnellaggio/.test(await H.locator('[data-tsmain] h3').innerText()), tag + ' tocco su un parametro: va nel grafico');
    await H.locator('[data-f=scope]').selectOption('p|Blocco Due'); await p.waitForTimeout(150); ok(await H.locator('[data-tk="Addominali"]').count() === 1 && await H.locator('[data-tk="Tricipiti"]').count() === 0, tag + ' un solo programma: solo i suoi muscoli');
    await H.locator('[data-f=gran]').selectOption('prog'); await H.locator('[data-f=scope]').selectOption('all'); await p.waitForTimeout(150); ok(await H.locator('[data-tsmain] svg text', { hasText: 'Blocco' }).count() >= 2, tag + ' confronto programma per programma'); await H.locator('[data-f=gran]').selectOption('auto');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + ' nessuno sbordo orizzontale');
    await p.locator('.caClientTabs [data-t=st]').click(); await p.waitForTimeout(700); ok(await p.locator('#caCB #stBox .stC').count() === 1 && await p.locator('#caCB > p [data-t=tst]').isVisible(), tag + ' Statistiche di prima ancora lì, con il collegamento');
    // dentro il programma
    await p.evaluate(() => { location.hash = '#allenamento'; }); await p.waitForTimeout(1500); await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400); await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(600); await p.locator('[data-pv=vol]').click(); await p.waitForTimeout(900);
    ok(await p.locator('.volOv .volCards').isVisible(), tag + ' «Volume»: la vista per periodo si apre come prima');
    await p.locator('.volOv [data-vtab=time]').click(); await p.waitForTimeout(1200); const V = p.locator('.volOv [data-vtime]');
    ok(await V.locator('[data-tsmain] path[data-s]').count() >= 2 && /^p\|Blocco/.test(await V.locator('[data-f=scope]').inputValue()), tag + ' «Nel tempo» nel programma: parte dal programma aperto');
    await V.locator('[data-f=scope]').selectOption('all'); await p.waitForTimeout(150); ok(await V.locator('[data-tk="Tricipiti"]').count() === 1, tag + ' dal programma si passa a tutto lo storico');
    await p.locator('.volOv [data-vtab=per]').click(); await p.waitForTimeout(200); ok(await p.locator('.volOv .volCards').isVisible(), tag + ' si torna alla vista per periodo');
    ok(!writes.length, tag + ' sola lettura: nessuna scrittura su schede e allenamenti'); ok(!(p._errs || []).filter(e => !/postgres_changes|realtime/i.test(e)).length, tag + ' nessun errore ' + (p._errs || []).slice(0, 2).join(' | '));
    await p.context().close(); }));
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
