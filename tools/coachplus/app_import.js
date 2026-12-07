// Import Coach Plus -> app (gira nella scheda dell'app con la sessione del coach). Legge il dump dall'IndexedDB 'cpx' dell'app.
(() => {
const st = window.__cpx = { phase: 'ready', log: [], n: {} };
const add = (k, v = 1) => st.n[k] = (st.n[k] || 0) + v;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const txt = v => v == null ? '' : typeof v === 'object' ? (v.it || v.en || Object.values(v).find(x => typeof x === 'string') || '') : String(v);
const strip = h => txt(h).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();
const num = v => { const m = String(v ?? '').replace(',', '.').match(/^\s*(\d+(?:\.\d+)?)\s*(kg)?\s*$/i); return m ? +m[1] : ''; };
const day = s => { s = String(s || ''); const m = s.match(/^(\d{4}-\d{2}-\d{2})/); if (m) return m[1]; const n = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return n ? `${n[3]}-${n[2]}-${n[1]}` : null; };
// i dati restano nella scheda di Coach Plus (window.opener) e si chiedono un pezzo alla volta
const CPO = 'https://coachplus.app'; let rq = 0; const pend = {};
addEventListener('message', e => { if (e.origin !== CPO || !e.data || !e.data.cpxr) return; const f = pend[e.data.id]; if (f) { delete pend[e.data.id]; f(e.data.v); } });
const rpc = (op, k) => new Promise((res, rej) => { if (!window.opener) return rej(new Error('scheda Coach Plus non collegata')); const id = ++rq; pend[id] = res; window.opener.postMessage({ cpxq: 1, id, op, k }, CPO); setTimeout(() => { if (pend[id]) { delete pend[id]; rej(new Error('nessuna risposta da Coach Plus per ' + k)); } }, 60000); });
const iget = k => rpc('get', k);
const ikeys = () => rpc('keys');
const MUS = { chest: 'Petto', back: 'Dorso', shoulders: 'Spalle', biceps: 'Bicipiti', triceps: 'Tricipiti', quadriceps: 'Quadricipiti', hamstrings: 'Femorali', glutes: 'Glutei', calves: 'Polpacci', abs: 'Addome', core: 'Core', forearms: 'Avambracci', traps: 'Trapezi', lats: 'Dorso', adductors: 'Adduttori', abductors: 'Abduttori', lower_back: 'Lombari', neck: 'Collo' };
let sb, me, EXM = new Map();

async function exId(e) {
  const ex = e.exercise || {}; const name = txt(e.name) || txt(ex.name); const k = norm(name); if (!k) return null;
  if (EXM.has(k)) return EXM.get(k);
  const mg = (ex.muscleGroups || []).map(m => MUS[m.muscle_group] || m.name).filter(Boolean);
  const row = { pro_id: me.id, name: name.slice(0, 200), muscle: mg[0] || null, notes: strip(ex.description || e.description).slice(0, 4000) || null, src: 'coachplus:' + (ex.id || e.exercise_id || k), tags: mg };
  const r = await sb.from('exercises').insert(row).select('id').single();
  if (r.error) { st.log.push('esercizio ' + name + ': ' + r.error.message); return null; }
  EXM.set(k, r.data.id); add('esercizi_nuovi'); return r.data.id;
}
const PMS = ['load', 'rpe'];
function itemBase(e) {
  const info = strip(e.info); const w = txt(e.weight); const loadN = num(w);
  const notes = [info, w && loadN === '' ? 'Carico: ' + w : '', e.key && (e.supersetPosition || e.multisetPosition) ? 'Superserie ' + e.key : ''].filter(Boolean).join(' · ');
  const it = { sets: +e.sets || 3, reps: String(e.reps || e.final_value || (e.type === 'time' ? (e.value || '') + ' s' : '') || '10'), rest: +e.restValue || 0, load: loadN, rpe: num(e.rpe), step: 0, note: notes.slice(0, 1000), prog: null, rir: txt(e.rir), tut: txt(e.tut), pct: '', time: e.type === 'time' ? String(e.value || e.final_value || '') : '', dist: '', hr: '', vel: '' };
  it.pm = PMS.concat(['rir', 'tut', 'time'].filter(k => it[k]));
  return it;
}
const wk = it => ({ sets: it.sets, reps: it.reps, load: it.load, rpe: it.rpe, rest: it.rest, deload: false, man: true });
// programma Coach Plus -> elenco di schede dell'app (una per seduta), con le settimane dentro gli esercizi
async function progToWorkouts(P) {
  const weeks = (P.weeks || []).slice().sort((a, b) => a.weekNumber - b.weekNumber); const W = Math.max(1, weeks.length);
  const slotsOf = w => { const out = []; (w.days || []).slice().sort((a, b) => a.dayNumber - b.dayNumber).forEach(d => (d.workouts || []).slice().sort((a, b) => a.position - b.position).forEach((x, i) => out.push({ key: d.dayNumber + ':' + i, d, x }))); return out; };
  const first = weeks.find(w => slotsOf(w).length); if (!first) return [];
  const res = [];
  for (const s of slotsOf(first)) {
    const exs = (s.x.exercises || []).slice().sort((a, b) => a.position - b.position);
    const items = [];
    for (let i = 0; i < exs.length; i++) {
      const e = exs[i]; const id = await exId(e); if (!id) continue;
      const it = Object.assign({ ex: id }, itemBase(e));
      it.weeks = weeks.map(w => { const o = slotsOf(w).find(z => z.key === s.key); const e2 = o && (o.x.exercises || []).slice().sort((a, b) => a.position - b.position)[i]; return wk(e2 && norm(txt(e2.name)) === norm(txt(e.name)) ? itemBase(e2) : it); });
      items.push(it);
    }
    res.push({ name: txt(s.x.name) || ('Giorno ' + s.d.dayNumber), items, weeks: W });
  }
  return res;
}
// piano alimentare Coach Plus -> formato dell'app
function food(c) { const a = c.aliment || {}; const nm = txt(c.custom_name) || txt(a.name) || ''; const q = c.quantity ? Math.round(c.quantity) + ' ' + (a.quantity_unit || 'g') : ''; return [nm, q, c.home_measure ? '(' + txt(c.home_measure) + ')' : ''].filter(Boolean).join(' '); }
function mealNote(m) {
  const lines = [];
  (m.mealComponents || []).forEach(mc => { const comps = mc.recipe ? [{ custom_name: txt(mc.recipe.name) || txt(mc.custom_name) }] : (mc.components || []); comps.forEach(c => { let l = '• ' + (c.aliment || c.quantity ? food(c) : txt(c.custom_name)); const alt = (c.alternatives || []).map(food).filter(Boolean); if (alt.length) l += ' — in alternativa: ' + alt.join(', '); lines.push(l); }); (mc.alternatives || []).forEach(a => lines.push('  oppure: ' + (a.components || [a]).map(food).join(', '))); });
  const d = strip(m.meal_description); return (d ? d + '\n' : '') + lines.join('\n');
}
function foodsOf(m) { const out = []; (m.mealComponents || []).forEach(mc => (mc.components || []).forEach(c => { const a = c.aliment || {}; const n = txt(c.custom_name) || txt(a.name); if (!n || !c.quantity) return; const u = String(a.quantity_unit || 'g').toLowerCase(); out.push(/^(g|gr|ml)$/.test(u) ? { n, g: Math.round(c.quantity) } : { n, q: +c.quantity, u }); })); return out; }
function mealPlan(MP) {
  const days = MP.days || []; const multi = days.length > 1; const d0 = days[0] || {};
  const meals = []; days.forEach(d => (d.meals || []).forEach(m => meals.push({ n: ((multi ? (txt(d.name) || 'Giorno') + ' · ' : '') + (txt(m.meal_title) || 'Pasto')).slice(0, 80), t: '', kcal: Math.round(m.calories || 0), p: Math.round(m.protein_tot || 0), c: Math.round(m.carbs_tot || 0), f: Math.round(m.lipids_tot || 0), note: mealNote(m).slice(0, 3000), foods: foodsOf(m) })));
  const kcal = Math.round(d0.target_calories || MP.avg_target_calories || MP.calories || 0);
  return { src: 'coachplus', name: txt(MP.title).slice(0, 200), kcal, p: Math.round(d0.target_protein || MP.avg_target_protein || MP.protein_tot || 0), c: Math.round(d0.target_carbs || MP.avg_target_carbs || MP.carbs_tot || 0), f: Math.round(d0.target_lipids || MP.avg_target_lipids || MP.lipids_tot || 0), meals, note: (multi ? 'Giornate: ' + days.map(d => txt(d.name) + (d.target_calories ? ' (' + Math.round(d.target_calories) + ' kcal)' : '')).join(', ') + '. ' : '') + days.map(d => strip(d.description)).filter(Boolean).join('\n') };
}
const suppPlan = S => ({ src: 'coachplus', name: txt(S.title), note: strip(S.note), nweeks: 1, items: (S.supplementItems || S.items || []).map(i => ({ name: txt(i.name), dose: txt(i.dosage), timing: txt(i.timings), why: i.link ? 'Link: ' + i.link : '' })) });
// questionari
const QT = { multiple: 'choice', checkboxes: 'multi', checkbox: 'yesno', text: 'long', rating: 'scale', number: 'number', metric: 'number', progress: 'long', files: 'long' };
function questions(qs) { return (qs || []).map((q, i) => ({ id: 'q' + (i + 1), t: QT[q.type] || 'long', q: (txt(q.question) || '?') + (q.type === 'metric' && q.subType ? ' (' + q.subType + ')' : '') + (q.type === 'files' ? ' (allega in chat)' : ''), opts: (q.answers || []).map(a => txt(a.answer)).filter(Boolean), req: !!q.required })); }
function answerVal(q, t) { const a = q.answer; const xs = (q.answers || []).map(x => txt(x.answer ?? x)).filter(Boolean); if (t === 'multi') return xs.length ? xs : a ? [txt(a)] : []; let v = a == null ? (xs[0] || '') : typeof a === 'object' ? (txt(a) || JSON.stringify(a)) : a; if (t === 'scale' || t === 'number') { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? String(v) : n; } if (t === 'yesno') return /^(1|true|si|sì|yes)$/i.test(String(v)) ? 'Sì' : v === '' ? '' : 'No'; return String(v); }
// misure
const HK = { weight: 'weight', body_fat: 'fat', fat_mass_percentage: 'fat', body_fat_percentage: 'fat', fat_mass: 'fat', lean_mass: 'lean', muscle_mass: 'muscle', total_body_water: 'water', water: 'water', visceral_fat: 'visceral', steps: 'steps', bmr: 'bmr' };

async function client(cid, C, P2, M2) {
  const pr = ((C['home/profile'] || {}).profile) || ((C.detail || {}).client) || {};
  const email = pr.email; if (!email) { st.log.push('cliente ' + cid + ' senza email'); return; }
  const types = (pr.user_client_types || []).map(t => txt(t.name || (t.client_type && t.client_type.name) || t.title)).filter(Boolean);
  const info = { cp_id: cid, cp_eta: pr.age || null, cp_altezza: pr.height || null, cp_peso: pr.weight || null, cp_bmr: pr.bmr || null, cp_tdee: pr.tdee || null };
  const an = C.anamnesis && C.anamnesis.anamnesis; if (an) info.cp_anamnesi = an;
  // programmi
  const workouts = []; let pos = 0;
  const progs = ((C['home/assigned-programs'] || {}).programs || []).slice().sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
  for (const ap of progs) {
    const P = (await iget('P:' + ap.id)) || {}; const prog = P.program; if (!prog) { st.log.push('programma ' + ap.id + ' non scaricato'); continue; }
    const ws = await progToWorkouts(prog); const old = ap.is_expired || /expired|complet|ended/i.test(ap.status || '');
    ws.forEach(w => workouts.push({ name: (ap.name || prog.name) + ' · ' + w.name, note: (strip(ap.message) || strip(prog.description)).slice(0, 3000), items: w.items, weeks: w.weeks, start_date: day(ap.startDate), archived: !!old, pos: pos++ }));
  }
  // piano alimentare: il più recente
  const mps = ((C['home/meal-plans'] || {}).mealPlans || []); let meal_plan = null;
  for (const m of mps) { const d = await iget('M:' + m.id); if (d && d.mealPlan) { meal_plan = mealPlan(d.mealPlan); meal_plan.cp_history = mps.map(x => txt(x.title)); break; } }
  const sps = ((C['home/supplements'] || {}).supplements || []); let supp_plan = null;
  if (sps.length) { const d = (await iget('S:' + sps[0].id)) || {}; const S = (d.data && (d.data.supplement || d.data)) || d.supplement; supp_plan = S ? suppPlan(S) : null; }
  if (supp_plan && sps.length > 1) supp_plan.note = (supp_plan.note ? supp_plan.note + '\n' : '') + 'Protocolli precedenti: ' + sps.slice(1).map(s => txt(s.title)).join(', ');
  // misure
  const H = {};
  Object.values(C.mh || {}).forEach(m => { if (!m || !m.metric) return; const key = m.metric.key; (m.values || []).forEach(v => { const d = day(v.x); if (!d || v.y == null) return; const o = H[d] = H[d] || {}; const hk = HK[key]; if (hk) o[hk] = +v.y; else if (key !== 'height') { o.circ = o.circ || {}; o.circ[key] = +v.y; } }); });
  const health = Object.entries(H).map(([d, data]) => ({ day: d, data: Object.assign(data, { fromCP: true }) }));
  // obiettivi
  const goals = ((C.goals || {}).goals || []).map(g => ({ title: txt(g.title || g.name || g.description).slice(0, 200) || 'Obiettivo', target: txt(g.target || g.value || ''), due: day(g.deadline || g.due_date || g.end_date), done_at: g.completed_at || null }));
  // questionari compilati
  const forms = [];
  for (const a of (((C['surveys-overview'] || {}).completed) || [])) {
    const A = await iget('A:' + cid + ':' + a.id); const sa = A && A.surveyAnswer; if (!sa) continue;
    const qs = questions(sa.questions); const answers = {}; (sa.questions || []).forEach((q, i) => { answers['q' + (i + 1)] = answerVal(q, qs[i].t); });
    forms.push({ title: txt(sa.survey_title || a.survey_title), kind: a.survey_type === 'WELCOME' ? 'anamnesi' : 'check', questions: qs, answers, status: 'done', created_at: sa.created_at || a.created_at, done_at: sa.created_at || a.created_at });
  }
  const subs = (((C.subscriptions || {}).subscriptions) || []).map(s => ({ name: txt(s.name || s.title || (s.package && s.package.name) || 'Abbonamento Coach Plus'), price: s.price || s.amount || '', period: txt(s.period || s.interval || ''), status: /cancel|end|expired/i.test(s.status || '') ? 'ended' : 'active', start_date: day(s.start_date || s.created_at), end_date: day(s.end_date || s.ends_at), note: 'Da Coach Plus' }));
  const payload = { email, name: pr.name, ctype: types[0] || 'Generale', groups: types, active: !pr.isInactive, notes: '', info, workouts, meal_plan, supp_plan, health, goals, forms, subs };
  if (st.dry) { st.sample = st.sample || { cid, w: workouts.length, it: workouts.reduce((a, w) => a + w.items.length, 0), meal: !!meal_plan, supp: !!supp_plan, h: health.length, f: forms.length, g: goals.length, s: subs.length, types }; add('dry'); return; }
  const r = await sb.rpc('cp_import_client', { p: payload });
  if (r.error) { st.log.push('cliente ' + cid + ': ' + r.error.message); add('clienti_errori'); return; }
  add('clienti'); add('schede', workouts.length); add('questionari_cliente', forms.length); add('giorni_misure', health.length);
}

async function library() {
  // progressioni
  const PG = (await ikeys()).filter(k => k.startsWith('G:'));
  const old = await sb.from('progressions').select('id,name').eq('pro_id', me.id).eq('src', 'coachplus'); const have = new Set((old.data || []).map(x => x.name));
  for (const k of PG) { const g = ((await iget(k)) || {}).progression; if (!g || have.has(g.name)) continue;
    const its = (g.progressionItems || []).slice().sort((a, b) => a.week - b.week || a.order - b.order);
    const table = its.map(i => ({ w: i.week, sets: i.sets, reps: String(i.reps || i.final_value || ''), rest: i.restValue || '', load: num(i.weight), rpe: num(i.rpe), note: [txt(i.weight) && num(i.weight) === '' ? 'Carico: ' + txt(i.weight) : '', i.rir ? 'RIR ' + txt(i.rir) : '', txt(i.tut), strip(i.info)].filter(Boolean).join(' · ') }));
    const r = await sb.from('progressions').insert({ pro_id: me.id, kind: 'exercise', name: txt(g.name).slice(0, 120), rule: { table, reps_wave: table.map(t => t.reps).join(','), level: g.level_label || '' }, src: 'coachplus' });
    if (r.error) st.log.push('progressione ' + g.name + ': ' + r.error.message); else add('progressioni'); }
  // modelli programma e workout
  const oldT = await sb.from('workout_templates').select('name').eq('pro_id', me.id).eq('src', 'coachplus'); const haveT = new Set((oldT.data || []).map(x => x.name));
  for (const p of ((await iget('L:programs')) || []).filter(p => p.is_model)) { if (haveT.has(p.name)) continue; const P = ((await iget('P:' + p.id)) || {}).program; if (!P) { st.log.push('modello ' + p.name + ' non scaricato'); continue; }
    const ws = await progToWorkouts(P); const r = await sb.from('workout_templates').insert({ pro_id: me.id, kind: 'program', name: txt(p.name).slice(0, 200), folder: (p.folder_path_array || []).map(f => f.name || f).join(' / '), level: p.level_label || null, data: { weeks: (P.weeks || []).length || 1, note: strip(P.description).slice(0, 4000), typology: p.typology_label || '', workouts: ws }, src: 'coachplus' });
    if (r.error) st.log.push('modello ' + p.name + ': ' + r.error.message); else add('modelli_programma'); }
  for (const t of ((await iget('L:workoutTemplates')) || [])) { if (haveT.has(t.name)) continue; const exs = ((t.workout || {}).exercises || []).slice().sort((a, b) => a.position - b.position); const items = [];
    for (const e of exs) { const id = await exId(e); if (id) { const it = Object.assign({ ex: id }, itemBase(e)); it.weeks = [wk(it)]; items.push(it); } }
    const r = await sb.from('workout_templates').insert({ pro_id: me.id, kind: 'workout', name: txt(t.name).slice(0, 200), folder: (t.folder_path_array || []).map(f => f.name || f).join(' / '), level: t.level_label || null, data: { items, typology: t.typology_label || '' }, src: 'coachplus' });
    if (r.error) st.log.push('workout ' + t.name + ': ' + r.error.message); else add('modelli_workout'); }
  // modelli nutrizione e integrazione
  const oldN = await sb.from('nutrition_templates').select('name,kind').eq('pro_id', me.id).eq('src', 'coachplus'); const haveN = new Set((oldN.data || []).map(x => x.kind + ':' + x.name));
  for (const m of ((await iget('L:mealPlans')) || []).filter(m => m.is_model)) { const nm = txt(m.title).slice(0, 120); if (haveN.has('plan:' + nm)) continue; const d = ((await iget('M:' + m.id)) || {}).mealPlan; if (!d) { st.log.push('piano modello ' + nm + ' non scaricato'); continue; }
    const r = await sb.from('nutrition_templates').insert({ pro_id: me.id, kind: 'plan', name: nm, folder: (m.folder_path_array || []).map(f => f.name || f).join(' / ').slice(0, 60), data: mealPlan(d), src: 'coachplus' });
    if (r.error) st.log.push('piano ' + nm + ': ' + r.error.message); else add('modelli_piano'); }
  for (const s of ((await iget('L:supplements')) || []).filter(s => s.is_model)) { const nm = txt(s.title).slice(0, 120); if (haveN.has('supp:' + nm)) continue; const d = ((await iget('S:' + s.id)) || {}).supplement; if (!d) continue;
    const r = await sb.from('nutrition_templates').insert({ pro_id: me.id, kind: 'supp', name: nm, folder: (s.folder_path_array || []).map(f => f.name || f).join(' / ').slice(0, 60), data: suppPlan(d), src: 'coachplus' });
    if (r.error) st.log.push('integrazione ' + nm + ': ' + r.error.message); else add('modelli_integrazione'); }
  // ricette personali
  const oldR = await sb.from('custom_foods').select('name').eq('owner', me.id).eq('kind', 'recipe'); const haveR = new Set((oldR.data || []).map(x => x.name));
  for (const rc of ((await iget('L:recipes')) || []).filter(r => r.isCustom || r.yourRecipe)) { const nm = txt(rc.name).slice(0, 120); if (haveR.has(nm)) continue;
    const items = (rc.components || []).map(c => { const a = c.aliment || {}; const k = a.quantity ? 100 / a.quantity : 1; return { name: txt(c.custom_name) || txt(a.name), g: Math.round(c.quantity || 0), kcal: +(a.calories * k || 0).toFixed(1), p: +(a.protein_tot * k || 0).toFixed(1), c: +(a.carbs_tot * k || 0).toFixed(1), f: +(a.lipids_tot * k || 0).toFixed(1) }; });
    const W = items.reduce((s, i) => s + i.g, 0) || 100; const k = 100 / W;
    const r = await sb.from('custom_foods').insert({ owner: me.id, kind: 'recipe', name: nm, kcal: +((rc.calories || 0) * k).toFixed(1), p: +((rc.protein_tot || 0) * k).toFixed(1), c: +((rc.carbs_tot || 0) * k).toFixed(1), f: +((rc.lipids_tot || 0) * k).toFixed(1), serving: Math.round(W), ingredients: { items, cooked: null, portions: 1 }, note: strip(rc.description).slice(0, 2000), src: 'coachplus' });
    if (r.error) st.log.push('ricetta ' + nm + ': ' + r.error.message); else add('ricette'); }
  // questionari (modelli)
  const oldF = await sb.from('forms').select('title').eq('pro_id', me.id); const haveF = new Set((oldF.data || []).map(x => x.title));
  for (const s of ((await iget('L:surveys')) || [])) { const t = txt(s.title).slice(0, 200); if (haveF.has(t)) continue;
    const r = await sb.from('forms').insert({ pro_id: me.id, title: t, kind: s.type === 'WELCOME' ? 'anamnesi' : s.type === 'CHECK_IN' ? 'check' : 'questionario', intro: '', questions: questions(s.questions), src: 'coachplus' });
    if (r.error) st.log.push('questionario ' + t + ': ' + r.error.message); else add('questionari'); }
}

window.CPX = {
  async run({ dry = false, only = null, lib = true } = {}) {
    const D = window.DC; if (!D || !D.me || !D.sb) throw new Error('non sei dentro'); sb = D.sb; me = D.me; st.dry = dry; st.n = {}; st.log = [];
    st.phase = 'esercizi'; const E = await sb.from('exercises').select('id,name').eq('pro_id', me.id).limit(5000); (E.data || []).forEach(e => { const k = norm(e.name); if (!EXM.has(k)) EXM.set(k, e.id); });
    try {
      if (lib && !dry) { st.phase = 'libreria'; await library(); }
      const keys = (await ikeys()).filter(k => k.startsWith('C:')); st.tot = keys.length;
      for (const k of keys) { const cid = k.slice(2); if (cid === '164838' || (only && !only.includes(cid))) continue; st.phase = 'cliente ' + cid; await client(cid, await iget(k)); }
      st.phase = 'fatto';
    } catch (e) { st.phase = 'errore: ' + (e.message || e); }
    return st;
  }
};
})();
