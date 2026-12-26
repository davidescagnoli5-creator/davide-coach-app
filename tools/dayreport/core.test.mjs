// Test del motore del report quotidiano (node tools/dayreport/core.test.mjs). Il server è in UTC: anche qui.
process.env.TZ = 'UTC';
const C = await import('../../supabase/functions/dayreport/core.mjs');
let ok = 0, ko = 0; const t = (name, cond) => { if (cond) ok++; else { ko++; console.log('FALLITO:', name); } };
const today = '2026-12-15';
const day = n => C.addDays(today, n);
// 14 giorni normali + stanotte corta e recupero basso
const rows = []; for (let i = 15; i >= 2; i--) rows.push({ day: day(-i), data: { sleepMin: 450, readiness: 82, hrv: 60, rhr: 52, steps: 9000, weight: 80 } });
rows.push({ day: day(-1), data: { sleepMin: 440, readiness: 80, hrv: 58, rhr: 53, steps: 3000, weight: 80.2 } });
rows.push({ day: today, data: { sleepMin: 290, readiness: 55, hrv: 42, rhr: 61, tempDev: 0.1 } });
const H = C.analyzeHealth(rows, today);
t('sonno basso', H.flags.some(f => f.k === 'sonno' && f.sev === 2));
t('readiness bassa', H.flags.some(f => f.k === 'recupero'));
t('hrv bassa', H.flags.some(f => f.k === 'hrv' && f.sev === 2));
t('battito alto', H.flags.some(f => f.k === 'battito' && f.sev === 2));
t('passi bassi', H.flags.some(f => f.k === 'passi'));
t('niente falso allarme temperatura', !H.flags.some(f => f.k === 'temperatura'));
t('fatti scritti', H.facts.some(x => /sonno ultima notte 4 h 50/.test(x)));
// dati vecchi
const H2 = C.analyzeHealth(rows.filter(r => r.day <= day(-4)), today);
t('dati fermi', H2.stale === 4 && !H2.flags.length);
t('nessun dato', C.analyzeHealth([], today).none);
// giornata buona
const good = rows.slice(0, 14).concat([{ day: today, data: { sleepMin: 480, readiness: 90 } }]);
const Hg = C.analyzeHealth(good, today);
t('giornata buona senza segnali', !Hg.flags.length && Hg.pos.length === 1);
// allenamenti
const Tr = C.analyzeTraining([{ done_at: '2026-12-05T17:00:00Z', name: 'A' }], [{ archived: false }], today);
t('allenamenti fermi', Tr.flags.some(f => f.k === 'allenamenti' && /10 giorni/.test(f.text)));
t('mai registrato in app: nessun segnale', !C.analyzeTraining([], [{ archived: false }], today).flags.length);
const Tr2 = C.analyzeTraining([{ done_at: '2026-12-14T17:00:00Z', name: 'Gambe', feeling: 3, note: 'ginocchio un po\' dolorante' }], [{ archived: false }], today);
t('allenamento di ieri', Tr2.facts[0] === 'ieri 1 allenamento registrati' || /ieri 1 allenamento/.test(Tr2.facts[0]));
t('note allenamento', Tr2.notes.some(n => /ginocchio/.test(n)));
// check-in
const K = C.analyzeChecks([{ status: 'done', done_at: new Date(Date.parse('2026-12-15T06:00:00Z') - 5 * 36e5).toISOString(), kind: 'check', title: 'Check settimanale', answers: { energia: 4 } }, { status: 'sent', due_date: day(-2), kind: 'check', title: 'Check' }], today, Date.parse('2026-12-15T06:00:00Z'));
t('check-in compilato', K.answers.length === 1);
t('check-in scaduto', K.flags.some(f => f.k === 'checkin'));
// pasti: orari indicativi
const M = C.mealsWithTimes({ days: [{ meals: [{ n: "Nell'arco della giornata puoi introdurre", kcal: 90, t: '' }, { n: 'Colazione', kcal: 400, t: '' }, { n: 'Pranzo', kcal: 600, t: '13:30' }, { n: 'Cena', kcal: 600 }] }] });
t('pasti con orari', M.length === 3 && M[0].t === '07:30' && M[0].def && M[1].t === '13:30' && !M[1].def && M[2].t === '20:00');
// calendario: riunione 12:30-14:30 ora di Roma (11:30-13:30 UTC) sul pranzo delle 13:30
const cal = { level: 'full', ai: true, events: [{ s: '2026-12-15T11:30:00.000Z', e: '2026-12-15T13:30:00.000Z', t: 'Riunione' }] };
const Ca = C.analyzeCalendar(cal, { meals: M }, today);
t('conflitto pranzo trovato', Ca.items.some(i => i.k === 'meal' && /Pranzo/.test(i.title)));
t('orari in ora di Roma', Ca.busy[0].startsWith('12:30-14:30'));
t('calendario non condiviso con AI = niente', C.analyzeCalendar({ ...cal, ai: false }, { meals: M }, today) === null);
// digest, fallback, testo
const d = C.digest({ key: 'c1', health: H, train: Tr2, checks: K, cal: Ca });
t('attenzione', C.needsAttention(d) && d.sev === 2);
const fb = C.fallback(d);
t('fallback oggi', fb.oggi.length >= 2 && fb.oggi.length <= 3 && /serie/.test(fb.oggi[0].testo));
t('fallback coach', fb.coach.some(x => /promemoria/.test(x)));
const dg = C.digest({ key: 'c2', health: Hg, train: { facts: [], flags: [], notes: [] }, checks: { facts: [], flags: [], answers: [] }, cal: null });
t('cliente regolare', !C.needsAttention(dg));
// AI: validazione e regole fisse
const v = C.validateAI({ sintesi: 'ok', clienti: [{ key: 'c1', considerazioni: 'x', oggi: [{ titolo: 'A', testo: 'Prendi 300 mg di magnesio' }, { titolo: 'B', testo: 'Cammina 20 minuti dopo pranzo' }], coach: ['y'] }, { key: 'zz' }] }, ['c1']);
t('valida solo chiavi note', v && v.clienti.length === 1);
t('niente dosi nei messaggi', C.safe(v.clienti)[0].oggi.length === 1);
t('json non valido', C.validateAI({ foo: 1 }, ['c1']) === null);
const pr = C.buildPrompt([d], 'tono diretto', 'Davide', today);
t('prompt con regole', /tono diretto/.test(pr.user) && /Non cambiare calorie/.test(pr.system) && !/Tiziano/.test(pr.user));
const txt = C.reportText({ today, sintesi: 'Giornata tranquilla.', clienti: [fb], names: { c1: 'Tiziano Bellini' }, regular: ['Mario Rossi'], stale: ['Luca'], noData: 3, total: 5, ai: false });
t('testo report', /Report del giorno, martedì 15 dicembre/.test(txt) && /1\. Tiziano Bellini/.test(txt) && /Rispondi "sì"/.test(txt) && /Tutto regolare: Mario Rossi/.test(txt) && /regole fisse/.test(txt));
t('ora di Roma', C.romeDay(Date.parse('2026-12-15T23:30:00Z')) === '2026-12-16');
t('cena al mattino scartata (Tiziano 16/12)', !C.mealTimeOk('Pasti e Rulli Oggi per i rulli (10:00-11:30) anticipa la cena alle 09:40 con le stesse quantità.'));
t('cena spostata di sera ok', C.mealTimeOk('Cena: 20:00 → 19:15. Alle 20:00 sei impegnato, anticipa alle 19:15.'));
t('pranzo vicino ad allenamento mattutino ok', C.mealTimeOk('Allenamento 10:00-11:30, poi pranzo alle 13:00.'));
t('spuntino al mattino ok', C.mealTimeOk('Spuntino: 10:30 → 09:40, stesse quantità.'));
t('safe toglie solo il testo sbagliato', C.safe([{ key: 'c1', oggi: [{ titolo: 'Pasti', testo: 'anticipa la cena alle 09:40' }, { titolo: 'Focus', testo: 'Bevi 2 litri di acqua.' }], coach: [] }])[0].oggi.length === 1);
console.log(`${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
