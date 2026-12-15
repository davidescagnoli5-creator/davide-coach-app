// Segnalino a scelta (prefs.notify.bell / cliBell) e pannello campanella scorrevole. node tools/screens/bell.js
const { chromium } = require('playwright');
const { serve, page, PRO, fx } = require('./mock');
const fs = require('fs'); const OUT = require('path').join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
let ok = 0, ko = 0; const t = (c, m) => { c ? ok++ : ko++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const ago = m => new Date(Date.now() - m * 6e4).toISOString();
const notifs = (uid) => Array.from({ length: 30 }, (_, i) => ({ id: i + 1, user_id: uid, category: 'messaggi', title: 'Messaggio da Cliente ' + i, body: 'Hai ricevuto un nuovo messaggio.', url: '/#messaggi', read_at: i < 6 ? null : ago(i), created_at: ago(i * 3) }));
(async () => {
  await serve(5185); const b = await chromium.launch();
  const ev = (P, CL) => Array.from({ length: 7 }, (_, i) => ({ id: i + 1, pro_id: P, user_id: CL(i % 3), kind: i % 2 ? 'sec' : 'in', at: ago(i * 5), meta: { s: 'piani', l: 'Piani' } }));
  const withPrefs = (role, who, prefs) => fx(role).profiles.map(x => x.id === who ? Object.assign({}, x, { prefs }) : x);
  async function proPage(bell, w, h, mobile) {
    const p = await page(b, { role: 'pro', w, h, mobile, extra: (role, { PRO: P, CL }) => ({ notifications: notifs(P), mini_events: ev(P, CL), profiles: withPrefs('pro', P, { notify: Object.assign({ mini: { seen: 0 } }, bell ? { bell } : {}) }) }) });
    await p.goto('http://localhost:5185/#dashboard'); await p.waitForTimeout(3500); return p;
  }
  const nums = p => p.evaluate(() => { const side = document.getElementById('side'); const v = k => { const a = side.querySelector(`a[data-k="${k}"]`); return a ? [...a.querySelectorAll('.ch-badge')].reduce((s, x) => s + (parseInt(x.textContent) || 0), 0) : 0; };
    return { total: NB.total(), noti: v('notifiche'), seg: NB.count('segnali'), msg: NB.count('messaggi'), mini: MINI.unseen(), bell: (document.querySelector('[data-push] .pshBd') || {}).textContent || '' }; });

  // 1) come prima: tutto conta
  let p = await proPage(null, 1440, 900); const A = await nums(p); console.log('tutto', A);
  t(A.noti === A.total && A.total >= A.seg + A.msg, 'senza scelta il segnalino conta tutto (' + A.total + ')');
  await p.context().close();
  // 2) solo principali
  p = await proPage({ x: { segnali: false, mini: false } }, 1440, 900); const B = await nums(p); console.log('principali', B);
  t(B.total === A.total - A.seg, 'solo principali: segnali fuori dal segnalino (' + B.total + ' = ' + A.total + ' - ' + A.seg + ')');
  t(B.seg === A.seg && B.seg > 0, 'Segnali tiene il suo numero sulla voce (' + B.seg + ')');
  t(B.noti === B.total, 'voce Notifiche = segnalino');
  t(B.mini > 0, 'mini notifiche nuove contate dentro la sezione (' + B.mini + ')');
  await p.goto('http://localhost:5185/#notifiche'); await p.waitForTimeout(1200);
  const tabN = await p.evaluate(() => (document.querySelector('[data-ntab="mini"] .n') || {}).textContent || '');
  t(tabN === String(B.mini), 'numeretto sulla scheda Mini notifiche (' + tabN + ')');
  await p.click('[data-ntab="badge"]'); await p.waitForTimeout(400);
  t(await p.isVisible('#ntBell'), 'riquadro Segnalino visibile in Numero rosso');
  t(await p.evaluate(() => document.querySelector('[data-nact="bell-main"]').classList.contains('on')), '«Solo le principali» risulta scelto');
  const req = p.waitForRequest(r => /profiles/.test(r.url()) && r.method() === 'PATCH');
  await p.click('[data-nact="cli-main"]'); const rq = await req; const body = JSON.parse(rq.postData() || '{}');
  const cx = (((body.prefs || {}).notify || {}).cliBell || {}).x || {};
  t(cx.community === false && cx.messaggi === undefined && ((body.prefs.notify.bell || {}).x || {}).segnali === false, 'salvataggio clienti: community fuori, messaggi dentro, scelta del coach intatta');
  await p.waitForTimeout(800); t(await p.evaluate(() => document.querySelector('[data-nact="cli-main"]').classList.contains('on')), 'clienti: «Solo le principali» risulta scelto dopo il salvataggio');
  await p.screenshot({ path: OUT + '/bell-1440.png' });
  await p.context().close();

  // 3) pannello campanella scorrevole su tablet/telefono/PC
  for (const [w, h, mob, nm] of [[1280, 800, true, 'tablet-orizz'], [800, 1280, true, 'tablet-vert'], [390, 844, true, 'telefono'], [1440, 900, false, 'pc']]) {
    p = await proPage({ x: { segnali: false, mini: false } }, w, h, mob);
    await p.evaluate(() => DCPUSH.open()); await p.waitForTimeout(900);
    const r = await p.evaluate(() => { const bx = document.querySelector('.pshO .bx'); const R = bx.getBoundingClientRect(); return { top: R.top, bot: R.bottom, vh: innerHeight, sh: bx.scrollHeight, ch: bx.clientHeight }; });
    t(r.top >= 0 && r.bot <= r.vh + 1, `${nm}: finestra dentro lo schermo (${Math.round(r.top)}-${Math.round(r.bot)} su ${r.vh})`);
    const hdr = await p.isVisible('.pshH');
    await p.evaluate(() => { const bx = document.querySelector('.pshO .bx'); bx.scrollTop = bx.scrollHeight; }); await p.waitForTimeout(200);
    const end = await p.evaluate(() => { const x = document.getElementById('pshX').getBoundingClientRect(), h = document.querySelector('.pshH').getBoundingClientRect(); return x.bottom <= innerHeight + 1 && x.top >= 0 && h.top >= -1; });
    t(hdr && end, `${nm}: in fondo si arriva a «Chiudi», titolo e ✕ restano in alto`);
    if (nm.startsWith('tablet-o')) await p.screenshot({ path: OUT + '/bell-tablet.png' });
    await p.context().close();
  }

  // 4) cliente: segue la scelta del coach
  for (const cb of [null, { x: { messaggi: false } }]) {
    const c = await page(b, { role: 'client', w: 1280, h: 800, extra: (r, { CL }) => ({ profiles: withPrefs('client', PRO, cb ? { notify: { cliBell: cb } } : {}), messages: [1, 2, 3].map(i => ({ id: i, client_id: CL(0), pro_id: PRO, sender: PRO, body: 'Ciao', created_at: ago(i) })) }) });
    await c.goto('http://localhost:5185/#oggi'); await c.waitForTimeout(3500);
    const n = await c.evaluate(() => ({ total: NB.total(), msg: NB.count('messaggi'), inB: NB.inBell('messaggi') }));
    console.log('cliente', cb ? 'messaggi fuori' : 'tutto', n);
    if (!cb) { var C0 = n; t(n.msg > 0 && n.total >= n.msg, 'cliente senza scelta del coach: messaggi nel segnalino (' + n.total + ')'); } else t(!n.inB && n.total === C0.total - C0.msg, 'cliente: messaggi fuori dal segnalino per scelta del coach (' + n.total + ')');
    await c.context().close();
  }
  console.log(`\n${ok} ok, ${ko} falliti`); await b.close(); process.exit(ko ? 1 : 0);
})();
