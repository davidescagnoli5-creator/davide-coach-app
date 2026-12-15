// Dave con sessione revocata (Esci da un altro dispositivo): node tools/screens/assist-sessione.js
// 1) 401 dal server: rinfresca la sessione e riprova da solo  2) sessione morta: messaggio chiaro, niente "è per i professionisti"
// 3) Esci chiude solo questo dispositivo (scope local)
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1280, h: 800 });
  let mode = 'once', calls = 0, auths = [];
  await p.route(/\/api\/coach/, r => { calls++; auths.push(r.request().headers().authorization || '');
    if (mode === 'dead' || (mode === 'once' && calls === 1)) return r.fulfill({ status: 401, json: { error: 'Sessione chiusa su questo dispositivo: esci e rientra' } });
    r.fulfill({ json: { reply: 'Fatto', actions: [], more: false } }); });
  const logout = []; await p.route(/\/auth\/v1\/logout/, r => { logout.push(r.request().url()); r.fulfill({ status: 204, body: '' }); });
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(3000);
  await p.evaluate(() => { const a = DC.sb.auth; window.__ref = 0; window.__alive = true;
    a.refreshSession = async () => { __ref++; return __alive ? { data: { session: { access_token: 'nuovo' + __ref, expires_at: Date.now() / 1000 + 3600, user: DC.me } }, error: null } : { data: { session: null }, error: { message: 'Refresh Token Not Found' } }; }; });
  const run = async (txt) => { await p.evaluate(t => { ASSIST.open(null); ASSIST.ask(t); return 1; }, txt); await p.waitForTimeout(4000); };
  const last = () => p.evaluate(() => { const m = ASSIST._tasks().flatMap(t => t.msgs); return m.slice(-1)[0] && (m.slice(-1)[0].x || ''); });
  await run('ottimizza il piano');
  ok(calls === 2, '1 dopo il 401 riprova da solo (' + calls + ' chiamate)');
  ok(/nuovo/.test(auths[1] || ''), '1 la seconda chiamata usa il token rinfrescato');
  ok(/Fatto/.test(await last()), '1 risposta di Dave arrivata: ' + (await last()).slice(0, 60));
  mode = 'dead'; calls = 0; await p.evaluate(() => { __alive = false; });
  await run('ottimizza il piano'); const m2 = await last();
  ok(/sessione/i.test(m2) && !/per i professionisti/.test(m2), '2 messaggio chiaro: ' + m2.slice(0, 90));
  ok(calls <= 2, '2 nessun giro infinito (' + calls + ' chiamate)');
  // 4) "ottimizza il piano di X": anche se il modello mette send:true, niente invio al cliente; con "invialo" sì
  mode = 'gen'; await p.evaluate(() => { __alive = true; window.__mk = []; COACHGEN.make = async (k, cid, req, o) => { __mk.push(!!(o && o.send)); return 'ok'; }; });
  await p.unroute(/\/api\/coach/); await p.route(/\/api\/coach/, r => r.fulfill({ json: { reply: 'Rifaccio il programma', actions: [{ t: 'generate', client: 'c1', kind: 'workout', request: 'x', send: true }], more: false } }));
  const k1 = await p.evaluate(() => Object.keys(ASSIST._tasks()[0] || {}).length);
  await run('ottimizza il piano di Alessandra Pilloni in bozza');
  ok((await p.evaluate(() => __mk)).join() === 'false', '4 send messo dal modello ignorato senza richiesta (' + (await p.evaluate(() => __mk)).join() + ')');
  await run('rifai il piano di Alessandra Pilloni e invialo ad Alessandra');
  ok((await p.evaluate(() => __mk)).slice(-1)[0] === true, '4 con "invialo" il piano va al cliente');
  // 5) "inviaglielo" detto prima vale per quel cliente al messaggio dopo ("fai tutto"), non per un altro cliente
  await p.evaluate(() => ASSIST.open(null)); // nuova chat pulita
  await p.evaluate(() => { const t = ASSIST._tasks()[0]; if (t) t.msgs.length = 0; });
  await run('crea tutto per Alessandra Pilloni e inviaglielo'); await run('fai tutto');
  ok((await p.evaluate(() => __mk)).slice(-1)[0] === true, '5 "inviaglielo" del messaggio prima vale con "fai tutto"');
  await p.unroute(/\/api\/coach/); await p.route(/\/api\/coach/, r => r.fulfill({ json: { reply: 'Rifaccio', actions: [{ t: 'generate', client: 'c2', kind: 'workout', request: 'x', send: true }], more: false } }));
  await run('ottimizza il piano di Alessandro Tavella');
  ok((await p.evaluate(() => __mk)).slice(-1)[0] === false, '5 un altro cliente nominato dopo non riceve niente');
  await p.evaluate(() => { try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {} DC.sb.auth.signOut(); return 1; }); await p.waitForTimeout(4000);
  ok(logout.length > 0 && logout.every(u => /scope=local/.test(u)), '3 Esci con scope local (' + (logout.join(' ') || 'nessuna chiamata globale') + ')');
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
