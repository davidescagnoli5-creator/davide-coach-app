// Copia nel bucket "files" di Meridian le foto progressi e i documenti dei clienti salvati su Coach Plus.
// POST { items: [{ url, path }] } con il token del proprietario dell'app (is_owner).
// url: solo https://files2.coachplus.app/... ; path: "<cliente>/<coach>/..." di un cliente del coach.
// Risponde { done: [path], skip: [path], err: [{path, e}] }. Se il file c'è già, non lo ricopia.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const SRV = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(URL_SB, SRV, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'solo POST' }, 405);
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(tok);
  const me = u?.user?.id; if (!me) return json({ error: 'accesso richiesto' }, 401);
  const { data: pr } = await db.from('profiles').select('is_owner').eq('id', me).maybeSingle();
  if (!pr?.is_owner) return json({ error: 'solo il proprietario' }, 403);
  const body = await req.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items.slice(0, 25) : [];
  const { data: cl } = await db.from('profiles').select('id').eq('role', 'client').or(`pro_id.eq.${me},coach_id.eq.${me}`);
  const mine = new Set((cl || []).map((c: any) => c.id));
  const out = { done: [] as string[], skip: [] as string[], err: [] as any[] };
  for (const it of items) {
    const path = String(it.path || ''), url = String(it.url || '');
    try {
      const seg = path.split('/');
      if (!/^https:\/\/files2\.coachplus\.app\//.test(url)) throw new Error('url non ammesso');
      if (seg.length < 3 || !mine.has(seg[0]) || seg[1] !== me || path.includes('..')) throw new Error('percorso non ammesso');
      const dir = seg.slice(0, -1).join('/'), name = seg[seg.length - 1];
      const { data: ex } = await db.storage.from('files').list(dir, { search: name, limit: 5 });
      if ((ex || []).some((f: any) => f.name === name)) { out.skip.push(path); continue; }
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('download ' + r.status);
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.byteLength > 30_000_000) throw new Error('file troppo grande');
      const type = r.headers.get('content-type') || 'application/octet-stream';
      const up = await db.storage.from('files').upload(path, buf, { contentType: type, upsert: false });
      if (up.error) throw up.error;
      out.done.push(path);
    } catch (e: any) { out.err.push({ path, e: String(e?.message || e).slice(0, 200) }); }
  }
  return json(out);
});
