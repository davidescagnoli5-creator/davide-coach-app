// Password dimenticata (email/telefono) e link «Entra con un tocco» (Davide 30/12), server finto: node tools/screens/recupero-accesso.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const OUT = process.env.OUT || '/tmp/rec'; require('fs').mkdirSync(OUT, { recursive: true });
const U = { id: '00000000-0000-4000-8000-0000000001aa', email: 'anna@example.com', aud: 'authenticated', role: 'authenticated' };
const SBK = 'sb-cprxonxsgbtfdvszyais-auth-token', SES = { access_token: 'a.b.c', refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, user: U };
async function open(b, origin, url, { mobile = true, ch = true, as = null } = {}) {
  const ctx = await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
  if (as) await ctx.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [SBK, Object.assign({}, SES, { user: as, expires_at: Math.floor(Date.now() / 1000) + 3600 })]);
  const log = []; let used = false;
  await ctx.route(/supabase\.co|\/api\//, async route => { const r = route.request(), pth = new URL(r.url()).pathname; let B = {}; try { B = JSON.parse(r.postData() || '{}'); } catch (e) {}
    if (pth === '/functions/v1/accesso') { log.push(B); const J = (json, status = 200) => route.fulfill({ status, json });
      if (B.action === 'request') return J({ rid: '00000000-0000-4000-8000-00000000beef', via: !ch ? 'coach' : B.id.includes('@') ? 'email' : 'phone' });
      if (B.action === 'reset') return B.token === 'tk1' || B.code === '123456' ? J({ email: U.email }) : J({ error: 'Codice sbagliato o scaduto. Controllalo oppure chiedine un altro.' }, 400);
      if (B.action === 'info') return B.token === 'ac1.buono' && !used ? J({ user_id: U.id, name: 'Anna Bianchi', coach: 'Davide Scagnoli' }) : J({ error: 'Questo link è scaduto o è già stato usato.' }, 404);
      if (B.action === 'tap') { used = true; return J({ session: SES }); } }
    if (pth.startsWith('/auth/v1/token')) { log.push({ action: 'login', ...B }); return B.password === 'NuovaPass99' ? route.fulfill({ json: SES }) : route.fulfill({ status: 400, json: { error_description: 'Invalid login credentials' } }); }
    if (pth.startsWith('/auth/v1/user')) return route.fulfill({ json: as || U });
    if (pth.startsWith('/rest/v1/profiles')) return route.fulfill({ json: { id: U.id, name: 'Anna Bianchi', role: 'client', prefs: {} } });
    if (pth.startsWith('/rest/v1/rpc/')) return route.fulfill({ json: null });
    if (pth.startsWith('/rest/v1/')) return route.fulfill({ json: [] });
    if (pth.startsWith('/realtime')) return route.abort();
    return route.fulfill({ json: {} }); });
  const p = await ctx.newPage(); p.on('pageerror', e => { if (/recupera\.js/.test(e.stack || '')) ok(false, 'errore pagina: ' + e.message); });
  await p.goto(origin + url); return { p, log, ctx, saved: () => p.evaluate(k => localStorage.getItem(k), SBK) };
}
const F = (p, n, v) => p.locator(`#rcO [name=${n}]`).fill(v), go = p => p.locator('#rcO [type=submit]').click(), txt = p => p.locator('#rcO').innerText();
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
const fits = p => p.evaluate(() => { const f = document.querySelector('#rcO form').getBoundingClientRect(); return f.left >= 0 && f.right <= innerWidth && document.querySelector('#rcO').scrollWidth <= innerWidth; });
(async () => { const srv = await serve(9100 + Math.floor(Math.random() * 90)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const mobile of [true, false]) { const T = mobile ? 'telefono: ' : 'computer: ';
    const { p, log, ctx, saved } = await open(b, O, '/#messaggi', { mobile }); await p.waitForSelector('#chLost', { timeout: 20000 });
    await p.locator('#chE').fill('anna@example.com'); await shot(p, 'accedi-' + mobile); await p.locator('#chLost').click();
    ok(await p.locator('#rcO [name=id]').inputValue() === 'anna@example.com', T + '«Password dimenticata?» porta con sé l\'email già scritta'); await shot(p, 'chiedi-' + mobile);
    await go(p); await p.waitForSelector('#rcO [name=code]'); ok(/spam/.test(await txt(p)) && await fits(p), T + 'dopo la richiesta chiede il codice, tutto dentro lo schermo'); await shot(p, 'codice-' + mobile);
    await F(p, 'code', '999999'); await F(p, 'pw', 'NuovaPass99'); await F(p, 'pw2', 'altra'); await go(p); ok(/non coincidono/.test(await txt(p)) && !log.some(x => x.action === 'reset'), T + 'password diverse: si ferma prima');
    await F(p, 'pw2', 'NuovaPass99'); await go(p); await p.waitForFunction(() => /Codice sbagliato/.test(document.querySelector('#rcO').innerText)); ok(true, T + 'codice sbagliato: messaggio chiaro, si può riprovare');
    await F(p, 'code', '123 456'); await go(p); await p.waitForFunction(k => localStorage.getItem(k), SBK, { timeout: 8000 }); await p.waitForTimeout(1500);
    ok(log.some(x => x.action === 'login' && x.password === 'NuovaPass99') && /anna@/.test(await saved()), T + 'codice giusto: password cambiata ed è dentro'); ok(!await p.locator('#rcO').count(), T + 'la finestra non resta aperta'); await ctx.close(); }
  { const { p, log, ctx } = await open(b, O, '/#messaggi'); await p.waitForSelector('#chLost', { timeout: 20000 }); await p.locator('#chLost').click(); await F(p, 'id', '340 1234567'); await go(p); await p.waitForSelector('#rcO [name=code]');
    ok(log[0].id === '340 1234567' && /messaggio/.test(await txt(p)), 'telefono come recapito: codice per messaggio'); await p.locator('#rcO [data-r=again]').click(); ok(await p.locator('#rcO [name=id]').inputValue() === '340 1234567', 'non arrivato: si torna indietro'); await p.locator('#rcO [data-r=x]').click(); ok(!await p.locator('#rcO').count() && await p.locator('#chF').isVisible(), 'Chiudi torna al modulo Accedi'); await ctx.close(); }
  { const { p, ctx } = await open(b, O, '/#messaggi', { ch: false }); await p.waitForSelector('#chLost', { timeout: 20000 }); await p.locator('#chLost').click(); await F(p, 'id', 'anna@example.com'); await go(p); await p.waitForFunction(() => /coach/.test(document.querySelector('#rcO .rcH').innerText)); ok(true, 'servizio non collegato: dice che il coach è avvisato, niente codice inesistente'); await shot(p, 'coach'); await ctx.close(); }
  { const { p, log, ctx, saved } = await open(b, O, '/?recupera=tk1'); await p.waitForSelector('#rcO [name=pw]'); await F(p, 'pw', 'NuovaPass99'); await F(p, 'pw2', 'NuovaPass99'); await go(p); await p.waitForFunction(k => localStorage.getItem(k), SBK, { timeout: 8000 }); await p.waitForTimeout(800); ok(log.some(x => x.token === 'tk1') && await saved() && !/recupera/.test(p.url()), 'link dell\'email: nuova password ed entra, il link sparisce dall\'indirizzo'); await ctx.close(); }
  { const { p, log, ctx, saved } = await open(b, O, '/?entra=ac1.buono'); await p.waitForSelector('#rcO [type=submit]'); await p.waitForTimeout(2500);
    ok(/Ciao Anna/.test(await txt(p)) && !log.some(x => x.action === 'tap'), 'entra con un tocco: aprire la pagina non consuma il link'); await shot(p, 'tocco'); await go(p); await p.waitForFunction(k => localStorage.getItem(k), SBK, { timeout: 8000 }); await p.waitForTimeout(1500);
    ok(await saved() && !/entra=/.test(p.url()) && !await p.locator('#rcO').count(), 'entra con un tocco: un tocco ed è dentro, senza password'); await ctx.close(); }
  { const { p, ctx } = await open(b, O, '/?entra=ac1.vecchio'); await p.waitForFunction(() => /non valido/.test((document.querySelector('#rcO') || {}).innerText || '')); await p.locator('#rcO [data-r=lost]').click(); ok(await p.locator('#rcO [name=id]').count() === 1, 'link scaduto: lo dice e offre il recupero'); await ctx.close(); }
  { const { p, log, ctx, saved } = await open(b, O, '/?entra=ac1.buono', { as: { id: PRO, email: 'coach@example.com' } }); await p.waitForFunction(() => /coach@example/.test((document.querySelector('#rcO') || {}).innerText || '')); ok(!log.some(x => x.action === 'tap') && /coach@/.test(await saved()), 'aperto dal coach già collegato: non consuma il link e non cambia account'); await ctx.close(); }
  { const { p, log, ctx } = await open(b, O, '/?entra=ac1.buono', { as: U }); await p.waitForTimeout(3000); ok(!await p.locator('#rcO').count() && !log.some(x => x.action === 'tap'), 'cliente già dentro: entra e basta'); await ctx.close(); }
  { // coach: pulsante in Clienti
    for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) { const p = await page(b, { role: 'pro', w, h, mobile }); const calls = [];
      await p.context().route(/rpc\/pro_client_(links|tap_link)/, r => { const fn = r.request().url().split('/').pop().split('?')[0]; if (/tap/.test(fn)) { calls.push(JSON.parse(r.request().postData())); return r.fulfill({ json: { client_id: U.id, name: 'Anna Bianchi', token: 'ac1.nuovo' } }); } return r.fulfill({ json: [{ client_id: U.id, name: 'Anna Bianchi', email: U.email, phone: '+39 340 1234567', kind: 'esistente', signed_in: true, last_seen: new Date().toISOString(), used_at: new Date().toISOString() }] }); });
      await p.goto(O + '/#clienti'); await p.waitForSelector('#ciBox [data-ci^="tap:"]', { state: 'attached', timeout: 25000 }); await p.evaluate(() => { const x = document.querySelector('#ciBox [data-ci^="tap:"]'); x.click(); }); await p.waitForSelector('#ciBox [data-ci^="copytap:"]', { state: 'attached' });
      const href = decodeURIComponent(await p.locator('#ciBox a', { hasText: 'entra con un tocco' }).getAttribute('href')); ok(calls[0].p_client === U.id && /wa\.me\/393401234567/.test(href) && /\?entra=ac1\.nuovo/.test(href) && /Ciao Anna/.test(href), w + ': il coach crea il link con un tocco e lo manda su WhatsApp al suo cliente');
      await p.locator('[data-a="newclient"]:visible').first().click(); await p.waitForTimeout(900); const bt = p.locator('#ciBox [data-ci^="copytap:"]'); await bt.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); ok(await bt.isVisible(), w + ': il pulsante si vede da «+ Nuovo cliente»'); await shot(p, 'clienti-' + w); await p.context().close(); } }
  await b.close(); srv.close(); console.log(fail ? fail + ' errori' : 'tutto ok'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR ' + e.stack); process.exit(1); });
