// Edge Function "coach-ai" (verify_jwt: true) · Salute 360 AI, Fase 1.
// Azioni (POST JSON { action, ... }):
//   stato            -> saldo, consumi del mese, fornitori configurati, livelli
//   listino          -> prezzo stimato per azione tipica e livello (costo reale × ricarico)
//   kb_cerca         { query }                     -> ricerca nel metodo con i permessi dell'utente (RLS)
//   kb_indicizza     { doc_id }                    -> divide e indicizza un documento APPROVATO (proprietario o amministratore)
//   rispondi_domanda { client_id?, domanda, livello? } -> risposta sul percorso: sicurezza, metodo, modello, controllo, registro
//   decidi           { id, verdetto, nota? }       -> approva / scarta / annulla (RPC ai_decide)
//   compito          { client_id, compito, livello?, richiesta? } -> analizza_cliente | messaggio_mattino | genera_piano |
//                      aggiorna_periodizzazione | proponi_correzione: crea una PROPOSTA (mai modifiche dirette ai piani)
//   applica          { id }                        -> applica una proposta approvata (visibile al cliente / memoria AI)
//   annulla          { id }                        -> annulla una proposta applicata e ripristina lo stato precedente
//   coda             { stato?, client_id? }        -> proposte da rivedere per il professionista
// I dati del cliente si leggono SEMPRE con il token dell'utente (RLS); il service role serve solo per registro, consumi e crediti.
// Se l'AI di sistema non è disponibile l'app continua a funzionare: questa funzione risponde con un errore chiaro e nient'altro.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { askQuestion, priceList, DEFAULT_BASE_PROMPT, type Deps, type Level } from './lib/pipeline.ts';
import { runTask, SPECS, type Task, type TaskDeps } from './lib/tasks.ts';
import { configured, embed } from './lib/providers.ts';
import { chunkMarkdown } from './lib/chunk.ts';
import { costUsd, type Price } from './lib/cost.ts';
import type { Route } from './lib/router.ts';
import { coachTurn } from './lib/coachmode.ts';
import { SCENARI } from './lib/scenari.ts';

const env: Record<string, string | undefined> = Deno.env.toObject();
const SB = env.SUPABASE_URL!, SERVICE = env.SUPABASE_SERVICE_ROLE_KEY!, ANON = env.SUPABASE_ANON_KEY!;
const db = createClient(SB, SERVICE, { auth: { persistSession: false } });
// riserva "app": se mancano le chiavi dei fornitori nei segreti, usa l'AI dell'app (stessa chiave delle automazioni, push_cfg)
async function appFallback() {
  if (env.APP_AI_KEY) return;
  const { data } = await db.from('push_cfg').select('k, v').in('k', ['flows_ai_key', 'flows_ai_url']);
  const g = (k: string) => { const r = data?.find((x) => x.k === k); return r ? String(typeof r.v === 'string' ? r.v : r.v ?? '') : ''; };
  if (g('flows_ai_key')) { env.APP_AI_KEY = g('flows_ai_key'); env.APP_AI_URL = g('flows_ai_url') || 'https://app-salute-davide.vercel.app/api/coach'; }
}
// ricerca testuale: parole significative unite in OR
export const textQuery = (q: string) => [...new Set(q.toLowerCase().match(/[a-zà-ù]{4,}/g) || [])].slice(0, 12).join(' or ');
const DEFAULT_MARKUP = Number(env.AI_MARKUP || 3);
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
const LEVELS = ['essenziale', 'avanzato', 'massimo'];

async function catalog() {
  const [r, p] = await Promise.all([db.from('ai_model_routes').select('*'), db.from('ai_model_prices').select('*').order('valid_from', { ascending: false })]);
  if (r.error || p.error) throw new Error('catalogo modelli non leggibile');
  const prices: Record<string, Price> = {};
  for (const x of p.data || []) if (!prices[x.model] && x.valid_from <= new Date().toISOString().slice(0, 10)) prices[x.model] = x as Price;
  return { routes: (r.data || []) as Route[], prices };
}

// dipendenze del flusso: letture con il token dell'utente (RLS), scritture di registro con il service role
function buildDeps(uc: any, token: string, routes: Route[], prices: Record<string, Price>): TaskDeps {
  const deps: Deps = {
        env, routes, prices,
        loadContext: async (cid) => {
          const [m, ev, cp] = await Promise.all([
            uc.from('ai_client_memory').select('profile').eq('client_id', cid).maybeSingle(),
            uc.from('ai_client_events').select('kind, occurred_at, body, data').eq('client_id', cid).order('occurred_at', { ascending: false }).limit(30),
            db.from('profiles').select('pro_id').eq('id', cid).single(),
          ]);
          const events = (ev.data || []) as any[];
          const known = events.filter((e) => e.kind === 'dolore' || (e.kind === 'segnale' && e.data?.parti)).flatMap((e) => (e.data?.parti as string[]) || (e.data?.parte ? [e.data.parte] : []));
          return { memory: (m.data?.profile || {}) as Record<string, unknown>, events, knownPainParts: known, hasPro: !!cp.data?.pro_id };
        },
        kbSearch: async (q) => {
          if (!configured(env).cloudflare) {
            const tq = textQuery(q);
            if (!tq) return [];
            const { data } = await uc.rpc('ai_kb_text_search', { p_query: tq, p_k: 6 });
            return (data || []) as any;
          }
          const e = await embed([q], env);
          const { data } = await uc.rpc('ai_kb_search', { p_embedding: JSON.stringify(e.vectors[0]), p_k: 6 });
          return (data || []) as any;
        },
        rules: async () => {
          const { data } = await uc.from('ai_rules').select('code, kind, name, description').eq('active', true).in('kind', ['sicurezza', 'comunicazione', 'soglia']);
          return (data || []) as any;
        },
        prompt: async (task) => {
          const { data } = await db.from('ai_prompts').select('body, version, task').in('task', ['base', task]).eq('active', true);
          const base = data?.find((x) => x.task === 'base'), t = data?.find((x) => x.task === task);
          return { body: [base?.body || DEFAULT_BASE_PROMPT, t?.body || ''].filter(Boolean).join('\n\n'), version: t?.version ?? base?.version ?? null };
        },
        balance: async (u) => { const { data } = await db.from('ai_credits').select('balance_usd').eq('user_id', u).maybeSingle(); return Number(data?.balance_usd || 0); },
        byok: async (inp) => {
          const r = await fetch(`${SB}/functions/v1/ai`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'complete', system: inp.system, messages: inp.messages, json: inp.json, maxTokens: inp.maxTokens }), signal: AbortSignal.timeout(100000) });
          const j = await r.json().catch(() => ({}));
          return j.route === 'byok' && j.text ? { text: j.text, provider: j.provider || 'byok', model: j.model || 'byok' } : null;
        },
        recordDecision: async (row) => {
          const { data: cp } = await db.from('profiles').select('pro_id').eq('id', row.client_id as string).single();
          const { data, error } = await db.from('ai_decisions').insert({ ...row, pro_id: cp?.pro_id || null }).select('id').single();
          if (error) throw new Error('registro decisioni non scrivibile');
          return data.id;
        },
        logTool: async (row) => { await db.from('ai_tool_calls').insert(row); },
        logUsage: async (row) => {
          const { data: cp } = await db.from('profiles').select('pro_id').eq('id', row.client_id as string).single();
          const { data, error } = await db.from('ai_usage').insert({ ...row, pro_id: cp?.pro_id || null }).select('id').single();
          if (error) throw new Error('registro consumi non scrivibile');
          return data.id;
        },
        charge: async (u, amount, usageId) => {
          const { data, error } = await db.rpc('ai_charge', { p_user: u, p_amount: amount, p_usage: usageId, p_note: 'rispondi_domanda' });
          if (error) throw new Error(error.message);
          return Number(data);
        },
        recordEvent: async (row) => {
          const { data: cp } = await db.from('profiles').select('pro_id').eq('id', row.client_id as string).single();
          await db.from('ai_client_events').insert({ ...row, pro_id: cp?.pro_id || null, created_by: null });
        },
      };
  const since = (days: number) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const loadData = async (cid: string) => {
    const [pr, wi, pe, wd, wl, fd, fa, cp, mp, wo, sp] = await Promise.all([
      db.from('profiles').select('info').eq('id', cid).single(),
      uc.from('weigh_ins').select('day, kg').eq('client_id', cid).gte('day', since(60)).order('day', { ascending: false }).limit(30),
      uc.from('progress_entries').select('day, metrics, note').eq('client_id', cid).order('day', { ascending: false }).limit(8),
      uc.from('wearable_daily').select('day, provider, steps, sleep_min, sleep_score, hrv_ms, resting_hr, readiness, deep_min, rem_min, efficiency, bedtime_start, bedtime_end').eq('patient_id', cid).gte('day', since(14)).order('day', { ascending: false }).limit(20),
      uc.from('workout_logs').select('name, feeling, note, done_at').eq('client_id', cid).order('done_at', { ascending: false }).limit(10),
      uc.from('food_diary').select('day, kcal, p, c, f').eq('client_id', cid).gte('day', since(7)).limit(400),
      uc.from('form_assign').select('title, kind, answers, done_at').eq('client_id', cid).eq('status', 'done').order('done_at', { ascending: false }).limit(3),
      uc.from('circ_profiles').select('type, pattern, note').eq('client_id', cid).maybeSingle(),
      uc.from('meal_plans').select('plan, updated_at').eq('client_id', cid).maybeSingle(),
      uc.from('workouts').select('name, weeks, start_date, note').eq('client_id', cid).eq('archived', false).order('pos').limit(8),
      uc.from('supp_plans').select('plan').eq('client_id', cid).maybeSingle(),
    ]);
    const info = (pr.data?.info || {}) as Record<string, unknown>;
    const base = Object.fromEntries(Object.entries(info).filter(([k]) => /^cp_(eta|altezza|peso|bmr|tdee)$/.test(k)).map(([k, v]) => [k.replace('cp_', ''), v]));
    const days: Record<string, { kcal: number; p: number; c: number; f: number; voci: number }> = {};
    for (const r of (fd.data || []) as any[]) { const d = days[r.day] ||= { kcal: 0, p: 0, c: 0, f: 0, voci: 0 }; d.kcal += +r.kcal || 0; d.p += +r.p || 0; d.c += +r.c || 0; d.f += +r.f || 0; d.voci++; }
    const diario = Object.entries(days).sort((a, b) => b[0].localeCompare(a[0])).map(([day, d]) => ({ day, kcal: Math.round(d.kcal), p: Math.round(d.p), c: Math.round(d.c), f: Math.round(d.f), voci: d.voci }));
    const cut = (v: unknown, n: number) => { const t = JSON.stringify(v ?? null); return t.length > n ? t.slice(0, n) + '…' : JSON.parse(t); };
    return {
      dati_base: base, pesate: wi.data || [], progressi: pe.data || [], dispositivi_14g: wd.data || [], allenamenti_recenti: wl.data || [],
      diario_7g: diario, questionari: ((fa.data || []) as any[]).map((q) => ({ titolo: q.title, tipo: q.kind, data: q.done_at, risposte: cut(q.answers, 2500) })),
      circadiano: cp.data || null, piano_alimentare: mp.data ? cut(mp.data.plan, 6000) : null, schede_attive: wo.data || [], integrazione: sp.data ? cut(sp.data.plan, 2000) : null,
    };
  };
  const autoMorning = async (cid: string) => {
    const { data: c } = await db.from('profiles').select('pro_id').eq('id', cid).single();
    const owner = c?.pro_id || cid;
    const { data } = await db.from('ai_auto_modes').select('enabled, paused, client_id').eq('owner_id', owner).eq('action', 'messaggio_mattino');
    const row = (data || []).find((r: any) => r.client_id === cid) || (data || []).find((r: any) => r.client_id === null);
    return !!(row && row.enabled && !row.paused);
  };
  return { ...deps, loadData, autoMorning };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'solo POST' }, 405);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const uc = createClient(SB, ANON, { global: { headers: { Authorization: 'Bearer ' + token } }, auth: { persistSession: false } });
  const { data: au } = await uc.auth.getUser(token);
  const uid = au?.user?.id;
  if (!uid) return J({ error: 'non autenticato' }, 401);
  const b = await req.json().catch(() => ({}));
  const action = String(b.action || '');

  try {
    await appFallback();
    const { data: me } = await db.from('profiles').select('id, role, pro_id, is_owner, ai_free').eq('id', uid).single();
    if (!me) return J({ error: 'profilo mancante' }, 403);
    const free = !!(me.is_owner || me.ai_free);
    const { data: sub } = await db.from('ai_subscriptions').select('plan_code, ai_plans(markup, levels)').eq('user_id', uid).eq('status', 'active').maybeSingle();
    const markup = Number((sub as any)?.ai_plans?.markup || DEFAULT_MARKUP);
    const allowedLevels: string[] = free ? LEVELS : ((sub as any)?.ai_plans?.levels || ['essenziale']);

    if (action === 'stato') {
      const { data: w } = await uc.rpc('ai_my_wallet');
      const prov = configured(env);
      return J({ ok: true, portafoglio: w, gratuito: free, livelli: allowedLevels, fornitori: Object.keys(prov).filter((k) => prov[k]) });
    }

    if (action === 'listino') {
      const { routes, prices } = await catalog();
      return J({ ok: true, ricarico: markup, voci: priceList(routes, prices, markup) });
    }

    if (action === 'kb_cerca') {
      const q = String(b.query || '').trim().slice(0, 1000);
      if (!q) return J({ error: 'query vuota' }, 400);
      let r;
      if (configured(env).cloudflare) {
        const e = await embed([q], env);
        r = await uc.rpc('ai_kb_search', { p_embedding: JSON.stringify(e.vectors[0]), p_k: Math.min(+b.k || 6, 12), p_universe: b.universo || null });
      } else r = await uc.rpc('ai_kb_text_search', { p_query: textQuery(q) || q, p_k: Math.min(+b.k || 6, 12), p_universe: b.universo || null });
      const { data, error } = r;
      if (error) return J({ error: 'ricerca non riuscita' }, 500);
      return J({ ok: true, risultati: data });
    }

    if (action === 'kb_indicizza') {
      const { data: doc } = await db.from('ai_knowledge_docs').select('*').eq('id', String(b.doc_id || '')).single();
      if (!doc) return J({ error: 'documento inesistente' }, 404);
      const canEdit = doc.owner_id ? doc.owner_id === uid : !!me.is_owner;
      if (!canEdit) return J({ error: 'non autorizzato' }, 403);
      if (doc.status !== 'approvato') return J({ error: 'il documento va approvato prima di essere usato dall\'AI' }, 409);
      const chunks = chunkMarkdown(doc.body);
      if (!chunks.length) return J({ error: 'documento vuoto' }, 400);
      // senza Cloudflare nei segreti i chunk si salvano senza embedding e la ricerca diventa testuale
      const e = configured(env).cloudflare ? await embed(chunks.map((c) => c.content), env) : { vectors: [] as number[][], tokens: 0 };
      await db.from('ai_knowledge_chunks').delete().eq('doc_id', doc.id);
      const { error } = await db.from('ai_knowledge_chunks').insert(chunks.map((c, i) => ({
        doc_id: doc.id, owner_id: doc.owner_id, shared: doc.shared, universe: doc.universe, pos: c.pos, heading: c.heading,
        content: c.content, tokens: c.tokens, embedding: e.vectors[i] ? JSON.stringify(e.vectors[i]) : null })));
      if (error) return J({ error: 'salvataggio porzioni non riuscito' }, 500);
      const { prices } = await catalog();
      const p = prices['@cf/baai/bge-m3'];
      const cost = p ? costUsd(p, { in: e.tokens, out: 0 }) : 0;
      await db.from('ai_usage').insert({ payer_id: uid, feature: 'kb_indicizza', provider: 'cloudflare', model: '@cf/baai/bge-m3', tokens_in: e.tokens, cost_usd: cost, charged_usd: 0 });
      return J({ ok: true, porzioni: chunks.length, token: e.tokens, costo_usd: cost });
    }

    // Fase di prova (solo titolare): clienti di prova, conversazione, correzioni di Davide che guidano le risposte successive.
    // Nessun dato reale, niente addebiti; registra solo le chiamate in ai_tool_calls.
    if (action === 'prova_scenari') {
      if (!me.is_owner) return J({ error: 'solo il titolare' }, 403);
      return J({ ok: true, scenari: SCENARI.map(({ id, nome, descrizione }) => ({ id, nome, descrizione })) });
    }
    if (action === 'prova') {
      if (!me.is_owner) return J({ error: 'solo il titolare' }, 403);
      const sc = SCENARI.find((x) => x.id === b.scenario) || SCENARI[0];
      const level = (LEVELS.includes(b.livello) ? b.livello : 'essenziale') as Level;
      const hist = Array.isArray(b.storia) ? b.storia.filter((t: any) => t && (t.role === 'persona' || t.role === 'ai')).slice(-8) : [];
      const { data: fb } = await db.from('ai_evals').select('expected').eq('category', 'feedback').eq('active', true).order('created_at', { ascending: false }).limit(12);
      const notes = (fb || []).map((r: any) => String(r.expected?.correzione || '').trim()).filter(Boolean);
      const extra = notes.length ? 'Indicazioni di Davide dalle prove (seguile, valgono più del resto dello stile):\n' + notes.map((t) => '- ' + t.slice(0, 400)).join('\n') : '';
      // foto dei pasti: stima visiva approssimativa fatta dal modello con visione, passata come dato (citabile, ma da presentare come stima)
      const num = (v: any) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= 0 && x < 10000 ? x : null; };
      const foto = (Array.isArray(b.foto) ? b.foto : []).slice(-3).filter((f: any) => f && f.e_cibo).map((f: any) => ({
        piatto: String(f.piatto || '').slice(0, 80), kcal_stima: num(f.kcal_stima), kcal_min: num(f.kcal_min), kcal_max: num(f.kcal_max),
        proteine_g: num(f.proteine_g), carboidrati_g: num(f.carboidrati_g), grassi_g: num(f.grassi_g), affidabilita: String(f.affidabilita || 'bassa').slice(0, 10),
        alimenti: (Array.isArray(f.alimenti) ? f.alimenti : []).slice(0, 12).map((a: any) => ({ nome: String(a?.nome || '').slice(0, 80), porzione: String(a?.porzione || '').slice(0, 60), kcal: num(a?.kcal) })),
        dubbi: String(f.dubbi || '').slice(0, 300) }));
      const fotoSys = foto.length ? 'Nei dati c\'è "pasti_da_foto": stime visive approssimative fatte da una foto, non misure. Quando le usi dillo ("dalla foto stimo circa…"), dai l\'intervallo, nomina cosa non si vede (olio, condimenti, porzioni) e fai al massimo una domanda per precisare. Collega il pasto al percorso del cliente secondo il metodo, senza giudizi morali sul cibo.' : '';
      const { routes, prices } = await catalog();
      const real = buildDeps(uc, token, routes, prices);
      const deps = { ...real,
        loadContext: async () => ({ memory: { cliente_di_prova: sc.nome, ...sc.dati, ...(foto.length ? { pasti_da_foto: foto } : {}) }, events: [], knownPainParts: sc.dolori_noti, hasPro: false }),
        recordDecision: async () => 'prova', recordEvent: async () => {}, charge: async () => 0,
        logUsage: async () => 0,
        logTool: async (row: any) => { await db.from('ai_tool_calls').insert({ ...row, decision_id: null, client_id: null, tool: 'prova:' + row.tool, user_id: uid }); },
      };
      const out = await askQuestion(deps as any, { requester: { id: uid, isClient: true, free: true, markup: 1, byokActive: false }, clientId: uid,
        question: String(b.messaggio || ''), level, history: hist, extraSystem: [extra, fotoSys].filter(Boolean).join('\n\n') });
      return J({ ok: true, scenario: sc.id, indicazioni_attive: notes.length, ...out });
    }

    // Davide parla a Quasar da coach: correzione (salvata e subito attiva) o domanda sul suo modo di rispondere
    if (action === 'prova_coach') {
      if (!me.is_owner) return J({ error: 'solo il titolare' }, 403);
      const msg = String(b.messaggio || '').trim().slice(0, 2000);
      if (!msg) return J({ error: 'messaggio vuoto' }, 400);
      const sc = SCENARI.find((x) => x.id === b.scenario) || SCENARI[0];
      const level = (LEVELS.includes(b.livello) ? b.livello : 'essenziale');
      const clean = (a: any) => Array.isArray(a) ? a.filter((t: any) => t && (t.role === 'persona' || t.role === 'ai') && typeof t.text === 'string').slice(-8) : [];
      const storia = clean(b.storia), dialogo = clean(b.dialogo);
      const { data: fb } = await db.from('ai_evals').select('expected').eq('category', 'feedback').eq('active', true).order('created_at', { ascending: false }).limit(12);
      const indicazioni = (fb || []).map((r: any) => String(r.expected?.correzione || '').trim()).filter(Boolean);
      const { routes } = await catalog();
      const r = await coachTurn({ routes, env }, { messaggio: msg, scenario: sc.nome + ' (' + sc.descrizione + ')', storia, dialogo, indicazioni, level });
      await db.from('ai_tool_calls').insert({ decision_id: null, client_id: null, user_id: uid, tool: 'prova:coach', mode: 'lettura', input: { messaggio: msg }, output: r, ok: true }).then(() => {}, () => {});
      let id = null;
      if (r.tipo === 'correzione') {
        const last = [...storia].reverse();
        const ai = last.find((t: any) => t.role === 'ai'), cl = last.find((t: any) => t.role === 'persona');
        const { data: ev, error } = await db.from('ai_evals').insert({ code: 'fb-' + Date.now(), category: 'feedback', title: (sc.id + ' · ' + (cl?.text || msg)).slice(0, 120),
          input: { scenario: sc.id, livello: level, storia, messaggio: cl?.text || '', detto_da_davide: msg, fonte: b.fonte === 'voce' ? 'voce' : 'chat' },
          expected: { valutazione: 'da_correggere', correzione: r.regola, risposta_ai: ai?.text || '', modello: r.modello }, must_pass: false, active: true }).select('id').single();
        if (error) return J({ error: 'correzione non salvata' }, 500);
        id = ev.id;
      }
      return J({ ok: true, ...r, id, indicazioni_attive: indicazioni.length + (id ? 1 : 0) });
    }

    if (action === 'rispondi_domanda') {
      const level = (LEVELS.includes(b.livello) ? b.livello : 'essenziale') as Level;
      if (!allowedLevels.includes(level)) return J({ error: 'livello non incluso nel tuo piano', livelli: allowedLevels }, 403);
      const clientId = String(b.client_id || uid);
      const isClient = me.role === 'client';
      if (isClient && clientId !== uid) return J({ error: 'non autorizzato' }, 403);
      if (!isClient) {
        const { data: ok } = await uc.rpc('ai_is_pro_of', { p_client: clientId });
        if (!ok) return J({ error: 'non autorizzato' }, 403);
      }
      const { data: allowed } = await uc.rpc('ai_allowed', { p_client: clientId });
      if (!allowed) return J({ error: 'AI non attiva: servono consenso AI e salute del cliente e un piano con l\'AI', code: 'NO_AI' }, 403);
      const { data: bs } = await uc.rpc('ai_my_connection');
      const byokActive = !!(bs && (bs as any).connected && (bs as any).enabled && (bs as any).byok_ok);
      const { routes, prices } = await catalog();

      const deps = buildDeps(uc, token, routes, prices);
      const out = await askQuestion(deps, { requester: { id: uid, isClient, free, markup, byokActive }, clientId, question: String(b.domanda || ''), level });
      return J({ ok: true, ...out });
    }

    if (action === 'compito') {
      const task = String(b.compito || '') as Task;
      if (!SPECS[task]) return J({ error: 'compito sconosciuto', compiti: Object.keys(SPECS) }, 400);
      const level = (LEVELS.includes(b.livello) ? b.livello : 'essenziale') as Level;
      if (!allowedLevels.includes(level)) return J({ error: 'livello non incluso nel tuo piano', livelli: allowedLevels }, 403);
      const clientId = String(b.client_id || uid);
      const isClient = me.role === 'client';
      // il cliente (autonomo) può chiedere solo il proprio messaggio del mattino; il resto è del professionista
      if (isClient && (clientId !== uid || task !== 'messaggio_mattino')) return J({ error: 'non autorizzato' }, 403);
      if (!isClient) { const { data: ok } = await uc.rpc('ai_is_pro_of', { p_client: clientId }); if (!ok) return J({ error: 'non autorizzato' }, 403); }
      const { data: allowed } = await uc.rpc('ai_allowed', { p_client: clientId });
      if (!allowed) return J({ error: 'AI non attiva: servono consenso AI e salute del cliente e un piano con l\'AI', code: 'NO_AI' }, 403);
      const { data: bs } = await uc.rpc('ai_my_connection');
      const byokActive = !!(bs && (bs as any).connected && (bs as any).enabled && (bs as any).byok_ok);
      const { routes, prices } = await catalog();
      const out = await runTask(buildDeps(uc, token, routes, prices), { requester: { id: uid, isClient, free, markup, byokActive }, clientId, task, level, richiesta: b.richiesta });
      return J({ ok: true, ...out });
    }

    if (action === 'coda') {
      let q = uc.from('ai_decisions').select('id, client_id, action, level, status, risk, after_state, missing, sources, model, created_at, decided_at, applied_at')
        .order('created_at', { ascending: false }).limit(Math.min(+b.limite || 50, 100));
      q = q.in('status', b.stato ? [String(b.stato)] : ['proposta', 'approvata', 'bloccata']);
      if (b.client_id) q = q.eq('client_id', String(b.client_id));
      const { data, error } = await q;
      if (error) return J({ error: 'coda non leggibile' }, 500);
      return J({ ok: true, voci: data });
    }

    if (action === 'applica' || action === 'annulla') {
      const { data: d } = await uc.from('ai_decisions').select('*').eq('id', String(b.id || '')).maybeSingle();
      if (!d) return J({ error: 'decisione inesistente' }, 404);
      const isPro = d.client_id ? !!(await uc.rpc('ai_is_pro_of', { p_client: d.client_id })).data : false;
      const autonomousSelf = d.client_id === uid && !d.pro_id;
      if (!isPro && !autonomousSelf) return J({ error: 'non autorizzato' }, 403);
      if (action === 'applica') {
        if (d.status !== 'approvata') return J({ error: 'si applica solo una proposta approvata', stato: d.status }, 409);
        let before: unknown = null;
        if (d.action === 'analizza_cliente') {
          const { data: m } = await db.from('ai_client_memory').select('profile').eq('client_id', d.client_id).maybeSingle();
          before = m?.profile || {};
          const a = d.after_state || {};
          const profile = { ...(before as object), analisi: { data: new Date().toISOString().slice(0, 10), decisione: d.id, universi: a.universi || null, cede_per_primo: a.cede_per_primo || null, sao: a.sao || null, prossimi_passi: a.prossimi_passi || [] } };
          const { error } = await db.from('ai_client_memory').upsert({ client_id: d.client_id, pro_id: d.pro_id, profile, updated_by: uid, updated_at: new Date().toISOString() });
          if (error) return J({ error: 'memoria non aggiornata' }, 500);
        }
        const visible = ['rispondi_domanda', 'messaggio_mattino', 'proponi_correzione'].includes(d.action);
        const { data: up, error } = await db.from('ai_decisions').update({ status: 'applicata', applied_at: new Date().toISOString(), client_visible: visible,
          before_state: { ...(d.before_state || {}), memoria_prima: before } }).eq('id', d.id).eq('status', 'approvata').select('id, status, client_visible').single();
        if (error) return J({ error: 'non applicata' }, 500);
        await db.from('ai_tool_calls').insert({ decision_id: d.id, tool: 'applica', mode: 'scrittura', client_id: d.client_id, user_id: uid, input: { azione: d.action }, output: { visibile_al_cliente: visible } });
        return J({ ok: true, decisione: up, nota: ['genera_piano', 'aggiorna_periodizzazione'].includes(d.action) ? 'Bozza approvata: va riportata nel piano dal professionista, l\'AI non modifica i piani.' : undefined });
      }
      // annulla: stato annullata (RPC con i controlli) e ripristino della memoria se era un'analisi
      const { data: r, error } = await uc.rpc('ai_decide', { p_id: d.id, p_verdict: 'annullata', p_note: String(b.nota || '') });
      if (error) return J({ error: error.message }, 400);
      if (d.action === 'analizza_cliente' && d.before_state && 'memoria_prima' in d.before_state)
        await db.from('ai_client_memory').update({ profile: d.before_state.memoria_prima || {}, updated_by: uid, updated_at: new Date().toISOString() }).eq('client_id', d.client_id);
      await db.from('ai_decisions').update({ client_visible: false }).eq('id', d.id);
      await db.from('ai_tool_calls').insert({ decision_id: d.id, tool: 'annulla', mode: 'scrittura', client_id: d.client_id, user_id: uid, input: { azione: d.action }, output: {} });
      return J({ ok: true, decisione: r });
    }

    if (action === 'decidi') {
      const { data, error } = await uc.rpc('ai_decide', { p_id: String(b.id || ''), p_verdict: String(b.verdetto || ''), p_note: String(b.nota || '') });
      if (error) return J({ error: error.message }, 400);
      return J({ ok: true, decisione: data });
    }

    return J({ error: 'azione sconosciuta' }, 400);
  } catch (e) {
    const msg = String((e as Error).message || e);
    if (msg === 'CREDITI_INSUFFICIENTI') return J({ error: 'crediti insufficienti', code: msg, stima_usd: (e as any).stima, saldo_usd: (e as any).saldo }, 402);
    if (msg === 'AI_NON_DISPONIBILE') return J({ error: 'AI di sistema non disponibile ora: l\'app continua a funzionare', code: msg, tentativi: (e as any).attempts }, 503);
    if (msg === 'DOMANDA_VUOTA') return J({ error: 'domanda vuota' }, 400);
    if (msg.startsWith('LISTINO_MANCANTE')) return J({ error: 'prezzo del modello mancante', code: 'LISTINO' }, 500);
    console.error('coach-ai', action, msg.slice(0, 300));
    return J({ error: 'errore interno' }, 500);
  }
});
