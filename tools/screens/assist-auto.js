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
  // 4) piano alimentare + integrazione + allenamento per un cliente non in vista, con il generatore (in parallelo), senza messaggi al cliente
  await p.evaluate(() => { DC.prof.ai = Object.assign({}, DC.prof.ai || {}, { asst: { nome: 'Dave' } }); location.hash = '#dashboard'; }); await p.waitForTimeout(800);
  const gw = []; let gen = 0, inflight = 0, maxIn = 0;
  p.on('request', q => { const u = q.url(); if (/\/rest\/v1\/(meal_plans|supp_plans|workouts|messages)/.test(u) && q.method() !== 'GET') gw.push(u.split('/rest/v1/')[1].split('?')[0] + ':' + q.method()); });
  await p.route(/\/api\/generate/, async r => { gen++; inflight++; maxIn = Math.max(maxIn, inflight); const k = JSON.parse(r.request().postData()).kind; await new Promise(z => setTimeout(z, 600)); inflight--;
    r.fulfill({ json: k === 'meal' ? { type: 'meal', meal: { kcal: 4500, p: 180, c: 600, f: 150, nweeks: 8, meals: [{ n: 'Colazione', t: '08:00', kcal: 1100, p: 45, c: 150, f: 35 }] }, summary: 'ok' } : k === 'supp' ? { type: 'supp', supp: { nweeks: 1, items: [{ name: 'Creatina', dose: '5 g', timing: 'ogni giorno' }] } } : { type: 'workout', workouts: [{ name: 'Ondulata A', weeks: 8, items: [{ ex: null, new: { name: 'Squat', muscle: 'gambe', equipment: 'bilanciere' }, sets: 4, reps: '6-8', rest: 150 }] }] } }); });
  await p.evaluate(() => { const t = ASSIST._tasks(); t.length = 0; });
  bodies = []; script = [{ reply: 'Creo i tre piani', actions: [{ t: 'generate', client: 'c1', kind: 'meal', request: '4500 kcal, 180 g proteine, 4 pasti, 8 settimane fino a 3800' }, { t: 'generate', client: 'c1', kind: 'supp', request: 'integrazione di base' }, { t: 'generate', client: 'c1', kind: 'workout', request: '8 settimane ondulata giornaliera' }], more: false }];
  t0 = Date.now(); await run('Piano completo per il primo cliente', 6000);
  ok(gen === 3, '4 tre piani generati (' + gen + ')'); ok(maxIn >= 2, '4 generati in parallelo (fino a ' + maxIn + ' insieme)');
  ok(gw.some(x => /^meal_plans/.test(x)) && gw.some(x => /^supp_plans/.test(x)) && gw.some(x => /^workouts/.test(x)), '4 salvati piano, integrazione e scheda: ' + [...new Set(gw)].join(' '));
  ok(!gw.some(x => /^messages/.test(x)), '4 nessun messaggio automatico al cliente');
  ok(await cards() === 0, '4 nessuna conferma');
  const t4 = await p.evaluate(() => { const t = ASSIST._tasks().slice(-1)[0]; return { cid: t.cid, busy: t.busy, s: t.msgs.filter(m => m.r === 's').map(m => m.x).join(' | ') }; });
  ok(!!t4.cid, '4 chat legata al cliente'); ok(!t4.busy, '4 non resta in "sta lavorando"'); console.log('    sys:', t4.s.slice(0, 300));
  // 5) Nuova chat sempre disponibile e storico per cliente
  await p.click('#asPn .asH [data-a="new"]'); await p.waitForTimeout(200);
  const n5 = await p.evaluate(() => ASSIST._tasks().length); ok(n5 === 2, '5 "＋" apre una nuova chat (' + n5 + ' chat)');
  await p.click('#asPn .asH [data-a="hist"]'); await p.waitForTimeout(300);
  const h5 = await p.evaluate(() => [...document.querySelectorAll('#asPn .asHi h4 span')].map(x => x.textContent));
  ok(h5.some(x => /👤/.test(x)), '5 storico diviso per cliente: ' + h5.join(' / '));
  await p.screenshot({ path: `${__dirname}/out/assist-storico.png` });
  await p.click('#asPn .asHi [data-ho]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector('#asPn .asHi').hidden), '5 tocco su una chat: si riapre');
  // 6) scheda cliente: collegamento diretto alle chat con Dave
  await p.evaluate(() => { ASSIST.close(); location.hash = '#clienti'; }); await p.waitForTimeout(1500);
  const cid4 = t4.cid; const nm = await p.evaluate(id => { const c = (window.DC && DC.sb) ? null : null; return id; }, cid4);
  await p.evaluate(id => { const b = [...document.querySelectorAll('#caCl [data-a], #caCl .caI, #caCl button')].find(x => x.dataset && (x.dataset.a === 'cl:' + id || x.dataset.cid === id || x.dataset.id === id)); if (b) b.click(); }, cid4);
  await p.waitForTimeout(800);
  if (!(await p.locator('#caCl .caA').count())) { const first = p.locator('#caCl .caL > *').first(); if (await first.count()) { await first.click(); await p.waitForTimeout(900); } }
  const btn = p.locator('#caCl .caA [data-asc]');
  ok(await btn.count() === 1, '6 nella scheda cliente c\'è "Chat con Dave"' + (await btn.count() ? ': ' + await btn.textContent() : ''));
  if (await btn.count()) { await btn.click(); await p.waitForTimeout(500); const st = await p.evaluate(() => ({ on: document.querySelector('#asPn').classList.contains('on'), hist: !document.querySelector('#asPn .asHi').hidden, head: document.querySelector('#asPn .asHi .hh b') ? document.querySelector('#asPn .asHi .hh b').textContent : document.querySelector('#asPn .asH small').textContent }));
    ok(st.on, '6 il tasto apre Dave: ' + st.head); await p.screenshot({ path: `${__dirname}/out/assist-cliente.png` }); }
  await p.screenshot({ path: `${__dirname}/out/assist-auto.png` });
  const errs = [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)); ok(!errs.some(e => /assist/i.test(e)), 'nessun errore di assist.js ' + errs.slice(0, 2).join(' | '));
  await b.close(); srv.close(); console.log(fail ? `FALLITI ${fail}` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
