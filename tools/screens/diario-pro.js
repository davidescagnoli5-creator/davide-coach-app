// Davide 28/12 (r354): diario del cliente visto dal professionista. Piano in forma schematica, valutazione dell'AI per intero,
// notifica che apre il pasto preciso, segnalino che si azzera toccandolo e non torna finché non arriva qualcosa di nuovo.
// node tools/screens/diario-pro.js   (SHOT=cartella per le schermate)
const { serve, page, PRO, fx } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const SHOT = process.env.SHOT, IMG = path.join(__dirname, '../../web/img/prova-pasto.jpg'), C1 = '00000000-0000-4000-8000-000000000101', C2 = '00000000-0000-4000-8000-000000000102';
const loc = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); }, IERI = loc(Date.now() - 864e5), ago = h => new Date(Date.now() - h * 36e5).toISOString();
const NOTA = 'Fonti Lipidiche: vanno inserite a crudo, mai in cottura.\nAcqua: almeno 2 litri nella giornata.\nCaffè: massimo due, senza zucchero.';
const F = (name, g, kcal, p, c, f, x) => Object.assign({ name, g, kcal, p, c, f }, x);
const PIANO = { name: 'Piano di prova', kcal: 1790, p: 120, c: 190, f: 55, days: [
  { n: 'Giorno di riposo', kcal: 1700, p: 120, c: 170, f: 55, meals: [{ n: 'Pranzo', t: '13:00', kcal: 500, p: 40, c: 60, f: 10, foods: [F('Farro', 70, 335, 15, 67, 2)] }] },
  { n: 'Allenamento', kcal: 1790, p: 120, c: 190, f: 55, meals: [
    { n: 'Nell\'arco della giornata puoi introdurre', kcal: 162, p: 0, c: 0, f: 18, note: NOTA, foods: [F('Olio extravergine di oliva', 18, 899, 0, 0, 99.9)] },
    { n: 'Colazione', t: '07:30', kcal: 320, p: 25, c: 40, f: 6, foods: [F('Yogurt greco 0%', 170, 57, 10, 4, 0, { alts: [F('Skyr', 150, 63, 11, 4, 0), F('Kefir', 200, 41, 3.5, 4, 1)] }), F('Fiocchi d\'avena', 40, 372, 13, 60, 7)] },
    { n: 'Pranzo', t: '13:00', kcal: 520, p: 45, c: 60, f: 10, foods: [F('Riso basmati', 80, 350, 8, 78, 1), F('Petto di pollo', 150, 110, 23, 0, 2)], opts: [{ n: 'Pasta e legumi', kcal: 515, foods: [F('Pasta integrale', 80, 350, 13, 65, 2.5)] }] },
    { n: 'Cena', t: '20:00', kcal: 480, p: 40, c: 50, f: 12, foods: [F('Merluzzo', 200, 82, 18, 0, .7), F('Patate', 250, 77, 2, 17, .1)] }] }] };
PIANO.meals = PIANO.days[0].meals;
const it = (name, g, kcal, dish, src, st) => ({ name, st: st || 'cotto', g, per100: { kcal, p: 5, c: 20, f: 3 }, src, ...(dish ? { dish } : {}) }), md = n => `${C1}/diary/${n}`;
const RIGHE = [
  { id: 201, client_id: C1, pro_id: PRO, day: IERI, meal: 'Colazione', kind: 'plan', name: 'Come da piano', note: 'Varianti: Skyr al posto di Yogurt greco 0% · Quantità diverse: Fiocchi d\'avena 30 g (piano 40 g)', kcal: 206, p: 20, c: 24, f: 2, created_at: ago(26),
    data: { src: 'pv', mi: 1, di: 1, dayName: 'Allenamento', opt: 0, alts: { 0: 1 }, foods: [{ name: 'Skyr', qty: '150 g', of: 'Yogurt greco 0%' }, { name: 'Fiocchi d\'avena', qty: '40 g', of: '', eaten: '30 g' }] } },
  { id: 202, client_id: C1, pro_id: PRO, day: IERI, meal: 'Pranzo', kind: 'food', name: 'Carbonara e insalata', note: 'Fuori piano', kcal: 640, p: 24, c: 78, f: 26, created_at: ago(20),
    data: { off: 1, media: [{ k: 'img', p: md('a.jpg') }, { k: 'aud', p: md('a.webm'), d: 7 }, { k: 'aud', p: md('b.webm'), d: 4 }], ingredients: [{ name: 'Pasta di semola', g: 80 }], repl: [{ kind: 'plan', name: 'Opzione A', kcal: 520 }],
      ai: { title: 'Carbonara e insalata', conf: 'bassa', min: 560, max: 900, kcal0: 800, doubts: 'Il guanciale si vede poco: potrebbe essere di più.', model: 'x', edited: 1, note: 'il pane non l\'ho mangiato', heard: 'Ho mangiato una carbonara e poi una insalata scondita', voices: ['Ho mangiato una carbonara', 'e poi una insalata scondita'], fix: [{ da: 'carbonata', a: 'carbonara' }],
        items: [it('Pasta di semola', 80, 353, 'Carbonara', 'crea', 'crudo'), it('Guanciale', 40, 602, 'Carbonara', 'ai'), it('Insalata', 100, 20, '', 'me')] } } },
  { id: 203, client_id: C1, pro_id: PRO, day: IERI, meal: 'Cena', kind: 'food', name: 'Foto del pasto', note: '', kcal: 0, p: 0, c: 0, f: 0, created_at: ago(14), data: { media: [{ k: 'img', p: md('c.jpg') }] } }];
const nt = (id, meal, row, h, day) => ({ id, user_id: PRO, category: 'risposte', type: 'diary', title: 'Mario Prova · diario compilato: ' + meal, body: 'prova', url: `/#clienti?n=fd-${C1}-${day || IERI}`, ref: 'fd:' + row, created_at: ago(h), read_at: null });
const log = i => ({ id: 500 + i, client_id: C2, pro_id: PRO, workout_id: 10, name: 'Seduta ' + i, done_at: ago(30 + i), seen_at: null, feeling: 4, note: '', data: [] });
const base = () => [nt(1, 'Colazione', 201, 26), nt(2, 'Cena', 203, 14), nt(3, 'Pranzo', 202, 20)];
async function api(p, S) { // notifications e food_diary come PostgREST; S.slow = ritardo degli allenamenti
  const f = (R, u) => { for (const [k, v] of new URL(u).searchParams) { let m; if (['select', 'order', 'limit', 'columns'].includes(k)) continue; if (v === 'is.null') R = R.filter(x => x[k] == null); else if ((m = /^eq\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) === m[1]); else if ((m = /^neq\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) !== m[1]); else if ((m = /^gte\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) >= m[1]); else if ((m = /^lte\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) <= m[1]); else if ((m = /^in\.\((.*)\)$/.exec(v))) R = R.filter(x => m[1].split(',').includes(String(x[k]))); else if ((m = /^like\.(.*)$/.exec(v))) { const q = m[1].split('%').filter(Boolean); R = R.filter(x => q.every(z => String(x[k]).includes(z))); } } return R; };
  const serveT = (re, get) => p.route(re, async r => { const q = r.request(); let R = f(get().slice(), q.url()); if (q.method() === 'PATCH') { const b = q.postDataJSON(); R.forEach(x => Object.assign(x, b)); return r.fulfill({ status: 200, json: R }); }
    if (/notifications/.test(q.url())) R.sort((a, b) => a.created_at < b.created_at ? 1 : -1); const l = new URL(q.url()).searchParams.get('limit'); if (l) R = R.slice(0, +l); const one = (q.headers().accept || '').includes('pgrst.object'); return r.fulfill({ status: 200, json: q.method() === 'HEAD' ? undefined : one ? R[0] || null : R, headers: { 'content-range': `0-${R.length}/${R.length}`, 'access-control-expose-headers': 'content-range' } }); });
  await serveT(/\/rest\/v1\/notifications/, () => S.nt); await serveT(/\/rest\/v1\/food_diary/, () => RIGHE);
  await p.route(/\/rest\/v1\/workout_logs/, async r => { if (S.slow) await new Promise(z => setTimeout(z, S.slow)); return r.fulfill({ status: 200, json: f(S.logs.slice(), r.request().url()), headers: { 'content-range': `0-${S.logs.length}/${S.logs.length}`, 'access-control-expose-headers': 'content-range' } }); });
  await p.route(/\/storage\/v1\//, r => r.request().method() === 'POST' ? r.fulfill({ json: { signedURL: '/object/sign/media/x.jpg?token=1' } }) : r.fulfill({ path: IMG, contentType: 'image/jpeg' }));
}
const bell = p => p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth).map(e => e.textContent).join(); return { big: v('#mobTop [data-mt="notifiche"] .mtB') + v('#sideTop [data-st="notifiche"] .stB'), small: v('#mobTop [data-mt="notifiche"] .mtS') + v('#sideTop [data-st="notifiche"] .stS') + v('#side a[data-k="notifiche"] .nbSm'), n: NB.total(), b: NB._bell(), raw: NB.rawBig() }; });
const meal = (p, n) => p.evaluate(n => { const e = [...document.querySelectorAll('#nDia [data-dyn]')].find(x => x.dataset.dyn === n); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.innerText, top: r.top, vh: innerHeight, hot: e.classList.contains('dyHot'), day: DIARY.day(), who: DIARY.who(), h: r.height }; }, n);
(async () => { const srv = await serve(9420 + Math.floor(Math.random() * 60)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const go = async v => { const T = v.mobile ? 'telefono' : 'computer', S = { nt: base(), logs: [log(1), log(2)], slow: 0 }, mini = [];
    const extra = () => ({ profiles: fx('pro').profiles.map(x => x.id === PRO ? Object.assign({}, x, { prefs: { notify: { bell: { x: { mini: false, segnali: false } } } } }) : x.id === C1 ? Object.assign({}, x, { name: 'Mario Prova' }) : x), meal_plans: [{ id: 1, client_id: C1, pro_id: PRO, updated_at: ago(50), plan: PIANO }], mini_events: mini, messages: [], form_assign: [] });
    const p = await page(b, Object.assign({ role: 'pro', extra }, v)); await api(p, S);
    const shot = async n => { if (SHOT) await p.screenshot({ path: `${SHOT}/${T}-${n}.png` }); };
    /* 1. la push porta cliente e giorno: si apre l'ultimo pasto arrivato (Cena), segnato e in vista */
    await p.goto(`${origin}/#clienti?n=fd-${C1}-${IERI}`); const hot = n => p.waitForFunction(n => [...document.querySelectorAll('#nDia .dyHot')].some(x => x.dataset.dyn === n && x.offsetWidth), n, { timeout: 25000 }).then(() => p.waitForTimeout(1300), () => {}); await hot('Cena');
    let m = await meal(p, 'Cena'); ok(m && m.who === C1 && m.day === IERI && m.hot && m.top >= 0 && m.top < m.vh * .6, T + ': dalla push si arriva sulla Cena, segnata e in vista', m);
    ok(/Salvato senza stima/.test(m && m.t), T + ': foto senza stima, lo dice chiaramente');
    /* 2. dall'elenco: il pasto di quella riga, non l'ultimo */
    await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(3500);
    await p.locator('#cp-notifiche .ntRow', { hasText: 'compilato: Pranzo' }).click(); await hot('Pranzo');
    m = await meal(p, 'Pranzo'); ok(m && m.hot && m.top >= 0 && m.top < m.vh * .6, T + ': dall\'elenco si arriva sul Pranzo', m); await shot('ai');
    ok(['Valutazione dell\'AI', 'Stima approssimativa', 'Carbonara', 'Pasta di semola', '80 g', '282 kcal', 'Guanciale', 'scelto dal cliente', 'valori CREA', 'tra 450 e 720', 'Il guanciale si vede poco', 'il pane non l\'ho mangiato', '«Ho mangiato una carbonara»', '«e poi una insalata scondita»', 'aveva stimato 800 kcal, salvate 640', 'Ha sostituito quello già segnato', 'Fuori piano'].every(x => m.t.includes(x)), T + ': foto, vocali, trascrizioni, alimenti, dubbi e correzioni tutti visibili', m && m.t);
    ok(await p.evaluate(() => { const e = document.querySelector('#nDia [data-dyr="202"]'); return e.querySelectorAll('.im img').length === 1 && e.querySelectorAll('.pfvL').length === 2; }), T + ': una foto e due vocali da ascoltare');
    /* 3. il piano è schematico, della giornata scelta dal cliente */
    const all = await p.evaluate(() => document.querySelector('#nDia').innerText);
    ok(/Riso basmati/.test(m.t) && /80 g/.test(m.t) && !/Farro/.test(all), T + ': pasti della giornata segnata dal cliente (Allenamento)');
    const s = await p.evaluate(() => { const e = [...document.querySelectorAll('#nDia [data-dyn]')].find(x => /giornata puoi/.test(x.dataset.dyn)), d = e.querySelector('.mbN'); const o = { rows: e.querySelectorAll('.mbF').length, open: d.open, txt: e.innerText }; d.open = true; o.li = [...d.querySelectorAll('li b')].map(x => x.textContent); d.open = false; return o; });
    ok(s.rows === 1 && !s.open && !/almeno 2 litri/.test(s.txt) && s.li.join() === 'Fonti Lipidiche,Acqua,Caffè', T + ': note del piano chiuse, divise per voce', s);
    const col = await meal(p, 'Colazione'); ok(/2 alternative/.test(col.t) && /Skyr/.test(col.t) && /al posto di Yogurt greco 0%/.test(col.t) && /30 g/.test(col.t) && /nel piano 40 g/.test(col.t) && !/Quantità diverse:/.test(col.t), T + ': cambi rispetto al piano, una riga per alimento', col.t);
    ok(!/Previsto:|Stai modificando/.test(all), T + ': niente blocco di testo né avviso di modifica');
    await p.evaluate(() => { const e = document.querySelector('#nDia .dyGg') || document.querySelector('#nDia .dyM'); e.scrollIntoView({ block: 'start' }); scrollBy(0, -90); }); await p.waitForTimeout(6500); await shot('piano');
    await p.evaluate(() => document.querySelector('#nDia [data-dyg="0"]').click()); await p.waitForTimeout(500); ok(/Farro/.test(await p.evaluate(() => document.querySelector('#nDia').innerText)), T + ': si può confrontare con l\'altra giornata');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), T + ': niente scorrimento laterale');
    /* 4. campanella: tutto a zero, anche dopo la riapertura con dati lenti */
    S.nt.push(nt(4, 'Merenda', 999, 0)); S.logs.push(log(0)); await p.evaluate(() => { location.hash = '#dashboard'; }); await p.reload(); await p.waitForTimeout(7000);
    let n = await bell(p); ok(+n.big >= 1, T + ': cose nuove, il numero c\'è', n);
    await p.locator(v.mobile ? '#mobTop [data-mt="notifiche"]' : '#sideTop [data-st="notifiche"]').click(); await p.waitForTimeout(3500); await p.evaluate(() => { document.querySelectorAll('.pshO [data-x],#pshX').forEach(x => x.click()); location.hash = '#dashboard'; }); await p.waitForTimeout(1500);
    n = await bell(p); ok(!n.big && !n.small && n.n === 0, T + ': toccata la campanella, nessun numero', n); ok(S.nt.filter(x => !x.read_at).length >= 1, T + ': le singole voci restano da vedere in elenco');
    S.slow = 9000; await p.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); (await indexedDB.databases()).forEach(d => indexedDB.deleteDatabase(d.name)); localStorage.removeItem('dc-badge-cache:' + DC.me.id); }).catch(() => {});
    await p.reload(); let max = 0, last; for (let i = 0; i < 11; i++) { await p.waitForTimeout(1500); last = await bell(p); max = Math.max(max, +last.big || 0, +last.small || 0, last.n); } ok(max === 0, T + ': riaperta con gli allenamenti in ritardo, il numero non ricompare', last);
    /* 5. mini fuori dal segnalino: mai sulla campanella */
    S.slow = 0; mini.push({ id: 'e1', user_id: C2, pro_id: PRO, kind: 'in', at: new Date(Date.now() + 1000).toISOString(), meta: { dev: 'iPhone' } }); await p.evaluate(e => { MINI._state().EV.unshift(e); NB.resync(); }, mini[0]); await p.waitForTimeout(2500);
    n = await bell(p); ok(!n.big && !n.small && await p.evaluate(() => MINI.unseen()) >= 1, T + ': un cliente che entra non riaccende la campanella, la mini resta nella sua scheda', n); if (SHOT) await shot('campanella');
    /* 6. una notifica nuova invece conta, e «Segna come non lette» rimette il numero */
    S.nt.push(Object.assign(nt(5, 'Spuntino', 998, 0), { created_at: new Date(Date.now() + 2000).toISOString() })); await p.evaluate(() => NB.notifySync()); await p.waitForTimeout(3000); n = await bell(p); ok(n.big === '1' && n.n === 1, T + ': arriva una notifica nuova, il numero è 1', n);
    await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForTimeout(2500); ok((await bell(p)).n === 0, T + ': riaperta, di nuovo zero'); await p.locator('[data-nunread]').first().click(); await p.waitForTimeout(1500); n = await bell(p); ok(n.n >= 1, T + ': «Segna come non lette» rimette il numero', n);
    const errs = (p._errs || []).filter(e => !/postgres_changes/.test(e)); ok(!errs.length, T + ': nessun errore JavaScript', errs); await p.context().close(); };
  await Promise.all([go({ w: 390, h: 844, mobile: true }), go({ w: 1440, h: 900 })]);
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.stack); process.exit(1); });
