// Nome generale di programmi e piani (web/pname.js), Supabase finto: node tools/screens/pname.js
// Coach: campo nel programma (vale per tutte le schede), rinomina dall'albero e dalla vista completa, nome piano alimentare e
// integrazione in alto, avviso se il nome contiene un altro cliente, nomi salvati nel messaggio di invio.
// Cliente: titolo del programma nell'albero e nella seduta, titolo di Nutrizione e Integrazione, pulsanti del messaggio.
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x && !c ? ' → ' + x : '')); if (!c) fail++; };
const CL0 = '00000000-0000-4000-8000-000000000100';
const OUT = `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const it = (ex, s, r) => ({ ex, sets: s, reps: r, rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const wk = prog => ['Forza Base · Giorno A', 'Forza Base · Giorno B'].map((n, j) => ({ id: 50 + j, client_id: CL0, pro_id: PRO, name: n, note: '', pos: j, weeks: 4, start_date: mon, archived: false, created_at: new Date(Date.now() - j * 1000).toISOString(), updated_at: new Date().toISOString(), cycle: prog ? { prog } : null, items: [it(1, 3, '8-10'), it(2, 3, '6-8')] }));
const meal = { client_id: CL0, pro_id: PRO, updated_at: new Date().toISOString(), plan: { name: 'Fase 1 · Ricomposizione', kcal: 2000, p: 150, c: 200, f: 67, nweeks: 1, meals: [{ n: 'Colazione', foods: [{ name: 'Avena', g: 60, kcal: 370, p: 13, c: 60, f: 7 }] }] } };
const supp = { client_id: CL0, pro_id: PRO, updated_at: new Date().toISOString(), plan: { name: 'Protocollo Sonno e Recupero', nweeks: 1, items: [{ name: 'Magnesio', dose: '300 mg', timing: 'Sera' }] } };
const extra = prog => () => ({ exercises: [{ id: 1, name: 'Panca piana con bilanciere', cat: 'Petto' }, { id: 2, name: 'Squat', cat: 'Gambe' }], workouts: wk(prog), meal_plans: [meal], supp_plans: [supp] });
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[1440, false, 'desk'], [390, true, 'tel']]) {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: extra(null) });
    const WR = [];
    await p.context().route(/\/rest\/v1\/(workouts|messages|meal_plans|supp_plans)/, async route => { const rq = route.request(), m = rq.method(); if (m === 'GET') return route.fallback();
      const u = new URL(rq.url()), t = u.pathname.split('/')[3], id = +(u.searchParams.get('id') || '').replace('eq.', ''), body = JSON.parse(rq.postData() || '{}'); WR.push({ t, m, id, body });
      const base = t === 'workouts' ? (wk(null).find(x => x.id === id) || {}) : {}; const row = Object.assign({ id: id || 99 }, base, Array.isArray(body) ? body[0] : body);
      return route.fulfill({ status: 201, json: (rq.headers()['accept'] || '').includes('pgrst.object') ? row : [row] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (window.DC && DC.prof) DC.prof.prefs = Object.assign({}, DC.prof.prefs, { autosave: false }); });
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(800);
    const tt = await p.locator('#trTree .cyM summary b').first().textContent();
    ok(tt === 'Forza Base', tag + ' albero coach: titolo = nome del programma (dal prefisso)', tt);
    await p.evaluate(() => { const r = document.querySelector('#trTree'); const go = q => r.querySelectorAll(q).forEach(d => { if (!d.open) d.querySelector(':scope > summary').click(); }); go('details.cyM'); return new Promise(k => setTimeout(() => { go('details.cyMi'); setTimeout(k, 300); }, 300)); }); // 24/12 Davide: righe chiuse di default, si aprono al tocco
    const ss = await p.locator('#trTree .cyS b').allTextContents();
    ok(ss[0] === 'Giorno A' && ss[1] === 'Giorno B', tag + ' sedute senza il nome del programma davanti', ss.join('|'));
    ok(await p.locator('[data-gren]').first().isVisible(), tag + ' pulsante «Nome del programma» nell\'albero');
    await p.screenshot({ path: `${OUT}/pn-${tag}-albero-coach.png` });
    // rinomina dall'albero
    await p.locator('[data-gren]').first().click(); await p.waitForSelector('#pnI');
    ok(await p.inputValue('#pnI') === 'Forza Base', tag + ' finestra nome: valore attuale');
    await p.fill('#pnI', 'Programma di Alessio Magnante'); await p.waitForTimeout(500);
    ok(await p.locator('#pnW').isVisible(), tag + ' avviso: nome con un altro cliente');
    await p.screenshot({ path: `${OUT}/pn-${tag}-rinomina-avviso.png` });
    await p.fill('#pnI', 'Ipertrofia · Blocco 1'); await p.waitForTimeout(400);
    ok(!(await p.locator('#pnW').isVisible()), tag + ' avviso sparito col nome giusto');
    WR.length = 0; await p.click('#pnS'); await p.waitForTimeout(800);
    const pw = WR.filter(x => x.t === 'workouts' && x.m === 'PATCH');
    ok(pw.length === 2 && pw.every(x => x.body.cycle && x.body.cycle.prog === 'Ipertrofia · Blocco 1' && Object.keys(x.body).length === 1), tag + ' nome scritto su entrambe le schede (solo cycle)', JSON.stringify(pw));
    const tt2 = await p.locator('#trTree .cyM summary b').first().textContent();
    ok(tt2 === 'Ipertrofia · Blocco 1', tag + ' albero aggiornato', tt2);
    await p.evaluate(() => { const r = document.querySelector('#trTree'); const go = q => r.querySelectorAll(q).forEach(d => { if (!d.open) d.querySelector(':scope > summary').click(); }); go('details.cyM'); return new Promise(k => setTimeout(() => { go('details.cyMi'); setTimeout(k, 300); }, 300)); }); // 24/12 Davide: righe chiuse di default, si aprono al tocco
    const ss2 = await p.locator('#trTree .cyS b').allTextContents();
    ok(ss2[0] === 'Giorno A', tag + ' sedute ancora senza il vecchio prefisso', ss2.join('|'));
    // editor della scheda: campo del programma
    await p.locator('#trTree .cyS').first().click(); await p.waitForSelector('#wPN');
    ok(await p.inputValue('#wPN') === 'Ipertrofia · Blocco 1', tag + ' editor scheda: campo Nome del programma');
    await p.screenshot({ path: `${OUT}/pn-${tag}-editor-scheda.png` });
    await p.fill('#wPN', 'Ipertrofia · Blocco 2'); WR.length = 0; await p.click('#wS'); await p.waitForTimeout(1200);
    const own = WR.find(x => x.t === 'workouts' && x.id === 50 && x.body.items), oth = WR.find(x => x.t === 'workouts' && x.id === 51);
    ok(own && own.body.cycle && own.body.cycle.prog === 'Ipertrofia · Blocco 2' && own.body.name === 'Forza Base · Giorno A', tag + ' scheda salvata col nome del programma, nome seduta intatto', JSON.stringify(own && { c: own.body.cycle, n: own.body.name }));
    ok(oth && oth.body.cycle && oth.body.cycle.prog === 'Ipertrofia · Blocco 2' && !oth.body.items, tag + ' nome copiato nell\'altra scheda (senza toccare esercizi)', JSON.stringify(oth));
    // vista completa: titolo + matita
    await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(o => o.remove())); await p.waitForTimeout(300);
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(500);
    await p.locator('[data-gfull]').first().click(); await p.waitForTimeout(500);
    const pv = await p.locator('.pgvTt').textContent();
    ok(/Ipertrofia · Blocco 2/.test(pv) && await p.locator('[data-pv=ren]').count() === 1, tag + ' vista completa: titolo col nome e matita', pv);
    await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(o => o.remove()));
    // piano alimentare: nome in alto e visibile
    await p.evaluate(c => PLANS.mealEditor(c, 'Alessandra Pilloni'), CL0); await p.waitForSelector('.plNmL input', { timeout: 10000 });
    const mi = p.locator('.plNmL input[data-k="name"]');
    ok(await mi.isVisible() && await mi.inputValue() === 'Fase 1 · Ricomposizione', tag + ' piano alimentare: nome visibile in alto');
    ok(/titolo che vede il cliente/.test(await p.locator('.plNmL').first().textContent()), tag + ' etichetta spiega che lo vede il cliente');
    await p.screenshot({ path: `${OUT}/pn-${tag}-editor-alimentare.png` });
    await mi.fill('Fase 2 · Definizione'); await mi.dispatchEvent('input');
    WR.length = 0; await p.click('[data-a="send"]'); await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(400);
    await p.check('.pmOv [data-pk="wk"]').catch(() => {}); await p.check('.pmOv [data-pk="supp"]').catch(() => {});
    await p.fill('#pmT', 'Ciao, ecco il nuovo blocco.'); await p.click('#pmS'); await p.waitForTimeout(1500);
    const mp = WR.find(x => x.t === 'meal_plans'), msg = WR.find(x => x.t === 'messages');
    ok(mp && mp.body.plan && mp.body.plan.name === 'Fase 2 · Definizione', tag + ' piano salvato col nuovo nome', JSON.stringify(mp && mp.body.plan && mp.body.plan.name));
    let nm = {}; try { nm = JSON.parse(msg.body.file_name); } catch (e) {}
    ok(msg && nm.meal === 'Fase 1 · Ricomposizione' && nm.wk === 'Forza Base', tag + ' messaggio con i nomi dei piani', msg && msg.body.file_name);
    ok(nm.supp === 'Protocollo Sonno e Recupero', tag + ' nome integrazione nel messaggio', msg && msg.body.file_name);
    // integrazione: nome in alto
    await p.evaluate(c => PLANS.suppEditor(c, 'Alessandra Pilloni'), CL0); await p.waitForSelector('#spNm', { timeout: 10000 });
    ok(await p.locator('#spNm').isVisible() && await p.inputValue('#spNm') === 'Protocollo Sonno e Recupero', tag + ' integrazione: nome visibile');
    await p.screenshot({ path: `${OUT}/pn-${tag}-editor-integrazione.png` });
    ok(!(p._errs || []).filter(e => !/postgres_changes|realtime/i.test(e)).length, tag + ' coach senza errori JS', (p._errs || []).join(' | '));
    await p.context().close();
    // ---- cliente ----
    const c = await page(b, { role: 'client', w, h: mob ? 844 : 900, mobile: mob, extra: () => Object.assign(extra('Ipertrofia · Blocco 2')(), { messages: [] }) });
    await c.context().route(/\/rest\/v1\/messages/, async route => { const u = new URL(route.request().url()); if (route.request().method() === 'GET' && u.searchParams.get('file_type')) return route.fulfill({ json: [{ id: 500, body: 'Ciao, ecco il nuovo blocco.', created_at: new Date().toISOString(), file_type: 'plan/wk,meal,supp', file_name: JSON.stringify({ wk: 'Ipertrofia · Blocco 2', meal: 'Fase 2 · Definizione', supp: 'Protocollo Sonno e Recupero' }), read_at: null }] }); return route.fallback(); });
    await c.goto(`${origin}/#allenamento`); await c.waitForSelector('.pmC', { timeout: 15000 }).catch(() => {});
    const bt = await c.locator('.pmC [data-go]').allTextContents();
    ok(bt.some(x => /Apri «Ipertrofia · Blocco 2»/.test(x)) && bt.some(x => /Fase 2 · Definizione/.test(x)) && bt.some(x => /Protocollo Sonno e Recupero/.test(x)), tag + ' cliente: messaggio con i nomi dei piani', bt.join('|'));
    await c.screenshot({ path: `${OUT}/pn-${tag}-cliente-messaggio.png` });
    await c.locator('.pmC [data-go="wk"]').click(); await c.waitForTimeout(1200);
    const ct = await c.locator('#trTree .cyM summary b').first().textContent().catch(() => '');
    ok(ct === 'Ipertrofia · Blocco 2' || ct === 'Allenamento da svolgere', tag + ' cliente: in cima l\'allenamento da svolgere (dal 19/12 senza il titolo lungo, il nome del programma resta sopra la seduta)', ct);
    const cs = await c.locator('#trTree .cyS b').allTextContents();
    ok(cs[0] === 'Giorno A', tag + ' cliente: sedute senza prefisso', cs.join('|'));
    await c.screenshot({ path: `${OUT}/pn-${tag}-cliente-albero.png` });
    await c.locator('#trTree .cyS').first().click(); await c.waitForTimeout(600);
    const h = await c.evaluate(() => { const h1 = document.querySelector('#trBack') && document.querySelector('#trBack').parentElement.querySelector('h1'); const pn = h1 && h1.previousElementSibling; return [pn && pn.textContent, h1 && h1.textContent]; });
    ok(h[0] === 'Ipertrofia · Blocco 2' && h[1] === 'Giorno A', tag + ' cliente: seduta con nome del programma sopra', h.join('|'));
    await c.screenshot({ path: `${OUT}/pn-${tag}-cliente-seduta.png` });
    await c.evaluate(() => { sessionStorage.removeItem('trOpen'); location.hash = '#nutrizione'; }); await c.waitForTimeout(1800);
    const nt = await c.locator('#nTit').textContent();
    ok(nt === 'Fase 1 · Ricomposizione', tag + ' cliente: titolo Nutrizione = nome del piano', nt);
    await c.screenshot({ path: `${OUT}/pn-${tag}-cliente-nutrizione.png` });
    await c.evaluate(() => { location.hash = '#integrazione'; }); await c.waitForTimeout(1500);
    const it2 = await c.evaluate(() => [...document.querySelectorAll('h2')].map(x => x.textContent).filter(t => /Protocollo Sonno/.test(t)).length);
    ok(it2 >= 1, tag + ' cliente: titolo Integrazione = nome del piano');
    await c.screenshot({ path: `${OUT}/pn-${tag}-cliente-integrazione.png` });
    ok(!(c._errs || []).filter(e => !/postgres_changes|realtime/i.test(e)).length, tag + ' cliente senza errori JS', (c._errs || []).join(' | '));
    await c.context().close();
  }
  await b.close(); srv.close(); console.log(fail ? fail + ' controlli falliti' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
