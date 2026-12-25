// Davide 25/12: rispondere e reagire dalla notifica, e leggere sempre cosa è stato scritto.
// Parte 1 (server): funzioni push e notify eseguite davvero, con database e invii finti. Parte 2: service worker. Parte 3: app.
// node tools/screens/push-rispondi.js   (SHOT=cartella per le schermate)
const { load } = require('./edgemock'); const fs = require('fs'), path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 900) : '')); if (!c) fail++; };
const SA = JSON.stringify({ project_id: 'p', client_email: 'e', private_key: Buffer.from('x').toString('base64') }), ago = s => new Date(Date.now() - s * 1000).toISOString();
const base = () => ({ push_cfg: [{ k: 'fcm_sa', v: SA }, { k: 'admin_id', v: 'pro' }, { k: 'notify_key', v: 'K' }],
  profiles: [{ id: 'pro', role: 'pro', name: 'Davide Scagnoli', prefs: {} }, { id: 'cli', role: 'client', pro_id: 'pro', name: 'Mario Prova', prefs: {} }],
  push_subs: [{ id: 1, user_id: 'pro', kind: 'fcm', endpoint: 'nuova', ua: 'android-app/21' }, { id: 2, user_id: 'pro', kind: 'fcm', endpoint: 'vecchia', ua: 'android-app' }, { id: 3, user_id: 'pro', kind: 'web', endpoint: 'pc' }, { id: 4, user_id: 'cli', kind: 'web', endpoint: 'iphone' }] });
exports.server = async () => {
  let DB = base(), E = load('supabase/functions/push/index.ts', DB), of = e => E.sent.filter(x => x.to === e).pop();
  const ev = async (t, row, op) => { (DB[t] = DB[t] || []).push(row); E.sent.length = 0; return E.call({ t, op: op || 'INSERT', id: row.id }); };
  const msg = (id, body, o) => Object.assign({ id, client_id: 'cli', pro_id: 'pro', sender: 'cli', kind: 'text', body, read_at: null, created_at: ago(60 - id) }, o);
  await ev('messages', msg(1, 'Ciao, posso spostare **la seduta** a domani?'));
  let n = of('nuova').fcm, v = of('vecchia').fcm, w = of('pc').web;
  ok(v.notification.body === 'Ciao, posso spostare la seduta a domani?' && /Mario Prova/.test(v.notification.title), 'app di adesso: nella notifica si legge il messaggio', v);
  ok(!n.notification && n.data.mq === '1' && n.data.message === v.notification.body && /^1{8}/.test(n.data.tok) && n.data.who === 'Mario Prova', 'app nuova: messaggio con i dati per rispondere', n);
  ok(JSON.parse(n.data.fra).includes('Sì, va bene') && JSON.parse(n.data.emo).length === 5, 'a una domanda propone risposte da domanda', n.data.fra);
  ok(w.q && w.q.tok && w.body === v.notification.body && w.q.tok === n.data.tok, 'computer: testo e risposta rapida', w);
  ok(DB.push_actions.length === 1 && DB.push_actions[0].user_id === 'pro' && DB.push_actions[0].ref === 'msg-1' && DB.push_actions[0].nref === 'msg:1', 'un codice solo, legato a chi riceve e a quel messaggio');
  await ev('messages', msg(2, '', { kind: 'audio', duration: 65, transcript: 'ti racconto la gara' })); await ev('messages', msg(3, 'guarda', { kind: 'file', file_type: 'image/jpeg', file_name: 'IMG_1.jpg' }));
  v = of('vecchia').fcm; n = of('nuova').fcm;
  ok(/3 nuovi messaggi/.test(v.notification.title) && /spostare/.test(v.notification.body) && /🎤 Vocale · ti racconto la gara/.test(v.notification.body) && /📷 Foto · guarda/.test(v.notification.body), 'più messaggi di seguito: si leggono tutti, vocali e foto compresi', v.notification);
  ok(JSON.parse(n.data.msgs).length === 3 && JSON.parse(n.data.msgs)[0].at, 'app nuova: riceve la conversazione non letta', n.data.msgs);
  DB.messages.forEach(x => x.read_at = ago(1)); await ev('messages', msg(4, '', { kind: 'file', file_type: 'video/mp4', file_name: 'x.mp4' }));
  ok(of('vecchia').fcm.notification.body === '🎬 Video' && /1 nuovo messaggio/.test(of('vecchia').fcm.notification.title), 'quelli già letti non tornano, video con la sua etichetta', of('vecchia').fcm.notification);
  // attività e allenamenti: frasi sui dati veri
  await ev('activities', { id: 9, client_id: 'cli', day: ago(0).slice(0, 10), type: 'mtb', name: 'Giro del lago', min: 178, km: 41.2, kcal: 900, source: 'manual' });
  n = of('nuova').fcm.data; let a = DB.push_actions.slice(-1)[0];
  ok(JSON.parse(n.fra)[0] === '41,2 km: grande Mario!' && /cena completa/.test(n.fra) && a.kind === 'att' && a.ref === 'act-9' && a.label === 'Mountain bike: Giro del lago', 'attività: frasi con i chilometri veri e citazione', { n, a });
  await ev('workout_logs', { id: 5, client_id: 'cli', pro_id: 'pro', name: 'Programma · Upper A', feeling: 4, data: [{ name: 'Panca', sets: [{ done: 1 }, { done: 1 }] }] });
  n = of('nuova').fcm.data; ok(JSON.parse(n.fra)[0] === 'Tutte le 2 serie fatte, grande Mario!' && DB.push_actions.slice(-1)[0].label === 'Allenamento «Upper A»', 'allenamento: frasi sulle serie fatte', n.fra);
  await ev('workout_logs', { id: 6, client_id: 'cli', pro_id: 'pro', name: 'Lower', feeling: 1, note: 'dolore al ginocchio', data: [] });
  n = of('nuova').fcm.data; ok(/da 1 a 10/.test(n.fra) && !/grande/.test(n.fra) && !/🔥/.test(n.emo), 'segnalazione di dolore: niente festeggiamenti', n);
  await ev('food_diary', { id: 7, client_id: 'cli', pro_id: 'pro', day: '2026-12-25', meal: 'Pranzo', name: 'Riso', kcal: 300 }); ok(DB.push_actions.slice(-1)[0].ref === 'fd-cli-2026-12-25' && /Pranzo/.test(DB.push_actions.slice(-1)[0].label), 'pasto del diario: si può reagire');
  // la persona legge a cosa si riferisce la risposta, e può rispondere a sua volta
  await ev('messages', msg(20, '🔥', { sender: 'pro', file_type: 're/act-9', file_name: 'Mountain bike: Giro del lago' }));
  w = of('iphone').web; ok(w.body === '🔥 ↪ Mountain bike: Giro del lago' && w.q.tok && w.q.fra.includes('Ok, grazie!'), 'il cliente legge la reazione con l\'attività a cui si riferisce', w);
  await ev('exercise_notes', { id: 3, client_id: 'cli', pro_id: 'pro', exercise_id: 1, sender: 'pro', body: 'Scala 5 kg' }); ok(of('iphone').web.body === 'Scala 5 kg' && DB.push_actions.slice(-1)[0].kind === 'en', 'risposta del coach su un esercizio: arriva al cliente col testo');
  let r = await ev('exercise_notes', { id: 4, client_id: 'cli', pro_id: 'pro', exercise_id: 1, sender: 'pro', body: '[correzione archiviata]' }); ok(r.skip && !E.sent.length, 'i segni interni non diventano notifiche');
  // scelte personali
  DB.profiles[0].prefs = { quick: { emo: ['🚀', '👊'], att: ['Bravissimo {nome}, sei un treno'], msg: ['Ti chiamo io'] } };
  await ev('activities', { id: 10, client_id: 'cli', day: ago(0).slice(0, 10), type: 'yoga', min: 30, source: 'manual' }); n = of('nuova').fcm.data;
  ok(JSON.parse(n.emo).join() === '🚀,👊' && JSON.parse(n.fra)[0] === 'Bravissimo Mario, sei un treno', 'emoji e frasi scelte da te vengono prima', n);
  DB.profiles[0].prefs = { pushDetail: false }; DB.messages.forEach(x => x.read_at = ago(1)); await ev('messages', msg(30, 'segreto')); await ev('messages', msg(31, 'altro segreto'));
  ok(!/segreto/.test(JSON.stringify(E.sent)), 'chi ha spento il contenuto nelle notifiche non lo riceve', E.sent); DB.profiles[0].prefs = { quick: { off: true } };
  await ev('messages', msg(32, 'ciao')); ok(!of('nuova').fcm.data.tok && of('nuova').fcm.notification && !of('pc').web.q, 'risposte rapide spente: notifica di sempre');
  DB.profiles[0].prefs = {}; await ev('messages', msg(33, 'x'.repeat(4000))); await ev('messages', msg(34, 'à'.repeat(4000))); ok(E.sent.every(x => Buffer.byteLength(JSON.stringify(x.web || x.fcm.data || {})) < 3600), 'messaggi lunghissimi: la notifica resta sotto il limite di 4 KB', E.sent.map(x => Buffer.byteLength(JSON.stringify(x))));
  // senza lo step 75 tutto funziona come adesso
  DB = base(); E = load('supabase/functions/push/index.ts', DB, { missing: ['push_actions'] }); await ev('messages', msg(1, 'ciao')); ok(of('nuova').fcm.notification.body === 'ciao' && of('pc').web.body === 'ciao' && !of('pc').web.q, 'senza lo step 75 parte la notifica di sempre, col testo');
  // il doppione vuoto delle 17:55
  DB = Object.assign(base(), { notify_state: [{ user_id: 'pro', primed: true, ev_since: ago(600), updated_at: ago(600) }], messages: [msg(1, 'ciao')], workout_logs: [{ id: 1, client_id: 'cli', pro_id: 'pro', done_at: ago(60), created_at: ago(60) }], form_assign: [{ id: 7, client_id: 'cli', pro_id: 'pro', status: 'done', done_at: ago(60) }], notifications: [{ user_id: 'pro', ref: 'formdone:7' }] });
  E = load('supabase/functions/notify/index.ts', DB, { signals: true }); r = await E.call({ action: 'tick' }, { 'x-notify-key': 'K' }); ok(r.ok && !E.sent.length, 'il giro ogni 10 minuti non rimanda messaggi e allenamenti già notificati', [r, E.sent]);
  DB.notifications = []; DB.notify_state[0].ev_since = ago(600); DB.form_assign[0].done_at = ago(30); DB.notify_state[0].updated_at = ago(5); E.sent.length = 0; await E.call({ action: 'tick' }, { 'x-notify-key': 'K' }); ok(E.sent.length === 3 && /questionario compilato/.test(JSON.stringify(E.sent[0])), 'un questionario mai notificato invece parte', E.sent);
};
// Parte 2: il service worker vero, con le notifiche del browser finte
exports.sw = async () => {
  const vm = require('vm'), src = fs.readFileSync(path.join(__dirname, '../../web/sw.js'), 'utf8'), Q = { tok: 'T1', k: 'att', emo: ['🔥', '👍'], fra: ['Grande'] };
  const mk = ({ max = 2, noText, net = [{ ok: true }], clients = [] } = {}) => { const H = {}, S = { shown: [], req: [], opened: [], cache: {}, closed: 0 };
    const self = { location: { origin: 'https://m.test' }, navigator: {}, crypto: require('crypto').webcrypto, addEventListener: (n, f) => { H[n] = f; }, skipWaiting() {}, clients: { matchAll: async () => clients, openWindow: async u => { S.opened.push(u); } },
      registration: { showNotification: async (t, o) => { if (noText && (o.actions || []).some(a => a.type === 'text')) throw new TypeError('type'); S.shown.push({ title: t, ...o }); }, getNotifications: async () => S.shown.filter(x => x.title === 'Inviato').map(x => ({ title: x.title, close() { S.closed++; } })) } };
    if (max != null) self.Notification = { maxActions: max };
    const ctx = { self, Notification: self.Notification, URL, Request: class { constructor(u) { this.url = u; } }, Response, console, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 5)), clearTimeout, AbortController,
      caches: { open: async () => ({ put: async (k, r) => { S.cache[k] = await r.text(); }, match: async () => null }), keys: async () => [], delete: async () => {} },
      fetch: async (u, o) => { S.req.push({ u, h: o.headers, b: JSON.parse(o.body) }); const r = net[Math.min(S.req.length, net.length) - 1]; if (r === 'giù') throw new TypeError('rete'); return { ok: true, status: 200, json: async () => r }; } };
    vm.runInNewContext(src, ctx);
    S.fire = async (n, e) => { const W = []; H[n]({ waitUntil: p => W.push(p), ...e }); await Promise.all(W); };
    S.push = d => S.fire('push', { data: { json: () => d } }); S.click = (action, reply, i) => { const x = S.shown[i == null ? S.shown.length - 1 : i]; return S.fire('notificationclick', { action, reply, notification: { data: x.data, close() {} } }); }; return S; };
  const N = { title: 'Mario Prova · Attività', body: '41,2 km', url: '/#clienti?n=act-9', tag: 'act-9', q: Q };
  let s = mk(); await s.push(N); let a = s.shown[0].actions; ok(a.length === 2 && a[0].type === 'text' && a[0].title === 'Rispondi' && a[1].title === 'Manda 🔥', 'computer: «Rispondi» con campo di testo e reazione con un tocco', a); ok(!s.req.length, 'all\'arrivo della notifica non parte nessun messaggio');
  await s.click('r', '  Bravo Mario!  '); ok(s.req.length === 1 && s.req[0].b.p_tok === 'T1' && s.req[0].b.p_text === 'Bravo Mario!' && s.req[0].b.p_key && !s.req[0].h.authorization && !s.opened.length, 'scrivi e invii dalla finestrella, l\'app non si apre', s.req); ok(s.shown[1].title === 'Inviato' && s.shown[1].silent && s.closed, 'conferma «Inviato» che sparisce da sola', s.shown[1]);
  s = mk(); await s.push(N); await s.click('e'); ok(s.req[0].b.p_text === '🔥', 'reazione con un tocco');
  s = mk(); await s.push(N); await s.click(''); ok(!s.req.length && /act-9/.test(s.opened[0]) && JSON.parse(s.cache['/dc-quick']).q.tok === 'T1', 'toccare la notifica apre solo l\'elemento, con la barra pronta');
  s = mk(); await s.push(N); await s.click('r', undefined); ok(!s.req.length && s.opened.length === 1, 'browser senza campo di testo: apre l\'app sulla barra');
  s = mk({ noText: true }); await s.push(N); ok(s.shown.length === 1 && s.shown[0].actions.every(x => !x.type), 'dove il campo di testo non è ammesso la notifica arriva lo stesso');
  for (const max of [null, 0]) { s = mk({ max }); await s.push(N); ok(s.shown.length === 1 && !s.shown[0].actions, 'iPhone e browser senza tasti: notifica di sempre'); }
  s = mk({ max: 1 }); await s.push(N); ok(s.shown[0].actions.length === 1, 'un solo tasto dove ne entra uno');
  s = mk({ net: ['giù', 'giù', 'giù', { ok: true }] }); await s.push(N); await s.click('r', 'testo lungo'); a = s.shown[1]; ok(/connessione/.test(a.title) && a.body === 'testo lungo' && a.actions[0].title === 'Riprova' && new Set(s.req.map(r => r.b.p_key)).size === 1, 'senza rete: tre tentativi con la stessa chiave, il testo resta nella notifica', a);
  await s.click('again'); ok(s.req[3].b.p_text === 'testo lungo' && s.req[3].b.p_key === s.req[0].b.p_key && s.shown[2].title === 'Inviato', '«Riprova» rimanda lo stesso testo, mai due volte');
  s = mk({ net: [{ ok: false, err: 'scaduto' }] }); await s.push(N); await s.click('r', 'ciao'); ok(/apri l'app/.test(s.shown[1].title) && s.shown[1].body === 'ciao' && !s.shown[1].actions, 'codice scaduto: lo dice e non perde il testo');
  s = mk(); await s.push({ title: 'x', body: 'y', url: '/#oggi' }); ok(!s.shown[0].actions, 'notifiche senza risposta: nessun tasto');
};
// Parte 3: dentro l'app. Barra (iPhone), citazione in chat, scelte personali
exports.app = async () => {
  const { serve, page, PRO } = require('./mock'), { chromium } = require('playwright'), CL0 = '00000000-0000-4000-8000-000000000100', OUT = process.env.SHOT || path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(9300 + Math.floor(Math.random() * 90)), origin = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  const M = [{ id: 1, client_id: CL0, pro_id: PRO, sender: CL0, kind: 'text', body: 'Finito il giro, 41 km!', created_at: ago(900), read_at: ago(800) }, { id: 2, client_id: CL0, pro_id: PRO, sender: PRO, kind: 'text', body: '41,2 km: grande Giulia!', file_type: 're/act-9', file_name: 'Mountain bike: Giro del lago', created_at: ago(600), read_at: ago(500) }];
  const people = () => { const c = { id: CL0, role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: {}, created_at: ago(9e6), active: true, info: {} }, p = { id: PRO, role: 'pro', name: 'Marco Conti', coach_code: 'E189C1', created_at: ago(9e7), prefs: {} }; return { c, p }; };
  const open = async (role, w, hash) => { const mob = w < 700, P = people(), p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ profiles: role === 'pro' ? [P.p, P.c] : [P.c, P.p], messages: M.slice().reverse(), activities: [{ id: 9, client_id: CL0, day: ago(0).slice(0, 10), type: 'mtb', name: 'Giro del lago', min: 178, km: 41.2, kcal: 900, source: 'manual', created_at: ago(1000) }] }) });
    p.setDefaultTimeout(12000); const S = { rpc: [], prefs: [], ans: { ok: true } };
    await p.route(/rpc\/push_reply/, r => { S.rpc.push(JSON.parse(r.request().postData())); return S.ans === 'giù' ? r.abort() : r.fulfill({ json: S.ans }); });
    await p.route(/rest\/v1\/profiles/, r => { if (r.request().method() === 'GET') return r.fallback(); S.prefs.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204, body: '' }); });
    await p.route(/rest\/v1\/messages.*file_type=like/, r => r.fulfill({ json: [] })); // il server vero filtra solo i messaggi dei piani
    await p.goto(`${origin}/#${hash}`); await p.waitForFunction(() => window.DC && DC.me && DC.prof && window.QUICKREPLY); return [p, S]; };
  const drop = (p, q, x) => p.evaluate(async ([q, x]) => { await (await caches.open('dc-quick')).put('/dc-quick', new Response(JSON.stringify({ q, title: x.title, body: x.body, at: x.at || Date.now() }))); await QUICKREPLY.check(); }, [q, x]);
  const qa = { tok: 'T9', k: 'att', emo: ['👍', '💪', '🔥', '👏', '❤️'], fra: ['41,2 km: grande Giulia!', 'Bella tosta: oggi bevi di più e cena completa', 'Come erano le gambe?'] };
  const go = async (n, f) => { try { await f(); } catch (e) { ok(false, n + ': ' + String(e.message || e).split('\n').slice(0, 3).join(' ')); } };
  await Promise.all([390, 1440].map(w => go('barra ' + w, async () => { const [p, S] = await open('pro', w, 'dashboard'), T = w + ' '; await p.waitForTimeout(1500);
    await drop(p, qa, { title: 'Giulia Rossi · Attività', body: 'Giro del lago | Mountain bike · 2 h 58 min · 41,2 km · 900 kcal' }); await p.waitForSelector('.qrB'); await p.waitForTimeout(600);
    const g = await p.evaluate(() => { const r = document.querySelector('.qrB').getBoundingClientRect(), t = document.querySelector('#tabs'), tr = t && t.getBoundingClientRect(), e = document.querySelector('.qrE button').getBoundingClientRect(), x = document.querySelector('.qrB [data-x]').getBoundingClientRect(); return { in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, tabs: !tr || !tr.height || tr.top < innerHeight / 2 || r.bottom <= tr.top, top: [e, x].every(z => document.elementFromPoint(z.left + 18, z.top + 18).closest('.qrB')), h: e.height }; });
    ok(g.in && g.tabs && g.top && g.h >= 42, T + 'barra visibile, tutta nello schermo e sopra la barra in basso', g); await p.screenshot({ path: `${OUT}/risposta-barra-${w}.png` });
    ok(!S.rpc.length, T + 'aprire la barra non manda niente'); S.ans = 'giù'; await p.fill('.qrF input', 'Brava, com\'è andata la salita?'); await p.click('.qrF .btn'); await p.waitForSelector('.qrM.bad'); ok(await p.inputValue('.qrF input') !== '', T + 'senza rete il testo resta lì');
    S.ans = { ok: true }; await p.click('.qrF .btn'); await p.waitForFunction(() => /Inviato/.test((document.querySelector('.qrM') || {}).textContent || '')); ok(S.rpc.length === 2 && S.rpc[0].p_key === S.rpc[1].p_key && S.rpc[1].p_tok === 'T9', T + 'riprovando parte una volta sola', S.rpc); await p.waitForSelector('.qrB', { state: 'detached' });
    await drop(p, qa, { title: 'x', body: '' }); await p.click('.qrE button >> nth=2'); await p.waitForTimeout(300); ok(S.rpc[2].p_text === '🔥', T + 'emoji con un tocco');
    await p.waitForSelector('.qrB', { state: 'detached' }); await drop(p, qa, { title: 'x', body: '', at: Date.now() - 6 * 60000 }); ok(!await p.locator('.qrB').count(), T + 'una notifica vecchia non fa comparire la barra'); ok(!p._errs, T + 'nessun errore', p._errs); await p.close(); })));
  await Promise.all([['pro', 390], ['pro', 1440], ['client', 390], ['client', 1440]].map(([role, w]) => go('chat ' + role + w, async () => { const [p] = await open(role, w, 'oggi'), T = `${role} ${w} `;
    await p.evaluate(id => chatOpen(id), role === 'pro' ? CL0 : PRO); await p.waitForSelector('#chMs .mlkQ'); const t = await p.locator('#chMs .ch-m', { has: p.locator('.mlkQ') }).innerText(); ok(/Mountain bike: Giro del lago[^]*41,2 km: grande/.test(t) && await p.locator('.mlkQ').count() === 1, T + 'in chat si legge a quale attività si riferisce', t); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/risposta-chat-${role}-${w}.png` });
    if (role === 'client') await drop(p, { tok: 'T2', k: 'msg', emo: ['👍'], fra: ['Ok, grazie!'] }, { title: 'Marco', body: 'ciao' }); if (role === 'client') { await p.waitForTimeout(500); const g = await p.evaluate(() => ({ a: document.querySelector('.qrB').getBoundingClientRect().bottom, b: document.querySelector('.ch-in').getBoundingClientRect().top })); ok(g.a <= g.b, T + 'in chat la barra non copre la riga per scrivere', g); await p.click('.qrB [data-x]'); }
    await p.click('.mlkQ'); await p.waitForTimeout(2500); const d = await p.evaluate(() => ({ h: location.hash, t: /13,9 km\/h/.test(document.body.innerText) })); ok(d.t && (role === 'pro' ? /^#clienti/.test(d.h) : d.h === '#attivita'), T + 'toccandola si apre l\'attività', d); await p.screenshot({ path: `${OUT}/risposta-apre-${role}-${w}.png` }); ok(!p._errs, T + 'nessun errore', p._errs); await p.close(); })));
  await go('scelte', async () => { const [p, S] = await open('pro', 390, 'dashboard'); await p.context().grantPermissions(['notifications'], { origin }); await p.evaluate(() => { window.__NATIVE_APP = { push: 1 }; window.ReactNativeWebView = { postMessage() {} }; DCPUSH.open(); }); await p.waitForSelector('#pshQk'); await p.click('#pshQk summary'); await p.fill('[data-pq="emo"]', '🚀 👊🏼 ❤️'); await p.fill('[data-pq="att"]', 'Grande {nome}, sei un treno\n\nCosì si fa'); await p.evaluate(() => document.querySelector('#pshQk').scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${OUT}/risposta-scelte.png` }); await p.fill('[data-pq="emo"]', '🚀 👊🏼 ❤️ ciao'); await p.click('#pshQs'); await p.waitForTimeout(400); const q = S.prefs.length && S.prefs.pop().prefs.quick; ok(q && q.emo.join() === '🚀,👊🏼,❤️' && q.att.length === 2 && q.att[0] === 'Grande {nome}, sei un treno', 'emoji e frasi tue salvate', q);
    await p.click('#pshQon'); await p.waitForTimeout(300); const z = S.prefs.pop().prefs.quick; ok(z.off === true && z.emo.length === 3, 'si spengono senza perdere le frasi', z); await p.close(); });
  await b.close(); srv.close();
};
(async () => { if (require.main !== module) return; await exports.server(); await exports.sw(); await exports.app(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
