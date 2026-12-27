// Riaprendo l'app ogni modulo riceve «sei collegato» (dc-auth), anche quelli caricati dopo chat.js e anche su un telefono lento.
// Nato da Fabiana 24/12 (#9): «Altre attività» spariva alla riapertura. node tools/screens/avvio-moduli.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
(async () => {
  const srv = await serve(9000 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const [role, h] of [['client', 'oggi'], ['pro', 'dashboard']]) {
    const p = await page(b, { role, w: 392, h: 850, mobile: true }), cd = await p.context().newCDPSession(p);
    // dopo ogni file dell'app una sonda si mette in ascolto come farebbe quel modulo, e conta gli avvisi ricevuti
    await p.route(u => u.pathname === '/', async r => { const a = await r.fetch(), t = await a.text();
      await r.fulfill({ response: a, body: t.replace(/<script src="\/([\w-]+)\.js[^>]*><\/script>/g, (x, m) => `${x}<script>(window.__L=window.__L||[]).push({m:'${m}',n:0});(r=>addEventListener('dc-auth',()=>{if(window.DC&&DC.me)r.n++}))(__L[__L.length-1])</script>`) }); });
    const pronto = () => p.waitForFunction(() => window.DC && DC.me && document.readyState === 'complete', null, { timeout: 60000 }).then(() => p.waitForTimeout(2000));
    await p.goto(O + '/#' + h); await pronto();
    for (const rate of [1, 4]) { await cd.send('Emulation.setCPUThrottlingRate', { rate });
      for (let k = 1; k < 3; k++) { await p.reload(); await pronto(); const r = await p.evaluate(() => ({ tot: __L.length, persi: [...new Set(__L.filter(x => !x.n).map(x => x.m))] }));
        ok(r.tot > 40 && !r.persi.length, `${role}, telefono ${rate > 1 ? 'lento' : 'veloce'}, riapertura ${k}: tutti i moduli avvisati`, r); } }
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? `${bad} ERRORI` : 'TUTTO OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
