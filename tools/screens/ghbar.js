// Barra Annulla/Ripeti spostabile e riducibile, Supabase finto: node tools/screens/ghbar.js
// Telefono (tocchi veri via CDP), "APK" con barra di sistema 48 px, computer col mouse, cliente (nessuna barra).
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const CASES = [['pro', 390, 'tel'], ['pro', 390, 'apk'], ['pro', 820, 'tablet'], ['pro', 1440, 'desk'], ['client', 390, 'tel']];
  for (const [role, w, kind] of CASES) {
    const mob = w < 1000, tag = `${role}-${w}-${kind}`, H = mob ? 844 : 900, sab = kind === 'apk' ? 48 : 0;
    const p = await page(b, { role, w, h: H, mobile: mob, sab });
    await p.goto(`${origin}/#clienti`); await p.waitForTimeout(2500);
    if (sab) await p.evaluate(s => document.documentElement.style.setProperty('--sab', s + 'px'), sab);
    const bar = p.locator('.ghBar');
    if (role === 'client') { ok(await bar.count() === 0, tag + ' cliente: nessuna barra Annulla/Ripeti'); await p.context().close(); continue; }
    ok(await bar.isVisible(), tag + ' barra visibile');
    const box = () => bar.boundingBox();
    const b0 = await box(); ok(b0.x + b0.width > w - 20, tag + ' posizione iniziale in basso a destra come prima');
    const cdp = mob ? await p.context().newCDPSession(p) : null;
    const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const drag = async (x0, y0, x1, y1) => {
      if (mob) { await touch('touchStart', x0, y0); for (let i = 1; i <= 10; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await p.waitForTimeout(16); } await touch('touchEnd'); }
      else { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await p.mouse.up(); }
      await p.waitForTimeout(250);
    };
    const tap = async loc => { const r = await loc.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; if (mob) { await touch('touchStart', x, y); await touch('touchEnd'); } else await p.mouse.click(x, y); await p.waitForTimeout(250); };
    // azione finta da annullare
    await p.evaluate(() => { window.__u = 0; window.__r = 0; GHIST.record('Prova', () => { window.__u++; }, () => { window.__r++; }); });
    await p.waitForTimeout(100);
    await tap(bar.locator('[data-gh=undo]'));
    ok(await p.evaluate(() => window.__u) === 1, tag + ' un tocco su Annulla annulla ancora');
    await tap(bar.locator('[data-gh=redo]'));
    ok(await p.evaluate(() => window.__r) === 1, tag + ' un tocco su Ripeti ripete ancora');
    await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; }); // l'avviso "Ripetuto" copre il basso dello schermo per qualche secondo
    // trascinamento partendo proprio sopra Annulla: si sposta e NON annulla
    const u = await bar.locator('[data-gh=undo]').boundingBox();
    await drag(u.x + u.width / 2, u.y + u.height / 2, 120, 200);
    const b1 = await box();
    ok(Math.abs(b1.y - (200 - (u.y + u.height / 2 - b0.y))) < 6 && b1.x < b0.x - 50, tag + ` spostata in alto a sinistra (${Math.round(b1.x)},${Math.round(b1.y)})`);
    ok(await p.evaluate(() => window.__u) === 1, tag + ' il trascinamento non ha premuto Annulla');
    ok(await p.evaluate(() => !!localStorage.getItem('ghBarPos')), tag + ' posizione salvata');
    if (kind === 'tel') await p.screenshot({ path: `${__dirname}/out/ghbar-${tag}-spostata.png` });
    // secondo trascinamento (col mouse Chrome dava pointercancel al secondo)
    await drag(b1.x + 8, b1.y + b1.height / 2, b1.x + 8 + 30, b1.y + b1.height / 2 + 120);
    const b2 = await box(); ok(Math.abs(b2.y - b1.y - 120) < 6, tag + ' secondo trascinamento ok');
    // oltre i bordi: resta dentro lo schermo e sopra la barra di sistema
    await drag(b2.x + 8, b2.y + b2.height / 2, w + 300, H + 300);
    const b3 = await box(); ok(b3.x + b3.width <= w - 7 && b3.y + b3.height <= H - sab - 7, tag + ` non esce dallo schermo né sotto la barra di sistema (fondo ${Math.round(b3.y + b3.height)} / ${H - sab})`);
    await drag(b3.x + 8, b3.y + b3.height / 2, -300, -300);
    const b4 = await box(); ok(b4.x >= 7 && b4.y >= 7, tag + ' non esce in alto a sinistra');
    await drag(b4.x + 8, b4.y + b4.height / 2, w / 2, H / 2);
    // riduci
    await p.waitForTimeout(+(process.env.WT || 0));
    const bf = await box();
    if (process.env.DBG) { const q = await bar.locator('[data-gh=min]').boundingBox(); console.log(q, await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.outerHTML.slice(0, 160); }, [q.x + q.width / 2, q.y + q.height / 2])); await p.evaluate(() => { window.__l = []; ['pointerdown','pointerup','click','pointercancel'].forEach(t => document.addEventListener(t, e => __l.push(t + ' ' + (e.target.dataset && e.target.dataset.gh || e.target.className)), true)); }); }
    await tap(bar.locator('[data-gh=min]'));
    if (process.env.DBG) console.log(await p.evaluate(() => __l));
    const m1 = await box();
    ok(await bar.evaluate(e => e.classList.contains('min')) && m1.width < 60, tag + ` ridotta a tondino (${Math.round(m1.width)} px)`);
    ok(Math.abs((m1.x + m1.width) - (bf.x + bf.width)) < 3, tag + ' ridotta resta allo stesso bordo destro');
    if (kind === 'tel') await p.screenshot({ path: `${__dirname}/out/ghbar-${tag}-ridotta.png` });
    // il tondino si sposta e con un tocco si riapre
    await drag(m1.x + m1.width / 2, m1.y + m1.height / 2, m1.x + m1.width / 2 - 100, m1.y + m1.height / 2 + 150);
    const m2 = await box();
    ok(Math.abs(m2.y - m1.y - 150) < 6 && await bar.evaluate(e => e.classList.contains('min')), tag + ' tondino spostato senza riaprirsi');
    // ricarica: posizione e stato ridotto ricordati
    await p.reload(); await p.waitForTimeout(2500);
    if (sab) await p.evaluate(s => document.documentElement.style.setProperty('--sab', s + 'px'), sab);
    const m3 = await box();
    ok(await bar.evaluate(e => e.classList.contains('min')) && Math.abs(m3.x - m2.x) < 4 && Math.abs(m3.y - m2.y) < 4, tag + ' dopo riavvio: ancora ridotta e nello stesso punto');
    await tap(bar.locator('[data-gh=open]'));
    const o = await box();
    ok(!(await bar.evaluate(e => e.classList.contains('min'))) && o.width > 150 && await bar.locator('[data-gh=undo]').isVisible(), tag + ' un tocco la riapre');
    ok(o.x >= 7 && o.x + o.width <= w - 7, tag + ' riaperta resta dentro lo schermo');
    // rotazione/ridimensionamento: resta dentro
    await p.setViewportSize({ width: H, height: w }); await p.waitForTimeout(400);
    const r = await box(); ok(r.x + r.width <= H - 7 && r.y + r.height <= w - 7, tag + ' dopo rotazione resta dentro lo schermo');
    await p.setViewportSize({ width: w, height: H }); await p.waitForTimeout(300);
    // con una conferma aperta la barra si nasconde ancora (regola r44)
    await p.evaluate(() => { const d = document.createElement('div'); d.className = 'xo'; d.id = 'tstXo'; document.body.appendChild(d); }); await p.waitForTimeout(200);
    ok(!(await bar.isVisible()), tag + ' nascosta con una conferma aperta');
    await p.evaluate(() => document.getElementById('tstXo').remove()); await p.waitForTimeout(200);
    ok(await bar.isVisible(), tag + ' torna visibile dopo');
    if (kind === 'desk') await p.screenshot({ path: `${__dirname}/out/ghbar-${tag}.png` });
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTUTTO OK'); process.exit(fail ? 1 : 0);
})();
