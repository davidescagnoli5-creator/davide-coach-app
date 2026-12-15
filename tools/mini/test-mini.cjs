const { chromium } = require('playwright'); const assert = require('assert'); const fs = require('fs'); const path = require('path');
const W = __dirname + '/../../web';
const idx = fs.readFileSync(W + '/index.html', 'utf8'); const styles = (idx.match(/<style[\s\S]*?<\/style>/g) || []).join('\n');
const page0 = fs.readFileSync('' + __dirname + '/page.html', 'utf8').replace('<link rel="stylesheet" href="/w/style.css">', styles);
(async () => {
  const br = await chromium.launch(); const errs = []; let DB = [], seq = 1; const log = [];
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('http://app.test/**', async r => {
    const u = new URL(r.request().url());
    if (u.pathname === '/p') return r.fulfill({ contentType: 'text/html', body: page0 });
    if (u.pathname.startsWith('/w/')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(W + u.pathname.slice(2)) });
    if (u.pathname === '/sb/rest/v1/mini_events') {
      const m = r.request().method(), h = r.request().headers(); log.push(m + ' ' + u.search);
      assert.equal(h.authorization, 'Bearer TOK'); assert.equal(h.apikey, 'anon');
      if (m === 'POST') { const b = JSON.parse(r.request().postData()); const row = { id: seq++, user_id: 'C1', kind: b.kind, meta: b.meta, at: new Date().toISOString() }; DB.push(row);
        return r.fulfill({ status: 201, contentType: 'application/json', body: h.prefer.includes('representation') ? JSON.stringify([row]) : '' }); }
      if (m === 'DELETE') { const id = +u.searchParams.get('id').slice(3); DB = DB.filter(x => x.id !== id); return r.fulfill({ status: 204, body: '' }); }
    }
    return r.fulfill({ status: 404, body: '' });
  });
  const vis = async (p, hidden) => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  // ---------- CLIENTE ----------
  const c = await ctx.newPage(); c.on('pageerror', e => errs.push('cliente: ' + e.message));
  await c.goto('http://app.test/p?r=client#nutrizione'); await c.evaluate(() => window.__boot()); await c.waitForTimeout(400);
  const kinds = () => DB.map(x => x.kind + (x.meta.s ? ':' + x.meta.s : '') + (x.meta.how ? ':' + x.meta.how : '')).join(',');
  assert.equal(kinds(), 'in:app aperta,sec:nutrizione', 'entrata + sezione iniziale: ' + kinds());
  assert.equal(DB[1].meta.l, 'Piano alimentare', 'nome della sezione dalla barra');
  assert(/Chrome su Linux/.test(DB[0].meta.dev), 'dispositivo: ' + DB[0].meta.dev);
  await c.evaluate(() => window.__boot()); await c.waitForTimeout(300); assert.equal(DB.length, 2, 'un secondo dc-auth non duplica');
  await c.evaluate(() => location.hash = '#messaggi'); await c.waitForTimeout(200);
  await c.evaluate(() => location.hash = '#nutrizione'); await c.waitForTimeout(200);
  assert.equal(kinds(), 'in:app aperta,sec:nutrizione,sec:messaggi', 'sezione una volta per visita: ' + kinds());
  // pausa breve: uscita registrata e poi tolta
  await vis(c, true); await c.waitForTimeout(300); assert(DB.some(x => x.kind === 'out'), 'uscita registrata');
  await vis(c, false); await c.waitForTimeout(300); assert(!DB.some(x => x.kind === 'out'), 'pausa breve: uscita tolta'); assert.equal(DB.filter(x => x.kind === 'in').length, 1, 'nessuna nuova entrata');
  // pausa lunga: uscita resta, nuova entrata
  await vis(c, true); await c.waitForTimeout(300);
  await c.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('miniS:')); const s = JSON.parse(localStorage[k]); s.away -= 5 * 60e3; localStorage[k] = JSON.stringify(s); });
  await c.evaluate(() => { const st = MINI._state(); st.S.away -= 5 * 60e3; }); // stesso oggetto in memoria
  await vis(c, false); await c.waitForTimeout(300);
  assert.equal(kinds().split(',').slice(3).join(','), 'out:app chiusa o in secondo piano,in:ritorno nell\'app,sec:nutrizione', 'pausa lunga: ' + kinds());
  assert(DB.find(x => x.kind === 'out').meta.dur >= 0, 'durata della visita');
  // pagehide dopo hidden non duplica
  await vis(c, true); await c.evaluate(() => dispatchEvent(new Event('pagehide'))); await c.waitForTimeout(300);
  assert.equal(DB.filter(x => x.kind === 'out').length, 2, 'hidden+pagehide = una sola uscita');
  await vis(c, false); await c.waitForTimeout(300); // breve → tolta
  assert.equal(DB.filter(x => x.kind === 'out').length, 1);
  // tasto Esci
  await c.evaluate(() => DC.sb.auth.signOut()); await c.waitForTimeout(300);
  const last = DB[DB.length - 1]; assert.equal(last.kind + ':' + last.meta.how, 'out:tasto Esci', 'uscita col tasto Esci'); assert(await c.evaluate(() => window.__signedOut), 'signOut originale chiamato');
  // riapertura dopo il logout = accesso con password
  await c.evaluate(() => { window.DC = { sb: DC.sb, me: null, prof: null }; dispatchEvent(new Event('dc-auth')); }); await c.evaluate(() => window.__boot()); await c.waitForTimeout(300);
  assert(DB.some(x => x.kind === 'in' && x.meta.how === 'accesso con password'), 'accesso con password: ' + kinds());
  console.log('cliente ok:', kinds());
  // ---------- COACH ----------
  const t0 = Date.now(); const iso = ms => new Date(t0 - ms).toISOString();
  const coachDB = [
    { id: 101, user_id: 'C2', kind: 'in', at: iso(3 * 3600e3), meta: { how: 'app aperta', dev: 'Chrome su Windows', app: 'browser' } },
    { id: 102, user_id: 'C2', kind: 'out', at: iso(2.9 * 3600e3), meta: { how: 'app chiusa', dur: 340 } },
    { id: 103, user_id: 'C2', kind: 'in', at: iso(40 * 60e3), meta: { how: 'app aperta', dev: 'App Meridian Android', app: 'app Android' } },
    { id: 104, user_id: 'C2', kind: 'sec', at: iso(39 * 60e3), meta: { s: 'allenamento', l: 'Allenamento' } },
    ...DB.map(x => Object.assign({}, x, { id: x.id + 1000 }))
  ];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('coach: ' + e.message));
  await p.goto('http://app.test/p?r=pro#notifiche');
  await p.evaluate(d => { window.__DB = d; window.__MSG = [{ id: 9, client_id: 'C1', sender: 'P1', created_at: new Date(Date.now() - 3600e3).toISOString(), read_at: new Date(Date.now() - 600e3).toISOString() }]; window.__boot(); NOTIF.draw(); }, coachDB);
  await p.waitForTimeout(600);
  assert(/Mini notifiche/.test(await p.textContent('#cp-notifiche')), 'riquadro mini notifiche in Da vedere');
  const tot0 = await p.evaluate(() => NB.total()); assert.equal(tot0, 2, 'di base le mini notifiche non toccano il numero rosso (resta 2 dei messaggi)');
  await p.click('#cp-notifiche [data-ntab="mini"]'); await p.waitForSelector('.mnTop');
  const txt = (await p.textContent('#cp-notifiche')).replace(/\s+/g, ' ');
  assert(/Nell'app adesso:.*Luca Bianchi/.test(txt), 'chi è nell\'app adesso: ' + txt.slice(0, 400));
  assert(/Anna Rossi ha chiuso l'app ?tasto Esci/.test(txt), 'uscita con Esci: ' + txt.slice(300, 1200));
  assert(/Luca Bianchi ha usato un dispositivo nuovo/.test(txt), 'dispositivo nuovo ricavato');
  assert(/Anna Rossi ha letto il tuo messaggio/.test(txt), 'messaggio letto');
  assert(/\d\d:\d\d:\d\d/.test(txt), 'orario con i secondi');
  await p.screenshot({ path: '/tmp/coach-mini.png', fullPage: true });
  // filtro gruppo
  await p.click('[data-mng="acc"]'); await p.waitForTimeout(100);
  const rows = await p.$$eval('.mnR .tg', x => [...new Set(x.map(e => e.textContent))]); assert.deepEqual(rows, ['Accessi e uscite'], 'filtro gruppo: ' + rows);
  await p.click('[data-mng="acc"]');
  await p.selectOption('[data-mnc]', 'C2'); await p.waitForTimeout(100);
  assert(!(await p.textContent('.ntBx')).includes('Anna'), 'filtro cliente');
  await p.selectOption('[data-mnc]', 'all');
  // nuovo evento non visto + numero rosso acceso solo per Accessi
  await p.evaluate(() => { const s = MINI._state(); s.EV.unshift({ id: 999, user_id: 'C2', kind: 'out', at: new Date(Date.now() + 5000).toISOString(), meta: { how: 'app chiusa', dur: 60 } }); });
  await p.click('#mnCfg > summary'); await p.check('[data-mnb="acc"]'); await p.uncheck('[data-mns="sec"]'); await p.click('[data-mnact="save"]'); await p.waitForTimeout(700);
  const mp = await p.evaluate(() => DC.prof.prefs.notify.mini); assert(mp.g.acc.badge && mp.g.sec.off, 'scelte salvate');
  assert(!(await p.$('[data-mng="sec"]')), 'gruppo nascosto sparisce');
  const n1 = await p.evaluate(() => MINI.count()); assert(n1 >= 1, 'evento nuovo conta col numero rosso acceso: ' + n1);
  await p.waitForTimeout(600); assert.equal(await p.evaluate(() => NB.total()), 2 + n1, 'totale icona = messaggi + mini');
  await p.click('[data-ntab="mini"]'); await p.waitForTimeout(2600);
  assert.equal(await p.evaluate(() => MINI.count()), 0, 'aprire la scheda le segna viste');
  // niente ridisegni a vuoto
  const n = await p.evaluate(async () => { let k = 0; addEventListener('dc-nb', () => k++); const b = document.getElementById('cp-notifiche'); let m = 0; new MutationObserver(() => m++).observe(b, { childList: true, subtree: true }); await new Promise(r => setTimeout(r, 3000)); return [k, m]; });
  assert.deepEqual(n, [0, 0], 'pagina ferma: ' + n);
  await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: '/tmp/coach-mini-tel.png', fullPage: true });
  assert.deepEqual(errs, []); console.log('coach ok; richieste', log.length); await br.close();
})().catch(e => { console.error('FALLITO', e.message); process.exit(1); });
