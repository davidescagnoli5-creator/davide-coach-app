/* DISPOSITIVI: collegamenti reali (OAuth su server) + import CSV bilance */
const APPURL='https://app-salute-davide.vercel.app';
const DV=[
 {k:'oura',ic:'OU',n:'Oura Ring',d:'Sonno e fasi, readiness, HRV, FC a riposo e notturna, SpO2, temperatura, passi, allenamenti',api:1,portal:'cloud.ouraring.com'},
 {k:'phone',ic:'SAL',n:'Salute — Health Connect / Apple Salute',d:'L\'app Salute del telefono: Health Connect su Android, Apple Salute su iPhone. Raccoglie Oura, Garmin, Whoop, Withings, Samsung, Xiaomi e Zepp, Renpho, Eufy, Polar, Fitbit, Apple Watch, le bilance Starfit e FitDays e ogni bilancia che scrive in Salute',nat:1},
 {k:'starfit',ic:'SF',n:'Starfit (bilancia impedenziometrica Runstar)',via:'phone',d:'Peso, massa grassa, acqua, massa magra, ossa, metabolismo basale',and:'In Starfit attiva la sincronizzazione con Health Connect, poi tocca Collega qui: le pesate entrano da sole.',ios:'Starfit scrive in Apple Salute: collega la scheda Salute con il comando gratuito «Meridian Salute».'},
 {k:'fitdays',ic:'FD',n:'FitDays (bilancia impedenziometrica)',via:'phone',d:'Peso, massa grassa, acqua, massa magra, ossa, metabolismo basale',and:'In FitDays attiva la sincronizzazione con Health Connect (Impostazioni, app collegate), poi tocca Collega qui: le pesate entrano da sole in Progressi.',ios:'FitDays scrive in Apple Salute: collega la scheda Salute con il comando gratuito «Meridian Salute», poi le pesate entrano da sole.'},
 {k:'fitbit',ic:'FB',n:'Fitbit',d:'Sonno e fasi, HRV, FC a riposo, SpO2, passi, calorie, allenamenti',api:1,portal:'console.cloud.google.com (Google Health API)'},
 {k:'whoop',ic:'WH',n:'Whoop',d:'Recovery, strain, HRV, sonno, SpO2, temperatura',api:1,portal:'developer-dashboard.whoop.com'},
 {k:'withings',ic:'WI',n:'Withings (bilance Body e orologi)',d:'Peso, massa grassa, muscolo, acqua, ossa, viscerale, sonno, attività',api:1,portal:'developer.withings.com/dashboard'},
 {k:'polar',ic:'PO',n:'Polar',d:'Allenamenti, FC, sonno, Nightly Recharge',api:1,portal:'admin.polaraccesslink.com'},
 {k:'garmin',ic:'GA',n:'Garmin',d:'Passi, FC a riposo, sonno e fasi, HRV, Body Battery, stress, allenamenti, bilancia Index. Funziona su iPhone e Android, anche dal browser',api:1,portal:'developer.garmin.com (programma Garmin Connect Developer)'},
 /* Orologi senza collegamento diretto gratuito: passano dall'app Salute del telefono (scheda Salute). */
 {k:'applewatch',ic:'AW',n:'Apple Watch',via:'phone',d:'Passi, FC, HRV, sonno, allenamenti',and:'Apple Watch funziona solo con iPhone.',ios:'Apple Watch scrive tutto in Apple Salute. Per leggerlo serve l\'app Meridian per iPhone, che arriva con la pubblicazione sull\'App Store: fino ad allora i dati Apple Watch non si possono collegare in automatico.'},
 {k:'samsung',ic:'SG',n:'Samsung Galaxy Watch',via:'phone',d:'Passi, FC, sonno, allenamenti, composizione corporea',and:'Samsung Health scrive in Health Connect: un tocco su Collega, consenti i dati e da lì entrano da soli.',ios:'Samsung Galaxy Watch funziona solo con telefoni Android.'},
 {k:'zepp',ic:'AM',n:'Amazfit / Zepp e Xiaomi',via:'phone',d:'Passi, FC, sonno, allenamenti, peso',and:'Nell\'app Zepp (o Mi Fitness) attiva una volta Health Connect tra le app collegate del profilo, poi tocca Collega qui.',ios:'Zepp e Mi Fitness scrivono in Apple Salute: il collegamento automatico arriva con l\'app Meridian per iPhone.'},
 {k:'huawei',ic:'HW',n:'Huawei Watch',via:'phone',d:'Passi, FC, sonno',and:'Huawei Salute scrive in Health Connect solo su alcuni telefoni: se nell\'app Huawei Salute trovi Health Connect tra le app collegate, attivalo e poi tocca Collega qui.',ios:'Huawei Salute scrive in Apple Salute: il collegamento automatico arriva con l\'app Meridian per iPhone.'},
 {k:'coros',ic:'CO',n:'Coros',via:'phone',partner:1,d:'Allenamenti, FC, sonno',and:'Se nell\'app Coros trovi Health Connect tra le app collegate, attivalo e poi tocca Collega qui: gli allenamenti entrano da soli.',ios:'Se l\'app Coros scrive in Apple Salute, il collegamento automatico arriva con l\'app Meridian per iPhone.',part:'Il collegamento diretto con Coros (senza passare dal telefono) richiede l\'approvazione di Coros come partner: richiesta in corso.'},
 {k:'suunto',ic:'SU',n:'Suunto',via:'phone',partner:1,d:'Allenamenti, FC, sonno',and:'Se nell\'app Suunto trovi Health Connect tra i collegamenti, attivalo e poi tocca Collega qui: gli allenamenti entrano da soli.',ios:'Se l\'app Suunto scrive in Apple Salute, il collegamento automatico arriva con l\'app Meridian per iPhone.',part:'Il collegamento diretto con Suunto (senza passare dal telefono) richiede l\'approvazione di Suunto come partner: richiesta in corso.'},
 {k:'csv',ic:'CSV',n:'Qualsiasi bilancia impedenziometrica',d:'Starfit, FitDays, Renpho, Xiaomi e Zepp Life, Eufy, Tanita, Omron, Huawei, Garmin Index',note:'Dall\'app della bilancia esporta lo storico in CSV e caricalo qui: peso, grasso, muscolo, acqua e viscerale entrano nei Progressi e nell\'avatar.'}];
let LIVE=false,WS={};
/* Render immediato e a prova di errore: le schede esistono da subito, anche se app.js/S non sono
   ancora pronti o la rete non risponde. Nessun errore deve lasciare la pagina su "Controllo i collegamenti…". */
const dEl=id=>document.getElementById(id);
const dEsc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function paintStatic(err){try{const dd=dEl('dDemo');if(dd)dd.textContent='Collegamenti reali: i dati si aggiornano da soli ogni 15 minuti';const h=dEl('devs');if(h)h.innerHTML=staticCardsHtml(err)}catch(e){}}
const sOk=()=>{try{return typeof S!=='undefined'&&!!S&&typeof S==='object'}catch(e){return false}};
const ensureS=()=>{if(!sOk())return false;S.wd=S.wd||{};S.csv=Array.isArray(S.csv)?S.csv:[];S.man=Array.isArray(S.man)?S.man:[];if(!Array.isArray(S.pr))S.pr=[];return true};
window.__DEVICES_OK=true;
paintStatic();
ensureS();
const fmtMin=m=>m==null?'':`${Math.floor(m/60)} h ${String(Math.round(m%60)).padStart(2,'0')} min`;
const hmFmt=fmtMin;
const nf=(v,d=0)=>v==null?'':Number(v).toLocaleString('it-IT',{maximumFractionDigits:d,minimumFractionDigits:d});
/* fetch con timeout: nessuna chiamata di rete deve bloccare il rendering di Dispositivi/Dati salute */
async function fetchT(url,opts={},ms=8000){const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms);try{return await fetch(url,{...opts,signal:ac.signal})}finally{clearTimeout(t)}}
/* PURE-START */
/* Normalizzazione robusta: status della funzione wearables (forma repo e forma produzione), righe wearable_daily/health_days -> modello giorno HDAYS */
function buildHyp(p,step,t0){const st=step||5,mp={'1':'d','2':'l','3':'r','4':'a'},sg=[];String(p||'').split('').forEach((c,i)=>{const cd=mp[c]||'l',l=sg[sg.length-1];if(l&&l[2]===cd)l[1]+=st;else sg.push([i*st,st,cd])});return sg.length?{t0:t0||null,s:sg}:null}
function hhmm(v){if(v==null)return null;const s=String(v);const m=s.match(/(\d{1,2}):(\d{2})/);if(m)return m[1].padStart(2,'0')+':'+m[2];const n=+v;if(isFinite(n)&&n>=0&&n<1440)return String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.round(n%60)).padStart(2,'0');return null}
function normProvider(k){k=String(k||'').toLowerCase();if(k.includes('oura'))return 'oura';if(k.includes('fitbit'))return 'fitbit';if(k.includes('whoop'))return 'whoop';if(k.includes('withings'))return 'withings';if(k.includes('polar'))return 'polar';if(k.includes('garmin'))return 'garmin';if(k.includes('health')||k.includes('phone')||k.includes('salute'))return 'phone';return null}
/* Estrazione numerica robusta: i dati reali possono annidare i valori (readiness:{score:93},
   heart:{restingHeartRate:50}, metrics:[{metric,value}]) o usare alias non canonici
   (restingHeartRate, hrRest, fcRiposo, score Oura). deepMap appiattisce per nome normalizzato. */
const nk=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function numOf(v){if(v==null||v==='')return null;if(typeof v==='object'){for(const k of ['score','value','avg','average','v','amount'])if(v[k]!=null)return numOf(v[k]);return null}const n=+String(v).replace(',','.');return isFinite(n)?n:null}
function deepMap(r){const m={};const walk=(o,d)=>{if(!o||typeof o!=='object'||d>3)return;
 if(Array.isArray(o)){o.forEach(x=>{if(x&&typeof x==='object'){const mk=x.metric||x.name||x.key||x.type;if(mk!=null&&x.value!=null){const k=nk(mk);if(m[k]==null)m[k]=numOf(x.value)}walk(x,d+1)}});return}
 Object.keys(o).forEach(k=>{if(k==='hyp'||k==='hypnogram'||k==='contributors')return;const v=o[k];const key=nk(k);if(m[key]==null){const n=numOf(v);if(n!=null)m[key]=n}if(v&&typeof v==='object')walk(v,d+1)})};walk(r,0);return m}
/* Veglia/efficienza coerenti tra Statistiche e anteprima: veglia dai segmenti wake dell'ipnogramma,
   altrimenti tempo a letto − sonno; efficienza = sonno/a letto quando manca o è 100 con veglia presente. */
function deriveSleep(o){if(!o)return o;const toMin=t=>{if(!t)return null;const m=String(t).match(/(\d{1,2}):(\d{2})/);return m?(+m[1])*60+(+m[2]):null};
 if(o.inBedMin==null){const a=toMin(o.bedStart),b=toMin(o.bedEnd);if(a!=null&&b!=null){let d=b-a;if(d<=0)d+=1440;if(d>0&&d<1440)o.inBedMin=d}}
 let hypAwake=null;if(o.hyp&&Array.isArray(o.hyp.s))hypAwake=o.hyp.s.filter(x=>x[2]==='a').reduce((a,x)=>a+(+x[1]||0),0);
 if(hypAwake!=null&&hypAwake>0&&(o.awakeMin==null||o.awakeMin===0))o.awakeMin=Math.round(hypAwake);
 if((o.awakeMin==null||o.awakeMin===0)&&o.inBedMin!=null&&o.sleepMin!=null&&o.inBedMin>o.sleepMin)o.awakeMin=Math.round(o.inBedMin-o.sleepMin);
 if(o.inBedMin!=null&&o.sleepMin!=null&&o.inBedMin>0){const eff=Math.round(o.sleepMin/o.inBedMin*100);if(o.sleepEff==null||(o.sleepEff>=100&&o.inBedMin>o.sleepMin))o.sleepEff=eff}
 return o}
function dailyToDay(r){if(!r)return null;const src=(r.data&&typeof r.data==='object')?r.data:r;const day=String(r.day||src.day||r.date||src.date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
 const g=(...ks)=>{for(const k of ks){const v=src[k]!=null?src[k]:r[k];if(v!=null&&v!=='')return v}return null};
 const num=(...ks)=>{for(const k of ks){const n=numOf(src[k]!=null?src[k]:r[k]);if(n!=null)return n}return null};
 const o={day};
 const put=(k,v)=>{if(v!=null)o[k]=v};
 put('sleepMin',num('sleepMin','sleep_min','sleep_minutes','total_sleep_min'));put('inBedMin',num('inBedMin','in_bed_min','time_in_bed_min','timeInBed'));put('sleepScore',num('sleepScore','sleep_score'));
 put('remMin',num('remMin','rem_min','rem'));put('deepMin',num('deepMin','deep_min','deep'));put('lightMin',num('lightMin','light_min','light'));put('awakeMin',num('awakeMin','awake_min','awake'));
 put('sleepEff',num('sleepEff','sleep_eff','efficiency','sleep_efficiency'));put('latencyMin',num('latencyMin','latency_min','latency'));
 put('readiness',num('readiness','readiness_score','readinessScore','readyScore','ready_score','readiness_value','recoveryScore'));put('recovery',num('recovery','recovery_score','recoveryScore'));
 put('hrv',num('hrv','hrv_ms','average_hrv','hrv_rmssd','rmssd'));put('rhr',num('rhr','restingHr','resting_hr','resting_heart_rate','restingHeartRate','hrRest','fcRiposo','resting_hr_bpm','lowest_heart_rate','lowest_hr','heart_rate_resting'));
 put('sleepHrLow',num('sleepHrLow','sleep_hr_low'));put('sleepHrAvg',num('sleepHrAvg','sleep_hr_avg','average_heart_rate'));
 put('hrAvg',num('hrAvg','hr_avg'));put('hrMin',num('hrMin','hr_min'));put('hrMax',num('hrMax','hr_max'));
 put('spo2',num('spo2','spo2_avg','spo2_percentage'));put('resp',num('resp','respRate','respiratory_rate','average_breath','resp_rate'));
 put('skinTemp',num('skinTemp','tempDev','temp_dev','temperature_deviation','skin_temp'));put('bodyTemp',num('bodyTemp','body_temp'));
 put('steps',num('steps'));put('floors',num('floors','floors_climbed'));put('activeMin',num('activeMin','active_min'));const _prov=String(r.provider||src.provider||'').toLowerCase();put('activeKcal',num('activeKcal','active_kcal','active_calories') ?? (['garmin','polar'].includes(_prov)?num('calories'):null));put('totalKcal',num('totalKcal','total_kcal','total_calories') ?? (['oura','whoop','fitbit','google'].includes(_prov)?num('calories'):null));if(o.totalKcal!=null&&o.activeKcal!=null&&o.totalKcal<o.activeKcal)o.totalKcal=null;if(_prov)o.srcProvider=_prov;
 put('distKm',num('distKm','dist_km','distance_km'));put('moveMin',num('moveMin','move_min','movement_min','movement','movimento','movement_minutes','sleep_movement_min'));put('strain',num('strain'));put('stressMin',num('stressMin','stress_min'));put('recoveryMin',num('recoveryMin','recovery_min'));
 put('weight',num('weight','weight_kg'));put('fat',num('fat','fatPct','body_fat','fat_pct'));put('lean',num('lean','leanKg','lean_kg'));put('muscle',num('muscle','muscleKg','muscle_kg'));put('water',num('water','waterPct'));put('visceral',num('visceral'));put('bone',num('bone','boneKg'));put('bmr',num('bmr'));put('vo2max',num('vo2max'));
 const bs=hhmm(g('bedStart','bed_start','bedtime_start','sleep_start','start_time'));if(bs)o.bedStart=bs;
 const be=hhmm(g('bedEnd','bed_end','bedtime_end','sleep_end','end_time'));if(be)o.bedEnd=be;
 const wk=g('workouts','workout');if(wk!=null)o.workouts=typeof wk==='string'?wk:(Array.isArray(wk)?wk.map(w=>typeof w==='string'?w:((w.activity||w.name||w.sport||'Allenamento')+((w.minutes||w.min||w.duration_min)?' '+(w.minutes||w.min||w.duration_min)+' min':'')+((w.kcal||w.calories)?' · '+(w.kcal||w.calories)+' kcal':''))).join('; '):String(wk));
 put('exMin',num('exMin','ex_min','workout_min'));put('exKcal',num('exKcal','ex_kcal','workout_kcal'));
 const hyp=g('hyp','hypnogram','sleep_phases','phases');
 if(hyp&&typeof hyp==='object'&&Array.isArray(hyp.s)&&hyp.s.length)o.hyp=hyp;
 else{const p30=g('sleep_phase_30_sec','sleepPhase30Sec');const p5=g('sleep_phase_5_min','sleepPhase5Min','phase_5_min');const step=num('sleep_phase_step','phase_step');
  if(p30)o.hyp=buildHyp(p30,step||0.5,g('bedtime_start','bed_start','sleep_start')||(o.bedStart?day+'T'+o.bedStart+':00':null));
  else if(p5)o.hyp=buildHyp(p5,step||5,g('bedtime_start','bed_start','sleep_start')||(o.bedStart?day+'T'+o.bedStart+':00':null));}
 /* fallback profondo: chiavi annidate o alias non elencati sopra (dati reali health_days/wearable_daily) */
 const dm=deepMap(r);const fb=(key,...names)=>{if(o[key]==null){for(const n of names)if(dm[n]!=null){o[key]=dm[n];break}}};
 fb('readiness','readiness','readinessscore','readyscore','readinessvalue','recoveryscore');
 fb('rhr','rhr','restinghr','restingheartrate','hrrest','fcriposo','restinghrbpm','lowestheartrate','lowesthr','heartrateresting','restingbpm','hrresting','bpmriposo');
 fb('hrv','hrv','hrvms','averagehrv','hrvrmssd','rmssd');
 fb('resp','resp','resprate','respiratoryrate','averagebreath','breathingrate','respirations');
 fb('skinTemp','skintemp','tempdev','temperaturedeviation','tempdeviation','skintemperature');
 fb('spo2','spo2','spo2avg','spo2percentage','oxygensaturation','bloodoxygen');
 if(dm.score!=null){const c=src.contributors||r.contributors;const ck=c&&typeof c==='object'?Object.keys(c).map(nk):[];
  const isSleepScore=ck.some(k=>['deepsleep','remsleep','totalsleep','efficiency','latency','timing','restfulness'].includes(k));
  const isReadyScore=ck.some(k=>['hrvbalance','restingheartrate','bodytemperature','previousdayactivity','previousnightsleep','activitybalance','sleepbalance','recoveryindex'].includes(k));
  if(isSleepScore&&o.sleepScore==null)o.sleepScore=dm.score;
  else if(o.readiness==null&&(isReadyScore||o.sleepScore==null))o.readiness=dm.score;}
 deriveSleep(o);
 const prov=normProvider(g('provider','source','_src','src'))||(g('fromOura')?'oura':null);
 return {day:day,provider:prov||'oura',guess:!prov&&normProvider(src.srcProvider)!=='oura',data:o,updated_at:r.updated_at||src.updated_at||null}}
function mergeDayLists(lists){const by={};lists.forEach(L=>(L||[]).forEach(d=>{if(!d||!d.day)return;const o=by[d.day]=by[d.day]||{day:d.day};Object.keys(d).forEach(k=>{if(k!=='day'&&d[k]!=null)o[k]=d[k]})}));
 return Object.values(by).sort((a,b)=>a.day<b.day?-1:1)}
function normalizeStatus(st){const out={};if(!st||typeof st!=='object')return out;
 const one=(k,x)=>{if(!x||typeof x!=='object')return;const key=normProvider(x.provider||x.name||k)||k;if(!key)return;
  const conn=x.connection||x.conn||null;
  const connStatus=conn&&conn.status?String(conn.status):null;
  const connected=x.connected===true||x.is_connected===true||connStatus==='connected'||x.status==='connected';
  const configured=x.configured===true||x.oauth===true||x.oauth_configured===true||connected||!!conn;
  const last=(conn&&(conn.last_sync_at||conn.lastSyncAt||conn.last_sync))||x.last_sync_at||x.lastSyncAt||x.last_sync||x.synced_at||null;
  const err=(conn&&(conn.last_error||conn.error))||x.last_error||x.error||'';
  let connection=null;
  if(connected)connection={status:'connected',last_sync_at:last,last_error:''};
  else if(connStatus&&connStatus!=='disconnected'&&connStatus!=='revoked')connection={status:'error',last_sync_at:last,last_error:String(err||'autorizzazione scaduta')};
  else if(!conn&&err)connection={status:'error',last_sync_at:last,last_error:String(err)};
  out[key]={configured:configured,connection:connection}};
 if(Array.isArray(st))st.forEach(x=>one(x&&x.provider,x));
 else if(Array.isArray(st.providers))st.providers.forEach(x=>one(x&&x.provider,x));
 else if(st.providers&&typeof st.providers==='object')Object.keys(st.providers).forEach(k=>one(k,st.providers[k]));
 else if(Array.isArray(st.connections))st.connections.forEach(x=>one(x&&x.provider,x));
 else Object.keys(st).forEach(k=>{if(st[k]&&typeof st[k]==='object')one(k,st[k])});
 return out}
function wearReturnParse(search){const q={};String(search||'').replace(/^\?/,'').split('&').forEach(kv=>{const i=kv.indexOf('=');if(i>0)q[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1))});if(!q.wear)return null;return{w:q.wear,p:q.provider||'',ok:q.wear==='ok'||q.wear==='connected'}}
function syncDaysOf(j){if(!j||typeof j!=='object')return null;if(j.synced_days!=null)return +j.synced_days;if(j.days!=null)return +j.days;if(j.count!=null)return +j.count;if(Array.isArray(j.rows))return j.rows.length;return null}
function staticCardsHtml(err){const chips='<div class="devChips" style="grid-column:1/-1">'+DV.map(d=>`<button class="btn ghost" type="button" data-goto="dev-${d.k}">${dEsc(d.n.split(' (')[0])}</button>`).join('')+'</div>';
 const cards=DV.map(d=>`<div class="c s6" id="dev-${d.k}"><div class="dev"><div class="ic">${d.ic}</div><div class="grow"><b>${dEsc(d.n)}</b><div class="src">${dEsc(d.d)}</div></div></div><p class="note">${err?'Caricamento interrotto: tocca Ricarica.':'Carico i collegamenti…'}</p></div>`).join('');
 return chips+cards+(err?`<p class="note" style="grid-column:1/-1">Qualcosa non si è caricato (${dEsc(String(err.message||err))}). <button class="btn" type="button" onclick="location.reload()">Ricarica</button></p>`:'')}
const METKEY={readinessscore:'readiness',readyscore:'readiness',readinessvalue:'readiness',recoveryscore:'recovery',restinghr:'rhr',restingheartrate:'rhr',hrrest:'rhr',fcriposo:'rhr',lowestheartrate:'rhr',hrvms:'hrv',averagehrv:'hrv',rmssd:'hrv',resprate:'resp',respiratoryrate:'resp',averagebreath:'resp',tempdev:'skinTemp',temperaturedeviation:'skinTemp',sleepmin:'sleepMin',remmin:'remMin',deepmin:'deepMin',lightmin:'lightMin',awakemin:'awakeMin',inbedmin:'inBedMin',sleepscore:'sleepScore',sleepeff:'sleepEff',efficiency:'sleepEff',sleephrlow:'sleepHrLow',sleephravg:'sleepHrAvg',hravg:'hrAvg',hrmin:'hrMin',hrmax:'hrMax',activekcal:'activeKcal',totalkcal:'totalKcal',activemin:'activeMin',distkm:'distKm',stressmin:'stressMin',recoverymin:'recoveryMin',exmin:'exMin',exkcal:'exKcal',bodytemp:'bodyTemp',latencymin:'latencyMin',movement:'moveMin',movementmin:'moveMin',movimento:'moveMin',movemin:'moveMin'};
function metricsToDays(rows){const by={};rows.forEach(r=>{const o=by[r.day]=by[r.day]||{day:r.day,_wk:[]};
 if(r.metric==='workout'){o._wk.push(r)}else if(r.metric==='hyp5'&&r.raw&&r.raw.p){o._hyp=r.raw}else if(r.metric==='bedStartMin'){o.bedStart=String(Math.floor(r.value/60)).padStart(2,'0')+':'+String(r.value%60).padStart(2,'0')}
 else if(r.metric==='bedEndMin'){o.bedEnd=String(Math.floor(r.value/60)).padStart(2,'0')+':'+String(r.value%60).padStart(2,'0')}
 else if(r.value!=null)o[METKEY[nk(r.metric)]||r.metric]=+r.value});
 return Object.values(by).sort((a,b)=>a.day<b.day?-1:1).map(o=>{if(o._wk.length){o.exMin=o._wk.reduce((a,r)=>a+(+r.value||0),0)||undefined;o.exKcal=o._wk.reduce((a,r)=>a+((r.raw&&r.raw.kcal)||0),0)||undefined;o.workouts=o._wk.map(r=>((r.raw&&r.raw.activity)||'Allenamento')+(r.value?' '+r.value+' min':'')+(r.raw&&r.raw.kcal?' · '+r.raw.kcal+' kcal':'')).join('; ')}if(o._hyp){o.hyp=buildHyp(o._hyp.p,o._hyp.step||5,o._hyp.t0||(o.bedStart?o.day+'T'+o.bedStart+':00':o.day+'T00:00:00'));delete o._hyp}delete o._wk;return o})}
/* Fusione multi-sorgente per le viste coach (Statistiche pro, anteprima cliente):
   health_days grezzo (chiavi originali conservate) + normalizzazione alias (readiness_score->readiness,
   restingHr->rhr, respRate->resp, tempDev->skinTemp), poi wearable_metrics, poi wearable_daily
   (sorgente server più fresca: vince per chiave). Ritorna mappa giorno -> dati canonici. */
function mergeHealthRows(hdRows,dailyRows,metRows){const H={};
 const putDay=(day,obj)=>{if(!day||!obj)return;const o=H[day]=H[day]||{day};Object.keys(obj).forEach(k=>{if(k!=='day'&&obj[k]!=null)o[k]=obj[k]})};
 (hdRows||[]).forEach(r=>{if(!r)return;const day=String(r.day||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return;putDay(day,(r.data&&typeof r.data==='object')?r.data:{});const m=dailyToDay(r);if(m)putDay(day,m.data)});
 if(metRows&&metRows.length)metricsToDays(metRows).forEach(d=>putDay(d.day,d));
 (dailyRows||[]).forEach(r=>{const m=dailyToDay(r);if(m)putDay(m.day,m.data)});
 /* i valori grezzi non numerici (oggetti annidati) non devono oscurare quelli normalizzati:
    readiness/rhr oggetti vengono risolti qui se la normalizzazione non li ha già prodotti */
 Object.values(H).forEach(o=>{['readiness','rhr','hrv','resp','skinTemp','spo2'].forEach(k=>{if(o[k]!=null&&typeof o[k]==='object'){const n=numOf(o[k]);if(n!=null)o[k]=n;else delete o[k]}});deriveSleep(o)});
 return H}
/* PURE-END */
/* r356 (Mirko 28/12, Pixel): le righe di health_days senza fonte erano prese per dati Oura e, finendo dopo il telefono, coprivano i passi
   nuovi con quelli vecchi. Ora la copia del server di chi non ha un Oura sta in S.wd.srv, sempre PRIMA degli altri: riempie i buchi e basta. */
const ouraDay=d=>!!d&&(d.fromOura||d.readiness!=null||/oura/i.test(String(d.srcProvider||'')));
function srvFirst(wd){if(!wd||!wd.srv||Object.keys(wd)[0]==='srv')return wd;const o={srv:wd.srv};Object.keys(wd).forEach(k=>{if(k!=='srv')o[k]=wd[k]});return o}
function splitSrv(wd,hasOura){if(!wd)return wd;if(!hasOura&&(wd.oura||[]).length&&!wd.oura.some(ouraDay)){if(!(wd.srv||[]).length)wd.srv=wd.oura;delete wd.oura}return srvFirst(wd)}
/* app fino alla build 22: il primo dei 60 giorni letti parte dall'ora attuale, quindi passi e calorie di quel giorno sono a metà */
const CUMK=['steps','stepsSrc','distKm','activeKcal','totalKcal','floors','elevM','exMin','exKcal','workouts','hydrL','kcalIn','protIn','carbIn','fatIn'];
function cutHalfDay(days,build,now){if(!(build<23)||!Array.isArray(days))return days;const t=new Date((now||Date.now())-60*864e5),c=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
 return days.map(d=>{if(!d||d.day>c)return d;const o=Object.assign({},d);CUMK.forEach(k=>delete o[k]);return o})}
const STEPAPP={'com.fitbit.fitbitmobile':'Google Health (Fitbit)','com.google.android.apps.fitness':'Google Fit','com.google.android.apps.healthdata':'Health Connect','com.sec.android.app.shealth':'Samsung Health','com.huami.watch.hmwatchmanager':'Zepp','com.xiaomi.wearable':'Mi Fitness','com.mi.health':'Mi Fitness','com.garmin.android.apps.connectmobile':'Garmin Connect','com.ouraring.oura':'Oura','com.withings.wiscale2':'Withings','com.whoop.android':'Whoop',android:'Telefono'};
const stepSrcTxt=s=>s?String(s).split('|').map(x=>{const i=x.lastIndexOf(':'),k=x.slice(0,i),n=+x.slice(i+1);return n>0?(STEPAPP[k.toLowerCase()]||(/^android|\.gms$/.test(k)?'Telefono':k))+' '+n.toLocaleString('it-IT'):''}).filter(Boolean).join(' · '):null;
/* r367 (Mirko 30/12): i passi arrivavano ma battito e sonno no da due settimane. Vuol dire che l'orologio non scrive più in Health Connect / Salute
   e che i passi sono probabilmente quelli contati dal telefono: va detto, con cosa toccare. Torna l'ultimo giorno con dati dell'orologio, o null. */
function watchGap(days,today){const D=(days||[]).filter(d=>d&&/^\d{4}-\d{2}-\d{2}$/.test(d.day||'')&&d.day<=today).sort((a,b)=>a.day<b.day?-1:1),n=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
 const body=d=>['hrAvg','rhr','sleepMin','spo2','hrv'].some(k=>+d[k]>0),B=D.filter(body);if(B.length<3)return null;const last=B[B.length-1].day,g=n(last,today);if(g<4||g>60)return null;
 return D.filter(d=>d.day>last&&+d.steps>0).length>=3?{last,days:g}:null}
function gapHtml(days){const t=new Date(),g=watchGap(days,`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`);if(!g)return '';
 const and=/Android/i.test(navigator.userAgent||'')||(window.__NATIVE_APP||{}).os==='android',when=new Date(g.last+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'long'});
 return `<div class="wgap" role="status"><b>L'orologio non manda più i suoi dati</b><p>Battito e sonno sono fermi al ${when}. I passi continuano ad arrivare, ma con ogni probabilità sono quelli contati dal telefono: per questo possono essere meno di quelli che leggi sull'orologio.</p><ol>${(and?['Apri l\'app del tuo orologio e controlla che si sia sincronizzata.','Nelle sue impostazioni cerca «Health Connect» e consenti di scrivere passi, battito e sonno.','Se risulta già attivo, spegnilo e riaccendilo.','Torna qui e tocca «Aggiorna» nella scheda Salute.']:['Apri l\'app del tuo orologio e controlla che si sia sincronizzata.','In Salute tocca la tua foto, poi App, e controlla che l\'app dell\'orologio possa scrivere passi, battito e sonno.','Torna qui e aggiorna i dati.']).map(x=>`<li>${x}</li>`).join('')}</ol></div>`}
if(typeof window!=='undefined')window.HCDAYS={srvFirst,splitSrv,cutHalfDay,stepSrcTxt,watchGap};
if(typeof window!=='undefined')window.WEARDAYS={dailyToDay,mergeDayLists,metricsToDays,mergeHealthRows};
const COLS=[['sleepMin','Sonno',v=>fmtMin(v)],['inBedMin','A letto',v=>fmtMin(v)],['sleepScore','Punteggio sonno',v=>v],['readiness','Readiness',v=>v],['recovery','Recovery',v=>v+'%'],['hrv','HRV',v=>v+' ms'],['rhr','FC riposo',v=>v+' bpm'],['strain','Strain',v=>nf(v,1)],['steps','Passi',v=>nf(v)],['spo2','SpO2',v=>nf(v,1)+' %'],['activeMin','Minuti attivi',v=>v],['weight','Peso',v=>nf(v,1)+' kg'],['fat','Grasso',v=>nf(v,1)+' %'],['muscle','Muscolo',v=>nf(v,1)+' kg'],['water','Acqua',v=>nf(v,1)+(v>30&&v<80?' %':' kg')],['visceral','Viscerale',v=>nf(v)]];
const fx=(v,d=0,u='')=>v==null?null:nf(v,d)+u,pc=(a,b)=>a&&b?' · '+Math.round(a/b*100)+'%':'';
const DET=[['Sonno',d=>[['Sonno effettivo',d.sleepMin!=null&&fmtMin(d.sleepMin)],['Tempo a letto',d.inBedMin!=null&&fmtMin(d.inBedMin)],['Orari',d.bedStart&&d.bedStart+' → '+d.bedEnd],['Veglia',d.awakeMin!=null&&d.awakeMin+' min'],['REM',d.remMin!=null&&fmtMin(d.remMin)+pc(d.remMin,d.sleepMin)],['Leggero',d.lightMin!=null&&fmtMin(d.lightMin)+pc(d.lightMin,d.sleepMin)],['Profondo',d.deepMin!=null&&fmtMin(d.deepMin)+pc(d.deepMin,d.sleepMin)],['Efficienza',fx(d.sleepEff,0,' %')],['FC minima notte',fx(d.sleepHrLow,0,' bpm')],['FC media notte',fx(d.sleepHrAvg,0,' bpm')]]],
 ['Cuore e parametri vitali',d=>[['HRV',fx(d.hrv,0,' ms')],['FC a riposo',fx(d.rhr,0,' bpm')],['FC media / min / max',d.hrAvg!=null&&`${nf(d.hrAvg)} / ${nf(d.hrMin)} / ${nf(d.hrMax)} bpm`],['Ossigeno (SpO2)',fx(d.spo2,1,' %')],['Respirazione',fx(d.resp,1,' atti/min')],['Temperatura cutanea',d.skinTemp!=null&&(d.skinTemp>=0?'+':'−')+nf(Math.abs(d.skinTemp),2)+' °C vs media'],['Temperatura corporea',fx(d.bodyTemp,1,' °C')],['VO2max',fx(d.vo2max,1,' ml/kg/min')],['Pressione',d.bpSys!=null&&`${nf(d.bpSys)}/${nf(d.bpDia)} mmHg`],['Glicemia',fx(d.glucose,0,' mg/dl')]]],
 ['Attività',d=>[['Passi',fx(d.steps)],['Passi per app',stepSrcTxt(d.stepsSrc)],['Distanza',fx(d.distKm,2,' km')],['Calorie attive',fx(d.activeKcal,0,' kcal')],['Calorie totali',fx(d.totalKcal,0,' kcal')],['Piani saliti',fx(d.floors)],['Dislivello',fx(d.elevM,0,' m')],['Allenamenti',d.workouts],['Minuti di allenamento',fx(d.exMin,0,' min')],['Calorie allenamento',fx(d.exKcal,0,' kcal')]]],
 ['Corpo e alimentazione',d=>[['Peso',fx(d.weight,1,' kg')],['Grasso',fx(d.fat,1,' %')],['Massa magra',fx(d.lean,1,' kg')],['Acqua',fx(d.water,1,' kg')],['Massa ossea',fx(d.bone,1,' kg')],['Altezza',fx(d.height,0,' cm')],['Metabolismo basale',fx(d.bmr,0,' kcal')],['Acqua bevuta',fx(d.hydrL,2,' L')],['Calorie mangiate',fx(d.kcalIn,0,' kcal')],['Proteine / carbo / grassi',d.protIn!=null&&`${nf(d.protIn)} / ${nf(d.carbIn)} / ${nf(d.fatIn)} g`]]]];
function dayDet(d,pfx){if(!d)return '';const st=d.hyp&&window.HYPSVG?window.HYPSVG(d.hyp,{czKey:(pfx||'dev:')+'hyp:'+d.day}):d.sleepMin&&(d.remMin||d.deepMin||d.lightMin)?`<div class="hbar" title="Fasi del sonno">${[['awakeMin','#f3e9e2','Veglia'],['remMin',rc('#9fd4ff'),'REM'],['lightMin',rc('#3d9be9'),'Leggero'],['deepMin',rc('#1d4f86'),'Profondo']].filter(x=>d[x[0]]).map(x=>`<i style="flex:${d[x[0]]};background:${x[1]}" title="${x[2]} ${d[x[0]]} min"></i>`).join('')}</div><div class="hleg">${[['#f3e9e2','Veglia'],[rc('#9fd4ff'),'REM'],[rc('#3d9be9'),'Leggero'],[rc('#1d4f86'),'Profondo']].map(x=>`<span><i style="background:${x[0]}"></i>${x[1]}</span>`).join('')}</div>`:'';
 return `<div class="hdet"><b>${esc(new Date(d.day+'T12:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'}))}</b>${st}${DET.map(([h,f])=>{const r=f(d).filter(x=>x[1]);return r.length?`<h4>${h}</h4><div class="hgrid">${r.map(x=>`<div><small>${x[0]}</small><span>${esc(x[1])}</span></div>`).join('')}</div>`:''}).join('')}</div>`}
let hSel=null;
function tbl(days,n=14,compact){const ds=days.slice(-n).reverse(),cs=COLS.filter(c=>ds.some(d=>d[c[0]]!=null));if(!ds.length)return '<p class="note">Nessun dato negli ultimi 30 giorni. Apri l\'app del dispositivo per sincronizzare, poi Aggiorna.</p>';
 const rich=ds.some(d=>d.inBedMin!=null||d.hrAvg!=null||d.activeKcal!=null),sel=rich?(ds.find(d=>d.day===hSel)||ds.find(d=>d.sleepMin)||ds[0]):null;
 const inner=`<div class="scroll"><table class="dt${rich?' hsel':''}"><tr><th>Giorno</th>${cs.map(c=>`<th class="n">${c[1]}</th>`).join('')}</tr>${ds.map(d=>`<tr${rich?` data-hd="${d.day}" class="${sel&&sel.day===d.day?'on':''}"`:''}><td>${esc(new Date(d.day+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'}))}</td>${cs.map(c=>`<td class="n">${d[c[0]]==null?'':esc(c[2](d[c[0]]))}</td>`).join('')}</tr>`).join('')}</table></div>${rich?'<p class="note" style="margin:6px 0 0">Tocca un giorno per vedere tutti i dettagli.</p>'+dayDet(sel):''}`;return compact?`<details class="devData"><summary>Vedi dati ultimi ${n} giorni</summary>${inner}</details>`:inner}
/* Collegamenti server-side (Edge Function wearables): token cifrati sul server, sync automatica ogni 15 minuti.
   Senza accesso (anteprima) resta il vecchio flusso a cookie di /api/wear. */
const WEARFN='https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables';
let WEAR={on:false,prov:{},busy:{}};
async function wearToken(D,force){const sb=D.sb;let s=null;try{const{data}=await sb.auth.getSession();s=data&&data.session}catch(e){}
 const exp=s&&s.expires_at?s.expires_at*1000:0;
 if(force||!s||!s.access_token||exp<Date.now()+30000){try{const r=await sb.auth.refreshSession();if(r&&r.data&&r.data.session)s=r.data.session}catch(e){}}
 return s&&s.access_token?s.access_token:null}
async function wearCall(action,extra={}){const D=window.DC;if(!D||!D.sb)throw new Error('accesso richiesto');
 let tok=await wearToken(D,false);if(!tok)throw new Error('accesso richiesto');
 const doCall=t=>fetchT(WEARFN,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+t,apikey:D.sb.supabaseKey||''},body:JSON.stringify({action,...extra})},12000);
 let r=await doCall(tok);
 if(r.status===401){tok=await wearToken(D,true);if(tok)r=await doCall(tok)}
 const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||('errore '+r.status));e.code=j.code||null;e.activation=j.activation||null;throw e}return j}
async function sbRows(q){try{const r=await Promise.race([q,new Promise(res=>setTimeout(()=>res({data:[],error:{message:'timeout'}}),12000))]);return r&&!r.error?(r.data||[]):[]}catch(e){return []}}
async function loadDaily(D,from){/* wearable_daily: colonna proprietario di produzione patient_id (scritta dalla Edge Function).
   AK perf: le tre varianti partono IN PARALLELO (un solo giro di rete) e niente scansione senza filtro. */
 /* AS: la colonna proprietario di produzione è solo patient_id. Le varianti user_id/client_id
    generavano errori 42703 a ogni caricamento (log Postgres) e tre query invece di una. */
 return sbRows(D.sb.from('wearable_daily').select('*').eq('patient_id',D.me.id).gte('day',from).order('day',{ascending:true}).limit(500))}
let wearLoading=false,wearLoaded=false,wearState='loading',wearLoadT0=0,wearFirstT0=0,wearPolling=false; /* AY r44: tetto ASSOLUTO allo stato «Carico…» in Dati salute */
/* Mai "Carico i collegamenti…" all'infinito. AY r44: il tetto è assoluto dal PRIMO
   tentativo del ciclo (wearFirstT0): le chiamate ripetute di loadWearSoon/loadWear
   (dc-auth multipli al login, hashchange, visibilitychange) non lo riavviano più,
   perché prima ogni riavvio rimetteva a zero sia wearLoadT0 sia il timer e con un
   backend lento lo stato «Carico…» si rinnovava per minuti. Al tetto (~6 s) le schede
   passano in stato "non verificato" con pulsante Ricarica e Dati salute mostra subito
   lo stato vuoto (o i dati già arrivati). */
function armWearTimeout(){if(wearState==='ok')return;if(wearState==='loading'&&!wearFirstT0)wearFirstT0=Date.now();if(armWearTimeout.t)return;const wait=Math.max(0,(wearFirstT0||Date.now())+6000-Date.now());armWearTimeout.t=setTimeout(()=>{armWearTimeout.t=null;if(wearState==='loading'){wearState='error';wearFirstT0=0;try{devs()}catch(e){console.error('[devices]',e)}try{renderHealth()}catch(e){}}},wait)}
function wearResolved(){wearFirstT0=0;if(armWearTimeout.t){clearTimeout(armWearTimeout.t);armWearTimeout.t=null}}
async function loadWear(){const D=window.DC;if(!D||!D.sb||!D.me||wearLoading){try{devs()}catch(e){}return}
 wearLoading=true;wearLoadT0=Date.now();armWearTimeout();
 try{
  const from=new Date(Date.now()-90*864e5).toISOString().slice(0,10);
  /* lo stato si applica e ridisegna appena arriva, senza aspettare le query dati */
  const stP=wearCall('status').then(v=>{WEAR.on=true;WEAR.prov=normalizeStatus(v);wearState='ok';wearLoaded=true;wearResolved();try{devs()}catch(e){console.error('[devices]',e)}try{renderHealth()}catch(e){}return v},e=>{wearState='error';wearResolved();try{devs()}catch(x){}try{renderHealth()}catch(x){}throw e}); /* AY r44: alla risoluzione dello stato la home Dati salute si ridisegna subito, senza aspettare le query dati */
  const [stR,metP,dailyP,hdP]=await Promise.allSettled([
   stP,
   sbRows(D.sb.from('wearable_metrics').select('provider,metric,value,day,ts,raw').eq('user_id',D.me.id).gte('day',from).order('day',{ascending:true}).limit(5000)),
   loadDaily(D,from),
   sbRows(D.sb.from('health_days').select('day,data,updated_at').eq('client_id',D.me.id).gte('day',from).order('day',{ascending:true}).limit(500))
  ]);
  const byProv={};
  const addDays=(prov,days)=>{if(!days||!days.length)return;byProv[prov]=mergeDayLists([byProv[prov]||[],days])};
  if(metP.status==='fulfilled'&&metP.value.length){const byP={};metP.value.forEach(r=>(byP[r.provider]=byP[r.provider]||[]).push(r));Object.keys(byP).forEach(k=>addDays(normProvider(k)||k,metricsToDays(byP[k])))}
  let lastDailySync=null,hasOura=false;
  if(dailyP.status==='fulfilled'){const byP={};dailyP.value.forEach(r=>{const m=dailyToDay(r);if(!m)return;(byP[m.provider]=byP[m.provider]||[]).push(m.data);if(m.updated_at&&(!lastDailySync||m.updated_at>lastDailySync))lastDailySync=m.updated_at});Object.keys(byP).forEach(k=>addDays(k,byP[k]))}
  if(hdP.status==='fulfilled'){const byP={};const L=hdP.value.map(r=>[r,dailyToDay(r)]).filter(x=>x[1]);const wo=WEAR.prov.oura;hasOura=!!((byProv.oura||[]).length||(wo&&wo.connection)||(WS.oura&&WS.oura.connected)||L.some(([r,m])=>ouraDay(m.data)||ouraDay(r.data)));L.forEach(([r,m])=>{const pk=m.guess&&!hasOura?'srv':m.provider;if(r.data)['stepsSrc','weightAt','weightSrc'].forEach(x=>{if(r.data[x])m.data[x]=r.data[x]});(byP[pk]=byP[pk]||[]).push(m.data);if(r.updated_at&&(!lastDailySync||r.updated_at>lastDailySync))lastDailySync=r.updated_at});Object.keys(byP).forEach(k=>addDays(k,byP[k]))}
  try{
   if(ensureS()){const hadPhone=S.hcOn&&(S.wd.phone||[]).length?S.wd.phone:null;Object.keys(byProv).forEach(k=>{S.wd[k]=k==='phone'&&hadPhone?mergeDayLists([byProv[k],hadPhone]):byProv[k]});if(hdP.status==='fulfilled'&&hdP.value.length)S.wd=splitSrv(S.wd,hasOura)}
   /* se lo status non è leggibile, lo stato di collegamento si ricava dai dati reali presenti */
   Object.keys(byProv).forEach(k=>{if(k!=='srv'&&byProv[k].length){WEAR.prov[k]=WEAR.prov[k]||{configured:true,connection:null};WEAR.prov[k].hasData=true;WEAR.prov[k].lastDataSync=lastDailySync}}); /* dati storici != collegamento OAuth attivo: lo stato Collegato viene solo dalla funzione status */
   if(Object.keys(byProv).length){WEAR.on=true;if(wearState!=='ok')wearState='ok';wearLoaded=true;wearResolved()}
   if(ensureS())save();
  }catch(e){console.error('[devices] dati',e)}
 }catch(e){console.error('[devices]',e);if(wearState==='loading'){wearState='error';wearResolved()}}
 finally{wearLoading=false;try{applyLive()}catch(e){console.error('[devices]',e)}try{devs()}catch(e){console.error('[devices]',e)}try{renderHealth()}catch(e){}}} /* AY r44: renderHealth esplicito a fine caricamento (applyLive può uscire prima se lo stato app non è pronto) */
function loadWearSoon(){armWearTimeout();if(wearPolling)return;wearPolling=true;let n=0;const t=()=>{const D=window.DC;if(D&&D.sb&&D.me){wearPolling=false;loadWear();return}if(++n<150)setTimeout(t,400);else{wearPolling=false;if(wearState==='loading'){wearState='error';wearResolved();try{devs()}catch(e){}try{renderHealth()}catch(e){}}}};t()} /* AY r44: un solo ciclo di attesa DC alla volta: i dc-auth multipli al login non moltiplicano più i poll né riavviano il tetto */
addEventListener('dc-auth',()=>loadWearSoon());
/* r362 (Starfit): perf.js risponde con l'ultima copia e aggiorna in sottofondo: se in health_days è arrivato qualcosa di nuovo per me, si rilegge subito, non alla prossima apertura */
let hdRv=null;addEventListener('dc-rest-revalidated',e=>{const d=e.detail||{},me=window.DC&&DC.me&&DC.me.id;if(d.table!=='health_days'||!me||!String(d.url).includes(me)||!/updated_at/.test(d.url))return;clearTimeout(hdRv);const go=()=>{if(wearLoading){hdRv=setTimeout(go,1000);return}loadWear()};hdRv=setTimeout(go,200)});
addEventListener('hashchange',()=>{if(location.hash==='#dispositivi'||location.hash==='#oggi')loadWearSoon()});
try{document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!wearLoaded)loadWearSoon()})}catch(e){}
const fmtSync=t=>t?new Date(t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'mai';
/* Ogni scheda ha sempre un pulsante Collega cliccabile: se il provider non è ancora configurato
   lato server, il tap spiega lo stato invece di restare morto. */
const wearName=d=>d.n.split(' (')[0];
function wearExplain(d){const n=wearName(d);
 if(d.partner)return {t:'Collegamento in attesa di approvazione partner',x:`${n} concede l'accesso ai dati solo alle app approvate nel suo programma partner (Garmin Health API). La richiesta è in corso: appena ${n} approva Meridian, qui comparirà il pulsante di collegamento diretto. Nel frattempo i dati ${n} arrivano già dal telefono: collega la scheda Salute qui sopra (Health Connect su Android, Apple Salute su iPhone) e attività, FC e sonno entrano da soli.`,alt:'phone'};
 if(d.k==='garmin')return {t:'Garmin si sta attivando',x:'Il collegamento diretto con Garmin Connect è in attivazione presso Garmin. Appena è pronto, questo pulsante apre Garmin Connect: accedi, tocchi Consenti e torni qui già collegato, su iPhone e su Android. Da lì ogni sincronizzazione dell\'orologio arriva da sola. Su Android puoi già far arrivare passi, sonno, FC e allenamenti Garmin dalla scheda Salute: nell\'app Garmin Connect attiva Health Connect (Impostazioni → App collegate) e poi tocca Collega su Salute.',alt:/Android/i.test(navigator.userAgent||'')?'phone':null};
 if(d.nat)return {t:'Si collega dall\'app sul telefono',x:`${n} vive sul telefono: il browser non può leggerlo direttamente. Apri Meridian sul telefono, vai in Dispositivi e tocca Collega su questa scheda: da quel momento ogni dispositivo che scrive in Salute entra da solo.`,alt:null};
 return {t:'Attivazione in corso',x:`Stiamo completando l'attivazione del collegamento diretto con ${n}: registrazione dell'app sul portale sviluppatore ${d.portal||''} e verifica finale. Non devi configurare niente: appena è pronto, questo pulsante aprirà ${n} per autorizzare con un tocco e i dati arriveranno da soli ogni 15 minuti. Nel frattempo, se ${n} scrive nell'app Salute del telefono, collega la scheda Salute qui sopra e i dati entrano già da lì.`,alt:'phone'}}
function wearInterest(k){try{return localStorage.getItem('wearInterest:'+k)==='1'}catch(e){return false}}
function explainHtml(d){const e=wearExplain(d);const int=wearInterest(d.k);
 return `<div id="exp-${d.k}" hidden><p class="note"><b>${esc(e.t)}.</b> ${esc(e.x)}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${e.alt?`<button class="btn ghost" type="button" data-goto="dev-${e.alt}">Vai alla scheda Salute</button>`:''}<button class="btn ghost" type="button" data-interest="${d.k}" ${int?'disabled':''}>${int?'Ti avviseremo appena è attivo ✓':'Avvisami quando è attivo'}</button></div></div>`}
/* Garmin senza collegamento diretto attivo, su Android: passa da Health Connect, dove Garmin Connect scrive già da solo (gratis, nessuna registrazione). */
function garminPhone(d){if(d.k!=='garmin'||!/Android/i.test(navigator.userAgent||''))return null;const N=window.__NATIVE_APP,APK='https://github.com/davidescagnoli5-creator/davide-coach-app/releases/download/android/DavideCoach.apk';
 const once='<p class="note"><b>Una volta sola</b>, nell\'app Garmin Connect: Altro → Impostazioni → App collegate → Health Connect → attiva. Da quel momento ogni sincronizzazione dell\'orologio arriva su Meridian da sola, anche ad app chiusa.</p>';
 if(N)return {act:S.hcOn?'<span class="tag">Garmin arriva tramite Health Connect ✓</span>':'<button class="btn" data-hc type="button">Collega Garmin</button>',body:(S.hcOn?'<p class="note">Collegato: passi, sonno, battito, peso e allenamenti di Garmin Connect entrano da Health Connect.</p>':'<p class="note">Un tocco su Collega Garmin: si apre Health Connect, consenti i dati e torni qui collegato.</p>')+once};
 return {act:`<a class="btn" href="${merAppLink()}">Apri l'app Meridian</a>`,body:'<p class="note">Su Android Garmin si collega dall\'app Meridian (gratis): un tocco la apre, o la scarica se non l\'hai ancora, entri con il tuo account, tocchi Collega Garmin e consenti. Niente da configurare.</p>'+once}}
function connectBtn(d){return `<button class="btn" data-oauth="${d.k}" type="button">Collega con ${esc(wearName(d))}</button>`}
function explainBtn(d){return `<button class="btn" data-explain="${d.k}" type="button">Collega con ${esc(wearName(d))}</button>`}
function wearReturn(){const r=wearReturnParse(location.search);if(!r)return;
 const p=r.p,nm=(DV.find(d=>d.k===p)||{}).n||p;
 const q=new URLSearchParams(location.search);q.delete('wear');q.delete('provider');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q.toString():'')+'#dispositivi');
 if(r.ok){toast(`${nm} collegato. I dati si aggiornano da soli ogni 15 minuti.`);loadWear()}
 else toast(`Collegamento ${nm} non riuscito. Riprova da Collega.`)}
addEventListener('dc-auth',()=>wearReturn());
const isProDev=()=>!!(window.DC&&DC.prof&&DC.prof.role==='pro'); // D3: lato pro i dispositivi sono personali, quelli dei clienti stanno nelle schede
const homeTxt=()=>isProDev()?'nel tuo Profilo':'in Dati salute nella home';
/* Scheda Salute aperta da browser (web app): niente vicoli ciechi. Android = un tocco apre l'app Meridian (o la scarica);
   iPhone = collegamento diretto dell'orologio/anello con un tocco, che funziona anche dal browser. */
const MER_APK='https://github.com/davidescagnoli5-creator/davide-coach-app/releases/download/android/DavideCoach.apk';
function merAppLink(){return 'intent://dispositivi#Intent;scheme=davidecoach;package=com.davidecoach.app;S.browser_fallback_url='+encodeURIComponent(MER_APK)+';end'}
function salDirect(){const on=DV.filter(d=>d.api&&WEAR.prov[d.k]&&WEAR.prov[d.k].configured);const c=on.filter(d=>{const x=WEAR.prov[d.k].connection;return x&&x.status==='connected'});const free=on.filter(d=>!c.includes(d));
 return {c,btns:free.map(d=>`<button class="btn" data-oauth="${d.k}" type="button">Collega con ${esc(d.n.split(' (')[0])}</button>`).join(' ')}}
function salWeb(){const ua=navigator.userAgent||'',and=/Android/i.test(ua),ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);const D=salDirect();
 const done=D.c.length?'<p class="note"><b>Già collegati:</b> '+D.c.map(d=>esc(d.n.split(' (')[0])).join(', ')+'. I loro dati arrivano da soli.</p>':'';
 if(and)return {act:`<a class="btn" href="${merAppLink()}">Apri l'app Meridian</a>`,body:'<p class="note">Health Connect si collega dall\'app Meridian. Tocca <b>Apri l\'app Meridian</b>: se l\'hai già, si apre; se non l\'hai, lo stesso pulsante la scarica (apri il file e consenti l\'installazione). Poi in Dispositivi tocca <b>Collega</b> su questa scheda: da lì sonno, passi, allenamenti e ogni pesata entrano da soli.</p>'+(D.btns?'<p class="note">Oppure collega subito da qui il tuo dispositivo, con un tocco:</p><p>'+D.btns+'</p>':'')+done};
 if(ios)return {act:'',body:'<p class="note"><b>Su iPhone il modo più semplice è collegare direttamente il tuo orologio o anello:</b> un tocco, accedi con il suo account, Consenti, e resta collegato per sempre. Funziona anche da qui, senza installare niente.</p>'+(D.btns?'<p>'+D.btns+'</p>':'')+done+iosSalute()};
 return {act:'<button class="btn" data-salute type="button">Come si collega</button>',body:'<p class="note"><b>Stato connessione app Salute:</b> da browser web (PWA) iOS e Android non permettono la lettura diretta di Apple Salute o Health Connect. Per collegarli in automatico usa l\'app Meridian su Android oppure il Comando rapido «Meridian Salute» su iPhone.</p><div id="saluteSteps" hidden><p class="note"><b>Android:</b> apri Meridian sul telefono, tocca Apri l\'app Meridian in questa scheda (la scarica se manca), poi Collega. <b>iPhone:</b> usa il Comando rapido «Meridian Salute» o collega direttamente l\'orologio o l\'anello dalle loro schede in questa pagina.</p></div>'+(D.btns?'<p>'+D.btns+'</p>':'')+done}}
/* Apple Salute su iPhone senza app: Comando rapido "Meridian Salute" (tools/shortcut) che legge Salute e manda i dati di oggi
   a hc_ios con un codice personale (hc_key_new). Il codice si copia con lo stesso tocco che scarica il comando. */
const IOS_SC='/meridian-salute.shortcut';
function iosSalute(sf){return '<div class="iosSal">'+(sf?'':'<p class="note"><b>Apple Salute (Apple Watch, bilance e app che scrivono in Salute):</b> si collega con il comando gratuito «Meridian Salute». Si fa una volta sola, poi i dati arrivano da soli ogni sera.</p>')
 +'<p><button class="btn" type="button" data-iossal>Collega Apple Salute</button></p>'
 +'<div id="iosSalSteps" hidden><p class="note" id="iosSalKey"></p><ol class="note" style="margin:6px 0 0 18px;padding:0">'
 +'<li>Safari chiede se scaricare «Meridian Salute»: tocca <b>Scarica</b>. Il file <b>non si apre da solo</b>: apri i <b>Download</b> di Safari (la freccia ↓ vicino all\'indirizzo) e tocca <b>Meridian Salute</b>. Lo trovi anche nell\'app File → Download.</li>'
 +'<li>Si apre Comandi: tocca <b>Aggiungi comando</b>. Quando chiede il codice Meridian, tieni premuto nel campo e scegli <b>Incolla</b>.</li>'
 +'<li><a href="shortcuts://run-shortcut?name=Meridian%20Salute">Tocca qui per la prima sincronizzazione</a> e consenti la lettura di Salute (tocca <b>Attiva tutto</b>).</li>'
 +(sf?'<li>Da solo dopo ogni pesata: in Comandi apri <b>Automazione</b> → <b>+</b> → <b>App</b> → scegli Starfit o FitDays → quando si chiude → <b>Esegui subito</b> → scegli <b>Meridian Salute</b> → Fine.</li></ol>':'<li>Ogni sera in automatico: in Comandi apri <b>Automazione</b> → <b>+</b> → <b>Ora del giorno</b>, scegli 21:30 e <b>Ogni giorno</b>, poi <b>Esegui subito</b> → Avanti → scegli <b>Meridian Salute</b> → Fine.</li></ol>')
 +'<p class="note"><b>Arrivano i passi ma non il peso della bilancia?</b> Controlla su iPhone: <b>Impostazioni → Salute → Accesso dati e dispositivi → Comandi</b> e verifica che <b>Peso</b>, <b>Percentuale massa grassa</b> e <b>Massa corporea magra</b> siano attivi; poi apri l\'app della bilancia così scrive l\'ultima pesata in Salute e riesegui «Meridian Salute».</p>'
 +'<p class="note">Se il download non parte, <a href="'+IOS_SC+'">scarica qui il comando</a>. Se usi Meridian dall\'icona sulla schermata Home e non succede niente, apri questa pagina in Safari.</p></div></div>'}
async function iosKey(){const r=await DC.sb.rpc('hc_key_new',{p_device:'iphone-comando'});if(r.error)throw new Error(r.error.message);return r.data}
document.addEventListener('click',e=>{const b=e.target.closest('[data-iossal]');if(!b)return;if(!(window.DC&&DC.sb&&DC.me)){toast('Entra con il tuo account e riprova.');return}
 b.disabled=true;b.textContent='Preparo il codice…';const kp=iosKey();let copied=false;
 try{if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){navigator.clipboard.write([new ClipboardItem({'text/plain':kp.then(k=>new Blob([k],{type:'text/plain'}))})]).then(()=>{copied=true}).catch(()=>{})}}catch(err){}
 kp.then(async k=>{if(!copied){try{await navigator.clipboard.writeText(k);copied=true}catch(err){}}
  const w=b.closest('.iosSal')||document,box=w.querySelector('#iosSalSteps'),kk=w.querySelector('#iosSalKey');if(box)box.hidden=false;
  if(kk)kk.innerHTML=(copied?'<b>Codice copiato.</b> ':'<b>Il tuo codice</b> (tienilo premuto e copialo): ')+'<code style="user-select:all;word-break:break-all">'+esc(k)+'</code>';
  b.disabled=false;b.textContent='Rifai il collegamento';setTimeout(()=>{location.href=IOS_SC},copied?400:4000)})
 .catch(err=>{b.disabled=false;b.textContent='Collega Apple Salute';toast('Non riesco a creare il codice: '+err.message)})});
function devs(){const host=dEl('devs');if(!host)return;if(!ensureS()){paintStatic(new Error('stato app non pronto'));return}const proHead=isProDev()?'<div class="c s12" style="grid-column:1/-1"><h2 style="margin:0 0 4px">I tuoi dispositivi personali</h2><p class="note" style="margin:0">Qui colleghi i tuoi dispositivi da professionista: i dati compaiono nel tuo Profilo. <button type="button" class="lnk" onclick="location.hash=\'#clienti\'">Dispositivi dei clienti</button> — si vedono nella scheda di ciascun cliente.</p></div>':'';const chips='<div class="devChips" style="grid-column:1/-1">'+DV.map(d=>`<button class="btn ghost" type="button" data-goto="dev-${d.k}">${esc(d.n.split(' (')[0])}</button>`).join('')+'</div>';host.innerHTML=proHead+chips+DV.map(d=>{try{let act='',body=`<p class="note">${d.note||''}</p>`;const st=WS[d.k]||{};const wp=WEAR.prov[d.k];
 if(d.api&&WEAR.on){const c=wp&&wp.connection;
  if(c&&c.status==='connected'){act=`<button class="btn ghost" data-sync="${d.k}" type="button">Sincronizza ora</button> <button class="btn ghost" data-off2="${d.k}" type="button">Scollega</button>`;
   body=`<p class="note"><b>Collegato</b> · ultima sincronizzazione: ${fmtSync(c.last_sync_at)}. Si aggiorna da solo ogni 15 minuti. <button class="lnk" data-del="${d.k}" type="button">Cancella i dati importati</button></p>`+(S.wd[d.k]?tbl(S.wd[d.k],14,1):'<p class="note">Nessun dato ancora: apri l\'app del dispositivo per sincronizzarlo, poi Sincronizza ora.</p>')}
  else if(c&&c.status==='error'){act=(wp&&wp.configured?`<button class="btn" data-oauth="${d.k}" type="button">Ricollega</button> `:`<button class="btn" data-sync="${d.k}" type="button">Riprova</button> `)+`<button class="btn ghost" data-off2="${d.k}" type="button">Scollega</button>`;
   body=`<p class="note"><b>Da ricollegare:</b> ${esc(c.last_error||'autorizzazione scaduta.')}</p>`+(S.wd[d.k]?tbl(S.wd[d.k],14,1):'')}
  else if(wp&&wp.configured){act=`<button class="btn" data-oauth="${d.k}" type="button">Collega con ${esc(d.n.split(' (')[0])}</button>`;body=(wp.hasData?'<p class="note"><b>Dati storici presenti</b> · ultimo aggiornamento: '+fmtSync(wp.lastDataSync)+'. Il collegamento automatico non è attivo: tocca Collega e autorizza per riprendere le sincronizzazioni (Readiness, FC a riposo, calorie e sonno aggiornati da soli).</p>':'<p class="note">Un tocco e si apre l\'app '+esc(d.n.split(' (')[0])+' (o la sua pagina di accesso): autorizzi una volta e torni qui già collegato. I dati arrivano da soli ogni 15 minuti.</p>')+((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'<p class="note">Nessun dato ancora: tocca Collega e autorizza, poi i dati compaiono qui e '+homeTxt()+'.</p>')}
  else if(garminPhone(d)){const g=garminPhone(d);act=g.act;body=g.body}
  else{act=explainBtn(d);body='<p class="note">Tocca Collega: ti spieghiamo a che punto è l\'attivazione e come far arrivare subito i dati.</p>'+explainHtml(d)+((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'')}}
 else if(d.api&&wearState==='error'){act=`<button class="btn ghost" data-reload type="button">Ricarica</button> ${connectBtn(d)}`;body='<p class="note">Non sono riuscito a verificare lo stato del collegamento (rete lenta o sessione scaduta). Tocca Ricarica; se resta così, esci e rientra con il tuo account.</p>'+((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'')}
 else if(d.api&&wearState==='loading'){act='<button class="btn ghost" data-reload type="button">Ricarica</button>';body='<p class="note">Verifico lo stato del collegamento… Se resta così per più di qualche secondo, tocca Ricarica.</p>'+((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'')}
 else if(d.api){if(!st.configured&&garminPhone(d)){const g=garminPhone(d);act=g.act;body=g.body}
  else if(!st.configured){act=explainBtn(d);body=`<p class="note">Tocca Collega: ti spieghiamo a che punto è l'attivazione di ${esc(wearName(d))} e come far arrivare subito i dati.</p>`+explainHtml(d)+((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'')}
  else if(!st.connected){act=`<a class="btn" href="/api/wear?a=connect&p=${d.k}">Collega</a>`;body=((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'<p class="note">Nessun dato ancora: tocca Collega e autorizza, poi i dati compaiono qui e '+homeTxt()+'.</p>')}
  else{act=`<button class="btn ghost" data-up="${d.k}">Aggiorna</button> <button class="btn ghost" data-off="${d.k}">Scollega</button>`;body=S.wd[d.k]?tbl(S.wd[d.k],14,1):'<p class="note">Carico i dati…</p>'}}
 else if(d.nat){const N=window.__NATIVE_APP;if(N){act=S.hcOn?`<button class="btn ghost" data-hcs>Aggiorna</button> <button class="btn ghost" data-off="phone">Scollega</button>`:`<button class="btn" data-hc>Collega</button>`;body=(S.hcOn&&N.hcbg?`<p class="note" id="hcbgNote">${esc(window.HCBG?HCBG.note():'')}</p>`:'')+(S.wd.phone?tbl(S.wd.phone):`<p class="note">Un tocco su Collega e scegli cosa condividere da ${esc(N.source)}. Ogni dispositivo che scrive lì entra da solo.</p>`)}
  else{const w=salWeb();act=w.act;body=w.body+((S.wd.phone||[]).length?tbl(S.wd.phone):'')}}
 else if((d.k==='starfit'||d.k==='fitdays')&&window.STARFIT){const c=STARFIT[d.k==='fitdays'?'cardFD':'card']({native:!!window.__NATIVE_APP,hcOn:!!S.hcOn,appLink:merAppLink()});act=c.act;body=c.body}
 else if(d.via){const N=window.__NATIVE_APP,ua=navigator.userAgent||'',and=/Android/i.test(ua),ios=/iPhone|iPad|iPod/i.test(ua),APK='https://github.com/davidescagnoli5-creator/davide-coach-app/releases/download/android/DavideCoach.apk';
  const txt=and?d.and:ios?d.ios:(d.and+' '+d.ios);const andOnly=/solo con telefoni Android/.test(d.ios),iosOnly=/solo con iPhone/.test(d.and);
  if(N&&and&&!iosOnly)act=S.hcOn?'<span class="tag">Collegato tramite Salute ✓</span>':`<button class="btn" data-hc type="button">Collega ${esc(wearName(d))}</button>`;
  else if(and&&!iosOnly)act=`<a class="btn" href="${merAppLink()}">Apri l'app Meridian</a>`;
  else act=(andOnly&&ios)||(iosOnly&&and)?'':`<button class="btn ghost" type="button" data-goto="dev-phone">Vai alla scheda Salute</button>`;
  body=`<p class="note">${esc(txt)}</p>`+(and&&!N&&!iosOnly?'<p class="note">Sul telefono Android serve l\'app Meridian (gratis): la scarichi con un tocco, entri con il tuo account e tocchi Collega su questa scheda.</p>':'')+(d.part?`<p class="note">${esc(d.part)}</p>`:'')}
 else if(d.k==='csv'){act=`<label class="btn" for="csvIn">Carica CSV</label><input type="file" id="csvIn" accept=".csv,.txt,text/csv" hidden>`;if(S.csv.length)body+=`<p class="note"><b>${S.csv.length} misurazioni importate</b>, ultima il ${esc(new Date(S.csv[S.csv.length-1].day+'T12:00').toLocaleDateString('it-IT'))}. <button class="lnk" data-off="csv">Cancella</button></p>`+tbl(S.csv)}
 else if(d.partner){act=explainBtn(d);body=`<p class="note">${esc(d.note||'')}</p>`+explainHtml(d)+((S.wd[d.k]||[]).length?tbl(S.wd[d.k],14,1):'')}
 else act='<span class="tag">App nativa</span>';
 if(d.k==='phone')body=gapHtml(window.HDAYS())+body;
 return `<div class="c s6" id="dev-${d.k}"><div class="dev"><div class="ic">${d.ic}</div><div class="grow"><b>${d.n}</b><div class="src">${d.d}</div></div><div class="act">${act}</div></div>${body}</div>`}catch(e){return `<div class="c s6" id="dev-${d.k}"><div class="dev"><div class="ic">${d.ic}</div><div class="grow"><b>${d.n}</b><div class="src">${d.d}</div></div></div><p class="note">Scheda non caricata (${esc(String(e.message||e))}). Ricarica la pagina: le altre schede restano disponibili.</p></div>`}}).join('')+
 '<p class="note s12" style="grid-column:1/-1">I dati restano tuoi: i token dei dispositivi sono cifrati sul server e non tornano mai al browser. Ogni dato mostra la sua fonte; scollegando un dispositivo i dati già importati restano, finché non li cancelli tu.</p>'}
async function pull(k){try{const r=await fetchT(`/api/wear?a=data&p=${k}&days=60`,{},10000),j=await r.json();if(!r.ok)throw new Error(j.error||r.status);S.wd[k]=j.days;save();applyLive()}catch(e){toast(`${(DV.find(d=>d.k===k)||{}).n}: ${e.message}`);if(/collega|non collegato/.test(e.message)){WS[k].connected=false}}devs()}
const nat=m=>{try{window.ReactNativeWebView.postMessage(JSON.stringify(m))}catch(e){}};
window.__nativeHealth=m=>{if(!m||!ensureS())return;if(m.t==='days'){clearTimeout(window._hcSt);if(Array.isArray(m.days))m.days.forEach(d=>{if(d&&d.water!=null&&d.waterKg==null){d.waterKg=d.water;if(d.weight)d.water=Math.round(d.water/d.weight*1000)/10;else delete d.water}});if(!m.partial)m.days=cutHalfDay(m.days,+((window.__NATIVE_APP||{}).build)||0);if(m.partial&&Array.isArray(S.wd.phone)&&Array.isArray(m.days)){const W={};S.wd.phone.forEach(d=>W[d.day]=d);m.days.forEach(d=>W[d.day]=Object.assign({},W[d.day]||{},d));S.wd.phone=Object.values(W).sort((a,b)=>a.day<b.day?-1:1)}else if(m.days||!S.wd.phone)S.wd.phone=m.days||[];S.hcOn=1;save();applyLive();devs();if(window.HCBG)HCBG.on(m.ask!==false);if(m.ask!==false&&m.days)toast(`${m.source}: ${S.wd.phone.length} giorni sincronizzati.`)}else if(m.t==='status'){if(!S.hcOn&&/sonno/i.test(m.msg||'')){S.hcOn=1;save();devs();if(window.HCBG)HCBG.on(true)}const b=document.querySelector('[data-hc],[data-hcs]');if(b){b.textContent=m.msg;clearTimeout(window._hcSt);window._hcSt=setTimeout(()=>{const x=document.querySelector('[data-hc],[data-hcs]');if(x&&/Leggo/.test(x.textContent))x.textContent=S.hcOn?'Aggiorna':'Collega'},60000)}}else if(m.t==='error'){toast(m.msg);const b=document.querySelector('[data-hc]');if(b)b.textContent='Collega'}else if(m.t==='resume'&&S.hcOn)nat({t:'health-sync'})};
if(window.__NATIVE_APP&&sOk()&&S.hcOn)setTimeout(()=>nat({t:'health-sync'}),800);
/* se il segno "collegato" si è perso (pulizia dati, riavvio) ma il telefono ha ancora la sincronizzazione attiva, lo recupero dal telefono */
if(window.__NATIVE_APP&&window.__NATIVE_APP.hcbg)setTimeout(async()=>{try{if(!ensureS()||S.hcOn||!window.NATIVE)return;const r=await NATIVE.call('hc-bg-status',{},8000);if(r&&r.on&&!S.hcOn){S.hcOn=1;save();devs();nat({t:'health-sync'});if(window.HCBG)HCBG.refresh()}}catch(e){}},1200);
function initDevices(){
 const host=dEl('devs');if(!host)return;
 if(host._devBound)return;host._devBound=true;
 host.addEventListener('click',e=>{const rl=e.target.closest('[data-reload]');if(rl){location.reload();return}const gt=e.target.closest('[data-goto]');if(gt){const t=document.getElementById(gt.dataset.goto);if(t)t.scrollIntoView({behavior:'smooth',block:'start'});return}const ex=e.target.closest('[data-explain]');if(ex){const p=document.getElementById('exp-'+ex.dataset.explain);if(p){p.hidden=!p.hidden;if(!p.hidden)p.scrollIntoView({behavior:'smooth',block:'nearest'})}return}const it=e.target.closest('[data-interest]');if(it){try{localStorage.setItem('wearInterest:'+it.dataset.interest,'1')}catch(e){}it.disabled=true;it.textContent='Ti avviseremo appena è attivo ✓';toast('Fatto: ti avviseremo appena il collegamento è attivo.');return}const sal=e.target.closest('[data-salute]');if(sal){const st=$('saluteSteps');if(st){st.hidden=!st.hidden;sal.textContent=st.hidden?'Collega Salute':'Chiudi la guida'}return}const hd=e.target.closest('[data-hd]');if(hd){hSel=hd.dataset.hd;devs();return}if(e.target.closest('[data-hc]')){const hb=e.target.closest('[data-hc]');hb.textContent='Attendo i permessi…';nat({t:'health-connect'});clearTimeout(window._hcT);window._hcT=setTimeout(()=>{if(!S.hcOn){const b=document.querySelector('[data-hc]');if(b)b.textContent='Riprova';toast('Health Connect non ha risposto. Tocca Riprova; se si ripete, chiudi e riapri l\'app.')}},180000)}if(e.target.closest('[data-hcs]')){e.target.closest('[data-hcs]').textContent='Aggiorno…';nat({t:'health-sync'})}});
 host.addEventListener('click',async e=>{const u=e.target.closest('[data-up]'),o=e.target.closest('[data-off]');
 const oa=e.target.closest('[data-oauth]'),sy=e.target.closest('[data-sync]'),of2=e.target.closest('[data-off2]'),del=e.target.closest('[data-del]');
 const nm=k=>(DV.find(d=>d.k===k)||{}).n||k;
 if(oa){const k=oa.dataset.oauth;oa.disabled=true;oa.textContent='Apro l\'app…';try{const role=(window.DC&&window.DC.prof&&window.DC.prof.role)==='pro'?'pro':'client';let url=null,lastErr=null;
   for(const act of ['connect','oauth_start','auth_url','authorize']){try{const j=await wearCall(act,{provider:k,role});url=j.url||j.authorize_url||j.auth_url||j.redirect_url||j.location||null;if(url)break}catch(err){lastErr=err;if(err.code==='not_configured')break}}
   if(url)location.href=url;else throw lastErr||new Error('Collegamento non disponibile ora')}catch(err){oa.disabled=false;oa.textContent='Collega con '+nm(k).split(' (')[0];if(err.code==='not_configured'){const dd=DV.find(x=>x.k===k);const card=document.getElementById('dev-'+k);let p=document.getElementById('exp-'+k);if(!p&&card&&dd){card.insertAdjacentHTML('beforeend',explainHtml(dd));p=document.getElementById('exp-'+k)}if(p){p.hidden=false;p.scrollIntoView({behavior:'smooth',block:'nearest'})}toast('Collegamento in attivazione: leggi lo stato qui sotto.')}else toast(err.message)}return}
 if(sy){const k=sy.dataset.sync;sy.disabled=true;sy.textContent='Sincronizzo…';let done=false,lastErr=null;
  for(const act of ['sync','sync_all']){try{const j=await wearCall(act,{provider:k});const n=syncDaysOf(j);toast(n!=null?`${nm(k)}: ${n} giorni aggiornati.`:`${nm(k)}: sincronizzazione avviata.`);done=true;break}catch(err){lastErr=err;if(!/400|404|unknown|action/i.test(String(err.message||err)))break}}
  if(!done)toast(lastErr?lastErr.message:'Sincronizzazione non riuscita.');await loadWear();return}
 if(of2){const k=of2.dataset.off2;try{await wearCall('disconnect',{provider:k});toast(`${nm(k)} scollegato. I dati importati restano.`);await loadWear()}catch(err){toast(err.message)}return}
 if(del){const k=del.dataset.del;if(!confirm(`Cancello tutti i dati importati da ${nm(k)}?`))return;try{await wearCall('delete_data',{provider:k});delete S.wd[k];save();toast(`Dati ${nm(k)} cancellati.`);await loadWear()}catch(err){toast(err.message)}return}
 if(u){u.textContent='Aggiorno…';pull(u.dataset.up)}
 if(o){const k=o.dataset.off;if(k==='csv'){S.csv=[]}else if(k==='phone'){S.hcOn=0;delete S.wd.phone;if(window.HCBG)HCBG.off()}else{await fetch(`/api/wear?a=disconnect&p=${k}`).catch(()=>{});WS[k].connected=false;delete S.wd[k]}save();applyLive();devs()}});
 host.addEventListener('change',async e=>{if(e.target.id!=='csvIn')return;const f=e.target.files[0];if(!f)return;const rows=parseCSV(await f.text());
 if(!rows.length){toast('Non trovo colonne di data e peso in questo file. Mandami il CSV e adatto l\'import.');return}
 const m={};S.csv.concat(rows).forEach(r=>m[r.day]=Object.assign(m[r.day]||{},r));S.csv=Object.values(m).sort((a,b)=>a.day<b.day?-1:1);save();toast(`${rows.length} misurazioni importate.`);applyLive();devs()});
 /* Avvio: le schede si disegnano subito, prima di qualunque rete; gli aggiornamenti arrivano dopo e ridisegnano. */
 const dd=dEl('dDemo');if(dd)dd.textContent='Collegamenti reali: i dati si aggiornano da soli ogni 15 minuti';
 const mm=new URLSearchParams(location.search).get('m');if(mm){toast(mm);history.replaceState(null,'',location.pathname+location.hash)}
 armWearTimeout();
 try{devs()}catch(e){console.error('[devices]',e)}try{applyLive()}catch(e){console.error('[devices]',e)}
 (async()=>{try{const r=await fetchT('/api/wear?a=status',{cache:'no-store'},8000);const j=await r.json().catch(()=>null);if(j&&j.oura){LIVE=true;WS=j}}catch(e){}
  try{devs()}catch(e){console.error('[devices]',e)}
  if(LIVE)DV.forEach(d=>{if(d.api&&(WS[d.k]||{}).connected)pull(d.k)});
  loadWearSoon()})();
}
function parseCSV(t){const L=t.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());if(L.length<2)return[];
 const dl=[';','\t',','].map(c=>[c,L[0].split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
 const sp=s=>{const o=[];let q=false,cur='';for(const ch of s){if(ch==='"'){q=!q}else if(ch===dl&&!q){o.push(cur);cur=''}else cur+=ch}o.push(cur);return o.map(x=>x.trim())};
 const H=sp(L[0]).map(h=>h.toLowerCase());const find=(ok,no=[])=>H.findIndex(h=>ok.some(w=>h.includes(w))&&!no.some(w=>h.includes(w)));
 const iD=find(['data','date','time','ora','giorno','tempo']),iW=find(['peso','weight','kg','lb'],['grass','fat','free','magra','lean','muscl','muscol','bone','oss','water','acqua','protein','viscer','bmi']);
 let iF=find(['% grasso','grasso corporeo','body fat','bodyfat','bfr','fat rate','fat%','fat (%','fat(%','percent'],['free','viscer','subcut']);if(iF<0)iF=find(['grasso','fat'],['free','magra','viscer','subcut','mass','kg']);
 const iM=find(['muscl','muscol','skeletal'],['%','rate']),iA=find(['acqua','water','hydra','bw'],['kg']),iV=find(['viscer']);
 if(iD<0||iW<0)return[];const lb=/lb/.test(H[iW]);
 const num=s=>{if(s==null)return null;const v=parseFloat(String(s).replace(/[^\d,.\-]/g,'').replace(/\.(?=\d{3}\b)/,'').replace(',','.'));return isNaN(v)?null:v};
 const dt=s=>{s=String(s||'').trim();let m=s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m=s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);if(m){let a=+m[1],b=+m[2];const y=m[3].length===2?'20'+m[3]:m[3];if(b>12&&a<=12)[a,b]=[b,a];return `${y}-${String(b).padStart(2,'0')}-${String(a).padStart(2,'0')}`}
  const d=new Date(s);return isNaN(d)?null:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 return L.slice(1).map(sp).map(c=>{const day=dt(c[iD]);let w=num(c[iW]);if(!day||!w)return null;if(lb)w=w*.4536;const o={day,weight:Math.round(w*10)/10};
  const f=num(c[iF]);if(iF>=0&&f>2&&f<70)o.fat=f;const mu=num(c[iM]);if(iM>=0&&mu)o.muscle=lb?Math.round(mu*4.536)/10:mu;const a=num(c[iA]);if(iA>=0&&a)o.water=a;const v=num(c[iV]);if(iV>=0&&v!=null)o.visceral=v;return o}).filter(Boolean)}
function toast(m){const t=dEl('toast');if(!t)return;t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,6000)}
// copia dei dati salute su Supabase (health_days) così il coach li vede nelle statistiche del cliente
let hdT=null;window.HDSYNC=()=>{clearTimeout(hdT);hdT=setTimeout(async()=>{const D=window.DC;if(!D||!D.me||!D.sb||!D.prof||D.prof.role!=='client')return;
 if(!sOk())return;if(S.wd)S.wd=splitSrv(S.wd,false);const own=new Set();Object.keys(S.wd||{}).forEach(k=>{if(k!=='srv')(S.wd[k]||[]).forEach(d=>own.add(d.day))});[S.csv,S.man].forEach(A=>(A||[]).forEach(d=>own.add(d.day))); /* r356: la sola copia del server non si rimanda, da un altro dispositivo cancellerebbe i passi più nuovi */
 const L=window.HDAYS().slice(-90).filter(x=>own.has(x.day)).map(x=>{const o=Object.assign({},x);delete o._src;delete o.day;return{client_id:D.me.id,day:x.day,data:o,updated_at:new Date().toISOString()}});if(!L.length)return;
 const hdKey='hdSent:'+((window.DC&&DC.me&&DC.me.id)||'anon');let H={};try{H=JSON.parse(localStorage.getItem(hdKey)||'{}')}catch(e){}const k=x=>JSON.stringify(x.data),h=s=>{let n=5381;for(let i=0;i<s.length;i++)n=(n*33^s.charCodeAt(i))>>>0;return 'h'+n};/* r362: impronta su tutto il giorno (prima lunghezza e coda: un peso corretto della stessa lunghezza non ripartiva); quelle vecchie restano valide, niente reinvio in massa */const todo=L.filter(x=>{const s=k(x),o=H[x.day];return o!==h(s)&&o!==s.length+':'+s.slice(-40)});if(!todo.length)return;
 for(let i=0;i<todo.length;i+=30){const r=await D.sb.from('health_days').upsert(todo.slice(i,i+30),{onConflict:'client_id,day'});if(r.error){console.warn('health_days',r.error.message);return}}
 todo.forEach(x=>H[x.day]=h(k(x)));try{localStorage.setItem(hdKey,JSON.stringify(H))}catch(e){}},1500)};
addEventListener('dc-auth',()=>window.HDSYNC());
window.HDAYS=()=>{if(!sOk())return[];const _me=window.DC&&DC.me;if(!_me||(S._uid&&S._uid!==_me.id))return[];const W={};Object.keys(S.wd||{}).forEach(k=>(S.wd[k]||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d,k==='srv'?{}:{_src:(W[d.day]&&W[d.day]._src?W[d.day]._src+',':'')+k})}));(S.csv||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)});(S.man||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)});return Object.values(W).sort((a,b)=>a.day<b.day?-1:1)};
let hSelDay=null;window.hPick=d=>{hSelDay=d;renderHealth()};
function hSer(days,k){return days.filter(d=>d[k]!=null).map(d=>({day:d.day,v:+d[k]}))}
function hSerK(days,ks){return days.filter(d=>ks.some(k=>d[k]!=null)).map(d=>({day:d.day,v:+ks.map(k=>d[k]).find(v=>v!=null)}))}
/* Zoom grafici (CHARTZOOM): finestra [i0,i1] sugli indici della serie; Y riadattata ai valori visibili, etichette X adattive. */
function czWinIdx(n,win){if(!win||n<2)return[0,n];const w=window.CHARTZOOM?window.CHARTZOOM.clampWin(win,0,n,2):[0,n];return[Math.max(0,Math.floor(w[0])),Math.min(n,Math.ceil(w[1]))]}
function czXTicks(ser,win,W,pad,fmtD,o){o=o||{};const n=ser.length;if(!n)return '';const bars=!!o.bars,y=o.y||89;const w0=win?win[0]:0,w1=win?win[1]:(bars?n:n-1),span=Math.max(1,w1-w0);
 /* r225 etichette asse X che non si accavallano: posizione al centro della barra, distanza minima fra le date, testo tenuto dentro il riquadro */
 const X=k=>pad+(k-w0+(bars?.5:0))*(W-2*pad)/span;const lab=k=>String(fmtD?fmtD(ser[k]):ser[k].day.slice(5));
 const k0=Math.max(0,Math.ceil(w0-(bars?.5:0)-1e-9)),k1=Math.min(n-1,Math.floor((bars?w1-.5:w1)+1e-9));if(k1<k0)return '';
 const lw=Math.max(...[k0,k1].map(k=>lab(k).length))*5.6,gap=lw+8,maxC=Math.max(2,Math.min(6,Math.floor((W-2*pad)/gap)+1)),cnt=Math.min(k1-k0+1,maxC);
 const c=[];for(let i=0;i<cnt;i++){const k=cnt<2?k0:Math.round(k0+(k1-k0)*i/(cnt-1));if(!c.includes(k))c.push(k)}
 const keep=[];c.forEach(k=>{if(!keep.length||X(k)-X(keep[keep.length-1])>=gap)keep.push(k);else if(k===k1&&keep.length>1){keep[keep.length-1]=k}});
 return keep.map(k=>{const t=lab(k),hw=t.length*2.8,x=Math.min(W-pad-hw,Math.max(pad+hw,X(k)));return `<text x="${x.toFixed(1)}" y="${y}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${t}</text>`}).join('')}
function czReg(key,min,max,minSpan,render,inner){if(!window.CHARTZOOM||max-min<2)return inner;window.CHARTZOOM.reg(key,{min,max,minSpan,render});return window.CHARTZOOM.wrap(key,render(window.CHARTZOOM.winOf(key)))}
function hLine(ser,unit,color,czKey,fmt){if(!ser.length)return '';const W=340,H=102,pad=8;const F=v=>(fmt?fmt(v):v)+(unit||'');
 const inner=win=>{if(ser.length===1){const x=ser[0];return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:4px 0"><line x1="${pad}" x2="${W-pad}" y1="${H/2}" y2="${H/2}" stroke="currentColor" opacity=".15"/><circle cx="${W/2}" cy="${H/2}" r="4" fill="${color}"><title>${x.day}: ${F(x.v)}</title></circle><text x="${W/2}" y="${H/2-10}" font-size="11" text-anchor="middle" fill="currentColor">${F(x.v)}</text><text x="${W/2}" y="${H-3}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${x.day}</text></svg>`}
 const[a,b]=czWinIdx(ser.length,win),vis=ser.slice(a,b),w0=win?win[0]:0,span=Math.max(1,(win?win[1]:ser.length-1)-w0);
 const vs=vis.map(x=>x.v);let mn=Math.min(...vs),mx=Math.max(...vs);if(mn===mx){mn-=1;mx+=1}
 const X=i=>pad+(i-w0)*(W-2*pad)/span,Y=v=>H-30-(v-mn)*(H-46)/(mx-mn);
 const pts=vis.map((x,j)=>X(a+j).toFixed(1)+','+Y(x.v).toFixed(1)).join(' ');
 const dots=vis.map((x,j)=>`<circle cx="${X(a+j).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="2.4" fill="${color}"><title>${x.day}: ${F(x.v)}</title></circle>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:4px 0"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2"/>${dots}<text x="${pad}" y="11" font-size="10" fill="currentColor" opacity=".6">${F(mx)}</text><text x="${pad}" y="${H-18}" font-size="10" fill="currentColor" opacity=".6">${F(mn)}</text>${czXTicks(ser,win,W,pad,null,{y:H-2})}</svg>`};
 return czReg(czKey,0,ser.length-1,2,inner,inner(null))}
function hBars(ser,unit,color,fmt,czKey){if(!ser.length)return '';const W=340,H=92,pad=8;
 const inner=win=>{const[a,b]=czWinIdx(ser.length,win),vis=ser.slice(a,b),w0=win?win[0]:0,span=Math.max(1,(win?win[1]:ser.length)-w0);
 const mx=Math.max(...vis.map(x=>x.v))||1,bw=(W-2*pad)/span;
 const bars=vis.map((x,j)=>{const i=a+j,h=Math.max(2,(H-32)*x.v/mx);return `<rect x="${(pad+(i-w0)*bw+1).toFixed(1)}" y="${(H-16-h).toFixed(1)}" width="${Math.max(2,bw-2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${color}"><title>${x.day}: ${fmt?fmt(x.v):x.v}${unit||''}</title></rect>`}).join('');
 const last=vis[vis.length-1];
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:4px 0">${bars}<text x="${pad}" y="11" font-size="10" fill="currentColor" opacity=".6">${fmt?fmt(mx):mx}${unit||''}</text><text x="${W*.46}" y="11" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${last.day.slice(5)} · ${fmt?fmt(last.v):last.v}${unit||''}</text>${czXTicks(ser,win,W,pad,null,{bars:1})}</svg>`};
 return czReg(czKey,0,ser.length,2,inner,inner(null))}
function hStack(days,czKey){const ns=days.filter(d=>d.sleepMin!=null&&(d.remMin!=null||d.deepMin!=null)).slice(-14);if(!ns.length)return '';const W=340,H=100,pad=8;
 const cols=[['deepMin',rc('#1d4f86'),'Profondo'],['lightMin',rc('#3d9be9'),'Leggero'],['remMin',rc('#9fd4ff'),'REM'],['awakeMin','#e8c7b0','Veglia']];
 const inner=win=>{const[a,b]=czWinIdx(ns.length,win),vis=ns.slice(a,b),w0=win?win[0]:0,span=Math.max(1,(win?win[1]:ns.length)-w0);
 const mx=Math.max(...vis.map(d=>(d.deepMin||0)+(d.lightMin||0)+(d.remMin||0)+(d.awakeMin||0)))||1,bw=(W-2*pad)/span;
 const bars=vis.map((d,j)=>{const i=a+j;let y=H-16;return cols.map(([k,c,nm])=>{const v=d[k]||0;if(!v)return '';const h=(H-34)*v/mx;y-=h;return `<rect x="${(pad+(i-w0)*bw+1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2,bw-2).toFixed(1)}" height="${h.toFixed(1)}" fill="${c}"><title>${d.day} ${nm}: ${Math.round(v)} min</title></rect>`}).join('')}).join('');
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:2px 0">${bars}<text x="${pad}" y="11" font-size="10" fill="currentColor" opacity=".6">${Math.round(mx)} min</text>${czXTicks(ns,win,W,pad,null,{bars:1,y:H-2})}</svg>`};
 const chart=czReg(czKey,0,ns.length,2,inner,inner(null));
 return `<p class="note" style="margin:8px 0 0"><b>Composizione delle fasi</b> (ultime ${ns.length} notti)</p>${chart}<p class="note">${cols.map(([,c,nm])=>`<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${c};margin:0 4px 0 8px"></span>${nm}`).join('')}</p>`}
function hCat(title,head,inner,open){return `<details class="hcat"${open?' open':''}><summary><b>${title}</b>${head?` <span class="note">${head}</span>`:''}</summary>${inner||'<p class="note">Nessun dato in questa categoria: collega Oura o Salute da Dispositivi.</p>'}</details>`}
function hRow(label,ser,unit,color,fmt,pfx){if(!ser.length)return '';const last=ser[ser.length-1];return `<div style="margin:6px 0"><p class="note" style="margin:0"><b>${label}:</b> ${fmt?fmt(last.v):last.v}${unit||''} <span style="opacity:.6">(${last.day})</span></p>${hLine(ser.slice(-30),unit,color,(pfx||'dev:')+label)}</div>`}
function renderHealth(){const el=document.getElementById('hsBody');if(el){try{renderHealthIn(el,'dev:')}catch(e){el.innerHTML='<p class="note">Dati salute non caricati ('+esc(String(e.message||e))+'). Ricarica la pagina: i dati restano in Dispositivi e Statistiche.</p>'}}
 const pf=document.getElementById('pfHealth');if(pf){try{renderHealthIn(pf,'prof:')}catch(e){pf.innerHTML='<p class="note">Dati salute non caricati ('+esc(String(e.message||e))+').</p>'}}
 /* sezione Bilancia (bilancia.js) in Profilo e Progressi: stessi giorni, si aggiorna con i dati nuovi */
 if(window.BILANCIA){const inf=((window.DC&&DC.prof)||{}).info||{};['pfScale','pgScale'].forEach(id=>{const h=document.getElementById(id);if(h)try{BILANCIA.render(h,HDAYS(),{h:inf.altezza||inf.height})}catch(e){console.warn('[bilancia]',e)}})}}
window.renderHealthProfile=()=>renderHealth(); // sezione Profilo (profile.js): stesse categorie della Dashboard
function renderHealthIn(el,pfx){pfx=pfx||'dev:';const days=HDAYS();
 const _capT0=wearFirstT0||wearLoadT0||0,_capLeft=_capT0?5000-(Date.now()-_capT0):0;
 const _stillLoad=_capLeft>0&&(wearState==='loading'||(wearLoading&&Object.values(WEAR.prov||{}).some(x=>x&&(x.connection||x.hasData))));
 if(!days.length&&_stillLoad){el.innerHTML='<p class="note">Carico i dati dai dispositivi…</p>';setTimeout(()=>{try{renderHealth()}catch(e){}},Math.min(1500,_capLeft+60));return} /* AY r44: attesa con tetto assoluto ~5 s dal primo tentativo del ciclo (wearFirstT0, mai riavviato dai caricamenti ripetuti): scaduto il tetto, stato vuoto immediato; il ricontrollo è agganciato alla scadenza del tetto, non a un poll libero */
 if(!days.length){el.innerHTML='<p class="note">Nessun dato ancora: collega Oura Ring o l\'app Salute e i dati compaiono qui, organizzati per categoria.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" onclick="location.hash=\'#dispositivi\'">Collega Oura</button><button class="btn ghost" type="button" onclick="location.hash=\'#dispositivi\'">Collega Salute</button></div>';return}
 const last=days[days.length-1];const sel=days.find(d=>d.day===hSelDay)||last;
 const tiles=[];const T=(l,v)=>{if(v!=null&&v!=='')tiles.push(`<div class="kpi"><span>${l}</span><b>${v}</b></div>`)};
 T('Sonno',last.sleepMin!=null?hmFmt(last.sleepMin):null);
 T('Fasi sonno',(last.remMin!=null||last.deepMin!=null)?`REM ${Math.round(last.remMin||0)}m · Prof. ${Math.round(last.deepMin||0)}m`:null);
 T('Readiness',last.readiness!=null?Math.round(last.readiness):null);
 T('Recovery',last.recovery!=null?Math.round(last.recovery):null);
 T('HRV',last.hrv!=null?Math.round(last.hrv)+' ms':null);
 T('FC riposo',last.rhr!=null?Math.round(last.rhr)+' bpm':null);
 T('SpO2',last.spo2!=null?last.spo2+'%':null);
 T('Temperatura',last.skinTemp!=null?last.skinTemp+'°C':null);
 T('Passi',last.steps!=null?Number(last.steps).toLocaleString('it-IT'):null);
 T('Allenamenti',last.workouts||null);
 T('Peso',last.weight!=null?last.weight+' kg':null);
 const srcs=Object.keys(S.wd).filter(k=>(S.wd[k]||[]).length).map(k=>{const d=DV.find(x=>x.k===k);const c=WEAR.prov[k]&&WEAR.prov[k].connection;return (d?d.n.split(' (')[0]:k==='srv'?'Dati già salvati':k)+(c&&c.last_sync_at?' · sync '+fmtSync(c.last_sync_at):'')});
 const nights=days.filter(d=>d.sleepMin!=null);
 const chips=nights.slice(-7).map(d=>`<button class="btn ghost" type="button" style="padding:4px 10px${d.day===sel.day?';font-weight:700':''}" onclick="hPick('${d.day}')">${d.day.slice(5)}</button>`).join(' ');
 const bedSer=days.filter(d=>d.bedStart).map(d=>{const[h,m]=d.bedStart.split(':').map(Number);let v=h*60+m;if(v<720)v+=1440;return{day:d.day,v}});
 const sonnoIn=(nights.length?`<p class="note" style="margin:6px 0 2px">Notte del <b>${sel.day}</b>${sel._src?' · '+esc(sel._src):''} — tocca un giorno per cambiare notte:</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">${chips}</div>${dayDet(sel,pfx)}<p class="note" style="margin:10px 0 0"><b>Durata del sonno</b> (ultime ${Math.min(30,nights.length)} notti)</p>${hBars(hSer(days,'sleepMin').slice(-30),'',rc('#3d9be9'),v=>hmFmt(v),pfx+'sleepDur')}${hStack(days,pfx+'stack')}${bedSer.length>=3?`<p class="note" style="margin:8px 0 0"><b>Orario di addormentamento</b> (regolarità)</p>${hLine(bedSer.slice(-30),'',rc('#9fd4ff'),pfx+'bedtime',v=>{const m=((Math.round(v)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')})}`:''}`:'');
 const hrvS=hSer(days,'hrv');const base=hrvS.length>=4?Math.round(hrvS.slice(-8,-1).reduce((a,x)=>a+x.v,0)/Math.min(7,hrvS.length-1)):null;
 const recIn=[hRow('Readiness',hSer(days,'readiness'),'%',rc('#39c98e'),null,pfx),hRow('Recovery',hSer(days,'recovery'),'%',rc('#39c98e'),null,pfx),hRow('HRV',hrvS,' ms',rc('#3d9be9'),null,pfx)+(base!=null&&hrvS.length?`<p class="note">Baseline HRV 7 giorni: ${base} ms · ultimo: ${hrvS[hrvS.length-1].v} ms</p>`:''),hRow('FC a riposo',hSer(days,'rhr'),' bpm',rc('#e06c75'),null,pfx),hRow('Temperatura (deviazione)',hSer(days,'skinTemp'),'°C',rc('#e8a13d'),null,pfx),hRow('SpO2',hSer(days,'spo2'),'%',rc('#3d9be9'),null,pfx),hRow('Respirazione',hSer(days,'resp'),' atti/min',rc('#9fd4ff'),null,pfx),hRow('Stress',hSer(days,'stressMin'),' min',rc('#e06c75'),null,pfx),hRow('Recupero',hSer(days,'recoveryMin'),' min',rc('#39c98e'),null,pfx)].join('');
 const cuoreIn=[['HRV','hrv',' ms'],['FC a riposo','rhr',' bpm'],['FC media','hrAvg',' bpm'],['FC minima','hrMin',' bpm'],['FC massima','hrMax',' bpm'],['FC notte (min)','sleepHrLow',' bpm'],['FC notte (media)','sleepHrAvg',' bpm'],['SpO2','spo2','%'],['Respirazione','resp',' atti/min'],['Temperatura','skinTemp','°C'],['VO2max','vo2max',''],['Pressione sistolica','sbp',' mmHg'],['Pressione diastolica','dbp',' mmHg'],['Glicemia','glucose',' mg/dL']].map(([l,k,u])=>hRow(l,hSer(days,k),u,rc('#e06c75'),null,pfx)).join('');
 const wkDays=days.filter(d=>d.workouts).slice(-5).reverse();
 const attIn=[`<p class="note" style="margin:6px 0 0"><b>Passi</b> (ultimi 30 giorni)</p>${hBars(hSer(days,'steps').slice(-30),'',rc('#39c98e'),v=>Number(v).toLocaleString('it-IT'),pfx+'steps')}`,hRow('Minuti attivi',hSer(days,'activeMin'),' min',rc('#39c98e'),null,pfx),hRow('Calorie attive',hSer(days,'activeKcal'),' kcal',rc('#e8a13d'),null,pfx),hRow('Calorie totali',hSer(days,'totalKcal'),' kcal',rc('#e8a13d'),null,pfx),hRow('Distanza',hSer(days,'distKm'),' km',rc('#3d9be9'),null,pfx),hRow('Strain',hSer(days,'strain'),'%',rc('#e06c75'),null,pfx),wkDays.length?`<p class="note" style="margin:8px 0 0"><b>Allenamenti recenti</b></p>`+wkDays.map(d=>`<p class="note">${d.day}: ${esc(d.workouts)}${d.exMin?' · '+Math.round(d.exMin)+' min':''}${d.exKcal?' · '+Math.round(d.exKcal)+' kcal':''}</p>`).join(''):''].join('');
 const corpoIn=[['Peso',['weight'],' kg'],['Grasso corporeo',['fat','fatPct'],'%'],['Massa magra',['lean','leanKg'],' kg'],['Muscolo',['muscle','muscleKg'],' kg'],['Acqua',['water','waterPct'],'%'],['Grasso viscerale',['visceral'],''],['Massa ossea',['bone','boneKg'],' kg']].map(([l,ks,u])=>hRow(l,hSerK(days,ks),u,rc('#3d9be9'),null,pfx)).join('');
 el.innerHTML=`${pfx==='dev:'?gapHtml(days):''}<div class="kpis">${tiles.join('')}</div>
 <p class="note">Fonti: ${esc(srcs.join(' · ')||'—')} · ultimo dato ${last.day}</p>
 ${hCat('Sonno',sel.sleepMin!=null?hmFmt(sel.sleepMin)+(sel.sleepEff!=null?' · efficienza '+Math.round(sel.sleepEff)+'%':''):'',sonnoIn,true)}
 ${hCat('Recupero',last.readiness!=null?'Readiness '+Math.round(last.readiness):(last.hrv!=null?'HRV '+Math.round(last.hrv)+' ms':''),recIn,false)}
 ${hCat('Cuore e parametri vitali',last.rhr!=null?'FC riposo '+Math.round(last.rhr)+' bpm':'',cuoreIn,false)}
 ${hCat('Attività',last.steps!=null?Number(last.steps).toLocaleString('it-IT')+' passi':'',attIn,false)}
 ${hCat('Corpo',last.weight!=null?last.weight+' kg':'',corpoIn,false)}
 <p class="note" style="margin-top:10px"><b>Ultimi 14 giorni</b></p>${tbl(days)}
 <div style="margin-top:8px"><button class="btn ghost" type="button" onclick="location.hash='#dispositivi'">Apri Dispositivi</button></div>`}

function applyLive(){if(!ensureS())return;if(window.HDSYNC)window.HDSYNC();const W={};Object.keys(S.wd).forEach(k=>(S.wd[k]||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)}));(S.csv||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)});(S.man||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)});
 const days=Object.values(W).sort((a,b)=>a.day<b.day?-1:1),last=k=>{for(let i=days.length-1;i>=0;i--)if(days[i][k]!=null)return days[i];return null};
 const avg=(k,n)=>{const v=days.slice(-n-1,-1).map(d=>d[k]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
 const hasW=Object.keys(S.wd).some(k=>k!=='withings'&&(S.wd[k]||[]).length);
 if(hasW){const r=last('readiness')||last('recovery'),v=r?(r.readiness??r.recovery):null,K2=[];
  const add=(k,lab,f,dlt)=>{const d=last(k);if(!d)return;const a=avg(k,7),df=a!=null?d[k]-a:null;K2.push([lab,f(d[k]),df==null?'':dlt(df),df==null?'':(df>=0)===(k!=='rhr')?'up':'dn'])};
  add('sleepMin','Sonno',fmtMin,x=>(x>=0?'+':'−')+Math.abs(Math.round(x))+' min vs 7 gg');add('hrv','HRV notturna',v=>v+' ms',x=>(x>=0?'+':'−')+Math.abs(Math.round(x))+' vs media');add('rhr','Frequenza a riposo',v=>v+' bpm',x=>(x>=0?'+':'−')+Math.abs(Math.round(x)));
  add('strain','Strain',v=>nf(v,1),x=>(x>=0?'+':'−')+nf(Math.abs(x),1));add('steps','Passi',v=>nf(v),x=>(x>=0?'+':'−')+nf(Math.abs(Math.round(x))));add('weight','Peso',v=>nf(v,1)+' kg',x=>(x>=0?'+':'−')+nf(Math.abs(x),1));
  if(K2.length)$('kpis').innerHTML=K2.map(k=>`<div class="kpi"><small>${k[0]}</small><b>${esc(k[1])}</b> <em class="${k[3]}">${esc(k[2])}</em></div>`).join('');
  if(v!=null){ring(v,r.readiness!=null?'readiness Oura':'recovery Whoop');$('oH').textContent=`Oggi recupero ${v>=70?'buono':v>=50?'nella media':'basso'}`}
  const day0=['hrv','rhr','sleepMin','steps','strain'].some(k=>last(k));$('ring').hidden=v==null&&!day0;if(v==null&&day0)ring(null,'recupero non disponibile');if(!K2.length)$('kpis').innerHTML=''; /* r358 (Federica #38): senza un recupero vero l'anello non mostra il 78 di esempio: resta vuoto se c'è un dispositivo, sparisce se ci sono solo le pesate */
  $('oDemo').hidden=true;$('oSrc').textContent='Fonti: '+(DV.filter(d=>(S.wd[d.k]||[]).length).map(d=>d.n).concat(S.csv.length?['bilancia (CSV)']:[]).join(', ')||'dati già salvati')+'. Dati reali.'}
 const sc=days.filter(d=>d.weight);if(sc.length){const wk={};let lf=null;sc.forEach(d=>{const dt=new Date(d.day+'T12:00'),mo=new Date(dt-((dt.getDay()+6)%7)*864e5).toISOString().slice(0,10);if(d.fat)lf=d.fat;wk[mo]=[d.weight,d.fat||lf||((S.pr||[])[(S.pr||[]).length-1]||[0,20])[1],d.water,d.visceral]});
  S.pr=Object.keys(wk).sort().slice(-16).map(k=>wk[k]);S.prReal=1;save();$('pDemo').hidden=true;$('pSub').textContent=`${S.pr.length} settimane dalla bilancia, ultima misurazione della settimana.`;draw();dispatchEvent(new Event('pr'))}renderHealth()}
try{initDevices()}catch(e){console.error('[devices]',e);paintStatic(e)}


/* Pesate in automatico ad app chiusa (app Android build 17): il telefono riceve una chiave sua (rpc hc_key_new)
   e in sottofondo manda a Meridian le misure del corpo lette da Health Connect (rpc hc_push). */
window.HCBG=(()=>{const SBU='https://cprxonxsgbtfdvszyais.supabase.co',ANON='sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ';
 const can=()=>!!(window.NATIVE&&NATIVE.has('hcbg'));const uid=()=>window.DC&&DC.me&&DC.me.id;const LK='hcbg2:uid';let st=null,busy=0,offP=null,redo=0;
 const hm=t=>{try{return new Date(t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}catch(e){return''}};
 function note(){if(!st)return'Pesate automatiche: controllo…';if(!st.on)return st.err?'Pesate automatiche non attive: '+st.err:'Pesate automatiche non attive.';
  return 'Pesate automatiche attive: ogni pesata che arriva in Health Connect entra in Meridian da sola, anche ad app chiusa (controllo ogni 15 minuti circa).'+(st.at?' Ultimo controllo '+hm(st.at)+'.':'')+(st.err?' Ultimo errore: '+st.err:'')}
 const bat=()=>!!(window.NATIVE&&NATIVE.has('hcbat'));
 const stale=()=>st&&st.on&&st.at&&Date.now()-new Date(st.at)>75*60e3;
 const paint=()=>{const e=document.getElementById('hcbgNote');if(!e)return;e.textContent=note();
  if(st&&st.on&&stale())e.insertAdjacentHTML('beforeend',' <b>Il telefono non controlla da più di un\'ora: Android sta fermando Meridian ad app chiusa.</b>');
  if(st&&st.on&&bat())e.insertAdjacentHTML('beforeend','<br><button type="button" class="btn ghost" data-hcbat style="margin-top:6px">Consenti ad app chiusa</button> <span class="note">Apre le impostazioni di Meridian: Batteria → Senza restrizioni.</span>')};
 document.addEventListener('click',ev=>{if(ev.target.closest&&ev.target.closest('[data-hcbat]'))NATIVE.call('hc-bg-battery',{},8000).catch(()=>{})});
 async function refresh(){if(!can())return;try{st=await NATIVE.call('hc-bg-status',{},8000)}catch(e){st={on:false,err:e.message}}paint();if(window.STARFIT)STARFIT.refresh();
  /* r362: la chiave del telefono non esiste più sul server (scollegato altrove): se ne fa una nuova, una volta per apertura */
  if(!redo&&st&&/chiave non valida/i.test(st.err||'')&&uid()&&S.hcOn){redo=1;localStorage.removeItem(LK);busy=0;on(false)}}
 async function on(loud){if(!can()||busy)return;const u=uid();if(!u||!window.DC.sb)return;busy=1;try{if(offP)await offP.catch(()=>{});
  if(localStorage.getItem(LK)!==u){const r=await DC.sb.rpc('hc_key_new',{p_device:'android'});if(r.error){st={on:false,err:/hc_key_new|function/.test(r.error.message)?'in arrivo con il prossimo aggiornamento.':r.error.message};paint();return}
   const res=await NATIVE.call('hc-bg-on',{key:r.data,sb:SBU,anon:ANON},60000);if(!res.ok)throw new Error(res.error||'non riuscito');localStorage.setItem(LK,u);
   if(loud){const t=document.getElementById('toast');if(t){t.textContent=res.bg===false?'Pesate automatiche attive. Per riceverle anche ad app chiusa consenti "accesso in background" in Health Connect.':'Pesate automatiche attive: da ora ogni pesata arriva da sola.';t.hidden=false;setTimeout(()=>t.hidden=true,6000)}}}
  await refresh()}catch(e){st={on:false,err:e.message};paint()}finally{busy=0}}
 function off(){if(!can())return Promise.resolve();localStorage.removeItem(LK);st={on:false};paint();offP=(async()=>{try{window.DC&&DC.sb&&DC.me&&await DC.sb.rpc('hc_key_off')}catch(e){}try{await NATIVE.call('hc-bg-off',{},8000)}catch(e){}})();return offP}
 // cambio account sullo stesso telefono: la chiave del vecchio account si spegne
 addEventListener('dc-auth',()=>{if(!can())return;const u=uid(),old=localStorage.getItem(LK);if(u&&old&&old!==u){localStorage.removeItem(LK);NATIVE.call('hc-bg-off',{},8000).catch(()=>{})}else if(u&&sOk()&&S.hcOn)on(false)});
 return{on,off,refresh,note,get st(){return st}}})();
