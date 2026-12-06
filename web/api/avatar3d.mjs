// Avatar 3D gratuito da una foto: il server chiama lo Space pubblico TRELLIS su Hugging Face (GPU gratuita a quota),
// poi salva il .glb nello storage Supabase del cliente con il suo token (valgono le regole RLS).
// Env facoltativa HF_TOKEN (account Hugging Face gratuito): dà una quota GPU personale invece di quella anonima condivisa.
import { Client, handle_file } from '@gradio/client';
import { SB, KEY, tokenOf, userOf, body } from './_sb.mjs';

const SPACE = 'trellis-community/TRELLIS';
const HF = () => String(process.env.HF_TOKEN || '').trim() || undefined;

async function connect() { return Client.connect(SPACE, HF() ? { hf_token: HF() } : {}); }

function args(ep, img) {
  return (ep.parameters || []).map(p => {
    const c = String(p.component || '').toLowerCase(), n = String(p.parameter_name || p.label || '').toLowerCase();
    if (c === 'image') return img;
    if (c === 'gallery') return [];
    if (c === 'state') return false; // is_multiimage
    if (n === 'seed') return Math.floor(Math.random() * 100000);
    return p.parameter_has_default ? p.parameter_default : null;
  });
}

export async function make(imgBlob, log = () => {}) {
  const app = await connect();
  const api = await app.view_api(); const eps = api.named_endpoints || {};
  const name = Object.keys(eps).find(k => /generate_and_extract_glb/.test(k)) || Object.keys(eps).find(k => /generate/.test(k) && /glb/.test(k));
  if (!name) throw new Error('il generatore ha cambiato interfaccia (' + Object.keys(eps).join(', ') + ')');
  if (eps['/start_session']) { try { await app.predict('/start_session', []); } catch (e) {} }
  let img = handle_file(imgBlob);
  if (eps['/preprocess_image']) { log('preprocess'); const r = await app.predict('/preprocess_image', [img]); if (r.data && r.data[0]) img = r.data[0]; }
  log('generate');
  const r = await app.predict(name, args(eps[name], img));
  const files = (r.data || []).flat().filter(x => x && typeof x === 'object');
  const f = files.find(x => /\.glb($|\?)/i.test(String(x.url || x.path || x.orig_name || ''))) || files.find(x => x.url && !/\.mp4/i.test(x.url));
  if (!f || !f.url) throw new Error('nessun file 3D ricevuto');
  const g = await fetch(f.url, HF() ? { headers: { authorization: 'Bearer ' + HF() } } : {});
  if (!g.ok) throw new Error('download del modello non riuscito (' + g.status + ')');
  return Buffer.from(await g.arrayBuffer());
}

const why = e => { const m = String((e && (e.message || e.error || e.title)) || e || ''); return /quota|exceeded|GPU/i.test(m) ? 'quota GPU gratuita esaurita per oggi: riprova domani' + (HF() ? '' : ' (con un token Hugging Face gratuito la quota diventa tua)') : m.slice(0, 220) || 'errore sconosciuto'; };

export default async function handler(req, res) {
  if (req.method === 'GET' && /[?&]full=1/.test(req.url || '')) { // prova completa con l'immagine d'esempio dello Space (esito nei log)
    const t0 = Date.now();
    try { const im = await fetch('https://huggingface.co/spaces/trellis-community/TRELLIS/resolve/main/assets/example_image/T.png'); const glb = await make(new Blob([await im.arrayBuffer()], { type: 'image/png' }), s => console.log('avatar3d step', s, Date.now() - t0)); console.log('avatar3d OK', glb.length, Date.now() - t0); return res.json({ ok: true, bytes: glb.length, ms: Date.now() - t0 }); }
    catch (e) { console.log('avatar3d FAIL', Date.now() - t0, String(e && (e.message || e.title) || JSON.stringify(e)).slice(0, 400)); return res.json({ ok: false, ms: Date.now() - t0, error: why(e) }); }
  }
  if (req.method === 'GET') { // diagnosi: lo Space risponde? quali funzioni espone?
    try { const app = await connect(); const api = await app.view_api(); return res.json({ ok: true, token: !!HF(), endpoints: Object.fromEntries(Object.entries(api.named_endpoints || {}).map(([k, v]) => [k, (v.parameters || []).map(p => `${p.parameter_name}:${p.component}`)])) }); }
    catch (e) { return res.json({ ok: false, error: why(e) }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const token = tokenOf(req); const user = await userOf(token);
  if (!user) return res.status(401).json({ error: 'accesso richiesto' });
  const b = await body(req);
  if (!b.image || String(b.image).length > 4_000_000) return res.status(400).json({ error: 'foto mancante o troppo grande' });
  if (!b.path || !String(b.path).startsWith(user.id + '/')) return res.status(400).json({ error: 'percorso non valido' });
  try {
    const glb = await make(new Blob([Buffer.from(String(b.image), 'base64')], { type: 'image/jpeg' }));
    const bucket = b.bucket === 'media' ? 'media' : 'files';
    const up = await fetch(`${SB}/storage/v1/object/${bucket}/${String(b.path).split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + token, 'content-type': 'model/gltf-binary', 'x-upsert': 'true' }, body: glb });
    if (!up.ok) throw new Error('salvataggio non riuscito: ' + (await up.text()).slice(0, 120));
    return res.json({ ok: true, path: b.path, bytes: glb.length });
  } catch (e) { return res.status(502).json({ error: why(e) }); }
}
