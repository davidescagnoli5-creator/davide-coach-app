// Link diretto agli allenamenti di un cliente e a un programma in bozza (Davide 25/12), a freddo e ad app aperta.   node tools/screens/link-allenamenti.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let bad = 0; const ok = (c, m, x) => { console.log((c ? 'ok  ' : 'ERR ') + m + (c || x == null ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
const C = n => '00000000-0000-4000-8000-00000000010' + n, now = new Date().toISOString();
const it = ex => ({ ex, sets: 2, reps: '12', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load'], weeks: [2, 3].map(s => ({ man: true, sets: s, reps: '12', rest: 90, load: '', rpe: '', note: '' })) });
const wk = (id, c, num, d) => ({ id, client_id: C(c), pro_id: PRO, name: 'Giorno ' + (id % 10 + 1), note: '', pos: id, weeks: 2, start_date: d, archived: true, created_at: now, updated_at: now, cycle: { st: 'draft', num, prog: num + ' · Programma numero ' + num }, items: [it(901)] });
const extra = () => ({ plan_schedules: [], exercises: [{ id: 901, name: 'Squat al box', pro_id: PRO }], workouts: [wk(700, 3, 3, '2027-02-01'), wk(701, 3, 3, '2027-02-01'), wk(710, 3, 4, '2027-03-15'), wk(720, 5, 8, '2027-02-01')] });
(async () => { const srv = await serve(9400 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) { const t = mobile ? 'tel' : 'pc';
    const p = await page(b, { role: 'pro', w, h, mobile, extra });
    await p.goto(origin + '/#allenamento?n=cl-' + C(3)); await p.waitForTimeout(4500);
    ok(await p.locator('#trC').inputValue() === C(3), t + ': a freddo apre gli allenamenti del cliente giusto', await p.locator('#trC').inputValue());
    const tx = await p.locator('#trBody').textContent(); ok(/Programma numero 3/.test(tx) && /Programma numero 4/.test(tx) && !/Programma numero 8/.test(tx), t + ': ci sono tutti i suoi programmi futuri, e solo i suoi');
    await p.screenshot({ path: __dirname + `/out/link-${t}.png` });
    await p.goto(origin + '/?a=1#allenamento?n=wk-700'); await p.locator('.pgvOv').waitFor({ timeout: 12000 }).catch(() => {}); await p.waitForTimeout(800);
    const n = await p.locator('.pgvCol .nm').allTextContents(); ok(n.length === 2 && n.every(x => x === '1. Squat al box'), t + ': il link al programma apre le sue due sedute con i nomi', n);
    ok(!(p._errs || []).length, t + ': nessun errore in pagina', p._errs); await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? 'ERR ' + bad + ' falliti' : 'Tutto ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
