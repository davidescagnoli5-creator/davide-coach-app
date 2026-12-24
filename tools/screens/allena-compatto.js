// r297al (Davide 24/12): Allenamento del coach fluido su telefono ed elenco compatto.
// Righe chiuse di default con numero (F9), tipo di programmazione e date; dettagli solo al tocco; niente lavoro a vuoto a pagina ferma.
const { serve, page } = require('./mock');
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const D = 864e5, mon = n => { const d = new Date(Date.now() + n * 7 * D); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const extra = (role, { PRO, CL }) => {
  const EX = Array.from({ length: 300 }, (_, i) => ({ id: i + 1, name: 'Esercizio numero ' + (i + 1), muscle: 'Petto', pro_id: PRO, notes: 'Tecnica' })), W = []; let id = 100;
  const add = (c, prog, start, wk, st, named) => { for (let j = 0; j < 5; j++) W.push({ id: id++, client_id: CL(c), pro_id: PRO, name: named || 'Giorno ' + (j + 1), note: '', weeks: wk, start_date: start, pos: j, archived: !!st, created_at: new Date(Date.now() - 3 * D).toISOString(),
    items: Array.from({ length: 7 }, (_, k) => ({ ex: ((id * 7 + k) % 300) + 1, sets: 4, reps: '8-10', rest: 90, rpe: 8, load: 40, weeks: Array.from({ length: wk }, (_, q) => ({ sets: 4, reps: '8-10', load: 40 + q, rpe: 8 })) })), cycle: { ...(st ? { st, by: 'ai' } : {}), prog } }); };
  add(0, 'Ondulata Giornaliera - UOMO - Avanzato - 5xweek - ' + 'Alessandra Pilloni - 2027', mon(0), 52, 'draft');
  for (let f = 7; f < 16; f++) add(0, `F${f} · Blocco di Accumulo & Ricondizionamento (Focus Spalle) - UOMO - Avanzato - 5xweek + Corsa | Alessandra Pilloni - 2027`, mon(4 + (f - 7) * 6), 6, 'draft');
  add(1, 'UOMO - 4xweek - Blocco di Accumulo', mon(-3), 6); add(1, 'Realizzazione - UOMO - Avanzato', mon(3), 4);
  return { exercises: EX, workouts: W };
};
(async () => {
  const srv = await serve(8900 + Math.floor(Math.random() * 90)), o = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  const S = n => process.env.SHOT ? p.screenshot({ path: process.env.SHOT + n + '.png' }) : 0;
  const p = await page(b, { role: 'pro', w: 393, h: 852, mobile: true, extra }), CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
  await p.addInitScript(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => __lt.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); });
  await p.goto(o + '/#allenamento'); await p.waitForFunction(() => window.trainOpen && document.querySelector('#tr .tr-tabs')); await p.waitForTimeout(2500);
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.evaluate(id => { __lt.length = 0; trainOpen(id); }, CL(0)); await p.waitForSelector('#trTree .cyC1'); await p.waitForTimeout(2500);
  let r = await p.evaluate(() => ({ lt: __lt.slice(), rows: [...document.querySelectorAll('#trTree>details.cyC1')].map(d => ({ o: d.open, h: Math.round(d.getBoundingClientRect().height), f: d.querySelector('.cyF1').textContent, t: d.querySelector('summary b').textContent, s: d.querySelector('summary small').textContent })), n: document.querySelectorAll('#trTree *').length, ses: document.querySelectorAll('#trTree .cyS').length, ov: document.documentElement.scrollWidth - innerWidth }));
  ok(r.rows.length === 10, 'dieci programmi in elenco', r.rows.length);
  ok(r.rows.every(x => !x.o) && r.ses === 0, 'tutto chiuso, nessuna seduta disegnata', r.ses);
  ok(r.rows.every(x => x.h <= 64), 'ogni riga è bassa (max 64 px)', r.rows.map(x => x.h));
  ok(r.rows[0].t === 'Ondulata Giornaliera', 'del nome resta il tipo di programmazione', r.rows[0]);
  ok(r.rows[1].f === 'F7' && r.rows[9].f === 'F15' && /Accumulo/.test(r.rows[1].t) && !/Pilloni|UOMO|week/.test(r.rows[1].t), 'numero F7…F15 e titolo breve', r.rows[1]);
  ok(r.rows.every(x => /\d+ \w+.*→/.test(x.s)), 'data prevista in ogni riga', r.rows[0].s);
  ok(r.n < 400 && r.ov <= 0, 'pagina leggera e senza sbordi', [r.n, r.ov]);
  ok(Math.max(0, ...r.lt) < 900, 'aprendo l\'elenco nessun blocco lungo (telefono 4× più lento)', r.lt);
  await S('chiuso');
  // a pagina ferma niente lavoro continuo
  await p.evaluate(() => { __lt.length = 0; }); await p.waitForTimeout(6000);
  r = await p.evaluate(() => __lt.reduce((a, x) => a + x, 0)); ok(r < 400, 'a pagina ferma nessun lavoro continuo', r);
  // programma da 52 settimane: apertura
  await p.evaluate(() => { __lt.length = 0; }); await p.locator('#trTree .cyC1>summary b').first().tap(); await p.waitForTimeout(1500);
  r = await p.evaluate(() => { const d = document.querySelector('#trTree .cyC1'); return { o: d.open, mi: d.querySelectorAll('.cyMi').length, mo: d.querySelectorAll('.cyMi[open]').length, full: d.querySelector('.cyFn').textContent, bar: !!d.querySelector('[data-gps$="|send"]') && !!d.querySelector('[data-gps$="|ok"]'), act: !!d.querySelector('[data-gadd]') && d.querySelectorAll('[data-gimp]').length === 2 && !!d.querySelector('[data-gren]'), gf: !!d.querySelector('[data-gfull]'), chip: !!d.querySelector('.pcChip'), lt: Math.max(0, ...__lt) }; });
  ok(r.o && r.mi === 52 && r.mo === 0, 'al tocco 52 microcicli, tutti chiusi', r);
  ok(/Alessandra Pilloni - 2027/.test(r.full) && r.bar && r.act && r.gf && r.chip, 'dentro ci sono nome intero, Approva, Invia, categoria e tutti i comandi', r);
  ok(r.lt < 900, 'apertura senza blocchi', r.lt);
  await S('programma');
  await p.locator('#trTree .cyMi>summary').first().tap(); await p.waitForTimeout(700);
  r = await p.evaluate(() => ({ n: document.querySelectorAll('#trTree .cyMi[open] .cyS').length, hid: [...document.querySelectorAll('#trTree .cySe')].every(x => x.hidden) }));
  ok(r.n === 5 && r.hid, 'microciclo aperto: cinque sedute col solo nome', r);
  await p.locator('#trTree .cySx').first().tap(); await p.waitForTimeout(300);
  r = await p.evaluate(() => { const x = document.querySelector('#trTree .cySe'); return { v: !x.hidden && x.offsetHeight > 40, t: x.textContent }; }); ok(r.v && /4×8-10/.test(r.t), 'la freccia mostra gli esercizi con serie e ripetizioni', r);
  await S('seduta');
  await p.evaluate(() => { document.querySelector('[data-tab="plans"]').click(); }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelector('#trTree .cyC1').open && document.querySelectorAll('#trTree .cyMi[open] .cyS').length === 5 && !document.querySelector('#trTree .cySe').hidden), 'dopo un ridisegno resta aperto quello che era aperto');
  await p.locator('#trTree .cyS').first().tap(); await p.waitForSelector('.tr-ov'); ok(true, 'il tocco sulla seduta apre la scheda');
  await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(x => x.remove()));
  // cliente senza numeri scritti: F1, F2 in ordine di data
  await p.evaluate(id => trainOpen(id), CL(1)); await p.waitForTimeout(1500);
  r = await p.evaluate(() => [...document.querySelectorAll('#trTree .cyC1')].map(d => d.querySelector('.cyF1').textContent + ' ' + d.querySelector('summary b').textContent + (d.open ? ' aperto' : '')));
  ok(r.join() === 'F1 Blocco di Accumulo,F2 Realizzazione', 'senza numero nel nome: F1, F2 per data di inizio', r);
  await p.evaluate(() => document.querySelector('[data-tab="all"]').click()); await p.waitForSelector('[data-pcopen]'); await p.waitForTimeout(500); await S('tutti');
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-pcopen] b')].some(x => /^F15 Blocco di Accumulo/.test(x.textContent.trim()))), '«Tutti i programmi»: numero e titolo breve');
  ok(!(p._errs || []).length, 'nessun errore JavaScript', p._errs);
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR ' + e.message); process.exit(1); });
