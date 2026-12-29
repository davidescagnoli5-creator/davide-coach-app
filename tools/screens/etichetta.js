// Mirko 28/12 (come Nutrium): foto della tabella nutrizionale → valori già scritti, nome, foto della confezione, alimento salvato.
// Con un codice a barre sconosciuto il prodotto creato si riconosce alla scansione successiva. SHOT=cartella per le schermate
const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x !== undefined ? ' → ' + JSON.stringify(x).slice(0, 700) : '')); if (!c) fail++; };
const SHOT = process.env.SHOT || '', IMG = path.join(__dirname, '../../web/img/prova-etichetta.jpg'), CODE = '8001234567890';
const RAW = { tabella: true, nome: 'Crema di arachidi', marca: 'Bottega Prova', unita: 'g', porzione: 15, per100: { kj: 2610, kcal: 630, f: 50, satfat: '6,8', c: 14, sugar: 5.1, fiber: 7.2, p: 27, salt: '0,52' }, perPorzione: { kj: 392, kcal: 95, f: 7.5, satfat: 1, c: 2.1, sugar: .8, fiber: 1.1, p: 4.1, salt: .08 } };
(async () => {
  /* Parte 1: i controlli sui numeri letti dall'AI */
  const { finish, parse } = await import('../../web/api/_label.mjs'), J = o => JSON.parse(JSON.stringify({ ...RAW, ...o }));
  let r = finish(J()); ok(r.per100.kcal === 630 && r.per100.p === 27 && r.micro.satfat === 6.8 && r.micro.salt === .52 && r.serving === 15 && !r.warnings.length, 'etichetta normale: valori per 100 g, virgole comprese', r);
  r = finish(J({ per100: RAW.perPorzione, perPorzione: RAW.per100 })); ok(r.per100.kcal === 630 && r.per100.p === 27, 'colonne scambiate: rimesse a posto', r);
  r = finish(J({ per100: {} })); ok(r.from === 'serving' && Math.abs(r.per100.kcal - 633) < 2 && /porzione di 15 g/.test(r.warnings[0]), 'solo valori per porzione: riportati a 100 g e detto', r);
  r = finish(J({ per100: {}, porzione: null })); ok(r.unread && !r.per100, 'porzione senza peso: non inventa', r);
  r = finish(J({ per100: { ...RAW.per100, kcal: 2610, kj: 630 } })); ok(r.per100.kcal === 630, 'kJ e kcal scambiati: corretti', r);
  r = finish(J({ per100: { ...RAW.per100, kcal: null } })); ok(r.per100.kcal === 624, 'solo kJ: calorie ricavate', r);
  r = finish(J({ per100: { ...RAW.per100, f: 5 } })); ok(/non tornano/.test(r.warnings.join()), 'macro e calorie che non tornano: avviso', r);
  r = finish(J({ per100: { ...RAW.per100, p: null } })); ok(r.per100.p === null && /proteine/.test(r.warnings.join()), 'valore non letto: resta vuoto e lo dice', r);
  r = finish(J({ per100: { ...RAW.per100, sugar: 51, c: 14 } })); ok(r.micro.sugar === undefined, 'zuccheri più dei carboidrati: scartati', r);
  ok(finish({ tabella: false }).table === false && finish(parse('ciao')) === null && finish(parse('```json\n{"tabella":false}\n```')).table === false, 'foto senza tabella e risposte sporche');
  /* Parte 2: nell'app */
  const srv = await serve(9500 + Math.floor(Math.random() * 90)), o = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const flow = async w => { const T = w + ' ', CF = [], log = { ai: [], ins: [], up: [], fd: [] }; let ans = () => ({ json: finish(J()) });
    const p = await page(b, { role: 'client', w, h: w < 500 ? 844 : 900, mobile: w < 500 }), c = p.context(); p.setDefaultTimeout(9000);
    await c.route(/\/rest\/v1\/custom_foods/, r => { const q = r.request(), one = (q.headers().accept || '').includes('pgrst.object'); if (q.method() === 'POST') { const x = { id: 500 + CF.length, ...q.postDataJSON() }; CF.push(x); log.ins.push(x); return r.fulfill({ status: 201, json: one ? x : [x] }); } return r.fulfill({ json: CF }); });
    await c.route(/\/rest\/v1\/food_diary/, r => { const q = r.request(), one = (q.headers().accept || '').includes('pgrst.object'); if (q.method() === 'POST') { const x = { id: 900 + log.fd.length, ...q.postDataJSON() }; log.fd.push(x); return r.fulfill({ status: 201, json: one ? x : [x] }); } return r.fulfill({ json: log.fd }); });
    await c.route(/\/storage\/v1\//, r => { if (r.request().method() === 'POST' && !/\/sign\//.test(r.request().url())) log.up.push({ u: r.request().url(), n: (r.request().postDataBuffer() || '').length }); return r.request().method() === 'GET' ? r.fulfill({ path: IMG, contentType: 'image/jpeg' }) : r.fulfill({ json: { Key: 'k', signedURL: '/object/sign/x?token=1' } }); });
    await c.route('**/api/coach', async r => { const j = r.request().postDataJSON() || {}; if (j.mode !== 'label') return r.fulfill({ json: {} }); log.ai.push(j); await new Promise(z => setTimeout(z, 500)); return r.fulfill(ans()); });
    await c.route('**/api/food*', r => r.fulfill({ json: /code=/.test(r.request().url()) ? { ok: false } : { ok: true, items: [] } }));
    const val = s => p.evaluate(s => (document.querySelector(s) || {}).value, s), txt = () => p.evaluate(() => (document.querySelector('.dyO') || {}).innerText || ''), shot = async n => { if (SHOT) await p.screenshot({ path: path.join(SHOT, `etichetta-${w}-${n}.png`) }); };
    const tap = s => p.evaluate(s => { const x = document.querySelector(s); if (!x) throw new Error('manca ' + s); x.click(); }, s);
    try {
      await p.goto(o + '/#nutrizione'); await p.waitForTimeout(3000); await p.evaluate(() => { document.querySelectorAll('.pmC').forEach(x => x.remove()); [...document.querySelectorAll('#nSeg button')].find(x => x.textContent.trim() === 'Diario').click(); }); await p.waitForSelector('#nDia [data-sc]'); await p.waitForTimeout(700);
      /* codice sconosciuto */
      await tap('#nDia [data-sc]'); await p.waitForSelector('#dyC'); ok(await p.locator('#dyLab').count() === 1, T + 'il tasto c\'è anche in Scansiona');
      await p.fill('#dyC', CODE); await tap('#dyCg'); await p.waitForFunction(() => /non trovato/.test(document.querySelector('#dyS').textContent)); ok(/Fotografa la tabella/.test(await txt()), T + 'codice sconosciuto: propone la foto'); await shot('1-codice');
      await tap('#dyLab'); await p.waitForSelector('#ffLab'); ok(!!(await p.locator('#ffK').count()) && !!(await p.locator('#ffP').count()), T + 'i campi a mano ci sono sempre');
      /* foto illeggibile, poi buona */
      ans = () => ({ json: { ok: true, table: false } }); await p.setInputFiles('#ffFL', IMG); await p.waitForFunction(() => /non leggo la tabella/.test((document.querySelector('#ffLabM') || {}).textContent || '')); ok(!await val('#ffK'), T + 'foto illeggibile: lo dice e non scrive numeri');
      ans = () => ({ status: 502, json: { error: 'Lettura non riuscita: rete' } }); await p.setInputFiles('#ffFL', IMG); await p.waitForFunction(() => /scrivi i valori a mano/.test((document.querySelector('#ffLabM') || {}).textContent || '') && /rete/.test(document.querySelector('#ffLabM').textContent)); ok(true, T + 'errore del server: messaggio chiaro');
      ans = () => ({ json: finish(J()) }); await p.setInputFiles('#ffFL', IMG); await p.waitForFunction(() => /Leggo la tabella/.test(document.querySelector('#ffLabM').textContent)); await p.fill('#ffN', 'Burro di arachidi mio'); await p.waitForFunction(() => /Valori letti/.test((document.querySelector('#ffLabM') || {}).textContent || ''));
      const v = {}; for (const k of ['N', 'B', 'K', 'P', 'C', 'F', 'V', 'm_sugar', 'm_satfat', 'm_fiber', 'm_salt']) v[k] = await val('#ff' + k); ok(v.N === 'Burro di arachidi mio' && v.B === 'Bottega Prova' && v.K === '630' && v.P === '27' && v.C === '14' && v.F === '50' && v.V === '15' && v.m_sugar === '5.1' && v.m_satfat === '6.8' && v.m_fiber === '7.2' && v.m_salt === '0.52', T + 'valori compilati, il nome scritto nel frattempo resta', v);
      ok(log.ai.length === 3 && log.ai[2].images.length === 1 && /^\/9j/.test(log.ai[2].images[0]) && !log.ins.length, T + 'parte solo la foto, niente salvato da solo', log.ai.length); await shot('2-letta');
      /* foto della confezione: i valori restano */
      await p.fill('#ffP', '26.5'); await p.setInputFiles('#ffFI', IMG); await p.waitForFunction(() => !!document.querySelector('#ffRmI')); ok(await val('#ffP') === '26.5' && await val('#ffK') === '630' && await val('#ffm_sugar') === '5.1' && log.up.length >= 1, T + 'foto della confezione aggiunta, numeri corretti a mano conservati', log.up); await shot('3-confezione');
      ok(await p.evaluate(() => { const x = document.querySelector('.dyO .bx'); return x.scrollWidth <= x.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), T + 'niente esce di lato');
      await tap('#ffOk'); await p.waitForSelector('#dyG'); const x = log.ins[0] || {}; ok(log.ins.length === 1 && x.src === 'ean:' + CODE && x.kcal === 630 && x.p === 26.5 && x.micro.satfat === 6.8 && x.img, T + 'salvato una volta, legato al codice a barre', x);
      ok(await val('#dyG') === '15' && /95/.test(await txt()), T + 'subito i grammi, con la porzione dell\'etichetta', await txt()); await tap('#dyOk'); await p.waitForTimeout(700); ok(log.fd.length === 1 && Math.abs(log.fd[0].kcal - 94.5) < .6, T + 'aggiunto al pasto', log.fd);
      /* seconda scansione */
      await p.evaluate(() => { const x = document.querySelector('.dyO'); if (x) x.remove(); }); await tap('#nDia [data-sc]'); await p.waitForSelector('#dyC'); await p.fill('#dyC', CODE); await tap('#dyCg'); await p.waitForSelector('#dyG'); ok(/Burro di arachidi mio/.test(await txt()), T + 'seconda scansione: riconosciuto');
      /* funzioni di sempre */
      await p.evaluate(() => document.querySelector('.dyO').remove()); await tap('#nDia [data-fo]'); await p.waitForSelector('#dyQ'); ok(await p.locator('#dyLab').count() === 1 && await p.locator('#dyPrefB').count() === 1, T + 'Cerca: tasto nuovo e «Posizione barra»'); await shot('4-cerca');
      await tap('.dyO [data-t="my"]'); await p.waitForSelector('[data-new="food"]'); ok(await p.locator('[data-new="recipe"]').count() === 1 && await p.locator('[data-imp]').count() === 1, T + 'I miei: crea alimento, ricetta e importa restano');
      await tap('[data-new="food"]'); await p.waitForSelector('#ffN'); await p.fill('#ffN', 'A mano'); await p.fill('#ffK', '100'); await p.fill('#ffP', '10'); await p.fill('#ffC', '10'); await p.fill('#ffF', '2'); await tap('#ffOk'); await p.waitForTimeout(700); ok(log.ins.length === 2 && log.ins[1].name === 'A mano' && !/^ean/.test(log.ins[1].src || '') && log.ai.length === 3, T + 'creare un alimento a mano funziona come prima', log.ins[1]);
      ok(!p._errs, T + 'nessun errore', p._errs);
    } catch (e) { ok(false, T + String(e.message || e).split('\n').slice(0, 3).join(' ')); await shot('errore'); console.log((await txt()).slice(0, 500)); }
    await c.close(); };
  await flow(390); await flow(1440);
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0);
})();
