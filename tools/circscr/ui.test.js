// Prova interfaccia dello screening circadiano con Supabase finto (scritture in memoria), AI finta e notti da anello finte
// node tools/circscr/ui.test.js
const M = require('../screens/mock.js'); const { chromium } = require('playwright');
const C = require('../../web/circscrcore.js'), CC = require('../../web/circcore.js');
const PRO = M.PRO, CL0 = '00000000-0000-4000-8000-000000000100';
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const OUT = __dirname + '/../screens/out/';
const Q = C.questions(), B = Object.fromEntries(Q.map(q => [q.id, q]));
const o = (id, i) => B['cs_' + id].opts[i], mx = (id, cols) => Object.fromEntries(B['cs_' + id].opts.map((r, i) => [r, B['cs_' + id].cols[cols[i]]]));
const ANS = { cs_w1: o('w1', 0), cs_w2: '5', cs_w4: '08:00', cs_w5: o('w5', 0), cs_a1: '00:15', cs_a2: '00:30', cs_a3: '30', cs_a4: '06:30', cs_b1: '01:30', cs_b2: '01:45', cs_b3: '15', cs_b4: '10:30', cs_b6: 'No',
  cs_r1: o('r1', 3), cs_r2: o('r2', 0), cs_r3: o('r3', 3), cs_r4: o('r4', 3), cs_r5: o('r5', 3), cs_q1: o('q1', 2), cs_q2: mx('q2', [2, 1, 0, 1, 0, 0, 0]), cs_q3: o('q3', 1), cs_q4: '15', cs_q9: o('q9', 3),
  cs_e1: mx('e1', [0, 1, 1, 3, 4, 4]), cs_e2: mx('e2', [2, 2, 1, 1, 0]), cs_n1: 'Poco', cs_n2: 'No', cs_l1: '15', cs_l2: [o('l2', 4)], cs_l3: o('l3', 3), cs_c1: '4', cs_c2: '19:30', cs_c3: o('c3', 1), cs_m1: '10:30', cs_m2: '22:30', cs_m4: o('m4', 2), cs_t1: o('t1', 4) };
const now = Date.now(), H = [];
for (let i = 1; i <= 25; i++) { const day = CC.isoDay(now - i * 864e5), wd = new Date(day + 'T12:00:00').getDay(), free = wd === 0 || wd === 6; H.push({ client_id: CL0, day, data: { bedStart: free ? '00:30' : '23:45', bedEnd: free ? '08:30' : '07:00', sleepMin: free ? 450 : 400 } }); }
function store() { return { forms: [], form_assign: [], circ_scr_profiles: [], circ_scr_sent: [], messages: [], circ_entries: [], health_days: H.map(x => Object.assign({}, x)), circ_profiles: [], circ_hist: [] }; }
function apply(rows, u) {
  for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(eq|gte|lte|gt|lt|is|neq)\.(.*)$/.exec(v); if (!m) continue; const [, op, x] = m;
    rows = rows.filter(r => { const a = r[k] == null ? null : String(r[k]); return op === 'eq' ? a === x : op === 'neq' ? a !== x : op === 'is' ? (x === 'null' ? a == null : true) : op === 'gte' ? a >= x : op === 'lte' ? a <= x : op === 'gt' ? a > x : a < x; }); }
  const o = u.searchParams.get('order'); if (o) { const [c, d] = o.split(',')[0].split('.'); rows = rows.slice().sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (d === 'desc' ? -1 : 1)); }
  const lim = u.searchParams.get('limit'); if (lim) rows = rows.slice(0, +lim); return rows;
}
const KEYS = { circ_scr_profiles: ['client_id'], circ_profiles: ['client_id'], circ_entries: ['client_id', 'kind', 'day'] };
async function mkPage(b, role, w, D, W, ai) {
  const p = await M.page(b, { role, w, h: w < 600 ? 844 : 900, mobile: w < 600 });
  let seq = 100;
  await p.context().route(/\/api\/coach/, async route => { const body = route.request().postDataJSON() || {}; W.push({ tb: 'api', body });
    if (body.mode !== 'circscr') return route.fulfill({ json: { text: 'ok' } });
    if (ai === 'fail') return route.fulfill({ status: 403, json: { error: 'AI non attiva' } });
    return route.fulfill({ json: { titolo: 'Gufo con la sveglia presto', testo: 'Il tuo orologio va avanti di un paio d\'ore rispetto alla sveglia.\n\nPartiamo dalla luce del mattino.', strategie: ['Luce entro le 7:30', 'Ultimo caffè entro le 15'], aree: { allineamento: 'Vivi su due fusi orari.', luce: 'Poca luce di giorno.' }, partenza: 'Partenza tecnica finta', operativa: 'Sveglia fissa alle 6:30', nota_coach: 'Nota segreta coach', model: 'finto' } }); });
  await p.context().route(/supabase\.co\/rest\/v1\/(forms|form_assign|circ_scr_profiles|circ_scr_sent|messages|circ_entries|health_days|circ_profiles|circ_hist)(\?|$)/, async route => {
    const rq = route.request(), u = new URL(rq.url()), tb = u.pathname.split('/')[3], m = rq.method(); const T = D[tb];
    if (m === 'GET') { const rows = apply(T, u); const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ json: one ? (rows[0] || null) : rows }); }
    const body = rq.postDataJSON(); const arr = Array.isArray(body) ? body : [body]; W.push({ tb, m, body }); let out = [];
    if (m === 'POST') arr.forEach(r => { const key = KEYS[tb]; const ex = key && T.find(x => key.every(k => String(x[k]) === String(r[k])));
      if (ex) { Object.assign(ex, r); out.push(ex); } else { const n = Object.assign({ id: ++seq, at: new Date().toISOString(), created_at: new Date().toISOString(), status: tb === 'form_assign' ? 'todo' : undefined }, r); T.push(n); out.push(n); } });
    if (m === 'PATCH') apply(T, u).forEach(x => { Object.assign(x, body); out.push(x); });
    const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ status: 201, json: one ? (out[0] || null) : out });
  });
  return p;
}
const openClient = async p => { await p.goto(p._base + '/#clienti'); await p.waitForTimeout(3500);
  await p.evaluate(id => { const s = document.querySelector(`#v-clienti [data-cid="${id}"]`); (s.closest('[data-a],button,tr') || s).click(); }, CL0); await p.waitForTimeout(1500); };
const tab = async (p, k) => { await p.click('.caSeg button[data-t="note"]').catch(() => {}); await p.waitForTimeout(300); await p.click(`.caSeg button[data-t="${k}"]`); await p.waitForTimeout(2500); };
(async () => {
  const srv = await M.serve(9100 + Math.floor(Math.random() * 400)); const base = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // ---------- COACH ----------
  const D = store(), W = [];
  const p = await mkPage(b, 'pro', 1440, D, W); p._base = base; await openClient(p);
  const tabs = await p.$$eval('.caSeg button[data-t]', a => a.map(x => x.dataset.t + ':' + x.textContent.trim()));
  const ic = tabs.findIndex(x => x.startsWith('circ:')), is = tabs.findIndex(x => x.startsWith('circs:Screening circadiano'));
  t('tab Screening circadiano subito dopo Ritmo circadiano', ic >= 0 && is === ic + 1 && tabs.some(x => x.startsWith('alim:')), tabs);
  await tab(p, 'circs');
  let txt = await p.$eval('.csx', e => e.innerText).catch(() => ''); t('pannello vuoto', /domande in 13 sezioni/.test(txt), txt.slice(0, 300));
  await p.click('[data-csx="preview"]'); await p.waitForTimeout(800);
  const pv = await p.evaluate(() => { const o = [...document.querySelectorAll('[data-qid]')]; return { n: o.length, vis: o.filter(e => e.style.display !== 'none').length }; }); t('anteprima con condizionali nascoste', pv.n === Q.length && pv.vis < pv.n, pv);
  await p.click('[data-qid="cs_w1"] [data-qv="Turni con notti"]'); await p.waitForTimeout(300);
  t('condizionale turni si apre', await p.$eval('[data-qid="cs_w3"]', e => e.style.display !== 'none'));
  await p.click('[data-qid="cs_q1"] [data-qv="Molto cattivo"]'); await p.waitForTimeout(300);
  t('condizionale sonno cattivo si apre', await p.$eval('[data-qid="cs_q6"]', e => e.style.display !== 'none'));
  await p.screenshot({ path: OUT + 'cs-anteprima.png' }); await p.click('[data-close]').catch(() => p.keyboard.press('Escape')); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll('.xo').forEach(x => x.remove()));
  await p.click('[data-csx="send"]'); await p.waitForTimeout(1500);
  t('modello in libreria e assegnato', D.forms.length === 1 && D.forms[0].kind === 'screen_circ' && D.form_assign.length === 1 && D.form_assign[0].kind === 'screen_circ', D.forms.map(f => f.kind));
  t('messaggio al cliente', D.messages.some(m => /screening circadiano/.test(m.body)));
  // compilato
  Object.assign(D.form_assign[0], { status: 'done', done_at: new Date(now - 20 * 864e5).toISOString(), answers: ANS });
  await tab(p, 'circs'); await p.waitForTimeout(1500);
  txt = await p.$eval('.csx', e => e.innerText);
  t('cronotipo e orari', /Tendente gufo|Gufo deciso/.test(txt) && /Jet lag sociale/.test(txt) && /00:30|01:00/.test(txt), txt.slice(0, 700));
  t('aree ed energia in %', /Allineamento dell'orologio/.test(txt) && /Come si distribuisce l'energia/.test(txt) && await p.$$eval('.csx .fpRing svg polygon', a => a.length) >= 5);
  t('AI chiamata senza dati dei dispositivi', W.some(w => w.tb === 'api' && w.body.mode === 'circscr' && w.body.client_id === CL0 && !/dispositiv|bedStart|sleepMin/.test(JSON.stringify(w.body.profile))), W.filter(w => w.tb === 'api').map(w => w.body.mode));
  t('bozza AI salvata e nei campi', D.circ_scr_profiles.length === 1 && D.circ_scr_profiles[0].ai.titolo === 'Gufo con la sveglia presto' && await p.$eval('[data-csf="titolo"]', e => e.value) === 'Gufo con la sveglia presto', D.circ_scr_profiles);
  t('commento area', await p.$eval('[data-csa="allineamento"]', e => e.value) === 'Vivi su due fusi orari.');
  t('screening entrato nel Ritmo circadiano', D.circ_entries.some(e => e.kind === 'quest' && e.data.src === 'screening' && e.data.sw === '01:00' && e.data.r1 === 2), D.circ_entries);
  t('dati wearable intatti', D.health_days.length === 25 && !W.some(w => w.tb === 'health_days'));
  t('evoluzione con le notti', /Come sta cambiando con i dati misurati/.test(txt) && /notti misurate/.test(txt) && /Partenza \(screening\)/.test(txt), txt.slice(txt.indexOf('Come sta cambiando'), txt.indexOf('Come sta cambiando') + 600));
  t('peso screening/dati in %', /pesano per il \d+% sullo screening e per il \d+% sui dati misurati/.test(txt));
  t('evoluzione fuori dallo schermo per l\'AI', await p.$eval('.csx [data-noai]', e => /notti misurate/.test(e.innerText)).catch(() => false));
  await p.screenshot({ path: OUT + 'cs-coach-1440.png', fullPage: true });
  // il Ritmo circadiano ora usa lo screening come fonte
  await tab(p, 'circ'); const rt = await p.$eval('.crx', e => e.innerText).catch(() => '');
  t('Ritmo circadiano: fonte questionario dallo screening', /Questionario: orari di sonno \(MCTQ\)/.test(rt) && /Dispositivi/.test(rt), rt.slice(0, 800));
  await tab(p, 'circs');
  await p.fill('[data-csf="testo"]', 'Sei un gufo con la sveglia presto: partiamo dalla luce.'); await p.click('[data-csx="save"]'); await p.waitForTimeout(800);
  t('bozza salvata, cliente non vede', D.circ_scr_profiles[0].draft.testo.startsWith('Sei un gufo') && D.circ_scr_sent.length === 0);
  await p.click('[data-csx="publish"]'); await p.waitForTimeout(1200);
  const r = D.circ_scr_sent[0] && D.circ_scr_sent[0].result;
  t('inviato con orari, aree ed energia', r && r.testo.startsWith('Sei un gufo') && r.orari && r.orari.sjl > 100 && r.aree.allineamento.c === 'Vivi su due fusi orari.' && Object.keys(r.energia).length === 6, r);
  t('nota coach non inviata', !JSON.stringify(r || {}).includes('Nota segreta coach'));
  t('messaggio esito', D.messages.some(m => /screening circadiano: il profilo/.test(m.body)));
  const nAi = W.filter(w => w.tb === 'api').length; await tab(p, 'circs');
  t('riapertura senza nuova AI', W.filter(w => w.tb === 'api').length === nAi && (await p.$eval('[data-csf="testo"]', e => e.value)).startsWith('Sei un gufo'));
  // blocchi riducibili nel tab coach
  const h4 = await p.$('.csx .fpB h4[data-foldh]'); t('riquadri coach riducibili', !!h4);
  if (h4) { await h4.click(); await p.waitForTimeout(300); t('riquadro ridotto', await p.evaluate(() => { const c = document.querySelector('.csx .fpB.folded'); return !!c && [...c.children].filter(x => x.tagName !== 'H4').every(x => getComputedStyle(x).display === 'none'); }));
    await p.click('.csx .fpB.folded h4'); await p.waitForTimeout(300); t('riquadro riaperto', !(await p.$('.csx .fpB.folded'))); }
  const cs = await p.evaluate(id => window.CIRCSCR.aiSummary(id), CL0); t('aiSummary per Dave', cs && cs.profilo && cs.profilo.cronotipo && cs.esito_inviato_al_cliente.titolo && !/bedStart|sleepMin/.test(JSON.stringify(cs)), cs);
  await p.evaluate(() => { location.hash = '#anamnesi'; }); await p.waitForTimeout(2500);
  const cso = await p.$('[data-cso]'); t('Questionari: tasto Apri lo screening circadiano', !!cso);
  if (cso) { await cso.click(); await p.waitForTimeout(2000); const ot = await p.$eval('.csOv', e => e.innerText).catch(() => ''); t('si apre sopra la pagina', /Equilibrio del ritmo/.test(ot), ot.slice(0, 200)); await p.evaluate(() => document.querySelectorAll('.csOv,.xo').forEach(x => x.remove())); }
  console.log('errori coach', [...new Set(p._errs || [])].slice(0, 5));
  // ---------- AI non disponibile, telefono ----------
  const D3 = store(), W3 = []; D3.form_assign.push({ id: 7, client_id: CL0, pro_id: PRO, kind: 'screen_circ', title: 'x', questions: Q, answers: ANS, status: 'done', created_at: new Date().toISOString(), done_at: new Date().toISOString() });
  const p3 = await mkPage(b, 'pro', 390, D3, W3, 'fail'); p3._base = base; await openClient(p3); await tab(p3, 'circs'); await p3.waitForTimeout(1000);
  t('ripiego dalle risposte', D3.circ_scr_profiles.length === 1 && D3.circ_scr_profiles[0].ai.fonte === 'punteggi' && /Jet lag sociale|jet lag/i.test(await p3.$eval('[data-csf="testo"]', e => e.value).catch(() => '')), D3.circ_scr_profiles);
  await p3.screenshot({ path: OUT + 'cs-coach-telefono.png', fullPage: true });
  console.log('errori coach tel', [...new Set(p3._errs || [])].slice(0, 5));
  // ---------- CLIENTE ----------
  const D2 = store(), W2 = []; D2.form_assign.push({ id: 9, client_id: CL0, pro_id: PRO, kind: 'screen_circ', title: C.TITLE, intro: C.INTRO, questions: Q, answers: {}, status: 'todo', created_at: new Date().toISOString() });
  const c = await mkPage(b, 'client', 390, D2, W2); await c.goto(base + '/#profilo'); await c.waitForTimeout(4500);
  const hd = await c.$eval('#pfCircScrBox h2', e => e.getAttribute('aria-expanded')).catch(() => null);
  t('profilo: screening da compilare = riquadro aperto', hd === 'true', hd);
  let ct = await c.$eval('#pfCircScrBox', e => e.innerText).catch(() => ''); t('profilo: invito a compilare', /Compila lo screening/.test(ct), ct);
  const folds = await c.$$eval('#pfBox .grid > .c h2[data-foldh]', a => a.map(x => x.textContent.slice(0, 30)));
  t('tutte le card del profilo riducibili', folds.length >= 4, folds);
  await c.click('[data-csc^="fill:"]'); await c.waitForTimeout(800);
  await c.evaluate(() => {
    const vis = () => [...document.querySelectorAll('[data-qid]')].filter(e => e.style.display !== 'none');
    for (let i = 0; i < 300; i++) { const r = [...document.querySelectorAll('[data-qid] .qx-mr')].find(r => r.closest('[data-qid]').style.display !== 'none' && !r.querySelector('.on')); if (!r) break; const bs = r.querySelectorAll('[data-qv]'); bs[Math.min(2, bs.length - 1)].click(); }
    const T = { cs_a1: '23:30', cs_a2: '23:40', cs_a4: '07:00', cs_b1: '00:30', cs_b2: '00:40', cs_b4: '09:00', cs_m1: '07:30', cs_m2: '20:30', cs_w4: '08:30', cs_c2: '15:00' };
    for (let pass = 0; pass < 3; pass++) vis().forEach(q => {
      if (q.querySelector('.qx-mr')) return; const id = q.dataset.qid;
      const qv = q.querySelectorAll('[data-qv]'); if (qv.length && !q.querySelector('[data-qv].on')) qv[0].click();
      const qm = q.querySelectorAll('[data-qm]'); if (qm.length && !q.querySelector('[data-qm].on')) qm[0].click();
      const inp = q.querySelector('input[data-qt]'); if (inp && !inp.value) { inp.value = T[id] || (inp.type === 'time' ? '12:00' : '20'); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }); await c.waitForTimeout(400);
  await c.click('#xSend'); await c.waitForTimeout(800);
  const tst = await c.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; }); if (tst) console.log('toast', tst);
  const fa = D2.form_assign[0]; t('screening inviato', fa.status === 'done' && fa.answers.cs_a2 === '23:40', W2.filter(w => w.tb === 'form_assign').map(w => w.body.status));
  const done = await c.$eval('.fpDone', e => e.innerText).catch(() => ''); t('messaggio il coach analizzerà', /coach analizzerà i risultati/.test(done), done);
  await c.waitForTimeout(800);
  t('risposte subito nel Ritmo circadiano (cliente)', D2.circ_entries.some(e => e.kind === 'quest' && e.data.src === 'screening' && e.data.sw === '00:00' && e.data.ww === '07:00' && e.data.r1 === 5), D2.circ_entries);
  await c.screenshot({ path: OUT + 'cs-cliente-inviato.png' });
  await c.click('[data-csdone]'); fa.done_at = fa.done_at || new Date().toISOString();
  D2.circ_scr_sent.push({ id: 50, client_id: CL0, pro_id: PRO, at: new Date(Date.now() + 1000).toISOString(), result: Object.assign({ titolo: 'Intermedio regolare', testo: 'Il tuo ritmo è nella media.', strategie: ['Luce entro le 8'], tipi: ['Intermedio'], tipo: 'i', partenza: 'Partenza', operativa: 'Operativa' }, (() => { const s = C.score(fa.answers, Q); return { equilibrio: s.balance, aree: s.areas, energia: s.energy, orari: Object.assign({ msfsc: s.msfsc }, s.mctq) }; })()) });
  await c.evaluate(() => { const s = window.CIRCSCR.state(); if (s.me0) s.me0.at = 0; }); await c.goto(base + '/#oggi'); await c.waitForTimeout(500); await c.goto(base + '/#profilo'); await c.waitForTimeout(3500);
  await c.evaluate(() => window.CIRCSCR.mountProfile()); await c.waitForTimeout(2000);
  ct = await c.$eval('#pfCircScrBox', e => e.innerText).catch(() => '');
  t('esito nel profilo', /Intermedio regolare/.test(ct) && /Il tuo equilibrio di partenza/.test(ct) && /Jet lag sociale/.test(ct), ct.slice(0, 500));
  t('cliente vede come sta cambiando', /Come sta cambiando/.test(ct) && /notti misurate/.test(ct), ct.slice(ct.indexOf('Come sta'), ct.indexOf('Come sta') + 300));
  t('segnato letto', !!D2.circ_scr_sent[0].seen_at);
  await c.screenshot({ path: OUT + 'cs-cliente-profilo.png', fullPage: true });
  await c.click('#pfCircScrBox h2'); await c.waitForTimeout(300);
  await c.reload(); await c.waitForTimeout(5000); await c.evaluate(() => window.CIRCSCR.mountProfile()); await c.waitForTimeout(1500);
  const ae = await c.evaluate(() => { const b = document.getElementById('pfCircScrBox'); return { ex: !!b, hid: b && b.hidden, h: b && (b.querySelector('h2') || {}).outerHTML, ls: Object.keys(localStorage).filter(k => k.startsWith('fold')).map(k => k + '=' + localStorage[k]) }; });
  t('chiuso dall\'utente: resta chiuso dopo la riapertura', ae.h && /aria-expanded="false"/.test(ae.h), ae);
  const cx = await c.evaluate(() => window.CIRCSCR.ctx()); t('contesto chat cliente', /Intermedio/.test(cx) && cx.length < 900, cx);
  console.log('errori cliente', [...new Set(c._errs || [])].slice(0, 5));
  await b.close(); srv.close();
  console.log(`ui: ${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
