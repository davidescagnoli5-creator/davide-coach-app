// Avatar 3D gratuito da una foto: il server chiama lo Space pubblico TRELLIS su Hugging Face (GPU gratuita a quota),
// poi salva il .glb nello storage Supabase del cliente con il suo token (valgono le regole RLS).
// Env facoltativa HF_TOKEN (account Hugging Face gratuito): dà una quota GPU personale invece di quella anonima condivisa.
import { Client, handle_file } from '@gradio/client';
import { SB, KEY, tokenOf, userOf, body } from './_sb.mjs';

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

export default async function handler(req, res) {
  if (req.method === 'GET' && req.query && req.query.find) { // cerca Space 3D gratuiti attivi (nessun uso di GPU)
    const l = await fetch(`https://huggingface.co/api/spaces?search=${encodeURIComponent(req.query.find)}&sort=likes&direction=-1&limit=40`).then(r => r.json()).catch(() => []);
    const out = await Promise.all(l.map(async x => { const rt = await fetch(`https://huggingface.co/api/spaces/${x.id}/runtime`).then(r => r.json()).catch(() => ({})); return [x.id, x.likes, rt.stage, rt.hardware && (rt.hardware.current || rt.hardware.requested)]; }));
    return res.json(out.filter(x => x[2] === 'RUNNING'));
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
