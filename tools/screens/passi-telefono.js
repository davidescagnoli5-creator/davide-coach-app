// Passi dal telefono (Mirko 28/12): la vecchia copia del server non deve coprire i passi appena letti da Google Health / Health Connect,
// né essere rimandata da un altro dispositivo; chi ha davvero un Oura non cambia. node tools/screens/passi-telefono.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (c || x == null ? '' : ' → ' + JSON.stringify(x))); if (!c) fail++; };
const CL = '00000000-0000-4000-8000-000000000100', D = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const now = new Date().toISOString();
const SRV = x => [0, 1, 2, 3].map(i => Object.assign({ client_id: CL, user_id: CL, day: D(i), updated_at: now }, { data: Object.assign({ steps: 1000 + i, weight: 80 }, x || {}) }));
(async () => { const srv = await serve(8900 + Math.floor(Math.random() * 80)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const open = async (rows, sent) => { const p = await page(b, { role: 'client', w: 390, h: 844, mobile: true, extra: () => ({ health_days: rows, wearable_metrics: [], wearable_daily: [] }) }); p._e = []; p.on('pageerror', e => p._e.push(e.message));
    p.on('request', r => { if (/rest\/v1\/health_days/.test(r.url()) && r.method() === 'POST') try { sent.push(...[].concat(r.postDataJSON())); } catch (e) {} });
    await p.goto(origin + '/#dispositivi'); await p.waitForFunction(() => window.HDAYS && window.__nativeHealth && HDAYS().length >= 4, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(2500); return p; };
  const steps = p => p.evaluate(() => Object.fromEntries(HDAYS().map(d => [d.day, d.steps])));

  { const sent = [], p = await open(SRV(), sent); let s = await steps(p);
    ok(s[D(1)] === 1001, 'senza telefono si vedono i dati già salvati', s); ok(!sent.length, 'da un altro dispositivo la copia del server non si rimanda', sent.length);
    await p.evaluate(([a, c]) => __nativeHealth({ t: 'days', source: 'Health Connect', ask: false, days: [{ day: a, steps: 9200, stepsSrc: 'com.fitbit.fitbitmobile:9200|android:6100' }, { day: c, steps: 8400 }] }), [D(1), D(0)]);
    await p.waitForTimeout(2500); s = await steps(p);
    ok(s[D(1)] === 9200 && s[D(0)] === 8400, 'i passi letti dal telefono vincono sulla copia vecchia', s); ok(s[D(3)] === 1003, 'i giorni che il telefono non ha restano quelli salvati', s);
    ok(sent.some(r => r.day === D(1) && r.data.steps === 9200), 'i passi nuovi arrivano al coach', sent.map(r => [r.day, r.data.steps]));
    ok(!sent.some(r => r.day === D(3)), 'si rimandano solo i giorni letti dal telefono');
    await p.reload(); await p.waitForTimeout(4500); s = await steps(p); ok(s[D(1)] === 9200 && s[D(0)] === 8400, 'dopo la riapertura restano i passi nuovi', s);
    ok(!p._e.filter(e => !/postgres_changes/.test(e)).length, 'nessun errore JS', p._e.slice(0, 2)); await p.context().close(); }

  { const p = await open(SRV({ readiness: 81, fromOura: 1 }), []); const r = await p.evaluate(() => ({ s: HDAYS().map(d => d.steps), src: HDAYS().map(d => d._src || '') }));
    ok(r.s.length >= 4 && r.src.every(x => /oura/.test(x)), 'chi ha un Oura lo ritrova come Oura', r); await p.context().close(); }

  { const p = await open(SRV(), []); const r = await p.evaluate(([old, rec]) => { const f = HCDAYS.cutHalfDay, L = [{ day: old, steps: 349, weight: 80 }, { day: rec, steps: 9000 }]; return { a: f(L, 22), b: f(L, 23), t: HCDAYS.stepSrcTxt('com.fitbit.fitbitmobile:9200|android:6100') }; }, [D(60), D(2)]);
    ok(r.a[0].steps == null && r.a[0].weight === 80 && r.a[1].steps === 9000, 'app fino alla 22: il giorno letto a metà non sostituisce quello intero', r.a); ok(r.b[0].steps === 349, 'dalla 23 il primo giorno è intero e si tiene', r.b);
    ok(/Google Health/.test(r.t) && /Telefono/.test(r.t), 'si legge da quale app arrivano i passi', r.t); await p.context().close(); }
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0); })();
