// Prova nel browser vero (Chromium): app coach, app cliente, pagina pubblica. Dati su Postgres vero tramite il finto Supabase.
const M = require('./mock'); const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const assert = require('assert');
const WEB = '/home/user/davide-coach-app/web', OUT = '/tmp/t/shots'; fs.mkdirSync(OUT, { recursive: true });
const PRO = '11111111-1111-1111-1111-111111111111', CLI = '22222222-2222-2222-2222-222222222222';
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };
const web = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (/^\/c\/[\w-]+$/.test(p)) p = '/c.html'; if (p === '/') p = '/index.html'; const f = path.join(WEB, p);
  if (!f.startsWith(WEB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const errs = [];
async function ctx(b, uid, mobile) {
  const c = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 });
  await c.route(/https:\/\/cprxonxsgbtfdvszyais\.supabase\.co\/.*/, async route => { const u = route.request().url().replace('https://cprxonxsgbtfdvszyais.supabase.co', 'http://localhost:54321');
    try { const r = await route.fetch({ url: u }); await route.fulfill({ response: r }); } catch (e) { await route.abort(); } });
  await c.route(/^https:\/\/(?!cprxonxsgbtfdvszyais).*/, r => r.abort());
  if (uid) { const tok = M.jwt(uid); await c.addInitScript(([t, id]) => { localStorage.setItem('sb-cprxonxsgbtfdvszyais-auth-token', JSON.stringify({ access_token: t, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id, aud: 'authenticated', role: 'authenticated', email: 'x@t.it' } })); }, [tok, uid]); }
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p;
}
(async () => {
  const srv = await M.start(); await new Promise(ok => web.listen(8099, ok)); const P = M.pool; const B = 'http://localhost:8099';
  for (const s of ['showcase_results', 'showcase_google']) await P.query('truncate ' + s);
  await P.query(`update showcase set data = $1 where slug='davide'`, [JSON.stringify({ title: 'Davide, coach di ricomposizione', tagline: 'Metodo misurabile', reviews: [{ n: 'Luca', t: 'Recensione scritta a mano' }], results: [], services: [], links: {}, leads: true })]);
  const RD = '/tmp/t/files/results/' + CLI; const n0 = fs.existsSync(RD) ? fs.readdirSync(RD).length : 0;
  const b = await chromium.launch();
  // ---- coach ----
  let p = await ctx(b, PRO); await p.goto(B + '/#vetrina'); await p.waitForSelector('#vtGoo .vaBox h3', { timeout: 20000 });
  await p.waitForSelector('#vaQ'); await p.fill('#vaQ', 'Studio Test Coach Milano'); await p.click('#vtGoo [data-g=find]'); await p.click('#vtGoo [data-g=set]');
  await p.waitForSelector('#vtGoo details'); const gtxt = await p.textContent('#vtGoo'); assert(/4,8 · 57 recensioni/.test(gtxt), gtxt); assert(/Vedi tutte le 57 recensioni su Google/.test(gtxt), gtxt); assert(!/Collega il profilo Google Business/.test(gtxt));
  await p.click('#vtAuto [data-r=new]'); await p.selectOption('#vtAuto select[data-f=client]', CLI); await p.waitForSelector('#vtAuto [data-ph]');
  await p.click('#vtAuto [data-m=muscle]'); await p.waitForFunction(() => /kg/.test(document.getElementById('vaPrev')?.textContent || ''));
  const prev = await p.textContent('#vaPrev'); console.log('anteprima coach:', prev); assert(/kg/.test(prev) && /settimane/.test(prev), prev);
  await (await p.$$('#vtAuto [data-ph]'))[0].click(); await (await p.$$('#vtAuto [data-ph]'))[1].click();
  await p.fill('#vtAuto [data-f=caption]', 'Ricomposizione mantenendo i carichi');
  await p.locator('#vtGoo').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/1-coach-vetrina.png' });
  await p.click('#vtAuto [data-r=send]'); await p.waitForSelector('#vtAuto .vaPill.wait'); await p.locator('.vtG').screenshot({ path: OUT + '/2-coach-richiesta.png' });
  const m = await P.query('select body from messages where client_id=$1', [CLI]); assert(m.rows.length >= 1, 'messaggio in chat al cliente');
  // ---- cliente ----
  let c = await ctx(b, CLI, true); await c.goto(B + '/#oggi'); await c.waitForSelector('.vaDlg', { timeout: 20000 }); await c.waitForTimeout(800);
  const dt = await c.textContent('.vaDlg'); assert(/Davide Coach vorrebbe mostrare/.test(dt) && /kg/.test(dt), dt); await c.screenshot({ path: OUT + '/3-cliente-consenso.png' });
  await c.check('.vaDlg input[value=initial]'); await c.click('.vaDlg [data-x=ok]'); await c.waitForSelector('.vaDlg', { state: 'detached', timeout: 20000 });
  const r = (await P.query('select * from showcase_results')).rows[0]; assert.equal(r.status, 'ok'); assert.equal(r.name_mode, 'initial'); assert(r.pub_before && r.pub_after);
  assert.equal(fs.readdirSync(RD).length, n0 + 2);
  // ---- pagina pubblica ----
  for (const [mob, name] of [[true, '4-telefono'], [false, '5-computer']]) {
    const v = await ctx(b, null, mob); await v.goto(B + '/c/davide'); await v.waitForSelector('#risG .res .n'); await v.evaluate(() => document.getElementById('gSen').scrollIntoView());
    await v.waitForSelector('#goo .grev', { timeout: 15000 }); const txt = await v.textContent('main'); assert(/M\. · misurato nell'app/.test(txt) && /57 recensioni su Google/.test(txt) && /Recensione scritta a mano/.test(txt), txt.slice(0, 500));
    await v.waitForTimeout(1500); console.log('NW', await v.$$eval('#risG img', a => a.map(i => i.naturalWidth + ' ' + i.currentSrc.slice(-30)))); await v.locator('#ris').screenshot({ path: `${OUT}/${name}-risultati.png` }); await v.locator('#rec').screenshot({ path: `${OUT}/${name}-recensioni.png` }); await v.context().close(); }
  // ---- revoca dal cliente ----
  console.log('PUB', r.pub_before); const ir = await fetch(r.pub_before.replace('https://cprxonxsgbtfdvszyais.supabase.co','http://localhost:54321')); console.log('IMG', ir.status, ir.headers.get('content-type'), (await ir.arrayBuffer()).byteLength); await c.goto(B + '/#progressi'); await c.waitForSelector('#vaMine [data-v=rev]', { timeout: 15000 }); await c.locator('#vaMine').screenshot({ path: OUT + '/6-cliente-progressi.png' }); await c.click('#vaMine [data-v=rev]');
  await c.waitForTimeout(3000); await c.screenshot({ path: OUT + '/dbg.png' }); console.log(await c.textContent('#vaMine'), (await M.pool.query('select status from showcase_results')).rows); await c.waitForFunction(() => /Non pubblicato/.test(document.getElementById('vaMine')?.textContent || ''));
  assert.equal((await P.query('select status from showcase_results')).rows[0].status, 'revoked'); assert.equal(fs.readdirSync(RD).length, n0, 'foto cancellate alla revoca');
  const v = await ctx(b, null, true); await v.goto(B + '/c/davide'); await v.waitForTimeout(1500); assert.equal(await v.$$eval('#risG .res .n', x => x.length), 0);
  console.log('errori JS pagina:', errs.slice(0, 8)); console.log('UI OK'); await b.close(); srv.close(); web.close(); await P.end();
})().catch(e => { console.error('FALLITO', e.message, '\nerrori pagina:', errs.slice(0, 8)); process.exit(1); });
