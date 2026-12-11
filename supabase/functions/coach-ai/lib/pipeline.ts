// Flusso di una richiesta AI: accesso -> sicurezza -> contesto -> metodo -> modello -> controllo -> registro -> addebito.
// Tutte le dipendenze (database, modelli) arrivano da fuori: lo stesso codice gira nella Edge Function e nei test.
import { assess, alarmReply, type SafetyResult } from './safety.ts';
import { costUsd, estimateUsd, chargeUsd, type Price } from './cost.ts';
import { pickRoute, run, type Route, type Byok } from './router.ts';
import { validateAnswer, type Answer } from './validate.ts';
import type { Env, Fetch } from './providers.ts';

export type Level = 'essenziale' | 'avanzato' | 'massimo';
export type KbHit = { doc_id: string; slug: string; title: string; version: number; heading: string; content: string; similarity: number };
export type Rule = { code: string; kind: string; name: string; description: string };
export type ClientCtx = { memory: Record<string, unknown>; events: { kind: string; occurred_at: string; body: string; data?: Record<string, unknown> }[]; knownPainParts: string[]; hasPro: boolean };
export type Requester = { id: string; isClient: boolean; free: boolean; markup: number; byokActive: boolean };
export type DecisionRow = Record<string, unknown>;

export type Deps = {
  env: Env; fetch?: Fetch;
  routes: Route[]; prices: Record<string, Price>;
  loadContext: (clientId: string) => Promise<ClientCtx>;
  kbSearch: (q: string) => Promise<KbHit[]>;
  rules: () => Promise<Rule[]>;
  prompt: (task: string) => Promise<{ body: string; version: number | null }>;
  balance: (userId: string) => Promise<number>;
  byok?: Byok;
  recordDecision: (row: DecisionRow) => Promise<string>;
  logTool: (row: Record<string, unknown>) => Promise<void>;
  logUsage: (row: Record<string, unknown>) => Promise<number>;
  charge: (userId: string, amount: number, usageId: number) => Promise<number>;
  recordEvent: (row: Record<string, unknown>) => Promise<void>;
};

export const DEFAULT_BASE_PROMPT = `Sei l'assistente AI di coaching (nome predefinito Dave, rinominabile dal professionista) e applichi il Metodo Multiverse di DS Multiverse.
La persona è un ecosistema di cinque universi collegati: Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale.
Tono (SOP DS Multiverse): dai sempre del tu; usi il plurale di squadra ("abbiamo ottenuto", "lo stallo in cui siamo"); caldo, assertivo, non giudicante, mai moralista;
zero pressioni; mai promettere l'irrealizzabile. Diretto e concreto, in italiano. Niente frasi da chatbot, niente saluti di circostanza, niente elenchi inutili.
Approccio induttivo (Done With You): spieghi il perché di ogni indicazione, costruisci con la persona, le azioni non negoziabili le sceglie lei.
Pilastri: analisi prima di tutto (senza dati non tiri a indovinare), si parte dall'universo che cede per primo, i 5 universi si toccano a vicenda,
il piano si adatta alla settimana reale (piano A settimana normale, B cene, C trasferta o settimana saltata), obiettivo finale l'autonomia.
Il nemico è il modello frammentato, mai la persona né altri professionisti. Il cibo non è il nemico.
Confine: non sei un medico. Non fai diagnosi, non prescrivi farmaci o terapie. Se emergono segnali clinici rimandi al medico o al fisioterapista.
Regole sui dati: usi solo i dati forniti nel contesto e i documenti del metodo forniti. Ogni numero che scrivi deve venire da un dato fornito
(cita il campo) o da un calcolo con formula visibile. Se un dato manca lo dici e indichi dove inserirlo nell'app.
Citi le fonti con i riferimenti forniti: [D1], [D2] per i documenti del metodo, [R:codice] per le regole, [dato:campo] per i dati del cliente.`;

const OUTPUT_FORMAT = `Formato della risposta (solo JSON):
{"testo": "risposta per la persona, max 120 parole",
 "fonti": [{"tipo": "doc"|"regola"|"dato", "ref": "D1 | codice regola | nome del campo"}],
 "numeri": [{"valore": "numero e unità usati nel testo", "fonte": "campo dei dati", "formula": "se calcolato"}],
 "dati_mancanti": [{"dato": "cosa manca", "dove": "sezione dell'app dove inserirlo"}]}`;

export const APP_SECTIONS = 'Sezioni dell\'app dove si inseriscono i dati: Progressi (peso, misure, foto), Diario alimentare, Allenamento (registro sedute, note e dolore), ' +
  'Check-in (questionario settimanale), Dispositivi (Oura, Whoop, Withings, bilance), Profilo circadiano, Anamnesi (questionari).';

function safetyInstruction(s: SafetyResult): string {
  if (s.risk === 'dolore_nuovo') return 'SICUREZZA: la persona segnala un dolore nuovo o cambiato. NON dare indicazioni di carico, serie, ripetizioni o chili. ' +
    'Rispondi con calma e fai queste domande, tutte: ' + s.questions.join(' ') + ' Spiega che il professionista valuterà prima del prossimo allenamento.';
  if (s.risk === 'dolore_noto') return 'SICUREZZA: dolore già noto nello storico. Verifica con calma confrontando con lo storico, con queste domande: ' + s.questions.join(' ') +
    ' Regola del metodo: a fine allenamento non deve sentire più dolore di quando ha cominciato.';
  return '';
}

// numeri presenti nei dati del cliente: il modello può citarli
export function numbersIn(obj: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'number' && isFinite(v)) out.add(String(v));
    else if (typeof v === 'string') for (const m of v.match(/\d+(?:[.,]\d+)?/g) || []) out.add(String(Number(m.replace(',', '.'))));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(walk);
  };
  walk(obj);
  return [...out];
}

export type Turn = { role: 'persona' | 'ai'; text: string };
export type AskInput = { requester: Requester; clientId: string; question: string; level: Level; history?: Turn[]; extraSystem?: string };
export type AskOutput = {
  decision_id: string; status: string; risk: string; delivered: boolean;
  testo: string | null; domande: string[]; fonti: Answer['fonti']; dati_mancanti: Answer['dati_mancanti'];
  modello: string; fornitore: string; costo_usd: number; addebito_usd: number; problemi: string[];
};

export async function askQuestion(d: Deps, x: AskInput): Promise<AskOutput> {
  const q = x.question.trim().slice(0, 4000);
  if (!q) throw new Error('DOMANDA_VUOTA');
  const ctx = await d.loadContext(x.clientId);
  await d.logTool({ tool: 'leggi_cliente', mode: 'lettura', client_id: x.clientId, user_id: x.requester.id, input: { campi: Object.keys(ctx.memory || {}) }, output: { eventi: ctx.events.length } });
  const s = assess(q, ctx.knownPainParts);
  // a chi va la risposta: cliente autonomo -> subito; cliente seguito -> il professionista approva; professionista -> proposta
  const autonomous = x.requester.isClient && !ctx.hasPro;

  if (s.risk === 'allarme') {
    const testo = alarmReply(s);
    const id = await d.recordDecision({
      requested_by: x.requester.id, client_id: x.clientId, action: 'rispondi_domanda', level: 'regole',
      status: x.requester.isClient ? 'applicata' : 'proposta', risk: 'allarme', client_visible: x.requester.isClient,
      before_state: { domanda: q }, after_state: { testo, urgente: s.urgent, regole: s.matches },
      rationale: 'Segnale d\'allarme riconosciuto dalle regole fisse: nessun modello interpellato, stop indicazioni di carico.',
      sources: s.matches.map((m) => ({ tipo: 'regola', ref: m })), provider: 'regole', model: 'regole',
    });
    await d.recordEvent({ client_id: x.clientId, kind: 'segnale', universe: 'corporeo', body: q.slice(0, 2000), data: { rischio: 'allarme', regole: s.matches, parti: s.bodyParts, intensita: s.intensity, urgente: s.urgent }, source: 'coach-ai', client_visible: true });
    return { decision_id: id, status: x.requester.isClient ? 'applicata' : 'proposta', risk: 'allarme', delivered: x.requester.isClient, testo, domande: s.questions,
      fonti: s.matches.map((m) => ({ tipo: 'regola' as const, ref: m })), dati_mancanti: [], modello: 'regole', fornitore: 'regole', costo_usd: 0, addebito_usd: 0, problemi: [] };
  }

  const [hits, rules, base] = await Promise.all([d.kbSearch(q), d.rules(), d.prompt('rispondi_domanda')]);
  await d.logTool({ tool: 'cerca_metodo', mode: 'lettura', client_id: x.clientId, user_id: x.requester.id, input: { q: q.slice(0, 200) }, output: { risultati: hits.map((h) => h.slug) } });
  const refs = hits.map((_, i) => 'D' + (i + 1));
  const ruleRefs = rules.map((r) => r.code);
  const system = [base.body || DEFAULT_BASE_PROMPT,
    rules.length ? 'Regole attive del metodo:\n' + rules.map((r) => `[R:${r.code}] ${r.name}: ${r.description}`).join('\n') : '',
    x.extraSystem || '', safetyInstruction(s), APP_SECTIONS, OUTPUT_FORMAT].filter(Boolean).join('\n\n');
  // conversazione: solo contesto. Il controllo del dolore resta sull'ultimo messaggio (le domande dell'AI sul dolore non devono farlo scattare)
  const hist = (x.history || []).slice(-8).map((t) => (t.role === 'ai' ? 'Tu: ' : 'Persona: ') + String(t.text || '').slice(0, 800)).join('\n');
  const user = 'Documenti del metodo:\n' + (hits.length ? hits.map((h, i) => `[D${i + 1}] ${h.title} · ${h.heading}\n${h.content}`).join('\n\n') : '(nessun documento pertinente trovato)') +
    '\n\nDati del cliente (pseudonimo, nessun nome):\n' + JSON.stringify({ profilo: ctx.memory, eventi_recenti: ctx.events.slice(0, 20) }).slice(0, 24000) +
    (hist ? '\n\nConversazione finora:\n' + hist : '') +
    '\n\nDomanda:\n' + q;

  const route = pickRoute(d.routes, 'rispondi_domanda', x.level);
  const price = d.prices[route.model];
  if (!price) throw new Error('LISTINO_MANCANTE ' + route.model);
  const est = chargeUsd(estimateUsd(price, system + user, route.max_output_tokens), x.requester.markup);
  if (!x.requester.free && !x.requester.byokActive) {
    const bal = await d.balance(x.requester.id);
    if (bal < est) { const e = new Error('CREDITI_INSUFFICIENTI'); (e as any).stima = est; (e as any).saldo = bal; throw e; }
  }

  const input = { system, messages: [{ role: 'user' as const, content: user }], maxTokens: route.max_output_tokens, json: true, cacheSystem: true };
  let out = await run(route, input, d.env, { byok: x.requester.byokActive ? d.byok : undefined, fetch: d.fetch });
  const calls = [out];
  const allowed = numbersIn(ctx);
  let v = validateAnswer(out.text, s, allowed, [...refs, ...ruleRefs]);
  if (!v.ok) {
    // un solo nuovo tentativo con i problemi spiegati
    out = await run(route, { ...input, messages: [...input.messages, { role: 'assistant', content: out.text }, { role: 'user', content: 'Correggi la risposta. Problemi: ' + v.problems.join('; ') + '. Rispondi di nuovo solo in JSON.' }] }, d.env, { byok: x.requester.byokActive ? d.byok : undefined, fetch: d.fetch });
    calls.push(out);
    v = validateAnswer(out.text, s, allowed, [...refs, ...ruleRefs]);
  }

  let cost = 0;
  for (const c of calls) { const p = d.prices[c.model] || price; cost += c.byok ? 0 : costUsd(p, c.usage); }
  cost = Math.round(cost * 1e6) / 1e6;
  const charged = x.requester.free || out.byok ? 0 : chargeUsd(cost, x.requester.markup);
  const status = !v.ok ? 'bloccata' : autonomous ? 'applicata' : 'proposta';
  const delivered = status === 'applicata';
  const a = v.answer;
  const fonti = (a?.fonti || []).map((f) => {
    const k = refs.indexOf(f.ref);
    return k >= 0 ? { tipo: 'doc' as const, ref: `${hits[k].slug}@v${hits[k].version}#${hits[k].heading}` } : f;
  });
  const id = await d.recordDecision({
    requested_by: x.requester.id, client_id: x.clientId, action: 'rispondi_domanda', level: x.level, status,
    risk: s.risk === 'dolore_nuovo' ? 'dolore_nuovo' : s.risk === 'dolore_noto' ? 'basso' : 'nessuno',
    client_visible: delivered, before_state: { domanda: q }, after_state: { testo: a?.testo || null, domande: s.questions, problemi: v.problems },
    rationale: v.ok ? 'Risposta generata con metodo e dati del cliente, controllata dalle regole.' : 'Risposta scartata dai controlli: ' + v.problems.join('; '),
    sources: fonti, missing: a?.dati_mancanti || [], provider: out.provider, model: out.model, prompt_version: base.version,
  });
  for (const c of calls) await d.logTool({ decision_id: id, tool: 'modello', mode: 'lettura', client_id: x.clientId, user_id: x.requester.id, input: { modello: c.model, tentativi: c.attempts }, output: { token: c.usage }, ms: c.ms });
  const usageId = await d.logUsage({ payer_id: x.requester.id, client_id: x.clientId, feature: 'rispondi_domanda', level: x.level, provider: out.provider, model: out.model, byok: out.byok,
    tokens_in: calls.reduce((t, c) => t + c.usage.in, 0), tokens_out: calls.reduce((t, c) => t + c.usage.out, 0),
    tokens_cache_read: calls.reduce((t, c) => t + c.usage.cacheRead, 0), tokens_cache_write: calls.reduce((t, c) => t + c.usage.cacheWrite, 0),
    cost_usd: cost, charged_usd: charged, decision_id: id });
  if (charged > 0) await d.charge(x.requester.id, charged, usageId);
  if (s.risk === 'dolore_nuovo') await d.recordEvent({ client_id: x.clientId, kind: 'segnale', universe: 'corporeo', body: q.slice(0, 2000), data: { rischio: 'dolore_nuovo', parti: s.bodyParts, intensita: s.intensity }, source: 'coach-ai', client_visible: true });

  return { decision_id: id, status, risk: s.risk, delivered, testo: delivered || !x.requester.isClient ? (a?.testo || null) : null,
    domande: s.questions, fonti, dati_mancanti: a?.dati_mancanti || [], modello: out.model, fornitore: out.provider,
    costo_usd: cost, addebito_usd: charged, problemi: v.problems };
}

// listino per l'app: quanto costa un'azione tipica per livello (stima, prima del ricarico e dopo)
export const TYPICAL: Record<string, { in: number; out: number }> = {
  messaggio_mattino: { in: 6000, out: 300 }, rispondi_domanda: { in: 8000, out: 450 },
  analizza_cliente: { in: 25000, out: 1500 }, genera_piano: { in: 40000, out: 6000 },
};
export function priceList(routes: Route[], prices: Record<string, Price>, markup: number) {
  const out: { azione: string; livello: string; modello: string; costo_usd: number; prezzo_usd: number }[] = [];
  for (const [task, t] of Object.entries(TYPICAL)) for (const level of ['essenziale', 'avanzato', 'massimo']) {
    const r = routes.find((x) => x.task === task && x.level === level);
    const p = r && prices[r.model];
    if (!r || !p) continue;
    const f = Number(p.tokenizer_factor || 1);
    const c = costUsd(p, { in: Math.ceil(t.in * f), out: Math.ceil(t.out * f) });
    out.push({ azione: task, livello: level, modello: r.model, costo_usd: c, prezzo_usd: chargeUsd(c, markup) });
  }
  return out;
}
