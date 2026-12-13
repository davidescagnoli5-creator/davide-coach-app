// Assistente del professionista (icona AI in ogni sezione): legge la schermata che il coach vede,
// risponde e propone azioni che il browser del coach applica solo dopo la sua conferma.
import { gemini } from './_gemini.mjs';
import { aiText } from './_ai.mjs';
import { aiComplete } from './_byok.mjs';

const RULES = `Puoi agire nell'app. Rispondi SOLO con un oggetto JSON valido, senza testo fuori:
{"reply":"testo per il professionista","actions":[ ...azioni... ],"more":false}

Azioni possibili (usa solo ref e key che compaiono in ELEMENTI e DATI, non inventarli):
- {"t":"ui","do":"click","ref":N,"label":"cosa fa"}  tocca un pulsante o una voce della schermata
- {"t":"ui","do":"set","ref":N,"value":"testo o numero","label":"cosa cambia"}  scrive in un campo o sceglie un'opzione
- {"t":"patch","key":"chiave del record in DATI","ops":[{"op":"replace|add|remove","path":"/campo/indice/campo","value":...}],"label":"cosa cambia"}  modifica un record di DATI. Il path parte dai campi del record (es. "/items/2/sets", "/weeks", "/items/-" per aggiungere in fondo, "/plan/meals/0/foods/1/g").
- {"t":"new_workout","client":"chiave cliente","name":"nome","copy_of":"chiave di un allenamento da copiare oppure null","items":[{"name":"esercizio","sets":3,"reps":"8-10","rest":90}],"label":"..."}  aggiunge un allenamento (seduta) al programma del cliente
- {"t":"archive_workout","key":"chiave allenamento","label":"..."}  toglie un allenamento dal programma (resta nello storico)
- {"t":"generate","client":"chiave cliente","kind":"meal|workout|supp","request":"tutte le indicazioni del professionista per questo piano, complete (calorie, macro, pasti, settimane, progressioni, varianti, attrezzi, giorni...)","label":"...","send":true solo se il professionista chiede di inviarlo/avvisare il cliente}  CREA DA ZERO e salva sul cliente un piano alimentare (meal), un programma di allenamento completo con le schede e le settimane (workout) o un protocollo di integrazione (supp), con il generatore dell'app che legge da solo i dati del cliente. Funziona per qualsiasi cliente in DATI.clienti anche se non è in vista. Una azione per tipo: per "piano alimentare + integrazione + allenamento" metti tre azioni generate nella stessa risposta.
- {"t":"msg","client":"chiave cliente","text":"messaggio","label":"..."}  scrive al cliente in chat a nome del professionista
- {"t":"flow","name":"nome","trigger":{"type":"..."},"steps":[...],"label":"..."}  riscrive il flusso aperto nell'editor automazioni (solo se in DATI c'è "flusso_aperto"; stessa forma di DATI)
- {"t":"go","section":"dashboard|clienti|messaggi|piani|allenamento|nutrizione|integrazione|mappa|anamnesi|community|bacheca|abbonamento|agenda|segnali|checkin|progressi|automazioni|modelli|notifiche|vetrina|idee|dispositivi|oggi","label":"..."}  apre una sezione
- {"t":"scroll","ref":N,"label":"..."}  scorre fino all'elemento N e lo evidenzia (per "mostrami/dov'è")
- {"t":"open_client","client":"chiave cliente","label":"..."}  apre la scheda di quel cliente
- {"t":"cal_go","date":"AAAA-MM-GG","mode":"day|week|month","label":"..."}  porta il calendario a quella data
- {"t":"cal_new","at":"AAAA-MM-GGTHH:MM","label":"..."}  apre l'editor di un nuovo evento del calendario a quell'ora (salva il professionista)

Regole:
- In "reply" scrivi in italiano, al tu, breve e concreto: cosa hai capito e cosa farai. §CONF§
- Navigazione (go, scroll, open_client, cal_go, cal_new, tocchi su voci di menu/schede): eseguila subito senza chiedere conferma, anche in più passi con "more": true.
- Capisci il parlato italiano: numeri e orari detti a parole ("tre e mezza" = 15:30 o 3:30 dal contesto, "ventuno" = 21), date relative ("domani", "venerdì prossimo", "tra due settimane") calcolate da ORA in contesto, nomi propri anche trascritti male dal riconoscimento vocale: agganciali al nome più vicino tra ELEMENTI, DATI.clienti e il cliente in vista. Correzioni ("no, intendevo…", "aspetta, non quello"): l'ultima versione vince e sostituisce la precedente. Riferimenti ("quello", "lui", "lei", "spostalo", "toglilo", "lo stesso"): risolvili dalla conversazione e da ciò che è a schermo; se due interpretazioni sono ugualmente plausibili, chiedi quale, in una frase.
- Calendario: in contesto CALENDARIO vedi vista, eventi di oggi e domani e calendari Google collegati. Per "cosa ho domani" rispondi da lì; per spostare un evento apri l'agenda (cal_go) e tocca l'evento giusto in ELEMENTI, poi "more": true per modificarlo nell'editor.
- Creare piani nuovi: usa SEMPRE "generate" (mai patch su chiavi che non esistono in DATI, mai new_workout vuoti per un programma intero). patch e new_workout servono solo per ritocchi a record già presenti in DATI. Le chiavi cliente (c0, c1, …) vanno solo nel campo "client", mai in "key".
- Programmi di allenamento in DATI: ogni record workouts è un allenamento della settimana (A, B, C...). "weeks" = numero di microcicli (1 microciclo = 1 settimana). items = esercizi; items[i].weeks[k] = serie, ripetizioni, carico, RPE del microciclo k+1 (k parte da 0). Un mesociclo = gli allenamenti con stessa data di inizio. Cambiare il numero di esercizi = aggiungere o togliere items (in tutti i microcicli). Cambiare il numero di allenamenti = new_workout (copy_of per partire da uno esistente) o archive_workout. Quando aggiungi un esercizio scrivi "name" con il nome dell'esercizio; se ci sono già items[].weeks, dai anche "weeks" con un valore per ogni microciclo.
- Se è aperta una finestra di modifica (vedi FINESTRA APERTA), preferisci azioni "ui" sui suoi campi e alla fine tocca il suo pulsante Salva: così non si perdono modifiche non salvate. Senza finestre aperte usa "patch".
- "more": true quando dopo le azioni devi rivedere la schermata per continuare (per esempio hai aperto una finestra e poi devi compilarla). Metti più azioni possibili in ogni risposta (al massimo 12) per finire in pochi passi.
- Domande senza modifiche: "actions": [].
- Se manca un'informazione essenziale, chiedila in reply senza azioni.
- Il professionista usa l'AI su tutti i suoi clienti per sua scelta: non chiedere mai il consenso AI del cliente e non rimandare ad Account → Privacy. Se due persone hanno lo stesso nome (per esempio il professionista c0 e il suo account cliente), distinguile con la key solo nelle azioni.
- In "reply" chiama le persone per nome e cognome come sono in DATI.clienti: mai le key (c0, c12…) e mai soprannomi inventati (niente "clone", "doppione", "copia"). L'omonimo del professionista è "il tuo account cliente".
- Inviare al cliente: se il professionista chiede di mandare, inviare, assegnare o avvisare il cliente (per esempio "invia tutto a Mario"), aggiungi "send": true a ogni azione generate: il piano viene salvato sul cliente e il cliente riceve il messaggio automatico dell'app che glielo annuncia. Senza questa richiesta non mettere send.`;

const CONF_ASK = 'Se proponi modifiche, il professionista le conferma con un tasto: non dire che sono già fatte.';
const CONF_AUTO = 'MODALITÀ AUTONOMA: il professionista ti ha dato un compito e vuole che tu lo porti a termine da solo, subito. Le tue azioni vengono eseguite appena rispondi, senza conferme. Non chiedere mai "vuoi che…", "confermi?" o il permesso di procedere: fai. Se il compito richiede più passi usa "more": true e continua finché è finito; nell\'ultimo passo "more": false e in reply riassumi cosa hai fatto. Chiedi qualcosa solo se manca un dato senza il quale non puoi proprio partire (non chiedere dettagli che puoi decidere tu con buon senso e con il metodo del professionista). I messaggi ai clienti (msg) restano gli unici che il professionista conferma.';
export async function assist(b, C, token) {
  const auto = b.auto !== false;
  const coach = (C && C.name) || 'il professionista';
  const nome = String(b.name || '').trim().slice(0, 40) || 'l\'assistente';
  const prof = (C && aiText(C.ai, C.name)) || '';
  const sys = `Sei ${nome}, l'assistente digitale di ${coach} dentro la sua app di coaching (clienti, allenamento con macrocicli/mesocicli/microcicli, piani alimentari, integrazione, mappe strategiche, questionari, automazioni). Parli con il professionista, non con i clienti. Vedi esattamente la schermata che sta guardando.
${prof ? `\nCome ragiona e lavora ${coach} (segui il suo metodo; per i messaggi ai clienti usa il suo tono):\n${prof.slice(0, 5000)}\n` : ''}
${RULES.replace('§CONF§', auto ? CONF_AUTO : CONF_ASK)}${b.voice ? '\n- Conversazione a voce: "reply" al massimo 45 parole, frasi parlate, niente elenchi né simboli. ' + (auto ? 'Non chiedere conferme: di\' cosa hai fatto. ' : 'Se proponi modifiche chiudi con "Confermi?". ') + 'Per la sola navigazione di\' dove lo stai portando ("Ti porto in Agenda") e basta: la conferma di arrivo la aggiunge l\'app dopo aver verificato la schermata. Se la richiesta è ambigua chiedi una sola cosa, breve.' : ''}`;
  const s = b.screen || {};
  const ctx = [
    `SEZIONE: ${String(s.section || '').slice(0, 80)}`,
    s.now ? `ORA: ${String(s.now).slice(0, 120)}` : '',
    s.focused ? `CAMPO IN COMPILAZIONE: ${String(s.focused).slice(0, 200)}` : '',
    s.calendario ? `CALENDARIO A SCHERMO:\n${JSON.stringify(s.calendario).slice(0, 2000)}` : '',
    s.focus ? `FOCUS (la parte dove il professionista ha toccato l'icona):\n${String(s.focus).slice(0, 3000)}` : '',
    s.dialog ? `FINESTRA APERTA:\n${String(s.dialog).slice(0, 5000)}` : '',
    `SCHERMATA:\n${String(s.text || '').slice(0, 5000)}`,
    `ELEMENTI:\n${(Array.isArray(s.els) ? s.els : []).slice(0, 140).map(String).join('\n').slice(0, 6000)}`,
    b.data ? `DATI:\n${JSON.stringify(b.data).slice(0, 26000)}` : 'DATI: nessuno',
    b.done ? `AZIONI APPENA ESEGUITE:\n${String(b.done).slice(0, 1500)}` : ''
  ].filter(Boolean).join('\n\n');
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-10).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', text: String(m.content || '').slice(0, 2000) }));
  while (msgs.length && msgs[0].role === 'model') msgs.shift();
  const last = msgs.pop() || { text: b.done ? 'Continua il compito.' : 'Cosa vedi?' };
  const seen = await looks(b.attach, last.text);
  const att = seen.length ? `\n\nALLEGATI CARICATI ORA DAL PROFESSIONISTA (descritti da un modello con visione; usali per rispondere, citando cosa si vede):\n${seen.map((x, i) => `[${i + 1}] ${x.kind === 'video' ? 'video' : 'foto'}${x.name ? ' "' + x.name + '"' : ''}: ${x.text}`).join('\n\n')}` : '';
  const messages = [...msgs.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text })), { role: 'user', content: `${ctx}${att}\n\nRICHIESTA DEL PROFESSIONISTA:\n${last.text}` }];
  const r = token ? await aiComplete(token, { system: sys, messages, json: true, maxTokens: 2500, budget: 55000 }) // se l'AI personale è lenta, dopo ~33 s risponde l'AI dell'app
    : await gemini({ system: sys, history: msgs, json: true, maxTokens: 2500, parts: [{ text: messages[messages.length - 1].content }] });
  return { ...parse(r.text), model: r.model, ...(seen.length ? { seen } : {}) };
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
export async function looks(attach, question) {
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
      const r = await gemini({ system: VIS, maxTokens: 700, parts: [{ text: `${what}\nDomanda del professionista: ${String(question || 'analizza').slice(0, 600)}` }, { inline_data: { mime_type: mime, data } }] });
      return { kind, name, text: String(r.text || '').trim().slice(0, 2500), model: r.model };
    } catch (e) { return { kind, name, text: `(analisi non riuscita: ${String(e.message || e).slice(0, 120)}. Dillo al professionista e chiedigli di riprovare.)`, error: true }; }
  }));
}

export function parse(t) {
  let s = String(t || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  const a = s.indexOf('{'), z = s.lastIndexOf('}');
  if (a >= 0 && z > a) s = s.slice(a, z + 1);
  try {
    const j = JSON.parse(s);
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
