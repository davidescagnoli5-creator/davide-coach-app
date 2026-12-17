/* Riscaldamento delle giornate di allenamento (richiesta Davide 12/12).
   Il coach lo scrive nell'editor della scheda: uguale per tutti gli allenamenti del mesociclo oppure diverso per giornata,
   e volendo diverso in un singolo microciclo. Il cliente lo vede in cima all'allenamento del giorno.
   Dati: workouts.cycle.warm = { scope: 'same'|'day', items: [{ t, d, n, ex }], note, micro: { "k": { items, note } } }
   (colonna cycle jsonb già presente, step 30/40: nessun SQL nuovo). cycle.meso resta il segnale di periodizzazione, warm non lo tocca.
   API: WARM.get(w, k) · has(w) · editorHtml(W, tv, ctx) · bindEditor(bx, W, ctx) · syncEditor(bx, W, ctx) · forNew(cyc, ses)
        clientHtml(w, k, exById) · bindClient(el, w, k, onVideo) · treeTxt(w, k) · propagate(sb, w, WK) */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const PRESETS = [
    { id: 'gen', name: 'Generale (8-10 min)', items: [{ t: 'Cyclette o camminata veloce', d: '5 min', n: 'ritmo che ti lascia parlare' }, { t: 'Mobilità articolare (caviglie, anche, spalle)', d: '2 giri', n: '10 ripetizioni per movimento' }, { t: 'Jumping jack', d: '2 × 20', n: '' }] },
    { id: 'up', name: 'Parte superiore', items: [{ t: 'Vogatore o cyclette', d: '5 min', n: '' }, { t: 'Rotazioni delle braccia e circonduzioni spalle', d: '2 × 10', n: 'avanti e indietro' }, { t: 'Band pull-apart con elastico', d: '2 × 15', n: '' }, { t: 'Rotazioni esterne con elastico', d: '2 × 12', n: 'per lato' }, { t: 'Serie di avvicinamento sul primo esercizio', d: '2-3 serie', n: '50% e 75% del carico di lavoro, poche ripetizioni' }] },
    { id: 'low', name: 'Parte inferiore', items: [{ t: 'Cyclette', d: '5 min', n: '' }, { t: 'Mobilità caviglie al muro', d: '2 × 10', n: 'per lato' }, { t: 'Ponte glutei', d: '2 × 15', n: 'pausa di 1 s in alto' }, { t: 'Squat a corpo libero', d: '2 × 10', n: 'lento in discesa' }, { t: 'Affondi camminati', d: '1 × 10', n: 'per gamba' }, { t: 'Serie di avvicinamento sul primo esercizio', d: '2-3 serie', n: '50% e 75% del carico di lavoro' }] },
    { id: 'run', name: 'Corsa / condizionamento', items: [{ t: 'Corsa leggera', d: '8 min', n: '' }, { t: 'Skip, calciata dietro, passo laterale', d: '2 × 20 m', n: '' }, { t: 'Allunghi progressivi', d: '3 × 60 m', n: 'fino all\'80% della velocità' }] }
  ];
  const empty = x => !x || (!(x.items || []).length && !String(x.note || '').trim());
  const warmOf = w => (w && w.cycle && w.cycle.warm) || null;
  // riscaldamento valido per il microciclo k (0 = primo): quello del microciclo, se il coach lo ha cambiato, altrimenti quello base
  function get(w, k) { const wm = warmOf(w); if (!wm) return null; const m = wm.micro && wm.micro[String(k | 0)]; const x = m && !empty(m) ? m : wm; return empty(x) ? null : { items: x.items || [], note: x.note || '', micro: x !== wm }; }
  const has = w => { const wm = warmOf(w); return !!wm && (!empty(wm) || Object.values(wm.micro || {}).some(m => !empty(m))); };
  // nuova scheda nello stesso mesociclo: porta il riscaldamento solo se è «uguale per tutti»
  function forNew(cyc, ses) { const c = { ...cyc, ses }; if (c.warm && c.warm.scope !== 'same') delete c.warm; return c; }
  const ensure = W => { W.cycle = W.cycle || {}; const wm = W.cycle.warm = W.cycle.warm || {}; wm.items = wm.items || []; wm.note = wm.note || ''; wm.scope = wm.scope || 'day'; wm.micro = wm.micro || {}; return wm; };
  // se il riscaldamento è vuoto lo togli, e se cycle resta vuoto torna null come prima
  function tidy(W) { const c = W.cycle; if (!c || !c.warm) return; const wm = c.warm; Object.keys(wm.micro || {}).forEach(k => { if (empty(wm.micro[k]) && !wm.micro[k].on) delete wm.micro[k]; }); if (empty(wm) && !Object.keys(wm.micro || {}).length) delete c.warm; if (!Object.keys(c).length) W.cycle = null; }
  const tgt = (W, tv) => { const wm = ensure(W); const m = wm.micro[String(tv)]; return m && m.on ? m : wm; };

  /* scelta automatica del riscaldamento (generica per tutti i coach, ognuno con i propri riscaldamenti):
     zona del corpo (upper / lower / total) dal nome della giornata o dai muscoli degli esercizi,
     luogo (palestra / casa / casa a corpo libero) da parole nel nome, nella nota o nelle altre schede del cliente, altrimenti dall'attrezzatura */
  const RX = {
    up: /spall|dors|pett|tric|bici|avambr|polso|torace|braccia|trapez|deltoid/i,
    lo: /quad|glut|isch|femor|polp|calv|abdut|addut|gamb|anca|piede|cavigl|leg/i,
    nUp: /\b(upper|parte (alta|superiore|sopra)|sopra|superiore|push|pull|spinta|tirata|petto|dorso|schiena|braccia|spalle)\b/i,
    nLo: /\b(lower|parte (bassa|inferiore|sotto)|inferiore|gambe|legs?|glutei|quadricipiti|femorali)\b/i,
    nTo: /\b(total|full|tutto il corpo|completo|fullbody|totalbody)\b/i,
    home: /\b(home|casa|casalingo|a domicilio|corpo libero|elastic[oi]|outdoor|parco)\b/i,
    gym: /\b(palestra|sala pesi|gym|bilanciere|macchin)/i,
    eqGym: /macch|cav[io]|bilanc|landmine|t-bar|cardio machine|lat machine|smith|leg press|pulley|pectoral|chest press|leg curl|leg extension|hack|multipower|panca scott/i,
    eqHome: /elastic|manubri|kettlebell|sliders|suspension|trx|step|box|foam|bastone|zavorr|cavigliere/i
  };
  function classify(W, exById, extra) {
    const its = (W && W.items) || [], txt = [W && W.name, W && W.note, W && W.cycle && W.cycle.meso && W.cycle.meso.name].filter(Boolean).join(' ');
    let area = RX.nTo.test(W && W.name || '') ? 'total' : RX.nUp.test(W && W.name || '') && !RX.nLo.test(W && W.name || '') ? 'upper' : RX.nLo.test(W && W.name || '') && !RX.nUp.test(W && W.name || '') ? 'lower' : '', why = area ? 'dal nome' : '';
    let u = 0, l = 0, g = 0, h = 0, cl = 0, eqAny = 0;
    its.forEach(i => { const e = exById(i.ex) || {}, m = String(e.muscle || ''), q = String(e.equipment || '') + ' ' + String(e.name || '');
      if (RX.up.test(m)) u++; else if (RX.lo.test(m)) l++;
      if (RX.eqGym.test(q)) g++; else if (RX.eqHome.test(q)) h++;
      if (/corpo libero/i.test(e.equipment || '')) cl++; else if (String(e.equipment || '').trim()) eqAny++; });
    if (!area) { const s = u + l; area = !s ? 'total' : u / s >= .6 ? 'upper' : u / s <= .4 ? 'lower' : 'total'; why = s ? 'dai muscoli degli esercizi' : ''; }
    let place = RX.home.test(txt) ? 'home' : RX.gym.test(txt) ? 'gym' : '', pw = place ? 'dal nome o dalla nota' : '';
    if (!place && extra) { const hh = RX.home.test(extra), gg = RX.gym.test(extra); if (hh !== gg) { place = hh ? 'home' : 'gym'; pw = 'dalle altre schede del cliente'; } }
    if (!place && its.length) { place = !g && ((h >= 2 && h / its.length >= .3) || cl / its.length >= .5) ? 'home' : 'gym'; pw = "dall'attrezzatura"; }
    if (!place) place = 'gym';
    if (place === 'home' && !eqAny && !its.some(i => RX.eqHome.test(String((exById(i.ex) || {}).name || '')))) place = 'bw';
    return { area, place, why: [why, pw].filter(Boolean).join(', ') };
  }
  // il riscaldamento del coach più adatto: stessa zona e stesso luogo; poi «casa e palestra»; casa ↔ corpo libero; poi total body
  function best(list, c) {
    const sc = t => { const a = t.area === c.area ? 10 : t.area === 'total' ? 3 : c.area === 'total' ? 1 : 0; if (!a) return 0;
      const p = t.place === c.place ? 4 : t.place === 'any' || !t.place ? 3 : (t.place === 'bw' && c.place === 'home') || (t.place === 'home' && c.place === 'bw') ? 2 : 0; return a + p; };
    let b = null, bs = 0; (list || []).forEach(t => { const s = sc(t); if (s > bs) { b = t; bs = s; } });
    return b;
  }

  /* ---------- i riscaldamenti del coach (modelli in workout_templates con data.warm = { area, place }) ----------
     Ognuno vede solo i propri (pro_id = il coach collegato, RLS «modelli allenamento: coach»). */
  const AREA = { upper: 'Upper', lower: 'Lower', total: 'Total body' }, PLACE = { gym: 'palestra', home: 'casa', bw: 'casa a corpo libero', any: 'casa e palestra' };
  let MINE = null, mineP = null; const exNames = {};
  const fmtD = i => { const r = String(i.reps ?? '').trim(), t = String(i.time ?? '').trim(), n = +i.sets || 1; const v = r || t; return v ? (n > 1 ? n + ' × ' + v : v) : n > 1 ? n + ' serie' : ''; };
  function toWarm(t) { const d = t.data || {}, w = d.warm || {};
    const items = Array.isArray(w.items) && w.items.length ? clone(w.items) : (d.items || []).map(i => ({ t: exNames[i.ex] || 'Esercizio', d: fmtD(i), n: [i.note, +i.rest ? 'recupero ' + i.rest + ' s' : ''].filter(Boolean).join(' · '), ex: i.ex }));
    return { id: t.id, name: t.name, area: w.area || 'total', place: w.place || 'any', items, note: w.note || d.note || '' }; }
  function loadMine(force) {
    const D = window.DC; if (!D || !D.sb || !D.me) return Promise.resolve([]);
    if (mineP && !force) return mineP;
    mineP = (async () => { const r = await D.sb.from('workout_templates').select('id,name,data').eq('pro_id', D.me.id).not('data->warm', 'is', null).order('name');
      const T = (r.data || []).filter(t => t.data && t.data.warm);
      const ids = [...new Set(T.flatMap(t => (t.data.items || []).map(i => +i.ex)).filter(x => x && !exNames[x]))];
      for (let i = 0; i < ids.length; i += 300) { const e = await D.sb.from('exercises').select('id,name').in('id', ids.slice(i, i + 300)); (e.data || []).forEach(x => { exNames[x.id] = x.name; }); }
      MINE = T.map(toWarm); return MINE; })().catch(() => { MINE = MINE || []; return MINE; });
    return mineP;
  }
  addEventListener('dc-auth', () => { const D = window.DC; if (D && D.prof && D.prof.role !== 'client') { mineP = null; loadMine(); } });
  const autoPref = () => { try { return localStorage.getItem('wuAuto') !== '0'; } catch (e) { return true; } };
  const tagOf = t => (AREA[t.area] || t.area) + ' · ' + (PLACE[t.place] || t.place);
  // scelta per la scheda W (null se il coach non ha riscaldamenti salvati)
  function suggest(W, ctx) { if (!MINE || !MINE.length || !(W.items || []).length) return null; const c = classify(W, id => (ctx.ex && ctx.ex(id)) || {}, ctx.sibs ? ctx.sibs() : ''); const t = best(MINE, c); return t ? { t, c } : null; }
  const fill = (W, t, auto) => { const wm = ensure(W); wm.items = clone(t.items); wm.note = t.note || ''; wm.src = t.id; if (auto) wm.auto = { id: t.id, area: auto.area, place: auto.place }; else delete wm.auto; };
  // nuova scheda: inserisce da solo il riscaldamento adatto e lo aggiorna se cambiano gli esercizi, finché il coach non lo tocca
  function autoFill(W, ctx) {
    if (W._wuNoAuto || !autoPref() || !MINE || !MINE.length) return; const wm = warmOf(W);
    if (wm && !wm.auto && !empty(wm)) return; if (!wm && !(ctx.isNew && ctx.isNew())) return;
    const s = suggest(W, ctx); if (!s) return; if (wm && wm.auto && wm.auto.id === s.t.id) return;
    fill(W, s.t, s.c);
  }

  /* ---------- editor del coach (dentro la scheda) ---------- */
  // ctx: { tv(), others(): schede dello stesso mesociclo, exName(id), allWK(): schede del cliente }
  function editorHtml(W, ctx) {
    if (!MINE) loadMine().then(L => { if (L.length && ctx.refresh) ctx.refresh(); });
    autoFill(W, ctx);
    const tv = ctx.tv(), wm = warmOf(W) || {}, mm = wm.micro && wm.micro[String(tv)], onM = !!(mm && mm.on), cur = onM ? mm : wm, its = cur.items || [];
    const oth = ctx.others(), multi = W.weeks > 1, nTot = (wm.items || []).length;
    const open = ctx.isOpen();
    return `<details class="wuBox" ${open ? 'open' : ''} data-noic><summary title="Tocca per espandere o ridurre il riscaldamento" aria-label="Riscaldamento: tocca per espandere o ridurre"><span class="wuF" aria-hidden="true">🔥</span><span class="g"><b>Riscaldamento</b><small>${nTot || onM ? `${(onM ? its : wm.items).length} voci${wm.scope === 'same' && oth.length ? ' · uguale per tutti gli allenamenti del mesociclo' : oth.length ? ' · solo questa giornata' : ''}${Object.values(wm.micro || {}).some(m => m.on) ? ' · cambia in alcuni microcicli' : ''}${wm.auto ? ' · scelto in automatico' : ''}` : 'Nessun riscaldamento: tocca per crearlo'}</small></span><span class="ch">▾</span></summary><div class="in">
      ${mineHtml(W, ctx, wm, its)}
      ${oth.length ? `<div class="wuSc" role="radiogroup" aria-label="A quali giornate vale"><label><input type="radio" name="wuSc" value="same" ${wm.scope === 'same' ? 'checked' : ''}><span>Uguale per tutti gli allenamenti del mesociclo <small>(${oth.length + 1} giornate: ${esc([W.name || 'questa', ...oth.map(x => x.name)].slice(0, 4).join(', '))}${oth.length > 3 ? '…' : ''})</small></span></label><label><input type="radio" name="wuSc" value="day" ${wm.scope !== 'same' ? 'checked' : ''}><span>Diverso per giornata: vale solo per «${esc(W.name || 'questo allenamento')}»</span></label></div>` : ''}
      ${multi ? `<label class="wuMi"><input type="checkbox" id="wuMi" ${onM ? 'checked' : ''}><span>Diverso nel microciclo ${tv + 1} <small>(negli altri microcicli resta quello base${W.items.length ? '; cambi microciclo con le frecce sopra gli esercizi' : ''})</small></span></label>${multi && !W.items.length ? `<div class="wuTv">${[...Array(W.weeks).keys()].map(k => `<button type="button" class="chip ${k === tv ? 'on' : ''}" data-tvk="${k}">Micro ${k + 1}${wm.micro && wm.micro[k] && wm.micro[k].on ? ' 🔥' : ''}</button>`).join('')}</div>` : ''}` : ''}
      <div class="wuL">${its.map((x, i) => `<div class="wuR" data-wi="${i}">${x.ex ? `<button type="button" class="chip wuV" data-wuv="${x.ex}" title="Guarda il video" aria-label="Guarda il video">▶</button>` : '<span class="wuN">' + (i + 1) + '</span>'}<input data-wf="t" value="${esc(x.t)}" placeholder="Movimento, es. Cyclette" aria-label="Movimento"><input data-wf="d" class="wuD" value="${esc(x.d)}" placeholder="5 min / 2 × 10" aria-label="Durata o serie"><input data-wf="n" value="${esc(x.n)}" placeholder="Nota (facoltativa)" aria-label="Nota"><button type="button" class="chip" data-wup="${i}" title="Su" aria-label="Su">↑</button><button type="button" class="chip" data-wdn="${i}" title="Giù" aria-label="Giù">↓</button><button type="button" class="tr-x" data-wrm="${i}" aria-label="Togli">×</button></div>`).join('') || '<p class="note">Aggiungi i movimenti: voce libera, esercizio della libreria (con video) o un modello pronto.</p>'}</div>
      <label class="full">Nota sul riscaldamento<input id="wuNo" value="${esc(cur.note || '')}" placeholder="es. tempo totale 10 minuti, senza fiatone"></label>
      <div class="tr-row wuAct"><button type="button" class="chip" data-wua="free">+ Voce libera</button><button type="button" class="chip" data-wua="ex">+ Esercizio dalla libreria</button><select id="wuPr" aria-label="Modello pronto"><option value="">Modello pronto…</option>${PRESETS.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>${ctx.allWK().length ? `<select id="wuCp" aria-label="Copia da un altro allenamento"><option value="">Copia da un altro allenamento…</option>${ctx.allWK().map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : ''}${its.length ? '<button type="button" class="chip" data-wua="clr">Svuota</button>' : ''}${its.length && window.DC && window.DC.me ? '<button type="button" class="chip" data-wua="mine" title="Lo salvi con zona del corpo e luogo: verrà proposto da solo nelle nuove schede dello stesso tipo">Salva tra i miei riscaldamenti</button>' : ''}</div>
    </div></details>`;
  }

  function mineHtml(W, ctx, wm, its) {
    if (!MINE || !MINE.length) return '';
    const s = suggest(W, ctx), cur = wm.src && MINE.find(t => t.id === wm.src);
    const info = wm.auto && cur ? `<p class="wuAu">Inserito in automatico: <b>${esc(cur.name)}</b> <small>(${esc(tagOf(cur))}${s && s.c.why ? '; tipo di allenamento letto ' + esc(s.c.why) : ''}). Se cambi gli esercizi si aggiorna da solo finché non lo modifichi.</small></p>`
      : !its.length && s ? `<p class="wuAu">Suggerito per questo allenamento: <b>${esc(s.t.name)}</b> <small>(${esc(AREA[s.c.area])} · ${esc(PLACE[s.c.place])}${s.c.why ? ', letto ' + esc(s.c.why) : ''})</small> <button type="button" class="chip on" data-wua="sug">Inserisci</button></p>` : '';
    return `${info}<div class="tr-row wuAct"><select id="wuMine" aria-label="I tuoi riscaldamenti"><option value="">I tuoi riscaldamenti (${MINE.length})…</option>${MINE.map(t => `<option value="${t.id}" ${cur && cur.id === t.id ? 'selected' : ''}>${esc(t.name)}${t.name.toLowerCase().includes(PLACE[t.place]) ? '' : ' · ' + esc(tagOf(t))}</option>`).join('')}</select>
      <label class="wuMi wuAo"><input type="checkbox" id="wuAo" ${autoPref() ? 'checked' : ''}><span>Inserisci da solo quello adatto nelle nuove schede <small>(upper, lower o total body; casa o palestra)</small></span></label></div>`;
  }
  // salva il riscaldamento di questa scheda tra i propri, con zona e luogo (vale per ogni coach)
  function saveMine(W, ctx) {
    const wm = warmOf(W), D = window.DC; if (!wm || !(wm.items || []).length || !D) return;
    const c = suggest(W, ctx) || { c: classify(W, id => (ctx.ex && ctx.ex(id)) || {}, '') };
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Salva tra i tuoi riscaldamenti" style="max-width:420px"><h3 style="margin-top:0">Salva tra i tuoi riscaldamenti</h3>
      <label class="note">Nome<input data-f="n" maxlength="120" value="${esc('Riscaldamento ' + AREA[c.c.area] + ' · ' + PLACE[c.c.place])}"></label>
      <label class="note">Per allenamenti<select data-f="a">${Object.entries(AREA).map(([k, v]) => `<option value="${k}" ${k === c.c.area ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="note">Dove<select data-f="p">${Object.entries(PLACE).map(([k, v]) => `<option value="${k}" ${k === c.c.place ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <p class="note">Lo trovi in «I tuoi riscaldamenti» e viene scelto da solo per le nuove schede dello stesso tipo.</p>
      <div class="caA"><button class="btn" data-x="ok">Salva</button><button class="btn ghost" data-x="no">Annulla</button></div></div>`;
    document.body.appendChild(o); const f = k => o.querySelector(`[data-f="${k}"]`);
    o.onclick = async e => { if (e.target === o || e.target.dataset.x === 'no') return o.remove(); if (e.target.dataset.x !== 'ok') return;
      const its = clone(wm.items).map(x => { delete x._new; return x; });
      const items = its.filter(x => x.ex).map(x => ({ ex: x.ex, sets: 1, reps: x.d || '', rest: 0, note: x.n || '', load: '', rpe: '', step: 0, prog: null, pm: ['load', 'rpe'], weeks: [{ man: true, sets: 1, reps: x.d || '', rest: 0, load: '', rpe: '', deload: false }] }));
      const r = await D.sb.from('workout_templates').insert({ pro_id: D.me.id, kind: 'workout', name: f('n').value.trim() || 'Riscaldamento', folder: 'Riscaldamenti', src: 'warm', data: { items, note: wm.note || '', warm: { area: f('a').value, place: f('p').value, items: its, note: wm.note || '' } } }).select('id').single();
      if (r.error) return ctx.toast('Non salvato: ' + r.error.message); o.remove(); await loadMine(true); ctx.toast('Salvato tra i tuoi riscaldamenti'); if (ctx.refresh) ctx.refresh(); };
  }
  // legge i campi del pannello in W (da chiamare nel sync dell'editor)
  function syncEditor(bx, W, ctx) {
    const box = bx.querySelector('.wuBox'); if (!box) return;
    const r = box.querySelector('input[name=wuSc]:checked'); const tv = ctx.tv();
    const rows = [...box.querySelectorAll('.wuR')]; const no = box.querySelector('#wuNo');
    if (!rows.length && !(no && no.value.trim()) && !warmOf(W) && !(r && r.value === 'same')) return;
    const wm = ensure(W); if (r) wm.scope = r.value; const t = tgt(W, tv);
    rows.forEach(el => { const x = t.items[+el.dataset.wi]; if (!x) return; el.querySelectorAll('[data-wf]').forEach(f => { x[f.dataset.wf] = f.value.trim(); }); });
    t.items = t.items.filter(x => x.t || x.d || x.n || x.ex);
    if (no) t.note = no.value.trim();
    tidy(W);
  }
  // ctx in più: redraw(), label(txt), pick(onPick) per la libreria, exName(id), video(id)
  function bindEditor(bx, W, ctx) {
    const box = bx.querySelector('.wuBox'); if (!box) return;
    box.addEventListener('toggle', () => ctx.setOpen(box.open));
    const manual = () => { W._wuNoAuto = true; const wm = warmOf(W); if (wm) delete wm.auto; };
    const act = (label, fn) => { syncEditor(bx, W, ctx); ctx.label(label); manual(); fn(); tidy(W); ctx.redraw(); };
    box.querySelectorAll('input[name=wuSc]').forEach(x => x.onchange = () => act('Riscaldamento: a quali giornate vale', () => { ensure(W).scope = x.value; }));
    const mi = box.querySelector('#wuMi'); if (mi) mi.onchange = () => act('Riscaldamento del microciclo', () => { const wm = ensure(W), k = String(ctx.tv()); if (mi.checked) { wm.micro[k] = wm.micro[k] && (wm.micro[k].items || []).length ? { ...wm.micro[k], on: true } : { on: true, items: clone(wm.items), note: wm.note }; } else delete wm.micro[k]; });
    box.addEventListener('click', e => { const t = e.target;
      const v = t.closest('[data-wuv]'); if (v) { e.stopPropagation(); return ctx.video(+v.dataset.wuv); }
      const a = t.closest('[data-wua]'); if (a) { const k = a.dataset.wua;
        if (k === 'free') return act('Riscaldamento: nuova voce', () => { tgt(W, ctx.tv()).items.push({ t: '', d: '', n: '', _new: 1 }); });
        if (k === 'sug') { const g = suggest(W, ctx); if (g) act('Riscaldamento: «' + g.t.name + '»', () => fill(W, g.t, null)); return; }
        if (k === 'mine') { syncEditor(bx, W, ctx); return saveMine(W, ctx); }
        if (k === 'clr') return act('Riscaldamento svuotato', () => { const x = tgt(W, ctx.tv()); x.items = []; x.note = ''; });
        if (k === 'ex') { syncEditor(bx, W, ctx); return ctx.pick(id => { ctx.label('Riscaldamento: esercizio'); tgt(W, ctx.tv()).items.push({ t: ctx.exName(id), d: '', n: '', ex: id }); }); }
        return; }
      const i = t.dataset.wrm ?? t.dataset.wup ?? t.dataset.wdn; if (i == null) return;
      act('Riscaldamento: ' + (t.dataset.wrm != null ? 'togli voce' : 'sposta voce'), () => { const L = tgt(W, ctx.tv()).items, n = +i;
        if (t.dataset.wrm != null) L.splice(n, 1); else { const m = t.dataset.wup != null ? n - 1 : n + 1; if (m >= 0 && m < L.length) [L[n], L[m]] = [L[m], L[n]]; } }); });
    const pr = box.querySelector('#wuPr'); if (pr) pr.onchange = () => { const p = PRESETS.find(x => x.id === pr.value); if (!p) return; act('Riscaldamento: modello «' + p.name + '»', () => { const x = tgt(W, ctx.tv()); x.items = x.items.concat(clone(p.items)); }); };
    const cp = box.querySelector('#wuCp'); if (cp) cp.onchange = () => { const src = ctx.allWK().find(x => x.id === +cp.value); if (!src) return; const g = get(src, ctx.tv()) || get(src, 0); if (!g) { ctx.toast('«' + src.name + '» non ha un riscaldamento'); cp.value = ''; return; } act('Riscaldamento copiato da «' + src.name + '»', () => { const x = tgt(W, ctx.tv()); x.items = clone(g.items); x.note = g.note; }); };
    box.addEventListener('change', e => { if (e.target.matches('[data-wf], #wuNo')) { manual(); ctx.label('Riscaldamento'); ctx.changed(); } });
    const mn = box.querySelector('#wuMine'); if (mn) mn.onchange = () => { const t = (MINE || []).find(x => x.id === +mn.value); if (t) act('Riscaldamento: «' + t.name + '»', () => fill(W, t, null)); };
    const ao = box.querySelector('#wuAo'); if (ao) ao.onchange = () => { try { localStorage.setItem('wuAuto', ao.checked ? '1' : '0'); } catch (e) {} if (ao.checked) delete W._wuNoAuto; ctx.redraw(); };
    const nw = box.querySelector('.wuR:last-child [data-wf=t]'); if (nw && !nw.value) nw.focus();
  }
  // dopo il salvataggio: «uguale per tutti» → stesso riscaldamento nelle altre giornate del mesociclo
  async function propagate(sb, w, others) {
    const wm = warmOf(w); if (!wm || wm.scope !== 'same' || !others.length) return 0; let n = 0;
    for (const x of others) { const c = { ...(x.cycle || {}), warm: clone(wm) }; const r = await sb.from('workouts').update({ cycle: c }).eq('id', x.id).select().single(); if (r.error) throw r.error; Object.assign(x, r.data || { cycle: c }); n++; }
    return n;
  }

  /* ---------- vista del cliente ---------- */
  const doneKey = (w, k) => 'wuDone:' + w.id + ':' + k + ':' + new Date().toISOString().slice(0, 10);
  const doneGet = (w, k) => { try { return JSON.parse(localStorage.getItem(doneKey(w, k)) || '[]'); } catch (e) { return []; } };
  function clientHtml(w, k, exById) {
    const g = get(w, k); if (!g) return '';
    const dn = doneGet(w, k), all = g.items.length && g.items.every((_, i) => dn.includes(i));
    let fold = true; try { fold = localStorage.getItem('wuFold:' + w.id) !== '0'; } catch (e) {} // ridotto a icona di default (Davide 17/12), stato ricordato
    return `<details class="wuCl${all ? ' ok' : ''}" ${fold ? '' : 'open'} data-noic><summary title="Tocca per espandere o ridurre il riscaldamento" aria-label="Riscaldamento: tocca per espandere o ridurre"><span class="wuF" aria-hidden="true">🔥</span><span class="g"><b>Riscaldamento${all ? ' ✓' : ''}</b><small>${g.items.length} ${g.items.length === 1 ? 'movimento' : 'movimenti'}${g.micro ? ' · specifico di questa settimana' : ''} · prima degli esercizi</small></span><span class="ch">▾</span></summary>
      ${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}<ol>${g.items.map((x, i) => { const ex = x.ex && exById ? exById(x.ex) : null; const im = ex && window.EXLIB && EXLIB.thumb ? EXLIB.thumb(ex) : '';
        return `<li class="${dn.includes(i) ? 'on' : ''}"><button type="button" class="chk ${dn.includes(i) ? 'on' : ''}" data-wuc="${i}" aria-label="Fatto: ${esc(x.t)}"></button><span class="g"><b>${esc(x.t || (ex && ex.name) || 'Movimento')}</b>${x.d ? ` <span class="wuD">${esc(x.d)}</span>` : ''}${x.n ? `<small>${esc(x.n)}</small>` : ''}</span>${ex ? `<button type="button" class="wuV" data-wuv="${ex.id}" aria-label="Guarda il video di ${esc(ex.name)}">${im ? `<img src="${esc(im)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<i>▶</i></button>` : ''}</li>`; }).join('')}</ol></details>`;
  }
  function bindClient(el, w, k, onVideo) {
    const c = el.querySelector('.wuCl'); if (!c) return;
    c.addEventListener('toggle', () => { try { localStorage.setItem('wuFold:' + w.id, c.open ? '0' : '1'); } catch (e) {} });
    c.addEventListener('click', e => { const v = e.target.closest('[data-wuv]'); if (v) { e.preventDefault(); e.stopPropagation(); return onVideo && onVideo(+v.dataset.wuv); }
      const b = e.target.closest('[data-wuc]'); if (!b) return; e.stopPropagation(); const i = +b.dataset.wuc; let dn = doneGet(w, k); dn = dn.includes(i) ? dn.filter(x => x !== i) : dn.concat(i);
      try { localStorage.setItem(doneKey(w, k), JSON.stringify(dn)); } catch (er) {}
      b.classList.toggle('on', dn.includes(i)); b.closest('li').classList.toggle('on', dn.includes(i));
      const g = get(w, k), all = g && g.items.every((_, j) => dn.includes(j)); c.classList.toggle('ok', !!all); const h = c.querySelector('summary b'); if (h) h.textContent = 'Riscaldamento' + (all ? ' ✓' : ''); });
  }
  // riga nel programma a tendine
  function treeTxt(w, k) { const g = get(w, k); if (!g) return ''; const L = g.items.map(x => x.t).filter(Boolean); return '🔥 Riscaldamento: ' + (L.length ? L.slice(0, 4).join(', ') + (L.length > 4 ? '…' : '') : g.note); }

  const css = `.wuBox:not([open]),.wuCl:not([open]){margin:6px 0 8px}.wuBox:not([open])>summary,.wuCl:not([open])>summary{padding:7px 12px}.wuBox:not([open]) .wuF,.wuCl:not([open]) .wuF{font-size:17px}
.wuBox,.wuCl{border:1px solid var(--line,rgba(21,114,232,.18));border-radius:14px;background:var(--card,#fff);margin:10px 0 12px;box-shadow:0 1px 3px rgba(10,30,60,.06)}
.wuBox>summary,.wuCl>summary{list-style:none;display:flex;gap:10px;align-items:center;padding:11px 14px;cursor:pointer}.wuBox>summary::-webkit-details-marker,.wuCl>summary::-webkit-details-marker{display:none}
.wuBox summary .g,.wuCl summary .g{flex:1;display:flex;flex-direction:column;min-width:0}.wuBox summary small,.wuCl summary small{color:var(--mut,#5b6b80);font-size:12.5px}
.wuBox .ch,.wuCl .ch{transition:transform .2s}.wuBox[open] .ch,.wuCl[open] .ch{transform:rotate(180deg)}.wuF{font-size:20px}
.wuBox .in{padding:0 14px 12px;display:flex;flex-direction:column;gap:8px}.wuSc{display:flex;flex-direction:column;gap:6px;background:var(--ice,#eef5ff);border-radius:10px;padding:8px 10px}
.wuBox .wuSc label,.wuBox label.wuMi{display:flex!important;flex-direction:row;gap:8px;align-items:flex-start;font-weight:500;font-size:14px;margin:0;text-transform:none;letter-spacing:0}.wuBox .wuSc label>span,.wuBox label.wuMi>span{flex:1;min-width:0}.wuSc small,.wuMi small{color:var(--mut,#5b6b80);font-weight:400}
.wuBox .wuSc input,.wuBox .wuMi input{width:18px!important;height:18px;min-height:0!important;margin:2px 0 0!important;padding:0!important;flex:0 0 18px;display:inline-block!important;box-shadow:none}
.wuTv{display:flex;flex-wrap:wrap;gap:6px}.wuL{display:flex;flex-direction:column;gap:6px}
.wuR{display:grid;grid-template-columns:34px minmax(120px,2fr) minmax(70px,.8fr) minmax(100px,1.6fr) auto auto auto;gap:6px;align-items:center}.wuR input{margin:0;min-width:0}
.wuN{display:inline-flex;width:28px;height:28px;border-radius:50%;align-items:center;justify-content:center;background:var(--ice,#eef5ff);color:var(--blu,#1572e8);font-weight:600;font-size:13px}
@media (max-width:640px){.wuR{display:flex;flex-wrap:wrap;padding:8px;border-radius:10px;background:var(--ice,#eef5ff)}.wuR [data-wf=t]{flex:1 1 calc(100% - 44px)}.wuR [data-wf=d]{flex:1 1 90px}.wuR [data-wf=n]{flex:2 1 150px}.wuR .chip,.wuR .tr-x{flex:0 0 auto}.wuR .tr-x{margin-left:auto}}
.wuAct{flex-wrap:wrap;gap:6px}.wuAct select{width:auto;max-width:100%;margin:0}
.wuCl ol{list-style:none;margin:0;padding:0 14px 12px;display:flex;flex-direction:column;gap:6px}.wuCl>.note{margin:0 14px 8px}
.wuCl li{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:10px;background:var(--ice,#eef5ff)}.wuCl li.on{opacity:.65}.wuCl li.on b{text-decoration:line-through}
.wuCl li .g{flex:1;min-width:0;display:flex;flex-direction:column}.wuCl li small{color:var(--mut,#5b6b80)}.wuD{color:var(--blu,#1572e8);font-weight:600;font-size:13px}
.wuCl .chk{flex:0 0 auto}.wuCl.ok{border-color:var(--ok,#2e9e5b)}
.wuCl .wuV{position:relative;flex:0 0 auto;width:54px;height:40px;border-radius:8px;border:0;padding:0;overflow:hidden;background:var(--blk,#0b1220);color:#fff;cursor:pointer}.wuCl .wuV img{width:100%;height:100%;object-fit:cover}.wuCl .wuV i{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal;text-shadow:0 1px 3px #000}
.cyS small .wuT{display:block;color:var(--mut,#5b6b80)}
.wuAu{margin:0;padding:8px 10px;border-radius:10px;background:var(--ice,#eef5ff);font-size:14px}.wuAu small{color:var(--mut,#5b6b80)}.wuAu .chip{margin-left:6px}.wuBox label.wuAo{flex:1 1 260px}#wuMine{flex:1 1 240px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  window.WARM = { get, has, forNew, editorHtml, syncEditor, bindEditor, propagate, clientHtml, bindClient, treeTxt, PRESETS, classify, best, loadMine, suggest, mine: () => MINE };
})();
