// Notifica «questionario completato» apre il questionario di quella persona (protezione r209): node tools/screens/notifquest.js
// Da Notifiche, dall'indirizzo delle push (#anamnesi?xf=ID, anche app Android che cambia solo il #) e dai Da fare della Dashboard.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const extra = (role, { PRO, CL }) => ({ notifications: [{ id: 77, user_id: PRO, title: 'Anna ha compilato un questionario', body: 'Apri', url: '/#anamnesi?xf=1', ref: 'formdone:1', category: 'questionari', created_at: new Date().toISOString(), read_at: null }] });
const ans = p => p.evaluate(() => { const o = [...document.querySelectorAll('.xo')].find(x => x.offsetParent !== null || getComputedStyle(x).position === 'fixed'); return o ? (o.innerText || '').slice(0, 160) : ''; });
(async () => { const srv = await serve(8600 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const mk = async () => page(b, { role: 'pro', w: 390, h: 844, mobile: true, extra });
  { const p = await mk(); await p.goto(origin + '/#notifiche'); await p.waitForTimeout(5000);
    const row = p.locator('#cp-notifiche [data-nopen]', { hasText: 'Questionario completato' }).first();
    ok(await row.count() > 0, 'Notifiche: riga «Questionario completato» presente');
    if (await row.count()) { await row.click(); await p.waitForTimeout(3500); const t = await ans(p);
      ok(/Assegnato a/.test(t) && /#anamnesi$/.test(p.url()), 'Notifiche → risposte del questionario di quel cliente', { t, u: p.url() }); }
    await p.context().close(); }
  { const p = await mk(); await p.goto(origin + '/#dashboard'); await p.waitForTimeout(4000);
    await p.evaluate(() => { location.hash = '#anamnesi?xf=1'; }); await p.waitForTimeout(4000); const t = await ans(p);
    ok(/Assegnato a/.test(t), 'push/app Android (#anamnesi?xf=1) → risposte del questionario', t);
    ok(/#anamnesi$/.test(p.url()), 'indirizzo ripulito in #anamnesi', p.url());
    await p.context().close(); }
  { const p = await mk(); await p.goto(origin + '/?xf=1#anamnesi'); await p.waitForTimeout(5000); const t = await ans(p);
    ok(/Assegnato a/.test(t), 'apertura a freddo da push web (?xf=1#anamnesi) → risposte', t); await p.context().close(); }
  { const p = await mk(); await p.goto(origin + '/#anamnesi'); await p.waitForTimeout(4000);
    ok(await p.evaluate(async () => !!(window.XFORMS && await XFORMS.open(1))) && /Assegnato a/.test(await ans(p)), 'XFORMS.open apre le risposte anche già su Questionari');
    await p.context().close(); }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
