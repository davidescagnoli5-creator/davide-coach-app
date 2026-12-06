// Gemini API diretta (piano gratuito di Google AI Studio, senza carta). Chiave in env GEMINI_API_KEY.
const KEY = () => String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim().replace(/^["']|["']$/g, '').replace(/^GEMINI_API_KEY\s*=\s*/, '');
export const hasGemini = () => !!KEY();
export const keyInfo = () => { const k = KEY(); return { length: k.length, prefix: k.startsWith('AIza') ? 'AIza' : k.startsWith('AQ.') ? 'AQ.' : 'altro', spaces: /\s/.test(k) }; };
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const PREF = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash']; // prima quello che risponde sulla chiave gratuita di Davide (verificato 6/12)
let found = null, good = null; // good: ultimo modello che ha risposto, provato per primo

async function models() {
  if (found) return found;
  const extra = [];
  try {
    let r = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY() } });
    if (!r.ok) r = await fetch(`${BASE}/models?pageSize=200&key=${encodeURIComponent(KEY())}`);
    if (r.ok) {
      const j = await r.json();
      for (const m of j.models || []) {
        const id = String(m.name || '').replace(/^models\//, '');
        if (/flash/.test(id) && !/image|tts|live|audio|embedding|thinking-exp/.test(id) && (m.supportedGenerationMethods || []).includes('generateContent')) extra.push(id);
      }
    }
  } catch (e) {}
  const avail = new Set(extra);
  found = [...PREF.filter(m => !extra.length || avail.has(m)), ...extra.filter(m => !PREF.includes(m)).sort().reverse()].slice(0, 6);
  if (!found.length) found = PREF;
  return found;
}

// parts: [{text}] o [{inline_data:{mime_type,data(base64)}}]; history: [{role:'user'|'model', text}]
export async function gemini({ system, parts, history = [], json = false, maxTokens = 2048 }) {
  if (!KEY()) throw new Error('manca la chiave GEMINI_API_KEY su Vercel');
  const contents = [...history.map(h => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: h.text }] })), { role: 'user', parts }];
  const body = { contents, generationConfig: { maxOutputTokens: maxTokens, temperature: 0.6, ...(json ? { responseMimeType: 'application/json' } : {}) } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  let last = '';
  const list = await models(); const order = good && list.includes(good) ? [good, ...list.filter(x => x !== good)] : list;
  const t0 = Date.now();
  for (const m of order) {
    if (Date.now() - t0 > (maxTokens > 4000 ? 100000 : 50000)) break;
    // i modelli 2.5 "pensano" consumando i token della risposta: niente ragionamento, risposta più veloce
    const b = /2\.5/.test(m) ? { ...body, generationConfig: { ...body.generationConfig, thinkingConfig: { thinkingBudget: 0 } } } : body;
    const sig = () => AbortSignal.timeout(maxTokens > 4000 ? 90000 : 25000);
    try {
      let r = await fetch(`${BASE}/models/${m}:generateContent`, { method: 'POST', signal: sig(), headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(b) });
      let j = await r.json().catch(() => ({}));
      if (r.status === 400 || r.status === 401 || r.status === 403) { // alcune chiavi nuove (AQ.) passano solo come parametro
        const r2 = await fetch(`${BASE}/models/${m}:generateContent?key=${encodeURIComponent(KEY())}`, { method: 'POST', signal: sig(), headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
        const j2 = await r2.json().catch(() => ({})); if (r2.ok) { r = r2; j = j2; } else if (/API key/i.test(JSON.stringify(j)) && !/API key/i.test(JSON.stringify(j2))) { r = r2; j = j2; }
      }
      if (!r.ok) { last = `${m}: ${(j.error && j.error.message) || r.status}`; continue; }
      const text = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('').trim();
      if (text) { good = m; return { text, model: m }; }
      last = `${m}: risposta vuota (${((j.candidates || [])[0] || {}).finishReason || '?'})`;
    } catch (e) { last = `${m}: ${e.message || e}`; }
  }
  throw new Error(last.slice(0, 200) || 'Gemini non disponibile');
}
