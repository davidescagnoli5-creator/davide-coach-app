// Scheda cliente del pro (Davide 23/12): «Assegna nuovo programma / piano / integrazione» in Allenamento, Alimentazione e Integrazione,
// con elenco, ricerca, contenuto completo e modifica prima di assegnare (in bozza). node tools/screens/assegna-da-scheda.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 700) : '')); };
const C = i => '00000000-0000-4000-8000-00000000010' + i, iso = new Date().toISOString(), dd = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const it = (ex, load) => ({ ex, sets: 3, reps: '8', rest: 90, load: load || '', rpe: '', step: 2.5, note: '', prog: null });
const W = (id, c, name, o) => Object.assign({ id, client_id: C(c), pro_id: PRO, name, note: '', pos: 0, weeks: 4, start_date: dd(-10), archived: false, created_at: iso, updated_at: iso, cycle: null, src: null, items: [it(1)] }, o);
const meal = (n, food, o) => Object.assign({ name: n, kcal: 2100, p: 150, c: 230, f: 65, nweeks: 1, meals: [{ n: 'Pranzo', kcal: 700, p: 50, c: 80, f: 15, foods: [{ name: food, g: 80, kcal: 350, p: 10, c: 70, f: 2 }] }] }, o);
const state = () => ({
  workouts: [
    W(10, 0, 'Vecchio · Giorno A', { cycle: { st: 'ok', prog: 'Vecchio' } }),
    W(20, 0, 'Pronto · A', { archived: true, start_date: dd(5), cycle: { st: 'draft', by: 'claude', prog: 'Programma pronto in bozza' } }), W(21, 0, 'Pronto · B', { pos: 1, archived: true, start_date: dd(5), cycle: { st: 'draft', by: 'claude', prog: 'Programma pronto in bozza' } }),
    W(25, 0, 'Altro · A', { archived: true, start_date: dd(5), cycle: { st: 'draft', by: 'claude', prog: 'Mini cut | altra bozza' } }), // stessa data e durata: è un altro programma (Carlo 23/12)
    // programma Coach Plus spezzato dall'import in due pezzi: è uno solo
    W(30, 1, 'Forza Massimale · Giorno A', { src: 'coachplus', weeks: 2, items: [it(2, 100)], cycle: { st: 'ok', sentAt: iso, swap: 'coach' } }), W(31, 1, 'Forza Massimale · Giorno B', { src: 'coachplus', weeks: 3, start_date: dd(4), pos: 1, items: [it(1, 60)] }),
    ...[...Array(70)].map((_, k) => W(100 + k, 2, `Storico ${k} · A`, { archived: true, start_date: dd(-400 - k) }))],
  workout_templates: [{ id: 1, pro_id: PRO, kind: 'program', name: 'Ipertrofia Uomo', folder: 'Massa', data: { weeks: 4, note: 'Nota del programma', workouts: [{ name: 'Push', items: [it(1)] }, { name: 'Pull', items: [it(2)] }] } },
    { id: 2, pro_id: PRO, kind: 'workout', name: 'Seduta braccia', folder: '', data: { items: [it(2)] } }, { id: 3, pro_id: PRO, kind: 'workout', name: 'Riscaldamento X', folder: '', data: { warm: true, items: [it(2)] } }, { id: 4, pro_id: PRO, kind: 'program', name: 'Struttura Y', data: { cyc: {} } }],
  nutrition_templates: [{ id: 1, pro_id: PRO, kind: 'plan', name: 'Definizione 2100', folder: 'Cut', data: meal('Definizione 2100', 'Riso') }, { id: 2, pro_id: PRO, kind: 'supp', name: 'Base salute', folder: '', data: { items: [{ name: 'Creatina', dose: '5 g' }] } }],
  meal_plans: [{ client_id: C(0), pro_id: PRO, updated_at: iso, plan: meal('Piano attuale', 'Avena') }, { client_id: C(1), pro_id: PRO, updated_at: iso, plan: meal('@@ - Massa Vegetariana', 'Quinoa', { start: dd(-20) }) }],
  supp_plans: [{ client_id: C(0), pro_id: PRO, updated_at: iso, plan: { items: [{ name: 'Omega 3' }] } }], plan_drafts: [], messages: [] });
(async () => { const srv = await serve(9100 + Math.floor(Math.random() * 60)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  await Promise.all([[1440, 900], [820, 1180], [390, 844], [320, 640]].map(async ([w, h]) => { const S = state(), WR = []; let names = [];
    const p = await page(b, { role: 'pro', w, h, mobile: w < 900, extra: (r, { PRO: _ }) => ({ exercises: [{ id: 1, name: 'Panca piana', cat: 'Petto' }, { id: 2, name: 'Rematore', cat: 'Dorso' }], ...S }) });
    await p.context().route(/\/rest\/v1\/(workouts|workout_templates|nutrition_templates|plan_drafts|meal_plans|supp_plans|messages)(\?|$)/, async route => { const rq = route.request(), m = rq.method(), u = new URL(rq.url()), t = u.pathname.split('/')[3], one = (rq.headers().accept || '').includes('pgrst.object');
      const F = [...u.searchParams].filter(([, v]) => /^(eq|in)\./.test(v)).map(([k, v]) => [k, v.startsWith('eq.') ? [v.slice(3)] : v.slice(4, -1).split(',')]), or = u.searchParams.get('or') || '';
      const match = r => F.every(([k, v]) => !(k in r) || v.includes(String(r[k]))) && !(or.includes('archived.is.null') && r.archived), off = +u.searchParams.get('offset') || 0;
      if (m === 'GET') { const L = S[t].filter(match).slice(off); return route.fulfill({ json: one ? L[0] || null : L, headers: { 'content-range': `0-${L.length}/${L.length}` } }); }
      const body = JSON.parse(rq.postData() || '{}'); WR.push({ t, m, body });
      if (m === 'PATCH') { const L = S[t].filter(match); L.forEach(r => Object.assign(r, body)); return route.fulfill({ json: one ? L[0] || null : L }); }
      if (m === 'DELETE') return route.fulfill({ status: 204, body: '' });
      const oc = u.searchParams.get('on_conflict'), A = [].concat(body).map((x, i) => Object.assign({ id: 5000 + S[t].length + i, created_at: iso, updated_at: iso }, x)); A.forEach(x => { const i = oc ? S[t].findIndex(r => r[oc] === x[oc]) : -1; i >= 0 ? S[t][i] = Object.assign(S[t][i], x) : S[t].push(x); }); return route.fulfill({ status: 201, json: one ? A[0] : A }); });
    const shot = n => p.screenshot({ path: `${__dirname}/out/asg-${n}-${w}.png` });
    const open = async (tab, i = 0) => { await p.evaluate(([id, t]) => COACHAPP.open(id, t), [C(i), tab]); await p.waitForSelector(`#caCB [data-a="asg:${C(i)}:${tab}"]`, { timeout: 15000 }); await p.waitForTimeout(900); };
    const picker = async (tab, i = 0) => { await open(tab, i); await p.locator(`#caCB [data-a="asg:${C(i)}:${tab}"]`).click(); await p.waitForSelector('#asL .plC'); await p.waitForTimeout(200); };
    const list = () => p.locator('#asL').innerText(), row = t => p.locator('#asL .plC', { hasText: t }).first(), last = () => p.locator('.plO').last();
    const fits = m => p.evaluate(() => { const B = document.querySelector('.plO:last-of-type .plB'); return B.scrollWidth <= B.clientWidth + 1 && [...B.querySelectorAll('button,input')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.right <= innerWidth + 1 && r.left >= -1); }); }).then(x => ok(x, `${w} ${m}: niente tagliato`));
    p.context().setDefaultTimeout(15000); await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000); await p.evaluate(() => { DC.prof.prefs = Object.assign({}, DC.prof.prefs, { autosave: false }); });
    names = await p.evaluate(async () => (await DC.sb.from('profiles').select('id,name').eq('pro_id', DC.me.id)).data); const N1 = (names.find(x => x.id === C(1)) || {}).name; S.meal_plans[1].plan.name = N1 + ' - Massa Vegetariana';

    // ALLENAMENTO
    await open('wk'); let t = await p.locator('#caCB').innerText(); ok(/2 programmi in bozza/.test(t) && /Apri schede allenamento/.test(t) && /Assegna nuovo programma/.test(t), `${w} Allenamento: tasto nuovo, tasto di prima e bozze dichiarate`, t); await shot('scheda');
    await picker('wk'); t = await list(); ok(/Programma pronto in bozza/.test(t) && /Ipertrofia Uomo/.test(t) && /Seduta braccia/.test(t) && /Forza Massimale/.test(t), `${w} elenco: bozze, modelli, programmi dei clienti`, t.slice(0, 500));
    ok(!/Riscaldamento X|Struttura Y/.test(t), `${w} niente riscaldamenti né strutture`); ok((t.match(/Forza Massimale/g) || []).length === 1 && /2 sedute · 5 settimane/.test(await row('Forza Massimale').innerText()), `${w} programma Coach Plus spezzato = uno solo`, await row('Forza Massimale').innerText());
    ok(await p.locator('#asL [data-as=more]').count() === 1, `${w} «Mostra altri» con elenchi lunghi`); await fits('elenco'); await shot('elenco');
    await p.fill('#asQ', 'forza'); await p.waitForTimeout(200); ok(await p.locator('#asL .plC').count() === 1, `${w} ricerca per nome`); await p.fill('#asQ', 'massa'); await p.waitForTimeout(200); ok(/Ipertrofia Uomo/.test(await list()), `${w} ricerca per cartella`); await p.fill('#asQ', 'zzqqk'); await p.waitForTimeout(200); ok(/Nessun risultato/.test(await list()), `${w} ricerca senza risultati`); await p.fill('#asQ', '');
    await p.locator('[data-as="tab:tpl"]').click(); ok(!/Forza Massimale/.test(await list()), `${w} filtro modelli`);
    await row('Ipertrofia').click(); await p.waitForSelector('#plVB'); t = await last().innerText(); ok(/Push/.test(t) && /Panca piana/.test(t) && /Rematore/.test(t) && /Modifica prima di assegnare/.test(t) && /Assegna così/.test(t), `${w} contenuto del programma e due scelte`, t); await fits('programma'); await shot('programma');
    // annulla: nessuna scrittura
    WR.length = 0; await last().locator('.plFt .btn', { hasText: 'Assegna così' }).click(); await p.waitForSelector('.pshO [data-d]'); await shot('quando'); ok(await p.evaluate(() => { const x = document.querySelector('.pshO [data-x=ok]'), r = x.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === x; }), `${w} «Quando parte?» sta sopra`);
    await p.locator('.pshO [data-x=no]').click(); await p.waitForTimeout(300); ok(!WR.length && await p.locator('#plVB').count() === 1, `${w} Annulla non scrive nulla e resta sul programma`, WR);
    await last().locator('.plFt .btn', { hasText: 'Assegna così' }).click(); await p.locator('.pshO [data-chat]').uncheck(); await p.locator('.pshO [data-x=ok]').click(); await p.waitForTimeout(1200);
    let ins = WR.filter(x => x.t === 'workouts' && x.m === 'POST'); ok(ins.length === 1 && ins[0].body.length === 2 && ins[0].body.every(x => x.client_id === C(0) && !x.archived && x.weeks === 4), `${w} assegnato: 2 sedute al cliente giusto`, ins);
    const oldW = S.workouts.find(x => x.id === 10); ok(oldW.archived && oldW.cycle.st === 'arch' && WR.findIndex(x => x.m === 'POST') < WR.findIndex(x => x.m === 'PATCH'), `${w} programma precedente in archivio (visibile), dopo aver creato il nuovo`, oldW); ok(!WR.some(x => x.t === 'messages' || x.m === 'DELETE'), `${w} nessun messaggio se tolgo la spunta, niente cancellato`); ok(!await p.locator('#plAS').count(), `${w} finestra chiusa`);
    // copia da un altro cliente, modificata prima
    WR.length = 0; await picker('wk'); await p.fill('#asQ', 'forza'); await p.waitForTimeout(200); await row('Forza Massimale').click(); await p.waitForSelector('#plVB'); ok(/Copia dal cliente/.test(await last().innerText()), `${w} avviso: copia di un altro cliente`);
    await last().locator('.plFt .btn', { hasText: 'Modifica prima' }).click(); await p.waitForSelector('.pshO [data-d]'); ok(!await p.locator('.pshO [data-chat]').count() && !await p.locator('.pshO [data-arch]').isVisible(), `${w} bozza: niente chat né archivio`); const d0 = await p.locator('.pshO [data-d]').inputValue(); await p.locator('.pshO [data-x=ok]').click(); await p.waitForTimeout(3500);
    ins = WR.filter(x => x.t === 'workouts' && x.m === 'POST')[0]; const R = ins ? ins.body : []; ok(R.length === 2 && R.every(x => x.archived && x.cycle.st === 'draft' && x.client_id === C(0) && !x.cycle.sentAt) && R[0].weeks === 2 && R[1].weeks === 3 && R[0].cycle.swap === 'coach', `${w} copia in bozza con durate e impostazioni`, R);
    ok(R.length === 2 && R[0].start_date === d0 && (new Date(R[1].start_date) - new Date(d0)) / 864e5 === 14, `${w} distanza tra i pezzi mantenuta`, R.map(x => x.start_date)); ok(!WR.some(x => x.t === 'workouts' && x.m === 'PATCH') && !S.workouts.find(x => x.id === 30).archived, `${w} attuale e originale intatti`);
    ok(await p.locator('.pgvOv').count() === 1 && /Forza Massimale/.test(await p.locator('.pgvOv').innerText()) && await p.locator('.pgvOv [data-pv=send]').count() === 1, `${w} si apre il programma da modificare con «Invia»`); await shot('modifica');
    await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(x => x.remove())); await p.goto(origin + '/#clienti'); await p.waitForTimeout(1500);
    // bozza già pronta
    await open('wk'); await p.locator('#caCB [data-wkdr] [data-a]').click(); await p.waitForSelector('#asL .plC'); t = await list(); ok(/pronto in bozza/.test(t) && !/Ipertrofia/.test(t), `${w} «Vedi le bozze» mostra solo quelle`, t);
    await row('pronto in bozza').click(); await p.waitForSelector('#plVB'); await last().locator('.plFt .btn', { hasText: 'Apri, modifica e invia' }).click(); await p.waitForTimeout(3000); ok(await p.locator('.pgvOv').count() === 1, `${w} bozza aperta nella vista completa`); t = await p.locator('.pgvOv').innerText(); ok(/Programma pronto in bozza/.test(t) && !/Altro/.test(t), `${w} aperta solo quella bozza, non l'altra con la stessa data`, t); await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(x => x.remove())); await p.goto(origin + '/#clienti'); await p.waitForTimeout(1500);

    // dopo un programma aperto da solo, «Apri schede allenamento» mostra tutto (r295pf)
    await open('wk', 1); await p.evaluate(() => window.progOpen('00000000-0000-4000-8000-000000000101', [30, 31])); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(x => x.remove()));
    ok(await p.locator('#trOnlyBar').count() === 1, `${w} programma aperto da solo: barra «Mostra tutti»`); await p.evaluate(() => window.trainOpen('00000000-0000-4000-8000-000000000100')); await p.waitForTimeout(1500);
    ok(await p.locator('#trOnlyBar').count() === 0 && /Ipertrofia/.test(await p.locator('#trTree').innerText()), `${w} poi le schede del cliente ci sono tutte`); await p.goto(origin + '/#clienti'); await p.waitForTimeout(1500);

    // ALIMENTAZIONE
    WR.length = 0; await picker('meal'); t = await list(); ok(/Definizione 2100/.test(t) && /Massa Vegetariana/.test(t) && !/Piano attuale/.test(t) && await row('Massa Vegetariana').locator('b').innerText() === 'Massa Vegetariana', `${w} Alimentazione: elenco modelli e piani dei clienti`, t); await shot('pasti');
    await row('Massa Vegetariana').click(); await p.waitForSelector('#plVB'); ok(/Quinoa/.test(await last().innerText()), `${w} piano completo prima di assegnare`);
    await last().locator('.plFt .btn', { hasText: 'Modifica prima' }).click(); await p.waitForTimeout(2500); let dr = WR.filter(x => x.t === 'plan_drafts')[0]; ok(dr && dr.body.kind === 'meal' && dr.body.client_id === C(0) && dr.body.plan.name === 'Massa Vegetariana' && dr.body.plan.start !== dd(-20), `${w} copia in bozza senza nome dell'altro cliente né vecchia data`, dr);
    ok(!WR.some(x => x.t === 'meal_plans') && await p.locator('.plO').count() === 1 && /bozza/i.test(await last().innerText()), `${w} si apre l'editor in bozza, piano attuale intatto`); await shot('pasti-modifica'); await p.evaluate(() => document.querySelectorAll('.plO').forEach(x => x.remove()));
    WR.length = 0; await picker('meal'); await row('Definizione').click(); await p.waitForSelector('#plVB'); await last().locator('.plFt .btn', { hasText: 'Assegna così' }).click(); await p.locator('#cwOk').click(); await p.waitForTimeout(1200);
    dr = WR.filter(x => x.t === 'meal_plans'); ok(dr.length === 1 && dr[0].body.client_id === C(0) && dr[0].body.plan.name === 'Definizione 2100' && S.meal_plans[1].plan.name.includes('Massa'), `${w} piano assegnato solo a questo cliente`, dr); ok(WR.filter(x => x.t === 'messages').length === 1, `${w} un solo avviso in chat, con la spunta`);

    // INTEGRAZIONE
    WR.length = 0; await picker('supp'); await p.fill('#asQ', 'creatina'); await p.waitForTimeout(200); await row('Base salute').click(); await p.waitForSelector('#plVB'); ok(/Creatina/.test(await last().innerText()), `${w} Integrazione: ricerca per integratore e contenuto`);
    await last().locator('.plFt .btn', { hasText: 'Modifica prima' }).click(); await p.waitForTimeout(2000); ok(WR.some(x => x.t === 'plan_drafts' && x.body.kind === 'supp') && !WR.some(x => x.t === 'supp_plans'), `${w} integrazione in bozza, attuale intatta`, WR); await p.evaluate(() => document.querySelectorAll('.plO').forEach(x => x.remove()));
    WR.length = 0; await picker('supp'); await p.locator('[data-as="tab:tpl"]').click(); await row('Base salute').click(); await p.waitForSelector('#plVB'); await last().locator('.plFt .btn', { hasText: 'Assegna così' }).click(); await p.locator('#cwC').uncheck(); await p.locator('#cwOk').click(); await p.waitForTimeout(1000); ok(WR.filter(x => x.t === 'supp_plans').length === 1 && !WR.some(x => x.t === 'messages'), `${w} integrazione assegnata`, WR);
    // cliente senza niente
    await open('wk', 4); ok(await p.locator('#caCB .caAsg').isVisible(), `${w} tasto presente anche senza schede`);
    ok(!(p._errs || []).length, `${w} nessun errore JavaScript`, p._errs); await p.context().close(); })).catch(e => { fail++; console.log('ERR ' + (e.stack || e)); });
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0); })();
