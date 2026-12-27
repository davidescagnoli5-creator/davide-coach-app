// Scheda «Da fare» che si apriva già tutta spuntata (Mirko 27/12, «Correggi» di Davide): la bozza di una volta mai chiusa si mette da parte
// senza perderla, e lo scorrimento laterale non cambia settimana a metà allenamento. Supabase finto. node tools/screens/spunte-vecchie.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out', H = 36e5;
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const START = ymd(new Date(Date.now() - 6 * 24 * H)); // settimana 1 di 6, come Mirko
const wks = s => [3, 3, 4, 4, 4, 2].map(n => ({ sets: Math.min(n, s + 1), reps: '8-12', load: '', rpe: '', rest: 60 }));
const W = (id, name) => ({ id, client_id: CL0, pro_id: PRO, name, pos: id, weeks: 6, start_date: START, archived: false, created_at: new Date().toISOString(), items: [1, 2].map(ex => ({ ex, sets: 3, reps: '8-12', rest: 60, weeks: wks(3) })) });
const WK = [W(71, 'A · Spinta'), W(72, 'B · Gambe'), W(73, 'C · Tirata')];
const LOGS = [1, 2, 3, 4].map(i => ({ id: 600 + i, client_id: CL0, pro_id: PRO, workout_id: 9, name: 'Vecchio', done_at: new Date(Date.now() - (20 + i) * 24 * H).toISOString(), data: [{ ex: 1, sets: [{ load: 40, reps: 8, done: true }, { load: 40, reps: 8, done: true }] }] }));
const draft = (done, x) => ({ items: [1, 2].map(ex => ({ ex, swapped: false, note: ex === 1 ? 'gambe alte' : '', sets: [0, 1, 2].map(j => ({ load: 10, reps: '12', done: (ex - 1) * 3 + j < done })) })), feeling: 0, feelings: [], note: '', ...x });
const key = (id, w = 0) => `trDraft:${CL0}:${id}:w${w}`;
const swipe = (p, sel, dx) => p.evaluate(([sel, dx]) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(), y = r.top + 5; const t = x => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
  el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(200)], changedTouches: [t(200)] })); el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(200 + dx)] })); }, [sel, dx]);
async function run(b, origin, w) {
  const T = w + ': ', p = await page(b, { role: 'client', w, h: 844, mobile: w < 900, extra: () => ({ messages: [], workouts: WK, workout_logs: LOGS, exercise_notes: [] }) }); p.setDefaultTimeout(9000);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); const post = []; let boom = 1;
  await p.route(/supabase\.co\/rest\/v1\/workout_logs/, async r => { const q = r.request(); if (q.method() !== 'POST') return r.fallback(); if (boom) { boom = 0; return r.fulfill({ status: 500, json: { message: 'server occupato' } }); } const o = Object.assign({ id: 900 + post.length }, JSON.parse(q.postData())); post.push(o); return r.fulfill({ status: 201, json: o }); });
  const at = Date.now() - 50 * H;
  await p.addInitScript(d => { if (!sessionStorage.getItem('seme')) { sessionStorage.setItem('seme', '1'); Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); } },
    { [key(71)]: draft(6), [key(72)]: draft(4, { t: at }), [key(73)]: draft(2, { t: Date.now() - H }) });
  await p.goto(`${origin}/#allenamento`); await p.waitForSelector('#trTree .cyNs'); await p.waitForTimeout(700);
  const olds = p.locator('#tr [data-old]'), num = () => p.locator('#tr .tr-tiles').innerText(), open = i => p.locator('#trTree .cyNs').nth(i).click(), week = () => p.locator('#tr .wkbar b').innerText();
  ok(await olds.count() === 2, T + 'elenco: i due allenamenti mai registrati sono in vista', await olds.count());
  await p.screenshot({ path: `${OUT}/sv-elenco-${w}.png` });
  await open(0); await p.waitForSelector('#tr .tr-tiles');
  ok(/0\/3 serie/.test(await num()) && !/[1-3]\/3 serie/.test(await num()) && await p.locator('#tr .tr-tile.ok').count() === 0, T + 'la scheda «Da fare» si apre senza spunte', await num());
  ok(await olds.count() === 1 && /6 serie spuntate su 6/.test(await olds.first().innerText()), T + 'le serie della volta prima sono conservate nel riquadro');
  await p.screenshot({ path: `${OUT}/sv-scheda-${w}.png` });
  // scorrimento laterale
  await swipe(p, '#tr .tr-tiles', -150); ok(/Settimana 2/.test(await week()), T + 'scheda non cominciata: lo scorrimento cambia ancora settimana', await week());
  await swipe(p, '#tr .tr-tiles', 150); await p.locator('#tr [data-ek="0"]').click(); await swipe(p, '#tr .tr-ex:not([hidden]) .tr-hist-track', -150);
  ok(/Settimana 1/.test(await week()), T + 'scorrendo lo Storico esercizio la settimana resta quella', await week());
  await p.locator('#tr .tr-ex:not([hidden]) [data-done]').first().click(); await p.locator('#trAll').click(); await swipe(p, '#tr .tr-tiles', -150);
  ok(/Settimana 1/.test(await week()) && /1\/3 serie/.test(await num()), T + 'allenamento cominciato: lo scorrimento non cambia settimana', await week());
  await swipe(p, '#tr .wkbar', -150); ok(/Settimana 2/.test(await week()), T + 'sulla barra delle settimane si cambia sempre'); await p.locator('#tr .wkbar [data-d="-1"]').click();
  // registra quello vecchio: serve il giorno, un errore non perde niente
  const reg = olds.first().locator('[data-oldreg]'); await reg.click(); await p.waitForTimeout(200); ok(!post.length && await olds.count() === 1, T + 'senza giorno non si registra');
  const day = ymd(new Date(Date.now() - 5 * 24 * H)); await olds.first().locator('[data-oldd]').fill(day); await reg.click(); await p.waitForTimeout(500);
  ok(!post.length && await olds.count() === 1, T + 'errore del server: le serie restano'); await olds.first().locator('[data-oldd]').fill(day); await reg.click(); await p.waitForFunction(() => !document.querySelector('#tr [data-old]'));
  const o = post[0] || { data: [] }; ok(post.length === 1 && o.workout_id === 71 && ymd(new Date(o.done_at)) === day && /sett\. 1$/.test(o.name) && o.data.flatMap(x => x.sets).filter(s => s.done).length === 6 && o.data[0].note === 'gambe alte', T + 'registrato nel giorno giusto con serie e nota', o);
  ok(/1\/3 serie/.test(await num()), T + 'l\'allenamento di oggi non si tocca');
  // recente: resta; ferma da 2 giorni: si riprende
  await p.locator('#trBack').click(); await open(2); await p.waitForSelector('#tr .tr-tiles'); ok(/2\/3 serie/.test(await num()), T + 'bozza di un\'ora fa: si continua da dov\'era', await num());
  await p.locator('#trBack').click(); await olds.first().locator('[data-oldres]').click(); await p.waitForSelector('#tr .tr-tiles'); ok(/3\/3 serie/.test(await num()) && /1\/3 serie/.test(await num()) && await olds.count() === 0, T + '«Riprendi da lì» riporta le serie', await num());
  await p.reload(); await p.waitForSelector('#tr .tr-tiles'); ok(/3\/3 serie/.test(await num()), T + 'ripresa: resta anche dopo una ricarica');
  // «Nascondi» non cancella
  await p.evaluate(([k, v]) => { sessionStorage.removeItem('trOpen'); localStorage.setItem(k, JSON.stringify(v)); }, [key(71, 1), draft(6, { t: at })]); await p.reload(); await p.waitForSelector('#trTree .cyNs'); await olds.first().locator('[data-oldhide]').click();
  ok(await olds.count() === 0 && await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('trOld:')).length) === 1, T + '«Nascondi» toglie il riquadro, i dati restano');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), T + 'niente scorrimento laterale'); ok(!errs.length, T + 'nessun errore JS', errs); await p.context().close();
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(9400 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const w of [390, 820]) try { await run(b, origin, w); } catch (e) { ok(false, w + ': eccezione ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
