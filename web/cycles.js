/* Periodizzazione: macrocicli → mesocicli → microcicli (1 microciclo = 1 settimana = la sequenza degli allenamenti ripetuta).
   - Libreria di strutture standard (letteratura) modificabili e salvabili (workout_templates kind 'program' con data.cyc, non compaiono tra i modelli normali).
   - Applica a un cliente: crea gli allenamenti di ogni mesociclo (workouts, colonna cycle jsonb con macro/meso/microcicli) con serie, ripetizioni, %1RM, RPE e scarichi per ogni microciclo.
   - Vista del programma a tendine (macro › meso › micro › allenamenti) per coach e cliente; importa modello / allenamento / esercizio; riquadro nella mappa strategica.
   window.CYC: lib, tree, importItems, mapCard. Usato da train.js. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._c); t._c = setTimeout(() => t.hidden = true, 3800); } };
  const r05 = x => Math.round(x * 2) / 2;
  const clone = x => JSON.parse(JSON.stringify(x));
  const nextMonday = () => window.PROG ? PROG.nextMonday() : new Date().toISOString().slice(0, 10);
  const addD = (s, d) => { const x = new Date(s + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
  const fD = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '';
  const today = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };

  /* ---------- fasi (colori e nomi) ---------- */
  const PH = {
    acc: ['Accumulo', '#2f80ed'], int: ['Intensificazione', '#7b3fe4'], real: ['Realizzazione', '#d9480f'], ipe: ['Ipertrofia', '#1c7ed6'], for: ['Forza', '#6741d9'],
    pot: ['Potenza', '#e8590c'], res: ['Resistenza muscolare', '#0ca678'], taper: ['Picco / tapering', '#c2255c'], del: ['Scarico', '#868e96'], trans: ['Transizione', '#adb5bd'],
    dup: ['Ondulata giornaliera', '#1098ad'], wup: ['Ondulata settimanale', '#3b5bdb'], conj: ['Coniugata', '#5f3dc4'], base: ['Base / tecnica', '#37b24d']
  };
  const phN = k => (PH[k] || [k || 'Mesociclo'])[0], phC = k => (PH[k] || [0, '#2f80ed'])[1];

  /* ---------- microcicli: m(serie, rip, %1RM, RPE, nota) ---------- */
  const m = (sets, reps, pct, rpe, note) => ({ sets, reps: String(reps), pct, rpe, note: note || '' });
  const dl = (sets, reps, pct, rpe, note) => ({ ...m(sets, reps, pct, rpe, note || 'Scarico: volume −40/50%, intensità più bassa'), deload: true });
  const days = (base, D) => ({ ...base, days: D });

  /* ---------- mesocicli standard ---------- */
  const MESO = {
    acc: { name: 'Accumulo', phase: 'acc', goal: 'Volume alto, intensità moderata (65-75% 1RM): capacità di lavoro e ipertrofia.', micro: [m(4, '10', 65, 7), m(4, '10', 67.5, 7.5), m(5, '8-10', 70, 8), dl(3, '8', 60, 6)] },
    int: { name: 'Intensificazione', phase: 'int', goal: 'Meno volume, carichi più alti (75-85% 1RM): trasforma il lavoro di accumulo in forza.', micro: [m(4, '6', 77.5, 8), m(4, '5', 80, 8), m(5, '4', 82.5, 8.5), dl(3, '4', 70, 6)] },
    real: { name: 'Realizzazione', phase: 'real', goal: 'Volume basso, intensità massima (85-95% 1RM): esprimere la forza, test o gara a fine blocco.', micro: [m(4, '3', 85, 8.5), m(3, '2', 90, 9), m(2, '1', 92.5, 9, 'Test del massimale o gara')] },
    ipe: { name: 'Ipertrofia', phase: 'ipe', goal: '3-5 serie da 8-12 ripetizioni al 65-75% 1RM, recuperi 60-90 s.', micro: [m(3, '12', 65, 7), m(4, '10', 70, 7.5), m(4, '10', 72.5, 8), dl(2, '10', 62.5, 6)] },
    for: { name: 'Forza', phase: 'for', goal: '3-5 serie da 3-6 ripetizioni all\'80-87% 1RM, recuperi 2-4 min.', micro: [m(5, '5', 80, 8), m(5, '5', 82.5, 8), m(5, '4', 85, 8.5), dl(3, '3', 70, 6)] },
    pot: { name: 'Potenza', phase: 'pot', goal: 'Serie brevi alla massima velocità (30-70% 1RM nei balistici, 75-85% nei fondamentali), recuperi completi.', micro: [m(5, '3', 60, 6, 'Ogni ripetizione alla massima velocità'), m(6, '2', 70, 7, 'Massima velocità'), m(5, '2', 75, 7, 'Massima velocità')] },
    res: { name: 'Resistenza muscolare', phase: 'res', goal: '2-3 serie da 15-20 ripetizioni al 50-65% 1RM, recuperi brevi (30-60 s).', micro: [m(2, '15', 60, 7), m(3, '15', 60, 7.5), m(3, '20', 55, 8), dl(2, '15', 50, 6)] },
    taper: { name: 'Picco / tapering', phase: 'taper', goal: 'Volume giù del 40-60% mantenendo l\'intensità, per 1-2 settimane prima di test o gara.', micro: [m(3, '2', 90, 8, 'Volume −40%'), m(2, '1', 92.5, 8, 'Volume −60%, test o gara a fine microciclo')] },
    del: { name: 'Scarico', phase: 'del', goal: 'Una settimana a volume −40/50% e intensità più bassa per smaltire la fatica.', micro: [dl(2, '6', 65, 6)] },
    trans: { name: 'Transizione', phase: 'trans', goal: 'Recupero attivo tra due macrocicli: carichi leggeri, attività varia.', micro: [m(2, '12', 50, 5, 'Recupero attivo'), m(2, '12', 50, 5, 'Recupero attivo')] },
    dup: { name: 'Ondulata giornaliera (DUP)', phase: 'dup', goal: 'Ogni allenamento della settimana ha un obiettivo diverso: ipertrofia, potenza, forza. L\'intensità sale di microciclo in microciclo.', micro: [
      days(m(4, '10', 70, 7), [m(4, '10', 70, 7, 'Ipertrofia'), m(5, '3', 60, 6, 'Potenza: massima velocità'), m(5, '5', 80, 8, 'Forza')]),
      days(m(4, '10', 72.5, 7.5), [m(4, '10', 72.5, 7.5, 'Ipertrofia'), m(5, '3', 62.5, 6, 'Potenza: massima velocità'), m(5, '5', 82.5, 8, 'Forza')]),
      days(m(4, '8', 75, 8), [m(4, '8', 75, 8, 'Ipertrofia'), m(6, '2', 65, 6.5, 'Potenza: massima velocità'), m(5, '4', 85, 8.5, 'Forza')]),
      dl(3, '6', 65, 6)] },
    wup: { name: 'Ondulata settimanale (WUP)', phase: 'wup', goal: 'L\'obiettivo cambia di settimana in settimana: 12, 8, 5 ripetizioni, poi scarico.', micro: [m(3, '12', 67.5, 7.5), m(4, '8', 75, 8), m(5, '5', 82.5, 8.5), dl(3, '8', 62.5, 6)] },
    conj: { name: 'Coniugata (sforzo massimo + dinamico)', phase: 'conj', goal: 'Nella stessa settimana: un allenamento a sforzo massimo (1-3 RM) e uno a sforzo dinamico (velocità al 50-60%), con onde di 3 settimane.', micro: [
      days(m(1, '3', 90, 9), [m(1, '3', 90, 9, 'Sforzo massimo: sali fino a 3RM'), m(10, '2', 50, 6, 'Sforzo dinamico: massima velocità'), m(4, '10', 65, 8, 'Sforzo ripetuto')]),
      days(m(1, '2', 92.5, 9), [m(1, '2', 92.5, 9, 'Sforzo massimo: sali fino a 2RM'), m(10, '2', 55, 6, 'Sforzo dinamico: massima velocità'), m(4, '10', 65, 8, 'Sforzo ripetuto')]),
      days(m(1, '1', 95, 9.5), [m(1, '1', 95, 9.5, 'Sforzo massimo: sali fino a 1RM'), m(8, '2', 60, 6.5, 'Sforzo dinamico: massima velocità'), m(4, '8', 67.5, 8, 'Sforzo ripetuto')])] },
    vol: { name: 'Volume progressivo + scarico', phase: 'ipe', goal: 'Una serie in più per esercizio a ogni microciclo, RPE da 7 a 9, poi scarico.', micro: [m(3, '8-12', 70, 7), m(4, '8-12', 70, 7.5), m(5, '8-12', 70, 8), m(6, '8-12', 70, 9), dl(3, '8-12', 65, 6)] },
    base: { name: 'Base / tecnica (principiante)', phase: 'base', goal: 'Carico che sale poco a ogni microciclo, tecnica prima di tutto, RPE 6-8.', micro: [m(3, '10', 60, 6), m(3, '10', 62.5, 6.5), m(3, '10', 65, 7), m(3, '8', 67.5, 7), m(3, '8', 70, 7.5), dl(2, '8', 60, 6)] }
  };
  const MS = k => clone(MESO[k]);
  const ME = (k, over) => Object.assign(MS(k), over || {});

  /* ---------- strutture: macrocicli, mesocicli, microcicli ---------- */
  const LIB = [
    { id: 'blocchi', kind: 'macro', name: 'A blocchi: accumulo, intensificazione, realizzazione', ref: 'Issurin 2008 (periodizzazione a blocchi)', desc: 'Tre blocchi concentrati, ognuno con un obiettivo; gli effetti del blocco prima si sommano al successivo. Adatto a forza e preparazione a test o gare.', mesos: [MS('acc'), MS('int'), MS('real')] },
    { id: 'lineare', kind: 'macro', name: 'Lineare classica', ref: 'Matveyev; modello di Stone e O\'Bryant', desc: 'Il volume scende e l\'intensità sale di mesociclo in mesociclo: ipertrofia, forza, potenza, picco.', mesos: [MS('ipe'), MS('for'), MS('pot'), MS('taper')] },
    { id: 'inversa', kind: 'macro', name: 'Lineare inversa', ref: 'Prestes et al. 2009', desc: 'Dall\'intensità al volume: forza, ipertrofia, resistenza muscolare. Utile quando l\'obiettivo finale è volume o resistenza.', mesos: [MS('for'), MS('ipe'), MS('res')] },
    { id: 'dup', kind: 'macro', name: 'Ondulata giornaliera (DUP)', ref: 'Rhea et al. 2002; Zourdos et al. 2016', desc: 'In ogni settimana gli allenamenti alternano ipertrofia, potenza e forza. Tre mesocicli con intensità che sale.', mesos: [MS('dup'), ME('dup', { name: 'Ondulata giornaliera 2' }), ME('dup', { name: 'Ondulata giornaliera 3' })] },
    { id: 'wup', kind: 'macro', name: 'Ondulata settimanale (WUP)', ref: 'Rhea et al. 2002', desc: 'Ogni settimana ha un suo obiettivo (12, 8, 5 ripetizioni), il ciclo si ripete tre volte.', mesos: [MS('wup'), ME('wup', { name: 'Ondulata settimanale 2' }), ME('wup', { name: 'Ondulata settimanale 3' })] },
    { id: 'coniugata', kind: 'macro', name: 'Coniugata (sforzo massimo + dinamico)', ref: 'Metodo coniugato (Westside, Simmons). Metodo pratico, poche prove controllate', desc: 'Sforzo massimo e sforzo dinamico nella stessa settimana, onde di 3 settimane con scarico finale.', mesos: [MS('conj'), MS('conj'), MS('conj'), MS('del')] },
    { id: 'gara', kind: 'macro', name: 'Preparazione a test o gara (blocchi + tapering)', ref: 'Issurin 2008; Bosquet et al. 2007 (tapering)', desc: 'Accumulo, intensificazione, realizzazione e 2 settimane di tapering con volume ridotto del 40-60%.', mesos: [MS('acc'), MS('int'), ME('real', { micro: MESO.real.micro.slice(0, 2) }), MS('taper')] },
    { id: 'ipertrofia', kind: 'macro', name: 'Ipertrofia a volume progressivo', ref: 'Linee guida sul volume (NSCA, Haff e Triplett 2016)', desc: 'Tre mesocicli con una serie in più a ogni microciclo e scarico alla fine di ognuno.', mesos: [MS('vol'), ME('vol', { name: 'Volume progressivo 2' }), ME('vol', { name: 'Volume progressivo 3' })] },
    { id: 'principiante', kind: 'macro', name: 'Principiante: lineare semplice', ref: 'NSCA, Haff e Triplett 2016', desc: 'Due mesocicli di base con il carico che sale piano e scarico alla fine. Poi si passa a un modello a blocchi o ondulato.', mesos: [MS('base'), ME('base', { name: 'Base / tecnica 2', micro: MESO.base.micro.map(x => ({ ...x, pct: x.pct + 5 })) })] },
    ...['acc', 'int', 'real', 'ipe', 'for', 'pot', 'res', 'dup', 'wup', 'conj', 'vol', 'base', 'taper', 'del', 'trans'].map(k => ({ id: 'm-' + k, kind: 'meso', name: MESO[k].name, ref: k === 'taper' ? 'Bosquet et al. 2007' : k === 'dup' ? 'Rhea et al. 2002; Zourdos et al. 2016' : k === 'conj' ? 'Metodo coniugato (Westside)' : 'NSCA, Haff e Triplett 2016', desc: MESO[k].goal, mesos: [MS(k)] })),
    { id: 'u-31', kind: 'micro', name: 'Carico 3:1 (tre microcicli a salire + uno di scarico)', ref: 'NSCA', desc: 'Lo schema più usato: 3 settimane di carico crescente, 1 di scarico.', mesos: [{ name: 'Carico 3:1', phase: 'acc', goal: '3 settimane crescenti + 1 di scarico.', micro: [m(4, '8', 70, 7), m(4, '8', 72.5, 7.5), m(4, '8', 75, 8.5), dl(3, '8', 65, 6)] }] },
    { id: 'u-21', kind: 'micro', name: 'Carico 2:1', ref: 'NSCA', desc: '2 settimane di carico, 1 di scarico: per chi recupera meno (età, stress, sonno scarso).', mesos: [{ name: 'Carico 2:1', phase: 'acc', goal: '2 settimane crescenti + 1 di scarico.', micro: [m(4, '8', 70, 7.5), m(4, '8', 72.5, 8.5), dl(3, '8', 65, 6)] }] },
    { id: 'u-carico', kind: 'micro', name: 'Microciclo di carico', ref: 'NSCA', desc: 'Una settimana di lavoro normale.', mesos: [{ name: 'Carico', phase: 'acc', goal: '', micro: [m(4, '8', 72.5, 8)] }] },
    { id: 'u-urto', kind: 'micro', name: 'Microciclo d\'urto (sovraccarico funzionale)', ref: 'NSCA', desc: 'Una settimana di volume più alto del solito, da far seguire sempre da uno scarico.', mesos: [{ name: 'Urto', phase: 'acc', goal: '', micro: [m(6, '8', 72.5, 9, 'Volume alto: segue scarico'), dl(3, '8', 62.5, 6)] }] },
    { id: 'u-scarico', kind: 'micro', name: 'Microciclo di scarico', ref: 'NSCA', desc: 'Volume −40/50%, intensità più bassa.', mesos: [{ name: 'Scarico', phase: 'del', goal: '', micro: [dl(2, '6', 65, 6)] }] },
    { id: 'u-taper', kind: 'micro', name: 'Microciclo di tapering', ref: 'Bosquet et al. 2007', desc: 'Volume −50%, intensità mantenuta, prima di test o gara.', mesos: [{ name: 'Tapering', phase: 'taper', goal: '', micro: [m(2, '2', 90, 8, 'Volume −50%')] }] },
    { id: 'u-dup', kind: 'micro', name: 'Microciclo DUP (ipertrofia, potenza, forza)', ref: 'Rhea et al. 2002', desc: 'Tre allenamenti con tre obiettivi diversi nella stessa settimana.', mesos: [{ name: 'DUP', phase: 'dup', goal: '', micro: [MESO.dup.micro[0]] }] },
    { id: 'u-conj', kind: 'micro', name: 'Microciclo coniugato (sforzo massimo, dinamico, ripetuto)', ref: 'Metodo coniugato (Westside)', desc: 'Sforzo massimo, dinamico e ripetuto nella stessa settimana.', mesos: [{ name: 'Coniugato', phase: 'conj', goal: '', micro: [MESO.conj.micro[0]] }] }
  ];
  const KIND = { macro: 'Macrociclo', meso: 'Mesociclo', micro: 'Microciclo' };
  const totW = s => (s.mesos || []).reduce((a, x) => a + (x.micro || []).length, 0);

  /* ---------- calcolo delle settimane di un esercizio dentro un mesociclo ---------- */
  // % stimata del massimale per n ripetizioni (Epley): serve a riscalare il carico che il cliente usa già
  const pctFor = reps => { const r = parseInt(String(reps).split(/[-–]/).pop()) || 10; return 100 / (1 + r / 30); };
  function itemWeeks(it, meso, j, main) {
    const L0 = parseFloat(String(it.load ?? '').replace(',', '.')), ref = pctFor(it.reps);
    return (meso.micro || []).map(mc => {
      const d = mc.days && mc.days.length ? mc.days[j % mc.days.length] : mc;
      if (main) return { sets: +d.sets || +it.sets || 3, reps: String(d.reps || it.reps || '10'), pct: d.pct ?? '', rpe: d.rpe ?? '', load: Number.isFinite(L0) && d.pct ? r05(L0 * d.pct / ref) : (Number.isFinite(L0) ? L0 : ''), rest: it.rest ?? '', deload: !!mc.deload, note: d.note || '', cy: true };
      const s0 = Math.max(1, parseInt(it.sets) || 3);
      return { sets: mc.deload ? Math.max(1, Math.round(s0 * 0.6)) : s0, reps: String(it.reps || '10'), pct: '', rpe: mc.deload ? 6 : (d.rpe ? Math.max(6, d.rpe - 1) : (it.rpe ?? '')), load: Number.isFinite(L0) ? (mc.deload ? r05(L0 * 0.9) : L0) : '', rest: it.rest ?? '', deload: !!mc.deload, note: mc.deload ? 'Scarico' : '', cy: true };
    });
  }
  function itemsFor(items, meso, j, nMain) {
    return clone(items || []).map((it, k) => { const main = nMain === 0 || k < nMain; const wk = itemWeeks(it, meso, j, main); const f = wk[0] || {};
      const pm = Array.isArray(it.pm) ? it.pm.slice() : ['load', 'rpe']; if (main && f.pct !== '' && !pm.includes('pct')) pm.push('pct'); if (!pm.includes('rpe')) pm.push('rpe');
      return { ...it, sets: f.sets, reps: f.reps, load: f.load, rpe: f.rpe, pct: f.pct, pm, prog: '', weeks: wk, note: it.note || '' }; });
  }
  const cycMeta = (S, mi, macroId, j) => ({ macro: { id: macroId, name: S.name, n: S.mesos.length }, meso: { i: mi, name: S.mesos[mi].name, phase: S.mesos[mi].phase, goal: S.mesos[mi].goal || '' }, micro: S.mesos[mi].micro.map(x => ({ deload: !!x.deload, note: x.note || '', days: x.days ? x.days.map(d => d.note || '') : null })), tab: S.mesos[mi].micro, ses: j });

  /* ---------- scrittura con ripiego se la colonna cycle non esiste ancora (SQL step 30) ---------- */
  let noCol = false;
  async function insertW(rows) {
    const { sb } = dc(); if (noCol) rows = rows.map(r => { const x = { ...r }; delete x.cycle; return x; });
    let r = await sb.from('workouts').insert(rows).select();
    if (r.error && /cycle/i.test(r.error.message || '')) { noCol = true; r = await sb.from('workouts').insert(rows.map(x => { const y = { ...x }; delete y.cycle; return y; })).select(); }
    if (r.error) throw r.error; return r.data || [];
  }

  /* ---------- finestre ---------- */
  function ov(html, cls) { const o = document.createElement('div'); o.className = 'tr-ov'; o.innerHTML = `<div class="tr-bx ${cls || ''}">${html}</div>`; document.body.appendChild(o); o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-cx]')) o.remove(); }); return o; }

  const css = document.createElement('style');
  css.textContent = `.cyBar{display:flex;height:12px;border-radius:99px;overflow:hidden;gap:2px;margin:6px 0 2px}.cyBar i{display:block;height:100%}
.cyL{display:grid;gap:8px}.cyC{border:1px solid var(--line);border-radius:16px;padding:12px 14px;background:var(--bg);cursor:pointer;text-align:left;color:inherit;width:100%;font:inherit}.cyC:hover{border-color:var(--blu)}
.cyC b{display:block}.cyC small{display:block;color:var(--mut);font-size:12.5px}.cyK{display:inline-block;font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;margin-right:6px;background:var(--ice);color:var(--blu2,#1c5fd6)}
.cyF{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.cyF input{flex:1 1 100%;min-width:0}#imQ,#iiQ,#psQ,#pmQ{width:100%;box-sizing:border-box}
.cyM{border:1px solid var(--line);border-radius:16px;margin:8px 0;background:var(--bg);overflow:hidden}.cyM>summary{list-style:none;cursor:pointer;padding:10px 14px;display:flex;gap:10px;align-items:center}.cyM>summary::-webkit-details-marker{display:none}
.cyM>summary .g{flex:1;min-width:0}.cyM>summary b{display:block}.cyM>summary small{display:block;color:var(--mut);font-size:12.5px}.cyM>summary .ch{color:var(--mut);transition:transform .15s}.cyM[open]>summary .ch{transform:rotate(180deg)}
.cyM .in{padding:0 12px 12px}.cyDot{width:12px;height:12px;border-radius:50%;flex:none}
.cyT{width:100%;border-collapse:separate;border-spacing:0 4px;font-size:13.5px}.cyT th{font-size:11px;color:var(--mut);text-align:left;font-weight:700;padding:0 4px}.cyT td{padding:0 3px}.cyT input{min-height:34px;padding:4px 6px;font-size:14px;width:100%;min-width:54px;box-sizing:border-box;text-align:center}
.cyT tr.de input{background:#fff7e8}.cyT td.lab{font-weight:700;white-space:nowrap;text-align:left}.cyT tr.dy td.lab{font-weight:500;color:var(--mut);padding-left:14px}
.cyMi{border:1px solid var(--line);border-radius:14px;margin:6px 0;overflow:hidden}.cyMi>summary{list-style:none;cursor:pointer;padding:8px 12px;display:flex;gap:8px;align-items:center;font-weight:700}.cyMi>summary::-webkit-details-marker{display:none}.cyMi>summary small{font-weight:500;color:var(--mut)}.cyMi.now{border-color:var(--blu)}.cyMi.de>summary{background:#fff7e8}
.cyS{display:flex;gap:10px;align-items:flex-start;padding:8px 12px;border-top:1px solid var(--line);cursor:pointer;background:none;border-left:0;border-right:0;border-bottom:0;width:100%;text-align:left;font:inherit;color:inherit}.cyS:hover{background:var(--ice)}
.cyS .lt{width:30px;height:30px;border-radius:10px;background:var(--ice);display:grid;place-items:center;font-weight:900;flex:none;color:var(--blu2,#1c5fd6)}.cyS .g{flex:1;min-width:0}.cyS b{display:block}.cyS small{display:block;color:var(--mut);font-size:12.5px;line-height:1.45}
.cyFull{flex:0 0 auto;width:36px;height:36px;border-radius:50%;border:1.5px solid var(--blu,#1565c0);background:var(--bg,#fff);color:var(--blu,#1565c0);font-size:22px;font-weight:800;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0 0 2px 2px;margin-left:4px}.cyFull:hover{background:var(--blu,#1565c0);color:var(--tx-onacc,#fff)}
.cyNow{border:2px solid var(--blu,#1c5fd6)}.cyNow>summary b{font-size:18px}.cyHint{margin:2px 2px 8px;color:var(--mut);font-size:13px}.cyNs{align-items:center;padding:12px;border-radius:14px;border:1px solid var(--line);margin:8px 0;background:var(--bg)}.cyNs+.cyNs{border-top:1px solid var(--line)}.cyNs.nx{border:2px solid var(--blu,#1c5fd6);background:var(--ice)}.cyNs.ok .lt{background:#dff5e6;color:#1c7a3d}.cyGo{font-size:13px;font-weight:800;color:var(--blu2,#1c5fd6);white-space:nowrap;flex:none}.cyNs.ok .cyGo{color:#1c7a3d}.cyOth{margin-top:10px;border:1px solid var(--line);border-radius:14px;overflow:hidden}.cyOth>summary{list-style:none;cursor:pointer;padding:10px 12px;display:flex;gap:8px;align-items:center;font-weight:700}.cyOth>summary::-webkit-details-marker{display:none}.cyOth>summary small{font-weight:500;color:var(--mut)}.cyOth>.in{padding:0 4px 6px}.trMore{margin-top:16px}.trMore>summary{cursor:pointer;font-weight:700;font-size:16px;padding:6px 0}
.cyTag{font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--ice);color:var(--blu2,#1c5fd6);white-space:nowrap}.cyTag.now{background:var(--blu);color:var(--tx-onacc,#fff)}.cyTag.de{background:#fff1d6;color:var(--tx-warn,#8a5a00)}
.cyAct{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
.cyMap{margin-top:12px}.cyMap .tl{display:flex;gap:3px;margin:8px 0}.cyMap .ms{flex:1;min-width:0;border-radius:12px;padding:8px;color:var(--tx-onacc,#fff);font-size:12px;position:relative}.cyMap .ms b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cyMap .wk{display:flex;gap:2px;margin-top:6px}.cyMap .wk i{flex:1;height:8px;border-radius:3px;background:rgba(255,255,255,.55)}.cyMap .wk i.de{background:rgba(0,0,0,.28)}.cyMap .wk i.now{background:#fff;outline:2px solid #0b0d12}
/* elenco compatto del coach */
@media(max-width:640px){#trBody .tr-top{gap:6px}#trBody .tr-top #trC{flex:1 1 100%;max-width:100%!important}#trBody .tr-top .grow:empty{display:none}#trBody #trWM,#trBody #trWA,#trBody #trWN{flex:0 1 auto;min-height:38px;padding:5px 8px;font-size:12px;gap:4px;letter-spacing:-.1px}}
.cyC1{margin:5px 0;border-radius:14px}.cyC1>summary{padding:7px 10px;gap:10px;min-height:46px}.cyC1>summary b{font-size:15px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cyC1>summary small{font-size:12px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cyC1>summary small i{font-style:normal;font-weight:800}.cyC1>summary small.sch{white-space:normal}.cyC1>summary i.bz{color:var(--tx-warn,#8a5a00)}.cyC1>summary i.ap,.cyC1>summary i.ic{color:var(--blu2,#1c5fd6)}.cyC1.cur{border-color:var(--blu)}
.cyF1{flex:none;min-width:36px;height:30px;padding:0 6px;border-radius:10px;background:var(--ice);color:var(--blu2,#1c5fd6);display:grid;place-items:center;font-weight:900;font-size:13.5px}.cyF1.no{color:var(--mut)}
.cyFn{padding:2px 2px 6px}.cyFn b{display:block;font-size:14px;line-height:1.35}.cyFn small{display:block;color:var(--mut);font-size:12.5px}
.cyC1 .cyMi{margin:4px 0}.cyC1 .cyMi>summary{padding:5px 10px;min-height:40px;font-size:14px;flex-wrap:nowrap;white-space:nowrap}.cyC1 .cyMi>summary>svg{display:none}.cyC1 .cyMi>summary{gap:5px}.cyC1 .cyMi>summary .cyTag{order:2;padding:2px 7px}.cyC1 .cyMi>summary>.asI{order:3;margin:0;width:26px;height:26px;flex:none}.cyC1 .cyMi>summary>.cyFull{order:4;margin:0}
.cyC1>summary{position:relative}.cyC1>summary .g{padding-right:26px}.cyC1>summary .g>b>.asI{position:absolute;right:76px;top:50%;margin:-13px 0 0!important;width:26px;height:26px}.cyC1 .cyMi>summary .cyTag{flex:none}.cyC1 .cyMi>summary small{min-width:0;overflow:hidden;text-overflow:ellipsis}.cyC1 .cyMi>summary .cyFull{width:32px;height:32px;font-size:19px}
#trTree .cyC1 .cySr{border-radius:0}.cySr{display:flex;flex-wrap:wrap;align-items:stretch;border-top:1px solid var(--line)}.cySr>.cyS{flex:1;width:auto;min-width:0;border-top:0;align-items:center}.cySx{flex:none;width:46px;border:0;background:none;color:var(--mut);font-size:16px;cursor:pointer;transition:transform .15s}.cySx[aria-expanded="true"]{transform:rotate(180deg)}.cySe{flex:1 1 100%;color:var(--mut);font-size:12.5px;line-height:1.45;padding:0 12px 10px 52px}.cySe[hidden]{display:none}
@media(max-width:640px){.cyT{font-size:12.5px}.cyT input{min-height:32px;padding:3px 4px;min-width:50px}}`;
  document.head.appendChild(css);

  const bar = S => `<div class="cyBar">${(S.mesos || []).map(x => `<i style="flex:${(x.micro || []).length};background:${phC(x.phase)}" title="${esc(x.name)}"></i>`).join('')}</div>`;

  /* ================== LIBRERIA (tab Periodizzazione) ================== */
  let MY = null, fk = 'macro', fq = '';
  async function loadMy() {
    const { sb, me } = dc(); if (!sb || !me) return [];
    const r = await sb.from('workout_templates').select('id,name,data').eq('pro_id', me.id).eq('kind', 'program');
    MY = (r.data || []).filter(t => t.data && t.data.cyc).map(t => ({ ...t.data.cyc, id: 'my' + t.id, tid: t.id, mine: true, name: t.name }));
    return MY;
  }
  async function lib(el, ctx) {
    if (MY === null) { el.innerHTML = '<p class="note">Carico le strutture…</p>'; try { await loadMy(); } catch (x) { MY = []; } }
    const all = [...(MY || []), ...LIB];
    const L = all.filter(s => (fk === 'mine' ? s.mine : s.kind === fk && !s.mine) && (!fq || (s.name + ' ' + s.desc + ' ' + (s.mesos || []).map(x => x.name).join(' ')).toLowerCase().includes(fq.toLowerCase())));
    el.innerHTML = `<p class="note">Strutture standard di periodizzazione: un <b>macrociclo</b> è fatto di 2-4 o più <b>mesocicli</b>, ogni mesociclo di 3-8 <b>microcicli</b> (di solito 4, 6 o 8). Un microciclo è una settimana: la sequenza degli allenamenti che si ripete. Scegli una struttura, ritocca i numeri e applicala a un cliente: l'app crea tutti gli allenamenti per tutto il periodo, poi li rifinisci.</p>
      <div class="cyF"><input type="search" id="cyQ" placeholder="Cerca: blocchi, ondulata, scarico, tapering…" value="${esc(fq)}">${[['macro', 'Macrocicli'], ['meso', 'Mesocicli'], ['micro', 'Microcicli'], ['mine', 'Le mie']].map(([k, l]) => `<button type="button" class="chip ${fk === k ? 'on' : ''}" data-fk="${k}">${l}</button>`).join('')}<button type="button" class="btn ghost" data-new>+ Struttura vuota</button></div>
      <div class="cyL">${L.map(s => `<button type="button" class="cyC" data-s="${s.id}"><span class="cyK">${KIND[s.kind] || 'Struttura'} · ${totW(s)} microcicli</span>${s.mine ? '<span class="cyK">mia</span>' : ''}<b>${esc(s.name)}</b><small>${esc(s.desc || '')}</small>${bar(s)}<small>${(s.mesos || []).map(x => esc(x.name) + ' (' + x.micro.length + ')').join(' → ')}${s.ref ? ' · Fonte: ' + esc(s.ref) : ''}</small></button>`).join('') || `<p class="note">${fk === 'mine' ? 'Non hai ancora salvato strutture tue: apri una struttura, cambiala e premi «Salva come mia».' : 'Nessuna struttura trovata.'}</p>`}</div>`;
    const q = el.querySelector('#cyQ'); q.oninput = () => { fq = q.value; const p = q.selectionStart; lib(el, ctx).then(() => { const n = el.querySelector('#cyQ'); n.focus(); n.setSelectionRange(p, p); }); };
    el.onclick = e => {
      const f = e.target.closest('[data-fk]'); if (f) { fk = f.dataset.fk; return lib(el, ctx); }
      if (e.target.closest('[data-new]')) return edit({ kind: 'macro', name: 'Nuovo macrociclo', desc: '', mesos: [MS('acc')] }, ctx, () => lib(el, ctx));
      const b = e.target.closest('[data-s]'); if (b) { const s = all.find(x => x.id === b.dataset.s); if (s) edit(clone(s), ctx, () => lib(el, ctx)); }
    };
  }

  /* ---------- editor di una struttura ---------- */
  function edit(S, ctx, after) {
    const o = ov('', 'cyEd'), bx = o.querySelector('.tr-bx');
    const open = new Set([0]);
    const cell = (mi, k, d, f, w) => `<td><input data-c="${mi}|${k}|${d}|${f}" value="${esc((d < 0 ? S.mesos[mi].micro[k] : S.mesos[mi].micro[k].days[d])[f] ?? '')}"${w ? ` style="min-width:${w}px"` : ''} ${f === 'note' ? '' : 'inputmode="decimal"'}></td>`;
    const draw = () => {
      bx.innerHTML = `<h2>${esc(KIND[S.kind] || 'Struttura')}: <span contenteditable="true" id="cyN" style="outline:none;border-bottom:1px dashed var(--line)">${esc(S.name)}</span></h2>
        ${S.desc ? `<p class="note">${esc(S.desc)}</p>` : ''}${S.ref ? `<p class="note">Fonte: ${esc(S.ref)}. Numeri di partenza modificabili: adattali alla persona.</p>` : ''}
        ${bar(S)}<p class="note">${S.mesos.length} ${S.mesos.length === 1 ? 'mesociclo' : 'mesocicli'} · ${totW(S)} microcicli (settimane). Nelle caselle: serie, ripetizioni, % del massimale, RPE. Gli esercizi principali seguono questi numeri, i complementari tengono le loro ripetizioni e scaricano insieme.</p>
        ${S.mesos.map((x, mi) => `<details class="cyM" data-mi="${mi}" ${open.has(mi) ? 'open' : ''}><summary data-noic><span class="cyDot" style="background:${phC(x.phase)}"></span><span class="g"><b>${mi + 1}. ${esc(x.name)}</b><small>${x.micro.length} microcicli${x.micro.some(y => y.deload) ? ' · con scarico' : ''}${x.micro.some(y => y.days) ? ' · obiettivi diversi per allenamento' : ''}</small></span><span class="ch">▾</span></summary><div class="in">
          <div class="tr-row" style="display:flex;gap:6px;flex-wrap:wrap;align-items:end"><label style="flex:1;min-width:160px">Nome<input data-mn="${mi}" value="${esc(x.name)}"></label><label style="flex:0 1 200px">Fase<select data-mp="${mi}">${Object.keys(PH).map(k => `<option value="${k}" ${x.phase === k ? 'selected' : ''}>${PH[k][0]}</option>`).join('')}</select></label></div>
          ${x.goal ? `<p class="note">${esc(x.goal)}</p>` : ''}
          <div style="overflow-x:auto"><table class="cyT"><tr><th></th><th>Serie</th><th>Rip.</th><th>%1RM</th><th>RPE</th><th>Nota</th><th>Scarico</th></tr>
          ${x.micro.map((y, k) => `<tr class="${y.deload ? 'de' : ''}"><td class="lab">Micro ${k + 1}</td>${cell(mi, k, -1, 'sets')}${cell(mi, k, -1, 'reps', 56)}${cell(mi, k, -1, 'pct')}${cell(mi, k, -1, 'rpe')}${cell(mi, k, -1, 'note', 120)}<td style="text-align:center"><input type="checkbox" data-dl="${mi}|${k}" ${y.deload ? 'checked' : ''} style="width:20px;height:20px;min-height:0"></td></tr>
            ${(y.days || []).map((d, di) => `<tr class="dy"><td class="lab">all. ${String.fromCharCode(65 + di)}</td>${cell(mi, k, di, 'sets')}${cell(mi, k, di, 'reps', 56)}${cell(mi, k, di, 'pct')}${cell(mi, k, di, 'rpe')}${cell(mi, k, di, 'note', 120)}<td></td></tr>`).join('')}`).join('')}</table></div>
          <div class="cyAct"><button type="button" class="chip" data-ma="${mi}">+ microciclo</button><button type="button" class="chip" data-mr="${mi}" ${x.micro.length > 1 ? '' : 'disabled'}>− microciclo</button>${[4, 6, 8].map(n => `<button type="button" class="chip" data-mlen="${mi}|${n}">${n} microcicli</button>`).join('')}<button type="button" class="chip" data-mu="${mi}" ${mi ? '' : 'disabled'}>↑</button><button type="button" class="chip" data-md="${mi}" ${mi < S.mesos.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="chip" data-mx="${mi}" style="color:var(--tx-err,#c62828)" ${S.mesos.length > 1 ? '' : 'disabled'}>Togli mesociclo</button></div></div></details>`).join('')}
        <div class="cyAct"><button type="button" class="btn ghost" data-addm>+ Aggiungi un mesociclo dalla libreria</button></div>
        <div class="tr-ft"><button type="button" class="chip" data-save>${S.mine ? 'Salva modifiche' : 'Salva come mia'}</button>${S.mine ? '<button type="button" class="chip" data-del style="color:var(--tx-err,#c62828)">Elimina</button>' : ''}<span style="flex:1"></span><button type="button" class="chip" data-cx>Chiudi</button><button type="button" class="btn" data-apply>Applica a un cliente…</button></div>`;
    };
    const syncN = () => { const n = bx.querySelector('#cyN'); if (n) S.name = n.textContent.trim() || S.name; };
    draw();
    bx.addEventListener('change', e => {
      const t = e.target; syncN();
      if (t.dataset.c) { const [mi, k, d, f] = t.dataset.c.split('|'); const o2 = +d < 0 ? S.mesos[+mi].micro[+k] : S.mesos[+mi].micro[+k].days[+d]; const v = t.value.trim().replace(',', '.'); o2[f] = f === 'reps' || f === 'note' ? t.value.trim() : v === '' ? '' : +v; if (+d < 0 && o2.days && f !== 'note') o2.days.forEach(x => { if (f === 'pct' || f === 'rpe') { /* le giornate tengono i propri valori */ } }); return; }
      if (t.dataset.dl) { const [mi, k] = t.dataset.dl.split('|').map(Number); S.mesos[mi].micro[k].deload = t.checked; return draw(); }
      if (t.dataset.mn != null) { S.mesos[+t.dataset.mn].name = t.value.trim() || S.mesos[+t.dataset.mn].name; return; }
      if (t.dataset.mp != null) { S.mesos[+t.dataset.mp].phase = t.value; return draw(); }
    });
    bx.addEventListener('toggle', e => { const d = e.target.closest && e.target.closest('[data-mi]'); if (d) d.open ? open.add(+d.dataset.mi) : open.delete(+d.dataset.mi); }, true);
    bx.addEventListener('click', async e => {
      const t = e.target; const g = a => t.closest('[' + a + ']'); syncN();
      const resize = (mi, n) => { const L = S.mesos[mi].micro, de = L[L.length - 1] && L[L.length - 1].deload ? L.pop() : null, work = L.filter(y => !y.deload);
        while (L.length + (de ? 1 : 0) < n) { const last = clone(work[work.length - 1] || L[L.length - 1] || m(3, '10', 70, 7)); if (last.pct) last.pct = Math.min(95, +last.pct + 2.5); if (last.days) last.days.forEach(d => { if (d.pct) d.pct = Math.min(95, +d.pct + 2.5); }); L.push(last); work.push(last); }
        while (L.length + (de ? 1 : 0) > n && L.length > 1) L.pop(); if (de) L.push(de); };
      let b;
      if ((b = g('data-ma'))) { const mi = +b.dataset.ma; resize(mi, S.mesos[mi].micro.length + 1); open.add(mi); return draw(); }
      if ((b = g('data-mr'))) { const mi = +b.dataset.mr, L = S.mesos[mi].micro; if (L.length > 1) L.splice(L.length - (L[L.length - 1].deload && L.length > 2 ? 2 : 1), 1); return draw(); }
      if ((b = g('data-mlen'))) { const [mi, n] = b.dataset.mlen.split('|').map(Number); resize(mi, n); return draw(); }
      if ((b = g('data-mu'))) { const mi = +b.dataset.mu; [S.mesos[mi - 1], S.mesos[mi]] = [S.mesos[mi], S.mesos[mi - 1]]; open.clear(); open.add(mi - 1); return draw(); }
      if ((b = g('data-md'))) { const mi = +b.dataset.md; [S.mesos[mi + 1], S.mesos[mi]] = [S.mesos[mi], S.mesos[mi + 1]]; open.clear(); open.add(mi + 1); return draw(); }
      if ((b = g('data-mx'))) { S.mesos.splice(+b.dataset.mx, 1); open.clear(); return draw(); }
      if (g('data-addm')) { const k = await pickMeso(); if (k) { S.mesos.push(clone(k)); if (S.kind !== 'macro') S.kind = 'macro'; open.clear(); open.add(S.mesos.length - 1); draw(); } return; }
      if (g('data-save')) { const { sb, me } = dc(); const data = { cyc: { kind: S.kind, name: S.name, desc: S.desc || '', ref: S.ref || '', mesos: S.mesos } };
        try { if (S.mine) { const r = await sb.from('workout_templates').update({ name: S.name, data, updated_at: new Date().toISOString() }).eq('id', S.tid); if (r.error) throw r.error; }
          else { const r = await sb.from('workout_templates').insert({ pro_id: me.id, kind: 'program', name: S.name, folder: 'Periodizzazione', data }).select().single(); if (r.error) throw r.error; S.mine = true; S.tid = r.data.id; S.id = 'my' + r.data.id; }
          await loadMy(); toast('Struttura salvata tra «Le mie»'); draw(); after && after(); } catch (x) { toast('Non salvata: ' + (x.message || x)); } return; }
      if (g('data-del')) { const { sb } = dc(); const r = await sb.from('workout_templates').delete().eq('id', S.tid); if (r.error) return toast('Non eliminata: ' + r.error.message); await loadMy(); o.remove(); toast('Struttura eliminata'); after && after(); return; }
      if (g('data-apply')) return apply(S, { ...ctx, done: cid => { o.remove(); ctx.done && ctx.done(cid); } });
    });
  }
  function pickMeso() {
    return new Promise(res => { const L = [...(MY || []), ...LIB].flatMap(s => s.kind === 'macro' ? s.mesos.map((x, i) => ({ x, n: x.name, d: s.name + ' · mesociclo ' + (i + 1) })) : s.mesos.map(x => ({ x, n: s.name, d: KIND[s.kind] })));
      const o = ov(`<h2>Aggiungi un mesociclo</h2><input type="search" id="pmQ" placeholder="Cerca"><div class="cyL" id="pmL" style="margin-top:8px"></div><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-cx>Annulla</button></div>`);
      const paint = () => { const q = o.querySelector('#pmQ').value.toLowerCase(); o.querySelector('#pmL').innerHTML = L.map((y, i) => (!q || (y.n + ' ' + y.d).toLowerCase().includes(q)) ? `<button type="button" class="cyC" data-pm="${i}"><b>${esc(y.n)}</b><small>${esc(y.d)} · ${y.x.micro.length} microcicli</small></button>` : '').join(''); };
      paint(); o.querySelector('#pmQ').oninput = paint;
      o.addEventListener('click', e => { const b = e.target.closest('[data-pm]'); if (b) { o.remove(); res(L[+b.dataset.pm].x); } else if (!o.isConnected) res(null); });
      const mo = new MutationObserver(() => { if (!o.isConnected) { mo.disconnect(); res(null); } }); mo.observe(document.body, { childList: true });
    });
  }

  /* ---------- applica una struttura a un cliente ---------- */
  async function apply(S, ctx, preset) {
    const { sb, me } = dc(); ctx = ctx || {};
    let CL = ctx.CL; if (!CL) { const r = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'); CL = r.data || []; }
    const T = ((await sb.from('workout_templates').select('id,name,kind,data').eq('pro_id', me.id).order('name')).data || []).filter(t => !(t.data && t.data.cyc));
    const cid0 = preset || ctx.client || (CL[0] || {}).id || '';
    const o = ov(`<h2>Applica «${esc(S.name)}»</h2><p class="note">${S.mesos.length} ${S.mesos.length === 1 ? 'mesociclo' : 'mesocicli'}, ${totW(S)} settimane in tutto. L'app crea gli allenamenti di ogni mesociclo con i numeri di ogni microciclo; dopo li ritocchi uno per uno.</p>
      <label>Cliente<select id="apC">${CL.map(c => `<option value="${c.id}" ${c.id === cid0 ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label>
      <label>Data di inizio<input type="date" id="apD" value="${nextMonday()}"></label>
      <label>Allenamenti di ogni microciclo (la sequenza che si ripete)<select id="apS"><option value="cur">Gli allenamenti attuali del cliente</option>${T.map(t => `<option value="t${t.id}">Modello: ${esc(t.name)} (${t.kind === 'program' ? ((t.data || {}).workouts || []).length + ' allenamenti' : '1 allenamento'})</option>`).join('')}<option value="e2">2 allenamenti vuoti (A, B)</option><option value="e3">3 allenamenti vuoti (A, B, C)</option><option value="e4">4 allenamenti vuoti (A, B, C, D)</option></select></label>
      <label>Esercizi principali che seguono i numeri della struttura<select id="apM"><option value="2">I primi 2 di ogni allenamento (gli altri tengono le loro ripetizioni)</option><option value="1">Solo il primo</option><option value="3">I primi 3</option><option value="0">Tutti</option></select></label>
      <label style="display:flex;gap:9px;align-items:center;font-weight:600"><input type="checkbox" id="apA" checked style="width:20px;height:20px;min-height:0"> Archivia le schede attive del cliente (restano nello storico)</label>
      <label style="display:flex;gap:9px;align-items:center;font-weight:600"><input type="checkbox" id="apM2" checked style="width:20px;height:20px;min-height:0"> Avvisa il cliente in chat</label>
      <p class="note" id="apP"></p>
      <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-cx>Annulla</button><button type="button" class="btn" id="apOk">Crea gli allenamenti</button></div>`);
    const g = id => o.querySelector('#' + id);
    const sessions = async () => { const v = g('apS').value, cid = g('apC').value;
      if (v === 'cur') { const r = await sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle').eq('client_id', cid).eq('pro_id', me.id).or('archived.is.null,archived.eq.false').order('pos').order('created_at'); const L = r.data || []; const st = new Map(); L.forEach(w => { const k = w.name; if (!st.has(k)) st.set(k, w); }); return [...st.values()].map(w => ({ name: w.name, items: w.items || [], note: w.note || '' })); }
      if (v[0] === 'e') return [...Array(+v.slice(1)).keys()].map(i => ({ name: 'Allenamento ' + String.fromCharCode(65 + i), items: [], note: '' }));
      const t = T.find(x => 't' + x.id === v); if (!t) return []; return t.kind === 'program' ? ((t.data || {}).workouts || []).map(w => ({ name: w.name, items: w.items || [], note: (t.data || {}).note || '' })) : [{ name: t.name, items: (t.data || {}).items || [], note: '' }]; };
    const prev = async () => { const L = await sessions(); const end = addD(g('apD').value || nextMonday(), totW(S) * 7 - 1); g('apP').textContent = L.length ? `${L.length} allenamenti a settimana × ${S.mesos.length} mesocicli = ${L.length * S.mesos.length} schede, dal ${fD(g('apD').value)} al ${fD(end)}${L.some(x => !x.items.length) ? '. Gli allenamenti vuoti li riempi dopo con gli esercizi.' : '.'}` : 'Il cliente non ha allenamenti attivi: scegli un modello o degli allenamenti vuoti.'; };
    o.addEventListener('change', prev); prev();
    g('apOk').onclick = async () => {
      const cid = g('apC').value; if (!cid) return toast('Scegli un cliente'); const L = await sessions(); if (!L.length) return toast('Servono degli allenamenti da ripetere');
      const st = g('apD').value || nextMonday(), nMain = +g('apM').value, mid = 'mc' + Date.now().toString(36);
      g('apOk').disabled = true; g('apOk').textContent = 'Creo…';
      try {
        if (g('apA').checked) { const a = await sb.from('workouts').update({ archived: true }).eq('client_id', cid).eq('pro_id', me.id).or('archived.is.null,archived.eq.false'); if (a.error) throw a.error; }
        const rows = []; let off = 0;
        S.mesos.forEach((x, mi) => { L.forEach((s, j) => rows.push({ pro_id: me.id, client_id: cid, name: s.name.slice(0, 200), note: s.note || '', items: itemsFor(s.items, x, j, nMain), weeks: x.micro.length, start_date: addD(st, off * 7), pos: mi * 100 + j, cycle: cycMeta(S, mi, mid, j) })); off += x.micro.length; });
        await insertW(rows);
        if (g('apM2').checked) await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho preparato il programma «${S.name}»: ${S.mesos.length} ${S.mesos.length === 1 ? 'fase' : 'fasi'} (${S.mesos.map(x => x.name).join(', ')}), dal ${fD(st)}. Lo trovi in Allenamento, diviso in settimane.` });
        o.remove(); toast(`Creati ${rows.length} allenamenti per ${totW(S)} settimane${noCol ? ' (manca lo SQL step 30: fasi non salvate)' : ''}`);
        dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'workout' } })); ctx.done && ctx.done(cid);
      } catch (x) { g('apOk').disabled = false; g('apOk').textContent = 'Crea gli allenamenti'; toast('Non riuscito: ' + (x.message || x)); }
    };
  }

  /* ================== VISTA DEL PROGRAMMA A TENDINE ================== */
  // raggruppa le schede: macrociclo › mesociclo (stessa data di inizio e durata) › microcicli › allenamenti
  function groups(WK) {
    const PS = window.PSTATE, hid = w => !!(PS && PS.hidden(w)); // bozze e approvati da inviare: visibili al coach (il cliente non le riceve mai)
    const act = WK.filter(w => !w.archived || hid(w)), M = new Map();
    act.forEach(w => { const c = w.cycle || null, key = (w.start_date || '') + '|' + (w.weeks || 1) + '|' + (c && c.macro ? c.macro.id : '') + (hid(w) ? '|h' + String(c && c.prog || '').replace(/[|"<>&\s]+/g, '_') : ''); // bozze diverse con stessa data e durata: programmi distinti
      if (!M.has(key)) M.set(key, { key, start: w.start_date, weeks: Math.max(1, w.weeks || 1), cyc: c, W: [] }); M.get(key).W.push(w); });
    const mesos = [...M.values()].sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    mesos.forEach(g => g.W.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || String(a.created_at).localeCompare(String(b.created_at))));
    const out = []; mesos.forEach(g => { const id = g.cyc && g.cyc.macro ? g.cyc.macro.id : null; let mc = id && out.find(x => x.id === id); if (!mc) { mc = { id, name: id ? g.cyc.macro.name : null, mesos: [] }; out.push(mc); } mc.mesos.push(g); });
    return out;
  }
  const wkNow = g => g.start ? Math.floor((today() - new Date(g.start + 'T12:00:00')) / (7 * 864e5)) : 0;
  const fmtX = x => `${x.sets}×${esc(x.reps)}${x.pct !== '' && x.pct != null ? ' @' + esc(x.pct) + '%' : ''}${x.load !== '' && x.load != null ? ' ' + esc(x.load) + ' kg' : ''}${x.rpe !== '' && x.rpe != null ? ' RPE ' + esc(x.rpe) : ''}`;
  const microOf = (g, k) => { const c = g.cyc; const mc = c && c.micro && c.micro[k]; const de = mc ? mc.deload : g.W.some(w => (w.items || []).some(i => i.weeks && i.weeks[k] && i.weeks[k].deload)); return { de, note: mc && mc.note }; };

  // Bozze e Approvati (pstate.js): etichetta sul programma e azioni del coach
  const psTag = g => { const PS = window.PSTATE; if (!PS) return ''; const s = PS.wkState(g.W); const sc = (s === 'draft' || s === 'ok') && window.PLANSCHED ? PLANSCHED.forWorkouts(g.W.map(w => w.id)) : null; return s ? ' ' + PS.tag(s, PS.wkBy(g.W)) + (sc ? ' ' + PLANSCHED.tag(sc) : '') : ''; };
  function psBar(g, opts) {
    const PS = window.PSTATE; if (!PS || !opts.pro) return ''; const s = PS.wkState(g.W), k = esc(g.key);
    const ids = g.W.map(w => w.id), sc = window.PLANSCHED && (s === 'draft' || s === 'ok') ? PLANSCHED.forWorkouts(ids) : null; if (sc) PLANSCHED.sync(sc, ids); // invio programmato (plansched.js)
    const when = sc ? ` <b>Parte da solo ${esc(PLANSCHED.fmt(sc.send_at))}.</b>` : '', sb = window.PLANSCHED ? `<button type="button" class="chip" data-gps="${k}|sched">📅 ${sc ? 'Modifica o annulla invio' : 'Programma invio'}</button>` : '';
    if (s === 'draft') return `<div class="psAct"><p><b>Bozza</b> ${esc(PS.BY[PS.wkBy(g.W)] || '')}: il cliente non la vede e non riceve avvisi. Rivedila, poi approvala, inviala o programma l'invio.${when}</p><button type="button" class="chip" data-gps="${k}|ok">✓ Approva</button>${sb}<button type="button" class="btn" data-gps="${k}|send">Invia al cliente</button></div>`;
    if (s === 'ok') return `<div class="psAct ok"><p><b>Approvato</b>: il cliente lo vede solo quando lo invii.${when}</p><button type="button" class="chip" data-gps="${k}|draft">Rimetti in bozza</button>${sb}<button type="button" class="btn" data-gps="${k}|send">Invia al cliente</button></div>`;
    return '';
  }
  // un microciclo con le sue sedute (usato dall'albero e dalla scheda «Allenamento da svolgere» del cliente)
  /* r297al (Davide 24/12): le sedute si disegnano solo quando il microciclo è aperto. Un programma da 52 settimane con 5 sedute
     creava 260 sedute con tutti gli esercizi a ogni ridisegno e bloccava il telefono. */
  function microB(g, k, opts, st) {
  const sn = w => window.PNAME ? PNAME.sess(w, g.W) : w.name;
  return g.W.map((w, j) => { if (!gOn(g, w, k) || (g.off && !(w.items || []).length)) return ''; const lk = gLk(g, w, k); const its = (w.items || []).map(i => { const x = (w.weeks > 1 && i.weeks && i.weeks[lk]) || i; return `${esc(opts.exName(window.EXSWAP && w.weeks > 1 ? EXSWAP.at(i, lk) : i.ex))} ${fmtX(x)}${x.note && x.note !== 'Scarico' ? '<span class="cyN"> · ' + esc(x.note) + '</span>' : ''}`; }); const wu = window.WARM ? WARM.treeTxt(w, lk) : ''; if (wu) its.unshift(`<span class="wuT">${esc(wu)}</span>`);
      const n = (w.items || []).length;
      if (opts.compact) { const sk = 's' + g.key + '|' + k + '|' + w.id, so = !!st[sk]; // solo lettera e nome; ▾ mostra gli esercizi, il tocco sul nome apre la scheda
        return `<div class="cySr"><button type="button" class="cyS" data-ow="${w.id}" data-ok="${lk}"><span class="lt">${String.fromCharCode(65 + j)}</span><span class="g"><b>${esc(sn(w))}</b><small>${n ? n + (n === 1 ? ' esercizio' : ' esercizi') : 'Nessun esercizio ancora: tocca per aggiungerli'}</small></span></button>${its.length ? `<button type="button" class="cySx" data-sx="${esc(sk)}" aria-expanded="${so}" title="Mostra gli esercizi" aria-label="Mostra gli esercizi di ${esc(sn(w))}">▾</button><small class="cySe"${so ? '' : ' hidden'}>${its.join('<br>')}</small>` : ''}</div>`; }
      return `<button type="button" class="cyS" data-ow="${w.id}" data-ok="${lk}"><span class="lt">${String.fromCharCode(65 + j)}</span><span class="g"><b>${esc(sn(w))}</b><small>${its.length ? its.join('<br>') : 'Nessun esercizio ancora: tocca per aggiungerli'}</small></span></button>`; }).join('');
  }
  function microH(g, k, cur, n, opts, st) {
  const mi = microOf(g, k), now = cur && k === n, kKey = 'u' + g.key + k, kO = st[kKey] != null ? st[kKey] : g.weeks === 1 || (!opts.compact && (now || (!cur && k === 0)));
  const d0 = g.start ? addD(g.start, k * 7) : '';
  return `<details class="cyMi${now ? ' now' : ''}${mi.de ? ' de' : ''}" data-st="${esc(kKey)}" ${kO ? 'open' : ''}><summary>Microciclo ${k + 1}${d0 ? ` <small>${fD(d0)} – ${fD(addD(d0, 6))}</small>` : ''}<span style="flex:1"></span>${mi.de ? '<span class="cyTag de">scarico</span>' : ''}${now ? `<span class="cyTag now" title="questa settimana">${opts.compact ? 'in corso' : 'questa settimana'}</span>` : ''}${opts.full ? `<button type="button" class="cyFull" data-gfull="${esc(g.key)}" data-gk="${k}" title="Apri tutto il programma su questo microciclo" aria-label="Apri tutto il programma sul microciclo ${k + 1}">›</button>` : ''}</summary><div class="cyMb" data-mb="${esc(g.key)}|${k}">${kO || (!opts.compact && g.weeks * g.W.length <= 60) ? microB(g, k, opts, st) : ''}</div></details>`; // programmi corti del cliente: come prima, già pronti
  }

  /* ---------- vista semplice del cliente: solo l'allenamento da svolgere ---------- */
  // sceglie il programma attuale (in corso, se no il prossimo, se no l'ultimo); gli altri attivi vanno in «passati» o «in arrivo»
  /* r285 (Diego #34): l'importazione da Coach Plus salva ogni seduta con il suo periodo (dalla settimana X per N settimane), quindi
     lo stesso programma finiva spezzato in più gruppi e il cliente ne vedeva uno solo, a volte vuoto. Qui, solo per la vista del
     cliente e solo per le schede src 'coachplus', i pezzi con lo stesso nome tornano un programma unico: g.off = settimana in cui
     la seduta comincia, g.on(w, k) = la seduta c'è nella settimana k, g.lk(w, k) = la settimana vista dalla singola scheda. */
  const dGap = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const gOn = (g, w, k) => g.off ? k >= g.off[w.id] && k < g.off[w.id] + Math.max(1, w.weeks || 1) : !(window.MCP && !MCP.on(w, k));
  const gLk = (g, w, k) => g.off ? Math.min(Math.max(0, k - g.off[w.id]), Math.max(1, w.weeks || 1) - 1) : k;
  function joinCP(ms) {
    const M = new Map(), out = [];
    ms.forEach(g => {
      const w0 = g.W[0], i = String(w0.name || '').indexOf(' · '), p = i > 0 ? String(w0.name).slice(0, i).trim() : '';
      const ok = p && g.start && !(g.cyc && g.cyc.macro) && g.W.every(w => w.src === 'coachplus' && String(w.name || '').startsWith(p + ' · '));
      if (!ok) return out.push(g);
      if (M.has(p)) M.get(p).push(g); else { const L = [g]; M.set(p, L); out.push(L); }
    });
    return out.map(L => {
      if (!Array.isArray(L)) return L; if (L.length === 1) return L[0];
      const start = L.map(g => g.start).sort()[0], off = {}, W = L.flatMap(g => g.W);
      L.forEach(g => g.W.forEach(w => { off[w.id] = Math.floor(dGap(start, g.start) / 7); }));
      W.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || off[a.id] - off[b.id] || a.id - b.id);
      return { key: 'cp|' + L[0].key, start, weeks: Math.max(...W.map(w => off[w.id] + Math.max(1, w.weeks || 1))), cyc: L[0].cyc, W, off };
    });
  }
  function nowSplit(WK) {
    const ms = joinCP(groups(WK).flatMap(mc => mc.mesos)); if (!ms.length) return null;
    const n = g => wkNow(g);
    const cur = ms.find(g => n(g) >= 0 && n(g) < g.weeks) || ms.filter(g => n(g) < 0).sort((a, b) => (a.start || '').localeCompare(b.start || ''))[0] || ms[ms.length - 1];
    const past = ms.filter(g => g !== cur && n(g) >= g.weeks), next = ms.filter(g => g !== cur && !past.includes(g));
    const ids = L => new Set(L.flatMap(g => g.W.map(w => w.id)));
    const pi = ids(past), ni = ids(next);
    return { g: cur, past: WK.filter(w => pi.has(w.id)), next: WK.filter(w => ni.has(w.id)) };
  }
  /* opts: { exName(id), logs (workout_logs del cliente) } — i clic li gestisce bindTree ([data-ow]) */
  function nowCard(g, opts) {
    const st = tree.st || (tree.st = {}), n0 = wkNow(g), cur = n0 >= 0 && n0 < g.weeks, past = n0 >= g.weeks;
    const k = cur ? n0 : past ? g.weeks - 1 : 0, ph = g.cyc && g.cyc.meso ? g.cyc.meso : null;
    const d0 = g.start ? addD(g.start, k * 7) : '', d1 = d0 ? addD(d0, 6) : '';
    const sn = w => window.PNAME ? PNAME.sess(w, g.W) : w.name;
    /* r340 (Alessio 27/12): a programma concluso una seduta rifatta oggi risultava «da fare», perché contavano solo i giorni dell'ultima settimana prevista.
       Ora conta anche tutto quello registrato dopo la fine, con la data dell'ultima volta. Il giorno è quello di chi si allena, non quello di Londra. */
    const dl = l => { const x = new Date(l.done_at); return isNaN(x) ? '' : x.toLocaleDateString('sv-SE'); };
    // pezzi della stessa seduta importata da Coach Plus: «Upper 1», «Upper 1 (sett. 3)», «Upper 1 (sett. 4-6)»
    const sb0 = w => String(sn(w)).replace(/\s*\(sett\.[^)]*\)\s*$/i, '').replace(/\.$/, '').trim(), sib = w => g.off ? g.W.filter(x => sb0(x) === sb0(w)).map(x => x.id) : [w.id];
    const lastW = w => { const ids = past ? sib(w) : [w.id]; return (opts.logs || []).filter(l => ids.includes(l.workout_id) && l.done_at).map(dl).sort().pop() || ''; };
    const doneW = w => past ? !!lastW(w) && (!d0 || lastW(w) >= d0) : (opts.logs || []).some(l => l.workout_id === w.id && (!d0 || (dl(l) >= d0 && dl(l) <= d1)));
    const full = w => (w.items || []).length > 0, some = g.W.some(full);
    // programma Coach Plus concluso: si vedono tutte le sue sedute; i giorni senza esercizi («Libero») non sono allenamenti da fare
    // e di ogni seduta solo l'ultima versione (le altre restano in «Tutte le settimane del programma»)
    const end = w => g.off[w.id] + Math.max(1, w.weeks || 1), newest = w => !g.W.some(x => x !== w && full(x) && sb0(x) === sb0(w) && end(x) > end(w));
    const W = g.off ? g.W.filter(w => (past ? newest(w) : gOn(g, w, k)) && (full(w) || !some)) : g.W.filter(w => gOn(g, w, k));
    const nm = w => g.off && W.filter(x => sb0(x) === sb0(w)).length === 1 ? sb0(w) : sn(w);
    const nx = cur ? W.find(w => !doneW(w)) : (n0 < 0 ? W[0] : null);
    const ses = W.map(w => { const j = (g.off ? W : g.W).indexOf(w), ok = (cur || past) && doneW(w), lk = gLk(g, w, k), its = (w.items || []).map(i => opts.exName(window.EXSWAP && w.weeks > 1 ? EXSWAP.at(i, lk) : i.ex));
      return `<button type="button" class="cyS cyNs${ok ? ' ok' : ''}${w === nx ? ' nx' : ''}" data-ow="${w.id}" data-ok="${lk}"><span class="lt">${ok ? '✓' : String.fromCharCode(65 + j)}</span><span class="g"><b>${esc(nm(w))}</b><small>${past && lastW(w) ? 'Ultima volta ' + fD(lastW(w)) + ' · ' : ''}${its.length ? its.length + (its.length === 1 ? ' esercizio' : ' esercizi') + ' · ' + esc(its.slice(0, 3).join(', ')) + (its.length > 3 ? '…' : '') : 'Il coach sta preparando gli esercizi'}</small></span><span class="cyGo">${ok ? 'Fatto' : w === nx ? 'Da fare ›' : 'Apri ›'}</span></button>`; }).join('');
    const sub = cur ? `Settimana ${k + 1}${g.weeks > 1 ? ' di ' + g.weeks : ''}${d0 ? ' · ' + fD(d0) + ' – ' + fD(d1) : ''}` : n0 < 0 ? (g.start ? 'Inizia ' + fD(g.start) : 'Prossimo programma') : `Programma concluso${g.start ? ' il ' + fD(addD(g.start, g.weeks * 7 - 1)) : ''}: aspetta il prossimo dal coach`;
    const oth = g.weeks > 1 ? `<details class="cyOth" data-st="${esc('o' + g.key)}"${st['o' + g.key] ? ' open' : ''}><summary data-noic>📅 Tutte le settimane del programma <small>${g.weeks} settimane</small></summary><div class="in">${st['o' + g.key] ? [...Array(g.weeks).keys()].map(q => microH(g, q, cur, n0, opts, st)).join('') : '<p class="note" data-lazy>Apri per caricare le settimane.</p>'}</div></details>` : '';
    const oKey = 'm' + g.key, isO = st[oKey] !== false;
    return `<details class="cyM cyNow" data-st="${esc(oKey)}" data-now="1" ${isO ? 'open' : ''}><summary data-noic><span class="cyDot" style="background:${phC(ph && ph.phase)}"></span><span class="g"><b>${past ? 'Ultimo allenamento' : 'Allenamento da svolgere'}</b><small>${esc(sub)}</small></span>${cur ? '<span class="cyTag now">' + (W.length && W.every(doneW) ? 'settimana fatta' : 'in corso') + '</span>' : ''}<span class="ch">▾</span></summary><div class="in">
      <p class="cyHint">${cur || n0 < 0 ? 'Tocca l\'allenamento per vedere gli esercizi e segnare serie e carichi.' : 'Finché non arriva il prossimo programma puoi continuare con queste sedute: toccale per aprirle e registrarle.'}</p>${ses}${oth}</div></details>`;
  }
  /* opts: { pro, exName(id), open(w, k), add(g), imp(g, kind), sel, pstate(g, azione) } */
  /* opts.compact (coach): righe chiuse con numero (F1, F2…), tipo di programmazione e date; tutto il resto al tocco (r297al) */
  const fDy = d => { const x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + (x.getFullYear() !== new Date().getFullYear() ? ' ' + x.getFullYear() : ''); };
  const progN = g => { const PN = window.PNAME; if (!PN) return g.W[0].name || ''; const n = PN.wk(g.W, { def: false }); return !n || /^f(ase)?\s*\d+$/i.test(n) ? (g.W[0].name || n) : n; };
  // numero del programma: quello scritto nel nome (F9, Fase 2); se nel cliente non è scritto da nessuna parte, l'ordine per data di inizio
  function numbers(WK) {
    const PN = window.PNAME, M = new Map(); let any = false; if (!PN) return () => 0;
    WK.forEach(w => { const n = progN({ W: [w] }), k = n || String(w.start_date); if (PN.num(n)) any = true; const s = w.start_date || '9999'; if (!M.has(k) || s < M.get(k)) M.set(k, s); });
    const L = [...M].sort((a, b) => a[1].localeCompare(b[1])).map(x => x[0]);
    return g => { const n = progN(g), f = PN.num(n); return f || (any ? 0 : L.indexOf(n || String(g.start)) + 1); };
  }
  function mesoB(g, opts) {
    const st = tree.st || (tree.st = {}), n = wkNow(g), cur = n >= 0 && n < g.weeks, ph = g.cyc && g.cyc.meso ? g.cyc.meso : null, mc = g.cyc && g.cyc.macro;
    const micros = [...Array(g.weeks).keys()].map(k => microH(g, k, cur, n, opts, st)).join('');
    const info = opts.compact ? `<div class="cyFn"><b>${esc(mc && ph ? ph.name : progN(g))}</b><small>${ph && ph.name ? esc(ph.name) + ' · ' : ''}${g.weeks} ${g.weeks === 1 ? 'microciclo' : 'microcicli'} · ${g.W.length} ${g.W.length === 1 ? 'allenamento' : 'allenamenti'} a settimana${cur ? ` · settimana ${n + 1} di ${g.weeks}` : ''}</small>${opts.chip && !mc ? opts.chip(g) : ''}</div>` : '';
    const assigned = opts.pro && window.PLANSYNC ? PLANSYNC.wkAssignedHtml(g.W, opts.who, g.key) : '';
    return `${info}${assigned}${psBar(g, opts)}${ph && ph.goal ? `<p class="note">${esc(ph.goal)}</p>` : ''}${micros}
          ${opts.pro ? `<div class="cyAct">${opts.ren && !mc ? `<button type="button" class="chip" data-gren="${esc(g.key)}" title="Il nome generale del programma: vale per tutte le schede ed è il titolo che vede il cliente">✎ Nome del programma</button>` : ''}<button type="button" class="chip" data-gsend="${esc(g.key)}" title="Invia o assegna questo programma a uno o più altri clienti (con aggiornamento automatico)">👥 Invia a altri clienti</button><button type="button" class="chip" data-gadd="${esc(g.key)}">+ Allenamento</button><button type="button" class="chip" data-gimp="${esc(g.key)}|tpl">Importa un modello qui</button><button type="button" class="chip" data-gimp="${esc(g.key)}|wk">Importa un allenamento qui</button></div>` : ''}`;
  }
  function tree(WK, opts) {
    const G = groups(WK); if (!G.length) return '';
    const st = tree.st || (tree.st = {}), C = !!opts.compact, numOf = C && !opts.partial ? numbers(WK) : g => window.PNAME ? PNAME.num(progN(g)) : 0;
    const who = opts.who || '';
    return G.map(mc => {
      const totM = mc.mesos.reduce((a, g) => a + g.weeks, 0), s0 = mc.mesos[0].start, s1 = mc.mesos[mc.mesos.length - 1];
      const mesoH = mc.mesos.map((g, gi) => {
        const n = wkNow(g), cur = n >= 0 && n < g.weeks, past = n >= g.weeks, ph = g.cyc && g.cyc.meso ? g.cyc.meso : null;
        const PN = window.PNAME, pn = !mc.id && PN ? PN.wk(g.W, { def: false }) : '', sn = w => PN ? PN.sess(w, g.W) : w.name; // nome generale del programma (pname.js), sedute senza il prefisso
        const nm = mc.id ? (ph ? ph.name : 'Mesociclo ' + (gi + 1)) : (pn || (ph ? ph.name : (g.W.length === 1 ? g.W[0].name : (opts.pname && opts.pname(g)) || (PN ? PN.DEF.wk : 'Programma'))));
        const phSub = !mc.id && ph && ph.name && ph.name !== nm ? esc(ph.name) + ' · ' : '';
        const oKey = 'm' + g.key, isO = st[oKey] != null ? st[oKey] : !C && (cur || (!past && !mc.mesos.some(x => { const q = wkNow(x); return q >= 0 && q < x.weeks; }) && gi === 0) || mc.mesos.length === 1 && G.length === 1);
        const end = g.start ? addD(g.start, g.weeks * 7 - 1) : '';
        if (C) { const f = numOf(g), PS = window.PSTATE, sx = PS && opts.pro ? PS.wkState(g.W) : '', t = mc.id && ph ? ph.name : PN ? PN.short(progN(g), who) : nm;
          const ids = g.W.map(w => w.id), sc = window.PLANSCHED && (sx === 'draft' || sx === 'ok') ? PLANSCHED.forWorkouts(ids) : null; if (sc) PLANSCHED.sync(sc, ids); // la programmazione si vede e si aggiorna anche a riga chiusa
          const scT = sc ? ` · <i class="ap">📅 ${sc.status === 'failed' ? 'Invio da verificare' : 'Parte ' + esc(PLANSCHED.fmt(sc.send_at))}</i>` : '';
          return `<details class="cyM cyC1${cur ? ' cur' : ''}" data-st="${esc(oKey)}" ${isO ? 'open' : ''}><summary data-noic title="${esc(progN(g))}"><span class="cyF1${f ? '' : ' no'}">${f ? 'F' + f : '•'}</span><span class="g"><b>${esc(t)}</b><small${sc ? ' class="sch"' : ''}>${g.start ? fDy(g.start) + ' → ' + fDy(end) : 'senza data'}${sx === 'draft' ? ' · <i class="bz">Bozza</i>' : sx === 'ok' ? (sc ? ' · <i class="ap">Approvato</i>' : ' · <i class="ap">Approvato · da inviare</i>') : sx === 'sent' ? ' · <i class="ap">Approvato</i>' : ''}${scT}${cur && !(sx === 'draft' || sx === 'ok') ? ' · <i class="ic">in corso</i>' : ''}</small></span>${opts.full ? `<button type="button" class="cyFull" data-gfull="${esc(g.key)}" title="Apri tutto il programma: allenamenti e microcicli insieme, modificabili" aria-label="Apri tutto il programma">›</button>` : ''}<span class="ch">▾</span></summary><div class="in" data-gb="${esc(g.key)}">${isO ? mesoB(g, opts) : ''}</div></details>`; }
        return `<details class="cyM" data-st="${esc(oKey)}" ${isO ? 'open' : ''}><summary data-noic><span class="cyDot" style="background:${phC(ph && ph.phase)}"></span><span class="g"><b>${esc(nm)}</b>${opts.pro ? psTag(g) : ""}<small>${phSub}${g.weeks} ${g.weeks === 1 ? 'microciclo' : 'microcicli'} · ${g.W.length} ${g.W.length === 1 ? 'allenamento' : 'allenamenti'} a settimana${g.start ? ` · ${fD(g.start)} → ${fD(end)}` : ''}${cur ? ` · settimana ${n + 1} di ${g.weeks}` : past ? ' · concluso' : n < 0 ? ' · programmato' : ''}</small>${opts.chip && !mc.id ? opts.chip(g) : ''}</span>${cur ? '<span class="cyTag now">in corso</span>' : ''}${opts.full ? `<button type="button" class="cyFull" data-gfull="${esc(g.key)}" title="Apri tutto il programma: allenamenti e microcicli insieme, modificabili" aria-label="Apri tutto il programma">›</button>` : ''}<span class="ch">▾</span></summary><div class="in" data-gb="${esc(g.key)}">${isO ? mesoB(g, opts) : '<p class="note" data-lazy>Apri per caricare microcicli e sedute.</p>'}</div></details>`; }).join('');
      if (!mc.id) return mesoH;
      const mOpen = C ? st['M' + mc.id] === true : st['M' + mc.id] !== false;
      return `<details class="cyM" data-st="${esc('M' + mc.id)}" ${mOpen ? 'open' : ''} style="border-width:2px"><summary data-noic><span class="g"><b>Macrociclo: ${esc(mc.name)}</b><small>${mc.mesos.length} mesocicli · ${totM} settimane · ${fD(s0)} → ${fD(addD(s1.start, s1.weeks * 7 - 1))}</small><span class="cyBar">${mc.mesos.map(g => `<i style="flex:${g.weeks};background:${phC(g.cyc && g.cyc.meso && g.cyc.meso.phase)}"></i>`).join('')}</span></span><span class="ch">▾</span></summary><div class="in">${mOpen ? mesoH : '<p class="note" data-lazy>Apri per caricare i mesocicli.</p>'}</div></details>`;
    }).join('');
  }
  // gestione dei clic e dello stato aperto/chiuso: el = contenitore, WK = schede, opts come sopra
  function bindTree(el, WKf, opts) {
    el.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.st) { const st = tree.st || (tree.st = {}); st[d.dataset.st] = d.open;
      // apertura: si disegna solo il pezzo toccato, il resto della pagina non si muove
      if (d.open && opts.view) { const b = d.querySelector(':scope > .cyMb,:scope > .in[data-gb]'), fresh = b && (!b.firstElementChild || b.querySelector(':scope > [data-lazy]'));
        if (fresh) { const v = b.dataset.mb || '', x = v.lastIndexOf('|'), key = b.dataset.gb || v.slice(0, x), g = groups(WKf()).flatMap(m => m.mesos).find(m => m.key === key); if (g) { b.innerHTML = b.dataset.gb ? mesoB(g, opts.view) : microB(g, +v.slice(x + 1), opts.view, st); return; } } }
      if (d.open && d.querySelector(':scope > .in > [data-lazy]') && opts.rerender) opts.rerender(); } }, true);
    el.addEventListener('click', e => {
      const fu = e.target.closest('[data-gfull]'); if (fu) { e.preventDefault(); e.stopPropagation(); if (opts.full) opts.full({ key: fu.dataset.gfull }, fu.dataset.gk == null ? null : +fu.dataset.gk); return; }
      const sx = e.target.closest('[data-sx]'); if (sx) { const st = tree.st || (tree.st = {}), on = !st[sx.dataset.sx], m = sx.parentElement.querySelector('.cySe'); st[sx.dataset.sx] = on; if (m) m.hidden = !on; sx.setAttribute('aria-expanded', on); return; }
      const b = e.target.closest('[data-ow]'); if (b) { const w = WKf().find(x => x.id === +b.dataset.ow); if (w) opts.open(w, +b.dataset.ok); return; }
      const rn = e.target.closest('[data-gren]'); if (rn) { const g = groups(WKf()).flatMap(x => x.mesos).find(x => x.key === rn.dataset.gren); if (g && opts.ren) opts.ren(g); return; }
      const sn = e.target.closest('[data-gsend]'); if (sn) { const g = groups(WKf()).flatMap(x => x.mesos).find(x => x.key === sn.dataset.gsend); if (g && opts.send) opts.send(g); return; }
      const ps = e.target.closest('[data-gps]'); if (ps) { e.preventDefault(); const v = ps.dataset.gps, x = v.lastIndexOf('|'); const g = groups(WKf()).flatMap(m => m.mesos).find(m => m.key === v.slice(0, x)); if (g && opts.pstate) opts.pstate(g, v.slice(x + 1), ps); return; }
      const a = e.target.closest('[data-gadd]'); if (a) { const g = groups(WKf()).flatMap(x => x.mesos).find(x => x.key === a.dataset.gadd); if (g) opts.add(g); return; }
      const im = e.target.closest('[data-gimp]'); if (im) { const v = im.dataset.gimp, x = v.lastIndexOf('|'), k = v.slice(0, x), kind = v.slice(x + 1); const g = groups(WKf()).flatMap(x => x.mesos).find(x => x.key === k); if (g) importInto(g, kind, opts); }
    });
  }

  /* ---------- sorgenti per le importazioni: schede dei clienti del coach + modelli ---------- */
  async function sources(exclude) {
    const { sb, me } = dc();
    const [w, t, p] = await Promise.all([sb.from('workouts').select('id,name,items,weeks,client_id,start_date').eq('pro_id', me.id).or('archived.is.null,archived.eq.false').order('updated_at', { ascending: false }).limit(400), sb.from('workout_templates').select('id,name,kind,data').eq('pro_id', me.id).order('name'), sb.from('profiles').select('id,name').eq('pro_id', me.id)]);
    const nm = {}; (p.data || []).forEach(c => nm[c.id] = c.name || 'Cliente');
    const S = [];
    (t.data || []).filter(x => !(x.data && x.data.cyc)).forEach(x => { if (x.kind === 'workout') S.push({ k: 'T' + x.id, name: x.name, from: 'Modello', items: (x.data || {}).items || [], tpl: x }); else ((x.data || {}).workouts || []).forEach((y, j) => S.push({ k: 'T' + x.id + ':' + j, name: y.name, from: 'Modello ' + x.name, items: y.items || [], tpl: x })); });
    (w.data || []).filter(x => x.id !== exclude).forEach(x => S.push({ k: 'W' + x.id, name: x.name, from: nm[x.client_id] || 'Cliente', items: x.items || [], weeks: x.weeks }));
    return { S, T: (t.data || []).filter(x => !(x.data && x.data.cyc)) };
  }
  const prep = (it, weeks) => { const x = clone(it); if (!Array.isArray(x.weeks) || x.weeks.length !== weeks) delete x.weeks; return x; };

  /* dentro l'editor di una scheda: importa un esercizio (con serie, ripetizioni e progressione) o un allenamento intero. Restituisce gli esercizi da aggiungere. */
  async function importItems({ EX, weeks, exclude }) {
    const name = id => ((EX || []).find(e => +e.id === +id) || {}).name || 'Esercizio';
    const o = ov('<p class="note">Carico schede e modelli…</p>'); const bx = o.querySelector('.tr-bx');
    let D; try { D = await sources(exclude); } catch (x) { bx.innerHTML = `<p class="note">Non riesco a leggere schede e modelli: ${esc(x.message || x)}</p><div class="tr-ft"><button type="button" class="chip" data-cx>Chiudi</button></div>`; return null; }
    return new Promise(res => {
      let mode = 'ex', qy = '';
      const rows = () => mode === 'ex' ? D.S.flatMap(s => s.items.map((it, j) => ({ id: s.k + '#' + j, t: name(it.ex), d: `${it.sets}×${it.reps}${it.prog ? ' · con progressione' : ''} · ${s.name} · ${s.from}`, items: [it] }))) : D.S.map(s => ({ id: s.k, t: s.name, d: `${s.from} · ${s.items.length} esercizi: ${s.items.slice(0, 4).map(i => name(i.ex)).join(', ')}${s.items.length > 4 ? '…' : ''}`, items: s.items }));
      const paint = () => { const ql = qy.toLowerCase(); const L = rows().filter(r => !ql || (r.t + ' ' + r.d).toLowerCase().includes(ql)); const seen = new Set();
        bx.querySelector('#imL').innerHTML = L.filter(r => { const key = mode === 'ex' ? r.t + r.d.split(' · ')[0] : r.id; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 120).map(r => `<button type="button" class="cyC" data-im="${esc(r.id)}"><b>${esc(r.t)}</b><small>${esc(r.d)}</small></button>`).join('') || '<p class="note">Niente da importare con questa ricerca.</p>'; };
      bx.innerHTML = `<h2>Importa</h2><div class="cyF"><button type="button" class="chip on" data-md="ex">Un esercizio</button><button type="button" class="chip" data-md="wk">Un allenamento intero</button></div><input type="search" id="imQ" placeholder="Cerca per esercizio, scheda, cliente o modello"><p class="note">Copia serie, ripetizioni, recupero, parametri e progressione da un'altra scheda o da un modello. I microcicli si ricalcolano su questa scheda.</p><div class="cyL" id="imL"></div><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-cx>Annulla</button></div>`;
      paint(); bx.querySelector('#imQ').oninput = e => { qy = e.target.value; paint(); };
      const mo = new MutationObserver(() => { if (!o.isConnected) { mo.disconnect(); res(null); } }); mo.observe(document.body, { childList: true });
      bx.addEventListener('click', e => { const md = e.target.closest('[data-md]'); if (md) { mode = md.dataset.md; bx.querySelectorAll('[data-md]').forEach(b => b.classList.toggle('on', b === md)); return paint(); }
        const b = e.target.closest('[data-im]'); if (!b) return; const r = rows().find(x => x.id === b.dataset.im); if (!r) return; mo.disconnect(); o.remove(); const L = r.items.map(it => prep(it, weeks)); if (window.BLK) { if (mode === 'ex') L.forEach(BLK.strip); else return res(BLK.fresh(L)); } res(L); });
    });
  }

  /* dentro un mesociclo: importa un modello (tutti i suoi allenamenti) o un allenamento singolo come nuove schede dello stesso mesociclo */
  async function importInto(g, kind, opts) {
    const { sb, me } = dc(); const o = ov('<p class="note">Carico…</p>'); const bx = o.querySelector('.tr-bx');
    let D; try { D = await sources(); } catch (x) { bx.innerHTML = `<p class="note">${esc(x.message || x)}</p>`; return; }
    const L = kind === 'tpl' ? D.T.map(t => ({ id: 't' + t.id, t: t.name, d: t.kind === 'program' ? ((t.data || {}).workouts || []).length + ' allenamenti' : 'Workout · ' + ((t.data || {}).items || []).length + ' esercizi', ws: t.kind === 'program' ? ((t.data || {}).workouts || []).map(w => ({ name: w.name, items: w.items || [] })) : [{ name: t.name, items: (t.data || {}).items || [] }] }))
      : D.S.map(s => ({ id: s.k, t: s.name, d: s.from + ' · ' + s.items.length + ' esercizi', ws: [{ name: s.name, items: s.items }] }));
    const paint = q => { q = (q || '').toLowerCase(); bx.querySelector('#iiL').innerHTML = L.filter(r => !q || (r.t + ' ' + r.d).toLowerCase().includes(q)).slice(0, 150).map(r => `<button type="button" class="cyC" data-ii="${esc(r.id)}"><b>${esc(r.t)}</b><small>${esc(r.d)}</small></button>`).join('') || '<p class="note">Nessun risultato.</p>'; };
    bx.innerHTML = `<h2>${kind === 'tpl' ? 'Importa un modello nel mesociclo' : 'Importa un allenamento nel mesociclo'}</h2><p class="note">Diventa${kind === 'tpl' ? 'no' : ''} ${kind === 'tpl' ? 'nuovi allenamenti' : 'un nuovo allenamento'} di questo mesociclo (${g.weeks} microcicli dal ${fD(g.start)})${g.cyc && g.cyc.tab ? ', con i numeri di ogni microciclo della struttura' : ''}.</p><input type="search" id="iiQ" placeholder="Cerca"><div class="cyL" id="iiL" style="margin-top:8px"></div><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-cx>Annulla</button></div>`;
    paint(); bx.querySelector('#iiQ').oninput = e => paint(e.target.value);
    bx.addEventListener('click', async e => { const b = e.target.closest('[data-ii]'); if (!b) return; const r = L.find(x => x.id === b.dataset.ii); if (!r) return; b.disabled = true;
      try { const base = g.W[0], cid = base.client_id, n0 = g.W.length;
        const rows = r.ws.map((w, j) => { const meso = g.cyc && g.cyc.tab ? { micro: g.cyc.tab } : null; let items = meso ? itemsFor(w.items, meso, n0 + j, 2) : clone(w.items).map(it => { const x = { ...it }; if (window.PROG) { const rule = it.prog ? (PROG.byId(it.prog) || {}).rule : null; x.weeks = PROG.applyEx(x, rule || {}, g.weeks); } return x; });
          return { pro_id: me.id, client_id: cid, name: w.name.slice(0, 200), note: '', items, weeks: g.weeks, start_date: g.start, pos: (base.pos || 0) + n0 + j, cycle: g.cyc ? { ...g.cyc, ses: n0 + j } : null }; });
        const d = await insertW(rows); o.remove(); toast(d.length === 1 ? 'Allenamento importato' : d.length + ' allenamenti importati'); opts.reload && opts.reload(d);
      } catch (x) { b.disabled = false; toast('Non importato: ' + (x.message || x)); } });
  }

  /* ---------- riquadro nella mappa strategica: macrocicli e mesocicli del cliente ---------- */
  let mapT = 0;
  async function mapCard() {
    const sec = $('v-mappa'), D = dc(); if (!sec || !D.sb || !D.me || !D.prof) return;
    let box = $('cyMap'); if (!box) { box = document.createElement('div'); box.id = 'cyMap'; box.className = 'c cyMap'; const out = $('mOut'); if (!out) return; out.after(box); }
    const pro = D.prof.role === 'pro', who = pro ? (window.MAPWHO ? MAPWHO() : null) : D.me.id;
    if (!who) { box.hidden = true; return; }
    const t = ++mapT; const r = await D.sb.from('workouts').select('id,name,start_date,weeks,items,archived,cycle,pos,created_at,client_id').eq('client_id', who).order('pos').order('created_at'); if (t !== mapT) return;
    const today=new Date().toISOString().slice(0,10); const G = groups((r.data || []).filter(w => !w.archived && (pro || !w.start_date || w.start_date<=today))); box.hidden = false;
    box.innerHTML = `<h2 style="margin:0 0 4px">Periodizzazione dell'allenamento</h2><p class="note" style="margin:0">Macrocicli, mesocicli e microcicli (settimane). Il segno bianco è la settimana in corso, i grigi sono gli scarichi.</p>
      ${G.length ? G.map(mc => `<p style="margin:12px 0 0"><b>${mc.id ? 'Macrociclo: ' + esc(mc.name) : 'Schede in corso'}</b></p><div class="tl">${mc.mesos.map((g, gi) => { const n = wkNow(g), ph = g.cyc && g.cyc.meso;
        return `<div class="ms" style="flex:${g.weeks};background:${phC(ph && ph.phase)}"><b>${esc(ph ? ph.name : g.W.length === 1 ? g.W[0].name : 'Mesociclo ' + (gi + 1))}</b>${g.start ? fD(g.start) : ''} · ${g.weeks} sett.<div class="wk">${[...Array(g.weeks).keys()].map(k => `<i class="${microOf(g, k).de ? 'de' : ''}${n === k ? ' now' : ''}"></i>`).join('')}</div></div>`; }).join('')}</div>`).join('') : '<p class="note">Nessun programma di allenamento ancora.</p>'}
      <div class="cyAct"><a class="btn ghost" href="#allenamento">Apri in Allenamento</a>${pro ? '<button type="button" class="btn" id="cyMapImp">Importa un macrociclo</button>' : ''}</div>`;
    const b = $('cyMapImp'); if (b) b.onclick = () => pickStruct({ client: who, done: () => mapCard() });
  }
  function pickStruct(ctx) {
    return new Promise(async res => { try { if (MY === null) await loadMy(); } catch (x) { MY = []; }
      const all = [...(MY || []), ...LIB.filter(s => s.kind === 'macro'), ...LIB.filter(s => s.kind === 'meso')];
      const o = ov(`<h2>Scegli la struttura</h2><input type="search" id="psQ" placeholder="Cerca"><div class="cyL" id="psL" style="margin-top:8px"></div><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-cx>Annulla</button></div>`);
      const paint = () => { const q = o.querySelector('#psQ').value.toLowerCase(); o.querySelector('#psL').innerHTML = all.map((s, i) => !q || (s.name + s.desc).toLowerCase().includes(q) ? `<button type="button" class="cyC" data-ps="${i}"><span class="cyK">${KIND[s.kind]} · ${totW(s)} sett.</span><b>${esc(s.name)}</b>${bar(s)}</button>` : '').join(''); };
      paint(); o.querySelector('#psQ').oninput = paint;
      const mo = new MutationObserver(() => { if (!o.isConnected) { mo.disconnect(); res(null); } }); mo.observe(document.body, { childList: true });
      o.addEventListener('click', e => { const b = e.target.closest('[data-ps]'); if (b) { mo.disconnect(); o.remove(); const S = clone(all[+b.dataset.ps]); edit(S, ctx || {}); res(S); } });
    });
  }
  addEventListener('dc-mapdraw', () => { clearTimeout(mapCard._t); mapCard._t = setTimeout(mapCard, 120); });
  addEventListener('dc-plan', () => { if (location.hash === '#mappa') mapCard(); });

  window.CYC = { gOn, gLk, joinCP, pickStruct, LIB, MESO, PH, lib, edit, apply, tree, bindTree, nowSplit, nowCard, groups, importItems, importInto, mapCard, itemsFor, phN };
})();
