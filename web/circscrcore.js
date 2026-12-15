/* Screening circadiano: domande, punteggi, aree, segnali, indicazioni ed evoluzione coi dati dei dispositivi
   (window.CSCORE, gira anche in Node per i test). Il questionario usa il motore dei questionari (forms2.js):
   scelte, tabelle, orari, domande condizionali. Gli id sono fissi (cs_…): i punteggi li leggono da lì.
   Le domande sono scritte per l'app sui costrutti dei questionari validati, non ne sono la copia:
   orari di sonno nei giorni di lavoro e liberi (MCTQ, Roenneberg 2003), mattutino/serotino (MEQ di Horne e Östberg 1976;
   le 5 domande rMEQ di Adan e Almirall 1991 hanno lo stesso punteggio del modulo Ritmo circadiano), qualità del sonno (PSQI, Buysse 1989),
   sonnolenza diurna (costrutto della scala di Epworth, Johns 1991), rischio di apnee (STOP-Bang, Chung 2008), gambe senza riposo (IRLSSG 2014).
   Il risultato è il PUNTO DI PARTENZA: evolve() lo confronta ogni giorno con le notti di anello/orologio/diario (circcore.js)
   e sposta i valori verso i dati misurati man mano che le notti aumentano. Lo screening non fa diagnosi. */
(function (root) {
  const CC = typeof module !== 'undefined' && module.exports ? require('./circcore.js') : root.CIRCCORE;
  const VERSION = 1;
  const KIND = 'screen_circ';
  const TITLE = 'Screening circadiano';
  const INTRO = 'Una quindicina di minuti. Orari di sonno, energia durante il giorno, luce, caffè, pasti e allenamento: servono al tuo coach per capire il tuo orologio biologico e adattare il piano. Pensa alle ultime 4 settimane. Le risposte le vede solo il tuo coach.';
  const F5 = ['Mai', 'Raramente', 'A volte', 'Spesso', 'Sempre'];
  const W4 = ['Mai', 'Meno di 1 volta', '1-2 volte', '3 o più volte'];
  const N4 = ['Mai', 'Raramente', 'Spesso', 'Quasi ogni notte'];
  const EN = ['Molto bassa', 'Bassa', 'Media', 'Alta', 'Molto alta'];
  const DOZ = ['Mai', 'Poco probabile', 'Abbastanza probabile', 'Molto probabile'];

  const pm = id => 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/';
  const SOURCES = {
    mctq: { t: 'Roenneberg, Wirz-Justice e Merrow, Life between clocks: Munich ChronoType Questionnaire (J Biol Rhythms, 2003)', u: pm(12568247) },
    meq: { t: 'Horne e Östberg, questionario mattutino-serotino MEQ (Int J Chronobiol, 1976); rMEQ a 5 domande di Adan e Almirall (1991)', u: pm(1027738) },
    sjl: { t: 'Roenneberg e colleghi, Social jetlag and obesity (Curr Biol, 2012)', u: pm(22578422) },
    psqi: { t: 'Buysse e colleghi, Pittsburgh Sleep Quality Index (Psychiatry Res, 1989)', u: pm(2748771) },
    ess: { t: 'Johns, scala di sonnolenza di Epworth (Sleep, 1991)', u: pm(1798888) },
    stopbang: { t: 'Chung e colleghi, questionario STOP-Bang per le apnee notturne (Anesthesiology, 2008)', u: pm(18431116) },
    rls: { t: 'Allen e colleghi, criteri IRLSSG per la sindrome delle gambe senza riposo (Sleep Med, 2014)', u: pm(25023924) },
    insomnia: { t: 'Riemann e colleghi, linee guida europee sull\'insonnia: prima scelta la terapia cognitivo-comportamentale (J Sleep Res, 2017)', u: pm(28875581) },
    light: { t: 'Wright e colleghi, la luce naturale riallinea l\'orologio biologico (Curr Biol, 2013)', u: pm(23910656) },
    screens: { t: 'Chang e colleghi, schermi luminosi la sera ritardano sonno e melatonina (PNAS, 2015)', u: pm(25535358) },
    caffeine: { t: 'Drake e colleghi, caffeina 0, 3 o 6 ore prima di dormire (J Clin Sleep Med, 2013)', u: pm(24235903) },
    meals: { t: 'Garaulet e colleghi, orario dei pasti ed efficacia della perdita di peso (Int J Obes, 2013)', u: pm(23357955) },
    regular: { t: 'Phillips e colleghi, regolarità del sonno, ritmo circadiano e rendimento (Sci Rep, 2017)', u: pm(28607474) },
    train: { t: 'Facer-Childs e Brandstaetter, prestazione atletica e cronotipo (Curr Biol, 2015)', u: pm(25639241) }
  };

  /* ---------------- domande ---------------- */
  const Q = [];
  const add = (id, t, q, extra) => { const x = Object.assign({ id: 'cs_' + id, t, q, opts: [], req: false }, extra || {}); Q.push(x); return x; };
  const eq = (id, val) => ({ qid: 'cs_' + id, op: 'eq', val });
  const neq = (id, val) => ({ qid: 'cs_' + id, op: 'neq', val });
  const has = (id, val) => ({ qid: 'cs_' + id, op: 'has', val });
  const gte = (id, val) => ({ qid: 'cs_' + id, op: 'gte', val: String(val) });
  const cond = (list, logic) => { const o = { cond: list[0], conds: list }; if (list.length > 1) o.logic = logic || 'all'; return o; };
  const NOWORK = 'Non lavoro e non studio';

  add('s1', 'info', '1 · Lavoro e orari', { help: 'Gli orari che la giornata ti impone.' });
  add('w1', 'choice', 'Come sono i tuoi orari di lavoro o di studio?', { opts: ['Orari fissi di giorno', 'Orari flessibili, li decido io', 'Turni senza notti', 'Turni con notti', 'Turni a rotazione continua', NOWORK], req: true });
  add('w2', 'number', 'Quanti giorni a settimana lavori o studi con orari fissi?', Object.assign({ min: 0, max: 7, unit: 'giorni' }, cond([neq('w1', NOWORK)])));
  add('w3', 'choice', 'Quante notti lavori in un mese?', Object.assign({ opts: ['1-4', '5-8', '9-15', 'Più di 15'] }, cond([eq('w1', 'Turni con notti'), eq('w1', 'Turni a rotazione continua')], 'any')));
  add('w4', 'time', 'A che ora inizi di solito a lavorare o studiare?', cond([neq('w1', NOWORK)]));
  add('w5', 'choice', 'Nei giorni di lavoro come ti svegli?', Object.assign({ opts: ['Con la sveglia', 'Da solo, prima della sveglia', 'Mi sveglia qualcuno (figli, partner, animali)'] }, cond([neq('w1', NOWORK)])));

  add('s2', 'info', '2 · Il sonno nei giorni di lavoro', { help: 'Se non lavori, pensa ai giorni in cui hai impegni al mattino.' });
  add('a1', 'time', 'A che ora vai a letto?', { req: true });
  add('a2', 'time', 'A che ora spegni la luce e provi a dormire?', { req: true });
  add('a3', 'number', 'Quanti minuti ci metti ad addormentarti?', { min: 0, max: 240, unit: 'minuti', req: true });
  add('a4', 'time', 'A che ora ti svegli?', { req: true });
  add('a5', 'number', 'Dopo quanti minuti ti alzi dal letto?', { min: 0, max: 240, unit: 'minuti' });

  add('s3', 'info', '3 · Il sonno nei giorni liberi', { help: 'Weekend o giorni senza impegni al mattino.' });
  add('b1', 'time', 'A che ora vai a letto?', { req: true });
  add('b2', 'time', 'A che ora spegni la luce e provi a dormire?', { req: true });
  add('b3', 'number', 'Quanti minuti ci metti ad addormentarti?', { min: 0, max: 240, unit: 'minuti', req: true });
  add('b4', 'time', 'A che ora ti svegli?', { req: true });
  add('b5', 'number', 'Dopo quanti minuti ti alzi dal letto?', { min: 0, max: 240, unit: 'minuti' });
  add('b6', 'choice', 'Nei giorni liberi usi la sveglia?', { opts: ['No', 'A volte', 'Sì, sempre'], req: true });
  add('b7', 'multi', 'Per quale motivo?', Object.assign({ opts: ['Figli o famiglia', 'Allenamento', 'Impegni', 'Non voglio perdere la mattina', 'Animali', 'Altro'] }, cond([neq('b6', 'No')])));

  add('s4', 'info', '4 · Mattutino o serotino', { help: 'Rispondi pensando a come staresti tu, non a come ti obbligano gli orari.' });
  (CC ? CC.RMEQ : []).forEach(x => add(x.k, 'choice', x.q, { opts: x.o.map(o => o[0]), req: true }));
  add('r6', 'choice', 'Devi fare due ore di lavoro mentale molto impegnativo. Se potessi scegliere, quando lo faresti?', { opts: ['Tra le 8 e le 10', 'Tra le 11 e le 13', 'Tra le 15 e le 17', 'Tra le 19 e le 21'] });
  add('r7', 'choice', 'Devi fare un allenamento duro di un\'ora. Quando ti sentiresti più in forma?', { opts: ['Tra le 7 e le 9', 'Tra le 11 e le 13', 'Tra le 15 e le 17', 'Tra le 19 e le 21'] });
  add('r8', 'choice', 'Nella prima mezz\'ora dopo il risveglio, quanta fame hai?', { opts: ['Nessuna', 'Poca', 'Abbastanza', 'Molta'] });
  add('r9', 'choice', 'Quanto ti è facile alzarti la mattina?', { opts: ['Per niente', 'Poco', 'Abbastanza', 'Molto'] });
  add('r10', 'choice', 'Una sera vai a letto due ore più tardi del solito. La mattina dopo, senza sveglia…', { opts: ['Mi sveglio alla solita ora e non mi riaddormento', 'Mi sveglio alla solita ora e poi sonnecchio', 'Mi sveglio alla solita ora e mi riaddormento', 'Dormo fino a tardi'] });

  add('s5', 'info', '5 · Qualità del sonno', { help: 'Pensa alle ultime 4 settimane.' });
  add('q1', 'choice', 'Come giudichi il tuo sonno, nel complesso?', { opts: ['Molto buono', 'Abbastanza buono', 'Abbastanza cattivo', 'Molto cattivo'], req: true });
  add('q2', 'matrix', 'Quante volte a settimana ti succede?', { opts: ['Non ti addormenti entro mezz\'ora', 'Ti svegli nel cuore della notte o troppo presto', 'Ti alzi per andare in bagno', 'Ti svegli e non riesci a riaddormentarti', 'Hai troppo caldo o troppo freddo', 'Fai brutti sogni', 'Ti svegli per un dolore'], cols: W4, req: true });
  add('q3', 'choice', 'In una notte tipica, quante volte ti svegli?', { opts: ['Mai', '1 volta', '2-3 volte', 'Più di 3 volte'], req: true });
  add('q4', 'number', 'Quando ti svegli di notte, quanti minuti resti sveglio in tutto?', Object.assign({ min: 0, max: 480, unit: 'minuti' }, cond([neq('q3', 'Mai')])));
  add('q5', 'multi', 'Cosa ti sveglia o ti tiene sveglio?', Object.assign({ opts: ['Pensieri e preoccupazioni', 'Bagno', 'Caldo o freddo', 'Rumore o luce', 'Partner che russa o si muove', 'Figli o animali', 'Dolore', 'Fame', 'Non lo so'] }, cond([neq('q3', 'Mai')])));
  add('q6', 'choice', 'Da quanto tempo dormi male?', Object.assign({ opts: ['Meno di un mese', '1-3 mesi', 'Più di 3 mesi', 'Da anni'] }, cond([eq('q1', 'Abbastanza cattivo'), eq('q1', 'Molto cattivo')], 'any')));
  add('q7', 'choice', 'Prendi qualcosa per dormire?', { opts: ['No', 'Melatonina o integratori', 'Farmaci prescritti dal medico', 'Un bicchiere di alcol per prendere sonno', 'Altro'] });
  add('q8', 'text', 'Cosa prendi e quanto?', cond([neq('q7', 'No')]));
  add('q9', 'choice', 'Al risveglio ti senti riposato?', { opts: ['Quasi sempre', 'Spesso', 'A volte', 'Raramente', 'Mai'], req: true });

  add('s6', 'info', '6 · Energia e sonnolenza di giorno');
  const SLOTS = ['Primo mattino (dal risveglio alle 9)', 'Metà mattina (9-12)', 'Dopo pranzo (12-15)', 'Pomeriggio (15-18)', 'Sera (18-21)', 'Tarda sera (dopo le 21)'];
  add('e1', 'matrix', 'Com\'è di solito la tua energia in questi momenti?', { opts: SLOTS, cols: EN, req: true });
  add('e2', 'matrix', 'Quanto è probabile che ti si chiudano gli occhi senza volerlo…', { opts: ['Seduto a leggere o davanti a uno schermo', 'Dopo pranzo, seduto in silenzio', 'Da passeggero in auto per un\'ora', 'In una riunione, una lezione o al cinema', 'Al volante, fermo nel traffico o al semaforo'], cols: DOZ, req: true, help: 'Non è quanto ti senti stanco: è quanto è facile che ti addormenti.' });
  add('e3', 'choice', 'Fai sonnellini di giorno?', { opts: ['Mai', '1-2 volte a settimana', '3-5 volte a settimana', 'Quasi ogni giorno'] });
  add('e4', 'choice', 'Quanto durano?', Object.assign({ opts: ['Meno di 20 minuti', '20-45 minuti', '45-90 minuti', 'Più di 90 minuti'] }, cond([neq('e3', 'Mai')])));
  add('e5', 'time', 'A che ora li fai di solito?', cond([neq('e3', 'Mai')]));
  add('e6', 'yesno', 'Negli ultimi mesi ti è capitato di addormentarti o quasi mentre guidavi?', { help: 'Se sì, è un segnale importante: il coach te ne parlerà.' });

  add('s7', 'info', '7 · Respiro e segnali da non ignorare');
  add('n1', 'choice', 'Russi?', { opts: ['No', 'Poco', 'Forte, mi sentono da un\'altra stanza', 'Non lo so'] });
  add('n2', 'yesno', 'Qualcuno ha notato che mentre dormi smetti di respirare o soffochi?', cond([neq('n1', 'No')]));
  add('n3', 'matrix', 'Quanto spesso ti succede?', { opts: ['Mi sveglio con la bocca secca o il mal di testa', 'Mi sveglio di colpo senza fiato', 'La sera ho un fastidio alle gambe che passa solo muovendole', 'Al risveglio ho la mandibola tesa o i denti doloranti', 'Di notte ho bruciore di stomaco o reflusso'], cols: N4 });
  add('n4', 'yesno', 'Hai la pressione alta (o prendi farmaci per la pressione)?');

  add('s8', 'info', '8 · Luce, schermi e camera');
  add('l1', 'number', 'Quanti minuti al giorno passi all\'aperto, alla luce del giorno?', { min: 0, max: 720, unit: 'minuti', req: true });
  add('l2', 'multi', 'In quali momenti prendi luce naturale?', { opts: ['Entro un\'ora dal risveglio', 'A metà mattina', 'A pranzo', 'Nel pomeriggio', 'Quasi mai'] });
  add('l3', 'choice', 'Nell\'ora prima di dormire usi telefono, tablet o computer?', { opts: ['Mai', 'Qualche sera', 'Quasi ogni sera', 'Ogni sera, anche a letto'], req: true });
  add('l4', 'choice', 'La sera, in casa, che luci hai?', { opts: ['Calde e basse', 'Normali', 'Forti e bianche', 'Non ci faccio caso'] });
  add('l5', 'choice', 'Di notte la tua camera è', { opts: ['Buia del tutto', 'Con un po\' di luce (lucine, strada)', 'Abbastanza illuminata'] });
  add('l6', 'choice', 'La temperatura della camera di notte', { opts: ['Fresca', 'Giusta', 'Calda'] });
  add('l7', 'choice', 'Dormi', { opts: ['Da solo', 'Con il partner', 'Con partner e figli o animali nel letto'] });

  add('s9', 'info', '9 · Caffeina, alcol e serate');
  add('c1', 'number', 'Quanti caffè o bevande con caffeina bevi al giorno (anche tè, cola, energy drink)?', { min: 0, max: 20, req: true });
  add('c2', 'time', 'A che ora bevi l\'ultimo?', cond([gte('c1', 1)]));
  add('c3', 'choice', 'Quante sere a settimana bevi alcol?', { opts: ['Mai', '1-2', '3-4', '5 o più'], req: true });
  add('c4', 'choice', 'Di solito quanto?', Object.assign({ opts: ['1 bicchiere', '2 bicchieri', '3 o più'] }, cond([neq('c3', 'Mai')])));
  add('c5', 'choice', 'Fumi o usi nicotina?', { opts: ['No', 'Sì, ma non la sera', 'Sì, anche la sera'] });

  add('s10', 'info', '10 · Orari dei pasti', { help: 'Anche un caffè con il latte conta come pasto.' });
  add('m1', 'time', 'Nei giorni di lavoro, a che ora fai il primo pasto?', { req: true });
  add('m2', 'time', 'Nei giorni di lavoro, a che ora fai l\'ultimo pasto?', { req: true });
  add('m3', 'time', 'Nei giorni liberi, a che ora fai l\'ultimo pasto?');
  add('m4', 'choice', 'Quanto sono regolari gli orari dei pasti da un giorno all\'altro?', { opts: ['Sempre uguali', 'Cambiano di poco (entro un\'ora)', 'Cambiano molto', 'Non ho orari'] });
  add('m5', 'choice', 'Mangi dopo cena o durante la notte?', { opts: ['Mai', 'Qualche volta', 'Spesso', 'Ogni notte'] });
  add('m6', 'choice', 'La sera hai più fame che la mattina?', { opts: ['No', 'Un po\'', 'Molta di più'] });

  add('s11', 'info', '11 · Allenamento');
  add('t1', 'choice', 'Quando ti alleni di solito?', { opts: ['Prima delle 8', 'In mattinata', 'In pausa pranzo', 'Nel pomeriggio', 'Dopo le 19', 'Non mi alleno'] });
  add('t2', 'choice', 'In che momento ti senti più forte e reattivo in allenamento?', Object.assign({ opts: ['Mattina', 'Centro giornata', 'Pomeriggio', 'Sera', 'Non noto differenze'] }, cond([neq('t1', 'Non mi alleno')])));
  add('t3', 'choice', 'Dopo un allenamento serale, come dormi?', Object.assign({ opts: ['Meglio', 'Uguale', 'Peggio', 'Non mi alleno di sera'] }, cond([neq('t1', 'Non mi alleno')])));

  add('s12', 'info', '12 · Mente, stress e periodo di vita');
  add('p1', 'matrix', 'Quando sei a letto per dormire…', { opts: ['La mente continua a girare', 'Ti preoccupi di non riuscire a dormire', 'Controlli l\'ora', 'Ti senti teso nel corpo'], cols: F5 });
  add('p2', 'choice', 'Quanto stress hai in questo periodo?', { opts: ['Poco', 'Medio', 'Alto', 'Molto alto'] });
  add('p3', 'multi', 'Negli ultimi mesi è cambiato qualcosa?', { opts: ['Nuovo lavoro o nuovi turni', 'Un figlio piccolo', 'Trasloco', 'Viaggi con fuso orario', 'Lutto o periodo difficile', 'Malattia o terapie', 'Niente di questo'] });
  add('p4', 'choice', 'Hai il ciclo mestruale?', { opts: ['Sì', 'No', 'Preferisco non rispondere'] });
  add('p5', 'choice', 'Il sonno cambia nei giorni prima del ciclo?', Object.assign({ opts: ['No', 'Un po\'', 'Molto'] }, cond([eq('p4', 'Sì')])));

  add('s13', 'info', '13 · Per finire');
  add('z1', 'long', 'Cosa vorresti migliorare del tuo sonno o della tua energia?');
  add('z2', 'long', 'C\'è altro che il tuo coach dovrebbe sapere?');

  const BY = Object.fromEntries(Q.map(x => [x.id, x]));
  const questions = () => JSON.parse(JSON.stringify(Q));
  const template = () => ({ title: TITLE, kind: KIND, intro: INTRO, questions: questions() });

  /* ---------------- lettura risposte (si va per posizione se il coach cambia i testi) ---------------- */
  function reader(ans, qs) {
    ans = ans || {}; const QM = {}; (qs || []).forEach(x => { if (x && x.id) QM[x.id] = x; });
    const qOf = id => QM['cs_' + id] || BY['cs_' + id];
    const raw = id => ans['cs_' + id];
    const idx = (id, v) => { if (v == null || v === '') return -1; const a = qOf(id), b = BY['cs_' + id]; let i = a ? (a.opts || []).indexOf(v) : -1; if (i < 0 && b) i = (b.opts || []).indexOf(v); return i; };
    const ch = id => idx(id, raw(id));
    const multi = id => { const v = raw(id); const arr = Array.isArray(v) ? v : v == null || v === '' ? [] : [v]; return arr.map(x => idx(id, x)).filter(i => i >= 0); };
    const mx = (id, r) => { const a = qOf(id), b = BY['cs_' + id], v = raw(id) || {}; const rowA = a && (a.opts || [])[r], rowB = (b.opts || [])[r];
      const val = v[rowA] != null ? v[rowA] : v[rowB]; if (val == null) return null; const cols = (a && a.cols && a.cols.length ? a.cols : b.cols) || []; let i = cols.indexOf(val); if (i < 0) i = (b.cols || []).indexOf(val); return i < 0 ? null : i; };
    const num = id => { const v = raw(id); if (v == null || v === '') return null; const x = +String(v).replace(',', '.'); return Number.isFinite(x) ? x : null; };
    const tm = id => CC.toMin(raw(id));
    return { raw, ch, multi, mx, num, tm, has: id => { const v = raw(id); return v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length); } };
  }

  const clamp = v => v == null || !Number.isFinite(v) ? null : Math.max(0, Math.min(100, Math.round(v)));
  const wavg = parts => { let s = 0, w = 0; parts.forEach(([v, k]) => { if (v != null && Number.isFinite(v)) { s += v * (k == null ? 1 : k); w += (k == null ? 1 : k); } }); return w ? Math.round(s / w) : null; };
  const map = (i, arr) => i != null && i >= 0 && i < arr.length ? arr[i] : null;
  const lin = (x, pts) => { if (x == null || !Number.isFinite(x)) return null; if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
  const add3 = (a, b) => a == null || b == null ? null : a + b;
  const hm = m => CC.fmt(m);

  /* criticità da durate e orari, uguali per screening e dispositivi (così il confronto è coerente) */
  const SC = {
    sjl: m => lin(m, [[20, 0], [60, 45], [120, 85], [160, 100]]),
    short: m => lin(m, [[300, 100], [360, 75], [420, 20], [450, 0]]), // durata del sonno nei giorni di lavoro
    catchup: m => lin(m, [[30, 0], [90, 50], [150, 90]]), // quanto si recupera nei giorni liberi
    latency: m => lin(m, [[10, 0], [20, 20], [30, 50], [45, 75], [60, 100]]),
    waso: m => lin(m, [[10, 0], [30, 40], [60, 80], [90, 100]]),
    eff: e => lin(e, [[75, 100], [85, 45], [90, 15], [95, 0]]),
    regular: m => lin(m, [[30, 0], [45, 25], [75, 70], [100, 100]]) // scarto della metà del sonno tra notti (minuti)
  };

  const DIMS = {
    sjl: { l: 'Jet lag sociale', d: 'Differenza di orario tra giorni di lavoro e giorni liberi.' },
    short: { l: 'Sonno corto', d: 'Ore di sonno insufficienti nei giorni di lavoro.' },
    catchup: { l: 'Recupero nel weekend', d: 'Quanto sonno recupera nei giorni liberi.' },
    alarm: { l: 'Sveglia anche nei liberi', d: 'Non lascia mai al corpo l\'orario spontaneo.' },
    mismatch: { l: 'Orologio contro orari', d: 'Orari imposti lontani dal suo cronotipo.' },
    shift: { l: 'Lavoro a turni', d: 'Notti e turni che spostano l\'orologio.' },
    latency: { l: 'Fatica ad addormentarsi', d: 'Minuti per prendere sonno e notti difficili.' },
    maint: { l: 'Risvegli notturni', d: 'Risvegli, tempo sveglio di notte, risvegli precoci.' },
    quality: { l: 'Sonno percepito', d: 'Giudizio sul sonno e risveglio poco riposato.' },
    sleepy: { l: 'Sonnolenza diurna', d: 'Facilità ad addormentarsi senza volerlo.' },
    naps: { l: 'Sonnellini', d: 'Sonnellini lunghi o nel tardo pomeriggio.' },
    dip: { l: 'Cali di energia', d: 'Quanto è bassa l\'energia nei momenti peggiori.' },
    light: { l: 'Poca luce naturale', d: 'Pochi minuti all\'aperto, niente luce al mattino.' },
    screens: { l: 'Schermi e luce la sera', d: 'Telefono e luci forti prima di dormire, camera illuminata.' },
    room: { l: 'Camera e ambiente', d: 'Temperatura, luce, rumore e chi dorme nel letto.' },
    caffeine: { l: 'Caffeina', d: 'Quantità e caffè troppo vicini al sonno.' },
    alcohol: { l: 'Alcol la sera', d: 'Frequenza e quantità.' },
    nicotine: { l: 'Nicotina', d: 'Fumo, soprattutto la sera.' },
    lateMeal: { l: 'Ultimo pasto tardi', d: 'Cena vicina al sonno.' },
    mealIrreg: { l: 'Pasti irregolari', d: 'Orari che cambiano e pasti notturni.' },
    eveHunger: { l: 'Fame spostata alla sera', d: 'Poca fame al mattino, molta la sera.' },
    arousal: { l: 'Mente attiva a letto', d: 'Pensieri, preoccupazione per il sonno, tensione.' },
    stress: { l: 'Stress del periodo', d: 'Carico di stress attuale.' },
    apnea: { l: 'Rischio di apnee', d: 'Russare forte, pause del respiro, pressione alta.' },
    rls: { l: 'Gambe senza riposo', d: 'Fastidio alle gambe la sera che passa muovendole.' }
  };
  const AREAS = {
    allineamento: { l: 'Allineamento dell\'orologio', d: 'Quanto gli orari della vita rispettano il suo orologio: jet lag sociale, sveglia nei liberi, turni.' },
    sonno: { l: 'Durata e qualità del sonno', d: 'Ore dormite, tempo per addormentarsi, risvegli, sonno percepito.' },
    energia: { l: 'Energia di giorno', d: 'Sonnolenza, cali di energia, sonnellini.' },
    luce: { l: 'Luce e ambiente', d: 'Luce naturale, schermi e luci la sera, camera.' },
    abitudini: { l: 'Caffeina, alcol e serate', d: 'Caffè, alcol e nicotina rispetto all\'ora del sonno.' },
    pasti: { l: 'Orari dei pasti', d: 'Ultimo pasto, regolarità, fame serale e notturna.' },
    mente: { l: 'Mente e stress', d: 'Pensieri a letto, tensione, stress del periodo.' }
  };
  const AREA_PARTS = {
    allineamento: [['sjl', 1.4], ['alarm', .6], ['mismatch', 1], ['shift', 1], ['catchup', .7]],
    sonno: [['short', 1.3], ['latency', 1], ['maint', 1.1], ['quality', 1]],
    energia: [['sleepy', 1.3], ['dip', 1], ['naps', .6]],
    luce: [['light', 1.2], ['screens', 1], ['room', .7]],
    abitudini: [['caffeine', 1], ['alcohol', 1], ['nicotine', .6]],
    pasti: [['lateMeal', 1.2], ['mealIrreg', 1], ['eveHunger', .6]],
    mente: [['arousal', 1.2], ['stress', 1]]
  };
  const AW = { allineamento: 1.3, sonno: 1.3, energia: 1, luce: .9, abitudini: .8, pasti: .9, mente: .9 };
  function areas(d) {
    const out = {};
    Object.entries(AREA_PARTS).forEach(([k, parts]) => {
      const have = parts.filter(([c]) => d[c] != null);
      const v = have.length ? clamp(100 - wavg(have.map(([c, w]) => [d[c], w]))) : null;
      out[k] = { l: AREAS[k].l, v, w: AW[k], n: have.length, of: parts.length, crit: have.filter(([c]) => d[c] >= 55).sort((a, b) => d[b[0]] - d[a[0]]).map(([c]) => c) };
    });
    return out;
  }
  const balanceOf = A => wavg(Object.values(A).map(a => [a.v, a.w]));

  const TYPES = {
    mm: { l: 'Allodola decisa', d: 'Orologio molto anticipato: rende al mattino presto e si stanca presto la sera.' },
    m: { l: 'Tendente allodola', d: 'Più efficiente nella prima parte della giornata.' },
    i: { l: 'Intermedio', d: 'Ritmo nella media, si adatta abbastanza bene.' },
    s: { l: 'Tendente gufo', d: 'Carbura più tardi, rende meglio dal pomeriggio.' },
    ss: { l: 'Gufo deciso', d: 'Orologio molto spostato in avanti: la mattina presto fa fatica.' },
    jetlag: { l: 'Jet lag sociale', d: 'Vive su due fusi orari: giorni di lavoro e giorni liberi molto diversi.' },
    corto: { l: 'Dormitore corto per necessità', d: 'Dorme meno di quanto gli servirebbe nei giorni di lavoro e recupera nel weekend.' },
    insonne: { l: 'Sonno difficile', d: 'Fatica ad addormentarsi o a restare addormentato.' },
    sonnolento: { l: 'Sonnolenza di giorno', d: 'Si addormenta facilmente quando non dovrebbe.' },
    serale: { l: 'Serate illuminate', d: 'Schermi e luci forti la sera, poca luce di giorno.' },
    turnista: { l: 'Orologio spostato dai turni', d: 'Turni e notti obbligano l\'orologio a cambiare spesso.' },
    tardivo: { l: 'Mangiatore serale', d: 'Pasti spostati verso sera e notte.' },
    mente: { l: 'Mente accesa a letto', d: 'Pensieri e tensione rimandano il sonno.' },
    equilibrato: { l: 'Ritmo in equilibrio', d: 'Nessuna criticità che spicca: si lavora su obiettivi e prestazione.' }
  };

  /* ---------------- punteggi ---------------- */
  function score(ans, qs) {
    const R = reader(ans, qs), d = {};
    const work = R.ch('w1'), noWork = work === 5;
    const wd = noWork ? 0 : R.num('w2') != null ? Math.max(0, Math.min(7, R.num('w2'))) : 5;
    // orari: addormentamento = spegne la luce + minuti per addormentarsi (MCTQ)
    const latW = R.num('a3'), latF = R.num('b3');
    const onW = add3(R.tm('a2') != null ? R.tm('a2') : R.tm('a1'), latW || 0), onF = add3(R.tm('b2') != null ? R.tm('b2') : R.tm('b1'), latF || 0);
    const mq = onW != null && R.tm('a4') != null && onF != null && R.tm('b4') != null ? CC.mctqCalc(hm(onW), R.raw('a4'), hm(onF), R.raw('b4'), noWork ? 5 : wd) : null;
    const alarmF = R.ch('b6'); // 0 no, 1 a volte, 2 sempre
    const rm = CC.rmeq(Object.fromEntries(CC.RMEQ.map(x => { const i = R.ch(x.k); return [x.k, i >= 0 ? x.o[i][1] : null]; })));
    const parts = [];
    if (mq) parts.push([mq.msfsc, alarmF === 2 ? .8 : alarmF === 1 ? 1.4 : 2]);
    if (rm) parts.push([CC.rmeqToMin(rm.score), 1.5]);
    const extra = [map(R.ch('r6'), [-40, -10, 20, 45]), map(R.ch('r7'), [-40, -10, 20, 45]), map(R.ch('r8'), [20, 5, -10, -25]), map(R.ch('r9'), [35, 15, -5, -25]), map(R.ch('r10'), [-30, -10, 10, 30])].filter(v => v != null);
    let msfsc = parts.length ? parts.reduce((a, p) => a + p[0] * p[1], 0) / parts.reduce((a, p) => a + p[1], 0) : null;
    if (msfsc != null && extra.length) msfsc += extra.reduce((a, b) => a + b, 0) / extra.length * .5; // le domande MEQ in più spostano di poco
    msfsc = msfsc == null ? null : Math.round(msfsc);
    const type = CC.typeOf(msfsc);

    // allineamento
    d.sjl = !noWork && mq ? clamp(SC.sjl(mq.sjl)) : null;
    d.short = mq ? clamp(SC.short(mq.sdw)) : null;
    d.catchup = mq && !noWork ? clamp(SC.catchup(mq.sdf - mq.sdw)) : null;
    d.alarm = map(alarmF, [0, 45, 90]);
    const start = R.tm('w4');
    const late = type === 's' ? 1 : type === 'ss' ? 2 : 0;
    d.mismatch = noWork ? null : wavg([[start == null ? null : late ? lin(start, [[420, 60 + late * 20], [480, 30 + late * 20], [570, late * 10], [600, 0]]) : 10, 1], [mq ? lin(mq.wakeF - mq.wakeW, [[30, 0], [90, 40], [150, 80], [210, 100]]) : null, 1], [map(R.ch('w5'), [50, 0, 40]), .5], [map(R.ch('r9'), [90, 55, 20, 0]), .6]]);
    d.shift = map(work, [0, 0, 40, 75, 85, 0]); if (d.shift != null && R.ch('w3') >= 0) d.shift = clamp(d.shift + [0, 8, 15, 25][R.ch('w3')]);
    // sonno
    const q2 = r => R.mx('q2', r), q2s = r => q2(r) == null ? null : q2(r) * 33.3;
    const latM = latW != null && latF != null ? (latW * wd + latF * (7 - wd)) / 7 : latW != null ? latW : latF;
    d.latency = wavg([[SC.latency(latM), 1.5], [q2s(0), 1]]);
    const waso = R.ch('q3') === 0 ? 0 : R.num('q4');
    d.maint = wavg([[map(R.ch('q3'), [0, 30, 65, 100]), 1], [SC.waso(waso), 1.2], [q2s(1), 1], [q2s(3), 1]]);
    d.quality = wavg([[map(R.ch('q1'), [0, 30, 70, 100]), 1.3], [map(R.ch('q9'), [0, 20, 50, 80, 100]), 1]]);
    // efficienza stimata dalle risposte: sonno / tempo a letto nei giorni di lavoro
    const bedW = R.tm('a1'), wakeW = R.tm('a4'), upW = R.num('a5') || 0;
    let eff = null;
    if (mq && bedW != null && wakeW != null) { const n = CC.night(hm(bedW), hm(add3(wakeW, upW))); if (n) eff = Math.max(30, Math.min(100, Math.round((mq.sdw - (waso || 0)) / n.dur * 100))); }
    // energia
    const e2 = [0, 1, 2, 3, 4].map(r => R.mx('e2', r)).filter(v => v != null);
    d.sleepy = e2.length ? clamp(e2.reduce((a, b) => a + b, 0) / (e2.length * 3) * 100 * 1.15) : null;
    const e1 = SLOTS.map((_, r) => R.mx('e1', r));
    const e1v = e1.filter(v => v != null);
    const day5 = e1.slice(0, 5).filter(v => v != null); // dal risveglio alle 21: la tarda sera bassa è normale
    d.dip = day5.length ? clamp((4 - Math.min(...day5)) * 22 + (2 - day5.reduce((a, b) => a + b, 0) / day5.length) * 12) : null;
    const napT = R.tm('e5');
    d.naps = R.ch('e3') <= 0 ? (R.ch('e3') === 0 ? 0 : null) : wavg([[map(R.ch('e3'), [0, 25, 50, 70]), 1], [map(R.ch('e4'), [0, 30, 70, 100]), 1.2], [napT == null ? null : napT >= 16 * 60 ? 80 : 0, .7]]);
    // luce e ambiente
    const out = R.num('l1'), l2 = R.multi('l2');
    d.light = wavg([[lin(out, [[0, 100], [15, 75], [30, 45], [60, 10], [90, 0]]), 1.3], [R.has('l2') ? (l2.includes(0) ? 0 : l2.includes(4) ? 100 : 60) : null, 1]]);
    d.screens = wavg([[map(R.ch('l3'), [0, 30, 70, 100]), 1.3], [map(R.ch('l4'), [0, 30, 80, 40]), .7], [map(R.ch('l5'), [0, 45, 90]), .7]]);
    d.room = wavg([[map(R.ch('l6'), [0, 0, 70]), 1], [map(R.ch('l5'), [0, 40, 85]), .6], [map(R.ch('l7'), [0, 15, 60]), .6], [q2s(4), .8]]);
    // abitudini
    const caf = R.num('c1'), cafT = R.tm('c2');
    const cafGap = cafT != null && onW != null ? (onW + 1440 - cafT) % 1440 : null; // minuti tra ultimo caffè e sonno
    d.caffeine = caf == null ? null : caf === 0 ? 0 : wavg([[lin(caf, [[1, 0], [3, 20], [5, 60], [7, 100]]), 1], [cafGap == null ? null : lin(cafGap, [[180, 100], [360, 55], [480, 15], [600, 0]]), 1.4]]);
    d.alcohol = R.ch('c3') === 0 ? 0 : wavg([[map(R.ch('c3'), [0, 30, 65, 95]), 1.2], [map(R.ch('c4'), [10, 45, 90]), 1]]);
    d.nicotine = map(R.ch('c5'), [0, 35, 80]);
    // pasti
    const lastW = R.tm('m2'), lastF = R.tm('m3'), firstW = R.tm('m1');
    const gap = (meal, on) => meal == null || on == null ? null : ((on + 1440 - meal) % 1440);
    const gW = gap(lastW, onW), gF = gap(lastF, onF);
    d.lateMeal = wavg([[gW == null ? null : lin(gW, [[60, 100], [120, 70], [180, 25], [210, 0]]), 1.3], [gF == null ? null : lin(gF, [[60, 100], [120, 70], [180, 25], [210, 0]]), .7]]);
    d.mealIrreg = wavg([[map(R.ch('m4'), [0, 20, 70, 100]), 1], [map(R.ch('m5'), [0, 35, 75, 100]), 1.2], [lastW != null && lastF != null ? lin(Math.abs(lastF - lastW), [[30, 0], [90, 45], [150, 90]]) : null, .6]]);
    d.eveHunger = wavg([[map(R.ch('m6'), [0, 45, 90]), 1], [map(R.ch('r8'), [70, 35, 10, 0]), .6]]);
    // mente
    const p1 = [0, 1, 2, 3].map(r => R.mx('p1', r)).filter(v => v != null);
    d.arousal = p1.length ? clamp(p1.reduce((a, b) => a + b, 0) / (p1.length * 4) * 100) : null;
    d.stress = map(R.ch('p2'), [10, 40, 75, 100]);
    // segnali
    const n3 = r => R.mx('n3', r);
    const snore = R.ch('n1');
    d.apnea = wavg([[map(snore, [0, 25, 85, 30]), 1.3], [R.raw('n2') === 'Sì' ? 100 : R.raw('n2') === 'No' ? 0 : null, 1.5], [n3(0) == null ? null : n3(0) * 25, .6], [n3(1) == null ? null : n3(1) * 33, 1], [R.raw('n4') === 'Sì' ? 70 : R.raw('n4') === 'No' ? 0 : null, .6], [d.sleepy, .5]]);
    d.rls = n3(2) == null ? null : n3(2) * 33;

    const flags = [];
    if (R.raw('e6') === 'Sì' || (R.mx('e2', 4) != null && R.mx('e2', 4) >= 2)) flags.push({ k: 'guida', lvl: 'medico', t: 'Colpi di sonno alla guida (o rischio alto di addormentarsi al volante): da far valutare al medico subito, prima di qualsiasi altro intervento.' });
    if (R.raw('n2') === 'Sì' || (snore === 2 && (R.raw('n4') === 'Sì' || (n3(1) || 0) >= 2 || (d.sleepy || 0) >= 60))) flags.push({ k: 'apnee', lvl: 'medico', t: 'Russare forte con pause del respiro o altri segni: possibile apnea notturna, va valutata dal medico (anche il sonno corto e la stanchezza possono dipendere da lì).' });
    const chronic = R.ch('q6') >= 2 && ((d.latency || 0) >= 50 || (d.maint || 0) >= 55);
    if (chronic) flags.push({ k: 'insonnia', lvl: 'medico', t: 'Difficoltà a dormire da più di 3 mesi: possibile insonnia cronica. La prima scelta è la terapia cognitivo-comportamentale (CBT-I) con un professionista del sonno.' });
    if ((d.rls || 0) >= 66) flags.push({ k: 'gambe', lvl: 'medico', t: 'Fastidio alle gambe la sera che passa solo muovendole, spesso: possibile sindrome delle gambe senza riposo, da valutare col medico (anche ferritina).' });
    if (R.ch('q7') === 2) flags.push({ k: 'farmaci', lvl: 'attenzione', t: 'Prende farmaci per dormire prescritti: nessuna modifica all\'integrazione per il sonno senza parlarne col suo medico.' });
    if (R.ch('q7') === 3) flags.push({ k: 'alcol_sonno', lvl: 'attenzione', t: 'Usa l\'alcol per prendere sonno: aiuta ad addormentarsi ma frammenta la seconda parte della notte.' });
    if (work === 3 || work === 4) flags.push({ k: 'turni', lvl: 'attenzione', t: 'Lavoro a turni con notti: orari di pasti, luce e allenamento vanno pianificati turno per turno.' });
    if ((n3(4) || 0) >= 2) flags.push({ k: 'reflusso', lvl: 'attenzione', t: 'Reflusso notturno frequente: cena più leggera e anticipata; se persiste, sentire il medico.' });
    if ((n3(3) || 0) >= 2) flags.push({ k: 'bruxismo', lvl: 'attenzione', t: 'Mandibola tesa o denti doloranti al risveglio: possibile bruxismo, utile il parere del dentista.' });

    const A = areas(d), balance = balanceOf(A);
    // distribuzione dell'energia nella giornata (percentuali, somma 100)
    const energy = {}; if (e1v.length) { const w = e1.map(v => v == null ? 0 : (v + 1) ** 1.5); const tot = w.reduce((a, b) => a + b, 0) || 1; SLOTS.forEach((l, i) => { energy[i] = Math.round(w[i] / tot * 100); }); const diff = 100 - Object.values(energy).reduce((a, b) => a + b, 0); if (diff) { const big = Object.keys(energy).sort((a, b) => energy[b] - energy[a])[0]; energy[big] += diff; } }
    const peak = e1v.length ? SLOTS[e1.indexOf(Math.max(...e1v))] : null;

    // tipi
    const T = [];
    const push = (k, v, thr) => { if (v != null && v >= thr) T.push({ k, over: v - thr }); };
    push('jetlag', d.sjl, 55); push('corto', Math.max(d.short || 0, (d.catchup || 0) - 10), 55); push('insonne', Math.max(d.latency || 0, d.maint || 0), 55);
    push('sonnolento', d.sleepy, 55); push('serale', wavg([[d.screens, 1], [d.light, 1]]), 55); push('turnista', d.shift, 60); push('tardivo', wavg([[d.lateMeal, 1], [d.mealIrreg, 1]]), 55); push('mente', d.arousal, 55);
    T.sort((a, b) => b.over - a.over);
    const types = (type ? [type] : []).concat(T.slice(0, 3).map(x => x.k));
    if (types.length === (type ? 1 : 0) && Object.values(d).some(v => v != null)) types.push('equilibrato');

    const answered = Q.filter(x => x.t !== 'info' && R.has(x.id.slice(3))).length, total = Q.filter(x => x.t !== 'info').length;
    const res = {
      v: VERSION, type, msfsc, rmeq: rm, mctq: mq ? { msw: Math.round(mq.msw), msf: Math.round(mq.msf), msfsc: Math.round(mq.msfsc), sdw: Math.round(mq.sdw), sdf: Math.round(mq.sdf), sjl: Math.round(mq.sjl), onW: Math.round(mq.onW), wakeW: Math.round(mq.wakeW), onF: Math.round(mq.onF), wakeF: Math.round(mq.wakeF) } : null,
      wd, work: map(work, BY.cs_w1.opts), workStart: start == null ? null : hm(start), alarmFree: map(alarmF, BY.cs_b6.opts), lat: latM == null ? null : Math.round(latM), waso: waso == null ? null : Math.round(waso), eff,
      dims: d, areas: A, balance, energy, peak, flags, types, allTypes: T.map(x => x.k), answered, total,
      outdoor: out, caffeine: caf, lastCoffee: cafT == null ? null : hm(cafT), firstMeal: firstW == null ? null : hm(firstW), lastMeal: lastW == null ? null : hm(lastW), lastMealF: lastF == null ? null : hm(lastF),
      trainNow: map(R.ch('t1'), BY.cs_t1.opts), trainBest: map(R.ch('t2'), BY.cs_t2.opts), trainEve: map(R.ch('t3'), BY.cs_t3.opts), wakeCauses: R.multi('q5').map(i => BY.cs_q5.opts[i]), life: R.multi('p3').map(i => BY.cs_p3.opts[i]).filter(x => x !== 'Niente di questo'),
      sleepAid: map(R.ch('q7'), BY.cs_q7.opts), goal: String(R.raw('z1') || '').slice(0, 500), note: String(R.raw('z2') || '').slice(0, 500), cycle: map(R.ch('p5'), BY.cs_p5.opts)
    };
    res.hints = hints(res);
    return res;
  }

  /* dati per il modulo Ritmo circadiano (circ_entries kind 'quest'): così lo screening entra nel calcolo del cronotipo come punto di partenza */
  function questEntry(ans, qs, asgId) {
    const R = reader(ans, qs), sc = score(ans, qs); if (!sc.mctq) return null;
    const o = { wd: sc.wd, sw: hm(sc.mctq.onW), ww: hm(sc.mctq.wakeW), sf: hm(sc.mctq.onF), wf: hm(sc.mctq.wakeF), alF: R.ch('b6') === 2 ? 'si' : 'no', shift: R.ch('w1') === 3 || R.ch('w1') === 4 ? 'si' : 'no', caf: sc.caffeine || 0, out: sc.outdoor || 0, src: 'screening', asg: asgId || null };
    CC.RMEQ.forEach(x => { const i = R.ch(x.k); if (i >= 0) o[x.k] = x.o[i][1]; });
    return o;
  }

  /* ---------------- evoluzione: screening (partenza) + notti dei dispositivi e del diario (oggi) ----------------
     P = CIRCCORE.profile(...) con le notti. Il peso dei dati misurati cresce con il numero di notti (pieno da 21 notti),
     i valori che i dispositivi non misurano restano quelli dello screening. */
  function measured(P) {
    const N = (P && P.nights) || [];
    if (!N.length) return { n: 0 };
    const W = N.filter(n => n.work), F = N.filter(n => !n.work), mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const durOf = n => n.sleep != null ? n.sleep : n.dur;
    const effs = N.filter(n => n.sleep != null && n.dur).map(n => n.sleep / n.dur * 100);
    const part = (P.parts || []).find(p => p.k === 'notti');
    return { n: N.length, nW: W.length, nF: F.length, dev: N.filter(n => n.src === 'w').length,
      sdw: W.length ? mean(W.map(durOf)) : null, sdf: F.length ? mean(F.map(durOf)) : null,
      sjl: P.sjl != null && P.nW >= 2 && P.nF >= 2 ? P.sjl : null, sd: P.sd, eff: effs.length >= 3 ? mean(effs) : null,
      onW: P.nW >= 2 ? P.onW : null, wakeW: P.nW >= 2 ? P.wakeW : null, onF: P.nF >= 2 ? P.onF : null, wakeF: P.nF >= 2 ? P.wakeF : null,
      msfsc: part ? part.est : null };
  }
  function evolve(sc, P, opt) {
    opt = opt || {};
    if (!sc) return null;
    const M = measured(P);
    const w = Math.min(1, (M.n || 0) / (opt.full || 21)); // quota dei dati misurati
    const mix = (b, m) => m == null ? b : b == null ? m : b * (1 - w) + m * w;
    const base = sc.mctq || {};
    const rows = [];
    const row = (k, l, b, m, kind, better) => { const now = mix(b, m); rows.push({ k, l, base: b == null ? null : Math.round(b), dev: m == null ? null : Math.round(m), now: now == null ? null : Math.round(now), kind, better, delta: b != null && now != null ? Math.round(now - b) : null }); };
    row('msfsc', 'Metà del sonno nei giorni liberi (cronotipo)', sc.msfsc, M.msfsc, 'time');
    row('onW', 'Addormentamento nei giorni di lavoro', base.onW, M.onW, 'time');
    row('wakeW', 'Risveglio nei giorni di lavoro', base.wakeW, M.wakeW, 'time');
    row('onF', 'Addormentamento nei giorni liberi', base.onF, M.onF, 'time');
    row('wakeF', 'Risveglio nei giorni liberi', base.wakeF, M.wakeF, 'time');
    row('sdw', 'Sonno nei giorni di lavoro', base.sdw, M.sdw, 'dur', 'up');
    row('sdf', 'Sonno nei giorni liberi', base.sdf, M.sdf, 'dur');
    row('sjl', 'Jet lag sociale', base.sjl, M.sjl, 'dur', 'down');
    row('eff', 'Efficienza del sonno', sc.eff, M.eff, 'pct', 'up');
    row('sd', 'Variabilità della metà del sonno tra notti', null, M.sd, 'dur', 'down');
    const dims = Object.assign({}, sc.dims);
    const r = k => rows.find(x => x.k === k);
    if (r('sjl').now != null && dims.sjl != null) dims.sjl = clamp(SC.sjl(r('sjl').now));
    if (r('sdw').now != null && dims.short != null) dims.short = clamp(SC.short(r('sdw').now));
    if (r('sdw').now != null && r('sdf').now != null && dims.catchup != null) dims.catchup = clamp(SC.catchup(r('sdf').now - r('sdw').now));
    if (M.eff != null) dims.maint = wavg([[sc.dims.maint, 1 - w], [SC.eff(M.eff), w]]);
    if (M.sd != null && M.n >= 7) dims.irregular = clamp(SC.regular(M.sd)); // misurata solo dai dispositivi: entra nell'allineamento
    const A = areas(dims);
    if (dims.irregular != null && A.allineamento.v != null) { const v = A.allineamento.v; A.allineamento.v = clamp(v * (1 - .35 * w) + (100 - dims.irregular) * .35 * w); if (dims.irregular >= 55 && !A.allineamento.crit.includes('irregular')) A.allineamento.crit.push('irregular'); }
    const type = CC.typeOf(r('msfsc').now);
    return { w: Math.round(w * 100), screenPct: Math.round((1 - w) * 100), n: M.n || 0, nDev: M.dev || 0, rows, dims, areas: A, balance: balanceOf(A), balance0: sc.balance, type, type0: sc.type, typeChanged: !!(type && sc.type && type !== sc.type) };
  }
  // andamento settimanale dall'invio dello screening: equilibrio e cronotipo ricalcolati con i dati a quella data
  function timeline(sc, X, from, opt) {
    opt = opt || {}; if (!sc || !from) return [];
    const now = X.now || Date.now(), DAY = 864e5, out = []; const t0 = new Date(String(from).slice(0, 10) + 'T12:00:00').getTime(); if (!isFinite(t0)) return out;
    const step = (opt.step || 7) * DAY;
    for (let t = t0; t <= now + 1; t += step) {
      const cut = CC.isoDay(t);
      const P = CC.profile({ H: (X.H || []).filter(h => h.day <= cut), E: (X.E || []).filter(e => e.day <= cut), L: [], cfg: Object.assign({}, X.cfg, { days: Math.max(28, Math.round((t - t0) / DAY) + 1) }), now: t });
      const ev = evolve(sc, P);
      out.push({ day: cut, balance: ev.balance, w: ev.w, n: ev.n, msfsc: ev.rows[0].now, type: ev.type, sjl: ev.rows.find(x => x.k === 'sjl').now, sdw: ev.rows.find(x => x.k === 'sdw').now });
      if (out.length > 60) break;
    }
    return out;
  }

  /* ---------------- indicazioni ---------------- */
  function hints(r) {
    const H = [], d = r.dims, add = (k, t, x, src) => { if (!H.find(h => h.k === k)) H.push({ k, t, x, src }); };
    const mq = r.mctq || {}, on = mq.onW, wake = mq.wakeW;
    if ((d.light || 0) >= 45) add('luce', 'Luce naturale al mattino', 'Entro un\'ora dal risveglio 20-30 minuti all\'aperto, anche con il cielo coperto (la luce esterna è molte volte quella di casa). Se possibile camminata o colazione vicino alla finestra.', 'light');
    if ((d.screens || 0) >= 45) add('schermi', 'Sera a luci basse', 'Nell\'ora prima di dormire telefono fuori dal letto, luci calde e basse in casa, modalità notte sugli schermi. Camera buia (tende o mascherina).', 'screens');
    if ((d.sjl || 0) >= 45) add('regolare', 'Stessa sveglia anche nel weekend', `Nei giorni liberi sveglia entro un\'ora da quella dei giorni di lavoro${wake != null ? ' (' + hm(wake) + ')' : ''}: il jet lag sociale${mq.sjl != null ? ' di ' + CC.fmtDur(mq.sjl) : ''} si riduce spostando di 15-30 minuti a settimana.`, 'sjl');
    if ((d.short || 0) >= 45) add('durata', 'Più tempo a letto nei giorni di lavoro', `Oggi dorme circa ${CC.fmtDur(mq.sdw)} nei giorni di lavoro. Obiettivo 7-9 ore: anticipare l\'addormentamento di 15 minuti ogni 3-4 giorni, partendo dalla routine serale.`, 'mctq');
    if ((d.caffeine || 0) >= 40 && on != null) add('caffe', `Ultimo caffè entro le ${hm(on + 1440 - 480)}`, 'Caffeina non oltre le 8 ore prima del sonno e al massimo 3-4 caffè al giorno: anche 6 ore prima di dormire tolgono più di un\'ora di sonno.', 'caffeine');
    if ((d.alcohol || 0) >= 40) add('alcol', 'Alcol lontano dal sonno', 'Niente alcol nelle 3 ore prima di dormire e non tutte le sere: fa addormentare prima ma rende la seconda parte della notte più leggera e frammentata.', null);
    if ((d.lateMeal || 0) >= 40 && on != null) add('cena', `Ultimo pasto entro le ${hm(on + 1440 - 180)}`, 'Cena almeno 3 ore prima di dormire, più leggera e con i carboidrati del giorno spostati verso i pasti dopo l\'allenamento. Mangiare tardi è legato a minor perdita di peso a parità di dieta.', 'meals');
    if ((d.mealIrreg || 0) >= 45) add('pasti_orari', 'Pasti a orari fissi', 'Primo e ultimo pasto alla stessa ora (±30 minuti) anche nei giorni liberi: anche il cibo sincronizza gli orologi del corpo.', 'meals');
    if ((d.latency || 0) >= 50 || (d.arousal || 0) >= 55) add('addormentarsi', 'Routine per staccare', 'Letto solo per dormire: se dopo 20 minuti non dormi, alzati e torna quando hai sonno. 10 minuti prima di cena per scrivere i pensieri della giornata e la lista di domani.', 'insomnia');
    if ((d.naps || 0) >= 45) add('pisolino', 'Sonnellini brevi e presto', 'Massimo 20-30 minuti e non dopo le 15: i sonnellini lunghi o tardi rubano sonno alla notte.', null);
    if ((d.room || 0) >= 45) add('camera', 'Camera fresca e buia', 'Camera intorno ai 18-19 °C, buio completo, eventuali tappi per le orecchie; se il partner russa o si muove, valutare coperte separate.', null);
    if ((d.mismatch || 0) >= 50 && (r.type === 's' || r.type === 'ss')) add('gufo', 'Gufo con orari da allodola', 'Luce forte appena sveglio, colazione proteica, attività fisica non intensa al mattino; compiti impegnativi e allenamenti più duri nel pomeriggio. Anticipare il sonno a piccoli passi, non tutto insieme.', 'meq');
    if (r.type) add('allenamento', 'Allenamento nella fascia giusta', r.type === 'mm' || r.type === 'm' ? 'Rende meglio tra mattina e primo pomeriggio: gli allenamenti duri lì, la sera solo attività leggera.' : r.type === 'i' ? 'Fascia migliore a metà giornata o primo pomeriggio; evitare allenamenti intensi nelle 2-3 ore prima di dormire.' : 'Rende meglio dal tardo pomeriggio: allenamenti duri dopo le 16, ma finire almeno 2-3 ore prima di dormire.', 'train');
    if ((d.shift || 0) >= 60) add('turni', 'Piano per i turni', 'Prima delle notti un sonnellino di 60-90 minuti nel pomeriggio; durante il turno luce forte, pasto principale prima di iniziare e spuntino leggero a metà; al rientro occhiali scuri e camera completamente buia.', null);
    return H;
  }

  /* ---------------- testi per l'AI ---------------- */
  const lvl = v => v == null ? 'non rilevato' : v >= 67 ? 'alto' : v <= 33 ? 'basso' : 'medio';
  const CRITL = { irregular: 'orari irregolari tra una notte e l\'altra (dai dispositivi)' };
  const critL = c => DIMS[c] ? DIMS[c].l : CRITL[c] || c;
  // NB: niente valori dei dispositivi (i termini Oura vietano di passarli ai modelli AI): solo le risposte dello screening
  function summary(r) {
    if (!r) return null;
    const crit = {}; Object.keys(DIMS).forEach(k => { if (r.dims[k] != null) crit[DIMS[k].l] = r.dims[k] + '/100 (' + lvl(r.dims[k]) + ')'; });
    const mq = r.mctq;
    const o = {
      cronotipo: r.type ? TYPES[r.type].l : 'non calcolato', rmeq: r.rmeq ? r.rmeq.score + '/25' : null,
      orari: mq ? { addormentamento_lavoro: hm(mq.onW), risveglio_lavoro: hm(mq.wakeW), addormentamento_liberi: hm(mq.onF), risveglio_liberi: hm(mq.wakeF), sonno_lavoro: CC.fmtDur(mq.sdw), sonno_liberi: CC.fmtDur(mq.sdf), jet_lag_sociale: CC.fmtDur(mq.sjl), meta_sonno_liberi_corretta: hm(r.msfsc) } : null,
      lavoro: r.work, inizio_lavoro: r.workStart, sveglia_nei_liberi: r.alarmFree, minuti_per_addormentarsi: r.lat, minuti_svegli_di_notte: r.waso, efficienza_stimata: r.eff == null ? null : r.eff + '%',
      tipi: r.types.map(k => TYPES[k] ? TYPES[k].l : k), criticita: crit,
      equilibrio_globale: r.balance == null ? null : r.balance + '%',
      aree_equilibrio: Object.fromEntries(Object.values(r.areas).filter(a => a.v != null).map(a => [a.l, a.v + '%' + (a.crit.length ? ' (critico: ' + a.crit.map(critL).join(', ') + ')' : '')])),
      energia_nella_giornata: Object.fromEntries(Object.entries(r.energy || {}).map(([i, v]) => [SLOTS[i], v + '%'])), momento_migliore: r.peak,
      minuti_all_aperto: r.outdoor, caffe_al_giorno: r.caffeine, ultimo_caffe: r.lastCoffee, primo_pasto: r.firstMeal, ultimo_pasto: r.lastMeal, ultimo_pasto_liberi: r.lastMealF,
      allenamento: { quando: r.trainNow, quando_rende_meglio: r.trainBest, sonno_dopo_allenamento_serale: r.trainEve },
      cause_risvegli: r.wakeCauses, periodo_di_vita: r.life, aiuti_per_dormire: r.sleepAid, ciclo: r.cycle,
      obiettivo_del_cliente: r.goal || null, segnali_da_valutare: r.flags.map(f => f.t), indicazioni_calcolate: r.hints.map(h => h.t + ': ' + h.x)
    };
    return o;
  }

  const API = { VERSION, KIND, TITLE, INTRO, SOURCES, DIMS, AREAS, AREA_PARTS, TYPES, SLOTS, CRITL, critL, questions, template, score, areas, evolve, measured, timeline, questEntry, hints, summary, reader, lvl };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.CSCORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
