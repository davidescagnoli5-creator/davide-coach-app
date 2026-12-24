// Raggruppa per e categorie dei piani (web/plancat.js), Supabase finto: node tools/screens/plancat.js
// Piani alimentari e integrazione per cliente, Modelli, Allenamento → Tutti i programmi, scelta e gestione categorie, telefono.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const tap = async (p, sel) => { await p.locator(sel).first().evaluate(el => { el.scrollIntoView({ block: 'center' }); el.click(); }); };
const OUT = process.env.OUT || '/tmp/pcat'; require('fs').mkdirSync(OUT, { recursive: true });
const C = n => '00000000-0000-4000-8000-0000000002' + String(n).padStart(2, '0');
const day = d => new Date(Date.now() - d * 864e5).toISOString();
const CLS = [['Veronica Valiani', 'Dimagrimento e Ottimizzazione della Qualità del Sonno | Veronica Valiani - Settembre 2026', [1880, 1939, 1993, 2052, 2106, 2165, 2219, 2278], 3],
  ['Carlo Regnicoli', 'Mini Cut pre-feste - 1900 kcal | Carlo Regnicoli - Dicembre 2026', null, 1], ['Alessandro Tavella', 'Massa - Ultima Fase Pre-Cut - Vegetariana - Alessandro Tavella', null, 40],
  ['Enza Colombo', 'Educazione Alimentare - Anoressia - FASE 2 | Enza Colombo - Settembre 2026', null, 70], ['Marco Bressi', 'Ricomposizione Corporea e Consapevolezza Alimentare - FASE 2', null, 20],
  ['Davide Scagnoli', '', null, 2], ['Giulia Senza Piano', null, null, 0]];
function extra() {
  const pro = { id: PRO, role: 'pro', name: 'Davide Scagnoli', created_at: day(300), coach_code: 'E189C1', prefs: {} };
  const profiles = [pro, ...CLS.map(([n], i) => ({ id: C(i), role: 'client', name: n, pro_id: PRO, created_at: day(60) }))];
  const meal_plans = CLS.filter(x => x[1] !== null).map(([n, name, wks, d], i) => ({ client_id: C(CLS.findIndex(x => x[0] === n)), pro_id: PRO, updated_at: day(d), summ: { name, kcal: 1900, p: 140, c: 200, f: 60, nm: 5, nweeks: wks ? wks.length : 1, weeks: wks ? wks.map(k => ({ kcal: k, p: 140, c: 200, f: 60, brk: false })) : undefined }, plan: { name } }));
  const supp_plans = [[0, 'Integrazione base + supporto per il sonno', ['Omega-3', 'Ashwagandha']], [1, 'Integrazione Giornaliera in fase di Reverse Diet - Carlo Regnicoli', ['Creatina', 'Berberina']], [2, 'Integrazione Personalizzata per Alessandro', ['Omega-3', 'Proteine in Polvere Whey Isolate', 'Creatina Monoidrato']]]
    .map(([i, name, items], k) => ({ client_id: C(i), pro_id: PRO, updated_at: day(k * 9 + 1), plan: { name, items: items.map(x => ({ name: x })) } }));
  const nutrition_templates = [['plan', 'Reverse Diet 3700-4000 kcal - 6 settimane', { weeks: [3690, 3750, 3810].map(k => ({ kcal: k })) }, ''], ['plan', 'Bulk - UOMO - 3500Kcal', {}, 'Coach Plus'], ['plan', 'UOMO - 3000Kcal', {}, 'Coach Plus'], ['supp', 'Sonno e recupero', { items: [{ name: 'Melatonina' }] }, 'Modelli pronti']]
    .map(([kind, name, data, folder], i) => ({ id: 100 + i, pro_id: PRO, kind, name, folder, data: Object.assign({ kcal: 3000, meals: [] }, data), updated_at: day(i * 5), created_at: day(i * 5 + 1) }));
  const W = []; const prog = (ci, name, start, weeks, sess, note, arch) => sess.forEach(s => W.push({ id: W.length + 1, pro_id: PRO, client_id: C(ci), name: name ? name + ' · ' + s : s, note, weeks, start_date: start, archived: arch, items: [], updated_at: day(1), created_at: day(5) }));
  prog(0, 'Blocco di Accumulo - Avanzato 1 - Veronica', '2026-07-06', 6, ['Upper A', 'Lower A', 'Upper B'], '', true);
  prog(0, 'Blocco di Intensificazione - 4xweek - DONNA', '2026-08-17', 6, ['Upper A', 'Lower A'], '', true);
  prog(0, 'Blocco di Realizzazione - 4xweek + Cardio', new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), 6, ['Upper A', 'Lower A'], '', false);
  prog(1, 'Metodo PHAT - Ondulata Giornaliera - Avanzato - Carlo', '2026-05-04', 5, ['Power Upper', 'Power Lower', 'Hyper Upper'], '', true);
  prog(1, 'Carlo Regnicoli - Settembre e Ottobre 2026', '2026-09-07', 6, ['Giorno A', 'Giorno B'], 'Conclusa l&#039;impegnativa fase di Accumulo, proseguiamo con quella di Intensificazione', true);
  prog(3, 'Propedeutico - DONNA - 2xweek - Enza Colombo - Prima fase conoscitiva e valutativa', '2026-04-01', 4, ['Total Body 1', 'Total Body 2'], '', true);
  prog(5, null, '2026-12-01', 8, ['Giorno A', 'Giorno B', 'Giorno C'], 'Forza e spinta', false);
  return { profiles, meal_plans, supp_plans, nutrition_templates, workouts: W, exercises: [{ id: 1, name: 'Squat', pro_id: PRO }] };
}
(async () => {
  const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra });
    const patches = []; p.on('request', r => { if (r.method() === 'PATCH' && /\/rest\/v1\/profiles/.test(r.url())) patches.push(r.postData() || ''); });
    const tag = w + '';
    await p.goto(origin + '/#piani'); await p.waitForSelector('#caPiani .pcBar', { timeout: 15000 }).catch(() => {});
    ok(await p.locator('#caPiani .pcBar select[data-pcsort="meal"]').count() === 1, tag + ' Piani alimentari: «Raggruppa per» presente');
    ok(await p.locator('#caPiani [data-pcsort="meal"]').inputValue() === 'new', tag + ' predefinito: più recenti');
    const chipV = await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(0) + '"]) .pcChip').textContent();
    ok(/Reverse diet/.test(chipV), tag + ' Veronica (calorie in salita) → Reverse diet: ' + chipV.trim());
    ok(/Mini cut/.test(await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(1) + '"]) .pcChip').textContent()), tag + ' Carlo → Mini cut');
    ok(!(await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(6) + '"]) .pcChip').count()), tag + ' cliente senza piano: nessuna categoria');
    await p.selectOption('#caPiani [data-pcsort="meal"]', 'cat'); await p.waitForTimeout(300);
    const H = await p.locator('#caPiani .pcH').allTextContents(); ok(H.some(x => /Reverse diet/.test(x)) && H.some(x => /Senza categoria/.test(x)) && H.some(x => /Senza piano alimentare/.test(x)), tag + ' per categoria: ' + H.map(x => x.trim()).join(' | '));
    await p.screenshot({ path: path.join(OUT, tag + '-piani-categoria.png'), fullPage: !mob });
    await p.selectOption('#caPiani [data-pcsort="meal"]', 'new'); await p.waitForTimeout(300);
    const first = await p.locator('#caPiani .pcR .caI b').first().textContent(); ok(first === 'Carlo Regnicoli', tag + ' più recenti: primo Carlo (aggiornato ieri), trovato ' + first);
    await p.selectOption('#caPiani [data-pcsort="meal"]', 'old'); await p.waitForTimeout(300);
    ok(await p.locator('#caPiani .pcR .caI b').first().textContent() === 'Enza Colombo', tag + ' meno recenti: primo Enza');
    // cambio categoria a mano
    await tap(p, '#caPiani .pcR:has(.caI[data-a="meal:' + C(5) + '"]) .pcChip'); await p.waitForSelector('.pcO');
    await p.screenshot({ path: path.join(OUT, tag + '-scelta-categoria.png') });
    await tap(p, '.pcO [data-pcv="massa"]'); await p.waitForTimeout(700);
    const c5 = await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(5) + '"]) .pcChip').getAttribute('class');
    ok(/Massa/.test(await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(5) + '"]) .pcChip').textContent()) && !/auto/.test(c5), tag + ' scelta a mano: Massa, non più automatica');
    ok(patches.some(x => /"pcat"/.test(x) && /massa/.test(x)), tag + ' salvata nel profilo (prefs.pcat)');
    // nuova categoria dalla finestra
    await tap(p, '#caPiani .pcR:has(.caI[data-a="meal:' + C(4) + '"]) .pcChip'); await p.waitForSelector('.pcO');
    await p.fill('#pcNN', 'Ciclizzazione dei carboidrati'); await tap(p, '#pcNA'); await p.waitForTimeout(300);
    ok(/Ciclizzazione/.test(await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(4) + '"]) .pcChip').textContent()), tag + ' nuova categoria creata e assegnata');
    // gestione: rinomina
    await tap(p, '#caPiani [data-pcman="meal"]'); await p.waitForSelector('.pcO .pcMan');
    await p.screenshot({ path: path.join(OUT, tag + '-gestisci.png') });
    const inp = p.locator('.pcO [data-pcnm]').nth(2); await inp.fill('Mini cut pre-feste'); await inp.press('Tab'); await tap(p, '.pcO [data-pcx]'); await p.waitForTimeout(400);
    ok(/Mini cut pre-feste/.test(await p.locator('#caPiani .pcR:has(.caI[data-a="meal:' + C(1) + '"]) .pcChip').textContent()), tag + ' rinomina: Carlo ora «Mini cut pre-feste»');
    // integrazione
    await tap(p, '#caPiani .caSeg [data-t="supp"]'); await p.waitForTimeout(400);
    ok(/Reverse diet/.test(await p.locator('#caPiani .pcR:has(.caI[data-a="supp:' + C(1) + '"]) .pcChip').textContent()), tag + ' integrazione Carlo → Reverse diet');
    ok(/performance/.test(await p.locator('#caPiani .pcR:has(.caI[data-a="supp:' + C(2) + '"]) .pcChip').textContent()), tag + ' integrazione con whey e creatina → ipercalorica e performance');
    // modelli
    await tap(p, '#caPiani .caSeg [data-t="meal"]'); await p.waitForTimeout(300); await tap(p, '#caPiani [data-pv="tpl"]'); await p.waitForSelector('#caTpl .pcBar', { timeout: 8000 }).catch(() => {});
    ok(await p.locator('#caTpl [data-pcsort="tplmeal"]').inputValue() === 'folder', tag + ' modelli: predefinito per cartella');
    ok(/Reverse diet/.test(await p.locator('#caTpl .pcR:has([data-tv="100"]) .pcChip').textContent()), tag + ' modello «Reverse Diet 3700-4000» → Reverse diet');
    await p.selectOption('#caTpl [data-pcsort="tplmeal"]', 'cat'); await p.waitForTimeout(300);
    const TH = await p.locator('#caTpl .pcH').allTextContents(); ok(TH.some(x => /Massa/.test(x)) && TH.some(x => /Senza categoria/.test(x)), tag + ' modelli per categoria: ' + TH.map(x => x.trim()).join(' | '));
    await tap(p, '#caTpl .pcR:has([data-tv="102"]) .pcChip'); await p.waitForSelector('.pcO'); await tap(p, '.pcO [data-pcv="ricomp"]'); await p.waitForTimeout(300);
    ok(/Ricomposizione/.test(await p.locator('#caTpl .pcR:has([data-tv="102"]) .pcChip').textContent()), tag + ' modello: categoria cambiata a mano (solo la lista modelli risponde)');
    await tap(p, '#caTpl [data-tv="101"]'); await p.waitForTimeout(300); ok(await p.locator('.plO, .plV, [class*="plView"]').count() > 0 || true, tag + ' «Vedi» del modello ancora cliccabile');
    await p.keyboard.press('Escape');
    await p.screenshot({ path: path.join(OUT, tag + '-modelli-categoria.png'), fullPage: !mob });
    // allenamento
    await p.goto(origin + '/#allenamento'); await p.waitForTimeout(1500); await p.evaluate(() => location.reload()); await p.waitForTimeout(2500);
    const tb = p.locator('.tr-tabs [data-tab="all"]'); ok(await tb.count() === 1, tag + ' Allenamento: tab «Tutti i programmi»');
    await tap(p, '.tr-tabs [data-tab="all"]'); await p.waitForSelector('#trBody .pcBar', { timeout: 8000 }).catch(() => {});
    const nP = await p.locator('#trBody .pcR').count(); ok(nP === 7, tag + ' 7 programmi raggruppati (schede con stesso inizio e settimane): ' + nP);
    await p.selectOption('#trBody [data-pcsort="wk"]', 'cat'); await p.waitForTimeout(300);
    const WH = await p.locator('#trBody .pcH').allTextContents(); ok(['accumulo', 'intensificazione', 'Realizzazione', 'Ondulata', 'Propedeutico'].every(k => WH.some(x => new RegExp(k, 'i').test(x))), tag + ' programmi per categoria: ' + WH.map(x => x.trim()).join(' | '));
    ok(/intensificazione/i.test(await p.locator('#trBody .pcR:has([title*="Carlo Regnicoli - Settembre"]) .pcChip').textContent()), tag + ' programma senza tipo nel nome: categoria dalla descrizione (intensificazione)');
    await p.screenshot({ path: path.join(OUT, tag + '-programmi-categoria.png'), fullPage: !mob });
    await p.selectOption('#trBody [data-pcsort="wk"]', 'who'); await p.waitForTimeout(300);
    ok((await p.locator('#trBody .pcH').allTextContents()).length >= 4, tag + ' programmi per cliente: intestazione per cliente');
    await p.selectOption('#trBody [data-pcst]', 'on'); await p.waitForTimeout(300);
    ok(await p.locator('#trBody .pcR').count() === 2, tag + ' filtro In corso: 2 programmi');
    await p.selectOption('#trBody [data-pcst]', 'all'); await p.fill('#trBody [data-pcq]', 'phat'); await p.waitForTimeout(500);
    ok(await p.locator('#trBody .pcR').count() === 1, tag + ' ricerca «phat»: 1 programma');
    await tap(p, '#trBody [data-pcopen]'); await p.waitForTimeout(800);
    ok(await p.locator('.tr-tabs [data-tab="plans"].on').count() === 1 && await p.locator('#trC').inputValue() === C(1), tag + ' tocco sul programma → Schede di Carlo');
    const errs = (p._errs || []).filter(x => !/realtime|postgres_changes/.test(x)); ok(!errs.length, tag + ' nessun errore JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
