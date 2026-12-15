// Test della logica pura di web/compiti.js (da fare / completati). node test-compiti.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('./web/compiti.js');
let ok = 0, ko = 0; const t = (n, c) => { c ? ok++ : (ko++, console.log('FALLITO:', n)); };
const now = new Date('2026-12-15T15:00:00'); // martedì
const forms = [
  { id: 1, title: 'Anamnesi', kind: 'anamnesi', status: 'done', created_at: '2026-12-01', done_at: '2026-12-02', seen_at: null },
  { id: 2, title: 'Feedback', kind: 'questionario', status: 'todo', created_at: '2026-12-05', due_date: '2026-12-10' },
  { id: 3, title: 'Check', kind: 'check', status: 'todo', period_key: 'W:2026-12-07', cadence: 'weekly', created_at: '2026-12-07' },
  { id: 4, title: 'Check', kind: 'check', status: 'todo', period_key: 'W:2026-12-14', cadence: 'weekly', created_at: '2026-12-14' },
  { id: 5, title: 'Check', kind: 'check', status: 'done', period_key: 'W:2026-11-30', cadence: 'weekly', created_at: '2026-11-30', done_at: '2026-12-01' }
];
t('check-in vecchio non è da fare', !C.isPending(forms[2], now));
t('check-in della settimana è da fare', C.isPending(forms[3], now));
t('questionario normale aperto è da fare', C.isPending(forms[1], now));
const wk = [
  { id: 10, name: 'Allenamento A', start_date: '2026-12-14', weeks: 4 }, { id: 11, name: 'Allenamento B', start_date: '2026-12-14', weeks: 4 },
  { id: 12, name: 'Allenamento A', start_date: '2026-12-11', weeks: 5 }, // sovrapposto, stesso nome: una volta sola
  { id: 13, name: 'Vecchio', start_date: '2026-06-01', weeks: 4 }, { id: 14, name: 'Futuro', start_date: '2027-01-11', weeks: 4 }, { id: 15, name: 'Archiviato', archived: true }
];
const logs = [{ id: 100, workout_id: 10, name: 'Allenamento A', done_at: '2026-12-14T18:00:00' }, { id: 101, workout_id: 13, name: 'Vecchio', done_at: '2026-12-12T18:00:00' }, { id: 102, workout_id: 11, name: 'Allenamento B', done_at: '2026-12-10T18:00:00' }];
const diary = [{ day: '2026-12-15' }, { day: '2026-12-13' }, { day: '2026-12-13' }, { day: '2026-12-01' }];
const m = C.build({ forms, wk, logs, diary }, now, { pro: true });
const [q, ck, al, di] = m.groups;
t('questionari: 1 da fare in ritardo, 1 fatto', q.todo === 1 && q.late === 1 && q.done === 1 && q.unread === 1);
t('check-in: 1 da fare, 1 non fatto, 1 fatto, periodo corrente da compilare', ck.todo === 1 && ck.miss === 1 && ck.done === 1 && ck.cur === 'todo');
t('allenamenti: 2 previsti (A dedup, no vecchio/futuro/archiviato)', al.planned === 2);
t('allenamenti: A fatto in settimana, B no (log prima dell\'inizio)', al.doneCur === 1 && al.items.some(i => i.st === 'todo' && i.t === 'Allenamento B'));
t('allenamenti: log extra degli ultimi 7 giorni tra i completati', al.items.some(i => i.st === 'done' && i.t === 'Vecchio'));
t('diario: 2 giorni su 7, oggi compilato', di.filled === 2 && di.today === true && di.todo === 0);
t('totale da fare = 1 + 1 + 1', m.todo === 3);
const m2 = C.build({ forms: forms.filter(f => f.status === 'done' || f.id === 3), wk: [], logs: [], diary: [] }, now);
t('cliente con tutti i questionari fatti e check-in vecchio: niente questionari da fare', m2.groups[0].todo === 0 && m2.groups[1].todo === 0 && m2.groups[1].cur === null);
t('diario vuoto: oggi da fare', m2.groups[3].todo === 1);
const m3 = C.build({ forms: [], wk: [{ id: 1, name: 'Full body', weeks: 1 }], logs: [{ id: 9, workout_id: 1, name: 'Full body', done_at: '2026-12-15T08:00:00' }], diary: [] }, now);
t('scheda senza date: settimana da lunedì, fatta', m3.groups[2].planned === 1 && m3.groups[2].doneCur === 1);
console.log(`compiti: ${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
