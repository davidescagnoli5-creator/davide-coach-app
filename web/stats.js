/* Statistiche (Progressi, scheda cliente del coach, Nutrizione → Diario).
   Categorie in alto (o tutte di seguito), grafici a barre interattivi: due dita per allargare/stringere il periodo (7 giorni → 1 anno),
   trascina per scorrere nel tempo, tocca una barra per il valore. Su computer: ctrl + rotella, oppure i bottoni.
   Fonti: dispositivi (HDAYS del telefono; il coach legge health_days), Diario (food_diary, con micronutrienti), allenamenti (workout_logs). */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const addD = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
  /* formato italiano: migliaia con il punto, decimali con la virgola, niente -0,0 da float */
  const nf = (v, d = 0) => { if (v == null || !isFinite(v)) return '–'; const p = Math.pow(10, d); let r = Number((Math.round((+v + Number.EPSILON) * p) / p).toFixed(d)); if (r === 0) r = 0; return r.toLocaleString('it-IT', { useGrouping: 'always', minimumFractionDigits: d, maximumFractionDigits: d }); };
  const hm = v => { if (v == null || !isFinite(v)) return '–'; const t = Math.round(v); return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`; };
  const u = (d, s) => v => nf(v, d) + s;
  const MIC = () => (window.MICRO || []);

  const CATS = [['sonno', 'Sonno'], ['cuore', 'Cuore e recupero'], ['attivita', 'Attività'], ['corpo', 'Corpo'], ['alim', 'Alimentazione'], ['allen', 'Allenamento'], ['lab', 'Laboratorio']];
  // [chiave, nome, categoria, formato, fonte h/f/t, conto, più basso è meglio?]
  // conto: 1 = totale del periodo (allenamenti, serie, volume, minuti di allenamento); 2 = si accumula durante la giornata e si legge
  // come media al giorno (kcal, macro, micro, passi, acqua...): sommare i giorni di un mese darebbe un numero senza senso (Davide 28/12)
  const M = [
    ['sleepMin', 'Sonno', 'sonno', hm, 'h'], ['remMin', 'REM', 'sonno', hm, 'h'], ['deepMin', 'Profondo', 'sonno', hm, 'h'], ['lightMin', 'Leggero', 'sonno', hm, 'h'],
    ['awakeMin', 'Veglia', 'sonno', u(0, ' min'), 'h', 0, 1], ['inBedMin', 'Tempo a letto', 'sonno', hm, 'h'], ['sleepEff', 'Efficienza', 'sonno', u(0, ' %'), 'h'],
    ['sleepScore', 'Punteggio sonno', 'sonno', u(0, ''), 'h'], ['sleepHours','Sonno (ore inserite)','sonno',u(2,' ore'),'h'], ['sleepHrLow', 'FC minima notte', 'sonno', u(0, ' bpm'), 'h', 0, 1], ['latencyMin', 'Latenza sonno', 'sonno', u(0, ' min'), 'h', 0, 1], ['moveMin', 'Movimento', 'sonno', u(0, ' min'), 'h'],
    ['readiness', 'Readiness', 'cuore', u(0, ''), 'h'], ['recovery', 'Recovery', 'cuore', u(0, ' %'), 'h'], ['hrv', 'HRV', 'cuore', u(0, ' ms'), 'h'], ['rhr', 'FC a riposo', 'cuore', u(0, ' bpm'), 'h', 0, 1],
    ['spo2', 'Ossigeno nel sangue', 'cuore', u(1, ' %'), 'h'], ['heartRate','Frequenza cardiaca','cuore',u(0,' bpm'),'h'], ['resp', 'Respirazione', 'cuore', u(1, ' atti/min'), 'h'], ['skinTemp', 'Temperatura cutanea', 'cuore', v => (v >= 0 ? '+' : '−') + nf(Math.abs(v), 2) + ' °C', 'h'], ['vo2max', 'VO2 max', 'cuore', u(1, ' ml/kg/min'), 'h'],
    ['steps', 'Passi', 'attivita', u(0, ''), 'h', 2], ['activeKcal', 'Calorie attive', 'attivita', u(0, ''), 'h', 2], ['totalKcal', 'Calorie totali', 'attivita', u(0, ''), 'h', 2], ['distKm', 'Distanza', 'attivita', u(1, ' km'), 'h', 2],
    ['exMin', 'Minuti di allenamento', 'attivita', u(0, ' min'), 'h', 1], ['activityMin','Attività','attivita',u(0,' min'),'h',2], ['waterMl','Acqua','attivita',u(0,' ml'),'h',2], ['caloriesIn','Calorie assunte','attivita',u(0,' kcal'),'h',2], ['strain', 'Strain', 'attivita', u(1, ''), 'h'], ['floors', 'Piani saliti', 'attivita', u(0, ''), 'h', 2],
    ['weight', 'Peso', 'corpo', u(1, ' kg'), 'h', 0, 1], ['fat', 'Massa grassa', 'corpo', u(1, ' %'), 'h', 0, 1], ['lean', 'Massa magra', 'corpo', u(1, ' kg'), 'h'], ['muscle', 'Muscolo', 'corpo', u(1, ' kg'), 'h'],
    ['water', 'Acqua', 'corpo', u(1, ' %'), 'h'], ['waterKg','Acqua corporea','corpo',u(1,' kg'),'h'], ['visceral', 'Grasso viscerale', 'corpo', u(0, ''), 'h', 0, 1], ['bmr', 'Metabolismo basale', 'corpo', u(0, ' kcal'), 'h'],
    ['fatKg','Massa grassa (kg)','corpo',u(1,' kg'),'h',0,1],['musclePct','Muscolo %','corpo',u(1,' %'),'h'],['skm','Muscolo scheletrico','corpo',u(1,' kg'),'h'],['skmPct','Muscolo scheletrico %','corpo',u(1,' %'),'h'],['bone','Massa ossea','corpo',u(1,' kg'),'h'],['protein','Proteine %','corpo',u(1,' %'),'h'],['proteinKg','Massa proteica','corpo',u(1,' kg'),'h'],['subcut','Grasso sottocutaneo','corpo',u(1,' %'),'h',0,1],['bmi','BMI','corpo',u(1,''),'h',0,1],['ffmi','FFMI','corpo',u(1,''),'h'],['bodyAge','Età corporea','corpo',u(0,' anni'),'h',0,1],['stdWeight','Peso standard','corpo',u(1,' kg'),'h'],['waistHip','Vita/fianchi','corpo',u(2,''),'h',0,1],['waistHeight','Vita/altezza','corpo',u(2,''),'h',0,1],['bpSys','Pressione sistolica','corpo',u(0,' mmHg'),'h',0,1],['bpDia','Pressione diastolica','corpo',u(0,' mmHg'),'h',0,1],['glucose','Glicemia','corpo',u(0,' mg/dL'),'h',0,1],['height','Altezza','corpo',u(1,' cm'),'h'],['restingHr','FC a riposo (manuale)','corpo',u(0,' bpm'),'h',0,1],['fatFreeMass','Massa libera da grasso','corpo',u(1,' kg'),'h'],['tbwL','Acqua totale corporea','corpo',u(1,' L'),'h'],['ecwL','Acqua extracellulare','corpo',u(1,' L'),'h'],['icwL','Acqua intracellulare','corpo',u(1,' L'),'h'],['phaseAngle','Angolo di fase (PA)','corpo',u(1,' °'),'h'],['bcm','Massa cellulare','corpo',u(1,' kg'),'h'],['smi','Indice muscolare scheletrico','corpo',u(1,' kg/m²'),'h'],['visceralFatArea','Area grasso viscerale','corpo',u(1,' cm²'),'h'],['cholesterol','Colesterolo totale','corpo',u(1,' mg/dL'),'h'],['hdl','Colesterolo HDL','corpo',u(1,' mg/dL'),'h'],['ldl','Colesterolo LDL','corpo',u(1,' mg/dL'),'h'],['triglycerides','Trigliceridi','corpo',u(1,' mg/dL'),'h'],['hba1c','Emoglobina glicata (HbA1c)','corpo',u(2,' %'),'h'],['hydrationPct','Idratazione','corpo',u(1,' %'),'h'],['naKRatio','Na/K scambiabile','corpo',u(2,''),'h'],['reactanceOhm','Reattanza','corpo',u(1,' Ohm'),'h'],['resistanceOhm','Resistenza','corpo',u(1,' Ohm'),'h'],
    ...[['alp','ALP',' U/L',0],['albumin','Albumina',' g/dL',2],['alt','ALT (GPT)',' U/L',0],['antiTpo','Anti-TPO',' UI/mL',1],['ast','AST (GOT)',' U/L',0],['bun','Azotemia (BUN)',' mg/dL',1],['bilirubinTotal','Bilirubina totale',' mg/dL',2],['nonHdlCholesterol','Colesterolo non-HDL',' mg/dL',1],['creatinine','Creatinina',' mg/dL',2],['hematocrit','Ematocrito (Hct)',' %',1],['hemoglobin','Emoglobina (Hb)',' g/dL',2],['ferritin','Ferritina',' ng/mL',1],['ft3','FT3',' pg/mL',2],['ft4','FT4',' ng/dL',2],['ggt','GGT',' U/L',0],['wbc','Globuli bianchi (WBC)',' 10³/µL',2],['rbc','Globuli rossi (RBC)',' 10⁶/µL',2],['homaIr','HOMA-IR','',2],['insulin','Insulina',' µU/mL',2],['lymphocytes','Linfociti',' %',1],['mch','MCH',' pg',1],['mchc','MCHC',' g/dL',2],['mcv','MCV',' fL',1],['neutrophils','Neutrofili',' %',1],['platelets','Piastrine (PLT)',' 10³/µL',0],['rdw','RDW',' %',2],['tsh','TSH',' µUI/mL',3],['uricAcid','Uricemia',' mg/dL',2],['egfr','eGFR',' mL/min/1.73m²',1]].map(([k,l,un,dec])=>[k,l,'lab',u(dec,un),'h']),
    ...[['waist','Vita'],['hips','Fianchi'],['abdominal','Addome'],['chest','Petto'],['shoulders','Spalle'],['neck','Collo'],['arm','Braccio'],['armL','Braccio sinistro'],['armR','Braccio destro'],['forearmL','Avambraccio sinistro'],['forearmR','Avambraccio destro'],['wrist','Polso'],['glutes','Glutei'],['thigh','Coscia'],['thighL','Coscia sinistra'],['thighR','Coscia destra'],['calf','Polpaccio'],['calfL','Polpaccio sinistro'],['calfR','Polpaccio destro'],['ankle','Caviglia'],['forearm','Avambraccio'],['wristL','Polso sinistro'],['wristR','Polso destro'],['ankleL','Caviglia sinistra'],['ankleR','Caviglia destra'],['upperChest','Torace superiore'],['underChest','Sottoseno'],['highHips','Fianchi alti'],['armRContracted','Braccio destro contratto'],['armLContracted','Braccio sinistro contratto'],['thighRMedial','Coscia destra (mediale)'],['thighLMedial','Coscia sinistra (mediale)'],['thighDistalR','Coscia distale destra'],['thighDistalL','Coscia distale sinistra'],['thighProximalR','Coscia prossimale destra'],['thighProximalL','Coscia prossimale sinistra'],['umbilicus','Ombelico'],['thorax','Torace']].map(([k,l])=>[k,l,'corpo',u(1,' cm'),'h']),
    ...[['skinAbdominal','Plica addominale'],['skinAxillary','Plica ascellare'],['skinBiceps','Plica bicipitale'],['skinThigh','Plica coscia'],['skinPectoral','Plica pettorale'],['skinCalf','Plica polpaccio'],['skinSuprailiac','Plica soprailiaca'],['skinSubscapular','Plica sottoscapolare'],['skinTriceps','Plica tricipitale']].map(([k,l])=>[k,l,'corpo',u(1,' mm'),'h']),
    ...[['squat1rm','Squat 1RM',' kg'],['bench1rm','Panca piana 1RM',' kg'],['deadlift1rm','Stacco 1RM',' kg'],['ohp1rm','Military press 1RM',' kg'],['row1rm','Rematore 1RM',' kg'],['pullupKg','Trazioni zavorrate',' kg'],['pullups','Trazioni massime',' rip.'],['dips','Dip massime',' rip.'],['pushups','Piegamenti massimi',' rip.'],['plankSec','Plank',' sec'],['run5kMin','Corsa 5 km',' min'],['run10kMin','Corsa 10 km',' min'],['frontSquat1rm','Front squat 1RM',' kg'],['legPress1rm','Leg press 1RM',' kg'],['hipThrust1rm','Hip thrust 1RM',' kg'],['rdl1rm','Stacco rumeno 1RM',' kg'],['inclineBench1rm','Panca inclinata 1RM',' kg'],['closeGripBench1rm','Panca presa stretta 1RM',' kg'],['dipKg','Dip zavorrate',' kg'],['latPulldown1rm','Lat machine 1RM',' kg'],['cableRow1rm','Pulley 1RM',' kg'],['curl1rm','Curl bilanciere 1RM',' kg'],['tricepsPushdown1rm','Pushdown tricipiti 1RM',' kg'],['lateralRaise1rm','Alzate laterali 1RM',' kg'],['legExt1rm','Leg extension 1RM',' kg'],['legCurl1rm','Leg curl 1RM',' kg'],['calfRaise1rm','Calf raise 1RM',' kg'],['clean1rm','Girata 1RM',' kg'],['snatch1rm','Strappo 1RM',' kg'],['jerk1rm','Spinta sopra la testa 1RM',' kg'],['farmerCarryM','Farmer carry',' m'],['deadHangSec','Dead hang',' sec'],['burpees1min','Burpee in 1 minuto',' rip.'],['row2kMin','Remoergometro 2 km',' min'],['sprint100Sec','Sprint 100 m',' sec'],['verticalJumpCm','Salto verticale',' cm'],['gripKg','Forza di presa',' kg']].map(([k,l,un])=>[k,l,'allen',u(1,un),'h']),
    ['kcal', 'Kcal', 'alim', u(0, ' kcal'), 'f', 2], ['p', 'Proteine', 'alim', u(0, ' g'), 'f', 2], ['c', 'Carboidrati', 'alim', u(0, ' g'), 'f', 2], ['f', 'Grassi', 'alim', u(0, ' g'), 'f', 2], ['@micro', 'Micronutriente', 'alim', null, 'f', 2],
    ['sessions', 'Allenamenti', 'allen', u(0, ''), 't', 1], ['sets', 'Serie completate', 'allen', u(0, ''), 't', 1], ['volume', 'Volume (kg × ripetizioni)', 'allen', u(0, ' kg'), 't', 1], ['@ex', 'Massimale stimato', 'allen', u(1, ' kg'), 't']
  ];
  const ZOOM = [7, 14, 30, 90, 180, 365];

  /* ---------- dati (condivisi tra le viste) ---------- */
  const cache = {};
  const inflight = {};
  const hdLocal = () => { const m = {}; (window.HDAYS ? window.HDAYS() : []).forEach(x => { m[x.day] = x; }); return m; };
  async function data(uid, force) {
    const key = uid || 'local', c = cache[key]; if (c && !force && Date.now() - c.at < 60e3) return c;
    if (inflight[key] && !force) return inflight[key];
    const p = dataLoad(uid, force, key);
    inflight[key] = p;
    try { return await p; } finally { delete inflight[key]; }
  }
  async function dataLoad(uid, force, key) {
    const d = dc(), from = addD(iso(new Date()), -400), out = { at: Date.now(), H: {}, F: {}, T: {}, EX: {}, exN: {}, plan: null };
    const jobs = [];
    let hdRows = [], dailyRows = [], metRows = [];
    if (uid && d.sb) {
      jobs.push(d.sb.from('health_days').select('day,data').eq('client_id', uid).gte('day', from).order('day', { ascending: true }).limit(1000).then(r => { hdRows = r.data || []; out.hErr = r.error && r.error.message; }));
      /* Sorgenti wearable server-side: la readiness Oura vive in wearable_daily (sync Edge Function)
         e le chiavi health_days possono usare alias (readiness_score, restingHr...). La fusione
         WEARDAYS.mergeHealthRows normalizza e unisce le tre sorgenti come fa la home cliente. */
      jobs.push((async () => {
        const q = col => d.sb.from('wearable_daily').select('*').eq(col, uid).gte('day', from).order('day', { ascending: true }).limit(500).then(r => r.error ? [] : (r.data || []), () => []);
        dailyRows = await q('patient_id'); // unica colonna del proprietario in produzione
      })());
      jobs.push(d.sb.from('wearable_metrics').select('provider,metric,value,day,ts,raw').eq('user_id', uid).gte('day', from).order('day', { ascending: true }).limit(5000).then(r => { metRows = r.error ? [] : (r.data || []); }, () => {}));
      jobs.push(d.sb.from('food_diary').select('day,kcal,p,c,f,data').eq('client_id', uid).gte('day', from).limit(20000).then(r => { if (r.error) { out.fErr = r.error.message; return; } (r.data || []).forEach(x => putF(out.F, x)); }));
      jobs.push(d.sb.from('workout_logs').select('done_at,name,data').eq('client_id', uid).gte('done_at', from).limit(2000).then(r => { (r.data || []).forEach(l => putT(out, l)); }));
      if (isPro()) jobs.push(d.sb.from('meal_plans').select('plan').eq('client_id', uid).maybeSingle().then(r => { const P = r.data && r.data.plan; out.plan = P && window.NUTRI ? window.NUTRI.eff(P) : P; }));
    }
    /* ogni query ha un tetto di 12 s: una richiesta appesa non deve lasciare la vista vuota */
    await Promise.all(jobs.map(j => Promise.race([Promise.resolve(j).catch(() => {}), new Promise(res => setTimeout(res, 12000))])));
    out.H = window.WEARDAYS ? window.WEARDAYS.mergeHealthRows(hdRows, dailyRows, metRows) : hdRows.reduce((H, x) => (H[x.day] = x.data || {}, H), {});
    if (!isPro()) {
      /* cliente: lo storico server (health_days/wearable_daily) resta la base, i dati locali del telefono vincono per chiave */
      const loc = hdLocal(); Object.keys(loc).forEach(day => { out.H[day] = Object.assign({}, out.H[day] || {}, loc[day]); });
      out.plan = window.NUTRI && window.NUTRI.plan();
      if (!uid || out.fErr) for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^diary:\d{4}-/.test(k)) continue; try { JSON.parse(localStorage.getItem(k)).forEach(r => putF(out.F, Object.assign({ day: k.slice(6) }, r))); } catch (e) {} }
    }
    Object.values(out.H).forEach(o => { if(o.circ)Object.keys(o.circ).forEach(k=>{if(o[k]==null)o[k]=o.circ[k]}); if(o.perf)Object.keys(o.perf).forEach(k=>{if(o[k]==null)o[k]=o.perf[k]}); if(o.skin)Object.keys(o.skin).forEach(k=>{if(o[k]==null)o[k]=o.skin[k]}); if (o.weight && o.fat && o.lean == null) o.lean = Math.round(o.weight * (1 - o.fat / 100) * 10) / 10; });
    return cache[key] = out;
  }
  function putF(F, r) { const o = F[r.day] = F[r.day] || { kcal: 0, p: 0, c: 0, f: 0, micro: {} }; ['kcal', 'p', 'c', 'f'].forEach(k => o[k] += +r[k] || 0);
    const m = r.data && r.data.micro; if (m) Object.keys(m).forEach(k => o.micro[k] = (o.micro[k] || 0) + (+m[k] || 0)); }
  function putT(out, l) { const day = iso(new Date(l.done_at)), o = out.T[day] = out.T[day] || { sessions: 0, sets: 0, volume: 0 }; o.sessions++;
    (l.data || []).forEach(x => { const nm = x.name || 'Esercizio'; (x.sets || []).filter(s => s.done).forEach(s => { o.sets++; const kg = parseFloat(String(s.load ?? '').replace(',', '.')), rp = parseInt(s.reps, 10);
      if (kg > 0 && rp > 0) { o.volume += kg * rp; const e = rp === 1 ? kg : kg * (1 + rp / 30); const E = out.EX[nm] = out.EX[nm] || {}; E[day] = Math.max(E[day] || 0, Math.round(e * 10) / 10); out.exN[nm] = (out.exN[nm] || 0) + 1; } }); }); }
  addEventListener('dc-diary', () => Object.keys(cache).forEach(k => cache[k].at = 0));

  /* ---------- una vista statistiche ---------- */
  function Stats(o) {
    const S = { cat: localStorage.getItem('stCat' + o.key) || (o.cats ? o.cats[0] : 'all'), N: +localStorage.getItem('stN' + o.key) || 30, gran: localStorage.getItem('stGran' + o.key) || 'auto', from: '', to: '', end: 0, sel: null, micro: localStorage.getItem('stMicro') || 'fiber', ex: null, D: null, win: {} };
    /* periodo salvato non allineato (vecchie versioni): aggancialo al gradino più vicino,
       così un'etichetta è sempre attiva e «1 anno» non diventa «365 g» */
    if (!ZOOM.includes(S.N)) S.N = ZOOM.reduce((a, b) => Math.abs(b - S.N) < Math.abs(a - S.N) ? b : a, 30);
    if (!['auto', 'day', 'week', 'month'].includes(S.gran)) S.gran = 'auto';
    let lastUid; /* scheda cliente: al cambio cliente i filtri ripartono da zero */
    let host = null, uidOf = o.uid;
    const cats = () => o.cats ? CATS.filter(c => o.cats.includes(c[0])) : CATS;
    const effGran = () => S.gran === 'auto' ? (S.N > 180 ? 'month' : S.N > 62 ? 'week' : 'day') : S.gran;
    const span = () => { let last = addD(iso(new Date()), -S.end), first = addD(last, -S.N + 1);
      if (S.from && S.to && S.from <= S.to) { first = S.from; last = S.to; }
      const gran = effGran(), wk = gran !== 'day', B = [];
      if (gran === 'day') for (let k = first; k <= last; k = addD(k, 1)) B.push({ a: k, b: k, days: [k] });
      else if (gran === 'week') { let a = first; const wd = (new Date(a + 'T12:00').getDay() + 6) % 7; a = addD(a, -wd); for (; a <= last; a = addD(a, 7)) { const days = []; for (let i = 0; i < 7; i++) { const k = addD(a, i); if (k >= first && k <= last) days.push(k); } B.push({ a, b: addD(a, 6), days }); } }
      else { let a = first.slice(0, 8) + '01'; for (; a <= last;) { const d = new Date(a + 'T12:00'), nx = iso(new Date(d.getFullYear(), d.getMonth() + 1, 1)), days = []; for (let k = a; k < nx; k = addD(k, 1)) if (k >= first && k <= last) days.push(k); B.push({ a, b: addD(nx, -1), days }); a = nx; } }
      return { first, last, wk, gran, B: B.slice(-120) }; };
    /* giorno con pasti scritti ma senza calorie né macro: non è un giorno a 0 kcal, è un giorno senza dati */
    const noNutr = f => !(f.kcal || f.p || f.c || f.f);
    const val = (m, day) => { const D = S.D; if (!D) return null; const [k, , , , src] = m;
      if (src === 'h') { const v = D.H[day] && D.H[day][k]; return v == null || !isFinite(v) ? null : +v; }
      if (src === 'f') { const f = D.F[day]; if (!f) return null; if (k === '@micro') { const v = f.micro[S.micro]; return v == null ? null : v; } return noNutr(f) ? null : f[k]; }
      if (k === '@ex') { const E = D.EX[S.ex]; return E && E[day] != null ? E[day] : null; }
      const t = D.T[day]; return t ? t[k] : (D.T && Object.keys(D.T).length ? 0 : null); };
    const LASTK = M.filter(m=>(m[2]==='corpo'||m[2]==='lab')||/1rm|pullup|dips|pushups|plank|run/.test(m[0])).map(m=>m[0]);
    const aggKind = m => m[5] === 1 ? 'totale del periodo' : m[5] === 2 ? 'media al giorno' : m[0] === '@ex' ? 'massimo del periodo' : LASTK.includes(m[0]) ? 'ultimo valore' : 'media dei giorni con dati';
    /* giorni con un valore; per le medie al giorno oggi resta fuori finché è in corso, a meno che sia l'unico giorno */
    const pairsOf = (m, days) => { const all = days.map(d => [d, val(m, d)]).filter(x => x[1] != null); if (m[5] !== 2) return all; const t = iso(new Date()), done = all.filter(x => x[0] !== t); return done.length ? done : all; };
    const agg = (m, days) => { const pairs = pairsOf(m, days); if (!pairs.length) return null; const v = pairs.map(x => x[1]);
      if (m[5] === 1) return v.reduce((a, b) => a + b, 0); if (m[0] === '@ex') return Math.max(...v); if (LASTK.includes(m[0])) return pairs[pairs.length - 1][1]; return v.reduce((a, b) => a + b, 0) / v.length; };
    const target = m => { const P = S.D && S.D.plan; if (!P || m[4] !== 'f' || !['kcal', 'p', 'c', 'f'].includes(m[0])) return null; return +P[m[0]] || null; };
    const fmt = m => m[0] === '@micro' ? (v => { const x = MIC().find(z => z[0] === S.micro) || ['', '', '']; return nf(v, v < 10 ? 1 : 0) + ' ' + x[2]; }) : m[3];
    const dlab = (k, o2) => new Date(k + 'T12:00').toLocaleDateString('it-IT', o2 || { day: 'numeric', month: 'short' });

    function chart(m, sp) {
      const f = fmt(m), vals = sp.B.map(b => agg(m, b.days)), have = vals.filter(v => v != null);
      if (!have.length) return '';
      const sum = m[5] === 1, days = sp.B.flatMap(b => b.days), P = pairsOf(m, days), today = iso(new Date()), hasToday = days.includes(today) && val(m, today) != null;
      const spanLen = Math.round((new Date(sp.last + 'T12:00') - new Date(sp.first + 'T12:00')) / 864e5) + 1; const prevDays = []; for (let k = addD(sp.first, -spanLen); k < sp.first; k = addD(k, 1)) prevDays.push(k);
      const cur = agg(m, days), prev = agg(m, prevDays);
      const dl = prev != null && cur != null ? cur - prev : null, tiny = dl != null && Math.abs(dl) <= Math.abs(cur) * .005, good = dl == null || tiny ? '' : ((dl < 0) === !!m[6] ? 'up' : 'dn');
      const CZ = window.CHARTZOOM, nb = sp.B.length;
      const win = CZ ? CZ.clampWin(S.win[m[0]] || [0, nb], 0, nb, Math.min(2, nb)) : [0, nb];
      const i0 = Math.max(0, Math.floor(win[0])), i1 = Math.min(nb, Math.ceil(win[1]));
      const visVals = vals.slice(i0, i1).filter(v => v != null);
      const tg = target(m), lo0 = !!m[5] || m[4] === 'f' || m[0] === 'steps', mn = Math.min(...(visVals.length ? visVals : have)), mx = Math.max(...(visVals.length ? visVals : have), tg || -Infinity), lo = lo0 ? 0 : mn - (mx - mn) * .25 - Math.abs(mn) * .02, hi = mx + (mx - lo) * .04 || 1;
      const H = v => Math.max(3, (v - lo) / ((hi - lo) || 1) * 100);
      const selI = S.sel && S.sel[0] === m[0] ? S.sel[1] : null, sv = selI != null ? vals[selI] : null, sb = selI != null ? sp.B[selI] : null;
      const lv = (() => { for (let i = vals.length - 1; i >= 0; i--) { if (vals[i] == null) continue; const dys = sp.B[i].days; for (let j = dys.length - 1; j >= 0; j--) { const vv = val(m, dys[j]); if (vv != null) return { v: vv, d: dys[j] }; } return { v: vals[i], d: sp.B[i].b > sp.last ? sp.last : sp.B[i].b }; } return null; })();
      const lbl = m[0] === '@micro' ? (MIC().find(z => z[0] === S.micro) || [0, 'Micronutriente'])[1] : m[0] === '@ex' ? 'Massimale stimato · ' + (S.ex || '') : m[1];
      const gg = n => n === 1 ? '1 giorno' : n + ' giorni', plus = L => L.reduce((t, x) => t + x[1], 0);
      /* media al giorno: su quanti giorni è fatta, oggi in corso, obiettivo; il totale solo a settimane e mesi, sempre con il suo nome */
      const onlyToday = m[5] === 2 && P.length === 1 && P[0][0] === today, noK = m[0] === 'kcal' ? days.filter(d => S.D.F[d] && noNutr(S.D.F[d])).length : 0;
      const kind = m[5] === 2 ? (onlyToday ? 'oggi, finora' : `${aggKind(m)} · ${gg(P.length)} con dati${hasToday ? ' · oggi escluso' : ''}`) : aggKind(m) + (sum && hasToday ? ' · oggi compreso' : '');
      const more = m[5] !== 2 ? '' : (tg ? `<small>obiettivo ${esc(f(tg))} al giorno</small>` : '') + (sp.wk && !onlyToday ? `<small>totale ${esc(f(plus(P)))} in ${gg(P.length)}</small>` : '') + (noK ? `<small>${noK === 1 ? '1 giorno con pasti senza calorie, non contato' : noK + ' giorni con pasti senza calorie, non contati'}</small>` : '');
      const sp2 = sb && sp.wk && m[5] === 2 && sv != null ? pairsOf(m, sb.days) : null;
      const head = sb ? `<span class="stSel">${sp.gran === 'month' ? dlab(sb.a, { month: 'long', year: 'numeric' }) : sp.gran === 'week' ? 'Sett. ' + dlab(sb.a) : dlab(sb.a, { weekday: 'short', day: 'numeric', month: 'short' })}: <b>${sv == null ? 'nessun dato' : esc(f(sv))}</b>${sp2 ? ` al giorno <small>totale ${esc(f(plus(sp2)))} in ${gg(sp2.length)}</small>` : sb.a === today && sb.b === today && m[5] === 2 && sv != null ? ' <small>finora</small>' : ''}</span>`
        : `<b>${esc(f(cur))}</b><small>${kind}</small>${more}${lv && !onlyToday ? `<small>${m[5] === 2 && lv.d === today ? `oggi finora ${esc(f(lv.v))}` : `ultimo ${esc(f(lv.v))} · ${esc(dlab(lv.d))}`}</small>` : ''}${dl != null ? `<em class="${good}">${tiny ? 'stabile' : (dl >= 0 ? '+' : '−') + (f === hm ? Math.round(Math.abs(dl)) + ' min' : esc(f(Math.abs(dl))).replace(/^[+−]/, ''))} vs periodo prima</em>` : ''}`;
      const xticks = (() => { const spanW = win[1] - win[0], cnt = spanW <= 6 ? Math.max(2, i1 - i0) : 5, idx = [];
        for (let i = 0; i < cnt; i++) { const k = Math.min(nb - 1, Math.max(0, Math.round(win[0] + spanW * i / (cnt - 1)))); if (!idx.includes(k)) idx.push(k); }
        return idx.map(k => `<span>${esc(dlab(sp.B[k].b > sp.last ? sp.last : sp.B[k].a))}</span>`).join(''); })();
      const zoomed = win[0] > 0 || win[1] < nb;
      return `<div class="stCh" data-sec="${esc(m[0])}" data-sec-l="${esc(m[0] === '@micro' ? 'Micronutrienti' : m[0] === '@ex' ? 'Massimale per esercizio' : m[1])}"><div class="czBtns" role="group" aria-label="Zoom grafico"><button type="button" data-czb="out" data-m="${esc(m[0])}" aria-label="Allontana" ${zoomed ? '' : 'disabled'}>−</button><button type="button" data-czb="in" data-m="${esc(m[0])}" aria-label="Avvicina">+</button><button type="button" data-czb="reset" data-m="${esc(m[0])}" aria-label="Reimposta zoom" ${zoomed ? '' : 'disabled'}>⤾</button></div><div class="stT"><span class="stL">${esc(lbl)} <span class="stInfo" title="Tocca il riquadro per i dettagli" aria-label="Dettagli disponibili toccando il riquadro" style="display:inline-grid;place-items:center;width:18px;height:18px;border:1.5px solid var(--blu);border-radius:50%;color:var(--blu);font-size:12px;font-weight:800;vertical-align:2px">i</span></span>${head}</div>
        ${m[0] === '@micro' ? `<select class="stPick" data-micro>${MIC().map(z => `<option value="${z[0]}" ${z[0] === S.micro ? 'selected' : ''}>${esc(z[1])}</option>`).join('')}</select>` : ''}
        ${m[0] === '@ex' ? `<select class="stPick" data-ex>${Object.keys(S.D.exN).sort((a, b) => S.D.exN[b] - S.D.exN[a]).map(z => `<option ${z === S.ex ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select>` : ''}
        <div class="stBars" data-m="${esc(m[0])}" tabindex="0" role="application" aria-label="Grafico zoomabile: pizzica o rotella per zoomare, trascina per spostarti, doppio tocco per reimpostare, tocca una barra per il valore">${tg ? `<span class="tg" style="bottom:${H(tg)}%" title="Obiettivo ${esc(f(tg))}"></span>` : ''}${vals.slice(i0, i1).map((v, j) => { const i = i0 + j; return `<i data-i="${i}" class="${i === selI ? 'on' : ''}${v == null ? ' nd' : ''}" style="height:${v == null ? 0 : H(v)}%"></i>`; }).join('')}</div>
        <div class="stX">${xticks}</div></div>`;
    }
    function hypCard(sp) {
      if (!window.HYPSVG || !S.D) return ''; let day = null;
      if (S.sel && !sp.wk && M.find(m => m[0] === S.sel[0] && m[2] === 'sonno')) { const k = sp.B[S.sel[1]] && sp.B[S.sel[1]].a; if (k && S.D.H[k] && S.D.H[k].hyp) day = k; }
      if (!day) day = Object.keys(S.D.H).filter(k => S.D.H[k].hyp && k <= sp.last).sort().pop();
      if (!day) return ''; const h = S.D.H[day];
      return `<div class="stCh stHyp" data-sec="hyp" data-sec-l="Fasi del sonno"><div class="stT"><span class="stL">Fasi del sonno · ${esc(dlab(day, { weekday: 'long', day: 'numeric', month: 'long' }))}</span>${h.sleepMin ? `<b>${hm(h.sleepMin)}</b><small>${['remMin', 'lightMin', 'deepMin'].filter(k => h[k]).map(k => ({ remMin: 'REM ', lightMin: 'leggero ', deepMin: 'profondo ' })[k] + hm(h[k])).join(' · ')}</small>` : ''}</div>${window.HYPSVG(h.hyp, { czKey: 'st:hyp:' + o.key + ':' + day })}
        <p class="note" style="margin:0">Tocca una barra del sonno per vedere quella notte.</p></div>`;
    }
    /* Card wearable sempre visibili (regola: ogni metrica citata deve esserci):
       se nel periodo non ci sono dati, la card resta con l'ultimo valore noto o "—" in attesa di sync. */
    const ALWAYS = ['readiness', 'rhr', 'totalKcal', 'latencyMin', 'moveMin'];
    const lastEver = m => { if (!S.D || m[4] !== 'h') return null; const days = Object.keys(S.D.H).sort().reverse(); for (const d of days) { const v = val(m, d); if (v != null) return { v, d }; } return null; };
    function emptyCard(m) {
      const lv = lastEver(m), f = fmt(m);
      return `<div class="stCh" data-sec="${esc(m[0])}" data-sec-l="${esc(m[1])}"><div class="stT"><span class="stL">${esc(m[1])}</span>${lv ? `<b>${esc(f(lv.v))}</b><small>ultimo · ${esc(dlab(lv.d, { day: 'numeric', month: 'short', year: 'numeric' }))}</small>` : '<b>—</b><small>in attesa della sincronizzazione del dispositivo</small>'}</div><p class="note" style="margin:0">${lv ? 'Nessun dato nel periodo selezionato: il grafico compare appena arrivano nuove sincronizzazioni.' : 'Collega o sincronizza il dispositivo in Dispositivi: il valore compare qui da solo.'}</p></div>`;
    }
    function charts() {
      const sp = span(), show = S.cat === 'all' ? cats() : cats().filter(c => c[0] === S.cat);
      if (S.D && !S.ex) S.ex = Object.keys(S.D.exN).sort((a, b) => S.D.exN[b] - S.D.exN[a])[0] || null;
      const html = show.map(([ck, cn]) => { const L = M.filter(m => m[2] === ck && !(m[0] === '@ex' && !S.ex)).map(m => chart(m, sp) || (ALWAYS.includes(m[0]) ? emptyCard(m) : '')).filter(Boolean); const hy = ck === 'sonno' ? hypCard(sp) : '';
        if (!L.length && !hy) return S.cat === 'all' ? '' : `<p class="note">${emptyTxt(ck)}</p>`;
        return `${S.cat === 'all' && !o.cats ? `<h3>${cn}</h3>` : ''}<div class="stG" data-lay="st-${o.key}-${ck}" data-lay-l="${esc(cn)}">${hy}${L.join('')}</div>`; }).join('');
      return html || `<p class="note">${S.cat === 'all' ? 'Nessun dato in questo periodo. Diario, bilancia, dispositivi e allenamenti riempiono questa pagina da soli.' : ''}</p>`;
    }
    /* Laboratorio vuoto: i referti non arrivano dai dispositivi, si inseriscono a mano.
       Il messaggio rimanda a «Nuova misurazione» (pulsante vero per il cliente, percorso per il coach). */
    const emptyTxt = ck => ck === 'lab'
      ? (isPro() ? 'Nessun dato di laboratorio in questo periodo. I valori dei referti si inseriscono da Progressi → «+ Nuova misurazione» → Laboratorio e clinica: chiedi al cliente di caricarli lì, oppure allarga il periodo (1 anno) per vedere referti più vecchi.'
                 : 'Nessun dato di laboratorio in questo periodo. Inserisci i valori del referto da «+ Nuova misurazione» → Laboratorio e clinica. <button type="button" class="chip" data-pgnew>Apri Nuova misurazione</button>')
      : ck === 'alim' ? 'Nessun pasto registrato nel Diario in questo periodo.' : ck === 'allen' ? 'Nessun allenamento completato in questo periodo.' : isPro() ? 'Nessun dato: arriva quando il cliente apre l\'app con i dispositivi collegati (serve l\'app aggiornata).' : 'Nessun dato: collega i dispositivi o la bilancia in Dispositivi.';
    const zlab = n => n === 7 ? '7 g' : n === 14 ? '14 g' : n === 30 ? '1 mese' : n === 90 ? '3 mesi' : n === 180 ? '6 mesi' : n === 365 ? '1 anno' : n + ' g';
    const rangeTxt = () => { const sp = span(); const lab = (S.from && S.to) ? 'periodo scelto' : zlab(S.N); return `${lab} · ${dlab(sp.first)} – ${dlab(sp.last, { day: 'numeric', month: 'short', year: 'numeric' })}`; };
    function paintCharts() { if (!host) return; const c = host.querySelector('.stC'); if (c) c.innerHTML = charts(); const r = host.querySelector('.stRg'); if (r) r.textContent = rangeTxt() + ' · ' + ({day:'a giorni',week:'a settimane',month:'a mesi'}[span().gran] || ''); host.querySelectorAll('[data-gran]').forEach(b => b.classList.toggle('on', b.dataset.gran === effGran()));
      host.querySelectorAll('[data-z]').forEach(b => b.classList.toggle('on', +b.dataset.z === S.N)); const nx = host.querySelector('[data-o="1"]'); if (nx) nx.disabled = S.end <= 0;
      /* ipnogramma e grafici [data-czk]: aggancio immediato, senza attendere il MutationObserver (vista coach inclusa) */
      if (window.CHARTZOOM && window.CHARTZOOM.scan) window.CHARTZOOM.scan(host); }
    /* cambio cliente in scheda (o scelta cliente del coach): categoria, periodo, aggregazione,
       intervallo Da/A, selezione e zoom grafici ripartono dai valori iniziali, mai ereditati */
    function resetFilters() {
      S.cat = o.cats ? o.cats[0] : 'all'; S.N = 30; S.gran = 'auto';
      S.from = ''; S.to = ''; S.end = 0; S.sel = null; S.win = {}; S.ex = null;
      try { localStorage.removeItem('stCat' + o.key); localStorage.removeItem('stN' + o.key); localStorage.removeItem('stGran' + o.key); } catch (e) {}
    }
    async function draw(force) {
      if (!host) return; const uid = uidOf();
      if (lastUid !== undefined && uid !== lastUid && (isPro() || (uid && lastUid))) resetFilters();
      lastUid = uid;
      try {
        if (isPro() && !uid && !o.cats) { host.innerHTML = head() + '<p class="sub">Scegli un cliente per vedere le sue statistiche.</p>'; return; }
        /* Rientro nella vista: i grafici si ridisegnano subito dai dati già in memoria,
           l'aggiornamento arriva in sottofondo (mai area vuota in attesa della rete). */
        if (S.D && S.D._uid === uid) {
          host.innerHTML = head() + `<div class="stC">${charts()}</div>`; paintCharts();
          if (force || Date.now() - S.D.at > 60e3) { const h0 = host; data(uid, true).then(D => { if (host !== h0 || uidOf() !== uid) return; S.D = D; S.D._uid = uid; host.innerHTML = head() + `<div class="stC">${charts()}</div>`; paintCharts(); }).catch(() => {}); }
          return;
        }
        host.innerHTML = head() + '<p class="note">Carico…</p>'; S.D = await data(uid, force); S.D._uid = uid;
        host.innerHTML = head() + `<div class="stC">${charts()}</div>`; paintCharts();
      } catch (e) {
        host.innerHTML = head() + `<p class="note">Statistiche non caricate (${esc(String(e.message || e))}). <button type="button" data-st-reload>Ricarica</button></p>`;
      }
    }
    function head() {
      const chips = o.cats ? '' : `<div class="stK">${[['all', 'Tutte']].concat(cats()).map(c => `<button type="button" data-c="${c[0]}" class="${S.cat === c[0] ? 'on' : ''}">${c[1]}</button>`).join('')}</div>`;
      return `${o.title ? `<div class="stH"><h2 style="margin:0">${o.title}</h2></div>` : ''}${o.picker ? o.picker() : ''}${chips}
        <div class="stZ">${ZOOM.map(n => `<button type="button" data-z="${n}" class="${S.N === n ? 'on' : ''}">${zlab(n)}</button>`).join('')}</div>
        <div class="stZ" role="group" aria-label="Aggregazione diagrammi">${[['day','Giorni'],['week','Settimane'],['month','Mesi']].map(g => `<button type="button" data-gran="${g[0]}" class="${effGran() === g[0] ? 'on' : ''}">${g[1]}</button>`).join('')}<label style="font-size:12px">Da <input type="date" data-st-from value="${S.from}"></label><label style="font-size:12px">A <input type="date" data-st-to value="${S.to}"></label></div>
        <div class="stN"><button type="button" data-o="-1" aria-label="Indietro nel tempo">‹</button><b class="stRg"></b><button type="button" data-o="1" aria-label="Avanti nel tempo">›</button></div>
        ${o.cats ? '' : '<p class="note stHint">Pizzica o usa la rotella sul grafico per zoomare quel grafico, trascina per spostarti, doppio tocco o ⤾ per reimpostare, tocca una barra per il valore.</p>'}`;
    }
    const setN = n => { S.N = Math.max(7, Math.min(365, Math.round(n))); localStorage.setItem('stN' + o.key, S.N); S.sel = null; S.win = {}; paintCharts(); };
    const setWin = (mk, w) => { const CZ = window.CHARTZOOM, nb = span().B.length; S.win[mk] = CZ ? CZ.clampWin(w, 0, nb, Math.min(2, nb)) : w; paintChartOne(mk); };
    function paintChartOne(mk) { if (!host) return; const card = host.querySelector(`.stCh[data-sec="${mk}"]`); const m = M.find(x => x[0] === mk); if (!card || !m) { paintCharts(); return; } const tmp = document.createElement('div'); tmp.innerHTML = chart(m, span()) || ''; if (tmp.firstElementChild) { card.replaceWith(tmp.firstElementChild); if (window.CHARTZOOM && window.CHARTZOOM.scan) window.CHARTZOOM.scan(host); } }
    const setEnd = e => { S.end = Math.max(0, Math.min(800, Math.round(e))); S.win = {}; paintCharts(); };
    function bind(el) {
      if (el._stBound === o.key) return; el._stBound = o.key;
      el.addEventListener('change', e => { if (e.target.matches('[data-st-from]')) { S.from = e.target.value; S.sel = null; S.win = {}; paintCharts(); } if (e.target.matches('[data-st-to]')) { S.to = e.target.value; S.sel = null; S.win = {}; paintCharts(); } });
      el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
        if (b.dataset.czb) { const mk = b.dataset.m, CZ = window.CHARTZOOM, nb = span().B.length, w = S.win[mk] || [0, nb];
          if (b.dataset.czb === 'in') setWin(mk, CZ ? CZ.zoomAt(w, 1.5, .5, 0, nb, Math.min(2, nb)) : w);
          else if (b.dataset.czb === 'out') setWin(mk, CZ ? CZ.zoomAt(w, 1 / 1.5, .5, 0, nb, Math.min(2, nb)) : w);
          else setWin(mk, [0, nb]); return; }
        if (b.dataset.stReload !== undefined) { draw(true); return; }
        if (b.dataset.c) { S.cat = b.dataset.c; localStorage.setItem('stCat' + o.key, S.cat); S.sel = null; el.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); paintCharts(); }
        else if (b.dataset.gran) { S.gran = b.dataset.gran; localStorage.setItem('stGran' + o.key, S.gran); S.sel = null; S.win = {}; paintCharts(); }
        else if (b.dataset.z) { S.from = ''; S.to = ''; setN(+b.dataset.z); }
        else if (b.dataset.o) { const sp = span(); setEnd(S.end + (b.dataset.o === '1' ? -1 : 1) * Math.max(1, Math.round(S.N / 2))); } });
      el.addEventListener('change', e => { const t = e.target; if (t.dataset.micro != null) { S.micro = t.value; localStorage.setItem('stMicro', S.micro); paintCharts(); } else if (t.dataset.ex != null) { S.ex = t.value; paintCharts(); } });
      // gesti per grafico (CHARTZOOM): pizzico/rotella = zoom su quel grafico, trascina = pan, doppio tocco = zoom/reset, tocco = valore
      const P = new Map(); let g = null, lastTap = 0;
      const winOf = mk => S.win[mk] || [0, span().B.length];
      el.addEventListener('pointerdown', e => { const bars = e.target.closest('.stBars'); if (!bars) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { el.setPointerCapture(e.pointerId); } catch (er) {}
        if (P.size === 1) g = { t: Date.now(), x0: e.clientX, y0: e.clientY, w0: winOf(bars.dataset.m).slice(), moved: false, pinch: 0, bars, m: bars.dataset.m };
        if (P.size === 2 && g) { const [a, b] = [...P.values()]; g.pinch = Math.hypot(a.x - b.x, a.y - b.y) || 1; g.moved = true; } });
      el.addEventListener('pointermove', e => { if (!P.has(e.pointerId) || !g) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const CZ = window.CHARTZOOM; if (!CZ) return; const nb = span().B.length, r = g.bars.getBoundingClientRect();
        if (P.size >= 2 && g.pinch) { const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y) || 1; const anchor = Math.min(1, Math.max(0, ((a.x + b.x) / 2 - r.left) / (r.width || 1))); setWin(g.m, CZ.zoomAt(g.w0, d / g.pinch, anchor, 0, nb, Math.min(2, nb))); return; }
        const dx = e.clientX - g.x0; if (!g.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - g.y0)) g.moved = true;
        if (g.moved && !g.pinch) { const spanW = g.w0[1] - g.w0[0]; setWin(g.m, CZ.panBy(g.w0, -dx / (r.width || 1) * spanW, 0, nb, Math.min(2, nb))); } });
      const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
        if (g && !g.moved && P.size === 0) { const now = Date.now(), CZ = window.CHARTZOOM, nb = span().B.length, r = g.bars.getBoundingClientRect(), anchor = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1)));
          if (now - lastTap < 350 && CZ) { lastTap = 0; const w = winOf(g.m); setWin(g.m, CZ.isFull(w, 0, nb) ? CZ.zoomAt(w, 2.2, anchor, 0, nb, Math.min(2, nb)) : [0, nb]); }
          else { lastTap = now; if (now - g.t < 600) { const bar = e.target.closest && e.target.closest('i[data-i]'); const i = bar ? +bar.dataset.i : Math.max(0, Math.min(nb - 1, Math.floor((winOf(g.m)[0]) + anchor * (winOf(g.m)[1] - winOf(g.m)[0]))));
            S.sel = S.sel && S.sel[0] === g.m && S.sel[1] === i ? null : [g.m, i]; const mm = M.find(x => x[0] === g.m); if (mm && mm[2] === 'sonno') paintCharts(); else paintChartOne(g.m); } } }
        if (P.size === 0) g = null; else if (g) g.pinch = 0; };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('wheel', e => { const bars = e.target.closest('.stBars'); if (!bars) return; const CZ = window.CHARTZOOM; if (!CZ) return; e.preventDefault();
        const nb = span().B.length, r = bars.getBoundingClientRect(), anchor = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1)));
        setWin(bars.dataset.m, CZ.zoomAt(winOf(bars.dataset.m), e.deltaY < 0 ? 1.18 : 1 / 1.18, anchor, 0, nb, Math.min(2, nb))); }, { passive: false });
      el.addEventListener('dblclick', e => { const bars = e.target.closest('.stBars'); if (!bars) return; const CZ = window.CHARTZOOM; if (!CZ) return; e.preventDefault();
        const nb = span().B.length, r = bars.getBoundingClientRect(), anchor = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))), w = winOf(bars.dataset.m);
        setWin(bars.dataset.m, CZ.isFull(w, 0, nb) ? CZ.zoomAt(w, 2.2, anchor, 0, nb, Math.min(2, nb)) : [0, nb]); });
      el.addEventListener('keydown', e => { const bars = e.target.closest && e.target.closest('.stBars'); if (!bars) return; const CZ = window.CHARTZOOM; if (!CZ) return; const nb = span().B.length, mk = bars.dataset.m, w = winOf(mk), spanW = w[1] - w[0];
        if (e.key === '+' || e.key === '=') { e.preventDefault(); setWin(mk, CZ.zoomAt(w, 1.3, .5, 0, nb, Math.min(2, nb))); }
        else if (e.key === '-') { e.preventDefault(); setWin(mk, CZ.zoomAt(w, 1 / 1.3, .5, 0, nb, Math.min(2, nb))); }
        else if (e.key === '0') { e.preventDefault(); setWin(mk, [0, nb]); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); setWin(mk, CZ.panBy(w, -spanW * .15, 0, nb, Math.min(2, nb))); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); setWin(mk, CZ.panBy(w, spanW * .15, 0, nb, Math.min(2, nb))); } });
    }
    return { mount(el, force) { host = el; bind(el); draw(force); }, redraw: f => draw(f), S, setUid(fn) { uidOf = fn; } };
  }

  const st = document.createElement('style');
  st.textContent = `.stW .stH{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.stW .stK{display:flex;gap:6px;overflow-x:auto;padding:8px 0;position:sticky;top:0;z-index:3;background:var(--bg);scrollbar-width:none}.stW .stK::-webkit-scrollbar{display:none}
.stW .stK button,.stW .stZ button,.stW .stN button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 13px;font-weight:700;cursor:pointer;min-height:36px;white-space:nowrap;flex:none}
.stW .stK button.on,.stW .stZ button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.stW .stZ{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}.stW .stZ button{padding:5px 10px;min-height:32px;font-size:13px}
.stW .stN{display:flex;align-items:center;gap:8px;margin:8px 0}.stW .stN b{min-width:min(190px,calc(100% - 96px));text-align:center;font-size:14px}.stW .stN button:disabled{opacity:.35}
.stW .stHint{margin:0 0 6px;font-size:12px}
.stW h3{margin:18px 0 8px;font-size:16px}.stW .stG{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:10px}
.stW .stCh{position:relative;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--bg)}.stW .stHyp{grid-column:1/-1}
.stW .stT{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;min-height:44px}.stW .stL{width:100%;font-size:13px;color:var(--mut);font-weight:700}
.stW .stT b{font-size:20px}.stW .stT small{color:var(--mut);font-size:12px}.stW .stT em{font-style:normal;font-size:12px;font-weight:700;color:var(--mut)}.stW .stT em.up{color:var(--tx-ok,#1b7a3a)}.stW .stT em.dn{color:var(--tx-err,#c62828)}
.stW .stSel{font-size:14px}.stW .stSel b{font-size:18px;color:var(--blu)}
.stW .stPick{width:auto;max-width:100%;margin:4px 0;padding:4px 8px;font-size:13px}
.stW .stBars{position:relative;display:flex;align-items:flex-end;gap:2px;height:96px;margin:8px 0 4px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer}
.stW .stBars i{flex:1;background:var(--blu);border-radius:3px 3px 0 0;opacity:.8;min-width:1px;transition:height .15s}.stW .stBars i.on{opacity:1;background:var(--blk)}
.stW .stBars .tg{position:absolute;left:0;right:0;border-top:1.5px dashed var(--blk);opacity:.5;pointer-events:none}
.stW .stX{display:flex;justify-content:space-between;font-size:11px;color:var(--mut)}
/* pulsanti zoom delle card Statistiche: stile proprio, visibili anche se lo stile di chartzoom.js non fosse ancora attivo */
.stW .stCh .czBtns{position:absolute;top:8px;right:8px;z-index:6;display:flex;gap:4px}
.stW .stCh .czBtns button{width:28px;height:28px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:inherit;font-size:15px;font-weight:800;line-height:1;cursor:pointer;opacity:.95;padding:0}
.stW .stCh .czBtns button:disabled{opacity:.3;cursor:default}
.stW .stL{padding-right:96px;box-sizing:border-box}`;
  document.head.appendChild(st);

  /* vista principale: Progressi e scheda cliente del coach */
  const box = $('stBox');
  let who = null, clients = [];
  const main = Stats({ key: '', title: 'Statistiche', uid: () => isPro() ? who : (dc().me && (dc().prof || {}).role === 'client' ? dc().me.id : null),
    picker: () => isPro() && !box.closest('#caCl') ? `<select id="stWho" style="max-width:320px;margin:8px 0"><option value="">Scegli un cliente</option>${clients.map(c => `<option value="${c.id}" ${c.id === who ? 'selected' : ''}>${esc(c.name || 'cliente')}</option>`).join('')}</select>` : '' });
  if (box) {
    box.classList.add('stW');
    box.addEventListener('change', e => { if (e.target.id === 'stWho') { who = e.target.value || null; main.mount(box); } });
    const onAuth = async () => { const d = dc(); if (d.me && isPro()) { const c = await d.sb.from('profiles').select('id,name').eq('pro_id', d.me.id).order('name'); clients = c.data || []; } Object.keys(cache).forEach(k => delete cache[k]); if (location.hash === '#progressi') main.mount(box); };
    addEventListener('dc-auth', onAuth); if (window.DC) onAuth();
    addEventListener('dc-stats', e => { if (e.detail && 'who' in e.detail) who = e.detail.who || null; main.mount(box, true); }); // scheda cliente del coach
    addEventListener('hashchange', () => { if (location.hash === '#progressi') main.mount(box); });
    addEventListener('pr', () => { if (location.hash === '#progressi') main.mount(box, true); });
    if (location.hash === '#progressi') main.mount(box);
  }
  /* versione ridotta sotto il Diario (solo alimentazione) */
  const mini = Stats({ key: 'dia', cats: ['alim'], uid: () => isPro() ? (window.DIARY && window.DIARY.who && window.DIARY.who()) : (dc().me && (dc().prof || {}).role === 'client' ? dc().me.id : null) });
  window.STATS = { mini: (el, force) => { el.classList.add('stW'); mini.mount(el, force); }, data, Stats };
})();
