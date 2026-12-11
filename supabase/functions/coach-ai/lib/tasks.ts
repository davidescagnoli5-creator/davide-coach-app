// Compiti strutturati delle Fasi 2-3: analisi del cliente, messaggio del mattino, bozze di piano, periodizzazione, correzioni.
// Stesso percorso di rispondi_domanda: sicurezza a regole fisse -> metodo -> modello -> controllo numeri/confine -> registro -> addebito.
// Nessun compito modifica i piani del cliente: produce una PROPOSTA che il professionista approva e applica.
import { assess, type SafetyResult } from './safety.ts';
import { costUsd, estimateUsd, chargeUsd } from './cost.ts';
import { pickRoute, run } from './router.ts';
import { validateAnswer } from './validate.ts';
import { APP_SECTIONS, DEFAULT_BASE_PROMPT, numbersIn, type Deps, type Level, type Requester } from './pipeline.ts';

export type Task = 'analizza_cliente' | 'messaggio_mattino' | 'genera_piano' | 'aggiorna_periodizzazione' | 'proponi_correzione';
export type ClientData = Record<string, unknown>;
export type TaskDeps = Deps & { loadData: (clientId: string) => Promise<ClientData>; autoMorning?: (clientId: string) => Promise<boolean> };

const UNIVERSI = 'corporeo, nutrizionale, sistemico, ambientale, identitario';
const COMMON = `Regole di formato (solo JSON). Campi sempre presenti:
"testo": sintesi per il professionista o messaggio per la persona (vedi compito),
"fonti": [{"tipo":"doc"|"regola"|"dato","ref":"D1 | codice | nome del campo"}],
"numeri": [{"valore":"numero con unità","fonte":"campo dei dati","formula":"se calcolato"}] per OGNI numero che scrivi in qualsiasi campo,
"dati_mancanti": [{"dato":"cosa manca","dove":"sezione dell'app"}].`;

export const SPECS: Record<Task, { maxWords: number; instruction: string; format: string; safetyFromData: boolean }> = {
  analizza_cliente: {
    maxWords: 500, safetyFromData: true,
    instruction: `Compito: ANALISI DEL CLIENTE sui 5 universi (${UNIVERSI}). Leggi i dati e descrivi lo stato di ogni universo con i dati che lo sostengono.
Individua l'universo che oggi cede per primo e da dove partire (pilastro Roadmap). Non inventare: dove mancano dati scrivi "dato mancante" e mettilo in dati_mancanti.
Proponi al massimo 3 prossimi passi concreti, ognuno con l'universo che tocca e l'effetto atteso sugli altri. Indica il binario SAO solo se i dati lo permettono, citando il trigger.`,
    format: `Campi aggiuntivi: "universi": {"corporeo":{"stato":"...","dati":["campo: valore"],"attenzione":"..."}, ... tutti e 5},
"cede_per_primo": "nome universo", "perche": "...", "sao": {"binario":"... o non determinabile","trigger":"..."},
"prossimi_passi": [{"azione":"...","universo":"...","effetto_sugli_altri":"..."}]. "testo" = sintesi per il professionista, max 120 parole.`,
  },
  messaggio_mattino: {
    maxWords: 90, safetyFromData: true,
    instruction: `Compito: MESSAGGIO DEL MATTINO per la persona. Max 80 parole, tono SOP (tu, plurale di squadra, caldo, concreto).
Parti da un dato di ieri o di stanotte (sonno, HRV, readiness, allenamento, diario) e dai UNA sola cosa da fare oggi, con il perché.
Se i dati di ieri mancano, niente numeri: chiedi com'è andata e ricorda dove inserirli. Mai indicazioni di carico se ci sono dolori segnalati.`,
    format: `"testo" = il messaggio per la persona.`,
  },
  genera_piano: {
    maxWords: 900, safetyFromData: true,
    instruction: `Compito: BOZZA DI PIANO (alimentare, allenamento o integrazione, secondo la richiesta del professionista). È una bozza da rivedere, non un piano definitivo.
Rispetta i dati e i piani attuali. Grammature o carichi solo se ricavati dai dati con formula dichiarata; altrimenti indica porzioni o intensità in modo qualitativo e segnala il dato mancante.
Prevedi piano A (settimana normale), B (cene) e C (trasferta) quando la richiesta riguarda l'alimentazione o l'agenda.`,
    format: `Campi aggiuntivi: "tipo": "alimentare"|"allenamento"|"integrazione", "piano": {"A":[...],"B":[...],"C":[...]} oppure {"sedute":[...]},
"motivazioni": ["perché di ogni scelta, con l'universo"]. "testo" = sintesi per il professionista, max 120 parole.`,
  },
  aggiorna_periodizzazione: {
    maxWords: 600, safetyFromData: true,
    instruction: `Compito: PROPOSTA DI AGGIORNAMENTO DELLA PERIODIZZAZIONE (micro/meso/macrociclo) sulla base dei registri di allenamento, del recupero (HRV, sonno, readiness) e dei dolori.
Con dolori nuovi o segnali d'allarme non proporre aumenti di carico. Non proporre passaggi di fase del percorso se il documento delle fasi non è approvato.`,
    format: `Campi aggiuntivi: "modifiche": [{"cosa":"...","prima":"...","dopo":"...","perche":"..."}], "settimana_scarico": true|false con motivo.
"testo" = sintesi per il professionista, max 100 parole.`,
  },
  proponi_correzione: {
    maxWords: 500, safetyFromData: true,
    instruction: `Compito: PROPOSTA DI CORREZIONE sul percorso, a partire dalla richiesta del professionista o dall'evento indicato (trasferta, cena, stallo, dolore, sonno).
Proponi la correzione minima che risolve il problema, con il piano adatto alla settimana reale (A/B/C) e il perché.`,
    format: `Campi aggiuntivi: "correzioni": [{"area":"alimentazione|allenamento|integrazione|abitudini","proposta":"...","universo":"...","perche":"..."}],
"messaggio_cliente": "bozza di messaggio alla persona, max 80 parole". "testo" = sintesi per il professionista, max 100 parole.`,
  },
};

// testi liberi dei dati (note, diario, check-in) su cui applicare il controllo dolore anche quando non c'è una domanda
export function freeText(data: ClientData): string {
  const pick = (k: string) => (Array.isArray((data as any)[k]) ? (data as any)[k] : []);
  return [...pick('allenamenti_recenti').map((w: any) => w.note || ''), ...pick('eventi').map((e: any) => e.body || ''),
    ...pick('questionari').map((q: any) => JSON.stringify(q.risposte || '')).slice(0, 3)].join('\n').slice(0, 6000);
}

export type TaskInput = { requester: Requester; clientId: string; task: Task; level: Level; richiesta?: string };

export async function runTask(d: TaskDeps, x: TaskInput) {
  const spec = SPECS[x.task];
  if (!spec) throw new Error('COMPITO_SCONOSCIUTO');
  const [ctx, data] = await Promise.all([d.loadContext(x.clientId), d.loadData(x.clientId)]);
  await d.logTool({ tool: 'leggi_dati_cliente', mode: 'lettura', client_id: x.clientId, user_id: x.requester.id, input: { compito: x.task }, output: { sezioni: Object.keys(data) } });
  const richiesta = String(x.richiesta || '').trim().slice(0, 3000);
  const s: SafetyResult = assess([richiesta, spec.safetyFromData ? freeText(data) : ''].join('\n'), ctx.knownPainParts);

  const [hits, rules, base] = await Promise.all([d.kbSearch((richiesta || x.task.replace('_', ' ')) + ' ' + UNIVERSI), d.rules(), d.prompt(x.task)]);
  const refs = hits.map((_, i) => 'D' + (i + 1));
  const ruleRefs = rules.map((r) => r.code);
  const safety = s.risk === 'allarme' || s.risk === 'dolore_nuovo'
    ? `SICUREZZA: nei dati c'è un ${s.risk === 'allarme' ? "segnale d'allarme" : 'dolore nuovo'} (${s.matches.join(', ') || s.bodyParts.join(', ')}). Nessuna indicazione di carico, serie, ripetizioni o chili. Segnala al professionista e, per l'allarme, consiglia visita medica o fisioterapica.`
    : s.risk === 'dolore_noto' ? 'SICUREZZA: dolore già noto nello storico: regola del metodo, a fine allenamento non più dolore di quando si è cominciato.' : '';
  const system = [base.body || DEFAULT_BASE_PROMPT,
    rules.length ? 'Regole attive del metodo:\n' + rules.map((r) => `[R:${r.code}] ${r.name}: ${r.description}`).join('\n') : '',
    safety, spec.instruction, APP_SECTIONS + ' In "dove" scrivi una di queste sezioni, non il nome tecnico del campo.', COMMON, spec.format].filter(Boolean).join('\n\n');
  const user = 'Documenti del metodo:\n' + (hits.length ? hits.map((h, i) => `[D${i + 1}] ${h.title} · ${h.heading}\n${h.content}`).join('\n\n') : '(nessun documento approvato pertinente)') +
    '\n\nDati del cliente (pseudonimo, nessun nome):\n' + JSON.stringify({ profilo_ai: ctx.memory, eventi: ctx.events.slice(0, 15), ...data }).slice(0, 40000) +
    (richiesta ? '\n\nRichiesta del professionista:\n' + richiesta : '');

  const route = pickRoute(d.routes, x.task, x.level);
  const price = d.prices[route.model];
  if (!price) throw new Error('LISTINO_MANCANTE ' + route.model);
  const est = chargeUsd(estimateUsd(price, system + user, route.max_output_tokens), x.requester.markup);
  if (!x.requester.free && !x.requester.byokActive) {
    const bal = await d.balance(x.requester.id);
    if (bal < est) { const e = new Error('CREDITI_INSUFFICIENTI'); (e as any).stima = est; (e as any).saldo = bal; throw e; }
  }
  const input = { system, messages: [{ role: 'user' as const, content: user }], maxTokens: route.max_output_tokens, json: true, cacheSystem: true };
  const opts = { byok: x.requester.byokActive ? d.byok : undefined, fetch: d.fetch };
  let out = await run(route, input, d.env, opts);
  const calls = [out];
  const allowed = [...numbersIn(data), ...numbersIn(ctx)];
  let v = validateAnswer(out.text, s, allowed, [...refs, ...ruleRefs]);
  if (!v.ok) {
    out = await run(route, { ...input, messages: [...input.messages, { role: 'assistant', content: out.text }, { role: 'user', content: 'Correggi. Problemi: ' + v.problems.join('; ') + '. Ogni numero va dichiarato in "numeri" con fonte o formula, oppure tolto. Rispondi di nuovo solo in JSON.' }] }, d.env, opts);
    calls.push(out);
    v = validateAnswer(out.text, s, allowed, [...refs, ...ruleRefs]);
  }
  let cost = 0;
  for (const c of calls) { const p = d.prices[c.model] || price; cost += c.byok ? 0 : costUsd(p, c.usage); }
  cost = Math.round(cost * 1e6) / 1e6;
  const charged = x.requester.free || out.byok ? 0 : chargeUsd(cost, x.requester.markup);

  // il messaggio del mattino è l'unica azione automatica ammessa (Davide 11/12), e solo se attivata e senza rischi
  const auto = x.task === 'messaggio_mattino' && v.ok && s.risk === 'nessuno' && d.autoMorning ? await d.autoMorning(x.clientId) : false;
  const autonomousSelf = x.requester.isClient && !ctx.hasPro && x.task === 'messaggio_mattino';
  const status = !v.ok ? 'bloccata' : auto ? 'automatica' : autonomousSelf ? 'applicata' : 'proposta';
  const a = v.answer;
  const fonti = (a?.fonti || []).map((f) => { const k = refs.indexOf(f.ref); return k >= 0 ? { tipo: 'doc' as const, ref: `${hits[k].slug}@v${hits[k].version}#${hits[k].heading}` } : f; });
  const id = await d.recordDecision({
    requested_by: x.requester.id, client_id: x.clientId, action: x.task, level: x.level, status,
    risk: s.risk === 'allarme' ? 'allarme' : s.risk === 'dolore_nuovo' ? 'dolore_nuovo' : s.risk === 'dolore_noto' ? 'basso' : 'nessuno',
    client_visible: status === 'automatica' || status === 'applicata',
    target_kind: x.task === 'genera_piano' ? String((a?.dettaglio as any)?.tipo || 'piano') : x.task === 'analizza_cliente' ? 'memoria' : '',
    before_state: { richiesta: richiesta || null },
    after_state: { testo: a?.testo || null, ...(a?.dettaglio || {}), problemi: v.problems },
    rationale: v.ok ? 'Proposta generata con metodo e dati del cliente, controllata dalle regole.' : 'Scartata dai controlli: ' + v.problems.join('; '),
    sources: fonti, missing: a?.dati_mancanti || [], provider: out.provider, model: out.model, prompt_version: base.version,
  });
  for (const c of calls) await d.logTool({ decision_id: id, tool: 'modello', mode: 'lettura', client_id: x.clientId, user_id: x.requester.id, input: { modello: c.model, tentativi: c.attempts }, output: { token: c.usage }, ms: c.ms });
  const usageId = await d.logUsage({ payer_id: x.requester.id, client_id: x.clientId, feature: x.task, level: x.level, provider: out.provider, model: out.model, byok: out.byok,
    tokens_in: calls.reduce((t, c) => t + c.usage.in, 0), tokens_out: calls.reduce((t, c) => t + c.usage.out, 0),
    tokens_cache_read: calls.reduce((t, c) => t + c.usage.cacheRead, 0), tokens_cache_write: calls.reduce((t, c) => t + c.usage.cacheWrite, 0),
    cost_usd: cost, charged_usd: charged, decision_id: id });
  if (charged > 0) await d.charge(x.requester.id, charged, usageId);
  if (s.risk === 'allarme') await d.recordEvent({ client_id: x.clientId, kind: 'segnale', universe: 'corporeo', body: 'Segnale rilevato nei dati durante ' + x.task, data: { rischio: 'allarme', regole: s.matches, parti: s.bodyParts }, source: 'coach-ai', client_visible: false });

  const showText = !x.requester.isClient || status === 'applicata' || status === 'automatica';
  return { decision_id: id, compito: x.task, status, risk: s.risk, testo: showText ? (a?.testo || null) : null, dettaglio: showText ? (a?.dettaglio || null) : null,
    fonti, dati_mancanti: a?.dati_mancanti || [], modello: out.model, fornitore: out.provider, costo_usd: cost, addebito_usd: charged, problemi: v.problems };
}
