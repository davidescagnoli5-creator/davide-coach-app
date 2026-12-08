// App con il logo del coach.
//  GET /api/brand?f=manifest&c=CODICE → manifest dell'app installata con nome, colore e icona del coach
//  GET /api/brand?f=icon&c=CODICE     → il logo del coach come immagine (icona sul telefono)
// Legge solo brand_public (marchi accesi dal coach). Senza marchio torna l'app standard.
import { SB, KEY } from './_sb.mjs';

async function brand(code) {
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return null;
  const r = await fetch(`${SB}/rest/v1/rpc/brand_public`, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_code: code }) });
  return r.ok ? r.json() : null;
}

export default async function handler(req, res) {
  const u = new URL(req.url, 'http://x'); const f = u.searchParams.get('f'); const code = String(u.searchParams.get('c') || '').toUpperCase();
  const b = await brand(code).catch(() => null);
  if (f === 'icon') {
    const m = b && /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(b.logo || '');
    if (!m) { res.statusCode = 302; res.setHeader('location', '/icon-192.png'); return res.end(); }
    res.setHeader('content-type', m[1]); res.setHeader('cache-control', 'public, max-age=3600');
    return res.end(Buffer.from(m[2], 'base64'));
  }
  if (f === 'manifest') {
    const name = (b && b.name) || 'Davide Coach'; const color = (b && /^#[0-9a-fA-F]{6}$/.test(b.color || '') && b.color) || '#1572e8';
    const icons = b && b.logo ? [{ src: `/api/brand?f=icon&c=${code}`, sizes: '192x192', type: 'image/png' }, { src: `/api/brand?f=icon&c=${code}`, sizes: '512x512', type: 'image/png', purpose: 'any' }]
      : [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }];
    res.setHeader('content-type', 'application/manifest+json'); res.setHeader('cache-control', 'public, max-age=600');
    return res.end(JSON.stringify({ name, short_name: name.slice(0, 24), start_url: '/', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: color, lang: 'it', icons }));
  }
  res.statusCode = 400; res.end('f=manifest|icon');
}
