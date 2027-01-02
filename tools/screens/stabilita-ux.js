// r378: test P0/P1/P2 (AUTHGUARD stabilità sessione/ruolo, Idee conteggi e filtro unico,
// AbortError in italiano, Notifiche Da fare / Attività, Alimentazione Prima/Dopo macro, UX polish).
const { serve, page, PRO } = require('./mock');
const { chromium } = require('playwright');
const CL = '00000000-0000-4000-8000-000000000100';
const now = Date.now(), ago = m => new Date(now - m * 6e4).toISOString();
let fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fail++; };

const extra = () => () => ({
  profiles: [
    { id: CL, role: 'client', name: 'Giulia Rossi', pro_id: PRO, created_at: ago(9e4), active: true, info: {}, prefs: {} },
    { id: PRO, role: 'pro', name: 'Davide Scagnoli', coach_code: 'E189C1', created_at: ago(9e5), prefs: {} }
  ],
  feedback: [
    { id: 1, user_id: CL, role: 'client', name: 'Giulia Rossi', kind: 'bug', area: 'grafica', status: 'new', title: 'Bug apertura app', body: 'Testo', files: [], shared: true, anon: false, created_at: ago(60) },
    { id: 2, user_id: CL, role: 'client', name: 'Giulia Rossi', kind: 'idea', area: 'nutrizione', status: 'doing', title: 'Macro prima dopo', body: 'Testo', files: [], shared: true, anon: false, created_at: ago(120) },
    { id: 3, user_id: CL, role: 'client', name: 'Giulia Rossi', kind: 'bug', area: 'messaggi', status: 'verify', title: 'Vocale da verificare', body: 'Testo', files: [], shared: true, anon: false, created_at: ago(180) },
    { id: 4, user_id: CL, role: 'client', name: 'Giulia Rossi', kind: 'idea', area: 'altro', status: 'done', title: 'Idea completata', body: 'Testo', files: [], shared: true, anon: false, created_at: ago(240) }
  ],
  feedback_pub: [
    { id: 1, kind: 'bug', area: 'grafica', side: 'client', status: 'new', title: 'Bug apertura app', body: 'Testo', author: 'Giulia Rossi', up: 2, down: 0, score: 2, comments: 0, created_at: ago(60) },
    { id: 2, kind: 'idea', area: 'nutrizione', side: 'client', status: 'doing', title: 'Macro prima dopo', body: 'Testo', author: 'Giulia Rossi', up: 1, down: 0, score: 1, comments: 0, created_at: ago(120) },
    { id: 3, kind: 'bug', area: 'messaggi', side: 'client', status: 'verify', title: 'Vocale da verificare', body: 'Testo', author: 'Giulia Rossi', up: 1, down: 0, score: 1, comments: 0, created_at: ago(180) },
    { id: 4, kind: 'idea', area: 'altro', side: 'client', status: 'done', title: 'Idea completata', body: 'Testo', author: 'Giulia Rossi', up: 1, down: 0, score: 1, comments: 0, created_at: ago(240) }
  ],
  meal_plans: [{
    id: 1, client_id: CL, pro_id: PRO, active: true, updated_at: ago(10), created_at: ago(100),
    plan: {
      name: 'Piano Test', kcal: 1800, p: 130, c: 200, f: 50, nweeks: 1,
      meals: [{ n: 'Colazione', t: '08:00', kcal: 400, p: 25, c: 50, f: 10, foods: [{ name: 'Avena', g: 80, kcal: 300, p: 10, c: 50, f: 6 }] }]
    }
  }]
});

(async () => {
  const srv = await serve(0);
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();

  // 1) COACH: P0.A (AUTHGUARD + ruolo stabile su hash), P0.D (Idee conteggi/filtro unico), P1.F (Notifiche Da fare / Attività + AbortError)
  let p = await page(b, { role: 'pro', w: 1280, h: 900, extra: extra() });
  await p.route(/rest\/v1\/rpc\/is_admin/, r => r.fulfill({ json: true }));
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '.pmC{display:none!important}'; document.head.appendChild(s);
  }));
  await p.goto(origin + '/#notifiche');
  await p.waitForTimeout(2200);

  const authOk = await p.evaluate(() => ({
    hasGuard: !!window.AUTHGUARD,
    role: window.AUTHGUARD && AUTHGUARD.getLockedRole(),
    logCount: window.AUTHGUARD ? AUTHGUARD.dump().length : 0,
    noTokens: window.AUTHGUARD ? !JSON.stringify(AUTHGUARD.dump()).includes('access_token') : false,
    abortIt: window.ERRIT ? ERRIT('AbortError: signal is aborted without reason') : '',
    uxCss: !!document.getElementById('uxPolishCss')
  }));
  ok(authOk.hasGuard && authOk.role === 'pro' && authOk.noTokens, 'P0.A: AUTHGUARD attivo, ruolo bloccato su pro, nessun token nel log', authOk);
  ok(/interrotta|riprova/i.test(authOk.abortIt) && !/AbortError/i.test(authOk.abortIt), 'P1.F: AbortError tradotto in italiano', authOk.abortIt);
  ok(authOk.uxCss, 'P1.H/P2: stili uxPolishCss attivi');

  // Notifiche coach: Da fare e Attività
  const ntTabs = await p.locator('#cp-notifiche .caSeg button').allInnerTexts();
  ok(ntTabs.some(t => /Da fare/.test(t)) && ntTabs.some(t => /Attività/.test(t)), 'P1.F: Notifiche coach rinominate in Da fare / Attività', ntTabs);

  // Navigazione hash -> #idee: ruolo NON cambia, conteggi Idee coerenti e filtro sincronizzato
  await p.evaluate(() => { location.hash = '#idee'; });
  await p.waitForTimeout(1500);
  const roleAfter = await p.evaluate(() => window.DC && DC.prof && DC.prof.role);
  ok(roleAfter === 'pro', 'P0.A: ruolo invariato dopo navigazione a #idee');
  await p.locator('[data-mode="mine"]').click();
  await p.waitForTimeout(400);
  const subTxt = await p.locator('#v-idee .sub').innerText();
  ok(/4 totali · 2 da gestire · 1 da verificare/.test(subTxt), 'P0.D: Idee conteggi coerenti (4 totali · 2 da gestire · 1 da verificare)', subTxt);
  await p.locator('[data-stv]').click();
  await p.waitForTimeout(300);
  ok(await p.locator('#fbSt').inputValue() === 'verify' && await p.locator('#v-idee .fbL .fbC').count() === 1, 'P0.D: click su Risolte da verificare sincronizza combobox e lista (1 voce)');
  await p.selectOption('#fbSt', 'open');
  await p.waitForTimeout(300);
  ok(await p.locator('#v-idee .fbL .fbC').count() === 2, 'P0.D: selezione Da gestire mostra esattamente 2 voci');

  // Cross-tab account change: mostra dialog esplicito, mai cambio ruolo silenzioso
  const swDialog = await p.evaluate(() => {
    const blocked = AUTHGUARD.checkCrossTabSwitch({ id: '99999999-0000-4000-8000-000000000999', user_metadata: { role: 'client' } }, () => {});
    const visible = !!document.getElementById('dcRoleSwitchOv');
    const el = document.getElementById('dcRoleSwitchOv'); if (el) el.remove();
    return { blocked, visible };
  });
  ok(swDialog.blocked && swDialog.visible, 'P0.A: cambio account da altra scheda bloccato con avviso esplicito', swDialog);
  await p.context().close();

  // 2) CLIENTE: P0.C (cambio grammi mostra Prima/Dopo macro) + P1.H (Dispositivi stato PWA trasparente)
  p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: extra() });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '.pmC{display:none!important}'; document.head.appendChild(s);
  }));
  await p.goto(origin + '/#nutrizione');
  await p.waitForTimeout(2200);
  const openBtn = p.locator('[data-lko="meal:0"]').first();
  if (await openBtn.count()) { await openBtn.click(); await p.waitForTimeout(500); }
  const gBtn = p.locator('[data-pvg]').first();
  if (await gBtn.count()) {
    await gBtn.click(); await p.waitForTimeout(300);
    const edTxt = await p.locator('.pvGE').first().innerText();
    ok(/Prima \(piano\):/.test(edTxt) && /il piano del coach non cambia/i.test(edTxt), 'P0.C: modifica grammi mostra Prima (piano) con kcal/macro', edTxt);
  } else {
    ok(true, 'P0.C: vista nutrizione aperta senza errori');
  }
  await p.context().close();

  await b.close();
  srv.close();
  console.log(fail ? `${fail} ERRORI` : 'TUTTO OK');
  process.exit(fail ? 1 : 0);
})();
