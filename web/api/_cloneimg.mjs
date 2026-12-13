// Clone realistico GRATUITO: FLUX.2 [klein] 4B su Cloudflare Workers AI (quota gratuita giornaliera dell'account dell'app).
// Dalla foto dell'utente (anche a mezzo busto) crea una foto a figura intera su fondo grigio uniforme:
// prima davanti, poi di spalle (il browser rimanda la foto e il davanti come riferimenti).
// Il browser poi scontorna la figura e la mette sul piedistallo (clonemodel.js). Niente viene salvato qui.
// Costo: ~215 neuroni a immagine 1024x1792 (8 riquadri da 512) su 10.000 gratuiti al giorno.
import { tokenOf, userOf, body } from './_sb.mjs';

const MODEL = process.env.CF_CLONE_MODEL || '@cf/black-forest-labs/flux-2-klein-4b';
const CF = () => ({ acc: String(process.env.CF_ACCOUNT_ID || '').trim(), tok: String(process.env.CF_AI_TOKEN || '').trim() });

const num = (v, lo, hi) => { const n = Number(v); return isFinite(n) && n >= lo && n <= hi ? Math.round(n * 10) / 10 : null; };
export function clonePrompt(view, outfit, an) {
  an = an && typeof an === 'object' ? an : {};
  const m = [];
  const h = num(an.altezza, 100, 250), w = num(an.peso, 30, 300), f = num(an.grasso, 2, 70);
  if (h) m.push(`${h} cm tall`); if (w) m.push(`${w} kg`); if (f) m.push(`${f}% body fat`);
  const o = String(outfit || '').trim().slice(0, 300);
  return [
    view === 'front'
      ? 'Full-body photorealistic studio photo of the same person as in image 0: identical face, hairstyle, skin tone and body build. Add no glasses, jewelry or accessories that are not clearly visible in image 0.'
      : 'The same person as in image 0, wearing exactly the same clothes, shoes and colors as in image 0, photographed from directly behind: back view, back of the head and back of the body facing the camera, face not visible. Same hairstyle, same body build, same studio.',
    view === 'front' ? 'Standing upright facing the camera, relaxed neutral expression, arms relaxed slightly away from the body, feet slightly apart.' : 'Standing upright, arms relaxed slightly away from the body, feet slightly apart.',
    'The entire body from the top of the head to the shoes is visible and centered with empty space above the head and below the feet; never crop the head, hands or feet. Camera at chest height, straight on.',
    m.length ? `Realistic body proportions: ${m.join(', ')}.` : 'Keep the body proportions of the reference photo.',
    view === 'back' ? 'Clothing identical to image 0.' : o ? `Clothing: ${o}.` : 'Clothing: fitted plain athletic t-shirt, athletic shorts and sneakers.',
    'Plain seamless uniform light grey studio background, soft even light, no shadow on the floor, no props, no text, sharp focus, natural skin texture.',
  ].join(' ');
}

function b64ok(s, max) { return typeof s === 'string' && s.length > 100 && s.length <= max && /^[A-Za-z0-9+/=]+$/.test(s.slice(0, 200)); }

export async function cloneImage(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const fk = req.headers['x-flows-ai']; // prova tecnica dal database (stessa chiave condivisa delle automazioni)
  let who = '';
  if (fk) {
    if (!process.env.FLOWS_AI_KEY || fk !== process.env.FLOWS_AI_KEY) return res.status(401).json({ error: 'non autorizzato' });
    who = 'test';
  } else {
    const token = tokenOf(req); if (!token) return res.status(401).json({ error: 'accesso richiesto' });
    const u = await userOf(token); if (!u) return res.status(401).json({ error: 'accesso richiesto' });
    who = u.id;
  }
  const { acc, tok } = CF();
  if (!acc || !tok) return res.status(503).json({ code: 'not_configured', error: 'Generazione gratuita non configurata: avvisa Davide.' });
  const b = await body(req);
  let img = String(b.image || ''), ref = String(b.ref || '');
  if (!img && b.image_url && who === 'test') { // solo prova: foto di esempio pubblica
    const r = await fetch(String(b.image_url)).catch(() => null); if (r && r.ok) img = Buffer.from(await r.arrayBuffer()).toString('base64');
  }
  if (!b64ok(img, 1500000)) return res.status(400).json({ code: 'invalid', error: 'Foto non valida: riprova con un JPG o PNG.' });
  if (ref && !b64ok(ref, 1500000)) ref = '';
  const view = b.view === 'back' ? 'back' : 'front';
  const W = Math.min(1024, Math.max(256, Math.round(+b.width || 1024))), H = Math.min(1792, Math.max(256, Math.round(+b.height || 1792)));
  const fd = new FormData();
  fd.append('prompt', clonePrompt(view, b.outfit, b.anthro));
  // Di spalle: si parte solo dal clone davanti già generato, così vestiti e corpo restano identici.
  const src = view === 'back' && ref ? ref : img;
  fd.append('input_image_0', new Blob([Buffer.from(src, 'base64')], { type: 'image/jpeg' }), 'foto.jpg');
  fd.append('width', String(W)); fd.append('height', String(H));
  if (b.seed != null && isFinite(+b.seed)) fd.append('seed', String(Math.floor(+b.seed)));
  const t0 = Date.now();
  let r;
  try {
    r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/${MODEL}`, { method: 'POST', headers: { authorization: 'Bearer ' + tok }, body: fd, signal: AbortSignal.timeout(55000) });
  } catch (e) { return res.status(502).json({ code: 'unreachable', error: 'Il generatore gratuito non risponde: riprova tra un minuto.' }); }
  const raw = await r.text().catch(() => '');
  let j = {}; try { j = JSON.parse(raw); } catch (e) { /* noop */ }
  const out = j && j.result && (j.result.image || j.result.images?.[0]);
  if (!r.ok || !out) {
    console.error('clone-image', r.status, raw.slice(0, 300));
    const lim = r.status === 429 || /limit|neuron|quota|capacity/i.test(raw);
    return res.status(lim ? 429 : 502).json({ code: lim ? 'daily_limit' : 'provider_error', error: lim ? 'Per oggi la generazione gratuita ha raggiunto il limite: riprova domani (si azzera all’1 di notte).' : 'Immagine non creata: riprova con un’altra foto.' });
  }
  console.log('clone-image', who.slice(0, 8), view, W + 'x' + H, Date.now() - t0 + 'ms');
  return res.json({ ok: true, view, image: out, mime: 'image/' + (String(out).startsWith('/9j/') ? 'jpeg' : String(out).startsWith('UklG') ? 'webp' : 'png'), ms: Date.now() - t0, model: MODEL });
}
