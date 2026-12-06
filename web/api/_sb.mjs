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
