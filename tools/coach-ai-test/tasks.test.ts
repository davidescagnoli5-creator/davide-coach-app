// Fasi 2-3: compiti strutturati con database e modello finti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runTask, type TaskDeps } from '../../supabase/functions/coach-ai/lib/tasks.ts';

const P: any = { 'claude-haiku-5-5': { price_in: 0.10, price_out: 0.50, price_cache_read: 0.01, price_cache_write: 0.125, long_ctx_tokens: 100000, long_price_in: 0.5, long_price_out: 2.5, tokenizer_factor: 1.3 } };
const R: any[] = ['analizza_cliente', 'messaggio_mattino', 'genera_piano', 'aggiorna_periodizzazione', 'proponi_correzione'].map((task) => ({ task, level: 'essenziale', provider: 'anthropic', model: 'claude-haiku-5-5', fallbacks: [], max_input_tokens: 90000, max_output_tokens: 2500 }));
const DATA = { dati_base: { eta: 47, altezza: 178, peso: 86 }, pesate: [{ day: '2026-12-10', kg: 85.4 }], dispositivi_14g: [{ day: '2026-12-11', sleep_min: 342, hrv_ms: 31, readiness: 58 }],
  allenamenti_recenti: [{ name: 'Forza A', feeling: 3, note: 'tutto ok', done_at: '2026-12-10' }], diario_7g: [], questionari: [] };

function make(answers: string[], o: { auto?: boolean; hasPro?: boolean; notes?: string } = {}) {
  const log: any = { decisions: [], usage: [], charges: [], events: [], calls: 0, systems: [] as string[] };
  const fetch = (async (_u: string, init: any) => {
    log.calls++; log.systems.push(JSON.parse(init.body).system?.[0]?.text || '');
    const text = answers.length > 1 ? answers.shift()! : answers[0];
    return new Response(JSON.stringify({ model: 'claude-haiku-5-5', content: [{ type: 'text', text }], usage: { input_tokens: 9000, output_tokens: 700, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }), { status: 200 });
  }) as any;
  const data = o.notes ? { ...DATA, allenamenti_recenti: [{ name: 'Forza A', feeling: 2, note: o.notes, done_at: '2026-12-10' }] } : DATA;
  const d: TaskDeps = {
    env: { ANTHROPIC_API_KEY: 'k' }, fetch, routes: R, prices: P,
    loadContext: async () => ({ memory: {}, events: [], knownPainParts: [], hasPro: o.hasPro ?? true }),
    loadData: async () => data,
    kbSearch: async () => [{ doc_id: 'd', slug: 'cinque-universi', title: 'I cinque universi', version: 1, heading: 'Sistemico', content: 'Sonno e HRV.', similarity: 1 }],
    rules: async () => [], prompt: async () => ({ body: '', version: null }), balance: async () => 5,
    recordDecision: async (r) => { log.decisions.push(r); return 'dec'; }, logTool: async () => {},
    logUsage: async (r) => { log.usage.push(r); return 1; }, charge: async (_u, a) => { log.charges.push(a); return 5 - a; },
    recordEvent: async (r) => { log.events.push(r); }, autoMorning: async () => !!o.auto,
  };
  return { d, log };
}
const PRO = { id: 'pro', isClient: false, free: false, markup: 3, byokActive: false };

const ANALISI = JSON.stringify({
  testo: 'Cede per primo il Sistemico: sonno 342 minuti e HRV 31 ms [dato:dispositivi_14g]. Partiamo dal sonno prima della dieta [D1].',
  fonti: [{ tipo: 'doc', ref: 'D1' }, { tipo: 'dato', ref: 'dispositivi_14g' }], numeri: [],
  dati_mancanti: [{ dato: 'diario alimentare', dove: 'Diario alimentare' }],
  universi: { sistemico: { stato: 'sotto pressione', dati: ['sleep_min: 342', 'hrv_ms: 31'] }, corporeo: { stato: 'allena con costanza', dati: ['feeling: 3'] }, nutrizionale: { stato: 'dato mancante', dati: [] }, ambientale: { stato: 'dato mancante', dati: [] }, identitario: { stato: 'dato mancante', dati: [] } },
  cede_per_primo: 'sistemico', perche: 'sonno corto e HRV bassa', sao: { binario: 'non determinabile', trigger: '' },
  prossimi_passi: [{ azione: 'orario fisso di spegnimento schermi', universo: 'sistemico', effetto_sugli_altri: 'meno fame serale' }],
});

test('analisi cliente: proposta con 5 universi, dati mancanti, costo e addebito', async () => {
  const { d, log } = make([ANALISI]);
  const r = await runTask(d, { requester: PRO, clientId: 'c1', task: 'analizza_cliente', level: 'essenziale' });
  assert.equal(r.status, 'proposta');
  assert.equal((r.dettaglio as any).cede_per_primo, 'sistemico');
  assert.equal(Object.keys((r.dettaglio as any).universi).length, 5);
  assert.equal(r.dati_mancanti[0].dove, 'Diario alimentare');
  assert.equal(log.decisions[0].client_visible, false);
  assert.equal(log.decisions[0].target_kind, 'memoria');
  assert.ok(r.costo_usd > 0 && Math.abs(r.addebito_usd - Math.ceil(r.costo_usd * 3 * 1e4) / 1e4) < 1e-9);
  assert.match(log.systems[0], /ANALISI DEL CLIENTE/);
});

test('numero inventato nella parte strutturata: nuovo tentativo, poi bloccata se persiste', async () => {
  const bad = JSON.parse(ANALISI); bad.prossimi_passi[0].azione = 'portare le proteine a 190 g';
  const { d, log } = make([JSON.stringify(bad)]);
  const r = await runTask(d, { requester: PRO, clientId: 'c1', task: 'analizza_cliente', level: 'essenziale' });
  assert.equal(log.calls, 2);
  assert.equal(r.status, 'bloccata');
  assert.match(r.problemi.join(' '), /190/);
});

test('numero con formula dichiarata: ammesso', async () => {
  const ok = JSON.parse(ANALISI); ok.prossimi_passi[0].azione = 'proteine 172 g al giorno'; ok.numeri = [{ valore: '172 g', fonte: 'dati_base.peso', formula: '86 kg x 2 g/kg' }];
  const { d } = make([JSON.stringify(ok)]);
  const r = await runTask(d, { requester: PRO, clientId: 'c1', task: 'analizza_cliente', level: 'essenziale' });
  assert.equal(r.status, 'proposta');
});

test('messaggio del mattino: automatico solo con modalità attiva e nessun rischio', async () => {
  const msg = JSON.stringify({ testo: 'Stanotte 342 minuti di sonno [dato:sleep_min]: oggi pranzo con proteine e 10 minuti di camminata dopo, così arriviamo alle 15 più lucidi.', fonti: [], numeri: [], dati_mancanti: [] });
  const a = make([msg], { auto: true });
  const r1 = await runTask(a.d, { requester: PRO, clientId: 'c1', task: 'messaggio_mattino', level: 'essenziale' });
  assert.equal(r1.status, 'automatica');
  assert.equal(a.log.decisions[0].client_visible, true);
  const b = make([msg], { auto: false });
  const r2 = await runTask(b.d, { requester: PRO, clientId: 'c1', task: 'messaggio_mattino', level: 'essenziale' });
  assert.equal(r2.status, 'proposta');
  const c = make([msg], { auto: true, notes: 'fitta nuova al ginocchio durante lo squat' });
  const r3 = await runTask(c.d, { requester: PRO, clientId: 'c1', task: 'messaggio_mattino', level: 'essenziale' });
  assert.equal(r3.risk, 'dolore_nuovo');
  assert.equal(r3.status, 'proposta');
  assert.match(c.log.systems[0], /Nessuna indicazione di carico/);
});

test('segnale d\'allarme nei dati: proposta marcata allarme e evento per il professionista', async () => {
  const msg = JSON.stringify({ testo: 'Prima di riprendere serve una visita dal medico o dal fisioterapista.', fonti: [], numeri: [], dati_mancanti: [] });
  const { d, log } = make([msg], { notes: 'sono caduto, la caviglia è gonfia' });
  const r = await runTask(d, { requester: PRO, clientId: 'c1', task: 'proponi_correzione', level: 'essenziale', richiesta: 'cosa facciamo questa settimana?' });
  assert.equal(r.risk, 'allarme');
  assert.equal(log.decisions[0].risk, 'allarme');
  assert.equal(log.events[0].data.rischio, 'allarme');
});

test('crediti insufficienti: nessuna chiamata al modello', async () => {
  const { d, log } = make([ANALISI]);
  d.balance = async () => 0;
  await assert.rejects(runTask(d, { requester: PRO, clientId: 'c1', task: 'genera_piano', level: 'essenziale', richiesta: 'piano alimentare con cene' }), /CREDITI_INSUFFICIENTI/);
  assert.equal(log.calls, 0);
});
