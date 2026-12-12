// Prova delle API di Quasar (coach e foto) con modello e Supabase finti: node --test tools/quasar-test/api.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { prompt, parse } from '../../quasar/api/coach.mjs'; import { clean } from '../../quasar/api/foto.mjs';
import { chat } from '../../quasar/api/_lib.mjs';
const base = { scenario: 'Marco', storia: [{ role: 'persona', text: 'la sera ho fame' }, { role: 'ai', text: 'Mangia più proteine a pranzo.' }], dialogo: [], indicazioni: ['Dai del tu.'] };
test('prompt con conversazione, regole e messaggio di Davide', () => { const p = prompt({ ...base, messaggio: 'prima chiedi cosa mangia' }); assert.match(p, /Cliente: la sera ho fame/); assert.match(p, /Dai del tu/); assert.match(p, /Ultimo messaggio:\nprima chiedi/); assert.doesNotMatch(p, /ha confermato/); assert.match(prompt({ ...base, messaggio: 'x', forza: 'coach' }), /ha confermato che questo messaggio è rivolto a te come coach/); });
test('correzione con rifai', () => { const r = parse('```json\n{"tipo":"correzione","regola":"Chiedi la cena.","risposta":"Ok.","rifai":true}\n```', 'x', true); assert.deepEqual(r, { tipo: 'correzione', regola: 'Chiedi la cena.', risposta: 'Ok.', rifai: true }); });
test('domanda senza regola', () => { const r = parse('{"tipo":"domanda","regola":"x","risposta":"Perché...","rifai":true}', 'perché?', true); assert.equal(r.regola, ''); assert.equal(r.rifai, false); });
test('illeggibile: con forza coach si salva il messaggio, senza chiede in mezza frase', () => { const r = parse('boh', 'frasi corte', false, 'coach'); assert.equal(r.regola, 'frasi corte'); assert.equal(r.rifai, false); const a = parse('boh', 'frasi corte', true); assert.equal(a.tipo, 'ambiguo'); assert.ok(a.risposta.split(' ').length <= 12); });
test('cliente: nessuna regola salvata', () => { const r = parse('{"tipo":"cliente","regola":"x","risposta":"y"}', 'ho fame', true); assert.equal(r.tipo, 'cliente'); assert.equal(r.regola, ''); });
test('stima foto: totali e intervallo ricavati se mancano', () => { const r = clean({ e_cibo: true, piatto: 'x', alimenti: [{ nome: 'a', kcal: 200 }, { nome: 'b', kcal: '300' }] }); assert.equal(r.kcal_stima, 500); assert.equal(r.kcal_min, 400); assert.equal(r.kcal_max, 625); assert.equal(clean({ e_cibo: false }).e_cibo, false); });
test('chat: passa al modello successivo se il primo fallisce', async () => {
  const seen = []; const f = async (_u, init) => { const b = JSON.parse(init.body); seen.push(b.model); return b.model === 'a' ? new Response('{"error":{"message":"no"}}', { status: 500 }) : new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 }); };
  const r = await chat({ headers: { 'x-vercel-oidc-token': 't' } }, ['a', 'b'], 'ciao', {}, f); assert.equal(r.text, 'ok'); assert.equal(r.model, 'b'); assert.deepEqual(seen, ['a', 'b']);
});
test('ponte: avvia, aspetta il risultato e legge il testo', async () => {
  const { bridge } = await import('../../quasar/api/_lib.mjs'); let n = 0; const seen = [];
  const f = async (u, init) => { const fn = u.split('/rpc/')[1]; seen.push(fn); const b = JSON.parse(init.body);
    if (fn === 'quasar_ai_start') { assert.equal(b.p_max, 500); return new Response('42', { status: 200 }); }
    n++; if (n < 3) return new Response('null', { status: 200 });
    return new Response(JSON.stringify({ status: 200, content: JSON.stringify({ text: '{"tipo":"domanda"}', model: 'google/gemma' }) }), { status: 200 }); };
  const r = await bridge('t', 's', 'u', 500, f, async () => {}); assert.equal(r.text, '{"tipo":"domanda"}'); assert.equal(n, 3); assert.equal(seen[0], 'quasar_ai_start');
});
test('ponte: errore del servizio', async () => {
  const { bridge } = await import('../../quasar/api/_lib.mjs');
  const f = async (u) => u.endsWith('quasar_ai_start') ? new Response('1') : new Response(JSON.stringify({ status: 401, content: '{"error":"non autorizzato"}' }));
  await assert.rejects(bridge('t', 's', 'u', 500, f, async () => {}), /401/);
});
test('ponte con foto: usa quasar_ai_start_img con immagine e formato', async () => {
  const { bridge } = await import('../../quasar/api/_lib.mjs'); const seen = [];
  const f = async (u, init) => { const fn = u.split('/rpc/')[1]; const b = JSON.parse(init.body); seen.push([fn, b]);
    if (fn === 'quasar_ai_start_img') return new Response('7');
    return new Response(JSON.stringify({ status: 200, content: JSON.stringify({ text: '{"e_cibo":true}', model: 'llama-4-scout' }) })); };
  const r = await bridge('t', 's', 'u', 900, f, async () => {}, { data: 'QUJD', mime: 'image/jpeg' });
  assert.equal(r.model, 'llama-4-scout'); assert.equal(seen[0][0], 'quasar_ai_start_img'); assert.equal(seen[0][1].p_image, 'QUJD'); assert.equal(seen[0][1].p_mime, 'image/jpeg');
});
test('modalità coach: un\'affermazione classificata come domanda diventa correzione e si rifà la risposta', () => {
  const r = parse('{"tipo":"domanda","regola":"","risposta":"Perché..."}', 'qui dovevi chiedere prima cosa mangia la sera', true, 'coach');
  assert.equal(r.tipo, 'correzione'); assert.equal(r.rifai, true); assert.match(r.regola, /chiedere prima/);
  const q = parse('{"tipo":"domanda","regola":"","risposta":"Perché ho visto..."}', 'perché gli hai detto così?', true, 'coach'); assert.equal(q.tipo, 'domanda');
  assert.match(prompt({ ...base, messaggio: 'x', forza: 'coach' }), /sta correggendo le tue risposte/);
});
