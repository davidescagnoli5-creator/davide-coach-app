// Ricettario di Davide Coach: logica completa.
// Grafica e database ricette dal ricettario creato da Davide con Gemini; la logica è stata riscritta
// perché il file originale arrivava interrotto a metà.
(function () {
'use strict';

/* ---------- STATO ---------- */
const KEY = 'nutrichef';
const Q = new URLSearchParams(location.search);
const EMBED = Q.get('embed') === '1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const ST = Object.assign({
  pantry: [], favs: [], custom: [], plan: {}, shop: { checked: {}, extra: [] },
  target: { kcal: 480, p: 35, c: 52, f: 15 }, calc: true, pantryMode: false
}, load());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };
const F = { taste: 'all', style: 'all', meal: 'all', favs: false };
const MOD = { mode: 'salato-fit', sel: {} };

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = () => { try { window.lucide && lucide.createIcons(); } catch (e) {} };
const allRecipes = () => INITIAL_RECIPES.concat(ST.custom);
const byId = id => allRecipes().find(r => r.id === id);
const ITEMS = PANTRY_CATEGORIES.flatMap(c => c.items);
const itemName = k => (ITEMS.find(i => i.id === k) || {}).name || k;
const inPantry = k => ST.pantry.includes(k);
const FREE = ['dispensa', 'cacao', 'caffe', 'limone', 'zucchine', 'pomodori', 'spinaci', 'melanzane', 'zucca', 'funghi', 'broccoli', 'rucola', 'peperoni'];

function toast(msg, kind) {
  const t = document.createElement('div');
  t.className = 'pointer-events-auto px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold text-white ' + (kind === 'err' ? 'bg-rose-600' : 'bg-slate-900');
  t.textContent = msg; $('toast-container').appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

/* ---------- MACRO: adattamento dosi ---------- */
/* Valori per 100 g (p, c, f). ml trattati come g, 1 pz uovo = 55 g. */
const NUT = {
  uova: [12.5, 0.7, 10], pollo: [23, 0, 1.5], tacchino: [22, 0, 2], salmone: [20, 0, 13], tonno: [25, 0, 1], merluzzo: [17, 0, 0.7],
  gamberi: [18, 0, 1], manzo: [21, 0, 8], guanciale: [15, 0, 50], ceci: [8, 20, 2.5], lenticchie: [9, 20, 0.5],
  'yogurt greco': [10, 4, 0], ricotta: [11, 3.5, 10], latte: [3.3, 4.9, 1.6], parmigiano: [33, 0, 28], mozzarella: [19, 1, 17],
  feta: [14, 1, 21], mascarpone: [5, 4, 44], 'formaggio spalmabile': [7, 4, 18], burro: [0.8, 0, 83],
  avena: [13, 60, 7], pasta: [13, 72, 1.5], riso: [7, 78, 0.6], patate: [2, 17, 0.1], pane: [9, 45, 3], farina: [10, 73, 1],
  farro: [15, 67, 2.5], piadina: [8, 50, 12], biscotti: [7, 70, 18],
  zucchine: [1.3, 1.4, 0.1], pomodori: [1, 3.5, 0.2], spinaci: [3, 1, 0.4], melanzane: [1.1, 2.6, 0.4], zucca: [1.1, 3.5, 0.1],
  funghi: [3, 1, 0.3], avocado: [2, 2, 15], broccoli: [3, 3, 0.4], rucola: [2.6, 2, 0.3], peperoni: [1, 4, 0.3],
  banana: [1.1, 20, 0.3], mele: [0.3, 12, 0.1], 'frutti di bosco': [1, 8, 0.3], limone: [0.5, 2, 0],
  "burro d'arachidi": [25, 15, 50], mandorle: [21, 5, 52], pistacchi: [20, 17, 46], cocco: [6, 7, 62], 'cioccolato fondente': [7, 35, 42],
  cacao: [20, 12, 13], miele: [0.4, 80, 0], zucchero: [0, 100, 0], caffe: [0, 0, 0], marmellata: [0.5, 55, 0],
  'proteine in polvere': [78, 6, 5], 'olio evo': [0, 0, 100], dispensa: [0, 0, 0]
};
const EGG_G = 55;
const nutOf = i => {
  const n = i.name.toLowerCase();
  if (i.key === 'uova' && /albume|albumi/.test(n) && !/intero|intere|tuorl/.test(n)) return [11, 0.7, 0.2];
  if (i.key === 'uova' && /tuorl/.test(n) && !/intero|intere/.test(n)) return [16, 0.5, 27];
  if (/panna/.test(n)) return [2.3, 3.4, 35];
  return NUT[i.key] || [0, 0, 0];
};
const gramsOf = i => i.unit === 'pz' ? i.qty * EGG_G : i.qty;
// Ruolo nutrizionale prevalente: proteico se le proteine danno almeno il 30% delle kcal, altrimenti il macro che pesa di più; sotto 40 kcal/100 g è "base".
const ROLE = { parmigiano: 'f', mozzarella: 'f', feta: 'f', guanciale: 'f', mascarpone: 'f', 'formaggio spalmabile': 'f', uova: 'p', ricotta: 'p', salmone: 'p', cacao: 'base', ceci: 'p', lenticchie: 'p' };
function roleOf(i) {
  const [p, c, f] = nutOf(i), k = p * 4 + c * 4 + f * 9;
  if (i.key === 'uova' && /tuorl/i.test(i.name) && !/intero|intere/i.test(i.name)) return 'f';
  if (/panna/i.test(i.name)) return 'f';
  if (ROLE[i.key]) return ROLE[i.key];
  if (k < 40) return 'base';
  if (p * 4 >= 0.3 * k) return 'p';
  return c * 4 >= f * 9 ? 'c' : 'f';
}
const CL = [0.35, 2.8];
const clamp = (v, a = CL[0], b = CL[1]) => Math.min(b, Math.max(a, v));
const sumMac = list => list.reduce((a, i) => { const [p, c, f] = nutOf(i), g = gramsOf(i) / 100; a.p += p * g; a.c += c * g; a.f += f * g; return a; }, { p: 0, c: 0, f: 0 });

// Integrazione coerente: alimenti per coprire ciò che la ricetta non riesce a dare restando realistica.
const INT = {
  p: { dolce: [['yogurt greco', 'Yogurt greco 0%'], ['proteine in polvere', 'Proteine whey'], ['ricotta', 'Ricotta']], salato: [['uova', 'Albume d\'uovo'], ['yogurt greco', 'Yogurt greco 0%'], ['tonno', 'Tonno al naturale'], ['pollo', 'Petto di pollo']] },
  c: { dolce: [['avena', 'Fiocchi d\'avena'], ['banana', 'Banana'], ['pane', 'Pane integrale'], ['miele', 'Miele']], salato: [['pane', 'Pane integrale'], ['patate', 'Patate'], ['riso', 'Riso (peso crudo)'], ['avena', 'Fiocchi d\'avena']] },
  f: { dolce: [['mandorle', 'Mandorle'], ["burro d'arachidi", 'Burro d\'arachidi'], ['cioccolato fondente', 'Cioccolato fondente']], salato: [['olio evo', 'Olio EVO'], ['mandorle', 'Mandorle'], ['avocado', 'Avocado']] }
};
const pickInt = (m, taste) => { const L = INT[m][taste === 'dolce' ? 'dolce' : 'salato']; return L.find(x => inPantry(x[0])) || L[0]; };
const r5 = q => Math.max(5, Math.round(q / 5) * 5);

// Motore di ricalcolo per ruolo: un fattore per ruolo (p, c, f, base) con limite 0,35x-2,8x, affinato in più passaggi,
// poi integrazione coerente per i macro che mancano. Tutto su 1 porzione.
function scaleFor(r, target) {
  const sv = r.servings || 1;
  const base = r.ingredients.map(i => ({ ...i, qty: i.qty / sv, role: roleOf(i) }));
  const M = r.macros, K = r.kcal;
  const orig = sumMac(base);
  const T = target || ST.target;
  if (!ST.calc && !target) return { ings: base, est: { kcal: K, ...M }, add: [], s: { p: 1, c: 1, f: 1, base: 1 }, sv };
  const has = { p: base.some(i => i.role === 'p'), c: base.some(i => i.role === 'c'), f: base.some(i => i.role === 'f') };
  const s = { p: has.p ? clamp(T.p / Math.max(M.p, 1)) : 1, c: has.c ? clamp(T.c / Math.max(M.c, 1)) : 1, f: has.f ? clamp(T.f / Math.max(M.f, 1)) : 1, base: clamp(T.kcal / Math.max(K, 1), 0.6, 1.6) };
  // stima calibrata: i macro dichiarati della ricetta corretti con il rapporto calcolato sugli ingredienti
  const estOf = list => { const a = sumMac(list); const e = {}; ['p', 'c', 'f'].forEach(m => { e[m] = orig[m] >= 1 ? M[m] * a[m] / orig[m] : M[m] + (a[m] - orig[m]); }); return e; };
  const apply = () => base.map(i => ({ ...i, qty: i.qty * s[i.role] }));
  for (let it = 0; it < 8; it++) {
    const e = estOf(apply());
    ['p', 'c', 'f'].forEach(m => { if (has[m] && e[m] > 0.5) s[m] = clamp(s[m] * Math.pow(T[m] / e[m], 0.7)); });
  }
  const ings = apply();
  const est = estOf(ings);
  const add = [];
  const tol = { p: 4, c: 6, f: 3 };
  ['p', 'c', 'f'].forEach(m => {
    const gap = T[m] - est[m];
    if (gap <= tol[m]) return;
    const [key, name] = pickInt(m, r.taste);
    const n = key === 'uova' ? [11, 0.7, 0.2] : NUT[key];
    const idx = { p: 0, c: 1, f: 2 }[m];
    const g = r5(gap / n[idx] * 100);
    add.push({ key, name, qty: g, unit: 'g', role: m, why: { p: 'proteine', c: 'carboidrati', f: 'grassi' }[m] });
    est.p += n[0] * g / 100; est.c += n[1] * g / 100; est.f += n[2] * g / 100;
  });
  const E = { p: Math.round(est.p), c: Math.round(est.c), f: Math.round(est.f) };
  E.kcal = Math.round(E.p * 4 + E.c * 4 + E.f * 9);
  return { ings, est: E, add, s, sv };
}
// Grammature leggibili; le uova in pezzi diventano grammi + numero indicativo di uova.
function qtyLabel(i) {
  if (i.unit === 'pz') { const g = i.qty * EGG_G, n = i.qty; const nn = Math.round(n * 2) / 2; return `${Math.round(g / 5) * 5} g <span class="text-slate-400 font-normal">(≈${String(nn).replace('.', ',')} ${nn <= 1 ? 'uovo' : 'uova'})</span>`; }
  const q = i.qty >= 20 ? Math.round(i.qty / 5) * 5 : i.qty >= 3 ? Math.round(i.qty) : Math.round(i.qty * 10) / 10;
  return `${String(q).replace('.', ',')} ${esc(i.unit)}`;
}
const roundQ = q => q >= 20 ? Math.round(q / 5) * 5 : Math.max(1, Math.round(q));
const scaledIngredients = (r, sc) => sc.ings.map(i => ({ ...i, qty: i.unit === 'pz' ? Math.round(i.qty * 2) / 2 : roundQ(i.qty) })).concat(sc.add.map(a => ({ ...a, name: a.name + ' (integrazione)' })));

function renderMacroLabels() {
  const T = ST.target;
  $('input-target-kcal').value = T.kcal; $('input-target-p').value = T.p; $('input-target-c').value = T.c; $('input-target-f').value = T.f;
  $('label-p-kcal').textContent = `${T.p * 4} kcal (4 kcal/g)`;
  $('label-c-kcal').textContent = `${T.c * 4} kcal (4 kcal/g)`;
  $('label-f-kcal').textContent = `${T.f * 9} kcal (9 kcal/g)`;
  $('toggle-macro-calculator').checked = ST.calc;
  const b = $('macro-calc-status-badge');
  b.textContent = ST.calc ? 'ATTIVO' : 'SPENTO';
  b.className = 'px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-full ' + (ST.calc ? 'bg-emerald-400 text-slate-950' : 'bg-slate-600 text-white');
  $('macro-coherence-summary').innerHTML = ST.calc
    ? `Le dosi delle ricette qui sotto sono adattate a circa <strong>${T.kcal} kcal</strong> (<strong>${T.p}g P</strong> • <strong>${T.c}g C</strong> • <strong>${T.f}g F</strong>). Su ogni scheda vedi la stima reale.`
    : 'Adattamento spento: vedi le dosi originali di ogni ricetta.';
}
window.onMacroInputChange = function (src) {
  const v = id => Math.max(0, parseFloat($(id).value) || 0);
  if (src === 'kcal') {
    const k = v('input-target-kcal'), T = ST.target, old = T.p * 4 + T.c * 4 + T.f * 9 || 1, r = k / old;
    ST.target = { kcal: k, p: Math.round(T.p * r), c: Math.round(T.c * r), f: Math.round(T.f * r) };
  } else {
    const p = v('input-target-p'), c = v('input-target-c'), f = v('input-target-f');
    ST.target = { kcal: Math.round(p * 4 + c * 4 + f * 9), p, c, f };
  }
  save(); renderMacroLabelsSoft(src); renderRecipes();
};
function renderMacroLabelsSoft(src) { // non riscrive il campo che l'utente sta digitando
  const T = ST.target;
  if (src !== 'kcal') $('input-target-kcal').value = T.kcal;
  else { $('input-target-p').value = T.p; $('input-target-c').value = T.c; $('input-target-f').value = T.f; }
  $('label-p-kcal').textContent = `${T.p * 4} kcal (4 kcal/g)`;
  $('label-c-kcal').textContent = `${T.c * 4} kcal (4 kcal/g)`;
  $('label-f-kcal').textContent = `${T.f * 9} kcal (9 kcal/g)`;
  $('macro-coherence-summary').innerHTML = `Le dosi delle ricette qui sotto sono adattate a circa <strong>${T.kcal} kcal</strong> (<strong>${T.p}g P</strong> • <strong>${T.c}g C</strong> • <strong>${T.f}g F</strong>). Su ogni scheda vedi la stima reale.`;
}
window.setMacroPreset = function (k, p, c, f) { ST.target = { kcal: k, p, c, f }; ST.calc = true; save(); renderMacroLabels(); renderRecipes(); toast(`Target impostato: ${k} kcal`); };
window.balanceMacrosFromKcal = function () {
  const k = ST.target.kcal;
  ST.target = { kcal: k, p: Math.round(k * 0.30 / 4), c: Math.round(k * 0.45 / 4), f: Math.round(k * 0.25 / 9) };
  save(); renderMacroLabels(); renderRecipes(); toast('Ripartizione 30% proteine, 45% carboidrati, 25% grassi');
};
window.toggleMacroCalculator = function () { ST.calc = $('toggle-macro-calculator').checked; save(); renderMacroLabels(); renderRecipes(); };

/* ---------- DISPENSA ---------- */
const PRESETS = {
  base: ['uova', 'pasta', 'riso', 'pomodori', 'olio evo', 'pane', 'latte', 'parmigiano', 'patate', 'farina', 'zucchine', 'mele', 'limone', 'tonno'],
  fit: ['pollo', 'uova', 'yogurt greco', 'avena', 'riso', 'tonno', 'zucchine', 'spinaci', 'frutti di bosco', 'olio evo', 'ricotta', 'proteine in polvere', 'banana', 'salmone'],
  dolci: ['avena', 'uova', 'latte', 'banana', 'cacao', 'miele', 'farina', 'yogurt greco', 'frutti di bosco', 'cioccolato fondente', "burro d'arachidi", 'ricotta', 'mele']
};
function matchInfo(r) {
  const ks = r.keyIngredients || [], have = ks.filter(inPantry), miss = ks.filter(k => !inPantry(k));
  return { have, miss, pct: ks.length ? have.length / ks.length : 0 };
}
window.togglePantryItem = function (k) {
  ST.pantry = inPantry(k) ? ST.pantry.filter(x => x !== k) : ST.pantry.concat(k);
  save(); renderPantry(); renderRecipes(); renderShopping();
};
window.loadPantryPreset = function (p) { ST.pantry = Array.from(new Set(ST.pantry.concat(PRESETS[p]))); save(); renderPantry(); renderRecipes(); renderShopping(); toast('Dispensa aggiornata'); };
window.clearPantry = function () { ST.pantry = []; ST.pantryMode = false; save(); renderPantry(); renderRecipes(); renderShopping(); };
window.togglePantryFilterMode = function () {
  ST.pantryMode = !ST.pantryMode;
  if (ST.pantryMode && ST.pantry.length < 2) toast('Segna prima qualche alimento che hai in casa');
  save(); renderPantry(); renderRecipes();
};
window.activatePantryAndViewRecipes = function () { ST.pantryMode = true; save(); switchTab('ricettario'); renderPantry(); renderRecipes(); };
function renderPantry() {
  const n = ST.pantry.length;
  ['badge-pantry-count', 'mob-badge-pantry', 'banner-pantry-count', 'pantry-tab-counter'].forEach(id => $(id) && ($(id).textContent = n));
  $('label-pantry-mode').textContent = 'Filtra per Dispensa: ' + (ST.pantryMode ? 'ON' : 'OFF');
  $('btn-pantry-mode').classList.toggle('ring-2', ST.pantryMode); $('btn-pantry-mode').classList.toggle('ring-emerald-400', ST.pantryMode);
  const pill = (i, dark) => `<button onclick="togglePantryItem('${i.id.replace(/'/g, "\\'")}')" class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${inPantry(i.id)
    ? (dark ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-emerald-600 text-white border-emerald-600')
    : (dark ? 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100')}"><span>${i.icon}</span><span>${esc(i.name)}</span></button>`;
  $('quick-pantry-strip').innerHTML = ITEMS.filter(i => i.common || inPantry(i.id)).map(i => pill(i, true)).join('');
  $('pantry-categories-container').innerHTML = PANTRY_CATEGORIES.map(c => `<div class="rounded-2xl border border-slate-200 p-4"><h3 class="font-bold text-slate-900 text-sm mb-3">${esc(c.title)}</h3><div class="flex flex-wrap gap-2">${c.items.map(i => pill(i, false)).join('')}</div></div>`).join('');
  const ok = allRecipes().filter(r => matchInfo(r).miss.length === 0).length, near = allRecipes().filter(r => matchInfo(r).miss.length === 1).length;
  $('pantry-match-preview').textContent = n < 3 ? 'Seleziona almeno 3-4 ingredienti per scoprire le ricette compatibili.' : `Puoi preparare ${ok} ricette senza fare la spesa e altre ${near} comprando un solo ingrediente.`;
}

/* ---------- FILTRI E GRIGLIA ---------- */
window.setFilter = function (kind, val) {
  F[kind] = val;
  const cls = { taste: '.taste-btn', style: '.style-btn', meal: '.meal-btn' }[kind];
  document.querySelectorAll(cls).forEach(b => {
    const on = b.dataset[kind] === val;
    if (kind === 'meal') b.className = 'meal-btn px-3.5 py-1.5 rounded-xl text-xs transition-all shrink-0 ' + (on ? 'font-bold bg-slate-900 text-white' : 'font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200');
    else { b.classList.toggle('bg-white', on); b.classList.toggle('shadow-sm', on); b.classList.toggle('text-slate-900', on); b.classList.toggle('font-bold', on); b.classList.toggle('text-slate-600', !on); }
  });
  renderRecipes();
};
window.applyFilters = () => { $('btn-clear-search').classList.toggle('hidden', !$('search-input').value); renderRecipes(); };
window.clearSearch = () => { $('search-input').value = ''; applyFilters(); };
window.toggleFavoritesFilter = () => { F.favs = !F.favs; $('btn-header-fav').classList.toggle('bg-rose-50', F.favs); $('btn-header-fav').classList.toggle('text-rose-600', F.favs); if (F.favs) switchTab('ricettario'); renderRecipes(); };
window.resetAllFilters = function () {
  F.favs = false; ST.pantryMode = false; save(); $('search-input').value = ''; $('filter-diet').value = 'all'; $('sort-select').value = 'match';
  setFilter('taste', 'all'); setFilter('style', 'all'); setFilter('meal', 'all'); renderPantry(); applyFilters();
};
function filtered() {
  const q = $('search-input').value.trim(), Qs = q && window.SMART ? SMART.qWords(q) : null, diet = $('filter-diet').value, sort = $('sort-select').value;
  let L = allRecipes().filter(r =>
    (F.taste === 'all' || r.taste === F.taste) && (F.style === 'all' || r.style === F.style) && (F.meal === 'all' || r.meal === F.meal) &&
    (!F.favs || ST.favs.includes(r.id)) &&
    (diet === 'all' || (diet === 'high-protein' ? r.macros.p > 20 : diet === 'low-carb' ? r.macros.c < 25 : diet === 'rapida' ? r.time <= 15 : (r.tags || []).includes(diet))) &&
    (!q || (Qs ? SMART.score(Qs, r._sh || (r._sh = SMART.prep(r.title + ' ' + r.ingredients.map(i => i.name).join(' ') + ' ' + (r.keyIngredients || []).join(' ')))) > 0 : (r.title + ' ' + r.ingredients.map(i => i.name).join(' ')).toLowerCase().includes(q.toLowerCase()))) &&
    (!ST.pantryMode || matchInfo(r).miss.length <= 1));
  const T = ST.target, ratio = m => { const k = m.p * 4 + m.c * 4 + m.f * 9 || 1; return [m.p * 4 / k, m.c * 4 / k, m.f * 9 / k]; }, tr = ratio(T);
  const macroFit = r => { const a = ratio(r.macros); return 1 - (Math.abs(a[0] - tr[0]) + Math.abs(a[1] - tr[1]) + Math.abs(a[2] - tr[2])) / 2; };
  const S = { match: (a, b) => (matchInfo(b).pct * 2 + macroFit(b)) - (matchInfo(a).pct * 2 + macroFit(a)), 'kcal-asc': (a, b) => a.kcal - b.kcal, 'protein-desc': (a, b) => b.macros.p - a.macros.p, 'time-asc': (a, b) => a.time - b.time }[sort];
  return L.sort(S);
}
const MEAL = { colazione: 'Colazione', pranzo: 'Primo / Piatto unico', secondo: 'Secondo', snack: 'Spuntino', dessert: 'Dessert' };
const TAG = { 'high-protein': 'Alto proteico', 'low-carb': 'Low carb', vegetariano: 'Vegetariano', 'senza-glutine': 'Senza glutine', 'senza-lattosio': 'Senza lattosio', rapida: 'Veloce' };
function renderRecipes() {
  const L = filtered();
  $('results-count').textContent = L.length;
  $('badge-total-recipes').textContent = allRecipes().length;
  const fav = ST.favs.length; $('badge-fav-count').textContent = fav; $('badge-fav-count').classList.toggle('hidden', !fav);
  const parts = [F.taste !== 'all' && F.taste, F.style !== 'all' && F.style, F.meal !== 'all' && MEAL[F.meal], F.favs && 'preferiti', ST.pantryMode && 'dispensa'].filter(Boolean);
  $('active-filters-summary').textContent = parts.length ? 'Filtri: ' + parts.join(' · ') : '';
  $('recipes-grid').innerHTML = L.length ? L.map(card).join('') : `<div class="col-span-full text-center py-16 text-slate-500"><p class="font-semibold">Nessuna ricetta con questi filtri.</p><button onclick="resetAllFilters()" class="mt-3 text-emerald-700 font-bold underline">Mostra tutte</button></div>`;
  icons(); post();
}
function card(r) {
  const sc = scaleFor(r), m = matchInfo(r), isFav = ST.favs.includes(r.id), E = sc.est;
  const pantryLine = ST.pantry.length ? (m.miss.length === 0 ? '<span class="text-emerald-700 font-bold">Hai tutto in dispensa</span>' : `<span class="text-amber-700">Manca: ${esc(m.miss.map(itemName).join(', '))}</span>`) : '';
  const dosi = ST.calc ? sc.ings.filter(i => i.role !== 'base').sort((a, b) => gramsOf(b) - gramsOf(a)).slice(0, 3).map(i => `${esc(i.name.split(/[(,]/)[0].trim())} <b>${qtyLabel(i).replace(/<span[^>]*>.*<\/span>/, '').trim()}</b>`).join(' · ') : '';
  return `<article class="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col">
    <button onclick="openRecipeModal('${r.id}')" class="text-left">
      <div class="h-28 bg-gradient-to-br ${r.gradient || 'from-emerald-500 to-emerald-800'} relative flex items-center justify-center text-5xl">${r.emoji || '🍽️'}
        <span class="absolute top-3 left-3 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-slate-900">${r.style === 'fit' ? 'Fit' : 'Classica'} · ${r.taste === 'dolce' ? 'Dolce' : 'Salata'}</span>
        <span class="absolute top-3 right-3 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/40 text-white">${r.time} min</span></div>
      <div class="p-4 space-y-2"><p class="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">${MEAL[r.meal] || ''}${r.custom ? ' · Tua ricetta' : ''}</p>
        <h3 class="font-bold text-slate-900 leading-snug">${esc(r.title)}</h3>
        <div class="grid grid-cols-4 gap-1.5 text-center text-[11px]"><div class="bg-slate-50 rounded-xl py-1.5"><b class="block text-sm text-slate-900">${E.kcal}</b>kcal</div><div class="bg-emerald-50 rounded-xl py-1.5"><b class="block text-sm text-emerald-700">${E.p}g</b>P</div><div class="bg-amber-50 rounded-xl py-1.5"><b class="block text-sm text-amber-700">${E.c}g</b>C</div><div class="bg-rose-50 rounded-xl py-1.5"><b class="block text-sm text-rose-700">${E.f}g</b>F</div></div>
        ${dosi ? `<p class="text-[11px] text-slate-600 leading-snug">${dosi}</p>` : ''}
        ${sc.add.length ? `<p class="text-[11px] leading-snug px-2 py-1.5 rounded-lg bg-sky-50 text-sky-800"><b>+ Integrazione:</b> ${sc.add.map(a => `${esc(a.name)} ${a.qty} g`).join(', ')}</p>` : ''}
        ${ST.calc ? `<p class="text-[10px] text-slate-400">1 porzione adattata al tuo target. Originale: ${r.kcal} kcal · ${r.macros.p}P ${r.macros.c}C ${r.macros.f}F</p>` : ''}
        <p class="text-xs">${pantryLine}</p></div></button>
    <div class="mt-auto px-4 pb-4 flex items-center gap-2">
      <button onclick="openRecipeModal('${r.id}')" class="flex-1 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Apri ricetta</button>
      <button onclick="toggleFav('${r.id}')" class="p-2 rounded-xl border ${isFav ? 'bg-rose-50 border-rose-200 text-rose-600' : 'border-slate-200 text-slate-500'}" aria-label="Preferito"><i data-lucide="heart" class="w-4 h-4"></i></button>
    </div></article>`;
}
window.toggleFav = function (id) { ST.favs = ST.favs.includes(id) ? ST.favs.filter(x => x !== id) : ST.favs.concat(id); save(); renderRecipes(); if (!$('recipe-modal').classList.contains('hidden')) openRecipeModal(id, true); };

/* ---------- SCHEDA RICETTA ---------- */
const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const SLOTS = [['colazione', 'Colazione'], ['pranzo', 'Pranzo'], ['spuntino', 'Spuntino'], ['cena', 'Cena']];
const slotFor = r => r.meal === 'colazione' ? 'colazione' : r.meal === 'snack' || r.meal === 'dessert' ? 'spuntino' : 'pranzo';
const MD = { id: null, mode: 'macro', n: 1, t: null };
window.openRecipeModal = function (id, keep) {
  const r = byId(id); if (!r) return;
  if (!keep || MD.id !== id) { MD.id = id; MD.mode = ST.calc ? 'macro' : 'porzioni'; MD.n = 1; MD.t = { ...ST.target }; }
  const isFav = ST.favs.includes(r.id);
  let sc, E, ings, adds = [];
  if (MD.mode === 'macro') {
    const T = { ...MD.t, kcal: Math.round(MD.t.p * 4 + MD.t.c * 4 + MD.t.f * 9) };
    sc = scaleFor(r, T); E = sc.est; ings = sc.ings; adds = sc.add;
  } else {
    const k = MD.n / (r.servings || 1);
    ings = r.ingredients.map(i => ({ ...i, qty: i.qty * k })); const f = MD.n;
    E = { kcal: Math.round(r.kcal * f), p: Math.round(r.macros.p * f), c: Math.round(r.macros.c * f), f: Math.round(r.macros.f * f) };
  }
  const dot = i => i.key === 'dispensa' ? '<span class="w-2.5 h-2.5 rounded-full bg-slate-200 shrink-0"></span>' : inPantry(i.key) ? '<span class="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="In dispensa"></span>' : '<span class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" title="Da comprare"></span>';
  $('recipe-modal-content').innerHTML = `
  <div class="bg-gradient-to-br ${r.gradient || 'from-emerald-500 to-emerald-800'} p-6 text-white relative">
    <button onclick="closeRecipeModal()" class="absolute top-4 right-4 p-2 rounded-xl bg-black/30 no-print" aria-label="Chiudi"><i data-lucide="x" class="w-5 h-5"></i></button>
    <div class="text-5xl mb-2">${r.emoji || '🍽️'}</div>
    <p class="text-xs font-bold uppercase tracking-wide opacity-90">${MEAL[r.meal] || ''} · ${r.style === 'fit' ? 'Linea Fit' : 'Classica'} · ${r.time} min</p>
    <h2 class="text-2xl font-bold leading-tight mt-1 pr-10">${esc(r.title)}</h2>
    <div class="flex flex-wrap gap-1.5 mt-3">${(r.tags || []).map(t => `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/20">${TAG[t] || esc(t)}</span>`).join('')}</div>
  </div>
  <div class="p-6 space-y-6">
    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 no-print">
      <div class="flex gap-1 p-1 bg-white rounded-xl border border-slate-200 w-fit text-xs font-bold">
        <button onclick="mdMode('macro')" class="px-3 py-2 rounded-lg ${MD.mode === 'macro' ? 'bg-emerald-600 text-white' : 'text-slate-600'}">Modula per macro</button>
        <button onclick="mdMode('porzioni')" class="px-3 py-2 rounded-lg ${MD.mode === 'porzioni' ? 'bg-emerald-600 text-white' : 'text-slate-600'}">Per porzioni</button></div>
      ${MD.mode === 'macro' ? `<div class="grid grid-cols-3 gap-2">
        <label class="text-[11px] font-semibold text-slate-600">Proteine (g)<input id="md-p" type="number" min="0" value="${MD.t.p}" class="mt-1 w-full p-2 rounded-xl border border-slate-200 text-sm font-bold"></label>
        <label class="text-[11px] font-semibold text-slate-600">Carboidrati (g)<input id="md-c" type="number" min="0" value="${MD.t.c}" class="mt-1 w-full p-2 rounded-xl border border-slate-200 text-sm font-bold"></label>
        <label class="text-[11px] font-semibold text-slate-600">Grassi (g)<input id="md-f" type="number" min="0" value="${MD.t.f}" class="mt-1 w-full p-2 rounded-xl border border-slate-200 text-sm font-bold"></label></div>
        <button onclick="mdRecalc()" class="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold">Ricalcola grammi</button>`
      : `<div class="flex items-center gap-3"><span class="text-sm font-semibold text-slate-700">Porzioni</span>
        <button onclick="mdServ(-1)" class="w-10 h-10 rounded-xl border border-slate-200 bg-white text-lg font-bold" aria-label="Meno">−</button>
        <b class="text-lg w-8 text-center">${MD.n}</b>
        <button onclick="mdServ(1)" class="w-10 h-10 rounded-xl border border-slate-200 bg-white text-lg font-bold" aria-label="Più">+</button>
        <span class="text-xs text-slate-500">dosi originali${r.servings > 1 ? ` (ricetta da ${r.servings})` : ''}</span></div>`}
    </div>
    <div class="grid grid-cols-4 gap-2 text-center text-xs"><div class="bg-slate-50 rounded-2xl py-3"><b class="block text-lg">${E.kcal}</b>kcal</div><div class="bg-emerald-50 rounded-2xl py-3"><b class="block text-lg text-emerald-700">${E.p}g</b>proteine</div><div class="bg-amber-50 rounded-2xl py-3"><b class="block text-lg text-amber-700">${E.c}g</b>carboidrati</div><div class="bg-rose-50 rounded-2xl py-3"><b class="block text-lg text-rose-700">${E.f}g</b>grassi</div></div>
    ${MD.mode === 'macro' ? `<p class="text-xs text-slate-500 -mt-3">1 porzione. Ricetta originale: ${r.kcal} kcal, ${r.macros.p}g P, ${r.macros.c}g C, ${r.macros.f}g F. Le dosi cambiano per ruolo (proteine, carboidrati, grassi) entro limiti realistici.</p>` : ''}
    <div><h3 class="font-bold text-slate-900 mb-2">Ingredienti</h3><ul class="divide-y divide-slate-100">${ings.map(i => `<li class="flex items-center justify-between gap-3 py-2 text-sm"><span class="flex items-center gap-2.5">${dot(i)}${esc(i.name)}</span><b class="whitespace-nowrap">${qtyLabel(i)}</b></li>`).join('')}</ul>
      <p class="text-[11px] text-slate-500 mt-2 flex gap-3"><span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>in dispensa</span><span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-amber-400"></span>da comprare</span></p></div>
    ${adds.length ? `<div class="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sm"><b class="block text-sky-900 mb-1">Integrazione coerente</b><p class="text-sky-900/80 mb-2">La ricetta da sola non arriva al tuo target senza dosi irrealistiche. Aggiungi accanto al piatto:</p><ul class="space-y-1">${adds.map(a => `<li class="flex justify-between gap-2"><span class="flex items-center gap-2">${dot(a)}${esc(a.name)} <span class="text-sky-700/70 text-xs">per i ${a.why}</span></span><b>${a.qty} g</b></li>`).join('')}</ul></div>` : ''}
    <div><h3 class="font-bold text-slate-900 mb-2">Procedimento</h3><ol class="space-y-2">${r.steps.map((s, n) => `<li class="flex gap-3 text-sm"><span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">${n + 1}</span><span>${esc(s)}</span></li>`).join('')}</ol></div>
    ${r.swapNote ? `<div class="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm"><b class="block text-amber-800 mb-1">Consiglio di sostituzione (Fit ⇄ Classica)</b>${esc(r.swapNote)}</div>` : ''}
    ${r.airfryerNote ? `<div class="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sm"><b class="block text-sky-800 mb-1">Opzione friggitrice ad aria</b>${esc(r.airfryerNote)}</div>` : ''}
    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 no-print">
      <b class="text-sm text-slate-900">Aggiungi al piano settimanale</b>
      <div class="flex flex-wrap gap-2"><select id="m-day" class="flex-1 min-w-[120px] p-2.5 rounded-xl border border-slate-200 bg-white text-sm">${DAYS.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</select>
      <select id="m-slot" class="flex-1 min-w-[120px] p-2.5 rounded-xl border border-slate-200 bg-white text-sm">${SLOTS.map(s => `<option value="${s[0]}" ${s[0] === slotFor(r) ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>
      <button onclick="addToPlan('${r.id}')" class="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold">Aggiungi</button></div>
    </div>
    <div class="flex flex-wrap gap-2 no-print">
      <button onclick="toggleFav('${r.id}')" class="px-4 py-2.5 rounded-xl border text-sm font-bold ${isFav ? 'bg-rose-50 border-rose-200 text-rose-600' : 'border-slate-200 text-slate-700'}">${isFav ? 'Nei preferiti' : 'Aggiungi ai preferiti'}</button>
      <button onclick="missingToShop('${r.id}')" class="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700">Aggiungi mancanti alla lista spesa</button>
      <button type="button" onclick="printRecipe()" style="cursor:pointer" class="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700">Stampa ricetta</button>
      ${r.custom ? `<button onclick="deleteCustom('${r.id}')" class="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-sm font-bold">Elimina ricetta</button>` : ''}
    </div>
  </div>`;
  MD.view = { ings, adds, est: E };
  $('recipe-modal').classList.remove('hidden'); icons();
};
window.mdMode = m => { MD.mode = m; openRecipeModal(MD.id, true); };
window.mdServ = d => { MD.n = Math.max(1, Math.min(20, MD.n + d)); openRecipeModal(MD.id, true); };
window.mdRecalc = () => { const v = id => Math.max(0, parseFloat($(id).value) || 0); MD.t = { p: v('md-p'), c: v('md-c'), f: v('md-f') }; openRecipeModal(MD.id, true); toast('Grammi ricalcolati'); };
/* ---------- STAMPA RICETTA ---------- */
// Causa del vecchio difetto ("non si clicca, non fa niente"): window.print() chiamato
// dentro l'iframe del ricettario incorporato nell'app in diversi browser mobili/PWA
// non apre nulla, e la classe di stampa veniva tolta dopo 500 ms, prima che la
// finestra di stampa potesse aprirsi. Ora la stampa usa un documento dedicato aperto
// in una finestra nuova (gesto dell'utente: non viene bloccata); se la finestra è
// bloccata, stampa la pagina dell'app (postMessage 'rc-print'); ultima risorsa:
// stampa in pagina, con la classe rimossa a stampa finita (afterprint).
function recipePrintHtml(r) {
  const cur = MD.id === r.id && MD.view;
  const sc = cur ? null : scaleFor(r);
  const ings = cur ? MD.view.ings : sc.ings, adds = cur ? MD.view.adds : sc.add, E = cur ? MD.view.est : sc.est;
  const li = i => `<li><span>${esc(i.name)}</span><b>${qtyLabel(i)}</b></li>`;
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${esc(r.title)} · Ricettario Davide Coach</title>
<style>body{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#0f172a;margin:32px;line-height:1.45}
h1{font-size:24px;margin:0 0 4px}.meta{color:#64748b;font-size:13px;margin:0 0 16px}
.mac{display:flex;gap:8px;margin:0 0 18px}.mac div{border:1px solid #e2e8f0;border-radius:12px;padding:8px 14px;text-align:center;font-size:12px;color:#64748b}.mac b{display:block;font-size:18px;color:#0f172a}
h2{font-size:16px;margin:20px 0 8px}ul{list-style:none;margin:0;padding:0}ul li{display:flex;justify-content:space-between;gap:16px;padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:14px}
ul li span span{color:#94a3b8;font-weight:400}ol{margin:0;padding-left:22px}ol li{margin:6px 0;font-size:14px}
.add{background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:12px 16px;margin-top:14px}.note{background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 16px;margin-top:14px;font-size:14px}
.foot{color:#94a3b8;font-size:12px;margin-top:24px}@media print{body{margin:12mm}}</style></head><body>
<h1>${r.emoji || '🍽️'} ${esc(r.title)}</h1>
<p class="meta">${MEAL[r.meal] || ''} · ${r.style === 'fit' ? 'Linea Fit' : 'Classica'} · ${r.time} min · dosi per 1 porzione</p>
<div class="mac"><div><b>${E.kcal}</b>kcal</div><div><b>${E.p} g</b>proteine</div><div><b>${E.c} g</b>carboidrati</div><div><b>${E.f} g</b>grassi</div></div>
<h2>Ingredienti</h2><ul>${ings.map(li).join('')}</ul>
${adds.length ? `<div class="add"><h2 style="margin-top:0">Integrazione coerente</h2><p style="font-size:14px;margin:4px 0 8px">Aggiungi accanto al piatto:</p><ul>${adds.map(li).join('')}</ul></div>` : ''}
<h2>Procedimento</h2><ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
${r.swapNote ? `<div class="note"><b>Consiglio di sostituzione (Fit ⇄ Classica)</b><br>${esc(r.swapNote)}</div>` : ''}
${r.airfryerNote ? `<div class="note"><b>Opzione friggitrice ad aria</b><br>${esc(r.airfryerNote)}</div>` : ''}
<p class="foot">Ricettario Davide Coach · valori stimati per porzione</p>
<script>window.onload=function(){window.focus();window.print();};<\/script>
</body></html>`;
}
window.printRecipe = function () {
  const r = byId(MD.id); if (!r) return;
  const html = recipePrintHtml(r);
  let w = null;
  try { w = window.open('', '_blank'); } catch (e) {}
  if (w && w.document) { w.document.open(); w.document.write(html); w.document.close(); return; }
  if (EMBED) { parent.postMessage({ t: 'rc-print', html }, '*'); toast('Apro la stampa della ricetta…'); return; }
  document.body.classList.add('print-recipe');
  const done = () => document.body.classList.remove('print-recipe');
  window.addEventListener('afterprint', done, { once: true });
  setTimeout(done, 60000);
  window.print();
};
window.closeRecipeModal = () => $('recipe-modal').classList.add('hidden');
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeRecipeModal(); window.closeNewRecipeModal && closeNewRecipeModal(); } });
$('recipe-modal').addEventListener('click', e => { if (e.target.id === 'recipe-modal') closeRecipeModal(); });
/* ---------- DIARIO: la ricetta aggiunta al piano compare nel diario alimentare ---------- */
// Causa del vecchio difetto: addToPlan scriveva solo nel piano locale del ricettario
// (localStorage "nutrichef"), che il diario alimentare dell'app non legge mai.
// Ora, quando il ricettario è incorporato nell'app, ogni aggiunta al piano viene
// inviata alla pagina dell'app (postMessage), che la scrive nel diario del cliente
// (tabella food_diary, giorno scelto della settimana corrente) con dosi e valori.
function diaryPayload(r, d, s) {
  const cur = MD.id === r.id && MD.view;
  const sc = cur ? null : scaleFor(r);
  const ings = cur ? MD.view.ings : sc.ings, adds = cur ? MD.view.adds : sc.add, E = cur ? MD.view.est : sc.est;
  const list = ings.concat(adds).map(i => ({ name: i.name, g: Math.round(gramsOf(i)) }));
  return { rcId: r.id, title: r.title, dayIdx: +d, slot: s, kcal: E.kcal, p: E.p, c: E.c, f: E.f, grams: list.reduce((a, i) => a + i.g, 0), ingredients: list };
}
function diaryAdd(r, d, s) { if (EMBED && r) parent.postMessage(Object.assign({ t: 'rc-diary-add' }, diaryPayload(r, d, s)), '*'); }
window.addToPlan = function (id) {
  const d = $('m-day').value, s = $('m-slot').value; ST.plan[d] = ST.plan[d] || {}; ST.plan[d][s] = id; save(); renderPlanner(); renderShopping();
  diaryAdd(byId(id), d, s);
  toast(`Aggiunta: ${DAYS[d]}, ${SLOTS.find(x => x[0] === s)[1].toLowerCase()}${EMBED ? ' — la trovi nel Diario' : ''}`);
};
window.missingToShop = function (id) {
  const r = byId(id), sc = scaleFor(r), src = (MD.id === id && MD.view) ? MD.view.ings.concat(MD.view.adds) : scaledIngredients(r, sc);
  const add = src.filter(i => i.key !== 'dispensa' && !inPantry(i.key)).map(i => ({ ...i, qty: i.unit === 'pz' ? Math.round(i.qty * 2) / 2 : roundQ(i.qty) }));
  if (!add.length) { toast('Hai già tutto in dispensa'); return; }
  add.forEach(i => ST.shop.extra.push({ id: 'x' + Date.now() + Math.random().toString(36).slice(2, 6), name: i.name, qty: i.qty, unit: i.unit }));
  save(); renderShopping(); toast(`${add.length} ingredienti aggiunti alla lista`);
};
window.deleteCustom = function (id) { ST.custom = ST.custom.filter(r => r.id !== id); ST.favs = ST.favs.filter(x => x !== id); save(); closeRecipeModal(); renderRecipes(); renderPlanner(); renderShopping(); toast('Ricetta eliminata'); };

/* ---------- NUOVA RICETTA ---------- */
window.openNewRecipeModal = () => $('new-recipe-modal').classList.remove('hidden');
window.closeNewRecipeModal = () => $('new-recipe-modal').classList.add('hidden');
function keyFromName(n) { const l = n.toLowerCase(); const it = ITEMS.find(i => l.includes(i.id) || i.name.toLowerCase().split(/[ /(]/).some(w => w.length > 3 && l.includes(w))); return it ? it.id : 'dispensa'; }
window.saveNewCustomRecipe = function () {
  const title = $('new-rec-title').value.trim(), ingT = $('new-rec-ing').value.trim(), stT = $('new-rec-steps').value.trim();
  if (!title || !ingT || !stT) { toast('Servono titolo, ingredienti e procedimento', 'err'); return; }
  const ingredients = ingT.split('\n').filter(Boolean).map(l => { const m = l.match(/^(.*?)[:\-–]\s*([\d.,]+)\s*([a-zA-Z]*)/); const name = (m ? m[1] : l).trim(); return { name, qty: m ? parseFloat(m[2].replace(',', '.')) : 1, unit: m && m[3] ? m[3] : (m ? 'g' : 'q.b.'), key: keyFromName(name) }; });
  const kcal = parseFloat($('new-rec-kcal').value) || 400, taste = $('new-rec-taste').value, style = $('new-rec-style').value;
  const sp = style === 'fit' ? [0.3, 0.45, 0.25] : [0.15, 0.5, 0.35];
  const r = { id: 'cu-' + Date.now(), custom: true, title, taste, style, meal: $('new-rec-meal').value, time: parseInt($('new-rec-time').value) || 15, servings: 1, kcal,
    macros: { p: Math.round(kcal * sp[0] / 4), c: Math.round(kcal * sp[1] / 4), f: Math.round(kcal * sp[2] / 9) }, tags: [], emoji: taste === 'dolce' ? '🍰' : '🍽️',
    gradient: 'from-emerald-600 to-emerald-900', keyIngredients: Array.from(new Set(ingredients.map(i => i.key).filter(k => k !== 'dispensa'))), ingredients, steps: stT.split('\n').filter(Boolean) };
  ST.custom.push(r); save(); closeNewRecipeModal(); ['new-rec-title', 'new-rec-ing', 'new-rec-steps'].forEach(i => $(i).value = ''); renderRecipes(); toast('Ricetta salvata. I macro sono stimati dalle calorie: correggili aprendo la scheda se servono precisi.');
};

/* ---------- COSTRUTTORE MODULARE ---------- */
// valori per 100 g (crudo dove si pesa crudo)
const N = (kcal, p, c, f) => ({ kcal, p, c, f });
const MODS = {
  salato: [
    { id: 'prot', label: '2. Proteina principale', opts: [['pollo', 'Petto di pollo', N(110, 23, 0, 1.5)], ['tacchino', 'Tacchino', N(120, 22, 0, 3)], ['salmone', 'Salmone', N(200, 20, 0, 13)], ['tonno', 'Tonno al naturale', N(110, 25, 0, 1)], ['merluzzo', 'Merluzzo', N(80, 18, 0, 0.7)], ['gamberi', 'Gamberi', N(85, 18, 0, 1)], ['uova', 'Albume + 1 uovo', N(70, 12, 0.5, 2.5)], ['manzo', 'Manzo magro', N(150, 21, 0, 7)], ['ceci', 'Ceci lessati', N(120, 7, 17, 2.5)], ['lenticchie', 'Lenticchie lessate', N(115, 9, 17, 0.5)], ['ricotta', 'Ricotta', N(140, 9, 3, 10)]] },
    { id: 'carb', label: '3. Carboidrato', opts: [['riso', 'Riso (crudo)', N(360, 7, 79, 0.6)], ['pasta', 'Pasta (cruda)', N(355, 12, 72, 1.5)], ['patate', 'Patate', N(80, 2, 17, 0.1)], ['pane', 'Pane', N(260, 9, 49, 3)], ['farro', 'Farro o quinoa (crudo)', N(340, 14, 67, 2.5)], ['piadina', 'Piadina o wrap', N(300, 8, 50, 7)], ['avena', 'Farina d\'avena', N(370, 13, 60, 7)]] },
    { id: 'veg', label: '4. Verdura (150 g)', fixed: 150, opts: [['zucchine', 'Zucchine', N(17, 1.2, 3, 0.3)], ['spinaci', 'Spinaci', N(23, 2.9, 3.6, 0.4)], ['pomodori', 'Pomodori', N(18, 0.9, 3.9, 0.2)], ['broccoli', 'Broccoli', N(34, 2.8, 7, 0.4)], ['funghi', 'Funghi', N(22, 3.1, 3.3, 0.3)], ['melanzane', 'Melanzane', N(25, 1, 6, 0.2)], ['zucca', 'Zucca', N(26, 1, 6.5, 0.1)], ['peperoni', 'Peperoni o carote', N(30, 1, 6, 0.3)], ['rucola', 'Rucola o insalata', N(25, 2.6, 3.7, 0.7)]] },
    { id: 'fat', label: '5. Condimento', opts: [['olio evo', 'Olio extravergine', N(884, 0, 0, 100)], ['avocado', 'Avocado', N(160, 2, 9, 15)], ['parmigiano', 'Parmigiano', N(390, 33, 0, 28)], ['mozzarella', 'Mozzarella', N(250, 18, 1, 19)], ['feta', 'Feta', N(260, 15, 1, 21)], ['mandorle', 'Mandorle o noci', N(600, 21, 7, 52)], ['formaggio spalmabile', 'Formaggio spalmabile', N(250, 6, 4, 24)]] }
  ],
  dolce: [
    { id: 'carb', label: '2. Base', opts: [['avena', 'Fiocchi o farina d\'avena', N(370, 13, 60, 7)], ['farina', 'Farina', N(340, 11, 72, 1)], ['pane', 'Pane o fette biscottate', N(400, 11, 75, 6)], ['biscotti', 'Biscotti secchi o savoiardi', N(420, 8, 77, 9)]] },
    { id: 'prot', label: '3. Parte proteica e cremosa', opts: [['yogurt greco', 'Yogurt greco 0%', N(57, 10, 4, 0)], ['ricotta', 'Ricotta', N(140, 9, 3, 10)], ['uova', 'Albume', N(48, 11, 0.7, 0.2)], ['proteine in polvere', 'Proteine in polvere', N(380, 80, 6, 5)], ['latte', 'Latte', N(64, 3.3, 5, 3.6)], ['mascarpone', 'Mascarpone', N(450, 5, 4, 45)]] },
    { id: 'veg', label: '4. Frutta (100 g)', fixed: 100, opts: [['banana', 'Banana', N(89, 1.1, 23, 0.3)], ['mele', 'Mela o pera', N(52, 0.3, 14, 0.2)], ['frutti di bosco', 'Frutti di bosco', N(45, 1, 10, 0.3)], ['limone', 'Agrumi', N(45, 0.9, 11, 0.1)]] },
    { id: 'fat', label: '5. Topping', opts: [["burro d'arachidi", 'Burro d\'arachidi', N(590, 25, 13, 50)], ['cioccolato fondente', 'Cioccolato fondente', N(550, 8, 30, 43)], ['mandorle', 'Mandorle o nocciole', N(600, 21, 7, 52)], ['cocco', 'Cocco rapè', N(650, 6, 6, 62)], ['miele', 'Miele', N(304, 0, 82, 0)], ['cacao', 'Cacao amaro', N(230, 20, 10, 14)]] }
  ]
};
const modTaste = () => MOD.mode.split('-')[0], modFit = () => MOD.mode.endsWith('fit');
window.setModularOption = function (k, v) {
  if (k === 'mode') {
    MOD.mode = v; MOD.sel = {};
    document.querySelectorAll('.mod-mode-btn').forEach(b => { const on = b.id === 'mod-mode-' + v; b.className = 'mod-mode-btn p-3 rounded-2xl text-xs flex flex-col items-center gap-1 transition-all ' + (on ? 'border-2 border-emerald-600 bg-emerald-50 text-emerald-900 font-bold' : 'border border-slate-200 bg-slate-50 text-slate-700 font-semibold'); });
  } else MOD.sel[k] = v;
  renderModSlots(); generateModularPreview();
};
function modSlots() { return MODS[modTaste()]; }
function pick(slot) { const s = MOD.sel[slot.id]; if (s && slot.opts.find(o => o[0] === s)) return slot.opts.find(o => o[0] === s); return slot.opts.find(o => inPantry(o[0])) || slot.opts[0]; }
function renderModSlots() {
  $('modular-slots-container').innerHTML = modSlots().map(slot => { const cur = pick(slot)[0]; return `<div class="space-y-2"><label class="text-xs font-bold uppercase tracking-wider text-slate-500">${slot.label}</label><div class="flex flex-wrap gap-2">${slot.opts.map(o => `<button onclick="setModularOption('${slot.id}','${o[0].replace(/'/g, "\\'")}')" class="px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${o[0] === cur ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}">${esc(o[1])}${inPantry(o[0]) ? ' ✓' : ''}</button>`).join('')}</div></div>`; }).join('');
}
function buildModular() {
  const K = +$('mod-kcal-slider').value, fit = modFit(), split = fit ? [0.30, 0.45, 0.25] : [0.18, 0.52, 0.30];
  const Pt = K * split[0] / 4, Ct = K * split[1] / 4, Ft = K * split[2] / 9;
  const sl = {}; modSlots().forEach(s => sl[s.id] = { slot: s, o: pick(s) });
  const g = {}, nut = id => sl[id].o[2];
  g.veg = sl.veg.slot.fixed;
  g.prot = Math.min(300, Math.max(30, (Pt - nut('veg').p * g.veg / 100) / (nut('prot').p / 100)));
  if (sl.prot.o[0] === 'proteine in polvere') g.prot = Math.min(g.prot, 40);
  g.carb = Math.min(250, Math.max(fit ? 15 : 25, (Ct - nut('veg').c * g.veg / 100 - nut('prot').c * g.prot / 100) / (nut('carb').c / 100)));
  if (sl.carb.o[0] === 'patate') g.carb = Math.min(500, g.carb);
  const fatNow = ['veg', 'prot', 'carb'].reduce((a, k) => a + nut(k).f * g[k] / 100, 0);
  g.fat = Math.min(80, Math.max(sl.fat.o[0] === 'cacao' ? 5 : 3, (Ft - fatNow) / Math.max(nut('fat').f, 10) * 100));
  Object.keys(g).forEach(k => g[k] = roundQ(g[k]));
  const tot = { p: 0, c: 0, f: 0, kcal: 0 }; Object.keys(g).forEach(k => ['p', 'c', 'f', 'kcal'].forEach(m => tot[m] += nut(k)[m] * g[k] / 100));
  Object.keys(tot).forEach(k => tot[k] = Math.round(tot[k]));
  const method = $('mod-cooking-method').value, names = Object.fromEntries(Object.keys(sl).map(k => [k, sl[k].o[1]]));
  const salato = modTaste() === 'salato';
  const steps = salato ? {
    padella: [`Cuoci ${names.carb.toLowerCase()} secondo il suo tempo di cottura.`, `Rosola ${names.prot.toLowerCase()} in padella antiaderente 6-8 minuti con sale, pepe ed erbe.`, `Aggiungi ${names.veg.toLowerCase()} e salta 3-4 minuti.`, `Unisci tutto e completa con ${names.fat.toLowerCase()} a crudo.`],
    forno: [`Prepara ${names.carb.toLowerCase()} (lessato o a spicchi in teglia).`, `Disponi ${names.prot.toLowerCase()} e ${names.veg.toLowerCase()} in teglia con erbe e spezie.`, 'Inforna a 200°C per 18-20 minuti, gli ultimi 3 in modalità grill.', `Servi con ${names.fat.toLowerCase()}.`],
    airfryer: [`Condisci ${names.prot.toLowerCase()} e ${names.veg.toLowerCase()} con spezie, senza olio.`, 'Cuoci in friggitrice ad aria a 190°C per 12 minuti, scuotendo il cestello a metà.', `Prepara ${names.carb.toLowerCase()}.`, `Componi il piatto e aggiungi ${names.fat.toLowerCase()} a crudo.`],
    freddo: [`Usa ${names.carb.toLowerCase()} già cotto e freddo.`, `Taglia ${names.veg.toLowerCase()} e unisci ${names.prot.toLowerCase()} già pronto (tonno, ceci, salmone affumicato o pollo avanzato).`, `Componi la bowl e condisci con ${names.fat.toLowerCase()}, limone, sale e pepe.`]
  }[method] : {
    padella: [`Mescola ${names.carb.toLowerCase()} con ${names.prot.toLowerCase()} fino a una pastella omogenea (aggiungi un goccio di latte se troppo densa).`, 'Cuoci in padella antiaderente a fuoco medio-basso 2-3 minuti per lato.', `Completa con ${names.veg.toLowerCase()} e ${names.fat.toLowerCase()}.`],
    forno: [`Unisci ${names.carb.toLowerCase()}, ${names.prot.toLowerCase()} e metà ${names.veg.toLowerCase()} schiacciata o a pezzi.`, 'Versa in uno stampino e inforna a 175°C per 20-22 minuti.', `Lascia intiepidire e completa con ${names.fat.toLowerCase()}.`],
    airfryer: [`Mescola ${names.carb.toLowerCase()} e ${names.prot.toLowerCase()} in una ciotola.`, 'Versa in uno stampino e cuoci in friggitrice ad aria a 170°C per 11-12 minuti.', `Servi con ${names.veg.toLowerCase()} e ${names.fat.toLowerCase()}.`],
    freddo: [`Alterna in un bicchiere ${names.prot.toLowerCase()}, ${names.carb.toLowerCase()} e ${names.veg.toLowerCase()}.`, `Completa con ${names.fat.toLowerCase()}.`, 'Lascia riposare in frigo 10 minuti (o tutta la notte, versione overnight).']
  }[method];
  const order = salato ? ['prot', 'carb', 'veg', 'fat'] : ['carb', 'prot', 'veg', 'fat'];
  return { K, tot, steps, method, ingredients: order.map(k => ({ name: sl[k].o[1], qty: g[k], unit: sl[k].o[0] === 'latte' ? 'ml' : 'g', key: sl[k].o[0] })), names };
}
let LAST_MOD = null;
window.generateModularPreview = function () {
  $('mod-kcal-label').textContent = $('mod-kcal-slider').value + ' kcal';
  const R = LAST_MOD = buildModular(), t = R.tot, title = modularTitle(R);
  $('modular-result-card').innerHTML = `<div><p class="text-xs font-bold uppercase tracking-wider text-emerald-700">Il tuo piatto su misura</p><h3 class="text-xl font-bold text-slate-900 mt-1">${esc(title)}</h3></div>
   <div class="grid grid-cols-4 gap-2 text-center text-xs"><div class="bg-slate-50 rounded-2xl py-2.5"><b class="block text-base">${t.kcal}</b>kcal</div><div class="bg-emerald-50 rounded-2xl py-2.5"><b class="block text-base text-emerald-700">${t.p}g</b>P</div><div class="bg-amber-50 rounded-2xl py-2.5"><b class="block text-base text-amber-700">${t.c}g</b>C</div><div class="bg-rose-50 rounded-2xl py-2.5"><b class="block text-base text-rose-700">${t.f}g</b>F</div></div>
   <ul class="divide-y divide-slate-100">${R.ingredients.map(i => `<li class="flex justify-between py-2 text-sm"><span>${esc(i.name)}${inPantry(i.key) ? ' <span class="text-emerald-600">✓</span>' : ''}</span><b>${i.qty} ${i.unit}</b></li>`).join('')}</ul>
   <ol class="space-y-2">${R.steps.map((s, n) => `<li class="flex gap-2.5 text-sm"><span class="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">${n + 1}</span><span>${esc(s)}</span></li>`).join('')}</ol>
   ${Math.abs(t.kcal - R.K) > R.K * 0.12 ? `<p class="text-xs text-amber-700">Con questi ingredienti arrivo a ${t.kcal} kcal invece di ${R.K}: cambia un componente per avvicinarti.</p>` : ''}
   <button onclick="saveModular()" class="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm">Salva nel ricettario</button>`;
};
function modularTitle(R) { const n = R.names; return modTaste() === 'salato' ? `${n.prot} con ${n.carb.replace(/ \(.*\)/, '').toLowerCase()} e ${n.veg.toLowerCase()}` : `${n.carb.replace(/ \(.*\)/, '')} con ${n.prot.toLowerCase()} e ${n.veg.toLowerCase()}`; }
window.saveModular = function (fromAI) {
  const R = LAST_MOD || buildModular(), t = R.tot, salato = modTaste() === 'salato';
  const r = { id: 'cu-' + Date.now(), custom: true, title: (fromAI ? fromAI + ': ' : '') + modularTitle(R), taste: modTaste(), style: modFit() ? 'fit' : 'classica',
    meal: salato ? (t.kcal < 300 ? 'snack' : 'pranzo') : (t.kcal < 300 ? 'snack' : 'colazione'), time: { padella: 12, forno: 25, airfryer: 15, freddo: 5 }[R.method], servings: 1,
    kcal: t.kcal, macros: { p: t.p, c: t.c, f: t.f }, tags: [t.p > 20 && 'high-protein', t.c < 25 && 'low-carb', R.method === 'freddo' || R.method === 'padella' ? 'rapida' : null].filter(Boolean),
    emoji: salato ? '🥗' : '🥞', gradient: 'from-emerald-600 to-emerald-900', keyIngredients: R.ingredients.map(i => i.key), ingredients: R.ingredients, steps: R.steps };
  ST.custom.push(r); save(); renderRecipes(); toast('Salvata nel ricettario'); return r;
};

/* ---------- CHEF AI ---------- */
window.generateAIRecipe = async function () {
  const prompt = $('ai-custom-prompt').value.trim(); if (!prompt) { toast('Scrivi cosa hai e cosa vuoi ottenere', 'err'); return; }
  const btn = $('btn-ai-generate'), msg = $('ai-status-msg'); btn.disabled = true; msg.classList.remove('hidden'); msg.textContent = 'Lo chef sta preparando la ricetta…';
  try {
    const r = await fetch('/api/chef', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, pantry: ST.pantry.map(itemName), target: ST.target }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.recipe) throw new Error(j.error || 'offline');
    const x = j.recipe, rec = { id: 'ai-' + Date.now(), custom: true, title: x.title, taste: x.taste === 'dolce' ? 'dolce' : 'salato', style: x.style === 'classica' ? 'classica' : 'fit', meal: MEAL[x.meal] ? x.meal : 'pranzo',
      time: +x.time || 15, servings: 1, kcal: Math.round(+x.kcal || 0), macros: { p: Math.round(+x.p || 0), c: Math.round(+x.c || 0), f: Math.round(+x.f || 0) }, tags: (x.tags || []).filter(t => TAG[t]),
      emoji: x.emoji || '✨', gradient: 'from-emerald-600 to-emerald-900', ingredients: (x.ingredients || []).map(i => ({ name: i.name, qty: +i.qty || 0, unit: i.unit || 'g', key: keyFromName(i.name) })), steps: x.steps || [], swapNote: x.swapNote || '' };
    rec.keyIngredients = Array.from(new Set(rec.ingredients.map(i => i.key).filter(k => k !== 'dispensa')));
    ST.custom.push(rec); save(); renderRecipes(); msg.textContent = 'Ricetta creata e salvata nel ricettario.'; openRecipeModal(rec.id);
  } catch (e) {
    // Senza AI: lo chef interpreta la richiesta e usa il costruttore modulare.
    const l = prompt.toLowerCase(), dolce = /dolc|torta|pancake|biscott|colazione dolce|dessert|cioccolat|cacao|crema/.test(l);
    const classico = /classic|tradizional|della nonna/.test(l);
    setModularOption('mode', (dolce ? 'dolce' : 'salato') + '-' + (classico ? 'classico' : 'fit'));
    modSlots().forEach(s => { const o = s.opts.find(o => l.includes(o[0]) || o[1].toLowerCase().split(/[ ,o]+/).some(w => w.length > 3 && l.includes(w))); if (o) MOD.sel[s.id] = o[0]; });
    $('mod-cooking-method').value = /friggitrice|air ?fryer/.test(l) ? 'airfryer' : /forno|gratin/.test(l) ? 'forno' : /fredd|bowl|senza cottura/.test(l) ? 'freddo' : 'padella';
    const k = l.match(/(\d{3})\s*kcal/); if (k) $('mod-kcal-slider').value = Math.min(900, Math.max(200, +k[1]));
    renderModSlots(); generateModularPreview(); const rec = saveModular('Chef');
    msg.textContent = 'Creata con il costruttore modulare in base alla tua richiesta (l\'AI non è ancora attiva sul server).'; openRecipeModal(rec.id);
  } finally { btn.disabled = false; }
};

/* ---------- MENU SETTIMANALE ---------- */
function renderPlanner() {
  const opts = slot => allRecipes().filter(r => slot === 'colazione' ? ['colazione', 'snack'].includes(r.meal) : slot === 'spuntino' ? ['snack', 'dessert', 'colazione'].includes(r.meal) : ['pranzo', 'secondo'].includes(r.meal));
  $('weekly-planner-grid').innerHTML = DAYS.map((d, i) => {
    const day = ST.plan[i] || {}; const kcal = SLOTS.reduce((a, s) => { const r = day[s[0]] && byId(day[s[0]]); return a + (r ? scaleFor(r).est.kcal : 0); }, 0);
    return `<div class="rounded-2xl border border-slate-200 p-3"><div class="flex items-center justify-between mb-2"><b class="text-sm text-slate-900">${d}</b><span class="text-xs text-slate-500">${kcal ? kcal + ' kcal' : ''}</span></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">${SLOTS.map(s => { const cur = day[s[0]] || ''; return `<label class="text-[11px] font-semibold text-slate-500">${s[1]}<select onchange="setPlan(${i},'${s[0]}',this.value)" class="mt-1 w-full p-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800"><option value="">—</option>${opts(s[0]).map(r => `<option value="${r.id}" ${r.id === cur ? 'selected' : ''}>${esc(r.title)}</option>`).join('')}</select>${cur && byId(cur) ? `<button onclick="openRecipeModal('${cur}')" class="mt-1 text-[11px] text-emerald-700 font-bold underline">Apri</button>` : ''}</label>`; }).join('')}</div></div>`;
  }).join('');
}
window.setPlan = function (d, s, id) { ST.plan[d] = ST.plan[d] || {}; if (id) { ST.plan[d][s] = id; diaryAdd(byId(id), d, s); } else { delete ST.plan[d][s]; if (EMBED) parent.postMessage({ t: 'rc-diary-remove', dayIdx: +d, slot: s }, '*'); } save(); renderPlanner(); renderShopping(); };
window.autoFillWeeklyPlan = function (kind) {
  const R = allRecipes(), pickR = (f, seed) => { const L = R.filter(f); return L.length ? L[(seed * 7 + 3) % L.length].id : ''; };
  for (let d = 0; d < 7; d++) {
    const classicDay = kind === 'misto' && (d === 5 || d === 6 || d === 2);
    const st = r => kind === 'fit' ? r.style === 'fit' : classicDay ? true : r.style === 'fit';
    ST.plan[d] = {
      colazione: pickR(r => r.meal === 'colazione' && st(r), d),
      pranzo: pickR(r => r.meal === 'pranzo' && st(r) && (!classicDay || r.style === 'classica' || d !== 6), d + 1),
      spuntino: pickR(r => (r.meal === 'snack' || (r.meal === 'dessert' && r.style === 'fit')) && st(r), d + 2),
      cena: pickR(r => r.meal === 'secondo' && st(r), d + 3)
    };
  }
  save(); renderPlanner(); renderShopping();
  if (EMBED) { const items = []; Object.keys(ST.plan).forEach(d => Object.keys(ST.plan[d]).forEach(s => { const r = byId(ST.plan[d][s]); if (r) items.push(diaryPayload(r, d, s)); })); if (items.length) parent.postMessage({ t: 'rc-diary-plan', items }, '*'); }
  toast(kind === 'fit' ? 'Settimana Fit compilata' : 'Settimana mista compilata: 3 giorni con un piatto classico');
};
window.clearWeeklyPlan = function () { ST.plan = {}; save(); renderPlanner(); renderShopping(); if (EMBED) parent.postMessage({ t: 'rc-diary-plan-clear' }, '*'); };

/* ---------- LISTA DELLA SPESA ---------- */
function shoppingItems() {
  const agg = {};
  Object.values(ST.plan).forEach(day => Object.values(day).forEach(id => {
    const r = byId(id); if (!r) return; const sc = scaleFor(r);
    scaledIngredients(r, sc).forEach(i => { if (i.key === 'dispensa' || inPantry(i.key)) return; const g = i.unit === 'pz' ? i.qty * EGG_G : i.qty, u = i.unit === 'ml' ? 'ml' : 'g'; const k = i.key + '|' + u; (agg[k] = agg[k] || { id: 'p:' + k, name: itemName(i.key), qty: 0, unit: u }).qty += g; });
  }));
  Object.values(agg).forEach(a => { a.qty = roundQ(a.qty); }); return Object.values(agg).sort((a, b) => a.name.localeCompare(b.name)).concat(ST.shop.extra);
}
function renderShopping() {
  const L = shoppingItems(), open = L.filter(i => !ST.shop.checked[i.id]).length;
  $('badge-shopping-count').textContent = open;
  $('shopping-list-container').innerHTML = L.length ? L.map(i => `<label class="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 cursor-pointer"><input type="checkbox" ${ST.shop.checked[i.id] ? 'checked' : ''} onchange="toggleShop('${i.id.replace(/'/g, "\\'")}')" class="w-4 h-4 accent-emerald-600"><span class="flex-1 text-sm ${ST.shop.checked[i.id] ? 'line-through text-slate-400' : 'text-slate-800'}">${esc(i.name)}</span>${i.qty ? `<b class="text-xs text-slate-600 whitespace-nowrap">${Math.round(i.qty)} ${esc(i.unit)}</b>` : ''}</label>`).join('')
    : '<p class="text-sm text-slate-500 p-2">La lista si riempie da sola quando metti ricette nel menu della settimana. Gli alimenti che hai già in dispensa sono esclusi.</p>';
}
window.toggleShop = function (id) { ST.shop.checked[id] = !ST.shop.checked[id]; save(); renderShopping(); };
window.addCustomShopItem = function () { const v = $('custom-shop-input').value.trim(); if (!v) return; ST.shop.extra.push({ id: 'x' + Date.now(), name: v, qty: 0, unit: '' }); $('custom-shop-input').value = ''; save(); renderShopping(); };
window.clearShoppingList = function () { ST.shop = { checked: {}, extra: [] }; ST.plan = ST.plan || {}; save(); renderShopping(); toast('Lista svuotata (il menu resta: le voci del menu tornano se non le spunti)'); };
window.copyShoppingList = async function () {
  const L = shoppingItems().filter(i => !ST.shop.checked[i.id]);
  const txt = 'Lista della spesa\n' + L.map(i => `- ${i.name}${i.qty ? ': ' + Math.round(i.qty) + ' ' + i.unit : ''}`).join('\n');
  try { await navigator.clipboard.writeText(txt); toast('Copiata: incollala su WhatsApp'); }
  catch (e) { window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank'); }
};

/* ---------- NAVIGAZIONE ---------- */
window.switchTab = function (t) {
  ['ricettario', 'dispensa', 'modulare', 'planner'].forEach(k => {
    $('tab-' + k).classList.toggle('hidden', k !== t);
    const d = $('nav-' + k), m = $('mob-nav-' + k), on = k === t;
    if (d) { d.classList.toggle('bg-white', on); d.classList.toggle('text-emerald-700', on); d.classList.toggle('shadow-sm', on); d.classList.toggle('text-slate-600', !on); }
    if (m) { m.classList.toggle('text-emerald-700', on); m.classList.toggle('font-semibold', on); m.classList.toggle('text-slate-600', !on); }
  });
  if (t === 'modulare') { renderModSlots(); generateModularPreview(); }
  if (t === 'planner') { renderPlanner(); renderShopping(); }
  if (!EMBED) window.scrollTo({ top: 0, behavior: 'smooth' }); else parent.postMessage({ t: 'rc-top' }, '*');
  icons(); post();
};

/* ---------- INTEGRAZIONE CON L'APP ---------- */
// L'app passa il target del pasto dal piano (?kcal=&p=&c=&f=&lab=) e riceve l'altezza per l'iframe.
function post() { if (EMBED) requestAnimationFrame(() => parent.postMessage({ t: 'rc-h', h: document.documentElement.scrollHeight }, '*')); }
if (EMBED) {
  document.body.classList.add('embed');
  new ResizeObserver(post).observe(document.body);
  const k = +Q.get('kcal');
  if (k) {
    const p = +Q.get('p'), c = +Q.get('c'), f = +Q.get('f'), lab = Q.get('lab') || 'Dal tuo piano';
    const box = document.querySelector('[onclick^="setMacroPreset(350"]').parentElement;
    let plan = []; try { plan = JSON.parse(Q.get('plan') || '[]'); } catch (e) {}
    if (!Array.isArray(plan) || !plan.length) plan = [{ n: lab, kcal: k, p, c, f }];
    box.insertAdjacentHTML('afterbegin', plan.map(m => `<button onclick="setMacroPreset(${+m.kcal}, ${+m.p}, ${+m.c}, ${+m.f})" class="px-2.5 py-1 rounded-xl text-[11px] font-bold ${+m.kcal === k && m.n === lab ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-emerald-950/40 text-emerald-100 border-emerald-400/40'} border transition-all">🎯 ${esc(m.n)} (${+m.kcal} kcal)</button>`).join(''));
    ST.target = { kcal: k, p, c, f }; ST.calc = true; save();
  }
}

/* ---------- AVVIO ---------- */
renderMacroLabels(); renderPantry(); renderRecipes(); renderModSlots(); generateModularPreview(); renderPlanner(); renderShopping(); icons();
})();
