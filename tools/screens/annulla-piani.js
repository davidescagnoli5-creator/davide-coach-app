// Annulla/Ripeti nel builder dei piani del professionista (richiesta Davide 18/12), Supabase finto:
// node tools/screens/annulla-piani.js
// Programma di allenamento (scheda), piano alimentare e protocollo integrazione, su telefono e computer:
// pulsanti «↩ Annulla» e «Ripeti ↪» visibili, modifiche strutturali (esercizio tolto/spostato, pasto e giornata
// aggiunti/tolti, integratore tolto) annullate e ripetute col pulsante e, su computer, con Ctrl+Z, Ctrl+Y e Ctrl+Shift+Z.
// Anche la barra generale Annulla/Ripeti del professionista resta visibile senza azioni da annullare.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const extra = () => ({
  exercises: [{ id: 1, name: 'Panca piana con bilanciere', cat: 'Petto' }, { id: 2, name: 'Squat', cat: 'Gambe' }, { id: 3, name: 'Rematore manubri', cat: 'Schiena' }, { id: 4, name: 'Piegamenti a terra', cat: 'Petto' }],
  workouts: [{ id: 50, client_id: CL0, pro_id: PRO, name: 'A · Upper', note: '', pos: 0, weeks: 4, start_date: mon, archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), cycle: null, items: [it(1, 3, '6-12'), it(3, 2, '8-12'), it(4, 2, '5-10')] }],
});
(async () => { const srv = await serve(8600 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'pc']]) {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`${origin}/#clienti`); await p.waitForTimeout(2500);
    ok(await p.locator('.ghBar').isVisible(), tag + ' barra generale Annulla/Ripeti visibile anche senza nulla da annullare');
    ok(await p.locator('.ghBar [data-gh=undo]').isDisabled(), tag + ' barra generale: Annulla spento finché non c\'è niente da annullare');
    const key = async combo => { await p.keyboard.press(combo); await p.waitForTimeout(250); };
    // pulsante visibile e cliccabile: dito sul telefono, mouse sul computer
    const press = async (root, which) => { const bt = p.locator(`${root} [data-ph=${which}]`).last(); await bt.scrollIntoViewIfNeeded(); if (mob) await bt.tap(); else await bt.click(); await p.waitForTimeout(300); };
    const visBtns = async (root, what) => { const u = p.locator(`${root} [data-ph=undo]`).last(), r = p.locator(`${root} [data-ph=redo]`).last();
      await u.scrollIntoViewIfNeeded().catch(() => {}); ok(await u.isVisible() && await r.isVisible(), `${tag} ${what}: pulsanti ↩ Annulla e Ripeti ↪ visibili`); };
    // ciclo completo: azione strutturale, Annulla, Ripeti col pulsante e con la tastiera (computer)
    const cycle = async (root, what, count, act) => {
      const n0 = await count(); await act(); await p.waitForTimeout(350); const n1 = await count();
      ok(n1 !== n0, `${tag} ${what}: modifica fatta (${n0} → ${n1})`);
      await press(root, 'undo'); ok(await count() === n0, `${tag} ${what}: «↩ Annulla» la toglie`);
      await press(root, 'redo'); ok(await count() === n1, `${tag} ${what}: «Ripeti ↪» la rimette`);
      if (!mob) {
        await p.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
        await key('Control+z'); ok(await count() === n0, `${tag} ${what}: Ctrl+Z annulla`);
        await key('Control+y'); ok(await count() === n1, `${tag} ${what}: Ctrl+Y ripete`);
        await key('Control+z'); await key('Control+Shift+z'); ok(await count() === n1, `${tag} ${what}: Ctrl+Shift+Z ripete`);
      }
    };

    // 1) programma di allenamento: editor della scheda
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(500);
    await p.locator('[data-pvopen="50"]').click(); await p.waitForTimeout(700);
    const TR = '.tr-ov:not(.pgvOv)';
    ok(await p.locator(TR + ' #wS').count() === 1, tag + ' editor della scheda aperto');
    await visBtns(TR, 'scheda');
    if (process.env.DBG) console.log(await p.evaluate(s => [...new Set([...document.querySelector(s).querySelectorAll("*")].flatMap(e => [...e.attributes].map(a => a.name)).filter(n => n.startsWith("data-")))].join(" "), TR));
    const exCount = () => p.locator(`${TR} [data-etog]`).count();
    const openEx = async k => { if (await p.locator(`${TR} [data-rm="${k}"]`).count()) return; await p.locator(`${TR} [data-etog="${k}"]`).dispatchEvent("click"); await p.waitForTimeout(300); };
    await cycle(TR, 'scheda, esercizio tolto', exCount, async () => { await openEx(1); await p.locator(`${TR} [data-rm="1"]`).click(); });
    const firstEx = () => p.locator(`${TR} [data-exsw]`).first().innerText().then(t => t.replace(/^\d+\.\s*/, '').trim());
    const e0 = await firstEx(); await openEx(0); await p.locator(`${TR} [data-dn="0"]`).click(); await p.waitForTimeout(350);
    const e1 = await firstEx(); ok(e1 !== e0, `${tag} scheda, esercizio spostato (${e0} → ${e1})`);
    await press(TR, 'undo'); ok(await firstEx() === e0, `${tag} scheda, spostamento annullato`);
    await press(TR, 'redo'); ok(await firstEx() === e1, `${tag} scheda, spostamento ripetuto`);
    await p.evaluate(() => document.querySelectorAll('.tr-ov,.plO').forEach(e => e.remove()));

    // 2) piano alimentare
    await p.goto(`${origin}/#piani`); await p.waitForTimeout(2500);
    await p.evaluate(() => PLANS.mealEditor(null, '', { name: 'Prova', days: [{ n: 'Giornata 1', meals: [{ n: 'Colazione', kcal: 400, p: 20, c: 50, f: 10, foods: [] }, { n: 'Pranzo', kcal: 700, p: 40, c: 80, f: 20, foods: [] }] }] }, { folder: '' }));
    await p.waitForTimeout(1200);
    const PL = '.plO';
    ok(await p.locator(PL).count() >= 1, tag + ' editor del piano alimentare aperto');
    await visBtns(PL, 'piano alimentare');
    const meals = () => p.locator(`${PL} [data-a="del"][data-i]`).count();
    await cycle(PL, 'piano alimentare, pasto aggiunto', meals, () => p.locator(`${PL} [data-a="add"]`).last().click());
    await cycle(PL, 'piano alimentare, pasto tolto', meals, () => p.locator(`${PL} [data-a="del"][data-i]`).first().click());
    await p.evaluate(() => document.querySelectorAll('.tr-ov,.plO').forEach(e => e.remove()));

    // 3) protocollo integrazione
    await p.evaluate(() => PLANS.suppEditor(null, '', { name: 'Prova', note: '', items: [{ n: 'Creatina', dose: '3 g', when: 'Mattina' }, { n: 'Omega 3', dose: '2 g', when: 'Pranzo' }, { n: 'Magnesio', dose: '300 mg', when: 'Sera' }] }, { folder: '' }));
    await p.waitForTimeout(1200);
    ok(await p.locator(PL).count() >= 1, tag + ' editor del protocollo integrazione aperto');
    await visBtns(PL, 'integrazione');
    const sItems = () => p.locator(`${PL} [data-a="stog"]`).count();
    await cycle(PL, 'integrazione, integratore tolto', sItems, async () => { if (!(await p.locator(`${PL} [data-rm="0"]`).count())) { await p.locator(`${PL} [data-a="stog"][data-k="0"]`).dispatchEvent('click'); await p.waitForTimeout(300); } await p.locator(`${PL} [data-rm="0"]`).click(); });
    await p.evaluate(() => document.querySelectorAll('.tr-ov,.plO').forEach(e => e.remove()));

    const bad = errs.filter(m => !/realtime|postgres_changes/.test(m)); ok(!bad.length, tag + ' nessun errore JS ' + bad.join(' | '));
    await p.context().close();
  }
  // cliente: nessun Annulla/Ripeti
  const c = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await c.goto(`${origin}/#oggi`); await c.waitForTimeout(2000);
  ok(await c.locator('.ghBar').count() === 0, 'cliente: nessuna barra Annulla/Ripeti');
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTUTTO OK'); process.exit(fail ? 1 : 0);
})();
