// AI generativa per il professionista: piano alimentare, schede di allenamento, protocollo di integrazione
// costruiti sui dati del cliente (raccolti dal browser del coach con i suoi permessi) e sulle sue indicazioni.
// Nessun dato da Oura/wearable viene mandato qui.
import { generateText } from 'ai';
import { SB, hdr, tokenOf, userOf, body, aiAllowed, coachAiOk, planOk, NO_PLAN, NO_AI } from './_sb.mjs';
import { aiText } from './_ai.mjs';
import { gemini, hasGemini } from './_gemini.mjs';
import { aiComplete, aiGate } from './_byok.mjs';

const MODELS = ['anthropic/claude-sonnet-5.5', 'anthropic/claude-sonnet-4.5', 'anthropic/claude-sonnet-4'];
const METHOD = `Metodo di Davide, coach italiano di nutrizione e allenamento: prima i dati, poi la mappa. Evidenze prima delle mode: proteine 1,6-2,2 g/kg, grassi almeno 0,7-0,8 g/kg, deficit moderato (circa 15-25%) per dimagrire, surplus piccolo (5-10%) per la massa, progressione doppia (range di ripetizioni, poi carico), RPE 7-9 sulle serie allenanti, 10-20 serie settimanali per gruppo muscolare, creatina 3-5 g al giorno, vitamina D solo se carente o poca esposizione, niente integratori inutili. Non fai diagnosi, non tocchi farmaci: con patologie, gravidanza, dolore o disturbi alimentari scrivi nel campo "attenzione" di sentire il medico.`;

const SCHEMA = `Rispondi SOLO con un oggetto JSON valido (niente testo fuori, niente \`\`\`), con questa forma:
{
 "type": "meal" | "workout" | "supp" | "text",
 "summary": "2-4 frasi in italiano, dirette, al coach: cosa hai fatto e perché (numeri)",
 "attenzione": "eventuale avvertenza, altrimenti stringa vuota",
 "meal": { "nweeks": settimane del programma (1 se non chiesto), "prog": id progressione alimentare della libreria o null, "p": grammi proteine, "c": grammi carboidrati, "f": grammi grassi, "meals": [ { "n": "Colazione", "t": "07:30", "kcal": numero, "p": numero, "c": numero, "f": numero, "note": "alimenti e quantità indicative" } ] },
 "workouts": [ { "name": "Giorno A · Spinta", "note": "riscaldamento ecc.", "weeks": settimane (1 se non chiesto), "items": [ { "prog": id progressione esercizi della libreria o null, "ex": id esercizio della libreria oppure null, "new": { "name": "...", "muscle": "...", "equipment": "..." } solo se ex è null, "sets": numero, "reps": "8-10", "rest": secondi, "load": kg o "", "rpe": numero o "", "step": kg di incremento, "note": "indicazione tecnica breve" } ] } ],
 "supp": { "nweeks": settimane (1 se non chiesto), "items": [ { "name": "Creatina monoidrato", "dose": "5 g", "timing": "ogni giorno, con un pasto", "why": "motivo in una frase", "prog": id progressione integrazione o null } ], "note": "" },
 "text": "solo se type è text: risposta in italiano"
}
Regole: metti solo il campo che corrisponde a type. kcal di ogni pasto = p*4 + c*4 + f*9 e la somma dei pasti deve tornare con i totali. Per gli allenamenti usa prima gli esercizi della libreria (campo ex con il loro id); crea un esercizio nuovo solo se in libreria manca davvero. Se il coach chiede una modifica, parti dalla proposta precedente e cambia solo quello che chiede. Se il coach chiede un programma su più settimane, imposta weeks/nweeks e usa le progressioni salvate della libreria del coach (campo prog con il loro id) adatte alla richiesta: le settimane le calcola l'app. Se i dati non bastano, fai comunque una proposta ragionevole e scrivi nel summary quali dati servono.`;

const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
function parse(t) {
  t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  return JSON.parse(a >= 0 ? t.slice(a, b + 1) : t);
}
function tidy(o, lib, progs = []) {
  const ids = new Set(lib.map(e => +e.id)), pids = new Set(progs.map(p => +p.id));
  const out = { type: ['meal', 'workout', 'supp', 'text'].includes(o.type) ? o.type : 'text', summary: String(o.summary || ''), attenzione: String(o.attenzione || '') };
  if (out.type === 'meal' && o.meal) {
    const meals = (o.meal.meals || []).map(m => { const p = Math.round(num(m.p)), c = Math.round(num(m.c)), f = Math.round(num(m.f)); return { n: String(m.n || 'Pasto'), t: String(m.t || ''), p, c, f, kcal: p * 4 + c * 4 + f * 9, note: String(m.note || '') }; });
    const p = meals.reduce((s, m) => s + m.p, 0), c = meals.reduce((s, m) => s + m.c, 0), f = meals.reduce((s, m) => s + m.f, 0);
    out.meal = { p, c, f, kcal: p * 4 + c * 4 + f * 9, meals, nweeks: Math.max(1, Math.min(52, Math.round(num(o.meal.nweeks)) || 1)), prog: pids.has(+o.meal.prog) ? +o.meal.prog : null };
  }
  if (out.type === 'workout') out.workouts = (o.workouts || []).slice(0, 7).map(w => ({ name: String(w.name || 'Scheda'), note: String(w.note || ''), weeks: Math.max(1, Math.min(52, Math.round(num(w.weeks)) || 1)), items: (w.items || []).slice(0, 15).map(i => ({ ex: ids.has(+i.ex) ? +i.ex : null, new: ids.has(+i.ex) ? null : (i.new && i.new.name ? { name: String(i.new.name), muscle: String(i.new.muscle || ''), equipment: String(i.new.equipment || '') } : null), sets: Math.max(1, Math.min(12, Math.round(num(i.sets)) || 3)), reps: String(i.reps || '10'), rest: Math.round(num(i.rest)), load: i.load === '' || i.load == null ? '' : num(i.load), rpe: i.rpe === '' || i.rpe == null ? '' : num(i.rpe), step: num(i.step) || 2.5, note: String(i.note || ''), prog: pids.has(+i.prog) ? +i.prog : null })).filter(i => i.ex || i.new) }));
  if (out.type === 'supp' && o.supp) out.supp = { nweeks: Math.max(1, Math.min(52, Math.round(num(o.supp.nweeks)) || 1)), items: (o.supp.items || []).slice(0, 12).map(s => ({ name: String(s.name || ''), dose: String(s.dose || ''), timing: String(s.timing || ''), why: String(s.why || ''), prog: pids.has(+s.prog) ? +s.prog : null })).filter(s => s.name), note: String(o.supp.note || '') };
  if (out.type === 'text') out.text = String(o.text || o.summary || '');
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const token = tokenOf(req); const user = await userOf(token);
  if (!user) return res.status(401).json({ error: 'accesso richiesto' });
  const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${user.id}&select=role,name,ai`, { headers: hdr(token) });
  const [me] = pr.ok ? await pr.json() : [];
  if (!me || me.role !== 'pro') return res.status(403).json({ error: 'funzione riservata al professionista' });
  const b = await body(req);
  const gate = await aiGate(token); // AI dell'app nel piano, oppure AI personale collegata (BYOK)
  if (!gate.ok) return res.status(403).json({ error: gate.error });
  // GDPR: i dati del cliente vanno all'AI solo se il cliente ha dato il consenso
  if (!b.client_id || !(await coachAiOk(token, b.client_id))) return res.status(403).json({ error: NO_AI });
  const lib = (Array.isArray(b.library) ? b.library : []).slice(0, 400).map(e => ({ id: +e.id, name: String(e.name || '').slice(0, 80), muscle: String(e.muscle || '').slice(0, 40), equipment: String(e.equipment || '').slice(0, 40) }));
  const progs = (Array.isArray(b.progressions) ? b.progressions : []).slice(0, 100).map(p => ({ id: +p.id, kind: String(p.kind || ''), name: String(p.name || '').slice(0, 80), desc: String(p.desc || '').slice(0, 200) }));
  // "Automatico": se la richiesta parla chiaramente di un piano, lo chiedo come piano (prima il modello rispondeva a parole e mancava il tasto per mandarlo)
  const rq = String(b.request || '').toLowerCase();
  if (!['meal', 'workout', 'supp'].includes(b.kind) && !/\?\s*$/.test(rq)) b.kind = /integra|protocoll/.test(rq) ? 'supp' : /scheda|allenament|programma di|workout|esercizi/.test(rq) ? 'workout' : /piano|dieta|kcal|calori|pasti|macro/.test(rq) ? 'meal' : b.kind;
  const kind = { meal: 'un piano alimentare (type meal)', workout: 'il programma di allenamento (type workout, una o più schede)', supp: 'un protocollo di integrazione (type supp)' }[b.kind] || 'quello che chiede il coach: scegli tu il type giusto (meal, workout, supp, oppure text per una risposta)';
  const client = JSON.stringify(b.client || {}).slice(0, 24000);
  const prev = b.prev ? JSON.stringify(b.prev).slice(0, 12000) : '';
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-8).map(h => `- ${String(h).slice(0, 800)}`).join('\n');
  const system = `${aiText(me.ai, me.name) ? aiText(me.ai, me.name) + '\n\nRegole tecniche per le bozze:\n' : ''}${METHOD}\nSei l'assistente di ${me.name || 'Davide'} e prepari bozze che lui rivede prima di darle al cliente. Scrivi in italiano.\n${SCHEMA}`;
  const prompt = `Cosa preparare: ${kind}.\n\nDati del cliente (dall'app):\n${client}\n\nLibreria esercizi del coach (id, nome, muscolo, attrezzo):\n${lib.map(e => `${e.id} | ${e.name} | ${e.muscle} | ${e.equipment}`).join('\n') || '(vuota)'}\n\n${prev ? 'Proposta precedente da modificare:\n' + prev + '\n\n' : ''}${hist ? 'Richieste precedenti del coach:\n' + hist + '\n\n' : ''}Progressioni salvate dal coach (id | tipo | nome | regola):
${progs.map(p => `${p.id} | ${p.kind} | ${p.name} | ${p.desc}`).join('\n') || '(nessuna)'}\n\nRichiesta del coach ora:\n${String(b.request || '').slice(0, 4000)}`;
  try {
    let r = await aiComplete(token, { system, messages: [{ role: 'user', content: prompt }], json: true, maxTokens: 8192 }), o = null;
    try { o = tidy(parse(r.text), lib, progs); } catch (e) { o = null; }
    const want = { meal: 'meal', workout: 'workout', supp: 'supp' }[b.kind];
    if (!o || (want && o.type !== want)) { // secondo tentativo: JSON non valido o risposta a parole quando serviva il piano
      r = await aiComplete(token, { system, messages: [{ role: 'user', content: prompt + `\n\nIMPORTANTE: rispondi con il JSON completo e valido, type "${want || 'meal'}", pasti brevi (note di massimo 160 caratteri).` }], json: true, maxTokens: 8192 });
      o = tidy(parse(r.text), lib, progs);
    }
    return res.json({ ...o, model: r.model }); }
  catch (e) {
    if (e.code === 'BYOK_BLOCKED') return res.status(403).json({ error: e.message });
    if (e.code !== 'NO_APP_AI') return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) });
    // NO_APP_AI: si prova il gateway qui sotto
  }
  let last = null;
  for (const model of MODELS) {
    try {
      const r = await generateText({ model, system, messages: [{ role: 'user', content: prompt }], maxOutputTokens: 6000, providerOptions: { gateway: { disallowPromptTraining: true } } });
      const o = tidy(parse(r.text), lib, progs);
      return res.json({ ...o, model });
    } catch (e) { last = e; }
  }
  res.status(502).json({ error: 'AI non disponibile' + (last ? ': ' + String(last.message || last).slice(0, 160) : '') });
}
