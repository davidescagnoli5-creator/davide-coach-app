// Tocco fuori con testo scritto: niente dati persi. Controlla conferma «Modifiche non salvate», Salva e chiudi,
// Resta, Chiudi senza salvare, tasto indietro Android (__nativeBack), Esc, finestre escluse (chat flottanti)
// e che l'editor piani usi la sua conferma (non due conferme). Uso: node tools/screens/outclose-dirty.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
(async () => { const srv = await serve(9900 + Math.floor(Math.random() * 90)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) bad++; };
  for (const [w, mob] of [[390, true], [1440, false]]) {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, sab: mob ? 48 : 0 });
    p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(`http://localhost:${port}/#piani`); await p.waitForTimeout(3000);
    const mk = () => p.evaluate(() => { document.querySelectorAll('.tW').forEach(e => e.remove()); window.__saved = 0;
      const o = document.createElement('div'); o.className = 'tW'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:500;display:flex;align-items:center;justify-content:center';
      o.innerHTML = '<div style="background:#fff;padding:20px;width:300px"><button class="x">×</button><textarea id="tTa"></textarea><input placeholder="Cerca alimento" id="tSe"><button id="tSv">Salva</button></div>';
      document.body.appendChild(o); o.querySelector('.x').onclick = () => o.remove(); o.querySelector('#tSv').onclick = () => { window.__saved++; o.remove(); }; });
    const alive = () => p.evaluate(() => !!document.querySelector('.tW'));
    const conf = () => p.evaluate(() => !!document.querySelector('.ocC'));
    const out = () => p.mouse.click(8, Math.round((mob ? 844 : 900) - 60));
    await mk(); await out(); await p.waitForTimeout(300); ok(!(await alive()) && !(await conf()), `${w} finestra senza modifiche: si chiude toccando fuori`);
    await mk(); await p.fill('#tSe', 'riso'); await out(); await p.waitForTimeout(300); ok(!(await alive()) && !(await conf()), `${w} solo ricerca scritta: si chiude senza chiedere`);
    await mk(); await p.fill('#tTa', 'nota importante'); await out(); await p.waitForTimeout(300); ok(await alive() && await conf(), `${w} testo scritto: chiede conferma e la finestra resta`);
    await p.mouse.click(8, 8); await p.waitForTimeout(200); ok(await alive() && !(await conf()) && (await p.inputValue('#tTa')) === 'nota importante', `${w} tocco fuori dalla conferma = Resta, testo intatto`);
    await out(); await p.waitForTimeout(300); await p.click('[data-oc=stay]'); await p.waitForTimeout(200); ok(await alive() && (await p.inputValue('#tTa')) === 'nota importante', `${w} Resta e continua`);
    await out(); await p.waitForTimeout(300); await p.click('[data-oc=save]'); await p.waitForTimeout(300); ok(!(await alive()) && (await p.evaluate(() => window.__saved)) === 1, `${w} Salva e chiudi: salva e chiude`);
    await mk(); await p.fill('#tTa', 'x'); await out(); await p.waitForTimeout(300); await p.click('[data-oc=drop]'); await p.waitForTimeout(300); ok(!(await alive()) && (await p.evaluate(() => window.__saved)) === 0, `${w} Chiudi senza salvare`);
    await mk(); await p.fill('#tTa', 'x'); await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(300); ok(await alive() && await conf(), `${w} tasto indietro Android con testo: chiede conferma`);
    await p.click('[data-oc=drop]'); await p.waitForTimeout(300);
    await mk(); await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(300); ok(!(await alive()), `${w} tasto indietro Android senza testo: chiude`);
    await mk(); await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(!(await alive()), `${w} Esc chiude`);
    // trascinamento iniziato dentro (selezione testo) che finisce fuori: non chiude
    await mk(); const bx = await p.locator('#tTa').boundingBox(); await p.mouse.move(bx.x + 5, bx.y + 5); await p.mouse.down(); await p.mouse.move(8, 8); await p.mouse.up(); await p.waitForTimeout(300); ok(await alive(), `${w} trascinamento da dentro a fuori: non chiude`);
    await p.evaluate(() => document.querySelectorAll('.tW').forEach(e => e.remove()));
    // finestra chat flottante (esclusa)
    await p.evaluate(() => { const o = document.createElement('div'); o.className = 'fcW'; o.setAttribute('data-keep-open', ''); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.3);z-index:500'; o.innerHTML = '<div style="width:100px;height:100px;background:#fff"></div>'; document.body.appendChild(o); });
    await out(); await p.waitForTimeout(300); ok(await p.evaluate(() => !!document.querySelector('.fcW')), `${w} chat flottante: resta aperta`);
    await p.evaluate(() => document.querySelector('.fcW').remove());
    // editor piano vero: usa la sua conferma, una sola
    await p.click('text=Nuovo piano alimentare'); await p.waitForTimeout(800);
    await p.click('text=Apri l\'editor'); await p.waitForTimeout(1200);
    const before = await p.evaluate(() => document.querySelectorAll('.plO').length);
    await p.evaluate(() => [...document.querySelectorAll('.plO details')].forEach(d => d.open = true)); await p.waitForTimeout(200);
    const all = p.locator('.plO textarea:visible, .plO input[type=text]:visible, .plO input:not([type]):visible'); let inp = all.first();
    for (let k = 0; k < await all.count(); k++) { const ph = await all.nth(k).evaluate(e => e.placeholder + (e.getAttribute('aria-label') || '')); if (!/cerca/i.test(ph)) { inp = all.nth(k); break; } } const typed = await inp.count(); if (typed) { await inp.fill('Bevi 2 litri d\'acqua'); await inp.press('Tab'); } if (!typed) ok(false, w + ' editor piano: nessun campo di testo visibile'); await p.waitForTimeout(400);
    const pt = await p.evaluate(() => { const o = [...document.querySelectorAll('.plO')].pop(); const r = o.querySelector('.plB').getBoundingClientRect(), R = o.getBoundingClientRect(); return r.top - R.top > 20 ? { x: Math.round(innerWidth / 2), y: Math.round(R.top + 8) } : r.left - R.left > 20 ? { x: Math.round(R.left + 8), y: 300 } : null; });
    if (pt) await p.mouse.click(pt.x, pt.y); else await p.evaluate(() => window.__nativeBack()); // su telefono l'editor occupa tutto lo schermo: si esce con X o indietro
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => ({ pl: document.querySelectorAll('.plO').length, oc: document.querySelectorAll('.ocC').length, txt: ([...document.querySelectorAll('.plO')].pop() || { innerText: '' }).innerText.slice(0, 40) }));
    ok((st.oc === 1 && st.pl === before) !== (st.oc === 0 && st.pl === before + 1), `${w} editor piano con titolo scritto: una sola conferma (${st.oc ? 'generale' : 'del modulo'}), editor ancora aperto ${JSON.stringify(st)}`);
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? `FALLITI ${bad}` : 'TUTTO OK'); process.exit(bad ? 1 : 0); })();
