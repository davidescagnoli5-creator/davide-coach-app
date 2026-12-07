/* Lezioni brevi sul comportamento (idea presa da Noom): una al giorno, 2-3 minuti, una domanda e un compito.
   Le lezioni di base sono qui sotto; il coach può nasconderle e scriverne di sue (tabelle lessons, lesson_cfg, lesson_done, step 25).
   Cliente: sezione "Lezioni" + card "Lezione di oggi" in Oggi. Coach: sezione "Lezioni" (scrive, nasconde, vede chi le ha fatte). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const para = t => String(t || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

  // [chiave, titolo, testo, compito, domanda, risposte, indice giusto]
  const BASE = [
    ['b01', 'Prima i dati, poi le decisioni', 'Il primo mese non serve a cambiare tutto. Serve a capire da dove parti: quanto mangi davvero, quanto dormi, quanti passi fai, come si muove il peso.\n\nSenza questi numeri ogni modifica è un tentativo alla cieca. Con due settimane di diario e di pesate il coach vede cosa funziona e cosa no, e le correzioni diventano piccole e precise.', 'Oggi segna nel diario tutto quello che mangi, anche il caffè zuccherato e l\'assaggio mentre cucini.', 'Perché le prime settimane si raccolgono dati prima di cambiare il piano?', ['Perché le diete funzionano solo dopo un mese', 'Per correggere sui numeri veri e non a sensazione', 'Per abituarsi a soffrire'], 1],
    ['b02', 'Il peso di un giorno non dice niente', 'Da un giorno all\'altro il peso può muoversi di 1-2 kg per acqua, sale, carboidrati, intestino e ciclo. Un chilo di grasso sono circa 7.700 kcal: non lo prendi con una pizza.\n\nConta la tendenza: la media di più pesate nella stessa settimana, fatte la mattina a digiuno dopo il bagno. Per questo l\'app guarda la linea, non il numero di oggi.', 'Pesati domani mattina a digiuno, dopo il bagno, prima di bere. Poi rifallo almeno 3 volte questa settimana.', 'Ieri sera pizza, stamattina +1,2 kg. Cos\'è successo?', ['Ho preso più di un chilo di grasso', 'È soprattutto acqua e contenuto intestinale', 'La bilancia è rotta'], 1],
    ['b03', 'Proteine a ogni pasto', 'Le proteine saziano più di carboidrati e grassi e proteggono il muscolo quando mangi meno. La quota del tuo piano è più facile da raggiungere se la dividi: 25-40 g a pasto invece di tutto a cena.\n\nEsempi da 30 g circa: 120 g di petto di pollo, 200 g di yogurt greco più 1 misurino di whey, 4 albumi più 2 uova, 150 g di tonno al naturale sgocciolato.', 'Controlla la colazione di domani: c\'è una fonte di proteine? Se no, aggiungi yogurt greco, uova o affettato magro.', 'Perché dividere le proteine nei pasti?', ['È più facile arrivare alla quota e tiene a bada la fame', 'Il corpo assorbe solo 10 g alla volta', 'Non cambia niente'], 0],
    ['b04', 'La fame non è un\'emergenza', 'Durante un deficit un po\' di fame è normale, soprattutto prima dei pasti. Non è un segnale di pericolo: arriva a ondate e passa in 15-20 minuti.\n\nPrima di mangiare fuori programma: bevi un bicchiere d\'acqua, aspetta 15 minuti, chiediti se mangeresti una mela. Se sì è fame vera e anticipi il pasto o lo spuntino del piano. Se vuoi solo i biscotti, è voglia.', 'La prossima volta che hai fame fuori orario fai la prova della mela e scrivi nel diario com\'è andata.', 'Hai voglia di cioccolato ma una mela non la mangeresti. Che cos\'è probabilmente?', ['Fame vera', 'Voglia, non fame', 'Carenza di magnesio'], 1],
    ['b05', 'Tutto o niente: la trappola', 'Una cena fuori piano non rovina la settimana. La rovina il pensiero "ormai è andata, ricomincio lunedì", che trasforma 800 kcal in più in 4.000.\n\nLa regola è una: il pasto dopo torna normale. Non salti la colazione per compensare e non fai il doppio di cardio. Una settimana fatta all\'80% batte una settimana perfetta seguita da tre di pausa.', 'Scrivi qui la frase che userai la prossima volta che sgarri: per esempio "il prossimo pasto è normale".', 'Sabato sera hai sforato. Domenica cosa fai?', ['Digiuno fino a cena', 'Riprendo il piano dal primo pasto', 'Ricomincio lunedì'], 1],
    ['b06', 'Il sonno sposta la fame', 'Dopo una notte da 5 ore molte persone mangiano 200-400 kcal in più il giorno dopo, quasi senza accorgersene: più fame, più voglia di dolci, meno forza di volontà.\n\nOrario di sveglia fisso, camera buia e fresca, schermi lontani nell\'ultima mezz\'ora e caffè non dopo le 14-15 sono le leve che contano di più.', 'Stasera metti la sveglia del "vado a letto" 30 minuti prima dell\'orario a cui vuoi dormire.', 'Dopo una notte corta cosa succede più spesso?', ['Si ha meno fame', 'Si mangia di più e si scelgono cibi più calorici', 'Si dimagrisce di più'], 1],
    ['b07', 'I passi sono il cardio che non pesa', 'Il movimento di tutti i giorni (passi, scale, stare in piedi) brucia più dell\'allenamento per la maggior parte delle persone, e cala da solo quando sei a dieta: ti muovi meno senza accorgertene.\n\nUn obiettivo di passi fisso tiene stabile il dispendio. 8.000-10.000 passi sono circa 300-400 kcal per una persona di 80 kg.', 'Guarda la media dei passi dell\'ultima settimana e alzala di 1.000 per i prossimi 7 giorni.', 'Perché il coach ti dà un obiettivo di passi anche se ti alleni?', ['Perché a dieta ci si muove meno senza accorgersene', 'Perché camminare fa crescere i muscoli', 'Perché l\'allenamento non conta'], 0],
    ['b08', 'L\'ambiente decide per te', 'Se i biscotti sono sul tavolo li mangi. Se sono chiusi in un mobile in alto ne mangi meno. Non è debolezza: è quanta fatica serve.\n\nRendi facile quello che vuoi fare e difficile il resto: frutta lavata in vista, porzioni già divise, snack fuori casa invece che in dispensa, borraccia sulla scrivania.', 'Sposta oggi una cosa: un cibo tentatore fuori vista, o un cibo del piano in vista.', 'Qual è il modo più efficace per mangiare meno dolci?', ['Contare sulla forza di volontà', 'Non comprarli o tenerli fuori vista', 'Mangiarli solo la sera'], 1],
    ['b09', 'Pianificare il weekend', 'Lunedì-venerdì il piano regge per la routine. Sabato e domenica saltano gli orari, arrivano aperitivi e pranzi lunghi: è lì che si perde la media della settimana.\n\nIl venerdì decidi quale pasto sarà libero, sposta lì una parte delle calorie (meno grassi a pranzo, più verdure), e tieni le proteine a colazione e cena.', 'Venerdì scrivi nel diario quale pasto del weekend sarà quello libero.', 'Qual è una strategia utile per il weekend?', ['Scegliere prima il pasto libero e tenere normali gli altri', 'Non uscire più', 'Mangiare libero tutto il weekend e digiunare lunedì'], 0],
    ['b10', 'L\'alcol conta (anche se non lo segni)', 'Un grammo di alcol sono 7 kcal. Uno spritz ne ha circa 150-200, una birra media 200, un calice di vino 100-120. Due drink sono un piccolo pasto, e in più abbassano i freni su quello che mangi dopo e peggiorano il sonno.\n\nNon serve eliminarlo: serve contarlo e scegliere. Un drink lento, acqua tra un bicchiere e l\'altro, niente patatine dell\'aperitivo.', 'Se questa settimana bevi, segna il drink nel diario come un alimento.', 'Quante kcal ha circa uno spritz?', ['30', '150-200', '600'], 1],
    ['b11', 'Mangiare piano', 'Il segnale di sazietà arriva al cervello dopo 15-20 minuti. Se finisci il piatto in 5, mangi prima che arrivi.\n\nPosa la forchetta tra un boccone e l\'altro, niente telefono a tavola, comincia dalle verdure. Non cambia le calorie del piano ma cambia quanto ti senti pieno.', 'A cena oggi fai durare il pasto almeno 15 minuti: guarda l\'orologio a inizio e fine.', 'Perché mangiare lentamente aiuta?', ['Perché la sazietà arriva dopo 15-20 minuti', 'Perché si bruciano più calorie masticando', 'Non aiuta'], 0],
    ['b12', 'Stallo: cosa controllare', 'Se il peso di tendenza è fermo da 2-3 settimane, prima di tagliare controlla tre cose: il diario è completo (condimenti, assaggi, weekend)? I passi sono calati? Dormi meno o sei sotto stress (più ritenzione)?\n\nSpesso lo stallo è fatto di porzioni stimate a occhio e weekend non segnati. I macro adattivi correggono le calorie solo quando i dati sono completi.', 'Per 3 giorni pesa anche olio e condimenti con la bilancia da cucina.', 'Il peso è fermo da 10 giorni. Prima cosa da fare?', ['Tagliare 500 kcal', 'Verificare che diario e passi siano completi', 'Smettere di pesarsi'], 1],
    ['b13', 'Le abitudini battono la motivazione', 'La motivazione va e viene: lunedì ce n\'è tanta, giovedì poca. Le abitudini restano quando la motivazione manca.\n\nAttacca il nuovo comportamento a uno che fai già: "dopo il caffè del mattino mi peso", "dopo cena preparo il pranzo di domani". Piccolo, sempre alla stessa ora, nello stesso posto.', 'Scegli un\'abitudine del piano e attaccala a qualcosa che fai già ogni giorno. Scrivila così: dopo ___ faccio ___.', 'Cosa rende più probabile mantenere un comportamento?', ['Aspettare di essere motivati', 'Legarlo a un\'abitudine che hai già', 'Farlo solo quando hai tempo'], 1],
    ['b14', 'Mangiare per stress', 'Lo stress alza la voglia di cibi dolci e grassi perché danno sollievo rapido. Il problema non è il cibo: è che diventa l\'unico modo per staccare.\n\nPrepara un\'alternativa da 10 minuti per i momenti difficili: camminata, doccia, telefonata, 5 minuti di respirazione lenta (4 secondi dentro, 6 fuori). Poi, se vuoi ancora mangiare, mangi con calma qualcosa del piano.', 'Scrivi la tua alternativa da 10 minuti e tienila nelle note del telefono.', 'Quando hai voglia di mangiare per stress, cosa fai prima?', ['Un\'attività da 10 minuti che ti fa staccare', 'Mangio subito per togliermi il pensiero', 'Mi peso'], 0],
    ['b15', 'Fuori a cena senza ansia', 'Al ristorante scegli una proteina come piatto principale (pesce, carne, legumi), aggiungi verdure e decidi prima se prendere il pane, il dolce o il vino: uno dei tre, non tutti.\n\nI condimenti fanno la differenza: chiedi l\'olio a parte quando puoi. Poi segna il pasto nel diario con una stima: meglio una stima che un buco.', 'La prossima cena fuori: scegli uno tra pane, dolce e vino prima di sederti.', 'Quale regola semplice aiuta al ristorante?', ['Ordinare solo insalata', 'Proteina + verdure e uno solo tra pane, dolce e vino', 'Saltare il pranzo per risparmiare'], 1],
    ['b16', 'Idratazione', 'Una disidratazione anche lieve abbassa la performance in allenamento e viene spesso scambiata per fame. Un riferimento pratico: 30-35 ml per kg di peso al giorno, di più se fa caldo o sudi molto.\n\nIl controllo più semplice è il colore delle urine: giallo chiaro va bene, scuro vuol dire che devi bere di più.', 'Riempi una borraccia la mattina e segna quante volte la finisci oggi.', 'Un modo semplice per capire se bevi abbastanza?', ['Il colore delle urine', 'La sete a fine giornata', 'Il peso della sera'], 0],
    ['b17', 'Forza prima di tutto', 'Quando mangi meno, l\'allenamento con i pesi dice al corpo di tenere il muscolo. Senza, una parte del peso perso è muscolo: il risultato è un corpo più piccolo ma non più tonico, e un dispendio più basso.\n\nL\'obiettivo in dieta è mantenere i carichi. Se riesci a mantenere i numeri, stai perdendo grasso.', 'Nel prossimo allenamento segna carichi e ripetizioni di ogni serie.', 'Perché allenarsi con i pesi mentre si dimagrisce?', ['Per bruciare più calorie della corsa', 'Per mantenere il muscolo mentre scende il grasso', 'Non serve in dieta'], 1],
    ['b18', 'Le foto e le misure vedono quello che la bilancia non vede', 'Chi inizia ad allenarsi può perdere grasso e mettere muscolo insieme: il peso si muove poco, il corpo cambia. Per questo servono altri segnali: circonferenza vita, foto, come vanno i pantaloni, i carichi in palestra.\n\nFoto ogni 2-4 settimane, stessa luce, stessa ora, stessa posa: frontale, laterale, schiena.', 'Fai le foto di oggi (frontale, laterale, schiena) e caricale nei progressi.', 'Il peso è fermo ma la vita è scesa di 2 cm. Cosa significa?', ['Che non sta funzionando', 'Che probabilmente stai perdendo grasso e tenendo muscolo', 'Che il metro è sbagliato'], 1],
    ['b19', 'Il diario non è un giudizio', 'Il diario serve a capire, non a dare voti. Una giornata andata male segnata vale più di una giornata perfetta inventata: è quella che spiega perché il peso non scende.\n\nSe un giorno salta, il giorno dopo riparti. Il coach legge medie e andamenti, non cerca colpe.', 'Se c\'è un giorno di questa settimana che non hai segnato, scrivi almeno una stima.', 'A cosa serve davvero il diario?', ['A capire cosa succede e correggere', 'A far vedere al coach che sei bravo', 'A sentirti in colpa'], 0],
    ['b20', 'Pausa dalla dieta', 'Dopo 8-12 settimane di deficit, 1-2 settimane alle calorie di mantenimento possono aiutare: più energia, allenamenti migliori, meno fame, testa più leggera. Non è un passo indietro: il grasso perso non torna se mangi al mantenimento.\n\nLa pausa la decide il coach in base ai dati: diario, sonno, recupero e carichi.', 'Guarda il tuo recupero in Salute: se è basso da una settimana, scrivilo al coach.', 'Durante una pausa al mantenimento cosa succede al grasso perso?', ['Torna tutto', 'Resta perso: mangi quanto consumi', 'Raddoppia'], 1],
    ['b21', 'Fibre e verdure', 'Le verdure danno volume con poche calorie: 300 g di verdure sono 60-100 kcal e riempiono il piatto. Le fibre (verdure, legumi, frutta, cereali integrali) rallentano la digestione e tengono sazi più a lungo.\n\nUn riferimento: 25-35 g di fibre al giorno, metà piatto di verdure a pranzo e cena.', 'Oggi a pranzo e a cena metà piatto di verdure.', 'Perché le verdure aiutano quando si mangia meno?', ['Danno volume e sazietà con poche calorie', 'Bruciano i grassi', 'Hanno molte proteine'], 0],
    ['b22', 'Il "perché" che regge', 'Nei momenti difficili "voglio perdere 5 kg" regge poco. Regge di più un motivo concreto: salire le scale senza fiatone, giocare con i figli, sentirsi a proprio agio al mare, valori migliori negli esami.\n\nScrivilo con parole tue e tienilo dove lo vedi.', 'Scrivi il tuo perché in una frase e mandalo al coach in chat.', 'Quale motivazione regge meglio nel tempo?', ['Un numero sulla bilancia', 'Un motivo concreto e personale', 'Una scadenza tra 2 settimane'], 1],
    ['b23', 'Mantenere è un\'abilità', 'Molte persone riprendono il peso perso perché la dieta finisce di colpo. Il mantenimento si costruisce: si risale piano con le calorie, si tengono le abitudini (proteine, passi, pesate), si continua a guardare la tendenza.\n\nUn margine di ±1,5 kg intorno al peso obiettivo è normale. Oltre, si torna per 2 settimane alle regole del dimagrimento.', 'Scrivi le 3 abitudini che vuoi tenere anche quando il percorso sarà finito.', 'Cosa aiuta a non riprendere il peso?', ['Tornare subito a mangiare come prima', 'Risalire piano e tenere le abitudini', 'Smettere di pesarsi'], 1],
    ['b24', 'Chiedere aiuto prima', 'Il coach è più utile quando le cose iniziano a scivolare, non dopo tre settimane di silenzio. Una settimana storta raccontata il martedì si sistema con una modifica piccola.\n\nScrivi quando: salti più di 2 allenamenti, il diario si svuota, la fame è alta per giorni, cambia qualcosa al lavoro o in famiglia.', 'Se questa settimana c\'è qualcosa che non va, scrivilo al coach oggi.', 'Quando conviene scrivere al coach?', ['Solo quando va tutto bene', 'Appena le cose iniziano a scivolare', 'Mai, devo cavarmela da solo'], 1]
  ].map(x => ({ key: x[0], title: x[1], body: x[2], action: x[3], quiz: { q: x[4], a: x[5], ok: x[6] }, base: true }));

  let L = null;
  async function load() {
    const { sb, me, prof } = dc(); const pro = isPro(); const pid = pro ? me.id : prof && prof.pro_id;
    const [own, cfg, done] = await Promise.all([
      pid ? sb.from('lessons').select('*').eq('pro_id', pid).order('pos').order('id') : { data: [] },
      pid ? sb.from('lesson_cfg').select('*').eq('pro_id', pid).maybeSingle() : { data: null },
      pro ? sb.from('lesson_done').select('client_id,lesson_key,answer,done_at').limit(5000) : sb.from('lesson_done').select('*').eq('client_id', me.id)
    ]);
    const err = [own, done].map(r => r && r.error && r.error.message).find(Boolean); if (err) throw new Error(err);
    const hidden = new Set(((cfg.data || {}).hidden) || []);
    const mine = (own.data || []).map(x => ({ key: 'c' + x.id, id: x.id, title: x.title, body: x.body, action: x.action, quiz: x.quiz, active: x.active, pos: x.pos }));
    L = { mine, hidden, done: done.data || [], all: BASE.filter(b => pro || !hidden.has(b.key)).concat(mine.filter(m => pro || m.active)) };
    return L;
  }
  // cliente: la lezione di oggi è la prima non fatta; se ne hai già fatta una oggi la prossima arriva domani
  function today(X) {
    const doneK = new Set(X.done.map(d => d.lesson_key)), td = iso(new Date());
    const doneToday = X.done.filter(d => iso(d.done_at) === td);
    const next = X.all.find(l => !doneK.has(l.key) && !X.hidden.has(l.key));
    return { next, doneToday: doneToday.length, total: X.all.filter(l => !X.hidden.has(l.key)).length, ndone: X.all.filter(l => doneK.has(l.key)).length, lastToday: doneToday.length ? X.all.find(l => l.key === doneToday[doneToday.length - 1].lesson_key) : null };
  }

  const main = document.querySelector('main');
  if (main) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-lezioni"><div id="lzBox"><h1>Lezioni</h1></div></section>');
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  [$('side'), $('tabs')].forEach(nav => { if (!nav || nav.querySelector('a[data-k="lezioni"]')) return; const a = document.createElement('a'); a.href = '#lezioni'; a.dataset.k = 'lezioni'; a.innerHTML = ICON + 'Lezioni'; a.hidden = true; const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); });
  document.head.insertAdjacentHTML('beforeend', `<style>
#lzBox{display:grid;gap:14px}.lzC{border:1px solid var(--line);border-radius:16px;padding:16px;background:var(--bg);display:grid;gap:10px}.lzC h2,.lzC h3{margin:0}.lzC p{margin:0;line-height:1.55}
.lzBar{height:8px;border-radius:6px;background:var(--ice);overflow:hidden}.lzBar b{display:block;height:100%;background:var(--blu)}
.lzQ{display:grid;gap:6px}.lzQ button{text-align:left;border:1.5px solid var(--line);background:var(--bg);border-radius:12px;padding:10px 12px;font-size:15px;cursor:pointer;color:inherit}.lzQ button.ok{border-color:#16a34a;background:#ecfdf3}.lzQ button.no{border-color:#dc2626;background:#fef2f2}
.lzAct{background:var(--ice);border-radius:12px;padding:12px}.lzL{display:grid;gap:6px}.lzI{display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:8px 0}.lzI:first-child{border-top:0}.lzI .g{flex:1}.lzI small{color:var(--mut);display:block}
.lzI .ck{width:22px;height:22px;border-radius:50%;border:2px solid var(--line);flex:0 0 22px}.lzI .ck.on{background:var(--blu);border-color:var(--blu)}
.lzF{display:grid;gap:8px}.lzF label{display:grid;gap:4px;font-size:13px;font-weight:600;color:var(--mut)}.lzF :is(input,textarea){border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font-size:16px;min-height:42px;width:100%;box-sizing:border-box;background:var(--bg);color:inherit;font-family:inherit}
.lzF textarea{min-height:140px}.lzRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#lzToday .lzC{margin-top:16px}
</style>`);

  function lessonHtml(l, done) {
    return `<div class="lzC"><small class="note">${l.base ? 'Lezione' : 'Lezione del tuo coach'} · 2 minuti</small><h2>${esc(l.title)}</h2>${para(l.body)}
      ${l.quiz && l.quiz.q ? `<h3>Domanda</h3><p>${esc(l.quiz.q)}</p><div class="lzQ">${(l.quiz.a || []).map((a, i) => `<button type="button" data-q="${i}" class="${done && done.answer === i ? (i === l.quiz.ok ? 'ok' : 'no') : ''}">${esc(a)}</button>`).join('')}</div>` : ''}
      ${l.action ? `<div class="lzAct"><b>Il compito di oggi</b><p>${esc(l.action)}</p></div>` : ''}
      ${done ? `<p class="note">Fatta il ${new Date(done.done_at).toLocaleDateString('it-IT')}</p>` : `<div class="lzRow"><button class="btn" data-a="done">Fatto, ho letto</button></div>`}</div>`;
  }

  let open = null;
  async function clientView() {
    const box = $('lzBox'); const X = await load(); const T = today(X); const doneM = Object.fromEntries(X.done.map(d => [d.lesson_key, d]));
    const cur = open ? X.all.find(l => l.key === open) : (T.doneToday ? T.lastToday : T.next);
    box.innerHTML = `<h1>Lezioni</h1><p class="sub">Una lezione al giorno, due minuti: come funzionano fame, peso, sonno e abitudini. Alla fine c'è un compito piccolo da fare oggi.</p>
      <div class="lzC"><div class="lzRow"><b style="flex:1">${T.ndone} di ${T.total} lezioni fatte</b>${T.doneToday && T.next ? '<span class="note">La prossima si apre domani</span>' : ''}</div><div class="lzBar"><b style="width:${T.total ? T.ndone / T.total * 100 : 0}%"></b></div></div>
      ${cur ? lessonHtml(cur, doneM[cur.key]) : '<div class="lzC"><h2>Hai finito tutte le lezioni</h2><p>Puoi rileggerle quando vuoi dall\'elenco qui sotto.</p></div>'}
      <div class="lzC"><h3>Tutte le lezioni</h3><div class="lzL">${X.all.map((l, i) => { const d = doneM[l.key], avail = d || (T.next && l.key === T.next.key && !T.doneToday);
        return `<div class="lzI"><span class="ck ${d ? 'on' : ''}"></span><div class="g"><b>${i + 1}. ${esc(l.title)}</b><small>${d ? 'fatta' : avail ? 'disponibile oggi' : 'si apre più avanti'}</small></div>${avail ? `<button class="btn ghost" data-o="${l.key}">Apri</button>` : ''}</div>`; }).join('')}</div></div>`;
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.o) { open = b.dataset.o; clientView(); scrollTo(0, 0); return; }
      if (b.dataset.q != null && cur && cur.quiz) { const i = +b.dataset.q; box.querySelectorAll('.lzQ button').forEach((x, k) => x.className = k === cur.quiz.ok ? 'ok' : k === i ? 'no' : ''); cur._ans = i; toast(i === cur.quiz.ok ? 'Giusto' : 'Non proprio: la risposta giusta è in verde'); return; }
      if (b.dataset.a === 'done' && cur) { b.disabled = true; const { error } = await dc().sb.from('lesson_done').upsert({ client_id: dc().me.id, lesson_key: cur.key, answer: cur._ans ?? null, done_at: new Date().toISOString() }, { onConflict: 'client_id,lesson_key' }); if (error) { b.disabled = false; return toast('Errore: ' + error.message); } toast('Lezione fatta'); open = null; clientView(); todayCard(); }
    };
  }

  async function coachView() {
    const box = $('lzBox'); const X = await load(); const { sb, me } = dc();
    const cl = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name');
    const per = {}; X.done.forEach(d => { per[d.client_id] = (per[d.client_id] || 0) + 1; });
    const tot = X.all.filter(l => !X.hidden.has(l.key) && l.active !== false).length;
    box.innerHTML = `<h1>Lezioni</h1><p class="sub">I clienti ricevono una lezione al giorno in Oggi. Puoi nascondere quelle che non ti somigliano e scriverne di tue: le tue arrivano dopo quelle di base, nell'ordine che scegli.</p>
      <div class="lzRow"><button class="btn" data-a="new">Scrivi una lezione</button></div><div id="lzEd"></div>
      <div class="lzC"><h3>Le tue lezioni</h3><div class="lzL">${X.mine.length ? X.mine.map(l => `<div class="lzI"><div class="g"><b>${esc(l.title)}</b><small>${l.active ? 'visibile ai clienti' : 'nascosta'} · posizione ${l.pos}</small></div><button class="btn ghost" data-e="${l.id}">Modifica</button></div>`).join('') : '<p class="note">Nessuna ancora.</p>'}</div></div>
      <div class="lzC"><h3>Lezioni di base (${BASE.length})</h3><div class="lzL">${BASE.map((l, i) => `<div class="lzI"><div class="g"><b>${i + 1}. ${esc(l.title)}</b><small>${esc(l.action)}</small></div><label class="lzRow" style="font-size:13px"><input type="checkbox" data-h="${l.key}" ${X.hidden.has(l.key) ? '' : 'checked'}> visibile</label></div>`).join('')}</div></div>
      <div class="lzC"><h3>Chi le sta facendo</h3><div class="lzL">${(cl.data || []).map(c => `<div class="lzI"><div class="g"><b>${esc(c.name || 'Cliente')}</b><small>${per[c.id] || 0} di ${tot}</small></div><div class="lzBar" style="width:120px"><b style="width:${tot ? Math.min(100, (per[c.id] || 0) / tot * 100) : 0}%"></b></div></div>`).join('') || '<p class="note">Nessun cliente.</p>'}</div></div>`;
    box.onchange = async e => { const k = e.target.dataset.h; if (!k) return; e.target.checked ? X.hidden.delete(k) : X.hidden.add(k);
      const { error } = await sb.from('lesson_cfg').upsert({ pro_id: me.id, hidden: [...X.hidden], updated_at: new Date().toISOString() }, { onConflict: 'pro_id' }); toast(error ? 'Errore: ' + error.message : 'Salvato'); };
    box.onclick = e => { const b = e.target.closest('button'); if (!b || b.closest('#lzEd')) return; if (b.dataset.a === 'new') edit(null); if (b.dataset.e) edit(X.mine.find(m => m.id === +b.dataset.e)); };
    function edit(l) {
      const ed = $('lzEd'); l = l || { title: '', body: '', action: '', quiz: { q: '', a: ['', '', ''], ok: 0 }, active: true, pos: (X.mine.length + 1) * 10 };
      const Q = l.quiz || { q: '', a: ['', '', ''], ok: 0 };
      ed.innerHTML = `<div class="lzC lzF"><h3>${l.id ? 'Modifica lezione' : 'Nuova lezione'}</h3>
        <label>Titolo<input data-f="title" value="${esc(l.title)}" maxlength="120"></label>
        <label>Testo (2-3 paragrafi brevi; riga vuota per andare a capo)<textarea data-f="body" maxlength="6000">${esc(l.body)}</textarea></label>
        <label>Il compito di oggi<input data-f="action" value="${esc(l.action)}" maxlength="400"></label>
        <label>Domanda (facoltativa)<input data-f="q" value="${esc(Q.q || '')}"></label>
        ${[0, 1, 2].map(i => `<label class="lzRow"><input type="radio" name="lzOk" value="${i}" ${+Q.ok === i ? 'checked' : ''} style="width:20px;min-height:0"> Risposta ${i + 1}<input data-a${i} value="${esc((Q.a || [])[i] || '')}" style="flex:1 1 200px"></label>`).join('')}
        <div class="lzRow"><label>Posizione<input data-f="pos" value="${l.pos}" inputmode="numeric" style="width:90px"></label><label class="lzRow"><input type="checkbox" data-f="active" ${l.active ? 'checked' : ''} style="width:20px;min-height:0"> visibile ai clienti</label></div>
        <div class="lzRow"><button class="btn" data-s="1">Salva</button>${l.id ? '<button class="btn ghost" data-del="1">Elimina</button>' : ''}<button class="btn ghost" data-x="1">Chiudi</button></div></div>`;
      ed.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.x) { ed.innerHTML = ''; return; }
        if (b.dataset.del) { const { error } = await sb.from('lessons').delete().eq('id', l.id); if (error) return toast('Errore: ' + error.message); toast('Eliminata'); return coachView(); }
        const g = k => ed.querySelector(`[data-f="${k}"]`);
        const ans = [0, 1, 2].map(i => ed.querySelector(`[data-a${i}]`).value.trim()), q = g('q').value.trim();
        const row = { pro_id: me.id, title: g('title').value.trim(), body: g('body').value.trim(), action: g('action').value.trim(), quiz: q && ans.filter(Boolean).length >= 2 ? { q, a: ans.filter(Boolean), ok: Math.min(+((ed.querySelector('[name=lzOk]:checked') || {}).value || 0), ans.filter(Boolean).length - 1) } : null, pos: parseInt(g('pos').value) || 0, active: g('active').checked };
        if (!row.title) return toast('Scrivi il titolo');
        const r = l.id ? await sb.from('lessons').update(row).eq('id', l.id) : await sb.from('lessons').insert(row);
        if (r.error) return toast('Errore: ' + r.error.message); toast('Lezione salvata'); coachView(); };
    }
  }

  // card in Oggi per il cliente
  async function todayCard() {
    const v = $('v-oggi'); const D = dc(); let c = $('lzToday');
    if (!v || !D.me || isPro()) { if (c) c.remove(); return; }
    let X; try { X = await load(); } catch (e) { if (c) c.remove(); return; }
    const T = today(X); if (!T.total) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'lzToday'; c.dataset.sec = 'lezione'; c.dataset.secL = 'Lezione di oggi'; const g = v.querySelector('.grid'); g ? g.after(c) : v.appendChild(c); }
    c.innerHTML = T.doneToday ? `<div class="lzC"><small class="note">Lezione di oggi · fatta</small><b>${esc(T.lastToday ? T.lastToday.title : '')}</b>${T.lastToday && T.lastToday.action ? `<p class="note">Compito: ${esc(T.lastToday.action)}</p>` : ''}</div>`
      : T.next ? `<div class="lzC"><small class="note">Lezione di oggi · 2 minuti · ${T.ndone + 1} di ${T.total}</small><b>${esc(T.next.title)}</b><div class="lzRow"><a class="btn" href="#lezioni" style="text-decoration:none">Leggi</a></div></div>` : '';
  }

  function show() {
    if (location.hash !== '#lezioni') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-lezioni'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'lezioni'));
    if (!dc().me) { $('lzBox').innerHTML = '<h1>Lezioni</h1><p class="sub">Entra con il tuo account.</p>'; return; }
    (isPro() ? coachView() : clientView()).catch(e => { $('lzBox').innerHTML = `<h1>Lezioni</h1><p class="sub">La sezione si attiva a breve (${esc(e.message || e)}).</p>`; });
  }
  addEventListener('hashchange', () => { show(); if (location.hash === '#oggi' || !location.hash) todayCard(); });
  const onAuth = () => { document.querySelectorAll('a[data-k="lezioni"]').forEach(x => x.hidden = !dc().me); if (window.DC && window.COACHAPP && !onAuth.p) { onAuth.p = 1; try { window.COACHAPP.paint(); } catch (e) {} } open = null; show(); todayCard(); };
  addEventListener('dc-auth', onAuth); if (window.DC) setTimeout(onAuth, 0); // l'accesso può finire prima che questo file sia caricato
  window.LESSONS = { base: BASE, load, today };
})();
