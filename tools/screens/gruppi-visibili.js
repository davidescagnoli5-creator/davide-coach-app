// Gruppi visibili ai clienti vs categorie organizzative private. node tools/screens/gruppi-visibili.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const G = vis => [{ id: 15, pro_id: PRO, name: 'Blocco Metabolico/Ormonale', parent_id: null }, { id: 11, pro_id: PRO, name: 'Clinico', parent_id: null }, { id: 17, pro_id: PRO, name: 'Percorso con Davide', parent_id: null }]
  .map(g => vis ? Object.assign(g, { visible: g.id === 17 }) : g);
const extra = vis => role => ({
  client_groups: G(vis), group_members: [15, 11, 17].map(group_id => ({ group_id, client_id: CL(0) })).concat([{ group_id: 17, client_id: CL(1) }]),
  com_posts: [{ id: 1, pro_id: PRO, author: PRO, author_name: 'Davide', group_id: 15, space_id: null, body: 'Post per una categoria privata', created_at: new Date().toISOString() },
    { id: 2, pro_id: PRO, author: PRO, author_name: 'Davide', group_id: 17, space_id: null, body: 'Post per il gruppo Percorso', created_at: new Date().toISOString() }],
  com_spaces: [],
  profiles: role === 'pro' ? undefined : [{ id: CL(0), role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: { community: true }, created_at: new Date().toISOString() }, { id: PRO, role: 'pro', name: 'Davide Scagnoli' }]
});
const errs = p => (p._errs || []).filter(e => !/realtime/.test(e)); // il canale realtime non c'è nel finto Supabase
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  const mk = async (role, vis, w, mob) => { const ex = extra(vis); const p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: r => { const o = ex(r); if (!o.profiles) delete o.profiles; return o; } }); return p; };
  for (const vis of [false, true]) {
    // coach: Programmi > Gruppi
    const p = await mk('pro', vis, 390, true);
    await p.goto(`http://localhost:${port}/#allenamento`); await p.waitForSelector('[data-tab=groups]', { timeout: 15000 }).catch(() => {});
    await p.click('[data-tab=groups]').catch(() => {}); await p.waitForTimeout(700);
    const t = await p.evaluate(() => document.querySelector('#trBody')?.innerText || '');
    chk(`coach ${vis ? 'dopo SQL' : 'prima SQL'}: Gruppi si apre con i 3 gruppi`, ['Blocco', 'Clinico', 'Percorso con Davide'].every(s => t.includes(s)));
    if (vis) { chk('coach: sezioni separate', t.includes('Gruppi visibili ai clienti') && t.includes('Categorie organizzative')); await p.screenshot({ path: OUT + '/gruppi-coach-390.png' });
      await p.click('[data-g="17"]'); await p.waitForTimeout(400); chk('coach: editor con spunta Visibile ai clienti (spuntata per Percorso)', await p.evaluate(() => !!document.querySelector('#gV')?.checked));
      await p.screenshot({ path: OUT + '/gruppi-editor-390.png' }); }
    else chk('coach prima SQL: nessuna sezione nuova (compatibile)', !t.includes('Categorie organizzative'));
    chk('coach: nessun errore JS', !errs(p).length, errs(p).join(' | ')); await p.context().close();
  }
  // coach: finestra Gruppi in Clienti
  { const p = await mk('pro', true, 1440, false); await p.goto(`http://localhost:${port}/#clienti`); await p.waitForTimeout(1500);
    await p.click('[data-clx=groups]').catch(e => console.log('no btn', e.message)); await p.waitForTimeout(500);
    const t = await p.evaluate(() => document.querySelector('[data-gl]')?.innerText || '');
    chk('Clienti > Gruppi: etichette Solo tu / Visibile', t.includes('Solo tu') && t.includes('Visibile ai clienti'), JSON.stringify(t.slice(0, 200)));
    await p.screenshot({ path: OUT + '/gruppi-clienti-1440.png' }); chk('Clienti: nessun errore JS', !errs(p).length, errs(p).join(' | ')); await p.context().close(); }
  // cliente: community, my_groups come lo restituisce il database dopo lo step 66 (solo visibili)
  { const p = await mk('client', true, 390, true);
    await p.route(/rpc\/my_groups/, r => r.fulfill({ json: [{ id: 17, name: 'Percorso con Davide', parent_id: null }] }));
    await p.goto(`http://localhost:${port}/#community`); await p.waitForTimeout(2500);
    const t = await p.evaluate(() => document.body.innerText);
    chk('cliente: vede il gruppo Percorso con Davide', t.includes('Percorso con Davide'));
    chk('cliente: non vede nessuna categoria privata', !/Blocco Metabolico|Clinico/.test(t));
    chk('cliente: vede comunque il post mandato alla categoria (senza nome)', t.includes('Post per una categoria privata'));
    await p.screenshot({ path: OUT + '/gruppi-cliente-community-390.png', fullPage: false }); chk('cliente: nessun errore JS', !errs(p).length, errs(p).join(' | ')); await p.context().close(); }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0);
})();
