// Modalità coach della prova: Davide corregge o fa domande a Quasar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachTurn, parseCoach, coachPrompt } from '../../supabase/functions/coach-ai/lib/coachmode.ts';

const routes: any = [{ task: 'rispondi_domanda', level: 'essenziale', provider: 'anthropic', model: 'claude-haiku-5-5', fallbacks: [], max_input_tokens: 90000, max_output_tokens: 800 }];
const fake = (answer: string, seen: any = {}) => (async (_u: string, init: any) => { const b = JSON.parse(init.body); seen.system = b.system?.[0]?.text || b.system; seen.user = b.messages?.[0]?.content;
  return new Response(JSON.stringify({ model: 'claude-haiku-5-5', content: [{ type: 'text', text: answer }], usage: { input_tokens: 10, output_tokens: 10 } }), { status: 200 }); }) as any;
const base = { scenario: 'Marco', storia: [{ role: 'persona', text: 'la sera ho fame' }, { role: 'ai', text: 'Mangia più proteine a pranzo.' }] as any, dialogo: [], indicazioni: ['Dai del tu.'], level: 'essenziale' };

test('correzione: regola, conferma e rifai', async () => {
  const seen: any = {};
  const r = await coachTurn({ routes, env: { ANTHROPIC_API_KEY: 'k' }, fetch: fake('{"tipo":"correzione","regola":"Prima di consigliare, chiedi cosa mangia a cena.","risposta":"Giusto, prima chiedo.","rifai":true}', seen) },
    { ...base, messaggio: 'No, prima dovevi chiedergli cosa mangia la sera' });
  assert.equal(r.tipo, 'correzione'); assert.match(r.regola, /chiedi/); assert.equal(r.rifai, true);
  assert.match(seen.user, /Cliente: la sera ho fame/); assert.match(seen.user, /Dai del tu/); assert.match(seen.user, /dovevi chiedergli/);
});
test('domanda: niente regola, niente rifai', async () => {
  const r = await coachTurn({ routes, env: { ANTHROPIC_API_KEY: 'k' }, fetch: fake('```json\n{"tipo":"domanda","regola":"x","risposta":"Perché il sonno medio è basso.","rifai":true}\n```') }, { ...base, messaggio: 'Perché hai parlato di proteine?' });
  assert.equal(r.tipo, 'domanda'); assert.equal(r.regola, ''); assert.equal(r.rifai, false);
});
test('risposta illeggibile: l\'indicazione si salva comunque', () => {
  const r = parseCoach('boh', 'Usa frasi più corte', true);
  assert.equal(r.tipo, 'correzione'); assert.equal(r.regola, 'Usa frasi più corte'); assert.equal(r.rifai, true);
});
test('senza messaggi del cliente non si rifà nulla', () => {
  const r = parseCoach('{"tipo":"correzione","regola":"Dai del tu","risposta":"Ok","rifai":true}', 'dai del tu', false);
  assert.equal(r.rifai, false);
  assert.match(coachPrompt({ ...base, storia: [], messaggio: 'ciao' }), /Nessun messaggio del cliente/);
});
