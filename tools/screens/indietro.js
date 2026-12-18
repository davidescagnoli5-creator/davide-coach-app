// Tasto indietro del telefono = annulla l'ultima azione (Davide 18/12), Supabase finto: node tools/screens/indietro.js
// Chiude prima la finestra aperta, poi richiude il pannello aperto, torna alla linguetta di prima dentro la sezione,
// poi alla sezione vista prima (anche aperta con replace come fanno notifiche e app Android), mai salti a Dashboard.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
(async () => { const srv = await serve(8500 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true, sab: 48 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const back = async () => { const r = await p.evaluate(() => window.__nativeBack()); await p.waitForTimeout(600); if (process.env.DBG) console.log('  back', r, await p.evaluate(() => location.hash)); return r; };
  const hash = () => p.evaluate(() => location.hash);
  await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(2500);
  // sezioni: una normale, una aperta con replace (notifica / app Android)
  await p.evaluate(() => { location.hash = '#clienti'; }); await p.waitForTimeout(700);
  await p.evaluate(() => { location.hash = '#allenamento'; }); await p.waitForTimeout(1200);
  // linguetta dentro la sezione
  const tabOn = () => p.evaluate(() => { const t = [...document.querySelectorAll('.tr-tabs [data-tab]')].find(x => x.classList.contains('on') || x.getAttribute('aria-selected') === 'true'); return t ? t.dataset.tab : ''; });
  const t0 = await tabOn();
  const other = await p.evaluate(t0 => { const t = [...document.querySelectorAll('.tr-tabs [data-tab]')].find(x => x.dataset.tab !== t0 && x.getClientRects().length); return t ? t.dataset.tab : ''; }, t0);
  await p.locator(`.tr-tabs [data-tab="${other}"]`).click(); await p.waitForTimeout(500);
  ok(t0 && other && await tabOn() === other, `linguetta cambiata (${t0} → ${other})`);
  // finestra aperta sopra
  await p.evaluate(() => { const o = document.createElement('div'); o.className = 'tW'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:900'; o.innerHTML = '<div style="background:#fff;margin:80px 20px;padding:20px"><button class="x">×</button>Finestra</div>'; o.querySelector('.x').onclick = () => o.remove(); document.body.appendChild(o); });
  await p.waitForTimeout(200);
  ok(await back() && !(await p.evaluate(() => !!document.querySelector('.tW'))), 'indietro: chiude prima la finestra aperta');
  ok(await hash() === '#allenamento' && await tabOn() === other, 'la sezione e la linguetta restano dove erano');
  ok(await back() && await tabOn() === t0 && await hash() === '#allenamento', 'indietro: torna alla linguetta di prima, resta in Allenamento');
  // pannello aperto con un pulsante (aria-expanded)
  await p.evaluate(() => { const bt = document.createElement('button'); bt.id = 'tTg'; bt.setAttribute('aria-expanded', 'false'); bt.textContent = 'Filtri'; bt.onclick = () => bt.setAttribute('aria-expanded', bt.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); (document.querySelector('.view.on') || document.body).prepend(bt); });
  await p.locator('#tTg').click(); await p.waitForTimeout(200);
  ok(await back() && await p.getAttribute('#tTg', 'aria-expanded') === 'false' && await hash() === '#allenamento', 'indietro: richiude il pannello aperto, resta nella sezione');
  ok(await back() && await hash() === '#clienti', 'indietro: torna alla sezione vista prima (Clienti)');
  ok(await back() && await hash() === '#dashboard', 'indietro: poi alla Dashboard');
  // sezione aperta con replace (notifica, app Android)
  await p.evaluate(() => { location.hash = '#messaggi'; }); await p.waitForTimeout(800);
  await p.evaluate(() => { location.replace('#notifiche'); }); await p.waitForTimeout(800);
  ok(await back() && await hash() === '#messaggi', 'sezione aperta con replace: indietro torna a Messaggi, non salta alla Dashboard');
  // menu del telefono aperto
  const mm = await p.evaluate(() => { const m = document.getElementById('mobMenu'); if (!m) return false; m.classList.add('on'); return true; });
  if (mm) { await p.waitForTimeout(200); ok(await back() && !(await p.evaluate(() => { const m = document.getElementById('mobMenu'); return !!m && m.classList.contains('on') && m.getClientRects().length > 0; })) && await hash() === '#messaggi', 'indietro: chiude il menu del telefono e resta nella sezione'); }
  const bad = errs.filter(m => !/realtime|postgres_changes/.test(m)); ok(!bad.length, 'nessun errore JS ' + bad.join(' | '));
  await b.close(); srv.close(); console.log(fail ? `\n${fail} ERRORI` : '\nTUTTO OK'); process.exit(fail ? 1 : 0);
})();
