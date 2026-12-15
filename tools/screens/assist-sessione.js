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
  await p.evaluate(() => { try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {} DC.sb.auth.signOut(); return 1; }); await p.waitForTimeout(4000);
  ok(logout.length > 0 && logout.every(u => /scope=local/.test(u)), '3 Esci con scope local (' + (logout.join(' ') || 'nessuna chiamata globale') + ')');
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
