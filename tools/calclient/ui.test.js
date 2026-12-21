// Prova interfaccia calendario condiviso: cliente (Appuntamenti, Oggi, lista spesa) e coach (tab Calendario), Supabase finto con scritture
const M = require('../screens/mock.js'); const { chromium } = require('playwright');
const PRO = '00000000-0000-4000-8000-000000000001', CL0 = '00000000-0000-4000-8000-000000000100';
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const day = new Date(); day.setHours(12, 0, 0, 0);
const at = (h, m = 0, k = 0) => { const d = new Date(day); d.setDate(d.getDate() + k); d.setHours(h, m, 0, 0); return d.toISOString(); };
const EVS = []; for (let k = -2; k < 10; k++) { EVS.push({ s: at(9, 0, k), e: at(12, 45, k), t: 'Ufficio' }, { s: at(12, 45, k), e: at(14, 0, k), t: 'Riunione progetto' }); if (k % 3 === 0) EVS.push({ s: at(20, 30, k), e: at(22, 30, k), t: 'Cena al ristorante' }); }
EVS.push({ s: at(6, 30, 2), e: at(21, 0, 2), t: 'Turno lungo' });
EVS.push({ s: at(15, 0, 0), e: at(15, 30, 0), t: 'Libero', free: true });
function store() {
  return { client_cal: [], cal_feeds: [{ user_id: CL0, token: 'tok', import_url: 'https://calendar.example/x.ics', opts: {} }], shop_lists: [{ user_id: CL0, data: { items: [{ id: 'a', n: 'Riso', q: 1, u: 'kg', done: false, src: 'man' }], trip: {} } }],
    circ_profiles: [{ client_id: CL0, pro_id: PRO, cfg: { train: { from: '17:30', to: '19:30' } }, auto: {}, mods: [] }],
    meal_plans: [{ client_id: CL0, pro_id: PRO, plan: { meals: [{ n: 'Colazione', t: '07:30' }, { n: 'Pranzo', t: '13:00' }, { n: 'Spuntino', t: '16:30' }, { n: 'Cena', t: '20:45' }] } }],
    supp_plans: [{ client_id: CL0, pro_id: PRO, plan: { items: [{ name: 'Creatina', dose: '5 g', timing: 'post allenamento' }] } }] };
}
function apply(rows, u) {
  for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(eq|neq)\.(.*)$/.exec(v); if (!m) continue; rows = rows.filter(r => m[1] === 'eq' ? String(r[k]) === m[2] : String(r[k]) !== m[2]); }
  return rows;
}
// stessa regola del trigger SQL: "busy" toglie titoli, "off" svuota
const clean = r => { if (r.level === 'off') { r.events = []; r.ai = false; } if (r.level === 'busy') r.events = (r.events || []).map(e => { const o = { ...e }; delete o.t; delete o.loc; return o; }); return r; };
async function mkPage(b, role, w, D, W) {
  const p = await M.page(b, { role, w, h: w < 600 ? 844 : 900, mobile: w < 600 });
  p._errs = []; p.on('pageerror', e => p._errs.push(String(e) + ' @ ' + String(e.stack || '').split('\n').slice(1, 4).join(' | ')));
  if (process.env.NOCC) await p.context().route(/calclient\.js/, r => r.fulfill({ body: '' }));
  await p.context().route(/\/api\/ical/, r => r.fulfill({ json: { events: EVS, name: 'Calendario di prova' } }));
  await p.context().route(/supabase\.co\/rest\/v1\/(client_cal|cal_feeds|shop_lists|circ_profiles|meal_plans|supp_plans)/, async route => {
    const rq = route.request(), u = new URL(rq.url()), tb = u.pathname.split('/')[3], m = rq.method(); const T = D[tb];
    const one = (rq.headers()['accept'] || '').includes('pgrst.object');
    if (m === 'GET') { let rows = apply(T, u); if (tb === 'client_cal' && role === 'pro') rows = rows.filter(r => r.level !== 'off'); return route.fulfill({ json: one ? (rows[0] || null) : rows }); }
    const body = rq.postDataJSON(); W.push({ tb, m, body }); let out = [];
    if (m === 'POST') { const key = tb === 'shop_lists' || tb === 'cal_feeds' ? 'user_id' : 'client_id'; (Array.isArray(body) ? body : [body]).forEach(r => { const ex = T.find(x => x[key] === r[key]); if (ex) { Object.assign(ex, r); out.push(tb === 'client_cal' ? clean(ex) : ex); } else { const n = tb === 'client_cal' ? clean({ level: 'off', ai: false, events: [], ...r }) : r; T.push(n); out.push(n); } }); }
    if (m === 'PATCH') apply(T, u).forEach(x => { Object.assign(x, body); if (tb === 'client_cal') clean(x); out.push(x); });
    return route.fulfill({ status: 201, json: one ? (out[0] || null) : out });
  });
  return p;
}
(async () => {
  const srv = await M.serve(9500 + Math.floor(Math.random() * 400)); const port = srv.address().port; const b = await chromium.launch();
  const D = store(), W = [];
  // ---------- CLIENTE: Appuntamenti ----------
  const c = await mkPage(b, 'client', 390, D, W);
  await c.goto(`http://localhost:${port}/#agenda`); await c.waitForTimeout(4500);
  t('card condivisione', !!(await c.$('#ccShare')), await c.evaluate(() => (document.getElementById('csBox') || {}).innerText || 'nessun csBox'));
  const txt = await c.$eval('#ccShare', e => e.innerText).catch(() => ''); t('tre scelte', /Non condividere/.test(txt) && /Solo gli orari/.test(txt) && /Orari e titoli/.test(txt), txt);
  t('parte spento', await c.$eval('[data-cc="lv:off"]', e => e.checked).catch(() => false));
  t('AI disattivata finché spento', await c.$eval('[data-cc="ai"]', e => e.disabled).catch(() => false));
  await c.screenshot({ path: __dirname + '/../screens/out/ccal-cliente-agenda.png', fullPage: true });
  await c.click('[data-cc="lv:busy"]'); await c.waitForTimeout(2000);
  let row = D.client_cal[0]; t('scelta salvata', row && row.level === 'busy', row);
  t('impegni caricati', row && row.events.length >= 20 && row.synced_at, row && row.events.length);
  t('solo orari: nessun titolo', row && !JSON.stringify(row.events).includes('Ufficio') && !W.some(w => w.tb === 'client_cal' && JSON.stringify(w.body).includes('Ufficio')), W.filter(w => w.tb === 'client_cal').map(w => JSON.stringify(w.body).slice(0, 200)));
  t('eventi liberi esclusi', row && row.events.every(e => !e.free));
  await c.click('[data-cc="lv:full"]'); await c.waitForTimeout(2000); row = D.client_cal[0];
  t('tutto: titoli presenti', row.level === 'full' && JSON.stringify(row.events).includes('Riunione progetto'), row.events.slice(0, 2));
  await c.click('[data-cc="ai"]'); await c.waitForTimeout(1200); t('AI attivata', D.client_cal[0].ai === true, D.client_cal[0]);
  await c.screenshot({ path: __dirname + '/../screens/out/ccal-cliente-agenda-on.png', fullPage: true });
  // ---------- CLIENTE: Oggi ----------
  await c.evaluate(() => { location.hash = '#oggi'; }); await c.waitForTimeout(2500);
  const og = await c.$eval('#ccOggi', e => e.innerText).catch(() => ''); t('La tua giornata', /La tua giornata/.test(og) && /Pranzo: 13:00/.test(og) && /allenarti/i.test(og), og);
  t('swipe settimana: 7 giorni + riepilogo', (await c.$$('#ccOggi .ccSlide')).length === 8, await c.$$eval('#ccOggi .ccSlide', a => a.map(x => x.getAttribute('aria-label'))));
  t('domani presente', /Domani/.test(og) && /Questa settimana/.test(og) && /Aggiornato alle/.test(og), og.slice(0, 300));
  await c.click('[data-ccb="ccgo:1"]'); await c.waitForTimeout(600);
  t('vai a domani', await c.$eval('#ccTrack', e => Math.round(e.scrollLeft / e.clientWidth) === 1));
  await c.click('[data-ccb="ccrefresh"]'); await c.waitForTimeout(1500);
  t('refresh mantiene giorno', await c.$eval('#ccTrack', e => Math.round(e.scrollLeft / e.clientWidth) === 1));
  t('fact mattino', /Calendario di oggi: impegni 09:00-12:45/.test(await c.evaluate(() => window.CALCLI.todayFact() || '')), await c.evaluate(() => window.CALCLI.todayFact()));
  t('fact senza titoli', !/Ufficio|Riunione/.test(await c.evaluate(() => window.CALCLI.todayFact() || '')));
  await c.click('[data-ccb="ccgo:7"]'); await c.waitForTimeout(600);
  const sb = await c.$('[data-ccb="shop"]'); t('proposta lista spesa', !!sb);
  if (sb) { await sb.click(); await c.waitForTimeout(1200); const it = D.shop_lists[0].data.items; t('alimenti in lista', it.length >= 4 && it.some(i => /Yogurt/.test(i.n)) && it.some(i => i.n === 'Riso'), it.map(i => i.n)); }
  await c.screenshot({ path: __dirname + '/../screens/out/ccal-cliente-oggi.png', fullPage: true });
  const wideC = await c.evaluate(() => [...document.querySelectorAll('#ccOggi *, #ccShare *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2).map(e => e.tagName + '.' + e.className).slice(0, 5)); t('telefono cliente senza sbordi', !wideC.length, wideC);
  console.log('errori cliente', [...new Set(c._errs)].slice(0, 5));
  // ---------- COACH ----------
  for (const [w, nm] of [[1440, 'computer'], [390, 'telefono']]) {
    const p = await mkPage(b, 'pro', w, D, []);
    await p.goto(`http://localhost:${port}/#clienti`); await p.waitForTimeout(3500);
    await p.evaluate(id => { const s = document.querySelector(`#v-clienti [data-cid="${id}"]`); (s.closest('[data-a],button,tr') || s).click(); }, CL0); await p.waitForTimeout(1500);
    const tabs = await p.$$eval('.caSeg button[data-t]', a => a.map(x => x.dataset.t)); t(nm + ' tab Calendario', tabs.includes('ccal'), tabs);
    await p.click('.caSeg button[data-t="ccal"]'); await p.waitForTimeout(1500);
    const ct = await p.$eval('.ccx', e => e.innerText).catch(() => ''); t(nm + ' vista coach', /Calendario del cliente/.test(ct) && /Tutto/.test(ct) && /Riunione progetto/.test(ct), ct.slice(0, 400));
    t(nm + ' adattamenti', /Pranzo: 13:00/.test(ct) && /Finestra per allenarti/.test(ct) && /Creatina alle/.test(ct) && /Pasto fuori casa/.test(ct), ct.slice(0, 1500));
    t(nm + ' 7 giorni', (await p.$$('.ccD')).length === 7);
    await p.click('[data-ccb="wk:1"]'); await p.waitForTimeout(400); t(nm + ' settimana dopo', !(await p.$('.ccD.t')));
    await p.click('[data-ccb="wk:-1"]'); await p.waitForTimeout(400); t(nm + ' torna a oggi', !!(await p.$('.ccD.t')));
    t(nm + ' tasto AI', !!(await p.$('[data-ccb="dave"]')));
    if (w < 600) { const wide = await p.evaluate(() => [...document.querySelectorAll('.ccx *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2).map(e => e.tagName + '.' + e.className).slice(0, 5)); t('telefono coach senza sbordi', !wide.length, wide); }
    await p.screenshot({ path: __dirname + `/../screens/out/ccal-coach-${nm}.png`, fullPage: true });
    if (w > 600) {
      const ai = await p.evaluate(id => window.CALCLI.aiSummary(id), CL0); t('riassunto AI', ai && ai.giorni.length === 7 && /Riunione/.test(JSON.stringify(ai)), ai && ai.giorni[0]);
      // solo orari → la vista coach e l'AI non hanno titoli; AI spenta → niente riassunto e Dave non legge la schermata
      D.client_cal[0].level = 'busy'; clean(D.client_cal[0]); D.client_cal[0].ai = false;
      await p.click('.caSeg button[data-t="note"]').catch(() => {}); await p.waitForTimeout(300); await p.click('.caSeg button[data-t="ccal"]'); await p.waitForTimeout(1200);
      const ct2 = await p.$eval('.ccx', e => e.innerText).catch(() => ''); t('solo orari lato coach', /Solo orari/.test(ct2) && !/Riunione|Ufficio|ristorante/.test(ct2) && /Occupato/.test(ct2), ct2.slice(0, 500));
      t('niente tasto AI senza consenso', !(await p.$('[data-ccb="dave"]')));
      t('Dave non legge', await p.$eval('.ccx', e => e.hasAttribute('data-noai')));
      t('AI senza permesso: null', (await p.evaluate(id => window.CALCLI.aiSummary(id), CL0)) === null);
      D.client_cal[0].level = 'off'; clean(D.client_cal[0]);
      await p.click('.caSeg button[data-t="note"]').catch(() => {}); await p.waitForTimeout(300); await p.click('.caSeg button[data-t="ccal"]'); await p.waitForTimeout(1200);
      t('revocato: niente', /non ha condiviso/.test(await p.$eval('.ccx', e => e.innerText).catch(() => '')));
      D.client_cal[0].level = 'full'; D.client_cal[0].events = EVS.filter(e => !e.free); D.client_cal[0].ai = true;
    }
    console.log('errori coach ' + nm, [...new Set(p._errs)].filter(e => !/postgres_changes/.test(e)).slice(0, 5));
  }
  console.log(`calclient ui: ${ok} ok, ${ko} falliti`); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
