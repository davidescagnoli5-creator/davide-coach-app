// Foto del pasto -> stima approssimativa di alimenti, porzioni e calorie (modello con visione via Vercel AI Gateway).
// Solo per il titolare in fase di prova. La foto non viene salvata: si analizza e si scarta.
import { readBody, owner, chat, gwKey } from './_lib.mjs';
const MODELS = (process.env.QUASAR_VISION || 'google/gemini-2.5-flash,google/gemini-2.5-flash-lite,meta/llama-4-scout').split(',');

const ASK = `Guarda la foto. Se è un pasto o un alimento, stima cosa c'è e quanto, come farebbe un nutrizionista esperto da una foto: porzioni in grammi o unità, calorie e macronutrienti approssimativi.
Tieni conto di quello che di solito non si vede (olio di cottura, condimenti, salse, pane) e dillo nei dubbi. Se è un piatto da ristorante, considera le porzioni tipiche da ristorante.
Dai un intervallo onesto: più la foto è ambigua, più l'intervallo è largo. Non inventare marche.
Rispondi SOLO con JSON:
{"e_cibo":true|false,"piatto":"nome breve in italiano","alimenti":[{"nome":"...","porzione":"es. 150 g circa","kcal":0}],"kcal_stima":0,"kcal_min":0,"kcal_max":0,"proteine_g":0,"carboidrati_g":0,"grassi_g":0,"affidabilita":"bassa|media|alta","dubbi":"cosa non si vede o non è sicuro","domanda":"una domanda breve per precisare la stima"}`;

const n = (v, max = 5000) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= 0 ? Math.min(x, max) : null; };
const s = (v, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export function clean(j) {
  if (!j || j.e_cibo === false) return { e_cibo: false, piatto: s(j && j.piatto) };
  const al = (Array.isArray(j.alimenti) ? j.alimenti : []).slice(0, 12).map((a) => ({ nome: s(a.nome, 80), porzione: s(a.porzione, 60), kcal: n(a.kcal, 3000) })).filter((a) => a.nome);
  let lo = n(j.kcal_min), hi = n(j.kcal_max), st = n(j.kcal_stima);
  if (st == null) st = al.reduce((t, a) => t + (a.kcal || 0), 0) || null;
  if (st != null) { if (lo == null || lo > st) lo = Math.round(st * 0.8); if (hi == null || hi < st) hi = Math.round(st * 1.25); }
  return { e_cibo: true, piatto: s(j.piatto, 80) || 'Pasto', alimenti: al, kcal_stima: st, kcal_min: lo, kcal_max: hi,
    proteine_g: n(j.proteine_g, 400), carboidrati_g: n(j.carboidrati_g, 800), grassi_g: n(j.grassi_g, 400),
    affidabilita: ['bassa', 'media', 'alta'].includes(j.affidabilita) ? j.affidabilita : 'bassa', dubbi: s(j.dubbi, 300), domanda: s(j.domanda, 200) };
}

export default async function handler(req, res) {
  if (req.method === 'GET' && /[?&]ping=1/.test(req.url || '')) { // verifica senza costi: la chiave del Gateway funziona? (elenco modelli, nessuna generazione)
    const key = gwKey(req);
    if (!key) return res.json({ ok: false, chiave: false });
    const r = await fetch('https://ai-gateway.vercel.sh/v1/credits', { headers: { authorization: 'Bearer ' + key } }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    let prova = null; // una generazione minuscola e fissa (frazioni di centesimo) per sapere se il Gateway risponde davvero
    if (/[?&]gen=1/.test(req.url || '')) { try { const g = await chat(req, MODELS, 'Rispondi solo con la parola: ok', { maxTokens: 5 }); prova = { ok: true, modello: g.model, testo: g.text.slice(0, 20) }; } catch (e) { prova = { ok: false, errore: String(e.message || e).slice(0, 200) }; } }
    return res.json({ ok: !!(r && r.ok), chiave: true, stato: r ? r.status : 0, credito: j.balance ?? null, free: j.free_balance ?? j.freeBalance ?? null, prova });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const me = await owner(req, res); if (!me) return;
  const b = await readBody(req);
  const img = String(b.image || '');
  if (!img || img.length > 3_000_000) return res.status(400).json({ error: 'foto mancante o troppo grande' });
  const mime = /png/.test(b.mime || '') ? 'image/png' : /webp/.test(b.mime || '') ? 'image/webp' : 'image/jpeg';
  try {
    const r = await chat(req, MODELS, [{ type: 'text', text: ASK + (b.nota ? '\nNota di chi manda la foto: ' + s(b.nota, 300) : '') }, { type: 'image_url', image_url: { url: `data:${mime};base64,${img}` } }], { maxTokens: 900, temperature: 0.2 });
    const m = r.text.match(/\{[\s\S]*\}/); if (!m) throw new Error('risposta non leggibile');
    return res.json({ ok: true, modello: r.model, ...clean(JSON.parse(m[0])) });
  } catch (e) { return res.status(502).json({ error: 'analisi della foto non riuscita: ' + String(e.message || e).slice(0, 160) }); }
}
