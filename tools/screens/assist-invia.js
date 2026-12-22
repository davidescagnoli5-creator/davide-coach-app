// Dave invia le bozze con il messaggio (Davide 16/12): node tools/screens/assist-invia.js
// 1) "Inviagli con un messaggio per il programma e uno per il piano": DATI.bozze arriva all'AI, due send_plan, carta con i messaggi
//    modificabili, Applica → programma visibile (precedente in archivio), piano alimentare dalla bozza, bozza segnata inviata, due messaggi plan/…
// 2) "Failed to fetch": la richiesta all'AI riprova da sola e va a buon fine.
// 3) Cliente: i due messaggi compaiono uno dopo l'altro.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' → ' + x : '')); if (!c) fail++; };
const ACC = '00000000-0000-4000-8000-000000000201';
const OUT = `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const iso = new Date().toISOString(), dd = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 120, load: '', rpe: '', note: '', weeks: Array.from({ length: 8 }, (_, k) => ({ sets: s, reps: r, rpe: 7 + (k > 3 ? 1 : 0) })) });
const S0 = () => ({
  workouts: [
    { id: 1000, client_id: ACC, pro_id: PRO, name: 'Vecchio · Full Body', note: '', pos: 0, weeks: 4, start_date: dd(-20), archived: false, cycle: { st: 'ok' }, items: [it(1, 3, '8')], created_at: iso },
    ...['Giorno 1 · Upper A (Focus Forza/Potenza)', 'Giorno 2 · Lower A (Focus Forza/Potenza)'].map((n, j) => ({ id: 1778 + j, client_id: ACC, pro_id: PRO, name: n, note: '', pos: 10 + j, weeks: 8, start_date: dd(5), archived: true, cycle: { st: 'draft', by: 'ai' }, items: [it(1, 5, '5'), it(2, 4, '6')], created_at: iso }))],
  plan_drafts: [{ id: 1, pro_id: PRO, client_id: ACC, kind: 'meal', name: null, status: 'draft', made_by: 'ai', sent_at: null, created_at: iso, updated_at: iso, plan: { kcal: 3372, p: 185, c: 460, f: 88, nweeks: 8, meals: [{ name: 'Colazione', foods: [{ name: 'Avena', g: 100 }] }, { name: 'Pranzo', foods: [{ name: 'Riso', g: 150 }] }] } }],
  meal_plans: [{ client_id: ACC, pro_id: PRO, updated_at: iso, plan: { name: 'Piano vecchio', kcal: 2500, meals: [] } }],
  supp_plans: [], messages: []
});
async function stateful(p, S, WR) {
  await p.context().route(/\/rest\/v1\/(workouts|plan_drafts|meal_plans|supp_plans|messages)(\?|$)/, async route => {
    const rq = route.request(), m = rq.method(), u = new URL(rq.url()), t = u.pathname.split('/')[3], one = (rq.headers()['accept'] || '').includes('pgrst.object');
    const conds = [...u.searchParams].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k));
    const match = r => conds.every(([k, v]) => { if (k === 'or') return /archived\.is\.null,archived\.eq\.false/.test(v) ? !r.archived : true; if (!(k in r)) return true;
      if (v.startsWith('eq.')) return String(r[k]) === v.slice(3); if (v.startsWith('gt.')) return +r[k] > +v.slice(3); if (v.startsWith('like.')) return new RegExp('^' + v.slice(5).replace(/[%*]/g, '.*') + '$').test(String(r[k] || '')); return true; });
    const L = S[t] || [];
    if (m === 'GET') { let rows = L.filter(match); const o = u.searchParams.get('order'); if (o && /^id\.desc/.test(o)) rows = rows.slice().sort((a, b) => b.id - a.id); const lim = u.searchParams.get('limit'); if (lim) rows = rows.slice(0, +lim); return route.fulfill({ json: one ? rows[0] || null : rows, headers: { 'content-range': `0-${rows.length}/${rows.length}` } }); }
    const body = JSON.parse(rq.postData() || '{}'); WR.push({ t, m, body });
    if (m === 'PATCH') { const rows = L.filter(match); rows.forEach(r => Object.assign(r, body)); return route.fulfill({ status: 200, json: one ? rows[0] || null : rows }); }
    if (m === 'POST') { const arr = (Array.isArray(body) ? body : [body]).map((x, i) => Object.assign({ id: 6000 + L.length + i, created_at: iso }, x)); const oc = u.searchParams.get('on_conflict');
      arr.forEach(x => { const i = oc ? L.findIndex(r => r[oc] === x[oc]) : -1; if (i >= 0) Object.assign(L[i], x); else L.push(x); }); return route.fulfill({ status: 201, json: one ? arr[0] : arr }); }
    return route.fallback(); });
}
(async () => { const srv = await serve(8600 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob, tag] of [[1280, 800, false, 'tablet'], [390, 844, true, 'tel']]) {
    const S = S0(), WR = [];
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra: (role, { PRO }) => ({ profiles: [{ id: PRO, role: 'pro', name: 'Davide Scagnoli', created_at: iso }, { id: ACC, role: 'client', name: 'Davide Scagnoli', pro_id: PRO, info: {}, created_at: iso }],
      exercises: [{ id: 1, name: 'Panca piana' }, { id: 2, name: 'Squat' }] }) });
    await stateful(p, S, WR);
    let bodies = [], fails = 0;
    const key = d => (d.clienti.find(c => /account cliente/.test(c.nome)) || {}).key;
    await p.route(/\/api\/coach/, r => { if (fails > 0) { fails--; return r.abort('failed'); } const j = JSON.parse(r.request().postData() || '{}'); bodies.push(j); const d = j.data || {}, bz = d.bozze || [];
      const wk = bz.find(x => x.tipo === 'allenamento'), ml = bz.find(x => x.tipo === 'alimentazione');
      r.fulfill({ json: wk && ml ? { reply: 'Ecco i due messaggi: controllali e conferma.', actions: [
        { t: 'send_plan', client: key(d), bozze: [wk.key], text: 'Ciao Davide, ecco il programma: **5 sedute** a settimana per 8 settimane.' },
        { t: 'send_plan', client: key(d), bozze: [ml.key], text: 'Ecco il piano alimentare: 3372 kcal che salgono a 4000.' }], more: false } : { reply: 'nessuna bozza', actions: [] } }); });
    await p.goto(`${origin}/#coach`); await p.waitForTimeout(2500);
    await p.evaluate(() => { ASSIST.open(null); const t = ASSIST._tasks(); t.length = 0; });
    fails = 2; // prima due "Failed to fetch", poi risponde
    await p.evaluate(() => ASSIST.ask('Attiva la bozza Home Workout e inviala con un messaggio per il programma di Davide Scagnoli che lo descriva e uno per il piano alimentare')); await p.waitForTimeout(9000);
    const d = (bodies[0] || {}).data || {};
    ok(bodies.length === 1 && fails === 0, tag + ' 2 dopo due connessioni cadute la richiesta riprova da sola e arriva', 'richieste ' + bodies.length + ' fails ' + fails);
    ok((d.bozze || []).length === 2 && d.bozze[0].key === 'bw1778' && d.bozze[0].sedute.length === 2 && d.bozze[1].kcal === 3372, tag + ' 1 DATI.bozze con programma (2 sedute) e piano (3372 kcal)', JSON.stringify(d.bozze).slice(0, 300));
    ok(!(d.workouts || []).some(x => /Giorno/.test(x.name)), tag + ' 1 le bozze non sono tra gli allenamenti attivi');
    const card = await p.locator('.asCard textarea.asSp').count();
    ok(card === 2, tag + ' 1 carta con due messaggi modificabili', card);
    await p.screenshot({ path: `${OUT}/assist-invia-carta-${tag}.png` });
    ok(!WR.length, tag + ' 1 niente scritto prima della conferma', JSON.stringify(WR).slice(0, 200));
    await p.locator('.asCard textarea.asSp').first().fill('Ciao Davide, programma corretto da me: **5 sedute**.');
    await p.locator('.asCard .ok').click(); await p.waitForTimeout(2500);
    const W = Object.fromEntries(S.workouts.map(x => [x.id, x]));
    ok(!W[1778].archived && !W[1779].archived && W[1778].cycle.st === 'ok' && W[1778].cycle.sentAt, tag + ' 1 programma visibile al cliente (approvato e inviato)', JSON.stringify(W[1778]).slice(0, 200));
    ok(W[1000].archived && W[1000].cycle.st === 'arch', tag + ' 1 programma precedente in archivio');
    ok(S.meal_plans[0].plan.kcal === 3372, tag + ' 1 piano alimentare del cliente = bozza');
    ok(S.plan_drafts[0].sent_at && S.plan_drafts[0].status === 'ok', tag + ' 1 bozza segnata Approvato e inviato');
    const M = S.messages;
    ok(M.length === 2 && M[0].file_type === 'plan/wk' && /corretto da me/.test(M[0].body) && M[1].file_type === 'plan/meal' && /3372/.test(M[1].body), tag + ' 1 due messaggi: programma (testo modificato) poi piano', JSON.stringify(M).slice(0, 300));
    ok(JSON.parse(M[0].file_name || '{}').ids && JSON.parse(M[0].file_name).ids.includes(1778), tag + ' 1 il messaggio del programma apre proprio il programma inviato');
    const txt = await p.locator('.asCard').last().innerText();
    ok(/Applicate/.test(txt), tag + ' 1 carta chiusa come applicata', txt.slice(0, 120));
    const sysm = await p.evaluate(() => (ASSIST._tasks()[0] || { msgs: [] }).msgs.filter(m => m.r === 's').map(m => m.x).join(' | '));
    ok(!/Non riuscito/.test(sysm), tag + ' nessun "Non riuscito"', sysm);
    await p.screenshot({ path: `${OUT}/assist-invia-fatto-${tag}.png` });
    const errs = (p._errs || []).filter(e => !/postgres_changes/.test(e)); // realtime spento nel finto Supabase
    ok(!errs.length, tag + ' nessun errore JS', errs.join(' | '));
    await p.context().close();
  }
  // 2b) connessione che non torna: messaggio chiaro, niente "Failed to fetch"
  { const p = await page(b, { role: 'pro', w: 1280, h: 800 }); let n = 0; await p.route(/\/api\/coach/, r => { n++; r.abort('failed'); });
    await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(2000); await p.evaluate(() => { ASSIST.open(null); const t = ASSIST._tasks(); t.length = 0; });
    await p.evaluate(() => ASSIST.ask('ciao')); await p.waitForTimeout(16000);
    const s = await p.evaluate(() => (ASSIST._tasks()[0] || { msgs: [] }).msgs.filter(m => m.r === 's').map(m => m.x).join(' | '));
    ok(n === 4 && /connessione con il server si è interrotta/.test(s) && !/Failed to fetch/.test(s), '2b rete giù: 4 tentativi e messaggio chiaro', n + ' ' + s);
    await p.context().close(); }
  // 3) cliente: due messaggi dello stesso invio, uno dopo l'altro
  { const S = { workouts: [], plan_drafts: [], meal_plans: [], supp_plans: [], messages: [
      { id: 10, client_id: '00000000-0000-4000-8000-000000000100', body: 'vecchio di ieri', file_type: 'plan/supp', created_at: new Date(Date.now() - 864e5).toISOString() },
      { id: 20, client_id: '00000000-0000-4000-8000-000000000100', body: 'Messaggio programma', file_type: 'plan/wk', created_at: iso },
      { id: 21, client_id: '00000000-0000-4000-8000-000000000100', body: 'Messaggio piano', file_type: 'plan/meal', created_at: iso }] }, WR = [];
    const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await stateful(p, S, WR);
    await p.goto(`${origin}/#oggi`); await p.waitForSelector('.pmC', { timeout: 15000 }).catch(() => {});
    const t1 = await p.locator('.pmC .pmTx').innerText().catch(() => '');
    await p.locator('.pmC [data-go=""]').click().catch(() => {}); await p.waitForTimeout(1200);
    const t2 = await p.locator('.pmC .pmTx').innerText().catch(() => '');
    await p.locator('.pmC [data-go=""]').click().catch(() => {}); await p.waitForTimeout(1200);
    const n3 = await p.locator('.pmC').count();
    ok(t1 === 'Messaggio programma' && t2 === 'Messaggio piano' && n3 === 0, '3 cliente: programma, poi piano, poi basta (il vecchio di ieri no)', [t1, t2, n3].join(' / '));
    await p.context().close(); }
  await b.close(); srv.close(); console.log(fail ? `${fail} ERRORI` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
