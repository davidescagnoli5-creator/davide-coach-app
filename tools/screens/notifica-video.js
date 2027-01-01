// r375 (Davide 1/1/2027): dalla notifica di un video o di una nota su un esercizio, «‹ Indietro» porta dentro l'allenamento e il programma
// di quel cliente (fermo sull'esercizio), mai all'elenco dei blocchi. node tools/screens/notifica-video.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0'), C = CL(3);
const ago = h => new Date(Date.now() - h * 36e5).toISOString(), day = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const NM = ['Panca piana con bilanciere', 'Squat', 'Rematore manubri', 'Piegamenti a terra', 'Lento con Manubri su panca Senza Appoggio', 'Curl manubri', 'French press', 'Alzate laterali', 'Plank', 'Affondi'];
const it = ex => ({ ex, sets: 3, reps: '8-12', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const wk = (id, name, pos, exs, c = C, start = day(16)) => ({ id, client_id: c, pro_id: PRO, name, note: '', pos, weeks: 4, start_date: start, archived: false, created_at: ago(900 - pos), updated_at: ago(900), cycle: null, items: exs.map(it) });
const note = (id, ex, w, h, body = '') => ({ id, client_id: C, pro_id: PRO, exercise_id: ex, workout_id: w, sender: C, body, file_path: 'a/b/v' + id + '.mp4', file_name: 'v.mp4', file_type: 'video/mp4', created_at: ago(h), read_at: null });
const extra = () => ({
  exercises: NM.map((name, i) => ({ id: i + 1, pro_id: PRO, name, cat: 'Vari' })),
  workouts: [wk(50, 'Lower', 0, [2, 10, 9, 8, 6, 7]), wk(51, 'Upper', 1, [1, 3, 4, 8, 6, 7, 5, 9]), wk(70, 'Programma vecchio', 0, [1, 2], C, day(120)), wk(90, 'Altro cliente', 0, [5], CL(0))],
  // 601: video di una seduta ancora in corso. 602: video di una seduta già chiusa (log 801). 603: stessa seduta in corso, altro esercizio
  exercise_notes: [note(601, 5, 51, .2), note(603, 3, 51, .3), note(602, 2, 50, 30)],
  workout_logs: [{ id: 801, client_id: C, pro_id: PRO, workout_id: 50, name: 'Lower · sett. 2', done_at: ago(29), seen_at: null, feeling: 4, note: '', data: [10, 9, 8, 6, 7, 2].map(ex => ({ ex, name: NM[ex - 1], files: ex === 2 ? [{ path: 'a/b/v602.mp4', type: 'video/mp4' }] : [], sets: [1, 2, 3].map(() => ({ load: 60, reps: 8, done: true })) })) },
    { id: 802, client_id: C, pro_id: PRO, workout_id: 51, name: 'Upper · sett. 2', done_at: ago(190), seen_at: ago(180), feeling: 4, note: '', data: [{ ex: 5, name: NM[4], sets: [{ load: 10, reps: 8, done: true }] }] }],
});
const top = p => p.evaluate(() => { const L = [...document.querySelectorAll('.tr-ov')].filter(o => getComputedStyle(o).visibility !== 'hidden'); const o = L[0]; if (!o) return { n: 0 };
  const k = o.querySelector('#trTx') ? 'note' : o.classList.contains('pgvOv') ? 'programma' : o.querySelector('[data-unseen]') ? 'allenamento' : '?'; const inV = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0; };
  const f = o.querySelector('.pgvR.foc'); return { n: L.length, k, h: (o.querySelector('h2') || {}).textContent || '', micro: (o.querySelector('.pgvNv .g b') || {}).textContent || '', foc: f ? f.innerText.slice(0, 80) : '', focV: inV(f), col: f ? f.closest('.pgvCol').querySelector('.pgvCh b').textContent : '', y: Math.round(f ? f.getBoundingClientRect().top : 0) }; });
const open = async (p, id) => { await p.evaluate(i => { location.hash = '#allenamento?n=en-' + i; }, id); await p.waitForFunction(() => [...document.querySelectorAll('.tr-ov #trTx')].length, null, { timeout: 15000 }); await p.waitForTimeout(500); };
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  await Promise.all([[1440, 900, false], [390, 844, true]].map(async ([w, h, mob]) => { const T = w + 'px ';
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra }); const seen = [];
    await p.route(/rest\/v1\/(exercise_notes|workout_logs)/, r => { const q = r.request(); if (q.method() !== 'PATCH') return r.fallback(); if (/workout_logs/.test(q.url())) seen.push(q.url()); return r.fulfill({ status: 204, body: '' }); });
    // 1. a freddo dalla push, seduta ancora in corso (nessun allenamento chiuso con quel video)
    await p.goto(origin + '/#allenamento?n=en-601'); await p.waitForFunction(() => document.querySelector('.tr-ov #trTx'), null, { timeout: 20000 }); await p.waitForTimeout(800);
    let s = await top(p); ok(s.n === 1 && s.k === 'note' && /Lento con Manubri/.test(s.h) && /Alhena Alberici/.test(await p.locator('.tr-ov .note').first().textContent()), T + 'la notifica apre le note di quell\'esercizio', s);
    await p.screenshot({ path: `${__dirname}/out/nv-note-${w}.png` });
    for (const way of mob ? ['indietro', 'android', 'chiudi'] : ['indietro', 'esc', 'chiudi']) {
      if (way !== 'indietro') await open(p, 601);
      if (way === 'indietro') await p.locator('.tr-ov [data-back]').click(); if (way === 'chiudi') await p.locator('.tr-ov .tr-row [data-x]').last().click();
      if (way === 'esc') await p.keyboard.press('Escape'); if (way === 'android') await p.evaluate(() => window.__nativeBack());
      await p.waitForTimeout(600); s = await top(p);
      ok(s.n === 1 && s.k === 'programma' && s.col === 'Upper', T + way + ': si torna nel programma del cliente, sull\'allenamento giusto', s);
      ok(/Lento con Manubri/.test(s.foc) && s.focV, T + way + ': esercizio della notifica evidenziato e a schermo', s);
      ok(/Microciclo 3 di 4/.test(s.micro), T + way + ': microciclo di quando è arrivato il video', s.micro);
      ok(await p.locator('.tr-ov').count() === 1, T + way + ': nessuna finestra doppia', await p.locator('.tr-ov').count());
    }
    await p.screenshot({ path: `${__dirname}/out/nv-programma-${w}.png` });
    // 2. dal programma si aprono le note degli altri esercizi e si torna allo stesso punto
    const y0 = s.y; await p.locator('.pgvOv .pgvCol', { hasText: 'Upper' }).locator('[data-th$="|5"]').click(); await p.waitForTimeout(500); ok((await top(p)).k === 'note', T + '«Note e video» nel programma apre le note');
    await p.locator('.tr-ov [data-back]').click(); await p.waitForTimeout(500); s = await top(p); ok(s.k === 'programma' && Math.abs(s.y - y0) < 4, T + 'Indietro torna allo stesso punto del programma', [y0, s.y]);
    ok(await p.locator('.pgvOv [data-th$="|3"]').count() === 1, T + 'anche l\'altro video della seduta è raggiungibile da qui');
    // 3. seduta già chiusa: prima l'allenamento svolto, poi il programma
    await p.locator('.pgvOv [data-pv="x"]').click(); await p.waitForTimeout(400); ok((await top(p)).n === 0, T + '✕ chiude il programma');
    await open(p, 602); ok(!seen.some(u => /801/.test(u)), T + 'l\'allenamento sotto non diventa «visto» prima di comparire', seen);
    await p.locator('.tr-ov [data-back]').click(); await p.waitForTimeout(600); s = await top(p);
    ok(s.n === 1 && s.k === 'allenamento' && /Lower/.test(s.h), T + 'video di una seduta chiusa: Indietro porta all\'allenamento svolto', s);
    ok(await p.evaluate(() => { const e = [...document.querySelectorAll('.tr-ov [data-th$="|2"]')].pop().parentElement.getBoundingClientRect(); return e.top >= 0 && e.top < innerHeight; }), T + 'fermo su quell\'esercizio'); ok(seen.some(u => /801/.test(u)), T + 'ora è «visto»');
    await p.screenshot({ path: `${__dirname}/out/nv-allenamento-${w}.png` });
    if (mob) await p.evaluate(() => window.__nativeBack()); else await p.evaluate(() => [...document.querySelectorAll('.tr-ov .trBack')].find(x => /Programma completo/.test(x.textContent)).click());
    await p.waitForTimeout(600); s = await top(p); ok(s.n === 1 && s.k === 'programma' && s.col === 'Lower' && /Microciclo 2 di 4/.test(s.micro), T + 'poi al programma completo, sulla seduta e sul microciclo svolti', s);
    // 4. dalla pagina Notifiche e seconda notifica con la prima ancora aperta
    await p.locator('.pgvOv [data-pv="x"]').click(); await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(3500);
    await p.evaluate(() => NLINK.run({ n: 'en-603' })); await p.waitForTimeout(1500); await open(p, 601); ok(await p.locator('.tr-ov').count() === 2, T + 'seconda notifica: la prima non resta sotto', await p.locator('.tr-ov').count());
    await p.locator('.tr-ov [data-back]').click(); await p.waitForTimeout(600); s = await top(p); ok(s.k === 'programma' && /Lento/.test(s.foc), T + 'e Indietro porta all\'esercizio dell\'ultima', s);
    const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS', errs); await p.context().close(); }));
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })().catch(e => { console.log('ERR eccezione ' + e.message); process.exit(1); });
