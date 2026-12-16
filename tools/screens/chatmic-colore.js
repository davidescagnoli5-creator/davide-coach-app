// Tiziano 16/12: tenendo premuto il microfono per un vocale compariva il menu "Colore e spessore". Ora mai nella barra di scrittura.
// node tools/screens/chatmic-colore.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const role of ['client', 'pro']) {
    const p = await page(b, { role, w: 390, h: 844, mobile: true });
    await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(3500);
    { const f = p.locator('#chLi [data-p]').first(); if (!(await p.locator('#chS').count()) && await f.count()) { await f.click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(800); } }
    const r = await p.evaluate(() => {
      const sk = window.ELCOLOR_SKIP, q = s => document.querySelector(s);
      return { mic: !!q('#chMic'), skipMic: q('#chMic') ? sk(q('#chMic'), true) : null, skipClip: q('#chClip') ? sk(q('#chClip'), true) : null, skipSend: q('#chSend') ? sk(q('#chSend'), true) : null,
        other: (() => { const h = q('section.view:not([hidden]) h2') || q('h2'); return h ? sk(h, true) : null; })() };
    });
    if (r.skipClip === null) { console.log('--  ' + role + ': nel finto server la chat non ha la barra di scrittura, salto'); await p.close(); continue; }
    ok(r.skipClip === true && r.skipSend === true, role + ': barra di scrittura esclusa dal menu colore ' + JSON.stringify(r));
    if (r.mic) ok(r.skipMic === true, role + ': microfono escluso');
    ok(r.other === false, role + ': un titolo normale apre ancora il menu colore (nessuna funzione persa)');
    await p.close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
