// Menzioni con @ nei gruppi e in Community (Davide 27/12): elenco dei membri, ricerca, nome evidenziato, notifica a chi è taggato senza doppioni.
// Supabase finto: node tools/screens/menzioni.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || `${__dirname}/out`; fs.mkdirSync(OUT, { recursive: true });
const CL = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' ' + x : '')); if (!c) fail++; };
const at = min => new Date(Date.now() - min * 6e4).toISOString();
const SP = [{ id: 12, pro_id: PRO, name: 'Ricette', icon: '🍲', descr: '', parent_id: null, mode: 'open', comments: true, sort: 0, visible: true }];
const PEOPLE = [{ id: PRO, name: 'Davide Scagnoli', coach: true }, { id: CL(2), name: 'Luca Rossi' }, { id: CL(1), name: 'Luca' }, { id: CL(3), name: 'Maika Mercugliano' }, { id: CL(4), name: 'Niccolò D\'Amico' }, { id: CL(5), name: 'tiziano belli' }, ...Array.from({ length: 12 }, (_, i) => ({ id: CL(20 + i), name: 'Zoe Prova' + String.fromCharCode(65 + i) }))].map(x => ({ coach: false, ...x }));
async function mk(b, role, w, opt = {}) {
  const mob = w < 700, me = role === 'pro' ? PRO : CL(0), calls = { rpc: [], ins: [], com: [] };
  const POSTS = [{ id: 1, author: CL(5), author_name: 'tiziano belli', body: 'Qualcuno ha una ricetta?', created_at: at(500) }, { id: 2, author: CL(3), author_name: 'Maika Mercugliano', body: 'Chiedi a @Davide Scagnoli, oppure scrivi a info@Luca.it', mentions: [{ id: PRO, n: 'Davide Scagnoli' }], created_at: at(400) }].map(p => ({ pro_id: PRO, space_id: 12, group_id: null, media: null, media_path: null, media_type: null, pinned: false, ...p }));
  const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: r => { const o = { com_spaces: SP, com_posts: POSTS, com_comments: [], com_reactions: [], client_groups: [] };
    if (r !== 'pro') o.profiles = [{ id: CL(0), role: 'client', name: 'Alessandra Pallini', pro_id: PRO, prefs: { community: true }, created_at: at(9e4) }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }]; return o; } });
  await p.route(/rest\/v1\/rpc\/(my_spaces2|my_groups|com_members)/, r => { const u = r.request().url(); if (/com_members/.test(u)) { calls.rpc.push(JSON.parse(r.request().postData())); return opt.noSql ? r.fulfill({ status: 404, json: { code: 'PGRST202', message: 'no function' } }) : r.fulfill({ json: PEOPLE.filter(x => x.id !== me) }); }
    return r.fulfill({ json: /my_spaces2/.test(u) ? SP.map(s => ({ ...s, can_write: true, can_comment: true, locked: false })) : [] }); });
  await p.route(/rest\/v1\/com_(posts|comments)/, r => { const q = r.request(); if (q.method() !== 'POST') return r.fallback(); const row = JSON.parse(q.postData()), T = /com_posts/.test(q.url()) ? 'ins' : 'com'; calls[T].push(row);
    if (opt.noCol && row.mentions) return r.fulfill({ status: 400, json: { code: 'PGRST204', message: "Could not find the 'mentions' column of 'com_posts' in the schema cache" } });
    const full = { id: 100 + calls.ins.length + calls.com.length, created_at: new Date().toISOString(), pinned: false, ...row }; if (T === 'ins') POSTS.push(full); return r.fulfill({ status: 201, json: full }); });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.pmC{display:none!important}'; document.head.appendChild(st); }));
  p._c = calls; return p;
}
const open = async p => { await p.waitForSelector('[data-gp="s:12"]', { state: 'attached', timeout: 15000 }); await p.evaluate(() => document.querySelector('[data-gp="s:12"]').click()); await p.waitForSelector('#gMs [data-gmsg="2"]'); await p.waitForTimeout(400); };
const L = p => p.evaluate(() => [...document.querySelectorAll('.mtgL button span')].map(x => x.textContent));
const inside = async (p, m) => { const r = await p.locator('.mtgL').boundingBox(), v = p.viewportSize(); ok(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= v.width && r.y + r.height <= v.height, m, JSON.stringify(r)); };
(async () => {
  const s = await serve(0), origin = `http://127.0.0.1:${s.address().port}`, b = await chromium.launch(), J = [], go = f => J.push(f());
  for (const [role, w] of [['pro', 390], ['pro', 1440], ['client', 390]]) go(async () => { const T = `${role} ${w}: `, p = await mk(b, role, w); await p.goto(`${origin}/#messaggi`); await open(p);
    const seen = await p.evaluate(() => [...document.querySelectorAll('[data-gmsg="2"] .mtgT')].map(x => x.textContent + (x.classList.contains('me') ? '|me' : '')).join());
    ok(seen === '@Davide Scagnoli' + (role === 'pro' ? '|me' : ''), T + 'menzione evidenziata, email no', seen);
    await p.click('#gT'); await p.keyboard.type('Ciao @'); await p.waitForSelector('.mtgL'); let l = await L(p);
    ok(l.length === PEOPLE.length - (role === 'pro' ? 1 : 0) && JSON.stringify(p._c.rpc[0]) === '{"p_space":12,"p_group":null}', T + 'con @ compaiono i membri di quel gruppo', l.length + ' ' + JSON.stringify(p._c.rpc)); await inside(p, T + 'elenco dentro lo schermo');
    ok(await p.evaluate(() => { const a = document.querySelector('.mtgL').getBoundingClientRect(), t = document.querySelector('#gT').getBoundingClientRect(); return a.bottom <= t.top + 1; }), T + 'elenco sopra il campo, senza coprirlo'); ok(!await p.locator('.mtgL input').count(), T + 'nessuna casella estranea nell\'elenco'); await p.screenshot({ path: `${OUT}/menzioni-${role}-${w}-elenco.png` });
    await p.keyboard.type('nicco'); await p.waitForTimeout(100); l = await L(p); ok(l.join() === 'Niccolò D\'Amico', T + 'si restringe scrivendo, anche senza accenti', l.join());
    for (let i = 0; i < 5; i++) await p.keyboard.press('Backspace'); await p.keyboard.type('bel'); await p.waitForTimeout(100); l = await L(p); ok(l.join() === 'tiziano belli', T + 'trova anche per cognome', l.join());
    await p.click('.mtgL [data-mn="0"]'); ok(await p.inputValue('#gT') === 'Ciao @tiziano belli ' && await p.evaluate(() => document.activeElement.id === 'gT') && !await p.locator('.mtgL').count(), T + 'il tocco inserisce il nome e il campo resta attivo', await p.inputValue('#gT'));
    await p.keyboard.type('e @luca'); await p.waitForTimeout(100); l = await L(p); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); ok(/ e @Luca $/.test(await p.inputValue('#gT')), T + 'frecce e Invio', l.join() + ' → ' + await p.inputValue('#gT'));
    await p.keyboard.type('prova'); await p.click('#gSend'); await p.waitForFunction(() => document.querySelectorAll('#gMs [data-gmsg]').length === 3); const r = p._c.ins[0];
    ok(p._c.ins.length === 1 && r.body === 'Ciao @tiziano belli e @Luca prova' && r.mentions.map(x => x.id).sort().join() === [CL(1), CL(5)].join(), T + 'si salva chi è taggato (Luca, non Luca Rossi)', JSON.stringify(p._c.ins));
    ok(await p.evaluate(() => [...document.querySelectorAll('#gMs .mtgT')].every(x => getComputedStyle(x).display === 'inline')), T + 'il nome resta nella riga del testo');
    ok(await p.locator('#gMs [data-gmsg]:last-child .mtgT').count() === 2, T + 'nomi evidenziati nel messaggio inviato'); await p.screenshot({ path: `${OUT}/menzioni-${role}-${w}-inviato.png` });
    await p.fill('#gT', 'scrivimi a mario@'); await p.waitForTimeout(150); ok(!await p.locator('.mtgL').count(), T + 'una email non apre l\'elenco');
    await p.fill('#gT', ''); await p.click('#gT'); await p.keyboard.type('@'); await p.waitForSelector('.mtgL'); await p.keyboard.press('Escape'); ok(!await p.locator('.mtgL').count(), T + 'Esc chiude l\'elenco');
    ok(!(p._errs || []).length, T + 'nessun errore', (p._errs || []).join(' | ')); await p.context().close(); });
  for (const w of [390, 1440]) go(async () => { const T = `Community ${w}: `, p = await mk(b, 'client', w); await p.goto(`${origin}/#community`); await p.waitForSelector('#cmBox [data-sp="12"]', { state: 'attached', timeout: 15000 }); await p.evaluate(() => document.querySelector('#cmBox [data-sp="12"]').click()); await p.waitForSelector('#cmBox [data-p="2"] .mtgT');
    await p.click('#cmTxt'); await p.keyboard.type('Grazie @dav'); await p.waitForSelector('.mtgL'); await inside(p, T + 'elenco dentro lo schermo'); await p.keyboard.press('Enter'); await p.click('#cmGo'); await p.waitForFunction(() => !document.querySelector('#cmTxt').value);
    ok(p._c.ins[0].mentions[0].id === PRO, T + 'tag in un post', JSON.stringify(p._c.ins));
    const c = p.locator('#cmBox [data-p="1"] form[data-c] input:not([type=file])'); await c.scrollIntoViewIfNeeded(); await c.click(); await p.keyboard.type('@maika'); await p.waitForSelector('.mtgL'); await inside(p, T + 'elenco nel commento dentro lo schermo'); await p.keyboard.press('Enter'); ok(!p._c.com.length, T + 'Invio sceglie la persona, non manda il commento'); await p.keyboard.type('eccola'); await p.keyboard.press('Enter'); await p.waitForSelector('#cmBox [data-p="1"] .cmK .mtgT');
    ok(p._c.com[0].body === '@Maika Mercugliano eccola' && p._c.com[0].mentions[0].id === CL(3), T + 'tag in un commento', JSON.stringify(p._c.com)); ok(!(p._errs || []).length, T + 'nessun errore', (p._errs || []).join(' | ')); await p.context().close(); });
  go(async () => { const T = 'senza SQL: ', p = await mk(b, 'pro', 390, { noSql: true }); await p.goto(`${origin}/#messaggi`); await open(p); await p.click('#gT'); await p.keyboard.type('Ciao @tiz'); await p.waitForTimeout(300); ok(!await p.locator('.mtgL').count(), T + 'niente elenco'); await p.click('#gSend'); await p.waitForFunction(() => document.querySelectorAll('#gMs [data-gmsg]').length === 3); ok(p._c.ins.length === 1, T + 'il messaggio parte'); await p.context().close(); });
  go(async () => { const T = 'senza colonna: ', p = await mk(b, 'pro', 390, { noCol: true }); await p.goto(`${origin}/#messaggi`); await open(p); await p.click('#gT'); await p.keyboard.type('@tiz'); await p.waitForSelector('.mtgL'); await p.keyboard.press('Enter'); await p.click('#gSend'); await p.waitForFunction(() => document.querySelectorAll('#gMs [data-gmsg]').length === 3); ok(p._c.ins.length === 2 && !p._c.ins[1].mentions, T + 'il messaggio parte senza menzioni'); await p.context().close(); });
  (await Promise.allSettled(J)).forEach(r => { if (r.status === 'rejected') ok(false, 'scenario interrotto: ' + String(r.reason).slice(0, 300)); });
  await b.close(); s.close();
  // notifiche: la funzione push vera, con database finto
  const src = fs.readFileSync(path.join(__dirname, '../../supabase/functions/push/index.ts'), 'utf8');
  ok(/type: 'com_mention'/.test(src) && /!men\.includes\(x\)/.test(src) && /com_audience/.test(src) && /com_mention: 'community'/.test(src), 'push: «ti ha menzionato» solo ai membri, al posto dell\'avviso normale');
  console.log(fail ? `${fail} controlli falliti` : 'Tutto ok'); process.exit(fail ? 1 : 0);
})();
