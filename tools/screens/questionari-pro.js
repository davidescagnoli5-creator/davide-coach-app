// r237 Davide: Questionari pro tab Clienti blu, creati categorizzati/ordinabili, ultimi da visionare, assegnati sotto.
const { serve, page } = require('./mock'); const PRO='00000000-0000-4000-8000-000000000001'; const CL=n=>'00000000-0000-4000-8000-0000000001'+String(n).padStart(2,'0'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const D = d => new Date(Date.now() + d * 864e5).toISOString();
const extra = () => ({ forms: [
  { id: 11, pro_id: PRO, title: 'Check-in giornaliero', kind: 'check', questions: [{}], created_at: D(-30), updated_at: D(-2) },
  { id: 12, pro_id: PRO, title: 'Check-in settimanale', kind: 'check', questions: [{}], created_at: D(-20), updated_at: D(-1) },
  { id: 13, pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', questions: [{}], created_at: D(-10), updated_at: D(-3) }],
  form_assign: [
  { id: 21, form_id: 11, client_id: CL(0), pro_id: PRO, title: 'Check-in giornaliero', kind: 'check', status: 'done', answers: {}, questions: [], created_at: D(-2), done_at: D(-1), seen_at: null, cadence: 'daily' },
  { id: 22, form_id: 13, client_id: CL(1), pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', status: 'sent', answers: {}, questions: [], created_at: D(-1), done_at: null, seen_at: null }] });
(async () => { const srv = await serve(8790 + Math.floor(Math.random() * 40)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, n] of [[1440, 900, 'computer'], [390, 844, 'telefono']]) {
    const p = await page(b, { role: 'pro', w, h, mobile: w < 600, extra });
    await p.goto(origin + '/#anamnesi'); await p.waitForTimeout(6000);
    const r = await p.evaluate(() => { const t = document.querySelector('#xAnam').innerText;
      return { cats: [...document.querySelectorAll('[data-qcat]')].map(x => x.textContent.trim()), sort: !!document.querySelector('#xQSort'),
        iCreati: t.indexOf('Questionari creati'), iVisionare: t.indexOf('Ultimi compilati da visionare'), iAssegnati: t.indexOf('Assegnati (') }; });
    ok(r.cats.length === 8 && r.cats.some(c => /giornaliero/.test(c)) && r.cats.some(c => /settimanale/.test(c)) && r.cats.some(c => /mensile/.test(c)) && r.cats.some(c => /Anamnesi/.test(c)), n + ' tutte le categorie cadenza visibili', r);
    ok(r.sort && r.iCreati >= 0 && r.iVisionare > r.iCreati && r.iAssegnati > r.iVisionare, n + ' ordine creati → da visionare → assegnati, ordinabile', r);
    await p.locator('[data-qcat="check-giornaliero"]').first().evaluate(e => e.click()); await p.waitForTimeout(800);
    const f = await p.evaluate(() => document.querySelector('#xAnam').innerText);
    ok(/Check-in giornaliero/.test(f), n + ' filtro categoria funziona');
    await p.locator('[data-tab="clienti"]').first().evaluate(e => e.click()); await p.waitForTimeout(1000);
    const tab = await p.evaluate(() => { const b1 = document.querySelector('[data-tab="clienti"]'), b2 = document.querySelector('[data-tab="modelli"]');
      return { clientiOn: b1.classList.contains('on'), modelliOn: b2.classList.contains('on'), bg: getComputedStyle(b1).backgroundColor }; });
    ok(tab.clientiOn && !tab.modelliOn, n + ' tab Clienti evidenziata blu', tab);
    await p.screenshot({ path: `${__dirname}/out/questionari-pro-${n}.png` });
    await p.context().close(); }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
