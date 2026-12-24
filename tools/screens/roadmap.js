/* Guard roadmap: numerazione, date, privacy cliente, idempotenza, duplicati. */
const assert = require('assert');
const R = require('../../web/roadmap.js');
const phases = [
  { id: 'f2', name: 'Accumulo', start: '2027-02-01', end: '2027-03-14', specs: 'Volume alto', expected: { wk: { sessions: 6 }, meal: { breakfasts: 5 } } },
  { id: 'f1', name: 'Home Workout', start: '2026-12-21', end: '2027-01-03', specs: 'Casa, manubri' },
];
const plans = [
  { id: 1, kind: 'wk', phaseId: 'f1', active: true, start: '2026-12-21', end: '2027-01-03', sessions: 10, detail: 'SEGRETO' },
  { id: 2, kind: 'wk', phaseId: 'f2', sessions: 2 },
  { id: 3, kind: 'meal', phaseId: 'f2', breakfasts: 3 },
  { id: 4, kind: 'meal', phaseId: 'f2', breakfasts: 5 },
];
const s = R.stratify({ clientId: 'carlo', phases, plans, today: '2026-12-23' });
assert.strictEqual(s.phases[0].n, 1);
assert.match(s.phases[0].title, /Fase n\.1 · Home Workout · 21 dic 2026/);
assert.match(s.phases[0].items[0].title, /Allenamento n\.1 · Fase n\.1/);
assert.match(s.phases[1].items[0].title, /Allenamento n\.2 · Fase n\.2/);
assert.strictEqual(s.phases[0].items[0].status, 'attivo');
assert.strictEqual(s.phases[1].items[1].status, 'duplicato');
assert.strictEqual(s.totals.meal.duplicati, 1);
const client = JSON.stringify(R.clientProjection(s));
assert.ok(!client.includes('SEGRETO'), 'dettaglio piano futuro/attivo non nella roadmap cliente');
assert.ok(client.includes('Volume alto'), 'specifiche fase visibili cliente');
const { jobs, blocked } = R.generationJobs(s);
assert.ok(jobs.some(j => j.kind === 'wk' && j.mode === 'completa-in-place' && /sedute 2\/6/.test(j.errors.join())));
assert.ok(blocked.some(j => j.kind === 'meal'), 'duplicato bloccato, mai clone');
assert.strictEqual(new Set(jobs.map(j => j.idem)).size, jobs.length, 'idem uniche');
console.log('roadmap guard OK', s.totals);

/* r303: ordine visioni, tasto piano, adapter mappa, whitelist */
assert.deepStrictEqual(R.VIEW_ORDER.map(v => v.k), ['3d', 'tl', 'bd'], '3D prima, timeline seconda, plancia terza');
assert.strictEqual(R.resolveView(null), '3d'); assert.strictEqual(R.resolveView('tl'), 'tl'); assert.strictEqual(R.resolveView('x'), '3d');
const M = { start: '2026-12-21', weeks: 8, phases: [
  { n: 1, name: 'Home Workout', w0: 0, w1: 2, kcal: 2100, pr: 160, lab: { all: 'Casa', ali: 'Deficit lieve' },
    fr: { all: { ob: 'Riattivazione', st: '3 sedute' }, ali: { ob: 'Aderenza' } }, detail: 'SEGRETO' },
  { n: 2, name: 'Accumulo', w0: 2, w1: 8, lab: { all: 'Palestra' }, fr: { all: { ob: 'Volume' } } },
], ed: { '1.all.ob': 'Volume corretto dal coach' } };
const ph2 = R.fromMap(M);
assert.strictEqual(ph2[0].start, '2026-12-21'); assert.strictEqual(ph2[0].end, '2027-01-04');
assert.match(ph2[0].specs, /2100 kcal · Proteine 160 g/); assert.match(ph2[0].specs, /Allenamento — Obiettivi: Riattivazione/);
assert.match(ph2[1].specs, /Volume corretto dal coach/); assert.ok(!JSON.stringify(ph2).includes('SEGRETO'));
const s2 = R.stratify({ clientId: 'c1', phases: ph2, today: '2026-12-23',
  plans: [{ id: 9, kind: 'wk', start: '2026-12-22', active: true, sessions: 6, detail: 'SEGRETO2' }],
  schedules: [{ kind: 'meal', status: 'scheduled', send_at: '2027-01-04' }] });
assert.strictEqual(s2.phases[0].items[0].status, 'attivo', 'piano dentro finestra fase agganciato');
assert.strictEqual(s2.phases[1].items[1].status, 'programmato', 'schedule senza piano visibile = programmato');
const cp = R.clientProjection(s2), cpj = JSON.stringify(cp);
assert.ok(!cpj.includes('SEGRETO'), 'whitelist cliente');
assert.strictEqual(cp.phases[0].items[0].button.state, 'assegnato');
assert.strictEqual(cp.phases[0].items[0].button.clickable, true);
assert.strictEqual(cp.phases[0].items[0].button.href, '#allenamento');
assert.strictEqual(cp.phases[1].items[1].button.state, 'programmato');
assert.match(cp.phases[1].items[1].button.label, /Assegnazione programmata il 4 gen 2027/);
assert.strictEqual(cp.phases[1].items[0].button.state, 'previsto');
assert.match(cp.phases[1].items[0].button.label, /Non ancora assegnato/);
const html = R.renderHTML(s2, { coach: false });
assert.match(html, /data-rm-phase="1"/); assert.match(html, /<a class="rmBtn" data-rm-plan="wk" href="#allenamento">Apri piano/);
assert.match(html, /data-rm-state="programmato" disabled/); assert.ok(!html.includes('SEGRETO'));
assert.match(R.renderHTML(s2, { coach: true }), /Piano mancante · Allenamento n\.2/);
console.log('roadmap r303 guard OK');

/* r303: schedule cliente whitelist via RPC my_plan_schedules, fallback [], coach via tabella */
(async () => {
  const fs = require('fs'), path = require('path');
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/plan-schedules-fix.sql'), 'utf8');
  const rpc = sql.slice(sql.indexOf('create or replace function public.my_plan_schedules'));
  assert.ok(rpc.length > 0, 'RPC my_plan_schedules presente nel fix SQL');
  assert.match(rpc, /returns table\(kind text, send_at timestamptz, client_id uuid\)/, 'ritorno solo kind/send_at/client_id');
  assert.match(rpc, /security definer set search_path=public/, 'security definer, search_path fissato');
  assert.match(rpc, /s\.client_id=\(select auth\.uid\(\)\)/, 'solo schedule propri, nessun parametro');
  assert.match(rpc, /status in \('scheduled','sending','failed'\)/, 'sent/cancelled mai programmati per il cliente');
  const body = rpc.slice(0, rpc.indexOf('$$;'));
  for (const banned of ['draft_id', 'workout_ids', 'title', 'message', 'last_error', 'pro_id'])
    assert.ok(!body.includes(banned), 'RPC cliente senza ' + banned);
  assert.match(rpc, /revoke execute on function public\.my_plan_schedules\(\) from public,anon/, 'anon escluso');
  assert.match(rpc, /grant execute on function public\.my_plan_schedules\(\) to authenticated/, 'authenticated ammesso');
  const src = fs.readFileSync(path.join(__dirname, '../../web/roadmap.js'), 'utf8');
  assert.ok(!src.includes("q('plan_schedules', '*')"), 'mai select * sugli schedule');
  assert.ok(src.includes("sb.rpc('my_plan_schedules')"), 'cliente usa la RPC whitelist');
  // schedule whitelist senza status (come da RPC) -> tasto programmato
  const s3 = R.stratify({ clientId: 'c1', phases: ph2, today: '2026-12-23', plans: [],
    schedules: [{ kind: 'meal', send_at: '2027-01-04', client_id: 'c1' }] });
  assert.strictEqual(s3.phases[1].items[1].status, 'programmato', 'whitelist senza status = programmato');
  const mk = over => Object.assign({
    from: t => ({ select: sel => ({ eq: async () => {
      if (t === 'plan_schedules') {
        assert.strictEqual(sel, 'kind,send_at,client_id,status,draft_id,workout_ids', 'coach: colonne minime stratify');
        return { data: [{ kind: 'wk', send_at: '2027-01-04', client_id: 'c1', status: 'scheduled', draft_id: 7, workout_ids: [1] }], error: null };
      }
      return { data: [], error: null };
    } }) }),
    rpc: async name => { assert.strictEqual(name, 'my_plan_schedules'); return { data: [
      { kind: 'meal', send_at: '2027-01-04T09:00:00Z', client_id: 'c1', draft_id: 9, title: 'SEGRETO', message: 'SEGRETO' },
      { kind: 'wk', send_at: '2027-01-05', client_id: 'altro' }], error: null }; },
    auth: { getSession: async () => ({ data: { session: { user: { id: 'c1' } } } }) },
  }, over || {});
  let r = await R.loadPlans(mk(), 'c1', { coach: false });
  assert.deepStrictEqual(r.schedules, [{ kind: 'meal', send_at: '2027-01-04T09:00:00Z', client_id: 'c1' }], 'cliente: whitelist, altrui scartati');
  r = await R.loadPlans(mk(), 'c1'); // chiamata legacy 2-arg, sessione cliente
  assert.strictEqual(r.schedules.length, 1); assert.ok(!JSON.stringify(r.schedules).includes('SEGRETO'));
  r = await R.loadPlans(mk({ rpc: async () => ({ data: null, error: { message: 'function does not exist' } }) }), 'c1', { coach: false });
  assert.deepStrictEqual(r.schedules, [], 'RPC assente -> fallback []');
  r = await R.loadPlans(mk({ rpc: async () => { throw new Error('down'); } }), 'c1', { coach: false });
  assert.deepStrictEqual(r.schedules, [], 'RPC in errore -> fallback []');
  r = await R.loadPlans(mk(), 'c1', { coach: true });
  assert.strictEqual(r.schedules[0].draft_id, 7, 'coach: tabella, draft_id per stratify');
  r = await R.loadPlans(mk({ auth: { getSession: async () => ({ data: { session: { user: { id: 'coach1' } } } }) } }), 'c1');
  assert.strictEqual(r.schedules[0].status, 'scheduled', 'legacy 2-arg: coach dedotto da sessione');
  console.log('roadmap schedule whitelist guard OK');
})().catch(e => { console.error(e); process.exit(1); });
