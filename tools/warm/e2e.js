const { serve, page } = require('../screens/mock'); const { chromium } = require('playwright'); const F = require('./fixture');
const CL0 = '00000000-0000-4000-8000-000000000100';
const it = (ex, sets = 3, reps = '8-10') => ({ ex, sets, reps, rest: 90, load: '', rpe: '', note: '', prog: '', weeks: [{ sets, reps, rest: 90 }] });
const WK = [
  { id: 501, client_id: CL0, pro_id: F.PRO, name: 'Allenamento A', note: '', items: [it(1001), it(1002), it(1003), it(1004)], weeks: 1, start_date: '2026-12-14', pos: 0, archived: false, cycle: null, created_at: '2026-12-10T10:00:00Z' },
  { id: 502, client_id: CL0, pro_id: F.PRO, name: 'Allenamento B', note: '', items: [it(1005), it(1006), it(1007)], weeks: 1, start_date: '2026-12-14', pos: 1, archived: false, cycle: null, created_at: '2026-12-10T10:00:00Z' }];
const extra = () => ({ workout_templates: F.T, exercises: F.EX, workouts: WK });
(async () => { const srv = await serve(8311); const b = await chromium.launch(); const out = [];
  for (const w of [1440, 390]) {
    const p = await page(b, { w, mobile: w < 600, h: w < 600 ? 844 : 900, extra });
    await p.goto('http://localhost:8311/#allenamento'); await p.waitForTimeout(3500);
    if (w === 1440) {
      const r = await p.evaluate(async () => { await WARM.loadMine(); const ex = id => (window.__EX || {})[id]; const L = WARM.mine();
        return { n: L.length, first: L[0] && L[0].items.slice(0, 2) }; });
      out.push('mine ' + JSON.stringify(r));
      const cases = await p.evaluate(EX => { const by = {}; EX.forEach(e => by[e.id] = e); const exById = id => by[id];
        const W = (name, ids, note = '') => ({ name, note, items: ids.map(ex => ({ ex })) });
        const T = [['Allenamento A', [1001, 1002, 1003, 1004], '', 'Upper · palestra'], ['Allenamento B', [1005, 1006, 1007], '', 'Lower'], ['Allenamento C', [1001, 1005, 1002, 1006], '', 'Total Body · palestra'],
          ['Giorno 1', [1008, 1009, 1010, 1011], '', 'casa con elastici'], ['Giorno 1', [1010, 1011], '', 'corpo libero'], ['Upper a casa', [1009, 1010], '', 'Upper · casa'], ['Total body', [1001, 1003], '', 'Total Body · palestra']];
        return T.map(([n, ids, sib, exp]) => { const c = WARM.classify(W(n, ids), exById, sib); const t = WARM.best(WARM.mine(), c); return `${n} [${ids}] → ${c.area}/${c.place} → ${t && t.name} ${t && t.name.includes(exp) ? 'OK' : 'ATTESO ' + exp}`; }); }, F.EX);
      out.push(...cases);
    }
    // scheda esistente senza riscaldamento: suggerimento + Inserisci
    await p.locator('button:has-text("Schede")').first().click(); await p.waitForTimeout(1500);
    await p.selectOption('#trC', CL0).catch(e => out.push('noselect ' + e.message)); await p.waitForTimeout(1500);
    await p.locator('[data-ow="501"]').first().click().catch(e => out.push('noopen ' + e.message)); await p.waitForTimeout(1500);
    const box = p.locator('.wuBox'); if (!(await box.count())) out.push(w + ' wuBox assente');
    await box.locator('summary').click({ timeout: 5000 }).catch(e => out.push('nosummary')); await p.waitForTimeout(500);
    out.push(w + ' esistente: ' + (await box.locator('.wuAu').innerText().catch(() => 'nessun suggerimento')).replace(/\s+/g, ' '));
    out.push(w + ' righe prima: ' + await box.locator('.wuR').count());
    await p.screenshot({ path: `${__dirname}/out-${w}-suggerito.png` });
    await box.locator('[data-wua=sug]').click({ timeout: 5000 }).catch(e => out.push('nosug')); await p.waitForTimeout(600);
    out.push(w + ' righe dopo Inserisci: ' + await p.locator('.wuBox .wuR').count() + ' · prima voce: ' + await p.locator('.wuBox .wuR [data-wf=t]').first().inputValue({ timeout: 3000 }).catch(() => '-'));
    await p.screenshot({ path: `${__dirname}/out-${w}-inserito.png` });
    out.push(w + ' errori pagina: ' + JSON.stringify(p._errs || []));
    await p.close();
  }
  console.log(out.join('\n')); await b.close(); srv.close(); })();
