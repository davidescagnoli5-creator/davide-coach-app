// Video del riscaldamento per il cliente (Mirko 22/12): node tools/screens/riscaldamento-video.js
// Ogni movimento del riscaldamento ha il suo video anche se non è tra gli esercizi della seduta, compresi quelli di un singolo microciclo e le sostituzioni per microciclo.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL = '00000000-0000-4000-8000-000000000100';
const EXS = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, name: 'Movimento ' + (i + 1), pro_id: PRO, video_url: `https://drive.google.com/file/d/DRV${i + 1}aaaaaaaaaaaaaaaaaaaa/preview`, notes: 'Tecnica.' }));
const it = (ex, o) => ({ ex, sets: 3, reps: '8-10', rest: 60, load: '', rpe: '', step: 2.5, note: '', prog: null, ...o });
const wi = ex => ({ t: 'Movimento ' + ex, d: '2 × 10', n: '', ex });
const W = (id, name, items, warm) => ({ id, client_id: CL, pro_id: PRO, name, note: '', pos: id, weeks: 2, start_date: new Date().toISOString().slice(0, 10), archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), cycle: { st: 'ok', warm }, items });
const extra = () => ({ exercises: EXS, workouts: [
  W(50, 'C · Tirata', [it(1, { exw: { 1: 13 } }), it(2)], { scope: 'day', note: '', items: [1, 3, 4, 5, 6, 7, 8, 9, 10].map(wi), micro: {} }),
  W(51, 'D · Upper', [it(2)], { scope: 'day', note: '', items: [wi(3)], micro: { 0: { on: true, note: '', items: [wi(11), wi(12)] } } })] });
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  await Promise.all([[390, 844, 'tel', true, 50, 9], [390, 844, 'tel', true, 51, 2], [1280, 900, 'pc', false, 50, 9], [1280, 900, 'pc', false, 51, 2]].map(async ([w, h, tag, mobile, id, n]) => {
      const p = await page(b, { role: 'client', w, h, mobile, extra }); const errs = [], asked = new Set(); p.on('pageerror', e => errs.push(String(e.message || e)));
      p.on('request', r => { const u = decodeURIComponent(r.url()); const m = /\/exercises\?.*id=in\.\(([^)]*)\)/.exec(u); if (m) m[1].split(',').forEach(x => asked.add(+x)); });
      await p.context().route(/\/v\/DRV|drive\.google\.com/, r => r.fulfill({ status: 404, body: '' }));
      await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
      for (let k = 0; k < 6 && await p.locator('.pmC [data-go=""]').count(); k++) { await p.locator('.pmC [data-go=""]').first().click(); await p.waitForTimeout(300); }
      await p.locator(`[data-w="${id}"], [data-ow="${id}"]`).first().click({ timeout: 8000 });
      await p.waitForTimeout(800);
      if (!await p.evaluate(() => (document.querySelector('.wuCl') || {}).open)) await p.locator('.wuCl > summary').click();
      const v = p.locator('.wuCl li .wuV'), li = await p.locator('.wuCl li').count();
      ok(li === n && await v.count() === n, `${tag} seduta ${id}: video su ${await v.count()} movimenti di ${li} (attesi ${n})`);
      if (await v.count()) { await v.last().click(); await p.waitForTimeout(500);
        const t = await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].filter(x => /^Movimento \d+$/.test(x.textContent.trim()) && x.offsetParent).pop(); return h ? h.textContent + '|' + /non ha ancora un video/.test(h.parentElement.textContent) : ''; });
        ok(t === `Movimento ${id === 50 ? 10 : 12}|false`, tag + ' toccando l\'ultimo si apre il suo video (' + t + ')'); }
      if (id === 50) { ok(asked.has(13), tag + ' caricato anche l\'esercizio sostituito in un altro microciclo'); await p.screenshot({ path: `${__dirname}/out/risc-video-${tag}.png` }); }
      ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS ' + errs.slice(0, 2).join(' | ')); await p.close();
  }));
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
