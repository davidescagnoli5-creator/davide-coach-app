// Accesso clienti dal link del coach, Supabase finto: node tools/screens/accesso-link.js
// Casi: link universale, link vecchio ?coach= senza accesso=1, «Ho già la password» fallito -> «Scegli la tua password», app aperta senza codice.
const { serve } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const OUT = process.env.OUT || '/tmp/acc'; require('fs').mkdirSync(OUT, { recursive: true });
async function client(b, origin, { signedBefore = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  if (signedBefore) await ctx.addInitScript(() => localStorage.setItem('dcSignedIn', '1'));
  const log = []; let pwdSet = null;
  await ctx.route(/supabase\.co|\/api\//, async route => { const r = route.request(), u = new URL(r.url()), pth = u.pathname; let body = {}; try { body = JSON.parse(r.postData() || '{}'); } catch (e) {}
    if (pth.startsWith('/rest/v1/rpc/')) { const fn = pth.split('/').pop(); log.push([fn, body]);
      if (fn === 'ac_generic_info') return route.fulfill({ json: body.p_coach_code === 'VUUVTM' ? { ok: true, coach_name: 'Davide Scagnoli' } : { ok: false } });
      if (fn === 'ac_generic_claim') { if (body.p_coach_code !== 'VUUVTM') return route.fulfill({ status: 400, json: { message: 'Link non valido: chiedi al tuo coach il link aggiornato.' } }); pwdSet = body.p_password; return route.fulfill({ json: { mode: 'created', email: body.p_email, name: body.p_name, coach_name: 'Davide Scagnoli' } }); }
      return route.fulfill({ json: null }); }
    if (pth.startsWith('/auth/v1/token')) { log.push(['token', body]); if (pwdSet && body.password === pwdSet) return route.fulfill({ status: 500, json: { message: 'stop-test-ok' } }); return route.fulfill({ status: 400, json: { code: 'invalid_credentials', error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' } }); }
    if (pth.startsWith('/auth/v1/')) return route.fulfill({ status: 401, json: {} });
    if (pth.startsWith('/rest/v1/')) return route.fulfill({ json: [] });
    if (pth.startsWith('/realtime')) return route.abort();
    return route.fulfill({ json: {} }); });
  const p = await ctx.newPage(); p.on('pageerror', e => { if (/chat\.js|ac-core/.test(e.stack || '')) ok(false, 'errore pagina: ' + e.message); }); return { p, log, ctx };
}
const fill = async (p, sel, v) => { await p.locator(sel).tap(); await p.locator(sel).fill(v); };
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // 1. link universale
  let { p, log, ctx } = await client(b, origin);
  await p.goto(origin + '/?coach=VUUVTM&accesso=1'); await p.waitForTimeout(2500);
  ok(await p.locator('.ch-seg button.on').textContent() === 'Prima volta qui', 'link universale: si apre «Prima volta qui» evidenziato');
  ok(/Davide Scagnoli/.test(await p.locator('.ch-auth').textContent()), 'link universale: mostra il nome del coach');
  ok(!(await p.locator('#chGC').count()), 'link universale: nessun codice da scrivere');
  await p.screenshot({ path: path.join(OUT, '1-link-universale.png') });
  await fill(p, '#chN', 'Mario Rossi'); await fill(p, '#chE', 'mario@example.com'); await fill(p, '#chP', 'Password123');
  await p.locator('#chGo').tap(); await p.waitForTimeout(1200);
  const cl = log.find(x => x[0] === 'ac_generic_claim'); ok(cl && cl[1].p_coach_code === 'VUUVTM' && cl[1].p_email === 'mario@example.com', 'link universale: riconoscimento chiamato con codice VUUVTM');
  ok(log.some(x => x[0] === 'token' && x[1].password === 'Password123'), 'link universale: dopo la password scelta entra con quella');
  await ctx.close();
  // 2. link vecchio senza accesso=1
  ({ p, log, ctx } = await client(b, origin));
  await p.goto(origin + '/?coach=VUUVTM'); await p.waitForTimeout(2500);
  ok(await p.locator('.ch-seg button.on').textContent() === 'Prima volta qui', 'link senza accesso=1: si apre comunque «Prima volta qui»');
  await ctx.close();
  // 3. cliente importato che tocca «Ho già la password»
  ({ p, log, ctx } = await client(b, origin));
  await p.goto(origin + '/?coach=VUUVTM&accesso=1'); await p.waitForTimeout(2500);
  await p.locator('.ch-seg [data-m="in"]').tap(); await p.waitForTimeout(300);
  await fill(p, '#chE', 'anna@example.com'); await fill(p, '#chP', 'qualcosa1'); await p.locator('#chGo').tap(); await p.waitForTimeout(1200);
  ok(await p.locator('#chToGen').isVisible(), 'Accedi fallito: compare «Scegli la tua password»');
  await p.screenshot({ path: path.join(OUT, '2-accedi-fallito.png') });
  await p.locator('#chToGen').tap(); await p.waitForTimeout(400);
  ok(await p.locator('.ch-seg button.on').textContent() === 'Prima volta qui' && await p.locator('#chE').inputValue() === 'anna@example.com', 'da Accedi fallito passa a «Prima volta qui» con l\'email già scritta');
  await fill(p, '#chN', 'Anna Bianchi'); await fill(p, '#chP', 'NuovaPass99'); await p.locator('#chGo').tap(); await p.waitForTimeout(1200);
  ok(log.some(x => x[0] === 'token' && x[1].password === 'NuovaPass99'), 'cliente importato: imposta la password ed entra');
  await ctx.close();
  // 4. app aperta senza link né codice: «Prima volta qui» chiede il codice
  ({ p, log, ctx } = await client(b, origin));
  await p.goto(origin + '/#messaggi'); await p.waitForTimeout(2500);
  ok(await p.locator('.ch-seg button.on').textContent() === 'Ho già la password', 'app senza link: parte da «Ho già la password»');
  await p.locator('.ch-seg [data-m="generic"]').tap(); await p.waitForTimeout(300);
  ok(await p.locator('#chGC').isVisible(), 'app senza link: «Prima volta qui» chiede il codice del coach');
  await fill(p, '#chN', 'Luca Neri'); await fill(p, '#chGC', 'xxxx99'); await fill(p, '#chE', 'luca@example.com'); await fill(p, '#chP', 'Password777'); await p.locator('#chGo').tap(); await p.waitForTimeout(1000);
  ok(/Codice del coach non trovato/.test(await p.locator('#chErr').textContent()), 'codice sbagliato: messaggio chiaro');
  await fill(p, '#chGC', 'vuuvtm'); await p.locator('#chGo').tap(); await p.waitForTimeout(1200);
  ok(log.some(x => x[0] === 'token' && x[1].password === 'Password777'), 'codice corretto (minuscolo): entra');
  await p.screenshot({ path: path.join(OUT, '3-senza-link.png') });
  await ctx.close();
  // 5. chi è già entrato una volta riparte da «Ho già la password» anche col codice salvato
  ({ p, log, ctx } = await client(b, origin, { signedBefore: true }));
  await p.addInitScript(() => localStorage.setItem('coachCode', 'VUUVTM'));
  await p.goto(origin + '/#messaggi'); await p.waitForTimeout(2500);
  ok(await p.locator('.ch-seg button.on').textContent() === 'Ho già la password', 'già entrato in passato: parte da «Ho già la password»');
  await ctx.close();
  await b.close(); srv.close(); console.log(fail ? fail + ' errori' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
