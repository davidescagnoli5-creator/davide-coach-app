// Tutti i clienti, ricerca per nome del piano e categorie del coach con sottocategorie e parole chiave: node tools/screens/plancat2.js
// Profilo con categorie in stile Coach Plus (prefs.pcat): Schede «Tutti i clienti», nome vero del programma, Piani con filtro cliente e ricerca.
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
const PC = { sort: {}, of: { wk: { [C(1) + '|2026-05-04|5']: 'cp10021' }, meal: { ['c:' + C(4)]: 'cp25176' }, supp: {} }, cats: {
  wk: [{ id: 'cp9755', name: 'Blocco di Accumulo', color: '#D98A00', kw: 'accumulo', def: 'acc' }, { id: 'cp9756', name: 'Blocco di Intensificazione', color: '#D64545', kw: 'blocco di intensificazione', def: 'intblk' }, { id: 'cp9757', name: 'Blocco di Realizzazione', color: '#2E9D4E', kw: 'realizzazione', def: 'real' }, { id: 'cp10021', name: 'Ondulate Giornaliere', color: '#D6457A', def: 'ond' }, { id: 'cp9754', name: 'Propedeutici', color: '#1572E8', kw: 'propedeutic', def: 'prop' }, { id: 'cp24769', name: 'DONNA', color: '#D64545' }, { id: 'cp24952', name: '🟣 [SPECIAL] Reset Endocrino', color: '#7A5AF8', p: 'cp24769' }],
  meal: [{ id: 'cp24760', name: '🔵 PERFORMANCE', color: '#1572E8' }, { id: 'cp27244', name: '🔵 Ipocalorica', color: '#1572E8', p: 'cp24760', kw: 'ipocalor', def: 'dimagr,minicut' }, { id: 'cp27243', name: '🔵 Ipercalorica', color: '#1572E8', p: 'cp24760', def: 'massa' }, { id: 'cp25179', name: 'Reverse Diet', color: '#1572E8', p: 'cp24760', kw: 'reverse', def: 'reverse' }, { id: 'cp24755', name: '🟢 DCA', color: '#2E9D4E', kw: 'anoressi' }, { id: 'cp25176', name: '⚪ NORMALI', color: '#8a93a3', def: 'ricomp' }],
  supp: [{ id: 'cp25212', name: '🟢 NEURO-MODULAZIONE', color: '#2E9D4E' }, { id: 'cp25215', name: 'Sonno Parasimpatico', color: '#2E9D4E', p: 'cp25212', kw: 'sonno', def: 'sonno' }] } };
function extra() {
  const pro = { id: PRO, role: 'pro', name: 'Davide Scagnoli', created_at: day(300), coach_code: 'E189C1', prefs: { pcat: PC } };
  const profiles = [pro, ...CLS.map(([n], i) => ({ id: C(i), role: 'client', name: n, pro_id: PRO, created_at: day(60) }))];
  const meal_plans = CLS.filter(x => x[1] !== null).map(([n, name, wks, d], i) => ({ client_id: C(CLS.findIndex(x => x[0] === n)), pro_id: PRO, updated_at: day(d), summ: { name, kcal: 1900, p: 140, c: 200, f: 60, nm: 5, nweeks: wks ? wks.length : 1, weeks: wks ? wks.map(k => ({ kcal: k, p: 140, c: 200, f: 60, brk: false })) : undefined }, plan: { name } }));
  const supp_plans = [[0, 'Integrazione base + supporto per il sonno', ['Omega-3', 'Ashwagandha']], [1, 'Integrazione Giornaliera in fase di Reverse Diet - Carlo Regnicoli', ['Creatina', 'Berberina']], [2, 'Integrazione Personalizzata per Alessandro', ['Omega-3', 'Proteine in Polvere Whey Isolate', 'Creatina Monoidrato']]]
    .map(([i, name, items], k) => ({ client_id: C(i), pro_id: PRO, updated_at: day(k * 9 + 1), plan: { name, items: items.map(x => ({ name: x })) } }));
  const nutrition_templates = [['plan', 'Reverse Diet 3700-4000 kcal - 6 settimane', { weeks: [3690, 3750, 3810].map(k => ({ kcal: k })) }, ''], ['plan', 'Bulk - UOMO - 3500Kcal', {}, 'Coach Plus'], ['plan', 'UOMO - 3000Kcal', {}, 'Coach Plus'], ['supp', 'Sonno e recupero', { items: [{ name: 'Melatonina' }] }, 'Modelli pronti']]
    .map(([kind, name, data, folder], i) => ({ id: 100 + i, pro_id: PRO, kind, name, folder, data: Object.assign({ kcal: 3000, meals: [] }, data), updated_at: day(i * 5), created_at: day(i * 5 + 1) }));
  const W = []; const prog = (ci, name, start, weeks, sess, note, arch) => sess.forEach(s => W.push({ id: W.length + 1, pro_id: PRO, client_id: C(ci), name: name ? name + ' · ' + s : s, note, weeks, start_date: start, archived: arch, items: [], updated_at: day(1), created_at: day(30 - W.length) }));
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
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra }); const tag = w + '';
    await p.goto(origin + '/#piani'); await p.waitForSelector('#caPiani .pcBar', { timeout: 15000 }).catch(() => {});
    const chip = async ref => ((await p.locator('#caPiani .pcR:has(.caI[data-a="' + ref + '"]) .pcChip').first().textContent()) || '').trim();
    ok(/PERFORMANCE › Reverse Diet/.test(await chip('meal:' + C(0))), tag + ' sottocategoria col percorso: Veronica → ' + await chip('meal:' + C(0)));
    ok(/Ipocalorica/.test(await chip('meal:' + C(1))), tag + ' «Mini Cut» → Ipocalorica (def dimagr,minicut): ' + await chip('meal:' + C(1)));
    ok(/DCA/.test(await chip('meal:' + C(3))), tag + ' parola chiave «anoressi» → DCA: ' + await chip('meal:' + C(3)));
    ok(/NORMALI/.test(await chip('meal:' + C(4))), tag + ' scelta salvata (import Coach Plus) → NORMALI');
    ok(await p.locator('#caPiani [data-pcli]').count() === 1 && await p.locator('#caPiani [data-pcli]').inputValue() === '', tag + ' filtro cliente: «Tutti i clienti» predefinito');
    await p.fill('#caPiani [data-pq]', 'mini cut'); await p.waitForTimeout(400);
    let n = await p.locator('#caPiani #caPLb .pcR').count(); ok(n === 1, tag + ' ricerca per nome del piano «mini cut»: ' + n + ' risultato');
    ok(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-pq]')), tag + ' il campo di ricerca resta attivo mentre scrivi');
    await p.fill('#caPiani [data-pq]', 'ipocalorica'); await p.waitForTimeout(400);
    n = await p.locator('#caPiani #caPLb .pcR').count(); ok(n === 1 && await p.locator('#caPiani #caPLb .caI[data-a="meal:' + C(1) + '"]').count() === 1, tag + ' ricerca per categoria «ipocalorica»: Carlo (mini cut)');
    await p.fill('#caPiani [data-pq]', 'tavella'); await p.waitForTimeout(400);
    ok(await p.locator('#caPiani #caPLb .pcR').count() === 1, tag + ' ricerca per cliente «tavella»: 1');
    await p.fill('#caPiani [data-pq]', ''); await p.selectOption('#caPiani [data-pcli]', C(3)); await p.waitForTimeout(300);
    ok(await p.locator('#caPiani #caPLb .pcR').count() === 1, tag + ' filtro un cliente: 1 piano');
    await p.selectOption('#caPiani [data-pcli]', ''); await p.selectOption('#caPiani [data-pcsort="meal"]', 'cat'); await p.waitForTimeout(400);
    const H = await p.locator('#caPiani .pcH').allTextContents(); ok(H.some(x => /PERFORMANCE › .*Ipocalorica/.test(x)), tag + ' gruppi per categoria col percorso: ' + H.map(x => x.trim()).join(' | '));
    await p.screenshot({ path: path.join(OUT, tag + '-piani-cerca.png'), fullPage: !mob });
    await tap(p, '#caPiani .pcR:has(.caI[data-a="meal:' + C(5) + '"]) .pcChip'); await p.waitForSelector('.pcO');
    ok(await p.locator('.pcO [data-pcv="cp27244"] small').count() === 1, tag + ' finestra di scelta: sottocategoria con la categoria madre');
    await p.screenshot({ path: path.join(OUT, tag + '-scelta-sotto.png') });
    await tap(p, '.pcO [data-pcman]'); await p.waitForSelector('.pcO .pcMan');
    ok(await p.locator('.pcO [data-pckw]').count() >= 6, tag + ' gestisci: campo parole chiave per categoria');
    await p.fill('#pcMN', 'Vegani'); await p.selectOption('#pcMP', 'cp25176'); await tap(p, '#pcMA'); await p.waitForTimeout(300);
    const kwI = p.locator('.pcO [data-pckw]').last(); ok(await p.locator('.pcO [data-pcnm]').last().inputValue() === 'Vegani', tag + ' nuova sottocategoria «Vegani» dentro NORMALI');
    await kwI.fill('vegetarian'); await kwI.press('Tab'); await p.screenshot({ path: path.join(OUT, tag + '-gestisci-sotto.png') }); await tap(p, '.pcO [data-pcx]'); await p.waitForTimeout(500);
    ok(/NORMALI › Vegani/.test(await chip('meal:' + C(2))), tag + ' parola chiave nuova «vegetarian» → Tavella (Vegetariana) in NORMALI › Vegani: ' + await chip('meal:' + C(2)));
    await tap(p, '#caPiani .caSeg [data-t="supp"]'); await p.waitForTimeout(400);
    ok(/Sonno Parasimpatico/.test(await chip('supp:' + C(0))), tag + ' integrazione «… supporto per il sonno» → Sonno Parasimpatico');
    // Allenamento → Schede: Tutti i clienti
    await p.goto(origin + '/#allenamento'); await p.waitForTimeout(1500); await p.evaluate(() => location.reload()); await p.waitForTimeout(2500);
    await tap(p, '.tr-tabs [data-tab="plans"]'); await p.waitForSelector('#trC', { timeout: 8000 });
    ok(await p.locator('#trC option[value="*"]').count() === 1, tag + ' Schede: opzione «Tutti i clienti»');
    await p.selectOption('#trC', C(0)); await p.waitForTimeout(700);
    const sum = await p.locator('#trTree .cyM summary b').allTextContents(); ok(sum.some(x => /Blocco di Realizzazione/.test(x)) && !sum.includes('Programma'), tag + ' albero: nome vero del programma: ' + sum.join(' | '));
    await p.evaluate(() => { const r = document.querySelector('#trTree'); const go = q => r.querySelectorAll(q).forEach(d => { if (!d.open) d.querySelector(':scope > summary').click(); }); go('details.cyM'); return new Promise(k => setTimeout(() => { go('details.cyMi'); setTimeout(k, 300); }, 300)); }); // 24/12 Davide: righe chiuse di default, si aprono al tocco
    ok(/Blocco di Realizzazione/.test(await p.locator('#trTree .cyM .cyFn .pcChip').first().textContent()), tag + ' albero: categoria accanto al programma');
    await p.selectOption('#trC', '*'); await p.waitForSelector('#trAll .pcBar', { timeout: 8000 }).catch(() => {});
    ok(await p.locator('#trAll .pcR').count() === 7, tag + ' Tutti i clienti: 7 programmi');
    ok(await p.locator('#trWN').isDisabled(), tag + ' Nuova scheda disattivata con Tutti i clienti');
    await p.fill('#trAll [data-pcq]', 'carlo'); await p.waitForTimeout(500);
    ok(await p.locator('#trAll .pcR').count() === 2, tag + ' ricerca «carlo» (nome programma/cliente): ' + await p.locator('#trAll .pcR').count());
    await p.fill('#trAll [data-pcq]', 'ondulate'); await p.waitForTimeout(500);
    ok(await p.locator('#trAll .pcR').count() === 1, tag + ' ricerca per categoria «ondulate»: 1');
    await p.fill('#trAll [data-pcq]', 'veronica'); await p.waitForTimeout(500);
    ok(await p.locator('#trAll .pcR').count() === 3, tag + ' ricerca «veronica»: 3 programmi');
    await p.selectOption('#trAll [data-pcsort="wk"]', 'cat'); await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(OUT, tag + '-schede-tutti.png'), fullPage: !mob });
    await tap(p, '#trAll [data-pcopen]'); await p.waitForTimeout(800);
    ok(await p.locator('#trC').inputValue() === C(0), tag + ' tocco sul programma → schede del cliente');
    await p.screenshot({ path: path.join(OUT, tag + '-schede-albero.png'), fullPage: !mob });
    // ricerca in cima alle Schede di un cliente: cerca tra tutti i clienti (nome, cognome, parola del programma)
    ok(await p.locator('#trQ').count() === 1, tag + ' Schede di un cliente: barra di ricerca in cima');
    ok(await p.evaluate(() => ![...document.querySelectorAll('.fdBox')].some(b => b.parentElement && b.parentElement.querySelector(':scope > .tr-tabs'))), tag + ' nessun «Cerca» generico sulle schede di Allenamento');
    await p.fill('#trQ', 'regnicoli'); await p.waitForSelector('#trAll .pcBar', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
    ok(await p.locator('#trC').inputValue() === '*' && await p.locator('#trAll .pcR').count() === 2, tag + ' «regnicoli» (cognome) → Tutti i clienti, 2 programmi di Carlo: ' + await p.locator('#trAll .pcR').count());
    ok(await p.evaluate(() => document.activeElement && document.activeElement.matches('#trAll [data-pcq]')), tag + ' il cursore resta nella ricerca');
    for (const [q, n] of [['Enza', 1], ['colombo', 1], ['phat', 1], ['ONDULATA giornaliera', 1], ['veronica realizzazione', 1], ['upper', 4], ['xyzq', 0]]) {
      await p.fill('#trAll [data-pcq]', q); await p.waitForTimeout(400);
      const c = await p.locator('#trAll .pcR').count(); ok(c === n, tag + ' ricerca «' + q + '»: ' + c + ' (attesi ' + n + ')');
    }
    await p.fill('#trAll [data-pcq]', ''); await p.selectOption('#trAll [data-pcsort="wk"]', 'new'); await p.waitForTimeout(400);
    const first = (await p.locator('#trAll .pcR').first().textContent()) || ''; ok(/Davide Scagnoli/.test(first), tag + ' «Più recenti» = creato per ultimo in cima: ' + first.trim().slice(0, 60));
    const errs = (p._errs || []).filter(x => !/realtime|postgres_changes/.test(x)); ok(!errs.length, tag + ' nessun errore JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
