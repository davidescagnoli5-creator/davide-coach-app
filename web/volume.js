/* Volume e lavoro dei programmi di allenamento (Davide 20/12).
   Il coach sceglie come misurare: serie allenanti, serie impegnative, ripetizioni, tonnellaggio (kg × rip. × serie),
   volume relativo (rip. × %1RM), INOL, tempo sotto tensione, carico interno sRPE, ripetizioni stimolanti, intensità e sforzo medi, cardio.
   Ogni valore si divide fra i gruppi muscolari con le percentuali di coinvolgimento dell'esercizio (exercises.muscles
   [{m,p}], web/muscles.js); senza percentuali si usa il gruppo muscolare principale (campo muscle).
   Periodi: microciclo, mese, mesociclo, tutto; nel tempo con la progressione prevista e, se ci sono allenamenti registrati, lo svolto.
   window.VOL = { open, line, chips, calc, rowsOf, parse, musOf, METRICS }. Solo lettura: non scrive le schede. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LIST0 = ['Quadricipiti', 'Glutei', 'Ischiocrurali', 'Adduttori', 'Abduttori', "Flessori d'anca", 'Polpacci', 'Tibiali', 'Pettorali', 'Dorsali', 'Trapezio e romboidi', 'Deltoidi anteriori', 'Deltoidi laterali', 'Deltoidi posteriori', 'Cuffia dei rotatori', 'Dentato anteriore', 'Bicipiti', 'Tricipiti', 'Avambracci', 'Addominali', 'Obliqui', 'Lombari', 'Collo'];
  const LIST = () => (window.MUSCLES && Array.isArray(MUSCLES.LIST) && MUSCLES.LIST.length ? MUSCLES.LIST : LIST0);
  /* gruppo principale scritto a mano (campo muscle) → muscoli della lista, solo quando l'esercizio non ha percentuali */
  const ALIAS = {
    spalle: [['Deltoidi anteriori', 35], ['Deltoidi laterali', 40], ['Deltoidi posteriori', 25]], spalla: [['Deltoidi anteriori', 35], ['Deltoidi laterali', 40], ['Deltoidi posteriori', 25]],
    petto: [['Pettorali', 100]], dorso: [['Dorsali', 100]], schiena: [['Dorsali', 70], ['Trapezio e romboidi', 30]], femorali: [['Ischiocrurali', 100]], femorals: [['Ischiocrurali', 100]],
    calves: [['Polpacci', 100]], abdominal: [['Addominali', 100]], core: [['Addominali', 60], ['Obliqui', 25], ['Lombari', 15]], cervicale: [['Collo', 100]],
    gambe: [['Quadricipiti', 40], ['Glutei', 30], ['Ischiocrurali', 20], ['Polpacci', 10]], 'total body': [['Quadricipiti', 20], ['Glutei', 20], ['Dorsali', 15], ['Pettorali', 15], ['Deltoidi anteriori', 10], ['Addominali', 10], ['Ischiocrurali', 10]],
    'spalla e torace': [['Pettorali', 40], ['Deltoidi anteriori', 30], ['Cuffia dei rotatori', 30]], 'anca e arti inferiori': [['Glutei', 45], ['Quadricipiti', 25], ['Adduttori', 15], ['Abduttori', 15]],
    'piede e caviglia': [['Polpacci', 60], ['Tibiali', 40]], 'polso e mano': [['Avambracci', 100]], 'colonna, cervicale e respirazione': [['Lombari', 40], ['Addominali', 40], ['Collo', 20]],
    trapezio: [['Trapezio e romboidi', 100]], braccia: [['Bicipiti', 50], ['Tricipiti', 50]], lombari: [['Lombari', 100]]
  };
  const CARDIO = /\b(cardio|corsa|bici|cyclette|ellittica|vogatore|camminata|nuoto|interval|steady|hiit|run|spinning|tapis)\b/i;
  const num = v => { if (v === '' || v == null) return null; const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };

  /* tipo dell'esercizio: forza (volume allenante), cardio (minuti e km), mobilità (stretching, mobilità, neurodinamica: fuori dal volume) */
  const MOB = /stretch|mobilit|neurodinam|respira/i;
  function typeOf(ex, hasLoad) { ex = ex || {}; const k = String(ex.kind || ''), m = String(ex.muscle || '').toLowerCase();
    if (MOB.test(k)) return 'mob';
    if (m === 'cardio' || (/cardio/i.test(k) && !hasLoad) || (!k && (!m || m === 'circuiti') && CARDIO.test(ex.name || ''))) return 'cardio';
    return 'str'; }
  function musOf(ex, hasLoad) {
    ex = ex || {}; const ty = typeOf(ex, hasLoad);
    if (ty !== 'str') return { list: [], est: false, cardio: ty === 'cardio', mob: ty === 'mob' };
    if (Array.isArray(ex.muscles) && ex.muscles.length) { const L = ex.muscles.map(x => ({ m: String(x.m || x.name || ''), p: +x.p || 0 })).filter(x => x.m && x.p > 0); const s = L.reduce((a, x) => a + x.p, 0) || 1; return { list: L.map(x => ({ m: x.m, p: x.p / s })), est: false, cardio: false }; }
    const k = String(ex.muscle || '').trim().toLowerCase();
    const hit = LIST().find(m => m.toLowerCase() === k);
    if (hit) return { list: [{ m: hit, p: 1 }], est: true, cardio: false };
    if (ALIAS[k]) return { list: ALIAS[k].map(([m, p]) => ({ m, p: p / 100 })), est: true, cardio: false };
    return { list: [{ m: k ? ex.muscle : 'Non indicato', p: 1 }], est: true, cardio: false };
  }

  /* ripetizioni per serie da testi come "8-10", "12-10-8", "5", "istintiva RPE 8; 5-5-5; istintiva RPE 9", "30''", "AMRAP" */
  const RESTIN = /(?:\bcon\s+)?\b(?:rest(?:[\s-]?pause)?|recupero|pausa)\s*(?:di\s*)?\d+\s*(?:''+|"|″|s\b|sec\w*)|(?:\bcon\s+)?\d+\s*(?:''+|"|″|s\b|sec\w*)\s*(?:di\s+)?(?:rest(?:[\s-]?pause)?|recupero|pausa)\b/gi;
  function repsOf(txt, sets) {
    let s = String(txt ?? '').trim(); const out = { list: [], iso: 0, est: false, rpe: null, min: 0 };
    const rp = [...s.matchAll(/rpe\s*(\d+(?:[.,]\d)?)/gi)].map(m => num(m[1])); if (rp.length) out.rpe = Math.max(...rp);
    s = s.replace(/rpe\s*\d+(?:[.,]\d)?/gi, ' ').replace(/rir\s*\d+/gi, ' ').replace(/@\s*\d+(?:[.,]\d+)?\s*(kg|%)?/gi, ' ').replace(/\d+(?:[.,]\d+)?\s*%/g, ' ');
    /* «6+6+6 con 30'' di rest»: i secondi sono la pausa dentro la serie, le ripetizioni della serie sono la somma */
    const noRest = s.replace(RESTIN, ' '); if (noRest !== s) { s = noRest; const n = /serie/i.test(s) ? null : s.match(/\d+/g); out.est = !n; out.list = Array(Math.max(1, sets)).fill(n ? n.reduce((a, b) => a + +b, 0) : 8); return out; }
    const sec = s.match(/(\d+)\s*(?:''|"|″|s\b|sec|secondi)/i); if (sec) { out.iso = +sec[1]; out.list = Array(Math.max(1, sets)).fill(1); return out; }
    const mn = s.match(/(\d+(?:[.,]\d+)?)\s*(?:'|′|min)/i); if (mn) { out.min = num(mn[1]); out.list = Array(Math.max(1, sets)).fill(0); return out; }
    const segs = s.split(/[;,/]+/).map(x => x.trim()).filter(Boolean); let L = [];
    if (segs.length === 1 && /^\d+\s*[-–÷]\s*\d+$/.test(segs[0]) && sets !== 2) { const [a, b] = segs[0].match(/\d+/g).map(Number); L = Array(Math.max(1, sets)).fill((a + b) / 2); }
    else segs.forEach(g => { const n = g.match(/\d+/g); if (!n) L.push(null); else n.forEach(x => L.push(+x)); });
    if (!L.length) L = [null];
    if (L.length === 1 && sets > 1) L = Array(sets).fill(L[0]);
    else if (L.length < sets) while (L.length < sets) L.push(L[L.length - 1]);
    const known = L.filter(x => x != null); const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 8;
    if (L.some(x => x == null)) out.est = true;
    out.list = L.map(x => x == null ? avg : x); return out;
  }
  const tutRep = t => { const s = String(t || ''); const d = s.match(/\b(\d)[-\s]?(\d)[-\s]?(\d)[-\s]?(\d|x)\b/i); if (d) return { s: [d[1], d[2], d[3], d[4]].reduce((a, x) => a + (+x || 0), 0) || 3, est: false }; const p = s.match(/(\d+)\s*(?:''|"|s\b)/); return { s: 3 + (p ? +p[1] : 0), est: true }; };

  /* una prescrizione (cella di microciclo o esercizio) → valori */
  function parse(i, x) {
    x = x || i; const sets0 = Math.max(0, +x.sets || +i.sets || 0);
    const R = repsOf(x.reps != null && x.reps !== '' ? x.reps : i.reps, sets0);
    const sets = R.list.length > sets0 ? R.list.length : sets0;
    const notes = [x.note, i.note].filter(Boolean).join(' ');
    let pct = num(x.pct) ?? num(i.pct); if (pct == null) { const m = notes.match(/(\d+(?:[.,]\d)?)\s*%/); if (m) pct = num(m[1]); }
    let rpe = num(x.rpe) ?? R.rpe ?? num(i.rpe); if (rpe == null) { const m = notes.match(/rpe\s*(\d+(?:[.,]\d)?)/i); if (m) rpe = num(m[1]); }
    const rirN = (x.note && String(x.note).match(/rir\s*(\d+(?:[.,]\d)?)/i)) || String(x.reps || '').match(/rir\s*(\d+(?:[.,]\d)?)/i);
    const rir0 = rirN ? num(rirN[1]) : num(x.rir) ?? num(i.rir); const rir = rir0 != null ? rir0 : rpe != null ? Math.max(0, 10 - rpe) : null;
    const load = num(x.load) ?? (x === i ? null : num(i.load));
    const reps = R.list.slice(0, sets); while (reps.length < sets) reps.push(reps[reps.length - 1] || 8);
    let pctE = pct, est = R.est;
    if (pctE == null && load && !R.iso && !R.min) { const r = reps.reduce((a, b) => a + b, 0) / (reps.length || 1); pctE = 100 / (1 + (r + (rir ?? 2)) / 30); } // Epley con le ripetizioni in riserva
    return { sets, reps, iso: R.iso, min: R.min || num(i.time) || 0, km: num(i.dist) || 0, load, pct: pctE, pctReal: pct, rpe, rir, est, tut: tutRep(i.tut), rest: num(x.rest) ?? num(i.rest) ?? 60 };
  }

  /* valori di un blocco di serie */
  function vals(v, cardio) {
    const o = {}; const R = v.reps.reduce((a, b) => a + b, 0);
    if (cardio) { o.cmin = v.min ? v.min * v.sets : (v.iso ? v.iso * v.sets / 60 : 0); o.ckm = v.km * Math.max(1, v.sets); o.sets = 0; return o; }
    o.sets = v.sets; o.reps = v.iso ? 0 : R;
    const effKnown = v.rir != null; o.hard = v.rir == null || v.rir <= 3 ? v.sets : 0;
    o.tonn = v.load ? v.reps.reduce((a, r) => a + r * v.load, 0) : null;
    o.rel = v.pct ? R * v.pct / 100 : null;
    o.inol = v.pct && v.pct < 100 ? R / (100 - v.pct) : null;
    o.tut = (v.iso ? v.iso * v.sets : R * v.tut.s) / 60;
    const rir = v.rir ?? 2; o.stim = v.iso ? 0 : v.reps.reduce((a, r) => a + Math.max(0, Math.min(r, 5 - rir)), 0);
    const minutes = (v.iso ? v.iso * v.sets : R * 3) / 60 + v.sets * v.rest / 60; o.srpe = (v.rpe ?? (10 - rir)) * minutes;
    o._pct = v.pct; o._rpe = v.rpe ?? (v.rir != null ? 10 - v.rir : null);
    const pe = v.pctReal == null && v.pct != null; // %1RM stimata
    o._e = { reps: v.est, tonn: v.est, rel: v.est || pe, inol: v.est || pe, pct: pe, hard: !effKnown, stim: true, srpe: !effKnown || v.rpe == null, rpe: v.rpe == null, tut: v.est || (!v.iso && v.tut && v.tut.est) };
    return o;
  }

  const METRICS = [
    { id: 'sets', l: 'Serie allenanti', u: 'serie', d: 'Somma delle serie prescritte. Per gruppo muscolare ogni serie vale la percentuale di coinvolgimento (squat con quadricipiti 45%: 0,45 serie ai quadricipiti), oppure 1 e ½ o la serie intera a scelta.' },
    { id: 'hard', l: 'Serie impegnative (RPE ≥ 7 · RIR ≤ 3)', u: 'serie', d: 'Serie vicine al cedimento: la misura di volume più usata per l\'ipertrofia (Schoenfeld, Ogborn e Krieger 2017; Baz-Valle e coll. 2022). Senza RPE o RIR la serie si conta come impegnativa.' },
    { id: 'reps', l: 'Ripetizioni totali', u: 'rip.', d: 'Serie × ripetizioni. I range (8-10) valgono il valore medio, le piramidi (12-10-8) serie per serie.' },
    { id: 'tonn', l: 'Tonnellaggio (carico × rip. × serie)', u: 'kg', d: 'Volume-load in kg: carico per ripetizioni per serie. Serve il carico in kg nella scheda.' },
    { id: 'rel', l: 'Volume relativo (rip. × %1RM)', u: 'rip. al 100%', d: 'Ripetizioni pesate per l\'intensità relativa: 10 rip. al 75% valgono 7,5. Con solo kg e RPE la %1RM è stimata con Epley e le ripetizioni in riserva.' },
    { id: 'inol', l: 'INOL (intensità × numero di sollevamenti)', u: '', d: 'Rip. / (100 − %1RM) per ogni serie (Hristov 2005). Indicazioni d\'uso: 0,4-1 per esercizio per seduta, 2-3 a settimana.' },
    { id: 'tut', l: 'Tempo sotto tensione', u: 'min', d: 'Ripetizioni × durata della ripetizione dal tempo esecutivo (es. 3-1-1-0 = 5 s). Senza tempo scritto si usano 3 s per ripetizione; isometrie con i secondi indicati.' },
    { id: 'srpe', l: 'Carico interno sRPE (RPE × minuti)', u: 'UA', d: 'Session-RPE di Foster (2001): sforzo percepito × durata stimata (lavoro + recuperi). Unità arbitrarie.' },
    { id: 'stim', l: 'Ripetizioni stimolanti (stima)', u: 'rip.', d: 'Le ultime ~5 ripetizioni prima del cedimento per ogni serie, calcolate dalle ripetizioni in riserva (modello di Beardsley). È una stima, non una misura validata.' },
    { id: 'pct', l: 'Intensità media (%1RM)', u: '%', avg: '_pct', d: 'Media della %1RM pesata sulle serie.' },
    { id: 'rpe', l: 'Sforzo medio (RPE)', u: '', avg: '_rpe', d: 'Media dell\'RPE pesata sulle serie.' },
    { id: 'cmin', l: 'Cardio: minuti', u: 'min', cardio: 1, d: 'Minuti delle sedute di corsa, bici, intervalli.' },
    { id: 'ckm', l: 'Cardio: km', u: 'km', cardio: 1, d: 'Distanza indicata nelle schede.' }
  ];
  const MODES = { pct: 'Percentuali di coinvolgimento', dir: 'Principale 1 · secondario ½', full: 'Serie intera a ogni muscolo coinvolto' };
  const share = (p, mode, top) => mode === 'full' ? (p >= 0.1 ? 1 : 0) : mode === 'dir' ? (p >= top - 1e-9 || p >= 0.4 ? 1 : p >= 0.15 ? 0.5 : 0) : p;

  const addD = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const today = () => new Date().toISOString().slice(0, 10);

  /* righe pianificate: una per esercizio, microciclo e seduta */
  function rowsOf(groups, exById) {
    const rows = [];
    groups.forEach((g, gi) => { const nW = Math.max(1, +g.weeks || 1);
      (g.W || []).forEach(w => { const only = w.cycle && Array.isArray(w.cycle.only) ? w.cycle.only : null;
        for (let k = 0; k < nW; k++) { if (only && !only.includes(k)) continue; const date = g.start ? addD(g.start, k * 7) : null;
          (w.items || []).forEach(i => { const x = nW > 1 && Array.isArray(i.weeks) && i.weeks[k] ? i.weeks[k] : i; const exId = i.exw && i.exw[k] ? i.exw[k] : i.ex; const ex = exById(exId) || { name: '?' };
            const v = parse(i, x), M = musOf(ex, !!v.load); if (M.mob) { rows.push({ gi, k, date, wid: w.id, ex: +exId, exName: ex.name, mus: M, mob: true, cardio: false, v: {}, done: false }); return; } rows.push({ gi, k, date, wid: w.id, wname: w.name, ex: +exId, exName: ex.name, mus: M, cardio: M.cardio, deload: !!x.deload, v: vals(v, M.cardio), done: false }); }); } }); });
    return rows;
  }
  /* righe svolte dai workout_logs (serie completate o con ripetizioni scritte) */
  function doneRows(logs, groups, exById) {
    const rows = [];
    (logs || []).forEach(l => { const d = String(l.done_at || '').slice(0, 10); if (!d) return; const sl = slotOf(groups, d);
      (Array.isArray(l.data) ? l.data : []).forEach(x => { const ex = exById(x.ex) || { name: x.name || '?' }; const M = musOf(ex, (x.sets || []).some(s => num(s && s.load))); if (M.mob) return;
        const S = (x.sets || []).filter(s => s && (s.done || (s.reps !== '' && s.reps != null))); if (!S.length) return;
        const reps = S.map(s => num(s.reps) ?? 0), loads = S.map(s => num(s.load));
        const o = M.cardio ? { cmin: 0, ckm: 0, sets: 0 } : { sets: S.length, hard: S.length, reps: reps.reduce((a, b) => a + b, 0), tonn: loads.some(Boolean) ? S.reduce((a, s, j) => a + reps[j] * (loads[j] || 0), 0) : null, rel: null, inol: null, tut: reps.reduce((a, b) => a + b, 0) * 3 / 60, stim: null, srpe: null, _e: { tut: true } };
        rows.push({ gi: sl ? sl.gi : -1, k: sl ? sl.k : -1, date: d, wid: l.workout_id, wname: l.name, ex: +x.ex, exName: ex.name, mus: M, cardio: M.cardio, v: o, done: true }); }); });
    return rows;
  }
  function slotOf(groups, d) { for (let gi = 0; gi < groups.length; gi++) { const g = groups[gi]; if (!g.start) continue; const n = Math.floor((new Date(d + 'T12:00:00') - new Date(g.start + 'T12:00:00')) / (7 * 864e5)); if (n >= 0 && n < Math.max(1, +g.weeks || 1)) return { gi, k: n }; } return null; }

  const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  function bucketKey(r, per, groups) {
    if (per === 'all') return 'all';
    if (per === 'meso') return r.gi < 0 ? null : 'g' + r.gi;
    if (per === 'month') return r.date ? r.date.slice(0, 7) : null;
    return r.gi < 0 ? null : r.gi + ':' + r.k;
  }
  function buckets(groups, per) {
    if (per === 'all') return [{ key: 'all', l: 'Tutto' }];
    if (per === 'meso') return groups.map((g, gi) => ({ key: 'g' + gi, l: g.name || 'Mesociclo ' + (gi + 1), sub: g.start ? fD(g.start) : '' }));
    if (per === 'month') { const s = new Set(); groups.forEach(g => { if (!g.start) return; for (let k = 0; k < Math.max(1, +g.weeks || 1); k++) s.add(addD(g.start, k * 7).slice(0, 7)); }); return [...s].sort().map(m => ({ key: m, l: MESI[+m.slice(5) - 1] + ' ' + m.slice(0, 4) })); }
    const B = []; groups.forEach((g, gi) => { for (let k = 0; k < Math.max(1, +g.weeks || 1); k++) B.push({ key: gi + ':' + k, l: 'Micro ' + (k + 1), sub: (groups.length > 1 ? (g.name || 'Meso ' + (gi + 1)) + ' · ' : '') + (g.start ? fD(addD(g.start, k * 7)) : ''), gi, k, de: isDe(g, k) }); }); return B;
  }
  const isDe = (g, k) => { const c = g.cyc || (g.W && g.W[0] && g.W[0].cycle); const mc = c && c.micro && c.micro[k]; if (mc) return !!mc.deload; return (g.W || []).some(w => (w.items || []).some(i => i.weeks && i.weeks[k] && i.weeks[k].deload)); };
  const fD = d => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });

  /* totale e per muscolo di una metrica su un insieme di righe */
  function calc(rows, metric, mode) {
    const M = METRICS.find(x => x.id === metric) || METRICS[0]; const by = {}; let tot = 0, wsum = 0, est = false, miss = 0, n = 0;
    rows.forEach(r => { if (r.mob || !!M.cardio !== !!r.cardio) return; const v = r.v; n++;
      if (M.avg) { const a = v[M.avg]; if (a == null) { miss++; return; } if (v._e && v._e[metric]) est = true; const w = v.sets || 1; tot += a * w; wsum += w; r.mus.list.forEach(x => { const s = share(x.p, mode, Math.max(...r.mus.list.map(y => y.p))) * w; if (!s) return; const b = by[x.m] || (by[x.m] = { v: 0, w: 0 }); b.v += a * s; b.w += s; }); return; }
      const val = v[metric]; if (val == null) { miss++; return; } if (v._e && v._e[metric]) est = true; tot += val;
      if (M.cardio) return; const top = Math.max(...r.mus.list.map(y => y.p));
      r.mus.list.forEach(x => { const s = metric === 'sets' || metric === 'hard' ? share(x.p, mode, top) : x.p; if (!s) return; const b = by[x.m] || (by[x.m] = { v: 0, w: 0, ex: new Set() }); b.v += val * s; b.ex.add(r.ex); }); });
    if (M.avg) { Object.values(by).forEach(b => { b.v = b.w ? b.v / b.w : 0; }); tot = wsum ? tot / wsum : 0; }
    const sum = Object.values(by).reduce((a, b) => a + b.v, 0) || 1;
    const list = Object.entries(by).map(([m, b]) => ({ m, v: b.v, rel: M.avg ? null : b.v / sum * 100, nex: b.ex ? b.ex.size : null })).sort((a, b) => b.v - a.v);
    return { tot, list, est, miss, n, M };
  }

  const fmt = (v, id) => { if (v == null || !isFinite(v)) return '—'; if (id === 'tonn') return v >= 10000 ? (v / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' t' : Math.round(v).toLocaleString('it-IT') + ' kg'; if (id === 'inol' || id === 'rpe') return v.toLocaleString('it-IT', { maximumFractionDigits: 2 }); if (id === 'sets' || id === 'hard' || id === 'tut' || id === 'ckm') return v.toLocaleString('it-IT', { maximumFractionDigits: 1 }); if (id === 'pct') return v.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + '%'; return Math.round(v).toLocaleString('it-IT'); };

  /* obiettivi di serie settimanali per muscolo (prefs.volT, poi localStorage), di base 10-20 */
  const DEF_T = [10, 20];
  const targets = () => { const p = window.DC && DC.prof && DC.prof.prefs; if (p && p.volT && typeof p.volT === 'object') return p.volT; try { return JSON.parse(localStorage.getItem('volT') || '{}') || {}; } catch (e) { return {}; } };
  const tOf = m => { const t = targets()[m] || targets()._all; return Array.isArray(t) && t.length === 2 ? t : DEF_T; };
  async function saveTargets(T) { try { localStorage.setItem('volT', JSON.stringify(T)); } catch (e) {} const dc = window.DC; if (!(dc && dc.sb && dc.me && dc.prof)) return; const prefs = Object.assign({}, dc.prof.prefs || {}, { volT: T }); dc.prof.prefs = prefs; try { await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); } catch (e) {} }

  /* riga compatta per l'editor della scheda: volume del microciclo mostrato */
  /* serie per muscolo di una seduta, come «Volume totale serie» di Coach Plus ma con le percentuali */
  function chips(W, k, exById, mode) {
    const g = { W: [W], weeks: Math.max(1, +W.weeks || 1), start: W.start_date }; const R = rowsOf([g], exById).filter(r => r.k === (k || 0));
    const s = calc(R, 'sets', mode || 'pct'); if (!s.list.length) return '';
    css(); // lo stile serve anche qui, prima arrivava solo aprendo la finestra Volume
    return `<div class="volChips" title="Serie per gruppo muscolare in questa seduta (percentuali di coinvolgimento)">${s.list.filter(x => x.v >= 0.05).map(x => `<span>${esc(x.m)} <b>${fmt(x.v, 'sets')}</b></span>`).join('')}</div>`;
  }
  function line(W, k, exById) {
    const g = { W: [W], weeks: Math.max(1, +W.weeks || 1), start: W.start_date }; const R = rowsOf([g], exById).filter(r => r.k === (k || 0));
    if (!R.length) return '';
    const s = calc(R, 'sets', 'pct'), t = calc(R, 'tonn', 'pct'), r = calc(R, 'reps', 'pct');
    const top = s.list.slice(0, 3).map(x => esc(x.m) + ' ' + fmt(x.v, 'sets')).join(' · ');
    return `<span class="volLine">📊 ${fmt(s.tot, 'sets')} serie · ${fmt(r.tot, 'reps')} rip.${t.tot ? ' · ' + fmt(t.tot, 'tonn') : ''}${top ? ' · ' + top : ''}</span>`;
  }

  function css() {
    if (document.getElementById('volCss')) return; const st = document.createElement('style'); st.id = 'volCss'; st.textContent = `
.tr-ov.volOv{padding:0;align-items:stretch;z-index:1300}
.volOv>.tr-bx{max-width:none;width:100%;max-height:none;height:100%;border-radius:0;padding:0 0 calc(var(--sab,0px) + 18px);overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box}
.volH{position:sticky;top:0;z-index:4;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 14px 8px;display:flex;flex-direction:column;gap:8px}
.volT{display:flex;align-items:center;gap:8px}.volT h2{margin:0;font-size:18px;flex:1;min-width:0;line-height:1.25}
.volT button,.volBk button,.volCtl button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:38px;min-width:38px;padding:4px 12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.volTb{display:flex;gap:6px}.volTb button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:38px;padding:4px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}.volTb button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.volCtl{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.volCtl label{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:700;color:var(--mut,#666);flex:1 1 180px;min-width:0}
.volCtl select{min-height:42px;border:1.5px solid var(--line);border-radius:10px;padding:4px 8px;font:inherit;font-size:14px;background:var(--bg);color:var(--tx,inherit);max-width:100%}
.volBk{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.volBk::-webkit-scrollbar{display:none}
.volBk button{flex:0 0 auto;font-weight:600;font-size:13px;min-height:34px;white-space:nowrap}
.volBk button small{display:block;font-size:10.5px;font-weight:400;opacity:.8}
.volBk button.on,.volCtl button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}.volBk button.de{border-style:dashed}
.volW{padding:12px 14px;display:grid;gap:14px;max-width:1200px;margin:0 auto;box-sizing:border-box;width:100%}
.volCards{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.volCard{border:1.5px solid var(--line);border-radius:14px;padding:9px 11px;background:var(--bg);text-align:left;color:inherit;font:inherit;cursor:pointer;min-width:0}
.volCard.on{border-color:var(--blu);box-shadow:0 0 0 2px var(--blu) inset}
.volCard small{display:block;font-size:11.5px;color:var(--mut,#666);line-height:1.25}.volCard b{display:block;font-size:19px;margin-top:3px}.volCard i{font-style:normal;font-size:11.5px;color:var(--mut,#666)}
.volSec{border:1px solid var(--line);border-radius:16px;background:var(--bg);box-shadow:0 2px 10px rgba(0,0,0,.05);padding:12px;min-width:0}
.volSec h3{margin:0 0 4px;font-size:16px}.volSec .note{margin:0 0 8px;font-size:12.5px}
.volM{display:grid;grid-template-columns:minmax(96px,150px) 1fr auto;gap:4px 10px;align-items:center;font-size:13.5px}
.volM .nm{border:0;background:none;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;font-weight:600;overflow-wrap:anywhere}
.volM .nm.on{color:var(--blu);text-decoration:underline}
.volBar{position:relative;height:16px;border-radius:8px;background:var(--ice,#eef5ff);overflow:hidden}
.volBar span{position:absolute;left:0;top:0;bottom:0;background:var(--blu);border-radius:8px}
.volBar em{position:absolute;top:-2px;bottom:-2px;border-left:2px dashed var(--tx,#333);opacity:.45}
.volM .vv{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.volM .vv small{display:block;font-size:11px;color:var(--mut,#666)}
.volM .lo{color:#b26a00}.volM .ok{color:#1b7f3b}.volM .hi{color:#c62828}
.volCh{width:100%;overflow-x:auto}.volCh svg{display:block;min-width:100%}
.volCh text{font-size:11px;fill:var(--mut,#666)}
.volLg{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--mut,#666);margin-top:4px}.volLg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:-2px}
.volEx{width:100%;border-collapse:collapse;font-size:13px}.volEx td,.volEx th{padding:6px 4px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.volEx td.n{text-align:right;white-space:nowrap}
.volEx small{color:var(--mut,#666)}
.volTg{display:grid;grid-template-columns:1fr 70px 70px;gap:6px;align-items:center;font-size:13.5px}.volTg input{min-height:38px;border:1.5px solid var(--line);border-radius:9px;text-align:center;font:inherit;width:100%;box-sizing:border-box;background:var(--bg);color:inherit}
.volLine{font-size:12.5px;color:var(--mut,#666);font-weight:600;margin-left:6px}
.volChips{display:flex;flex-wrap:wrap;gap:5px;margin:4px 0 6px}.volChips span{background:var(--ice,#eef5ff);border-radius:99px;padding:2px 9px;font-size:12px;color:var(--tx,inherit)}
.pgvCol .volChips{padding:6px 12px 0;margin:0}
.volTgl{display:inline-flex;gap:4px;margin-left:auto}.volTgl button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:32px;padding:2px 10px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.volTgl button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
@media (max-width:700px){.volH{position:static}.volT{position:sticky;top:0;background:var(--bg);z-index:5;padding:6px 0}.volT h2{font-size:15.5px}.volW{padding:10px}.volCards{grid-template-columns:repeat(2,minmax(0,1fr))}.volM{grid-template-columns:minmax(84px,118px) 1fr auto;font-size:13px}.volCtl label{flex:1 1 140px}}
`; document.head.appendChild(st);
  }

  /* opts: { title, groups:[{W,weeks,start,name,cyc}], exById, cur:{gi,k}, clientId, logs? } */
  function open(opts) {
    css(); const exById = opts.exById || (() => null); const groups = opts.groups || [];
    const P = rowsOf(groups, exById); let D = (opts.logs ? doneRows(opts.logs, groups, exById) : null);
    const S = (() => { try { return JSON.parse(localStorage.getItem('volUi') || '{}') || {}; } catch (e) { return {}; } })();
    let metric = S.metric || 'sets', per = S.per || 'micro', mode = S.mode || 'pct', show = S.show || 'plan', mus = '', bk = null, exOpen = false, tgOpen = false, exF = '', rf = 0, rt = null, chartAll = !!S.chartAll;
    const ML = buckets(groups, 'micro'), MI = Object.fromEntries(ML.map((b, j) => [b.key, j])); const rtv = () => Math.min(ML.length - 1, rt == null ? ML.length - 1 : rt);
    const save = () => { try { localStorage.setItem('volUi', JSON.stringify({ metric, per, mode, show, chartAll })); } catch (e) {} };
    const o = document.createElement('div'); o.className = 'tr-ov volOv'; o.innerHTML = '<div class="tr-bx" role="dialog" aria-label="Volume e lavoro"></div>'; document.body.appendChild(o); const bx = o.firstChild;
    o.addEventListener('click', e => { if (e.target === o) o.remove(); });
    const close = () => { o.remove(); if (opts.onClose) opts.onClose(); };
    const B = () => per === 'range' ? [{ key: 'range', l: 'Microcicli ' + (rf + 1) + '-' + (rtv() + 1) }] : buckets(groups, per);
    const curKey = () => { const L = B(); if (bk && L.some(b => b.key === bk)) return bk; if (per === 'range') return 'range'; const c = opts.cur || { gi: 0, k: 0 }; let key = per === 'micro' ? c.gi + ':' + c.k : per === 'meso' ? 'g' + c.gi : per === 'month' ? (groups[c.gi] && groups[c.gi].start ? addD(groups[c.gi].start, c.k * 7).slice(0, 7) : (L[0] || {}).key) : 'all'; if (!L.some(b => b.key === key)) key = (L.find(b => per === 'month' ? b.key === today().slice(0, 7) : false) || L[0] || {}).key; return key; };
    const inBp = (rows, key, p) => rows.filter(r => bucketKey(r, p, groups) === key);
    const inB = (rows, key) => per === 'range' ? rows.filter(r => { const i = MI[r.gi + ':' + r.k]; return i != null && i >= rf && i <= rtv(); }) : inBp(rows, key, per);
    /* «Nel tempo»: evoluzione di volume, intensità e densità sul programma o su tutto lo storico (trainstats.js) */
    let tab = 'per';
    const tabs = () => window.TSTAT ? `<div class="volTb" role="group" aria-label="Vista"><button type="button" data-vtab="per" class="${tab === 'per' ? 'on' : ''}">Per periodo</button><button type="button" data-vtab="time" class="${tab === 'time' ? 'on' : ''}">📈 Nel tempo</button></div>` : '';
    const drawTime = () => { const g = groups[(opts.cur || {}).gi || 0] || groups[0], w = g && (g.W || [])[0];
      bx.innerHTML = `<div class="volH"><div class="volT"><h2>📊 Volume e lavoro · ${esc(opts.title || 'Programma')}</h2><button type="button" data-vx aria-label="Chiudi">✕</button></div>${tabs()}</div><div class="volW"><div data-vtime></div></div>`;
      TSTAT.mount(bx.querySelector('[data-vtime]'), { cid: opts.clientId || null, groups, exById, wid: w && w.id, name: opts.clientId ? opts.name || '' : '' }); };
    const draw = () => {
      if (tab === 'time') return; // gli allenamenti svolti possono arrivare dopo: la vista nel tempo legge i suoi
      const L = B(), key = curKey(); bk = key; const bi = L.findIndex(b => b.key === key);
      const PP = exF ? P.filter(r => r.ex === +exF) : P, DD = D ? (exF ? D.filter(r => r.ex === +exF) : D) : null;
      const rowsP = inB(PP, key), rowsD = DD ? inB(DD, key) : [];
      const src = show === 'done' ? rowsD : rowsP; const C = calc(src, metric, mode), Cd = D && show === 'both' ? calc(rowsD, metric, mode) : null;
      const prev = bi > 0 ? calc(show === 'done' ? inB(DD || [], L[bi - 1].key) : inB(PP, L[bi - 1].key), metric, mode) : null;
      const hasCardio = P.some(r => r.cardio); const noPct = new Set(P.filter(r => r.mus.est && !r.cardio && !r.mob).map(r => r.ex)).size, nMob = new Set(P.filter(r => r.mob).map(r => r.ex)).size;
      const cards = ['sets', 'hard', 'reps', 'tonn', 'rel', 'inol', 'tut', 'srpe', 'stim', 'pct', 'rpe'].concat(hasCardio ? ['cmin'] : []).concat(P.some(r => r.cardio && r.v.ckm) ? ['ckm'] : []).map(id => { const c = calc(src, id, mode), m = METRICS.find(x => x.id === id); return `<button type="button" class="volCard${id === metric ? ' on' : ''}" data-vm="${id}" title="${esc(m.d)}"><small>${esc(m.l)}</small><b>${c.est && c.tot ? '≈ ' : ''}${fmt(c.tot, id)}</b>${c.miss && !c.tot ? '<i>manca il dato</i>' : c.miss ? `<i>${c.miss} senza dato</i>` : ''}</button>`; }).join('');
      const isSets = metric === 'sets' || metric === 'hard', weekly = per === 'micro' && isSets && show !== 'done' || (per === 'micro' && isSets);
      const maxV = Math.max(1e-9, ...C.list.map(x => x.v), ...(weekly ? C.list.map(x => tOf(x.m)[1]) : []), ...(Cd ? Cd.list.map(x => x.v) : []));
      const pv = prev ? Object.fromEntries(prev.list.map(x => [x.m, x.v])) : {};
      const mRows = C.M.cardio ? '<p class="note">Il cardio non si divide fra i muscoli: vedi il totale qui sopra e il grafico nel tempo.</p>' : C.list.length ? `<div class="volM">${C.list.map(x => { const t = weekly ? tOf(x.m) : null, cl = t ? (x.v < t[0] ? 'lo' : x.v > t[1] ? 'hi' : 'ok') : '', d = pv[x.m], dl = d ? Math.round((x.v - d) / d * 100) : null, dn = Cd ? (Cd.list.find(y => y.m === x.m) || {}).v : null;
        return `<button type="button" class="nm${mus === x.m ? ' on' : ''}" data-vmu="${esc(x.m)}">${esc(x.m)}</button><div class="volBar" title="${t ? 'obiettivo ' + t[0] + '-' + t[1] + ' serie a settimana' : ''}"><span style="width:${Math.min(100, x.v / maxV * 100).toFixed(1)}%"></span>${t ? `<em style="left:${(t[0] / maxV * 100).toFixed(1)}%"></em><em style="left:${Math.min(99.5, t[1] / maxV * 100).toFixed(1)}%"></em>` : ''}${dn != null ? `<span style="width:${Math.min(100, dn / maxV * 100).toFixed(1)}%;background:#12b886;height:5px;top:auto;bottom:0;border-radius:3px"></span>` : ''}</div><div class="vv ${cl}">${fmt(x.v, metric)}<small>${x.rel != null ? x.rel.toFixed(0) + '% del totale' : ''}${x.nex ? ' · ' + x.nex + (x.nex === 1 ? ' esercizio' : ' esercizi') : ''}${dl != null && isFinite(dl) ? ` · ${dl > 0 ? '+' : ''}${dl}%` : ''}${dn != null ? ' · svolto ' + fmt(dn, metric) : ''}${t ? (cl === 'lo' ? ' · sotto ' + t[0] : cl === 'hi' ? ' · sopra ' + t[1] : ' · in obiettivo') : ''}</small></div>`; }).join('')}</div>` : `<p class="note">${C.miss ? 'Per questa misura manca il dato nelle schede (es. il carico in kg per il tonnellaggio, la %1RM o l\'RPE per INOL).' : 'Nessun esercizio in questo periodo.'}</p>`;
      /* grafico nel tempo: tutti i periodi, pianificato (barre) e svolto (punti), del muscolo scelto o del totale */
      const CL = per === 'range' ? ML.slice(rf, rtv() + 1) : L, cIn = per === 'range' ? (rows, k) => inBp(rows, k, 'micro') : inB;
      const series = CL.map(b => { const c = calc(cIn(PP, b.key), metric, mode), d = DD ? calc(cIn(DD, b.key), metric, mode) : null; const pick = c2 => !c2 ? null : mus ? ((c2.list.find(x => x.m === mus) || {}).v ?? 0) : c2.tot; return { b, p: show === 'done' ? null : pick(c), d: d && show !== 'plan' ? (d.n ? pick(d) : null) : null }; });
      const mx = Math.max(1e-9, ...series.map(s => Math.max(s.p || 0, s.d || 0))); const bw = 34, gap = 10, H = 150, W0 = Math.max(320, series.length * (bw + gap) + 20);
      const PAL = ['#1c7ed6', '#e64980', '#2f9e44', '#f08c00', '#7048e8', '#0ca678', '#d6336c', '#495057', '#1098ad', '#e8590c'];
      const topM = C.M.cardio ? [] : calc([].concat(...CL.map(b => cIn(show === 'done' ? (DD || []) : PP, b.key))), metric, mode).list.slice(0, 10).map(x => x.m);
      const lines = chartAll && !C.M.cardio ? (() => { const val = CL.map(b => Object.fromEntries(calc(show === 'done' ? cIn(DD || [], b.key) : cIn(PP, b.key), metric, mode).list.map(x => [x.m, x.v])));
        const mxL = Math.max(1e-9, ...val.flatMap(v => topM.map(m => v[m] || 0))); const bw2 = 44, H2 = 160, W2 = Math.max(320, CL.length * bw2 + 30);
        return `<svg width="${W2}" height="${H2 + 22}" viewBox="0 0 ${W2} ${H2 + 22}" role="img" aria-label="Tutti i muscoli nel tempo">${topM.map((m, j) => `<polyline fill="none" stroke="${PAL[j % PAL.length]}" stroke-width="${mus === m ? 4 : 2.2}" stroke-linejoin="round" points="${val.map((v, i) => (20 + i * bw2) + ',' + (H2 - (v[m] || 0) / mxL * H2 + 4).toFixed(1)).join(' ')}"/>${val.map((v, i) => `<circle cx="${20 + i * bw2}" cy="${(H2 - (v[m] || 0) / mxL * H2 + 4).toFixed(1)}" r="3" fill="${PAL[j % PAL.length]}"><title>${esc(m)} · ${esc(CL[i].l)}: ${esc(fmt(v[m] || 0, metric))}</title></circle>`).join('')}`).join('')}${CL.map((b, i) => `<text x="${20 + i * bw2}" y="${H2 + 18}" text-anchor="middle">${esc(b.l.replace('Micro ', 'M'))}</text>`).join('')}</svg><div class="volLg">${topM.map((m, j) => `<span><i style="background:${PAL[j % PAL.length]}"></i>${esc(m)}</span>`).join('')}</div>`; })() : '';
      const svg = `<svg width="${W0}" height="${H + 34}" viewBox="0 0 ${W0} ${H + 34}" role="img" aria-label="Andamento nel tempo">${series.map((s, j) => { const x = 10 + j * (bw + gap), hp = s.p != null ? s.p / mx * H : 0, hd = s.d != null ? s.d / mx * H : null;
        return `<g data-vbk="${esc(s.b.key)}" style="cursor:pointer"><rect x="${x}" y="0" width="${bw}" height="${H}" fill="transparent"/>${s.p != null ? `<rect x="${x}" y="${(H - hp).toFixed(1)}" width="${bw}" height="${hp.toFixed(1)}" rx="5" fill="var(--blu)" opacity="${s.b.key === key ? 1 : s.b.de ? .35 : .6}"/>` : ''}${hd != null ? `<circle cx="${x + bw / 2}" cy="${(H - hd).toFixed(1)}" r="5" fill="#12b886" stroke="var(--bg)" stroke-width="2"/>` : ''}<text x="${x + bw / 2}" y="${H + 14}" text-anchor="middle">${esc(s.b.l.replace('Micro ', 'M'))}</text>${s.p ? `<text x="${x + bw / 2}" y="${H + 28}" text-anchor="middle">${esc(fmt(s.p, metric).replace(' kg', ''))}</text>` : ''}</g>`; }).join('')}</svg>`;
      /* per esercizio nel periodo */
      const exAgg = {}; src.forEach(r => { if (r.mob || !!r.cardio !== !!C.M.cardio) return; const a = exAgg[r.ex] || (exAgg[r.ex] = { n: r.exName, rows: [], mus: r.mus }); a.rows.push(r); });
      const exHtml = Object.values(exAgg).map(a => ({ a, c: calc(a.rows, metric, mode) })).sort((x, y) => y.c.tot - x.c.tot).map(({ a, c }) => `<tr><td><b>${esc(a.n)}</b><br><small>${a.mus.cardio ? 'cardio' : a.mus.list.map(x => esc(x.m) + ' ' + Math.round(x.p * 100) + '%').join(' · ')}${a.mus.est && !a.mus.cardio ? ' (gruppo principale, percentuali da inserire)' : ''}</small></td><td class="n">${c.est ? '≈ ' : ''}${fmt(c.tot, metric)}</td></tr>`).join('');
      const tg = tgOpen ? `<div class="volSec"><h3>Obiettivi di serie a settimana per muscolo</h3><p class="note">Di base 10-20 serie a settimana per gruppo muscolare (Schoenfeld, Ogborn e Krieger 2017: almeno 10; Baz-Valle e coll. 2022: 12-20). Valgono per tutti i tuoi clienti e li puoi cambiare.</p><div class="volTg"><b>Muscolo</b><b>Min</b><b>Max</b>${LIST().map(m => { const t = tOf(m); return `<span>${esc(m)}</span><input data-tgm="${esc(m)}" data-i="0" value="${t[0]}" inputmode="numeric" aria-label="${esc(m)} minimo"><input data-tgm="${esc(m)}" data-i="1" value="${t[1]}" inputmode="numeric" aria-label="${esc(m)} massimo">`; }).join('')}</div><div class="volCtl" style="margin-top:10px"><button type="button" data-vtg-save class="on">Salva obiettivi</button><button type="button" data-vtg-x>Chiudi</button></div></div>` : '';
      bx.innerHTML = `<div class="volH"><div class="volT"><h2>📊 Volume e lavoro · ${esc(opts.title || 'Programma')}</h2><button type="button" data-vx aria-label="Chiudi">✕</button></div>${tabs()}
        <div class="volCtl"><label>Misura<select id="volMet">${METRICS.filter(m => !m.cardio || hasCardio).map(m => `<option value="${m.id}" ${m.id === metric ? 'selected' : ''}>${esc(m.l)}</option>`).join('')}</select></label><label>Periodo<select id="volPer">${[['micro', 'Microciclo (settimana)'], ['month', 'Mese'], ['meso', 'Mesociclo'], ['range', 'Intervallo di microcicli'], ['all', 'Tutto il programma']].map(([v, l]) => `<option value="${v}" ${v === per ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Serie per muscolo<select id="volMode">${Object.entries(MODES).map(([v, l]) => `<option value="${v}" ${v === mode ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${per === 'range' ? `<label>Dal microciclo<select id="volRf">${ML.map((b, j) => `<option value="${j}" ${j === rf ? 'selected' : ''}>${esc(b.l + (b.sub ? ' · ' + b.sub : ''))}</option>`).join('')}</select></label><label>Al microciclo<select id="volRt">${ML.map((b, j) => `<option value="${j}" ${j === rtv() ? 'selected' : ''}>${esc(b.l + (b.sub ? ' · ' + b.sub : ''))}</option>`).join('')}</select></label>` : ''}<label>Esercizio<select id="volEx"><option value="">Tutti gli esercizi</option>${[...new Map(P.filter(r => !r.mob).map(r => [r.ex, r.exName])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'it')).map(([id, n]) => `<option value="${id}" ${String(id) === String(exF) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${D ? `<label>Mostra<select id="volShow">${[['plan', 'Pianificato'], ['done', 'Svolto dal cliente'], ['both', 'Pianificato e svolto']].map(([v, l]) => `<option value="${v}" ${v === show ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}</div>
        ${L.length > 1 ? `<div class="volBk">${L.map(b => `<button type="button" data-vbk="${esc(b.key)}" class="${b.key === key ? 'on' : ''}${b.de ? ' de' : ''}">${esc(b.l)}${b.de ? ' ↓' : ''}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</button>`).join('')}</div>` : ''}</div>
        <div class="volW">
          <div class="volCards">${cards}</div>
          <div class="volSec"><h3>${esc(C.M.l)} per gruppo muscolare${weekly ? ' · obiettivo settimanale' : ''}</h3><p class="note">${esc(C.M.d)}${isSets ? ' Conteggio: ' + esc(MODES[mode]) + '.' : ''} Valore assoluto, quota sul totale (relativo)${prev ? ' e differenza col periodo prima' : ''}. Tocca un muscolo per il suo andamento nel tempo.</p>${mRows}${weekly ? '<div class="volCtl" style="margin-top:8px"><button type="button" data-vtg>Obiettivi per muscolo</button></div>' : ''}</div>
          ${tg}
          <div class="volSec"><h3 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>Nel tempo · ${chartAll ? 'tutti i muscoli' : mus ? esc(mus) : 'totale'} · ${esc(C.M.l)}</span>${C.M.cardio ? '' : `<span class="volTgl"><button type="button" data-vca="0" class="${chartAll ? '' : 'on'}">Barre</button><button type="button" data-vca="1" class="${chartAll ? 'on' : ''}">Tutti i muscoli</button></span>`}</h3><p class="note">${show === 'done' ? 'Svolto dal cliente' : 'Progressione prevista dalla scheda'}${D && show === 'both' ? ' (barre) e svolto dal cliente (punti verdi)' : ''}, ${per === 'micro' ? 'microciclo per microciclo' : per === 'month' ? 'mese per mese' : per === 'meso' ? 'mesociclo per mesociclo' : 'sul totale'}. ${chartAll ? 'Una linea per muscolo, i 10 con più lavoro: tieni il dito o il mouse su un punto per il valore.' : 'Barre chiare = scarico. Tocca una barra per aprire quel periodo.'}${mus ? ' <a href="#" data-vmu="">Torna al totale</a>' : ''}</p><div class="volCh">${chartAll && lines ? lines : svg}</div>${D && show === 'both' ? '<div class="volLg"><span><i style="background:var(--blu)"></i>Pianificato</span><span><i style="background:#12b886;border-radius:50%"></i>Svolto</span></div>' : ''}</div>
          <div class="volSec"><h3 style="display:flex;align-items:center;gap:8px"><span style="flex:1">Per esercizio</span><button type="button" class="chip" data-vex>${exOpen ? 'Chiudi' : 'Apri'}</button></h3>${exOpen ? `<table class="volEx">${exHtml || '<tr><td>Nessun esercizio.</td></tr>'}</table>` : `<p class="note">${Object.keys(exAgg).length} esercizi in questo periodo con il loro valore e i muscoli coinvolti.</p>`}</div>
          <p class="note">≈ = valore stimato: manca un dato nella scheda (carico, %1RM, RPE/RIR o tempo esecutivo) e si usa la stima indicata nella spiegazione della misura.${noPct ? ` ${noPct} esercizi non hanno ancora le percentuali di coinvolgimento: per loro conta il gruppo muscolare principale.` : ''}${nMob ? ` ${nMob} esercizi di stretching, mobilità o neurodinamica non entrano nel volume allenante.` : ''}${opts.logs == null && opts.clientId ? ' Carico gli allenamenti svolti…' : ''}</p>
        </div>`;
    };
    bx.addEventListener('click', async e => { const t = e.target;
      if (t.closest('[data-vx]')) return close();
      const tb = t.closest('[data-vtab]'); if (tb) { if (tab === tb.dataset.vtab) return; tab = tb.dataset.vtab; bx.scrollTop = 0; return tab === 'time' ? drawTime() : draw(); }
      const m = t.closest('[data-vm]'); if (m) { metric = m.dataset.vm; save(); return draw(); }
      const b = t.closest('[data-vbk]'); if (b) { bk = b.dataset.vbk; return draw(); }
      const u = t.closest('[data-vmu]'); if (u) { e.preventDefault(); mus = mus === u.dataset.vmu ? '' : u.dataset.vmu; return draw(); }
      if (t.closest('[data-vex]')) { exOpen = !exOpen; return draw(); }
      const ca = t.closest('[data-vca]'); if (ca) { chartAll = ca.dataset.vca === '1'; save(); return draw(); }
      if (t.closest('[data-vtg]')) { tgOpen = true; return draw(); }
      if (t.closest('[data-vtg-x]')) { tgOpen = false; return draw(); }
      if (t.closest('[data-vtg-save]')) { const T = Object.assign({}, targets()); bx.querySelectorAll('[data-tgm]').forEach(x => { const k = x.dataset.tgm, v = Math.max(0, +x.value || 0); const a = (T[k] || tOf(k)).slice(); a[+x.dataset.i] = v; T[k] = a; }); await saveTargets(T); tgOpen = false; draw(); }
    });
    bx.addEventListener('change', e => { const t = e.target;
      if (t.id === 'volMet') metric = t.value; else if (t.id === 'volPer') { per = t.value; bk = null; } else if (t.id === 'volMode') mode = t.value; else if (t.id === 'volShow') show = t.value; else if (t.id === 'volEx') { exF = t.value; return draw(); } else if (t.id === 'volRf') { rf = +t.value; if (rtv() < rf) rt = rf; return draw(); } else if (t.id === 'volRt') { rt = +t.value; if (rt < rf) rf = rt; return draw(); } else return; save(); draw(); });
    draw();
    /* allenamenti svolti dal cliente: letti a parte (la lista del coach ha solo gli ultimi 30) */
    if (!opts.logs && opts.clientId && window.DC && DC.sb) {
      (async () => { try { const r = await DC.sb.from('workout_logs').select('id,workout_id,name,done_at,data').eq('client_id', opts.clientId).order('done_at', { ascending: false }).limit(400); if (!r.error && o.isConnected) { D = doneRows(r.data || [], groups, exById); opts.logs = r.data || []; draw(); } else if (o.isConnected) { opts.logs = []; draw(); } } catch (x) { opts.logs = []; if (o.isConnected) draw(); } })();
    }
    return o;
  }

  window.VOL = { open, line, chips, calc, rowsOf, doneRows, parse, repsOf, musOf, typeOf, share, METRICS, MODES, buckets, targets: () => targets() };
})();
