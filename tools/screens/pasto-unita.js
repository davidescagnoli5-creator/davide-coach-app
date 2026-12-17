const R='/home/user/davide-coach-app/tools/screens/'; const { serve, page } = require(R+'mock'); const { chromium } = require('playwright');
(async () => { const srv = await serve(9700 + Math.floor(Math.random()*200)); const port = srv.address().port; const b = await chromium.launch();
  for (const [w,h,mob] of [[393,800,true],[1440,900,false]]) {
  const p = await page(b, { role:'client', w, h, mobile:mob });
  await p.goto(`http://localhost:${port}/#nutrizione`); await p.waitForTimeout(5000); await p.addStyleTag({ content: '.upd,[class^=pm]{display:none!important}' });
  await p.evaluate(()=>{ const m=NUTRI.meals(); const S=m.map(x=>PLANS.foodsOf(x)); console.log(S.length); });
  // primo alimento di ogni pasto = uova (2 Uova Medie, 110 g)
  await p.evaluate(()=>{ const P=window.S&&S.myPlan; const src=(P.data&&P.data.meals)||P.meals; (P.meals||[]).concat(P.data&&P.data.meals||[]).forEach(m=>{ const f=(m.foods||[])[0]; if(f){ f.name=f.n='Uovo di gallina intero'; f.g=110; f.u='g'; f.hm='2 Uova Medie'; f.kcal=128; f.p=12.4; f.c=0; f.f=8.7; } }); window.__planView&&__planView(); });
  await p.waitForTimeout(400);
  await p.locator('#v-nutrizione').getByText('Colazione', { exact: true }).first().click().catch(()=>{}); await p.waitForTimeout(500);
  const g = p.locator('.pvG').first(); console.log(w, 'etichetta', (await g.textContent()).trim());
  await g.click(); await p.waitForTimeout(300); const inp = p.locator('[data-pvgi]').first(); console.log('input', await inp.getAttribute('data-pvgm'), await inp.inputValue());
  await inp.fill('3'); await p.locator('[data-pvgs]').first().click(); await p.waitForTimeout(300);
  console.log('dopo 3 uova:', (await p.locator('.pvG').first().textContent()).trim());
  console.log('scelta', JSON.stringify(await p.evaluate(()=>{ const m=NUTRI.meals(); for(let i=0;i<m.length;i++){ const f=PLANS.cliChoice(m[i],i).foods.find(x=>x.eaten); if(f) return f; } })));
  await p.locator('.pvG').first().scrollIntoViewIfNeeded(); await p.screenshot({ path:`/tmp/uova-${w}.png` });
  await p.locator('.pvG').first().click(); await p.waitForTimeout(200); await p.locator('[data-pvg0]').first().click(); await p.waitForTimeout(300);
  console.log('non mangiato:', (await p.locator('.pvG').first().textContent()).trim(), '| hint:', await p.locator('.pvGH').first().textContent().catch(()=>'nessuno'));
  console.log('scelta', JSON.stringify(await p.evaluate(()=>{ const m=NUTRI.meals(); for(let i=0;i<m.length;i++){ const f=PLANS.cliChoice(m[i],i).foods.find(x=>x.eaten); if(f) return f; } })));
  await p.screenshot({ path:`/tmp/uova0-${w}.png` });
  await p.locator('.pvG').first().click(); await p.waitForTimeout(200); await p.locator('[data-pvgr]').first().click(); await p.waitForTimeout(300);
  console.log('rimesso:', (await p.locator('.pvG').first().textContent()).trim());
  // alimento a grammi normale (seconda riga)
  await p.evaluate(()=>{ const P=S.myPlan; (P.meals||[]).concat(P.data&&P.data.meals||[]).forEach(m=>{ const f=(m.foods||[])[0]; if(f) delete f.hm; }); __planView(); }); await p.waitForTimeout(300); const g2 = p.locator('.pvG').first(); console.log('senza hm:', (await g2.textContent()).trim()); await g2.click(); await p.waitForTimeout(200); console.log('grammi input mode', await p.locator('[data-pvgi]').first().getAttribute('data-pvgm'), 'bottone non mangiato', await p.locator('[data-pvg0]').count());
  console.log('errs', (p._errs||[]).filter(e=>!/postgres_changes/.test(e)).slice(0,3)); await p.context().close(); }
  await b.close(); srv.close(); })();
