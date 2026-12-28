/* Attività guidate: calcoli puri, senza schermo e senza rete (Davide 28/12, r355ag). Li usano guidate.js e tools/guidate/core.test.js.
   Seduta = { sid, week, sort, dow, title, data: { why, safe, rpe:[da,a], sup, deload, blocks, bench } }
   Blocco = { id, t, name, sets, dur (secondi), dist (metri), reps, rest (secondi), rz, z, rpe, cad, pow, pace, hr, tech, note, stop, video, audio }
   Ogni regola di progressione produce una proposta con il motivo: qui non si applica e non si salva niente. */
(function (root) {
  const DISC = {
    bici: ['Bici', 'endurance', 'bici', '🚴'], cyclette: ['Cyclette', 'endurance', 'cyclette', '🚴'], camminata: ['Camminata', 'endurance', 'camminata', '🚶'], corsa: ['Corsa', 'endurance', 'corsa', '🏃'],
    nuoto: ['Nuoto', 'endurance', 'nuoto', '🏊'], rowing: ['Vogatore', 'endurance', 'vogatore', '🚣'], taichi: ['Tai chi', 'mente', 'tai_chi', '☯️'], qigong: ['Qigong', 'mente', 'tai_chi', '☯️'], yoga: ['Yoga', 'mente', 'yoga', '🧘'],
    pilates: ['Pilates', 'mente', 'pilates', '🧘'], mobilita: ['Mobilità', 'mente', 'stretching', '🙆'], equilibrio: ['Equilibrio', 'mente', 'stretching', '🧍'], sport: ['Sport e abilità', 'sport', 'altro', '🎯'], quotidiana: ['Attività quotidiana', 'vita', 'camminata', '🌿']
  };
  const FAM = { endurance: 'Resistenza a zone', mente: 'Mente-corpo ed equilibrio', sport: 'Sport e abilità', vita: 'Attività quotidiana' };
  const BT = { warm: 'Riscaldamento', main: 'Principale', tech: 'Tecnica', bal: 'Equilibrio', rec: 'Recupero', cool: 'Defaticamento' };
  // percentuali di FC massima e di FTP: riferimenti d'uso comune, il coach li sostituisce con le bande della persona
  const Z = {
    Z1: { n: 'Recupero', rpe: [1, 2], talk: 'Parli e potresti cantare', hr: [50, 60], pw: [0, 55], c: '#64748b' }, Z2: { n: 'Facile', rpe: [3, 4], talk: 'Parli a frasi intere', hr: [60, 70], pw: [56, 75], c: '#15803d' },
    Z3: { n: 'Medio', rpe: [5, 6], talk: 'Parli a frasi brevi', hr: [70, 80], pw: [76, 90], c: '#a16207' }, Z4: { n: 'Forte', rpe: [7, 8], talk: 'Dici due o tre parole', hr: [80, 90], pw: [91, 105], c: '#c2410c' },
    Z5: { n: 'Massimo', rpe: [9, 10], talk: 'Non riesci a parlare', hr: [90, 100], pw: [106, 120], c: '#b91c1c' }
  };
  const ZL = ['', 'Z1', 'Z1-Z2', 'Z2', 'Z2-Z3', 'Z3', 'Z4', 'Z5'];
  const RULE = { adh: 80, rpe: 1, pain: 2, tech: 4, up: 7, down: 15, deload: 35, every: 4, mode: 'volume' };
  const RED = {
    chest: ['Dolore o peso al petto', 112], breath: ['Fiato corto che non passa da fermo', 112], faint: ['Svenimento o quasi', 112], neuro: ['Perdita di forza, formicolio o difficoltà a parlare', 112],
    heart: ['Battito irregolare o molto veloce a riposo', 'medico'], fall: ['Caduta', 'medico'], swell: ['Articolazione gonfia o che cede', 'medico']
  };
  const BENCH = {
    bici20: { n: '20 minuti a sforzo costante', how: '10 minuti facili, poi 20 minuti allo sforzo più alto che riesci a tenere uguale dall\'inizio alla fine. Stessa bici, stesso percorso o rulli.', f: [['power', 'Potenza media', 'W', 1], ['hr', 'FC media', 'bpm', 0], ['rpe', 'RPE', '/10', 0]] },
    cammino6: { n: '6 minuti di cammino', how: 'Percorso piano e misurato. Cammina più veloce che puoi senza correre per 6 minuti e segna i metri.', f: [['dist', 'Distanza', 'm', 1], ['hr', 'FC finale', 'bpm', 0], ['rpe', 'RPE', '/10', 0]] },
    corsa20: { n: '20 minuti continui a RPE 5-6', how: 'Percorso piano. 20 minuti allo stesso sforzo, camminando se serve. Segna i metri e i minuti camminati.', f: [['dist', 'Distanza', 'm', 1], ['walk', 'Minuti camminati', 'min', -1], ['hr', 'FC media', 'bpm', 0], ['rpe', 'RPE', '/10', 0]] },
    tandem: { n: 'Piedi in linea con appoggio', how: 'Una mano su un piano stabile, un piede davanti all\'altro. Conta i secondi fino a 30 per lato, fermati se ti sbilanci. Poi la forma: fluidità da 1 a 5.', sup: 1, f: [['left', 'Secondi, sinistro davanti', 's', 1], ['right', 'Secondi, destro davanti', 's', 1], ['flow', 'Fluidità', '/5', 1]] },
    albero: { n: 'Posizione dell\'albero con appoggio vicino', how: 'Accanto a una parete. Conta i secondi fino a 60 per lato. Poi quanto è stato fluido il respiro, da 1 a 5.', sup: 1, f: [['left', 'Secondi, sinistro a terra', 's', 1], ['right', 'Secondi, destro a terra', 's', 1], ['flow', 'Respiro fluido', '/5', 1]] }
  };
  const copy = o => JSON.parse(JSON.stringify(o)), num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  let un = 0; const uid = p => (p || 'x') + Date.now().toString(36) + (un++).toString(36) + Math.random().toString(36).slice(2, 6);
  const avg = L => { L = L.filter(x => x != null && isFinite(x)); return L.length ? L.reduce((a, b) => a + +b, 0) / L.length : null; };
  const r1 = n => Math.round(n * 10) / 10, it = n => String(r1(n)).replace('.', ',');
  const zs = z => String(z || '').split('-').filter(k => Z[k]), zHi = z => { const L = zs(z); return L[L.length - 1] || ''; }, zNum = z => +(zHi(z).slice(1) || 0);

  /* ---------- date ---------- */
  const D = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN; }, iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => iso(D(d) + n * 864e5), days = (a, b) => Math.round((D(b) - D(a)) / 864e5), dow = d => (new Date(D(d)).getUTCDay() + 6) % 7 + 1;
  const weekOf = (starts, d) => Math.floor(days(starts, d) / 7) + 1; // 0 o meno = non ancora cominciato
  const dateOf = (starts, s) => { if (!starts || !s.dow) return null; const a = add(starts, (s.week - 1) * 7); return add(a, (s.dow - dow(a) + 7) % 7); };

  /* ---------- zone della persona ---------- */
  function band(kind, z, zp) { // kind hr|pw → [da, a] oppure null: senza dato della persona non si inventa un numero
    const L = zs(z); if (!L.length || !zp) return null; const own = zp[kind + 'z'], one = k => own && own[k] && own[k][0] != null && own[k][1] != null ? own[k] : num(zp[kind === 'hr' ? 'hrmax' : 'ftp']) ? Z[k][kind].map(p => Math.round(p * num(zp[kind === 'hr' ? 'hrmax' : 'ftp']) / 100)) : null;
    const a = one(L[0]), b = one(L[L.length - 1]); return a && b ? [a[0], b[1]] : null;
  }
  const rpeOf = b => b.rpe && b.rpe[0] != null ? b.rpe : zs(b.z).length ? [Z[zs(b.z)[0]].rpe[0], Z[zHi(b.z)].rpe[1]] : null;

  /* ---------- durata e volume ---------- */
  const n1 = b => Math.max(1, +b.sets || 1), REP = 4; // secondi stimati a ripetizione, solo per la durata totale
  const work = b => n1(b) * (+b.dur || (b.reps ? b.reps * REP : 0)), blockSec = b => work(b) + (n1(b) - 1) * (+b.rest || 0);
  const sec = s => (s.data.blocks || []).reduce((a, b) => a + blockSec(b), 0) || 0, mins = s => Math.round(sec(s) / 60);
  const load = b => b.t !== 'warm' && b.t !== 'cool' && b.t !== 'rec';
  function vol(L) { const o = { sec: 0, m: 0, reps: 0, hard: 0, sets: 0 }; L.forEach(s => (s.data.blocks || []).forEach(b => { const n = n1(b); o.sec += blockSec(b); if (b.dist && !b.dur) o.m += n * b.dist; if (b.reps && !b.dur) o.reps += n * b.reps; if (zNum(b.z) >= 3) { o.hard += work(b); } if (load(b) && n > 1) o.sets += n; })); return o; }
  const pct = (a, b) => a ? r1((b - a) / a * 100) : null;
  /* salto da una settimana all'altra rispetto alla regola: 5-10% di volume oppure più intensità, mai insieme */
  function jump(a, b) {
    const x = vol(a), y = vol(b), v = pct(x.sec, y.sec), top = L => Math.max(0, ...L.flatMap(s => s.data.blocks || []).map(k => zNum(k.z))), more = y.hard > x.hard * 1.02 || y.sets > x.sets || top(b) > top(a), w = [];
    if (v != null && v > 10.5) w.push(`+${it(v)}% di volume: sopra il 10%`); if (v != null && v > 5 && more) w.push('aumentano insieme volume e intensità'); if (top(b) > top(a) + 1) w.push('salto di due zone');
    return { v, more, warn: w, from: x, to: y };
  }

  /* ---------- trasformazioni: danno sempre sedute nuove, le originali non si toccano ---------- */
  const rs = (v, st) => Math.max(st, Math.round(v / st) * st), stepOf = v => v >= 600 ? 60 : v >= 120 ? 30 : 5;
  const fresh = (s, w) => { const c = copy(s); c.sid = uid('w' + w); c.week = w; (c.data.blocks || []).forEach(b => { b.id = uid('b'); }); return c; };
  const isBench = s => !!(s.data && s.data.bench);
  function retitle(c) { // «Lungo 70'», «Ripetute 5 × 3'»: il numero nel nome segue quello vero
    const iv = c.data.blocks.find(b => n1(b) > 1 && load(b)); c.data.blocks.forEach(b => { if (n1(b) > 1 && b.name) b.name = b.name.replace(/^\d+(?= × )/, b.sets); });
    if (/\d+ × /.test(c.title)) { if (iv) c.title = c.title.replace(/\d+(?= × )/, iv.sets); } else c.title = c.title.replace(/\d+'$/, mins(c) + "'"); return c;
  }
  function scale(L, w, k) { // k = fattore sulla parte allenante; con gli intervalli si tolgono ripetute prima dei minuti
    return L.map(s => { const c = fresh(s, w); c.data.blocks.forEach(b => { if (!load(b)) return; const n = n1(b);
      if (k < 1 && n > 1) { const m = Math.max(1, Math.round(n * k)); if (m < n) { b.sets = m; return; } }
      if (k > 1 && n > 1) return; ['dur', 'dist', 'reps'].forEach(f => { if (+b[f]) b[f] = f === 'dur' ? rs(b[f] * k, stepOf(b[f])) : f === 'dist' ? rs(b[f] * k, 50) : Math.max(1, Math.round(b[f] * k)); }); }); return retitle(c); });
  }
  function up(L, w, p) { // più volume: il totale della settimana sale di p%, nessun blocco singolo oltre il 15%
    L = L.filter(s => !isBench(s)); const all = L.flatMap(s => s.data.blocks), st = all.filter(b => load(b) && n1(b) === 1), a = all.reduce((x, b) => x + blockSec(b), 0), b = st.reduce((x, y) => x + blockSec(y), 0);
    if (!st.length) return null; const k = a && b ? Math.min(1.15, 1 + p / 100 * a / b) : 1 + p / 100; return scale(L, w, k);
  }
  function harder(L, w) { // un blocco in più, niente altro
    const N = L.filter(s => !isBench(s)).map(s => fresh(s, w)); for (const f of [b => n1(b) > 1 && zNum(b.z) >= 3, b => n1(b) > 1 && load(b)]) { const c = N.map(s => [s, s.data.blocks.find(f)]).filter(x => x[1]).sort((x, y) => n1(x[1]) - n1(y[1]))[0]; if (c) { c[1].sets = n1(c[1]) + 1; retitle(c[0]); return N; } } return null;
  }
  function deload(L, w, p) { return scale(L.filter(s => !isBench(s)), w, 1 - p / 100).map(s => { s.data.deload = true; s.data.blocks.forEach(b => { if (zNum(b.z) > 2) b.z = 'Z2'; delete b.rpe; }); const h = s.data.rpe; if (h) s.data.rpe = [Math.min(h[0], 2), Math.min(h[1], 4)]; return s; }); }
  function make(kind, L, w, rule) {
    const R = Object.assign({}, RULE, rule), B = L.filter(s => !isBench(s)); if (!B.length) return L.map(s => fresh(s, w));
    if (kind === 'volume') return up(B, w, R.up) || harder(B, w) || B.map(s => fresh(s, w));
    if (kind === 'intensity') return harder(B, w) || up(B, w, R.up) || B.map(s => fresh(s, w));
    if (kind === 'down') return scale(B, w, 1 - R.down / 100); if (kind === 'deload') return deload(B, w, R.deload); return B.map(s => fresh(s, w));
  }
  /* 4, 6 o 8 settimane da un modello: le settimane scritte restano come sono, le altre crescono dall'ultima di lavoro; ogni quarta scarica e ripete il test */
  function generate(L, weeks, rule) {
    const R = Object.assign({}, RULE, rule), top = Math.max(0, ...L.map(s => s.week)), out = L.filter(s => s.week <= weeks).map(s => fresh(s, s.week)), at = w => out.filter(s => s.week === w), T = L.filter(isBench).sort((a, b) => a.week - b.week)[0];
    for (let w = top + 1; w <= weeks; w++) { let p = w - 1; while (p > 1 && at(p).some(s => s.data.deload)) p--; const src = at(p); if (!src.length) break;
      const de = w % R.every === 0; let N = make(de ? 'deload' : R.mode, src, w, R); if (de && T) { const b = fresh(T, w), last = N[N.length - 1]; b.sort = last ? last.sort : b.sort; b.dow = last ? last.dow : b.dow; N = N.slice(0, -1).concat(b); while (N.length > 2 && pct(vol(src).sec, vol(N).sec) > -25) N.splice(1, 1); } out.push(...N); }
    return out.sort((a, b) => a.week - b.week || a.sort - b.sort);
  }

  /* ---------- differenze leggibili ---------- */
  const mmss = s => { s = Math.round(+s || 0); const m = Math.floor(s / 60), r = s % 60; return r ? (m ? `${m}'${String(r).padStart(2, '0')}"` : `${r}"`) : `${m}'`; };
  const what = b => { const u = b.dur ? mmss(b.dur) : b.dist ? (b.dist >= 1000 ? it(b.dist / 1000) + ' km' : b.dist + ' m') : b.reps ? b.reps + ' ripetizioni' : 'libero', n = n1(b); return (n > 1 ? n + ' × ' : '') + u + (b.z ? ' ' + b.z : '') + (n > 1 && b.rest ? `, recupero ${mmss(b.rest)}${b.rz ? ' ' + b.rz : ''}` : ''); };
  function diff(a, b) {
    const out = [], so = L => L.slice().sort((x, y) => x.sort - y.sort), A = so(a), B = so(b);
    for (let i = 0; i < Math.max(A.length, B.length); i++) { const x = A[i], y = B[i]; if (!x) { out.push(`+ «${y.title}», ${mins(y)}'`); continue; } if (!y) { out.push(`tolta «${x.title}»`); continue; }
      const p = [], X = x.data.blocks || [], Y = y.data.blocks || []; if (x.title !== y.title) p.push(`diventa «${y.title}»`); if ((x.dow || 0) !== (y.dow || 0)) p.push('cambia giorno');
      for (let k = 0; k < Math.max(X.length, Y.length); k++) { const m = X[k], n = Y[k]; if (!m) p.push(`+ ${n.name || BT[n.t]} ${what(n)}`); else if (!n) p.push(`tolto ${m.name || BT[m.t]}`); else if (what(m) !== what(n)) p.push(`${n.name || BT[n.t]}: ${what(m)} → ${what(n)}`); else if (m.name !== n.name) p.push(`«${m.name}» → «${n.name}»`); }
      if (p.length) out.push(`${x.title}: ${p.join('; ')}`); }
    return out;
  }

  const baseWeek = (S, w) => { let p = w - 1; const de = k => S.some(s => s.week === k && s.data.deload); while (p > 1 && de(p) && !de(w)) p--; return S.filter(s => s.week === p); };

  /* ---------- la proposta per la settimana dopo ---------- */
  const okLog = l => l && (l.status === 'done' || l.status === 'partial');
  function facts(S, logs, prev) {
    const M = {}; logs.forEach(l => { M[l.sid] = l; }); const L = S.map(s => M[s.sid]).filter(Boolean), done = L.filter(okLog), T = done.map(l => { const s = S.find(x => x.sid === l.sid); return s && s.data.rpe && l.rpe != null ? +l.rpe - s.data.rpe[1] : null; });
    const pains = L.filter(l => l.status !== 'skipped').map(l => l.pain), pp = (prev || []).map(l => l.pain).filter(x => x != null);
    return { plan: S.length, done: done.length, logged: L.length, adh: S.length ? Math.round(done.length / S.length * 100) : 0, rpe: avg(done.map(l => l.rpe)), over: avg(T), overMax: T.some(x => x != null) ? Math.max(...T.filter(x => x != null)) : null, pain: pains.some(x => x != null) ? Math.max(...pains.filter(x => x != null)) : null,
      painPrev: pp.length ? Math.max(...pp) : null, tech: avg(done.map(l => l.tech)), energy: avg(done.map(l => l.energy)), stop: L.filter(l => l.stop), hard: done.filter(l => l.feel === 'hard').length, easy: done.filter(l => l.feel === 'easy').length };
  }
  function propose(S, logs, prev, rule, opt) {
    const R = Object.assign({}, RULE, rule), F = facts(S, logs, prev), W = [], n = (a, u) => it(a) + (u || ''); opt = opt || {};
    const out = (kind, why, p) => ({ kind, pct: p == null ? null : p, why, f: F });
    if (F.stop.length || opt.hold) { const l = F.stop[0]; return out('stop', [l ? `Dolore da valutare${l.pain != null ? ' (' + l.pain + '/10' + (l.pain_site ? ', ' + l.pain_site : '') + ')' : ''}${(l.red || []).length ? ': ' + l.red.map(k => (RED[k] || [k])[0].toLowerCase()).join(', ') : ''}. Nessun carico finché non lo hai sentito.` : 'Il programma è in pausa.']); }
    if (!F.done) return out('repeat', [F.logged ? 'Nessuna seduta svolta: si riparte dalla stessa settimana.' : 'Nessun esito registrato: senza dati non si aumenta.']);
    if (F.over != null && (F.over > R.rpe || F.overMax >= 2.5)) W.push(`sforzo sopra l'obiettivo di ${n(F.over)} punti in media`);
    if (F.tech != null && F.tech < 3) W.push(`tecnica ${n(F.tech, '/5')}, sotto 3`);
    if (F.pain != null && F.pain > R.pain) W.push(`dolore fino a ${F.pain}/10`);
    if (F.energy != null && F.energy <= 2) W.push(`energia ${n(F.energy, '/5')}: recupero scarso`);
    if (W.length) return W.length > 1 || F.pain >= 5 ? out('down', [`${W.join('; ')}. ${W.length > 1 ? 'Più di un segnale insieme' : 'Dolore alto'}: meno ${R.down}%.`], -R.down) : out('repeat', [`${W[0]}. Un solo segnale: si ripete la settimana.`]);
    if (opt.deload) return out('deload', [`La settimana ${opt.week + 1} è la ${R.every}ª del ciclo: scarico del ${R.deload}%${opt.bench ? ' con il test' : ''}.`], -R.deload);
    if (F.adh < R.adh) return out('repeat', [`Fatte ${F.done} sedute su ${F.plan} (${F.adh}%), sotto l'${R.adh}%: si ripete.`]);
    const miss = [F.rpe == null && 'lo sforzo', F.pain == null && 'il dolore', F.tech == null && 'la tecnica'].filter(Boolean); if (miss.length) return out('repeat', [`Manca ${miss.join(' e ')}: senza questo dato non si aumenta.`]);
    if (F.over != null && F.over > 0) return out('repeat', [`Sforzo appena sopra l'obiettivo (+${n(F.over)}): si consolida.`]);
    if (F.painPrev != null && F.pain > F.painPrev + 1) return out('repeat', [`Dolore salito da ${F.painPrev} a ${F.pain}/10: non è stabile, si ripete.`]);
    if (F.tech < R.tech) return out('repeat', [`Tecnica ${n(F.tech, '/5')}: per aumentare serve almeno ${R.tech}.`]);
    const g = `Fatte ${F.done} su ${F.plan}, sforzo ${n(F.rpe)} nell'obiettivo, dolore ${F.pain}/10, tecnica ${n(F.tech, '/5')}`;
    return R.mode === 'intensity' ? out('intensity', [g + ': si aggiunge un blocco, il volume resta uguale.']) : out('volume', [g + `: più ${R.up}% di volume, l'intensità resta uguale.`], R.up);
  }
  /* settimana da decidere: l'ultima aperta, quando è tutta registrata o è finita */
  function due(p, S, logs, today) {
    const w = p.open, L = S.filter(s => s.week === w); if (p.status !== 'active' || !L.length || !p.starts) return null;
    const all = L.every(s => logs.some(l => l.sid === s.sid)); if (!all && weekOf(p.starts, today) <= w) return null; return w >= p.weeks ? { week: w, last: true, all } : { week: w, all };
  }
  /* sedute dopo la decisione. src 'plan' = la settimana già preparata, 'rule' = calcolata dalla settimana appena fatta */
  function next(S, logs, week, kind, src, rule, weeks) {
    const L = S.filter(s => s.week === week), has = new Set(logs.map(l => l.sid)), later = S.filter(s => s.week > week), lk = later.some(s => has.has(s.sid)); let out = S.map(copy);
    if (kind === 'stop' || (src === 'plan' && S.some(s => s.week === week + 1))) return { ses: out, weeks };
    const ins = (kind === 'repeat' || kind === 'down') && !lk && later.length && weeks < 52; if (ins) { out.forEach(s => { if (s.week > week) s.week++; }); weeks++; }
    const N = make(kind, L, week + 1, rule), bench = !ins && S.find(s => s.week === week + 1 && isBench(s)); if (bench && kind === 'deload') { const b = copy(bench), l = N.pop(); if (l) { b.sort = l.sort; b.dow = l.dow; } N.push(b); }
    out = out.filter(s => s.week !== week + 1 || has.has(s.sid)).concat(N.filter(x => !has.has(x.sid))); return { ses: out.sort((a, b) => a.week - b.week || a.sort - b.sort), weeks: Math.max(weeks, week + 1), ins };
  }

  /* ---------- seduta guidata ---------- */
  function steps(s) { const O = []; (s.data.blocks || []).forEach((b, i) => { const n = n1(b); for (let k = 1; k <= n; k++) { O.push({ k: 'work', b: i, i: k, n, sec: +b.dur || null, z: b.z || '' }); if (k < n && +b.rest) O.push({ k: 'rest', b: i, i: k, n, sec: +b.rest, z: b.rz || '' }); } }); return O; }
  function zoneTime(segs) { const o = {}; (segs || []).forEach(x => { const z = x.z || 'altro'; o[z] = (o[z] || 0) + (+x.sec || 0); }); return o; }

  /* ---------- cosa fare oggi (cliente) ---------- */
  function agenda(p, S, logs, today) {
    const cal = p.starts ? weekOf(p.starts, today) : 1, M = {}; logs.forEach(l => { M[l.sid] = l; }); const L = S.filter(s => s.week <= p.open).map(s => ({ s, l: M[s.sid] || null, d: dateOf(p.starts, s) })).sort((a, b) => a.s.week - b.s.week || a.s.sort - b.s.sort), todo = L.filter(x => !x.l);
    const w = Math.max(1, Math.min(cal, p.open)), here = todo.filter(x => x.s.week === w), pick = here.find(x => x.d === today) || here.filter(x => x.d && x.d < today).pop() || here.find(x => !x.d) || (cal < 1 ? null : here[0]) || todo.filter(x => x.s.week < w).pop() || null;
    return { cal, L, todo, pick: cal < 1 ? null : pick, next: cal < 1 || !pick ? todo[0] || null : null, /* next = la prossima, quando oggi non c'è niente da recuperare */ today: !!(pick && pick.d === today), wait: cal >= 1 && !todo.length && p.open < p.weeks, end: !todo.length && p.open >= p.weeks };
  }
  function progress(p, S, logs, today) {
    const M = {}; logs.forEach(l => { M[l.sid] = l; }); const W = [];
    for (let w = 1; w <= Math.min(p.open, p.weeks); w++) { const L = S.filter(s => s.week === w), G = L.map(s => M[s.sid]).filter(Boolean), ok = G.filter(okLog), past = L.filter(s => M[s.sid] || (p.starts && add(p.starts, w * 7) <= today)).length; W.push({ w, plan: L.length, due: past, done: ok.length, min: Math.round(ok.reduce((a, l) => a + (+l.min || 0), 0)), target: L.reduce((a, s) => a + mins(s), 0), rpe: avg(ok.map(l => l.rpe)), pain: ok.some(l => l.pain != null) ? Math.max(...ok.map(l => l.pain || 0)) : null, tech: avg(ok.map(l => l.tech)), zone: zoneTime(ok.flatMap(l => l.segs || [])) }); }
    const du = W.reduce((a, x) => a + x.due, 0), dn = W.reduce((a, x) => a + x.done, 0); return { W, due: du, done: dn, adh: du ? Math.round(dn / du * 100) : null, min: W.reduce((a, x) => a + x.min, 0), zone: zoneTime(logs.filter(okLog).flatMap(l => l.segs || [])) };
  }

  /* ---------- orologio: la stessa attività arrivata da un dispositivo ---------- */
  function wear(l, A, act) {
    const near = { bici: /bici|rulli|spinning|cyclette|mtb/, cyclette: /bici|rulli|spinning|cyclette/, camminata: /cammin|corsa|tapis|escurs|cane/, corsa: /corsa|tapis|trail|cammin/ }[act], a0 = Date.parse(l.started_at), a1 = Date.parse(l.ended_at);
    const C = (A || []).filter(a => a.source !== 'manual' && !a.hidden && a.day === l.day).map(a => { const s = Date.parse(a.start_at), e = s + (+a.min || 0) * 6e4; if (a0 && a1 && s) { const o = Math.min(a1, e) - Math.max(a0, s); return o >= Math.min(a1 - a0, e - s) / 2 && o > 0 ? [a, 2] : null; } return (a.type === act || (near && near.test(a.type))) && Math.abs((+a.min || 0) - (+l.min || 0)) <= Math.max(5, (+l.min || 0) * .25) ? [a, 1] : null; }).filter(Boolean).sort((x, y) => y[1] - x[1]);
    return C.length ? C[0][0] : null;
  }
  function advice(l) {
    const R = (l.red || []).map(k => RED[k]).filter(Boolean); if (R.some(r => r[1] === 112)) return { lv: 112, t: 'Fermati e chiama il 112 adesso', x: 'Siediti, non restare solo e non metterti alla guida. Avvisa il coach dopo.' };
    if (R.length) return { lv: 'medico', t: 'Fermati e senti il medico oggi', x: 'Non riprendere le sedute finché non ti ha visto. Se hai battuto la testa o peggiori, chiama il 112.' };
    if (l.pain >= 6) return { lv: 'medico', t: 'Fermati: dolore alto', x: 'Niente carico su quella zona. Se domani è uguale o peggio senti il medico.' };
    return { lv: 'fisio', t: 'Fermati: dolore nuovo o diverso', x: 'Niente sedute finché il coach non ti risponde. Se dura più di 48 ore fallo vedere a un medico o a un fisioterapista.' };
  }

  /* ---------- modelli dell'app ---------- */
  const m = x => Math.round(x * 60), b = (t, name, min, z, o) => Object.assign({ t, name, dur: min ? m(min) : null }, z ? { z } : {}, o || {}), iv = (n, min, z, rest, rz, o) => b('main', `${n} × ${it(min)} minuti`, min, z, Object.assign({ sets: n, rest: m(rest), rz }, o));
  const s = (week, sort, dw, title, rpe, why, blocks, o) => ({ week, sort, dow: dw, title, data: Object.assign({ why, rpe, blocks }, o || {}) });
  const CAD = { cad: [85, 95] }, wu = (n, z) => b('warm', 'Parti piano', n, z || 'Z1'), cd = n => b('cool', 'Chiudi piano', n, 'Z1');
  const steady = (tot, z, name, o, w, c) => [wu(w || 10, 'Z1-Z2'), b('main', name, tot - (w || 10) - (c || 5), z, o), cd(c || 5)];
  const bn = (k, pre, post) => ({ bench: { proto: k } });
  const zoneStop = 'Fermati se senti dolore al petto, giramenti o fiato corto che non passa.';
  const TPL = [
    { k: 'bici', name: 'Bici a zone, 3 volte a settimana', family: 'endurance', discipline: 'bici', data: { goal: 'Base aerobica e soglia', level: 'Intermedio', safe: zoneStop, metrics: ['FC', 'potenza', 'cadenza', 'RPE'], rule: { mode: 'volume' } }, mk: () => [
      ...[[1, 45, [5, 3, 'Z3', 3], 60], [2, 50, [6, 3, 'Z3', 3], 70], [3, 50, [4, 5, 'Z4', 4], 75]].flatMap(([w, a, i, l]) => [
        s(w, 1, 2, `Fondo facile ${a}'`, [3, 4], 'Costruisce la base: devi finire con la sensazione di poterne fare ancora.', steady(a, 'Z2', 'Ritmo costante', CAD)),
        s(w, 2, 4, `Ripetute ${i[0]} × ${i[1]}'`, i[2] === 'Z4' ? [6, 8] : [5, 6], i[2] === 'Z4' ? 'Alza il ritmo che riesci a tenere a lungo.' : 'Abitua gambe e fiato a un ritmo medio.', [wu(10, 'Z1-Z2'), iv(i[0], i[1], i[2], i[3], 'Z1', Object.assign({ note: 'Tutte uguali: se l\'ultima crolla, la prima era troppo forte.' }, CAD)), cd(8)]),
        s(w, 3, 6, `Lungo ${l}'`, [3, 4], 'Il tempo in sella conta più della velocità.', steady(l, 'Z2', 'Ritmo costante', Object.assign({ note: 'Bevi ogni 15 minuti.' }, CAD)))]),
      s(4, 1, 2, 'Scarico 40\'', [2, 3], 'Settimana leggera: serve a recuperare quello che hai costruito.', steady(40, 'Z1-Z2', 'Agile e leggero', CAD), { deload: true }), s(4, 2, 4, 'Scarico 40\'', [2, 3], 'Ancora leggero, per arrivare fresco al test.', steady(40, 'Z1-Z2', 'Agile e leggero', CAD), { deload: true }),
      s(4, 3, 6, 'Test 20 minuti', [7, 8], 'Ci dice quanto sei migliorato e aggiorna le zone.', [wu(10, 'Z1-Z2'), b('main', 'Test', 20, 'Z4', { note: BENCH.bici20.how }), cd(10)], Object.assign({ deload: true }, bn('bici20')))] },
    { k: 'camminata', name: 'Camminata progressiva', family: 'endurance', discipline: 'camminata', data: { goal: 'Camminare di più e con più passo', level: 'Principiante', safe: zoneStop + ' Scarpe chiuse, percorso piano.', metrics: ['minuti', 'passi', 'RPE'], rule: { mode: 'volume' } }, mk: () => [
      ...[[1, 25, 3, 35], [2, 27, 3, 37], [3, 29, 3, 40]].flatMap(([w, a, i, l]) => [s(w, 1, 1, `Passo facile ${a}'`, [3, 4], 'Regolare, senza fermarti.', steady(a, 'Z2', 'Passo costante', { talk: 1 }, 5, 3)),
        s(w, 2, 3, `Cambi di passo ${i} × 2'`, [4, 5], 'I tratti svelti allenano il cuore senza correre.', [wu(8), iv(i, 2, 'Z3', 2, 'Z1', { name: 'Passo svelto', tech: 'Passi brevi e frequenti, braccia piegate.' }), cd(6)]), s(w, 3, 6, `Camminata lunga ${l}'`, [3, 4], 'La più importante della settimana.', steady(l, 'Z2', 'Passo costante', {}, 5, 3))]),
      s(4, 1, 1, 'Scarico 20\'', [2, 3], 'Settimana leggera.', steady(20, 'Z1-Z2', 'Passo comodo', {}, 4, 3), { deload: true }), s(4, 2, 3, 'Scarico 20\'', [2, 3], 'Ancora leggero.', steady(20, 'Z1-Z2', 'Passo comodo', {}, 4, 3), { deload: true }),
      s(4, 3, 6, 'Test 6 minuti', [5, 6], 'La distanza in 6 minuti è il tuo punto di riferimento.', [wu(6), b('main', 'Test', 6, 'Z3', { note: BENCH.cammino6.how }), cd(6)], Object.assign({ deload: true }, bn('cammino6')))] },
    { k: 'corsa', name: 'Dalla camminata alla corsa', family: 'endurance', discipline: 'corsa', data: { goal: 'Correre in modo continuo', level: 'Principiante', safe: zoneStop + ' Un giorno di riposo tra due corse. Intervalli veloci solo quando corri 20 minuti di fila senza dolore.', metrics: ['minuti', 'RPE', 'dolore'], rule: { mode: 'intensity' } }, mk: () => [
      ...[[1, [6, 6, 6]], [2, [7, 6, 6]], [3, [7, 6, 7]]].flatMap(([w, N]) => N.map((n, x) => [x + 1, n, 1, 2]).map(([k, n, r, c]) => s(w, k, [2, 4, 6][k - 1], `Corri e cammina ${n} × ${r}'`, [4, 5], k === 1 ? 'La corsa a tratti abitua tendini e articolazioni.' : 'Stessa seduta: conta la regolarità.', [b('warm', 'Camminata svelta', 6, 'Z1-Z2'), iv(n, r, 'Z2-Z3', c, 'Z1', { name: 'Corsa leggera', tech: 'Passi corti, appoggi rapidi, spalle morbide.', stop: 'Se il dolore supera 3 su 10, cammina fino alla fine.' }), b('cool', 'Camminata', 5, 'Z1')]))),
      s(4, 1, 2, 'Scarico: corri e cammina', [3, 4], 'Settimana leggera.', [b('warm', 'Camminata svelta', 6, 'Z1-Z2'), iv(5, 1, 'Z2', 2, 'Z1', { name: 'Corsa leggera' }), b('cool', 'Camminata', 5, 'Z1')], { deload: true }), 
      s(4, 2, 5, 'Test 20 minuti', [5, 6], 'Quanta strada fai e quanti minuti devi camminare.', [b('warm', 'Camminata svelta', 6, 'Z1-Z2'), b('main', 'Test', 20, 'Z3', { note: BENCH.corsa20.how }), b('cool', 'Camminata', 5, 'Z1')], Object.assign({ deload: true }, bn('corsa20')))] },
    { k: 'taichi', name: 'Tai chi e equilibrio, over 60', family: 'mente', discipline: 'taichi', data: { goal: 'Equilibrio, controllo del peso, fluidità', level: 'Principiante', sup: true, safe: 'Sempre una sedia stabile o un piano a portata di mano. Mai equilibrio senza appoggio se c\'è rischio di caduta. Fermati se gira la testa.', metrics: ['tecnica', 'secondi in equilibrio', 'fluidità'], rule: { mode: 'volume' } }, mk: () => {
      const eq = 'Una mano sull\'appoggio per tutto il blocco.', T = { 1: [['tech', 'Forma con appoggio', 12, 'Segui il ritmo del respiro, ginocchia morbide.'], 'Impari a spostare il peso senza fretta.'], 2: [['tech', 'Forma con trasferimenti di peso', 15, 'Porta tutto il peso su un piede prima di muovere l\'altro.'], 'Il passo sicuro nasce dal peso ben spostato.'], 3: [['tech', 'Sequenza con cambi di direzione', 20, 'Gira prima lo sguardo, poi il bacino, poi il piede.'], 'Cambiare direzione è il momento in cui si cade di più: qui lo alleni con calma.'] };
      const day = (w, k) => s(w, k, [1, 3, 5][k - 1], T[w][0][1], [2, 4], T[w][1], [b('warm', 'Respiro e postura', 8, '', { tech: 'Piedi larghi quanto il bacino, spalle giù, espira lento.' }), b(T[w][0][0], T[w][0][1], T[w][0][2], '', { tech: T[w][0][3] }), b('bal', 'Equilibrio con appoggio', 5, '', { note: eq, stop: 'Se ti sbilanci due volte di fila, siediti e respira.' }), b('cool', 'Chiusura', 5, '', { tech: 'Rallenta fino a fermarti.' })], { sup: true });
      return [1, 2, 3].flatMap(w => [1, 2, 3].map(k => day(w, k))).concat([1, 2].map(k => s(4, k, [1, 3][k - 1], 'Scarico: respiro e forma breve', [1, 3], 'Settimana leggera, movimenti che già conosci.', [b('warm', 'Respiro e postura', 8), b('tech', 'Forma con appoggio', 10), b('cool', 'Chiusura', 5)], { deload: true, sup: true })),
        s(4, 3, 5, 'Test di equilibrio con appoggio', [2, 3], 'Lo stesso test ogni 4 settimane fa vedere i progressi.', [b('warm', 'Respiro e postura', 6), b('bal', 'Test', 5, '', { note: BENCH.tandem.how }), b('tech', 'Forma con appoggio', 8), b('cool', 'Chiusura', 4)], Object.assign({ deload: true, sup: true }, bn('tandem')))); } },
    { k: 'yoga', name: 'Yoga di base, 3 volte a settimana', family: 'mente', discipline: 'yoga', data: { goal: 'Mobilità, respiro, controllo', level: 'Principiante', safe: 'Niente dolore nelle posizioni: riduci l\'ampiezza o usa un cuscino. Non trattenere il respiro.', metrics: ['tecnica', 'secondi in equilibrio'], rule: { mode: 'volume' } }, mk: () => {
      const day = (w, k, n) => s(w, k, [1, 3, 5][k - 1], k === 2 ? 'Fianchi e schiena' : k === 1 ? 'In piedi e respiro' : 'Sequenza completa', [2, 4], k === 2 ? 'Sciolgono le zone che stanno ferme tutto il giorno.' : 'Movimento e respiro insieme, senza fretta.', [b('warm', 'Respiro da seduto', 4, '', { tech: 'Conta 4 per inspirare e 6 per espirare.' }), b('main', k === 2 ? 'Gatto, bambino, colomba da terra' : 'Saluto al sole, versione facile', n, '', { tech: 'Ogni movimento dura un respiro.' }), b('bal', 'Albero vicino alla parete', 4, '', { note: 'Dito sulla parete quando serve.' }), b('cool', 'Rilassamento a terra', 5)]);
      return [[1, 12], [2, 14], [3, 15]].flatMap(([w, n]) => [1, 2, 3].map(k => day(w, k, n))).concat([1, 2].map(k => s(4, k, [1, 3][k - 1], 'Scarico: respiro e mobilità', [1, 3], 'Settimana leggera.', [b('warm', 'Respiro da seduto', 4), b('main', 'Sequenza facile', 9), b('cool', 'Rilassamento a terra', 5)], { deload: true })),
        s(4, 3, 5, 'Test dell\'albero', [2, 3], 'Lo stesso test ogni 4 settimane.', [b('warm', 'Respiro e saluto al sole', 6), b('bal', 'Test', 5, '', { note: BENCH.albero.how }), b('cool', 'Rilassamento a terra', 5)], Object.assign({ deload: true, sup: true }, bn('albero')))); } }
  ];
  const seed = k => { const t = TPL.find(x => x.k === k); if (!t) return null; const d = copy(t.data); d.rule = Object.assign({}, RULE, d.rule); return { name: t.name, family: t.family, discipline: t.discipline, data: d, ses: t.mk().map(x => { x.sid = uid('w' + x.week); x.data.blocks.forEach(y => { y.id = uid('b'); Object.keys(y).forEach(f => { if (y[f] == null) delete y[f]; }); }); return x; }) }; };

  const api = { DISC, FAM, BT, Z, ZL, RULE, RED, BENCH, TPL: TPL.map(t => ({ k: t.k, name: t.name, family: t.family, discipline: t.discipline })), seed, copy, num, uid, avg, it, iso, add, days, dow, weekOf, dateOf, band, rpeOf, zHi, zNum, sec, mins, blockSec, vol, jump, baseWeek, make, generate, diff, what, mmss, facts, propose, due, next, steps, zoneTime, agenda, progress, wear, advice, isBench, okLog, pct };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GUIDECORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
