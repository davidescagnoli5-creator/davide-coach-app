// Idee e segnalazioni ricontrollate il 24/12: #36 Mirko e #24 Federica (finestre sotto la barra in alto, non dietro),
// #9 Fabiana («Altre attività» in Allenamento anche riaprendo l'app), #23 e #33 Federica (riquadro vuoto in Oggi, blocco scuro nella ricerca alimenti).
// node tools/screens/idee-2412.js [cartella]
const { serve, page, fx } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const cli = prefs => ({ profiles: fx('client').profiles.map((x, i) => i ? x : { ...x, prefs }) });
const TUTTE = 'oggi idee nutrizione integrazione messaggi allenamento profilo mappa checkin progressi foto bacheca community coach quasar agenda anamnesi dispositivi abbonamento attivita'.split(' ').map(k => 'k:' + k).concat(['more', 'bell', 'nvCfg']);
const MIRKO = { navMode: 'gruppi', navEdit: { side: { vis: {}, items: [], order: [] }, tabs: { vis: {}, items: [], order: TUTTE } } };
// riquadro della finestra rispetto alla barra in alto e al fondo dello schermo
const box = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), M = document.querySelector('#mobTop').getBoundingClientRect();
  e.scrollTop = 1e6; const last = [...e.querySelectorAll('a,button,input')].filter(x => x.offsetParent).pop(), q = last && last.getBoundingClientRect();
  const out = { sotto: Math.round(r.top - M.bottom), fondo: Math.round(innerHeight - r.bottom), ultimo: q ? Math.round(innerHeight - q.bottom) : 0, scorre: e.scrollHeight > e.clientHeight + 1 }; e.scrollTop = 0; return out; }, sel);
const dentro = r => !!r && r.sotto >= 0 && r.fondo >= 0 && r.ultimo >= 0;
(async () => {
  const srv = await serve(9000 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const mk = async (prefs, w, h, o = {}) => { const p = await page(b, { role: 'client', w, h, mobile: true, extra: () => ({ messages: [], plan_messages: [], ...cli(prefs) }), ...o });
    p.on('pageerror', e => ok(false, 'nessun errore nella pagina', e.message)); await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pmC{display:none!important}'; document.head.appendChild(s); })); return p; };
  await Promise.all([
    // #36: pannelli della barra, su schermo normale e basso, con e senza la barra di sistema dell'app Android
    ...[[493, 1000, 1], [360, 560, 0]].map(async ([w, h, sab]) => { const p = await mk(MIRKO, w, h, { sab }), n = `${w}x${h}`; await p.goto(O + '/#messaggi'); await p.waitForFunction(() => window.NAVED && document.body.classList.contains('mobCli')); await p.waitForTimeout(1500);
      await p.evaluate(() => document.querySelector('#tabs .nvMore').click()); /* con tutte le voci in vista il tasto è nascosto */ await p.waitForTimeout(400); let r = await box(p, '.nvMs .bx'); ok(dentro(r), `${n} pannello «Altro» sotto la barra in alto, si arriva all'ultima voce`, r); await p.screenshot({ path: `${OUT}/2412-altro-${w}.png` });
      await p.evaluate(() => document.querySelectorAll('.nvMs').forEach(x => x.remove())); await p.evaluate(() => NAVED.open('tabs')); await p.waitForTimeout(400);
      r = await box(p, '.nvE .bx'); ok(dentro(r), `${n} «Modifica la barra» sotto la barra in alto`, r); await p.screenshot({ path: `${OUT}/2412-modifica-${w}.png` });
      const x = await p.evaluate(() => { const c = [...document.querySelectorAll('.nvE .bx button')].find(b => /×|✕|Chiudi/.test(b.textContent + (b.getAttribute('aria-label') || ''))); if (!c) return 'manca'; const q = c.getBoundingClientRect(); return c.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)); }); ok(x === true, `${n} il pulsante per chiudere si può toccare`, x);
      await p.evaluate(() => document.querySelectorAll('.nvE').forEach(x => x.remove()));
      // finestra di un gruppo con testo molto grande: deve scorrere
      await p.evaluate(() => { const o = document.createElement('div'); o.className = 'cpSh'; o.innerHTML = '<div class="bx"><b>Gruppo</b>' + Array.from({ length: 9 }, (_, i) => `<a href="#oggi" style="font-size:34px;padding:30px">Voce ${i + 1}</a>`).join('') + '</div>'; document.body.appendChild(o); });
      r = await box(p, '.cpSh .bx'); ok(dentro(r) && r.scorre, `${n} finestra del gruppo con testo grande: scorre fino in fondo`, r); await p.context().close(); }),
    // #24: campo della ricerca visibile per intero; #33: niente blocco scuro dietro i pulsanti
    (async () => { const p = await mk({}, 392, 850); await p.goto(O + '/#nutrizione'); await p.waitForTimeout(3000);
      await p.locator('#mobTop button[aria-label*="erca" i]').first().click(); await p.waitForSelector('.nsO input'); await p.waitForTimeout(400);
      const r = await p.evaluate(() => { const i = document.querySelector('.nsO input').getBoundingClientRect(), M = document.querySelector('#mobTop').getBoundingClientRect(); return Math.round(i.top - M.bottom); }); ok(r >= 0, 'campo della ricerca sotto la barra in alto', r); await p.screenshot({ path: `${OUT}/2412-cerca.png` });
      await p.evaluate(() => { document.querySelectorAll('.nsO').forEach(x => x.remove()); DIARY.pick("Pranzo"); }); await p.waitForSelector('.dyO .seg'); await p.waitForTimeout(400);
      const s = await p.evaluate(() => [...document.querySelectorAll('.dyO .seg')].map(e => getComputedStyle(e).backgroundColor)); ok(s.every(c => c === 'rgba(0, 0, 0, 0)'), 'ricerca alimenti: nessun blocco scuro dietro i pulsanti', s);
      ok(dentro(await box(p, '.dyO .bx')), 'ricerca alimenti sotto la barra in alto'); await p.screenshot({ path: `${OUT}/2412-alimenti.png` }); await p.context().close(); })(),
    // #9: riaprendo l'app su Allenamento il riquadro c'è, in vista semplice e completa
    ...[{ simple: false }, {}].map(async (prefs, i) => { const p = await mk(prefs, 392, 850), n = i ? 'vista semplice' : 'vista completa'; await p.goto(O + '/#allenamento'); await p.waitForTimeout(3000);
      const v = () => p.evaluate(() => { const e = [...document.querySelectorAll('[id=atvTrIn]')], M = document.querySelector('#mobTop').getBoundingClientRect(); if (e.length !== 1 || !e[0].offsetParent) return e.length; const B = e[0].querySelector('[data-atv-new]').getBoundingClientRect(); return B.width > 40 && B.right <= innerWidth && B.top >= M.bottom && !e[0].closest('.ptLine') ? 'ok' : [B.x, B.y, B.right]; });
      let r = await v(); ok(r === 'ok', `${n}: «Altre attività» in Allenamento`, r);
      for (let k = 1; k < 4; k++) { await p.reload(); await p.waitForTimeout(3000); r = await v(); ok(r === 'ok', `${n}: c'è ancora alla riapertura ${k}`, r); }
      await p.screenshot({ path: `${OUT}/2412-attivita-${i}.png` }); await p.locator('#atvTrIn [data-atv-new]').click(); await p.waitForSelector('.atvF'); ok(await p.locator('.atvF').isVisible(), `${n}: «Registra» apre il modulo`); await p.context().close(); }),
    // #23: in Oggi mai un riquadro «Da fare» vuoto, né due
    (async () => { const p = await mk({ simple: false }, 392, 850);
      await p.addInitScript(() => { window.__v = 0; const f = () => { document.querySelectorAll('[id=cmpBox]').forEach(e => { if (!e.closest('.dcSnap') && e.offsetParent && !e.innerText.trim()) window.__v++; }); requestAnimationFrame(f); }; f(); });
      await p.goto(O + '/#oggi'); await p.waitForTimeout(4000); for (let k = 0; k < 3; k++) { const r = await p.evaluate(() => [window.__v, [...document.querySelectorAll('[id=cmpBox]')].filter(e => e.offsetParent).length]); ok(!r[0] && r[1] <= 1, `Oggi, apertura ${k + 1}: nessun riquadro vuoto`, r); await p.reload(); await p.waitForTimeout(4000); }
      await p.context().close(); })(),
  ]);
  await b.close(); srv.close(); console.log(bad ? `${bad} ERRORI` : 'TUTTO OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
