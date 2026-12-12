// Modalità coach della fase di prova: Davide parla a Quasar da formatore (non da cliente).
// Il modello capisce se è una correzione (da salvare come regola e applicare subito) o una domanda sul suo modo di rispondere.
import { pickRoute, run, type Route } from './router.ts';
import type { Env, Fetch } from './providers.ts';
import type { Turn } from './pipeline.ts';

export type CoachIn = { messaggio: string; scenario: string; storia: Turn[]; dialogo: Turn[]; indicazioni: string[]; level: string };
export type CoachOut = { tipo: 'correzione' | 'domanda'; regola: string; risposta: string; rifai: boolean; modello: string };

const SYS = `Sei Quasar, AI di coaching sui 5 universi (Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale) del metodo DS Multiverse, in fase di addestramento.
Ora NON parli con un cliente: parli con Davide, il coach titolare del metodo, che ti sta formando mentre ti prova con un cliente simulato.
Capisci cosa ti sta dicendo:
- "correzione": ti dice cosa hai sbagliato, come dovevi rispondere, cosa fare o non fare, un tono, una regola. Trasformala in una regola breve, generale e riusabile (max 2 frasi, imperativo, in italiano) e riformula a Davide in una frase cosa farai d'ora in poi. rifai=true se ha senso rifare subito l'ultima risposta al cliente con la regola nuova.
- "domanda": ti chiede perché hai risposto così, cosa sai del cliente, cosa faresti, cosa ne pensi. Rispondi tu da collega, in modo diretto e onesto, citando i dati del cliente quando servono e dicendo quali mancano. Niente regola.
Parli a voce: frasi brevi e naturali, massimo 70 parole, niente elenchi né simboli. Non inventare numeri.
Rispondi SOLO con JSON: {"tipo":"correzione"|"domanda","regola":"...","risposta":"...","rifai":true|false}`;

const lines = (t: Turn[], a: string, b: string) => t.map((x) => (x.role === 'ai' ? a : b) + String(x.text || '').slice(0, 600)).join('\n');

export function coachPrompt(x: CoachIn): string {
  return [
    'Cliente simulato: ' + x.scenario,
    x.indicazioni.length ? 'Regole già date da Davide:\n' + x.indicazioni.map((t) => '- ' + t.slice(0, 300)).join('\n') : '',
    x.storia.length ? 'Conversazione con il cliente (ultimi turni):\n' + lines(x.storia.slice(-6), 'Quasar: ', 'Cliente: ') : 'Nessun messaggio del cliente finora.',
    x.dialogo.length ? 'Scambio precedente con Davide:\n' + lines(x.dialogo.slice(-6), 'Quasar: ', 'Davide: ') : '',
    'Davide ora ti dice:\n' + x.messaggio,
  ].filter(Boolean).join('\n\n');
}

export function parseCoach(text: string, msg: string, hasClient: boolean): Omit<CoachOut, 'modello'> {
  let j: any = null;
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) { try { j = JSON.parse(m[0]); } catch { j = null; } }
  if (!j || (j.tipo !== 'correzione' && j.tipo !== 'domanda')) {
    // risposta illeggibile: meglio non perdere l'indicazione di Davide, la salvo così com'è
    return { tipo: 'correzione', regola: msg.slice(0, 400), risposta: 'Ricevuto, lo terrò presente da adesso.', rifai: hasClient };
  }
  const risposta = String(j.risposta || '').trim() || (j.tipo === 'correzione' ? 'Ricevuto, lo terrò presente da adesso.' : 'Non ho una risposta chiara su questo.');
  if (j.tipo === 'domanda') return { tipo: 'domanda', regola: '', risposta, rifai: false };
  const regola = String(j.regola || '').trim() || msg;
  return { tipo: 'correzione', regola: regola.slice(0, 400), risposta, rifai: hasClient && j.rifai !== false };
}

export async function coachTurn(d: { routes: Route[]; env: Env; fetch?: Fetch }, x: CoachIn): Promise<CoachOut> {
  const route = pickRoute(d.routes, 'rispondi_domanda', x.level);
  const out = await run(route, { system: SYS, messages: [{ role: 'user', content: coachPrompt(x) }], maxTokens: Math.min(route.max_output_tokens, 600), json: true }, d.env, { fetch: d.fetch });
  return { ...parseCoach(out.text, x.messaggio, x.storia.some((t) => t.role === 'persona')), modello: out.model };
}
