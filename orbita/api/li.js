// Orbita: controllo pubblico del profilo LinkedIn attuale.
// LinkedIn blocca spesso la lettura dal server (HTTP 999): in quel caso restituiamo
// uno stato limitato onesto, senza scraping elusivo, login o credenziali.
// Post/analytics completi richiedono API/OAuth ufficiali approvati o export utente.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const meta = (html, prop) => decode((html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i')) || [])[1] || '');

export default async function handler(req, res) {
  const slug = String(req.query.slug || '').replace(/[^\w-]/g, '');
  if (!slug) return res.status(400).json({ ok: false, error: 'manca il profilo (?slug=)' });
  const url = `https://www.linkedin.com/in/${slug}/`;
  let status = 'riferimento_limitato';
  let name = slug === 'davide-scagnoli-dsmultiverse' ? 'Davide Scagnoli - DS Multiverse' : null;
  let followers = null;
  let http = null;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8' }, redirect: 'follow' });
    http = r.status;
    if (r.ok) {
      const html = await r.text();
      const title = meta(html, 'og:title') || decode((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '');
      const desc = meta(html, 'og:description');
      if (title && !/linkedin/i.test(title.slice(0, 20))) name = title.replace(/\s*\|\s*LinkedIn.*$/i, '');
      const fm = (desc + ' ' + html.slice(0, 200000)).match(/([\d.,]+)\s*(?:follower|followers)/i);
      if (fm) followers = Math.round(parseFloat(fm[1].replace(/\./g, '').replace(',', '.')));
      if (name) status = 'profilo_pubblico';
    }
  } catch { /* stato limitato sotto */ }
  res.setHeader('Cache-Control', 's-maxage=3600');
  res.status(200).json({
    ok: true,
    profile: { slug, url, name },
    followers,
    status,
    http,
    note: status === 'riferimento_limitato'
      ? 'Profilo collegato in automatico; LinkedIn non consente la lettura completa dal server senza API/OAuth approvati.'
      : 'Profilo pubblico letto dal server.',
    oauth: { provider: 'linkedin', mode: 'official_api_or_oauth', active: false },
    checked_at: new Date().toISOString(),
  });
}
