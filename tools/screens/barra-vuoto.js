// Barra in basso del telefono senza fascia vuota sotto le icone (19/12, Samsung a 3 tasti di Davide).
// App nativa build 14+ (safe): la WebView sta gia' sopra i tasti, quindi niente margine anche se la WebView riporta l'inset (48px).
// App vecchia senza safe (pagina sotto i tasti): il margine resta, cosi' i pulsanti non finiscono sotto indietro/home/recenti.
const R=__dirname+'/'; const { serve, page } = require(R+'mock'); const { chromium } = require('playwright'); const bottom = require(R+'bottom');
(async () => { const srv = await serve(9700 + Math.floor(Math.random()*200)); const port = srv.address().port; const b = await chromium.launch();
  const cases = [['nativa-safe', { os: 'android', safe: true, build: 19 }, 48, v => v <= 8], ['nativa-vecchia', { os: 'android' }, 0, v => v >= 44], ['browser', null, 0, v => v <= 8]];
  for (const [nm, nat, ins, ok] of cases) {
    const p = await page(b, { role: 'client', w: 412, h: 780, mobile: true });
    if (nat) await p.addInitScript(n => { window.__NATIVE_APP = n }, nat);
    if (nat && !nat.safe) await p.addInitScript(() => { Object.defineProperty(screen, 'height', { get: () => innerHeight + 20 }) });
    if (ins) { const c = await p.context().newCDPSession(p); try { await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: ins } }) } catch (e) { console.log('nota: override inset non disponibile', e.message) } }
    await p.goto(`http://localhost:${port}/#oggi`); await p.waitForTimeout(4500);
    const r = await p.evaluate(() => { const t = document.querySelector('#tabs'); if (!t || getComputedStyle(t).display === 'none') return null; const tr = t.getBoundingClientRect(); const a = [...t.children].find(e => e.offsetParent).getBoundingClientRect(); return { gap: Math.round(tr.bottom - a.bottom), bottom: Math.round(tr.bottom) }; });
    const cov = await p.evaluate(bottom);
    console.log(nm, JSON.stringify(r), 'coperti', cov.length);
    if (!r) console.log('ERR barra in basso assente', nm); else if (!ok(r.gap)) console.log('ERR spazio sotto la barra sbagliato', nm, r.gap);
    if (cov.length) console.log('ERR pulsanti coperti', nm, cov.join('; '));
    await p.context().close(); }
  await b.close(); srv.close(); })();
