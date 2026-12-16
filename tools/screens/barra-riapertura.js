const R='/home/user/davide-coach-app/tools/screens/'; const { serve, page, fx } = require(R+'mock'); const { chromium } = require('playwright');
const CLID = fx('client').profiles[0].id;
(async () => { const srv = await serve(9700 + Math.floor(Math.random()*200)); const port = srv.address().port; const b = await chromium.launch();
  const ordA = ['k:oggi','k:nutrizione','k:allenamento'], ordB = ['k:allenamento','k:nutrizione','k:oggi'];
  let server = { navEdit: { side: { order: [], vis: {}, items: [] }, tabs: { order: ordB, vis: {}, items: [] } },
    theme: { el: { 'nav:tabs:k:allenamento': { bg: '#c62828' }, 'nav#tabs>a:nth-of-type(40)||Nutrizione': { bg: '#0f9d6e' }, 'nav#tabs>a:nth-of-type(5)||Oggi': { bg: '#111111' }, 'nav#tabs>a:nth-of-type(9)||Oggi': { bg: '#222222' } } } };
  const patches = [];
  const p = await page(b, { role: 'client', w: 393, h: 800, mobile: true, extra: () => ({}) });
  await p.context().route(/rest\/v1\/profiles/, async route => { const rq = route.request();
    if (rq.method() === 'PATCH') { const body = JSON.parse(rq.postData()); patches.push(body); if (body.prefs) server = body.prefs; return route.fulfill({ status: 204, body: '' }); }
    const one = (rq.headers()['accept'] || '').includes('pgrst.object'); const base = fx('client').profiles.map(x => Object.assign({}, x));
    const me = Object.assign(base[0], { prefs: JSON.parse(JSON.stringify(server)) }); const rows = [me, ...base.slice(1)];
    const id = new URL(rq.url()).searchParams.get('id'); const f = id ? rows.filter(r => 'eq.' + r.id === id) : rows;
    return route.fulfill({ json: one ? (f[0] || null) : f }); });
  // visita precedente: profilo in cache con l'ordine vecchio A
  await p.goto(`http://localhost:${port}/#oggi`); await p.waitForTimeout(3000);
  await p.evaluate(async ([id, ordA]) => { const pr = JSON.parse(JSON.stringify(DC.prof)); pr.prefs = { navEdit: { side: { order: [], vis: {}, items: [] }, tabs: { order: ordA, vis: {}, items: [] } } }; await SWR.set('prof:' + id, pr); localStorage.removeItem('dcNavE:' + id); }, [CLID, ordA]);
  await p.reload(); await p.waitForTimeout(5000); await p.addStyleTag({ content: '.upd,[class^=pm]{display:none!important}' });
  const ord = await p.evaluate(() => ['oggi','nutrizione','allenamento'].map(k => { const a = document.querySelector(`#tabs>a[data-k="${k}"]`); return k + '=' + (a ? a.style.order : '?'); }));
  console.log('ordine dopo riapertura (atteso allenamento<nutrizione<oggi):', ord.join(' '));
  const col = await p.evaluate(() => ['allenamento','nutrizione','oggi'].map(k => { const a = document.querySelector(`#tabs>a[data-k="${k}"]`); return k + '=' + (a ? getComputedStyle(a).backgroundColor : '?'); }));
  console.log('colori:', col.join(' '));
  // cambio colore dal modulo tema: non deve riportare indietro la barra
  server.extra = 'altro dispositivo';
  await p.evaluate(() => TH.setEl('nav:tabs:k:oggi', { bg: '#1565c0' })); await p.waitForTimeout(1500);
  const last = patches[patches.length - 1]; console.log('patch tema: navEdit ok', JSON.stringify(last && last.prefs.navEdit.tabs.order) === JSON.stringify(ordB), 'extra kept', last && last.prefs.extra);
  const cached = await p.evaluate(id => SWR.get('prof:' + id).then(x => x && x.prefs && x.prefs.navEdit && x.prefs.navEdit.tabs.order), CLID); console.log('cache aggiornata', JSON.stringify(cached));
  await p.screenshot({ path: '/tmp/barra-riapertura-393.png' });
  console.log('errs', (p._errs || []).filter(e => !/postgres_changes/.test(e)).slice(0, 3)); await b.close(); srv.close(); })();
