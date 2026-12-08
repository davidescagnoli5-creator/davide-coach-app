// Test logici del sistema notifiche: estrae le regole pure dalla Edge Function e le verifica.
// Esegui: node tools/test-push-logic.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const src = readFileSync(new URL('../supabase/functions/push/index.ts', import.meta.url), 'utf8');

// 1) rilevamento disagio/dolore nelle note del cliente
const painSrc = src.match(/const PAIN = (\/.+?\/i);/);
assert(painSrc, 'regex PAIN non trovata');
const PAIN = eval(painSrc[1]);
for (const s of ['dolore alla spalla', 'un po di fastidio al ginocchio', 'mi fa male la schiena', 'fitta al polso', 'formicolio alla mano'])
  assert(PAIN.test(s), 'doveva rilevare: ' + s);
for (const s of ['tutto bene', 'ottimo allenamento', 'carichi aumentati', ''])
  assert(!PAIN.test(s), 'non doveva rilevare: ' + s);

// 2) preferenze: interruttore generale + categoria
const catOn = (prefs, cat) => { const pr = prefs || {}; if (pr.push === false) return false; const cats = pr.pushCats || {}; return cats[cat] !== false; };
assert(catOn(null, 'piani') === true, 'default: attivo');
assert(catOn({ push: false }, 'piani') === false, 'generale off blocca tutto');
assert(catOn({ pushCats: { piani: false } }, 'piani') === false, 'categoria off');
assert(catOn({ pushCats: { piani: false } }, 'messaggi') === true, 'altra categoria resta attiva');
assert(catOn({ pushCats: { promemoria: true } }, 'promemoria') === true, 'categoria on esplicita');
// la Edge Function deve usare la stessa regola
assert(src.includes("cats[m.cat] !== false") && src.includes("pr.push === false"), 'regola preferenze assente nella Edge Function');

// 3) testi generici: nessun corpo messaggio grezzo nelle push
assert(!src.includes('body: cut(r.body)'), 'push con testo grezzo del messaggio');
assert(!src.includes('body: cut(b)'), 'push con corpo chat grezzo');
assert(src.includes('Hai ricevuto un nuovo messaggio.'), 'testo generico messaggi assente');

// 4) payload Expo: token, badge, deep link
assert(src.includes('https://exp.host/--/api/v2/push/send'), 'endpoint Expo assente');
assert(src.includes("channelId: 'default'") && src.includes('data: { url: m.url }'), 'payload Expo incompleto');
assert(src.includes('DeviceNotRegistered'), 'pulizia token Expo assente');

// 5) eventi chiave presenti
for (const ev of ['meal_plans', 'supp_plans', 'exercise_notes', 'form_done', 'pain_signal', 'notifications'])
  assert(src.includes(ev), 'evento assente: ' + ev);

// 6) SQL: centro notifiche, RLS, job giornaliero, kind expo
const sql = readFileSync(new URL('../supabase/notifications.sql', import.meta.url), 'utf8');
for (const frag of ['create table if not exists public.notifications', 'enable row level security', "kind in ('web', 'fcm', 'expo')", 'notifications_daily', "cron.schedule('notifications_daily'", 'push_meal_plans', 'push_form_done', 'push_exercise_notes'])
  assert(sql.includes(frag), 'SQL: manca ' + frag);
assert(!/drop table/i.test(sql), 'SQL: DROP TABLE non ammesso');

console.log('test-push-logic: tutti i controlli superati');
