// Questionari creati visibili (r202): node tools/screens/questionari-modelli.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 80)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1280, h: 900, extra: (role, { PRO, CL }) => ({
    forms: [{ id: 11, pro_id: PRO, title: 'Anamnesi iniziale Davide', kind: 'anamnesi', intro: '', questions: [{ id: 'q1', t: 'text', q: 'Obiettivo?' }], created_at: new Date().toISOString(), updated_at: new Date().toISOString() }],
    form_assign: [
      { id: 21, form_id: 11, client_id: CL(0), pro_id: PRO, title: 'Anamnesi iniziale Davide', kind: 'anamnesi', intro: '', questions: [{ id: 'q1', t: 'text', q: 'Obiettivo?' }], status: 'done', answers: { q1: 'Salute' }, created_at: new Date().toISOString(), done_at: new Date().toISOString() },
      { id: 22, form_id: 99, client_id: CL(1), pro_id: PRO, title: 'Screening circadiano', kind: 'screen_circ', intro: '', questions: [{ id: 'q1', t: 'text', q: 'A che ora ti svegli?' }], status: 'sent', answers: {}, created_at: new Date().toISOString() }
    ]
  }) });
  await p.goto(origin + '/#questionari'); await p.waitForTimeout(3500);
  const txt = await p.evaluate(() => document.body.innerText);
  ok(/Questionari creati \(2\)/.test(txt), 'Questionari: apre su Questionari creati con conteggio', txt.slice(0, 500));
  ok(/Anamnesi iniziale Davide/.test(txt), 'Questionari: modello proprio visibile');
  ok(/Screening circadiano/.test(txt), 'Questionari: screening circadiano da assegnazione visibile');
  ok(/1 compilati/.test(txt) && /compilato\)/.test(txt), 'Questionari: compilati e assegnatario con stato');
  ok(/da compilare/.test(txt), 'Questionari: da compilare visibile');
  const assignBtns = await p.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.textContent.trim() === 'Assegna' && x.offsetParent).length);
  ok(assignBtns >= 2, 'Questionari: Assegna su ogni modello', assignBtns);
  await p.context().close(); await b.close(); srv.close();
  console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
