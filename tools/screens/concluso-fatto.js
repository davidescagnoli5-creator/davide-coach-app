// Alessio 27/12: programma Coach Plus finito il 29/11, lower rifatto oggi e inviato, ma in Allenamento restava «da fare»; in più vedeva tre «Upper 1»
// (la stessa seduta spezzata dall'importazione). Uso: node tools/screens/concluso-fatto.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100', P = 'Blocco di Intensificazione - UOMO | Ottobre';
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const day = d => new Date(Date.now() + d * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
const EXS = [1, 2, 3].map(id => ({ id, name: ['Squat', 'Panca piana', 'Trazioni'][id - 1], cat: 'Petto' }));
const it = ex => ({ ex, sets: 3, reps: '6', rest: 90, load: '', rpe: '', note: '', prog: null, pm: ['load'] });
const wk = (id, n, start, weeks, ex) => ({ id, client_id: CL0, pro_id: PRO, name: P + ' · ' + n, note: '', pos: id, weeks, start_date: start, created_at: day(-80), updated_at: day(-40), items: ex.map(it), archived: false, src: 'coachplus', cycle: null });
const S = -76, W = [wk(1, 'Upper 1', day(S), 2, [2]), wk(2, 'Lower', day(S), 7, [1]), wk(3, 'Upper 2', day(S), 7, [3]), wk(4, 'Upper 1 (sett. 3)', day(S + 14), 1, [2]), wk(5, 'Upper 1 (sett. 4-6)', day(S + 21), 3, [2, 3]), wk(6, 'Libero', day(S), 7, [])];
const log = (id, w, d) => ({ id, client_id: CL0, pro_id: PRO, workout_id: w, name: P, done_at: new Date(Date.now() + d * 864e5).toISOString(), data: [] });
(async () => {
  const srv = await serve(9300 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const open = async logs => { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: () => ({ messages: [], exercises: EXS, workouts: W, workout_logs: logs }) }); await p.goto(O + '/#allenamento'); await p.waitForSelector('.cyNow'); await p.waitForTimeout(800); return p; };
  const row = p => p.locator('.cyNow > .in > .cyNs').allInnerTexts();
  let p = await open([log(1, 2, 0), log(2, 1, S * -1 > 0 ? S + 1 : 0)]), t = await row(p);
  ok(t.length === 3 && t.filter(x => /Upper 1/.test(x)).length === 1, 'una riga sola per «Upper 1», non tre', t);
  ok(!t.some(x => /\(sett\./.test(x)), 'nome della seduta senza «(sett. …)»', t);
  const lo = t.find(x => /Lower/.test(x)) || '', up = t.find(x => /Upper 1/.test(x)) || '';
  ok(/Fatto/.test(lo) && /Ultima volta/.test(lo), 'lower fatto oggi a programma concluso: segnato Fatto, con la data', lo);
  ok(!/Fatto/.test(up) && /Ultima volta/.test(up), 'seduta fatta solo due mesi fa: data sì, Fatto no', up);
  ok(await p.locator('.cyNs[data-ow="5"]').count() === 1, 'di «Upper 1» si apre l\'ultima versione');
  await p.screenshot({ path: `${OUT}/r340-concluso.png` });
  await p.locator('.cyOth > summary').click(); await p.waitForTimeout(500);
  ok(await p.locator('.cyOth [data-ow="1"]').count() > 0 && await p.locator('.cyOth [data-ow="4"]').count() > 0, 'le versioni precedenti restano in «Tutte le settimane»');
  await p.context().close();
  p = await open([log(1, 2, S + 10)]); t = await row(p);
  ok(!t.some(x => /Fatto/.test(x)), 'nessuna seduta segnata Fatto senza registri dall\'ultima settimana in poi', t); await p.context().close();
  await b.close(); srv.close(); console.log(bad ? bad + ' errori' : 'Tutto ok'); process.exit(bad ? 1 : 0);
})();
