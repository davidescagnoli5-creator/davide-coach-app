// Prova interfaccia dello screening del profilo alimentare con Supabase finto (scritture in memoria) e AI finta
// node tools/foodprof/ui.test.js
const M = require('../screens/mock.js'); const { chromium } = require('playwright');
const C = require('../../web/foodprofcore.js');
const PRO = M.PRO, CL0 = '00000000-0000-4000-8000-000000000100';
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const OUT = __dirname + '/../screens/out/';
const Q = C.questions(), by = Object.fromEntries(Q.map(q => [q.id, q])); const mx = (id, v) => Object.fromEntries(by[id].opts.map((r, i) => [r, by[id].cols[v[i]]]));
const ANS = { fp_m1: ['Con le mani'], fp_m1c: 'Quasi mai', fp_m3: 'Molto grande, mi riempio la bocca', fp_m4: 'Meno di 5 minuti', fp_m5: 'Per primo', fp_m6: mx('fp_m6', [4, 3, 0, 3, 4, 2, 1]), fp_m7: ['Davanti a TV o computer'], fp_m7b: '8-14',
  fp_t1: mx('fp_t1', [4, 4, 3, 2, 0, 0, 3, 2, 3, 2, 3]), fp_t2: 'La mordo e la frantumo subito', fp_t4: 'A volte', fp_t4b: 'No', fp_c1: { 'Sentire lo stomaco pieno': 50, 'Conforto, calmarmi': 50 }, fp_c2: 'Ho la pancia piena, quasi tesa', fp_c5: 'Meno di 1 ora',
  fp_f1: mx('fp_f1', [1, 0, 0, 0, 3, 4, 3, 2, 2, 3, 3, 3]), fp_e1: 'Spesso', fp_e2: mx('fp_e2', [4, 3, 3, 4, 3, 1]), fp_e5: mx('fp_e5', [1, 1, 0, 2, 2, 2, 1]), fp_e6: 'Mai', fp_v1: 'A volte', fp_v2: ['Salato (patatine, snack)'] };
function store() { return { forms: [], form_assign: [], food_profiles: [], food_prof_sent: [], messages: [], plan_drafts: [] }; }
function apply(rows, u) {
  for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(eq|gte|lte|gt|lt|is|neq)\.(.*)$/.exec(v); if (!m) continue; const [, op, x] = m;
    rows = rows.filter(r => { const a = r[k] == null ? null : String(r[k]); return op === 'eq' ? a === x : op === 'neq' ? a !== x : op === 'is' ? (x === 'null' ? a == null : true) : op === 'gte' ? a >= x : op === 'lte' ? a <= x : op === 'gt' ? a > x : a < x; }); }
  const o = u.searchParams.get('order'); if (o) { const [c, d] = o.split(',')[0].split('.'); rows = rows.slice().sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (d === 'desc' ? -1 : 1)); }
  const lim = u.searchParams.get('limit'); if (lim) rows = rows.slice(0, +lim); return rows;
}
async function mkPage(b, role, w, D, W, ai) {
  const p = await M.page(b, { role, w, h: w < 600 ? 844 : 900, mobile: w < 600 });
  let seq = 100;
  await p.context().route(/\/api\/coach/, async route => { const body = route.request().postDataJSON() || {}; W.push({ tb: 'api', body });
    if (body.mode !== 'foodprof') return route.fulfill({ json: { text: 'ok' } });
    if (ai === 'fail') return route.fulfill({ status: 403, json: { error: 'Il cliente non ha dato il consenso' } });
    return route.fulfill({ json: { titolo: 'Veloce e in cerca di pienezza', testo: 'Mangi in fretta e ti senti a posto solo con la pancia piena.\n\nLavoriamo su volume e tempi.', strategie: ['Posate da dessert', 'Primo piatto di verdure'], aree: { psico: 'Le emozioni pesano la sera.', storia: 'Mancano le risposte sulla storia.' }, partenza: 'Partenza tecnica finta', operativa: 'Cinque pasti, volume alto', nota_coach: 'Attenzione alla sera', model: 'finto' } }); });
  await p.context().route(/\/api\/generate/, async route => { const body = route.request().postDataJSON() || {}; W.push({ tb: 'gen', body }); await new Promise(r => setTimeout(r, 600));
    return route.fulfill({ json: { type: 'meal', meal: { name: 'Piano dal profilo', kcal: 1900, p: 140, c: 200, f: 60, meals: [{ name: 'Colazione', items: [], note: 'Posate piccole, 15 minuti' }] } } }); });
  await p.context().route(/supabase\.co\/rest\/v1\/(forms|form_assign|food_profiles|food_prof_sent|messages|plan_drafts)(\?|$)/, async route => {
    const rq = route.request(), u = new URL(rq.url()), tb = u.pathname.split('/')[3], m = rq.method(); const T = D[tb];
    if (m === 'GET') { const rows = apply(T, u); const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ json: one ? (rows[0] || null) : rows }); }
    const body = rq.postDataJSON(); const arr = Array.isArray(body) ? body : [body]; W.push({ tb, m, body }); let out = [];
    if (m === 'POST') arr.forEach(r => { const key = tb === 'food_profiles' ? ['client_id'] : null; const ex = key && T.find(x => key.every(k => String(x[k]) === String(r[k])));
      if (ex) { Object.assign(ex, r); out.push(ex); } else { const n = Object.assign({ id: ++seq, at: new Date().toISOString(), created_at: new Date().toISOString(), status: tb === 'form_assign' ? 'todo' : undefined }, r); T.push(n); out.push(n); } });
    if (m === 'PATCH') apply(T, u).forEach(x => { Object.assign(x, body); out.push(x); });
    const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ status: 201, json: one ? (out[0] || null) : out });
  });
  return p;
}
const openTab = async p => { await p.goto(p._base + '/#clienti'); await p.waitForTimeout(3500);
  await p.evaluate(id => { const s = document.querySelector(`#v-clienti [data-cid="${id}"]`); (s.closest('[data-a],button,tr') || s).click(); }, CL0); await p.waitForTimeout(1500);
  await p.click('.caSeg button[data-t="alim"]'); await p.waitForTimeout(1800); };
(async () => {
  const srv = await M.serve(9500 + Math.floor(Math.random() * 400)); const base = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // ---------- COACH: invio dello screening ----------
  const D = store(), W = [];
  const p = await mkPage(b, 'pro', 1440, D, W); p._base = base;
  await p.goto(base + '/#clienti'); await p.waitForTimeout(3500);
  await p.evaluate(id => { const s = document.querySelector(`#v-clienti [data-cid="${id}"]`); (s.closest('[data-a],button,tr') || s).click(); }, CL0); await p.waitForTimeout(1500);
  const tabs = await p.$$eval('.caSeg button[data-t]', a => a.map(x => x.dataset.t + ':' + x.textContent.trim())); t('tab Profilo alimentare', tabs.some(x => x.startsWith('alim:Profilo alimentare')), tabs);
  await p.click('.caSeg button[data-t="alim"]'); await p.waitForTimeout(1500);
  let txt = await p.$eval('.fpx', e => e.innerText).catch(() => ''); t('pannello vuoto', /66 domande in 9 sezioni/.test(txt), txt.slice(0, 300));
  await p.click('[data-fpx="preview"]'); await p.waitForTimeout(800);
  const pv = await p.evaluate(() => { const o = [...document.querySelectorAll('[data-qid]')]; return { n: o.length, vis: o.filter(e => e.style.display !== 'none').length }; }); t('anteprima con condizionali nascoste', pv.n === 75 && pv.vis < pv.n, pv);
  await p.click('[data-qid="fp_m1"] [data-qm="Con le mani"]'); await p.waitForTimeout(300);
  t('condizionale si apre', await p.$eval('[data-qid="fp_m1b"]', e => e.style.display !== 'none'));
  await p.screenshot({ path: OUT + 'fp-anteprima.png' }); await p.click('[data-close]').catch(() => p.keyboard.press('Escape')); await p.waitForTimeout(300);
  await p.click('[data-fpx="send"]'); await p.waitForTimeout(1500);
  t('modello creato in libreria', D.forms.length === 1 && D.forms[0].kind === 'profilo_alim' && D.forms[0].questions.length === 75, D.forms.map(f => f.kind));
  t('assegnato al cliente', D.form_assign.length === 1 && D.form_assign[0].client_id === CL0 && D.form_assign[0].kind === 'profilo_alim', D.form_assign);
  t('messaggio al cliente', D.messages.some(m => /screening del profilo alimentare/.test(m.body)));
  txt = await p.$eval('.fpx', e => e.innerText); t('in attesa', /in attesa che il cliente lo compili/.test(txt), txt.slice(0, 400));
  // ---------- il cliente ha compilato: AI in automatico, modifica, invio ----------
  Object.assign(D.form_assign[0], { status: 'done', done_at: new Date().toISOString(), answers: ANS });
  await p.click('.caSeg button[data-t="note"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.caSeg button[data-t="alim"]'); await p.waitForTimeout(2500);
  txt = await p.$eval('.fpx', e => e.innerText);
  t('tipi', /Mangiatore veloce/.test(txt) && /Cerca la pienezza/.test(txt), txt.slice(0, 500)); t('consistenze', /Croccante e friabile/.test(txt) && /Frantumatore/.test(txt));
  t('indicazioni con fonti', /Posate e bocconi più piccoli/.test(txt) && await p.$$eval('.fpHint a', a => a.length) >= 3);
  t('AI chiamata senza nome', W.some(w => w.tb === 'api' && w.body.mode === 'foodprof' && w.body.client_id === CL0 && !JSON.stringify(w.body.profile).includes('Alessandra')), W.filter(w => w.tb === 'api'));
  t('esito AI salvato', D.food_profiles.length === 1 && D.food_profiles[0].ai.titolo === 'Veloce e in cerca di pienezza' && D.food_profiles[0].asg_id === D.form_assign[0].id, D.food_profiles);
  t('bozza nei campi', await p.$eval('[data-fpf="titolo"]', e => e.value) === 'Veloce e in cerca di pienezza' && /Posate da dessert/.test(await p.$eval('[data-fpf="strategie"]', e => e.value)));
  t('equilibrio per area', /Equilibrio del profilo alimentare/.test(txt) && /Psicologica ed emotiva/.test(txt) && /Cosa ti spinge a mangiare/.test(txt) && /equilibrio complessivo/.test(txt) && await p.$$eval('.fpRing svg polygon', a => a.length) >= 5, txt.slice(0, 900));
  t('partenza e operativa nei campi', await p.$eval('[data-fpf="partenza"]', e => e.value) === 'Partenza tecnica finta' && await p.$eval('[data-fpf="operativa"]', e => e.value) === 'Cinque pasti, volume alto');
  t('commento area nei campi', await p.$eval('[data-fpa="psico"]', e => e.value) === 'Le emozioni pesano la sera.');
  t('tasto Genera visibile', await p.$eval('.fpGen [data-fpx="regen"]', e => e.textContent).catch(() => '') !== '');
  await p.screenshot({ path: OUT + 'fp-coach-1440.png', fullPage: true });
  await p.fill('[data-fpf="testo"]', 'Mangi in fretta, ma ci lavoriamo insieme.'); await p.click('[data-fpx="save"]'); await p.waitForTimeout(800);
  t('bozza salvata', D.food_profiles[0].draft.testo === 'Mangi in fretta, ma ci lavoriamo insieme.');
  t('cliente non vede ancora', D.food_prof_sent.length === 0);
  await p.click('[data-fpx="publish"]'); await p.waitForTimeout(1200);
  t('inviato', D.food_prof_sent.length === 1 && D.food_prof_sent[0].result.testo === 'Mangi in fretta, ma ci lavoriamo insieme.' && D.food_prof_sent[0].result.tipi.includes('Mangiatore veloce'), D.food_prof_sent);
  t('messaggio esito', D.messages.some(m => /profilo alimentare è pronto/.test(m.body)));
  { const r = D.food_prof_sent[0].result; t('inviati equilibrio, aree e operativa', r.aree && r.aree.psico && r.aree.psico.c === 'Le emozioni pesano la sera.' && r.aree.psico.v != null && r.operativa === 'Cinque pasti, volume alto' && typeof r.equilibrio === 'number' && Object.keys(r.motori || {}).length >= 3, r); }
  t('nota coach non inviata', !JSON.stringify(D.food_prof_sent[0].result).includes('Attenzione alla sera'));
  // riapertura: niente nuova chiamata AI (bozza tenuta)
  const nAi = W.filter(w => w.tb === 'api').length; await p.click('.caSeg button[data-t="note"]').catch(() => {}); await p.waitForTimeout(300); await p.click('.caSeg button[data-t="alim"]'); await p.waitForTimeout(1500);
  t('nessuna nuova AI', W.filter(w => w.tb === 'api').length === nAi); t('bozza tenuta', await p.$eval('[data-fpf="testo"]', e => e.value) === 'Mangi in fretta, ma ci lavoriamo insieme.');
  // piano su misura
  await p.click('[data-fpx="planedit"]'); await p.waitForTimeout(2500);
  const cg = await p.evaluate(() => ({ h: location.hash, ta: (document.getElementById('ci') || {}).value || '', sel: (document.getElementById('cgC') || {}).value }));
  t('Genera piani precompilato', cg.h === '#coach' && /profilo alimentare/.test(cg.ta) && /Posate e bocconi/.test(cg.ta) && cg.sel === CL0, cg);
  const fs = await p.evaluate(id => window.FOODPROF.aiSummary(id), CL0); t('aiSummary per Dave/Genera piani', fs && fs.profilo && fs.profilo.tipi.includes('Mangiatore veloce') && fs.esito_inviato_al_cliente.titolo, fs);
  // dai Questionari: banner con il tasto, il profilo si apre sopra la pagina
  await p.evaluate(() => { location.hash = '#anamnesi'; }); await p.waitForTimeout(2500);
  const fpo = await p.$('[data-fpo]'); t('Questionari: tasto Apri il profilo alimentare', !!fpo);
  if (fpo) { await fpo.click(); await p.waitForTimeout(1500); const ot = await p.$eval('.fpOv', e => e.innerText).catch(() => ''); t('profilo aperto sopra la pagina', /Equilibrio del profilo alimentare/.test(ot) && /Profilo da inviare al cliente/.test(ot), ot.slice(0, 300));
    await p.screenshot({ path: OUT + 'fp-coach-dai-questionari.png' });
    await p.click('.fpOv .fpGen [data-fpx="answers"]'); await p.waitForTimeout(800); t('risposte leggibili sopra il profilo', await p.evaluate(() => { const x = document.querySelector('.xo'); return !!x && getComputedStyle(x).zIndex > getComputedStyle(document.querySelector('.fpOv')).zIndex; }));
    await p.evaluate(() => document.querySelectorAll('.xo').forEach(x => x.remove()));
    // Davide 16/12: "Genera il piano" dentro la finestra del profilo deve funzionare (prima portava a #coach sotto la finestra)
    const hb = await p.evaluate(() => location.hash); const nm0 = D => D.messages.length; const msgs0 = D.messages.length;
    await p.click('.fpOv [data-fpx="plan"]'); await p.waitForTimeout(300);
    t('in generazione si vede', /Sto generando/.test(await p.$eval('.fpOv [data-fpx="plan"]', e => e.textContent)) && /AI sta creando/.test(await p.$eval('.fpOv [data-fpplanst]', e => e.innerText)));
    await p.waitForFunction(() => /Piano creato|Non riuscito/.test((document.querySelector('.fpOv [data-fpplanst]') || {}).innerText || ''), null, { timeout: 15000 }).catch(() => {});
    const stx = await p.$eval('.fpOv [data-fpplanst]', e => e.innerText).catch(() => '');
    t('piano creato in Bozze', /Piano creato/.test(stx) && /Bozze/.test(stx) && D.plan_drafts.length === 1 && D.plan_drafts[0].kind === 'meal' && D.plan_drafts[0].client_id === CL0 && D.plan_drafts[0].made_by === 'ai', { stx, d: D.plan_drafts });
    t('richiesta dal profilo', W.some(w => w.tb === 'gen' && w.body.kind === 'meal' && w.body.client_id === CL0 && /Posate e bocconi/.test(w.body.request)), W.filter(w => w.tb === 'gen').map(w => w.body.request));
    t('nessun messaggio al cliente', D.messages.length === msgs0); t('resta sulla pagina', await p.evaluate(() => location.hash) === hb);
    await p.screenshot({ path: OUT + 'fp-piano-creato.png' });
    await p.click('.fpOv [data-fpx="opendraft"]'); await p.waitForTimeout(2500);
    const ed = await p.evaluate(() => ({ ov: !!document.querySelector('.fpOv'), h: (document.querySelector('.plHd h2') || {}).textContent || '', b: document.body.innerText.includes('Bozza') }));
    t('Apri la bozza: editor del piano in bozza', !ed.ov && /Piano alimentare di/.test(ed.h) && ed.b, ed);
    await p.screenshot({ path: OUT + 'fp-bozza-aperta.png' });
    await p.evaluate(() => document.querySelectorAll('.xo,.fpOv,.plOv,.pl-ov').forEach(x => x.remove())); }
  console.log('errori coach', [...new Set(p._errs || [])].slice(0, 5));
  // ---------- AI non disponibile: esito dai punteggi ----------
  const D3 = store(), W3 = []; D3.form_assign.push({ id: 7, client_id: CL0, pro_id: PRO, kind: 'profilo_alim', title: 'x', questions: Q, answers: ANS, status: 'done', created_at: new Date().toISOString(), done_at: new Date().toISOString() });
  const p3 = await mkPage(b, 'pro', 390, D3, W3, 'fail'); p3._base = base; await openTab(p3); await p3.waitForTimeout(1000);
  t('ripiego dai punteggi', D3.food_profiles.length === 1 && D3.food_profiles[0].ai.fonte === 'punteggi' && /consenso/.test(D3.food_profiles[0].ai.errore || ''), D3.food_profiles);
  t('testo base nei campi', /Mangiatore veloce/.test(await p3.$eval('[data-fpf="testo"]', e => e.value).catch(() => '')));
  await p3.screenshot({ path: OUT + 'fp-coach-telefono.png', fullPage: true });
  console.log('errori coach tel', [...new Set(p3._errs || [])].slice(0, 5));
  // ---------- CLIENTE ----------
  const D2 = store(), W2 = []; D2.form_assign.push({ id: 9, client_id: CL0, pro_id: PRO, kind: 'profilo_alim', title: C.TITLE, intro: C.INTRO, questions: Q, answers: {}, status: 'todo', created_at: new Date().toISOString() });
  const c = await mkPage(b, 'client', 390, D2, W2); await c.goto(base + '/#profilo'); await c.waitForTimeout(4500);
  let ct = await c.$eval('#pfFoodBox', e => e.innerText).catch(() => ''); t('profilo: invito a compilare', /Compila lo screening/.test(ct), ct);
  await c.click('[data-fpc^="fill:"]'); await c.waitForTimeout(800);
  // compila: risposte valide su tutte le domande obbligatorie visibili
  await c.evaluate(() => {
    const vis = () => [...document.querySelectorAll('[data-qid]')].filter(e => e.style.display !== 'none');
    for (let i = 0; i < 300; i++) { const r = [...document.querySelectorAll('[data-qid] .qx-mr')].find(r => r.closest('[data-qid]').style.display !== 'none' && !r.querySelector('.on')); if (!r) break; const bs = r.querySelectorAll('[data-qv]'); bs[Math.min(3, bs.length - 1)].click(); }
    for (let pass = 0; pass < 3; pass++) vis().forEach(q => {
      if (q.querySelector('.qx-mr')) return;
      const qv = q.querySelectorAll('[data-qv]'); if (qv.length && !q.querySelector('[data-qv].on')) qv[0].click();
      const qm = q.querySelectorAll('[data-qm]'); if (qm.length && !q.querySelector('[data-qm].on')) qm[q.dataset.qid === 'fp_m1' ? 3 : 0].click();
      const al = q.querySelectorAll('[data-qa]'); if (al.length && !q._al) { q._al = 1; al[0].value = '60'; al[0].dispatchEvent(new Event('input', { bubbles: true })); al[1].value = '40'; al[1].dispatchEvent(new Event('input', { bubbles: true })); }
    });
  }); await c.waitForTimeout(400);
  await c.click('#xSend'); await c.waitForTimeout(400); const tst = await c.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; }); if (tst) console.log('toast', tst, await c.evaluate(() => [...document.querySelectorAll('[data-qid]')].filter(e => e.style.borderColor).map(e => e.dataset.qid))); await c.waitForTimeout(1100);
  const fa = D2.form_assign[0]; t('screening inviato', fa.status === 'done' && fa.answers.fp_m1 && fa.answers.fp_m1.includes('Con le mani'), W2.filter(w => w.tb === 'form_assign').map(w => w.body.status));
  const done = await c.$eval('.fpDone', e => e.innerText).catch(() => ''); t('messaggio il coach analizzerà', /coach analizzerà i risultati/.test(done), done);
  await c.screenshot({ path: OUT + 'fp-cliente-inviato.png' });
  await c.click('[data-fpdone]'); fa.done_at = fa.done_at || new Date().toISOString();
  await c.goto(base + '/#oggi'); await c.waitForTimeout(800); await c.goto(base + '/#profilo'); await c.waitForTimeout(3000);
  await c.evaluate(() => window.FOODPROF.mountProfile()); await c.waitForTimeout(1200);
  ct = await c.$eval('#pfFoodBox', e => e.innerText).catch(() => ''); t('in analisi', /sta analizzando i risultati/.test(ct), ct);
  // il coach invia l'esito
  D2.food_prof_sent.push({ id: 50, client_id: CL0, pro_id: PRO, at: new Date(Date.now() + 1000).toISOString(), result: { titolo: 'Veloce e in cerca di pienezza', testo: 'Mangi in fretta.\n\nCi lavoriamo.', strategie: ['Posate da dessert', 'Primo piatto di verdure'], tipi: ['Mangiatore veloce', 'Cerca la pienezza'], consistenze: ['Croccante e friabile'], bocca: 'Frantumatore', equilibrio: 58, aree: { psico: { l: 'Psicologica ed emotiva', v: 57, crit: ['Alimentazione emotiva'], c: 'Le emozioni pesano la sera.' }, storia: { l: 'Storia e vissuto', v: null, crit: [], c: '' } }, motori: { pienezza: 40, emozioni: 35, gusto: 25 }, partenza: 'Partenza finta', operativa: 'Cinque pasti' }, seen_at: null });
  await c.evaluate(() => { window.FOODPROF.state().me0 && (window.FOODPROF.state().me0.at = 0); }); await c.goto(base + '/#oggi'); await c.waitForTimeout(500); await c.goto(base + '/#profilo'); await c.waitForTimeout(3000);
  await c.evaluate(() => window.FOODPROF.mountProfile()); await c.waitForTimeout(1500);
  ct = await c.$eval('#pfFoodBox', e => e.innerText).catch(() => ''); t('esito nel profilo', /Veloce e in cerca di pienezza/.test(ct) && /Posate da dessert/.test(ct) && /frantumatore/.test(ct) && !/sta analizzando/.test(ct), ct);
  t('segnato letto', !!D2.food_prof_sent[0].seen_at);
  t('cliente vede equilibrio e piano', /Il tuo equilibrio/.test(ct) && /Come imposteremo il piano/.test(ct) && /Da dove partiamo/.test(ct), ct.slice(0, 600));
  await c.screenshot({ path: OUT + 'fp-cliente-profilo.png', fullPage: true });
  const cx = await c.evaluate(() => window.FOODPROF.ctx()); t('contesto chat cliente', /Mangiatore veloce/.test(cx) && cx.length < 900, cx);
  console.log('errori cliente', [...new Set(c._errs || [])].slice(0, 5));
  await b.close(); srv.close();
  console.log(`ui: ${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
