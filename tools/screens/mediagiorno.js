// Andamento kcal, macro e micro: media al giorno, mai somma dei giorni (Davide 28/12, r353mg). Numeri del caso reale segnalato.
// node tools/screens/mediagiorno.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 500) : '')); if (!c) fail++; };
const iso = d => { const x = new Date(); x.setDate(x.getDate() - d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// 5 giorni con pasti (somma 5.696 kcal, 242 g di proteine), 2 giorni con un pasto senza calorie, oggi appena iniziato
const D = [[7, 1361, 42, 166, 47, 2.9], [6, 936, 43, 130, 27], [5, 1588, 70, 129, 47], [4, 0, 0, 0, 0], [3, 0, 0, 0, 0], [2, 900, 56, 38, 42, 0.1], [1, 911, 31, 124, 32], [0, 200, 10, 20, 5]];
const extra = (role, { CL }) => ({
  food_diary: D.map(([g, kcal, p, c, f, fib], i) => ({ id: 50 + i, client_id: CL(0), day: iso(g), meal: 'Pranzo', name: 'Pasto ' + i, kind: 'food', g: 100, kcal, p, c, f, data: fib != null ? { micro: { fiber: fib } } : {}, created_at: new Date(Date.now() - g * 864e5).toISOString() })),
  health_days: D.map(([g]) => ({ client_id: CL(0), day: iso(g), data: { steps: g ? 8000 : 500, sleepMin: 420, weight: 80 - g } })),
  workout_logs: [1, 5].map(g => ({ id: 900 + g, client_id: CL(0), workout_id: 10, name: 'Upper 1', done_at: new Date(Date.now() - g * 864e5).toISOString(), data: [{ ex: 1, name: 'Panca piana', sets: [{ done: true, load: 60, reps: 8 }] }] }))
});
const read = () => { const o = {}; document.querySelectorAll('.stCh').forEach(c => { if (c.getClientRects().length) o[c.dataset.sec] = c.querySelector('.stT').innerText.replace(/\s+/g, ' '); }); return o; };
(async () => { const srv = await serve(9560 + Math.floor(Math.random() * 60)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const run = async (role, w, h) => {
    const T = `${role === 'pro' ? 'coach' : 'cliente'} ${w}`, p = await page(b, { role, w, h, mobile: w < 500, extra }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(origin + (role === 'pro' ? '/#clienti' : '/#progressi')); await p.waitForTimeout(3000);
    if (role === 'pro') { await p.evaluate(() => COACHAPP.open('00000000-0000-4000-8000-000000000100', 'st')); await p.waitForTimeout(2500); }
    // il messaggio di benvenuto del mock copre i grafici: si chiude come farebbe il cliente
    const shut = async () => { const x = p.locator('button:visible', { hasText: 'Ho letto, chiudi' }); if (await x.count()) { await x.first().click(); await p.waitForTimeout(500); } };
    await shut();
    const s = await p.evaluate(read);
    ok(/8\.000 media al giorno · 7 giorni con dati · oggi escluso/.test(s.steps || ''), `${T}: passi come media al giorno`, s.steps);
    ok(/^Allenamenti.* 2 totale del periodo/.test(s.sessions || ''), `${T}: gli allenamenti restano un totale`, s.sessions);
    ok(/420|7 h 00/.test(s.sleepMin || '') && !/parziale/.test(s.sleepMin), `${T}: sonno senza «oggi parziale»`, s.sleepMin);
    ok(/ 80,0 kg ultimo valore/.test(s.weight || ''), `${T}: peso, «ultimo valore» è davvero l'ultimo`, s.weight);
    const chk = async where => {
      const a = await p.evaluate(read), all = JSON.stringify(a);
      ok(/ 1\.139 kcal media al giorno · 5 giorni con dati · oggi escluso/.test(a.kcal || ''), `${T} ${where}: kcal media al giorno, non 5.696`, a.kcal);
      ok(/2 giorni con pasti senza calorie, non contati/.test(a.kcal || ''), `${T} ${where}: giorni senza calorie dichiarati`, a.kcal);
      ok(/ 48 g media/.test(a.p) && / 117 g media/.test(a.c) && / 39 g media/.test(a.f) && / 1,5 g media/.test(a['@micro']), `${T} ${where}: macro e micro come media al giorno`, a);
      ok(!/somma|5\.[68]96|242 g|parziale/.test(all) && !/totale/.test(a.kcal + a.p + a.c + a.f), `${T} ${where}: nessuna somma dei giorni`, a);
    };
    await chk('Statistiche');
    const setG = async g => { await p.evaluate(g => [...document.querySelectorAll(`[data-gran="${g}"]`)].find(x => x.getClientRects().length).click(), g); await p.waitForTimeout(400); };
    for (const g of ['week', 'month']) { await setG(g); const a = await p.evaluate(read);
      ok(/ 1\.139 kcal media al giorno/.test(a.kcal) && /totale 5\.696 kcal in 5 giorni/.test(a.kcal), `${T}: a ${g === 'week' ? 'settimane' : 'mesi'} media al giorno e totale scritto a parte`, a.kcal); }
    await setG('day');
    // barra di oggi e barra di un giorno vuoto
    const tap = async i => { const bx = await p.evaluate(i => { const L = [...document.querySelectorAll('.stBars[data-m="kcal"]')].find(x => x.getClientRects().length); L.scrollIntoView({ block: 'center' }); const r = L.getBoundingClientRect(), n = L.querySelectorAll('i').length; return { x: r.left + r.width * (n - i - .5) / n, y: r.top + r.height * .6 }; }, i); await p.waitForTimeout(250); await p.mouse.click(bx.x, bx.y); await p.waitForTimeout(500); return (await p.evaluate(read)).kcal; };
    let t = await tap(1); ok(/: 911 kcal/.test(t), `${T}: tocco su ieri, valore del giorno`, t);
    t = await tap(3); ok(/nessun dato/.test(t), `${T}: giorno con pasti senza calorie, «nessun dato»`, t);
    // vista sotto il Diario
    await p.evaluate(r => { if (r === 'pro') COACHAPP.open('00000000-0000-4000-8000-000000000100', 'diario'); else location.hash = '#nutrizione'; }, role); await p.waitForTimeout(2000);
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(q => /^\W*Diario/.test(q.textContent.trim()) && q.getClientRects().length); if (x) x.click(); }); await p.waitForTimeout(2500);
    const vis = await p.evaluate(() => { const e = [...document.querySelectorAll('#dyStats')].find(x => x.getClientRects().length); if (e) e.scrollIntoView(); return !!e; });
    ok(vis, `${T}: riquadro Andamento sotto il Diario presente`);
    if (vis) { await shut(); await chk('Diario'); ok(/oggi finora 200 kcal/.test((await p.evaluate(read)).kcal), `${T}: valore di oggi scritto a parte`); await p.waitForTimeout(400); await p.screenshot({ path: `tools/screens/out/mediagiorno-${role}-${w}.png` }); await setG('week'); await p.waitForTimeout(300); await p.screenshot({ path: `tools/screens/out/mediagiorno-sett-${role}-${w}.png` });
      const ov = await p.evaluate(() => [...document.querySelectorAll('#dyStats .stCh')].filter(c => c.scrollWidth > c.clientWidth + 1).length); ok(!ov, `${T}: riquadri senza testo che esce`, ov); }
    ok(!errs.length, `${T}: nessun errore in pagina`, errs); await p.close();
  };
  await Promise.all([run('client', 390, 844), run('client', 1440, 900), run('pro', 390, 844), run('pro', 1440, 900)]);
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto ok'); process.exit(fail ? 1 : 0);
})();
