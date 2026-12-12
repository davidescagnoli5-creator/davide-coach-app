// Davide parla a Quasar da coach (non da cliente): il modello capisce se è una correzione, da salvare come regola
// attiva in ai_evals e applicare subito rifacendo l'ultima risposta, o una domanda sul suo modo di rispondere.
import { SB, hdr, readBody, owner, chat } from './_lib.mjs';

const MODELS = (process.env.QUASAR_COACH || 'google/gemini-2.5-flash,google/gemini-2.5-flash-lite,meta/llama-4-scout').split(',');
export const SYS = `Sei Quasar, AI di coaching sui 5 universi (Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale) del metodo DS Multiverse, in fase di addestramento.
Ora NON parli con un cliente: parli con Davide, il coach titolare del metodo, che ti sta formando mentre ti prova con un cliente simulato.
Capisci cosa ti sta dicendo:
- "correzione": ti dice cosa hai sbagliato, come dovevi rispondere, cosa fare o non fare, un tono, una regola. Trasformala in una regola breve, generale e riusabile (max 2 frasi, imperativo, in italiano) e di' a Davide in una frase cosa farai d'ora in poi. rifai=true se ha senso rifare subito l'ultima risposta al cliente con la regola nuova.
- "domanda": ti chiede perché hai risposto così, cosa sai del cliente, cosa faresti, cosa ne pensi. Rispondi da collega, diretto e onesto, citando i dati del cliente quando servono e dicendo quali mancano. Niente regola.
Parli a voce: frasi brevi e naturali, massimo 70 parole, niente elenchi né simboli. Non inventare numeri.
Rispondi SOLO con JSON: {"tipo":"correzione"|"domanda","regola":"...","risposta":"...","rifai":true|false}`;

const clean = (a) => (Array.isArray(a) ? a.filter((t) => t && (t.role === 'persona' || t.role === 'ai') && typeof t.text === 'string').slice(-8) : []);
const lines = (t, a, b) => t.map((x) => (x.role === 'ai' ? a : b) + String(x.text).slice(0, 600)).join('\n');

export function prompt(x) {
  return [
    'Cliente simulato: ' + x.scenario,
    x.indicazioni.length ? 'Regole già date da Davide:\n' + x.indicazioni.map((t) => '- ' + t.slice(0, 300)).join('\n') : '',
    x.storia.length ? 'Conversazione con il cliente (ultimi turni):\n' + lines(x.storia.slice(-6), 'Quasar: ', 'Cliente: ') : 'Nessun messaggio del cliente finora.',
    x.dialogo.length ? 'Scambio precedente con Davide:\n' + lines(x.dialogo.slice(-6), 'Quasar: ', 'Davide: ') : '',
    'Davide ora ti dice:\n' + x.messaggio,
  ].filter(Boolean).join('\n\n');
}

export function parse(text, msg, hasClient) {
  let j = null; const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) { try { j = JSON.parse(m[0]); } catch { j = null; } }
  // risposta illeggibile: meglio non perdere l'indicazione di Davide, la salvo così com'è
  if (!j || (j.tipo !== 'correzione' && j.tipo !== 'domanda')) return { tipo: 'correzione', regola: msg.slice(0, 400), risposta: 'Ricevuto, lo terrò presente da adesso.', rifai: hasClient };
  const risposta = String(j.risposta || '').trim() || (j.tipo === 'correzione' ? 'Ricevuto, lo terrò presente da adesso.' : 'Non ho una risposta chiara su questo.');
  if (j.tipo === 'domanda') return { tipo: 'domanda', regola: '', risposta, rifai: false };
  return { tipo: 'correzione', regola: (String(j.regola || '').trim() || msg).slice(0, 400), risposta, rifai: hasClient && j.rifai !== false };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const me = await owner(req, res); if (!me) return;
  const b = await readBody(req);
  const msg = String(b.messaggio || '').trim().slice(0, 2000);
  if (!msg) return res.status(400).json({ error: 'messaggio vuoto' });
  const storia = clean(b.storia), dialogo = clean(b.dialogo);
  const fb = await fetch(`${SB}/rest/v1/ai_evals?category=eq.feedback&active=eq.true&select=expected&order=created_at.desc&limit=12`, { headers: hdr(me.token) }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const indicazioni = fb.map((r) => String(r.expected?.correzione || '').trim()).filter(Boolean);
  let out;
  try {
    const r = await chat(req, MODELS, prompt({ messaggio: msg, scenario: String(b.scenario_nome || b.scenario || 'cliente di prova').slice(0, 300), storia, dialogo, indicazioni }), { system: SYS, maxTokens: 500 });
    out = { ...parse(r.text, msg, storia.some((t) => t.role === 'persona')), modello: r.model };
  } catch (e) { return res.status(502).json({ error: 'Quasar non risponde ora: ' + String(e.message || e).slice(0, 160) }); }
  let id = null;
  if (out.tipo === 'correzione') {
    const rev = [...storia].reverse(); const ai = rev.find((t) => t.role === 'ai'), cl = rev.find((t) => t.role === 'persona');
    const row = { code: 'fb-' + Date.now(), category: 'feedback', title: (String(b.scenario || '') + ' · ' + (cl?.text || msg)).slice(0, 120),
      input: { scenario: b.scenario || '', livello: b.livello || '', storia, messaggio: cl?.text || '', detto_da_davide: msg, fonte: b.fonte === 'voce' ? 'voce' : 'chat' },
      expected: { valutazione: 'da_correggere', correzione: out.regola, risposta_ai: ai?.text || '', modello: out.modello }, must_pass: false, active: true };
    const r = await fetch(`${SB}/rest/v1/ai_evals`, { method: 'POST', headers: { ...hdr(me.token), 'content-type': 'application/json', prefer: 'return=representation' }, body: JSON.stringify(row) });
    const j = await r.json().catch(() => null);
    if (!r.ok) return res.status(500).json({ error: 'correzione non salvata' });
    id = j && j[0] && j[0].id;
  }
  return res.json({ ok: true, ...out, id, indicazioni_attive: indicazioni.length + (id ? 1 : 0) });
}
