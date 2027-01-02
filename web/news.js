/* Popup novità Meridian: nelle voci proBoth il professionista vede entrambe le
   sezioni etichettate Professionista/Cliente; il cliente vede solo le modifiche
   cliente, senza intestazione Cliente e senza sezione professionista.
   Ogni release aggiunge una voce con audience 'pro'|'client'|'both'; nei punti misti ogni
   punto può avere a:'pro'|'client'. Chiusura salvata per utente+ruolo in
   profiles.prefs.newsSeen (id:ruolo) + locale. */
(function(){
const I='/img/novita/';
/* r325 (Davide 25/12): ogni punto nuovo ha h (titolo), t (cosa cambia e dove si trova), img (schermata vera dell'app) e alt.
   Le voci nuove hanno sempre proBoth:1: il professionista vede il lato professionista e il lato cliente, il cliente solo il suo.
   Una voce senza immagini non compare più come pop-up: resta in «Novità precedenti». Controllo: tools/screens/pop-messaggi.js */
const NEWS=[
{id:'r379fp',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Sezione «Assegnato a» cliccabile con Dis-assegna su ogni programma',t:'Su ogni programma (Allenamento, Alimentazione e Integrazione) trovi la barra «Assegnato a (N) · Gestisci / Dis-assegna»: cliccandola vedi tutti i clienti assegnati e puoi dis-assegnare singoli clienti o tutti in un colpo solo (senza perdere lo storico). Corretto anche «Mostra tutti i programmi» del singolo cliente.',img:I+'r378-assegna-sync.jpg',alt:'Barra Assegnato a con pulsante Gestisci e Dis-assegna'},
 {a:'pro',h:'Prescritto reale nei dettagli degli allenamenti completati',t:'Quando apri un allenamento svolto da un cliente (anche sedute precedenti), la colonna PRESCRITTO ora recupera automaticamente la scheda reale assegnata (serie, ripetizioni, carico, RIR/RPE e note) a confronto diretto con FATTO.',img:I+'r379-prescritto-reale.jpg',alt:'Dettaglio allenamento coach con Prescritto reale e Fatto'},
 {a:'pro',h:'Vocali compatibili su ogni dispositivo (MP4 / WAV 16 kHz)',t:'I messaggi vocali registrati da telefono o computer (chat diretta, gruppi, finestra chat e note esercizio) ora vengono convertiti automaticamente in formato universale sul dispositivo di chi registra, così si riascoltano sempre senza blocchi.',img:I+'r379-vocali-universali.jpg',alt:'Chat con messaggio vocale riproducibile su ogni dispositivo'},
 {a:'client',h:'«Aggiungi pasto» ora apre una finestra comoda in app',t:'Quando aggiungi un pasto extra in Alimentazione non compare più il riquadro di sistema del telefono: si apre una finestrella chiara in app (in tema chiaro e scuro) per scrivere il nome del pasto, con controllo duplicati.',img:I+'r379-aggiungi-pasto.jpg',alt:'Finestra in-app Aggiungi pasto in Alimentazione'},
 {a:'client',h:'Notifiche più ordinate sul telefono, Progressi puliti e Timeline scorrevole',t:'Sul telefono l\'etichetta delle notifiche non si sovrappone più al testo, nei riquadri di Progressi compare una sola icona informazioni, e nella timeline della routine puoi scorrere la pagina liberamente (tieni premuto per spostare un orario).',img:I+'r379-notifiche-mobile.jpg',alt:'Notifiche su telefono ordinate senza sovrapposizioni'}]},
{id:'r378sx',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Prescritto vs Fatto per ogni esercizio',t:'In Allenamento → Completati, aprendo una seduta svolta vedi subito cosa era prescritto (serie, ripetizioni, carico, RIR/RPE e note) a confronto con ciò che il cliente ha davvero fatto.',img:I+'r378-prescritto-fatto.jpg',alt:'Dettaglio allenamento del coach con riquadro Prescritto vs Fatto'},
 {a:'pro',h:'Invia ogni programma a chiunque e aggiorna tutti in automatico',t:'Su ogni programma (Allenamento, Alimentazione e Integrazione) vedi sempre a chi è assegnato e trovi «Invia a altri clienti». Se modifichi un programma condiviso, le modifiche arrivano in automatico a tutti i clienti collegati.',img:I+'r378-assegna-sync.jpg',alt:'Card programma con badge Assegnato a e pulsante Invia a altri clienti'},
 {a:'pro',h:'Notifiche «Da fare» / «Attività» e «Segna come già lette»',t:'In Notifiche trovi «Da fare» e «Attività», il pulsante «Segna come già lette» accanto a «Segna come non lette» e conteggi deduplicati. Anche eventuali errori di rete ora sono spiegati in italiano chiaro.',img:I+'r378-notifiche-coach.jpg',alt:'Schermata Notifiche coach con Da fare, Attività e Segna come già lette'},
 {a:'pro',h:'Elimina i messaggi dei clienti e modifica i tuoi',t:'Come coach puoi eliminare per tutti i messaggi e i vocali dei tuoi clienti sia nei gruppi sia nelle chat dirette. Inoltre puoi modificare il testo dei tuoi messaggi già inviati con «modifica».',img:I+'r378-elimina-coach.jpg',alt:'Chat del coach con i tasti modifica ed elimina sui messaggi'},
 {a:'pro',h:'Idee e segnalazioni: conteggi coerenti e allegati affidabili',t:'Totali, Da gestire e Risolte da verificare coincidono sempre con filtro stato unico; gli allegati che non si caricano mostrano «Riprova».',img:I+'r378-idee-conteggi.jpg',alt:'Gestione Idee con conteggi allineati e filtro stato unico'},
 {a:'client',h:'Copia e incolla con un clic + video in finestrella',t:'Accanto a ogni campo Kg e Ripetizioni trovi l\'icona per copiare subito il valore nella serie sotto (o incollarlo se vuoto) con un solo tocco. Una volta avviato l\'allenamento, video e tecnica restano chiusi e si aprono in una finestrella richiudibile senza perdere i valori inseriti.',img:I+'r378-copia-incolla.jpg',alt:'Tabella serie con icona Copia/Incolla laterale ai numeri e pulsante Video e descrizione tecnica'},
 {a:'client',h:'Storico completo dell\'esercizio e Condividi anche dopo',t:'Dentro ogni esercizio scorri le settimane precedenti con valutazioni, commenti e vocali del coach. Inoltre puoi condividere qualsiasi allenamento già completato anche riaprendolo dallo Storico.',img:I+'r378-storico-condividi.jpg',alt:'Allenamento completato riaperto con il pulsante Condividi'},
 {a:'client',h:'Notifiche: «Segna come già lette»',t:'In Notifiche puoi segnare come già lette tutte le notifiche in un colpo solo oppure una alla volta con «Già letta», aggiornando subito i conteggi.',img:I+'r378-notifiche-cliente.jpg',alt:'Notifiche cliente con Segna come già lette e Già letta per riga'},
 {a:'client',h:'Modifica grammi con Prima → Dopo macro e modifica i tuoi messaggi',t:'Quando cambi i grammi di un alimento del piano vedi subito il confronto Prima (piano) → Dopo con calorie e macro, mentre il piano del coach resta invariato. In chat e nei gruppi ora puoi anche modificare il testo dei tuoi messaggi già inviati, e i vocali nei gruppi hanno timer e conferma.',img:I+'r378-macro-prima-dopo.jpg',alt:'Modifica quantità grammi con riepilogo Prima e Dopo di calorie e macro'}]},
{id:'r373fd',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'I clienti con FitDays si collegano come quelli con Starfit',t:'Alcuni clienti usano la stessa bilancia con l\'app FitDays. Ora la guida che trovano all\'apertura vale per tutte e due, e nella scheda del cliente leggi da quale app arriva il peso.',img:I+'fitdays-collegata.jpg',alt:'La scheda FitDays collegata con l\'ultimo peso e l\'ora della pesata'},
 {a:'client',h:'Usi FitDays? Colleghi anche quella',t:'In Dispositivi c\'è la scheda FitDays, con gli stessi passi di Starfit: attivi Health Connect o Apple Salute nell\'app della bilancia, colleghi una volta e poi ti pesi.',img:I+'fitdays-guida.jpg',alt:'La guida per collegare la bilancia Starfit o FitDays'}]},
{id:'r371dg',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Le tue notifiche divise tra lette e non lette',t:'In Notifiche trovi tre tasti in alto: Tutte, Non lette e Lette, ognuno con il suo numero. Tocca «Non lette» per vedere solo quello che ti manca, «Lette» per ritrovare quello che hai già visto. Il filtro per tipo resta dov’era.',img:I+'diego-notifiche-coach.jpg',alt:'L’elenco delle notifiche del coach con i tasti Tutte, Non lette e Lette'},
 {a:'pro',h:'Le superserie le segni dalla nota',t:'Scrivi «Superserie A» nella nota per il cliente degli esercizi da abbinare: nella vista del programma compaiono con bordo ed etichetta, e il cliente legge con quale esercizio alternare.',img:I+'diego-coach.jpg',alt:'La vista del programma con due esercizi segnati Superserie A'},
 {a:'client',h:'Notifiche divise tra lette e non lette',t:'In Notifiche trovi tre tasti in alto: Tutte, Non lette e Lette, ognuno con il suo numero. Tocca «Non lette» per vedere solo quello che ti manca, «Lette» per ritrovare quello che hai già visto.',img:I+'diego-notifiche.jpg',alt:'L’elenco delle notifiche con i tasti Tutte, Non lette e Lette'},
 {a:'client',h:'La nota sull’esercizio si scrive comoda',t:'Nell’allenamento la nota per il coach su ogni esercizio è un riquadro alto che cresce mentre scrivi: vedi tutta la frase e capisci dove sei. Anche la nota di fine sessione è più grande.',img:I+'diego-nota.jpg',alt:'Il riquadro alto della nota con una frase lunga tutta visibile'},
 {a:'client',h:'Le superserie si vedono subito',t:'Quando due esercizi vanno in superserie, sui riquadri e nella scheda trovi l’etichetta «Superserie» con il bordo colorato e scritto con quale esercizio alternare, senza recupero tra i due.',img:I+'diego-superserie.jpg',alt:'Gli esercizi dell’allenamento con l’etichetta Superserie sui riquadri abbinati'}]},
{id:'r370bl',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Dividi l\'allenamento in blocchi',t:'Nella scheda tocca «+ Blocco» in fondo, oppure «Blocco» dentro un esercizio e poi «Blocco da qui». Dai un nome (Riscaldamento, Forza, Defaticamento), lo chiudi con un clic e lo sposti tenendolo premuto. Le schede senza blocchi restano come sono.',img:I+'blocchi-coach.jpg',alt:'La scheda con i blocchi Riscaldamento, Forza e Defaticamento chiusi'},
 {a:'pro',h:'Riusa i blocchi e scarica il PDF',t:'Dal menu ⋯ di un blocco scegli «Salva come modello»: lo ricarichi in ogni scheda da «+ Blocco» e lo trovi in Modelli, Allenamento. Nella vista del programma il pulsante «PDF» scarica allenamenti, blocchi e carichi settimana per settimana.',img:I+'blocchi-pdf.jpg',alt:'La vista del programma divisa in blocchi con il pulsante PDF'},
 {a:'client',h:'Il tuo allenamento diviso in blocchi',t:'Se il coach ha diviso la scheda in blocchi vedi per ognuno il nome, quanti esercizi ha e quante serie hai fatto. Tocca il titolo per chiuderlo o riaprirlo.',img:I+'blocchi-cliente.jpg',alt:'L\'allenamento con i blocchi Riscaldamento e Forza e le serie completate'}]},
{id:'r364nv',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Il link per prenotare una call lo metti tu',t:'In Agenda, dentro «Prenotazioni online», incolli il link del tuo calendario. Da quel momento i tuoi clienti trovano «Prenota una call» nella chat con te e in Appuntamenti. Se il campo è vuoto il pulsante non compare.',img:I+'prenota-coach.jpg',alt:'Il riquadro Prenotazioni online in Agenda con il campo per il link'},
 {a:'client',h:'Il pasto sta in una schermata',t:'Nel Piano tocchi un pasto e vedi alimenti e grammi, poi «Segna come fatto» o «In parte». Le spiegazioni lunghe restano chiuse finché non le apri.',img:I+'pasto-semplice.jpg',alt:'Il pranzo con gli alimenti, Aggiungi alimento e Segna come fatto'},
 {a:'client',h:'Aggiungi quello che mangi in più, anche con foto o voce',t:'«Aggiungi alimento» prende il posto di «Ho mangiato altro». Fotografa il piatto, racconta a voce cosa hai mangiato o scrivilo: l\'AI stima calorie e macro, tu correggi e salvi. Il coach lo vede nel tuo Diario.',img:I+'aggiungi-alimento.jpg',alt:'La finestra con Scatta, Dalla galleria, il vocale e il campo per scrivere'},
 {a:'client',h:'La giornata si riadatta',t:'Dopo un\'aggiunta l\'app ti chiede se era in più o al posto del pasto e, se vuoi, cambia le quantità dei pasti che ti restano. Quelli già segnati non si toccano.',img:I+'pasto-riadatta.jpg',alt:'La domanda Ricalcolo i pasti successivi con le tre risposte'},
 {a:'client',h:'Scegli la giornata dal menù',t:'Se il tuo piano ha almeno tre giornate (allenamento al mattino, riposo e così via) le trovi in un menù a tendina sopra i pasti.',img:I+'giornata-tendina.jpg',alt:'Il menù Giornata di oggi sopra i riquadri dei pasti'},
 {a:'client',h:'«Il coach consiglia»',t:'Le note del coach sul piano, sulla giornata scelta e sui singoli pasti stanno insieme in questo pulsante, sotto la giornata.',img:I+'coach-consiglia.jpg',alt:'La finestra Il coach consiglia con le note del piano, della giornata e della colazione'},
 {a:'client',h:'Prenota una call dalla chat',t:'Se il tuo coach ha attivato le prenotazioni, in cima alla chat con lui e in Appuntamenti trovi «Prenota una call»: scegli giorno e ora dal suo calendario.',img:I+'prenota-call.jpg',alt:'La chat con il coach e il pulsante Prenota una call'}]},
{id:'r364cm',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'both',h:'I nomi degli spazi si leggono per intero',t:'In Community, sul telefono, nome e descrizione dello spazio andavano a capo lettera per lettera. Adesso stanno su righe normali, con i pulsanti sopra.',img:I+'community-titolo.jpg',alt:'La testata di uno spazio della Community con nome e descrizione leggibili'},
 {a:'client',h:'In Dashboard solo i tuoi dati veri',t:'Se il tuo dispositivo non misura il recupero, il punteggio di esempio non compare più. L\'app si riapre subito sulla tua pagina, e le barre in alto e in basso hanno lo stesso colore.',img:I+'home-dati-veri.jpg',alt:'La Dashboard con i riquadri della propria situazione e il peso'}]},
{id:'r362sf',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Bilancia Starfit dei clienti: vedi se funziona',t:'Nella scheda del cliente, in Dispositivi, trovi la bilancia Starfit con l\'ultima sincronizzazione, l\'ultimo peso ricevuto e l\'ora. Se il telefono del cliente smette di mandare dati lo leggi lì, con il motivo quando il telefono lo indica.',img:I+'starfit-coach.jpg',alt:'La scheda Dispositivi di un cliente con la bilancia Starfit collegata e l\'ultimo peso'},
 {a:'client',h:'Collega la bilancia Starfit',t:'In Dispositivi c\'è la scheda Starfit. Su Android la colleghi una volta: poi ti pesi e il peso arriva in Progressi da solo, anche con Meridian chiusa. Su iPhone serve il comando gratuito «Meridian Salute» con un\'automazione che crei tu: i passi sono nella scheda.',img:I+'starfit-collegata.jpg',alt:'La scheda della bilancia Starfit collegata, con ultima sincronizzazione e ultimo peso'}]},
/* novità del 27 e 28/12, uscite allora senza pop-up (Davide 29/12: «sì, attiva i pop-up»). Le attività guidate (PR 550) non sono qui: escono con la loro pubblicazione */
{id:'r365al',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'client',h:'Inizia un\'attività con un tocco',t:'In Attività, sotto «Inizia adesso», scegli camminata, palestra, bici, corsa o altro e parte il cronometro. Funziona anche senza orologio.',img:I+'attivita-inizia.jpg',alt:'I pulsanti di Inizia adesso con camminata, palestra, bici, corsa e cyclette'},
 {a:'client',h:'Termina quando hai finito',t:'Il cronometro va avanti anche se chiudi l\'app, e lo ritrovi in Dashboard e in Allenamento. Con «Termina» durata e orari si salvano e il coach li vede.',img:I+'attivita-termina.jpg',alt:'Una camminata in corso con i pulsanti Termina, Pausa e Scarta'},
 {a:'client',h:'Salta un esercizio',t:'Macchina occupata o un fastidio? «Salta esercizio» ti porta al successivo e non ti riporta indietro. Se cambi idea lo riapri e tocchi «Riprendi esercizio». Il coach legge che l\'hai saltato.',img:I+'salta-esercizio.jpg',alt:'La scheda di un esercizio con il pulsante Salta esercizio'},
 {a:'client',h:'Cosa hai fatto le altre volte',t:'Dentro ogni esercizio scorri lo storico, una scheda per volta con tutte le serie. Sopra trovi la tua ultima nota.',img:I+'storico-esercizio.jpg',alt:'Lo storico di un esercizio con le serie scritte per esteso e l\'ultima nota'},
 {a:'client',h:'Le serie segnate non si perdono',t:'Se esci prima di «Invia report e termina», serie, carichi e note restano salvati. La volta dopo scegli tu: «Registralo» nel giorno giusto oppure «Riprendi da lì».',img:I+'serie-conservate.jpg',alt:'Un allenamento fatto ma non registrato, con Registralo e Riprendi da lì'}]},
{id:'r365gr',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Il diario del cliente, pasto per pasto',t:'Il previsto è una riga per alimento con la quantità. Sotto vedi quello che il cliente ha mandato: foto, vocali con il testo, alimenti con grammi e calorie e i dubbi dell\'AI. La notifica di un pasto apre proprio quel pasto.',img:I+'diario-coach.jpg',alt:'Il pranzo nel diario di un cliente, con il previsto dal piano e la foto del piatto'},
 {a:'pro',h:'Il numero sulla campanella si azzera',t:'Tocchi la campanella e il numero sparisce. Torna quando arriva qualcosa di nuovo, o se usi «Segna come non lette».',img:I+'campanella-zero.jpg',alt:'La barra in alto del professionista con la campanella senza numero'},
 {a:'both',h:'Chiama qualcuno con @',t:'Nei gruppi e in Community scrivi @ e scegli il nome dall\'elenco. Chi menzioni riceve una notifica che dice che l\'hai menzionato.',img:I+'menzioni-gruppo.jpg',alt:'L\'elenco dei membri del gruppo che compare scrivendo la chiocciola'},
 {a:'both',h:'Elimina un vocale dal gruppo',t:'Accanto all\'ora dei tuoi vocali c\'è «elimina»: dopo la conferma il vocale sparisce per tutti. Il coach può togliere anche quelli degli altri.',img:I+'vocale-elimina.jpg',alt:'La richiesta di conferma prima di eliminare un vocale'},
 {a:'both',h:'Dalla notifica dritto al messaggio',t:'Tocchi la notifica di un messaggio e si apre quella chat, con il messaggio nuovo già in fondo. Se avevi un testo a metà lo ritrovi.',img:I+'notifica-chat.jpg',alt:'La chat con il coach aperta sull\'ultimo messaggio'},
 {a:'both',h:'Calorie e macro: la media al giorno',t:'Negli andamenti il numero grande è la media dei giorni con pasti segnati. Il giorno in corso resta fuori finché non finisce.',img:I+'media-giorno.jpg',alt:'Il grafico delle calorie con la media al giorno e l\'obiettivo'},
 {a:'client',h:'Ogni promemoria ha il suo giorno',t:'Acqua e integratori mostrano giorno e ora. Quando confermi, segni solo quel promemoria. Quelli dei giorni scorsi stanno a parte e non contano nel numero rosso.',img:I+'promemoria-giorni.jpg',alt:'I promemoria di oggi da confermare e, sotto, quelli scaduti dei giorni scorsi'}]},
{id:'r366sg',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'La bilancia Starfit la propone l\'app ai tuoi clienti',t:'Quando un cliente apre Meridian dal telefono e non ha ancora collegato la bilancia, trova la guida già aperta. Tu non devi mandare niente. Appena arriva una pesata la vedi nella sua scheda, in Dispositivi e nei Progressi.',img:I+'starfit-arrivata.jpg',alt:'Il messaggio Starfit è collegata con l\'ultimo peso ricevuto'},
 {a:'client',h:'Collega Starfit in due passi su Android',t:'La guida si apre da sola. Attivi Health Connect in Starfit, poi tocchi «Collega Starfit» e consenti tutto, compreso l\'accesso in background. Se non hai questa bilancia tocca «Non ho una bilancia Starfit» e non te lo chiediamo più.',img:I+'starfit-proposta.jpg',alt:'La guida Collega la tua bilancia Starfit con i due passi'},
 {a:'client',h:'Su iPhone i passi sono più chiari',t:'Safari scarica il comando «Meridian Salute» ma non lo apre: ora la guida ti dice dove trovarlo, come incollare il codice e come farlo partire quando chiudi Starfit.',img:I+'starfit-iphone-passi.jpg',alt:'I passi per iPhone, dal download di Safari all\'automazione in Comandi'}]},
{id:'r367tm',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'L\'orologio di un cliente si ferma? Glielo dice l\'app',t:'Quando a un cliente arrivano ancora i passi ma battito e sonno sono fermi da almeno quattro giorni, in Dispositivi e in Dati salute trova un avviso con le cose da controllare. I passi di quei giorni leggili con cautela: con ogni probabilità li conta il telefono.',img:I+'orologio-fermo.jpg',alt:'L\'avviso che l\'orologio non manda più battito e sonno, con i passi da fare'},
 {a:'client',h:'Le serie stanno tutte nello schermo',t:'Kg, ripetizioni e «Fatta» si vedono insieme, anche con i caratteri grandi. Quando spunti una serie la pagina resta ferma e il recupero scorre lì sotto. «Avvia» lo fa partire quando vuoi.',img:I+'serie-recupero.jpg',alt:'La tabella delle serie con la colonna Fatta e il recupero che scorre'},
 {a:'client',h:'Cosa c\'è dentro un pasto aggiunto',t:'Se aggiungi un pasto con una foto o un vocale, sotto al totale leggi ogni alimento con grammi e calorie. Così controlli che l\'AI abbia capito tutto.',img:I+'alimenti-aggiunti.jpg',alt:'Una colazione aggiunta con panettone e latte, grammi e calorie di ognuno'},
 {a:'client',h:'«Non mangiato» accanto a ogni alimento',t:'Hai saltato un alimento del piano? Un tocco su «Non mangiato» e le calorie si aggiornano. «Rimetti» torna alla quantità prevista.',img:I+'non-mangiato.jpg',alt:'Un alimento segnato come non mangiato con il pulsante Rimetti'},
 {a:'client',h:'Notifiche più larghe',t:'Il testo di ogni notifica usa tutta la riga e «Non letta» sta sotto.',img:I+'notifiche-larghe.jpg',alt:'L\'elenco delle notifiche con il testo a tutta larghezza'}]},
{id:'r368ac',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Fai entrare un cliente con un tocco',t:'In Clienti tocca «+ Nuovo cliente»: accanto a ogni nome trovi «Entra con un tocco». Crea un link personale senza password, valido 7 giorni e una volta sola. Mandalo solo a quel cliente: chi lo apre entra nel suo profilo.',img:I+'entra-tocco-coach.jpg',alt:'Il link Entra con un tocco accanto al nome di un cliente'},
 {a:'client',h:'Password dimenticata? La cambi da solo',t:'Nella schermata Accedi tocca «Password dimenticata?» e scrivi email o numero di telefono. Con il codice che ricevi scegli una nuova password. Se l\'invio dei codici non è attivo, il coach riceve un avviso e ti manda lui il link.',img:I+'password-dimenticata.jpg',alt:'La finestra Password dimenticata con il campo per email o telefono'}]},
{id:'r357et',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Alimenti dall\'etichetta anche per te',t:'Il tasto «Fotografa la tabella nutrizionale» è anche in «Alimenti e ricette»: fotografi la confezione, controlli i valori e l\'alimento entra tra i tuoi, insieme a quelli creati dai tuoi clienti.',img:I+'etichetta-confezione.jpg',alt:'Un nuovo alimento con la foto della confezione e i valori per 100 g'},
 {a:'client',h:'Fotografa la tabella nutrizionale',t:'Nel Diario, quando aggiungi un alimento, tocca «Fotografa la tabella nutrizionale» e inquadra la confezione: calorie, proteine, carboidrati, grassi, zuccheri, fibre e sale per 100 g si scrivono da soli. Controlla i numeri, dai un nome, aggiungi la foto della confezione e salva.',img:I+'etichetta-letta.jpg',alt:'La scheda di un nuovo alimento con i valori letti dalla foto dell\'etichetta'},
 {a:'client',h:'Codice a barre non trovato? Basta la foto',t:'Se la scansione non trova il prodotto, il tasto per fotografare la tabella è lì sotto. Una volta salvato, la scansione dopo lo riconosce.',img:I+'etichetta-codice.jpg',alt:'La scansione di un prodotto non trovato con il tasto per fotografare la tabella'},
 {a:'client',h:'La risposta rapida non copre più il messaggio',t:'Quando apri la notifica di un messaggio o di una risposta su un esercizio, emoji e frasi pronte stanno sotto e quello che ti ha scritto il coach si legge intero.',img:I+'risposta-leggibile.jpg',alt:'La risposta del coach su un esercizio, visibile per intero, con sotto emoji e frasi pronte'},
 {a:'both',h:'Chat di gruppo più leggibili sul telefono',t:'Il nome del gruppo sta su una riga e lo spazio resta ai messaggi. Il campo per scrivere è largo quanto lo schermo, anche se tieni la barra del menu di lato.',img:I+'gruppo-leggibile.jpg',alt:'La chat di gruppo Ricette sul telefono con i messaggi in vista'}]},
{id:'r343vg',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Viaggi: il piano di chi parte',t:'Nel menu trovi Viaggi, e la stessa linguetta è nella scheda di ogni cliente. Parti da un modello (lavoro, vacanza, lungo viaggio, trasferta breve) o da zero, poi sposti, spegni o aggiungi i blocchi. Il cliente vede il viaggio solo quando lo attivi e le note interne restano a te.',img:I+'viaggi-modelli.jpg',alt:'La sezione Viaggi con i modelli tra cui scegliere'},
 {a:'pro',h:'Quanto portare, già calcolato',t:'Prendi gli integratori dal protocollo del cliente, scegli cosa assume prima di partire e cosa in viaggio, e l\'app calcola la quantità totale, quanto manca e quante confezioni comprare. Se cambi le date o la dose, i numeri si aggiornano.',img:I+'viaggi-quantita.jpg',alt:'Un integratore con la quantità totale, quella che manca e le confezioni da comprare'},
 {a:'client',h:'Il tuo viaggio, tutto in una pagina',t:'Quando il coach attiva il tuo viaggio lo trovi in Viaggi: cosa prendere ora, cosa mettere in valigia e quanto te ne serve. Segna quanto ne hai già e il numero si aggiorna. La pagina si apre anche se sei senza connessione, dopo averla vista una volta.',img:I+'viaggi-cliente-integrazione.jpg',alt:'Gli integratori del viaggio divisi tra prima di partire e durante il viaggio'},
 {a:'client',h:'La checklist prima di partire',t:'Documenti, acquisti e cose da preparare, con la data entro cui farle. Spunti le tue e vedi quelle a cui pensa il coach. In fondo puoi lasciargli una nota sul viaggio.',img:I+'viaggi-checklist.jpg',alt:'La checklist del viaggio con le voci da spuntare'}]},
{id:'r330rn',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Rispondi e reagisci dalla notifica',t:'Arriva un messaggio, un allenamento o un\'attività: dalla finestrella mandi un\'emoji, una frase pronta con i dati veri di quella seduta o un testo scritto da te, e la persona lo riceve in chat. Con l\'app Android aggiornata e su computer con Chrome o Edge resti dove sei. Su iPhone tocchi la notifica e trovi la stessa barra già pronta.',img:I+'risposta-android.jpg',alt:'La notifica di un\'attività con emoji, frasi pronte e il tasto Rispondi'},
 {a:'pro',h:'Emoji e frasi tue',t:'In Notifiche, dalla campanella, apri «Risposte rapide dalla notifica» e scrivi le tue emoji e le tue frasi: compaiono per prime. Con {nome} l\'app mette il nome della persona. Da lì puoi anche spegnerle.',img:I+'risposta-scelte.jpg',alt:'Il riquadro con le emoji e le frasi personali'},
 {a:'client',h:'Rispondi al coach dalla notifica',t:'Nella notifica leggi per intero cosa ti ha scritto il coach, anche se i messaggi sono più di uno, e rispondi da lì con un\'emoji, una frase pronta o un testo. Su iPhone tocchi la notifica e trovi le risposte già pronte in fondo allo schermo.',img:I+'risposta-messaggio.jpg',alt:'La notifica con i messaggi del coach e il tasto Rispondi'},
 {a:'client',h:'A cosa si riferisce il coach',t:'Quando il coach commenta un allenamento, un pasto o un\'uscita, in chat vedi sopra al messaggio a quale si riferisce. Toccalo e si apre.',img:I+'risposta-chat.jpg',alt:'Un messaggio del coach con sopra il nome dell\'attività'}]},
{id:'r327pm',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'I tuoi messaggi arrivano in primo piano',t:'Quello che scrivi a un cliente gli compare subito in un pop-up, quando apre l\'app o mentre la sta usando. Lo tocca ed entra nella chat con te. Se lo chiude resta «da leggere», così le spunte dicono il vero. I messaggi automatici del Coach AI non aprono il pop-up.',img:I+'r325-coach.jpg',alt:'La chat del professionista con il messaggio appena inviato'},
 {a:'pro',h:'L\'andamento dell\'allenamento nel tempo',t:'Nella scheda di ogni cliente la linguetta «Andamento allenamento» mostra settimana per settimana serie, carichi e altri parametri per gruppo muscolare. Scegli tutto lo storico o un solo programma. La trovi anche in Allenamento, dentro «Volume», con «Nel tempo».',img:I+'andamento.jpg',alt:'Il grafico delle serie allenanti per gruppo muscolare, settimana per settimana'},
 {a:'client',h:'Il messaggio del coach ti compare subito',t:'Quando il tuo coach ti scrive, trovi il suo messaggio davanti appena entri nell\'app, e anche mentre la usi. Toccalo e sei già nella chat per rispondere.',img:I+'r325-popup.jpg',alt:'Il pop-up con il messaggio del coach e il tasto Apri la chat e rispondi'},
 {a:'both',h:'Le novità con le schermate',t:'Ogni novità ha la schermata che mostra cosa è cambiato. In fondo a questa finestra «Novità precedenti» apre quelle che hai perso.',img:I+'r325-novita.jpg',alt:'Una novità con spiegazione e schermata'}]},
{id:'r329pn',t:'Novità in Meridian',audience:'pro',proBoth:1,b:[
 {a:'pro',h:'Ogni notifica che ricevi resta in Notifiche',t:'Pasti segnati nel diario, peso e misure, foto, video sugli esercizi, abbonamenti, invii programmati e report ora hanno la loro riga in Dashboard, Notifiche, anche quelli degli ultimi 30 giorni. La tocchi e si apre l\'elemento: per un pasto, il Diario del cliente in quel giorno. In «Numero rosso» scegli se contarli.',img:I+'r329-notifiche.jpg',alt:'Due righe in Notifiche con il pranzo e la colazione segnati da un cliente'},
 {a:'client',h:'Per i tuoi clienti non cambia niente',t:'Il loro elenco Notifiche mostrava già tutti gli avvisi che ricevono. Continuano a trovarli lì come prima.',img:I+'r329-cliente.jpg',alt:'L\'elenco Notifiche del cliente con un post in community e un questionario'}]},
{id:'r325fx',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Cerca un cliente senza interruzioni',img:I+'cerca-clienti.jpg',alt:'La ricerca in Clienti con i risultati che si restringono mentre scrivi',t:'Ricerca clienti: ora scrivi il nome tutto di seguito, il campo resta dentro lo schermo anche sul telefono e i risultati si restringono mentre scrivi.'},
 {a:'pro',h:'«Invia ora» sugli invii programmati',img:I+'invia-ora.jpg',alt:'Il riquadro Invii programmati con il tasto Invia ora',t:'Invii programmati: in Piani ogni invio in arrivo ha «Invia ora» oltre a modifica e annulla; nelle Automazioni, in «Clienti nel flusso», «Fai partire ora» fa partire subito il prossimo passo.'},
 {a:'client',h:'Note esercizio più pulite',img:I+'note-esercizio.jpg',alt:'Le note di un esercizio con i soli messaggi tuoi e del coach',t:'Note esercizio: il segnale tecnico di correzione archiviata non compare più tra i messaggi.'}]},
{id:'r324vz',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Video più leggeri',img:I+'video-invio.jpg',alt:'La bolla del video in chat con la percentuale di caricamento',t:'Ogni video caricato, da te o dai clienti, si alleggerisce da solo prima di partire: circa 7 MB al minuto, con la tecnica che resta leggibile. Vale in chat, gruppi, Community, allenamenti, libreria esercizi, bacheca e questionari. I video già presenti restano com\'erano.'},
 {a:'client',h:'I video partono più in fretta',img:I+'video-invio.jpg',alt:'La bolla del video in chat con la percentuale di caricamento',t:'I video partono più in fretta e consumano meno dati: l\'app li alleggerisce da sola prima di caricarli. Puoi scegliere anche video pesanti dalla galleria.'}]},
{id:'r321vc',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Registra un video dalla chat',img:I+'video-camera.jpg',alt:'La videocamera accanto al microfono nella riga di scrittura',t:'Video in chat come su WhatsApp: tocca la videocamera accanto al microfono, registra, riguarda e invia. Vale nelle chat con i clienti, nelle chat flottanti, nei gruppi e in Community.'},
 {a:'client',h:'Registra un video dalla chat',img:I+'video-camera.jpg',alt:'La videocamera accanto al microfono nella riga di scrittura',t:'Video in chat come su WhatsApp: tocca la videocamera accanto al microfono, registra, riguarda e invia. Vale con il tuo coach, nei gruppi e in Community.'}]},
{id:'r319cs',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',t:'Ogni modifica per un cliente (piani, roadmap, altro) genera un messaggio tuo con link diretto alla sezione: alla prossima apertura il cliente lo vede per primo in popup e chiudendolo lo segna letto, badge incluso.'},
 {a:'pro',t:'Ricerca clienti fluida: scrivi il nome tutto di seguito, senza microblocchi dopo la prima lettera. I risultati si aggiornano mentre scrivi, su computer e telefono.'},
 {a:'client',t:'Ricerca più fluida: scrivi senza interruzioni, i risultati si aggiornano mentre scrivi.'}]},
{id:'r315pm',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'client',h:'Più foto e vocali per pasto',img:I+'pasto-foto.jpg',alt:'La finestra del pasto con foto e vocale',t:'Pasti: ora puoi mettere fino a 6 foto e 5 vocali nello stesso pasto. L\'AI li legge tutti insieme prima di fare la stima.'},
 {a:'client',h:'Gli ingredienti uno per uno',img:I+'pasto-stima.jpg',alt:'La stima con alimenti, grammi e calorie da correggere',t:'Se dici «carbonara» o «lasagne» vedi gli ingredienti uno per uno (pasta, guanciale, tuorlo, pecorino) con i grammi ipotizzati. Se li sai meglio li correggi e il totale si aggiorna.'},
 {a:'client',t:'I vocali mostrano quanto durano e a che punto sei. Se una parola è stata capita male, l\'AI la confronta con la foto e ti dice come l\'ha intesa.'},
 {a:'pro',h:'Il pasto completo nel Diario del cliente',img:I+'pasto-coach.jpg',alt:'Il Diario del cliente con foto, vocale e alimenti',t:'Diario dei clienti: nei pasti con foto e vocale trovi tutti i vocali con la loro durata e i piatti composti divisi negli ingredienti, con i grammi.'}]},
{id:'r310sg',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'client',h:'Conferma a ogni salvataggio',img:I+'segnato-conferma.jpg',alt:'La conferma in alto con quantità, orario e totale',t:'Quello che inserisci ora si vede subito: a ogni salvataggio compare in alto «✓» con cosa hai segnato, l\'orario e il totale di oggi.'},
 {a:'client',h:'Tutto quello che hai segnato oggi',img:I+'segnato-elenco.jpg',alt:'L\'elenco di Segnato oggi con Modifica e Togli',t:'In Oggi trovi «Segnato oggi»: acqua, attività, pasti, peso e misure, allenamenti e check-in con l\'orario. Da lì puoi modificare o togliere, e rivedere i giorni prima.'},
 {a:'client',t:'Acqua: vedi ogni bevuta con ora e quantità. Se scrivi 2 ti chiede se intendevi 2 litri.'},
 {a:'pro',h:'Cosa vedono i tuoi clienti',img:I+'segnato-elenco.jpg',alt:'L\'elenco di Segnato oggi con Modifica e Togli',t:'I clienti ora hanno «Segnato oggi» nella loro pagina Oggi: vedono, correggono e tolgono quello che inseriscono (acqua, attività, pasti, misure).'}]},
{id:'r309st',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'Allenamenti da Zwift, Technogym e Strava',img:I+'attivita-file.jpg',alt:'L\'attività letta dal file, prima di salvarla',t:'Attività del cliente: arrivano anche gli allenamenti fatti su Zwift, Technogym o Strava che Garmin non passa. Il cliente carica il file e tu vedi potenza, battito, distanza e dislivello.'},
 {a:'client',h:'Carica un allenamento da file',img:I+'attivita-file.jpg',alt:'L\'attività letta dal file, prima di salvarla',t:'Attività: con «Carica da Strava o da file» aggiungi un allenamento che sta solo su Strava o Zwift. Se c\'è già dal tuo dispositivo, si completa senza doppioni.'}]},
{id:'r307ga',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',h:'I dati tecnici di ogni attività',img:I+'attivita-dettaglio.jpg',alt:'Il dettaglio di un\'uscita in mountain bike',t:'Attività del cliente: tocca una singola attività Garmin e si aprono i dati tecnici, con zone cardiache, ritmo o velocità, cadenza, potenza, dislivello, training effect, grafici punto per punto, parziali e giri.'},
 {a:'client',h:'Tutti i dati del tuo Garmin',img:I+'attivita-dettaglio.jpg',alt:'Il dettaglio di un\'uscita in mountain bike',t:'Attività: tocca una singola attività e vedi tutti i dati mandati dal tuo Garmin, con zone cardiache, grafici punto per punto, parziali e giri. Per aggiungere una nota usa «Note e modifica».'}]},
{id:'r306fv',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',t:'Pasti con foto e vocale: i tuoi clienti fotografano il piatto o raccontano cosa hanno mangiato, l\'AI calcola calorie e macro e loro correggono prima di salvare. Nel Diario del cliente vedi foto, vocale, alimenti e grammi.'},
 {a:'client',t:'Mangi fuori o non sai le quantità? In ogni pasto del Piano e nel Diario trovi «📷 Foto» e «🎤 Vocale»: fotografa il piatto, racconta cosa hai mangiato, o tutte e due. L\'AI calcola calorie e macro, tu correggi e salvi. Il coach vede tutto.'}]},
{id:'r305mi',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',h:'Chi ha letto il tuo messaggio',img:I+'info-messaggio.jpg',alt:'La finestra Info messaggio con letti, arrivati e non arrivati',t:'Gruppi e Community: sotto ogni tuo messaggio leggi «Letto da 12 di 33». Toccalo per aprire «Info messaggio»: chi l\'ha letto, a chi è arrivato e a chi no, con data e ora.'}]},
{id:'r304nd',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',t:'Note esercizio: ogni tuo commento ha ora «🗑 Elimina». Toccalo, conferma, e quel singolo commento sparisce anche per il cliente. I commenti del cliente non si possono eliminare.'},
 {a:'pro',t:'Anche Dave può eliminare un tuo singolo commento nelle note esercizio: digli quale (cliente, esercizio, testo) e conferma la carta che ti mostra prima di eliminarlo.'},
 {a:'client',t:'Note esercizio: ogni tuo commento ha ora «🗑 Elimina». Toccalo, conferma, e quel singolo commento sparisce anche per il coach. I commenti del coach non si possono eliminare.'}]},
{id:'r303rm',t:'Novità in Meridian',audience:'both',proBoth:1,b:[
 {a:'pro',t:'Mappa del percorso: la prima visione è il Percorso 3D, poi Timeline e Plancia. Sotto la mappa trovi la Roadmap completa: fasi numerate e datate, con allenamento, alimentazione e integrazione e il loro stato (bozza, programmato, inviato, attivo).'},
 {a:'pro',t:'Nella scheda cliente e nella card «Piani assegnati» vedi anche gli invii programmati con la loro data.'},
 {a:'client',t:'Il tuo percorso si apre in 3D: scorri e cammina dentro le fasi. Sotto trovi la Roadmap completa con le specifiche di ogni fase; il dettaglio del piano arriva quando il coach te lo invia.'},
 {a:'client',t:'In ogni fase il tasto del piano ti dice se è già assegnato, in arrivo o non ancora assegnato.'}]},
{id:'r302mk',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Dave, modifica piano alimentare attivo: conteggi attesi obbligatori e verificati prima di scrivere; giornate o pasti duplicati rifiutati, opzioni annidate appiattite, originale ripristinato se la rilettura differisce. Niente più successi dichiarati con conteggi sbagliati.'}]},
{id:'r300al',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Allenamento: su telefono si apre e scorre senza bloccarsi. Ogni programma è una riga chiusa con numero (F1, F2…), tipo e date: toccala per vedere microcicli, sedute ed esercizi.'}]},
{id:'r299tb',t:'Novità in Meridian',audience:'both',b:[
 {a:'pro',t:'Allenamento, alimentazione e integrazione di ogni cliente ora si leggono anche come tabella: esercizi per settimana, pasti per giornata, integratori per dose. Tocca «Tabella» nella scheda cliente, in Allenamento o in Piani.'},
 {a:'pro',t:'In tabella ci sono i piani in corso, quelli programmati, le bozze e i precedenti, con stato, inizio e fine.'},
 {a:'client',t:'Allenamento, alimentazione e integrazione: tocca «Tabella» per vedere tutto il piano in uno schema, insieme ai piani precedenti. «Elenco» riporta alla vista di sempre.'}]},
{id:'r298ps',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Invio programmato: da una bozza di allenamento, alimentazione o integrazione tocca «📅 Programma invio», scegli data, ora e messaggio. Il cliente la riceve da solo in quel momento, prima non vede niente.'},
 {a:'pro',t:'In Piani trovi «Invii programmati» con tutto quello che deve partire: puoi cambiare data e messaggio o annullare.'}]},
{id:'r294ap',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Scheda cliente, Alimentazione: vedi solo il titolo del piano con calorie, macro e date. Toccalo per aprire il piano completo e i piani precedenti con inizio, fine e spostamenti.'},
 {a:'pro',t:'Scheda cliente: da Allenamento, Alimentazione e Integrazione assegni un nuovo programma o piano. Cerchi tra modelli, bozze e lavori già fatti, lo apri e lo assegni così o lo modifichi prima.'}]},
{id:'r293mk',t:'Novità in Meridian',audience:'both',b:[
 {a:'client',t:'Piano alimentare: tasti «Pasto precedente» e «Pasto successivo» leggibili per intero sul telefono.'},
 {a:'pro',t:'Dave può modificare il piano alimentare attivo esistente in blocco: varianti colazione, tutte le alternative senza troncamento, nomi e note, con backup e verifica conteggi nel database.'}]},
{id:'r292dm',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Dashboard più chiara: se il programma è concluso non mostra più schede vecchie o allenamenti dimostrativi da fare.'},
 {a:'client',t:'Su smartphone la Dashboard è più compatta e leggibile.'},
 {a:'client',t:'Barra laterale sul telefono: etichette intere e pagina mai coperta o tagliata, anche su schermi stretti.'},
 {a:'client',t:'Tasti in alto tutti uguali; nel menu trovi anche «Scarica l\'app Meridian» se usi il browser.'}]},
{id:'r290mk',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Piano alimentare: i tasti «Pasto precedente» e «Pasto successivo» ora si leggono per intero, anche sul telefono.'}]},
{id:'r289ra',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Allenamenti già svolti: toccali nello Storico (o in Oggi, tra i completati) per rientrarci e aggiungere video, note o serie che avevi lasciato indietro.'},
 {a:'client',t:'Le correzioni non cancellano niente: il coach vede la versione nuova e com’era prima.'}]},
{id:'r287fb',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Allenamento: i programmi arrivati da Coach Plus si vedono interi, con tutte le sedute della settimana.'},
 {a:'client',t:'Barra a sinistra o a destra sul telefono: non copre più la pagina.'},
 {a:'client',t:'Oggi: acqua bevuta in vista tra i riquadri in alto (se usi il promemoria) e scelta tra vista semplice e completa in cima alla pagina.'}]},
{id:'r286vu',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Video dell’allenamento e delle note esercizio: ora vedi la percentuale mentre si caricano, e se la rete cade riprovano da soli.'},
 {a:'client',t:'Se un video non parte leggi il motivo e tocchi «Riprova», senza perdere serie e note.'},
 {a:'client',t:'Hai già chiuso l’allenamento? In Storico allenamenti tocca «📹 Video» e aggiungi i file dopo.'}]},
{id:'r285rv',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Riscaldamento: ogni movimento ha il suo video anche per te, compresi i riscaldamenti dei singoli microcicli.'},
 {a:'client',t:'Anche gli esercizi sostituiti in un microciclo mostrano il loro video.'}]},
{id:'r284dv',t:'Novità in Meridian',audience:'pro',b:[
 'Dave owner non usa più quota mensile, piano o AI personale: percorso gratuito dedicato con riserve automatiche.',
 'Bozze verificate prima del successo: sedute esatte, colazioni richieste e integrazione con nome/fase.',
 'Ripresa senza cloni: una bozza incompleta viene completata sulla stessa bozza; se è mista Dave si ferma e segnala i conteggi.']},
{id:'r283ca',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Dave attiva davvero le bozze confermate: verifica nel database che il cliente le veda prima di dire «Applicate».'},
 {a:'both',t:'Schede più leggere: programmi chiusi non caricano microcicli ed esercizi finché non li apri.'},
 {a:'pro',t:'Ricerca programmi persistente: testo e filtri restano dopo ricarica e redraw.'}]},
{id:'r282fd',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Menu telefono più pulito: icone stilizzate, Impostazioni nel menu in alto a destra e un solo pulsante Esci.'},
 {a:'client',t:'Tema scuro più leggibile e barre superiore e inferiore con lo stesso sfondo.'},
 {a:'client',t:'Ricerca alimenti senza doppioni accidentali; menu a tendina che si chiudono toccando fuori senza far scorrere la pagina dietro.'},
 {a:'pro',t:'Idee e segnalazioni: anche le richieste anonime in Bacheca compaiono in Gestione.'}]},
{id:'r281dv',t:'Novità in Meridian',audience:'pro',b:[
 'Dave per il professionista owner: fallback automatico tra modelli gratuiti se uno esaurisce la quota.',
 'Creazione bozze senza duplicati: se una fase esiste già viene riusata.',
 'Programmi incompleti non vengono più salvati a metà.']},
{id:'r280fd',t:'Novità in Meridian',audience:'client',b:[
 'Timeline su smartphone più leggibile: non inclinata, pannello dettaglio dentro lo schermo.',
 'Nutrizione: dettaglio alimenti più leggibile; barra di ricerca posizionabile in alto, in basso, laterale o entrambe.',
 'Progressi: icona «i» sui riquadri con dettagli.',
 'Menu ricerca: non copre più messaggi e notifiche.',
 'Apertura app più stabile e dashboard coerente in modalità chiara e scura.']}];
const dc=()=>window.DC||{};
const OWNER_EMAILS=['dsmultiverse26@gmail.com','back2bro25@gmail.com'];
function roleOf(d){return d&&d.prof&&d.prof.role==='pro'?'pro':'client'}
function isOwner(d){return !!(d&&((d.prof&&d.prof.is_owner)||(d.me&&OWNER_EMAILS.includes(String(d.me.email||'').toLowerCase()))))}
/* punti visibili: proBoth -> professionista entrambe le sezioni etichettate;
   cliente sempre solo punti cliente/both, senza intestazione di sezione */
function pointsFor(n,role,owner){
 const pts=(n.b||[]).map(x=>typeof x==='string'?{a:n.audience||'both',t:x}:x);
 if(role==='pro'&&n.proBoth)return pts.map(x=>({sec:x.a==='pro'?'Professionista':x.a==='client'?'Cliente':'Professionista e cliente',t:x.t,h:x.h,img:x.img,alt:x.alt,href:x.href,link:x.link}));
 return pts.filter(x=>x.a==='both'||x.a===role).map(x=>({sec:null,t:x.t,h:x.h,img:x.img,alt:x.alt,href:x.href,link:x.link}));
}
function seenKey(n,role){return n.id+':'+role+(role==='pro'&&n.proBoth?':both':'')}
function visible(n,role,owner){return pointsFor(n,role,owner).length>0}
async function seen(n,role){const d=dc();const idx=NEWS.indexOf(n);const keys=(idx>=0?NEWS.slice(idx):[n]).map(x=>seenKey(x,role));keys.forEach(k=>{try{localStorage.setItem('newsSeen:'+k,'1')}catch(e){}});if(d.sb&&d.me&&d.prof){const p=Object.assign({},d.prof.prefs||{});p.newsSeen=[...new Set([...(p.newsSeen||[]),...keys])];d.prof.prefs=p;await d.sb.from('profiles').update({prefs:p}).eq('id',d.me.id)}}
function isSeen(n,role,done){
 const k=seenKey(n,role);if(done.has(k))return true;
 try{if(localStorage.getItem('newsSeen:'+k))return true}catch(e){}
 /* chiusura legacy (id senza ruolo): vale solo se la voce era interamente di quel ruolo,
    così chi ha visto per errore la parte altrui riceve comunque la propria */
 if(!(role==='pro'&&n.proBoth)&&(n.audience||'both')===role&&(done.has(n.id)||(()=>{try{return !!localStorage.getItem('newsSeen:'+n.id)}catch(e){return false}})()))return true;
 return false;
}
const esc=s=>String(s??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeImg=u=>/^(https:\/\/|\/)/.test(String(u||''))?esc(u):'';
const safeHref=u=>/^(#[a-z]|https:\/\/app-salute-davide\.vercel\.app\/#)/.test(String(u||''))?esc(u):'';
const off=()=>{try{return !!localStorage.getItem('dc-no-popups')}catch(e){return false}};
const hasImg=(n,role,owner)=>!!n.img||pointsFor(n,role,owner).some(x=>safeImg(x.img));
let doneFor=null; /* un aggiornamento per apertura: poi tocca ai messaggi del coach (planmsg.js, coachpop.js) */
function next(d){const role=roleOf(d),owner=isOwner(d),done=new Set([...(((d.prof.prefs||{}).newsSeen)||[])]);return NEWS.find(x=>visible(x,role,owner)&&hasImg(x,role,owner)&&!isSeen(x,role,done))}
/* vero finché c'è (o sta per comparire) il pop-up degli aggiornamenti: i messaggi del coach aspettano la sua chiusura */
function busy(){if(document.getElementById('dcNews'))return true;const d=dc();if(!d.prof||!d.me||off())return false;if(annWait())return true;if(doneFor===d.me.id)return false;return !!next(d)}
function pointsHtml(n,role,owner){
 let lastSec=null;const used=new Set();
 const img=x=>safeImg(x.img)&&!used.has(x.img)&&used.add(x.img)?`<img class="dcNewsImg" src="${safeImg(x.img)}" alt="${esc(x.alt||x.h||'')}" loading="lazy" onerror="this.remove()">`:'';
 return (safeImg(n.img)?`<img class="dcNewsImg" src="${safeImg(n.img)}" alt="${esc(n.alt||'')}" loading="lazy" onerror="this.remove()">`:'')+pointsFor(n,role,owner).map(x=>{const h=x.sec&&x.sec!==lastSec?`<h3 class="dcNewsSec">${esc(x.sec)}</h3>`:'';lastSec=x.sec;
  const href=safeHref(x.href);const link=href?` <a href="${href}" data-news-link style="font-weight:700">${esc(x.link||'Apri la sezione')}</a>`:'';
  return h+`<section class="dcNewsP">${x.h?`<h4>${esc(x.h)}</h4>`:''}<p>${esc(x.t)}${link}</p>${img(x)}</section>`}).join('');
}
function css(){if(document.getElementById('dcNewsCss'))return;const st=document.createElement('style');st.id='dcNewsCss';st.textContent='.dcNewsO{align-items:flex-end}.dcNewsBx{border-radius:20px 20px 0 0;max-height:92dvh}.dcNewsSec{margin:18px 0 8px;font-size:13px;font-weight:800;color:var(--blu,#1572e8)}.dcNewsSec:first-child{margin-top:0}.dcNewsP{margin:0 0 20px}.dcNewsP h4{margin:0 0 4px;font-size:17px;line-height:1.3}.dcNewsP p{margin:0;line-height:1.5}.dcNewsImg{display:block;max-width:100%;max-height:min(56dvh,460px);width:auto;height:auto;margin:10px auto 0;border-radius:14px;border:1px solid var(--line,#d6e2f0);background:var(--ice,#eef3fa)}.dcAnnP{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1.5px solid var(--line,#d6e2f0);border-radius:14px;padding:12px 14px;margin:0 0 8px;font-size:14px;line-height:1.4}.dcAnnP[hidden]{display:none}.dcAnnP span{flex:1 1 200px}.dcAnnP button{min-height:44px}.dcNewsOld{border-top:1px solid var(--line,#e3e9f2);padding-top:10px}.dcNewsOld summary{cursor:pointer;font-weight:700;padding:8px 0}.dcNewsOld ul{padding-left:20px;line-height:1.55;margin:6px 0}@media(min-width:700px){.dcNewsO{align-items:center;padding:20px}.dcNewsBx{border-radius:20px;max-height:88dvh}}';document.head.appendChild(st)}
/* cornice comune a novità e annunci: testata e tasti sempre visibili, contenuto che scorre */
const frame=(ico,t,body,foot)=>`<div role="dialog" aria-modal="true" aria-label="${esc(t)}" class="dcNewsBx" style="background:var(--bg);color:var(--ink);width:100%;max-width:640px;display:flex;flex-direction:column;overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:16px 18px 10px;border-bottom:1px solid var(--line,#e3e9f2)"><h2 style="margin:0;flex:1;font-size:20px">${ico} ${esc(t)}</h2><button type="button" id="dcNewsX" aria-label="Chiudi" style="border:0;background:var(--ice,#eef3fa);color:inherit;width:40px;height:40px;border-radius:50%;font-size:18px;cursor:pointer">✕</button></div><div class="dcNewsC" style="overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 18px">${body}</div><div style="padding:12px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--line,#e3e9f2)">${foot}</div></div>`;
/* ---------- Annunci personali (Davide 25/12: «mappa strategica e timeline pronte») ----------
   Stesso pop-up delle novità, ma solo per chi ha ricevuto la notifica corrispondente (tabella notifications, ref = chiave
   dell'annuncio): così l'annuncio e la push partono insieme e lo vede solo il cliente che ha davvero la mappa.
   Compare all'apertura, o appena arriva se l'app è già aperta. Visto = prefs.newsSeen «ref:client».
   Testi senza calorie, sedute o dosi: il cliente vede il futuro solo a grandi linee. {coach} = nome del coach. */
const ANNUNCI={
 'mappa-pronta':{t:'La tua mappa è pronta',ico:'🗺️',go:'Apri la mia mappa 3D',b:[
  {h:'Il tuo percorso, dall\'inizio all\'obiettivo',t:'{coach} ha completato la tua mappa strategica e la timeline del percorso. Si apre in 3D: scorri e cammini dentro le fasi, fino al tuo obiettivo.',img:I+'mappa-3d.jpg',alt:'La mappa del percorso in 3D, con le fasi lungo la strada'},
  {h:'Cosa trovi in ogni fase',t:'Dall\'alto vedi tutta la timeline. Tocca una fase per leggere il periodo, l\'obiettivo e le caratteristiche generali di alimentazione, integrazione e allenamento.',img:I+'mappa-fasi.jpg',alt:'La timeline vista dall\'alto, con le fasi, il punto in cui sei e l\'obiettivo'},
  {h:'I piani specifici partono al momento giusto',t:'Il programma, i pasti e gli integratori di una fase futura ti arrivano quando quella fase sta per iniziare, con una notifica. Fino ad allora segui i piani che hai già.'},
  {h:'La mappa si muove con te',t:'Viene rimodulata di continuo in base ai tuoi check-in, ai risultati e ai tuoi impegni. Date e fasi possono cambiare: nella sezione Mappa trovi sempre la versione aggiornata.'}]}};
let annFor=null,ann=null,annBusy=false,annLast=0;
const annClient=()=>{const d=dc();return !!(d.sb&&d.me&&d.prof&&roleOf(d)==='client'&&!off()&&!(window.VIEWAS&&VIEWAS.frame))};
const annWait=()=>annClient()&&(annFor!==dc().me.id||!!ann);
async function annLoad(){
 const d=dc(),uid=d.me.id;while(annBusy)await new Promise(r=>setTimeout(r,100));annBusy=true;annLast=Date.now();
 try{const done=new Set(((d.prof.prefs||{}).newsSeen)||[]);
  /* id > -1: segnale per perf.js, sempre dal server. Senza risposta entro 5 s i messaggi del coach non restano fermi */
  const r=await Promise.race([d.sb.from('notifications').select('id,ref').eq('user_id',uid).in('ref',Object.keys(ANNUNCI)).gt('id',-1).limit(5),new Promise(x=>setTimeout(()=>x({data:null}),5000))]);
  const x=(r.data||[]).find(x=>ANNUNCI[x.ref]&&!isSeen({id:x.ref,audience:'client'},'client',done));let c='';
  if(x)try{const q=await d.sb.from('profiles').select('id,name').eq('id',d.prof.pro_id).maybeSingle();c=String((q.data||{}).name||'').trim().split(' ')[0]}catch(e){}
  if((dc().me||{}).id===uid)ann=x?Object.assign({nid:x.id,id:x.ref,coach:c||'Il tuo coach'},ANNUNCI[x.ref]):null;
 }catch(e){}finally{annBusy=false;annFor=uid}
}
/* una riga per attivare le notifiche su questo dispositivo: il permesso lo può dare solo la persona, con un tocco */
async function annPush(o){
 const P=window.DCPUSH,b=o.querySelector('[data-ann-push]');if(!P||!b)return;let st=null;try{st=await P.status()}catch(e){}
 if(!st||st.on||!b.isConnected)return;
 if(st.can){b.innerHTML='<span>Su questo dispositivo le notifiche sono spente: attivale e ti avviso quando parte una nuova fase.</span><button type="button" class="chip">Attiva le notifiche</button>';b.hidden=false;
  const k=b.querySelector('button');k.onclick=async()=>{k.disabled=true;let ok=true;try{await P.enable()}catch(e){ok=false}b.innerHTML=`<span>${ok?'✓ Notifiche attive su questo dispositivo.':'Non attivate. Riprova da Notifiche, nel menu del tuo account.'}</span>`}}
 else if(st.why==='ios'||st.why==='denied'){b.innerHTML=`<span>${st.why==='ios'?'Per ricevere le notifiche su iPhone: in Safari tocca Condividi, poi «Aggiungi alla schermata Home», e apri l\'app da lì.':'Le notifiche sono bloccate su questo dispositivo: consentile dalle impostazioni del browser o del telefono.'}</span>`;b.hidden=false}
}
function showAnn(){const d=dc(),n=ann;if(!n||!annClient())return;
 if(document.getElementById('dcNews')||document.querySelector('.pmC,.mpuO,.pvO[aria-label="Privacy e consensi"]')||document.hidden){setTimeout(showAnn,1000);return}
 css();const uid=d.me.id,o=document.createElement('div');o.id='dcNews';o.className='dyO dcNewsO';o.dataset.ann=n.id;o.style.cssText='position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:1290;display:flex;justify-content:center';
 const v={b:n.b.map(x=>Object.assign({},x,{a:'client',t:x.t.replace('{coach}',n.coach)}))};
 o.innerHTML=frame(n.ico,n.t,pointsHtml(v,'client',false)+'<div class="dcAnnP" data-ann-push hidden></div>',`<button type="button" class="btn" id="dcAnnGo" style="width:100%">${esc(n.go)}</button><button type="button" class="chip" id="dcNewsOk" style="width:100%;justify-content:center;margin-top:8px;min-height:44px">Più tardi</button>`);
 document.body.appendChild(o);annPush(o);
 const close=()=>{if(!o.isConnected)return;doneFor=uid;ann=null;o.remove();seen({id:n.id},'client').catch(()=>{});if(window.NB&&NB.markRead)NB.markRead([n.nid]).catch(()=>{});dispatchEvent(new Event('dc-news-closed'))};
 o.querySelector('#dcNewsOk').onclick=close;o.querySelector('#dcNewsX').onclick=close;
 o.querySelector('#dcAnnGo').onclick=()=>{close();location.hash='#mappa';const b=document.querySelector('.mvSw [data-v="3d"]');if(b)b.click()};/* sempre la vista 3D, anche se l'ultima scelta era un'altra */
}
/* ad app già aperta: mai sopra a chi sta scrivendo o ha una finestra aperta */
const annOcc=()=>{const a=document.activeElement;return !!(a&&(a.isContentEditable||/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)))||!!document.querySelector('.vcO,.tr-ov,.plO,.pl-ov,.xo,.dyO,.accS,.pmC,.mpuO,[data-bn-overlay]')};
async function annLive(){if(!annClient()||annFor!==dc().me.id||ann||document.getElementById('dcNews'))return;await annLoad();if(!ann)return;while(annOcc()&&ann&&annClient())await new Promise(r=>setTimeout(r,500));showAnn()}
addEventListener('dc-notif',annLive);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-annLast>2e4)annLive()});
async function start(){const d=dc();if(!d.prof||!d.me)return;if(annClient()&&annFor!==d.me.id)await annLoad();if(ann&&annClient())showAnn();else show()}
function show(){const d=dc();if(!d.prof||!d.me||document.getElementById('dcNews')||off()||doneFor===d.me.id)return;if(document.querySelector('.pmC,.mpuO')){setTimeout(show,1200);return}/* un messaggio già aperto non si copre; di norma viene prima l'aggiornamento (r325, Davide 25/12) */
 const role=roleOf(d),owner=isOwner(d),n=next(d);if(!n)return;
 const old=NEWS.slice(NEWS.indexOf(n)+1).filter(x=>visible(x,role,owner)).slice(0,20);
 css();const uid=d.me.id;
 const o=document.createElement('div');o.id='dcNews';o.className='dyO dcNewsO';o.style.cssText='position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:1290;display:flex;justify-content:center';
 /* r305cs: popup scorrevole se lungo (testata e chiusura sempre visibili), immagini esplicative e link sezione supportati */
 o.innerHTML=frame('📣',n.t,`${pointsHtml(n,role,owner)}${old.length?`<details class="dcNewsOld"><summary>Novità precedenti</summary><div data-old></div></details>`:''}`,`<button type="button" class="btn" id="dcNewsOk" style="width:100%">Ho capito</button>`);
 document.body.appendChild(o);
 const close=()=>{if(!o.isConnected)return;doneFor=uid;o.remove();seen(n,role).catch(()=>{});dispatchEvent(new Event('dc-news-closed'))};
 o.querySelector('#dcNewsOk').onclick=close;o.querySelector('#dcNewsX').onclick=close;
 const det=o.querySelector('.dcNewsOld');if(det)det.querySelector('summary').addEventListener('click',()=>{const b=det.querySelector('[data-old]');if(!b.innerHTML)b.innerHTML=old.map(x=>pointsHtml(x,role,owner)).join('')});/* al tocco, prima che si apra: 'toggle' arriva dopo e la mostrava vuota per un attimo */
 o.addEventListener('click',e=>{const a=e.target.closest('[data-news-link]');if(!a)return;const href=a.getAttribute('href');e.preventDefault();close();if(href)location.hash=href.includes('#')?href.slice(href.indexOf('#')):href;});}
function openHistory(){
 const d=dc();if(!d.prof||!d.me)return;
 const prev=document.getElementById('dcNews');if(prev)prev.remove();
 const role=roleOf(d),owner=isOwner(d);
 const list=NEWS.filter(x=>visible(x,role,owner));
 css();
 const o=document.createElement('div');o.id='dcNews';o.className='dyO dcNewsO';o.style.cssText='position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:1450;display:flex;justify-content:center';
 const body=list.length?list.map((x,i)=>`<div style="${i?'border-top:1px solid var(--line,#e3e9f2);padding-top:14px;margin-top:14px':''}"><div class="note" style="font-size:12px;margin-bottom:6px">Aggiornamento ${esc(x.id)}</div>${pointsHtml(x,role,owner)}</div>`).join(''):'<p class="note">Nessun aggiornamento disponibile.</p>';
 o.innerHTML=frame('📣','Novità e aggiornamenti',body,`<button type="button" class="btn" id="dcNewsOk" style="width:100%">Chiudi</button>`);
 document.body.appendChild(o);
 const close=()=>{if(o.isConnected)o.remove()};
 o.querySelector('#dcNewsOk').onclick=close;o.querySelector('#dcNewsX').onclick=close;
 o.addEventListener('click',e=>{if(e.target===o)return close();const a=e.target.closest('[data-news-link]');if(!a)return;const href=a.getAttribute('href');e.preventDefault();close();if(href)location.hash=href.includes('#')?href.slice(href.indexOf('#')):href;});
}
addEventListener('dc-auth',()=>setTimeout(start,400));
if(dc().prof)setTimeout(start,400);
window.DCNEWS={ANNUNCI,busy,hasImg,show,openHistory,NEWS,pointsFor,visible,roleOf,isOwner,seenKey};
})();
