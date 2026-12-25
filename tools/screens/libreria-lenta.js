// Programma futuro aperto quando la libreria esercizi è lenta o dà errore (Davide 25/12): mai «1. ?», nomi veri appena arrivano,
// progressione e nota visibili sotto ogni esercizio, «Apri» che aspetta la libreria.   node tools/screens/libreria-lenta.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let bad = 0; const ok = (c, m, x) => { console.log((c ? 'ok  ' : 'ERR ') + m + (c || x == null ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
const CID = '00000000-0000-4000-8000-000000000100', now = new Date().toISOString();
const wk = (s, r, note, d) => ({ man: true, rpe: '', load: '', sets: s, reps: r, rest: 90, note, deload: !!d });
const it = (ex, note) => ({ ex, sets: 2, reps: '12', rest: 90, load: '', rpe: '', step: 2.5, note, prog: null, pm: ['load', 'rir'], weeks: [wk(2, '12', 'RIR 4-4 · Carico: in base al RIR'), wk(3, '10', 'RIR 4-4-4 · Carico: S precedente'), wk(3, '12', 'RIR 3-3-3 · Carico: S precedente'), wk(2, '12', 'Scarico', true)] });
const extra = () => ({ meal_plans: [], supp_plans: [], plan_schedules: [],
  exercises: [{ id: 901, name: 'Squat al box', pro_id: PRO }, { id: 902, name: 'Rematore con manubrio', pro_id: PRO }, { id: 903, name: 'Pallof press', pro_id: PRO }],
  workouts: ['Giorno 1 · Total Body A', 'Giorno 2 · Total Body B'].map((n, j) => ({ id: 700 + j, client_id: CID, pro_id: PRO, name: n, note: 'Nota', pos: j, weeks: 4, start_date: new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10), archived: true, created_at: now, updated_at: now,
    cycle: { st: 'draft', num: 3, prog: '3 · Programma futuro' }, items: [it(901, 'Scendi in tre secondi'), it(902, ''), it(903, '')] })) });
(async () => { const srv = await serve(9300 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const mode of ['errore', 'lenta']) {
    const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true, extra }); let n = 0, open = false;
    // la libreria intera e quella per id: prima falliscono (o restano appese), poi rispondono
    await p.context().route(/\/rest\/v1\/exercises/, async r => { n++; if (open) return r.fallback(); if (mode === 'errore') return r.fulfill({ status: 500, json: { message: 'canceling statement due to statement timeout', code: '57014' } }); while (!open) await new Promise(z => setTimeout(z, 100)); return r.fallback(); });
    await p.goto(origin + '/#allenamento'); await p.waitForTimeout(mode === 'lenta' ? 9500 : 2500); // oltre i 7 secondi del vecchio limite
    p.evaluate(([c]) => { window.progOpen(c, [700, 701]); }, [CID]); await p.locator('.pgvOv').waitFor({ timeout: 8000 });
    const names = () => p.locator('.pgvCol .nm').allTextContents();
    let t = await names(); ok(t.length === 6 && !t.some(x => /\?\s*$/.test(x)), mode + ': mentre carica nessun «?»', t);
    await p.screenshot({ path: __dirname + `/out/lib-${mode}-carica.png` });
    await p.locator('[data-pvopen="700"]').click(); await p.waitForTimeout(400);
    ok(!(await p.getByText('Prima crea o importa qualche esercizio').isVisible().catch(() => false)), mode + ': «Apri» non dice che mancano gli esercizi');
    open = true; await p.waitForTimeout(6000);
    t = await names(); ok(t[0] === '1. Squat al box' && t[1] === '2. Rematore con manubrio' && t[5] === '3. Pallof press', mode + ': nomi veri da soli, senza riaprire', t);
    ok(await p.locator('.tr-ov:not(.pgvOv)').getByText('Squat al box').first().isVisible().catch(() => false), mode + ': la scheda si apre da sola con gli esercizi');
    const pr = (await p.locator('.pgvPr').first().textContent().catch(() => '')) || ''; ok(/2×12.*3×10.*3×12.*2×12/.test(pr), mode + ': progressione visibile sotto l\'esercizio', pr);
    ok(/Scendi in tre secondi/.test(await p.locator('.pgvCol').first().textContent()), mode + ': nota dell\'esercizio visibile');
    await p.screenshot({ path: __dirname + `/out/lib-${mode}.png` });
    ok(!(p._errs || []).length, mode + ': nessun errore in pagina', p._errs); await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? 'ERR ' + bad + ' falliti' : 'Tutto ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
