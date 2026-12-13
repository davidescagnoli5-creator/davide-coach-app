// Meridian come connettore MCP (Streamable HTTP, senza stato) per Claude e altri client AI.
// Indirizzo pubblico: https://app-salute-davide.vercel.app/mcp (rewrite Vercel verso questa funzione).
// Accesso: OAuth 2.1 con PKCE e registrazione dinamica (Claude: Impostazioni > Connettori), oppure
// chiave personale creata nell'app (Authorization: Bearer mrd_... oppure /mcp/k/mrd_...).
// Ogni richiesta gira con una sessione Supabase del professionista: valgono le stesse RLS dell'app.
// verify_jwt = false: l'autenticazione la fa questa funzione.

const SB = Deno.env.get('SUPABASE_URL')!;
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const PUBLIC = (Deno.env.get('MCP_PUBLIC_BASE') || 'https://app-salute-davide.vercel.app').replace(/\/$/, '');
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const ACCESS_TTL = 7 * 864e5, REFRESH_TTL = 90 * 864e5;

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id, apikey, x-client-info',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id',
};
const J = (o: unknown, s = 200, h: Record<string, string> = {}) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS, ...h } });

// ---------- utilità ----------
const enc = new TextEncoder();
async function sha256hex(s: string) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); return [...d].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function sha256b64url(s: string) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); return btoa(String.fromCharCode(...d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function rand(n = 24) { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); }

async function srv(path: string, init: RequestInit = {}) {
  const r = await fetch(SB + '/rest/v1/' + path, { ...init, headers: { apikey: SR, authorization: 'Bearer ' + SR, 'content-type': 'application/json', ...(init.headers as Record<string, string> || {}) } });
  const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  if (!r.ok) throw new Error((j && (j.message || j.error)) || t || String(r.status));
  return j;
}
async function rest(tok: string, path: string, init: RequestInit = {}) {
  const r = await fetch(SB + '/rest/v1/' + path, { ...init, headers: { apikey: ANON, authorization: 'Bearer ' + tok, 'content-type': 'application/json', ...(init.headers as Record<string, string> || {}) } });
  const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  if (!r.ok) { const m = (j && (j.message || j.hint || j.details)) || t || String(r.status); throw new Error(m); }
  return j;
}

// Base pubblica (via Vercel) o diretta (URL della funzione Supabase): metadati e redirect coerenti con l'indirizzo usato.
function bases(req: Request) {
  const fh = (req.headers.get('x-forwarded-host') || '').toLowerCase().split(',')[0].trim();
  const viaVercel = new URL(req.url).searchParams.get('_v') === '1';
  const direct = !viaVercel && (!fh || fh.includes('supabase.co') || fh.includes('supabase.in'));
  if (!direct) {
    // anteprime Vercel (*.vercel.app del progetto) restano coerenti con sé stesse; altrimenti indirizzo pubblico
    const pub = /^app-salute-davide[a-z0-9-]*\.vercel\.app$/.test(fh) ? 'https://' + fh : PUBLIC;
    return { pub, resource: pub + '/mcp', issuer: pub, prm: pub + '/.well-known/oauth-protected-resource/mcp', oauth: pub + '/api/mcp-oauth' };
  }
  const fn = SB + '/functions/v1/mcp';
  return { pub: PUBLIC, resource: fn, issuer: fn, prm: fn + '/.well-known/oauth-protected-resource', oauth: fn + '/oauth' };
}

// ---------- sessione Supabase del professionista ----------
async function saveSession(uid: string, j: any) {
  const exp = new Date(Date.now() + (Number(j.expires_in) || 3600) * 1000).toISOString();
  await srv('mcp_sessions?on_conflict=user_id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: uid, access_token: j.access_token, refresh_token: j.refresh_token, exp, updated_at: new Date().toISOString() }) });
}
async function userToken(uid: string): Promise<string> {
  const rows = await srv(`mcp_sessions?user_id=eq.${uid}&select=access_token,refresh_token,exp`);
  const s = rows && rows[0];
  if (s && s.access_token && new Date(s.exp).getTime() > Date.now() + 120000) return s.access_token;
  if (s && s.refresh_token) {
    const r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
    if (r.ok) { const j = await r.json(); if (j.access_token) { await saveSession(uid, j); return j.access_token; } }
  }
  const u = await fetch(SB + '/auth/v1/admin/users/' + uid, { headers: { apikey: SR, authorization: 'Bearer ' + SR } }).then(r => r.json());
  if (!u || !u.email) throw new Error('Account senza email: impossibile aprire la sessione');
  const g = await fetch(SB + '/auth/v1/admin/generate_link', { method: 'POST', headers: { apikey: SR, authorization: 'Bearer ' + SR, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', email: u.email }) }).then(r => r.json());
  const th = g.hashed_token || (g.properties && g.properties.hashed_token);
  if (!th) throw new Error('Sessione non avviata (link)');
  const v = await fetch(SB + '/auth/v1/verify', { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', token_hash: th }) });
  const j = await v.json();
  if (!v.ok || !j.access_token) throw new Error('Sessione non avviata: ' + (j.msg || j.error_description || v.status));
  await saveSession(uid, j);
  return j.access_token;
}

// ---------- autenticazione della chiamata MCP ----------
async function connFromToken(tok: string) {
  if (!tok) return null;
  const h = await sha256hex(tok);
  const rows = await srv(`mcp_conns?token_hash=eq.${h}&revoked_at=is.null&select=id,user_id,kind,token_exp,last_used_at`);
  const c = rows && rows[0];
  if (!c) return null;
  if (c.kind === 'oauth' && c.token_exp && new Date(c.token_exp).getTime() < Date.now()) return null;
  if (!c.last_used_at || Date.now() - new Date(c.last_used_at).getTime() > 120000)
    srv(`mcp_conns?id=eq.${c.id}`, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ last_used_at: new Date().toISOString() }) }).catch(() => {});
  return c;
}

// ---------- tabelle ----------
const DENY = /^(_bak_|mcp_)|^(push_cfg|push_subs|push_log|push_state|gcal_links|gcal_calendars|showcase_gtok|wearable_tokens|wearable_oauth_states|wearable_connections|ai_oauth_states|user_ai_connections|first_access_tokens|client_invites|client_placeholders|exlib_admin|ac_attempts|privacy_log|notify_state|notify_sent|cal_feeds|ai_source_connections)$/;
const SECRET_COL = /(token|secret|ciphertext|password|p256dh|^auth$|endpoint)/i;
const strip = (v: any): any => Array.isArray(v) ? v.map(strip) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).filter(([k]) => !SECRET_COL.test(k)).map(([k, x]) => [k, strip(x)])) : (typeof v === 'string' && v.startsWith('data:') && v.length > 200) ? '[immagine incorporata]' : v;
// riassunti per la scheda cliente: i piani completi possono superare 100 kB, si leggono a parte con meridian_query
const size = (v: unknown) => { try { return JSON.stringify(v).length; } catch { return 0; } };
const cap = (v: any, n: number, how: string) => (v && !v.errore && size(v) > n) ? { riassunto: true, dimensione_caratteri: size(v), chiavi: Array.isArray(v) ? v.length + ' elementi' : Object.keys(v), leggi_completo: how } : v;
function mealSummary(rows: any) {
  if (!Array.isArray(rows) || !rows[0]) return rows;
  const p = rows[0].plan || {};
  return { aggiornato: rows[0].updated_at, kcal: p.kcal, p: p.p, c: p.c, f: p.f, note: p.note,
    pasti: (p.meals || []).map((m: any) => ({ n: m.n, t: m.t, kcal: m.kcal, p: m.p, c: m.c, f: m.f, alimenti: Array.isArray(m.foods) ? m.foods.length : undefined, note: typeof m.note === 'string' ? m.note.slice(0, 400) : undefined })),
    altre_chiavi: Object.keys(p).filter(k => !['kcal', 'p', 'c', 'f', 'meals', 'note'].includes(k)),
    leggi_completo: 'meridian_query table=meal_plans filters=[{col:client_id,op:eq,val:<id>}] (oppure select=plan->meals)' };
}
let SCHEMA: Record<string, string[]> | null = null;
async function schema() {
  if (SCHEMA) return SCHEMA;
  const r = await fetch(SB + '/rest/v1/', { headers: { apikey: SR, authorization: 'Bearer ' + SR, accept: 'application/openapi+json' } });
  const j = await r.json(); const out: Record<string, string[]> = {};
  for (const [t, d] of Object.entries<any>(j.definitions || {})) { if (DENY.test(t)) continue; out[t] = Object.keys(d.properties || {}).filter(c => !SECRET_COL.test(c)); }
  SCHEMA = out; return out;
}
const IDENT = /^[a-z_][a-z0-9_]*$/;
const COLPATH = /^[a-z_][a-z0-9_]*(->>?[a-z0-9_]+)*$/i;
async function checkTable(t: string) { if (!IDENT.test(t || '') || DENY.test(t)) throw new Error('Tabella non disponibile: ' + t); const s = await schema(); if (!s[t]) throw new Error('Tabella inesistente: ' + t + '. Usa meridian_list_tables.'); }
const OPS = new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'in', 'is', 'cs', 'ov']);
function filterQs(filters: any[]) {
  const qs: string[] = [];
  for (const f of filters || []) {
    const col = String(f.col || f.column || ''), op = String(f.op || 'eq'); let val = f.val ?? f.value;
    if (!COLPATH.test(col)) throw new Error('Colonna non valida: ' + col);
    if (!OPS.has(op)) throw new Error('Operatore non valido: ' + op);
    if (op === 'in') val = '(' + (Array.isArray(val) ? val : [val]).map((x: any) => '"' + String(x).replace(/"/g, '') + '"').join(',') + ')';
    else if (op === 'cs' || op === 'ov') val = '{' + (Array.isArray(val) ? val : [val]).join(',') + '}';
    qs.push(encodeURIComponent(col) + '=' + op + '.' + encodeURIComponent(String(val)));
  }
  return qs;
}
const matchQs = (m: Record<string, unknown>) => Object.entries(m || {}).map(([k, v]) => { if (!IDENT.test(k)) throw new Error('Colonna non valida: ' + k); return k + '=eq.' + encodeURIComponent(String(v)); });

// ---------- contesto del professionista ----------
async function ctx(tok: string, uid: string) {
  const owners = await rest(tok, `team_members?member_id=eq.${uid}&status=eq.active&select=owner_id`).catch(() => []);
  return { uid, pros: [uid, ...(owners || []).map((o: any) => o.owner_id)] };
}
async function clientLink(tok: string, C: any, cid: string) {
  if (!/^[0-9a-f-]{36}$/i.test(cid || '')) throw new Error('client_id non valido (serve l\'UUID del cliente, da meridian_list_clients)');
  const r = await rest(tok, `coach_clients?client_id=eq.${cid}&pro_id=in.(${C.pros.join(',')})&select=client_id,pro_id,active`);
  if (!r || !r[0]) throw new Error('Cliente non trovato tra i tuoi clienti');
  return r[0];
}
const safe = async (p: Promise<any>) => { try { return strip(await p); } catch (e) { return { errore: String((e as Error).message || e) }; } };

// ---------- strumenti ----------
const RO = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const WR = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const TOOLS = [
  { name: 'meridian_whoami', title: 'Chi sono', description: 'Profilo del professionista collegato (nome, ruolo, numero di clienti). Chiamalo per primo.', inputSchema: { type: 'object', properties: {} }, annotations: RO },
  { name: 'meridian_list_clients', title: 'Elenco clienti', description: 'Elenco dei clienti del professionista con id (UUID), nome, stato, percorso, scadenza e prossima call. Usa search per filtrare per nome.', inputSchema: { type: 'object', properties: { search: { type: 'string', description: 'Parte del nome' }, include_inactive: { type: 'boolean', description: 'Includi ex clienti (default false)' } } }, annotations: RO },
  { name: 'meridian_client_overview', title: 'Scheda cliente completa', description: 'Tutti i dati principali di un cliente: profilo, scheda CRM, piano alimentare, integrazione, allenamenti attivi, mappa strategica, pesate, check-in/questionari recenti, progressi, dati wearable, obiettivi, task, appuntamenti e ultimi messaggi.', inputSchema: { type: 'object', properties: { client_id: { type: 'string' }, messages: { type: 'integer', description: 'Quanti messaggi recenti (default 20)' }, full: { type: 'boolean', description: 'true = piani, schede e mappa completi (può essere molto lungo); default riassunti' } }, required: ['client_id'] }, annotations: RO },
  { name: 'meridian_list_tables', title: 'Tabelle disponibili', description: 'Elenco delle tabelle di Meridian leggibili con le loro colonne, per usare meridian_query e meridian_write.', inputSchema: { type: 'object', properties: { filter: { type: 'string', description: 'Parte del nome tabella' } } }, annotations: RO },
  { name: 'meridian_query', title: 'Leggi una tabella', description: 'Lettura libera di una tabella (solo righe che il professionista può vedere nell\'app). filters: lista di {col, op, val}; op tra eq, neq, gt, gte, lt, lte, like, ilike, in, is, cs, ov. col accetta anche percorsi JSON (data->>campo).', inputSchema: { type: 'object', properties: { table: { type: 'string' }, select: { type: 'string', description: 'Colonne, default *' }, filters: { type: 'array', items: { type: 'object', properties: { col: { type: 'string' }, op: { type: 'string' }, val: {} }, required: ['col'] } }, order: { type: 'string', description: 'es. created_at.desc' }, limit: { type: 'integer', description: 'default 50, massimo 500' } }, required: ['table'] }, annotations: RO },
  { name: 'meridian_get_messages', title: 'Messaggi con un cliente', description: 'Conversazione con un cliente, dal più recente.', inputSchema: { type: 'object', properties: { client_id: { type: 'string' }, limit: { type: 'integer', description: 'default 50' }, before: { type: 'string', description: 'Solo messaggi prima di questa data ISO' } }, required: ['client_id'] }, annotations: RO },
  { name: 'meridian_send_message', title: 'Invia messaggio a un cliente', description: 'Invia un messaggio nella chat del cliente a nome del professionista (etichettato come scritto con l\'AI). Prima chiamata con confirm=false: restituisce l\'anteprima. Mostra il testo all\'utente e richiama con confirm=true SOLO dopo il suo ok esplicito.', inputSchema: { type: 'object', properties: { client_id: { type: 'string' }, text: { type: 'string' }, confirm: { type: 'boolean' } }, required: ['client_id', 'text'] }, annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true } },
  { name: 'meridian_save_meal_plan', title: 'Salva piano alimentare', description: 'Crea o sostituisce il piano alimentare del cliente (la versione precedente resta nello storico dell\'app). Leggi prima il piano attuale con meridian_client_overview e mantieni la stessa struttura JSON: {kcal,p,c,f,meals:[{n,t,kcal,p,c,f,note,...}],...}.', inputSchema: { type: 'object', properties: { client_id: { type: 'string' }, plan: { type: 'object' } }, required: ['client_id', 'plan'] }, annotations: WR },
  { name: 'meridian_save_supp_plan', title: 'Salva piano integrazione', description: 'Crea o sostituisce il piano di integrazione del cliente (storico conservato dall\'app). Mantieni la struttura esistente: {note, items:[{name, dose, timing, why, ...}]}.', inputSchema: { type: 'object', properties: { client_id: { type: 'string' }, plan: { type: 'object' } }, required: ['client_id', 'plan'] }, annotations: WR },
  { name: 'meridian_save_workout', title: 'Crea o modifica allenamento', description: 'Senza workout_id crea una nuova scheda di allenamento per il cliente; con workout_id modifica quella esistente (solo i campi passati). items è la lista esercizi come nelle schede esistenti ({ex: id esercizio di libreria o name, sets, reps, rest, rpe, load, note, weeks:[...]}): leggi prima una scheda esistente con meridian_query su workouts. archived=true archivia la scheda.', inputSchema: { type: 'object', properties: { workout_id: { type: 'integer' }, client_id: { type: 'string' }, name: { type: 'string' }, note: { type: 'string' }, items: { type: 'array', items: { type: 'object' } }, weeks: { type: 'integer' }, start_date: { type: 'string' }, cycle: { type: 'object' }, archived: { type: 'boolean' } } }, annotations: WR },
  { name: 'meridian_save_map', title: 'Aggiorna mappa strategica', description: 'Sostituisce i dati della mappa strategica del cliente e registra una versione (motivo obbligatorio). Leggi prima la mappa attuale e modificala mantenendo la struttura.', inputSchema: { type: 'object', properties: { client_id: { type: 'string' }, data: { type: 'object' }, reason: { type: 'string' } }, required: ['client_id', 'data', 'reason'] }, annotations: WR },
  { name: 'meridian_write', title: 'Scrittura generica', description: 'Inserisce, modifica o elimina righe in una tabella (es. appointments, client_tasks, client_goals, client_records, client_events, nutrition_templates, workout_templates, exercises, forms, form_assign, flows). Valgono i permessi dell\'app. update e delete richiedono match ({colonna: valore}); delete richiede confirm=true dopo l\'ok esplicito dell\'utente.', inputSchema: { type: 'object', properties: { table: { type: 'string' }, action: { type: 'string', enum: ['insert', 'update', 'delete'] }, values: { description: 'Oggetto (o lista per insert)' }, match: { type: 'object' }, confirm: { type: 'boolean' } }, required: ['table', 'action'] }, annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false } },
];

async function callTool(name: string, a: any, tok: string, uid: string) {
  a = a || {};
  const C = await ctx(tok, uid);
  const pros = C.pros.join(',');
  switch (name) {
    case 'meridian_whoami': {
      const p = await rest(tok, `profiles?id=eq.${uid}&select=id,name,role,company_name,account_type,created_at`);
      const n = await rest(tok, `coach_clients?pro_id=in.(${pros})&active=eq.true&select=client_id`, { headers: { prefer: 'count=exact' } });
      return { profilo: p && p[0], clienti_attivi: (n || []).length, nota: 'Meridian: app di coaching (nutrizione, allenamento, integrazione, mappe strategiche, check-in, chat). Rispondi in italiano.' };
    }
    case 'meridian_list_clients': {
      let cc = await rest(tok, `coach_clients?pro_id=in.(${pros})&select=client_id,pro_id,active,ctype,notes,updated_at`);
      if (!a.include_inactive) cc = cc.filter((r: any) => r.active !== false);
      const ids = cc.map((r: any) => r.client_id);
      const prof: any[] = [], recs: any[] = [];
      for (let i = 0; i < ids.length; i += 80) {
        const part = ids.slice(i, i + 80).join(',');
        prof.push(...await rest(tok, `profiles?id=in.(${part})&select=id,name,created_at,deleted_at`));
        recs.push(...await rest(tok, `client_records?client_id=in.(${part})&select=client_id,name,email,phone,status,semaforo,percorso,start_date,end_date,next_call,last_check`).catch(() => []));
      }
      const P = new Map(prof.map(p => [p.id, p])), R = new Map(recs.map(r => [r.client_id, r]));
      let out = cc.map((r: any) => { const p: any = P.get(r.client_id) || {}, x: any = R.get(r.client_id) || {}; return { client_id: r.client_id, nome: p.name || x.name || null, attivo: r.active !== false, tipo: r.ctype, stato: x.status, semaforo: x.semaforo, percorso: x.percorso, inizio: x.start_date, scadenza: x.end_date, prossima_call: x.next_call, ultimo_check: x.last_check, email: x.email, telefono: x.phone, note: r.notes }; });
      if (a.search) { const q = String(a.search).toLowerCase(); out = out.filter((o: any) => String(o.nome || '').toLowerCase().includes(q)); }
      out.sort((x: any, y: any) => String(x.nome || '').localeCompare(String(y.nome || '')));
      return { totale: out.length, clienti: out };
    }
    case 'meridian_client_overview': {
      const cid = a.client_id; const L = await clientLink(tok, C, cid);
      const nm = Math.min(Number(a.messages) || 20, 200);
      const q = (p: string) => safe(rest(tok, p));
      const [profilo, crm, piano, integrazione, allenamenti, mappa, pesate, checkin, progressi, wearable, obiettivi, task, appuntamenti, messaggi, eventi, cal_cfg, macro] = await Promise.all([
        q(`profiles?id=eq.${cid}&select=id,name,info,created_at,client_plan,client_plan_until`),
        q(`client_records?client_id=eq.${cid}&select=*`),
        q(`meal_plans?client_id=eq.${cid}&select=plan,updated_at`),
        q(`supp_plans?client_id=eq.${cid}&select=plan,updated_at`),
        q(`workouts?client_id=eq.${cid}&archived=not.is.true&select=id,name,note,items,weeks,start_date,cycle,pos,updated_at&order=pos.asc`),
        q(`maps?client_id=eq.${cid}&select=data,updated_at`),
        q(`weigh_ins?client_id=eq.${cid}&select=day,kg&order=day.desc&limit=30`),
        q(`form_assign?client_id=eq.${cid}&select=id,title,kind,status,questions,answers,due_date,done_at,created_at&order=created_at.desc&limit=6`),
        q(`progress_entries?client_id=eq.${cid}&select=day,metrics,note,source&order=day.desc&limit=10`),
        q(`wearable_daily?patient_id=eq.${cid}&select=day,provider,steps,sleep_min,sleep_score,hrv_ms,resting_hr,readiness,weight_kg,calories&order=day.desc&limit=14`),
        q(`client_goals?client_id=eq.${cid}&select=*&order=created_at.desc&limit=20`),
        q(`client_tasks?client_id=eq.${cid}&select=id,title,due,done_at,note&order=created_at.desc&limit=20`),
        q(`appointments?client_id=eq.${cid}&select=id,title,kind,starts_at,ends_at,status,note&order=starts_at.desc&limit=10`),
        q(`messages?client_id=eq.${cid}&select=id,sender,sender_type,body,kind,transcript,file_name,created_at,read_at&order=created_at.desc&limit=${nm}`),
        q(`client_events?client_id=eq.${cid}&select=kind,title,body,day&order=day.desc&limit=20`),
        q(`adapt_cfg?client_id=eq.${cid}&select=*`),
        q(`macro_checks?client_id=eq.${cid}&select=week,kcal,p,c,f,status&order=week.desc&limit=6`),
      ]);
      const full = a.full === true;
      const H = (t: string) => `meridian_query table=${t} filters=[{col:client_id,op:eq,val:${cid}}]`;
      const wk = Array.isArray(allenamenti) && !full ? allenamenti.map((w: any) => ({ id: w.id, name: w.name, note: w.note, weeks: w.weeks, start_date: w.start_date, esercizi: Array.isArray(w.items) ? w.items.length : 0, aggiornato: w.updated_at })) : allenamenti;
      const out: any = { piano: full ? piano : mealSummary(piano), integ: full ? integrazione : cap(integrazione, 12000, H('supp_plans')), wk, mappa: full ? mappa : cap(mappa, 15000, H('maps')), checkin: full ? checkin : cap(checkin, 15000, H('form_assign')) };
      if (Array.isArray(messaggi)) messaggi.forEach((m: any) => { m.da = m.sender === cid ? 'cliente' : (m.sender_type === 'ai' ? 'coach (AI)' : 'coach'); delete m.sender; });
      return { client_id: cid, pro_id: L.pro_id, attivo: L.active !== false, profilo, crm, piano_alimentare: out.piano, integrazione: out.integ, allenamenti: out.wk, allenamenti_dettaglio: full ? undefined : 'esercizi completi: meridian_query table=workouts filters=[{col:id,op:eq,val:<id>}]', mappa_strategica: out.mappa, pesate, checkin_questionari: out.checkin, progressi, wearable, obiettivi, task, appuntamenti, eventi, macro_adattivi: { config: cal_cfg, controlli: macro }, messaggi_recenti: messaggi };
    }
    case 'meridian_list_tables': {
      const s = await schema(); const f = String(a.filter || '').toLowerCase();
      return Object.fromEntries(Object.entries(s).filter(([t]) => !f || t.includes(f)).map(([t, c]) => [t, c.join(', ')]));
    }
    case 'meridian_query': {
      await checkTable(a.table);
      const sel = String(a.select || '*'); if (!/^[a-zA-Z0-9_,*()!:.\->\s]+$/.test(sel)) throw new Error('select non valido');
      const qs = ['select=' + encodeURIComponent(sel.replace(/\s+/g, '')), ...filterQs(a.filters)];
      if (a.order) { if (!/^[a-z_][a-z0-9_]*(\.(asc|desc))?(\.nulls(first|last))?(,[a-z_][a-z0-9_]*(\.(asc|desc))?)*$/i.test(a.order)) throw new Error('order non valido'); qs.push('order=' + a.order); }
      qs.push('limit=' + Math.min(Math.max(Number(a.limit) || 50, 1), 500));
      const rows = await rest(tok, a.table + '?' + qs.join('&'));
      return { righe: rows.length, dati: strip(rows) };
    }
    case 'meridian_get_messages': {
      await clientLink(tok, C, a.client_id);
      const lim = Math.min(Number(a.limit) || 50, 500);
      const rows = await rest(tok, `messages?client_id=eq.${a.client_id}${a.before ? '&created_at=lt.' + encodeURIComponent(a.before) : ''}&select=id,sender,sender_type,body,kind,transcript,file_name,created_at,read_at&order=created_at.desc&limit=${lim}`);
      return rows.map((m: any) => ({ id: m.id, da: m.sender === a.client_id ? 'cliente' : (m.sender_type === 'ai' ? 'coach (AI)' : 'coach'), testo: m.body || m.transcript || (m.file_name ? '[file ' + m.file_name + ']' : m.kind === 'audio' ? '[vocale]' : ''), quando: m.created_at, letto: m.read_at }));
    }
    case 'meridian_send_message': {
      const L = await clientLink(tok, C, a.client_id);
      const body = String(a.text || '').trim().slice(0, 4000); if (!body) throw new Error('Testo vuoto');
      const p = await rest(tok, `profiles?id=eq.${a.client_id}&select=name`).catch(() => []);
      if (a.confirm !== true) return { anteprima: true, destinatario: (p[0] && p[0].name) || a.client_id, testo: body, istruzioni: 'Messaggio NON inviato. Mostra destinatario e testo all\'utente e richiama con confirm=true solo dopo il suo ok esplicito.' };
      const r = await rest(tok, 'messages?select=id,created_at', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ client_id: a.client_id, pro_id: L.pro_id, sender: uid, body, sender_type: 'ai' }) });
      return { inviato: true, a: (p[0] && p[0].name) || a.client_id, id: r[0] && r[0].id, quando: r[0] && r[0].created_at };
    }
    case 'meridian_save_meal_plan':
    case 'meridian_save_supp_plan': {
      const L = await clientLink(tok, C, a.client_id);
      if (!a.plan || typeof a.plan !== 'object') throw new Error('plan mancante');
      const t = name === 'meridian_save_meal_plan' ? 'meal_plans' : 'supp_plans';
      await rest(tok, t + '?on_conflict=client_id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ client_id: a.client_id, pro_id: L.pro_id, plan: a.plan, updated_at: new Date().toISOString() }) });
      return { salvato: true, tabella: t, client_id: a.client_id, nota: 'La versione precedente è nello storico piani dell\'app.' };
    }
    case 'meridian_save_workout': {
      const now = new Date().toISOString();
      const pick: any = {}; for (const k of ['name', 'note', 'items', 'weeks', 'start_date', 'cycle', 'archived']) if (a[k] !== undefined) pick[k] = a[k];
      if (a.workout_id) {
        const w = await rest(tok, `workouts?id=eq.${Number(a.workout_id)}&select=id,client_id,pro_id`);
        if (!w[0] || !C.pros.includes(w[0].pro_id)) throw new Error('Allenamento non trovato');
        const r = await rest(tok, `workouts?id=eq.${Number(a.workout_id)}&select=id,name,updated_at`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ ...pick, updated_at: now }) });
        return { modificato: true, allenamento: r[0] };
      }
      const L = await clientLink(tok, C, a.client_id);
      if (!pick.name) throw new Error('name obbligatorio per una nuova scheda');
      const last = await rest(tok, `workouts?client_id=eq.${a.client_id}&select=pos&order=pos.desc.nullslast&limit=1`).catch(() => []);
      const row = { pro_id: L.pro_id, client_id: a.client_id, items: [], archived: false, pos: ((last[0] && last[0].pos) || 0) + 1, ...pick, src: 'claude', created_at: now, updated_at: now };
      const r = await rest(tok, 'workouts?select=id,name', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify(row) });
      return { creato: true, allenamento: r[0] };
    }
    case 'meridian_save_map': {
      const L = await clientLink(tok, C, a.client_id);
      if (!a.data || typeof a.data !== 'object') throw new Error('data mancante');
      await rest(tok, 'maps?on_conflict=client_id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ client_id: a.client_id, pro_id: L.pro_id, data: a.data, updated_by: uid, updated_at: new Date().toISOString() }) });
      const v = await safe(rest(tok, 'map_versions', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ client_id: a.client_id, pro_id: L.pro_id, by_kind: 'ai', reason: String(a.reason || 'Modifica da Claude').slice(0, 500), sources: ['claude'], data: a.data }) }));
      return { salvata: true, versione: v && v.errore ? 'non registrata: ' + v.errore : 'registrata' };
    }
    case 'meridian_write': {
      await checkTable(a.table);
      const t = a.table, act = a.action;
      if (act === 'insert') {
        if (!a.values || typeof a.values !== 'object') throw new Error('values mancante');
        const r = await rest(tok, t, { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify(a.values) });
        return { inserite: r.length, righe: strip(r) };
      }
      const m = matchQs(a.match); if (!m.length) throw new Error('match obbligatorio per update/delete');
      if (act === 'update') {
        if (!a.values || typeof a.values !== 'object' || Array.isArray(a.values)) throw new Error('values mancante');
        const r = await rest(tok, t + '?' + m.join('&'), { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify(a.values) });
        return { modificate: r.length, righe: strip(r) };
      }
      if (act === 'delete') {
        const prev = await rest(tok, t + '?' + m.join('&') + '&limit=21');
        if (a.confirm !== true) return { anteprima: true, righe_da_eliminare: prev.length > 20 ? 'più di 20' : prev.length, esempio: strip(prev.slice(0, 5)), istruzioni: 'Nulla eliminato. Chiedi conferma all\'utente e richiama con confirm=true.' };
        if (prev.length > 20) throw new Error('Troppe righe (più di 20): restringi match');
        const r = await rest(tok, t + '?' + m.join('&'), { method: 'DELETE', headers: { prefer: 'return=representation' } });
        return { eliminate: r.length };
      }
      throw new Error('action non valida');
    }
  }
  throw new Error('Strumento sconosciuto: ' + name);
}

const INSTRUCTIONS = 'Meridian è l\'app di coaching del professionista collegato (nutrizione, allenamento, integrazione, mappe strategiche, check-in, chat con i clienti). Parti da meridian_whoami e meridian_list_clients, poi meridian_client_overview per un cliente. Prima di modificare un piano leggi quello attuale e mantieni la struttura JSON. Non inviare messaggi ai clienti né eliminare dati senza l\'ok esplicito dell\'utente (confirm=true). Rispondi in italiano.';

async function rpc(msg: any, conn: any, state: { tok?: string }) {
  const id = msg.id, m = msg.method;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
  if (m === 'initialize') {
    const pv = msg.params && msg.params.protocolVersion;
    return ok({ protocolVersion: VERSIONS.includes(pv) ? pv : VERSIONS[1], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'meridian', title: 'Meridian', version: '1.0.1' }, instructions: INSTRUCTIONS });
  }
  if (m === 'ping') return ok({});
  if (m === 'tools/list') return ok({ tools: TOOLS });
  if (m === 'resources/list') return ok({ resources: [] });
  if (m === 'resources/templates/list') return ok({ resourceTemplates: [] });
  if (m === 'prompts/list') return ok({ prompts: [] });
  if (m === 'tools/call') {
    const nm = msg.params && msg.params.name;
    try {
      if (!state.tok) state.tok = await userToken(conn.user_id);
      const allowed = await rest(state.tok, 'rpc/mcp_allowed', { method: 'POST', body: '{}' });
      if (allowed !== true) return ok({ content: [{ type: 'text', text: 'Il connettore Meridian non è attivo per questo account (serve il piano con AI).' }], isError: true });
      const res = await callTool(nm, msg.params.arguments, state.tok, conn.user_id);
      let text = JSON.stringify(res); if (text.length > 120000) text = text.slice(0, 120000) + ' …[TRONCATO a 120000 caratteri: usa select con meno colonne, filtri o limit più piccoli]';
      return ok({ content: [{ type: 'text', text }] });
    } catch (e) {
      return ok({ content: [{ type: 'text', text: 'Errore: ' + String((e as Error).message || e) }], isError: true });
    }
  }
  if (id === undefined || id === null) return null; // notifica
  return err(-32601, 'Metodo non supportato: ' + m);
}

// ---------- OAuth ----------
function okRedirect(u: string) { try { const x = new URL(u); return x.protocol === 'https:' || (x.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(x.hostname)); } catch { return false; } }
function page(title: string, body: string, s = 400) {
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:16px system-ui;max-width:520px;margin:60px auto;padding:0 20px;color:#0B0D12"><h2 style="color:#1572E8">Meridian</h2><h3>${title}</h3><p>${body}</p></body>`, { status: s, headers: { 'content-type': 'text/html; charset=utf-8', ...CORS } });
}
async function readForm(req: Request) {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('application/json')) return await req.json().catch(() => ({}));
  const t = await req.text(); return Object.fromEntries(new URLSearchParams(t));
}
async function issueTokens(connId: string | null, uid: string, clientName: string) {
  const at = 'mrdat_' + rand(), rt = 'mrdrt_' + rand();
  const row = { token_hash: await sha256hex(at), refresh_hash: await sha256hex(rt), token_exp: new Date(Date.now() + ACCESS_TTL).toISOString(), last_used_at: new Date().toISOString() };
  if (connId) await srv(`mcp_conns?id=eq.${connId}`, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(row) });
  else await srv('mcp_conns', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ ...row, user_id: uid, kind: 'oauth', label: clientName || 'Claude', client_name: clientName || 'Claude', prefix: at.slice(0, 10) }) });
  return { access_token: at, token_type: 'Bearer', expires_in: Math.floor(ACCESS_TTL / 1000), refresh_token: rt, scope: 'meridian' };
}

async function oauth(req: Request, sub: string, B: ReturnType<typeof bases>) {
  if (sub === 'register' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    const uris: string[] = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String) : [];
    if (!uris.length || !uris.every(okRedirect)) return J({ error: 'invalid_redirect_uri', error_description: 'redirect_uris https obbligatori' }, 400);
    const client_id = 'mcpc_' + rand(16);
    const name = String(b.client_name || 'App esterna').slice(0, 80);
    await srv('mcp_oauth_clients', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ client_id, client_name: name, redirect_uris: uris }) });
    return J({ client_id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name, redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }, 201);
  }
  if (sub === 'authorize' && req.method === 'GET') {
    const u = new URL(req.url), p = u.searchParams;
    const cid = p.get('client_id') || '', ru = p.get('redirect_uri') || '';
    const cl = cid ? (await srv(`mcp_oauth_clients?client_id=eq.${encodeURIComponent(cid)}&select=client_id,client_name,redirect_uris`))[0] : null;
    if (!cl) return page('Collegamento non valido', 'App non registrata: rimuovi il connettore e aggiungilo di nuovo.');
    const redirect = ru || (cl.redirect_uris.length === 1 ? cl.redirect_uris[0] : '');
    if (!redirect || !cl.redirect_uris.includes(redirect)) return page('Collegamento non valido', 'Indirizzo di ritorno non riconosciuto.');
    const back = (e: string, d: string) => { const x = new URL(redirect); x.searchParams.set('error', e); x.searchParams.set('error_description', d); if (p.get('state')) x.searchParams.set('state', p.get('state')!); return Response.redirect(x.toString(), 302); };
    if ((p.get('response_type') || 'code') !== 'code') return back('unsupported_response_type', 'solo code');
    const ch = p.get('code_challenge') || '';
    if (!ch || (p.get('code_challenge_method') || 'S256') !== 'S256') return back('invalid_request', 'PKCE S256 obbligatorio');
    const r = await srv('mcp_oauth_reqs?select=id', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ client_id: cid, redirect_uri: redirect, code_challenge: ch, state: p.get('state'), scope: p.get('scope'), resource: p.get('resource') }) });
    return new Response(null, { status: 302, headers: { location: B.pub + '/?mcp_auth=' + r[0].id, ...CORS } });
  }
  if (sub === 'token' && req.method === 'POST') {
    const b: any = await readForm(req);
    let clientId = b.client_id || '';
    const ah = req.headers.get('authorization') || '';
    if (!clientId && ah.startsWith('Basic ')) { try { clientId = decodeURIComponent(atob(ah.slice(6)).split(':')[0]); } catch { /* */ } }
    const bad = (e: string, d: string) => J({ error: e, error_description: d }, 400);
    if (b.grant_type === 'authorization_code') {
      if (!b.code || !b.code_verifier) return bad('invalid_request', 'code e code_verifier obbligatori');
      const h = await sha256hex(String(b.code));
      const rq = (await srv(`mcp_oauth_reqs?code_hash=eq.${h}&select=*`))[0];
      if (!rq || rq.used_at || !rq.approved_at || new Date(rq.expires_at).getTime() < Date.now()) return bad('invalid_grant', 'codice non valido o scaduto');
      if (clientId && clientId !== rq.client_id) return bad('invalid_grant', 'client diverso');
      if (b.redirect_uri && b.redirect_uri !== rq.redirect_uri) return bad('invalid_grant', 'redirect_uri diverso');
      if (await sha256b64url(String(b.code_verifier)) !== rq.code_challenge) return bad('invalid_grant', 'PKCE non valido');
      const upd = await srv(`mcp_oauth_reqs?id=eq.${rq.id}&used_at=is.null&select=id`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ used_at: new Date().toISOString() }) });
      if (!upd.length) return bad('invalid_grant', 'codice già usato');
      const cl = (await srv(`mcp_oauth_clients?client_id=eq.${encodeURIComponent(rq.client_id)}&select=client_name`))[0];
      return J(await issueTokens(null, rq.user_id, cl && cl.client_name));
    }
    if (b.grant_type === 'refresh_token') {
      if (!b.refresh_token) return bad('invalid_request', 'refresh_token obbligatorio');
      const h = await sha256hex(String(b.refresh_token));
      const c = (await srv(`mcp_conns?refresh_hash=eq.${h}&revoked_at=is.null&kind=eq.oauth&select=id,user_id,client_name,created_at`))[0];
      if (!c || Date.now() - new Date(c.created_at).getTime() > REFRESH_TTL * 4) return bad('invalid_grant', 'refresh_token non valido o revocato');
      return J(await issueTokens(c.id, c.user_id, c.client_name));
    }
    return bad('unsupported_grant_type', 'grant_type non supportato');
  }
  return J({ error: 'not_found' }, 404);
}

function asMeta(B: ReturnType<typeof bases>) {
  return {
    issuer: B.issuer,
    authorization_endpoint: B.oauth + '/authorize',
    token_endpoint: B.oauth + '/token',
    registration_endpoint: B.oauth + '/register',
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    scopes_supported: ['meridian'],
    service_documentation: PUBLIC,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?mcp/, '') || '/';
  const B = bases(req);
  try {
    if (path.startsWith('/.well-known/oauth-protected-resource'))
      return J({ resource: B.resource, authorization_servers: [B.issuer], bearer_methods_supported: ['header'], scopes_supported: ['meridian'], resource_name: 'Meridian', resource_documentation: PUBLIC });
    if (path.startsWith('/.well-known/oauth-authorization-server') || path.startsWith('/.well-known/openid-configuration'))
      return J({ ...asMeta(B), subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'] });
    if (path.startsWith('/oauth/')) return await oauth(req, path.slice(7), B);

    // endpoint MCP: "/" oppure "/k/<chiave>"
    const km = path.match(/^\/k\/(mrd_[0-9a-f]+)\/?$/);
    if (path !== '/' && !km) return J({ error: 'not_found' }, 404);
    const ah = req.headers.get('authorization') || '';
    const tok = km ? km[1] : (ah.match(/^Bearer\s+(.+)$/i) || [])[1] || '';
    const conn = await connFromToken(tok.trim());
    const wa = `Bearer resource_metadata="${B.prm}"` + (tok ? ', error="invalid_token"' : '');
    if (!conn) return J({ jsonrpc: '2.0', id: null, error: { code: -32001, message: tok ? 'Chiave o accesso non valido o revocato' : 'Autenticazione richiesta' } }, 401, { 'www-authenticate': wa });
    if (req.method === 'GET') return new Response('Server MCP Meridian: usa POST (Streamable HTTP, senza SSE).', { status: 405, headers: { allow: 'POST', ...CORS } });
    if (req.method === 'DELETE') return new Response(null, { status: 204, headers: CORS });
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: CORS });
    const body = await req.json().catch(() => undefined);
    if (body === undefined) return J({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON non valido' } }, 400);
    const state: { tok?: string } = {};
    if (Array.isArray(body)) {
      const out = (await Promise.all(body.map(m => rpc(m, conn, state)))).filter(Boolean);
      return out.length ? J(out) : new Response(null, { status: 202, headers: CORS });
    }
    const out = await rpc(body, conn, state);
    return out ? J(out) : new Response(null, { status: 202, headers: CORS });
  } catch (e) {
    console.error('mcp', e);
    return J({ jsonrpc: '2.0', id: null, error: { code: -32603, message: String((e as Error).message || e) } }, 500);
  }
});
