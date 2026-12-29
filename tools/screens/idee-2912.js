// Segnalazioni di Federica del 29/12 (Davide: «lavora tutto ciò che va lavorato»): #38 anello della Dashboard, #30 barre in tema scuro,
// #25 pulsanti in fondo al menu, #23 apertura dell'app con l'accesso da rinnovare. node tools/screens/idee-2912.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100', ago = i => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const days = f => [0, 1, 2].map(i => ({ client_id: CL0, day: ago(i + 1), data: f(i), updated_at: new Date().toISOString() }));
(async () => {
  const srv = await serve(9000 + Math.floor(Math.random() * 600)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const mk = (h, o = {}) => page(b, { role: 'client', w: 392, h: 850, mobile: true, extra: () => ({ messages: [], health_days: h }), ...o });
  await Promise.all([
    // #38: solo peso, nessun recupero vero: niente anello col 78 di esempio
    (async () => { const p = await mk(days(() => ({ fat: 19.6, weight: 53.7 }))); await p.goto(O + '/#oggi'); await p.waitForFunction(() => /53,7/.test(document.querySelector('#kpis').innerText), null, { timeout: 15000 });
      ok(!await p.locator('#ring').isVisible() && !/recupero su 100/.test(await p.locator('#v-oggi').innerText()), 'solo peso: nessun recupero inventato in Dashboard'); await p.screenshot({ path: OUT + '/idee2912-solo-peso.png' }); await p.context().close(); })(),
    // #38: orologio senza punteggio di recupero: anello vuoto dichiarato, mai un numero inventato
    (async () => { const p = await mk(days(() => ({ steps: 8000, hrv: 55 }))); await p.goto(O + '/#oggi'); await p.waitForFunction(() => /non disponibile/.test((document.querySelector('#ring') || {}).innerText || ''), null, { timeout: 15000 });
      ok(await p.locator('#ring').isVisible() && !/78/.test(await p.locator('#ring').innerText()), 'orologio senza recupero: anello vuoto, nessun 78 di esempio'); await p.screenshot({ path: OUT + '/idee2912-senza-recupero.png' }); await p.context().close(); })(),
    // #38: recupero vero: il valore c'è e la scritta sta dentro l'anello, in vista semplice e completa
    ...[0, 1].map(async dark => { const p = await mk(days(i => ({ readiness: 81 - i, weight: 53.7 }))); if (dark) await p.emulateMedia({ colorScheme: 'dark' }); await p.goto(O + '/#oggi'); await p.waitForFunction(() => /81/.test((document.querySelector('#ring') || {}).innerText || ''), null, { timeout: 15000 });
      for (const v of ['semplice', 'completa']) { if (v === 'completa') { await p.click('[data-vs="0"]'); await p.waitForTimeout(300); }
        const r = await p.evaluate(() => { const R = document.querySelector('#ring').getBoundingClientRect(), k = R.width / 200, cx = R.left + R.width / 2, cy = R.top + R.height / 2, g = document.createRange(); g.selectNodeContents(document.querySelector('#ring .val span'));
          return { vis: R.width > 0, far: Math.max(...[...g.getClientRects()].flatMap(q => [[q.left, q.top], [q.right, q.top], [q.left, q.bottom], [q.right, q.bottom]]).map(([x, y]) => Math.hypot(x - cx, y - cy))) / k }; });
        ok(r.vis && r.far < 76, `recupero vero (${dark ? 'scuro' : 'chiaro'}, vista ${v}): scritta dentro l'anello`, r); }
      // #30: stesso colore in alto e in basso, uguale alla striscia dell'app Android (mobile/App.tsx)
      const c = await p.evaluate(() => ['#mobTop', '#tabs'].map(s => getComputedStyle(document.querySelector(s)).backgroundColor)); ok(c[0] === c[1] && c[0] === 'rgb(11, 13, 18)', `barre in alto e in basso uguali (${dark ? 'scuro' : 'chiaro'})`, c);
      // #25: scritte dentro i pulsanti, a ogni larghezza
      await p.click('[data-mt="menu"]'); for (const w of [320, 360, 392, 412]) { await p.setViewportSize({ width: w, height: 850 }); const m = await p.evaluate(() => [...document.querySelectorAll('#mobMenu .mmFoot button')].map(x => { const g = document.createRange(); g.selectNodeContents(x); const q = g.getBoundingClientRect(), z = x.getBoundingClientRect(); return [x.innerText, q.left >= z.left + 4 && q.right <= z.right - 4 && z.left >= 0 && z.right <= innerWidth]; })); ok(m.length === 3 && m.every(x => x[1]), `menu a ${w}px: scritte dentro i pulsanti`, m); }
      await p.setViewportSize({ width: 392, height: 850 }); await p.screenshot({ path: `${OUT}/idee2912-menu-${dark ? 'scuro' : 'chiaro'}.png` }); await p.context().close(); }),
    // #23: app riaperta con il token scaduto e rete lenta
    (async () => { const p = await mk([]); await p.goto(O + '/#oggi'); await p.waitForSelector('#hmBox .hm-t'); await p.waitForFunction(() => localStorage.getItem('dc-shell') && Object.keys(localStorage).some(k => /^dc-snap:.*:oggi$/.test(k)), null, { timeout: 15000 });
      await p.context().addInitScript(() => { const k = Object.keys(localStorage).find(x => /^sb-.*auth-token$/.test(x)), o = JSON.parse(localStorage[k]); o.expires_at = Math.floor(Date.now() / 1000) - 100; localStorage[k] = JSON.stringify(o); });
      let gone = 0; await p.route(/auth\/v1\/token/, async r => { await new Promise(x => setTimeout(x, 2500)); gone = 1; r.fallback().catch(() => {}); });
      await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body && document.body.classList.contains('dcReady') && document.querySelector('#mobTop')); await p.waitForTimeout(700);
      const s = await p.evaluate(() => ({ t: document.querySelector('#v-oggi').innerText, top: getComputedStyle(document.querySelector('#mobTop')).display, av: document.querySelector('.mtAv').textContent, boot: document.body.classList.contains('dcBoot') }));
      ok(!gone && s.boot && s.top === 'flex' && s.av && /La tua situazione/.test(s.t) && !/dimostrativa|78|Aggiungi una tua foto|Prototipo/.test(s.t), 'apertura con accesso da rinnovare: subito la pagina vera, mai quella dimostrativa', { gone, ...s }); await p.screenshot({ path: OUT + '/idee2912-apertura.png' });
      await p.waitForFunction(() => !document.body.classList.contains('dcBoot') && !document.querySelector('.view.on .dcSnap') && document.querySelector('#hmBox .hm-t'), null, { timeout: 12000 }); await p.waitForTimeout(1200);
      ok(await p.evaluate(() => document.querySelectorAll('#hmBox').length === 1 && !!document.querySelector('#hmBox [data-sgtile]') && document.body.classList.contains('mobCli')), 'poi la pagina viva, con tutti i riquadri'); await p.click('#tabs a[data-k="nutrizione"]'); await p.waitForTimeout(400); ok(await p.locator('#v-nutrizione').isVisible(), 'i tasti rispondono'); await p.context().close(); })(),
    // sessione non più valida: niente pagina vecchia, si chiede di entrare
    (async () => { const p = await mk([]); await p.goto(O + '/#oggi'); await p.waitForFunction(() => localStorage.getItem('dc-shell'), null, { timeout: 15000 });
      await p.context().addInitScript(() => { const k = Object.keys(localStorage).find(x => /^sb-.*auth-token$/.test(x)); if (!k) return; const o = JSON.parse(localStorage[k]); o.expires_at = Math.floor(Date.now() / 1000) - 100; localStorage[k] = JSON.stringify(o); });
      await p.route(/auth\/v1\/token/, r => r.fulfill({ status: 400, json: { error: 'invalid_grant', error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' } })); await p.reload(); await p.waitForTimeout(3500);
      ok(await p.evaluate(() => !document.body.classList.contains('dcBoot') && !document.body.classList.contains('mobCli') && !document.querySelector('.dcSnap') && location.hash === '#messaggi' && !!document.querySelector('#v-messaggi input[type=password]')), 'sessione scaduta davvero: modulo di accesso, nessuna copia della pagina'); await p.context().close(); })()
  ]);
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
