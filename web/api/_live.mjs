// Quasar dal vivo (POST /api/coach mode "live"): per titolare e professionisti.
// Una sola richiesta: voce -> testo (Whisper large v3 turbo, Cloudflare, gratis) -> risposta in streaming (Gemma, Cloudflare).
// Il browser riceve eventi SSE: heard (cosa ha capito), switch/coach (correzioni), d (pezzi di risposta), end.
// Sicurezza dolore su regole fisse (_safety.mjs): con allarme risponde il testo fisso, con dolore niente streaming e controllo dell'uscita.
import { SB, hdr, tokenOf, userOf, body } from './_sb.mjs';
import { gemini } from './_gemini.mjs';
import { assess, alarmReply, checkOutput } from './_safety.mjs';
import { withScience, validateScienceText } from './_science.mjs';
import { davideVideoGuide, appendRequestedVideos } from './_videoclienti.mjs';
import { SCENARI, DEFAULT_BASE_PROMPT, VOICE_RULES, CHAT_RULES, ANSWER_FIRST_PRECEDENCE, activeRules, isDirectQuestion, answerIssues, enforceOneQuestion, eggFallback, COACH, CUE, TO_COACH, TO_CLIENT, SAY_COACH, SAY_CLIENT, SYS, prompt as coachPrompt, parse as coachParse } from './_quasar.mjs';

export const ORIGINS = /^https:\/\/(quasar-ai-chi\.vercel\.app|quasar-ai(-[a-z0-9-]+)?\.vercel\.app|app-salute-davide\.vercel\.app)$|^http:\/\/localhost(:\d+)?$/;
export function cors(req, res) {
  const o = String(req.headers.origin || '');
  if (ORIGINS.test(o)) { res.setHeader('access-control-allow-origin', o); res.setHeader('vary', 'origin'); res.setHeader('access-control-allow-headers', 'authorization, content-type'); res.setHeader('access-control-allow-methods', 'POST, GET, OPTIONS'); res.setHeader('access-control-max-age', '86400'); }
}

const CF = () => ({ acc: String(process.env.CF_ACCOUNT_ID || '').trim(), tok: String(process.env.CF_AI_TOKEN || '').trim() });
const MODEL = () => process.env.CF_LIVE_MODEL || process.env.CF_MODEL || '@cf/google/gemma-4-26b-a4b-it';
const BASE = DEFAULT_BASE_PROMPT.replace(/\nCiti le fonti[^\n]*/, '');

// frasi che Whisper inventa sul silenzio (sottotitoli dei video su cui è stato addestrato)
const GHOST = /(sottotitoli (creati|a cura|e revisione)|amara\.org|qtss|grazie (per|a tutti per) (la visione|l'ascolto|aver guardato)|iscriviti al canale|alla prossima\.?$|^\W*(grazie|ciao)\W*$|musica\W*$)/i;
export const VOCAB = 'Conversazione in italiano tra un coach di nutrizione e allenamento e il suo cliente. Parole frequenti: Quasar, correzione, modalità coach, cliente, proteine, carboidrati, grassi, calorie, colazione, pranzo, cena, spuntino, squat, panca, stacco, serie, ripetizioni, RPE, passi, sonno, HRV, readiness, peso, chili, grammi, ginocchio, schiena, dolore, allenamento, integratori, creatina.';

export async function whisper(b64, f = fetch, ownerFree = false) {
  if (ownerFree) { // owner: trascrizione sul percorso gratuito dedicato, mai bloccato dalla quota condivisa
    try { const r = await gemini({ parts: [{ text: 'Trascrivi parola per parola questo messaggio vocale in italiano. Rispondi solo con il testo trascritto.' }, { inline_data: { mime_type: 'audio/wav', data: b64 } }], maxTokens: 1024, ownerFree: true }); return cleanHeard(r.text); } catch (e) { /* riserva Cloudflare qui sotto */ }
  }
  const { acc, tok } = CF(); if (!acc || !tok) throw new Error('AI vocale non configurata');
  const r = await f(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/@cf/openai/whisper-large-v3-turbo`, {
    method: 'POST', signal: AbortSignal.timeout(20000), headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' },
    body: JSON.stringify({ audio: b64, language: 'it', task: 'transcribe', vad_filter: true, initial_prompt: VOCAB, condition_on_previous_text: false, no_speech_threshold: 0.5 }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error('trascrizione: ' + String(((j.errors || [])[0] || {}).message || r.status).replace(/,?\s*please upgrade[^.]*\.?/i, '').slice(0, 120));
  return cleanHeard(String((j.result || {}).text || ''));
}
export function cleanHeard(t) {
  t = t.replace(/\s+/g, ' ').trim();
  if (!t || GHOST.test(t) || t.includes(VOCAB.slice(0, 40))) return '';
  return t;
}

// modello Cloudflare (API compatibile OpenAI); onDelta presente = streaming
export async function llm({ system, user, maxTokens = 220, temperature = 0.6, onDelta = null, ownerFree = false }, f = fetch) {
  if (ownerFree) { // owner: Gemini gratuito primario (risposta intera, emessa come un unico delta), Cloudflare riserva
    try { const r = await gemini({ system, parts: [{ text: user }], maxTokens, temperature, ownerFree: true }); if (onDelta && r.text) onDelta(r.text); return r; } catch (e) { /* riserva Cloudflare qui sotto */ }
  }
  const { acc, tok } = CF(); if (!acc || !tok) throw new Error('AI non configurata');
  const model = MODEL();
  const r = await f(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/v1/chat/completions`, {
    method: 'POST', signal: AbortSignal.timeout(40000), headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, stream: !!onDelta, max_tokens: maxTokens, temperature, chat_template_kwargs: { enable_thinking: false },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error('modello: ' + String((j.error && (j.error.message || j.error)) || ((j.errors || [])[0] || {}).message || r.status).replace(/,?\s*please upgrade[^.]*\.?/i, '').slice(0, 140)); }
  const name = model.replace(/^@cf\//, '');
  if (!onDelta) { const j = await r.json(); return { text: String(j.choices?.[0]?.message?.content || '').trim(), model: name }; }
  let text = '', buf = '';
  const dec = new TextDecoder();
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if (d === '[DONE]') continue;
      try { const j = JSON.parse(d); const x = j.choices?.[0]?.delta?.content ?? j.response ?? ''; if (x) { text += x; onDelta(x); } } catch {}
    }
  }
  return { text: text.trim(), model: name };
}

const turns = (a) => (Array.isArray(a) ? a.filter((t) => t && (t.role === 'persona' || t.role === 'ai') && typeof t.text === 'string').slice(-8) : []);
const hist = (t, a, b) => t.map((x) => (x.role === 'ai' ? a : b) + String(x.text).slice(0, 600)).join('\n');

export function clientPrompt({ sc, rules, storia, msg, voce, risk }) {
  rules = activeRules(rules);
  const fp = sc.dati && sc.dati.profilo_alimentare ? 'Il cliente ha un profilo alimentare (screening del coach): adatta alimenti, consistenze, volumi e modo di mangiare a quel profilo, senza citare punteggi o etichette.' : '';
  const sys = [BASE,
    rules.length ? 'Indicazioni del coach dalle prove (seguile solo se non confliggono con la precedenza answer-first qui sotto):\n' + rules.map((t) => '- ' + t.slice(0, 400)).join('\n') : '',
    fp,
    risk && risk.risk !== 'nessuno' ? (risk.risk === 'dolore_noto'
      ? 'SICUREZZA: dolore già noto. Confronta con lo storico con calma e chiedi: ' + risk.questions.join(' ') + ' Regola: a fine allenamento non deve sentire più dolore di quando ha cominciato.'
      : 'SICUREZZA: dolore nuovo o cambiato. NON dare carichi, serie, ripetizioni o chili. Fai con calma una o due di queste domande: ' + risk.questions.join(' ') + ' Spiega che il professionista valuterà prima del prossimo allenamento.') : '',
    voce ? VOICE_RULES : CHAT_RULES, ANSWER_FIRST_PRECEDENCE].filter(Boolean).join('\n\n');
  const user = 'Cliente di prova (pseudonimo, nessuna persona reale): ' + sc.nome + '. ' + sc.descrizione + '\nDati del cliente: ' + JSON.stringify(sc.dati).slice(0, 4000) +
    (storia.length ? '\n\nConversazione finora:\n' + hist(storia, 'Tu: ', 'Cliente: ') : '') + '\n\nIl cliente dice ora:\n' + msg;
  return { system: sys, user };
}

async function rpc(token, fn, args = {}) {
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw Object.assign(new Error('rpc ' + fn + ' ' + r.status), { status: r.status });
  return r.json();
}
async function loadRules(token, owner) {
  try { const rows = await rpc(token, 'quasar_my_rules'); return activeRules(rows.map((x) => String(x.regola || '').trim()).filter(Boolean)); }
  catch { // migrazione quasar-live non ancora applicata: il titolare legge le sue correzioni direttamente
    if (!owner) return [];
    const r = await fetch(`${SB}/rest/v1/ai_evals?category=eq.feedback&active=eq.true&select=expected&order=created_at.desc&limit=12`, { headers: hdr(token) }).catch(() => null);
    const rows = r && r.ok ? await r.json() : []; return activeRules(rows.map((x) => String(x.expected?.correzione || '').trim()).filter(Boolean));
  }
}
async function saveRule(token, owner, { regola, detto, scenario, storia, fonte, modello }) {
  if (isDirectQuestion(detto)) return false; // una domanda pratica non diventa mai una regola salvata
  if (owner) {
    const rev = [...storia].reverse(); const ai = rev.find((t) => t.role === 'ai'), cl = rev.find((t) => t.role === 'persona');
    const row = { code: 'fb-' + Date.now(), category: 'feedback', title: (scenario + ' · ' + (cl?.text || detto)).slice(0, 120),
      input: { scenario, storia, messaggio: cl?.text || '', detto_da_davide: detto, fonte }, expected: { valutazione: 'da_correggere', correzione: regola, risposta_ai: ai?.text || '', modello }, must_pass: false, active: true };
    const r = await fetch(`${SB}/rest/v1/ai_evals`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify(row) });
    return r.ok;
  }
  const r = await fetch(`${SB}/rest/v1/quasar_rules`, { method: 'POST', headers: { ...hdr(token), 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ regola, detto, scenario, fonte }) });
  return r.ok;
}

export default async function live(req, res) {
  const t0 = Date.now();
  const token = tokenOf(req); const u = await userOf(token);
  if (!u) return res.status(401).json({ error: 'accesso richiesto' });
  const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${u.id}&select=role,is_owner`, { headers: hdr(token) }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const owner = !!(pr[0] && pr[0].is_owner);
  if (!(owner || (pr[0] && pr[0].role === 'pro'))) return res.status(403).json({ error: 'Quasar dal vivo è per i professionisti.' });
  const b = await body(req);
  if (b.audio && String(b.audio).length > 3000000) return res.status(413).json({ error: 'audio troppo lungo' });

  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' });
  const send = (o) => { try { res.write('data: ' + JSON.stringify(o) + '\n\n'); } catch {} };
  const ms = {};
  try {
    let msg = String(b.testo || '').trim().slice(0, 2000);
    const rulesP = loadRules(token, owner);
    if (!msg && b.audio) { msg = await whisper(String(b.audio), fetch, owner); ms.stt = Date.now() - t0; }
    send({ t: 'heard', text: msg, ms: ms.stt });
    if (!msg) return res.end();
    if (b.solo_testo) { send({ t: 'end', text: '', ms: { tot: Date.now() - t0, ...ms } }); return res.end(); }

    const sc = SCENARI.find((x) => x.id === b.scenario) || SCENARI[0];
    let storia = turns(b.storia); const dialogo = turns(b.dialogo);
    const voce = b.voce !== false;
    let chi = b.chi === 'coach' ? 'coach' : 'cliente';
    let text = msg, forza = '', auto = false;
    const dubbio = String(b.dubbio || '').trim().slice(0, 2000);
    if (isDirectQuestion(msg)) { text = msg.replace(/^\s*(quasar|coach|ehi quasar)\b[\s,.:;!?-]*/i, ''); chi = 'cliente'; forza = ''; auto = false; }
    else if (dubbio && SAY_COACH.test(msg)) { text = dubbio; forza = 'coach'; }
    else if (dubbio && SAY_CLIENT.test(msg)) { text = dubbio; chi = 'cliente_forzato'; }
    else if (TO_COACH.test(msg)) { send({ t: 'switch', chi: 'coach', say: 'Ok, ti ascolto da coach.' }); return res.end(); }
    else if (TO_CLIENT.test(msg)) { send({ t: 'switch', chi: 'cliente', say: 'Ok, riprendiamo.' }); return res.end(); }
    else if (chi === 'coach' || COACH.test(msg)) forza = 'coach';
    else if (CUE.test(msg) && storia.length) auto = true;
    let rules = activeRules(await rulesP);

    // Davide (o il professionista) parla a Quasar: correzione o domanda
    if (forza || auto) {
      const r = await llm({ ownerFree: owner, system: SYS, user: coachPrompt({ messaggio: text, scenario: sc.nome + ' (' + sc.descrizione + ')', storia, dialogo, indicazioni: rules, forza }), maxTokens: 260, temperature: 0.2 });
      const out = coachParse(validateScienceText(r.text, null), text, storia.some((t) => t.role === 'persona'), forza);
      ms.coach = Date.now() - t0;
      if (out.tipo !== 'cliente') {
        let saved = false;
        if (out.tipo === 'correzione') { saved = await saveRule(token, owner, { regola: out.regola, detto: text, scenario: sc.id, storia, fonte: b.audio ? 'voce' : 'chat', modello: r.model }).catch(() => false); if (saved) rules = activeRules([out.regola, ...rules]); }
        send({ t: 'coach', ...out, saved, testo: text });
        if (!(out.tipo === 'correzione' && out.rifai)) { send({ t: 'end', text: '', ms: { tot: Date.now() - t0, ...ms } }); return res.end(); }
        // rifà subito l'ultima risposta al cliente con la regola nuova
        const i = storia.map((t) => t.role).lastIndexOf('persona');
        if (i < 0) { send({ t: 'end', text: '', ms: { tot: Date.now() - t0, ...ms } }); return res.end(); }
        text = storia[i].text; storia = storia.slice(0, i);
        send({ t: 'redo', testo: text });
      }
    }

    // risposta al cliente
    const risk = assess(text, sc.dolori_noti || []);
    send({ t: 'risk', risk: risk.risk });
    if (risk.risk === 'allarme') { const a = alarmReply(risk); send({ t: 'd', x: a }); send({ t: 'end', text: a, model: 'regole', risk: risk.risk, ms: { tot: Date.now() - t0, ...ms } }); return res.end(); }
    const p = clientPrompt({ sc, rules, storia, msg: text, voce, risk });
    const vGuide = await davideVideoGuide(token, u); if (vGuide) p.system += vGuide; // solo Davide owner, mai altri professionisti
    const sci = await withScience(p.system, [{ role: 'user', content: text }]); p.system = sci.system;
    let r;
    if (risk.risk === 'nessuno' && !voce) {
      // Chat: controllo qualità prima di mostrare. Se chiede contesto o mancano universi, rigenera una volta.
      r = await llm({ ...p, ownerFree: owner, maxTokens: 620 }); r.text = enforceOneQuestion(validateScienceText(r.text, sci.evidence));
      let issues = answerIssues(r.text);
      if (issues.length) {
        const repair = await llm({ ownerFree: owner, system: p.system + '\n\nCORREZIONE OBBLIGATORIA: la bozza precedente non va bene (' + issues.join('; ') + '). Riscrivila da zero rispettando la precedenza answer-first: risposta concreta subito, cinque universi nominati tutti, massimo una domanda finale, nessuna formula di cortesia.', user: p.user + '\n\nBozza da scartare:\n' + r.text, maxTokens: 620, temperature: 0.3 });
        repair.text = enforceOneQuestion(validateScienceText(repair.text, sci.evidence)); if (!answerIssues(repair.text).length || answerIssues(repair.text).length < issues.length) r = repair;
        issues = answerIssues(r.text);
        if (issues.length && /sostitu\w*[^?]{0,60}uova|uova[^?]{0,60}sostitu/i.test(text)) r = { ...r, text: enforceOneQuestion(validateScienceText(eggFallback(), sci.evidence)) };
      }
      ms.first = Date.now() - t0; send({ t: 'd', x: r.text });
    }
    else if (risk.risk === 'nessuno' && voce) { r = await llm({ ...p, ownerFree: owner, maxTokens: 300, onDelta: (x) => { if (!ms.first) ms.first = Date.now() - t0; send({ t: 'd', x }); } }); r.text = enforceOneQuestion(validateScienceText(r.text, sci.evidence)); }
    else if (risk.risk === 'nessuno') { r = await llm({ ...p, ownerFree: owner, maxTokens: 300 }); r.text = enforceOneQuestion(validateScienceText(r.text, sci.evidence)); send({ t: 'd', x: r.text }); }
    else { // con dolore: risposta intera, controllata prima di farla sentire
      r = await llm({ ...p, ownerFree: owner, maxTokens: voce ? 300 : 620 }); r.text = validateScienceText(r.text, sci.evidence);
      if (checkOutput(r.text, risk).length) r.text = 'Prima di darti indicazioni voglio capire meglio. ' + risk.questions.slice(0, 2).join(' ');
      send({ t: 'd', x: r.text });
    }
    if (vGuide) { const appended = appendRequestedVideos(r.text, text); if (appended !== r.text) { send({ t: 'd', x: appended.slice(r.text.length) }); r.text = appended; } }
    send({ t: 'end', text: r.text, model: r.model, risk: risk.risk, regole: rules.length, ms: { tot: Date.now() - t0, ...ms } });
  } catch (e) { send({ t: 'err', error: 'Quasar non risponde ora: ' + String(e.message || e).slice(0, 160) }); }
  res.end();
}

// prova senza dati personali (GET /api/coach?ping=live): modello in streaming, Whisper su un campione fisso, tempi
export async function ping(res) {
  const t0 = Date.now(); let first = 0;
  try {
    const p = clientPrompt({ sc: SCENARI[0], rules: [], storia: [], msg: 'Ciao, stasera ho fame e sono stanco, cosa mangio?', voce: true, risk: { risk: 'nessuno' } });
    const sci = await withScience(p.system, [{ role: 'user', content: 'Ciao, stasera ho fame e sono stanco, cosa mangio?' }]); p.system = sci.system; const r0 = await llm({ ...p, maxTokens: 300 }); const r = { ...r0, text: validateScienceText(r0.text, sci.evidence) }; first = Date.now() - t0;
    let stt = null;
    try { const s0 = Date.now(); const t = await whisper(SILENCE_WAV); stt = { ms: Date.now() - s0, text: t }; } catch (e) { stt = { error: String(e.message || e).slice(0, 120) }; }
    return res.json({ ok: true, primo_pezzo_ms: first, totale_ms: Date.now() - t0, model: r.model, text: r.text, stt });
  } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
}
// 0,5 s di silenzio WAV 16 kHz: verifica che Whisper risponda e che il filtro tolga le frasi inventate
const SILENCE_WAV = (() => { const n = 8000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b.toString('base64'); })();
