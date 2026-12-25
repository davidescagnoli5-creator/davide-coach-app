/* Andamento dell'allenamento nel tempo (Davide 25/12).
   Per ogni cliente, dall'inizio alla fine o per un solo programma: linee di evoluzione per gruppo muscolare, riquadri, flusso,
   mappa di calore e tabella di volume, intensità, densità, carico interno e frequenza, pianificati e svolti, più il confronto volume/carico.
   Si apre da: finestra «Volume e lavoro» → «Nel tempo» (volume.js) e scheda cliente → «Andamento allenamento» (coachapp.js).
   Riusa le regole di volume.js (VOL.parse, VOL.musOf, VOL.share). Solo lettura: non scrive nulla.
   window.TSTAT = { mount, load, build, frame, setOf, METRICS } */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { if (v === '' || v == null) return null; const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const today = () => iso(new Date());
  const T = d => Date.parse(d + 'T12:00:00Z');
  const addD = (d, n) => new Date(T(d) + n * 864e5).toISOString().slice(0, 10);
  const gap = (a, b) => Math.round((T(b) - T(a)) / 864e5);
  const monday = d => addD(d, -((new Date(T(d)).getUTCDay() + 6) % 7));
  const dF = (d, o) => new Date(T(d)).toLocaleDateString('it-IT', Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' }));

  /* ================== LETTURA DELLE SERIE SCRITTE DAL CLIENTE ================== */
  /* nei registri veri ci sono "7.5", "1,5", "45+35" (stripping), "60,45,35", "6,6,6", "10-10" (per lato), "7-12" (intervallo), "N", "E. nero" */
  function nums(t) {
    if (typeof t === 'number') return isFinite(t) ? [t] : [];
    let s = String(t ?? '').trim(); if (!s) return [];
    s = s.replace(/(\d),(?=\d)/g, (m, a, at, all) => { const n = (all.match(/\d,(?=\d)/g) || []).length, fr = (all.slice(at + 2).match(/^\d+/) || [''])[0]; return n > 1 || (fr.length > 1 && !/^(25|50|75|00)$/.test(fr)) ? a + ' ' : a + '.'; });
    return (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  }
  const MAXKG = 600; // oltre è un errore di battitura (es. 2565 al posto di 25-65)
  function setOf(s) {
    const L = nums(s.load), R0 = nums(s.reps), out = { reps: 0, kg: null, kgReps: 0, load: null, top: 0, bad: false };
    let R = R0;
    if (R0.length === 2 && !/\+/.test(String(s.reps))) R = R0[0] === R0[1] ? [R0[0]] : R0[0] < R0[1] ? [(R0[0] + R0[1]) / 2] : R0; // 10-10 = per lato, 7-12 = intervallo
    out.reps = R.reduce((a, b) => a + b, 0);
    if (L.some(x => x > MAXKG)) { out.bad = true; return out; }
    const P = L.length > 1 && R.length === L.length ? L.map((l, i) => [l, R[i]]) : L.length ? R.map(r => [L[0], r]) : [];
    if (P.some(p => p[0] > 0 && p[1] > 0)) { out.kg = P.reduce((a, p) => a + p[0] * p[1], 0); out.kgReps = P.reduce((a, p) => a + (p[0] > 0 ? p[1] : 0), 0); out.load = Math.max(...L); out.top = (P.find(p => p[0] === out.load) || P[0])[1]; }
    return out;
  }
  const e1rm = (kg, r) => r <= 1 ? kg : kg * (1 + r / 30); // Epley, come «Storico pesi» e «Massimale stimato»
  const ISO = /plank|\bhold\b|isometr|wall sit|\bdead hang\b|tenuta|l-sit/i;
  /* durata vera scritta dall'app a fine seduta: «Durata effettiva 1:17:28» o «52:10» */
  function durOf(note) { const m = String(note || '').match(/Durata effettiva\s+(?:(\d+):)?(\d{1,2}):(\d{2})/i); if (!m) return null; const x = (+m[1] || 0) * 60 + +m[2] + +m[3] / 60; return x >= 10 && x <= 240 ? x : null; }

  /* ================== RIGHE: una per esercizio e seduta ================== */
  const DEFREST = 60;
  /* S: [{reps, kg, kgReps, load, top}] · c: {rpe, rir, rest, tut, iso, pct, cardio} */
  function acc(S, c) {
    const n = S.length, R = c.iso ? 0 : S.reduce((a, s) => a + s.reps, 0), a = { sets: n };
    const rpe = c.rpe != null ? c.rpe : c.rir != null ? Math.max(0, 10 - c.rir) : null, rir = c.rir != null ? c.rir : rpe != null ? Math.max(0, 10 - rpe) : null;
    a.hard = rir == null || rir <= 3 ? n : 0; a.reps = R;
    const K = c.iso ? [] : S.filter(s => s.kg != null); a.tonn = K.reduce((x, s) => x + s.kg, 0); a.kgReps = K.reduce((x, s) => x + s.kgReps, 0); a.noKg = n - K.length;
    a.tut = (c.iso ? S.reduce((x, s) => x + s.reps, 0) : R * (c.tut || 3)) / 60;
    a.min = a.tut + n * (c.rest != null ? c.rest : DEFREST) / 60; if (K.length) a.kgMin = a.min;
    a.stim = c.iso ? 0 : S.reduce((x, s) => x + Math.max(0, Math.min(s.reps, 5 - (rir ?? 2))), 0);
    if (rpe != null) { a.rpeS = rpe * n; a.rpeW = n; a.rirS = rir * n; }
    a.srpe = (rpe ?? 8) * a.min; if (c.rest != null) { a.restS = c.rest * n; a.restW = n; }
    const PC = c.iso ? [] : S.filter(s => s.pct); if (PC.length) { a.pctS = PC.reduce((x, s) => x + s.pct, 0); a.pctW = PC.length; a.rel = PC.reduce((x, s) => x + s.reps * s.pct / 100, 0); a.inol = PC.reduce((x, s) => x + s.reps / Math.max(5, 100 - s.pct), 0); }
    return a;
  }
  /* esercizi scritti a mano nello storico importato, non più in libreria: muscolo principale dal nome */
  const NAMES = [[/leg curl|stacc|hip hinge/i, 'Ischiocrurali'], [/curl/i, 'Bicipiti'], [/squat|leg press|pressa|leg extension|affond/i, 'Quadricipiti'], [/hip thrust|glute/i, 'Glutei'], [/push ?down|french|tricip/i, 'Tricipiti'], [/\brow\b|remator|pulley|trazion|lat machine/i, 'Dorsali'], [/alzate later/i, 'Deltoidi laterali'], [/military|lento|shoulder/i, 'Deltoidi anteriori'], [/panca|spinte|croci|chest/i, 'Pettorali'], [/crunch|plank|addom/i, 'Addominali'], [/calf|polpacc/i, 'Polpacci']];
  const byName = n => (NAMES.find(x => x[0].test(String(n || ''))) || [0, ''])[1];
  const isDraft = w => { const s = (w.cycle && w.cycle.st) || w.st; return s === 'draft' || s === 'ok'; };
  /* programma di una scheda: nome comune (Coach Plus spezza un programma in tante schede «Nome · Seduta (sett. N)»), se no stessa data e durata */
  function progKey(w) { const p = w.cycle && w.cycle.prog && String(w.cycle.prog).trim(); if (p) return 'p|' + p; const n = String(w.name || ''), i = n.indexOf(' · '); return i > 0 ? 'p|' + n.slice(0, i).trim() : 'd|' + (w.start_date || '') + '|' + (w.weeks || 1); }
  function programs(WK) {
    const M = new Map(); WK.forEach(w => { const k = progKey(w); let g = M.get(k); if (!g) M.set(k, g = { key: k, W: [], ids: new Set() }); g.W.push(w); g.ids.add(+w.id); });
    const L = [...M.values()]; L.forEach(g => { const st = g.W.map(w => w.start_date).filter(Boolean).sort(); g.start = st[0] || null; g.end = g.W.filter(w => w.start_date).map(w => addD(w.start_date, Math.max(1, +w.weeks || 1) * 7 - 1)).sort().pop() || null;
      g.name = g.key.startsWith('p|') ? g.key.slice(2) : (window.PNAME && PNAME.wk(g.W, { def: false })) || (g.W[0].name || 'Programma'); g.draft = g.W.every(isDraft); });
    return L.sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
  }
  const rirOf = (i, x) => { const v = nums(x.rir != null && x.rir !== '' ? x.rir : i.rir).filter(y => y <= 10); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }; // "1-1-0" = RIR serie per serie
  const presc = (i, x) => { const v = window.VOL.parse(i, x), rr = v.rir == null || /-/.test(String(x.rir || i.rir || '')) ? rirOf(i, x) : null; if (rr != null) v.rir = rr; const r = num(x.rest) ?? num(i.rest); return { v, c: { rpe: v.rpe, rir: v.rir, rest: r, tut: v.tut && v.tut.s, iso: v.iso || 0 } }; };

  function build(D) {
    const EX = D.ex || {}, PR = programs(D.workouts || []), wOf = {}; PR.forEach(g => g.W.forEach(w => { wOf[w.id] = { w, g }; }));
    const plan = [], done = [], q = { bad: 0, noKg: 0, sets: 0, noPr: 0, dur: 0, logs: 0 };
    const mus = (id, name, hasLoad) => window.VOL.musOf(EX[id] || { name, muscle: byName(name) }, hasLoad);
    /* pianificato */
    PR.forEach(g => g.W.forEach(w => { if (!w.start_date) return; const nW = Math.max(1, +w.weeks || 1), only = w.cycle && Array.isArray(w.cycle.only) ? w.cycle.only : null;
      for (let k = 0; k < nW; k++) { if (only && !only.includes(k)) continue;
        (w.items || []).forEach(i => { const x = nW > 1 && Array.isArray(i.weeks) && i.weeks[k] ? i.weeks[k] : i, id = +(i.exw && i.exw[k] ? i.exw[k] : i.ex), E = EX[id] || { name: i.name || 'Esercizio' };
          const { v, c } = presc(i, x), M = mus(id, E.name, !!v.load); if (M.mob) return; const base = { date: addD(w.start_date, k * 7), sid: 'p' + w.id + '.' + k, prog: g.key, draft: isDraft(w), ex: id, name: E.name, mus: M.list, cardio: M.cardio };
          if (M.cardio) { plan.push(Object.assign(base, { a: { cmin: v.min ? v.min * v.sets : v.iso * v.sets / 60 } })); return; }
          if (!c.iso && ISO.test(E.name)) c.iso = 1;
          const S = v.reps.map(r => ({ reps: v.iso || r, kg: v.load && !c.iso ? v.load * r : null, kgReps: v.load ? r : 0, load: v.load, top: r, pct: v.pct })); if (S.length) plan.push(Object.assign(base, { a: acc(S, c) })); }); } }));
    /* svolto */
    (D.logs || []).slice().sort((a, b) => String(a.done_at).localeCompare(String(b.done_at))).forEach(l => { if (!l.done_at) return; const date = iso(l.done_at), ref = wOf[l.workout_id], w = ref && ref.w, nW = w ? Math.max(1, +w.weeks || 1) : 1; q.logs++;
      const sn = nW > 1 && String(l.name || '').match(/sett\.\s*(\d+)/i); let k = sn ? +sn[1] - 1 : w && w.start_date ? Math.floor(gap(w.start_date, date) / 7) : 0; k = Math.max(0, Math.min(nW - 1, k));
      const rows = [];
      (Array.isArray(l.data) ? l.data : []).forEach((x, j) => { if (!x) return; const id = +x.ex, E = EX[id] || { name: x.name || 'Esercizio' };
        const S0 = (Array.isArray(x.sets) ? x.sets : []).filter(s => s && (s.done || nums(s.reps).length)); if (!S0.length) return;
        const S = S0.map(setOf), M = mus(id, E.name, S.some(s => s.kg)); if (M.mob) return;
        const base = { date, sid: 'l' + l.id, prog: ref ? ref.g.key : null, ex: id || E.name, name: E.name || x.name, mus: M.list, cardio: M.cardio };
        if (M.cardio) { const m = S.reduce((a, s) => a + s.reps, 0); rows.push(Object.assign(base, { a: { cmin: m <= 300 ? m : 0 } })); return; }
        const its = (w && w.items) || [], it = its.find(i => +i.ex === id || (i.exw && +i.exw[k] === id)) || (x.swapped ? its[j] : null); let c = {};
        if (it) c = presc(it, nW > 1 && Array.isArray(it.weeks) && it.weeks[k] ? it.weeks[k] : it).c; else q.noPr++;
        if (c.iso || ISO.test(E.name || x.name || '')) c.iso = S.every(s => s.reps < 13) && !c.iso ? 0 : 1;
        q.bad += S.filter(s => s.bad).length; rows.push(Object.assign(base, { S, c })); });
      const dur = durOf(l.note); if (dur) q.dur++; rows.forEach(r => { r.dur = dur; done.push(r); }); });
    /* %1RM vera di ogni serie: carico ÷ miglior massimale stimato dello stesso esercizio nei 90 giorni fino a quella seduta */
    const byEx = {}; done.forEach(r => { if (r.S) (byEx[r.ex] = byEx[r.ex] || []).push(r); });
    Object.values(byEx).forEach(L => { L.forEach(r => { r.e1 = r.c.iso ? 0 : Math.max(0, ...r.S.map(s => s.kg && s.top <= 20 ? e1rm(s.load, s.top) : 0)); });
      L.forEach((r, i) => { let ref = 0; for (let j = i; j >= 0 && gap(L[j].date, r.date) <= 90; j--) ref = Math.max(ref, L[j].e1); for (let j = i + 1; j < L.length && L[j].date === r.date; j++) ref = Math.max(ref, L[j].e1); r.S.forEach(s => { s.pct = ref && s.kg ? Math.min(100, s.load / ref * 100) : null; }); }); });
    const sess = {}; done.forEach(r => { if (!r.S) return; r.a = acc(r.S, r.c); q.sets += r.a.sets; q.noKg += r.a.noKg; (sess[r.sid] = sess[r.sid] || []).push(r); });
    /* minuti veri quando l'app li ha misurati: ripartiti fra gli esercizi in proporzione alla stima */
    Object.values(sess).forEach(L => { const d = L[0].dur; if (!d) return; const e = L.reduce((a, r) => a + r.a.min, 0); if (!e) return; const f = d / e; L.forEach(r => { r.a.min *= f; if (r.a.kgMin) r.a.kgMin *= f; r.a.srpe *= f; }); });
    return { plan, done, programs: PR, q };
  }

  /* ================== PARAMETRI ================== */
  const div = (a, b, m) => b ? a / b * (m || 1) : null;
  const METRICS = [
    { id: 'sets', g: 'Volume', l: 'Serie allenanti', u: 'serie', sum: 1, d: 1, f: a => a.sets, t: 'Serie completate (o previste). Ogni serie si divide fra i muscoli con il conteggio scelto.' },
    { id: 'hard', g: 'Volume', l: 'Serie impegnative (RPE ≥ 7)', u: 'serie', sum: 1, d: 1, f: a => a.hard, t: 'Serie con RPE 7 o più (RIR 3 o meno) nella scheda. Se RPE e RIR mancano la serie si conta come impegnativa.' },
    { id: 'reps', g: 'Volume', l: 'Ripetizioni', u: 'rip.', sum: 1, d: 0, f: a => a.reps, t: 'Ripetizioni totali, isometrie escluse.' },
    { id: 'tonn', g: 'Volume', l: 'Tonnellaggio', u: 'kg', sum: 1, d: 0, f: a => a.kgReps ? a.tonn : null, z: 1, t: 'Carico × ripetizioni, serie per serie. Le serie a corpo libero o con elastico non hanno kg e qui valgono zero.' },
    { id: 'rel', g: 'Volume', l: 'Volume relativo (rip. × %1RM)', u: 'rip. al 100%', sum: 1, d: 0, f: a => a.pctW ? a.rel : null, z: 1, t: 'Ripetizioni pesate per l\'intensità: 10 ripetizioni al 75% valgono 7,5.' },
    { id: 'tut', g: 'Volume', l: 'Tempo sotto tensione', u: 'min', sum: 1, d: 1, f: a => a.tut, t: 'Ripetizioni × tempo esecutivo della scheda; senza tempo scritto 3 secondi a ripetizione.' },
    { id: 'stim', g: 'Volume', l: 'Ripetizioni stimolanti (stima)', u: 'rip.', sum: 1, d: 0, f: a => a.stim, t: 'Le ultime 5 ripetizioni circa prima del cedimento, ricavate da RPE o RIR della scheda. È un modello, non una misura.' },
    { id: 'kgrep', g: 'Intensità', l: 'Carico medio per ripetizione', u: 'kg', d: 1, f: a => div(a.tonn, a.kgReps), t: 'Tonnellaggio ÷ ripetizioni con carico. Cambia anche se cambiano gli esercizi: per il progresso vero guarda l\'indice di forza.' },
    { id: 'pct', g: 'Intensità', l: 'Intensità relativa (%1RM)', u: '%', d: 1, f: a => div(a.pctS, a.pctW), t: 'Svolto: carico della serie ÷ miglior massimale stimato (Epley) dello stesso esercizio nei 90 giorni precedenti. Pianificato: %1RM della scheda.' },
    { id: 'force', g: 'Intensità', l: 'Indice di forza (inizio = 100)', u: '', d: 1, idx: 1, t: 'Massimale stimato (Epley) di ogni esercizio rispetto alla prima volta, unito per muscolo con la mediana. Un esercizio nuovo entra al livello raggiunto fin lì, così cambiare scheda non crea salti finti. 110 = 10% più forte dell\'inizio. Se i primi carichi erano molto leggeri l\'indice sale tanto: dice quanto è cambiato il carico, non solo la forza.' },
    { id: 'rpe', g: 'Intensità', l: 'Sforzo (RPE previsto)', u: '', d: 1, f: a => div(a.rpeS, a.rpeW), t: 'RPE scritto nella scheda per le serie, o ricavato dal RIR. Il cliente oggi non segna un RPE per serie, quindi anche nello svolto è quello previsto.' },
    { id: 'rir', g: 'Intensità', l: 'Ripetizioni in riserva (RIR)', u: '', d: 1, f: a => div(a.rirS, a.rpeW), t: 'Media del RIR della scheda, o 10 meno l\'RPE.' },
    { id: 'inol', g: 'Intensità', l: 'INOL', u: '', sum: 1, d: 2, f: a => a.pctW ? a.inol : null, z: 1, t: 'Ripetizioni ÷ (100 − %1RM), somma delle serie (Hristov 2005): unisce volume e intensità.' },
    { id: 'dens', g: 'Densità', l: 'Densità di carico (kg al minuto)', u: 'kg/min', d: 0, f: a => div(a.tonn, a.kgMin), t: 'Tonnellaggio ÷ minuti di lavoro e recupero. I minuti sono quelli misurati dall\'app quando ci sono, se no stimati da ripetizioni, tempo esecutivo e recuperi.' },
    { id: 'sdens', g: 'Densità', l: 'Densità di serie (ogni 10 minuti)', u: 'serie/10 min', d: 1, f: a => div(a.sets, a.min, 10), t: 'Quante serie ogni 10 minuti di seduta: sale se i recuperi si accorciano.' },
    { id: 'rest', g: 'Densità', l: 'Recupero medio previsto', u: 's', d: 0, f: a => div(a.restS, a.restW), t: 'Media dei recuperi scritti nella scheda, pesata sulle serie.' },
    { id: 'min', g: 'Carico interno e frequenza', l: 'Minuti di allenamento', u: 'min', sum: 1, d: 0, f: a => a.min, t: 'Minuti di lavoro e recupero (misurati dall\'app o stimati).' },
    { id: 'srpe', g: 'Carico interno e frequenza', l: 'Carico interno (sRPE)', u: 'UA', sum: 1, d: 0, f: a => a.srpe, t: 'RPE × minuti (Foster 2001), con l\'RPE della scheda; 8 se manca.' },
    { id: 'freq', g: 'Carico interno e frequenza', l: 'Frequenza (sedute a settimana)', u: 'sedute', d: 1, frq: 1, t: 'Sedute a settimana in cui il muscolo lavora con almeno il 15% di coinvolgimento.' },
    { id: 'cmin', g: 'Cardio', l: 'Cardio (minuti)', u: 'min', sum: 1, d: 0, tot: 1, f: a => a.cmin, t: 'Minuti di corsa, bici e intervalli scritti negli allenamenti. Non si dividono fra i muscoli.' }
  ];
  const MET = id => METRICS.find(m => m.id === id) || METRICS[0];
  const GRP = { Petto: ['Pettorali', 'Dentato anteriore'], Dorso: ['Dorsali', 'Trapezio e romboidi'], Spalle: ['Deltoidi anteriori', 'Deltoidi laterali', 'Deltoidi posteriori', 'Cuffia dei rotatori'], Braccia: ['Bicipiti', 'Tricipiti', 'Avambracci'], Gambe: ['Quadricipiti', 'Ischiocrurali', 'Adduttori', 'Polpacci', 'Tibiali', "Flessori d'anca"], Glutei: ['Glutei', 'Abduttori'], Core: ['Addominali', 'Obliqui', 'Lombari'] };
  const G_OF = {}; Object.entries(GRP).forEach(([g, L]) => L.forEach(m => { G_OF[m] = g; }));
  const fmt = (v, m, unit) => { if (v == null || !isFinite(v)) return '–'; const d = Math.abs(v) >= 100 && m.id !== 'force' ? 0 : m.d; return v.toLocaleString('it-IT', { maximumFractionDigits: d }) + (unit && m.u ? (m.u === '%' ? '%' : ' ' + m.u) : ''); };

  /* parti di una riga secondo la vista: muscoli, grandi gruppi, esercizi, totale */
  function parts(r, dim) {
    if (r.cardio) return []; if (dim === 'ex') return [[r.name || 'Esercizio', 1]];
    if (dim === 'mus') return r.mus.map(x => [x.m, x.p]);
    const g = {}; r.mus.forEach(x => { const k = G_OF[x.m] || 'Altro'; g[k] = (g[k] || 0) + x.p; }); return Object.entries(g);
  }
  const add = (A, a, p, ps) => { for (const k in a) { const v = a[k]; if (v != null) A[k] = (A[k] || 0) + v * (k === 'sets' || k === 'hard' ? ps : p); } };

  /* periodi */
  function bucketsOf(gran, from, to, PR) {
    const B = [];
    if (gran === 'prog') { PR.forEach(g => B.push({ key: g.key, l: g.name, s: g.start || from, e: g.end || g.start || from, t: g.name + (g.start ? ' · ' + dF(g.start, { month: 'short', year: '2-digit' }) : '') })); return B; }
    if (gran === 'month') { let d = from.slice(0, 8) + '01'; while (d <= to) { const x = new Date(T(d)), n = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1, 12)).toISOString().slice(0, 10); B.push({ key: d.slice(0, 7), s: d, e: addD(n, -1), l: dF(d, { month: 'short', year: '2-digit' }), t: dF(d, { month: 'long', year: 'numeric' }) }); d = n; } return B; }
    for (let d = monday(from); d <= to; d = addD(d, 7)) B.push({ key: d, s: d, e: addD(d, 6), l: dF(d), t: 'Settimana ' + dF(d) + ' – ' + dF(addD(d, 6), { day: 'numeric', month: 'short', year: 'numeric' }) });
    return B;
  }
  /* mediana pesata: un carico scritto male o un cambio di attrezzo su un esercizio non sposta l'indice degli altri */
  const wMed = Z => { const W = Z.reduce((a, z) => a + z[1], 0); let c = 0; for (let i = 0; i < Z.length; i++) { c += Z[i][1]; if (Math.abs(c - W / 2) < 1e-9 && Z[i + 1]) return (Z[i][0] + Z[i + 1][0]) / 2; if (c > W / 2) return Z[i][0]; } return Z[Z.length - 1][0]; };
  /* tabella dei valori: per ogni voce (muscolo, gruppo, esercizio) e periodo */
  function frame(rows, o) { // o: { gran, dim, mode, B, avgWeek, lo, hi }
    const B = o.B, bi = Object.fromEntries(B.map((b, i) => [b.key, i])), C = {}, tot = B.map(() => ({ a: {}, s: new Set(), w: new Set() })), sh = window.VOL.share, F = {}, exB = {};
    const cell = (k, i) => ((C[k] = C[k] || [])[i] = C[k][i] || { a: {}, s: new Set() });
    rows.forEach(r => { const i = bi[o.gran === 'prog' ? r.prog : o.gran === 'month' ? r.date.slice(0, 7) : monday(r.date)]; if (i == null) return;
      add(tot[i].a, r.a, 1, 1); tot[i].w.add(monday(r.date)); if (!r.cardio) tot[i].s.add(r.sid);
      const P = parts(r, o.dim), top = Math.max(0, ...P.map(p => p[1])); P.forEach(([k, p]) => { const c = cell(k, i); add(c.a, r.a, p, o.dim === 'ex' ? 1 : sh(p, o.mode || 'pct', top)); if (p >= .15) c.s.add(r.sid);
        if (r.e1 && p >= .15) { const f = (F[k] = F[k] || [])[i] = F[k][i] || {}; f[r.ex] = [Math.max(r.e1, (f[r.ex] || [0])[0]), p]; } });
      if (r.e1) { const f = exB[i] = exB[i] || {}; f[r.ex] = [Math.max(r.e1, (f[r.ex] || [0])[0]), 1]; } });
    /* settimane piene di ogni periodo, tagliate su inizio e fine dei dati */
    const wk = B.map((b, i) => o.gran === 'prog' ? Math.max(1, tot[i].w.size) : o.gran === 'week' ? 1 : Math.max(1, (gap(b.s < o.lo ? o.lo : b.s, b.e > o.hi ? o.hi : b.e) + 1) / 7));
    const force = L => { let idx = 100; const base = {}; return B.map((_, i) => { const f = L && L[i]; if (!f) return null; const Z = Object.entries(f).filter(([ex]) => base[ex]).map(([ex, [e, p]]) => [e / base[ex], p]).sort((a, b) => a[0] - b[0]); if (Z.length) idx = 100 * wMed(Z); Object.entries(f).forEach(([ex, [e]]) => { if (!base[ex]) base[ex] = e / (idx / 100); }); return idx; }); };
    const val = (m, key) => { const L = key == null ? tot : C[key] || []; if (m.idx) return force(key == null ? exB : F[key]);
      return B.map((b, i) => { const c = L[i], has = tot[i].w.size > 0; if (m.frq) return c ? c.s.size / wk[i] : has ? 0 : o.gran === 'prog' ? null : 0;
        if (m.tot && key != null) return null; const live = o.gran === 'prog' ? has : b.e >= o.lo && b.s <= o.hi;
        if (!c) return m.sum && live ? 0 : null; let v = m.f(c.a); if (v == null) return m.sum && m.z && live && !(c.a.sets > 0) ? 0 : null; return m.sum && o.avgWeek ? v / wk[i] : v; }); };
    return { B, keys: Object.keys(C), val, wk };
  }

  /* ================== LETTURA DAL DATABASE ================== */
  const cache = {};
  async function pages(q) { const out = []; for (let i = 0; i < 10; i++) { const r = await q().range(i * 500, i * 500 + 499); if (r.error) throw new Error(r.error.message); out.push(...(r.data || [])); if ((r.data || []).length < 500) break; } return out; }
  async function load(cid, force) {
    const c = cache[cid]; if (c && !force && Date.now() - c.at < 12e4) return c.p; const sb = window.DC && DC.sb; if (!sb) throw new Error('non collegato');
    const p = (async () => {
      const [logs, workouts] = await Promise.all([
        pages(() => sb.from('workout_logs').select('id,workout_id,name,done_at,note,data').eq('client_id', cid).order('done_at', { ascending: true }).order('id', { ascending: true })),
        pages(() => sb.from('workouts').select('id,name,items,weeks,start_date,archived,cycle').eq('client_id', cid).order('id', { ascending: true }))]);
      const ids = new Set(); logs.forEach(l => (Array.isArray(l.data) ? l.data : []).forEach(x => x && +x.ex && ids.add(+x.ex))); workouts.forEach(w => (w.items || []).forEach(i => { if (+i.ex) ids.add(+i.ex); Object.values(i.exw || {}).forEach(v => +v && ids.add(+v)); }));
      const L = [...ids], ex = {}; for (let i = 0; i < L.length; i += 150) { const r = await sb.from('exercises').select('id,name,muscle,muscles,kind').in('id', L.slice(i, i + 150)); if (r.error) throw new Error(r.error.message); (r.data || []).forEach(e => { ex[e.id] = e; }); }
      return { logs, workouts, ex };
    })(); cache[cid] = { at: Date.now(), p }; p.catch(() => { delete cache[cid]; }); return p;
  }

  /* ================== STILE ================== */
  /* 8 colori in ordine fisso, controllati per daltonismo in chiaro e scuro; oltre 8 linee si usano i riquadri */
  const PAL = [['#257de0', '#338ced'], ['#f47230', '#e76624'], ['#00b894', '#00a888'], ['#f2a600', '#d28e05'], ['#ee7fac', '#e24d8b'], ['#008a17', '#0aac23'], ['#6a4ce2', '#9887ef'], ['#ec4647', '#eb6263']].map(([a, b]) => `light-dark(${a},${b})`);
  function css() { if (document.getElementById('tstCss')) return; const s = document.createElement('style'); s.id = 'tstCss'; s.textContent = `
.tsRoot{display:grid;gap:14px;min-width:0;color:var(--ink)}.tsRoot>*{min-width:0}
.tsRoot .tsC{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr));gap:8px}.tsRoot .tsC .w2{grid-column:span 2}
.tsRoot .tsC label{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:700;color:var(--mut);min-width:0;margin:0}
.tsRoot select,.tsRoot input[type=date]{min-height:42px;width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:10px;padding:4px 8px;font-size:14px;background:var(--bg);color:var(--ink);margin:0}
.tsRoot .tsB{border:1px solid var(--line);border-radius:16px;background:var(--bg);padding:12px;box-shadow:0 2px 10px rgba(0,0,0,.05)}
.tsRoot h3{margin:0 0 4px;font-size:16px;line-height:1.3}.tsRoot .note{margin:0 0 8px;font-size:12.5px}
.tsRoot .tsV{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}
.tsRoot .tsV button,.tsRoot .tsLg button{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;min-height:36px;padding:3px 12px;font-size:13px;font-weight:700;cursor:pointer}
.tsRoot .tsV button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.tsRoot .tsLg{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.tsRoot .tsLg button{display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:12.5px;padding:2px 10px;min-height:34px;color:var(--mut)}
.tsRoot .tsLg button.on{color:var(--ink);border-color:var(--mut)}.tsRoot .tsLg i,.tsTip i{display:inline-block;width:14px;height:4px;border-radius:2px;background:var(--line);flex:none}
.tsRoot .tsP{position:relative;touch-action:pan-y;outline:none}.tsRoot .tsP svg{display:block;width:100%;overflow:visible}
.tsRoot svg text{font-size:11px;fill:var(--mut)}
.tsRoot .tsTip{position:absolute;z-index:5;pointer-events:none;background:var(--bg);border:1px solid var(--line);border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.18);padding:8px 10px;font-size:12.5px;min-width:150px;max-width:240px;color:var(--ink)}
.tsRoot .tsTip b{display:block;margin-bottom:4px}.tsRoot .tsTip div{display:flex;align-items:center;gap:6px}.tsRoot .tsTip span{margin-left:auto;font-variant-numeric:tabular-nums;font-weight:700;padding-left:8px;white-space:nowrap}
.tsRoot .tsK{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(140px,100%),1fr));gap:8px}
.tsRoot .tsKc{border:1.5px solid var(--line);border-radius:14px;padding:9px 11px;background:var(--bg);text-align:left;color:var(--ink);cursor:pointer;min-width:0;display:flex;flex-direction:column;gap:2px}
.tsRoot .tsKc.on{border-color:var(--blu);box-shadow:0 0 0 1px var(--blu) inset}.tsRoot .tsKc small{font-size:11.5px;color:var(--mut);line-height:1.25}.tsRoot .tsKc b{font-size:18px}.tsRoot .tsKc svg{height:34px;width:100%;margin-top:auto}
.tsRoot .tsG{font-size:12px;font-weight:800;color:var(--mut);margin:10px 0 6px}
.tsRoot .tsM{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(210px,100%),1fr));gap:10px}.tsRoot .tsM>div{border:1px solid var(--line);border-radius:12px;padding:8px 10px;min-width:0}.tsRoot .tsM b{font-size:13px}.tsRoot .tsM small{color:var(--mut);font-size:11.5px;display:block}
.tsRoot .tsS{overflow:auto;max-height:70vh;border:1px solid var(--line);border-radius:12px}
.tsRoot table{border-collapse:separate;border-spacing:0;font-size:12.5px;width:max-content;min-width:100%}.tsRoot th,.tsRoot td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;background:var(--bg);color:var(--ink)}
.tsRoot thead th{position:sticky;top:0;z-index:2;font-size:11.5px;color:var(--mut)}.tsRoot th:first-child{position:sticky;left:0;z-index:1;text-align:left;max-width:150px;white-space:normal;font-weight:700}.tsRoot thead th:first-child{z-index:3}
.tsRoot td small{display:block;color:var(--mut);font-size:11px}.tsRoot td.h{background:color-mix(in srgb,var(--blu) calc(var(--v)*1%),var(--bg))}.tsRoot td.h.d{color:var(--tx-onacc,#fff)}
.tsRoot .tsR{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start}@media(max-width:800px){.tsRoot .tsR{grid-template-columns:minmax(0,1fr)}.tsRoot .tsB{padding:10px}}
.tsRoot .tsBig{font-size:26px;font-weight:800}`; document.head.appendChild(s); }

  /* ================== DISEGNO ================== */
  const nice = mx => { if (!(mx > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(mx))); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= mx * .999); };
  const smooth = v => v.map((x, i) => { if (x == null) return null; const w = v.slice(Math.max(0, i - 3), i + 1).filter(y => y != null); return w.reduce((a, b) => a + b, 0) / w.length; });
  /* L: [{ n, c, v, dash }] → linee (o aree sovrapposte se stack). Un solo asse; i periodi senza dato restano vuoti */
  function plot(L, B, m, W, H, o) {
    o = o || {}; const all = L.flatMap(s => s.v).filter(v => v != null); if (!all.length) return '<p class="note">Nessun valore in questo periodo.</p>';
    const n = B.length, ends = o.labels && L.length > 1 && L.length <= 4 && W > 640, pl = o.mini ? 2 : 44, pr = ends ? 130 : o.mini ? 4 : 14, pt = 8, pb = o.mini ? 4 : 24;
    const st = o.stack ? B.map((_, i) => { let a = 0; return L.map(s => { const y0 = a; a += Math.max(0, s.v[i] || 0); return [y0, a]; }); }) : null;
    let hi = st ? Math.max(...st.map(c => c.length ? c[c.length - 1][1] : 0)) : Math.max(...all), lo = 0; const mn = Math.min(...all);
    if (!m.sum && !m.frq && !st && mn > hi * .4) { const pad = (hi - mn) * .15 || hi * .05; lo = Math.max(0, mn - pad); hi += pad; } else hi = nice(hi);
    const X = i => n === 1 ? (pl + W - pr) / 2 : pl + i / (n - 1) * (W - pl - pr), Y = v => pt + (1 - (v - lo) / ((hi - lo) || 1)) * (H - pt - pb);
    let g = ''; if (!o.mini) { (o.ticks || [0, .25, .5, .75, 1]).forEach(f => { const v = lo + (hi - lo) * f; g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(v >= 10000 ? (v / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + 'k' : v.toLocaleString('it-IT', { maximumFractionDigits: hi - lo < 4 ? 2 : hi - lo < 20 ? 1 : 0 }))}</text>`; });
      const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - pl - pr) / (o.prog ? 110 : 62))))); B.forEach((b, i) => { if (i % step) return; const t = b.l.length > 16 ? b.l.slice(0, 15) + '…' : b.l; g += `<text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="${n > 1 && i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(t)}</text>`; });
      const ti = o.prog ? -1 : B.findIndex(b => b.s <= today() && b.e >= today()); if (ti >= 0 && ti < n - 1) g += `<line x1="${X(ti)}" x2="${X(ti)}" y1="${pt}" y2="${H - pb}" stroke="var(--mut)" stroke-dasharray="2 4"/><text x="${X(ti) + 4}" y="${pt + 9}">oggi</text>`; }
    if (st) L.forEach((s, j) => { const up = B.map((_, i) => X(i).toFixed(1) + ' ' + Y(st[i][j][1]).toFixed(1)), dn = B.map((_, i) => X(i).toFixed(1) + ' ' + Y(st[i][j][0]).toFixed(1)).reverse(); g += `<path data-s="${esc(s.n)}" d="M${up.join('L')}L${dn.join('L')}Z" style="fill:${s.c}" fill-opacity=".85" stroke="var(--bg)" stroke-width="1.5"/>`; });
    else L.forEach(s => { let d = '', pen = false; const alone = []; s.v.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); if ((s.v[i - 1] == null && s.v[i + 1] == null) || n <= 16) alone.push(i); pen = true; });
      g += `<path data-s="${esc(s.n)}" d="${d}" fill="none" style="stroke:${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ' stroke-dasharray="5 5" stroke-opacity=".75"' : ''}/>`; if (!s.dash) g += alone.map(i => `<circle cx="${X(i).toFixed(1)}" cy="${Y(s.v[i]).toFixed(1)}" r="${o.mini ? 2 : 4}" style="fill:${s.c}" stroke="var(--bg)" stroke-width="${o.mini ? 0 : 2}"/>`).join(''); });
    if (ends) { const E = L.filter(s => !s.dash).map(s => { let i = n - 1; while (i >= 0 && s.v[i] == null) i--; return i < 0 ? null : { s, y: Y(s.v[i]) }; }).filter(Boolean).sort((a, b) => a.y - b.y); E.forEach((e, i) => { if (i && e.y - E[i - 1].y < 14) e.y = E[i - 1].y + 14; g += `<text x="${W - pr + 8}" y="${(e.y + 4).toFixed(1)}" style="fill:var(--ink)">${esc(e.s.n.length > 20 ? e.s.n.slice(0, 19) + '…' : e.s.n)}</text>`; }); }
    return `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(m.l)} nel tempo" data-pl="${pl}" data-pr="${pr}" data-w="${W}">${g}<line class="tsX" y1="${pt}" y2="${H - pb}" stroke="var(--mut)" stroke-width="1" visibility="hidden"/></svg>`;
  }
  const corr = (x, y) => { const P = x.map((a, i) => [a, y[i]]).filter(p => p[0] != null && p[1] != null), n = P.length; if (n < 3) return { n, r: null, P }; const mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n; let sx = 0, sy = 0, s = 0; P.forEach(([a, b]) => { sx += (a - mx) ** 2; sy += (b - my) ** 2; s += (a - mx) * (b - my); }); return { n, P, mx, my, r: sx && sy ? s / Math.sqrt(sx * sy) : null, b: sx ? s / sx : 0 }; };
  const trend0 = v => { const P = v.filter(x => x != null); if (P.length < 4) return null; const k = Math.min(4, Math.floor(P.length / 2)), a = P.slice(0, k).reduce((x, y) => x + y, 0) / k, b = P.slice(-k).reduce((x, y) => x + y, 0) / k; return { a, b, k, p: a ? (b - a) / a * 100 : null }; };
  const trTxt = t => !t || t.p == null || !isFinite(t.p) ? '' : (Math.abs(t.p) < 1 ? '→ stabile' : (t.p > 0 ? '↗ +' : '↘ −') + Math.abs(t.p).toLocaleString('it-IT', { maximumFractionDigits: 0 }) + '%');

  /* ================== VISTA ================== */
  /* o: { cid, name, groups?, wid?, exById? } · wid = scheda aperta: si parte dal suo programma */
  async function mount(host, o) {
    css(); host.classList.add('tsRoot'); host.dataset.nosearch = ''; host.innerHTML = '<p class="note">Carico tutti gli allenamenti…</p>'; const tk = host._tst = {};
    let D; try { D = o.cid ? await load(o.cid, o.force) : { logs: [], workouts: [], ex: {} }; } catch (e) { if (host._tst === tk) { host.innerHTML = `<p class="note">Non riesco a leggere gli allenamenti (${esc(e.message || e)}). <button type="button" class="chip" data-tsr>Riprova</button></p>`; host.querySelector('[data-tsr]').onclick = () => mount(host, o); } return; }
    if (host._tst !== tk || !host.isConnected) return;
    /* le schede aperte nell'editor valgono anche con modifiche non ancora salvate */
    if (o.groups) { const G = o.groups.flatMap(g => (g.W || []).map(w => Object.assign({}, w, { start_date: w.start_date || g.start || today(), weeks: w.weeks || g.weeks }))), ids = new Set(G.map(w => +w.id)); D = { logs: D.logs, workouts: D.workouts.filter(w => !ids.has(+w.id)).concat(G), ex: Object.assign({}, D.ex) }; if (o.exById) G.forEach(w => (w.items || []).forEach(i => [i.ex, ...Object.values(i.exw || {})].forEach(id => { if (id && !D.ex[id]) { const e = o.exById(id); if (e) D.ex[id] = e; } }))); }
    const R = build(D), PR = R.programs, cur = o.wid != null ? PR.find(g => g.ids.has(+o.wid)) : null;
    if (!R.plan.length && !R.done.length) { host.innerHTML = '<p class="note">Nessun programma e nessun allenamento registrato: i grafici compaiono da soli con il primo.</p>'; return; }
    const sv = (() => { try { return JSON.parse(localStorage.getItem('tstUi') || '{}') || {}; } catch (e) { return {}; } })();
    const S = { scope: cur ? cur.key : 'all', range: 'all', from: '', to: '', gran: sv.gran || 'auto', src: sv.src || 'done', met: MET(sv.met).id, dim: sv.dim || 'mus', mode: sv.mode || 'pct', view: sv.view || 'line', avg: sv.avg !== 0, sm: !!sv.sm, focus: '', cx: 'sets', cy: 'force', on: null, col: {}, onDim: '' };
    if (!['line', 'multi', 'flow', 'heat', 'tab'].includes(S.view)) S.view = 'line';
    const save = () => { try { localStorage.setItem('tstUi', JSON.stringify({ gran: S.gran, src: S.src, met: S.met, dim: S.dim, mode: S.mode, view: S.view, avg: S.avg ? 1 : 0, sm: S.sm })); } catch (e) {} };
    const opt = (L, v) => L.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
    const inScope = r => S.scope === 'all' ? !r.draft : r.prog === S.scope;
    let tips = [], F = null, FP = null, last = 0;

    function calc() {
      const g = PR.find(x => x.key === S.scope); let done = R.done.filter(inScope), plan = R.plan.filter(inScope);
      if (S.src !== 'plan' && !done.length) S.eff = 'plan'; else if (S.src !== 'done' && !plan.length) S.eff = 'done'; else S.eff = S.src;
      const used = (S.eff === 'plan' ? plan : S.eff === 'done' ? done : done.concat(plan)).map(r => r.date).sort(); let lo = used[0] || (g && g.start) || today(), hi = used[used.length - 1] || lo;
      if (S.eff !== 'done') hi = addD(monday(hi), 6); else if (S.scope === 'all' && gap(hi, today()) < 28) hi = today();
      if (S.range === 'c') { if (S.from) lo = S.from; if (S.to) hi = S.to; } else if (S.range !== 'all') { const h = hi > today() ? today() : hi; const f = addD(h, -S.range); if (f > lo) lo = f; }
      if (hi < lo) hi = lo; done = done.filter(r => r.date >= lo && r.date <= hi); plan = plan.filter(r => r.date >= monday(lo) && r.date <= hi);
      const gran = S.gran === 'auto' ? (gap(lo, hi) > 280 ? 'month' : 'week') : S.gran; const keys = new Set((S.eff === 'plan' ? plan : S.eff === 'done' ? done : done.concat(plan)).map(r => r.prog));
      const B = bucketsOf(gran, lo, hi, PR.filter(x => keys.has(x.key))), fo = { gran, dim: S.dim, mode: S.mode, B, avgWeek: S.avg, lo, hi };
      F = frame(S.eff === 'plan' ? plan : done, fo); FP = S.eff === 'both' ? frame(plan, fo) : null; Object.assign(S, { lo, hi, g: gran }); return { done, plan, B };
    }
    const ser = (f, m, k) => { const v = f.val(m, k); return S.sm && S.g === 'week' ? smooth(v) : v; };
    /* settimana o mese ancora aperti: si vedono nel grafico, non entrano in tendenze e correlazione */
    const openI = () => S.eff === 'plan' || S.g === 'prog' ? -1 : F.B.findIndex(b => b.s <= today() && b.e >= today()), closed = v => { const i = openI(); return i < 0 ? v : v.filter((_, j) => j !== i); }, trend = v => trend0(closed(v));
    const size = v => v.reduce((a, x) => a + (x || 0), 0);

    function draw() {
      const { done, plan, B } = calc(), m = MET(S.met), dimL = { mus: 'gruppo muscolare', grp: 'grande gruppo', ex: 'esercizio' }[S.dim];
      const rank = F.keys.map(k => ({ k, s: size(F.val(MET('sets'), k)) })).sort((a, b) => b.s - a.s || a.k.localeCompare(b.k)).map(x => x.k);
      if (S.focus && !rank.includes(S.focus)) S.focus = '';
      /* colore legato alla voce: chi resta acceso non cambia colore */
      if (!S.on || S.onDim !== S.dim) { S.on = rank.slice(0, 6); S.onDim = S.dim; S.col = {}; } S.on = S.on.filter(k => rank.includes(k)); if (!S.on.length) S.on = rank.slice(0, 6);
      Object.keys(S.col).forEach(k => { if (!S.on.includes(k)) delete S.col[k]; }); S.on.forEach(k => { if (S.col[k] == null) { const u = Object.values(S.col); S.col[k] = [0, 1, 2, 3, 4, 5, 6, 7].find(i => !u.includes(i)); } });
      const wide = Math.max(280, (host.clientWidth || 700) - (innerWidth <= 800 ? 22 : 26)), per = S.g === 'prog' ? 'programma per programma' : S.g === 'month' ? 'mese per mese' : 'settimana per settimana';
      const un = m.sum && S.avg && S.g !== 'week' ? ' (media a settimana)' : ''; tips = [];
      const plotBox = (L, mm, h, oo, w) => { tips.push({ L, m: mm, B }); return `<div class="tsP" tabindex="0" data-tp="${tips.length - 1}" aria-label="Tocca o scorri per i valori">${plot(L, B, mm, w || wide, h, Object.assign({ prog: S.g === 'prog' }, oo))}<div class="tsTip" hidden></div></div>`; };
      /* quadro di tutti i parametri per la voce scelta */
      const fk = S.focus || null, cards = [...new Set(METRICS.map(x => x.g))].map(g => { const L = METRICS.filter(x => x.g === g && !(x.tot && fk)).map(x => { const v = ser(F, x, fk); if (!v.some(y => y != null && y !== 0)) return ''; const t = trend(v), lv = t ? t.b : v.filter(y => y != null).pop();
        return `<button type="button" class="tsKc${x.id === S.met ? ' on' : ''}" data-tm="${x.id}" title="${esc(x.t)}"><small>${esc(x.l)}</small><b>${fmt(lv, x, true)}</b><small>${t ? esc(trTxt(t)) : 'un solo periodo'}</small>${plot([{ n: x.l, c: 'var(--blu)', v }], B, x, 150, 34, { mini: 1 }).replace('<svg ', '<svg preserveAspectRatio="none" ')}</button>`; }).filter(Boolean); return L.length ? `<div class="tsG">${esc(g)}</div><div class="tsK">${L.join('')}</div>` : ''; }).join('');
      /* grafico principale */
      let main = ''; const onL = m.tot ? [] : S.on, lines = m.tot ? [{ n: m.l, c: PAL[0], v: ser(F, m, null) }] : onL.map(k => ({ n: k, c: PAL[S.col[k]], v: ser(F, m, k) }));
      if (FP) (m.tot ? [null] : onL).forEach(k => { const v = ser(FP, m, k); if (v.some(x => x)) lines.push({ n: (k || m.l) + ' · previsto', c: k ? PAL[S.col[k]] : PAL[0], v, dash: 1 }); });
      const empty = !lines.some(s => s.v.some(v => v != null && v !== 0)), show = m.tot && !['line', 'tab'].includes(S.view) ? 'line' : S.view === 'flow' && !m.sum ? 'line' : S.view;
      if (empty && show !== 'tab' && show !== 'heat') main = `<p class="note">Per «${esc(m.l)}» manca il dato ${S.eff === 'plan' ? 'nelle schede (kg o %1RM non scritti)' : 'negli allenamenti registrati'}${S.eff === 'plan' && done.length ? ': prova «Svolto dal cliente»' : ''}.</p>`;
      else if (show === 'line') main = plotBox(lines, m, innerWidth <= 800 ? 260 : 340, { labels: 1 });
      else if (show === 'multi') main = `<div class="tsM">${rank.map(k => { const v = ser(F, m, k), vp = FP && ser(FP, m, k); if (!v.some(x => x)) return ''; const t = trend(v); return `<div><b>${esc(k)}</b><small>${t ? 'da ' + fmt(t.a, m) + ' a ' + fmt(t.b, m, true) + ' · ' + trTxt(t) : fmt(v.filter(x => x != null).pop(), m, true)}</small>${plotBox([{ n: k, c: PAL[0], v }].concat(vp ? [{ n: 'previsto', c: PAL[0], v: vp, dash: 1 }] : []), m, 110, { ticks: [0, .5, 1] }, Math.max(200, Math.min(300, wide / Math.max(1, Math.floor(wide / 220)) - 32)))}</div>`; }).join('')}</div>`;
      else if (show === 'flow') { const rest = rank.filter(k => !S.on.includes(k)).map(k => ser(F, m, k)); const L = S.on.slice().sort((a, b) => S.col[a] - S.col[b]).map(k => ({ n: k, c: PAL[S.col[k]], v: ser(F, m, k) })); if (rest.length) L.push({ n: 'Altri', c: 'color-mix(in srgb,var(--mut) 35%,var(--bg))', v: B.map((_, i) => rest.reduce((a, v) => a + (v[i] || 0), 0)) }); main = plotBox(L, m, innerWidth <= 800 ? 280 : 340, { stack: 1 }); }
      else { const rows = m.tot ? [[m.l, ser(F, m, null), FP && ser(FP, m, null)]] : rank.map(k => [k, ser(F, m, k), FP && ser(FP, m, k)]).filter(r => r[1].some(x => x) || (r[2] && r[2].some(x => x))); if (show === 'tab' && !m.tot) rows.push(['Totale', ser(F, m, null), FP && ser(FP, m, null)]); const mx = Math.max(1e-9, ...rows.flatMap(r => r[1].filter(x => x != null))), mn = m.sum || m.frq ? 0 : Math.min(...rows.flatMap(r => r[1].filter(x => x != null)));
        main = `<div class="tsS"><table><thead><tr><th>${esc(dimL[0].toUpperCase() + dimL.slice(1))}</th>${B.map(b => `<th title="${esc(b.t)}">${esc(b.l.length > 18 ? b.l.slice(0, 17) + '…' : b.l)}</th>`).join('')}<th>Tendenza</th></tr></thead><tbody>${rows.map(([k, v, vp]) => `<tr><th>${esc(k)}</th>${v.map((x, i) => { const p = show === 'heat' && x != null ? Math.round(5 + 90 * (x - mn) / ((mx - mn) || 1)) : 0; return `<td${show === 'heat' ? ` class="h${p > 72 ? ' d' : ''}" style="--v:${x ? p : 0}"` : ''}>${fmt(x, m)}${vp && vp[i] != null && show === 'tab' ? `<small>prev. ${fmt(vp[i], m)}</small>` : ''}</td>`; }).join('')}<td>${esc(trTxt(trend(v)) || '–')}</td></tr>`).join('')}</tbody></table></div>${show === 'tab' ? '<div class="tsV" style="margin:10px 0 0"><button type="button" data-tcsv>Scarica CSV per Excel</button></div>' : ''}`; F.tab = rows; }
      const legend = show === 'heat' || show === 'tab' || show === 'multi' || m.tot ? '' : `<div class="tsLg" aria-label="Voci del grafico">${rank.slice(0, S.all ? 80 : 23).map(k => { const on = S.on.includes(k); return `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-tk="${esc(k)}"><i${on ? ` style="background:${PAL[S.col[k]]}"` : ''}></i>${esc(k)}</button>`; }).join('')}${!S.all && rank.length > 23 ? `<button type="button" data-tall>Altri ${rank.length - 23}…</button>` : ''}</div>`;
      /* volume e carico a confronto */
      const mx = MET(S.cx), my = MET(S.cy), cv = F.val(mx, fk), cw = F.val(my, fk), oi = openI(), live = i => i !== oi && cv[i] != null && cv[i] > 0, c0 = corr(cv.map((v, i) => live(i) ? v : null), cw.map((v, i) => i === oi ? null : v)), c1 = corr(cv.slice(0, -1).map((v, i) => live(i) ? v : null), cw.map((v, i) => i === oi ? null : v).slice(1)), hw = wide > 760 ? Math.round((wide - 16) * .6) : wide, sw = wide > 760 ? Math.round((wide - 16) * .4) : wide;
      const word = r => { const a = Math.abs(r); return a < .1 ? 'nessun legame' : (a < .3 ? 'legame debole' : a < .5 ? 'legame moderato' : a < .7 ? 'legame buono' : 'legame forte') + (r > 0 ? ': salgono insieme' : ': quando uno sale l\'altro scende'); }, rt = r => r.toLocaleString('it-IT', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
      const scat = () => { if (c0.n < 3) return ''; const xs = c0.P.map(p => p[0]), ys = c0.P.map(p => p[1]), a0 = Math.min(...xs), a1 = Math.max(...xs), b0 = Math.min(...ys), b1 = Math.max(...ys), H = 230, px = 44, X = v => px + 6 + (v - a0) / ((a1 - a0) || 1) * (sw - px - 20), Y = v => 10 + (1 - (v - b0) / ((b1 - b0) || 1)) * (H - 52); const ln = c0.r != null && c0.n >= 6 ? [a0, a1].map(v => [X(v), Math.max(4, Math.min(H - 36, Y(c0.my + c0.b * (v - c0.mx))))]) : null; let j = 0;
        return `<svg viewBox="0 0 ${sw} ${H}" height="${H}" role="img" aria-label="Un punto per periodo: ${esc(mx.l)} e ${esc(my.l)}" style="display:block;width:100%"><line x1="${px}" x2="${sw - 8}" y1="${H - 36}" y2="${H - 36}" stroke="var(--line)"/><line x1="${px}" x2="${px}" y1="6" y2="${H - 36}" stroke="var(--line)"/>${[[a0, 'start'], [a1, 'end']].map(([v, a]) => `<text x="${X(v)}" y="${H - 21}" text-anchor="${a}">${fmt(v, mx)}</text>`).join('')}${[b0, b1].map(v => `<text x="${px - 5}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, my)}</text>`).join('')}<text x="${(px + sw) / 2}" y="${H - 5}" text-anchor="middle">${esc(mx.l)} →</text>${ln ? `<line x1="${ln[0][0]}" y1="${ln[0][1]}" x2="${ln[1][0]}" y2="${ln[1][1]}" stroke="var(--mut)" stroke-dasharray="4 4"/>` : ''}${B.map((b, i) => live(i) && cw[i] != null ? `<circle cx="${X(cv[i]).toFixed(1)}" cy="${Y(cw[i]).toFixed(1)}" r="5" style="fill:${PAL[0]}" fill-opacity=".75" stroke="var(--bg)" stroke-width="1.5"><title>${esc(b.t)}: ${fmt(cv[i], mx, true)} · ${fmt(cw[i], my, true)}</title></circle>` : '').join('')}</svg>`; };
      const ctxt = c0.n < 6 || c0.r == null ? `<p class="note">Servono almeno 6 periodi con entrambi i dati per calcolare la correlazione (qui ${c0.n}). Prova a raggruppare per settimana.</p>` : `<p class="tsBig" style="margin:0">r = ${rt(c0.r)}</p><p class="note">${esc(word(c0.r))} su ${c0.n} periodi.${c1.r != null && c1.n >= 6 ? ` Con ${esc(my.l.toLowerCase())} del periodo dopo: r = ${rt(c1.r)}.` : ''} È una correlazione, non prova che uno causi l'altro.</p>`;
      const Q = R.q, gb = S.scope === 'all' ? null : PR.find(x => x.key === S.scope);
      host.innerHTML = `<div class="tsC">
        <label class="w2">Cosa guardo<select data-f="scope">${opt([['all', 'Tutto lo storico' + (o.name ? ' di ' + o.name : '')]].concat(PR.slice().reverse().map(g => [g.key, (g.name.length > 70 ? g.name.slice(0, 69) + '…' : g.name) + (g.start ? ' · ' + dF(g.start, { month: 'short', year: '2-digit' }) : '') + (g.draft ? ' (bozza)' : '')])), S.scope)}</select></label>
        <label>Parametro<select data-f="met">${[...new Set(METRICS.map(x => x.g))].map(g => `<optgroup label="${esc(g)}">${opt(METRICS.filter(x => x.g === g).map(x => [x.id, x.l]), S.met)}</optgroup>`).join('')}</select></label>
        <label>Mostra<select data-f="src">${opt([['done', 'Svolto dal cliente'], ['plan', 'Pianificato'], ['both', 'Pianificato e svolto']], S.src)}</select></label>
        <label>Una linea per<select data-f="dim">${opt([['mus', 'Muscolo'], ['grp', 'Grande gruppo'], ['ex', 'Esercizio']], S.dim)}</select></label>
        <label>Raggruppa per<select data-f="gran">${opt([['auto', 'Automatico'], ['week', 'Settimana'], ['month', 'Mese'], ['prog', 'Programma']], S.gran)}</select></label>
        <label>Periodo<select data-f="range">${opt([['all', "Dall'inizio alla fine"], ['365', 'Ultimi 12 mesi'], ['182', 'Ultimi 6 mesi'], ['91', 'Ultimi 3 mesi'], ['c', 'Scegli le date']], String(S.range))}</select></label>
        ${S.range === 'c' ? `<label>Dal<input type="date" data-f="from" value="${esc(S.from || S.lo)}"></label><label>Al<input type="date" data-f="to" value="${esc(S.to || S.hi)}"></label>` : ''}
        ${S.dim !== 'ex' && ['sets', 'hard'].includes(S.met) ? `<label class="w2">Conteggio serie<select data-f="mode">${opt(Object.entries(window.VOL.MODES), S.mode)}</select></label>` : ''}</div>
        <div class="tsB" data-tsmain><h3>${esc(m.l)}${m.tot ? '' : ' per ' + dimL}${un}</h3><p class="note">${esc(m.t)} ${S.eff === 'plan' ? 'Pianificato' : S.eff === 'both' ? 'Linea piena: svolto. Tratteggio: previsto dalla scheda' : 'Svolto dal cliente'}, ${per}, dal ${dF(S.lo, { day: 'numeric', month: 'short', year: 'numeric' })} al ${dF(S.hi, { day: 'numeric', month: 'short', year: 'numeric' })}.${S.eff !== S.src ? (S.eff === 'plan' ? ' Qui non ci sono ancora allenamenti svolti: vedi il previsto.' : ' Per questo periodo non c\'è una scheda: vedi lo svolto.') : ''}</p>
          <div class="tsV" role="group" aria-label="Tipo di vista">${[['line', 'Linee'], ['multi', 'Un riquadro ciascuno'], ['flow', 'Flusso'], ['heat', 'Mappa di calore'], ['tab', 'Tabella']].map(([k, l]) => `<button type="button" data-tv="${k}" class="${k === S.view ? 'on' : ''}" aria-pressed="${k === S.view}">${l}</button>`).join('')}${S.g === 'week' ? `<button type="button" data-tsm class="${S.sm ? 'on' : ''}" aria-pressed="${S.sm}">Media mobile 4 sett.</button>` : ''}${m.sum && S.g !== 'week' ? `<button type="button" data-tav class="${S.avg ? 'on' : ''}" aria-pressed="${S.avg}">Media a settimana</button>` : ''}</div>
          ${S.view === 'flow' && show === 'line' && !m.tot ? '<p class="note">Il flusso somma le voci: ha senso per volume, minuti e carico interno. Per una media restano le linee.</p>' : ''}${main}${legend}${legend ? `<p class="note" style="margin:8px 0 0" data-tsmsg>Tocca una voce per accenderla o spegnerla, fino a 8 insieme.</p>` : ''}</div>
        <div class="tsB" data-tscards><h3>Tutti i parametri</h3><div class="tsC" style="max-width:360px;margin:6px 0"><label>Per<select data-f="focus">${opt([['', 'Totale allenamento']].concat(rank.map(k => [k, k])), S.focus)}</select></label></div><p class="note">Valore degli ultimi periodi e variazione rispetto ai primi (fino a 4 periodi a testa). Il periodo ancora in corso non entra nel confronto. Tocca un riquadro per portarlo nel grafico in alto.</p>${cards || '<p class="note">Nessun dato.</p>'}</div>
        <div class="tsB" data-tscorr><h3>Volume e carico a confronto · ${esc(S.focus || 'totale')}</h3><div class="tsC" style="margin:6px 0 10px"><label>Primo parametro<select data-f="cx">${opt(METRICS.filter(x => !x.tot).map(x => [x.id, x.l]), S.cx)}</select></label><label>Secondo parametro<select data-f="cy">${opt(METRICS.filter(x => !x.tot).map(x => [x.id, x.l]), S.cy)}</select></label><label>Per<select data-f="focus">${opt([['', 'Totale allenamento']].concat(rank.map(k => [k, k])), S.focus)}</select></label></div>
          <div class="tsR"><div><small class="note">${esc(mx.l)}</small>${plotBox([{ n: mx.l, c: PAL[0], v: cv }], mx, 130, {}, hw)}<small class="note">${esc(my.l)}</small>${plotBox([{ n: my.l, c: PAL[1], v: cw }], my, 130, {}, hw)}</div><div>${ctxt}${scat()}</div></div></div>
        <p class="note">${Q.logs} allenamenti registrati, ${Q.sets.toLocaleString('it-IT')} serie.${Q.noKg ? ` ${Q.noKg.toLocaleString('it-IT')} serie sono senza kg (corpo libero, elastici, isometrie): contano in serie e ripetizioni, non nel tonnellaggio.` : ''}${Q.bad ? ` ${Q.bad} carichi oltre ${MAXKG} kg sono errori di battitura e restano fuori dai kg.` : ''} Minuti misurati dall'app in ${Q.dur} allenamenti su ${Q.logs}, stimati negli altri.${Q.noPr ? ` In ${Q.noPr} casi l'esercizio svolto non è più in una scheda: lì mancano RPE e recupero.` : ''}</p>`;
      if (gb && gb.draft) host.querySelector('[data-tsmain] .note').insertAdjacentHTML('afterend', '<p class="note">Questo programma è una bozza: il cliente non lo vede.</p>');
      last = host.clientWidth;
    }
    const tip = (box, x) => { const t = tips[+box.dataset.tp], sv = box.querySelector('svg'), el = box.querySelector('.tsTip'); if (!t || !sv || !el) return; const r = sv.getBoundingClientRect(), W = +sv.dataset.w, pl = +sv.dataset.pl, pr = +sv.dataset.pr, n = t.B.length, f = ((x - r.left) / r.width * W - pl) / (W - pl - pr), i = Math.max(0, Math.min(n - 1, Math.round(f * (n - 1)))); box._i = i; show(box, i); };
    const show = (box, i) => { const t = tips[+box.dataset.tp], sv = box.querySelector('svg'), el = box.querySelector('.tsTip'); if (!t || !sv) return; const W = +sv.dataset.w, pl = +sv.dataset.pl, pr = +sv.dataset.pr, n = t.B.length, px = n === 1 ? (pl + W - pr) / 2 : pl + i / (n - 1) * (W - pl - pr), k = sv.getBoundingClientRect().width / W; const xl = sv.querySelector('.tsX'); xl.setAttribute('x1', px); xl.setAttribute('x2', px); xl.setAttribute('visibility', 'visible');
      el.innerHTML = `<b>${esc(t.B[i].t)}${S.g !== 'prog' && t.B[i].s <= today() && t.B[i].e >= today() ? ' · in corso' : ''}</b>${t.L.filter(s => s.v[i] != null).sort((a, b) => b.v[i] - a.v[i]).map(s => `<div><i style="background:${s.c}"></i>${esc(s.n)}<span>${fmt(s.v[i], t.m, t.L.length === 1)}</span></div>`).join('') || 'Nessun dato'}`; el.hidden = false; const w = el.offsetWidth, bw = box.clientWidth; el.style.left = Math.max(0, Math.min(bw - w, px * k + (px * k > bw / 2 ? -w - 12 : 12))) + 'px'; el.style.top = '4px'; };
    const hide = box => { const el = box.querySelector('.tsTip'), x = box.querySelector('.tsX'); if (el) el.hidden = true; if (x) x.setAttribute('visibility', 'hidden'); };
    if (host._tsOff) host._tsOff(); const ac = new AbortController(), sg = { signal: ac.signal }; host._tsOff = () => ac.abort();
    host.addEventListener('pointermove', e => { const b = e.target.closest('.tsP'); if (b) tip(b, e.clientX); }, sg);
    host.addEventListener('pointerdown', e => { const b = e.target.closest('.tsP'); if (b) tip(b, e.clientX); }, sg);
    host.addEventListener('pointerout', e => { const b = e.target.closest('.tsP'); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) hide(b); }, sg);
    host.addEventListener('keydown', e => { const b = e.target.closest('.tsP'); if (!b || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const n = tips[+b.dataset.tp].B.length; b._i = Math.max(0, Math.min(n - 1, (b._i ?? (e.key === 'ArrowLeft' ? n : -1)) + (e.key === 'ArrowRight' ? 1 : -1))); show(b, b._i); }, sg);
    host.addEventListener('change', e => { const f = e.target.dataset && e.target.dataset.f; if (!f) return; e.stopPropagation(); S[f] = e.target.value; if (f === 'range' && S.range !== 'all' && S.range !== 'c') S.range = +S.range; if (f === 'scope') { S.on = null; S.range = 'all'; } if (f === 'dim') { S.on = null; S.focus = ''; } save(); draw(); }, sg);
    host.addEventListener('click', e => { const q = s => e.target.closest(s); let b;
      if ((b = q('[data-tv]'))) { S.view = b.dataset.tv; save(); return draw(); } if (q('[data-tsm]')) { S.sm = !S.sm; save(); return draw(); } if (q('[data-tav]')) { S.avg = !S.avg; save(); return draw(); } if (q('[data-tall]')) { S.all = true; return draw(); }
      if ((b = q('[data-tk]'))) { const k = b.dataset.tk; if (S.on.includes(k)) { if (S.on.length > 1) S.on = S.on.filter(x => x !== k); } else if (S.on.length < 8) S.on.push(k); else { const n = host.querySelector('[data-tsmsg]'); if (n) n.innerHTML = '<b>Già 8 linee accese: spegnine una, oppure usa «Un riquadro ciascuno» per vederle tutte.</b>'; return; } return draw(); }
      if ((b = q('[data-tm]'))) { S.met = b.dataset.tm; save(); draw(); const h = host.querySelector('[data-tsmain]'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      if (q('[data-tcsv]')) { const m = MET(S.met), c = v => '"' + String(v).replace(/"/g, '""') + '"', n = v => v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ','); const txt = '\ufeff' + [[m.l].concat(F.B.map(x => x.t))].concat((F.tab || []).map(r => [r[0]].concat(r[1].map(n)))).map(r => r.map(c).join(';')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = ('andamento-' + (o.name || 'programma') + '-' + m.id + '.csv').toLowerCase().replace(/[^a-z0-9.]+/g, '-'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); } }, sg);
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!host.isConnected) return ac.abort(); if (host.clientWidth && Math.abs(host.clientWidth - last) > 20) draw(); }, 200); }, sg);
    draw();
  }

  window.TSTAT = { mount, load, build, frame, bucketsOf, setOf, nums, durOf, METRICS, _clear: () => Object.keys(cache).forEach(k => delete cache[k]) };
})();
