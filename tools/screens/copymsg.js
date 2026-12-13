// Pulsante Copia sui messaggi delle chat, Supabase finto: node tools/screens/copymsg.js
// Desktop (navigator.clipboard), telefono, "APK" (WebView senza navigator.clipboard: ripiego execCommand).
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const port = srv.address().port, origin = `http://localhost:${port}`; const b = await chromium.launch();
  const CASES = [['pro', 1440, 'desk'], ['client', 1440, 'desk'], ['pro', 390, 'tel'], ['client', 390, 'apk']];
  for (const [role, w, kind] of CASES) {
    const mob = w < 600, tag = `${role}-${w}-${kind}`;
    const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, sab: kind === 'apk' ? 48 : 0 });
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    if (kind === 'apk') await p.addInitScript(() => { window.__clip = navigator.clipboard; Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => undefined, configurable: true }); Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36' }); });
    await p.route(/\/api\/coach/, r => r.fulfill({ json: { text: 'Risposta finta' } }));
    const read = () => p.evaluate(() => (window.__clip || navigator.clipboard).readText());
    const press = async loc => { if (mob) await loc.tap(); else await loc.click(); await p.waitForTimeout(150); };

    // 1. Coach AI (cliente) / Genera piani con AI (professionista)
    await p.goto(`${origin}/#coach`); await p.waitForTimeout(3000);
    ok(await p.evaluate(() => !!window.COPYMSG), tag + ' copymsg caricato');
    let m = p.locator('#msgs > .m.a').first();
    if (!(await m.count())) { await p.evaluate(() => { const d = document.createElement('div'); d.className = 'm a'; d.innerHTML = '<span class="who">Genera piani con AI</span><span>Riga uno\nRiga due</span>'; document.getElementById('msgs').appendChild(d); }); await p.waitForTimeout(200); m = p.locator('#msgs > .m.a').last(); }
    const exp = await m.evaluate(el => { const c = el.cloneNode(true); c.querySelectorAll('.who,button,.cpW').forEach(x => x.remove()); return c.textContent.trim(); });
    const btn = m.locator('.cpB');
    ok(await btn.count() === 1 && await btn.isVisible(), tag + ' Coach AI: pulsante Copia visibile');
    await press(btn);
    ok((await read()) === exp, tag + ' Coach AI: testo copiato senza nome di chi scrive');
    ok(/Copiato/.test(await btn.textContent()) && await btn.locator('span').isVisible(), tag + ' Coach AI: conferma "Copiato"');
    await p.waitForTimeout(1800); ok(!(await btn.locator('span').isVisible()), tag + ' Coach AI: conferma sparisce');
    // messaggio scritto dall'utente
    await p.evaluate(() => { const d = document.createElement('div'); d.className = 'm u'; d.innerHTML = '<span>Domanda mia da copiare</span>'; document.getElementById('msgs').appendChild(d); }); await p.waitForTimeout(200);
    await press(p.locator('#msgs > .m.u').last().locator('.cpB'));
    ok((await read()) === 'Domanda mia da copiare', tag + ' Coach AI: copiato anche il messaggio scritto da me');
    if (!mob || kind === 'tel') await p.screenshot({ path: `${__dirname}/out/copy-coach-${tag}.png` });

    // 2. Messaggi coach/cliente
    await p.evaluate(() => location.hash = '#messaggi'); await p.waitForTimeout(1500);
    { const row = p.locator('#chLi [data-p]').first(); if (await row.count()) { await press(row); await p.waitForTimeout(800); } }
    const cm = p.locator('.ch-m').first();
    if (await cm.count()) {
      const cb = cm.locator('.cpB');
      ok(await cb.count() === 1 && await cb.isVisible(), tag + ' Messaggi: pulsante Copia accanto all\'ora');
      await press(cb);
      ok(/posso spostare il pasto libero\?$/.test(await read()) && !/\d\d:\d\d/.test(await read()), tag + ' Messaggi: testo copiato senza ora né pulsanti');
      await p.screenshot({ path: `${__dirname}/out/copy-msg-${tag}.png` });
    } else ok(false, tag + ' Messaggi: nessun messaggio trovato');

    // 3. Assistente Dave (solo professionista)
    if (role === 'pro') {
      await p.evaluate(() => location.hash = '#oggi'); await p.waitForTimeout(600);
      await p.evaluate(() => { ASSIST.open(null); const t = ASSIST._tasks(); const k = Object.keys(t)[0]; const T = Array.isArray(t) ? t[0] : t[k]; T.msgs.push({ r: 'u', x: 'Prepara la scheda di Marco' }, { r: 'a', x: 'Fatto.\nHo preparato 3 giorni full body.' }); ASSIST.close(); ASSIST.open(null); });
      await p.waitForTimeout(400);
      const am = p.locator('.asMs.a').last(), ab = am.locator('.cpB');
      ok(await ab.count() === 1 && await ab.isVisible(), tag + ' Dave: pulsante Copia sulla risposta');
      await press(ab);
      ok((await read()) === 'Fatto.\nHo preparato 3 giorni full body.', tag + ' Dave: risposta copiata senza "Ascolta", a capo compresi');
      await press(p.locator('.asMs.u').last().locator('.cpB'));
      ok((await read()) === 'Prepara la scheda di Marco', tag + ' Dave: copiato il mio messaggio');
      await p.screenshot({ path: `${__dirname}/out/copy-dave-${tag}.png` });
    }
    const errs = [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)); ok(!errs.some(e => /copymsg|cpB|COPYMSG/i.test(e)), tag + ' nessun errore ' + errs.slice(0, 2).join(' | '));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' FALLITI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
