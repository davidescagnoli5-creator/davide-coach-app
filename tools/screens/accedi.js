// Accedi sempre funzionante da scollegati (protezione): node tools/screens/accedi.js
// Telefono e tablet, barra in basso o laterale, partendo da una sezione qualsiasi o già da Messaggi:
// pulsante account → «Accedi» porta al modulo email/password; «Registrati come cliente/professionista» idem;
// «Aspetto» apre la finestra Aspetto; «Chiudi» chiude. Da PC: «Accedi» in fondo alla barra laterale.
const { serve } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const port = 8500 + Math.floor(Math.random() * 90); const srv = await serve(port); const b = await chromium.launch();
  const mk = async (w, h, mob, nav, hang) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, serviceWorkers: 'block' });
    await ctx.addInitScript(n => { localStorage.setItem('dc-onb', '1'); localStorage.setItem('dcSignedIn', '1'); if (n) localStorage.setItem('dcNav', JSON.stringify({ pos: n })); sessionStorage.setItem('instSkip', String(Date.now() + 864e5)); }, nav);
    if (hang) await ctx.addInitScript(() => { let S; Object.defineProperty(window, 'supabase', { configurable: true, get: () => S, set: v => { S = v; const cc = v.createClient; v.createClient = (...a) => { const c = cc(...a); c.auth.getSession = () => new Promise(() => {}); return c; }; } }); });
    await ctx.route(/supabase\.co|\/api\//, r => { const p = new URL(r.request().url()).pathname; if (p.startsWith('/auth/v1/user')) return r.fulfill({ status: 401, json: {} });
      if (p.startsWith('/rest/v1/')) return r.fulfill({ json: [] }); if (p.startsWith('/realtime')) return r.abort(); return r.fulfill({ json: {} }); });
    const p = await ctx.newPage(); p._ctx = ctx; return p; };
  const form = p => p.evaluate(() => [...document.querySelectorAll('#v-messaggi input[type="email"]')].some(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }));
  const openSheet = async p => { const am = p.locator('.accM:visible, .mtAv:visible').first(); await am.tap().catch(() => am.click().catch(() => {})); await p.waitForTimeout(600); };
  const url = h => `http://localhost:${port}/${h}`;
  // tel-sessione-bloccata: il controllo della sessione non risponde mai (WebView Android), Accedi deve funzionare lo stesso
  for (const [w, h, nav, start, tag, hang] of [[390, 844, 'b', '#oggi', 'tel'], [390, 844, 'l', '#foto', 'tel-laterale'], [390, 844, 'b', '#messaggi', 'tel-gia-messaggi'], [820, 1180, null, '#dashboard', 'tablet'], [393, 851, 'l', '#dashboard', 'tel-sessione-bloccata', 1]]) {
    const p = await mk(w, h, true, nav, hang); if (hang) await p.waitForTimeout(4000); await p.goto(url(start)); await p.waitForTimeout(3000);
    if (start === '#messaggi') await p.evaluate(() => scrollTo(0, 99999));
    await openSheet(p);
    const acc = p.locator('.accS [data-a="in"]');
    ok(await acc.isVisible().catch(() => false), tag + ' «Accedi» nella finestra account');
    for (const k of ['upc', 'upp', 'x']) ok(await p.locator(`.accS [data-a="${k}"]`).isVisible().catch(() => false), tag + ' pulsante ' + k + ' visibile');
    ok(await p.locator('.accS [data-xth]').isVisible().catch(() => false), tag + ' «Aspetto» visibile');
    await acc.tap().catch(() => {}); await p.waitForTimeout(2500);
    ok(await form(p), tag + ' Accedi → modulo email/password a schermo');
    ok(!(await p.locator('.accS').count()), tag + ' finestra account chiusa');
    if (tag === 'tel') {
      await openSheet(p); await p.locator('.accS [data-a="upc"]').tap().catch(() => {}); await p.waitForTimeout(3000);
      ok(/ruolo=cliente/.test(p.url()) && await form(p), tag + ' Registrati come cliente → modulo');
      await openSheet(p); await p.locator('.accS [data-a="upp"]').tap().catch(() => {}); await p.waitForTimeout(3000);
      ok(/ruolo=pro/.test(p.url()) && await form(p), tag + ' Registrati come professionista → modulo');
      await openSheet(p); await p.locator('.accS [data-xth]').tap().catch(() => {}); await p.waitForTimeout(800);
      ok(!(await p.locator('.accS .bx').count()) || await p.locator('.thO,.thP,[aria-label*="Aspetto"]').first().isVisible().catch(() => false), tag + ' Aspetto si apre');
      await p.keyboard.press('Escape'); await p.goto(url('#oggi')); await p.waitForTimeout(2000);
      await openSheet(p); await p.locator('.accS [data-a="x"]').tap().catch(() => {}); await p.waitForTimeout(400);
      ok(!(await p.locator('.accS').count()), tag + ' Chiudi chiude la finestra');
    }
    await p.screenshot({ path: `${__dirname}/out/accedi-${tag}.png` }); await p._ctx.close();
  }
  // r205 tel-pagina-vuota: la sezione Messaggi non compare (pagina vuota come sul telefono di Davide il 18/12):
  // Accedi deve aprire il modulo email/password nella finestra e far entrare davvero (sessione salvata, app collegata).
  { const p = await mk(393, 851, true, 'b'); await p._ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#v-messaggi{display:none!important}'; document.head.appendChild(st); }); });
    let tok = 0; await p._ctx.route(/\/auth\/v1\/token/, r => { tok++; const b = JSON.parse(r.request().postData() || '{}'); if (b.password !== 'giusta') return r.fulfill({ status: 400, json: { error: 'invalid_grant', error_description: 'Invalid login credentials' } });
      const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: b.email, app_metadata: {}, user_metadata: {} };
      return r.fulfill({ json: { access_token: 'x.eyJzdWIiOiIxIn0.x', token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user } }); });
    await p._ctx.route(/\/rest\/v1\/profiles/, r => r.fulfill({ json: tok >= 2 ? [{ id: '00000000-0000-4000-8000-000000000001', role: 'pro', name: 'Prova' }] : [] }));
    await p._ctx.route(/\/auth\/v1\/user/, r => tok >= 2 ? r.fulfill({ json: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'a@b.it' } }) : r.fulfill({ status: 401, json: {} }));
    await p.goto(url('#dashboard')); await p.waitForTimeout(3000); await openSheet(p);
    await p.locator('.accS [data-a="in"]').tap().catch(() => {}); await p.waitForTimeout(2500);
    ok(await p.locator('.accQ input[type="email"]').isVisible().catch(() => false), 'tel-pagina-vuota Accedi → modulo nella finestra');
    if (!(await p.locator('.accQ').count())) { await p._ctx.close(); throw new Error('modulo nella finestra assente'); }
    await p.fill('.accQ input[type="email"]', 'a@b.it'); await p.fill('.accQ input[type="password"]', 'sbagliata'); await p.locator('.accQ [type="submit"]').tap(); await p.waitForTimeout(800);
    ok(/non corretti/.test(await p.locator('.accQe').innerText().catch(() => '')), 'tel-pagina-vuota password sbagliata → messaggio chiaro');
    await p.fill('.accQ input[type="password"]', 'giusta'); await p.locator('.accQ [type="submit"]').tap(); await p.waitForTimeout(4000);
    const s = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('sb-cprxonxsgbtfdvszyais-auth-token') || 'null'); } catch (e) { return null; } });
    ok(tok === 2 && s && s.access_token && s.expires_at > Date.now() / 1000, 'tel-pagina-vuota password giusta → sessione salvata');
    ok(!(await p.locator('.accQ').count()), 'tel-pagina-vuota dopo l\'accesso la pagina si riapre');
    ok(await p.evaluate(() => !!(window.DC && DC.me && DC.me.id)), 'tel-pagina-vuota dopo l\'accesso l\'app è collegata');
    await p.screenshot({ path: `${__dirname}/out/accedi-tel-pagina-vuota.png` }); await p._ctx.close(); }
  { const p = await mk(1440, 900, false, null); await p.goto(url('#oggi')); await p.waitForTimeout(3000);
    const acc = p.locator('nav.side .acc').first(); ok(await acc.isVisible().catch(() => false), 'pc riquadro account in fondo alla barra');
    await acc.click({ position: { x: 20, y: 20 } }).catch(() => {}); await p.waitForTimeout(700);
    const a = p.locator('.accS [data-a="in"], nav.side .acc [data-a="in"]:visible').first(); ok(await a.isVisible().catch(() => false), 'pc «Accedi» raggiungibile');
    await a.click().catch(() => {}); await p.waitForTimeout(2500); ok(await form(p), 'pc Accedi → modulo'); await p._ctx.close(); }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
