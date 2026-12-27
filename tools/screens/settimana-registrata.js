// Davide 27/12 (caso Mirko, sedute della settimana 1 finite in «sett. 6»): la settimana registrata è quella del calendario, mai cambiata da uno
// scorrimento, dall'app lasciata aperta o dalla mezzanotte. Supabase finto. node tools/screens/settimana-registrata.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out', DAY = 864e5;
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const noon = new Date(); noon.setHours(12, 0, 0, 0); const back = n => ymd(new Date(+noon - n * DAY));
const wks = [3, 3, 4, 4, 4, 2].map(n => ({ sets: n, reps: '8-12', load: '', rpe: '', rest: 0 }));
const W = (id, name, start) => ({ id, client_id: CL, pro_id: PRO, name, pos: id, weeks: 6, start_date: start, archived: false, created_at: new Date().toISOString(), items: [1, 2].map(ex => ({ ex, sets: 3, reps: '8-12', rest: 0, weeks: wks })) });
const draft = (n, x) => ({ items: [1, 2].map(ex => ({ ex, swapped: false, note: '', sets: Array.from({ length: n }, () => ({ load: 10, reps: '12', done: true })) })), feeling: 0, feelings: [], note: '', ...x });
const key = (id, w) => `trDraft:${CL}:${id}:w${w}`;
const swipe = (p, sel, dx) => p.evaluate(([sel, dx]) => { const el = document.querySelector(sel), y = el.getBoundingClientRect().top + 5, t = x => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
  el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(300)], changedTouches: [t(300)] })); el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(300 + dx)] })); }, [sel, dx]);
async function open(b, origin, w, start, seed) {
  const p = await page(b, { role: 'client', w, h: 844, mobile: w < 900, extra: () => ({ messages: [], workouts: [W(71, 'A · Spinta', start), W(72, 'B · Gambe', start)], workout_logs: [], exercise_notes: [] }) }); p.setDefaultTimeout(9000);
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept()); p.post = [];
  await p.route(/supabase\.co\/rest\/v1\/workout_logs/, r => { const q = r.request(); if (q.method() !== 'POST') return r.fallback(); const o = Object.assign({ id: 900 + p.post.length, done_at: new Date().toISOString() }, JSON.parse(q.postData())); p.post.push(o); return r.fulfill({ status: 201, json: o }); });
  // orologio spostabile: __off millisecondi in avanti
  await p.addInitScript(d => { const R = Date, N = R.now.bind(R); window.__off = +sessionStorage.getItem('off') || 0; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(N() + window.__off); } static now() { return N() + window.__off; } };
    if (!sessionStorage.getItem('seme')) { sessionStorage.setItem('seme', '1'); Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); } }, seed || {});
  await p.goto(`${origin}/#allenamento`); await p.waitForSelector('#trTree .cyNs'); await p.waitForTimeout(700);
  p.go = async i => { await p.locator('#trTree .cyNs').nth(i).click(); await p.waitForSelector('#tr .tr-tiles'); }; p.week = () => p.locator('#tr .wkbar b').innerText(); p.ask = p.locator('.tr-ov [data-wka]');
  p.tick = async () => { await p.locator('#tr [data-ek="0"]').click(); await p.locator('#tr .tr-ex:not([hidden]) [data-done]').first().click(); await p.waitForTimeout(250); };
  p.end = async () => { if (await p.locator('#trAll').count()) await p.locator('#trAll').click(); await p.locator('#trEnd').click(); await p.waitForTimeout(400); };
  return p;
}
async function run(b, origin, w) {
  const T = w + ': '; let p = await open(b, origin, w, back(3));
  // 1. come Mirko: cinque scorrimenti fino alla 6, poi spunta
  await p.go(0); for (let i = 0; i < 5; i++) await swipe(p, '#tr .tr-tiles', -150); ok(/Settimana 6/.test(await p.week()), T + 'scorrendo si guarda la settimana 6', await p.week());
  await p.tick(); ok(await p.ask.count() === 2 && /Oggi sei alla settimana 1/.test(await p.locator('.tr-ov').innerText()), T + 'prima serie nella settimana sbagliata: chiede quale'); await p.screenshot({ path: `${OUT}/sett-chiede-${w}.png` });
  ok(await p.evaluate(() => { const r = document.querySelector('.tr-ov .tr-bx').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }), T + 'la domanda sta nello schermo');
  await p.locator('.tr-ov').click({ position: { x: 6, y: 180 } }); await p.waitForTimeout(300); ok(await p.ask.count() === 0 && await p.locator('#tr [data-done].on').count() === 0, T + 'chiusa senza scegliere: nessuna serie segnata');
  await p.locator('#tr .tr-ex:not([hidden]) [data-done]').first().click(); await p.ask.first().click(); await p.waitForTimeout(300); ok(/Settimana 1/.test(await p.week()), T + 'torna alla settimana 1', await p.week());
  await p.locator('#tr .tr-ex:not([hidden]) [data-done]').first().click(); await p.waitForTimeout(250); ok(await p.ask.count() === 0, T + 'settimana giusta: nessuna domanda'); await p.end();
  ok(p.post.length === 1 && /sett\. 1$/.test(p.post[0].name) && p.post[0].data[0].sets.length === 3, T + 'registrata nella settimana 1, con le sue 3 serie', p.post);
  // 2. settimana scelta apposta
  await p.waitForSelector('#trTree .cyNs'); await p.go(1); await p.locator('#tr .wkbar [data-d="1"]').click(); await p.locator('#tr [data-sess-start]').click(); await p.ask.nth(1).click(); await p.waitForTimeout(400);
  await p.locator('#tr .tr-ex:not([hidden]) [data-done]').first().click(); await p.waitForTimeout(900); await p.end(); ok(await p.ask.count() === 0 && p.post.length === 2 && /sett\. 2$/.test(p.post[1].name), T + 'settimana scelta apposta: resta e non richiede', p.post.map(x => x.name));
  // 3. scorrimento e ritorno: alla riapertura si riparte da oggi
  await p.waitForSelector('#trTree .cyNs'); await p.go(0); await swipe(p, '#tr .tr-tiles', -150); await p.locator('#trBack').click(); await p.go(0); ok(/Settimana 1/.test(await p.week()), T + 'riaperta la scheda, si è di nuovo a oggi', await p.week());
  ok(!p.errs.length, T + 'nessun errore JS', p.errs); await p.context().close();
  // 4. bozza già iniziata nella settimana sbagliata prima dell'aggiornamento
  p = await open(b, origin, w, back(3), { [key(71, 5)]: draft(2, { t: Date.now() - 6e5 }) }); await p.go(0); ok(/Settimana 6/.test(await p.week()) && await p.locator('#tr .tr-tile.ok').count() === 2, T + 'bozza iniziata altrove: si ritrova', await p.week());
  await p.end(); ok(await p.ask.count() === 2 && !p.post.length, T + 'prima di registrare chiede la settimana'); await p.ask.first().click(); await p.waitForTimeout(500); ok(p.post.length === 1 && /sett\. 1$/.test(p.post[0].name) && p.post[0].data.flatMap(x => x.sets).filter(s => s.done).length === 4, T + 'registrata come settimana 1 con tutte le serie', p.post); await p.context().close();
  // 5. mezzanotte tra la settimana 1 e la 2, anche ricaricando
  p = await open(b, origin, w, back(6)); await p.go(0); await p.tick(); ok(/Settimana 1/.test(await p.week()), T + 'ultimo giorno della settimana 1');
  const jump = async () => p.evaluate(() => { const n = new Date(); n.setHours(24, 10, 0, 0); window.__off += n - Date.now(); sessionStorage.setItem('off', window.__off); });
  // la bozza deve essere recente rispetto alla mezzanotte: si porta l'ultimo tocco a poco prima
  await jump(); await p.evaluate(k => { const S = JSON.parse(localStorage.getItem(k)); S.t = Date.now() - 12e5; S.t0 = S.t; localStorage.setItem(k, JSON.stringify(S)); }, key(71, 0));
  await p.reload(); await p.waitForSelector('#tr .tr-tiles, #tr .tr-ex'); await p.waitForTimeout(500); ok(/Settimana 1/.test(await p.week()) && await p.locator('#tr [data-done].on').count() === 1, T + 'dopo mezzanotte l\'allenamento iniziato è ancora lì', await p.week()); ok(await p.locator('.tr-wkoff').count() === 0, T + 'nessun avviso di settimana sbagliata');
  await p.end(); ok(await p.ask.count() === 0 && p.post.length === 1 && /sett\. 1$/.test(p.post[0].name), T + 'registrato nella settimana in cui è cominciato', p.post.map(x => x.name));
  await p.waitForSelector('#trTree .cyNs'); await p.go(1); ok(/Settimana 2/.test(await p.week()), T + 'il prossimo allenamento è nella settimana 2', await p.week()); ok(!p.errs.length, T + 'nessun errore JS (2)', p.errs); await p.context().close();
  // 6. allenamento vecchio mai chiuso, rimasto in un'altra settimana
  p = await open(b, origin, w, back(9), { [key(71, 4)]: draft(2, { t: +noon - 5 * DAY }) }); await p.locator('#tr [data-oldreg]').click(); await p.ask.first().click(); await p.waitForTimeout(500); ok(p.post.length === 1 && /sett\. 1$/.test(p.post[0].name) && ymd(new Date(p.post[0].done_at)) === back(5), T + 'registrato dopo: settimana del suo giorno', p.post.map(x => [x.name, x.done_at])); await p.context().close();
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(9500 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const w of [360, 820]) try { await run(b, origin, w); } catch (e) { ok(false, w + ': eccezione ' + e.message.split('\n').slice(0, 5).join(' ')); }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
