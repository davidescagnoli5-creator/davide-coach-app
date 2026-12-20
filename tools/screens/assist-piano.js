// Dave capisce la richiesta prima di agire (Davide 20/12: "Dave è estremamente stupido"): node tools/screens/assist-piano.js
// Caso vero: "crea un macrociclo a blocchi 4 accumulo + 4 intensificazione + 4 realizzazione per Davide Scagnoli, in bozza, avvertimi"
// con l'editor di un esercizio aperto dietro → Dave aveva scritto la descrizione dell'esercizio e toccato Salva.
// A) piano della richiesta (web/api/_plan.mjs): intento, blocchi, bozza, "avvisami" ≠ invio, finestra ignorata, azioni fuori contesto tolte
// B) nel browser: generate con blocks → 3 mesocicli in fila nello stesso macrociclo, in Bozze, messaggio "Pronto"; "avvisami" non invia al cliente
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ERR ') + m); if (!c) fail++; };
const ACC = '00000000-0000-4000-8000-000000000201';
const ASK = 'Crea un programma di allenamento da otto settimane anzi no un programma di allenamento composto da un macrociclo a blocchi di cui quattro settimane di accumulo quattro di intensificazioni e 4 di realizzazione per Davide spagnoli mettilo in bozza e Avvertimi Appena è pronto';
(async () => {
  const { intent, enforce, planText } = await import('../../web/api/_plan.mjs');
  // A) piano della richiesta
  const P = intent(ASK, { dialog: 'Modifica esercizio\nSquat con anello di supporto' });
  ok(P.create && P.kinds.join() === 'workout', 'A intento: creare un programma di allenamento');
  ok(P.blocks.length === 3 && P.blocks.map(b => b.phase + b.weeks).join() === 'acc4,int4,real4', 'A blocchi: ' + P.blocks.map(b => b.name + ' ' + b.weeks).join(', '));
  ok(P.draft && P.notify && !P.screen, 'A bozza, "avvertimi" = avviso al professionista, la finestra aperta non c\'entra');
  const data = { cliente_della_richiesta: 'c3 · Davide Scagnoli: è il cliente nominato nella richiesta' };
  ok(/MACROCICLO A BLOCCHI/.test(planText(P, data)) && /ignorali/.test(planText(P, data)), 'A il modello riceve il piano (blocchi e finestra da ignorare)');
  const bad = enforce({ reply: 'Ho inserito la descrizione tecnica dell\'esercizio e salvato le modifiche.', actions: [{ t: 'ui', do: 'set', ref: 2, value: 'Squat con anello di supporto: mantieni il busto dritto' }, { t: 'ui', do: 'click', ref: 5, label: 'Salva' }], more: false }, P, data, ASK, 5);
  ok(!bad.actions.some(a => a.t === 'ui'), 'A la risposta sbagliata del 20/12 perde le azioni sulla finestra (descrizione e Salva)');
  const g = bad.actions.find(a => a.t === 'generate');
  ok(g && g.client === 'c3' && g.kind === 'workout' && g.blocks.length === 3 && !g.send && g.notify, 'A al loro posto: generate workout su c3 con i 3 blocchi, senza invio, con avviso');
  ok(/Ti avviso/.test(bad.reply) && !/descrizione/.test(bad.reply), 'A risposta onesta: ' + bad.reply);
  const okDlg = intent('in questo esercizio scrivi nella descrizione: busto dritto. Poi salva', { dialog: 'Modifica esercizio\nSquat' });
  const kept = enforce({ reply: 'Scrivo', actions: [{ t: 'ui', do: 'set', ref: 2, value: 'busto dritto' }, { t: 'ui', do: 'click', ref: 5, label: 'Salva' }] }, okDlg, {}, 'x', 5);
  ok(okDlg.screen && kept.actions.length === 2, 'A se la richiesta parla della finestra, le azioni sulla finestra restano');
  const q = intent('quante sedute ha il programma di Mario?'); ok(!q.create, 'A una domanda non diventa una creazione');
  const t3 = intent('crea per Paolo un programma full body, un piano alimentare da 2500 kcal e l\'integrazione, avvisami quando hai finito');
  ok(t3.create && ['workout', 'meal', 'supp'].every(k => t3.kinds.includes(k)) && t3.notify, 'A tre piani insieme riconosciuti, con avviso');
  const ed = intent('togli il leg curl da Upper 1'); ok(!ed.create, 'A un ritocco non diventa una creazione');
  ok(!intent('Inviagli un messaggio per il programma di allenamento che lo descriva e capisca come sono impostati').create, 'A "come sono impostati" non è un ordine di creare');
  const sn = enforce({ reply: 'x', actions: [{ t: 'generate', client: 'c3', kind: 'workout', send: false, blocks: [{ name: 'Mesociclo 1', weeks: 4 }, { name: 'Mesociclo 2', weeks: 4 }] }, { t: 'generate', client: 'c3', kind: 'meal', blocks: [{ name: 'Fase', weeks: 4 }] }] }, { ...intent('fai tutto, piano alimentare con 180 g di proteine'), send: true }, { cliente_della_richiesta: 'c3 · Luca' }, 'x', 0);
  ok(sn.actions.every(a => a.send === true), 'A "crea e inviaglielo" poi "fai tutto": i piani vanno al cliente');
  ok(sn.actions.every(a => !a.blocks), 'A blocchi inventati dal modello (non chiesti) tolti');
  const sp = enforce({ reply: 'x', actions: [{ t: 'send_plan', client: 'c1', bozze: ['bw1'] }] }, intent('crea il programma e inviaglielo'), { cliente_della_richiesta: 'c1 · Luca' }, 'x', 0);
  ok(!sp.actions.some(a => a.t === 'generate'), 'A invio delle bozze: nessun piano rigenerato');

  // B) nel browser
  const srv = await serve(8900 + Math.floor(Math.random() * 90)); const origin = `http://localhost:${srv.address().port}`; const b = await chromium.launch();
  const p = await page(b, { role: 'pro', w: 1440, h: 900, extra: (role, { PRO, CL }) => ({ profiles: [
    { id: PRO, role: 'pro', name: 'Davide Scagnoli' },
    ...['Alessandra Pilloni', 'Paolo Perugini'].map((n, i) => ({ id: CL(i), role: 'client', name: n, pro_id: PRO, info: {} })),
    { id: ACC, role: 'client', name: 'Davide Scagnoli', pro_id: PRO, info: {} }] }) });
  let bodies = [], reply = null; const rows = [], msgs = [], gens = [], drafts = [];
  await p.route(/\/api\/coach/, r => { const j = JSON.parse(r.request().postData() || '{}'); bodies.push(j); const k = (j.data.clienti.find(c => /account cliente/.test(c.nome)) || {}).key; r.fulfill({ json: reply ? reply(k, j) : { reply: 'ok', actions: [] } }); });
  await p.route(/\/api\/generate/, r => { const j = JSON.parse(r.request().postData()); gens.push(j); const ph = (j.request.match(/crea SOLO il blocco \d+ di \d+: "([^"]+)"/) || [])[1] || '';
    r.fulfill({ json: j.kind === 'meal' ? { type: 'meal', meal: { kcal: 2500, p: 180, c: 280, f: 75, meals: [{ n: 'Pranzo', p: 50, c: 80, f: 20, kcal: 700 }] }, summary: 'ok' } : { type: 'workout', program: 'Macrociclo - UOMO - Intermedio - 2xweek | Davide Scagnoli - Dicembre 2026', phase: 'x', workouts: [{ name: 'Upper ' + ph, weeks: 9, items: [{ ex: null, new: { name: 'Panca piana', muscle: 'Petto', equipment: 'Bilanciere' }, sets: 4, reps: '8', rest: 120 }] }, { name: 'Lower ' + ph, weeks: 9, items: [{ ex: null, new: { name: 'Squat', muscle: 'Gambe', equipment: 'Bilanciere' }, sets: 4, reps: '6', rest: 150 }] }], summary: 'ok' } }); });
  await p.route(/\/rest\/v1\/workouts/, r => { if (r.request().method() === 'POST') { const d = JSON.parse(r.request().postData() || '{}'); (Array.isArray(d) ? d : [d]).forEach(x => rows.push(x)); return r.fulfill({ status: 201, json: [] }); } return r.fallback(); });
  await p.route(/\/rest\/v1\/messages/, r => { if (r.request().method() === 'POST') msgs.push(JSON.parse(r.request().postData() || '{}')); return r.fallback(); });
  await p.route(/\/rest\/v1\/plan_drafts/, r => { if (r.request().method() === 'POST') { drafts.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ status: 201, json: [{ id: 9 }] }); } return r.fallback(); });
  await p.route(/\/rest\/v1\/exercises/, r => { if (r.request().method() === 'POST') { const d = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ status: 201, json: { id: 900 + Math.floor(Math.random() * 99), ...d } }); } return r.fallback(); });
  await p.goto(`${origin}/#dashboard`); await p.waitForTimeout(3000);
  await p.evaluate(() => { ASSIST.open(null); const t = ASSIST._tasks(); t.length = 0; });
  // la finestra di un esercizio aperta dietro a Dave, come nello screenshot
  await p.evaluate(() => { const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.id = 'fintoEx'; d.style.cssText = 'position:fixed;left:20px;top:80px;z-index:50;background:#fff;padding:10px'; d.innerHTML = '<h2>Modifica esercizio</h2><label>Nome<input value="Squat con anello di supporto"></label><label>Descrizione tecnica<textarea></textarea></label><button>Annulla</button><button>Salva</button>'; document.body.appendChild(d); });
  reply = k => ({ reply: 'Creo il programma (macrociclo) in Bozze. Ti avviso qui appena è pronto.', actions: [{ t: 'generate', client: k, kind: 'workout', request: ASK, blocks: [{ name: 'Blocco di Accumulo', weeks: 4, phase: 'acc' }, { name: 'Blocco di Intensificazione', weeks: 4, phase: 'int' }, { name: 'Blocco di Realizzazione', weeks: 4, phase: 'real' }], notify: true }], more: false });
  await p.evaluate(t => ASSIST.ask(t), ASK); await p.waitForTimeout(6000);
  const sc = (bodies[0] || {}).screen || {};
  ok(sc.dlgN >= 4 && /Modifica esercizio/.test(sc.dialog || ''), 'B il server sa quanti elementi sono della finestra aperta (dlgN ' + sc.dlgN + ')');
  ok(gens.length === 3 && gens.every(x => x.client_id === ACC && x.kind === 'workout'), 'B tre generazioni, una per blocco, sull\'account cliente (' + gens.length + ')');
  ok(/blocco 2 di 3/.test((gens[1] || {}).request || '') && /Blocco precedente/.test((gens[1] || {}).request || ''), 'B il blocco 2 sa com\'era il blocco 1 (stesso split)');
  const sd = [...new Set(rows.map(r => r.start_date))];
  const dd = sd.map(x => Date.parse(x)); const gap = dd.length === 3 ? [(dd[1] - dd[0]) / 864e5, (dd[2] - dd[1]) / 864e5] : [];
  ok(rows.length === 6 && gap.join() === '28,28', 'B 6 sedute (2 per blocco), blocchi in fila ogni 4 settimane: ' + sd.join(' → '));
  ok(rows.every(r => r.weeks === 4), 'B ogni blocco dura 4 settimane (il modello ne aveva scritte 9)');
  const mid = rows[0] && rows[0].cycle && rows[0].cycle.macro && rows[0].cycle.macro.id;
  ok(mid && rows.every(r => r.cycle.macro.id === mid) && rows.map(r => r.cycle.meso.i).join() === '0,0,1,1,2,2', 'B stesso macrociclo, mesocicli 1-2-3');
  ok(rows.map(r => r.cycle.meso.name).filter((x, i, a) => a.indexOf(x) === i).join() === 'Blocco di Accumulo,Blocco di Intensificazione,Blocco di Realizzazione', 'B nomi delle fasi come nel metodo');
  ok(rows.every(r => r.archived === true && r.cycle.st === 'draft'), 'B tutto in Bozze: il cliente non vede niente');
  ok(new Set(rows.map(r => r.cycle.prog)).size === 1, 'B un solo nome di programma per i 3 blocchi');
  ok(!msgs.length, 'B nessun messaggio al cliente');
  const S = await p.evaluate(() => (ASSIST._tasks()[0] || { msgs: [] }).msgs.filter(m => m.r === 's').map(m => m.x));
  ok(S.some(x => /^✅ Pronto: il programma di allenamento di Davide Scagnoli · macrociclo di 12 settimane/.test(x)), 'B messaggio "Pronto" a fine lavoro: ' + (S.find(x => /Pronto/.test(x)) || S.join(' | ')).slice(0, 160));
  const exInput = await p.evaluate(() => document.querySelector('#fintoEx textarea').value);
  ok(exInput === '', 'B la descrizione dell\'esercizio aperto resta vuota');
  // "avvisami" non è un invio: il piano resta in bozza anche se il modello mette send:true
  await p.evaluate(() => { document.getElementById('fintoEx').remove(); const t = ASSIST._tasks(); t.length = 0; }); bodies = []; msgs.length = 0; drafts.length = 0; gens.length = 0;
  reply = () => ({ reply: 'Creo il piano', actions: [{ t: 'generate', client: 'c1', kind: 'meal', request: 'piano 2500 kcal', send: true }], more: false });
  await p.evaluate(() => ASSIST.ask('prepara un piano alimentare da 2500 kcal per Alessandra Pilloni e avvisami quando è pronto')); await p.waitForTimeout(4000);
  ok(gens.length === 1 && !msgs.length, '"avvisami": nessun messaggio al cliente (' + msgs.length + ')');
  ok(drafts.length === 1, '"avvisami": il piano va in Bozze (' + drafts.length + ')');
  ok(!(p._errs || []).length, 'nessun errore JS ' + (p._errs || []).join(' | ').slice(0, 200));
  await b.close(); srv.close(); console.log(fail ? `${fail} ERRORI` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
