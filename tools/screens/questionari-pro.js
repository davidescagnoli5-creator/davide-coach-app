// r237+r260+r269 Davide: Questionari pro tab Clienti blu, creati categorizzati/ordinabili,
// conteggi coerenti, categoria attiva unica, vuoto leggibile, periodo corrente, ultimi da visionare, assegnati sotto.
const { serve, page } = require('./mock'); const PRO='00000000-0000-4000-8000-000000000001'; const CL=n=>'00000000-0000-4000-8000-0000000001'+String(n).padStart(2,'0'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const D = d => new Date(Date.now() + d * 864e5).toISOString();
const monday = (() => { const d = new Date(); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return d.toISOString().slice(0, 10); })();
const extra = () => {
  const forms = [
    { id: 11, pro_id: PRO, title: 'Check-in giornaliero', kind: 'check', questions: [{}], created_at: D(-30), updated_at: D(-2) },
    { id: 12, pro_id: PRO, title: 'Check-in settimanale', kind: 'check', questions: ['ck_energia','ck_sonno','ck_fame','ck_stress','ck_aderenza','ck_note'].map(id=>({id})), created_at: D(-20), updated_at: D(-1) },
    { id: 13, pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', questions: [{}], created_at: D(-10), updated_at: D(-3) },
    { id: 14, pro_id: PRO, title: 'Check generico', kind: 'check', questions: [{}], created_at: D(-9), updated_at: D(-3) },
    { id: 15, pro_id: PRO, title: 'Screening circadiano', kind: 'screen_circ', questions: [{}], created_at: D(-8), updated_at: D(-3) },
    { id: 16, pro_id: PRO, title: 'Questionario abitudini', kind: 'questionario', questions: [{}], created_at: D(-7), updated_at: D(-3) }];
  const form_assign = [
    { id: 21, form_id: 11, client_id: CL(0), pro_id: PRO, title: 'Check-in giornaliero', kind: 'check', status: 'done', answers: {}, questions: [], created_at: D(-2), done_at: D(-1), seen_at: null, cadence: 'daily', period_key: 'D:' + D(-1).slice(0, 10) },
    { id: 22, form_id: 13, client_id: CL(1), pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', status: 'sent', answers: {}, questions: [], created_at: D(-1), done_at: null, seen_at: null },
    { id: 23, form_id: 12, client_id: CL(2), pro_id: PRO, title: 'Check-in settimanale', kind: 'check', status: 'sent', answers: {}, questions: [], created_at: D(-.2), done_at: null, seen_at: null, cadence: 'weekly', period_key: 'W:' + monday },
    { id: 24, form_id: 12, client_id: CL(3), pro_id: PRO, title: 'Check-in settimanale', kind: 'check', status: 'done', answers: {}, questions: [], created_at: D(-.3), done_at: D(-.1), seen_at: null, cadence: 'weekly', period_key: 'W:' + monday }];
  // 25 risposte nuove e 55 assegnazioni totali: conteggi e troncamenti devono dichiararsi.
  for (let i = 0; i < 23; i++) form_assign.push({ id: 100 + i, form_id: 13, client_id: CL(i % 8), pro_id: PRO, title: 'Anamnesi iniziale', kind: 'anamnesi', status: 'done', answers: {}, questions: [], created_at: D(-4 - i / 10), done_at: D(-3 - i / 10), seen_at: null });
  for (let i = 0; i < 28; i++) form_assign.push({ id: 200 + i, form_id: 16, client_id: CL(i % 8), pro_id: PRO, title: 'Questionario abitudini', kind: 'questionario', status: 'sent', answers: {}, questions: [], created_at: D(-6 - i / 10), done_at: null, seen_at: null });
  return { forms, form_assign, checkin_config: [{ pro_id: PRO, form_id: 12, cadence: 'weekly', active: true }] };
};
(async () => { const srv = await serve(8790 + Math.floor(Math.random() * 40)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, n] of [[1440, 900, 'computer'], [390, 844, 'telefono']]) {
    const p = await page(b, { role: 'pro', w, h, mobile: w < 600, extra });
    await p.goto(origin + '/#anamnesi'); await p.waitForTimeout(6000);
    const r = await p.evaluate(() => { const t = document.querySelector('#xAnam').innerText;
      const cats = [...document.querySelectorAll('[data-qcat]')].map(x => ({ cat: x.dataset.qcat, text: x.textContent.trim(), n: +(x.textContent.trim().match(/(\d+)$/) || [])[1], on: x.classList.contains('on'), pressed: x.getAttribute('aria-pressed') }));
      return { t, cats, sort: !!document.querySelector('#xQSort'),
        iCreati: t.indexOf('Questionari creati'), iVisionare: t.indexOf('Ultimi compilati da visionare'), iAssegnati: t.indexOf('Assegnati ('),
        jumps: [...document.querySelectorAll('[data-qjump]')].map(x => x.textContent.trim()),
        seeRows: (() => { let n = 0, el = document.querySelector('#xAnam #xQVisionare'); while (el && (el = el.nextElementSibling) && el.tagName !== 'H2') n += el.querySelectorAll ? el.querySelectorAll('[data-ans]').length : 0; return n; })(),
        asgRows: (() => { let n = 0, el = document.querySelector('#xAnam #xQAssegnati'); while (el && (el = el.nextElementSibling) && !el.querySelector('#ckCfg')) n += el.querySelectorAll ? el.querySelectorAll('[data-ans]').length : 0; return n; })() }; });
    ok(r.cats.length === 8 && r.cats.some(c => /giornaliero/.test(c.text)) && r.cats.some(c => /settimanale/.test(c.text)) && r.cats.some(c => /mensile/.test(c.text)) && r.cats.some(c => /Anamnesi/.test(c.text)), n + ' tutte le categorie cadenza visibili', r.cats);
    ok(r.cats[0].n === 6 && r.cats.slice(1).reduce((a, c) => a + c.n, 0) === r.cats[0].n, n + ' conteggi categorie coerenti con Tutti', r.cats);
    ok(r.cats.filter(c => c.on).length === 1 && r.cats[0].on && r.cats[0].pressed === 'true', n + ' solo Tutti evidenziato all apertura', r.cats);
    ok(r.jumps.join('|') === 'Creati 6|Da visionare 25|Assegnati 55', n + ' scorciatoie con conteggi reali', r.jumps);
    ok(/Questionari creati \(6\)/.test(r.t) && /Ultimi compilati da visionare \(25\)/.test(r.t) && /Assegnati \(55\)/.test(r.t), n + ' titoli coerenti con scorciatoie');
    ok(!/Invalid Date/.test(r.t) && /Periodo corrente/.test(r.t) && /2 check-in · 1 compilati · 1 da compilare/.test(r.t) && /periodo corrente/.test(r.t), n + ' periodo corrente presente e conteggiato', r.t.slice(r.t.indexOf('Assegnati ('), r.t.indexOf('Assegnati (') + 500));
    ok(r.seeRows === 20 && /Mostrati i 20 più recenti di 25/.test(r.t) && r.asgRows === 50 && /Mostrate 50 assegnazioni su 55 caricate/.test(r.t), n + ' liste troncate dichiarate', r);
    ok(r.sort && r.iCreati >= 0 && r.iVisionare > r.iCreati && r.iAssegnati > r.iVisionare, n + ' ordine creati → da visionare → assegnati, ordinabile', r);
    await p.locator('[data-qcat="check-giornaliero"]').first().evaluate(e => e.click()); await p.waitForTimeout(800);
    const f = await p.evaluate(() => ({ t: document.querySelector('#xAnam').innerText,
      cats: [...document.querySelectorAll('[data-qcat]')].map(x => ({ cat: x.dataset.qcat, on: x.classList.contains('on'), pressed: x.getAttribute('aria-pressed'), bg: getComputedStyle(x).backgroundColor, color: getComputedStyle(x).color })) }));
    ok(/Check-in giornaliero/.test(f.t) && /Questionari creati · Check-in giornaliero \(1 di 6\)/.test(f.t) && /Filtro attivo: Check-in giornaliero/.test(f.t), n + ' titolo filtro attivo e conteggio coerenti', f.t.slice(0, 500));
    ok(f.cats.filter(c => c.on).length === 1 && f.cats.find(c => c.cat === 'check-giornaliero').on && f.cats.find(c => c.cat === 'check-giornaliero').pressed === 'true', n + ' solo categoria scelta evidenziata', f.cats);
    await p.locator('[data-qcat="check-mensile"]').first().evaluate(e => e.click()); await p.waitForTimeout(800);
    const e0 = await p.evaluate(() => { const box = document.querySelector('#xAnam [role="status"]'); const cs = box && getComputedStyle(box);
      return { t: document.querySelector('#xAnam').innerText, box: box && box.innerText, font: cs && parseFloat(cs.fontSize), color: cs && cs.color, bg: cs && cs.backgroundColor,
        cats: [...document.querySelectorAll('[data-qcat]')].map(x => ({ cat: x.dataset.qcat, on: x.classList.contains('on'), pressed: x.getAttribute('aria-pressed') })) }; });
    ok(/Nessun questionario in «Check-in mensile»/.test(e0.box || '') && /Mostra tutti i questionari/.test(e0.box || '') && e0.font >= 15 && e0.color !== e0.bg, n + ' categoria vuota testo leggibile e reset', e0);
    ok(e0.cats.filter(c => c.on).length === 1 && e0.cats.find(c => c.cat === 'check-mensile').on && /Questionari creati · Check-in mensile \(0 di 6\)/.test(e0.t) && /Filtro attivo: Check-in mensile/.test(e0.t), n + ' categoria vuota evidenziata unica e titolo filtro', e0.cats);
    await p.locator('[data-qmore="see"]').first().evaluate(e => e.click()); await p.waitForTimeout(500);
    await p.locator('[data-qmore="asg"]').first().evaluate(e => e.click()); await p.waitForTimeout(500);
    const all = await p.evaluate(() => { const count = (id, stop) => { let n = 0, el = document.querySelector('#xAnam #' + id); while (el && (el = el.nextElementSibling) && !stop(el)) n += el.querySelectorAll ? el.querySelectorAll('[data-ans]').length : 0; return n; }; return { see: count('xQVisionare', el => el.tagName === 'H2'), asg: count('xQAssegnati', el => !!el.querySelector('#ckCfg')) }; });
    ok(all.see === 25 && all.asg === 55, n + ' mostra tutti porta ai conteggi dichiarati', all);
    const cfg=await p.evaluate(()=>({v:document.querySelector('#ckForm')?.value,t:document.querySelector('#ckCfg')?.innerText||''})); ok(cfg.v===''&&/base corrente da 30 voci/.test(cfg.t)&&/22 subito/.test(cfg.t),n+' configurazione vecchio base normalizzata a 30 voci cliente',cfg);
    await p.locator('[data-tab="clienti"]').first().evaluate(e => e.click()); await p.waitForTimeout(1000);
    const tab = await p.evaluate(() => { const b1 = document.querySelector('[data-tab="clienti"]'), b2 = document.querySelector('[data-tab="modelli"]');
      return { clientiOn: b1.classList.contains('on'), modelliOn: b2.classList.contains('on'), bg: getComputedStyle(b1).backgroundColor }; });
    ok(tab.clientiOn && !tab.modelliOn, n + ' tab Clienti evidenziata blu', tab);
    await p.screenshot({ path: `${__dirname}/out/questionari-pro-${n}.png` });
    await p.context().close(); }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0); })();
