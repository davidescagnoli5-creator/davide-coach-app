// Note esercizio aperte dal dettaglio di un allenamento (Davide 20/12): tasto «‹ Indietro» visibile su ogni dispositivo,
// Esc su PC, Chiudi e tocco fuori riportano all'allenamento che si stava guardando (stessa posizione), non chiudono tutto.
// node tools/screens/note-indietro.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const data = Array.from({ length: 8 }, (_, i) => ({ ex: 1, name: 'Panca piana ' + (i + 1), sets: [{ load: 60, reps: 8, done: true }, { load: 60, reps: 8, done: true }, { load: 60, reps: 7, done: true }] }));
const extra = () => ({
  workout_logs: [{ id: 501, client_id: CL0, pro_id: PRO, name: 'Upper 1', done_at: new Date().toISOString(), seen_at: new Date().toISOString(), feeling: 4, data }],
  exercise_notes: [{ id: 901, client_id: CL0, pro_id: PRO, exercise_id: 1, sender: CL0, body: 'Sento la spalla, va bene?', created_at: new Date().toISOString(), read_at: null }],
});
async function run(b, origin, w) {
  const mob = w < 500, T = 'pro ' + w + ': ';
  const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra });
  await p.route(/supabase\.co\/rest\/v1\/(exercise_notes|workout_logs)/, r => { const m = r.request().method(); if (m === 'PATCH') return r.fulfill({ status: 204, body: '' }); if (m === 'POST') return r.fulfill({ status: 201, json: [] }); return r.fallback(); });
  await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.querySelector('#tr [data-tab="done"]'); b && b.click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('#tr [data-df="all"]'); b && b.click(); }); await p.waitForTimeout(300);
  await p.click('#tr [data-log="501"]'); await p.waitForTimeout(500);
  const det = p.locator('.tr-ov').first(); ok(await det.count() === 1, T + 'dettaglio allenamento aperto');
  const scroller = () => p.evaluate(() => { const o = document.querySelector('.tr-ov'); const cands = [o, o.querySelector('.tr-bx')]; const s = cands.find(x => x.scrollHeight > x.clientHeight + 5) || o; return s === o ? 'o' : 'bx'; });
  const sk = await scroller();
  const setY = y => p.evaluate(([k, y]) => { const o = document.querySelector('.tr-ov'); const s = k === 'o' ? o : o.querySelector('.tr-bx'); s.scrollTop = y; return s.scrollTop; }, [sk, y]);
  const getY = () => p.evaluate(k => { const o = document.querySelector('.tr-ov'); const s = k === 'o' ? o : o.querySelector('.tr-bx'); return s.scrollTop; }, sk);
  const ways = mob ? ['indietro', 'chiudi', 'fuori'] : ['indietro', 'chiudi', 'esc', 'fuori'];
  for (const way of ways) {
    await setY(300); await p.evaluate(() => document.querySelectorAll('.tr-ov [data-th]')[5].scrollIntoView({ block: 'center' })); await p.waitForTimeout(150);
    const y0 = await getY(); ok(y0 > 50, T + way + ': dettaglio scorso in basso (' + y0 + ')');
    await p.evaluate(() => document.querySelectorAll('.tr-ov [data-th]')[5].click()); await p.waitForSelector('.tr-ov #trTx');
    const n = await p.locator('.tr-ov').count();
    ok(n === 2 && await p.evaluate(() => getComputedStyle(document.querySelectorAll('.tr-ov')[0]).visibility) === 'hidden', T + way + ': note aperte, allenamento nascosto ma non chiuso');
    const bk = p.locator('.tr-ov [data-back]'); ok(await bk.isVisible() && await bk.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0; }), T + way + ': «‹ Indietro» visibile in cima');
    if (way === 'indietro') { await p.screenshot({ path: `${__dirname}/out/nb-note-${w}.png` }); await bk.click(); }
    if (way === 'chiudi') await p.locator('.tr-ov #trSe ~ *, .tr-ov [data-x]').last().click();
    if (way === 'esc') await p.keyboard.press('Escape');
    if (way === 'fuori') await p.mouse.click(4, mob ? 830 : 890);
    await p.waitForTimeout(500);
    ok(await p.locator('.tr-ov').count() === 1 && await p.locator('.tr-ov #trTx').count() === 0, T + way + ': si torna al dettaglio allenamento');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.tr-ov')).visibility) === 'visible', T + way + ': allenamento di nuovo visibile');
    const y1 = await getY(); ok(Math.abs(y1 - y0) < 4, T + way + ': stessa posizione di scorrimento (' + y0 + ' → ' + y1 + ')');
  }
  await p.screenshot({ path: `${__dirname}/out/nb-ritorno-${w}.png` });
  // dal dettaglio, Chiudi chiude l'allenamento (com'era)
  await p.locator('.tr-ov .tr-ft [data-x]').click(); await p.waitForTimeout(300);
  ok(await p.locator('.tr-ov').count() === 0, T + 'Chiudi del dettaglio chiude l\'allenamento');
  const errs = (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)); ok(!errs.length, T + 'nessun errore JS ' + errs.join(' | '));
  await p.context().close();
}
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  try { await run(b, origin, 1440); await run(b, origin, 390); } catch (e) { ok(false, 'eccezione ' + e.message); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
