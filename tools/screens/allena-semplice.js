// Allenamento del cliente semplice (richiesta Davide 19/12): in vista solo l'allenamento da svolgere, senza il titolo lungo
// del programma; al tocco si apre la seduta con gli esercizi; programmi precedenti (archiviati o conclusi) in un archivio chiuso.
// node tools/screens/allena-semplice.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x !== undefined && !c ? ' → ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); if (!c) bad++; };
const dd = (base, d) => { const x = new Date(base + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const it = ex => ({ ex, sets: 3, reps: '8-12', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const ts = new Date().toISOString(), LONG = 'Blocco di Intensificazione - Avanzato 1 - UOMO - 4×week - Focus Petto, Spalle e Addome';
const W = (id, name, start, weeks, ex, extra) => ({ id, client_id: CL0, pro_id: PRO, name, note: '', pos: id, weeks, start_date: start, created_at: ts, updated_at: ts, items: ex.map(it), archived: false, ...extra });
const WKS = [
  W(80, LONG + ' · Upper 1', dd(mon, -7), 4, [1, 2, 3, 4]), W(81, LONG + ' · Lower 1', dd(mon, -7), 4, [2, 1]), W(82, LONG + ' · Upper 2', dd(mon, -7), 4, [3, 4]), // in corso, settimana 2 di 4
  W(60, 'Fase di Accumulo Vecchia · Full body A', dd(mon, -63), 6, [1, 2]),                     // concluso ma non archiviato → archivio
  W(50, 'Ipertrofia Antica · Giorno A', dd(mon, -120), 4, [1], { archived: true, cycle: { st: 'arch' } }), // archiviato
  W(90, 'Blocco Futuro di Realizzazione · Giorno A', dd(mon, 21), 3, [1, 2])                    // in arrivo
];
const EXS = [{ id: 1, name: 'Squat', cat: 'Gambe' }, { id: 2, name: 'Panca piana', cat: 'Petto' }, { id: 3, name: 'Trazioni', cat: 'Schiena' }, { id: 4, name: 'Military press', cat: 'Spalle' }];
const LOGS = [{ id: 700, client_id: CL0, pro_id: PRO, workout_id: 80, name: 'Upper 1', done_at: new Date(mon + 'T09:00:00').toISOString(), data: [{ ex: 1, sets: [{ load: 80, reps: 8, done: true }] }] }];
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob, tag] of [[390, 844, true, 'tel'], [820, 1180, true, 'tablet'], [1440, 900, false, 'pc']]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra: () => ({ exercises: EXS, messages: [], workouts: WKS, workout_logs: LOGS }) });
    const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.goto(`${origin}/#allenamento`); await p.waitForSelector('#trTree .cyNow', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
    const now = p.locator('#trTree details.cyNow');
    chk(tag + ' una sola scheda «Allenamento da svolgere», aperta', await now.count() === 1 && await now.evaluate(d => d.open) && (await now.locator(':scope > summary b').textContent()) === 'Allenamento da svolgere');
    const vis = await p.locator('#trTree').innerText();
    chk(tag + ' niente titolo lungo del programma in vista', !/Blocco di Intensificazione|Avanzato 1|4×week/.test(vis), vis.slice(0, 160));
    chk(tag + ' settimana in corso indicata', /Settimana 2 di 4/.test(await now.locator(':scope > summary small').textContent()));
    const ses = await now.locator(':scope > .in > .cyNs').allInnerTexts();
    chk(tag + ' le 3 sedute della settimana, nome corto', ses.length === 3 && /^✓\s*Upper 1/.test(ses[0]) && /Lower 1/.test(ses[1]), ses.join(' | '));
    chk(tag + ' fatta segnata, la prossima «Da fare»', /Fatto/.test(ses[0]) && /Da fare/.test(ses[1]) && await now.locator('.cyNs.nx').count() === 1);
    chk(tag + ' altre settimane chiuse e non renderizzate (lazy)', await now.locator('details.cyOth').count() === 1 && !(await now.locator('details.cyOth').evaluate(d => d.open)) && await now.locator('details.cyOth .cyMi').count() === 0);
    chk(tag + ' programmi passati e futuri non in vista', !/Vecchia|Antica|Futuro/.test(vis));
    const arc = p.locator('details.trArch');
    chk(tag + ' archivio chiuso con 2 programmi precedenti', await arc.count() === 1 && !(await arc.evaluate(d => d.open)) && /2 programmi precedenti/.test(await arc.locator(':scope > summary').innerText()));
    const fut = p.locator('#trTree details.trMore');
    chk(tag + ' «In arrivo» chiuso col programma futuro', await fut.count() === 1 && !(await fut.evaluate(d => d.open)));
    // nessuna scritta che esce dallo schermo
    const out = await p.evaluate(() => [...document.querySelectorAll('#trTree .cyNow *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.className).slice(0, 5));
    chk(tag + ' niente fuori schermo', !out.length, out);
    await p.screenshot({ path: `${OUT}/allena-semplice-${tag}.png` });
    // archivio: un clic lo apre
    await arc.locator(':scope > summary').click(); await p.waitForTimeout(300);
    const at = await arc.innerText(); chk(tag + ' archivio aperto: i due vecchi programmi', /Vecchia/.test(at) && /Antica/.test(at), at.slice(0, 200));
    await p.screenshot({ path: `${OUT}/allena-semplice-${tag}-archivio.png`, fullPage: true });
    await arc.locator(':scope > summary').click();
    // tocco sulla seduta → esercizi
    await now.locator('.cyNs.nx').click(); await p.waitForTimeout(900);
    const tiles = await p.locator('.tr-tile').count();
    chk(tag + ' tocco sulla seduta: si aprono i suoi esercizi', tiles === 2, tiles);
    await p.screenshot({ path: `${OUT}/allena-semplice-${tag}-seduta.png` });
    chk(tag + ' nessun errore JS', !errs.length, errs.join(' | '));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? `\n${bad} controlli NON superati` : '\nTutto ok'); process.exit(bad ? 1 : 0); })();
