import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log('FAIL:', m); } };

/* ---- ambiente finto per perf.js ---- */
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
  key: i => [...store.keys()][i] ?? null,
  get length() { return store.size; }
};
globalThis.document = { addEventListener() {}, querySelectorAll: () => [], createElement: () => ({ style: {}, set textContent(v) {} }), body: { appendChild() {} }, documentElement: {} };
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = cb => setTimeout(cb, 0);
globalThis.performance = { now: () => Date.now() };
globalThis.MutationObserver = class { observe() {} };

eval(fs.readFileSync(new URL('./web/perf.js', import.meta.url), 'utf8'));
const C = globalThis.DCACHE;
ok(!!C, 'DCACHE esposta');

/* cache: prima visita chiama la rete, seconda entro TTL no */
let calls = 0;
const fetcher = async () => { calls++; return { n: calls }; };
let v = await C.get('k1', 60000, fetcher);
ok(v.n === 1 && calls === 1, 'prima visita: rete');
v = await C.get('k1', 60000, fetcher);
ok(v.n === 1 && calls === 1, 'entro TTL: nessuna rete');

/* stantia: risposta immediata dalla cache + aggiornamento in background */
await new Promise(r => setTimeout(r, 5));
let freshVal = null;
v = await C.get('k1', 1, fetcher, { onFresh: x => { freshVal = x; } });
ok(v.n === 1, 'stantia: valore cache immediato');
await new Promise(r => setTimeout(r, 20));
ok(freshVal && freshVal.n === 2, 'stantia: onFresh con dati nuovi');
ok(C.peek('k1').n === 2, 'cache aggiornata');

/* dedupe richieste concorrenti */
calls = 0;
C.invalidate('k2');
const slow = async () => { calls++; await new Promise(r => setTimeout(r, 10)); return calls; };
const [a, b] = await Promise.all([C.get('k2', 1000, slow), C.get('k2', 1000, slow)]);
ok(calls === 1 && a === b, 'richieste concorrenti deduplicate');

/* invalidazione per prefisso */
C.set('coach:1', 1); C.set('coach:2', 2); C.set('altro:1', 3);
const removed = C.invalidate('coach:');
ok(removed >= 2 && C.peek('coach:1') === null && C.peek('altro:1') === 3, 'invalidate per prefisso');

/* persistenza localStorage con tetto dimensione */
C.set('piccolo', { x: 1 });
ok(store.has('dc-cache-piccolo'), 'snapshot piccolo persistito');
C.set('enorme', 'x'.repeat(900000));
ok(!store.has('dc-cache-enorme') && C.peek('enorme').length === 900000, 'snapshot enorme solo in memoria');

/* età */
ok(C.age('inesistente') === Infinity && C.age('piccolo') < 1000, 'age coerente');

/* ---- conteggio query prima/dopo (dai sorgenti) ---- */
const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const cp = read('./web/coachpro.js'), dv = read('./web/devices.js'), ch = read('./web/chat.js'), ex = read('./web/extra.js'), sw = read('./web/sw.js');
ok(cp.includes(".in('client_id', cids)"), 'coachpro: health/pesate limitati ai propri clienti');
ok(!cp.includes("health_days').select('client_id,day,data').gte"), 'coachpro: niente health_days senza filtro cliente');
ok(cp.includes(".eq('pro_id', me.id).order('taken_on'"), 'coachpro: foto limitate al pro');
ok(cp.includes('limit(300)'), 'coachpro: foto max 300');
ok(dv.includes('Promise.allSettled(cols.map'), 'devices: varianti wearable in parallelo');
ok(!dv.includes("select('*').gte('day',from)"), 'devices: niente scansione wearable senza filtro');
ok(ch.includes('MSG_PAGE = 150') && ch.includes('loadOlderMsgs'), 'chat: paginazione messaggi 150 + storico');
ok(!ch.includes("order('created_at').limit(500)"), 'chat: niente caricamento 500 messaggi');
ok(ex.includes(".in('group_id', gids)"), 'extra: membri solo dei propri gruppi');
ok(sw.includes("u.searchParams.has('v')"), 'sw: asset versionati cache-first');
ok(sw.includes('nav ? 2500 : 4000'), 'sw: timeout rete ridotti');

/* indici SQL */
const sql = read('./supabase/perf-indici.sql');
ok(sql.includes('_bak_indexes_20261211ak'), 'SQL: backup indici in testa');
ok((sql.match(/create index if not exists/g) || []).length >= 20, 'SQL: almeno 20 indici additivi');
ok(!/drop |delete |truncate /i.test(sql.replace(/--.*$/gm, '')), 'SQL: nessuna operazione distruttiva');

console.log(`${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
