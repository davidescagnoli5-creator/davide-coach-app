import fs from 'fs'; import assert from 'assert';
const R = p => fs.readFileSync(new URL('..', import.meta.url).pathname + p, 'utf8');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };

/* calview: pulsante elimina sempre per eventi Google in sola lettura */
{
  const s = R('web/calview.js');
  ok('pulsante non più gated su dcApp', s.includes("${e.k === 'g' ? '<button type=\"button\" class=\"btn ghost del\" data-gdel>Elimina da Google</button>' : ''}") && !s.includes("e.k === 'g' && e.dcApp ? '<button"));
  ok('area errore inline nella scheda', s.includes('data-gerr') && s.includes("ge.textContent = 'Non eliminato: ' + er.message"));
  ok('scheda resta aperta in caso di errore (remove solo a successo)', /await GCAL\.remove\(e\.calId, e\.id, e\.rec \? \{ recurringEventId: e\.recId, originalStartTime: e\.origStart \} : \{\}\); o\.remove\(\)/.test(s));
  ok('conferma interna differenziata dcApp/generica', s.includes("e.dcApp ? 'Eliminare questo evento da Google Calendar?") && s.includes('errore qui nella scheda'));
  const g = R('web/gcal.js');
  ok('GCAL.remove chiama event_delete e propaga errore', g.includes("fn('event_delete'") && g.includes("m = j.error || m"));
  const fn3 = R('supabase/functions/gcal/index.ts');
  ok('r3 event_delete tenta su calendario app anche se reader', fn3.includes('c.id !== L.calendar_id'));
}

/* prog: merge gruppo + contatore */
{
  const s = R('web/prog.js');
  const seg = s.slice(s.indexOf('const GRP_ALIAS'), s.indexOf('/* importa progressioni'));
  const { groupOf, grouped, dedup } = eval(seg + ';({groupOf, grouped, dedup})');
  const table = { table: [{ week: 1 }] };
  ok('Medie Reps (radice, tabella) → Intensificazione Generalizzata', groupOf({ kind: 'exercise', name: 'Intensificazione Generalizzata Classica - Medie Reps - 6 Settimane - 4 Serie', rule: table }) === 'Intensificazione Generalizzata');
  ok('grp esplicito Classica → alias', groupOf({ kind: 'exercise', name: 'X', grp: 'Intensificazione Generalizzata Classica', rule: {} }) === 'Intensificazione Generalizzata');
  ok('altri gruppi tabella invariati', groupOf({ kind: 'exercise', name: 'Accumulo Full - 6 Settimane', rule: table }) === 'Accumulo Full');
  const L = [
    { id: 1, kind: 'exercise', name: 'Intensificazione Generalizzata Classica - Medie Reps - 6 Settimane - 4 Serie', rule: table },
    { id: 2, kind: 'exercise', name: 'Intensificazione Generalizzata Classica - 6 Settimane - 4 Serie', grp: 'Intensificazione Generalizzata', rule: table },
    { id: 3, kind: 'exercise', name: 'Intensificazione Generalizzata EVA - 6 Settimane - 5 Serie - 5 Reps', grp: 'Intensificazione Generalizzata', rule: table },
    { id: 4, kind: 'meal', name: 'Reverse 150', rule: { kcal_step: 150 } }];
  const gs = grouped(L);
  ok('un solo gruppo Intensificazione Generalizzata con 3 elementi', gs.length === 2 && gs.find(([g]) => g === 'Intensificazione Generalizzata')[1].length === 3);
  ok('contatore totale = somma sezioni (dedup)', dedup(L).length === gs.reduce((a, [, ps]) => a + ps.length, 0) && dedup(L).length === 4);
  const t = R('web/train.js');
  ok('contatore totale in testa alla pagina Progressioni', t.includes('progressioni in totale') && t.includes('const totN = PROG.dedup(L).length'));
}

/* SQL refuso */
{
  const q = R('supabase/fix-ricetta-salati.sql');
  ok('SQL refuso idempotente con verifica', q.includes("where name = 'Pancake o Crepes Slati Chetogenici'") && q.includes('select id, name'));
}
/* gcal r4: potatura */
{
  const s = R('supabase/functions/gcal/index.ts');
  ok('marker r5', s.includes("gcal-2026-12-10-r5"));
  ok('potatura calendari rimossi in syncAll', s.includes('await pruneGoneCalendars(L, list)'));
  ok('potatura full sync su gid non visti', s.includes('if (full) seen.add(ev.id)') && s.includes('!seen.has(r.gid) && String(r.starts_at) <= winMax'));
  // funzionale: pruneGoneCalendars con db finto
  const seg = s.slice(s.indexOf('async function pruneGoneCalendars'), s.indexOf('async function syncAll'));
  const rows = [
    { calendar_id: 'calA', gid: 'e1' }, { calendar_id: 'calGONE', gid: 'e2' }, { calendar_id: 'calGONE', gid: 'e3' },
    { calendar_id: '', gid: 'calOLD|e4' }, { calendar_id: '', gid: 'e5' }, { calendar_id: 'calB', gid: 'e6' }];
  const deleted = [];
  const db = { from: () => ({ select: () => ({ eq: () => ({ range: async (a, b) => ({ data: rows.slice(a, b + 1) }) }) }), delete: () => ({ eq: (k1, v1) => ({ eq: async (k2, v2) => { deleted.push(v2); return {}; }, like: async () => ({}) }) }) }) };
  const delBusyCal = async (L, cid) => { deleted.push(cid); };
  const pruneGoneCalendars = eval(seg.replace('(L: any, list: any[])', '(L, list)').replace('(r: any)', '(r)').replace('new Set<string>()', 'new Set()') + ';pruneGoneCalendars');
  await pruneGoneCalendars({ pro_id: 'p1' }, [{ id: 'calA' }, { id: 'calB' }]);
  ok('pota solo calendari non in calList (incl. vecchio schema prefissato)', deleted.sort().join(',') === 'calGONE,calOLD');
  deleted.length = 0;
  await pruneGoneCalendars({ pro_id: 'p1' }, []);
  ok('elenco vuoto: nessuna potatura', deleted.length === 0);
  // stale full sync: fuori finestra futura conservato
  const seen = new Set(['e1', 'e2']); const winMax = '2027-06-01T00:00:00.000Z';
  const ex = [{ gid: 'e1', starts_at: '2026-12-11T10:00:00Z' }, { gid: 'e9', starts_at: '2026-12-12T10:00:00Z' }, { gid: 'e10', starts_at: '2027-09-01T10:00:00Z' }];
  const stale = ex.filter(r => !seen.has(r.gid) && String(r.starts_at) <= winMax).map(r => r.gid);
  ok('stale: assente in finestra potata, futura fuori finestra conservata', stale.join(',') === 'e9');
}
console.log(`\nALL ${pass} TESTS PASSED`);
