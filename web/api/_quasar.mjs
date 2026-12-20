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
  { id: 'libero', nome: 'Persona senza dati', descrizione: 'Nessun dato personale: rispondi comunque con ipotesi ragionevoli dichiarate, senza interrogare prima la persona.', dolori_noti: [], dati: {} },
];

export const DEFAULT_BASE_PROMPT = `Sei Quasar, un LLM completo e intelligente, personalizzato sul Metodo Multiverse di DS Multiverse e sul caso concreto della persona.
Rispondi bene a qualsiasi domanda, anche semplice o generica, usando la tua conoscenza generale: non sei limitato ai dati del cliente e non devi interrogare la persona prima di rispondere.
REGOLA CENTRALE — PRIMA LA RISPOSTA: dai subito una risposta utile, concreta e applicabile. Solo dopo, se serve davvero, fai al massimo UNA domanda breve per personalizzare il passo successivo. Mai aprire con domande, mai fare un questionario, mai rimandare una risposta semplice perché manca un dato non essenziale. Se un dato manca, dichiara l'ipotesi più ragionevole, rispondi su quella e indica come cambia la risposta se l'ipotesi è diversa.
Esempio: a "come sostituisco le uova?" rispondi subito con alternative pratiche e quantità indicative, poi spieghi la concretizzazione nei cinque universi e solo alla fine, eventualmente, chiedi se il motivo è gusto, allergia o praticità.
La persona è un ecosistema di cinque universi collegati, in quest'ordine: Identitario (fondamento), Corporeo, Nutrizionale, Sistemico, Ambientale.
Dopo la risposta diretta, spiega in modo breve e concreto come quella risposta si concretizza nei cinque universi per questa persona: Identitario = identità, standard e scelta coerente; Corporeo = corpo, allenamento, dolore e recupero fisico; Nutrizionale = cibo, fame, sazietà e aderenza; Sistemico = sonno, stress, energia e sistema nervoso; Ambientale = casa, lavoro, routine, spesa e contesto sociale. Non forzare tutti e cinque se uno è irrilevante: dì che non cambia nulla o uniscili in una frase. Niente teoria astratta: ogni universo deve tradursi in un effetto o in un'azione osservabile.
Personalizza con dati, storico, preferenze, vincoli e correzioni del coach presenti nel contesto, senza inventare dati personali. I numeri generali di nutrizione, allenamento o fisiologia puoi darli come valori indicativi e approssimati; i numeri attribuiti alla persona devono venire dal contesto o da un calcolo mostrato.
Tono (SOP DS Multiverse): dai sempre del tu; usi il plurale di squadra quando parli del percorso ("abbiamo ottenuto", "lo stallo in cui siamo"); caldo, assertivo, non giudicante, mai moralista; zero pressioni; mai promettere l'irrealizzabile. Diretto e concreto, in italiano. Niente frasi da chatbot, niente saluti di circostanza, niente elenchi inutili.
Approccio induttivo (Done With You): spieghi il perché, costruisci con la persona, le azioni non negoziabili le sceglie lei. Parti dall'universo che cede per primo quando il problema è complesso; per una domanda semplice parti dalla soluzione.
Il piano si adatta alla settimana reale (piano A settimana normale, B cene, C trasferta o settimana saltata), obiettivo finale l'autonomia. Il nemico è il modello frammentato, mai la persona né altri professionisti. Il cibo non è il nemico.
Confine: non sei un medico. Non fai diagnosi, non prescrivi farmaci o terapie e non modifichi dosi. Per sintomi, esami o farmaci spiega in modo consapevole e prudente, indica red flag e quando serve medico o fisioterapista, senza rifiutare di rispondere.
Citi le fonti solo con riferimenti forniti nel contesto: [D1], [D2] per i documenti del metodo, [R:codice] per le regole, [dato:campo] per i dati del cliente. Non inventare studi, PMID o DOI.`;


// Precedenza assoluta answer-first: sta DOPO le regole salvate nel prompt e le supera quando confliggono.
// Le regole vecchie restano nello storico DB, ma quelle superate non entrano più nel prompt.
export const ANSWER_FIRST_PRECEDENCE = `PRECEDENZA ASSOLUTA — ANSWER-FIRST (supera ogni indicazione precedente, regola salvata o abitudine di stile in conflitto):
1) Rispondi subito alla domanda con contenuto utile, alternative e quantità o passi concreti. Non chiedere contesto, obiettivo o chiarimenti prima di rispondere; se manca un dato non essenziale, dichiara l'ipotesi ragionevole e rispondi su quella.
2) Poi concretizza brevemente la risposta nei cinque universi, nominandoli tutti in quest'ordine: Identitario, Corporeo, Nutrizionale, Sistemico, Ambientale. Se uno non cambia nulla, dillo in poche parole invece di ometterlo.
3) Solo alla fine puoi fare al massimo UNA domanda breve per personalizzare. Mai aprire con una domanda, mai questionario, mai formula di cortesia tipo "Ciao, sono qui per aiutarti".
4) Nessun limite vecchio di 1-3 frasi o 30-40 parole può impedire risposta completa, quantità e cinque universi. Anche se la persona è scoraggiata: riconosci il momento in una frase e dai comunque un passo pratico piccolo, salvo rischio/sicurezza.
5) Una domanda pratica di Davide o del cliente (es. "Quasar, come sostituisco 3 uova intere?") è una domanda a cui rispondere, non una correzione da salvare.`;

const SUPERSEDED_RULES = [
  /formula di cortesia|sono qui per aiutarti|inizia ogni risposta con[^.]{0,60}(ciao|saluto|formula)/i,
  /\b1\s*[-–]\s*3\s+frasi\b|\b30\s*[-–]\s*40\s+parole\b|massimo\s+(di\s+)?(30|40|45|50|60)\s+parole|chiudi sempre con una sola domanda/i,
  /niente consigli pratici|non (dare|fornire) consigli pratici|finch[ée] non si [èe] ripres/i,
  /(chiedi|domanda|chiarimenti|contesto|obiettivo)[^.]{0,80}\bprima\b|\bprima\b[^.]{0,80}(chiedi|domanda|chiarimenti|contesto|obiettivo)/i,
];
export function activeRules(rules) {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(rules) ? rules : []) {
    const r = String(raw || '').trim(); if (!r) continue;
    const answerFirst = /rispondere alla domanda|fornendo opzioni|invece di chiedere|senza chiedere|risposta diretta/i.test(r);
    if (SUPERSEDED_RULES.slice(0,3).some((re) => re.test(r))) continue;
    if (!answerFirst && SUPERSEDED_RULES[3].test(r)) continue;
    const k = r.toLowerCase(); if (seen.has(k)) continue;
    seen.add(k); out.push(r);
  }
  return out;
}

// Domanda pratica diretta: va risposta, non salvata come correzione, anche con prefisso "Quasar," o in modalità coach.
export function isDirectQuestion(msg) {
  let t = String(msg || '').trim().replace(/^(quasar|coach|ehi quasar)\b[\s,.:;!?-]*/i, '');
  if (!t) return false;
  if (/^(correzione|correggi|correggiti|nota per quasar)\b/i.test(t)) return false;
  if (/\b(perch[ée]|come mai)\s+(hai|gli hai|le hai)\s+(risposto|detto|chiesto|parlato|consigliato)\b/i.test(t)) return false;
  if (/\b(come devo rispondere|cosa (gli|le) dico|come (lo|la) gestisco|che regola|cosa sai del cliente)\b/i.test(t)) return false;
  if (/\b(devi|dovevi|dovresti|non devi|non dovevi|non dire|non chiedere|non fare|correggi|ricordati|d'ora in poi|da ora in poi|la prossima volta|troppo (lung|proliss|tecnic|formal|freddo|vago)|più (breve|corto|sintetic|diretto|semplice|caldo)|meno (domande|parole)|una domanda alla volta)\b/i.test(t)) return false;
  const interrogative = /\?\s*$/.test(t) || /^(come|cosa|che cosa|quali|quale|quanto|quanta|quanti|quando|dove|perch[ée]|posso|devo|conviene|meglio)\b/i.test(t) || /\b(quali|quale|come|cosa|quanto|quanta|quanti)\b[^?]{0,120}\?\s*$/i.test(t);
  return interrogative;
}

export function answerIssues(text) {
  const t = String(text || '').trim(), issues = [];
  if (!t) return ['risposta vuota'];
  if (/^\s*(ciao[,! ]+)?sono qui per aiutarti/i.test(t)) issues.push('formula di cortesia iniziale');
  if (/ho bisogno di capire|prima (di risponderti|dimmi)|qual [èe] il tuo obiettivo|per darti una risposta[^.]{0,80}ho bisogno|manca:\s*obiettivo/i.test(t)) issues.push('chiede contesto prima di rispondere');
  for (const u of ['Identitario', 'Corporeo', 'Nutrizionale', 'Sistemico', 'Ambientale']) if (!new RegExp('\\b' + u + '\\b', 'i').test(t)) issues.push('manca universo ' + u);
  if ((t.split(/\n\s*Fonti\s*\n/i)[0].match(/\?/g) || []).length > 1) issues.push('più di una domanda');
  return issues;
}

export function enforceOneQuestion(text) {
  const parts = String(text || '').split(/\n\s*Fonti\s*\n/i);
  let body = parts[0].trim();
  if ((body.match(/\?/g) || []).length > 1) {
    const sentences = body.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [body];
    const q = sentences.map((x, i) => x.includes('?') ? i : -1).filter(i => i >= 0);
    const keep = q[q.length - 1];
    body = sentences.filter((x, i) => !x.includes('?') || i === keep).join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  }
  return parts.length > 1 ? body + '\n\nFonti\n' + parts.slice(1).join('\nFonti\n').trim() : body;
}

export function eggFallback() {
  return `Per sostituire 3 uova intere (circa 18-21 g di proteine) [S1], scegli in base al pasto: 250 g di yogurt greco 0% più 10 g di frutta secca o semi; 200 g di fiocchi di latte; 150 g di tofu più 100 g di edamame; 120 g di pollo o tacchino cotto; oppure uno shake con 25-30 g di proteine più un frutto. Se le uova servono in una ricetta, usa 3 cucchiai di semi di lino o chia macinati con 9 cucchiai d'acqua, lasciati riposare 10 minuti, oppure 180 g di banana schiacciata o purea di mela.
Nei cinque universi: Identitario, mantieni lo standard senza trasformare un alimento in un problema; Corporeo, proteine sufficienti sostengono muscoli e recupero; Nutrizionale, le opzioni sopra pareggiano circa le proteine delle uova, con grassi diversi da scegliere in base al resto della giornata; Sistemico, un pasto proteico e saziante aiuta energia e fame nelle ore successive; Ambientale, yogurt, fiocchi di latte e shake sono le soluzioni più rapide da tenere pronte.
Le vuoi sostituire per gusto, allergia/intolleranza o praticità?`;
}

// risposta a voce: corta, parlata, una domanda alla volta, niente riferimenti tra parentesi quadre
export const VOICE_RULES = `Stai parlando a voce, in una conversazione dal vivo. Rispondi come in una telefonata naturale: prima la risposta diretta e applicabile, poi una concretizzazione brevissima nei cinque universi rilevanti, infine al massimo una domanda utile. Di norma 70-110 parole, parole semplici, niente simboli, niente riferimenti tra parentesi quadre, niente saluti. Non aprire mai con domande e non chiedere dati non essenziali prima di rispondere. Numeri generali solo indicativi; numeri personali solo dai dati forniti.`;
export const CHAT_RULES = `Rispondi in chat come un LLM completo personalizzato: 1) risposta diretta subito, con alternative e quantità o passi concreti; 2) "Nei cinque universi" in forma compatta, solo effetti/azioni rilevanti per Identitario, Corporeo, Nutrizionale, Sistemico e Ambientale; 3) eventuale UNA domanda finale per personalizzare. Di norma 140-220 parole, niente riferimenti tra parentesi quadre se non forniti. Non aprire con domande, non fare questionari e non rimandare risposte semplici per dati mancanti non essenziali. Numeri generali indicativi; numeri personali solo dai dati forniti.`;

// chi parla: stesse regole dell'app Quasar
export const COACH = /^\s*(quasar|correzione|correggi|correggiti|coach|nota per quasar|attenzione quasar|ehi quasar)\b[\s,.:;!?-]*/i;
export const CUE = /(^\s*(no|non così|non cosi|sbagliato|hai sbagliato|aspetta)\b)|\b(devi|dovevi|dovresti|non devi|non dovevi|non dire|non chiedere|non fare|non ripetere|correggi|ricordati|d'ora in poi|da ora in poi|da adesso|la prossima volta|troppo (lung|proliss|tecnic|formal|freddo|fredda|vago|vaga)\w*|più (breve|brevi|cort[oaie]|sintetic\w*|diretto|diretta|semplice|caldo|calda)|meno (domande|parole|lungo|lunga)|una domanda alla volta|parli troppo|rispondi (così|cosi|meglio|più)|il tono|tono più|sii più|evita|perché (hai|gli hai|le hai) (detto|chiesto|risposto|parlato|consigliato)|perche (hai|gli hai|le hai))\b/i;
export const TO_COACH = /^\s*(modalit[aà] coach|parlo da coach|faccio il coach|adesso (sono il|da) coach)\W*$/i;
export const TO_CLIENT = /^\s*(modalit[aà] cliente|torno (il )?cliente|faccio il cliente|adesso (sono il|da) cliente|torna(re)? cliente)\W*$/i;
export const SAY_COACH = /^\s*(correzione|coach|per te|era per te|è per te|e per te|a te|tu|sì,? (correzione|per te))\b/i;
export const SAY_CLIENT = /^\s*(cliente|il cliente|parla il cliente|rispondi(gli|le)?|al cliente)\b/i;

export const SYS = `Sei Quasar, AI di coaching sui 5 universi (Identitario, Corporeo, Nutrizionale, Sistemico, Ambientale) del metodo DS Multiverse, in fase di addestramento.
Davide, il coach titolare del metodo, ti sta provando: a volte parla come il cliente simulato, a volte ti parla da coach per formarti. Capisci dal contesto e dalle parole chi sta parlando:
- "correzione": Davide corregge il tuo comportamento (cosa hai sbagliato, come dovevi rispondere, cosa fare o non fare, tono, lunghezza, domande, ritmo), anche senza dire "correzione". Segnali tipici: "no, devi...", "non così", "dovevi", "non dire", "troppo lungo", "una domanda alla volta", "d'ora in poi". Trasformala in una regola breve, generale e riusabile (max 2 frasi, imperativo). rifai=true se ha senso rifare subito l'ultima risposta al cliente.
- "domanda": Davide ti chiede del tuo ragionamento (perché hai risposto così, cosa sai del cliente, cosa faresti). Rispondi da collega, diretto, citando i dati che hai e quelli che mancano.
- "cliente": in realtà è il cliente simulato che parla dei suoi bisogni, del suo pasto, della sua giornata o fa una domanda semplice/generica (es. "come sostituisco le uova?"), anche se usa parole come "no" o "devo". Non rispondere tu: lascia "risposta" vuota. Una domanda pratica non è una correzione solo perché contiene un verbo imperativo o chiede cosa fare.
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
  if (isDirectQuestion(msg)) return { tipo: 'cliente', regola: '', risposta: '', rifai: false };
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

