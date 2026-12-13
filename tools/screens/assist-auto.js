// Dave in modalità autonoma, Supabase finto: node tools/screens/assist-auto.js
// 1) compito in più passi senza conferme  2) messaggio al cliente: conferma  3) con "chiedimi conferma" acceso torna la card
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1440, h: 900 });
  let script = [], bodies = [], writes = [];
  await p.route(/\/api\/coach/, r => { const j = JSON.parse(r.request().postData() || '{}'); bodies.push(j); r.fulfill({ json: script.shift() || { reply: 'fine', actions: [] } }); });
  p.on('request', q => { if (/\/rest\/v1\/workouts/.test(q.url()) && q.method() !== 'GET') writes.push(q.method()); });
  await p.goto(`${origin}/#oggi`); await p.waitForTimeout(3000);
  const run = async (txt, ms = 4000) => { await p.evaluate(t => { ASSIST.open(null); return ASSIST.ask(t); }, txt); await p.waitForTimeout(ms); };
  const cards = () => p.evaluate(() => ASSIST._tasks().flatMap(t => t.msgs.filter(m => m.card && m.st === 'wait')).length);
  const sys = () => p.evaluate(() => ASSIST._tasks().flatMap(t => t.msgs.filter(m => m.r === 's').map(m => m.x)));
  // 1
  script = [{ reply: 'Apro Allenamento', actions: [{ t: 'go', section: 'allenamento' }], more: true },
            { reply: 'Aggiungo la seduta C', actions: [{ t: 'new_workout', client: 'c1', name: 'Full body C', copy_of: null, items: [{ name: 'Squat', sets: 3, reps: '8', rest: 120 }] }], more: false }];
  let t0 = Date.now(); await run('Aggiungi una seduta full body al primo cliente'); 
  ok(bodies.length === 2, '1 due passi eseguiti di fila senza fermarsi (' + bodies.length + ' chiamate)');
  ok(bodies.every(x => x.auto === true), '1 il server riceve auto=true');
  ok(await cards() === 0, '1 nessuna richiesta di conferma');
  ok(writes.length > 0, '1 seduta scritta nel database (' + writes.join(',') + ')');
  console.log('    sys:', JSON.stringify(await sys()).slice(0, 300));
  // 2
  bodies = []; script = [{ reply: 'Scrivo al cliente', actions: [{ t: 'msg', client: 'c1', text: 'Ciao, nuova scheda pronta' }], more: false }];
  await run('Avvisa il cliente'); ok(await cards() === 1, '2 messaggio al cliente: resta la conferma');
  // 3
  await p.evaluate(() => { DC.prof.ai = Object.assign({}, DC.prof.ai || {}, { asst: { nome: 'Dave', ask: true } }); });
  bodies = []; script = [{ reply: 'Modifico', actions: [{ t: 'new_workout', client: 'c1', name: 'X', copy_of: null, items: [] }], more: false }];
  await run('Aggiungi X'); ok(bodies[0] && bodies[0].auto === false, '3 con conferma accesa il server riceve auto=false'); ok(await cards() === 2, '3 con conferma accesa compare la card');
  await p.screenshot({ path: `${__dirname}/out/assist-auto.png` });
  const errs = [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)); ok(!errs.some(e => /assist/i.test(e)), 'nessun errore di assist.js ' + errs.slice(0, 2).join(' | '));
  await b.close(); srv.close(); console.log(fail ? `FALLITI ${fail}` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
