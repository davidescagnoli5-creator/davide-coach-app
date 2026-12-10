// Test dei quattro fix del 2026-12-10: lettore vocale chat, eliminazioni con conferma in-app,
// zinco nel catalogo base, anteprima "Vedi come cliente".
// Esegui: node tools/test-fix4-20261210.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const chat = readFileSync(new URL('../web/chat.js', import.meta.url), 'utf8');
const flows = readFileSync(new URL('../web/flows.js', import.meta.url), 'utf8');
const diary = readFileSync(new URL('../web/diary.js', import.meta.url), 'utf8');
const plans = readFileSync(new URL('../web/plans.js', import.meta.url), 'utf8');
const capp = readFileSync(new URL('../web/coachapp.js', import.meta.url), 'utf8');

// 1) Lettore vocale: percorso normalizzato + ripiego download + retry su errore di riproduzione
const m = chat.match(/const normPath = p => \{[\s\S]*?\};/) || chat.match(/const normPath = p =>[^;]+;/);
assert(m, 'normPath non trovata in chat.js');
const normPath = eval(m[0].replace('const normPath =', ''));
assert(normPath('/voice/abc/def.webm') === 'abc/def.webm', 'normPath: slash + prefisso voice rimossi');
assert(normPath('voice/abc/def.webm') === 'abc/def.webm', 'normPath: prefisso voice rimosso');
assert(normPath('abc/def.webm') === 'abc/def.webm', 'normPath: percorso pulito invariato');
assert(chat.includes("sb.storage.from('voice').download(p)"), 'urlFor: manca il ripiego download');
assert(chat.includes("PLAY.a.addEventListener('error'"), 'manca il retry su errore di riproduzione');
assert(chat.includes('PLAY.retried'), 'retry non limitato a un tentativo');

// 2) Eliminazioni: nessuna conferma nativa nei percorsi di eliminazione corretti
assert(chat.includes('chConfirm('), 'chat: manca la conferma in-app');
assert(!chat.includes("if (!confirm(m.kind"), 'chat: delMsg usa ancora confirm() nativo');
assert(flows.includes('flConfirm('), 'flows: manca la conferma in-app');
assert(!flows.includes('window.confirm'), 'flows: resta un window.confirm');
assert(flows.includes("sb.storage.from('voice').remove(audios)"), 'flows: eliminazione non rimuove i vocali dallo storage');
assert(flows.includes("startsWith('flows/')"), 'flows: rimozione storage non limitata ai file del flusso');
assert(diary.includes('dyConfirm('), 'diary: manca la conferma in-app');
assert(!diary.includes("if (!confirm('Eliminare"), 'diary: eliminazione ricetta usa ancora confirm() nativo');
assert(plans.includes("plConfirm('Eliminare il modello"), 'plans: eliminazione modello non usa plConfirm');

// 3) Zinco nel catalogo base: la ricerca "zinco" restituisce le forme comuni
const bm = plans.match(/const BASE_SUPPS = \[([\s\S]*?)\];/);
assert(bm, 'BASE_SUPPS non trovato in plans.js');
const BASE_SUPPS = eval('[' + bm[1] + ']');
const bkey = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
const hits = BASE_SUPPS.filter(x => bkey(x.name + x.brand).includes(bkey('zinco')));
assert(hits.length >= 4, 'ricerca zinco: attese almeno 4 forme, trovate ' + hits.length);
for (const forma of ['bisglicinato', 'picolinato', 'Vitamina C', 'Selenio']) assert(hits.some(x => x.name.includes(forma)), 'forma mancante: ' + forma);
assert(plans.includes('BASE_SUPPS.filter'), 'loadCat non fonde il catalogo base');

// 4) Vedi come cliente: pulsante, handler e anteprima in sola lettura
assert(capp.includes('Vedi come cliente'), 'coachapp: manca il pulsante Vedi come cliente');
assert(capp.includes("a === 'asclient'"), 'coachapp: manca handler asclient');
assert(capp.includes('async function asClient'), 'coachapp: manca asClient');
assert(capp.includes('Anteprima in sola lettura'), 'coachapp: anteprima non dichiarata sola lettura');
assert(!/asClient[\s\S]{0,3000}\.(insert|update|upsert|delete)\(/.test(capp.slice(capp.indexOf('async function asClient'), capp.indexOf('async function asClient') + 4000)), 'asClient non deve scrivere dati');

console.log('test-fix4-20261210: OK');
