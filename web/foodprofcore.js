/* Screening del profilo alimentare: domande, punteggi, tipi, indicazioni per il piano (window.FPCORE, anche in Node).
   Il questionario usa il motore dei questionari (forms2.js): scelte, tabelle, torta, classifica, domande condizionali.
   Gli id delle domande sono fissi (fp_…): i punteggi li leggono da lì, anche se il coach cambia il testo.
   Le domande sono scritte da noi sui costrutti della letteratura (non sono copie dei questionari validati):
   modalità e velocità di consumo, texture e "mouth behavior", motivazioni (pienezza o gusto), fame e sazietà (AEBQ),
   alimentazione emotiva ed esterna (DEBQ), controllo cognitivo e perdita di controllo (TFEQ-R18), voglie (FCQ-T-r),
   neofobia e selettività. Lo screening non fa diagnosi: i segnali clinici vanno al medico. */
(function (root) {
  const VERSION = 2;
  const KIND = 'profilo_alim';
  const TITLE = 'Screening del profilo alimentare';
  const INTRO = 'Una ventina di minuti, senza risposte giuste o sbagliate. Servono al tuo coach per capire come mangi, cosa ti piace in bocca e cosa cerchi nel cibo, e per costruire un piano su misura. Le risposte le vede solo il tuo coach.';
  const F5 = ['Mai', 'Raramente', 'A volte', 'Spesso', 'Sempre'];
  const L5 = ['Lo evito', 'Non mi piace', 'Neutro', 'Mi piace', 'Lo adoro'];

  const SOURCES = {
    spoon: { t: 'Eating with a smaller spoon decreases bite size, eating rate and ad libitum food intake in healthy young males (Br J Nutr, 2018)', u: 'https://pubmed.ncbi.nlm.nih.gov/30153875/' },
    texture: { t: 'Forde e Bolhuis, Interrelations Between Food Form, Texture, and Matrix Influence Energy Intake and Metabolic Responses (Curr Nutr Rep, 2022)', u: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9174310/' },
    mouth: { t: 'Jeltema, Beckley e Vahalik, Model for understanding consumer textural food choice (Food Sci Nutr, 2015)', u: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4431788/' },
    aebq: { t: 'Hunot e colleghi, Adult Eating Behaviour Questionnaire (Appetite, 2016)', u: 'https://pubmed.ncbi.nlm.nih.gov/27215837/' },
    debq: { t: 'van Strien e colleghi, Dutch Eating Behaviour Questionnaire (alimentazione emotiva, esterna, restrittiva)', u: 'https://www.hogrefe.com/nl/debq' },
    tfeq: { t: 'TFEQ-R18, versione italiana validata: controllo cognitivo, alimentazione incontrollata ed emotiva (2024)', u: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10894126/' },
    fcq: { t: 'Meule e colleghi, Food Cravings Questionnaire-Trait-reduced (Front Psychol, 2014)', u: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3940888/' },
    satiety: { t: 'Holt e colleghi, A satiety index of common foods (Eur J Clin Nutr, 1995)', u: 'https://agris.fao.org/search/en/records/65dfbe3a63b8185d9cae7996' },
    attent: { t: 'Robinson e colleghi, Eating attentively: revisione sistematica e meta-analisi (Am J Clin Nutr, 2013)', u: 'https://pubmed.ncbi.nlm.nih.gov/23446890/' }
  };

  /* ---------------- domande ---------------- */
  const Q = [];
  const add = (id, t, q, extra) => { const x = Object.assign({ id: 'fp_' + id, t, q, opts: [], req: false }, extra || {}); Q.push(x); return x; };
  const has = (id, val) => ({ qid: 'fp_' + id, op: 'has', val });
  const eq = (id, val) => ({ qid: 'fp_' + id, op: 'eq', val });
  const neq = (id, val) => ({ qid: 'fp_' + id, op: 'neq', val });
  const cond = (list, logic) => { const o = { cond: list[0], conds: list }; if (list.length > 1) o.logic = logic || 'all'; return o; };

  add('s1', 'info', '1 · Come mangi', { help: 'Posate, bocconi, velocità e dove mangi.' });
  add('m1', 'multi', 'Con cosa mangi di solito i pasti principali?', { opts: ['Forchetta e coltello', 'Solo forchetta', 'Cucchiaio', 'Con le mani', 'Bacchette', 'Dipende dal piatto'], req: true });
  add('m1b', 'multi', 'Cosa mangi più spesso con le mani?', Object.assign({ opts: ['Pizza e focacce', 'Panini e piadine', 'Frutta', 'Snack, patatine, cracker', 'Carne con l\'osso', 'Pane, anche per la scarpetta', 'Frutta secca', 'Dolci e biscotti', 'Quasi tutto'] }, cond([has('m1', 'Con le mani')])));
  add('m1c', 'choice', 'Quando mangi con le mani, ti accorgi di quanto stai mangiando?', Object.assign({ opts: ['Sì, sempre', 'A volte', 'Quasi mai'] }, cond([has('m1', 'Con le mani')])));
  add('m2', 'choice', 'Che dimensione hanno le posate che usi di solito?', { opts: ['Grandi (cucchiaio da portata, forchettone)', 'Normali', 'Piccole (cucchiaino, forchetta da dolce)', 'Non ci faccio caso'] });
  add('m3', 'choice', 'Com\'è di solito il tuo boccone?', { opts: ['Piccolo', 'Medio', 'Grande', 'Molto grande, mi riempio la bocca'], req: true });
  add('m4', 'choice', 'Quanto dura di solito un pasto principale?', { opts: ['Meno di 5 minuti', '5-10 minuti', '10-20 minuti', '20-30 minuti', 'Più di 30 minuti'], req: true });
  add('m5', 'choice', 'A tavola con altri, di solito finisci', { opts: ['Per primo', 'Più o meno insieme agli altri', 'Per ultimo', 'Mangio quasi sempre da solo'] });
  add('m6', 'matrix', 'Quanto spesso ti succede?', { opts: ['Mando giù il boccone prima di averlo masticato bene', 'Preparo il boccone successivo con la bocca ancora piena', 'Appoggio la posata tra un boccone e l\'altro', 'Faccio il bis o mi servo una seconda porzione', 'Finisco tutto quello che ho nel piatto anche se sono sazio', 'Mangio direttamente dalla confezione', 'Bevo acqua o altro durante il pasto'], cols: F5, req: true });
  add('m7', 'multi', 'Dove mangi di solito?', { opts: ['A tavola, seduto', 'Davanti a TV o computer', 'Con il telefono in mano', 'Alla scrivania mentre lavoro', 'In piedi o di corsa', 'In auto o sui mezzi'], req: true });
  add('m7b', 'choice', 'Quanti pasti a settimana fai con una distrazione (schermo, lavoro, guida)?', Object.assign({ opts: ['1-3', '4-7', '8-14', 'Quasi tutti'] }, cond([has('m7', 'Davanti a TV o computer'), has('m7', 'Con il telefono in mano'), has('m7', 'Alla scrivania mentre lavoro'), has('m7', 'In piedi o di corsa'), has('m7', 'In auto o sui mezzi')], 'any')));
  add('m8', 'choice', 'Di solito cosa mangi per primo nel piatto?', { opts: ['Verdure', 'Proteine (carne, pesce, uova, legumi)', 'Carboidrati (pasta, pane, riso, patate)', 'Quello che mi piace di più', 'Mescolo tutto, non ci faccio caso'] });
  add('m9', 'choice', 'Che piatti usi di solito?', { opts: ['Piatti grandi e ben pieni', 'Piatti normali', 'Piatti piccoli o ciotole', 'Spesso niente piatto (confezioni, al volo)'] });

  add('s2', 'info', '2 · Consistenze e sensazioni in bocca', { help: 'Croccante, morbido, asciutto e pastoso: cosa ti piace sentire mentre mastichi.' });
  const TEX = [['cro', 'Croccante (patatine, cracker, grissini, mele)'], ['fri', 'Friabile (biscotti secchi, fette biscottate)'], ['dur', 'Duro da rompere (frutta secca intera, crosta del pane, torrone)'], ['gom', 'Gommoso, da masticare a lungo (carne, caramelle gommose, polpo)'], ['mor', 'Morbido e cremoso (yogurt, budino, purè, mozzarella)'], ['liq', 'Liquido o semiliquido (zuppe, vellutate, frullati)'], ['pas', 'Asciutto e pastoso, che "si ferma in gola" (patate lesse, burro d\'arachidi, castagne, tuorlo sodo, pane secco)'], ['suc', 'Succoso e acquoso (anguria, arance, pomodori)'], ['unt', 'Untuoso o grasso (fritti, formaggi molli, salumi)'], ['fib', 'Fibroso (verdure crude, sedano, carne filacciosa)'], ['mis', 'Consistenze miste nello stesso boccone (insalata con crostini, yogurt con granola)']];
  add('t1', 'matrix', 'Quanto ti piacciono queste consistenze?', { opts: TEX.map(x => x[1]), cols: L5, req: true });
  add('t2', 'choice', 'Hai in bocca una caramella dura. Cosa fai, d\'istinto?', { opts: ['La mordo e la frantumo subito', 'La mastico a lungo', 'La succhio finché si scioglie', 'La schiaccio con la lingua contro il palato'], req: true, help: 'Serve a capire il tuo modo naturale di usare la bocca mentre mangi.' });
  add('t3', 'choice', 'Cosa ti dà più soddisfazione mentre mangi?', { opts: ['Il rumore e la rottura (crunch)', 'Masticare a lungo', 'Una consistenza che si scioglie in bocca', 'Sentire la bocca piena', 'Il sapore: la consistenza conta poco'] });
  add('t4', 'choice', 'I cibi asciutti o pastosi (patate, burro d\'arachidi, pane secco, castagne) ti restano in gola o ti danno fastidio a deglutire?', { opts: ['Mai', 'A volte', 'Spesso'], req: true });
  add('t4a', 'multi', 'Come rimedi?', Object.assign({ opts: ['Bevo acqua mentre mangio', 'Aggiungo salse, olio o condimenti', 'Li mangio insieme a cibi umidi', 'Li evito', 'Non faccio niente'] }, cond([neq('t4', 'Mai')])));
  add('t4b', 'yesno', 'Ti capita di fare fatica a deglutire anche i liquidi, o di tossire e andare di traverso spesso?', Object.assign({ help: 'Se sì, è un segnale da far valutare al medico, non una preferenza.' }, cond([neq('t4', 'Mai')])));
  add('t5', 'choice', 'Temperatura preferita dei pasti', { opts: ['Molto caldi', 'Tiepidi', 'Freddi', 'Indifferente'] });
  add('t6', 'choice', 'Piccante', { opts: ['Non lo sopporto', 'Poco', 'Mi piace', 'Più è piccante meglio è'] });
  add('t7', 'rank', 'Metti in ordine i sapori che cerchi di più (il primo è quello che cerchi di più)', { opts: ['Dolce', 'Salato', 'Sapido-umami (parmigiano, sugo, brodo)', 'Acido', 'Amaro', 'Grasso-cremoso', 'Piccante'] });
  add('t8', 'choice', 'Quanto ti piace il dolce molto intenso (cioccolato al latte, bibite zuccherate)?', { opts: ['Mi stanca subito', 'Mi piace con moderazione', 'Più è dolce meglio è'] });
  add('t9', 'yesno', 'Hai problemi a masticare (denti, protesi, apparecchio, dolore alla mandibola)?');
  add('t9a', 'text', 'Quale problema?', cond([eq('t9', 'Sì')]));

  add('s3', 'info', '3 · Cosa cerchi nel cibo', { help: 'Pienezza dello stomaco, piacere del gusto, conforto, abitudine.' });
  add('c1', 'alloc', 'Quando mangi, cosa cerchi? Dividi 100 punti tra queste voci', { opts: ['Sentire lo stomaco pieno', 'Il piacere del gusto', 'Energia per la giornata', 'Conforto, calmarmi', 'Stare in compagnia', 'Abitudine, è l\'ora', 'Fare una cosa sana'], req: true });
  add('c2', 'choice', 'A fine pasto ti senti soddisfatto quando…', { opts: ['Ho la pancia piena, quasi tesa', 'Ho sentito un sapore che mi è piaciuto davvero', 'Ho mangiato il giusto, anche se leggero', 'Ho chiuso con qualcosa di dolce', 'Mai del tutto: avrei sempre voglia di altro'], req: true });
  add('c4', 'choice', 'Quella sensazione di pancia piena per te è', Object.assign({ opts: ['Piacevole, la cerco', 'Necessaria: senza non riesco a smettere', 'A volte fastidiosa, ma mi capita lo stesso'] }, cond([eq('c2', 'Ho la pancia piena, quasi tesa')])));
  add('c7', 'choice', 'Cosa ti manca di solito a fine pasto?', Object.assign({ opts: ['Qualcosa di dolce', 'Qualcosa di croccante o salato', 'Quantità: ho ancora fame', 'Non lo so, è voglia di continuare'] }, cond([eq('c2', 'Mai del tutto: avrei sempre voglia di altro')])));
  add('c3', 'choice', 'Se dovessi scegliere', { opts: ['Un piatto grande e leggero (tanta verdura, minestra)', 'Un piatto piccolo ma molto saporito', 'Non saprei'] });
  add('c5', 'choice', 'Dopo un pasto abbondante ma leggero (verdure, minestra, insalatona) quanto resti sazio?', { opts: ['Meno di 1 ora', '1-2 ore', '2-3 ore', 'Più di 3 ore'] });
  add('c6', 'choice', 'Quando hai fame, cosa ti sazia di più?', { opts: ['Pane, pasta, riso, patate', 'Carne, pesce, uova', 'Dolci', 'Frutta e verdura', 'Latticini', 'Bevande (caffè, bibite)'] });

  add('s4', 'info', '4 · Fame e sazietà', { help: 'Come senti la fame e quando ti fermi.' });
  add('f1', 'matrix', 'Quanto ti rispecchiano queste frasi?', { opts: ['Mi accorgo bene di quando ho fame', 'Mi accorgo di essere sazio prima di finire il piatto', 'Mi riempio in fretta', 'Mangio più lentamente degli altri', 'Se salto un pasto divento nervoso o irritabile', 'Arrivo ai pasti con una fame fortissima', 'Se vedo o sento l\'odore di qualcosa di buono mi viene voglia di mangiarlo, anche se ho appena mangiato', 'Penso al cibo anche quando non ho fame', 'Mangiare è uno dei piaceri più grandi della mia giornata', 'Continuo a mangiare anche quando sono già pieno', 'Quando inizio un cibo che mi piace faccio fatica a fermarmi', 'Ho voglia di mangiare qualcosa quasi sempre'], cols: F5, req: true });

  add('s5', 'info', '5 · Emozioni e controllo', { help: 'Rispondi pensando agli ultimi tre mesi.' });
  add('e1', 'choice', 'Ti capita di mangiare per stress, noia, tristezza o per premiarti?', { opts: ['Mai', 'Raramente', 'A volte', 'Spesso', 'Quasi sempre'], req: true });
  add('e2', 'matrix', 'Quanto spesso mangi…', Object.assign({ opts: ['quando sei stressato o nervoso', 'quando sei annoiato', 'quando sei triste o giù', 'quando sei stanco', 'per premiarti dopo una giornata pesante', 'quando sei felice o festeggi'], cols: F5, req: true }, cond([neq('e1', 'Mai')])));
  add('e3', 'multi', 'In quali momenti succede di più?', Object.assign({ opts: ['Pomeriggio', 'Dopo cena, la sera', 'Di notte', 'Nel weekend', 'Appena finito il lavoro', 'Prima del ciclo', 'Dopo una discussione'] }, cond([neq('e1', 'Mai')])));
  add('e4', 'choice', 'Quando sei molto stressato, il tuo appetito', { opts: ['Aumenta', 'Resta uguale', 'Diminuisce, mangio meno'] });
  add('e5', 'matrix', 'Quanto ti rispecchiano queste frasi?', { opts: ['Controllo di proposito le porzioni per non prendere peso', 'Evito alcuni cibi perché "fanno ingrassare"', 'Conto calorie o macro', 'Se "sgarro" mi sento in colpa', 'Se sgarro un pasto penso "ormai la giornata è andata" e mangio di più', 'Mi concedo cibi che mi piacciono senza sensi di colpa', 'Mangio di nascosto'], cols: F5, req: true });
  add('e6', 'choice', 'Ti capita di mangiare una grande quantità di cibo in poco tempo, sentendo di non riuscire a fermarti?', { opts: ['Mai', 'Meno di una volta al mese', '1-3 volte al mese', 'Una volta a settimana o più'], req: true });
  add('e7', 'multi', 'Dopo questi episodi ti capita di…', Object.assign({ opts: ['Saltare i pasti successivi', 'Fare molta più attività fisica per compensare', 'Vomitare', 'Usare lassativi o diuretici', 'Niente di questo'], help: 'Le risposte le vede solo il tuo coach.' }, cond([neq('e6', 'Mai'), neq('e6', 'Meno di una volta al mese')], 'all')));
  add('e8', 'choice', 'Ti capita di svegliarti di notte e mangiare?', { opts: ['Mai', 'Qualche volta', 'Spesso'] });

  add('s6', 'info', '6 · Voglie e gusti', { help: 'Le voglie, i cibi nuovi, quelli che ami e quelli che non sopporti.' });
  add('v1', 'choice', 'Hai voglie forti di un cibo preciso?', { opts: ['Mai', 'A volte', 'Spesso', 'Ogni giorno'], req: true });
  add('v2', 'multi', 'Di cosa?', Object.assign({ opts: ['Dolci', 'Cioccolato', 'Salato (patatine, snack)', 'Pane, pizza, focaccia', 'Formaggi', 'Carne', 'Fritti', 'Bibite zuccherate', 'Alcol', 'Caffè'] }, cond([neq('v1', 'Mai')])));
  add('v3', 'multi', 'Quando arrivano?', Object.assign({ opts: ['Mattina', 'Primo pomeriggio', 'Tardo pomeriggio', 'Sera', 'Notte', 'Quando sono stanco', 'Prima del ciclo'] }, cond([neq('v1', 'Mai')])));
  add('v4', 'matrix', 'Quanto ti rispecchiano queste frasi?', { opts: ['Assaggio volentieri cibi che non conosco', 'Diffido dei cibi che non ho mai provato', 'Mangio quasi sempre le stesse cose', 'Molti cibi non mi piacciono'], cols: F5 });
  add('v5', 'long', 'Cibi che proprio non sopporti (anche per consistenza o odore)');
  add('v6', 'long', 'Cibi a cui non rinunceresti mai');

  add('s7', 'info', '7 · Ritmo e organizzazione');
  add('o1', 'number', 'Quanti pasti fai di solito al giorno, spuntini compresi?', { min: 1, max: 12 });
  add('o2', 'choice', 'Colazione', { opts: ['Ogni giorno', 'A volte', 'Mai'] });
  add('o3', 'choice', 'Spizzichi tra un pasto e l\'altro?', { opts: ['Mai', '1-2 volte al giorno', '3 o più volte al giorno', 'Di continuo'] });
  add('o4', 'time', 'A che ora fai di solito l\'ultimo pasto?');
  add('o5', 'choice', 'Quanti pasti a settimana mangi fuori o ordini?', { opts: ['0-1', '2-4', '5-7', 'Più di 7'] });
  add('o6', 'choice', 'Chi cucina di solito?', { opts: ['Io', 'Un familiare', 'Mensa o ristorante', 'Piatti pronti o surgelati'] });
  add('o7', 'choice', 'Quanto tempo hai per cucinare nei giorni feriali?', { opts: ['Meno di 10 minuti', '10-20 minuti', '20-40 minuti', 'Più di 40 minuti'] });
  add('o8', 'multi', 'Dopo i pasti ti senti spesso', { opts: ['Bene', 'Gonfio', 'Pesante', 'Assonnato', 'Ancora affamato', 'Con acidità o reflusso'] });

  add('s9', 'info', '8 · La tua storia con il cibo', { help: 'Diete passate, famiglia, momento di vita: aiutano il coach a capire da dove parti.' });
  add('h1', 'choice', 'Quante diete hai fatto nella tua vita?', { opts: ['Nessuna', '1-2', '3-5', 'Più di 5', 'Ho perso il conto'], req: true });
  add('h2', 'multi', 'Che tipo di diete?', Object.assign({ opts: ['Con nutrizionista o dietologo', 'Trovate online o sulle riviste', 'Contando calorie con un\'app', 'Digiuno intermittente', 'Low carb o chetogenica', 'Pasti sostitutivi o beveroni', 'Farmaci o integratori dimagranti', 'Fai da te, saltando i pasti'] }, cond([neq('h1', 'Nessuna')])));
  add('h3', 'choice', 'Di solito come sono andate?', Object.assign({ opts: ['Ho raggiunto l\'obiettivo e l\'ho mantenuto', 'Ho perso peso ma l\'ho ripreso', 'Ho ripreso più di quanto avevo perso', 'Le ho abbandonate presto', 'Non hanno funzionato'] }, cond([neq('h1', 'Nessuna')])));
  add('h4', 'choice', 'Negli ultimi anni il tuo peso è stato', { opts: ['Stabile', 'Su e giù più volte (oltre 5 kg)', 'In salita', 'In discesa'] });
  add('h5', 'matrix', 'Da piccolo, in famiglia…', { opts: ['Bisognava finire tutto quello che c\'era nel piatto', 'Il cibo era un premio o una consolazione', 'I pasti si facevano insieme, a tavola', 'Si parlava spesso di diete o di peso', 'Un genitore limitava o controllava quello che mangiavi'], cols: F5 });
  add('h6', 'choice', 'Come vivi oggi il tuo corpo e il tuo peso?', { opts: ['Sereno', 'Abbastanza bene', 'Mi pesa, ci penso spesso', 'Mi crea molto disagio'] });
  add('h7', 'choice', 'Quanto stress hai in questo periodo della tua vita?', { opts: ['Poco', 'Medio', 'Alto', 'Molto alto'] });
  add('h8', 'choice', 'Quanto ti senti pronto a cambiare qualcosa adesso?', { opts: ['Pronto, voglio iniziare subito', 'Pronto, ma ho paura di non farcela', 'Ci sto pensando', 'Non adesso'] });
  add('h9', 'long', 'Nelle esperienze passate, cosa ha funzionato e cosa no?');
  add('h10', 'long', 'Ci sono momenti della tua vita che hanno cambiato il tuo modo di mangiare (trasloco, lavoro, figli, lutti, malattie)?');
  add('s8', 'info', '9 · Per finire');
  add('z1', 'long', 'Cosa vorresti cambiare nel tuo modo di mangiare?');
  add('z2', 'long', 'C\'è altro che il tuo coach dovrebbe sapere?');

  const BY = Object.fromEntries(Q.map(x => [x.id, x]));
  const questions = () => JSON.parse(JSON.stringify(Q));
  const template = () => ({ title: TITLE, kind: KIND, intro: INTRO, questions: questions() });

  /* ---------------- lettura risposte (tollera testi cambiati dal coach: si va per posizione) ---------------- */
  function reader(ans, qs) {
    ans = ans || {}; const QM = {}; (qs || []).forEach(x => { if (x && x.id) QM[x.id] = x; });
    const qOf = id => QM['fp_' + id] || BY['fp_' + id];
    const raw = id => ans['fp_' + id];
    const idx = (id, v) => { if (v == null || v === '') return -1; const a = qOf(id), b = BY['fp_' + id]; let i = a ? (a.opts || []).indexOf(v) : -1; if (i < 0 && b) i = (b.opts || []).indexOf(v); return i; };
    const ch = id => idx(id, raw(id)); // indice della scelta singola, -1 se manca
    const multi = id => { const v = raw(id); const arr = Array.isArray(v) ? v : v == null || v === '' ? [] : [v]; return arr.map(x => idx(id, x)).filter(i => i >= 0); };
    const cols = id => { const a = qOf(id), b = BY['fp_' + id]; return (a && a.cols && a.cols.length ? a.cols : b.cols) || []; };
    const mx = (id, r) => { const a = qOf(id), b = BY['fp_' + id], v = raw(id) || {}; const rowA = a && (a.opts || [])[r], rowB = (b.opts || [])[r];
      const val = v[rowA] != null ? v[rowA] : v[rowB]; if (val == null) return null; let i = cols(id).indexOf(val); if (i < 0) i = (b.cols || []).indexOf(val); return i < 0 ? null : i; };
    const alloc = (id, k) => { const a = qOf(id), b = BY['fp_' + id], v = raw(id) || {}; const n = v[(a && a.opts || [])[k]] != null ? v[(a.opts || [])[k]] : v[(b.opts || [])[k]]; const x = +n; return Number.isFinite(x) ? x : null; };
    const rank = id => { const v = raw(id); if (!Array.isArray(v)) return []; return v.map(x => idx(id, x)).filter(i => i >= 0); };
    return { raw, ch, multi, mx, alloc, rank, has: id => { const v = raw(id); return v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length); } };
  }

  // media pesata di contributi [valore 0-100 | null, peso]
  const wavg = parts => { let s = 0, w = 0; parts.forEach(([v, k]) => { if (v != null && Number.isFinite(v)) { s += v * (k == null ? 1 : k); w += (k == null ? 1 : k); } }); return w ? Math.round(s / w) : null; };
  const map = (i, arr) => i >= 0 && i < arr.length ? arr[i] : null;
  const fq = v => v == null ? null : v * 25; // 0-4 -> 0-100
  const rev = v => v == null ? null : 100 - v * 25;

  const DIMS = {
    speed: { l: 'Velocità del pasto', d: 'Pasti brevi, bocconi grandi, poca masticazione.', hi: 'veloce', lo: 'lento' },
    volume: { l: 'Ricerca di pienezza', d: 'Quanto conta sentire lo stomaco pieno.', hi: 'alta', lo: 'bassa' },
    hedonic: { l: 'Piacere del gusto', d: 'Quanto il sapore guida le scelte e il pensiero del cibo.', hi: 'alto', lo: 'basso' },
    satiety: { l: 'Segnali di sazietà', d: 'Quanto si accorge di fame e sazietà.', hi: 'chiari', lo: 'deboli' },
    hunger: { l: 'Fame intensa', d: 'Fame forte, irritabilità a digiuno, spizzicare.', hi: 'alta', lo: 'bassa' },
    external: { l: 'Reattività agli stimoli', d: 'Mangia perché vede, sente o ha il cibo davanti.', hi: 'alta', lo: 'bassa' },
    emotional: { l: 'Alimentazione emotiva', d: 'Mangia per stress, noia, tristezza o premio.', hi: 'alta', lo: 'bassa' },
    disinhib: { l: 'Fatica a fermarsi', d: 'Continua anche se pieno, perde il controllo.', hi: 'alta', lo: 'bassa' },
    restraint: { l: 'Controllo consapevole', d: 'Porzioni controllate, cibi evitati, conta calorie.', hi: 'alto', lo: 'basso' },
    rigid: { l: 'Rigidità e sensi di colpa', d: 'Tutto o niente, colpa dopo lo sgarro.', hi: 'alta', lo: 'bassa' },
    distract: { l: 'Pasti distratti', d: 'Mangia davanti a schermi, lavorando o di corsa.', hi: 'spesso', lo: 'raramente' },
    neophobia: { l: 'Selettività', d: 'Diffidenza verso cibi nuovi, poca varietà.', hi: 'alta', lo: 'bassa' },
    craving: { l: 'Voglie', d: 'Voglie forti di cibi precisi.', hi: 'forti', lo: 'rare' },
    diethist: { l: 'Peso delle diete passate', d: 'Tante diete, effetto yo-yo, peso ripreso.', hi: 'alto', lo: 'basso' },
    family: { l: 'Imprinting familiare', d: 'Piatto da finire, cibo-premio, diete e controllo in famiglia.', hi: 'forte', lo: 'debole' },
    bodyimg: { l: 'Disagio verso il corpo', d: 'Quanto pesa oggi il rapporto con corpo e peso.', hi: 'alto', lo: 'basso' },
    stress: { l: 'Stress del periodo', d: 'Carico di stress attuale.', hi: 'alto', lo: 'basso' },
    readiness: { l: 'Prontezza al cambiamento', d: 'Quanto si sente pronto a cambiare adesso.', hi: 'alta', lo: 'bassa' }
  };
  /* aree di equilibrio (100 = nessuna criticità) e motori che spingono a mangiare */
  const AREAS = {
    psico: { l: 'Psicologica ed emotiva', d: 'Emozioni, controllo, sensi di colpa, voglie, rapporto col corpo, stress.' },
    fisio: { l: 'Fame e sazietà', d: 'Come arriva la fame, quando si sente sazio, quanto volume serve.' },
    pratica: { l: 'Comportamento a tavola', d: 'Velocità, bocconi, distrazioni, reazione agli stimoli.' },
    sensoriale: { l: 'Gusto e consistenze', d: 'Peso del piacere, varietà accettata, consistenze difficili.' },
    organizzazione: { l: 'Ritmo e organizzazione', d: 'Colazione, spuntini, pasti fuori, tempo per cucinare, digestione.' },
    storia: { l: 'Storia e vissuto', d: 'Diete passate, effetto yo-yo, abitudini di famiglia.' }
  };
  const DRIVERS = { fame: 'Fame e bisogno fisico', pienezza: 'Pienezza dello stomaco', gusto: 'Gusto e piacere', emozioni: 'Emozioni', stimoli: 'Stimoli e abitudine', regole: 'Regole e controllo' };
  const TEXG = { croccante: ['cro', 'fri', 'dur'], morbido: ['mor', 'liq'], masticabile: ['gom', 'fib'], pastoso: ['pas'], succoso: ['suc'], untuoso: ['unt'], misto: ['mis'] };
  const TEXL = { croccante: 'Croccante e friabile', morbido: 'Morbido, cremoso, liquido', masticabile: 'Gommoso e da masticare', pastoso: 'Asciutto e pastoso', succoso: 'Succoso e acquoso', untuoso: 'Untuoso e grasso', misto: 'Consistenze miste' };
  const MOUTH = [['cruncher', 'Frantumatore', 'morde e rompe: cerca croccante e duro'], ['chewer', 'Masticatore', 'mastica a lungo: cerca cibi gommosi e consistenti'], ['sucker', 'Succhiatore', 'tiene in bocca e scioglie: cerca morbido e cremoso'], ['smoosher', 'Schiacciatore', 'schiaccia con la lingua: cerca morbido e liscio']];

  function score(ans, qs) {
    const R = reader(ans, qs), d = {};
    const f1 = r => R.mx('f1', r), m6 = r => R.mx('m6', r), e5 = r => R.mx('e5', r), e2 = r => R.mx('e2', r), v4 = r => R.mx('v4', r);
    const alloc = k => { const v = R.alloc('c1', k); return v == null ? null : Math.min(100, v * 2.5); };
    d.speed = wavg([[map(R.ch('m4'), [100, 75, 45, 20, 0]), 2], [map(R.ch('m3'), [0, 35, 70, 100]), 1.5], [map(R.ch('m5'), [90, 45, 10, null]), 1], [map(R.ch('m2'), [75, 40, 10, null]), .7], [fq(m6(0)), 1], [fq(m6(1)), 1], [rev(m6(2)), .7], [rev(f1(3)), 1]]);
    d.volume = wavg([[alloc(0), 2], [map(R.ch('c2'), [100, 10, 20, 30, 60]), 1.5], [map(R.ch('c3'), [100, 0, 50]), 1], [map(R.ch('c4'), [100, 100, 60]), 1], [fq(m6(3)), 1], [map(R.ch('m9'), [80, 40, 10, 50]), .5]]);
    d.hedonic = wavg([[alloc(1), 2], [map(R.ch('c2'), [20, 100, 10, 70, 60]), 1], [map(R.ch('c3'), [0, 100, 50]), 1], [fq(f1(7)), 1.2], [fq(f1(8)), 1.5], [map(R.ch('t8'), [10, 45, 90]), .7]]);
    d.satiety = wavg([[fq(f1(0)), 1], [fq(f1(1)), 1.3], [fq(f1(2)), 1], [map(R.ch('c5'), [0, 33, 66, 100]), 1], [rev(f1(9)), .7]]);
    d.hunger = wavg([[fq(f1(4)), 1], [fq(f1(5)), 1.3], [fq(f1(11)), 1], [map(R.ch('o3'), [0, 40, 75, 100]), 1]]);
    const distractN = R.multi('m7').filter(i => i > 0).length;
    d.distract = R.has('m7') ? wavg([[Math.min(100, distractN * 35), 1], [map(R.ch('m7b'), [25, 50, 75, 100]), 1.5], [fq(m6(5)), .5]]) : null;
    d.external = wavg([[fq(f1(6)), 2], [fq(m6(4)), 1], [fq(m6(5)), .7], [d.distract, .5]]);
    const e2m = [0, 1, 2, 3, 4].map(e2).filter(v => v != null);
    d.emotional = wavg([[map(R.ch('e1'), [0, 25, 50, 75, 100]), 2], [e2m.length ? e2m.reduce((a, b) => a + b, 0) / e2m.length * 25 : (R.ch('e1') === 0 ? 0 : null), 2], [alloc(3), 1], [map(R.ch('e4'), [70, 30, 20]), .5]]);
    d.disinhib = wavg([[fq(f1(9)), 1.5], [fq(f1(10)), 1.5], [fq(e5(4)), 1], [map(R.ch('e6'), [0, 30, 65, 100]), 1.5]]);
    d.restraint = wavg([[fq(e5(0)), 1], [fq(e5(1)), 1], [fq(e5(2)), 1]]);
    d.rigid = wavg([[fq(e5(3)), 1.3], [fq(e5(4)), 1.3], [rev(e5(5)), 1]]);
    d.neophobia = wavg([[rev(v4(0)), 1], [fq(v4(1)), 1], [fq(v4(2)), .7], [fq(v4(3)), 1]]);
    d.craving = wavg([[map(R.ch('v1'), [0, 35, 70, 100]), 2], [fq(f1(7)), .5]]);
    const h5 = r => R.mx('h5', r);
    d.diethist = wavg([[map(R.ch('h1'), [0, 30, 65, 90, 100]), 2], [map(R.ch('h3'), [10, 75, 100, 60, 55]), 1.5], [map(R.ch('h4'), [0, 100, 60, 30]), 1.2], [R.has('h2') ? Math.min(100, R.multi('h2').filter(i => i >= 5).length * 40) : null, .6]]);
    d.family = wavg([[fq(h5(0)), 1], [fq(h5(1)), 1.3], [rev(h5(2)), .5], [fq(h5(3)), 1], [fq(h5(4)), 1.2]]);
    d.bodyimg = map(R.ch('h6'), [0, 30, 70, 100]);
    d.stress = map(R.ch('h7'), [10, 40, 75, 100]);
    d.readiness = map(R.ch('h8'), [100, 75, 45, 15]);

    // consistenze
    const tex = {}; TEX.forEach(([k], i) => { const v = R.mx('t1', i); tex[k] = v == null ? null : v * 25; });
    const texg = {}; Object.entries(TEXG).forEach(([g, ks]) => { const v = ks.map(k => tex[k]).filter(x => x != null); texg[g] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; });
    const order = Object.entries(texg).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
    const texTop = order.filter(([, v]) => v >= 70).slice(0, 3).map(([g]) => g);
    const texLow = order.filter(([, v]) => v <= 25).map(([g]) => g);
    const mi = R.ch('t2'); const mouth = mi >= 0 ? MOUTH[mi][0] : null;
    const dryIssue = R.ch('t4'); // 0 mai, 1 a volte, 2 spesso
    const ranks = R.rank('t7').map(i => BY.fp_t7.opts[i]);

    // segnali da non ignorare (non sono diagnosi)
    const flags = [];
    if (R.raw('t4b') === 'Sì') flags.push({ k: 'deglutizione', lvl: 'medico', t: 'Fatica a deglutire anche i liquidi o va spesso di traverso: da far valutare al medico prima di cambiare consistenze.' });
    const comp = R.multi('e7').filter(i => i >= 0 && i <= 3);
    const e6 = R.ch('e6');
    if (e6 === 3 || comp.some(i => i >= 1)) flags.push({ k: 'abbuffate', lvl: 'medico', t: 'Episodi di perdita di controllo' + (comp.length ? ' con comportamenti di compenso (' + comp.map(i => BY.fp_e7.opts[i].toLowerCase()).join(', ') + ')' : ' frequenti') + ': lo screening non fa diagnosi, ma va approfondito con un medico o uno psicologo esperto di disturbi alimentari prima di impostare restrizioni.' });
    else if (e6 === 2) flags.push({ k: 'abbuffate_occ', lvl: 'attenzione', t: 'Episodi di abbuffata 1-3 volte al mese: monitorare e non impostare piani molto restrittivi.' });
    if (R.ch('e8') === 2) flags.push({ k: 'notte', lvl: 'medico', t: 'Si sveglia spesso di notte per mangiare: parlarne con il medico (sonno o alimentazione notturna).' });
    if (R.raw('t9') === 'Sì') flags.push({ k: 'masticazione', lvl: 'attenzione', t: 'Problemi di masticazione' + (R.raw('t9a') ? ' (' + String(R.raw('t9a')).slice(0, 80) + ')' : '') + ': adattare le consistenze del piano.' });
    if (e5(6) != null && e5(6) >= 3) flags.push({ k: 'nascosto', lvl: 'attenzione', t: 'Mangia spesso di nascosto: tema da affrontare con delicatezza.' });
    if (R.ch('h6') === 3) flags.push({ k: 'corpo', lvl: 'attenzione', t: 'Forte disagio verso il proprio corpo: valutare un supporto psicologico, evitare un piano centrato solo sul peso.' });
    if ((d.rigid || 0) >= 65 && (d.disinhib || 0) >= 55) flags.push({ k: 'ciclo', lvl: 'attenzione', t: 'Probabile ciclo restrizione-sgarro: regole troppo rigide aumentano le perdite di controllo.' });

    // tipi (fenotipi alimentari)
    const T = [];
    const push = (k, v, thr) => { if (v != null && v >= thr) T.push({ k, s: v, over: v - thr }); };
    push('veloce', d.speed, 60); push('volume', d.volume, 60); push('edonico', d.hedonic, 62); push('emotivo', d.emotional, 55); push('esterno', d.external, 60);
    push('rigido', Math.max(d.rigid || 0, (d.restraint || 0) - 10), 60); push('disinibito', d.disinhib, 58); push('fame', d.hunger, 65);
    if (d.satiety != null && d.satiety <= 35) T.push({ k: 'sazieta', s: 100 - d.satiety, over: 35 - d.satiety });
    push('selettivo', d.neophobia, 60); push('distratto', d.distract, 60); push('yoyo', d.diethist, 65);
    T.sort((a, b) => b.over - a.over);
    const types = T.slice(0, 4).map(x => x.k), allTypes = T.map(x => x.k);
    if (!types.length && Object.values(d).some(v => v != null)) types.push('equilibrato');

    const answered = Q.filter(x => x.t !== 'info' && R.has(x.id.slice(3))).length, total = Q.filter(x => x.t !== 'info').length;
    const res = { v: VERSION, dims: d, allTypes, tex, texg, texTop, texLow, mouth, dryIssue, ranks, flags, types, answered, total,
      hands: R.multi('m1').includes(3), handsAware: R.ch('m1c'), bigCutlery: R.ch('m2') === 0, bigPlates: R.ch('m9') === 0,
      cravings: R.multi('v2').map(i => BY.fp_v2.opts[i]), cravWhen: R.multi('v3').map(i => BY.fp_v3.opts[i]), emoWhen: R.multi('e3').map(i => BY.fp_e3.opts[i]),
      seek: (() => { const o = {}; BY.fp_c1.opts.forEach((l, k) => { const v = R.alloc('c1', k); if (v) o[l] = v; }); return o; })(),
      dislikes: String(R.raw('v5') || '').slice(0, 400), musts: String(R.raw('v6') || '').slice(0, 400), lastMeal: R.raw('o4') || '', meals: R.raw('o1') || null,
      cookTime: R.ch('o7'), eatOut: R.ch('o5'), after: R.multi('o8').map(i => BY.fp_o8.opts[i]), goal: String(R.raw('z1') || '').slice(0, 500), note: String(R.raw('z2') || '').slice(0, 500),
      breakfast: R.ch('o2'), snack: R.ch('o3'), diets: R.ch('h1') >= 0 ? BY.fp_h1.opts[R.ch('h1')] : null, dietTypes: R.multi('h2').map(i => BY.fp_h2.opts[i]), dietOutcome: R.ch('h3') >= 0 ? BY.fp_h3.opts[R.ch('h3')] : null,
      weightTrend: R.ch('h4') >= 0 ? BY.fp_h4.opts[R.ch('h4')] : null, ready: R.ch('h8') >= 0 ? BY.fp_h8.opts[R.ch('h8')] : null,
      worked: String(R.raw('h9') || '').slice(0, 500), lifeEvents: String(R.raw('h10') || '').slice(0, 400) };
    res.areas = areas(res); res.balance = wavg(Object.values(res.areas).map(a => [a.v, a.w]));
    res.drivers = drivers(res, R);
    res.hints = hints(res);
    return res;
  }

  /* equilibrio per area: 100 meno il peso delle criticità della stessa area (null se mancano i dati) */
  function areas(r) {
    const d = r.dims, inv = v => v == null ? null : 100 - v, ok = v => v == null ? null : Math.max(0, Math.min(100, Math.round(v)));
    const lateMin = (() => { const m = /^(\d{1,2}):(\d{2})/.exec(String(r.lastMeal || '')); if (!m) return null; const t = +m[1] * 60 + +m[2]; return t < 5 * 60 ? t + 24 * 60 : t; })();
    const crit = (k, v) => ({ k, v });
    const A = {
      psico: [[crit('emotional', d.emotional), 1.4], [crit('disinhib', d.disinhib), 1.4], [crit('rigid', d.rigid), 1.1], [crit('craving', d.craving), .8], [crit('bodyimg', d.bodyimg), 1], [crit('stress', d.stress), .7]],
      fisio: [[crit('hunger', d.hunger), 1.2], [crit('satiety', inv(d.satiety)), 1.2], [crit('volume', d.volume), .6]],
      pratica: [[crit('speed', d.speed), 1.3], [crit('distract', d.distract), 1], [crit('external', d.external), 1.1]],
      sensoriale: [[crit('hedonic', d.hedonic), .6], [crit('neophobia', d.neophobia), 1.2], [crit('dry', r.dryIssue == null || r.dryIssue < 0 ? null : r.dryIssue * 45), .8], [crit('narrow', Object.values(r.texg).some(v => v != null) ? Math.min(100, r.texLow.length * 30) : null), .6]],
      organizzazione: [[crit('snack', map(r.snack, [0, 25, 70, 100])), 1], [crit('breakfast', map(r.breakfast, [0, 30, 60])), .6], [crit('eatout', map(r.eatOut, [0, 25, 60, 90])), .8], [crit('cook', map(r.cookTime, [80, 45, 15, 0])), .6],
        [crit('late', lateMin == null ? null : lateMin >= 22 * 60 ? 90 : lateMin >= 21 * 60 ? 50 : 0), .5], [crit('after', r.after.length ? Math.min(100, r.after.filter(x => x !== 'Bene').length * 30) : null), .7]],
      storia: [[crit('diethist', d.diethist), 1.4], [crit('family', d.family), 1]]
    };
    const W = { psico: 1.3, fisio: 1, pratica: 1, sensoriale: .8, organizzazione: .8, storia: .9 };
    const out = {};
    Object.entries(A).forEach(([k, parts]) => {
      const have = parts.filter(([c]) => c.v != null);
      const v = have.length ? ok(100 - wavg(have.map(([c, w]) => [c.v, w]))) : null;
      const top = have.filter(([c]) => c.v >= 55).sort((a, b) => b[0].v - a[0].v).map(([c]) => c.k);
      out[k] = { l: AREAS[k].l, v, w: W[k], n: have.length, of: parts.length, crit: top };
    });
    return out;
  }
  // distribuzione dei motori che spingono a mangiare, in percentuale (somma 100)
  function drivers(r, R) {
    const d = r.dims, a = k => { const v = R.alloc('c1', k); return v == null ? null : Math.min(100, v * 2.5); };
    const raw = {
      fame: wavg([[d.hunger, 1.2], [a(2), .8]]),
      pienezza: wavg([[d.volume, 1]]),
      gusto: wavg([[d.hedonic, 1], [d.craving, .5]]),
      emozioni: wavg([[d.emotional, 1.2], [a(3), .8]]),
      stimoli: wavg([[d.external, 1], [d.distract, .6], [a(5), .8], [a(4), .4]]),
      regole: wavg([[d.restraint, 1], [d.rigid, .8], [a(6), .4]])
    };
    const ks = Object.keys(raw).filter(k => raw[k] != null); if (!ks.length) return {};
    const val = k => Math.max(4, raw[k]) ** 1.4, tot = ks.reduce((s, k) => s + val(k), 0);
    const out = {}; ks.forEach(k => { out[k] = Math.round(val(k) / tot * 100); });
    const diff = 100 - Object.values(out).reduce((s, v) => s + v, 0); if (diff) { const big = ks.sort((x, y) => out[y] - out[x])[0]; out[big] += diff; }
    return out;
  }
  /* ---------------- tipi e indicazioni per il piano ---------------- */
  const TYPES = {
    veloce: { l: 'Mangiatore veloce', d: 'Pasti in pochi minuti e bocconi grandi: la sazietà arriva quando ha già mangiato troppo.' },
    volume: { l: 'Cerca la pienezza', d: 'Si sente a posto solo con lo stomaco pieno: conta il volume più delle calorie.' },
    edonico: { l: 'Guidato dal gusto', d: 'Il sapore e il piacere guidano le scelte; il pensiero del cibo è frequente.' },
    emotivo: { l: 'Mangiatore emotivo', d: 'Stress, noia o stanchezza lo portano verso il cibo.' },
    esterno: { l: 'Reattivo agli stimoli', d: 'Vedere, sentire o avere il cibo a portata basta per mangiarlo.' },
    rigido: { l: 'Controllo rigido', d: 'Regole strette e sensi di colpa: rischio di tutto o niente.' },
    disinibito: { l: 'Fatica a fermarsi', d: 'Una volta iniziato, smettere è difficile.' },
    fame: { l: 'Fame intensa', d: 'Arriva ai pasti affamato e spizzica spesso.' },
    sazieta: { l: 'Sazietà poco percepita', d: 'Fatica ad accorgersi di quando è sazio.' },
    selettivo: { l: 'Selettivo e abitudinario', d: 'Pochi cibi accettati, diffidenza verso le novità.' },
    distratto: { l: 'Mangia distratto', d: 'Molti pasti davanti a schermi, lavorando o di corsa.' },
    yoyo: { l: 'Storia di diete yo-yo', d: 'Tante diete alle spalle e peso ripreso: diffidenza verso le restrizioni e paura di fallire.' },
    equilibrato: { l: 'Profilo equilibrato', d: 'Nessuna dimensione spicca: si lavora su obiettivi e preferenze.' }
  };

  function hints(r) {
    const H = [], d = r.dims, add = (k, t, x, src) => { if (!H.find(h => h.k === k)) H.push({ k, t, x, src }); };
    const T = new Set(r.allTypes || r.types); // tutte le dimensioni sopra soglia, anche oltre i 4 tipi mostrati
    if (T.has('veloce')) {
      add('posate', 'Posate e bocconi più piccoli', 'Cucchiaio e forchetta da dessert, piatti più piccoli, posata giù tra un boccone e l\'altro. Obiettivo: pasto principale di almeno 15-20 minuti.', 'spoon');
      add('masticare', 'Cibi che obbligano a masticare', 'In ogni pasto una parte croccante o fibrosa (verdure crude, pane integrale con crosta, frutta intera invece di succhi o frullati): rallenta il pasto e riduce le quantità.', 'texture');
    }
    if (T.has('volume') || (d.volume != null && d.volume >= 55)) {
      add('volume', 'Tanto volume, poche calorie', 'Primo piatto di verdure o minestra, insalatone, zuppe, frutta acquosa: lo stomaco si riempie senza salire di calorie. Le patate lesse sono tra i cibi più sazianti a parità di calorie.', 'satiety');
      add('proteine_volume', 'Proteine e fibre in ogni pasto', 'Quota proteica e verdure a ogni pasto principale per prolungare la sazietà; condimenti misurati con il cucchiaio.', 'satiety');
    }
    if (T.has('edonico')) {
      add('gusto', 'Gusto prima di tutto', 'Spezie, erbe, agrumi, salse leggere fatte in casa e cotture saporite (forno, griglia, padella antiaderente). Il piatto deve piacere davvero, altrimenti il piano non regge.', null);
      add('premio', 'Il cibo che ama, pianificato', 'Una porzione definita del cibo preferito inserita nel piano (2-3 volte a settimana), meglio dentro un pasto che da sola, mangiata con calma.', null);
    }
    if (T.has('emotivo')) add('emozioni', 'Alternative al cibo nei momenti critici', 'Individuare i momenti a rischio' + (r.emoWhen.length ? ' (' + r.emoWhen.join(', ').toLowerCase() + ')' : '') + ' e preparare uno spuntino pianificato o un\'azione diversa (camminata, doccia, chiamata). Nessun divieto: si lavora sul motivo.', 'debq');
    if (T.has('esterno') || T.has('distratto')) add('ambiente', 'Ambiente e pasti senza schermi', 'Cibi tentatori fuori dalla vista, porzioni servite nel piatto e confezioni chiuse in dispensa; almeno un pasto al giorno a tavola senza telefono o TV. Mangiare distratti fa mangiare di più anche al pasto dopo.', 'attent');
    if (T.has('rigido')) add('flessibile', 'Regole flessibili, niente cibi vietati', 'Margine settimanale per i pasti liberi, niente "tutto o niente": uno sgarro non cancella la giornata. Meno conteggi ossessivi, più struttura dei pasti.', 'tfeq');
    if (T.has('disinibito')) add('stop', 'Porzioni chiuse per i cibi "pericolosi"', 'Monoporzioni o porzioni già divise per i cibi da cui fatica a staccarsi; mai mangiarli dalla confezione.', 'tfeq');
    if (T.has('fame')) add('fame', 'Niente digiuni lunghi', 'Pasti ogni 3-4 ore, spuntino proteico pianificato nel momento di fame più forte, colazione con proteine. Arrivare ai pasti meno affamati riduce velocità e quantità.', 'aebq');
    if (T.has('sazieta')) add('segnali', 'Allenare i segnali di fame e sazietà', 'Prima e dopo il pasto voto da 1 a 10 alla fame; fermarsi a 7 su 10 di pienezza. Porzioni definite all\'inizio, poi si adatta.', 'aebq');
    if (T.has('selettivo')) add('novita', 'Un cibo nuovo alla volta', 'Partire dai cibi già accettati e introdurre una variante per volta (stessa consistenza, sapore nuovo, o il contrario). Esposizioni ripetute, senza obbligo di finire.', null);
    if (T.has('yoyo')) add('yoyo', 'Niente dieta lampo', 'Deficit piccolo o nessun deficit nelle prime settimane, obiettivi di abitudine prima che di peso, nessun cibo eliminato. Dopo tante diete il corpo e la testa reagiscono male a restrizioni forti.', 'tfeq');
    if ((r.dims.readiness != null && r.dims.readiness <= 45)) add('pronto', 'Un passo alla volta', 'Prontezza al cambiamento bassa: partire da 1-2 cambiamenti facili concordati, poi aggiungere. Un piano completo subito rischia di essere abbandonato.', null);
    if (r.cravings.length) add('voglie', 'Voglie gestite, non combattute', 'Voglie di ' + r.cravings.join(', ').toLowerCase() + (r.cravWhen.length ? ' soprattutto ' + r.cravWhen.join(', ').toLowerCase() : '') + ': mettere nel piano un\'alternativa che soddisfi la stessa voglia nello stesso momento.', 'fcq');
    // consistenze
    const g = new Set(r.texTop);
    if (g.has('croccante') || r.mouth === 'cruncher') add('croccante', 'Croccante a basso costo calorico', 'Snack croccanti al posto di patatine e biscotti: verdure crude (finocchi, carote, sedano), mele, gallette di riso o mais, popcorn fatti in casa, ceci tostati, cracker integrali con porzione definita.', 'mouth');
    if (g.has('morbido') || r.mouth === 'sucker' || r.mouth === 'smoosher') add('morbido', 'Morbido e cremoso, ma proteico', 'Yogurt greco, skyr, budini e mousse proteiche, vellutate, ricotta, uova strapazzate, frullati con proteine: la consistenza che ama, con più proteine e meno zuccheri. Attenzione: liquidi e cremosi saziano meno e si mangiano più in fretta.', 'texture');
    if (g.has('masticabile') || r.mouth === 'chewer') add('masticabile', 'Cibi da masticare', 'Carni magre a pezzi, polpo, legumi al dente, cereali integrali in chicco, frutta secca intera in porzione: allungano il pasto e saziano.', 'texture');
    if (g.has('pastoso') && !(r.dryIssue >= 1)) add('pastoso_si', 'Asciutto e pastoso che sazia', 'Patate lesse, castagne, legumi in purea, burro d\'arachidi in porzione misurata (10-15 g): sazianti, da dosare.', 'satiety');
    if (r.dryIssue >= 1) add('pastoso_no', 'Cibi asciutti resi più morbidi', 'Patate, pane, carni asciutte e frutta secca in versione umida: con sughi leggeri, brodo, yogurt, purè morbido o creme; acqua durante il pasto. Burro d\'arachidi spalmato sottile o sciolto nello yogurt.', 'texture');
    if (r.hands && r.handsAware >= 1) add('mani', 'Cibi da mangiare con le mani già porzionati', 'Pizza, panini, frutta secca e snack in porzione definita nel piatto, mai dal sacchetto: con le mani si perde il conto.', null);
    if (r.bigPlates || r.bigCutlery) add('piatti', 'Piatti e posate di misura normale', 'Piatto piano da 24-26 cm invece dei piatti grandi, posate normali o piccole.', 'spoon');
    return H;
  }

  /* ---------------- testi per AI e cliente ---------------- */
  const CRITL = { dry: 'cibi asciutti in gola', narrow: 'molte consistenze rifiutate', snack: 'spuntini continui', breakfast: 'colazione saltata', eatout: 'tanti pasti fuori', cook: 'poco tempo per cucinare', late: 'ultimo pasto tardi', after: 'disturbi dopo i pasti' };
  const lvl = (k, v) => { if (v == null) return 'non rilevato'; const D = DIMS[k]; return v >= 67 ? D.hi : v <= 33 ? D.lo : 'medio'; };
  function summary(r) { // riassunto compatto per l'AI (niente testo libero lungo)
    if (!r) return null;
    const dims = {}; Object.keys(DIMS).forEach(k => { if (r.dims[k] != null) dims[DIMS[k].l] = r.dims[k] + '/100 (' + lvl(k, r.dims[k]) + ')'; });
    return { tipi: r.types.map(k => TYPES[k] ? TYPES[k].l : k), dimensioni: dims,
      consistenze_preferite: r.texTop.map(g => TEXL[g]), consistenze_evitate: r.texLow.map(g => TEXL[g]),
      modo_di_usare_la_bocca: r.mouth ? MOUTH.find(m => m[0] === r.mouth).slice(1).join(': ') : null,
      cibi_asciutti_in_gola: ['mai', 'a volte', 'spesso'][r.dryIssue] || null, sapori_cercati: r.ranks.slice(0, 3),
      cosa_cerca_nel_cibo: r.seek, mangia_con_le_mani: r.hands, voglie: r.cravings, quando_le_voglie: r.cravWhen, momenti_emotivi: r.emoWhen,
      non_sopporta: r.dislikes || null, irrinunciabili: r.musts || null, dopo_i_pasti: r.after, ultimo_pasto: r.lastMeal || null,
      obiettivo_del_cliente: r.goal || null,
      equilibrio_globale: r.balance == null ? null : r.balance + '%',
      aree_equilibrio: Object.fromEntries(Object.values(r.areas || {}).filter(a => a.v != null).map(a => [a.l, a.v + '%' + (a.crit.length ? ' (critico: ' + a.crit.map(c => DIMS[c] ? DIMS[c].l : CRITL[c] || c).join(', ') + ')' : '')])),
      aree_senza_dati: Object.values(r.areas || {}).filter(a => a.v == null).map(a => a.l),
      motori_del_mangiare: Object.fromEntries(Object.entries(r.drivers || {}).map(([k, v]) => [DRIVERS[k], v + '%'])),
      storia: { diete: r.diets, tipi_di_dieta: r.dietTypes, esito_diete: r.dietOutcome, andamento_peso: r.weightTrend, prontezza: r.ready, cosa_ha_funzionato: r.worked || null, eventi_di_vita: r.lifeEvents || null },
      colazione: ['ogni giorno', 'a volte', 'mai'][r.breakfast] || null, spuntini_fuori_pasto: (BY.fp_o3.opts[r.snack] || null), pasti_al_giorno: r.meals,
      segnali_da_valutare: r.flags.map(f => f.t), indicazioni_calcolate: r.hints.map(h => h.t + ': ' + h.x) };
  }

  const API = { VERSION, KIND, TITLE, INTRO, SOURCES, DIMS, AREAS, DRIVERS, CRITL, TYPES, TEXL, MOUTH, F5, L5, questions, template, score, hints, summary, lvl, reader };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FPCORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
