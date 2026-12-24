/* GENERATO da tools/build-fitread.sh (sorgente: supabase/functions/wearables/garmin-detail.ts). Non modificare a mano. */
var FITREAD = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: !0, configurable: !0, writable: !0, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: !0 });
  }, __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key != "symbol" ? key + "" : key, value);

  // supabase/functions/wearables/garmin-detail.ts
  var garmin_detail_exports = {};
  __export(garmin_detail_exports, {
    digest: () => digest,
    fitDetail: () => fitDetail,
    garminActId: () => garminActId,
    garminDetail: () => garminDetail,
    garminSummary: () => garminSummary,
    parseFit: () => parseFit
  });
  var num = (v) => {
    let n = typeof v == "number" ? v : v == null || v === "" ? NaN : +v;
    return isFinite(n) ? n : null;
  }, rd = (v, d = 0) => {
    let n = num(v);
    if (n == null) return null;
    let k = 10 ** d;
    return Math.round(n * k) / k;
  }, clean = (o) => {
    let r = {};
    for (let k of Object.keys(o)) {
      let v = o[k];
      v == null || v === "" || Array.isArray(v) && !v.length || (r[k] = v);
    }
    return r;
  }, garminActId = (a) => String(a.activityId || String(a.summaryId || "").replace(/-(detail|file)$/i, "") || "");
  function garminSummary(a) {
    return clean({
      type: a.activityType,
      name: a.activityName,
      desc: a.activityDescription,
      device: a.deviceName,
      off: num(a.startTimeOffsetInSeconds),
      dur: num(a.durationInSeconds),
      dist: rd(a.distanceInMeters, 1),
      kcal: rd(a.activeKilocalories),
      hrAvg: rd(a.averageHeartRateInBeatsPerMinute),
      hrMax: rd(a.maxHeartRateInBeatsPerMinute),
      spdAvg: rd(a.averageSpeedInMetersPerSecond, 3),
      spdMax: rd(a.maxSpeedInMetersPerSecond, 3),
      runCad: rd(a.averageRunCadenceInStepsPerMinute),
      runCadMax: rd(a.maxRunCadenceInStepsPerMinute),
      bikeCad: rd(a.averageBikeCadenceInRoundsPerMinute),
      bikeCadMax: rd(a.maxBikeCadenceInRoundsPerMinute),
      swimCad: rd(a.averageSwimCadenceInStrokesPerMinute),
      lengths: num(a.numberOfActiveLengths),
      pushes: num(a.pushes),
      pushCad: rd(a.averagePushCadenceInPushesPerMinute),
      steps: num(a.steps),
      up: rd(a.totalElevationGainInMeters),
      down: rd(a.totalElevationLossInMeters),
      manual: a.manual === !0 ? !0 : null,
      parent: a.parentSummaryId ? String(a.parentSummaryId) : null,
      isParent: a.isParent === !0 ? !0 : null
    });
  }
  var CH = { hr: 0, spd: 2, pw: 0, cad: 0, alt: 1, tmp: 0, resp: 1, vo: 1, gct: 0, stp: 0, bat: 0 }, POINTS = 240, Agg = class {
    constructor() {
      // medie pesate sul tempo
      __publicField(this, "s", {});
      __publicField(this, "w", {});
      __publicField(this, "max", {});
      __publicField(this, "min", {});
    }
    add(p, dt) {
      for (let k in CH) {
        let v = p[k];
        if (v == null) continue;
        let d = dt || 1e-6;
        this.s[k] = (this.s[k] || 0) + v * d, this.w[k] = (this.w[k] || 0) + d, this.max[k] >= v || (this.max[k] = v), this.min[k] <= v || (this.min[k] = v);
      }
    }
    avg(k, d = CH[k]) {
      return this.w[k] ? rd(this.s[k] / this.w[k], d) : null;
    }
  }, Climb = class {
    constructor() {
      __publicField(this, "up", 0);
      __publicField(this, "down", 0);
      __publicField(this, "ref", null);
    }
    add(a) {
      if (a == null) return;
      if (this.ref == null) {
        this.ref = a;
        return;
      }
      let d = a - this.ref;
      Math.abs(d) >= 2 && (d > 0 ? this.up += d : this.down -= d, this.ref = a);
    }
  }, stretch = (g, c, sec, m) => clean({ s: Math.round(sec), m: Math.round(m), hr: g.avg("hr"), hrMax: rd(g.max.hr), pw: g.avg("pw"), cad: g.avg("cad"), up: g.w.alt ? Math.round(c.up) : null, down: g.w.alt ? Math.round(c.down) : null });
  function digest(samples, lapStarts, kind = "") {
    let P = samples.filter((p) => p && p.t != null).sort((a, b) => a.t - b.t);
    if (P.length < 2) return {};
    let t0 = P[0].t, all = new Agg(), hist = {}, el = 0, T = [0], DT = [0];
    for (let i = 1; i < P.length; i++) {
      let raw = P[i].t - P[i - 1].t, dt = P[i].timer != null && P[i - 1].timer != null ? Math.max(0, P[i].timer - P[i - 1].timer) : raw > 60 ? 0 : raw;
      el += dt, T.push(el), DT.push(dt);
    }
    P.forEach((p, i) => {
      if (all.add(p, DT[i]), p.hr != null && DT[i]) {
        let k = String(Math.round(p.hr));
        hist[k] = (hist[k] || 0) + DT[i];
      }
    });
    let D0 = P.find((p) => p.dist != null)?.dist || 0, ld = 0, D = P.map((p) => ld = p.dist != null ? Math.max(ld, p.dist - D0) : ld), total = ld, n = Math.min(POINTS, P.length), ser = { t: [], d: total ? [] : null }, use = Object.keys(CH).filter((k) => all.w[k] && (all.max[k] !== 0 || k === "alt" || k === "tmp")), track = [];
    use.forEach((k) => ser[k] = []);
    let org = P.find((p) => p.lat != null && p.lon != null), kx = org ? 111320 * Math.cos(org.lat * Math.PI / 180) : 0;
    for (let b = 0; b < n; b++) {
      let i0 = Math.floor(b * P.length / n), i1 = Math.max(i0 + 1, Math.floor((b + 1) * P.length / n)), g = new Agg();
      for (let i = i0; i < i1; i++) g.add(P[i], 1);
      if (ser.t.push(Math.round(T[i1 - 1])), ser.d && ser.d.push(Math.round(D[i1 - 1])), use.forEach((k) => ser[k].push(g.avg(k))), org) {
        let q = P.slice(i0, i1).find((p) => p.lat != null && p.lon != null);
        q && track.push([Math.round((q.lon - org.lon) * kx), Math.round((q.lat - org.lat) * 111320)]);
      }
    }
    let unit = /SWIM/i.test(kind) ? 100 : /BIK|CYCL/i.test(kind) && total >= 1e4 ? 5e3 : 1e3, splits = [];
    if (total >= unit) {
      let g = new Agg(), c = new Climb(), ts = 0, ds = 0, next = unit;
      for (let i = 1; i < P.length; i++)
        for (g.add(P[i], DT[i]), c.add(P[i].alt); D[i] >= next && splits.length < 300; ) {
          let span = D[i] - D[i - 1], f = span > 0 ? (next - D[i - 1]) / span : 1, te = T[i - 1] + (T[i] - T[i - 1]) * Math.min(1, Math.max(0, f));
          splits.push(stretch(g, c, te - ts, next - ds)), ts = te, ds = next, next += unit, g = new Agg(), g.add(P[i], DT[i]);
          let r = c.ref;
          c = new Climb(), c.ref = r;
        }
      D[P.length - 1] - ds >= unit * 0.05 && splits.length < 300 && splits.push(stretch(g, c, el - ts, D[P.length - 1] - ds));
    }
    let L = lapStarts.filter((x) => x != null).sort((a, b) => a - b), laps = [];
    L.length > 1 && L.length <= 300 && L.forEach((s, k) => {
      let e = k + 1 < L.length ? L[k + 1] : 1 / 0, g = new Agg(), c = new Climb(), sec = 0, a = -1, z = -1;
      P.forEach((p, i) => {
        p.t < s || p.t >= e || (a < 0 && (a = Math.max(0, i - 1)), z = i, sec += DT[i], g.add(p, DT[i]), c.add(p.alt));
      }), z >= 0 && laps.push(stretch(g, c, sec, D[z] - D[a]));
    });
    let np = null;
    if (all.w.pw && el >= 60) {
      let S = [];
      for (let i = 1; i < P.length; i++) for (let k = 0; k < Math.min(60, Math.round(DT[i])); k++) S.push(P[i].pw || 0);
      if (S.length > 30) {
        let w = 0, q = 0, m = 0;
        for (let i = 0; i < S.length; i++)
          w += S[i], i >= 30 && (w -= S[i - 30]), i >= 29 && (q += (w / 30) ** 4, m++);
        np = Math.round((q / m) ** 0.25);
      }
    }
    let last = P[P.length - 1];
    return clean({
      elapsed: Math.round(last.t - t0),
      timer: Math.round(el),
      moving: num(last.moving),
      dist: total ? Math.round(total) : null,
      hrAvg: all.avg("hr"),
      hrMax: rd(all.max.hr),
      hrMin: rd(all.min.hr),
      pwAvg: all.avg("pw"),
      pwMax: rd(all.max.pw),
      np: np && all.max.pw ? np : null,
      altMin: rd(all.min.alt),
      altMax: rd(all.max.alt),
      tmpAvg: all.avg("tmp"),
      tmpMin: rd(all.min.tmp),
      tmpMax: rd(all.max.tmp),
      cadAvg: all.max.cad ? all.avg("cad") : null,
      cadMax: all.max.cad ? rd(all.max.cad) : null,
      respAvg: all.avg("resp"),
      respMax: rd(all.max.resp, 1),
      hist: Object.keys(hist).length ? Object.fromEntries(Object.entries(hist).map(([k, v]) => [k, Math.round(v)])) : null,
      unit: splits.length ? unit : null,
      splits,
      laps,
      series: clean(ser),
      track: track.length > 5 ? track : null
    });
  }
  function garminDetail(x) {
    let s = x.summary || x, S = (x.samples || []).map((p) => ({
      t: num(p.startTimeInSeconds),
      timer: num(p.timerDurationInSeconds),
      moving: num(p.movingDurationInSeconds),
      hr: num(p.heartRate) || null,
      spd: num(p.speedMetersPerSecond),
      pw: num(p.powerInWatts),
      cad: num(p.stepsPerMinute) ?? num(p.bikeCadenceInRPM) ?? num(p.swimCadenceInStrokesPerMinute) ?? num(p.directWheelchairCadence),
      alt: num(p.elevationInMeters),
      tmp: num(p.airTemperatureCelcius ?? p.airTemperatureCelsius),
      dist: num(p.totalDistanceInMeters),
      lat: num(p.latitudeInDegree),
      lon: num(p.longitudeInDegree)
    }));
    return digest(S, (x.laps || []).map((l) => num(l.startTimeInSeconds)), String(s.activityType || ""));
  }
  var FIT0 = 631065600, BT = {
    // tipo base -> byte, lettura, valore "assente"
    0: [1, (v, o) => v.getUint8(o), 255],
    1: [1, (v, o) => v.getInt8(o), 127],
    2: [1, (v, o) => v.getUint8(o), 255],
    131: [2, (v, o, l) => v.getInt16(o, l), 32767],
    132: [2, (v, o, l) => v.getUint16(o, l), 65535],
    133: [4, (v, o, l) => v.getInt32(o, l), 2147483647],
    134: [4, (v, o, l) => v.getUint32(o, l), 4294967295],
    136: [4, (v, o, l) => v.getFloat32(o, l), NaN],
    137: [8, (v, o, l) => v.getFloat64(o, l), NaN],
    10: [1, (v, o) => v.getUint8(o), 0],
    139: [2, (v, o, l) => v.getUint16(o, l), 0],
    140: [4, (v, o, l) => v.getUint32(o, l), 0],
    13: [1, (v, o) => v.getUint8(o), 255]
  }, WANT = /* @__PURE__ */ new Set([18, 19, 20, 216, 225]);
  function parseFit(buf) {
    let v = new DataView(buf), out = { 18: [], 19: [], 20: [], 216: [], 225: [] };
    if (buf.byteLength < 14 || v.getUint32(8, !1) !== 776358228) throw new Error("file FIT non valido");
    let o = v.getUint8(0), end = Math.min(buf.byteLength, o + v.getUint32(4, !0)), defs = {}, ts = 0;
    try {
      for (; o < end; ) {
        let h = v.getUint8(o++);
        if (!(h & 128) && h & 64) {
          o++;
          let le = v.getUint8(o++) === 0, g = v.getUint16(o, le);
          o += 2;
          let n = v.getUint8(o++), F = [];
          for (let i = 0; i < n; i++, o += 3) F.push([v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2)]);
          let dev = 0;
          if (h & 32) {
            let k = v.getUint8(o++);
            for (let i = 0; i < k; i++, o += 3) dev += v.getUint8(o + 1);
          }
          defs[h & 15] = { le, g, F, dev };
          continue;
        }
        let comp = (h & 128) !== 0, d = defs[comp ? h >> 5 & 3 : h & 15];
        if (!d) break;
        let m = {}, want = WANT.has(d.g);
        for (let [f, size, bt] of d.F) {
          let B = BT[bt];
          if (B && (want || f === 253)) {
            let a = [];
            for (let k = 0; k + B[0] <= size; k += B[0]) {
              let x = B[1](v, o + k, d.le);
              a.push(x === B[2] || Number.isNaN(x) ? null : x);
            }
            a.some((x) => x != null) && (m[f] = a.length === 1 ? a[0] : a);
          }
          o += size;
        }
        if (o += d.dev, m[253] != null) ts = m[253];
        else if (comp) {
          let of = h & 31;
          ts = ts - ts % 32 + of + (of < ts % 32 ? 32 : 0), m[253] = ts;
        }
        want && out[d.g].push(m);
      }
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
    }
    return out;
  }
  var SETS = ["Panca", "Polpacci", "Cardio", "Trasporto", "Chop", "Core", "Crunch", "Curl", "Stacco", "Croci", "Hip raise", "Stabilità anche", "Swing", "Iperestensioni", "Alzate laterali", "Leg curl", "Leg raise", "Affondi", "Olimpici", "Plank", "Pliometria", "Trazioni", "Piegamenti", "Rematore", "Spinte spalle", "Stabilità spalle", "Scrollate", "Sit-up", "Squat", "Total body", "Tricipiti", "Riscaldamento"];
  function fitDetail(buf) {
    let M = parseFit(buf), S = M[18].slice().sort((a, b) => (b[8] || 0) - (a[8] || 0))[0] || {}, one = (x) => Array.isArray(x) ? x[0] : x, sc = (x, k, d = 1) => one(x) == null ? null : rd(one(x) / k, d), sport = one(S[5]), foot = [1, 11, 17].includes(sport), cadK = foot ? 2 : 1, kind = sport === 5 ? "SWIM" : sport === 2 || sport === 21 ? "BIKING" : "", alt = (e, a) => one(e) != null ? one(e) / 5 - 500 : one(a) != null ? one(a) / 5 - 500 : null, spd = (e, a) => one(e) != null ? one(e) / 1e3 : one(a) != null ? one(a) / 1e3 : null, cad = (c, f) => one(c) == null ? null : rd((one(c) + (one(f) || 0) / 128) * cadK), recs = M[20].filter((r) => r[253] != null).map((r) => ({
      t: r[253] + FIT0,
      hr: one(r[3]) || null,
      spd: spd(r[73], r[6]),
      pw: one(r[7]),
      cad: cad(r[4], r[53]),
      alt: alt(r[78], r[2]),
      tmp: one(r[13]),
      dist: one(r[5]) == null ? null : one(r[5]) / 100,
      lat: one(r[0]) == null ? null : one(r[0]) * 180 / 2 ** 31,
      lon: one(r[1]) == null ? null : one(r[1]) * 180 / 2 ** 31,
      resp: one(r[108]) != null ? one(r[108]) / 100 : one(r[99]),
      vo: sc(r[39], 10),
      gct: sc(r[41], 10),
      stp: sc(r[85], 10),
      bat: one(r[118])
    })), g = digest(recs, [], kind), laps = M[19].length > 1 ? M[19].slice(0, 300).map((l) => clean({ s: sc(l[8] ?? l[7], 1e3, 0), m: sc(l[9], 100, 0), hr: one(l[15]), hrMax: one(l[16]), pw: one(l[19]), np: one(l[33]), cad: cad(l[17], l[80]), up: one(l[21]), down: one(l[22]), kcal: one(l[11]), swolf: one(l[73]) })) : [], Z = M[216], zs = Z.filter((z) => one(z[0]) === 18), zz = zs.length ? zs : Z.filter((z) => one(z[0]) === 19), arr = (x) => x == null ? [] : Array.isArray(x) ? x : [x], sum = (f) => {
      let r = [];
      return zz.forEach((z) => arr(z[f]).forEach((x, i) => r[i] = (r[i] || 0) + (x || 0) / 1e3)), r.map((x) => Math.round(x));
    }, z0 = zz[0] || {}, hz = sum(2), pz = sum(5), sets = M[225].filter((s) => one(s[5]) === 1).slice(0, 200).map((s, i) => {
      let k = M[225].indexOf(s), nx = M[225][k + 1];
      return clean({ n: i + 1, ex: SETS[one(s[7])] || null, s: sc(s[0], 1e3, 0), reps: one(s[3]), kg: sc(s[4], 16), rest: nx && one(nx[5]) === 0 ? sc(nx[0], 1e3, 0) : null });
    });
    return clean({
      ...g,
      laps,
      sets,
      start: one(S[2]) != null ? one(S[2]) + FIT0 : recs.length ? recs[0].t : null,
      timer: sc(S[8], 1e3, 0) ?? g.timer,
      elapsed: sc(S[7], 1e3, 0) ?? g.elapsed,
      moving: sc(S[59], 1e3, 0),
      dist: sc(S[9], 100, 0) ?? g.dist,
      kcal: one(S[11]),
      kcalRest: one(S[196]),
      hrAvg: one(S[16]) ?? g.hrAvg,
      hrMax: one(S[17]) ?? g.hrMax,
      hrMin: one(S[64]) ?? g.hrMin,
      spdAvg: rd(spd(S[124], S[14]), 3),
      spdMax: rd(spd(S[125], S[15]), 3),
      cadAvg: cad(S[18], S[92]) ?? g.cadAvg,
      cadMax: cad(S[19], S[93]) ?? g.cadMax,
      pwAvg: one(S[20]) ?? g.pwAvg,
      pwMax: one(S[21]) ?? g.pwMax,
      np: one(S[34]) ?? g.np,
      tss: sc(S[35], 10),
      ifa: sc(S[36], 1e3, 2),
      ftp: one(z0[15]) ?? one(S[45]),
      work: sc(S[48], 1e3, 0),
      up: one(S[22]),
      down: one(S[23]),
      altMin: rd(alt(S[127], S[71])) ?? g.altMin,
      altMax: rd(alt(S[128], S[50])) ?? g.altMax,
      tmpAvg: one(S[57]) ?? g.tmpAvg,
      tmpMin: one(S[150]) ?? g.tmpMin,
      tmpMax: one(S[58]) ?? g.tmpMax,
      teAer: sc(S[24], 10),
      teAna: sc(S[137], 10),
      load: sc(S[168], 65536, 0),
      respAvg: sc(S[169], 100) ?? one(S[147]) ?? g.respAvg,
      respMax: sc(S[170], 100) ?? one(S[148]) ?? g.respMax,
      respMin: sc(S[180], 100) ?? one(S[149]),
      vo: sc(S[89], 10),
      gct: sc(S[91], 10, 0),
      vr: sc(S[132], 100),
      stp: sc(S[134], 10, 0),
      pool: sc(S[44], 100),
      lengths: one(S[47]) || null,
      swolf: one(S[80]),
      strokes: one(S[85]),
      grit: rd(S[181], 1),
      flow: rd(S[182], 1),
      jumps: one(S[183]),
      spo2: one(S[194]),
      stress: one(S[195]),
      rmssd: one(S[198]),
      hz: hz.some((x) => x) ? hz : null,
      hzB: arr(z0[6]),
      pz: pz.some((x) => x) ? pz : null,
      pzB: arr(z0[9]),
      hrTop: one(z0[11]),
      hrLthr: one(z0[13]),
      hrRest: one(z0[12])
    });
  }
  return __toCommonJS(garmin_detail_exports);
})();
