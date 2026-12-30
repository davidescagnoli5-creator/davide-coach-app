// r369, segnalazioni di Diego 30/12/2026: notifiche divise lette/non lette (coach e cliente),
// nota esercizio grande che cresce, superserie evidenti su riquadri e scheda.
// node tools/screens/diego-3012.js        IMG=1 rifà le schermate delle novità
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const CL = '00000000-0000-4000-8000-000000000100', now = Date.now(), ago = m => new Date(now - m * 6e4).toISOString();
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 500) : '')); if (!c) fail++; };
const IMG = process.env.IMG && __dirname + '/../../web/img/novita/', OUT = __dirname + '/out/'; require('fs').mkdirSync(OUT, { recursive: true });
const shot = async (p, w, name) => { await p.waitForTimeout(IMG ? 1500 : 0); await p.screenshot({ path: `${OUT}diego-${name}-${w}.png` }); if (IMG && w === 390) await p.screenshot({ path: `${IMG}diego-${name}.jpg`, type: 'jpeg', quality: 80 }); };
const EXS = [
  { id: 1, name: 'Panca piana', notes: 'Scapole addotte.' },
  { id: 2, name: 'Rematore con manubrio', notes: 'Schiena neutra.' },
  { id: 3, name: 'Curl con bilanciere', notes: '' }];
const extra = () => () => ({
  profiles: [{ id: CL, role: 'client', name: 'Giulia Rossi', pro_id: PRO, created_at: ago(9e4), active: true, info: {}, prefs: {} },
    { id: PRO, role: 'pro', name: 'Marco Conti', coach_code: 'E189C1', created_at: ago(9e5), prefs: {} }],
  exercises: EXS, exercise_notes: [],
  messages: [
    { id: 1, client_id: CL, pro_id: PRO, sender: CL, body: 'Domanda sul carico di oggi', created_at: ago(30), read_at: null },
    { id: 2, client_id: CL, pro_id: PRO, sender: PRO, body: 'Risposta del coach', created_at: ago(20), read_at: ago(15) }],
  workout_logs: [
    { id: 7, client_id: CL, pro_id: PRO, workout_id: 50, name: 'Upper 1', done_at: ago(120), seen_at: null, data: [{ ex: 1, name: 'Panca piana', sets: [{ load: 60, reps: 8, done: true }] }] },
    { id: 8, client_id: CL, pro_id: PRO, workout_id: 50, name: 'Upper 1', done_at: ago(3 * 1440), seen_at: ago(2 * 1440), data: [{ ex: 1, name: 'Panca piana', sets: [{ load: 55, reps: 8, done: true }] }] }],
  workouts: [{ id: 50, client_id: CL, pro_id: PRO, name: 'Upper 1', note: '', pos: 0, weeks: 1, start_date: null, archived: false, created_at: ago(9e4), updated_at: ago(9e4), cycle: null,
    items: [
      { ex: 1, sets: 3, reps: '8', rest: 0, load: '', step: 0, note: 'Carico: 60 kg · Superserie A' },
      { ex: 2, sets: 3, reps: '10', rest: 90, load: '', step: 0, note: 'Superserie A' },
      { ex: 3, sets: 3, reps: '12', rest: 60, load: '', step: 0, note: '' }] }],
  notifications: [
    { id: 1, user_id: CL, title: 'Nuovo piano', body: 'Il piano è pronto', category: 'nutrizione', type: 'plan', url: '/#nutrizione', created_at: ago(60), read_at: null },
    { id: 2, user_id: CL, title: 'Risposta su un esercizio', body: 'Bravo, continua così', category: 'allenamento', type: 'note', url: '/#allenamento', created_at: ago(90), read_at: ago(30) },
    { id: 3, user_id: CL, title: 'Check-in', body: 'Compila il check', category: 'checkin', type: 'check', url: '/#checkin', created_at: ago(120), read_at: null }],
});
/* superserie A in due blocchi vicini: restano due coppie, non un gruppo da quattro */
const blk = () => { const d = extra()(), W = d.workouts[0], B = [{ id: 'f', n: 'Forza' }, { id: 'c', n: 'Complementari' }], i = (ex, note, b) => ({ ex, sets: 3, reps: '8', rest: 90, load: '', step: 0, note, blk: b });
  W.items = [i(1, 'Superserie A', B[0]), i(2, 'Superserie A', B[0]), i(3, 'Superserie A', B[1]), i(1, 'Superserie A', B[1])]; return d; };
(async () => { const srv = await serve(9300 + Math.floor(Math.random() * 90)), o = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  const go = async (role, w, hash, ex) => { const mob = w < 900, p = await page(b, { role, w, h: mob ? 844 : 900, mobile: mob, extra: ex || extra() }); await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pmC{display:none!important}'; document.head.appendChild(s); })); await p.goto(o + '/#' + hash); await p.waitForTimeout(2600); return p; };
  for (const w of [390, 1280]) {
    /* cliente: notifiche divise */
    let p = await go('client', w, 'notifiche');
    let seg = p.locator('[data-cli-read]');
    ok(await seg.count() === 3, w + ' cliente: tasti Tutte/Non lette/Lette', await seg.count());
    ok(/Tutte \(3\)/.test(await seg.nth(0).innerText()) && /Non lette \(2\)/.test(await seg.nth(1).innerText()) && /Lette \(1\)/.test(await seg.nth(2).innerText()), w + ' cliente: conteggi veri 3/2/1', await seg.allInnerTexts());
    await shot(p, w, 'notifiche');
    await seg.nth(1).click(); await p.waitForTimeout(300);
    let rows = await p.evaluate(() => [...document.querySelectorAll('.ntList .ntRow')].map(r => r.classList.contains('rd')));
    ok(rows.length === 2 && rows.every(x => !x), w + ' cliente: «Non lette» mostra solo le 2 da vedere', rows);
    await p.locator('[data-cli-read="read"]').click(); await p.waitForTimeout(300);
    rows = await p.evaluate(() => [...document.querySelectorAll('.ntList .ntRow')].map(r => r.classList.contains('rd')));
    ok(rows.length === 1 && rows[0] && await p.locator('[data-cli-unread]').count() === 1, w + ' cliente: «Lette» mostra la letta con «Non letta»', rows);
    await p.locator('[data-cli-read="all"]').click(); await p.waitForTimeout(300);
    ok(await p.locator('.ntList .ntRow').count() === 3, w + ' cliente: «Tutte» rimette le 3');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), w + ' cliente: pagina non sborda');
    ok(!(p._errs || []).length, w + ' cliente notifiche: nessun errore', p._errs);
    await p.context().close();
    /* cliente: allenamento, superserie + nota grande */
    p = await go('client', w, 'allenamento');
    const card = p.locator('[data-w="50"]').first(); if (await card.count()) await card.click(); else await p.locator('[data-ow="50"]').first().click();
    await p.waitForTimeout(900);
    let tiles = await p.evaluate(() => [...document.querySelectorAll('.tr-tile')].map(t => { const s = t.querySelector('.dgSuperTag'); return s ? s.textContent.trim() : ''; }));
    ok(tiles.length === 3 && /Superserie A · 1\/2/.test(tiles[0]) && /Superserie A · 2\/2/.test(tiles[1]) && tiles[2] === '', w + ' superserie: etichetta solo sui due abbinati', tiles);
    await p.locator('.tr-tile').first().evaluate(e => { e.scrollIntoView({ block: 'start' }); scrollBy(0, -90); }); await shot(p, w, 'superserie');
    await p.locator('[data-sess-start]').click(); await p.waitForTimeout(1200);
    const bar = p.locator('.tr-ex[data-k="0"] .dgSuperBar');
    ok(await bar.count() === 1 && /Rematore con manubrio/.test(await bar.innerText()) && /senza recupero/.test(await bar.innerText()), w + ' superserie: scheda dice con chi alternare', await bar.count() && await bar.innerText());
    const note = p.locator('.tr-ex[data-k="0"] textarea[data-f="note"]');
    ok(await note.count() === 1, w + ' nota esercizio: textarea, non riga singola');
    const h0 = await note.evaluate(e => e.getBoundingClientRect().height);
    ok(h0 >= 90, w + ' nota esercizio: alta almeno 90px', h0);
    await note.click(); await note.fill('Prima riga della nota.\nSeconda riga: il carico era giusto ma nelle ultime ripetizioni ho perso la posizione delle scapole, la prossima volta resto più leggero e controllo la discesa per tre secondi pieni. Terza riga: anche il respiro va sistemato, inspiro in discesa ed espiro in spinta. Quarta riga: la prossima seduta provo lo stesso carico ma con una ripetizione in più sulla prima serie. Quinta riga: se il gomito dà fastidio lo scrivo subito qui.');
    await p.waitForTimeout(400);
    const st = await note.evaluate(e => ({ h: e.getBoundingClientRect().height, v: e.value.length, caret: e.selectionStart, draft: Object.keys(localStorage).some(k => (localStorage.getItem(k) || '').includes('Prima riga')) }));
    ok(st.h > h0 && st.v > 120 && st.caret === st.v, w + ' nota esercizio: cresce col testo, cursore a fine frase', st);
    await note.evaluate(e => { e.scrollIntoView({ block: 'center' }); }); await shot(p, w, 'nota');
    ok(st.draft, w + ' nota esercizio: salvata nella bozza come prima', st);
    const sn = p.locator('#trSN');
    ok(await sn.evaluate(e => e.classList.contains('dgNote') && e.getBoundingClientRect().height >= 90), w + ' nota di sessione: riquadro grande');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), w + ' allenamento: pagina non sborda');
    ok(!(p._errs || []).length, w + ' cliente allenamento: nessun errore', p._errs);
    await p.context().close();
    /* superserie dentro i blocchi, lettura dell'etichetta */
    p = await go('client', w, 'allenamento', blk);
    { const c2 = p.locator('[data-w="50"]').first(); if (await c2.count()) await c2.click(); else await p.locator('[data-ow="50"]').first().click(); } await p.waitForTimeout(900);
    const bt = await p.evaluate(() => [...document.querySelectorAll('.tr-ex .dgSuperBar b')].map(x => x.textContent));
    ok(bt.length === 4 && bt.every((x, i) => x === `Esercizio ${i % 2 + 1} di 2 in superserie`), w + ' superserie: due blocchi vicini restano due coppie', bt);
    const LB = await p.evaluate(() => ['Superserie A', 'superserie B2', 'Superserie A1', 'Superserie con panca', 'Superserie: 3x10', 'Senza superserie', 'Panca', 'Superserie 2'].map(DIEGO3012.labelOf));
    ok(JSON.stringify(LB) === JSON.stringify(['A', 'B', 'A', '', '', null, null, '2']), w + ' superserie: etichetta letta bene', LB);
    ok(!(p._errs || []).length, w + ' blocchi con superserie: nessun errore', p._errs); await p.context().close();
    /* coach: vista del programma e scheda aperta */
    p = await go('pro', w, 'allenamento'); await p.evaluate(() => document.querySelector('.tr-tabs [data-tab=plans]').click()); await p.waitForTimeout(300); await p.selectOption('#trC', CL).catch(() => {}); await p.waitForTimeout(700); await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(700);
    ok(await p.locator('.pgvR .dgSuperTag').count() === 2, w + ' coach: superserie nella vista del programma', await p.locator('.pgvR .dgSuperTag').count()); await shot(p, w, 'coach'); ok(!(p._errs || []).length, w + ' coach programma: nessun errore', p._errs); await p.context().close();
    /* coach: notifiche divise, filtro tipo intatto */
    p = await go('pro', w, 'notifiche');
    seg = p.locator('[data-nread]');
    ok(await seg.count() === 3, w + ' coach: tasti Tutte/Non lette/Lette', await seg.count());
    ok(await p.locator('[data-nfilter]').count() === 1, w + ' coach: filtro per tipo resta');
    const counts = await seg.allInnerTexts();
    const nums = counts.map(t => +((t.match(/\((\d+)\)/) || [])[1] || 0));
    await shot(p, w, 'notifiche-coach');
    ok(nums[0] === nums[1] + nums[2] && nums[1] >= 1 && nums[2] >= 1, w + ' coach: conteggi coerenti (tutte = non lette + lette)', counts);
    await seg.nth(1).click(); await p.waitForTimeout(400);
    rows = await p.evaluate(() => [...document.querySelectorAll('.ntList .ntRow')].map(r => r.classList.contains('rd')));
    ok(rows.length === nums[1] && rows.every(x => !x), w + ' coach: «Non lette» solo da vedere', rows);
    await p.locator('[data-nread="read"]').click(); await p.waitForTimeout(400);
    rows = await p.evaluate(() => [...document.querySelectorAll('.ntList .ntRow')].map(r => r.classList.contains('rd')));
    ok(rows.length === nums[2] && rows.every(x => x), w + ' coach: «Lette» solo viste', rows);
    await p.locator('[data-nread="all"]').click(); await p.waitForTimeout(400);
    ok(await p.locator('.ntList .ntRow').count() === nums[0], w + ' coach: «Tutte» rimette tutto');
    ok(!(p._errs || []).length, w + ' coach notifiche: nessun errore', p._errs);
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
