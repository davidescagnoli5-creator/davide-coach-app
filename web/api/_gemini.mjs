// AI dell'app: Cloudflare Workers AI gratuito (10.000 neuroni/giorno condivisi, non addestra sui dati).
// Gemini API diretta: per i clienti solo se GEMINI_PAID=1 (fatturazione attiva), perché offrire un client
// AI a utenti SEE richiede i Paid Services. Per l'owner (Davide, uso proprio, decisione 21/12/2026:
// "Dave per me deve essere gratuito e illimitato") la chiave Gemini già configurata è il percorso
// primario gratuito e Cloudflare resta di riserva: la quota giornaliera Cloudflare non deve mai
// bloccare Dave, e il suo uso non deve consumare la quota condivisa dei clienti. Nessun upgrade a pagamento.
// Si attiva con CF_ACCOUNT_ID + CF_AI_TOKEN e/o GEMINI_API_KEY su Vercel.
const CF = () => ({ acc: String(process.env.CF_ACCOUNT_ID || '').trim(), tok: String(process.env.CF_AI_TOKEN || '').trim() });
let cfLast = ''; export const cfError = () => cfLast;
// Mai mostrare a Davide (o ai clienti) l'upsell del provider ("please upgrade to ... Paid plan")
const cleanErr = m => String(m || '').replace(/,?\s*please upgrade[^.]*\.?/i, '').replace(/AiError:\s*/g, '').trim().slice(0, 160) || 'non disponibile';
export const hasCF = () => !!(CF().acc && CF().tok);
async function viaCloudflare({ system, parts, history = [], json = false, maxTokens = 2048, ms = 0, temperature = 0.6, vision = null }) {
  const { acc, tok } = CF(); const base = `https://api.cloudflare.com/client/v4/accounts/${acc}/ai`;
  const H = { authorization: `Bearer ${tok}`, 'content-type': 'application/json' };
  const sig = AbortSignal.timeout(ms > 0 ? ms : (maxTokens > 4000 ? 100000 : 45000)); // ms: tempo che resta alla funzione (niente 504)
  const audio = parts.find(p => p.inline_data && /^audio\//.test(p.inline_data.mime_type));
  if (audio) { // trascrizione con Whisper
    const r = await fetch(`${base}/run/@cf/openai/whisper-large-v3-turbo`, { method: 'POST', headers: H, signal: sig, body: JSON.stringify({ audio: audio.inline_data.data, language: 'it' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) throw new Error('Cloudflare: ' + cleanErr(((j.errors || [])[0] || {}).message || r.status));
    const text = String((j.result || {}).text || '').trim();
    return { text: text || '[audio non comprensibile]', model: 'whisper-large-v3-turbo' };
  }
  const img = parts.some(p => p.inline_data);
  const content = img ? parts.map(p => p.inline_data ? { type: 'image_url', image_url: { url: `data:${p.inline_data.mime_type};base64,${p.inline_data.data}` } } : { type: 'text', text: String(p.text || '') })
    : parts.map(p => String(p.text || '')).join('\n');
  const sys = (system || '') + (json ? '\n\nRispondi solo con JSON valido, senza testo prima o dopo.' : '');
  const messages = [...(sys.trim() ? [{ role: 'system', content: sys }] : []), ...history.map(h => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })), { role: 'user', content }];
  const modelsCf = img ? vision || [process.env.CF_VISION || '@cf/meta/llama-4-scout-17b-16e-instruct'] : [...new Set([process.env.CF_MODEL, '@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/qwen/qwen3-30b-a3b-fp8'].filter(Boolean))];
  let model = modelsCf[0], r = null, j = {};
  for (const m of modelsCf) { model = m; r = await fetch(`${base}/v1/chat/completions`, { method: 'POST', headers: H, signal: sig, body: JSON.stringify({ model, messages, max_tokens: Math.max(maxTokens, 256), temperature, ...(img && !/gemma/.test(m) ? {} : { chat_template_kwargs: { enable_thinking: false } }) }) }); j = await r.json().catch(() => ({})); if (r.ok) break; const em = (j.error && (j.error.message || j.error)) || ((j.errors || [])[0] || {}).message || r.status; if (!vision && !quotaErr(r.status, em) && r.status < 500) break; }
  if (!r.ok) throw new Error('Cloudflare: ' + cleanErr((j.error && (j.error.message || j.error)) || ((j.errors || [])[0] || {}).message || r.status));
  let text = String((((j.choices || [])[0] || {}).message || {}).content || '').trim();
  if (json) text = text.replace(/^```(?:json)?\s*|\s*```$/g, '');
  if (!text) throw new Error('Cloudflare: risposta vuota');
  const c0 = (j.choices || [])[0] || {};
  return { text, model: model.replace(/^@cf\//, ''), finish: c0.finish_reason, usage: j.usage };
}
const PAID = () => String(process.env.GEMINI_PAID || '') === '1';
const KEYS = () => [...new Set([process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY, process.env.GOOGLE_GENERATIVE_AI_API_KEY].flatMap(v => String(v || '').split(/[\n,;]+/)).map(v => v.trim().replace(/^["']|["']$/g, '').replace(/^GEMINI_API_KEY\s*=\s*/, '')).filter(Boolean))];
const KEY0 = () => KEYS()[0] || ''; const cool = new Map(); const sleep = ms => new Promise(r => setTimeout(r, ms));
const quotaErr = (st,msg) => st === 429 || /quota|rate.?limit|resource_exhausted|too many/i.test(String(msg||''));
const KEY = () => PAID() ? KEY0() : '';
export const hasGemini = () => hasCF() || !!KEY();
export const hasOwnerFree = () => !!KEY0(); // chiave Gemini configurata: percorso gratuito dell'owner
export const keyInfo = () => { const k = KEY0(); return { paid: PAID(), length: k.length, prefix: k.startsWith('AIza') ? 'AIza' : k.startsWith('AQ.') ? 'AQ.' : 'altro', spaces: /\s/.test(k) }; };
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const PREF = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash']; // prima quello che risponde sulla chiave gratuita di Davide (verificato 6/12)
let found = null, good = null; // good: ultimo modello che ha risposto, provato per primo

async function models(key = KEY()) {
  if (found) return found;
  const extra = [];
  try {
    let r = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
    if (!r.ok) r = await fetch(`${BASE}/models?pageSize=200&key=${encodeURIComponent(key)}`);
    if (r.ok) {
      const j = await r.json();
      for (const m of j.models || []) {
        const id = String(m.name || '').replace(/^models\//, '');
        if (/flash/.test(id) && !/omni|image|tts|live|audio|embedding|thinking-exp|preview/.test(id) && (m.supportedGenerationMethods || []).includes('generateContent')) extra.push(id);
      }
    }
  } catch (e) {}
  const avail = new Set(extra);
  found = [...PREF, ...extra.filter(m => !PREF.includes(m)).sort()].slice(0, 8); // alias PREF provati anche se /models non li elenca
  if (!found.length) found = PREF;
  return found;
}

// parts: [{text}] o [{inline_data:{mime_type,data(base64)}}]; history: [{role:'user'|'model', text}]
// ownerFree: richiesta dell'owner (Davide) o automazione owner: Gemini gratuito primario, Cloudflare riserva.
export async function gemini({ system, parts, history = [], json = false, maxTokens = 2048, ms = 0, temperature = 0.6, ownerFree = false, vision = null }) {
  const directKey = (PAID() || ownerFree) ? KEY0() : '';
  const audio = parts.some(p => p.inline_data && /^audio\//.test(p.inline_data.mime_type));
  let firstErr = '';
  if (ownerFree && directKey) { // audio owner incluso: Gemini gratuito primario, Cloudflare riserva
    for (const k of KEYS()) { try { return await viaGeminiDirect(k, { system, parts, history, json, maxTokens, temperature }); } catch (e) { firstErr = String(e.message || e).slice(0, 240); } }
  }
  let cfErr = '';
  if (hasCF()) { try { const r = await viaCloudflare({ system, parts, history, json, maxTokens, ms, temperature, vision }); cfLast = ''; return r; } catch (e) { cfErr = cfLast = String(e.message || e).slice(0, 200); if (!directKey) throw new Error(cleanErr(cfErr) === 'non disponibile' ? 'AI non disponibile in questo momento, riprova tra poco' : cfErr); } }
  if (!directKey) throw new Error(firstErr || 'manca la configurazione AI su Vercel (CF_ACCOUNT_ID/CF_AI_TOKEN, oppure GEMINI_API_KEY)');
  for (const k of KEYS()) { try { return await viaGeminiDirect(k, { system, parts, history, json, maxTokens, temperature }); } catch (e) { firstErr = String(e.message || e).slice(0, 240); } }
  throw new Error('Quota AI gratuita temporaneamente esaurita su tutti i modelli/provider configurati. Nessuna bozza creata: riprova più tardi, la ripresa non duplica. Dettaglio: ' + [firstErr, cfErr].filter(Boolean).join(' | ').slice(0, 240));
}

async function viaGeminiDirect(key, { system, parts, history = [], json = false, maxTokens = 2048, temperature = 0.6 }) {
  const contents = [...history.map(h => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: h.text }] })), { role: 'user', parts }];
  const body = { contents, generationConfig: { maxOutputTokens: maxTokens, temperature, ...(json ? { responseMimeType: 'application/json' } : {}) } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  let last = '';
  const list = await models(key); const order = good && list.includes(good) ? [good, ...list.filter(x => x !== good)] : list;
  const t0 = Date.now();
  for (const m of order) { if ((cool.get(key.slice(-6)+m)||0) > Date.now()) { last = m + ': quota in pausa'; continue; }
    if (Date.now() - t0 > (maxTokens > 4000 ? 100000 : 50000)) break;
    // i modelli 2.5 "pensano" consumando i token della risposta: niente ragionamento, risposta più veloce
    const b = /2\.5/.test(m) ? { ...body, generationConfig: { ...body.generationConfig, thinkingConfig: { thinkingBudget: 0 } } } : body;
    const sig = () => AbortSignal.timeout(maxTokens > 4000 ? 90000 : 25000);
    try {
      let r = await fetch(`${BASE}/models/${m}:generateContent`, { method: 'POST', signal: sig(), headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(b) });
      let j = await r.json().catch(() => ({}));
      if (r.status === 400 || r.status === 401 || r.status === 403) { // alcune chiavi nuove (AQ.) passano solo come parametro
        const r2 = await fetch(`${BASE}/models/${m}:generateContent?key=${encodeURIComponent(key)}`, { method: 'POST', signal: sig(), headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
        const j2 = await r2.json().catch(() => ({})); if (r2.ok) { r = r2; j = j2; } else if (/API key/i.test(JSON.stringify(j)) && !/API key/i.test(JSON.stringify(j2))) { r = r2; j = j2; }
      }
      if (!r.ok) { const em = (j.error && j.error.message) || r.status; last = `${m}: ${em}`; if (quotaErr(r.status, em)) cool.set(key.slice(-6)+m, Date.now()+10*60e3); else if (r.status >= 500) await sleep(1200); continue; }
      const text = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('').trim();
      if (text) { good = m; return { text, model: m }; }
      last = `${m}: risposta vuota (${((j.candidates || [])[0] || {}).finishReason || '?'})`;
    } catch (e) { last = `${m}: ${e.message || e}`; }
  }
  throw new Error(last.slice(0, 300) || 'Gemini non disponibile');
}
