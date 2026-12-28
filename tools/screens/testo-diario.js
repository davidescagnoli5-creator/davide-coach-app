// Testi del diario leggibili da telefono (Tiziano 28/12): grammi, calorie e note di quello che ha segnato almeno 13 px, niente fuori dal suo tasto.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
const OUT = process.argv[2] || path.join(__dirname, 'out'); require('fs').mkdirSync(OUT, { recursive: true });
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (c ? '' : ' → ' + JSON.stringify(x))); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 80)), b = await chromium.launch(), CL = '00000000-0000-4000-8000-000000000100', now = new Date().toISOString();
  let i = 0; const m = (meal, name, grams, kcal) => ({ id: ++i, client_id: CL, pro_id: PRO, day: now.slice(0, 10), meal, kind: 'food', name, grams, kcal, p: 13.7, c: 21.2, f: 8, note: '', data: {}, created_at: now });
  const food_diary = [m('Spuntino · Shaker Proteico', 'Biscotti con mandorle e farina di avena integrale', 60, 291), m('Spuntino · Shaker Proteico', "Burro d'arachidi", 50, 312.5), m('Cena', 'Uova, peperoni, funghi e pecorino', null, 448.7)];
  for (const [w, h, tag] of [[390, 844, 'tel'], [1280, 900, 'pc']]) { const p = await page(b, { role: 'client', w, h, mobile: tag === 'tel', extra: () => ({ food_diary, messages: [] }) }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000);
    await p.goto(`http://localhost:${srv.address().port}/#nutrizione`); await p.waitForTimeout(2500);
    for (const [t, box] of [['piano', '#amBox,#mtkDay'], ['dia', '#nDia .dyE']]) { await p.evaluate(t => document.querySelector(`[role=tab][data-n="${t}"]`).click(), t); await p.waitForTimeout(1300);
      const r = await p.evaluate(sel => { const E = [...document.querySelectorAll(sel)].filter(e => e.offsetWidth), N = E.flatMap(e => [...e.querySelectorAll('small')]).filter(e => e.offsetWidth && e.innerText.trim());
        return { t: E.map(e => e.innerText).join(' '), n: N.length, small: N.filter(e => parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.innerText + ' ' + getComputedStyle(e).fontSize), over: E.flatMap(e => [...e.querySelectorAll('button')]).filter(e => e.offsetWidth && e.scrollWidth > e.offsetWidth + 1).map(e => e.innerText) }; }, box);
      ok(/Burro d'arachidi/.test(r.t) && /31[23] kcal/.test(r.t), `${tag} ${t}: si vede il burro d'arachidi con le calorie`, r.t.slice(0, 200)); ok(r.n > 0 && !r.small.length, `${tag} ${t}: nessun testo sotto i 13 px`, r.small); ok(!r.over.length, `${tag} ${t}: nessun testo esce dal tasto`, r.over);
      await p.locator(t === 'dia' ? '#nDia .dyE' : '#amBox').first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/testo-${t}-${tag}.png` }); }
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS', errs.slice(0, 2)); await p.context().close(); }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0); })();
