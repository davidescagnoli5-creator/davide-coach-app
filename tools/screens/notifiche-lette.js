// Davide 24/12 (r305, un cliente: 51 sul segnalino e 2 notifiche dentro):
// 1) aprire una notifica la segna davvero letta (anche dopo ricarica), quelle non aperte tengono il puntino rosso;
// 2) toccare la campanella azzera il numero, sempre, anche se si è già in Notifiche;
// 3) il coach vede in Notifiche le attività dei clienti (a mano e da Garmin) e le apre;
// 4) funzione push: avviso al coach anche per le attività automatiche; numero sull'icona uguale a quello dell'app.
// node tools/screens/notifiche-lette.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const ago = h => new Date(Date.now() - h * 36e5).toISOString(); const C0 = '00000000-0000-4000-8000-000000000100';
const SHOT = process.env.SHOT;
// tabella notifications con lettura e scrittura vere (il mock di base non ricorda le modifiche)
async function stateful(p, rows) {
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pmC{display:none!important}'; document.head.appendChild(s); })); // finestra «nuovi piani» dei dati finti
  await p.route(/\/rest\/v1\/notifications/, async r => { const q = new URL(r.request().url()).searchParams; let R = rows.slice();
    for (const [k, v] of q) { let m;
      if (['select', 'order', 'limit', 'columns'].includes(k)) continue;
      if (v === 'is.null') R = R.filter(x => x[k] == null);
      else if ((m = /^eq\.(.*)$/.exec(v))) R = R.filter(x => String(x[k]) === m[1]);
      else if ((m = /^gte?\.(.*)$/.exec(v))) R = R.filter(x => Date.parse(x[k]) >= Date.parse(m[1]));
      else if ((m = /^in\.\((.*)\)$/.exec(v))) R = R.filter(x => m[1].split(',').includes(String(x[k])));
      else if ((m = /^like\.(.*)$/.exec(v))) { const re = new RegExp('^' + m[1].split('%').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'); R = R.filter(x => re.test(x[k])); } }
    if (r.request().method() === 'PATCH') { const b = r.request().postDataJSON(); R.forEach(x => Object.assign(x, b)); return r.fulfill({ status: 200, json: R }); }
    R.sort((a, b) => a.created_at < b.created_at ? 1 : -1); if (q.get('limit')) R = R.slice(0, +q.get('limit'));
    return r.fulfill({ status: 200, json: r.request().method() === 'HEAD' ? undefined : R, headers: { 'content-range': `0-${R.length}/${R.length}`, 'access-control-expose-headers': 'content-range' } }); });
}
const big = p => p.evaluate(() => { const v = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth).map(e => e.textContent).join(); return { nb: NB.pair('notifiche'), dot: v('#mobTop [data-mt="notifiche"] .mtB') + v('#sideTop [data-st="notifiche"] .stB') , small: v('#mobTop [data-mt="notifiche"] .mtS') + v('#sideTop [data-st="notifiche"] .stS') }; });
(async () => { const srv = await serve(9210 + Math.floor(Math.random() * 40)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  /* ---- cliente: 50 avvisi vecchi mai letti + 2 nuovi, soglia di un'apertura precedente ---- */
  const cliente = async () => { const rows = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, user_id: C0, category: 'promemoria', type: 'reminder', title: 'Promemoria acqua', body: 'Bevi un bicchiere', url: '/#oggi&rem=1&slot=11:00', ref: 'r:' + i, created_at: ago(30 + i), read_at: null }));
    rows.push({ id: 101, user_id: C0, category: 'questionari', type: 'form_new', title: 'Davide Scagnoli · 1 nuovo questionario', body: 'Bastano pochi minuti', url: '/#anamnesi?n=form-9', ref: 'form:9', created_at: ago(2), read_at: null }, { id: 102, user_id: C0, category: 'community', type: 'com_post', title: 'Davide Scagnoli · 1 nuovo post in community', body: 'Apri la community', url: '/#community?n=com-3', ref: 'com:3', created_at: ago(1), read_at: null });
    const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await stateful(p, rows);
    await p.addInitScript(([id, at]) => { if (!localStorage.getItem('nbBellSeen:' + id)) localStorage.setItem('nbBellSeen:' + id, JSON.stringify({ at, base: 50, snap: 3, restored: false })); }, [C0, Date.now() - 24 * 36e5]);
    await p.goto(origin + '/#oggi'); await p.waitForTimeout(4500);
    let n = await big(p); ok(n.nb.big === 2 && n.dot === '2', 'cliente: 52 mai lette, 2 arrivate dopo l\'ultima apertura → la campanella segna 2', n);
    ok(rows.every(x => !x.read_at), 'passare dalla Dashboard non segna letto nessun avviso');
    await p.click('#mobTop [data-mt="notifiche"]'); await p.waitForTimeout(2500);
    n = await big(p); ok(n.nb.big === 0 && !n.dot, 'cliente: aperta la campanella il numero sparisce', n);
    const sty = await p.evaluate(() => { const r = document.querySelector('#cp-notifiche .ntRow:not(.rd)'); return r.querySelector('[aria-hidden]').textContent; });
    ok(sty === '🔴', 'cliente: le non aperte tengono il puntino rosso', sty);
    if (SHOT) await p.screenshot({ path: SHOT + '/cliente-telefono.png' });
    rows.push({ id: 103, user_id: C0, category: 'messaggi', type: 'message', title: 'Davide Scagnoli · 1 nuovo messaggio', body: 'Ciao', url: '/#messaggi?n=chat-' + PRO, ref: 'msg:1', created_at: new Date(Date.now() + 1000).toISOString(), read_at: null });
    await p.evaluate(() => NB.notifySync()); await p.waitForTimeout(1500); n = await big(p); ok(n.nb.big === 1, 'cliente: arriva un avviso mentre è in Notifiche → 1', n);
    await p.click('#mobTop [data-mt="notifiche"]'); await p.waitForTimeout(2000); n = await big(p); ok(n.nb.big === 0, 'cliente: ritoccare la campanella azzera di nuovo', n);
    await p.click('[data-cli-notif="102"]'); await p.waitForTimeout(2000);
    ok(rows.find(x => x.id === 102).read_at && !rows.find(x => x.id === 101).read_at, 'cliente: aprire una notifica la salva letta nel database, le altre no');
    await p.goto(origin + '/#notifiche'); await p.reload(); await p.waitForSelector('#cp-notifiche [data-cli-notif="101"]', { timeout: 30000 }); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => [102, 101].map(i => document.querySelector(`#cp-notifiche [data-cli-notif="${i}"]`).closest('.ntRow').classList.contains('rd')));
    ok(st[0] === true && st[1] === false, 'cliente: dopo la ricarica quella aperta è spenta, l\'altra tiene il puntino rosso', st);
    rows.push({ id: 104, user_id: C0, category: 'agenda', type: 'appt', title: 'Davide Scagnoli · 1 nuovo appuntamento', body: 'Domani', url: '/#agenda', ref: 'ap:1', created_at: new Date(Date.now() + 2000).toISOString(), read_at: null });
    await p.waitForTimeout(4500); await p.evaluate(() => { location.hash = '#oggi'; }); await p.waitForTimeout(800); await p.evaluate(() => { location.hash = '#notifiche'; });
    ok(await p.waitForSelector('#cp-notifiche [data-cli-notif="104"]', { timeout: 15000 }).then(() => true, () => false), 'cliente: rientrando compare l\'avviso nuovo, non l\'elenco vecchio salvato');
    ok(!(p._errs || []).length, 'cliente: nessun errore JavaScript', p._errs); await p.context().close(); };
  /* ---- coach ---- */
  const coach = async v => {
    const T = v.mobile ? 'coach telefono' : 'coach computer', bell = v.mobile ? '#mobTop [data-mt="notifiche"]' : '#sideTop [data-st="notifiche"]';
    const mk = (id, a, t, body, h) => ({ id, user_id: PRO, category: 'allenamenti', type: 'activity', title: t, body, url: '/#clienti?n=act-' + a, ref: 'act:' + a, created_at: ago(h), read_at: null });
    const rows = [mk(1, 1543, 'Anna Prova · 1 attività: Giro del lago in MTB', '2 h 58 min · 41,2 km · FC media 121 · da Garmin', .2), mk(2, 1485, 'Aldo Prova · Cyclette', '36 min · 272 kcal · 15,62 km · 26 km/h', .5)];
    const p = await page(b, Object.assign({ role: 'pro', extra: () => ({ activities: [{ id: 1543, client_id: C0, day: ago(0).slice(0, 10), type: 'mtb', name: 'Giro del lago in MTB', min: 178, km: 41.2, source: 'garmin', hidden: false }], mini_events: [{ id: 'e1', user_id: C0, pro_id: PRO, kind: 'in', at: new Date().toISOString(), meta: { dev: 'iPhone' } }] }) }, v)); await stateful(p, rows);
    await p.goto(origin + '/#dashboard'); await p.waitForTimeout(9000);
    let n = await big(p); const act = await p.evaluate(() => NB.actUnread()); ok(act === 2 && n.nb.big >= 2 && +n.dot > 0, T + ': le attività contano nel numero', { n, act });
    await p.click(bell); await p.waitForTimeout(2500);
    n = await big(p); ok(n.nb.big === 0 && !n.dot && !n.small, T + ': toccata la campanella non resta nessun numero in alto', n);
    const L = await p.evaluate(() => [...document.querySelectorAll('#cp-notifiche .ntRow')].filter(r => /(Anna|Aldo) Prova/.test(r.textContent)).map(r => ({ un: !r.classList.contains('rd'), dot: getComputedStyle(r.querySelector('.ntDot')).backgroundColor, t: r.innerText })));
    ok(L.length === 2 && L.every(x => x.un && x.dot === 'rgb(229, 57, 53)') && /da Garmin/.test(L[0].t) && !/1 attività/.test(L[0].t) && /Aldo Prova · Cyclette · 36 min · 272 kcal/.test(L[1].t), T + ': attività da Garmin e a mano in elenco, col puntino rosso perché non aperte', L);
    if (SHOT) await p.screenshot({ path: `${SHOT}/coach-${v.mobile ? 'telefono' : 'computer'}.png` });
    await p.locator('#cp-notifiche .ntRow', { hasText: 'Giro del lago' }).click(); await p.waitForTimeout(3500);
    const o = await p.evaluate(() => ({ h: location.hash, t: ((document.querySelector('[data-atvc]') || {}).dataset || {}).atvc || '', ov: [...document.querySelectorAll('body > div')].filter(e => getComputedStyle(e).position === 'fixed' && /Giro del lago/.test(e.innerText)).map(e => e.className + '|' + e.innerText.slice(0, 120)), un: NB.actUnread() }));
    ok(o.t === C0, T + ': toccandola si apre la scheda Attività di quel cliente', o); ok(o.ov.length === 1, T + ': e sopra il dettaglio di quella attività', o);
    ok(rows[0].read_at && !rows[1].read_at && o.un === 1, T + ': solo quella aperta è letta');
    await p.goto(origin + '/#notifiche'); await p.reload(); await p.waitForTimeout(9000);
    const R = await p.evaluate(() => [...document.querySelectorAll('#cp-notifiche .ntRow')].filter(r => /(Anna|Aldo) Prova/.test(r.textContent)).map(r => r.classList.contains('rd')));
    ok(R[0] === true && R[1] === false, T + ': dopo la ricarica aperta «Vista», non aperta col puntino rosso', R);
    n = await big(p); ok(n.nb.big === 0, T + ': ricaricando dentro Notifiche il numero non ricompare', n);
    const errs = (p._errs || []).filter(e => !/postgres_changes/.test(e)); ok(!errs.length, T + ': nessun errore JavaScript', errs); await p.context().close(); };
  await Promise.all([cliente(), coach({ w: 390, h: 844, mobile: true }), coach({ w: 1440, h: 900 })]);
  await b.close(); srv.close();
  /* ---- funzione push: eseguita davvero, con database e invio finti ---- */
  const DB = {}, sent = []; let handler = null;
  const from = t => { let R = (DB[t] = DB[t] || []).slice(), up = null, single = false, cnt = false; const f = g => { R = R.filter(g); return api; };
    const api = { select: (c, o) => { if (o && o.count) cnt = true; return api; }, eq: (k, v) => f(x => x[k] === v), not: k => f(x => k !== 'data->weight' || (x.data && x.data.weight != null)), neq: (k, v) => f(x => x[k] !== v), lt: (k, v) => f(x => x[k] < v), gt: (k, v) => f(x => Date.parse(x[k]) > Date.parse(v)), gte: () => api, is: (k, v) => f(x => (x[k] == null) === (v === null)), in: (k, v) => f(x => v.includes(x[k])), order: () => api, limit: () => api, maybeSingle: () => { single = true; return api; },
      insert: x => { if (t === 'push_log' && DB[t].some(y => y.k === x.k)) up = { error: { message: 'dup' } }; else DB[t].push(x); return api; }, update: () => api, delete: () => api,
      upsert: (x, o) => { const A = [].concat(x), key = t === 'notifications' ? y => y.user_id + y.ref : y => y.user_id; const N = A.filter(y => { const old = DB[t].find(z => key(z) === key(y)); if (old) { if (!(o && o.ignoreDuplicates)) Object.assign(old, y); return false; } DB[t].push(Object.assign({ created_at: new Date().toISOString(), read_at: null }, y)); return true; }); R = N; return api; },
      then: (a, b2) => Promise.resolve(up || { data: single ? R[0] || null : R, count: cnt ? R.length : null, error: null }).then(a, b2) }; return api; };
  const src = fs.readFileSync(path.join(__dirname, '../../supabase/functions/push/index.ts'), 'utf8').replace(/^import .*$/gm, '');
  const js = require('module').stripTypeScriptTypes(src);
  new Function('createClient', 'webpush', 'Deno', js)(() => ({ from, auth: {} }), { setVapidDetails() {}, sendNotification: async (s, d) => sent.push([s.endpoint, JSON.parse(d)]) }, { env: { get: k => /^VAPID/.test(k) ? 'x' : 'http://x' }, serve: h => { handler = h; } });
  const ev = async (t, row) => { (DB[t] = DB[t] || []).push(row); return (await handler(new Request('http://x', { method: 'POST', body: JSON.stringify({ t, op: 'INSERT', id: row.id }) }))).json(); };
  DB.profiles = [{ id: 'pro', role: 'pro', name: 'Davide Scagnoli', prefs: {} }, { id: 'cli', role: 'client', pro_id: 'pro', name: 'Mario Prova', prefs: { notify: { bellSeen: { at: Date.now() - 36e5, base: 49, restored: false } } } }];
  DB.push_subs = [{ id: 1, user_id: 'pro', kind: 'web', endpoint: 'tel-pro' }, { id: 2, user_id: 'cli', kind: 'web', endpoint: 'tel-cli' }]; DB.push_state = [{ user_id: 'pro', unread: 4 }];
  DB.notifications = Array.from({ length: 49 }, (_, i) => ({ user_id: 'cli', ref: 'v' + i, read_at: null, created_at: ago(5 + i) })).concat({ user_id: 'cli', ref: 'n1', read_at: null, created_at: ago(.5) });
  const A = (id, o) => Object.assign({ id, client_id: 'cli', day: ago(0).slice(0, 10), start_at: ago(3), type: 'mtb', name: 'Giro del lago in MTB', min: 178, km: 41.2, source: 'garmin', hidden: false, updated_at: 'u' + id }, o);
  await ev('activities', A(1)); let l = sent[sent.length - 1];
  ok(sent.length === 1 && l[0] === 'tel-pro' && l[1].title === 'Mario Prova · Mountain bike: Giro del lago in MTB' && /da Garmin/.test(l[1].body), 'push: attività da Garmin → avviso al coach con i dati', sent);
  ok(l && l[1].badge === 5 && l[1].url === '/#clienti?n=act-1', 'push coach: numero sull\'icona = totale dell\'app + 1', l);
  await ev('activities', A(2, { source: 'manual', type: 'corsa', name: 'Corsa', min: 30 })); ok(sent.length === 2 && !/ da /.test(sent[1][1].body), 'push: attività segnata a mano → avviso al coach');
  await ev('activities', A(3, { source: 'phone', min: 180 })); ok(sent.length === 2, 'push: stessa attività anche dal telefono → nessun doppione');
  await ev('activities', A(4, { day: ago(240).slice(0, 10), start_at: ago(240), min: 50 })); ok(sent.length === 2, 'push: storico scaricato al primo collegamento → nessuna raffica');
  /* titolo e dati per tipo (Davide 24/12): nome, cognome, tipo e nome dell'attività; sotto durata, calorie e il dato di quel tipo */
  DB.health_days = [{ client_id: 'cli', day: '2026-12-20', data: { weight: 80 } }];
  const T = [
    [{ type: 'corsa', name: 'Reggio Emilia Running', min: 55, km: 10, kcal: 640, elev_m: 42.4, avg_hr: 151, max_hr: 172 }, 'Corsa: Reggio Emilia Running', '55 min · 640 kcal · 10 km · 5:30/km · dislivello 42 m · FC media 151 (max 172) · da Garmin'],
    [{ type: 'ebike', name: '', min: 98, km: 30, kcal: null, extra: { kcalEst: 542 }, source: 'manual' }, 'Bici elettrica', '1 h 38 min · 542 kcal (stima) · 30 km · 18,4 km/h'],
    [{ type: 'camminata', name: 'walking', min: 30, km: null, kcal: 98, source: 'oura', intensity: 5 }, 'Camminata', '30 min · 98 kcal · intensità 5/10 · da Oura'],
    [{ type: 'forza', name: 'STRENGTH_TRAINING', min: 90, km: null, source: 'phone' }, 'Pesi / forza', '1 h 30 min · 600 kcal (stima) · da telefono'],
    [{ type: 'nuoto', name: 'Nuoto', min: 40, km: 1.5, kcal: 400, qty: 60, qty_unit: 'vasche', source: 'manual' }, 'Nuoto in piscina', '40 min · 400 kcal · 1500 m · 2:40/100 m · 60 vasche'],
    [{ type: 'altro', name: 'Slackline', min: 20, km: null, kcal: 90, source: 'manual' }, 'Slackline', '20 min · 90 kcal'],
    [{ type: 'altro', name: 'OTHER', min: 28, km: null, source: 'phone' }, 'Altra attività', '28 min · da telefono'],
    [{ type: 'altro', name: 'Attività rilevata', min: 35, km: null, avg_hr: 84, max_hr: 91, source: 'oura', extra: { det: true } }, 'Attività rilevata, tipo da confermare', null]];
  for (const [i, [o, t, d]] of T.entries()) { await ev('activities', A(20 + i, o)); l = sent[sent.length - 1][1]; const at = new Date(ago(3)).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
    ok(l.url === '/#clienti?n=act-' + (20 + i) && l.title === 'Mario Prova · ' + t && l.body === (d || `35 min · 93 kcal (stima) · dalle ${at} · FC media 84 (max 91) · da Oura`), 'push: ' + t, l); }
  DB.health_days = []; await ev('activities', A(40, { type: 'yoga', name: 'Yoga', km: null, min: 50, source: 'manual' })); l = sent[sent.length - 1][1]; ok(l.body === '50 min', 'push: senza un peso conosciuto nessuna caloria inventata', l);
  const cat = x => [...x.matchAll(/(?:\['([a-z_]+)', |\b([a-z_]+): \[)'([^']+)', (?:\d, '[^']*', )?([\d.]+)/g)].map(m => [m[1] || m[2], m[3], +m[4]].join('|')).filter(x => !/^altro/.test(x)).sort().join();
  const web = fs.readFileSync(path.join(__dirname, '../../web/activity.js'), 'utf8'), wc = cat(web.slice(web.indexOf('const RAW = ['), web.indexOf('const T = {}'))), pc = cat(src.slice(src.indexOf('const ACT:'), src.indexOf('const isDet')));
  ok(wc.length > 500 && wc === pc, 'push: stessi tipi di attività del catalogo dell\'app', [wc.length, pc.length]);
  await ev('messages', { id: 9, sender: 'pro', client_id: 'cli', pro_id: 'pro', body: 'Ciao', kind: 'text' }); l = sent[sent.length - 1];
  ok(l[0] === 'tel-cli' && l[1].badge === 2, 'push cliente: 51 mai lette ma 2 dopo l\'ultima apertura → icona 2, non 51', l);
  console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR eccezione ' + e.stack); process.exit(1); });
