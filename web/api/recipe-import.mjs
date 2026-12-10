// Import ricette dai social: POST {url} con token utente.
// Recupera titolo, copertina, video e caption da YouTube/TikTok/Instagram o da una pagina con dati ricetta (JSON-LD).
// Ingredienti e procedimento sono estratti SOLO dal testo presente: mai inventati. Se la piattaforma blocca, blocked=true.
import { userOf, body } from './_sb.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
async function get(u, ms, json) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms || 12000);
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'it-IT,it;q=0.9,en;q=0.8', accept: json ? 'application/json' : 'text/html,application/xhtml+xml' }, signal: ctl.signal, redirect: 'follow' });
    const tx = await r.text();
    return { status: r.status, ok: r.ok, text: tx, json: json ? JSON.parse(tx) : null, url: r.url };
  } finally { clearTimeout(t); }
}
const unesc = s => String(s || '').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).trim();
const meta = (h, p) => { const m = h.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + p + '["\'][^>]+content=["\']([^"\']*)["\']', 'i')) || h.match(new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']' + p + '["\']', 'i')); return m ? unesc(m[1]) : ''; };

// titolo dalla descrizione: prima riga utile, senza hashtag, tagliata alla prima frase se è lunga
function titleFromCaption(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(s => s.replace(/^[•\-*·▪️✅👉\s]+/, '').replace(/#\w+/g, '').trim()).filter(Boolean);
  let t = lines.find(s => !/^(ingredienti|ingredients|procedimento|preparazione)/i.test(s)) || '';
  if (t.length > 80) { const m = t.match(/^(.{10,80}?)([.!?|]|$)/); t = (m ? m[1] : t.slice(0, 80)).trim(); }
  return t.slice(0, 90);
}
// estrae ingredienti e procedimento dal testo della caption, senza inventare nulla
function parseCaption(text) {
  let raw = String(text || '').replace(/\r/g, '');
  // descrizioni su una riga sola: separa gli elenchi con · • ; e le frasi con quantità
  if (raw.split('\n').filter(s => s.trim()).length <= 2) raw = raw.replace(/\s*[·•▪️]\s*/g, '\n').replace(/;\s+/g, '\n');
  const lines = raw.split('\n').map(s => s.replace(/^[•\-*·▪️✅👉\s]+/, '').trim()).filter(Boolean);
  const isIngHead = s => /^(ingredienti|ingredients|occorrente|cosa (ti )?serve|per \d+ (persone|porzioni))/i.test(s);
  const isPrepHead = s => /^(procedimento|preparazione|istruzioni|come si fa|passaggi|preparation|instructions|method)/i.test(s);
  const QTY = /(\d+(?:[.,]\d+)?\s*(g|gr|grammi|kg|ml|cl|l|litri|cucchiai|cucchiaini|cucchiaio|cucchiaino|tazza|tazze|bicchiere|fette|pezzi|uova|uovo|spicchi|foglie|pizzico|q\.?b\.?)\b)|^(\d+\s*(x|×)?\s*[a-zàèéìòù])/i;
  const hasQty = s => (QTY.test(s) || /^[a-zàèéìòù][^.!?]*\b\d+(?:[.,]\d+)?\s*$/i.test(s)) && s.length < 120;
  const ing = [], prep = []; let mode = '';
  for (const s of lines) {
    if (isIngHead(s)) { mode = 'ing'; const rest = s.replace(/^[^:]*:/, '').trim(); if (rest && rest !== s) rest.split(/,\s+/).forEach(x => { if (x.length < 120) ing.push(x.trim()); }); continue; }
    if (isPrepHead(s)) { mode = 'prep'; continue; }
    if (/^#/.test(s) || /^(seguimi|salva|condividi|link in bio|iscriviti)/i.test(s)) continue;
    if (mode === 'ing') { if (s.length < 120) ing.push(s); continue; }
    if (mode === 'prep') { prep.push(s); continue; }
    if (hasQty(s) && !/[.!?]$/.test(s)) ing.push(s);
  }
  // se gli "ingredienti" raccolti fuori sezione sono troppi o sembrano frasi, tieni solo quelli con quantità chiara
  return { ingredients: [...new Set(ing)].slice(0, 30).map(t => ({ text: t })), prep: prep.join('\n').slice(0, 4000) };
}
function jsonLdRecipe(h) {
  const blocks = [...h.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    try {
      const j = JSON.parse(b[1]); const arr = Array.isArray(j) ? j : (j['@graph'] || [j]);
      const r = arr.find(x => x && String(x['@type'] || '').toLowerCase().includes('recipe'));
      if (!r) continue;
      const img = Array.isArray(r.image) ? (typeof r.image[0] === 'string' ? r.image[0] : r.image[0] && r.image[0].url) : (typeof r.image === 'string' ? r.image : r.image && r.image.url);
      const ins = Array.isArray(r.recipeInstructions) ? r.recipeInstructions.map(x => typeof x === 'string' ? x : (x.text || x.name || '')).filter(Boolean).join('\n') : String(r.recipeInstructions || '');
      return { title: unesc(r.name || ''), cover: img || '', ingredients: (r.recipeIngredient || []).map(t => ({ text: unesc(t) })).slice(0, 30), prep: unesc(ins).slice(0, 4000), caption: unesc(r.description || '') };
    } catch (e) { /* blocco non valido: si continua */ }
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Metodo non consentito' });
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const me = await userOf(token);
  if (!me) return res.status(401).json({ ok: false, error: 'Entra con il tuo account per importare una ricetta.' });
  const b = await body(req);
  let url = String(b.url || '').trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return res.status(200).json({ ok: false, error: 'Link non valido: incolla il link completo del reel o del video.' }); }
  const platform = /youtube\.com|youtu\.be/.test(host) ? 'youtube' : /tiktok\.com/.test(host) ? 'tiktok' : /instagram\.com/.test(host) ? 'instagram' : 'web';
  const out = { ok: true, platform, url, title: '', cover: '', video: '', caption: '', ingredients: [], prep: '', blocked: false };
  try {
    if (platform === 'youtube') {
      const oe = await get('https://www.youtube.com/oembed?url=' + encodeURIComponent(url) + '&format=json', 10000, true).catch(() => null);
      if (oe && oe.ok && oe.json) { out.title = unesc(oe.json.title || ''); out.cover = oe.json.thumbnail_url || ''; }
      out.video = url;
      const pg = await get(url, 12000).catch(() => null);
      if (pg && pg.ok) {
        const m = pg.text.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
        if (m) { try { out.caption = JSON.parse('"' + m[1] + '"'); } catch (e) { out.caption = m[1]; } }
        if (!out.cover) out.cover = meta(pg.text, 'og:image');
        if (!out.title) out.title = meta(pg.text, 'og:title').replace(/\s*-\s*YouTube$/, '');
      }
      if (!out.title && !out.cover) { out.ok = false; out.blocked = true; out.error = 'YouTube non ha restituito i dati del video: controlla che il link sia pubblico.'; }
    } else if (platform === 'tiktok') {
      const oe = await get('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url), 10000, true).catch(() => null);
      if (oe && oe.ok && oe.json) { out.caption = unesc(oe.json.title || ''); out.cover = oe.json.thumbnail_url || ''; out.title = out.caption.split('\n')[0].slice(0, 90); out.video = url; }
      else { out.ok = false; out.blocked = true; out.error = 'TikTok non ha restituito i dati del video (video privato o link corto da aprire prima nell\'app).'; }
    } else if (platform === 'instagram') {
      const pg = await get(url, 12000).catch(() => null);
      if (pg && pg.ok && !/login|accounts\/login/i.test(pg.url || '')) {
        out.cover = meta(pg.text, 'og:image');
        out.caption = meta(pg.text, 'og:description');
        const ogt = meta(pg.text, 'og:title'); const qm = ogt.match(/:\s*["“]([\s\S]+?)["”]\s*$/); // "nome on Instagram: "caption…"" → la caption, non il titolo
        out.title = titleFromCaption(qm ? qm[1] : out.caption) || ogt.replace(/\s*•.*$/, '').slice(0, 90);
        out.video = url;
        if (!out.caption && !out.cover) { out.ok = false; out.blocked = true; }
      } else { out.ok = false; out.blocked = true; }
      if (out.blocked) out.error = 'Instagram non lascia leggere i dati del reel da fuori: la ricetta si crea a mano, con il link sorgente salvato e la copertina da caricare.';
    } else {
      const pg = await get(url, 12000).catch(() => null);
      if (!pg || !pg.ok) { out.ok = false; out.blocked = true; out.error = 'La pagina non risponde: controlla il link o inserisci la ricetta a mano.'; }
      else {
        const ld = jsonLdRecipe(pg.text);
        if (ld) Object.assign(out, ld);
        out.title = out.title || meta(pg.text, 'og:title');
        out.cover = out.cover || meta(pg.text, 'og:image');
        out.caption = out.caption || meta(pg.text, 'og:description');
        out.video = meta(pg.text, 'og:video') || meta(pg.text, 'og:video:url') || '';
      }
    }
  } catch (e) { out.ok = false; out.blocked = true; out.error = 'Recupero non riuscito: ' + String(e && e.message || e).slice(0, 120); }
  // descrizione incollata a mano dall'utente: ha la precedenza per ingredienti e procedimento (utile quando la piattaforma blocca)
  const pasted = String(b.caption || '').slice(0, 8000).trim();
  if (pasted) { const p = parseCaption(pasted); out.ingredients = p.ingredients; out.prep = p.prep || out.prep; out.caption = out.caption || pasted; const pt = titleFromCaption(pasted); if (pt && (!out.title || out.title.length > 90 || platform !== 'youtube')) out.title = pt; if (out.blocked) { out.ok = true; out.blocked = false; out.video = out.video || url; delete out.error; } }
  if (out.ok && !out.ingredients.length && out.caption) { const p = parseCaption(out.caption); out.ingredients = p.ingredients; out.prep = out.prep || p.prep; }
  if (out.ok && out.caption && !out.prep) out.prep = parseCaption(out.caption).prep;
  out.title = (out.title || '').replace(/#\w+/g, '').replace(/\s+/g, ' ').trim();
  if (out.title.length > 90) out.title = titleFromCaption(out.caption || out.title) || out.title.slice(0, 90);
  out.title = out.title.slice(0, 120);
  return res.status(200).json(out);
}
