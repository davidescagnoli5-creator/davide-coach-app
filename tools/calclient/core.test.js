// Motore calendario → adattamenti (web/calclient.js) in Node
const E = require('../../web/calclient.js');
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const day = new Date(); day.setHours(12, 0, 0, 0); const D = day.toISOString().slice(0, 10);
const at = (h, m = 0, k = 0) => { const d = new Date(day); d.setDate(d.getDate() + k); d.setHours(h, m, 0, 0); return d.toISOString(); };
const meals = [{ n: 'Colazione', t: '07:30' }, { n: 'Pranzo', t: '13:00' }, { n: 'Spuntino', t: '16:30' }, { n: 'Cena', t: '20:30' }];
const supps = [{ name: 'Creatina', timing: 'post allenamento' }, { name: 'Caffeina', timing: 'pre workout' }, { name: 'Omega 3', timing: '13:00' }];
const ev = [{ s: at(9), e: at(12, 30), t: 'Ufficio' }, { s: at(12, 30), e: at(14, 30), t: 'Riunione con cliente' }, { s: at(15), e: at(17, 30), t: 'Ufficio' }, { s: at(21), e: at(22, 30), t: 'Cena con amici al ristorante' }];
const p = E.plan(ev, day, { meals, supps, train: { from: '17:30', to: '19:30' }, trainDur: 60 });
t('blocchi uniti', p.busy.length === 4 && E.blocks(ev, day).merged.length === 3, E.blocks(ev, day).merged);
t('allenamento nella finestra', p.train && p.train.a >= 17 * 60 + 30 && p.train.b <= 19 * 60 + 40, p.train);
const pr = p.items.find(i => i.k === 'meal' && /^Pranzo/.test(i.title)); t('pranzo spostato', pr && pr.to !== 13 * 60 && (pr.to + 20 <= 9 * 60 || pr.to >= 14 * 60 + 30), pr);
t('pranzo cita la riunione', pr && /Riunione/.test(pr.text), pr && pr.text);
const sp = p.items.find(i => /^Spuntino/.test(i.title) && i.to != null); t('spuntino spostato a fine ufficio', sp && sp.to >= 17 * 60 + 30, sp);
t('pasto fuori casa', p.items.some(i => i.title === 'Pasto fuori casa'));
t('serale', p.items.some(i => /Impegno serale/.test(i.title)));
t('creatina dopo allenamento', p.items.some(i => /Creatina alle/.test(i.title) && i.a === p.train.b + 10));
t('caffeina prima', p.items.some(i => /Caffeina alle/.test(i.title) && i.a === p.train.a - 30));
t('omega spostato', p.items.some(i => /Omega 3: 13:00 →/.test(i.title)));
// solo orari: nessun titolo nei testi
const p2 = E.plan(ev, day, { meals, supps, titles: false });
t('senza titoli', !JSON.stringify(p2).match(/Ufficio|Riunione|ristorante|amici/), p2.items.map(i => i.text));
t('senza titoli niente pasto fuori', !p2.items.some(i => i.title === 'Pasto fuori casa'));
// giornata piena senza spazio
const full = [{ s: at(6, 30), e: at(22, 50), t: 'Turno' }];
const p3 = E.plan(full, day, { meals });
t('niente spazio allenamento', p3.items.some(i => /Niente spazio/.test(i.title)), p3.items);
t('pasti da portare', p3.items.filter(i => i.carry).length >= 3, p3.items.map(i => i.title));
t('giornata piena', p3.tags.includes('giornata piena'));
// giorno libero
const p4 = E.plan([], day, { meals }); t('giorno libero', p4.tags.includes('giornata libera') && p4.train && p4.items.length <= 3, p4);
// tutto il giorno / viaggio
const p5 = E.plan([{ s: D, e: D, allDay: true, t: 'Trasferta Milano' }, { s: at(8), e: at(9, 30), t: 'Volo per Milano' }], day, { meals });
t('viaggio', p5.tags.includes('viaggio') && p5.items.some(i => i.title === 'Giorno di viaggio'), p5.tags);
t('evento tutto il giorno non blocca', p5.allDay.length === 1 && p5.busy.length === 1);
// eventi liberi ignorati
t('free ignorati', E.plan([{ s: at(10), e: at(11), free: true }], day, {}).busy.length === 0);
// allenamento già in calendario
const p6 = E.plan([{ s: at(18), e: at(19, 15), t: 'Padel' }], day, { meals }); t('sport in calendario', p6.train && p6.train.own && /Padel/.test(p6.items[0].text));
// spesa programmata in un impegno
const p7 = E.plan(ev, day, { shopTrip: new Date(at(16)), shopDur: 45 }); const sh = p7.items.find(i => i.k === 'shop'); t('spesa spostata', sh && sh.a != null && (sh.a >= 17 * 60 + 30 || sh.a + 45 <= 15 * 60), sh);
// settimana
const evw = []; for (let k = 0; k < 7; k++) { if (k === 3) continue; evw.push({ s: at(7, 0, k), e: at(21, 30, k), t: 'Lavoro' }); }
const W = E.week(evw, day, { meals }, 7);
t('7 giorni', W.days.length === 7);
t('giorno migliore per la spesa', W.out.some(i => i.k === 'shop' && i.day === W.days[3].day), W.out);
t('proposte lista spesa', W.shop.length >= 4 && W.out.some(i => /pasti fuori o di corsa/.test(i.title)), W);
t('settimana senza allenamento', W.out.some(i => /giorni senza spazio/.test(i.title)));
// vista AI
const A = E.aiView(ev, { meals }, false); t('aiView senza titoli', A.giorni.length === 7 && !/Ufficio|Riunione/.test(JSON.stringify(A)) && /solo gli orari/.test(A.nota), A.giorni[0]);
const A2 = E.aiView(ev, { meals }, true); t('aiView con titoli', /Riunione/.test(JSON.stringify(A2)));
t('aiView piccolo', JSON.stringify(A2).length < 8000, JSON.stringify(A2).length);
console.log(`calclient core: ${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
