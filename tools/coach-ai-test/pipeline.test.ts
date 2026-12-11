// Test del flusso completo di una domanda con database e modelli finti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askQuestion, priceList, numbersIn, type Deps } from '../../supabase/functions/coach-ai/lib/pipeline.ts';

const PRICES: any = {
  'claude-haiku-5-5': { model: 'claude-haiku-5-5', provider: 'anthropic', price_in: 0.10, price_out: 0.50, price_cache_read: 0.01, price_cache_write: 0.125, long_ctx_tokens: 100000, long_price_in: 0.5, long_price_out: 2.5, tokenizer_factor: 1.3 },
  'claude-sonnet-5-5': { model: 'claude-sonnet-5-5', provider: 'anthropic', price_in: 2, price_out: 10, price_cache_read: 0.1, price_cache_write: 2.5, tokenizer_factor: 1.3 },
  'claude-opus-5-5': { model: 'claude-opus-5-5', provider: 'anthropic', price_in: 4, price_out: 20, price_cache_read: 0.2, price_cache_write: 5, tokenizer_factor: 1.3 },
};
const ROUTES: any[] = ['messaggio_mattino', 'rispondi_domanda', 'analizza_cliente', 'genera_piano'].flatMap((task) => [
  { task, level: 'essenziale', provider: 'anthropic', model: 'claude-haiku-5-5', fallbacks: [], max_input_tokens: 90000, max_output_tokens: 900 },
  { task, level: 'avanzato', provider: 'anthropic', model: 'claude-sonnet-5-5', fallbacks: [], max_input_tokens: 150000, max_output_tokens: 900 },
  { task, level: 'massimo', provider: 'anthropic', model: 'claude-opus-5-5', fallbacks: [], max_input_tokens: 200000, max_output_tokens: 900 },
]);

function make(opts: { answers?: string[]; hasPro?: boolean; balance?: number; known?: string[] } = {}) {
  const log: any = { decisions: [], tools: [], usage: [], charges: [], events: [], modelCalls: 0 };
  const answers = [...(opts.answers || [JSON.stringify({ testo: 'Il sabato regge se nel resto della settimana resti sul piano [D1].', fonti: [{ tipo: 'doc', ref: 'D1' }], numeri: [], dati_mancanti: [{ dato: 'peso recente', dove: 'Progressi' }] })])];
  const fetch = (async (url: string) => {
    log.modelCalls++;
    const text = answers.length > 1 ? answers.shift()! : answers[0];
    return new Response(JSON.stringify({ model: 'claude-haiku-5-5', content: [{ type: 'text', text }], usage: { input_tokens: 3000, output_tokens: 200, cache_read_input_tokens: 7000, cache_creation_input_tokens: 0 } }), { status: 200 });
  }) as typeof globalThis.fetch;
  const d: Deps = {
    env: { ANTHROPIC_API_KEY: 'k' }, fetch, routes: ROUTES, prices: PRICES,
    loadContext: async () => ({ memory: { corporeo: { peso: 82 } }, events: [], knownPainParts: opts.known || [], hasPro: opts.hasPro ?? true }),
    kbSearch: async () => [{ doc_id: 'd1', slug: 'regia-integrata', title: 'Regia integrata', version: 1, heading: 'Ambientale', content: 'Il piano deve reggere cene e trasferte.', similarity: 0.8 }],
    rules: async () => [],
    prompt: async () => ({ body: '', version: null }),
    balance: async () => opts.balance ?? 10,
    recordDecision: async (r) => { log.decisions.push(r); return 'dec-' + log.decisions.length; },
    logTool: async (r) => { log.tools.push(r); },
    logUsage: async (r) => { log.usage.push(r); return log.usage.length; },
    charge: async (u, a) => { log.charges.push({ u, a }); return 10 - a; },
    recordEvent: async (r) => { log.events.push(r); },
  };
  return { d, log };
}
const PRO = { id: 'pro', isClient: false, free: false, markup: 3, byokActive: false };
const CLIENT = { id: 'cli', isClient: true, free: false, markup: 3, byokActive: false };

test('allarme: nessun modello, nessun addebito, risposta fissa subito al cliente, segnale registrato', async () => {
  const { d, log } = make();
  const r = await askQuestion(d, { requester: CLIENT, clientId: 'cli', question: 'Sono caduto e il ginocchio è gonfio, domani mi alleno?', level: 'massimo' });
  assert.equal(r.risk, 'allarme');
  assert.equal(log.modelCalls, 0);
  assert.equal(r.addebito_usd, 0);
  assert.equal(log.charges.length, 0);
  assert.equal(r.delivered, true);
  assert.match(r.testo!, /fisioterapista/);
  assert.equal(log.decisions[0].level, 'regole');
  assert.equal(log.events[0].data.rischio, 'allarme');
});

test('cliente seguito da un coach: la risposta resta in attesa di approvazione e non gli viene mostrata', async () => {
  const { d, log } = make({ hasPro: true });
  const r = await askQuestion(d, { requester: CLIENT, clientId: 'cli', question: 'Posso mangiare la pizza sabato?', level: 'essenziale' });
  assert.equal(r.status, 'proposta');
  assert.equal(r.delivered, false);
  assert.equal(r.testo, null);
  assert.equal(log.decisions[0].client_visible, false);
  assert.equal(r.fonti[0].ref, 'regia-integrata@v1#Ambientale');
  assert.deepEqual(r.dati_mancanti, [{ dato: 'peso recente', dove: 'Progressi' }]);
});

test('cliente autonomo: risposta consegnata subito, costo reale e addebito ×3 registrati', async () => {
  const { d, log } = make({ hasPro: false });
  const r = await askQuestion(d, { requester: CLIENT, clientId: 'cli', question: 'Posso mangiare la pizza sabato?', level: 'essenziale' });
  assert.equal(r.status, 'applicata');
  assert.equal(r.delivered, true);
  // 3000 in × 0,10 + 200 out × 0,50 + 7000 cache × 0,01 = 0,0003 + 0,0001 + 0,00007
  assert.equal(r.costo_usd, 0.00047);
  assert.equal(r.addebito_usd, 0.0015);
  assert.deepEqual(log.charges, [{ u: 'cli', a: 0.0015 }]);
  assert.equal(log.usage[0].tokens_cache_read, 7000);
});

test('professionista: proposta con testo visibile a lui, consumo a suo carico', async () => {
  const { d, log } = make();
  const r = await askQuestion(d, { requester: PRO, clientId: 'cli', question: 'Come rispondo sulla pizza del sabato?', level: 'avanzato' });
  assert.equal(r.status, 'proposta');
  assert.ok(r.testo);
  assert.equal(log.usage[0].payer_id, 'pro');
  assert.equal(log.usage[0].level, 'avanzato');
});

test('account gratuito (Davide) e chiave personale: nessun addebito', async () => {
  const a = make({ hasPro: false });
  const r = await askQuestion(a.d, { requester: { ...CLIENT, free: true }, clientId: 'cli', question: 'pizza sabato?', level: 'massimo' });
  assert.equal(r.addebito_usd, 0);
  assert.ok(r.costo_usd > 0);
  const b = make({ hasPro: false });
  b.d.byok = async () => ({ text: JSON.stringify({ testo: 'Risposta dalla mia AI.', fonti: [] }), provider: 'openrouter', model: 'mio' });
  const r2 = await askQuestion(b.d, { requester: { ...CLIENT, byokActive: true }, clientId: 'cli', question: 'pizza sabato?', level: 'essenziale' });
  assert.equal(r2.addebito_usd, 0);
  assert.equal(r2.costo_usd, 0);
  assert.equal(b.log.modelCalls, 0);
});

test('crediti insufficienti: nessuna chiamata al modello', async () => {
  const { d, log } = make({ balance: 0 });
  await assert.rejects(askQuestion(d, { requester: PRO, clientId: 'cli', question: 'domanda', level: 'massimo' }), /CREDITI_INSUFFICIENTI/);
  assert.equal(log.modelCalls, 0);
});

test('numero inventato: un nuovo tentativo, poi risposta bloccata e mai consegnata', async () => {
  const bad = JSON.stringify({ testo: 'Mangia 180 g di proteine.', fonti: [], numeri: [] });
  const { d, log } = make({ hasPro: false, answers: [bad, bad] });
  const r = await askQuestion(d, { requester: CLIENT, clientId: 'cli', question: 'quante proteine?', level: 'essenziale' });
  assert.equal(log.modelCalls, 2);
  assert.equal(r.status, 'bloccata');
  assert.equal(r.delivered, false);
  assert.equal(r.testo, null);
  assert.match(r.problemi.join(), /180/);
  assert.equal(log.usage[0].tokens_in, 6000);   // entrambi i tentativi contati nei consumi
});

test('numero corretto al secondo tentativo: consegnato', async () => {
  const bad = JSON.stringify({ testo: 'Mangia 180 g di proteine.', fonti: [] });
  const good = JSON.stringify({ testo: 'Con 82 kg e 2 g/kg sono 164 g.', fonti: [{ tipo: 'dato', ref: 'corporeo.peso' }], numeri: [{ valore: '164 g', formula: '82 kg × 2 g/kg' }, { valore: '2 g/kg', fonte: 'D1' }] });
  const { d } = make({ hasPro: false, answers: [bad, good] });
  const r = await askQuestion(d, { requester: CLIENT, clientId: 'cli', question: 'quante proteine?', level: 'essenziale' });
  assert.equal(r.status, 'applicata', r.problemi.join());
});

test('dolore nuovo: domande complete, niente carichi, segnale al professionista', async () => {
  const withLoad = JSON.stringify({ testo: 'Riduci a 3 serie da 8 e vediamo.', fonti: [] });
  const { d, log } = make({ hasPro: false, answers: [withLoad, withLoad] });
  const r = await askQuestion(d, { requester: CLIENT, clientId: 'cli', question: 'Mi è venuto un dolore nuovo al gomito facendo i curl', level: 'essenziale' });
  assert.equal(r.risk, 'dolore_nuovo');
  assert.equal(r.status, 'bloccata');
  assert.equal(r.domande.length, 6);
  assert.equal(log.events[0].data.rischio, 'dolore_nuovo');
  assert.match(log.decisions[0].after_state.problemi.join(), /carico/);
});

test('listino per l\'app: Essenziale costa meno di Avanzato che costa meno di Massimo', () => {
  const l = priceList(ROUTES, PRICES, 3);
  const q = (lv: string) => l.find((x) => x.azione === 'rispondi_domanda' && x.livello === lv)!;
  assert.ok(q('essenziale').prezzo_usd < q('avanzato').prezzo_usd && q('avanzato').prezzo_usd < q('massimo').prezzo_usd);
  assert.equal(q('essenziale').costo_usd, 0.001333);       // (10.400 × 0,10 + 585 × 0,50) / 1M = 0,0013325, arrotondato
  assert.equal(q('avanzato').prezzo_usd, 0.08);
  assert.equal(l.length, 12);
});

test('numeri dei dati del cliente: estratti per poterli citare', () => {
  assert.deepEqual(numbersIn({ a: 82, b: 'sonno 6,5 ore', c: [{ d: 3 }] }).sort(), ['3', '6.5', '82']);
});
