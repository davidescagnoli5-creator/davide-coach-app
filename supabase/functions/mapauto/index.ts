// Edge Function "mapauto" (verify_jwt: false): aggiornamento automatico della mappa strategica (step 43, 13/12).
// pg_cron ogni 15 minuti -> public.map_auto_tick() -> pg_net POST { run_id } con header x-flows-key -> qui.
// Un giro = un cliente: legge le regole del coach (map_auto_update), la mappa (maps) e i dati aggiornati,
// chiede all'AI collegata del coach (suo account e suoi costi) la mappa aggiornata con struttura identica,
// poi la lascia come proposta (map_auto_runs.status 'proposed') o la applica salvando le versioni (modo 'apply').
// Owner e account con AI regalata: solo AI gratuita (openrouter/free se collegato, altrimenti AI gratuita dell'app).
// Logica provider e mappa copiata dalla funzione "ai" (stessi controlli); la chiave sta in Vault (rpc ai_secret_for).
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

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
  // openai, xai (Grok), openrouter e custom (tutti compatibili OpenAI)
  const base = cfg.provider === 'custom' ? String(cfg.base_url || '').replace(/\/+$/, '') : cfg.provider === 'xai' ? 'https://api.x.ai/v1' : cfg.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : 'https://api.openai.com/v1';
  const extra = cfg.provider === 'openrouter' ? { 'HTTP-Referer': 'https://app-salute-davide.vercel.app', 'X-Title': 'Davide Coach' } : {};
  return {
    url: `${base}/chat/completions`,
    headers: { authorization: 'Bearer ' + cfg.key, 'content-type': 'application/json', ...extra },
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
  const who = { anthropic: 'Claude (Anthropic)', openai: 'ChatGPT (OpenAI)', gemini: 'Gemini (Google)', xai: 'Grok (xAI)', openrouter: 'OpenRouter', custom: 'il tuo endpoint AI' }[provider] || 'il tuo provider AI';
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


const OR_FREE = 'openrouter/free';
function orNoCredit(status: number, raw: string) { return status === 402 || /insufficient (credits|balance)|more credits|requires more credits|payment required/i.test(String(raw || '')); }

async function secretFor(uid: string) {
  const { data, error } = await db.rpc('ai_secret_for', { p_user: uid });
  if (error) { console.error('ai_secret_for', error.code || '', error.message || ''); throw new Error('configurazione AI non disponibile'); }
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
  if (!r.ok && cfg.provider === 'openrouter' && cfg.model !== OR_FREE && orNoCredit(r.status, raw)) {
    console.log('openrouter senza crediti: uso il router gratuito', cfg.model);
    return await callProvider({ ...cfg, model: OR_FREE }, system, messages, json, maxTokens);
  }
  if (!r.ok && cfg.provider === 'openrouter' && cfg.model === OR_FREE && r.status === 429) throw new Error('Hai usato le richieste gratuite di oggi su OpenRouter (50 al giorno): riprova domani, oppure aggiungi crediti al tuo account OpenRouter o collega lì la chiave del tuo provider.');
  if (!r.ok) throw new Error(cleanError(cfg.provider, r.status, raw));
  const text = parseText(cfg.provider, j);
  if (!text) throw new Error(cleanError(cfg.provider, 502, 'risposta vuota'));
  return { text, ms: Date.now() - t0 };
}

/* ---------- Mappa strategica AI (patch AF): contesto server, struttura vincolante ---------- */
const MAP_FRK = ['all', 'ali', 'int', 'vita'];
const MAP_SEK = ['ob', 'st', 'co', 'pr'];
function mapValidate(ai: any, structure: any[]): { ok: boolean; errs: string[]; candidate?: any } {
  const errs: string[] = [];
  const list = ai && Array.isArray(ai.phases) ? ai.phases : null;
  if (!list) return { ok: false, errs: ['Risposta AI senza elenco fasi.'] };
  if (list.length !== structure.length) errs.push(`L'AI ha proposto ${list.length} fasi, la struttura ne prevede ${structure.length}.`);
  const n = Math.min(list.length, structure.length);
  for (let i = 0; i < n; i++) {
    if (String(list[i].name || '').trim().toLowerCase() !== String(structure[i].name || '').trim().toLowerCase())
      errs.push(`Fase ${i + 1}: l'AI propone "${list[i].name || ''}", la struttura prevede "${structure[i].name}".`);
    if (Math.round(+list[i].weeks || 0) !== Math.round(+structure[i].weeks || 0))
      errs.push(`Fase ${i + 1}: l'AI propone ${list[i].weeks} settimane, la struttura prevede ${structure[i].weeks}.`);
  }
  if (errs.length) return { ok: false, errs };
  const phases = list.map((ap: any, i: number) => {
    const fr: any = {}, lab: any = {};
    for (const f of MAP_FRK) {
      fr[f] = {};
      for (const s of MAP_SEK) fr[f][s] = String((ap.fr && ap.fr[f] && ap.fr[f][s]) || '').trim().slice(0, 2000);
      lab[f] = String((ap.lab && ap.lab[f]) || '').trim().slice(0, 80);
    }
    return { name: String(structure[i].name), weeks: Math.round(+structure[i].weeks), notes: String(ap.notes || '').slice(0, 600), lab, fr };
  });
  return { ok: true, errs: [], candidate: { summary: String(ai.summary || '').slice(0, 1200), phases } };
}
async function mapContext(clientId: string): Promise<{ text: string; sources: string[]; missing: string[] }> {
  const sources: string[] = [], missing: string[] = [], lines: string[] = [];
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [prof, hd, fa, wl, goals, circ] = await Promise.all([
    db.from('profiles').select('name,info').eq('id', clientId).maybeSingle(),
    db.from('health_days').select('day,data').eq('client_id', clientId).gte('day', since).order('day', { ascending: false }).limit(90),
    db.from('form_assign').select('kind,status,answers,done_at').eq('client_id', clientId).order('created_at', { ascending: false }).limit(8),
    db.from('workout_logs').select('done_at').eq('client_id', clientId).gte('done_at', new Date(Date.now() - 28 * 864e5).toISOString()).limit(200),
    db.from('client_goals').select('title,target,done_at').eq('client_id', clientId),
    db.from('circ_profiles').select('auto').eq('client_id', clientId).maybeSingle(),
  ]);
  const info = (prof.data && (prof.data as any).info) || {};
  const H = (hd.data || []) as any[];
  const avg = (ks: string[]) => { const v = H.map(d => { for (const k of ks) { const x = +(d.data || {})[k]; if (x > 0) return x; } return NaN; }).filter(x => x > 0); return v.length >= 3 ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const wH = H.find(d => +(d.data || {}).weight > 30), fH = H.find(d => +(d.data || {}).fat > 2);
  if (wH) { lines.push(`- Peso: ${(+wH.data.weight).toFixed(1)} kg (fonte: bilancia/dispositivo ${wH.day})`); sources.push('peso'); } else if (+info.cp_peso > 30) { lines.push(`- Peso: ${info.cp_peso} kg (fonte: profilo)`); sources.push('peso'); } else missing.push('peso');
  if (fH) { lines.push(`- Massa grassa: ${(+fH.data.fat).toFixed(1)}% (fonte: bilancia ${fH.day})`); sources.push('massa grassa'); } else missing.push('massa grassa');
  const sl = avg(['sleepMin']); if (sl) { lines.push(`- Sonno medio 30 gg: ${(sl / 60).toFixed(1)} ore (fonte: dispositivo)`); sources.push('sonno'); } else missing.push('sonno');
  const rd = avg(['readiness', 'readiness_score']); if (rd) { lines.push(`- Readiness media 30 gg: ${rd}/100 (fonte: dispositivo)`); sources.push('readiness'); }
  const hv = avg(['hrv', 'hrv_ms']); if (hv) { lines.push(`- HRV media 30 gg: ${hv} ms (fonte: dispositivo)`); sources.push('HRV'); }
  const st = avg(['steps']); if (st) { lines.push(`- Passi medi 30 gg: ${st} (fonte: dispositivo)`); sources.push('passi'); } else missing.push('passi');
  if ((circ.data as any)?.auto) { lines.push(`- Ritmo circadiano: ${JSON.stringify((circ.data as any).auto).slice(0, 220)} (fonte: calcolo in app)`); sources.push('ritmo circadiano'); } else missing.push('ritmo circadiano');
  const F = (fa.data || []) as any[];
  if (F.some(f => f.answers)) { lines.push(`- Questionari: ${F.filter(f => f.answers).length} compilati (fonte: questionari in app)`); sources.push('questionari'); } else missing.push('questionari');
  if ((wl.data || []).length) { lines.push(`- Aderenza allenamento 28 gg: ${(wl.data || []).length} sedute registrate (fonte: registrazioni)`); sources.push('aderenza allenamento'); } else missing.push('aderenza allenamento');
  const g = ((goals.data || []) as any[]).filter(x => !x.done_at).map(x => x.title).join('; ');
  if (g) { lines.push(`- Obiettivi: ${g.slice(0, 200)} (fonte: scheda cliente)`); sources.push('obiettivi'); } else missing.push('obiettivi');
  // sorgenti esterne: presenti solo se collegate (tabelle triangolazione; assenza tabella = non collegate)
  try {
    const cn = await db.from('ai_source_connections').select('source,status').eq('status', 'connected');
    const ok = ((cn.data || []) as any[]).map(x => x.source);
    for (const s of ['crm_squad', 'gemini_notes', 'whatsapp']) if (!ok.includes(s)) missing.push(s === 'crm_squad' ? 'CRM SQUAD (non collegato)' : s === 'gemini_notes' ? 'note consulenze Gemini (non collegate)' : 'WhatsApp (non collegato)');
  } catch (_) { missing.push('CRM SQUAD (non collegato)', 'note consulenze Gemini (non collegate)', 'WhatsApp (non collegato)'); }
  return { text: lines.join('\n') + '\nCampi mancanti (non inventarli): ' + (missing.join(', ') || 'nessuno') + '.', sources, missing };
}
async function mapAction(cfg: Cfg, uid: string, b: any, action: string, opt: { call?: (system: string, user: string) => Promise<{ text: string; ms: number }>; trigger?: string } = {}) {
  const clientId = String(b.client_id || '');
  if (!clientId) return { route: 'blocked', reason: 'Cliente non indicato.' };
  const { data: me } = await db.from('profiles').select('role').eq('id', uid).maybeSingle();
  if (!me || (me as any).role !== 'pro') return { route: 'blocked', reason: 'Solo il professionista può generare la mappa.' };
  const { data: cli } = await db.from('profiles').select('pro_id').eq('id', clientId).maybeSingle();
  if (!cli || (cli as any).pro_id !== uid) return { route: 'blocked', reason: 'Questo cliente non è collegato al tuo account.' };
  const ctx = await mapContext(clientId);
  const structure = (Array.isArray(b.structure) ? b.structure : []).slice(0, 12).map((p: any) => ({ name: String(p.name || '').slice(0, 80), weeks: Math.max(1, Math.min(52, Math.round(+p.weeks || 1))), notes: String(p.notes || '').slice(0, 300) }));
  let system = '', user = '';
  if (action === 'map') {
    if (!structure.length || structure.some(p => !p.name)) return { route: 'blocked', reason: 'Struttura fasi incompleta.' };
    system = 'Sei l\'assistente strategico di un coach professionista. Costruisci i contenuti di una mappa strategica in italiano, concreta e prudente: niente diagnosi, niente promesse di risultato; con dolore o segnali di allarme indica un professionista sanitario. Rispondi SOLO con JSON valido nel formato richiesto.';
    user = 'STRUTTURA FASI VINCOLANTE (stesso numero, stessi nomi, stesse durate, stesso ordine):\n' + structure.map((p, i) => `${i + 1}. "${p.name}" - ${p.weeks} settimane${p.notes ? ' - indicazioni del coach: ' + p.notes : ''}`).join('\n')
      + '\n\nDATI DEL CLIENTE (con fonti):\n' + ctx.text
      + '\n\nINFORMAZIONI SPECIFICHE SULLA PERSONA:\n' + String(b.person_info || '-').slice(0, 1500)
      + '\n\nINDICAZIONI PER L\'AI:\n' + String(b.free_prompt || '-').slice(0, 1500)
      + '\n\nFORMATO JSON: {"summary":"3-5 frasi","phases":[{"name":"identico alla struttura","weeks":numero identico,"notes":"breve","lab":{"all":"","ali":"","int":"","vita":""},"fr":{"all":{"ob":"","st":"","co":"","pr":""},"ali":{},"int":{},"vita":{}}}]}. Ogni testo fr: 2-4 frasi operative coerenti con dati e indicazioni.';
  } else {
    const cur = (b.current && Array.isArray(b.current.phases)) ? b.current.phases : [];
    if (!cur.length) return { route: 'blocked', reason: 'Nessuna mappa attuale da modificare.' };
    system = 'Sei l\'assistente strategico di un coach professionista. Modifichi una mappa strategica secondo la richiesta del coach, in italiano. Niente diagnosi ne promesse. Rispondi SOLO con JSON valido: la mappa completa aggiornata (summary + phases con name/weeks/lab/fr).';
    user = 'MAPPA ATTUALE (JSON):\n' + JSON.stringify({ phases: cur }).slice(0, 14000) + '\n\nDATI AGGIORNATI:\n' + ctx.text + '\n\nRICHIESTA DEL COACH:\n' + String(b.instruction || '').slice(0, 1500);
  }
  const r = opt.call ? await opt.call(system, user) : await callProvider(cfg, system, [{ role: 'user', content: user }], true, 6000);
  let ai: any = {}; try { ai = JSON.parse(stripFence(r.text)); } catch (_) { return { route: 'fallback', reason: 'byok_error', byok_error: 'La AI non ha restituito un JSON valido: riprova.' }; }
  const struct = action === 'map' ? structure : (Array.isArray(ai.phases) ? ai.phases.map((p: any) => ({ name: String(p.name || ''), weeks: Math.round(+p.weeks || 0) })) : []);
  const v = mapValidate(ai, struct);
  if (!v.ok) return { route: 'rejected', reason: 'Proposta AI rifiutata: ' + v.errs[0] + ' Nessuna mappa salvata.', errs: v.errs, sources: ctx.sources, missing: ctx.missing };
  try { await db.from('ai_triangulation_runs').insert({ pro_id: uid, client_id: clientId, trigger_kind: opt.trigger || 'manual', sources_used: ctx.sources, provider: cfg.provider, model: cfg.model, status: 'completed', summary: String(v.candidate.summary || '').slice(0, 500) }); } catch (_) { /* registro opzionale finche la tabella non e attiva */ }
  return { route: 'byok', candidate: v.candidate, sources: ctx.sources, missing: ctx.missing, provider: cfg.provider, model: cfg.model, ms: r.ms };
}

/* ---------- Aggiornamento automatico della mappa (step 43): giro lato server per un cliente ----------
   Chiamato solo dal motore (pg_net con x-flows-key) con run_id. Usa l'AI collegata del coach (suo account);
   l'owner usa solo AI gratuita (router gratuito OpenRouter se collegato, altrimenti AI dell'app su Vercel).
   Modo 'propose': la proposta resta in map_auto_runs e il coach la applica dall'anteprima.
   Modo 'apply': salva la versione prima, aggiorna maps.data (mai i testi scritti a mano dal coach), salva la versione dopo. */
function stripFence(t: string) { return String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''); }
const TRIG_TXT: Record<string, string> = { daily: 'giro giornaliero', custom: 'giorno scelto dal coach', weekly: 'giro settimanale', biweekly: 'giro ogni 2 settimane', monthly: 'giro mensile', manual: 'prova avviata dal coach', 'event:checkin': 'il cliente ha compilato un check-in', 'event:progress': 'nuovi progressi o misure del cliente', 'event:workout_gap': 'nessun allenamento registrato negli ultimi 7 giorni', 'event:recovery_drop': 'calo del recupero (readiness) negli ultimi 3 giorni' };
// testo effettivo mostrato in app: le modifiche a mano del coach (data.ed["fase.fronte.sezione"]) vincono sul testo generato
function mapEffective(data: any) {
  const ed = (data && data.ed) || {};
  return ((data && data.phases) || []).map((p: any, i: number) => {
    const fr: any = {};
    for (const f of MAP_FRK) { fr[f] = {}; for (const s of MAP_SEK) { const k = `${i}.${f}.${s}`; fr[f][s] = String(ed[k] ?? ((p.fr && p.fr[f] && p.fr[f][s]) || '')); } }
    return { name: String(p.name || ''), weeks: Math.max(1, Math.round((+p.w1 || 0) - (+p.w0 || 0)) || 1), lab: p.lab || {}, fr };
  });
}
// unisce la proposta alla mappa salvata: stessi nomi e durate, cambia solo i testi; salta i campi scritti a mano dal coach
function mapMerge(data: any, cand: any): { ok: boolean; data?: any; changes: number; kept: number; why?: string } {
  const P = (data && data.phases) || [], C = (cand && cand.phases) || [];
  if (P.length !== C.length) return { ok: false, changes: 0, kept: 0, why: 'cambia il numero di fasi' };
  for (let i = 0; i < P.length; i++) {
    if (String(P[i].name || '').trim().toLowerCase() !== String(C[i].name || '').trim().toLowerCase()) return { ok: false, changes: 0, kept: 0, why: 'cambia il nome di una fase' };
    if (Math.round((+P[i].w1 || 0) - (+P[i].w0 || 0)) !== Math.round(+C[i].weeks || 0)) return { ok: false, changes: 0, kept: 0, why: 'cambia la durata di una fase' };
  }
  const out = JSON.parse(JSON.stringify(data)); const ed = out.ed || {}; let changes = 0, kept = 0;
  out.phases.forEach((p: any, i: number) => {
    p.fr = p.fr || {}; p.lab = p.lab || {};
    for (const f of MAP_FRK) {
      p.fr[f] = p.fr[f] || {};
      for (const s of MAP_SEK) {
        const v = String((C[i].fr && C[i].fr[f] && C[i].fr[f][s]) || '').trim(); if (!v) continue;
        const k = `${i}.${f}.${s}`;
        if (ed[k] != null) { if (String(ed[k]).trim() !== v) kept++; continue; }
        if (String(p.fr[f][s] || '').trim() !== v) { p.fr[f][s] = v; changes++; }
      }
      const lb = String((C[i].lab && C[i].lab[f]) || '').trim(); if (lb && lb !== p.lab[f]) p.lab[f] = lb;
    }
  });
  if (cand.summary) out.aiSummary = String(cand.summary).slice(0, 1200);
  return { ok: true, data: out, changes, kept };
}
function countChanges(data: any, cand: any) {
  const E = mapEffective(data), C = (cand && cand.phases) || []; let n = Math.abs(E.length - C.length);
  for (let i = 0; i < Math.min(E.length, C.length); i++) {
    if (E[i].name.trim().toLowerCase() !== String(C[i].name || '').trim().toLowerCase() || E[i].weeks !== Math.round(+C[i].weeks || 0)) n++;
    for (const f of MAP_FRK) for (const s of MAP_SEK) { const v = String((C[i].fr && C[i].fr[f] && C[i].fr[f][s]) || '').trim(); if (v && v !== E[i].fr[f][s].trim()) n++; }
  }
  return n;
}
async function isOwnerAcc(uid: string) {
  // owner o account con AI regalata (stessa regola di "free" in ai_my_connection): solo AI gratuita
  const { data } = await db.from('profiles').select('is_owner,ai_free').eq('id', uid).maybeSingle();
  return !!(data && ((data as any).is_owner || (data as any).ai_free));
}
async function pcfg(k: string) { const { data } = await db.from('push_cfg').select('v').eq('k', k).maybeSingle(); return String((data as any)?.v || ''); }
// AI gratuita dell'app (Cloudflare Workers AI, piano gratuito) tramite /api/coach su Vercel con la chiave condivisa dei motori
async function appFreeCall(system: string, user: string) {
  const key = await pcfg('flows_ai_key'), url = (await pcfg('flows_ai_url')) || 'https://app-salute-davide.vercel.app/api/coach';
  if (!key) throw new Error('AI gratuita dell\'app non configurata');
  const t0 = Date.now();
  const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(110000), headers: { 'content-type': 'application/json', 'x-flows-ai': key }, body: JSON.stringify({ system, user, maxTokens: 6000, json: true, big: true }) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.text) throw new Error('AI gratuita: ' + String(j.error || r.status).slice(0, 160));
  return { text: String(j.text), ms: Date.now() - t0, model: String(j.model || 'gemma') };
}
async function mapAutoRun(runId: string) {
  const fin = async (patch: any) => { await db.from('map_auto_runs').update({ ...patch, finished_at: new Date().toISOString() }).eq('id', runId); return { ok: true, run_id: runId, ...patch }; };
  const { data: run } = await db.from('map_auto_runs').select('*').eq('id', runId).maybeSingle();
  if (!run) return { ok: false, error: 'giro non trovato' };
  if ((run as any).status !== 'queued') return { ok: false, error: 'giro già eseguito' };
  await db.from('map_auto_runs').update({ status: 'running' }).eq('id', runId);
  const pro = (run as any).pro_id, client = (run as any).client_id, trig = String((run as any).trigger || 'schedule');
  const [{ data: rows }, { data: mp }] = await Promise.all([
    db.from('map_auto_update').select('*').eq('pro_id', pro).or(`client_id.is.null,client_id.eq.${client}`),
    db.from('maps').select('data,pro_id').eq('client_id', client).maybeSingle(),
  ]);
  const co = ((rows || []) as any[]).find(x => !x.client_id) || {}, cl = ((rows || []) as any[]).find(x => x.client_id === client) || {};
  const st: any = { ...co, ...cl };
  const mode = st.mode === 'apply' ? 'apply' : 'propose';
  const data = (mp as any)?.data;
  if (!data || !Array.isArray(data.phases) || !data.phases.length) return await fin({ status: 'skipped', error: 'Questo cliente non ha ancora una mappa salvata.' });
  if ((mp as any).pro_id !== pro) return await fin({ status: 'skipped', error: 'La mappa appartiene a un altro professionista.' });
  // quale AI: sempre quella del coach; owner solo gratuita
  const owner = await isOwnerAcc(pro);
  let sec: any = {}; try { sec = await secretFor(pro); } catch (_) { sec = {}; }
  const byok = sec.connected && sec.key && sec.enabled && (sec.byok_ok || owner);
  let cfg: Cfg | null = null, call: ((s: string, u: string) => Promise<{ text: string; ms: number }>) | undefined, provider = '', model = '';
  if (byok && sec.provider === 'openrouter' && (owner || st.model_pref === 'free')) { cfg = { ...(sec as Cfg), model: OR_FREE }; provider = 'openrouter'; model = OR_FREE; }
  else if (byok && !owner) { cfg = sec as Cfg; provider = sec.provider; model = sec.model; }
  else if (owner) { cfg = (sec.provider ? sec : { provider: 'openai', model: '', key: '' }) as Cfg; provider = 'app'; call = async (s, u) => { const r = await appFreeCall(s, u); model = r.model; return r; }; }
  else return await fin({ status: 'skipped', error: 'Nessuna AI collegata attiva: collegala in «La tua AI» per far girare gli aggiornamenti automatici sul tuo account.' });
  const rules = String(st.rules || '').slice(0, 1500);
  const instruction = `AGGIORNAMENTO AUTOMATICO DELLA MAPPA (motivo: ${TRIG_TXT[trig] || trig}).
Confronta la mappa attuale con i dati aggiornati del cliente e aggiorna solo le parti che i dati nuovi giustificano davvero (aderenza, sonno, recupero, peso, check-in). Tieni identici numero, nomi, durate e ordine delle fasi. Lascia invariati i testi che non serve toccare.
Nel campo summary scrivi in 2-4 frasi cosa hai cambiato e perché, citando i dati; se non serve cambiare niente restituisci la mappa uguale e scrivi in summary "Nessuna modifica necessaria" con il motivo.
${rules ? 'REGOLE DEL COACH PER GLI AGGIORNAMENTI AUTOMATICI (da rispettare sempre):\n' + rules : ''}`;
  try {
    const res: any = await mapAction(cfg as Cfg, pro, { client_id: client, instruction, current: { phases: mapEffective(data) } }, 'map_edit', { call, trigger: trig === 'manual' ? 'manual' : trig.startsWith('event') ? 'event' : 'scheduled' });
    if (res.route !== 'byok' || !res.candidate) {
      return await fin({ status: res.route === 'rejected' ? 'rejected' : 'failed', error: String(res.reason || res.byok_error || 'risposta AI non utilizzabile').slice(0, 400), provider, model, sources: res.sources || [] });
    }
    const cand = res.candidate, n = countChanges(data, cand);
    const base = { provider, model: model || res.model || '', sources: res.sources || [], summary: String(cand.summary || '').slice(0, 1200), changes: n };
    if (!n) return await fin({ ...base, status: 'nochange' });
    if (mode === 'apply') {
      const m = mapMerge(data, cand);
      if (m.ok && m.changes > 0) {
        const now = new Date().toISOString();
        await db.from('map_versions').insert({ client_id: client, pro_id: pro, by_kind: 'auto', reason: 'Prima dell\'aggiornamento automatico', sources: base.sources, data });
        const { error: eu } = await db.from('maps').update({ data: m.data, updated_by: pro, updated_at: now }).eq('client_id', client);
        if (eu) return await fin({ ...base, status: 'failed', error: 'Mappa non salvata: ' + eu.message });
        await db.from('map_versions').insert({ client_id: client, pro_id: pro, by_kind: 'auto', reason: 'Aggiornamento automatico applicato', sources: base.sources, data: m.data });
        await db.from('map_ai_log').insert({ client_id: client, pro_id: pro, kind: 'auto', summary: (base.summary || 'Aggiornamento automatico applicato.') + (m.kept ? ` (${m.kept} testi scritti a mano da te lasciati com'erano)` : ''), sources: base.sources, provider, model: base.model });
        return await fin({ ...base, changes: m.changes, status: 'applied', candidate: cand });
      }
      // struttura cambiata o solo testi scritti a mano: resta una proposta da decidere
      return await fin({ ...base, status: 'proposed', candidate: cand, error: m.ok ? 'Le modifiche toccano solo testi che hai scritto a mano: decidi tu.' : 'Applicazione automatica fermata perché ' + m.why + ': decidi tu dall\'anteprima.' });
    }
    await db.from('map_ai_log').insert({ client_id: client, pro_id: pro, kind: 'auto', summary: 'Proposta automatica in attesa: ' + (base.summary || n + ' modifiche'), sources: base.sources, provider, model: base.model });
    return await fin({ ...base, status: 'proposed', candidate: cand });
  } catch (e) {
    return await fin({ status: 'failed', error: String((e as Error).message || e).slice(0, 400), provider, model });
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return J({ ok: true, info: 'motore aggiornamento automatico mappa' });
  let b: any = {}; try { b = await req.json(); } catch (_) { /* corpo vuoto */ }
  const { data } = await db.from('push_cfg').select('v').eq('k', 'flows_key').maybeSingle();
  if (!data?.v || req.headers.get('x-flows-key') !== data.v) return J({ error: 'non autorizzato' }, 401);
  const id = String(b.run_id || '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return J({ error: 'run_id non valido' }, 400);
  try { return J(await mapAutoRun(id)); }
  catch (e) {
    await db.from('map_auto_runs').update({ status: 'failed', error: String((e as Error).message || e).slice(0, 400), finished_at: new Date().toISOString() }).eq('id', id).in('status', ['queued', 'running']);
    return J({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
