// Alimenti da Open Food Facts (gratis, dati aperti): ?code=<barcode> oppure ?q=<nome>. Valori per 100 g.
const UA = 'DavideCoachApp/1.0 (app salute; contatto via sito)';
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? Math.round(n * 10) / 10 : null; };
// micronutrienti per 100 g, nelle unità usate dall'app (g, mg, µg)
const MICRO = [['fiber', 'fiber_100g', 1], ['sugar', 'sugars_100g', 1], ['satfat', 'saturated-fat_100g', 1], ['salt', 'salt_100g', 1], ['sodium', 'sodium_100g', 1000],
  ['chol', 'cholesterol_100g', 1000], ['ca', 'calcium_100g', 1000], ['fe', 'iron_100g', 1000], ['k', 'potassium_100g', 1000], ['mg', 'magnesium_100g', 1000], ['zn', 'zinc_100g', 1000],
  ['vitc', 'vitamin-c_100g', 1000], ['vitd', 'vitamin-d_100g', 1e6], ['b12', 'vitamin-b12_100g', 1e6], ['vita', 'vitamin-a_100g', 1e6], ['omega3', 'omega-3-fat_100g', 1]];
function micro(n) { const o = {}; MICRO.forEach(([k, f, m]) => { const v = parseFloat(n[f]); if (Number.isFinite(v)) o[k] = Math.round(v * m * 100) / 100; }); return o; }
function norm(p) {
  const n = p.nutriments || {};
  let kcal = num(n['energy-kcal_100g']); if (kcal == null && n.energy_100g != null) kcal = num(n.energy_100g / 4.184);
  return {
    code: p.code || p._id || '', name: (p.product_name_it || p.product_name || p.generic_name_it || p.generic_name || '').trim(),
    brand: String(p.brands || '').split(',')[0].replace(/^[a-z]{2}:/, '').trim(), kcal, p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g),
    fiber: num(n.fiber_100g), sugar: num(n.sugars_100g), salt: num(n.salt_100g), micro: micro(n),
    serving: num(p.serving_quantity), img: p.image_front_small_url || p.image_small_url || ''
  };
}
const FIELDS = 'code,product_name,product_name_it,generic_name,generic_name_it,brands,nutriments,serving_quantity,image_front_small_url,image_small_url';
async function get(u, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms || 12000);
  try { const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x'); const code = (url.searchParams.get('code') || '').replace(/\D/g, ''); const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const brand = (url.searchParams.get('brand') || '').trim().slice(0, 40), supp = url.searchParams.get('supp') === '1';
  const bkey = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  res.setHeader('cache-control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  try {
    if (code) {
      const j = await get(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${FIELDS}`);
      if (!j || j.status !== 1 || !j.product) return res.status(200).json({ ok: false, error: 'Prodotto non trovato' });
      return res.status(200).json({ ok: true, item: norm(Object.assign({ code }, j.product)) });
    }
    if (q.length >= 2 || brand) {
      // marca: filtro "brands_tags" nel motore nuovo, "tag brands" in quello classico; poi ricontrollo il nome della marca
      const bt = bkey(brand) ? brand.toLowerCase().trim().replace(/\s+/g, '-') : '';
      const words = [q, supp && !q ? 'integratore' : ''].filter(Boolean).join(' ');
      let items = [];
      // motore nuovo: prima con il filtro marca, poi (se risponde 400/503) con la marca tra le parole; il filtro marca lo rifaccio qui sotto
      const tries = [[words, bt ? `brands_tags:"${bt}"` : ''].filter(Boolean).join(' ')];
      if (bt) tries.push([words, brand].filter(Boolean).join(' '));
      tries.push(tries[tries.length - 1]);
      let fail = null;
      for (const qq of tries) {
        if (items.length) break;
        try { const j = await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(qq)}&page_size=60&langs=it&fields=${FIELDS}`, 5000); items = (j.hits || []).map(norm); fail = null;
          if (bt) items = items.filter(x => bkey(x.brand).includes(bkey(brand)) || bkey(x.name).includes(bkey(brand))); }
        catch (e) { fail = e; await new Promise(r => setTimeout(r, 300)); }
      }
      if (!items.length) { // motore classico
        try { const j = await get(`https://it.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent([words, brand].filter(Boolean).join(' '))}&search_simple=1&action=process&json=1&page_size=60&fields=${FIELDS}`, 6000);
          items = (j.products || []).map(norm); fail = null; } catch (e) { /* se il motore nuovo ha risposto (anche vuoto) non è un errore */ }
      }
      if (!items.length && fail) throw fail;
      if (bt) items = items.filter(x => bkey(x.brand).includes(bkey(brand)) || bkey(x.name).includes(bkey(brand)));
      items = items.filter(x => x.name && (supp || x.kcal != null)).slice(0, 30);
      return res.status(200).json({ ok: true, items });
    }
    res.status(400).json({ ok: false, error: 'Serve code o q' });
  } catch (e) { res.status(200).json({ ok: false, error: String(e.message || e).slice(0, 160) }); }
}
