// «Info messaggio» nei gruppi (Davide 24/12): il cliente segna consegnato e letto, il coach vede chi e quando, in Messaggi e in Community.
// Supabase finto: node tools/screens/msginfo.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const CL = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' ' + x : '')); if (!c) fail++; };
const at = min => new Date(Date.now() - min * 6e4).toISOString();
const SP = [{ id: 18, pro_id: PRO, name: 'Percorso con Davide', icon: '💬', descr: 'Il gruppo', parent_id: null, mode: 'open', sort: 0, visible: true }];
const long = Array.from({ length: 30 }, (_, i) => `Riga ${i + 1} del messaggio di benvenuto`).join('\n');
const POSTS = [
  { id: 4, author: PRO, author_name: 'Davide Scagnoli', body: long, created_at: at(900) },
  { id: 5, author: CL(1), author_name: 'Luca Neri', body: 'Io ci sono!', created_at: at(500) },
  { id: 6, author: PRO, author_name: 'Davide Scagnoli', body: 'Promemoria: oggi alle 11:00 briefing', created_at: at(300) },
  { id: 8, author: PRO, author_name: 'Davide Scagnoli', body: 'Ciao a tutti, qui trovate la registrazione del briefing di oggi.', created_at: at(200) }].map(p => ({ pro_id: PRO, space_id: 18, group_id: null, media_path: null, media_type: null, pinned: false, ...p }));
const INFO = [
  { user_id: CL(0), name: 'Giulia Rossi', delivered_at: at(190), read_at: at(60), on_: true }, { user_id: CL(1), name: 'Luca Neri', delivered_at: at(180), read_at: at(100), on_: true },
  { user_id: CL(2), name: 'Marco Bianchi', delivered_at: at(30), read_at: null, on_: true }, { user_id: CL(3), name: 'Sara Conti', delivered_at: null, read_at: null, on_: true },
  { user_id: CL(4), name: 'Paolo Riva', delivered_at: null, read_at: null, on_: false }];
async function mk(b, origin, role, w, opt = {}) {
  const mob = w < 700, p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: r => { const o = { com_spaces: SP, com_posts: POSTS, com_comments: [], com_reactions: [], client_groups: [] };
    if (r !== 'pro') o.profiles = [{ id: CL(0), role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: { community: true }, created_at: at(9e4) }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }]; return o; } });
  const calls = { mark: [], info: 0, counts: 0 };
  await p.route(/rest\/v1\/rpc\/(my_spaces2|my_groups|com_)/, r => { const u = r.request().url(), a = JSON.parse(r.request().postData() || '{}');
    if (/my_spaces2/.test(u)) return r.fulfill({ json: SP.map(s => ({ ...s, can_write: true, can_comment: true, locked: false })) });
    if (/my_groups/.test(u)) return r.fulfill({ json: [] });
    if (opt.noSql) return r.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function public.com_x in the schema cache' } });
    if (/com_mark/.test(u)) { calls.mark.push({ ids: a.p_ids, read: a.p_read, t: Date.now() }); return r.fulfill({ json: a.p_ids.length }); }
    if (/com_msg_counts/.test(u)) { calls.counts++; return r.fulfill({ json: a.p_ids.map(id => id === 6 ? { post_id: id, delivered: 4, seen: 4, total: 4 } : { post_id: id, delivered: 3, seen: 2, total: 4 }) }); }
    if (/com_msg_info/.test(u)) { calls.info++; return r.fulfill({ json: INFO }); }
    return r.fallback(); });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.pmC{display:none!important}'; document.head.appendChild(st); }));
  p._calls = calls; return p;
}
const readIds = p => [...new Set(p._calls.mark.filter(c => c.read).flatMap(c => c.ids))].sort((a, b) => a - b);
const openGroup = async p => { await p.waitForSelector('[data-gp="s:18"]', { timeout: 15000 }); await p.evaluate(() => document.querySelector('[data-gp="s:18"]').click()); await p.waitForSelector('#gMs [data-gmsg="8"]'); };
async function checkDialog(p, T, shot) {
  await p.waitForSelector('.miO .miR'); const t = (await p.innerText('.miO')).replace(/\s+/g, ' ');
  ok(/Letto da 2 .*Giulia Rossi.*(oggi|ieri) \d\d:\d\d.*Luca Neri/.test(t), T + 'letto da: nomi e ora', t);
  ok(/Arrivato, non ancora letto 1 .*Marco Bianchi.*(oggi|ieri) \d\d:\d\d/.test(t), T + 'arrivato ma non letto, con ora', t);
  ok(/Non ancora arrivato 1 .*Sara Conti/.test(t) && /Fuori dalla Community 1 .*Paolo Riva/.test(t), T + 'non arrivato e fuori dalla Community', t);
  const r = await p.locator('.miD').boundingBox(), v = p.viewportSize(); ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= v.width && r.y + r.height <= v.height, T + 'finestra tutta dentro lo schermo', JSON.stringify(r));
  await p.screenshot({ path: `${OUT}/${shot}.png` });
}
(async () => {
  const s = await serve(0), origin = `http://127.0.0.1:${s.address().port}`, b = await chromium.launch();
  const J = []; const go = f => J.push(f());
  for (const w of [390, 820, 1440]) go(async () => { const T = `coach ${w}: `, p = await mk(b, origin, 'pro', w);
    await p.goto(`${origin}/#messaggi`); await openGroup(p); await p.waitForSelector('#gMs .miB:not([hidden])'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => { const m = document.querySelector('#gMs'); return m.scrollHeight - m.scrollTop - m.clientHeight < 5; }), T + 'la chat resta sull\'ultimo messaggio');
    ok(await p.locator('#gMs .miB').count() === 3, T + 'etichetta solo sui messaggi del coach');
    ok(/Letto da 2 di 4/.test(await p.innerText('#gMs .miB[data-mi="8"]')) && await p.locator('#gMs .miB[data-mi="8"] .ch-tk.s').count() === 1, T + 'letto da 2 di 4, spunta singola se non è arrivato a tutti');
    ok(await p.locator('#gMs .miB[data-mi="6"] .ch-tk.r').count() === 1, T + 'spunte azzurre quando l\'hanno letto tutti');
    ok(await p.locator('#gMs [data-gmsg="8"] [data-gpin]').count() === 1 && await p.locator('#gMs [data-gmsg="8"] [data-greact]').count() === 5, T + 'reazioni e fissa ancora presenti');
    await p.screenshot({ path: `${OUT}/msginfo-chat-${w}.png` });
    await p.click('#gMs .miB[data-mi="8"]'); await checkDialog(p, T, `msginfo-finestra-${w}`);
    await p.click('.miO [data-x]'); ok(await p.locator('.miO').count() === 0, T + 'si chiude con ×');
    await p.click('#gMs .miB[data-mi="8"]'); await p.waitForSelector('.miO .miR'); await p.mouse.click(6, 6); await p.waitForTimeout(250); ok(await p.locator('.miO').count() === 0, T + 'si chiude toccando fuori');
    ok(p._calls.mark.length === 0, T + 'il coach non segna letture'); 
    await p.evaluate(() => { location.hash = '#community'; }); await p.waitForSelector('#cmBox [data-sp="18"]', { state: 'attached' }); await p.evaluate(() => document.querySelector('#cmBox [data-sp="18"]').click()); await p.waitForSelector('#cmBox [data-p="8"] .miB:not([hidden])', { timeout: 15000 });
    ok(await p.locator('#cmBox .miB').count() === 3, T + 'Community: etichetta sui post del coach');
    await p.locator('#cmBox [data-p="8"] .miB').evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/msginfo-community-${w}.png` });
    await p.click('#cmBox [data-p="8"] .miB'); await checkDialog(p, T + 'Community: ', `msginfo-community-finestra-${w}`);
    ok(!(p._errs || []).length, T + 'nessun errore', (p._errs || []).join(' | ')); await p.context().close(); });
  for (const w of [390, 1440]) go(async () => { const T = `cliente ${w}: `, p = await mk(b, origin, 'client', w);
    await p.goto(`${origin}/#messaggi`); await p.waitForSelector('[data-gp="s:18"]', { timeout: 15000 }); await p.waitForTimeout(1200);
    const d = [...new Set(p._calls.mark.filter(c => !c.read).flatMap(c => c.ids))].sort((a, b) => a - b).join();
    ok(d === '4,5,6,8', T + 'consegnati appena l\'app li carica', d); ok(!readIds(p).length, T + 'non letti finché il gruppo non si apre', readIds(p).join());
    await openGroup(p); await p.waitForTimeout(1500); const r1 = readIds(p);
    ok(r1.includes(8) && r1.includes(6), T + 'letti i messaggi sullo schermo', r1.join());
    ok(await p.locator('.miB').count() === 0, T + 'il cliente non vede le info di lettura');
    if (w === 390) { ok(await p.evaluate(() => { const m = document.querySelector('#gMs'); return m.scrollHeight > m.clientHeight + 200; }), T + 'chat che scorre'); }
    await p.evaluate(() => { document.querySelector('#gMs').scrollTop = 0; }); await p.waitForTimeout(1200); ok(readIds(p).join() === '4,5,6,8' || readIds(p).includes(4), T + 'scorrendo in alto si segna anche il primo, lungo', readIds(p).join());
    const n = p._calls.mark.length; await p.click('#gBk').catch(() => {}); await openGroup(p); await p.waitForTimeout(1300); ok(p._calls.mark.length === n, T + 'riaprire non segna due volte');
    ok(!(p._errs || []).length, T + 'nessun errore', (p._errs || []).join(' | ')); await p.context().close(); });
  go(async () => { const T = 'cliente community: ', p = await mk(b, origin, 'client', 390); await p.goto(`${origin}/#community`); await p.waitForSelector('#cmBox', { state: 'attached' }); await p.waitForTimeout(2500);
    await p.evaluate(() => { const a = document.querySelector('#cmBox [data-sp="18"]'); a && a.click(); }); await p.waitForSelector('#cmBox [data-p="8"]'); await p.locator('#cmBox [data-p="8"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(1300);
    ok(readIds(p).includes(8), T + 'post letto quando è sullo schermo', readIds(p).join()); await p.context().close(); });
  go(async () => { const T = 'senza SQL: ', p = await mk(b, origin, 'pro', 1440, { noSql: true }); await p.goto(`${origin}/#messaggi`); await openGroup(p); await p.waitForTimeout(800);
    ok(await p.locator('.miB:not([hidden])').count() === 0 && await p.locator('#gMs [data-gmsg]').count() === 4, T + 'chat intatta, nessuna etichetta'); await p.context().close(); });
  (await Promise.allSettled(J)).forEach(r => { if (r.status === 'rejected') ok(false, 'scenario interrotto: ' + String(r.reason).slice(0, 300)); });
  await b.close(); s.close(); console.log(fail ? `${fail} controlli falliti` : 'Tutto ok'); process.exit(fail ? 1 : 0);
})();
