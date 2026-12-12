// Prova delle API di Quasar (coach e foto) con modello e Supabase finti: node --test tools/quasar-test/api.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { prompt, parse } from '../../quasar/api/coach.mjs'; import { clean } from '../../quasar/api/foto.mjs';
import { chat } from '../../quasar/api/_lib.mjs';
const base = { scenario: 'Marco', storia: [{ role: 'persona', text: 'la sera ho fame' }, { role: 'ai', text: 'Mangia più proteine a pranzo.' }], dialogo: [], indicazioni: ['Dai del tu.'] };
test('prompt con conversazione, regole e messaggio di Davide', () => { const p = prompt({ ...base, messaggio: 'prima chiedi cosa mangia' }); assert.match(p, /Cliente: la sera ho fame/); assert.match(p, /Dai del tu/); assert.match(p, /Davide ora ti dice:\nprima chiedi/); });
test('correzione con rifai', () => { const r = parse('```json\n{"tipo":"correzione","regola":"Chiedi la cena.","risposta":"Ok.","rifai":true}\n```', 'x', true); assert.deepEqual(r, { tipo: 'correzione', regola: 'Chiedi la cena.', risposta: 'Ok.', rifai: true }); });
test('domanda senza regola', () => { const r = parse('{"tipo":"domanda","regola":"x","risposta":"Perché...","rifai":true}', 'perché?', true); assert.equal(r.regola, ''); assert.equal(r.rifai, false); });
test('illeggibile: si salva il messaggio', () => { const r = parse('boh', 'frasi corte', false); assert.equal(r.regola, 'frasi corte'); assert.equal(r.rifai, false); });
test('stima foto: totali e intervallo ricavati se mancano', () => { const r = clean({ e_cibo: true, piatto: 'x', alimenti: [{ nome: 'a', kcal: 200 }, { nome: 'b', kcal: '300' }] }); assert.equal(r.kcal_stima, 500); assert.equal(r.kcal_min, 400); assert.equal(r.kcal_max, 625); assert.equal(clean({ e_cibo: false }).e_cibo, false); });
test('chat: passa al modello successivo se il primo fallisce', async () => {
  const seen = []; const f = async (_u, init) => { const b = JSON.parse(init.body); seen.push(b.model); return b.model === 'a' ? new Response('{"error":{"message":"no"}}', { status: 500 }) : new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 }); };
  const r = await chat({ headers: { 'x-vercel-oidc-token': 't' } }, ['a', 'b'], 'ciao', {}, f); assert.equal(r.text, 'ok'); assert.equal(r.model, 'b'); assert.deepEqual(seen, ['a', 'b']);
});
