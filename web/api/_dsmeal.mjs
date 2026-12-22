// Piano alimentare "come lo fa il coach": si parte da un suo modello o da un suo piano recente (con giornate, alimenti veri
// dal database, alternative per ogni alimento e pasti alternativi) e lo si porta ai macro del nuovo cliente.
// L'AI sceglie la base, le giornate e i target; i grammi li calcola questo modulo, così le alternative restano isocaloriche
// e niente viene inventato. Usato da generate.mjs solo per i coach che hanno scritto il loro metodo (profiles.ai.progr).
import { SB, hdr } from './_sb.mjs';

const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const r1 = v => Math.round(v * 10) / 10;
const clone = o => JSON.parse(JSON.stringify(o));
const foodsOf = m => (Array.isArray(m && m.foods) ? m.foods : []);

// basi: modelli del coach (nutrition_templates kind plan) + i suoi piani più recenti dei clienti
export async function loadBases(token, proId, opt = {}) {
  const H = hdr(token), out = [];
  const [t, m] = await Promise.all([
    fetch(`${SB}/rest/v1/nutrition_templates?pro_id=eq.${proId}&kind=eq.plan&select=id,name,data,updated_at&order=updated_at.desc&limit=40`, { headers: H }).then(r => r.ok ? r.json() : []).catch(() => []),
    fetch(`${SB}/rest/v1/meal_plans?pro_id=eq.${proId}&select=client_id,plan,updated_at&order=updated_at.desc&limit=${opt.recent || 10}`, { headers: H }).then(r => r.ok ? r.json() : []).catch(() => [])
  ]);
  const ids = [...new Set(m.map(x => x.client_id))];
  let names = {};
  if (ids.length) { const p = await fetch(`${SB}/rest/v1/profiles?id=in.(${ids.join(',')})&select=id,name`, { headers: H }).then(r => r.ok ? r.json() : []).catch(() => []); p.forEach(x => { names[x.id] = x.name || ''; }); }
  const ok = P => P && typeof P === 'object' && ((Array.isArray(P.days) && P.days.some(d => (d.meals || []).some(mm => foodsOf(mm).length))) || (Array.isArray(P.meals) && P.meals.some(mm => foodsOf(mm).length)));
  t.forEach(x => { if (ok(x.data) && !/^BOZZA\b/i.test(x.name || '')) out.push({ key: 't' + x.id, name: x.name || (x.data && x.data.name) || 'Modello', plan: x.data, who: '' }); });
  m.forEach(x => { if (ok(x.plan) && x.client_id !== opt.skip) out.push({ key: 'm' + out.length, name: (x.plan && x.plan.name) || 'Piano di ' + (names[x.client_id] || 'cliente'), plan: x.plan, who: names[x.client_id] || '', recent: x.updated_at }); });
  return out;
}

const daysOf = P => Array.isArray(P.days) && P.days.length ? P.days : [{ n: 'Giornata', meals: P.meals || [], p: P.p, c: P.c, f: P.f, kcal: P.kcal, note: P.note }];
const tot = f => ({ p: n(f.p) * n(f.g) / 100, c: n(f.c) * n(f.g) / 100, f: n(f.f) * n(f.g) / 100 });
const kc = x => x.p * 4 + x.c * 4 + x.f * 9;

// riassunto delle basi per l'AI (corto: nome, macro, giornate, pasti, quante alternative)
export function summarize(bases) {
  return bases.map(b => {
    const D = daysOf(b.plan);
    const d0 = D[0] || {}, meals = (d0.meals || []).map(m => m.n).filter(Boolean).slice(0, 8);
    const alts = D.reduce((s, d) => s + (d.meals || []).reduce((a, m) => a + foodsOf(m).reduce((q, f) => q + (f.alts || []).length, 0) + (m.opts || []).length, 0), 0);
    const P = b.plan;
    return `${b.key} | ${String(b.name).slice(0, 140)} | ${Math.round(n(P.kcal) || kc({ p: n(P.p), c: n(P.c), f: n(P.f) }))} kcal P${Math.round(n(P.p))} C${Math.round(n(P.c))} G${Math.round(n(P.f))} | giornate: ${D.map((d, i) => `[${i}] ${String(d.n || 'Giornata').slice(0, 70)}`).join('; ')} | pasti: ${meals.join(', ')} | ${alts} alternative${b.recent ? ' | recente' : ''}`;
  }).join('\n');
}

const dom = f => { const p = n(f.p) * 4, c = n(f.c) * 4, g = n(f.f) * 9, t = p + c + g; if (t < 15) return 'x'; return p >= c && p >= g ? 'p' : c >= g ? 'c' : 'f'; };
const roundG = (g, u) => { if (g <= 0) return 0; if (u && u !== 'g' && u !== 'ml') return Math.max(1, Math.round(g)); return g >= 40 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g)); };
const hmScale = (hm, k) => { const m = String(hm || '').match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/); if (!m || Math.abs(k - 1) < 0.08) return hm; const v = Math.round(n(m[1]) * k * 2) / 2; return v > 0 ? `${String(v).replace('.', ',')} ${m[2]}`.trim() : undefined; };
function setG(f, k) { // nuovi grammi e totali (tp/tc/tf/tk come nei piani importati)
  const g = roundG(n(f.g) * k, f.u); f.g = g; const t = tot(f); f.tp = r1(t.p); f.tc = r1(t.c); f.tf = r1(t.f); f.tk = r1(kc(t));
  if (f.hm != null) { const h = hmScale(f.hm, k); if (h) f.hm = h; else delete f.hm; }
}
function mealTot(m) { const s = { p: 0, c: 0, f: 0 }; foodsOf(m).forEach(f => { const t = tot(f); s.p += t.p; s.c += t.c; s.f += t.f; }); m.p = Math.round(s.p); m.c = Math.round(s.c); m.f = Math.round(s.f); m.kcal = Math.round(kc(s)); m.fk = m.kcal; return s; }
const dayTot = d => (d.meals || []).reduce((s, m) => { const t = mealTot(m); s.p += t.p; s.c += t.c; s.f += t.f; return s; }, { p: 0, c: 0, f: 0 });

// porta una giornata ai macro voluti: fattori separati per alimenti proteici, glucidici e lipidici (Gauss-Seidel con limiti)
export function scaleDay(day, T) {
  const cats = { p: [], c: [], f: [], x: [] };
  (day.meals || []).forEach(m => foodsOf(m).forEach(f => cats[dom(f)].push(f)));
  const sum = (L, mac) => L.reduce((s, f) => s + tot(f)[mac], 0);
  const A = {}; ['p', 'c', 'f', 'x'].forEach(k => { A[k] = { p: sum(cats[k], 'p'), c: sum(cats[k], 'c'), f: sum(cats[k], 'f') }; });
  const x = { p: 1, c: 1, f: 1 }, lo = 0.35, hi = 2.6;
  for (let it = 0; it < 40; it++) for (const k of ['p', 'c', 'f']) {
    if (!A[k][k]) continue;
    const others = ['p', 'c', 'f'].filter(j => j !== k).reduce((s, j) => s + A[j][k] * x[j], 0) + A.x[k];
    x[k] = Math.min(hi, Math.max(lo, (n(T[k]) - others) / A[k][k]));
  }
  const old = new Map(); (day.meals || []).forEach(m => old.set(m, kc(foodsOf(m).reduce((s, f) => { const t = tot(f); s.p += t.p; s.c += t.c; s.f += t.f; return s; }, { p: 0, c: 0, f: 0 }))));
  (day.meals || []).forEach(m => {
    foodsOf(m).forEach(f => { const k = x[dom(f)] || 1; setG(f, k); (f.alts || []).forEach(a => setG(a, k)); });
    const before = old.get(m) || 0; mealTot(m); const ratio = before > 0 ? m.kcal / before : 1;
    (m.opts || []).forEach(o => { foodsOf(o).forEach(f => { setG(f, ratio); (f.alts || []).forEach(a => setG(a, ratio)); }); mealTot(o); });
  });
  const real = dayTot(day);
  day.p = Math.round(n(T.p)); day.c = Math.round(n(T.c)); day.f = Math.round(n(T.f)); day.kcal = Math.round(kc(T));
  day.real = { p: Math.round(real.p), c: Math.round(real.c), f: Math.round(real.f), kcal: Math.round(kc(real)) };
  return x;
}

// toglie alimenti da evitare (intolleranze, gusti): nelle alternative si eliminano, un alimento principale lascia il posto alla sua prima alternativa buona
function avoid(day, words) {
  const W = (words || []).map(w => String(w || '').toLowerCase().trim()).filter(w => w.length >= 3); if (!W.length) return 0;
  const bad = f => { const s = String(f.n || f.name || '').toLowerCase(); return W.some(w => s.includes(w)); };
  let k = 0;
  const fix = L => L.map(f => {
    if (Array.isArray(f.alts)) { const b = f.alts.length; f.alts = f.alts.filter(a => !bad(a)); k += b - f.alts.length; }
    if (!bad(f)) return f; k++;
    const alt = (f.alts || [])[0]; if (!alt) return null;
    const rest = f.alts.slice(1); const nf = { ...alt, alts: rest }; return nf;
  }).filter(Boolean);
  (day.meals || []).forEach(m => { m.foods = fix(foodsOf(m)); (m.opts || []).forEach(o => { o.foods = fix(foodsOf(o)); }); m.opts = (m.opts || []).filter(o => foodsOf(o).length); });
  day.meals = (day.meals || []).filter(m => foodsOf(m).length || (m.opts || []).length || /arco della giornata/i.test(m.n || ''));
  return k;
}

// sostituisce il nome del cliente della base con quello nuovo (note scritte per un'altra persona)
function rename(s, from, to) {
  s = String(s || ''); if (!from) return s;
  const parts = String(from).trim().split(/\s+/).filter(p => p.length >= 3);
  const full = String(from).trim(); const first = parts[0] || '', tFirst = String(to || '').trim().split(/\s+/)[0] || '';
  if (full) s = s.split(full).join(to || '');
  if (first) s = s.replace(new RegExp('\\b' + first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'), tFirst);
  return s;
}
function renameAll(o, from, to) { if (!from) return o; const walk = v => { if (Array.isArray(v)) return v.map(walk); if (v && typeof v === 'object') { for (const k of Object.keys(v)) { if (['n', 'name', 'note'].includes(k) && typeof v[k] === 'string') v[k] = rename(v[k], from, to); else if (typeof v[k] === 'object') v[k] = walk(v[k]); } return v; } return v; }; return walk(o); }

const hasFoods = d => !!(d && (d.meals || []).some(m => (m.foods || []).length));
// "… - Mese Anno" nel nome: sempre il mese di partenza vero (l'AI a volte inventa la data)
const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
export function monthNow(name, at) { const d = at || new Date(); const m = MESI[d.getMonth()] + ' ' + d.getFullYear();
  const rx = new RegExp('(' + MESI.join('|') + ')\\s+\\d{4}\\s*$', 'i'); return rx.test(name) ? name.replace(rx, m) : name; }
/* choice: { base, name, note, days: [{ from, n, p, c, f, note }], avoid: [parole] }  →  piano completo */
const breakfastCount = P => Math.min(...daysOf(P).map(d => { const m = (d.meals || []).find(x => /colazion/i.test(x.n || '')); return m ? 1 + (m.opts || []).filter(o => foodsOf(o).length).length : 0; }));
function fillBreakfast(P, bases, want, avoidWords) {
  if (!want || breakfastCount(P) >= want) return;
  const bad = f => (avoidWords || []).some(w => String(f.n || f.name || '').toLowerCase().includes(String(w).toLowerCase()));
  const sig = m => foodsOf(m).map(f => String(f.n || f.name || '').toLowerCase()).sort().join('|');
  const pool = [];
  for (const b of bases) for (const d of daysOf(b.plan)) for (const m of d.meals || []) if (/colazion/i.test(m.n || '')) { pool.push(m); (m.opts || []).forEach(o => pool.push(o)); }
  for (const d of daysOf(P)) { const m = (d.meals || []).find(x => /colazion/i.test(x.n || '')); if (!m) continue; m.opts = m.opts || [];
    const seen = new Set([sig(m), ...m.opts.map(sig)]);
    for (const cand of pool) { if (1 + m.opts.length >= want) break; const foods = foodsOf(cand); if (!foods.length || foods.some(bad) || seen.has(sig(cand))) continue;
      const o = clone(cand); const before = kc(foods.reduce((a, f) => { const t = tot(f); a.p += t.p; a.c += t.c; a.f += t.f; return a; }, { p: 0, c: 0, f: 0 })); const ratio = before > 0 && m.kcal ? m.kcal / before : 1;
      foodsOf(o).forEach(f => { setG(f, ratio); (f.alts || []).forEach(a => setG(a, ratio)); }); mealTot(o); o.n = o.n || 'Colazione alternativa'; m.opts.push(o); seen.add(sig(o)); }
  }
}
export function build(bases, choice, clientName, opt = {}) {
  const b = bases.find(x => x.key === String(choice.base)) || bases[0]; if (!b) throw new Error('nessun piano o modello del coach da cui partire');
  const src = renameAll(clone(b.plan), b.who, clientName), D0 = daysOf(src);
  const want = (Array.isArray(choice.days) && choice.days.length ? choice.days : D0.map((d, i) => ({ from: i }))).slice(0, 8);
  let removed = 0;
  const days = want.map((w, i) => {
    let d0 = D0[Math.max(0, Math.min(D0.length - 1, Math.round(n(w.from))))] || D0[0];
    if (!hasFoods(d0)) d0 = D0.find(hasFoods) || d0; // giornata della base senza alimenti: parto da una che li ha
    const d = clone(d0);
    if (w.n) d.n = String(w.n).slice(0, 120); if (w.note) d.note = String(w.note).slice(0, 2000);
    removed += avoid(d, choice.avoid);
    const T = { p: n(w.p) || n(d.p), c: n(w.c) || n(d.c), f: n(w.f) || n(d.f) };
    scaleDay(d, T);
    return d;
  });
  const P = { ...src, days, meals: days[0].meals, p: days[0].p, c: days[0].c, f: days[0].f, kcal: days[0].kcal };
  fillBreakfast(P, bases, Math.max(0, Math.round(n(opt.breakfast || choice.breakfast))), [...(choice.avoid || []), ...(opt.avoid || [])]);
  delete P.cp_id; delete P.cp_history; delete P.v; delete P.weeks; delete P.prog; delete P.nweeks; delete P.start; delete P.autosave;
  if (choice.name) P.name = monthNow(String(choice.name).slice(0, 200)); if (choice.note) P.note = String(choice.note).slice(0, 3000);
  P.src = 'ai-' + b.key; P.base = { key: b.key, name: b.name };
  return { plan: P, base: b, removed };
}
