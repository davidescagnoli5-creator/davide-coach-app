// Attività rilevate da Oura ma non confermate nella sua app (Davide 24/12): si vedono in Attività con «Da confermare», il cliente sceglie il tipo.
// node tools/screens/oura-rilevate.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100', pad = n => String(n).padStart(2, '0');
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)), port = srv.address().port, b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  const y = new Date(Date.now() - 864e5), day = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`;
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const db = [{ id: 1, client_id: CL0, day, start_at: new Date(new Date(y).setHours(14, 14, 0, 0)).toISOString(), type: 'altro', name: 'Attività rilevata', min: 25, avg_hr: 63, max_hr: 88, source: 'oura', ext_id: 'det:x', extra: { det: true }, hidden: false, note: '' },
      { id: 2, client_id: CL0, day, start_at: new Date(new Date(y).setHours(11, 1, 0, 0)).toISOString(), type: 'camminata', name: 'walking', min: 22, kcal: 78, source: 'oura', ext_id: 'z', extra: {}, hidden: false, note: '' }]; let patch = null;
    const p = await page(b, { role: 'client', w, h, mobile: mob });
    await p.route(/rest\/v1\/activities/, r => { const q = r.request(); if (q.method() === 'PATCH') { patch = q.postDataJSON(); return r.fulfill({ json: Object.assign(db[0], patch) }); } r.fulfill({ json: q.method() === 'GET' ? db : [] }); });
    await p.goto(`http://localhost:${port}/#attivita`); await p.waitForSelector('#atvBox .atvI', { timeout: 15000 });
    await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(e => e.remove()));
    const it = p.locator('.atvI:has-text("Attività rilevata")'), tx = (await it.innerText()).replace(/\s+/g, ' ');
    chk(`${w}: rilevata con Oura, «Da confermare», durata e battito`, /14:14.*Oura.*Da confermare.*25 min.*FC 63\/88 bpm.*Note e modifica/.test(tx), tx);
    chk(`${w}: la confermata non ha «Da confermare»`, !/Da confermare/.test(await p.locator('.atvI:has-text("Camminata")').innerText()));
    await it.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/oura-rilevate-${w}.png` });
    await it.click(); await p.click('[data-ad-ed]'); await p.waitForSelector('.atvF [data-atv-pick]'); await p.click('.atvF [data-atv-pick]');
    await p.fill('.atvF [data-atv-q]', 'camminata'); await p.click('.atvF [data-atv-ty="camminata"]'); await p.click('.atvF button[type=submit]'); await p.waitForTimeout(500);
    chk(`${w}: tipo scelto e salvato`, patch && patch.type === 'camminata' && patch.min === 25 && patch.extra.det === true, JSON.stringify(patch));
    chk(`${w}: «Da confermare» sparisce`, !/Da confermare/.test(await p.innerText('#atvBox')));
    await p.close();
  }
  await b.close(); srv.close(); if (bad) { console.log('ERR ' + bad); process.exit(1); } process.exit(0);
})();
