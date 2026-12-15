const { serve, page } = require('../screens/mock'); const { chromium } = require('playwright'); const F = require('./fixture');
const CL0 = '00000000-0000-4000-8000-000000000100';
const it = (ex) => ({ ex, sets: 3, reps: '8-10', rest: 90, weeks: [{ sets: 3, reps: '8-10', rest: 90 }] });
const WK = [{ id: 501, client_id: CL0, pro_id: F.PRO, name: 'Allenamento A', note: '', items: [it(1001)], weeks: 1, start_date: '2026-12-14', pos: 0, archived: false, cycle: null }];
(async () => { const srv = await serve(8313); const b = await chromium.launch(); const out = [];
  for (const w of [1440, 390]) {
  const p = await page(b, { w, mobile: w < 600, h: w < 600 ? 844 : 900, extra: () => ({ workout_templates: F.T, exercises: F.EX, workouts: WK }) });
  const posts = []; p.on('request', r => { if (/rest\/v1\/workouts/.test(r.url()) && r.method() !== 'GET') posts.push(r.postData()); });
  await p.goto('http://localhost:8313/#allenamento'); await p.waitForTimeout(3500);
  await p.locator('button:has-text("Schede")').first().click(); await p.waitForTimeout(1200);
  await p.selectOption('#trC', CL0); await p.waitForTimeout(1200);
  await p.click('#trWN'); await p.waitForTimeout(1000);
  const add = async (...ids) => { await p.click('#wA'); await p.waitForTimeout(800); for (const id of ids) { await p.locator(`.tr-ov:last-of-type [data-pk="${id}"]`).click({ timeout: 4000 }).catch(e => out.push('nopick ' + id)); await p.waitForTimeout(200); }
    await p.locator('.tr-ov:last-of-type [data-x]').last().click({ timeout: 4000 }).catch(e => out.push('noclose')); await p.waitForTimeout(800); };
  const state = async tag => { const s = await p.locator('.wuBox summary small').innerText().catch(() => '-'); const n = await p.locator('.wuBox .wuR').count(); const a = await p.locator('.wuBox .wuAu').innerText().catch(() => ''); out.push(`${w} ${tag}: ${s} | righe ${n} | ${a.replace(/\s+/g, ' ').slice(0, 90)}`); };
  await state('vuota');
  await add(1001, 1002); await state('dopo 2 esercizi upper');
  await p.locator('.wuBox summary').click(); await p.waitForTimeout(400); await p.screenshot({ path: `${__dirname}/out-${w}-nuova-auto.png` });
  await add(1005, 1006); await state('dopo 2 lower (total)');
  // ritocco a mano: da qui non cambia più
  const f = p.locator('.wuBox .wuR [data-wf=d]').first(); await f.fill('3 × 10'); await f.dispatchEvent('change'); await p.waitForTimeout(400);
  await add(1007, 1007, 1004); await state('dopo ritocco + altri esercizi');
  await p.fill('#wN', 'Allenamento Z'); await p.click('#wS').catch(() => {}); await p.waitForTimeout(1500);
  const last = posts.map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean).pop();
  const wm = last && (Array.isArray(last) ? last[0] : last).cycle && (Array.isArray(last) ? last[0] : last).cycle.warm;
  out.push(`${w} salvato: ${wm ? wm.items.length + ' voci, prima d=' + wm.items[0].d + ', src=' + wm.src + ', auto=' + JSON.stringify(wm.auto || null) : 'NESSUN cycle.warm ' + JSON.stringify(last).slice(0, 200)}`);
  out.push(w + ' errori: ' + JSON.stringify((p._errs || []).filter(e => !/postgres_changes/.test(e))));
  await p.close(); }
  console.log(out.join('\n')); await b.close(); srv.close(); })();
