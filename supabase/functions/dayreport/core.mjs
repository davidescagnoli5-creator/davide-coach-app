// Report quotidiano del coach (step 56, 15/12): analisi pura, senza database né rete, provata in Node (tools/dayreport/core.test.mjs).
// Per ogni cliente legge wearable (health_days), allenamenti, check-in e calendario condiviso e decide cosa segnalare.
// L'AI riceve solo i clienti con qualcosa da dire, con chiavi anonime (c1, c2…): i nomi li rimette il server.
// Se l'AI non risponde il report parte lo stesso con le proposte a regole fisse (fallback): mai un giorno senza report.
import { plan } from './engine.mjs';

const TZ = 'Europe/Rome';
const DAY = 864e5;
const r1 = x => Math.round(x * 10) / 10;
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const num = v => { const x = +v; return Number.isFinite(x) && x > 0 ? x : null; };
const hh = m => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}`;

/* ---------- fuso orario: il motore lavora sull'ora di Roma anche se il server è in UTC ---------- */
export function romeParts(ms = Date.now()) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { y: +p.year, mo: +p.month - 1, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}
export const romeDay = (ms = Date.now()) => { const p = romeParts(ms); return `${p.y}-${String(p.mo + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; };
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// istante reale → stesso orario "da parete" di Roma scritto come se fosse UTC (così setHours/getHours del motore in UTC = ora di Roma)
export function wallIso(iso) { const ms = Date.parse(iso); if (!Number.isFinite(ms)) return iso; const p = romeParts(ms); return new Date(Date.UTC(p.y, p.mo, p.d, p.h, p.mi, p.s)).toISOString(); }
export const dayLabel = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/* ---------- wearable ---------- */
// righe health_days degli ultimi ~21 giorni → fatti e segnali (oggi = giorno di Roma del report)
export function analyzeHealth(rows, today) {
  const R = (rows || []).filter(r => r && r.day && r.data).sort((a, b) => a.day < b.day ? -1 : 1);
  const facts = [], flags = [], pos = [];
  if (!R.length) return { facts, flags, pos, none: true };
  const lastDay = R[R.length - 1].day;
  const gap = Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(lastDay + 'T12:00:00Z')) / DAY);
  const recent = R.filter(r => r.day >= addDays(today, -1)); // stanotte / ieri
  const base = R.filter(r => r.day >= addDays(today, -15) && r.day <= addDays(today, -2));
  const pick = (rows2, k) => rows2.map(r => num(r.data[k])).filter(x => x != null);
  const lastOf = k => { for (let i = recent.length - 1; i >= 0; i--) { const v = num(recent[i].data[k]); if (v != null) return v; } return null; };
  const b = k => { const v = pick(base, k); return v.length >= 4 ? avg(v) : null; };
  if (gap >= 3) return { facts, flags, pos, stale: gap, lastDay };

  const sl = lastOf('sleepMin'), slB = b('sleepMin');
  if (sl != null) {
    facts.push(`sonno ultima notte ${hh(sl)}${slB ? ` (media ${hh(slB)})` : ''}`);
    if (sl < 360 || (slB && sl < 0.85 * slB)) flags.push({ k: 'sonno', sev: sl < 300 ? 2 : 1, text: `ha dormito ${hh(sl)}${slB ? `, sotto la sua media di ${hh(slB)}` : ''}`, v: sl });
  }
  const rd = lastOf('readiness'), rdB = b('readiness');
  if (rd != null) {
    facts.push(`readiness ${Math.round(rd)}${rdB ? ` (media ${Math.round(rdB)})` : ''}`);
    if (rd < 70 || (rdB && rd < rdB - 10)) flags.push({ k: 'recupero', sev: rd < 60 ? 2 : 1, text: `readiness ${Math.round(rd)}${rdB ? ` contro una media di ${Math.round(rdB)}` : ''}` });
    else if (rd >= 85 && (sl == null || sl >= 420)) pos.push(`recupero ottimo (readiness ${Math.round(rd)})`);
  }
  const hv = lastOf('hrv'), hvB = b('hrv');
  if (hv != null && hvB) { facts.push(`HRV ${Math.round(hv)} ms (media ${Math.round(hvB)})`); if (hv < 0.85 * hvB) flags.push({ k: 'hrv', sev: hv < 0.75 * hvB ? 2 : 1, text: `HRV ${Math.round(hv)} ms, ${Math.round((1 - hv / hvB) * 100)}% sotto la sua media` }); }
  const rh = lastOf('rhr'), rhB = b('rhr');
  if (rh != null && rhB) { facts.push(`battito a riposo ${Math.round(rh)} (media ${Math.round(rhB)})`); if (rh > rhB + 5) flags.push({ k: 'battito', sev: rh > rhB + 8 ? 2 : 1, text: `battito a riposo ${Math.round(rh)}, ${Math.round(rh - rhB)} sopra la sua media` }); }
  const td = recent.map(r => +r.data.tempDev).filter(x => Number.isFinite(x)).pop();
  if (td != null && Math.abs(td) >= 0.5) flags.push({ k: 'temperatura', sev: 2, text: `temperatura corporea ${td > 0 ? '+' : ''}${r1(td)} °C rispetto alla sua norma` });
  const yRow = R.find(r => r.day === addDays(today, -1)), st = yRow ? num(yRow.data.steps) : null, stB = b('steps');
  if (st != null) { facts.push(`passi ieri ${Math.round(st)}${stB ? ` (media ${Math.round(stB)})` : ''}`); if (stB && stB >= 4000 && st < 0.6 * stB) flags.push({ k: 'passi', sev: 1, text: `ieri ${Math.round(st)} passi contro una media di ${Math.round(stB)}`, v: st, b: stB }); }
  const wl = pick(R.filter(r => r.day >= addDays(today, -3)), 'weight').pop(), wB = b('weight');
  if (wl != null && wl > 30) { facts.push(`peso ${r1(wl)} kg`); if (wB && Math.abs(wl - wB) >= 1) flags.push({ k: 'peso', sev: 1, info: true, text: `peso ${r1(wl)} kg, ${wl > wB ? '+' : ''}${r1(wl - wB)} kg rispetto alla media delle 2 settimane prima` }); }
  return { facts, flags, pos, lastDay };
}

/* ---------- allenamento ---------- */
export function analyzeTraining(logs, programs, today) {
  const L = (logs || []).filter(l => l && l.done_at).sort((a, b) => a.done_at < b.done_at ? 1 : -1);
  const facts = [], flags = [], notes = [];
  const active = (programs || []).filter(p => p && !p.archived).length;
  const y = addDays(today, -1);
  const yN = L.filter(l => romeDay(Date.parse(l.done_at)) === y).length;
  if (yN) facts.push(`ieri ${yN} ${yN === 1 ? 'allenamento' : 'allenamenti'} registrati`);
  const last = L[0] ? romeDay(Date.parse(L[0].done_at)) : null;
  const days = last ? Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(last + 'T12:00:00Z')) / DAY) : null;
  // solo chi registrava e ha smesso: chi non ha mai registrato in app (clienti importati) non è un segnale
  if (active && days != null && days >= 7 && days <= 30) flags.push({ k: 'allenamenti', sev: 1, coach: true, text: `nessun allenamento registrato da ${days} giorni` });
  L.filter(l => Date.parse(l.done_at) > Date.parse(addDays(today, -2) + 'T00:00:00Z')).forEach(l => {
    const f = [l.feeling != null && l.feeling !== '' ? 'sensazione ' + l.feeling : '', l.note ? String(l.note).slice(0, 160) : ''].filter(Boolean).join(', ');
    if (f) notes.push(`${l.name || 'Allenamento'}: ${f}`);
  });
  return { facts, flags, notes, n14: L.filter(l => Date.parse(l.done_at) > Date.parse(addDays(today, -14) + 'T00:00:00Z')).length };
}

/* ---------- check-in e questionari ---------- */
export function analyzeChecks(forms, today, nowMs = Date.now()) {
  const facts = [], flags = [], answers = [];
  (forms || []).forEach(f => {
    if (f.status === 'done' && f.done_at && nowMs - Date.parse(f.done_at) < 36 * 36e5) {
      facts.push(`${f.kind === 'check' || f.kind === 'checkin' ? 'check-in' : 'questionario'} compilato: ${f.title || ''}`.trim());
      if (f.answers) answers.push(String(f.title || 'Risposte') + ': ' + JSON.stringify(f.answers).slice(0, 1200));
    } else if (f.status !== 'done' && f.due_date && f.due_date < today && f.due_date >= addDays(today, -10)) flags.push({ k: 'checkin', sev: 1, coach: true, text: `${f.kind === 'check' || f.kind === 'checkin' ? 'check-in' : 'questionario'} "${f.title || ''}" scaduto il ${new Date(f.due_date + 'T12:00:00Z').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' })} e non compilato` });
  });
  return { facts, flags, answers };
}

/* ---------- calendario ---------- */
const MEALDEF = [[/colazion|breakfast/i, '07:30'], [/spuntino.*matt|morning|metà mattina|meta mattina/i, '10:30'], [/pranzo|lunch/i, '13:00'], [/merenda|spuntino.*pom|afternoon/i, '16:30'], [/cena|dinner/i, '20:00'], [/spuntino|snack/i, '16:30']];
// pasti del piano con il loro orario; se il coach non l'ha scritto uso l'orario tipico del tipo di pasto (segnato come indicativo)
export function mealsWithTimes(P) {
  const L = (P && (P.meals || (Array.isArray(P.days) && P.days[0] && P.days[0].meals))) || [];
  return L.filter(m => m && !/nell.arco della giornata|durante la giornata|libero/i.test(m.n || m.name || '') && !((+m.kcal || 0) > 0 && +m.kcal < 120))
    .map((m, i) => { const n = m.n || m.name || 'Pasto ' + (i + 1); let t = String(m.t || m.time || '').trim(), def = false;
      if (!/\d{1,2}[:.]\d{2}/.test(t)) { const hit = MEALDEF.find(([re]) => re.test(n + ' ' + (m.type || ''))); t = hit ? hit[1] : ''; def = !!t; }
      return { n, t, def }; }).filter(m => m.t);
}
const ACT = /→|da portare|Pasto fuori|Esami|Giorno di viaggio|Si parte presto|Impegno serale|Giornata piena|Giornata stretta|Niente spazio|già in calendario/;
export function analyzeCalendar(cal, ctx, today) {
  if (!cal || cal.level === 'off' || !cal.ai) return null;
  const ev = (cal.events || []).map(e => ({ ...e, s: e.allDay ? e.s : wallIso(e.s), e: e.allDay ? e.e : wallIso(e.e || e.s) }));
  const d = new Date(today + 'T12:00:00Z');
  const p = plan(ev, d, { ...ctx, titles: cal.level === 'full' });
  const items = p.items.filter(i => ACT.test(i.title)).map(i => ({ k: i.k, title: i.title, text: i.text + (i.k === 'meal' && (ctx.meals || []).some(m => m.def && m.n === i.meal) ? ' (orario del pasto indicativo: nel piano non è scritto)' : '') }));
  const busy = p.busy.map(b => `${String(Math.floor(b.a / 60)).padStart(2, '0')}:${String(b.a % 60).padStart(2, '0')}-${String(Math.floor(b.b / 60)).padStart(2, '0')}:${String(b.b % 60).padStart(2, '0')}${b.t ? ' ' + b.t.slice(0, 50) : ''}`);
  return { items, busy, allDay: p.allDay, busyMin: p.busyMin, tags: p.tags, train: p.train };
}

/* ---------- sintesi per cliente ---------- */
export function digest(c) {
  const H = c.health || {}, T = c.train || {}, K = c.checks || {}, C = c.cal;
  const flags = [...(H.flags || []), ...(T.flags || []), ...(K.flags || [])];
  const sev = Math.max(0, ...flags.map(f => f.sev || 0), C && C.items.length ? 1 : 0);
  return { key: c.key, sev, flags, pos: H.pos || [], facts: [...(H.facts || []), ...(T.facts || []), ...(K.facts || [])], notes: T.notes || [], answers: K.answers || [], cal: C, stale: H.stale || 0, none: !!H.none };
}
export const needsAttention = d => d.flags.length > 0 || (d.cal && d.cal.items.length > 0) || d.answers.length > 0 || d.notes.length > 0;

/* ---------- proposte a regole fisse (senza AI) ---------- */
export function fallback(d) {
  const oggi = [], coach = [], why = [];
  const has = k => d.flags.find(f => f.k === k);
  const rec = has('recupero') || has('hrv') || has('battito');
  if (has('temperatura')) oggi.push({ titolo: 'Oggi ascolta il corpo', testo: 'La temperatura notturna è sopra la tua norma: se ti senti fiacco oggi niente allenamento intenso, solo camminata, e bevi più del solito. Se compaiono febbre o malessere scrivimi.' });
  else if (rec || has('sonno')) oggi.push({ titolo: 'Allenamento più leggero', testo: `${has('sonno') ? 'Stanotte hai dormito poco' : 'Il recupero oggi è sotto la tua media'}: se oggi ti alleni togli una serie per esercizio e lascia 2-3 ripetizioni di margine. ${has('sonno') ? 'Stasera luci basse e niente schermi nell\'ultima ora prima di dormire.' : 'Aggiungi 20-30 minuti di camminata tranquilla.'}` });
  const ps = has('passi'); if (ps) oggi.push({ titolo: 'Muoviti un po\' di più', testo: `Ieri ${Math.round(ps.v)} passi: oggi prova ad arrivare almeno a ${Math.round(Math.min(ps.b, 8000) / 500) * 500} con due camminate da 15 minuti, magari dopo pranzo e dopo cena.` });
  if (d.cal) d.cal.items.slice(0, 3).forEach(i => oggi.push({ titolo: i.title, testo: i.text }));
  d.flags.filter(f => f.coach || f.info).forEach(f => coach.push(f.k === 'allenamenti' ? `${f.text}: scrivigli per capire come sta andando` : f.k === 'checkin' ? `${f.text}: mandagli un promemoria` : f.text));
  d.flags.filter(f => !f.coach && !f.info).forEach(f => why.push(f.text));
  if (d.cal && d.cal.items.length) why.push(`${d.cal.items.length} ${d.cal.items.length === 1 ? 'impegno si scontra' : 'impegni si scontrano'} con il piano di oggi`);
  if (d.answers.length) why.push('ha compilato un check-in nelle ultime 36 ore');
  if (d.notes.length) why.push('note sugli allenamenti: ' + d.notes.slice(0, 2).join('; '));
  return { key: d.key, considerazioni: why.length ? why.join('; ') + '.' : 'Niente di particolare.', oggi: oggi.slice(0, 3), coach: coach.slice(0, 3) };
}

/* ---------- AI ---------- */
export function buildPrompt(ds, rules, coach, today) {
  const system = `Sei l'assistente di ${coach || 'un coach'} (nutrizione, allenamento, integrazione). Ogni mattina leggi i dati dei suoi clienti e prepari il report del giorno: considerazioni e indicazioni pratiche per oggi.
Regole fisse (non derogabili):
- Non cambiare calorie, macro, quantità, dosi degli integratori; non aggiungere integratori nuovi; non togliere pasti. Puoi spostare orari, proporre varianti da portare via, alleggerire o spostare l'allenamento (serie, RPE, durata), suggerire camminate, sonno, idratazione, luce.
- Niente diagnosi. Se i dati suggeriscono malessere (febbre, temperatura alta, battito molto alto) consiglia riposo e, se persiste, il medico.
- I testi "oggi" sono messaggi al cliente, al tu, firmati implicitamente dal coach: concreti, con numeri e orari, max 280 caratteri ciascuno, max 3 per cliente. Se non serve dire niente al cliente lascia "oggi" vuoto.
- "coach" sono proposte per il coach da valutare lui (modifiche ai piani, messaggi da mandare, cose da controllare), max 3.
- Pasti e orari: usa i nomi dei pasti e gli orari esattamente come li trovi in conflitti_col_piano, senza rinominare o inventare pasti. Mai una cena prima delle 17:00, un pranzo prima delle 11:00 o dopo le 16:00, una colazione dopo le 11:30.
- Usa solo i dati forniti. Italiano semplice. Rispondi SOLO con JSON valido.`;
  const user = `OGGI: ${dayLabel(today)}
${rules ? 'REGOLE DEL COACH PER IL REPORT (rispettale sempre):\n' + String(rules).slice(0, 1500) + '\n' : ''}
CLIENTI (chiavi anonime, dati delle ultime 24-36 ore confrontati con le loro 2 settimane precedenti):
${JSON.stringify(ds.map(d => ({ key: d.key, segnali: d.flags.map(f => f.text), positivi: d.pos, dati: d.facts, note_allenamenti: d.notes, checkin: d.answers, calendario_oggi: d.cal ? { impegni: d.cal.busy, tutto_il_giorno: d.cal.allDay, conflitti_col_piano: d.cal.items.map(i => i.title + ': ' + i.text) } : undefined })))}

FORMATO JSON:
{"sintesi":"2-3 frasi sul quadro generale di oggi","clienti":[{"key":"c1","considerazioni":"2-3 frasi su cosa vedi nei dati e perché","oggi":[{"titolo":"breve","testo":"messaggio al cliente"}],"coach":["proposta per il coach"]}]}
Metti in "clienti" tutti i clienti dell'elenco, nello stesso ordine.`;
  return { system, user };
}
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
export function validateAI(j, keys) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.clienti)) return null;
  const K = new Set(keys); const out = [];
  j.clienti.forEach(c => { if (!c || !K.has(String(c.key))) return; if (out.find(x => x.key === c.key)) return;
    out.push({ key: String(c.key), considerazioni: clip(c.considerazioni, 600), oggi: (Array.isArray(c.oggi) ? c.oggi : []).filter(o => o && (o.testo || o.text)).slice(0, 3).map(o => ({ titolo: clip(o.titolo || o.title, 80) || 'Per oggi', testo: clip(o.testo || o.text, 320) })), coach: (Array.isArray(c.coach) ? c.coach : []).map(x => clip(typeof x === 'string' ? x : x && (x.testo || x.text), 300)).filter(Boolean).slice(0, 3) }); });
  if (!out.length) return null;
  return { sintesi: clip(j.sintesi, 600), clienti: out };
}
// regole fisse controllate dal codice anche sui testi dell'AI: niente dosi o grammature nuove, niente integratori nuovi nei messaggi al cliente
const BAD = /\b\d+\s?(mg|mcg|µg|ui|iu)\b|aggiungi (un |l')?integrator|aumenta (le )?calorie|riduci (le )?calorie|salta (la |il )?(colazione|pranzo|cena)/i;
// orari dei pasti credibili (Tiziano 16/12: l'AI aveva scritto «anticipa la cena alle 09:40»): se un testo nomina un pasto
// con un orario fuori dalla sua fascia, il testo non parte
const MEALWIN = [[/\bcolazion\w*/i, 300, 690], [/\bpranz\w*/i, 660, 960], [/\bcen[ae]\b/i, 1020, 1410]];
export function mealTimeOk(t) {
  const s = String(t || '');
  for (const [re, a, b] of MEALWIN) {
    const g = new RegExp(re.source, 'gi'); let m;
    while ((m = g.exec(s))) {
      const near = s.slice(Math.max(0, m.index - 30), m.index + m[0].length + 40);
      const times = [...near.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g)].map(x => +x[1] * 60 + +x[2]);
      // il pasto è credibile se almeno un orario vicino sta nella sua fascia (es. «cena: 20:00 → 19:30»); se tutti ne sono fuori, no
      if (times.length && !times.some(x => x >= a && x <= b)) return false;
    }
  }
  return true;
}
export function safe(list) { return list.map(c => ({ ...c, oggi: c.oggi.filter(o => !BAD.test(o.testo) && mealTimeOk(o.titolo + ' ' + o.testo)) })); }

/* ---------- testo del report ---------- */
export function reportText({ today, sintesi, clienti, names, regular, stale, noData, total, ai, pending = true }) {
  const L = [`Report del giorno, ${dayLabel(today)}`, ''];
  if (sintesi) L.push(sintesi, '');
  L.push(`Ho guardato ${total} clienti: ${clienti.length} con qualcosa da segnalare.`, '');
  clienti.forEach((c, i) => {
    L.push(`${i + 1}. ${names[c.key] || c.key}`);
    if (c.considerazioni) L.push('Cosa vedo: ' + c.considerazioni);
    if (c.oggi.length) { L.push('Da mandare oggi:'); c.oggi.forEach(o => L.push(`• ${o.titolo}: ${o.testo}`)); }
    if (c.coach.length) { L.push('Da valutare tu:'); c.coach.forEach(x => L.push('• ' + x)); }
    L.push('');
  });
  if (regular.length) L.push('Tutto regolare: ' + regular.join(', ') + '.');
  if (stale.length) L.push('Dati dei dispositivi fermi da 3 giorni o più: ' + stale.join(', ') + '.');
  if (noData) L.push(`Senza dati dei dispositivi: ${noData} ${noData === 1 ? 'cliente' : 'clienti'}.`);
  if (!ai) L.push('', 'Oggi l\'AI non ha risposto: le proposte sono quelle a regole fisse dell\'app.');
  const n = clienti.filter(c => c.oggi.length).length;
  if (pending) L.push('', n ? `Rispondi "sì" e mando le indicazioni di oggi a ${n} ${n === 1 ? 'cliente' : 'clienti'}: le trovano in Oggi con una notifica. Se vuoi cambiare qualcosa scrivimelo, per esempio "a ${names[(clienti.find(c => c.oggi.length) || {}).key] || 'Mario'} non mandare niente" o "per tutti tono più leggero".` : 'Oggi non c\'è niente da mandare ai clienti: le cose da valutare sono qui sopra.');
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
