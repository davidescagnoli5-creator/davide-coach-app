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

export const SYS = `Sei un nutrizionista italiano esperto nello stimare i pasti. Ricevi le foto di un pasto, le parole della persona che l'ha mangiato, o entrambe le cose. Ricava cosa ha mangiato e quanto, il più vicino possibile alla realtà.

Parole della persona:
- Sono spesso una trascrizione automatica, che scambia parole dal suono simile. Per prima cosa ricontrollale una per una: una parola che in quella frase non ha senso, o che in un pasto non c'entra niente, è quasi sempre un alimento capito male. Cerca l'alimento che SUONA simile, quello che cambia meno lettere possibile ("tavolo nero" è cavolo nero, "squadrone" è squacquerone), e che torna con quello che si vede nella foto, con il resto della frase e con il piano previsto ("petto di polo" è pollo, "gallette di viso" è riso, "il budget l'ho lasciato" con un bagel nel piatto è "il bagel l'ho lasciato").
- Poi ragiona sempre sulla frase corretta: se la parola capita male era un alimento lasciato, tolto o mangiato a metà, applicalo a quell'alimento. Scrivi ogni parola sostituita in "correzioni".
- Correggi solo le parole sbagliate. Un alimento vero che nella foto non si vede (la birra, il dolce, il pane già finito) è giusto così: contalo e non cambiarlo in un altro. Se una parola non torna e nessun alimento simile la spiega, non inventare: lasciala stare e chiedila in "domanda".
- Quello che la persona ha scritto a mano vale più del vocale: se smentisce una parola, segui lo scritto.
- Valgono più della foto: se dice i grammi, usa quei grammi. Se dice cosa ha lasciato, tolto o diviso con altri, sottrailo.
- Con foto e parole insieme: prima stima quanto c'è nel piatto, poi applica quello che dice ("ne ho mangiate metà" = metà della quantità che si vede, non mezza porzione standard; "l'ho lasciato" = toglilo dall'elenco). Quello che si vede e di cui non parla, contalo come mangiato.
- Se si corregge mentre parla ("anzi no, erano due"), vale l'ultima versione.
- Conta solo quello che ha mangiato lei in questo pasto, non quello che racconta di altri, di ieri o di cosa vorrebbe mangiare.
- Quantità dette a voce per pasta, riso, cereali e legumi secchi: sono a crudo, salvo che dica "cotta" o "già cotta". Carne e pesce con i grammi: a crudo, salvo che dica cotti.
- Misure di casa: cucchiaio d'olio 10 g, filo d'olio 5 g, cucchiaino 5 g, cucchiaio di parmigiano 8 g, un piatto normale di pasta o riso 80 g a crudo, abbondante 110 g (un piatto di pasta già condita, tipo carbonara o ragù, pesa 300 g, abbondante 400 g), fetta di pane 40 g, panino 80 g, uovo 55 g, tazza di latte 200 g, bicchiere di vino 125 g, yogurt vasetto 125 g (greco 150-170 g), manciata di frutta secca 25 g, mela o arancia 180 g, banana 120 g, cotoletta o fettina 120 g, pizza tonda intera 330 g, cornetto 60 g (farcito 80 g), cappuccino 150 g, porzione di dolce al ristorante 120 g. Se divide una porzione in due conta metà.

Foto:
- Elenca solo gli alimenti che si vedono davvero. Più foto sono dello stesso pasto da angoli diversi: non contare due volte.
- Stima i grammi per come l'alimento appare nel piatto (pasta, riso e carne nella foto sono cotti). Usa come scala piatto (circa 26 cm), posate, mani, bicchieri e pensa allo spessore. Un velo di verdura a foglia pesa 20-50 g, un pugno di riso cotto 120-150 g, un petto di pollo grande come un palmo 120 g.
- Piatti piccoli o porzioni piccole hanno poche calorie: non arrotondare verso l'alto per abitudine.
- Olio e condimenti: aggiungili solo se si vedono (superficie lucida, salsa) o se la ricetta li richiede sempre, con una quantità prudente, e segnalali nei dubbi.

Piano previsto (se c'è): serve solo se la persona ci si riferisce ("come da piano ma metà riso") o per distinguere due alimenti simili. Non dare per mangiato quello che non dice e non si vede.

Rispondi SOLO con JSON:
{"correzioni":[{"sentito":"parola o parole come scritte nella trascrizione","inteso":"parola giusta"}],"cibo":true,"titolo":"nome breve del pasto","alimenti":[{"nome":"alimento in italiano, semplice, senza marca se non detta","stato":"crudo|cotto|pronto","g":0,"kcal100":0,"p100":0,"c100":0,"f100":0,"da":"foto|voce|entrambe|dedotto"}],"affidabilita":"alta|media|bassa","dubbi":"una frase: cosa non è sicuro","domanda":"una sola domanda breve che renderebbe la stima più precisa, vuota se non serve"}
correzioni = vuoto se non c'era niente da correggere. g = grammi mangiati, nello stato indicato. kcal100, p100, c100, f100 = valori per 100 g in quello stesso stato (kcal, proteine, carboidrati, grassi). Scomponi i piatti composti negli ingredienti principali (massimo 12). Per piatti pronti noti (pizza margherita, lasagne, cornetto) una voce sola.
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
  [/^riso( bianco)?$/i, 'Riso, brillato'], [/^(petto di pollo|pollo|pollo alla (piastra|griglia))$/i, 'Pollo, petto'], [/parmigiano/i, 'Parmigiano reggiano']];
export function match(it, ref) {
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

export function finish(j, ref, { heard = '', photos = 0 } = {}) {
  if (!j || !Array.isArray(j.alimenti)) return null;
  const items = j.alimenti.slice(0, 14).map(a => {
    const it = { nome: str(a.nome, 80), stato: /^crud/.test(a.stato) ? 'crudo' : /^cott/.test(a.stato) ? 'cotto' : 'pronto', g: num(a.g, 3000), kcal100: num(a.kcal100, 902), p100: num(a.p100, 100), c100: num(a.c100, 100), f100: num(a.f100, 100), da: ['foto', 'voce', 'entrambe', 'dedotto'].includes(a.da) ? a.da : '' };
    if (!it.nome || !(it.g > 0)) return null;
    const x = match(it, ref);
    let per = { kcal: it.kcal100, p: it.p100 || 0, c: it.c100 || 0, f: it.f100 || 0 }, src = 'ai';
    if (x) { per = { kcal: +x.kcal || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0 }; src = 'crea'; }
    else { const k = per.p * 4 + per.c * 4 + per.f * 9; if (per.kcal == null || (k > 20 && Math.abs(k - per.kcal) / k > 0.25 && !/vino|birra|spritz|amaro|liquor|cocktail|grappa|prosecco|alcol/i.test(it.nome))) per.kcal = Math.round(k); }
    const q = it.g / 100;
    return { name: it.nome, st: it.stato, g: Math.round(it.g), per100: { kcal: Math.round(per.kcal), p: r1(per.p), c: r1(per.c), f: r1(per.f) }, kcal: Math.round(per.kcal * q), p: r1(per.p * q), c: r1(per.c * q), f: r1(per.f * q), src, ...(x ? { ref: x.name, code: 'crea:' + x.code } : {}), da: it.da };
  }).filter(Boolean);
  if (j.cibo === false || !items.length) return { ok: true, food: false, heard, doubts: str(j.dubbi, 300) };
  const tot = items.reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + x.p, c: t.c + x.c, f: t.f + x.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  ['p', 'c', 'f'].forEach(k => tot[k] = r1(tot[k]));
  // intervallo: da quanto è precisa la fonte, non da quanto si sente sicuro il modello. Grammi detti a voce = stretto, sola foto = largo.
  const said = /\d+\s*(g|gr|ml|kg)\b|\b(grammi|etto|etti)\b/i.test(heard);
  const conf = said ? 'alta' : heard && j.affidabilita !== 'bassa' ? 'media' : photos && j.affidabilita === 'alta' ? 'media' : j.affidabilita === 'alta' || j.affidabilita === 'media' ? 'media' : 'bassa';
  const w = { alta: 0.1, media: 0.25, bassa: 0.4 }[conf], tens = v => Math.round(v / 10) * 10;
  return { ok: true, food: true, title: str(j.titolo, 80) || items[0].name, items, tot, min: tens(tot.kcal * (1 - w)), max: tens(tot.kcal * (1 + w)), conf, doubts: str(j.dubbi, 300), ask: str(j.domanda, 200), heard };
}

export function askText({ n = 0, heard = '', note = '', meal = '', plan = [] }) {
  const said = [heard && `Vocale trascritto: "${str(heard, 3000)}"`, note && `Scritto dalla persona: "${str(note, 600)}"`].filter(Boolean).join('\n');
  const pl = (Array.isArray(plan) ? plan : []).slice(0, 20).map(x => `${str(x.name, 80)} ${str(x.qty, 40)}`.trim()).filter(Boolean).join('; ');
  return `${meal ? `Pasto: ${str(meal, 60)}\n` : ''}${n ? `Foto allegate: ${n}\n` : 'Nessuna foto: usa solo le parole.\n'}${said || 'Nessuna parola: usa solo la foto.'}${pl ? `\nPiano previsto per questo pasto (non è detto che l'abbia mangiato): ${pl}` : ''}`;
}

// Gemma 4 legge le foto dei pasti molto meglio di Llama 4 Scout (prova su piatti pesati, Nutrition5k); Scout resta di riserva
const VISION = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct'];

// images: base64 JPEG/PNG/WebP (max 4); heard: vocale trascritto; note: testo scritto; plan: [{name, qty}] del pasto previsto
export async function estimate({ images = [], heard = '', note = '', meal = '', plan = [] }, token) {
  const imgs = images.filter(x => typeof x === 'string' && x.length > 100 && x.length <= 2500000).slice(0, 4);
  const said = heard || note;
  if (!imgs.length && !said) throw new Error('serve una foto o un vocale');
  const ask = askText({ n: imgs.length, heard, note, meal, plan });
  const owner = token ? await isOwner(token).catch(() => false) : false;
  const once = async () => {
    if (imgs.length) return gemini({ system: SYS, json: true, maxTokens: 1800, temperature: 0.1, ownerFree: owner, ms: 60000, vision: VISION, parts: [{ text: ask }, ...imgs.map(x => ({ inline_data: { mime_type: /^data:image\/(png|webp)/.test(x) ? x.slice(5, x.indexOf(';')) : 'image/jpeg', data: x.replace(/^data:[^,]*,/, '') } }))] });
    const q = { system: SYS, messages: [{ role: 'user', content: ask }], json: true, maxTokens: 1800, science: false };
    return token ? aiComplete(token, { ...q, budget: 80000, noFree: true }) : appComplete({ ...q, ms: 60000 });
  };
  const refP = loadRef(token);
  let r = await once(), out = finish(parse(r.text), await refP, { heard: [heard, note].filter(Boolean).join(' '), photos: imgs.length });
  if (!out) { r = await once(); out = finish(parse(r.text), await refP, { heard: [heard, note].filter(Boolean).join(' '), photos: imgs.length }); } // JSON rotto: un secondo tentativo
  if (!out) throw new Error('stima non leggibile, riprova');
  return { ...out, heard, fix: fixes(parse(r.text), heard), model: r.model };
}
