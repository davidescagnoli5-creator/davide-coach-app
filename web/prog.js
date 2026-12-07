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
  function applyMeal(base, rule, W) {
    rule = rule || {}; W = Math.max(1, W | 0);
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
  function mealsForWeek(plan, wk) {
    if (!wk) return plan.meals;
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
  function weekIdx(start, W) {
    if (!start) return 0;
    const d = Math.floor((Date.now() - new Date(start + 'T00:00:00').getTime()) / 86400000);
    return Math.max(0, Math.min(Math.max(1, W | 0) - 1, Math.floor(d / 7)));
  }
  /* ---- settimana scelta da chi guarda (frecce o swipe), altrimenti quella in corso ---- */
  const SEL = {};
  const wkSel = (key, start, W) => { const n = Math.max(1, W | 0), v = SEL[key]; return v != null && v < n ? v : weekIdx(start, n); };
  function wkBar(key, start, W) {
    const n = Math.max(1, W | 0); if (n < 2) return ''; const k = wkSel(key, start, n), now = weekIdx(start, n);
    const d0 = start ? new Date(new Date(start + 'T12:00').getTime() + k * 7 * 864e5) : null, d1 = d0 ? new Date(d0.getTime() + 6 * 864e5) : null;
    const f = d => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
    return `<div class="wkbar" data-wkswipe="${key}" data-wkn="${n}" data-wks="${start || ''}"><button type="button" data-wkb="${key}" data-d="-1" ${k <= 0 ? 'disabled' : ''} aria-label="Settimana prima">‹</button>
      <span><b>Settimana ${k + 1} di ${n}</b>${d0 ? `<small>${f(d0)} – ${f(d1)}${k === now ? ' · in corso' : k < now ? ' · passata' : ' · prossima'}</small>` : ''}</span>
      <button type="button" data-wkb="${key}" data-d="1" ${k >= n - 1 ? 'disabled' : ''} aria-label="Settimana dopo">›</button>${k !== now ? `<button type="button" data-wkb="${key}" data-d="0" class="now">Oggi</button>` : ''}</div>`;
  }
  const wkGo = (key, d, n, start) => { const k = wkSel(key, start, n); SEL[key] = d === 0 ? weekIdx(start, n) : Math.max(0, Math.min(n - 1, k + d)); dispatchEvent(new CustomEvent('dc-week', { detail: { key, k: SEL[key] } })); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-wkb]'); if (!b) return; const bar = b.closest('.wkbar'); wkGo(b.dataset.wkb, +b.dataset.d, +bar.dataset.wkn, bar.dataset.wks); });
  let tx = null, ty = 0, tEl = null;
  document.addEventListener('touchstart', e => { const el = e.target.closest('[data-wkarea]'); if (!el) return; const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tEl = el; }, { passive: true });
  document.addEventListener('touchend', e => { if (tx == null || !tEl) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; const el = tEl; tx = null; tEl = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * .7 || e.target.closest('input,textarea,select,.tl,iframe,video')) return;
    const bar = el.querySelector('.wkbar'); if (bar) wkGo(bar.dataset.wkswipe, dx < 0 ? 1 : -1, +bar.dataset.wkn, bar.dataset.wks); }, { passive: true });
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
    if (kind === 'meal') return [r.kcal_step ? `${r.kcal_step > 0 ? '+' : ''}${r.kcal_step}${r.unit === '%' ? '%' : ' kcal'}/sett.` : '', `variazione ${r.split_c ?? 70}% carboidrati`, r.min_kcal ? `min ${r.min_kcal}` : '', r.max_kcal ? `max ${r.max_kcal}` : '', r.break_every ? `pausa ogni ${r.break_every}` : '', r.meals ? `solo ${r.meals}` : '', r.foods ? `su ${r.foods}` : ''].filter(Boolean).join(' · ');
    return ((r.steps || []).map(s => `sett. ${s.w}: ${s.dose}`).join(' → '));
  }

  /* ---- libreria progressioni (tabella progressions) ---- */
  let LIB = null;
  async function load(force) {
    const dc = window.DC; if (!dc || !dc.sb || !dc.me) return [];
    if (LIB && !force) return LIB;
    const { data, error } = await dc.sb.from('progressions').select('*').eq('pro_id', dc.me.id).order('name');
    LIB = error ? [] : (data || []); return LIB;
  }
  const byId = id => (LIB || []).find(p => +p.id === +id);
  async function save(p) {
    const dc = window.DC; const row = { pro_id: dc.me.id, kind: p.kind, name: p.name, rule: p.rule };
    const r = p.id ? await dc.sb.from('progressions').update(row).eq('id', p.id).select().single() : await dc.sb.from('progressions').insert(row).select().single();
    if (r.error) throw r.error; await load(true); return r.data;
  }
  async function del(id) { const r = await window.DC.sb.from('progressions').delete().eq('id', id); if (r.error) throw r.error; await load(true); }


  /* ---- editor di una progressione (overlay) ---- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function editor(kind, p) {
    return new Promise(done => {
      const P = p ? JSON.parse(JSON.stringify(p)) : { kind, name: '', rule: kind === 'supp' ? { steps: [{ w: 1, dose: '', timing: '' }] } : kind === 'meal' ? { kcal_step: -100, unit: 'kcal', split_c: 70 } : { load_step: 2.5, load_unit: 'kg' } };
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      const f = (k, label, ph, w) => `<label style="flex:1 1 ${w || 140}px">${label}<input data-r="${k}" value="${esc(P.rule[k] ?? '')}" placeholder="${esc(ph || '')}"></label>`;
      const sel = (k, label, opts) => `<label style="flex:1 1 140px">${label}<select data-r="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(P.rule[k] ?? opts[0][0]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
      const draw = () => {
        const body = kind === 'exercise' ? `<div class="tr-row">${f('load_step', 'Carico in più a settimana', 'es. 2.5')}${sel('load_unit', 'Unità', [['kg', 'kg'], ['%', '%']])}${f('reps_wave', 'Ripetizioni a onda (facoltativo)', 'es. 12,10,8')}</div>
            <div class="tr-row">${f('sets_add', 'Serie in più', 'es. 1')}${f('sets_every', 'ogni N settimane', 'es. 2')}${f('sets_max', 'Massimo serie', 'es. 5')}</div>
            <div class="tr-row">${f('rpe_from', 'RPE iniziale', 'es. 7')}${f('rpe_to', 'RPE finale', 'es. 9')}</div>
            <div class="tr-row">${f('deload_every', 'Scarico ogni N settimane (0 = mai)', 'es. 4')}${f('deload_load', 'Carico in scarico %', '-10')}${f('deload_sets', 'Serie in scarico', '-1')}</div>`
          : kind === 'meal' ? `<div class="tr-row">${f('kcal_step', 'Variazione a settimana', 'es. -100')}${sel('unit', 'Unità', [['kcal', 'kcal'], ['%', '% delle kcal iniziali']])}${f('split_c', '% della variazione sui carboidrati (il resto sui grassi)', '70', 220)}</div>
            <div class="tr-row">${f('min_kcal', 'Kcal minime', 'es. 1500')}${f('max_kcal', 'Kcal massime', 'es. 3500')}${f('break_every', 'Settimana di pausa (kcal iniziali) ogni N', 'es. 6', 220)}</div>
            <div class="tr-row">${f('meals', 'Solo in questi pasti (vuoto = tutti)', 'es. Colazione, Pranzo', 220)}${f('foods', 'Su quali alimenti', 'es. riso, avena, pane', 220)}</div><p class="note">Le proteine restano quelle del piano. Se indichi i pasti, la variazione va solo lì e il cliente vede nel pasto quanti grammi aggiungere e su quali alimenti.</p>`
          : `<p class="note">Da quale settimana cambia dose e momento. Prima della prima riga vale la dose del piano.</p>${(P.rule.steps || []).map((x, i) => `<div class="tr-row"><label style="flex:0 1 110px">Dalla settimana<input data-s="${i}" data-k="w" value="${esc(x.w)}" inputmode="numeric"></label><label style="flex:1 1 120px">Dose<input data-s="${i}" data-k="dose" value="${esc(x.dose)}"></label><label style="flex:2 1 180px">Quando<input data-s="${i}" data-k="timing" value="${esc(x.timing)}"></label><button type="button" class="tr-x" data-rm="${i}" aria-label="Togli">×</button></div>`).join('')}<div class="tr-row"><button type="button" class="chip" data-add>+ Passaggio</button></div>`;
        o.innerHTML = `<div class="tr-bx"><h2>${p ? 'Modifica progressione' : 'Nuova progressione'} · ${KINDS[kind]}</h2>
          <label>Nome<input id="pgN" value="${esc(P.name)}" placeholder="es. Forza lineare 8 settimane"></label>${body}
          <p class="note" id="pgD">${esc(describe(kind, P.rule))}</p>
          <div class="tr-ft">${p ? '<button type="button" class="chip" id="pgDel" style="color:#c62828">Elimina</button><span style="flex:1"></span>' : ''}<button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="pgS">Salva</button></div></div>`;
      };
      const sync = () => {
        P.name = o.querySelector('#pgN').value.trim();
        o.querySelectorAll('[data-r]').forEach(x => { const v = x.value.trim(); if (v === '') delete P.rule[x.dataset.r]; else P.rule[x.dataset.r] = ['load_unit', 'unit', 'reps_wave', 'meals', 'foods'].includes(x.dataset.r) ? v : (n(v) ?? v); });
        o.querySelectorAll('[data-s]').forEach(x => { const st = P.rule.steps[+x.dataset.s]; st[x.dataset.k] = x.dataset.k === 'w' ? (parseInt(x.value) || 1) : x.value; });
      };
      draw();
      o.addEventListener('input', () => { sync(); o.querySelector('#pgD').textContent = describe(kind, P.rule); });
      o.addEventListener('click', async e => {
        const t = e.target;
        if (t.closest('[data-x]') || t === o) { o.remove(); return done(null); }
        if (t.dataset.add !== undefined) { sync(); P.rule.steps.push({ w: (P.rule.steps.length ? +P.rule.steps[P.rule.steps.length - 1].w + 1 : 1), dose: '', timing: '' }); return draw(); }
        if (t.dataset.rm) { sync(); P.rule.steps.splice(+t.dataset.rm, 1); return draw(); }
        if (t.id === 'pgDel') { if (!confirm('Eliminare la progressione? Le schede già create non cambiano.')) return; try { await del(p.id); o.remove(); done({ deleted: true }); } catch (x) { alert(x.message || x); } return; }
        if (t.id === 'pgS') { sync(); if (!P.name) return alert('Dai un nome alla progressione'); t.disabled = true; try { const d = await save(P); o.remove(); done(d); } catch (x) { t.disabled = false; alert('Non salvata: ' + (x.message || x)); } }
      });
    });
  }

  /* ---- scelta rapida di una progressione (salvate + modelli pronti): restituisce la progressione salvata o null ---- */
  function pick(kind, title) {
    return new Promise(async done => {
      try { await load(); } catch (x) {}
      const L = (LIB || []).filter(p => p.kind === kind), PR = PRESETS[kind] || [];
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      const it = (k, n, d, tag) => `<button type="button" class="tr-it" data-pq="${k}" data-s="${esc((n + ' ' + d).toLowerCase())}"><span class="tr-ic">📈</span><span class="grow"><b>${esc(n)}</b><small>${esc(d)}</small></span>${tag ? `<span class="tag">${tag}</span>` : ''}</button>`;
      o.innerHTML = `<div class="tr-bx"><h2>${esc(title || 'Inserisci una progressione')}</h2><input id="pkQ" placeholder="Cerca, es. reverse" style="margin-bottom:8px">
        <div class="tr-list" id="pkL">${L.map(p => it('s' + p.id, p.name, describe(kind, p.rule))).join('')}${PR.filter(x => !L.some(p => p.name === x.name)).map((x, i) => it('p' + PR.indexOf(x), x.name, describe(kind, x.rule), 'pronta')).join('')}</div>
        <div class="tr-ft"><button type="button" class="chip" data-new>+ Crea una progressione nuova</button><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button></div></div>`;
      o.querySelector('#pkQ').oninput = e => { const q = e.target.value.trim().toLowerCase(); o.querySelectorAll('[data-pq]').forEach(b => { b.style.display = !q || b.dataset.s.includes(q) ? '' : 'none'; }); };
      o.addEventListener('click', async e => {
        if (e.target === o || e.target.closest('[data-x]')) { o.remove(); return done(null); }
        if (e.target.closest('[data-new]')) { o.remove(); const d = await editor(kind, null); return done(d && d.id ? d : null); }
        const b = e.target.closest('[data-pq]'); if (!b) return; const k = b.dataset.pq;
        if (k[0] === 's') { o.remove(); return done(byId(k.slice(1))); }
        const ps = PR[+k.slice(1)]; b.disabled = true;
        try { const d = await save({ kind, name: ps.name, rule: JSON.parse(JSON.stringify(ps.rule)) }); o.remove(); done(d); } catch (x) { b.disabled = false; alert('Non salvata: ' + (x.message || x)); }
      });
    });
  }

  window.PROG = { KINDS, PRESETS, pick, applyEx, applyMeal, mealsForWeek, applySupp, weekIdx, wkSel, wkBar, today, nextMonday, describe, load, byId, save, del, list: () => LIB || [], kc, editor, esc };
})();
