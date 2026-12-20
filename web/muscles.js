/* Gruppi muscolari e percentuali di coinvolgimento degli esercizi (colonna exercises.muscles, step 70).
   Forma salvata: [{ m: 'Quadricipiti', p: 45 }, ...] con p interi e somma 100, ordinati dal più coinvolto.
   window.MUSCLES.LIST = nomi fissi (li usano editor esercizi e builder per volume assoluto/relativo).
   window.MUSCLES.norm(arr) = ripulisce, unisce doppioni e riporta la somma a 100.
   window.MUSCLES.suggest(pattern) = proposta di partenza per uno schema motorio (valori medi da EMG e studi di ipertrofia). */
(() => {
const LIST = ['Quadricipiti', 'Glutei', 'Ischiocrurali', 'Adduttori', 'Abduttori', "Flessori d'anca", 'Polpacci', 'Tibiali', 'Pettorali', 'Dorsali', 'Trapezio e romboidi', 'Deltoidi anteriori', 'Deltoidi laterali', 'Deltoidi posteriori', 'Cuffia dei rotatori', 'Dentato anteriore', 'Bicipiti', 'Tricipiti', 'Avambracci', 'Addominali', 'Obliqui', 'Lombari', 'Collo'];
const P = s => s.split(',').map(t => { const [m, p] = t.split(':'); return { m: m.trim(), p: +p }; });
// proposte per schema motorio: il coach le corregge esercizio per esercizio
const DEF = {
  'accosciata': P('Quadricipiti:45,Glutei:25,Adduttori:12,Lombari:8,Ischiocrurali:5,Polpacci:3,Addominali:2'),
  "estensione d'anca": P('Ischiocrurali:45,Glutei:30,Lombari:12,Adduttori:10,Avambracci:3'),
  "spinta d'anca": P('Glutei:60,Quadricipiti:14,Ischiocrurali:12,Adduttori:10,Lombari:4'),
  'flessione di ginocchio': P('Ischiocrurali:90,Polpacci:10'),
  'estensione di ginocchio': P('Quadricipiti:100'),
  "abduzione d'anca": P('Abduttori:70,Glutei:30'),
  "adduzione d'anca": P('Adduttori:100'),
  'flessione plantare': P('Polpacci:100'),
  'spinta orizzontale': P('Pettorali:55,Tricipiti:25,Deltoidi anteriori:20'),
  'croci': P('Pettorali:80,Deltoidi anteriori:15,Bicipiti:5'),
  'pullover': P('Pettorali:40,Dorsali:40,Tricipiti:15,Addominali:5'),
  'spinta verticale': P('Deltoidi anteriori:45,Tricipiti:27,Deltoidi laterali:20,Trapezio e romboidi:8'),
  'tirata verticale': P('Dorsali:50,Bicipiti:18,Trapezio e romboidi:15,Deltoidi posteriori:7,Avambracci:6,Addominali:4'),
  'tirata orizzontale': P('Dorsali:40,Trapezio e romboidi:25,Bicipiti:16,Deltoidi posteriori:11,Avambracci:5,Lombari:3'),
  'alzata': P('Deltoidi laterali:75,Trapezio e romboidi:12,Deltoidi anteriori:8,Cuffia dei rotatori:5'),
  'flessione di gomito': P('Bicipiti:85,Avambracci:15'),
  'estensione di gomito': P('Tricipiti:100'),
  'polso e presa': P('Avambracci:100'),
  'core': P('Addominali:70,Obliqui:20,Lombari:10'),
  'rotazioni (cuffia dei rotatori)': P('Cuffia dei rotatori:75,Deltoidi posteriori:20,Trapezio e romboidi:5'),
  'controllo scapolare': P('Trapezio e romboidi:50,Dentato anteriore:30,Cuffia dei rotatori:20'),
  'rinforzo cervicale': P('Collo:100'),
  'piede e caviglia': P('Polpacci:60,Tibiali:40')
};
// schemi motori proposti a chi non ha ancora un albero di categorie
const PATTERNS = ['Accosciata', "Estensione d'Anca", "Spinta d'Anca", 'Flessione di Ginocchio', 'Estensione di Ginocchio', "Abduzione d'Anca", "Adduzione d'Anca", 'Flessione Plantare', 'Spinta Orizzontale', 'Spinta Verticale', 'Croci', 'Pullover', 'Tirata Orizzontale', 'Tirata Verticale', 'Alzata', 'Flessione di Gomito', 'Estensione di Gomito', 'Polso e Presa', 'Core', 'Rotazioni (Cuffia dei Rotatori)', 'Controllo Scapolare', 'Rinforzo Cervicale', 'Piede e Caviglia'];
const low = s => String(s || '').toLowerCase().trim();
function norm(arr) {
  const acc = new Map();
  (Array.isArray(arr) ? arr : []).forEach(x => { const m = String(x && (x.m || x.g || x.name) || '').trim(); const p = Math.max(0, +(x && (x.p ?? x.pct)) || 0); if (m && p > 0) acc.set(m, (acc.get(m) || 0) + p); });
  const tot = [...acc.values()].reduce((a, b) => a + b, 0); if (!tot) return [];
  // riporta a 100 con il metodo dei resti più grandi (i valori restano interi)
  const raw = [...acc].map(([m, p]) => ({ m, v: p * 100 / tot })); const out = raw.map(r => ({ m: r.m, p: Math.floor(r.v), r: r.v - Math.floor(r.v) }));
  let left = 100 - out.reduce((a, b) => a + b.p, 0); [...out].sort((a, b) => b.r - a.r).forEach(o => { if (left > 0) { o.p++; left--; } });
  return out.filter(o => o.p > 0).map(({ m, p }) => ({ m, p })).sort((a, b) => b.p - a.p);
}
const sum = arr => (arr || []).reduce((a, b) => a + (+b.p || 0), 0);
const suggest = pattern => (DEF[low(pattern)] || []).map(x => ({ ...x }));
const text = (arr, n) => (arr || []).slice(0, n || 99).map(x => `${x.m} ${x.p}%`).join(' · ');
window.MUSCLES = { LIST, PATTERNS, DEF, norm, sum, suggest, text };
})();
