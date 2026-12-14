// Dave e il cliente giusto (Davide 14/12): node tools/screens/assist-cliente.js
// Chat aperta su un cliente, richiesta per un altro con il cognome scritto male: i DATI mandati all'AI devono puntare al cliente nominato,
// con l'omonimo del professionista risolto sul suo account cliente, e la scheda del profilo inclusa (così non chiede età/peso).
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const ACC = '00000000-0000-4000-8000-000000000201', DSM = '00000000-0000-4000-8000-000000000202';
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1440, h: 900, extra: (role, { PRO, CL }) => ({ profiles: [
    { id: PRO, role: 'pro', name: 'Davide Scagnoli' },
    ...['Alessandra Pilloni', 'Alessandro Tavella', 'Paolo Perugini', 'Prova Link Due'].map((n, i) => ({ id: CL(i), role: 'client', name: n, pro_id: PRO, info: {} })),
    { id: ACC, role: 'client', name: 'Davide Scagnoli', pro_id: PRO, info: { peso: 82, altezza: 180, sesso: 'M' } },
    { id: DSM, role: 'client', name: 'DS Multiverse', pro_id: PRO, info: {} }] }) });
  let bodies = [], script = [];
  await p.route(/\/api\/coach/, r => { bodies.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ json: script.shift() || { reply: 'fine', actions: [] } }); });
  const gens = []; await p.route(/\/api\/generate/, r => { const j = JSON.parse(r.request().postData()); gens.push(j); r.fulfill({ json: j.kind === 'meal' ? { type: 'meal', meal: { kcal: 4000, p: 180, c: 520, f: 120, nweeks: 8, meals: [] }, summary: 'ok' } : j.kind === 'supp' ? { type: 'supp', supp: { items: [{ name: 'Creatina', dose: '5 g' }] }, summary: 'ok' } : { type: 'workout', workouts: [{ name: 'A', weeks: 8, items: [] }], summary: 'ok' } }); });
  await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(3000);
  // chat legata ad Alessandra Pilloni (come "Chat su Alessand…")
  await p.evaluate(() => { ASSIST.open(null); const t = ASSIST._tasks(); t.length = 0; });
  await p.evaluate(id => ASSIST.openClient(id, 'Alessandra Pilloni'), '00000000-0000-4000-8000-000000000100'); await p.waitForTimeout(300);
  const ask = async (txt, ms = 2500) => { await p.evaluate(t => ASSIST.ask(t), txt); await p.waitForTimeout(ms); };
  const key = d => (d.clienti.find(c => /^Davide Scagnoli$/.test(c.nome) || /account cliente/.test(c.nome)) || {}).key;
  script = [{ reply: 'Creo tutto e lo invio', actions: [{ t: 'generate', client: 'cX', kind: 'meal', request: '4000→3500 kcal 8 settimane, 180 g proteine', send: true }], more: false }];
  // la chiave giusta la so solo dopo la prima richiesta: rispondo con quella che il browser ha mandato
  await p.unroute(/\/api\/coach/); await p.route(/\/api\/coach/, r => { const j = JSON.parse(r.request().postData() || '{}'); bodies.push(j); const k = key(j.data);
    r.fulfill({ json: { reply: 'Creo tutto e lo invio', actions: ['meal', 'supp', 'workout'].map(kind => ({ t: 'generate', client: k, kind, request: 'richiesta ' + kind, send: true })), more: false } }); });
  await ask('Crea un programma di allenamento per Davide spagnoli da otto settimane con progressione ondulata e un piano alimentare da 4000 a 3500 calorie e integrazione di base. crea tutto inviaglielo');
  const d = bodies[0] && bodies[0].data || {};
  console.log('    cliente_della_richiesta:', d.cliente_della_richiesta); console.log('    cliente_in_vista:', d.cliente_in_vista); console.log('    scheda_cliente:', JSON.stringify(d.scheda_cliente));
  ok(/Davide Scagnoli/.test(d.cliente_della_richiesta || '') && !/professionista stesso/.test(d.cliente_della_richiesta || ''), '1 cliente della richiesta = account cliente Davide Scagnoli (non DS Multiverse, non Alessandra, non il professionista)');
  ok(/Davide Scagnoli/.test(d.cliente_in_vista || ''), '1 dati caricati per Davide Scagnoli anche se la chat è su Alessandra');
  ok(d.scheda_cliente && d.scheda_cliente.peso_kg === 82 && d.scheda_cliente.altezza_cm === 180, '1 peso e altezza dal profilo nei DATI');
  ok(gens.length === 3 && gens.every(g => g.client_id === ACC), '1 tre piani generati sull\'account cliente giusto (' + gens.map(g => g.kind + ':' + (g.client_id === ACC ? 'ok' : g.client_id)).join(' ') + ')');
  // 2) messaggio successivo senza nome ("fai tutto"): resta sul cliente nominato prima
  bodies = []; await ask('no è un test di prova: fai tutto, piano alimentare con 180g di proteine');
  console.log('    2:', bodies.length, bodies[0] && bodies[0].data.cliente_della_richiesta);
  ok(/Davide Scagnoli/.test((bodies[0] && bodies[0].data.cliente_della_richiesta) || ''), '2 "fai tutto" senza nome resta su Davide Scagnoli');
  // 3) "per me" = il professionista stesso
  await p.evaluate(() => { const t = ASSIST._tasks(); t.length = 0; }); bodies = [];
  await ask('Davide Scagnoli: crea una scheda per me', 1500);
  ok(/professionista stesso/.test((bodies[0] && bodies[0].data.cliente_della_richiesta) || ''), '3 "per me" con il nome del professionista = il professionista');
  // 4) nessun nome nel testo: niente cliente_della_richiesta inventato (parole comuni come "prova" non agganciano "Prova Link Due")
  await p.evaluate(() => { const t = ASSIST._tasks(); t.length = 0; }); bodies = [];
  await ask('fai una prova del piano alimentare', 1500);
  console.log('    4:', bodies.length, bodies[0] && bodies[0].data.cliente_della_richiesta);
  ok(!(bodies[0] && bodies[0].data.cliente_della_richiesta), '4 senza nome nessun cliente forzato');
  // 5) DS Multiverse per nome
  await p.evaluate(() => { const t = ASSIST._tasks(); t.length = 0; }); bodies = [];
  await ask('manda la scheda a ds multiverse', 1500);
  ok(/DS Multiverse/.test((bodies[0] && bodies[0].data.cliente_della_richiesta) || ''), '5 "ds multiverse" = DS Multiverse');
  // 6) solo il nome proprio, con la maiuscola
  await p.evaluate(() => { const t = ASSIST._tasks(); t.length = 0; }); bodies = [];
  await ask('Prepara il piano ad Alessandra', 1500);
  ok(/Alessandra Pilloni/.test((bodies[0] && bodies[0].data.cliente_della_richiesta) || ''), '6 "Alessandra" = Alessandra Pilloni (non Alessandro Tavella)');
  await b.close(); srv.close(); console.log(fail ? `${fail} ERRORI` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
