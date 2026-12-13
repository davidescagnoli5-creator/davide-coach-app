// Dave su telefono, Supabase finto: node tools/screens/assist-dict.js
// 1) dettatura: parole in tempo reale nel campo  2) microfono di nuovo = si ferma senza inviare
// 3) Invia mentre si parla = parte subito e il campo resta vuoto  4) "invia tutto a…" = piani salvati con avviso al cliente
// 5) niente chiavi interne (c1) né "clone" nelle risposte
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true });
  await p.addInitScript(() => { // riconoscimento vocale finto, pilotato dal test
    class FakeSR { constructor() { window.__srs = (window.__srs || []); window.__srs.push(this); this.on = false; } start() { this.on = true; window.__sr = this; } stop() { this.on = false; setTimeout(() => this.onend && this.onend(), 30); } abort() { this.on = false; this.aborted = true; setTimeout(() => this.onend && this.onend(), 30); } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    window.__say = (parts) => { const r = window.__sr; if (!r || !r.onresult) return false; const results = parts.map(([t, fin]) => Object.assign([{ transcript: t }], { isFinal: !!fin })); r.onresult({ resultIndex: 0, results }); return true; };
  });
  let script = [], bodies = [];
  await p.route(/\/api\/coach/, r => { const j = JSON.parse(r.request().postData() || '{}'); bodies.push(j); r.fulfill({ json: script.shift() || { reply: 'fine', actions: [] } }); });
  await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(3000);
  await p.evaluate(() => ASSIST.open(null)); await p.waitForTimeout(400);
  const TA = '#asPn .asF textarea', MICB = '#asPn .asF [data-a="mic"]', SND = '#asPn .asF button[type=submit]';
  // 1
  await p.click(MICB); await p.waitForTimeout(150);
  ok(await p.evaluate(s => document.querySelector(s).classList.contains('rec'), MICB), '1 il microfono si accende');
  await p.evaluate(() => __say([['crea un piano', false]])); await p.waitForTimeout(80);
  const v1 = await p.inputValue(TA); ok(/crea un piano/i.test(v1), '1 parole provvisorie già nel campo: «' + v1 + '»');
  await p.evaluate(() => __say([['crea un piano alimentare', true], [' per Alessandra', false]])); await p.waitForTimeout(80);
  const v1b = await p.inputValue(TA); ok(/alimentare per Alessandra/i.test(v1b), '1 il testo cresce mentre parli: «' + v1b + '»');
  await p.screenshot({ path: `${__dirname}/out/assist-dettatura.png` });
  // 2
  await p.click(MICB); await p.waitForTimeout(200);
  ok(!(await p.evaluate(s => document.querySelector(s).classList.contains('rec'), MICB)), '2 microfono di nuovo: dettatura ferma');
  ok(bodies.length === 0, '2 non è partito nessun prompt (' + bodies.length + ' chiamate)');
  ok((await p.inputValue(TA)).length > 5, '2 il testo resta nel campo da ritoccare');
  // 3
  await p.fill(TA, ''); await p.click(MICB); await p.waitForTimeout(100);
  await p.evaluate(() => __say([['aggiungi una seduta di gambe', false]])); await p.waitForTimeout(50);
  script = [{ reply: 'Fatto per il tuo clone (c1), c1 è aggiornato', actions: [], more: false }];
  await p.click(SND); await p.waitForTimeout(150);
  await p.evaluate(() => __say([['aggiungi una seduta di gambe e braccia', true]])); // risultato in ritardo: non deve riempire il campo
  await p.waitForTimeout(1500);
  ok(bodies.length === 1 && /seduta di gambe/.test(JSON.stringify(bodies[0].messages || bodies[0])), '3 Invia durante la dettatura: prompt partito subito');
  ok((await p.inputValue(TA)) === '', '3 campo vuoto dopo l\'invio, nessuna parola rientrata');
  ok(!(await p.evaluate(s => document.querySelector(s).classList.contains('rec'), MICB)), '3 ascolto fermato');
  // 5
  const lastA = await p.evaluate(() => { const t = ASSIST._tasks().find(x => x.msgs.some(m => m.r === 'a')); return t ? t.msgs.filter(m => m.r === 'a').slice(-1)[0].x : ''; });
  ok(lastA && !/\bc1\b|clone/i.test(lastA), '5 risposta senza chiavi né "clone": «' + lastA + '»');
  // 4
  const gw = [];
  p.on('request', q => { const u = q.url(); if (/\/rest\/v1\/(meal_plans|supp_plans|workouts|messages)/.test(u) && q.method() !== 'GET') gw.push(u.split('/rest/v1/')[1].split('?')[0]); });
  await p.route(/\/api\/generate/, r => { const k = JSON.parse(r.request().postData()).kind; r.fulfill({ json: k === 'meal' ? { type: 'meal', meal: { kcal: 2000, p: 150, c: 200, f: 60, nweeks: 1, meals: [{ n: 'Pranzo', kcal: 2000, p: 150, c: 200, f: 60 }] } } : { type: 'workout', workouts: [{ name: 'A', weeks: 1, items: [{ ex: null, new: { name: 'Squat' }, sets: 3, reps: '8' }] }] } }); });
  const nm = await p.evaluate(async () => { await new Promise(z => setTimeout(z, 100)); const t = ASSIST._tasks().slice(-1)[0]; return t.keys ? null : null; });
  script = [{ reply: 'Creo e invio', actions: [{ t: 'generate', client: 'c1', kind: 'meal', request: 'piano 2000 kcal', send: true }, { t: 'generate', client: 'c1', kind: 'workout', request: '3 giorni', send: true }], more: false }];
  await p.evaluate(() => ASSIST.ask('Crea piano e allenamento e invia tutto al cliente')); await p.waitForTimeout(3000);
  ok(gw.includes('meal_plans') && gw.includes('workouts'), '4 piani salvati: ' + [...new Set(gw)].join(' '));
  ok(gw.filter(x => x === 'messages').length >= 2, '4 il cliente riceve gli avvisi (' + gw.filter(x => x === 'messages').length + ' messaggi)');
  const s4 = await p.evaluate(() => ASSIST._tasks().flatMap(t => t.msgs.filter(m => m.r === 's').map(m => m.x)).join(' | '));
  ok(/inviato al cliente/.test(s4), '4 il riepilogo dice che è stato inviato: ' + s4.slice(0, 200));
  await p.screenshot({ path: `${__dirname}/out/assist-invia.png` });
  const errs = [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)); ok(!errs.some(e => /assist|dictate|coachgen/i.test(e)), 'nessun errore JS ' + errs.slice(0, 2).join(' | '));
  await b.close(); srv.close(); console.log(fail ? `FALLITI ${fail}` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
