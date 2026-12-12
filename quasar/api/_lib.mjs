// Funzioni comuni delle API di Quasar: accesso del titolare (token Supabase) e modello via Vercel AI Gateway.
export const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
export const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwcnhvbnhzZ2J0ZmR2c3p5YWlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MDU0OTQsImV4cCI6MjExMjA4MTQ5NH0.PFdaBMAStRMwcnJrMS8aPCINSiyFIQgDU9BZWQZpzAA';
export const hdr = (t) => ({ apikey: ANON, authorization: 'Bearer ' + t });
export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}
// solo il titolare dell'app (fase di prova)
export async function owner(req, res) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) { res.status(401).json({ error: 'accesso richiesto' }); return null; }
  const u = await fetch(SB + '/auth/v1/user', { headers: hdr(token) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!u || !u.id) { res.status(401).json({ error: 'accesso richiesto' }); return null; }
  const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${u.id}&select=is_owner`, { headers: hdr(token) }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  if (!(pr[0] && pr[0].is_owner)) { res.status(403).json({ error: 'fase di prova riservata al titolare' }); return null; }
  return { token, id: u.id };
}
export const gwKey = (req) => process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
// chiamata al modello: content = stringa o parti (testo/immagine); restituisce { text, model }
export async function chat(req, models, content, { system = '', maxTokens = 700, temperature = 0.3 } = {}, f = fetch) {
  const key = gwKey(req); if (!key) throw new Error('AI non configurata su questo progetto');
  let last = '';
  for (const model of models) {
    try {
      const r = await f('https://ai-gateway.vercel.sh/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(40000),
        headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: maxTokens, temperature, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content }] }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { last = String((j.error && (j.error.message || j.error)) || r.status).slice(0, 200); continue; }
      const text = String(j.choices?.[0]?.message?.content || '');
      if (text.trim()) return { text, model };
      last = 'risposta vuota';
    } catch (e) { last = String(e.message || e).slice(0, 200); }
  }
  throw new Error(last || 'modello non disponibile');
}
// AI gratuita dell'app (Cloudflare Gemma) attraverso il database: la chiave non esce mai da Supabase (vedi supabase/quasar-ai-bridge.sql)
export async function bridge(token, system, user, maxTokens = 500, f = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)), image = null) {
  const rpc = (fn, args) => f(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json' }, body: JSON.stringify(args) })
    .then(async (r) => { const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || 'errore ' + r.status); return j; });
  const id = image ? await rpc('quasar_ai_start_img', { p_system: system, p_user: user, p_image: image.data, p_mime: image.mime, p_max: maxTokens })
    : await rpc('quasar_ai_start', { p_system: system, p_user: user, p_max: maxTokens });
  for (let i = 0; i < 60; i++) {
    await wait(i < 5 ? 1200 : 800);
    const r = await rpc('quasar_ai_result', { p_id: id });
    if (!r) continue;
    if (r.error || r.status !== 200) throw new Error(String(r.error || 'risposta ' + r.status).slice(0, 160));
    let j = {}; try { j = JSON.parse(r.content || '{}'); } catch { j = {}; }
    if (!j.text) throw new Error(j.error || 'risposta vuota');
    return { text: String(j.text), model: String(j.model || 'gemma') };
  }
  throw new Error('tempo scaduto');
}
