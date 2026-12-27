// Bozze e Approvati (web/pstate.js), Supabase finto con stato: node tools/screens/bozze.js
// Allenamento: programma in bozza (archiviato + cycle.st) visibile al coach, filtro Mostra, apertura dal tocco nell'elenco (caso Mirko),
// Approva / Invia al cliente. Piani: Mostra Bozze/Approvati, editor in modalità bozza (non tocca il piano del cliente), Salva come bozza, Invia.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' → ' + x : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', CL1 = '00000000-0000-4000-8000-000000000101';
const OUT = `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const dd = n => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null });
const iso = new Date().toISOString();
const W0 = () => [
  ...['Full Body A', 'Full Body B'].map((n, j) => ({ id: 1024 + j, client_id: CL0, pro_id: PRO, name: 'Full Body Fase Conoscitiva | Mirko · ' + n, note: '', pos: j, weeks: 6, start_date: dd(-38), archived: false, created_at: iso, updated_at: iso, cycle: null, items: [it(1, 3, '8-10')] })),
  ...['A · Spinta + core', 'B · Gambe', 'C · Tirata'].map((n, j) => ({ id: 1769 + j, client_id: CL0, pro_id: PRO, name: n, note: '', pos: 10 + j, weeks: 6, start_date: dd(6), archived: true, created_at: iso, updated_at: iso, cycle: { prog: 'Calisthenics Base · 5 sedute + 2 jolly · 6 settimane', st: 'draft', by: 'claude' }, items: [it(2, 3, '10')] })),
  { id: 900, client_id: CL1, pro_id: PRO, name: 'Vecchio · Giorno A', note: '', pos: 0, weeks: 4, start_date: dd(-120), archived: true, created_at: iso, updated_at: iso, cycle: null, items: [it(1, 3, '8')] }, // archiviato vero: resta «Concluso»
];
const MEAL = { client_id: CL0, pro_id: PRO, updated_at: iso, plan: { name: 'Piano attuale', kcal: 2000, p: 150, c: 200, f: 67, meals: [{ n: 'Colazione', foods: [{ name: 'Avena', g: 60, kcal: 370, p: 13, c: 60, f: 7 }] }] } };
const D0 = () => [
  { id: 1, pro_id: PRO, client_id: CL0, kind: 'meal', name: 'Bozza AI · 2200 kcal', status: 'draft', made_by: 'ai', sent_at: null, created_at: iso, updated_at: iso, plan: { name: 'Bozza AI · 2200 kcal', kcal: 2200, p: 160, c: 230, f: 70, meals: [{ n: 'Pranzo', foods: [{ name: 'Riso', g: 80, kcal: 290, p: 6, c: 64, f: 1 }] }] } },
  { id: 2, pro_id: PRO, client_id: CL1, kind: 'supp', name: 'Protocollo sonno', status: 'ok', made_by: 'coach', sent_at: null, created_at: iso, updated_at: iso, plan: { name: 'Protocollo sonno', items: [{ name: 'Magnesio', dose: '300 mg', timing: 'Sera' }] } },
];
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h, mob, tag] of [[1440, 900, false, 'desk'], [1280, 800, false, 'tablet'], [390, 844, true, 'tel']]) {
    const S = { workouts: W0(), plan_drafts: D0(), meal_plans: [MEAL] }; const WR = [];
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra: () => ({ exercises: [{ id: 1, name: 'Panca piana', cat: 'Petto' }, { id: 2, name: 'Piegamenti', cat: 'Petto' }], workouts: S.workouts, meal_plans: S.meal_plans, supp_plans: [], plan_drafts: S.plan_drafts }) });
    await p.context().route(/\/rest\/v1\/(workouts|plan_drafts|meal_plans|supp_plans|messages)(\?|$)/, async route => {
      const rq = route.request(), m = rq.method(), u = new URL(rq.url()), t = u.pathname.split('/')[3], one = (rq.headers()['accept'] || '').includes('pgrst.object');
      const eqs = [...u.searchParams].filter(([k, v]) => /^eq\./.test(v)).map(([k, v]) => [k, v.slice(3)]);
      const L = S[t] || []; const match = r => eqs.every(([k, v]) => !(k in r) || String(r[k]) === v);
      if (m === 'GET') { const rows = L.filter(match); return route.fulfill({ json: one ? rows[0] || null : rows, headers: { 'content-range': `0-${rows.length}/${rows.length}` } }); }
      const body = JSON.parse(rq.postData() || '{}'); WR.push({ t, m, q: Object.fromEntries(eqs), body });
      if (m === 'PATCH') { const rows = L.filter(match); rows.forEach(r => Object.assign(r, body)); return route.fulfill({ status: 200, json: one ? rows[0] || null : rows }); }
      if (m === 'POST') { const arr = (Array.isArray(body) ? body : [body]).map((x, i) => Object.assign({ id: 5000 + L.length + i, created_at: iso, updated_at: iso }, x)); const oc = u.searchParams.get('on_conflict'); if (S[t]) arr.forEach(x => { const i = oc ? S[t].findIndex(r => r[oc] === x[oc]) : -1; if (i >= 0) S[t][i] = Object.assign(S[t][i], x); else S[t].push(x); }); return route.fulfill({ status: 201, json: one ? arr[0] : arr }); }
      if (m === 'DELETE') { if (S[t]) S[t] = S[t].filter(r => !match(r)); return route.fulfill({ status: 204, body: '' }); }
      return route.fallback(); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (window.DC && DC.prof) DC.prof.prefs = Object.assign({}, DC.prof.prefs, { autosave: false }); });
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', '*'); await p.waitForTimeout(1200);
    const opts = await p.locator('#trAll [data-pcst] option').allTextContents();
    ok(opts.join('|') === 'Tutti (3)|In corso (1)|Conclusi (1)|Bozze (1)|Approvati (0)', tag + ' Mostra con Bozze e Approvati', opts.join('|'));
    const row = p.locator('#trAll .caI', { hasText: 'Calisthenics Base' });
    ok(await row.count() === 1 && /Bozza/.test(await row.locator('.pcSt').textContent()) && !/Concluso/.test(await row.locator('.pcSt').textContent()), tag + ' programma in bozza etichettato «Bozza», non «Concluso»', await row.locator('.pcSt').textContent().catch(() => ''));
    await p.selectOption('#trAll [data-pcst]', 'draft'); await p.waitForTimeout(400);
    const rows = await p.locator('#trAll .caI b').allTextContents();
    ok(rows.length === 1 && /Calisthenics/.test(rows[0]), tag + ' Mostra: Bozze = solo la bozza', rows.join('|'));
    await p.screenshot({ path: `${OUT}/bz-${tag}-elenco-bozze.png` });
    // caso Mirko: il tocco apre proprio la bozza
    await p.locator('#trAll .caI', { hasText: 'Calisthenics Base' }).click(); await p.waitForTimeout(1500);
    const gs = await p.locator('#trTree .cyM > summary b').allTextContents();
    ok(gs.some(x => /Calisthenics Base/.test(x)) && gs.some(x => /Full Body/.test(x)), tag + ' schede di Mirko: il programma in bozza c\'è accanto a quello in corso', gs.join('|'));
    const dm = p.locator('#trTree details.cyM', { hasText: 'Calisthenics Base' }).first();
    ok(await dm.evaluate(d => d.open), tag + ' la bozza si apre già aperta');
    await p.evaluate(() => { const r = document.querySelector('#trTree'); const go = q => r.querySelectorAll(q).forEach(d => { if (!d.open) d.querySelector(':scope > summary').click(); }); go('details.cyM'); return new Promise(k => setTimeout(() => { go('details.cyMi'); setTimeout(k, 300); }, 300)); }); // 24/12 Davide: righe chiuse di default, si aprono al tocco
    ok(await dm.locator('.psAct').isVisible() && await dm.locator('.cyMi').first().locator('.cyS').count() === 3, tag + ' barra Bozza con Approva/Invia e 3 sedute', String(await dm.locator('.psAct').count()));
    await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/bz-${tag}-bozza-aperta.png` });
    // Approva
    WR.length = 0; await dm.locator('[data-gps$="|ok"]').click(); await p.waitForTimeout(1200);
    const pa = WR.filter(x => x.t === 'workouts' && x.m === 'PATCH');
    ok(pa.length === 3 && pa.every(x => x.body.cycle.st === 'ok' && !('archived' in x.body) && x.body.cycle.prog), tag + ' Approva: 3 schede con st ok, restano nascoste', JSON.stringify(pa.map(x => x.body)));
    const dm2 = p.locator('#trTree details.cyM', { hasText: 'Calisthenics Base' }).first();
    ok(/Approvato · da inviare/.test(await dm2.locator(':scope > summary').textContent()), tag + ' etichetta «Approvato · da inviare»');
    // Invia al cliente con messaggio
    WR.length = 0; await dm2.locator('[data-gps$="|send"]').click(); await p.waitForSelector('.pmOv #pmT'); await p.fill('#pmT', 'Ciao, ecco il nuovo programma.'); await p.click('#pmS'); await p.waitForTimeout(1500);
    const ps = WR.filter(x => x.t === 'workouts' && x.m === 'PATCH'), ms = WR.find(x => x.t === 'messages');
    const psV = ps.filter(x => x.body.archived === false), psA = ps.filter(x => x.body.archived === true); // gli altri programmi del cliente vanno in archivio (opzione attiva di default, planmsg.js)
    ok(psV.length === 3 && psV.every(x => x.body.cycle.st === 'ok' && x.body.cycle.sentAt), tag + ' Invia: schede visibili al cliente', JSON.stringify(ps.map(x => x.body.archived)));
    ok(psA.every(x => x.body.cycle.st === 'arch') && psV.length + psA.length === ps.length, tag + ' Invia: programmi precedenti in archivio (st arch)', JSON.stringify(psA.map(x => x.body)));
    ok(!!ms, tag + ' Invia: messaggio al cliente');
    const dm3 = p.locator('#trTree details.cyM', { hasText: 'Calisthenics Base' }).first();
    ok(await dm3.locator('.psAct').count() === 0 && /Approvato/.test(await dm3.locator(':scope > summary').textContent()), tag + ' dopo l\'invio: niente barra bozza, etichetta Approvato');
    // seduta aggiunta a una bozza: nascosta
    S.workouts.filter(x => x.id >= 1769).forEach(x => { x.archived = true; x.cycle = Object.assign({}, x.cycle, { st: 'draft' }); });
    await p.evaluate(() => window.trainOpen && trainOpen('00000000-0000-4000-8000-000000000100')); await p.waitForTimeout(1200);
    // ---- piani ----
    await p.evaluate(() => { document.querySelectorAll('.tr-ov,.pmOv').forEach(o => o.remove()); location.hash = '#piani'; }); await p.waitForTimeout(1800);
    const po = await p.locator('#caPiani [data-pst] option').allTextContents();
    ok(po.some(x => /^Bozze \(1\)$/.test(x)) && po.some(x => /^Approvati \(0\)$/.test(x)), tag + ' Piani alimentari: Mostra con Bozze e Approvati', po.join('|'));
    ok(await p.locator('#caPiani [data-a="pd:1"]').count() === 1, tag + ' in «Tutti» le bozze stanno in cima');
    await p.selectOption('#caPiani [data-pst]', 'draft'); await p.waitForTimeout(400);
    await p.screenshot({ path: `${OUT}/bz-${tag}-piani-bozze.png` });
    await p.locator('#caPiani [data-a="pd:1"]').click(); await p.waitForSelector('.plNmL input', { timeout: 10000 }); await p.waitForTimeout(500);
    ok(await p.locator('.plMain .psAct').first().isVisible() && await p.locator('[data-a="dsend"]').count() === 1 && await p.locator('[data-a="save"]').count() === 0, tag + ' editor in modalità bozza (Invia al cliente, niente «Salva piano»)');
    await p.screenshot({ path: `${OUT}/bz-${tag}-editor-bozza.png` });
    WR.length = 0; await p.click('[data-a="dsave"]'); await p.waitForTimeout(800);
    ok(WR.some(x => x.t === 'plan_drafts' && x.m === 'PATCH' && x.q.id === '1') && !WR.some(x => x.t === 'meal_plans'), tag + ' Salva bozza: scrive la bozza, piano del cliente intatto', JSON.stringify(WR.map(x => x.t + x.m)));
    WR.length = 0; await p.click('[data-a="dapp"]'); await p.waitForTimeout(800);
    ok(WR.some(x => x.t === 'plan_drafts' && x.body.status === 'ok') && !WR.some(x => x.t === 'meal_plans'), tag + ' Approva: stato ok, piano del cliente intatto');
    WR.length = 0; await p.click('[data-a="dsend"]'); await p.waitForSelector('.pmOv #pmT'); await p.fill('#pmT', 'Nuovo piano pronto.'); await p.click('#pmS'); for (let i = 0; i < 80 && !(WR.some(x => x.t === 'meal_plans') && WR.some(x => x.t === 'plan_drafts' && x.body.sent_at)); i++) await p.waitForTimeout(100); /* aspetta l'invio vero, non un tempo fisso */ await p.waitForTimeout(700);
    const mp = WR.find(x => x.t === 'meal_plans'), sd = WR.find(x => x.t === 'plan_drafts' && x.body.sent_at);
    ok(mp && mp.body.plan && mp.body.plan.name === 'Bozza AI · 2200 kcal' && sd && sd.body.status === 'ok', tag + ' Invia: diventa il piano del cliente e resta tra gli Approvati', JSON.stringify(WR.map(x => x.t + x.m)));
    // Salva come bozza dal piano normale
    await p.evaluate(() => document.querySelectorAll('.pmOv').forEach(o => o.remove()));
    await p.evaluate(c => PLANS.mealEditor(c, 'Mirko'), CL0); await p.waitForSelector('[data-a="dnew"]', { timeout: 10000 });
    WR.length = 0; await p.click('[data-a="dnew"]'); await p.waitForTimeout(900);
    ok(WR.some(x => x.t === 'plan_drafts' && x.m === 'POST' && x.body.kind === 'meal') && !WR.some(x => x.t === 'meal_plans'), tag + ' Salva come bozza: nuova bozza, piano del cliente intatto');
    ok(await p.locator('[data-a="dsend"]').count() === 1, tag + ' dopo «Salva come bozza» l\'editor lavora sulla bozza');
    await p.evaluate(() => document.querySelectorAll('.tr-ov,.plOv,.plO,.pmOv').forEach(o => o.remove()));
    // integrazione: Approvati
    await p.evaluate(() => { location.hash = '#piani'; }); await p.waitForTimeout(600);
    await p.locator('#caPiani .caSeg [data-t="supp"]').click(); await p.waitForTimeout(800);
    await p.selectOption('#caPiani [data-pst]', 'ok'); await p.waitForTimeout(400);
    ok(await p.locator('#caPiani [data-a="pd:2"]').count() === 1 && /Approvato/.test(await p.locator('#caPiani [data-a="pd:2"]').textContent()), tag + ' Integrazione: Mostra Approvati');
    await p.screenshot({ path: `${OUT}/bz-${tag}-integrazione-approvati.png` });
    ok(!(p._errs || []).filter(e => !/postgres_changes|realtime/i.test(e)).length, tag + ' nessun errore JS', (p._errs || []).join(' | '));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
