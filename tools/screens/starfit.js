// Bilancia Starfit (Davide 29/12): 15 schede in Dispositivi con le 14 di prima uguali, stato vero (mai verde se è ferma), istruzioni Android/iPhone,
// ricerca «Starfit»/«StartFit» che porta alla scheda, scheda cliente del coach, pesata nuova in Progressi da sola. node tools/screens/starfit.js [cartella]
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const OUT = process.argv[2] || 'tools/screens/out'; require('fs').mkdirSync(OUT, { recursive: true });
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (c || x == null ? '' : ' → ' + JSON.stringify(x))); if (!c) fail++; };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const OLD = ['Oura Ring', 'Salute — Health Connect / Apple Salute', 'Fitbit', 'Whoop', 'Withings (bilance Body e orologi)', 'Polar', 'Garmin', 'Apple Watch', 'Samsung Galaxy Watch', 'Amazfit / Zepp e Xiaomi', 'Huawei Watch', 'Coros', 'Suunto', 'Qualsiasi bilancia impedenziometrica'];
const SF = 'com.icomon.starfit.starfit', ago = h => new Date(Date.now() - h * 36e5).toISOString(), CL = '00000000-0000-4000-8000-000000000100';
const key = x => Object.assign({ os: 'android', created: ago(300), seen: ago(.2), hb: true, err: null, w: 78.4, day: ago(1).slice(0, 10), at: ago(1), src: SF, recv: ago(.8) }, x || {});
const BG = { on: true, at: ago(.1), err: '' };
const ONLY = process.env.SOLO && new RegExp(process.env.SOLO); (async () => { const srv = await serve(8900 + Math.floor(Math.random() * 90)), origin = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  const open = async ({ role = 'client', w = 390, h = 844, ua, native, keys, hash = '#dispositivi', days, hcOn, pop }) => { const box = { keys, days: days || [] };
    const p = await page(b, { role, w, h, mobile: w < 800, extra: () => ({ health_days: box.days, wearable_metrics: [], wearable_daily: [], wearable_connections: [] }) }); p.box = box;
    await p.addInitScript(() => { const st = () => { const x = document.createElement('style'); x.textContent = '.pmC,.upd{display:none!important}'; document.head.appendChild(x); }; if (document.head) st(); else document.addEventListener('DOMContentLoaded', st); });
    // pop: come su un telefono vero, con i pop-up accesi; novità e messaggi in coda vengono chiusi appena compaiono
    if (pop) await p.addInitScript(() => { localStorage.removeItem('dc-no-popups'); setInterval(() => { const x = document.querySelector('#dcNews,.pmC,#dyPref,.mpuO:not(.sfgO)'); if (x) { const b = x.querySelector('[data-close],[data-x],[data-cp=x],button'); b ? b.click() : x.remove(); } }, 250); });
    if (ua) await p.addInitScript(u => Object.defineProperty(navigator, 'userAgent', { get: () => u }), ua);
    if (native) await p.addInitScript(([bg]) => { window.__NATIVE_APP = { os: 'android', source: 'Health Connect', build: 24, hcbg: true, hcbat: true, hchb: true }; window.__sent = [];
      window.ReactNativeWebView = { postMessage: s => { const m = JSON.parse(s); __sent.push(m); if (m.id != null) setTimeout(() => window.__nativeReply && __nativeReply(Object.assign({ id: m.id, ok: true }, bg)), 20); } }; }, [BG]);
    await p.route(/rpc\/hc_status/, r => r.fulfill({ json: box.keys === null ? null : { now: new Date().toISOString(), keys: box.keys || [] } }));
    await p.route(/rest\/v1\/health_days/, r => r.request().method() === 'GET' ? r.fulfill({ json: box.days }) : r.fulfill({ status: 201, json: [] }));
    await p.goto(origin + '/' + hash); await p.waitForFunction(() => window.STARFIT && STARFIT.data !== undefined, null, { timeout: 15000 }).catch(() => {});
    if (hcOn) await p.evaluate(() => { S.hcOn = 1; devs(); }); await p.waitForTimeout(1200); return p; };
  const card = p => p.evaluate(() => { const c = document.getElementById('dev-starfit'); if (!c) return {}; return { t: c.innerText.replace(/\s+/g, ' '), k: (c.querySelector('[data-sf]') || {}).dataset ? c.querySelector('[data-sf]').dataset.sf : '', btn: [...c.querySelectorAll('.act button,.act a')].map(x => x.textContent), wide: c.scrollWidth - c.clientWidth }; });
  const end = async (p, n) => { const e = (p._errs || []).filter(x => !/postgres_changes/.test(x)); ok(!e.length, n + ': nessun errore JS', e.slice(0, 2)); await p.context().close(); };

  const J = []; // sezioni indipendenti, 4 alla volta
  J.push(async () => { const x = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await x.newPage(); await p.route(/supabase\.co|fonts\.g/, r => r.abort()); await p.goto(origin + '/#dispositivi'); await p.waitForTimeout(7500);
    const t = await p.evaluate(() => (document.querySelector('#dev-starfit .sfTag') || {}).textContent); ok(t === 'Accedi per vedere lo stato', 'senza account: invita ad accedere, non resta su «Controllo lo stato…»', t); await x.close(); });
  J.push(async () => { const p = await open({ w: 1440, h: 900, keys: [] }); const n = await p.evaluate(() => [...document.querySelectorAll('#devs [id^="dev-"] .dev b')].map(x => x.textContent)); let c = await card(p);
    ok(n.length === 16, 'computer: 16 schede', n); ok(OLD.every(x => n.includes(x)) && JSON.stringify(n.filter(x => !/^Starfit|^FitDays/.test(x))) === JSON.stringify(OLD), 'le 14 schede di prima, stessi nomi e stesso ordine', n);
    ok(c.k === 'off' && /Non collegata/.test(c.t), 'senza collegamento: «Non collegata»', c); ok(/Health Connect/.test(c.t) && /Apple Salute/.test(c.t), 'da computer: istruzioni Android e iPhone');
    const d = await p.evaluate(() => [document.querySelector('#dev-phone .src').textContent, document.querySelector('#dev-csv .src').textContent]); ok(d.every(x => /Starfit/.test(x)), 'Starfit nella scheda Salute e in quella CSV', d);
    await p.evaluate(() => document.getElementById('dev-starfit').scrollIntoView({ block: 'start' })); await p.screenshot({ path: OUT + '/starfit-pc.png' }); await end(p, 'computer'); });

  // stati, dalla funzione pura
  J.push(async () => { const p = await open({ keys: [] }); const st = await p.evaluate(L => L.map(([k, os]) => STARFIT.compute({ keys: k }, os).k), [
      [[key()], 'android'], [[key({ seen: ago(13) })], 'android'], [[key({ err: 'manca il permesso di leggere il peso in Health Connect' })], 'android'], [[key({ hb: false })], 'android'], [[key({ w: null })], 'android'],
      [[key({ src: 'com.withings.wiscale2' })], 'android'], [[key({ seen: null, created: ago(.2) })], 'android'], [[key({ seen: null })], 'android'], [[key({ os: 'ios', seen: null })], 'ios'], [[key({ os: 'ios', hb: false, src: 'apple-salute' })], 'ios'], [[key({ os: 'ios', seen: ago(40) })], 'ios'], [[key()], 'ios']]);
    ok(st.join() === 'ok,stop,err,app,wait,wait,wait,stop,stop,ok,stop,off', 'stati: verde solo con contatto recente e peso da Starfit', st); await end(p, 'stati'); });

  J.push(async () => { const p = await open({ ua: ANDROID, native: 1, keys: [key()], hcOn: 1 }); let c = await card(p);
    ok(c.k === 'ok' && /Ultima sincronizzazione: .*\d\d:\d\d/.test(c.t) && /78,4 kg/.test(c.t) && /Starfit\)/.test(c.t), 'app Android collegata: ultima sincronizzazione, ultimo peso, fonte', c); ok(c.btn.includes('Controlla ora'), 'tasto «Controlla ora»', c.btn);
    await p.evaluate(() => document.getElementById('dev-starfit').scrollIntoView({ block: 'start' })); await p.screenshot({ path: OUT + '/starfit-ok.png' });
    await p.click('#dev-starfit [data-hcs]'); ok(await p.evaluate(() => __sent.some(m => m.t === 'health-sync')), '«Controlla ora» chiede la lettura al telefono');
    p.box.keys = [key({ seen: ago(20) })]; await p.evaluate(() => STARFIT.refresh()); await p.waitForTimeout(400); c = await card(p);
    ok(c.k === 'stop' && /interrotta/.test(c.t) && /Consenti ad app chiusa/.test(c.t), 'telefono fermo da 20 ore: la scheda lo dice e offre il rimedio', c);
    await p.evaluate(() => document.getElementById('dev-starfit').scrollIntoView({ block: 'start' })); await p.screenshot({ path: OUT + '/starfit-ferma.png' }); ok(c.wide <= 1, 'niente esce dal riquadro', c.wide); await end(p, 'app Android'); });

  J.push(async () => { const p = await open({ ua: ANDROID, native: 1, keys: [] }); const c = await card(p); ok(c.btn.includes('Collega Starfit') && /accesso in background/.test(c.t), 'app Android da collegare: «Collega Starfit» e istruzioni', c);
    await p.click('#dev-starfit [data-hc]'); ok(await p.evaluate(() => __sent.some(m => m.t === 'health-connect')), '«Collega Starfit» apre i permessi di Health Connect'); await end(p, 'collegamento'); });
  J.push(async () => { const p = await open({ ua: ANDROID, keys: [] }); const c = await card(p); ok(c.btn.includes("Apri l'app Meridian") && /davidecoach/.test(await p.getAttribute('#dev-starfit .act a', 'href')), 'Android dal browser: porta all\'app', c.btn); await end(p, 'browser Android'); });
  J.push(async () => { const p = await open({ ua: IPHONE, keys: [] }); const c = await card(p); ok(c.btn.includes('Collega con Apple Salute') && /non è automatico al 100%/.test(c.t) && /automazione/.test(c.t), 'iPhone: dichiara cosa è automatico e cosa no', c);
    await p.click('#dev-starfit [data-goto]'); await p.waitForTimeout(900); ok(await p.evaluate(() => { const r = document.querySelector('[data-iossal]'); return !!r && r.getBoundingClientRect().top < innerHeight * 2; }), 'iPhone: porta al collegamento Apple Salute');
    await p.evaluate(() => document.getElementById('dev-starfit').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/starfit-iphone.png' }); await end(p, 'iPhone'); });

  // FitDays (Lorella e Mirko, 31/12): stessa bilancia, altra app
  J.push(async () => { const p = await open({ ua: ANDROID, native: 1, hcOn: 1, keys: [key({ src: 'cn.fitdays.fitdays' })] }); const t = await p.evaluate(() => [document.getElementById('dev-fitdays').innerText, document.getElementById('dev-starfit').innerText, STARFIT.compute(STARFIT.data, 'android').k]); ok(t[2] === 'ok' && /Collegata/.test(t[0]) && /FitDays\)/.test(t[0]) && !/Starfit/.test(t[0]) && /78,4 kg/.test(t[0]), 'pesata da FitDays: scheda collegata, con il peso', t);
    await p.evaluate(() => document.getElementById('dev-fitdays').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.locator('#dev-fitdays').screenshot({ path: OUT + '/fitdays-collegata.png' }); await end(p, 'FitDays'); });
  // proposta automatica all'apertura (Davide 29/12): ogni cliente, dal telefono, senza che il coach faccia niente
  const pop = p => p.evaluate(() => { const o = document.querySelector('.sfgO'); return o ? o.innerText.replace(/\s+/g, ' ') : null; });
  const waitPop = (p, ms) => p.waitForSelector('.sfgO', { timeout: ms || 20000 }).then(() => pop(p)).catch(async () => console.log('   occupato:', await p.evaluate(() => [STARFIT.data, DC.prof && DC.prof.prefs.sfAsk, document.activeElement.outerHTML.slice(0, 120), [...document.querySelectorAll(".vcO,.tr-ov,.plO,.pl-ov,.xo,.dyO,.accS,.pmC,.mpuO,.pvO,#dcNews,[data-bn-overlay]")].map(x => x.id + "." + x.className), DCNEWS.busy(), PLANMSG.busy(), COACHPOP.busy(), [...document.querySelectorAll('.pmC,.mpuO,.pvO,.xo,#dcNews,[data-bn-overlay]')].map(x => x.className)])) );
  J.push(async () => { const p = await open({ ua: ANDROID, native: 1, keys: [], hash: '#oggi', pop: 1 }); let t = await waitPop(p); ok(/Collega la tua bilancia Starfit/.test(t) && /accesso in background/.test(t), 'app Android: la guida si apre da sola', t);
    await p.screenshot({ path: OUT + '/starfit-guida-android.png' }); await p.click('.sfgO [data-sfg=go]'); ok(await p.evaluate(() => __sent.some(m => m.t === 'health-connect')) && /Attendo i permessi/.test(await pop(p)), 'il tasto apre i permessi di Health Connect');
    p.box.keys = [key({ w: null, src: '' })]; await p.evaluate(() => STARFIT.refresh()); await p.waitForTimeout(300); ok(/manca Starfit/.test(await pop(p)), 'permessi dati: la guida passa alla bilancia', await pop(p));
    p.box.keys = [key()]; await p.evaluate(() => STARFIT.refresh()); await p.waitForTimeout(300); t = await pop(p); ok(/Starfit è collegata/.test(t) && /78,4 kg/.test(t), 'prima pesata: «Starfit è collegata» con il peso', t);
    await p.screenshot({ path: OUT + '/starfit-guida-ok.png' }); await p.click('.sfgO [data-sfg=done]'); ok(!(await pop(p)), 'Fatto chiude'); await end(p, 'guida app Android'); });
  J.push(async () => { const p = await open({ ua: IPHONE, keys: [], hash: '#oggi', pop: 1 }); let t = await waitPop(p); ok(/Collega la tua bilancia Starfit/.test(t) && /Apple Salute/.test(t), 'iPhone: la guida si apre da sola', t); await p.evaluate(() => { window.iosKey = async () => 'CODICE-DI-PROVA-1234567890'; });
    await p.route(/meridian-salute\.shortcut/, r => r.fulfill({ status: 204 })); await p.click('.sfgO [data-iossal]'); await p.waitForTimeout(900); t = await pop(p); ok(/Download/.test(t) && /Aggiungi comando/.test(t) && /quando si chiude/.test(t), 'iPhone: i passi compaiono nella guida, download compreso', t);
    p.box.keys = [key({ os: 'ios', hb: false, seen: null, created: ago(.1) })]; await p.evaluate(() => STARFIT.refresh()); await p.waitForTimeout(300); ok(/Aggiungi comando/.test(await pop(p)), 'i passi restano mentre li segue');
    await p.evaluate(() => { document.querySelector('.sfgT').scrollTop = 0; }); await p.screenshot({ path: OUT + '/starfit-guida-iphone.png' }); await p.click('.sfgO [data-sfg=no]'); const a = await p.evaluate(() => DC.prof.prefs.sfAsk); ok(a && a.no === true, '«Non ho una bilancia Starfit» la spegne', a); await end(p, 'guida iPhone'); });
  J.push(async () => { const p = await open({ ua: ANDROID, keys: [], hash: '#oggi', pop: 1 }); const t = await waitPop(p); ok(/Apri l'app Meridian/.test(t), 'Android dal browser: la guida porta all\'app', t); await p.click('.sfgO [data-sfg=later]'); await p.reload(); await p.waitForTimeout(12000); ok(!(await pop(p)), '«Più tardi»: alla riapertura non insiste'); await end(p, 'guida browser Android'); });
  for (const [n, o] of [['cliente già collegato', { ua: ANDROID, native: 1, keys: [key()], hcOn: 1 }], ['cliente da computer', { w: 1440, h: 900, keys: [] }], ['professionista', { role: 'pro', ua: ANDROID, keys: [], hash: '#clienti' }]]) J.push(async () => { const p = await open(Object.assign({ hash: '#oggi', pop: 1 }, o)); await p.waitForTimeout(12000); ok(!(await pop(p)), n + ': nessuna proposta', await pop(p)); await end(p, n); });
  J.push(async () => { const p = await open({ keys: [] }); const r = await p.evaluate(() => { const D = 864e5, n = 100 * D, N = STARFIT.need; return [N({ k: 'off' }, 'ios', false, {}, n), N({ k: 'off' }, 'ios', false, { n: 1, at: n - D }, n), N({ k: 'off' }, 'ios', false, { n: 1, at: n - 3 * D }, n), N({ k: 'off' }, 'ios', false, { n: 5, at: 1 }, n), N({ k: 'off' }, 'ios', false, { no: true }, n), N({ k: 'err', seen: 1 }, 'android', true, { n: 1, at: n - 4 * D }, n), N({ k: 'stop' }, 'ios', false, { n: 1, at: n - 2 * D }, n), N({ k: 'ok', seen: 1 }, 'ios', false, {}, n)].join(); });
    ok(r === 'new,,new,,,fix,fix,', 'quando propone e quando tace', r); await end(p, 'regole'); });

  for (const [role, w] of [['client', 390], ['client', 1440], ['pro', 390], ['pro', 1440]]) for (const q of ['Starfit', 'StartFit']) J.push(async () => {
    const p = await open({ role, w, h: 900, keys: [key()], hash: role === 'pro' ? '#clienti' : '#oggi' });
    const r = await p.evaluate(q => { const L = window.NAVSEARCH.find(q); return L.slice(0, 3).map(e => [e.k, e.label]); }, q); ok(r[0] && r[0][0] === 'dispositivi' && /Starfit/.test(r[0][1]), `${role} ${w}: «${q}» trova la bilancia per prima`, r);
    await p.evaluate(q => NAVSEARCH.open(q), q); await p.waitForTimeout(600); await p.evaluate(() => { const x = [...document.querySelectorAll('button,a,[role=option],li')].filter(e => e.offsetHeight && /Bilancia Starfit/.test(e.textContent) && !e.closest('#v-dispositivi')).pop(); if (x) { x.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); x.click(); } });
    await p.waitForTimeout(2600); const y = await p.evaluate(() => { const c = document.getElementById('dev-starfit'); return { h: location.hash, y: c && c.offsetHeight ? Math.round(c.getBoundingClientRect().top) : null, vh: innerHeight }; });
    ok(/dispositivi/.test(y.h) && y.y != null && y.y >= -5 && y.y < y.vh * .6, `${role} ${w}: il risultato apre la scheda`, y); if (q === 'Starfit') await p.screenshot({ path: `${OUT}/starfit-cerca-${role}-${w}.png` }); await end(p, `ricerca ${role} ${w}`); });

  // pesata nuova mentre la pagina è aperta: Progressi si aggiorna da solo, una riga sola
  J.push(async () => { const D0 = new Date().toLocaleDateString('sv'), p = await open({ hash: '#progressi', keys: [key({ recv: ago(30) })], days: [{ client_id: CL, day: ago(48).slice(0, 10), data: { weight: 79 }, updated_at: ago(48) }] });
    p.box.keys = [key({ w: 78.1, day: D0, at: ago(.2), recv: ago(.01) })]; p.box.days = p.box.days.concat({ client_id: CL, day: D0, data: { weight: 78.1, fat: 18.2, lean: 63.9, bone: 3.2, water: 57, bmr: 1700, weightAt: ago(.2), weightSrc: SF }, updated_at: ago(.01) });
    await p.waitForTimeout(4200); await p.evaluate(() => STARFIT.refresh()); await p.waitForTimeout(3500); const t = await p.evaluate(() => (document.getElementById('pgScale') || {}).innerText || '');
    ok(/78,1/.test(t) && /arrivata da sola da Starfit/.test(t) && /alle \d\d:\d\d/.test(t), 'Progressi: la pesata compare da sola, con ora e fonte', t.slice(0, 200)); ok(await p.evaluate(d => HDAYS().filter(x => x.day === d).length, D0) === 1, 'una volta sola');
    await p.evaluate(() => document.getElementById('pgScale').scrollIntoView({ block: 'start' })); await p.screenshot({ path: OUT + '/starfit-progressi.png' }); await end(p, 'Progressi'); });

  // coach con la scheda del cliente aperta: la pesata nuova compare senza riaprire
  J.push(async () => { const D0 = new Date().toLocaleDateString('sv'), p = await open({ role: 'pro', w: 1440, h: 900, hash: '#clienti', days: [{ client_id: CL, day: ago(48).slice(0, 10), data: { weight: 79 } }] });
    await p.evaluate(id => COACHAPP.open(id, 'sum'), CL); await p.waitForSelector('#cpxScale .bzMc', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(4200);
    p.box.days = p.box.days.concat({ client_id: CL, day: D0, data: { weight: 78.1, fat: 18.2, weightAt: ago(.2), weightSrc: SF } }); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(2000);
    const t = await p.evaluate(() => (document.getElementById('cpxScale') || {}).innerText || ''); ok(/78,1/.test(t) && /arrivata da sola da Starfit/.test(t), 'coach: la pesata compare da sola nella scheda aperta', t.slice(0, 200));
    await p.evaluate(() => { const e = document.getElementById('cpxScale'); if (e) e.scrollIntoView({ block: 'start' }); }); await p.screenshot({ path: OUT + '/starfit-coach-pesata.png' }); await end(p, 'coach pesata'); });
  for (const w of [390, 1440]) for (const [K, re, k] of [[[key()], /78,4 kg/, 'ok'], [[key({ seen: ago(30) })], /interrotta/, 'stop'], [[], /Non collegata/, 'off']]) J.push(async () => {
    const p = await open({ role: 'pro', w, h: 900, keys: K, hash: '#clienti' }); await p.evaluate(id => COACHAPP.open(id, 'dev'), CL); await p.waitForSelector('.caDevSF', { timeout: 9000 }).catch(() => {});
    const t = await p.evaluate(() => { const e = document.querySelector('.caDevSF'); return e ? [e.innerText.replace(/\s+/g, ' '), e.querySelector('[data-sf]').dataset.sf, e.scrollWidth - e.clientWidth] : []; }); ok(re.test(t[0] || '') && t[1] === k && t[2] <= 1, `coach ${w}: scheda cliente, stato ${k}`, t);
    if (k !== 'off') { await p.evaluate(() => document.querySelector('.caDevSF').scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${OUT}/starfit-coach-${k}-${w}.png` }); } await end(p, 'coach'); });
  if (ONLY) J.splice(0, J.length, ...J.filter(f => ONLY.test(String(f))));
  await Promise.all([0, 1, 2, 3].map(async () => { for (let f; (f = J.shift());) try { await f(); } catch (e) { ok(false, 'sezione interrotta', String(e.message).slice(0, 300)); } }));
  await b.close(); srv.close(); console.log(fail ? fail + ' ERRORI' : 'TUTTO OK'); process.exit(fail ? 1 : 0); })();
