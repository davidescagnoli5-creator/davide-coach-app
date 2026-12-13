// Test del motore aggiornamento automatico mappa (Edge Function mapauto) con database e AI finti.
// test locale del motore mapauto con database e AI finti
import fs from 'fs';
let src = fs.readFileSync(process.argv[2], 'utf8');
src = src.replace("import { createClient } from 'npm:@supabase/supabase-js@2';", 'const createClient = () => globalThis.__db;');
// uso: npm i esbuild (in una cartella qualsiasi, con NODE_PATH) ; node tools/test-mapauto.mjs supabase/functions/mapauto/index.ts
const ts = (await import('esbuild')).transformSync(src, { loader: 'ts', format: 'esm' }).code.replace(/Deno\.serve\(/, 'globalThis.__serve=(');
const T = {}; let calls = [];
function q(table) {
  const st = { f: [], op: 'select', patch: null, single: false };
  const rows = () => (T[table] = T[table] || []);
  const match = r => st.f.every(fn => fn(r));
  const api = {
    select() { return api; }, eq(k, v) { st.f.push(r => r[k] === v); return api; }, in(k, v) { st.f.push(r => v.includes(r[k])); return api; },
    or(s) { const m = s.match(/client_id\.eq\.([\w-]+)/); st.f.push(r => r.client_id == null || r.client_id === m[1]); return api; },
    gte() { return api; }, order() { return api; }, limit() { return api; },
    maybeSingle() { st.single = true; return api; },
    update(p) { st.op = 'update'; st.patch = p; return api; },
    insert(p) { (Array.isArray(p) ? p : [p]).forEach(x => rows().push({ ...x })); return Promise.resolve({ data: null, error: null }); },
    then(res, rej) { let out; if (st.op === 'update') { rows().filter(match).forEach(r => Object.assign(r, st.patch)); out = { data: null, error: null }; } else { const d = rows().filter(match); out = { data: st.single ? (d[0] || null) : d, error: null }; } return Promise.resolve(out).then(res, rej); }
  };
  return api;
}
globalThis.__db = { from: q, rpc: async (n, a) => n === 'ai_secret_for' ? { data: T.__sec[a.p_user] || {}, error: null } : { data: null, error: null } };
globalThis.Deno = { env: { get: () => 'x' } };
let aiReply = null;
globalThis.fetch = async (url, opt) => { calls.push(String(url)); const b = JSON.parse(opt.body); const text = JSON.stringify(aiReply(b)); if (/api\/coach/.test(url)) return new Response(JSON.stringify({ text, model: 'gemma-test' })); if (/anthropic/.test(url)) return new Response(JSON.stringify({ content: [{ type: 'text', text }] })); return new Response(JSON.stringify({ choices: [{ message: { content: text } }] })); };
await import('data:text/javascript,' + encodeURIComponent(ts));
const handler = globalThis.__serve;
const FR = ['all', 'ali', 'int', 'vita'], SE = ['ob', 'st', 'co', 'pr'];
const mkPh = (n, w0, w1, t) => ({ name: n, w0, w1, lab: {}, fr: Object.fromEntries(FR.map(f => [f, Object.fromEntries(SE.map(s => [s, t + ' ' + f + s]))])) });
const mapData = () => ({ goal: 'x', ed: { '0.all.ob': 'scritto a mano' }, phases: [mkPh('Base', 0, 4, 'vecchio'), mkPh('Spinta', 4, 10, 'vecchio')] });
function reset(mode, owner, sec) {
  for (const k of Object.keys(T)) delete T[k];
  T.push_cfg = [{ k: 'flows_key', v: 'K' }, { k: 'flows_ai_key', v: 'F' }];
  T.profiles = [{ id: 'P', role: 'pro', is_owner: owner }, { id: 'C', role: 'client', pro_id: 'P', info: {} }];
  T.maps = [{ client_id: 'C', pro_id: 'P', data: mapData() }];
  T.map_auto_update = [{ pro_id: 'P', client_id: null, enabled: true, mode, rules: 'non toccare le fasi' }];
  T.map_auto_runs = [{ id: '00000000-0000-0000-0000-000000000001', pro_id: 'P', client_id: 'C', trigger: 'daily', status: 'queued' }];
  T.__sec = { P: sec };
  calls = [];
}
const newPhases = (b, rename) => { const cur = JSON.parse(b.user ? b.user.match(/MAPPA ATTUALE \(JSON\):\n(.*)\n\nDATI/s)[1] : (b.messages || [{}])[0].content.match(/MAPPA ATTUALE \(JSON\):\n(.*)\n\nDATI/s)[1]).phases; return { summary: 'Sonno sceso: ridotto il volume.', phases: cur.map((p, i) => ({ ...p, name: rename && i === 1 ? 'Altro' : p.name, fr: { ...p.fr, all: { ...p.fr.all, ob: 'nuovo obiettivo ' + i, st: 'nuova struttura ' + i } } })) }; };
const same = b => { const m = (b.user || b.messages[0].content).match(/MAPPA ATTUALE \(JSON\):\n(.*)\n\nDATI/s)[1]; return { summary: 'Nessuna modifica necessaria', ...JSON.parse(m) }; };
const run = async () => { const r = await handler(new Request('http://x', { method: 'POST', headers: { 'x-flows-key': 'K' }, body: JSON.stringify({ run_id: '00000000-0000-0000-0000-000000000001' }) })); return r.json(); };
const BY = { connected: true, key: 'k', enabled: true, byok_ok: true, provider: 'anthropic', model: 'claude-sonnet-4-5' };
const out = []; const ok = (c, m) => out.push((c ? 'OK  ' : 'ERR ') + m);

reset('propose', false, BY); aiReply = b => newPhases(b); let r = await run();
ok(r.status === 'proposed' && T.maps[0].data.phases[0].fr.all.st === 'vecchio allst' && T.map_auto_runs[0].candidate, '1 proponi: proposta salvata, mappa intatta (' + r.status + ', ' + r.changes + ' modifiche)');
ok(calls.some(u => /anthropic/.test(u)), '1 usa la AI del coach (Anthropic)');
reset('apply', false, BY); aiReply = b => newPhases(b); r = await run();
const d = T.maps[0].data;
ok(r.status === 'applied' && d.phases[1].fr.all.ob === 'nuovo obiettivo 1' && d.phases[0].fr.all.st === 'nuova struttura 0', '2 applica: mappa aggiornata (' + r.changes + ' testi)');
ok(d.ed['0.all.ob'] === 'scritto a mano' && d.phases[0].fr.all.ob === 'vecchio allob', '2 testo scritto a mano dal coach non toccato');
ok((T.map_versions || []).length === 2 && (T.map_ai_log || []).length === 1, '2 versione prima e dopo + registro');
reset('apply', true, {}); aiReply = b => newPhases(b); r = await run();
ok(r.status === 'applied' && r.provider === 'app' && calls.some(u => /api\/coach/.test(u)) && !calls.some(u => /anthropic|openrouter/.test(u)), '3 owner senza AI collegata: AI gratuita dell app (' + r.model + ')');
reset('apply', true, { ...BY, provider: 'openrouter', model: 'anthropic/claude-sonnet-4.6' }); let sentModel = ''; aiReply = b => { sentModel = b.model; return newPhases(b); }; r = await run();
ok(sentModel === 'openrouter/free' && r.model === 'openrouter/free', '4 owner con OpenRouter: forzato openrouter/free (' + sentModel + ')');
reset('propose', false, {}); aiReply = b => newPhases(b); r = await run();
ok(r.status === 'skipped' && /La tua AI/.test(r.error) && calls.length === 0, '5 coach senza AI collegata: saltato, nessuna chiamata');
reset('apply', false, BY); aiReply = b => newPhases(b, true); r = await run();
ok(r.status === 'proposed' && /nome/.test(r.error) && T.maps[0].data.phases[1].name === 'Spinta', '6 applica ma AI cambia una fase: fermato, resta proposta');
reset('apply', false, BY); aiReply = same; r = await run();
ok(r.status === 'nochange', '7 niente da cambiare: nessuna modifica (' + r.status + ')');
reset('propose', false, { ...BY, provider: 'openrouter', model: 'openai/gpt-5.2' }); T.map_auto_update[0].model_pref = 'free'; sentModel = ''; aiReply = b => { sentModel = b.model; return newPhases(b); }; r = await run();
ok(sentModel === 'openrouter/free', '8 coach con preferenza Solo gratuito: openrouter/free');
r = await run(); ok(r.ok === false, '9 lo stesso giro non riparte due volte');
const bad = await handler(new Request('http://x', { method: 'POST', headers: { 'x-flows-key': 'no' }, body: '{}' })); ok(bad.status === 401, '10 chiave sbagliata: 401');
console.log(out.join('\n'));
