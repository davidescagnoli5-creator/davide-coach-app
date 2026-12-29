// Mirko 26/12: usa Meridian dall'app e da Chrome. Aggiunte, varianti, grammi e «non l'ho mangiato» di un pasto segnato si devono vedere
// nel Piano su ogni dispositivo (anche a pasto chiuso) e un cambio fatto altrove non deve riscrivere il pasto con le scelte del piano.
// In fondo: avviso di aggiornamento dell'app Android, che spiega l'installazione e con «Più tardi» tace 24 ore.
const { serve, page, PRO } = require('./mock'); const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
const T = iso(Date.now());
async function db(p, st) { // food_diary con stato: insert, delete e letture vere
  await p.route(/\/rest\/v1\/food_diary/, async r => { const q = r.request(), u = new URL(q.url()), m = q.method(), one = (q.headers().accept || '').includes('pgrst.object');
    if (st.down) return r.abort();
    if (m === 'POST') { if (st.slow) await new Promise(z => setTimeout(z, st.slow)); const b = JSON.parse(q.postData()), row = Object.assign({ id: ++st.id, created_at: new Date().toISOString() }, b); st.rows.push(row); st.posts++; return r.fulfill({ status: 201, json: one ? row : [row] }); }
    const f = x => [...u.searchParams].every(([k, v]) => { let z; if ((z = /^eq\.(.*)$/.exec(v))) return String(x[k]) === z[1]; if ((z = /^gte\.(.*)$/.exec(v))) return String(x[k]) >= z[1]; if ((z = /^in\.\((.*)\)$/.exec(v))) return z[1].split(',').includes(String(x[k])); return true; });
    if (m === 'DELETE') { st.rows = st.rows.filter(x => !f(x)); return r.fulfill({ status: 204, body: '' }); }
    if (m === 'PATCH') { const h = st.rows.filter(f); h.forEach(x => Object.assign(x, JSON.parse(q.postData()))); return r.fulfill({ json: one ? h[0] : h }); }
    return r.fulfill({ json: st.rows.filter(f) }); });
}
const fd = (name, g, x) => Object.assign({ name, g, per: { kcal: 100, p: 5, c: 10, f: 2 }, kcal: 100, p: 5, c: 10, f: 2 }, x);
const pranzo = () => ({ n: 'Pranzo', t: '13:00', kcal: 500, p: 25, c: 50, f: 10, foods: [fd('Riso', 50, { alts: [fd('Pane', 100), fd('Patate', 200)] }), fd('Uova intere', 165, { hm: '3 Uova Medie' }), fd('Verdure', 250)] });
const PLAN = { name: 'Piano prova', kcal: 1000, p: 50, c: 100, f: 20, meals: [], days: ['Allenamento', 'Riposo'].map(n => ({ n, kcal: 1000, p: 50, c: 100, f: 20, meals: [{ n: 'Colazione', t: '8:00', kcal: 500, p: 25, c: 50, f: 10, foods: [fd('Yogurt', 150)] }, pranzo()] })) };
const extra = () => ({ meal_plans: [{ id: 1, client_id: CL(0), pro_id: PRO, title: 'Piano prova', active: true, plan: PLAN, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }] });
(async () => {
  const srv = await serve(9200 + Math.floor(Math.random() * 90)), o = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const st = { rows: [], id: 100, posts: 0 }, errs = [];
  const start = async w => { const p = await page(b, { role: 'client', w, h: 900, mobile: w < 500, extra }); await db(p, st); p.on('pageerror', e => errs.push(e.message)); await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3500); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove())); return p; };
  const J = (p, s) => p.evaluate(q => { const e = [...document.querySelectorAll('#meals ' + q)].pop(); if (!e) throw new Error('manca ' + q); e.click(); }, s).then(() => p.waitForTimeout(350));
  const txt = p => p.evaluate(() => document.getElementById('meals').innerText.replace(/\s+/g, ' '));
  const row = () => st.rows.find(x => x.kind === 'plan') || { data: {} };
  // dispositivo A: giornata Riposo, variante, grammi, non mangiato, segna; poi un'aggiunta
  const A = await start(390); await J(A, '[data-pvd="1"]'); await J(A, '[data-lko="meal:1"]');
  await J(A, '[data-pva="1:1:0:0"]'); await J(A, '[data-pvc="1:1:0:0:1"]');
  await J(A, '[data-pvg="1:1:0:1"]'); await A.evaluate(() => { document.querySelector('[data-pvgi="1:1:0:1"]').value = '2'; }); await J(A, '[data-pvgs="1:1:0:1"]');
  await J(A, '[data-pvg="1:1:0:2"]'); await J(A, '[data-pvg0="1:1:0:2"]'); await J(A, '.lkDone[data-m="1"]'); await A.waitForTimeout(500);
  const f0 = JSON.stringify(row().data.foods); ok(/Pane/.test(f0) && /2 Uova Medie \(110 g\)/.test(f0) && /non mangiato/.test(f0), 'A: variante, unità e «non mangiato» nel Diario', f0);
  await J(A, '[data-mtko]'); await A.click('.pfvO [data-more-i="2"]'); await A.fill('[data-mtki="1"]', 'Ravioli di prova'); await A.fill('[data-mtkv="kcal"]', '526'); await A.click('.mtkW [data-mtks="1"]'); await A.waitForTimeout(500);
  await A.evaluate(() => document.querySelector('#meals [data-lko="meal:"]').click()); await A.waitForTimeout(400); let t = await txt(A);
  ok(/\+ Ravioli di prova · 526 kcal/.test(t) && /3 alimenti cambiati da te/.test(t), 'A: a pasto chiuso si leggono aggiunta e alimenti cambiati', t);
  if (process.env.SHOT) await A.screenshot({ path: 'tools/screens/out/pasti-due-390.png' });
  // dispositivo B, mai usato oggi
  const B = await start(1440); t = await txt(B); const on = await B.evaluate(() => (document.querySelector('#meals [data-pvd].on') || {}).textContent);
  ok(on === 'Riposo', 'B: stessa giornata scelta su A', on); ok(/\+ Ravioli di prova/.test(t) && /3 alimenti cambiati/.test(t), 'B: aggiunta e cambi visibili a pasto chiuso', t);
  if (process.env.SHOT) await B.screenshot({ path: 'tools/screens/out/pasti-due-1440.png' });
  await J(B, '[data-lko="meal:1"]'); t = await txt(B);
  ok(/Pane/.test(t) && /2 Uova Medie · 110 g/.test(t) && /250 g non mangiato/.test(t), 'B: dentro il pasto le stesse scelte di A', t);
  await J(B, '[data-pvg="1:1:0:0"]'); await B.evaluate(() => { document.querySelector('[data-pvgi="1:1:0:0"]').value = '40'; }); await J(B, '[data-pvgs="1:1:0:0"]'); await B.waitForTimeout(500);
  const F = row().data.foods; ok(F[0].name === 'Pane' && /40 g/.test(F[0].eaten) && /2 Uova/.test(F[1].eaten) && F[2].skip, 'B: cambiando il pane il resto del pasto non torna come da piano', F);
  ok(st.rows.length === 2, 'nessuna riga doppia', st.rows.length);
  // A rilegge: prende il cambio fatto su B; una scelta di A resta sua
  await A.evaluate(() => dispatchEvent(new Event('dc-diary'))); await A.waitForTimeout(900); await J(A, '[data-lko="meal:1"]'); t = await txt(A); ok(/100 g 40 g|40 g ✎/.test(t), 'A: vede i 40 g messi su B', t);
  await J(A, '[data-pva="1:1:0:0"]'); await J(A, '[data-pvc="1:1:0:0:0"]'); await A.waitForTimeout(700); ok(row().data.foods[0].name === 'Riso', 'A: la scelta nuova vince e arriva nel Diario', row().data.foods[0]);
  await A.reload(); await A.waitForTimeout(3500); t = await txt(A); ok(/Riso/.test(t) || /alimenti cambiati/.test(t), 'A: resta dopo la riapertura', t);
  ok(!errs.length, 'nessun errore JS', errs);
  // piano cambiato dal coach: le vecchie scelte non si appiccicano ad alimenti diversi
  PLAN.days[1].meals[1].foods[0].name = 'Farro'; const C = await start(390); await J(C, '[data-pvd="1"]'); await J(C, '[data-lko="meal:1"]'); t = await txt(C); ok(/Farro/.test(t) && !/250 g non mangiato/.test(t), 'piano cambiato: nessuna scelta indovinata', t);
  // avviso dell'app Android
  const U = await page(b, { role: 'client', w: 390, h: 900, mobile: true }); await U.addInitScript(() => { window.__NATIVE_APP = { os: 'android', build: 19 }; }); await U.goto(o + '/'); await U.waitForSelector('.upd');
  await U.evaluate(() => { const a = document.querySelector('.upd a'); a.addEventListener('click', e => e.preventDefault()); a.click(); }); t = await U.evaluate(() => document.querySelector('.upd').innerText);
  ok(/Installa/.test(t) && /versione 19, la nuova è la \d+/.test(t), 'avviso: dopo «Aggiorna» spiega che va installata', t); if (process.env.SHOT) await U.waitForTimeout(3000), await U.evaluate(() => document.querySelectorAll('.pmC,[class^=pm]').forEach(x => x.remove())), await U.screenshot({ path: 'tools/screens/out/pasti-due-avviso.png' });
  await U.evaluate(() => document.querySelector('.upd button').click()); await U.evaluate(() => sessionStorage.clear()); await U.reload(); await U.waitForTimeout(2500); ok(!await U.evaluate(() => !!document.querySelector('.upd')), 'avviso: «Più tardi» vale anche riaprendo l\'app');
  await U.evaluate(() => { const x = JSON.parse(localStorage.updLater); x.at -= 9e7; localStorage.updLater = JSON.stringify(x); }); await U.reload(); await U.waitForTimeout(2500); ok(await U.evaluate(() => !!document.querySelector('.upd')), 'avviso: il giorno dopo, se non installata, torna');
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.message); process.exit(1); });
