import fs from 'fs'; import assert from 'assert';
const R = p => fs.readFileSync(new URL('..', import.meta.url).pathname + p, 'utf8');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };

/* SQL: storage sicuro, gating, prezzi, esenzioni */
{
  const q = R('supabase/ai-byok.sql');
  ok('esenzione ai_free + due account Davide liberi', q.includes('add column if not exists ai_free') && q.includes("lower(email) in ('back2bro25@gmail.com', 'dsmultiverse26@gmail.com')"));
  ok('chiave cifrata in Supabase Vault', q.includes('create extension if not exists supabase_vault') && q.includes('vault.create_secret') && q.includes('vault.update_secret') && q.includes('vault.decrypted_secrets'));
  ok('tabella connessioni con RLS e nessun accesso authenticated', q.includes('create table if not exists public.user_ai_connections') && q.includes('enable row level security') && q.includes('revoke all on public.user_ai_connections from public, anon, authenticated') && !/create policy[^;]*user_ai_connections/i.test(q));
  ok('ai_secret_for solo service_role', q.includes('revoke execute on function public.ai_secret_for(uuid) from public, anon, authenticated') && q.includes('grant execute on function public.ai_secret_for(uuid) to service_role'));
  ok('la chiave non torna mai al frontend (solo key_last4)', q.includes("'key_last4', c.key_last4") && q.includes('right(k, 4)') && (q.match(/'key', sec/g) || []).length === 1 && q.indexOf("'key', sec") > q.indexOf('ai_secret_for'));
  ok('prezzi listino 9,90/99 e 4,99/49 idempotenti', q.includes('"pro_addon_month":9.9') && q.includes('"pro_addon_year":99') && q.includes('"client_addon_month":4.99') && q.includes('"client_addon_year":49') && q.includes("on conflict (k) do nothing"));
  ok('Plus dichiara Collega la tua AI', q.includes('Collega la tua AI (Claude, ChatGPT…)'));
  ok('gating pro: Pro in su o add-on, enterprise incluso', q.includes("s.tier in ('pro', 'studio', 'team') or 'byok' = any(coalesce(s.addons, '{}'))") && q.includes("pp.account_type = 'enterprise'"));
  ok('gating cliente: Plus o add-on user_addons', q.includes("coalesce(eff->>'plan', '') = 'plus'") && q.includes("a.addon_key = 'byok'") && q.includes("a.status = 'active'"));
  ok('salvataggio con controllo piano e validazioni', q.includes("raise exception 'BYOK_NON_INCLUSO'") && q.includes('char_length(k) < 8') && q.includes("url !~ '^https://"));
  ok('rimozione cancella il segreto dal Vault', q.includes('delete from vault.secrets') && q.includes('byok-revocata-'));
  ok('ai_plan_ok con esenzione ai_free ed enterprise', q.includes('coalesce(me.ai_free, false)') && q.includes("pp.account_type = 'enterprise' or 'ai' = any"));
  ok('set_my_plan accetta add-on byok', q.includes("'ai', 'brand', 'featured', 'launch', 'year', 'byok'"));
  ok('pro_monthly_price include add-on byok', q.includes("if 'byok' = any(coalesce(s.addons, '{}'))"));
  ok('SELECT di verifica finale', q.includes('connessioni_byok') && q.includes('account_davide') && q.includes('addon_pro_mese'));
}

/* Edge Function ai: helper puri con mock */
{
  const src = R('supabase/functions/ai/index.ts');
  const seg = src.split('/* ---------- logica pura provider (testata in tools/test-ai-byok.mjs) ---------- */')[1].split('/* ---------- fine logica pura ---------- */')[0];
  const js = seg.replace(/type (Cfg|Msg) = \{[^}]*\};/g, '').replace(/:\s*('byok' \| 'fallback' \| 'blocked'|string|number|boolean|Cfg|Msg|any)(\[\])?/g, '');
  const { buildCall, parseText, cleanError, routeDecision } = new Function(js + '; return { buildCall, parseText, cleanError, routeDecision };')();
  const msgs = [{ role: 'user', content: 'Ciao' }, { role: 'assistant', content: 'Salve' }, { role: 'user', content: 'Dimmi' }];
  const a = buildCall({ provider: 'anthropic', model: 'claude-sonnet-4-5', key: 'sk-ant-TESTKEY' }, 'SYS', msgs, true, 100);
  ok('anthropic: endpoint + header chiave + system', a.url === 'https://api.anthropic.com/v1/messages' && a.headers['x-api-key'] === 'sk-ant-TESTKEY' && a.headers['anthropic-version'] === '2023-06-01' && a.body.system.startsWith('SYS') && a.body.system.includes('JSON valido'));
  ok('la chiave non finisce mai nel body', !JSON.stringify(a.body).includes('TESTKEY'));
  const g = buildCall({ provider: 'gemini', model: 'gemini-2.5-flash', key: 'AIzaTEST' }, 'SYS', msgs, true, 100);
  ok('gemini: generateContent + json mime + ruoli model', g.url.includes('gemini-2.5-flash:generateContent') && g.headers['x-goog-api-key'] === 'AIzaTEST' && g.body.generationConfig.responseMimeType === 'application/json' && g.body.contents[1].role === 'model');
  const o = buildCall({ provider: 'custom', model: 'm1', base_url: 'https://api.esempio.com/v1/', key: 'sk-TEST' }, 'SYS', msgs, true, 100);
  ok('custom openai-compatibile: base url + Bearer + response_format', o.url === 'https://api.esempio.com/v1/chat/completions' && o.headers.authorization === 'Bearer sk-TEST' && o.body.response_format.type === 'json_object' && o.body.messages[0].role === 'system');
  ok('parseText per provider', parseText('anthropic', { content: [{ type: 'text', text: 'A' }] }) === 'A' && parseText('gemini', { candidates: [{ content: { parts: [{ text: 'G' }] } }] }) === 'G' && parseText('openai', { choices: [{ message: { content: 'O' } }] }) === 'O');
  ok('errori puliti 401/429/404/500', cleanError('openai', 401, '').includes('Chiave non valida') && /quota/i.test(cleanError('anthropic', 429, '')) && /modello/i.test(cleanError('gemini', 404, '')) && cleanError('openai', 500, '').includes('non risponde'));
  ok('instradamento: byok / fallback / blocked', routeDecision({ connected: true, enabled: true, byok_ok: true, key: 'x' }) === 'byok' && routeDecision({ connected: false }) === 'fallback' && routeDecision({ connected: true, enabled: false, byok_ok: true, key: 'x' }) === 'fallback' && routeDecision({ connected: true, enabled: true, byok_ok: false, key: 'x' }) === 'blocked');
  ok('nessun log della chiave nella Edge Function', !/console\.(log|error)[^)]*(key|secret)/i.test(src) && src.includes("rpc('ai_secret_for'"));
  ok('complete_for richiede service_role', src.includes("const internal = jwtRole(token) === 'service_role'") && src.includes('internal'));
  ok('trascrizione: gemini inline, openai whisper, anthropic errore pulito', src.includes('inline_data') && src.includes('audio/transcriptions') && src.includes('La trascrizione vocale non è disponibile con Claude'));
}

/* Vercel: instradamento + gating su tutti i punti AI */
{
  const bk = R('web/api/_byok.mjs');
  ok('_byok: gate piano app o BYOK attivo', bk.includes('export async function aiGate') && bk.includes('st.connected && st.enabled && st.byok_ok'));
  ok('_byok: fallback solo se piano include AI app', bk.includes('if (await planOk(token)) return appComplete') && bk.includes("e.code = 'BYOK_BLOCKED'"));
  ok('_byok: senza SQL/Edge si comporta come prima', bk.includes('SQL BYOK non ancora applicato'));
  ok('_byok: chiave mai maneggiata', !bk.includes('ai_secret_for') && !/console\./.test(bk));
  const coach = R('web/api/coach.mjs');
  ok('coach: gate BYOK + aiComplete per chat/palette/temi', coach.includes('await aiGate(tokenOf(req))') && (coach.match(/aiComplete\(tokenOf\(req\)/g) || []).length >= 3 && coach.includes("e.code === 'BYOK_BLOCKED'"));
  ok('coach: percorso flussi resta AI app (i flussi provano BYOK lato Edge)', coach.includes('x-flows-ai'));
  ok('assistente coach usa la chiave utente', R('web/api/_assist.mjs').includes('aiComplete(token,') && coach.includes('assist(b, Ca, tokenOf(req))'));
  const gen = R('web/api/generate.mjs');
  ok('generate (coachgen): gate + aiComplete con retry', gen.includes('await aiGate(token)') && (gen.match(/aiComplete\(token,/g) || []).length === 2);
  const tr = R('web/api/transcribe.mjs');
  ok('trascrizione: prima BYOK, poi percorso app', tr.includes('aiTranscribe(token, buf, mediaType)') && tr.includes("if (e.code === 'BYOK_BLOCKED') return { error: e.message }"));
  const fl = R('supabase/functions/flows/index.ts');
  ok('flussi: aiTextFor prova BYOK del professionista', fl.includes("action: 'complete_for'") && fl.includes('aiTextFor(pro,') && fl.includes('byokText(run.pro_id,'));
  ok('flussi: fallback solo con AI nel piano, altrimenti testo di riserva', fl.includes('if (!await aiPlanOk(pro)) throw new Error') && fl.includes("how = 'AI non disponibile ('"));
}

/* Frontend: sezione La tua AI */
{
  const f = R('web/byok.js');
  ok('provider + modelli noti + campo libero', f.includes('Anthropic Claude') && f.includes('OpenAI ChatGPT') && f.includes('Google Gemini') && f.includes('claude-sonnet-4-5') && f.includes('gpt-5-mini') && f.includes('gemini-2.5-flash') && f.includes('Altro (scrivi sotto)'));
  ok('chiave: password, mascherata, mai in localStorage', f.includes('type="password"') && f.includes('••••') && f.includes('key_last4') && !/localStorage\.(setItem|getItem)/.test(f) && f.includes("$('key').value = '';"));
  ok('prova connessione + interruttore + rimozione con conferma interna', f.includes('Prova connessione') && f.includes("action: 'test'") && f.includes('Usa la mia AI') && f.includes('ai_set_enabled') && f.includes('ai_delete_connection') && !/[^a-zA-Z.]confirm\(/.test(f.replace('(mai confirm() del browser)', '')));
  ok('upsell con prezzi e attivazione add-on', f.includes('byok_addon_set') && f.includes('price_month') && f.includes('inclusa da Pro in su') && f.includes('inclusa nel piano Plus'));
  ok('nota trasparenza provider + etichette Coach AI', f.includes('i dati delle richieste vanno al provider che scegli') && f.includes('le etichette Coach AI restano'));
  ok('link per creare la chiave', f.includes('console.anthropic.com/settings/keys') && f.includes('platform.openai.com/api-keys') && f.includes('aistudio.google.com/apikey'));
  const th = R('web/theme.js');
  ok('sezione La tua AI in Aspetto per tutti gli utenti loggati', th.includes('<h3>La tua AI</h3>') && th.includes('window.BYOK.mount(byokHost)') && th.includes('thByokSlot'));
  ok('script byok.js caricato', /<script src="\/byok\.js(\?v=[\w.]+)?"><\/script>/.test(R('web/index.html')));
  const bz = R('web/business.js');
  ok('listino byok + add-on nel piano + admin', bz.includes("byok: m.byok || { pro_addon_month: 9.9") && bz.includes('add:byok') && bz.includes("['Collega la tua AI', bp]") && bz.includes('data-bp=') && bz.includes("{ k: 'byok', v: byok"));
}

console.log(`\n${pass} controlli superati`);
