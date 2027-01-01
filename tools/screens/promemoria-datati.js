// Davide 27/12: «quando do l'ok rimangono le vecchie, quali dei giorni precedenti». Promemoria datati, OK sulla sola occorrenza, scaduti a parte,
// storico, numeri uguali ovunque, nessun doppione, notifiche tolte dal centro notifiche. Cliente e coach, telefono e computer.
// node tools/screens/promemoria-datati.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || __dirname + '/out'; fs.mkdirSync(OUT, { recursive: true });
const C0 = '00000000-0000-4000-8000-000000000100';
let bad = 0; const ok = (c, n, x) => { console.log((c ? 'OK  ' : 'ERR ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) bad++; };
const day = k => { const d = new Date(new Date(Date.now()).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); };
const lung = d => new Date(d + 'T12:00:00Z').toLocaleDateString('it-IT', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) !== new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }).slice(0, 4) ? { year: 'numeric' } : {}) }); // come remocc.js: a cavallo di Capodanno l'app scrive anche l'anno
function seed() {
  const all = [1, 2, 3, 4, 5, 6, 7], rem = [{ id: 1, user_id: C0, kind: 'water', label: 'Acqua', times: ['00:00', '00:01'], days: all, goal_ml: 2000, active: true }, { id: 7, user_id: C0, kind: 'supp', label: 'Integratori del piano', times: ['00:02'], days: all, active: true }];
  const L = [], N = []; let id = 0; const add = (rid, k, slot, status, ml, x) => { id++; const at = new Date(day(k) + 'T' + (/^\d/.test(slot) ? slot : '12:00') + ':30+01:00').toISOString(); L.push({ id, reminder_id: rid, user_id: C0, day: day(k), slot, status, amount_ml: ml || null, at, archived_at: null, moved_to: null, ...x });
    if (/^\d/.test(slot)) N.push({ id: 1000 + id, user_id: C0, category: 'promemoria', type: 'reminder', title: rid === 1 ? 'Prova · È ora di bere' : 'Prova · Integratori', body: 'Un bicchiere', url: `/#${rid === 1 ? 'oggi' : 'integrazione'}&rem=${rid}&slot=${slot}`, ref: `rem:${rid}:${day(k)}:${slot}`, created_at: at, read_at: status === 'sent' ? null : at }); };
  add(1, 0, '00:00', 'sent'); add(1, 0, '00:01', 'sent'); add(7, 0, '00:02', 'sent');
  add(1, 1, '09:00', 'done', 330); add(1, 1, '19:00', 'sent'); add(7, 1, '20:00', 'sent'); add(1, 2, '19:00', 'sent'); add(1, 2, '11:00', 'skip'); add(1, 30, '09:00', 'done', 200); add(1, 1, 'man:1', 'done', 500);
  N.push({ id: 5, user_id: C0, category: 'community', type: 'com_post', title: 'Davide Scagnoli · 1 nuovo post in community', body: '', url: '/#community?n=com-3', ref: 'com:3', created_at: new Date(Date.now() - 6e4).toISOString(), read_at: null });
  return { client_reminders: rem, client_reminder_log: L, notifications: N, client_live: [] };
}
// Supabase finto che ricorda le scritture e fa il lavoro del trigger dello step 78 (quello vero si prova con tools/promemoria/prova.sh)
async function withDb(ctx, db, o) { let nid = 5000;
  await ctx.route(/rest\/v1\/(client_reminders|client_reminder_log|notifications|client_live)\b/, async r => {
    const q = r.request(), m = q.method(), u = new URL(q.url()), t = u.pathname.split('/').pop(), one = /pgrst\.object/.test(q.headers().accept || ''); let B = null; try { B = q.postDataJSON(); } catch (e) {}
    const like = (s, p) => new RegExp('^' + p.split(/[%*]/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(s || '');
    const hit = x => [...u.searchParams].every(([k, v]) => { if (['select', 'order', 'limit', 'columns', 'on_conflict'].includes(k)) return true; let e;
      if (k === 'or') return x.ref == null || !like(x.ref, 'rem:%'); if (v === 'is.null') return x[k] == null;
      if ((e = /^not\.like\.(.*)$/.exec(v))) return !like(x[k], e[1]); if ((e = /^like\.(.*)$/.exec(v))) return like(x[k], e[1]); if ((e = /^in\.\((.*)\)$/.exec(v))) return e[1].replace(/"/g, '').split(',').includes(String(x[k]));
      if ((e = /^(eq|gte|gt|lt|lte)\.(.*)$/.exec(v))) { const a = typeof x[k] === 'number' ? x[k] : String(x[k]), b = typeof x[k] === 'number' ? +e[2] : e[2]; return { eq: a === b, gte: a >= b, gt: a > b, lt: a < b, lte: a <= b }[e[1]]; } return true; });
    if (m !== 'GET' && m !== 'HEAD') { o.w.push({ m, t, B, q: u.search }); if (o.off) return r.abort(); if (o.fail) return r.fulfill({ status: 500, json: { message: 'server fermo', code: 'X' } }); }
    const sync = x => { if (t !== 'client_reminder_log' || !/^\d/.test(x.slot)) return; const n = db.notifications.find(y => y.ref === `rem:${x.reminder_id}:${x.day}:${x.slot}`); if (!n) return; if (['done', 'skip'].includes(x.status) || x.archived_at) n.read_at = n.read_at || new Date().toISOString(); else if (x.status === 'sent' && x.day === day(0)) n.read_at = null; };
    const out = L => r.fulfill({ status: m === 'POST' ? 201 : 200, json: one ? L[0] || null : L, headers: { 'content-range': `0-${L.length}/${L.length}`, 'access-control-expose-headers': 'content-range' } });
    if (m === 'GET' || m === 'HEAD') { let L = db[t].filter(hit); for (const p of (u.searchParams.get('order') || '').split(',').reverse()) { const [k, d] = p.split('.'); if (k) L = L.slice().sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (d === 'desc' ? -1 : 1)); } return out(L.slice(0, +(u.searchParams.get('limit') || 1e4))); }
    if (m === 'POST') { const K = (u.searchParams.get('on_conflict') || '').split(',').filter(Boolean); return out([].concat(B).map(x => { let y = K.length && db[t].find(z => K.every(c => String(z[c]) === String(x[c]))); if (y) Object.assign(y, x); else db[t].push(y = { id: ++nid, archived_at: null, moved_to: null, ...x }); sync(y); return y; })); }
    const L = db[t].filter(hit); if (m === 'PATCH') { L.forEach(x => { Object.assign(x, B); sync(x); }); return out(L); } db[t] = db[t].filter(x => !L.includes(x)); return r.fulfill({ status: 204, body: '' }); }); }
const nums = p => p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth).map(e => e.textContent).join(); return { nb: NB.pair('notifiche').big, tot: NB.total(), top: v('#mobTop [data-mt="notifiche"] .mtB') + v('#side a[data-k="notifiche"] .nb-x') }; });
const rows = (p, s) => p.evaluate(s => [...document.querySelectorAll(`[data-ros="${s}"] .roI`)].map(x => x.textContent.replace(/\s+/g, ' ').trim()), s);
const cnt = (p, s) => p.evaluate(s => { const e = document.querySelector(`[data-ros="${s}"] .roN`); return e ? +e.textContent : 0; }, s);
(async () => { const srv = await serve(9700 + Math.floor(Math.random() * 200)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const V = [{ w: 390, h: 844, mobile: true, n: 'telefono' }, { w: 1440, h: 900, n: 'computer' }];
  const prep = p => p.addInitScript(() => { addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pmC,.pmO{display:none!important}'; document.head.appendChild(s); });
    window.__tray = []; const mk = (url, d) => { const n = { data: { url }, timestamp: Date.now() - d * 864e5, close() { window.__tray = window.__tray.filter(x => x !== n); } }; window.__tray.push(n); }; window.__mk = mk;
    const reg = { getNotifications: async () => window.__tray.slice(), pushManager: { getSubscription: async () => null }, update: async () => {}, addEventListener() {} }; try { navigator.serviceWorker.getRegistration = async () => reg; } catch (e) {} });
  const cliente = async v => { const T = 'cliente ' + v.n, db = seed(), o = { w: [] }, p = await page(b, { role: 'client', ...v }); p.setDefaultTimeout(15000); await prep(p); await withDb(p.context(), db, o);
    await p.goto(O + '/#oggi'); await p.waitForFunction(() => window.NB && NB.ready && window.REMIND && REMIND.list().length, null, { timeout: 40000 }); await p.waitForTimeout(1500);
    let n = await nums(p); ok(n.nb === 4 && n.top === '4', T + ': numero = 3 promemoria di oggi + 1 avviso, gli scaduti non contano', n);
    await p.click(v.mobile ? '#mobTop [data-mt="notifiche"]' : '#side a[data-k="notifiche"]'); await p.waitForSelector('[data-ros="now"] .roI'); await p.waitForTimeout(1200);
    let A = await rows(p, 'now'); ok(A.length === 3 && A.every(x => x.includes('oggi, ' + lung(day(0)) + ', ore 00:0') || x.toLowerCase().includes('oggi, ' + lung(day(0)) + ', ore 00:0')), T + ': oggi, tre da confermare con giorno e ora', A);
    let S = await rows(p, 'late'); ok(S.length === 3 && await cnt(p, 'late') === 3 && S.filter(x => x.includes('ieri, ' + lung(day(1)))).length === 2 && S.some(x => x.includes(lung(day(2)) + ', ore 19:00')), T + ': scaduti a parte, ognuno col suo giorno e ora', S);
    ok(!(await p.evaluate(() => document.querySelector('[data-ros="late"]').open)) && await p.locator('#cp-notifiche .ntRow').count() === 1, T + ': scaduti chiusi, elenco degli altri avvisi senza promemoria');
    await p.click('[data-ros="late"] summary'); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/promemoria-prima-${v.w}.png`, fullPage: true });
    // riporta il numero in vista e conferma solo quella delle 00:01
    await p.evaluate(d => { window.__mk('/#oggi&rem=1&slot=00:01&day=' + d[0], 0); window.__mk('/#oggi&rem=1&slot=00:00&day=' + d[0], 0); window.__mk('/#oggi&rem=1&slot=19:00', 1); }, [day(0)]);
    await p.evaluate(() => NB.clientUnread(4)); await p.waitForTimeout(700); n = await nums(p); ok(n.nb === 4, T + ': numero di nuovo 4', n);
    o.w.length = 0; await p.locator('[data-ros="now"] .roI', { hasText: '00:01' }).locator('[data-ro="ml"]').click(); await p.waitForTimeout(600);
    A = await rows(p, 'now'); n = await nums(p); ok(A.length === 2 && !A.some(x => /00:01/.test(x)) && await cnt(p, 'now') === 2 && n.nb === 3 && n.tot === 3 && n.top === '3', T + ': OK → via solo quella, numeri subito a 3 dappertutto', { A, n });
    await p.waitForTimeout(3200); const X = s => db.client_reminder_log.find(l => l.reminder_id === 1 && l.day === day(0) && l.slot === s);
    ok(X('00:01').status === 'done' && X('00:01').amount_ml === 250 && X('00:00').status === 'sent' && db.client_reminder_log.filter(l => l.day !== day(0) && l.status === 'done').length === 3, T + ': nel database confermata solo quella', X('00:01'));
    ok(o.w.filter(x => x.t === 'client_reminder_log').length === 1 && !o.w.some(x => x.m === 'DELETE'), T + ': una sola scrittura, nessuna cancellazione', o.w);
    n = await nums(p); ok(n.nb === 3, T + ': numero stabile dopo la rilettura', n);
    const tr = await p.evaluate(() => __tray.map(x => x.data.url)); ok(tr.length === 1 && /slot=00:00/.test(tr[0]), T + ': centro notifiche, resta solo quella ancora da confermare', tr);
    await p.screenshot({ path: `${OUT}/promemoria-dopo-${v.w}.png`, fullPage: true });
    // scaduto di ieri: va nel giorno giusto
    const y = db.client_reminder_log.find(l => l.reminder_id === 1 && l.day === day(1) && l.slot === '19:00'), t0 = await p.evaluate(() => REMIND.tot().ml);
    await p.locator('[data-ros="late"] .roI', { hasText: '19:00' }).first().locator('[data-ro="open"]').click(); await p.waitForSelector('.rmS'); const sh = await p.locator('.rmS').innerText();
    ok(sh.toLowerCase().includes('ieri, ' + lung(day(1)) + ', ore 19:00') && /giorno passato/.test(sh) && !/Rimanda/.test(sh), T + ': finestrella dello scaduto con la sua data', sh); await p.screenshot({ path: `${OUT}/promemoria-finestra-${v.w}.png` });
    await p.click('.rmS [data-ml="500"]'); await p.waitForTimeout(900); ok(await p.evaluate(d => document.body.innerText.includes('per ieri, ' + d), lung(day(1))), T + ': la conferma in alto dice a quale giorno va'); ok(y.status === 'done' && y.amount_ml === 500 && await p.evaluate(() => REMIND.tot().ml) === t0 && await cnt(p, 'late') === 2, T + ': segnato in ieri, il totale di oggi non cambia', y);
    // archivia: resta tutto nello storico
    await p.locator('[data-ros="late"] .roI', { hasText: 'Integratori' }).locator('[data-ro="arch"]').click(); await p.waitForTimeout(900); const z = db.client_reminder_log.find(l => l.reminder_id === 7 && l.day === day(1)); ok(z.archived_at && z.status === 'sent' && await cnt(p, 'late') === 1, T + ': archiviato, stato conservato', z);
    await p.click('[data-ros="hist"] summary'); await p.waitForTimeout(300); let H = await rows(p, 'hist'); ok(H.length === 6 && H.some(x => /Confermato · 250 ml/.test(x)) && H.some(x => /Scaduto, archiviato/.test(x)) && H.some(x => /Saltato/.test(x)) && H.some(x => /Scaduto, non confermato/.test(x)) && H.every(x => /ore \d\d:\d\d/.test(x)), T + ': storico con giorno, ora e stato', H);
    await p.click('[data-ros="hist"] [data-f="ok"]'); await p.waitForTimeout(200); H = await rows(p, 'hist'); ok(H.length === 3 && H.every(x => /Confermato/.test(x)), T + ': storico, filtro Confermati', H);
    for (let i = 0; i < 4 && await p.locator('[data-ro="more"]').count(); i++) { await p.click('[data-ro="more"]'); await p.waitForTimeout(700); } H = await rows(p, 'hist'); ok(H.some(x => /Confermato · 200 ml/.test(x)), T + ': storico, si arriva a 30 giorni prima', H); await p.screenshot({ path: `${OUT}/promemoria-storico-${v.w}.png`, fullPage: true });
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll('.roB button')].filter(x => x.offsetWidth && x.getBoundingClientRect().right > innerWidth + 1).length]); ok(w[0] <= w[1] + 1 && !w[2], T + ': niente fuori dallo schermo', w);
    // ricarica
    await p.reload(); await p.waitForSelector('[data-ros="now"] .roI', { timeout: 40000 }); await p.waitForTimeout(2000); A = await rows(p, 'now'); ok(A.length === 2 && await cnt(p, 'late') === 1, T + ': dopo la ricarica nulla ritorna', A);
    const dup = await p.evaluate(() => { const k = [...document.querySelectorAll('[data-ros="now"] [data-occ],[data-ros="late"] [data-occ]')].map(x => x.dataset.occ); return k.length - new Set(k).size; }); ok(dup === 0, T + ': nessun doppione');
    // secondo dispositivo: risponde là, qui si aggiorna; poi stessa occorrenza riaperta da una notifica vecchia
    Object.assign(X('00:00'), { status: 'done', amount_ml: 250, at: new Date().toISOString() }); db.notifications.find(q => q.ref === `rem:1:${day(0)}:00:00`).read_at = new Date().toISOString();
    await p.evaluate(() => { dispatchEvent(new Event('dc-notif-any')); NB.notifySync(); }); await p.waitForTimeout(1800); A = await rows(p, 'now'); ok(A.length === 1 && /Integratori/.test(A[0]), T + ': risposta su un altro dispositivo, qui sparisce da sola', A);
    await p.evaluate(() => { location.hash = '#oggi&rem=1&slot=00:00'; }); await p.waitForSelector('.rmS'); ok(/Già segnato: 250 ml/.test(await p.locator('.rmS').innerText()), T + ': notifica già risposta riaperta → dice che è già segnata'); await p.click('.rmS [data-cls]');
    // notifica vecchia senza giorno, con un orario che oggi non è ancora arrivato: vale per l'ultimo giorno in cui è partita
    if (new Date().toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }) < '23:59') { db.client_reminder_log.push({ id: 900, reminder_id: 1, user_id: C0, day: day(1), slot: '23:59', status: 'sent', amount_ml: null, at: new Date().toISOString(), archived_at: null, moved_to: null });
      await p.evaluate(() => { location.hash = '#oggi&rem=1&slot=23:59'; }); await p.waitForSelector('.rmS'); await p.click('.rmS [data-ml="250"]'); await p.waitForTimeout(900); ok(db.client_reminder_log.find(l => l.id === 900).status === 'done' && !db.client_reminder_log.some(l => l.day === day(0) && l.slot === '23:59'), T + ': vecchia notifica di ieri sera → segnata ieri, il promemoria di oggi arriva lo stesso'); }
    // rimanda
    await p.evaluate(d => { REMIND.sheet(7, '00:02', d); }, day(0)); await p.waitForSelector('.rmS [data-snz]'); const late = await p.evaluate(() => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Rome' })).getHours() * 60 + new Date().getMinutes() >= 1410);
    if (!late) { await p.click('.rmS [data-snz]'); await p.waitForTimeout(1000); const s7 = db.client_reminder_log.filter(l => l.reminder_id === 7 && l.day === day(0)); ok(s7.length === 2 && s7.some(l => l.status === 'skip' && l.moved_to) && s7.some(l => l.status === 'pending'), T + ': rimandato, l\'orario di partenza si chiude', s7); }
    // server fermo: non sparisce niente
    db.client_reminder_log.push({ id: 901, reminder_id: 1, user_id: C0, day: day(0), slot: '00:03', status: 'sent', amount_ml: null, at: new Date().toISOString(), archived_at: null, moved_to: null }); await p.evaluate(() => { location.hash = '#notifiche'; }); await p.waitForSelector('[data-ros="now"] [data-occ$="00:03"]'); await p.waitForTimeout(800); o.fail = 1; await p.click('[data-ros="now"] [data-occ$="00:03"] [data-ro="ml"]'); await p.waitForTimeout(1500); o.fail = 0;
    ok((await rows(p, 'now')).some(x => /00:03/.test(x) && /Da confermare/.test(x)), T + ': errore del server, il promemoria resta da confermare', await rows(p, 'now'));
    ok(!(p._errs || []).length, T + ': nessun errore JavaScript', p._errs); await p.context().close(); };
  const coach = async v => { const T = 'coach ' + v.n, db = seed(), o = { w: [] }, p = await page(b, { role: 'pro', ...v }); p.setDefaultTimeout(15000); await withDb(p.context(), db, o); db.notifications = [];
    await p.goto(O + '/#clienti'); await p.waitForFunction(() => window.COACHAPP && window.REMOCC && window.DC && DC.prof, null, { timeout: 40000 }); await p.waitForTimeout(3500); await p.evaluate(c => COACHAPP.open(c, 'dia'), C0); await p.waitForSelector('.caRem [data-ros="now"]', { state: 'attached', timeout: 30000 }); await p.waitForTimeout(800);
    ok(await cnt(p, 'now') === 3 && await cnt(p, 'late') === 3, T + ': stessi conteggi del cliente', [await cnt(p, 'now'), await cnt(p, 'late')]);
    ok(await p.locator('.caRem [data-ro]:not([data-ro="f"]):not([data-ro="more"])').count() === 0, T + ': sola lettura');
    await p.click('.caRem [data-ros="hist"] summary'); await p.waitForTimeout(300); const H = await rows(p, 'hist'); ok(H.length === 5 && H.some(x => /Confermato · 330 ml/.test(x)), T + ': storico consultabile', H); await p.locator('.caRem').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/promemoria-coach-${v.w}.png` });
    // il cliente risponde: alla riapertura il coach vede gli stessi numeri
    Object.assign(db.client_reminder_log[0], { status: 'done', amount_ml: 250 }); await p.evaluate(c => COACHAPP.open(c, 'sum'), C0); await p.waitForTimeout(500); await p.evaluate(c => COACHAPP.open(c, 'dia'), C0); await p.waitForTimeout(2000); ok(await cnt(p, 'now') === 2, T + ': dopo l\'OK del cliente il conteggio scende', await cnt(p, 'now'));
    ok(!o.w.some(x => x.t === 'client_reminder_log'), T + ': nessuna scrittura'); const E = (p._errs || []).filter(e => !/postgres_changes/.test(e)); ok(!E.length, T + ': nessun errore JavaScript', E); await p.context().close(); };
  // rete lenta: il numero viene contato prima che remocc.js sia arrivato, gli scaduti devono restare fuori lo stesso
  const lento = async v => { const p = await page(b, { role: 'client', ...v }); await prep(p); await withDb(p.context(), seed(), { w: [] }); await p.route('**/remocc.js*', async r => { await new Promise(f => setTimeout(f, 4000)); r.continue(); });
    await p.goto(O + '/#oggi', { waitUntil: 'commit' }); await p.waitForFunction(() => window.NB && NB.ready && window.REMOCC, null, { timeout: 40000 }); await p.waitForTimeout(500); const n = await nums(p); ok(n.nb === 4, 'cliente ' + v.n + ': rete lenta, gli scaduti non entrano nel numero', n); await p.context().close(); };
  await Promise.all([...V.flatMap(v => [cliente(v), coach(v)]), lento(V[0])]);
  await b.close(); srv.close(); console.log(bad ? `\n${bad} controlli falliti` : '\nTutto OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.stack); process.exit(1); });
