/* Spiegazioni parametri (Davide, 2026-12-12): toccando un parametro nel Profilo/Dati salute si apre
   una finestrella semplice che spiega che cos'è e come leggerlo. Solo aggiunte: nessun dato cambia. */
(function () {
  const I = {
    readiness: ['Readiness — la prontezza', 'È la <b>prontezza</b> del tuo corpo oggi: un punteggio da 0 a 100 che riassume quanto sei recuperato e pronto per la giornata e per allenarti. Tiene conto di sonno, frequenza cardiaca, HRV, temperatura e attività dei giorni scorsi.', '85–100: ottimo, giornata piena · 70–84: buono · 50–69: attenzione, meglio carichi moderati · sotto 50: recupero, riposa e dormi di più.'],
    recovery: ['Recovery — il recupero', 'Indica quanto il tuo corpo si è <b>recuperato</b> durante la notte, in percentuale. Si basa soprattutto su HRV, frequenza cardiaca a riposo e sonno.', 'Più è alto, più sei pronto per sforzi intensi. Se resta basso per più giorni, serve più riposo o sonno.'],
    hrv: ['HRV — variabilità cardiaca', 'È la <b>variazione del tempo tra un battito e l\'altro</b> (in millisecondi). Riflette l\'equilibrio del sistema nervoso: valori più alti indicano in genere un corpo più riposato e adattabile.', 'Non esiste un valore giusto per tutti: conta il confronto con la tua media. Sopra la tua media = recupero buono; molto sotto = stress, stanchezza o sonno scarso.'],
    rhr: ['Frequenza cardiaca a riposo', 'Sono i <b>battiti al minuto del cuore a riposo</b>, misurati di notte o al risveglio. Più è bassa (a parità di persona), più il cuore è efficiente.', 'Se sale di 5–10 battiti sopra la tua media può segnalare stanchezza, stress, alcol serale o un inizio di malanno.'],
    sonno: ['Sonno effettivo', 'È il <b>tempo in cui hai davvero dormito</b>, senza contare i risvegli. Per la maggior parte degli adulti servono 7–9 ore.', 'Sotto le 6 ore il recupero cala in modo marcato: energia, umore e prestazioni ne risentono il giorno dopo.'],
    fasisonno: ['Fasi del sonno', 'Il sonno si divide in fasi: <b>REM</b> (sogni, memoria), <b>leggero</b> (transizione) e <b>profondo</b> (recupero fisico e ormonale). Servono tutte, in equilibrio.', 'Indicativamente: profondo 13–23% del sonno, REM 20–25%. Il coach guarda l\'andamento, non la singola notte.'],
    rem: ['Sonno REM', 'È la fase dei <b>sogni</b>: il cervello rielabora memoria ed emozioni. Si concentra nella seconda metà della notte.', 'Di solito è il 20–25% del sonno totale. Dormire poco la taglia per prima: ecco perché le notti corte pesano sulla mente.'],
    leggero: ['Sonno leggero', 'È la fase di <b>transizione</b> tra veglia e sonno profondo: il corpo si rilassa ma si sveglia facilmente.', 'È normalmente la fase più lunga, circa metà del sonno.'],
    profondo: ['Sonno profondo', 'È la fase del <b>recupero fisico</b>: muscoli, sistema immunitario e ormoni si rigenerano. Si concentra nelle prime ore della notte.', 'Di solito è il 13–23% del sonno. Allenamento intenso, alcol e orari irregolari possono ridurlo.'],
    veglia: ['Veglia notturna', 'Sono i <b>minuti in cui sei stato sveglio a letto</b> durante la notte, tra addormentamento e risvegli.', 'Brevi risvegli sono normali. Oltre 30–40 minuti totali il sonno risulta più frammentato.'],
    efficienza: ['Efficienza del sonno', 'È la <b>percentuale del tempo a letto in cui hai davvero dormito</b>: sonno effettivo diviso tempo a letto.', 'Sopra l\'85% è buona, sopra il 90% ottima. Sotto l\'80% indica molto tempo sveglio a letto.'],
    punteggi: ['Punteggio sonno', 'È un <b>voto da 0 a 100 sulla qualità della notte</b>: combina durata, fasi, regolarità ed efficienza.', '85–100 ottimo · 70–84 buono · sotto 70: notte da migliorare (orari, durata o frammentazione).'],
    letto: ['Tempo a letto', 'È il <b>tempo totale trascorso a letto</b>, dall\'addormentamento al risveglio finale, risvegli inclusi.', 'Confrontato con il sonno effettivo dice quanto il sonno è stato continuo (vedi efficienza).'],
    latenza: ['Latenza del sonno', 'È il <b>tempo che impieghi ad addormentarti</b> dopo esserti messo a letto.', '10–20 minuti è normale. Sotto 5 minuti può indicare forte debito di sonno; oltre 30, difficoltà ad addormentarsi.'],
    spo2: ['SpO2 — ossigeno nel sangue', 'È la <b>percentuale di ossigeno nel sangue</b> misurata durante la notte.', 'In genere 95–100% è normale. Valori ripetutamente sotto il 92% vanno segnalati al medico, soprattutto con russamento o apnee.'],
    resp: ['Frequenza respiratoria', 'Sono gli <b>atti respiratori al minuto</b> durante il sonno.', 'Per un adulto è di solito 12–20 al minuto. Un aumento rispetto alla tua media può accompagnare stress o malanni in arrivo.'],
    temp: ['Temperatura', 'Mostra la <b>variazione della temperatura corporea/cutanea rispetto alla tua media</b> notturna.', 'Oscillazioni di ±0,3 °C sono normali. Scostamenti più ampi e persistenti possono segnalare infiammazione, ciclo ormonale o malanno.'],
    passi: ['Passi', 'Sono i <b>passi totali della giornata</b>. Muoversi di più durante il giorno migliora cuore, metabolismo e sonno.', '8.000–10.000 passi al giorno sono un buon obiettivo generale; conta soprattutto la costanza.'],
    distanza: ['Distanza', 'È la <b>distanza totale percorsa</b> camminando o correndo nella giornata.', 'Si legge insieme ai passi: più distanza a parità di passi significa falcate più lunghe (corsa o camminata veloce).'],
    kcalatt: ['Calorie attive', 'Sono le <b>calorie bruciate con il movimento</b>: camminata, allenamento e attività quotidiana.', 'È la parte del dispendio che puoi aumentare muovendoti di più durante la giornata.'],
    kcaltot: ['Calorie totali', 'Sono <b>tutte le calorie bruciate nella giornata</b>: metabolismo basale più attività.', 'Confrontate con le calorie mangiate dicono se sei in deficit, pareggio o surplus.'],
    minatt: ['Minuti attivi', 'Sono i <b>minuti trascorsi in attività fisica</b> almeno moderata.', 'Le linee guida consigliano circa 150 minuti a settimana di attività moderata, o 75 intensa.'],
    strain: ['Strain — carico', 'Misura il <b>carico cardiovascolare accumulato</b> nella giornata (0–100% o scala del dispositivo): quanto hai chiesto al cuore.', 'Carichi alti vanno alternati a giornate di recupero: il miglioramento avviene nel recupero, non nello sforzo.'],
    stress: ['Stress (minuti)', 'Sono i <b>minuti in cui il corpo risultava sotto stress</b> secondo frequenza cardiaca e HRV.', 'Qualche minuto è normale; valori alti e ripetuti suggeriscono di curare sonno, pause e respirazione.'],
    recupmin: ['Recupero (minuti)', 'Sono i <b>minuti in cui il corpo era in stato di recupero</b> (sistema nervoso in modalità riposo).', 'Più minuti di recupero, in genere, migliore è l\'equilibrio tra carico e riposo.'],
    peso: ['Peso', 'È il <b>peso corporeo</b> in chilogrammi. Da solo dice poco: conta l\'andamento nelle settimane e la composizione corporea.', 'Oscillazioni di ±1 kg da un giorno all\'altro sono normali (acqua, cibo, glicogeno).'],
    grasso: ['Grasso corporeo', 'È la <b>percentuale di massa grassa</b> sul peso totale, stimata dalla bilancia o dal dispositivo.', 'La stima ha un margine di errore: guarda la tendenza nel tempo, sempre con la stessa bilancia e nelle stesse condizioni.'],
    magra: ['Massa magra', 'È tutto ciò che <b>non è grasso</b>: muscoli, ossa, acqua e organi. È la parte metabolicamente attiva del corpo.', 'In un percorso di ricomposizione l\'obiettivo è mantenerla o aumentarla mentre il grasso scende.'],
    muscolo: ['Massa muscolare', 'È la <b>quantità stimata di muscolo</b> in chilogrammi.', 'Cresce con allenamento di forza, proteine sufficienti e sonno adeguato; la tendenza conta più del singolo valore.'],
    acqua: ['Acqua corporea', 'È la <b>quantità o percentuale di acqua nel corpo</b>, stimata dalla bilancia.', 'Varia con idratazione, sale e allenamento: utile come tendenza, non come valore assoluto.'],
    viscerale: ['Grasso viscerale', 'È il <b>grasso intorno agli organi interni</b> (addome profondo), stimato dalla bilancia con un indice.', 'Valori più bassi sono preferibili: è il grasso più legato a rischi metabolici. La stima è indicativa.'],
    ossea: ['Massa ossea', 'È la <b>stima del peso dello scheletro</b> in chilogrammi.', 'Cambia lentamente: allenamento di carico, calcio, vitamina D e proteine la sostengono.'],
    bmr: ['Metabolismo basale', 'Sono le <b>calorie che il corpo consuma a riposo</b> in un giorno per le funzioni vitali.', 'È la base del fabbisogno: a questo si aggiungono attività e allenamento.'],
    vo2: ['VO2max', 'È la <b>massima capacità del corpo di usare ossigeno</b> durante lo sforzo (ml/kg/min): il principale indicatore di forma cardiovascolare.', 'Più è alto, più sei in forma aerobica. Migliora con allenamento aerobico costante.'],
    pressione: ['Pressione arteriosa', 'Sono i valori <b>sistolica/diastolica</b> (massima/minima) in mmHg.', 'In genere sotto 120/80 è ottimale. Valori ripetutamente alti vanno discussi con il medico.'],
    glicemia: ['Glicemia', 'È la <b>concentrazione di glucosio nel sangue</b> (mg/dl).', 'A digiuno è in genere 70–99 mg/dl. Interpretazioni cliniche spettano al medico: qui è solo un dato di andamento.'],
    fcmedia: ['Frequenza cardiaca', 'Sono i <b>battiti al minuto</b> registrati dal dispositivo: media, minima, massima o notturna a seconda della voce.', 'La minima notturna e quella a riposo sono le più utili per seguire il recupero nel tempo.'],
    allenamenti: ['Allenamenti', 'Sono le <b>sessioni di allenamento registrate</b> dal dispositivo o inserite nell\'app.', 'Costanza e progressione contano più della singola sessione: il coach legge l\'andamento.'],
    piani: ['Piani saliti', 'È il <b>numero di piani di scale saliti</b> nella giornata, stimato dall\'altimetro del dispositivo.', 'È un buon indicatore di attività quotidiana intensa.'],
    dislivello: ['Dislivello', 'Sono i <b>metri di salita accumulati</b> nella giornata.', 'Utile per camminate, corsa e trekking: più dislivello, più carico muscolare a parità di distanza.'],
    altezza: ['Altezza', 'È la <b>statura</b> in centimetri, usata per calcolare indici come il BMI e il fabbisogno.', 'Se è sbagliata, correggila in Profilo → Dati personali: diversi calcoli dipendono da lei.'],
    eta: ['Età', 'È l\'<b>età anagrafica</b>, usata nei calcoli di metabolismo e zone di frequenza cardiaca.', 'Se manca o è sbagliata, aggiornala in Profilo → Dati personali.'],
    bmi: ['BMI — indice di massa corporea', 'È il <b>rapporto tra peso e altezza</b> (kg/m²): un indicatore generale, non distingue muscolo e grasso.', '18,5–24,9 è la fascia di riferimento generale. Per chi si allena conta di più la composizione corporea.'],
    puntomedio: ['Punto medio del sonno', 'È l\'<b>orario centrale della tua notte</b> nei giorni liberi, corretto per il debito di sonno: il numero che decide il cronotipo.', 'Più è tardivo, più il tuo orologio biologico è «serotino»; più è precoce, più è «mattiniero».'],
    regolarita: ['Regolarità del sonno', 'Misura <b>quanto si sposta la metà del sonno da una notte all\'altra</b>, a parità di tipo di giorno.', 'Scarti piccoli (entro ~30 minuti) indicano orari stabili: il corpo riposa meglio con ritmi regolari.'],
    jetlag: ['Jet lag sociale', 'È la <b>differenza tra gli orari di sonno dei giorni liberi e quelli di lavoro</b>: come viaggiare tra fusi orari ogni settimana.', 'Sotto 1 ora è lieve; sopra 2 ore può pesare su energia, umore e metabolismo.'],
    cronotipo: ['Cronotipo', 'È la <b>predisposizione biologica ai tuoi orari</b>: mattiniero, intermedio o serotino.', 'Allenarsi e dormire in linea con il proprio cronotipo migliora energia e recupero.'],
    notti: ['Notti usate', 'Sono le <b>notti registrate usate per la stima</b> del ritmo circadiano (giorni di lavoro + giorni liberi).', 'Più notti ci sono, soprattutto nei giorni liberi, più la stima è affidabile.'],
    giornilavoro: ['Giorni di lavoro', 'Sono gli <b>orari medi di addormentamento e risveglio nei giorni di lavoro</b>.', 'Confrontati con i giorni liberi mostrano quanto gli impegni spostano il tuo sonno.'],
    giorniliberi: ['Giorni liberi', 'Sono gli <b>orari medi di addormentamento e risveglio nei giorni liberi</b>, quando segui il tuo ritmo naturale.', 'Sono gli orari più «veri» del tuo orologio biologico: da qui nasce il cronotipo.'],
    rmeq: ['Questionario rMEQ', 'È il <b>punteggio del questionario sul cronotipo</b> (scala 4–25): misura la tua predisposizione mattiniera o serotina.', 'Punteggi alti = mattiniero; bassi = serotino. Integra i dati registrati dal dispositivo.'],
    finestra: ['Finestra di allenamento consigliata', 'È la <b>fascia oraria in cui, per il tuo ritmo, rendi meglio</b> allenandoti, indicata dal coach.', 'Allenarsi in quella finestra sfrutta i picchi naturali di temperatura, forza e attenzione.'],
    affidabilita: ['Affidabilità della stima', 'Indica <b>quanto è solida la stima del ritmo circadiano</b>, in base a numero e coerenza delle notti registrate.', 'Sale registrando più notti, soprattutto nei giorni liberi, o compilando il questionario.'],
    punti: ['Punti e livello', 'I <b>punti</b> premiano le azioni completate (allenamenti, check-in, settimane di percorso) e fanno salire il <b>livello</b>.', 'Sono un indicatore di costanza: più sei costante, più il percorso avanza.'],
    orari: ['Orari del sonno', 'Sono gli <b>orari di addormentamento e risveglio</b> della notte selezionata.', 'Orari regolari, anche nel weekend, migliorano qualità del sonno ed energia diurna.'],
    fcnotte: ['Frequenza cardiaca notturna', 'Sono i <b>battiti al minuto durante la notte</b>: media e minimo.', 'Una frequenza notturna più bassa e stabile accompagna in genere un sonno più riposante.']
  };
  const AL = {
    'readiness': 'readiness', 'recovery': 'recovery', 'hrv': 'hrv', 'hrv notturna': 'hrv',
    'fc riposo': 'rhr', 'fc a riposo': 'rhr', 'frequenza a riposo': 'rhr', 'fc riposo ': 'rhr',
    'sonno': 'sonno', 'sonno effettivo': 'sonno', 'durata del sonno': 'sonno', 'fasi sonno': 'fasisonno', 'fasi del sonno': 'fasisonno', 'composizione delle fasi': 'fasisonno', 'durata del sonno': 'sonno',
    'rem': 'rem', 'leggero': 'leggero', 'profondo': 'profondo', 'veglia': 'veglia', 'efficienza': 'efficienza',
    'punteggio sonno': 'punteggi', 'a letto': 'letto', 'tempo a letto': 'letto', 'latenza': 'latenza',
    'spo2': 'spo2', 'ossigeno (spo2)': 'spo2', 'respirazione': 'resp', 'temperatura': 'temp',
    'temperatura cutanea': 'temp', 'temperatura corporea': 'temp', 'temperatura (deviazione)': 'temp',
    'passi': 'passi', 'distanza': 'distanza', 'calorie attive': 'kcalatt', 'calorie totali': 'kcaltot',
    'minuti attivi': 'minatt', 'strain': 'strain', 'stress': 'stress', 'recupero': 'recupmin',
    'peso': 'peso', 'grasso': 'grasso', 'grasso corporeo': 'grasso', 'massa magra': 'magra', 'muscolo': 'muscolo',
    'acqua': 'acqua', 'viscerale': 'viscerale', 'grasso viscerale': 'viscerale', 'massa ossea': 'ossea',
    'metabolismo basale': 'bmr', 'vo2max': 'vo2', 'pressione': 'pressione', 'pressione sistolica': 'pressione',
    'pressione diastolica': 'pressione', 'glicemia': 'glicemia', 'fc media': 'fcmedia', 'fc minima': 'fcmedia',
    'fc massima': 'fcmedia', 'fc media / min / max': 'fcmedia', 'fc notte (min)': 'fcnotte', 'fc notte (media)': 'fcnotte',
    'fc minima notte': 'fcnotte', 'fc media notte': 'fcnotte', 'allenamenti': 'allenamenti',
    'minuti di allenamento': 'allenamenti', 'calorie allenamento': 'allenamenti', 'piani saliti': 'piani',
    'dislivello': 'dislivello', 'altezza': 'altezza', 'età': 'eta', 'eta': 'eta', 'bmi': 'bmi',
    'punto medio del sonno (giorni liberi, corretto)': 'puntomedio', 'punto medio sonno': 'puntomedio',
    'regolarità (scarto tra notti)': 'regolarita', 'regolarità': 'regolarita', 'jet lag sociale': 'jetlag',
    'cronotipo': 'cronotipo', 'notti usate': 'notti', 'giorni di lavoro': 'giornilavoro',
    'giorni liberi': 'giorniliberi', 'questionario rmeq': 'rmeq', 'finestra di allenamento consigliata': 'finestra',
    'orari': 'orari', 'punti': 'punti', 'livello': 'punti'
  };
  const norm = s => String(s || '').toLowerCase().replace(/[:ⓘ]/g, '').trim();
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function openInfo(key, val) {
    const it = I[key]; if (!it) return;
    closeInfo();
    const o = document.createElement('div'); o.className = 'plO'; o.id = 'miOv';
    o.innerHTML = `<div class="plB" role="dialog" aria-label="${esc(it[0])}"><h2 style="margin:0 0 6px">${esc(it[0])}</h2>${val ? `<p style="margin:0 0 8px"><b>Il tuo valore:</b> ${esc(val)}</p>` : ''}<p style="margin:0 0 8px">${it[1]}</p><p class="note" style="margin:0 0 12px"><b>Come leggerlo:</b> ${it[2]}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-mi-x="1">Ho capito</button></div></div>`;
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-mi-x]')) closeInfo(); });
    document.body.appendChild(o);
  }
  function closeInfo() { const o = document.getElementById('miOv'); if (o) o.remove(); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeInfo(); });
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-mi]');
    if (!t) return;
    e.stopPropagation();
    openInfo(t.getAttribute('data-mi'), t.getAttribute('data-mi-val') || '');
  }, true);
  function mark(el, key, val) {
    if (!key || el.hasAttribute('data-mi')) return;
    el.setAttribute('data-mi', key);
    if (val) el.setAttribute('data-mi-val', val);
    el.style.cursor = 'pointer';
    el.setAttribute('title', 'Tocca per la spiegazione');
    const lab = el.querySelector('span,small,b') || el;
    if (lab && !lab.querySelector('.miI')) { const s = document.createElement('span'); s.className = 'miI'; s.textContent = ' ⓘ'; s.style.opacity = '.55'; lab.appendChild(s); }
  }
  function scan() {
    const roots = ['body']; // tutte le viste: Profilo, home, Statistiche, anteprima cliente
    roots.forEach(sel => {
      document.querySelectorAll(sel).forEach(root => {
        root.querySelectorAll('.kpi').forEach(el => {
          const l = el.querySelector('span,small'); const b = el.querySelector('b');
          mark(el, AL[norm(l && l.textContent)], b ? b.textContent.trim() : '');
        });
        root.querySelectorAll('.hgrid > div').forEach(el => {
          const l = el.querySelector('small'); const v = el.querySelector('span');
          mark(el, AL[norm(l && l.textContent)], v ? v.textContent.trim() : '');
        });
        root.querySelectorAll('.pfK > div').forEach(el => {
          const l = el.querySelector('small'); const b = el.querySelector('b');
          mark(el, AL[norm(l && l.textContent)], b ? b.textContent.trim() : '');
        });
        root.querySelectorAll('.stCh .stT').forEach(el => {
          const l = el.querySelector('.stL'); const b = el.querySelector('b');
          const lab = l ? l.textContent.split('·')[0] : '';
          mark(el, AL[norm(lab)], b ? b.textContent.trim() : ''); el.style.position = 'relative'; el.style.zIndex = '6';
        });
        root.querySelectorAll('.hcat p.note > b, .hdet h4, .bx p.note > b').forEach(b => {
          const key = AL[norm(b.textContent)];
          if (key) mark(b, key, '');
        });
        root.querySelectorAll('.pfTrend th').forEach(th => mark(th, AL[norm(th.textContent)], ''));
      });
    });
  }
  let t = null;
  const kick = () => { clearTimeout(t); t = setTimeout(() => { try { scan(); } catch (e) { } }, 250); };
  if (typeof MutationObserver !== 'undefined') new MutationObserver(kick).observe(document.body, { childList: true, subtree: true });
  kick();
  let n = 0; const iv = setInterval(() => { try { scan(); } catch (e) { } if (++n > 20) clearInterval(iv); }, 500);
  window.MINFO = { open: openInfo, I, AL };
})();
