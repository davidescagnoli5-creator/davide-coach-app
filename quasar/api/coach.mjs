// Davide parla a Quasar da coach (non da cliente): il modello capisce se è una correzione, da salvare come regola
// attiva in ai_evals e applicare subito rifacendo l'ultima risposta, o una domanda sul suo modo di rispondere.
import { SB, hdr, readBody, owner, bridge } from './_lib.mjs';

export const SYS = `Sei Quasar, AI di coaching sui 5 universi (Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale) del metodo DS Multiverse, in fase di addestramento.
Davide, il coach titolare del metodo, ti sta provando: a volte parla come il cliente simulato, a volte ti parla da coach per formarti. Capisci dal contesto e dalle parole chi sta parlando:
- "correzione": Davide corregge il tuo comportamento (cosa hai sbagliato, come dovevi rispondere, cosa fare o non fare, tono, lunghezza, domande, ritmo), anche senza dire "correzione". Segnali tipici: "no, devi...", "non così", "dovevi", "non dire", "troppo lungo", "una domanda alla volta", "d'ora in poi". Trasformala in una regola breve, generale e riusabile (max 2 frasi, imperativo). rifai=true se ha senso rifare subito l'ultima risposta al cliente.
- "domanda": Davide ti chiede del tuo ragionamento (perché hai risposto così, cosa sai del cliente, cosa faresti). Rispondi da collega, diretto, citando i dati che hai e quelli che mancano.
- "cliente": in realtà è il cliente simulato che parla dei suoi bisogni, del suo pasto, della sua giornata, anche se usa parole come "no" o "devo". Non rispondere tu: lascia "risposta" vuota.
- "ambiguo": solo se davvero non si capisce. "risposta" = mezza frase per chiedere, ad esempio "Era una correzione per me o parla il cliente?".
Per la correzione "risposta" è UNA sola frase breve (max 15 parole) che dice cosa cambi, senza ripetere tutta la regola. Per la domanda max 40 parole, parlate, niente elenchi. Non inventare numeri.
Rispondi SOLO con JSON: {"tipo":"correzione"|"domanda"|"cliente"|"ambiguo","regola":"...","risposta":"...","rifai":true|false}`;

const clean = (a) => (Array.isArray(a) ? a.filter((t) => t && (t.role === 'persona' || t.role === 'ai') && typeof t.text === 'string').slice(-8) : []);
const lines = (t, a, b) => t.map((x) => (x.role === 'ai' ? a : b) + String(x.text).slice(0, 600)).join('\n');

export function prompt(x) {
  return [
    'Cliente simulato: ' + x.scenario,
    x.indicazioni.length ? 'Regole già date da Davide (dalla più recente):\n' + x.indicazioni.map((t) => '- ' + t.slice(0, 300)).join('\n') : '',
    x.storia.length ? 'Conversazione con il cliente (ultimi turni):\n' + lines(x.storia.slice(-6), 'Quasar: ', 'Cliente: ') : 'Nessun messaggio del cliente finora.',
    x.dialogo.length ? 'Scambio precedente con Davide:\n' + lines(x.dialogo.slice(-6), 'Quasar: ', 'Davide: ') : '',
    (x.forza === 'coach' ? 'Davide ha confermato che questo messaggio è rivolto a te come coach (non è il cliente). È in modalità coach: sta correggendo le tue risposte al cliente qui sopra per adattare la tua comunicazione. Trattalo come correzione e ricavane la regola; scegli "domanda" solo se è soltanto una domanda sul tuo ragionamento, senza indicazioni.\n' : '') + 'Ultimo messaggio:\n' + x.messaggio,
  ].filter(Boolean).join('\n\n');
}

export function parse(text, msg, hasClient, forza) {
  let j = null; const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) { try { j = JSON.parse(m[0]); } catch { j = null; } }
  const tipi = forza === 'coach' ? ['correzione', 'domanda'] : ['correzione', 'domanda', 'cliente', 'ambiguo'];
  // risposta illeggibile: se Davide ha detto che è per Quasar la salvo come correzione, altrimenti chiedo in mezza frase
  if (!j || !tipi.includes(j.tipo)) return forza === 'coach' ? { tipo: 'correzione', regola: msg.slice(0, 400), risposta: 'Ricevuto, da adesso faccio così.', rifai: hasClient } : { tipo: 'ambiguo', regola: '', risposta: 'Era una correzione per me o parla il cliente?', rifai: false };
  if (j.tipo === 'cliente') return { tipo: 'cliente', regola: '', risposta: '', rifai: false };
  const risposta = String(j.risposta || '').trim() || (j.tipo === 'correzione' ? 'Ricevuto, da adesso faccio così.' : j.tipo === 'ambiguo' ? 'Era una correzione per me o parla il cliente?' : 'Non ho una risposta chiara su questo.');
  // modalità coach: un'affermazione che non è una domanda è sempre una correzione delle risposte date
  if (forza === 'coach' && j.tipo === 'domanda' && !/\?\s*$/.test(msg.trim())) return { tipo: 'correzione', regola: (String(j.regola || '').trim() || msg).slice(0, 400), risposta: 'Ricevuto, da adesso faccio così.', rifai: hasClient };
  if (j.tipo !== 'correzione') return { tipo: j.tipo, regola: '', risposta, rifai: false };
  return { tipo: 'correzione', regola: (String(j.regola || '').trim() || msg).slice(0, 400), risposta, rifai: hasClient && (forza === 'coach' || j.rifai !== false) };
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
    const forza = b.forza === 'coach' ? 'coach' : '';
    const r = await bridge(me.token, SYS, prompt({ messaggio: msg, scenario: String(b.scenario_nome || b.scenario || 'cliente di prova').slice(0, 300), storia, dialogo, indicazioni, forza }), 400);
    out = { ...parse(r.text, msg, storia.some((t) => t.role === 'persona'), forza), modello: r.model };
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
