/* Scheda cliente del coach: pannello Profilo in Riepilogo (dati, ultime misure, allenamenti, obiettivo, eventi, avvisi clinici) e tab Dati clinici */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const DAY = 864e5;
  const fmtS = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '';
  const CLIN = [['pat', 'Anamnesi patologica', 'Patologie attuali o passate, interventi, infortuni'], ['ali', 'Anamnesi alimentare', 'Abitudini, intolleranze, disturbi digestivi, rapporto col cibo'], ['per', 'Anamnesi personale', 'Lavoro, stress, sonno, fumo, alcol, ciclo'], ['fam', 'Anamnesi familiare', 'Diabete, cardiopatie, tiroide, altro in famiglia'], ['ter', 'Terapie e farmaci', 'Farmaci, dosaggi, integratori prescritti dal medico'], ['all', 'Allergeni', 'Allergie alimentari e non, reazioni']];
  const MET = [['weight','Peso','kg',d=>d.weight],['fat','Massa grassa','%',d=>d.fat],['fatKg','Massa grassa','kg',d=>d.fatKg],['lean','Massa magra','kg',d=>d.lean],['muscle','Massa muscolare','kg',d=>d.muscle],['musclePct','Muscolo','%',d=>d.musclePct],['skm','Muscolo scheletrico','kg',d=>d.skm],['skmPct','Muscolo scheletrico','%',d=>d.skmPct],['water','Acqua corporea','%',d=>d.water],['waterKg','Acqua corporea','kg',d=>d.waterKg],['visceral','Grasso viscerale','',d=>d.visceral],['subcut','Grasso sottocutaneo','%',d=>d.subcut],['bone','Massa ossea','kg',d=>d.bone],['protein','Proteine','%',d=>d.protein],['proteinKg','Massa proteica','kg',d=>d.proteinKg],['bmi','BMI','',d=>d.bmi],['ffmi','FFMI','',d=>d.ffmi],['bmr','Metabolismo basale','kcal',d=>d.bmr],['bodyAge','Età corporea','anni',d=>d.bodyAge],['stdWeight','Peso standard','kg',d=>d.stdWeight],['waistHip','Vita/fianchi','',d=>d.waistHip],['waistHeight','Vita/altezza','',d=>d.waistHeight],['bpSys','Pressione sistolica','mmHg',d=>d.bpSys],['bpDia','Pressione diastolica','mmHg',d=>d.bpDia],['glucose','Glicemia','mg/dL',d=>d.glucose],['vo2max','VO2 max','ml/kg/min',d=>d.vo2max],['height','Altezza','cm',d=>d.height],['fatFreeMass','Massa libera da grasso','kg',d=>d.fatFreeMass],['tbwL','Acqua totale corporea','L',d=>d.tbwL],['ecwL','Acqua extracellulare','L',d=>d.ecwL],['icwL','Acqua intracellulare','L',d=>d.icwL],['phaseAngle','Angolo di fase (PA)','°',d=>d.phaseAngle],['bcm','Massa cellulare','kg',d=>d.bcm],['smi','Indice muscolare scheletrico','kg/m²',d=>d.smi],['visceralFatArea','Area grasso viscerale','cm²',d=>d.visceralFatArea],['cholesterol','Colesterolo totale','mg/dL',d=>d.cholesterol],['hdl','Colesterolo HDL','mg/dL',d=>d.hdl],['ldl','Colesterolo LDL','mg/dL',d=>d.ldl],['triglycerides','Trigliceridi','mg/dL',d=>d.triglycerides],['hba1c','Emoglobina glicata (HbA1c)','%',d=>d.hba1c,2],['hydrationPct','Idratazione','%',d=>d.hydrationPct],['naKRatio','Na/K scambiabile','',d=>d.naKRatio,2],['reactanceOhm','Reattanza','Ohm',d=>d.reactanceOhm],['resistanceOhm','Resistenza','Ohm',d=>d.resistanceOhm],
  ...[['alp','ALP','U/L',0],['albumin','Albumina','g/dL',2],['alt','ALT (GPT)','U/L',0],['antiTpo','Anti-TPO','UI/mL',1],['ast','AST (GOT)','U/L',0],['bun','Azotemia (BUN)','mg/dL',1],['bilirubinTotal','Bilirubina totale','mg/dL',2],['nonHdlCholesterol','Colesterolo non-HDL','mg/dL',1],['creatinine','Creatinina','mg/dL',2],['hematocrit','Ematocrito (Hct)','%',1],['hemoglobin','Emoglobina (Hb)','g/dL',2],['ferritin','Ferritina','ng/mL',1],['ft3','FT3','pg/mL',2],['ft4','FT4','ng/dL',2],['ggt','GGT','U/L',0],['wbc','Globuli bianchi (WBC)','10³/µL',2],['rbc','Globuli rossi (RBC)','10⁶/µL',2],['homaIr','HOMA-IR','',2],['insulin','Insulina','µU/mL',2],['lymphocytes','Linfociti','%',1],['mch','MCH','pg',1],['mchc','MCHC','g/dL',2],['mcv','MCV','fL',1],['neutrophils','Neutrofili','%',1],['platelets','Piastrine (PLT)','10³/µL',0],['rdw','RDW','%',2],['tsh','TSH','µUI/mL',3],['uricAcid','Uricemia','mg/dL',2],['egfr','eGFR','mL/min/1.73m²',1]].map(([k,l,u,dec])=>[k,l,u,d=>d[k],dec]),
  ...[['waterMl','Acqua','ml',0],['activityMin','Attività','min',0],['caloriesIn','Calorie assunte','kcal',0],['activeKcal','Calorie attive','kcal',0],['heartRate','Frequenza cardiaca','bpm',0],['sleepHours','Sonno','ore',2]].map(([k,l,u,dec])=>[k,l,u,d=>d[k],dec]),
  ...[['waist','Vita'],['hips','Fianchi'],['abdominal','Addome'],['chest','Petto'],['shoulders','Spalle'],['neck','Collo'],['arm','Braccio'],['armL','Braccio sinistro'],['armR','Braccio destro'],['forearmL','Avambraccio sinistro'],['forearmR','Avambraccio destro'],['wrist','Polso'],['glutes','Glutei'],['thigh','Coscia'],['thighL','Coscia sinistra'],['thighR','Coscia destra'],['calf','Polpaccio'],['calfL','Polpaccio sinistro'],['calfR','Polpaccio destro'],['ankle','Caviglia'],['forearm','Avambraccio'],['wristL','Polso sinistro'],['wristR','Polso destro'],['ankleL','Caviglia sinistra'],['ankleR','Caviglia destra'],['upperChest','Torace superiore'],['underChest','Sottoseno'],['highHips','Fianchi alti'],['armRContracted','Braccio destro contratto'],['armLContracted','Braccio sinistro contratto'],['thighRMedial','Coscia destra (mediale)'],['thighLMedial','Coscia sinistra (mediale)'],['thighDistalR','Coscia distale destra'],['thighDistalL','Coscia distale sinistra'],['thighProximalR','Coscia prossimale destra'],['thighProximalL','Coscia prossimale sinistra'],['umbilicus','Ombelico'],['thorax','Torace']].map(([k,l])=>[k,l,'cm',d=>d.circ&&d.circ[k]]),
  ...[['skinAbdominal','Plica addominale'],['skinAxillary','Plica ascellare'],['skinBiceps','Plica bicipitale'],['skinThigh','Plica coscia'],['skinPectoral','Plica pettorale'],['skinCalf','Plica polpaccio'],['skinSuprailiac','Plica soprailiaca'],['skinSubscapular','Plica sottoscapolare'],['skinTriceps','Plica tricipitale']].map(([k,l])=>[k,l,'mm',d=>d.skin&&d.skin[k]]),
  ...[['squat1rm','Squat 1RM','kg'],['bench1rm','Panca piana 1RM','kg'],['deadlift1rm','Stacco 1RM','kg'],['ohp1rm','Military press 1RM','kg'],['row1rm','Rematore 1RM','kg'],['pullupKg','Trazioni zavorrate','kg'],['pullups','Trazioni massime','rip.'],['dips','Dip massime','rip.'],['pushups','Piegamenti massimi','rip.'],['plankSec','Plank','sec'],['run5kMin','Corsa 5 km','min'],['run10kMin','Corsa 10 km','min'],['frontSquat1rm','Front squat 1RM','kg'],['legPress1rm','Leg press 1RM','kg'],['hipThrust1rm','Hip thrust 1RM','kg'],['rdl1rm','Stacco rumeno 1RM','kg'],['inclineBench1rm','Panca inclinata 1RM','kg'],['closeGripBench1rm','Panca presa stretta 1RM','kg'],['dipKg','Dip zavorrate','kg'],['latPulldown1rm','Lat machine 1RM','kg'],['cableRow1rm','Pulley 1RM','kg'],['curl1rm','Curl bilanciere 1RM','kg'],['tricepsPushdown1rm','Pushdown tricipiti 1RM','kg'],['lateralRaise1rm','Alzate laterali 1RM','kg'],['legExt1rm','Leg extension 1RM','kg'],['legCurl1rm','Leg curl 1RM','kg'],['calfRaise1rm','Calf raise 1RM','kg'],['clean1rm','Girata 1RM','kg'],['snatch1rm','Strappo 1RM','kg'],['jerk1rm','Spinta sopra la testa 1RM','kg'],['farmerCarryM','Farmer carry','m'],['deadHangSec','Dead hang','sec'],['burpees1min','Burpee in 1 minuto','rip.'],['row2kMin','Remoergometro 2 km','min'],['sprint100Sec','Sprint 100 m','sec'],['verticalJumpCm','Salto verticale','cm'],['gripKg','Forza di presa','kg']].map(([k,l,u])=>[k,l,u,d=>d.perf&&d.perf[k]]),
  ['steps','Passi','',d=>d.steps],['hr','FC a riposo','bpm',d=>d.restingHr||d.rhr||(d.circ&&d.circ.heart_rate)],['hrv','HRV','ms',d=>d.hrv],['sleep','Sonno','h',d=>d.sleepMin?Math.round(d.sleepMin/6)/10:null],['readiness','Readiness','',d=>d.readiness],['recovery','Recovery','%',d=>d.recovery],['spo2','Ossigeno nel sangue','%',d=>d.spo2]];
  const cache = {};

  const css = document.createElement('style');
  css.textContent = `#cpxProf{margin:0 0 14px}
#cpxProf .pxG{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
#cpxProf .pxK{background:var(--bg,#f5f9fc);border:1px solid var(--line,#dde6ee);border-radius:14px;padding:10px 12px;min-width:0}
#cpxProf .pxK small{display:block;font-size:12px;opacity:.7}
#cpxProf .pxK b{font-size:19px;display:block;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cpxProf .pxK i{font-style:normal;font-size:12px;opacity:.75}
#cpxProf .pxK i.up{color:var(--tx-warn,#b4572c)}#cpxProf .pxK i.dn{color:var(--tx-ok,#1f7a54)}
#cpxProf .pxR{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:12px}
#cpxProf .pxB{border:1px solid var(--line,#dde6ee);border-radius:14px;padding:12px 14px;background:var(--card,#fff)}
#cpxProf .pxB h4{margin:0 0 6px;font-size:14px}
#cpxProf .pxB p{margin:3px 0;font-size:14px}
#cpxProf .pxW{border-color:var(--tx-warn,#e2a33a);background:#fff8ea}
#cpxProf .pxBar{display:flex;gap:4px;align-items:flex-end;height:38px;margin-top:6px}
#cpxProf .pxBar span{flex:1;background:#7fb6e0;border-radius:4px 4px 0 0;min-height:3px}
#cpxProf .pxBar span.z{background:var(--line,#dde6ee)}
#cpxProf .pxH{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px}
#cpxProf .pxH h3{margin:0;flex:1}
.cpxClin{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
.cpxClin label{display:block;border:1px solid var(--line,#dde6ee);border-radius:14px;padding:12px 14px;background:var(--card,#fff)}
.cpxClin label b{display:block;margin-bottom:2px}
.cpxClin label small{display:block;opacity:.7;margin-bottom:6px}
.cpxClin textarea{width:100%;box-sizing:border-box;min-height:96px;border:1.5px solid var(--line,#dde6ee);border-radius:10px;padding:9px 11px;font:inherit;font-size:16px;background:var(--bg,#f5f9fc);resize:vertical}
.cpxClin .w{grid-column:1/-1}`;
  document.head.appendChild(css);

  const hdQ = (sb, cid) => sb.from('health_days').select('day,data').eq('client_id', cid).order('day', { ascending: false }).limit(240);
  async function load(cid, force) {
    if (cache[cid] && !force && Date.now() - cache[cid].at < 60e3) return cache[cid];
    const { sb } = dc(); if (!sb) return null;
    const since = new Date(Date.now() - 30 * DAY).toISOString();
    const r = await Promise.all([
      sb.from('profiles').select('info,created_at').eq('id', cid).maybeSingle(),
      hdQ(sb, cid),
      sb.from('weigh_ins').select('day,kg').eq('client_id', cid).order('day', { ascending: false }).limit(2),
      sb.from('workout_logs').select('done_at,feeling').eq('client_id', cid).gte('done_at', since).order('done_at', { ascending: false }).limit(200),
      sb.from('client_goals').select('title,target,due,done_at').eq('client_id', cid).is('done_at', null).order('due', { ascending: true, nullsFirst: false }).limit(3),
      sb.from('client_events').select('id,kind,title,body,day').eq('client_id', cid).order('day', { ascending: false }).limit(60)
    ].map(p => p.then(x => x, () => ({ data: null }))));
    const [pf, hd, wi, wl, gl, ev] = r.map(x => (x && x.data) || null);
    const E = ev || [];
    const o = { at: Date.now(), info: (pf && pf.info) || {}, H: hd || [], W: wi || [], L: wl || [], G: gl || [], ev: E.filter(x => !String(x.kind || '').startsWith('clin:')), clin: Object.fromEntries(E.filter(x => String(x.kind || '').startsWith('clin:')).map(x => [x.kind.slice(5), x])) };
    cache[cid] = o; return o;
  }

  const num = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
  /* formato italiano coerente: migliaia con il punto (12.345), decimali con la virgola,
     decimali fissi della metrica, niente -0,0 / artefatti float */
  const fmtN = (v, u, dec) => { if (v === null || v == null || !isFinite(+v)) return '–';
    const d = dec != null ? dec : (Math.abs(v) >= 1000 ? 0 : 1), p = Math.pow(10, d);
    let r = Number((Math.round((+v + Number.EPSILON) * p) / p).toFixed(d)); if (r === 0) r = 0;
    return r.toLocaleString('it-IT', { useGrouping: 'always', minimumFractionDigits: dec != null ? d : 0, maximumFractionDigits: d }) + (u ? ' ' + u : ''); };
  function metric(o, m) {
    const S = [];
    if (m[0] === 'weight') o.W.forEach(w => num(w.kg) !== null && S.push({ day: w.day, v: +w.kg }));
    o.H.forEach(d => { const v = num(m[3](d.data || {})); if (v !== null && (v > 0 || ['steps','antiTpo','waterMl','activityMin','caloriesIn','activeKcal'].includes(m[0])) && !(m[0] === 'weight' && S.find(s => s.day === d.day))) S.push({ day: d.day, v }); });
    S.sort((a, b) => a.day < b.day ? 1 : -1);
    return S;
  }

  function profHtml(o) {
    const i = o.info;
    const eta = num(i.cp_eta) || num(i.eta) || num(i.age) || ((i.nascita || i.data_nascita || i.birthdate) ? Math.floor((Date.now() - new Date(i.nascita || i.data_nascita || i.birthdate)) / 31557600000) : null);
    const cmNorm = v => v == null ? null : (v < 3 ? Math.round(v * 100) : Math.round(v));
    let cm = cmNorm(num(i.cp_altezza) || num(i.altezza) || num(i.altezza_cm) || num(i.height));
    if (!cm) { const hh = (o.H || []).find(x => x.data && +x.data.height); if (hh) cm = cmNorm(+hh.data.height); }
    const wS = metric(o, MET[0]), kg = wS[0] ? wS[0].v : num(i.cp_peso);
    const bmi = kg && cm ? kg / Math.pow(cm / 100, 2) : null;
    const top = [['Età', eta ? eta + ' anni' : '–'], ['Altezza', cm ? cm + ' cm' : '–'], ['Peso', kg ? fmtN(kg, 'kg') : '–'], ['BMI', bmi ? fmtN(bmi) : '–']];
    if (num(i.cp_bmr)) top.push(['BMR', fmtN(i.cp_bmr, 'kcal', 0)]);
    if (num(i.cp_tdee)) top.push(['TDEE', fmtN(i.cp_tdee, 'kcal', 0)]);
    const mets = MET.map(m => [m, metric(o, m)]).filter(x => x[1].length && x[0][0] !== 'weight');
    const card = (l, v, sub) => `<div class="pxK"><small>${esc(l)}</small><b>${v}</b>${sub || ''}</div>`;
    const delta = (m, S) => { if (S.length < 2) return S[0] ? `<i>${fmtS(S[0].day)}</i>` : ''; let d = S[0].v - S[1].v; const dd = m[4] != null ? m[4] : 1; if (Math.abs(d) < Math.pow(10, -dd) / 2) d = 0; const good = ['muscle', 'steps', 'hrv', 'sleep', 'readiness', 'recovery', 'spo2'].includes(m[0]) ? d > 0 : d < 0; return `<i class="${d === 0 ? '' : good ? 'dn' : 'up'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${fmtN(Math.abs(d), m[2], m[4])} dal ${fmtS(S[1].day)}</i>`; };
    const wDelta = wS.length ? delta(MET[0], wS) : '';
    // allenamenti: ultime 4 settimane
    const now = Date.now(), wk = [3, 2, 1, 0].map(k => o.L.filter(l => { const t = now - new Date(l.done_at); return t >= k * 7 * DAY && t < (k + 1) * 7 * DAY; }).length);
    const n7 = wk[3], n30 = o.L.length, mx = Math.max(1, ...wk);
    const fe = o.L.filter(l => l.feeling).map(l => +l.feeling), feel = fe.length ? fe.reduce((a, b) => a + b, 0) / fe.length : null;
    const G = o.G[0];
    const alert = ['all', 'ter', 'pat'].map(k => o.clin[k] && o.clin[k].body ? `<p><b>${esc(CLIN.find(c => c[0] === k)[1])}:</b> ${esc(o.clin[k].body.length > 140 ? o.clin[k].body.slice(0, 140) + '…' : o.clin[k].body)}</p>` : '').join('');
    return `<div class="pxH"><h3>Profilo</h3><button type="button" class="chip" data-cpx="clin">🩺 Dati clinici</button><button type="button" class="chip" data-cpx="re">↻ Aggiorna</button></div>
      <div class="pxG">${top.map((t, k) => card(t[0], esc(t[1]), k === 2 ? wDelta : '')).join('')}</div>
      ${(() => { const miss = [!cm && 'Altezza', !eta && 'Data di nascita (o età)', !kg && 'Peso'].filter(Boolean); return miss.length ? `<p class="note" style="margin:8px 0 0">Mancano: ${miss.join(', ')} — compilali in Profilo → Dati personali (o nel questionario antropometrico) per calcolare BMI e fabbisogni.</p>` : ''; })()}
      ${mets.length ? `<div class="pxG" style="margin-top:10px">${mets.map(([m, S]) => card(m[1], fmtN(S[0].v, m[2], m[4]), delta(m, S))).join('')}</div>` : ''}
      ${(() => { const h = (o.H || []).find(x => x.data && x.data._src); return h ? `<p class="note" style="margin:8px 0 0">Dati dispositivi: fonte ${esc(h.data._src)}${h.data._upd ? ' · aggiornati ' + esc(new Date(h.data._upd).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : ''}</p>` : ''; })()}
      <div class="pxR">
        ${alert ? `<div class="pxB pxW"><h4>⚠️ Da tenere presente</h4>${alert}</div>` : ''}
        <div class="pxB"><h4>Allenamenti</h4><p><b>${n7}</b> negli ultimi 7 giorni · <b>${n30}</b> negli ultimi 30</p>${feel ? `<p class="note" style="margin:2px 0">Sensazione media ${fmtN(feel)}/5</p>` : ''}<div class="pxBar" title="Allenamenti per settimana, ultime 4">${wk.map(n => `<span class="${n ? '' : 'z'}" style="height:${Math.max(8, n / mx * 100)}%" title="${n}"></span>`).join('')}</div></div>
        <div class="pxB"><h4>Prossimo obiettivo</h4>${G ? `<p><b>${esc(G.title)}</b>${G.target ? ' · ' + esc(G.target) : ''}</p><p class="note" style="margin:2px 0">${G.due ? 'Entro il ' + fmtD(G.due) + ' (' + Math.max(0, Math.ceil((new Date(G.due) - now) / DAY)) + ' giorni)' : 'Senza scadenza'}${o.G.length > 1 ? ' · altri ' + (o.G.length - 1) : ''}</p>` : '<p class="note" style="margin:2px 0">Nessun obiettivo aperto.</p>'}<button type="button" class="chip" data-cpx="tab:obj">Obiettivi</button></div>
        <div class="pxB"><h4>Ultimi eventi</h4>${o.ev.slice(0, 3).map(x => `<p><span class="cpTag" style="margin:0 6px 0 0">${esc(x.kind)}</span>${esc(x.title)} <span class="note">${fmtD(x.day)}</span></p>`).join('') || '<p class="note" style="margin:2px 0">Nessun evento registrato.</p>'}<button type="button" class="chip" data-cpx="tab:note">Note e azioni</button></div>
      </div>`;
  }

  // valori della bilancia impedenziometrica del cliente, con la statistica di ognuno (bilancia.js)
  function scaleBox(after, o) {
    if (!window.BILANCIA || after.parentNode.querySelector('#cpxScale')) return;
    const days = (o.H || []).map(r => Object.assign({}, r.data || {}, { day: String(r.day).slice(0, 10) }));
    const c = document.createElement('div'); c.id = 'cpxScale'; c.className = 'c'; c.innerHTML = '<h2 style="margin:0 0 6px">Bilancia impedenziometrica</h2><div></div>';
    after.after(c);
    try { BILANCIA.render(c.lastChild, days, { h: o.info.altezza || o.info.height || o.info.cp_altezza, who: 'cliente' }); } catch (e) { c.remove(); }
  }
  async function mountProf(b, cid) {
    if (!b || b.querySelector('#cpxProf')) return;
    const box = document.createElement('div'); box.id = 'cpxProf'; box.className = 'c'; box.dataset.cid = cid; box.innerHTML = '<p class="note">Carico il profilo…</p>';
    b.prepend(box);
    try { const o = await load(cid); if (o && box.isConnected) { box.innerHTML = profHtml(o); scaleBox(box, o); } else if (!o) box.remove(); } catch (e) { box.remove(); }
  }

  /* r362 (Davide 29/12, Starfit): perf.js mostra subito l'ultima copia e aggiorna in sottofondo. Quando arriva una pesata nuova la scheda aperta
     si ridisegna da sola, invece di mostrarla solo alla riapertura. Con la scheda aperta si ricontrolla ogni 3 minuti e quando si torna sulla pagina. */
  const openCid = () => { const b = document.getElementById('cpxProf'); return b && b.offsetHeight ? b.dataset.cid : ''; };
  const look = () => { const cid = openCid(), { sb } = dc(); if (cid && sb && document.visibilityState === 'visible') hdQ(sb, cid).then(() => {}, () => {}); };
  let rt = 0;
  addEventListener('dc-rest-revalidated', e => { const d = e.detail || {}, cid = openCid(); if (d.table !== 'health_days' || !cid || !String(d.url).includes(cid)) return;
    clearTimeout(rt); rt = setTimeout(async () => { const o = await load(cid, true).catch(() => null), box = document.getElementById('cpxProf'); if (!o || !box || box.dataset.cid !== cid) return;
      const old = document.getElementById('cpxScale'); box.innerHTML = profHtml(o); if (old) { const host = old.lastChild, k = (o.info.altezza || o.info.height || o.info.cp_altezza); try { BILANCIA.render(host, (o.H || []).map(r => Object.assign({}, r.data || {}, { day: String(r.day).slice(0, 10) })), { h: k, who: 'cliente' }); } catch (x) {} } else scaleBox(box, o); }, 200); });
  setInterval(look, 180e3); document.addEventListener('visibilitychange', look);

  function clinPanel(b, cid) {
    b.innerHTML = '<p class="note">Carico…</p>';
    load(cid, true).then(o => {
      if (!o) { b.innerHTML = '<p class="note">Dati non disponibili.</p>'; return; }
      const last = Object.values(o.clin).map(x => x.day).sort().pop();
      b.innerHTML = `<div class="cpBox"><h3>Dati clinici</h3><p class="note" style="margin:0 0 10px">Li vedi solo tu. Allergeni, terapie e patologie compaiono anche nel Profilo del Riepilogo.${last ? ' Ultimo aggiornamento ' + fmtD(last) + '.' : ''}</p>
        <div class="cpxClin">${CLIN.map(c => `<label class="${c[0] === 'pat' ? '' : ''}"><b>${esc(c[1])}</b><small>${esc(c[2])}</small><textarea data-clin="${c[0]}" placeholder="Scrivi qui">${esc((o.clin[c[0]] || {}).body || '')}</textarea></label>`).join('')}</div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-cpx="clin-save:${cid}">Salva dati clinici</button></div></div>`;
    }).catch(() => { b.innerHTML = '<p class="note">Errore nel caricamento.</p>'; });
  }

  async function clinSave(cid, bt) {
    const { sb, me } = dc(); if (!sb || !me) return;
    const host = bt.closest('#caCB') || document;
    const o = cache[cid] || await load(cid, true);
    bt.disabled = true; bt.textContent = 'Salvo…';
    const today = new Date().toISOString().slice(0, 10);
    try {
      for (const c of CLIN) {
        const ta = host.querySelector(`[data-clin="${c[0]}"]`); if (!ta) continue;
        const v = ta.value.trim(), old = o.clin[c[0]];
        if ((old ? old.body || '' : '') === v) continue;
        const kind = 'clin:' + c[0];
        if (old) { const r = v ? await sb.from('client_events').update({ body: v, day: today, title: c[1] }).eq('id', old.id) : await sb.from('client_events').delete().eq('id', old.id); if (r.error) throw r.error; }
        else if (v) { const r = await sb.from('client_events').insert({ pro_id: me.id, client_id: cid, kind, title: c[1], body: v, day: today }); if (r.error) throw r.error; }
      }
      await load(cid, true); toast('Dati clinici salvati');
    } catch (e) { toast('Non salvato: ' + (e.message || e)); }
    bt.disabled = false; bt.textContent = 'Salva dati clinici';
  }

  document.addEventListener('click', e => {
    const bt = e.target.closest('[data-cpx]'); if (!bt) return;
    const a = bt.dataset.cpx, prof = bt.closest('#cpxProf'), cid = prof ? prof.dataset.cid : null;
    const seg = t => { const s = document.querySelector(`.caSeg button[data-t="${t}"]`); if (s) s.click(); };
    if (a === 'clin') seg('clin');
    else if (a.startsWith('tab:')) seg(a.slice(4));
    else if (a === 're' && cid) { prof.remove(); delete cache[cid]; mountProf(document.getElementById('caCB'), cid); }
    else if (a.startsWith('clin-save:')) clinSave(a.slice(10), bt);
  });

  // Riepilogo: il blocco .caG[data-lay="ccard"] dentro #caCB contiene i bottoni meal:<id>
  const scan = () => {
    const b = document.getElementById('caCB'); if (!b || b.querySelector('#cpxProf')) return;
    const g = b.querySelector('.caG[data-lay="ccard"]'); if (!g) return;
    const m = g.querySelector('[data-a^="meal:"]'); if (!m) return;
    mountProf(b, m.dataset.a.slice(5));
  };
  new MutationObserver(() => scan()).observe(document.body, { childList: true, subtree: true });

  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._cpxHook) return !!(CP && CP._cpxHook);
    CP._cpxHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'clin')) { const k = CP.tabs.findIndex(t => t[0] === 'note'); CP.tabs.splice(k >= 0 ? k : CP.tabs.length, 0, ['clin', 'Dati clinici']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'clin' ? clinPanel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }
  window.CLIENTPRO = { load, clinPanel };
})();
