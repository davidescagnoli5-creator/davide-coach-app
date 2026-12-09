/* Ritmo circadiano: motore di calcolo (nessun accesso al DOM, gira anche in Node per i test).
   Fonti combinate, ognuna trasformata in una stima della metà del sonno nei giorni liberi corretta per il debito di sonno (MSFsc, MCTQ):
   - notti dai dispositivi (health_days: bedStart/bedEnd) e dal diario del sonno (circ_entries kind sleep)
   - questionario: MCTQ ridotto (orari giorni di lavoro/liberi) + rMEQ a 5 domande (Adan & Almirall 1991)
   - check brevi periodici (fascia di massima energia, risveglio spontaneo nei giorni liberi)
   - calendario (orario del primo impegno: decide se il giorno è lavorativo), allenamenti completati (fasce orarie migliori)
   Tempi in minuti dalla mezzanotte del giorno del risveglio (negativi = sera prima). */
(function (root) {
  const TYPES = {
    mm: { l: 'Mattutino deciso', s: 'Mattutino', c: '#d98a1c' },
    m: { l: 'Mattutino moderato', s: 'Tendente mattutino', c: '#e2b23a' },
    i: { l: 'Intermedio', s: 'Intermedio', c: '#3d9be9' },
    s: { l: 'Serotino moderato', s: 'Tendente serotino', c: '#5b5fc7' },
    ss: { l: 'Serotino deciso', s: 'Serotino', c: '#33307a' }
  };
  const ORDER = ['mm', 'm', 'i', 's', 'ss'];
  const PATTERNS = { regolare: 'Regolare', variabile: 'Variabile (orari irregolari)', turni: 'Alternato (lavoro a turni)' };
  // soglie di partenza sulla MSFsc (minuti): scelte per l'app, il coach le può cambiare
  const THR = [165, 225, 315, 375];
  const DEF_WAKE = { mm: 360, m: 390, i: 420, s: 450, ss: 480 };
  // ore dal risveglio al picco di prestazione aerobica: 5,5 h nei mattutini e circa 11 h nei serotini (Facer-Childs & Brandstaetter 2015)
  const PEAK_H = { mm: 5.5, m: 6.5, i: 8, s: 9.5, ss: 11 };

  const toMin = t => { const m = /^(\d{1,2})[:.](\d{2})/.exec(String(t || '').trim()); if (!m) return null; const h = +m[1], n = +m[2]; return h < 24 && n < 60 ? h * 60 + n : null; };
  const mod = m => ((Math.round(m) % 1440) + 1440) % 1440;
  const fmt = m => m == null || !isFinite(m) ? '–' : String(Math.floor(mod(m) / 60)).padStart(2, '0') + ':' + String(mod(m) % 60).padStart(2, '0');
  const fmtDur = m => { if (m == null || !isFinite(m)) return '–'; const a = Math.round(Math.abs(m)), h = Math.floor(a / 60), n = a % 60; return (h ? h + ' h' + (n ? ' ' + String(n).padStart(2, '0') : '') : n + ' min'); };
  const median = a => { const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!s.length) return null; const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  const mean = a => { const s = a.filter(x => x != null && isFinite(x)); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; };
  const sd = a => { const s = a.filter(x => x != null && isFinite(x)); if (s.length < 2) return null; const m = mean(s); return Math.sqrt(s.reduce((x, y) => x + (y - m) * (y - m), 0) / (s.length - 1)); };
  const wdOf = day => { const d = new Date(day + 'T12:00:00'); const w = d.getDay(); return w === 0 ? 7 : w; };
  const DAY = 864e5;
  const isoDay = t => { const d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  // una notte: addormentamento (s) e risveglio (e) in "HH:MM"; il giorno è quello del risveglio
  function night(s, e) {
    let on = toMin(s), off = toMin(e); if (on == null || off == null) return null;
    if (on >= 720) on -= 1440; // 23:30 -> -30
    if (off > 1080) off -= 1440; // risveglio dopo le 18: notte "spostata" (turni)
    let dur = off - on; if (dur <= 0) dur += 1440;
    if (dur < 120 || dur > 960) return null; // sonnellini o dati sporchi
    return { on, off: on + dur, dur, mid: on + dur / 2 };
  }

  // notti: dispositivi + diario; il giorno è lavorativo se il calendario ha un impegno prima delle 12 o se è tra i giorni di lavoro scelti
  function nights(H, S, cfg, CAL) {
    cfg = cfg || {}; CAL = CAL || {}; const wd = Array.isArray(cfg.wdays) && cfg.wdays.length ? cfg.wdays : [1, 2, 3, 4, 5];
    const out = {};
    (S || []).forEach(r => { const d = r.data || {}; const n = night(d.s, d.e); if (n) out[r.day] = Object.assign(n, { day: r.day, src: 'd', alarm: d.alarm === true || d.alarm === 'si' }); });
    (H || []).forEach(r => { const d = r.data || {}; const n = night(d.bedStart, d.bedEnd); if (n) { if (d.sleepMin > 0 && d.sleepMin < n.dur) n.sleep = d.sleepMin; out[r.day] = Object.assign(n, { day: r.day, src: 'w', alarm: out[r.day] ? out[r.day].alarm : undefined }); } });
    return Object.values(out).sort((a, b) => a.day < b.day ? -1 : 1).map(n => {
      const c = CAL[n.day]; const f = c && toMin(c.first);
      n.work = f != null && !c.allDay ? f < 720 || wd.includes(wdOf(n.day)) && f < 900 : wd.includes(wdOf(n.day));
      if (c && f != null) n.cal = f;
      return n;
    });
  }

  // MCTQ: metà del sonno nei giorni liberi corretta per il debito di sonno accumulato nei giorni di lavoro (Roenneberg 2004)
  function mctqCalc(on_w, off_w, on_f, off_f, wd) {
    const W = night(on_w, off_w), F = night(on_f, off_f); if (!W || !F) return null;
    wd = wd == null ? 5 : Math.max(0, Math.min(7, +wd));
    const sdw = W.dur, sdf = F.dur, sdweek = (sdw * wd + sdf * (7 - wd)) / 7;
    const msw = W.mid, msf = F.mid, msfsc = sdf > sdw ? msf - (sdf - sdweek) / 2 : msf;
    return { msw, msf, msfsc, sdw, sdf, sjl: Math.abs(msf - msw), wakeW: W.off, onW: W.on, wakeF: F.off, onF: F.on };
  }
  function fromNights(N, wdN) {
    const W = N.filter(n => n.work), F = N.filter(n => !n.work);
    // regolarità: scarto della metà del sonno dentro i giorni di lavoro e dentro i liberi (la differenza tra i due è il jet lag sociale, a parte)
    const sW = sd(W.map(n => n.mid)), sF = sd(F.map(n => n.mid));
    const pooled = sW != null && sF != null ? Math.sqrt(((W.length - 1) * sW * sW + (F.length - 1) * sF * sF) / (W.length + F.length - 2)) : sW != null ? sW : sF != null ? sF : sd(N.map(n => n.mid));
    const all = { n: N.length, nW: W.length, nF: F.length, sd: pooled, midAll: median(N.map(n => n.mid)) };
    if (W.length) Object.assign(all, { msw: median(W.map(n => n.mid)), sdw: mean(W.map(n => n.dur)), wakeW: median(W.map(n => n.off)), onW: median(W.map(n => n.on)) });
    if (F.length) Object.assign(all, { msf: median(F.map(n => n.mid)), sdf: mean(F.map(n => n.dur)), wakeF: median(F.map(n => n.off)), onF: median(F.map(n => n.on)) });
    if (W.length && F.length) {
      const wd = wdN == null ? 5 : wdN, sdweek = (all.sdw * wd + all.sdf * (7 - wd)) / 7;
      all.msfsc = all.sdf > all.sdw ? all.msf - (all.sdf - sdweek) / 2 : all.msf; all.sjl = Math.abs(all.msf - all.msw);
    }
    return all;
  }

  // rMEQ (Adan & Almirall 1991): 5 domande, punteggio 4-25
  const RMEQ = [
    { k: 'r1', q: 'Se fossi del tutto libero di organizzare la giornata, a che ora ti alzeresti?', o: [['Tra le 5:00 e le 6:30', 5], ['Tra le 6:30 e le 7:45', 4], ['Tra le 7:45 e le 9:45', 3], ['Tra le 9:45 e le 11:00', 2], ['Tra le 11:00 e mezzogiorno', 1]] },
    { k: 'r2', q: 'Nella prima mezz\'ora dopo il risveglio, come ti senti?', o: [['Molto stanco', 1], ['Abbastanza stanco', 2], ['Abbastanza riposato', 3], ['Molto riposato', 4]] },
    { k: 'r3', q: 'A che ora della sera ti senti stanco e hai bisogno di dormire?', o: [['Tra le 20:00 e le 21:00', 5], ['Tra le 21:00 e le 22:15', 4], ['Tra le 22:15 e le 00:45', 3], ['Tra le 00:45 e le 2:00', 2], ['Tra le 2:00 e le 3:00', 1]] },
    { k: 'r4', q: 'In quale momento della giornata di solito ti senti al meglio?', o: [['Tra le 5 e le 8', 5], ['Tra le 8 e le 10', 4], ['Tra le 10 e le 17', 3], ['Tra le 17 e le 22', 2], ['Tra le 22 e le 5', 1]] },
    { k: 'r5', q: 'Si parla di persone "del mattino" e "della sera". Tu come ti consideri?', o: [['Decisamente del mattino', 6], ['Più del mattino che della sera', 4], ['Più della sera che del mattino', 2], ['Decisamente della sera', 0]] }
  ];
  function rmeq(q) {
    if (!q) return null; const v = RMEQ.map(x => q[x.k]); if (v.some(x => x == null || x === '' || !isFinite(+x))) return null;
    const score = v.reduce((a, b) => a + +b, 0);
    const cat = score <= 7 ? 'ss' : score <= 11 ? 's' : score <= 17 ? 'i' : score <= 21 ? 'm' : 'mm';
    return { score, cat };
  }
  const rmeqToMin = sc => 270 + (14.5 - sc) * 13; // corrispondenza approssimata rMEQ -> MSFsc (le due misure sono correlate, non identiche)

  const typeOf = (m, thr) => { const t = Array.isArray(thr) && thr.length === 4 ? thr : THR; return m == null ? null : m < t[0] ? 'mm' : m < t[1] ? 'm' : m < t[2] ? 'i' : m < t[3] ? 's' : 'ss'; };

  // allenamenti completati per fascia oraria: quante sedute e sensazione media
  const BANDS = [['mat', 'Mattina (prima delle 11)', 0, 11], ['mez', 'Centro giornata (11-15)', 11, 15], ['pom', 'Pomeriggio (15-19)', 15, 19], ['ser', 'Sera (dalle 19)', 19, 24]];
  function train(L) {
    const B = BANDS.map(b => ({ k: b[0], l: b[1], n: 0, f: [] }));
    (L || []).forEach(l => { if (!l.done_at) return; const d = new Date(l.done_at); const h = d.getHours() + d.getMinutes() / 60 - .75; const b = B[BANDS.findIndex(x => h >= x[2] && h < x[3])] || B[h < 0 ? 3 : 0]; b.n++; if (l.feeling != null && isFinite(+l.feeling)) b.f.push(+l.feeling); });
    B.forEach(b => { b.feel = b.f.length ? mean(b.f) : null; delete b.f; });
    const best = B.filter(b => b.n >= 3 && b.feel != null).sort((a, b) => b.feel - a.feel)[0] || null;
    return { bands: B, best: best && best.k, total: B.reduce((a, b) => a + b.n, 0) };
  }

  /* Profilo: X = { H (health_days), E (circ_entries), L (workout_logs), cfg, now } */
  function profile(X) {
    const now = X.now || Date.now(), cfg = X.cfg || {}, E = X.E || [];
    const by = k => E.filter(e => e.kind === k).sort((a, b) => a.day < b.day ? 1 : -1);
    const CAL = {}; by('cal').forEach(c => { CAL[c.day] = c.data || {}; });
    const from = isoDay(now - (cfg.days || 60) * DAY);
    const N = nights((X.H || []).filter(h => h.day >= from), by('sleep').filter(s => s.day >= from), cfg, CAL);
    const wdN = Array.isArray(cfg.wdays) ? cfg.wdays.length : 5;
    const nf = fromNights(N, wdN);
    const parts = [];
    const age = day => (now - new Date(day + 'T12:00:00')) / DAY, fade = (w, day) => age(day) > 365 ? w * .35 : age(day) > 180 ? w * .6 : w;
    const nDev = N.filter(n => n.src === 'w').length, nDia = N.length - nDev;
    if (N.length >= 3) {
      const srcL = nDev && nDia ? 'Dispositivi e diario del sonno' : nDev ? 'Dispositivi (anello, orologio, telefono)' : 'Diario del sonno';
      if (nf.msfsc != null && nf.nF >= 2 && nf.nW >= 2) parts.push({ k: 'notti', l: srcL, est: nf.msfsc, w: Math.min(4, N.length / 5), d: `${N.length} notti (${nf.nW} prima di giorni di lavoro, ${nf.nF} prima di giorni liberi)` });
      else parts.push({ k: 'notti', l: srcL, est: nf.midAll + 30, w: Math.min(2, N.length / 8), d: `${N.length} notti, poche nei giorni liberi: stima meno precisa` });
    }
    const Q = by('quest')[0], qd = Q && Q.data || {};
    const mq = Q ? mctqCalc(qd.sw, qd.ww, qd.sf, qd.wf, qd.wd) : null;
    if (mq) { const alarmF = qd.alF === true || qd.alF === 'si'; parts.push({ k: 'mctq', l: 'Questionario: orari di sonno (MCTQ)', est: mq.msfsc, w: fade(alarmF ? 1 : 2, Q.day), d: `Compilato il ${Q.day.split('-').reverse().join('/')}${alarmF ? ' · usa la sveglia anche nei giorni liberi: stima meno precisa' : ''}`, day: Q.day }); }
    const rm = Q ? rmeq(qd) : null;
    if (rm) parts.push({ k: 'rmeq', l: 'Questionario: mattutino o serotino (rMEQ)', est: rmeqToMin(rm.score), w: fade(1.5, Q.day), d: `Punteggio ${rm.score} su 25 · ${TYPES[rm.cat].l}`, day: Q.day, score: rm.score, cat: rm.cat });
    const C = by('check').slice(0, 8);
    const cw = C.filter(c => c.data && toMin(c.data.fw) != null && c.data.fwAlarm !== true);
    if (cw.length) parts.push({ k: 'check', l: 'Check brevi: risveglio spontaneo', est: median(cw.map(c => toMin(c.data.fw) - 240)), w: Math.min(1.5, cw.length * .4), d: `${cw.length} check con l'orario di risveglio nei giorni liberi`, day: cw[0].day });
    const cp = C.filter(c => c.data && ['m', 'p', 's'].includes(c.data.peak));
    if (cp.length) parts.push({ k: 'peak', l: 'Check brevi: momento di massima energia', est: mean(cp.map(c => ({ m: 195, p: 270, s: 345 })[c.data.peak])), w: Math.min(1, cp.length * .25), d: `${cp.length} check · ${['mattina', 'pomeriggio', 'sera'].map((l, i) => { const n = cp.filter(c => c.data.peak === 'mps'[i]).length; return n ? n + ' ' + l : ''; }).filter(Boolean).join(', ')}`, day: cp[0].day });
    const W = parts.reduce((a, p) => a + p.w, 0);
    const est = W ? parts.reduce((a, p) => a + p.est * p.w, 0) / W : null;
    const spread = W && parts.length > 1 ? Math.sqrt(parts.reduce((a, p) => a + p.w * (p.est - est) * (p.est - est), 0) / W) : null;
    const conf = W ? Math.round(Math.min(1, W / 5) * (1 - Math.min(1, (spread || 0) / 150)) * 100) / 100 : 0;
    const shift = cfg.shift === true || qd.shift === true || qd.shift === 'si';
    const pattern = shift ? 'turni' : N.length >= 7 && nf.sd != null ? (nf.sd > 75 ? 'variabile' : 'regolare') : null;
    const sjl = nf.sjl != null && nf.nW >= 2 && nf.nF >= 2 ? nf.sjl : mq ? mq.sjl : null;
    const T = train(X.L);
    const type = typeOf(est, cfg.thr);
    return {
      at: new Date(now).toISOString(), type, pattern, msfsc: est == null ? null : Math.round(est), conf, spread: spread == null ? null : Math.round(spread),
      sjl: sjl == null ? null : Math.round(sjl), sd: nf.sd == null ? null : Math.round(nf.sd), n: N.length, nW: nf.nW, nF: nf.nF,
      wakeW: r(nf.wakeW != null && nf.nW >= 2 ? nf.wakeW : mq ? mq.wakeW : null), onW: r(nf.onW != null && nf.nW >= 2 ? nf.onW : mq ? mq.onW : null),
      wakeF: r(nf.wakeF != null && nf.nF >= 2 ? nf.wakeF : mq ? mq.wakeF : null), onF: r(nf.onF != null && nf.nF >= 2 ? nf.onF : mq ? mq.onF : null),
      parts: parts.map(p => Object.assign({}, p, { est: Math.round(p.est), w: Math.round(p.w * 100) / 100, t: typeOf(p.est, cfg.thr) })),
      train: T, quest: Q ? Q.day : null, rmeq: rm, lastCheck: C[0] ? C[0].day : null, nights: N
    };
  }
  function r(x) { return x == null ? null : Math.round(x); }
  const sjlLevel = m => m == null ? null : m >= 120 ? 'alto' : m >= 60 ? 'moderato' : 'basso';

  // andamento nel tempo: stima ricalcolata ogni 7 giorni su finestre di 28 giorni (usa solo i dati disponibili a quella data)
  function rolling(X, days, step) {
    days = days || 180; step = step || 7; const now = X.now || Date.now(), out = [];
    for (let t = now - days * DAY; t <= now + 1; t += step * DAY) {
      const cut = isoDay(t);
      const p = profile({ H: (X.H || []).filter(h => h.day <= cut), E: (X.E || []).filter(e => e.day <= cut), L: [], cfg: Object.assign({}, X.cfg, { days: 28 }), now: t });
      if (p.msfsc != null) out.push({ day: cut, msfsc: p.msfsc, type: p.type, sjl: p.sjl, conf: p.conf, n: p.n });
    }
    return out;
  }

  /* Suggerimenti per i piani. P = profilo calcolato, eff = tipo scelto (coach o auto), plans = { meal, supp }, cfg */
  function suggest(P, eff, plans, cfg) {
    const S = [], t = eff || P.type; if (!t) return S;
    cfg = cfg || {}; plans = plans || {};
    const wake = P.wakeW != null ? P.wakeW : DEF_WAKE[t], on = P.onW != null ? P.onW : wake - 480;
    const late = t === 's' || t === 'ss', early = t === 'mm' || t === 'm', sjl = P.sjl || 0, irr = P.pattern === 'variabile';
    // 1) orario dell'allenamento
    let c = wake + PEAK_H[t] * 60; const lim = on + 1440 - 180; if (c > lim) c = lim; c = Math.round(c / 15) * 15;
    const tw = { from: mod(c - 60), to: mod(c + 60) };
    const bb = P.train && P.train.best ? P.train.bands.find(b => b.k === P.train.best) : null;
    S.push({ k: 'train', kind: 'train', title: `Allenamento tra le ${fmt(tw.from)} e le ${fmt(tw.to)}`, data: tw,
      why: `Risveglio nei giorni di lavoro verso le ${fmt(wake)}. Nei test di Facer-Childs e Brandstaetter (2015) il picco di prestazione arriva circa ${String(PEAK_H[t]).replace('.', ',')} ore dopo il risveglio per questo tipo; i serotini al mattino presto rendevano fino al 26% in meno.${bb ? ` Dai suoi allenamenti, si sente meglio in ${bb.l.toLowerCase()} (sensazione media ${(Math.round(bb.feel * 10) / 10).toString().replace('.', ',')}/5 su ${bb.n} sedute).` : ''}` });
    // 2) orari dei pasti allineati al risveglio, ultimo pasto lontano dal sonno
    const meals = mealList(plans.meal);
    const first = wake + 45, lastMax = on + 1440 - 180;
    if (meals.some(m => toMin(m.t) != null)) {
      const nt = shiftMeals(meals, first, lastMax);
      if (nt.changed) S.push({ k: 'meals', kind: 'meals', title: `Orari dei pasti: dal risveglio a 3 ore prima di dormire`, data: { first, lastMax },
        preview: nt.rows, why: `Primo pasto non prima delle ${fmt(first)}, ultimo entro le ${fmt(lastMax)} (addormentamento verso le ${fmt(on)}). Mangiare tardi, vicino al sonno, è associato a peggior tolleranza al glucosio e a meno peso perso a parità di dieta (Garaulet et al. 2013, Int J Obes).` });
      const cb = carbShift(meals, (tw.from + 60) % 1440);
      if (cb) S.push({ k: 'carbs', kind: 'carbs', title: `Sposta ${cb.g} g di carboidrati da «${cb.fromN}» a «${cb.toN}»`, data: cb, preview: [[cb.fromN, `${cb.fromC} g → ${cb.fromC - cb.g} g`], [cb.toN, `${cb.toC} g → ${cb.toC + cb.g} g`]],
        why: `Più carboidrati nel pasto dopo l'allenamento (finestra consigliata ${fmt(tw.from)}-${fmt(tw.to)}), meno in quello più lontano. Le calorie del giorno restano uguali.` });
    }
    // 3) integrazione serale: solo suggerimento, il coach decide
    const supp = (plans.supp && plans.supp.items) || [];
    const has = rx => supp.some(i => rx.test(i.name || ''));
    if ((late || irr || sjl >= 60) && !has(/magnes/i)) S.push({ k: 'mg', kind: 'supp', title: 'Magnesio la sera', data: { name: 'Magnesio (bisglicinato)', dose: '200-250 mg di magnesio', timing: 'la sera, circa un\'ora prima di dormire', why: 'Suggerito dal profilo circadiano' },
      why: 'Utile se la dieta ne porta poco. Le prove sul sonno sono deboli (piccoli studi su anziani, Abbasi 2012): proponilo come supporto, non come soluzione. Oltre 250 mg al giorno da integratori l\'EFSA segnala possibili disturbi intestinali.' });
    if ((t === 'ss' || (late && (sjl >= 90 || irr))) && !has(/melaton/i)) S.push({ k: 'mel', kind: 'supp', title: 'Melatonina a basso dosaggio (da valutare)', data: { name: 'Melatonina', dose: 'fino a 1 mg', timing: `30-60 minuti prima dell'orario di sonno scelto (verso le ${fmt(on + 1440 - 45)})`, why: 'Suggerita dal profilo circadiano: da valutare col medico' },
      why: 'In Italia gli integratori arrivano a 1 mg al giorno. Presa la sera anticipa il ritmo ed è indicata per il jet lag. Da evitare in gravidanza, allattamento e con alcuni farmaci: va valutata col medico.' });
    // 4) indicazioni di stile di vita (luce, regolarità, caffeina)
    if (late || sjl >= 60) S.push({ k: 'luce', kind: 'info', title: 'Luce del giorno al mattino', text: `Entro un'ora dal risveglio, 20-30 minuti all'aperto (anche nuvoloso). La sera luci basse e calde nelle 2 ore prima di dormire.`,
      why: 'La luce è il segnale più forte per l\'orologio biologico: una settimana di sola luce naturale ha anticipato il ritmo dei serotini di circa 2 ore (Wright et al. 2013, Current Biology).' });
    if (early) S.push({ k: 'luce_m', kind: 'info', title: 'Luce nel tardo pomeriggio', text: 'Se ti svegli prima di quanto vorresti, cerca luce all\'aperto nel tardo pomeriggio e tieni il mattino presto con poca luce.', why: 'La luce serale ritarda il ritmo, quella del mattino lo anticipa.' });
    if (irr || sjl >= 60) S.push({ k: 'regola', kind: 'info', title: `Sveglia più regolare (anche nel weekend)`, text: `Prova a svegliarti entro un'ora dall'orario dei giorni di lavoro (${fmt(wake)}) anche nei giorni liberi.`,
      why: `${sjl >= 60 ? `Jet lag sociale di ${fmtDur(sjl)}: ` : ''}la differenza tra giorni di lavoro e liberi è associata a più sovrappeso (Roenneberg et al. 2012, Current Biology).${irr ? ` Orari molto variabili: la metà del sonno cambia in media di ${fmtDur(P.sd)} da una notte all'altra.` : ''}` });
    S.push({ k: 'caffe', kind: 'info', title: `Ultimo caffè entro le ${fmt(on + 1440 - 360)}`, text: `Niente caffeina nelle 6 ore prima di dormire (dopo le ${fmt(on + 1440 - 360)}).`, why: '400 mg di caffeina anche 6 ore prima di dormire riducono il sonno di oltre un\'ora (Drake et al. 2013, J Clin Sleep Med).' });
    return S;
  }
  function mealList(plan) { return plan && Array.isArray(plan.meals) ? plan.meals : []; }
  function shiftMeals(meals, first, lastMax) {
    const T = meals.map(m => toMin(m.t)); const idx = T.map((t, i) => [t, i]).filter(x => x[0] != null).sort((a, b) => a[0] - b[0]);
    if (!idx.length) return { changed: false, rows: [], times: T };
    const t0 = idx[0][0], tn = idx[idx.length - 1][0]; let A = Math.max(t0, mod(first)); let k = 1;
    const span = tn - t0, room = mod(lastMax) - A;
    if (span > 0 && A + span > mod(lastMax)) { k = Math.max(.6, room / span); if (A + span * k > mod(lastMax)) A = Math.max(mod(first) - 30, mod(lastMax) - span * k); }
    const nt = T.slice(); idx.forEach(([t, i]) => { nt[i] = Math.round((A + (t - t0) * k) / 15) * 15; });
    const changed = nt.some((t, i) => t != null && t !== T[i]);
    return { changed, times: nt, rows: meals.map((m, i) => [m.n || m.name || 'Pasto ' + (i + 1), T[i] == null ? '–' : T[i] === nt[i] ? fmt(T[i]) : `${fmt(T[i])} → ${fmt(nt[i])}`]) };
  }
  function carbShift(meals, post) {
    const M = meals.map((m, i) => ({ i, n: m.n || m.name || 'Pasto ' + (i + 1), t: toMin(m.t), c: +m.c || 0 })).filter(m => m.t != null);
    if (M.length < 3) return null;
    const dist = m => Math.min(Math.abs(m.t - post), 1440 - Math.abs(m.t - post));
    const to = M.filter(m => m.t >= post - 30).sort((a, b) => a.t - b.t)[0] || M.slice().sort((a, b) => dist(a) - dist(b))[0];
    const from = M.filter(m => m !== to && m.c >= 20 && dist(m) >= 180).sort((a, b) => dist(b) - dist(a))[0];
    if (!from) return null; const tot = M.reduce((a, m) => a + m.c, 0);
    const g = Math.round(Math.min(from.c * .3, tot * .15) / 5) * 5; if (g < 10) return null;
    return { g, from: from.i, to: to.i, fromN: from.n, toN: to.n, fromC: from.c, toC: to.c };
  }
  // applica i suggerimenti ai piani (restituisce copie nuove)
  function applyMeals(plan, sug) {
    const P = JSON.parse(JSON.stringify(plan)); const r = shiftMeals(P.meals, sug.data.first, sug.data.lastMax);
    P.meals.forEach((m, i) => { if (r.times[i] != null) m.t = fmt(r.times[i]); });
    (P.days || []).forEach(d => { if (Array.isArray(d.meals) && d.meals.length) { const x = shiftMeals(d.meals, sug.data.first, sug.data.lastMax); d.meals.forEach((m, i) => { if (x.times[i] != null) m.t = fmt(x.times[i]); }); } });
    return P;
  }
  function applyCarbs(plan, sug) {
    const P = JSON.parse(JSON.stringify(plan)); const d = sug.data, a = P.meals[d.from], b = P.meals[d.to]; if (!a || !b) return P;
    a.c = Math.max(0, (+a.c || 0) - d.g); b.c = (+b.c || 0) + d.g;
    if (a.kcal != null) a.kcal = Math.max(0, Math.round((+a.kcal || 0) - d.g * 4)); if (b.kcal != null) b.kcal = Math.round((+b.kcal || 0) + d.g * 4);
    return P;
  }
  function applySupp(plan, sug) {
    const P = plan ? JSON.parse(JSON.stringify(plan)) : { items: [], note: '' }; P.items = P.items || [];
    const it = Object.assign({}, sug.data); const nw = +P.nweeks || 0;
    if (nw > 1) it.weeks = Array.from({ length: nw }, () => ({ dose: it.dose, timing: it.timing }));
    P.items.push(it); return P;
  }

  // testi semplici per il cliente
  const CLIENT = {
    mm: 'Il tuo orologio biologico è anticipato: rendi meglio nella prima parte della giornata e la sera ti stanchi presto.',
    m: 'Tendi a essere più attivo nella prima parte della giornata.',
    i: 'Il tuo ritmo è nella media: ti adatti abbastanza bene a orari diversi.',
    s: 'Tendi a carburare più tardi: rendi meglio dal pomeriggio in poi.',
    ss: 'Il tuo orologio biologico è spostato in avanti: la mattina presto fai fatica e rendi meglio nel tardo pomeriggio e la sera.'
  };

  const API = { TYPES, ORDER, PATTERNS, THR, RMEQ, BANDS, toMin, fmt, fmtDur, night, nights, fromNights, mctqCalc, rmeq, rmeqToMin, typeOf, train, profile, rolling, suggest, shiftMeals, carbShift, applyMeals, applyCarbs, applySupp, sjlLevel, CLIENT, isoDay, median };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.CIRCCORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
