// Cliente (Davide 19/12): Messaggi con chat non lette in alto come WhatsApp;
// Notifiche segnabili come non lette singole e in blocco, badge coerente.
// Storico allenamenti: titolo = nome seduta (Upper), programma solo secondario.
// node tools/screens/cliente-messaggi-notifiche.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const day = d => new Date(Date.now() - d * 864e5).toISOString();
const extra = (role, { PRO, CL }) => ({
  messages: [0, 1, 2].map(i => ({ id: 100 + i, client_id: CL(0), pro_id: PRO, sender: PRO, body: 'Messaggio del coach ' + (i + 1), created_at: day(2 - i / 10), read_at: null })),
  com_posts: [{ id: 1, pro_id: PRO, space_id: 1, group_id: null, author: PRO, author_name: 'Davide Scagnoli', body: 'Post gruppo recente', created_at: day(0) }],
  workouts: [{ id: 10, client_id: CL(0), pro_id: PRO, name: 'Blocco Intensificazione Avanzato 1 UOMO 4xweek Focus Petto Spalle Addome · Upper', note: '', items: [{ ex: 1, sets: 4, reps: '8-10', rest: 90 }], weeks: 4, start_date: day(20).slice(0, 10), pos: 1, archived: false, created_at: day(20) }],
  workout_logs: Array.from({ length: 8 }, (_, i) => ({ id: 500 + i, workout_id: 10, client_id: CL(0), pro_id: PRO, name: 'Blocco Intensificazione Avanzato 1 UOMO 4xweek Focus Petto Spalle Addome · ' + (i % 2 ? 'Lower' : 'Upper') + ' · sett. ' + (i + 1), done_at: day(i + 1), seen_at: day(0), feeling: 4, data: [{ ex: 1, name: 'Panca piana con bilanciere', sets: [{ done: true, load: 60, reps: 8 }] }] })),
  notifications: [
    { id: 1, user_id: CL(0), category: 'messaggi', type: 'message', title: 'Nuovo messaggio', body: 'Da vedere', url: '/#messaggi', created_at: day(0), read_at: null },
    { id: 2, user_id: CL(0), category: 'allenamento', type: 'workout', title: 'Allenamento aggiornato', body: 'Vista', url: '/#allenamento', created_at: day(1), read_at: day(0) },
    { id: 3, user_id: CL(0), category: 'anamnesi', type: 'form', title: 'Questionario assegnato', body: 'Vista', url: '/#anamnesi', created_at: day(2), read_at: day(1) }
  ]
});
(async () => { const srv = await serve(8990 + Math.floor(Math.random() * 9)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, h] of [[1440, 900], [390, 844]]) { const p = await page(b, { role: 'client', w, h, mobile: w < 500, extra });
    await p.goto(origin + '/#messaggi'); await p.waitForTimeout(3500);
    const first = await p.evaluate(() => { const rows = [...document.querySelectorAll('#chLi > button')]; return rows.map(r => ({ t: r.innerText.slice(0, 120), un: r.classList.contains('un'), p: r.dataset.p || '', g: r.dataset.gp || '' })); });
    ok(first.length > 0 && first[0].un && /3 da leggere/.test(first[0].t), `${w} Messaggi cliente: chat con 3 non letti in cima`, first);
    await p.goto(origin + '/#notifiche'); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove()));
    let t = await p.evaluate(() => (document.getElementById('cp-notifiche') || {}).innerText || '');
    ok(/1 da vedere/.test(t) && /Segna come non lette \(2\)/.test(t), `${w} Notifiche cliente: conteggio e blocco non lette`, t.slice(0, 300));
    const one = p.locator('#cp-notifiche [data-cli-unread]').first();
    ok(await one.count() > 0, `${w} Notifiche cliente: pulsante Non letta sulla singola`);
    if (await one.count()) { await one.click(); await p.waitForTimeout(1200);
      t = await p.evaluate(() => (document.getElementById('cp-notifiche') || {}).innerText || '');
      ok(/2 da vedere/.test(t) && /Segna come non lette \(1\)/.test(t), `${w} Notifiche cliente: singola rimessa non letta, conteggio aggiornato`, t.slice(0, 300)); }
    const all = p.locator('#cp-notifiche [data-cli-unread-all]').first();
    if (await all.count()) { await all.click(); await p.waitForTimeout(1200);
      t = await p.evaluate(() => (document.getElementById('cp-notifiche') || {}).innerText || '');
      ok(/3 da vedere/.test(t) && !/Segna come non lette/.test(t), `${w} Notifiche cliente: blocco rimesso non letto`, t.slice(0, 300)); }
    await p.goto(origin + '/#allenamento'); await p.waitForTimeout(3500); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(x => x.remove()));
    const hist = await p.evaluate(() => { const hs = [...document.querySelectorAll('h2')].find(x => x.textContent.trim() === 'Storico allenamenti'); let list = hs && hs.nextElementSibling; while (list && !list.classList.contains('tr-list')) list = list.nextElementSibling; return list ? { title: (list.querySelector('b') || {}).textContent || '', txt: list.innerText.slice(0, 300) } : null; });
    ok(hist && hist.title.trim() === 'Upper' && /Blocco Intensificazione/.test(hist.txt), `${w} Storico allenamenti cliente: titolo seduta Upper, programma secondario`, hist);
    const q = p.locator('.fdBox input.fdQ').last();
    if (await q.count()) { await q.fill('Lower'); await p.waitForTimeout(900);
      const vis = await p.evaluate(() => { const hs = [...document.querySelectorAll('h2')].find(x => x.textContent.trim() === 'Storico allenamenti'); let list = hs && hs.nextElementSibling; while (list && !list.classList.contains('tr-list')) list = list.nextElementSibling; return list ? [...list.children].filter(x => !x.classList.contains('fdH') && !x.classList.contains('fdBox') && !x.classList.contains('fdN')).map(x => x.innerText.slice(0, 40)) : []; });
      ok(vis.length === 4 && vis.every(x => /Lower/.test(x)), `${w} Storico allenamenti: ricerca trova per nome seduta Lower`, vis); }
    const arch = await p.evaluate(() => { const titles = [['Blocco Intensificazione', '2026-03-15', 3], ['Realizzazione Aprile', '2026-04-14', 5], ['Metodo PHAT Maggio', '2026-05-18', 5], ['Intensificazione Generalizzata', '2026-07-13', 5], ['Intensificazione+Lavoro Tecnico', '2026-08-31', 1]];
      const rows = titles.flatMap(([t, d0, n], gi) => Array.from({ length: n }, (_, i) => ({ id: gi * 100 + i, name: t + ' · Seduta ' + (i + 1), start_date: d0, weeks: 4, pos: i, items: [] })));
      const G = window.TRAIN_ARCHIVE.clusters(rows); return { n: G.length, titles: G.map(g => g.title), counts: G.map(g => g.W.length) }; });
    ok(arch.n === 5 && arch.counts.join(',') === '3,5,5,5,1', `${w} Archivio cliente: 19 frammenti consolidati in 5 programmi reali`, arch);
    const badge = await p.evaluate(() => window.NB && NB.pair ? NB.pair('notifiche') : null);
    ok(badge && badge.big >= 3, `${w} Notifiche cliente: badge reale dopo non lette`, badge);
    ok(!(p._errs || []).length, `${w} nessun errore JavaScript`, p._errs);
    await p.context().close(); }
  await b.close(); srv.close();
  console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
