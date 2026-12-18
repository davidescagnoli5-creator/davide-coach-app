// Cambio sezione istantaneo e mai pagina bianca (protezione r209): node tools/screens/sezioni.js
// Rete lenta (1,2 s a richiesta). Telefono, professionista. Ogni tocco: subito e solo la sezione nuova (niente dissolvenza,
// niente sezione vecchia sopra o sotto); Messaggi e Notifiche hanno testo a schermo entro 400 ms anche alla prima apertura.
process.env.DELAY = process.env.DELAY || '1200';
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const vis = p => p.evaluate(() => [...document.querySelectorAll('main .view')].filter(v => getComputedStyle(v).display !== 'none' && v.getBoundingClientRect().height > 0)
  .map(v => ({ id: v.id, op: getComputedStyle(v).opacity, an: getComputedStyle(v).animationName, txt: (v.innerText || '').trim().length })));
(async () => { const srv = await serve(8400 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const h of ['messaggi', 'notifiche']) { const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true });
    await p.goto(origin + '/#' + h, { waitUntil: 'domcontentloaded' }); let ms = -1; const t0 = Date.now();
    let sec = -1, wrong = [];
    for (let i = 0; i < 40; i++) { const v = await vis(p); if (v.length && v[0].id !== 'v-' + h) wrong.push(v[0].id); if (sec < 0 && v.length === 1 && v[0].id === 'v-' + h) sec = Date.now() - t0; if (v.length && v[0].id === 'v-' + h && v[0].txt > 3) { ms = Date.now() - t0; break; } await p.waitForTimeout(50); }
    ok(!wrong.length && sec >= 0 && sec <= 300, `${h} prima apertura: subito la sezione giusta (mai «Oggi» o un'altra)`, { sec, wrong: [...new Set(wrong)] });
    ok(ms >= 0 && ms <= (h === 'messaggi' ? 400 : 1000), `${h} prima apertura: contenuto a schermo senza pagina bianca`, ms); await p.context().close(); }
  const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true }); await p.goto(origin + '/#dashboard'); await p.waitForTimeout(6000);
  const seq = ['notifiche', 'messaggi', 'clienti', 'notifiche', 'allenamento', 'messaggi', 'dashboard', 'notifiche'];
  for (const h of seq) { await p.evaluate(h => { location.hash = '#' + h; }, h); await p.waitForTimeout(80); const v = await vis(p);
    ok(v.length === 1 && v[0].id === 'v-' + h && v[0].op === '1' && v[0].an === 'none', `tocco su ${h}: solo la sezione nuova, subito`, v); }
  for (const h of ['clienti', 'messaggi', 'notifiche', 'dashboard', 'messaggi']) { await p.evaluate(h => { location.hash = '#' + h; }, h); await p.waitForTimeout(30); }
  await p.waitForTimeout(4500); const end = await vis(p);
  ok(end.length === 1 && end[0].id === 'v-messaggi' && end[0].txt > 3, 'tocchi rapidi: resta solo l\'ultima sezione, piena', end);
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
