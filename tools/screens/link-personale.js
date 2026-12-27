// Primo accesso solo dal link personale (Davide 26/12, scheda «Link personale per ognuno»): node tools/screens/link-personale.js
// Coach: elenco di chi non è mai entrato, link preparati tutti insieme, WhatsApp sul numero giusto, link che resistono alla ricarica. Cliente: messaggio chiaro dal link universale.
const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/tmp/linkpers'; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (x !== undefined && !c ? ' ' + JSON.stringify(x) : '')); if (!c) bad++; };
const id = n => '00000000-0000-4000-8000-0000000009' + String(n).padStart(2, '0');
const D = n => new Date(Date.now() + n * 864e5).toISOString();
(async () => {
  const srv = await serve(9500 + Math.floor(Math.random() * 300)), O = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const row = (n, name, o = {}) => ({ client_id: id(n), placeholder_id: null, name, email: `c${n}@example.com`, kind: 'esistente', link_at: null, expires_at: null, used_at: null, activated: true, signed_in: false, phone: null, ...o });
  const DB = [row(1, 'Mario Rossi', { phone: '+39 333 000 0001' }), row(2, 'Anna Bianchi', { phone: '333 0000002' }), row(3, 'Luca Neri', { link_at: D(-1), expires_at: D(59) }), row(4, 'Sofia Verdi', { signed_in: true, last_seen: D(-1) }), row(5, 'Carla Gialli', { ended: true }), row(6, 'Piero Blu', { signed_in: true, last_seen: D(-9), link_at: D(-1), expires_at: D(59) })];
  const calls = []; let n = 0;
  const c = await page(b, { role: 'pro', w: 390, h: 844, mobile: true });
  await c.context().route(/\/rest\/v1\/rpc\/pro_client_(links|personal_link)/, async r => {
    if (/pro_client_links/.test(r.request().url())) return r.fulfill({ json: DB });
    const q = JSON.parse(r.request().postData()).p_client; calls.push(q); const x = DB.find(d => d.client_id === q); x.link_at = D(0); x.expires_at = D(60); x.used_at = null;
    return r.fulfill({ json: { client_id: q, name: x.name, email: x.email, token: 'ac1.tok' + (++n), kind: 'esistente', expires_at: x.expires_at } }); });
  const open = async () => { await c.goto(O + '/#clienti'); await c.waitForSelector('#ciBox', { state: 'attached', timeout: 20000 }); await c.waitForTimeout(1500); await c.evaluate(() => { document.querySelectorAll('.pmC,.upd,.instO').forEach(e => e.remove()); const x = document.getElementById('ciBox'); x.dataset.ptOpen = '1'; x.classList.remove('ptHide'); x.scrollIntoView(); }); };
  const txt = () => c.locator('#ciNever').innerText();
  await open();
  chk('conta gli attivi mai entrati o fermi da più di 7 giorni', /4 clienti attivi da far entrare/.test(await txt()) && /Piero Blu/.test(await txt()) && /ultimo accesso il/.test(await txt()), await txt());
  chk('chi ha l\'abbonamento terminato non è da invitare', !/Carla/.test(await txt()) && /abbonamento terminato/.test(await c.locator('#ciBox').innerText()));
  chk('chi è già entrato non è nel riquadro ma resta in elenco', !/Sofia/.test(await txt()) && /Sofia Verdi/.test(await c.locator('#ciBox').innerText()));
  chk('nessun link creato senza toccare il pulsante', calls.length === 0);
  await c.click('#ciNever [data-ci="prepall"]'); await c.waitForFunction(() => /2 link pronti/.test(document.getElementById('ciBox').innerText), null, { timeout: 8000 });
  chk('prepara solo chi non ha già un link valido', calls.join() === [id(1), id(2)].join(), calls);
  const wa = await c.locator('#ciNever a[href^="https://wa.me/"]').evaluateAll(L => L.map(a => a.getAttribute('href')));
  chk('messaggio: nome, cosa è Meridian e link', wa.every(h => /^Ciao (Mario|Anna|Luca|Piero)[,!].*Meridian, la mia app.*link personale.*\?primo=/.test(decodeURIComponent(h.split('text=')[1]))), wa.map(h => decodeURIComponent(h.split('text=')[1])));
  { const src = require('fs').readFileSync(require('path').join(__dirname, '../../web/clientinvite.js'), 'utf8'), wish = eval(src.match(/const wish = (.*);\n/)[1]);
    chk('auguri del giorno giusto, nessuno a febbraio', wish(new Date(2026, 11, 26)) === ', buon Santo Stefano' && wish(new Date(2026, 11, 27)) === ', buone feste' && wish(new Date(2027, 0, 1)) === ', buon anno' && wish(new Date(2027, 1, 3)) === ''); }
  chk('WhatsApp si apre sul numero del cliente, col suo link', wa.length === 2 && /^https:\/\/wa\.me\/393330000001\?/.test(wa[0]) && /primo%3Dac1\.tok1/.test(wa[0]) && /primo%3Dac1\.tok2/.test(wa[1]), wa);
  chk('numero senza prefisso: WhatsApp chiede a chi mandarlo', /^https:\/\/wa\.me\/\?/.test(wa[1] || ''), wa[1]);
  await c.evaluate(() => { const a = document.querySelector('#ciNever a[href^="https://wa.me/"]'); a.addEventListener('click', e => e.preventDefault()); a.click(); }); await c.waitForTimeout(900);
  chk('segna a chi l\'hai mandato', /mandato il/.test(await txt()));
  await c.screenshot({ path: path.join(OUT, 'coach.png') });
  await c.reload(); await open();
  chk('dopo una ricarica i link pronti ci sono ancora', (await c.locator('#ciNever a[href^="https://wa.me/"]').count()) === 2 && /mandato il/.test(await txt()) && calls.length === 2);
  DB[0].expires_at = D(61); await c.reload(); await open();
  chk('link rigenerato altrove: quello vecchio non si propone più', (await c.locator('#ciNever a[href^="https://wa.me/"]').count()) === 1);
  chk('nessun errore di pagina (coach)', !(c._errs || []).length, c._errs);

  // cliente dal link universale
  const cli = async reply => { const x = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); let good = '';
    await x.route(/supabase\.co|\/api\//, r => { const u = r.request().url();
      if (/rpc\/ac_generic_info/.test(u)) return r.fulfill({ json: { ok: true, coach_name: 'Coach Prova' } });
      if (/rpc\/ac_generic_claim/.test(u)) return r.fulfill({ json: reply });
      if (/auth\/v1\/token/.test(u)) return r.fulfill({ status: 400, json: { error: 'invalid_grant', msg: 'Invalid login credentials' } });
      if (/realtime/.test(u)) return r.abort(); return r.fulfill({ json: /rest\/v1\/rpc/.test(u) ? null : [] }); });
    const p = await x.newPage(); await p.goto(O + '/?coach=VUUVTM&accesso=1'); await p.waitForSelector('#chN', { timeout: 20000 }); await p.waitForTimeout(1500);
    await p.fill('#chN', 'Mario Rossi'); await p.fill('#chE', 'c1@example.com'); await p.fill('#chP', 'Password123'); await p.evaluate(() => document.getElementById('chF').requestSubmit()); await p.waitForTimeout(1200);
    good = await p.locator('#chErr').innerText(); await p.screenshot({ path: path.join(OUT, (reply.mode || 'errore') + '.png') }); await x.close(); return good; };
  const m = await cli({ mode: 'personal', coach_name: 'Coach Prova' });
  chk('mai entrato: gli dice di chiedere il link personale', /link personale/.test(m) && /Coach Prova riceve/.test(m), m);
  const t = await cli({ error: 'Troppi tentativi: riprova tra qualche minuto oppure usa il link personale del tuo coach.' });
  chk('troppi tentativi: messaggio chiaro', /Troppi tentativi/.test(t), t);
  await b.close(); srv.close();

  // lato server
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/link-personale-primo-accesso.sql'), 'utf8');
  const g = sql.slice(sql.indexOf('function public.ac_generic_claim'), sql.indexOf('revoke all on function public.ac_generic_claim'));
  chk('ac_generic_claim non cambia mai la password di un profilo esistente', !/update auth\.users/i.test(g));
  chk('dopo il conteggio del tentativo nessuna eccezione', !/raise exception/.test(g.slice(g.indexOf('insert into public.ac_attempts'))));
  console.log(bad ? bad + ' errori' : 'tutto ok'); process.exit(bad ? 1 : 0);
})();
