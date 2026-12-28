// Inizia e Termina un'attività (Tiziano Belli, 28/12): un tocco, cronometro che sopravvive alla chiusura, pausa, rete assente,
// niente doppioni con Garmin e telefono, orari visti dal coach, «Termina» nella scheda. node tools/screens/cronometro.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); if (!c) bad++; };
const db = [], live = {}; let nid = 100, down = false, lose = false;
const wire = async p => {
  await p.route(/rest\/v1\/client_live/, async r => { const q = r.request(); if (down) return r.abort(); if (q.method() === 'GET') return r.fulfill({ json: Object.values(live) });
    const B = [].concat(q.postDataJSON()).map(x => Object.assign({ updated_at: new Date().toISOString() }, x)); B.forEach(x => { live[x.k] = x; }); return r.fulfill({ status: 201, json: B }); });
  await p.route(/rest\/v1\/activities/, async r => { const q = r.request(), m = q.method(), u = new URL(q.url()); if (down) return r.abort(); const eq = k => { const v = u.searchParams.get(k); return v && v.startsWith('eq.') ? v.slice(3) : null; };
    const hit = db.filter(x => ['id', 'client_id', 'ext_id', 'source'].every(k => eq(k) == null || String(x[k]) === eq(k))), one = /pgrst\.object/.test(q.headers().accept || '');
    if (m === 'GET') return r.fulfill({ json: one ? hit[0] : hit });
    if (m === 'PATCH') { hit.forEach(x => Object.assign(x, q.postDataJSON())); return r.fulfill({ json: one ? hit[0] : hit }); }
    if (m === 'DELETE') { hit.forEach(x => db.splice(db.indexOf(x), 1)); return r.fulfill({ status: 204, body: '' }); }
    const N = [].concat(q.postDataJSON()).filter(x => !x.ext_id || !db.some(y => y.source === x.source && y.ext_id === x.ext_id)).map(x => Object.assign({ id: ++nid, hidden: false, note: '', extra: {}, created_at: new Date().toISOString() }, x)); db.push(...N);
    if (lose) { lose = false; return r.abort(); } // salvata, ma la risposta si perde
    return r.fulfill({ status: 201, json: one ? N[0] : N }); });
};
const ONE = process.argv[3];
if (!ONE) { const cp = require('child_process'); Promise.all(['tel', 'pc'].map(t => new Promise(r => cp.spawn(process.execPath, [__filename, OUT, t], { stdio: 'inherit' }).on('close', r)))).then(c => process.exit(c.some(Boolean) ? 1 : 0)); } else
(async () => { const srv = await serve((ONE === 'pc' ? 9500 : 9300) + Math.floor(Math.random() * 200)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const [w, h, mob, tag] of [[390, 844, true, 'tel'], [1440, 900, false, 'pc']].filter(x => x[3] === ONE)) {
    db.length = 0; Object.keys(live).forEach(k => delete live[k]);
    const extra = () => ({ exercises: [{ id: 1, name: 'Squat', cat: 'Gambe' }], workout_logs: [], messages: [], workouts: [{ id: 50, client_id: CL0, pro_id: PRO, name: 'A · Gambe', note: '', pos: 0, weeks: 1, start_date: null, archived: false, created_at: new Date().toISOString(), cycle: null, items: [{ ex: 1, sets: 2, reps: '8-10', rest: 30, load: '', step: 0, note: '' }] }] });
    const p = await page(b, { role: 'client', w, h, mobile: mob, extra }); await wire(p); let say = 'accept'; p.on('dialog', d => d[say]());
    const go = async (x, s) => { await p.goto(O + '/#' + x); await p.waitForSelector(s, { timeout: 15000 }).catch(() => {}); await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(700); };
    const back = min => p.evaluate(m => { const u = DC.me.id, k = 'live:' + u + ':act:run', v = JSON.parse(localStorage.getItem(k)); v.t0 -= m * 6e4; if (v.on) v.on -= m * 6e4; localStorage.setItem(k, JSON.stringify(v)); ACTTIMER.draw(); }, min);
    const bar = () => p.evaluate(() => (document.querySelector('#atGoA') || {}).innerText || ''), items = () => p.evaluate(() => [...document.querySelectorAll('#atvBox .atvI')].map(x => x.innerText.replace(/\s+/g, ' ')));
    const rel = async () => { await p.evaluate(() => DC.sb.from('activities').update({ note: '' }).eq('id', -1)); for (let i = 0; i < 2; i++) { await p.evaluate(() => ATTIVITA.reload()); await p.waitForTimeout(700); } }; // una scrittura svuota la copia in memoria di perf.js
    p.setDefaultTimeout(8000);
    await go('attivita', '#atGoA [data-at-go]');
    chk(tag + ': camminata e palestra a un tocco', /Camminata/.test(await bar()) && /Palestra/.test(await bar()), await bar());
    chk(tag + ': «Registra attività» e «Carica da Strava» ci sono ancora', await p.locator('.atvTop [data-atv-new]').isVisible() && await p.locator('.atvTop [data-atv-file]').isVisible());
    await p.screenshot({ path: `${OUT}/cronometro-inizia-${tag}.png` });
    await p.click('#atGoA [data-at-go="camminata"]'); await p.waitForTimeout(1600);
    chk(tag + ': cronometro che avanza', /Camminata in corso/.test(await bar()) && /0:0[1-3]/.test(await bar()), await bar());
    chk(tag + ': in corso sul server entro un secondo', !!live[`live:${CL0}:act:run`]);
    chk(tag + ': mentre corre non c\'è ancora una riga', !db.length);
    await back(32); await go('oggi', '#atGoO'); chk(tag + ': visibile in Dashboard', /32:/.test(await p.evaluate(() => (document.querySelector('#atGoO') || {}).innerText || '')));
    await p.reload(); await go('allenamento', '#atGoT'); chk(tag + ': dopo la chiusura riprende dal tempo giusto', /32:/.test(await p.evaluate(() => (document.querySelector('#atGoT') || {}).innerText || '')));
    await go('attivita', '#atGoA .on'); await p.screenshot({ path: `${OUT}/cronometro-corso-${tag}.png` });
    await p.click('[data-at="pause"] >> visible=true'); await p.waitForTimeout(1300); const c1 = await p.locator('#atGoA [data-at-ck]').innerText(); await p.waitForTimeout(1300);
    chk(tag + ': in pausa il tempo è fermo', /in pausa/.test(await bar()) && c1 === await p.locator('#atGoA [data-at-ck]').innerText()); await p.click('#atGoA [data-at="pause"]');
    await p.click('#atGoA [data-at="stop"]'); await p.waitForTimeout(900);
    const r = db[0] || {}; chk(tag + ': salvata con durata e orari', db.length === 1 && r.type === 'camminata' && r.min === 32 && r.source === 'manual' && Math.abs(Date.parse(r.extra.run.end) - Date.parse(r.start_at) - 32 * 6e4) < 3e4, r);
    chk(tag + ': in elenco con gli orari', (await items()).some(x => /Camminata.*32 min.*dalle \d\d:\d\d alle \d\d:\d\d/.test(x)), await items());
    chk(tag + ': cronometro chiuso anche sul server', (await p.waitForTimeout(900), (live[`live:${CL0}:act:run`] || {}).gone === true));
    await p.evaluate(() => { const o = document.getElementById('sgOk'); if (o) o.hidden = true; }); await p.screenshot({ path: `${OUT}/cronometro-salvata-${tag}.png` });
    // dettagli dopo: la correzione della sola nota non tocca gli orari
    await p.click('#atGoA [data-at="more"]'); await p.fill('.atvF [name=note]', 'Con un amico'); await p.click('.atvF [type=submit]'); await p.waitForTimeout(600);
    chk(tag + ': nota aggiunta, orari intatti', r.note === 'Con un amico' && !r.extra.run.ed && Math.abs(Date.parse(r.extra.run.end) - Date.parse(r.start_at) - 32 * 6e4) < 3e4, r);
    // la stessa camminata arriva da Garmin, più un respiro e una bici di un'altra ora che non c'entrano
    const s0 = Date.parse(r.start_at), iso = x => new Date(x).toISOString(), day = r.day;
    db.push({ id: 1, client_id: CL0, day, start_at: iso(s0 + 12e4), type: 'camminata', name: 'WALKING', min: 28, km: 2.4, kcal: 130, avg_hr: 98, source: 'garmin', ext_id: 'g1', extra: {}, hidden: false, note: '' },
      { id: 2, client_id: CL0, day, start_at: iso(s0 + 6e4), type: 'respirazione', name: 'BREATHWORK', min: 5, source: 'garmin', ext_id: 'g2', extra: {}, hidden: false, note: '' });
    await rel(); let L = await items();
    chk(tag + ': con Garmin una sola camminata, con nota e orari', L.filter(x => /Camminata/.test(x)).length === 1 && L.some(x => /Camminata.*Garmin.*dalle.*2,4 km.*Con un amico/.test(x)) && L.some(x => /Respirazione/.test(x)), L);
    chk(tag + ': nessuna riga cancellata', db.length === 3 && db.every(x => !x.hidden));
    db.splice(1); db.push({ id: 3, client_id: CL0, day, type: 'camminata', name: 'Camminata', min: 31, source: 'phone', ext_id: 'p1', extra: {}, hidden: false, note: '' });
    await rel(); L = await items(); chk(tag + ': con il telefono una sola camminata', L.length === 1 && /dalle/.test(L[0]), L);
    // senza rete: resta nel telefono, parte dopo; risposta persa: nessun doppione
    await p.click('#atGoA [data-at-go="forza"]').catch(() => {}); await p.waitForTimeout(300); await back(50); down = true; await p.click('#atGoA [data-at="stop"]'); await p.waitForTimeout(1500);
    chk(tag + ': senza rete lo dice e conserva', /si salva da sola|Resta qui/.test(await bar()) && !db.some(x => x.type === 'forza'), await bar());
    await p.reload(); await p.waitForTimeout(1500); down = false; lose = true; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(1500); await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(1500);
    chk(tag + ': tornata la rete parte una volta sola', db.filter(x => x.type === 'forza').length === 1 && db.find(x => x.type === 'forza').min === 50 && !/si salva da sola/.test(await bar()), db.map(x => x.type));
    chk(tag + ': riaperta l\'app in Attività i tasti sono veri', await p.locator('#atGoA [data-at="pick"]').isVisible() && !await p.locator('#v-attivita .dcSnap').count());
    // tipo scritto a mano, sotto il minuto, scarta
    await p.click('#atGoA [data-at="pick"]'); await p.fill('[data-at-q]', 'spesa a piedi'); await p.screenshot({ path: `${OUT}/cronometro-elenco-${tag}.png` }); await p.click('.atvO [data-at-go="altro"]'); await p.waitForTimeout(300);
    chk(tag + ': attività con nome libero', /Spesa a piedi in corso/.test(await bar()), await bar());
    say = 'dismiss'; const n0 = db.length; await p.click('#atGoA [data-at="stop"]'); await p.waitForTimeout(400); chk(tag + ': sotto il minuto chiede prima', db.length === n0 && /in corso/.test(await bar()));
    say = 'accept'; await p.click('#atGoA [data-at="drop"]'); await p.waitForTimeout(400); chk(tag + ': Scarta non salva', db.length === n0 && !/in corso/.test(await bar()));
    // «Termina» dimenticato: si scrive la durata vera
    await p.click('#atGoA [data-at-go="bici"]').catch(() => {}); await p.waitForTimeout(300); if (!/in corso/.test(await bar())) { await p.evaluate(() => ACTTIMER.start('bici')); } await back(9 * 60); await p.click('#atGoA [data-at="stop"]'); await p.waitForSelector('.atvF [name=mm]');
    chk(tag + ': dopo 9 ore non salva da sola', db.length === n0); await p.fill('.atvF [name=h]', '1'); await p.fill('.atvF [name=mm]', '15'); await p.click('.atvF [type=submit]'); await p.waitForTimeout(700);
    const bi = db.find(x => x.type === 'bici') || {}; chk(tag + ': salvata con la durata scritta e cronometro chiuso', bi.min === 75 && /^run:/.test(bi.ext_id) && !/in corso/.test(await bar()), bi);
    // scheda del programma: Termina accanto a Pausa porta al report
    await go('allenamento', '[data-w="50"],[data-ow="50"]'); await p.locator('[data-w="50"],[data-ow="50"]').first().click(); await p.click('[data-sess-start]'); await p.waitForTimeout(1200);
    await p.screenshot({ path: `${OUT}/cronometro-scheda-${tag}.png` }); await p.click('[data-sess-end]'); await p.waitForTimeout(1200); const rb = await p.locator('#trEnd').boundingBox();
    chk(tag + ': Termina nella scheda porta a «Invia report e termina»', rb && rb.y > 0 && rb.y < h, rb);
    await go('attivita', '[data-at-ses]'); chk(tag + ': Attività ricorda la scheda in corso', await p.locator('[data-at-ses="50"]').isVisible());
    const wd = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); chk(tag + ': niente fuori schermo', wd <= 1, wd);
    const E = (p._errs || []).filter(m => !/realtime:|postgres_changes/.test(m)); chk(tag + ': nessun errore', !E.length, E); await p.close();
    // coach: stessi orari nella scheda del cliente
    const c = await page(b, { role: 'pro', w, h, mobile: mob }); await wire(c); await c.goto(O + '/#clienti'); await c.waitForFunction(() => window.COACHPRO && COACHPRO._atvHook && window.DC && DC.me, null, { timeout: 15000 });
    const t = await c.evaluate(async id => { const x = document.createElement('div'); document.body.appendChild(x); await COACHPRO.clientTab('atv', id, x); return x.innerText.replace(/\s+/g, ' '); }, CL0);
    chk(tag + ': il coach vede durata e orari', /Camminata.*32 min · dalle \d\d:\d\d alle \d\d:\d\d/.test(t) && /Meridian/.test(t), t.slice(0, 700)); await c.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' ERRORI' : 'tutto ok'); process.exit(bad ? 1 : 0); })().catch(e => { console.log('ERR ' + e.stack); process.exit(1); });
