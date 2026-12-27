// Tutto ciò che il cliente segna resta (Davide 27/12, Alessandro Tavella: uscito dall'allenamento, ritrovato un solo esercizio).
// Uscite a metà, memoria del telefono svuotata, memoria piena, rete assente, secondo dispositivo. Server finto con le regole di supabase/client-live.sql.
// node tools/screens/salva-tutto.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', OUT = __dirname + '/out', H = 36e5;
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const START = ymd(new Date(Date.now() - 6 * 24 * H));
const W = (id, name) => ({ id, client_id: CL0, pro_id: PRO, name, pos: id, weeks: 6, start_date: START, archived: false, created_at: new Date().toISOString(), items: [1, 2].map(ex => ({ ex, sets: 3, reps: '8-12', rest: 0 })) });
const FORM = () => ({ id: 77, form_id: 1, client_id: CL0, pro_id: PRO, title: 'Check-in settimanale', status: 'sent', created_at: new Date().toISOString(), answers: {}, questions: [{ id: 'a', t: 'text', q: 'Come stai?' }, { id: 'b', t: 'long', q: 'Note' }] });
const key = (id, w = 0) => `trDraft:${CL0}:${id}:w${w}`;
function server() { return { live: {}, form: FORM(), logs: [], diary: [], acts: [], prog: [], water: [], notes: [], n: 0 }; }
async function dev(b, origin, S, { w = 390, seed = null, table = true } = {}) { // un dispositivo: memoria sua, server in comune
  const p = await page(b, { role: 'client', w, h: 844, mobile: w < 900, extra: () => ({ messages: [], workouts: [W(71, 'A · Spinta'), W(72, 'B · Gambe')], workout_logs: [], exercise_notes: [], progress_entries: [], form_assign: [S.form], client_reminders: [{ id: 5, user_id: CL0, kind: 'water', active: true, times: ['10:00'], days: [1, 2, 3, 4, 5, 6, 7], goal_ml: 2000 }], client_reminder_log: S.water }) });
  p.setDefaultTimeout(25000); p.errs = []; p.on('pageerror', e => { if (!/Access is denied for this document/.test(e.message)) p.errs.push(e.message); }); /* about:blank non ha memoria */ p.net = true;
  if (seed) await p.addInitScript(d => { if (!sessionStorage.getItem('seme')) { sessionStorage.setItem('seme', '1'); Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))); } }, seed);
  await p.route(/supabase\.co\/rest\/v1\//, async r => { const q = r.request(), u = new URL(q.url()), t = u.pathname.split('/')[3], m = q.method(); if (!p.net) return r.abort('internetdisconnected');
    const one = (q.headers().accept || '').includes('pgrst.object'), body = m === 'GET' || m === 'DELETE' ? null : JSON.parse(q.postData() || 'null');
    if (t === 'client_live') {
      if (!table) return r.fulfill({ status: 404, json: { code: 'PGRST205', message: "Could not find the table 'public.client_live' in the schema cache" } });
      if (m === 'GET') { let L = Object.values(S.live); const k = u.searchParams.get('k'), g = u.searchParams.get('updated_at'); if (k) { const K = k.slice(4, -1).split(/,(?=")|,(?=[a-zA-Z])/).map(x => x.replace(/^"|"$/g, '')); L = L.filter(x => K.includes(x.k)); } if (g) L = L.filter(x => x.updated_at > g.slice(3)); if (u.searchParams.get('or')) L = L.filter(x => !x.gone || true); return r.fulfill({ json: L.sort((a, b) => a.updated_at < b.updated_at ? 1 : -1) }); }
      const back = [].concat(body).map(x => { const o = S.live[x.k]; if (!(o && o.t !== x.t && o.t > (x.b || 0))) { S.live[x.k] = Object.assign({}, x, { updated_at: new Date().toISOString() }); S.n++; } return S.live[x.k]; }); return r.fulfill({ status: 201, json: back.map(({ k, t, gone }) => ({ k, t, gone })) }); }
    if (t === 'form_assign' && m === 'PATCH') { Object.assign(S.form, body); return r.fulfill({ json: [S.form] }); }
    const T = { workout_logs: S.logs, food_diary: S.diary, activities: S.acts, progress_entries: S.prog, client_reminder_log: S.water, exercise_notes: S.notes }[t];
    if (T && m === 'POST') { const o = Object.assign({ id: 900 + T.length, created_at: new Date().toISOString(), done_at: new Date().toISOString() }, [].concat(body)[0]); T.push(o); return r.fulfill({ status: 201, json: one ? o : [o] }); }
    if (T && m === 'GET' && t !== 'workout_logs') return r.fulfill({ json: T, headers: { 'content-range': `0-${T.length}/${T.length}` } });
    return r.fallback(); });
  p.go = async h => { await p.goto(`${origin}/?x=${Math.random()}${h}`); await p.waitForFunction(() => window.DC && DC.me && DC.prof && window.SAVE); await p.waitForTimeout(900); };
  p.kill = async () => { await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(250); await p.goto('about:blank'); }; // app chiusa di colpo: conta solo ciò che è già partito
  p.sess = async i => { await p.go('#allenamento'); await p.waitForSelector('#trTree .cyNs,#trBack', { state: 'attached' }); await p.waitForTimeout(500); if (await p.locator('#trAll').count()) await p.locator('#trAll').click(); if (await p.locator('#trBack').count()) await p.locator('#trBack').click(); await p.waitForSelector('#trTree .cyNs'); await p.locator('#trTree .cyNs').nth(i).click(); await p.waitForSelector('#tr .tr-tiles'); };
  p.ex = async k => { if (await p.locator('#trAll').count()) await p.locator('#trAll').click(); await p.locator(`#tr [data-ek="${k}"]`).click(); };
  p.tick = (i, j) => p.locator(`#tr [data-done][data-i="${i}"][data-j="${j}"]`).click();
  p.nums = async () => { if (await p.locator('#trAll').count()) await p.locator('#trAll').click(); return (await p.locator('#tr .tr-tiles').innerText()).match(/\d\/3/g); };
  p.sync = () => p.waitForFunction(() => { const s = SAVE.state(); return !s.off && !s.dirty.length; }, null, { timeout: 25000 });
  return p;
}
const wipe = p => p.evaluate(() => Object.keys(localStorage).filter(k => !/^sb-|^dc-onb|^dc-no/.test(k)).forEach(k => localStorage.removeItem(k)));
async function run(b, origin, w) {
  const T = w + ': ', S = server(); let p = await dev(b, origin, S, { w });
  /* allenamento lasciato a metà */
  await p.sess(0); await p.ex(0); await p.locator('#tr input[data-i="0"][data-j="0"][data-f="load"]').fill('42.5'); await p.tick(0, 0); await p.locator('#tr [data-i="0"][data-f="note"]').fill('spalla un po\' rigida'); await p.ex(1); await p.tick(1, 0); await p.tick(1, 1);
  await p.locator('#tr input[data-i="1"][data-j="2"][data-f="reps"]').fill('7'); // scritta e subito fuori, senza spuntarla
  await p.kill();
  let d = S.live[key(71)]; ok(d && d.v.items[1].sets.filter(x => x.done).length === 2 && d.v.items[1].sets[2].reps === '7' && d.v.items[0].note.includes('rigida'), T + 'uscita improvvisa: serie, carichi e note già sul server', d);
  await p.sess(0); ok(String(await p.nums()) === '1/3,2/3', T + 'al rientro la scheda è com\'era', await p.nums());
  await wipe(p); await p.sess(0); await p.waitForTimeout(400); ok(String(await p.nums()) === '1/3,2/3', T + 'memoria del telefono svuotata (Safari): tutto torna dal server', await p.nums());
  await p.ex(0); ok(await p.locator('#tr input[data-i="0"][data-j="0"][data-f="load"]').inputValue() === '42.5' && (await p.locator('#tr [data-i="0"][data-f="note"]').inputValue()).includes('rigida'), T + 'carico e nota compresi');
  /* secondo dispositivo, anche con modifiche diverse fatte senza rete */
  let q = await dev(b, origin, S, { w }); await q.sess(0); await q.waitForTimeout(400); ok(String(await q.nums()) === '1/3,2/3', T + 'secondo dispositivo: stessa scheda a metà');
  q.net = false; await q.ex(0); await q.tick(0, 1); await q.waitForTimeout(900); await p.tick(0, 2); await p.sync(); q.net = true; await q.evaluate(() => dispatchEvent(new Event('online'))); await q.sync(); await q.waitForTimeout(300);
  ok(String(await q.nums()) === '3/3,2/3', T + 'due dispositivi con serie diverse: si uniscono, nessuna persa', await q.nums());
  await p.evaluate(() => SAVE.pull()); await p.waitForTimeout(400); ok(String(await p.nums()) === '3/3,2/3', T + 'anche il primo le riceve', await p.nums());
  /* fine allenamento: la bozza si chiude ovunque e non torna */
  await p.locator('#trEnd').click(); await p.waitForFunction(() => !document.querySelector('#trReport')); await p.sync(); ok(S.logs.length === 1 && S.live[key(71)].gone, T + 'registrato: la copia sul server risulta chiusa');
  await q.evaluate(() => SAVE.pull()); await q.waitForTimeout(400); ok(String(await q.nums()) === '0/3,0/3', T + 'l\'altro dispositivo riparte pulito'); await wipe(p); await p.sess(0); ok(String(await p.nums()) === '0/3,0/3', T + 'una bozza registrata non ricompare');
  await q.context().close();
  /* memoria piena */
  await p.sess(1); await p.evaluate(() => { let s = 'x'.repeat(1 << 20); for (let i = 0; i < 40; i++) { try { localStorage.setItem('pieno' + i, s); } catch (e) { if (s.length < 40) break; s = s.slice(0, s.length >> 1); } } });
  await p.ex(0); await p.tick(0, 0); await p.locator('#tr [data-i="0"][data-f="note"]').fill('n'.repeat(3000)); await p.sync(); ok(S.live[key(72)] && S.live[key(72)].v.items[0].sets[0].done && S.live[key(72)].v.items[0].note.length === 3000, T + 'memoria del telefono piena: la serie arriva comunque sul server');
  await p.evaluate(() => Object.keys(localStorage).filter(k => /^pieno/.test(k)).forEach(k => localStorage.removeItem(k)));
  /* uscita dall'account */
  await p.evaluate(async () => { await SAVE.flush(); await PRIVACY.clearLocal(); }); ok(!S.live[key(72)].gone, T + 'uscire dall\'account non cancella la bozza dal server'); await p.sess(1); ok(String(await p.nums()) === '1/3,0/3', T + 'e al nuovo accesso si ritrova', await p.nums());
  /* nota al coach su un esercizio */
  await p.ex(0); await p.locator('#tr .tr-ex:not([hidden]) [data-th]').first().click(); await p.locator('#trTx').fill('Mi tira il gomito'); await p.kill(); await p.sess(1); await p.ex(0); await p.locator('#tr .tr-ex:not([hidden]) [data-th]').first().click(); await p.waitForTimeout(300);
  ok(await p.locator('#trTx').inputValue() === 'Mi tira il gomito', T + 'nota al coach a metà: si ritrova'); await p.locator('#trSe').click(); await p.waitForTimeout(500); ok(S.notes.length === 1 && await p.locator('#trTx').inputValue() === '', T + 'inviata: la casella resta vuota'); await p.locator('[data-back]').last().click();
  /* attività */
  await p.go('#attivita'); await p.locator('#atvBox [data-atv-new="corsa"]').click(); await p.locator('.atvF [name=mm]').fill('45'); await p.locator('.atvF [name=dist]').fill('8.2'); await p.locator('.atvF [name=note]').fill('lungo fiume'); await p.kill(); await p.go('#oggi'); await wipe(p);
  await p.go('#attivita'); await p.waitForSelector('#atvBox .atvDr'); await p.waitForTimeout(1500); ok(!await p.locator('.ptLine .atvDr').count(), T + 'attività a metà: riquadro intero, fuori dalla riga compatta'); ok(/Corsa[\s\S]*45 min/.test(await p.locator('#atvBox .atvDr').first().innerText()), T + 'attività a metà: si vede e si riprende'); await p.screenshot({ path: `${OUT}/st-attivita-${w}.png` });
  await p.locator('#atvBox .atvDr button').first().click(); ok(await p.locator('.atvF [name=dist]').inputValue() === '8.2' && await p.locator('.atvF [name=note]').inputValue() === 'lungo fiume', T + 'con distanza e nota'); await p.screenshot({ path: `${OUT}/st-attivita-form-${w}.png` });
  await p.locator('.atvF [data-atv-x]').click(); ok(await p.locator('.atvF').count() === 0 && await p.locator('#atvBox .atvDr').count() === 1, T + 'Annulla chiude e la conserva'); await p.locator('#atvBox .atvDr button').first().click(); await p.locator('.atvF [type=submit]').click(); await p.waitForFunction(() => !document.querySelector('.atvF')); ok(S.acts.length === 1 && S.acts[0].km === 8.2 && await p.locator('#atvBox .atvDr').count() === 0, T + 'salvata una volta, la bozza sparisce');
  /* questionario: rete assente e uscita immediata */
  await p.evaluate(() => XFORMS.open(77)); await p.waitForSelector('#xFF input,#xFF textarea'); p.net = false; await p.locator('#xFF input,#xFF textarea').first().fill('Bene, un po\' stanco'); await p.waitForTimeout(1300); ok(/conservata/.test(await p.locator('#xAuto').innerText()), T + 'questionario senza rete: lo dice', await p.locator('#xAuto').innerText());
  p.net = true; await p.go('#oggi'); await p.evaluate(() => XFORMS.open(77)); await p.waitForSelector('#xFF input,#xFF textarea'); ok(await p.locator('#xFF input,#xFF textarea').first().inputValue() === 'Bene, un po\' stanco', T + 'questionario: la risposta c\'è ancora');
  /* progressi */
  await p.go('#progressi'); await p.waitForTimeout(500); await p.evaluate(() => PROGRESSI.openNew()); await p.waitForTimeout(500); await p.locator('[data-pg="weight"]').fill('71,4'); await p.kill(); await p.go('#progressi'); await p.evaluate(() => PROGRESSI.openNew()); await p.waitForTimeout(700);
  ok(await p.locator('[data-pg="weight"]').inputValue() === '71,4' && await p.locator('#pgForm .svN').count() === 1, T + 'misura scritta e non salvata: si ritrova'); await p.screenshot({ path: `${OUT}/st-progressi-${w}.png` });
  await p.locator('#pgSave').click(); await p.waitForFunction(() => document.querySelector('#pgMsg .pgOk')); await p.go('#progressi'); await p.evaluate(() => PROGRESSI.openNew()); await p.waitForTimeout(500); ok(S.prog.length >= 1 && await p.locator('[data-pg="weight"]').inputValue() === '', T + 'salvata: il modulo riparte vuoto');
  /* integratori, scelte del pasto, acqua, messaggio */
  await p.evaluate(u => { localStorage.setItem('suppTk:' + u, JSON.stringify({ d: new Date().toISOString().slice(0, 10), L: [0, 1] })); localStorage.setItem('plSel:' + u, JSON.stringify({ 'o0:1': 1 })); }, CL0); await p.sync(); await wipe(p); await p.go('#oggi'); await p.waitForTimeout(400);
  ok(await p.evaluate(u => JSON.parse(localStorage.getItem('suppTk:' + u) || '{}').L + '|' + JSON.parse(localStorage.getItem('plSel:' + u) || '{}')['o0:1'], CL0) === '0,1|1', T + 'integratori presi e scelte dei pasti tornano dal server');
  p.net = false; await p.evaluate(() => document.querySelector('[data-rmw="250"],[data-rmw]').click()); await p.waitForTimeout(500); p.net = true; const n0 = S.water.length; await p.go('#oggi'); await p.waitForTimeout(900); ok(n0 === 0 && S.water.length === 1, T + 'acqua segnata senza rete: arriva dopo', [n0, S.water.length]);
  await p.go('#messaggi'); await p.evaluate(x => chatOpen(x), PRO); await p.waitForSelector('#chT'); await p.locator('#chT').fill('Ciao coach, volevo dirti'); await p.kill(); await p.go('#messaggi'); await p.evaluate(x => chatOpen(x), PRO); await p.waitForSelector('#chT'); await p.waitForTimeout(300); ok(await p.locator('#chT').inputValue() === 'Ciao coach, volevo dirti', T + 'messaggio scritto a metà: è ancora nella casella');
  /* pasto dal Piano senza rete */
  await p.evaluate(() => { DIARY.put({ day: DIARY.day(), meal: 'Pranzo', kind: 'food', name: 'prova', kcal: 0, p: 0, c: 0, f: 0, note: '', data: {} }); }); p.net = false; const r = await p.evaluate(() => DIARY.put({ day: DIARY.day(), meal: 'Cena', kind: 'food', name: 'pizza', kcal: 0, p: 0, c: 0, f: 0, note: '', data: {} })); p.net = true; await p.go('#oggi'); await p.waitForTimeout(1500); ok(r.local === 1 && S.diary.filter(x => x.name === 'pizza').length === 1, T + 'pasto segnato senza rete: arriva dopo, una volta sola', S.diary.map(x => x.name));
  ok(!p.errs.length, T + 'nessun errore in pagina', p.errs.slice(0, 3)); await p.context().close();
  /* il caso di Alessandro: bozza vecchia senza orario messa da parte, poi un esercizio segnato; e tabella non ancora creata */
  const mk = f => ({ items: [1, 2].map((ex, i) => ({ ex, swapped: false, note: '', sets: [0, 1, 2].map(j => ({ load: 10 + j, reps: '10', done: f(i, j) })) })), feeling: 0, feelings: [], note: '' });
  for (const table of [true, false]) { const S2 = server(), a = await dev(b, origin, S2, { w, table, seed: { [key(71)]: mk((i, j) => i === 0) } }); await a.sess(0); ok(/Le hai segnate oggi/.test(await a.locator('#tr [data-old]').innerText()), T + 'serie messe da parte: il riquadro spiega come riprenderle'); await a.screenshot({ path: `${OUT}/st-riprendi-${w}.png` });
    await a.ex(1); await a.tick(1, 0); await a.locator('#trAll').click(); await a.locator('#tr [data-oldres]').click(); await a.waitForTimeout(300); ok(String(await a.nums()) === '3/3,1/3' && await a.locator('#tr [data-old]').count() === 0, T + `«Riprendi da lì» unisce le vecchie alle nuove${table ? '' : ' (anche senza la tabella sul server)'}`, await a.nums());
    if (table) { await a.sync(); ok(S2.live[key(71)] && !S2.live[key(71)].gone, T + 'e la scheda unita è sul server'); } else { await a.sess(0); ok(String(await a.nums()) === '3/3,1/3', T + 'senza tabella resta tutto nel telefono come prima'); } ok(!a.errs.length, T + 'nessun errore', a.errs.slice(0, 3)); await a.context().close(); }
}
(async () => { fs.mkdirSync(OUT, { recursive: true }); const s = await serve(8993), origin = 'http://127.0.0.1:' + s.address().port, b = await chromium.launch(); try { await Promise.all((process.env.WS || '390,1280').split(',').map(w => run(b, origin, +w))); } catch (e) { console.log('ERR eccezione ' + (e.stack || e).slice(0, 900)); fail++; } await b.close(); s.close(); process.exit(fail ? 1 : 0); })();
