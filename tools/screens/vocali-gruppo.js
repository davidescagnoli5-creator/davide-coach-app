// Cancellare i vocali nei gruppi (Davide 27/12): chi l'ha mandato, o il coach del gruppo; conferma, file tolto solo se è di chi elimina.
// Supabase finto: node tools/screens/vocali-gruppo.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const CL = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' ' + x : '')); if (!c) fail++; };
const at = min => new Date(Date.now() - min * 6e4).toISOString();
const SP = [{ id: 18, pro_id: PRO, name: 'Ricette', icon: '💬', descr: '', parent_id: null, mode: 'open', sort: 0, visible: true }];
const mkPosts = () => [
  { id: 1, author: CL(1), author_name: 'Luca Neri', body: 'Qualcuno ha una ricetta col burro d\'arachidi?', created_at: at(500) },
  { id: 2, author: CL(1), author_name: 'Luca Neri', media_path: `${PRO}/${CL(1)}/luca.webm`, media_type: 'audio/webm', created_at: at(400) },
  { id: 3, author: CL(0), author_name: 'Alessandra Pallini', media_path: `${PRO}/${CL(0)}/ale.webm`, media_type: 'audio/webm', created_at: at(300) },
  { id: 4, author: PRO, author_name: 'Davide Scagnoli', body: 'Porridge della casa', media_path: `${PRO}/${PRO}/foto.jpg`, media_type: 'image/jpeg', created_at: at(200) },
  { id: 5, author: PRO, author_name: 'Davide Scagnoli', media_path: `${PRO}/${PRO}/dav.webm`, media_type: 'audio/webm', created_at: at(100) }]
  .map(p => ({ pro_id: PRO, space_id: 18, group_id: null, body: '', media: null, media_path: null, media_type: null, pinned: false, ...p }));
async function mk(b, role, w, opt = {}) {
  const mob = w < 700, POSTS = mkPosts(), calls = { del: [], files: [] };
  const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: r => { const o = { com_spaces: SP, com_posts: POSTS, com_comments: [], com_reactions: [], client_groups: [] };
    if (r !== 'pro') o.profiles = [{ id: CL(0), role: 'client', name: 'Alessandra Pallini', pro_id: PRO, prefs: { community: true }, created_at: at(9e4) }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }]; return o; } });
  await p.route(/rest\/v1\/rpc\/(my_spaces2|my_groups)/, r => r.fulfill({ json: /my_spaces2/.test(r.request().url()) ? SP.map(s => ({ ...s, can_write: true, can_comment: true, locked: false })) : [] }));
  await p.route(/rest\/v1\/com_posts/, r => { const q = r.request(), u = new URL(q.url()); if (q.method() === 'GET' && u.searchParams.get('order') === 'created_at.desc') return r.fulfill({ json: [...POSTS].reverse() }); if (q.method() !== 'DELETE') return r.fallback();
    const id = +u.searchParams.get('id').slice(3); calls.del.push(id); if (opt.deny) return r.fulfill({ json: [] });
    const i = POSTS.findIndex(x => x.id === id); if (i >= 0) POSTS.splice(i, 1); return r.fulfill({ json: i >= 0 ? [{ id }] : [] }); });
  await p.route(/storage\/v1\/object\/community/, r => { if (r.request().method() !== 'DELETE') return r.fallback(); calls.files.push(...JSON.parse(r.request().postData()).prefixes); return r.fulfill({ json: [] }); });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.pmC{display:none!important}'; document.head.appendChild(st); }));
  p._c = calls; return p;
}
const open = async p => { await p.waitForSelector('[data-gp="s:18"]', { state: 'attached', timeout: 15000 }); await p.evaluate(() => document.querySelector('[data-gp="s:18"]').click()); await p.waitForSelector('#gMs [data-gmsg="4"]'); };
const ids = p => p.evaluate(() => [...document.querySelectorAll('#gMs [data-gmsg]')].map(e => +e.dataset.gmsg).join());
const dels = p => p.evaluate(() => [...document.querySelectorAll('#gMs [data-gdel]')].map(e => +e.dataset.gdel).join());
(async () => {
  const s = await serve(0), origin = `http://127.0.0.1:${s.address().port}`, b = await chromium.launch(), J = [], go = f => J.push(f());
  for (const w of [390, 1440]) go(async () => { const T = `coach ${w}: `, p = await mk(b, 'pro', w); await p.goto(`${origin}/#messaggi`); await open(p); await p.waitForTimeout(400);
    // r377 (richiesta esplicita di Davide, punto 8): il coach può eliminare per tutti anche i messaggi testuali/media dei propri clienti nei gruppi
    ok(await dels(p) === '1,2,3,4,5', T + 'coach: elimina su ogni messaggio del gruppo (vocali, testi e media)', await dels(p));
    const box = await p.locator('[data-gdel="5"]').boundingBox(), v = p.viewportSize(); ok(box.x >= 0 && box.x + box.width <= v.width && box.height >= 24, T + 'tasto dentro lo schermo e toccabile', JSON.stringify(box));
    await p.screenshot({ path: `${OUT}/vocali-gruppo-${w}.png` });
    await p.fill('#gT', 'testo a metà'); await p.click('[data-gdel="5"]'); await p.waitForSelector('.plO [data-c="ok"]'); const t = await p.innerText('.plO'); ok(/Eliminare questo vocale per tutti\?/.test(t) && /Community/.test(t) && !/altri allegati/.test(t), T + 'chiede conferma', t);
    await p.screenshot({ path: `${OUT}/vocali-gruppo-conferma-${w}.png` });
    await p.click('.plO [data-c="no"]'); await p.waitForTimeout(200); ok(!p._c.del.length && await ids(p) === '1,2,3,4,5', T + 'Annulla non elimina');
    await p.click('[data-gdel="5"]'); await p.click('.plO [data-c="ok"]'); await p.waitForFunction(() => !document.querySelector('[data-gmsg="5"]')); await p.waitForTimeout(500);
    ok(p._c.del.join() === '5' && await ids(p) === '1,2,3,4', T + 'sparisce solo quel vocale', await ids(p));
    ok(p._c.files.join() === `${PRO}/${PRO}/dav.webm`, T + 'il suo file viene tolto', p._c.files.join());
    ok(await p.inputValue('#gT') === 'testo a metà', T + 'il testo a metà resta');
    ok(/📷 Foto/.test(await p.evaluate(() => document.querySelector('[data-gp="s:18"]').textContent)), T + 'l\'elenco mostra il messaggio prima');
    await p.click('[data-gdel="2"]'); ok(/vocale di Luca Neri/.test(await p.innerText('.plO')), T + 'vocale altrui: la conferma dice di chi è'); await p.click('.plO [data-c="ok"]'); await p.waitForFunction(() => !document.querySelector('[data-gmsg="2"]')); await p.waitForTimeout(400);
    ok(p._c.files.length === 1, T + 'il file caricato da un altro non si tocca', p._c.files.join());
    await p.reload(); await open(p); ok(await ids(p) === '1,3,4', T + 'dopo la ricarica non torna', await ids(p));
    ok(!(p._errs || []).length, T + 'nessun errore', (p._errs || []).join(' | ')); await p.context().close(); });
  go(async () => { const T = 'cliente: ', p = await mk(b, 'client', 390); await p.goto(`${origin}/#messaggi`); await open(p); await p.waitForTimeout(400);
    ok(await dels(p) === '3', T + 'elimina solo sul proprio vocale', await dels(p));
    await p.click('[data-gdel="3"]'); await p.click('.plO [data-c="ok"]'); await p.waitForFunction(() => !document.querySelector('[data-gmsg="3"]')); await p.waitForTimeout(400);
    ok(p._c.del.join() === '3' && p._c.files.join() === `${PRO}/${CL(0)}/ale.webm`, T + 'eliminato con il suo file', p._c.files.join());
    ok(!(p._errs || []).length, T + 'nessun errore', (p._errs || []).join(' | ')); await p.context().close(); });
  go(async () => { const T = 'rifiuto del server: ', p = await mk(b, 'pro', 390, { deny: true }); await p.goto(`${origin}/#messaggi`); await open(p);
    await p.click('[data-gdel="5"]'); await p.click('.plO [data-c="ok"]'); await p.waitForFunction(() => /non eliminato/.test(document.getElementById('toast').textContent));
    ok(await ids(p) === '1,2,3,4,5' && !p._c.files.length, T + 'il vocale resta, file intatto, avviso chiaro'); await p.context().close(); });
  (await Promise.allSettled(J)).forEach(r => { if (r.status === 'rejected') ok(false, 'scenario interrotto: ' + String(r.reason).slice(0, 300)); });
  await b.close(); s.close(); console.log(fail ? `${fail} controlli falliti` : 'Tutto ok'); process.exit(fail ? 1 : 0);
})();
