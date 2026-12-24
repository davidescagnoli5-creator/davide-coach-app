// Trascrive un vocale della chat (Gemini via Vercel AI Gateway) e salva il testo nel messaggio.
import { generateText } from 'ai';
import { SB, hdr, tokenOf, userOf, body, aiAllowed, coachAiOk, planOk, isOwner, NO_PLAN, NO_AI, NO_AI_ME } from './_sb.mjs';
import { gemini, hasGemini, hasOwnerFree } from './_gemini.mjs';
import { aiGate, aiTranscribe } from './_byok.mjs';

const MODELS = ['google/gemini-2.5-flash', 'google/gemini-3-flash', 'google/gemini-2.0-flash'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const token = tokenOf(req); if (!token) return res.status(401).json({ error: 'accesso richiesto' });
  const b = await body(req);
  const gate = await aiGate(token); // AI dell'app nel piano, oppure AI personale collegata (BYOK)
  if (!gate.ok) return res.status(403).json({ error: gate.error });
  if (b.audio) { // vocale diretto (Coach AI): non si salva nulla, si restituisce solo il testo
    const u = await userOf(token); if (!u) return res.status(401).json({ error: 'accesso richiesto' });
    // GDPR: la voce di un cliente va al servizio di trascrizione solo con il suo consenso AI (il coach che detta per sé non ne ha bisogno)
    if (b.id) { // vocale della chat: decide il consenso del cliente di quella conversazione
      const mm = await fetch(`${SB}/rest/v1/messages?id=eq.${encodeURIComponent(b.id)}&select=client_id`, { headers: hdr(token) }).then(r => r.ok ? r.json() : []).catch(() => []);
      if (!mm[0] || !(await coachAiOk(token, mm[0].client_id))) return res.status(403).json({ error: NO_AI });
    } else {
      const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${u.id}&select=role`, { headers: hdr(token) }).then(r => r.ok ? r.json() : []).catch(() => []);
      if (!(pr[0] && pr[0].role === 'pro') && !(await aiAllowed(token))) return res.status(403).json({ error: NO_AI_ME });
    }
    if (String(b.audio).length > 4300000) return res.status(413).json({ error: 'vocale troppo lungo' });
    const mt = /wav/.test(b.mime || '') ? 'audio/wav' : /mp4|m4a|aac/.test(b.mime || '') ? 'audio/mp4' : /ogg/.test(b.mime || '') ? 'audio/ogg' : /mpeg|mp3/.test(b.mime || '') ? 'audio/mp3' : 'audio/webm';
    const r = await run(token, Buffer.from(String(b.audio), 'base64'), mt);
    if (!r.text) return res.status(502).json({ error: r.error });
    if (b.id) await fetch(`${SB}/rest/v1/messages?id=eq.${encodeURIComponent(b.id)}`, { method: 'PATCH', headers: { ...hdr(token), 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ transcript: r.text }) }).catch(() => {});
    return res.json({ text: r.text });
  }
  const { id } = b;
  const q = await fetch(`${SB}/rest/v1/messages?id=eq.${encodeURIComponent(id)}&select=id,kind,audio_path,transcript,client_id`, { headers: hdr(token) });
  const [m] = q.ok ? await q.json() : [];
  if (!m || m.kind !== 'audio') return res.status(404).json({ error: 'vocale non trovato' });
  if (m.transcript) return res.json({ text: m.transcript });
  if (!(await coachAiOk(token, m.client_id))) return res.status(403).json({ error: NO_AI });
  const a = await fetch(`${SB}/storage/v1/object/authenticated/voice/${m.audio_path.split('/').map(encodeURIComponent).join('/')}`, { headers: hdr(token) });
  if (!a.ok) return res.status(404).json({ error: 'file audio non trovato' });
  const buf = new Uint8Array(await a.arrayBuffer());
  const ext = m.audio_path.split('.').pop();
  const mediaType = ext === 'm4a' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : 'audio/webm';
  const r = await run(token, buf, mediaType); const text = r.text;
  if (!text) return res.status(502).json({ error: r.error });
  await fetch(`${SB}/rest/v1/messages?id=eq.${m.id}`, { method: 'PATCH', headers: { ...hdr(token), 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ transcript: text }) });
  res.json({ text });
}

const ASK = 'Trascrivi parola per parola questo messaggio vocale (di solito in italiano). Rispondi solo con il testo trascritto, con punteggiatura normale, senza commenti. Se non si sente niente rispondi esattamente: [audio non comprensibile]';
export async function run(token, buf, mediaType) {
  try { // prima la chiave personale dell'utente (BYOK), se attiva
    const t = token ? await aiTranscribe(token, buf, mediaType) : ''; // senza token solo la prova ?ping=meal, con un vocale finto: gli utenti passano sempre da aiGate o dal login
    if (t) return { text: t };
  } catch (e) { if (e.code === 'BYOK_BLOCKED') return { error: e.message }; }
  let text = '', last = null;
  const ownerFree = await isOwner(token).catch(() => false); // vocali dell'owner: mai bloccati dalla quota condivisa
  if (hasGemini() || (ownerFree && hasOwnerFree())) {
    try { const r = await gemini({ parts: [{ text: ASK }, { inline_data: { mime_type: mediaType, data: Buffer.from(buf).toString('base64') } }], maxTokens: 2048, ownerFree }); return { text: r.text }; }
    catch (e) { return { error: 'trascrizione non riuscita: ' + String(e.message || e).slice(0, 160) }; }
  }
  if (ownerFree) return { error: 'trascrizione gratuita owner temporaneamente non disponibile: nessun gateway a quota usato' };
  for (const model of MODELS) {
    try {
      const r = await generateText({
        model, providerOptions: { gateway: { disallowPromptTraining: true } },
        messages: [{ role: 'user', content: [
          { type: 'text', text: 'Trascrivi parola per parola questo messaggio vocale (di solito in italiano). Rispondi solo con il testo trascritto, con punteggiatura normale, senza commenti. Se non si sente niente rispondi esattamente: [audio non comprensibile]' },
          { type: 'file', mediaType, data: buf }
        ] }]
      });
      text = (r.text || '').trim(); if (text) break;
    } catch (e) { last = e; }
  }
  return text ? { text } : { error: 'servizio di trascrizione non disponibile' + (last ? ': ' + String(last.message || last).slice(0, 160) : '') };
}
