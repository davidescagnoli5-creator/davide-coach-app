/* Pasto da foto, vocale o entrambi (Piano alimentare e Diario del cliente): stima di alimenti, grammi, calorie e macro.
   1. Il vocale diventa testo (stessa trascrizione delle chat, transcribe.mjs).
   2. Il modello riconosce alimenti e grammi: con le foto quello con visione, solo a parole quello di testo.
      Quello che la persona dice (quantità, condimenti, cosa ha lasciato) vale più di quello che si vede.
   3. I valori per 100 g non restano a memoria del modello: quando l'alimento è nelle tabelle CREA (food_ref) si usano quelli.
      Se non c'è, restano quelli del modello con le calorie ricontrollate dai macro.
   Qui non si salva niente: il cliente rivede e corregge la stima prima di metterla nel diario. */
import { SB, KEY, hdr, isOwner } from './_sb.mjs';
import { gemini } from './_gemini.mjs';
import { aiComplete, appComplete } from './_byok.mjs';

const num = (v, max) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) && n >= 0 ? Math.min(n, max) : null; };
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const r1 = n => Math.round(n * 10) / 10;

export const MAXI = 6, MAXV = 5; // foto e vocali per pasto
// Ricette tipiche per una porzione normale, grammi a crudo; g = peso nel piatto. Servono al modello e, se risponde con il solo nome del piatto, a dividerlo qui
const RICETTE = [
  { n: 'carbonara', re: /carbonara/, g: 225, i: [['pasta', 80], ['guanciale', 35], ['tuorlo d\'uovo', 20], ['pecorino', 15]] },
  { n: 'amatriciana', re: /a?matriciana/, g: 260, i: [['pasta', 80], ['guanciale', 30], ['pomodori pelati', 100], ['pecorino', 15]] },
  { n: 'cacio e pepe', re: /cacio e pepe/, g: 195, i: [['pasta', 80], ['pecorino', 35]] },
  { n: 'pasta al ragù', re: /^(pasta|spaghetti|penne|rigatoni|tagliatelle|fettuccine|pappardelle) .*(ragu|bolognese)/, g: 280, i: [['pasta', 80], ['carne macinata', 50], ['passata di pomodoro', 60], ['olio d\'oliva', 8], ['parmigiano', 8]] },
  { n: 'pasta al pomodoro', re: /^(pasta|spaghetti|penne|rigatoni|fusilli|linguine|maccheroni) (al|col|con|con il) (sugo|pomodoro)( di pomodoro| e basilico| fresco)?$/, g: 250, i: [['pasta', 80], ['passata di pomodoro', 100], ['olio d\'oliva', 10], ['parmigiano', 5]] },
  { n: 'pasta al pesto', re: /^(pasta|spaghetti|penne|trofie|trenette|linguine|fusilli) .*pesto/, g: 200, i: [['pasta', 80], ['pesto alla genovese', 40], ['parmigiano', 5]] },
  { n: 'lasagne', re: /^lasagn[ae]( al forno| alla bolognese| al ragu| classic[ah]e?)*$/, g: 300, i: [['pasta all\'uovo secca', 50], ['carne macinata', 60], ['passata di pomodoro', 60], ['besciamella', 90], ['parmigiano', 15], ['olio d\'oliva', 8]] },
  { n: 'risotto alla parmigiana', re: /^risotto al(la)? parmigian[ao]$/, g: 250, i: [['riso', 80], ['burro', 15], ['parmigiano', 20], ['olio d\'oliva', 5]] },
  { n: 'parmigiana di melanzane', re: /^(melanzane alla parmigiana|parmigiana( di melanzane)?)$/, g: 250, i: [['melanzane', 200], ['passata di pomodoro', 80], ['mozzarella', 50], ['parmigiano', 15], ['olio d\'oliva', 30]] },
  { n: 'pizza margherita intera', re: /^pizza( margherita)?( intera| tonda)?$/, g: 330, i: [['farina tipo 00', 155], ['passata di pomodoro', 80], ['mozzarella', 90], ['olio d\'oliva', 8]] },
  { n: 'cotoletta', re: /^(cotoletta|fettina panata|cotoletta alla milanese|cotoletta di vitello)$/, g: 160, i: [['fettina di vitello', 120], ['pangrattato', 20], ['uovo', 15], ['olio di frittura assorbito', 12]] },
  { n: 'tiramisù', re: /^tiramisu( classico| della casa)?$/, g: 110, i: [['mascarpone', 45], ['savoiardi', 20], ['uovo', 25], ['zucchero', 12]] }];
// valori per 100 g [kcal, p, c, f] degli ingredienti qui sopra (CREA; guanciale da etichetta Levoni, carne macinata mista stimata): si usano se food_ref non risponde
const ING = { pasta: [341, 13.5, 72.7, 1.2], guanciale: [602, 10, 1, 62], 'tuorlo d\'uovo': [325, 15.8, 0, 29.1], pecorino: [404, 28.8, 0.2, 32], 'pomodori pelati': [22, 1.2, 3, 0.5], 'passata di pomodoro': [21, 1.3, 3, 0.2], 'olio d\'oliva': [899, 0, 0, 99.9], parmigiano: [397, 32.4, 0, 29.7], 'carne macinata': [200, 19, 0, 14], 'pesto alla genovese': [250, 11, 1.8, 21.8], 'pasta all\'uovo secca': [346, 13, 71, 2.4], besciamella: [139, 3.9, 9.5, 9.5], riso: [334, 6.7, 80.4, 0.4], burro: [758, 0.8, 1.1, 83.4], melanzane: [23, 1, 2.6, 0.4], mozzarella: [253, 18.7, 0.7, 19.5], 'farina tipo 00': [323, 11, 71.6, 0.7], 'fettina di vitello': [107, 20.7, 0, 2.7], pangrattato: [357, 10.1, 77.8, 2.1], uovo: [128, 12.4, 0, 8.7], 'olio di frittura assorbito': [899, 0, 0, 99.9], mascarpone: [455, 7.6, 0.3, 47], savoiardi: [395, 11.9, 69.6, 9.2], zucchero: [392, 0, 104.5, 0] };

export const SYS = `Sei un nutrizionista italiano esperto nello stimare i pasti. Ricevi le foto di un pasto, le parole della persona che l'ha mangiato, o entrambe le cose. Ricava cosa ha mangiato e quanto, il più vicino possibile alla realtà.

Parole della persona:
- Sono spesso una trascrizione automatica, che scambia parole dal suono simile. Per prima cosa ricontrollale una per una: una parola che in quella frase non ha senso, o che in un pasto non c'entra niente, è quasi sempre un alimento capito male. Cerca l'alimento che SUONA simile, quello che cambia meno lettere possibile ("tavolo nero" è cavolo nero, "squadrone" è squacquerone), e che torna con quello che si vede nella foto, con il resto della frase e con il piano previsto ("petto di polo" è pollo, "gallette di viso" è riso, "il budget l'ho lasciato" con un bagel nel piatto è "il bagel l'ho lasciato").
- Poi ragiona sempre sulla frase corretta: se la parola capita male era un alimento lasciato, tolto o mangiato a metà, applicalo a quell'alimento. Scrivi ogni parola sostituita in "correzioni".
- Correggi solo le parole sbagliate. Un alimento vero che nella foto non si vede (la birra, il dolce, il pane già finito) è giusto così: contalo e non cambiarlo in un altro. Se una parola non torna e nessun alimento simile la spiega, non inventare: lasciala stare e chiedila in "domanda".
- Quello che la persona ha scritto a mano vale più del vocale: se smentisce una parola, segui lo scritto.
- Valgono più della foto: se dice i grammi, usa quei grammi. Se dice cosa ha lasciato, tolto o diviso con altri, sottrailo.
- Con foto e parole insieme: prima stima quanto c'è nel piatto, poi applica quello che dice ("ne ho mangiate metà" = metà della quantità che si vede, non mezza porzione standard; "l'ho lasciato" = toglilo dall'elenco). Quello che si vede e di cui non parla, contalo come mangiato. Quello che dice di aver mangiato o bevuto e che nella foto non c'è ("dopo ho preso anche una fetta di torta") va sempre nell'elenco: la foto spesso è solo di una parte del pasto.
- Più vocali sono dello stesso pasto: leggili tutti prima di stimare e somma quello che raccontano. Un alimento nominato in due vocali conta una volta sola; se un vocale corregge o precisa quello prima, vale l'ultimo.
- Se si corregge mentre parla ("anzi no, erano due"), vale l'ultima versione.
- Conta solo quello che ha mangiato lei in questo pasto, non quello che racconta di altri, di ieri o di cosa vorrebbe mangiare.
- Quantità dette a voce per pasta, riso, cereali e legumi secchi: sono a crudo, salvo che dica "cotta" o "già cotta". Carne e pesce con i grammi: a crudo, salvo che dica cotti.
- Misure di casa: cucchiaio d'olio 10 g, filo d'olio 5 g, cucchiaino 5 g, cucchiaio di parmigiano 8 g, un piatto normale di pasta o riso 80 g a crudo, abbondante 110 g, fetta di pane 40 g, panino 80 g, uovo 55 g, tazza di latte 200 g, bicchiere di vino 125 g, yogurt vasetto 125 g (greco 150-170 g), manciata di frutta secca 25 g, mela o arancia 180 g, banana 120 g, cotoletta o fettina 120 g, cornetto 60 g (farcito 80 g), cappuccino 150 g, porzione di dolce al ristorante 120 g, fetta di panettone, pandoro o torta 80 g (sottile 50 g, grande 120 g). Se divide una porzione in due conta metà.

Foto:
- Elenca solo gli alimenti che si vedono davvero. Più foto possono essere piatti diversi dello stesso pasto (primo, secondo, dolce, bicchiere): contali tutti. Se è lo stesso piatto da un altro angolo contalo una volta sola; se una foto mostra gli avanzi, sottraili.
- Stima i grammi per come l'alimento appare nel piatto (pasta, riso e carne nella foto sono cotti). Usa come scala piatto (circa 26 cm), posate, mani, bicchieri e pensa allo spessore. Un velo di verdura a foglia pesa 20-50 g, un pugno di riso cotto 120-150 g, un petto di pollo grande come un palmo 120 g.
- Piatti piccoli o porzioni piccole hanno poche calorie: non arrotondare verso l'alto per abitudine.
- Olio e condimenti: aggiungili solo se si vedono (superficie lucida, salsa) o se la ricetta li richiede sempre, con una quantità prudente, e segnalali nei dubbi.

Piano previsto (se c'è): serve solo se la persona ci si riferisce ("come da piano ma metà riso") o per distinguere due alimenti simili. Non dare per mangiato quello che non dice e non si vede.

Rispondi SOLO con JSON:
{"correzioni":[{"sentito":"parola o parole come scritte nella trascrizione","inteso":"parola giusta"}],"cibo":true,"titolo":"nome breve del pasto","alimenti":[{"piatto":"nome del piatto composto di cui fa parte, altrimenti vuoto","nome":"alimento in italiano, semplice, senza marca se non detta","stato":"crudo|cotto|pronto","g":0,"kcal100":0,"p100":0,"c100":0,"f100":0,"da":"foto|voce|entrambe|dedotto"}],"affidabilita":"alta|media|bassa","dubbi":"una frase: cosa non è sicuro","domanda":"una sola domanda breve che renderebbe la stima più precisa, vuota se non serve"}
correzioni = vuoto se non c'era niente da correggere. g = grammi mangiati, nello stato indicato (ingredienti di una ricetta: a crudo; se li stimi dalla foto, come si vedono). kcal100, p100, c100, f100 = valori per 100 g in quello stesso stato (kcal, proteine, carboidrati, grassi). 
Piatti composti (carbonara, lasagne, pizza, risotto, tiramisù, cotoletta, insalatona, panino farcito...): scomponili SEMPRE in tutti gli ingredienti che li formano, una voce per ingrediente con i suoi grammi, compresi formaggio, uova, salumi, farina, burro, olio di cottura e zucchero. In "piatto" scrivi il nome del piatto, uguale per tutti i suoi ingredienti. La persona deve vedere cosa ha mangiato davvero. Un alimento semplice o comprato già fatto (pane, panettone, cornetto, yogurt, salume, frutta, vino, gelato) resta una voce sola con "piatto" vuoto. Spezie, sale e pepe non servono. Massimo 20 voci. Alimenti separati nello stesso piatto (riso, petto di pollo e olio) non sono un piatto composto: "piatto" vuoto. Anche i dolci (tiramisù, cheesecake) si scompongono.
Quando usi una ricetta a parole, pasta e riso hanno sempre "stato":"crudo" con i grammi e le calorie a crudo (pasta 80 g, crudo, 341 kcal per 100 g), anche se il piatto si mangia cotto.
Ricette tipiche per una porzione normale, grammi a crudo (abbondante x1,3, al ristorante x1,2, metà x0,5; se dice i grammi di pasta o riso adegua il resto; se cita un ingrediente diverso o in più, segui la persona):
${RICETTE.map(r => `- ${r.n}: ${r.i.map(x => x.join(' ')).join(', ')}`).join('\n')}
Per 100 g: guanciale 602 kcal (p 10, c 1, f 62), carne macinata mista cruda 200 kcal (p 19, c 0, f 14).
Se non c'è cibo né nella foto né nelle parole rispondi {"cibo":false,"alimenti":[],"dubbi":"cosa si vede o si sente"}.`;

export function parse(t) {
  const s = String(t || ''), a = s.indexOf('{'), z = s.lastIndexOf('}'); if (a < 0 || z <= a) return null;
  try { return JSON.parse(s.slice(a, z + 1)); } catch (e) {}
  // JSON rovinato (parentesi mancanti, risposta tagliata): si salvano gli alimenti scritti per intero
  const one = k => { const m = s.match(new RegExp('"' + k + '"\\s*:\\s*"([^"]*)"')); return m ? m[1] : ''; };
  const alimenti = (s.match(/\{[^{}]*"nome"[^{}]*\}/g) || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
  return alimenti.length ? { cibo: true, titolo: one('titolo'), alimenti, affidabilita: one('affidabilita') || 'bassa', dubbi: one('dubbi'), domanda: one('domanda') } : null;
}

/* ---- tabelle CREA: 900 alimenti, tenuti in memoria finché la funzione resta calda ---- */
let REF = null, refAt = 0;
export async function loadRef(token) {
  if (REF && Date.now() - refAt < 6 * 36e5) return REF;
  try {
    const r = await fetch(`${SB}/rest/v1/food_ref?select=code,name,kcal,p,c,f&limit=1000`, { headers: hdr(token || KEY), signal: AbortSignal.timeout(6000) });
    const L = r.ok ? await r.json() : []; if (L.length) { REF = L.map(x => ({ ...x, w: words(x.name) })); refAt = Date.now(); }
  } catch (e) {}
  return REF || [];
}
const STOP = new Set(['di', 'del', 'della', 'dello', 'dei', 'delle', 'degli', 'da', 'al', 'alla', 'allo', 'ai', 'alle', 'con', 'e', 'in', 'il', 'la', 'lo', 'le', 'gli', 'un', 'una', 'd', 'l', 'all', 'dell', 'per', 'a', 'tipo', 'fresco', 'fresca', 'freschi', 'fresche', 'naturale', 'misto', 'mista']);
const STATE = /^(crud|cott|bollit|lessat|less|padell|forn|arrost|grigli|piastr|vapor|saltat|friggitric)/;
const stem = w => w.length > 3 ? w.replace(/(hi|he|[aeiou])$/, '') : w;
export const words = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w)).map(stem);
// Sinonimi d'uso comune verso il nome CREA
const SYN = [[/olio( extra ?vergine)?( d.? ?oliva)?$|olio evo/i, 'Olio di oliva extra vergine'], [/^(pasta|spaghetti|penne|fusilli|rigatoni|maccheroni|linguine|farfalle)$/i, 'Pasta di semola'], [/^(pasta|spaghetti|penne|fusilli) integral/i, 'Pasta di semola, integrale'],
  [/^riso( bianco)?$/i, 'Riso, brillato'], [/^(petto di pollo|pollo|pollo alla (piastra|griglia))$/i, 'Pollo, petto'], [/parmigiano/i, 'Parmigiano Reggiano DOP'], [/^pecorino/i, 'Pecorino'], [/^(uov[oa]|uov[oa] inter[oa])$/i, 'Uova di gallina, intero'], [/tuorl/i, 'Uova di gallina, tuorlo'], [/^(passata|passata di pomodoro|sugo di pomodoro semplice)$/i, 'Pomodori, passata'], [/^(pomodori )?pelati$|^pomodori pelati/i, 'Pomodori, pelati in scatola'], [/^mozzarella$/i, 'Mozzarella di vacca'], [/^farina( tipo)?( 00| bianca)?$/i, 'Farina di frumento, tipo 00'], [/^savoiardi/i, 'Savoiardi, industriali'], [/^zucchero/i, 'Zucchero, saccarosio'], [/^olio/i, 'Olio di oliva extra vergine']];
// Piatti pronti: il nome detto a voce ("carbonara", "tagliatelle al ragù") verso la ricetta CREA già condita
const P = '(?:pasta|spaghett\\w*|penne|fusilli|rigatoni|linguine|trofie|trenette|farfalle|tagliatelle|bucatini|mezze maniche|paccheri|orecchiette|maccheroni|tonnarelli|fettuccine|pappardelle)', SUGO = '(?:sugo(?: di pomodoro)?|pomodoro)(?: e basilico| fresco)?$';
const DISH = [[/carbonara/, 'Pasta alla carbonara'], [/a?matriciana/, 'Pasta alla amatriciana'], [/cacio e pepe/, 'Pasta cacio e pepe'], [new RegExp(P + '.*aglio'), 'Pasta aglio, olio e peperoncino'], [new RegExp(P + '.*pesto'), 'Pasta al pesto alla genovese'], [new RegExp(P + '.*(ragu|bolognese)'), 'Pasta al ragù alla bolognese'],
  [new RegExp(P + '.*vongole'), 'Pasta alle vongole'], [new RegExp(P + '.*burro e parmigiano'), 'Pasta burro e parmigiano'], [new RegExp(P + ' integral\\w* .*' + SUGO), 'Pasta integrale al sugo di pomodoro'], [new RegExp(P + ' (?:al|col|con|con il) ' + SUGO), 'Pasta al sugo di pomodoro'],
  [/gnocchi.*pesto/, 'Gnocchi al pesto alla genovese'], [/gnocchi.*(ragu|bolognese)/, 'Gnocchi al ragù alla bolognese'], [new RegExp('gnocchi.* ' + SUGO), 'Gnocchi al sugo di pomodoro'], [/^lasagn[ae]( al forno| alla bolognese| al ragu| classic\w+)*$/, 'Lasagna'], [/^(melanzane alla parmigiana|parmigiana( di melanzane)?)$/, 'Parmigiana di melanzane'], [/^risotto al(la)? parmigian[ao]$/, 'Risotto alla parmigiana']];
const ALTRO = /vegan|vegetal|light|senza|proteic|zucchin|pesce|salmone|tonno|lenticch|sugo per|condimento/; // varianti: la ricetta classica non vale
export function dish(it, ref) {
  const n = flat(it.nome).trim(); if (it.stato === 'crudo' || ALTRO.test(n)) return null; // grammi a crudo: è solo la pasta, non il piatto condito
  const d = DISH.find(([re]) => re.test(n)), x = d && ref.find(r => r.name === d[1]); if (!x) return null;
  const k = +x.kcal || 0, m = it.kcal100; return m > 0 && (k / m > 2 || k / m < 0.5) ? null : x;
}
export function match(it, ref) {
  const dx = dish(it, ref); if (dx) return dx;
  let name = it.nome; for (const [re, to] of SYN) if (re.test(name.trim())) { name = to; break; }
  const W = words(name).filter(w => !STATE.test(w)); if (!W.length || !ref.length) return null;
  const raw = it.stato === 'crudo', cooked = it.stato === 'cotto'; let best = null;
  for (const x of ref) {
    const X = x.w.filter(w => !STATE.test(w)); if (!X.length || !W.every(w => X.includes(w))) continue;
    if (X[0] !== W[0] && !W.includes(X[0])) continue; // "riso" non è "farina di riso"
    const xc = /cott|bollit|arrost|padella|forno/i.test(x.name), xr = /crud/i.test(x.name);
    if (cooked && xr) continue; if (raw && xc) continue;
    // il valore CREA deve somigliare a quello che il modello si aspetta: se è lontano è un altro alimento o un altro stato (crudo/cotto)
    const k = +x.kcal || 0, m = it.kcal100; if (m > 0 && k > 0 && Math.abs(k - m) > 25 && (k / m > 1.45 || k / m < 0.65)) continue;
    let s = 10 - (X.length - W.length) * 2; if (cooked && xc) s += 3; if (raw && xr) s += 3; if (m > 0) s -= Math.abs(k - m) / Math.max(40, m) * 4;
    if (!best || s > best.s) best = { s, x };
  }
  return best && best.s > 2 ? best.x : null;
}

// Parole del vocale capite male e corrette dal modello: valgono solo se quelle parole ci sono davvero nella trascrizione. Il cliente le vede e può smentirle
const flat = s => ` ${String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
// "il budget l'ho lasciato" / "il bagel l'ho lasciato" -> budget / bagel: resta solo la parte che cambia
const trim = (da, a) => {
  const D = da.split(' '), A = a.split(' '), eq = (x, y) => flat(x) === flat(y);
  while (D.length > 1 && A.length > 1 && eq(D[0], A[0])) { D.shift(); A.shift(); }
  while (D.length > 1 && A.length > 1 && eq(D[D.length - 1], A[A.length - 1])) { D.pop(); A.pop(); }
  return { da: D.join(' ').slice(0, 60), a: A.join(' ').slice(0, 60) };
};
export function fixes(j, heard) {
  const h = flat(heard), seen = new Set();
  return (Array.isArray(j && j.correzioni) ? j.correzioni : []).map(x => trim(str(x && x.sentito, 120), str(x && x.inteso, 120)))
    .filter(x => { const k = flat(x.da); if (!x.a || !k.trim() || k === flat(x.a) || !h.includes(k) || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
}

// ingredienti dello stesso piatto uno sotto l'altro; un piatto con un solo ingrediente non ha bisogno del titolo
function group(L) {
  const k = x => x.dish ? flat(x.dish) : '', n = {}, at = {}; L.forEach((x, i) => { const q = k(x); if (q) { n[q] = (n[q] || 0) + 1; if (at[q] == null) at[q] = i; } x._i = i; });
  L.forEach(x => { const q = k(x); x._o = q ? at[q] : x._i; if (q && n[q] < 2) delete x.dish; }); L.sort((a, b) => a._o - b._o || a._i - b._i).forEach(x => { delete x._o; delete x._i; });
}

// il modello ha scritto solo il nome del piatto ("carbonara 250 g"): lo si divide con la ricetta tipica, in proporzione al peso
function split(L) {
  return L.flatMap(a => {
    const n = flat(a && a.nome).trim(), g = num(a && a.g, 3000), r = n && g > 0 && !/^crud/.test(a.stato) && !ALTRO.test(n) && RICETTE.find(x => x.re.test(n)); if (!r) return [a];
    const p = flat(a.piatto).trim(); if (p && L.some(x => x !== a && flat(x && x.piatto).trim() === p)) return [a];
    return r.i.map(([nome, q]) => { const [kcal100, p100, c100, f100] = ING[nome]; return { piatto: str(a.nome, 60), nome, stato: 'crudo', g: q * g / r.g, kcal100, p100, c100, f100, da: a.da }; });
  });
}
const PR = /^(pasta|spaghett|penne|fusilli|rigatoni|linguine|farfalle|bucatini|tagliatelle|maccheroni|tonnarelli|trofie|riso)/;
// pasta e riso di una ricetta detta a voce: i grammi sono a crudo anche quando il modello scrive "cotto" (100 g di pasta cotta non sono una porzione)
const dry = (it, photos, heard) => { if (it.stato === 'cotto' && PR.test(flat(it.nome).trim()) && !/\bcott[aoei]\b/i.test(heard) && (it.kcal100 > 280 || (!photos && it.piatto && it.g >= 50 && it.g <= 130))) { it.stato = 'crudo'; if (!(it.kcal100 > 280)) Object.assign(it, { kcal100: 341, p100: 12, c100: 73, f100: 1.2 }); } return it; };

export function finish(j, ref, { heard = '', photos = 0 } = {}) {
  if (!j || !Array.isArray(j.alimenti)) return null;
  const items = split(j.alimenti.slice(0, 24)).map(a => {
    const it = dry({ nome: str(a.nome, 80), stato: /^crud/.test(a.stato) ? 'crudo' : /^cott/.test(a.stato) ? 'cotto' : 'pronto', g: num(a.g, 3000), kcal100: num(a.kcal100, 902), p100: num(a.p100, 100), c100: num(a.c100, 100), f100: num(a.f100, 100), piatto: str(a.piatto, 60), da: ['foto', 'voce', 'entrambe', 'dedotto'].includes(a.da) ? a.da : '' }, photos, heard);
    if (!it.nome || !(it.g > 0)) return null;
    const x = match(it, ref);
    let per = { kcal: it.kcal100, p: it.p100 || 0, c: it.c100 || 0, f: it.f100 || 0 }, src = 'ai';
    if (x) { per = { kcal: +x.kcal || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0 }; src = 'crea'; }
    else { const k = per.p * 4 + per.c * 4 + per.f * 9; if (per.kcal == null || (k > 20 && Math.abs(k - per.kcal) / k > 0.25 && !/vino|birra|spritz|amaro|liquor|cocktail|grappa|prosecco|alcol/i.test(it.nome))) per.kcal = Math.round(k); }
    const q = it.g / 100;
    return { name: it.nome, st: it.stato, g: Math.round(it.g), per100: { kcal: Math.round(per.kcal), p: r1(per.p), c: r1(per.c), f: r1(per.f) }, kcal: Math.round(per.kcal * q), p: r1(per.p * q), c: r1(per.c * q), f: r1(per.f * q), src, ...(x ? { ref: x.name, code: 'crea:' + x.code } : {}), ...(it.piatto && flat(it.piatto) !== flat(it.nome) ? { dish: it.piatto } : {}), da: it.da };
  }).filter(Boolean);
  // "riso con pollo e olio" con i grammi detti: è un elenco di alimenti, non una ricetta ipotizzata
  if (/\b(grammi|etto|etti)\b|\d+\s*(g|gr|ml)\b/i.test(heard)) [...new Set(items.map(x => x.dish).filter(Boolean))].forEach(k => { const L = items.filter(x => x.dish === k), W = words(k); if (L.every(x => words(x.name).some(w => W.includes(w)))) L.forEach(x => delete x.dish); });
  group(items);
  if (j.cibo === false || !items.length) return { ok: true, food: false, heard, doubts: str(j.dubbi, 300) };
  const tot = items.reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + x.p, c: t.c + x.c, f: t.f + x.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  ['p', 'c', 'f'].forEach(k => tot[k] = r1(tot[k]));
  // intervallo: da quanto è precisa la fonte, non da quanto si sente sicuro il modello. Grammi detti a voce = stretto, sola foto = largo.
  const said = /\d+\s*(g|gr|ml|kg)\b|\b(grammi|etto|etti)\b/i.test(heard);
  const conf = said ? 'alta' : heard && j.affidabilita !== 'bassa' ? 'media' : photos && j.affidabilita === 'alta' ? 'media' : j.affidabilita === 'alta' || j.affidabilita === 'media' ? 'media' : 'bassa';
  const w = { alta: 0.1, media: 0.25, bassa: 0.4 }[conf], tens = v => Math.round(v / 10) * 10;
  return { ok: true, food: true, title: str(j.titolo, 80) || items[0].name, items, tot, min: tens(tot.kcal * (1 - w)), max: tens(tot.kcal * (1 + w)), conf, doubts: str(j.dubbi, 300), ask: str(j.domanda, 200), heard };
}

export function askText({ n = 0, heard = '', voices = [], note = '', meal = '', plan = [] }) {
  const said = [voices.length > 1 ? `Vocali trascritti, nell'ordine in cui li ha registrati:\n${voices.map((v, i) => `${i + 1}) "${str(v, 3000)}"`).join('\n')}` : heard && `Vocale trascritto: "${str(heard, 3000)}"`, note && `Scritto dalla persona: "${str(note, 600)}"`].filter(Boolean).join('\n');
  const pl = (Array.isArray(plan) ? plan : []).slice(0, 20).map(x => `${str(x.name, 80)} ${str(x.qty, 40)}`.trim()).filter(Boolean).join('; ');
  return `${meal ? `Pasto: ${str(meal, 60)}\n` : ''}${n ? `Foto allegate: ${n}\n` : 'Nessuna foto: usa solo le parole.\n'}${said || 'Nessuna parola: usa solo la foto.'}${pl ? `\nPiano previsto per questo pasto (non è detto che l'abbia mangiato): ${pl}` : ''}`;
}

// Gemma 4 legge le foto dei pasti molto meglio di Llama 4 Scout (prova su piatti pesati, Nutrition5k); Scout resta di riserva
const VISION = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct'];

// images: base64 JPEG/PNG/WebP (max 6); heard: vocale trascritto; voices: i testi di più vocali, in ordine; note: testo scritto; plan: [{name, qty}] del pasto previsto
export async function estimate({ images = [], heard = '', voices = [], note = '', meal = '', plan = [] }, token) {
  const imgs = images.filter(x => typeof x === 'string' && x.length > 100 && x.length <= 2500000).slice(0, MAXI);
  voices = voices.map(v => str(v, 3000)).filter(Boolean).slice(0, MAXV); if (voices.length) heard = voices.join(' ');
  const said = heard || note;
  if (!imgs.length && !said) throw new Error('serve una foto o un vocale');
  const ask = askText({ n: imgs.length, heard, voices, note, meal, plan });
  const owner = token ? await isOwner(token).catch(() => false) : false;
  const once = async () => {
    if (imgs.length) return gemini({ system: SYS, json: true, maxTokens: 2600, temperature: 0.1, ownerFree: owner, ms: 60000, vision: VISION, parts: [{ text: ask }, ...imgs.map(x => ({ inline_data: { mime_type: /^data:image\/(png|webp)/.test(x) ? x.slice(5, x.indexOf(';')) : 'image/jpeg', data: x.replace(/^data:[^,]*,/, '') } }))] });
    const q = { system: SYS, messages: [{ role: 'user', content: ask }], json: true, maxTokens: 2600, science: false };
    return token ? aiComplete(token, { ...q, budget: 80000, noFree: true }) : appComplete({ ...q, ms: 60000 });
  };
  const refP = loadRef(token);
  let r = await once(), out = finish(parse(r.text), await refP, { heard: [heard, note].filter(Boolean).join(' '), photos: imgs.length });
  if (!out) { r = await once(); out = finish(parse(r.text), await refP, { heard: [heard, note].filter(Boolean).join(' '), photos: imgs.length }); } // JSON rotto: un secondo tentativo
  if (!out) throw new Error('stima non leggibile, riprova');
  return { ...out, heard, fix: fixes(parse(r.text), heard), model: r.model };
}
