// Microfono come WhatsApp (holdmic.js) su telefono 390 px, Supabase finto, tocchi veri (CDP Input.dispatchTouchEvent): node tools/screens/holdmic.js
// Genera piani con AI (#coach), Dave (assist.js), campi dei piani (dictate.js)
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true });
  await p.addInitScript(() => {
    class FakeSR { constructor() { window.__srs = (window.__srs || []); window.__srs.push(this); this.on = false; } start() { this.on = true; window.__sr = this; window.__starts = (window.__starts || 0) + 1; } stop() { this.on = false; setTimeout(() => this.onend && this.onend(), 30); } abort() { this.on = false; setTimeout(() => this.onend && this.onend(), 30); } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    window.__say = parts => { const r = window.__sr; if (!r || !r.onresult) return false; const results = parts.map(([t, fin]) => Object.assign([{ transcript: t }], { isFinal: !!fin })); r.onresult({ resultIndex: 0, results }); return true; };
    window.__silence = () => { const r = window.__sr; r.on = false; r.onend && r.onend(); }; // il telefono chiude il riconoscimento dopo una pausa
  });
  let calls = 0; await p.route(/\/api\/(coach|generate)/, r => { calls++; r.fulfill({ json: { reply: 'ok', actions: [] } }); });
  const cdp = await p.context().newCDPSession(p);
  const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const center = async s => { const r = await p.locator(s).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const press = async s => { const [x, y] = await center(s); await T('touchStart', x, y); return [x, y]; };
  const move = async (x, y, dx, dy) => { for (let i = 1; i <= 6; i++) { await T('touchMove', x + dx * i / 6, y + dy * i / 6); await p.waitForTimeout(16); } };
  const tap = async s => { const [x, y] = await press(s); await p.waitForTimeout(60); await T('touchEnd', x, y); await p.waitForTimeout(150); };
  const recOn = s => p.evaluate(s => document.querySelector(s).classList.contains('rec'), s);
  const scrollY = () => p.evaluate(() => [scrollY, ...[...document.querySelectorAll('*')].filter(e => e.scrollTop > 0 && e.tagName !== 'TEXTAREA').map(e => e.scrollTop)].join(','));

  await p.goto(`${origin}/#coach`); await p.waitForTimeout(3000);
  await p.evaluate(() => { const b = document.getElementById('cvAu'); if (/: sì/.test(b.textContent)) b.click(); }); // «Invio solo con il tasto Invia», come sullo schermo di Davide
  const MIC = '#v-coach .cv-mic', TA = '#ci';
  await p.locator(MIC).scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  ok(await p.evaluate(s => getComputedStyle(document.querySelector(s)).touchAction === 'none', MIC), 'A0 il microfono non fa scorrere la pagina (touch-action none)');
  // A1 tieni premuto: ascolta finché tieni, pagina ferma, rilasci = fermo
  const s0 = await scrollY();
  let [x, y] = await press(MIC); await p.waitForTimeout(400);
  ok(await recOn(MIC), 'A1 tenendo premuto il microfono si accende');
  ok(await p.evaluate(() => !!document.querySelector('.hmTip')), 'A1 compare «Scorri su per bloccare · ‹ annulla»');
  await p.waitForTimeout(400); ok(await p.evaluate(() => !document.querySelector('.ecS') || !document.querySelector('.ecS').offsetParent), 'A1 tenendo premuto non si apre il menu colore');
  await p.screenshot({ path: `${__dirname}/out/holdmic-tenuto.png` });
  await p.evaluate(() => __say([['dimagrimento 1900 kcal', true]])); await p.waitForTimeout(80);
  await p.evaluate(() => __silence()); await p.waitForTimeout(120); // pausa mentre tieni: deve continuare
  ok(await recOn(MIC), 'A1 pausa mentre tieni premuto: continua ad ascoltare');
  await p.evaluate(() => __say([['niente lattosio', true]])); await p.waitForTimeout(80);
  await move(x, y, 4, -20); // piccolo tremolio del dito: non blocca
  ok(await scrollY() === s0, 'A1 la pagina non scorre mentre tieni premuto (' + s0 + ' → ' + await scrollY() + ')');
  await T('touchEnd', x, y); await p.waitForTimeout(250);
  ok(!(await recOn(MIC)), 'A1 rilasci: il microfono si ferma');
  const v1 = await p.inputValue(TA); ok(/1900 kcal/.test(v1) && /lattosio/.test(v1), 'A1 testo detto nel campo: «' + v1 + '»');
  ok(calls === 0, 'A1 con «Invio solo con il tasto Invia» non parte niente da solo');
  // A2 scorri su = bloccato, poi tocco = fermo
  await p.fill(TA, ''); [x, y] = await press(MIC); await p.waitForTimeout(300); await move(x, y, 0, -90); await T('touchEnd', x, y - 90); await p.waitForTimeout(250);
  ok(await recOn(MIC), 'A2 scorri su e lasci: resta acceso (bloccato)');
  await p.screenshot({ path: `${__dirname}/out/holdmic-bloccato.png` });
  await p.evaluate(() => __say([['programma 8 settimane', true]])); await p.waitForTimeout(1500);
  ok(await recOn(MIC), 'A2 bloccato: continua senza dito');
  await tap(MIC); await p.waitForTimeout(250);
  ok(!(await recOn(MIC)), 'A2 tocco: si ferma'); ok(/8 settimane/.test(await p.inputValue(TA)), 'A2 testo nel campo');
  // A3 scorri a sinistra = annulla
  await p.fill(TA, 'testo di prima'); [x, y] = await press(MIC); await p.waitForTimeout(300); await p.evaluate(() => __say([['da buttare', false]])); await p.waitForTimeout(50);
  await move(x, y, -140, 0); await T('touchEnd', x - 140, y); await p.waitForTimeout(250);
  ok(!(await recOn(MIC)) && (await p.inputValue(TA)) === 'testo di prima', 'A3 scorri a sinistra: annullato, resta il testo di prima («' + await p.inputValue(TA) + '»)');
  // A4 tocco breve come prima: tocca = acceso, ritocca = fermo
  await p.fill(TA, ''); await tap(MIC); ok(await recOn(MIC), 'A4 tocco breve: acceso come prima');
  await p.evaluate(() => __say([['ciao', true]])); await tap(MIC); await p.waitForTimeout(200);
  ok(!(await recOn(MIC)) && /ciao/i.test(await p.inputValue(TA)), 'A4 secondo tocco: fermo, testo nel campo');
  // A5 Invia durante la dettatura bloccata: parte subito
  await p.fill(TA, ''); [x, y] = await press(MIC); await p.waitForTimeout(300); await move(x, y, 0, -90); await T('touchEnd', x, y - 90); await p.waitForTimeout(200);
  await p.evaluate(() => __say([['genera il piano', false]])); await p.waitForTimeout(80);
  await tap('#cf button.btn'); await p.waitForTimeout(600);
  ok(!(await recOn(MIC)), 'A5 Invia con microfono bloccato: dettatura chiusa');
  ok(await p.evaluate(() => [...document.querySelectorAll('#msgs .m')].some(m => /genera il piano/.test(m.textContent))), 'A5 il messaggio è partito');

  // B Dave
  await p.evaluate(() => ASSIST.open(null)); await p.waitForTimeout(500);
  const DM = '#asPn .asF [data-a="mic"]', DT = '#asPn .asF textarea';
  ok(await p.evaluate(s => document.querySelector(s).classList.contains('hmB'), DM), 'B0 microfono di Dave agganciato');
  [x, y] = await press(DM); await p.waitForTimeout(350); ok(await recOn(DM), 'B1 Dave: tenendo premuto ascolta');
  await p.evaluate(() => __say([['crea un piano', true]])); await p.evaluate(() => __silence()); await p.waitForTimeout(100);
  ok(await recOn(DM), 'B1 pausa mentre tieni: continua'); await p.evaluate(() => __say([['per Luca', true]])); await p.waitForTimeout(60);
  await T('touchEnd', x, y); await p.waitForTimeout(250);
  ok(!(await recOn(DM)) && /crea un piano/i.test(await p.inputValue(DT)) && /Luca/.test(await p.inputValue(DT)), 'B1 rilasci: fermo, testo «' + await p.inputValue(DT) + '»');
  const before = calls; [x, y] = await press(DM); await p.waitForTimeout(300); await move(x, y, 0, -90); await T('touchEnd', x, y - 90); await p.waitForTimeout(300);
  ok(await recOn(DM), 'B2 Dave: scorri su = bloccato'); await p.screenshot({ path: `${__dirname}/out/holdmic-dave-bloccato.png` });
  await tap(DM); await p.waitForTimeout(250); ok(!(await recOn(DM)) && calls === before, 'B2 tocco = fermo, nessun invio');
  await p.fill(DT, ''); await tap(DM); ok(await recOn(DM), 'B3 tocco breve come prima'); await tap(DM); await p.waitForTimeout(200); ok(!(await recOn(DM)), 'B3 ritocco = fermo');
  await p.evaluate(() => ASSIST.close && ASSIST.close());

  // C campo dei piani (dictate.js)
  await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:120px;left:20px;width:340px;z-index:99999;background:#fff;padding:6px'; const t = document.createElement('textarea'); t.setAttribute('data-dict', ''); t.id = 'tdict'; d.appendChild(t); document.body.appendChild(d); });
  await p.waitForTimeout(300); const CM = '.dcW:has(#tdict) .dcM';
  [x, y] = await press(CM); await p.waitForTimeout(350); ok(await recOn(CM), 'C1 campo piano: tenendo premuto ascolta');
  await p.evaluate(() => __say([['nota per la fase', true]])); await p.waitForTimeout(50); await move(x, y, -140, 0); await T('touchEnd', x - 140, y); await p.waitForTimeout(250);
  ok(!(await recOn(CM)) && (await p.inputValue('#tdict')) === '', 'C1 scorri a sinistra = annullato');
  [x, y] = await press(CM); await p.waitForTimeout(350); await p.evaluate(() => __say([['riscaldamento 10 minuti', true]])); await T('touchEnd', x, y); await p.waitForTimeout(250);
  ok(/riscaldamento 10 minuti/i.test(await p.inputValue('#tdict')), 'C2 rilasci: testo nel campo');
  console.log(fail ? `\n${fail} ERRORI` : '\nTUTTO OK'); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
