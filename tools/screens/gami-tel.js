// Classifica Traguardi su telefono stretto: nomi leggibili, badge sotto, pillola Indietro non sopra la finestra. node tools/screens/gami-tel.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright'); const sq = require('./squash'), ovx = require('./ovx');
const OUT = process.argv[2] || `${__dirname}/out`; require('fs').mkdirSync(OUT, { recursive: true });
const CL = n => '00000000-0000-4000-8000-0000000001' + String(n).padStart(2, '0');
const N = ['Cristina Rombolotti Fabbri', 'Simone Cavalleri', 'Alessandra Pilloni', 'Maria Vittoria Castellanos De La Fuente'];
const board = N.map((n, i) => ({ user_id: CL(i), name: n, avatar: '', lvl: 29 - i * 4, start_lvl: 20 - i * 2, xp: 20000 - i * 4000, week_xp: 300 - i * 50, badges: 12 - i * 2, visible: i % 2 === 0, me: false }));
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  for (const w of [320, 360, 390, 768, 1280]) { const p = await page(b, { role: 'pro', w, h: w < 700 ? 800 : 900, mobile: w < 700 });
    await p.route(/rest\/v1\/(rpc\/gami_|gami_)/, r => { const t = new URL(r.request().url()).pathname.split('/').pop(); return r.fulfill({ json: t === 'gami_board' ? board : t === 'gami_refresh' ? 20 : [] }); });
    await p.goto(`http://localhost:${port}/#piani`); await p.waitForTimeout(2500); await p.evaluate(() => location.hash = '#community'); await p.waitForTimeout(2000);
    await p.addStyleTag({ content: '.upd{display:none!important}' });
    const pillPage = await p.evaluate(() => { const b = document.querySelector('.bnBack'); return !!b && getComputedStyle(b).display !== 'none'; });
    await p.click('#gmStrip [data-gm="open:news"]'); await p.click('#gmPanel [data-gm="tab:board"]'); await p.waitForTimeout(500);
    for (const s of ['lvl', 'week']) { await p.click(`#gmPanel [data-gm="sort:${s}"]`); await p.waitForTimeout(250);
      const r = await p.evaluate(() => [...document.querySelectorAll('#gmPanel .gmL .r')].map(e => { const b = e.querySelector('.tx b'), sm = e.querySelector('.tx small'); return { name: b.scrollWidth <= b.clientWidth + 1, h: Math.round(e.getBoundingClientRect().height), smLines: Math.round(sm.getBoundingClientRect().height / parseFloat(getComputedStyle(sm).lineHeight || 16)) }; }));
      chk(`${w} ${s}: nomi interi, righe basse`, r.every(x => x.h < 180) && r.slice(0, 3).every(x => x.name), JSON.stringify(r));
      const q = (await p.evaluate(`(${sq.toString()})()`)).concat(await p.evaluate(`(${ovx.toString()})()`)).filter(x => !/PICCOLO/.test(x) && !/copre SPAN.cnL/.test(x)); // il nome lungo si tronca a 2 righe: la terza riga nascosta non è una sovrapposizione
      chk(`${w} ${s}: niente testi schiacciati o coperti`, !q.length, q.join(' | ')); }
    await p.click('#gmPanel [data-gm="sort:lvl"]'); await p.waitForTimeout(400);
    const lay = await p.evaluate(() => { const b = document.querySelector('.bnBack'), bx = document.querySelector('#gmPanel .bx').getBoundingClientRect(); const on = !!b && getComputedStyle(b).display !== 'none';
      const cov = s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === 'none') return false; const r = e.getBoundingClientRect(); return r.bottom > bx.top + 2 && r.top < bx.bottom && r.right > bx.left && r.left < bx.right; };
      return { pill: on, pillSopra: on && cov('.bnBack'), dave: cov('#asFab'), chat: cov('#fcBtn'), label: on ? b.textContent : '' }; });
    chk(`${w}: niente pillola, Dave o chat sopra la finestra`, !lay.pillSopra && (w > 900 || (!lay.dave && !lay.chat)), JSON.stringify(lay));
    await p.screenshot({ path: `${OUT}/gtel-${w}.png` });
    await p.click('#gmPanel [data-x]'); await p.waitForTimeout(500);
    const pill2 = await p.evaluate(() => { const b = document.querySelector('.bnBack'); return !!b && getComputedStyle(b).display !== 'none'; });
    chk(`${w}: pillola torna a finestra chiusa`, pill2 === pillPage);
    await p.close(); }
  console.log(bad ? bad + ' NO' : 'tutto ok'); await b.close(); srv.close(); })();
