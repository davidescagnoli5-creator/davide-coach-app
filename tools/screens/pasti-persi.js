// Mirko 25/12: app appena riaperta sul Piano, «Cerca alimento» → «Aggiungi a Cena»: l'app diceva «Aggiunto» ma la riga restava
// solo nel telefono (il Diario non era ancora stato letto) e non compariva né nel Piano né dal coach. Qui il database finto conserva le righe.
const { serve, page, PRO } = require('./mock'); const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
const T = iso(Date.now()), Y = iso(Date.now() - 864e5);
async function db(p, st) { // food_diary con stato: insert, delete e letture vere
  await p.route(/\/rest\/v1\/food_diary/, async r => { const q = r.request(), u = new URL(q.url()), m = q.method(), one = (q.headers().accept || '').includes('pgrst.object');
    if (st.down) return r.abort();
    if (m === 'POST') { if (st.slow) await new Promise(z => setTimeout(z, st.slow)); const b = JSON.parse(q.postData()), row = Object.assign({ id: ++st.id, created_at: new Date().toISOString() }, b); st.rows.push(row); st.posts++; return r.fulfill({ status: 201, json: one ? row : [row] }); }
    const f = x => [...u.searchParams].every(([k, v]) => { let z; if ((z = /^eq\.(.*)$/.exec(v))) return String(x[k]) === z[1]; if ((z = /^gte\.(.*)$/.exec(v))) return String(x[k]) >= z[1]; if ((z = /^in\.\((.*)\)$/.exec(v))) return z[1].split(',').includes(String(x[k])); return true; });
    if (m === 'DELETE') { st.rows = st.rows.filter(x => !f(x)); return r.fulfill({ status: 204, body: '' }); }
    if (m === 'PATCH') { const h = st.rows.filter(f); h.forEach(x => Object.assign(x, JSON.parse(q.postData()))); return r.fulfill({ json: one ? h[0] : h }); }
    return r.fulfill({ json: st.rows.filter(f) }); });
}
const off = { ok: true, items: [{ name: 'Tomino senza lattosio', brand: 'Prova', kcal: 300, p: 18, c: 1, f: 25 }, { name: 'Hummus', brand: 'Prova', kcal: 240, p: 7, c: 14, f: 17 }] };
async function addFood(p, q, g) {
  await p.evaluate(() => { const b = [...document.querySelectorAll('#meals [data-mtkd]')].pop(); b.click(); });
  await p.waitForSelector('.dyO #dyQ, .dyO #dyQb'); await p.locator('.dyO #dyQ, .dyO #dyQb').first().fill(q);
  const it = p.locator('#dyR .it', { hasText: new RegExp(q, 'i') }).first(); await it.waitFor(); await it.click();
  await p.fill('#dyG', String(g)); await p.click('#dyOk'); await p.waitForTimeout(900);
}
const plan = p => p.evaluate(() => ({ piano: [...document.querySelectorAll('.mtkA')].map(x => x.innerText).join('|'), day: (document.querySelector('#mtkDay') || {}).innerText || '' }));
const openAll = p => p.evaluate(() => { document.querySelectorAll('.pmC').forEach(x => x.remove()); const a = [...document.querySelectorAll('#meals [data-lko]')].pop(); if (a && !document.querySelector('#meals [data-mtkd]')) a.click(); });
(async () => {
  const srv = await serve(9100 + Math.floor(Math.random() * 90)), o = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const start = async (st, w, seed) => { const p = await page(b, { role: 'client', w, h: 900, mobile: w < 500 }); await p.route(/\/api\/food/, r => r.fulfill({ json: off })); await db(p, st);
    if (seed) await p.addInitScript(s => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; Object.keys(s).forEach(k => localStorage.setItem(k, JSON.stringify(s[k]))); }, seed);
    await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3500); await openAll(p); await p.waitForTimeout(600); return p; };
  for (const w of [390, 1440]) {
    const st = { rows: [], id: 100, posts: 0 }, p = await start(st, w);
    await addFood(p, 'Tomino', 100); await addFood(p, 'Hummus', 40);
    const r = await plan(p);
    ok(st.rows.length === 2 && st.rows.every(x => x.client_id === CL(0) && x.pro_id === PRO && x.day === T), w + ' app appena aperta: tomino e hummus arrivano nel database, con cliente, coach e giorno', st.rows.map(x => [x.name, x.day]));
    ok(/Tomino/.test(r.piano) && /Hummus/.test(r.piano), w + ' compaiono subito nel pasto del Piano', r.piano);
    ok(/2 aggiunte/.test(r.day) && /396/.test(r.day), w + ' «Mangiato oggi» li conta (300 + 96 kcal)', r.day);
    ok(!(p._errs || []).length, w + ' nessun errore JS', p._errs); if (process.env.SHOT) await p.screenshot({ path: `tools/screens/out/pasti-persi-${w}.png` });
    // connessione assente: resta visibile con «da inviare», poi parte da solo una volta sola
    st.down = true; await addFood(p, 'Tomino', 50); const d = await plan(p);
    ok(/da inviare/.test(d.piano) && st.rows.length === 2, w + ' senza connessione: visibile nel Piano con «da inviare»', d.piano);
    ok(!/^Aggiunto a/.test(await p.evaluate(() => document.getElementById('toast').textContent)), w + ' senza connessione non dice «Aggiunto»');
    st.down = false; await p.evaluate(() => { dispatchEvent(new Event('online')); dispatchEvent(new Event('dc-diary')); }); await p.waitForTimeout(1500); const e = await plan(p);
    ok(st.rows.length === 3 && !/da inviare/.test(e.piano), w + ' torna la connessione: inviato da solo, una volta sola', [st.rows.length, e.piano]);
    // doppio tocco su Aggiungi con rete lenta
    st.slow = 700; const n = st.rows.length; await p.evaluate(() => [...document.querySelectorAll('#meals [data-mtkd]')].pop().click()); await p.waitForSelector('.dyO #dyQ, .dyO #dyQb'); await p.locator('.dyO #dyQ, .dyO #dyQb').first().fill('Hummus'); await p.locator('#dyR .it', { hasText: /Hummus/ }).first().click();
    await p.evaluate(() => { const k = document.querySelector('#dyOk'); k.click(); k.click(); dispatchEvent(new Event('dc-diary')); }); await p.waitForTimeout(2500);
    ok(st.rows.length === n + 1, w + ' doppio tocco e ricarica durante il salvataggio: una riga sola', st.rows.length - n); await p.context().close();
  }
  { // righe già rimaste nel telefono con la versione vecchia: recupero, senza doppioni
    const at = m => new Date(Date.now() - m * 6e4).toISOString(), L = (id, name, grams, m, x) => Object.assign({ id: 'l' + id, day: T, meal: 'Cena', kind: 'food', name, grams, kcal: 100, p: 1, c: 1, f: 1, note: '', data: { src: 'pv', off: 1 }, created_at: at(m) }, x);
    const st = { id: 100, posts: 0, rows: [{ id: 91, client_id: CL(0), pro_id: PRO, day: T, meal: 'Merenda', kind: 'food', name: 'Privolat · Misura', grams: 50, kcal: 228, p: 4, c: 37, f: 6, note: '', data: {}, created_at: at(9) }] };
    const p = await start(st, 390, { ['diary:' + T]: [L(1, 'Tomino', 100, 6), L(2, 'Tomino', 100, 5), L(3, 'Hummus', 40, 4), L(4, 'Privolat · Misura', 50, 10, { meal: 'Merenda' }), L(5, 'Di un altro', 10, 3, { client_id: CL(7) })], ['diary:' + Y]: [L(6, 'Mela', 150, 1500, { day: Y })] });
    await p.waitForTimeout(1200); const N = st.rows.map(x => x.day + ' ' + x.name).sort(), r = await plan(p);
    ok(N.filter(x => /Tomino/.test(x)).length === 1 && N.filter(x => /Hummus/.test(x)).length === 1, 'recupero: tomino e hummus rimasti nel telefono entrano nel database, il doppio tentativo una volta', N);
    ok(N.filter(x => /Privolat/.test(x)).length === 1, 'recupero: ciò che era stato riscritto a mano non si conta due volte', N);
    ok(N.includes(Y + ' Mela'), 'recupero: anche i giorni precedenti, nel giorno giusto', N);
    ok(!N.some(x => /altro/.test(x)), 'recupero: mai le righe di un altro account', N);
    const k = await p.evaluate(d => ({ d: JSON.parse(localStorage.getItem('diary:' + d) || '[]').map(x => x.name), dop: JSON.parse(localStorage.getItem('diary:doppi') || '[]').map(x => x.name) }), T);
    ok(k.d.join() === 'Di un altro' && k.dop.length === 2, 'recupero: i doppioni restano da parte sul telefono, niente è cancellato', k);
    await p.reload(); await p.waitForTimeout(3500); ok(st.rows.length === N.length, 'recupero: alla riapertura non si ripete', st.rows.length); await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.message); process.exit(1); });
