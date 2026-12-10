// Test trasparenza AI in chat: il cliente distingue Coach AI e coach vero.
// Esegui: node tools/test-chat-ai-trasparenza.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const chat = readFileSync(new URL('../web/chat.js', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../web/theme.js', import.meta.url), 'utf8');
const flows = readFileSync(new URL('../supabase/functions/flows/index.ts', import.meta.url), 'utf8');
const sql = readFileSync(new URL('../supabase/chat-ai-trasparenza.sql', import.meta.url), 'utf8');

// 1) senderKind: la regola vera di chat.js (estratta, non riscritta)
const m = chat.match(/const senderKind = m => [^;]+;/);
assert(m, 'senderKind non trovata in chat.js');
const senderKind = eval(m[0].replace('const senderKind =', ''));
const C = 'cli1', P = 'pro1';
assert(senderKind({ sender: P, client_id: C, pro_id: P, sender_type: 'ai' }) === 'ai', 'messaggio AI non riconosciuto');
assert(senderKind({ sender: P, client_id: C, pro_id: P, sender_type: 'coach' }) === 'coach', 'messaggio coach non riconosciuto');
assert(senderKind({ sender: P, client_id: C, pro_id: P }) === 'coach', 'vecchio messaggio coach senza sender_type deve restare coach');
assert(senderKind({ sender: P, client_id: C, pro_id: P, kind: 'welcome' }) === 'ai', 'benvenuto deve essere AI anche senza sender_type');
assert(senderKind({ sender: C, client_id: C, pro_id: P, sender_type: 'ai' }) === 'client', 'il cliente non può spacciarsi per AI');

// 2) avUrl: due immagini distinte con default sensati
const m2 = chat.match(/const avUrl = \(p, ai\) => \{[\s\S]*?\};\nconst avHtml/);
assert(m2, 'avUrl non trovata in chat.js');
const avUrl = eval(m2[0].replace('const avUrl =', '').replace(/\nconst avHtml$/, ''));
const prof = { avatar_url: 'foto-coach.jpg', avatar_ai_url: 'img-ai.png', prefs: {}, showcase: { photo: 'vetrina.jpg' } };
assert(avUrl(prof, false) === 'foto-coach.jpg', 'avatar coach: foto personale');
assert(avUrl(prof, true) === 'img-ai.png', 'avatar AI: immagine dedicata');
assert(avUrl({ avatar_url: 'foto-coach.jpg', prefs: {} }, true) === 'foto-coach.jpg', 'AI senza immagine dedicata: foto coach (con badge AI in UI)');
assert(avUrl({ prefs: { avatar_ai_url: 'prefs-ai.png', avatar_url: 'prefs-coach.jpg' } }, true) === 'prefs-ai.png', 'fallback prefs AI');
assert(avUrl({ prefs: {}, showcase: { photo: 'vetrina.jpg' } }, false) === 'vetrina.jpg', 'fallback foto vetrina');
assert(avUrl(null, true) === '', 'profilo assente: nessuna immagine');

// 3) UI chat: riga identità, etichetta Coach AI, badge, legenda, benvenuto
assert(chat.includes("h += idRow(m)"), 'riga identità assente in msgsHtml');
assert(chat.includes('who-ai">Coach AI'), 'etichetta Coach AI assente');
assert(chat.includes('<span class="ch-tag">Coach AI</span>'), 'tag Coach AI nella bolla assente');
assert(chat.includes('class="aib">AI'), 'badge AI sull avatar assente');
assert(chat.includes('ch-legend'), 'legenda trasparenza assente nella vista cliente');
assert(chat.includes("sb.rpc('send_welcome_if_needed')"), 'chiamata benvenuto al primo accesso assente');
assert(chat.includes("select('*').eq('id', prof.pro_id)"), 'profilo coach completo (avatar) non caricato lato cliente');
assert(chat.includes("sender_type: st"), 'invii chat senza sender_type esplicito');
assert(chat.includes("/sender_type/.test(r.error.message"), 'fallback pre-SQL assente in chat.js');

// 4) flussi automazioni: tutti i messaggi in chat sono AI
assert(flows.includes("sender_type: 'ai'"), 'flussi senza sender_type ai');
assert((flows.match(/insAi\(/g) || []).length >= 6, 'non tutti gli insert messaggi dei flussi passano da insAi');
assert(!/from\('messages'\)\.insert\(\{ client_id: cid, pro_id: pro, sender: pro/.test(flows.replace(/async function insAi[\s\S]*?\n\}/, '')), 'resta un insert messaggi di flusso senza sender_type');

// 5) impostazioni coach: due immagini + benvenuto modificabile
assert(theme.includes('id="thAvCoach"') || theme.includes("'thAvCoach'"), 'upload foto personale assente');
assert(theme.includes("'thAvAi'"), 'upload immagine Coach AI assente');
assert(theme.includes('id="thWelcome"'), 'testo benvenuto assente in Aspetto');
assert(theme.includes('thWelcomeSave'), 'salvataggio benvenuto assente');
assert(theme.includes("storage.from('showcase')"), 'upload avatar su bucket pubblico showcase assente');
assert(theme.includes("DC.prof.role === 'pro'"), 'sezione chat non limitata ai professionisti');

// 6) SQL: colonna, backfill prudente, RPC benvenuto idempotente
assert(sql.includes('add column if not exists sender_type'), 'SQL: colonna sender_type assente');
assert(sql.includes("sender_type = 'client' where sender_type is null and sender = client_id"), 'SQL: backfill clienti assente');
assert(sql.includes("sender_type = 'coach' where sender_type is null and sender = pro_id"), 'SQL: backfill coach assente');
assert(sql.includes('create or replace function public.send_welcome_if_needed()'), 'SQL: RPC benvenuto assente');
assert(sql.includes("kind = 'welcome') then\n    return false"), 'SQL: benvenuto non idempotente');
assert(sql.includes("'ai', 'welcome'"), 'SQL: benvenuto non etichettato AI');
assert(sql.includes('add column if not exists avatar_ai_url'), 'SQL: colonna avatar_ai_url assente');
assert(sql.includes('add column if not exists welcome_text'), 'SQL: colonna welcome_text assente');

console.log('test-chat-ai-trasparenza: tutti i controlli superati');
