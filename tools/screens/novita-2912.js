// Pop-up delle novità del 29/12 (Davide: «arrivano sempre come pop-up ai clienti, sempre con l'immagine?»), r364nv.
// Ogni aggiornamento del giorno ha titolo, spiegazione e schermata vera; il cliente vede solo il suo lato, il professionista entrambi con l'etichetta.
// node tools/screens/novita-2912.js        IMG=1 rigenera le schermate di web/img/novita (nomi inventati: repo pubblico)
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const IMG = !!process.env.IMG, DIR = path.join(__dirname, '../../web/img/novita'), OUT = __dirname + '/out'; fs.mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100', ago = m => new Date(Date.now() - m * 6e4).toISOString(), LINK = 'https://example.com/prenota';
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 600) : '')); if (!c) fail++; };
const food = (name, g, kcal, p, c, f) => ({ name, g, kcal, p, c, f });
const day = (n, note) => ({ n, note, kcal: 1700, p: 110, c: 210, f: 45, meals: [
  { n: 'Colazione', t: '08:00', kcal: 400, p: 20, c: 60, f: 9, note: 'Bevi un bicchiere d\'acqua appena sveglia', foods: [food('Avena', 100, 400, 20, 60, 9)] },
  { n: 'Pranzo', t: '13:00', kcal: 700, p: 45, c: 80, f: 18, foods: [food('Riso', 100, 350, 8, 78, 1), food('Pollo', 200, 175, 18.5, 1, 8.5)] },
  { n: 'Cena', t: '20:00', kcal: 600, p: 45, c: 70, f: 18, foods: [food('Patate', 350, 80, 2, 20, 0), food('Salmone', 200, 160, 19, 0, 9)] }] });
const PLAN = { name: 'Piano', kcal: 1700, p: 110, c: 210, f: 45, nweeks: 1, note: 'Due litri d\'acqua al giorno, uno prima di pranzo', days: [day('Allenamento al mattino', 'Più carboidrati dopo l\'allenamento'), day('Allenamento al pomeriggio', ''), day('Riposo', 'Carboidrati più bassi, verdura a volontà')] };
const PEOPLE = role => { const c = { id: CL0, role: 'client', name: 'Giulia Rossi', pro_id: PRO, prefs: { community: true }, created_at: ago(9e4), active: true, info: {} }, p = { id: PRO, role: 'pro', name: 'Marco Conti', coach_code: 'E189C1', created_at: ago(9e5), prefs: {} }; return role === 'pro' ? [p, c] : [c, p]; };
const SP = [{ id: 18, pro_id: PRO, name: 'Percorso insieme', icon: '💬', descr: 'Il gruppo di chi segue il percorso: domande, richieste e aggiornamenti', parent_id: null, mode: 'open', sort: 1, visible: true, comments: true }];
const HOURS = { pro_id: PRO, booking: false, slot_min: 60, hours: { link: LINK, 1: [['09:00', '13:00']] }, absences: [], kinds: 'Visita' };
const extra = role => () => ({ profiles: PEOPLE(role), pro_hours: [HOURS], meal_plans: [{ id: 1, client_id: CL0, pro_id: PRO, updated_at: ago(0), plan: PLAN }], food_diary: [], com_spaces: SP, client_groups: [], com_comments: [], com_reactions: [],
  com_posts: [{ id: 1, author_name: 'Luca Neri', author: CL0, body: 'Oggi prima corsa da 5 km senza fermarmi!', created_at: ago(30), pro_id: PRO, space_id: 18, group_id: null, pinned: false }],
  messages: [{ id: 1, client_id: CL0, pro_id: PRO, sender: PRO, sender_type: 'coach', kind: 'text', body: 'Ciao Giulia, facciamo il punto a voce questa settimana?', created_at: ago(40), read_at: ago(30) }],
  health_days: [1, 2, 3].map(i => ({ client_id: CL0, user_id: CL0, day: ago(i * 1440).slice(0, 10), data: { weight: 61.4, fat: 22 }, updated_at: ago(0) })) });
const W = (p, ms) => p.waitForTimeout(ms);
async function shoot(b, o) {
  const mk = async (role, hash) => { const p = await page(b, { role, w: 390, h: 844, mobile: true, extra: extra(role) }); await p.route(/rest\/v1\/rpc\/(my_spaces|my_groups)/, r => r.fulfill({ json: /my_spaces/.test(r.request().url()) ? SP.map(s => ({ ...s, can_write: true, can_comment: true })) : [] })); await p.goto(o + '/#' + hash); await W(p, 3500); await p.evaluate(() => document.querySelectorAll('.pmC,.mpuO').forEach(x => x.remove())); return p; };
  const J = (p, s) => p.evaluate(s => document.querySelector(s).click(), s);
  /* dall'inizio di un elemento alla fine di un altro; barre e pulsanti galleggianti restano fuori */
  const cut = async (p, n, a, z, pad = 12) => { await p.evaluate(a => { const st = document.createElement('style'); st.textContent = '#mobTop,#tabs,#ghBar,.ghB,.asB,#asFab,.nvFab{visibility:hidden!important}'; document.head.appendChild(st);
      const e = document.querySelector(a); if (!e.closest('.pfvO,.mtkW')) { e.scrollIntoView({ block: 'start' }); scrollBy(0, -90); }
      [...document.querySelectorAll('body *')].filter(x => { const c = getComputedStyle(x); return c.position === 'fixed' && x.offsetHeight < 200 && !x.contains(e) && !e.contains(x); }).forEach(x => { x.style.setProperty('visibility', 'hidden', 'important'); x.querySelectorAll('*').forEach(y => y.style.setProperty('visibility', 'hidden', 'important')); }); if (document.activeElement) document.activeElement.blur(); }, a); await W(p, 500);
    const r = await p.evaluate(([a, z]) => ({ y: document.querySelector(a).getBoundingClientRect().top, b: document.querySelector(z || a).getBoundingClientRect().bottom }), [a, z]); const y = Math.max(0, r.y - pad), h = Math.min(844 - y, r.b + pad - y); ok(h > 60, 'schermata ' + n, r);
    await p.screenshot({ path: `${DIR}/${n}.jpg`, type: 'jpeg', quality: 82, clip: { x: 0, y, width: 390, height: h } }); };
  const N = async () => mk('client', 'nutrizione'), meal = async p => { await J(p, '[data-lko="meal:1"]'); await W(p, 900); };
  let p = await N(); await cut(p, 'giornata-tendina', '#meals .pvSel', '#meals .lkTile'); await p.context().close();
  p = await N(); await p.selectOption('#meals [data-pvdsel]', '2'); await W(p, 400); await J(p, '[data-pvco]'); await W(p, 500); await J(p, '.mtkW details summary'); await W(p, 400); await cut(p, 'coach-consiglia', '.mtkW > div'); await p.context().close();
  p = await N(); await meal(p); await cut(p, 'pasto-semplice', '#meals .lkCard', '#meals [data-rc]'); await p.context().close();
  p = await N(); await meal(p); await p.click('#meals [data-mtko]'); await W(p, 600); await cut(p, 'aggiungi-alimento', '.pfvO > div'); await p.context().close();
  p = await N(); await meal(p); await p.route(/rest\/v1\/food_diary/, r => r.request().method() === 'GET' ? r.fulfill({ json: p._db || [] }) : r.request().method() === 'POST' ? (p._db = [{ id: 5, created_at: ago(0), ...r.request().postDataJSON() }], r.fulfill({ status: 201, json: p._db[0] })) : r.fulfill({ json: [] }));
  await p.click('#meals [data-mtko]'); await W(p, 300); await p.click('.pfvO [data-more-i="2"]'); await p.fill('.mtkW [data-mtki]', 'Gelato'); await p.fill('.mtkW [data-mtkv="kcal"]', '200'); await p.fill('.mtkW [data-mtkv="c"]', '30'); await p.click('.mtkW [data-mtks]'); await W(p, 5000); await cut(p, 'pasto-riadatta', '#meals .pvAsk'); await p.context().close();
  p = await mk('client', 'messaggi'); if (!await p.locator('#chBook').count()) { await p.locator('#chL [data-p]').first().click(); await W(p, 1200); } await cut(p, 'prenota-call', '#chBook', '#chBook', 190); await p.context().close();
  p = await mk('client', 'oggi'); await cut(p, 'home-dati-veri', '#hmBox', '#kpis'); await p.context().close();
  p = await mk('client', 'community'); await J(p, '#cmBox .cmCo [data-co="18"]'); await W(p, 800); await cut(p, 'community-titolo', '#cmBox .cmF .cmSH', '#cmBox .cmF textarea'); await p.context().close();
  p = await mk('pro', 'agenda'); await p.fill('#cpHours [data-f="link"]', LINK); await cut(p, 'prenota-coach', '#cpHours', '#cpHours [data-f="link"]'); await p.context().close();
}
(async () => { const srv = await serve(9100 + Math.floor(Math.random() * 90)), o = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  if (IMG) { process.env.DSF = '2'; await shoot(b, o); }
  const IDS = ['r364nv', 'r364cm'], C = ['Il pasto sta in una schermata', 'Aggiungi quello che mangi in più, anche con foto o voce', 'La giornata si riadatta', 'Scegli la giornata dal menù', '«Il coach consiglia»', 'Prenota una call dalla chat'], C2 = ['I nomi degli spazi si leggono per intero', 'In Dashboard solo i tuoi dati veri'];
  /* le novità uscite dopo il 29/12 stanno prima in coda: qui risultano già lette, così si controllano ancora tutte quelle del 29/12. Il primo pop-up in assoluto è provato sotto con [null] */
  const NS = fs.readFileSync(path.join(__dirname, '../../web/news.js'), 'utf8').split('const NEWS=[')[1].split("id:'r364nv'")[0], LATER = [...NS.matchAll(/^\{id:'(\w+)'/gm)].map(m => m[1]);
  const open = async (role, w, seen0) => { const seen = seen0[0] === null ? [] : [...LATER.map(i => i + ':' + role + (role === 'pro' ? ':both' : '')), ...seen0], mob = w < 900, x = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: () => { const f = extra(role)(); f.messages = []; f.profiles[0].prefs = { ...f.profiles[0].prefs, newsSeen: seen }; return f; } });
    await x.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k === 'dc-no-popups' ? null : g.call(this, k); }; localStorage.setItem('foodSearchPosChosen', '1'); });
    await x.goto(o + '/#' + (role === 'pro' ? 'dashboard' : 'oggi')); await x.waitForSelector('#dcNews', { timeout: 20000 }); return x; };
  const read = x => x.evaluate(async () => { const c = document.querySelector('.dcNewsC'), P = [...c.children].filter(e => e.matches('.dcNewsP,.dcNewsSec')), I = [...c.querySelectorAll(':scope > .dcNewsP .dcNewsImg')]; I.forEach(i => { i.loading = 'eager'; }); await Promise.all(I.map(i => i.decode().catch(() => {}))); const B = document.querySelector('.dcNewsBx').getBoundingClientRect(), k = document.querySelector('#dcNewsOk').getBoundingClientRect();
    return { h: P.filter(e => e.matches('.dcNewsP')).map(e => (e.querySelector('h4') || {}).textContent), sec: P.filter(e => e.matches('.dcNewsSec')).map(e => e.textContent), img: I.filter(i => i.naturalWidth > 300 && i.getBoundingClientRect().width > 150).length, pts: c.querySelectorAll(':scope > .dcNewsP').length, fit: B.left >= 0 && B.right <= innerWidth && B.top >= 0 && k.bottom <= innerHeight && c.scrollWidth <= c.clientWidth + 1 }; });
  await Promise.all([390, 820, 1440].flatMap(w => ['client', 'pro'].map(async role => { const T = `${role} ${w} `; try {
    const x = await open(role, w, []); let r = await read(x); const pro = role === 'pro';
    ok(C.every(h => r.h.includes(h)) && r.h.includes('Il link per prenotare una call lo metti tu') === pro, T + (pro ? 'vede il suo lato e quello del cliente' : 'vede solo le sue novità'), r.h);
    ok(pro ? r.sec.includes('Professionista') && r.sec.includes('Cliente') : !r.sec.length, T + 'etichette di ruolo giuste', r.sec); ok(r.img === r.pts && r.fit, T + 'ogni punto ha la sua immagine, finestra dentro lo schermo', r); await x.screenshot({ path: `${OUT}/novita2912-${role}-${w}.png` });
    await x.click('#dcNewsOk'); ok(!await x.locator('#dcNews').count(), T + '«Ho capito» chiude'); await x.context().close();
    const y = await open(role, w, [IDS[0] + ':' + role + (pro ? ':both' : '')]); r = await read(y); ok(C2.every(h => r.h.includes(h)) && r.img === r.pts && r.fit, T + 'all\'apertura dopo: Community e Dashboard, con immagini', r); await y.screenshot({ path: `${OUT}/novita2912-b-${role}-${w}.png` }); ok(!(y._errs || []).length, T + 'nessun errore', y._errs); await y.context().close();
    if (LATER.length) { const n = await open(role, w, [null]); r = await read(n); ok(r.pts > 0 && r.img === r.pts && r.fit && !C.some(h => r.h.includes(h)), T + 'la novità più recente esce per prima, con le immagini', r); await n.context().close(); }
    /* 27 e 28/12: due pop-up, sempre con immagini e lato giusto */
    const K = pro ? ':pro:both' : ':client'; for (const [seen, own, proOnly] of [[[...IDS, 'r362sf'], 'Salta un esercizio', ''], [[...IDS, 'r362sf', 'r365al'], 'Chiama qualcuno con @', 'Il numero sulla campanella si azzera']]) {
      const z = await open(role, w, seen.map(i => i + K)); r = await read(z); ok(r.h.includes(own) && r.img === r.pts && r.fit && (!proOnly || r.h.includes(proOnly) === pro) && !r.h.some(h => /guidat/i.test(h)), T + `«${own}»: immagini e lato giusti`, r); await z.screenshot({ path: `${OUT}/novita2912-${seen.length}-${role}-${w}.png` }); await z.context().close(); }
  } catch (e) { ok(false, T + String(e.message || e).split('\n')[0]); } })));
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
