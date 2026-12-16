/* Sedute e microcicli di un programma (window.MCP), Davide 16/12.
   1) "+ Seduta": crea un nuovo allenamento dentro il mesociclo. Di base (profiles.prefs.newSesAll, predefinito sì)
      la seduta c'è in tutti i microcicli del mesociclo; altrimenti solo nel microciclo scelto: workouts.cycle.only = [k...].
   2) "Copia microciclo": copia serie/ripetizioni/carichi/RPE di un microciclo in altri, su tutte le sedute del programma
      (o su quelle scelte), identico o con una progressione di blocco applicata microciclo per microciclo.
   3) BLOCKS: progressioni per blocchi interi (accumulo, intensificazione, realizzazione, ondulate…), una parte presa
      dalle progressioni più usate nei programmi Coach Plus del coach, una dai riferimenti di programmazione.
   Nessun SQL: cycle è jsonb, le celle dei microcicli sono items[].weeks[k] come in train.js. */
(function () {
  if (typeof window === 'undefined' || window.MCP) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = x => JSON.parse(JSON.stringify(x));
  const L = j => String.fromCharCode(65 + j);

  /* ---------- seduta presente in un microciclo ---------- */
  const onlyOf = w => { const c = w && w.cycle && typeof w.cycle === 'object' ? w.cycle : null; return c && Array.isArray(c.only) && c.only.length ? c.only.map(Number) : null; };
  const on = (w, k) => { const o = onlyOf(w); return !o || k == null || o.includes(+k); };

  /* ---------- impostazione generale: nuova seduta in tutti i microcicli ---------- */
  const newAll = () => { const p = window.DC && DC.prof && DC.prof.prefs; if (p && typeof p.newSesAll === 'boolean') return p.newSesAll; try { const v = localStorage.getItem('newSesAll'); return v == null ? true : v === '1'; } catch (e) { return true; } };
  async function setNewAll(v) {
    v = !!v; try { localStorage.setItem('newSesAll', v ? '1' : '0'); } catch (e) {}
    const dc = window.DC; if (!(dc && dc.sb && dc.me && dc.prof)) return { local: true };
    const prefs = Object.assign({}, dc.prof.prefs || {}, { newSesAll: v }); dc.prof.prefs = prefs;
    const r = await dc.sb.from('profiles').update({ prefs }).eq('id', dc.me.id); return { error: r.error };
  }

  /* ---------- lettura e scrittura delle celle ---------- */
  const n = v => { if (v === '' || v == null) return null; const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
  const r05 = x => Math.round(x * 2) / 2;
  const cellOf = (i, k, nW) => { const w = Array.isArray(i.weeks) && i.weeks.length === nW ? i.weeks[k] : null; return clone(w || { sets: +i.sets || 3, reps: String(i.reps || '10'), load: i.load ?? '', rpe: i.rpe ?? '', rest: i.rest ?? '', pct: i.pct ?? '', deload: false }); };
  const ensureWeeks = (i, nW) => { if (Array.isArray(i.weeks) && i.weeks.length === nW) return; const old = Array.isArray(i.weeks) ? i.weeks : []; i.weeks = [...Array(nW).keys()].map(k => old[k] ? old[k] : cellOf({ ...i, weeks: null }, 0, nW)); };
  // ripetizioni: "8-12", "10", "12/lato", tempi 60" e 25min
  const rng = r => { r = String(r == null ? '' : r).trim(); let m = r.match(/^(\d+)\s*[-–/]\s*(\d+)(.*)$/); if (m && !/^["'”]/.test(m[3])) return { a: +m[1], b: +m[2], t: m[3], two: true }; m = r.match(/^(\d+)(?!\s*["'”]|\s*min)(\D.*)?$/i); return m ? { a: +m[1], b: +m[1], t: m[2] || '', two: false } : null; };
  const fmtR = R => (R.two && R.b !== R.a ? R.a + '-' + R.b : String(R.a)) + R.t;
  const shiftR = (R, d, min) => { const a = Math.max(min || 1, R.a + d), b = Math.max(a, R.b + d); return fmtR({ ...R, a, b }); };
  const tm = r => { r = String(r == null ? '' : r).trim(); let m = r.match(/^(\d+)\s*["”]$/); if (m) return { s: +m[1], f: s => s + '"' }; m = r.match(/^(\d+)\s*(?:min|')(.*)$/i); if (m) return { s: +m[1] * 60, f: s => Math.round(s / 60) + 'min' + m[2] }; return null; };
  const CARDIO = /\b(corsa|bici|bicicletta|cyclette|camminata|nuoto|vogatore|ellittica|run|running|spinning|salto della corda|corda)\b/i;
  const isCardio = (i, x, name) => !!tm(x.reps) || CARDIO.test(name || '');

  /* ---------- progressioni di blocco ----------
     fn(x, d, c): x = cella del microciclo di partenza (copia), d = microcicli dopo la partenza (1, 2, …),
     c = { k, N, i, uses: {rir}, s } → cella nuova. Il carico (kg o %1RM) sale solo se è scritto nella cella. */
  const addLoad = (x, pctStep, kgStep, d) => { const l = n(x.load); if (l != null) x.load = kgStep ? r05(l + kgStep * d) : r05(l * Math.pow(1 + pctStep / 100, d)); const p = n(x.pct); if (p != null) x.pct = Math.min(100, r05(p + (pctStep || 2.5) * d)); };
  const addRpe = (x, step, max) => { const r = n(x.rpe); if (r != null) x.rpe = Math.min(max || 10, r05(r + step)); };
  const rirNote = (x, c, v) => { if (!c.uses.rir) return; x.note = 'RIR ' + v; };
  const wave = (seq, step) => (x, d, c) => { const R = rng(x.reps); const ix = R ? seq.indexOf(R.a) : -1, p0 = ix >= 0 ? ix : -1; const p = p0 + d; x.reps = String(seq[p % seq.length]) + (R && !R.two ? R.t : ''); if (p >= seq.length) addLoad(x, step, 0, Math.floor(p / seq.length)); return x; };
  const BLOCKS = [
    { id: 'same', g: '', name: 'Identico: stessi valori in tutti i microcicli scelti', fn: x => x, card: { int: () => 0, st: () => 0 } },
    // dai programmi Coach Plus del coach (le combinazioni più usate)
    { id: 'w1210', g: 'cp', name: 'Ondulata 12-10-8 ripetuta, +2,5% a ogni giro', desc: 'La tua progressione più usata su Coach Plus (12/10/8/12/10/8): le ripetizioni scendono, il carico sale a ogni nuovo giro.', fn: wave([12, 10, 8], 2.5) },
    { id: 'w765', g: 'cp', name: 'Ondulata di forza 7-6-5 ripetuta, +2,5% a ogni giro', desc: 'Dai tuoi programmi Coach Plus: 7/6/5/7/6/5 sui fondamentali.', fn: wave([7, 6, 5], 2.5) },
    { id: 'lin', g: 'cp', name: 'Lineare 12-10-8-8, +2,5% a microciclo', desc: 'Dai tuoi programmi Coach Plus a 4 settimane: 12, 10, 8 e poi si consolida sull\'8.', fn: (x, d) => { const R = rng(x.reps); if (R) x.reps = String(Math.max(8, R.a - 2 * d)) + (R.two ? '' : R.t); addLoad(x, 2.5, 0, d); return x; } },
    { id: 'dbl', g: 'cp', name: 'Doppia progressione: +1 ripetizione sul microciclo precedente', desc: 'Dai tuoi programmi Coach Plus ("1+ della settimana precedente"): stesso carico, una ripetizione in più; a fine range si sale di carico.', fn: (x, d) => { const R = rng(x.reps); if (R && !R.two) x.reps = (R.a + d) + R.t; else x.note = '+1 ripetizione rispetto al microciclo precedente, stesso carico; a fine range +2,5 kg'; return x; } },
    { id: 'vol', g: 'cp', name: 'Volume a serie: +1 serie a microciclo (3-4-5-6)', desc: 'Dai tuoi programmi Coach Plus: 3×8, 4×8, 5×8, 6×8.', fn: (x, d) => { x.sets = (+x.sets || 3) + Math.min(3, d); return x; } },
    { id: 'ovr', g: 'cp', name: 'Sovraccarico e scarico: uguale, poi +1 serie, poi scarico', desc: 'Dai tuoi programmi Coach Plus: 4×10, 4×10, 5×8-10… e l\'ultimo microciclo di scarico.', fn: (x, d) => { if (d >= 2) x.sets = (+x.sets || 3) + 1; return x; }, deload: true },
    { id: 'rir', g: 'cp', name: 'Base prudente a RIR: RIR 4-3 nei primi 2, poi RIR 3, scarico finale −40%', desc: 'Come la bozza di Marco Bressi: niente aumenti di carico, si lavora sulla vicinanza al cedimento.', fn: (x, d, c) => { x.note = c.k < 2 ? 'RIR 4-3' : 'RIR 3'; return x; }, deload: true },
    // riferimenti di programmazione
    { id: 'acc', g: 'ref', name: 'Blocco di accumulo: +1 serie ogni 2 microcicli, RIR da 3 a 1', desc: 'Volume crescente a intensità moderata (Issurin 2008, periodizzazione a blocchi; relazione dose-risposta del volume, Schoenfeld 2017). Scarico finale.', fn: (x, d, c) => { x.sets = (+x.sets || 3) + Math.min(2, Math.floor(d / 2)); addRpe(x, 0.5 * d, 9); rirNote(x, c, Math.max(1, 3 - Math.floor(d / 2))); return x; }, deload: true },
    { id: 'int', g: 'ref', name: 'Blocco di intensificazione: −2 ripetizioni e +2,5% a microciclo', desc: 'Si scende di ripetizioni e si sale d\'intensità a volume stabile (fase di trasmutazione, Issurin 2008). Scarico finale.', fn: (x, d, c) => { const R = rng(x.reps); if (R) x.reps = shiftR(R, -2 * d, 3); addLoad(x, 2.5, 0, d); addRpe(x, 0.5 * d, 9.5); rirNote(x, c, Math.max(0, 2 - Math.floor(d / 2))); return x; }, card: { int: d => 5 * d, st: () => 0 }, deload: true },
    { id: 'real', g: 'ref', name: 'Realizzazione con taper: −1 serie, ripetizioni basse, volume −50% nell\'ultimo', desc: 'Intensità alta e volume in calo, ultimo microciclo di taper con volume dimezzato e intensità mantenuta (Bosquet 2007).', fn: (x, d, c) => { x.sets = Math.max(2, (+x.sets || 3) - 1); const R = rng(x.reps); if (R) x.reps = shiftR(R, -d, 1); addLoad(x, 5, 0, d); addRpe(x, 0.5 * d, 9.5); return x; }, card: { int: d => 5 * d, st: () => 0 }, deload: true, taper: true },
    { id: 'lp', g: 'ref', name: 'Lineare semplice: +2,5 kg a microciclo', desc: 'Progressione lineare del carico per principianti, stesse serie e ripetizioni.', fn: (x, d) => { addLoad(x, 0, 2.5, d); return x; } },
    { id: 'dup', g: 'ref', name: 'Ondulata giornaliera: ipertrofia, forza, potenza a rotazione', desc: 'Ripetizioni che ruotano 10 / 5 / 3 tra un microciclo e l\'altro (DUP, Rhea 2002; Zourdos 2016).', fn: wave([10, 5, 3], 2.5) }
  ];
  const byId = id => BLOCKS.find(b => b.id === id) || BLOCKS[0];
  // cardio: interval = +1 ripetuta a microciclo (7→12 come nei tuoi programmi Coach Plus), steady = +5' ogni 2 microcicli
  function cardio(B, x, d) {
    const T = tm(x.reps), sets = +x.sets || 1, cd = B.card || {};
    if (sets > 1) { if (cd.int) { if (T) x.reps = T.f(T.s + cd.int(d)); } else x.sets = sets + Math.min(5, d); }
    else if (T) { const add = cd.st ? cd.st(d) : 300 * Math.floor(d / 2); x.reps = T.f(T.s + add); }
    return x;
  }
  function deloadCell(x, B, isCard) {
    const T = tm(x.reps);
    if (B.taper) x.sets = Math.max(1, Math.round((+x.sets || 2) * 0.5));
    else if (isCard && T && (+x.sets || 1) === 1) x.reps = T.f(Math.max(60, Math.round(T.s * 0.7 / 60) * 60));
    else x.sets = Math.max(1, Math.round((+x.sets || 2) * (isCard ? 0.7 : 0.6)));
    if (!B.taper) { const l = n(x.load); if (l != null) x.load = r05(l * 0.9); const p = n(x.pct); if (p != null) x.pct = r05(p - 10); const r = n(x.rpe); if (r != null) x.rpe = Math.max(5, r05(r - 2)); }
    x.deload = true; x.note = B.taper ? 'Taper: volume dimezzato, stessa intensità' : 'Scarico'; return x;
  }
  /* calcola la cella del microciclo k partendo dal microciclo s. opts: { block, deload (bool), name } */
  function project(i, s, k, N, opts) {
    const B = byId(opts.block), x = cellOf(i, s, N), d = k - s; delete x.cy;
    x.man = true; if (d <= 0 || B.id === 'same') return x;
    x.deload = false; if (x.note === 'Scarico' || /^Taper/.test(x.note || '')) delete x.note;
    const uses = { rir: !!(String(i.rir || '').trim() || (Array.isArray(i.pm) && i.pm.includes('rir'))) };
    const cd = isCardio(i, x, opts.name);
    let y = cd ? cardio(B, x, d) : B.fn(x, d, { k, N, i, s, uses });
    if (opts.deload && k === N - 1 && N >= 3 && d >= 1) { const z = B.taper ? y : cellOf(i, s, N); delete z.cy; if (!B.taper) delete z.note; z.man = true; y = deloadCell(z, B, cd); }
    return y;
  }

  /* ---------- finestra: Copia microciclo ----------
     o: { overlay, s (microciclo di partenza), N, sessions: [{ W, label, cur }], exName(id), apply(Wlist, info) } */
  function copyDialog(o) {
    const N = Math.max(1, +o.N || 1), s = Math.max(0, Math.min(N - 1, +o.s || 0));
    if (N < 2) return o.toast && o.toast('Il programma ha un solo microciclo');
    const ov = o.overlay(''), b = ov.querySelector('.tr-bx') || ov;
    let to = new Set([...Array(N).keys()].filter(k => k > s)), ses = new Set(o.sessions.map((x, j) => j).filter(j => !o.only || o.sessions[j].cur)), blk = 'same', de = false;
    if (!to.size) to = new Set([...Array(N).keys()].filter(k => k !== s));
    const prev = () => { const S = o.sessions.filter((x, j) => ses.has(j)); const W = S[0] && S[0].W; if (!W || !(W.items || []).length) return '<p class="note">Nessun esercizio nella seduta scelta.</p>';
      const ks = [s, ...[...to].sort((a, b) => a - b)].slice(0, 7);
      return `<div class="mcpPv"><table><tr><th>${esc(S[0].label)}</th>${ks.map(k => `<th class="${k === s ? 'src' : ''}">Micro ${k + 1}${k === s ? ' (da qui)' : ''}</th>`).join('')}</tr>${W.items.slice(0, 5).map(i => { const nm = o.exName(window.EXSWAP ? EXSWAP.at(i, s) : i.ex); return `<tr><td>${esc(nm)}</td>${ks.map(k => { const x = project(i, s, k, N, { block: blk, deload: de, name: nm }); return `<td class="${x.deload ? 'de' : ''}">${esc(fmt(x))}${x.note ? `<small>${esc(x.note)}</small>` : ''}</td>`; }).join('')}</tr>`; }).join('')}</table></div>`; };
    const opt = g => BLOCKS.filter(x => x.g === g).map(x => `<option value="${x.id}" ${x.id === blk ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    const draw = () => { const B = byId(blk);
      b.innerHTML = `<h2>Copia il microciclo ${s + 1}</h2><p class="note">Serie, ripetizioni, carichi, %1RM e RPE delle sedute scelte vanno nei microcicli che spunti. Gli esercizi restano quelli di ogni microciclo.</p>
      <label style="font-weight:700;margin-top:8px;display:block">In quali microcicli</label>
      <div class="mcpG">${[...Array(N).keys()].map(k => `<label class="${k === s ? 'off' : ''}"><input type="checkbox" data-mto="${k}" ${to.has(k) ? 'checked' : ''} ${k === s ? 'disabled' : ''}> Micro ${k + 1}</label>`).join('')}</div>
      <div class="tr-row"><button type="button" class="chip" data-mq="after">Tutti i successivi</button><button type="button" class="chip" data-mq="all">Tutti</button><button type="button" class="chip" data-mq="none">Nessuno</button></div>
      <label style="font-weight:700;margin-top:10px;display:block">Quali sedute</label>
      <div class="mcpG">${o.sessions.map((x, j) => `<label><input type="checkbox" data-mse="${j}" ${ses.has(j) ? 'checked' : ''}> ${esc(x.label)}</label>`).join('')}</div>
      <label style="font-weight:700;margin-top:10px;display:block" for="mcpB">Come</label>
      <select id="mcpB" data-nosearch><option value="same" ${blk === 'same' ? 'selected' : ''}>Identico: stessi valori</option><optgroup label="Dal tuo metodo (programmi Coach Plus)">${opt('cp')}</optgroup><optgroup label="Progressioni di blocco (riferimenti)">${opt('ref')}</optgroup></select>
      ${B.desc ? `<p class="note" style="margin:4px 0 0">${esc(B.desc)}</p>` : ''}
      ${blk !== 'same' ? `<label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:14px"><input type="checkbox" id="mcpDe" ${de ? 'checked' : ''} style="width:auto;min-height:0"> ${B.taper ? 'Ultimo microciclo di taper' : 'Ultimo microciclo di scarico'} (Micro ${N})</label><p class="note" style="margin:2px 0 0">Corsa e bici seguono il tuo schema: interval +1 ripetuta a microciclo, steady +5' ogni 2 microcicli.</p>` : ''}
      <label style="font-weight:700;margin-top:10px;display:block">Anteprima</label>${prev()}
      <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-mx>Annulla</button><button type="button" class="btn" id="mcpOk">Copia</button></div>`; };
    css();
    draw();
    ov.addEventListener('change', e => { const t = e.target;
      if (t.dataset.mto != null) { t.checked ? to.add(+t.dataset.mto) : to.delete(+t.dataset.mto); return draw(); }
      if (t.dataset.mse != null) { t.checked ? ses.add(+t.dataset.mse) : ses.delete(+t.dataset.mse); return draw(); }
      if (t.id === 'mcpB') { blk = t.value; de = !!byId(blk).deload; return draw(); }
      if (t.id === 'mcpDe') { de = t.checked; return draw(); } });
    ov.addEventListener('click', e => { const t = e.target;
      if (t === ov || t.closest('[data-mx]')) return ov.remove();
      const q = t.closest('[data-mq]'); if (q) { const a = q.dataset.mq; to = new Set(a === 'none' ? [] : [...Array(N).keys()].filter(k => k !== s && (a === 'all' || k > s))); return draw(); }
      if (t.id === 'mcpOk') { if (!to.size) return o.toast && o.toast('Scegli almeno un microciclo'); if (!ses.size) return o.toast && o.toast('Scegli almeno una seduta');
        if (o.before) o.before(); const out = []; o.sessions.forEach((x, j) => { if (!ses.has(j)) return; const W = x.W; (W.items || []).forEach(i => { const nm = o.exName(window.EXSWAP ? EXSWAP.at(i, s) : i.ex); const src = cellOf(i, s, N); ensureWeeks(i, N); i.weeks[s] = { ...src, ...(i.weeks[s] || {}) }; [...to].forEach(k => { i.weeks[k] = project(i, s, k, N, { block: blk, deload: de, name: nm }); }); }); out.push(W); });
        ov.remove(); o.apply(out, { s, to: [...to].sort((a, b) => a - b), block: byId(blk) }); }
    });
    return ov;
  }
  const fmt = x => `${x.sets}x${x.reps}${x.load !== '' && x.load != null ? ' @' + x.load : ''}${x.pct !== '' && x.pct != null ? ' ' + x.pct + '%' : ''}${x.rpe !== '' && x.rpe != null ? ' R' + x.rpe : ''}`;

  /* ---------- finestra: Nuova seduta ----------
     o: { overlay, g: { W, weeks, start, cyc }, k (microciclo aperto o null), EX, exName(id), open(draft), toast } */
  const findEx = (EX, re) => (EX || []).find(e => re.test(String(e.name || '').trim()));
  function cardioDraft(kind, N, EX, de) {
    const run = findEx(EX, /^corsa$/i) || findEx(EX, /corsa/i), bike = findEx(EX, /^bicicletta$/i) || findEx(EX, /bici|cyclette/i);
    const ex = kind === 'bike' ? bike : run; if (!ex) return null;
    const base = { ex: +ex.id, pm: ['rpe'], load: '', rpe: '', step: 0, prog: null };
    const deK = k => de && N >= 4 && k === N - 1;
    if (kind === 'int') { const it = { ...base, sets: 7, reps: '60"', rest: 60, note: 'Interval Training: riscaldamento 5\' di camminata veloce, poi per il numero di serie scritto 1\' a ritmo sostenuto (fiato corto ma controllato, non uno sprint; RPE 7-8) + 1\' di camminata veloce. Chiudi con 5\' di camminata. Almeno un giorno tra questa seduta e la Steady State.' };
      it.weeks = [...Array(N).keys()].map(k => ({ sets: deK(k) ? Math.max(4, Math.round((7 + k - 1) * 0.7)) : Math.min(12, 7 + k), reps: '60"', rest: 60, load: '', rpe: '', man: true, deload: deK(k), ...(deK(k) ? { note: 'Scarico' } : {}) })); return { name: 'Corsa Interval Training', items: [it] }; }
    const s0 = 1500, it = { ...base, sets: 1, reps: s0 + '"', rest: 0, note: (kind === 'bike' ? 'Bici' : 'Corsa') + ' allo Steady State: battiti stabili, devi poter andare avanti a oltranza. Test della parlata: se riesci a parlare mentre ti alleni, il ritmo va bene.' };
    it.weeks = [...Array(N).keys()].map(k => ({ sets: 1, reps: (deK(k) ? s0 : s0 + 300 * Math.floor(k / 2)) + '"', rest: 0, load: '', rpe: '', man: true, deload: deK(k), ...(deK(k) ? { note: 'Scarico' } : {}) }));
    return { name: (kind === 'bike' ? 'Bici' : 'Corsa') + ' Steady State', items: [it] };
  }
  function addDialog(o) {
    const g = o.g, N = Math.max(1, +g.weeks || 1), Ws = g.W || [], k0 = o.k == null ? 0 : Math.max(0, Math.min(N - 1, +o.k));
    const hasDe = Ws.some(w => (w.items || []).some(i => Array.isArray(i.weeks) && i.weeks[N - 1] && i.weeks[N - 1].deload)) || !!(g.cyc && g.cyc.micro && g.cyc.micro[N - 1] && g.cyc.micro[N - 1].deload);
    let all = newAll(), src = 'empty', kk = k0;
    const ov = o.overlay(''), b = ov.querySelector('.tr-bx') || ov;
    const opts = [['empty', 'Vuota', 'Aggiungi tu gli esercizi dalla libreria'], ...Ws.map((w, j) => ['w' + w.id, 'Copia di ' + L(j) + ' · ' + String(w.name).replace(/^.*·\s*/, '').slice(0, 50), (w.items || []).length + ' esercizi, con i valori di tutti i microcicli']), ['run', 'Corsa Steady State', 'Durata che sale di 5\' ogni 2 microcicli (25\' → 35\')'], ['int', 'Corsa Interval Training', '1\' forte + 1\' recupero, +1 ripetuta a microciclo (7 → 12)'], ['bike', 'Bici Steady State', 'Come la corsa steady, in bici']];
    const draw = () => { b.innerHTML = `<h2>Nuova seduta</h2><p class="note">Diventa l'allenamento ${L(Ws.length)} del programma${N > 1 ? `, accanto a ${Ws.length ? Ws.map((w, j) => L(j)).join(', ') : 'nessun altro'}` : ''}.</p>
      <label for="mcpN">Nome dell'allenamento</label><input type="text" id="mcpN" maxlength="200" value="${esc(o.name0 || '')}" placeholder="es. ${L(Ws.length)} · Corsa Steady State">
      <label style="font-weight:700;margin-top:10px;display:block">Parti da</label><div class="mcpK">${opts.map(([v, t, sub]) => `<label><input type="radio" name="mcpS" value="${v}" ${src === v ? 'checked' : ''}><span><b>${esc(t)}</b><small>${esc(sub)}</small></span></label>`).join('')}</div>
      ${N > 1 ? `<label style="font-weight:700;margin-top:6px;display:block">In quali microcicli</label><div class="mcpK"><label><input type="radio" name="mcpA" value="1" ${all ? 'checked' : ''}><span><b>In tutti i ${N} microcicli del mesociclo</b><small>${newAll() ? 'È la tua impostazione di base' : 'Diversa dalla tua impostazione di base'}</small></span></label><label><input type="radio" name="mcpA" value="0" ${all ? '' : 'checked'}><span><b>Solo nel microciclo <select id="mcpK" data-nosearch style="width:auto;display:inline-block;min-height:32px;padding:2px 6px">${[...Array(N).keys()].map(k => `<option value="${k}" ${k === kk ? 'selected' : ''}>${k + 1}</option>`).join('')}</select></b><small>Negli altri microcicli la seduta non compare, né a te né al cliente</small></span></label></div>
      <p class="note" style="margin:2px 0 0">L'impostazione di base la cambi in Aspetto › Programmi di allenamento.</p>` : ''}
      <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-mx>Annulla</button><button type="button" class="btn" id="mcpGo">Crea e apri</button></div>`; };
    css(); draw();
    ov.addEventListener('change', e => { const t = e.target; if (t.name === 'mcpS') { src = t.value; const nm = b.querySelector('#mcpN'); const lab = (opts.find(x => x[0] === src) || [])[1]; if (nm && !nm.dataset.typed && (src === 'run' || src === 'int' || src === 'bike')) nm.value = L(Ws.length) + ' · ' + lab; } if (t.name === 'mcpA') all = t.value === '1'; if (t.id === 'mcpK') { kk = +t.value; all = false; const r = b.querySelector('input[name=mcpA][value="0"]'); if (r) r.checked = true; } });
    ov.addEventListener('input', e => { if (e.target.id === 'mcpN') e.target.dataset.typed = '1'; });
    ov.addEventListener('click', e => { const t = e.target; if (t === ov || t.closest('[data-mx]')) return ov.remove(); if (t.id !== 'mcpGo') return;
      const kq = b.querySelector('#mcpK'), aq = b.querySelector('input[name=mcpA]:checked'), sq = b.querySelector('input[name=mcpS]:checked'); if (kq) kk = +kq.value; if (aq) all = aq.value === '1'; if (sq) src = sq.value;
      let items = [], name = (b.querySelector('#mcpN').value || '').trim(), note = '';
      if (src[0] === 'w') { const w = Ws.find(x => 'w' + x.id === src); if (w) { items = clone(w.items || []); note = w.note || ''; if (!name) name = String(w.name).replace(/^.*·\s*/, '') + ' (copia)'; } }
      else if (src !== 'empty') { const c = cardioDraft(src, N, o.EX, hasDe); if (!c) return o.toast && o.toast(src === 'bike' ? 'Nella libreria manca la «Bicicletta»' : 'Nella libreria manca la «Corsa»'); items = c.items; if (!name) name = L(Ws.length) + ' · ' + c.name; }
      if (!name) name = 'Allenamento ' + L(Ws.length);
      const cyc = g.cyc ? clone(g.cyc) : null; let cycle = cyc ? (window.WARM && WARM.forNew ? WARM.forNew(cyc, Ws.length) : { ...cyc, ses: Ws.length }) : null;
      if (cycle) delete cycle.only;
      if (N > 1 && !all) cycle = { ...(cycle || {}), only: [kk] };
      ov.remove();
      const hid = window.PSTATE && PSTATE.hidden && Ws.length && Ws.every(w => PSTATE.hidden(w)); // programma in bozza: anche la seduta nuova resta nascosta al cliente
      o.open({ name: name.slice(0, 200), note, items, weeks: N, start_date: g.start || null, pos: ((Ws[Ws.length - 1] || {}).pos || 0) + 1, cycle, ...(hid ? { archived: true } : {}) }, N > 1 && !all ? kk : (o.k == null ? 0 : k0));
    });
    return ov;
  }
  function css() { if (document.getElementById('mcpCss')) return; const st = document.createElement('style'); st.id = 'mcpCss'; st.textContent = `.mcpK{display:flex;flex-direction:column;gap:6px;margin:8px 0}.mcpK label{display:flex;gap:10px;align-items:flex-start;border:1.5px solid var(--line);border-radius:12px;padding:9px 11px;cursor:pointer;font-weight:400}.mcpK label b{display:block}.mcpK label small{display:block;color:var(--mut,#666);font-size:12px}.mcpK input[type=radio]{width:18px!important;height:18px;flex:0 0 18px;min-height:0!important;margin:3px 0 0;padding:0}.mcpK label:has(input:checked){border-color:var(--blu);background:var(--ice,#eef5ff)}
.mcpG{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;margin:6px 0}.mcpG label{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:400;min-height:36px}.mcpG label.off{opacity:.45}.mcpG input[type=checkbox]{width:18px!important;height:18px;flex:0 0 18px;min-height:0!important;margin:0;padding:0}.mcpG label span,.mcpG label{line-height:1.25}
.mcpPv{overflow:auto;border:1px solid var(--line);border-radius:12px;margin-top:6px}.mcpPv table{border-collapse:collapse;min-width:100%}.mcpPv th,.mcpPv td{padding:6px 8px;border-bottom:1px solid var(--line);font-size:12.5px;text-align:center;white-space:nowrap}.mcpPv th:first-child,.mcpPv td:first-child{text-align:left;position:sticky;left:0;background:var(--bg);white-space:normal;min-width:120px}.mcpPv th.src{color:var(--blu)}.mcpPv td.de{background:var(--ice,#eef5ff)}.mcpPv td small{display:block;color:var(--mut,#666);font-size:11px}`; document.head.appendChild(st); }

  window.MCP = { on, onlyOf, newAll, setNewAll, BLOCKS, byId, project, copyDialog, addDialog, cardioDraft, _rng: rng, _tm: tm };
})();
