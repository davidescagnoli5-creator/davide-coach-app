# Funzioni protette di Meridian

Queste funzioni le ha chieste Davide e non si tolgono, non si nascondono e non si spostano dove non si trovano più.
Vale per chiunque modifichi il codice: Claude, Muse, Dave o qualsiasi altro sistema di coding.

## Regole

1. Prima di unire su `main` o di pubblicare su Vercel: `bash tools/guard.sh`. Se fallisce non si unisce e non si pubblica.
2. Se un test fallisce si corregge il codice, non il test. Un test si cambia solo se Davide ha chiesto in modo esplicito di cambiare quella funzione, e nel commit si scrive dove l'ha chiesto.
3. Si aggiunge, non si sostituisce: una novità grafica (barra superiore, menu, riordino delle barre in alto, cache) non deve togliere pulsanti o contenuti che c'erano. Script che spostano o cancellano elementi del DOM in modo generico (come `pagetop.js`) devono escludere le zone elencate qui sotto e rispettare `data-pt-keep`.
4. Nuova funzione chiesta da Davide = nuovo test in `tools/screens/` e una riga in `tools/guard-tests.txt` e in questo file.
5. Su GitHub il controllo «Protezioni Meridian» gira su ogni pull request e su ogni push a `main`. Il ramo `main` accetta solo modifiche che lo superano.

## Elenco

| Funzione | Dove | Test |
|---|---|---|
| Allenamento cliente: riquadri esercizi con video a tutto riquadro che partono da soli (max 4 insieme, solo quelli visibili) | `train.js` tiles, `exlib.js` prevHtml/drStart/drFill | `autovideo` |
| Toccare un esercizio lo apre con titolo in alto, video che parte da solo (muto) e «Descrizione tecnica» | `train.js` toEx, `.tr-tech` | `autovideo` |
| «Prossimo esercizio ›» e «Tutti gli esercizi» in ogni scheda esercizio; tutte le schede nel DOM, nascoste tranne quella aperta | `train.js` drawSession | `autovideo`, `guard-static` |
| Allenamento senza «Carico…» infinito o blocchi bianchi: le letture senza cache passano davanti ai rinfreschi in sottofondo | `perf.js` gate | `guard-static` |
| Video Drive riconosciuti da link stringa o oggetto (`urlOf` non legge `String.prototype.link`) | `exlib.js` | `autovideo`, `guard-static` |
| Esci sempre raggiungibile: cliente telefono/tablet pulsante account in alto, PC nome in fondo alla barra, pro telefono menu ☰ | `account.js`, `accpop.js`, `mobtop.js`, `pagetop.js` | `esci` |
| Accedi da scollegati: finestra account con Accedi, Registrati come cliente/professionista, Aspetto, Chiudi; Accedi porta sempre al modulo email/password (anche se si è già su Messaggi); se il modulo non compare a schermo, Accedi apre email e password dentro la finestra ed entra davvero (r205) | `account.js`, `chat.js`, `accpop.js` | `accedi` |
| Chat del cliente: la lista mostra sempre il coach; se il server rifiuta una colonna del profilo si riprova con i campi minimi, mai «database lento» per un errore di richiesta (r207) | `chat.js` | `chatcliente` |
| Allenamento → Completati su telefono, tablet e PC: linguette in alto mai strette o tagliate, filtro clienti leggibile, Visto/Non visto sotto la riga su telefono, anche con testo di sistema al 130% (r208) | `pagetop.js`, `train.js` | `trtel` |
| Notifica «questionario completato» (Notifiche, campanella, push anche app Android, Dashboard) apre le risposte del questionario di quel cliente, non la lista o una pagina vuota (r209) | `extra.js`, `notif.js`, `push.js`, `compiti.js`, `theme.js` | `notifquest` |
| Cambio sezione istantaneo: subito e solo la sezione nuova, niente dissolvenza, mai «Oggi» dimostrativo prima di una sezione del professionista, Messaggi mai bianca all'apertura (r209) | `index.html`, `app.js`, `coachpro.js`, `chat.js` | `sezioni` |
| Annulla/Ripeti nel builder dei piani del professionista (scheda/programma, piano alimentare, integrazione): pulsanti «↩ Annulla» e «Ripeti ↪» visibili su telefono e computer, Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z, anche per modifiche strutturali (esercizi tolti o spostati, pasti aggiunti o tolti, integratori tolti) (r210) | `planhist.js`, `plans.js`, `train.js` | `annulla-piani` |
| Barra generale Annulla/Ripeti del professionista sempre visibile (pulsanti spenti se non c'è niente da annullare), spostabile e riducibile a tondino anche su telefono (r210) | `globalhist.js`, `index.html`, `pagetop.js` | `ghbar` |
| Tasto indietro del telefono annulla l'ultima azione: chiude la finestra, richiude il pannello aperto, torna alla linguetta di prima nella sezione, poi alla sezione vista prima anche se aperta da notifica (replace), mai salti a Dashboard (r210) | `back.js` | `indietro` |
| Liste che non spariscono (pro e cliente): richieste senza utente ricevono il token della sessione, risposte senza utente mai in cache, un rinfresco vuoto non cancella una lista piena senza conferma, lista Clienti mantenuta (r211) | `perf.js`, `coachapp.js` | `lista-stabile` |
| Ogni notifica porta dentro quello che rappresenta: push web, app Android, campanella e Notifiche aprono l'elemento preciso (`#sezione?n=TAG`: wl-ID allenamento, en-ID note esercizio, chat-ID conversazione, formdone/form questionario, fb segnalazione, nc/fd/pe/act scheda cliente, map mappa del cliente, wk scheda del cliente), anche un allenamento più vecchio degli ultimi 30 e da app chiusa; notifiche vecchie via `ref` (r214) | `theme.js`, `notiflink.js`, `push.js`, `train.js` trainOpen/trainThread/trainOpenClient, Edge `push` deepUrl | `notiflink` |
| Allenamento → Completati in ordine dall'ultimo completato in alto, anche dopo cache e tempo reale (r214) | `train.js` byDone | `notiflink` |
| Copia salvata della pagina senza id veri: dopo una ricarica la sezione vera si disegna fuori dalla copia e i tasti rispondono subito (r214) | `perf.js` deId, `index.html` | `notiflink` |
| Dentro «Vedi come il cliente» la finestra account offre «Torna al tuo profilo» (anche a sessione della vista scaduta) | `account.js`, `viewas.js` | `viewas` |
| Bozze/Approvati, Raggruppa per e filtri dei Piani restano nel loro contenitore (la riga in alto di pagetop sposta solo barre sorelle) | `plancat.js`, `pstate.js`, `pagetop.js` | `bozze` |
| Solo esercizi con video in Dave e libreria | `exvid.js`, `exlib.js` | `exvid` |
| La copia salvata di una pagina (apertura istantanea) sparisce appena arriva la pagina vera, anche con le schede nella riga in alto | `perf.js` | `plancat`, `plancat2` |
| + Seduta nel microciclo e Copia microciclo: la seduta nuova segue lo stato del programma (visibile se approvato) | `train.js`, `microcp.js` | `microcp` |
| Segnaposto {nome}… nei messaggi, note vocali negli esercizi, nome del programma visto dal cliente | `msgvars.js`, `train.js`, `pname.js` | `msgvars`, `notevocali`, `pname` |
| Livelli e classifica (gamification), categorie private ai clienti | `gami*.js`, `community` | `gami`, `gami-tel`, `gruppi-visibili` |
| Vedi come cliente: pulsante nella scheda cliente, vista in sola lettura, bozze nascoste, uscita che torna al coach | `viewas.js`, `coachapp.js` | `viewas` |
| Accesso con link universale | `chat.js` | `accesso-link` |
| Dave: cliente, dettatura, invio bozze, sessione | `assist.js` | `assist-cliente`, `assist-dict`, `assist-invia`, `assist-sessione` |
| Attività del cliente | `attivita.js` | `attivita` |
| Chat flottanti e nomi cliccabili | `fchat.js`, `cnlink.js` | `fchat` |
| Microfono tieni premuto | `holdmic.js` | `holdmic` |
| Messaggio all'invio dei piani | `planmsg.js` | `planmsg` |
| Sezioni richiudibili | `fold.js` | `sezioni-richiudibili` |
| Garmin e wearable | `devices.js` | `wear-garmin` |
| Sessione guidata cliente: Inizia, timer distanziato dal titolo senza sottotitolo, correzione Davide fissata, Avanti, Termina con report Registrato e faccine multiple (principali + picker completo con +, visibili al coach) | `train.js` drawSession/guidedBar/correctionHtml | `session-guidata` |
| Notifiche filtro/tipo/progresso colorato, Segnali scadenze ordinate, tablet tutta larghezza | `notif.js`/`signals.js`/`coachpro.js`/`plans.js` | `notif-segnali` |
| Agenda di ogni cliente nella scheda (calendario collegato e condiviso = agenda settimana; collegato non condiviso e non collegato detti chiaramente); ricarica vista cliente resta nella sezione (Idee), ricarica Allenamento resta su Esercizi, Idee senza Nuova/filtri duplicati da snapshot, Libreria video+Descrizione tecnica come dettaglio cliente | `calclient.js`, `viewas.js`, `train.js`, `perf.js`, `exlib.js` | `agenda-cliente` |
| Questionari professionista: apre su Questionari creati, tutti i modelli visibili (propri e recuperati dalle assegnazioni, screening circadiano incluso) con assegnatari, compilati/da compilare e Assegna ai clienti | `extra.js` loadA/drawA/assignDlg | `questionari-modelli` |
| Scheda cliente del pro: Dispositivi mostra i collegamenti del cliente (letti per user_id) o «Nessun dispositivo collegato»; ogni questionario in Questionari/Riepilogo apre quel questionario; Storico pesi con una cartella per esercizio e grafico nel tempo su tutto lo storico; COACHAPP.open apre il cliente giusto anche da dentro un'altra scheda (r217) | `coachapp.js` clientSection dev/forms, openForm, `coachpro.js` exHistory/exEvoHtml | `scheda-cliente` |
| Dave professionista porta a termine le richieste sulla mappa del cliente nominato (map_extend, recupero dopo errore, niente «record c10 non trovato») | `assist.js`, `api/_assist.mjs` | `assist-mappa` |
| Cliente: Messaggi con chat non lette in alto come WhatsApp (gruppi nell’ordine); Notifiche segnabili come non lette singole e in blocco con badge reale; Storico allenamenti col nome della seduta come titolo, programma solo secondario e ricerca per seduta; Archivio programmi reali consolidati dai frammenti importati senza cancellare schede | `chat.js` listRows, `notif.js` drawClient, `nbadge.js`, `train.js` logSess | `cliente-messaggi-notifiche` |
| Cliente: aprendo la campanella in alto il numero delle notifiche non lette sparisce (le righe restano «Da vedere»), anche uscendo e dopo una ricarica; torna con «Segna come non lette»/«Non letta» o con notifiche nuove. Tasto account a destra della campanella con la foto (o l'icona) scelta dalla persona, iniziali se non c'è (r223) | `nbadge.js` effBig/clientUnread, `mobtop.js` paintAv | `cliente-campanella-foto` |
| Community: foto, video e vocali nei post (fino a 6 allegati, Foto/Video/Vocale a tocco o tenendo premuto) e nei commenti, in ogni community e spazio, con i permessi dello spazio; bozze che restano al ridisegno (step 68 com_posts.media, com_comments.media) | `community.js` | `community-media` |
| Diario cliente: pulsanti del pasto «Come da piano», «½ In parte», «Cerca alimento», «Scansiona» rispondono al tocco (niente attributi data-mi sulle schede pasto: è delle spiegazioni parametro) (r240) | `diary.js` draw, `metricinfo.js` click | `diario-pulsanti` |
| Video caricato dal cliente nell'allenamento a tutta larghezza (max 520px, 16/9, senza ritaglio), non nel riquadro piccolo delle foto, e nelle note esercizio dentro la bolla (max 360px/100%): il menu dei 3 puntini del player deve aprirsi tutto dentro lo schermo del telefono, niente sbordo/scroll orizzontale (r252) | `train.js` medHtml, `.tr-med .trm-v` | `video-caricato-menu` |
| Modificare i pasti dei giorni precedenti: dal Piano «Giorni precedenti» (Ieri / Scegli giorno) apre il Diario di quel giorno con controlli attivi; nel Diario selettore di data e frecce giorno (r253) | `mealtrack.js` dayHtml, `diary.js` openDay/dyPick | `diario-giorni-precedenti` |
| Piano alimentare cliente: schede Piano/Ricettario/Diario/Spesa scorribili dito e frecce PC; dettaglio pasto senza sovrapposizioni; nel Piano segna fatto/Cerca alimento/Scansiona come Diario senza doppia registrazione; settimane progressione cliccabili con delta e sola lettura fuori settimana corrente (r220) | `app.js`, `diary.js`, `mealtrack.js`, `look.js`, `pagetop.js`, `shop.js` | `piano-diario-settimane` |
| Indietro esatto cliente/professionista: tastino alto sinistra, telefono e browser tornano alla pagina precedente esatta con etichetta coerente, mai salto a Oggi fuori contesto (r220) | `backnav.js`, `back.js`, `app.js` | `indietro-matriosca` |
| Progressi cliente/coach: niente blocco bianco vuoto; Composizione Numeri/Grafico; dispositivo sempre visibile al professionista; calorie attive mai etichettate totali; diagrammi Giorni/Settimane/Mesi e arco selezionabile con aggregazione dichiarata; foto Fronte/Lato sinistro/Lato destro/Retro/Posa con data foto modificabile e vecchio lato assegnabile (r220) | `app.js`, `stats.js`, `devices.js`, `morning.js`, `coachapp.js`, `fotoprog.js`, `progress.js`, `coachpro.js` | `progressi-r220` |
| Check-in settimanale completo in 2-3 minuti: 30 voci totali dichiarate ovunque, 22 subito visibili + 8 condizionali dolore/red flag, periodo corrente con intervallo, cinque universi, qualità allenamenti, barre con numero grande, una sola aperta facoltativa, bozza automatica, riepilogo coach con variazioni (r260/r269); screening circadiano compilato mostra statistiche e Aggiorna precompilato senza cancellare storico (r220) | `checkin.js`, `extra.js`, `circscr.js`, `circ.js`, `supabase/checkin-config.sql`, `supabase/screening-update-r220.sql` | `checkin-screening-r220` |
| Altri flussi già coperti | vari | vedi `tools/guard-tests.txt` |

Novità di Muse da tenere (Davide 18/12): struttura grafica delle Notifiche, barra superiore e menu ☰ del pro su telefono (`mobtop.js`), barra laterale desktop col solo nome (`accpop.js`), riga unica in alto (`pagetop.js`), cache istantanea (`perf.js`).

- Snapshot istantaneo mai bloccante: `.dcSnap` pointer-events none, rimozione primo tocco/entro pochi secondi (r204, test `snapclick`).
| Chat cliente istantanea, navigazione pasti, sessione riducibile/pausa-ripresa/report generale, badge note/allegati esercizio, scollegato login immediato | `chat.js`, `look.js`, `pagetop.js`, `train.js`, `bgimg.js` | `mirko-chat-pasti`, `session-guidata` |
| Gruppo Percorso in Messaggi (stessa conversazione Community, com_posts) + audio/foto/video gruppi e Community | `chat.js`, `community.js` | `mirko-chat-pasti` |
| Elenco Clienti immediato stabile a ricarica, risposta vuota transitoria non cancella elenco/cache, elenco essenziale layout | `coachapp.js`, `layout.js` | `clienti-stabile` |
| Cliente smartphone barra superiore ricerca universale/messaggi/notifiche/avatar/menu, contenuto tutta altezza, barra fondo safe-area | `mobtop.js` | `mobcli` |
| Questionari pro: linguetta attiva blu, scorciatoie Creati/Da visionare/Assegnati con conteggi coerenti, creati con tutte le categorie di cadenza (solo scelta evidenziata, vuoto leggibile con reset) e ordinamento, ultimi compilati da visionare prima degli assegnati, periodo corrente check-in in cima agli assegnati con conteggi, liste troncate dichiarate con Mostra tutti (r260/r269); Cliente telefono barra bassa semplice di default (4 voci + Altro, etichette leggibili); Segnali PC ricerca/filtri fissi, sottocategorie cliccabili, Scadenze solo programmi attuali | `navedit.js`, `coachpro.js`, `navsearch.js` | `barra-cliente`, `segnali-ordine-mancanti`, `questionari-pro` |
| Allenamento del cliente semplice: in vista solo «Allenamento da svolgere» (senza titolo lungo), sedute della settimana con Fatto/Da fare, altre settimane e «In arrivo» chiusi, programmi conclusi o archiviati nell'Archivio chiuso (19/12) | `cycles.js` (nowSplit, nowCard), `train.js` (trNowHtml) | `allena-semplice` |
| Zoom mappa contenuto: su smartphone pinch/gesture ingrandiscono solo timeline/plancia/3D, pagina sempre tutta larghezza senza vuoto laterale | `mapzoom.js` guard gesture/touch + touch-action | `r221-sessione-mappa` |

- Check-in settimanale: snapshot vecchi non compilati si aprono con le voci complete (qualità allenamenti inclusa), scale con numero visibile.
| Volume e lavoro nel builder dei programmi: «📊 Volume» nella vista programma e nell'editor della scheda; misure a scelta (serie allenanti, serie impegnative, ripetizioni, tonnellaggio, volume relativo %1RM, INOL, tempo sotto tensione, sRPE, ripetizioni stimolanti, intensità e RPE medi, cardio), per gruppo muscolare con le percentuali di coinvolgimento (assoluto e quota sul totale, obiettivi settimanali per muscolo), per microciclo/mese/mesociclo/tutto, nel tempo con la progressione prevista e lo svolto del cliente (r244) | `volume.js`, `train.js` progView/wEditor | `volume` |
| Orbita: agente interno vocale/testuale in ogni sezione (Drone/Classifica/Canali/Audit/Report/Fonti), contesto sezione, sintesi vocale, modifiche persona/azione/nota solo dopo conferma, registro collegamenti reale collegato/limitato/mancante in Fonti (Davide 21/12) | `orbita/voice.js`, `orbita/index.html` | `orbita-voce` |
