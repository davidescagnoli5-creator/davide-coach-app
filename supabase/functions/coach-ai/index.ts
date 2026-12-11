// Edge Function "coach-ai" (verify_jwt: true) · Salute 360 AI, Fase 1.
// Azioni (POST JSON { action, ... }):
//   stato            -> saldo, consumi del mese, fornitori configurati, livelli
//   listino          -> prezzo stimato per azione tipica e livello (costo reale × ricarico)
//   kb_cerca         { query }                     -> ricerca nel metodo con i permessi dell'utente (RLS)
//   kb_indicizza     { doc_id }                    -> divide e indicizza un documento APPROVATO (proprietario o amministratore)
//   rispondi_domanda { client_id?, domanda, livello? } -> risposta sul percorso: sicurezza, metodo, modello, controllo, registro
//   decidi           { id, verdetto, nota? }       -> approva / scarta / annulla (RPC ai_decide)
// I dati del cliente si leggono SEMPRE con il token dell'utente (RLS); il service role serve solo per registro, consumi e crediti.
// Se l'AI di sistema non è disponibile l'app continua a funzionare: questa funzione risponde con un errore chiaro e nient'altro.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { askQuestion, priceList, DEFAULT_BASE_PROMPT, type Deps, type Level } from './lib/pipeline.ts';
import { configured, embed } from './lib/providers.ts';
import { chunkMarkdown } from './lib/chunk.ts';
import { costUsd, type Price } from './lib/cost.ts';
import type { Route } from './lib/router.ts';

const env = Deno.env.toObject();
const SB = env.SUPABASE_URL!, SERVICE = env.SUPABASE_SERVICE_ROLE_KEY!, ANON = env.SUPABASE_ANON_KEY!;
const db = createClient(SB, SERVICE, { auth: { persistSession: false } });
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
      const e = await embed([q], env);
      const { data, error } = await uc.rpc('ai_kb_search', { p_embedding: JSON.stringify(e.vectors[0]), p_k: Math.min(+b.k || 6, 12), p_universe: b.universo || null });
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
      const e = await embed(chunks.map((c) => c.content), env);
      await db.from('ai_knowledge_chunks').delete().eq('doc_id', doc.id);
      const { error } = await db.from('ai_knowledge_chunks').insert(chunks.map((c, i) => ({
        doc_id: doc.id, owner_id: doc.owner_id, shared: doc.shared, universe: doc.universe, pos: c.pos, heading: c.heading,
        content: c.content, tokens: c.tokens, embedding: JSON.stringify(e.vectors[i]) })));
      if (error) return J({ error: 'salvataggio porzioni non riuscito' }, 500);
      const { prices } = await catalog();
      const p = prices['@cf/baai/bge-m3'];
      const cost = p ? costUsd(p, { in: e.tokens, out: 0 }) : 0;
      await db.from('ai_usage').insert({ payer_id: uid, feature: 'kb_indicizza', provider: 'cloudflare', model: '@cf/baai/bge-m3', tokens_in: e.tokens, cost_usd: cost, charged_usd: 0 });
      return J({ ok: true, porzioni: chunks.length, token: e.tokens, costo_usd: cost });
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
          if (!configured(env).cloudflare) return [];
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
      const out = await askQuestion(deps, { requester: { id: uid, isClient, free, markup, byokActive }, clientId, question: String(b.domanda || ''), level });
      return J({ ok: true, ...out });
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
    console.error('coach-ai', action, msg.slice(0, 300));
    return J({ error: 'errore interno' }, 500);
  }
});
