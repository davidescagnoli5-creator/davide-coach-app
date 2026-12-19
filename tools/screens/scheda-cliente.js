// Scheda cliente del coach (r215, Davide 19/12): Dispositivi collegati o «Nessun dispositivo collegato»,
// Questionari che aprono quel questionario, Storico pesi con una cartella e un grafico per esercizio.
// node tools/screens/scheda-cliente.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const day = d => new Date(Date.now() - d * 864e5).toISOString();
const extra = (role, { PRO, CL }) => ({
  wearable_connections: [{ id: 1, user_id: CL(0), patient_id: null, provider: 'garmin', status: 'connected', created_at: day(1), last_sync_at: day(0) }],
  wearable_metrics: [{ id: 1, user_id: CL(0), provider: 'garmin', metric: 'sleepMin', value: 324, day: day(0).slice(0, 10), created_at: day(0) }],
  form_assign: [{ id: 41, form_id: 1, client_id: CL(0), pro_id: PRO, title: 'Check settimanale di prova', kind: 'check', status: 'done', created_at: day(5), done_at: day(3), seen_at: null, questions: [{ id: 'q1', type: 'text', label: 'Come è andata la settimana?' }], answers: { q1: 'Bene, energia alta' } },
    { id: 42, form_id: 2, client_id: CL(0), pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', status: 'sent', created_at: day(2), questions: [], answers: {} }],
  workout_logs: [0, 1, 2, 3].map(i => ({ id: 900 + i, client_id: CL(0), pro_id: PRO, workout_id: 10, name: 'Upper 1', done_at: day(30 - i * 7), seen_at: day(0),
    data: [{ ex: 1, name: 'Panca piana con bilanciere', sets: [{ done: true, load: 60 + i * 2.5, reps: 8 }, { done: true, load: 60 + i * 2.5, reps: 8 }] },
      { ex: 7, name: 'Trazioni alla sbarra', sets: [{ done: true, load: 0, reps: 6 + i }, { done: true, load: 0, reps: 5 + i }] }] }))
});
async function openTab(p, cid, t) { await p.evaluate(([id, t]) => window.COACHAPP && COACHAPP.open(id, t), [cid, t]); await p.waitForTimeout(1800);
  await p.evaluate(t => { const x = document.querySelector(`.caClientTabs [data-t="${t}"]`); if (x && !x.classList.contains('on')) x.click(); }, t); await p.waitForTimeout(2200); }
(async () => { const srv = await serve(8980 + Math.floor(Math.random() * 15)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h] of [[1440, 900], [390, 844]]) { const p = await page(b, { role: 'pro', w, h, mobile: w < 500, extra });
    const CL0 = '00000000-0000-4000-8000-000000000100', CL1 = '00000000-0000-4000-8000-000000000101';
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000);
    // Dispositivi
    await openTab(p, CL0, 'dev');
    let t = await p.evaluate(() => (document.getElementById('caCB') || {}).innerText || '');
    ok(/Garmin/.test(t) && /collegato/.test(t) && !/Nessun dispositivo collegato/.test(t), `${w} Dispositivi: Garmin collegato del cliente`, t.slice(0, 200));
    await openTab(p, CL1, 'dev');
    t = await p.evaluate(() => (document.getElementById('caCB') || {}).innerText || '');
    ok(/Nessun dispositivo collegato/.test(t), `${w} Dispositivi: cliente senza collegamenti → Nessun dispositivo collegato`, t.slice(0, 200));
    // Questionari: aprire il questionario fatto apre quello, non la pagina generale
    await openTab(p, CL0, 'forms');
    const it = p.locator('#caCB [data-a^="xf:41"]').first();
    ok(await it.count() > 0, `${w} Questionari: voce cliccabile per ogni questionario`);
    if (await it.count()) { await it.click(); await p.waitForTimeout(2500);
      const r = await p.evaluate(() => ({ h: location.hash, ov: [...document.querySelectorAll('.xo')].map(o => o.innerText).join(' | ').slice(0, 300) }));
      ok(/Check settimanale di prova/.test(r.ov), `${w} Questionari: si apre il questionario scelto (risposte)`, r);
      ok(!/^#anamnesi/.test(r.h), `${w} Questionari: resta nella scheda cliente, non porta alla pagina Questionari`, r);
      await p.evaluate(() => document.querySelectorAll('.xo').forEach(o => o.remove())); }
    ok(await p.locator('#caCB [data-a="go:anamnesi"]').count() > 0, `${w} Questionari: «Apri Questionari» c'è ancora`);
    // Storico pesi: una cartella per esercizio con grafico
    await openTab(p, CL0, 'pesi'); await p.waitForTimeout(1500);
    const n = await p.locator('#caCB details.cpExF').count();
    ok(n >= 2, `${w} Storico pesi: una cartella per esercizio`, n);
    if (n) { await p.locator('#caCB details.cpExF summary').first().click(); await p.waitForTimeout(500);
      const g = await p.evaluate(() => { const d = document.querySelector('#caCB details.cpExF[open]'); return d ? { svg: !!d.querySelector('svg.cpExSvg circle'), pts: d.querySelectorAll('svg.cpExSvg circle').length, txt: d.innerText.slice(0, 200), wOk: d.getBoundingClientRect().right <= innerWidth + 1 } : null; });
      ok(g && g.svg && g.pts >= 4, `${w} Storico pesi: aprendo la cartella compare il grafico nel tempo`, g);
      ok(g && g.wOk, `${w} Storico pesi: grafico dentro lo schermo`, g);
      await p.locator('#caCB details.cpExF[open]').screenshot({ path: `tools/screens/out/scheda-cliente-pesi-${w}.png` }); }
    t = await p.evaluate(() => (document.getElementById('caCB') || {}).innerText || '');
    ok(/Carichi in allenamento/.test(t) && /Record \(1RM stimato\)/.test(t), `${w} Storico pesi: tabella dei record c'è ancora`);
    ok(!(p._errs || []).length, `${w} nessun errore JavaScript`, p._errs);
    await p.context().close(); }
  await b.close(); srv.close();
  console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
