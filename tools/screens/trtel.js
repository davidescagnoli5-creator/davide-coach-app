// Allenamento → Completati leggibile su telefono, tablet e PC (protezione r208): node tools/screens/trtel.js
// Linguette in alto mai strette o tagliate (scritta intera, altezza normale), filtro clienti leggibile,
// «Visto/Non visto» sotto la riga su telefono, anche con il testo di sistema ingrandito (130%).
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const now = Date.now();
const extra = (role, { PRO, CL }) => ({ workout_logs: [0, 1].map(i => ({ id: 900 + i, client_id: CL(i), pro_id: PRO, name: 'Blocco di Realizzazione - UOMO - Principiante - 3xweek | Dicembre 2026 · Upper 1 · sett. 1', done_at: new Date(now - i * 36e5).toISOString(), feeling: 4, seen_at: i ? new Date(now).toISOString() : null, data: [{ ex: 1, sets: [{ load: 60, reps: 8, done: true }] }] })) });
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob, z, tag] of [[360, 780, true, 1, 'tel-360'], [412, 915, true, 1.3, 'tel-412-testo130'], [820, 1180, true, 1, 'tablet'], [1440, 900, false, 1, 'pc']]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra });
    if (z > 1) await p.addInitScript(z => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{-webkit-text-size-adjust:${z * 100}%!important;text-size-adjust:${z * 100}%!important}`; document.head.appendChild(s); }), z);
    await p.goto(origin + '/#allenamento'); await p.waitForTimeout(5000);
    const r = await p.evaluate(() => { const t = document.querySelector('#tr .tr-tabs'); if (!t) return null; const bs = [...t.querySelectorAll(':scope>button')];
      const sel = document.querySelector('#trDoneC'); const row = document.querySelector('#tr .trLogR'); const it = row && row.querySelector('.tr-it'), sn = row && row.querySelector('.trSeen');
      return { cut: bs.filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.innerText.trim()), tall: bs.filter(x => x.getBoundingClientRect().height > 64).map(x => x.innerText.trim()), n: bs.length,
        sel: sel ? Math.round(sel.getBoundingClientRect().width) : -1, below: it && sn ? sn.getBoundingClientRect().top >= it.getBoundingClientRect().bottom - 1 : null, snH: sn ? Math.round(sn.getBoundingClientRect().height) : 0 }; });
    ok(r && r.n >= 5, tag + ' linguette di Allenamento presenti', r);
    if (!r) { await p.context().close(); continue; }
    ok(!r.cut.length, tag + ' nessuna linguetta con scritta tagliata', r.cut);
    ok(!r.tall.length, tag + ' linguette di altezza normale', r.tall);
    ok(r.sel >= 140, tag + ' filtro clienti leggibile', r.sel);
    if (w <= 600) ok(r.below === true && r.snH <= 60, tag + ' Visto/Non visto sotto la riga', r);
    await p.screenshot({ path: `${__dirname}/out/trtel-${tag}.png` }); await p.context().close();
  }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
