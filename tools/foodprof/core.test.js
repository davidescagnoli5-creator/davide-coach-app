// Prova del calcolo dello screening del profilo alimentare (node tools/foodprof/core.test.js)
const C = require('../../web/foodprofcore.js');
let ok = 0, ko = 0; const t = (n, c, x) => { if (c) ok++; else { ko++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const Q = C.questions(), by = Object.fromEntries(Q.map(q => [q.id, q]));
const mx = (id, vals) => Object.fromEntries(by[id].opts.map((r, i) => [r, by[id].cols[vals[i]]]));
// profilo 1: veloce, cerca pienezza, emotivo, croccante, asciutti in gola
const A1 = {
  fp_m1: ['Forchetta e coltello', 'Con le mani'], fp_m1b: ['Pizza e focacce'], fp_m1c: 'Quasi mai', fp_m2: 'Grandi (cucchiaio da portata, forchettone)', fp_m3: 'Molto grande, mi riempio la bocca', fp_m4: 'Meno di 5 minuti', fp_m5: 'Per primo',
  fp_m6: mx('fp_m6', [4, 3, 0, 3, 4, 2, 1]), fp_m7: ['Davanti a TV o computer', 'Con il telefono in mano'], fp_m7b: '8-14', fp_m9: 'Piatti grandi e ben pieni',
  fp_t1: mx('fp_t1', [4, 4, 3, 2, 0, 0, 3, 2, 3, 2, 3]), fp_t2: 'La mordo e la frantumo subito', fp_t4: 'A volte', fp_t4b: 'No',
  fp_c1: { 'Sentire lo stomaco pieno': 45, 'Il piacere del gusto': 15, 'Conforto, calmarmi': 30, 'Energia per la giornata': 10 }, fp_c2: 'Ho la pancia piena, quasi tesa', fp_c4: 'Necessaria: senza non riesco a smettere', fp_c3: 'Un piatto grande e leggero (tanta verdura, minestra)', fp_c5: 'Meno di 1 ora',
  fp_f1: mx('fp_f1', [1, 0, 0, 0, 3, 4, 3, 2, 2, 3, 3, 3]), fp_e1: 'Spesso', fp_e2: mx('fp_e2', [4, 3, 3, 4, 3, 1]), fp_e3: ['Dopo cena, la sera'], fp_e4: 'Aumenta',
  fp_e5: mx('fp_e5', [1, 1, 0, 2, 2, 2, 1]), fp_e6: '1-3 volte al mese', fp_e7: ['Niente di questo'], fp_v1: 'Spesso', fp_v2: ['Salato (patatine, snack)'], fp_v3: ['Sera'], fp_v4: mx('fp_v4', [3, 1, 2, 1]), fp_o3: '3 o più volte al giorno'
};
const r1 = C.score(A1, Q);
t('veloce', r1.types.includes('veloce'), r1.types); t('volume', r1.types.includes('volume'), [r1.types, r1.dims]);
t('emotivo nei tipi o alto', r1.dims.emotional >= 55, r1.dims); t('velocità alta', r1.dims.speed >= 85, r1.dims.speed);
t('sazietà debole', r1.dims.satiety <= 35, r1.dims.satiety); t('croccante top', r1.texTop[0] === 'croccante', r1.texg); t('morbido evitato', r1.texLow.includes('morbido'), r1.texLow);
t('cruncher', r1.mouth === 'cruncher'); t('asciutti a volte', r1.dryIssue === 1);
const hk = r1.hints.map(h => h.k); t('indicazioni', ['posate', 'masticare', 'volume', 'emozioni', 'croccante', 'pastoso_no', 'mani', 'piatti', 'voglie', 'ambiente'].every(k => hk.includes(k)), hk);
t('abbuffate occasionali', r1.flags.some(f => f.k === 'abbuffate_occ') && !r1.flags.some(f => f.lvl === 'medico'), r1.flags);
const sm = C.summary(r1); t('summary', sm.tipi.length && sm.dimensioni['Velocità del pasto'] && sm.consistenze_preferite[0] === 'Croccante e friabile' && sm.indicazioni_calcolate.length > 5, sm);
// profilo 2: lento, edonico, controllo rigido, morbido, segnali clinici
const A2 = { fp_m3: 'Piccolo', fp_m4: 'Più di 30 minuti', fp_m5: 'Per ultimo', fp_m6: mx('fp_m6', [0, 0, 4, 0, 0, 0, 3]), fp_m7: ['A tavola, seduto'],
  fp_t1: mx('fp_t1', [0, 1, 0, 1, 4, 4, 0, 3, 2, 0, 1]), fp_t2: 'La succhio finché si scioglie', fp_t4: 'Spesso', fp_t4b: 'Sì', fp_t9: 'Sì', fp_t9a: 'protesi',
  fp_c1: { 'Il piacere del gusto': 60, 'Stare in compagnia': 40 }, fp_c2: 'Ho sentito un sapore che mi è piaciuto davvero', fp_c3: 'Un piatto piccolo ma molto saporito', fp_t8: 'Più è dolce meglio è',
  fp_f1: mx('fp_f1', [4, 4, 3, 4, 0, 0, 2, 4, 4, 1, 3, 1]), fp_e1: 'Mai', fp_e5: mx('fp_e5', [4, 4, 4, 4, 3, 0, 3]), fp_e6: 'Una volta a settimana o più', fp_e7: ['Fare molta più attività fisica per compensare'], fp_e8: 'Spesso', fp_v1: 'Mai' };
const r2 = C.score(A2, Q);
t('non veloce', !r2.types.includes('veloce') && r2.dims.speed < 20, [r2.types, r2.dims.speed]); t('edonico', r2.types.includes('edonico'), [r2.types, r2.dims.hedonic]); t('rigido', r2.types.includes('rigido'), r2.dims);
t('emotivo zero', r2.dims.emotional <= 10, r2.dims.emotional); t('morbido top', r2.texTop.includes('morbido'), r2.texg); t('sucker', r2.mouth === 'sucker');
const fk = r2.flags.map(f => f.k); t('flag deglutizione/abbuffate/notte/masticazione/ciclo', ['deglutizione', 'abbuffate', 'notte', 'masticazione', 'nascosto'].every(k => fk.includes(k)), fk);
t('pastoso reso morbido', r2.hints.some(h => h.k === 'pastoso_no') && r2.hints.some(h => h.k === 'morbido') && r2.hints.some(h => h.k === 'flessibile'), r2.hints.map(h => h.k));
// testi cambiati dal coach: i punteggi vanno per posizione
const Q3 = JSON.parse(JSON.stringify(Q)); Q3.find(q => q.id === 'fp_m4').opts = ['<5', '5-10', '10-20', '20-30', '>30']; const A3 = Object.assign({}, A1, { fp_m4: '<5' });
t('opzioni rinominate', C.score(A3, Q3).dims.speed === r1.dims.speed);
t('vuoto', C.score({}, Q).types.length === 0);
// condizioni dei questionari: i valori esistono nelle domande sorgente
Q.forEach(q => (q.conds || []).forEach(c => { const s = by[c.qid]; t('cond ' + q.id, s && (s.t === 'yesno' || s.opts.includes(c.val)), c); }));
t('id unici', new Set(Q.map(q => q.id)).size === Q.length);
console.log(`core: ${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
