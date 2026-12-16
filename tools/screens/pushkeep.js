// Telefono del professionista sempre legato al profilo pro (push_keep, 16/12). node tools/screens/pushkeep.js
const { chromium } = require('playwright');
const { serve, page, PRO } = require('./mock');
const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
let ok = 0, ko = 0; const t = (c, m) => { c ? ok++ : ko++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const NATIVE = (keep) => { // finta app Android: ponte nativo che risponde al push-on con un token FCM
  window.__NATIVE_APP = { os: 'android', build: 14, push: true, safe: true };
  window.__msgs = [];
  window.ReactNativeWebView = { postMessage: s => { const m = JSON.parse(s); window.__msgs.push(m); if (m.t === 'push-on') setTimeout(() => window.__nativePush && window.__nativePush({ token: 'TOK-SAMSUNG', kind: 'fcm', ua: 'android-app', platform: 'android' }), 50); } };
  if (keep) localStorage.setItem('pushKeepPro', JSON.stringify(keep));
};
(async () => {
  await serve(5186); const b = await chromium.launch();
  const reqs = p => { const L = []; p.on('request', r => { if (/push_keep|push_subs/.test(r.url()) && r.method() !== 'GET' && r.method() !== 'OPTIONS') L.push({ m: r.method(), u: r.url(), b: r.postData() }); }); return L; };

  // 1) professionista nell'app Android: il token va in push_subs e in push_keep
  let p = await page(b, { role: 'pro', w: 390, h: 844, mobile: true }); await p.context().addInitScript(NATIVE, null);
  let R = reqs(p); await p.goto('http://localhost:5186/#dashboard'); await p.waitForTimeout(4000);
  const keepPost = R.find(r => /push_keep/.test(r.u) && r.m === 'POST');
  t(R.some(r => /push_subs/.test(r.u) && r.m === 'POST'), 'pro: token del telefono salvato in push_subs come prima');
  t(keepPost && JSON.parse(keepPost.b).user_id === PRO && JSON.parse(keepPost.b).endpoint === 'TOK-SAMSUNG' && /on_conflict=user_id%2Cendpoint|on_conflict=user_id,endpoint/.test(keepPost.u), 'pro: telefono legato al profilo pro in push_keep');
  const ls = await p.evaluate(() => JSON.parse(localStorage.getItem('pushKeepPro') || 'null'));
  t(ls && ls.uid === PRO && ls.endpoint === 'TOK-SAMSUNG', 'pro: il telefono ricorda a quale profilo pro è legato');
  await p.evaluate(() => window.DCPUSH.open()); await p.waitForTimeout(1200);
  t(await p.isVisible('#pshKeep') && await p.isChecked('#pshKeep'), 'pannello Notifiche: interruttore «Ricevi sempre su questo telefono…» acceso');
  await p.screenshot({ path: OUT + '/pushkeep-pro-390.png' });
  t(await p.isVisible('#pshDetail') && await p.isChecked('#pshDetail'), 'pannello: «Mostra il contenuto nella notifica» acceso di base');
  await p.evaluate(() => document.querySelector('#pshDetail').click()); await p.waitForTimeout(800);
  t(await p.evaluate(() => (window.DC.prof.prefs || {}).pushDetail) === false, 'contenuto spento: salvato prefs.pushDetail = false');
  await p.evaluate(() => document.querySelector('#pshDetail').click()); await p.waitForTimeout(800);
  t(await p.evaluate(() => (window.DC.prof.prefs || {}).pushDetail) === true, 'contenuto riacceso: prefs.pushDetail = true');
  // uscita dal profilo pro: push_subs del telefono tolta (come prima), push_keep resta
  R.length = 0; await p.evaluate(() => window.DCPUSH.detach()); await p.waitForTimeout(600);
  t(R.some(r => /push_subs/.test(r.u) && r.m === 'DELETE'), 'uscita: iscrizione normale del telefono tolta come prima');
  t(!R.some(r => /push_keep/.test(r.u)), 'uscita: il legame col profilo pro resta');
  // interruttore spento: legame tolto solo per questo telefono
  await p.evaluate(() => document.querySelectorAll('.pshO').forEach(o => o.remove()));
  await p.evaluate(() => window.DCPUSH.open()); await p.waitForTimeout(1200);
  R.length = 0; await p.evaluate(() => document.querySelector('#pshKeep').click()); await p.waitForTimeout(1000);
  const del = R.find(r => /push_keep/.test(r.u) && r.m === 'DELETE');
  t(del && /endpoint=eq\.TOK-SAMSUNG/.test(del.u) && /user_id=eq\./.test(del.u), 'interruttore spento: legame tolto solo per questo telefono');
  const patch = await p.evaluate(() => (window.DC.prof.prefs || {}).pushKeep);
  t(patch === false, 'scelta salvata nel profilo (prefs.pushKeep = false)');
  await p.context().close();

  // 2) stesso telefono con l'account cliente di prova: nessun push_keep, il numero sull'icona resta quello del pro
  p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.context().addInitScript(NATIVE, { uid: PRO, endpoint: 'TOK-SAMSUNG' });
  R = reqs(p); await p.goto('http://localhost:5186/#oggi'); await p.waitForTimeout(4500);
  t(R.some(r => /push_subs/.test(r.u) && r.m === 'POST'), 'cliente: il telefono riceve anche i suoi avvisi (push_subs)');
  t(!R.some(r => /push_keep/.test(r.u)), 'cliente: il legame col profilo pro non viene toccato');
  const badges = await p.evaluate(() => window.__msgs.filter(m => m.t === 'badge').length);
  t(badges === 0, 'cliente: l\'app non azzera il numero e non cancella gli avvisi del profilo pro (' + badges + ' messaggi badge)');
  await p.context().close();

  // controprova: senza legame il cliente aggiorna il numero sull'icona come prima
  p = await page(b, { role: 'client', w: 390, h: 844, mobile: true }); await p.context().addInitScript(NATIVE, null);
  await p.goto('http://localhost:5186/#oggi'); await p.waitForTimeout(4500);
  t(await p.evaluate(() => window.__msgs.filter(m => m.t === 'badge').length) > 0, 'controprova: senza legame il numero sull\'icona si aggiorna come prima');
  await p.context().close();

  // 3) professionista dal computer (niente app): nessun push_keep
  p = await page(b, { role: 'pro', w: 1440, h: 900 }); R = reqs(p); await p.goto('http://localhost:5186/#dashboard'); await p.waitForTimeout(3500);
  t(!R.some(r => /push_keep/.test(r.u)), 'computer: nessun legame telefono');
  await p.evaluate(() => window.DCPUSH.open()); await p.waitForTimeout(1000);
  t(!(await p.isVisible('#pshKeep')), 'computer: interruttore non mostrato');
  await p.context().close();
  await b.close(); console.log(`\n${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
})();
