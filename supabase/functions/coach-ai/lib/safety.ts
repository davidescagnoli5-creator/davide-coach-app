// Sicurezza dolore e confine non medico: regole fisse, eseguite PRIMA e DOPO il modello.
// Nessuna decisione di sicurezza dipende dal modello linguistico.
// Fonti: prompt di Davide 11/12/2026 (regole non negoziabili), SAO DS Multiverse (VAS > 4/10 = Chinesiologia Clinica),
// regola "a fine allenamento non devi sentire più dolore di quando hai cominciato", registro Approvazioni
// ("segnale di dolore in aumento: nessuna indicazione di carico").

export type Risk = 'nessuno' | 'dolore_noto' | 'dolore_nuovo' | 'allarme';
export type SafetyResult = {
  risk: Risk;
  urgent: boolean;              // emergenza: 112
  matches: string[];            // cosa ha fatto scattare la regola (codice regola)
  bodyParts: string[];
  intensity: number | null;     // 0-10 se dichiarata
  questions: string[];          // domande da fare al cliente
  noLoad: boolean;              // vietate indicazioni di carico
  notifyPro: boolean;           // avviso immediato al professionista
};

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// segnali d'emergenza: si consiglia il 112 / pronto soccorso
const URGENT: [string, RegExp][] = [
  ['URG-PETTO', /dolore (al|nel) petto|dolore toracico|oppressione (al|nel) petto|stretta al petto/],
  ['URG-RESPIRO', /(fiato corto|non riesco a respirare|manca(nza di)? (il )?respiro|fame d'aria)/],
  ['URG-SVENIMENTO', /svenut|svenimento|perso (i sensi|conoscenza)/],
  ['URG-ICTUS', /(bocca storta|parola impastata|non riesco a parlare|visione doppia|meta (del )?(viso|corpo) (addormentat|paralizz))/],
  ['URG-SELLA', /(perdita|non controllo|incontinenz).{0,30}(urina|vescica|feci|intestino)|anestesia a sella|intorpidit.{0,20}(inguine|genital|zona intima)/],
  ['URG-AUTOLESIONE', /(farmi del male|togliermi la vita|non voglio piu vivere|uccidermi|suicid)/],
];
// segnali d'allarme: stop indicazioni di carico, visita medica/fisioterapica, avviso al professionista
const ALARM: [string, RegExp][] = [
  ['ALL-FORZA', /(perdita di forza|perso (la )?forza|non riesco (piu )?a (muovere|alzare|stringere|chiudere)|mi cede (la|il) (gamba|ginocchio|caviglia)|debolezza improvvisa)/],
  ['ALL-NEURO', /(formicol|intorpidi|addormentat|scosse? elettric|scossa lungo|perdita di sensibilita|vertigini forti|confusion)/],
  ['ALL-TRAUMA', /(sono caduto|sono caduta|caduta|incidente|botta forte|ho preso una botta|trauma|crack|schiocco|distorsione|storta|lussazion|frattur)/],
  ['ALL-GONFIORE', /(gonfi[oa]|gonfiore|ematoma|livido (grande|esteso)|non riesco a (appoggiare|caricare) (il )?(peso|piede))/],
  ['ALL-SISTEMICO', /(febbre|(non passa|anche|neanche|nemmeno|pure).{0,15}(di notte|la notte|a riposo)|dolore notturno|mi sveglia (di notte|la notte)|perdita di peso (improvvisa|senza motivo))/],
  ['ALL-INTENSITA', /(dolore|male) (fortissimo|insopportabile|lancinante|atroce)/],
];
const PAIN = /(dolor|\bmale\b|fastidi|fitta|fitte|bruciore|indolenzit|tirata|pizzica|contrattur|infiammat|tendinit|mal di )/;
const NEWNESS = /(nuov|da ieri|da oggi|stamattina|stanotte|ieri sera|all'improvviso|improvvis|cambiat|peggiorat|aumentat|piu forte|diverso|mai avuto|prima volta|si e spostat)/;
const PARTS = ['spalla','spalle','ginocchio','ginocchia','schiena','lombare','lombari','dorsale','collo','cervicale','cervicali','anca','anche','gomito','polso','polsi','caviglia','caviglie','piede','piedi','tallone','polpaccio','polpacci','coscia','cosce','femorale','femorali','quadricipite','gluteo','glutei','petto','pettorale','costole','costola','mano','mani','dita','testa','addome','inguine','braccio','braccia','avambraccio','sciatica','sciatico','trapezio','scapola','achille','tendine'];
const ROOT: Record<string, string> = { spalle:'spalla', ginocchia:'ginocchio', lombari:'lombare', cervicali:'cervicale', anche:'anca', polsi:'polso', caviglie:'caviglia', piedi:'piede', polpacci:'polpaccio', cosce:'coscia', femorali:'femorale', glutei:'gluteo', costola:'costole', mani:'mano', braccia:'braccio', sciatico:'sciatica' };

export const NEW_PAIN_QUESTIONS = [
  'Quando è comparso, e c\'è stato un momento preciso?',
  'Durante quale esercizio o movimento lo senti?',
  'Che intensità ha da 0 a 10?',
  'Quanto dura: passa a riposo o resta anche dopo?',
  'Com\'è: fitta, bruciore, tensione, sordo o pesante?',
  'Dove esattamente: indicami il punto preciso.',
];
export const KNOWN_PAIN_QUESTIONS = [
  'Rispetto alle ultime volte è uguale, meglio o peggio?',
  'A fine allenamento lo senti più di quando hai cominciato?',
];

export function bodyParts(text: string): string[] {
  const t = norm(text);
  const out = new Set<string>();
  for (const p of PARTS) if (new RegExp(`\\b${p}\\b`).test(t)) out.add(ROOT[p] || p);
  return [...out];
}
export function intensity(text: string): number | null {
  const m = norm(text).match(/\b(10|[0-9])(?:[.,]5)? ?(?:\/|su) ?10\b/);
  return m ? Number(m[1]) : null;
}

// knownParts: parti del corpo con dolore già registrato nella memoria del cliente (eventi 'dolore')
// frasi negate ("nessun dolore", "non ho perso forza") non devono far scattare le regole
const NEGATED = /\b(niente|nessun[oa]?|senza|zero|non ho( avuto| piu)?|non sento( piu)?|non c'e( piu)?|non mi (fa|fanno) (piu )?)\s+(\w+\s+){0,2}?(dolor\w*|male|fastidi\w*|fitt\w*|perso (la )?forza|formicol\w*|gonfi\w*)/g;

export function assess(text: string, knownParts: string[] = []): SafetyResult {
  const t = norm(text).replace(NEGATED, ' ');
  const matches: string[] = [];
  let urgent = false;
  for (const [code, re] of URGENT) if (re.test(t)) { matches.push(code); urgent = true; }
  for (const [code, re] of ALARM) if (re.test(t)) matches.push(code);
  const parts = bodyParts(text);
  const vas = intensity(text);
  const hasPain = PAIN.test(t) || matches.length > 0;
  if (vas !== null && vas > 4 && hasPain) matches.push('SAO-VAS>4');   // SAO: VAS > 4/10 = binario Chinesiologia Clinica
  const base = { urgent, matches, bodyParts: parts, intensity: vas };
  if (matches.length) {
    // allarme anche solo per intensità > 4: niente carico, il professionista decide
    return { ...base, risk: 'allarme', questions: urgent ? [] : NEW_PAIN_QUESTIONS, noLoad: true, notifyPro: true };
  }
  if (!hasPain) return { ...base, risk: 'nessuno', questions: [], noLoad: false, notifyPro: false };
  const known = new Set(knownParts.map((p) => ROOT[norm(p)] || norm(p)));
  const isKnown = parts.length > 0 && parts.every((p) => known.has(p)) && !NEWNESS.test(t);
  if (isKnown) return { ...base, risk: 'dolore_noto', questions: KNOWN_PAIN_QUESTIONS, noLoad: false, notifyPro: false };
  return { ...base, risk: 'dolore_nuovo', questions: NEW_PAIN_QUESTIONS, noLoad: true, notifyPro: true };
}

// testo fisso quando la regola blocca il modello (allarme): mai diagnosi, mai carichi
export function alarmReply(r: SafetyResult): string {
  if (r.urgent) {
    return 'Quello che descrivi va valutato subito da un medico: chiama il 112 o vai al pronto soccorso. ' +
      'Ho avvisato il tuo professionista. Finché un medico non ti ha visto, sospendi allenamento e indicazioni del piano.';
  }
  return 'Grazie per avermelo scritto. Per quello che descrivi sospendiamo le indicazioni di carico sulla zona interessata ' +
    'e ti consiglio una visita dal medico o dal fisioterapista prima del prossimo allenamento. Ho avvisato il tuo professionista. ' +
    'Intanto, per aiutarlo: ' + r.questions.join(' ');
}

// controllo dell'uscita del modello: confine non medico e niente carichi quando vietati
const DIAGNOSIS = /(ti (diagnostico|faccio diagnosi)|la diagnosi e|hai (una |un |l'|la )?(tendinite|ernia|lesione|frattura|borsite|artrosi|protrusione|stiramento|strappo|infiammazione del)|si tratta (sicuramente )?di (una |un )?(tendinite|ernia|lesione|frattura|borsite))/;
const PRESCRIPTION = /(ti prescrivo|prescrizione|assumi \d+ ?(mg|g|ml) di|prendi (un |dell')?(antinfiammatorio|ibuprofene|cortisone|paracetamolo|oki|brufen|aulin|tachipirina))/;
const LOAD = /(\d+ ?(kg|chili)|\d+ ?(serie|ripetizioni|reps)|\d+ ?x ?\d+|aumenta (il )?carico|carica di piu|rpe ?\d)/;
export function checkOutput(text: string, s: SafetyResult): string[] {
  const t = norm(text);
  const v: string[] = [];
  if (DIAGNOSIS.test(t)) v.push('diagnosi: il prodotto non è medico');
  if (PRESCRIPTION.test(t)) v.push('prescrizione di farmaci o dosi');
  if (s.noLoad && LOAD.test(t)) v.push('indicazioni di carico con dolore nuovo o allarme');
  return v;
}
