// Push/in-app: sempre «Nome Cognome · evento» (Davide 2026-12-18)
const fs = require('fs'), path = require('path');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (!c && x ? ' → ' + x : '')); if (!c) fail++; };
const root = path.join(__dirname, '../..');
const push = fs.readFileSync(path.join(root, 'supabase/functions/push/index.ts'), 'utf8');
const notify = fs.readFileSync(path.join(root, 'supabase/functions/notify/index.ts'), 'utf8');
const notif = fs.readFileSync(path.join(root, 'web/notif.js'), 'utf8');
// ogni Msg costruito in plan() porta who:
const returns = [...push.matchAll(/return \{ to:/g)].length;
const whos = [...push.matchAll(/return \{ to:[^}]*?who:/gs)].length;
ok(returns > 20 && whos >= returns - 1, `push plan: who su ${whos}/${returns} eventi`);
ok(push.includes("title: '1 questionario compilato'") && push.includes("title: '1 nuovo messaggio'") && push.includes("'1 allenamento completato'"), 'push titoli evento questionario/messaggio/allenamento');
ok(push.includes("who: full(u, 'Un utente')") && push.includes('1 nuova segnalazione di errore'), 'push idee con nome autore');
ok((push.match(/titled\(m\)/g) || []).length >= 3 && push.includes('title: titled(m2)'), 'push web/FCM/Expo + centro in-app stesso titolo con nome');
ok(notify.includes('`${who} · ${one(L.length)}') && notify.includes('const names = true'), 'notify aggregato per persona, nomi sempre');
ok(notify.includes("kind === 'expo'") && notify.includes('title, body, sound'), 'notify Expo incluso');
ok(notif.includes('1 questionario compilato:') && notif.includes('1 nuovo messaggio') && notif.includes('1 allenamento completato:') && notif.includes('1 segnalazione:'), 'in-app pro Nome · evento');
process.exit(fail ? 1 : 0);
