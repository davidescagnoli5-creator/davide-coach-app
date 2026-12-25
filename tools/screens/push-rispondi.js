// Davide 25/12: rispondere e reagire dalla notifica, e leggere sempre cosa è stato scritto.
// Parte 1 (server): funzioni push e notify eseguite davvero, con database e invii finti.
// node tools/screens/push-rispondi.js   (SHOT=cartella per le schermate della parte 2)
const { load } = require('./edgemock'); const fs = require('fs'), path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 900) : '')); if (!c) fail++; };
const SA = JSON.stringify({ project_id: 'p', client_email: 'e', private_key: Buffer.from('x').toString('base64') }), ago = s => new Date(Date.now() - s * 1000).toISOString();
const base = () => ({ push_cfg: [{ k: 'fcm_sa', v: SA }, { k: 'admin_id', v: 'pro' }, { k: 'notify_key', v: 'K' }],
  profiles: [{ id: 'pro', role: 'pro', name: 'Davide Scagnoli', prefs: {} }, { id: 'cli', role: 'client', pro_id: 'pro', name: 'Mario Prova', prefs: {} }],
  push_subs: [{ id: 1, user_id: 'pro', kind: 'fcm', endpoint: 'nuova', ua: 'android-app/21' }, { id: 2, user_id: 'pro', kind: 'fcm', endpoint: 'vecchia', ua: 'android-app' }, { id: 3, user_id: 'pro', kind: 'web', endpoint: 'pc' }, { id: 4, user_id: 'cli', kind: 'web', endpoint: 'iphone' }] });
exports.server = async () => {
  let DB = base(), E = load('supabase/functions/push/index.ts', DB), of = e => E.sent.filter(x => x.to === e).pop();
  const ev = async (t, row, op) => { (DB[t] = DB[t] || []).push(row); E.sent.length = 0; return E.call({ t, op: op || 'INSERT', id: row.id }); };
  const msg = (id, body, o) => Object.assign({ id, client_id: 'cli', pro_id: 'pro', sender: 'cli', kind: 'text', body, read_at: null, created_at: ago(60 - id) }, o);
  await ev('messages', msg(1, 'Ciao, posso spostare **la seduta** a domani?'));
  let n = of('nuova').fcm, v = of('vecchia').fcm, w = of('pc').web;
  ok(v.notification.body === 'Ciao, posso spostare la seduta a domani?' && /Mario Prova/.test(v.notification.title), 'app di adesso: nella notifica si legge il messaggio', v);
  ok(!n.notification && n.data.mq === '1' && n.data.message === v.notification.body && /^1{8}/.test(n.data.tok) && n.data.who === 'Mario Prova', 'app nuova: messaggio con i dati per rispondere', n);
  ok(JSON.parse(n.data.fra).includes('Sì, va bene') && JSON.parse(n.data.emo).length === 5, 'a una domanda propone risposte da domanda', n.data.fra);
  ok(w.q && w.q.tok && w.body === v.notification.body && w.q.tok === n.data.tok, 'computer: testo e risposta rapida', w);
  ok(DB.push_actions.length === 1 && DB.push_actions[0].user_id === 'pro' && DB.push_actions[0].ref === 'msg-1' && DB.push_actions[0].nref === 'msg:1', 'un codice solo, legato a chi riceve e a quel messaggio');
  await ev('messages', msg(2, '', { kind: 'audio', duration: 65, transcript: 'ti racconto la gara' })); await ev('messages', msg(3, 'guarda', { kind: 'file', file_type: 'image/jpeg', file_name: 'IMG_1.jpg' }));
  v = of('vecchia').fcm; n = of('nuova').fcm;
  ok(/3 nuovi messaggi/.test(v.notification.title) && /spostare/.test(v.notification.body) && /🎤 Vocale · ti racconto la gara/.test(v.notification.body) && /📷 Foto · guarda/.test(v.notification.body), 'più messaggi di seguito: si leggono tutti, vocali e foto compresi', v.notification);
  ok(JSON.parse(n.data.msgs).length === 3 && JSON.parse(n.data.msgs)[0].at, 'app nuova: riceve la conversazione non letta', n.data.msgs);
  DB.messages.forEach(x => x.read_at = ago(1)); await ev('messages', msg(4, '', { kind: 'file', file_type: 'video/mp4', file_name: 'x.mp4' }));
  ok(of('vecchia').fcm.notification.body === '🎬 Video' && /1 nuovo messaggio/.test(of('vecchia').fcm.notification.title), 'quelli già letti non tornano, video con la sua etichetta', of('vecchia').fcm.notification);
  // attività e allenamenti: frasi sui dati veri
  await ev('activities', { id: 9, client_id: 'cli', day: ago(0).slice(0, 10), type: 'mtb', name: 'Giro del lago', min: 178, km: 41.2, kcal: 900, source: 'manual' });
  n = of('nuova').fcm.data; let a = DB.push_actions.slice(-1)[0];
  ok(JSON.parse(n.fra)[0] === '41,2 km: grande Mario!' && /cena completa/.test(n.fra) && a.kind === 'att' && a.ref === 'act-9' && a.label === 'Mountain bike: Giro del lago', 'attività: frasi con i chilometri veri e citazione', { n, a });
  await ev('workout_logs', { id: 5, client_id: 'cli', pro_id: 'pro', name: 'Programma · Upper A', feeling: 4, data: [{ name: 'Panca', sets: [{ done: 1 }, { done: 1 }] }] });
  n = of('nuova').fcm.data; ok(JSON.parse(n.fra)[0] === 'Tutte le 2 serie fatte, grande Mario!' && DB.push_actions.slice(-1)[0].label === 'Allenamento «Upper A»', 'allenamento: frasi sulle serie fatte', n.fra);
  await ev('workout_logs', { id: 6, client_id: 'cli', pro_id: 'pro', name: 'Lower', feeling: 1, note: 'dolore al ginocchio', data: [] });
  n = of('nuova').fcm.data; ok(/da 1 a 10/.test(n.fra) && !/grande/.test(n.fra) && !/🔥/.test(n.emo), 'segnalazione di dolore: niente festeggiamenti', n);
  await ev('food_diary', { id: 7, client_id: 'cli', pro_id: 'pro', day: '2026-12-25', meal: 'Pranzo', name: 'Riso', kcal: 300 }); ok(DB.push_actions.slice(-1)[0].ref === 'fd-cli-2026-12-25' && /Pranzo/.test(DB.push_actions.slice(-1)[0].label), 'pasto del diario: si può reagire');
  // la persona legge a cosa si riferisce la risposta, e può rispondere a sua volta
  await ev('messages', msg(20, '🔥', { sender: 'pro', file_type: 're/act-9', file_name: 'Mountain bike: Giro del lago' }));
  w = of('iphone').web; ok(w.body === '🔥 ↪ Mountain bike: Giro del lago' && w.q.tok && w.q.fra.includes('Ok, grazie!'), 'il cliente legge la reazione con l\'attività a cui si riferisce', w);
  await ev('exercise_notes', { id: 3, client_id: 'cli', pro_id: 'pro', exercise_id: 1, sender: 'pro', body: 'Scala 5 kg' }); ok(of('iphone').web.body === 'Scala 5 kg' && DB.push_actions.slice(-1)[0].kind === 'en', 'risposta del coach su un esercizio: arriva al cliente col testo');
  let r = await ev('exercise_notes', { id: 4, client_id: 'cli', pro_id: 'pro', exercise_id: 1, sender: 'pro', body: '[correzione archiviata]' }); ok(r.skip && !E.sent.length, 'i segni interni non diventano notifiche');
  // scelte personali
  DB.profiles[0].prefs = { quick: { emo: ['🚀', '👊'], att: ['Bravissimo {nome}, sei un treno'], msg: ['Ti chiamo io'] } };
  await ev('activities', { id: 10, client_id: 'cli', day: ago(0).slice(0, 10), type: 'yoga', min: 30, source: 'manual' }); n = of('nuova').fcm.data;
  ok(JSON.parse(n.emo).join() === '🚀,👊' && JSON.parse(n.fra)[0] === 'Bravissimo Mario, sei un treno', 'emoji e frasi scelte da te vengono prima', n);
  DB.profiles[0].prefs = { pushDetail: false }; DB.messages.forEach(x => x.read_at = ago(1)); await ev('messages', msg(30, 'segreto')); await ev('messages', msg(31, 'altro segreto'));
  ok(!/segreto/.test(JSON.stringify(E.sent)), 'chi ha spento il contenuto nelle notifiche non lo riceve', E.sent); DB.profiles[0].prefs = { quick: { off: true } };
  await ev('messages', msg(32, 'ciao')); ok(!of('nuova').fcm.data.tok && of('nuova').fcm.notification && !of('pc').web.q, 'risposte rapide spente: notifica di sempre');
  DB.profiles[0].prefs = {}; await ev('messages', msg(33, 'x'.repeat(4000))); await ev('messages', msg(34, 'à'.repeat(4000))); ok(E.sent.every(x => Buffer.byteLength(JSON.stringify(x.web || x.fcm.data || {})) < 3600), 'messaggi lunghissimi: la notifica resta sotto il limite di 4 KB', E.sent.map(x => Buffer.byteLength(JSON.stringify(x))));
  // senza lo step 75 tutto funziona come adesso
  DB = base(); E = load('supabase/functions/push/index.ts', DB, { missing: ['push_actions'] }); await ev('messages', msg(1, 'ciao')); ok(of('nuova').fcm.notification.body === 'ciao' && of('pc').web.body === 'ciao' && !of('pc').web.q, 'senza lo step 75 parte la notifica di sempre, col testo');
  // il doppione vuoto delle 17:55
  DB = Object.assign(base(), { notify_state: [{ user_id: 'pro', primed: true, ev_since: ago(600), updated_at: ago(600) }], messages: [msg(1, 'ciao')], workout_logs: [{ id: 1, client_id: 'cli', pro_id: 'pro', done_at: ago(60), created_at: ago(60) }], form_assign: [{ id: 7, client_id: 'cli', pro_id: 'pro', status: 'done', done_at: ago(60) }], notifications: [{ user_id: 'pro', ref: 'formdone:7' }] });
  E = load('supabase/functions/notify/index.ts', DB, { signals: true }); r = await E.call({ action: 'tick' }, { 'x-notify-key': 'K' }); ok(r.ok && !E.sent.length, 'il giro ogni 10 minuti non rimanda messaggi e allenamenti già notificati', [r, E.sent]);
  DB.notifications = []; DB.notify_state[0].ev_since = ago(600); DB.form_assign[0].done_at = ago(30); DB.notify_state[0].updated_at = ago(5); E.sent.length = 0; await E.call({ action: 'tick' }, { 'x-notify-key': 'K' }); ok(E.sent.length === 3 && /questionario compilato/.test(JSON.stringify(E.sent[0])), 'un questionario mai notificato invece parte', E.sent);
};
(async () => { if (require.main !== module) return; await exports.server(); console.log(fail ? fail + ' ERRORI' : 'tutto ok'); process.exit(fail ? 1 : 0); })();
