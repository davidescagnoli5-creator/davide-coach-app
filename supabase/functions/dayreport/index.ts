// Edge Function "dayreport" (verify_jwt: false): report quotidiano dell'AI per il coach (step 56, 15/12).
//  - dal motore: pg_cron -> day_report_tick() -> pg_net POST { report_id } con header x-flows-key
//  - dall'app del coach (token dell'utente): { action: 'revise', report_id, instruction } per cambiare il report a parole
// Legge per ogni cliente attivo del coach wearable (health_days), allenamenti, check-in e calendario condiviso (rilegge il link iCal),
// prepara considerazioni e indicazioni per oggi (AI del coach, owner solo AI gratuita, senza AI regole fisse),
// salva le indicazioni in day_adjust (proposte) e scrive il report nella chat dell'assistente del coach (assist_chats).
// Le provider helper sono le stesse della funzione mapauto (copiate, stessi controlli); la chiave sta in Vault (rpc ai_secret_for).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { romeDay, romeParts, addDays, analyzeHealth, analyzeTraining, analyzeChecks, analyzeCalendar, mealsWithTimes, digest, needsAttention, fallback, buildPrompt, validateAI, safe, reportText, dayLabel } from './core.mjs';
import { parseIcs, okUrl } from './ics.mjs';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info' } });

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
    r = await fetch(c.url, { method: 'POST', signal: AbortSignal.timeout(maxTokens > 4000 ? 100000 : 60000), headers: c.headers as any, body: JSON.stringify(c.body) });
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

/* ---------- quale AI: sempre quella del coach; owner (e AI regalata) solo gratuita; nessuna = regole fisse ---------- */
function stripFence(t: string) { return String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''); }
async function chooseAI(pro: string, pref: string) {
  const owner = await isOwnerAcc(pro);
  let sec: any = {}; try { sec = await secretFor(pro); } catch (_) { sec = {}; }
  const byok = sec.connected && sec.key && sec.enabled && (sec.byok_ok || owner);
  if (byok && sec.provider === 'openrouter' && (owner || pref === 'free')) {
    const cfg = { ...(sec as Cfg), model: OR_FREE }; const o: any = { provider: 'openrouter', model: OR_FREE };
    // owner: se OpenRouter gratuito non risponde passo all'AI gratuita dell'app, così il report arriva comunque con l'AI
    o.call = async (s: string, u: string) => { try { return await callProvider(cfg, s, [{ role: 'user', content: u }], true, 6000); }
      catch (e) { if (!owner) throw e; console.log('openrouter giù, uso AI app', String((e as Error).message || e).slice(0, 120)); const r = await appFreeCall(s, u); o.provider = 'app'; o.model = r.model; return r; } };
    return o;
  }
  if (byok && !owner) return { provider: sec.provider, model: sec.model, call: (s: string, u: string) => callProvider(sec as Cfg, s, [{ role: 'user', content: u }], true, 6000) };
  if (owner) { const o: any = { provider: 'app', model: '' }; o.call = async (s: string, u: string) => { const r = await appFreeCall(s, u); o.model = r.model; return r; }; return o; }
  return null;
}
async function askAI(ai: any, system: string, user: string) {
  const t0 = Date.now(); // secondo tentativo solo se il primo è fallito presto: la funzione ha al massimo ~150 s
  for (let k = 0; k < 2; k++) {
    try { const r = await ai.call(system, user); return JSON.parse(stripFence(r.text)); }
    catch (e) { console.log('ai tentativo', k + 1, String((e as Error).message || e).slice(0, 200)); if (k || Date.now() - t0 > 40000) throw e; }
  }
}

/* ---------- dati ---------- */
const chunk = <T,>(a: T[], n: number) => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
async function inAll(table: string, sel: string, ids: string[], col = 'client_id', more?: (q: any) => any) {
  const out: any[] = [];
  for (const part of chunk(ids, 60)) { let q = db.from(table).select(sel).in(col, part); if (more) q = more(q); const { data, error } = await q.limit(5000); if (error) console.log(table, error.message); out.push(...(data || [])); }
  return out;
}
const by = (rows: any[], k = 'client_id') => { const m = new Map<string, any[]>(); rows.forEach(r => { const id = r[k]; if (!m.has(id)) m.set(id, []); m.get(id)!.push(r); }); return m; };

async function refreshCal(cid: string, url: string, level: string) {
  const u = okUrl(url || ''); if (!u) return null;
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(10000), redirect: 'follow', headers: { accept: 'text/calendar,*/*' } });
    if (!r.ok) return null; const text = (await r.text()).slice(0, 4e6); if (!text.includes('BEGIN:VCALENDAR')) return null;
    const now = Date.now();
    const L = parseIcs(text, now - 7 * 864e5, now + 21 * 864e5).filter((e: any) => !e.free).slice(0, 400)
      .map((e: any) => { const o: any = { s: e.s, e: e.e }; if (e.allDay) o.allDay = true; if (level === 'full') { if (e.t) o.t = String(e.t).slice(0, 120); if (e.loc) o.loc = String(e.loc).slice(0, 120); } return o; });
    await db.from('client_cal').update({ events: L, synced_at: new Date().toISOString() }).eq('client_id', cid);
    return L;
  } catch (e) { console.log('ical', cid, String((e as Error).message || e).slice(0, 120)); return null; }
}

/* ---------- un report ---------- */
async function runReport(id: string, dry = false) {
  const fin = async (patch: any) => { await db.from('day_reports').update({ ...patch, finished_at: new Date().toISOString() }).eq('id', id); return { ok: true, report_id: id, ...patch }; };
  const { data: rep } = await db.from('day_reports').select('*').eq('id', id).maybeSingle();
  if (!rep) return { ok: false, error: 'report non trovato' };
  if ((rep as any).status !== 'queued') return { ok: false, error: 'report già fatto' };
  await db.from('day_reports').update({ status: 'running' }).eq('id', id);
  const pro = (rep as any).pro_id;
  const today = romeDay();
  const [{ data: cfgRow }, { data: me }] = await Promise.all([
    db.from('day_report_cfg').select('*').eq('pro_id', pro).maybeSingle(),
    db.from('profiles').select('name').eq('id', pro).maybeSingle(),
  ]);
  const cfg: any = cfgRow || { excluded: [], rules: '', model_pref: '' };
  const { data: cc } = await db.from('coach_clients').select('client_id').eq('pro_id', pro).eq('active', true).limit(2000);
  const excl = new Set<string>((cfg.excluded || []).map(String));
  let ids = ((cc || []) as any[]).map(x => x.client_id).filter(x => !excl.has(x));
  const profs = await inAll('profiles', 'id,name,deleted_at,role', ids, 'id');
  const P = new Map(profs.filter(p => !p.deleted_at && p.role === 'client').map(p => [p.id, p]));
  ids = ids.filter(x => P.has(x));
  if (!ids.length) return await fin({ status: 'skipped', error: 'Nessun cliente attivo.' });

  const since = addDays(today, -21), now = Date.now();
  const [H, WL, WP, FA, CAL] = await Promise.all([
    inAll('health_days', 'client_id,day,data', ids, 'client_id', q => q.gte('day', since)),
    inAll('workout_logs', 'client_id,name,feeling,note,done_at', ids, 'client_id', q => q.gte('done_at', new Date(now - 15 * 864e5).toISOString())),
    inAll('workouts', 'client_id,archived', ids, 'client_id', q => q.eq('archived', false)),
    inAll('form_assign', 'client_id,title,kind,status,due_date,done_at,answers', ids, 'client_id', q => q.gte('created_at', new Date(now - 60 * 864e5).toISOString())),
    inAll('client_cal', 'client_id,level,ai,events', ids),
  ]);
  const calOn = CAL.filter((c: any) => c.level !== 'off' && c.ai).map((c: any) => c.client_id);
  const [FEED, MEAL, SUPP, CIRC] = calOn.length ? await Promise.all([
    inAll('cal_feeds', 'user_id,import_url', calOn, 'user_id'),
    inAll('meal_plans', 'client_id,plan', calOn), inAll('supp_plans', 'client_id,plan', calOn), inAll('circ_profiles', 'client_id,cfg', calOn),
  ]) : [[], [], [], []];
  for (const c of CAL as any[]) { if (!calOn.includes(c.client_id)) continue; const f = (FEED as any[]).find(x => x.user_id === c.client_id); if (f && f.import_url) { const L = await refreshCal(c.client_id, f.import_url, c.level); if (L) c.events = L; } }
  const bH = by(H), bWL = by(WL), bWP = by(WP), bFA = by(FA);

  const keys: Record<string, string> = {}, names: Record<string, string> = {};
  const ds: any[] = [];
  ids.forEach((cid, i) => {
    const key = 'c' + (i + 1); keys[key] = cid; names[key] = String(P.get(cid).name || 'Cliente').trim().split(/\s+/).map((w: string) => w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(' ');
    const cal = (CAL as any[]).find(x => x.client_id === cid);
    let calR = null;
    if (cal && calOn.includes(cid)) {
      const mp = (MEAL as any[]).find(x => x.client_id === cid), sp = (SUPP as any[]).find(x => x.client_id === cid), cp = (CIRC as any[]).find(x => x.client_id === cid);
      try { calR = analyzeCalendar(cal, { meals: mealsWithTimes(mp && mp.plan), supps: (sp && sp.plan && sp.plan.items) || [], train: cp && cp.cfg && cp.cfg.train || null }, today); } catch (e) { console.log('cal', cid, String(e)); }
    }
    ds.push(digest({ key, health: analyzeHealth(bH.get(cid) || [], today), train: analyzeTraining(bWL.get(cid) || [], bWP.get(cid) || [], today), checks: analyzeChecks(bFA.get(cid) || [], today, now), cal: calR }));
  });
  const att = ds.filter(needsAttention).sort((a, b) => b.sev - a.sev);
  const forAI = att.slice(0, 25);
  let ai: any = null, res: any = null, err = '';
  if (forAI.length) {
    ai = await chooseAI(pro, cfg.model_pref || '');
    if (ai) {
      try { const pr = buildPrompt(forAI, cfg.rules, (me as any)?.name, today); res = validateAI(await askAI(ai, pr.system, pr.user), forAI.map(d => d.key)); if (!res) err = 'risposta AI non valida'; }
      catch (e) { err = String((e as Error).message || e).slice(0, 300); }
    } else err = 'nessuna AI collegata';
  }
  const byKey = new Map((res ? res.clienti : []).map((c: any) => [c.key, c]));
  const clienti = safe(att.map(d => byKey.get(d.key) || fallback(d)));
  const regular = ds.filter(d => !needsAttention(d) && !d.stale && !d.none).map(d => names[d.key]);
  const stale = ds.filter(d => d.stale).map(d => names[d.key]);
  const noData = ds.filter(d => d.none).length;
  const data = { keys, names, today, sintesi: res ? res.sintesi : '', clienti, regular, stale, noData, total: ids.length, ai: !!res, err };
  const text = reportText({ ...data });
  if (dry) { await db.from('day_reports').update({ status: 'skipped', error: 'prova senza invio', text, data, finished_at: new Date().toISOString() }).eq('id', id); return { ok: true, dry: true, text, data }; }
  // indicazioni proposte (partono solo col sì del coach)
  const rows = clienti.filter((c: any) => c.oggi.length).map((c: any) => ({ report_id: id, pro_id: pro, client_id: keys[c.key], day: today, items: c.oggi, status: 'proposed' }));
  if (rows.length) { const { error } = await db.from('day_adjust').upsert(rows, { onConflict: 'report_id,client_id' }); if (error) return await fin({ status: 'failed', error: 'Indicazioni non salvate: ' + error.message }); }
  // chat dell'assistente del coach
  const chatId = 'rep-' + id, nowIso = new Date().toISOString();
  const title = 'Report ' + new Date(today + 'T12:00:00Z').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const { error: ce } = await db.from('assist_chats').upsert({ id: chatId, pro_id: pro, client_id: null, title, msgs: [{ r: 'a', x: text, rep: id }], created_at: nowIso, updated_at: nowIso }, { onConflict: 'id' });
  if (ce) console.log('assist_chats', ce.message);
  const nAtt = clienti.length, nSend = rows.length;
  await db.rpc('day_report_notify', { p_user: pro, p_title: 'Report del giorno pronto', p_body: nAtt ? `${nAtt} ${nAtt === 1 ? 'cliente' : 'clienti'} da guardare${nSend ? `, ${nSend} con indicazioni da mandare` : ''}. Rispondi "sì" per inviarle.` : 'Tutto regolare oggi.', p_url: '/#dave-report', p_ref: 'dayrep:' + id });
  return await fin({ status: 'ready', text, data, chat_id: chatId, provider: ai ? ai.provider : '', model: ai ? (ai.model || '') : '', error: err });
}

/* ---------- modifica a parole dal coach ---------- */
async function revise(req: Request, b: any) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(tok); const uid = u?.user?.id;
  if (!uid) return J({ ok: false, error: 'Accesso richiesto' }, 401);
  const { data: rep } = await db.from('day_reports').select('*').eq('id', String(b.report_id || '')).maybeSingle();
  if (!rep || (rep as any).pro_id !== uid) return J({ ok: false, error: 'Report non trovato' }, 404);
  const R: any = rep;
  if (R.status !== 'ready') return J({ ok: false, error: R.status === 'approved' ? 'Questo report è già stato inviato ai clienti.' : 'Questo report non si può più modificare.' });
  if (R.revisions >= 15) return J({ ok: false, error: 'Hai già fatto 15 modifiche a questo report.' });
  const ins = String(b.instruction || '').trim().slice(0, 1500); if (!ins) return J({ ok: false, error: 'Scrivimi cosa cambiare.' });
  const { data: cfgRow } = await db.from('day_report_cfg').select('rules,model_pref').eq('pro_id', uid).maybeSingle();
  const ai = await chooseAI(uid, (cfgRow as any)?.model_pref || '');
  if (!ai) return J({ ok: false, error: 'Per modificare il report a parole serve l\'AI collegata (Aspetto → La tua AI). Puoi comunque rispondere "sì" o "no".' });
  const D = R.data || {}; const names = D.names || {}, keys = D.keys || {};
  const system = buildPrompt([], (cfgRow as any)?.rules || '', '', D.today || romeDay()).system + '\nStai MODIFICANDO un report già pronto secondo la richiesta del coach: cambia solo quello che chiede, il resto resta identico. Se chiede di non mandare niente a un cliente, lascia "oggi" vuoto per quel cliente. Puoi aggiungere un cliente solo se è nell\'elenco.';
  const user = `REPORT ATTUALE (JSON, con nomi):\n${JSON.stringify({ sintesi: D.sintesi, clienti: (D.clienti || []).map((c: any) => ({ ...c, nome: names[c.key] })) }).slice(0, 14000)}\n\nCLIENTI DISPONIBILI: ${JSON.stringify(names)}\n\nRICHIESTA DEL COACH:\n${ins}\n\nRestituisci il report completo aggiornato nello stesso formato JSON {"sintesi":"","clienti":[{"key":"","considerazioni":"","oggi":[{"titolo":"","testo":""}],"coach":[]}]}.`;
  let res: any;
  try { res = validateAI(await askAI(ai, system, user), Object.keys(keys)); } catch (e) { return J({ ok: false, error: String((e as Error).message || e).slice(0, 300) }); }
  if (!res) return J({ ok: false, error: 'L\'AI non ha restituito un report valido: riprova con altre parole.' });
  const clienti = safe(res.clienti);
  const data = { ...D, sintesi: res.sintesi || D.sintesi, clienti };
  const text = reportText({ ...data });
  for (const c of clienti) {
    const cid = keys[c.key]; if (!cid) continue;
    await db.from('day_adjust').upsert({ report_id: R.id, pro_id: uid, client_id: cid, day: D.today || romeDay(), items: c.oggi, status: 'proposed' }, { onConflict: 'report_id,client_id' });
  }
  const kept = new Set(clienti.map((c: any) => keys[c.key]));
  const { data: old } = await db.from('day_adjust').select('id,client_id').eq('report_id', R.id).eq('status', 'proposed');
  for (const o of (old || []) as any[]) if (!kept.has(o.client_id)) await db.from('day_adjust').update({ items: [] }).eq('id', o.id);
  await db.from('day_reports').update({ data, text, revisions: R.revisions + 1 }).eq('id', R.id);
  return J({ ok: true, text });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return J({ ok: true });
  if (req.method !== 'POST') return J({ ok: true, info: 'report quotidiano del coach' });
  let b: any = {}; try { b = await req.json(); } catch (_) { /* corpo vuoto */ }
  if (b.action === 'revise') { try { return await revise(req, b); } catch (e) { return J({ ok: false, error: String((e as Error).message || e) }, 500); } }
  const { data } = await db.from('push_cfg').select('v').eq('k', 'flows_key').maybeSingle();
  if (!data?.v || req.headers.get('x-flows-key') !== data.v) return J({ error: 'non autorizzato' }, 401);
  const id = String(b.report_id || '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return J({ error: 'report_id non valido' }, 400);
  try { return J(await runReport(id, b.dry === true)); }
  catch (e) {
    await db.from('day_reports').update({ status: 'failed', error: String((e as Error).message || e).slice(0, 400), finished_at: new Date().toISOString() }).eq('id', id).in('status', ['queued', 'running']);
    return J({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
