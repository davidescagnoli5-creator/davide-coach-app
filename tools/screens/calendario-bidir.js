// r241 calendario del cliente nei due sensi: node tools/screens/calendario-bidir.js
// Cliente: collega Google, permesso «il coach può aggiungere e spostare impegni», swipe settimana e «Scegli cosa mettere nel calendario» con spunte (r268, chiesto da Davide 21/12).
// Coach: Google Calendar del cliente modificabile nella scheda, «Organizza nel suo calendario» (con e senza Google), richiesta di permesso.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100', PRO = '00000000-0000-4000-8000-000000000001';
const day = new Date(); day.setHours(12, 0, 0, 0); const at = (h, m = 0, k = 0) => { const d = new Date(day); d.setDate(d.getDate() + k); d.setHours(h, m, 0, 0); return d.toISOString(); };
const EVS = []; for (let k = -1; k < 8; k++) EVS.push({ s: at(9, 0, k), e: at(12, 45, k), t: 'Ufficio' }, { s: at(12, 45, k), e: at(14, 0, k), t: 'Riunione progetto' }, { s: at(17, 0, k), e: at(17, 45, k), t: 'Ritiro figli' });
const meal = { meals: [{ n: 'Colazione', t: '07:30' }, { n: 'Pranzo', t: '13:00' }, { n: 'Cena', t: '20:30' }] };
const extra = ce => () => ({ client_cal: [{ client_id: CL0, level: 'full', ai: true, coach_edit: ce, events: EVS, synced_at: new Date().toISOString(), src: '' }],
  cal_feeds: [{ user_id: CL0, token: 'abababababababababababab', import_url: 'https://calendar.example/x.ics', opts: {} }],
  meal_plans: [{ client_id: CL0, pro_id: PRO, plan: meal }], supp_plans: [{ client_id: CL0, pro_id: PRO, plan: { items: [{ name: 'Creatina', timing: 'post allenamento' }] } }],
  circ_profiles: [{ client_id: CL0, pro_id: PRO, cfg: { train: { from: '18:00', to: '20:00' } } }], client_cal_adds: [] });
const tap = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); if (e) { e.click(); return true; } return false; }, sel);
async function wire(p, W, g) {
  await p.route(/\/api\/ical/, r => r.fulfill({ json: { events: EVS, linked: true, name: 'Calendario di prova' } }));
  await p.route(/functions\/v1\/gcal/, async r => { const b = r.request().postDataJSON() || {}; W.push({ fn: 'gcal', b }); return r.fulfill({ json: g(b) }); });
  await p.route(/rest\/v1\/(client_cal|client_cal_adds|messages)\b/, async r => { const rq = r.request(); if (rq.method() === 'GET') return r.fallback(); W.push({ tb: new URL(rq.url()).pathname.split('/')[3], m: rq.method(), b: rq.postDataJSON() }); return r.fulfill({ status: 201, json: [] }); });
}
(async () => { const srv = await serve(8800 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // ---------- CLIENTE (telefono) ----------
  { const W = []; const c = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: extra(false) });
    await wire(c, W, x => x.action === 'status' ? { configured: true, connected: false } : x.action === 'auth_url' ? { url: origin + '/#agenda' } : {});
    await c.goto(origin + '/#agenda'); await c.waitForSelector('#ccShare h3', { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(800);
    const txt = await c.$eval('#ccShare', e => e.innerText).catch(() => '');
    ok(/Collega Google Calendar/.test(txt) && !!(await c.$('[data-ccb="gconn"]')), 'cliente: tasto Collega Google Calendar (un tocco, due sensi)', txt.slice(0, 300));
    ok(/Il coach può aggiungere e spostare impegni/.test(txt) && await c.$eval('[data-cc="edit"]', e => !e.disabled && !e.checked).catch(() => false), 'cliente: permesso al coach presente, spento, attivabile con "Orari e titoli"', txt.slice(0, 600));
    await c.screenshot({ path: __dirname + '/out/calbidir-cliente-agenda.png', fullPage: true });
    await tap(c, '[data-cc="edit"]'); await c.waitForTimeout(1500);
    ok(W.some(w => w.tb === 'client_cal' && w.b && (Array.isArray(w.b) ? w.b[0] : w.b).coach_edit === true), 'cliente: permesso salvato (coach_edit)', W.filter(w => w.tb).slice(-2));
    await c.evaluate(() => { location.hash = '#oggi'; }); await c.waitForSelector('[data-ccb^="put:"]', { timeout: 12000 }).catch(() => {});
    const put = await c.$('[data-ccb^="put:"]'); const putTxt = put ? await put.evaluate(e => e.innerText) : '';
    ok(!!put && /Scegli cosa mettere nel calendario/.test(putTxt), 'cliente Oggi: «Scegli cosa mettere nel calendario» per giorno (swipe settimana)', putTxt || await c.$eval('#ccOggi', e => e.innerText).catch(() => 'nessun #ccOggi'));
    ok((await c.$$('#ccOggi .ccSlide')).length >= 7 && !!(await c.$('[data-ccb="ccrefresh"]')), 'cliente Oggi: slide Oggi/Domani/settimana e tasto Aggiorna ora (refresh)');
    if (put) { await tap(c, '[data-ccb^="put:"]'); await c.waitForSelector('.ccPO [data-pok]', { timeout: 6000 }).catch(() => {});
      const dl = await c.$eval('.ccPO', e => e.innerText).catch(() => ''); ok(/Organizza/.test(dl) && /Allenamento/.test(dl) && /Pasti/.test(dl) && /Pranzo \(spostato dalle 13:00\)/.test(dl), 'cliente: scelta impegni con orari liberi (allenamento, pranzo spostato)', dl.slice(0, 500));
      const boxes = await c.$$('.ccPO [data-pi]'); ok(boxes.length >= 2 && /Seleziona tutto/.test(dl) && /selezionati/.test(dl) && await c.$eval('.ccPO', e => [...e.querySelectorAll('[data-pi]')].every(x => x.checked)), 'cliente: spunte per categoria (allenamento/pasti/integrazione/spesa/altro), conteggio, seleziona tutto/nessuno', boxes.length);
      const wide = await c.evaluate(() => [...document.querySelectorAll('.ccPO *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2).length); ok(!wide, 'cliente: finestra dentro lo schermo', wide);
      await c.screenshot({ path: __dirname + '/out/calbidir-cliente-organizza.png' });
      await tap(c, '.ccPO [data-pok]'); await c.waitForTimeout(1500);
      const ins = W.find(w => w.tb === 'client_cal_adds' && w.m === 'POST'); const rows = ins ? [].concat(ins.b) : [];
      ok(rows.length >= 2 && rows.every(r => r.made_by === 'client' && r.client_id === CL0 && r.starts_at < r.ends_at), 'cliente senza Google: impegni salvati in Meridian (telefono, link iCal)', rows.slice(0, 2));
      ok(!(await c.$('.ccPO')), 'cliente: finestra chiusa dopo l\'inserimento'); }
    const errs = (c._errs || []).filter(e => !/postgres_changes|applyLive|Maximum call stack|reading 'length'/.test(e)); ok(!errs.length, 'cliente: nessun errore JS', errs.slice(0, 3)); }

  // ---------- CLIENTE che collega il calendario e non ha ancora scelto (caso di Davide 20/12) ----------
  { const W = []; const c = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: () => Object.assign(extra(false)(), { client_cal: [] }) });
    await wire(c, W, x => x.action === 'status' ? { configured: true, connected: false } : {});
    await c.goto(origin + '/#agenda'); await c.waitForSelector('#ccAsk [data-ask]', { timeout: 15000 }).catch(() => {});
    const tx = await c.$eval('#ccAsk', e => e.innerText).catch(() => '');
    ok(/Calendario collegato/.test(tx) && /Lo condividi con il tuo coach/.test(tx), 'cliente appena collegato: domanda subito se condividere col coach', tx || 'nessuna domanda');
    await c.screenshot({ path: __dirname + '/out/calbidir-cliente-domanda.png' });
    await tap(c, '#ccAsk [data-ask="full"]'); await c.waitForTimeout(1500);
    ok(W.some(w => w.tb === 'client_cal' && (Array.isArray(w.b) ? w.b[0] : w.b || {}).level === 'full'), 'cliente: un tocco e il calendario è condiviso (Orari e titoli)', W.filter(w => w.tb).slice(-2));
    ok(!(await c.$('#ccAsk')), 'cliente: domanda chiusa'); }
  // ---------- CLIENTE nell'app Android con il calendario del telefono (segnalazione Davide 20/12 18:10) ----------
  { const W = []; const c = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: () => Object.assign(extra(false)(), { client_cal: [], cal_feeds: [{ user_id: CL0, token: 'abababababababababababab', import_url: '', opts: {} }] }) });
    await c.addInitScript(id => { window.__NATIVE_APP = { os: 'android', build: 19, share: 1, cal: 1, calEdit: 1 }; localStorage.setItem('csNat:' + id, '1'); localStorage.setItem('ccAsk:' + id, '1');
      window.ReactNativeWebView = { postMessage: m => { const q = JSON.parse(m); setTimeout(() => window.__nativeReply && window.__nativeReply({ id: q.id, ok: true, events: [], calendars: [] }), 30); } }; }, CL0);
    await wire(c, W, x => x.action === 'status' ? { configured: true, connected: false } : {});
    await c.goto(origin + '/#agenda'); await c.waitForSelector('#ccShare h3', { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(800);
    const st = await c.evaluate(() => { const e = document.getElementById('ccShare'); if (!e) return { none: true }; const d = e.closest('details'); const r = e.getBoundingClientRect(); return { inDet: !!(d && !d.open), h: r.height, nat: !!document.querySelector('#csBox [data-cs="noff"]'), txt: e.innerText.slice(0, 200) }; });
    ok(st.nat && !st.none && !st.inDet && st.h > 50, 'cliente app Android: scelta «Condividi il calendario con il coach» visibile, non chiusa in «Altri modi»', st);
    ok(await c.$eval('[data-cc="lv:full"]', e => !e.disabled).catch(() => false), 'cliente app Android: «Orari e titoli» selezionabile col calendario del telefono');
    ok(await c.$eval('[data-cc="edit"]', e => e.disabled && !e.checked).catch(() => false), 'cliente app Android: permesso al coach visibile anche prima della scelta (spento finché non sceglie «Orari e titoli»)');
    await c.evaluate(() => document.querySelectorAll('.pmC,.planmsgO,[class*="pmO"]').forEach(e => e.remove())); await c.locator('#csBox').screenshot({ path: __dirname + '/out/calbidir-cliente-android.png' }).catch(() => {}); }
  // ---------- COACH con Google del cliente ----------
  for (const [w, nm] of [[1440, 'computer'], [390, 'telefono']]) {
    const W = []; const p = await page(b, { role: 'pro', w, h: w < 600 ? 844 : 900, mobile: w < 600, extra: extra(true) });
    const gev = EVS.filter(e => e.s.slice(0, 10) >= at(0, 0, -1).slice(0, 10)).map((e, i) => ({ id: 'g' + i, calendarId: 'mario@gmail.com', summary: e.t, start: e.s, end: e.e, allDay: false }));
    await wire(p, W, x => !x.client_id ? { configured: true, connected: false } : x.action === 'status' ? { configured: true, connected: true, allowed: true, email: 'mario@gmail.com', level: 'full' }
      : x.action === 'calendars' ? { ok: true, primaryId: 'mario@gmail.com', calendars: [{ id: 'mario@gmail.com', summary: 'Alessandra', primary: true, accessRole: 'owner', writable: true, selected: true, backgroundColor: '#039be5' }], colors: { event: {}, calendar: {} } }
      : x.action === 'events' ? { ok: true, events: gev, calendars: [{ id: 'mario@gmail.com', summary: 'Alessandra', primary: true, accessRole: 'owner', writable: true, selected: true, backgroundColor: '#039be5' }] }
      : x.action === 'event_create' ? { ok: true, event: { id: 'new', calendarId: x.calendarId, summary: x.event.summary, start: x.event.start, end: x.event.end } } : { ok: true });
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000);
    await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0); await p.waitForSelector('[data-t="ccal"]', { timeout: 8000 }).catch(() => {});
    await p.evaluate(() => { const x = document.querySelector('[data-t="ccal"]'); if (x) x.click(); });
    await p.waitForSelector('#ccGv .cvW', { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(1500);
    const t = await p.evaluate(() => (document.querySelector('[data-cc-cid]') || document.body).innerText);
    ok(/Modifiche: permesse/.test(t) && /Il suo Google Calendar/.test(t) && /Google Calendar di/.test(t), nm + ' coach: Google Calendar del cliente dentro la scheda, modificabile', t.slice(0, 700));
    ok(await p.evaluate(() => !!document.querySelector('#ccGv [data-new]') && document.querySelectorAll('#ccGv [data-ev]').length > 3), nm + ' coach: eventi del cliente e tasto + Evento', await p.evaluate(() => document.querySelectorAll('#ccGv [data-ev]').length));
    if (w < 600) { const wide = await p.evaluate(() => [...document.querySelectorAll('[data-cc-cid] .ccx *')].filter(e => !e.closest('.cvS,.cvG,.cvT') && e.getBoundingClientRect().right > innerWidth + 2).map(e => e.tagName + '.' + e.className).slice(0, 4)); ok(!wide.length, 'telefono coach: niente fuori schermo', wide); }
    await p.screenshot({ path: __dirname + `/out/calbidir-coach-${nm}.png`, fullPage: true });
    const org = await p.$('[data-ccb^="org:"]'); ok(!!org, nm + ' coach: «Organizza nel suo calendario» sui giorni');
    if (org) { await tap(p, '[data-ccb^="org:"]'); await p.waitForSelector('.ccPO [data-pok]', { timeout: 8000 }).catch(() => {});
      const dl = await p.$eval('.ccPO', e => e.innerText).catch(() => ''); ok(/calendario di Alessandra/.test(dl) && /Allenamento/.test(dl), nm + ' coach: proposte dell\'AI per la giornata del cliente', dl.slice(0, 400));
      if (w > 600) await p.screenshot({ path: __dirname + '/out/calbidir-coach-organizza.png' });
      await tap(p, '.ccPO [data-pok]'); await p.waitForTimeout(2000);
      const cr = W.filter(x => x.fn && x.b.action === 'event_create');
      ok(cr.length >= 2 && cr.every(x => x.b.client_id === CL0 && x.b.by === 'ai' && x.b.calendarId === 'mario@gmail.com' && x.b.event.start < x.b.event.end), nm + ' coach: impegni scritti sul Google del cliente (marcati AI)', cr.map(x => x.b).slice(0, 2)); }
    const errs = (p._errs || []).filter(e => !/postgres_changes|applyLive|Maximum call stack|reading 'length'/.test(e)); ok(!errs.length, nm + ' coach: nessun errore JS', errs.slice(0, 3));
    // il calendario del coach in Agenda torna il suo (niente dati del cliente)
    if (w > 600) { await p.evaluate(() => { location.hash = '#agenda'; }); await p.waitForTimeout(2500);
      ok(await p.evaluate(() => !(window.CALVIEW && CALVIEW.target && CALVIEW.target())), 'coach: tornando in Agenda il calendario è di nuovo il suo'); }
  }
  // ---------- COACH: cliente senza Google ----------
  { const W = []; const p = await page(b, { role: 'pro', w: 1280, h: 900, extra: extra(true) });
    await wire(p, W, x => x.client_id && x.action === 'status' ? { configured: true, connected: false, allowed: true } : { configured: true, connected: false });
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000); await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0);
    await p.waitForSelector('[data-t="ccal"]', { timeout: 8000 }).catch(() => {}); await p.evaluate(() => { const x = document.querySelector('[data-t="ccal"]'); if (x) x.click(); });
    await p.waitForSelector('.ccMine', { timeout: 10000 }).catch(() => {});
    ok(/Impegni messi da te nella sua giornata/.test(await p.evaluate(() => document.body.innerText)), 'senza Google: elenco impegni messi dal coach (Meridian)');
    const org = await p.$('[data-ccb^="org:"]'); if (org) { await tap(p, '[data-ccb^="org:"]'); await p.waitForSelector('.ccPO [data-pok]', { timeout: 8000 }).catch(() => {}); await tap(p, '.ccPO [data-pok]'); await p.waitForTimeout(1500); }
    const ins = W.find(w => w.tb === 'client_cal_adds' && w.m === 'POST'); const rows = ins ? [].concat(ins.b) : [];
    ok(rows.length >= 1 && rows.every(r => r.made_by === 'ai' && r.pro_id === PRO && r.client_id === CL0), 'senza Google: impegni salvati per il cliente (arrivano su telefono e link iCal)', rows.slice(0, 2)); }
  // ---------- COACH: cliente che non ha condiviso ----------
  { const W = []; const p = await page(b, { role: 'pro', w: 1280, h: 900, extra: () => Object.assign(extra(false)(), { client_cal: [] }) });
    await wire(p, W, () => ({ configured: true, connected: false }));
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000); await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0);
    await p.waitForSelector('[data-t="ccal"]', { timeout: 8000 }).catch(() => {}); await p.evaluate(() => { const x = document.querySelector('[data-t="ccal"]'); if (x) x.click(); });
    await p.waitForSelector('[data-ccb="askshare"]', { timeout: 8000 }).catch(() => {});
    const tx = await p.evaluate(() => document.body.innerText); ok(/collegare e condividere sono due scelte separate/.test(tx), 'coach: spiega che collegato ≠ condiviso');
    await tap(p, '[data-ccb="askshare"]'); await p.waitForTimeout(1000);
    ok(W.some(w => w.tb === 'messages' && /Orari e titoli/.test(JSON.stringify(w.b))), 'coach: richiesta di condivisione inviata in chat', W.slice(-1)); }
  // ---------- COACH: cliente che non ha dato il permesso ----------
  { const W = []; const p = await page(b, { role: 'pro', w: 1280, h: 900, extra: extra(false) });
    await wire(p, W, () => ({ configured: true, connected: false }));
    await p.goto(origin + '/#clienti'); await p.waitForTimeout(3000); await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0);
    await p.waitForSelector('[data-t="ccal"]', { timeout: 8000 }).catch(() => {}); await p.evaluate(() => { const x = document.querySelector('[data-t="ccal"]'); if (x) x.click(); });
    await p.waitForSelector('[data-ccb="askedit"]', { timeout: 8000 }).catch(() => {});
    ok(!(await p.$('[data-ccb^="org:"]')) && !!(await p.$('[data-ccb="askedit"]')), 'senza permesso: niente modifiche, tasto per chiederlo in chat');
    const ask = await p.$('[data-ccb="askedit"]'); if (ask) { await tap(p, '[data-ccb="askedit"]'); await p.waitForTimeout(1000); }
    ok(W.some(w => w.tb === 'messages' && /Il coach può aggiungere e spostare impegni/.test(JSON.stringify(w.b))), 'richiesta di permesso inviata in chat al cliente', W.slice(-1)); }
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTutto ok'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e); process.exit(1); });
