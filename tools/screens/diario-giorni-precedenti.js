// r253 (segnalazione Mirko 21/12): modificare i pasti dei giorni precedenti.
// Dal Piano ("Giorni precedenti" → Ieri / Scegli giorno) si apre il Diario di
// quel giorno, dove i controlli di modifica sono attivi; nel Diario c'è anche
// il selettore di data.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => {
  const srv = await serve(8996 + Math.floor(Math.random() * 9)); const o = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const w of [390, 1440]) {
    const p = await page(b, { role: 'client', w, h: 900, mobile: w < 500 });
    await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3500);
    await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove()));
    ok(await p.evaluate(() => !!document.querySelector('#mtkDay [data-mtkprev]') && !!document.querySelector('#mtkDay [data-mtkpick]')), w + ' Piano: «Giorni precedenti» con Ieri e Scegli giorno');
    await p.evaluate(() => document.querySelector('#mtkDay [data-mtkprev]').click()); await p.waitForTimeout(1500);
    const y = await p.evaluate(() => ({ dia: !document.querySelector('#nDia').hidden, lab: document.querySelector('#nDia .dyH b')?.textContent, btns: [...document.querySelectorAll('#nDia .dyA button')].filter(x => !x.disabled).map(x => x.textContent.trim()) }));
    ok(y.dia && /Ieri/.test(y.lab || ''), w + ' Ieri apre il Diario di ieri', y);
    ok(y.btns.some(t => /Come da piano|In parte|Cerca alimento/.test(t)), w + ' ieri: controlli di modifica attivi', y.btns);
    // selettore data nel Diario: 3 giorni fa
    const d3 = await p.evaluate(() => { const d = new Date(Date.now() - 3 * 864e5); const iso = d.toISOString().slice(0, 10); const i = document.querySelector('#nDia [data-dypick]'); i.value = iso; i.dispatchEvent(new Event('change', { bubbles: true })); return iso; });
    await p.waitForTimeout(1500);
    const s3 = await p.evaluate(() => ({ v: document.querySelector('#nDia [data-dypick]')?.value, note: /giorno precedente/.test(document.querySelector('#nDia').innerText), btns: [...document.querySelectorAll('#nDia .dyA button')].filter(x => !x.disabled).length }));
    ok(s3.v === d3 && s3.note && s3.btns > 0, w + ' Scegli giorno: Diario del giorno scelto modificabile', s3);
    ok(!(p._errs || []).length, w + ' nessun errore JS', p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})();
