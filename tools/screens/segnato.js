// Il cliente vede subito quello che inserisce (Davide 24/12, consulenza con Tiziano Bellini): conferma, «Segnato oggi», acqua con orari,
// attività, misure, diario; rete lenta, errore, doppio tocco, «2» = litri, modifica e togli. Supabase finto che ricorda le scritture.
// node tools/screens/segnato.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const pad = n => String(n).padStart(2, '0'), day = k => { const d = new Date(Date.now() - k * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const at = (h, m, k = 0) => { const d = new Date(Date.now() - k * 864e5); d.setHours(h, m, 0, 0); return d.toISOString(); };
const rem = { id: 4, user_id: CL0, kind: 'water', label: '', times: ['09:00'], days: [1, 2, 3, 4, 5, 6, 7], goal_ml: 2000, active: true };
const seed = () => ({ client_reminders: [{ ...rem }, { ...rem, id: 5, kind: 'supp', label: 'Omega 3', goal_ml: null }],
  client_reminder_log: [{ id: 1, reminder_id: 4, user_id: CL0, day: day(0), slot: '09:00', status: 'done', amount_ml: 250, at: at(0, 1) }, { id: 2, reminder_id: 4, user_id: CL0, day: day(1), slot: '10:00', status: 'done', amount_ml: 500, at: at(10, 4, 1) }],
  activities: [{ id: 1, client_id: CL0, day: day(0), start_at: at(0, 2), type: 'mtb', name: 'MTB', min: 178, source: 'garmin', ext_id: 'g1', extra: {}, hidden: false, note: '', created_at: at(0, 3) }],
  food_diary: [], progress_entries: [], progress_photos: [], circ_entries: [], workout_logs: [], messages: [] });
async function withDb(p, o) { const db = seed(), log = []; let nid = 100;
  await p.route(/rest\/v1\/(client_reminders|client_reminder_log|activities|food_diary|progress_entries|progress_photos|circ_entries|workout_logs)\b/, async r => {
    const q = r.request(), m = q.method(), u = new URL(q.url()), t = u.pathname.split('/').pop(), T = db[t]; let body = null; try { body = q.postDataJSON(); } catch (e) {}
    const one = /pgrst\.object/.test(q.headers()['accept'] || ''), hit = x => [...u.searchParams].every(([k, v]) => { const e = /^(eq|gte)\.(.*)$/.exec(v); return !e || !(k in x) || (e[1] === 'eq' ? String(x[k]) === e[2] : String(x[k]) >= e[2]); });
    if (m !== 'GET') { log.push({ m, t, body, q: u.search }); if (o.delay) await new Promise(z => setTimeout(z, o.delay)); if (o.fail) return r.fulfill({ status: 500, json: { message: 'server non raggiungibile' } }); }
    const out = L => r.fulfill({ status: m === 'POST' ? 201 : 200, json: one ? L[0] || null : L });
    if (m === 'GET') { if (t === 'activities' && o.slowAct) await new Promise(z => setTimeout(z, o.slowAct)); return out(T.filter(hit)); }
    if (m === 'POST') { const L = (Array.isArray(body) ? body : [body]).map(x => { const k = (u.searchParams.get('on_conflict') || '').split(',').filter(Boolean), old = k.length && T.find(y => k.every(c => String(y[c]) === String(x[c]))); if (old) return Object.assign(old, x); const n = Object.assign({ id: ++nid, created_at: new Date().toISOString() }, x); T.push(n); return n; }); return out(L); }
    const L = T.filter(hit); if (m === 'PATCH') { L.forEach(x => Object.assign(x, body)); return out(L); }
    db[t] = T.filter(x => !L.includes(x)); return r.fulfill({ status: 204, body: '' }); });
  return { db, log }; }
(async () => { const srv = await serve(9400 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const run = async (w, h, mobile) => { const n = mobile ? 'telefono' : 'computer', o = { slowAct: 4000 }; const p = await page(b, { role: 'client', w, h, mobile, extra: () => ({ messages: [] }) }); p.setDefaultTimeout(8000); const { db, log } = await withDb(p, o);
    const rows = async () => (await p.locator('#sgBox .sgI').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')), bar = () => p.locator('#sgOk').innerText().then(x => x.replace(/\s+/g, ' '), () => '');
    await p.goto(O + '/#oggi'); // le attività arrivano dopo il resto (telefono lento): il riquadro si aggiorna da solo
    await p.waitForFunction(() => document.querySelectorAll('#sgBox .sgI').length >= 2 && /2 voci/.test((document.querySelector('[data-sgtile]') || {}).innerText || ''), null, { timeout: 30000 }).catch(() => {}); o.slowAct = 0; await p.waitForTimeout(500);
    let R = await rows(); ok(R.length === 2 && R.some(x => /Acqua 250 ml/.test(x)) && R.some(x => /Mountain bike.*2 h 58 min.*Garmin/.test(x)), n + ': «Segnato oggi» elenca acqua e attività di oggi', R);
    ok(await p.locator('[data-sgtile]').isVisible() && /2 voci/.test(await p.locator('[data-sgtile]').innerText()), n + ': riquadrino in «La tua situazione»');
    ok(!/Togli/.test(R.find(x => /Garmin/.test(x)) || 'Togli'), n + ': attività del dispositivo non cancellabile da qui');
    ok(/Apri/.test(R.find(x => /Garmin/.test(x)) || ''), n + ': attività del dispositivo, «Apri» al posto di «Modifica»', R);
    // rete lenta: si vede subito, tre tocchi = tre bevute
    o.delay = 1500; await p.click('#rmBox [data-rmw="250"]'); await p.waitForTimeout(150);
    ok(/0,50? l/.test(await p.locator('#rmBox .rmW').innerText()) && /salvo/.test(await p.locator('#rmBox .rmDr').innerText()), n + ': rete lenta, acqua visibile subito', await p.locator('#rmBox').innerText());
    await p.click('#rmBox [data-rmw="500"]'); await p.click('#rmBox [data-rmw="250"]'); await p.waitForTimeout(2600); o.delay = 0;
    ok(db.client_reminder_log.filter(x => x.day === day(0)).length === 4, n + ': tre tocchi ravvicinati, tre righe', db.client_reminder_log.length);
    let B = await bar(); ok(/✓.*Acqua: 250 ml.*Segnato alle \d\d:\d\d.*oggi 1,25 l di 2 l/.test(B), n + ': conferma con orario e totale', B);
    const box = await p.locator('#sgOk').boundingBox(); ok(box && box.x >= 0 && box.x + box.width <= w && box.y >= 0 && box.y < h / 3, n + ': conferma tutta dentro lo schermo', box);
    await p.screenshot({ path: `${OUT}/segnato-acqua-${w}.png` });
    await p.click('#sgOk [data-ok="undo"]'); await p.waitForTimeout(700); ok(db.client_reminder_log.filter(x => x.day === day(0)).length === 3 && /1 l|1,0 l/.test(await p.locator('#rmBox .rmW').innerText()), n + ': Annulla toglie l\'ultima', await p.locator('#rmBox .rmW').innerText());
    // «2» = 2 litri
    await p.click('#rmBox [data-rmw="x"]'); await p.fill('[data-rmwi]', '2'); await p.click('#rmBox [data-rmw="ok"]'); ok(/litri\?/.test(await p.locator('.rmS').innerText()), n + ': «2» chiede se sono litri');
    await p.click('.rmS [data-v="2000"]'); await p.waitForTimeout(700); ok(db.client_reminder_log.some(x => x.amount_ml === 2000) && !db.client_reminder_log.some(x => x.amount_ml === 2), n + ': segnati 2000 ml, non 2');
    // modifica della bevuta segnata dalla notifica, poi togli (torna «inviata», così la notifica non riparte)
    await p.locator('#sgBox .sgI', { hasText: 'Acqua 2000 ml' }).locator('[data-sg="ed"]').click(); await p.fill('.rmS [data-mlx]', '330'); await p.click('.rmS [data-sv]'); await p.waitForTimeout(700); ok(db.client_reminder_log.some(x => x.amount_ml === 330) && (await rows()).some(x => /330 ml/.test(x)), n + ': quantità corretta dall\'elenco', await rows());
    { const x = p.locator('#sgBox [data-row="rem:1"] [data-sg="del"]'); await x.click(); ok(db.client_reminder_log.find(y => y.id === 1).status === 'done', n + ': un tocco solo non toglie'); await x.click(); await p.waitForTimeout(700); const y = db.client_reminder_log.find(z => z.id === 1); ok(y && y.status === 'sent' && y.amount_ml === null, n + ': tolta senza far ripartire la notifica', y); }
    // errore: niente conferma, il totale torna com'era
    const pre = await p.locator('#rmBox .rmW').innerText(); await p.evaluate(() => { document.getElementById('sgOk').hidden = true; }); o.fail = 1; await p.click('#rmBox [data-rmw="500"]'); await p.waitForTimeout(700); o.fail = 0;
    ok(await p.locator('#rmBox .rmW').innerText() === pre && /non segnata/.test(await p.locator('#toast').innerText()) && !await p.locator('#sgOk').isVisible(), n + ': se il server rifiuta lo dice e non resta segnata');
    // giorno prima
    await p.click('#sgBox [data-sg="prev"]'); R = await rows(); ok(R.length === 1 && /500 ml/.test(R[0]) && /ieri/i.test(await p.locator('#sgBox .sgN').innerText()), n + ': ieri', R); await p.click('#sgBox [data-sg="next"]');
    // attività: doppio invio con rete lenta = una riga sola
    await p.evaluate(() => { location.hash = '#attivita'; }); await p.waitForSelector('#atvBox .atvOg'); await p.click('.atvQ [data-atv-new="camminata"]'); await p.fill('.atvF [name=mm]', '45'); o.delay = 800;
    await p.click('.atvF [type=submit]'); ok(/Salvo/.test(await p.locator('.atvF [type=submit]').innerText()), n + ': attività, il tasto dice «Salvo…»'); await p.evaluate(() => { const f = document.querySelector('.atvF'); f && f.requestSubmit(); }); await p.waitForTimeout(1800); o.delay = 0;
    ok(db.activities.length === 2, n + ': attività salvata una volta sola', db.activities.length); B = await bar(); ok(/Camminata 45 min.*oggi 2 attività, 3 h 43 min/.test(B), n + ': conferma attività col totale', B);
    ok(/Oggi: 2 attività segnate/.test(await p.locator('.atvOg').innerText()), n + ': totale di oggi in cima ad Attività'); await p.waitForTimeout(700);
    const y = await p.locator('.atvI.hot').boundingBox().catch(() => null); ok(y && y.y > 0 && y.y < h, n + ': la riga nuova è evidenziata e a schermo', y); await p.screenshot({ path: `${OUT}/segnato-attivita-${w}.png` });
    // peso
    await p.evaluate(() => { location.hash = '#progressi'; }); await p.waitForTimeout(1500); await p.evaluate(() => { document.querySelector('[data-pg="weight"]').value = '78,4'; return PROGRESSI.saveForm(); }); await p.waitForTimeout(900);
    ok(/Peso 78,4 kg/.test(await bar()), n + ': conferma del peso', await bar()); ok(/Salvato alle \d\d:\d\d.*78,4 kg/.test(await p.locator('#pgMsg').innerHTML().then(x => x.replace(/<[^>]+>/g, ''))), n + ': resta scritto nel modulo cosa è stato salvato', await p.locator('#pgMsg').innerHTML());
    // pasto scritto da un'altra parte dell'app (qui con la stessa libreria): conferma ed elenco lo prendono da soli
    await p.evaluate(([id, pro, d]) => DC.sb.from('food_diary').insert({ client_id: id, pro_id: pro, day: d, meal: 'Pranzo', kind: 'food', name: 'Riso <b>basmati</b>', grams: 80, kcal: 290, p: 6, c: 60, f: 1 }), [CL0, PRO, day(0)]); await p.waitForTimeout(500);
    ok(/Pranzo: Riso <b>basmati<\/b>/.test(await bar()), n + ': conferma del pasto, testo mai interpretato come codice', await bar());
    // sincronizzazione automatica: nessuna conferma
    await p.evaluate(() => { document.getElementById('sgOk').hidden = true; }); await p.evaluate(([id, d]) => DC.sb.from('activities').upsert([{ client_id: id, day: d, type: 'corsa', name: 'Corsa', min: 20, source: 'phone', ext_id: 'x' }]), [CL0, day(0)]); await p.waitForTimeout(400); ok(!await p.locator('#sgOk').isVisible(), n + ': dati del telefono in arrivo, nessuna conferma falsa');
    // Vedi → elenco completo, con tutto
    await p.evaluate(() => SEGNATO.show()); await p.waitForTimeout(1500); if (await p.locator('#sgBox [data-sg="more"]').count()) await p.click('#sgBox [data-sg="more"]'); R = await rows();
    ok(['Acqua', 'Camminata', 'Misurazione', 'Pranzo'].every(k => R.some(x => x.includes(k))), n + ': in Oggi c\'è tutto quello che ho inserito', R);
    const v = await p.locator('#sgBox').boundingBox(); ok(v && v.y < h && v.y + v.height > 0, n + ': «Vedi» porta al riquadro', v);
    const over = await p.evaluate(() => { const B = document.getElementById('sgBox').getBoundingClientRect(); return [...document.querySelectorAll('#sgBox *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > B.right + 1).length; }); ok(!over, n + ': niente esce dal riquadro', over);
    { const r = await p.evaluate(() => { const L = document.querySelector('#sgBox .sgL').getBoundingClientRect(); return [...document.querySelectorAll('#sgBox .sgI')].filter(x => Math.abs(x.getBoundingClientRect().width - L.width) > 2 || Math.abs(x.getBoundingClientRect().left - L.left) > 2).length; }); ok(r === 0, n + ': le righe sono allineate e larghe quanto il riquadro', r); }
    await p.locator('#sgBox').scrollIntoViewIfNeeded(); await p.evaluate(() => { document.getElementById('sgOk').hidden = true; document.getElementById('toast').hidden = true; document.getElementById('sgBox').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/segnato-elenco-${w}.png` });
    // togli l'attività a mano
    await p.locator('#sgBox .sgI', { hasText: 'Camminata' }).locator('[data-sg="del"]').click(); await p.locator('#sgBox .sgI', { hasText: 'Camminata' }).locator('[data-sg="del"]').click(); await p.waitForTimeout(600); ok(!db.activities.some(x => x.type === 'camminata') && !(await rows()).some(x => /Camminata/.test(x)), n + ': attività tolta dall\'elenco');
    ok(!(p._errs || []).length, n + ': nessun errore in pagina', p._errs); await p.context().close(); };
  await Promise.all([run(390, 844, true), run(1440, 900, false)]);
  // il professionista non vede né riquadro né conferme
  { const p = await page(b, { role: 'pro' }); await p.goto(O + '/#dashboard'); await p.waitForTimeout(3500); ok(!await p.locator('#sgBox:visible,[data-sgtile]:visible,#sgOk:visible').count(), 'professionista: niente riquadro del cliente'); await p.context().close(); }
  await b.close(); srv.close(); console.log(bad ? bad + ' errori' : 'Tutto ok'); process.exit(bad ? 1 : 0);
})();
