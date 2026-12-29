/* Tabella nutrizionale dalla foto dell'etichetta (Mirko 28/12, come in Nutrium): i valori per 100 g entrano da soli nella scheda
   del nuovo alimento. Il modello con visione trascrive soltanto; qui si scartano i valori impossibili, si ricavano i 100 g quando
   l'etichetta ha solo la porzione, e si controlla che calorie e macro tornino tra loro. Non salva niente: la persona rivede i numeri. */
import { gemini } from './_gemini.mjs';

const VISION = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct']; // le stesse dei pasti (_meal.mjs)
export const LKEYS = ['kj', 'kcal', 'f', 'satfat', 'c', 'sugar', 'fiber', 'p', 'salt'];
const MAX = { kj: 3800, kcal: 905, f: 100, satfat: 100, c: 100, sugar: 100, fiber: 100, p: 100, salt: 100 };

export const SYS = `Leggi la foto dell'etichetta di un alimento confezionato e trascrivi la tabella nutrizionale come la vedi. Non calcolare, non stimare, non completare a memoria: quello che non si legge resta null.
La tabella può avere due colonne: "per 100 g" (o 100 ml) e "per porzione". Tienile separate, e non scambiare i valori di una riga con quelli della riga vicina. Ignora la colonna delle percentuali (AR, %GDA, %NRV).
Righe: energia in kJ e in kcal (sono due numeri diversi: kJ è circa 4,2 volte kcal), grassi, di cui acidi grassi saturi, carboidrati, di cui zuccheri, fibre, proteine, sale. "Tracce" o "<0,5" diventano 0.
Nome e marca solo se sono scritti nella foto, altrimenti vuoti.
Rispondi SOLO con JSON, numeri con il punto decimale:
{"tabella":true,"nome":"","marca":"","unita":"g|ml","porzione":null,"per100":{"kj":null,"kcal":null,"f":null,"satfat":null,"c":null,"sugar":null,"fiber":null,"p":null,"salt":null},"perPorzione":{"kj":null,"kcal":null,"f":null,"satfat":null,"c":null,"sugar":null,"fiber":null,"p":null,"salt":null}}
f = grassi, satfat = saturi, c = carboidrati, sugar = zuccheri, fiber = fibre, p = proteine, salt = sale. porzione = peso di una porzione in g o ml, se scritto.
Se nella foto non c'è una tabella nutrizionale leggibile rispondi {"tabella":false}.`;

const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; const s = String(v ?? '').replace(',', '.'); if (/tracce|^\s*</i.test(s)) return 0; const m = s.match(/\d+(\.\d+)?/); return m ? +m[0] : null; };
const str = (v, n) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n); return /^(null|undefined|n\/?d)$/i.test(s) ? '' : s; };
const col = o => { const r = {}; LKEYS.forEach(k => { const n = num((o || {})[k]); r[k] = n != null && n >= 0 ? n : null; }); return r; };
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;
export function parse(t) { const s = String(t || ''), a = s.indexOf('{'), z = s.lastIndexOf('}'); if (a < 0 || z <= a) return null; try { return JSON.parse(s.slice(a, z + 1)); } catch (e) { return null; } }

export function finish(j) {
  if (!j || typeof j !== 'object') return null;
  if (j.tabella === false) return { ok: true, table: false };
  let h = col(j.per100), q = col(j.perPorzione), from = '100', warnings = [];
  const g = num(j.porzione), serving = g > 0 && g <= 2000 ? g : null, some = o => ['kcal', 'kj', 'p', 'c', 'f'].filter(k => o[k] != null).length;
  // colonne scambiate: la porzione pesa meno di 100 g ma «per 100» ha meno calorie della porzione
  if (serving && serving < 95 && h.kcal != null && q.kcal != null && h.kcal < q.kcal && Math.abs(h.kcal / q.kcal - serving / 100) < 0.08) [h, q] = [q, h];
  if (some(h) < 2 && some(q) >= 2) {
    if (!serving) return { ok: true, table: true, unread: 'L\'etichetta riporta solo i valori per porzione, senza il peso della porzione: scrivi tu i valori per 100 g.' };
    h = {}; LKEYS.forEach(k => { h[k] = q[k] == null ? null : q[k] * 100 / serving; }); from = 'serving'; warnings.push(`Valori ricavati dalla porzione di ${r1(serving)} g.`);
  }
  if (h.kj != null && h.kcal != null && h.kj > 20 && Math.abs(h.kcal / 4.184 - h.kj) / h.kj < 0.12) [h.kj, h.kcal] = [h.kcal, h.kj]; // kJ e kcal scambiati di riga
  LKEYS.forEach(k => { if (h[k] != null && h[k] > MAX[k]) h[k] = null; });
  if (h.kcal == null && h.kj != null) h.kcal = h.kj / 4.184;
  const has = ['p', 'c', 'f'].filter(k => h[k] != null);
  if (h.kcal == null && has.length < 3) return { ok: true, table: false };
  if (has.length === 3) {
    const e = h.p * 4 + h.c * 4 + h.f * 9 + (h.fiber || 0) * 2;
    if (h.kcal == null) { h.kcal = e; warnings.push('Calorie non leggibili: calcolate dai macro.'); }
    else if (Math.abs(e - h.kcal) > Math.max(15, h.kcal * 0.15)) warnings.push('Calorie e macro non tornano tra loro: confronta i numeri con l\'etichetta.');
    if (h.p + h.c + h.f > 103) warnings.push('Proteine, carboidrati e grassi superano 100 g: confronta i numeri con l\'etichetta.');
  } else warnings.push('Non ho letto ' + [['p', 'proteine'], ['c', 'carboidrati'], ['f', 'grassi']].filter(x => h[x[0]] == null).map(x => x[1]).join(' e ') + ': ' + (has.length === 2 ? 'scrivilo tu.' : 'scrivili tu.'));
  if (h.sugar != null && h.c != null && h.sugar > h.c + 0.5) { h.sugar = null; warnings.push('Zuccheri non leggibili.'); }
  if (h.satfat != null && h.f != null && h.satfat > h.f + 0.5) { h.satfat = null; warnings.push('Grassi saturi non leggibili.'); }
  const micro = {}; ['fiber', 'sugar', 'satfat', 'salt'].forEach(k => { if (h[k] != null) micro[k] = r2(h[k]); });
  return { ok: true, table: true, name: str(j.nome, 100), brand: str(j.marca, 60), unit: j.unita === 'ml' ? 'ml' : 'g', serving: serving ? r1(serving) : null, from,
    per100: { kcal: Math.round(h.kcal), p: h.p == null ? null : r1(h.p), c: h.c == null ? null : r1(h.c), f: h.f == null ? null : r1(h.f) }, micro, warnings };
}

export async function readLabel(images) {
  const L = (Array.isArray(images) ? images : []).filter(x => typeof x === 'string' && x.length > 100 && x.length <= 2500000).slice(0, 2);
  if (!L.length) throw new Error('nessuna foto');
  const once = () => gemini({ system: SYS, json: true, maxTokens: 700, temperature: 0, ms: 40000, vision: VISION, parts: [{ text: 'Trascrivi la tabella nutrizionale di questa etichetta.' }, ...L.map(x => ({ inline_data: { mime_type: /^data:image\/(png|webp)/.test(x) ? x.slice(5, x.indexOf(';')) : 'image/jpeg', data: x.replace(/^data:[^,]*,/, '') } }))] });
  let r = await once(), out = finish(parse(r.text));
  if (!out) { r = await once(); out = finish(parse(r.text)); }
  if (!out) throw new Error('risposta non leggibile, riprova');
  return { ...out, model: r.model };
}
