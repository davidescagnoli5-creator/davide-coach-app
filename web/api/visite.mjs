// Visite e call AI (coach): estrazione strutturata da trascrizione call/visita.
// Solo professionista, solo suo cliente, consenso esplicito obbligatorio.
// Nessuna diagnosi/promessa; fonti solo se presenti nella trascrizione, mai inventate.
import { SB, hdr, tokenOf, userOf, body } from './_sb.mjs';
import { aiGate, aiComplete } from './_byok.mjs';

export const FIELDS = ['obiettivi','anamnesi_dichiarata','sintomi','farmaci_dichiarati','integratori_dichiarati','allergie_intolleranze','abitudini','lavoro_orari','sonno_stress','allenamento_attuale','attrezzatura','dolori_limitazioni','preferenze_avversioni','antropometria','decisioni','prossimi_passi'];

export function parseExtraction(text) {
  let j = null;
  try { j = JSON.parse(String(text || '').replace(/^```json\s*|\s*```$/g, '')); } catch (e) { return null; }
  if (!j || typeof j !== 'object') return null;
  const fields = {};
  for (const k of FIELDS) {
    const f = j.fields && j.fields[k];
    if (f && f.value) fields[k] = { value: String(f.value).slice(0, 600), evidence: String(f.evidence || '').slice(0, 300), timestamp: String(f.timestamp || '').slice(0, 20), confidence: Math.max(0, Math.min(1, +f.confidence || 0)), status: 'da_confermare' };
  }
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n).map(x => String(x).slice(0, 300)) : []);
  // fonti: solo DOI/PMID espliciti, altrimenti DA VERIFICARE (mai inventate)
  const sources = arr(j.sources, 10).filter(s => /10\.\d{4,}\/\S+|PMID[:\s]*\d+/i.test(s));
  return { fields, missing: FIELDS.filter(k => !fields[k]), contradictions: arr(j.contradictions, 10), red_flags: arr(j.red_flags, 10), sources, sources_note: sources.length ? '' : 'DA VERIFICARE: nessuna fonte DOI/PMID nella trascrizione' };
}

const SYSTEM = `Sei l'assistente clinico-operativo di un coach (biologo nutrizionista e chinesiologo). Estrai SOLO dati dichiarati nella trascrizione, senza diagnosi, senza promesse, senza inventare nulla. Ogni campo: value, evidence (frase sorgente breve), timestamp se presente (es. 03:10), confidence 0-1. Segnala contradictions e red_flags (dolore nuovo/cambiato, sintomi allarmanti, farmaci: da escalare al coach, nessuna indicazione di carico). sources: solo DOI/PMID citati esplicitamente nella trascrizione, altrimenti array vuoto. Rispondi SOLO JSON: {"fields":{${FIELDS.map(f => `"${f}":{"value":"","evidence":"","timestamp":"","confidence":0}`).join(',')}},"contradictions":[],"red_flags":[],"sources":[]} ometti i campi senza evidenza.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const token = tokenOf(req); if (!token) return res.status(401).json({ error: 'accesso richiesto' });
  const u = await userOf(token); if (!u) return res.status(401).json({ error: 'accesso richiesto' });
  const b = await body(req);
  if (b.consent !== true) return res.status(403).json({ error: 'consenso cliente a registrazione e trascrizione AI obbligatorio' });
  const transcript = String(b.transcript || '').slice(0, 120000);
  if (transcript.length < 80) return res.status(400).json({ error: 'trascrizione troppo breve' });
  const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${u.id}&select=role`, { headers: hdr(token) }).then(r => r.ok ? r.json() : []).catch(() => []);
  if (!pr[0] || pr[0].role !== 'pro') return res.status(403).json({ error: 'sezione riservata al professionista' });
  const cl = await fetch(`${SB}/rest/v1/profiles?id=eq.${encodeURIComponent(b.client_id || '')}&select=id,pro_id`, { headers: hdr(token) }).then(r => r.ok ? r.json() : []).catch(() => []);
  if (!cl[0] || cl[0].pro_id !== u.id) return res.status(403).json({ error: 'cliente non collegato a questo professionista' });
  const gate = await aiGate(token);
  if (!gate.ok) return res.status(403).json({ error: gate.error });
  try {
    const r = await aiComplete(token, { system: SYSTEM, messages: [{ role: 'user', content: 'Trascrizione:\n' + transcript }], json: true, maxTokens: 3000, budget: 90000 });
    const out = parseExtraction(r.text);
    if (!out) return res.status(502).json({ error: 'estrazione non leggibile, riprova' });
    return res.json(out);
  } catch (e) { return res.status(502).json({ error: 'estrazione non riuscita: ' + String(e.message || e).slice(0, 160) }); }
}
