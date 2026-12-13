// Coach AI con il metodo di Davide (Claude via Vercel AI Gateway).
// mode "reply": legge la conversazione cliente-coach (vocali già trascritti) e propone una risposta al coach.
// mode "chat": risponde direttamente al cliente nella sezione Coach AI.
import { generateText } from 'ai';
import { tokenOf, userOf, body, aiAllowed, planOk, NO_PLAN, NO_AI, NO_AI_ME } from './_sb.mjs';
import { gemini, hasGemini, hasCF, cfError, keyInfo } from './_gemini.mjs';
import { aiText, coachAi } from './_ai.mjs';
import { assist, looks, SAMPLE } from './_assist.mjs';
import { aiComplete, aiGate } from './_byok.mjs';
import live, { cors, ping as livePing } from './_live.mjs';

const MODELS = ['anthropic/claude-sonnet-5.5', 'anthropic/claude-sonnet-4.5', 'anthropic/claude-sonnet-4'];
const VOICE = `Scrivi come Davide, coach italiano di nutrizione e allenamento: diretto, concreto, dai del tu, numeri precisi (grammi, kg, serie, minuti), una sola cosa da fare per prima, prendi posizione. Frasi brevi alternate a frasi più lunghe. Niente elenchi lunghi, niente emoji, niente frasi da chatbot. Evidenze prima delle mode (creatina 3-5 g al giorno, proteine 1,6-2,2 g/kg, progressione su RPE, sonno e passi contano). Non fai diagnosi e non tocchi farmaci: su dolore acuto, sintomi, patologie, gravidanza o disturbi alimentari dici di sentire il medico.`;

export default async function handler(req, res) {
  cors(req, res); // Quasar (altro dominio) chiama mode 'live'
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET' && /[?&]ping=live/.test(req.url || '')) return livePing(res);
  if (req.method === 'GET' && /[?&]ping=1/.test(req.url || '')) { // verifica del collegamento AI, senza dati
    if (!hasGemini()) return res.json({ ok: false, provider: 'gateway', error: 'GEMINI_API_KEY assente' });
    try { const r = await gemini({ parts: [{ text: 'Rispondi solo: ok' }], maxTokens: 20 }); return res.json({ ok: true, provider: /gemini/.test(r.model) ? 'gemini' : 'cloudflare', cf: hasCF(), cfError: cfError() || undefined, model: r.model }); }
    catch (e) { return res.json({ ok: false, cf: hasCF(), key: keyInfo(), error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=chat/.test(req.url || '')) { // prova della chat del Coach AI con una domanda fissa
    const t0 = Date.now();
    try { const r = await gemini({ system: VOICE, parts: [{ text: 'Posso prendere la creatina la sera?' }], maxTokens: 1200 }); return res.json({ ok: true, ms: Date.now() - t0, model: r.model, finish: r.finish, usage: r.usage, text: r.text }); }
    catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=assist/.test(req.url || '')) { // prova dell'assistente del professionista su una schermata finta
    const t0 = Date.now();
    try { const r = await assist(SAMPLE, null); return res.json({ ok: true, ms: Date.now() - t0, ...r }); }
    catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=vision/.test(req.url || '')) { // prova degli allegati dell'assistente: griglia di fotogrammi finta (omino che fa squat)
    const t0 = Date.now();
    try {
      const im = await fetch(`https://${req.headers.host}/img/prova-visione.jpg`); if (!im.ok) throw new Error('immagine di prova ' + im.status);
      const data = Buffer.from(await im.arrayBuffer()).toString('base64');
      const r = await assist({ ...SAMPLE, attach: [{ kind: 'video', name: 'squat.mp4', frames: 6, dur: 10, data }], messages: [{ role: 'user', content: 'Guarda il video: cosa fa e cosa correggeresti?' }] }, null);
      return res.json({ ok: true, ms: Date.now() - t0, ...r });
    } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const fk = req.headers['x-flows-ai'];
  if (fk) { // passi AI delle automazioni: chiamata dal motore flows (Supabase) con la chiave condivisa FLOWS_AI_KEY
    if (!process.env.FLOWS_AI_KEY || fk !== process.env.FLOWS_AI_KEY) return res.status(401).json({ error: 'non autorizzato' });
    const fb = await body(req);
    // foto opzionale (Quasar, foto dei pasti): con l'immagine Cloudflare usa il modello con visione (llama-4-scout)
    const img = typeof fb.image === 'string' && fb.image.length > 0 && fb.image.length <= 2000000 ? fb.image : '';
    const mime = /^image\/(png|webp)$/.test(fb.mime || '') ? fb.mime : 'image/jpeg';
    const parts = [{ text: String(fb.user || '').slice(0, 12000) }, ...(img ? [{ inline_data: { mime_type: mime, data: img } }] : [])];
    // big: aggiornamento automatico mappa per l'account owner (step 43), risposta JSON lunga sull'AI gratuita
    const big = !!fb.big;
    try { const r = await gemini({ system: String(fb.system || '').slice(0, big ? 12000 : 8000), parts: big ? [{ text: String(fb.user || '').slice(0, 24000) }] : parts, json: !!fb.json, maxTokens: Math.min(+fb.maxTokens || 500, big ? 6000 : 1000) }); return res.json({ text: r.text, model: r.model }); }
    catch (e) { return res.status(502).json({ error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'POST' && /[?&]live=1/.test(req.url || '')) return live(req, res); // Quasar dal vivo: voce, streaming, correzioni
  const user = await userOf(tokenOf(req));
  const b = await body(req);
  const gate = await aiGate(tokenOf(req)); // AI dell'app nel piano, oppure AI personale collegata (BYOK)
  if (!gate.ok) return res.status(403).json({ error: gate.error });
  if (b.mode === 'palette') { // palette colori dell'app da una descrizione
    const p = String(b.prompt || '').slice(0, 200);
    try {
      const r = await aiComplete(tokenOf(req), { json: true, maxTokens: 300, messages: [{ role: 'user', content: `Crea una palette per un'app di salute e allenamento ispirata a: "${p}". Rispondi solo con JSON {"name":"nome breve in italiano","blu":"#rrggbb colore principale per pulsanti, leggibile con testo bianco sopra","blk":"#rrggbb accento molto scuro (quasi nero) intonato","ice":"#rrggbb sfondo tenue molto chiaro intonato al principale","bg":"#rrggbb sfondo pagina quasi bianco"}` }] });
      const j = JSON.parse(String(r.text).replace(/^```json|```$/g, '').trim());
      return res.json(j);
    } catch (e) { return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 120) }); }
  }
  if (b.mode === 'maptheme') { // tema grafico della mappa strategica da una descrizione
    const p = String(b.prompt || '').slice(0, 200);
    try {
      const r = await aiComplete(tokenOf(req), { json: true, maxTokens: 500, messages: [{ role: 'user', content: `Crea un tema grafico per una mappa 3D di un percorso di allenamento (strada che attraversa un paesaggio con archi per le fasi) ispirato a: "${p}". Rispondi solo con JSON con colori #rrggbb: {"name":"nome breve in italiano","sky":["colore alto del cielo","colore orizzonte"],"fog":"nebbia, simile all'orizzonte","g1":"terreno chiaro","g2":"terreno scuro / vegetazione","road":"strada","done":"tratto completato, ben visibile","now":"punto attuale, molto acceso","fut":"tratto futuro, tenue","gate":"archi e strutture","glow":"luci e bagliori","sign":"fondo dei cartelli, scuro","signT":"testo evidenziato sui cartelli, chiaro","ink":"testo su carta","paper":"sfondo della mappa vista dall'alto","sun":"luce del sole","deco":"uno tra crystal, pylon, pine, tree","part":"uno tra snow, spark, leaves, fireflies","night":true o false,"metal":numero 0-1 quanto le strutture sono metalliche}` }] });
      const j = JSON.parse(String(r.text).replace(/^```json|```$/g, '').trim());
      return res.json(j);
    } catch (e) { return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 120) }); }
  }
  if (b.mode === 'assist') { // assistente del professionista: icona AI in ogni sezione
    const Ca = await coachAi(tokenOf(req), user);
    if (!user || !Ca || Ca.role !== 'pro') return res.status(403).json({ error: 'L\'assistente è per i professionisti' });
    try { return res.json(await assist(b, Ca, tokenOf(req))); }
    catch (e) { return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) }); }
  }
  let system, messages;
  // voce del coach: il suo profilo AI se l'ha compilato, altrimenti lo stile di base
  const C = await coachAi(tokenOf(req), user);
  let voice = (C && aiText(C.ai, C.name)) || VOICE;
  if (b.aiPreview && C && C.role === 'pro') voice = aiText(b.aiPreview, C.name) || voice; // prova dall'editor "La mia AI"
  if (b.mode === 'reply') {
    if (!user) return res.status(401).json({ error: 'accesso richiesto' });
    // GDPR: la chat del cliente va all'AI solo se lui ha dato il consenso; il nome non si invia
    if (!b.client_id || !(await aiAllowed(tokenOf(req), b.client_id))) return res.status(403).json({ error: NO_AI });
    const conv = (Array.isArray(b.conv) ? b.conv : []).slice(-30).map(m => `${m.from === 'coach' ? 'COACH' : 'CLIENTE'}: ${String(m.text || '').slice(0, 2000)}`).join('\n');
    system = `${voice}\nSei l'assistente di ${b.coach || 'Davide'}. Leggi la chat con il cliente (chiamalo {NOME} se serve il nome; i messaggi marcati [vocale] sono vocali trascritti) e scrivi la bozza della prossima risposta del coach, pronta da inviare. Rispondi solo con il testo del messaggio, al massimo 120 parole. Se manca un dato per rispondere bene, fai una domanda precisa.`;
    messages = [{ role: 'user', content: `Chat:\n${conv || '(vuota)'}\n\nScrivi la risposta del coach.` }];
  } else {
    // GDPR: un cliente collegato usa l'AI solo con il consenso; la vista dimostrativa (senza account) non ha dati reali
    if (user && C && C.role === 'client' && !(await aiAllowed(tokenOf(req)))) return res.status(403).json({ error: NO_AI_ME });
    system = `${voice}\nRispondi al cliente come suo coach AI. ${String(b.context || '').slice(0, 3000)}`;
    messages = (Array.isArray(b.messages) ? b.messages : []).slice(-20).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 4000) }));
    if (!messages.length) return res.status(400).json({ error: 'nessun messaggio' });
  }
  try {
    const r = await aiComplete(tokenOf(req), { system, messages, maxTokens: 1200 });
    return res.json({ text: r.text, model: r.model });
  } catch (e) {
    if (e.code === 'BYOK_BLOCKED') return res.status(403).json({ error: e.message });
    if (e.code !== 'NO_APP_AI') return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) });
    // NO_APP_AI: AI dell'app non configurata qui, si prova il gateway qui sotto
  }
  let last = null;
  for (const model of MODELS) {
    try { const r = await generateText({ model, system, messages, maxOutputTokens: 600, providerOptions: { gateway: { disallowPromptTraining: true } } }); if (r.text) return res.json({ text: r.text.trim(), model }); }
    catch (e) { last = e; }
  }
  res.status(502).json({ error: 'AI non disponibile' + (last ? ': ' + String(last.message || last).slice(0, 160) : '') });
}
