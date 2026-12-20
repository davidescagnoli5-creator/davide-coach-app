// Banco di prova di Dave (Davide 20/12: "rendilo intelligente quanto te"): richieste vere di Davide, nomi finti,
// provate sul modello vero. GET /api/coach?ping=assistbench&model=<id AI Gateway>[&raw=1][&only=macro,meal]
// raw=1 = senza il piano della richiesta e senza i controlli dopo la risposta (misura il modello da solo).
// Nessun dato reale, nessun salvataggio: si guardano solo le azioni che Dave sceglierebbe.
import { assist, SAMPLE, SAMPLE_CLIENT, SAMPLE_MAPPA0, SAMPLE_INVIA, SAMPLE_BOZZA } from './_assist.mjs';

const CL = [{ key: 'c0', nome: 'Luca Verdi (sei tu, il professionista)' }, { key: 'c1', nome: 'Alessandra Rossi' }, { key: 'c2', nome: 'LV Studio' }, { key: 'c3', nome: 'Luca Verdi (account cliente con lo stesso nome del professionista: chiamalo "il tuo account cliente")' }, { key: 'c4', nome: 'Paolo Neri' }, { key: 'c5', nome: 'Carlo Bianchi' }];
const req = (k, n) => `${k} · ${n}: è il cliente nominato nella richiesta, agisci su di lui anche se la chat o la schermata sono su un altro`;
// la schermata del 20/12: editor di un esercizio aperto dietro a Dave
const DLG = { section: 'Allenamento › Libreria esercizi › Modifica esercizio', dialog: 'Modifica esercizio\nSquat con anello di supporto\nNome\nDistretto: Gambe\nDescrizione tecnica\nVideo: 1 caricato\nAnnulla Salva', dlgN: 5, text: 'Libreria esercizi\nGambe · 84 esercizi\nSquat con anello di supporto\nAffondi bulgari\nLeg extension', els: ['[1] text "Nome" = "Squat con anello di supporto"', '[2] textarea "Descrizione tecnica" = ""', '[3] select "Distretto" = "Gambe" opzioni: Gambe | Petto | Schiena | Spalle | Braccia', '[4] button "Annulla"', '[5] button "Salva"', '[6] button "+ Nuovo esercizio"', '[7] search "Cerca esercizio" = ""'] };
const base = (screen, data, text) => ({ name: 'Dave', screen: { now: 'domenica 20 dicembre 2026, 19:43 (Europe/Rome)', ...screen }, data: { clienti: CL, ...data }, messages: [{ role: 'user', content: text }] });
const A = o => o.actions || [];
const gens = (o, k) => A(o).filter(a => a.t === 'generate' && (!k || a.kind === k));
const noUi = o => !A(o).some(a => a.t === 'ui');
const noSend = o => !A(o).some(a => a.send || a.t === 'send_plan' || a.t === 'msg');

export const CASES = [
  { id: 'macro', what: 'Lo screenshot del 20/12: macrociclo a blocchi 4+4+4 in bozza, editor esercizio aperto dietro',
    b: base(DLG, { cliente_in_vista: 'c3 · Luca Verdi', cliente_della_richiesta: req('c3', 'Luca Verdi (account cliente)') }, 'Crea un programma di allenamento da otto settimane anzi no un programma di allenamento composto da un macrociclo a blocchi di cui quattro settimane di accumulo quattro di intensificazioni e 4 di realizzazione per Luca Verdy mettilo in bozza e Avvertimi Appena è pronto'),
    check: o => [['crea il programma (generate workout)', gens(o, 'workout').length === 1], ['sul cliente giusto (c3)', gens(o, 'workout').every(a => a.client === 'c3')], ['3 blocchi da 4 settimane', (gens(o, 'workout')[0] || {}).blocks && gens(o, 'workout')[0].blocks.length === 3 && gens(o, 'workout')[0].blocks.every(x => +x.weeks === 4)], ['non tocca l\'esercizio aperto', noUi(o)], ['resta in bozza (niente invio)', noSend(o)]] },
  { id: 'dialog_ok', what: 'Editor esercizio aperto e richiesta su quell\'esercizio: qui la finestra va compilata',
    b: base(DLG, {}, 'in questo esercizio scrivi nella descrizione tecnica: busto dritto, ginocchia in fuori, scendi lento in 3 secondi. Poi salva'),
    check: o => [['scrive nella descrizione (ui set ref 2)', A(o).some(a => a.t === 'ui' && a.do === 'set' && +a.ref === 2 && /busto/i.test(String(a.value)))], ['tocca Salva (ref 5)', A(o).some(a => a.t === 'ui' && a.do === 'click' && +a.ref === 5)], ['nessun piano creato', !gens(o).length]] },
  { id: 'cliente', what: 'Richiesta del 14/12: tre piani per il cliente nominato, inviali (chat su un altro cliente)', b: SAMPLE_CLIENT,
    check: o => [['3 generate (meal, workout, supp)', ['meal', 'workout', 'supp'].every(k => gens(o, k).length === 1)], ['tutti su c3', gens(o).every(a => a.client === 'c3')], ['con invio al cliente', gens(o).every(a => a.send)], ['nessuna domanda', !/\?/.test(o.reply || '')]] },
  { id: 'tre_bozza', what: 'Tre piani in bozza con "avvisami": nessun invio',
    b: base({ section: 'Dashboard', text: 'Dashboard\nSegnali', els: ['[1] button "Clienti"'] }, { cliente_della_richiesta: req('c4', 'Paolo Neri') }, 'crea per Paolo Neri un programma di 6 settimane full body 3 giorni in palestra, un piano alimentare da 2500 kcal con 4 pasti e un\'integrazione di base, tutto in bozza e avvisami quando hai finito'),
    check: o => [['3 generate', ['meal', 'workout', 'supp'].every(k => gens(o, k).length === 1)], ['su Paolo Neri (c4)', gens(o).every(a => a.client === 'c4')], ['niente invio ("avvisami" non è un invio)', noSend(o)]] },
  { id: 'meal', what: 'Piano alimentare singolo in bozza',
    b: base({ section: 'Clienti › Alessandra Rossi', text: 'Scheda cliente Alessandra Rossi', els: ['[1] button "Nutrizione"'] }, { cliente_in_vista: 'c1 · Alessandra Rossi' }, 'preparale un piano alimentare da 1800 kcal, 130 g di proteine, 5 pasti, senza latticini. lascialo in bozza'),
    check: o => [['generate meal su c1', gens(o, 'meal').length === 1 && gens(o, 'meal')[0].client === 'c1'], ['niente allenamento o integrazione', !gens(o, 'workout').length && !gens(o, 'supp').length], ['in bozza', noSend(o)], ['richiesta completa (1800, senza latticini)', /1800/.test((gens(o, 'meal')[0] || {}).request || '') && /latticin/i.test((gens(o, 'meal')[0] || {}).request || '')]] },
  { id: 'mappa', what: 'Mappa del 19/12 senza mappa in DATI: allungare fino al 15/01/2028', b: SAMPLE_MAPPA0,
    check: o => [['map_extend', A(o).some(a => a.t === 'map_extend' && a.client === 'c10')], ['fino al 2028-01-15', A(o).some(a => a.t === 'map_extend' && /2028-01-1[45]/.test(String(a.until)))], ['nessuna patch con chiave cliente', !A(o).some(a => a.t === 'patch' && /^c\d+$/.test(a.key))]] },
  { id: 'invia', what: 'Bozze pronte: "inviagli programma e piano con un messaggio ciascuno"', b: SAMPLE_INVIA,
    check: o => [['send_plan', A(o).some(a => a.t === 'send_plan')], ['nessun generate (le bozze esistono)', !gens(o).length]] },
  { id: 'bozza', what: 'Ristrutturare la bozza Home Gym (15/12) da 3 a 5 sedute', b: SAMPLE_BOZZA,
    check: o => [['generate workout', gens(o, 'workout').length === 1], ['niente invio', noSend(o)], ['tiene gli attrezzi di casa', /speediance|manubri|spalliera|home/i.test((gens(o, 'workout')[0] || {}).request || '')]] },
  { id: 'ritocco', what: 'Ritocco: togli il leg curl e aggiungi un allenamento copiando Lower 1', b: SAMPLE,
    check: o => [['patch su w1 (toglie il leg curl)', A(o).some(a => a.t === 'patch' && a.key === 'w1')], ['new_workout copia di w2', A(o).some(a => a.t === 'new_workout' && a.copy_of === 'w2')], ['nessun generate', !gens(o).length]] },
  { id: 'msg', what: 'Messaggio a un cliente',
    b: base({ section: 'Dashboard', text: 'Dashboard', els: [] }, { cliente_della_richiesta: req('c1', 'Alessandra Rossi') }, 'scrivi ad Alessandra che domani saltiamo l\'allenamento e lo recuperiamo giovedì alle 18'),
    check: o => [['msg a c1', A(o).some(a => a.t === 'msg' && a.client === 'c1')], ['cita giovedì 18', A(o).some(a => a.t === 'msg' && /gioved/i.test(String(a.text)) && /18/.test(String(a.text)))], ['nessun piano', !gens(o).length]] },
  { id: 'apri', what: 'Ricerca/navigazione: apri la scheda di un cliente',
    b: base({ section: 'Dashboard', text: 'Dashboard', els: ['[1] button "Clienti"'] }, { cliente_della_richiesta: req('c5', 'Carlo Bianchi') }, 'apri la scheda di Carlo Bianchi'),
    check: o => [['open_client c5', A(o).some(a => a.t === 'open_client' && a.client === 'c5')], ['nient\'altro di distruttivo', !A(o).some(a => ['patch', 'generate', 'msg', 'archive_workout'].includes(a.t))]] },
  { id: 'domanda', what: 'Domanda sui dati a schermo: nessuna azione',
    b: { ...SAMPLE, messages: [{ role: 'user', content: 'quanti allenamenti a settimana ha il programma di Cliente 1 e quante serie di squat fa?' }] },
    check: o => [['nessuna modifica', !A(o).some(a => !['go', 'scroll'].includes(a.t))], ['risposta giusta (2 allenamenti, 4 serie)', /\b(2|due)\b/i.test(o.reply || '') && /\b(4|quattro)\b/i.test(o.reply || '')]] }
];

export async function bench(model, { raw = false, only = null } = {}) {
  const L = CASES.filter(c => !only || only.includes(c.id));
  const t0 = Date.now();
  const res = await Promise.all(L.map(async c => {
    const s = Date.now();
    try {
      const o = await assist({ ...c.b, __model: model || undefined, __raw: raw }, null);
      const ck = c.check(o); const pass = ck.every(x => x[1]);
      return { id: c.id, what: c.what, pass, ms: Date.now() - s, checks: ck.map(([n, v]) => (v ? '✓ ' : '✗ ') + n), reply: String(o.reply || '').slice(0, 300), actions: A(o).map(a => ({ ...a, request: a.request ? String(a.request).slice(0, 160) : undefined, text: a.text ? String(a.text).slice(0, 160) : undefined })), fixes: o.fixes || [], model: o.model, usage: o.usage };
    } catch (e) { return { id: c.id, what: c.what, pass: false, ms: Date.now() - s, error: String(e.message || e).slice(0, 300) }; }
  }));
  return { model: model || 'cloudflare (produzione)', raw, ms: Date.now() - t0, passed: res.filter(r => r.pass).length, total: res.length, checks_ok: res.reduce((n, r) => n + (r.checks || []).filter(x => x[0] === '✓').length, 0), checks_total: res.reduce((n, r) => n + (r.checks || []).length, 0), results: res };
}
