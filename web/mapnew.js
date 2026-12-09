/* Mappa strategica: crea con un clic dai dati del cliente, modelli di base (+ modelli salvati dal coach),
   importa da Notion (API, pagina "Timeline e Roadmap Operativa"), da file (export Notion .zip/.md/.html/.csv, testo incollato)
   o copia la mappa di un altro cliente. Si appoggia a window.MAPAPI (app.js) e salva con l'evento dc-map (mapsync.js).
   window.MAPNEW: lib, parse, collect, fromTemplate, fromImport, readZip (usati anche dai test). */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const API = () => window.MAPAPI;
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const who = () => (isPro() && window.MAPWHO) ? MAPWHO() : null;
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._n); t._n = setTimeout(() => t.hidden = true, 4200); } };
  const today = () => new Date().toISOString().slice(0, 10);
  const DAY = 864e5, WK = 7 * DAY;
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const fD = s => s ? new Date(s + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const FRK = ['all', 'ali', 'int', 'vita'], SEK = ['ob', 'st', 'co', 'pr'];
  const FRN = { all: 'Allenamento', ali: 'Alimentazione', int: 'Integrazione', vita: 'Stile di vita e approccio' };

  /* ---------- modelli di base ----------
     fasi: [nome, settimane, fattore kcal sul fabbisogno, tipo di allenamento (ana hyp man acc int real test base), testi che sostituiscono quelli generati] */
  const LIB = [
    { id: 'dim', goal: 'dimagrimento', name: 'Dimagrimento classico', desc: 'Due blocchi di deficit con un diet break in mezzo e un mese di consolidamento. Per 5-10 kg da perdere.', T: API() ? API().tpl.dimagrimento : [] },
    { id: 'dimlungo', goal: 'dimagrimento', name: 'Dimagrimento lungo a blocchi', desc: 'Per chi ha più di 12-15 kg da perdere: deficit da 6 settimane alternati a 2 di diet break, poi risalita calorica.', T: [
      ['Analisi e adattamento', 4, 1, 'ana'], ['Deficit 1', 6, .8, 'hyp'], ['Diet break 1', 2, 1, 'man'], ['Deficit 2', 6, .8, 'hyp'], ['Diet break 2', 2, 1, 'man'], ['Deficit 3', 6, .83, 'hyp'],
      ['Risalita calorica', 4, .93, 'man', { ali: { ob: 'Tornare al fabbisogno pieno senza riprendere grasso: +100-150 kcal a settimana finché il peso medio resta stabile.' } }], ['Mantenimento', 4, 1, 'man']] },
    { id: 'evento', goal: 'dimagrimento', name: 'Evento con data fissa', desc: 'Matrimonio, vacanza, gara amatoriale, servizio fotografico: deficit deciso, rifinitura e ritorno controllato a mantenimento.', T: [
      ['Analisi e partenza', 2, 1, 'ana'], ['Deficit principale', 8, .78, 'hyp'], ['Rifinitura', 3, .8, 'man', { vita: { co: 'Nelle ultime settimane conta la costanza, non le strategie dell\'ultimo minuto: niente digiuni o tagli d\'acqua.' } }],
      ['Settimana dell\'evento', 1, 1, 'man', { all: { ob: 'Arrivare all\'evento riposato: volume dimezzato, carichi tenuti.' }, ali: { ob: 'Carboidrati ai livelli di mantenimento negli ultimi 2-3 giorni, cibi conosciuti, niente novità.' } }],
      ['Ritorno a mantenimento', 3, .95, 'man']] },
    { id: 'reverse', goal: 'dimagrimento', name: 'Reverse diet dopo una dieta', desc: 'Per chi arriva da mesi di deficit o da diete molto basse: si risale a gradini fino al fabbisogno pieno.', T: [
      ['Analisi del punto di partenza', 2, .85, 'ana'], ['Primo gradino', 4, .9, 'hyp'], ['Secondo gradino', 4, .95, 'hyp'], ['Fabbisogno pieno', 4, 1, 'hyp'], ['Consolidamento', 4, 1, 'man']] },
    { id: 'ric', goal: 'ricomposizione', name: 'Ricomposizione corporea', desc: 'Deficit leggero e allenamento in progressione: perdi grasso e guadagni muscolo nello stesso periodo.', T: API() ? API().tpl.ricomposizione : [] },
    { id: 'massa', goal: 'massa', name: 'Aumento massa muscolare', desc: 'Surplus controllato con un mini cut in mezzo per non accumulare troppo grasso.', T: API() ? API().tpl.massa : [] },
    { id: 'principiante', goal: 'massa', name: 'Primo anno in palestra', desc: 'Per chi parte da zero: tecnica e abitudine, poi progressione semplice con un leggero surplus.', T: [
      ['Tecnica e abitudine', 4, 1, 'base', { all: { ob: 'Imparare i 6 movimenti base (squat, stacco, panca, rematore, spinte sopra la testa, affondi) e non saltare sedute.' } }],
      ['Basi di forza', 8, 1.05, 'hyp'], ['Scarico', 1, 1, 'man'], ['Progressione', 10, 1.07, 'hyp'], ['Verifica e nuova mappa', 3, 1, 'test']] },
    { id: 'forza', goal: 'forza', name: 'Forza e massimali', desc: 'Accumulo, intensificazione e realizzazione con test dei massimali a fine blocco.', T: API() ? API().tpl.forza : [] },
    { id: 'gara', goal: 'forza', name: 'Preparazione gara di powerlifting', desc: 'Blocchi a scendere di volume e salire di intensità fino al taper di gara.', T: [
      ['Test e tecnica da gara', 2, 1, 'ana'], ['Accumulo', 6, 1.03, 'acc'], ['Trasformazione', 5, 1.02, 'int'], ['Realizzazione', 3, 1, 'real'],
      ['Taper e gara', 2, 1, 'test', { all: { ob: 'Arrivare in pedana fresco: volume -40/-60% nelle ultime 2 settimane, singole pesanti al 90% fino a 7-10 giorni prima.' } }], ['Scarico post gara', 2, 1, 'man']] },
    { id: 'ibrido', goal: 'salute', name: 'Ibrido corsa e forza', desc: 'Base aerobica e forza insieme, per chi prepara una 10 km o una mezza senza perdere muscolo.', T: [
      ['Analisi e test', 3, 1, 'ana', { all: { st: 'Test dei 3 km o 30 minuti di corsa in soglia, 3-5 RM su squat e stacco. 2 sedute di forza e 2 di corsa a settimana.' } }],
      ['Base aerobica e forza', 8, 1, 'acc', { all: { co: 'L\'80% dei chilometri lento, a ritmo in cui riesci a parlare. Forza lontano dalle sedute di qualità della corsa.' } }],
      ['Costruzione', 8, 1, 'hyp'], ['Specifico gara', 4, 1, 'int'], ['Taper e gara', 2, 1, 'test']] },
    { id: 'salute', goal: 'salute', name: 'Salute ed energia', desc: 'Abitudini, sonno e forza di base. Per chi vuole stare meglio prima di guardare la bilancia.', T: API() ? API().tpl.salute : [] },
    { id: 'ripresa', goal: 'salute', name: 'Ripresa dopo uno stop', desc: 'Dopo un infortunio, un intervento o mesi fermo: carichi che risalgono piano, con il via libera del medico o del fisioterapista.', T: [
      ['Valutazione e via libera', 3, 1, 'ana', { all: { ob: 'Capire cosa si può fare senza dolore: test di mobilità e forza, carichi solo dopo il via libera di medico o fisioterapista.' } }],
      ['Ricondizionamento', 6, 1, 'base'], ['Forza di base', 8, 1, 'base'], ['Progressione', 8, 1, 'hyp']] },
    { id: 'over50', goal: 'salute', name: 'Forza e longevità (over 50)', desc: 'Forza, potenza ed equilibrio per invecchiare bene. Proteine alte e controllo di pressione ed esami.', T: [
      ['Analisi, esami e test funzionali', 4, 1, 'ana', { int: { ob: 'Esami completi prima di partire (vitamina D, B12, ferritina, profilo lipidico, glicemia, emoglobina glicata) e confronto col medico.' } }],
      ['Forza di base', 8, 1, 'base'], ['Forza e potenza', 8, 1, 'acc', { all: { co: 'Una parte di ogni seduta con movimenti veloci a carico leggero (alzate dalla sedia, lanci della palla medica): la potenza si perde prima della forza.' } }],
      ['Consolidamento', 6, 1, 'man']] },
    { id: 'menopausa', goal: 'ricomposizione', name: 'Menopausa e perimenopausa', desc: 'Forza e proteine per proteggere muscolo e ossa, deficit leggero solo se serve, sonno al centro.', T: [
      ['Analisi, esami e sintomi', 4, 1, 'ana'], ['Forza e proteine', 10, .95, 'acc', { ali: { co: 'Proteine a ogni pasto, 1,6-2 g per kg, e calcio da cibo (latticini, acqua calcica, verdure a foglia).' } }],
      ['Consolidamento', 8, .95, 'hyp'], ['Mantenimento', 4, 1, 'man']] },
    { id: 'postparto', goal: 'salute', name: 'Ripresa dopo il parto', desc: 'Solo dopo il controllo post parto: pavimento pelvico e core, poi forza. Niente deficit durante l\'allattamento.', T: [
      ['Via libera e valutazione', 4, 1, 'ana', { all: { ob: 'Partire solo dopo il controllo post parto (di solito 6-8 settimane) e una valutazione del pavimento pelvico.' }, ali: { ob: 'Durante l\'allattamento niente deficit: mangiare a fabbisogno pieno, più circa 400-500 kcal.' } }],
      ['Pavimento pelvico e core', 6, 1, 'base'], ['Forza di base', 8, 1, 'base'], ['Progressione', 8, .95, 'hyp']] },
  ];

  /* ---------- dati del cliente per la creazione con un clic ---------- */
  const GOALK = [
    ['evento', /matrimon|vacanz|evento|estate|servizio fotograf|cerimonia/i],
    ['gara', /powerlift|gara di forza|pedana/i],
    ['ibrido', /maratona|mezza|10 ?km|corsa|triathlon|running/i],
    ['forza', /forza|massimal|panca da|squat da/i],
    ['massa', /massa|muscol|ipertrof|crescere|aumentare (di )?peso|mettere su/i],
    ['dimagrimento', /dimagr|perdere|grasso|calare|definiz|tonific|pancia|sovrappeso|chili|kg in meno/i],
    ['salute', /salute|energia|benessere|stare bene|stanchezza|sonno|longev/i],
  ];
  function goalOf(txt) {
    const t = String(txt || ''), hit = GOALK.filter(g => g[1].test(t)).map(g => g[0]);
    if (hit.includes('dimagrimento') && hit.includes('massa')) return 'ricomposizione';
    return hit[0] || '';
  }
  const ans = (fa, re) => { for (const f of fa) { const q = (f.questions || []).find(q => re.test(q.q || '')); if (q && f.answers) { const v = f.answers[q.id]; if (v != null && String(v).trim()) return Array.isArray(v) ? v.join(', ') : String(v); } } return ''; };
  const num = s => { const m = String(s || '').replace(',', '.').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };

  async function collect(id) {
    const D = dc(), sb = D.sb, base = API().inputs(), I = Object.assign({}, base, { notes: '', start: today() }), src = [], miss = [];
    let tplId = '';
    if (!sb || !id) return { I, src: ['dati della scheda Esigenze e obiettivi'], miss, tplId };
    const since = iso(new Date(Date.now() - 21 * DAY));
    const [p, g, fa, hd, mp, wk] = await Promise.all([
      sb.from('profiles').select('name,info').eq('id', id).maybeSingle(),
      sb.from('client_goals').select('title,target,due,done_at').eq('client_id', id),
      sb.from('form_assign').select('questions,answers,status,done_at,kind').eq('client_id', id).eq('kind', 'anamnesi').order('created_at', { ascending: false }).limit(3),
      sb.from('health_days').select('day,data').eq('client_id', id).gte('day', iso(new Date(Date.now() - 180 * DAY))).order('day', { ascending: false }).limit(180),
      sb.from('meal_plans').select('plan').eq('client_id', id).maybeSingle(),
      sb.from('workouts').select('name,start_date,weeks,archived').eq('client_id', id)]);
    const info = (p.data && p.data.info) || {}, F = (fa.data || []).filter(f => f.answers), H = hd.data || [];
    // corpo
    const wH = H.find(d => d.data && +d.data.weight > 30), fH = H.find(d => d.data && +d.data.fat > 2);
    if (wH) { I.w = +(+wH.data.weight).toFixed(1); src.push('peso dalla bilancia (' + fD(wH.day) + ')'); } else if (+info.cp_peso > 30) { I.w = +info.cp_peso; src.push('peso dal profilo'); } else miss.push('peso');
    const hh = +info.cp_altezza; if (hh > 1.2 && hh < 2.3) { I.h = Math.round(hh * 100); src.push('altezza'); } else if (hh > 120) { I.h = hh; src.push('altezza'); } else miss.push('altezza');
    if (+info.cp_eta > 10) I.age = +info.cp_eta; else miss.push('età');
    const fem = ans(F, /In che fase ti trovi/i), wn = (wk.data || []).map(w => w.name || '').join(' ');
    if (fem || /\bdonna\b/i.test(wn)) I.sex = 'F'; else if (/\buomo\b/i.test(wn)) I.sex = 'M';
    if (fH) { I.f = +(+fH.data.fat).toFixed(1); src.push('massa grassa dalla bilancia'); }
    else { const bmi = I.w / Math.pow(I.h / 100, 2); I.f = Math.max(8, Math.min(45, Math.round(1.2 * bmi + .23 * I.age - 10.8 * (I.sex === 'M' ? 1 : 0) - 5.4))); miss.push('massa grassa (stimata da peso, altezza ed età)'); }
    if (+info.cp_tdee > 800) { I.tdee = +info.cp_tdee; src.push('fabbisogno calcolato in precedenza (' + Math.round(info.cp_tdee) + ' kcal)'); }
    // passi e sonno: media degli ultimi 21 giorni con il dato
    const rec = H.filter(d => d.day >= since && d.data), avg = (k, min) => { const v = rec.map(d => +d.data[k]).filter(x => x > min); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
    const st = avg('steps', 300), sl = avg('sleepMin', 120);
    if (st > 0) { I.steps = Math.round(st / 500) * 500; src.push('passi medi delle ultime 3 settimane'); } else miss.push('passi');
    if (sl > 0) { I.sleep = Math.round(sl / 30) / 2; src.push('sonno medio'); }
    // obiettivo
    const gTxt = (g.data || []).filter(x => !x.done_at).map(x => x.title + ' ' + (x.target || '')).join(' · '), aObj = ans(F, /^Obiettivo/i);
    const gk = goalOf(gTxt + ' ' + aObj);
    if (gk) { const t = LIB.find(x => x.id === gk); I.goal = t ? t.goal : gk; tplId = t ? t.id : (LIB.find(x => x.goal === gk) || {}).id; src.push('obiettivo: "' + (gTxt || aObj).slice(0, 80) + '"'); }
    else {
      const k = mp.data && mp.data.plan && +mp.data.plan.kcal;
      if (k && I.tdee) { I.goal = k < I.tdee * .93 ? 'dimagrimento' : k > I.tdee * 1.05 ? 'massa' : 'ricomposizione'; src.push('obiettivo dedotto dal piano alimentare (' + k + ' kcal)'); } else miss.push('obiettivo (uso Ricomposizione)');
    }
    if (/gravidanza|allattamento/i.test(fem)) tplId = 'postparto';
    else if (/menopausa/i.test(fem)) tplId = 'menopausa';
    else if (I.age >= 55 && (!tplId || ['salute', 'ric'].includes(tplId))) tplId = 'over50';
    if (!tplId) tplId = (LIB.find(x => x.goal === I.goal) || LIB[0]).id;
    // allenamento: schede attive della stessa partenza = sedute a settimana
    const act = (wk.data || []).filter(w => !w.archived), real = w => !/riscaldament|warm.?up|mobilit|cardio|corsa|stretching|defaticament/i.test((w.name || '').split('·').pop());
    const lastStart = act.map(w => w.start_date).filter(Boolean).sort().pop();
    const cur = lastStart ? act.filter(w => w.start_date === lastStart) : act, xw = num(((cur[0] || {}).name || '').match(/(\d)\s*x\s*(week|sett)|(\d)\s*(volte|giorni|sedute)/i));
    const ses = xw >= 2 && xw <= 6 ? xw : cur.filter(real).length;
    const disp = num(ans(F, /Disponibilit/i));
    if (ses >= 2 && ses <= 6) { I.days = ses; src.push(ses + ' sedute a settimana dal programma in corso'); } else if (disp >= 2 && disp <= 7) { I.days = Math.min(6, disp); src.push('sedute disponibili dall\'anamnesi'); } else miss.push('sedute a settimana');
    if ((wk.data || []).length > 8) I.lvl = 'intermedio';
    const mot = num(ans(F, /Motivazione/i)); if (mot && mot <= 4) I.stress = Math.max(I.stress, 6);
    // la mappa parte con il blocco in corso (se è iniziato nelle ultime 8 settimane), altrimenti oggi
    const pl = [lastStart, mp.data && mp.data.plan && mp.data.plan.start].filter(s => s && s <= today() && s >= iso(new Date(Date.now() - 56 * DAY))).sort();
    if (pl.length) { I.start = pl[0]; src.push('inizio allineato ai piani in corso (' + fD(pl[0]) + ')'); }
    // vincoli utili per il coach
    const nt = [['Vincoli', /Vincoli Lavorativi/i], ['Patologie', /Patologie diagnosticate/i], ['Intolleranze', /Intolleranze/i], ['Dolori e sintomi', /^Qualsiasi sintomo/i], ['Allergie', /Allergie/i], ['Esercizi da evitare', /NON apprezzi/i]]
      .map(([l, re]) => { const v = ans(F, re).trim(); return v && !/^(no|nessun[ao]?|niente|-)\.?$/i.test(v) ? l + ': ' + v.slice(0, 140) : ''; }).filter(Boolean);
    I.notes = nt.join('. ');
    if (F.length) src.push('anamnesi'); else miss.push('anamnesi compilata');
    return { I, src, miss, tplId, name: (p.data && p.data.name) || '' };
  }

  /* ---------- costruzione della mappa ---------- */
  function fromTemplate(t, I) {
    const T = t.T.map(r => r.slice(0, 4));
    const M = API().gen(I, T);
    t.T.forEach((r, i) => { const o = r[4]; if (!o) return; for (const f in o) for (const s in o[f]) M.phases[i].fr[f][s] = o[f][s]; });
    return Object.assign(M, { goal: t.goal || I.goal, ed: {}, fb: {}, tpl: t.id || t.name, src: 'modello' });
  }
  const trOf = n => /scaric|deload|break|manten|consolid|rifinit/i.test(n) ? 'man' : /test|verific|valutaz|analisi/i.test(n) ? (/analisi|valutaz/i.test(n) ? 'ana' : 'test') : /accumul/i.test(n) ? 'acc' : /intensific/i.test(n) ? 'int' : /realizz|picco|gara/i.test(n) ? 'real' : /base|tecnica|abitud/i.test(n) ? 'base' : 'hyp';
  const short = s => { const t = (String(s || '').split('\n').map(x => x.trim()).find(Boolean) || '').replace(/^•\s*/, ''); return t.length > 34 ? t.slice(0, 32).replace(/\s+\S*$/, '') + '…' : t; };
  // phases: [{name, start, end, weeks, fr:{all:{ob,st,co,pr,fb}}}]
  function fromImport(phases, opt) {
    opt = opt || {};
    const P = phases.filter(p => p && (p.name || p.has)).map(p => Object.assign({}, p));
    if (!P.length) throw new Error('Non ho trovato fasi da importare.');
    const dated = P.filter(p => p.start), t0 = opt.start || (dated.length ? dated.map(p => p.start).sort()[0] : today());
    const s0 = new Date(t0 + 'T12:00');
    if (dated.length === P.length) P.sort((a, b) => a.start < b.start ? -1 : 1);
    let w = 0; const fb = {};
    const ph = P.map((p, i) => {
      let w0 = w, len = Math.max(1, Math.round(p.weeks || 0) || 4);
      if (p.start && !opt.start) {
        w0 = Math.max(w, Math.round((new Date(p.start + 'T12:00') - s0) / WK));
        if (p.end) len = Math.max(1, Math.round((new Date(p.end + 'T12:00') - new Date(p.start + 'T12:00')) / WK) || 1);
      }
      w = w0 + len;
      const txt = FRK.map(f => SEK.map(s => ((p.fr || {})[f] || {})[s] || '').join(' ')).join(' ');
      const k = (txt.match(/(\d[\d.]{2,5})\s*kcal/i) || [])[1], pr = (txt.match(/proteine[^\d]{0,12}(\d{2,3})\s*g/i) || [])[1];
      const fr = {}, lab = {};
      FRK.forEach(f => { const x = (p.fr || {})[f] || {}; fr[f] = { ob: x.ob || '', st: x.st || '', co: x.co || '', pr: x.pr || '' }; lab[f] = short(x.st || x.ob) || (x.co || x.pr ? short(x.co || x.pr) : '—');
        if (x.fb && x.fb.trim()) fb[i + '.' + f] = [{ t: Date.now(), x: x.fb.trim().slice(0, 4000) }]; });
      const nm = String(p.name || '').replace(/^(fase|phase|step|tappa)\s*\d+\s*[:\-–.)]\s*/i, '').trim();
      return { n: i + 1, name: nm || p.name || 'Fase ' + (i + 1), w0, w1: w0 + len, kcal: k ? parseInt(k.replace(/\./g, '')) : 0, pr: pr ? +pr : 0, fat: 0, cho: 0, tr: trOf(p.name || ''), lab, fr, status: p.status || '' };
    });
    return { start: t0, weeks: w, phases: ph, I: null, tdee: 0, goal: opt.goal || 'ricomposizione', ed: {}, fb, src: opt.src || 'import', title: opt.title || '' };
  }

  /* ---------- lettura dei documenti (Notion, Markdown, HTML, testo) ---------- */
  const FRRE = [['all', /^(allenamento|training|programma di allenamento|attivit[àa] fisica)$/i], ['ali', /^(alimentazione|nutrizione|dieta|piano alimentare)$/i], ['int', /^(integrazione|integratori|supplementazione)$/i],
    ['vita', /^(approccio( pratico)?( e)? psicologico|stile di vita( e approccio)?|approccio|mindset|abitudini|psicologia|approccio pratico e psicologico|lifestyle)$/i]];
  const SERE = [['ob', /^obiettiv[oi]$/i], ['st', /^struttura$/i], ['co', /^consigli( pratici)?$/i], ['pr', /^prevision[ei]( strategic[ahe])?$/i], ['fb', /^feedback( e comunicazione)?$|^comunicazione$/i]];
  const MESI = { gen: 0, feb: 1, mar: 2, apr: 3, mag: 4, giu: 5, lug: 6, ago: 7, set: 8, ott: 9, nov: 10, dic: 11, jan: 0, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, dec: 11 };
  function parseDate(s) {
    s = String(s || '').trim(); let m;
    if ((m = s.match(/(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
    if ((m = s.match(/(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; }
    if ((m = s.match(/(\d{1,2})\s+([a-zà]{3})[a-zà]*\.?\s+(\d{4})/i)) && MESI[m[2].toLowerCase()] != null) return `${m[3]}-${String(MESI[m[2].toLowerCase()] + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if ((m = s.match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i)) && MESI[m[1].toLowerCase()] != null) return `${m[3]}-${String(MESI[m[1].toLowerCase()] + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    return '';
  }
  function dateRange(s) { const parts = String(s).split(/→|->|–| - | al | to |\s—\s/); const a = parseDate(parts[0]), b = parts[1] ? parseDate(parts[1]) : ''; return [a, b]; }
  const clean = l => l.replace(/<[^>]+>/g, '').replace(/^\s*(#{1,6}|>|[-*•]\s+\[[ x]\]|[-*•]|\d+[.)])\s*/, '').replace(/\*\*|__|`/g, '').replace(/^[\p{Extended_Pictographic}️\s]+/u, '').replace(/[:：]\s*$/, '').trim();
  const PHRE = /^(fase|phase|step|tappa|blocco|mesociclo)\s*\d+\b/i;
  const BOILER = /^(qui comunichiamo per qualunque scambio|domande|dubbi|curiosit[àa]|richieste di modifica|confronto|qualsiasi cosa che ritieni utile)/i;

  // testo (Markdown o testo copiato) di una o più fasi → [{name,start,end,weeks,fr}]
  function parse(text, name0) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const out = []; let P = null, f = null, s = null;
    const newP = name => { P = { name: name || '', fr: {}, has: false }; out.push(P); f = null; s = null; };
    if (name0) newP(name0);
    for (const raw of lines) {
      const l = clean(raw); if (!l) { if (P && f && s) add('\n'); continue; }
      const isHead = /^\s*#{1,6}\s/.test(raw) || l.length <= 48;
      if (isHead && PHRE.test(l) && (!P || P.has || P.name)) { if (P && !P.has && !Object.keys(P.fr).length) { P.name = l; continue; } newP(l); continue; }
      const kv = l.match(/^(date|data|periodo|dal|quando)\s*[:：]?\s*(.+)$/i);
      if (kv && P && /\d/.test(kv[2]) && !s) { const [a, b] = dateRange(kv[2]); if (a) { P.start = a; P.end = b; continue; } }
      const st = l.match(/^(status|stato)\s*[:：]\s*(.+)$/i); if (st && P && !s) { P.status = st[2]; continue; }
      const wk = l.match(/^(durata|settimane)\s*[:：]?\s*(\d+)/i); if (wk && P && !s) { P.weeks = +wk[2]; continue; }
      if (isHead) {
        const fh = FRRE.find(x => x[1].test(l)); if (fh) { if (!P) newP(''); f = fh[0]; s = null; P.fr[f] = P.fr[f] || {}; continue; }
        const sh = SERE.find(x => x[1].test(l)); if (sh && P && f) { s = sh[0]; continue; }
      }
      if (!P) { if (!/^(timeline|roadmap)/i.test(l)) newP(''); else continue; }
      if (!P.name && !f && l.length <= 80) { P.name = l; continue; }
      if (f && s) { if (s === 'fb' && BOILER.test(l)) continue; add((/^\s*[-*•]\s/.test(raw) ? '• ' : '') + l + '\n'); }
    }
    function add(t) { const o = P.fr[f]; o[s] = (o[s] || '') + t; if (t.trim()) P.has = true; }
    out.forEach(p => FRK.concat([]).forEach(k => { const o = p.fr[k]; if (o) for (const x in o) o[x] = o[x].replace(/\n{3,}/g, '\n\n').trim(); }));
    return out.filter(p => p.has || (p.name && (p.start || Object.keys(p.fr).length)));
  }
  // HTML (export Notion o Google Docs) → testo con titoli marcati
  function htmlText(html) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    d.querySelectorAll('script,style').forEach(x => x.remove());
    let t = '';
    const walk = n => { for (const c of n.childNodes) {
      if (c.nodeType === 3) { t += c.textContent; continue; } if (c.nodeType !== 1) continue;
      const tg = c.tagName; if (/^H[1-6]$/.test(tg)) { t += '\n' + '#'.repeat(+tg[1]) + ' ' + c.textContent.trim() + '\n'; continue; }
      if (tg === 'SUMMARY') { t += '\n## ' + c.textContent.trim() + '\n'; continue; }
      if (tg === 'TR') { t += '\n' + [...c.children].map(x => x.textContent.trim()).join(': ') + '\n'; continue; }
      const blk = /^(P|DIV|LI|BR|DETAILS|UL|OL|TABLE|SECTION|ARTICLE|BLOCKQUOTE)$/.test(tg); if (tg === 'LI') t += '\n- '; else if (blk) t += '\n';
      walk(c); if (blk) t += '\n'; } };
    walk(d.body || d); return t;
  }
  // CSV della timeline Notion: Name, Date, Status
  function parseCsv(txt) {
    const rows = []; let r = [], v = '', q = false;
    for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (q) { if (c === '"' && txt[i + 1] === '"') { v += '"'; i++; } else if (c === '"') q = false; else v += c; } else if (c === '"') q = true; else if (c === ',' || c === ';') { r.push(v); v = ''; } else if (c === '\n') { r.push(v); rows.push(r); r = []; v = ''; } else if (c !== '\r') v += c; }
    if (v || r.length) { r.push(v); rows.push(r); }
    const h = (rows.shift() || []).map(x => x.replace(/^﻿/, '').trim().toLowerCase());
    const iN = h.findIndex(x => /^(name|nome|fase|titolo)$/.test(x)), iD = h.findIndex(x => /date|data|periodo/.test(x)), iS = h.findIndex(x => /status|stato/.test(x));
    return rows.filter(r => r.some(x => x.trim())).map(r => { const [a, b] = iD >= 0 ? dateRange(r[iD]) : ['', '']; return { name: (r[iN >= 0 ? iN : 0] || '').trim(), start: a, end: b, status: iS >= 0 ? r[iS] : '' }; });
  }
  // unisce le righe del CSV con le pagine (.md/.html) della stessa fase
  function mergeRows(rows, pages) {
    const key = s => String(s || '').toLowerCase().replace(/\s+[0-9a-f]{32}$/, '').replace(/[^a-z0-9àèéìòù]+/g, ' ').trim();
    const out = rows.map(r => { const pg = pages.find(p => key(p.name) === key(r.name)); return Object.assign({ fr: {}, has: !!pg }, pg || {}, { name: r.name, start: r.start || (pg && pg.start), end: r.end || (pg && pg.end), status: r.status }); });
    pages.filter(p => !rows.some(r => key(r.name) === key(p.name))).forEach(p => out.push(p));
    return out;
  }

  /* ---------- zip (export di Notion): lettore minimo con DecompressionStream ---------- */
  async function readZip(buf, depth) {
    const u = new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength), files = [];
    let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Il file non è uno zip valido.');
    let n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) {
      const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), fl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + fl)); p += 46 + fl + xl + cl;
      if (name.endsWith('/')) continue;
      const lo = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u.subarray(lo, lo + csz);
      let data = raw; if (meth === 8) data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); else if (meth !== 0) continue;
      if (/\.zip$/i.test(name) && (depth || 0) < 2) files.push(...await readZip(data, (depth || 0) + 1)); else files.push({ name, data });
    }
    return files;
  }
  const baseName = n => n.split('/').pop().replace(/\.[^.]+$/, '').replace(/\s+[0-9a-f]{32}$/i, '').replace(/_all$/, '');
  // file caricati → fasi
  async function readFiles(list) {
    let fs = [];
    for (const f of list) { const buf = await f.arrayBuffer(); if (/\.zip$/i.test(f.name)) fs.push(...await readZip(buf)); else fs.push({ name: f.name, data: new Uint8Array(buf) }); }
    const dec = d => new TextDecoder().decode(d);
    const json = fs.find(f => /\.json$/i.test(f.name));
    if (json) { const j = JSON.parse(dec(json.data)); const m = j.map || j; if (m && m.phases) return { map: m }; }
    const csvs = fs.filter(f => /\.csv$/i.test(f.name)).sort((a, b) => /_all\.csv$/i.test(a.name) ? 1 : -1);
    const docs = fs.filter(f => /\.(md|markdown|txt|html?)$/i.test(f.name));
    const pages = [];
    docs.forEach(f => { const t = /\.html?$/i.test(f.name) ? htmlText(dec(f.data)) : dec(f.data); const nm = baseName(f.name); const r = parse(t, ''); if (r.length === 1 && !r[0].name) r[0].name = nm; pages.push(...r); });
    const rows = csvs.length ? parseCsv(dec(csvs[0].data)) : [];
    const ph = rows.length ? mergeRows(rows, pages) : pages;
    return { phases: ph, title: docs.length === 1 ? baseName(docs[0].name) : '' };
  }

  /* ---------- interfaccia ---------- */
  const st = document.createElement('style');
  st.textContent = `#mnBar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0 0}
#mnBar .btn{min-height:42px}
.mnL{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:10px}
.mnC{border:1.5px solid var(--line);border-radius:14px;padding:12px;background:var(--bg);text-align:left;cursor:pointer;color:inherit;font:inherit;display:flex;flex-direction:column;gap:6px}
.mnC:hover,.mnC.on{border-color:var(--blu)}.mnC.on{box-shadow:0 0 0 2px var(--blu)}
.mnC small{color:var(--mut);font-size:12px}.mnC b{font-size:15px}.mnC p{margin:0;font-size:13px;color:var(--mut);line-height:1.35}
.mnBr{display:flex;height:12px;border-radius:99px;overflow:hidden;gap:2px}.mnBr i{display:block;height:100%;background:var(--blu)}
.mnBr i.man{background:var(--cry)}.mnBr i.ana,.mnBr i.test{background:var(--blk)}.mnBr i.base{background:#7cc3ff}
.mnT{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.mnT button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 14px;font-weight:700;cursor:pointer}
.mnT button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.mnF{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:10px 0}.mnF label{font-size:13px;display:flex;flex-direction:column;gap:3px}
.mnS{font-size:13px;color:var(--mut);margin:6px 0}.mnS b{color:var(--ink)}
.mnP{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:6px 0;font-size:14px}.mnP small{color:var(--mut);display:block}
.mnP .dots{display:flex;gap:4px;margin-top:4px}.mnP .dots span{font-size:11px;border-radius:99px;padding:1px 7px;background:var(--ice);color:var(--blu2)}.mnP .dots span.no{background:transparent;color:var(--mut);border:1px dashed var(--line)}
.mnA{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px}
.mnO textarea{width:100%;box-sizing:border-box;min-height:140px}.mnO input[type=text],.mnO input[type=url],.mnO input[type=password]{width:100%;box-sizing:border-box}
.mnErr{color:var(--tx-err,#b3261e);font-size:14px;margin:8px 0}`;
  document.head.appendChild(st);

  function ov(html) {
    const o = document.createElement('div'); o.className = 'msO mnO'; o.innerHTML = `<div class="bx" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(o); o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) o.remove(); });
    return o;
  }
  const hd = t => `<div class="hd"><h2>${t}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>`;
  const bar = T => { const tot = T.reduce((a, r) => a + r[1], 0); return `<div class="mnBr">${T.map(r => `<i class="${r[3]}" style="flex:${r[1]}" title="${esc(r[0])} · ${r[1]} sett."></i>`).join('')}</div><small>${T.length} fasi · ${tot} settimane</small>`; };
  const forWho = () => { const w = who(); return w ? 'per il cliente selezionato' : isPro() ? 'come tua mappa di prova (scegli prima un cliente per crearla per lui)' : ''; };

  let MY = null; // modelli salvati dal coach (profiles.prefs.mapTpls)
  const myTpls = () => { const p = (dc().prof || {}).prefs || {}; return Array.isArray(p.mapTpls) ? p.mapTpls : []; };
  async function saveMyTpl(name) {
    const M = API().get(); if (!M) { toast('Prima crea o apri una mappa.'); return; }
    const D = dc(); if (!D.sb || !D.me || !D.prof) { toast('Accedi per salvare i modelli.'); return; }
    const t = { id: 'my' + Date.now(), name, goal: M.goal, desc: 'Modello salvato da te il ' + new Date().toLocaleDateString('it-IT'), mine: true,
      T: M.phases.map(p => { const o = {}; FRK.forEach(f => { o[f] = {}; SEK.forEach(s => { const e = (M.ed || {})[`${M.phases.indexOf(p)}.${f}.${s}`]; o[f][s] = e != null ? e : p.fr[f][s]; }); }); return [p.name, p.w1 - p.w0, p.kcal && M.tdee ? +(p.kcal / M.tdee).toFixed(2) : 1, p.tr || 'hyp', o]; }) };
    const prefs = Object.assign({}, D.prof.prefs || {}); prefs.mapTpls = [t].concat(myTpls()).slice(0, 30);
    const r = await D.sb.from('profiles').update({ prefs }).eq('id', D.me.id);
    if (r.error) { toast('Non salvato: ' + r.error.message); return; }
    D.prof.prefs = prefs; toast('Modello "' + name + '" salvato.');
  }
  async function delMyTpl(id) {
    const D = dc(); const prefs = Object.assign({}, D.prof.prefs || {}); prefs.mapTpls = myTpls().filter(t => t.id !== id);
    const r = await D.sb.from('profiles').update({ prefs }).eq('id', D.me.id); if (!r.error) D.prof.prefs = prefs;
  }

  // conferma prima di sostituire una mappa esistente, poi salva
  function apply(M, o) {
    const go = () => { API().set(M); dispatchEvent(new Event('dc-map')); o && o.remove(); toast('Mappa creata: ' + M.phases.length + ' fasi, ' + M.weeks + ' settimane.'); const out = $('mOut'); out && out.scrollIntoView({ behavior: 'smooth', block: 'start' }); const w = $('mWrap'); if (w) w.open = false; };
    const cur = API().get();
    if (!cur) return go();
    const c = ov(`${hd('Sostituire la mappa attuale?')}<p>C'è già una mappa di ${cur.phases.length} fasi. Quella nuova la sostituisce: commenti e proposte già scritti restano nello storico.</p><div class="mnA"><button type="button" class="btn ghost" data-x>Annulla</button><button type="button" class="btn" data-ok>Sostituisci</button></div>`);
    c.querySelector('[data-ok]').onclick = () => { c.remove(); go(); };
  }

  function previewHTML(M) {
    return `<p class="mnS">Partenza <b>${fD(M.start)}</b> · ${M.phases.length} fasi · ${M.weeks} settimane</p>${M.phases.map(p => `<div class="mnP"><b>F${p.n} ${esc(p.name)}</b><small>settimane ${p.w0 + 1}-${p.w1} (${p.w1 - p.w0})${p.kcal ? ' · ' + p.kcal + ' kcal' : ''}${p.status ? ' · ' + esc(p.status) : ''}</small><div class="dots">${FRK.map(f => { const n = SEK.filter(s => (p.fr[f][s] || '').trim()).length; return `<span class="${n ? '' : 'no'}">${FRN[f].split(' ')[0]} ${n}/4</span>`; }).join('')}</div></div>`).join('')}`;
  }

  /* 1) crea con un clic */
  async function oneClick() {
    const w = who();
    const o = ov(`${hd('Crea la mappa con un clic')}<p class="mnS">Leggo i dati ${w ? 'del cliente' : 'della scheda Esigenze e obiettivi'}…</p>`);
    let R; try { R = await collect(w); } catch (e) { o.querySelector('.mnS').textContent = 'Non riesco a leggere i dati: ' + (e.message || e); return; }
    const all = LIB.concat(myTpls());
    const paint = () => {
      const I = R.I, t = all.find(x => x.id === R.tplId) || all[0];
      let M; try { M = fromTemplate(t, I); } catch (e) { M = null; }
      o.querySelector('.bx').innerHTML = `${hd('Crea la mappa con un clic')}
      <p class="mnS">${R.name ? '<b>' + esc(R.name) + '</b>. ' : ''}Ho usato: ${R.src.map(esc).join(', ') || 'valori standard'}.${R.miss.length ? ' Mancano: ' + R.miss.map(esc).join(', ') + '. Puoi correggerli qui sotto.' : ''}</p>
      <div class="mnF"><label>Modello<select data-k="tpl">${all.map(x => `<option value="${esc(x.id)}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label>Peso (kg)<input type="number" step=".1" data-k="w" value="${I.w}"></label><label>Massa grassa (%)<input type="number" step=".1" data-k="f" value="${I.f}"></label>
      <label>Altezza (cm)<input type="number" data-k="h" value="${I.h}"></label><label>Età<input type="number" data-k="age" value="${I.age}"></label>
      <label>Sesso<select data-k="sex"><option value="M" ${I.sex === 'M' ? 'selected' : ''}>Uomo</option><option value="F" ${I.sex === 'F' ? 'selected' : ''}>Donna</option></select></label>
      <label>Sedute a settimana<input type="number" min="2" max="6" data-k="days" value="${I.days}"></label><label>Passi al giorno<input type="number" step="500" data-k="steps" value="${I.steps}"></label>
      <label>Inizio<input type="date" data-k="start" value="${I.start}"></label></div>
      ${I.notes ? `<p class="mnS">Note dall'anamnesi: ${esc(I.notes)}</p>` : ''}
      <p class="mnS">${esc(t.desc || '')}</p>${M ? previewHTML(M) : '<p class="mnErr">Controlla peso, massa grassa e altezza.</p>'}
      <div class="mnA"><button type="button" class="btn ghost" data-x>Annulla</button><button type="button" class="btn" data-go ${M ? '' : 'disabled'}>Crea la mappa</button></div>
      ${w ? '' : `<p class="mnS">La mappa viene creata ${esc(forWho())}.</p>`}`;
      o.querySelectorAll('[data-k]').forEach(el => el.onchange = () => { const k = el.dataset.k; if (k === 'tpl') { R.tplId = el.value; const tt = all.find(x => x.id === el.value); if (tt && tt.goal) R.I.goal = tt.goal; } else R.I[k] = ['sex', 'start'].includes(k) ? el.value : parseFloat(el.value); if (k === 'w' || k === 'f') delete R.I.tdee; paint(); });
      const b = o.querySelector('[data-go]'); if (b && M) b.onclick = () => { M.I = Object.assign({}, R.I); apply(M, o); };
    };
    paint();
  }

  /* 2) modelli */
  function models() {
    const o = ov(''); let sel = null;
    const paint = () => {
      const my = myTpls(), all = my.concat(LIB);
      o.querySelector('.bx').innerHTML = `${hd('Modelli di mappa strategica')}
      <p class="mnS">Scegli un modello: lo adatto ai dati ${who() ? 'del cliente selezionato' : 'della scheda Esigenze e obiettivi'} (fabbisogno, sedute, passi) e poi puoi correggere ogni testo con "Modifica testi".</p>
      ${my.length ? '<h3 style="margin:10px 0 0">I tuoi modelli</h3><div class="mnL">' + my.map(t => card(t)).join('') + '</div><h3 style="margin:14px 0 0">Modelli di base</h3>' : ''}
      <div class="mnL">${LIB.map(t => card(t)).join('')}</div>
      <div class="mnA">${isPro() && API().get() ? '<button type="button" class="btn ghost" data-save>Salva la mappa aperta come modello</button>' : ''}<span style="flex:1"></span><button type="button" class="btn ghost" data-x>Chiudi</button><button type="button" class="btn" data-use ${sel ? '' : 'disabled'}>Usa il modello</button></div>`;
      function card(t) { return `<button type="button" class="mnC ${sel === t.id ? 'on' : ''}" data-t="${esc(t.id)}"><small>${esc((API().goals || {})[t.goal] || '')}${t.mine ? ' · tuo' : ''}</small><b>${esc(t.name)}</b><p>${esc(t.desc || '')}</p>${bar(t.T)}${t.mine ? `<small data-del="${esc(t.id)}" style="text-decoration:underline">Elimina</small>` : ''}</button>`; }
      o.querySelectorAll('[data-t]').forEach(b => b.onclick = async e => { const d = e.target.closest('[data-del]'); if (d) { e.stopPropagation(); await delMyTpl(d.dataset.del); paint(); return; } sel = b.dataset.t; paint(); });
      const sv = o.querySelector('[data-save]'); if (sv) sv.onclick = () => { const c = ov(`${hd('Salva come modello')}<label>Nome del modello<input type="text" id="mnTn" value="${esc((API().get().phases[0] || {}).name ? 'Il mio modello ' + (myTpls().length + 1) : '')}"></label><div class="mnA"><button type="button" class="btn ghost" data-x>Annulla</button><button type="button" class="btn" data-ok>Salva</button></div>`); c.querySelector('[data-ok]').onclick = async () => { const n = c.querySelector('#mnTn').value.trim(); if (!n) return; await saveMyTpl(n); c.remove(); paint(); }; };
      const u = o.querySelector('[data-use]'); if (u) u.onclick = async () => { const t = all.find(x => x.id === sel); if (!t) return; u.disabled = true; u.textContent = 'Preparo…'; let R; try { R = await collect(who()); } catch (e) { R = { I: API().inputs() }; } if (t.goal) R.I.goal = t.goal; apply(Object.assign(fromTemplate(t, R.I), { I: R.I }), o); };
    };
    paint();
  }

  /* 3) importa */
  function importer() {
    const o = ov(''); let tab = 'notion', got = null, err = '', busy = false;
    const paint = () => {
      const tok = localStorage.getItem('notionTok') || '';
      o.querySelector('.bx').innerHTML = `${hd('Importa una mappa')}
      <div class="mnT">${[['notion', 'Notion'], ['file', 'File o testo'], ['copia', 'Da un altro cliente']].map(([k, l]) => `<button type="button" data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${tab === 'notion' ? `<p class="mnS">Incolla il link della pagina "Timeline e Roadmap Operativa" del cliente (o del database Timeline). Leggo ogni fase con date, stato e i quattro fronti con Obiettivi, Struttura, Consigli pratici, Previsione strategica e Feedback.</p>
        <label>Link della pagina Notion<input type="url" id="mnUrl" placeholder="https://www.notion.so/..." value="${esc(o._url || '')}"></label>
        <details style="margin-top:8px" ${tok ? '' : 'open'}><summary class="mnS">Collegamento a Notion ${tok ? '(chiave salvata su questo dispositivo)' : '(da fare una volta)'}</summary>
        <p class="mnS">1. Apri notion.so/profile/integrations e crea un'integrazione interna (sola lettura dei contenuti). 2. Copia la "chiave segreta" e incollala qui sotto: resta solo su questo dispositivo. 3. In Notion apri la pagina "Progressi e Strategie Clienti", menu ⋯ → Connessioni → aggiungi l'integrazione: vale per tutte le pagine sotto.</p>
        <label>Chiave segreta dell'integrazione<input type="password" id="mnTok" placeholder="ntn_…" value="${esc(tok)}" autocomplete="off"></label></details>
        <div class="mnA"><button type="button" class="btn" data-read ${busy ? 'disabled' : ''}>${busy ? 'Leggo da Notion…' : 'Leggi da Notion'}</button></div>`
      : tab === 'file' ? `<p class="mnS">Va bene l'export di Notion (menu ⋯ → Esporta → Markdown e CSV, anche lo .zip così com'è), un file .md, .html, .txt o .csv, un documento Google esportato in HTML, oppure il testo copiato e incollato.</p>
        <input type="file" id="mnFile" multiple accept=".zip,.md,.markdown,.txt,.html,.htm,.csv,.json">
        <label style="display:block;margin-top:10px">Oppure incolla il testo<textarea id="mnTxt" placeholder="Fase 1: Analisi e adattamento&#10;Allenamento&#10;Obiettivi&#10;…"></textarea></label>
        <div class="mnA"><button type="button" class="btn" data-parse>Leggi</button></div>`
      : `<p class="mnS">Copia la mappa di un altro tuo cliente: fasi e testi uguali, date spostate a partire da oggi.</p><div id="mnCp" class="mnS">Carico i clienti…</div>`}
      ${err ? `<p class="mnErr">${esc(err)}</p>` : ''}
      ${got ? `<h3 style="margin:14px 0 4px">Anteprima${got.title ? ': ' + esc(got.title) : ''}</h3><label class="mnS">Inizio della mappa <input type="date" id="mnSt" value="${got.start}"></label>${previewHTML(got)}
        <div class="mnA"><button type="button" class="btn ghost" data-x>Annulla</button><button type="button" class="btn" data-go>Crea la mappa</button></div>` : ''}`;
      o.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; got = null; err = ''; paint(); });
      const rd = o.querySelector('[data-read]'); if (rd) rd.onclick = readNotion;
      const ps = o.querySelector('[data-parse]'); if (ps) ps.onclick = readLocal;
      const go = o.querySelector('[data-go]'); if (go) go.onclick = () => { const s = o.querySelector('#mnSt').value; if (s && s !== got.start) shift(got, s); apply(got, o); };
      if (tab === 'copia') loadCopy();
    };
    const shift = (M, s) => { M.start = s; };
    const done = (ph, opt) => { try { got = fromImport(ph, opt); err = ''; if (!got.phases.some(p => FRK.some(f => SEK.some(s => (p.fr[f][s] || '').trim())))) err = 'Ho trovato le fasi ma nessun testo nei fronti: controlla che la pagina abbia i titoli Allenamento, Alimentazione, Integrazione, Approccio e le sezioni Obiettivi, Struttura, Consigli pratici, Previsione strategica.'; } catch (e) { got = null; err = e.message || String(e); } paint(); };
    async function readNotion() {
      const url = o.querySelector('#mnUrl').value.trim(), tok = o.querySelector('#mnTok').value.trim(); o._url = url;
      if (!url) { err = 'Incolla il link della pagina.'; paint(); return; }
      if (tok) localStorage.setItem('notionTok', tok);
      busy = true; err = ''; got = null; paint();
      try {
        let au = {}; const D = dc(); if (D.sb) { const { data } = await D.sb.auth.getSession(); if (data.session) au = { authorization: 'Bearer ' + data.session.access_token }; }
        const r = await fetch('/api/notion', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, au), body: JSON.stringify({ url, token: tok }) });
        const j = await r.json().catch(() => ({}));
        busy = false;
        if (!r.ok) { err = j.error || ('Notion non risponde (' + r.status + ')'); paint(); return; }
        const pages = (j.phases || []).map(p => { const r2 = parse(p.md || '', p.name)[0] || { name: p.name, fr: {} }; return Object.assign(r2, { name: p.name || r2.name, start: p.start || r2.start, end: p.end || r2.end, status: p.status || '', has: true }); });
        done(pages, { title: j.title, src: 'notion' });
      } catch (e) { busy = false; err = 'Errore: ' + (e.message || e); paint(); }
    }
    async function readLocal() {
      const fl = o.querySelector('#mnFile').files, tx = o.querySelector('#mnTxt').value;
      try {
        if (fl && fl.length) { const R = await readFiles([...fl]); if (R.map) { got = R.map; err = ''; paint(); return; } done(R.phases, { title: R.title, src: 'file' }); }
        else if (tx.trim()) { const t = /<\/?(p|div|h\d|details|li)\b/i.test(tx) ? htmlText(tx) : tx; done(parse(t, ''), { src: 'testo' }); }
        else { err = 'Scegli un file o incolla il testo.'; paint(); }
      } catch (e) { err = 'Non riesco a leggere il file: ' + (e.message || e); paint(); }
    }
    async function loadCopy() {
      const box = o.querySelector('#mnCp'); const D = dc(); if (!box) return;
      if (!D.sb || !isPro()) { box.textContent = 'Disponibile per il coach collegato.'; return; }
      const [m, p] = await Promise.all([D.sb.from('maps').select('client_id,data,updated_at').eq('pro_id', D.me.id), D.sb.from('profiles').select('id,name').eq('pro_id', D.me.id)]);
      if (m.error) { box.textContent = m.error.message; return; }
      const nm = id => ((p.data || []).find(x => x.id === id) || {}).name || 'Cliente';
      const L = (m.data || []).filter(x => x.client_id !== who() && x.data && x.data.phases);
      if (!L.length) { box.textContent = 'Nessun altro cliente ha una mappa.'; return; }
      box.innerHTML = `<div class="mnL">${L.map((x, i) => `<button type="button" class="mnC" data-cp="${i}"><b>${esc(nm(x.client_id))}</b><small>${x.data.phases.length} fasi · ${x.data.weeks} settimane</small>${bar(x.data.phases.map(p => [p.name, p.w1 - p.w0, 1, p.tr || 'hyp']))}</button>`).join('')}</div>`;
      box.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { const s = L[+b.dataset.cp].data, c = JSON.parse(JSON.stringify(s));
        // i testi modificati diventano testi della fase, commenti e storico del cliente non si copiano
        c.phases.forEach((p, i) => FRK.forEach(f => SEK.forEach(k => { const e = (c.ed || {})[`${i}.${f}.${k}`]; if (e != null) p.fr[f][k] = e; })));
        got = Object.assign(c, { start: today(), ed: {}, fb: {}, src: 'copia', title: 'copia della mappa di ' + nm(L[+b.dataset.cp].client_id) }); err = ''; paint(); });
    }
    paint();
  }

  /* barra nella sezione Mappa */
  function mount() {
    const sec = $('v-mappa'); if (!sec || $('mnBar')) return;
    const b = document.createElement('div'); b.id = 'mnBar';
    b.innerHTML = `<button type="button" class="btn" data-a="one">Crea con un clic</button><button type="button" class="btn ghost" data-a="tpl">Modelli</button><button type="button" class="btn ghost" data-a="imp">Importa</button>`;
    const anchor = sec.querySelector('#mWrap'); anchor.parentNode.insertBefore(b, anchor);
    b.onclick = e => { const a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return; if (a.a === 'one') oneClick(); else if (a.a === 'tpl') models(); else if (a.a === 'imp') importer(); };
    vis();
  }
  // il cliente vede la mappa che gli prepara il coach: i pulsanti sono del coach (e della vista dimostrativa senza account)
  function vis() { const b = $('mnBar'); if (!b) return; const D = dc(); b.hidden = !!(D.me && D.prof && !isPro()); }
  addEventListener('dc-auth', vis);
  mount();

  window.MAPNEW = { LIB, parse, parseCsv, htmlText, collect, fromTemplate, fromImport, readZip, readFiles, goalOf, oneClick, models, importer };
})();
