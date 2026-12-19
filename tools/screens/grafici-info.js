// Segnalino ⓘ su ogni grafico (r225, Davide 19/12): ogni grafico di cliente e coach ha il suo ⓘ con «Come leggere il grafico»,
// i titoli si leggono anche con un colore del testo scelto per «Tutta l'app» (bianco sulle note, caso reale di Davide),
// le date sotto i grafici non si accavallano, l'orario di addormentamento è in ore:minuti.
// node tools/screens/grafici-info.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fail++; };
const day = d => new Date(Date.now() - d * 864e5).toISOString();
const extra = (role, { PRO, CL }) => ({
  health_days: Array.from({ length: 30 }, (_, i) => ({ client_id: CL(0), day: day(i).slice(0, 10), updated_at: day(i), data: { sleepMin: 400 + (i % 5) * 12, remMin: 90, deepMin: 70, lightMin: 220, awakeMin: 25, readiness: 70 + (i % 7), hrv: 50 + (i % 6), rhr: 52, steps: 7000 + i * 120, weight: 80 - i * 0.05 } })),
  workout_logs: [0, 1, 2, 3].map(i => ({ id: 900 + i, client_id: CL(0), pro_id: PRO, workout_id: 10, name: 'Upper 1', done_at: day(30 - i * 7), seen_at: day(0),
    data: [{ ex: 1, name: 'Panca piana con bilanciere', sets: [{ done: true, load: 60 + i * 2.5, reps: 8 }] }] }))
});
const seed = () => { const D = [], t = new Date(); for (let i = 34; i >= 0; i--) { const d = new Date(t); d.setDate(t.getDate() - i); const r = Math.sin(i) * 30;
  D.push({ day: d.toISOString().slice(0, 10), sleepMin: 420 + r, remMin: 90 + r / 3, deepMin: 70, lightMin: 230, awakeMin: 30, bedStart: (i % 3 ? '23:' : '00:') + String((i * 7) % 60).padStart(2, '0'),
    readiness: 75 + Math.round(r / 4), hrv: 55, rhr: 52, steps: 8000 + i * 90, weight: 78.2 - i * 0.02, fat: 18, activeMin: 40, spo2: 97 }); } return D; };
// controlli comuni dentro la pagina: grafici senza ⓘ, date accavallate, titoli illeggibili
const audit = root => {
  const R = document.querySelector(root) || document;
  const sv = [...R.querySelectorAll('svg[role=img]')].filter(s => !s.hasAttribute('data-noinfo') && s.getAttribute('aria-hidden') !== 'true' && s.querySelector('polyline,polygon,rect,circle > title') && s.getClientRects().length);
  const noInfo = sv.filter(s => !s.dataset.miChk).map(s => s.getAttribute('aria-label') || s.outerHTML.slice(0, 80));
  const over = []; sv.forEach(s => { const T = [...s.querySelectorAll('text')].map(t => ({ t: t.textContent, r: t.getBoundingClientRect() })).filter(x => x.r.width);
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i].r, b = T[j].r; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over.push(T[i].t + ' / ' + T[j].t); } });
  const lum = c => { const m = (c.match(/[\d.]+/g) || []).map(Number); const v = m.slice(0, 3).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const bgOf = el => { for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; const a = (c.match(/[\d.]+/g) || []).map(Number); if (a.length && (a.length < 4 || a[3] > .85)) return c; } return 'rgb(255,255,255)'; };
  const tit = [...R.querySelectorAll('[data-mi-ch]')].filter(t => t.getClientRects().length);
  const low = tit.map(t => { const x = lum(getComputedStyle(t).color), y = lum(bgOf(t)); return { t: t.textContent.trim().slice(0, 30), c: (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }; }).filter(o => o.c < 3);
  return { n: sv.length, noInfo, over: over.slice(0, 6), low, tit: tit.map(t => t.textContent.replace('ⓘ', '').trim().slice(0, 30)) };
};
(async () => { const srv = await serve(9420 + Math.floor(Math.random() * 30)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    // cliente con il bianco sulle note per tutta l'app (come nel profilo di Davide)
    const p = await page(b, { role: 'client', w, h, mobile: w < 500 });
    await p.addInitScript(D => { window.__HD = D; if (!localStorage.getItem('giT')) { localStorage.setItem('dcTheme', JSON.stringify({ bg: '#f8fafc', el: { 'grp:a|p.note': { fg: '#ffffff' } } })); localStorage.setItem('giT', '1'); } }, seed());
    await p.goto(origin + '/#profilo'); await p.waitForTimeout(2500);
    await p.addStyleTag({ content: '.upd{display:none!important}' });
    await p.evaluate(() => { document.querySelectorAll('.pmC').forEach(e => e.remove()); window.HDAYS = () => window.__HD; renderHealthProfile(); });
    await p.waitForTimeout(1200); await p.evaluate(() => document.querySelectorAll('#pfHealth details').forEach(d => d.open = true)); await p.waitForTimeout(1500);
    const a = await p.evaluate(audit, '#pfHealth');
    ok(a.n >= 12, `cliente ${w}: grafici della salute presenti`, a.n);
    ok(!a.noInfo.length, `cliente ${w}: ogni grafico ha il segnalino ⓘ`, a.noInfo);
    ok(['Durata del sonno', 'Composizione delle fasi', 'Orario di addormentamento', 'Readiness:', 'Passi'].every(x => a.tit.some(t => t.startsWith(x))), `cliente ${w}: ⓘ su durata, fasi, addormentamento, readiness, passi`, a.tit);
    ok(!a.over.length, `cliente ${w}: scritte dei grafici che non si accavallano`, a.over);
    ok(!a.low.length, `cliente ${w}: titoli dei grafici leggibili anche col bianco su tutta l'app`, a.low);
    const bed = await p.evaluate(() => { const t = document.querySelector('#pfHealth [data-mi=addormentamento]'); const s = t && t.closest('p').nextElementSibling; return s ? [...s.querySelectorAll('svg text')].map(x => x.textContent).slice(0, 2) : null; });
    ok(bed && bed.every(x => /^\d\d:\d\d$/.test(x)), `cliente ${w}: orario di addormentamento in ore:minuti`, bed);
    await p.click('#pfHealth [data-mi=addormentamento]'); await p.waitForTimeout(300);
    const pop = await p.evaluate(() => (document.querySelector('#miOv') || {}).innerText || '');
    ok(/Orario di addormentamento/.test(pop) && /Come leggere il grafico/.test(pop), `cliente ${w}: il segnalino apre la spiegazione con la lettura del grafico`, pop.slice(0, 200));
    await p.screenshot({ path: `tools/screens/out/grafici-info-${w}.png` });
    await p.evaluate(() => document.getElementById('miOv') && document.getElementById('miOv').remove());
    await p.click('#pfHealth [data-mi=readiness][data-mi-ch]'); await p.waitForTimeout(300);
    const pop2 = await p.evaluate(() => (document.querySelector('#miOv') || {}).innerText || '');
    ok(/prontezza/.test(pop2) && /Come leggere il grafico/.test(pop2), `cliente ${w}: anche le spiegazioni già esistenti (Readiness) ora dicono come leggere il grafico`, pop2.slice(0, 160));
    await p.evaluate(() => document.getElementById('miOv') && document.getElementById('miOv').remove());
    // statistiche del cliente
    await p.goto(origin + '/#progressi'); await p.waitForTimeout(3000);
    const st = await p.evaluate(() => { const L = [...document.querySelectorAll('.stCh .stT')]; return { n: L.length, no: L.filter(x => !x.dataset.mi).map(x => x.innerText.slice(0, 30)), ch: L.filter(x => x.dataset.miCh).length }; });
    ok(st.n === 0 || (!st.no.length && st.ch === st.n), `cliente ${w}: statistiche con ⓘ e lettura del grafico`, st);
    await p.close();
    // coach: scheda cliente (Statistiche, Storico pesi)
    const q = await page(b, { role: 'pro', w, h, mobile: w < 500, extra });
    await q.goto(origin + '/#clienti'); await q.waitForTimeout(3000);
    for (const t of ['st', 'pesi']) {
      await q.evaluate(([id, t]) => window.COACHAPP && COACHAPP.open(id, t), ['00000000-0000-4000-8000-000000000100', t]); await q.waitForTimeout(1800);
      await q.evaluate(t => { const x = document.querySelector(`.caClientTabs [data-t="${t}"]`); if (x && !x.classList.contains('on')) x.click(); }, t); await q.waitForTimeout(2500);
      await q.waitForTimeout(1500); const sm = q.locator('#caCB details.cpExF summary'); if (await sm.count()) { await sm.first().click(); await q.waitForTimeout(800); }
      const c = await q.evaluate(audit, '#caCB');
      const s2 = await q.evaluate(() => { const L = [...document.querySelectorAll('#caCB .stCh .stT')]; return L.filter(x => !x.dataset.mi || !x.dataset.miCh).length; });
      if (t === 'pesi') ok(c.n >= 1, `coach ${w}: grafico dell'esercizio presente nello Storico pesi`, c.n);
      ok(!c.noInfo.length && !s2, `coach ${w}: scheda cliente «${t}», ogni grafico ha il segnalino ⓘ`, { c, s2 });
      ok(!c.over.length, `coach ${w}: scheda cliente «${t}», scritte dei grafici che non si accavallano`, c.over);
      console.log(`     ${t}: grafici svg ${c.n}, statistiche ${await q.evaluate(() => document.querySelectorAll('#caCB .stCh').length)}`);
    }
    // anteprima «Dati salute» del cliente (preview.js)
    await q.evaluate(() => window.CLIENTPREVIEW && CLIENTPREVIEW('00000000-0000-4000-8000-000000000100', 'Cliente di prova')); await q.waitForTimeout(3500);
    await q.evaluate(() => document.querySelectorAll('[data-pv-body] details:not([open]) > summary').forEach(s => s.click())); await q.waitForTimeout(1200);
    const pv = await q.evaluate(audit, '[data-pv-body]');
    ok(pv.n > 0 && !pv.noInfo.length, `coach ${w}: anteprima Dati salute del cliente, ogni grafico ha il segnalino ⓘ`, pv);
    ok(!pv.over.length, `coach ${w}: anteprima Dati salute, scritte dei grafici che non si accavallano`, pv.over);
    await q.screenshot({ path: `tools/screens/out/grafici-info-coach-${w}.png` });
    await q.close();
  }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto ok'); process.exit(fail ? 1 : 0);
})();
