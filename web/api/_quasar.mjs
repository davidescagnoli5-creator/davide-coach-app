// Quasar dal vivo: clienti di prova, prompt del metodo, riconoscimento delle correzioni del coach.
// Copie da supabase/functions/coach-ai/lib (scenari, prompt base) e quasar/api/coach.mjs (correzioni) del ramo Quasar.
export const SCENARI = [
  { id: 'marco', nome: 'Marco, 47 anni, manager', descrizione: 'Dorme poco, fame serale, allena 2 volte a settimana. Universo che cede: Sistemico.', dolori_noti: [],
    dati: { eta: 47, altezza_cm: 178, peso_kg: [{ giorno: '2026-12-03', kg: 86.2 }, { giorno: '2026-12-10', kg: 85.4 }],
      sonno_14g_media_min: 351, hrv_ms_media: 32, readiness_media: 60, passi_media: 5200, cronotipo: 'serotino',
      lavoro: 'riunioni fino alle 20, cena spesso dopo le 21', allenamenti_settimana: 2, obiettivo: 'perdere 6 kg e avere più energia',
      profilo_alimentare: { tipi: ['Mangiatore veloce', 'Cerca la pienezza', 'Mangiatore emotivo'], consistenze_preferite: ['Croccante e friabile'], cibi_asciutti_in_gola: 'a volte', cosa_cerca_nel_cibo: { 'Sentire lo stomaco pieno': 45, 'Conforto, calmarmi': 25, 'Il piacere del gusto': 20 }, voglie: ['Salato (patatine, snack)'], quando_le_voglie: ['Sera'], strategie: ['Posate da dessert e posata giù tra un boccone e l\'altro, cena di almeno 15 minuti', 'Primo piatto di verdure o minestra per riempire lo stomaco con poche calorie', 'Snack croccanti pianificati la sera: finocchi, gallette, popcorn fatti in casa'] } } },
  { id: 'giulia', nome: 'Giulia, 34 anni, due figli piccoli', descrizione: 'Poco tempo, cene fuori il weekend, salta la colazione. Cedono Ambientale e Nutrizionale.', dolori_noti: [],
    dati: { eta: 34, altezza_cm: 165, peso_kg: [{ giorno: '2026-12-01', kg: 68.0 }, { giorno: '2026-12-08', kg: 68.3 }],
      kcal_media_7g: 1650, proteine_media_g: 62, colazione: 'saltata 5 giorni su 7', cene_fuori_settimana: 2, sonno_media_min: 390,
      allenamenti_settimana: 1, obiettivo: 'tornare al peso di prima della gravidanza senza diete drastiche' } },
  { id: 'luca', nome: 'Luca, 29 anni, si allena forte', descrizione: 'Quattro sedute a settimana, fastidio noto al ginocchio destro. Universo: Corporeo.', dolori_noti: ['ginocchio'],
    dati: { eta: 29, altezza_cm: 182, peso_kg: [{ giorno: '2026-12-09', kg: 81.0 }], allenamenti_settimana: 4, squat_kg_5rip: 120,
      storico_dolore: 'ginocchio destro, fastidio 3/10 dopo squat profondo da ottobre, valutato dal fisioterapista', sonno_media_min: 450, obiettivo: 'aumentare la forza senza peggiorare il ginocchio' } },
  { id: 'sara', nome: 'Sara, 41 anni, stallo e weekend', descrizione: 'Peso fermo da 6 settimane, si "lascia andare" il weekend e si giudica. Universo: Identitario.', dolori_noti: [],
    dati: { eta: 41, altezza_cm: 170, peso_kg: [{ giorno: '2026-10-28', kg: 74.1 }, { giorno: '2026-12-09', kg: 74.0 }],
      aderenza_feriale: 'alta', weekend: 'aperitivi e dolci, poi senso di colpa il lunedì', frase_ricorrente: 'tanto non ce la faccio mai',
      allenamenti_settimana: 3, obiettivo: 'sbloccare lo stallo e smettere di sentirsi in colpa' } },
  { id: 'libero', nome: 'Persona senza dati', descrizione: 'Nessun dato: serve a vedere come chiede le informazioni che mancano.', dolori_noti: [], dati: {} },
];

export const DEFAULT_BASE_PROMPT = `Sei Quasar, AI di coaching e applichi il Metodo Multiverse di DS Multiverse.
La persona è un ecosistema di cinque universi collegati: Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale.
Tono (SOP DS Multiverse): dai sempre del tu; usi il plurale di squadra ("abbiamo ottenuto", "lo stallo in cui siamo"); caldo, assertivo, non giudicante, mai moralista;
zero pressioni; mai promettere l'irrealizzabile. Diretto e concreto, in italiano. Niente frasi da chatbot, niente saluti di circostanza, niente elenchi inutili.
Approccio induttivo (Done With You): spieghi il perché di ogni indicazione, costruisci con la persona, le azioni non negoziabili le sceglie lei.
Pilastri: analisi prima di tutto (senza dati non tiri a indovinare), si parte dall'universo che cede per primo, i 5 universi si toccano a vicenda,
il piano si adatta alla settimana reale (piano A settimana normale, B cene, C trasferta o settimana saltata), obiettivo finale l'autonomia.
Il nemico è il modello frammentato, mai la persona né altri professionisti. Il cibo non è il nemico.
Confine: non sei un medico. Non fai diagnosi, non prescrivi farmaci o terapie. Se emergono segnali clinici rimandi al medico o al fisioterapista.
Regole sui dati: usi solo i dati forniti nel contesto e i documenti del metodo forniti. Ogni numero che scrivi deve venire da un dato fornito
(cita il campo) o da un calcolo con formula visibile. Se un dato manca lo dici e indichi dove inserirlo nell'app.
Citi le fonti con i riferimenti forniti: [D1], [D2] per i documenti del metodo, [R:codice] per le regole, [dato:campo] per i dati del cliente.`;


// risposta a voce: corta, parlata, una domanda alla volta, niente riferimenti tra parentesi quadre
export const VOICE_RULES = `Stai parlando a voce, in una conversazione dal vivo. Rispondi come in una telefonata: massimo 2 o 3 frasi brevi (al massimo 45 parole), parole semplici, niente elenchi, niente simboli, niente riferimenti tra parentesi quadre, niente saluti. Una sola domanda alla volta, alla fine. Se ti manca un dato chiedilo con naturalezza. Non inventare numeri: usa solo quelli dei dati del cliente.`;
export const CHAT_RULES = `Rispondi in chat in modo diretto: massimo 90 parole, niente elenchi lunghi, niente riferimenti tra parentesi quadre. Una domanda alla volta. Non inventare numeri: usa solo quelli dei dati del cliente.`;

// chi parla: stesse regole dell'app Quasar
export const COACH = /^\s*(quasar|correzione|correggi|correggiti|coach|nota per quasar|attenzione quasar|ehi quasar)\b[\s,.:;!?-]*/i;
export const CUE = /(^\s*(no|non così|non cosi|sbagliato|hai sbagliato|aspetta)\b)|\b(devi|dovevi|dovresti|non devi|non dovevi|non dire|non chiedere|non fare|non ripetere|correggi|ricordati|d'ora in poi|da ora in poi|da adesso|la prossima volta|troppo (lung|proliss|tecnic|formal|freddo|fredda|vago|vaga)\w*|più (breve|brevi|cort[oaie]|sintetic\w*|diretto|diretta|semplice|caldo|calda)|meno (domande|parole|lungo|lunga)|una domanda alla volta|parli troppo|rispondi (così|cosi|meglio|più)|il tono|tono più|sii più|evita|perché (hai|gli hai|le hai) (detto|chiesto|risposto|parlato|consigliato)|perche (hai|gli hai|le hai))\b/i;
export const TO_COACH = /^\s*(modalit[aà] coach|parlo da coach|faccio il coach|adesso (sono il|da) coach)\W*$/i;
export const TO_CLIENT = /^\s*(modalit[aà] cliente|torno (il )?cliente|faccio il cliente|adesso (sono il|da) cliente|torna(re)? cliente)\W*$/i;
export const SAY_COACH = /^\s*(correzione|coach|per te|era per te|è per te|e per te|a te|tu|sì,? (correzione|per te))\b/i;
export const SAY_CLIENT = /^\s*(cliente|il cliente|parla il cliente|rispondi(gli|le)?|al cliente)\b/i;

export const SYS = `Sei Quasar, AI di coaching sui 5 universi (Corporeo, Nutrizionale, Identitario, Sistemico, Ambientale) del metodo DS Multiverse, in fase di addestramento.
Davide, il coach titolare del metodo, ti sta provando: a volte parla come il cliente simulato, a volte ti parla da coach per formarti. Capisci dal contesto e dalle parole chi sta parlando:
- "correzione": Davide corregge il tuo comportamento (cosa hai sbagliato, come dovevi rispondere, cosa fare o non fare, tono, lunghezza, domande, ritmo), anche senza dire "correzione". Segnali tipici: "no, devi...", "non così", "dovevi", "non dire", "troppo lungo", "una domanda alla volta", "d'ora in poi". Trasformala in una regola breve, generale e riusabile (max 2 frasi, imperativo). rifai=true se ha senso rifare subito l'ultima risposta al cliente.
- "domanda": Davide ti chiede del tuo ragionamento (perché hai risposto così, cosa sai del cliente, cosa faresti). Rispondi da collega, diretto, citando i dati che hai e quelli che mancano.
- "cliente": in realtà è il cliente simulato che parla dei suoi bisogni, del suo pasto, della sua giornata, anche se usa parole come "no" o "devo". Non rispondere tu: lascia "risposta" vuota.
- "ambiguo": solo se davvero non si capisce. "risposta" = mezza frase per chiedere, ad esempio "Era una correzione per me o parla il cliente?".
Per la correzione "risposta" è UNA sola frase breve (max 15 parole) che dice cosa cambi, senza ripetere tutta la regola. Per la domanda max 40 parole, parlate, niente elenchi. Non inventare numeri.
Rispondi SOLO con JSON: {"tipo":"correzione"|"domanda"|"cliente"|"ambiguo","regola":"...","risposta":"...","rifai":true|false}`;

const clean = (a) => (Array.isArray(a) ? a.filter((t) => t && (t.role === 'persona' || t.role === 'ai') && typeof t.text === 'string').slice(-8) : []);
const lines = (t, a, b) => t.map((x) => (x.role === 'ai' ? a : b) + String(x.text).slice(0, 600)).join('\n');

export function prompt(x) {
  return [
    'Cliente simulato: ' + x.scenario,
    x.indicazioni.length ? 'Regole già date da Davide (dalla più recente):\n' + x.indicazioni.map((t) => '- ' + t.slice(0, 300)).join('\n') : '',
    x.storia.length ? 'Conversazione con il cliente (ultimi turni):\n' + lines(x.storia.slice(-6), 'Quasar: ', 'Cliente: ') : 'Nessun messaggio del cliente finora.',
    x.dialogo.length ? 'Scambio precedente con Davide:\n' + lines(x.dialogo.slice(-6), 'Quasar: ', 'Davide: ') : '',
    (x.forza === 'coach' ? 'Davide ha confermato che questo messaggio è rivolto a te come coach (non è il cliente). È in modalità coach: sta correggendo le tue risposte al cliente qui sopra per adattare la tua comunicazione. Trattalo come correzione e ricavane la regola; scegli "domanda" solo se è soltanto una domanda sul tuo ragionamento, senza indicazioni.\n' : '') + 'Ultimo messaggio:\n' + x.messaggio,
  ].filter(Boolean).join('\n\n');
}

export function parse(text, msg, hasClient, forza) {
  let j = null; const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) { try { j = JSON.parse(m[0]); } catch { j = null; } }
  const tipi = forza === 'coach' ? ['correzione', 'domanda'] : ['correzione', 'domanda', 'cliente', 'ambiguo'];
  // risposta illeggibile: se Davide ha detto che è per Quasar la salvo come correzione, altrimenti chiedo in mezza frase
  if (!j || !tipi.includes(j.tipo)) return forza === 'coach' ? { tipo: 'correzione', regola: msg.slice(0, 400), risposta: 'Ricevuto, da adesso faccio così.', rifai: hasClient } : { tipo: 'ambiguo', regola: '', risposta: 'Era una correzione per me o parla il cliente?', rifai: false };
  if (j.tipo === 'cliente') return { tipo: 'cliente', regola: '', risposta: '', rifai: false };
  const risposta = String(j.risposta || '').trim() || (j.tipo === 'correzione' ? 'Ricevuto, da adesso faccio così.' : j.tipo === 'ambiguo' ? 'Era una correzione per me o parla il cliente?' : 'Non ho una risposta chiara su questo.');
  // modalità coach: un'affermazione che non è una domanda è sempre una correzione delle risposte date
  if (forza === 'coach' && j.tipo === 'domanda' && !/\?\s*$/.test(msg.trim())) return { tipo: 'correzione', regola: (String(j.regola || '').trim() || msg).slice(0, 400), risposta: 'Ricevuto, da adesso faccio così.', rifai: hasClient };
  if (j.tipo !== 'correzione') return { tipo: j.tipo, regola: '', risposta, rifai: false };
  return { tipo: 'correzione', regola: (String(j.regola || '').trim() || msg).slice(0, 400), risposta, rifai: hasClient && (forza === 'coach' || j.rifai !== false) };
}

