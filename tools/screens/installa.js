// "Scarica l'app Meridian": finestra a ogni entrata + punto fisso nel menu. Supabase finto: node tools/screens/installa.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  wv: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36'
};
(async () => {
  const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const open = async (o, { ua, prefs, hash = '#oggi' } = {}) => {
    const patches = [];
    const p = await page(b, Object.assign(o, { inst: true }, prefs ? { extra: (role, { CL, PRO }) => ({ profiles: [{ id: CL(0), role: 'client', name: 'Alessandra Pilloni', pro_id: PRO, created_at: '2026-11-01T00:00:00Z', prefs }, { id: PRO, role: 'pro', name: 'Davide Scagnoli', coach_code: 'E189C1' }] }) } : {}));
    if (ua) await p.addInitScript(u => Object.defineProperty(navigator, 'userAgent', { get: () => u }), ua);
    await p.route(/rest\/v1\/profiles/, async r => {
      if (r.request().method() === 'PATCH') { patches.push(r.request().postDataJSON()); return r.fulfill({ status: 204, body: '' }); }
      return r.fallback();
    });
    p._patches = patches;
    await p.goto(origin + '/' + hash); await p.waitForTimeout(5000);
    return p;
  };
  const vis = async (p, sel) => (await p.locator(sel).count()) && await p.locator(sel).first().isVisible();

  // 1. Cliente su Android, dal browser
  let p = await open({ role: 'client', w: 390, h: 844, mobile: true }, { ua: UA.android });
  ok(await vis(p, '.instO .bx'), 'Android: finestra all\'entrata');
  const href = await p.locator('.instO a[data-inst="apk"]').getAttribute('href').catch(() => '');
  ok(/releases\/download\/android\/DavideCoach\.apk$/.test(href || ''), 'Android: pulsante Scarica l\'app con link APK pubblico (' + href + ')');
  ok(/Consenti da questa fonte/.test(await p.locator('.instO').innerText()), 'Android: passaggi per installare l\'APK');
  await p.screenshot({ path: `${__dirname}/out/inst-android.png` });
  await p.locator('.instO [data-inst="no"]').tap(); await p.waitForTimeout(300);
  ok(!(await p.locator('.instO').count()), 'Android: Non ora chiude');
  await p.reload(); await p.waitForTimeout(4500);
  ok(!(await p.locator('.instO').count()), 'Android: ricaricando subito dopo Non ora non ricompare');
  await p.evaluate(() => sessionStorage.setItem('instSkip', String(Date.now() - 31 * 6e4))); await p.reload(); await p.waitForTimeout(4500);
  ok(await vis(p, '.instO .bx'), 'Android: dopo 30 minuti ricompare');
  await p.locator('.instO [data-inst="no"]').tap(); await p.waitForTimeout(300);
  await p.locator('.accM').tap(); await p.waitForTimeout(400);
  ok(await vis(p, '.accS [data-instm]'), 'Android: "Scarica l\'app" nel menu account');
  await p.screenshot({ path: `${__dirname}/out/inst-android-menu.png` });
  await p.locator('.accS [data-instm]').tap(); await p.waitForTimeout(400);
  ok(await vis(p, '.instO .bx') && !(await p.locator('.accS').count()), 'Android: dal menu account si riapre la finestra');
  { const E = (p._errs || []).filter(x => !/postgres_changes/.test(x)); ok(!E.length, 'Android: nessun errore JS (escluso realtime del finto Supabase) ' + E.join(' | ')); }
  await p.context().close();

  // 2. Nuova apertura (nuova scheda) dopo un Non ora: ricompare
  p = await open({ role: 'client', w: 390, h: 844, mobile: true }, { ua: UA.android });
  ok(await vis(p, '.instO .bx'), 'Android: nuova apertura dell\'app, finestra di nuovo');
  await p.context().close();

  // 3. iPhone Safari
  p = await open({ role: 'client', w: 390, h: 844, mobile: true }, { ua: UA.iphone });
  const t = await p.locator('.instO').innerText().catch(() => '');
  ok(/Aggiungi alla schermata Home/.test(t) && /Condividi/.test(t), 'iPhone: passaggi Condividi → Aggiungi alla schermata Home');
  ok(!(await p.locator('.instO a[data-inst="apk"]').count()), 'iPhone: niente APK');
  await p.screenshot({ path: `${__dirname}/out/inst-iphone.png` });
  await p.locator('.instO [data-inst="ok"]').tap(); await p.waitForTimeout(500);
  ok(!(await p.locator('.instO').count()) && !p._patches.some(x => x.prefs && x.prefs.appInst), 'iPhone: Fatto chiude senza segnare l\'account (lo segna l\'apertura dalla Home)');
  await p.context().close();
  p = await open({ role: 'client', w: 390, h: 844, mobile: true }, { ua: UA.iphone });
  await p.context().close();
  { const ctxP = await page(b, { role: 'client', w: 390, h: 844, mobile: true, inst: true }); const pt = [];
    await ctxP.addInitScript(u => { Object.defineProperty(navigator, 'userAgent', { get: () => u }); Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); }, UA.iphone);
    await ctxP.route(/rest\/v1\/profiles/, r => { if (r.request().method() === 'PATCH') { pt.push(r.request().postDataJSON()); return r.fulfill({ status: 204, body: '' }); } return r.fallback(); });
    await ctxP.goto(origin + '/#oggi'); await ctxP.waitForTimeout(5000); p = ctxP;
    ok(!(await p.locator('.instO').count()), 'iPhone aperta dalla Home: nessuna finestra');
    ok(pt.some(x => x.prefs && x.prefs.appInst && x.prefs.appInst.ios), 'iPhone aperta dalla Home: account segnato (prefs.appInst.ios)'); }
  await p.context().close();

  // 4. Coach al computer
  p = await open({ role: 'pro', w: 1440, h: 900 });
  ok(await vis(p, '.instO .bx'), 'Computer: finestra all\'entrata');
  await p.waitForTimeout(800);
  const qr = await p.locator('.instO [data-qr] img').getAttribute('src').catch(() => '');
  ok(/^data:image\/gif/.test(qr || ''), 'Computer: QR da inquadrare col telefono');
  await p.screenshot({ path: `${__dirname}/out/inst-pc.png` });
  await p.locator('.instO [data-inst="no"]').click(); await p.waitForTimeout(300);
  ok(await vis(p, '#side > .instNav'), 'Computer: voce fissa nella barra laterale');
  await p.evaluate(() => location.hash = '#clienti'); await p.waitForTimeout(1500);
  ok(await vis(p, '#side > .instNav'), 'Computer: voce ancora lì cambiando sezione');
  await p.screenshot({ path: `${__dirname}/out/inst-pc-barra.png` });
  await p.locator('#side > .instNav').click(); await p.waitForTimeout(400);
  ok(await vis(p, '.instO .bx'), 'Computer: la voce apre la finestra');
  { const E = (p._errs || []).filter(x => !/postgres_changes/.test(x)); ok(!E.length, 'Computer: nessun errore JS (escluso realtime del finto Supabase) ' + E.join(' | ')); }
  await p.context().close();

  // 5. Dentro l'app Android nativa
  p = await open({ role: 'client', w: 390, h: 844, mobile: true, sab: 48 }, { ua: UA.wv });
  ok(!(await p.locator('.instO').count()), 'App nativa: nessuna finestra');
  await p.locator('.accM').tap(); await p.waitForTimeout(400);
  ok(!(await p.locator('.accS [data-instm]').count()), 'App nativa: nessuna voce nel menu');
  ok(p._patches.some(x => x.prefs && x.prefs.appInst && x.prefs.appInst.android), 'App nativa: account segnato come "ha l\'app Android"');
  await p.context().close();

  // 6. Ha già l'app sul telefono, apre Meridian dal browser
  p = await open({ role: 'client', w: 390, h: 844, mobile: true }, { ua: UA.android, prefs: { appInst: { android: '2026-12-15T10:00:00Z' } } });
  ok(!(await p.locator('.instO').count()), 'Ha già l\'app: nessuna finestra automatica');
  await p.locator('.accM').tap(); await p.waitForTimeout(400);
  ok(await vis(p, '.accS [data-instm]'), 'Ha già l\'app: voce nel menu comunque disponibile');
  await p.context().close();

  // 7. Non collegato: niente finestra
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', userAgent: UA.android }); const q = await ctx.newPage();
    await q.route(/supabase\.co|\/api\//, r => r.fulfill({ json: {} })); await q.goto(origin + '/'); await q.waitForTimeout(4000);
    ok(!(await q.locator('.instO').count()), 'Non collegato: nessuna finestra'); await ctx.close(); }

  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
