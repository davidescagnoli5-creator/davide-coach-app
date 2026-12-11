// Prova reale sul database di prova (dopo run.sh): il flusso coach-ai scrive registro, consumi e crediti
// con le stesse regole RLS di produzione. Il modello è finto (nessuna chiave API nei test).
// Uso: PGHOST=/tmp PGPORT=5499 node --test --experimental-strip-types tools/ai-core-test/integration.test.ts
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { askQuestion, type Deps } from '../../supabase/functions/coach-ai/lib/pipeline.ts';

const pool = new pg.Pool({ database: 'ai_core_test', user: 'postgres' });
after(() => pool.end());
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
const A1 = '00000000-0000-0000-0000-0000000000a1', Z = '00000000-0000-0000-0000-0000000000f1';

// esegue come utente (RLS attiva) o come service role
async function as<T>(who: string | 'service', fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    if (who === 'service') { await c.query('set local role service_role'); await c.query(`set local request.jwt.claim.role = 'service_role'`); }
    else { await c.query('set local role authenticated'); await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [who]); }
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}

function deps(requester: string): Deps {
  const fetch = (async () => new Response(JSON.stringify({ model: 'claude-haiku-5-5', content: [{ type: 'text', text: JSON.stringify({ testo: 'Il sabato regge se il resto della settimana segue il piano [D1].', fonti: [{ tipo: 'doc', ref: 'D1' }] }) }], usage: { input_tokens: 4000, output_tokens: 250, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }), { status: 200 })) as typeof globalThis.fetch;
  return {
    env: { ANTHROPIC_API_KEY: 'finta' }, fetch,
    routes: [], prices: {},
    loadContext: (cid) => as(requester, async (c) => {
      const m = await c.query('select profile from public.ai_client_memory where client_id = $1', [cid]);
      const e = await c.query('select kind, occurred_at, body, data from public.ai_client_events where client_id = $1 order by occurred_at desc limit 30', [cid]);
      const p = await as('service', (s) => s.query('select pro_id from public.profiles where id = $1', [cid]));
      return { memory: m.rows[0]?.profile || {}, events: e.rows, knownPainParts: [], hasPro: !!p.rows[0]?.pro_id };
    }),
    kbSearch: async () => [{ doc_id: 'x', slug: 'regia-integrata', title: 'Regia integrata', version: 1, heading: 'Ambientale', content: 'Il piano regge cene e trasferte.', similarity: 0.9 }],
    rules: async () => [], prompt: async () => ({ body: '', version: null }),
    balance: (u) => as('service', async (c) => Number((await c.query('select balance_usd from public.ai_credits where user_id = $1', [u])).rows[0]?.balance_usd || 0)),
    recordDecision: (row) => as('service', async (c) => {
      const pro = (await c.query('select pro_id from public.profiles where id = $1', [row.client_id])).rows[0]?.pro_id || null;
      const cols = Object.keys(row);
      const r = await c.query(`insert into public.ai_decisions (${cols.join(',')}, pro_id) values (${cols.map((_, i) => '$' + (i + 1)).join(',')}, $${cols.length + 1}) returning id`,
        [...cols.map((k) => typeof row[k] === 'object' && row[k] !== null ? JSON.stringify(row[k]) : row[k]), pro]);
      return r.rows[0].id;
    }),
    logTool: (row) => as('service', async (c) => { await c.query('insert into public.ai_tool_calls (decision_id, user_id, client_id, tool, mode, input, output) values ($1,$2,$3,$4,$5,$6,$7)',
      [row.decision_id || null, row.user_id, row.client_id, row.tool, row.mode, JSON.stringify(row.input || {}), JSON.stringify(row.output || {})]); }),
    logUsage: (row) => as('service', async (c) => (await c.query(`insert into public.ai_usage (payer_id, pro_id, client_id, feature, level, provider, model, byok, tokens_in, tokens_out, cost_usd, charged_usd, decision_id)
      values ($1, (select pro_id from public.profiles where id = $2), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id`,
      [row.payer_id, row.client_id, row.feature, row.level, row.provider, row.model, row.byok, row.tokens_in, row.tokens_out, row.cost_usd, row.charged_usd, row.decision_id])).rows[0].id),
    charge: (u, a, id) => as('service', async (c) => Number((await c.query('select public.ai_charge($1, $2, $3) as b', [u, a, id])).rows[0].b)),
    recordEvent: (row) => as('service', async (c) => { await c.query('insert into public.ai_client_events (client_id, kind, universe, body, data, source, client_visible) values ($1,$2,$3,$4,$5,$6,$7)',
      [row.client_id, row.kind, row.universe, row.body, JSON.stringify(row.data), row.source, row.client_visible]); }),
  };
}
const ROUTES: any = [{ task: 'rispondi_domanda', level: 'essenziale', provider: 'anthropic', model: 'claude-haiku-5-5', fallbacks: [], max_input_tokens: 90000, max_output_tokens: 900 }];
async function catalog(d: Deps) {
  const p = await as('service', (c) => c.query(`select * from public.ai_model_prices where model = 'claude-haiku-5-5'`));
  d.routes = ROUTES; d.prices = { 'claude-haiku-5-5': { ...p.rows[0], price_in: +p.rows[0].price_in, price_out: +p.rows[0].price_out, price_cache_read: +p.rows[0].price_cache_read, price_cache_write: +p.rows[0].price_cache_write, long_ctx_tokens: p.rows[0].long_ctx_tokens, long_price_in: +p.rows[0].long_price_in, long_price_out: +p.rows[0].long_price_out, tokenizer_factor: +p.rows[0].tokenizer_factor } };
  return d;
}

test('cliente autonomo: decisione consegnata, consumo registrato, credito scalato nel database', async () => {
  await as('service', (c) => c.query(`select public.ai_topup($1, 1, 'ricarica')`, [Z]));
  const d = await catalog(deps(Z));
  const r = await askQuestion(d, { requester: { id: Z, isClient: true, free: false, markup: 3, byokActive: false }, clientId: Z, question: 'Posso mangiare la pizza sabato?', level: 'essenziale' });
  assert.equal(r.status, 'applicata');
  // 4000 × 0,10 + 250 × 0,50 = 0,000525 $ reali; ×3 = 0,001575 -> 0,0016
  assert.equal(r.costo_usd, 0.000525);
  assert.equal(r.addebito_usd, 0.0016);
  const bal = await as(Z, async (c) => Number((await c.query('select balance_usd from public.ai_credits')).rows[0].balance_usd));
  assert.equal(bal, 0.9984);
  const mine = await as(Z, async (c) => (await c.query('select status, client_visible from public.ai_decisions where id = $1', [r.decision_id])).rows[0]);
  assert.deepEqual(mine, { status: 'applicata', client_visible: true });
  const tools = await as('service', async (c) => Number((await c.query('select count(*) from public.ai_tool_calls where client_id = $1', [Z])).rows[0].count));
  assert.equal(tools, 3);   // lettura cliente, ricerca metodo, chiamata al modello
});

test('cliente seguito: proposta invisibile al cliente, visibile e approvabile solo dal suo coach', async () => {
  await as('service', (c) => c.query(`select public.ai_topup($1, 1, 'ricarica')`, [A1]));
  await as('service', (c) => c.query(`insert into public.consents (user_id, kind, granted) values ($1,'ai',true),($1,'health',true)`, [A1]));
  const d = await catalog(deps(A1));
  const r = await askQuestion(d, { requester: { id: A1, isClient: true, free: false, markup: 3, byokActive: false }, clientId: A1, question: 'Posso mangiare la pizza sabato?', level: 'essenziale' });
  assert.equal(r.status, 'proposta');
  assert.equal(r.testo, null);
  const seenByClient = await as(A1, async (c) => (await c.query('select 1 from public.ai_decisions where id = $1', [r.decision_id])).rows);
  assert.equal(seenByClient.length, 0);       // il testo non approvato non arriva al cliente nemmeno leggendo il database
  const seenByB = await as(B, async (c) => (await c.query('select 1 from public.ai_decisions where id = $1', [r.decision_id])).rows.length);
  assert.equal(seenByB, 0);
  await assert.rejects(as(B, (c) => c.query(`select public.ai_decide($1, 'approvata')`, [r.decision_id])));
  await assert.rejects(as(A1, (c) => c.query(`select public.ai_decide($1, 'approvata')`, [r.decision_id])));
  const ok = await as(A, async (c) => (await c.query(`select (public.ai_decide($1, 'approvata', 'ok')).status`, [r.decision_id])).rows[0].status);
  assert.equal(ok, 'approvata');
  const usageA = await as(A, async (c) => Number((await c.query('select count(*) from public.ai_usage where client_id = $1', [A1])).rows[0].count));
  assert.equal(usageA, 1);   // il coach vede il consumo del suo cliente
  const usageB = await as(B, async (c) => Number((await c.query('select count(*) from public.ai_usage where client_id = $1', [A1])).rows[0].count));
  assert.equal(usageB, 0);
});

test('allarme registrato nel database: segnale visibile al coach, niente consumo', async () => {
  const d = await catalog(deps(A1));
  const r = await askQuestion(d, { requester: { id: A1, isClient: true, free: false, markup: 3, byokActive: false }, clientId: A1, question: 'Ho preso una storta alla caviglia e non riesco ad appoggiare il piede', level: 'essenziale' });
  assert.equal(r.risk, 'allarme');
  const sig = await as(A, async (c) => (await c.query(`select data->>'rischio' as r from public.ai_client_events where client_id = $1 and kind = 'segnale'`, [A1])).rows);
  assert.deepEqual(sig.map((x) => x.r), ['allarme']);
  const usage = await as('service', async (c) => Number((await c.query(`select count(*) from public.ai_usage where decision_id = $1`, [r.decision_id])).rows[0].count));
  assert.equal(usage, 0);
});

test('saldo esaurito: nessuna chiamata, nessuna scrittura', async () => {
  const before = await as('service', async (c) => Number((await c.query('select count(*) from public.ai_decisions')).rows[0].count));
  const d = await catalog(deps(B));
  await assert.rejects(askQuestion(d, { requester: { id: B, isClient: false, free: false, markup: 3, byokActive: false }, clientId: '00000000-0000-0000-0000-0000000000b1', question: 'pizza?', level: 'essenziale' }), /CREDITI_INSUFFICIENTI/);
  const after2 = await as('service', async (c) => Number((await c.query('select count(*) from public.ai_decisions')).rows[0].count));
  assert.equal(after2, before);
});
