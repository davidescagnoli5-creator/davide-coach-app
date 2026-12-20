// Editor esercizio: Schema motorio a scelta (niente testo a mano), % per gruppo muscolare, video oltre 50 MB ridotto prima del caricamento.
// Supabase finto: node tools/screens/esercizi-muscoli.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const CATS = [{ id: 1, pro_id: PRO, name: 'Forza', parent_id: null, pos: 0 }, { id: 2, pro_id: PRO, name: 'Quadricipiti', parent_id: 1, pos: 0 }, { id: 3, pro_id: PRO, name: 'Accosciata', parent_id: 2, pos: 0 },
  { id: 4, pro_id: PRO, name: 'Dorsali', parent_id: 1, pos: 1 }, { id: 5, pro_id: PRO, name: 'Tirata verticale', parent_id: 4, pos: 0 }];
const EXS = [{ id: 10, pro_id: PRO, name: 'Affondo vecchio', muscle: 'Quadricipiti', cat_id: 3, kind: 'Forza', pattern: 'Accosciata' },
  { id: 11, pro_id: PRO, name: 'Lat machine', muscle: 'Dorsali', cat_id: 5, kind: 'Forza', pattern: 'Tirata verticale', muscles: [{ m: 'Dorsali', p: 55 }, { m: 'Bicipiti', p: 20 }, { m: 'Trapezio e romboidi', p: 15 }, { m: 'Deltoidi posteriori', p: 10 }] }];
const extra = () => () => ({ exercises: EXS.map(x => ({ ...x })), exercise_cats: CATS, workouts: [] });
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  for (const [w, mob, tag] of [[390, true, 'tel'], [1440, false, 'desk']]) {
    const p = await page(b, { role: 'pro', w, h: mob ? 844 : 900, mobile: mob, extra: extra() });
    const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    const POST = [], GET1 = [], UP = [];
    await p.context().route(/\/rest\/v1\/exercises/, async r => { const rq = r.request(); const m = rq.method();
      if (m === 'GET' && /id=eq\./.test(rq.url())) GET1.push(rq.url());
      if (m !== 'POST' && m !== 'PATCH') return r.fallback(); const body = JSON.parse(rq.postData() || '{}'); POST.push({ m, body }); const idm = /id=eq\.(\d+)/.exec(rq.url()); r.fulfill({ status: 201, json: Object.assign({ id: idm ? +idm[1] : 90 + POST.length }, body) }); });
    await p.context().route(/\/storage\/v1\//, async r => { UP.push(r.request().url()); r.fulfill({ json: { Key: 'media/x', Id: 'x' } }); });
    await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(2500);
    await p.locator('.tr-tabs [data-tab=ex]').click(); await p.waitForTimeout(800);
    // nuovo esercizio
    await p.locator('#xlNew').click(); await p.waitForTimeout(400);
    const lab = await p.evaluate(() => { const s = document.querySelector('#eC'); return s && s.previousElementSibling ? s.previousElementSibling.textContent : ''; });
    ok(lab === 'Schema motorio', tag + ' il campo si chiama Schema motorio (' + lab + ')');
    const st = await p.evaluate(() => ({ tag: document.querySelector('#eC').tagName, txt: !!document.querySelector('input#eP2:not([type=hidden])'), opts: [...document.querySelectorAll('#eC option')].map(o => o.value), groups: [...document.querySelectorAll('#eC optgroup')].map(g => g.label) }));
    ok(st.tag === 'SELECT' && !st.txt, tag + ' schema motorio solo da elenco, nessun campo da scrivere a mano');
    ok(st.opts.includes('3') && st.opts.includes('5') && st.opts.some(v => v === 'p:Spinta Orizzontale'), tag + ' elenco con le categorie del coach e gli schemi standard (' + st.opts.length + ' voci)');
    ok(st.groups.some(g => /Forza › Quadricipiti/.test(g)), tag + ' voci raggruppate per Tipologia › Gruppo (' + st.groups.slice(0, 3).join(' | ') + ')');
    await p.selectOption('#eC', '3'); await p.waitForTimeout(200);
    const f = await p.evaluate(() => ({ k: document.querySelector('#eK').value, m: document.querySelector('#eM').value, pt: document.querySelector('#eP2').value, rows: document.querySelectorAll('#eMu .xl-mur').length, tot: document.querySelector('#eMuT').textContent }));
    ok(f.k === 'Forza' && f.m === 'Quadricipiti' && f.pt === 'Accosciata', tag + ' scelto lo schema: tipologia, gruppo e schema compilati (' + [f.k, f.m, f.pt].join(', ') + ')');
    ok(f.rows >= 3 && f.tot === 'Totale 100%', tag + ' percentuali proposte dallo schema: ' + f.rows + ' muscoli, ' + f.tot);
    await p.locator('#eMuA').click(); await p.waitForTimeout(150);
    const r2 = await p.locator('#eMu .xl-mur').count(); ok(r2 === f.rows + 1, tag + ' + Muscolo aggiunge una riga');
    await p.locator('#eMu .xl-mur').last().locator('input[type=number]').fill('15'); await p.waitForTimeout(150);
    ok(await p.locator('#eMuT.ko').count() === 1, tag + ' totale diverso da 100 segnato in rosso (' + await p.locator('#eMuT').textContent() + ')');
    await p.locator('#eMuN').click(); await p.waitForTimeout(150);
    ok((await p.locator('#eMuT').textContent()) === 'Totale 100%' && !(await p.locator('#eMuT.ko').count()), tag + ' Riporta a 100 sistema il totale');
    await p.locator('#eMu .xl-mur').last().locator('[data-mx]').click(); await p.waitForTimeout(150);
    ok(await p.locator('#eMu .xl-mur').count() === f.rows, tag + ' ✕ toglie il muscolo');
    // video finto da 60 MB: deve passare dalla riduzione prima del caricamento
    await p.evaluate(() => { window.__fit = []; window.VIDSHRINK.fit = async (file, o) => { window.__fit.push(file.size); if (o && o.onProgress) o.onProgress(50); return new File([new Uint8Array(1024)], 'x-ridotto.mp4', { type: 'video/mp4' }); };
      const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(60 * 1024 * 1024)], 'grande.mp4', { type: 'video/mp4' })); const i = document.querySelector('#eF'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(150);
    ok(await p.locator('#eFn:not([hidden])').count() === 1 && /60 MB/.test(await p.locator('#eFn').textContent()), tag + ' avviso: video da 60 MB, lo riduco io');
    await p.fill('#eN', 'Squat prova'); await p.locator('#eS').click(); await p.waitForTimeout(1200);
    const sv = (POST.find(x => x.body.name === 'Squat prova') || {}).body || {};
    const sum = (sv.muscles || []).reduce((a, x) => a + x.p, 0);
    ok(!(await p.locator('.tr-ov #eS').count()), tag + ' finestra chiusa dopo il salvataggio');
    ok(sv.cat_id === 3 && sv.pattern === 'Accosciata' && sv.kind === 'Forza', tag + ' salvato con categoria 3 e schema Accosciata');
    ok(Array.isArray(sv.muscles) && sv.muscles.length >= 3 && sum === 100 && sv.muscles.every((x, i, a) => !i || a[i - 1].p >= x.p), tag + ' percentuali salvate, somma ' + sum + ', in ordine: ' + (sv.muscles || []).map(x => x.m + ' ' + x.p).join(', '));
    ok((await p.evaluate(() => window.__fit)).join() === String(60 * 1024 * 1024) && UP.length >= 1 && /ridotto/.test(sv.video_path || ''), tag + ' video oltre 50 MB ridotto e poi caricato (' + (sv.video_path || '-') + ')');
    // schema senza categoria: "p:" salva solo lo schema
    await p.locator('#xlNew').click(); await p.waitForTimeout(400);
    await p.selectOption('#eC', 'p:Tirata Orizzontale'); await p.waitForTimeout(150);
    await p.locator('#eMuS').click(); await p.waitForTimeout(150);
    await p.fill('#eN', 'Rematore prova'); await p.locator('#eS').click(); await p.waitForTimeout(800);
    const s2 = (POST.find(x => x.body.name === 'Rematore prova') || {}).body || {};
    ok(s2.cat_id === null && s2.pattern === 'Tirata Orizzontale' && (s2.muscles || [])[0] && s2.muscles[0].m === 'Dorsali', tag + ' schema senza categoria: pattern salvato, percentuali da Proponi (' + (s2.muscles || []).map(x => x.m).slice(0, 3).join(', ') + ')');
    // esercizio esistente: le percentuali salvate compaiono nell'editor
    await p.locator('#trBody [data-ex="11"]').first().click(); await p.waitForTimeout(600);
    const ex11 = await p.evaluate(() => [...document.querySelectorAll('#eMu .xl-mur')].map(r => r.querySelector('select').value + ' ' + r.querySelector('input[type=number]').value));
    ok(ex11.join('|') === 'Dorsali 55|Bicipiti 20|Trapezio e romboidi 15|Deltoidi posteriori 10', tag + ' Lat machine: percentuali salvate mostrate (' + ex11.join(', ') + ')');
    ok(await p.evaluate(() => document.querySelector('#eC').value) === '5', tag + ' Lat machine: schema motorio già selezionato');
    await p.screenshot({ path: `${__dirname}/out/esercizi-muscoli-${tag}.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // esercizio arrivato senza la colonna muscles (lista a colonne ridotte): prima legge la riga intera, e il salvataggio non azzera le percentuali
    await p.evaluate(() => document.querySelectorAll('.tr-ov').forEach(x => x.remove()));
    GET1.length = 0; POST.length = 0;
    await p.locator('#trBody [data-ex="10"]').first().click(); await p.waitForTimeout(600);
    ok(GET1.some(u => /id=eq\.10/.test(u)), tag + ' Affondo vecchio: riga intera letta prima di modificare');
    await p.locator('#eS').click(); await p.waitForTimeout(800);
    const s10 = (POST[0] || {}).body || {};
    ok(POST.length === 1 && !('muscles' in s10) && s10.cat_id === 3 && s10.pattern === 'Accosciata', tag + ' salvato senza toccare le percentuali e con lo schema intatto');
    ok(!errs.filter(e => !/postgres_changes/.test(e)).length, tag + ' nessun errore JS ' + errs.slice(0, 2).join(' | '));
    await p.close();
  }
  // riduzione vera nel browser: video WebM fatto al volo, limite basso, deve uscire più piccolo
  { const p = await page(b, { role: 'pro', w: 1000, h: 700, extra: extra() }); await p.goto(`${origin}/#allenamento`); await p.waitForTimeout(1500);
    const res = await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); const st = c.captureStream(30);
      const rec = new MediaRecorder(st, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 8e6 }); const ch = []; rec.ondataavailable = e => e.data.size && ch.push(e.data);
      let t = 0; const iv = setInterval(() => { t++; for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${(t * 7 + i * 9) % 360},80%,50%)`; g.fillRect(Math.random() * 1280, Math.random() * 720, 120, 120); } }, 33);
      rec.start(200); await new Promise(r => setTimeout(r, 3000)); rec.stop(); await new Promise(r => rec.onstop = r); clearInterval(iv);
      const src = new File(ch, 'prova.webm', { type: 'video/webm' }); const max = Math.floor(src.size / 2); const pr = [];
      try { const out = await VIDSHRINK.fit(src, { max, onProgress: x => pr.push(x) }); return { in: src.size, max, out: out.size, type: out.type, name: out.name, pr: pr.length }; } catch (e) { return { in: src.size, max, err: e.message }; } });
    ok(!res.err && res.out > 0 && res.out <= res.max && /^video\//.test(res.type) && /ridotto/.test(res.name), 'riduzione reale: ' + JSON.stringify(res));
    const same = await p.evaluate(async () => { const f = new File([new Uint8Array(1000)], 'a.mp4', { type: 'video/mp4' }); return (await VIDSHRINK.fit(f)) === f; });
    ok(same, 'video sotto 50 MB caricato così com\'è, senza riduzione');
    await p.close(); }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
