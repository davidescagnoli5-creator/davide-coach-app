// Prova del calcolo dello screening circadiano (node tools/circscr/core.test.js)
const C = require('../../web/circscrcore.js');
const CC = require('../../web/circcore.js');
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('NO', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const Q = C.questions(), B = Object.fromEntries(Q.map(q => [q.id, q]));
t('id unici', new Set(Q.map(q => q.id)).size === Q.length);
t('condizioni puntano a domande precedenti', Q.every((q, i) => !q.conds || q.conds.every(c => Q.slice(0, i).some(p => p.id === c.qid))));
t('valori delle condizioni esistono', Q.every(q => !q.conds || q.conds.every(c => { const s = B[c.qid]; return c.op === 'gte' || s.t === 'yesno' || (s.opts || []).includes(c.val); })), Q.filter(q => q.conds).map(q => q.id));
t('rMEQ identico al modulo Ritmo', CC.RMEQ.every(x => B['cs_' + x.k] && B['cs_' + x.k].opts.join('|') === x.o.map(o => o[0]).join('|')));
const o = (id, i) => B['cs_' + id].opts[i];
const mx = (id, cols) => Object.fromEntries(B['cs_' + id].opts.map((r, i) => [r, B['cs_' + id].cols[cols[i]]]));
// gufo con orari da allodola: sveglia 6:30 al lavoro, liberi 10:30, schermi a letto, cena tardi, caffè alle 18
const gufo = { cs_w1: o('w1', 0), cs_w2: '5', cs_w4: '08:00', cs_w5: o('w5', 0), cs_a1: '00:15', cs_a2: '00:30', cs_a3: '30', cs_a4: '06:30', cs_a5: '10', cs_b1: '01:30', cs_b2: '01:45', cs_b3: '15', cs_b4: '10:30', cs_b6: 'No',
  cs_r1: o('r1', 3), cs_r2: o('r2', 0), cs_r3: o('r3', 3), cs_r4: o('r4', 3), cs_r5: o('r5', 3), cs_r6: o('r6', 3), cs_r7: o('r7', 3), cs_r8: o('r8', 0), cs_r9: o('r9', 0), cs_r10: o('r10', 3),
  cs_q1: o('q1', 2), cs_q2: mx('q2', [2, 1, 0, 1, 0, 0, 0]), cs_q3: o('q3', 1), cs_q4: '15', cs_q7: 'No', cs_q9: o('q9', 3),
  cs_e1: mx('e1', [0, 1, 1, 3, 4, 4]), cs_e2: mx('e2', [2, 2, 1, 1, 0]), cs_e3: 'Mai', cs_e6: 'No', cs_n1: 'Poco', cs_n2: 'No', cs_n4: 'No',
  cs_l1: '15', cs_l2: [o('l2', 4)], cs_l3: o('l3', 3), cs_l4: o('l4', 2), cs_l5: o('l5', 1), cs_c1: '4', cs_c2: '19:30', cs_c3: o('c3', 1), cs_c4: o('c4', 0),
  cs_m1: '10:30', cs_m2: '22:30', cs_m3: '23:00', cs_m4: o('m4', 2), cs_m5: o('m5', 1), cs_m6: o('m6', 2), cs_t1: o('t1', 4), cs_t2: o('t2', 3), cs_p1: mx('p1', [3, 2, 2, 1]), cs_p2: o('p2', 2), cs_z1: 'Svegliarmi meno distrutto' };
const r = C.score(gufo, Q);
t('cronotipo gufo', r.type === 's' || r.type === 'ss', r.type);
t('jet lag sociale 2h30', r.mctq && r.mctq.sjl >= 140 && r.mctq.sjl <= 160, r.mctq);
t('sonno corto lavoro', r.mctq.sdw === 330, r.mctq.sdw);
t('aree tutte calcolate', Object.values(r.areas).every(a => a.v != null), r.areas);
t('allineamento critico', r.areas.allineamento.v < 50 && r.areas.allineamento.crit.includes('sjl'), r.areas.allineamento);
t('energia somma 100', Object.values(r.energy).reduce((a, b) => a + b, 0) === 100, r.energy);
t('picco sera', /Sera|Tarda/.test(r.peak), r.peak);
t('indicazioni luce, schermi, regolare, caffè, cena', ['luce', 'schermi', 'regolare', 'caffe', 'cena'].every(k => r.hints.some(h => h.k === k)), r.hints.map(h => h.k));
t('nessun segnale medico', !r.flags.some(f => f.lvl === 'medico'), r.flags);
t('equilibrio basso', r.balance < 60, r.balance);
const qe = C.questEntry(gufo, Q, 5);
t('entry per il modulo Ritmo', qe && qe.sw === '01:00' && qe.ww === '06:30' && qe.r1 === 2 && qe.src === 'screening', qe);
t('il modulo Ritmo legge lo screening', (() => { const P = CC.profile({ H: [], E: [{ kind: 'quest', day: '2026-12-10', data: qe }], now: new Date('2026-12-15T12:00:00').getTime() }); return P.parts.some(p => p.k === 'mctq') && P.parts.some(p => p.k === 'rmeq') && (P.type === 's' || P.type === 'ss'); })());
// segnali: apnee, guida, insonnia cronica
const bad = Object.assign({}, gufo, { cs_n1: o('n1', 2), cs_n2: 'Sì', cs_e6: 'Sì', cs_q1: o('q1', 3), cs_q6: o('q6', 3), cs_a3: '60', cs_b3: '50', cs_n3: mx('n3', [1, 1, 3, 0, 2]) });
const rb = C.score(bad, Q);
t('segnali apnee, guida, insonnia, gambe', ['apnee', 'guida', 'insonnia', 'gambe', 'reflusso'].every(k => rb.flags.some(f => f.k === k)), rb.flags.map(f => f.k));
// allodola regolare
const ok2 = { cs_w1: o('w1', 0), cs_w2: '5', cs_w4: '08:30', cs_a1: '22:15', cs_a2: '22:30', cs_a3: '10', cs_a4: '06:15', cs_b1: '22:30', cs_b2: '22:45', cs_b3: '10', cs_b4: '06:45', cs_b6: 'No',
  cs_r1: o('r1', 0), cs_r2: o('r2', 3), cs_r3: o('r3', 1), cs_r4: o('r4', 0), cs_r5: o('r5', 0), cs_q1: o('q1', 0), cs_q2: mx('q2', [0, 0, 0, 0, 0, 0, 0]), cs_q3: 'Mai', cs_q9: o('q9', 0),
  cs_e1: mx('e1', [3, 4, 3, 3, 2, 1]), cs_e2: mx('e2', [0, 1, 0, 0, 0]), cs_l1: '90', cs_l2: [o('l2', 0)], cs_l3: 'Mai', cs_c1: '2', cs_c2: '10:00', cs_c3: 'Mai', cs_m1: '07:00', cs_m2: '19:30', cs_m4: o('m4', 0), cs_m5: 'Mai' };
const ra = C.score(ok2, Q);
t('allodola', ra.type === 'mm' || ra.type === 'm', ra.type); t('equilibrio alto', ra.balance >= 80, [ra.balance, ra.areas]);
t('risposte vuote non rompono', (() => { const x = C.score({}, Q); return x.balance == null && x.types.length === 0 && x.hints.length === 0; })());
// evoluzione: 28 notti dal dispositivo più regolari e più lunghe
const now = new Date('2026-12-15T12:00:00').getTime(), H = [];
for (let i = 1; i <= 28; i++) { const day = CC.isoDay(now - i * 864e5), wd = new Date(day + 'T12:00:00').getDay(), free = wd === 0 || wd === 6; H.push({ day, data: { bedStart: free ? '00:30' : '23:45', bedEnd: free ? '08:30' : '07:00', sleepMin: free ? 450 : 400 } }); }
const P = CC.profile({ H, E: [{ kind: 'quest', day: '2026-11-15', data: qe }], now });
const ev = C.evolve(r, P);
t('peso dispositivi 100% con 28 notti', ev.w === 100 && ev.screenPct === 0 && ev.n === 28, [ev.w, ev.n]);
t('jet lag sociale migliorato', ev.rows.find(x => x.k === 'sjl').now < r.mctq.sjl, ev.rows.find(x => x.k === 'sjl'));
t('sonno lavoro dal dispositivo', ev.rows.find(x => x.k === 'sdw').now === 400, ev.rows.find(x => x.k === 'sdw'));
t('efficienza misurata', ev.rows.find(x => x.k === 'eff').dev != null, ev.rows.find(x => x.k === 'eff'));
t('equilibrio oggi migliore della partenza', ev.balance > ev.balance0, [ev.balance0, ev.balance]);
t('aree non misurabili restano dello screening', ev.areas.luce.v === r.areas.luce.v && ev.areas.pasti.v === r.areas.pasti.v);
const ev5 = C.evolve(r, CC.profile({ H: H.slice(0, 5), E: [], now }));
t('5 notti = peso parziale', ev5.w === 24 && ev5.screenPct === 76, [ev5.w]);
t('senza notti = screening', C.evolve(r, CC.profile({ H: [], E: [], now })).w === 0);
const tl = C.timeline(r, { H, E: [], cfg: {}, now }, '2026-11-20');
t('andamento settimanale', tl.length === 4 && tl[tl.length - 1].w === 100 && tl[0].w < 100, tl);
const sm = C.summary(r, ev);
t('riassunto per AI senza dati dei dispositivi', sm.cronotipo && sm.orari.jet_lag_sociale && !JSON.stringify(sm).includes('dispositiv') && !JSON.stringify(sm).includes('undefined'), sm);
console.log(ok + ' ok, ' + ko + ' falliti'); process.exit(ko ? 1 : 0);
