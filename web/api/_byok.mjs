// "Collega la tua AI" (BYOK): instrada ogni chiamata AI alla chiave personale dell'utente quando attiva.
// La chiave non passa mai da qui: la legge solo la Edge Function Supabase "ai" (Vault, service role).
// Ripiego sull'AI dell'app solo se il piano dell'utente la include; altrimenti errore pulito.
// Se SQL/Edge Function BYOK non sono ancora attivi, il comportamento resta quello di prima (AI dell'app).
import { SB, KEY, hdr, planOk, isOwner } from './_sb.mjs';
import { gemini, hasGemini, hasOwnerFree } from './_gemini.mjs';
import { withScience, validateScienceText } from './_science.mjs';

export const NO_AI_ACCESS = 'Le funzioni AI sono incluse nei piani a pagamento, oppure collega la tua AI da Aspetto → La tua AI (add-on nel piano).';

async function edge(token, payload, ms = 100000) {
  const r = await fetch(`${SB}/functions/v1/ai`, {
    method: 'POST', signal: AbortSignal.timeout(ms),
    headers: { ...hdr(token), 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('edge ' + r.status);
  return j;
}

export async function byokState(token) {
  if (!token) return null;
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/ai_my_connection`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json' }, body: '{}' });
    if (!r.ok) return null; // SQL BYOK non ancora applicato: si comporta come prima
    return await r.json();
  } catch (e) { return null; }
}

export async function aiGate(token) {
  if (await isOwner(token).catch(() => false)) return { ok: true, via: 'owner' }; // Davide owner: mai quota mensile/piano/BYOK, percorso gratuito dedicato
  if (await planOk(token)) return { ok: true, via: 'app' };
  const st = await byokState(token);
  if (st && st.connected && st.enabled && st.byok_ok) return { ok: true, via: 'byok' };
  return { ok: false, error: NO_AI_ACCESS };
}

function blocked(message) { const e = new Error(message); e.code = 'BYOK_BLOCKED'; return e; }
function noApp() { const e = new Error('AI dell\'app non configurata'); e.code = 'NO_APP_AI'; return e; }

// Modelli di Vercel AI Gateway (stesso account Vercel dell'app, accesso con OIDC, nessuna chiave da gestire).
// Usato dal banco di prova di Dave (?ping=assistbench) e, se in Vercel c'è APP_AI_MODEL, come AI dell'app al posto di Gemma.
export async function gatewayComplete(model, { system = '', messages, maxTokens = 1200, ms = 0 }) {
  const { generateText } = await import('ai');
  const ctl = ms ? AbortSignal.timeout(Math.max(8000, ms)) : undefined;
  const r = await generateText({ model, system, messages: messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') })), maxOutputTokens: maxTokens, temperature: 0.3, abortSignal: ctl, providerOptions: { gateway: { disallowPromptTraining: true } } });
  return { text: String(r.text || '').trim(), model: 'gateway/' + model, source: 'app', usage: r.usage };
}
// solo per Dave e per il generatore dei piani (quality: true): le chat dei clienti restano su Gemma
const APP_MODEL = () => String(process.env.APP_AI_MODEL || '').trim();

export async function appComplete({ system, messages, json = false, maxTokens = 1200, ms = 0, science = true, showSources = true, quality = false, owner = false }) {
  const sci = await withScience(system, messages, { science }); system = sci.system;
  // owner: mai gateway a quota/costo, solo gratuito diretto+Cloudflare
  if (quality && APP_MODEL() && !owner) { try { const r = await gatewayComplete(APP_MODEL(), { system: system + (json ? '\n\nRispondi solo con JSON valido, senza testo prima o dopo.' : ''), messages, maxTokens, ms }); if (r.text) return { ...r, text: validateScienceText(r.text, sci.evidence, { showSources }), science: showSources ? sci.evidence : null }; } catch (e) { /* gateway non disponibile: Gemma come prima */ } }
  if (!hasGemini() && !(owner && hasOwnerFree())) throw noApp();
  const h = messages.slice(0, -1).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', text: m.content }));
  while (h.length && h[0].role === 'model') h.shift();
  const r = await gemini({ system, history: h, parts: [{ text: messages[messages.length - 1].content }], json, maxTokens, ms, ownerFree: !!owner });
  return { text: validateScienceText(r.text, sci.evidence, { showSources }), model: r.model, source: 'app', science: showSources ? sci.evidence : null };
}

// messages: [{role:'user'|'assistant', content}] (ultimo = richiesta corrente)
// budget (ms): tempo massimo complessivo. La AI personale (BYOK) ne usa al massimo la metà (max 45 s): se è lenta
// (es. OpenRouter senza crediti che ripiega sui modelli gratuiti) si passa all'AI dell'app con il tempo che resta.
export async function aiComplete(token, { system = '', messages, json = false, maxTokens = 1200, budget = 0, st = null, science = true, showSources = true, noFree = false, quality = false }) {
  const sci = await withScience(system, messages, { science }); system = sci.system;
  let byokError = ''; const t0 = Date.now();
  const plan = planOk(token).catch(() => false); // in parallelo con la Edge Function: niente attesa in fila quando si usa l'AI dell'app
  const ownerP = isOwner(token).catch(() => false); // owner: percorso AI gratuito dedicato, mai bloccato dalla quota condivisa
  const ownerEarly = await ownerP;
  if (ownerEarly) return appComplete({ system, messages, json, maxTokens, science: false, showSources, quality, owner: true, ms: budget ? Math.max(8000, budget - (Date.now() - t0)) : 0 }).then(r => ({ ...r, text: validateScienceText(r.text, sci.evidence, { showSources }), science: showSources ? sci.evidence : null }));
  try {
    if (st && st.byokSlow) throw new Error('skip'); // st: stato condiviso tra le chiamate di una stessa richiesta (AI personale già troppo lenta)
    const j = await edge(token, { action: 'complete', system, messages, json, maxTokens, science_done: !!sci.evidence || science === false, ...(noFree ? { no_free: true } : {}) }, budget ? Math.max(8000, Math.min(45000, Math.round(budget * 0.5))) : 100000);
    if (j.route === 'byok' && j.text) return { text: validateScienceText(j.text, sci.evidence, { showSources }), model: 'byok/' + j.provider + '/' + j.model, source: 'byok', science: showSources ? sci.evidence : null };
    if (j.route === 'blocked') throw blocked(j.reason || NO_AI_ACCESS);
    if (j.route === 'fallback' && j.byok_error) byokError = j.byok_error;
  } catch (e) {
    if (e.code === 'BYOK_BLOCKED') throw e;
    if (e.name === 'TimeoutError' || e.name === 'AbortError' || (st && st.byokSlow)) { if (st) st.byokSlow = true; byokError = 'x'; }
    if (byokError === 'x') byokError = 'la tua AI personale non ha risposto in tempo: riprova o scegli un modello più veloce in La tua AI';
    // Edge BYOK non raggiungibile/non ancora attiva: si prosegue con l'AI dell'app come prima
  }
  if (st && byokError) st.byokError = byokError;
  if (await plan) return appComplete({ system, messages, json, maxTokens, science: false, showSources, quality, owner: await ownerP, ms: budget ? Math.max(8000, budget - (Date.now() - t0)) : 0 }).then(r => ({ ...r, text: validateScienceText(r.text, sci.evidence, { showSources }), science: showSources ? sci.evidence : null }));
  throw blocked(byokError || NO_AI_ACCESS);
}

// Trascrizione: testo con la chiave dell'utente, oppure null = usa il percorso AI dell'app del chiamante
export async function aiTranscribe(token, buf, mime) {
  if (await isOwner(token).catch(() => false)) return null; // owner: trascrizione gratuita app, mai Edge/BYOK/quota
  let byokError = '';
  try {
    const j = await edge(token, { action: 'transcribe', audio: Buffer.from(buf).toString('base64'), mime }, 90000);
    if (j.route === 'byok' && j.text) return j.text;
    if (j.route === 'blocked') throw blocked(j.reason || NO_AI_ACCESS);
    if (j.route === 'fallback' && j.byok_error) byokError = j.byok_error;
  } catch (e) {
    if (e.code === 'BYOK_BLOCKED') throw e;
  }
  if (await planOk(token)) return null;
  throw blocked(byokError || NO_AI_ACCESS);
}
