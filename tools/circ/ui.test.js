// Prova interfaccia ritmo circadiano: coach (scheda cliente) e cliente (Progressi/Oggi) con Supabase finto e scritture in memoria
const M = require('../screens/mock.js'); const { chromium } = require('playwright');
const C = require('../../web/circcore.js');
const PRO = '00000000-0000-4000-8000-000000000001', CL0 = '00000000-0000-4000-8000-000000000100';
const DAY = 864e5, iso = t => C.isoDay(t);
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 300) : ''); } };
function store(withQuest) {
  const H = []; for (let i = 1; i <= 70; i++) { const d = iso(Date.now() - i * DAY), w = new Date(d + 'T12:00:00').getDay(), we = w === 0 || w === 6;
    H.push({ client_id: CL0, day: d, data: we ? { bedStart: '02:15', bedEnd: '10:45', sleepMin: 470 } : { bedStart: i % 3 ? '00:40' : '00:10', bedEnd: '07:05', sleepMin: 360 } }); }
  const E = []; for (let i = 0; i < 40; i++) { const d = iso(Date.now() - i * DAY), w = new Date(d + 'T12:00:00').getDay(); if (w > 0 && w < 6) E.push({ id: 1000 + i, client_id: CL0, kind: 'cal', day: d, data: { first: '08:30', last: '18:00', n: 3 } }); }
  if (withQuest) E.push({ id: 1, client_id: CL0, kind: 'quest', day: iso(Date.now() - 20 * DAY), data: { wd: 5, sw: '00:30', ww: '07:00', sf: '02:00', wf: '10:30', alF: 'no', shift: 'no', r1: 2, r2: 2, r3: 2, r4: 2, r5: 2 } });
  const L = []; for (let i = 0; i < 30; i++) { const h = i % 3 ? 19 : 7; L.push({ client_id: CL0, pro_id: PRO, name: 'Upper', done_at: new Date(Date.now() - i * 2 * DAY).toISOString().slice(0, 11) + String(h).padStart(2, '0') + ':30:00', feeling: h === 19 ? 4 : 2 }); }
  return { circ_profiles: [], circ_hist: [], circ_entries: E, health_days: H, workout_logs: L, client_events: [],
    meal_plans: [{ client_id: CL0, pro_id: PRO, plan: { meals: [{ n: 'Colazione', t: '06:45', kcal: 400, p: 25, c: 55, f: 10 }, { n: 'Pranzo', t: '13:00', kcal: 650, p: 40, c: 80, f: 18 }, { n: 'Spuntino', t: '17:00', kcal: 250, p: 20, c: 25, f: 8 }, { n: 'Cena', t: '22:45', kcal: 700, p: 45, c: 75, f: 22 }] } }],
    supp_plans: [{ client_id: CL0, pro_id: PRO, plan: { items: [{ name: 'Vitamina D3', dose: '2000 UI', timing: 'colazione' }], note: '' } }], messages: [] };
}
function apply(rows, u) {
  for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(eq|gte|lte|gt|lt|is|neq)\.(.*)$/.exec(v); if (!m) continue; const [, op, x] = m;
    rows = rows.filter(r => { if (!(k in r)) return op === 'is'; const a = r[k] == null ? null : String(r[k]);
      return op === 'eq' ? a === x : op === 'neq' ? a !== x : op === 'is' ? (x === 'null' ? a == null : true) : op === 'gte' ? a >= x : op === 'lte' ? a <= x : op === 'gt' ? a > x : a < x; }); }
  const o = u.searchParams.get('order'); if (o) { const [c, d] = o.split(',')[0].split('.'); rows = rows.slice().sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (d === 'desc' ? -1 : 1)); }
  const lim = u.searchParams.get('limit'); if (lim) rows = rows.slice(0, +lim); return rows;
}
async function mkPage(b, role, w, D, W) {
  const p = await M.page(b, { role, w, h: w < 600 ? 844 : 900, mobile: w < 600 });
  let seq = 5000;
  await p.context().route(/supabase\.co\/rest\/v1\/(circ_profiles|circ_hist|circ_entries|health_days|workout_logs|meal_plans|supp_plans|client_events|messages)/, async route => {
    const rq = route.request(), u = new URL(rq.url()), tb = u.pathname.split('/')[3], m = rq.method(); const T = D[tb];
    if (tb === 'messages' && m === 'GET') return route.fallback();
    if (tb === 'client_events' && m === 'GET' && !u.searchParams.get('kind')) return route.fallback();
    if (m === 'GET') { const rows = apply(T, u); const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ json: one ? (rows[0] || null) : rows }); }
    let body = rq.postDataJSON(); const arr = Array.isArray(body) ? body : [body]; W.push({ tb, m, body, q: u.search });
    let out = [];
    if (m === 'POST') { const oc = (u.searchParams.get('on_conflict') || '').split(',').filter(Boolean);
      arr.forEach(r => { const key = oc.length ? oc : tb === 'circ_profiles' || tb === 'meal_plans' || tb === 'supp_plans' ? ['client_id'] : null; const ex = key && T.find(x => key.every(k => String(x[k]) === String(r[k])));
        if (ex && (rq.headers()['prefer'] || '').includes('resolution=merge')) { Object.assign(ex, r); out.push(ex); } else { const n = Object.assign({ id: ++seq, at: new Date().toISOString(), created_at: new Date().toISOString() }, r); T.push(n); out.push(n); } }); }
    if (m === 'PATCH') { apply(T, u).forEach(x => { Object.assign(x, body); out.push(x); }); }
    if (m === 'DELETE') { const del = apply(T, u); D[tb] = T.filter(x => !del.includes(x)); }
    const one = (rq.headers()['accept'] || '').includes('pgrst.object'); return route.fulfill({ status: 201, json: one ? (out[0] || null) : out });
  });
  return p;
}
(async () => {
  const srv = await M.serve(9100 + Math.floor(Math.random() * 400)); const port = srv.address().port; const b = await chromium.launch();
  // ---------- COACH ----------
  const D = store(true), W = [];
  const p = await mkPage(b, 'pro', 1440, D, W);
  await p.goto(`http://localhost:${port}/#clienti`); await p.waitForTimeout(3500);
  await p.evaluate(id => { const s = document.querySelector(`#v-clienti [data-cid="${id}"]`); (s.closest('[data-a],button,tr') || s).click(); }, CL0); await p.waitForTimeout(1500);
  const tabs = await p.$$eval('.caSeg button[data-t]', a => a.map(x => x.dataset.t)); t('tab circ presente', tabs.includes('circ'), tabs);
  const chip = await p.$('[data-crchip]'); t('chip nel Riepilogo', !!chip);
  await p.click('.caSeg button[data-t="circ"]'); await p.waitForTimeout(1500);
  const txt = await p.$eval('.crx', e => e.innerText).catch(() => ''); t('pannello', /Ritmo circadiano/.test(txt), txt.slice(0, 200));
  t('tipo serotino', /Serotino/.test(txt), txt.slice(0, 300));
  t('jet lag', /Jet lag sociale (alto|moderato)/.test(txt));
  t('fonti', /Dispositivi/.test(txt) && /MCTQ/.test(txt) && /rMEQ/.test(txt) && /Calendario/.test(txt), txt.slice(0, 1500));
  t('grafico', await p.$$eval('.crChart svg rect', a => a.length) > 50);
  t('calendario nel grafico', await p.$$eval('.crChart svg line[stroke="#e8772e"]', a => a.length) > 10);
  t('allenamenti nel grafico', await p.$$eval('.crChart svg path[fill="#1f9d6b"]', a => a.length) > 5);
  await p.waitForTimeout(800);
  t('profilo salvato in automatico', D.circ_profiles.length === 1 && D.circ_profiles[0].auto.type, D.circ_profiles);
  t('storico creato', D.circ_hist.length === 1, D.circ_hist);
  await p.screenshot({ path: '' + __dirname + '/../screens/out/circ-coach-1440.png', fullPage: true });
  // suggerimento: orari pasti
  const sugs = await p.$$eval('[data-crx^="apply:"]', a => a.map(x => x.dataset.crx)); t('suggerimenti', sugs.includes('apply:meals') && sugs.includes('apply:train') && sugs.includes('apply:carbs'), sugs);
  await p.click('[data-crx="apply:meals"]'); await p.waitForTimeout(400); await p.click('.crQ [data-q="ok"]'); await p.waitForTimeout(1200);
  const mp = D.meal_plans[0].plan.meals; t('orari pasti cambiati', mp[0].t !== '06:45' && C.toMin(mp[3].t) < C.toMin('22:45'), mp.map(m => m.t));
  t('mods salvate', (D.circ_profiles[0].mods || []).some(m => m.k === 'meals'));
  t('messaggio al cliente', W.some(w => w.tb === 'messages' && w.m === 'POST'));
  await p.click('[data-crx="apply:train"]'); await p.waitForTimeout(400); await p.click('.crQ [data-q="ok"]'); await p.waitForTimeout(1200);
  t('finestra allenamento', D.circ_profiles[0].cfg.train && D.circ_profiles[0].cfg.train.from, D.circ_profiles[0].cfg);
  const mg = await p.$('[data-crx="apply:mg"]'); if (mg) { await mg.click(); await p.waitForTimeout(400); await p.click('.crQ [data-q="ok"]'); await p.waitForTimeout(1200); t('magnesio aggiunto', D.supp_plans[0].plan.items.some(i => /Magnesio/.test(i.name)), D.supp_plans[0].plan); } else t('mg presente', false);
  // il coach corregge il tipo
  await p.selectOption('[data-crf="type"]', 'i'); await p.fill('[data-crf="pnote"]', 'Turni da gennaio'); await p.fill('[data-crf="note"]', 'Lavoriamo sulla sveglia del weekend'); await p.click('[data-crx="save"]'); await p.waitForTimeout(1200);
  t('tipo coach salvato', D.circ_profiles[0].type === 'i'); t('storico coach', D.circ_hist.some(h => h.src === 'coach' && h.type === 'i'), D.circ_hist);
  t('nota privata in client_events', D.client_events.some(e => e.kind === 'clin:circ' && e.body === 'Turni da gennaio'));
  // impostazioni
  await p.click('[data-crd="6"]'); await p.selectOption('[data-crf="every"]', '7'); await p.click('[data-crx="savecfg"]'); await p.waitForTimeout(1000);
  t('impostazioni', D.circ_profiles[0].cfg.every === 7 && D.circ_profiles[0].cfg.wdays.includes(6), D.circ_profiles[0].cfg);
  await p.click('[data-crx="range:180"]'); await p.waitForTimeout(300);
  await p.click('[data-crx="askq"]'); await p.waitForTimeout(800); t('askQ', !!D.circ_profiles[0].cfg.askQ);
  // compila con il cliente
  await p.click('[data-crx="fillq"]'); await p.waitForTimeout(300);
  for (const k of ['r1', 'r2', 'r3', 'r4', 'r5']) await p.click(`.crQ input[name="${k}"] >> nth=1`);
  await p.click('.crQ [data-q="ok"]'); await p.waitForTimeout(1500);
  t('questionario dal coach', D.circ_entries.some(e => e.kind === 'quest' && e.by_pro && e.day === iso(Date.now())));
  // Dave: snapshot senza il pannello
  const sn = await p.evaluate(() => { const v = document.querySelector('.view.on'); const hid = [...document.querySelectorAll('[data-noai]')]; hid.forEach(x => x.style.display = 'none'); const s = v.innerText; hid.forEach(x => x.style.display = ''); return s; });
  t('Dave non legge i valori', !/Metà del sonno nei giorni liberi/.test(sn));
  const ai = await p.evaluate(id => window.CIRC.aiSummary(id), CL0); t('riassunto AI', ai && ai.tipo === 'Intermedio' && !/msfsc|nights|bedStart|wake/.test(JSON.stringify(ai)), ai);
  await p.screenshot({ path: '' + __dirname + '/../screens/out/circ-coach-1440-dopo.png', fullPage: true });
  console.log('errori coach', [...new Set(p._errs || [])].filter(e => !/postgres_changes/.test(e)).slice(0, 5));
  // telefono coach
  const pm = await mkPage(b, 'pro', 390, D, []); await pm.goto(`http://localhost:${port}/#clienti`); await pm.waitForTimeout(3500);
  await pm.evaluate(id => { const s = document.querySelector(`#v-clienti [data-cid="${id}"]`); (s.closest('[data-a],button,tr') || s).click(); }, CL0); await pm.waitForTimeout(1200); await pm.click('.caSeg button[data-t="circ"]').catch(e => console.log(e.message)); await pm.waitForTimeout(1500);
  const wide = await pm.evaluate(() => [...document.querySelectorAll('.crx *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2).map(e => e.tagName + '.' + e.className).slice(0, 5)); t('telefono senza sbordi', !wide.length, wide);
  await pm.screenshot({ path: '' + __dirname + '/../screens/out/circ-coach-390.png', fullPage: true });
  // ---------- CLIENTE ----------
  const D2 = store(false), W2 = []; D2.circ_profiles.push({ client_id: CL0, pro_id: PRO, type: null, pattern: null, auto: { type: 's', sjl: 150 }, note: 'Lavoriamo sulla sveglia', mods: [{ k: 'luce', t: 'Luce del giorno al mattino', x: '20 minuti fuori', at: new Date().toISOString() }], shared: true, cfg: { askQ: iso(Date.now()), every: 14, qEvery: 6 } });
  const c = await mkPage(b, 'client', 390, D2, W2); await c.goto(`http://localhost:${port}/#oggi`); await c.waitForTimeout(4000);
  t('promemoria in Oggi', !!(await c.$('#crOggi')));
  await c.screenshot({ path: '' + __dirname + '/../screens/out/circ-cliente-oggi.png' });
  await c.evaluate(() => location.hash = '#progressi'); await c.waitForTimeout(1500);
  const ct = await c.$eval('#circBox', e => e.innerText).catch(() => ''); t('riquadro cliente', /Tendente serotino|Serotino moderato/.test(ct) && /Luce del giorno/.test(ct) && /Lavoriamo sulla sveglia/.test(ct), ct);
  await c.click('#circBox [data-crc="quest"]'); await c.waitForTimeout(300);
  await c.click('.crQ [data-q="ok"]'); await c.waitForTimeout(400); t('blocca senza risposte', !!(await c.$('.crQ')));
  for (const k of ['r1', 'r2', 'r3', 'r4', 'r5']) await c.click(`.crQ input[name="${k}"] >> nth=3`);
  await c.click('.crQ [data-q="ok"]'); await c.waitForTimeout(1500);
  t('questionario cliente', D2.circ_entries.some(e => e.kind === 'quest' && !e.by_pro), W2.filter(w => w.tb === 'circ_entries'));
  t('promemoria sparito', !(await c.$('#crOggi')));
  await c.click('#circBox [data-crc="night"]'); await c.waitForTimeout(300); await c.fill('.crQ [data-t="s"]', '01:15'); await c.click('.crQ [data-q="ok"]'); await c.waitForTimeout(1200);
  t('notte salvata', D2.circ_entries.some(e => e.kind === 'sleep' && e.data.s === '01:15'));
  await c.click('#circBox [data-crc="check"]'); await c.waitForTimeout(300); await c.click('.crQ input[name="peak"] >> nth=2'); await c.click('.crQ [data-q="ok"]'); await c.waitForTimeout(1200);
  t('check salvato', D2.circ_entries.some(e => e.kind === 'check' && e.data.peak === 's'));
  // calendario condiviso (CALSYNC finto)
  await c.evaluate(() => { window.CALSYNC = Object.assign(window.CALSYNC || {}, { linked: () => true, events: async () => [{ s: new Date(Date.now() - 864e5 + 0).toISOString().slice(0, 10) + 'T08:15:00', e: new Date(Date.now() - 864e5).toISOString().slice(0, 10) + 'T09:00:00', t: 'Segreto' }, { s: new Date().toISOString().slice(0, 10) + 'T00:00:00', e: new Date(Date.now() + 864e5).toISOString().slice(0, 10) + 'T00:00:00', allDay: true, t: 'Ferie' }] }); window.CIRC.mountClient(true); });
  await c.waitForTimeout(1500);
  const cb = await c.$('#circBox input[data-crc="cal"]'); t('opzione calendario', !!cb);
  if (cb) { await cb.check(); await c.waitForTimeout(1800); const cal = D2.circ_entries.filter(e => e.kind === 'cal' && e.client_id); const rec = W2.filter(w => w.tb === 'circ_entries' && JSON.stringify(w.body).includes('"cal"')); t('orari calendario caricati senza titoli', rec.some(r => JSON.stringify(r.body).includes('08:15')) && !rec.some(r => JSON.stringify(r.body).includes('Segreto')), rec.map(r => r.body)); }
  await c.screenshot({ path: '' + __dirname + '/../screens/out/circ-cliente-progressi.png', fullPage: true });
  console.log('errori cliente', [...new Set(c._errs || [])].filter(e => !/postgres_changes/.test(e)).slice(0, 5));
  console.log(ok, 'ok', ko, 'ko'); await b.close(); srv.close();
})();
