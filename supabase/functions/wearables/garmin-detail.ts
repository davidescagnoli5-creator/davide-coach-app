// Dettaglio di ogni attività Garmin (Davide 24/12): dal riassunto (activities), dai campioni secondo per secondo
// (activityDetails) e dal file originale dell'orologio (activityFiles, formato FIT) ricava una scheda leggera per la tabella
// activity_details. Funzioni pure, senza rete. Un dato che Garmin non manda resta assente: qui non si stima niente.
// Privacy: del percorso GPS si salva solo la forma (metri dal punto di partenza), mai le coordinate.

type Any = any;
const num = (v: Any) => { const n = typeof v === 'number' ? v : v == null || v === '' ? NaN : +v; return isFinite(n) ? n : null; };
const rd = (v: Any, d = 0) => { const n = num(v); if (n == null) return null; const k = 10 ** d; return Math.round(n * k) / k; };
const clean = (o: Any) => { const r: Any = {}; for (const k of Object.keys(o)) { const v = o[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue; r[k] = v; } return r; };
export const garminActId = (a: Any) => String(a.activityId || String(a.summaryId || '').replace(/-(detail|file)$/i, '') || '');

/* ---------- riassunto ---------- */
export function garminSummary(a: Any) {
  return clean({
    type: a.activityType, name: a.activityName, desc: a.activityDescription, device: a.deviceName, off: num(a.startTimeOffsetInSeconds),
    dur: num(a.durationInSeconds), dist: rd(a.distanceInMeters, 1), kcal: rd(a.activeKilocalories),
    hrAvg: rd(a.averageHeartRateInBeatsPerMinute), hrMax: rd(a.maxHeartRateInBeatsPerMinute),
    spdAvg: rd(a.averageSpeedInMetersPerSecond, 3), spdMax: rd(a.maxSpeedInMetersPerSecond, 3),
    runCad: rd(a.averageRunCadenceInStepsPerMinute), runCadMax: rd(a.maxRunCadenceInStepsPerMinute),
    bikeCad: rd(a.averageBikeCadenceInRoundsPerMinute), bikeCadMax: rd(a.maxBikeCadenceInRoundsPerMinute),
    swimCad: rd(a.averageSwimCadenceInStrokesPerMinute), lengths: num(a.numberOfActiveLengths), pushes: num(a.pushes),
    pushCad: rd(a.averagePushCadenceInPushesPerMinute), steps: num(a.steps),
    up: rd(a.totalElevationGainInMeters), down: rd(a.totalElevationLossInMeters), manual: a.manual === true ? true : null,
    parent: a.parentSummaryId ? String(a.parentSummaryId) : null, isParent: a.isParent === true ? true : null
  });
}

/* ---------- campioni -> grafici, parziali, frequenze ---------- */
// campione: t (secondi UTC), timer (secondi di attività, senza pause), hr, spd (m/s), pw, cad, alt, tmp, dist (m), lat, lon,
// resp (atti/min), vo (oscillazione verticale mm), gct (contatto al suolo ms), stp (passo mm), bat (batteria e-bike %)
const CH: Record<string, number> = { hr: 0, spd: 2, pw: 0, cad: 0, alt: 1, tmp: 0, resp: 1, vo: 1, gct: 0, stp: 0, bat: 0 };
const POINTS = 240;
class Agg { // medie pesate sul tempo
  s: Record<string, number> = {}; w: Record<string, number> = {}; max: Record<string, number> = {}; min: Record<string, number> = {};
  add(p: Any, dt: number) { for (const k in CH) { const v = p[k]; if (v == null) continue; const d = dt || 1e-6; this.s[k] = (this.s[k] || 0) + v * d; this.w[k] = (this.w[k] || 0) + d;
    if (!(this.max[k] >= v)) this.max[k] = v; if (!(this.min[k] <= v)) this.min[k] = v; } }
  avg(k: string, d = CH[k]) { return this.w[k] ? rd(this.s[k] / this.w[k], d) : null; }
}
class Climb { up = 0; down = 0; ref: number | null = null; add(a: Any) { if (a == null) return; if (this.ref == null) { this.ref = a; return; } const d = a - this.ref; if (Math.abs(d) >= 2) { if (d > 0) this.up += d; else this.down -= d; this.ref = a; } } }
const stretch = (g: Agg, c: Climb, sec: number, m: number) => clean({ s: Math.round(sec), m: Math.round(m), hr: g.avg('hr'), hrMax: rd(g.max.hr), pw: g.avg('pw'), cad: g.avg('cad'), up: g.w.alt ? Math.round(c.up) : null, down: g.w.alt ? Math.round(c.down) : null });

export function digest(samples: Any[], lapStarts: number[], kind = '') {
  const P = samples.filter(p => p && p.t != null).sort((a, b) => a.t - b.t); if (P.length < 2) return {};
  const t0 = P[0].t, all = new Agg(), hist: Record<string, number> = {};
  // tempo di attività: quello di Garmin se c'è, altrimenti il tempo tra i campioni (un buco oltre 60 s è una pausa)
  let el = 0; const T: number[] = [0], DT: number[] = [0];
  for (let i = 1; i < P.length; i++) { const raw = P[i].t - P[i - 1].t; const dt = P[i].timer != null && P[i - 1].timer != null ? Math.max(0, P[i].timer - P[i - 1].timer) : raw > 60 ? 0 : raw; el += dt; T.push(el); DT.push(dt); }
  P.forEach((p, i) => { all.add(p, DT[i]); if (p.hr != null && DT[i]) { const k = String(Math.round(p.hr)); hist[k] = (hist[k] || 0) + DT[i]; } });
  const D0 = P.find(p => p.dist != null)?.dist || 0; let ld = 0; const D = P.map(p => ld = p.dist != null ? Math.max(ld, p.dist - D0) : ld); const total = ld;
  // grafici: al massimo 240 punti, media di ogni tratto
  const n = Math.min(POINTS, P.length), ser: Any = { t: [], d: total ? [] : null }, use = Object.keys(CH).filter(k => all.w[k] && (all.max[k] !== 0 || k === 'alt' || k === 'tmp')), track: number[][] = [];
  use.forEach(k => ser[k] = []);
  const org = P.find(p => p.lat != null && p.lon != null), kx = org ? 111320 * Math.cos(org.lat * Math.PI / 180) : 0;
  for (let b = 0; b < n; b++) { const i0 = Math.floor(b * P.length / n), i1 = Math.max(i0 + 1, Math.floor((b + 1) * P.length / n)), g = new Agg(); for (let i = i0; i < i1; i++) g.add(P[i], 1);
    ser.t.push(Math.round(T[i1 - 1])); if (ser.d) ser.d.push(Math.round(D[i1 - 1])); use.forEach(k => ser[k].push(g.avg(k)));
    if (org) { const q = P.slice(i0, i1).find(p => p.lat != null && p.lon != null); if (q) track.push([Math.round((q.lon - org.lon) * kx), Math.round((q.lat - org.lat) * 111320)]); } }
  // parziali per distanza: 100 m nel nuoto, 5 km in bici oltre i 10 km, 1 km per il resto
  const unit = /SWIM/i.test(kind) ? 100 : /BIK|CYCL/i.test(kind) && total >= 1e4 ? 5000 : 1000, splits: Any[] = [];
  if (total >= unit) { let g = new Agg(), c = new Climb(), ts = 0, ds = 0, next = unit;
    for (let i = 1; i < P.length; i++) { g.add(P[i], DT[i]); c.add(P[i].alt);
      while (D[i] >= next && splits.length < 300) { const span = D[i] - D[i - 1], f = span > 0 ? (next - D[i - 1]) / span : 1, te = T[i - 1] + (T[i] - T[i - 1]) * Math.min(1, Math.max(0, f)); splits.push(stretch(g, c, te - ts, next - ds)); ts = te; ds = next; next += unit; g = new Agg(); g.add(P[i], DT[i]); const r = c.ref; c = new Climb(); c.ref = r; } }
    if (D[P.length - 1] - ds >= unit * 0.05 && splits.length < 300) splits.push(stretch(g, c, el - ts, D[P.length - 1] - ds)); }
  // giri segnati sull'orologio
  const L = lapStarts.filter(x => x != null).sort((a, b) => a - b), laps: Any[] = [];
  if (L.length > 1 && L.length <= 300) L.forEach((s, k) => { const e = k + 1 < L.length ? L[k + 1] : Infinity, g = new Agg(), c = new Climb(); let sec = 0, a = -1, z = -1;
    P.forEach((p, i) => { if (p.t < s || p.t >= e) return; if (a < 0) a = Math.max(0, i - 1); z = i; sec += DT[i]; g.add(p, DT[i]); c.add(p.alt); }); if (z >= 0) laps.push(stretch(g, c, sec, D[z] - D[a])); });
  // potenza normalizzata: media mobile 30 s, quarta potenza
  let np = null; if (all.w.pw && el >= 60) { const S: number[] = []; for (let i = 1; i < P.length; i++) for (let k = 0; k < Math.min(60, Math.round(DT[i])); k++) S.push(P[i].pw || 0);
    if (S.length > 30) { let w = 0, q = 0, m = 0; for (let i = 0; i < S.length; i++) { w += S[i]; if (i >= 30) w -= S[i - 30]; if (i >= 29) { q += (w / 30) ** 4; m++; } } np = Math.round((q / m) ** 0.25); } }
  const last = P[P.length - 1];
  return clean({
    elapsed: Math.round(last.t - t0), timer: Math.round(el), moving: num(last.moving), dist: total ? Math.round(total) : null,
    hrAvg: all.avg('hr'), hrMax: rd(all.max.hr), hrMin: rd(all.min.hr), pwAvg: all.avg('pw'), pwMax: rd(all.max.pw), np: np && all.max.pw ? np : null,
    altMin: rd(all.min.alt), altMax: rd(all.max.alt), tmpAvg: all.avg('tmp'), tmpMin: rd(all.min.tmp), tmpMax: rd(all.max.tmp),
    cadAvg: all.max.cad ? all.avg('cad') : null, cadMax: all.max.cad ? rd(all.max.cad) : null, respAvg: all.avg('resp'), respMax: rd(all.max.resp, 1),
    hist: Object.keys(hist).length ? Object.fromEntries(Object.entries(hist).map(([k, v]) => [k, Math.round(v)])) : null,
    unit: splits.length ? unit : null, splits, laps, series: clean(ser), track: track.length > 5 ? track : null
  });
}

/* ---------- activityDetails ---------- */
export function garminDetail(x: Any) {
  const s = x.summary || x; const S = (x.samples || []).map((p: Any) => ({ t: num(p.startTimeInSeconds), timer: num(p.timerDurationInSeconds), moving: num(p.movingDurationInSeconds), hr: num(p.heartRate) || null, spd: num(p.speedMetersPerSecond), pw: num(p.powerInWatts),
    cad: num(p.stepsPerMinute) ?? num(p.bikeCadenceInRPM) ?? num(p.swimCadenceInStrokesPerMinute) ?? num(p.directWheelchairCadence), alt: num(p.elevationInMeters), tmp: num(p.airTemperatureCelcius ?? p.airTemperatureCelsius), dist: num(p.totalDistanceInMeters), lat: num(p.latitudeInDegree), lon: num(p.longitudeInDegree) }));
  return digest(S, (x.laps || []).map((l: Any) => num(l.startTimeInSeconds) as number), String(s.activityType || ''));
}

/* ---------- file FIT ---------- */
const FIT0 = 631065600; // 31/12/1989 UTC
const BT: Record<number, [number, (v: DataView, o: number, le: boolean) => number, number]> = { // tipo base -> byte, lettura, valore "assente"
  0x00: [1, (v, o) => v.getUint8(o), 255], 0x01: [1, (v, o) => v.getInt8(o), 127], 0x02: [1, (v, o) => v.getUint8(o), 255], 0x83: [2, (v, o, l) => v.getInt16(o, l), 32767], 0x84: [2, (v, o, l) => v.getUint16(o, l), 65535],
  0x85: [4, (v, o, l) => v.getInt32(o, l), 2147483647], 0x86: [4, (v, o, l) => v.getUint32(o, l), 4294967295], 0x88: [4, (v, o, l) => v.getFloat32(o, l), NaN], 0x89: [8, (v, o, l) => v.getFloat64(o, l), NaN],
  0x0A: [1, (v, o) => v.getUint8(o), 0], 0x8B: [2, (v, o, l) => v.getUint16(o, l), 0], 0x8C: [4, (v, o, l) => v.getUint32(o, l), 0], 0x0D: [1, (v, o) => v.getUint8(o), 255]
};
const WANT = new Set([18, 19, 20, 216, 225]); // session, lap, record, time_in_zone, set
export function parseFit(buf: ArrayBuffer) {
  const v = new DataView(buf), out: Record<number, Any[]> = { 18: [], 19: [], 20: [], 216: [], 225: [] };
  if (buf.byteLength < 14 || v.getUint32(8, false) !== 0x2E464954) throw new Error('file FIT non valido'); // ".FIT"
  let o = v.getUint8(0); const end = Math.min(buf.byteLength, o + v.getUint32(4, true)), defs: Record<number, Any> = {}; let ts = 0;
  try { while (o < end) { const h = v.getUint8(o++);
    if (!(h & 0x80) && (h & 0x40)) { o++; const le = v.getUint8(o++) === 0, g = v.getUint16(o, le); o += 2; const n = v.getUint8(o++), F: number[][] = []; for (let i = 0; i < n; i++, o += 3) F.push([v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2)]);
      let dev = 0; if (h & 0x20) { const k = v.getUint8(o++); for (let i = 0; i < k; i++, o += 3) dev += v.getUint8(o + 1); } defs[h & 15] = { le, g, F, dev }; continue; }
    const comp = (h & 0x80) !== 0, d = defs[comp ? (h >> 5) & 3 : h & 15]; if (!d) break; const m: Any = {}, want = WANT.has(d.g);
    for (const [f, size, bt] of d.F) { const B = BT[bt]; if (B && (want || f === 253)) { const a: Any[] = []; for (let k = 0; k + B[0] <= size; k += B[0]) { const x = B[1](v, o + k, d.le); a.push(x === B[2] || Number.isNaN(x) ? null : x); } if (a.some(x => x != null)) m[f] = a.length === 1 ? a[0] : a; } o += size; }
    o += d.dev;
    if (m[253] != null) ts = m[253]; else if (comp) { const of = h & 31; ts = ts - (ts % 32) + of + (of < ts % 32 ? 32 : 0); m[253] = ts; }
    if (want) out[d.g].push(m);
  } } catch (e) { if (!(e instanceof RangeError)) throw e; /* file troncato: tengo quanto letto */ }
  return out;
}
const SETS = ['Panca', 'Polpacci', 'Cardio', 'Trasporto', 'Chop', 'Core', 'Crunch', 'Curl', 'Stacco', 'Croci', 'Hip raise', 'Stabilità anche', 'Swing', 'Iperestensioni', 'Alzate laterali', 'Leg curl', 'Leg raise', 'Affondi', 'Olimpici', 'Plank', 'Pliometria', 'Trazioni', 'Piegamenti', 'Rematore', 'Spinte spalle', 'Stabilità spalle', 'Scrollate', 'Sit-up', 'Squat', 'Total body', 'Tricipiti', 'Riscaldamento'];
export function fitDetail(buf: ArrayBuffer) {
  const M = parseFit(buf), S = M[18].slice().sort((a, b) => (b[8] || 0) - (a[8] || 0))[0] || {}; const one = (x: Any) => Array.isArray(x) ? x[0] : x, sc = (x: Any, k: number, d = 1) => one(x) == null ? null : rd(one(x) / k, d);
  const sport = one(S[5]), foot = [1, 11, 17].includes(sport), cadK = foot ? 2 : 1, kind = sport === 5 ? 'SWIM' : sport === 2 || sport === 21 ? 'BIKING' : '';
  const alt = (e: Any, a: Any) => one(e) != null ? one(e) / 5 - 500 : one(a) != null ? one(a) / 5 - 500 : null, spd = (e: Any, a: Any) => one(e) != null ? one(e) / 1000 : one(a) != null ? one(a) / 1000 : null;
  const cad = (c: Any, f: Any) => one(c) == null ? null : rd((one(c) + (one(f) || 0) / 128) * cadK);
  const recs = M[20].filter(r => r[253] != null).map(r => ({ t: r[253] + FIT0, hr: one(r[3]) || null, spd: spd(r[73], r[6]), pw: one(r[7]), cad: cad(r[4], r[53]), alt: alt(r[78], r[2]), tmp: one(r[13]), dist: one(r[5]) == null ? null : one(r[5]) / 100,
    lat: one(r[0]) == null ? null : one(r[0]) * 180 / 2 ** 31, lon: one(r[1]) == null ? null : one(r[1]) * 180 / 2 ** 31, resp: one(r[108]) != null ? one(r[108]) / 100 : one(r[99]), vo: sc(r[39], 10), gct: sc(r[41], 10), stp: sc(r[85], 10), bat: one(r[118]) }));
  const g = digest(recs, [], kind) as Any;
  // giri: valori calcolati dall'orologio
  const laps = M[19].length > 1 ? M[19].slice(0, 300).map(l => clean({ s: sc(l[8] ?? l[7], 1000, 0), m: sc(l[9], 100, 0), hr: one(l[15]), hrMax: one(l[16]), pw: one(l[19]), np: one(l[33]), cad: cad(l[17], l[80]), up: one(l[21]), down: one(l[22]), kcal: one(l[11]), swolf: one(l[73]) })) : [];
  // zone: quelle impostate sull'orologio, riferite a tutta la sessione (reference_mesg 18), altrimenti la somma dei giri
  const Z = M[216], zs = Z.filter(z => one(z[0]) === 18), zz = zs.length ? zs : Z.filter(z => one(z[0]) === 19), arr = (x: Any) => x == null ? [] : Array.isArray(x) ? x : [x];
  const sum = (f: number) => { const r: number[] = []; zz.forEach(z => arr(z[f]).forEach((x, i) => r[i] = (r[i] || 0) + (x || 0) / 1000)); return r.map(x => Math.round(x)); }, z0 = zz[0] || {};
  const hz = sum(2), pz = sum(5), sets = M[225].filter(s => one(s[5]) === 1).slice(0, 200).map((s, i) => { const k = M[225].indexOf(s), nx = M[225][k + 1]; return clean({ n: i + 1, ex: SETS[one(s[7])] || null, s: sc(s[0], 1000, 0), reps: one(s[3]), kg: sc(s[4], 16), rest: nx && one(nx[5]) === 0 ? sc(nx[0], 1000, 0) : null }); });
  return clean({ ...g, laps, sets, start: one(S[2]) != null ? one(S[2]) + FIT0 : recs.length ? recs[0].t : null,
    timer: sc(S[8], 1000, 0) ?? g.timer, elapsed: sc(S[7], 1000, 0) ?? g.elapsed, moving: sc(S[59], 1000, 0), dist: sc(S[9], 100, 0) ?? g.dist, kcal: one(S[11]), kcalRest: one(S[196]),
    hrAvg: one(S[16]) ?? g.hrAvg, hrMax: one(S[17]) ?? g.hrMax, hrMin: one(S[64]) ?? g.hrMin, spdAvg: rd(spd(S[124], S[14]), 3), spdMax: rd(spd(S[125], S[15]), 3), cadAvg: cad(S[18], S[92]) ?? g.cadAvg, cadMax: cad(S[19], S[93]) ?? g.cadMax,
    pwAvg: one(S[20]) ?? g.pwAvg, pwMax: one(S[21]) ?? g.pwMax, np: one(S[34]) ?? g.np, tss: sc(S[35], 10), ifa: sc(S[36], 1000, 2), ftp: one(z0[15]) ?? one(S[45]), work: sc(S[48], 1000, 0),
    up: one(S[22]), down: one(S[23]), altMin: rd(alt(S[127], S[71])) ?? g.altMin, altMax: rd(alt(S[128], S[50])) ?? g.altMax, tmpAvg: one(S[57]) ?? g.tmpAvg, tmpMin: one(S[150]) ?? g.tmpMin, tmpMax: one(S[58]) ?? g.tmpMax,
    teAer: sc(S[24], 10), teAna: sc(S[137], 10), load: sc(S[168], 65536, 0), respAvg: sc(S[169], 100) ?? one(S[147]) ?? g.respAvg, respMax: sc(S[170], 100) ?? one(S[148]) ?? g.respMax, respMin: sc(S[180], 100) ?? one(S[149]),
    vo: sc(S[89], 10), gct: sc(S[91], 10, 0), vr: sc(S[132], 100), stp: sc(S[134], 10, 0), pool: sc(S[44], 100), lengths: one(S[47]) || null, swolf: one(S[80]), strokes: one(S[85]), grit: rd(S[181], 1), flow: rd(S[182], 1), jumps: one(S[183]),
    spo2: one(S[194]), stress: one(S[195]), rmssd: one(S[198]), hz: hz.some(x => x) ? hz : null, hzB: arr(z0[6]), pz: pz.some(x => x) ? pz : null, pzB: arr(z0[9]), hrTop: one(z0[11]), hrLthr: one(z0[13]), hrRest: one(z0[12]) });
}
