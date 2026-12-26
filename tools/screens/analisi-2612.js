// Analisi del 26/12: letture su colonne che esistono davvero, punti degli allenamenti nuovi, bici sui rulli, automazioni giornaliere.
// node tools/screens/analisi-2612.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
const CL0 = '00000000-0000-4000-8000-000000000100';
let bad = 0; const chk = (n, c, x) => { console.log((c ? 'ok  ' : 'ERR ') + n + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) bad++; };
const wk = (d, k) => new Date(+new Date(d) - k * 7 * 864e5).toISOString();
(async () => {
  const srv = await serve(9100 + Math.floor(Math.random() * 300)), port = srv.address().port, b = await chromium.launch();
  const T0 = '2027-01-12T10:00:00.000Z'; // orologio fermo: 5 settimane di fila, 3 delle quali dopo la correzione
  const extra = () => ({ workout_logs: [0, 1, 2, 3, 4].map(k => ({ id: 500 + k, client_id: CL0, pro_id: PRO, name: 'Upper', done_at: wk(T0, k), data: [] })), points: [] });
  const watch = p => { const L = []; p.on('request', r => { const u = new URL(r.url()); if (/\/rest\/v1\//.test(u.pathname)) L.push({ t: u.pathname.split('/')[3], m: r.method(), s: u.searchParams.get('select') || '', q: decodeURIComponent(u.search), b: r.method() === 'POST' ? r.postData() : '' }); }); return L; };

  // cliente
  const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra }), L = watch(p);
  await p.clock.setFixedTime(new Date(T0)).catch(() => {});
  await p.goto(`http://localhost:${port}/#attivita`); await p.waitForSelector('.atvTop [data-atv-new]', { timeout: 20000 }); await p.waitForTimeout(2500);
  const wl = L.filter(x => x.t === 'workout_logs');
  chk('nessuna lettura di workout_logs.created_at', wl.length && !wl.some(x => /created_at/.test(x.s)), wl.map(x => x.s));
  const pts = [...new Map(L.filter(x => x.t === 'points' && x.m === 'POST').flatMap(x => JSON.parse(x.b)).map(x => [x.kind + x.ref, x])).values()]; // il database scarta i doppioni
  chk('punti solo per gli allenamenti dal 26/12 in poi', pts.filter(x => x.kind === 'workout').map(x => x.ref).sort().join() === '500,501,502', pts.filter(x => x.kind === 'workout').map(x => x.ref));
  chk('una sola serie da 30 per 4 settimane di fila', pts.filter(x => x.kind === 'streak').length === 1, pts.filter(x => x.kind === 'streak'));
  await p.evaluate(() => document.querySelectorAll('.pmC,.upd,.instO').forEach(e => e.remove()));
  await p.click('.atvTop [data-atv-new]'); await p.fill('.atvF [data-atv-q]', 'rulli'); await p.click('.atvF [data-atv-ty="rulli"]');
  await p.fill('.atvF [name=mm]', '45'); await p.fill('.atvF [name=dist]', '24'); await p.click('.atvF button[type=submit]'); await p.waitForTimeout(500);
  const a = L.filter(x => x.t === 'activities' && x.m === 'POST').map(x => JSON.parse(x.b)).pop();
  chk('bici sui rulli scelta e salvata', a && a.type === 'rulli' && a.min === 45 && a.km === 24 && a.extra.kcalEst > 0, a);
  chk('nessun errore di pagina (cliente)', !(p._errs || []).length, p._errs);

  // coach
  const c = await page(b, { role: 'pro' }), K = watch(c);
  await c.goto(`http://localhost:${port}/#clienti`); await c.waitForFunction(() => window.COACHAPP && COACHAPP.open, null, { timeout: 20000 }); await c.waitForTimeout(1500);
  await c.evaluate(id => COACHAPP.open(id, 'sum'), CL0); await c.waitForTimeout(2500);
  const wd = K.filter(x => x.t === 'wearable_daily');
  chk('scheda cliente: dati dei dispositivi letti per patient_id', wd.length && wd.every(x => /patient_id=eq/.test(x.q) && !/[?&](user_id|client_id)=/.test(x.q)), wd.map(x => x.q));
  chk('nomi dei clienti senza la colonna inesistente', !K.some(x => x.t === 'coach_clients' && /\bname\b/.test(x.s)));
  chk('nessun errore di pagina (coach)', !(c._errs || []).length, c._errs);
  await b.close(); srv.close();

  // lato server
  const sql = R('supabase/automazioni-giornaliere-fix.sql');
  chk('automazioni: niente più record vuoto', !/r := null|r\.ref|into r\b/.test(sql) && /v_ref text/.test(sql));
  chk('segnali: stesso calcolo nell\'app e negli avvisi', R('web/signals.js') === R('supabase/functions/notify/signals.js'));
  const nt = R('supabase/functions/notify/index.ts');
  chk('avvisi del coach: solo colonne esistenti di notify_state', !/sig_seen|last_event_at|last_summary_day/.test(nt));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
