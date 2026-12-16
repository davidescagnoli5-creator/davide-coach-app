// Colori in blocco (web/elcolor.js): pressione lunga / tasto destro → "Applica a" gruppo/sezione/app, "Rendi leggibile".
// node tools/screens/elcolor-blocco.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const OUT = `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const touch = (p, sel, ms) => p.evaluate(([sel, ms]) => new Promise(res => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const o = { bubbles: true, cancelable: true, pointerType: 'touch', clientX: x, clientY: y, pointerId: 7, isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => { el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('click', o)); res(); }, ms); }), [sel, ms]);
const bgs = p => p.evaluate(() => [...document.querySelectorAll('.caA button.btn.ghost')].map(b => getComputedStyle(b).backgroundColor));
(async () => { const srv = await serve(8600 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob, tag] of [[390, 844, true, 'tel'], [1440, 900, false, 'pc']]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob }); await p.addInitScript(() => localStorage.setItem('ecLp', '1')); // pressione lunga attivata da Aspetto (come sul profilo di Davide)
    await p.goto(`${origin}/#clienti`); await p.waitForTimeout(2500);
    await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0); await p.waitForSelector('.caA [data-a^="map:"]'); await p.waitForTimeout(1500);
    // personalizzazione già esistente su un solo pulsante: deve restare
    await p.evaluate(() => { const m = document.querySelector('.caA [data-a^="map:"]'); window.__k = null; const evt = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 50 }); m.dispatchEvent(evt); });
    await p.waitForSelector('.ecM'); await p.locator('.ecM .ecS[data-t=bg] [data-c="#e8553f"]').click(); await p.locator('#ecDone').click();
    const before = await bgs(p);
    if (mob) await touch(p, '.caA [data-a^="meal:"]', 700); else await p.locator('.caA [data-a^="meal:"]').click({ button: 'right' });
    await p.waitForTimeout(300);
    ok(await p.locator('.ecM').isVisible(), tag + ' pannello colore aperto');
    const opts = await p.locator('#ecA button').allInnerTexts(); ok(opts.length >= 2 && /Questo gruppo/.test(opts.join()), tag + ' scelte Applica a: ' + opts.join(' / '), opts);
    await p.locator('#ecA button', { hasText: 'Questo gruppo' }).click(); await p.waitForTimeout(150);
    const hi = await p.locator('.ecHi').count(); ok(hi >= 8, tag + ' gruppo evidenziato: ' + hi + ' pulsanti', hi);
    await p.screenshot({ path: `${OUT}/ecb-${tag}-gruppo.png` });
    await p.locator('#ecLeg').click(); await p.waitForTimeout(300);
    const after = await bgs(p);
    const white = after.filter(c => c === 'rgb(255, 255, 255)').length;
    ok(white >= after.length - 1, tag + ' "Rendi leggibile": ' + white + '/' + after.length + ' pulsanti con sfondo bianco', after);
    const mapBg = await p.evaluate(() => getComputedStyle(document.querySelector('.caA [data-a^="map:"]')).backgroundColor);
    ok(mapBg === 'rgb(232, 85, 63)', tag + ' scelta singola di prima (Mappa rossa) mantenuta', mapBg);
    const del = await p.evaluate(() => getComputedStyle(document.querySelector('.caA [data-a^="deluser:"]')).color);
    ok(del === 'rgb(198, 40, 40)', tag + ' Elimina utente resta rosso: ' + del, del);
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.caA [data-a^="chat:"]')).backgroundColor) !== 'rgb(255, 255, 255)', tag + ' il pulsante pieno "Chat" (diverso) non toccato');
    await p.screenshot({ path: `${OUT}/ecb-${tag}-leggibile.png` });
    await p.locator('#ecDone').click(); await p.waitForTimeout(200);
    ok(await p.locator('.ecHi').count() === 0, tag + ' contorni tolti alla chiusura');
    // elementi che compaiono dopo e riapertura della scheda
    await p.evaluate(id => { COACHAPP.open(id); }, CL0); await p.waitForTimeout(1500);
    const again = await bgs(p); ok(again.filter(c => c === 'rgb(255, 255, 255)').length >= again.length - 1, tag + ' scheda ridisegnata: regola ancora applicata', again);
    await p.reload(); await p.waitForTimeout(2500); await p.evaluate(id => COACHAPP.open(id), CL0); await p.waitForTimeout(1500);
    const rl = await bgs(p); ok(rl.filter(c => c === 'rgb(255, 255, 255)').length >= rl.length - 1, tag + ' dopo il riavvio: regola salvata', rl);
    const keys = await p.evaluate(() => Object.keys(TH.els())); ok(keys.some(k => k.startsWith('grp:g|')) && keys.some(k => !k.startsWith('grp:')), tag + ' salvate regola di gruppo + scelta singola', keys);
    // riapertura: parte già dall'ambito "Questo gruppo", Ripristina toglie solo la regola di gruppo
    if (mob) await touch(p, '.caA [data-a^="supp:"]', 700); else await p.locator('.caA [data-a^="supp:"]').click({ button: 'right' });
    await p.waitForTimeout(300);
    ok(/Questo gruppo/.test(await p.locator('#ecA button.on').innerText()), tag + ' riaperto su "Questo gruppo"');
    await p.locator('#ecReset').click(); await p.waitForTimeout(300);
    const rs = await bgs(p); ok(JSON.stringify(rs) === JSON.stringify(before), tag + ' Ripristina: torna come prima (Mappa resta rossa)', [before, rs]);
    await p.context().close();
  }
  // cliente, telefono: la pressione lunga offre il blocco anche nella sua app
  { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.addInitScript(() => localStorage.setItem('ecLp', '1'));
    await p.goto(`${origin}/#oggi`); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => (x.closest('[data-bn-overlay]') || x).remove()));
    const sel = await p.evaluate(() => { const c = [...document.querySelectorAll('#v-oggi button, #v-oggi .chip, #v-oggi .btn')].filter(e => e.offsetParent && e.getBoundingClientRect().top > 60 && e.getBoundingClientRect().bottom < innerHeight - 90 && !e.closest('[data-lp],[data-noelcolor]'));
      for (const e of c) { const s = ELCOLOR.scopesOf(e); if (s.length > 1) { e.setAttribute('data-ectest', '1'); return s.map(o => o.label + (o.n ? ' ' + o.n : '')); } } return null; });
    ok(!!sel, 'cliente: elemento con simili trovato ' + JSON.stringify(sel));
    if (sel) { await touch(p, '[data-ectest]', 700); await p.waitForTimeout(300);
      ok(await p.locator('#ecA').isVisible(), 'cliente: "Applica a" nel pannello');
      await p.locator('#ecA button').last().click(); await p.locator('.ecS[data-t=bg] [data-c="#fff3cd"]').click(); await p.waitForTimeout(300);
      const n = await p.evaluate(() => [...document.querySelectorAll('.ecHi')].filter(e => getComputedStyle(e).backgroundColor === 'rgb(255, 243, 205)').length);
      ok(n > 1, 'cliente: colore applicato a ' + n + ' elementi insieme');
      await p.screenshot({ path: `${OUT}/ecb-cliente-tel.png` }); }
    await p.context().close(); }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
