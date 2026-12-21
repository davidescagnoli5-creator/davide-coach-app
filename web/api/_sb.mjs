// Supabase lato server: si usa il token dell'utente, quindi valgono le stesse regole di accesso (RLS) del browser.
export const SB = process.env.SUPABASE_URL || 'https://cprxonxsgbtfdvszyais.supabase.co';
export const KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ';
export const hdr = token => ({ apikey: KEY, authorization: 'Bearer ' + token });
export function tokenOf(req) { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : ''; }
export async function userOf(token) {
  if (!token) return null;
  const r = await fetch(`${SB}/auth/v1/user`, { headers: hdr(token) });
  return r.ok ? r.json() : null;
}
export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let s = ''; for await (const c of req) s += c; try { return JSON.parse(s || '{}'); } catch (e) { return {}; }
}

// GDPR: il cliente ha dato il consenso all'uso dell'AI sui suoi dati (e quello sui dati di salute)?
// Lo decide il database (rpc ai_allowed) con il token di chi chiama: il cliente stesso o il suo coach.
// Se la funzione non esiste ancora (SQL step 23 non applicato) non blocca, per non rompere l'app durante l'aggiornamento.
export async function aiAllowed(token, clientId) {
  if (!token) return false;
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/ai_allowed`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json' }, body: JSON.stringify(clientId ? { p_client: clientId } : {}) });
    if (r.status === 404) return true;
    if (!r.ok) { const j = await r.json().catch(() => ({})); return j && j.code === 'PGRST202'; }
    return (await r.json()) === true;
  } catch (e) { return false; }
}
// Il coach usa l'AI sui dati dei suoi clienti anche senza il consenso AI del cliente (scelta di Davide 13/12, come fa già l'assistente Dave).
// Chi chiama dev'essere il professionista del cliente (profiles.pro_id) o un suo collaboratore attivo; letture con il suo token (RLS).
// I dati inviati restano senza nome né identificativi (pseudonimi).
export async function coachOf(token, clientId) {
  if (!token || !clientId || !/^[0-9a-f-]{36}$/i.test(String(clientId))) return false;
  try {
    const u = await userOf(token); if (!u) return false;
    const r = await fetch(`${SB}/rest/v1/profiles?or=(id.eq.${u.id},id.eq.${clientId})&select=id,role,pro_id`, { headers: hdr(token) });
    if (!r.ok) return false; const rows = await r.json();
    const me = rows.find(x => x.id === u.id), cl = rows.find(x => x.id === clientId);
    if (!me || me.role !== 'pro' || !cl || cl.id === u.id || !cl.pro_id) return false;
    if (cl.pro_id === u.id) return true; // cliente suo
    // collaboratore attivo del titolare del cliente
    const t = await fetch(`${SB}/rest/v1/team_members?member_id=eq.${u.id}&owner_id=eq.${cl.pro_id}&status=eq.active&select=owner_id&limit=1`, { headers: hdr(token) });
    return t.ok && (await t.json()).length > 0;
  } catch (e) { return false; }
}
// AI del coach su un cliente: consenso del cliente oppure coach di quel cliente
export async function coachAiOk(token, clientId) { return (await aiAllowed(token, clientId)) || (await coachOf(token, clientId)); }
// AI solo nei piani a pagamento (rpc ai_plan_ok, step 26). Funzione mancante: non blocca durante l'aggiornamento.
export async function planOk(token) {
  if (!token) return false;
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/ai_plan_ok`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json' }, body: '{}' });
    if (r.status === 404) return true;
    if (!r.ok) { const j = await r.json().catch(() => ({})); return j && j.code === 'PGRST202'; }
    return (await r.json()) === true;
  } catch (e) { return false; }
}
export const NO_PLAN = 'L\'assistente AI è incluso nei piani a pagamento (Pro, Studio, Team o modulo AI su Start).';
export const NO_AI = 'Il cliente non ha dato il consenso all\'uso dell\'AI sui suoi dati. Può attivarlo da Account → Privacy e dati.';
export const NO_AI_ME = 'Per usare le funzioni AI attiva il consenso da Account → Privacy e dati.';

// Owner (Davide): flag sul profilo / rpc is_owner, più i suoi due account (professionista e cliente).
// Serve a instradare le sue richieste AI sul percorso gratuito dedicato, senza limiti di piano né quota condivisa.
const OWNER_EMAILS = ['dsmultiverse26@gmail.com', 'back2bro25@gmail.com'];
export async function isOwner(token) {
  if (!token) return false;
  try {
    const u = await userOf(token);
    if (u && OWNER_EMAILS.includes(String(u.email || '').toLowerCase())) return true;
    const r = await fetch(`${SB}/rest/v1/rpc/is_owner`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json' }, body: '{}' });
    if (r.ok) return (await r.json()) === true;
    if (!u) return false;
    const p = await fetch(`${SB}/rest/v1/profiles?id=eq.${u.id}&select=is_owner`, { headers: hdr(token) });
    return p.ok && ((await p.json())[0] || {}).is_owner === true;
  } catch (e) { return false; }
}
