// Diagnosi delle notifiche push (stato della funzione Supabase "push"): nessun dato personale.
export default async function handler(req, res) {
  try {
    const r = await fetch('https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push');
    res.setHeader('cache-control', 'no-store'); res.status(r.status).send(await r.text());
  } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
}
