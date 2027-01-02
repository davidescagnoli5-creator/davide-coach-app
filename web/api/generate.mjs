// AI generativa per il professionista: piano alimentare, schede di allenamento, protocollo di integrazione
// costruiti sui dati del cliente (raccolti dal browser del coach con i suoi permessi) e sulle sue indicazioni.
// Nessun dato da Oura/wearable viene mandato qui.
import { generateText } from 'ai';
import { SB, hdr, tokenOf, userOf, body, aiAllowed, coachAiOk, planOk, isOwner, NO_PLAN, NO_AI } from './_sb.mjs';
import { aiText } from './_ai.mjs';
import { gemini, hasGemini } from './_gemini.mjs';
import { aiComplete, aiGate, appComplete } from './_byok.mjs';
import { withScience, validateScienceText, wantsSources } from './_science.mjs';
import { appendRequestedVideos } from './_videoclienti.mjs';
import { loadBases, summarize, build as buildMeal, monthNow } from './_dsmeal.mjs';

const MODELS = ['anthropic/claude-sonnet-5.5', 'anthropic/claude-sonnet-4.5', 'anthropic/claude-sonnet-4'];
const METHOD = `Metodo di Davide, coach italiano di nutrizione e allenamento: prima i dati, poi la mappa. Evidenze prima delle mode: proteine 1,6-2,2 g/kg, grassi almeno 0,7-0,8 g/kg, deficit moderato (circa 15-25%) per dimagrire, surplus piccolo (5-10%) per la massa, progressione doppia (range di ripetizioni, poi carico), RPE 7-9 sulle serie allenanti, 10-20 serie settimanali per gruppo muscolare, creatina 3-5 g al giorno, vitamina D solo se carente o poca esposizione, niente integratori inutili. Non fai diagnosi, non tocchi farmaci: con patologie, gravidanza, dolore o disturbi alimentari scrivi nel campo "attenzione" di sentire il medico.`;

const SCHEMA = `Rispondi SOLO con un oggetto JSON valido (niente testo fuori, niente \`\`\`), con questa forma:
{
 "type": "meal" | "workout" | "supp" | "text",
 "summary": "2-4 frasi in italiano, dirette, al coach: cosa hai fatto e perché (numeri)",
 "attenzione": "eventuale avvertenza, altrimenti stringa vuota",
 "meal": { "nweeks": settimane del programma (1 se non chiesto), "prog": id progressione alimentare della libreria o null, "p": grammi proteine, "c": grammi carboidrati, "f": grammi grassi, "meals": [ { "n": "Colazione", "t": "07:30", "kcal": numero, "p": numero, "c": numero, "f": numero, "note": "alimenti e quantità indicative" } ] },
 "workouts": [ { "name": "Giorno A · Spinta", "note": "riscaldamento ecc.", "weeks": settimane (1 se non chiesto), "items": [ { "prog": id progressione esercizi della libreria o null, "ex": id esercizio della libreria oppure null, "new": { "name": "...", "muscle": "...", "equipment": "..." } solo se ex è null, "sets": numero, "reps": "8-10", "rest": secondi, "load": kg o "", "rpe": numero o "", "step": kg di incremento, "note": "indicazione tecnica breve" } ] } ],
 "supp": { "nweeks": settimane (1 se non chiesto), "items": [ { "name": "Creatina monoidrato", "dose": "5 g", "timing": "ogni giorno, con un pasto", "why": "motivo in una frase", "prog": id progressione integrazione o null } ], "note": "" },
 "text": "solo se type è text: risposta in italiano"
}
Regole: metti solo il campo che corrisponde a type. kcal di ogni pasto = p*4 + c*4 + f*9 e la somma dei pasti deve tornare con i totali. Per gli allenamenti usa prima gli esercizi della libreria (campo ex con il loro id); crea un esercizio nuovo solo se in libreria manca davvero. Se il coach chiede una modifica, parti dalla proposta precedente e cambia solo quello che chiede. Se il coach chiede un programma su più settimane, imposta weeks/nweeks e usa le progressioni salvate della libreria del coach (campo prog con il loro id) adatte alla richiesta: le settimane le calcola l'app. Se i dati non bastano, fai comunque una proposta ragionevole e scrivi nel summary quali dati servono.`;

// Metodo scritto dal coach in "La mia AI" (profiles.ai.progr): quando c'è, i piani seguono la sua struttura.
const METHOD_RULES = `Regole per seguire il metodo del coach:
- Allenamento: metti "program" = nome del programma nel formato del coach e "phase" = fase del mesociclo (es. "Blocco di Accumulo"). Nomi delle sedute brevi come li usa lui (Upper 1, Lower, Total Body 1, Push, Pull, Legs…).
- Ogni esercizio ha "prog" = id di una progressione salvata del coach adatta (stesso numero di settimane o il più vicino, fase e range di ripetizioni giusti). null solo se nessuna è adatta.
- "rir" = RIR per serie (es. "3-3-2"), "note" con lo schema del coach (voci separate da " · ": Carico: …, RIR …, tecnica, Superserie X), recuperi come lui (90 s di base, 0 sul primo esercizio di una superserie, 120-180 s sui fondamentali pesanti).
- La "note" di ogni seduta è il messaggio al cliente che spiega fase e obiettivo, al tu, nello stile del coach.`;
// prova del motore con il metodo (ping …&method=1): metodo di esempio, nessun dato reale
const PING_METHOD = 'Periodizzazione a blocchi (Accumulo, Intensificazione, Realizzazione), nome programma "Fase - UOMO/DONNA - Livello - Nxweek | Nome - Mese Anno", RIR al posto dell\'RPE, recuperi 90 s, superserie nella nota.';
const PING_BASE = [{ key: 't1', name: 'Ricomposizione - UOMO - esempio', who: '', plan: { name: 'Ricomposizione - UOMO - esempio', p: 150, c: 250, f: 70, kcal: 2230, days: [{ n: 'Giorno di Allenamento', p: 150, c: 250, f: 70, meals: [
  { n: 'Colazione', foods: [{ n: 'Yogurt greco 0%', g: 200, u: 'g', p: 10.3, c: 3, f: 0, alts: [{ n: 'Albume', g: 260, u: 'g', p: 10.7, c: 0, f: 0 }] }, { n: 'Fiocchi di avena', g: 60, u: 'g', p: 13, c: 60, f: 7, alts: [{ n: 'Pane integrale', g: 80, u: 'g', p: 7.5, c: 54, f: 1.3 }] }], opts: [{ n: 'Colazione salata', foods: [{ n: 'Uova intere', g: 150, u: 'g', p: 12.4, c: 0, f: 8.7 }, { n: 'Pane integrale', g: 60, u: 'g', p: 7.5, c: 54, f: 1.3 }] }] },
  { n: 'Pranzo', foods: [{ n: 'Riso basmati', g: 90, u: 'g', p: 7, c: 78, f: 0.6, alts: [{ n: 'Pasta di semola', g: 90, u: 'g', p: 12.5, c: 72, f: 1.5 }] }, { n: 'Petto di pollo', g: 150, u: 'g', p: 23, c: 0, f: 1, alts: [{ n: 'Tonno al naturale', g: 150, u: 'g', p: 25, c: 0, f: 0.3 }] }, { n: 'Olio extravergine', g: 10, u: 'g', p: 0, c: 0, f: 100 }] },
  { n: 'Cena', foods: [{ n: 'Salmone', g: 150, u: 'g', p: 18.4, c: 1, f: 12 }, { n: 'Patate', g: 250, u: 'g', p: 2.1, c: 18, f: 0.1 }, { n: 'Verdure', g: 250, u: 'g', p: 1.7, c: 5.6, f: 0.3 }] }] }, { n: 'Giorno di Riposo', p: 150, c: 180, f: 75, meals: [] }] } }];

const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
function parse(t) {
  t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  return JSON.parse(a >= 0 ? t.slice(a, b + 1) : t);
}
function tidy(o, lib, progs = []) {
  const ids = new Set(lib.map(e => +e.id)), pids = new Set(progs.map(p => +p.id));
  const out = { type: ['meal', 'workout', 'supp', 'text'].includes(o.type) ? o.type : 'text', summary: String(o.summary || ''), attenzione: String(o.attenzione || '') };
  if (out.type === 'meal' && o.meal && o.meal.days && o.meal.built) { const { built, ...P } = o.meal; out.meal = P; }
  else if (out.type === 'meal' && o.meal) {
    const meals = (o.meal.meals || []).map(m => { const p = Math.round(num(m.p)), c = Math.round(num(m.c)), f = Math.round(num(m.f)); return { n: String(m.n || 'Pasto'), t: String(m.t || ''), p, c, f, kcal: p * 4 + c * 4 + f * 9, note: String(m.note || '') }; });
    const p = meals.reduce((s, m) => s + m.p, 0), c = meals.reduce((s, m) => s + m.c, 0), f = meals.reduce((s, m) => s + m.f, 0);
    out.meal = { p, c, f, kcal: p * 4 + c * 4 + f * 9, meals, nweeks: Math.max(1, Math.min(52, Math.round(num(o.meal.nweeks)) || 1)), prog: pids.has(+o.meal.prog) ? +o.meal.prog : null };
  }
  if (out.type === 'workout') { if (o.program) out.program = monthNow(String(o.program).slice(0, 200)); if (o.phase) out.phase = String(o.phase).slice(0, 80); }
  if (out.type === 'workout') out.workouts = (o.workouts || []).slice(0, 7).map(w => ({ name: String(w.name || 'Scheda'), note: String(w.note || ''), weeks: Math.max(1, Math.min(52, Math.round(num(w.weeks)) || 1)), items: (w.items || []).slice(0, 15).map(i => ({ ex: ids.has(+i.ex) ? +i.ex : null, new: ids.has(+i.ex) ? null : (i.new && i.new.name ? { name: String(i.new.name), muscle: String(i.new.muscle || ''), equipment: String(i.new.equipment || '') } : null), sets: Math.max(1, Math.min(12, Math.round(num(i.sets)) || 3)), reps: String(i.reps || '10'), rest: Math.round(num(i.rest)), load: i.load === '' || i.load == null ? '' : num(i.load), rpe: i.rpe === '' || i.rpe == null ? '' : num(i.rpe), step: num(i.step) || 2.5, note: String(i.note || ''), prog: pids.has(+i.prog) ? +i.prog : null, ...(i.rir != null && String(i.rir).trim() ? { rir: String(i.rir).slice(0, 40) } : {}) })).filter(i => i.ex || i.new) }));
  if (out.type === 'supp' && o.supp) out.supp = { nweeks: Math.max(1, Math.min(52, Math.round(num(o.supp.nweeks)) || 1)), items: (o.supp.items || []).slice(0, 12).map(s => ({ name: String(s.name || ''), dose: String(s.dose || ''), timing: String(s.timing || ''), why: String(s.why || ''), prog: pids.has(+s.prog) ? +s.prog : null })).filter(s => s.name), note: String(o.supp.note || '') };
  if (out.type === 'text') out.text = String(o.text || o.summary || '');
  return out;
}

export default async function handler(req, res) {
  // GET ?ping=workout|meal: prova del motore vero (AI dell'app) con un cliente finto, nessun dato reale, nessun salvataggio
  const ping = req.method === 'GET' && /^(workout|meal|supp)$/.test(String((req.query || {}).ping || '')) ? req.query.ping : '';
  if (req.method !== 'POST' && !ping) return res.status(405).json({ error: 'usa POST' });
  let token = '', me, b, uid = '';
  if (ping) { me = { name: 'Coach di prova', ai: req.query.method ? { progr: PING_METHOD } : null }; b = { kind: ping, client_id: 'ping', request: String(req.query.q || (ping === 'workout' ? 'Programma di 8 settimane, 4 giorni a settimana, ipertrofia, ondulata giornaliera' : 'Piano per massa, 4 pasti')).slice(0, 500), client: { nome: 'Cliente di prova', sesso: 'M', eta: 30, peso: 78, altezza: 180, obiettivo: 'massa' }, library: [{ id: 1, name: 'Panca piana', muscle: 'petto', equipment: 'bilanciere' }, { id: 2, name: 'Squat', muscle: 'gambe', equipment: 'bilanciere' }, { id: 3, name: 'Rematore', muscle: 'dorso', equipment: 'manubri' }] }; }
  else {
  token = tokenOf(req); const user = await userOf(token);
  if (!user) return res.status(401).json({ error: 'accesso richiesto' });
  uid = user.id;
  const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${user.id}&select=role,name,ai`, { headers: hdr(token) });
  [me] = pr.ok ? await pr.json() : [];
  if (!me || me.role !== 'pro') return res.status(403).json({ error: 'funzione riservata al professionista' });
  b = await body(req);
  const gate = await aiGate(token); // AI dell'app nel piano, oppure AI personale collegata (BYOK)
  if (!gate.ok) return res.status(403).json({ error: gate.error });
  // il coach usa l'AI sui suoi clienti (decisione Davide 13/12); per gli altri serve il consenso del cliente
  if (!b.client_id || !(await coachAiOk(token, b.client_id))) return res.status(403).json({ error: NO_AI });
  }
  const lib = (Array.isArray(b.library) ? b.library : []).slice(0, 900).map(e => ({ id: +e.id, name: String(e.name || '').slice(0, 80), muscle: String(e.muscle || '').slice(0, 40), equipment: String(e.equipment || '').slice(0, 40) }));
  const progs = (Array.isArray(b.progressions) ? b.progressions : []).slice(0, 100).map(p => ({ id: +p.id, kind: String(p.kind || ''), name: String(p.name || '').slice(0, 80), desc: String(p.desc || '').slice(0, 200) }));
  // "Automatico": se la richiesta parla chiaramente di un piano, lo chiedo come piano (prima il modello rispondeva a parole e mancava il tasto per mandarlo)
  const rq = String(b.request || '').toLowerCase();
  if (!['meal', 'workout', 'supp'].includes(b.kind) && !/\?\s*$/.test(rq)) b.kind = /integra|protocoll/.test(rq) ? 'supp' : /scheda|allenament|programma di|workout|esercizi/.test(rq) ? 'workout' : /piano|dieta|kcal|calori|pasti|macro/.test(rq) ? 'meal' : b.kind;
  const kind = { meal: 'un piano alimentare (type meal)', workout: 'il programma di allenamento (type workout, una o più schede)', supp: 'un protocollo di integrazione (type supp)' }[b.kind] || 'quello che chiede il coach: scegli tu il type giusto (meal, workout, supp, oppure text per una risposta)';
  const client = JSON.stringify(b.client || {}).slice(0, 24000);
  const prev = b.prev ? JSON.stringify(b.prev).slice(0, 12000) : '';
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-8).map(h => `- ${String(h).slice(0, 800)}`).join('\n');
  const MTH = String((me.ai && me.ai.progr) || '').trim().slice(0, 9000);
  const vOnly = !!b.videoOnly; const wantSessions = +((String(b.request || '').match(/(\d+)\s+sedut/i) || [])[1] || 0); const wantBreakfast = +((String(b.request || '').match(/(\d+)\s+(?:opzioni?\s+(?:di\s+)?)?colazion/i) || String(b.request || '').match(/colazion[^.]{0,30}?(\d+)\s+opzioni?/i) || [])[1] || 0); const breakfastOf = plan => { const days = plan && Array.isArray(plan.days) && plan.days.length ? plan.days : [{ meals: (plan && plan.meals) || [] }]; return Math.min(...days.map(d => { const m = (d.meals || []).find(x => /colazion/i.test(x.n || '')); return m ? 1 + (m.opts || []).filter(o => (o.foods || []).length).length : 0; })); };
  const system = `${aiText(me.ai, me.name) ? aiText(me.ai, me.name) + '\n\nRegole tecniche per le bozze:\n' : ''}${METHOD}\nSei l'assistente di ${me.name || 'Davide'} e prepari bozze che lui rivede prima di darle al cliente. Scrivi in italiano.\n${SCHEMA}${MTH ? `\n\nCOME LAVORA IL COACH (il suo metodo: seguilo alla lettera, vale più delle regole generali sopra):\n${MTH}\n${METHOD_RULES}` : ''}${vOnly ? '\nLa libreria esercizi contiene solo esercizi con il video del coach: usa SOLO quegli id e non creare mai esercizi nuovi (campo new).' : ''}`;
  const prompt = `Cosa preparare: ${kind}.\n\nDati del cliente (dall'app):\n${client}\n\nLibreria esercizi del coach (id, nome, muscolo, attrezzo):\n${lib.map(e => `${e.id} | ${e.name} | ${e.muscle} | ${e.equipment}`).join('\n') || '(vuota)'}\n\n${prev ? 'Proposta precedente da modificare:\n' + prev + '\n\n' : ''}${hist ? 'Richieste precedenti del coach:\n' + hist + '\n\n' : ''}Progressioni salvate dal coach (id | tipo | nome | regola):
${progs.map(p => `${p.id} | ${p.kind} | ${p.name} | ${p.desc}`).join('\n') || '(nessuna)'}\n\nRichiesta del coach ora:\n${String(b.request || '').slice(0, 4000)}`;
  // Programma di allenamento a pezzi: prima lo schema delle sedute (risposta corta), poi ogni seduta in parallelo.
  // Un'unica risposta da 7 schede x 15 esercizi superava i 120 s della funzione (errore 504 visto da Davide il 13/12).
  async function workoutSplit() {
    const prevW = Array.isArray(b.prev) ? b.prev : (b.prev && b.prev.workouts) || null;
    const oPrompt = prompt + `\n\nORA prepara SOLO lo schema del programma, senza esercizi. Rispondi con JSON {"type":"workout","summary":"...","attenzione":"",${MTH ? '"program":"nome del programma nel formato del coach","phase":"fase del mesociclo",' : ''}"workouts":[{"name":"Giorno A · Spinta","note":"${MTH ? 'messaggio al cliente su fase e obiettivo della seduta' : 'riscaldamento ecc.'}","weeks":settimane,"focus":"obiettivo della seduta, gruppi muscolari, esercizi principali, numero di esercizi"}]}. Da 1 a 7 sedute${wantSessions ? ', esattamente ' + wantSessions + ' sedute' : ''}.`;
    let r = await ask(oPrompt, 1500), out = null;
    try { out = parse(r.text); } catch (e) { out = null; }
    if ((!out || !Array.isArray(out.workouts) || !out.workouts.length || (wantSessions && out.workouts.length !== wantSessions)) && left() > 60000) { r = await ask(oPrompt + '\nIMPORTANTE: solo JSON valido.', 1500); out = parse(r.text); }
    if (!out || !Array.isArray(out.workouts) || !out.workouts.length || (wantSessions && out.workouts.length !== wantSessions)) throw new Error('schema incompleto: ' + ((out && out.workouts || []).length) + '/' + (wantSessions || '?') + ' sedute, nessuna bozza salvata');
    const ws = out.workouts.slice(0, 7), all = ws.map((w, i) => `${i + 1}. ${w.name} — ${w.focus || ''}`).join('\n');
    const dayOne = async (w, i) => {
      const old = prevW && prevW[i] ? '\nVersione precedente di questa seduta (modifica solo quello che chiede il coach):\n' + JSON.stringify(prevW[i]).slice(0, 4000) : '';
      const dp = prompt + `\n\nIl programma ha queste sedute:\n${all}\n\nORA prepara SOLO la seduta ${i + 1} "${w.name}" (${w.focus || ''}).${old}\nRispondi con JSON {"items":[ { "prog":..., "ex":..., "new":..., "sets":..., "reps":"8-10", "rest":..., "load":..., "rpe":..., "step":..., ${MTH ? '"rir":"3-3-2", ' : ''}"note":"breve" } ]} con gli stessi campi dello schema degli items. Da 4 a 10 esercizi, note brevi.${MTH ? ' Ogni esercizio con la sua progressione (prog) della libreria del coach.' : ''}`;
      for (let k = 0; k < 2; k++) {
        if (k && left() < 25000) break;
        try { const x = parse((await ask(dp, 2500)).text); const items = Array.isArray(x) ? x : x.items || (x.workouts && x.workouts[0] && x.workouts[0].items) || []; if (items.length) return items; } catch (e) { if (e.code === 'BYOK_BLOCKED') throw e; }
      }
      return null;
    };
    const items = []; for (let i = 0; i < ws.length; i += 2) { const part = await Promise.all(ws.slice(i, i + 2).map((w, k) => dayOne(w, i + k))); items.push(...part); if (items.some(x => !x) && left() < 30000) break; }
    const ok = ws.map((w, i) => ({ ...w, items: items[i] || [] })).filter(w => w.items.length);
    if (ok.length !== ws.length) throw new Error(`programma incompleto: ${ok.length}/${ws.length} sedute generate, nessuna bozza salvata; riprova, la ripresa non duplica`);
    const o = tidy({ type: 'workout', summary: out.summary, attenzione: out.attenzione, program: out.program, phase: out.phase, workouts: ok }, lib, progs);
    return { ...o, model: r.model };
  }
  // Piano alimentare nello stile del coach: l'AI sceglie un suo modello/piano recente e i target, i grammi li calcola _dsmeal
  async function mealFromBase() {
    const bases = ping ? PING_BASE : await loadBases(token, uid, { skip: b.client_id }).catch(() => []);
    if (!bases.length) return null;
    const mp = prompt + `\n\nPiani e modelli del coach da cui partire (chiave | nome | macro | giornate [indice] | pasti | alternative):\n${summarize(bases)}\n\nORA non scrivere i pasti: scegli la base più adatta al cliente e alla richiesta (obiettivo, sesso, contesto, numero di pasti, intolleranze) e decidi i macro di ogni giornata dai dati del cliente e dal metodo del coach (le giornate di allenamento possono avere più carboidrati di quelle di riposo). I grammi di alimenti, alternative e pasti alternativi li ricalcola l'app. Rispondi con JSON {"type":"meal","summary":"2-4 frasi al coach: base scelta, perché, numeri","attenzione":"","meal":{"base":"chiave","name":"nome del piano nel formato del coach (Obiettivo - Fase | Nome Cognome - Mese Anno)","note":"nota generale per il cliente al tu, oppure stringa vuota per tenere quella della base","days":[{"from":indice della giornata della base,"n":"nome della giornata","p":grammi proteine,"c":grammi carboidrati,"f":grammi grassi,"note":""}],"avoid":["alimenti o parole da togliere per intolleranze/gusti, vuoto se niente"]}}. Da 1 a 6 giornate.`;
    let o = null, r = null;
    for (let k = 0; k < 2 && !o; k++) { if (k && left() < 30000) break; try { r = await ask(mp + (k ? '\nIMPORTANTE: solo JSON valido.' : ''), 1800); o = parse(r.text); if (!o || !o.meal || !o.meal.base) o = null; } catch (e) { if (e.code === 'BYOK_BLOCKED' || e.code === 'NO_APP_AI') throw e; o = null; } }
    if (!o) return null;
    const cn = String(b.client_name || '').slice(0, 80);
    if (o.meal.name && cn) o.meal.name = String(o.meal.name).replace(/il cliente \(nome non inviato\)|Cliente \d+|Nome Cognome/gi, cn);
    const { plan, base, removed } = buildMeal(bases, o.meal, cn, { breakfast: wantBreakfast, avoid: /vongol/i.test(String(b.request || '')) ? ['vongole', 'vongola'] : [] }); if (wantBreakfast && breakfastOf(plan) < wantBreakfast) throw new Error('piano incompleto: colazioni ' + breakfastOf(plan) + '/' + wantBreakfast + ', nessuna bozza dichiarata creata');
    plan.built = true;
    const t = tidy({ type: 'meal', summary: String(o.summary || ''), attenzione: String(o.attenzione || ''), meal: plan }, lib, progs);
    t.summary += ` Base: «${base.name}»${removed ? `, tolti ${removed} alimenti da evitare` : ''}. Giornate: ${plan.days.map(d => `${d.n} ${d.kcal} kcal`).join(' · ')}.`;
    return { ...t, model: r && r.model };
  }
  // Tempo: la funzione ha 120 s (vercel.json). Ogni chiamata AI riceve il tempo che resta, così non si arriva mai al 504.
  const T0 = Date.now(), left = () => 108000 - (Date.now() - T0);
  const st = {}; // se l'AI personale va in timeout una volta, le altre chiamate di questa richiesta vanno subito all'AI dell'app
  const reqStr = String(b.request || '').trim();
  const showSources = b.showSources === true || wantsSources([{ role: 'user', content: reqStr }]);
  const postText = async (o, ev) => {
    if (!o || o.type !== 'text' || !o.text) return o;
    let txt = validateScienceText(String(o.text).replace(/\\n/g, '\n'), ev, { showSources });
    if (await isOwner(token).catch(() => false)) txt = appendRequestedVideos(txt, reqStr);
    return { ...o, text: txt };
  };
  const ask = (content, maxTokens) => ping ? appComplete({ system, messages: [{ role: 'user', content }], json: true, maxTokens, ms: left(), quality: true, showSources })
    : aiComplete(token, { system, messages: [{ role: 'user', content }], json: true, maxTokens, budget: left(), st, noFree: true, quality: true, showSources }); // mai il router gratuito di OpenRouter (20/12)
  try {
    const want = { meal: 'meal', workout: 'workout', supp: 'supp' }[b.kind];
    if (want === 'workout') { const o = await workoutSplit(); return res.json(ping ? { ...o, ms: Date.now() - T0 } : o); }
    if (want === 'meal' && MTH) { const o = await mealFromBase(); if (o) return res.json(ping ? { ...o, ms: Date.now() - T0 } : o); }
    let r = await ask(prompt, 6000), o = null;
    try { o = tidy(parse(r.text), lib, progs); } catch (e) { o = null; }
    if ((!o || (want && o.type !== want)) && left() > 35000) { // secondo tentativo solo se c'è ancora tempo
      r = await ask(prompt + `\n\nIMPORTANTE: rispondi con il JSON completo e valido, type "${want || 'meal'}", pasti brevi (note di massimo 160 caratteri).`, 6000);
      o = tidy(parse(r.text), lib, progs);
    }
    if (!o || (want && o.type !== want)) throw new Error('risposta incompleta o tipo errato, nessuna bozza dichiarata creata'); if (want === 'workout' && wantSessions && (o.workouts || []).length !== wantSessions) throw new Error('programma incompleto: ' + (o.workouts || []).length + '/' + wantSessions + ' sedute'); if (want === 'meal' && wantBreakfast && breakfastOf(o.meal) < wantBreakfast) throw new Error('piano incompleto: colazioni ' + breakfastOf(o.meal) + '/' + wantBreakfast); if (want === 'supp' && !(o.supp && o.supp.items || []).length) throw new Error('integrazione vuota');
    o = await postText(o, r.science);
    return res.json({ ...o, model: r.model, ...(ping ? { ms: Date.now() - T0 } : {}) }); }
  catch (e) {
    if (e.code === 'BYOK_BLOCKED') return res.status(403).json({ error: e.message });
    if (e.code !== 'NO_APP_AI') return res.status(502).json({ error: 'AI non disponibile: ' + String(e.message || e).slice(0, 160) });
    if (await isOwner(token).catch(() => false)) return res.status(502).json({ error: 'AI gratuita owner temporaneamente non disponibile: nessun gateway a quota usato, riprova; la ripresa non duplica' });
    // NO_APP_AI non-owner: si prova il gateway qui sotto
  }
  let last = null;
  const sci = await withScience(system, [{ role: 'user', content: prompt }]); system = sci.system;
  for (const model of MODELS) {
    try {
      const r = await generateText({ model, system, messages: [{ role: 'user', content: prompt }], maxOutputTokens: 6000, providerOptions: { gateway: { disallowPromptTraining: true } } });
      const o = tidy(parse(validateScienceText(r.text, sci.evidence)), lib, progs);
      return res.json({ ...o, model, science: sci.evidence });
    } catch (e) { last = e; }
  }
  res.status(502).json({ error: 'AI non disponibile' + (last ? ': ' + String(last.message || last).slice(0, 160) : '') });
}
