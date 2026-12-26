// Clienti: di default solo gli attivi, terminati in Archivio clienti, filtro per vederli tutti (Davide 26/12): node tools/screens/clienti-attivi.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/tmp/cliatt'; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) bad++; };
const CL = i => '00000000-0000-4000-8000-0000000001' + String(i).padStart(2, '0');
(async () => {
  const srv = await serve(9900 + Math.floor(Math.random() * 90)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const sub = (id, c, status) => ({ id, pro_id: PRO, client_id: CL(c), name: 'Abbonamento', status, updated_at: new Date(Date.now() - id * 1e6).toISOString() });
  const extra = () => ({ client_subs: [sub(1, 0, 'active'), sub(2, 1, 'ended'), sub(3, 2, 'ended'), sub(4, 3, 'ended'), sub(5, 3, 'active')],
    client_records: [{ id: 1, pro_id: PRO, client_id: CL(1), name: 'Scheda Uno', status: 'attivo', dossier: {}, links: {}, end_date: '2027-05-01' }, { id: 2, pro_id: PRO, client_id: CL(0), name: 'Scheda Zero', status: 'attivo', dossier: {}, links: {} }] });
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const T = w + ': ', p = await page(b, { role: 'pro', w, h, mobile, extra });
    await p.addInitScript(() => { if (!sessionStorage.getItem('t0')) { sessionStorage.setItem('t0', 1); localStorage.setItem('clx:fCl', JSON.stringify('all')); } });
    const go = async k => { await p.evaluate(k => { location.hash = k; }, k); await p.waitForTimeout(1500); };
    const ids = () => p.evaluate(() => [...new Set([...document.querySelectorAll('#caClBody [data-a^="cl:"],#caClBody tr[data-c]')].map(e => (e.dataset.a || 'cl:' + e.dataset.c).slice(3)))]);
    await p.goto(O + '/#clienti'); await p.waitForSelector('#caClBody', { timeout: 20000 }); await p.waitForTimeout(3000);
    let L = await ids();
    chk(T + 'di default niente terminati', L.length > 1 && !L.includes(CL(1)) && !L.includes(CL(2)), L);
    chk(T + 'chi ha rinnovato dopo un abbonamento terminato resta attivo', L.includes(CL(3)) && L.includes(CL(0)), L);
    chk(T + 'dice quanti non sono in elenco', /2 clienti passati/.test(await p.locator('#caPast').innerText()));
    await p.screenshot({ path: path.join(OUT, `clienti-${w}.png`) });
    const n = L.length; await p.evaluate(() => document.querySelector('#caPast [data-clxf]').click()); await p.waitForTimeout(900); L = await ids();
    chk(T + '«Vedi tutti» li mostra', L.length === n + 2 && L.includes(CL(1)) && L.includes(CL(2)), L);
    await p.evaluate(() => document.querySelector('.clxBar [data-clxf="cl|end"]').click()); await p.waitForTimeout(900); L = await ids();
    chk(T + 'filtro «Terminati»: solo loro', L.length === 2 && L.includes(CL(1)) && L.includes(CL(2)), L);
    await go('messaggi'); await go('clienti'); L = await ids();
    chk(T + 'tornando in Clienti si riparte dagli attivi', L.length === n && !L.includes(CL(1)), L);
    await go('archivio'); await p.waitForSelector('#arBox .arK');
    chk(T + 'archivio: tra gli attivi non ci sono', !/Scheda Uno/.test(await p.locator('#arBox .arL').innerText()) && /Scheda Zero/.test(await p.locator('#arBox .arL').innerText()));
    await p.evaluate(() => document.querySelector('#arBox [data-f="ex"]').click()); await p.waitForTimeout(500);
    const t = await p.locator('#arBox .arL').innerText();
    chk(T + 'archivio, Ex clienti: ci sono tutti e due, anche chi non aveva una scheda', /Scheda Uno/.test(t) && (t.match(/abbonamento terminato/g) || []).length === 2, t);
    await p.screenshot({ path: path.join(OUT, `archivio-${w}.png`) });
    await p.evaluate(() => document.querySelector('#arBox [data-r^="c:"]').click()); await p.waitForTimeout(1500);
    chk(T + 'da lì si apre la sua scheda', /abbonamento terminato/.test(await p.locator('.caClientHead').textContent()), await p.evaluate(() => [location.hash, document.querySelector('.caClientHead').textContent]));
    chk(T + 'nessun errore di pagina', !(p._errs || []).length, p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' errori' : 'tutto ok'); process.exit(bad ? 1 : 0);
})();
