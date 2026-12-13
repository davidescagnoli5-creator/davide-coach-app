// Edge Function "flows" (verify_jwt: false): motore delle automazioni costruite dal coach.
// POST { action: 'tick' } con header x-flows-key (pg_cron ogni 10 minuti): inneschi + avanzamento di tutti i flussi.
// POST { action: 'run' } con il token del coach: fa partire subito i passi in attesa dei suoi flussi (dopo un avvio manuale).
// Nodo: { t: 'wait', days, hours } | { t: 'msg', text, mode?: 'text'|'voice', audio?: percorso storage, dur? } | { t: 'form', form_id } | { t: 'task', text, due_days }
//       msg con mode 'voice': l'audio sta in voice/flows/<pro_id>/… e viene copiato nella conversazione del cliente; text = trascrizione facoltativa
//       | { t: 'tag', ctype } | { t: 'note', text } | { t: 'if', cond: {...}, yes: [...], no: [...] }
//       | { t: 'voice', audio (base64), mime, dur } vocale registrato dal coach, inviato come messaggio vocale
//       | { t: 'ai', prompt, fallback, mode: 'send'|'task' } messaggio scritto dall'AI sui dati del cliente (solo con il suo consenso AI)
// Condizioni in più: { type: 'msg_contains', value, days } | { type: 'ai_decide', question, days }. Attesa: { at: 'HH:MM' } per partire a quell'ora (Roma).
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const db = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-flows-key', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const DAY = 864e5;
const isoD = (t: number) => new Date(t).toISOString().slice(0, 10);
const romeToday = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Rome' }));

type Node = any; type Flow = { id: number; pro_id: string; name: string; trigger: any; steps: Node[]; activated_at: string | null };

/* ---------- vocale del passo Messaggio: logica pura (testata in tools/test-flows-voice.mjs) ---------- */
function voiceExtOf(pathOrMime: string): string { const s = String(pathOrMime || '').toLowerCase(); const m = s.match(/\.([a-z0-9]{2,5})$/); if (m) return m[1]; return /mp4|aac|m4a/.test(s) ? 'm4a' : /ogg/.test(s) ? 'ogg' : /mpeg|mp3/.test(s) ? 'mp3' : /wav/.test(s) ? 'wav' : 'webm'; }
function voiceDest(cid: string, pro: string, src: string, now: number, rand: string): string { return `${cid}/${pro}/flow-${now}-${rand}.${voiceExtOf(src)}`; }
// piano d'invio per un nodo msg: 'voice' copia l'audio, 'text' manda il testo, 'none' niente da mandare
function msgVoicePlan(n: Node, filledText: string): 'voice' | 'text' | 'none' {
  const hasText = !!String(filledText || '').trim();
  if (n.mode === 'voice' && n.audio) return 'voice';
  return hasText ? 'text' : 'none';
}

/* ---------- posizione dentro l'albero dei passi: [i] oppure [i, 'yes', j, ...] ---------- */
function listAt(steps: Node[], pos: any[]): Node[] | null { let L = steps; for (let i = 0; i < pos.length - 1; i += 2) { const n = L[pos[i]]; if (!n || n.t !== 'if') return null; L = n[pos[i + 1]] || []; } return L; }
function nodeAt(steps: Node[], pos: any[]) { const L = listAt(steps, pos); return L ? L[pos[pos.length - 1]] : undefined; }
function next(steps: Node[], pos: any[]): any[] | null { // passo successivo, risalendo dai rami finiti
  let p = pos.slice();
  while (p.length) { const L = listAt(steps, p); const i = p[p.length - 1] + 1; if (L && i < L.length) { p[p.length - 1] = i; return p; } if (p.length < 3) return null; p = p.slice(0, -2); }
  return null;
}

/* ---------- AI (Cloudflare Workers AI): chiavi in env CF_ACCOUNT_ID/CF_AI_TOKEN o in push_cfg cf_account_id/cf_ai_token ---------- */
async function cfg(k: string) { const { data } = await db.from('push_cfg').select('v').eq('k', k).maybeSingle(); return String(data?.v || ''); }
async function aiPlanOk(pro: string): Promise<boolean> { // stessa regola di ai_plan_ok: owner/admin sempre, altrimenti piano attivo con AI
  try {
    const { data: P } = await db.from('profiles').select('is_owner').eq('id', pro).maybeSingle(); if (P?.is_owner) return true;
    const adm = await cfg('admin_id'); if (adm && adm === pro) return true;
    const { data: T } = await db.from('team_members').select('owner_id').eq('member_id', pro).eq('status', 'active').maybeSingle();
    const pid = T?.owner_id || pro;
    if (pid !== pro) { const { data: O } = await db.from('profiles').select('is_owner').eq('id', pid).maybeSingle(); if (O?.is_owner) return true; if (adm && adm === pid) return true; }
    const { data: S } = await db.from('pro_subs').select('status,tier,addons,current_end').eq('pro_id', pid).maybeSingle();
    return !!S && S.status === 'active' && (!S.current_end || new Date(S.current_end) > new Date()) && (['pro', 'studio', 'team'].includes(S.tier) || (S.addons || []).includes('ai'));
  } catch (_) { return false; }
}
async function aiText(system: string, user: string, maxTokens = 500): Promise<string> {
  const acc = Deno.env.get('CF_ACCOUNT_ID') || await cfg('cf_account_id'), tok = Deno.env.get('CF_AI_TOKEN') || await cfg('cf_ai_token');
  if (!acc || !tok) { // senza chiavi qui: passa dall'AI dell'app su Vercel con la chiave condivisa (push_cfg flows_ai_key + flows_ai_url)
    const key = await cfg('flows_ai_key'), url = await cfg('flows_ai_url') || 'https://app-salute-davide.vercel.app/api/coach';
    if (!key) throw new Error('AI non configurata');
    const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(45000), headers: { 'content-type': 'application/json', 'x-flows-ai': key }, body: JSON.stringify({ system, user, maxTokens }) });
    const j = await r.json().catch(() => ({})); const t = String(j?.text || '').trim(); if (!r.ok || !t) throw new Error('AI: ' + String(j?.error || r.status).slice(0, 120)); return t;
  }
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/v1/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(40000), headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('CF_MODEL') || '@cf/google/gemma-4-26b-a4b-it', max_tokens: maxTokens, temperature: 0.6, chat_template_kwargs: { enable_thinking: false }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
  const j = await r.json().catch(() => ({}));
  const t = String(j?.choices?.[0]?.message?.content || '').trim(); if (!r.ok || !t) throw new Error('AI: ' + String(j?.errors?.[0]?.message || j?.error?.message || r.status).slice(0, 120)); return t;
}
// AI personale del professionista (BYOK) tramite Edge Function "ai": route byok = sua chiave,
// fallback = AI dell'app (solo se il piano la include), blocked = BYOK fuori piano
async function byokText(pro: string, system: string, user: string, maxTokens = 500): Promise<{ text?: string; route: string; reason?: string }> {
  try {
    const r = await fetch(`${URL_SB}/functions/v1/ai`, { method: 'POST', signal: AbortSignal.timeout(70000), headers: { authorization: 'Bearer ' + Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'complete_for', user_id: pro, system, messages: [{ role: 'user', content: user }], maxTokens }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j?.route === 'byok' && j?.text) return { text: String(j.text), route: 'byok' };
    if (r.ok && j?.route === 'blocked') return { route: 'blocked', reason: String(j.reason || '') };
    return { route: 'fallback', reason: String(j?.byok_error || j?.reason || '') };
  } catch (_) { return { route: 'fallback', reason: 'edge ai non raggiungibile' }; }
}
async function aiTextFor(pro: string, system: string, user: string, maxTokens = 500): Promise<string> {
  const b = await byokText(pro, system, user, maxTokens);
  if (b.text) return b.text;
  if (b.route === 'blocked') throw new Error(b.reason || 'AI personale fuori piano');
  if (!await aiPlanOk(pro)) throw new Error(b.reason || 'AI non nel piano del coach');
  return aiText(system, user, maxTokens);
}
// stesso criterio di ai_allowed: ultimi consensi 'ai' e 'health' del cliente
async function aiConsent(cid: string) {
  const { data } = await db.from('consents').select('kind,granted,created_at').eq('user_id', cid).in('kind', ['ai', 'health']).order('created_at', { ascending: false });
  const last = (k: string) => (data || []).find((x: any) => x.kind === k)?.granted === true; return last('ai') && last('health');
}
async function coachVoice(pro: string) {
  const { data } = await db.from('profiles').select('name,ai').eq('id', pro).maybeSingle(); const ai = data?.ai || {};
  const parts = [['metodo', 'Metodo'], ['tono', 'Tono di voce'], ['sempre', 'Cosa fare sempre'], ['mai', 'Cosa non fare mai'], ['limiti', 'Limiti']].filter(([k]) => String(ai[k] || '').trim()).map(([k, l]) => `${l}: ${String(ai[k]).slice(0, 1500)}`);
  return `Scrivi come ${data?.name || 'il coach'}, coach di nutrizione e allenamento, in italiano, al tu. ${parts.join('\n')}`;
}
async function clientFacts(cid: string, days: number) {
  const since = new Date(Date.now() - days * DAY).toISOString();
  const [{ data: m }, { count: wl }, { count: fd }, { data: p }] = await Promise.all([
    db.from('messages').select('sender,body,transcript,created_at').eq('client_id', cid).gte('created_at', since).order('created_at', { ascending: false }).limit(20),
    db.from('workout_logs').select('id', { count: 'exact', head: true }).eq('client_id', cid).gte('done_at', since),
    db.from('food_diary').select('client_id', { count: 'exact', head: true }).eq('client_id', cid).gte('day', since.slice(0, 10)),
    db.from('profiles').select('info').eq('id', cid).maybeSingle()]);
  const chat = (m || []).reverse().map((x: any) => `${x.sender === cid ? 'CLIENTE' : 'COACH'}: ${String(x.body || x.transcript || '[vocale]').slice(0, 300)}`).join('\n');
  return `Ultimi ${days} giorni: ${wl || 0} allenamenti fatti, ${fd || 0} giorni di diario. Obiettivo: ${String(p?.info?.obiettivo || '–').slice(0, 200)}.\nChat recente:\n${chat || '(nessun messaggio)'}`;
}
function nextAt(hhmm: string, from: number) { // prossima occorrenza di HH:MM ora di Roma dopo "from"
  const [h, mi] = String(hhmm).split(':').map(Number); if (isNaN(h)) return from;
  for (let d = 0; d < 3; d++) { const base = new Date(from + d * DAY); const ymd = base.toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
    const off = (new Date(base.toLocaleString('en-US', { timeZone: 'Europe/Rome' })).getTime() - new Date(base.toLocaleString('en-US', { timeZone: 'UTC' })).getTime());
    const t = Date.parse(`${ymd}T${String(h).padStart(2, '0')}:${String(mi || 0).padStart(2, '0')}:00Z`) - off; if (t > from) return t; }
  return from;
}

/* ---------- segnaposto nei testi: {nome} {cognome} {nome_completo} {eta} {peso} {altezza} {scadenza} {coach} {coach_nome} {oggi} {giorno}
   stessa logica di web/msgvars.js e della funzione SQL msg_vars (testata in tools/test-msgvars.mjs) ---------- */
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const VAR_ALIAS: Record<string, string> = { 'età': 'eta', nomecompleto: 'nome_completo', 'nome_e_cognome': 'nome_completo', cliente: 'nome_completo', coachnome: 'coach_nome', data: 'oggi', scadenza_abbonamento: 'scadenza' };
export function fillVars(text: string, c: { name?: string; info?: any; sub_end?: string | null }, coach: { name?: string }, nowMs = Date.now()): string {
  const s = String(text ?? ''); if (!s.includes('{')) return s;
  const fl = String(c?.name || '').trim().split(/\s+/).filter(Boolean), cf = String(coach?.name || '').trim().split(/\s+/).filter(Boolean);
  const info = c?.info || {}; const num = (v: any) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
  const eta = num(info.cp_eta ?? info.eta), peso = num(info.cp_peso ?? info.peso), alt = num(info.cp_altezza ?? info.altezza);
  const [y, m, g] = new Date(nowMs).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' }).split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, g)).getUTCDay();
  const day = (iso?: string | null) => { if (!iso) return ''; const [yy, mm, gg] = String(iso).slice(0, 10).split('-').map(Number); return yy && mm && gg ? `${gg} ${MESI[mm - 1]}${yy !== y ? ' ' + yy : ''}` : ''; };
  const v: Record<string, string> = {
    nome: fl[0] || '', cognome: fl.slice(1).join(' '), nome_completo: fl.join(' '),
    eta: eta ? String(Math.round(eta)) : '', peso: peso ? String(Math.round(peso * 10) / 10).replace('.', ',') + ' kg' : '', altezza: alt ? Math.round(alt) + ' cm' : '',
    scadenza: day(c?.sub_end), coach: cf.join(' ') || 'il tuo coach', coach_nome: cf[0] || 'il tuo coach', oggi: `${g} ${MESI[m - 1]}`, giorno: GIORNI[wd],
  };
  return s.replace(/\{\s*([A-Za-zÀ-ÿ_ ]{2,30}?)\s*\}/g, (all, k) => { const kk0 = String(k).trim().toLowerCase().replace(/\s+/g, '_'); const kk = VAR_ALIAS[kk0] || kk0; return Object.prototype.hasOwnProperty.call(v, kk) ? v[kk] : all; })
    .replace(/[ \t]+([,.!?;:])/g, '$1').replace(/[ \t]{2,}/g, ' ');
}
async function varsCtx(cid: string, pro: string) {
  const [{ data: c }, { data: co }, { data: sub }] = await Promise.all([
    db.from('profiles').select('name,info').eq('id', cid).maybeSingle(),
    db.from('profiles').select('name').eq('id', pro).maybeSingle(),
    db.from('client_subs').select('end_date').eq('client_id', cid).eq('status', 'active').order('end_date', { ascending: false }).limit(1)]);
  return { c: { name: c?.name || '', info: c?.info || {}, sub_end: sub?.[0]?.end_date || null }, coach: { name: co?.name || '' } };
}
async function name(id: string) { const { data } = await db.from('profiles').select('name').eq('id', id).maybeSingle(); return (data?.name || '').split(' ')[0] || ''; }
async function cond(c: any, run: any): Promise<boolean> {
  const cid = run.client_id, since = new Date(Date.now() - (+c.days || 7) * DAY).toISOString();
  if (c.type === 'workout_in') { const { count } = await db.from('workout_logs').select('id', { count: 'exact', head: true }).eq('client_id', cid).gte('done_at', since); return (count || 0) >= (+c.min || 1); }
  if (c.type === 'diary_in') { const { count } = await db.from('food_diary').select('client_id', { count: 'exact', head: true }).eq('client_id', cid).gte('day', since.slice(0, 10)); return (count || 0) >= (+c.min || 1); }
  if (c.type === 'replied') { const { count } = await db.from('messages').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('sender', cid).gte('created_at', since); return (count || 0) > 0; }
  if (c.type === 'form_done') { let q = db.from('form_assign').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('status', 'done').gte('done_at', since); if (c.form_id) q = q.eq('form_id', +c.form_id); const { count } = await q; return (count || 0) > 0; }
  if (c.type === 'ctype') { const { data } = await db.from('coach_clients').select('ctype').eq('client_id', cid).maybeSingle(); return (data?.ctype || '').toLowerCase() === String(c.value || '').toLowerCase(); }
  if (c.type === 'sub_active') { const { count } = await db.from('client_subs').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('status', 'active'); return (count || 0) > 0; }
  if (c.type === 'msg_contains') { const { data } = await db.from('messages').select('body,transcript').eq('client_id', cid).eq('sender', cid).gte('created_at', since).limit(200);
    const words = String(c.value || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean); return words.length > 0 && (data || []).some((m: any) => { const t = String(m.body || m.transcript || '').toLowerCase(); return words.some(w => t.includes(w)); }); }
  if (c.type === 'ai_decide') { if (!String(c.question || '').trim() || !(await aiConsent(cid))) return false;
    try { const sys = 'Sei l\'assistente di un coach. Leggi i dati del cliente e rispondi alla domanda del coach solo con SI o NO.', usr = `${await clientFacts(cid, +c.days || 7)}\n\nDomanda: ${String(c.question).slice(0, 300)}\nRispondi solo SI o NO.`;
      const b = await byokText(run.pro_id, sys, usr, 5);
      if (b.text) return /^\s*s[iì]/i.test(b.text);
      if (b.route === 'blocked' || !await aiPlanOk(run.pro_id)) return false;
      const a = await aiText(sys, usr, 5); return /^\s*s[iì]/i.test(a); } catch (_) { return false; } }
  if (c.type === 'has_plan') { const { count } = await db.from('meal_plans').select('client_id', { count: 'exact', head: true }).eq('client_id', cid); return (count || 0) > 0; }
  return false;
}
async function insAi(row: Record<string, unknown>) { const r = await db.from('messages').insert({ ...row, sender_type: 'ai' }); if (!r.error) return r; if (/sender_type/.test(r.error.message || '')) return db.from('messages').insert(row); return r; }
async function exec(n: Node, run: any, f: Flow): Promise<string> {
  const cid = run.client_id, pro = f.pro_id;
  let vc: Awaited<ReturnType<typeof varsCtx>> | null = null;
  const fill = async (s: string) => { const t = String(s || ''); if (!t.includes('{')) return t; vc = vc || await varsCtx(cid, pro); return fillVars(t, vc.c, vc.coach); };
  if (n.t === 'msg') {
    const body = (await fill(n.text)).trim(); const plan = msgVoicePlan(n, body);
    if (plan === 'voice') {
      const dest = voiceDest(cid, pro, String(n.audio), Date.now(), Math.random().toString(36).slice(2, 8));
      const cp = await db.storage.from('voice').copy(String(n.audio), dest);
      if (!cp.error) { const r = await insAi({ client_id: cid, pro_id: pro, sender: pro, kind: 'audio', audio_path: dest, duration: +n.dur || null, body: '', transcript: body || null }); return r.error ? 'errore: ' + r.error.message : 'vocale inviato'; }
      if (!body) return 'errore vocale: ' + cp.error.message; // senza testo di accompagnamento: niente fallback, errore nel log
      const r = await insAi({ client_id: cid, pro_id: pro, sender: pro, body }); return r.error ? 'errore: ' + r.error.message : 'vocale non copiato (' + cp.error.message + '), inviato il testo di accompagnamento';
    }
    if (plan === 'none') return n.mode === 'voice' ? 'vocale mancante' : 'messaggio vuoto';
    const r = await insAi({ client_id: cid, pro_id: pro, sender: pro, body }); return r.error ? 'errore: ' + r.error.message : 'messaggio inviato';
  }
  if (n.t === 'form') { const { data: fm } = await db.from('forms').select('*').eq('id', +n.form_id).eq('pro_id', pro).maybeSingle(); if (!fm) return 'questionario non trovato';
    const r = await db.from('form_assign').insert({ form_id: fm.id, pro_id: pro, client_id: cid, title: fm.title, kind: fm.kind, intro: fm.intro || '', questions: fm.questions || [], due_date: isoD(Date.now() + 3 * DAY) }); return r.error ? 'errore: ' + r.error.message : 'questionario «' + fm.title + '» assegnato'; }
  if (n.t === 'task') { const r = await db.from('client_tasks').insert({ pro_id: pro, client_id: cid, title: (await fill(n.text)).slice(0, 200) || 'Azione da automazione', due: n.due_days != null && n.due_days !== '' ? isoD(Date.now() + +n.due_days * DAY) : null }); return r.error ? 'errore: ' + r.error.message : 'azione creata per il coach'; }
  if (n.t === 'note') { const r = await db.from('client_events').insert({ pro_id: pro, client_id: cid, kind: 'Automazione', title: (await fill(n.text)).slice(0, 200) || f.name }); return r.error ? 'errore: ' + r.error.message : 'nota aggiunta'; }
  if (n.t === 'tag') { const r = await db.from('coach_clients').upsert({ client_id: cid, pro_id: pro, ctype: String(n.ctype || '').slice(0, 60), updated_at: new Date().toISOString() }, { onConflict: 'client_id' }); return r.error ? 'errore: ' + r.error.message : 'tipologia: ' + (n.ctype || '–'); }
  if (n.t === 'voice') {
    if (!n.audio) return 'vocale mancante';
    const bin = Uint8Array.from(atob(String(n.audio)), ch => ch.charCodeAt(0)); const mime = String(n.mime || 'audio/webm').split(';')[0]; const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /mpeg|mp3/.test(mime) ? 'mp3' : 'webm';
    const path = `${cid}/${pro}/flow-${f.id}-${Date.now()}.${ext}`;
    const up = await db.storage.from('voice').upload(path, bin, { contentType: mime, upsert: false }); if (up.error) return 'errore vocale: ' + up.error.message;
    const r = await insAi({ client_id: cid, pro_id: pro, sender: pro, kind: 'audio', audio_path: path, duration: +n.dur || null, body: '' });
    return r.error ? 'errore: ' + r.error.message : 'vocale inviato';
  }
  if (n.t === 'ai') {
    let body = '', how = 'testo di riserva';
    if (await aiConsent(cid)) { try { body = await aiTextFor(pro, await coachVoice(pro), `${await clientFacts(cid, 14)}\n\nIl cliente si chiama ${await name(cid)}. Scrivi il messaggio da mandargli in chat seguendo questa istruzione del coach: ${(await fill(n.prompt || '')).slice(0, 800)}\nSolo il testo del messaggio, al massimo 90 parole, niente emoji.`, 400); how = 'scritto dall\'AI'; } catch (e) { const em = String((e as Error)?.message || e); if (em.includes('AI non nel piano')) { how = 'AI non nel piano del coach, testo di riserva'; } else { how = 'AI non disponibile (' + em.slice(0, 80) + '), testo di riserva'; } } }
    else how = 'senza consenso AI del cliente: testo di riserva';
    if (body) body = (await fill(body)).trim();
    if (!body) body = (await fill(n.fallback || '')).trim();
    if (!body) return 'messaggio AI non inviato (' + how + ' vuoto)';
    if (n.mode === 'task') { const r = await db.from('client_tasks').insert({ pro_id: pro, client_id: cid, title: ('Rivedi e invia: ' + body).slice(0, 200), note: body.slice(0, 4000), due: isoD(Date.now()) }); return r.error ? 'errore: ' + r.error.message : 'bozza per il coach (' + how + ')'; }
    const r = await insAi({ client_id: cid, pro_id: pro, sender: pro, body: body.slice(0, 4000) }); return r.error ? 'errore: ' + r.error.message : 'messaggio inviato (' + how + ')';
  }
  return 'passo sconosciuto';
}

/* ---------- avanzamento di un cliente dentro un flusso ---------- */
async function advance(run: any, f: Flow) {
  let pos: any[] | null = run.pos, wake = Date.now(), log: any[] = Array.isArray(run.log) ? run.log.slice(-40) : [], status = 'running';
  for (let guard = 0; guard < 60; guard++) {
    if (!pos) { status = 'done'; break; }
    const n = nodeAt(f.steps, pos); if (!n) { status = 'done'; break; }
    if (n.t === 'wait') {
      const ms = ((+n.days || 0) * DAY) + ((+n.hours || 0) * 3600e3);
      // l'attesa sposta il cliente al passo dopo e lo "sveglia" più tardi
      wake = Date.now() + Math.max(ms, 60e3); if (n.at) wake = nextAt(n.at, ms ? wake : Date.now()); log.push({ at: new Date().toISOString(), p: pos, r: `attesa ${n.days || 0} g ${n.hours || 0} h` }); pos = next(f.steps, pos); break;
    }
    if (n.t === 'if') { const ok = await cond(n.cond || {}, run); log.push({ at: new Date().toISOString(), p: pos, r: ok ? 'condizione: sì' : 'condizione: no' });
      const br = ok ? 'yes' : 'no'; pos = (n[br] || []).length ? [...pos, br, 0] : next(f.steps, pos); continue; }
    const r = await exec(n, run, f); log.push({ at: new Date().toISOString(), p: pos, r });
    pos = next(f.steps, pos);
  }
  if (!pos && status === 'running') status = 'done';
  await db.from('flow_runs').update({ pos: pos || run.pos, wake_at: new Date(wake).toISOString(), status, log, updated_at: new Date().toISOString() }).eq('id', run.id);
}

/* ---------- inneschi ---------- */
async function clientsOf(pro: string) {
  const { data: cl } = await db.from('profiles').select('id,name,created_at,info').eq('pro_id', pro);
  const { data: cc } = await db.from('coach_clients').select('client_id,active').eq('pro_id', pro);
  const off = new Set((cc || []).filter((x: any) => x.active === false).map((x: any) => x.client_id));
  return (cl || []).filter((c: any) => !off.has(c.id));
}
async function triggers(f: Flow): Promise<{ client_id: string; ref: string }[]> {
  const t = f.trigger || {}, out: { client_id: string; ref: string }[] = []; const since = new Date(Math.max(Date.parse(f.activated_at || '') || 0, Date.now() - 2 * DAY)).toISOString();
  const days = +t.days || 7; const today = romeToday(); const td = isoD(+today - today.getTimezoneOffset() * 6e4);
  if (t.type === 'manual') return out;
  const C = await clientsOf(f.pro_id); const ids = C.map((c: any) => c.id); if (!ids.length) return out;
  if (t.type === 'new_client') C.filter((c: any) => c.created_at >= since).forEach((c: any) => out.push({ client_id: c.id, ref: 'new' }));
  else if (t.type === 'birthday') C.filter((c: any) => c.info?.nascita && String(c.info.nascita).slice(5, 10) === td.slice(5, 10)).forEach((c: any) => out.push({ client_id: c.id, ref: 'b' + td.slice(0, 4) }));
  else if (t.type === 'workout_done') { const { data } = await db.from('workout_logs').select('id,client_id').in('client_id', ids).gte('done_at', since); (data || []).forEach((l: any) => out.push({ client_id: l.client_id, ref: 'w' + l.id })); }
  else if (t.type === 'form_done') { let q = db.from('form_assign').select('id,client_id').in('client_id', ids).eq('status', 'done').gte('done_at', since); if (t.form_id) q = q.eq('form_id', +t.form_id); const { data } = await q; (data || []).forEach((x: any) => out.push({ client_id: x.client_id, ref: 'f' + x.id })); }
  else if (t.type === 'photo_added') { const { data } = await db.from('progress_photos').select('client_id,taken_on').in('client_id', ids).gte('created_at', since); (data || []).forEach((x: any) => out.push({ client_id: x.client_id, ref: 'p' + x.taken_on })); }
  else if (t.type === 'inactive' || t.type === 'never_started') {
    const lim = new Date(Date.now() - days * DAY).toISOString();
    for (const c of C) {
      if (c.created_at > lim) continue;
      const [{ data: l }, { data: d }, { data: m }] = await Promise.all([
        db.from('workout_logs').select('done_at').eq('client_id', c.id).order('done_at', { ascending: false }).limit(1),
        db.from('food_diary').select('day').eq('client_id', c.id).order('day', { ascending: false }).limit(1),
        db.from('messages').select('created_at').eq('client_id', c.id).eq('sender', c.id).order('created_at', { ascending: false }).limit(1)]);
      const last = [l?.[0]?.done_at, d?.[0]?.day, m?.[0]?.created_at].filter(Boolean).sort().pop();
      if (t.type === 'never_started' && !l?.length && !d?.length) out.push({ client_id: c.id, ref: 'n' });
      if (t.type === 'inactive' && last && last < lim) out.push({ client_id: c.id, ref: 'i' + String(last).slice(0, 10) });
    }
  }
  else if (t.type === 'program_end') { const { data } = await db.from('workouts').select('client_id,start_date,weeks,archived').in('client_id', ids).not('start_date', 'is', null);
    (data || []).forEach((w: any) => { if (w.archived || !(w.weeks > 0)) return; const end = isoD(Date.parse(w.start_date) + w.weeks * 7 * DAY); const left = (Date.parse(end) - Date.parse(td)) / DAY; if (left >= 0 && left <= days) out.push({ client_id: w.client_id, ref: 'e' + end }); }); }
  else if (t.type === 'sub_end') { const { data } = await db.from('client_subs').select('client_id,end_date').in('client_id', ids).eq('status', 'active').not('end_date', 'is', null);
    (data || []).forEach((s: any) => { const left = (Date.parse(s.end_date) - Date.parse(td)) / DAY; if (left >= 0 && left <= days) out.push({ client_id: s.client_id, ref: 's' + s.end_date }); }); }
  return out;
}

async function tick(pro?: string) {
  let fq = db.from('flows').select('*').eq('active', true); if (pro) fq = fq.eq('pro_id', pro);
  const { data: flows } = await fq; const F: Record<number, Flow> = {}; let started = 0, moved = 0;
  for (const f of (flows || []) as Flow[]) {
    F[f.id] = f; if (pro) continue; // l'avvio manuale non rifà gli inneschi
    try { const T = await triggers(f); if (T.length) { const { data } = await db.from('flow_runs').upsert(T.map(x => ({ flow_id: f.id, pro_id: f.pro_id, client_id: x.client_id, ref: x.ref, pos: [0] })), { onConflict: 'flow_id,client_id,ref', ignoreDuplicates: true }).select('id'); started += (data || []).length; } }
    catch (e) { console.error('innesco', f.id, e); }
  }
  let rq = db.from('flow_runs').select('*').eq('status', 'running').lte('wake_at', new Date().toISOString()).order('wake_at').limit(300); if (pro) rq = rq.eq('pro_id', pro);
  const { data: runs } = await rq;
  for (const r of runs || []) {
    let f = F[r.flow_id]; if (!f) { const { data } = await db.from('flows').select('*').eq('id', r.flow_id).maybeSingle(); if (!data || !data.active) continue; f = F[r.flow_id] = data; }
    try { await advance(r, f); moved++; } catch (e) { console.error('passo', r.id, e); await db.from('flow_runs').update({ status: 'failed', log: [...(r.log || []), { at: new Date().toISOString(), r: 'errore: ' + String(e) }] }).eq('id', r.id); }
  }
  return { flows: (flows || []).length, started, moved };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let b: any = {}; try { b = await req.json(); } catch (_) {}
  if (b.action === 'tick') {
    const { data } = await db.from('push_cfg').select('v').eq('k', 'flows_key').maybeSingle();
    if (!data?.v || req.headers.get('x-flows-key') !== data.v) return J({ error: 'non autorizzato' }, 401);
    return J(await tick());
  }
  if (b.action === 'run') {
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + tok } }, auth: { persistSession: false } });
    const { data: { user } } = await u.auth.getUser(tok); if (!user) return J({ error: 'accedi' }, 401);
    const { data: p } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle(); if (p?.role !== 'pro') return J({ error: 'solo coach' }, 403);
    return J(await tick(user.id));
  }
  return J({ ok: true, info: 'motore automazioni' });
});
