// Esci sempre raggiungibile (protezione): node tools/screens/esci.js
// Cliente telefono/tablet: pulsante account in alto → finestra con «Esci e cambia account».
// Desktop: clic sul nome in fondo alla barra → stessa finestra. Pro telefono: menu ☰ con «Esci».
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8400 + Math.floor(Math.random() * 90)); const b = await chromium.launch();
  const close = async p => { for (let n = 0; n < 3; n++) { const c = p.locator('.pmC [data-go=""], .pmC button'); if (await c.count()) { await c.first().click().catch(() => {}); await p.waitForTimeout(300); } } };
  const sheetEsci = p => p.locator('.accS').getByText(/Esci/).first();
  for (const [role, w, h, mob, tag] of [['client', 390, 844, true, 'cliente-tel'], ['client', 820, 1180, true, 'cliente-tablet'], ['client', 1440, 900, false, 'cliente-pc'], ['pro', 1440, 900, false, 'pro-pc'], ['pro', 390, 844, true, 'pro-tel']]) {
    const p = await page(b, { role, w, h, mobile: mob });
    await p.goto(`http://localhost:${srv.address().port}/#oggi`); await p.waitForTimeout(3500); await close(p); if (mob) await p.waitForSelector('#mobTop [data-mt="account"]', { state: 'visible', timeout: 15000 }).catch(() => {});
    if (role === 'pro' && mob) {
      const ham = p.locator('#mobTop [data-mt="menu"], #mobTop .mtHam, #mobTop button[aria-label*="enu"]').first();
      ok(await ham.isVisible().catch(() => false), tag + ' tre lineette visibili');
      await ham.click().catch(() => {}); await p.waitForTimeout(700);
      ok(await p.locator('#mobMenu .mmOut').first().isVisible().catch(() => false), tag + ' «Esci» nel menu');
    } else if (mob) {
      const am = p.locator('#mobTop [data-mt="account"]:visible, .accM:visible').first(); // r223: su tablet l'account visibile è in barra superiore, .accM è nascosto
      ok(await am.isVisible().catch(() => false), tag + ' pulsante account in alto visibile');
      await am.click().catch(() => {}); await p.waitForTimeout(700);
      ok(await sheetEsci(p).isVisible().catch(() => false), tag + ' «Esci» nella finestra account');
    } else {
      const acc = p.locator('nav.side .acc').first();
      ok(await acc.isVisible().catch(() => false), tag + ' nome account in fondo alla barra');
      await acc.click().catch(() => {}); await p.waitForTimeout(700);
      ok(await sheetEsci(p).isVisible().catch(() => false), tag + ' «Esci» nella finestra account');
    }
    await p.screenshot({ path: `${__dirname}/out/esci-${tag}.png` }); await p.close();
  }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
