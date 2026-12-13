// Avatar 3D gratuito da una foto: il server chiama lo Space pubblico TRELLIS su Hugging Face (GPU gratuita a quota),
// poi salva il .glb nello storage Supabase del cliente con il suo token (valgono le regole RLS).
// Env facoltativa HF_TOKEN (account Hugging Face gratuito): dà una quota GPU personale invece di quella anonima condivisa.
import { Client, handle_file } from '@gradio/client';
import { SB, KEY, tokenOf, userOf, body } from './_sb.mjs';
import { cloneImage } from './_cloneimg.mjs';

const SPACES = (process.env.AVATAR_SPACES || 'trellis-community/TRELLIS,microsoft/TRELLIS.2,frogleo/Image-to-3D').split(',').map(x => x.trim()).filter(Boolean);
const HF = () => String(process.env.HF_TOKEN || '').trim() || undefined;

async function connect(space = SPACES[0]) { return Client.connect(space, HF() ? { hf_token: HF() } : {}); }

function args(ep, img) {
  return (ep.parameters || []).map(p => {
    const c = String(p.component || '').toLowerCase(), n = String(p.parameter_name || p.label || '').toLowerCase();
    if (c === 'image') return img;
    if (c === 'gallery') return [];
    if (c === 'state') return false; // is_multiimage
    if (n === 'seed') return Math.floor(Math.random() * 100000);
    if (n === 'mesh_simplify') return 0.85; if (n === 'texture_size') return 2048;
    return p.parameter_has_default ? p.parameter_default : null;
  });
}

export async function make(imgBlob, log = () => {}, space = SPACES[0]) {
  const app = await connect(space);
  const api = await app.view_api(); const eps = api.named_endpoints || {};
  const ks = Object.keys(eps);
  const name = ks.find(k => /generate_and_extract_glb/.test(k)) || ks.find(k => /glb/.test(k)) || ks.find(k => /generate|gen_shape/.test(k));
  if (!name) throw new Error('il generatore ha cambiato interfaccia (' + Object.keys(eps).join(', ') + ')');
  if (eps['/start_session']) { try { await app.predict('/start_session', []); } catch (e) {} }
  let img = handle_file(imgBlob);
  const pre = ks.find(k => /preprocess/.test(k));
  if (pre) { log('preprocess'); const r = await app.predict(pre, args(eps[pre], img)); if (r.data && r.data[0]) img = r.data[0]; }
  log('generate');
  const r = await app.predict(name, args(eps[name], img));
  const files = (r.data || []).flat().filter(x => x && typeof x === 'object');
  const f = files.find(x => /\.glb($|\?)/i.test(String(x.url || x.path || x.orig_name || '')));
  if (!f || !f.url) throw new Error('nessun file 3D ricevuto');
  const g = await fetch(f.url, HF() ? { headers: { authorization: 'Bearer ' + HF() } } : {});
  if (!g.ok) throw new Error('download del modello non riuscito (' + g.status + ')');
  return Buffer.from(await g.arrayBuffer());
}

const why = e => { const m = String((e && (e.message || e.error || e.title)) || e || ''); return /quota|exceeded|GPU/i.test(m) ? 'quota GPU gratuita esaurita per oggi: riprova domani' : m.slice(0, 220) || 'errore sconosciuto'; };

/* ---------- passo "foto a figura intera" lato server ----------
   Dal browser le chiamate dirette agli Space falliscono (fetch bloccata verso hf.space),
   quindi la generazione avviene qui con @gradio/client e cascata di Space verificati RUNNING.
   Verifica 2026-12-10: FLUX.1-Kontext-Dev ok (35 s); i due Qwen rispondono RuntimeError
   (quota GPU anonima degli Space), restano in cascata come riserva. */
const NORM_SPACES = (process.env.AVATAR_NORM_SPACES || 'black-forest-labs/FLUX.1-Kontext-Dev,multimodalart/Qwen-Image-Edit-Fast,linoyts/Qwen-Image-Edit-2511-Fast').split(',').map(x => x.trim()).filter(Boolean);
const withTimeout = (p, ms, label) => { const q = Promise.resolve(p); q.catch(() => {}); return Promise.race([q, new Promise((_, ko) => setTimeout(() => ko(new Error('tempo scaduto (' + label + ')')), ms))]); };
const isNetErr = e => /fetch|network|ECONN|socket|tempo scaduto|timeout/i.test(String((e && (e.message || e)) || ''));

export function normPrompt(outfit, kg) {
  const base = 'Full body photo of this same person, keep the exact face, skin tone, hair and body proportions. Standing upright, facing the camera, head to bare feet fully visible, arms relaxed slightly away from the body, legs slightly apart.';
  const dress = outfit === 'intimo'
    ? 'Wearing only plain black athletic briefs, barefoot, for a body-composition progress photo.'
    : 'Wearing a tight fitted royal blue sleeveless athletic tank top and black athletic shorts, barefoot.';
  const w = kg && isFinite(+kg) ? ` Body proportions consistent with about ${Math.round(+kg)} kg.` : '';
  return `${base} ${dress}${w} Plain light grey studio background, soft even lighting, sharp focus, photorealistic, no props, no text.`;
}

async function normOnce(space, blob, prompt) {
  const app = await withTimeout(connect(space), 30000, 'connessione');
  const eps = (await app.view_api()).named_endpoints || {}; const ks = Object.keys(eps);
  const name = ks.find(k => k === '/infer') || ks.find(k => /infer|edit|generate/.test(k));
  if (!name) throw new Error('interfaccia cambiata');
  const img = handle_file(blob);
  const args = (eps[name].parameters || []).map(p => {
    const c = String(p.component || '').toLowerCase(), n = String(p.parameter_name || p.label || '').toLowerCase();
    if (c === 'image') return img; if (c === 'gallery') return [{ image: img, caption: null }];
    if (n === 'prompt') return prompt; if (n === 'seed') return Math.floor(Math.random() * 100000);
    if (n === 'randomize_seed' || n === 'rewrite_prompt') return false;
    if (n === 'width') return 768; if (n === 'height') return 1152;
    if (n === 'num_inference_steps' || n === 'steps') return 28;
    return p.parameter_has_default ? p.parameter_default : null;
  });
  const r = await withTimeout(app.predict(name, args), 150000, 'generazione');
  const all = (r.data || []).flat(2).map(x => x && x.image ? x.image : x).filter(x => x && typeof x === 'object' && x.url);
  const f = all[0]; if (!f) throw new Error('nessuna immagine ricevuta');
  const g = await withTimeout(fetch(f.url, HF() ? { headers: { authorization: 'Bearer ' + HF() } } : {}), 30000, 'download');
  if (!g.ok) throw new Error('download non riuscito (' + g.status + ')');
  return Buffer.from(await g.arrayBuffer());
}

export async function fullbody(blob, outfit, kg, log = () => {}) {
  const prompt = normPrompt(outfit, kg); const errs = []; const t0 = Date.now();
  for (const sp of NORM_SPACES) {
    if (Date.now() - t0 > 240000) break; // resta dentro il limite della funzione (300 s)
    for (let attempt = 0; attempt < 2; attempt++) {
      try { const out = await normOnce(sp, blob, prompt); log(sp + ' ok'); return { image: out, space: sp }; }
      catch (e) {
        const m = why(e); errs.push(sp.split('/')[1] + ': ' + m); log(sp + ' ' + m);
        if (!isNetErr(e) || attempt === 1) break; // un solo retry, solo su errori di rete/timeout
      }
    }
  }
  const quota = errs.some(x => /quota|GPU|exceeded/i.test(x));
  const err = new Error(quota
    ? 'I generatori gratuiti sono al limite in questo momento: riprova tra qualche minuto, oppure domani se la quota giornaliera è finita.'
    : 'Non sono riuscito a creare la foto a figura intera: i generatori gratuiti non rispondono. Riprova tra qualche minuto.');
  err.detail = errs.join(' · '); throw err;
}

export default async function handler(req, res) {
  if (req.method === 'POST' && req.query && req.query.clone) return cloneImage(req, res); // clone realistico gratuito (FLUX.2 klein, Cloudflare)
  if (req.method === 'GET' && req.query && req.query.find) { // cerca Space 3D gratuiti attivi (nessun uso di GPU)
    const l = await fetch(`https://huggingface.co/api/spaces?search=${encodeURIComponent(req.query.find)}&sort=likes&direction=-1&limit=40`).then(r => r.json()).catch(() => []);
    const out = await Promise.all(l.map(async x => { const rt = await fetch(`https://huggingface.co/api/spaces/${x.id}/runtime`).then(r => r.json()).catch(() => ({})); return [x.id, x.likes, rt.stage, rt.hardware && (rt.hardware.current || rt.hardware.requested)]; }));
    return res.json(out.filter(x => x[2] === 'RUNNING'));
  }
  if (req.method === 'GET' && req.query && req.query.normtest) { // prova del passo "foto in piedi" con un'immagine grigia di prova (nessun dato personale)
    const { deflateSync } = await import('node:zlib');
    const W = 256, raw = Buffer.alloc((W * 3 + 1) * W, 180); for (let y = 0; y < W; y++) raw[y * (W * 3 + 1)] = 0;
    const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 2;
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    const sp = String(req.query.normtest); const t0 = Date.now();
    try {
      const app = await connect(sp); const eps = (await app.view_api()).named_endpoints || {}; const name = Object.keys(eps).find(k => k === '/infer');
      const img = handle_file(new Blob([png], { type: 'image/png' }));
      const args = (eps[name].parameters || []).map(p => { const c = String(p.component || '').toLowerCase(), n = String(p.parameter_name || '').toLowerCase();
        if (c === 'image') return img; if (c === 'gallery') return [{ image: img, caption: null }]; if (n === 'prompt') return 'a red apple on a grey background';
        if (n === 'randomize_seed' || n === 'rewrite_prompt') return false; if (n === 'seed') return 1; if (n === 'num_inference_steps') return 4; return p.parameter_has_default ? p.parameter_default : null; });
      if (req.query.person) args[1] = 'Turn the grey image into a photorealistic full body studio photo of an athletic adult man standing upright facing the camera, head to bare feet visible, arms relaxed slightly away from the body, tight royal blue sleeveless tank top, black athletic shorts, barefoot, plain light grey background.';
      const r = await app.predict(name, args);
      const out = { ok: true, s: Math.round((Date.now() - t0) / 1000), data: JSON.stringify(r.data).slice(0, 400) };
      if (req.query.person) {
        const f = (r.data || []).find(x => x && x.url); const im = Buffer.from(await (await fetch(f.url)).arrayBuffer()); out.img = im.toString('base64');
        if (req.query.glb) { const t1 = Date.now(); try { const g = await make(new Blob([im], { type: 'image/webp' }), () => {}, SPACES[0]); out.glb = g.length; out.glbS = Math.round((Date.now() - t1) / 1000); } catch (e) { out.glbErr = why(e); } }
      }
      return res.json(out);
    } catch (e) { return res.json({ ok: false, error: why(e), raw: String(e && (e.message || e)).slice(0, 300) }); }
  }
  if (req.method === 'GET') { // diagnosi senza usare GPU: quali Space rispondono, hardware, funzioni esposte
    const out = {};
    const list = req.query && req.query.s ? String(req.query.s).split(',').slice(0, 6) : SPACES;
    for (const sp of list) {
      try {
        const rt = await fetch(`https://huggingface.co/api/spaces/${sp}/runtime`).then(r => r.json()).catch(() => ({}));
        const app = await connect(sp); const api = await app.view_api();
        out[sp] = { ok: true, stage: rt.stage, hw: rt.hardware && (rt.hardware.current || rt.hardware.requested), endpoints: Object.fromEntries(Object.entries(api.named_endpoints || {}).map(([k, v]) => [k, (v.parameters || []).map(p => `${p.parameter_name}:${p.component}`)])) };
      } catch (e) { out[sp] = { ok: false, error: why(e) }; }
    }
    return res.json({ token: !!HF(), spaces: out });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const token = tokenOf(req); const user = await userOf(token);
  if (!user) return res.status(401).json({ error: 'accesso richiesto' });
  const b = await body(req);
  if (!b.image || String(b.image).length > 4_000_000) return res.status(400).json({ error: 'foto mancante o troppo grande' });
  if (b.action === 'fullbody') { // passo 1: foto a figura intera, restituita al client (nessun salvataggio)
    try {
      const t0 = Date.now();
      const blob = new Blob([Buffer.from(String(b.image), 'base64')], { type: 'image/jpeg' });
      const r = await fullbody(blob, b.outfit === 'intimo' ? 'intimo' : 'vestiti', b.kg);
      return res.json({ ok: true, image: r.image.toString('base64'), space: r.space, s: Math.round((Date.now() - t0) / 1000) });
    } catch (e) { console.error('avatar fullbody:', e.detail || e.message); return res.status(502).json({ error: String(e.message || e).slice(0, 300) }); }
  }
  if (!b.path || !String(b.path).startsWith(user.id + '/')) return res.status(400).json({ error: 'percorso non valido' });
  try {
    const blob = new Blob([Buffer.from(String(b.image), 'base64')], { type: 'image/jpeg' });
    let glb = null; const errs = [];
    for (const sp of SPACES) {
      try { glb = await make(blob, () => {}, sp); break; } catch (e) { errs.push(sp.split('/')[0] + ': ' + why(e)); }
    }
    if (!glb) throw new Error(errs.join(' · '));
    const bucket = b.bucket === 'media' ? 'media' : 'files';
    const up = await fetch(`${SB}/storage/v1/object/${bucket}/${String(b.path).split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + token, 'content-type': 'model/gltf-binary', 'x-upsert': 'true' }, body: glb });
    if (!up.ok) throw new Error('salvataggio non riuscito: ' + (await up.text()).slice(0, 120));
    return res.json({ ok: true, path: b.path, bytes: glb.length });
  } catch (e) { return res.status(502).json({ error: String(e.message || e).slice(0, 400) }); }
}
