// Invio programmato dei piani (r298): dialogo da bozza alimentare, integrazione e programma, modifica/annulla, elenco in Piani,
// sedute aggiunte dopo, invio a mano che chiude la programmazione, cliente senza accesso.   node tools/screens/plansched.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CID = '00000000-0000-4000-8000-000000000100', now = new Date().toISOString();
const iso = d => new Date(Date.now() + d * 864e5).toISOString();
const meal = { name: 'F8 Reverse diet', start: iso(18).slice(0, 10), kcal: 2100, p: 160, c: 220, f: 60, nweeks: 1, meals: [{ n: 'Pranzo', t: '13:00', kcal: 700, p: 50, c: 80, f: 20 }] };
const supp = { name: 'Integrazione F8', nweeks: 1, items: [{ name: 'Creatina', dose: '5 g', timing: 'Colazione' }] };
const wk = (id, st) => ({ id, client_id: CID, pro_id: PRO, name: 'Seduta ' + id, note: '', items: [], weeks: 4, start_date: iso(18).slice(0, 10), pos: id, archived: true, created_at: now, updated_at: now, cycle: { st, prog: 'Ondulata F8' } });
(async () => {
  const srv = await serve(9100 + Math.floor(Math.random() * 90)), port = srv.address().port, b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (c || x == null ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const DR = [{ id: 1, client_id: CID, pro_id: PRO, kind: 'meal', name: meal.name, plan: meal, status: 'draft', made_by: 'ai', sent_at: null, created_at: now, updated_at: now }, { id: 2, client_id: CID, pro_id: PRO, kind: 'supp', name: supp.name, plan: supp, status: 'ok', made_by: 'coach', sent_at: null, created_at: now, updated_at: now }];
    const p = await page(b, { role: 'pro', w, h, mobile, extra: () => ({ plan_drafts: DR, supp_plans: [], meal_plans: [], workouts: [wk(51, 'draft'), wk(52, 'draft')] }) });
    const S = [], log = []; let n = 0; // tabella plan_schedules con stato, come PostgREST
    await p.context().route(/\/rest\/v1\/(plan_schedules|messages|plan_drafts|workouts)/, async (route, req) => {
      const u = new URL(req.url()), t = u.pathname.split('/')[3], m = req.method(), body = m === 'GET' ? null : JSON.parse(req.postData() || 'null'), id = (u.searchParams.get('id') || '').replace('eq.', '');
      if (m !== 'GET') log.push({ t, m, body, id });
      if (t !== 'plan_schedules') { if (m === 'PATCH' && t === 'plan_drafts') { const d = DR.find(x => x.id === +id); Object.assign(d, body); return route.fulfill({ json: d }); } if (m === 'PATCH') return route.fulfill({ json: { id: +id, ...body } }); return route.fallback(); }
      if (m === 'GET') return route.fulfill({ json: S });
      if (m === 'POST') { const r = { id: 's' + ++n, ...body }; S.push(r); return route.fulfill({ status: 201, json: r }); }
      const r = S.find(x => x.id === id); Object.assign(r, body); return route.fulfill({ json: r });
    });
    await p.goto(`http://localhost:${port}/#piani`); await p.waitForFunction(() => window.DC && DC.me && window.PLANSCHED && window.PLANS, null, { timeout: 20000 });
    await p.addStyleTag({ content: '.upd,#toast{display:none!important}' }); await p.waitForSelector('#caSched .schP');
    chk(w + ' elenco invii vuoto in Piani', /nessuno in arrivo/.test(await p.textContent('#caSched')));
    // alimentazione
    await p.evaluate(([c, d]) => PLANS.mealEditor(c, 'Alessandra Pilloni', d.plan, null, { draft: d }), [CID, DR[0]]); await p.click('[data-a="dsched"]'); await p.waitForSelector('.schO #psWhen');
    const def = await p.inputValue('#psWhen'), want = new Date(meal.start + 'T12:00'); want.setDate(want.getDate() - 1);
    chk(w + ' data proposta: giorno prima dell\'inizio alle 18', def.endsWith('T18:00') && +def.slice(8, 10) === want.getDate(), def);
    const box = await p.locator('.schB').boundingBox(); chk(w + ' finestra dentro lo schermo', box.x >= 0 && box.x + box.width <= w + 1 && box.height <= h, box);
    chk(w + ' finestra sopra l\'editor', await p.evaluate(() => { const r = document.querySelector('#psSave').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('.schO') || r.bottom > innerHeight; }));
    await p.screenshot({ path: `${OUT}/plansched-finestra-${w}.png` });
    await p.fill('#psWhen', '2020-01-01T10:00'); await p.click('#psSave'); await p.waitForTimeout(150); chk(w + ' data passata rifiutata', S.length === 0);
    await p.fill('#psWhen', def); await p.fill('#psMsg', 'Ciao {nome}, ecco F8'); await p.click('#psSave'); await p.waitForSelector('.schO', { state: 'detached' });
    chk(w + ' alimentazione programmata', S.length === 1 && S[0].kind === 'meal' && S[0].draft_id === 1 && S[0].client_id === CID && S[0].status === 'scheduled' && S[0].message === 'Ciao {nome}, ecco F8' && new Date(S[0].send_at) - new Date(S[0].remind_at) === 864e5, S);
    chk(w + ' niente inviato al cliente', !log.some(x => x.t === 'messages'));
    chk(w + ' editor: tasto con la data', /Parte .*modifica o annulla/.test(await p.textContent('[data-a="dsched"]')));
    // modifica e annulla
    await p.click('[data-a="dsched"]'); await p.waitForSelector('#psCancel'); await p.click('.schQ [data-when] >> nth=0'); await p.click('#psSave'); await p.waitForSelector('.schO', { state: 'detached' });
    chk(w + ' modifica: stessa riga, data nuova', S.length === 1 && new Date(S[0].send_at).getHours() === 9, S);
    await p.click('[data-a="dsched"]'); await p.waitForSelector('#psCancel'); await p.click('#psCancel'); await p.waitForSelector('.schO', { state: 'detached' });
    chk(w + ' annullato', S[0].status === 'cancelled'); chk(w + ' dopo l\'annullo torna Programma invio', /Programma invio/.test(await p.textContent('[data-a="dsched"]')));
    await p.evaluate(() => document.querySelectorAll('.plO,.tr-ov,.dyO').forEach(x => x.remove()));
    // integrazione
    await p.evaluate(([c, d]) => PLANS.suppEditor(c, 'Alessandra Pilloni', d.plan, null, { draft: d }), [CID, DR[1]]); await p.click('[data-a="dsched"]'); await p.waitForSelector('#psSave'); await p.click('#psSave'); await p.waitForSelector('.schO', { state: 'detached' });
    chk(w + ' integrazione programmata', S.length === 2 && S[1].kind === 'supp' && S[1].draft_id === 2, S);
    await p.evaluate(() => document.querySelectorAll('.plO,.tr-ov,.dyO').forEach(x => x.remove()));
    await p.waitForFunction(() => /1 in arrivo/.test((document.querySelector('#caSched') || {}).textContent || '')); await p.click('#caSched summary'); await p.waitForTimeout(200);
    chk(w + ' elenco in Piani con cliente e data', /Integrazione F8[\s\S]*Alessandra Pilloni[\s\S]*parte/.test(await p.textContent('#caSched')) && await p.locator('#caSched [data-sched]').isVisible());
    await p.screenshot({ path: `${OUT}/plansched-elenco-${w}.png` });
    // invio a mano: la programmazione si chiude
    await p.evaluate(() => PSTATE.markDraft(2, { status: 'ok', sent_at: new Date().toISOString() })); chk(w + ' invio a mano chiude la programmazione', S[1].status === 'cancelled');
    // allenamento, dall'albero dei programmi
    await p.evaluate(c => window.trainOpen ? trainOpen(c) : (location.hash = '#allenamento'), CID); await p.evaluate(() => { location.hash = '#allenamento'; });
    await p.waitForSelector('#trTree details.cyM > summary', { timeout: 15000 }); await p.waitForTimeout(400);
    if (!(await p.locator('#trTree details.cyM').first().evaluate(d => d.open))) await p.locator('#trTree details.cyM > summary').first().click(); // 24/12 Davide: righe chiuse di default
    const bt = p.locator('#trTree [data-gps$="|sched"]').first(); await bt.waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
    if (await bt.count()) { if (!(await bt.isVisible())) await p.locator('#trTree details.cyM > summary').first().click(); await bt.click(); await p.waitForSelector('#psArch'); await p.click('#psSave'); await p.waitForSelector('.schO', { state: 'detached' }); }
    const s3 = S[2]; chk(w + ' programma: tutte le sedute, archivio attivo', s3 && s3.kind === 'wk' && s3.workout_ids.join() === '51,52' && s3.archive_prev === true && s3.title === 'Ondulata F8', S);
    await p.waitForTimeout(300); chk(w + ' etichetta con la data sul programma', /Parte/.test(await p.textContent('#trTree details.cyM > summary')));
    await p.screenshot({ path: `${OUT}/plansched-allenamento-${w}.png` });
    await p.evaluate(() => PLANSCHED.sync(PLANSCHED.forWorkouts([52]), [51, 52, 53])); await p.waitForTimeout(200); chk(w + ' seduta aggiunta dopo: parte anche lei', s3 && s3.workout_ids.join() === '51,52,53');
    chk(w + ' nessun errore in pagina', !(p._errs || []).length, p._errs); await p.context().close();
  }
  const c = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); let asked = 0; await c.context().route(/plan_schedules/, r => { asked++; return r.fulfill({ json: [] }); });
  await c.goto(`http://localhost:${port}/#oggi`); await c.waitForFunction(() => window.DC && DC.me && window.PLANSCHED, null, { timeout: 20000 }); await c.waitForTimeout(800);
  chk('cliente: nessuna traccia degli invii programmati', asked === 0 && !(await c.locator('[data-a="dsched"],.schP').count()));
  await b.close(); srv.close(); console.log(bad ? `ERR ${bad} controlli falliti` : 'plansched OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('ERR', e); process.exit(1); });
