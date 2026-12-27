/* Motore dei programmi a settimane e delle progressioni (allenamento, alimentazione, integrazione). Condiviso da train.js, chat.js, app.js, coachgen.js. */
(function () {
  const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  const r05 = x => Math.round(x * 2) / 2;
  const KINDS = { exercise: 'Esercizi', meal: 'Alimentazione', supp: 'Integrazione' };

  // regole predefinite proposte al coach (le può salvare e modificare)
  const PRESETS = {
    exercise: [
      { name: 'Lineare +2,5 kg a settimana, scarico ogni 4', rule: { load_step: 2.5, load_unit: 'kg', deload_every: 4, deload_load: -10, deload_sets: -1 } },
      { name: 'Ondulata 12-10-8, +2,5% a settimana', rule: { load_step: 2.5, load_unit: '%', reps_wave: '12,10,8', deload_every: 0 } },
      { name: 'Volume: +1 serie ogni 2 settimane (max 5), RPE 7→9', rule: { sets_add: 1, sets_every: 2, sets_max: 5, rpe_from: 7, rpe_to: 9, deload_every: 5, deload_sets: -2, deload_load: -10 } }
    ],
    meal: [
      { name: 'Dimagrimento: −100 kcal a settimana, pausa ogni 6', rule: { kcal_step: -100, unit: 'kcal', split_c: 70, min_kcal: 1400, break_every: 6 } },
      { name: 'Massa pulita: +75 kcal a settimana', rule: { kcal_step: 75, unit: 'kcal', split_c: 80, max_kcal: 4000 } },
      { name: 'Reverse diet: +3% a settimana', rule: { kcal_step: 3, unit: '%', split_c: 60 } },
      { name: 'Reverse diet sui carboidrati: +100 kcal a settimana a colazione e pranzo (riso, avena, pane)', rule: { kcal_step: 100, unit: 'kcal', split_c: 100, meals: 'Colazione, Pranzo', foods: 'riso, avena, pane', max_kcal: 3000 } },
      { name: 'Reverse diet attorno all\'allenamento: +50 kcal a settimana nei pasti pre e post (frutta, riso, patate)', rule: { kcal_step: 50, unit: 'kcal', split_c: 90, meals: 'Pre allenamento, Post allenamento, Spuntino', foods: 'frutta, riso, patate', max_kcal: 3200 } },
      { name: 'Reverse diet lenta: +2% a settimana, metà carboidrati metà grassi', rule: { kcal_step: 2, unit: '%', split_c: 50 } },
      { name: 'Mini-cut 4 settimane: −200 kcal a settimana, minimo 1600', rule: { kcal_step: -200, unit: 'kcal', split_c: 80, min_kcal: 1600 } },
      { name: 'Dimagrimento con diet break: −80 kcal a settimana, settimana a mantenimento ogni 4', rule: { kcal_step: -80, unit: 'kcal', split_c: 60, break_every: 4, min_kcal: 1400 } },
      { name: 'Ricarica carboidrati serali: +60 kcal a settimana solo a cena (riso, patate)', rule: { kcal_step: 60, unit: 'kcal', split_c: 100, meals: 'Cena', foods: 'riso, patate' } }
    ],
    supp: [
      { name: 'Creatina con carico', rule: { steps: [{ w: 1, dose: '20 g', timing: '4 dosi da 5 g ai pasti' }, { w: 2, dose: '5 g', timing: 'ogni giorno con un pasto' }] } },
      { name: 'Omega-3 a salire', rule: { steps: [{ w: 1, dose: '1 g EPA+DHA', timing: 'a pranzo' }, { w: 3, dose: '2 g EPA+DHA', timing: 'metà a pranzo, metà a cena' }] } },
      { name: 'Vitamina D: carico poi mantenimento', rule: { steps: [{ w: 1, dose: '4000 UI', timing: 'con il pasto più grasso' }, { w: 5, dose: '2000 UI', timing: 'con il pasto più grasso' }] } },
      { name: 'Magnesio per il sonno a salire', rule: { steps: [{ w: 1, dose: '150 mg', timing: '1 ora prima di dormire' }, { w: 2, dose: '300 mg', timing: '1 ora prima di dormire' }] } },
      { name: 'Fibre graduali (psyllium)', rule: { steps: [{ w: 1, dose: '2,5 g', timing: 'in un bicchiere d\'acqua lontano dai pasti' }, { w: 2, dose: '5 g', timing: 'in un bicchiere d\'acqua lontano dai pasti' }, { w: 3, dose: '10 g', timing: 'divisi in 2 momenti' }] } },
      { name: 'Probiotico: introduzione e mantenimento', rule: { steps: [{ w: 1, dose: '1 capsula a giorni alterni', timing: 'a colazione' }, { w: 2, dose: '1 capsula al giorno', timing: 'a colazione' }] } },
      { name: 'Caffeina a salire', rule: { steps: [{ w: 1, dose: '100 mg', timing: '45 min prima dell\'allenamento' }, { w: 2, dose: '150 mg', timing: '45 min prima dell\'allenamento' }, { w: 3, dose: '200 mg', timing: '45 min prima dell\'allenamento' }] } }
    ]
  };

  /* ---- esercizi ---- */
  function applyEx(base, rule, W) {
    rule = rule || {}; W = Math.max(1, W | 0);
    if (Array.isArray(rule.table) && rule.table.length) { // tabella settimana per settimana (es. progressioni importate da Coach Plus)
      const T = rule.table.slice().sort((a, b) => (a.w || 0) - (b.w || 0)), L0 = n(base.load);
      return [...Array(W).keys()].map(w => { const t = T[Math.min(w, T.length - 1)] || {};
        return { sets: Math.max(1, parseInt(t.sets) || parseInt(base.sets) || 3), reps: String(t.reps || base.reps || '10'), load: t.load !== '' && t.load != null ? +t.load : (L0 == null ? '' : L0), rpe: t.rpe !== '' && t.rpe != null ? +t.rpe : (n(base.rpe) ?? ''), rest: t.rest !== '' && t.rest != null ? +t.rest : (base.rest ?? ''), deload: !!t.deload, note: t.note || '' }; });
    }
    const out = [], wave = String(rule.reps_wave || '').split(/[,;/]/).map(s => s.trim()).filter(Boolean);
    const de = +rule.deload_every || 0;
    const isDe = w => de > 1 && (w + 1) % de === 0;
    const nonDe = [...Array(W).keys()].filter(w => !isDe(w)).length;
    let k = 0;
    const L0 = n(base.load), S0 = Math.max(1, parseInt(base.sets) || 3), R0 = n(base.rpe);
    for (let w = 0; w < W; w++) {
      const d = isDe(w);
      let load = L0 == null ? '' : rule.load_unit === '%' ? r05(L0 * Math.pow(1 + (+rule.load_step || 0) / 100, k)) : r05(L0 + (+rule.load_step || 0) * k);
      let sets = S0 + (rule.sets_add && rule.sets_every ? Math.floor(k / rule.sets_every) * rule.sets_add : 0);
      if (rule.sets_max) sets = Math.min(sets, +rule.sets_max);
      let reps = wave.length ? wave[k % wave.length] : String(base.reps || '10');
      let rpe = rule.rpe_from != null && rule.rpe_from !== '' ? r05(+rule.rpe_from + ((+rule.rpe_to || +rule.rpe_from) - +rule.rpe_from) * (nonDe > 1 ? k / (nonDe - 1) : 0)) : (R0 == null ? '' : R0);
      if (d) {
        if (load !== '') load = r05(load * (1 + (+rule.deload_load || -10) / 100));
        sets = Math.max(1, sets + (+rule.deload_sets || 0));
        if (rpe !== '') rpe = Math.max(5, rpe - 2);
      } else k++;
      out.push({ sets, reps, load, rpe, rest: base.rest ?? '', deload: d });
    }
    return out;
  }

  /* ---- alimentazione ---- */
  const kc = m => Math.round((+m.p || 0) * 4 + (+m.c || 0) * 4 + (+m.f || 0) * 9);
  // progressione pasto per pasto: rule.per_meal [{n, kcal (incremento a settimana, si somma: settimana 1 = 1×, settimana 2 = 2×, ...), every, c, p (% della variazione), foods}], rule.ov {"settimana|pasto": kcal in più rispetto alla base SOLO in quella settimana (ritocco manuale, sostituisce l'incremento automatico)}
  const mKey = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function pmDelta(rule, w, k) { // kcal in più per ogni pasto alla settimana w (1-based) con k settimane di progressione già fatte: il primo incremento vale già in settimana 1 e poi si accumula
    return (rule.per_meal || []).map(x => { const o = (rule.ov || {})[w + '|' + mKey(x.n)]; const ev = Math.max(1, +x.every || 1);
      const d = o != null && o !== '' ? +o : (+x.kcal || 0) * (Math.floor(k / ev) + 1); const pc = Math.max(0, Math.min(100, x.p == null || x.p === '' ? 0 : +x.p)), cc = Math.max(0, Math.min(100 - pc, x.c == null || x.c === '' ? 70 : +x.c));
      return { n: x.n, d: Math.round(d), dp: Math.round(d * pc / 100 / 4), dc: Math.round(d * cc / 100 / 4), df: Math.round(d * (100 - pc - cc) / 100 / 9), foods: x.foods || '' }; });
  }
  function applyMeal(base, rule, W) {
    rule = rule || {}; W = Math.max(1, W | 0);
    if (rule.mode === 'meals' && (rule.per_meal || []).length) {
      const be = +rule.break_every || 0, out = []; let k = 0;
      for (let w = 0; w < W; w++) { const brk = be > 1 && (w + 1) % be === 0; let pm = brk ? [] : pmDelta(rule, w + 1, k); if (!brk) k++;
        let tot = pm.reduce((a, x) => a + x.d, 0); const K0 = kc(base);
        if (rule.max_kcal && K0 + tot > +rule.max_kcal && tot > 0) { const r = Math.max(0, (+rule.max_kcal - K0) / tot); pm = pm.map(x => ({ ...x, d: Math.round(x.d * r), dp: Math.round(x.dp * r), dc: Math.round(x.dc * r), df: Math.round(x.df * r) })); }
        if (rule.min_kcal && K0 + tot < +rule.min_kcal && tot < 0) { const r = Math.max(0, (K0 - +rule.min_kcal) / -tot); pm = pm.map(x => ({ ...x, d: Math.round(x.d * r), dp: Math.round(x.dp * r), dc: Math.round(x.dc * r), df: Math.round(x.df * r) })); }
        const p = Math.max(0, Math.round((+base.p || 0) + pm.reduce((a, x) => a + x.dp, 0))); let c = Math.max(0, Math.round((+base.c || 0) + pm.reduce((a, x) => a + x.dc, 0))); const f = Math.max(0, Math.round((+base.f || 0) + pm.reduce((a, x) => a + x.df, 0)));
        // rifinitura tetti: l'arrotondamento in grammi può sforare di pochi kcal, si corregge sui carboidrati del pasto con l'incremento maggiore
        let K = p * 4 + c * 4 + f * 9; const big = pm.reduce((a, x, i) => Math.abs(x.dc) > Math.abs((pm[a] || {}).dc || 0) ? i : a, -1);
        if (rule.max_kcal && K > +rule.max_kcal) { const cut = Math.min(c, Math.ceil((K - +rule.max_kcal) / 4)); c -= cut; if (big >= 0) { const mc = Math.min(cut, Math.max(0, pm[big].dc)); pm[big] = { ...pm[big], dc: pm[big].dc - mc, d: pm[big].d - mc * 4 }; } K = p * 4 + c * 4 + f * 9; }
        if (rule.min_kcal && K < +rule.min_kcal) { const add = Math.ceil((+rule.min_kcal - K) / 4); c += add; if (big >= 0) pm[big] = { ...pm[big], dc: pm[big].dc + add, d: pm[big].d + add * 4 }; K = p * 4 + c * 4 + f * 9; }
        out.push({ p, c, f, kcal: K, brk, pm: pm.filter(x => x.d) }); }
      return out;
    }
    const K0 = kc(base), be = +rule.break_every || 0, out = [];
    let k = 0;
    for (let w = 0; w < W; w++) {
      const brk = be > 1 && (w + 1) % be === 0;
      let d = 0;
      if (!brk) {
        d = rule.unit === '%' ? K0 * ((+rule.kcal_step || 0) / 100) * k : (+rule.kcal_step || 0) * k;
        let K = K0 + d;
        if (rule.min_kcal && K < +rule.min_kcal) K = +rule.min_kcal;
        if (rule.max_kcal && K > +rule.max_kcal) K = +rule.max_kcal;
        d = K - K0; k++;
      }
      const sc = (rule.split_c ?? 70) / 100;
      const c = Math.max(0, Math.round((+base.c || 0) + d * sc / 4)), f = Math.max(0, Math.round((+base.f || 0) + d * (1 - sc) / 9)), p = Math.round(+base.p || 0);
      const o = { p, c, f, kcal: p * 4 + c * 4 + f * 9, brk };
      if (rule.meals) o.only = String(rule.meals); if (rule.foods) o.foods = String(rule.foods);
      out.push(o);
    }
    return out;
  }
  // pasti della settimana: stessi pasti del piano base, macro scalati sul totale della settimana
  // grammi in più sugli alimenti indicati (arrotondati a 5 g o mezzo pezzo); il resto del pasto non cambia
  function addOnFoods(m, add, foods) {
    const F = Array.isArray(m.foods) ? m.foods : []; if (!F.length || !add) return null; const want = String(foods || '').split(/[,;]/).map(mKey).filter(Boolean);
    const per = x => x.u && x.u !== 'g' && x.u !== 'ml' ? (+x.kcal_u || 0) : (+x.kcal || 0) / 100;
    let T = F.map((x, j) => ({ x, j })).filter(o => per(o.x) > 0 && (!want.length || want.some(w => mKey(o.x.name || o.x.n).includes(w)))); if (!T.length) return null;
    const NF = F.map(x => ({ ...x })), share = add / T.length; let done = 0;
    T.forEach(({ x, j }) => { const y = NF[j], u = x.u && x.u !== 'g' && x.u !== 'ml'; if (u) { const q = Math.max(0, Math.round(((+x.q || 0) + share / per(x)) * 2) / 2); done += (q - (+x.q || 0)) * per(x); y.q = q; } else { const g = Math.max(0, Math.round(((+x.g || 0) + share / per(x)) / 5) * 5); done += (g - (+x.g || 0)) * per(x); y.g = g; } });
    const fk = NF.reduce((a, x) => a + (x.u && x.u !== 'g' && x.u !== 'ml' ? (+x.q || 0) * (+x.kcal_u || 0) : (+x.g || 0) * (+x.kcal || 0) / 100), 0);
    return { foods: NF, fk: Math.round(fk), names: T.map(o => o.x.name || o.x.n) };
  }
  function mealsForWeek(plan, wk) {
    if (!wk) return plan.meals;
    if (Array.isArray(wk.pm)) { // progressione pasto per pasto
      const M = plan.meals || [];
      return M.map(m => { const d = wk.pm.find(x => { const a = mKey(x.n), b = mKey(m.n || m.name); return a && b && (a === b || b.startsWith(a) || a.startsWith(b)); }); if (!d || !d.d) return m;
        const p = Math.max(0, Math.round((+m.p || 0) + d.dp)), c = Math.max(0, Math.round((+m.c || 0) + d.dc)), f = Math.max(0, Math.round((+m.f || 0) + d.df)), kcal = p * 4 + c * 4 + f * 9;
        const on = addOnFoods(m, kcal - (+m.kcal || kc(m)), d.foods), hint = `Questa settimana ${d.d > 0 ? '+' : ''}${d.d} kcal${on ? ' su ' + on.names.join(', ') : d.foods ? ' (' + d.foods + ')' : ''}`;
        return on ? { ...m, p, c, f, kcal: on.fk || kcal, foods: on.foods, fk: on.fk, note: [m.note, hint].filter(Boolean).join(' · ') } : { ...m, p, c, f, kcal, note: [m.note, hint].filter(Boolean).join(' · ') }; });
    }
    if (wk.only) { // variazione solo sui pasti indicati, gli altri restano uguali
      const key = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
      const want = String(wk.only).split(/[,;]/).map(key).filter(Boolean);
      const M = plan.meals || [], on = M.map(m => { const k = key(m.n || m.name); return want.some(w => k === w || k.startsWith(w) || w.startsWith(k)); });
      if (on.some(Boolean)) {
        const tot = M.reduce((a, m, i) => a + (on[i] ? (+m.kcal || 1) : 0), 0) || 1;
        const dp = (wk.p || 0) - (+plan.p || 0), dc = (wk.c || 0) - (+plan.c || 0), df = (wk.f || 0) - (+plan.f || 0);
        return M.map((m, i) => { if (!on[i]) return m; const r = (+m.kcal || 1) / tot; const p = Math.max(0, Math.round((+m.p || 0) + dp * r)), c = Math.max(0, Math.round((+m.c || 0) + dc * r)), f = Math.max(0, Math.round((+m.f || 0) + df * r)); const d = Math.round(dc * r);
          const hint = d ? `Questa settimana ${d > 0 ? '+' : ''}${d} g di carboidrati${wk.foods ? ' (da ' + wk.foods + ')' : ''}` : '';
          return { ...m, p, c, f, kcal: p * 4 + c * 4 + f * 9, note: [m.note, hint].filter(Boolean).join(' · ') }; });
      }
    }
    const rp = plan.p ? wk.p / plan.p : 1, rc = plan.c ? wk.c / plan.c : 1, rf = plan.f ? wk.f / plan.f : 1;
    return (plan.meals || []).map(m => { const p = Math.round((+m.p || 0) * rp), c = Math.round((+m.c || 0) * rc), f = Math.round((+m.f || 0) * rf); return { ...m, p, c, f, kcal: p * 4 + c * 4 + f * 9 }; });
  }

  /* ---- integrazione ---- */
  function applySupp(item, rule, W) {
    W = Math.max(1, W | 0); const st = ((rule && rule.steps) || []).slice().sort((a, b) => a.w - b.w); const out = [];
    for (let w = 0; w < W; w++) { let s = null; for (const x of st) if (+x.w <= w + 1) s = x; out.push(s ? { dose: s.dose || item.dose, timing: s.timing || item.timing } : { dose: item.dose, timing: item.timing }); }
    return out;
  }

  /* ---- settimana corrente ---- */
  // giorni di calendario (Math.round: col cambio dell'ora il lunedì a mezzanotte resta lunedì); at = altro momento, altrimenti adesso
  function weekIdx(start, W, at) {
    if (!start) return 0;
    const t = new Date(at || Date.now()); t.setHours(0, 0, 0, 0);
    const d = Math.round((t - new Date(start + 'T00:00:00')) / 86400000);
    return Math.max(0, Math.min(Math.max(1, W | 0) - 1, Math.floor(d / 7)));
  }
  /* ---- settimana scelta da chi guarda (frecce o swipe), altrimenti quella in corso ---- */
  const SEL = {};
  const wkSel = (key, start, W) => { const n = Math.max(1, W | 0), v = SEL[key]; return v != null && v < n ? v : weekIdx(start, n); };
  /* ---- stato di un piano rispetto a oggi: programmato (inizio futuro), in corso, concluso ---- */
  const dNoon = s => s ? new Date(s + 'T12:00:00') : null;
  const fD = d => d ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  function planInfo(start, W) {
    const n = Math.max(1, W | 0), s = dNoon(start);
    if (!s || isNaN(s)) return { state: 'now', wk: 0, n, inDays: 0, startLbl: '', endLbl: '', label: n > 1 ? `Settimana 1 di ${n}` : 'Attivo' };
    const now = new Date(); now.setHours(12, 0, 0, 0);
    const days = Math.floor((now - s) / 864e5), end = new Date(s.getTime() + n * 7 * 864e5 - 864e5);
    if (days < 0) return { state: 'future', wk: -1, n, inDays: -days, startLbl: fD(s), endLbl: fD(end), label: `Inizia il ${fD(s)}${-days === 1 ? ' (domani)' : ` (tra ${-days} giorni)`} · ${n} settimane · fino al ${fD(end)}` };
    const wk = Math.floor(days / 7);
    if (wk >= n) return { state: 'done', wk: n - 1, n, inDays: 0, startLbl: fD(s), endLbl: fD(end), label: `Concluso il ${fD(end)} · ${n} settimane` };
    return { state: 'now', wk, n, inDays: 0, startLbl: fD(s), endLbl: fD(end), label: `Settimana ${wk + 1} di ${n} · ${fD(s)} – ${fD(end)}` };
  }
  // fase di una settimana, ricavata dai dati del piano (per mostrarla a cliente e coach)
  function mealPhase(P, k) {
    const W = (P && P.weeks) || []; if (!W.length) return '';
    const w = W[Math.min(Math.max(k | 0, 0), W.length - 1)]; if (!w) return '';
    if (w.brk) return 'Pausa (diet break)';
    const b = W[0]; if (w.kcal > b.kcal + 5) return 'Reverse diet / surplus'; if (w.kcal < b.kcal - 5) return 'Deficit'; return 'Mantenimento';
  }
  function exPhase(w, k) {
    if (w && w.cycle && w.cycle.meso) { const mc = (w.cycle.micro || [])[Math.max(k | 0, 0)]; return mc && mc.deload ? 'Scarico' : w.cycle.meso.name; }
    const wk = ((w && w.items) || []).map(i => i.weeks && i.weeks[Math.max(k | 0, 0)]).filter(Boolean); if (!wk.length) return '';
    if (wk.some(x => x.deload)) return 'Scarico';
    const rpes = wk.map(x => +x.rpe).filter(x => x > 0);
    if (rpes.length) { const m = Math.max(...rpes); return m >= 9 ? 'Picco' : m >= 8 ? 'Intensificazione' : 'Accumulo'; }
    const reps = wk.map(x => parseInt(x.reps) || 0).filter(Boolean);
    if (reps.length) return reps.reduce((a, b) => a + b, 0) / reps.length <= 5 ? 'Intensificazione' : 'Accumulo';
    return 'Progressione';
  }
  function suppPhase(P, k) {
    const items = (P && P.items) || [], n = Math.max(1, (P && P.nweeks) | 0 || 1);
    for (let j = Math.max(k | 0, 0); j < n; j++) {
      const ch = items.filter(i => i.weeks && i.weeks[j] && i.weeks[j].dose !== ((i.weeks[j - 1] || i).dose));
      if (ch.length) return j === Math.max(k | 0, 0) ? 'Cambio dose questa settimana' : `Cambio dose dalla settimana ${j + 1}`;
    }
    return 'Dosi di mantenimento';
  }
  function wkBar(key, start, W) {
    const n = Math.max(1, W | 0); if (n < 2) return ''; const k = wkSel(key, start, n);
    const now = start ? Math.floor((Date.now() - new Date(start + 'T12:00:00').getTime()) / (7 * 864e5)) : 0; // <0 = non ancora iniziato, >=n = concluso
    const d0 = start ? new Date(new Date(start + 'T12:00').getTime() + k * 7 * 864e5) : null, d1 = d0 ? new Date(d0.getTime() + 6 * 864e5) : null;
    const f = d => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    return `<div class="wkbar" data-wkswipe="${key}" data-wkn="${n}" data-wks="${start || ''}"><button type="button" data-wkb="${key}" data-d="-1" ${k <= 0 ? 'disabled' : ''} aria-label="Settimana prima">‹</button>
      <span><b>Settimana ${k + 1} di ${n}</b>${d0 ? `<small>${f(d0)} – ${f(d1)}${now < 0 ? ' · piano programmato, anteprima' : k === now ? ' · in corso' : k < now ? ' · passata' : ' · prossima'}</small>` : ''}</span>
      <button type="button" data-wkb="${key}" data-d="1" ${k >= n - 1 ? 'disabled' : ''} aria-label="Settimana dopo">›</button>${k !== now ? `<button type="button" data-wkb="${key}" data-d="0" class="now">Oggi</button>` : ''}</div>`;
  }
  const wkGo = (key, d, n, start) => { const k = wkSel(key, start, n); SEL[key] = d === 0 ? weekIdx(start, n) : Math.max(0, Math.min(n - 1, k + d)); dispatchEvent(new CustomEvent('dc-week', { detail: { key, k: SEL[key] } })); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-wkb]'); if (!b) return; const bar = b.closest('.wkbar'); wkGo(b.dataset.wkb, +b.dataset.d, +bar.dataset.wkn, bar.dataset.wks); });
  let tx = null, ty = 0, tEl = null;
  document.addEventListener('touchstart', e => { const el = e.target.closest('[data-wkarea]'); if (!el) return; const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tEl = el; }, { passive: true });
  document.addEventListener('touchend', e => { if (tx == null || !tEl) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; const el = tEl; tx = null; tEl = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * .7 || e.target.closest('input,textarea,select,.tl,iframe,video')) return;
    if (!e.target.closest('.wkbar')) { // dentro una riga che scorre da sola (es. Storico esercizio) o ad allenamento cominciato lo scorrimento non cambia settimana
      for (let n = e.target; n && n !== el; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return;
      if (e.target.closest('.tr-hist') || (el.id === 'tr' && window.TRHOLD && TRHOLD())) return; }
    const bar = el.querySelector('.wkbar'); if (bar) wkGo(bar.dataset.wkswipe, dx < 0 ? 1 : -1, +bar.dataset.wkn, bar.dataset.wks); }, { passive: true });
  const pst = document.createElement('style');
  pst.textContent = `.pgMe{border:1px solid var(--line);border-radius:16px;padding:10px 12px;margin:8px 0;background:var(--bg)}.pgMe b small{color:var(--mut);font-weight:400;margin-left:6px}.pgMe .tr-row{display:flex;gap:8px;flex-wrap:wrap}.pgMe label{flex:1 1 90px;display:flex;flex-direction:column;font-size:12px;color:var(--mut);gap:3px}
.pgQ{background:var(--ice2);border-radius:16px;padding:10px 12px;margin:8px 0}.pgCk{display:flex;gap:10px;flex-wrap:wrap;flex:3 1 220px}.pgCk label{display:flex;gap:4px;align-items:center;font-size:14px}.pgCk input{width:auto;min-height:0}
.pgM{display:flex;align-items:center;gap:10px;background:var(--ice2);border-radius:14px;padding:8px 12px;margin:6px 0}.pgM .g{flex:1;min-width:0}.pgM small{display:block;color:var(--mut);font-size:12px}.pgM label{display:flex;flex-direction:column;font-size:11px;color:var(--mut)}.pgM input{width:84px;min-height:36px;text-align:right}.pgM input.man{border-color:var(--blu);color:var(--blu2);font-weight:700}`;
  document.head.appendChild(pst);
  const wst = document.createElement('style');
  wst.textContent = `.wkbar{display:flex;align-items:center;gap:8px;margin:8px 0 12px;flex-wrap:wrap}.wkbar span{display:flex;flex-direction:column;min-width:150px;text-align:center}.wkbar b{font-size:15px}.wkbar small{color:var(--mut);font-size:12px}
.wkbar button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-width:40px;min-height:38px;font-weight:800;cursor:pointer;font-size:16px}.wkbar button:disabled{opacity:.35}.wkbar button.now{font-size:13px;padding:0 12px}`;
  document.head.appendChild(wst);
  const today = () => new Date().toISOString().slice(0, 10);
  const nextMonday = () => { const d = new Date(); const k = (8 - d.getDay()) % 7; d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10); };
  function describe(kind, r) {
    r = r || {};
    if (kind === 'exercise' && Array.isArray(r.table) && r.table.length) return r.table.map(t => `sett. ${t.w}: ${t.sets}×${t.reps}${t.note ? ' (' + t.note + ')' : ''}`).join(' → ');
    if (kind === 'exercise') return [r.load_step ? `carico ${r.load_step > 0 ? '+' : ''}${r.load_step}${r.load_unit === '%' ? '%' : ' kg'}/sett.` : '', r.reps_wave ? `ripetizioni ${r.reps_wave}` : '', r.sets_add ? `+${r.sets_add} serie ogni ${r.sets_every} sett.${r.sets_max ? ' (max ' + r.sets_max + ')' : ''}` : '', r.rpe_from ? `RPE ${r.rpe_from}→${r.rpe_to || r.rpe_from}` : '', r.deload_every ? `scarico ogni ${r.deload_every}` : ''].filter(Boolean).join(' · ');
    if (kind === 'meal' && r.mode === 'meals') { const L = (r.per_meal || []).filter(x => +x.kcal); return L.length ? `pasto per pasto: ${L.map(x => `${x.n} ${+x.kcal > 0 ? '+' : ''}${x.kcal} kcal${+x.every > 1 ? ' ogni ' + x.every + ' sett.' : ''}${x.foods ? ' (' + x.foods + ')' : ''}`).join(', ')} · totale ${L.reduce((a, x) => a + (+x.kcal || 0) / Math.max(1, +x.every || 1), 0) > 0 ? '+' : ''}${Math.round(L.reduce((a, x) => a + (+x.kcal || 0) / Math.max(1, +x.every || 1), 0))} kcal/sett.${Object.keys(r.ov || {}).length ? ' · ' + Object.keys(r.ov).length + ' ritocchi a mano' : ''}${r.max_kcal ? ' · max ' + r.max_kcal : ''}${r.break_every ? ' · pausa ogni ' + r.break_every : ''}` : Object.keys(r.ov || {}).length ? 'pasto per pasto: solo ritocchi manuali, nessun incremento settimanale (le settimane restano piatte)' : 'pasto per pasto: scegli gli incrementi'; }
    if (kind === 'meal') return [r.kcal_step ? `${r.kcal_step > 0 ? '+' : ''}${r.kcal_step}${r.unit === '%' ? '%' : ' kcal'}/sett.` : '', `variazione ${r.split_c ?? 70}% carboidrati`, r.min_kcal ? `min ${r.min_kcal}` : '', r.max_kcal ? `max ${r.max_kcal}` : '', r.break_every ? `pausa ogni ${r.break_every}` : '', r.meals ? `solo ${r.meals}` : '', r.foods ? `su ${r.foods}` : ''].filter(Boolean).join(' · ');
    return ((r.steps || []).map(s => `sett. ${s.w}: ${s.dose}`).join(' → '));
  }

  /* ---- libreria progressioni (tabella progressions) ---- */
  let LIB = null;
  async function load(force) {
    const dc = window.DC; if (!dc || !dc.sb || !dc.me) return [];
    if (LIB && !force) return LIB;
    // le proprie + quelle di base (scope='base', visibili a tutti i professionisti); ripiego se la colonna scope non esiste ancora
    let r = await dc.sb.from('progressions').select('*').or(`pro_id.eq.${dc.me.id},scope.eq.base`).order('name');
    if (r.error) r = await dc.sb.from('progressions').select('*').eq('pro_id', dc.me.id).order('name');
    LIB = r.error ? [] : (r.data || []); return LIB;
  }
  const byId = id => (LIB || []).find(p => +p.id === +id);
  const isMine = p => !!(p && window.DC && window.DC.me && p.pro_id === window.DC.me.id);
  async function save(p) {
    const dc = window.DC; const row = { pro_id: dc.me.id, kind: p.kind, name: p.name, rule: p.rule };
    if (p.grp) row.grp = p.grp; if (p.src) row.src = p.src; if (p.scope) row.scope = p.scope;
    // una progressione di base di un altro professionista si modifica salvandone una copia personale
    const own = p.id && isMine(p);
    let r = own ? await dc.sb.from('progressions').update(row).eq('id', p.id).select().single() : await dc.sb.from('progressions').insert(row).select().single();
    if (r.error && (row.grp || row.src || row.scope)) { delete row.grp; delete row.src; delete row.scope; r = own ? await dc.sb.from('progressions').update(row).eq('id', p.id).select().single() : await dc.sb.from('progressions').insert(row).select().single(); }
    if (r.error) throw r.error; await load(true); return r.data;
  }
  /* gruppi: campo grp se presente (es. import), altrimenti dedotti da nome e regola */
  const GRP_ALIAS = { 'Intensificazione Generalizzata Classica': 'Intensificazione Generalizzata' }; // stessa famiglia: "Classica" è nel nome delle varianti, il gruppo CoachPlus è uno solo
  function groupOf(p) {
    if (!p) return 'Altre';
    if (p.grp) return GRP_ALIAS[p.grp] || p.grp;
    const r = p.rule || {}, nm = String(p.name || '');
    if (p.kind === 'exercise') {
      if (Array.isArray(r.table) && r.table.length) { const f = nm.split(/\s[–—-]\s|·/)[0].trim(); const g = f && f.length < nm.length ? f : 'Tabelle settimana per settimana'; return GRP_ALIAS[g] || g; }
      if (r.reps_wave) return 'Ondulate';
      if (r.sets_add || r.rpe_from != null) return 'Volume e intensificazione';
      if (+r.load_step) return 'Lineari';
      if (/reverse/i.test(nm)) return 'Reverse';
      if (/intensif|tecnica|drop|rest.?pause|myo/i.test(nm)) return 'Tecniche speciali';
      return 'Altre';
    }
    if (p.kind === 'meal') { if (r.mode === 'meals' || (r.per_meal || []).length) return 'Per pasto'; if (/reverse/i.test(nm)) return 'Reverse diet'; return +r.kcal_step < 0 ? 'Dimagrimento' : 'Reverse e massa'; }
    return 'Integrazione';
  }
  const sigOf = p => p.kind + '|' + String(p.name || '').trim().toLowerCase() + '|' + JSON.stringify(p.rule || {});
  /* deduplica per la vista: stessa progressione (nome+regola) mostrata una volta sola, con conteggio copie */
  function dedup(L) { const m = new Map(); (L || []).forEach(p => { const k = sigOf(p); if (m.has(k)) m.get(k)._dup = (m.get(k)._dup || 1) + 1; else m.set(k, Object.assign({}, p)); }); return [...m.values()]; }
  function grouped(L) { const g = new Map(); dedup(L).forEach(p => { const k = groupOf(p); if (!g.has(k)) g.set(k, []); g.get(k).push(p); }); return [...g.entries()].sort((a, b) => a[0].localeCompare(b[0], 'it')); }
  /* importa progressioni mancanti (es. da CoachPlus): scope personale, niente doppioni per nome+regola */
  async function importList(rows) {
    await load(true); const have = new Set((LIB || []).map(sigOf)); const out = { added: 0, skipped: 0, errors: [] };
    for (const x of rows || []) { const p = { kind: x.kind || 'exercise', name: x.name, rule: x.rule || {}, grp: x.grp || '', src: x.src || 'import', scope: 'personal' }; if (!p.name) { out.skipped++; continue; } if (have.has(sigOf(p))) { out.skipped++; continue; } try { await save(p); have.add(sigOf(p)); out.added++; } catch (e) { out.errors.push(p.name + ': ' + (e.message || e)); } }
    await load(true); return out;
  }
  /* rimuove le copie identiche non usate in nessuna scheda (le usate restano, le rimappa lo SQL di pulizia) */
  async function cleanDupes() {
    const dc = window.DC; await load(true);
    const used = new Set(); try { const { data } = await dc.sb.from('workouts').select('items').eq('pro_id', dc.me.id); (data || []).forEach(w => (w.items || []).forEach(i => { if (i && i.prog) used.add(+i.prog); })); } catch (e) {}
    const seen = new Map(); let removed = 0, kept = 0;
    for (const p of (LIB || []).filter(isMine)) { const k = sigOf(p); if (!seen.has(k)) { seen.set(k, p.id); continue; } if (used.has(+p.id)) { kept++; continue; } const r = await dc.sb.from('progressions').delete().eq('id', p.id); if (!r.error) removed++; }
    await load(true); return { removed, kept };
  }
  async function del(id) { const r = await window.DC.sb.from('progressions').delete().eq('id', id); if (r.error) throw r.error; await load(true); }


  /* ---- editor di una progressione (overlay) ---- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function editor(kind, p) {
    return new Promise(done => {
      const P = p ? JSON.parse(JSON.stringify(p)) : { kind, name: '', rule: kind === 'supp' ? { steps: [{ w: 1, dose: '', timing: '' }] } : kind === 'meal' ? { mode: 'meals', per_meal: [], preview: 8 } : { load_step: 2.5, load_unit: 'kg' } };
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      const f = (k, label, ph, w) => `<label style="flex:1 1 ${w || 140}px">${label}<input data-r="${k}" value="${esc(P.rule[k] ?? '')}" placeholder="${esc(ph || '')}"></label>`;
      const sel = (k, label, opts) => `<label style="flex:1 1 140px">${label}<select data-r="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(P.rule[k] ?? opts[0][0]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
      /* --- alimentazione pasto per pasto, su un piano d'esempio --- */
      const SAMPLE = [['Colazione', 400, 25, 50, 12], ['Spuntino', 200, 12, 20, 7], ['Pranzo', 650, 40, 80, 18], ['Merenda', 200, 12, 20, 7], ['Cena', 600, 40, 60, 20]].map(([n, kcal, p, c, f]) => ({ n, kcal, p, c, f }));
      let pv = 0, TPL = null; const R0 = P.rule;
      const sample = () => R0.sample && R0.sample.length ? R0.sample : SAMPLE;
      const ensure = () => { const S = sample(); R0.per_meal = R0.per_meal || []; S.forEach(m => { if (!R0.per_meal.find(x => mKey(x.n) === mKey(m.n))) R0.per_meal.push({ n: m.n, kcal: 0, every: 1, c: 70, p: 0, foods: '' }); }); };
      const modeBar = () => `<div class="lkM" role="group" aria-label="Tipo di progressione"><button type="button" data-pmode="day" class="${R0.mode !== 'meals' ? 'on' : ''}">Su tutta la giornata</button><button type="button" data-pmode="meals" class="${R0.mode === 'meals' ? 'on' : ''}">Pasto per pasto</button></div>`;
      const prev = () => { const S = sample(), W = Math.max(2, +R0.preview || 8), base = { p: S.reduce((a, m) => a + (+m.p || 0), 0), c: S.reduce((a, m) => a + (+m.c || 0), 0), f: S.reduce((a, m) => a + (+m.f || 0), 0) };
        const wk = applyMeal(base, R0, W); if (pv >= W) pv = W - 1; const x = wk[pv], M = mealsForWeek({ ...base, meals: S }, x);
        const live = wk.filter(y => !y.brk), flat = live.length > 1 && Math.max(...live.map(y => y.kcal)) - Math.min(...live.map(y => y.kcal)) <= 5;
        const inc = (R0.per_meal || []).reduce((a, y) => a + (+y.kcal || 0) / Math.max(1, +y.every || 1), 0), nOv = Object.keys(R0.ov || {}).length;
        const warn = !inc && nOv ? `<p class="note" style="color:var(--tx-err,#c62828);margin:6px 0 0"><b>Attenzione:</b> hai impostato solo ritocchi per singole settimane: le settimane successive non salgono. Per una progressione continua scrivi l'incremento in «+kcal ogni settimana» nei pasti qui sopra, oppure <button type="button" class="lnk" data-ovconv>converti i ritocchi in incrementi settimanali</button> (usa il ritocco più vecchio di ogni pasto come incremento di ogni settimana).</p>`
          : inc && flat ? `<p class="note" style="color:var(--tx-err,#c62828);margin:6px 0 0"><b>Attenzione:</b> le settimane 2+ non salgono (restano piatte): controlla gli incrementi settimanali e i tetti min/max.</p>`
          : !inc && !nOv ? `<p class="note" style="margin:6px 0 0">Nessun incremento impostato: le calorie restano uguali ogni settimana.</p>` : '';
        return `<div class="plWk"><button type="button" data-pv="-1" ${pv ? '' : 'disabled'} aria-label="Settimana prima">‹</button><div class="g"><b>Settimana ${pv + 1} di ${W}${x.brk ? ' · pausa' : ''}</b><small>${kc(base)} → ${x.kcal} kcal al giorno</small></div><button type="button" data-pv="1" ${pv < W - 1 ? '' : 'disabled'} aria-label="Settimana dopo">›</button></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin:2px 0 8px">${wk.map((y, i) => `<span style="font-size:12px;border:1px solid var(--line);border-radius:99px;padding:2px 8px;${i === pv ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu);font-weight:700' : ''}">S${i + 1} ${y.kcal}${y.brk ? ' pausa' : ''}</span>`).join('')}</div>${warn}
          ${S.map((m, i) => { const d = (x.pm || []).find(y => mKey(y.n) === mKey(m.n)), key = (pv + 1) + '|' + mKey(m.n), ov = (R0.ov || {})[key];
            return `<div class="pgM"><span class="g"><b>${esc(m.n)}</b><small>${kc(m) || m.kcal} → ${M[i].kcal || kc(M[i])} kcal${d && d.d ? ` · +${d.dc} g C, +${d.dp} g P, +${d.df} g G` : ''}</small></span><label>Ritocco solo sett. ${pv + 1}<input data-ov="${esc(key)}" value="${ov != null ? esc(ov) : d ? d.d : 0}" inputmode="numeric" class="${ov != null ? 'man' : ''}" title="Kcal in più rispetto alla base, solo in questa settimana"></label></div>`; }).join('')}
          <p class="note" style="margin:4px 0 0">I ritocchi valgono <b>solo per la settimana mostrata</b> (in blu) e sostituiscono l'incremento automatico di quella settimana. Per far salire tutte le settimane usa «+kcal ogni settimana» nei pasti qui sopra: gli incrementi si sommano (sett. 1: +1×, sett. 2: +2×, …). ${nOv ? '<button type="button" class="lnk" data-ovclr>Togli i ritocchi a mano</button>' : ''}</p>`; };
      const mealB = () => { ensure(); const S = sample();
        return `<div class="tr-row"><label style="flex:2 1 220px">Piano d'esempio<select data-tpl><option value="">Pasti standard (5 pasti)</option>${(TPL || []).map(t => `<option value="${t.id}" ${+R0.sample_id === +t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label><label style="flex:1 1 110px">Settimane da vedere<input data-r="preview" value="${esc(R0.preview || 8)}" inputmode="numeric"></label></div>
          <div class="pgQ"><b>Incremento veloce</b><div class="tr-row" style="align-items:flex-end"><label style="flex:1 1 120px">Kcal a settimana in tutto<input id="pgQk" placeholder="es. 150" inputmode="numeric"></label><span class="pgCk">${S.map((m, i) => `<label><input type="checkbox" data-qm="${i}" ${(R0.per_meal.find(x => mKey(x.n) === mKey(m.n)) || {}).kcal ? 'checked' : ''}> ${esc(m.n)}</label>`).join('')}</span><button type="button" class="btn" data-qgo style="min-height:40px;padding:6px 14px">Dividi sui pasti scelti</button></div></div>
          <p class="note" style="margin:8px 0 0">Per ogni pasto scrivi quante kcal aggiungere <b>ogni settimana</b>: gli incrementi si sommano, quindi la settimana 1 ha già il primo incremento, la 2 ne ha due, e così via fino al tetto. Nell'anteprima qui sotto vedi le kcal di tutte le settimane.</p>
          ${S.map(m => { const x = R0.per_meal.find(y => mKey(y.n) === mKey(m.n)), i = R0.per_meal.indexOf(x); return `<div class="pgMe"><b>${esc(m.n)} <small>${kc(m) || m.kcal} kcal</small></b><div class="tr-row"><label>+kcal ogni settimana (si sommano)<input data-pm="${i}:kcal" value="${esc(x.kcal)}" inputmode="numeric"></label><label>ogni N sett.<input data-pm="${i}:every" value="${esc(x.every || 1)}" inputmode="numeric"></label><label>% carbo<input data-pm="${i}:c" value="${esc(x.c ?? 70)}" inputmode="numeric"></label><label>% proteine<input data-pm="${i}:p" value="${esc(x.p ?? 0)}" inputmode="numeric"></label><label style="flex:2 1 160px">Su quali alimenti<input data-pm="${i}:foods" value="${esc(x.foods || '')}" placeholder="es. avena, riso"></label></div></div>`; }).join('')}
          <div class="tr-row">${f('max_kcal', 'Kcal massime', 'es. 3000')}${f('min_kcal', 'Kcal minime', 'es. 1500')}${f('break_every', 'Settimana di pausa ogni N', 'es. 6')}</div>
          <h3 style="font-size:16px;margin:12px 0 6px">Anteprima sul piano d'esempio</h3><div id="pgPv">${prev()}</div>
          <p class="note">Sul piano del cliente i pasti si riconoscono dal nome. Se indichi gli alimenti, i grammi in più vanno su quelli (arrotondati a 5 g o mezzo pezzo); il resto del pasto non cambia.</p>`; };
      const loadTpl = async () => { if (TPL || kind !== 'meal') return; const dc = window.DC; if (!dc || !dc.sb || !dc.me) return; const r = await dc.sb.from('nutrition_templates').select('id,name').eq('pro_id', dc.me.id).eq('kind', 'plan').order('name'); TPL = r.data || []; if (R0.mode === 'meals') draw(); };
      loadTpl().catch(() => {});
      const draw = () => {
        const body = kind === 'exercise' ? `<div class="tr-row">${f('load_step', 'Carico in più a settimana', 'es. 2.5')}${sel('load_unit', 'Unità', [['kg', 'kg'], ['%', '%']])}${f('reps_wave', 'Ripetizioni a onda (facoltativo)', 'es. 12,10,8')}</div>
            <div class="tr-row">${f('sets_add', 'Serie in più', 'es. 1')}${f('sets_every', 'ogni N settimane', 'es. 2')}${f('sets_max', 'Massimo serie', 'es. 5')}</div>
            <div class="tr-row">${f('rpe_from', 'RPE iniziale', 'es. 7')}${f('rpe_to', 'RPE finale', 'es. 9')}</div>
            <div class="tr-row">${f('deload_every', 'Scarico ogni N settimane (0 = mai)', 'es. 4')}${f('deload_load', 'Carico in scarico %', '-10')}${f('deload_sets', 'Serie in scarico', '-1')}</div>`
          : kind === 'meal' && P.rule.mode === 'meals' ? modeBar() + mealB()
          : kind === 'meal' ? modeBar() + `<div class="tr-row">${f('kcal_step', 'Variazione a settimana', 'es. -100')}${sel('unit', 'Unità', [['kcal', 'kcal'], ['%', '% delle kcal iniziali']])}${f('split_c', '% della variazione sui carboidrati (il resto sui grassi)', '70', 220)}</div>
            <div class="tr-row">${f('min_kcal', 'Kcal minime', 'es. 1500')}${f('max_kcal', 'Kcal massime', 'es. 3500')}${f('break_every', 'Settimana di pausa (kcal iniziali) ogni N', 'es. 6', 220)}</div>
            <div class="tr-row">${f('meals', 'Solo in questi pasti (vuoto = tutti)', 'es. Colazione, Pranzo', 220)}${f('foods', 'Su quali alimenti', 'es. riso, avena, pane', 220)}</div><p class="note">Le proteine restano quelle del piano. Se indichi i pasti, la variazione va solo lì e il cliente vede nel pasto quanti grammi aggiungere e su quali alimenti.</p>`
          : `<p class="note">Da quale settimana cambia dose e momento. Prima della prima riga vale la dose del piano.</p>${(P.rule.steps || []).map((x, i) => `<div class="tr-row"><label style="flex:0 1 110px">Dalla settimana<input data-s="${i}" data-k="w" value="${esc(x.w)}" inputmode="numeric"></label><label style="flex:1 1 120px">Dose<input data-s="${i}" data-k="dose" value="${esc(x.dose)}"></label><label style="flex:2 1 180px">Quando<input data-s="${i}" data-k="timing" value="${esc(x.timing)}"></label><button type="button" class="tr-x" data-rm="${i}" aria-label="Togli">×</button></div>`).join('')}<div class="tr-row"><button type="button" class="chip" data-add>+ Passaggio</button></div>`;
        o.innerHTML = `<div class="tr-bx"><h2>${p ? 'Modifica progressione' : 'Nuova progressione'} · ${KINDS[kind]}</h2>
          <label>Nome<input id="pgN" value="${esc(P.name)}" placeholder="es. Forza lineare 8 settimane"></label>
          <div class="tr-row"><label style="flex:2 1 200px">Gruppo (facoltativo)<input id="pgG" value="${esc(P.grp || '')}" placeholder="es. Lineari, Leg curl, Reverse"></label><label style="flex:1 1 200px;display:flex;gap:8px;align-items:center"><input type="checkbox" id="pgBase" ${P.scope === 'base' ? 'checked' : ''} style="width:20px;height:20px"> Di base: visibile a tutti i professionisti</label></div>${body}
          <p class="note" id="pgD">${esc(describe(kind, P.rule))}</p>
          <div class="tr-ft">${p ? '<button type="button" class="chip" id="pgDel" style="color:var(--tx-err,#c62828)">Elimina</button><span style="flex:1"></span>' : ''}<button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="pgS">Salva</button></div></div>`;
      };
      const sync = () => {
        P.name = o.querySelector('#pgN').value.trim();
        const gg = o.querySelector('#pgG'); if (gg) P.grp = gg.value.trim();
        const bb = o.querySelector('#pgBase'); if (bb) P.scope = bb.checked ? 'base' : 'personal';
        o.querySelectorAll('[data-r]').forEach(x => { const v = x.value.trim(); if (v === '') delete P.rule[x.dataset.r]; else P.rule[x.dataset.r] = ['load_unit', 'unit', 'reps_wave', 'meals', 'foods'].includes(x.dataset.r) ? v : (n(v) ?? v); });
        o.querySelectorAll('[data-s]').forEach(x => { const st = P.rule.steps[+x.dataset.s]; st[x.dataset.k] = x.dataset.k === 'w' ? (parseInt(x.value) || 1) : x.value; });
        o.querySelectorAll('[data-pm]').forEach(x => { const [i, k] = x.dataset.pm.split(':'), m = P.rule.per_meal[+i]; if (m) m[k] = k === 'foods' ? x.value.trim() : (n(x.value) ?? (k === 'kcal' ? 0 : '')); });
      };
      draw();
      o.addEventListener('input', e => { const ov = e.target.dataset && e.target.dataset.ov; if (ov) { const v = e.target.value.trim(); P.rule.ov = P.rule.ov || {}; if (v === '') delete P.rule.ov[ov]; else P.rule.ov[ov] = n(v) ?? 0; } else if (e.target.id === 'pgQk' || e.target.dataset.qm != null) return;
        sync(); o.querySelector('#pgD').textContent = describe(kind, P.rule); if (!ov && o.querySelector('#pgPv')) o.querySelector('#pgPv').innerHTML = prev(); });
      o.addEventListener('change', async e => { const t = e.target; if (t.dataset.ov != null && o.querySelector('#pgPv')) { o.querySelector('#pgPv').innerHTML = prev(); return; }
        if (t.matches('[data-tpl]')) { sync(); const id = t.value; if (!id) { delete P.rule.sample; delete P.rule.sample_id; delete P.rule.sample_name; return draw(); }
          const r = await window.DC.sb.from('nutrition_templates').select('name,data').eq('id', id).single(); const d = (r.data || {}).data || {}, L = (d.days && d.days[0] ? d.days[0].meals : d.meals) || [];
          P.rule.sample = L.map(m => ({ n: m.n || m.name || 'Pasto', kcal: Math.round(+m.kcal || 0), p: Math.round(+m.p || 0), c: Math.round(+m.c || 0), f: Math.round(+m.f || 0) })); P.rule.sample_id = +id; P.rule.sample_name = (r.data || {}).name || ''; return draw(); } });
      o.addEventListener('click', async e => {
        const t = e.target;
        if (t.closest('[data-x]') || t === o) { o.remove(); return done(null); }
        if (t.dataset.pmode) { sync(); if (t.dataset.pmode === 'meals') { P.rule.mode = 'meals'; delete P.rule.kcal_step; delete P.rule.meals; delete P.rule.foods; } else { delete P.rule.mode; delete P.rule.per_meal; delete P.rule.ov; if (P.rule.kcal_step == null) P.rule.kcal_step = 100; } return draw(); }
        if (t.dataset.pv) { pv = Math.max(0, pv + +t.dataset.pv); o.querySelector('#pgPv').innerHTML = prev(); return; }
        if (t.dataset.ovclr !== undefined) { delete P.rule.ov; o.querySelector('#pgPv').innerHTML = prev(); o.querySelector('#pgD').textContent = describe(kind, P.rule); return; }
        if (t.dataset.ovconv !== undefined) { sync(); const ov = P.rule.ov || {}; (P.rule.per_meal || []).forEach(x => { const ks = Object.keys(ov).filter(kk => kk.split('|')[1] === mKey(x.n)).sort((a, b) => (+a.split('|')[0]) - (+b.split('|')[0])); if (ks.length) x.kcal = +ov[ks[0]] || 0; }); delete P.rule.ov; draw(); return; }
        if (t.dataset.qgo !== undefined) { sync(); const tot = n(o.querySelector('#pgQk').value); const on = [...o.querySelectorAll('[data-qm]:checked')].map(x => +x.dataset.qm); if (!tot || !on.length) return alert('Scrivi le kcal in tutto e spunta almeno un pasto');
          const S = sample(), each = Math.round(tot / on.length / 5) * 5; P.rule.per_meal.forEach(x => { const i = S.findIndex(m => mKey(m.n) === mKey(x.n)); x.kcal = on.includes(i) ? each : 0; }); delete P.rule.ov; return draw(); }
        if (t.dataset.add !== undefined) { sync(); P.rule.steps.push({ w: (P.rule.steps.length ? +P.rule.steps[P.rule.steps.length - 1].w + 1 : 1), dose: '', timing: '' }); return draw(); }
        if (t.dataset.rm) { sync(); P.rule.steps.splice(+t.dataset.rm, 1); return draw(); }
        if (t.id === 'pgDel') { if (!confirm('Eliminare la progressione? Le schede già create non cambiano.')) return; try { await del(p.id); o.remove(); done({ deleted: true }); } catch (x) { alert(x.message || x); } return; }
        if (t.id === 'pgS') { sync(); if (!P.name) return alert('Dai un nome alla progressione');
          if (kind === 'meal' && P.rule.mode === 'meals' && !(P.rule.per_meal || []).some(x => +x.kcal) && Object.keys(P.rule.ov || {}).length) { if (!confirm('Questa progressione ha solo ritocchi per singole settimane e nessun incremento settimanale: le settimane successive resteranno piatte. Salvarla comunque?')) return; }
          t.disabled = true; try { const d = await save(P); o.remove(); done(d); } catch (x) { t.disabled = false; alert('Non salvata: ' + (x.message || x)); } }
      });
    });
  }

  /* ---- scelta rapida di una progressione (salvate + modelli pronti): restituisce la progressione salvata o null; ogni modello si può aprire e modificare da qui ---- */
  function pick(kind, title) {
    return new Promise(async done => {
      try { await load(); } catch (x) {}
      const PR = PRESETS[kind] || [];
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      const it = (k, n, d, tag, ed) => `<div class="tr-it" data-row="${k}" data-s="${esc((n + ' ' + d).toLowerCase())}" style="display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:6px 0;background:var(--bg)"><button type="button" data-pq="${k}" style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;background:none;border:0;text-align:left;cursor:pointer;font:inherit;color:inherit;padding:0"><span class="tr-ic">📈</span><span class="grow"><b>${esc(n)}</b><small>${esc(d)}</small></span>${tag ? `<span class="tag">${tag}</span>` : ''}</button><button type="button" class="chip" data-ed="${ed}" title="Vedi e modifica i campi di questa progressione">Modifica</button></div>`;
      const listHtml = () => { const L = (LIB || []).filter(p => p.kind === kind);
        const grp = (g, rows) => `<div class="pkG" data-g="${esc(g.toLowerCase())}"><button type="button" class="pkGh" data-gt style="display:flex;align-items:center;gap:8px;width:100%;background:var(--ice);border:1px solid var(--line);border-radius:12px;padding:9px 12px;margin:10px 0 2px;font:inherit;font-weight:700;color:inherit;cursor:pointer;text-align:left"><span class="grow">${esc(g)}</span><span class="tag">${rows.length}</span><span data-gc>▾</span></button><div class="pkGb">${rows.join('')}</div></div>`;
        const saved = grouped(L).map(([g, rows]) => grp(g, rows.map(p => it('s' + p.id, p.name, describe(kind, p.rule) + (p._dup ? ` · ${p._dup} copie identiche` : ''), p.scope === 'base' ? 'di base' : '', 's' + p.id)))).join('');
        const ready = PR.filter(x => !L.some(p => p.name === x.name));
        return saved + (ready.length ? grp('Pronte da inserire', ready.map(x => it('p' + PR.indexOf(x), x.name, describe(kind, x.rule), 'pronta', 'p' + PR.indexOf(x)))) : ''); };
      o.innerHTML = `<div class="tr-bx"><h2>${esc(title || 'Inserisci una progressione')}</h2><input id="pkQ" type="text" placeholder="Cerca, es. reverse" style="margin-bottom:10px;width:100%;box-sizing:border-box;min-height:46px">
        <div class="tr-list" id="pkL">${listHtml()}</div>
        <p class="note">Tocca una progressione per inserirla, oppure «Modifica» per vedere e cambiare i suoi campi (incrementi, tetti, pause) con l'anteprima delle settimane.</p>
        <div class="tr-ft"><button type="button" class="chip" data-new>+ Crea una progressione nuova</button><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button></div></div>`;
      const filt = () => { const q = o.querySelector('#pkQ').value.trim().toLowerCase();
        o.querySelectorAll('[data-row]').forEach(b => { b.style.display = !q || b.dataset.s.includes(q) ? '' : 'none'; });
        o.querySelectorAll('.pkG').forEach(g => { const vis = [...g.querySelectorAll('[data-row]')].some(b => b.style.display !== 'none'); g.style.display = vis ? '' : 'none'; const body = g.querySelector('.pkGb'); if (body) body.style.display = q ? '' : (g.dataset.closed ? 'none' : ''); const c = g.querySelector('[data-gc]'); if (c) c.textContent = body && body.style.display === 'none' ? '▸' : '▾'; }); };
      o.addEventListener('click', e => { const h = e.target.closest('[data-gt]'); if (!h) return; const g = h.closest('.pkG'); g.dataset.closed = g.dataset.closed ? '' : '1'; filt(); });
      o.querySelector('#pkQ').oninput = filt;
      o.addEventListener('click', async e => {
        if (e.target === o || e.target.closest('[data-x]')) { o.remove(); return done(null); }
        if (e.target.closest('[data-new]')) { o.remove(); const d = await editor(kind, null); return done(d && d.id ? d : null); }
        const eb = e.target.closest('[data-ed]');
        if (eb) { const k = eb.dataset.ed; const cur = k[0] === 's' ? byId(k.slice(1)) : { kind, name: PR[+k.slice(1)].name, rule: JSON.parse(JSON.stringify(PR[+k.slice(1)].rule)) };
          if (!cur) return; o.style.display = 'none'; const d = await editor(kind, cur); o.style.display = '';
          if (d && d.id) { o.remove(); return done(d); }
          try { await load(true); } catch (x) {} o.querySelector('#pkL').innerHTML = listHtml(); filt(); return; }
        const b = e.target.closest('[data-pq]'); if (!b) return; const k = b.dataset.pq;
        if (k[0] === 's') { o.remove(); return done(byId(k.slice(1))); }
        const ps = PR[+k.slice(1)]; b.disabled = true;
        try { const d = await save({ kind, name: ps.name, rule: JSON.parse(JSON.stringify(ps.rule)) }); o.remove(); done(d); } catch (x) { b.disabled = false; alert('Non salvata: ' + (x.message || x)); }
      });
    });
  }

  window.PROG = { selWk: (key, k) => { SEL[key] = k; }, selOf: key => SEL[key] != null, KINDS, PRESETS, pick, groupOf, grouped, dedup, importList, cleanDupes, isMine, applyEx, applyMeal, mealsForWeek, applySupp, weekIdx, wkSel, wkBar, planInfo, mealPhase, exPhase, suppPhase, today, nextMonday, describe, load, byId, save, del, list: () => LIB || [], kc, editor, esc };
})();
