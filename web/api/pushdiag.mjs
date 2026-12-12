// Due servizi leggeri nella stessa funzione (il piano Vercel ha un numero massimo di funzioni):
// 1) /api/pushdiag: diagnosi delle notifiche push (stato della funzione Supabase "push"), nessun dato personale.
// 2) /v/<id> (rewrite su /api/pushdiag?dv=<id>): video degli esercizi salvati su Google Drive serviti dal dominio dell'app,
//    così il lettore del telefono/computer li riproduce (Drive blocca il <video> diretto da altri siti). Solo file video
//    pubblici di Drive, a pezzi (Range) di massimo 3,5 MB per restare nei limiti della funzione.
const CHUNK = 3.5 * 1024 * 1024;
async function driveVideo(req, res, id) {
  if (!/^[\w-]{20,80}$/.test(id)) return res.status(400).send('id non valido');
  const m = String(req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
  let a = m && m[1] ? +m[1] : 0, b = m && m[2] ? +m[2] : a + CHUNK - 1;
  if (b - a + 1 > CHUNK) b = a + CHUNK - 1;
  const r = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, { headers: { Range: `bytes=${a}-${b}` }, redirect: 'follow' });
  const ct = r.headers.get('content-type') || '';
  if (r.status === 416) { res.setHeader('content-range', r.headers.get('content-range') || 'bytes */0'); return res.status(416).end(); }
  if (!r.ok || !/^video\//.test(ct)) return res.status(r.ok ? 415 : r.status === 404 ? 404 : 502).send('video non disponibile');
  const buf = Buffer.from(await r.arrayBuffer());
  res.setHeader('content-type', ct);
  res.setHeader('accept-ranges', 'bytes');
  res.setHeader('cache-control', 'public, max-age=86400');
  res.setHeader('content-length', String(buf.length));
  const cr = r.headers.get('content-range');
  if (r.status === 206 && cr) { res.setHeader('content-range', cr); res.status(206); } else res.status(200);
  res.end(buf);
}
export default async function handler(req, res) {
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  if (q.dv) { try { return await driveVideo(req, res, String(q.dv)); } catch (e) { return res.status(502).send('video non disponibile'); } }
  try {
    const r = await fetch('https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push');
    res.setHeader('cache-control', 'no-store'); res.status(r.status).send(await r.text());
  } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
}
