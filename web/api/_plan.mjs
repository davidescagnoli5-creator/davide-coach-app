// Piano della richiesta (Davide 20/12: "Dave è estremamente stupido"): prima di chiamare il modello l'app capisce da sola
// cosa vuole il professionista. Il 20/12 alle 18:41 la richiesta "crea un macrociclo a blocchi 4+4+4 per Davide Scagnoli,
// mettilo in bozza e avvertimi" è finita su un modello gratuito casuale che, con l'editor di un esercizio aperto dietro,
// ha scritto la descrizione dell'esercizio e toccato Salva. Qui:
// - intento (creare un programma/piano, che tipo, per chi), blocchi del macrociclo, bozza, "avvisami";
// - se la richiesta non parla della finestra aperta, la finestra va ignorata (niente tocchi né campi scritti lì);
// - dopo la risposta del modello: azioni fuori contesto tolte, l'azione giusta aggiunta se manca.
// Funzioni pure, provate in node da tools/screens/assist-piano.js.

export const nrm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NUM = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16 };
const numOf = w => /^\d{1,2}$/.test(w) ? +w : NUM[w] || 0;
// fasi riconosciute (stessi nomi del metodo di Davide: Blocco di Accumulo / Intensificazione / Realizzazione)
const PH = [
  ['acc', /^accumul/, 'Blocco di Accumulo'],
  ['int', /^intensific/, 'Blocco di Intensificazione'],
  ['real', /^(realizzazion|picco|peaking)/, 'Blocco di Realizzazione'],
  ['del', /^(scaric|deload)/, 'Scarico'],
  ['taper', /^taper/, 'Tapering'],
  ['trans', /^transizion/, 'Transizione'],
  ['ipe', /^ipertrofi/, 'Ipertrofia'],
  ['for', /^forza/, 'Forza'],
  ['pot', /^potenz/, 'Potenza'],
  ['base', /^(adattament|condizionament)/, 'Adattamento anatomico']
];
const phaseOf = w => { for (const [k, rx, name] of PH) if (rx.test(w)) return { phase: k, name }; return null; };

// "4 settimane di accumulo, quattro di intensificazioni e 4 di realizzazione" → 3 blocchi da 4 settimane.
// Anche "accumulo di 4 settimane" e "accumulo (4 sett.)". Restituisce [] se non ci sono almeno 2 blocchi con le settimane
// (o 1 blocco dentro una richiesta che parla di macrociclo/blocchi).
export function parseBlocks(text) {
  const W = nrm(text).split(/[^a-z0-9]+/).filter(Boolean); const out = []; const used = new Set();
  for (let i = 0; i < W.length; i++) {
    const n = numOf(W[i]); if (!n || n > 16) continue;
    // numero → (settimane)? (di|del|della)? fase  — al massimo 3 parole in mezzo
    for (let j = i + 1; j <= Math.min(W.length - 1, i + 4); j++) {
      const p = phaseOf(W[j]); if (p && !used.has(j)) { const mid = W.slice(i + 1, j); if (mid.every(x => /^(settiman\w*|sett|week|weeks|di|del|della|dello|d|in|a)$/.test(x))) { out.push({ ...p, weeks: n, at: j }); used.add(j); i = j; } break; }
      if (numOf(W[j])) break;
    }
  }
  for (let j = 0; j < W.length; j++) { // fase → (di)? numero settimane
    if (used.has(j)) continue; const p = phaseOf(W[j]); if (!p) continue;
    for (let k = j + 1; k <= Math.min(W.length - 2, j + 3); k++) { const n = numOf(W[k]); if (n && /^(settiman|sett|week)/.test(W[k + 1] || '')) { out.push({ ...p, weeks: n, at: j }); used.add(j); break; } }
  }
  out.sort((a, b) => a.at - b.at);
  const macro = /\b(macrocicl\w*|blocch\w*|mesocicl\w*|periodizzazion\w*)\b/.test(nrm(text));
  if (out.length < 2 && !(out.length === 1 && macro)) return [];
  return out.slice(0, 8).map(({ phase, name, weeks }) => ({ name, weeks, phase }));
}

// solo imperativo/infinito (+ mi/gli/le/lo…): "come sono impostati", "ho creato" non sono ordini di creare
const STRONG = /\b(crea|genera|prepara|imposta|costruisci|progetta|elabora|struttura)(mi|gli|le|lo|la|li|ne|re|rgli|rle|rlo|telo|melo|glielo)?\b|\bcostruire\b/;
const WEAK = /\b(fammi|fai(mi)?|realizza(mi)?|mi serve|voglio|vorrei|nuov[oa])\b/;
const VIEW = /\b(mostra\w*|fammi vedere|fai vedere|apri\w*|vai|dove|leggi|riassum\w*|spiega\w*|controlla\w*|guarda\w*)\b/;
const QUESTION = /\?\s*$|^\s*(come|cosa|che cosa|quanto|quanti|quante|quando|perche|dove|chi|quale|quali|hai|ce|c e)\b/;
const KINDS = [
  ['workout', /\b(programm\w* (di )?allenament\w*|allenament\w*|schede?|macrocicl\w*|mesocicl\w*|microcicl\w*|split|full ?body|workout|periodizzazion\w*|calisthenics)\b/],
  ['meal', /\b(piano alimentar\w*|piani alimentar\w*|dieta|alimentazion\w*|nutrizion\w*|kcal|calori\w*|pasti|reverse diet|refeed)\b/],
  ['supp', /\b(integrazion\w*|integrator\w*|protocollo)\b/]
];
// la richiesta parla della schermata o della finestra aperta? ("qui", "questo esercizio", "compila", "salva"…)
const SCREEN = /\b(qui|qua|quest[oaie]|sopra|sotto|schermata|finestra|campo|campi|aperto|aperta|compila\w*|salva\w*|descrizione|scrivi (qui|nel|nella|sul)|questo esercizio|in vista|che vedi|che sto guardando|pagina)\b/;
// "avvisami/avvertimi/fammi sapere quando è pronto": avviso al professionista, NON invio al cliente
export const SELF_NOTIFY = /\b(avvis(ami|armi)|avverti(mi|rmi)|fammi sapere|dimmi quando|notificami|appena (e |è )?pront\w*|quando (hai finito|e pronto|è pronto|sara pronto|sarà pronto))\b/gi;
export const stripSelf = s => String(s || '').replace(SELF_NOTIFY, ' ');

export function intent(text, opt = {}) {
  const raw = String(text || ''); const t = nrm(stripSelf(raw));
  const kinds = KINDS.filter(([, rx]) => rx.test(t)).map(([k]) => k);
  // "programma … da otto settimane" senza altre parole: è allenamento
  if (!kinds.length && /\bprogramm\w*\b/.test(t)) kinds.push('workout');
  const blocks = parseBlocks(raw);
  if (blocks.length && !kinds.includes('workout')) kinds.unshift('workout');
  // un "programma di allenamento" con dentro "massa/definizione" resta allenamento: il piano alimentare solo se nominato
  const mealNamed = /\b(piano alimentar\w*|piani alimentar\w*|dieta|alimentazion\w*|nutrizion\w*|kcal|calori\w*|pasti|reverse diet|refeed)\b/.test(t);
  const k2 = kinds.filter(k => k !== 'meal' || mealNamed || !kinds.includes('workout'));
  const create = (STRONG.test(t) || (WEAK.test(t) && !VIEW.test(t))) && !QUESTION.test(t) && k2.length > 0 && !/\b(modific\w*|cambi\w*|togli\w*|sostitu\w*|sposta\w*|rinomin\w*)\b/.test(t);
  const screen = SCREEN.test(nrm(raw)) || (opt.dialog && overlap(raw, opt.dialog));
  return { create, kinds: create ? [...new Set(k2)] : [], blocks: create ? blocks : [], draft: /\bbozz\w*\b/.test(t) || /\b(senza|non|niente)\b[^.]{0,40}\b(invi\w*|assegn\w*|mand\w*)/.test(t), notify: new RegExp(SELF_NOTIFY.source, 'i').test(raw), screen: !!screen };
}
// parole significative del titolo della finestra presenti nella richiesta (es. finestra "Squat con anello" e richiesta "nello squat…")
function overlap(text, dialog) {
  const head = nrm(String(dialog).split('\n').slice(0, 2).join(' ')).split(/[^a-z0-9]+/).filter(w => w.length >= 5 && !/^(modifica|esercizio|allenamento|salva|annulla|chiudi|nuovo|nuova)$/.test(w));
  const W = new Set(nrm(text).split(/[^a-z0-9]+/));
  return head.some(w => W.has(w));
}

const keyOf = s => { const m = String(s || '').match(/^(c\d+)\b/); return m ? m[1] : ''; };
export const KN = { workout: 'programma di allenamento', meal: 'piano alimentare', supp: 'protocollo di integrazione' };
const KNA = { workout: 'il programma di allenamento', meal: 'il piano alimentare', supp: "l'integrazione" };
// testo per il modello: cosa ha capito l'app, prima della richiesta
export function planText(P, data) {
  if (!P.create && P.screen) return '';
  const who = (data && (data.cliente_della_richiesta || data.cliente_in_vista)) || '';
  const L = [];
  if (P.create) {
    L.push(`INTENTO: CREARE da zero ${P.kinds.map(k => KN[k]).join(' + ')}${who ? ' per ' + String(who).split(':')[0] : ''}. Strumento giusto: una azione "generate" per ogni tipo (kind ${P.kinds.join(', ')}).`);
    if (P.blocks.length) L.push(`MACROCICLO A BLOCCHI chiesto: ${P.blocks.map((b, i) => `${i + 1}) ${b.name} ${b.weeks} settimane`).join(', ')} (${P.blocks.reduce((s, b) => s + b.weeks, 0)} settimane in tutto). Nell'azione generate del workout metti "blocks" esattamente così: ${JSON.stringify(P.blocks)}. L'app crea un mesociclo per blocco, uno dopo l'altro, con le date in fila.`);
    L.push(P.draft ? 'BOZZA chiesta: niente "send", niente send_plan, niente msg.' : 'Nessun invio chiesto: generate SENZA "send" (resta in Bozze).');
    if (P.notify) L.push('"Avvisami/avvertimi quando è pronto" = avviso a TE (il professionista) quando hai finito: lo fa l\'app da sola. NON è un invio al cliente.');
  }
  if (!P.screen) L.push('La richiesta NON riguarda la finestra o i campi aperti sullo schermo: ignorali, nessuna azione "ui" (né tocchi né campi scritti, niente Salva).');
  return L.length ? 'PIANO DELLA RICHIESTA (calcolato dall\'app, seguilo):\n- ' + L.join('\n- ') : '';
}

// Dopo la risposta del modello: niente azioni fuori contesto, l'azione giusta se manca.
// P = intent(), data = DATI inviati, nDlg = quanti ELEMENTI erano della finestra aperta (i primi della lista)
export function enforce(out, P, data, req, nDlg = 0) {
  const fixes = []; let acts = Array.isArray(out.actions) ? out.actions.slice() : [];
  if (!P.screen) {
    const n0 = acts.length;
    // fuori contesto: scrivere nei campi o toccare pulsanti della finestra aperta (o qualsiasi "Salva/Elimina") quando la richiesta parla d'altro
    acts = acts.filter(a => !(a.t === 'ui' && (a.do === 'set' || +a.ref <= nDlg || /salv|elimin|cancell|rimuov|conferm|applic|archiv/i.test(String(a.label || '')))));
    if (acts.length < n0) fixes.push(`tolte ${n0 - acts.length} azioni sulla finestra aperta (la richiesta parlava d'altro)`);
  }
  if (P.create) {
    const cli = keyOf(data && data.cliente_della_richiesta) || keyOf(data && data.cliente_in_vista);
    // "inviagli…" con le bozze già pronte: il modello ha scelto send_plan, non si rigenera niente
    const sending = acts.some(a => a.t === 'send_plan');
    for (const k of P.kinds) {
      if (sending && !acts.some(a => a.t === 'generate' && a.kind === k)) continue;
      let g = acts.find(a => a.t === 'generate' && a.kind === k);
      if (!g && cli) { g = { t: 'generate', client: cli, kind: k, request: String(req || '').slice(0, 3500), label: 'Creo ' + KN[k] }; acts.push(g); fixes.push('aggiunta l\'azione che crea ' + KN[k]); }
      if (g && k === 'workout' && P.blocks.length && !(Array.isArray(g.blocks) && g.blocks.length >= 2)) { g.blocks = P.blocks; fixes.push('blocchi del macrociclo: ' + P.blocks.map(b => b.name + ' ' + b.weeks).join(', ')); }
      if (g && P.draft) delete g.send;
    }
    // per creare un programma intero non servono new_workout vuoti o patch su chiavi inventate
    const n1 = acts.length; acts = acts.filter(a => !(a.t === 'new_workout' && P.kinds.includes('workout') && acts.some(b => b.t === 'generate' && b.kind === 'workout')));
    if (acts.length < n1) fixes.push('tolti allenamenti vuoti: crea tutto il generatore');
    if (P.draft) acts = acts.filter(a => a.t !== 'send_plan' && a.t !== 'msg');
  }
  if (P.notify) acts.forEach(a => { if (a.t === 'generate') a.notify = true; });
  // blocchi solo se chiesti (macrociclo a blocchi) e solo per l'allenamento: il modello a volte inventa "Mesociclo 1/2" o fasi per la dieta
  acts.forEach(a => { if (a.t === 'generate' && a.blocks && (a.kind !== 'workout' || !(P.blocks && P.blocks.length))) delete a.blocks; });
  // "crea … e inviaglielo": il piano va al cliente anche se il modello mette send:false
  if (P.send) acts.forEach(a => { if (a.t === 'generate' && !a.send) { a.send = true; fixes.push('invio al cliente come chiesto'); } });
  const changed = fixes.length > 0;
  let reply = out.reply;
  if (changed && P.create && !acts.some(a => a.t === 'generate' && /^ho (creato|preparato)/i.test(reply || ''))) {
    const g = acts.filter(a => a.t === 'generate');
    if (g.length) reply = `Creo ${g.map(a => KNA[a.kind] + (a.blocks && a.blocks.length ? ` (macrociclo: ${a.blocks.map(b => b.name.replace(/^Blocco di /, '') + ' ' + b.weeks + ' sett.').join(', ')})` : '')).join(' e ')}${P.draft || !g.some(a => a.send) ? ' in Bozze' : ''}. Ti avviso qui appena è pronto.`;
  }
  // i piani di "generate" si creano DOPO la risposta: niente "Ho ottimizzato/creato" al passato prima che esistano
  if (acts.some(a => a.t === 'generate') && typeof reply === 'string') reply = reply.replace(/\b([Hh])o (\w+)ato\b/g, (m, h, v) => (h === 'H' ? 'S' : 's') + 'to ' + v + 'ando');
  return { ...out, reply, actions: acts.slice(0, 12), more: acts.length ? out.more : false, fixes };
}
