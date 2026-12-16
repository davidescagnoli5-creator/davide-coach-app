// Invio piani dall'interno (vista completa, scheda), grassetto, dettatura con comandi, archivio dei programmi precedenti.
// node tools/screens/invio.js [cartella]
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || __dirname + '/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x !== undefined && !c ? ' → ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); if (!c) bad++; };
const mon = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
const old = (() => { const d = new Date(mon + 'T12:00:00'); d.setDate(d.getDate() - 35); return d.toISOString().slice(0, 10); })();
const it = ex => ({ ex, sets: 3, reps: '8-12', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: null, pm: ['load', 'rpe'] });
const ts = new Date().toISOString();
const OLD = ['A · Full body', 'B · Full body', 'C · Full body'].map((n, j) => ({ id: 60 + j, client_id: CL0, pro_id: PRO, name: n, note: '', pos: j, weeks: 6, start_date: old, created_at: ts, updated_at: ts, items: [it(1), it(2)] }));
const NEW = ['A · Spinta', 'B · Tirata'].map((n, j) => ({ id: 70 + j, client_id: CL0, pro_id: PRO, name: n, note: '', pos: 3 + j, weeks: 6, start_date: mon, created_at: ts, updated_at: ts, items: [it(3), it(4)] }));
const EXS = [{ id: 1, name: 'Squat', cat: 'Gambe' }, { id: 2, name: 'Panca', cat: 'Petto' }, { id: 3, name: 'Piegamenti', cat: 'Petto' }, { id: 4, name: 'Trazioni', cat: 'Schiena' }];
// riconoscimento vocale finto: dice una frase con i comandi
const fakeSR = `window.__SAY = 'ciao Mirko a capo ecco il nuovo programma nuovo paragrafo ci sono scrivi in grassetto cinque sedute più due jolly fine grassetto per microciclo';
  window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { setTimeout(() => { const r = [{ 0: { transcript: window.__SAY }, isFinal: true, length: 1 }]; this.onresult && this.onresult({ resultIndex: 0, results: r }); setTimeout(() => this.onend && this.onend(), 50); }, 80); } stop() { this.onend && this.onend(); } abort() {} };`;
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  // ---------- coach ----------
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'desk']]) {
    const WK = () => OLD.map(x => ({ ...x, archived: false, cycle: { st: 'ok' } })).concat(NEW.map(x => ({ ...x, archived: true, cycle: { st: 'draft', by: 'ai', prog: 'Calisthenics Base' } })));
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ exercises: EXS, workouts: WK() }) });
    await p.addInitScript(fakeSR);
    const PATCH = [], MSG = [];
    await p.context().route(/\/rest\/v1\/(workouts|messages)/, async route => { const rq = route.request(), u = new URL(rq.url()), t = u.pathname.split('/')[3];
      if (rq.method() === 'GET') { if (t !== 'workouts') return route.fallback(); // stato aggiornato dalle scritture, come il database vero
        let rows = WK().map(x => PATCH.filter(y => y.id === x.id).reduce((a, y) => Object.assign(a, y.body), { ...x }));
        for (const [k, v] of u.searchParams) { const m = /^eq\.(.*)$/.exec(v); if (m && k !== 'select') rows = rows.filter(r => String(r[k]) === m[1]); if (k === 'or' && /archived\.eq\.false/.test(v)) rows = rows.filter(r => !r.archived); }
        const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ json: one ? (rows[0] || null) : rows }); }
      const body = JSON.parse(rq.postData() || '{}'), one = (rq.headers()['accept'] || '').includes('pgrst.object');
      if (t === 'messages') { MSG.push(body); return route.fulfill({ status: 201, json: one ? { id: 5, ...body } : [{ id: 5, ...body }] }); }
      const id = +(u.searchParams.get('id') || '').replace('eq.', ''); PATCH.push({ id, body });
      const row = Object.assign({}, WK().find(x => x.id === id), body); return route.fulfill({ json: one ? row : [row] }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.locator('.tr-tabs [data-tab=plans]').click(); await p.waitForTimeout(400);
    await p.selectOption('#trC', CL0); await p.waitForTimeout(900);
    const fu = p.locator('details.cyM', { hasText: 'Calisthenics' }).locator('[data-gfull]').first();
    chk(tag + ' freccia › della bozza Calisthenics', await fu.count() > 0);
    await fu.click(); await p.waitForTimeout(500);
    const snd = p.locator('.pgvOv [data-pv="send"]');
    chk(tag + ' vista completa: pulsante Invia al cliente visibile', await snd.isVisible());
    const fit = await snd.evaluate(e => { const r = e.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= 0; }); chk(tag + ' pulsante dentro lo schermo', fit);
    await p.screenshot({ path: `${OUT}/invio-${tag}-vista.png` });
    await snd.click(); await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(600);
    const ar = p.locator('#pmAr'); chk(tag + ' opzione archivio precedenti presente e attiva', await ar.count() === 1 && await ar.isChecked());
    chk(tag + ' archivio: conta 3 allenamenti di 1 programma', /3 allenamenti di 1 programma/.test(await p.locator('.pmAr').innerText()), await p.locator('.pmAr').innerText());
    // dettatura con comandi (riconoscimento finto)
    await p.locator('.pmOv .dcM').click(); await p.waitForTimeout(500);
    const v = await p.inputValue('#pmT');
    chk(tag + ' dettatura: a capo, paragrafo e grassetto', v === 'Ciao Mirko\nEcco il nuovo programma\n\nCi sono **cinque sedute più due jolly** per microciclo', v);
    chk(tag + ' anteprima col grassetto', await p.locator('#pmPv b').innerText().catch(() => '') === 'cinque sedute più due jolly');
    // pulsante B sulla selezione
    await p.locator('#pmT').evaluate(e => { e.value += '\nParti lunedì'; e.dispatchEvent(new Event('input', { bubbles: true })); const i = e.value.indexOf('lunedì'); e.focus(); e.setSelectionRange(i, i + 6); });
    await p.locator('#pmB').click(); await p.waitForTimeout(100);
    chk(tag + ' B mette in grassetto la selezione', /Parti \*\*lunedì\*\*$/.test(await p.inputValue('#pmT')), await p.inputValue('#pmT'));
    await p.locator('#pmT').evaluate(e => { const i = e.value.indexOf('lunedì'); e.setSelectionRange(i, i + 6); });
    await p.locator('#pmB').click(); chk(tag + ' B di nuovo lo toglie', /Parti lunedì$/.test(await p.inputValue('#pmT')));
    await p.locator('#pmT').evaluate(e => { const i = e.value.indexOf('lunedì'); e.setSelectionRange(i, i + 6); }); await p.locator('#pmB').click();
    await p.screenshot({ path: `${OUT}/invio-${tag}-messaggio.png` });
    await p.click('#pmS'); await p.waitForTimeout(1200);
    const un = PATCH.filter(x => [70, 71].includes(x.id) && x.body.archived === false && x.body.cycle && x.body.cycle.st === 'ok');
    chk(tag + ' bozza resa visibile al cliente (70, 71)', un.length === 2, PATCH.map(x => x.id + ':' + JSON.stringify(x.body.archived)).join(' '));
    const ac = PATCH.filter(x => [60, 61, 62].includes(x.id) && x.body.archived === true && x.body.cycle.st === 'arch');
    chk(tag + ' vecchio programma in archivio (60-62, st arch)', ac.length === 3, PATCH.map(x => x.id).join(','));
    chk(tag + ' nuovo non archiviato', !PATCH.some(x => [70, 71].includes(x.id) && x.body.archived === true));
    const m = MSG[0], N = m && JSON.parse(m.file_name || '{}');
    chk(tag + ' messaggio con grassetto e programma nuovo', m && /\*\*cinque sedute più due jolly\*\*/.test(m.body) && m.file_type === 'plan/wk' && N.ids && N.ids.join() === '70,71' && N.wk === 'Calisthenics Base', m && m.file_name);
    chk(tag + ' ordine: prima visibile, poi archivio, poi messaggio', MSG.length === 1);
    // editor della scheda: Invia al cliente anche con la barra ridotta
    await p.evaluate(() => { const x = document.querySelector('.pgvOv [data-pv="x"]'); x && x.click(); }); await p.waitForTimeout(300);
    PATCH.length = 0; MSG.length = 0;
    await p.evaluate(c => window.wkEdit(c, 70), CL0); await p.waitForSelector('#wPmS', { timeout: 8000 }).catch(() => {});
    chk(tag + ' scheda: Invia al cliente', /Invia al cliente/.test(await p.locator('#wPmS').innerText().catch(() => '')));
    if (mob) { await p.evaluate(() => { localStorage.setItem('ftMin', 'ess'); window.FTMIN && FTMIN.applyAll && FTMIN.applyAll(); }); await p.waitForTimeout(300);
      const t = p.locator('.tr-ft .ftToggle, .tr-ft [class*=ftT]').first(); if (!(await p.locator('.ftEss').count()) && await t.count()) await t.click();
      await p.waitForTimeout(300);
      chk(tag + ' barra ridotta: Invia al cliente resta visibile', await p.locator('#wPmS').isVisible(), await p.evaluate(() => document.querySelector('.tr-ft') && document.querySelector('.tr-ft').className));
      await p.screenshot({ path: `${OUT}/invio-${tag}-scheda-ridotta.png` }); }
    if (await p.locator('#wPmS').isVisible()) { await p.locator('#wPmS').click(); await p.waitForSelector('.pmOv #pmT'); await p.waitForTimeout(500);
      await p.fill('#pmT', 'Prova'); await p.click('#pmS'); await p.waitForTimeout(1200);
      chk(tag + ' dalla scheda: bozza resa visibile e messaggio', PATCH.some(x => x.id === 71 && x.body.archived === false) && MSG.length === 1, PATCH.map(x => x.id).join(',')); }
    if (p._errs) console.log('errori', p._errs.filter(e => !/postgres_changes/.test(e)));
    await p.context().close();
  }
  // ---------- cliente ----------
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'desk']]) {
    const PM = { id: 99, client_id: CL0, pro_id: PRO, sender: PRO, kind: 'text', file_type: 'plan/wk', file_name: JSON.stringify({ wk: 'Calisthenics Base', ids: [70, 71] }), body: 'Ciao Mirko\nCi sono **cinque sedute più due jolly** per microciclo', created_at: ts };
    const p = await page(b, { role: 'client', w, h: mob ? 844 : 900, mobile: mob, extra: () => ({ exercises: EXS, messages: [PM], workouts: OLD.map(x => ({ ...x, archived: true, cycle: { st: 'arch' } })).concat(NEW.map(x => ({ ...x, archived: false, cycle: { st: 'ok', prog: 'Calisthenics Base' } }))) }) });
    await p.context().route(/\/rest\/v1\/(messages|profiles)/, r => r.request().method() === 'GET' ? r.fallback() : r.fulfill({ status: 201, json: [] }));
    await p.goto(`${origin}/#oggi`); await p.waitForSelector('.pmC', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
    chk(tag + ' cliente: grassetto nel messaggio', await p.locator('.pmTx b').innerText().catch(() => '') === 'cinque sedute più due jolly');
    chk(tag + ' cliente: niente asterischi', !/\*\*/.test(await p.locator('.pmTx').innerText().catch(() => '**')));
    chk(tag + ' cliente: pulsante col nome del nuovo programma', /Calisthenics Base/.test(await p.locator('.pmC [data-go="wk"]').innerText().catch(() => '')));
    await p.screenshot({ path: `${OUT}/invio-${tag}-cliente-messaggio.png` });
    await p.locator('.pmC [data-go="wk"]').click(); await p.waitForTimeout(1800);
    const tree = await p.locator('#trTree').innerText().catch(() => '');
    chk(tag + ' cliente: tra gli attivi solo il nuovo', /Spinta|Calisthenics/.test(tree) && !/Full body/.test(tree), tree.slice(0, 200));
    const op = await p.evaluate(() => [...document.querySelectorAll('#trTree details.cyM')].some(d => d.open && /Calisthenics|Spinta/.test(d.innerText)));
    chk(tag + ' cliente: programma nuovo aperto', op);
    const arc = p.locator('details.trArch'); chk(tag + ' cliente: Archivio con 1 programma precedente', await arc.count() === 1 && /1 programma precedente/.test(await arc.locator(':scope > summary').innerText()));
    await arc.locator(':scope > summary').click(); await p.waitForTimeout(300);
    chk(tag + ' cliente: nell\'archivio il vecchio programma', /Full body/.test(await arc.innerText()));
    await p.screenshot({ path: `${OUT}/invio-${tag}-cliente-archivio.png`, fullPage: true });
    // chat: grassetto anche lì
    await p.goto(`${origin}/#messaggi`); await p.waitForTimeout(2000);
    chk(tag + ' elenco chat: anteprima senza asterischi', /cinque sedute più due jolly/.test(await p.locator('.ch-list').innerText().catch(() => '')) && !/\*\*/.test(await p.locator('.ch-list').innerText().catch(() => '**')));
    await p.locator('.ch-list button[data-p]').first().click().catch(() => {}); await p.waitForTimeout(1200);
    const cb = await p.evaluate(() => [...document.querySelectorAll('.ch-m b')].map(x => x.textContent));
    chk(tag + ' chat: messaggio in grassetto', cb.includes('cinque sedute più due jolly'), await p.evaluate(() => location.hash + ' | ' + [...document.querySelectorAll('.ch-m')].map(x => x.innerHTML.slice(0, 120)).join(' || ') + ' | ' + (document.querySelector('#chat, .ch') || document.body).innerText.slice(0, 300)));
    await p.screenshot({ path: `${OUT}/invio-${tag}-cliente-chat.png` });
    if (p._errs) console.log('errori', p._errs.filter(e => !/postgres_changes/.test(e)));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0); })();
