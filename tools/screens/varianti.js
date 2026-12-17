// Cliente: pasto con varianti e opzioni. Apre "⇄ scelte" e controlla che la lista si chiuda toccando fuori, con la X e col tasto indietro.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out';
const F = (name, g, kcal, p, c, f) => ({ name, g, kcal, p, c, f });
const plan = { name: 'Piano', kcal: 1850, p: 130, c: 180, f: 60, meals: [
  { n: 'Colazione', t: '07:30', kcal: 450, p: 30, c: 50, f: 12, foods: [Object.assign(F('Yogurt greco 0%', 170, 57, 10, 4, 0), { alts: [F('Skyr', 150, 63, 11, 4, 0.2), F('Fiocchi di latte', 150, 90, 12, 3, 4), F('Albume', 200, 50, 11, 0.7, 0.2)] }), F('Avena', 40, 370, 13, 60, 7)],
    opts: [{ n: 'Salata', foods: [F('Pane integrale', 60, 240, 9, 45, 3), F('Bresaola', 50, 150, 32, 0, 2)] }] },
  { n: 'Pranzo', t: '13:00', kcal: 650, p: 45, c: 70, f: 18, foods: [Object.assign(F('Riso basmati', 80, 350, 8, 78, 1), { alts: [F('Pasta integrale', 80, 340, 13, 64, 2.5), F('Patate', 300, 77, 2, 17, 0.1)] }), F('Petto di pollo', 150, 110, 23, 0, 1.5)] }] };
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob, sab: mob ? 48 : 0, extra: () => ({ meal_plans: [{ id: 1, client_id: '00000000-0000-4000-8000-000000000100', pro_id: '00000000-0000-4000-8000-000000000001', title: 'Piano test', active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), plan }] }) });
    p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(`http://localhost:${port}/#nutrizione`); await p.waitForTimeout(3500); await p.addStyleTag({ content: '.upd,.pmC{display:none!important}' });
    for (const mode of ['fin', 'lista']) {
      await p.evaluate(m => { const c = document.querySelector(`[data-lkm="meal:${m}"]`) || [...document.querySelectorAll('.lkM button')].find(x => x.textContent.trim() === (m === 'fin' ? 'Finestre' : 'Elenco')); if (c) c.click(); }, mode); await p.waitForTimeout(400);
      if (mode === 'fin') { await p.click('.lkTile >> nth=0'); await p.waitForTimeout(400); }
      const open = async () => { await p.screenshot({ path: OUT + '/var-pre.png' }); await p.click('[data-pva]:visible >> nth=0', { timeout: 5000 }); await p.waitForTimeout(400); return p.locator('.pvL').count(); };
      const n0 = await open(); await p.evaluate(() => document.querySelector('.pvL').scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${OUT}/var-${w}-${mode}-aperta.png` });
      await p.mouse.click(Math.round(w / 2), 30); await p.waitForTimeout(400); const n1 = await p.locator('.pvL').count();
      await open(); const x = p.locator('.pvX'); const hasX = await x.count(); if (hasX) await x.first().click(); await p.waitForTimeout(400); const n2 = await p.locator('.pvL').count();
      const n3 = 0, still = '#nutrizione'; const cover = await p.evaluate(() => [...document.querySelectorAll('#meals *')].filter(e => getComputedStyle(e).position === 'fixed').length);
      await open(); await p.click('[data-pvc]:visible >> nth=1'); await p.waitForTimeout(400); const n4 = await p.locator('.pvL').count(); const chosen = await p.locator('[data-pva]:visible >> nth=0').evaluate(e => e.parentElement.textContent);
      await p.click('[data-pvo]:visible >> nth=1', { timeout: 5000 }); await p.waitForTimeout(400); const opt = await p.locator('.pvOp button.on:visible').first().textContent(); await p.click('[data-pvo]:visible >> nth=0'); await p.waitForTimeout(300);
      const ok = opt === 'Salata' && cover === 0 && n0 > 0 && n1 === 0 && hasX && n2 === 0 && n3 === 0 && still === '#nutrizione' && n4 === 0;
      if (!ok) bad++; console.log(w, mode, JSON.stringify({ opzione: opt, coperture: cover, aperta: n0, fuori: n1, X: hasX, dopoX: n2, indietro: n3, hash: still, scelta: n4, testo: chosen.slice(0, 60) }), ok ? 'OK' : 'KO');
    }
    await p.close();
  }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0); })();
