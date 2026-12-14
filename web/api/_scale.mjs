/* Lettura del report di una bilancia impedenziometrica (Starfit, Fitdays, Renpho, Zepp, Eufy, Huawei, Tanita…)
   da screenshot o immagine condivisa dall'app della bilancia. Il browser manda l'immagine già divisa in fasce
   sovrapposte (un report lungo letto intero diventa illeggibile per il modello). Ogni fascia va al modello con visione
   (Cloudflare llama-4-scout, gratis, nessun addestramento sui dati) che trascrive i valori in JSON; qui si uniscono le fasce,
   si scartano i valori fuori scala e si controlla la coerenza (es. massa grassa kg = peso × % grasso).
   Il cliente rivede sempre i numeri nel modulo Progressi prima di salvarli. */
import { gemini } from './_gemini.mjs';

// [chiave, descrizione per il modello, min, max]
export const KEYS = [
  ['weight', 'peso corporeo in kg', 25, 350],
  ['bmi', 'BMI / IMC (indice di massa corporea)', 10, 70],
  ['fat', 'percentuale di grasso corporeo (%)', 2, 70],
  ['fatKg', 'massa grassa corporea in kg', 1, 200],
  ['water', 'acqua corporea in percentuale (%)', 20, 80],
  ['waterKg', 'contenuto d\'acqua / acqua corporea in kg', 10, 150],
  ['muscle', 'massa muscolare in kg', 10, 150],
  ['musclePct', 'percentuale di muscolo (%)', 10, 95],
  ['skmPct', 'percentuale massa muscolare scheletrica (%)', 10, 80],
  ['skm', 'massa muscolare scheletrica in kg', 5, 90],
  ['lean', 'massa corporea magra / massa magra / fat-free mass in kg', 15, 200],
  ['bone', 'massa ossea in kg', 0.5, 8],
  ['protein', 'proteine in percentuale (%)', 5, 30],
  ['proteinKg', 'massa proteica in kg', 2, 40],
  ['subcut', 'grasso sottocutaneo in percentuale (%)', 1, 60],
  ['visceral', 'grasso viscerale (indice, numero senza unità)', 1, 60],
  ['bmr', 'metabolismo basale in kcal', 600, 5000],
  ['bodyAge', 'età corporea / età metabolica in anni', 10, 100],
  ['stdWeight', 'peso standard / peso ideale in kg', 25, 200],
];
const RANGE = Object.fromEntries(KEYS.map(([k, , mn, mx]) => [k, [mn, mx]]));

const SYS = `Leggi lo screenshot dell'app di una bilancia impedenziometrica e trascrivi i valori numerici come li vedi, senza calcolare nulla e senza inventare.
Ogni valore è un numero con la sua etichetta (sopra o sotto il numero). Le etichette possono essere in italiano, inglese o altre lingue.
Rispondi solo con un oggetto JSON con queste chiavi (metti solo quelle che leggi davvero nell'immagine, numeri con il punto decimale):
${KEYS.map(([k, d]) => `"${k}": ${d}`).join('\n')}
"date": data e ora della misurazione se scritte, formato "YYYY-MM-DD HH:MM"
Attenzione: "Percentuale di muscolo" va in musclePct, "Percentuale massa muscolare scheletrica" in skmPct, "Massa muscolare" (kg) in muscle, "Proteine" (%) in protein, "Massa proteica" (kg) in proteinKg, "Acqua corporea" (%) in water, "Contenuto d'acqua" (kg) in waterKg, "Massa grassa corporea" (kg) in fatKg, "Percentuale grasso corporeo" in fat.
Se un valore è in libbre (lb) convertilo in kg dividendo per 2,2046.`;

const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.').replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : null; };
function parse(t) {
  let s = String(t || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  const a = s.indexOf('{'), z = s.lastIndexOf('}');
  if (a < 0 || z <= a) return {};
  try { return JSON.parse(s.slice(a, z + 1)); } catch (e) { return {}; }
}
function dateOf(v) {
  const m = String(v || '').match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/) || String(v || '').match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/);
  if (!m) return '';
  const [y, mo, d] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const out = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isNaN(new Date(out + 'T12:00:00')) ? '' : out;
}

/* unisce le letture delle fasce: per ogni chiave il valore più frequente (a parità, il primo) */
export function mergeReads(reads) {
  const out = {}, votes = {};
  reads.forEach(r => Object.entries(r || {}).forEach(([k, v]) => {
    if (k === 'date') { const d = dateOf(v); if (d && !out.date) out.date = d; return; }
    if (!RANGE[k]) return;
    const n = num(v); if (n == null || n < RANGE[k][0] || n > RANGE[k][1]) return;
    const key = String(Math.round(n * 100) / 100); (votes[k] = votes[k] || {})[key] = ((votes[k] || {})[key] || 0) + 1;
  }));
  Object.entries(votes).forEach(([k, c]) => { out[k] = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; });
  // coppie % / kg: se la % più votata non torna col peso, prendo un'altra lettura della % che torna;
  // se il modello ha messo i kg anche nella % (stesso numero), la % si ricava da kg / peso
  const fixed = [];
  [['fat', 'fatKg', 1.2], ['water', 'waterKg', 1.5], ['protein', 'proteinKg', 1.2]].forEach(([pk, kk, tol]) => {
    const w = out.weight, kg = out[kk]; if (!w || kg == null || out[pk] == null) return;
    if (Math.abs(w * out[pk] / 100 - kg) <= tol) return;
    const alt = Object.keys(votes[pk] || {}).map(Number).find(v => Math.abs(w * v / 100 - kg) <= tol);
    if (alt != null) { out[pk] = alt; return; }
    if (Math.abs(out[pk] - kg) < 0.05) { out[pk] = Math.round(kg / w * 1000) / 10; fixed.push(pk); }
  });
  if (fixed.length) Object.defineProperty(out, '_calc', { value: fixed, enumerable: false });
  return out;
}

/* controlli di coerenza: segnala (non corregge) i valori che non tornano tra loro */
export function checks(m) {
  const w = [], close = (a, b, tol) => Math.abs(a - b) <= tol;
  if (m.weight && m.fat != null && m.fatKg != null && !close(m.weight * m.fat / 100, m.fatKg, 1.2)) w.push('Massa grassa in kg e in % non tornano col peso: controlla i due valori.');
  if (m.weight && m.fatKg != null && m.lean != null && !close(m.weight - m.fatKg, m.lean, 1.5)) w.push('Massa magra + massa grassa non fanno il peso: controlla.');
  if (m.weight && m.water != null && m.waterKg != null && !close(m.weight * m.water / 100, m.waterKg, 1.5)) w.push('Acqua in kg e in % non tornano col peso: controlla.');
  if (m.weight && m.protein != null && m.proteinKg != null && !close(m.weight * m.protein / 100, m.proteinKg, 1.2)) w.push('Proteine in kg e in % non tornano col peso: controlla.');
  return w;
}

export async function readScale(images) {
  const list = (Array.isArray(images) ? images : []).filter(x => typeof x === 'string' && x.length > 100 && x.length <= 2500000).slice(0, 8);
  if (!list.length) throw new Error('nessuna immagine');
  const reads = await Promise.all(list.map(async (img, i) => {
    const mime = /^data:image\/(png|webp)/.test(img) ? img.slice(5, img.indexOf(';')) : 'image/jpeg';
    const data = img.replace(/^data:[^,]*,/, '');
    try {
      const r = await gemini({ system: SYS, json: true, maxTokens: 600, temperature: 0, parts: [{ text: `Parte ${i + 1} di ${list.length} dello stesso report. Trascrivi i valori che vedi in questa parte.` }, { inline_data: { mime_type: mime, data } }] });
      return { ok: true, j: parse(r.text), model: r.model };
    } catch (e) { return { ok: false, err: String(e.message || e).slice(0, 160) }; }
  }));
  if (!reads.some(r => r.ok)) throw new Error(reads[0].err || 'lettura non riuscita');
  const metrics = mergeReads(reads.filter(r => r.ok).map(r => r.j));
  const { date, ...m } = metrics;
  const L = { fat: 'Percentuale di grasso', water: 'Acqua %', protein: 'Proteine %' };
  const calc = (metrics._calc || []).map(k => `${L[k]} ricavata da kg e peso (${m[k]}%): confrontala con il report.`);
  return { metrics: m, date: date || '', warnings: calc.concat(checks(m)), parts: list.length, failed: reads.filter(r => !r.ok).length, model: (reads.find(r => r.ok) || {}).model };
}
