// Coach AI con il metodo di Davide (Claude via Vercel AI Gateway).
// mode "reply": legge la conversazione cliente-coach (vocali già trascritti) e propone una risposta al coach.
// mode "chat": risponde direttamente al cliente nella sezione Coach AI.
import { generateText } from 'ai';
import { INSTALL_GUIDE } from './_installa.mjs';
import { SB, hdr, tokenOf, userOf, body, aiAllowed, coachAiOk, planOk, isOwner, NO_PLAN, NO_AI, NO_AI_ME } from './_sb.mjs';
import { gemini, hasGemini, hasCF, cfError, keyInfo } from './_gemini.mjs';
import { aiText, coachAi } from './_ai.mjs';
import { assist, looks, SAMPLE, SAMPLE_CLIENT, SAMPLE_BOZZA, SAMPLE_INVIA, SAMPLE_MAPPA, SAMPLE_MAPPA0 } from './_assist.mjs';
import { aiComplete, aiGate, appComplete } from './_byok.mjs';
import { withScience, validateScienceText, wantsSources } from './_science.mjs';
import live, { cors, ping as livePing } from './_live.mjs';
import { davideVideoGuide, appendRequestedVideos } from './_videoclienti.mjs';
import { readScale } from './_scale.mjs';
import { estimate, MAXI, MAXV } from './_meal.mjs';
import { readLabel } from './_label.mjs';
import { run as transcribeRun } from './transcribe.mjs';

let PM = null, PL = null; // ultimo esito di ping=meal e ping=label
const MODELS = ['anthropic/claude-sonnet-5.5', 'anthropic/claude-sonnet-4.5', 'anthropic/claude-sonnet-4'];
const VOICE = `Scrivi come Davide, coach italiano di nutrizione e allenamento: diretto, concreto, dai del tu, numeri precisi (grammi, kg, serie, minuti), una sola cosa da fare per prima, prendi posizione. Frasi brevi alternate a frasi più lunghe. Niente elenchi lunghi, niente emoji, niente frasi da chatbot. Evidenze prima delle mode (creatina 3-5 g al giorno, proteine 1,6-2,2 g/kg, progressione su RPE, sonno e passi contano). Non fai diagnosi e non tocchi farmaci: su dolore acuto, sintomi, patologie, gravidanza o disturbi alimentari dici di sentire il medico.`;

const FP_SAMPLE = { tipi: ['Mangiatore veloce', 'Cerca la pienezza', 'Mangiatore emotivo'], dimensioni: { 'Velocità del pasto': '82/100 (veloce)', 'Ricerca di pienezza': '74/100 (alta)', 'Piacere del gusto': '48/100 (medio)', 'Alimentazione emotiva': '61/100 (medio)', 'Segnali di sazietà': '30/100 (deboli)' },
  consistenze_preferite: ['Croccante e friabile', 'Asciutto e pastoso'], consistenze_evitate: ['Morbido, cremoso, liquido'], modo_di_usare_la_bocca: 'Frantumatore: morde e rompe: cerca croccante e duro', cibi_asciutti_in_gola: 'a volte',
  sapori_cercati: ['Salato', 'Sapido-umami (parmigiano, sugo, brodo)'], cosa_cerca_nel_cibo: { 'Sentire lo stomaco pieno': 40, 'Il piacere del gusto': 25, 'Conforto, calmarmi': 20, 'Energia per la giornata': 15 }, mangia_con_le_mani: true,
  voglie: ['Salato (patatine, snack)', 'Pane, pizza, focaccia'], quando_le_voglie: ['Sera'], momenti_emotivi: ['Dopo cena, la sera', 'Appena finito il lavoro'], segnali_da_valutare: ['Episodi di abbuffata 1-3 volte al mese: monitorare e non impostare piani molto restrittivi.'],
  indicazioni_calcolate: ['Posate e bocconi più piccoli: cucchiaio e forchetta da dessert, posata giù tra un boccone e l\'altro', 'Tanto volume, poche calorie: primo piatto di verdure o minestra'],
  equilibrio_globale: '54%', aree_equilibrio: { 'Psicologica ed emotiva': '52% (critico: Alimentazione emotiva)', 'Fame e sazietà': '41% (critico: Ricerca di pienezza, Segnali di sazietà)', 'Comportamento a tavola': '38% (critico: Velocità del pasto)', 'Gusto e consistenze': '70%', 'Ritmo e organizzazione': '66% (critico: ultimo pasto tardi)', 'Storia e vissuto': '45% (critico: Peso delle diete passate)' },
  motori_del_mangiare: { 'Pienezza dello stomaco': '31%', 'Emozioni': '24%', 'Gusto e piacere': '18%', 'Stimoli e abitudine': '15%', 'Fame e bisogno fisico': '8%', 'Regole e controllo': '4%' },
  storia: { diete: '3-5', tipi_di_dieta: ['Trovate online o sulle riviste', 'Fai da te, saltando i pasti'], esito_diete: 'Ho perso peso ma l\'ho ripreso', andamento_peso: 'Su e giù più volte (oltre 5 kg)', prontezza: 'Pronto, ma ho paura di non farcela' } };

// esito dello screening alimentare: JSON con titolo, testo per il cliente, strategie, nota per il coach
export async function foodprof(token, C, profile) {
  const voice = (C && aiText(C.ai, C.name)) || VOICE;
  const P = JSON.stringify(profile || {}).slice(0, 9000);
  const system = `${voice}\nSei l'assistente del coach. Ricevi i risultati di uno screening del profilo alimentare: punteggi 0-100 calcolati dall'app, tipi, equilibrio percentuale per area (100 = nessuna criticità) con le voci critiche, distribuzione percentuale dei motori che spingono a mangiare, consistenze, storia con le diete, segnali da valutare, indicazioni calcolate. Scrivi il profilo che il coach rivedrà e manderà al cliente. Regole: dai del tu, italiano semplice e concreto, niente gergo da questionario, niente diagnosi né etichette patologiche, nessun giudizio. Puoi citare le percentuali di equilibrio e dei motori, non i punteggi grezzi delle dimensioni. Se ci sono segnali da valutare con il medico NON nominarli nei testi per il cliente: mettili solo nella nota per il coach. Se un'area non ha dati, scrivi nel suo commento che manca e cosa chiedere. Rispondi SOLO con JSON valido: {"titolo":"max 8 parole, il suo profilo in breve","testo":"sintesi per il cliente, 120-200 parole, 2-3 paragrafi separati da una riga vuota: come mangia, cosa gli piace in bocca, cosa cerca nel cibo","aree":{"psico":"2-3 frasi sull'area psicologica ed emotiva","fisio":"2-3 frasi su fame e sazietà","pratica":"2-3 frasi sul comportamento a tavola","sensoriale":"2-3 frasi su gusto e consistenze","organizzazione":"2-3 frasi su ritmo e organizzazione","storia":"2-3 frasi su storia e vissuto"},"partenza":"spiegazione tecnica della situazione di partenza, 120-200 parole: quali motori pesano di più, come si collegano tra loro, dove l'equilibrio è più basso e perché","operativa":"modalità operativa per impostare il piano, 150-250 parole: struttura e numero dei pasti, volume e densità calorica, proteine e fibre, consistenze da usare, gestione di voglie e momenti critici, ritmo dei cambiamenti (cosa nelle prime 2 settimane, cosa dopo), come misurare i progressi","strategie":["4-7 strategie pratiche, una frase ciascuna, con alimenti, consistenze, posate o tempi precisi"],"nota_coach":"2-4 frasi solo per il coach: priorità, rischi, segnali da approfondire"}`;
  const msgs = [{ role: 'user', content: 'Risultati dello screening (cliente anonimo):\n' + P }];
  const r = token ? await aiComplete(token, { json: true, maxTokens: 3000, system, messages: msgs }) : await appComplete({ json: true, maxTokens: 3000, system, messages: msgs }); // senza token solo la prova ?ping=foodprof, con un profilo finto
  let t = String(r.text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(); const a = t.indexOf('{'), z = t.lastIndexOf('}'); if (a >= 0) t = t.slice(a, z + 1);
  const j = JSON.parse(t), S = (v, n) => String(v || '').slice(0, n);
  const aree = {}; ['psico', 'fisio', 'pratica', 'sensoriale', 'organizzazione', 'storia'].forEach(k => { if (j.aree && j.aree[k]) aree[k] = S(j.aree[k], 800); });
  return { titolo: S(j.titolo, 120), testo: S(j.testo, 5000), aree, partenza: S(j.partenza, 3000), operativa: S(j.operativa, 4000), strategie: (Array.isArray(j.strategie) ? j.strategie : []).map(x => String(x).slice(0, 400)).slice(0, 10), nota_coach: S(j.nota_coach, 2000), model: r.model };
}

const CS_SAMPLE = { cronotipo: 'Tendente gufo', rmeq: '10/25', orari: { addormentamento_lavoro: '01:00', risveglio_lavoro: '06:30', addormentamento_liberi: '02:00', risveglio_liberi: '10:30', sonno_lavoro: '5 h 30', sonno_liberi: '8 h 30', jet_lag_sociale: '2 h 30', meta_sonno_liberi_corretta: '05:11' },
  lavoro: 'Orari fissi di giorno', inizio_lavoro: '08:00', sveglia_nei_liberi: 'No', minuti_per_addormentarsi: 26, minuti_svegli_di_notte: 15, efficienza_stimata: '86%',
  tipi: ['Tendente gufo', 'Jet lag sociale', 'Serate illuminate', 'Dormitore corto per necessità'], equilibrio_globale: '52%',
  aree_equilibrio: { 'Allineamento dell\'orologio': '28% (critico: Jet lag sociale, Orologio contro orari)', 'Durata e qualità del sonno': '48% (critico: Sonno corto)', 'Energia di giorno': '58%', 'Luce e ambiente': '30% (critico: Poca luce naturale, Schermi e luce la sera)', 'Caffeina, alcol e serate': '72%', 'Orari dei pasti': '45% (critico: Ultimo pasto tardi)', 'Mente e stress': '55%' },
  energia_nella_giornata: { 'Primo mattino (dal risveglio alle 9)': '4%', 'Metà mattina (9-12)': '9%', 'Dopo pranzo (12-15)': '9%', 'Pomeriggio (15-18)': '23%', 'Sera (18-21)': '28%', 'Tarda sera (dopo le 21)': '27%' }, momento_migliore: 'Sera (18-21)',
  minuti_all_aperto: 15, caffe_al_giorno: 4, ultimo_caffe: '19:30', ultimo_pasto: '22:30', allenamento: { quando: 'Dopo le 19', quando_rende_meglio: 'Sera' },
  segnali_da_valutare: [], indicazioni_calcolate: ['Luce naturale al mattino: entro un\'ora dal risveglio 20-30 minuti all\'aperto', 'Stessa sveglia anche nel weekend', 'Ultimo pasto entro le 22:00'] };

// esito dello screening circadiano: JSON con titolo, testo per il cliente, commenti per area, strategie, nota per il coach.
// Riceve solo le risposte dello screening, mai i valori dei dispositivi (termini Oura).
export async function circscr(token, C, profile) {
  const voice = (C && aiText(C.ai, C.name)) || VOICE;
  const P = JSON.stringify(profile || {}).slice(0, 9000);
  const system = `${voice}\nSei l'assistente del coach. Ricevi i risultati di uno screening circadiano compilato dal cliente: cronotipo (mattutino/serotino), orari di sonno nei giorni di lavoro e liberi (stile MCTQ), jet lag sociale, criticità 0-100, equilibrio percentuale per area (100 = nessuna criticità) con le voci critiche, distribuzione percentuale dell'energia nella giornata, abitudini (luce, schermi, caffeina, alcol, pasti, allenamento), segnali da valutare, indicazioni calcolate. Scrivi l'esito che il coach rivedrà e manderà al cliente. Questo è il punto di partenza: dopo, i dati di anello e orologio lo aggiorneranno giorno per giorno, puoi dirlo. Regole: dai del tu, italiano semplice e concreto, orari precisi (es. "luce entro le 7:30", "ultimo caffè entro le 15"), niente diagnosi né etichette patologiche, nessun giudizio. Puoi citare le percentuali di equilibrio e di energia, non i punteggi grezzi. Se ci sono segnali da valutare con il medico NON nominarli nei testi per il cliente: mettili solo nella nota per il coach. Rispondi SOLO con JSON valido: {"titolo": max 80 caratteri, "testo": 4-7 frasi per il cliente su come funziona il suo orologio e cosa cambiamo per primo, "aree": {"allineamento","sonno","energia","luce","abitudini","pasti","mente"} un commento di 1-2 frasi per area, "partenza": spiegazione tecnica della situazione di partenza (cronotipo, jet lag sociale, durata del sonno, aree più basse) in 4-6 frasi, "operativa": come imposteremo orari di sonno, luce, pasti, caffeina e allenamento, 5-8 frasi con orari, "strategie": 4-7 azioni concrete con orari, "nota_coach": cosa approfondire e i segnali da valutare}.`;
  const msgs = [{ role: 'user', content: 'Risultati dello screening circadiano (cliente anonimo):\n' + P }];
  const r = token ? await aiComplete(token, { json: true, maxTokens: 3000, system, messages: msgs }) : await appComplete({ json: true, maxTokens: 3000, system, messages: msgs });
  let t = String(r.text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(); const a = t.indexOf('{'), z = t.lastIndexOf('}'); if (a >= 0) t = t.slice(a, z + 1);
  const j = JSON.parse(t), S = (v, n) => String(v || '').slice(0, n);
  const aree = {}; ['allineamento', 'sonno', 'energia', 'luce', 'abitudini', 'pasti', 'mente'].forEach(k => { if (j.aree && j.aree[k]) aree[k] = S(j.aree[k], 800); });
  return { titolo: S(j.titolo, 120), testo: S(j.testo, 5000), aree, partenza: S(j.partenza, 3000), operativa: S(j.operativa, 4000), strategie: (Array.isArray(j.strategie) ? j.strategie : []).map(x => String(x).slice(0, 400)).slice(0, 10), nota_coach: S(j.nota_coach, 2000), model: r.model };
}

export default async function handler(req, res) {
  cors(req, res); // Quasar (altro dominio) chiama mode 'live'
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET' && /[?&]ping=live/.test(req.url || '')) return livePing(res);
  if (req.method === 'GET' && /[?&]ping=1/.test(req.url || '')) { // verifica del collegamento AI, senza dati
    if (!hasGemini()) return res.json({ ok: false, provider: 'gateway', error: 'GEMINI_API_KEY assente' });
    try { const r = await gemini({ parts: [{ text: 'Rispondi solo: ok' }], maxTokens: 20 }); return res.json({ ok: true, provider: /gemini/.test(r.model) ? 'gemini' : 'cloudflare', cf: hasCF(), cfError: cfError() || undefined, model: r.model }); }
    catch (e) { return res.json({ ok: false, cf: hasCF(), key: keyInfo(), error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=chat/.test(req.url || '')) { // prova della chat del Coach AI con una domanda fissa
    const t0 = Date.now();
    try { const sci = await withScience(VOICE, [{role:'user',content:'Posso prendere la creatina la sera?'}]); const r = await gemini({ system: sci.system, parts: [{ text: 'Posso prendere la creatina la sera?' }], maxTokens: 1200 }); return res.json({ ok: true, ms: Date.now() - t0, model: r.model, finish: r.finish, usage: r.usage, text: validateScienceText(r.text, sci.evidence), science: sci.evidence }); }
    catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=assistbench/.test(req.url || '')) { // banco di prova di Dave: 12 richieste vere con nomi finti, sul modello indicato
    const u = new URL(req.url, 'http://x'); const { bench } = await import('./_assistbench.mjs');
    try { return res.json({ ok: true, ...(await bench(u.searchParams.get('model') || '', { raw: u.searchParams.get('raw') === '1', only: u.searchParams.get('only') ? u.searchParams.get('only').split(',') : null })) }); }
    catch (e) { return res.json({ ok: false, error: String(e.message || e).slice(0, 300) }); }
  }
  if (req.method === 'GET' && /[?&]ping=assist/.test(req.url || '')) { // prova dell'assistente del professionista su una schermata finta
    const t0 = Date.now();
    // &q=...: stessa schermata finta con un'altra richiesta (dati finti, nessun cliente vero), per provare il modello su compiti diversi
    const q = (() => { try { return new URL(req.url, 'http://x').searchParams.get('q'); } catch (e) { return null; } })();
    // &case=cliente: la conversazione vista da Davide il 14/12 (chat aperta su un altro cliente, nome scritto male, profilo vuoto,
    // e prima Dave aveva già chiesto dati): deve partire con tre generate sul cliente nominato, con send, senza domande.
    if (/[?&]case=cliente/.test(req.url || '')) { try { const r = await assist(SAMPLE_CLIENT, null); return res.json({ ok: true, ms: Date.now() - t0, ...r }); } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); } }
    if (/[?&]case=mappa/.test(req.url || '')) { try { const r = await assist(/case=mappa0/.test(req.url || '') ? SAMPLE_MAPPA0 : SAMPLE_MAPPA, null); return res.json({ ok: true, ms: Date.now() - t0, ...r }); } catch (e) { return res.status(500).json({ ok: false, error: String(e.message || e) }); } }
    if (/[?&]case=invia/.test(req.url || '')) { try { const r = await assist(SAMPLE_INVIA, null); return res.json({ ok: true, ms: Date.now() - t0, ...r }); } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); } }
    if (/[?&]case=bozza/.test(req.url || '')) { try { const r = await assist(SAMPLE_BOZZA, null); return res.json({ ok: true, ms: Date.now() - t0, ...r }); } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); } }
    const S = q ? { ...SAMPLE, screen: { section: 'Dashboard', text: 'Dashboard\nSegnali importanti\nCliente 1: cliente mai partito', els: [] }, messages: [{ role: 'user', content: String(q).slice(0, 1500) }] } : SAMPLE;
    try { const r = await assist(S, null); return res.json({ ok: true, ms: Date.now() - t0, ...r }); }
    catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=foodprof/.test(req.url || '')) { // prova dell'esito dello screening alimentare su un profilo finto
    const t0 = Date.now();
    try { const r = await foodprof(null, null, FP_SAMPLE); return res.json({ ok: true, ms: Date.now() - t0, ...r }); }
    catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=circscr/.test(req.url || '')) { // prova dell'esito dello screening circadiano su un profilo finto
    const t0 = Date.now();
    try { const r = await circscr(null, null, CS_SAMPLE); return res.json({ ok: true, ms: Date.now() - t0, ...r }); }
    catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=vision/.test(req.url || '')) { // prova degli allegati dell'assistente: griglia di fotogrammi finta (omino che fa squat)
    const t0 = Date.now();
    try {
      const im = await fetch(`https://${req.headers.host}/img/prova-visione.jpg`); if (!im.ok) throw new Error('immagine di prova ' + im.status);
      const data = Buffer.from(await im.arrayBuffer()).toString('base64');
      const r = await assist({ ...SAMPLE, attach: [{ kind: 'video', name: 'squat.mp4', frames: 6, dur: 10, data }], messages: [{ role: 'user', content: 'Guarda il video: cosa fa e cosa correggeresti?' }] }, null);
      return res.json({ ok: true, ms: Date.now() - t0, ...r });
    } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=scale/.test(req.url || '')) { // prova della lettura report bilancia su un report Starfit vero (senza nome)
    const t0 = Date.now();
    try {
      const im = await fetch(`https://${req.headers.host}/img/prova-bilancia.jpg`); if (!im.ok) throw new Error('immagine di prova ' + im.status);
      const buf = Buffer.from(await im.arrayBuffer());
      const q = (() => { try { return new URL(req.url, 'http://x').searchParams.get('n'); } catch (e) { return null; } })();
      // senza ritaglio lato server: n=1 manda il report intero, altrimenti le fasce già pronte in /img/prova-bilancia-<i>.jpg
      let imgs = ['data:image/jpeg;base64,' + buf.toString('base64')];
      if (q !== '1') { imgs = []; for (let i = 1; i <= 8; i++) { const f = await fetch(`https://${req.headers.host}/img/prova-bilancia-${i}.jpg`); if (!f.ok) break; imgs.push('data:image/jpeg;base64,' + Buffer.from(await f.arrayBuffer()).toString('base64')); } }
      const r = await readScale(imgs);
      return res.json({ ok: true, ms: Date.now() - t0, ...r });
    } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=meal/.test(req.url || '')) { // prova della stima pasti: foto vera (uova, bagel, formaggio; Nutrition5k, CC BY 4.0) + vocale «le uova solo metà, il bagel lasciato»
    if (PM && Date.now() - PM.at < 6e5) return res.json({ ...PM.v, cached: true }); // un giro ogni 10 minuti: l'indirizzo è pubblico e la quota AI è condivisa
    const t0 = Date.now();
    try {
      const get = async f => { const r = await fetch(`https://${req.headers.host}/img/${f}`); if (!r.ok) throw new Error(f + ' ' + r.status); return Buffer.from(await r.arrayBuffer()); };
      const [im, au] = await Promise.all([get('prova-pasto.jpg'), get('prova-pasto.ogg')]);
      const tr = await transcribeRun('', au, 'audio/ogg'); if (!tr.text) throw new Error('trascrizione: ' + tr.error);
      const img = im.toString('base64'), [foto, insieme] = await Promise.all([estimate({ images: [img] }), estimate({ images: [img], heard: tr.text })]);
      const s = x => ({ kcal: (x.tot || {}).kcal, model: x.model, alimenti: (x.items || []).map(i => `${i.name} ${i.g} g`) });
      PM = { at: Date.now(), v: { ok: true, ms: Date.now() - t0, sentito: tr.text, inteso: insieme.fix, foto: s(foto), vere: 334, insieme: s(insieme) } }; return res.json(PM.v);
    } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'GET' && /[?&]ping=label/.test(req.url || '')) { // prova della lettura dell'etichetta: immagine fissa di un prodotto inventato (630 kcal, 27 P, 14 C, 50 F)
    if (PL && Date.now() - PL.at < 6e5) return res.json({ ...PL.v, cached: true }); // un giro ogni 10 minuti, come ping=meal
    const t0 = Date.now();
    try { const f = await fetch(`https://${req.headers.host}/img/prova-etichetta.jpg`); if (!f.ok) throw new Error('foto ' + f.status);
      PL = { at: Date.now(), v: { ms: 0, ...await readLabel([Buffer.from(await f.arrayBuffer()).toString('base64')]) } }; PL.v.ms = Date.now() - t0; return res.json(PL.v);
    } catch (e) { return res.json({ ok: false, ms: Date.now() - t0, error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'usa POST' });
  const fk = req.headers['x-flows-ai'];
  if (fk) { // passi AI delle automazioni: chiamata dal motore flows (Supabase) con la chiave condivisa FLOWS_AI_KEY
    if (!process.env.FLOWS_AI_KEY || fk !== process.env.FLOWS_AI_KEY) return res.status(401).json({ error: 'non autorizzato' });
    const fb = await body(req);
    // foto opzionale (Quasar, foto dei pasti): con l'immagine Cloudflare usa il modello con visione (llama-4-scout)
    const img = typeof fb.image === 'string' && fb.image.length > 0 && fb.image.length <= 2000000 ? fb.image : '';
    const mime = /^image\/(png|webp)$/.test(fb.mime || '') ? fb.mime : 'image/jpeg';
    const parts = [{ text: String(fb.user || '').slice(0, 12000) }, ...(img ? [{ inline_data: { mime_type: mime, data: img } }] : [])];
    // big: aggiornamento automatico mappa per l'account owner (step 43), risposta JSON lunga sull'AI gratuita
    const big = !!fb.big;
    try { const sci = await withScience(String(fb.system || '').slice(0, big ? 12000 : 8000), [{role:'user',content:String(fb.user||'')}]); const r = await gemini({ system: sci.system, parts: big ? [{ text: String(fb.user || '').slice(0, 24000) }] : parts, json: !!fb.json, maxTokens: Math.min(+fb.maxTokens || 500, big ? 6000 : 1000), ownerFree: big }); return res.json({ text: validateScienceText(r.text, sci.evidence), model: r.model, science: sci.evidence }); }
    catch (e) { return res.status(502).json({ error: String(e.message || e).slice(0, 200) }); }
  }
  if (req.method === 'POST' && /[?&]live=1/.test(req.url || '')) return live(req, res); // Quasar dal vivo: voce, streaming, correzioni
  const user = await userOf(tokenOf(req));
  const b = await body(req);
  if (b.mode === 'scale') { // report della bilancia: trascrizione dei numeri, il cliente li rivede prima di salvare (non è coaching AI)
    if (!user) return res.status(401).json({ error: 'Accedi per leggere il report' });
    try { return res.json(await readScale(b.images)); }
    catch (e) { return res.status(502).json({ error: 'Lettura non riuscita: ' + String(e.message || e).slice(0, 160) }); }
  }
  if (b.mode === 'label') { // tabella nutrizionale di una confezione: trascrizione dei numeri, nessun dato della persona; si rivede prima di salvare
    if (!user) return res.status(401).json({ error: 'Accedi per leggere l\'etichetta' });
    try { return res.json(await readLabel(b.images)); }
    catch (e) { return res.status(502).json({ error: 'Lettura non riuscita: ' + String(e.message || e).slice(0, 160) }); }
  }
  const gate = await aiGate(tokenOf(req)); // AI dell'app nel piano, oppure AI personale collegata (BYOK)
  if (!gate.ok) return res.status(403).json({ error: gate.error });
  if (b.mode === 'meal') { // foto e/o vocale di un pasto -> alimenti, grammi, calorie e macro (_meal.mjs). Non salva niente: il cliente corregge prima
    if (!user) return res.status(401).json({ error: 'Accedi per stimare il pasto' });
    const tk = tokenOf(req), pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${user.id}&select=role`, { headers: hdr(tk) }).then(r => r.ok ? r.json() : []).catch(() => []);
    if (!(pr[0] && pr[0].role === 'pro') && !(await aiAllowed(tk))) return res.status(403).json({ error: NO_AI_ME });
    const images = (Array.isArray(b.images) ? b.images : []).slice(0, MAXI), voices = (Array.isArray(b.voices) ? b.voices : []).map(v => String(v || '').trim().slice(0, 3000)).filter(Boolean).slice(0, MAXV), note = String(b.note || '').trim().slice(0, 600);
    let heard = voices.length ? voices.join(' ') : String(b.heard || '').trim().slice(0, 3000), unheard = '';
    if (!heard && b.audio) {
      const mt = /mp4|m4a|aac/.test(b.mime || '') ? 'audio/mp4' : /ogg/.test(b.mime || '') ? 'audio/ogg' : /wav/.test(b.mime || '') ? 'audio/wav' : 'audio/webm';
      const tr = await transcribeRun(tk, Buffer.from(String(b.audio), 'base64'), mt);
      if (tr.text && !/^\[audio non comprensibile\]/i.test(tr.text)) heard = tr.text.slice(0, 3000); else unheard = 'Nel vocale non ho capito le parole' + (tr.text ? '.' : ': ' + String(tr.error || '').slice(0, 120));
    }
    if (b.hear) return res.json({ heard, unheard }); // più vocali: ognuno si trascrive da solo, poi la stima li riceve tutti insieme come testo (voices)
    if (!images.length && !heard && !note) return res.status(422).json({ error: (unheard || 'Serve una foto, un vocale o due parole.') + (unheard ? ' Registralo di nuovo o scrivi cosa hai mangiato.' : '') });
    try { return res.json({ ...await estimate({ images, heard, voices, note, meal: b.meal, plan: b.plan }, tk), ...(unheard ? { unheard } : {}) }); }
    catch (e) { return res.status(502).json({ error: 'Stima non riuscita: ' + String(e.message || e).slice(0, 160), heard }); }
  }
  if (b.mode === 'palette') { // palette colori dell'app da una descrizione
    const p = String(b.prompt || '').slice(0, 200);
    try {
      const r = await aiComplete(tokenOf(req), { json: true, maxTokens: 300, messages: [{ role: 'user', content: `Crea una palette per un'app di salute e allenamento ispirata a: "${p}". Rispondi solo con JSON {"name":"nome breve in italiano","blu":"#rrggbb colore principale per pulsanti, leggibile con testo bianco sopra","blk":"#rrggbb accento molto scuro (quasi nero) intonato","ice":"#rrggbb sfondo tenue molto chiaro intonato al principale","bg":"#rrggbb sfondo pagina quasi bianco"}` }] });
      const j = JSON.parse(String(r.text).replace(/^```json|```$/g, '').trim());
      return res.json(j);
    } catch (e) { return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 120) }); }
  }
  if (b.mode === 'maptheme') { // tema grafico della mappa strategica da una descrizione
    const p = String(b.prompt || '').slice(0, 200);
    try {
      const r = await aiComplete(tokenOf(req), { json: true, maxTokens: 500, messages: [{ role: 'user', content: `Crea un tema grafico per una mappa 3D di un percorso di allenamento (strada che attraversa un paesaggio con archi per le fasi) ispirato a: "${p}". Rispondi solo con JSON con colori #rrggbb: {"name":"nome breve in italiano","sky":["colore alto del cielo","colore orizzonte"],"fog":"nebbia, simile all'orizzonte","g1":"terreno chiaro","g2":"terreno scuro / vegetazione","road":"strada","done":"tratto completato, ben visibile","now":"punto attuale, molto acceso","fut":"tratto futuro, tenue","gate":"archi e strutture","glow":"luci e bagliori","sign":"fondo dei cartelli, scuro","signT":"testo evidenziato sui cartelli, chiaro","ink":"testo su carta","paper":"sfondo della mappa vista dall'alto","sun":"luce del sole","deco":"uno tra crystal, pylon, pine, tree","part":"uno tra snow, spark, leaves, fireflies","night":true o false,"metal":numero 0-1 quanto le strutture sono metalliche}` }] });
      const j = JSON.parse(String(r.text).replace(/^```json|```$/g, '').trim());
      return res.json(j);
    } catch (e) { return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 120) }); }
  }
  if (b.mode === 'assist') { // assistente del professionista: icona AI in ogni sezione
    if (!user) return res.status(401).json({ error: 'Sessione chiusa su questo dispositivo: esci e rientra' }); // token revocato o scaduto, non un problema di ruolo
    const Ca = await coachAi(tokenOf(req), user);
    if (!Ca || Ca.role !== 'pro') return res.status(403).json({ error: 'L\'assistente è per i professionisti' });
    // video clienti: conoscenza solo per il profilo professionale owner di Davide
    const vGuide = await davideVideoGuide(tokenOf(req), user);
    try {
      const out = await assist(b, Ca, tokenOf(req), vGuide);
      if (vGuide && out) {
        const ask = String(((Array.isArray(b.messages) ? b.messages : []).filter(m => m.role !== 'assistant').slice(-1)[0] || {}).content || '');
        if (out.reply) out.reply = appendRequestedVideos(out.reply, ask);
        (out.actions || []).forEach(a => { if (a && a.t === 'msg' && a.text) a.text = appendRequestedVideos(a.text, ask); });
      }
      return res.json(out);
    }
    catch (e) { return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) }); }
  }
  if (b.mode === 'foodprof') { // screening del profilo alimentare: esito per il cliente dai punteggi, che il coach rivede
    const Cf = await coachAi(tokenOf(req), user);
    if (!user || !Cf || Cf.role !== 'pro') return res.status(403).json({ error: 'Funzione riservata al professionista' });
    if (!b.client_id || !(await coachAiOk(tokenOf(req), b.client_id))) return res.status(403).json({ error: NO_AI }); // il coach usa sempre l'AI sui suoi clienti (decisione 13/12)
    try { return res.json(await foodprof(tokenOf(req), Cf, b.profile)); }
    catch (e) { if (e.code === 'BYOK_BLOCKED') return res.status(403).json({ error: e.message }); return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) }); }
  }
  if (b.mode === 'circscr') { // screening circadiano: esito per il cliente dalle risposte, che il coach rivede
    const Cc = await coachAi(tokenOf(req), user);
    if (!user || !Cc || Cc.role !== 'pro') return res.status(403).json({ error: 'Funzione riservata al professionista' });
    if (!b.client_id || !(await coachAiOk(tokenOf(req), b.client_id))) return res.status(403).json({ error: NO_AI });
    try { return res.json(await circscr(tokenOf(req), Cc, b.profile)); }
    catch (e) { if (e.code === 'BYOK_BLOCKED') return res.status(403).json({ error: e.message }); return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) }); }
  }
  let system, messages;
  const vGuide = await davideVideoGuide(tokenOf(req), user); // '' per chiunque non sia Davide owner o un suo cliente collegato
  // voce del coach: il suo profilo AI se l'ha compilato, altrimenti lo stile di base
  const C = await coachAi(tokenOf(req), user);
  let voice = (C && aiText(C.ai, C.name)) || VOICE;
  if (b.aiPreview && C && C.role === 'pro') voice = aiText(b.aiPreview, C.name) || voice; // prova dall'editor "La mia AI"
  if (b.mode === 'reply') {
    if (!user) return res.status(401).json({ error: 'accesso richiesto' });
    // GDPR: la chat del cliente va all'AI solo se lui ha dato il consenso; il nome non si invia
    if (!b.client_id || !(await coachAiOk(tokenOf(req), b.client_id))) return res.status(403).json({ error: NO_AI });
    const conv = (Array.isArray(b.conv) ? b.conv : []).slice(-30).map(m => `${m.from === 'coach' ? 'COACH' : 'CLIENTE'}: ${String(m.text || '').slice(0, 2000)}`).join('\n');
    system = `${voice}\nSei l'assistente di ${b.coach || 'Davide'}. Leggi la chat con il cliente (chiamalo {NOME} se serve il nome; i messaggi marcati [vocale] sono vocali trascritti) e scrivi la bozza della prossima risposta del coach, pronta da inviare. Rispondi solo con il testo del messaggio, al massimo 120 parole. Se manca un dato per rispondere bene, fai una domanda precisa.\n${INSTALL_GUIDE}${vGuide}`;
    messages = [{ role: 'user', content: `Chat:\n${conv || '(vuota)'}\n\nScrivi la risposta del coach.` }];
  } else {
    // GDPR: un cliente collegato usa l'AI solo con il consenso; la vista dimostrativa (senza account) non ha dati reali
    if (user && C && C.role === 'client' && !(await aiAllowed(tokenOf(req)))) return res.status(403).json({ error: NO_AI_ME });
    system = `${voice}\nRispondi al cliente come suo coach AI medico-consapevole. Puoi rispondere a qualsiasi domanda generica o personale di salute, nutrizione, allenamento, performance, sintomi, esami, farmaci e stile di vita: non rifiutare in blocco e non limitarti al piano. Usa tutto il contesto disponibile del singolo cliente (profilo, questionari, piani, diario, allenamenti, wearable, sintomi e storico nella conversazione) per declinare la risposta su di lui, distinguendo dato noto, inferenza e dato mancante. Spiega meccanismo, probabilità/cause possibili senza diagnosi definitiva, cosa fare ora, cosa monitorare, segnali di allarme e quando sentire medico/urgente. Su farmaci: mai iniziare/sospendere/modificare dosi; segnala interazioni e rimanda a medico/farmacista. Se manca un dato decisivo fai una domanda precisa ma dai comunque una prima risposta utile e sicura. ${String(b.context || '').slice(0, 12000)}\n${INSTALL_GUIDE}${vGuide}`;
    messages = (Array.isArray(b.messages) ? b.messages : []).slice(-20).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 4000) }));
    if (!messages.length) return res.status(400).json({ error: 'nessun messaggio' });
  }
  const reqText0 = b.mode === 'reply' ? String(((Array.isArray(b.conv) ? b.conv : []).filter(m => m.from !== 'coach').slice(-1)[0] || {}).text || '') : String((messages.filter(m => m.role === 'user').slice(-1)[0] || {}).content || '');
  const showSources = b.showSources === true || wantsSources([{ role: 'user', content: reqText0 }]);
  if (!showSources) {
    system += '\nSTILE RISPOSTA: rispondi in modo diretto, pratico e nel metodo Davide (massimo una domanda finale se serve). NON citare [S#], autori, studi, riviste, PMID, DOI e NON aggiungere alcuna sezione "Fonti" perché l\'utente non ha chiesto riferimenti bibliografici.';
  }
  try {
    // messaggio del mattino (morning.js): niente letteratura scientifica, il cliente non deve vedere studi, PMID o DOI
    const noSci = b.mode !== 'reply' && (b.purpose === 'morning' || b.science === false);
    const r = await aiComplete(tokenOf(req), { system, messages, maxTokens: 1200, science: !noSci, showSources });
    const reqText = reqText0;
    return res.json({ text: vGuide ? appendRequestedVideos(r.text, reqText) : r.text, model: r.model });
  } catch (e) {
    if (e.code === 'BYOK_BLOCKED') return res.status(403).json({ error: e.message });
    if (e.code !== 'NO_APP_AI') return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) });
    if (await isOwner(tokenOf(req)).catch(() => false)) return res.status(502).json({ error: 'AI gratuita owner temporaneamente non disponibile: nessun gateway a quota usato' });
    // NO_APP_AI non-owner: si prova il gateway qui sotto
  }
  let last = null;
  const sci = await withScience(system, messages, { science: !(b.mode !== 'reply' && (b.purpose === 'morning' || b.science === false)) }); system = sci.system;
  for (const model of MODELS) {
    try { const r = await generateText({ model, system, messages, maxOutputTokens: 600, providerOptions: { gateway: { disallowPromptTraining: true } } }); if (r.text) { const reqText = reqText0; return res.json({ text: vGuide ? appendRequestedVideos(validateScienceText(r.text.trim(), sci.evidence, { showSources }), reqText) : validateScienceText(r.text.trim(), sci.evidence, { showSources }), model, science: showSources ? sci.evidence : null }); } }
    catch (e) { last = e; }
  }
  res.status(502).json({ error: 'AI non disponibile' + (last ? ': ' + String(last.message || last).slice(0, 160) : '') });
}
