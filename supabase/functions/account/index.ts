// Edge Function "account" (verify_jwt: true). Cancellazione dell'account su richiesta dell'utente (GDPR art. 17).
// POST { action: 'delete', confirm: 'ELIMINA' } con il token dell'utente.
// 1) verifica chi chiama  2) un professionista con clienti non può cancellarsi da solo (i dati dei clienti dipendono dal suo account)
// 3) cancella i suoi file nello storage (cartelle che iniziano con il suo id, e per un cliente la conversazione <coach>/<cliente>)
// 4) cancella l'utente da auth: profiles e tutte le tabelle collegate si svuotano a cascata
// 5) annota nel registro privacy solo l'hash dell'id, mai email o nome.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(URL_SB, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const BUCKETS = ['voice', 'files', 'media', 'community', 'feedback', 'showcase', 'health', 'results']; // health: referti (thread funzioni competitor); results: foto approvate per la vetrina

// stesso hash di my_export: sha256 esadecimale dell'id
async function hash(s: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

// elenca tutti i file sotto una cartella (fino a 4 livelli)
async function walk(bucket: string, prefix: string, depth = 0): Promise<string[]> {
  if (depth > 4) return [];
  const out: string[] = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await sb.storage.from(bucket).list(prefix, { limit: 1000, offset: off });
    if (error || !data || !data.length) break;
    for (const e of data) {
      const p = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id) out.push(p); else out.push(...await walk(bucket, p, depth + 1));
    }
    if (data.length < 1000) break;
  }
  return out;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'usa POST' }, 405);
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const { data: u, error: ue } = await sb.auth.getUser(tok);
  if (ue || !u?.user) return J({ error: 'accesso richiesto' }, 401);
  const uid = u.user.id;
  const b = await req.json().catch(() => ({}));
  if (b.action !== 'delete') return J({ error: 'azione sconosciuta' }, 400);
  if (b.confirm !== 'ELIMINA') return J({ error: 'scrivi ELIMINA per confermare' }, 400);
  const { data: me } = await sb.from('profiles').select('id,role,pro_id').eq('id', uid).maybeSingle();
  if (me?.role === 'pro') {
    const { count } = await sb.from('profiles').select('id', { count: 'exact', head: true }).eq('pro_id', uid);
    if ((count || 0) > 0) return J({ error: `Hai ancora ${count} clienti collegati. Prima scarica i loro dati o trasferiscili a un altro professionista, poi scrivi al supporto dalla sezione Idee e segnalazioni: chiudiamo l'account a mano.` }, 409);
  }
  const h = await hash(uid);
  await sb.from('privacy_log').insert({ user_hash: h, event: 'delete_request', note: me?.role || null });
  // file: cartelle che iniziano con il suo id; per un cliente anche la conversazione con il coach (<coach>/<cliente>/...)
  let removed = 0; const fail: string[] = [];
  for (const bk of BUCKETS) {
    const paths = await walk(bk, uid);
    if (me?.pro_id && (bk === 'voice' || bk === 'files')) paths.push(...await walk(bk, `${me.pro_id}/${uid}`));
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await sb.storage.from(bk).remove(paths.slice(i, i + 100));
      if (error) fail.push(bk); else removed += Math.min(100, paths.length - i);
    }
  }
  const { error: de } = await sb.auth.admin.deleteUser(uid);
  if (de) return J({ error: 'Cancellazione non riuscita: ' + de.message }, 500);
  await sb.from('privacy_log').insert({ user_hash: h, event: 'deleted', note: `file rimossi: ${removed}${fail.length ? '; errori: ' + fail.join(',') : ''}` });
  return J({ ok: true, files: removed });
});
