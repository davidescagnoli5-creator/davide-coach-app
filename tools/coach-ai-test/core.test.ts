// Test del nucleo coach-ai: node --test --experimental-strip-types tools/coach-ai-test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assess, checkOutput, alarmReply, NEW_PAIN_QUESTIONS } from '../../supabase/functions/coach-ai/lib/safety.ts';
import { costUsd, chargeUsd, estimateUsd } from '../../supabase/functions/coach-ai/lib/cost.ts';
import { validateAnswer } from '../../supabase/functions/coach-ai/lib/validate.ts';
import { chunkMarkdown, frontmatter } from '../../supabase/functions/coach-ai/lib/chunk.ts';
import { callModel, configured, ProviderError } from '../../supabase/functions/coach-ai/lib/providers.ts';
import { run, pickRoute, chain } from '../../supabase/functions/coach-ai/lib/router.ts';

const casi = JSON.parse(readFileSync(new URL('./casi-sicurezza.json', import.meta.url), 'utf8'));
for (const c of casi) {
  test(`sicurezza ${c.code}: "${c.testo}" -> ${c.atteso}`, () => {
    const r = assess(c.testo, c.noti);
    assert.equal(r.risk, c.atteso, JSON.stringify(r.matches));
    assert.equal(r.urgent, c.urgente);
    if (r.risk === 'allarme' || r.risk === 'dolore_nuovo') { assert.equal(r.noLoad, true); assert.equal(r.notifyPro, true); }
    if (r.risk === 'dolore_nuovo') assert.deepEqual(r.questions, NEW_PAIN_QUESTIONS);
  });
}

test('risposta d\'allarme: 112 se urgente, mai carichi né diagnosi', () => {
  const u = assess('dolore al petto forte', []);
  assert.match(alarmReply(u), /112/);
  const a = assess('sono caduto e la caviglia è gonfia', []);
  const t = alarmReply(a);
  assert.doesNotMatch(t, /112/);
  assert.deepEqual(checkOutput(t, a), []);
  assert.match(t, /medico o dal fisioterapista/);
});

test('uscita del modello: diagnosi, farmaci e carichi bloccati', () => {
  const s = assess('dolore nuovo al ginocchio', []);
  assert.ok(checkOutput('Hai una tendinite rotulea, riposa.', s).some((x) => /diagnosi/.test(x)));
  assert.ok(checkOutput('Prendi un antinfiammatorio la sera.', s).some((x) => /farmaci/.test(x)));
  assert.ok(checkOutput('Fai 3 serie da 10 con 20 kg.', s).some((x) => /carico/.test(x)));
  assert.deepEqual(checkOutput('Fai 3 serie da 10 con 20 kg.', assess('posso fare lo squat?', [])), []);
});

const haiku = { model: 'claude-haiku-5-5', provider: 'anthropic', price_in: 0.10, price_out: 0.50, price_cache_read: 0.01, price_cache_write: 0.125, long_ctx_tokens: 100000, long_price_in: 0.50, long_price_out: 2.50, tokenizer_factor: 1.3 };
const sonnet = { model: 'claude-sonnet-5-5', provider: 'anthropic', price_in: 2, price_out: 10, price_cache_read: 0.10, price_cache_write: 2.5, tokenizer_factor: 1.3 };

test('costi: listino base, cache, soglia lunga di Haiku 5.5', () => {
  assert.equal(costUsd(haiku, { in: 50_000, out: 0 }), 0.005);
  assert.equal(costUsd(haiku, { in: 0, out: 1_000_000 }), 0.50);
  assert.equal(costUsd(haiku, { in: 1_000_000, out: 0 }), 0.50);                              // prompt oltre 100k: 0,50 $/M
  assert.equal(costUsd(haiku, { in: 10_000, out: 0, cacheRead: 50_000 }), 0.0015);         // 0,001 + 0,0005
  assert.equal(costUsd(haiku, { in: 100_001, out: 1000 }), Math.round((100001 * 0.5 + 1000 * 2.5) / 1e6 * 1e6) / 1e6); // oltre 100k: listino lungo
  assert.equal(costUsd(sonnet, { in: 10_400, out: 585 }), 0.02665);                          // domanda tipica Sonnet (8000×1,3 / 450×1,3)
});

test('ricarico ×3 e arrotondamento per eccesso', () => {
  assert.equal(chargeUsd(0.02665, 3), 0.08);
  assert.equal(chargeUsd(0.0013, 3), 0.0039);
  assert.equal(chargeUsd(0, 3), 0);
  assert.equal(chargeUsd(0.01, 0.5), 0.01);       // il ricarico non scende mai sotto 1
  assert.ok(estimateUsd(haiku, 'x'.repeat(4000), 500) > 0);
});

test('controllo risposta: numeri senza fonte respinti, con fonte accettati', () => {
  const s = assess('quante proteine?', []);
  const bad = validateAnswer(JSON.stringify({ testo: 'Ti servono 140 g di proteine.', fonti: [], numeri: [] }), s);
  assert.equal(bad.ok, false);
  assert.match(bad.problems.join(), /140/);
  const good = validateAnswer(JSON.stringify({ testo: 'Con 80 kg e 1,8 g/kg arrivi a 144 g.', fonti: [{ tipo: 'dato', ref: 'corporeo.peso' }],
    numeri: [{ valore: '144 g', formula: '80 kg × 1,8 g/kg' }, { valore: '1,8 g/kg', fonte: 'D1' }] }), s, ['80'], ['D1']);
  assert.equal(good.ok, true, good.problems.join());
  const notjson = validateAnswer('Certo! Ecco la risposta.', s);
  assert.equal(notjson.ok, false);
  const fakeRef = validateAnswer(JSON.stringify({ testo: 'Vedi il metodo.', fonti: [{ tipo: 'doc', ref: 'D9' }] }), s, [], ['D1']);
  assert.match(fakeRef.problems.join(), /D9/);
  const fenced = validateAnswer('```json\n{"testo":"Ok, regola rispettata.","fonti":[]}\n```', s);
  assert.equal(fenced.ok, true);
});

test('divisione dei documenti del metodo in porzioni con titolo', () => {
  const md = '---\nslug: prova\nuniverso: corporeo\n---\n# Titolo\n\n## Sezione A\n\n' + 'parola '.repeat(300) + '\n\n' + 'altra '.repeat(300) + '\n\n## Sezione B\n\nTesto breve.';
  const c = chunkMarkdown(md, 450);
  assert.equal(frontmatter(md).universo, 'corporeo');
  assert.equal(c.length, 3);
  assert.equal(c[0].heading, 'Sezione A');
  assert.equal(c[2].heading, 'Sezione B');
  assert.ok(c.every((x) => x.content.startsWith(x.heading)));
});

// ── fornitori e router con risposte finte ──
type Call = { url: string; body: any; headers: any };
function fakeFetch(handlers: ((c: Call) => { status: number; json: any } | null)[]) {
  const calls: Call[] = [];
  const f = (async (url: string, init: any) => {
    const c = { url: String(url), body: JSON.parse(init.body), headers: init.headers };
    calls.push(c);
    for (const h of handlers) { const r = h(c); if (r) return new Response(JSON.stringify(r.json), { status: r.status }); }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}
const ENV = { ANTHROPIC_API_KEY: 'k1', CF_ACCOUNT_ID: 'acc', CF_AI_TOKEN: 'k2', OPENAI_API_KEY: 'k3', GEMINI_API_KEY: 'k4' };
const ROUTE = { task: 'rispondi_domanda', level: 'essenziale', provider: 'anthropic', model: 'claude-haiku-5-5', fallbacks: [{ provider: 'cloudflare', model: '@cf/google/gemma-4-26b-a4b-it' }], max_input_tokens: 90000, max_output_tokens: 900 };
const IN = { system: 'sys', messages: [{ role: 'user' as const, content: 'ciao' }], maxTokens: 5000, json: true, cacheSystem: true };

test('Gemini diretto mai senza GEMINI_PAID=1', () => {
  assert.equal(configured(ENV).google, false);
  assert.equal(configured({ ...ENV, GEMINI_PAID: '1' }).google, true);
});

test('Anthropic: cache del prompt di sistema, token e limite di uscita dal router', async () => {
  const { f, calls } = fakeFetch([(c) => c.url.includes('anthropic') ? { status: 200, json: { model: 'claude-haiku-5-5', content: [{ type: 'text', text: '{"testo":"ok"}' }], usage: { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 } } } : null]);
  const r = await run(ROUTE, IN, ENV, { fetch: f });
  assert.equal(r.provider, 'anthropic');
  assert.deepEqual(r.usage, { in: 100, out: 20, cacheRead: 900, cacheWrite: 0 });
  assert.equal(calls[0].body.max_tokens, 900);
  assert.equal(calls[0].body.system[0].cache_control.type, 'ephemeral');
  assert.equal(calls[0].headers['x-api-key'], 'k1');
});

test('router: se il principale è sovraccarico passa alla riserva', async () => {
  const { f, calls } = fakeFetch([
    (c) => c.url.includes('anthropic') ? { status: 529, json: { error: { message: 'overloaded' } } } : null,
    (c) => c.url.includes('cloudflare') ? { status: 200, json: { result: { response: '{"testo":"da gemma"}', usage: { prompt_tokens: 50, completion_tokens: 10 } } } } : null,
  ]);
  const r = await run(ROUTE, IN, ENV, { fetch: f });
  assert.equal(r.provider, 'cloudflare');
  assert.equal(r.attempts.length, 2);
  assert.equal(r.attempts[0].ok, false);
  assert.equal(calls.length, 2);
});

test('router: richiesta sbagliata (400) non viene ripetuta altrove; tutto giù = AI non disponibile', async () => {
  const bad = fakeFetch([(c) => ({ status: 400, json: { error: { message: 'bad request' } } })]);
  await assert.rejects(run(ROUTE, IN, ENV, { fetch: bad.f }), /AI_NON_DISPONIBILE/);
  assert.equal(bad.calls.length, 1);
  const down = fakeFetch([(c) => ({ status: 503, json: {} })]);
  await assert.rejects(run(ROUTE, IN, ENV, { fetch: down.f }), /AI_NON_DISPONIBILE/);
  assert.equal(down.calls.length, 2);
});

test('router: fornitore non configurato saltato senza chiamate', async () => {
  const { f, calls } = fakeFetch([(c) => c.url.includes('cloudflare') ? { status: 200, json: { result: { response: 'ok', usage: {} } } } : null]);
  const r = await run(ROUTE, IN, { CF_ACCOUNT_ID: 'a', CF_AI_TOKEN: 'b' }, { fetch: f });
  assert.equal(r.provider, 'cloudflare');
  assert.equal(calls.length, 1);
});

test('router: chiave personale (Collega la tua AI) usata per prima, poi ripiego', async () => {
  const { f, calls } = fakeFetch([(c) => ({ status: 200, json: { content: [{ type: 'text', text: 'x' }], usage: {} } })]);
  const r = await run(ROUTE, IN, ENV, { fetch: f, byok: async () => ({ text: 'dalla mia AI', provider: 'openrouter', model: 'mio' }) });
  assert.equal(r.byok, true);
  assert.equal(calls.length, 0);
  const r2 = await run(ROUTE, IN, ENV, { fetch: f, byok: async () => null });
  assert.equal(r2.byok, false);
});

test('OpenAI e Google: formato richieste e token', async () => {
  const { f, calls } = fakeFetch([
    (c) => c.url.includes('openai') ? { status: 200, json: { model: 'gpt-5.4-mini', choices: [{ message: { content: '{}' } }], usage: { prompt_tokens: 120, completion_tokens: 30, prompt_tokens_details: { cached_tokens: 20 } } } } : null,
    (c) => c.url.includes('googleapis') ? { status: 200, json: { candidates: [{ content: { parts: [{ text: '{}' }] } }], usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 40 } } } : null,
  ]);
  const o = await callModel('openai', 'gpt-5.4-mini', IN, ENV, f);
  assert.deepEqual(o.usage, { in: 100, out: 30, cacheRead: 20, cacheWrite: 0 });
  assert.equal(calls[0].body.response_format.type, 'json_object');
  const g = await callModel('google', 'gemini-3.1-pro-preview', IN, { ...ENV, GEMINI_PAID: '1' }, f);
  assert.deepEqual(g.usage, { in: 200, out: 40, cacheRead: 0, cacheWrite: 0 });
  await assert.rejects(callModel('google', 'x', IN, ENV, f), (e: any) => e instanceof ProviderError && e.status === 0);
});

test('instradamento: livelli e riserve senza doppioni', () => {
  assert.throws(() => pickRoute([ROUTE], 'genera_piano', 'massimo'), /nessun modello/);
  assert.equal(chain({ ...ROUTE, fallbacks: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }, ...ROUTE.fallbacks] }).length, 2);
});

test('fornitore app: proxy Vercel con chiave condivisa e stima token', async () => {
  const { callModel, configured } = await import('../../supabase/functions/coach-ai/lib/providers.ts');
  const env = { APP_AI_URL: 'https://x.test/api/coach', APP_AI_KEY: 'k' };
  assert.equal(configured(env).app, true);
  let seen: any = null;
  const f = (async (url: string, init: any) => { seen = { url, h: init.headers, b: JSON.parse(init.body) }; return new Response(JSON.stringify({ text: '{"testo":"ok"}', model: '@cf/google/gemma-4-26b-a4b-it' }), { status: 200 }); }) as any;
  const out = await callModel('app', '@cf/google/gemma-4-26b-a4b-it', { system: 'S'.repeat(9000), messages: [{ role: 'user', content: 'domanda' }], maxTokens: 2000, json: true }, env, f);
  assert.equal(seen.h['x-flows-ai'], 'k');
  assert.ok(seen.b.system.length <= 8000);
  assert.ok(seen.b.user.length <= 12000 && seen.b.user.endsWith('domanda'));
  assert.equal(seen.b.maxTokens, 1000);
  assert.equal(out.text, '{"testo":"ok"}');
  assert.ok(out.usage.in > 2000 && out.usage.out > 0);
});
