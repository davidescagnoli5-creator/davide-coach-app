// r361 (Mirko 29/12, Davide «valutale e implementale»): giornate e opzioni lunghe a tendina, «Il coach consiglia» subito dopo la giornata,
// ordine del pasto alimenti → aggiungi → riadatta i pasti dopo → segna come fatto, link «Prenota una call» del coach in chat e Appuntamenti.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const SHOT = process.env.SHOT || '', CID = '00000000-0000-4000-8000-000000000100', LINK = 'https://example.com/prenota';
const food = (name, g, kcal, p, c, f) => ({ name, g, kcal, p, c, f });
const day = (n, note) => ({ n, note, kcal: 1700, p: 110, c: 210, f: 45, meals: [
  { n: 'Colazione', t: '08:00', kcal: 400, p: 20, c: 60, f: 9, note: 'Bevi un bicchiere d&#039;acqua prima', foods: [food('Avena', 100, 400, 20, 60, 9)], opts: ['Yogurt', 'Pane', 'Uova', 'Frullato'].map(o => ({ n: o, foods: [food(o, 100, 400, 20, 60, 9)] })) },
  { n: 'Pranzo', t: '13:00', kcal: 700, p: 45, c: 80, f: 18, foods: [food('Riso', 100, 350, 8, 78, 1), food('Pollo', 200, 175, 18.5, 1, 8.5)] },
  { n: 'Cena', t: '20:00', kcal: 600, p: 45, c: 70, f: 18, foods: [food('Patate', 350, 80, 2, 20, 0), food('Salmone', 200, 160, 19, 0, 9)] }] });
const PLAN = { name: 'Piano', kcal: 1700, p: 110, c: 210, f: 45, nweeks: 1, note: 'Nota generale: 2 litri d\'acqua', days: [day('Giornata di Allenamento in Tarda Mattinata', 'Più carboidrati dopo l\'allenamento'), day('Giorno di Allenamento Primo Pomeriggio', ''), day('Giorno di Riposo dagli Allenamenti', 'Riduciamo i carboidrati'), day('Giornata d\'esempio con Cena Libera', '')] };
(async () => {
  const srv = await serve(9140 + Math.floor(Math.random() * 9)), o = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  await Promise.all([390, 820, 1440].map(async w => {
    const DB = [], hours = { pro_id: PRO, booking: false, slot_min: 60, hours: { link: LINK }, absences: [], kinds: 'Visita' };
    const p = await page(b, { role: 'client', w, h: w < 500 ? 844 : 1000, mobile: w < 900, extra: () => ({ pro_hours: [hours], meal_plans: [{ id: 1, client_id: CID, pro_id: PRO, updated_at: new Date().toISOString(), plan: PLAN }] }) }), c = p.context();
    await c.route(/\/rest\/v1\/food_diary/, async r => { const q = r.request(), u = new URL(q.url()), f = x => ['id', 'day', 'meal', 'kind'].every(k => { const v = u.searchParams.get(k); if (!v) return true; if (v.startsWith('eq.')) return String(x[k]) === v.slice(3); if (v.startsWith('in.')) return v.slice(4, -1).split(',').map(z => z.replace(/"/g, '')).includes(String(x[k])); return true; }), one = (q.headers().accept || '').includes('pgrst.object');
      if (q.method() === 'POST') { const x = { id: 100 + DB.length + Math.floor(Math.random() * 1e6), created_at: new Date().toISOString(), ...q.postDataJSON() }; DB.push(x); return r.fulfill({ status: 201, json: one ? x : [x] }); }
      if (q.method() === 'DELETE') { const L = DB.filter(f); L.forEach(x => DB.splice(DB.indexOf(x), 1)); return r.fulfill({ json: L }); }
      if (q.method() === 'PATCH') DB.filter(f).forEach(x => Object.assign(x, q.postDataJSON()));
      return r.fulfill({ json: one ? DB.filter(f)[0] || null : DB.filter(f) }); });
    await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove()));
    const W = ms => p.waitForTimeout(ms), J = s => p.evaluate(s => { const x = document.querySelector(s); if (!x) throw new Error('manca ' + s); x.click(); }, s), T = s => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', s);
    const shot = async (n, s) => { if (!SHOT) return; if (s) await p.locator(s).first().scrollIntoViewIfNeeded(); await W(200); await p.screenshot({ path: path.join(SHOT, `${w}-${n}.png`) }); };
    const add = async (n, kcal, c0) => { await p.click('#meals [data-mtko]'); await W(300); await p.click('.pfvO [data-more-i="2"]'); await p.fill('.mtkW [data-mtki]', n); await p.fill('.mtkW [data-mtkv="kcal"]', String(kcal)); await p.fill('.mtkW [data-mtkv="c"]', String(c0)); await p.click('.mtkW [data-mtks]'); await W(900); };
    const sel = () => p.evaluate(id => JSON.parse(localStorage.getItem('plSel:' + id) || '{}'), CID);
    /* 1. giornata a tendina */
    ok(await p.locator('#meals [data-pvdsel] option').count() === 4 && !(await p.locator('#meals [data-pvd]').count()), w + ' quattro giornate in un menù a tendina'); await shot('1-giornata', '#meals .pvSel');
    await p.selectOption('#meals [data-pvdsel]', '2'); await W(400); ok((await sel()).d === 2 && await p.locator('#meals [data-pvdsel]').inputValue() === '2', w + ' giornata cambiata e ricordata');
    /* 2. il coach consiglia */
    ok(await p.evaluate(() => { const a = document.querySelector('#meals .pvSel'), c = document.querySelector('#meals [data-pvco]'), t = document.querySelector('#meals .lkTile'); return !!(a && c && t && a.compareDocumentPosition(c) & 4 && c.compareDocumentPosition(t) & 4); }), w + ' «Il coach consiglia» tra giornata e pasti');
    await p.click('[data-pvco]'); await W(300); let s = await p.evaluate(() => (document.querySelector('.mtkW') || {}).textContent || ''); ok(/Nota generale/.test(s) && /Riduciamo i carboidrati/.test(s) && !/Più carboidrati/.test(s) && /bicchiere d'acqua/.test(s) && !/&#039;/.test(s), w + ' note del piano, della giornata scelta e dei pasti', s); await shot('2-consiglia'); await J('.mtkW [data-x]');
    /* 3. opzioni del pasto a tendina */
    await J('[data-lko="meal:0"]'); await W(800); ok(await p.locator('#meals [data-pvosel] option').count() === 5, w + ' cinque opzioni di colazione a tendina'); await p.selectOption('#meals [data-pvosel]', '2'); await W(400); ok(/Pane/.test(await T('#meals .mfL')), w + ' opzione cambiata', await T('#meals .mfL')); await shot('3-opzioni', '#meals .lkCard');
    /* 4. ordine nel pasto */
    ok(await p.evaluate(() => { const L = ['.pvCo[data-mtkn]', '.mfL', '[data-mtko]', '.lkDone', '[data-rc]'].map(s => document.querySelector('#meals .lkCard ' + s)); return L.every(Boolean) && L.every((x, i) => !i || L[i - 1].compareDocumentPosition(x) & 4); }), w + ' ordine: consiglio, alimenti, aggiungi, segna come fatto');
    await J('[data-lko="meal:1"]'); await W(800); await add('Gelato', 200, 30); s = await T('#meals .pvAsk'); ok(/Ricalcolo i pasti successivi/.test(s) && /200 kcal/.test(s) && /in più al pasto/.test(s) && /al posto del pasto/.test(s), w + ' dopo l\'aggiunta chiede se riadattare', s); await shot('4-riadatta', '#meals .pvAsk');
    ok(await p.evaluate(() => { const L = ['[data-mtko]', '.pvAsk', '.lkDone'].map(s => document.querySelector('#meals .lkCard ' + s)); return L.every((x, i) => !i || L[i - 1].compareDocumentPosition(x) & 4); }), w + ' domanda tra aggiunta e «Segna come fatto»');
    await p.click('#meals [data-pvm="add"]'); await W(400); let k = (await sel()).g.k; ok(k['2:2:0:0'] < 350 && k['2:2:0:0'] >= 175, w + ' cena alleggerita, mai sotto la metà', k); await shot('5-ricalcolato', '#meals .pvDone');
    await J('#meals .lkDone'); await W(800); ok(DB.filter(x => x.meal === 'Pranzo').length === 2 && DB.some(x => x.kind === 'plan'), w + ' pasto segnato, aggiunta conservata');
    /* 5. aggiunta tolta: si rimettono le quantità */
    await J('#meals [data-mtkdel]'); await W(200); await J('#meals [data-mtkdel]'); await W(800); ok(/Rimetto le quantità/.test(await T('#meals .pvAsk')), w + ' tolta l\'aggiunta propone di rimettere le quantità', await T('#meals .pvAsk')); await J('#meals [data-pvrc]'); await W(400); k = (await sel()).g.k; ok(!Object.keys(k).some(x => x.startsWith('2:2:')), w + ' cena come da piano', k);
    /* 6. al posto del pasto, poi extra enorme */
    await J('#meals .lkDone'); await W(700); await add('Insalata', 300, 20); await p.click('#meals [data-pvm="rep"]'); await W(400); k = (await sel()).g.k; ok(Object.keys(k).some(x => x.startsWith('2:2:')) && (k['2:2:0:0'] || 350) > 350, w + ' mangiato di meno al posto del pranzo: cena più ricca', k);
    await J('#meals [data-mtkdel]'); await W(200); await J('#meals [data-mtkdel]'); await W(700); await add('Pizza', 1500, 200); await p.click('#meals [data-pvm="add"]'); await W(400); k = (await sel()).g.k; const kc = (k['2:2:0:0'] ?? 350) * .8 + (k['2:2:0:1'] ?? 200) * 1.6; ok(kc >= 270 && /metà/.test(await T('#meals .pvDone')), w + ' extra enorme: la cena resta almeno metà', [k, kc]);
    /* 7. un pasto già segnato non si tocca */
    await J('[data-lko="meal:2"]'); await W(800); await J('#meals .lkDone'); await W(700); const cena = JSON.stringify(DB.find(x => x.meal === 'Cena')); await J('[data-lko="meal:1"]'); await W(800); await add('Biscotti', 200, 25); ok(!(await T('#meals .pvAsk')) && JSON.stringify(DB.find(x => x.meal === 'Cena')) === cena, w + ' cena già segnata: nessun ricalcolo');
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, w + ' piano senza scorrimento orizzontale');
    /* 8. prenota una call */
    await p.evaluate(() => { location.hash = '#agenda'; }); await W(1500); ok(await p.locator('#v-agenda [data-bookcall]').getAttribute('href') === LINK, w + ' Appuntamenti: «Prenota una call»'); await shot('6-appuntamenti');
    await p.evaluate(() => { location.hash = '#messaggi'; }); await W(1500); if (!(await p.locator('#chBook').count())) { await p.locator('#chL [data-p]').first().click(); await W(1200); } const l = p.locator('#chBook [data-bookcall]'); ok(await l.isVisible() && await l.getAttribute('href') === LINK && await l.getAttribute('target') === '_blank', w + ' chat col coach: «Prenota una call»'); await shot('7-chat');
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, w + ' chat senza scorrimento orizzontale'); ok(!(p._errs || []).length, w + ' nessun errore JS', p._errs); await c.close();
    /* 9. il coach mette il link */
    const sent = [], q = await page(b, { role: 'pro', w, h: 1000, mobile: w < 900, extra: () => ({ pro_hours: [{ ...hours, hours: { 1: [['09:00', '13:00']] } }] }) }); q.on('request', r => { if (/pro_hours/.test(r.url()) && r.method() === 'POST') sent.push(r.postDataJSON()); });
    await q.goto(o + '/#agenda'); await q.waitForSelector('#cpHours [data-f="link"]', { timeout: 15000 }); await q.fill('#cpHours [data-f="link"]', 'javascript:alert(1)'); await q.evaluate(() => document.querySelector('[data-a="ap-hours"]').click()); await q.waitForTimeout(500); ok(!sent.length, w + ' link non valido rifiutato', sent);
    await q.fill('#cpHours [data-f="link"]', LINK); if (SHOT) { await q.locator('#cpHours').scrollIntoViewIfNeeded(); await q.screenshot({ path: path.join(SHOT, `${w}-8-coach.png`) }); } await q.evaluate(() => document.querySelector('[data-a="ap-hours"]').click()); await q.waitForTimeout(900); const y = [].concat(sent[0] || {})[0]; ok(y && y.hours && y.hours.link === LINK && ((y.hours[1] || [[]])[0][0]) === '09:00', w + ' link salvato, orari conservati', sent); await q.context().close();
  }));
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR ' + e.message); process.exit(1); });
