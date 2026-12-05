// Legge i dati salute dal telefono e li riassume per giorno.
// Android: Health Connect (Oura, Garmin, Withings, Samsung, Fitbit, Xiaomi/Zepp, Renpho, Polar...).
// iOS: Apple Salute (Apple Watch, Oura, Whoop, Garmin, Withings, Renpho, Eufy...).
import { Platform } from 'react-native';

export type Day = {
  day: string; steps?: number; sleepMin?: number; rhr?: number; hrv?: number;
  weight?: number; fat?: number; water?: number;
};

const DAYS = 60;
const pad = (n: number) => String(n).padStart(2, '0');
const dayOf = (t: string | Date) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const round = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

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
function merge(parts: Record<keyof Omit<Day, 'day'>, Record<string, number>>): Day[] {
  const days: Record<string, Day> = {};
  (Object.keys(parts) as (keyof Omit<Day, 'day'>)[]).forEach(k => {
    Object.entries(parts[k] || {}).forEach(([d, v]) => {
      if (v == null || isNaN(v)) return;
      const o = (days[d] = days[d] || { day: d });
      o[k] = k === 'steps' || k === 'sleepMin' || k === 'rhr' || k === 'hrv' ? Math.round(v) : round(v);
    });
  });
  return Object.values(days).sort((a, b) => (a.day < b.day ? -1 : 1));
}

/* ---------- Android: Health Connect ---------- */
const HC_TYPES = ['Steps', 'SleepSession', 'RestingHeartRate', 'HeartRateVariabilityRmssd', 'Weight', 'BodyFat', 'BodyWaterMass'] as const;

async function hc() { return await import('react-native-health-connect'); }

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
  await H.requestPermission([...perms, { accessType: 'read', recordType: 'ReadHealthDataHistory' }]).catch(() => H.requestPermission(perms));
  return '';
}

async function androidRead(): Promise<Day[]> {
  const H: any = await hc();
  await H.initialize();
  const granted: any[] = await H.getGrantedPermissions();
  const ok = new Set(granted.map(g => g.recordType));
  const end = new Date(), start = new Date(Date.now() - DAYS * 864e5);
  const s = start.toISOString(), e = end.toISOString();
  const get = async (t: string) => (ok.has(t) ? hcReadAll(H, t, s, e).catch(() => []) : []);
  const [steps, sleep, rhr, hrv, weight, fat, water] = await Promise.all(HC_TYPES.map(get));
  const src = (r: any) => r.metadata?.dataOrigin || 'x';
  return merge({
    steps: sumMax(steps.map((r: any) => ({ day: dayOf(r.startTime), src: src(r), v: r.count }))),
    sleepMin: sumMax(sleep.map((r: any) => ({ day: dayOf(r.endTime), src: src(r), v: (new Date(r.endTime).getTime() - new Date(r.startTime).getTime()) / 6e4 }))),
    rhr: avg(rhr.map((r: any) => ({ day: dayOf(r.time), v: r.beatsPerMinute }))),
    hrv: avg(hrv.map((r: any) => ({ day: dayOf(r.time), v: r.heartRateVariabilityMillis }))),
    weight: last(weight.map((r: any) => ({ t: r.time, v: r.weight.inKilograms }))),
    fat: last(fat.map((r: any) => ({ t: r.time, v: r.percentage }))),
    water: last(water.map((r: any) => ({ t: r.time, v: r.mass.inKilograms }))),
  } as any);
}

/* ---------- iOS: Apple Salute ---------- */
const HK = {
  steps: 'HKQuantityTypeIdentifierStepCount',
  rhr: 'HKQuantityTypeIdentifierRestingHeartRate',
  hrv: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  weight: 'HKQuantityTypeIdentifierBodyMass',
  fat: 'HKQuantityTypeIdentifierBodyFatPercentage',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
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
  const [steps, rhr, hrv, weight, fat, sleep] = await Promise.all([
    q(HK.steps, 'count'), q(HK.rhr, 'count/min'), q(HK.hrv, 'ms'), q(HK.weight, 'kg'), q(HK.fat, '%'),
    K.queryCategorySamples(HK.sleep, { filter, limit: 0 }).catch(() => []),
  ]);
  const src = (r: any) => r.sourceRevision?.source?.bundleIdentifier || 'x';
  const iso = (d: any) => new Date(d).toISOString();
  // Sonno: valori 1 (asleep), 3 core, 4 deep, 5 REM. 0 = in letto, 2 = sveglio: esclusi.
  const asleep = (sleep as any[]).filter(r => [1, 3, 4, 5].includes(Number(r.value)));
  return merge({
    steps: sumMax((steps as any[]).map(r => ({ day: dayOf(r.startDate), src: src(r), v: r.quantity }))),
    sleepMin: sumMax(asleep.map(r => ({ day: dayOf(r.endDate), src: src(r), v: (new Date(r.endDate).getTime() - new Date(r.startDate).getTime()) / 6e4 }))),
    rhr: avg((rhr as any[]).map(r => ({ day: dayOf(r.startDate), v: r.quantity }))),
    hrv: avg((hrv as any[]).map(r => ({ day: dayOf(r.startDate), v: r.quantity }))),
    weight: last((weight as any[]).map(r => ({ t: iso(r.startDate), v: r.quantity }))),
    fat: last((fat as any[]).map(r => ({ t: iso(r.startDate), v: r.quantity * (r.quantity <= 1 ? 100 : 1) }))),
    water: {},
  } as any);
}

export const source = Platform.OS === 'ios' ? 'Apple Salute' : 'Health Connect';
export const connect = () => (Platform.OS === 'ios' ? iosConnect() : androidConnect());
export const read = () => (Platform.OS === 'ios' ? iosRead() : androidRead());
