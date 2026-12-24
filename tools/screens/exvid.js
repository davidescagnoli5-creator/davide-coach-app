// Esercizi solo con video (exvid.js) e Genera piani col metodo del coach, Supabase finto: node tools/screens/exvid.js
// Libreria/Cambia esercizio: nascosti tutti i senza video (Davide 24/12); COACHGEN.make sostituisce, mette programma, fase, RIR e riscaldamento.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const V = 'https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAAA/view';
const EXS = [
  { id: 1, name: 'Kick back al cavo basso', muscle: 'Tricipiti', cat_id: 9 }, { id: 2, name: 'Kick back con manubrio', muscle: 'Tricipiti', cat_id: 9, video_url: V },
  { id: 3, name: 'Low row (presa stretta)', muscle: 'Dorso' }, { id: 4, name: 'Low Row', muscle: 'Dorso', video_url: V },
  { id: 5, name: 'Variante Core (Libero)', muscle: 'Core' }, { id: 6, name: 'Panca Zercher isometrica', muscle: 'Petto' },
  { id: 7, name: 'Affondo sul posto con manubri (busto dritto e passo corto)', muscle: 'Quadricipiti', video_url: V }, { id: 8, name: 'Lat machine', muscle: 'Dorso', video_url: V }];
const WARM = [{ id: 60, pro_id: PRO, name: 'Riscaldamento Upper palestra', data: { warm: { area: 'upper', place: 'gym' }, items: [{ ex: 8, sets: 2, reps: '15' }] } }];
const extra = () => () => ({ exercises: EXS, workout_templates: WARM, workouts: [], progressions: [{ id: 85, pro_id: PRO, kind: 'ex', name: 'Ondulata 12/10/8', rule: { table: [{ reps: '12' }, { reps: '10' }, { reps: '8' }] } }] });
const GEN = { type: 'workout', summary: 'ok', program: 'Blocco di Accumulo - UOMO - Intermedio - 3xweek | Luca Rossi - Dicembre 2026', phase: 'Blocco di Accumulo',
  workouts: [{ name: 'Upper 1', note: 'Siamo nel primo blocco di accumulo, 4 settimane.', weeks: 4, items: [
    { ex: 3, sets: 4, reps: '12', rest: 90, rir: '3-3-2', prog: 85, note: 'Carico: in base al RIR' }, { ex: 1, sets: 3, reps: '12', rest: 60, rir: '2-2-1' },
    { ex: null, new: { name: 'Affondi con manubri', muscle: 'Quadricipiti', equipment: 'Manubri' }, sets: 3, reps: '10', rest: 90 }, { ex: 8, sets: 3, reps: '10', rest: 90 }] }] };
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'desk']]) {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: extra() });
    const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    const INS = [], GENB = [];
    await p.context().route(/\/api\/generate/, async r => { GENB.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ json: GEN }); });
    await p.context().route(/\/rest\/v1\/(workouts|exercises)/, async r => { const rq = r.request(); if (rq.method() !== 'POST') return r.fallback(); INS.push({ t: rq.url(), body: JSON.parse(rq.postData() || '{}') }); r.fulfill({ status: 201, json: [] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { DC.prof.prefs = Object.assign({}, DC.prof.prefs, { exVideoOnly: true }); DC.prof.ai = { progr: 'Blocchi, RIR, recuperi 90 s' }; });
    await p.locator('.tr-tabs [data-tab=ex]').click(); await p.waitForTimeout(800);
    const names = () => p.evaluate(() => [...document.querySelectorAll('#trBody .xl-it, #trBody [data-id]')].map(x => x.textContent));
    let L = (await names()).join('|');
    ok(!/Kick back al cavo basso/.test(L) && !/presa stretta/.test(L), tag + ' libreria: nascosti Kick back al cavo basso e Low row presa stretta (hanno la variante con video)');
    ok(/Kick back con manubrio/.test(L) && !/Variante Core/.test(L) && !/Panca Zercher/.test(L), tag + ' libreria: restano solo quelli con video (Davide 24/12), via anche (Libero) e senza alternativa');
    ok(await p.evaluate(() => [...document.querySelectorAll('#trBody .xl-nm small')][0].textContent) === '4', tag + ' conteggio della libreria: 4 con video');
    const bt = p.locator('#trBody [data-allv]').first(); ok(await bt.count() > 0 && /4/.test(await bt.textContent()), tag + ' tasto "+ 4 senza video nascosti · Mostra"');
    await bt.click(); await p.waitForTimeout(400); L = (await names()).join('|');
    ok(/Kick back al cavo basso/.test(L) && /Variante Core/.test(L) && /Panca Zercher/.test(L), tag + ' Mostra li riporta: niente è cancellato');
    await p.locator('#trBody [data-allv]').first().click(); await p.waitForTimeout(300);
    await p.screenshot({ path: `${__dirname}/out/exvid-${tag}-libreria.png` });
    // Genera (stesso motore di Dave), in bozza
    const what = await p.evaluate(async cid => { try { return await COACHGEN.make('workout', cid, 'programma upper', {}); } catch (e) { return 'ERR ' + e.message; } }, CL0);
    ok(!/^ERR/.test(what), tag + ' COACHGEN.make: ' + String(what).slice(0, 140));
    const g = GENB[0] || {}; ok(g.videoOnly === true && (g.library || []).every(e => [2, 4, 7, 8].includes(e.id)), tag + ' al generatore solo esercizi con video (' + (g.library || []).map(e => e.id).join(',') + ')');
    const W = (INS.find(x => /workouts/.test(x.t)) || {}).body || {}; const its = W.items || [];
    ok(its.map(i => i.ex).join(',') === '4,2,7,8', tag + ' esercizi senza video sostituiti con la variante: ' + its.map(i => i.ex).join(','));
    ok(!INS.some(x => /exercises/.test(x.t)), tag + ' nessun esercizio nuovo creato (c\'era la variante con video)');
    ok(W.cycle && W.cycle.prog === GEN.program && W.cycle.meso && W.cycle.meso.name === 'Blocco di Accumulo' && W.cycle.st === 'draft', tag + ' nome programma, fase e bozza nella scheda');
    ok(W.cycle && W.cycle.warm && W.cycle.warm.src === 60 && W.cycle.warm.items.length, tag + ' riscaldamento del coach inserito (Upper palestra)');
    ok(its[0].rir === '3-3-2' && its.every(i => i.prog === 85) && its[0].weeks && its[0].weeks.length === 4, tag + ' RIR e progressione su ogni esercizio, 4 settimane calcolate');
    ok(/sostituit/.test(what), tag + ' avviso delle sostituzioni nel riepilogo');
    // profilo senza preferenza: tutto come prima
    INS.length = 0; GENB.length = 0;
    await p.evaluate(() => { DC.prof.prefs = Object.assign({}, DC.prof.prefs, { exVideoOnly: false }); DC.prof.ai = {}; });
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(300); await p.locator('.tr-tabs [data-tab=ex]').click(); await p.waitForTimeout(600);
    L = (await names()).join('|'); ok(/Kick back al cavo basso/.test(L) && !(await p.locator('#trBody [data-allv]').count()), tag + ' senza preferenza la libreria è invariata');
    await p.evaluate(async cid => COACHGEN.make('workout', cid, 'programma upper', {}).catch(e => e.message), CL0);
    const W2 = (INS.find(x => /workouts/.test(x.t)) || {}).body || {};
    ok((GENB[0] || {}).videoOnly === false && (GENB[0].library || []).length === 8 && (W2.items || []).map(i => i.ex).slice(0, 2).join(',') === '3,1', tag + ' senza preferenza: libreria intera e nessuna sostituzione');
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS ' + errs.slice(0, 2).join(' | '));
    await p.close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
