// Pop-up dei messaggi del coach e degli aggiornamenti (Davide 25/12, r325).
// 1) il cliente vede subito il messaggio del coach e toccandolo entra nella chat; 2) prima l'aggiornamento, appena chiuso il messaggio;
// 3) professionista = lato professionista + lato cliente, cliente = solo il suo; 4) ogni novità da r325 in poi ha titolo, spiegazione e schermata.
// node tools/screens/pop-messaggi.js        IMG=1 rigenera anche le schermate di web/img/novita
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = __dirname + '/out', CL0 = '00000000-0000-4000-8000-000000000100'; fs.mkdirSync(OUT, { recursive: true });
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const ago = m => new Date(Date.now() - m * 6e4).toISOString();
const msg = (id, body, o) => Object.assign({ id, client_id: CL0, pro_id: PRO, sender: PRO, sender_type: 'coach', kind: 'text', body, file_type: null, created_at: ago(200 - id), read_at: null }, o);
const PEOPLE = prefs => [{ id: CL0, role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: prefs || {}, created_at: ago(9e4), active: true, info: {} }, { id: PRO, role: 'pro', name: 'Marco Conti', coach_code: 'E189C1', created_at: ago(9e5), prefs: {} }];
async function open(b, origin, { role = 'client', w = 390, M = [], prefs, hash = 'oggi', pop = true, inst } = {}) {
  const mob = w < 700, p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ profiles: role === 'pro' ? PEOPLE().reverse() : PEOPLE(prefs), com_posts: [] }) }); p.setDefaultTimeout(12000);
  const S = { M, W: [], ws: null, joins: [], log: [] };
  if (pop) await p.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k === 'dc-no-popups' ? null : g.call(this, k); }; localStorage.setItem('foodSearchPosChosen', '1'); });
  await p.routeWebSocket(/supabase\.co\/realtime/, ws => { S.ws = ws; ws.onMessage(raw => { const a = JSON.parse(raw), arr = Array.isArray(a), [jr, ref, topic, ev, pl] = arr ? a : [a.join_ref, a.ref, a.topic, a.event, a.payload]; const send = (t, e, d, r) => ws.send(JSON.stringify(arr ? [jr, r, t, e, d] : { topic: t, event: e, payload: d, ref: r, join_ref: jr })); S.send = S.send || {};
    if (ev === 'phx_join') { const pc = ((pl.config || {}).postgres_changes || []).map((x, i) => ({ id: 1000 + S.joins.length * 10 + i, ...x })); S.joins.push({ topic, pc }); S.send[topic] = (e, d) => send(topic, e, d, null); send(topic, 'phx_reply', { status: 'ok', response: { postgres_changes: pc } }, ref); send(topic, 'system', { status: 'ok', extension: 'postgres_changes', message: 'Subscribed to PostgreSQL', channel: topic }, null); }
    else send(topic, 'phx_reply', { status: 'ok', response: {} }, ref); }); });
  S.push = m => { S.M.push(m); for (const j of S.joins) { const ids = j.pc.filter(x => x.table === 'messages' && (x.event === 'INSERT' || x.event === '*')).map(x => x.id); if (ids.length) S.send[j.topic]('postgres_changes', { ids, data: { schema: 'public', table: 'messages', type: 'INSERT', commit_timestamp: m.created_at, columns: Object.keys(m).map(n => ({ name: n, type: /_at$/.test(n) ? 'timestamptz' : n === 'id' ? 'int8' : 'text' })), record: m, errors: null } }); } };
  await p.route(/rest\/v1\/(messages|profiles)/, r => { const q = r.request(), u = new URL(q.url()), t = u.pathname.split('/')[3];
    if (q.method() !== 'GET') { const d = JSON.parse(q.postData() || 'null'); S.W.push({ t, m: q.method(), d, q: u.search });
      if (t === 'messages' && q.method() === 'PATCH' && d.read_at) { const ids = (/in\.\(([^)]*)\)/.exec(u.searchParams.get('id') || '') || [, (u.searchParams.get('id') || '').replace('eq.', '')])[1].split(','); S.M.forEach(m => { if (ids.includes(String(m.id))) m.read_at = d.read_at; }); }
      return r.fulfill({ status: 204, body: '' }); }
    if (t !== 'messages') return r.fallback();
    let L = S.M.slice(); const s = u.searchParams; if (s.get('read_at') === 'is.null') L = L.filter(m => !m.read_at); if (/^like/.test(s.get('file_type') || '')) L = L.filter(m => /^plan\//.test(m.file_type || ''));
    s.getAll('id').forEach(v => { const g = /^gt\.(-?\d+)$/.exec(v); if (g) L = L.filter(m => m.id > +g[1]); }); if (/^eq\./.test(s.get('sender') || '')) L = L.filter(m => 'eq.' + m.sender === s.get('sender')); if (/^neq\./.test(s.get('sender') || '')) L = L.filter(m => 'neq.' + m.sender !== s.get('sender'));
    if (/desc/.test(s.get('order') || '')) L.sort((a, c) => c.id - a.id); return r.fulfill({ json: L.slice(0, +(s.get('limit') || 999)) }); });
  await p.goto(`${origin}/#${hash}`); return [p, S];
}
const vis = (p, s) => p.locator(s).isVisible().catch(() => false);
const inChat = p => p.evaluate(() => location.hash === '#messaggi' && !!document.querySelector('#chMs') && document.querySelector('#chMs').getClientRects().length > 0);
(async () => { const srv = await serve(9100 + Math.floor(Math.random() * 90)), origin = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  const go = async (n, f) => { try { await f(); } catch (e) { ok(false, n + ': ' + String(e.message || e).split('\n').slice(0, 3).join(' ')); } };
  for (const w of [390, 1440]) {
    await go('ordine ' + w, async () => {
      const T = w + ' cliente: ', M = [msg(1, 'vecchio già letto', { read_at: ago(5) }), msg(2, 'Ciao Giulia, ho visto l\'allenamento di ieri: ottima tecnica nello squat. **Giovedì** aumenta di 2,5 kg.'), msg(3, 'Promemoria automatico', { sender_type: 'ai' }), msg(4, 'Come va il ginocchio?'), msg(5, 'Ecco il nuovo blocco', { file_type: 'plan/wk' })];
      const [p, S] = await open(b, origin, { w, M });
      await p.waitForSelector('#dcNews'); await p.waitForTimeout(2500);
      ok(!await p.locator('.mpuO,.pmC').count(), T + 'prima compare solo l\'aggiornamento');
      const n = await p.evaluate(async () => { const c = document.querySelector('.dcNewsC'); const I = [...c.querySelectorAll('.dcNewsImg')]; I.forEach(i => { i.loading = 'eager'; }); await Promise.all(I.map(i => i.decode().catch(() => {}))); return { t: c.innerText, h: c.querySelectorAll('h4').length, ok: I.length && I.every(i => i.naturalWidth > 200), fit: I.every(i => i.getBoundingClientRect().right <= innerWidth) }; });
      ok(n.ok && n.fit, T + 'l\'aggiornamento mostra le schermate, dentro lo schermo', n); const N0 = await p.evaluate(() => { const b = DCNEWS.NEWS[0].b; return { mie: b.filter(x => x.a !== 'pro').map(x => x.h), pro: b.filter(x => x.a === 'pro').map(x => x.h) }; }); ok(N0.mie.length && N0.mie.every(h => n.t.includes(h)) && !N0.pro.some(h => n.t.includes(h)) && !/Professionista/.test(n.t), T + 'solo le novità del cliente', n.t);
      await p.screenshot({ path: `${OUT}/pop-novita-cliente-${w}.png` });
      await p.click('.dcNewsOld summary'); ok(/Registra un video dalla chat/.test(await p.locator('.dcNewsOld').innerText()), T + '«Novità precedenti» apre quelle prima');
      const t0 = Date.now(); await p.click('#dcNewsOk'); await p.waitForSelector('.pmC'); ok(Date.now() - t0 < 2500, T + 'chiuso l\'aggiornamento arriva subito il messaggio con il piano', Date.now() - t0); ok(!await p.locator('.mpuO').count(), T + 'uno alla volta');
      await p.click('.pmC [data-go=""]'); await p.waitForSelector('.mpuO'); const c = await p.locator('.mpuO').innerText();
      ok(/Marco ti ha scritto/.test(c) && /ottima tecnica/.test(c) && /Come va il ginocchio/.test(c), T + 'poi il pop-up con i messaggi del coach', c); ok(!/automatico|già letto|nuovo blocco|\*\*/.test(c), T + 'niente automatici, già letti o doppioni', c);
      const g = await p.evaluate(() => { const r = document.querySelector('.mpuB').getBoundingClientRect(), x = document.querySelector('.mpuF .btn').getBoundingClientRect(); return { in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, top: !!document.elementFromPoint(x.left + 20, x.top + 20).closest('.mpuO'), h: x.height }; }); ok(g.in && g.top && g.h >= 44, T + 'visibile in primo piano, tasti grandi', g);
      await p.screenshot({ path: `${OUT}/pop-messaggio-${w}.png` });
      await p.locator('.mpuM').first().click(); await p.waitForTimeout(1200); ok(await inChat(p), T + 'toccando il messaggio si entra nella chat col coach'); ok(/Come va il ginocchio/.test(await p.locator('#chMs').innerText()), T + 'la conversazione è lì');
      ok(S.M.every(m => m.read_at), T + 'aperta la chat risultano letti', S.M.map(m => !!m.read_at)); const pr = S.W.filter(x => x.t === 'profiles' && x.d && x.d.prefs).pop();
      ok(pr && pr.d.prefs.msgPopSeen === 4 && pr.d.prefs.planMsgSeen === 5 && (pr.d.prefs.newsSeen || []).includes((await p.evaluate(() => DCNEWS.NEWS[0].id)) + ':client'), T + 'visti ricordati sull\'account, tutti e tre', pr && pr.d.prefs);
      await p.screenshot({ path: `${OUT}/pop-chat-${w}.png` });
      S.push(msg(6, 'Ti rispondo qui')); await p.waitForTimeout(1800); ok(!await p.locator('.mpuO').count() && /Ti rispondo qui/.test(await p.locator('#chMs').innerText()), T + 'dentro la chat nessun pop-up, il messaggio entra in conversazione');
      // ad app aperta, in un'altra sezione
      await p.evaluate(() => { location.hash = '#nutrizione'; }); await p.waitForTimeout(1200); S.push(msg(7, 'Ricordati l\'acqua oggi')); await p.waitForSelector('.mpuO', { timeout: 6000 }); ok(/Ricordati l'acqua/.test(await p.locator('.mpuO').innerText()) && !/ginocchio/.test(await p.locator('.mpuO').innerText()), T + 'app aperta: il messaggio compare appena arriva');
      S.push(msg(8, 'E anche il magnesio')); await p.waitForFunction(() => /magnesio/.test((document.querySelector('.mpuO') || {}).innerText || '')); ok(await p.locator('.mpuO').count() === 1, T + 'un secondo messaggio aggiorna lo stesso pop-up');
      await p.click('.mpuO [data-cp="x"]'); await p.waitForTimeout(400); ok(!await p.locator('.mpuO').count() && await p.evaluate(() => location.hash) === '#nutrizione', T + 'Chiudi resta dov\'era'); ok(!S.M.find(m => m.id === 8).read_at, T + 'chiuso senza aprire: resta da leggere in chat');
      await p.evaluate(() => { location.hash = '#oggi'; }); await p.waitForTimeout(1500); ok(!await p.locator('.mpuO').count(), T + 'chiuso non torna cambiando sezione');
      // mentre scrive aspetta
      await p.evaluate(() => { const i = document.createElement('textarea'); i.id = 'prv'; i.style.cssText = 'position:fixed;top:200px;left:20px;z-index:9'; document.body.appendChild(i); i.focus(); }); S.push(msg(9, 'Quando hai finito scrivimi')); await p.waitForTimeout(1600); ok(!await p.locator('.mpuO').count(), T + 'mentre sta scrivendo non lo interrompe'); await p.evaluate(() => document.querySelector('#prv').blur()); await p.waitForSelector('.mpuO', { timeout: 5000 }); ok(true, T + 'appena finisce compare');
      await p.mouse.click(5, 5); await p.waitForTimeout(500); ok(!await p.locator('.mpuO').count(), T + 'tocco fuori chiude'); await p.reload(); await p.waitForTimeout(5000);
      ok(!await p.locator('.mpuO,.pmC').count(), T + 'alla riapertura niente già visto'); ok(!p._errs, T + 'nessun errore', p._errs); await p.close(); });
  }
  await go('solo messaggio', async () => { const [p, S] = await open(b, origin, { M: [msg(2, '', { kind: 'audio', duration: 14, transcript: 'Ciao, domani riposo' })], prefs: { newsSeen: [] }, pop: false }); await p.waitForSelector('.mpuO'); const t = await p.locator('.mpuO').innerText(); ok(/Messaggio vocale \(0:14\)/.test(t) && /domani riposo/.test(t), 'senza aggiornamenti il messaggio è la prima cosa, vocale con durata e testo', t);
    await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(500); ok(!await p.locator('.mpuO').count(), 'tasto indietro del telefono lo chiude'); await p.close(); });
  await go('notifica', async () => { const [p] = await open(b, origin, { M: [msg(2, 'Dalla notifica')], pop: false, hash: 'messaggi?n=chat-' + PRO }); await p.waitForTimeout(3500); ok(await inChat(p) && !await p.locator('.mpuO').count(), 'dal tocco sulla notifica si entra nella chat, senza pop-up doppio'); await p.close(); });
  for (const w of [390, 1440]) await go('pro ' + w, async () => { const [p] = await open(b, origin, { role: 'pro', w, hash: 'dashboard', M: [msg(2, 'ciao', { sender: CL0, sender_type: 'client' })] }); await p.waitForSelector('#dcNews'); const L = await p.locator('.dcNewsSec').allInnerTexts(), t = await p.locator('.dcNewsC').innerText(); ok(L[0] === 'Professionista' && L[1] === 'Cliente' && (await p.evaluate(() => DCNEWS.NEWS[0].b.map(x => x.h))).every(h => t.includes(h)), w + ' professionista: vede il suo lato e quello del cliente', L); await p.screenshot({ path: `${OUT}/pop-novita-pro-${w}.png` });
    await p.click('#dcNewsOk'); await p.waitForTimeout(1500); ok(!await p.locator('.mpuO,#dcNews').count(), w + ' professionista: nessun pop-up messaggi, un aggiornamento per apertura'); ok(!p._errs, w + ' professionista: nessun errore', p._errs); await p.close(); });
  // regole per le novità scritte da ora in poi
  await go('regole', async () => { const [p] = await open(b, origin, { pop: false }); const N = await p.evaluate(() => DCNEWS.NEWS), web = f => path.join(__dirname, '../../web', f);
    const E = []; N.forEach(n => { const k = +(/^r(\d+)/.exec(n.id) || [])[1]; n.b.forEach(x => { if (x.img && !fs.existsSync(web(x.img))) E.push(n.id + ': manca ' + x.img); }); if (k < 325) return; if (!n.proBoth) E.push(n.id + ': serve proBoth:1'); n.b.forEach(x => { if (!x.a || !x.h || !x.t || !x.img || !x.alt || x.t.length < 60) E.push(n.id + ': ogni punto vuole a, h, t (cosa cambia e dove), img, alt → ' + String(x.h || x.t || x).slice(0, 50)); }); }); ok(!E.length, 'ogni novità ha titolo, spiegazione e schermata', E); await p.close(); });
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
