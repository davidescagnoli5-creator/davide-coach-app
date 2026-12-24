// Attività extra: cliente (#attivita, banner in Allenamento, inserimento, modifica, telefono) e coach (tab Attività nella scheda).
// Supabase finto con tabella activities che ricorda le scritture. node tools/screens/attivita.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
const CL0 = '00000000-0000-4000-8000-000000000100';
const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const D = k => { const d = new Date(); d.setDate(d.getDate() - k); return d; };
const seed = () => [
  { id: 1, client_id: CL0, day: ymd(D(0)), start_at: new Date(new Date().setHours(7, 10, 0, 0)).toISOString(), type: 'corsa', name: 'Running', min: 42, km: 7.3, kcal: 410, intensity: 8, avg_hr: 152, steps: null, source: 'whoop', ext_id: 'x1', extra: {}, hidden: false, note: '', qty: null, qty_unit: '' },
  { id: 2, client_id: CL0, day: ymd(D(1)), start_at: new Date(D(1).setHours(18, 1, 0, 0)).toISOString(), type: 'forza', name: 'strengthTraining', min: 76, kcal: 375, intensity: 3, source: 'oura', ext_id: 'x2', extra: { intensity: 'easy' }, hidden: false, note: '', qty: null, qty_unit: '' },
  { id: 3, client_id: CL0, day: ymd(D(2)), type: 'corda', name: 'Salto della corda', min: 15, qty: 800, qty_unit: 'salti', intensity: 7, feel: 4, source: 'manual', extra: { kcalEst: 190 }, hidden: false, note: 'Intervalli 1 min / 30 s' },
  { id: 4, client_id: CL0, day: ymd(D(3)), type: 'camminata', name: 'walking', min: 26, kcal: 98, source: 'oura', ext_id: 'x4', extra: {}, hidden: true, note: '' }
];
(async () => { const srv = await serve(8700 + Math.floor(Math.random() * 200)); const port = srv.address().port; const b = await chromium.launch(); let bad = 0;
  const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'NO  ') + n + (x ? ' ' + x : '')); if (!c) bad++; };
  const withDb = async p => { const db = seed(), log = []; let nid = 100;
    await p.route(/rest\/v1\/activities/, async r => { const q = r.request(), m = q.method(), u = new URL(q.url()); let body = null; try { body = q.postDataJSON(); } catch (e) {}
      log.push({ m, q: u.search, body });
      const eq = k => { const v = u.searchParams.get(k); return v && v.startsWith('eq.') ? v.slice(3) : null; };
      if (m === 'GET') { const c = eq('client_id'); return r.fulfill({ json: db.filter(x => !c || x.client_id === c) }); }
      if (m === 'POST') { const L = (Array.isArray(body) ? body : [body]).map(x => Object.assign({ id: ++nid, hidden: false, extra: {} }, x)); db.push(...L); return r.fulfill({ status: 201, json: Array.isArray(body) ? L : L[0] }); }
      if (m === 'PATCH') { const id = +eq('id'); const x = db.find(y => y.id === id); Object.assign(x || {}, body); return r.fulfill({ json: x }); }
      if (m === 'DELETE') { const id = +eq('id'); const i = db.findIndex(y => y.id === id); if (i >= 0) db.splice(i, 1); return r.fulfill({ status: 204, body: '' }); }
      r.fulfill({ json: [] }); });
    return { db, log }; };
  for (const [w, h, mob] of (process.env.ONLYC ? [] : [[390, 844, true], [1440, 900, false]])) {
    const p = await page(b, { role: 'client', w, h, mobile: mob }); const { db, log } = await withDb(p);
    await p.goto(`http://localhost:${port}/#attivita`); await p.waitForSelector('#atvBox .atvSum', { timeout: 15000 }).catch(() => {});
    await p.addStyleTag({ content: '.upd{display:none!important}' }); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.pmC').forEach(e => e.remove())); // messaggio di accompagnamento ai piani
    const t = await p.evaluate(() => ({ items: [...document.querySelectorAll('#atvBox .atvI')].map(x => x.innerText.replace(/\s+/g, ' ')), nav: !!document.querySelector('#side a[data-k="attivita"]:not([hidden]),#tabs a[data-k="attivita"]'), sum: document.querySelector('.atvSum')?.innerText.replace(/\s+/g, ' ') }));
    console.log(w, JSON.stringify(t).slice(0, 600));
    chk(`cliente ${w}: voce Attività nella barra`, t.nav);
    chk(`cliente ${w}: 3 attività visibili (quella nascosta no)`, t.items.length === 3, t.items.length);
    chk(`cliente ${w}: corsa Whoop con ritmo`, t.items.some(x => /Corsa.*Whoop.*42 min.*7,3 km.*5:45 \/km.*410 kcal.*intensità 8\/10/.test(x)));
    chk(`cliente ${w}: corda con salti e stima`, t.items.some(x => /Salto della corda.*800 salti.*190 kcal \(stima\)/.test(x)));
    await p.screenshot({ path: `${OUT}/attivita-cliente-${w}.png`, fullPage: false });
    // nuova attività: nuoto cercato nell'elenco
    await p.click('.atvTop [data-atv-new]'); await p.waitForSelector('.atvF [data-atv-q]');
    await p.fill('.atvF [data-atv-q]', 'nuoto'); await p.click('.atvF [data-atv-ty="nuoto"]');
    await p.fill('.atvF [name=mm]', '40'); await p.fill('.atvF [name=dist]', '1500'); await p.fill('.atvF [name=qty]', '60');
    await p.$eval('.atvF [name=intensity]', e => { e.value = '6'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.fill('.atvF [name=note]', 'Stile libero e dorso');
    const pace = await p.$eval('.atvF input[disabled]', e => e.value); chk(`cliente ${w}: ritmo nuoto calcolato`, pace === '2:40 /100 m', pace);
    await p.screenshot({ path: `${OUT}/attivita-form-${w}.png` });
    await p.click('.atvF button[type=submit]'); await p.waitForTimeout(600);
    const post = log.find(x => x.m === 'POST'); console.log('POST', JSON.stringify(post && post.body));
    chk(`cliente ${w}: salvata nuoto`, post && post.body.type === 'nuoto' && post.body.min === 40 && Math.abs(post.body.km - 1.5) < 1e-9 && post.body.qty === 60 && post.body.qty_unit === 'vasche' && post.body.intensity === 6 && post.body.source === 'manual' && post.body.extra.kcalEst > 0);
    chk(`cliente ${w}: in elenco subito`, await p.locator('.atvI:has-text("Nuoto in piscina")').count() === 1);
    // modifica di un'attività del wearable: nota aggiunta, nome del dispositivo non toccato
    await p.click('.atvI:has-text("Whoop")'); await p.click('[data-ad-ed]'); await p.waitForSelector('.atvF [name=note]'); // Davide 24/12: toccando un'attività si apre il dettaglio, la modifica è un tasto dentro
    await p.fill('.atvF [name=note]', 'Gambe pesanti'); await p.click('.atvF button[type=submit]'); await p.waitForTimeout(500);
    const pat = log.find(x => x.m === 'PATCH'); console.log('PATCH', JSON.stringify(pat && pat.body).slice(0, 300));
    chk(`cliente ${w}: modifica wearable senza cambiare nome`, pat && pat.body.note === 'Gambe pesanti' && !('name' in pat.body) && /id=eq.1/.test(pat.q));
    // validazione: niente durata/distanza
    await p.click('.atvQ [data-atv-new="padel"]'); await p.waitForSelector('.atvF'); await p.click('.atvF button[type=submit]'); await p.waitForTimeout(200);
    chk(`cliente ${w}: senza durata non salva`, await p.locator('.atvF').count() === 1 && /almeno durata/.test(await p.$eval('#toast', e => e.textContent)));
    await p.click('.atvF [data-atv-x]');
    // telefono: allenamenti Health Connect in HDAYS → righe source phone, senza doppione della corsa Whoop
    const td = await p.evaluate(() => { const t = new Date(); const p = n => String(n).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; });
    await p.evaluate(d => { window.HDAYS = () => [{ day: d, workouts: 'Corsa 43′, Pallavolo 60′, Corsa 20′', _src: 'phone' }]; window.HDSYNC(); }, td);
    await p.waitForTimeout(3500);
    const up = log.filter(x => x.m === 'POST' && /on_conflict/.test(x.q)).pop(); console.log('PHONE', JSON.stringify(up && up.body));
    chk(`cliente ${w}: telefono importa 2 attività (corsa Whoop non duplicata)`, up && up.body.length === 2 && up.body.every(r => r.source === 'phone') && up.body.some(r => r.type === 'pallavolo' && r.min === 60) && up.body.some(r => r.type === 'corsa' && r.min === 20));
    // banner in Allenamento
    await p.goto(`http://localhost:${port}/#allenamento`); await p.waitForTimeout(1500);
    const ban = await p.evaluate(() => document.getElementById('atvTrIn')?.innerText.replace(/\s+/g, ' '));
    chk(`cliente ${w}: riquadro in Allenamento`, /Altre attività/.test(ban || ''), ban);
    { const E = (p._errs || []).filter(m => !/realtime:(tr-c|tr-p|msg)-/.test(m)); if (E.length) { console.log('errori', E); bad++; } }
    await p.close();
  }
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const p = await page(b, { role: 'pro', w, h, mobile: mob }); await withDb(p);
    await p.goto(`http://localhost:${port}/#clienti`); await p.waitForTimeout(1500);
    const nS = await p.locator('text=Scheda ›').count(); for (let i = 0; i < nS; i++) { await p.locator('text=Scheda ›').nth(i).click(); await p.waitForTimeout(500); if (/Alessandra Pilloni/.test(await p.evaluate(() => document.querySelector('.caH h1')?.textContent || ''))) break; await p.click('.caBack'); await p.waitForTimeout(400); } await p.waitForSelector('button[data-t="atv"]', { timeout: 15000 }).catch(() => {});
    const has = await p.locator('button[data-t="atv"]').count(); chk(`coach ${w}: tab Attività nella scheda`, has > 0);
    if (has) { await p.click('button[data-t="atv"]'); await p.waitForSelector('.atvSum', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400);
      const s = await p.evaluate(() => ({ n: [...document.querySelectorAll('.cpBox .atvI')].map(x => x.innerText.replace(/\s+/g, ' ')), by: document.querySelector('.cpBox p.note b')?.parentElement.innerText }));
      console.log(w, JSON.stringify(s).slice(0, 500), await p.evaluate(() => (document.querySelector('[data-atvc]')||{}).dataset?.atvc + ' ' + (document.querySelector('.atvSum')?.closest('div[class]')?.parentElement?.innerText||'').slice(0,300)));
      chk(`coach ${w}: vede 3 attività in sola lettura`, s.n.length === 3 && /Per tipo/.test(s.by || ""));
      await p.evaluate(() => document.querySelector('.atvSum').scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${OUT}/attivita-coach-${w}.png` }); }
    { const E = (p._errs || []).filter(m => !/realtime:(tr-c|tr-p|msg)-/.test(m)); if (E.length) { console.log('errori', E); bad++; } }
    await p.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' controlli falliti' : 'tutto ok'); process.exit(bad ? 1 : 0); })();
