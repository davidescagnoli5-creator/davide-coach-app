// Guardia invio programmato + privacy mappa: modulo caricato, dialog coach, futuro cliente senza dettaglio.
const { serve, page } = require('./mock');
const { chromium } = require('playwright');
(async () => {
  const srv = await serve(0), port = srv.address().port, browser = await chromium.launch();
  const errs = [];
  try {
    const p = await page(browser, { role: 'pro', extra: () => ({ plan_schedules: [] }) });
    await p.goto(`http://127.0.0.1:${port}/#piani`);
    await p.waitForFunction(() => window.PLANSCHED && window.PSTATE, null, { timeout: 15000 });
    const ok = await p.evaluate(async () => {
      const before = document.body.innerHTML;
      const promise = PLANSCHED.dialog({ cid: '00000000-0000-4000-8000-000000000100', cname: 'Cliente Test', kind: 'meal', draft_id: 1, title: 'Fase futura', message: 'Ciao, ecco il piano.' });
      await new Promise(r => setTimeout(r, 100));
      const text = document.body.innerText;
      document.querySelector('#psX').click(); await promise;
      return /Programma invio/.test(text) && /resta invisibile/i.test(text) && /Preavviso/.test(text);
    });
    if (!ok) errs.push('dialog programmazione incompleto');
    errs.push(...(p._errs || []));
  } finally { await browser.close(); srv.close(); }
  if (errs.length) { console.error('plansched FAIL', errs); process.exit(1); }
  console.log('plansched OK');
})();
