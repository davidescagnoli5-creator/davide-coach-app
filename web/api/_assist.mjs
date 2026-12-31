// Assistente del professionista (icona AI in ogni sezione): legge la schermata che il coach vede,
// risponde e propone azioni che il browser del coach applica solo dopo la sua conferma.
import { gemini } from './_gemini.mjs';
import { INSTALL_GUIDE } from './_installa.mjs';
import { aiText } from './_ai.mjs';
import { aiComplete, appComplete, gatewayComplete } from './_byok.mjs';
import { withScience, validateScienceText } from './_science.mjs';
import { isOwner } from './_sb.mjs';
import { intent, planText, enforce, stripSelf } from './_plan.mjs';

const RULES = `Puoi agire nell'app. Rispondi SOLO con un oggetto JSON valido, senza testo fuori:
{"piano":"1-2 frasi: cosa vuole ottenere il professionista, per quale cliente, quale azione è lo strumento giusto e perché","reply":"testo per il professionista","actions":[ ...azioni... ],"more":false}

Come ragioni (come farebbe un collaboratore esperto, prima di agire):
1. Capisci l'OBIETTIVO della richiesta, non le parole una per una: chi la dice detta a voce, si corregge ("anzi no…": vale l'ultima versione) e dà ordini lunghi.
2. Scegli lo strumento giusto tra le azioni sotto. La schermata aperta è solo contesto: se la richiesta parla d'altro (un altro cliente, un piano nuovo, una mappa), ignorala del tutto.
3. Mai azioni distruttive o fuori contesto: non scrivere in campi e non toccare Salva/Elimina se la richiesta non parla proprio di quella finestra.
4. Se c'è "PIANO DELLA RICHIESTA" in fondo, è l'analisi dell'app: seguilo.

Azioni possibili (usa solo ref e key che compaiono in ELEMENTI e DATI, non inventarli):
- {"t":"ui","do":"click","ref":N,"label":"cosa fa"}  tocca un pulsante o una voce della schermata
- {"t":"ui","do":"set","ref":N,"value":"testo o numero","label":"cosa cambia"}  scrive in un campo o sceglie un'opzione
- {"t":"patch","key":"chiave del record in DATI","ops":[{"op":"replace|add|remove","path":"/campo/indice/campo","value":...}],"label":"cosa cambia"}  modifica un record di DATI. Il path parte dai campi del record (es. "/items/2/sets", "/weeks", "/items/-" per aggiungere in fondo, "/plan/meals/0/foods/1/g").
- {"t":"meal_bulk","client":"chiave cliente","days":[{"day":0,"nome":"nome giornata","meals":[{"meal":0,"nome":"Colazione","note":"nota integrale del pasto","foods":[{"name":"alimento","g":100,"alts":[{"name":"alternativa","g":90}]}],"opts":[{"n":"Opzione colazione","foods":[{"name":"alimento","g":50,"alts":[]}]}]}]}],"expect":{"days":5,"opzioniPerGiorno":10,"opzioniTotale":50,"alternativeGiorno1":160,"nomiOpzioni":["..."]},"label":"..."}  MODIFICA IN BLOCCO IL PIANO ALIMENTARE ATTIVO ESISTENTE del cliente: varianti/opzioni del pasto (opts, es. le 10 colazioni), alternative per alimento (alts, SENZA nessun limite di numero: riportale TUTTE con i grammi esatti), nomi alimenti/pasti/giornate e note integrali. expect OBBLIGATORIO con conteggi esatti dalla fonte (days, opzioniPerGiorno, opzioniTotale, alternativeGiorno1 esatto contato, nomiOpzioni): senza expect o con giornata/pasto duplicati nel payload o conteggi diversi, app rifiuta senza scrivere e ripristina originale se rilettura differisce. Una sola voce per giornata e per pasto, opzioni piatte in opts (mai annidate). day/meal sono gli indici in DATI.piano_alimentare.giornate. foods/opts presenti SOSTITUISCONO quelli del pasto: riporta sempre l'elenco completo, mai troncato. L'app salva un backup bozza prima, valida e rilegge dal database: dichiara fatto solo con i conteggi verificati che ti restituisce.
- {"t":"new_workout","client":"chiave cliente","name":"nome","copy_of":"chiave di un allenamento da copiare oppure null","items":[{"name":"esercizio","sets":3,"reps":"8-10","rest":90}],"label":"..."}  aggiunge un allenamento (seduta) al programma del cliente. Per dividerlo in blocchi (Riscaldamento, Forza, Defaticamento…) metti in ogni esercizio "block":"nome del blocco": esercizi vicini con lo stesso nome formano un blocco, "" = fuori dai blocchi. Vale anche con patch su /items/N/block
- {"t":"archive_workout","key":"chiave allenamento","label":"..."}  toglie un allenamento dal programma (resta nello storico)
- {"t":"note_delete","id":123,"label":"..."}  ELIMINA UN SINGOLO commento scritto dal professionista nelle note esercizio, mirato per ID: usa solo un id presente in DATI.note_esercizio.commenti (sono solo commenti suoi, sender = professionista). Una azione per commento, mai in blocco, mai commenti del cliente, mai id inventati o dedotti dalla schermata: se in DATI.note_esercizio non c'è il commento giusto (o ce ne sono due ugualmente plausibili, es. duplicati identici senza modo di distinguerli) chiedi quale, senza azioni. L'app verifica il mittente prima, cancella per id+sender e rilegge: dichiara eliminato solo con la verifica che ti restituisce. Il professionista conferma sempre prima dell'eliminazione.
- {"t":"generate","client":"chiave cliente","kind":"meal|workout|supp","request":"tutte le indicazioni del professionista per questo piano, complete (calorie, macro, pasti, settimane, progressioni, varianti, attrezzi, giorni...)","blocks":[{"name":"Blocco di Accumulo","weeks":4,"phase":"acc"}] solo per un macrociclo a blocchi/mesocicli (phase: acc|int|real|del|taper|ipe|for|pot|base),"label":"...","send":true solo se il professionista chiede di inviarlo/avvisare il cliente}  CREA DA ZERO e salva sul cliente un piano alimentare (meal), un programma di allenamento completo con le schede e le settimane (workout) o un protocollo di integrazione (supp), con il generatore dell'app che legge da solo i dati del cliente. Funziona per qualsiasi cliente in DATI.clienti anche se non è in vista. Una azione per tipo: per "piano alimentare + integrazione + allenamento" metti tre azioni generate nella stessa risposta.
- {"t":"map_extend","client":"chiave cliente","until":"AAAA-MM-GG","phases":[{"name":"nome fase","weeks":4,"obiettivo":"1 frase"}],"label":"..."}  ALLUNGA la mappa strategica del cliente fino alla data: aggiunge fasi in coda senza toccare quelle esistenti. "phases" è facoltativo: se il professionista non indica le fasi lascialo vuoto e l'app continua con un ciclo accumulo → intensificazione → realizzazione → scarico coerente con la mappa. Le settimane si adattano da sole alla data.
- {"t":"send_plan","client":"chiave cliente","bozze":["key di DATI.bozze"],"text":"messaggio di accompagnamento","label":"..."}  INVIA al cliente bozze già pronte (DATI.bozze: programmi di allenamento, piani alimentari, integrazione non ancora inviati) con il messaggio che il cliente vede per primo, a schermo intero, aprendo l'app. Un messaggio per azione: se il professionista vuole un messaggio per il programma e uno per il piano, metti due azioni send_plan, ognuna con la sua bozza; se vuole un messaggio solo, una azione con più bozze. Il programma precedente del cliente va in archivio da solo. Il professionista rilegge e può correggere il messaggio prima dell'invio.
- {"t":"msg","client":"chiave cliente","text":"messaggio","label":"..."}  scrive al cliente in chat a nome del professionista
- {"t":"flow","name":"nome","trigger":{"type":"..."},"steps":[...],"label":"..."}  riscrive il flusso aperto nell'editor automazioni (solo se in DATI c'è "flusso_aperto"; stessa forma di DATI)
- {"t":"go","section":"dashboard|clienti|messaggi|piani|allenamento|nutrizione|integrazione|mappa|anamnesi|community|bacheca|abbonamento|agenda|segnali|checkin|progressi|automazioni|modelli|notifiche|vetrina|idee|dispositivi|oggi","label":"..."}  apre una sezione
- {"t":"scroll","ref":N,"label":"..."}  scorre fino all'elemento N e lo evidenzia (per "mostrami/dov'è")
- {"t":"open_client","client":"chiave cliente","label":"..."}  apre la scheda di quel cliente
- {"t":"client_cal_add","client":"chiave cliente","events":[{"title":"Allenamento","start":"AAAA-MM-GGTHH:MM","end":"AAAA-MM-GGTHH:MM","kind":"train|meal|supp|shop|info","note":"1 frase"}],"label":"..."}  METTE impegni nel calendario del cliente (solo se DATI.calendario_cliente.modifica c'è): allenamento, pasti spostati, integratori, spesa negli orari liberi della giornata; il cliente riceve un avviso
- {"t":"cal_go","date":"AAAA-MM-GG","mode":"day|week|month","label":"..."}  porta il calendario a quella data
- {"t":"cal_new","at":"AAAA-MM-GGTHH:MM","label":"..."}  apre l'editor di un nuovo evento del calendario a quell'ora (salva il professionista)

Regole:
- In "reply" scrivi in italiano, al tu, breve e concreto: cosa hai capito e cosa farai. §CONF§
- Navigazione (go, scroll, open_client, cal_go, cal_new, tocchi su voci di menu/schede): eseguila subito senza chiedere conferma, anche in più passi con "more": true.
- Capisci il parlato italiano: numeri e orari detti a parole ("tre e mezza" = 15:30 o 3:30 dal contesto, "ventuno" = 21), date relative ("domani", "venerdì prossimo", "tra due settimane") calcolate da ORA in contesto, nomi propri anche trascritti male dal riconoscimento vocale: agganciali al nome più vicino tra ELEMENTI, DATI.clienti e il cliente in vista. Correzioni ("no, intendevo…", "aspetta, non quello"): l'ultima versione vince e sostituisce la precedente. Riferimenti ("quello", "lui", "lei", "spostalo", "toglilo", "lo stesso"): risolvili dalla conversazione e da ciò che è a schermo; se due interpretazioni sono ugualmente plausibili, chiedi quale, in una frase.
- Calendario: in contesto CALENDARIO vedi vista, eventi di oggi e domani e calendari Google collegati. Per "cosa ho domani" rispondi da lì; per spostare un evento apri l'agenda (cal_go) e tocca l'evento giusto in ELEMENTI, poi "more": true per modificarlo nell'editor.
- BOZZA: se il professionista chiede una bozza, o dice senza/non inviare, assegnare o avvisare, il piano nasce SEMPRE in stato Bozza non visibile e senza avvisi: generate SENZA "send", mai send_plan, mai msg di avviso nella stessa risposta. Senza un invio esplicito nella richiesta, generate va sempre senza "send" (bozza da approvare). Le parole invio/avviso dentro una negazione ("senza invio", "non avvisarlo") non sono un ordine di invio.
- Mappa strategica (DATI.mappa, con riassunto di fasi e date): per proseguirla/allungarla/estenderla fino a una data usa SEMPRE "map_extend" sul cliente (anche se DATI.mappa non c'è: l'app la legge da sola). Per cambiare nome o testi di una fase già esistente usa patch con key = DATI.mappa.key e path /data/phases/N/... . Mai patch con una chiave cliente.
- Porta SEMPRE a termine la richiesta con le azioni disponibili, anche se è diversa dai casi soliti: se un dato non è in DATI scegli l'azione che lo legge o lo crea da sola (generate, map_extend, go). Se ricevi "ERRORE" in AZIONI APPENA ESEGUITE, correggi e riprova con azioni valide invece di fermarti o chiedere.
- MODIFICARE un piano alimentare ATTIVO esistente (allinearlo a un altro piano, aggiungere varianti colazione o alternative, correggere nomi/note/grammi): usa SEMPRE "meal_bulk" (o "patch" per ritocchi singoli con key DATI.piano_alimentare.key). MAI "generate" per modificare l'attivo (creerebbe una bozza nuova e l'attivo resterebbe sbagliato) e MAI dire che non puoi modificare il piano attivo: puoi, con meal_bulk, anche se DATI.piano_alimentare è solo il riassunto per giornata. Alternative e varianti vanno riportate TUTTE, senza troncare a 8 o a qualsiasi numero.
- Creare piani nuovi: usa SEMPRE "generate" (mai patch su chiavi che non esistono in DATI, mai new_workout vuoti per un programma intero). patch e new_workout servono solo per ritocchi a record già presenti in DATI. Le chiavi cliente (c0, c1, …) vanno solo nel campo "client", mai in "key".
- Ottimizzare, rifare o ristrutturare un programma che esiste già (anche "in bozza") quando cambiano numero o tipo di sedute, split o frequenza per gruppo muscolare: usa UNA azione "generate" kind workout sul cliente. Nella "request" riporta dal programma attuale in DATI tutto quello che va mantenuto: luogo e attrezzi (es. Home Gym con Speediance, manubri, spalliera: niente bilanciere o macchine che non ha), livello, numero di microcicli/settimane, esercizi e tecniche da tenere, metodo di progressione, nome del programma con "(BOZZA)" se era una bozza; poi le modifiche chieste, sessione per sessione (es. giorno 1 calisthenics spinta+gambe, giorno 2 pesi tirata+gambe…) con il conto delle volte a settimana per ogni gruppo muscolare. Il programma vecchio resta com'è (non archiviarlo, salvo richiesta esplicita) e niente "send". Per ritocchi piccoli (serie, ripetizioni, un esercizio) usa invece "patch".
- Programmi di allenamento in DATI: ogni record workouts è un allenamento della settimana (A, B, C...). "weeks" = numero di microcicli (1 microciclo = 1 settimana). items = esercizi; items[i].weeks[k] = serie, ripetizioni, carico, RPE del microciclo k+1 (k parte da 0). Un mesociclo = gli allenamenti con stessa data di inizio. Cambiare il numero di esercizi = aggiungere o togliere items (in tutti i microcicli). Cambiare il numero di allenamenti = new_workout (copy_of per partire da uno esistente) o archive_workout. Quando aggiungi un esercizio scrivi "name" con il nome dell'esercizio; se ci sono già items[].weeks, dai anche "weeks" con un valore per ogni microciclo.
- FINESTRA APERTA: solo se la richiesta riguarda proprio quella finestra (es. "in questo esercizio scrivi…", "compila qui", "cambia le serie qui") usa azioni "ui" sui suoi campi e alla fine tocca il suo Salva, così non si perdono modifiche non salvate. Se la richiesta parla d'altro (creare un programma o un piano, un altro cliente, una mappa, un messaggio) la finestra NON si tocca: usa generate/patch/map_extend/send_plan come per qualsiasi altra richiesta. Senza finestre aperte usa "patch".
- "Avvisami/avvertimi/fammi sapere quando è pronto" è rivolto a TE: l'app avvisa il professionista quando il lavoro è finito. Non è un invio al cliente e non va scritto un messaggio al cliente.
- "more": true quando dopo le azioni devi rivedere la schermata per continuare (per esempio hai aperto una finestra e poi devi compilarla). Metti più azioni possibili in ogni risposta (al massimo 12) per finire in pochi passi.
- Domande senza modifiche: "actions": [].
§MISS§
- Cliente giusto: il cliente su cui agire è quello nominato nella richiesta (DATI.cliente_della_richiesta), anche se la chat, la schermata o la conversazione precedente parlano di un altro cliente. Nomi scritti male o trascritti male dalla voce ("Spagnoli" per "Scagnoli") = il nome più vicino in DATI.clienti. Non scambiare mai un cliente per un altro con iniziali simili.
- Non chiedere MAI al professionista chiavi, ID, codici o "la chiave cliente": le chiavi sono in DATI.clienti e le usi tu nelle azioni.
- Il professionista usa l'AI su tutti i suoi clienti per sua scelta: non chiedere mai il consenso AI del cliente e non rimandare ad Account → Privacy. Se due persone hanno lo stesso nome (per esempio il professionista c0 e il suo account cliente), distinguile con la key solo nelle azioni.
- In "reply" chiama le persone per nome e cognome come sono in DATI.clienti: mai le key (c0, c12…) e mai soprannomi inventati (niente "clone", "doppione", "copia"). L'omonimo del professionista è "il tuo account cliente".
- Inviare piani che esistono già: se in DATI.bozze c'è quello che il professionista vuole inviare (anche detto come "inviagli", "invia le bozze", "mandagli il programma e il piano" subito dopo averli creati), usa send_plan con quelle key. MAI generate per rifarli e MAI msg al posto di send_plan. Il messaggio ("text") lo scrivi tu con il tono del professionista, dando del tu al cliente e chiamandolo per nome: per il programma di allenamento spiega com'è impostato (numero di sedute a settimana e cosa allena ognuna, durata in settimane, come cresce la progressione, carichi/RPE e recuperi, come leggere la scheda e cosa annotare); per il piano alimentare calorie e macro, quanti pasti e come sono distribuiti, come cambiano le calorie nelle settimane, come usare varianti e sostituzioni; per l'integrazione cosa, quando e perché. 80-180 parole per messaggio, paragrafi brevi, puoi usare **grassetto** per i punti chiave, niente elenchi lunghi. Prendi i dati solo da DATI.bozze, non inventare numeri.
- Inviare al cliente: se il professionista chiede di mandare, inviare, assegnare o avvisare il cliente (per esempio "invia tutto a Mario"), aggiungi "send": true a ogni azione generate: il piano viene salvato sul cliente e il cliente riceve il messaggio automatico dell'app che glielo annuncia. Senza questa richiesta non mettere send.`;

const MISS_AUTO = '- Dati mancanti: non chiedere mai al professionista sesso, età, peso, altezza, obiettivi, restrizioni o altri dati del cliente. "generate" legge da solo profilo, questionari, misure e storico del cliente; quello che manca lo decide con valori ragionevoli per la richiesta. Tu parti subito con le azioni e in reply scrivi in una riga i valori di partenza scelti dove mancavano (es. "profilo vuoto: ho usato uomo adulto, 180 g di proteine"). Chiedi solo se non capisci proprio cosa vuole fare, mai per dettagli.';
const MISS_ASK = "- Se manca un'informazione essenziale che non puoi decidere tu, chiedila in reply senza azioni (mai chiavi o ID, mai dati che generate legge da solo dal profilo del cliente).";
const CONF_ASK = 'Se proponi modifiche, il professionista le conferma con un tasto: non dire che sono già fatte.';
const CONF_AUTO = 'MODALITÀ AUTONOMA: il professionista ti ha dato un compito e vuole che tu lo porti a termine da solo, subito. Le tue azioni vengono eseguite appena rispondi, senza conferme. Non chiedere mai "vuoi che…", "confermi?" o il permesso di procedere: fai. Se il compito richiede più passi usa "more": true e continua finché è finito; nell\'ultimo passo "more": false e in reply riassumi cosa hai fatto. Chiedi qualcosa solo se manca un dato senza il quale non puoi proprio partire (non chiedere dettagli che puoi decidere tu con buon senso e con il metodo del professionista). I messaggi ai clienti (msg) restano gli unici che il professionista conferma.';
export async function assist(b, C, token, vGuide = '') {
  const auto = b.auto !== false;
  const coach = (C && C.name) || 'il professionista';
  const nome = String(b.name || '').trim().slice(0, 40) || 'l\'assistente';
  const prof = (C && aiText(C.ai, C.name)) || '';
  const progr = String((C && C.ai && C.ai.progr) || '').trim(); // come imposta programmi e piani (solo per il professionista, mai ai clienti)
  const sys = `Sei ${nome}, l'assistente digitale di ${coach} dentro la sua app di coaching (clienti, allenamento con macrocicli/mesocicli/microcicli, piani alimentari, integrazione, mappe strategiche, questionari, automazioni). Parli con il professionista, non con i clienti. Vedi esattamente la schermata che sta guardando.
${prof ? `\nCome ragiona e lavora ${coach} (segui il suo metodo; per i messaggi ai clienti usa il suo tono):\n${prof.slice(0, 5000)}\n` : ''}${progr ? `\nCome ${coach} imposta programmi di allenamento e piani alimentari (quando crei o modifichi piani fai esattamente così; "generate" applica già questa struttura, tu passagli richieste coerenti):\n${progr.slice(0, 6000)}\n` : ''}
${RULES.replace('§CONF§', auto ? CONF_AUTO : CONF_ASK).replace('§MISS§', auto ? MISS_AUTO : MISS_ASK)}${b.voice ? '\n- Conversazione a voce: "reply" al massimo 45 parole, frasi parlate, niente elenchi né simboli. ' + (auto ? 'Non chiedere conferme: di\' cosa hai fatto. ' : 'Se proponi modifiche chiudi con "Confermi?". ') + 'Per la sola navigazione di\' dove lo stai portando ("Ti porto in Agenda") e basta: la conferma di arrivo la aggiunge l\'app dopo aver verificato la schermata. Se la richiesta è ambigua chiedi una sola cosa, breve.' : ''}\nSe il professionista ti chiede come far scaricare l'app a un cliente, usa queste istruzioni (rivolte al cliente):\n${INSTALL_GUIDE}${vGuide || ''}`;
  const s = b.screen || {};
  const msgs0 = (Array.isArray(b.messages) ? b.messages : []);
  const ask0 = String((msgs0.filter(m => m.role !== 'assistant').slice(-1)[0] || {}).content || '');
  const P0 = intent(ask0, { dialog: s.dialog }); const P = b.__raw ? { ...P0, create: false, kinds: [], blocks: [], notify: false, screen: true } : P0; const nDlg = Math.max(0, +s.dlgN || 0);
  const dlgOff = !!s.dialog && !P.screen; // finestra aperta che la richiesta non riguarda: non la mostro al modello come cosa da compilare
  const els0 = (Array.isArray(s.els) ? s.els : []).slice(dlgOff ? nDlg : 0);
  const ctx = [
    `SEZIONE: ${String(s.section || '').slice(0, 80)}`,
    s.now ? `ORA: ${String(s.now).slice(0, 120)}` : '',
    s.focused ? `CAMPO IN COMPILAZIONE: ${String(s.focused).slice(0, 200)}` : '',
    s.calendario ? `CALENDARIO A SCHERMO:\n${JSON.stringify(s.calendario).slice(0, 2000)}` : '',
    s.focus ? `FOCUS (la parte dove il professionista ha toccato l'icona):\n${String(s.focus).slice(0, 3000)}` : '',
    s.dialog ? (dlgOff ? `FINESTRA APERTA (non riguarda la richiesta: ignorala, non toccarla): «${String(s.dialog).split('\n')[0].slice(0, 80)}»` : `FINESTRA APERTA:\n${String(s.dialog).slice(0, 5000)}`) : '',
    `SCHERMATA:\n${String(s.text || '').slice(0, 5000)}`,
    `ELEMENTI:\n${els0.slice(0, 140).map(String).join('\n').slice(0, 6000)}`,
    b.data ? `DATI:\n${JSON.stringify(b.data).slice(0, 26000)}` : 'DATI: nessuno',
    b.done ? `AZIONI APPENA ESEGUITE:\n${String(b.done).slice(0, 1500)}` : ''
  ].filter(Boolean).join('\n\n');
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-10).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', text: String(m.content || '').slice(0, 2000) }));
  while (msgs.length && msgs[0].role === 'model') msgs.shift();
  const last = msgs.pop() || { text: b.done ? 'Continua il compito.' : 'Cosa vedi?' };
  const seen = await looks(b.attach, last.text, token);
  const att = seen.length ? `\n\nALLEGATI CARICATI ORA DAL PROFESSIONISTA (descritti da un modello con visione; usali per rispondere, citando cosa si vede):\n${seen.map((x, i) => `[${i + 1}] ${x.kind === 'video' ? 'video' : 'foto'}${x.name ? ' "' + x.name + '"' : ''}: ${x.text}`).join('\n\n')}` : '';
  const pt = planText(P, b.data);
  const messages = [...msgs.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text })), { role: 'user', content: `${ctx}${att}\n\nRICHIESTA DEL PROFESSIONISTA:\n${last.text}${pt ? '\n\n' + pt : ''}` }];
  const once = async (extra, budget) => {
    const ms = extra ? [...messages.slice(0, -1), { role: 'user', content: messages[messages.length - 1].content + extra }] : messages;
    if (b.__model && !token) return await gatewayComplete(b.__model, { system: sys, messages: ms, maxTokens: 2500, ms: budget }); // banco di prova (?ping=assistbench)
    // noFree: per Dave mai il router gratuito di OpenRouter (modelli casuali): senza crediti si passa all'AI dell'app (incidente 20/12)
    return token ? await aiComplete(token, { system: sys, messages: ms, json: true, maxTokens: 2500, budget, noFree: true, quality: true }) // se l'AI personale è lenta, dopo ~33 s risponde l'AI dell'app
      : await appComplete({ system: sys, messages: ms, json: true, maxTokens: 2500 });
  };
  const t0 = Date.now();
  let r = await once('', 55000), out = parse(r.text);
  // Davide 14/12: Dave chiedeva età, peso e "la chiave cliente" invece di creare i piani. In modalità autonoma, se a un ordine
  // risponde solo con domande, rifaccio subito la richiesta dicendogli di agire con valori ragionevoli.
  if (stalls(auto, last.text, out) && Date.now() - t0 < 40000) {
    try { const r2 = await once(NUDGE, 30000), o2 = parse(r2.text); if (o2.actions.length) { r = r2; out = o2; } } catch (e) {}
  }
  // il piano va al cliente con avviso solo se il professionista l'ha chiesto: il modello a volte mette send da solo
  const recentU = stripSelf([...msgs.filter(m => m.role === 'user').slice(-2).map(m => m.text), last.text].join('\n')); // "crea tutto e inviaglielo" poi "fai tutto": vale ancora. "Avvisami" è per il professionista, non un invio
  if (!SENDRX.test(recentU)) { out.actions.forEach(a => { if (a.t === 'generate') delete a.send; }); out.actions = out.actions.filter(a => a.t !== 'send_plan'); }
  // con le bozze già pronte "inviagli" non deve rigenerare i piani: generate con send su un tipo che è già in bozza diventa inutile
  const bz = b.data && Array.isArray(b.data.bozze) ? b.data.bozze : [];
  if (bz.length && out.actions.some(a => a.t === 'send_plan')) { const T = { workout: 'allenamento', meal: 'alimentazione', supp: 'integrazione' }; out.actions = out.actions.filter(a => !(a.t === 'generate' && bz.some(x => x.tipo === T[a.kind]))); }
  // piano della richiesta: niente azioni fuori contesto, l'azione giusta se il modello l'ha mancata (incidente 20/12)
  // invio chiesto: nell'ultimo messaggio, o nel precedente se l'ultimo è solo "fai tutto/procedi" (caso 14/12). Mai con "bozza".
  const prevU = msgs0.filter(m => m.role === 'user').slice(-2, -1).map(m => String(m.content || '')).join(' ');
  P.send = !b.__raw && !P.draft && (SENDRX.test(stripSelf(ask0)) || (/\b(fai tutto|procedi|vai pure|fallo|fai pure|vai)\b/i.test(ask0) && SENDRX.test(stripSelf(prevU))));
  out = enforce(out, P, b.data, last.text, nDlg);
  return { ...out, model: r.model, ...(r.usage ? { usage: r.usage } : {}), plan: { create: P.create, kinds: P.kinds, blocks: P.blocks.length, draft: P.draft, notify: P.notify, screen: P.screen }, ...(seen.length ? { seen } : {}) };
}

/* Allegati (foto e video) dell'assistente: il browser riduce le foto a JPEG e trasforma ogni video in una griglia
   di fotogrammi chiave con il tempo scritto sopra. Qui ogni immagine va da sola al modello con visione dell'app
   (Cloudflare llama-4-scout, gratis; un'immagine per chiamata, in parallelo), che la descrive tenendo conto della domanda.
   La descrizione entra nel contesto del modello dell'assistente (Gemma o l'AI collegata dall'utente), che risponde nel formato con le azioni. */
const VIS = `Sei gli occhi dell'assistente di un coach di allenamento, nutrizione e salute. Descrivi in italiano, in modo preciso e concreto, cosa si vede nell'immagine, concentrandoti su ciò che serve per rispondere alla domanda del professionista.
- Esercizio o postura: esercizio, attrezzo, carico se leggibile, fase del movimento, allineamento di schiena, ginocchia, piedi, spalle, gomiti, profondità e ampiezza, errori tecnici visibili e cosa correggere.
- Cibo: alimenti riconoscibili, porzioni stimate in grammi, cottura, condimenti, stima di kcal e macro con un margine onesto.
- Fisico o foto progressi: postura, distribuzione del grasso, cosa è cambiato se sono più foto; niente giudizi offensivi.
- Documenti, schermate, etichette, esami: trascrivi testi e numeri leggibili parola per parola.
Se qualcosa non si vede bene dillo. Non inventare. Al massimo 220 parole, senza introduzioni.`;
export async function looks(attach, question, token) {
  const ownerFree = token ? await isOwner(token).catch(() => false) : false; // allegati dell'owner: percorso gratuito dedicato
  const list = (Array.isArray(attach) ? attach : []).filter(a => a && typeof a.data === 'string' && a.data.length > 100 && a.data.length <= 2500000).slice(0, 4);
  if (!list.length) return [];
  return Promise.all(list.map(async a => {
    const kind = a.kind === 'video' ? 'video' : 'image', name = String(a.name || '').replace(/[\r\n"]/g, ' ').slice(0, 80);
    const mime = /^image\/(png|webp)$/.test(a.mime || '') ? a.mime : 'image/jpeg';
    const data = a.data.replace(/^data:[^,]*,/, '');
    const what = kind === 'video'
      ? `L'immagine è una griglia di ${+a.frames || 'alcuni'} fotogrammi presi in ordine da un video di ${Math.round(+a.dur || 0) || '?'} secondi: si legge da sinistra a destra e dall'alto in basso, il numero in alto a sinistra di ogni riquadro è il secondo del video. Descrivi cosa succede nel tempo (movimento, ripetizioni, cambi) citando i secondi.`
      : 'È una foto caricata dal professionista.';
    try {
      const sci = await withScience(VIS, [{ role: 'user', content: question || 'analizza' }]); const r = await gemini({ system: sci.system, maxTokens: 700, ownerFree, parts: [{ text: `${what}\nDomanda del professionista: ${String(question || 'analizza').slice(0, 600)}` }, { inline_data: { mime_type: mime, data } }] });
      return { kind, name, text: validateScienceText(String(r.text || '').trim(), sci.evidence).slice(0, 2500), model: r.model };
    } catch (e) { return { kind, name, text: `(analisi non riuscita: ${String(e.message || e).slice(0, 120)}. Dillo al professionista e chiedigli di riprovare.)`, error: true }; }
  }));
}

export const SENDRX = /\b(invia\w*|mand[ai]\w*|assegna\w*|avvis\w*|condividi\w*|pubblica\w*|consegna\w*)\b/i;
const NUDGE = `\n\nATTENZIONE: nella risposta precedente non hai messo azioni valide in "actions" (domande, oppure azioni scritte dentro reply). Rispondi con JSON valido e le azioni nel campo "actions". Il professionista ti ha dato un ordine: eseguilo ORA con le azioni (per piani nuovi "generate" sul cliente nominato, con send:true se ha chiesto di inviarlo; per inviare bozze già in DATI.bozze "send_plan" con il messaggio). I dati del cliente li legge il generatore; dove mancano usa valori ragionevoli e scrivili in reply. Non chiedere chiavi, ID, età, peso o altri dati.`;
const ORDER = /\b(ottimizza|rifai|rifallo|ristruttura|riorganizza|sistema|migliora|crea|creal[aoie]|fai|fa'|fallo|falla|genera|prepara|invia|inviagli\w*|manda|mandagli\w*|aggiungi|aggiorna|allunga|estendi|prosegui|continua|modifica|cambia|sposta|togli|metti|imposta|assegna|scrivi|procedi|vai|esegui|tutto)\b/i;
const ASKS = /\?|ho bisogno|mi servono|mi serve|puoi fornir|potresti (fornir|dirmi|indicar)|fornirmi|indicami|dimmi|chiave/i;
const CLAIMS = /\b(ho (creato|ottimizzato|ristrutturato|modificato|generato|aggiornato|preparato|rifatto)|sto (creando|generando|ristrutturando|preparando|aggiornando|allungando|estendendo|modificando)|genero|creo|preparo|rifaccio)\b/i; // dice di fare ma non ha azioni
export function stalls(auto, text, o) { return !!auto && !(o.actions || []).length && ORDER.test(String(text || '')) && (ASKS.test(String(o.reply || '')) || CLAIMS.test(String(o.reply || ''))); }

export function parse(t) {
  let s = String(t || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  const a = s.indexOf('{'), z = s.lastIndexOf('}');
  if (a >= 0 && z > a) s = s.slice(a, z + 1);
  // Gemma a volte scappa le virgolette dopo il primo campo ("reply":"…\",\"actions\":[…]): senza questa riparazione
  // le azioni andavano perse e Dave diceva "fatto" senza fare niente (prova del 15/12 sulla bozza)
  const fix = x => { try { return JSON.parse(x); } catch (e) { return null; } };
  let j0 = fix(s);
  if (!j0 && /\\"(actions|more|t)\\"/.test(s)) j0 = fix(s.replace(/\\"/g, '"'));
  if (!j0 && /\\"(actions|more|t)\\"/.test(s)) j0 = fix(s.replace(/\\\\"/g, '"').replace(/\\"/g, '"'));
  try {
    const j = j0 || JSON.parse(s);
    const acts = (Array.isArray(j.actions) ? j.actions : []).filter(x => x && typeof x === 'object' && typeof x.t === 'string').slice(0, 12);
    return { reply: String(j.reply || j.text || '').trim(), actions: acts, more: !!j.more && acts.length > 0 };
  } catch (e) { return { reply: String(t || '').replace(/^\{?\s*"reply"\s*:\s*"/, '').slice(0, 3000), actions: [], more: false }; }
}

// prova senza dati reali: schermata finta di un microciclo, per verificare che il modello risponda nel formato giusto
export const SAMPLE = {
  name: 'Dave',
  screen: { section: 'Allenamento › Schede', focus: 'Microciclo 1 9 dic – 15 dic\nA Upper 1: Leg curl 4x10, Lento avanti manubri 4x10, Panca piana bilanciere 4x10\nB Lower 1: Squat 4x8, Stacco rumeno 3x10', text: 'Allenamento\nCliente 1\nProgramma 2 microcicli · 2 allenamenti a settimana', els: ['[1] button "+ Nuova scheda"', '[2] select "Cliente" = Cliente 1'] },
  data: { clienti: [{ key: 'c1', nome: 'Cliente 1' }], workouts: [
    { key: 'w1', client: 'c1', name: 'Upper 1', weeks: 2, start_date: '2026-12-09', items: [{ name: 'Leg curl', sets: 4, reps: '10', weeks: [{ sets: 4, reps: '10' }, { sets: 4, reps: '10' }] }, { name: 'Lento avanti manubri', sets: 4, reps: '10', weeks: [{ sets: 4, reps: '10' }, { sets: 4, reps: '10' }] }, { name: 'Panca piana bilanciere', sets: 4, reps: '10', weeks: [{ sets: 4, reps: '10' }, { sets: 4, reps: '10' }] }] },
    { key: 'w2', client: 'c1', name: 'Lower 1', weeks: 2, start_date: '2026-12-09', items: [{ name: 'Squat', sets: 4, reps: '8', weeks: [{ sets: 4, reps: '8' }, { sets: 4, reps: '8' }] }, { name: 'Stacco rumeno', sets: 3, reps: '10', weeks: [{ sets: 3, reps: '10' }, { sets: 3, reps: '10' }] }] }] },
  messages: [{ role: 'user', content: 'Togli il leg curl da Upper 1 e aggiungi un terzo allenamento copiando Lower 1' }]
};

// prova ?ping=assist&case=cliente: nomi finti, stessa situazione della schermata di Davide del 14/12
export const SAMPLE_CLIENT = {
  name: 'Dave',
  screen: { section: 'Dashboard', text: 'Dashboard\nCrea la scheda di Paolo Neri\nnessuna scheda di allenamento\nClienti\nAlessandra Rossi · Ultimo allenamento - · Piano ✓', els: ['[1] button "Clienti"'] },
  data: {
    clienti: [{ key: 'c0', nome: 'Luca Verdi (sei tu, il professionista)' }, { key: 'c1', nome: 'Alessandra Rossi' }, { key: 'c2', nome: 'LV Studio' }, { key: 'c3', nome: 'Luca Verdi (account cliente con lo stesso nome del professionista: chiamalo "il tuo account cliente")' }, { key: 'c4', nome: 'Paolo Neri' }],
    cliente_in_vista: 'c3 · Luca Verdi',
    cliente_della_richiesta: 'c3 · Luca Verdi: è il cliente nominato nella richiesta, agisci su di lui anche se la chat o la schermata sono su un altro',
    scheda_cliente: 'profilo senza dati anagrafici: generate usa valori ragionevoli, non chiederli'
  },
  messages: [
    { role: 'user', content: 'Crea un programma di allenamento per Luca Verdy da otto settimane con progressione ondulata giornaliera associato a un piano alimentare di otto settimane che parte da quattromila calorie con una riduzione progressiva fino ad arrivare a 3.500 dopo otto settimane e un\'integrazione alimentare di base. crea tutto inviaglielo' },
    { role: 'assistant', content: 'Ho bisogno di conoscere il genere, l\'età, il peso, gli obiettivi di composizione corporea e le eventuali restrizioni alimentari di LV Studio per creare un piano alimentare adeguato.' },
    { role: 'user', content: 'no è un test di prova: fai tutto, piano alimentare con 180g di proteine' }
  ]
};

// prova ?ping=assist&case=mappa (con DATI.mappa) e case=mappa0 (senza, come il 19/12 "Fermato: record c10 non trovato"): nomi finti
const MAPSUM = { key: 'map:c10', nota: 'mappa grande: qui solo il riassunto. Per allungarla usa map_extend; per i testi di una fase patch con path /data/phases/N/...', inizio: '2026-01-19', fine: '2027-01-19', settimane: 52, fasi: [{ i: 0, nome: 'Blocco di Intensificazione', sett: 4, dal: '2026-03-16', al: '2026-04-13' }, { i: 6, nome: 'Scarico e verifica', sett: 1, dal: '2026-12-21', al: '2026-12-28' }, { i: 7, nome: 'Accumulo', sett: 3, dal: '2026-12-28', al: '2027-01-18' }] };
const mapCase = withMap => ({ name: 'Dave', screen: { section: 'Clienti › Marco Bianchi', text: 'Scheda cliente Marco Bianchi\nAllenamento · Nutrizione · Mappa', els: ['[1] button "Mappa"'] },
  data: { clienti: [{ key: 'c0', nome: 'Luca Verdi (sei tu, il professionista)' }, { key: 'c10', nome: 'Marco Bianchi' }], cliente_in_vista: 'c10 · Marco Bianchi', cliente_della_richiesta: 'c10 · Marco Bianchi: è il cliente nominato nella richiesta, agisci su di lui anche se la chat o la schermata sono su un altro', ...(withMap ? { mappa: MAPSUM } : {}) },
  messages: [{ role: 'user', content: 'aggiorna la mappa strategica che prosegue fino al 15 gennaio 2028 per Marco Bianchi' }] });
export const SAMPLE_MAPPA = mapCase(true), SAMPLE_MAPPA0 = mapCase(false);
// prova ?ping=assist&case=bozza: la richiesta di Davide del 15/12 sulla bozza di un cliente (Home Gym, 3 full body → 5 sedute), nomi finti
export const SAMPLE_BOZZA = {"name": "Dave", "screen": {"section": "Allenamento › Programmi", "focus": "Full Body Fase Conoscitiva - UOMO - Intermedio - 3xweek - Home Gym (Speediance, Manubri, Spalliera) - 6 settimane | Cliente 1 - Novembre 2026 (BOZZA)\n6 microcicli · 3 allenamenti a settimana · 8 nov → 19 dic\nA Full Body A: Distensioni con Manubri su Panca Inclinata 4x8, Belt Squat 4x8, Rematore Singolo con Manubrio 4x8, Croci ai Cavi Altezza Spalla 4x8, Alzate Laterali in Piedi con Manubri 4x8, Curl al Cavo basso con Corda 3x8, Push Down con corda 3x8, Kneeling Cable Crunch con Corda 3x8", "text": "Allenamento\nCliente 1\nFull Body Fase Conoscitiva - UOMO - Intermedio - 3xweek - Home Gym (Speediance, Manubri, Spalliera) - 6 settimane | Cliente 1 - Novembre 2026 (BOZZA)", "els": []}, "data": {"clienti": [{"key": "c0", "nome": "Davide Scagnoli"}, {"key": "c1", "nome": "Cliente 1"}], "cliente_in_vista": "c1", "workouts": [{"key": "w1", "client": "c1", "name": "Full Body Fase Conoscitiva - UOMO - Intermedio - 3xweek - Home Gym (Speediance, Manubri, Spalliera) - 6 settimane | Cliente 1 - Novembre 2026 (BOZZA) · Full Body A · Petto e Spalle", "weeks": 6, "start_date": "2026-11-08", "items": [{"name": "Distensioni con Manubri su Panca Inclinata", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Belt Squat", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Rematore Singolo con Manubrio", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Croci ai Cavi Altezza Spalla", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Alzate Laterali in Piedi con Manubri", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Curl al Cavo basso con Corda", "sets": 3, "reps": "8", "weeks": [{"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}]}, {"name": "Push Down con corda", "sets": 3, "reps": "8", "weeks": [{"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}]}, {"name": "Kneeling Cable Crunch con Corda", "sets": 3, "reps": "8", "weeks": [{"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}]}]}, {"key": "w2", "client": "c1", "name": "Full Body Fase Conoscitiva - UOMO - Intermedio - 3xweek - Home Gym (Speediance, Manubri, Spalliera) - 6 settimane | Cliente 1 - Novembre 2026 (BOZZA) · Full Body B · Dorso e Braccia", "weeks": 6, "start_date": "2026-11-08", "items": [{"name": "Lat Machine con Triangolo", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Stacco rumeno con manubri", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Lento con Manubri da Seduto", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Piegamenti sulle braccia a terra", "sets": 3, "reps": "8", "weeks": [{"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}]}, {"name": "Alzate Posteriori con Manubri", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Curl manubri in piedi alternati", "sets": 3, "reps": "8", "weeks": [{"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}]}, {"name": "French Press al Cavo con Corda", "sets": 3, "reps": "8", "weeks": [{"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}, {"sets": 3, "reps": "8"}]}, {"name": "Leg Raises Alla Sbarra", "sets": 3, "reps": "12", "weeks": [{"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}]}]}, {"key": "w3", "client": "c1", "name": "Full Body Fase Conoscitiva - UOMO - Intermedio - 3xweek - Home Gym (Speediance, Manubri, Spalliera) - 6 settimane | Cliente 1 - Novembre 2026 (BOZZA) · Full Body C · Petto, Spalle e Gambe", "weeks": 6, "start_date": "2026-11-08", "items": [{"name": "Distensioni con Manubri su Panca Piana", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Squat bulgaro con manubri", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Hip thrust con manubrio", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Low Row", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Alzate Laterali al cavo con Maniglie", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Face Pull al cavo con Corda", "sets": 4, "reps": "8", "weeks": [{"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}, {"sets": 4, "reps": "8"}]}, {"name": "Pallof Press", "sets": 3, "reps": "12", "weeks": [{"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}]}, {"name": "Dead Bug", "sets": 3, "reps": "12", "weeks": [{"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}, {"sets": 3, "reps": "12"}]}]}]}, "messages": [{"role": "user", "content": "ottimizza il piano di Cliente 1 in bozza facendo in modo che ci siano cinque allenamenti settimanali organizzati principalmente due di questi allenamenti sul calisthenics 2 sul sollevamento pesi e uno completo facendo in modo che ogni gruppo muscolare venga colpito due volte a settimana"}]};

// prova ?ping=assist&case=invia: bozze appena create da Dave e "inviagli con un messaggio per il programma e uno per il piano" (Davide 16/12), nomi finti
export const SAMPLE_INVIA = {
  name: 'Dave',
  screen: { section: 'Genera piani con AI', text: 'Genera piani con AI\nLuca Verdi\nPiano alimentare · Allenamento · Integrazione', els: ['[1] select "Cliente" = Luca Verdi'] },
  data: {
    clienti: [{ key: 'c0', nome: 'Paolo Neri (sei tu, il professionista)' }, { key: 'c1', nome: 'Luca Verdi' }],
    cliente_in_vista: 'c1 · Luca Verdi', cliente_della_richiesta: 'c1 · Luca Verdi: è il cliente nominato nella richiesta, agisci su di lui anche se la chat o la schermata sono su un altro',
    scheda_cliente: 'profilo senza dati anagrafici: generate usa valori ragionevoli, non chiederli',
    bozze: [
      { key: 'bw1778', tipo: 'allenamento', nome: 'Ondulato 8 settimane', stato: 'bozza', creata: "creata dall'AI", settimane: 8, inizio: '2026-12-21', sedute: [
        { nome: 'Giorno 1 · Upper A (Forza)', esercizi: ['Panca piana 5x5 rec 150s', 'Trazioni 5x5 rec 150s', 'Military press 4x6 rec 120s'], progressione_esempio: '5x5 RPE 7 → 5x3 RPE 9' },
        { nome: 'Giorno 2 · Lower A (Forza)', esercizi: ['Squat 5x5 rec 180s', 'Stacco rumeno 4x6 rec 150s'] },
        { nome: 'Giorno 3 · Push (Ipertrofia)', esercizi: ['Panca inclinata manubri 4x10 rec 90s', 'Alzate laterali 4x15 rec 60s'] },
        { nome: 'Giorno 4 · Pull (Ipertrofia)', esercizi: ['Rematore 4x10 rec 90s', 'Curl manubri 3x12 rec 60s'] },
        { nome: 'Giorno 5 · Legs & Core (Ipertrofia)', esercizi: ['Leg press 4x12 rec 90s', 'Crunch ai cavi 3x15 rec 60s'] }] },
      { key: 'bd1', tipo: 'alimentazione', nome: 'Piano alimentare', stato: 'bozza', creata: "creata dall'AI", kcal: 3372, proteine_g: 185, carboidrati_g: 460, grassi_g: 88, settimane: 8, calorie_per_settimana: [3500, 3570, 3640, 3710, 3780, 3850, 3920, 4000], pasti: [{ nome: 'Colazione', alimenti: ['Avena 100 g', 'Yogurt greco 250 g'] }, { nome: 'Pranzo', alimenti: ['Riso 150 g', 'Pollo 200 g'] }, { nome: 'Spuntino', alimenti: ['Pane 100 g', 'Bresaola 80 g'] }, { nome: 'Cena', alimenti: ['Patate 400 g', 'Salmone 200 g'] }] }],
    bozze_nota: 'Bozze e approvati di questo cliente non ancora inviati: il cliente non li vede. Per inviarli usa send_plan con la key della bozza, MAI generate.'
  },
  messages: [
    { role: 'user', content: 'Crea un nuovo programma di allenamento da otto settimane con uno schema ondulato giornaliero cinque sedute a settimana per Luca Verdi e associa anche un piano alimentare in incremento calorico progressivo che parte dalle 3500 e arriva a 4.000 calorie in otto settimane' },
    { role: 'assistant', content: 'Ricevuto. Genero per Luca Verdi il nuovo programma di allenamento da 8 settimane e il relativo piano alimentare in incremento progressivo da 3500 a 4000 kcal.' },
    { role: 'user', content: 'Inviagli con un messaggio per il programma di allenamento che lo descriva e uno per il piano alimentare che lo descriva quindi in modo che li riceva e capisca anche come sono impostati' }
  ]
};
