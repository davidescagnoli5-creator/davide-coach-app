// Legge i dati salute dal telefono e li riassume per giorno.
// Android: Health Connect (Oura, Garmin, Withings, Samsung, Fitbit, Xiaomi/Zepp, Renpho, Polar...).
// iOS: Apple Salute (Apple Watch, Oura, Whoop, Garmin, Withings, Renpho, Eufy...).
import { Platform } from 'react-native';

export type Day = {
  day: string;
  // sonno (giorno = data del risveglio, come fa Oura)
  sleepMin?: number; inBedMin?: number; awakeMin?: number; lightMin?: number; deepMin?: number; remMin?: number;
  sleepEff?: number; bedStart?: string; bedEnd?: string; sleepHrLow?: number; sleepHrAvg?: number;
  // attività
  stepsSrc?: string; // passi per app, es. "android:4200|com.fitbit.FitbitMobile:9100"
  steps?: number; distKm?: number; activeKcal?: number; totalKcal?: number; floors?: number; elevM?: number;
  exMin?: number; exKcal?: number; workouts?: string;
  // cuore e parametri vitali
  rhr?: number; hrv?: number; hrAvg?: number; hrMin?: number; hrMax?: number;
  spo2?: number; resp?: number; bodyTemp?: number; skinTemp?: number; vo2max?: number;
  bpSys?: number; bpDia?: number; glucose?: number;
  // corpo
  weightAt?: string; weightSrc?: string; // ora vera della pesata e app che l'ha scritta (es. com.icomon.starfit.starfit)
  weight?: number; fat?: number; water?: number; lean?: number; bone?: number; height?: number; bmr?: number;
  // alimentazione e idratazione registrate in altre app
  hydrL?: number; kcalIn?: number; protIn?: number; carbIn?: number; fatIn?: number;
  hyp?: { t0: string; s: [number, number, string][] };
};

const DAYS = 60;
// mezzanotte (ora del telefono) di n giorni fa: partendo dall'ora attuale il primo giorno risultava a metà
const dayStart = (n: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const pad = (n: number) => String(n).padStart(2, '0');
const dayOf = (t: string | Date) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const round = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const hm = (t: string | Date) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const mins = (a: string | Date, b: string | Date) => (new Date(b).getTime() - new Date(a).getTime()) / 6e4;
type Bag = Record<string, Record<string, any>>; // giorno → campo → valore
const put = (B: Bag, day: string, k: string, v: any) => { if (v == null || v === '' || v === 0 || (typeof v === 'number' && !isFinite(v))) return; (B[day] = B[day] || {})[k] = v; };
// media, minimo, massimo per giorno
function stats(rows: { day: string; v: number }[]) {
  const m: Record<string, number[]> = {};
  rows.forEach(r => { if (isFinite(r.v)) (m[r.day] = m[r.day] || []).push(r.v); });
  const out: Record<string, { avg: number; min: number; max: number }> = {};
  Object.keys(m).forEach(d => { const a = m[d]; out[d] = { avg: a.reduce((x, y) => x + y, 0) / a.length, min: Math.min(...a), max: Math.max(...a) }; });
  return out;
}

// Somme per giorno e per sorgente: si tiene la sorgente con il valore più alto,
// così telefono + anello non contano due volte gli stessi passi.
function sumMax(rows: { day: string; src: string; v: number }[]) {
  const m: Record<string, Record<string, number>> = {};
  rows.forEach(r => { (m[r.day] = m[r.day] || {})[r.src] = (m[r.day][r.src] || 0) + r.v; });
  const out: Record<string, number> = {};
  Object.keys(m).forEach(d => { out[d] = Math.max(...Object.values(m[d])); });
  return out;
}
function avg(rows: { day: string; v: number }[]) {
  const m: Record<string, number[]> = {};
  rows.forEach(r => (m[r.day] = m[r.day] || []).push(r.v));
  const out: Record<string, number> = {};
  Object.keys(m).forEach(d => { out[d] = m[d].reduce((a, b) => a + b, 0) / m[d].length; });
  return out;
}
function last(rows: { t: string; v: number }[]) {
  const out: Record<string, { t: string; v: number }> = {};
  rows.forEach(r => { const d = dayOf(r.t); if (!out[d] || out[d].t < r.t) out[d] = r; });
  const o: Record<string, number> = {};
  Object.keys(out).forEach(d => { o[d] = out[d].v; });
  return o;
}
// ora e app dell'ultima pesata di ogni giorno
function lastWeight(rows: any[]) {
  const best: Record<string, any> = {};
  rows.forEach(r => { const d = dayOf(r.time); if (!best[d] || new Date(best[d].time) < new Date(r.time)) best[d] = r; });
  const map = (f: (r: any) => any) => Object.fromEntries(Object.entries(best).map(([d, r]) => [d, f(r)]));
  return { weightAt: map(r => new Date(r.time).toISOString()), weightSrc: map(r => String(r.metadata?.dataOrigin || '').slice(0, 80)) };
}
const INT = new Set(['steps', 'sleepMin', 'inBedMin', 'awakeMin', 'lightMin', 'deepMin', 'remMin', 'sleepEff', 'sleepHrLow', 'sleepHrAvg', 'activeKcal', 'totalKcal', 'floors', 'elevM', 'exMin', 'exKcal', 'rhr', 'hrv', 'hrAvg', 'hrMin', 'hrMax', 'bpSys', 'bpDia', 'bmr', 'kcalIn', 'protIn', 'carbIn', 'fatIn']);
// Health Connect dà l'acqua corporea in kg: in Meridian "water" è la percentuale (come nei report), i kg vanno in waterKg
function waterPct(days: Day[]): Day[] {
  days.forEach((d: any) => { if (d.water != null && d.waterKg == null) { d.waterKg = d.water; if (d.weight) d.water = Math.round(d.water / d.weight * 1000) / 10; else delete d.water; } });
  return days;
}
function merge(parts: Record<string, Record<string, any>>, B: Bag = {}): Day[] {
  Object.keys(parts).forEach(k => Object.entries(parts[k] || {}).forEach(([d, v]) => put(B, d, k, v)));
  return Object.keys(B).sort().map(d => {
    const o: any = { day: d };
    Object.entries(B[d]).forEach(([k, v]) => { o[k] = typeof v === 'number' ? (/Min$/.test(k) && k !== 'exMin' ? Math.floor(v + 1e-6) : INT.has(k) ? Math.round(v) : round(v, k === 'distKm' || k === 'skinTemp' ? 2 : 1)) : v; });
    return o as Day;
  });
}

// Sonno: per ogni notte tempo a letto, sonno effettivo (senza veglia), fasi, orari. Il giorno è quello del risveglio.
type SleepSeg = { start: string; end: string; stage: number };
function sleepDays(sessions: { start: string; end: string; src: string; stages: SleepSeg[] }[], hr: { t: string; v: number }[], awake: number[], light: number[], deep: number[], rem: number[], out: number[]) {
  const B: Bag = {};
  const bySrc: Record<string, Record<string, typeof sessions>> = {};
  sessions.forEach(s => { const d = dayOf(s.end); ((bySrc[d] = bySrc[d] || {})[s.src] = bySrc[d][s.src] || []).push(s); });
  Object.entries(bySrc).forEach(([d, srcs]) => {
    // la sorgente con più tempo a letto (evita doppioni anello + telefono)
    const best = Object.values(srcs).sort((a, b) => b.reduce((x, s) => x + mins(s.start, s.end), 0) - a.reduce((x, s) => x + mins(s.start, s.end), 0))[0];
    let bed = 0, aw = 0, li = 0, de = 0, re = 0, slept = 0, st = '', en = '';
    best.forEach(s => {
      bed += mins(s.start, s.end);
      if (!st || s.start < st) st = s.start; if (!en || s.end > en) en = s.end;
      if (s.stages.length) s.stages.forEach(g => { const m = mins(g.start, g.end);
        if (awake.includes(g.stage) || out.includes(g.stage)) aw += m; else { slept += m; if (light.includes(g.stage)) li += m; else if (deep.includes(g.stage)) de += m; else if (rem.includes(g.stage)) re += m; } });
      else slept += mins(s.start, s.end);
    });
    put(B, d, 'inBedMin', bed); put(B, d, 'sleepMin', slept);
    if (aw) put(B, d, 'awakeMin', aw); if (li) put(B, d, 'lightMin', li); if (de) put(B, d, 'deepMin', de); if (re) put(B, d, 'remMin', re);
    if (bed) put(B, d, 'sleepEff', slept / bed * 100);
    put(B, d, 'bedStart', hm(st)); put(B, d, 'bedEnd', hm(en));
    // ipnogramma: fasi in ordine, minuti dall'inizio della notte (a=veglia r=REM l=leggero d=profondo s=sonno generico)
    const segs = best.flatMap(s => s.stages).sort((a, b) => a.start < b.start ? -1 : 1);
    if (segs.length) put(B, d, 'hyp', { t0: st, s: segs.map(g => [round(mins(st, g.start), 1), round(mins(g.start, g.end), 1),
      awake.includes(g.stage) || out.includes(g.stage) ? 'a' : rem.includes(g.stage) ? 'r' : deep.includes(g.stage) ? 'd' : light.includes(g.stage) ? 'l' : 's']) });
    const hs = hr.filter(h => h.t >= st && h.t <= en).map(h => h.v);
    if (hs.length) { put(B, d, 'sleepHrLow', Math.min(...hs)); put(B, d, 'sleepHrAvg', hs.reduce((x, y) => x + y, 0) / hs.length); }
  });
  return B;
}

/* ---------- Android: Health Connect ---------- */
const HC_TYPES = ['Steps', 'SleepSession', 'RestingHeartRate', 'HeartRateVariabilityRmssd', 'Weight', 'BodyFat', 'BodyWaterMass',
  'HeartRate', 'Distance', 'ActiveCaloriesBurned', 'TotalCaloriesBurned', 'FloorsClimbed', 'ElevationGained', 'ExerciseSession',
  'OxygenSaturation', 'RespiratoryRate', 'BodyTemperature', 'SkinTemperature', 'Vo2Max', 'LeanBodyMass', 'BoneMass', 'Height',
  'BasalMetabolicRate', 'BloodPressure', 'BloodGlucose', 'Hydration', 'Nutrition'] as const;
const EX: Record<number, string> = { 0: 'Allenamento', 2: 'Badminton', 5: 'Basket', 8: 'Bici', 9: 'Cyclette', 10: 'Bootcamp', 11: 'Boxe', 13: 'Calistenia', 16: 'Ballo', 25: 'Ellittica', 26: 'Corso fitness', 32: 'Golf', 33: 'Respirazione guidata', 34: 'Ginnastica', 36: 'HIIT', 37: 'Escursione', 39: 'Pattinaggio su ghiaccio', 41: 'Salto della corda', 44: 'Arti marziali', 46: 'Pagaia', 48: 'Pilates', 50: 'Racquetball', 51: 'Arrampicata', 53: 'Canottaggio', 54: 'Vogatore', 55: 'Rugby', 56: 'Corsa', 57: 'Tapis roulant', 58: 'Vela', 59: 'Sub', 60: 'Pattinaggio', 61: 'Sci', 62: 'Snowboard', 64: 'Calcio', 66: 'Squash', 68: 'Scale', 69: 'Stepper', 70: 'Forza', 71: 'Stretching', 72: 'Surf', 73: 'Nuoto in acque libere', 74: 'Nuoto in piscina', 75: 'Ping pong', 76: 'Tennis', 78: 'Pallavolo', 79: 'Camminata', 80: 'Pallanuoto', 81: 'Pesi', 83: 'Yoga' };

async function hc() { return await import('react-native-health-connect'); }
// Un tipo di dato che non risponde (o ha troppi campioni) non deve bloccare il collegamento.
const within = <T,>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>(r => setTimeout(() => r(fallback), ms))]);

async function hcReadAll(H: any, type: string, start: string, end: string) {
  const out: any[] = []; let pageToken: string | undefined;
  do {
    const r = await H.readRecords(type, { timeRangeFilter: { operator: 'between', startTime: start, endTime: end }, pageToken });
    out.push(...r.records); pageToken = r.pageToken || undefined;
  } while (pageToken);
  return out;
}

async function androidConnect(): Promise<string> {
  const H: any = await hc();
  const status = await H.getSdkStatus();
  if (status !== H.SdkAvailabilityStatus.SDK_AVAILABLE) {
    return 'Health Connect non è disponibile: installalo dal Play Store (su Android 14 e successivi è già nel telefono).';
  }
  await H.initialize();
  const perms = HC_TYPES.map(t => ({ accessType: 'read', recordType: t }));
  const base = perms.filter(p => p.recordType !== 'SkinTemperature');
  // alcune versioni di Health Connect non conoscono la temperatura cutanea: riprovo senza
  // lettura in background (Android 14+ con Health Connect recente): le pesate arrivano anche ad app chiusa
  const extra = [{ accessType: 'read', recordType: 'ReadHealthDataHistory' }, { accessType: 'read', recordType: 'BackgroundAccessPermission' }];
  // se la finestra dei permessi non restituisce risposta, si va avanti con quelli concessi
  await within(H.requestPermission([...perms, ...extra])
    .catch(() => H.requestPermission([...base, ...extra]))
    .catch(() => H.requestPermission([...base, extra[0]]))
    .catch(() => H.requestPermission(base)), 120000, null);
  return '';
}

// Totali del giorno calcolati da Health Connect: sommano telefono e orologio senza contare due volte lo stesso minuto,
// come fa la schermata di Health Connect. Una chiamata sola, quindi veloce anche con migliaia di registrazioni.
const TOTALS = [['Steps', 'steps', (r: any) => r?.COUNT_TOTAL], ['Distance', 'distKm', (r: any) => (r?.DISTANCE?.inMeters || 0) / 1000], ['FloorsClimbed', 'floors', (r: any) => r?.FLOORS_CLIMBED_TOTAL]] as const;
async function androidTotals(H: any, ok: Set<string>, days: number): Promise<Record<string, Record<string, number>>> {
  const out: Record<string, Record<string, number>> = { steps: {}, distKm: {}, floors: {} };
  await Promise.all(TOTALS.map(async ([type, key, val]) => {
    if (!ok.has(type)) return;
    const rows: any[] = await within(Promise.resolve().then(() => H.aggregateGroupByPeriod({ recordType: type,
      timeRangeFilter: { operator: 'between', startTime: dayStart(days).toISOString(), endTime: new Date().toISOString() },
      timeRangeSlicer: { period: 'DAYS', length: 1 } })).catch(() => []), 20000, [] as any[]);
    rows.forEach(b => { const d = String(b.startTime).slice(0, 10), v = Number(val(b.result)) || 0; if (v > 0) out[key][d] = v; });
  }));
  return out;
}
// il valore più alto tra i due conteggi: i passi mostrati non possono scendere rispetto a prima
const atLeast = (a: Record<string, number>, b: Record<string, number>) => { const o = { ...a }; Object.keys(b).forEach(d => { o[d] = Math.max(o[d] || 0, b[d]); }); return o; };

// Lettura veloce di passi, distanza e piani (90 giorni): arriva alla pagina prima della lettura completa, che su alcuni telefoni si ferma.
export async function readTotals(days = 90): Promise<Day[]> {
  if (Platform.OS !== 'android') return [];
  const H: any = await hc();
  if ((await H.getSdkStatus()) !== H.SdkAvailabilityStatus.SDK_AVAILABLE) return [];
  await H.initialize();
  const ok = new Set<string>((await H.getGrantedPermissions()).map((g: any) => g.recordType));
  return merge(await androidTotals(H, ok, days));
}

async function androidRead(): Promise<Day[]> {
  const H: any = await hc();
  await H.initialize();
  const granted: any[] = await H.getGrantedPermissions();
  const ok = new Set(granted.map(g => g.recordType));
  const end = new Date(), start = dayStart(DAYS);
  const s = start.toISOString(), e = end.toISOString();
  // battito: tanti campioni al minuto, bastano gli ultimi 7 giorni (serve per il sonno); ogni tipo ha al massimo 25 s
  const s7 = new Date(Date.now() - 7 * 864e5).toISOString();
  const get = async (t: string) => (ok.has(t) ? within(hcReadAll(H, t, t === 'HeartRate' ? s7 : s, e).catch(() => []), 25000, [] as any[]) : []);
  const R: Record<string, any[]> = {};
  const T = await androidTotals(H, ok as Set<string>, DAYS);
  const all = await Promise.all(HC_TYPES.map(get));
  HC_TYPES.forEach((t, i) => { R[t] = all[i]; });
  const src = (r: any) => r.metadata?.dataOrigin || 'x';
  const hr: { t: string; v: number }[] = [];
  R.HeartRate.forEach((r: any) => (r.samples || []).forEach((x: any) => hr.push({ t: x.time, v: x.beatsPerMinute })));
  const hrS = stats(hr.map(h => ({ day: dayOf(h.t), v: h.v })));
  const B = sleepDays(R.SleepSession.map((r: any) => ({ start: r.startTime, end: r.endTime, src: src(r),
    stages: (r.stages || []).map((g: any) => ({ start: g.startTime, end: g.endTime, stage: g.stage })) })), hr, [1, 7], [4], [5], [6], [3]);
  // allenamenti
  const ex: Record<string, { min: number; names: string[] }> = {};
  R.ExerciseSession.forEach((r: any) => { const d = dayOf(r.startTime), o = (ex[d] = ex[d] || { min: 0, names: [] }); const m = mins(r.startTime, r.endTime); o.min += m; o.names.push(`${r.title || EX[r.exerciseType] || 'Allenamento'} ${Math.round(m)}′`); });
  const exKcal = sumMax(R.ActiveCaloriesBurned.filter((r: any) => R.ExerciseSession.some((x: any) => r.startTime >= x.startTime && r.endTime <= x.endTime)).map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.energy?.inKilocalories || 0 })));
  const skin: Record<string, number> = {};
  R.SkinTemperature.forEach((r: any) => { const ds = (r.deltas || []).map((x: any) => x.delta?.inCelsius).filter((v: any) => v != null); if (ds.length) skin[dayOf(r.endTime)] = ds.reduce((a: number, b: number) => a + b, 0) / ds.length; });
  const nut = (k: string, unit = 'inGrams') => sumMax(R.Nutrition.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: (r[k] && r[k][unit]) || 0 })));
  const dayVal = (f: Record<string, { avg: number; min: number; max: number }>, k: 'avg' | 'min' | 'max') => Object.fromEntries(Object.entries(f).map(([d, v]) => [d, v[k]]));
  // giorni con dati arrivati dall'app Oura: il sito li tiene fuori dall'AI (termini Oura)
  const fromOura: Record<string, number> = {};
  Object.values(R).forEach((L: any[]) => (L || []).forEach((r: any) => { if (/ouraring/i.test(src(r))) { const t = r.startTime || r.time || r.endTime; if (t) fromOura[dayOf(t)] = 1; } }));
  // passi per app degli ultimi 14 giorni: si vede subito se un orologio ha smesso di scrivere in Health Connect
  const d14 = dayOf(dayStart(14)), bySrc: Record<string, Record<string, number>> = {};
  R.Steps.forEach((r: any) => { const d = dayOf(r.startTime); if (d < d14) return; const o = (bySrc[d] = bySrc[d] || {}); o[src(r)] = (o[src(r)] || 0) + (r.count || 0); });
  const stepsSrc = Object.fromEntries(Object.entries(bySrc).map(([d, o]) => [d, Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${Math.round(v)}`).join('|')]));
  return merge({
    fromOura, stepsSrc,
    steps: atLeast(T.steps, sumMax(R.Steps.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.count })))),
    distKm: atLeast(T.distKm, sumMax(R.Distance.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: (r.distance?.inMeters || 0) / 1000 })))),
    activeKcal: sumMax(R.ActiveCaloriesBurned.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.energy?.inKilocalories || 0 }))),
    totalKcal: sumMax(R.TotalCaloriesBurned.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.energy?.inKilocalories || 0 }))),
    floors: atLeast(T.floors, sumMax(R.FloorsClimbed.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.floors })))),
    elevM: sumMax(R.ElevationGained.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.elevation?.inMeters || 0 }))),
    exMin: Object.fromEntries(Object.entries(ex).map(([d, o]) => [d, o.min])),
    workouts: Object.fromEntries(Object.entries(ex).map(([d, o]) => [d, o.names.join(', ')])),
    exKcal,
    rhr: avg(R.RestingHeartRate.map((r: any) => ({ day: dayOf(r.time), v: r.beatsPerMinute }))),
    hrv: avg(R.HeartRateVariabilityRmssd.map((r: any) => ({ day: dayOf(r.time), v: r.heartRateVariabilityMillis }))),
    hrAvg: dayVal(hrS, 'avg'), hrMin: dayVal(hrS, 'min'), hrMax: dayVal(hrS, 'max'),
    spo2: avg(R.OxygenSaturation.map((r: any) => ({ day: dayOf(r.time), v: r.percentage }))),
    resp: avg(R.RespiratoryRate.map((r: any) => ({ day: dayOf(r.time), v: r.rate }))),
    bodyTemp: avg(R.BodyTemperature.map((r: any) => ({ day: dayOf(r.time), v: r.temperature?.inCelsius }))),
    skinTemp: skin,
    vo2max: last(R.Vo2Max.map((r: any) => ({ t: r.time, v: r.vo2MillilitersPerMinuteKilogram }))),
    bpSys: avg(R.BloodPressure.map((r: any) => ({ day: dayOf(r.time), v: r.systolic?.inMillimetersOfMercury }))),
    bpDia: avg(R.BloodPressure.map((r: any) => ({ day: dayOf(r.time), v: r.diastolic?.inMillimetersOfMercury }))),
    glucose: avg(R.BloodGlucose.map((r: any) => ({ day: dayOf(r.time), v: r.level?.inMilligramsPerDeciliter }))),
    ...lastWeight(R.Weight), weight: last(R.Weight.map((r: any) => ({ t: r.time, v: r.weight.inKilograms }))),
    fat: last(R.BodyFat.map((r: any) => ({ t: r.time, v: r.percentage }))),
    water: last(R.BodyWaterMass.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
    lean: last(R.LeanBodyMass.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
    bone: last(R.BoneMass.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
    height: last(R.Height.map((r: any) => ({ t: r.time, v: r.height.inMeters * 100 }))),
    bmr: last(R.BasalMetabolicRate.map((r: any) => ({ t: r.time, v: r.basalMetabolicRate?.inKilocaloriesPerDay }))),
    hydrL: sumMax(R.Hydration.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.volume?.inLiters || 0 }))),
    kcalIn: sumMax(R.Nutrition.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.energy?.inKilocalories || 0 }))),
    protIn: nut('protein'), carbIn: nut('totalCarbohydrate'), fatIn: nut('totalFat'),
  }, B);
}

/* ---------- iOS: Apple Salute ---------- */
const HK = {
  steps: 'HKQuantityTypeIdentifierStepCount',
  rhr: 'HKQuantityTypeIdentifierRestingHeartRate',
  hrv: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  hr: 'HKQuantityTypeIdentifierHeartRate',
  weight: 'HKQuantityTypeIdentifierBodyMass',
  fat: 'HKQuantityTypeIdentifierBodyFatPercentage',
  lean: 'HKQuantityTypeIdentifierLeanBodyMass',
  height: 'HKQuantityTypeIdentifierHeight',
  dist: 'HKQuantityTypeIdentifierDistanceWalkingRunning',
  active: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  basal: 'HKQuantityTypeIdentifierBasalEnergyBurned',
  floors: 'HKQuantityTypeIdentifierFlightsClimbed',
  spo2: 'HKQuantityTypeIdentifierOxygenSaturation',
  resp: 'HKQuantityTypeIdentifierRespiratoryRate',
  temp: 'HKQuantityTypeIdentifierBodyTemperature',
  wrist: 'HKQuantityTypeIdentifierAppleSleepingWristTemperature',
  vo2: 'HKQuantityTypeIdentifierVO2Max',
  sys: 'HKQuantityTypeIdentifierBloodPressureSystolic',
  dia: 'HKQuantityTypeIdentifierBloodPressureDiastolic',
  glu: 'HKQuantityTypeIdentifierBloodGlucose',
  water: 'HKQuantityTypeIdentifierDietaryWater',
  kcalIn: 'HKQuantityTypeIdentifierDietaryEnergyConsumed',
  prot: 'HKQuantityTypeIdentifierDietaryProtein',
  carb: 'HKQuantityTypeIdentifierDietaryCarbohydrates',
  fatIn: 'HKQuantityTypeIdentifierDietaryFatTotal',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
  workout: 'HKWorkoutTypeIdentifier',
} as const;

async function hk() { return await import('@kingstinct/react-native-healthkit'); }

async function iosConnect(): Promise<string> {
  const K: any = await hk();
  if (!K.isHealthDataAvailable()) return 'Apple Salute non è disponibile su questo dispositivo.';
  await K.requestAuthorization({ toRead: Object.values(HK) });
  return '';
}

async function iosRead(): Promise<Day[]> {
  const K: any = await hk();
  const filter = { date: { startDate: new Date(Date.now() - DAYS * 864e5), endDate: new Date() } };
  const q = (id: string, unit: string) => K.queryQuantitySamples(id, { filter, limit: 0, unit }).catch(() => []);
  const [steps, rhr, hrv, hrq, weight, fat, lean, height, dist, active, basal, floors, spo2, resp, temp, wrist, vo2, sys, dia, glu, water, kcalIn, prot, carb, fatIn, sleep, wk] = await Promise.all([
    q(HK.steps, 'count'), q(HK.rhr, 'count/min'), q(HK.hrv, 'ms'), q(HK.hr, 'count/min'), q(HK.weight, 'kg'), q(HK.fat, '%'), q(HK.lean, 'kg'), q(HK.height, 'cm'),
    q(HK.dist, 'km'), q(HK.active, 'kcal'), q(HK.basal, 'kcal'), q(HK.floors, 'count'), q(HK.spo2, '%'), q(HK.resp, 'count/min'), q(HK.temp, 'degC'), q(HK.wrist, 'degC'),
    q(HK.vo2, 'ml/(kg*min)'), q(HK.sys, 'mmHg'), q(HK.dia, 'mmHg'), q(HK.glu, 'mg/dL'), q(HK.water, 'L'), q(HK.kcalIn, 'kcal'), q(HK.prot, 'g'), q(HK.carb, 'g'), q(HK.fatIn, 'g'),
    K.queryCategorySamples(HK.sleep, { filter, limit: 0 }).catch(() => []),
    (K.queryWorkoutSamples ? K.queryWorkoutSamples({ filter, limit: 0 }) : Promise.resolve([])).catch(() => []),
  ]);
  const src = (r: any) => r.sourceRevision?.source?.bundleIdentifier || 'x';
  const iso = (d: any) => new Date(d).toISOString();
  const pct = (v: number) => v * (v <= 1 ? 100 : 1);
  const sumQ = (rows: any[], f = (v: number) => v) => sumMax(rows.map(r => ({ day: dayOf(r.startDate), src: src(r), v: f(r.quantity) })));
  const avgQ = (rows: any[], f = (v: number) => v) => avg(rows.map(r => ({ day: dayOf(r.startDate), v: f(r.quantity) })));
  const lastQ = (rows: any[], f = (v: number) => v) => last(rows.map(r => ({ t: iso(r.startDate), v: f(r.quantity) })));
  // Sonno: 0 = a letto, 1 = sonno, 2 = sveglio, 3 = core (leggero), 4 = profondo, 5 = REM. Una "notte" per giorno di risveglio e sorgente.
  const nights: Record<string, { start: string; end: string; src: string; stages: SleepSeg[] }> = {};
  (sleep as any[]).forEach(r => { const k = dayOf(r.endDate) + '|' + src(r), s0 = iso(r.startDate), e0 = iso(r.endDate);
    const n = (nights[k] = nights[k] || { start: s0, end: e0, src: src(r), stages: [] });
    if (s0 < n.start) n.start = s0; if (e0 > n.end) n.end = e0;
    if (Number(r.value) !== 0) n.stages.push({ start: s0, end: e0, stage: Number(r.value) }); });
  const hr = (hrq as any[]).map(r => ({ t: iso(r.startDate), v: r.quantity }));
  const hrS = stats(hr.map(h => ({ day: dayOf(h.t), v: h.v })));
  const B = sleepDays(Object.values(nights), hr, [2], [3], [4], [5], []);
  const ex: Record<string, { min: number; kcal: number; names: string[] }> = {};
  (wk as any[]).forEach(w => { const d = dayOf(w.startDate), o = (ex[d] = ex[d] || { min: 0, kcal: 0, names: [] }), m = mins(w.startDate, w.endDate); o.min += m; o.kcal += w.totalEnergyBurned?.quantity || 0; o.names.push(`Allenamento ${Math.round(m)}′`); });
  const tot: Record<string, number> = {}; const A = sumQ(active), Bs = sumQ(basal);
  Object.keys({ ...A, ...Bs }).forEach(d => { tot[d] = (A[d] || 0) + (Bs[d] || 0); });
  // temperatura del polso: come Oura, variazione rispetto alla media personale
  const W = avgQ(wrist), wv = Object.values(W), wm = wv.length ? wv.reduce((a, b) => a + b, 0) / wv.length : 0;
  const wristDelta = Object.fromEntries(Object.entries(W).map(([d, v]) => [d, v - wm]));
  const dayVal = (k: 'avg' | 'min' | 'max') => Object.fromEntries(Object.entries(hrS).map(([d, v]) => [d, v[k]]));
  return merge({
    steps: sumQ(steps), distKm: sumQ(dist), activeKcal: A, totalKcal: tot, floors: sumQ(floors),
    exMin: Object.fromEntries(Object.entries(ex).map(([d, o]) => [d, o.min])), exKcal: Object.fromEntries(Object.entries(ex).map(([d, o]) => [d, o.kcal])),
    workouts: Object.fromEntries(Object.entries(ex).map(([d, o]) => [d, o.names.join(', ')])),
    rhr: avgQ(rhr), hrv: avgQ(hrv), hrAvg: dayVal('avg'), hrMin: dayVal('min'), hrMax: dayVal('max'),
    spo2: avgQ(spo2, pct), resp: avgQ(resp), bodyTemp: avgQ(temp), skinTemp: wristDelta, vo2max: lastQ(vo2),
    bpSys: avgQ(sys), bpDia: avgQ(dia), glucose: avgQ(glu),
    weight: lastQ(weight), fat: lastQ(fat, pct), lean: lastQ(lean), height: lastQ(height),
    hydrL: sumQ(water), kcalIn: sumQ(kcalIn), protIn: sumQ(prot), carbIn: sumQ(carb), fatIn: sumQ(fatIn),
  }, B);
}

/* ---------- Android: solo misure del corpo degli ultimi giorni (sincronizzazione in background) ---------- */
const BODY_TYPES = ['Weight', 'BodyFat', 'BodyWaterMass', 'LeanBodyMass', 'BoneMass', 'BasalMetabolicRate', 'Height'] as const;
export type BodyRead = { days: Day[]; bg: boolean; granted: boolean; err?: string };
export async function readBody(days = 3): Promise<BodyRead> {
  if (Platform.OS !== 'android') return { days: [], bg: false, granted: false };
  const H: any = await hc();
  if ((await H.getSdkStatus()) !== H.SdkAvailabilityStatus.SDK_AVAILABLE) return { days: [], bg: false, granted: false };
  await H.initialize();
  const granted: any[] = await H.getGrantedPermissions();
  const ok = new Set(granted.map(g => g.recordType));
  // giorni interi: oggi e i days - 1 precedenti (partendo dall'ora attuale il primo giorno risultava a metà)
  const s = dayStart(days - 1).toISOString(), e = new Date().toISOString();
  const R: Record<string, any[]> = {};
  let err = ''; // un peso che non si riesce a leggere va detto, non scambiato per "nessuna pesata"
  const all = await Promise.all(BODY_TYPES.map(t => (ok.has(t) ? hcReadAll(H, t, s, e).catch((x: any) => { if (t === 'Weight') err = String(x?.message || x || 'lettura non riuscita').slice(0, 120); return []; }) : Promise.resolve([]))));
  BODY_TYPES.forEach((t, i) => { R[t] = all[i]; });
  const out = merge({
    ...lastWeight(R.Weight), weight: last(R.Weight.map((r: any) => ({ t: r.time, v: r.weight.inKilograms }))),
    fat: last(R.BodyFat.map((r: any) => ({ t: r.time, v: r.percentage }))),
    water: last(R.BodyWaterMass.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
    lean: last(R.LeanBodyMass.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
    bone: last(R.BoneMass.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
    height: last(R.Height.map((r: any) => ({ t: r.time, v: r.height.inMeters * 100 }))),
    bmr: last(R.BasalMetabolicRate.map((r: any) => ({ t: r.time, v: r.basalMetabolicRate?.inKilocaloriesPerDay }))),
  });
  return { days: waterPct(out), bg: ok.has('BackgroundAccessPermission'), granted: ok.has('Weight'), err };
}

export const source = Platform.OS === 'ios' ? 'Apple Salute' : 'Health Connect';
export const connect = () => (Platform.OS === 'ios' ? iosConnect() : androidConnect());
export const read = () => (Platform.OS === 'ios' ? iosRead() : androidRead().then(waterPct));
