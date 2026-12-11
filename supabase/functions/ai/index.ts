// Edge Function "ai" (verify_jwt: true): instrada le chiamate AI alla chiave personale dell'utente (BYOK).
// La chiave sta in Supabase Vault e la legge solo questa funzione (rpc ai_secret_for, service role):
// non torna mai al frontend e non finisce nei log.
// POST { action: 'test' }                       -> prova la connessione salvata dell'utente (lista modelli, esito codificato)
// POST { action: 'test_candidate', provider, model, base_url, key } -> prova prima del salvataggio: la chiave transita solo in questa richiesta, non viene salvata ne' loggata
// POST { action: 'complete', system, messages, json?, maxTokens? }
// POST { action: 'complete_for', user_id, ... } -> solo chiamate interne (service role, motore flows)
// POST { action: 'transcribe', audio, mime }    -> trascrizione con la chiave dell'utente (Gemini/OpenAI/custom)
// Esiti complete/transcribe: { route: 'byok', text, model, provider }
//                            { route: 'fallback', reason }  -> il chiamante usa l'AI dell'app se il piano la include
//                            { route: 'blocked', reason }   -> BYOK attivo ma non nel piano: niente ripiego silenzioso
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const db = createClient(URL_SB, SERVICE, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });

/* ---------- logica pura provider (testata in tools/test-ai-byok.mjs) ---------- */
type Cfg = { provider: string; model: string; base_url: string; key: string };
type Msg = { role: string; content: string };

function buildCall(cfg: Cfg, system: string, messages: Msg[], json: boolean, maxTokens: number) {
  const sys = (system || '') + (json ? '\n\nRispondi solo con JSON valido, senza testo prima o dopo.' : '');
  const msgs = messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') }));
  if (cfg.provider === 'anthropic') {
    return {
      url: 'https://api.anthropic.com/v1/messages',
      headers: { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: { model: cfg.model, max_tokens: maxTokens, ...(sys.trim() ? { system: sys } : {}), messages: msgs },
    };
  }
  if (cfg.provider === 'gemini') {
    const contents = msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`,
      headers: { 'x-goog-api-key': cfg.key, 'content-type': 'application/json' },
      body: { contents, generationConfig: { maxOutputTokens: maxTokens, temperature: 0.6, ...(json ? { responseMimeType: 'application/json' } : {}) }, ...(sys.trim() ? { systemInstruction: { parts: [{ text: sys }] } } : {}) },
    };
  }
  // openai, xai (Grok, compatibile OpenAI) e custom (compatibile OpenAI)
  const base = cfg.provider === 'custom' ? String(cfg.base_url || '').replace(/\/+$/, '') : cfg.provider === 'xai' ? 'https://api.x.ai/v1' : 'https://api.openai.com/v1';
  return {
    url: `${base}/chat/completions`,
    headers: { authorization: 'Bearer ' + cfg.key, 'content-type': 'application/json' },
    body: { model: cfg.model, max_tokens: maxTokens, temperature: 0.6, ...(json ? { response_format: { type: 'json_object' } } : {}), messages: [...(sys.trim() ? [{ role: 'system', content: sys }] : []), ...msgs] },
  };
}

function parseText(provider: string, j: any): string {
  if (!j || typeof j !== 'object') return '';
  if (provider === 'anthropic') return (Array.isArray(j.content) ? j.content : []).map((c: any) => c?.type === 'text' ? String(c.text || '') : '').join('').trim();
  if (provider === 'gemini') return String((((j.candidates || [])[0] || {}).content || {}).parts?.map((p: any) => p.text || '').join('') || '').trim();
  return String((((j.choices || [])[0] || {}).message || {}).content || '').trim();
}

function cleanError(provider: string, status: number, bodyText: string): string {
  const who = { anthropic: 'Claude (Anthropic)', openai: 'ChatGPT (OpenAI)', gemini: 'Gemini (Google)', xai: 'Grok (xAI)', custom: 'il tuo endpoint AI' }[provider] || 'il tuo provider AI';
  const b = String(bodyText || '').toLowerCase();
  if (status === 401 || status === 403 || /invalid.*(api )?key|api key not valid|incorrect api key|unauthorized|authentication/.test(b))
    return `Chiave non valida per ${who}: controllala in Aspetto → La tua AI.`;
  if (status === 429 || /quota|rate limit|insufficient_quota|resource_exhausted|billing/.test(b))
    return `Quota o limite raggiunto su ${who}: riprova più tardi o controlla il tuo account.`;
  if (status === 404 || /model.*not found|not_found|does not exist/.test(b))
    return `Modello non trovato su ${who}: controlla il nome del modello in Aspetto → La tua AI.`;
  if (status >= 500) return `${who} non risponde in questo momento: riprova tra qualche minuto.`;
  return `${who} ha rifiutato la richiesta (errore ${status || 'di rete'}): controlla chiave, modello e quota.`;
}


const PROVIDER_NAMES = { anthropic: 'Claude (Anthropic)', openai: 'ChatGPT (OpenAI)', gemini: 'Gemini (Google)', xai: 'Grok (xAI)', custom: 'il tuo endpoint AI' };
const DEFAULT_MODELS = { anthropic: 'claude-sonnet-4-5', openai: 'gpt-5-mini', gemini: 'gemini-2.5-flash', xai: 'grok-4.3', custom: '' };

function classifyError(status, bodyText) {
  const b = String(bodyText || '').toLowerCase();
  if (status === 401 || status === 403 || /invalid.*(api )?key|api key not valid|incorrect api key|unauthorized|authentication|permission_denied|api_key_invalid/.test(b)) return 'key_rejected';
  if (status === 429 || /quota|rate limit|insufficient_quota|resource_exhausted|billing/.test(b)) return 'quota';
  if (status === 404 || /model.*(not found|not_found|does not exist|not available|unsupported)|not_found.*model/.test(b)) return 'model_unavailable';
  if (!status || status >= 500) return 'unreachable';
  return 'provider_error';
}

function testErrorText(provider, code) {
  const who = PROVIDER_NAMES[provider] || 'il tuo provider AI';
  if (code === 'key_rejected') return 'Chiave rifiutata da ' + who + ': controlla di averla incollata intera e che sia attiva.';
  if (code === 'model_unavailable') return 'Modello non disponibile su ' + who + ': scegli un altro modello dall\'elenco o controlla il nome esatto.';
  if (code === 'quota') return 'Quota o limite raggiunto su ' + who + ': la chiave e\' valida, ma il provider ha rifiutato per quota/limiti.';
  if (code === 'unreachable') return who + ' irraggiungibile in questo momento: riprova tra qualche minuto.';
  return who + ' ha rifiutato la prova: controlla chiave, modello e quota.';
}

function buildModelsCall(cfg) {
  if (cfg.provider === 'anthropic') return { url: 'https://api.anthropic.com/v1/models?limit=100', headers: { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01' } };
  if (cfg.provider === 'gemini') return { url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', headers: { 'x-goog-api-key': cfg.key } };
  const base = cfg.provider === 'custom' ? String(cfg.base_url || '').replace(/\/+$/, '') : cfg.provider === 'xai' ? 'https://api.x.ai/v1' : 'https://api.openai.com/v1';
  return { url: base + '/models', headers: { authorization: 'Bearer ' + cfg.key } };
}

// true = modello presente, false = assente da una lista leggibile, null = lista non interpretabile
function modelListed(provider, j, model) {
  if (!j || typeof j !== 'object') return null;
  const m = String(model || '');
  if (provider === 'gemini') {
    if (!Array.isArray(j.models)) return null;
    return j.models.some(x => String(x?.name || '') === 'models/' + m || String(x?.name || '').endsWith('/' + m));
  }
  if (!Array.isArray(j.data)) return null;
  return j.data.some(x => String(x?.id || '') === m);
}

async function testConnection(cfg, fetchFn) {
  const f = fetchFn || fetch;
  const t0 = Date.now();
  const done = (o) => ({ provider: cfg.provider, model: cfg.model, ms: Date.now() - t0, ...o });
  let r;
  try {
    const mc = buildModelsCall(cfg);
    r = await f(mc.url, { method: 'GET', headers: mc.headers });
  } catch (e) {
    return done({ ok: false, code: 'unreachable', error: testErrorText(cfg.provider, 'unreachable') });
  }
  const raw = await r.text().catch(() => '');
  let j = {}; try { j = JSON.parse(raw); } catch (_) { /* corpo non JSON */ }
  if (r.ok) {
    const listed = modelListed(cfg.provider, j, cfg.model);
    if (listed === true) return done({ ok: true, via: 'models' });
    if (listed === false) return done({ ok: false, code: 'model_unavailable', error: testErrorText(cfg.provider, 'model_unavailable') });
    // lista non interpretabile: si passa al completamento minimo sotto
  } else if (!(cfg.provider === 'custom' && (r.status === 404 || r.status === 405))) {
    const code = classifyError(r.status, raw);
    return done({ ok: false, code, error: testErrorText(cfg.provider, code) });
  }
  // completamento minimo (endpoint custom senza /models, o lista non interpretabile)
  try {
    const c = buildCall(cfg, '', [{ role: 'user', content: 'Rispondi solo: ok' }], false, 20);
    const r2 = await f(c.url, { method: 'POST', headers: c.headers, body: JSON.stringify(c.body) });
    const raw2 = await r2.text().catch(() => '');
    if (!r2.ok) { const code = classifyError(r2.status, raw2); return done({ ok: false, code, error: testErrorText(cfg.provider, code) }); }
    let j2 = {}; try { j2 = JSON.parse(raw2); } catch (_) { /* noop */ }
    if (!parseText(cfg.provider, j2)) return done({ ok: false, code: 'provider_error', error: testErrorText(cfg.provider, 'provider_error') });
    return done({ ok: true, via: 'completion' });
  } catch (e) {
    return done({ ok: false, code: 'unreachable', error: testErrorText(cfg.provider, 'unreachable') });
  }
}

function candidateCfg(b, sec) {
  const provider = String(b.provider || '');
  if (!['anthropic', 'openai', 'gemini', 'xai', 'custom'].includes(provider)) return { error: 'Provider non valido' };
  let model = String(b.model || '').trim().slice(0, 120) || DEFAULT_MODELS[provider] || '';
  if (!model) return { error: 'Indica il modello da usare' };
  let base_url = '';
  if (provider === 'custom') {
    base_url = String(b.base_url || '').trim().replace(/\/+$/, '');
    if (!/^https:\/\/[A-Za-z0-9.-]+(:[0-9]+)?(\/.*)?$/.test(base_url)) return { error: 'URL base non valida: serve un indirizzo https' };
  }
  let key = String(b.key || '').trim();
  if (!key && sec && sec.connected && sec.provider === provider && sec.key) key = sec.key;
  if (!key) return { error: 'Inserisci la chiave API da provare' };
  if (key.length < 8 || key.length > 512) return { error: 'Chiave API non valida' };
  return { cfg: { provider, model, base_url, key } };
}

function routeDecision(sec: any): 'byok' | 'fallback' | 'blocked' {
  if (!sec || !sec.connected || !sec.key) return 'fallback';
  if (!sec.enabled) return 'fallback';
  if (!sec.byok_ok) return 'blocked';
  return 'byok';
}
/* ---------- fine logica pura ---------- */

async function secretFor(uid: string) {
  const { data, error } = await db.rpc('ai_secret_for', { p_user: uid });
  if (error) throw new Error('configurazione AI non disponibile');
  return data || {};
}

async function callProvider(cfg: Cfg, system: string, messages: Msg[], json: boolean, maxTokens: number) {
  const c = buildCall(cfg, system, messages, json, maxTokens);
  const t0 = Date.now();
  let r: Response;
  try {
    r = await fetch(c.url, { method: 'POST', signal: AbortSignal.timeout(maxTokens > 4000 ? 100000 : 60000), headers: c.headers, body: JSON.stringify(c.body) });
  } catch (e) {
    throw new Error(cleanError(cfg.provider, 0, String((e as Error)?.message || e)));
  }
  const raw = await r.text().catch(() => '');
  let j: any = {}; try { j = JSON.parse(raw); } catch (_) { /* corpo non JSON */ }
  if (!r.ok) throw new Error(cleanError(cfg.provider, r.status, raw));
  const text = parseText(cfg.provider, j);
  if (!text) throw new Error(cleanError(cfg.provider, 502, 'risposta vuota'));
  return { text, ms: Date.now() - t0 };
}

const ASK_TRANSCRIBE = 'Trascrivi parola per parola questo messaggio vocale (di solito in italiano). Rispondi solo con il testo trascritto, con punteggiatura normale, senza commenti. Se non si sente niente rispondi esattamente: [audio non comprensibile]';
async function transcribeWith(cfg: Cfg, audioB64: string, mime: string) {
  if (cfg.provider === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(60000), headers: { 'x-goog-api-key': cfg.key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ASK_TRANSCRIBE }, { inline_data: { mime_type: mime, data: audioB64 } }] }], generationConfig: { maxOutputTokens: 2048 } }),
    });
    const raw = await r.text().catch(() => ''); let j: any = {}; try { j = JSON.parse(raw); } catch (_) { /* noop */ }
    if (!r.ok) throw new Error(cleanError('gemini', r.status, raw));
    const text = parseText('gemini', j); if (!text) throw new Error(cleanError('gemini', 502, ''));
    return text;
  }
  if (cfg.provider === 'openai' || cfg.provider === 'custom') {
    const base = cfg.provider === 'custom' ? String(cfg.base_url || '').replace(/\/+$/, '') : 'https://api.openai.com/v1';
    const bin = Uint8Array.from(atob(audioB64), ch => ch.charCodeAt(0));
    const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /mpeg|mp3/.test(mime) ? 'mp3' : /wav/.test(mime) ? 'wav' : 'webm';
    const fd = new FormData();
    fd.append('file', new Blob([bin], { type: mime }), 'vocale.' + ext);
    fd.append('model', cfg.provider === 'custom' ? 'whisper-1' : 'whisper-1');
    fd.append('language', 'it');
    const r = await fetch(`${base}/audio/transcriptions`, { method: 'POST', signal: AbortSignal.timeout(60000), headers: { authorization: 'Bearer ' + cfg.key }, body: fd });
    const raw = await r.text().catch(() => ''); let j: any = {}; try { j = JSON.parse(raw); } catch (_) { /* noop */ }
    if (!r.ok) throw new Error(cleanError(cfg.provider, r.status, raw));
    const text = String(j?.text || '').trim(); if (!text) throw new Error(cleanError(cfg.provider, 502, ''));
    return text;
  }
  throw new Error('La trascrizione vocale non è disponibile con ' + (cfg.provider === 'xai' ? 'Grok (xAI)' : 'Claude (Anthropic)') + ': usa l\'AI dell\'app o collega Gemini/ChatGPT.');
}

function jwtRole(token: string): string {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))?.role || ''; } catch (_) { return ''; }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'usa POST' }, 405);
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return J({ error: 'accesso richiesto' }, 401);
  let b: any = {}; try { b = await req.json(); } catch (_) { /* corpo vuoto */ }
  const internal = jwtRole(token) === 'service_role';
  let uid = '';
  if (internal) {
    uid = String(b.user_id || '');
    if (!uid) return J({ error: 'user_id richiesto' }, 400);
  } else {
    const uc = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + token } }, auth: { persistSession: false } });
    const { data: u } = await uc.auth.getUser();
    uid = u?.user?.id || '';
    if (!uid) return J({ error: 'accesso richiesto' }, 401);
  }
  const action = String(b.action || 'complete');
  let sec: any;
  try { sec = await secretFor(uid); } catch (e) { return J({ error: String((e as Error).message || e) }, 502); }

  if (action === 'test' || action === 'test_candidate') {
    if (!sec.byok_ok) return J({ ok: false, code: 'not_included', error: 'Collegare la tua AI non è incluso nel tuo piano: attiva l\'add-on o passa a un piano che lo include.' });
    if (action === 'test_candidate') {
      const cand = candidateCfg(b, sec);
      if (cand.error) return J({ ok: false, code: 'invalid', error: cand.error });
      const r = await testConnection(cand.cfg);
      return J({ ...r, candidate: true });
    }
    if (!sec.connected || !sec.key) return J({ ok: false, code: 'not_connected', error: 'Nessuna AI collegata: salva prima provider e chiave, oppure prova la chiave prima di salvarla.' });
    const r = await testConnection(sec as Cfg);
    return J(r);
  }

  const route = routeDecision(sec);
  if (route === 'blocked') return J({ route, reason: 'La tua AI è collegata ma la funzione non è più inclusa nel tuo piano: riattiva l\'add-on o passa a un piano che la include.' });
  if (route === 'fallback') return J({ route, reason: sec.connected ? 'byok_off' : 'byok_none', app_ai_ok: !!sec.app_ai_ok });

  try {
    if (action === 'transcribe') {
      const text = await transcribeWith(sec as Cfg, String(b.audio || ''), String(b.mime || 'audio/webm'));
      return J({ route: 'byok', text, provider: sec.provider, model: sec.model });
    }
    const messages: Msg[] = (Array.isArray(b.messages) ? b.messages : []).slice(-30).map((m: any) => ({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: String(m?.content || '').slice(0, 24000) }));
    if (!messages.length) return J({ error: 'nessun messaggio' }, 400);
    const r = await callProvider(sec as Cfg, String(b.system || '').slice(0, 30000), messages, !!b.json, Math.min(Math.max(+b.maxTokens || 1200, 16), 8192));
    return J({ route: 'byok', text: r.text, provider: sec.provider, model: sec.model, ms: r.ms });
  } catch (e) {
    // errore del provider dell'utente: ripiego sull'AI dell'app solo se il piano la include (decide il chiamante)
    return J({ route: 'fallback', reason: 'byok_error', byok_error: String((e as Error).message || e), app_ai_ok: !!sec.app_ai_ok });
  }
});
