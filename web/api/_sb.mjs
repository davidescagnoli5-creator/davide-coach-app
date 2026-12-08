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
