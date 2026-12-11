// Test logici patch AF (Mappa strategica AI). Esegui: node test-af.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const MAPAI = require('./web/mapai.js');
let pass = 0, fail = 0;
const ok = (c, name) => { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } };

// generatore deterministico finto (stessa forma di MAPAPI.gen)
function gen(I, T) {
  let w0 = 0;
  const phases = T.map((t, i) => {
    const P = { n: i + 1, name: t[0], w0, w1: w0 + t[1], kcal: 2500, pr: 160, fat: 70, cho: 280, tr: t[3], lab: { all: 'A', ali: 'B', int: 'C', vita: 'D' }, fr: {} };
    for (const f of MAPAI.FRK) { P.fr[f] = {}; for (const s of MAPAI.SEK) P.fr[f][s] = 'base ' + f + ' ' + s; }
    w0 += t[1]; return P;
  });
  return { start: I.start || '2026-12-14', weeks: w0, phases, I, tdee: 2600 };
}
const I = { goal: 'ricomposizione', sex: 'M', age: 34, h: 178, w: 82, f: 16, days: 4, lvl: 'intermedio', steps: 8000, sleep: 7.2, stress: 5, notes: 'ginocchio destro sensibile', start: '2026-12-14' };

// 1) struttura: 3 fasi riordinate con durate
let phases = [
  { name: 'Analisi', weeks: 4, kf: 1, tr: 'ana', notes: '' },
  { name: 'Deficit', weeks: 8, kf: .85, tr: 'hyp', notes: '' },
  { name: 'Consolidamento', weeks: 4, kf: 1, tr: 'man', notes: '' }
];
phases = MAPAI.movePhase(phases, 2, -1); // Consolidamento prima di Deficit
ok(phases.map(p => p.name).join() === 'Analisi,Consolidamento,Deficit', 'riordino fasi con frecce');
ok(MAPAI.validateStruct(phases).ok && MAPAI.validateStruct(phases).totalWeeks === 16, 'struttura valida, 16 settimane');
ok(!MAPAI.validateStruct([{ name: '', weeks: 4 }]).ok, 'fase senza nome rifiutata');
ok(!MAPAI.validateStruct([{ name: 'X', weeks: 0 }]).ok, 'durata 0 rifiutata');

// 2) scheletro manuale coerente con la struttura riordinata
const skel = MAPAI.skeleton(I, phases, gen);
ok(skel.weeks === 16 && skel.phases[1].name === 'Consolidamento' && skel.phases[1].w0 === 4 && skel.phases[1].w1 === 8, 'scheletro: sequenza e durate rispettate');
ok(skel.phases[2].w0 === 8 && skel.phases[2].w1 === 16, 'scheletro: settimane contigue');

// 3) AI conforme: contenuti applicati, struttura intatta
const aiOk = { summary: 'Sintesi AI.', phases: phases.map(p => ({ name: p.name, weeks: p.weeks, lab: { all: 'Nuova etichetta' }, fr: { all: { ob: 'Obiettivo AI ' + p.name }, ali: { st: 'Struttura AI' } } })) };
const v1 = MAPAI.validateAiMap(aiOk, phases, skel);
ok(v1.ok, 'AI conforme accettata');
ok(v1.map.phases[1].fr.all.ob === 'Obiettivo AI Consolidamento' && v1.map.phases[1].lab.all === 'Nuova etichetta', 'contenuti AI applicati alla fase giusta');
ok(v1.map.phases[1].fr.int.ob === 'base int ob', 'testi non forniti dall’AI restano quelli di base');
ok(v1.map.weeks === 16 && v1.map.aiSummary === 'Sintesi AI.', 'settimane totali e sintesi conservate');

// 4) AI deviante: rifiutata in tutti i modi
const dev1 = JSON.parse(JSON.stringify(aiOk)); dev1.phases[0].name = 'Fase inventata';
ok(!MAPAI.validateAiMap(dev1, phases, skel).ok, 'AI con nome fase diverso rifiutata');
const dev2 = JSON.parse(JSON.stringify(aiOk)); dev2.phases[1].weeks = 12;
ok(!MAPAI.validateAiMap(dev2, phases, skel).ok, 'AI con durata diversa rifiutata');
const dev3 = JSON.parse(JSON.stringify(aiOk)); dev3.phases.push({ name: 'Extra', weeks: 2 });
ok(!MAPAI.validateAiMap(dev3, phases, skel).ok, 'AI con fase extra rifiutata');
const dev4 = JSON.parse(JSON.stringify(aiOk)); [dev4.phases[0], dev4.phases[1]] = [dev4.phases[1], dev4.phases[0]];
ok(!MAPAI.validateAiMap(dev4, phases, skel).ok, 'AI con ordine diverso rifiutata');
ok(!MAPAI.validateAiMap({}, phases, skel).ok, 'AI senza fasi rifiutata');

// 5) prompt: struttura vincolante + prompt libero con vincolo esplicito
const pr = MAPAI.genPrompt('- Peso: 82 kg (fonte: bilancia)', phases, 'Cliente con ginocchio sensibile.', 'Niente corsa: solo bici e camminata.');
ok(pr.user.includes('STRUTTURA FASI VINCOLANTE') && pr.user.includes('"Consolidamento" — 4 settimane'), 'prompt: struttura con sequenza e durate');
ok(pr.user.includes('Niente corsa') && pr.user.includes('ginocchio'), 'prompt: indicazioni coach e info persona incluse');
ok(pr.user.indexOf('"Analisi"') < pr.user.indexOf('"Consolidamento"') && pr.user.indexOf('"Consolidamento"') < pr.user.indexOf('"Deficit"'), 'prompt: ordine fasi = ordine riordinato');

// 6) diff applica/scarta + modifica manuale post-generazione
const d = MAPAI.diffMaps(skel, v1.map);
ok(d.length === 6 && d.every(x => x.kind === 'text'), 'diff: 6 testi cambiati (ob all + st ali per fase)');
ok(d[0].before === 'base all ob' && d[0].after === 'Obiettivo AI Analisi', 'diff: prima/dopo corretti');
const manual = JSON.parse(JSON.stringify(v1.map)); manual.phases[0].fr.ali.co = 'Testo scritto a mano dal coach';
ok(MAPAI.diffMaps(v1.map, manual).length === 1, 'modifica manuale post-generazione rilevata dal diff');
const structD = MAPAI.diffMaps(skel, MAPAI.skeleton(I, phases.slice(0, 2), gen));
ok(structD.some(x => x.kind === 'struct'), 'diff: cambio struttura segnalato');

// 7) versioni e ripristino
const ver = MAPAI.makeVersion(skel, { by: 'coach', reason: 'prima generazione', sources: ['peso'] });
const restored = MAPAI.restoreVersion([ver], ver.id);
ok(restored && restored.phases.length === 3 && restored !== skel, 'ripristino versione: copia indipendente');
ok(MAPAI.restoreVersion([ver], 'inesistente') === null, 'ripristino id ignoto: null');

// 8) pannello: fonti e mancanti guidati, mai vuoti muti
const R = { I, srcOf: { w: 'bilancia 11 dic', f: 'bilancia', sleep: 'Oura', steps: 'Oura', goal: 'anamnesi' }, readiness: 80, hrv: 70, circadian: 'tipo serale · punto medio 04:30', quest: 'anamnesi compilata', adhTrain: '9 sedute', external: {} };
const F = MAPAI.panelFields(R);
const byK = k => F.find(f => f.key === k);
ok(byK('w').value === 82 && byK('w').source.includes('bilancia'), 'pannello: peso con fonte');
ok(Math.abs(byK('lbm').value - 68.9) < .05, 'pannello: massa magra calcolata');
ok(byK('readiness').value === 80 && byK('hrv').value === 70, 'pannello: wearable readiness/HRV');
ok(byK('circ').missing && byK('circ').hint.includes('Progressi'), 'pannello: circonferenze mancanti con guida');
ok(byK('crm').missing && byK('crm').hint.includes('Collega CRM SQUAD'), 'pannello: CRM non collegato segnalato');
ok(byK('whatsapp').missing && byK('gemini').missing, 'pannello: WhatsApp/Gemini mancanti segnalati');
ok(F.every(f => !f.missing || f.hint), 'pannello: nessun campo vuoto muto');
const ctx = MAPAI.ctxText(F);
ok(ctx.includes('Campi mancanti (non inventarli)') && ctx.includes('CRM SQUAD'), 'contesto AI: mancanti elencati, non inventati');

// 9) auto-update: default OFF, override cliente, pausa
ok(MAPAI.resolveAuto(null, null).active === false, 'auto-update: default OFF');
ok(MAPAI.resolveAuto({ enabled: true, cadence: 'monthly' }, null).active === true, 'auto-update: ON da coach');
ok(MAPAI.resolveAuto({ enabled: true }, { enabled: false }).active === false, 'auto-update: override cliente OFF vince');
ok(MAPAI.resolveAuto({ enabled: true }, { paused: true }).active === false, 'auto-update: pausa ferma tutto');
ok(MAPAI.resolveAuto(null, { enabled: true, cadence: 'biweekly' }).cadence === 'biweekly', 'auto-update: cadenza cliente rispettata');

// 10) prompt modifica
const ep = MAPAI.editPrompt(v1.map, 'Sposta lo scarico due settimane prima', ctx);
ok(ep.user.includes('Sposta lo scarico') && ep.user.includes('Consolidamento'), 'prompt modifica: richiesta e mappa attuale incluse');

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
