// Gemini API diretta (piano gratuito di Google AI Studio, senza carta). Chiave in env GEMINI_API_KEY.
const KEY = () => String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim().replace(/^["']|["']$/g, '').replace(/^GEMINI_API_KEY\s*=\s*/, '');
export const hasGemini = () => !!KEY();
export const keyInfo = () => { const k = KEY(); return { length: k.length, prefix: k.startsWith('AIza') ? 'AIza' : k.startsWith('AQ.') ? 'AQ.' : 'altro', spaces: /\s/.test(k) }; };
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const PREF = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.0-flash'];
let found = null;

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
  for (const m of await models()) {
    try {
      let r = await fetch(`${BASE}/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(body) });
      let j = await r.json().catch(() => ({}));
      if (r.status === 400 || r.status === 401 || r.status === 403) { // alcune chiavi nuove (AQ.) passano solo come parametro
        const r2 = await fetch(`${BASE}/models/${m}:generateContent?key=${encodeURIComponent(KEY())}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const j2 = await r2.json().catch(() => ({})); if (r2.ok) { r = r2; j = j2; } else if (/API key/i.test(JSON.stringify(j)) && !/API key/i.test(JSON.stringify(j2))) { r = r2; j = j2; }
      }
      if (!r.ok) { last = `${m}: ${(j.error && j.error.message) || r.status}`; continue; }
      const text = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('').trim();
      if (text) return { text, model: m };
      last = `${m}: risposta vuota`;
    } catch (e) { last = `${m}: ${e.message || e}`; }
  }
  throw new Error(last.slice(0, 200) || 'Gemini non disponibile');
}
