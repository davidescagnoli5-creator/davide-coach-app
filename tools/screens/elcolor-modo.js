// Modalità "Personalizza colori" (Davide 16/12): pressione lunga spenta di norma, colori solo dalla modalità accesa in Aspetto.
// node tools/screens/elcolor-modo.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const OUT = `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const touch = (p, sel, ms) => p.evaluate(([sel, ms]) => new Promise(res => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const o = { bubbles: true, cancelable: true, pointerType: 'touch', clientX: x, clientY: y, pointerId: 7, isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => { el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('click', o)); res(); }, ms); }), [sel, ms]);
const pick = p => p.evaluate(() => { document.querySelectorAll('[data-ectest]').forEach(x => x.removeAttribute('data-ectest'));
  const c = [...document.querySelectorAll('section.view:not([hidden]) h2, section.view:not([hidden]) .btn, section.view:not([hidden]) button')].filter(e => e.offsetParent && e.getBoundingClientRect().top > 70 && e.getBoundingClientRect().bottom < innerHeight - 90 && ELCOLOR_SKIP(e, true) === false);
  const e = c.find(x => x.tagName === 'H2') || c[0]; if (e) e.setAttribute('data-ectest', '1'); return e ? (e.textContent || '').trim().slice(0, 30) : null; });
(async () => { const srv = await serve(8500 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [role, w, h, mob, hash] of [['client', 390, 844, true, 'oggi'], ['pro', 390, 844, true, 'clienti'], ['pro', 1440, 900, false, 'clienti']]) {
    const tag = role + '-' + w, p = await page(b, { role, w, h, mobile: mob });
    await p.goto(`${origin}/#${hash}`); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => (x.closest('[data-bn-overlay]') || x).remove()));
    ok(await p.evaluate(() => ELCOLOR.lpOn()) === false, tag + ': pressione lunga per i colori spenta di norma');
    const el = await pick(p); ok(!!el, tag + ': elemento di prova "' + el + '"');
    if (mob) await touch(p, '[data-ectest]', 800); else await p.locator('[data-ectest]').click({ button: 'right' });
    await p.waitForTimeout(300); ok(await p.locator('.ecM').count() === 0, tag + ': ' + (mob ? 'tenendo premuto' : 'tasto destro') + ' non apre più il pannello colori');
    // Aspetto → Personalizza colori
    await p.evaluate(() => openTheme('tema')); await p.waitForSelector('#thEcMode');
    ok(await p.locator('#thLpColor').isChecked() === false, tag + ': in Aspetto la casella pressione lunga è spenta');
    await p.screenshot({ path: `${OUT}/ecm-${tag}-aspetto.png` });
    await p.locator('#thEcMode').click(); await p.waitForTimeout(300);
    ok(await p.locator('.ecBar').isVisible() && await p.locator('.thO').count() === 0, tag + ': Aspetto chiuso, barra «Stai personalizzando i colori» visibile');
    await pick(p); const h0 = await p.evaluate(() => location.hash);
    const clicked = await p.evaluate(() => { window.__cl = 0; const e = document.querySelector('[data-ectest]'); e.addEventListener('click', () => window.__cl++); return true; });
    if (mob) await touch(p, '[data-ectest]', 80); else await p.locator('[data-ectest]').click();
    await p.waitForTimeout(300);
    ok(await p.locator('.ecM').isVisible(), tag + ': un tocco apre il pannello colori');
    ok(await p.evaluate(() => window.__cl) === 0 && await p.evaluate(() => location.hash) === h0, tag + ': il tocco non attiva l\'elemento');
    await p.screenshot({ path: `${OUT}/ecm-${tag}-modo.png` });
    await p.locator('.ecM .ecS[data-t=fg] [data-c="#e8553f"]').click(); await p.waitForTimeout(200);
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('[data-ectest]')).color) === 'rgb(232, 85, 63)', tag + ': colore applicato');
    await p.locator('#ecDone').click(); await p.waitForTimeout(150);
    ok(await p.locator('.ecBar').isVisible(), tag + ': chiuso il pannello la modalità resta accesa');
    await p.locator('#ecEnd').click(); await p.waitForTimeout(200);
    ok(await p.locator('.ecBar').count() === 0 && !(await p.evaluate(() => document.documentElement.classList.contains('ecMode'))), tag + ': «Fine» spegne la modalità');
    if (mob) await touch(p, '[data-ectest]', 80); else await p.locator('[data-ectest]').click();
    await p.waitForTimeout(300);
    ok(await p.locator('.ecM').count() === 0 && await p.evaluate(() => window.__cl) === 1, tag + ': dopo Fine il tocco torna normale');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('[data-ectest]')).color) === 'rgb(232, 85, 63)', tag + ': il colore scelto resta');
    // casella in Aspetto: riattiva la pressione lunga
    await p.evaluate(() => openTheme('tema')); await p.waitForSelector('#thLpColor');
    await p.locator('#thLpColor').check(); await p.waitForTimeout(400);
    ok(/Salvato/.test(await p.locator('#thLpMsg').innerText()), tag + ': scelta salvata');
    await p.locator('#thX').click(); await p.waitForTimeout(200);
    await pick(p);
    if (mob) await touch(p, '[data-ectest]', 800); else await p.locator('[data-ectest]').click({ button: 'right' });
    await p.waitForTimeout(300); ok(await p.locator('.ecM').isVisible(), tag + ': con la casella accesa la pressione lunga riapre i colori');
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
