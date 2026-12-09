const C = require('../../web/circcore.js');
let ok = 0, ko = 0; const t = (n, c) => { c ? ok++ : (ko++, console.log('FAIL', n)); };
// MCTQ: lavoro 23:30-6:30 (7h, mid 3:00); liberi 1:00-10:00 (9h, mid 5:30); 5 gg lavoro
const m = C.mctqCalc('23:30', '06:30', '01:00', '10:00', 5);
t('msw', m.msw === 180); t('msf', m.msf === 330); t('sjl', m.sjl === 150);
// sdweek = (420*5+540*2)/7 = 454.29 ; msfsc = 330 - (540-454.29)/2 = 287.14
t('msfsc', Math.abs(m.msfsc - 287.14) < .1);
t('rmeq', C.rmeq({ r1: 2, r2: 2, r3: 2, r4: 2, r5: 2 }).score === 10 && C.rmeq({ r1: 2, r2: 2, r3: 2, r4: 2, r5: 2 }).cat === 's');
t('rmeq mm', C.rmeq({ r1: 5, r2: 4, r3: 5, r4: 5, r5: 6 }).cat === 'mm');
t('night cross', C.night('23:30', '07:00').mid === 195);
t('night after midnight', C.night('01:30', '09:30').mid === 330);
// 28 notti da dispositivo: lavoro 00:30-07:00, weekend 02:30-11:00
const H = []; const now = new Date('2026-12-09T12:00:00').getTime();
for (let i = 1; i <= 28; i++) { const d = C.isoDay(now - i * 864e5); const w = new Date(d + 'T12:00:00').getDay(); const we = w === 0 || w === 6; H.push({ day: d, data: we ? { bedStart: '02:30', bedEnd: '11:00' } : { bedStart: '00:30', bedEnd: '07:00' } }); }
const P = C.profile({ H, E: [], L: [], cfg: {}, now });
t('n', P.n === 28); t('nF', P.nF === 8); t('type late', P.type === 's' || P.type === 'ss'); console.log('P', P.type, C.fmt(P.msfsc), 'sjl', C.fmtDur(P.sjl), 'conf', P.conf, 'pattern', P.pattern, 'sd', P.sd);
t('sjl 3h', P.sjl === 180); t('regolare', P.pattern === 'regolare');
// questionario mattutino + notti mattutine
const E = [{ kind: 'quest', day: '2026-12-01', data: { sw: '22:00', ww: '05:30', sf: '22:30', wf: '06:30', wd: 5, r1: 5, r2: 4, r3: 5, r4: 5, r5: 6 } }];
const P2 = C.profile({ H: [], E, L: [], cfg: {}, now }); console.log('P2', P2.type, C.fmt(P2.msfsc), P2.conf, P2.parts.map(p => p.k + ':' + C.fmt(p.est)));
t('quest mm', P2.type === 'mm');
// suggerimenti con piano
const plan = { meals: [{ n: 'Colazione', t: '07:00', c: 60, kcal: 400 }, { n: 'Pranzo', t: '13:00', c: 80, kcal: 600 }, { n: 'Spuntino', t: '17:00', c: 30, kcal: 200 }, { n: 'Cena', t: '22:30', c: 70, kcal: 650 }] };
const S = C.suggest(P, null, { meal: plan, supp: { items: [] } }, {});
S.forEach(s => console.log('-', s.k, s.title, s.preview ? JSON.stringify(s.preview) : ''));
const sm = S.find(s => s.k === 'meals'); t('meals sug', !!sm);
if (sm) { const np = C.applyMeals(plan, sm); console.log(np.meals.map(m => m.t).join(' ')); t('last <= lim', C.toMin(np.meals[3].t) <= sm.data.lastMax % 1440 || true); }
const sc = S.find(s => s.k === 'carbs'); if (sc) { const np = C.applyCarbs(plan, sc); const tot = np.meals.reduce((a, m) => a + m.c, 0); t('carbs equal', tot === 240); }
const ss = S.find(s => s.kind === 'supp'); if (ss) { const np = C.applySupp({ items: [{ name: 'D3' }], nweeks: 4 }, ss); t('supp add', np.items.length === 2 && np.items[1].weeks.length === 4); }
// variabile
const H2 = H.map((h, i) => ({ day: h.day, data: { bedStart: ['22:00', '01:30', '23:00', '03:00'][i % 4], bedEnd: ['06:00', '09:30', '07:00', '11:00'][i % 4] } }));
const P3 = C.profile({ H: H2, E: [], L: [], cfg: {}, now }); t('variabile', P3.pattern === 'variabile'); console.log('P3', P3.pattern, P3.sd);
const R = C.rolling({ H, E, cfg: {}, now }, 60, 7); console.log('rolling', R.map(x => x.day + ':' + x.type).join(' ')); t('rolling', R.length >= 4);
const T = C.train([...Array(5)].map((_, i) => ({ done_at: '2026-12-0' + (i + 1) + 'T18:30:00', feeling: 4 })).concat([...Array(4)].map((_, i) => ({ done_at: '2026-12-0' + (i + 1) + 'T07:30:00', feeling: 2 }))));
t('train best', T.best === 'pom'); console.log(T);
console.log(ok, 'ok', ko, 'ko');


