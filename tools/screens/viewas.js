// «Vedi come il cliente» (web/viewas.js) con Supabase finto: node tools/screens/viewas.js
// Coach apre la scheda cliente → «Entra nell'app come …» → l'app del cliente si apre nel riquadro con la sessione del cliente,
// nessuna scrittura parte, la sessione del coach resta intatta, «Esci dalla vista» chiude e revoca. Telefono, tablet e computer.
const { serve, page, PRO, fx } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x) : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const OUT = `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const CTOK = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: CL0, session_id: '11111111-2222-4333-8444-555555555555', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.c2lnbmF0dXJh';
const iso = new Date().toISOString(), dd = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const it = ex => ({ ex, sets: 3, reps: '10', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null });
const WK = [
  { id: 1, client_id: CL0, pro_id: PRO, name: 'Scheda Visibile Forza A', note: '', pos: 0, weeks: 6, start_date: dd(-3), archived: false, created_at: iso, updated_at: iso, cycle: null, items: [it(1)] },
  { id: 2, client_id: CL0, pro_id: PRO, name: 'BOZZA Segreta Calisthenics', note: '', pos: 1, weeks: 6, start_date: dd(5), archived: true, created_at: iso, updated_at: iso, cycle: { prog: 'Bozza', st: 'draft' }, items: [it(2)] },
];

async function run(b, origin, [w, h, mob, tag], mode) {
  const p = await page(b, { role: 'pro', w, h, mobile: mob, extra: () => ({ workouts: WK }) });
  const ctx = p.context(); const LOG = { writes: [], ends: 0, logout: 0, rpc: [], clientReads: 0 };
  const CF = Object.assign(fx('client'), { workouts: WK });
  // colori scelti dal cliente nella sua app (Aspetto → profiles.prefs.theme): nella vista devono essere i suoi
  CF.profiles = CF.profiles.map(r => r.id === CL0 ? Object.assign({}, r, { prefs: Object.assign({}, r.prefs || {}, { theme: { txBody: '#123456' } }) }) : r);
  const cuser = { id: CL0, aud: 'authenticated', role: 'authenticated', email: 'cliente@example.com', app_metadata: {}, user_metadata: {}, created_at: iso };
  // richieste fatte con il token del cliente: dati del cliente (come farebbe il database con le sue regole)
  await ctx.route(/supabase\.co/, async route => {
    const rq = route.request(), u = new URL(rq.url()), pth = u.pathname, m = rq.method();
    const auth = rq.headers()['authorization'] || '';
    if (pth.startsWith('/functions/v1/viewas')) {
      const body = JSON.parse(rq.postData() || '{}');
      if (body.action === 'end') { LOG.ends++; return route.fulfill({ json: { ok: true } }); }
      if (mode === 'noacc') return route.fulfill({ status: 404, json: { error: 'Questo cliente non ha ancora un account: entrerà nell\'app al primo accesso.', code: 'noaccount' } });
      return route.fulfill({ json: { access_token: CTOK, refresh_token: 'rt-cliente', expires_at: Math.floor(Date.now() / 1000) + 3600, session_id: '11111111-2222-4333-8444-555555555555', safe: ['consent_state', 'my_spaces', 'my_spaces2', 'my_plan', 'ai_plan_ok', 'gami_board', 'gami_feed', 'my_groups'], name: 'Alessandra Pilloni', client_id: CL0 } });
    }
    if (!auth.includes(CTOK)) return route.fallback();
    if (pth.startsWith('/auth/v1/logout')) { LOG.logout++; return route.fulfill({ status: 204, body: '' }); }
    if (pth.startsWith('/auth/v1/user')) return route.fulfill({ json: cuser });
    if (pth.startsWith('/auth/v1/')) return route.fulfill({ json: { access_token: CTOK, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'rt-cliente', user: cuser } });
    if (pth.startsWith('/rest/v1/rpc/')) { const fn = pth.split('/').pop(); LOG.rpc.push(fn); if (!/^(my_|consent_state|ai_plan_ok|gami_board|gami_feed)/.test(fn)) LOG.writes.push(m + ' ' + pth); return route.fallback(); }
    if (m !== 'GET' && m !== 'HEAD') { LOG.writes.push(m + ' ' + pth); return route.fulfill({ status: 201, json: [] }); }
    if (pth.startsWith('/rest/v1/')) { LOG.clientReads++; const t = pth.split('/')[3]; let rows = (CF[t] || []);
      rows = require('./mock').filt(rows, u.searchParams);
      const one = (rq.headers()['accept'] || '').includes('pgrst.object');
      return route.fulfill({ json: one ? (rows[0] || null) : rows, headers: { 'content-range': `0-${rows.length}/${rows.length}` } }); }
    return route.fallback();
  });
  // le richieste che un riquadro in sola lettura non deve mai mandare (scritture) restano nel registro anche via rpc POST
  await p.goto(`${origin}/#clienti`); await p.waitForTimeout(2500);
  const coachTok0 = await p.evaluate(() => localStorage.getItem('sb-cprxonxsgbtfdvszyais-auth-token'));
  await p.evaluate(id => window.COACHAPP && COACHAPP.open(id), CL0);
  const btn = p.locator('[data-a^="viewas:"]').first();
  await btn.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}); // r223: attesa reale, la scheda può aprirsi oltre 1,2s
  ok(await btn.isVisible(), tag + ' pulsante «Entra nell\'app come» nella scheda cliente', await btn.count());
  ok(/Entra nell'app come Alessandra|Vedi come cliente/.test(await btn.textContent().catch(() => '')) && await btn.isVisible(), tag + ' pulsante Vedi come cliente visibile in cima alla scheda'); // r186 Muse: etichetta corta
  ok(await p.locator('[data-a^="asclient:"]').count() === 1, tag + ' riepilogo di prima ancora disponibile');
  if (mode === 'main' && tag === 'desk') await p.screenshot({ path: `${OUT}/va-${tag}-scheda.png` });
  await btn.click();
  if (mode === 'noacc') {
    await p.waitForTimeout(1500);
    ok(await p.locator('#vaO').count() === 0, tag + ' senza account: nessun riquadro vuoto');
    ok(await p.locator('.plO #caAsC').count() === 1, tag + ' senza account: si apre il riepilogo di sempre');
    await p.context().close(); return;
  }
  await p.waitForSelector('#vaO iframe', { timeout: 8000 });
  const fr = p.frameLocator('#vaO iframe');
  const fh = await p.waitForFunction(() => { const f = document.querySelector('#vaO iframe'); const w = f && f.contentWindow; return w && w.DC && w.DC.me && w.DC.prof ? 1 : 0; }, null, { timeout: 15000 }).then(() => 1, () => 0);
  ok(fh, tag + ' l\'app del cliente parte nel riquadro');
  await p.waitForTimeout(2500);
  const inner = await p.evaluate(() => { const w = document.querySelector('#vaO iframe').contentWindow; return { me: w.DC.me.id, role: w.DC.prof.role, hash: w.location.hash, coachMenu: [...w.document.querySelectorAll('[data-k="dashboard"],[data-k="clienti"]')].some(a => a.offsetParent), clientMenu: [...w.document.querySelectorAll('[data-k="oggi"]')].some(a => a.offsetParent) }; });
  ok(inner.me === CL0 && inner.role === 'client', tag + ' dentro il riquadro è il cliente', inner);
  ok(inner.clientMenu && !inner.coachMenu, tag + ' menu del cliente, non del coach', inner);
  const look = await p.evaluate(() => { const w = document.querySelector('#vaO iframe').contentWindow; return { fg: w.getComputedStyle(w.document.body).color, cal: !!w.document.querySelector('[data-k="calendario"],[data-k="calcliente"],[data-k="agenda"]'), n: w.document.querySelectorAll('nav#tabs a[data-k]').length, coachFg: getComputedStyle(document.body).color }; });
  ok(look.fg === 'rgb(18, 52, 86)', tag + ' colori personalizzati del cliente applicati nella vista', look);
  ok(look.coachFg !== look.fg, tag + ' i colori del coach restano i suoi', look);
  ok(look.n >= 8, tag + ' tutte le sezioni del cliente nella barra', look.n);
  const outer = await p.evaluate(() => ({ me: window.DC && DC.me && DC.me.id, tok: localStorage.getItem('sb-cprxonxsgbtfdvszyais-auth-token') }));
  ok(outer.me === PRO && outer.tok === coachTok0, tag + ' la sessione del coach resta la sua');
  ok(await p.locator('#vaO .vaBar').isVisible() && /Alessandra Pilloni/.test(await p.locator('#vaO .vaBar').textContent()), tag + ' barra «Stai vedendo l\'app come …» visibile');
  if (w >= 900) ok(await p.locator('#vaO [data-vam]').count() === 2, tag + ' scelta Telefono / Schermo intero'); else ok(!(await p.locator('#vaO .vaSeg').isVisible()), tag + ' su telefono niente scelta dimensione');
  await p.screenshot({ path: `${OUT}/va-${tag}-oggi.png` });
  // allenamento: la bozza resta nascosta come per il cliente
  await p.evaluate(() => { document.querySelector('#vaO iframe').contentWindow.location.hash = '#allenamento'; }); await p.waitForTimeout(2200);
  const wtxt = await p.evaluate(() => document.querySelector('#vaO iframe').contentWindow.document.body.innerText);
  ok(/Scheda Visibile Forza A/.test(wtxt), tag + ' allenamento: la scheda del cliente si vede', wtxt.slice(0, 200));
  ok(!/BOZZA Segreta/.test(wtxt), tag + ' allenamento: la bozza del coach non si vede'); if (/BOZZA Segreta/.test(wtxt) && process.env.DBG) console.log('CTX', wtxt.slice(Math.max(0, wtxt.indexOf('BOZZA') - 300), wtxt.indexOf('BOZZA') + 100));
  await p.screenshot({ path: `${OUT}/va-${tag}-allenamento.png` });
  // nessuna scrittura: messaggio, diario, rpc che scrive, file
  const wr0 = LOG.writes.length;
  const res = await p.evaluate(async () => { const w = document.querySelector('#vaO iframe').contentWindow, sb = w.DC.sb;
    w.dispatchEvent(new PointerEvent('pointerdown'));
    const a = await sb.from('messages').insert({ client_id: w.DC.me.id, body: 'prova' }).select();
    const b2 = await sb.from('food_diary').update({ g: 1 }).eq('id', 1);
    const c = await sb.rpc('gami_refresh');
    const d = await sb.rpc('my_spaces');
    const e = await sb.storage.from('files').upload(w.DC.me.id + '/x.txt', new Blob(['x']));
    const f = await w.fetch('/api/coach', { method: 'POST', body: '{}' }).then(r => r.status);
    return { a: !!a.error, b: !!b2.error, c: !!c.error, e: !!(e && e.error), f }; });
  await p.waitForTimeout(600);
  ok(LOG.writes.length === wr0, tag + ' nessuna scrittura arriva al server (messaggi, diario, funzioni, file, AI)', LOG.writes.slice(wr0));
  ok(LOG.rpc.includes('my_spaces') && !LOG.rpc.includes('gami_refresh'), tag + ' funzioni di sola lettura sì, quelle che scrivono no', LOG.rpc);
  ok(await p.locator('#vaO .vaMsg').count() === 1, tag + ' avviso «qui non si salva niente» dopo un tentativo di salvataggio');
  ok(LOG.writes.filter(x => /mini_events|push|last_seen/.test(x)).length === 0, tag + ' nessun accesso del cliente registrato');
  // uscita
  await p.locator('#vaO [data-x]').click(); await p.waitForTimeout(2200);
  ok(await p.locator('#vaO').count() === 0, tag + ' «Esci dalla vista» chiude il riquadro');
  ok(LOG.ends === 1, tag + ' sessione del cliente revocata all\'uscita', LOG.ends);
  ok(LOG.logout >= 1, tag + ' il riquadro chiude la sua sessione', LOG.logout);
  ok(await p.evaluate(() => !sessionStorage.getItem('dcViewAs')), tag + ' token della vista cancellato dal browser');
  const after = await p.evaluate(() => ({ me: DC.me && DC.me.id, hash: location.hash, tok: localStorage.getItem('sb-cprxonxsgbtfdvszyais-auth-token') }));
  ok(after.me === PRO && after.tok === coachTok0 && /^#clienti(\?|$)/.test(after.hash), tag + ' si torna alla scheda del coach come prima', after);
  // tasto indietro del telefono: dentro la vista chiude dalla pagina iniziale del cliente
  await btn.click(); await p.waitForSelector('#vaO iframe', { timeout: 8000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(2200);
  ok(await p.locator('#vaO').count() === 0, tag + ' tasto indietro dalla pagina iniziale del cliente chiude la vista');
  // r204: dentro la vista, la finestra account (pulsante in alto o nome in fondo alla barra) porta sempre al profilo del coach,
  // anche se la sessione del cliente nel riquadro è scaduta («Non sei collegato» con Accedi bloccava nella vista)
  for (const expire of [false, true]) {
    await btn.click(); await p.waitForSelector('#vaO iframe', { timeout: 8000 }); await p.waitForTimeout(2500);
    const frm = p.frames().find(f => /viewas=1/.test(f.url()));
    if (expire) { await frm.evaluate(() => { window.DC = Object.assign({}, window.DC, { me: null, prof: null }); dispatchEvent(new Event('dc-auth')); }); await p.waitForTimeout(300); }
    await frm.evaluate(() => window.ACCOUNT && window.ACCOUNT.open()); await p.waitForTimeout(500);
    const back = frm.locator('.accS [data-a="vaback"]');
    ok(await back.isVisible().catch(() => false), tag + ' finestra account nella vista: «Torna al tuo profilo»' + (expire ? ' (sessione scaduta)' : ''));
    await back.click().catch(() => {}); await p.waitForTimeout(2500);
    ok(await p.locator('#vaO').count() === 0 && await p.evaluate(() => !!(DC.me && DC.prof && DC.prof.role === 'pro')), tag + ' «Torna al tuo profilo» chiude la vista e resta il coach' + (expire ? ' (sessione scaduta)' : ''));
  }
  const errs = (p._errs || []).filter(e => !/postgres_changes/.test(e)); // «postgres_changes after subscribe()» c'è già su main col Supabase finto
  ok(!errs.length, tag + ' nessun errore JavaScript', errs);
  await p.context().close();
}

(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const dev of [[1440, 900, false, 'desk'], [1480, 924, true, 'tabletorizz'], [1024, 1366, true, 'tablet'], [390, 844, true, 'tel']]) await run(b, origin, dev, 'main');
  await run(b, origin, [1440, 900, false, 'desk-noacc'], 'noacc');
  await b.close(); srv.close(); console.log(fail ? `\n${fail} controlli falliti` : '\nTutto OK'); process.exit(fail ? 1 : 0);
})();
