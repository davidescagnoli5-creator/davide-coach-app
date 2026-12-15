// Da fare e completati: cliente (Oggi) e coach (Dashboard + scheda cliente) con dati finti. node tools/screens/compiti.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const PRO = '00000000-0000-4000-8000-000000000001', CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const D = k => { const d = new Date(); d.setDate(d.getDate() - k); return d; };
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); })(), monPrev = (() => { const d = new Date(mon + 'T12:00:00'); d.setDate(d.getDate() - 7); return ymd(d); })();
const extra = () => ({
  form_assign: [
    { id: 1, client_id: CL(0), pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', status: 'done', created_at: D(20).toISOString(), done_at: D(18).toISOString(), seen_at: D(17).toISOString(), questions: [] },
    { id: 2, client_id: CL(0), pro_id: PRO, title: 'Screening del profilo alimentare', kind: 'profilo_alim', status: 'done', created_at: D(10).toISOString(), done_at: D(9).toISOString(), questions: [] },
    { id: 3, client_id: CL(0), pro_id: PRO, title: 'Check-in', kind: 'check', status: 'todo', period_key: 'W:' + monPrev, cadence: 'weekly', created_at: D(8).toISOString(), questions: [] },
    { id: 4, client_id: CL(0), pro_id: PRO, title: 'Check-in', kind: 'check', status: 'todo', period_key: 'W:' + mon, cadence: 'weekly', created_at: D(1).toISOString(), questions: [] },
    { id: 5, client_id: CL(1), pro_id: PRO, title: 'Feedback di fine percorso', kind: 'questionario', status: 'todo', due_date: ymd(D(2)), created_at: D(6).toISOString(), questions: [] },
    { id: 6, client_id: CL(1), pro_id: PRO, title: 'Check-in', kind: 'check', status: 'done', period_key: 'W:' + mon, cadence: 'weekly', created_at: D(1).toISOString(), done_at: D(0).toISOString(), questions: [] }
  ],
  workouts: [0, 1, 2].map(i => ({ id: 50 + i, client_id: CL(0), pro_id: PRO, name: 'Allenamento ' + 'ABC'[i], items: [], weeks: 4, start_date: mon, pos: i, archived: false }))
    .concat([{ id: 60, client_id: CL(1), pro_id: PRO, name: 'Full body', items: [], weeks: 1, start_date: null, pos: 0, archived: false }]),
  workout_logs: [{ id: 70, client_id: CL(0), pro_id: PRO, workout_id: 50, name: 'Allenamento A', done_at: new Date().toISOString(), feeling: 4, data: [] }],
  food_diary: [0, 1, 3].map(k => ({ id: 80 + k, client_id: CL(0), pro_id: PRO, day: ymd(D(k)), meal: 'Pranzo', name: 'Riso', kcal: 300 }))
});
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra });
    await p.goto(`http://localhost:${port}/#oggi`); await p.waitForSelector('#cmpBox:not([hidden]) .cm-sum', { timeout: 15000 }).catch(() => {});
    await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(600);
    const t = await p.evaluate(() => ({ sum: document.querySelector('#cmpBox .cm-sum')?.innerText, g: [...document.querySelectorAll('#cmpBox details summary')].map(s => s.innerText.replace(/\s+/g, ' ')), tile: [...document.querySelectorAll('#hmBox .hm-t')].map(x => x.innerText.replace(/\s+/g, ' ')).filter(x => /Questionari|Check-in/.test(x)) }));
    console.log(w, JSON.stringify(t));
    chk('cliente ' + w + ': riquadro presente', !!t.sum);
    chk('cliente ' + w + ': questionari 0 da fare (vecchio check-in escluso)', t.g.some(x => /Questionari.*0 da fare · 2 completati/.test(x)));
    chk('cliente ' + w + ': check-in in corso da compilare', t.g.some(x => /Check-in.*da compilare/.test(x)));
    chk('cliente ' + w + ': allenamenti 1 di 3', t.g.some(x => /1 di 3 fatti/.test(x)));
    chk('cliente ' + w + ': tile Questionari senza numero', t.tile.some(x => /Questionari Niente da compilare$/.test(x.trim())));
    await p.evaluate(() => document.getElementById('cmpBox').scrollIntoView()); await p.screenshot({ path: `${OUT}/compiti-cliente-${w}.png`, fullPage: false });
    if (p._errs) console.log('errori', p._errs);
    await p.close();
  }
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra });
    await p.goto(`http://localhost:${port}/#dashboard`); await p.waitForSelector('#caCmpAll table', { timeout: 15000 }).catch(() => {});
    await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(600);
    const rows = await p.evaluate(() => ['Alessandra Pilloni', 'Alessandro Tavella'].map(n => ([...document.querySelectorAll('#caCmpAll tr[data-c]')].find(r => r.innerText.startsWith(n)) || {}).innerText || '').map(x => x.replace(/\s+/g, ' ')));
    console.log(w, JSON.stringify(rows));
    chk('coach ' + w + ': tabella compiti', rows.length >= 2 && /1 \/ 3/.test(rows[0]) && /Da compilare/.test(rows[0]) && /1 da fare/.test(rows[1]) && /Compilato/.test(rows[1]));
    await p.evaluate(() => document.getElementById('caCmpAll').scrollIntoView()); await p.screenshot({ path: `${OUT}/compiti-coach-dash-${w}.png` });
    await p.click('[data-cmfl="todo"]'); await p.waitForTimeout(200);
    const n = await p.locator('#caCmpAll tr[data-c]').count(); chk('coach ' + w + ': filtro con cose da fare', n === 2, n);
    await p.click('#caCmpAll tr[data-c]:has-text("Alessandra Pilloni")'); await p.waitForSelector('#caCmp .cm-sum', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
    const s = await p.evaluate(() => document.querySelector('#caCmp')?.textContent.replace(/\s+/g, ' ').slice(0, 400));
    console.log(w, s);
    chk('coach ' + w + ': scheda cliente con compiti', /Da fare e completati/.test(s || '') && /da leggere/i.test(s || ''));
    await p.evaluate(() => document.getElementById('caCmp').scrollIntoView()); await p.screenshot({ path: `${OUT}/compiti-coach-scheda-${w}.png` });
    if (p._errs) console.log('errori', p._errs);
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0); })();
