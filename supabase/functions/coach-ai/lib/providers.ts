// Adattatori dei fornitori di modelli: stessa interfaccia per tutti, così il fornitore si cambia da tabella
// (ai_model_routes) senza toccare il codice. Nessuna chiave passa al frontend o nei log.

export type Msg = { role: 'user' | 'assistant'; content: string };
export type CallInput = { system: string; messages: Msg[]; maxTokens: number; json?: boolean; cacheSystem?: boolean };
export type CallOutput = { text: string; model: string; provider: string; usage: { in: number; out: number; cacheRead: number; cacheWrite: number }; ms: number };
export type Env = Record<string, string | undefined>;
export type Fetch = typeof fetch;

export class ProviderError extends Error {
  provider: string; status: number; retryable: boolean;
  constructor(provider: string, status: number, msg: string, retryable = true) {
    super(`${provider} ${status}: ${msg}`);
    this.provider = provider; this.status = status; this.retryable = retryable;
  }
}

async function post(f: Fetch, provider: string, url: string, headers: Record<string, string>, body: unknown, ms = 90000) {
  const r = await f(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  const txt = await r.text();
  let j: any = {};
  try { j = JSON.parse(txt); } catch { /* risposta non JSON */ }
  if (!r.ok) {
    const msg = String(j?.error?.message || j?.errors?.[0]?.message || txt).slice(0, 300);
    throw new ProviderError(provider, r.status, msg, r.status === 429 || r.status >= 500 || r.status === 408);
  }
  return j;
}

export function configured(env: Env): Record<string, boolean> {
  return {
    anthropic: !!env.ANTHROPIC_API_KEY,
    google: !!env.GEMINI_API_KEY && env.GEMINI_PAID === '1',   // mai il piano gratuito: i dati verrebbero usati da Google
    openai: !!env.OPENAI_API_KEY,
    openrouter: !!env.OPENROUTER_API_KEY,
    cloudflare: !!env.CF_ACCOUNT_ID && !!env.CF_AI_TOKEN,
    app: !!env.APP_AI_URL && !!env.APP_AI_KEY,                 // riserva: AI dell'app su Vercel (Cloudflare Gemma), chiave condivisa delle automazioni
  };
}

export async function callModel(provider: string, model: string, inp: CallInput, env: Env, f: Fetch = fetch): Promise<CallOutput> {
  const t0 = Date.now();
  if (!configured(env)[provider]) throw new ProviderError(provider, 0, 'fornitore non configurato', true);
  const sys = inp.json ? inp.system + '\n\nRispondi solo con JSON valido, senza testo fuori dal JSON.' : inp.system;

  if (provider === 'anthropic') {
    const j = await post(f, provider, 'https://api.anthropic.com/v1/messages',
      { 'x-api-key': env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' },
      { model, max_tokens: inp.maxTokens,
        system: inp.cacheSystem ? [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }] : sys,
        messages: inp.messages });
    const text = (j.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const u = j.usage || {};
    return { text, model: j.model || model, provider, ms: Date.now() - t0,
      usage: { in: u.input_tokens || 0, out: u.output_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0 } };
  }

  if (provider === 'google') {
    const j = await post(f, provider, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      { 'x-goog-api-key': env.GEMINI_API_KEY! },
      { systemInstruction: { parts: [{ text: sys }] },
        contents: inp.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: inp.maxTokens, ...(inp.json ? { responseMimeType: 'application/json' } : {}) } });
    const text = (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
    const u = j.usageMetadata || {};
    const cached = u.cachedContentTokenCount || 0;
    return { text, model, provider, ms: Date.now() - t0,
      usage: { in: Math.max(0, (u.promptTokenCount || 0) - cached), out: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0), cacheRead: cached, cacheWrite: 0 } };
  }

  if (provider === 'openai' || provider === 'openrouter') {
    const url = provider === 'openai' ? 'https://api.openai.com/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions';
    const key = provider === 'openai' ? env.OPENAI_API_KEY! : env.OPENROUTER_API_KEY!;
    const j = await post(f, provider, url, { authorization: 'Bearer ' + key },
      { model, max_completion_tokens: inp.maxTokens, messages: [{ role: 'system', content: sys }, ...inp.messages],
        ...(inp.json ? { response_format: { type: 'json_object' } } : {}) });
    const u = j.usage || {};
    const cached = u.prompt_tokens_details?.cached_tokens || 0;
    return { text: j.choices?.[0]?.message?.content || '', model: j.model || model, provider, ms: Date.now() - t0,
      usage: { in: Math.max(0, (u.prompt_tokens || 0) - cached), out: u.completion_tokens || 0, cacheRead: cached, cacheWrite: 0 } };
  }

  if (provider === 'cloudflare') {
    const j = await post(f, provider, `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/run/${model}`,
      { authorization: 'Bearer ' + env.CF_AI_TOKEN },
      { messages: [{ role: 'system', content: sys }, ...inp.messages], max_tokens: inp.maxTokens });
    const r = j.result || {};
    const text = typeof r.response === 'string' ? r.response : (r.choices?.[0]?.message?.content || JSON.stringify(r.response ?? ''));
    const u = r.usage || {};
    return { text, model, provider, ms: Date.now() - t0, usage: { in: u.prompt_tokens || 0, out: u.completion_tokens || 0, cacheRead: 0, cacheWrite: 0 } };
  }

  if (provider === 'app') {
    // /api/coach accetta system fino a 8000 caratteri e user fino a 12000: ciò che eccede il system passa in testa al messaggio
    const conv = inp.messages.map((m) => (m.role === 'assistant' ? 'Tua risposta precedente:\n' : '') + m.content).join('\n\n');
    // il proxy taglia l'uscita a 1000 token: chiediamo un JSON compatto, altrimenti arriva troncato e viene scartato
    const sysA = sys + (inp.json ? '\n\nLimite rigido: tutto il JSON deve stare sotto 450 parole. Frasi brevi, niente ripetizioni tra i campi.' : '');
    const head = sysA.length > 8000 ? sysA.slice(0, sysA.length - 8000) + '\n\n' : '';
    const sysT = sysA.length > 8000 ? sysA.slice(-8000) : sysA;
    const user = (head + conv).slice(-12000);
    const j = await post(f, provider, env.APP_AI_URL!, { 'x-flows-ai': env.APP_AI_KEY! }, { system: sysT, user, maxTokens: Math.min(inp.maxTokens, 1000) }, 60000);
    const text = String(j.text || '');
    // il proxy non restituisce i token: stima prudente da caratteri (4 caratteri ≈ 1 token)
    return { text, model: j.model || model, provider, ms: Date.now() - t0,
      usage: { in: Math.ceil((sysT.length + user.length) / 4), out: Math.ceil(text.length / 4), cacheRead: 0, cacheWrite: 0 } };
  }

  throw new ProviderError(provider, 0, 'fornitore sconosciuto', false);
}

// embedding per la ricerca nel metodo (bge-m3 su Cloudflare, 1024 dimensioni)
export async function embed(texts: string[], env: Env, model = '@cf/baai/bge-m3', f: Fetch = fetch): Promise<{ vectors: number[][]; tokens: number }> {
  if (!configured(env).cloudflare) throw new ProviderError('cloudflare', 0, 'embedding non configurato (CF_ACCOUNT_ID/CF_AI_TOKEN)', false);
  const j = await post(f, 'cloudflare', `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/run/${model}`,
    { authorization: 'Bearer ' + env.CF_AI_TOKEN }, { text: texts });
  const vectors: number[][] = j.result?.data || [];
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== 1024)) throw new ProviderError('cloudflare', 200, 'embedding con dimensioni inattese', false);
  const tokens = j.result?.usage?.prompt_tokens ?? texts.reduce((a, t) => a + Math.ceil(t.length / 4), 0);
  return { vectors, tokens };
}
