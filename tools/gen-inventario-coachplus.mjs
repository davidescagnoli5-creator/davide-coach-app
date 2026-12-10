// Genera tools/coachplus-prog-inventario.json (168) e supabase/prog-import-coachplus.sql (151 insert)
// dai template dell'inventario CoachPlus 2026-12-10 (browser task 8d17ac80). Rieseguibile.
import { writeFileSync, mkdirSync } from 'node:fs';

const R = (w, sets, reps, rest, note) => ({ w, sets, reps: String(reps), rest, note: note || '' });
const P = (name, grp, table, note) => ({ name, kind: 'exercise', grp, rule: { table, note: note || '' } });
const out = [];

// ---------- T-ALZ ----------
function alz(weeks, sets, D) {
  const reps = [15, 12, 12, 15, 12, 12];
  const rir = sets === 3 ? '2-2-1' : '2-2-1-1';
  const notes = [
    `Carico: in base al RIR · RIR ${rir} · Tensione Continua - Movimento da 0 a ${D}°`,
    `Carico: Settimana Precedente · Tensione Continua - Movimento da 30 a ${D}°`,
    `Carico: Settimana Precedente · Tensione Continua - Movimento da 30 a ${D}° + Eccentrica in 3"`,
    `Carico: + della Settimana Precedente · Tensione Continua - Movimento da 0 a ${D}°`,
  ];
  notes.push(notes[1], notes[2]);
  return Array.from({ length: weeks }, (_, i) => R(i + 1, sets, reps[i], 60, notes[i]));
}
// ---------- T-AUMREPS ----------
function aumreps(weeks, sets, corpoLibero) {
  const rirTxt = 'RIR: Ripetizioni in Riserva (cioè quante ripetizioni mancano dal cedimento tecnico, quindi eseguito in maniera tecnicamente impeccabile - o quasi)';
  const c1 = corpoLibero ? 'Corpo Libero' : 'in base al RIR';
  const c2 = corpoLibero ? 'Corpo Libero' : 'Settimana Precedente';
  return Array.from({ length: weeks }, (_, i) => i === 0
    ? R(1, sets, 'in base al RIR', 0, `Carico: ${c1} · RIR 3 · Tensione Continua · ${rirTxt}`)
    : R(i + 1, sets, '1+ della Settimana Precedente', 0, `Carico: ${c2} · Tensione Continua · ${rirTxt}`));
}
// ---------- T-INTGEN6 ----------
function intgen(variant, weeks, sets) {
  if (variant === 'Classica4') {
    const reps = [12, 10, 8, 7], peso = ['in base al RIR', '+ della Settimana Precedente', '+ della Settimana Precedente', '+ della Settimana Precedente'];
    return reps.map((r, i) => R(i + 1, sets, r, 90, `Carico: ${peso[i]} · RIR 2-2-1-0 · Tensione Continua`));
  }
  const conf = {
    Classica: { reps: [12, 10, 8, 12, 10, 8], rest: 120, rir: '2-2-1-0' },
    Medie: { reps: [7, 6, 5, 7, 6, 5], rest: 150, rir: '2-2-1-0' },
    Basse: { reps: [5, 4, 3, 5, 4, 3], rest: 180, rir: '3-3-2-1' },
    Contrazione: { reps: [12, 10, 8, 12, 10, 8], rest: 120, rir: '2-2-1-0' },
  }[variant];
  const peso = ['in base al RIR', '+ della Settimana Precedente', '+ della Settimana Precedente', variant === 'Contrazione' ? 'Settimana 1' : 'Settimana 2', '+ della Settimana Precedente', '+ della Settimana Precedente'];
  return conf.reps.map((r, i) => R(i + 1, sets, r, conf.rest,
    `Carico: ${peso[i]}${i < 3 ? ` · RIR ${conf.rir}` : ''} · ${variant === 'Contrazione' && i >= 3 ? 'Fermo 1" al picco di contrazione' : 'Tensione Continua'}`));
}
// ---------- T-EVA ----------
function eva(N) {
  const notes = ['Carico: RIR Cedimento Schema · Tensione Continua', 'Carico: +5-10% sulla serie 1 · Tensione Continua', 'Carico: +5-10% sulle serie 1 e 2 · Tensione Continua', 'Carico: +5-10% sulle serie 1,2,3 · Tensione Continua', 'Carico: +5-10% sulle serie 1,2,3,4 · Tensione Continua', 'Carico: +5-10% sulle serie 1,2,3,4,5 · Tensione Continua'];
  return notes.map((nt, i) => R(i + 1, 5, N, 120, nt));
}
// ---------- T-TECNICA ----------
function tecnica(kind, sets) {
  const reps = [5, 4, 3, 5, 4, 5];
  const tut = {
    ecc: ['Eccentrica Lenta prime 3 rep - Tensione Continua ultima rep', 'Eccentrica Lenta prime 3 rep - Tensione Continua ultima rep', 'Eccentrica Lenta prime 3 rep - Tensione Continua ultima rep', 'Eccentrica Lenta + Fermo 1" prime 3 rep - Tensione Continua ultima rep', 'Eccentrica Lenta + Fermo 1" prime 3 rep - Tensione Continua ultima rep', 'Eccentrica Lenta + Fermo 1" prime 3 rep - Tensione Continua ultima rep'],
    fermo2: Array(6).fill('Fermo 2" prime 3 rep - Tensione Continua ultima rep'),
    fermi3: Array(6).fill('3 fermi in discesa prime 3 rep - Tensione Continua ultima rep'),
    incastro: Array(6).fill("Fermo all'incastro prime 3 rep - Tensione Continua ultima rep"),
    ginocchio: Array(6).fill('Fermo al ginocchio prime 3 rep - Tensione Continua ultima rep'),
  }[kind];
  const peso = kind === 'ecc'
    ? ['in base al RIR (RIR 3)', '+ della Settimana Precedente (RIR 3)', '+ della Settimana Precedente (RIR 3)', 'Settimana 1', 'Settimana 2', 'Settimana 3']
    : ['in base al RIR (RIR 3)', '+ della Settimana Precedente (RIR 3)', '+ della Settimana Precedente (RIR 3)', 'Settimana 2', 'Settimana 3', '+ della Settimana Precedente'];
  return reps.map((r, i) => R(i + 1, sets, r, 120, `Carico: ${peso[i]} · ${tut[i]}`));
}
// ---------- T-MU ----------
const MU_SETS = [3, 3, 4, 4, 5, 5];
function mu(kind) {
  if (kind === 'scapular') return [12, 15, 12, 15, 12, 15].map((r, i) => R(i + 1, MU_SETS[i], r, 150, 'Seconda colonna: Periodo 20s · Isometria · Corpo Libero'));
  if (kind === 'falsegrip') return [20, 25, 20, 25, 20, 25].map((r, i) => R(i + 1, MU_SETS[i], `${r}s (Periodo)`, 120, 'Isometria · Corpo Libero'));
  if (kind === 'dips') return ['in base al RIR (RIR 3)', '+1 della Settimana Precedente', 'Settimana 1', '+1 della Settimana Precedente', 'Settimana 1', '+1 della Settimana Precedente'].map((r, i) => R(i + 1, MU_SETS[i], r, 150, 'Massima Velocità - Barra al petto · Corpo Libero'));
  if (kind === 'esplosive') return [4, 5, 4, 5, 4, 5].map((r, i) => R(i + 1, MU_SETS[i], r, 150, 'Fermo 1" al Petto · Corpo Libero'));
  return [5, 6, 5, 6, 5, 6].map((r, i) => R(i + 1, MU_SETS[i], r, 150, i === 0 ? 'Carico: in base al RIR · RPE 8 · RIR 2' : 'Carico: Settimana Precedente'));
}
// ---------- T-ROM-PUSHUP ----------
function romPushup(fase, sets) {
  const rialzo = fase === 1 ? ['terra', '5cm', '10cm', '15cm', '20cm', '25cm'] : ['30cm', '35cm', '40cm', '45cm', '50cm', '55cm'];
  const rir = [3, 2, 1, 1, 1, 1];
  return rialzo.map((x, i) => R(i + 1, sets, 'in base al RIR', 105, `Rialzo piedi: ${x} · RIR ${rir[i]} · Corpo Libero · Normale`));
}
// ---------- T-INTENSIFICAZIONE ----------
function intensificazione(a, b, weeks) {
  const key = `${a}>${b}`;
  const reps6 = { '8>5': [8, 8, 7, 7, 6, 5], '5>2': [5, 5, 4, 4, 3, 2], '6>3': [6, 6, 5, 5, 4, 3], '10>5': [10, 9, 8, 7, 6, 5], '12>6': [12, 10, 9, 8, 7, 6] }[key];
  const reps4 = { '8>5': [8, 7, 6, 5], '5>2': [5, 4, 3, 2], '6>3': [6, 5, 4, 3], '10>5': [10, 8, 6, 5], '12>6': [12, 10, 8, 6] }[key];
  const sets = weeks === 6 ? [5, 4, 4, 4, 3, 3] : [5, 4, 3, 3];
  const rest = weeks === 6 ? [120, 120, 120, 120, 150, 150] : [90, 90, 120, 150];
  const reps = weeks === 6 ? reps6 : reps4;
  return reps.map((r, i) => R(i + 1, sets[i], r, rest[i], `Carico: ${i === 0 ? 'in base al RIR · RPE 8-9' : '+ della Settimana Precedente'} · Tensione Continua`));
}
// ---------- T-REALIZZAZIONE ----------
function realizzazione(fase, lift, weeks) {
  const tutPanca = 'Fermo 1" al petto';
  if (fase === 1) {
    const reps = lift === 'military' ? (weeks === 4 ? [6, 5, 4, 3] : [5, 4, 3]) : (weeks === 4 ? [5, 4, 3, 2] : [4, 3, 2]);
    const tut = lift === 'panca' ? tutPanca : 'Normale';
    return reps.map((r, i) => R(i + 1, 3, r, 180, `RIR 2 · ${tut}`));
  }
  if (lift === 'military') {
    const reps = weeks === 4 ? [6, 5, 4, 3] : [5, 4, 3];
    const pct = weeks === 4 ? ['72.5%', '77.5%', '82.5%', '88.5%'] : ['77.5%', '82.5%', '88.5%'];
    return reps.map((r, i) => R(i + 1, 4, r, 180, `Carico: ${pct[i]} 1RM · Fermo 1"`));
  }
  const reps = weeks === 4 ? [5, 4, 3, 2] : [4, 3, 2];
  const sets = weeks === 4 ? [4, 3, 3, 3] : [3, 3, 3];
  const pct = weeks === 4 ? ['77.5%', '82.5%', '87.5%', '92.5%'] : ['82.5%', '87.5%', '92.5%'];
  const tut = lift === 'panca' ? tutPanca : 'Normale';
  return reps.map((r, i) => R(i + 1, sets[i], r, 180, `Carico: ${pct[i]} 1RM${i >= 2 ? ' · RIR 2' : ''} · ${tut}`));
}
// ---------- T-SUICIDE / T-TSUNAMI ----------
function suicide(weeks, fermo) {
  const full = [[5, '80%'], [5, '82.5%'], [5, '85%'], [5, '87.5%'], [4, '85%'], [4, '87.5%'], [3, '90%'], [3, '92.5%']];
  return full.slice(0, weeks).map(([s, pct], i) => R(i + 1, s, 5, 180, `Carico: ${pct} 1RM${i >= 4 ? ' · RIR 2' : ''} · ${fermo ? 'con fermo al petto' : 'Normale'}`));
}
function tsunami(weeks) {
  const full = [[8, '75%'], [8, '77.5%'], [7, '80%'], [6, '82.5%'], [6, '85%'], [5, '87.5%'], [4, '90%'], [3, '92.5%']];
  return full.slice(0, weeks).map(([r, pct], i) => R(i + 1, 4, r, 180, `Carico: ${pct} 1RM`));
}
// ---------- T-DENSITA ----------
function densita(weeks, fromTo, sets, repsVal, iso) {
  const rest = weeks === 6 ? [60, 55, 50, 45, 40, 35] : (fromTo === '60-30' ? [60, 50, 40, 30] : [90, 80, 70, 60]);
  return rest.map((rs, i) => R(i + 1, sets, iso ? '60s (Periodo)' : repsVal, rs,
    `Carico: Settimana Precedente${i === 0 ? ' · RPE 8/9 · RIR 1/2' : ''} · ${iso ? 'Isometria - Tensione Costante' : 'Tensione Continua'}`));
}
// ---------- T-ACCUMULO ----------
const ACC_REST = { '5-6': 150, '6-7': 150, '7-8': 120, '6-8': 120, '8-10': 120, '10-12': 90 };
function accSerieReps(range, weeks) {
  const [a, b] = range.split('-').map(Number);
  const rest = ACC_REST[range];
  const note = i => `Carico: Settimana Precedente${i === 0 ? ' · RPE 8 · RIR 2/3' : ''} · Tensione Continua`;
  if (weeks === 6) {
    const sets = [3, 4, 5, 3, 4, 5], reps = [a, a, a, b, b, b];
    return reps.map((r, i) => R(i + 1, sets[i], r, rest, note(i)));
  }
  const sets = [3, 3, 3, 3, 4, 4, 4, 4];
  const reps = [`${a}`, `${b}-${a}-${a}`, `${b}-${b}-${a}`, `${b}`, `${a}`, `${b}-${a}-${a}-${a}`, `${b}-${b}-${a}-${a}`, `${b}-${b}-${b}-${a}`];
  return reps.map((r, i) => R(i + 1, sets[i], r, rest, note(i)));
}
function accFullReps(range, weeks) {
  const [a, b] = range.split('-').map(Number);
  const note = i => `Carico: Settimana Precedente${i === 0 ? ' · RPE 8 · RIR 2/3' : ''} · Tensione Continua`;
  const reps = weeks === 4
    ? [`${a}`, `${b}-${a}-${a}`, `${b}-${b}-${a}`, `${b}-${b}-${b}`]
    : [`${a}`, `${b}-${a}-${a}-${a}`, `${b}-${b}-${a}-${a}`, `${b}-${b}-${b}-${a}`, `${b}-${b}-${b}-${b}`];
  const sets = weeks === 4 ? 3 : 4;
  return reps.map((r, i) => R(i + 1, sets, r, 150, note(i)));
}
function accFullSerie(N, weeks) {
  const sets = weeks === 4 ? [3, 4, 5, 6] : [3, 4, 5, 6, 7, 8];
  return sets.map((s, i) => R(i + 1, s, N, 120, `Carico: Settimana Precedente${i === 0 ? ' · RPE 8 · RIR 2/3' : ''} · Tensione Continua`));
}
// ---------- T-DROPSET ----------
function dropset(N, sets, weeks) {
  const rest = [120, 90, 120, 90, 120, 90];
  const app6 = ['ultima serie', 'ultima serie', 'serie 3 e 4', 'serie 3 e 4', 'serie 2, 3 e 4', 'serie 2, 3 e 4'];
  const app4 = sets === 4 ? ['ultima serie', 'ultima serie', 'serie 3 e 4', 'serie 3 e 4'] : ['ultima serie', 'ultima serie', 'serie 2 e 3', 'serie 2 e 3'];
  const app = weeks === 6 ? app6 : app4;
  return Array.from({ length: weeks }, (_, i) => R(i + 1, sets, `${N}+max -30%`, rest[i], `Carico: 10RM · RIR 0 · Tensione Continua · Drop set su ${app[i]}`));
}
// ---------- T-SERIE-INTERROTTE ----------
function serieInterrotte(N, sets, weeks) {
  const rm = { 4: '8RM', 5: '10RM', 6: '11RM', 7: '12RM' }[N];
  const intra = weeks === 6 ? [30, 25, 25, 20, 20, 15] : [30, 25, 20, 15];
  return intra.map((x, i) => R(i + 1, sets, `${N}+${N}+${N}`, 120, `Carico: ${rm} · Tensione Continua · Serie Interrotte: micro-serie separate da ${x}s di recupero intra-serie`));
}

// ---------- RADICE (16) ----------
out.push(P('Alzate Laterali con Rotazione Completa - 4 Settimane - 3 Serie', 'Radice', alz(4, 3, 170)));
out.push(P('Alzate Laterali con Rotazione Completa - 4 Settimane - 4 Serie', 'Radice', alz(4, 4, 170)));
out.push(P('Alzate Laterali con Rotazione Completa - 6 Settimane - 3 Serie', 'Radice', alz(6, 3, 170)));
out.push(P('Alzate Laterali con Rotazione Completa - 6 Settimane - 4 Serie', 'Radice', alz(6, 4, 170)));
out.push(P('Alzate Laterali Classiche - 6 Settimane - 4 Serie', 'Radice', alz(6, 4, 90)));
out.push(P('Alzate Laterali Classiche - 6 Settimane - 4 Serie', 'Radice', alz(6, 4, 90), 'duplicato CoachPlus'));
out.push(P('Aumento Reps a Carico Fisso (Carico Fisso) - 3 serie - 6 Settimane', 'Radice', aumreps(6, 3, false)));
out.push(P('Aumento Reps a Carico Fisso (Carico Fisso) - 3 serie - 4 Settimane', 'Radice', aumreps(4, 3, false)));
out.push(P('Aumento Reps a Carico Fisso (Carico Fisso) - 4 serie - 4 Settimane', 'Radice', aumreps(4, 4, false)));
out.push(P('Aumento Reps a Carico Fisso (Corpo Fisso) - 4 serie - 6 Settimane', 'Radice', aumreps(6, 4, false)));
out.push(P('Aumento Reps a Carico Fisso (Corpo Libero) - 4 serie - 4 Settimane', 'Radice', aumreps(4, 4, true)));
out.push(P('Aumento Reps a Carico Fisso (Corpo Libero) - 4 serie - 6 Settimane', 'Radice', aumreps(6, 4, true)));
out.push(P('Aumento Reps a Carico Fisso (Corpo Libero) - 3 serie - 4 Settimane', 'Radice', aumreps(4, 3, true)));
out.push(P('Aumento Reps a Carico Fisso (Corpo Libero) - 3 serie - 6 Settimane', 'Radice', aumreps(6, 3, true)));
out.push(P('Intensificazione Generalizzata Classica - Medie Reps - 6 Settimane - 4 Serie', 'Radice', intgen('Medie', 6, 4)));
out.push(P('Trazioni - FASE 1 - 6 Settimane', 'Radice', [
  R(1, 4, '8-8-max-max', 150, 'Elastico alle prime 2 serie, Corpo Libero poi · RIR 4 alle prime 2 - 0 poi · Fermo 1" al petto + Fermo 1" in basso prime 2 serie - Tensione Continua poi'),
  R(2, 4, '8-8-8-max', 150, 'RIR 3 prime 3 - 0 poi · Fermo 1" al petto + Fermo 1" in basso prime 3 - TC poi'),
  R(3, 4, '10-10-max-max', 150, 'Elastico prime 2, Corpo Libero poi · RIR 4 prime 2 - 0 poi · Fermo 1" al petto prime 2 - TC poi'),
  R(4, 4, '10-10-10-max', 150, 'RIR 3 prime 3 - 0 poi · Fermo 1" al petto prime 3 - TC poi'),
  R(5, 4, '12-12-max-max', 150, 'Elastico prime 2, Corpo Libero poi · RIR 4 prime 2 - 0 poi · Tensione Continua'),
  R(6, 4, '12-12-12-max', 150, 'RIR 3 prime 3 - 0 poi · Tensione Continua'),
]));

// ---------- ROM (4) ----------
for (const fase of [1, 2]) for (const sets of [4, 3])
  out.push(P(`Push-Up per le Spalle - FASE ${fase} - 6 Settimane - ${sets} Serie`, 'ROM', romPushup(fase, sets)));

// ---------- TECNICHE (15) ----------
out.push(P('Muscle-Up - Scapular Pulls - 6 Settimane', 'Tecniche', mu('scapular')));
out.push(P('Muscle-Up - False Grip - 6 Settimane', 'Tecniche', mu('falsegrip')));
out.push(P('Muscle-Up - Dips Profonde - 6 Settimane', 'Tecniche', mu('dips')));
out.push(P('Muscle-Up - Trazioni Esplosive - 6 Settimane', 'Tecniche', mu('esplosive')));
out.push(P('Muscle-Up - Trazioni Zavorrate - 6 Settimane', 'Tecniche', mu('zavorrate')));
for (const sets of [4, 3]) {
  out.push(P(`Panca - Eccentrica Lenta - 6 Settimane - ${sets} Serie`, 'Tecniche', tecnica('ecc', sets)));
  out.push(P(`Panca - fermo 2 secondi - 6 Settimane - ${sets} Serie`, 'Tecniche', tecnica('fermo2', sets)));
  out.push(P(`Panca - 3 fermi in discesa - 6 Settimane - ${sets} Serie`, 'Tecniche', tecnica('fermi3', sets)));
  out.push(P(`Stacco - fermo all'incastro - 6 Settimane - ${sets} Serie`, 'Tecniche', tecnica('incastro', sets)));
  out.push(P(`Stacco - fermo al ginocchio - 6 Settimane - ${sets} Serie`, 'Tecniche', tecnica('ginocchio', sets)));
}

// ---------- TECNICHE D'INTENSITÀ (31) ----------
for (const N of [5, 6, 7, 8, 10]) {
  out.push(P(`Drop set - 4 Serie - 6 Settimane - ${N} Reps`, "Tecniche d'Intensità", dropset(N, 4, 6), 'Drop set: a cedimento tecnico riduci il carico del 30% e continua a cedimento'));
  out.push(P(`Drop set - 3 Serie - 4 Settimane - ${N} Reps`, "Tecniche d'Intensità", dropset(N, 3, 4), 'Drop set: a cedimento tecnico riduci il carico del 30% e continua a cedimento'));
  out.push(P(`Drop set - 4 Serie - 4 Settimane - ${N} Reps`, "Tecniche d'Intensità", dropset(N, 4, 4), 'Drop set: a cedimento tecnico riduci il carico del 30% e continua a cedimento'));
}
for (const N of [4, 5, 6, 7]) {
  out.push(P(`Serie Interrotte - 3 Serie - 6 Settimane - ${N} Reps`, "Tecniche d'Intensità", serieInterrotte(N, 3, 6)));
  out.push(P(`Serie Interrotte - 4 Serie - 6 Settimane - ${N} Reps`, "Tecniche d'Intensità", serieInterrotte(N, 4, 6)));
  out.push(P(`Serie Interrotte - 3 Serie - 4 Settimane - ${N} Reps`, "Tecniche d'Intensità", serieInterrotte(N, 3, 4)));
  out.push(P(`Serie Interrotte - 4 Serie - 4 Settimane - ${N} Reps`, "Tecniche d'Intensità", serieInterrotte(N, 4, 4)));
}

// ---------- REALIZZAZIONE (12) ----------
for (const fase of [1, 2]) {
  for (const [lift, label] of [['military', 'Military Press e Rematore'], ['squat', 'Squat e Stacco'], ['panca', 'Panca Piana']])
    for (const weeks of [4, 3])
      out.push(P(`Blocco di Realizzazione FASE ${fase} - ${label} - ${weeks} Settimane`, 'Realizzazione', realizzazione(fase, lift, weeks)));
}

// ---------- INTENSIFICAZIONE (10) ----------
for (const [a, b] of [[8, 5], [10, 5], [5, 2], [6, 3], [12, 6]])
  for (const weeks of [6, 4])
    out.push(P(`Blocco di Intensificazione Classica - ${a}>${b} Reps - ${weeks} Settimane`, 'Intensificazione', intensificazione(a, b, weeks)));

// ---------- PERCENTUALI 1RM (10) ----------
for (const weeks of [8, 6, 4])
  out.push(P(`Suicide Program (1RM) - Panca; Squat; Stacco; Lento Avanti - ${weeks} Settimane`, 'Percentuali 1RM', suicide(weeks, false)));
for (const weeks of [8, 6, 4])
  out.push(P(`Suicide Program (1RM) - Panca; Squat; Stacco; Lento Avanti - ${weeks} Settimane - con fermo al petto`, 'Percentuali 1RM', suicide(weeks, true)));
for (const weeks of [8, 6, 4])
  out.push(P(`Tsunami Program (1RM) - Panca; Squat; Stacco; Lento Avanti - ${weeks} Settimane`, 'Percentuali 1RM', tsunami(weeks), 'Tsunami: onda di carico crescente, RIR calante; se una settimana non viene completata, ripeterla prima di avanzare'));
out.push(P('Smolov Jr Program', 'Percentuali 1RM', [], 'Scheda vuota in CoachPlus: settimana 1 senza serie, ripetizioni e peso'));

// ---------- DENSITÀ (21) ----------
for (const [s, r] of [[3, 10], [3, 15], [3, 12], [4, 10], [4, 15]])
  out.push(P(`Densità (Recupero) - 6 Settimane - da 60 a 30 secondi - ${s}x${r} - Tensione Continua`, 'Densità', densita(6, '60-30', s, r, false)));
for (const [weeks, fromTo, label] of [[4, '60-30', 'da 60 a 30 secondi'], [4, '90-60', 'da 90 a 60 secondi']]) {
  for (const [s, r, iso] of [[3, 0, true], [3, 10, false], [3, 15, false], [3, 12, false], [4, 10, false], [4, 15, false], [4, 0, true], [4, 12, false]])
    out.push(P(`Densità (Recupero) - ${weeks} Settimane - ${label} - ${iso ? `${s}xTempo-Isometria` : `${s}x${r}`}`, 'Densità', densita(weeks, fromTo, s, r, iso)));
}

// ---------- ACCUMULO (31) ----------
for (const range of ['5-6', '6-7', '7-8', '6-8', '8-10', '10-12'])
  out.push(P(`Progressioni ad Accumulo - Serie + Reps - 6 Settimane - ${range} Reps`, 'Accumulo', accSerieReps(range, 6)));
for (const range of ['5-6', '6-7', '7-8', '8-10', '10-12'])
  out.push(P(`Progressioni ad Accumulo - Serie + Reps - 8 Settimane - ${range} Reps`, 'Accumulo', accSerieReps(range, 8)));
for (const range of ['5-6', '6-7', '7-8', '8-10', '10-12'])
  out.push(P(`Progressioni ad Accumulo - Full Ripetizioni - 4 Settimane - 3 Serie - ${range} Reps`, 'Accumulo', accFullReps(range, 4)));
for (const range of ['5-6', '6-7', '7-8', '6-8', '8-10', '10-12'])
  out.push(P(`Progressioni ad Accumulo - Full Ripetizioni - 5 Settimane - 4 Serie - ${range} Reps`, 'Accumulo', accFullReps(range, 5)));
for (const N of [5, 6, 8, 10]) {
  out.push(P(`Progressioni ad Accumulo - Full Serie - 6 Settimane - ${N} Reps`, 'Accumulo', accFullSerie(N, 6)));
  out.push(P(`Progressioni ad Accumulo - Full Serie - 4 Settimane - ${N} Reps`, 'Accumulo', accFullSerie(N, 4)));
}
out.push(P('Progressioni ad Accumulo - Full Serie Isometria corpo libero 30" - 4 Settimane', 'Accumulo',
  [3, 4, 5, 6].map((s, i) => R(i + 1, s, '30s', 90, `Carico: Corpo Libero${i === 0 ? ' · RPE 8 · RIR 2/3' : ''} · Isometria - Tensione Costante`))));

// ---------- CARDIO (4) ----------
out.push(P('Bike (Bicicletta) - VO2Max - 6 Settimane', 'Cardio',
  [5, 6, 7, 8, 9, 10].map((s, i) => R(i + 1, s, '01:00 (Periodo)', 150, 'Riscaldamento 1x10:00 Zona 1 50-60% FCmax (220-età) · Zona 5 >90% FCmax, recupero in Zona 1 · Defaticamento 3x10:00 Zona 1'))));
out.push(P('Bike (Bicicletta) - Soglia OBLA - 6 Settimane', 'Cardio',
  [3, 4, 5, 6, 7, 8].map((s, i) => R(i + 1, s, '06:00 (Periodo)', 180, 'Riscaldamento 1x10:00 Zona 1 50-60% FCmax (220-età) · Zona 4 85% FCmax, recupero in Zona 1 · Defaticamento 3x10:00 Zona 1'))));
out.push(P('Bike (Bicicletta) - Endurance - 6 Settimane', 'Cardio', [
  R(1, 1, '50:00 (Periodo)', 0, 'Zona 2 fissa 65-70% FCmax (220-età) · 85-90 RPM'),
  R(2, 1, '60:00 (Periodo)', 0, 'Zona 2 65-70% FCmax · 85-90 RPM + 2x08:00 Zona 3 75% FCmax al 20\' e 40\' interposti'),
  R(3, 1, '60:00 (Periodo)', 0, 'Zona 2 fissa 65-70% FCmax (220-età) · 85-90 RPM'),
  R(4, 1, '75:00 (Periodo)', 0, 'Zona 2 65-70% FCmax · 85-90 RPM + 1x08:00 Zona 3 75% FCmax al 10\', 30\', 50\' interposti'),
  R(5, 1, '80:00 (Periodo)', 0, 'Zona 2 fissa 65-70% FCmax (220-età) · 85-90 RPM'),
  R(6, 1, '90:00 (Periodo)', 0, 'Zona 2 65-70% FCmax · 85-90 RPM + 1x08:00 Zona 3 75% FCmax al 10\', 30\', 50\', 70\' interposti'),
]));
out.push(P('Corsa - Steady State - 6 Settimane', 'Cardio',
  ['6\'00"', '5\'50"', '5\'40"', '5\'30"', '5\'20"', '5\'10"'].map((v, i) => R(i + 1, 1, '45:00 (Periodo)', 0, `Corpo Libero · Velocità ${v}/km`)),
  'Steady State: corsa a ritmo costante con battiti stabili per tutto il tempo, senza accelerazioni'));

// ---------- ISOMETRIA (4) ----------
const isoTempo = weeks => Array.from({ length: weeks }, (_, i) => R(i + 1, 3, '60s', 90,
  i === 0 ? 'Corpo Libero · Isometria - Tensione Costante · RPE 8 · Tempo di lavoro orientativo: basati sul tuo RPE 8 per stabilire il tempo di lavoro (minimo 30 secondi)' : 'Corpo Libero · Isometria - Tensione Costante · +5s rispetto alla settimana precedente'));
out.push(P('Esercizi In Isometria - Tempo - 6 Settimane', 'Isometria', isoTempo(6)));
out.push(P('Esercizi In Isometria - Tempo - 4 Settimane', 'Isometria', isoTempo(4)));
out.push(P('Esercizi In Isometria - Tempo e Carico - 6 Settimane', 'Isometria',
  isoTempo(6).map((r, i) => i === 3 ? { ...r, note: 'Corpo Libero · Isometria - Tensione Costante · +5kg rispetto alla settimana precedente, torna al tempo di lavoro della settimana 1' }
    : i >= 4 ? { ...r, note: 'Corpo Libero · Isometria - Tensione Costante · +5kg rispetto alla settimana precedente · +5s rispetto alla settimana precedente' } : r)));
out.push(P('Esercizi In Isometria - Plank - 6 Settimane', 'Isometria', isoTempo(6), 'Porta le braccia sempre più avanti'));

// ---------- INTENSIFICAZIONE GENERALIZZATA (10) ----------
out.push(P('Intensificazione Generalizzata Classica - 6 Settimane - 4 Serie', 'Intensificazione Generalizzata', intgen('Classica', 6, 4)));
out.push(P('Intensificazione Generalizzata Classica - 6 Settimane - 3 Serie', 'Intensificazione Generalizzata', intgen('Classica', 6, 3)));
out.push(P('Intensificazione Generalizzata Classica - 4 Settimane - 4 Serie', 'Intensificazione Generalizzata', intgen('Classica4', 4, 4)));
out.push(P('Intensificazione Generalizzata Classica - Basse Reps - 6 Settimane - 4 Serie', 'Intensificazione Generalizzata', intgen('Basse', 6, 4)));
out.push(P('Intensificazione Generalizzata Classica - Picco di Contrazione - 6 Settimane - 4 Serie', 'Intensificazione Generalizzata', intgen('Contrazione', 6, 4)));
for (const N of [5, 6, 8, 10, 12])
  out.push(P(`Intensificazione Generalizzata EVA - 6 Settimane - 5 Serie - ${N} Reps`, 'Intensificazione Generalizzata', eva(N)));

// ---------- verifiche conteggi ----------
const byGrp = {};
for (const p of out) byGrp[p.grp] = (byGrp[p.grp] || 0) + 1;
console.log('Totale:', out.length, byGrp);
if (out.length !== 168) { console.error('ERRORE: attese 168'); process.exit(1); }

const PRESENTI = new Set([
  'Alzate Laterali Classiche - 6 Settimane - 4 Serie',
  'Alzate Laterali con Rotazione Completa - 4 Settimane - 3 Serie',
  'Alzate Laterali con Rotazione Completa - 4 Settimane - 4 Serie',
  'Alzate Laterali con Rotazione Completa - 6 Settimane - 3 Serie',
  'Alzate Laterali con Rotazione Completa - 6 Settimane - 4 Serie',
  'Aumento Reps a Carico Fisso (Carico Fisso) - 3 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Carico Fisso) - 3 serie - 6 Settimane',
  'Aumento Reps a Carico Fisso (Carico Fisso) - 4 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Fisso) - 4 serie - 6 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 3 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 3 serie - 6 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 4 serie - 4 Settimane',
  'Aumento Reps a Carico Fisso (Corpo Libero) - 4 serie - 6 Settimane',
  'Intensificazione Generalizzata Classica - Medie Reps - 6 Settimane - 4 Serie',
  'Trazioni - FASE 1 - 6 Settimane',
]);
const daImportare = [];
let esclusePresenti = 0, escluseDup = 0, escluseVuote = 0;
for (const p of out) {
  if (p.rule.note === 'duplicato CoachPlus') { escluseDup++; continue; }
  if (!p.rule.table.length) { escluseVuote++; continue; }
  if (PRESENTI.has(p.name)) { esclusePresenti++; continue; }
  daImportare.push(p);
}
console.log(`Presenti escluse: ${esclusePresenti}, duplicato: ${escluseDup}, vuote: ${escluseVuote}, da importare: ${daImportare.length}`);
if (daImportare.length !== 151) { console.error('ERRORE: attese 151'); process.exit(1); }

// ---------- JSON ----------
writeFileSync(new URL('./coachplus-prog-inventario.json', import.meta.url), JSON.stringify(out, null, 1));

// ---------- SQL ----------
const dq = (s, tag) => `$${tag}$${s}$${tag}$`;
const stmts = daImportare.map(p => {
  const rule = JSON.stringify(p.rule);
  return `insert into public.progressions (pro_id, kind, name, rule, scope, grp, src)\nselect u.id, 'exercise', ${dq(p.name, 'n')}, ${dq(rule, 'j')}::jsonb, 'personal', ${dq(p.grp, 'g')}, 'coachplus'\nfrom auth.users u\nwhere u.email = 'dsmultiverse26@gmail.com'\nand not exists (select 1 from public.progressions x where x.pro_id = u.id and x.name = ${dq(p.name, 'n')} and x.rule = ${dq(rule, 'j')}::jsonb);`;
});
const header = `-- IMPORT PROGRESSIONI COACHPLUS (151) nel profilo professionale di Davide Scagnoli (dsmultiverse26@gmail.com).
-- Prerequisito: supabase/prog-scope.sql eseguito (colonne scope/grp/src).
-- Rieseguibile: NOT EXISTS su nome+regola evita doppioni. Generato da tools/gen-inventario-coachplus.mjs (inventario 2026-12-10).
`;
const finale = `select count(*) as personali_davide_coachplus from public.progressions where src = 'coachplus' and scope = 'personal' and pro_id = (select id from auth.users where email = 'dsmultiverse26@gmail.com');`;
const sql = header + stmts.join('\n\n') + '\n\n' + finale + '\n';
writeFileSync(new URL('../supabase/prog-import-coachplus.sql', import.meta.url), sql);
console.log('SQL bytes:', sql.length);

// ---------- CHUNK ----------
mkdirSync('/tmp/sql-pack', { recursive: true });
const MAX = 12000;
const chunks = [];
let cur = header;
for (const s of stmts) {
  if (cur.length + s.length + 2 > MAX && cur !== header) { chunks.push(cur); cur = ''; }
  cur += (cur && !cur.endsWith('\n\n') ? '\n\n' : '') + s + '\n';
}
cur += '\n' + finale + '\n';
chunks.push(cur);
chunks.forEach((c, i) => {
  writeFileSync(`/tmp/sql-pack/chunk-${String(i + 1).padStart(2, '0')}.sql`, c);
  console.log(`chunk-${String(i + 1).padStart(2, '0')}.sql: ${c.length} caratteri`);
});
console.log('Chunk totali:', chunks.length);
