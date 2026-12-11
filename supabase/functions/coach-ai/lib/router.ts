// Router: sceglie il modello per compito e livello (tabella ai_model_routes), prova la chiave personale
// se l'utente ha "Collega la tua AI", poi il modello principale e le riserve in ordine.
import { callModel, ProviderError, type CallInput, type CallOutput, type Env, type Fetch } from './providers.ts';

export type Route = { task: string; level: string; provider: string; model: string; fallbacks: { provider: string; model: string }[]; max_input_tokens: number; max_output_tokens: number };
export type Attempt = { provider: string; model: string; ok: boolean; error?: string };
export type RouteResult = CallOutput & { byok: boolean; attempts: Attempt[] };
export type Byok = (inp: CallInput) => Promise<{ text: string; provider: string; model: string } | null>;

export function pickRoute(routes: Route[], task: string, level: string): Route {
  const r = routes.find((x) => x.task === task && x.level === level);
  if (!r) throw new Error(`nessun modello configurato per ${task}/${level}`);
  return r;
}

export function chain(r: Route): { provider: string; model: string }[] {
  const seen = new Set<string>();
  return [{ provider: r.provider, model: r.model }, ...(Array.isArray(r.fallbacks) ? r.fallbacks : [])]
    .filter((c) => { const k = c.provider + '|' + c.model; if (seen.has(k)) return false; seen.add(k); return true; });
}

export async function run(r: Route, inp: CallInput, env: Env, opts: { byok?: Byok; fetch?: Fetch } = {}): Promise<RouteResult> {
  const attempts: Attempt[] = [];
  const inpC = { ...inp, maxTokens: Math.min(inp.maxTokens || r.max_output_tokens, r.max_output_tokens) };
  if (opts.byok) {
    try {
      const b = await opts.byok(inpC);
      if (b) return { text: b.text, model: b.model, provider: b.provider, ms: 0, byok: true, attempts: [{ provider: 'byok:' + b.provider, model: b.model, ok: true }], usage: { in: 0, out: 0, cacheRead: 0, cacheWrite: 0 } };
    } catch (e) { attempts.push({ provider: 'byok', model: '', ok: false, error: String((e as Error).message || e).slice(0, 200) }); }
  }
  for (const c of chain(r)) {
    try {
      const out = await callModel(c.provider, c.model, inpC, env, opts.fetch);
      if (!out.text.trim()) throw new ProviderError(c.provider, 200, 'risposta vuota', true);
      attempts.push({ provider: c.provider, model: c.model, ok: true });
      return { ...out, byok: false, attempts };
    } catch (e) {
      const pe = e as ProviderError;
      attempts.push({ provider: c.provider, model: c.model, ok: false, error: String(pe.message || e).slice(0, 200) });
      if (pe instanceof ProviderError && !pe.retryable && pe.status !== 0) break;  // errore della richiesta: inutile riprovare altrove
    }
  }
  const err = new Error('AI_NON_DISPONIBILE');
  (err as any).attempts = attempts;
  throw err;
}
