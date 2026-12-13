// Prova di /api/coach?live=1 con Cloudflare e Supabase finti: node tools/test-live.mjs
import http from 'node:http';
process.env.CF_ACCOUNT_ID = 'acc'; process.env.CF_AI_TOKEN = 'tok';
const calls = []; let role = 'pro', owner = false;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opt = {}) => {
  url = String(url); const bodyJ = opt.body ? JSON.parse(opt.body) : null; calls.push({ url, body: bodyJ });
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  if (url.includes('/auth/v1/user')) return J({ id: 'u1' });
  if (url.includes('/rest/v1/profiles')) return J([{ role, is_owner: owner }]);
  if (url.includes('/rpc/quasar_my_rules')) return J([{ regola: 'Fai una domanda alla volta.', origine: 'metodo' }]);
  if (url.includes('/rest/v1/quasar_rules') || url.includes('/rest/v1/ai_evals')) return new Response(null, { status: 201 });
  if (url.includes('whisper')) return J({ success: true, result: { text: bodyJ.audio === 'SIL' ? ' Sottotitoli creati dalla comunità Amara.org' : ' Stasera ho fame e sono stanco, cosa mangio?' } });
  if (url.includes('/chat/completions')) {
    const sys = bodyJ.messages[0].content;
    if (sys.startsWith('Sei Quasar, AI di coaching sui 5 universi')) return J({ choices: [{ message: { content: '{"tipo":"correzione","regola":"Rispondi in due frasi.","risposta":"Ok, più breve.","rifai":true}' } }] });
    if (!bodyJ.stream) return J({ choices: [{ message: { content: 'Capisco il fastidio. Quando è comparso?' } }] });
    const enc = new TextEncoder();
    const parts = ['Ti capisco', ', a fine giornata', ' la fame sale.', ' Cosa hai mangiato a pranzo?'];
    return new Response(new ReadableStream({ async start(c) { for (const p of parts) { c.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: p } }] }) + '\n\n')); await new Promise(r => setTimeout(r, 30)); } c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); } }), { status: 200 });
  }
  return J({ error: 'non previsto ' + url }, 500);
};
const { default: handler } = await import('../web/api/coach.mjs');
const srv = http.createServer((req, res) => { res.status = (c) => { res.statusCode = c; return res; }; res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); }; handler(req, res); }).listen(8391);
const post = async (b, origin = 'https://quasar-ai-chi.vercel.app') => { const r = await realFetch('http://localhost:8391/api/coach?live=1', { method: 'POST', headers: { authorization: 'Bearer x', 'content-type': 'application/json', origin }, body: JSON.stringify(b) });
  const txt = await r.text(); return { status: r.status, cors: r.headers.get('access-control-allow-origin'), ev: txt.split('\n\n').filter(Boolean).map(l => { try { return JSON.parse(l.replace(/^data: /, '')); } catch { return l; } }) }; };
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fails++; };
let r = await post({ audio: 'AAA', scenario: 'marco', storia: [] });
ok(r.status === 200 && r.cors === 'https://quasar-ai-chi.vercel.app', 'pro: 200 con CORS');
ok(r.ev[0].t === 'heard' && /fame/.test(r.ev[0].text), 'prima cosa: testo capito da Whisper');
ok(r.ev.filter(e => e.t === 'd').length === 4, 'risposta in 4 pezzi di streaming');
const end = r.ev.find(e => e.t === 'end'); ok(end && end.text === 'Ti capisco, a fine giornata la fame sale. Cosa hai mangiato a pranzo?' && end.regole === 1, 'fine con testo completo e 1 regola');
const wcall = calls.find(c => c.url.includes('whisper')); ok(wcall.body.language === 'it' && wcall.body.vad_filter && /Quasar/.test(wcall.body.initial_prompt), 'Whisper: italiano, filtro silenzio, vocabolario');
const sys = calls.filter(c => c.url.includes('chat/completions')).pop().body.messages[0].content; ok(/telefonata/.test(sys) && /domanda alla volta/.test(sys) && !/Citi le fonti/.test(sys), 'prompt voce corto senza citazioni');
r = await post({ audio: 'SIL' }); ok(r.ev.length === 1 && r.ev[0].text === '', 'silenzio: frase inventata da Whisper scartata');
calls.length = 0; r = await post({ testo: 'no, dovevi essere più breve', scenario: 'marco', storia: [{ role: 'persona', text: 'Ho fame la sera' }, { role: 'ai', text: 'Lunga risposta' }] });
const co = r.ev.find(e => e.t === 'coach'); ok(co && co.tipo === 'correzione' && co.saved, 'correzione riconosciuta e salvata');
ok(calls.some(c => c.url.includes('/rest/v1/quasar_rules')), 'professionista: regola nelle sue quasar_rules');
ok(r.ev.some(e => e.t === 'redo' && e.testo === 'Ho fame la sera') && r.ev.find(e => e.t === 'end').text.length > 10, 'risposta rifatta subito in streaming');
owner = true; calls.length = 0; r = await post({ testo: 'Quasar, una domanda alla volta', scenario: 'marco', storia: [{ role: 'persona', text: 'Ciao' }, { role: 'ai', text: 'Ciao!' }] });
ok(calls.some(c => c.url.includes('/rest/v1/ai_evals')), 'titolare: correzione in ai_evals');
owner = false; r = await post({ testo: 'modalità coach' }); ok(r.ev[1].t === 'switch' && r.ev[1].chi === 'coach', 'cambio modalità a voce');
r = await post({ testo: 'ho un dolore al petto e fiato corto', scenario: 'marco' }); ok(r.ev.some(e => e.t === 'end' && e.model === 'regole' && /112/.test(e.text)), 'allarme: testo fisso, niente modello');
r = await post({ testo: 'da ieri ho un dolore nuovo alla spalla', scenario: 'marco' }); ok(r.ev.filter(e => e.t === 'd').length === 1 && r.ev.find(e => e.t === 'risk').risk === 'dolore_nuovo', 'dolore nuovo: risposta intera controllata');
role = 'client'; r = await post({ testo: 'ciao' }); ok(r.status === 403, 'cliente: non ammesso');
r = await realFetch('http://localhost:8391/api/coach', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }); ok(r.status === 204 && !r.headers.get('access-control-allow-origin'), 'CORS solo per i domini dell\'app');
srv.close(); console.log(fails ? fails + ' errori' : 'tutto ok'); process.exit(fails ? 1 : 0);
