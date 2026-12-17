// Richieste di Mirko 17/12 (r149): ✕ Togli sugli alimenti aggiunti, "Mangiato oggi" nel Piano, kcal reali nella spunta,
// extra di oggi sotto "Aggiungi un pasto", microfono della chat a mani libere + permesso nell'app Android.
// node tools/screens/mirko-1712.js  → stampa OK/KO per ogni controllo, screenshot in /tmp/mk-*.png
const R = __dirname + '/'; const { serve, page, CL, PRO } = require(R + 'mock'); const { chromium } = require('playwright');
const td = () => { const z = new Date(); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
let ko = 0; const ok = (c, t) => { console.log((c ? 'OK ' : 'KO ') + t); if (!c) ko++; };
const plan = cid => ({ id: 1, client_id: cid, pro_id: PRO, title: 'Piano', active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  plan: { name: 'Piano di prova', kcal: 1850, p: 130, c: 180, f: 60, meals: [
    { n: 'Colazione', t: '07:30', kcal: 450, p: 30, c: 50, f: 12, foods: [{ name: 'Yogurt greco 0%', g: 200, kcal: 57, p: 10, c: 4, f: 0.4 }, { name: 'Avena', g: 50, kcal: 370, p: 13, c: 60, f: 7 }] },
    { n: 'Pranzo', t: '13:00', kcal: 650, p: 45, c: 70, f: 18, foods: [{ name: 'Riso basmati', g: 80 }] }] } });
(async () => {
  const srv = await serve(9300 + Math.floor(Math.random() * 300)); const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const w of [393, 1440]) {
    const cid = '00000000-0000-4000-8000-000000000100';
    let DB = [
      { id: 501, client_id: cid, day: td(), meal: 'Pranzo', kind: 'food', name: 'Frutta Fresca · noi-voi', grams: 300, kcal: 2067, p: 45.6, c: 21, f: 195.6, note: '', data: {}, created_at: new Date().toISOString() },
      { id: 502, client_id: cid, day: td(), meal: 'Spuntino extra', kind: 'food', name: 'una mela', kcal: 0, p: 0, c: 0, f: 0, note: 'Fuori piano', data: { src: 'pv', off: 1, extra: 1 }, created_at: new Date().toISOString() },
      { id: 503, client_id: cid, day: td(), meal: 'Merenda', kind: 'food', name: 'Vegan protein', grams: 30, kcal: 108, p: 20, c: 3, f: 2, note: '', data: {}, created_at: new Date().toISOString() }];
    const p = await page(b, { role: 'client', w, h: 880, mobile: w < 700, extra: () => ({ meal_plans: [plan(cid)] }) });
    const reqs = [];
    await p.route(/rest\/v1\/food_diary/, async route => { const rq = route.request(), m = rq.method(), u = new URL(rq.url());
      if (m === 'GET') return route.fulfill({ json: DB.slice(), headers: { 'content-range': `0-${DB.length}/${DB.length}` } });
      if (m === 'DELETE') { const id = (u.searchParams.get('id') || '').replace(/^eq\./, ''); reqs.push(['DELETE', id, u.searchParams.get('kind')]); DB = DB.filter(x => String(x.id) !== id); return route.fulfill({ status: 204, body: '' }); }
      if (m === 'POST') { const body = JSON.parse(rq.postData()); const row = Object.assign({ id: 600 + reqs.length, created_at: new Date().toISOString() }, Array.isArray(body) ? body[0] : body); reqs.push(['POST', row]); DB.unshift(row);
        const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ status: 201, json: one ? row : [row] }); }
      if (m === 'PATCH') { reqs.push(['PATCH', rq.postData()]); return route.fulfill({ status: 200, json: [] }); }
      return route.fallback(); });
    await p.goto(`http://localhost:${port}/#nutrizione`); await p.waitForTimeout(5000); await p.addStyleTag({ content: '.upd,[class^=pm],.pmC{display:none!important}' });
    // il cliente del mock ha id CL(0): i dati sono filtrati per client_id solo lato server, qui li serviamo tutti
    const day0 = await p.evaluate(() => { const d = document.getElementById('mtkDay'); return d ? d.innerText.replace(/\s+/g, ' ') : null; });
    ok(day0 && /Mangiato oggi/.test(day0) && /2175/.test(day0) && /1850/.test(day0), w + ' "Mangiato oggi" con le aggiunte: ' + day0);
    ok(await p.evaluate(() => { const d = document.getElementById('mtkDay'), m = document.getElementById('meals'); return !!d && d.nextElementSibling === m; }), w + ' riquadro sopra i pasti');
    // pasto Pranzo: lista "Aggiunti da te oggi" con ✕
    if (await p.locator('[data-lko="meal:1"]').count()) await p.click('[data-lko="meal:1"]'); else await p.locator('#v-nutrizione').getByText('Pranzo', { exact: true }).first().click().catch(() => {}); await p.waitForTimeout(500);
    const x1 = p.locator('[data-mtkdel="501"]').first(); ok(await x1.count() > 0, w + ' ✕ Togli sulla frutta aggiunta');
    ok(await p.evaluate(() => /aggiunte 2067 kcal/.test((document.querySelector('.mtkT') || {}).textContent || '')), w + ' totale del pasto con le aggiunte');
    await x1.scrollIntoViewIfNeeded(); await p.screenshot({ path: `/tmp/mk-pasto-${w}.png` });
    await x1.click(); await p.waitForTimeout(250);
    ok(/Tocca ancora/.test(await p.locator('[data-mtkdel="501"]').first().textContent()), w + ' primo tocco chiede conferma');
    ok(!reqs.some(r => r[0] === 'DELETE'), w + ' nessuna cancellazione al primo tocco');
    await p.locator('[data-mtkdel="501"]').first().click(); await p.waitForTimeout(900);
    ok(reqs.some(r => r[0] === 'DELETE' && r[1] === '501' && r[2] === 'eq.food'), w + ' DELETE solo della riga 501 e solo kind food');
    ok(await p.locator('[data-mtkdel="501"]').count() === 0, w + ' riga tolta dalla lista');
    const day1 = await p.evaluate(() => (document.getElementById('mtkDay') || {}).innerText || ''); ok(/\b108\b/.test(day1) && !/2175/.test(day1), w + ' totale aggiornato dopo il ✕: ' + day1.replace(/\s+/g, ' '));
    // extra di oggi sotto "Aggiungi un pasto o uno spuntino"
    const ex = await p.evaluate(() => (document.querySelector('#amBox .amL') || {}).innerText || '');
    ok(/Spuntino extra/.test(ex) && /Merenda/.test(ex) && /senza valori/.test(ex), w + ' extra di oggi in lista: ' + ex.replace(/\s+/g, ' '));
    ok(await p.locator('#amBox [data-mtkdel="502"]').count() === 1, w + ' ✕ anche sugli extra');
    await p.locator('#amBox').scrollIntoViewIfNeeded(); await p.screenshot({ path: `/tmp/mk-extra-${w}.png` });
    // spunta Colazione con 100 g di yogurt invece di 200: kcal reali nella riga del diario
    await p.evaluate(() => { const k = Object.keys(localStorage).find(k => /plSel/.test(k)) || 'plSel'; });
    if (await p.locator('[data-lko="meal:0"]').count()) await p.click('[data-lko="meal:0"]'); else await p.locator('#v-nutrizione').getByText('Colazione', { exact: true }).first().click().catch(() => {}); await p.waitForTimeout(400);
    console.log('   pvG', await p.evaluate(() => [...document.querySelectorAll('.pvG')].map(x => x.textContent.trim()).join(' | ')));
    await p.locator('.pvG', { hasText: '200 g' }).first().click(); await p.waitForTimeout(200); await p.locator('[data-pvgi]').first().fill('100'); await p.locator('[data-pvgs]').first().click(); await p.waitForTimeout(300);
    const tot = await p.evaluate(() => PLANS.cliTot(NUTRI.meals()[0], 0)); ok(tot.real && tot.kcal === Math.round(57 + 185), w + ' cliTot con 100 g di yogurt: ' + JSON.stringify(tot));
    console.log('   spunte nel DOM', await p.evaluate(() => [...document.querySelectorAll('[data-m]')].map(x => (x.closest('#meals') ? 'in:' : 'fuori:') + x.dataset.m).join(' ')));
    await p.evaluate(() => document.querySelector('#meals [data-m="0"]').click()); await p.waitForTimeout(1000);
    const post = reqs.find(r => r[0] === 'POST' && r[1].kind === 'plan'); ok(post && Math.round(post[1].kcal) === 242 && post[1].p > 0, w + ' spunta salva le kcal mangiate: ' + (post && post[1].kcal));
    console.log('errori pagina', (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)).slice(0, 3));
    await p.context().close();
  }
  // microfono della chat (cliente): tocco breve = registra a mani libere; app Android senza permesso = lo chiede l'app e riprova
  for (const nat of [false, true]) {
    const p = await page(b, { role: 'client', w: 393, h: 860, mobile: true });
    const ups = []; await p.route(/storage\/v1\/object/, r => { ups.push(r.request().url()); return r.fulfill({ json: { Key: 'voice/x' } }); });
    if (nat) await p.addInitScript(() => { window.__NATIVE_APP = { os: 'android', stt: true }; let n = 0; window.__sttMsgs = [];
      window.ReactNativeWebView = { postMessage: s => { const m = JSON.parse(s); window.__sttMsgs.push(m.t); if (m.t === 'stt-start') setTimeout(() => window.__nativeStt && window.__nativeStt({ ev: 'start' }), 150); } };
      const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = c => (n++ ? g(c) : Promise.reject(new DOMException('denied', 'NotAllowedError'))); });
    await p.goto(`http://localhost:${port}/#messaggi`); await p.waitForTimeout(4500); await p.addStyleTag({ content: '.upd,[class^=pm],.pmC{display:none!important}' });
    if (!(await p.locator('#chMic').count()) && await p.locator('#chLi [data-p]').count()) { await p.locator('#chLi [data-p]').first().click(); await p.waitForTimeout(1500); }
    const mic = p.locator('#chMic'); ok(await mic.count() === 1, (nat ? 'app' : 'web') + ' microfono presente');
    await mic.tap(); await p.waitForTimeout(nat ? 2200 : 1200);
    const st = await p.evaluate(() => ({ r: !document.getElementById('chR').hidden, tip: [...document.querySelectorAll('.note')].map(n => n.textContent).find(t => /mani libere/.test(t)) || '' }));
    ok(st.r, (nat ? 'app' : 'web') + ' tocco breve: registrazione a mani libere attiva'); ok(!!st.tip, (nat ? 'app' : 'web') + ' spiegazione mostrata');
    if (nat) { const ms = await p.evaluate(() => window.__sttMsgs); ok(ms.indexOf('stt-start') >= 0 && ms.indexOf('stt-abort') > ms.indexOf('stt-start'), 'app: permesso chiesto al telefono (stt-start + stt-abort): ' + ms.join(',')); }
    await p.screenshot({ path: `/tmp/mk-mic-${nat ? 'app' : 'web'}.png` });
    await p.waitForTimeout(1000); await p.click('#chRs'); await p.waitForTimeout(1200);
    ok(ups.some(u => /voice/.test(u)), (nat ? 'app' : 'web') + ' vocale caricato dopo Invia');
    // un secondo tocco funziona ancora (prima, dopo un errore il microfono restava bloccato)
    await mic.tap(); await p.waitForTimeout(1200); ok(await p.evaluate(() => !document.getElementById('chR').hidden), (nat ? 'app' : 'web') + ' secondo vocale parte');
    await p.click('#chRx'); console.log('errori pagina', (p._errs || []).filter(e => !/realtime|postgres_changes/.test(e)).slice(0, 3)); await p.context().close();
  }
  await b.close(); srv.close(); console.log(ko ? `\n${ko} controlli KO` : '\nTutti i controlli OK'); process.exit(ko ? 1 : 0);
})();
