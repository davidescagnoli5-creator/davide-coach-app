// Modalità prova: storia della conversazione nel contesto, controllo del dolore solo sull'ultimo messaggio, indicazioni di Davide nel system.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askQuestion } from '../../supabase/functions/coach-ai/lib/pipeline.ts';

function deps(answer: string) {
  const seen: any = { system: '', user: '' };
  const fetch = (async (_u: string, init: any) => { const b = JSON.parse(init.body); seen.system = b.system?.[0]?.text || ''; seen.user = b.messages?.[0]?.content || '';
    return new Response(JSON.stringify({ model: 'claude-haiku-5-5', content: [{ type: 'text', text: answer }], usage: { input_tokens: 100, output_tokens: 50 } }), { status: 200 }); }) as any;
  const d: any = { env: { ANTHROPIC_API_KEY: 'k' }, fetch,
    routes: [{ task: 'rispondi_domanda', level: 'essenziale', provider: 'anthropic', model: 'claude-haiku-5-5', fallbacks: [], max_input_tokens: 90000, max_output_tokens: 800 }],
    prices: { 'claude-haiku-5-5': { price_in: 1, price_out: 5 } },
    loadContext: async () => ({ memory: { sonno_14g_media_min: 351 }, events: [], knownPainParts: [], hasPro: false }),
    kbSearch: async () => [], rules: async () => [], prompt: async () => ({ body: '', version: null }), balance: async () => 0,
    recordDecision: async () => 'prova', logTool: async () => {}, logUsage: async () => 0, charge: async () => 0, recordEvent: async () => {} };
  return { d, seen };
}
const R = { id: 'u', isClient: true, free: true, markup: 1, byokActive: false };

test('prova: la storia entra nel contesto e le domande dell\'AI sul dolore non fanno scattare il controllo', async () => {
  const { d, seen } = deps(JSON.stringify({ testo: 'Bene, allora partiamo dal sonno: 351 minuti di media sono pochi.', fonti: [], numeri: [], dati_mancanti: [] }));
  const r = await askQuestion(d, { requester: R, clientId: 'u', level: 'essenziale', question: 'Ok, da dove parto?',
    history: [{ role: 'persona', text: 'Ciao' }, { role: 'ai', text: 'Hai dolore da qualche parte? Quando è comparso il dolore?' }], extraSystem: 'Indicazioni di Davide: niente emoji.' });
  assert.equal(r.risk, 'nessuno');
  assert.equal(r.status, 'applicata');
  assert.match(seen.user, /Conversazione finora:\nPersona: Ciao\nTu: Hai dolore/);
  assert.match(seen.system, /Indicazioni di Davide: niente emoji/);
});

test('prova: un segnale d\'allarme nell\'ultimo messaggio dà la risposta fissa senza modello', async () => {
  const { d, seen } = deps('{}');
  const r = await askQuestion(d, { requester: R, clientId: 'u', level: 'essenziale', question: 'Sono caduto dalle scale e non riesco ad appoggiare il piede', history: [] });
  assert.equal(r.risk, 'allarme');
  assert.equal(r.modello, 'regole');
  assert.equal(seen.user, '');
});
