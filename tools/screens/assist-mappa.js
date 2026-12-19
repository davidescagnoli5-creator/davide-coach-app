// Dave e le mappe strategiche (Davide 19/12: "aggiorna la mappa che prosegue fino al 15 gennaio 2028" → "Fermato: record c10 non trovato")
// node tools/screens/assist-mappa.js
// 1) nucleo map_extend: fasi aggiunte in coda fino alla data, fasi esistenti intatte  2) la richiesta con "mappa" porta la mappa in DATI anche fuori da Mappe
// 3) patch con la key del cliente (c1) e path senza /data: recuperata, non si ferma  4) azione sbagliata → secondo giro col motivo → map_extend salva
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const ph = (name, w0, w1, tr) => ({ n: 1, name, w0, w1, tr, kcal: 1890, pr: 130, cho: 210, fat: 62, lab: { all: name, ali: 'x', int: 'x', vita: 'x' }, fr: { all: { ob: 'testo ' + name, st: 's', co: 'c', pr: 'p' }, ali: { ob: 'a' }, int: { ob: 'i' }, vita: { ob: 'v' } } });
const MAP = { start: '2026-01-19', end: '2027-01-19', weeks: 52, goal: 'dimagrimento', I: { goal: 'dimagrimento', start: '2026-01-19' }, ed: { '1.all.ob': 'scritto a mano' }, fb: {},
  phases: [ph('Blocco di Intensificazione', 8, 12, 'int'), ph('Blocco di Realizzazione', 12, 17, 'real'), ph('PHAT', 17, 25, 'acc'), ph('Intensificazione 5x', 25, 32, 'int'), ph('Tecnico 5x', 32, 40, 'int'), ph('Ondulata', 40, 48, 'acc'), ph('Scarico e verifica', 48, 49, 'test'), ph('Accumulo', 49, 52, 'acc')] };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1280, h: 800 });
  const patches = [], versions = [], bodies = []; let replies = [], calls = 0;
  await p.route(/\/rest\/v1\/maps/, r => { const m = r.request().method(); if (m === 'GET') return r.fulfill({ json: (r.request().headers().accept || '').includes('pgrst.object') ? { data: MAP } : [{ data: MAP }] });
    patches.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ json: { client_id: 'x' } }); });
  await p.route(/\/rest\/v1\/map_versions/, r => { versions.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ status: 201, json: [] }); });
  await p.route(/\/api\/coach/, r => { calls++; bodies.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ json: replies.shift() || { reply: 'Fatto', actions: [], more: false } }); });
  await p.goto(`${origin}/#clienti`); await p.waitForTimeout(3000);
  // 1) nucleo
  const x = await p.evaluate(m => ASSIST._mapExtend(m, '15 gennaio 2028'), MAP);
  ok(x.D && x.D.end >= '2028-01-08' && x.D.end <= '2028-01-22', '1 mappa fino a ' + (x.D && x.D.end));
  ok(x.D.phases.length > 8 && JSON.stringify(x.D.phases.slice(0, 8)) === JSON.stringify(MAP.phases), '1 le 8 fasi esistenti restano identiche, ' + (x.D.phases.length - 8) + ' fasi aggiunte');
  const seq = x.D.phases.slice(7); ok(seq.every((q, i) => i === 0 || q.w0 === seq[i - 1].w1) && x.D.weeks === seq[seq.length - 1].w1, '1 settimane consecutive senza buchi (fino alla ' + x.D.weeks + ')');
  ok(x.D.ed['1.all.ob'] === 'scritto a mano', '1 testi scritti a mano intatti');
  const y = await p.evaluate(m => ASSIST._mapExtend(m, '2027-06-30', [{ name: 'Ipertrofia', weeks: 10 }, { name: 'Forza', weeks: 30 }]), MAP);
  ok(y.plan.map(q => q.name + q.weeks).join() === 'Ipertrofia10,Forza13', '1 fasi indicate dal coach adattate alla data: ' + y.plan.map(q => q.name + ' ' + q.weeks).join(', '));
  const y2 = await p.evaluate(m => ASSIST._mapExtend(m, '2028-01-15', [{ name: 'Mantenimento', weeks: 12 }, { name: 'Accumulo', weeks: 8 }, { name: 'Intensificazione', weeks: 6 }]), MAP);
  ok(y2.D.end >= '2028-01-08' && Math.max(...y2.plan.map(q => q.weeks)) <= 12 && y2.plan.slice(0, 3).map(q => q.weeks).join() === '12,8,6', '1 fasi indicate più corte della data: il resto col ciclo standard (' + y2.plan.map(q => q.name + ' ' + q.weeks).join(', ') + ')');
  const z = await p.evaluate(m => ASSIST._mapExtend(m, '2026-10-01'), MAP); ok(z.D === null, '1 data già coperta: nessuna modifica');
  ok(await p.evaluate(() => ASSIST._parseDay('15/01/2028') === Date.UTC(2028, 0, 15)), '1 data anche in formato 15/01/2028');
  // 2) mappa in DATI anche senza aprire Mappe
  replies = [{ reply: 'Ok', actions: [], more: false }];
  const run = async (txt, ms = 4500) => { await p.evaluate(t => { ASSIST.open(null); ASSIST.ask(t); return 1; }, txt); await p.waitForTimeout(ms); };
  await run('aggiorna la mappa strategica che prosegue fino al 15 gennaio 2028 per Alessandro Tavella');
  const d0 = (bodies[0] || {}).data || {}; ok(d0.mappa && /^map:c\d+$/.test(d0.mappa.key) && d0.mappa.riassunto && d0.mappa.riassunto.fasi.length === 8, '2 DATI.mappa presente con key ' + (d0.mappa && d0.mappa.key) + ' e riassunto delle fasi');
  // 3) l'errore del 19/12: patch con la key del cliente e path senza /data
  const ck = (d0.cliente_della_richiesta || d0.cliente_in_vista || 'c1').split(' ')[0];
  replies = [{ reply: 'Allungo la mappa', actions: [{ t: 'patch', key: ck, ops: [{ op: 'add', path: '/phases/-', value: ph('Accumulo 2027', 52, 60, 'acc') }, { op: 'replace', path: '/weeks', value: 60 }], label: 'mappa' }], more: false }];
  patches.length = 0; calls = 0; await run('aggiorna la mappa di Alessandro Tavella fino a marzo 2027');
  const pt = patches.slice(-1)[0]; ok(pt && pt.data && pt.data.phases.length === 9 && pt.data.weeks === 60, '3 patch con key «' + ck + '» recuperata e salvata sulla mappa (' + (pt ? pt.data.phases.length + ' fasi' : 'nessun salvataggio') + ')');
  const lastMsg = () => p.evaluate(() => ASSIST._tasks().flatMap(t => t.msgs).filter(m => m.x).map(m => m.x).slice(-1)[0] || '');
  ok(!/Fermato/.test(await lastMsg()), '3 nessun "Fermato": ' + (await lastMsg()).slice(0, 80));
  // 4) azione impossibile → Dave riceve l'errore e riprova con map_extend
  replies = [{ reply: 'Ci penso', actions: [{ t: 'patch', key: 'xyz', ops: [{ op: 'replace', path: '/a', value: 1 }] }], more: false }, { reply: 'Allungo la mappa', actions: [{ t: 'map_extend', client: ck, until: '2028-01-15' }], more: false }];
  patches.length = 0; versions.length = 0; calls = 0; bodies.length = 0; await run('aggiorna la mappa strategica che prosegue fino al 15 gennaio 2028 per Alessandro Tavella', 6500);
  ok(calls === 2 && /ERRORE/.test(bodies[1] && bodies[1].done || ''), '4 secondo giro con il motivo dell\'errore (' + calls + ' chiamate)');
  const p4 = patches.slice(-1)[0]; ok(p4 && p4.data && p4.data.end >= '2028-01-08' && p4.data.phases.length > 8, '4 map_extend ha salvato la mappa fino al ' + (p4 && p4.data && p4.data.end));
  ok(versions.length === 2, '4 versione prima e dopo nello storico (' + versions.length + ')');
  ok(/allungata/.test(await lastMsg()), '4 messaggio finale: ' + (await lastMsg()).slice(0, 120));
  // 5) se anche il secondo giro fallisce: messaggio d'errore, nessun giro infinito
  replies = [{ reply: 'a', actions: [{ t: 'patch', key: 'xyz', ops: [] }], more: false }, { reply: 'b', actions: [{ t: 'patch', key: 'xyz', ops: [] }], more: false }];
  calls = 0; await run('aggiorna la mappa di Alessandro Tavella', 6500);
  ok(calls === 2 && /Fermato/.test(await lastMsg()), '5 dopo un secondo errore si ferma e lo dice (' + calls + ' chiamate)');
  ok(!(p._errs || []).length, 'nessun errore JS ' + (p._errs || []).join(' | ').slice(0, 200));
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
