// Cliente (Davide 19/12, r222): aprendo la campanella in alto il numero delle non lette sparisce
// (le righe restano «Da vedere» nella lista); torna solo con «Segna come non lette» / «Non letta» o con notifiche nuove.
// Tasto account a destra della campanella: foto scelta dal cliente, iniziali se non l'ha messa.
// node tools/screens/cliente-campanella-foto.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const day = d => new Date(Date.now() - d * 864e5).toISOString();
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const notifs = CL => [
  { id: 1, user_id: CL(0), category: 'messaggi', type: 'message', title: 'Nuovo messaggio', body: 'Uno', url: '/#messaggi', created_at: day(0), read_at: null },
  { id: 2, user_id: CL(0), category: 'nutrizione', type: 'meal', title: 'Nuovo piano alimentare', body: 'Due', url: '/#nutrizione', created_at: day(0.5), read_at: null },
  { id: 3, user_id: CL(0), category: 'anamnesi', type: 'form', title: 'Questionario assegnato', body: 'Tre', url: '/#anamnesi', created_at: day(1), read_at: null },
  { id: 4, user_id: CL(0), category: 'allenamento', type: 'workout', title: 'Allenamento aggiornato', body: 'Vista', url: '/#allenamento', created_at: day(2), read_at: day(1) }
];
const big = p => p.evaluate(() => (document.querySelectorAll('.pmC').forEach(x => x.remove()), { nb: window.NB && NB.pair ? NB.pair('notifiche').big : -1, dot: (document.querySelector('#mobTop [data-mt="notifiche"] .mtB') || {}).textContent || '' }));
const txt = p => p.evaluate(() => (document.querySelectorAll('.pmC').forEach(x => x.remove()), document.getElementById('cp-notifiche') || {}).innerText || '');
(async () => { const srv = await serve(9010 + Math.floor(Math.random() * 9)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const photo of [true, false]) {
    const extra = (role, { CL, PRO }) => ({ notifications: notifs(CL), profiles: [
      Object.assign({ id: CL(0), role: 'client', name: 'Alessandra Pilloni', pro_id: PRO, created_at: day(40), info: {}, active: true }, photo ? { avatar_path: CL(0) + '/' + PRO + '/profilo.jpg', avatar_url: CL(0) + '/' + PRO + '/profilo.jpg' } : {}),
      { id: PRO, role: 'pro', name: 'Davide Scagnoli', created_at: day(300), coach_code: 'E189C1' }] });
    const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra });
    await p.route(/\/storage\/v1\//, route => { const u = route.request().url();
      if (/object\/sign\//.test(u) && route.request().method() === 'POST') return route.fulfill({ json: { signedURL: '/object/sign/files/foto.png?token=t' } });
      return route.fulfill({ status: 200, contentType: 'image/png', body: PNG }); });
    await p.goto(origin + '/#oggi'); await p.waitForTimeout(4000);
    const av = await p.evaluate(() => { const a = document.querySelector('#mobTop .mtAv'); return a ? { t: a.textContent.trim(), bg: a.style.backgroundImage, vis: !!a.offsetWidth } : null; });
    if (photo) ok(av && av.vis && /foto\.png/.test(av.bg) && av.t === '', 'Tasto account: foto scelta dal cliente al posto delle iniziali', av);
    else ok(av && av.vis && !av.bg && av.t === 'AP', 'Tasto account: iniziali se il cliente non ha una foto', av);
    if (!photo) { ok(!(p._errs || []).length, 'nessun errore JavaScript (senza foto)', p._errs); await p.context().close(); continue; }
    let n = await big(p); const before = n.nb; ok(n.nb > 0 && n.dot === String(n.nb), 'Prima di aprire: campanella col numero delle non lette', n);
    await p.click('#mobTop [data-mt="notifiche"]'); await p.waitForTimeout(3000);
    n = await big(p); ok(n.nb === 0 && n.dot === '', 'Aperta la campanella: numero sparito', n);
    let t = await txt(p); ok(/3 da vedere/.test(t), 'Le righe restano «Da vedere» nella lista', t.slice(0, 200));
    await p.goto(origin + '/#oggi'); await p.waitForTimeout(2500);
    n = await big(p); ok(n.nb === 0 && n.dot === '', 'Uscito da Notifiche: il numero resta a zero', n);
    await p.reload(); await p.waitForTimeout(4000);
    n = await big(p); ok(n.nb === 0 && n.dot === '', 'Dopo ricarica: il numero resta a zero', n);
    await p.goto(origin + '/#notifiche'); await p.waitForTimeout(3000);
    await txt(p); const all = p.locator('#cp-notifiche [data-cli-unread-all]').first();
    ok(await all.count() > 0, 'Pulsante «Segna come non lette» presente');
    if (await all.count()) { await all.click(); await p.waitForTimeout(2000);
      n = await big(p); ok(n.nb >= before && n.nb > 0 && n.dot === String(n.nb), '«Segna come non lette»: il numero torna', n);
      await p.goto(origin + '/#oggi'); await p.waitForTimeout(2500);
      n = await big(p); ok(n.nb >= 3, 'Dopo «Segna come non lette» il numero resta fuori da Notifiche', n); }
    ok(!(p._errs || []).length, 'nessun errore JavaScript', p._errs);
    await p.context().close(); }
  await b.close(); srv.close();
  console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
