import { createRequire } from 'module';
const require = createRequire(import.meta.url);
global.window = {};
const MP = require('./web/mapperio.js');
global.window.MAPPERIOD = MP;
const MAPAI = require('./web/mapai.js');
let pass = 0, fail = 0;
const t = (name, cond, extra) => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra ?? ''); } };

/* ---- dati di prova Davide: piani dal 14/12/2026 ---- */
const START = '2026-12-14';
const map = {
  start: START, weeks: 12,
  phases: [
    { n: 1, name: 'Intensificazione e reverse', w0: 0, w1: 6, kcal: 3850, lab: { all: 'Intensità', ali: 'Reverse diet', int: 'Base', vita: '10.000 passi' }, fr: { vita: { ob: '10.000 passi al giorno', st: 'Sonno fisso' } } },
    { n: 2, name: 'Consolidamento', w0: 6, w1: 12, kcal: 4000, lab: { all: 'Volume ridotto', ali: 'Mantenimento', int: 'Base', vita: '10.000 passi' }, fr: { vita: { ob: 'Mantenere abitudini', st: 'Check-in domenica' } } }
  ]
};
// Reverse diet 3700→4000 in 6 settimane (+60 kcal/sett sui carboidrati), poi mantenimento
const mealWeeks = [];
for (let k = 0; k < 12; k++) {
  const kcal = k < 6 ? 3700 + 60 * k : 4000;
  const c = Math.round((kcal - 200 * 4 - 80 * 9) / 4);
  mealWeeks.push({ p: 200, c, f: 80, kcal: 200 * 4 + c * 4 + 80 * 9, brk: false });
}
const mealPlan = {
  name: 'Reverse Diet Davide', start: START, nweeks: 12, weeks: mealWeeks,
  p: 200, c: mealWeeks[0].c, f: 80,
  days: [
    { n: 'Allenamento', p: 200, c: mealWeeks[0].c, f: 80, meals: [] },
    { n: 'Riposo', p: 200, c: mealWeeks[0].c - 75, f: 80, meals: [] }
  ]
};
const suppPlan = {
  name: 'Integrazione Prozis', start: START, nweeks: 12,
  items: [
    { name: 'Creatina', dose: '20 g', timing: '4×5 g', weeks: [{ dose: '20 g' }, ...Array.from({ length: 11 }, () => ({ dose: '5 g' }))] },
    { name: 'Omega 3', dose: '1 g', timing: 'pranzo', weeks: [{ dose: '1 g' }, { dose: '1 g' }, ...Array.from({ length: 10 }, () => ({ dose: '2 g' }))] }
  ]
};
const workout = {
  name: 'Intensificazione generalizzata', start_date: START, weeks: 6,
  cycle: { macro: { id: 'blocchi', name: 'A blocchi' }, meso: { name: 'Intensificazione', phase: 'int', goal: 'Carichi alti' }, micro: [{ deload: false, note: '' }, { deload: false, note: '' }, { deload: false, note: '' }, { deload: true, note: 'Scarico' }, { deload: false, note: '' }, { deload: false, note: '' }] },
  items: [
    { name: 'Squat', weeks: Array.from({ length: 6 }, (_, k) => ({ sets: 4, reps: '5', load: 100 + 2.5 * k, pct: 77.5 + k, rpe: 8 + (k === 3 ? -2 : k * 0.25), deload: k === 3 })) },
    { name: 'Panca piana', weeks: Array.from({ length: 6 }, (_, k) => ({ sets: 4, reps: '6', load: 80 + 2.5 * k, pct: 75 + k, rpe: 8, deload: k === 3 })) }
  ]
};
const workout2 = { name: 'Consolidamento', start_date: '2027-01-25', weeks: 6, items: [{ name: 'Squat', weeks: Array.from({ length: 6 }, () => ({ sets: 3, reps: '8', load: 90, rpe: 7 })) }] };
const plans = [
  { kind: 'ali', name: mealPlan.name, start: START, n: 12, plan: mealPlan, href: '#nutrizione' },
  { kind: 'int', name: suppPlan.name, start: START, n: 12, plan: suppPlan, href: '#integrazione' },
  { kind: 'all', name: workout.name, start: START, n: 6, wk: workout, href: '#allenamento' },
  { kind: 'all', name: workout2.name, start: '2027-01-25', n: 6, wk: workout2, href: '#allenamento' }
];
const TODAY = '2026-12-28'; // settimana 3 (indice 2)
const tl = MP.buildTimeline({ map, plans, prog: null, today: TODAY });

/* sincronizzazione */
t('base = inizio mappa 14/12', tl.base === START);
t('totale 12 settimane', tl.total === 12, tl.total);
t('settimana corrente = 3a (indice 2)', tl.curWk === 2, tl.curWk);
t('fase corrente = Intensificazione e reverse', MP.phaseAt(tl, tl.curWk) === 0);
// etichette PROG.mealPhase esistenti: settimana 1 = base (Mantenimento), poi Reverse diet
t('alimentazione: settimana 1 base, poi Reverse diet', tl.domains.ali.subs[0].name === 'Mantenimento' && tl.domains.ali.subs[1].name === 'Reverse diet / surplus' && tl.domains.ali.subs[1].w0 === 1, JSON.stringify(tl.domains.ali.subs.map(s => [s.name, s.w0, s.w1])));
t('reverse diet: settimana 1 = 3700 kcal circa', Math.abs(MP.subAt(tl, 'ali', 0).week.detail.kcal - 3700) <= 4, MP.subAt(tl, 'ali', 0).week.detail.kcal);
t('reverse diet: settimana 6 = 4000 kcal circa', Math.abs(MP.subAt(tl, 'ali', 5).week.detail.kcal - 4000) <= 4, MP.subAt(tl, 'ali', 5).week.detail.kcal);
t('allenamento: sottofase Intensificazione', tl.domains.all.subs[0].name === 'Intensificazione' && tl.domains.all.subs[0].w0 === 0);
t('allenamento: scarico settimana 4', tl.domains.all.subs.some(s => s.name === 'Scarico' && s.w0 === 3), JSON.stringify(tl.domains.all.subs.map(s => [s.name, s.w0])));
t('allenamento: seconda scheda dal 25/01 (settimana 7)', tl.domains.all.subs.some(s => s.w0 === 6 && s.planName === 'Consolidamento'));
t('integrazione: cambio dose rilevato', tl.domains.int.subs.some(s => /Cambio dose/.test(s.name)), JSON.stringify(tl.domains.int.subs.map(s => s.name)));
t('stile di vita dalla mappa', tl.domains.vita.subs.length === 2 && !tl.domains.vita.empty);

/* click fase → sottofasi → dettaglio */
const at = MP.subAt(tl, 'ali', 2);
t('settimana 3: sottofase alimentazione attiva', at.state === 'in' && at.sub.name === 'Reverse diet / surplus');
t('ondulata giornaliera: Allenamento > Riposo di 300 kcal', (() => { const d = at.week.detail.days; return d.length === 2 && d[0].kcal - d[1].kcal === 300; })(), JSON.stringify(at.week.detail.days));
t('ondulata: settimana 3 Allenamento 3820 kcal', at.week.detail.days[0].kcal === 3820, at.week.detail.days[0].kcal);
const atAll = MP.subAt(tl, 'all', 2);
t('settimana 3: dettaglio allenamento con serie e RPE', atAll.week.detail.sets === 8 && atAll.week.detail.rpeMax >= 8.5, JSON.stringify(atAll.week.detail));
t('dettaglio: Squat con %1RM', atAll.week.detail.exs[0].pct === 79.5 && atAll.week.detail.exs[0].load === 105);
const atInt = MP.subAt(tl, 'int', 2);
t('settimana 3: Omega 3 cambio dose 1→2 g', atInt.week.detail.find(i => i.name === 'Omega 3').changed === true);
t('settimana 3: Creatina 5 g mantenimento', atInt.week.detail.find(i => i.name === 'Creatina').dose === '5 g');
t('link piano presente in ogni sottofase', ['all', 'ali', 'int'].every(d => tl.domains[d].subs.every(s => s.href.startsWith('#'))));

/* settimana corrente in ogni dominio + sync */
const sync = MP.weekSync(tl, tl.curWk);
t('sync: tutti i domini attivi in settimana corrente', ['all', 'ali', 'int', 'vita'].every(d => sync.doms[d].state === 'in'));
t('sync: collegamento reverse↔ondulata↔allenamento dichiarato', sync.links.some(l => /Ondulata giornaliera attiva/.test(l.txt)), JSON.stringify(sync.links));
const syncFuture = MP.weekSync(tl, 8);
t('settimana 9: fase Consolidamento', syncFuture.phase.name === 'Consolidamento');
t('settimana 9: alimentazione a 4000 kcal (plateau reverse)', syncFuture.doms.ali.week.detail.kcal === 4000);

/* stati vuoti e confini */
const tl2 = MP.buildTimeline({ map, plans: plans.filter(p => p.kind === 'ali'), prog: null, today: TODAY });
t('dominio senza piano = empty dichiarato', tl2.domains.all.empty === true && MP.subAt(tl2, 'all', 2).state === 'empty');
t('prima dell\u2019inizio piano: stato before', MP.subAt(MP.buildTimeline({ map: { start: '2026-12-07', weeks: 12, phases: map.phases }, plans, today: TODAY }), 'ali', 0).state === 'before');
t('segments: unisce settimane uguali', MP.segments(['A', 'A', 'B', 'A']).length === 3);

/* generazione AI: periodizzazione vincolata */
const phases = [{ name: 'Intensificazione e reverse', weeks: 6 }, { name: 'Consolidamento', weeks: 6 }];
const period = [
  { phase: 1, all: { sub: 'Intensificazione', detail: '4×5 @80%' }, ali: { sub: 'Reverse diet', kcal: 3850, days: [{ n: 'Allenamento', kcal: 4000 }, { n: 'Riposo', kcal: 3700 }] }, int: { sub: 'Carico creatina', items: [{ name: 'Creatina', dose: '5 g' }] }, vita: { sub: '10.000 passi' } },
  { phase: 2, all: { sub: 'Volume ridotto' }, ali: { sub: 'Mantenimento', kcal: 4000 }, int: { sub: 'Mantenimento' }, vita: { sub: 'Abitudini' } }
];
t('validatePeriod: valida ok', MP.validatePeriod(period, phases).ok);
t('validatePeriod: dominio mancante rifiutato', !MP.validatePeriod([{ phase: 1, all: { sub: 'X' } }], phases).ok);
t('validatePeriod: numero fasi diverso rifiutato', !MP.validatePeriod([period[0]], phases).ok);
t('validatePeriod: ondulata kcal invalide rifiutata', !MP.validatePeriod([{ ...period[0], ali: { sub: 'R', days: [{ n: 'Riposo', kcal: 0 }] } }, period[1]], phases).ok);
const applied = MP.applyPeriod(map, period);
t('applyPeriod: etichette domini aggiornate, struttura intatta', applied.phases[0].lab.ali === 'Reverse diet' && applied.phases[0].w1 === 6 && applied.phases[1].name === 'Consolidamento');
t('periodPrompt: cita struttura vincolante', /PERIODIZZAZIONE INTEGRATA/.test(MP.periodPrompt(phases)) && /Intensificazione e reverse/.test(MP.periodPrompt(phases)));

/* integrazione mapai: validateAiMap con period */
const skel = MAPAI.skeleton({ goal: 'ricomposizione', w: 80, f: 15, days: 4, lvl: 'intermedio', steps: 8000, sleep: 7, stress: 5, start: START }, phases, (I, T) => ({ start: START, weeks: 12, phases: T.map((x, i) => ({ n: i + 1, name: x[0], w0: i * 6, w1: i * 6 + x[1], lab: {}, fr: { all: {}, ali: {}, int: {}, vita: {} } })) }));
const aiOk = { summary: 'ok', phases: phases.map(p => ({ name: p.name, weeks: p.weeks, lab: {}, fr: {} })), period };
const vOk = MAPAI.validateAiMap(aiOk, phases, skel);
t('mapai: AI con period valida accettata e applicata', vOk.ok && vOk.map.phases[0].period.ali.sub === 'Reverse diet', JSON.stringify(vOk.errs));
const vBad = MAPAI.validateAiMap({ ...aiOk, period: [period[0]] }, phases, skel);
t('mapai: period con fasi mancanti rifiutata', !vBad.ok);
const vNone = MAPAI.validateAiMap({ summary: 'ok', phases: aiOk.phases }, phases, skel);
t('mapai: senza period resta valida (retrocompatibilità)', vNone.ok);
const gp = MAPAI.genPrompt('ctx', phases, '', '');
t('mapai genPrompt: include periodizzazione integrata', /PERIODIZZAZIONE INTEGRATA/.test(gp.user));

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
