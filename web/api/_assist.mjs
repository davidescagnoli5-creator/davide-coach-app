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
- {"t":"msg","client":"chiave cliente","text":"messaggio","label":"..."}  scrive al cliente in chat a nome del professionista
- {"t":"flow","name":"nome","trigger":{"type":"..."},"steps":[...],"label":"..."}  riscrive il flusso aperto nell'editor automazioni (solo se in DATI c'è "flusso_aperto"; stessa forma di DATI)
- {"t":"go","section":"dashboard|clienti|messaggi|piani|allenamento|nutrizione|integrazione|mappa|anamnesi|community|bacheca|abbonamento|agenda|segnali|checkin|progressi|automazioni|modelli|notifiche|vetrina|idee|dispositivi|oggi","label":"..."}  apre una sezione
- {"t":"scroll","ref":N,"label":"..."}  scorre fino all'elemento N e lo evidenzia (per "mostrami/dov'è")
- {"t":"open_client","client":"chiave cliente","label":"..."}  apre la scheda di quel cliente
- {"t":"cal_go","date":"AAAA-MM-GG","mode":"day|week|month","label":"..."}  porta il calendario a quella data
- {"t":"cal_new","at":"AAAA-MM-GGTHH:MM","label":"..."}  apre l'editor di un nuovo evento del calendario a quell'ora (salva il professionista)

Regole:
- In "reply" scrivi in italiano, al tu, breve e concreto: cosa hai capito e cosa farai. Se proponi modifiche, il professionista le conferma con un tasto: non dire che sono già fatte.
- Navigazione (go, scroll, open_client, cal_go, cal_new, tocchi su voci di menu/schede): eseguila subito senza chiedere conferma, anche in più passi con "more": true. Le conferme servono solo per modifiche ai dati e invii.
- Capisci il parlato italiano: numeri e orari detti a parole ("tre e mezza" = 15:30 o 3:30 dal contesto, "ventuno" = 21), date relative ("domani", "venerdì prossimo", "tra due settimane") calcolate da ORA in contesto, nomi propri anche trascritti male dal riconoscimento vocale: agganciali al nome più vicino tra ELEMENTI, DATI.clienti e il cliente in vista. Correzioni ("no, intendevo…", "aspetta, non quello"): l'ultima versione vince e sostituisce la precedente. Riferimenti ("quello", "lui", "lei", "spostalo", "toglilo", "lo stesso"): risolvili dalla conversazione e da ciò che è a schermo; se due interpretazioni sono ugualmente plausibili, chiedi quale, in una frase.
- Calendario: in contesto CALENDARIO vedi vista, eventi di oggi e domani e calendari Google collegati. Per "cosa ho domani" rispondi da lì; per spostare un evento apri l'agenda (cal_go) e tocca l'evento giusto in ELEMENTI, poi "more": true per modificarlo nell'editor.
- Programmi di allenamento in DATI: ogni record workouts è un allenamento della settimana (A, B, C...). "weeks" = numero di microcicli (1 microciclo = 1 settimana). items = esercizi; items[i].weeks[k] = serie, ripetizioni, carico, RPE del microciclo k+1 (k parte da 0). Un mesociclo = gli allenamenti con stessa data di inizio. Cambiare il numero di esercizi = aggiungere o togliere items (in tutti i microcicli). Cambiare il numero di allenamenti = new_workout (copy_of per partire da uno esistente) o archive_workout. Quando aggiungi un esercizio scrivi "name" con il nome dell'esercizio; se ci sono già items[].weeks, dai anche "weeks" con un valore per ogni microciclo.
- Se è aperta una finestra di modifica (vedi FINESTRA APERTA), preferisci azioni "ui" sui suoi campi e alla fine tocca il suo pulsante Salva: così non si perdono modifiche non salvate. Senza finestre aperte usa "patch".
- "more": true solo se dopo le azioni devi rivedere la schermata per continuare (per esempio hai aperto una finestra e poi devi compilarla). Al massimo 12 azioni per risposta.
- Domande senza modifiche: "actions": [].
- Se manca un'informazione essenziale, chiedila in reply senza azioni.
- Il professionista usa l'AI su tutti i suoi clienti per sua scelta: non chiedere mai il consenso AI del cliente e non rimandare ad Account → Privacy. Se due persone hanno lo stesso nome (per esempio il professionista c0 e il suo account cliente), distinguile con la key.`;

export async function assist(b, C, token) {
  const coach = (C && C.name) || 'il professionista';
  const nome = String(b.name || '').trim().slice(0, 40) || 'l\'assistente';
  const prof = (C && aiText(C.ai, C.name)) || '';
  const sys = `Sei ${nome}, l'assistente digitale di ${coach} dentro la sua app di coaching (clienti, allenamento con macrocicli/mesocicli/microcicli, piani alimentari, integrazione, mappe strategiche, questionari, automazioni). Parli con il professionista, non con i clienti. Vedi esattamente la schermata che sta guardando.
${prof ? `\nCome ragiona e lavora ${coach} (segui il suo metodo; per i messaggi ai clienti usa il suo tono):\n${prof.slice(0, 5000)}\n` : ''}
${RULES}${b.voice ? '\n- Conversazione a voce: "reply" al massimo 45 parole, frasi parlate, niente elenchi né simboli. Se proponi modifiche chiudi con "Confermi?". Per la sola navigazione di\' dove lo stai portando ("Ti porto in Agenda") e basta: la conferma di arrivo la aggiunge l\'app dopo aver verificato la schermata. Se la richiesta è ambigua chiedi una sola cosa, breve.' : ''}`;
  const s = b.screen || {};
  const ctx = [
    `SEZIONE: ${String(s.section || '').slice(0, 80)}`,
    s.now ? `ORA: ${String(s.now).slice(0, 120)}` : '',
    s.focused ? `CAMPO IN COMPILAZIONE: ${String(s.focused).slice(0, 200)}` : '',
    s.calendario ? `CALENDARIO A SCHERMO:\n${JSON.stringify(s.calendario).slice(0, 2000)}` : '',
    s.focus ? `FOCUS (la parte dove il professionista ha toccato l'icona):\n${String(s.focus).slice(0, 3000)}` : '',
    s.dialog ? `FINESTRA APERTA:\n${String(s.dialog).slice(0, 5000)}` : '',
    `SCHERMATA:\n${String(s.text || '').slice(0, 7000)}`,
    `ELEMENTI:\n${(Array.isArray(s.els) ? s.els : []).slice(0, 160).map(String).join('\n').slice(0, 7000)}`,
    b.data ? `DATI:\n${JSON.stringify(b.data).slice(0, 26000)}` : 'DATI: nessuno',
    b.done ? `AZIONI APPENA ESEGUITE:\n${String(b.done).slice(0, 1500)}` : ''
  ].filter(Boolean).join('\n\n');
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-16).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', text: String(m.content || '').slice(0, 3000) }));
  while (msgs.length && msgs[0].role === 'model') msgs.shift();
  const last = msgs.pop() || { text: b.done ? 'Continua il compito.' : 'Cosa vedi?' };
  const messages = [...msgs.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text })), { role: 'user', content: `${ctx}\n\nRICHIESTA DEL PROFESSIONISTA:\n${last.text}` }];
  const r = token ? await aiComplete(token, { system: sys, messages, json: true, maxTokens: 2500 })
    : await gemini({ system: sys, history: msgs, json: true, maxTokens: 2500, parts: [{ text: messages[messages.length - 1].content }] });
  return { ...parse(r.text), model: r.model };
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
