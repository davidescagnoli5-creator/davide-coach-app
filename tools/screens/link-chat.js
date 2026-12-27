// Indirizzi https cliccabili nei messaggi: chat, pop-up del coach e messaggio con i piani (Davide 27/12, r337lk): node tools/screens/link-chat.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = __dirname + '/out', CL0 = '00000000-0000-4000-8000-000000000100'; require('fs').mkdirSync(OUT, { recursive: true });
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) bad++; };
const URL1 = 'https://dsmultiverse.com/check-in-strategico';
const msg = (id, body, o) => Object.assign({ id, client_id: CL0, pro_id: PRO, sender: PRO, sender_type: 'coach', kind: 'text', body, file_type: null, created_at: new Date(Date.now() - (20 - id) * 6e4).toISOString(), read_at: null }, o);
(async () => {
  const srv = await serve(9700 + Math.floor(Math.random() * 90)), O = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  for (const w of [390, 1440]) {
    const p = await page(b, { role: 'client', w, h: w < 700 ? 844 : 900, mobile: w < 700, extra: () => ({ messages: [msg(1, `Prenota la call qui: ${URL1}.\nA presto`)] }) });
    await p.goto(O + '/#messaggi'); await p.waitForFunction(() => window.DC && DC.me && window.PLANMSG, null, { timeout: 20000 });
    const f = s => p.evaluate(s => { const d = document.createElement('div'); d.innerHTML = PLANMSG.fmt(s); return { t: d.textContent, a: [...d.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.target]), n: d.querySelectorAll('*:not(a):not(b)').length, on: !!d.querySelector('[onclick],[onmouseover]') }; }, s);
    let r = await f(`Scrivi qui (${URL1}), poi **bene**.`); chk(w + ' link senza la punteggiatura attorno, testo invariato', r.a.length === 1 && r.a[0][0] === URL1 && r.a[0][1] === '_blank' && r.t === `Scrivi qui (${URL1}), poi bene.`, r);
    r = await f('https://a.it/x?a=1&b=2 e **https://b.it/y**'); chk(w + ' parametri e grassetto', r.a.map(x => x[0]).join(' ') === 'https://a.it/x?a=1&b=2 https://b.it/y', r);
    r = await f('https://a.it/"onmouseover="alert(1) <img src=x> javascript:alert(1)'); chk(w + ' niente codice dal testo', r.a.length === 1 && r.a[0][0] === 'https://a.it/' && !r.n && !r.on, r);
    r = await f(O + '/#mappa'); chk(w + ' i link di Meridian restano nella stessa finestra', r.a.length === 1 && r.a[0][1] === '', r);
    const pop = p.locator(`.pmC a[href="${URL1}"]`); await pop.waitFor({ timeout: 15000 }).catch(() => {}); chk(w + ' anche nella finestra che compare all\'apertura', await pop.isVisible().catch(() => false));
    await p.evaluate(id => { document.querySelectorAll('.pmC,.mpuO').forEach(x => x.remove()); window.chatOpen(id); }, PRO);
    const l = p.locator(`#chMs .ch-m a[href="${URL1}"]`).first(); await l.waitFor({ timeout: 15000 }).catch(() => {}); chk(w + ' nella chat il link si vede e si tocca', await l.isVisible().catch(() => false));
    if (await l.count()) { await p.context().route('https://dsmultiverse.com/**', x => x.fulfill({ contentType: 'text/html', body: 'ok' })); await p.evaluate(() => document.querySelectorAll('.mpuO,.pmC,#dcNews,.upd,.instO').forEach(x => x.remove()));
      const [n] = await Promise.all([p.context().waitForEvent('page', { timeout: 6000 }).catch(() => null), l.click()]); chk(w + ' il tocco apre la pagina di prenotazione', !!n && n.url() === URL1, n && n.url()); if (n) await n.close(); }
    await p.screenshot({ path: `${OUT}/link-chat-${w}.png` }); chk(w + ' nessun errore di pagina', !(p._errs || []).length, p._errs); await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? 'ERR ' + bad : 'TUTTO OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
