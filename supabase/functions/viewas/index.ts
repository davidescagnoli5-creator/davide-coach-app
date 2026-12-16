// Edge Function "viewas" (verify_jwt: true). "Vedi come il cliente": il professionista entra nell'app
// esattamente come la vede un suo cliente, in SOLA LETTURA (SQL step 60 = supabase/viewas-step60.sql).
// POST { action: 'start', client_id }  con il token del coach
//   1) chi chiama dev'essere il coach del cliente o un collaboratore del suo team (rpc viewas_can, col token del coach)
//   2) crea una sessione del cliente (link magico generato e consumato qui: nessuna email parte)
//   3) registra la sessione in viewas_sessions: da quel momento il database rifiuta ogni scrittura fatta con quella sessione
//   4) rimette "ultimo accesso" ed "email confermata" del cliente com'erano (la vista non è un accesso del cliente)
//   -> { access_token, refresh_token, expires_at, session_id, safe: [funzioni di sola lettura], name }
// POST { action: 'end', session_id } con il token del coach: revoca subito la sessione aperta per la vista.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const admin = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const claims = (jwt: string) => { try { const p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(p + '='.repeat((4 - p.length % 4) % 4))); } catch { return {}; } };

async function mint(coachId: string, clientId: string) {
  const { data: u, error: ue } = await admin.auth.admin.getUserById(clientId);
  if (ue || !u || !u.user) return { err: 'noaccount', msg: 'Questo cliente non ha ancora un account: entrerà nell\'app al primo accesso.' };
  if (!u.user.email) return { err: 'noemail', msg: 'Questo cliente non ha un\'email collegata all\'account.' };
  const { data: snap } = await admin.rpc('viewas_snapshot', { p_uid: clientId });
  const { data: link, error: le } = await admin.auth.admin.generateLink({ type: 'magiclink', email: u.user.email });
  if (le || !link || !link.properties || !link.properties.hashed_token) return { err: 'link', msg: 'Non riesco ad aprire la vista: ' + (le ? le.message : 'link mancante') };
  const anon = createClient(URL_SB, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: v, error: ve } = await anon.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'magiclink' });
  if (ve || !v || !v.session) { if (snap) await admin.rpc('viewas_restore', { p_uid: clientId, p_snap: snap }); return { err: 'verify', msg: 'Non riesco ad aprire la vista: ' + (ve ? ve.message : 'sessione mancante') }; }
  const s = v.session, sid = claims(s.access_token).session_id;
  // registrazione PRIMA di restituire il token: se fallisce la sessione viene chiusa e non esce di qui
  const { error: ie } = sid ? await admin.from('viewas_sessions').insert({ session_id: sid, coach_id: coachId, client_id: clientId }) : { error: { message: 'session_id mancante' } };
  if (snap) await admin.rpc('viewas_restore', { p_uid: clientId, p_snap: snap });
  if (ie) { try { await admin.rpc('viewas_end', { p_session: sid, p_coach: coachId }); } catch (_) { /* niente */ } await admin.auth.admin.signOut(s.access_token, 'local').catch(() => {}); return { err: 'register', msg: 'Vista non disponibile: manca il passaggio SQL 60. ' + ie.message }; }
  const { data: safe } = await admin.rpc('viewas_safe_rpcs');
  const { data: p } = await admin.from('profiles').select('name').eq('id', clientId).maybeSingle();
  return { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, session_id: sid, safe: safe || [], name: (p && p.name) || '', client_id: clientId };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'Usa POST' }, 405);
  const auth = req.headers.get('Authorization') || '';
  const user = createClient(URL_SB, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: me } = await user.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (!me || !me.user) return J({ error: 'Sessione scaduta: esci e rientra.' }, 401);
  let body: Record<string, string> = {}; try { body = await req.json(); } catch (_) { /* vuoto */ }
  if (body.action === 'end') {
    if (!body.session_id) return J({ ok: false });
    const { data } = await admin.rpc('viewas_end', { p_session: body.session_id, p_coach: me.user.id });
    return J({ ok: !!data });
  }
  const cid = String(body.client_id || '');
  if (!/^[0-9a-f-]{36}$/i.test(cid)) return J({ error: 'Cliente non valido' }, 400);
  const { data: can, error: ce } = await user.rpc('viewas_can', { p_client: cid });
  if (ce) return J({ error: 'Vista non disponibile: manca il passaggio SQL 60.', code: 'nosql' }, 503);
  if (!can) return J({ error: 'Puoi vedere l\'app solo come i tuoi clienti.' }, 403);
  const r = await mint(me.user.id, cid);
  if ('err' in r) return J({ error: r.msg, code: r.err }, r.err === 'noaccount' || r.err === 'noemail' ? 404 : 500);
  return J(r);
});
