/* PROGRESSI cliente (window.PROGRESSI): inserimento manuale di progressi e metriche in qualsiasi momento.
   Fonte di verità delle voci manuali: tabella progress_entries (una voce al giorno, sorgente 'manual').
   Le voci alimentano le viste esistenti: specchio in health_days (chiavi corpo + circ, lette da Profilo coach,
   Statistiche e Dati salute) e S.man locale (fuso in HDAYS da devices.js: grafico Progressi, avatar, Dashboard).
   I dati dei dispositivi restano distinti e non modificabili da qui; in caso di stesso giorno con valori diversi,
   la voce manuale è quella mostrata nelle viste corpo, il valore del dispositivo resta visibile nello storico.
   Senza la tabella (SQL non ancora eseguito): salvataggio locale dichiarato + specchio health_days, così il coach
   vede comunque le metriche corporee. Le funzioni pure in testa girano anche in Node per i test. */
(() => {
  /* ---------- catalogo metriche (chiavi già usate dall'app) ---------- */
  // [chiave, etichetta, unità, gruppo, min plausibile, max plausibile, decimali]
  const BODY = [
    ['weight', 'Peso', 'kg', 'corpo', 25, 350, 1],
    ['fat', 'Massa grassa', '%', 'corpo', 2, 70, 1],
    ['muscle', 'Massa muscolare', 'kg', 'corpo', 10, 120, 1],
    ['water', 'Acqua corporea', '%', 'corpo', 20, 80, 1],
    ['visceral', 'Grasso viscerale', '', 'corpo', 1, 60, 1],
    ['bone', 'Massa ossea', 'kg', 'corpo', 0.5, 8, 1],
    // valori in più dei report delle bilance impedenziometriche (Starfit, Fitdays, Renpho…), letti anche dal report
    ['lean', 'Massa magra', 'kg', 'corpo', 15, 200, 1],
    ['bmi', 'BMI', '', 'corpo', 10, 70, 1],
    ['fatKg', 'Massa grassa', 'kg', 'corpo', 1, 200, 1],
    ['waterKg', 'Acqua corporea', 'kg', 'corpo', 10, 150, 1],
    ['musclePct', 'Muscolo', '%', 'corpo', 10, 95, 1],
    ['skmPct', 'Muscolo scheletrico', '%', 'corpo', 10, 80, 1],
    ['skm', 'Muscolo scheletrico', 'kg', 'corpo', 5, 90, 1],
    ['protein', 'Proteine', '%', 'corpo', 5, 30, 1],
    ['proteinKg', 'Massa proteica', 'kg', 'corpo', 2, 40, 1],
    ['subcut', 'Grasso sottocutaneo', '%', 'corpo', 1, 60, 1],
    ['bmr', 'Metabolismo basale', 'kcal', 'corpo', 600, 5000, 0],
    ['bodyAge', 'Età corporea', 'anni', 'corpo', 10, 100, 0],
    ['stdWeight', 'Peso standard', 'kg', 'corpo', 25, 200, 1],
    ['height', 'Altezza', 'cm', 'corpo', 100, 230, 1], ['ffmi', 'FFMI', '', 'corpo', 10, 40, 1],
    ['waistHip', 'Rapporto vita/fianchi', '', 'corpo', 0.4, 1.5, 2], ['waistHeight', 'Rapporto vita/altezza', '', 'corpo', 0.2, 1.2, 2],
    ['bpSys', 'Pressione sistolica', 'mmHg', 'corpo', 70, 220, 0], ['bpDia', 'Pressione diastolica', 'mmHg', 'corpo', 40, 140, 0],
    ['glucose', 'Glicemia', 'mg/dL', 'corpo', 40, 400, 0], ['restingHr', 'FC a riposo', 'bpm', 'corpo', 30, 120, 0],
    ['hrv', 'HRV', 'ms', 'corpo', 5, 300, 0], ['spo2', 'Ossigeno nel sangue', '%', 'corpo', 70, 100, 1], ['vo2max', 'VO2 max', 'ml/kg/min', 'corpo', 10, 90, 1],
    ['fatFreeMass','Massa libera da grasso','kg','corpo',15,200,1],['tbwL','Acqua totale corporea','L','corpo',10,100,1],['ecwL','Acqua extracellulare','L','corpo',5,50,1],['icwL','Acqua intracellulare','L','corpo',5,60,1],['phaseAngle','Angolo di fase (PA)','°','corpo',2,12,1],['bcm','Massa cellulare','kg','corpo',10,80,1],['smi','Indice muscolare scheletrico','kg/m²','corpo',3,15,1],['visceralFatArea','Area grasso viscerale','cm²','corpo',10,300,1],['cholesterol','Colesterolo totale','mg/dL','corpo',80,400,1],['hdl','Colesterolo HDL','mg/dL','corpo',20,150,1],['ldl','Colesterolo LDL','mg/dL','corpo',30,300,1],['triglycerides','Trigliceridi','mg/dL','corpo',30,600,1],['hba1c','Emoglobina glicata (HbA1c)','%','corpo',3,15,2],['hydrationPct','Idratazione','%','corpo',20,90,1],['naKRatio','Na/K scambiabile','','corpo',0.1,5,2],['reactanceOhm','Reattanza','Ohm','corpo',1,300,1],['resistanceOhm','Resistenza','Ohm','corpo',50,1500,1]
  ];

  // Laboratorio/clinica CoachPlus: etichette e unità esatte, decimali sufficienti per i referti.
  const LAB = [
    ['alp','ALP','U/L','lab',1,2000,0],['albumin','Albumina','g/dL','lab',1,8,2],['alt','ALT (GPT)','U/L','lab',1,2000,0],
    ['antiTpo','Anti-TPO','UI/mL','lab',0,5000,1],['ast','AST (GOT)','U/L','lab',1,2000,0],['bun','Azotemia (BUN)','mg/dL','lab',1,200,1],
    ['bilirubinTotal','Bilirubina totale','mg/dL','lab',0.01,30,2],['nonHdlCholesterol','Colesterolo non-HDL','mg/dL','lab',10,500,1],
    ['creatinine','Creatinina','mg/dL','lab',0.1,15,2],['hematocrit','Ematocrito (Hct)','%','lab',10,75,1],
    ['hemoglobin','Emoglobina (Hb)','g/dL','lab',3,25,2],['ferritin','Ferritina','ng/mL','lab',1,5000,1],
    ['ft3','FT3','pg/mL','lab',0.1,30,2],['ft4','FT4','ng/dL','lab',0.1,10,2],['ggt','GGT','U/L','lab',1,2000,0],
    ['wbc','Globuli bianchi (WBC)','10³/µL','lab',0.1,100,2],['rbc','Globuli rossi (RBC)','10⁶/µL','lab',1,10,2],
    ['homaIr','HOMA-IR','','lab',0.01,50,2],['insulin','Insulina','µU/mL','lab',0.1,500,2],
    ['lymphocytes','Linfociti','%','lab',0,100,1],['mch','MCH','pg','lab',10,60,1],['mchc','MCHC','g/dL','lab',20,45,2],
    ['mcv','MCV','fL','lab',40,150,1],['neutrophils','Neutrofili','%','lab',0,100,1],
    ['platelets','Piastrine (PLT)','10³/µL','lab',5,2000,0],['rdw','RDW','%','lab',5,35,2],
    ['tsh','TSH','µUI/mL','lab',0.001,200,3],['uricAcid','Uricemia','mg/dL','lab',0.5,25,2],
    ['egfr','eGFR','mL/min/1.73m²','lab',1,250,1]
  ];
  // Attività/salute/nutrizione CoachPlus inseribili anche a mano (i dispositivi restano sorgente distinta).
  const ACT = [
    ['waterMl','Acqua','ml','attivita',0,20000,0],['activityMin','Attività','min','attivita',0,1440,0],
    ['caloriesIn','Calorie assunte','kcal','attivita',0,20000,0],['activeKcal','Calorie attive','kcal','attivita',0,10000,0],
    ['heartRate','Frequenza cardiaca','bpm','attivita',20,240,0],['steps','Passi','','attivita',0,200000,0],
    ['sleepHours','Sonno','ore','attivita',0,24,2]
  ];
  // Pliche CoachPlus in mm, salvate sotto metrics.skin per non confonderle con le circonferenze cm.
  const SKIN = [
    ['skinAbdominal','Plica addominale','mm','pliche',1,100,1],['skinAxillary','Plica ascellare','mm','pliche',1,100,1],
    ['skinBiceps','Plica bicipitale','mm','pliche',1,100,1],['skinThigh','Plica coscia','mm','pliche',1,100,1],
    ['skinPectoral','Plica pettorale','mm','pliche',1,100,1],['skinCalf','Plica polpaccio','mm','pliche',1,100,1],
    ['skinSuprailiac','Plica soprailiaca','mm','pliche',1,100,1],['skinSubscapular','Plica sottoscapolare','mm','pliche',1,100,1],
    ['skinTriceps','Plica tricipitale','mm','pliche',1,100,1]
  ];
  const CIRC = [
    ['waist', 'Vita', 'cm', 'circ', 30, 250, 1],
    ['hips', 'Fianchi', 'cm', 'circ', 40, 250, 1],
    ['abdominal', 'Addome', 'cm', 'circ', 30, 250, 1],
    ['chest', 'Petto', 'cm', 'circ', 40, 250, 1],
    ['arm', 'Braccio', 'cm', 'circ', 10, 80, 1],
    ['thigh', 'Coscia', 'cm', 'circ', 20, 120, 1],
    ['calf', 'Polpaccio', 'cm', 'circ', 15, 80, 1],
    ['neck', 'Collo', 'cm', 'circ', 20, 70, 1], ['shoulders', 'Spalle', 'cm', 'circ', 60, 180, 1],
    ['armL', 'Braccio sinistro', 'cm', 'circ', 10, 80, 1], ['armR', 'Braccio destro', 'cm', 'circ', 10, 80, 1],
    ['forearmL', 'Avambraccio sinistro', 'cm', 'circ', 10, 60, 1], ['forearmR', 'Avambraccio destro', 'cm', 'circ', 10, 60, 1],
    ['wrist', 'Polso', 'cm', 'circ', 8, 35, 1], ['glutes', 'Glutei', 'cm', 'circ', 50, 200, 1],
    ['thighL', 'Coscia sinistra', 'cm', 'circ', 20, 120, 1], ['thighR', 'Coscia destra', 'cm', 'circ', 20, 120, 1],
    ['calfL', 'Polpaccio sinistro', 'cm', 'circ', 15, 80, 1], ['calfR', 'Polpaccio destro', 'cm', 'circ', 15, 80, 1],
    ['ankle', 'Caviglia', 'cm', 'circ', 12, 50, 1],
    ['forearm','Avambraccio','cm','circ',10,60,1],['wristL','Polso sinistro','cm','circ',8,35,1],['wristR','Polso destro','cm','circ',8,35,1],['ankleL','Caviglia sinistra','cm','circ',12,50,1],['ankleR','Caviglia destra','cm','circ',12,50,1],['upperChest','Torace superiore','cm','circ',40,250,1],['underChest','Sottoseno','cm','circ',40,250,1],['highHips','Fianchi alti','cm','circ',40,250,1],['armRContracted','Braccio destro contratto','cm','circ',10,90,1],['armLContracted','Braccio sinistro contratto','cm','circ',10,90,1],['thighRMedial','Coscia destra (mediale)','cm','circ',20,120,1],['thighLMedial','Coscia sinistra (mediale)','cm','circ',20,120,1],['thighDistalR','Coscia distale destra','cm','circ',15,100,1],['thighDistalL','Coscia distale sinistra','cm','circ',15,100,1],['thighProximalR','Coscia prossimale destra','cm','circ',20,130,1],['thighProximalL','Coscia prossimale sinistra','cm','circ',20,130,1],['umbilicus','Ombelico','cm','circ',30,250,1],['thorax','Torace','cm','circ',40,250,1]
  ];
  const PERF = [
    ['squat1rm','Squat 1RM','kg','perf',0,500,1],['bench1rm','Panca piana 1RM','kg','perf',0,400,1],
    ['deadlift1rm','Stacco 1RM','kg','perf',0,600,1],['ohp1rm','Military press 1RM','kg','perf',0,300,1],
    ['row1rm','Rematore 1RM','kg','perf',0,400,1],['pullupKg','Trazioni zavorrate','kg','perf',0,200,1],
    ['pullups','Trazioni massime','rip.','perf',0,100,0],['dips','Dip massime','rip.','perf',0,200,0],
    ['pushups','Piegamenti massimi','rip.','perf',0,300,0],['plankSec','Plank','sec','perf',0,1800,0],
    ['run5kMin','Corsa 5 km','min','perf',10,120,1],['run10kMin','Corsa 10 km','min','perf',20,240,1],
    ['frontSquat1rm','Front squat 1RM','kg','perf',0,500,1],['legPress1rm','Leg press 1RM','kg','perf',0,800,1],['hipThrust1rm','Hip thrust 1RM','kg','perf',0,600,1],['rdl1rm','Stacco rumeno 1RM','kg','perf',0,500,1],['inclineBench1rm','Panca inclinata 1RM','kg','perf',0,400,1],['closeGripBench1rm','Panca presa stretta 1RM','kg','perf',0,400,1],['dipKg','Dip zavorrate','kg','perf',0,200,1],['latPulldown1rm','Lat machine 1RM','kg','perf',0,300,1],['cableRow1rm','Pulley 1RM','kg','perf',0,300,1],['curl1rm','Curl bilanciere 1RM','kg','perf',0,200,1],['tricepsPushdown1rm','Pushdown tricipiti 1RM','kg','perf',0,200,1],['lateralRaise1rm','Alzate laterali 1RM','kg','perf',0,100,1],['legExt1rm','Leg extension 1RM','kg','perf',0,300,1],['legCurl1rm','Leg curl 1RM','kg','perf',0,300,1],['calfRaise1rm','Calf raise 1RM','kg','perf',0,600,1],['clean1rm','Girata 1RM','kg','perf',0,300,1],['snatch1rm','Strappo 1RM','kg','perf',0,300,1],['jerk1rm','Spinta sopra la testa 1RM','kg','perf',0,300,1],['farmerCarryM','Farmer carry','m','perf',0,1000,1],['deadHangSec','Dead hang','sec','perf',0,600,1],['burpees1min','Burpee in 1 minuto','rip.','perf',0,100,1],['row2kMin','Remoergometro 2 km','min','perf',0,30,1],['sprint100Sec','Sprint 100 m','sec','perf',0,60,1],['verticalJumpCm','Salto verticale','cm','perf',0,120,1],['gripKg','Forza di presa','kg','perf',0,120,1]
  ];
  const ALL = BODY.concat(LAB, ACT, CIRC, SKIN, PERF);
  const byKey = k => ALL.find(m => m[0] === k) || null;
  const leanOf = m => (m && m.lean != null && !isNaN(+m.lean)) ? +m.lean : (m && m.weight != null && m.fat != null) ? roundDec(m.weight * (1 - m.fat / 100), 1) : null;

  /* numeri in formato italiano e internazionale: 1.234,56 / 1234,56 / 1234.56;
     con 0 decimali attesi anche 12.345 = dodicimilatrecentoquarantacinque (separatore migliaia),
     con decimali attesi 1.234 resta 1,234 (es. creatinina/TSH). Testo non numerico = NaN, mai troncato. */
  const num = (v, dec) => {
    if (v === null || v === undefined) return null;
    let s = String(v).trim().replace(/[\s'\u2019]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (dec === 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
    const n = Number(s); return isFinite(n) ? n : NaN;
  };
  /* arrotondamento senza artefatti float (0.30000000000000004, -0) */
  const roundDec = (v, dec) => { const d = dec == null ? 1 : dec, p = Math.pow(10, d); const r = Number((Math.round((+v + Number.EPSILON) * p) / p).toFixed(d)); return r === 0 ? 0 : r; };
  const isoDay = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  /* valori del modulo -> voce {day, metrics, note} con errori bloccanti e avvisi non bloccanti.
     vals: {day, note, weight, fat, ..., circ:{waist,...}, custom:[{n,v,u}], hasPhoto} */
  function parseEntry(vals, today) {
    const errors = [], warnings = [], metrics = {}, circ = {}, skin = {}, perf = {};
    const day = String((vals && vals.day) || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(new Date(day + 'T12:00:00'))) errors.push('Scegli una data valida.');
    else if (day > (today || isoDay(Date.now()))) errors.push('La data non può essere nel futuro.');
    BODY.concat(LAB, ACT).forEach(([k, l, u, g, mn, mx, dec]) => {
      const v = num(vals && vals[k], dec); if (v === null) return;
      if (isNaN(v) || v < 0 || (v === 0 && g !== 'attivita' && k !== 'antiTpo')) { errors.push(l + ': valore non valido (usa la virgola per i decimali, es. 80,5).'); return; }
      if (k === 'fat' && v >= 100) { errors.push('Massa grassa: deve essere sotto il 100%.'); return; }
      metrics[k] = roundDec(v, dec);
      if (v < mn || v > mx) warnings.push(l + ' ' + fmtV(metrics[k], dec) + (u ? ' ' + u : '') + ': fuori dall\'intervallo abituale, controlla il valore.');
    });
    CIRC.forEach(([k, l, u, g, mn, mx]) => {
      const v = num(vals && vals.circ && vals.circ[k], 1); if (v === null) return;
      if (isNaN(v) || v <= 0) { errors.push(l + ': valore non valido.'); return; }
      circ[k] = roundDec(v, 1);
      if (v < mn || v > mx) warnings.push(l + ' ' + fmtV(circ[k], 1) + ' cm: fuori dall\'intervallo abituale, controlla il valore.');
    });
    SKIN.forEach(([k,l,u,g,mn,mx,dec])=>{const v=num(vals&&vals.skin&&vals.skin[k],dec);if(v===null)return;if(isNaN(v)||v<=0){errors.push(l+': valore non valido.');return;}skin[k]=roundDec(v,dec);if(v<mn||v>mx)warnings.push(l+' '+fmtV(skin[k],dec)+' mm: fuori dall\'intervallo abituale, controlla il valore.');});
    PERF.forEach(([k,l,u,g,mn,mx,dec])=>{const v=num(vals&&vals.perf&&vals.perf[k],dec);if(v===null)return;if(isNaN(v)||v<0){errors.push(l+': valore non valido.');return;}perf[k]=roundDec(v,dec);if(v<mn||v>mx)warnings.push(l+' '+fmtV(perf[k],dec)+' '+u+': fuori dall\'intervallo abituale, controlla il valore.');});
    if (Object.keys(circ).length) metrics.circ = circ;
    if (Object.keys(skin).length) metrics.skin = skin;
    if (Object.keys(perf).length) metrics.perf = perf;
    const custom = [];
    ((vals && vals.custom) || []).forEach(c => {
      const n = String((c && c.n) || '').trim(), v = num(c && c.v, 2);
      if (!n && (v === null)) return;
      if (!n || v === null || isNaN(v)) { errors.push('Metrica libera: servono nome e valore numerico.'); return; }
      custom.push({ n: n.slice(0, 60), v: roundDec(v, 2), u: String((c && c.u) || '').trim().slice(0, 12) });
    });
    if (custom.length) metrics.custom = custom;
    const note = String((vals && vals.note) || '').trim().slice(0, 1000);
    if (!Object.keys(metrics).length && !note && !(vals && vals.hasPhoto)) errors.push('Inserisci almeno una metrica, una nota o una foto.');
    return { entry: errors.length ? null : { day, metrics, note, source: 'manual' }, errors, warnings };
  }

  /* avvisi di variazione rispetto alla voce precedente (non bloccanti) */
  function jumpWarnings(entry, prev) {
    const w = []; if (!entry || !prev) return w;
    const days = Math.max(1, Math.round((new Date(entry.day + 'T12:00') - new Date(prev.day + 'T12:00')) / 864e5));
    const m = entry.metrics || {}, p = prev.metrics || {};
    if (m.weight != null && p.weight != null) { const d = Math.abs(m.weight - p.weight); if (d > 3 && days <= 7) w.push('Peso cambiato di ' + fmtV(d, 1) + ' kg in ' + days + (days === 1 ? ' giorno' : ' giorni') + ': se è corretto, salva pure.'); }
    if (m.fat != null && p.fat != null && Math.abs(m.fat - p.fat) > 3 && days <= 14) w.push('Massa grassa cambiata di oltre 3 punti in due settimane: ricontrolla la misurazione.');
    return w;
  }

  /* voce manuale -> chiavi health_days (specchio per le viste esistenti) */
  function toHealthData(entry) {
    const m = (entry && entry.metrics) || {}, o = {}, man = [];
    BODY.concat(LAB, ACT).forEach(([k]) => { if (m[k] != null) { o[k] = m[k]; man.push(k); } });
    const ln = leanOf(m); if (ln != null && o.lean == null) { o.lean = ln; man.push('lean'); }
    if (m.circ && Object.keys(m.circ).length) { o.circ = Object.assign({}, m.circ); man.push('circ'); }
    if (m.skin && Object.keys(m.skin).length) { o.skin = Object.assign({}, m.skin); man.push('skin'); }
    if (m.perf && Object.keys(m.perf).length) { o.perf = Object.assign({}, m.perf); man.push('perf'); }
    if (man.length) o._man = man;
    return o;
  }
  /* giorno locale S.man (stessa forma dei giorni dispositivo/CSV) */
  function toManDay(entry) {
    const o = toHealthData(entry); o.day = entry.day; o._src = 'manuale';
    if (entry.note) o._note = entry.note;
    const m = entry.metrics || {}; if (m.custom) o._custom = m.custom;
    return o;
  }
  /* unisce/rimuove lo specchio manuale in un data health_days esistente senza toccare le chiavi dispositivo */
  function mirrorInto(data, entry) {
    const o = Object.assign({}, data || {});
    (o._man || []).forEach(k => { delete o[k]; }); delete o._man;
    if (!entry) return o;
    return Object.assign(o, toHealthData(entry));
  }

  /* serie per il grafico di una metrica: voci manuali + giorni dispositivo (solo corpo/circ note) */
  function metricVal(metrics, key) {
    if (!metrics) return null;
    if (key === 'lean') return leanOf(metrics);
    const def = byKey(key); if (!def) return null;
    const v = def[3] === 'circ' ? (metrics.circ && metrics.circ[key]) : def[3] === 'pliche' ? (metrics.skin && metrics.skin[key]) : def[3] === 'perf' ? (metrics.perf && metrics.perf[key]) : metrics[key];
    return v == null || isNaN(+v) ? null : +v;
  }
  function deviceVal(dayObj, key) {
    if (!dayObj) return null;
    if (key === 'lean') return dayObj.lean != null ? +dayObj.lean : leanOf(dayObj);
    const def = byKey(key); if (!def) return null;
    const v = def[3] === 'circ' ? (dayObj.circ && dayObj.circ[key]) : def[3] === 'pliche' ? (dayObj.skin && dayObj.skin[key]) : def[3] === 'perf' ? (dayObj.perf && dayObj.perf[key]) : dayObj[key];
    return v == null || isNaN(+v) ? null : +v;
  }
  function seriesFor(key, entries, deviceDays) {
    const man = {}, out = [];
    (entries || []).forEach(e => { const v = metricVal(e.metrics, key); if (v != null) { man[e.day] = v; out.push({ day: e.day, v, src: 'manual' }); } });
    (deviceDays || []).forEach(d => { if (man[d.day] != null) return; const v = deviceVal(d, key); if (v != null) out.push({ day: d.day, v, src: 'device' }); });
    return out.sort((a, b) => a.day < b.day ? -1 : 1);
  }
  /* storico unificato: voci manuali modificabili + giorni dispositivo di sola lettura */
  function historyRows(entries, deviceDays) {
    const rows = (entries || []).map(e => ({ day: e.day, src: 'manual', entry: e }));
    const manDays = new Set(rows.map(r => r.day));
    (deviceDays || []).forEach(d => {
      const has = ALL.some(([k]) => deviceVal(d, k) != null);
      if (has) rows.push({ day: d.day, src: 'device', dayObj: d, sameDayManual: manDays.has(d.day) });
    });
    return rows.sort((a, b) => a.day > b.day ? -1 : a.day < b.day ? 1 : (a.src === 'manual' ? -1 : 1));
  }
  /* formato italiano con separatore migliaia e decimali fissi della metrica; niente -0,0 da float */
  const fmtV = (v, dec) => { if (v == null || !isFinite(+v)) return '–'; const d = dec || 0; const r = roundDec(+v, d); return r.toLocaleString('it-IT', { useGrouping: 'always', minimumFractionDigits: d, maximumFractionDigits: d }); };
  const fmtTrim = (v, maxDec) => { if (v == null || !isFinite(+v)) return '–'; const r = roundDec(+v, maxDec == null ? 2 : maxDec); return r.toLocaleString('it-IT', { useGrouping: 'always', minimumFractionDigits: 0, maximumFractionDigits: maxDec == null ? 2 : maxDec }); };
  function summarize(metrics) {
    const parts = [];
    BODY.concat(LAB, ACT).forEach(([k, l, u, g, mn, mx, dec]) => { if (metrics && metrics[k] != null) parts.push(l + ' ' + fmtV(metrics[k], dec) + (u ? ' ' + u : '')); });
    const ln = leanOf(metrics || {}); if (ln != null && (metrics || {}).lean == null) parts.push('Massa magra ' + fmtV(ln, 1) + ' kg (calcolata)');
    CIRC.forEach(([k, l]) => { if (metrics && metrics.circ && metrics.circ[k] != null) parts.push(l + ' ' + fmtV(metrics.circ[k], 1) + ' cm'); });
    SKIN.forEach(([k,l])=>{if(metrics&&metrics.skin&&metrics.skin[k]!=null)parts.push(l+' '+fmtV(metrics.skin[k],1)+' mm');});
    PERF.forEach(([k,l,u,g,mn,mx,dec])=>{if(metrics&&metrics.perf&&metrics.perf[k]!=null)parts.push(l+' '+fmtV(metrics.perf[k],dec)+' '+u);});
    ((metrics && metrics.custom) || []).forEach(c => parts.push(c.n + ' ' + fmtTrim(c.v, 2) + (c.u ? ' ' + c.u : '')));
    return parts.join(' · ');
  }

  const api = { BODY, LAB, ACT, CIRC, SKIN, PERF, ALL, byKey, leanOf, parseEntry, jumpWarnings, toHealthData, toManDay, mirrorInto, metricVal, deviceVal, seriesFor, historyRows, summarize, isoDay, num, roundDec, fmtV, fmtTrim };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof window === 'undefined') return;

  /* ================= interfaccia ================= */
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  // Progressi personali: cliente, e anche il professionista sui propri dati (sezione "Il tuo percorso")
  const isClient = () => { const d = dc(); return !!(d.me && d.prof && (d.prof.role === 'client' || d.prof.role === 'pro')); };
  const MISSING = e => e && /does not exist|42P01|schema cache|PGRST205/i.test((e.message || '') + (e.code || ''));
  const fmtD = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const PG = { entries: [], local: false, loaded: false, editing: null, metric: 'weight', delArm: null, gran: (() => { try { return localStorage.getItem('pgGran') || 'day'; } catch (e) { return 'day'; } })() };

  const css = document.createElement('style');
  css.textContent = `.pgF{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:8px}
.pgF label{display:block;font-size:14px;font-weight:600}.pgF input,.pgF select,.pgF textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit;margin-top:3px}
.pgF .w{grid-column:1/-1}.pgH{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}
.pgWarn{background:#fff4e0;border:1px solid #e8b34b;color:#6b4a00;border-radius:10px;padding:8px 10px;font-size:14px;margin-top:10px}
.pgOk{background:#e3f6ea;border:1px solid #1b8a4b;color:#0f4d2a;border-radius:10px;padding:8px 10px;font-size:14px;margin-top:10px}
.pgErr{background:#fde5e5;border:1px solid #e08a8a;color:#7c1d1d;border-radius:10px;padding:8px 10px;font-size:14px;margin-top:10px}
.pgRow{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--card,var(--bg))}
.pgRow .g{flex:1 1 220px;min-width:0}.pgRow small{display:block;color:var(--mut);font-size:13px;margin-top:2px}
.pgTag{display:inline-block;font-size:12px;border-radius:99px;padding:2px 9px;background:var(--ice,#e7f1fd);color:var(--blu2,#0b4fb0);margin-left:6px;vertical-align:1px}
.pgTag.dv{background:var(--bg);border:1px solid var(--line);color:var(--mut)}
.pgChart svg{display:block;width:100%;height:auto}
.pgScale{border:1.5px dashed var(--blu,#1572e8);border-radius:12px;padding:10px 12px;margin-bottom:6px;font-size:15px}`;
  document.head.appendChild(css);

  function formHtml() {
    const today = isoDay(Date.now());
    /* type=text+inputmode decimal: con type=number il browser scarta in silenzio valori incollati
       in formato italiano (1.234,5); il parser num() accetta virgola e separatore migliaia */
    const field = ([k, l, u, g, mn, mx, dec]) => `<label>${l}${u ? ' (' + u + ')' : ''}<input type="text" inputmode="decimal" autocomplete="off" ${g === 'perf' ? 'data-pgperf' : 'data-pg'}="${k}" placeholder="—"></label>`;
    const cfield = ([k, l]) => `<label>${l} (cm)<input type="text" inputmode="decimal" autocomplete="off" data-pgc="${k}" placeholder="—"></label>`;
    const sfield = ([k, l]) => `<label>${l} (mm)<input type="text" inputmode="decimal" autocomplete="off" data-pgs="${k}" placeholder="—"></label>`;
    return `<div class="pgScale"><b>Hai pesato con la bilancia?</b> Carica lo screenshot del report (Starfit, Fitdays, Renpho, Zepp, Eufy…): leggo io tutti i valori, tu controlli e salvi.
      <div class="pgH" style="margin-top:8px"><label class="btn" for="pgScaleIn">Leggi report bilancia</label><input type="file" id="pgScaleIn" accept="image/*" multiple hidden><span class="note" id="pgScaleSt"></span></div></div>
      <div class="pgF">
      <label>Data<input type="date" id="pgDay" value="${today}" max="${today}"></label>
      ${BODY.slice(0, 2).map(field).join('')}
      </div>
      <details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Tutte le metriche corporee</summary><div class="pgF">${BODY.slice(2).map(field).join('')}</div></details>
      <details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Laboratorio e clinica</summary><div class="pgF">${LAB.map(field).join('')}</div></details><details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Attività, salute e alimentazione</summary><div class="pgF">${ACT.map(field).join('')}</div></details><details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Tutte le circonferenze</summary><div class="pgF">${CIRC.map(cfield).join('')}</div></details><details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Pliche cutanee</summary><div class="pgF">${SKIN.map(sfield).join('')}</div></details><details open style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Massimali e prestazioni</summary><div class="pgF">${PERF.map(field).join('')}</div></details>
      <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Metrica libera (es. prestazione)</summary>
        <div class="pgF"><label>Nome<input type="text" id="pgCn" placeholder="es. Panca piana 1RM"></label><label>Valore<input type="text" inputmode="decimal" autocomplete="off" id="pgCv" placeholder="—"></label><label>Unità<input type="text" id="pgCu" placeholder="kg"></label></div></details>
      <div class="pgF"><label class="w">Nota (facoltativa)<textarea id="pgNote" rows="2" placeholder="Come ti senti, contesto della misurazione…"></textarea></label>
      <label>Foto progressi (facoltativa)<input type="file" id="pgPhoto" accept="image/*"></label>
      <label>Categoria foto<select id="pgAngle"><option value="fronte">Fronte</option><option value="lato_sinistro">Lato sinistro</option><option value="lato_destro">Lato destro</option><option value="retro">Retro</option><option value="posa">Posa</option></select></label><p class="note">La foto usa la data del progresso qui sopra.</p></div>
      <div id="pgMsg"></div>
      <div class="pgH"><button type="button" class="btn" id="pgSave">Salva progresso</button>
      <button type="button" class="btn ghost" id="pgCancel" hidden>Annulla modifica</button>
      <span class="note" id="pgState"></span></div>
      <p class="note">Compila solo quello che hai: anche un solo dato va bene. Le voci manuali restano modificabili; i dati dei dispositivi non si toccano da qui.</p>`;
  }

  function collect() {
    const vals = { day: ($('pgDay') || {}).value, note: ($('pgNote') || {}).value, circ: {}, skin: {}, perf: {}, hasPhoto: !!((($('pgPhoto') || {}).files || [])[0]) };
    document.querySelectorAll('[data-pg]').forEach(i => { vals[i.dataset.pg] = i.value; });
    document.querySelectorAll('[data-pgc]').forEach(i => { vals.circ[i.dataset.pgc] = i.value; });
    document.querySelectorAll('[data-pgs]').forEach(i => { vals.skin[i.dataset.pgs] = i.value; });
    document.querySelectorAll('[data-pgperf]').forEach(i => { vals.perf[i.dataset.pgperf] = i.value; });
    const cn = (($('pgCn') || {}).value || '').trim();
    if (cn || (($('pgCv') || {}).value || '') !== '') vals.custom = [{ n: cn, v: ($('pgCv') || {}).value, u: ($('pgCu') || {}).value }];
    return vals;
  }
  function fillForm(e) {
    $('pgDay').value = e.day; $('pgNote').value = e.note || '';
    const iv = v => v == null ? '' : String(v).replace('.', ',');
    document.querySelectorAll('[data-pg]').forEach(i => { i.value = iv(e.metrics[i.dataset.pg]); });
    document.querySelectorAll('[data-pgc]').forEach(i => { i.value = iv(e.metrics.circ && e.metrics.circ[i.dataset.pgc]); });
    document.querySelectorAll('[data-pgs]').forEach(i => { i.value = iv(e.metrics.skin && e.metrics.skin[i.dataset.pgs]); });
    document.querySelectorAll('[data-pgperf]').forEach(i => { i.value = iv(e.metrics.perf && e.metrics.perf[i.dataset.pgperf]); });
    const c = (e.metrics.custom || [])[0];
    $('pgCn').value = c ? c.n : ''; $('pgCv').value = c ? String(c.v).replace('.', ',') : ''; $('pgCu').value = c ? c.u : '';
    $('pgSave').textContent = 'Salva modifiche'; $('pgCancel').hidden = false;
    document.querySelectorAll('#pgForm details').forEach(d => { d.open = true; });
    if (window.SAVE) SAVE.restore($('pgForm')); // correzioni lasciate a metà
  }
  function resetForm() {
    PG.editing = null;
    const f = $('pgForm'); if (!f) return;
    f.querySelectorAll('input,textarea').forEach(i => { if (i.type !== 'file') i.value = ''; else i.value = ''; });
    $('pgDay').value = isoDay(Date.now());
    const last = PG.entries[0];
    if (last) { const w = document.querySelector('[data-pg="weight"]'), fa = document.querySelector('[data-pg="fat"]'); if (w) w.placeholder = last.metrics.weight != null ? 'ultimo: ' + fmtV(last.metrics.weight, 1) : '—'; if (fa) fa.placeholder = last.metrics.fat != null ? 'ultimo: ' + fmtV(last.metrics.fat, 1) : '—'; }
    $('pgSave').textContent = 'Salva progresso'; $('pgCancel').hidden = true; $('pgMsg').innerHTML = '';
    if (window.SAVE) SAVE.restore(f); // misure scritte e non ancora salvate
  }

  /* ---------- persistenza ---------- */
  const LS = 'progressManual';
  function lsLoad() { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } }
  function lsSave(list) { try { localStorage.setItem(LS, JSON.stringify(list)); } catch (e) {} }

  async function loadEntries() {
    const d = dc(); if (!d.sb || !d.me) return;
    const r = await d.sb.from('progress_entries').select('*').eq('client_id', d.me.id).order('day', { ascending: false }).limit(500);
    if (r.error) {
      if (MISSING(r.error)) { PG.local = true; PG.entries = lsLoad().sort((a, b) => a.day < b.day ? 1 : -1); }
      else { PG.entries = lsLoad(); }
    } else {
      PG.local = false;
      PG.entries = (r.data || []).map(x => ({ id: x.id, day: String(x.day).slice(0, 10), metrics: x.metrics || {}, note: x.note || '', source: x.source || 'manual' }));
      lsSave(PG.entries);
    }
    PG.loaded = true; syncMan();
  }
  function syncMan() {
    if (typeof S === 'undefined' || !S) return;
    S.man = PG.entries.map(toManDay).sort((a, b) => a.day < b.day ? -1 : 1);
    if (window.save) window.save();
    if (window.applyLive) window.applyLive(); else if (window.draw) { try { window.draw(); } catch (e) {} }
  }
  async function mirrorDay(day) {
    const d = dc(); if (!d.sb || !d.me) return;
    try {
      const entry = PG.entries.find(e => e.day === day) || null;
      const cur = await d.sb.from('health_days').select('data').eq('client_id', d.me.id).eq('day', day).maybeSingle();
      const data = mirrorInto(cur.data && cur.data.data, entry);
      if (!Object.keys(data).length) return;
      await d.sb.from('health_days').upsert({ client_id: d.me.id, day, data, updated_at: new Date().toISOString() }, { onConflict: 'client_id,day' });
    } catch (e) { console.warn('[progressi] specchio health_days', e); }
  }
  function shrink(file) {
    return new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1400 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : ko(new Error('immagine non leggibile')), 'image/jpeg', .85); URL.revokeObjectURL(im.src); }; im.onerror = () => ko(new Error('immagine non leggibile')); im.src = URL.createObjectURL(file); });
  }
  async function uploadPhoto(entry) {
    const d = dc(); const f = ((($('pgPhoto') || {}).files || [])[0]); if (!f || !d.sb || !d.me) return true;
    try {
      const blob = await shrink(f);
      const proId = d.prof && d.prof.pro_id ? d.prof.pro_id : null;
      const path = proId ? `${d.me.id}/${proId}/progress/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg` : `${d.me.id}/progress/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const up = await d.sb.storage.from('files').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      const r = await d.sb.from('progress_photos').insert({ client_id: d.me.id, pro_id: proId, path, angle: ($('pgAngle') || {}).value || 'fronte', taken_on: entry.day, weight: entry.metrics.weight != null ? entry.metrics.weight : null });
      if (r.error) throw r.error;
      return true;
    } catch (e) { toast('Progresso salvato, foto non caricata: ' + (e.message || e)); return false; }
  }

  /* ---------- report della bilancia (screenshot o immagine condivisa dall'app della bilancia) ---------- */
  // il report è una pagina lunga: la porto a 768 px di larghezza e la taglio in fasce sovrapposte (max 8),
  // ognuna letta a parte dal server; così i numeri piccoli restano leggibili per il modello con visione
  function bands(src) {
    return new Promise((ok, ko) => {
      const im = new Image();
      im.onload = () => {
        const W = 768, s = W / im.width, H = Math.round(im.height * s), bh = Math.min(H, Math.round(W * 0.9));
        let step = Math.round(bh * 0.7); if (H > bh && Math.ceil((H - bh) / step) + 1 > 8) step = Math.ceil((H - bh) / 7);
        const out = [];
        for (let y = 0; ; y += step) {
          const y0 = Math.min(y, H - bh), c = document.createElement('canvas'); c.width = W; c.height = bh;
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, bh); g.drawImage(im, 0, -y0, W, H);
          out.push(c.toDataURL('image/jpeg', 0.85));
          if (y0 + bh >= H || out.length >= 8) break;
        }
        ok(out);
      };
      im.onerror = () => ko(new Error('immagine non leggibile'));
      im.src = src;
    });
  }
  const toUrl = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });
  async function readReport(srcs) {
    const st = $('pgScaleSt'), msg = $('pgMsg'); if (!srcs.length) return;
    const d = dc(); if (!d.sb) { toast('Accedi per leggere il report.'); return; }
    if (st) st.textContent = 'Leggo il report…';
    try {
      let images = []; for (const s of srcs.slice(0, 3)) images = images.concat(await bands(s)); images = images.slice(0, 8);
      const { data } = await d.sb.auth.getSession();
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 60000);
      const r = await fetch('/api/coach', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ mode: 'scale', images }) }).finally(() => clearTimeout(to));
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'errore ' + r.status);
      const m = j.metrics || {}, keys = Object.keys(m).filter(k => byKey(k));
      if (!keys.length) { msg.innerHTML = '<div class="pgErr">Non trovo valori in questa immagine. Prova con lo screenshot della pagina del report, dove si vedono peso e percentuali.</div>'; return; }
      resetForm();
      keys.forEach(k => { const i = document.querySelector(`[data-pg="${k}"]`); if (i) i.value = m[k]; });
      const today = isoDay(Date.now());
      if (j.date && j.date <= today) $('pgDay').value = j.date;
      if (!$('pgNote').value) $('pgNote').value = 'Dal report della bilancia';
      document.querySelectorAll('#pgForm details').forEach((x, i) => { if (i === 0) x.open = true; });
      const warn = (j.warnings || []).concat(j.failed ? ['Una parte del report non è stata letta: controlla che ci siano tutti i valori.'] : []);
      msg.innerHTML = `<div class="pgWarn">Ho letto ${keys.length} valori${j.date ? ' del ' + esc(fmtD(j.date)) : ''}. Controllali con il report e tocca <b>Salva progresso</b>.${warn.length ? '<br>' + warn.map(esc).join('<br>') : ''}</div>`;
      $('pgForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      msg.innerHTML = `<div class="pgErr">Lettura non riuscita: ${esc(e.name === 'AbortError' ? 'nessuna risposta in 60 secondi' : (e.message || e))}. Riprova o inserisci i valori a mano.</div>`;
    } finally { if (st) st.textContent = ''; }
  }
  // immagini condivise dall'app della bilancia verso Meridian (app Android: Condividi → Meridian)
  async function readShared(srcs) {
    if (location.hash !== '#progressi') location.hash = '#progressi';
    for (let i = 0; i < 100 && !$('pgScaleIn'); i++) { mount(); await new Promise(r => setTimeout(r, 150)); }
    if (!$('pgScaleIn')) { toast('Apri Progressi per leggere il report.'); return; }
    return readReport(srcs);
  }

  async function saveForm() {
    const d = dc(); if (!d.me) { toast('Accedi per salvare i progressi.'); return; }
    const vals = collect();
    const { entry, errors, warnings } = parseEntry(vals);
    const prev = PG.entries.find(e => e.day < (entry ? entry.day : vals.day)) || null;
    const allWarn = warnings.concat(entry ? jumpWarnings(entry, prev) : []);
    const msg = $('pgMsg');
    if (errors.length) { msg.innerHTML = `<div class="pgErr">${errors.map(esc).join('<br>')}</div>`; return; }
    msg.innerHTML = allWarn.length ? `<div class="pgWarn">${allWarn.map(esc).join('<br>')}</div>` : '';
    const btn = $('pgSave'); btn.disabled = true; $('pgState').textContent = 'Salvo…';
    try {
      const editing = PG.editing;
      const sameDay = PG.entries.find(e => e.day === entry.day && e.id !== editing);
      const merged = sameDay && !editing ? { day: entry.day, metrics: Object.assign({}, sameDay.metrics, entry.metrics, { circ: Object.assign({}, sameDay.metrics.circ, entry.metrics.circ) }), note: entry.note || sameDay.note, source: 'manual', id: sameDay.id } : Object.assign({}, entry, editing ? { id: editing } : {});
      if (!merged.metrics.circ || !Object.keys(merged.metrics.circ).length) delete merged.metrics.circ;
      if (!PG.local && d.sb) {
        const row = { client_id: d.me.id, pro_id: (d.prof && d.prof.pro_id) || null, day: merged.day, metrics: merged.metrics, note: merged.note, source: 'manual', updated_at: new Date().toISOString() };
        const r = await d.sb.from('progress_entries').upsert(row, { onConflict: 'client_id,day,source' }).select().maybeSingle();
        if (r.error) { if (MISSING(r.error)) PG.local = true; else throw r.error; }
        else if (r.data) merged.id = r.data.id;
      }
      if (!merged.id) merged.id = 'loc-' + merged.day;
      const idx = PG.entries.findIndex(e => e.day === merged.day);
      if (idx >= 0) PG.entries[idx] = merged; else PG.entries.push(merged);
      PG.entries.sort((a, b) => a.day < b.day ? 1 : -1);
      lsSave(PG.entries);
      // il progresso è già salvato: un errore nei passaggi dopo (grafici, copia per il coach) non deve dire "Non salvato"
      try { syncMan(); } catch (x) { console.warn('[progressi] aggiorno viste', x); }
      await mirrorDay(merged.day);
      await uploadPhoto(merged);
      toast(editing ? 'Progresso aggiornato' : 'Progresso salvato');
      if (window.SAVE) SAVE.formDone('pg' + (editing ? ':' + editing : ''));
      try { resetForm(); renderAll();
        const okB = $('pgMsg'); if (okB) { const lab = [...BODY, ...LAB, ...ACT].filter(d => entry.metrics[d[0]] != null).map(d => `${d[1]} ${fmtV(entry.metrics[d[0]], d[6])}${d[2] ? ' ' + d[2] : ''}`), nc = Object.keys(entry.metrics.circ || {}).length; if (nc) lab.push(`${nc} ${nc === 1 ? 'circonferenza' : 'circonferenze'}`);
          okB.innerHTML = `<div class="pgOk">✓ <b>Salvato alle ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</b> per il ${esc(fmtD(merged.day))}${lab.length ? ': ' + esc(lab.join(', ')) : ''}. Lo ritrovi nello storico qui sotto, dove puoi modificarlo o eliminarlo.</div>`; } /* 24/12: resta scritto cosa è stato salvato */ if (window.CP && CP.clientProgress) CP.clientProgress(); } catch (x) { console.warn('[progressi] dopo il salvataggio', x); }
    } catch (e) {
      console.warn('[progressi] salvataggio', e && e.stack || e);
      msg.innerHTML = `<div class="pgErr">Non salvato: ${esc(e.message || e)}</div>`;
    } finally { btn.disabled = false; $('pgState').textContent = PG.local ? 'Salvataggio locale su questo dispositivo (sincronizzazione da attivare).' : ''; }
  }

  async function deleteEntry(id) {
    const e = PG.entries.find(x => x.id === id); if (!e) return;
    const d = dc();
    if (!PG.local && d.sb && !String(id).startsWith('loc-')) { const r = await d.sb.from('progress_entries').delete().eq('id', id).eq('client_id', d.me.id); if (r.error) { toast('Non eliminato: ' + r.error.message); return; } }
    PG.entries = PG.entries.filter(x => x.id !== id);
    lsSave(PG.entries); syncMan(); await mirrorDay(e.day);
    toast('Voce eliminata'); renderAll();
  }

  /* ---------- grafico e storico ---------- */
  function deviceDays() {
    if (typeof S === 'undefined' || !S) return window.HDAYS ? window.HDAYS() : [];
    const W = {};
    Object.keys(S.wd || {}).forEach(k => (S.wd[k] || []).forEach(d => { W[d.day] = Object.assign(W[d.day] || {}, d); }));
    (S.csv || []).forEach(d => { W[d.day] = Object.assign(W[d.day] || {}, d); });
    return Object.values(W).sort((a, b) => a.day < b.day ? -1 : 1);
  }
  function aggPts(pts) { // giorni = punti originali; settimane (lun) / mesi = ultimo valore del periodo, giorno = inizio periodo
    if (PG.gran === 'day' || pts.length < 2) return pts;
    const m = new Map();
    pts.forEach(p => { const d = new Date(p.day + 'T12:00'); let k;
      if (PG.gran === 'week') { d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
      else k = p.day.slice(0, 8) + '01';
      m.set(k, { day: k, v: p.v, src: p.src, realDay: p.day }); });
    return [...m.values()].sort((a, b) => a.day < b.day ? -1 : 1);
  }
  function chartSvg(key, win) {
    const pts = aggPts(seriesFor(key, PG.entries, deviceDays()));
    if (!pts.length) return '<p class="note">Nessun dato per questa metrica: aggiungi un progresso o collega una bilancia.</p>';
    const t0 = new Date(pts[0].day + 'T12:00').getTime(), t1 = new Date(pts[pts.length - 1].day + 'T12:00').getTime();
    const min = 0, max = Math.max(1, (t1 - t0) / 864e5);
    const w = win || [min, max];
    const vis = pts.filter(p => { const x = (new Date(p.day + 'T12:00').getTime() - t0) / 864e5; return x >= w[0] - 1 && x <= w[1] + 1; });
    const use = vis.length ? vis : pts;
    const vs = use.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.15 || 1;
    const W = 720, H = 220, pl = 44, pr = 12, pt = 12, pb = 26;
    const X = p => pl + (W - pl - pr) * (((new Date(p.day + 'T12:00').getTime() - t0) / 864e5) - w[0]) / Math.max(1, w[1] - w[0]);
    const Y = v => pt + (H - pt - pb) * (1 - (v - (lo - pad)) / ((hi + pad) - (lo - pad)));
    const dec = (byKey(key) || [0, 0, 0, 0, 0, 0, 1])[6];
    let g = '';
    for (let k = 0; k <= 3; k++) { const v = (hi + pad) - ((hi + pad) - (lo - pad)) * k / 3, yy = Y(v); g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${pl - 6}" y="${yy + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${fmtV(v, dec)}</text>`; }
    const line = use.map(p => `${X(p).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');
    const dots = use.map(p => `<circle cx="${X(p).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4" fill="${p.src === 'manual' ? 'var(--blu)' : 'var(--bg)'}" stroke="var(--blu)" stroke-width="2"><title>${fmtD(p.day)} · ${fmtV(p.v, dec)} · ${p.src === 'manual' ? 'Manuale' : 'Dispositivo'}</title></circle>`).join('');
    const first = use[0], last = use[use.length - 1];
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento ${esc((byKey(key) || [])[1] || key)}">${g}<polyline points="${line}" fill="none" stroke="var(--blu)" stroke-width="2.5"/>${dots}<text x="${pl}" y="${H - 6}" font-size="12" fill="var(--mut)">${fmtD(first.day)}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end" font-size="12" fill="var(--mut)">${fmtD(last.day)}</text></svg>
    <p class="note"><span class="dot" style="background:var(--blu)"></span>Manuale <span class="dot" style="background:var(--bg);border:2px solid var(--blu);margin-left:10px"></span>Dispositivo · ${PG.gran === 'week' ? 'A settimane (ultimo valore della settimana) · ' : PG.gran === 'month' ? 'A mesi (ultimo valore del mese) · ' : ''}Ultimo: <b>${fmtV(last.v, dec)}${(byKey(key) || [])[2] ? ' ' + byKey(key)[2] : ''}</b> (${fmtD(last.day)})${use.length > 1 ? ' · variazione ' + (last.v - first.v >= 0 ? '+' : '') + fmtV(last.v - first.v, dec) : ''}</p>`;
  }
  function renderChart() {
    const host = $('pgChart'); if (!host) return;
    const pts = seriesFor(PG.metric, PG.entries, deviceDays());
    const max = pts.length ? Math.max(1, (new Date(pts[pts.length - 1].day + 'T12:00') - new Date(pts[0].day + 'T12:00')) / 864e5) : 1;
    if (window.CHARTZOOM && pts.length > 2) {
      CHARTZOOM.reg('pgM', { min: 0, max, minSpan: 2, render: w => chartSvg(PG.metric, w) });
      host.innerHTML = CHARTZOOM.wrap('pgM', chartSvg(PG.metric, CHARTZOOM.winOf('pgM')));
      const cz = host.querySelector('.cz'); if (cz && CHARTZOOM.attach) CHARTZOOM.attach(cz);
      if (CHARTZOOM.scan) CHARTZOOM.scan(host);
    } else host.innerHTML = chartSvg(PG.metric, null);
  }
  function renderHist() {
    const host = $('pgHist'); if (!host) return;
    const rows = historyRows(PG.entries, deviceDays()).slice(0, 60);
    if (!rows.length) { host.innerHTML = '<p class="note">Nessun progresso ancora. Aggiungi il primo con il modulo qui sopra.</p>'; return; }
    host.innerHTML = rows.map(r => {
      if (r.src === 'manual') {
        const e = r.entry;
        return `<div class="pgRow"><div class="g"><b>${fmtD(e.day)}</b><span class="pgTag">Manuale</span><small>${esc(summarize(e.metrics)) || '—'}${e.note ? '<br>' + esc(e.note) : ''}</small></div>
        <div><button type="button" class="chip" data-pged="${e.id || ''}" data-pgday="${e.day}">Modifica</button>
        <button type="button" class="chip" data-pgdel="${e.id || ''}" data-pgday="${e.day}">${PG.delArm === e.day ? 'Confermi eliminazione?' : 'Elimina'}</button></div></div>`;
      }
      const d = r.dayObj, parts = [];
      BODY.forEach(([k, l, u, g, mn, mx, dec]) => { const v = deviceVal(d, k); if (v != null) parts.push(l + ' ' + fmtV(v, dec) + (u ? ' ' + u : '')); });
      CIRC.forEach(([k, l]) => { const v = deviceVal(d, k); if (v != null) parts.push(l + ' ' + fmtV(v, 1) + ' cm'); });
      return `<div class="pgRow"><div class="g"><b>${fmtD(r.day)}</b><span class="pgTag dv">Dispositivo</span><small>${esc(parts.join(' · '))}${r.sameDayManual ? '<br>Stesso giorno hai anche una voce manuale: nelle viste corpo vale quella.' : ''}</small></div></div>`;
    }).join('');
  }
  function renderScale() { const h = $('pgScale'); if (!h || !window.BILANCIA) return; try { const P = dc().prof || {}, inf = P.info || {}; BILANCIA.render(h, window.HDAYS ? HDAYS() : deviceDays(), { h: inf.altezza || inf.height }); } catch (e) { console.warn('[progressi] bilancia', e); } }
  function renderAll() { renderChart(); renderHist(); renderScale(); const st = $('pgState'); if (st) st.textContent = PG.local ? 'Salvataggio locale su questo dispositivo (sincronizzazione da attivare).' : ''; }

  /* ---------- montaggio ---------- */
  function mount() {
    const host = $('v-progressi'); if (!host || !isClient()) return;
    // la pagina ha solo il riquadro dimostrativo "Nuova misurazione" (peso e grasso): lo sostituisco con il modulo completo
    // e aggiungo andamento per metrica e storico, una volta sola
    if (!$('pgForm')) {
      const old = $('addM'), card = old && old.closest('.c'), grid = host.querySelector('.grid');
      if (card) { card.className = 'c s12' + (card.classList.contains('ptHide') ? ' ptHide' : ''); /* r223: resta chiuso dietro «+ Nuova misurazione» */ card.innerHTML = '<h2>Nuova misurazione</h2><div id="pgForm"></div>'; const comp = $('comp'); const cc = comp && comp.closest('.c'); if (cc && cc.parentNode === card.parentNode) cc.after(card); const ch = $('chart'), chc = ch && ch.closest('.c'); if (chc) chc.className = chc.className.replace(/\bs8\b/, 's12'); }
      else if (grid) { const c = document.createElement('div'); c.className = 'c s12'; c.innerHTML = '<h2>Nuova misurazione</h2><div id="pgForm"></div>'; grid.appendChild(c); }
      if (!$('pgHist') && $('pgForm')) { const c = document.createElement('div'); c.className = 'c s12'; c.innerHTML = '<h2>Andamento e storico</h2><label style="display:block;max-width:320px">Metrica<select id="pgMetric"></select></label><div class="stZ" role="group" aria-label="Aggregazione diagramma" style="display:flex;gap:4px;margin-top:6px">' + [['day','Giorni'],['week','Settimane'],['month','Mesi']].map(g => '<button type="button" data-pggran="' + g[0] + '" class="chip' + (PG.gran === g[0] ? ' on' : '') + '">' + g[1] + '</button>').join('') + '</div>' + '<div class="pgChart" id="pgChart" style="margin-top:8px"></div><div id="pgHist" style="margin-top:10px"></div>'; $('pgForm').closest('.c').after(c); }
      if (!$('pgScale') && $('pgForm')) { const c = document.createElement('div'); c.className = 'c s12'; c.innerHTML = '<h2>Bilancia impedenziometrica</h2><div id="pgScale"></div>'; $('pgForm').closest('.c').after(c); }
    }
    // r223: se i riquadri Nuova misurazione / Bilancia / Andamento erano finiti dentro la riga a scorrimento in alto
    // (vuoto bianco tra Peso e Composizione), li rimetto nella griglia dopo Composizione corporea, nello stesso ordine
    { const grid = host.querySelector('.grid'), comp = $('comp'), cc = comp && comp.closest('.c');
      const cards = ['pgForm', 'pgScale', 'pgHist'].map(id => { const el = $(id); return el && el.closest('.c'); })
        .filter(c => c && c.parentElement && c.parentElement.closest('.ptLine'));
      if (grid && cards.length) { let at = cc && cc.parentElement === grid ? cc : null;
        cards.forEach(c => { if (at) at.after(c); else grid.appendChild(c); at = c; }); } }
    const form = $('pgForm'); if (form && !form.dataset.on) {
      form.dataset.on = '1'; form.innerHTML = formHtml();
      $('pgSave').onclick = saveForm;
      $('pgScaleIn').onchange = async ev => { const fs = Array.from(ev.target.files || []); ev.target.value = ''; const urls = []; for (const f of fs) urls.push(await toUrl(f)); readReport(urls); };
      $('pgCancel').onclick = () => { resetForm(); renderAll(); };
      const old = $('addM'); if (old) old.onclick = saveForm;
    }
    const sel = $('pgMetric');
    if (sel && !sel.dataset.on) {
      sel.dataset.on = '1';
      sel.innerHTML = ALL.map(([k, l, u]) => `<option value="${k}" ${k === PG.metric ? 'selected' : ''}>${l}${u ? ' (' + u + ')' : ''}</option>`).join('');
      sel.onchange = () => { PG.metric = sel.value; renderChart(); };
    }
    document.querySelectorAll('[data-pggran]').forEach(b => { if (b.dataset.on) return; b.dataset.on = '1';
      b.onclick = () => { PG.gran = b.dataset.pggran; try { localStorage.setItem('pgGran', PG.gran); } catch (e) {}
        document.querySelectorAll('[data-pggran]').forEach(x => x.classList.toggle('on', x === b)); renderChart(); }; });
    const hist = $('pgHist');
    if (hist && !hist.dataset.on) {
      hist.dataset.on = '1';
      hist.addEventListener('click', ev => {
        const ed = ev.target.closest('[data-pged]'), del = ev.target.closest('[data-pgdel]');
        if (ed) { const e = PG.entries.find(x => x.day === ed.dataset.pgday); if (e) { PG.editing = e.id || e.day; fillForm(e); showForm(); } }
        if (del) { const day = del.dataset.pgday; if (PG.delArm === day) { PG.delArm = null; const e = PG.entries.find(x => x.day === day); if (e) deleteEntry(e.id || day); } else { PG.delArm = day; renderHist(); setTimeout(() => { if (PG.delArm === day) { PG.delArm = null; renderHist(); } }, 4000); } }
      });
    }
    const add = $('pgAddTop');
    if (add && !add.dataset.on) { add.dataset.on = '1'; add.onclick = () => { resetForm(); $('pgForm').scrollIntoView({ behavior: 'smooth', block: 'start' }); const w = document.querySelector('[data-pg="weight"]'); if (w) w.focus(); }; }
    if (!PG.loaded) loadEntries().then(() => { resetForm(); renderAll(); });
    else renderAll();
  }
  /* r223: apre il riquadro Nuova misurazione se è chiuso dietro il pulsante «+ Nuova misurazione» e lo porta in vista */
  function showForm() {
    const f = $('pgForm'), c = f && f.closest('.c'); if (!c) return;
    if (c.classList.contains('ptHide')) { c.classList.remove('ptHide');
      document.querySelectorAll('.ptNewBtn').forEach(b => { if (/Nuova misurazione/.test(b.textContent)) b.textContent = '− Nuova misurazione'; }); }
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function openNew() {
    try { sessionStorage.setItem('pgNew', '1'); } catch (e) {}
    if (location.hash !== '#progressi') location.hash = '#progressi';
    setTimeout(() => { mount(); const b = $('pgAddTop'); if (b) b.click(); else { resetForm(); showForm(); } }, 60);
  }
  /* r231: «+ Nuova misurazione» in alto apre/chiude sempre il riquadro vero; il pulsante creato da pagetop poteva restare legato
     a una copia vecchia del riquadro (scritta «−» ma modulo ancora chiuso) */
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#v-progressi .ptNewBtn'); if (!b || !/Nuova misurazione/.test(b.textContent)) return;
    const f = $('pgForm'), c = f && f.closest('.c'); if (!c) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const open = c.classList.toggle('ptHide') === false;
    b.textContent = (open ? '− ' : '+ ') + 'Nuova misurazione';
    if (open) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, true);
  document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-pgnew]'); if (a) { ev.preventDefault(); openNew(); } });
  addEventListener('hashchange', () => { if (location.hash === '#progressi') { mount(); try { if (sessionStorage.getItem('pgNew')) { sessionStorage.removeItem('pgNew'); setTimeout(() => { const b = $('pgAddTop'); if (b) b.click(); else { resetForm(); showForm(); } }, 80); } } catch (e) {} } });
  addEventListener('dc-auth', () => { PG.loaded = false; mount(); });
  if (document.readyState !== 'loading') mount(); else addEventListener('DOMContentLoaded', mount);

  window.PROGRESSI = { mount, openNew, saveForm, loadEntries, readReport, readShared, entries: () => PG.entries, editing: () => PG.editing, core: api };
  // app Android (build 16+): immagini condivise verso Meridian da Starfit o da un'altra app; la pagina le chiede
  // all'avvio, quando l'app torna in primo piano e quando il telefono avvisa di una nuova condivisione
  let taking = false;
  async function takeShared() {
    const n = window.__NATIVE_APP; if (taking || !n || !n.scale || !window.ReactNativeWebView || !window.NATIVE || !NATIVE.call) return;
    if (!dc().me) return; taking = true;
    try { const r = await NATIVE.call('share-take', {}, 30000); const imgs = (r && r.images) || []; if (imgs.length) { await readShared(imgs); } }
    catch (e) { console.warn('[progressi] condivisione', e); } finally { taking = false; }
  }
  window.__nativeShared = takeShared;
  addEventListener('dc-auth', () => setTimeout(takeShared, 800));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(takeShared, 400); });
  if (dc().me) setTimeout(takeShared, 800);
})();
