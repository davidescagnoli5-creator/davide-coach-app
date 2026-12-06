// Trascrive un vocale della chat (Gemini via Vercel AI Gateway) e salva il testo nel messaggio.
import { generateText } from 'ai';
import { SB, hdr, tokenOf, body } from './_sb.mjs';

const MODELS = ['google/gemini-2.5-flash', 'google/gemini-3-flash', 'google/gemini-2.0-flash'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const token = tokenOf(req); if (!token) return res.status(401).json({ error: 'accesso richiesto' });
  const { id } = await body(req);
  const q = await fetch(`${SB}/rest/v1/messages?id=eq.${encodeURIComponent(id)}&select=id,kind,audio_path,transcript`, { headers: hdr(token) });
  const [m] = q.ok ? await q.json() : [];
  if (!m || m.kind !== 'audio') return res.status(404).json({ error: 'vocale non trovato' });
  if (m.transcript) return res.json({ text: m.transcript });
  const a = await fetch(`${SB}/storage/v1/object/authenticated/voice/${m.audio_path.split('/').map(encodeURIComponent).join('/')}`, { headers: hdr(token) });
  if (!a.ok) return res.status(404).json({ error: 'file audio non trovato' });
  const buf = new Uint8Array(await a.arrayBuffer());
  const ext = m.audio_path.split('.').pop();
  const mediaType = ext === 'm4a' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : 'audio/webm';
  let text = '', last = null;
  for (const model of MODELS) {
    try {
      const r = await generateText({
        model,
        messages: [{ role: 'user', content: [
          { type: 'text', text: 'Trascrivi parola per parola questo messaggio vocale (di solito in italiano). Rispondi solo con il testo trascritto, con punteggiatura normale, senza commenti. Se non si sente niente rispondi esattamente: [audio non comprensibile]' },
          { type: 'file', mediaType, data: buf }
        ] }]
      });
      text = (r.text || '').trim(); if (text) break;
    } catch (e) { last = e; }
  }
  if (!text) return res.status(502).json({ error: 'servizio di trascrizione non disponibile' + (last ? ': ' + String(last.message || last).slice(0, 160) : '') });
  await fetch(`${SB}/rest/v1/messages?id=eq.${m.id}`, { method: 'PATCH', headers: { ...hdr(token), 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ transcript: text }) });
  res.json({ text });
}
