// Messaggio di accompagnamento ai piani: coach (editor alimentazione/integrazione/scheda, scheda cliente) e cliente (prima cosa che vede).
// node tools/screens/planmsg.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const PM = { id: 99, client_id: CL(0), pro_id: PRO, sender: PRO, kind: 'text', file_type: 'plan/wk,meal', body: 'Ciao Alessandra, ecco il nuovo blocco.\nAllenamento: 4 sedute, la prima settimana tieni 2 ripetizioni di margine.\nAlimentazione: +150 kcal nei giorni di allenamento, il resto resta uguale.', created_at: new Date(Date.now() - 6e4).toISOString() };
async function spy(p, extraMsgs) { // registra le scritture e risponde ai messaggi del piano
  const W = []; await p.context().route(/\/rest\/v1\/(messages|profiles|meal_plans|supp_plans|workouts)/, async (route, req) => {
    const u = new URL(req.url()), t = u.pathname.split('/')[3], m = req.method();
    if (m !== 'GET') { let b = null; try { b = JSON.parse(req.postData() || 'null'); } catch (e) {} W.push({ t, m, b, q: u.search }); const one = (req.headers()['accept'] || '').includes('pgrst.object'); const row = Array.isArray(b) ? b[0] : b; return route.fulfill({ status: 201, json: one ? Object.assign({ id: 10 }, row || {}) : [Object.assign({ id: 10 }, row || {})] }); }
    if (t === 'messages' && u.searchParams.get('file_type')) return route.fulfill({ json: extraMsgs || [] });
    return route.fallback(); });
  return W;
}
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  const shotDlg = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
  // ---- coach ----
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob, extra: () => ({ supp_plans: [{ client_id: CL(0), pro_id: PRO, updated_at: new Date().toISOString(), plan: { nweeks: 1, items: [{ name: 'Vitamina D3', dose: '2000 UI', timing: 'Colazione' }] } }], workouts: [{ id: 10, client_id: CL(0), pro_id: PRO, name: 'Upper A', note: '', items: [{ ex: 1, sets: 4, reps: '8-10', rest: 90, load: '', rpe: '', step: 2.5, note: '' }], weeks: 1, start_date: null, pos: 0, archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }] }) }); const W = await spy(p);
    await p.goto(`http://localhost:${port}/#piani`); await p.waitForFunction(() => window.DC && window.DC.me && window.PLANS && window.PLANMSG, null, { timeout: 15000 });
    await p.addStyleTag({ content: '.upd{display:none!important}' });
    // 1) editor alimentazione → Invia con messaggio, aggiungo anche l'allenamento (piano unico)
    await p.evaluate(c => PLANS.mealEditor(c, 'Alessandra Pilloni'), CL(0)); await p.waitForSelector('[data-a="send"]', { timeout: 10000 });
    chk(w + ' editor alimentare: pulsante Invia con messaggio', await p.locator('[data-a="send"]').isVisible());
    await p.click('[data-a="send"]'); await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(400);
    const k = await p.evaluate(() => [...document.querySelectorAll('.pmOv [data-pk]')].map(x => x.dataset.pk + ':' + (x.checked ? 1 : 0) + (x.disabled ? 'd' : '')).join(' '));
    chk(w + ' finestra: alimentazione già scelta, altri disponibili', k === 'wk:0 meal:1 supp:0', k);
    await p.click('#pmS'); await p.waitForTimeout(200); chk(w + ' senza testo non invia', !W.some(x => x.t === 'messages'));
    await p.check('.pmOv [data-pk="wk"]'); await p.fill('#pmT', 'Ciao {nome}, nuovo blocco: allenamento e alimentazione insieme.');
    chk(w + ' segnaposto disponibili nel campo', await p.locator('.pmOv .mvBar, .pmOv [data-mv], .pmOv .mvT').count() > 0);
    await shotDlg(p, 'planmsg-coach-finestra-' + w);
    await p.click('#pmS'); await p.waitForTimeout(800);
    const iMeal = W.findIndex(x => x.t === 'meal_plans'), iMsg = W.findIndex(x => x.t === 'messages'), msg = W[iMsg] && W[iMsg].b;
    chk(w + ' salva il piano prima del messaggio', iMeal >= 0 && iMsg > iMeal, iMeal + '<' + iMsg);
    chk(w + ' messaggio unico con i due piani', msg && msg.file_type === 'plan/wk,meal' && /nuovo blocco/.test(msg.body) && msg.client_id === CL(0), JSON.stringify(msg));
    chk(w + ' niente avviso automatico doppio', W.filter(x => x.t === 'messages').length === 1);
    chk(w + ' editor chiuso dopo l\'invio', !(await p.locator('[data-a="send"]').count()));
    // 2) editor integrazione
    W.length = 0; await p.evaluate(c => PLANS.suppEditor(c, 'Alessandra Pilloni'), CL(0)); await p.waitForSelector('[data-a="send"]', { timeout: 10000 });
    await p.click('[data-a="send"]'); await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(300);
    chk(w + ' integrazione: Riusa l\'ultimo messaggio', await p.locator('#pmL').count() === 1);
    await p.click('#pmL'); await p.click('#pmS'); await p.waitForTimeout(800);
    const m2 = (W.find(x => x.t === 'messages') || {}).b;
    chk(w + ' integrazione inviata col messaggio riusato', m2 && m2.file_type === 'plan/supp' && /nuovo blocco/.test(m2.body) && W.findIndex(x => x.t === 'supp_plans') < W.findIndex(x => x.t === 'messages'), JSON.stringify(m2));
    // 3) scheda allenamento
    W.length = 0; await p.evaluate(c => window.wkEdit(c, 10), CL(0)); await p.waitForSelector('#wPmS', { timeout: 10000 }).catch(() => {});
    chk(w + ' scheda: pulsante Invia con messaggio', await p.locator('#wPmS').count() === 1);
    if (await p.locator('#wPmS').count()) { await p.screenshot({ path: `${OUT}/planmsg-coach-scheda-${w}.png` });
      await p.click('#wPmS'); await p.waitForSelector('.pmOv #pmT'); await p.fill('#pmT', 'Nuova scheda, parti lunedì.'); await p.click('#pmS'); await p.waitForTimeout(800);
      const m3 = (W.find(x => x.t === 'messages') || {}).b; chk(w + ' scheda inviata', m3 && m3.file_type === 'plan/wk' && W.findIndex(x => x.t === 'workouts') >= 0 && W.findIndex(x => x.t === 'workouts') < W.findIndex(x => x.t === 'messages'), JSON.stringify(m3)); }
    // 4) scheda cliente → Piani e storico → Scrivi e invia (tutti i piani attivi preselezionati)
    W.length = 0; await p.evaluate(c => { const el = document.createElement('div'); el.id = 'pmPanel'; el.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#fff;z-index:50;padding:12px'; document.body.appendChild(el); return PLANS.panel(el, c); }, CL(0));
    await p.waitForSelector('#pmPanel [data-pa="send"]', { timeout: 10000 }).catch(() => {});
    chk(w + ' scheda cliente: riquadro Invia con un messaggio', await p.locator('#pmPanel [data-pa="send"]').count() === 1);
    await p.screenshot({ path: `${OUT}/planmsg-coach-piani-${w}.png` });
    if (await p.locator('#pmPanel [data-pa="send"]').count()) { await p.click('#pmPanel [data-pa="send"]'); await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(300);
      const k2 = await p.evaluate(() => [...document.querySelectorAll('.pmOv [data-pk]')].filter(x => x.checked).map(x => x.dataset.pk).join(','));
      chk(w + ' dalla scheda cliente: tutti e tre preselezionati', k2 === 'wk,meal,supp', k2);
      await p.fill('#pmT', 'Tutto il nuovo percorso.'); await p.click('#pmS'); await p.waitForTimeout(500);
      const m4 = (W.find(x => x.t === 'messages') || {}).b; chk(w + ' tre piani, un messaggio, nessun salvataggio piani', m4 && m4.file_type === 'plan/wk,meal,supp' && !W.some(x => /plans|workouts/.test(x.t)), JSON.stringify(m4)); }
    if (p._errs) console.log('errori', p._errs);
    await p.close();
  }
  // ---- cliente ----
  for (const [w, h, mob] of [[390, 844, true], [1440, 900, false]]) {
    const p = await page(b, { role: 'client', w, h, mobile: mob }); const W = await spy(p, [PM]);
    await p.goto(`http://localhost:${port}/#oggi`); await p.waitForSelector('.pmC', { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(600);
    const t = await p.evaluate(() => { const c = document.querySelector('.pmC'); if (!c) return null; const r = c.querySelector('.pmCard').getBoundingClientRect(); return { txt: c.innerText, top: document.elementFromPoint(innerWidth / 2, r.top + 20)?.closest('.pmC') != null, fit: r.left >= 0 && r.right <= innerWidth + 1, btn: [...c.querySelectorAll('[data-go]')].map(x => x.textContent.trim()) }; });
    chk(w + ' cliente: il messaggio compare per primo', !!t && t.top, t && t.txt.slice(0, 80));
    chk(w + ' cliente: titolo e testo', t && /Davide ti ha inviato i nuovi piani: allenamento e alimentazione/.test(t.txt) && /prima settimana tieni 2 ripetizioni/.test(t.txt));
    chk(w + ' cliente: pulsanti per aprire i piani', t && t.btn.length === 3 && /allenamento/.test(t.btn[0]) && /piano alimentare/.test(t.btn[1]), t && t.btn.join(' | '));
    chk(w + ' cliente: dentro lo schermo', t && t.fit);
    await p.screenshot({ path: `${OUT}/planmsg-cliente-${w}.png` });
    if (t) { await p.click('.pmC [data-go="wk"]'); await p.waitForTimeout(700);
      chk(w + ' cliente: apre l\'allenamento', await p.evaluate(() => location.hash) === '#allenamento');
      const pr = W.find(x => x.t === 'profiles' && x.m === 'PATCH'); chk(w + ' cliente: segnato come visto', pr && pr.b && pr.b.prefs && pr.b.prefs.planMsgSeen === 99, JSON.stringify(pr && pr.b));
      await p.evaluate(() => PLANMSG.check()); await p.waitForTimeout(500); chk(w + ' cliente: non ricompare', !(await p.locator('.pmC').count())); }
    if (p._errs) console.log('errori', p._errs);
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0); })();
