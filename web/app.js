function rc(c){return window.TH?window.TH.rc(c):c}
function rcN(n){return parseInt(rc('#'+n.toString(16).padStart(6,'0')).slice(1),16)}
addEventListener('dc-theme',()=>{try{if(typeof mapDraw==='function'&&S.map&&$('mOut').innerHTML)mapDraw()}catch(e){}});
document.head.insertAdjacentHTML('beforeend','<style>'+".tlhd{display:flex;justify-content:space-between;align-items:baseline;gap:8px 16px;flex-wrap:wrap;margin-bottom:14px}\n.tsum{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px}.tsum>div{background:var(--ice);border-radius:12px;padding:10px 12px}.tsum small{display:block;font-size:12px;color:var(--mut)}.tsum b{font-size:15px;line-height:1.3;display:block}.tsum .tpb .bar{margin-top:8px}\n.tl{--lb:150px;overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--bg);scrollbar-width:thin}\n.tl-in{position:relative}\n.tl-r{display:flex;border-bottom:1px solid var(--line)}.tl-r:last-child{border-bottom:0}\n.tl-l{position:sticky;left:0;z-index:4;width:var(--lb);flex:none;background:var(--bg);display:flex;align-items:center;gap:8px;padding:0 12px;font-size:14px;font-weight:700;border-right:1px solid var(--line);line-height:1.2}\n.tl-l i{width:10px;height:10px;border-radius:3px;flex:none}\n.tl-t{position:relative;flex:1;height:52px}\n.tg{background-image:linear-gradient(to right,color-mix(in srgb,var(--line) 70%,transparent) 1px,transparent 1px)}\n.th{height:50px;background:var(--ice2)}.tl-h .tl-l{background:var(--ice2)}\n.tmr,.twr{position:absolute;left:0;right:0;height:24px}.tmr{top:2px}.twr{top:26px}\n.tm{position:absolute;top:0;height:22px;display:flex;align-items:center;padding-left:8px;font-size:12px;font-weight:800;text-transform:capitalize;color:var(--ink);border-left:2px solid var(--blu);white-space:nowrap;overflow:hidden}\n.tw{position:absolute;top:0;height:22px;display:grid;place-content:center;font-size:11px;color:var(--mut);font-variant-numeric:tabular-nums}.tw.on{color:var(--tx-onacc,#fff);background:#e5484d;border-radius:6px;font-weight:800}\n.tph{height:58px}\n.tp{position:absolute;top:8px;bottom:8px;border:1.5px solid var(--line);background:var(--ice2);border-radius:10px;display:flex;align-items:center;gap:6px;padding:0 10px;overflow:hidden;color:var(--ink);font-size:13px;text-align:left;margin:0 2px}\n.tp b{flex:none;font-size:12px;background:var(--blk);color:var(--tx-onacc,#fff);border-radius:6px;padding:1px 6px}.tp span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}\n.tp.now{background:var(--ice);border-color:var(--blu)}.tp.now b{background:var(--blu)}.tp.fut{border-style:dashed}.tp.sel{box-shadow:0 0 0 2px var(--blu)}\n.tb{position:absolute;top:9px;bottom:9px;border:0;border-radius:99px;padding:0 12px;display:flex;align-items:center;gap:6px;overflow:hidden;font-size:12.5px;font-weight:700;color:var(--ct);background:linear-gradient(90deg,var(--c1),var(--c2));box-shadow:0 2px 8px color-mix(in srgb,var(--c1) 30%,transparent);transition:transform .15s}\n.tb:hover{transform:translateY(-1px)}.tb span{position:relative;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tb svg{position:relative;width:14px;height:14px;flex:none}\n.tb.done{opacity:.55}.tb.fut{background:color-mix(in srgb,var(--c2) 14%,var(--bg));color:var(--ink);box-shadow:none;outline:1.5px dashed color-mix(in srgb,var(--c1) 60%,transparent);outline-offset:-1.5px}\n.tb.now{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--c2),0 4px 14px color-mix(in srgb,var(--c1) 45%,transparent)}\n.tb.now i{position:absolute;left:0;top:0;bottom:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.28) 0 6px,rgba(255,255,255,.1) 6px 12px)}\n.tst{height:44px}\n.td{position:absolute;top:50%;width:14px;height:14px;transform:translate(-50%,-50%) rotate(45deg);border:2px solid var(--blu);background:var(--bg);border-radius:3px;padding:0;z-index:1}\n.td.sm{width:9px;height:9px;border-width:1.5px;border-color:var(--mut)}.td.ok{background:var(--blu);border-color:var(--blu)}.td.sm.ok{background:var(--mut)}\n.td::before{content:\"\";position:absolute;inset:-12px}\n.tl-now{position:absolute;top:0;bottom:0;width:0;border-left:2px solid #e5484d;z-index:3;pointer-events:none}\n.tl-now span{position:absolute;bottom:4px;left:-1px;transform:translateX(-50%);background:#e5484d;color:var(--tx-onacc,#fff);font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;white-space:nowrap}\n.tleg{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:12px;font-size:13px;color:var(--mut)}.tleg span{display:flex;align-items:center;gap:6px}\n.lg{width:26px;height:12px;border-radius:99px;display:inline-block}.lg.done{background:var(--blu);opacity:.55}.lg.now{background:linear-gradient(90deg,var(--blu2),var(--blu));box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--cry)}.lg.fut{outline:1.5px dashed var(--blu);outline-offset:-1.5px;background:var(--ice)}.lg.dia{width:11px;height:11px;border-radius:2px;transform:rotate(45deg);border:2px solid var(--blu)}\n@media(max-width:600px){.tl{--lb:118px}.tl-l{font-size:12px;padding:0 8px}.tsum{grid-template-columns:1fr 1fr}}\n@media(prefers-reduced-motion:reduce){.tb{transition:none}}\n"+'</style>');
{
const I={
dashboard:'<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
piani:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
idee:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
abbonamento:'<rect x="3" y="6" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M7 15h4" fill="none" stroke="currentColor" stroke-width="2"/>',
bacheca:'<path d="M4 4h16v13H4zM8 21h8M12 17v4M7 8h10M7 12h6" fill="none" stroke="currentColor" stroke-width="2"/>',
community:'<circle cx="7" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 19c.8-3 2.8-5 5-5s4.2 2 5 5c.8-3 2.8-5 5-5s4.2 2 5 5" fill="none" stroke="currentColor" stroke-width="2"/>',
anamnesi:'<path d="M8 3h8v3H8zM6 5H5v16h14V5h-1M8 11h8M8 15h5" fill="none" stroke="currentColor" stroke-width="2"/>',
oggi:'<path d="M3 12l9-8 9 8M5 10v10h14V10" fill="none" stroke="currentColor" stroke-width="2"/>',
mappa:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
allenamento:'<path d="M2 12h3M19 12h3M5 8v8M19 8v8M8 6v12M16 6v12M8 12h8" fill="none" stroke="currentColor" stroke-width="2"/>',
nutrizione:'<path d="M7 3v8a3 3 0 006 0V3M10 3v18M17 3c-2 2-2 7 0 9v9" fill="none" stroke="currentColor" stroke-width="2"/>',
integrazione:'<rect x="4" y="8" width="16" height="8" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8" stroke="currentColor" stroke-width="2"/>',
progressi:'<path d="M3 20h18M5 16l5-5 4 3 6-7" fill="none" stroke="currentColor" stroke-width="2"/>',
checkin:'<path d="M5 4h14v16H5zM9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="2"/>',
messaggi:'<path d="M3 6h18v11H8l-5 4zM7 10h10M7 13h6" fill="none" stroke="currentColor" stroke-width="2"/>',
coach:'<path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2"/>',
dispositivi:'<rect x="7" y="3" width="10" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v4l2 2" stroke="currentColor" stroke-width="2" fill="none"/>',
clienti:'<circle cx="9" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 20c1-4 4-6 7-6s6 2 7 6M16 4a3.5 3.5 0 010 7M18 14c2 1 3.5 3 4 6" fill="none" stroke="currentColor" stroke-width="2"/>'};
const N={oggi:'Oggi',messaggi:'Messaggi',bacheca:'Bacheca',community:'Community',anamnesi:'Questionari',mappa:'Mappa strategica',allenamento:'Allenamento',nutrizione:'Nutrizione',integrazione:'Integrazione',progressi:'Progressi',checkin:'Check-in',coach:'Coach AI',dispositivi:'Dispositivi',clienti:'Clienti',dashboard:'Dashboard',piani:'Piani',abbonamento:'Abbonamento',idee:'Idee e segnalazioni'};
const ic=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const keys=Object.keys(N);
const S=(()=>{try{return JSON.parse(localStorage.getItem('appsalute')||'{}')}catch(e){return{}}})();
const save=()=>{try{localStorage.setItem('appsalute',JSON.stringify(S))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const DEF=null;

$('side').innerHTML='<div class="brand"><i></i>Davide Coach</div>'+keys.filter(k=>k!=='clienti').map(k=>`<a href="#${k}" data-k="${k}">${ic(k)}${N[k]}</a>`).join('')+`<div class="sep">Area coach</div><a href="#clienti" data-k="clienti">${ic('clienti')}Clienti</a><div class="who">Marco R. · piano Ricomposizione</div>`;
$('tabs').innerHTML=['oggi','messaggi','bacheca','community','anamnesi','mappa','allenamento','nutrizione','progressi','coach','integrazione','checkin','dispositivi','clienti','dashboard','piani','abbonamento','idee'].map(k=>`<a href="#${k}" data-k="${k}">${ic(k)}${N[k]}</a>`).join('');

function route(){const k=keys.includes(location.hash.slice(1))?location.hash.slice(1):'oggi';
 document.querySelectorAll('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+k));
 document.querySelectorAll('[data-k]').forEach(a=>a.classList.toggle('on',a.dataset.k===k));
 if(k==='progressi')draw();if(k==='mappa'&&typeof loadPlansRT==='function')loadPlansRT(true);window.scrollTo(0,0)}
addEventListener('hashchange',route);

/* OGGI */
const C=2*Math.PI*84;
function ring(rec,lab){$('ring').innerHTML=`<svg viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--cry)"/><stop offset=".55" style="stop-color:var(--blu)"/><stop offset="1" style="stop-color:var(--blu2)"/></linearGradient></defs>
<circle cx="100" cy="100" r="84" fill="none" stroke="var(--bg)" stroke-width="16"/>
<circle cx="100" cy="100" r="84" fill="none" stroke="url(#g)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C*rec/100} ${C}" transform="rotate(-90 100 100)"/>
<circle cx="100" cy="100" r="66" fill="none" stroke="var(--line)" stroke-width="1"/></svg><div class="val"><b>${rec}</b><span>${lab||'recupero su 100'}</span></div>`}
ring(78);
const K=[['Sonno','7 h 42 min','+28 min','up'],['HRV notturna','68 ms','+9 vs media','up'],['Frequenza a riposo','52 bpm','−2','up'],['Strain ieri','14,2','alto','dn'],['Passi ieri','9.870','obiettivo 10.000','dn'],['Peso','80,2 kg','−0,3 in 7 gg','up']];
$('kpis').innerHTML=K.map(k=>`<div class="kpi"><small>${k[0]}</small><b>${k[1]}</b> <em class="${k[3]}">${k[2]}</em></div>`).join('');
S.todo=S.todo||{};
const T=[['Allenamento Spinta A','55 min','allenamento'],['Colazione e pranzo da piano','2 di 5 pasti','nutrizione'],['Creatina 5 g','con un pasto qualsiasi','integrazione'],['Check-in settimanale','scade domenica','checkin']];
function todo(){$('todo').innerHTML=T.map((t,i)=>`<div class="row"><button class="chk ${S.todo[i]?'on':''}" data-t="${i}" aria-label="Segna fatto: ${t[0]}"></button><div class="grow"><b>${t[0]}</b><div class="src">${t[1]}</div></div><a class="tag" href="#${t[2]}">Apri</a></div>`).join('')}
todo();$('todo').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;S.todo[b.dataset.t]=!S.todo[b.dataset.t];save();todo()});

/* ALLENAMENTO */
const EX=[['Panca piana bilanciere',3,'6','82,5','2 min 30 s','Scapole addotte, piedi fermi. RPE 8.'],['Military press manubri',3,'8-10','24','2 min','Ultima serie a cedimento tecnico.'],['Croci ai cavi',3,'12-15','15','90 s','Pausa 1 s in allungamento.'],['Alzate laterali',4,'12-15','10','60 s','Ultima serie con stripping.'],['Push down corda',3,'10-12','27,5','75 s','']];
S.w=S.w||{};
$('exs').innerHTML=EX.map((x,i)=>`<div class="ex"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><h3>${x[0]}</h3><span class="tag">${x[1]} × ${x[2]} · rec ${x[4]}</span></div>${x[5]?`<p class="note">${x[5]}</p>`:''}
<table class="sets"><tr><th>Serie</th><th>Kg</th><th>Reps</th><th>RPE</th><th></th></tr>${Array.from({length:x[1]},(_,s)=>{const k=i+'-'+s,v=S.w[k]||{};return `<tr><td>${s+1}</td><td><input type="number" step="0.5" data-k="${k}" data-f="kg" value="${esc(v.kg??x[3].replace(',','.'))}" aria-label="Kg serie ${s+1}"></td><td><input type="number" data-k="${k}" data-f="r" value="${esc(v.r??'')}" placeholder="${x[2]}" aria-label="Ripetizioni"></td><td><input type="number" step="0.5" data-k="${k}" data-f="rpe" value="${esc(v.rpe??'')}" placeholder="8" aria-label="RPE"></td><td><button class="chk ${v.d?'on':''}" data-d="${k}" aria-label="Serie fatta"></button></td></tr>`}).join('')}</table></div>`).join('');
$('exs').addEventListener('input',e=>{const t=e.target;if(!t.dataset.k)return;(S.w[t.dataset.k]=S.w[t.dataset.k]||{})[t.dataset.f]=t.value;save()});
$('exs').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const o=S.w[b.dataset.d]=S.w[b.dataset.d]||{};o.d=!o.d;b.classList.toggle('on',o.d);save()});
$('saveW').onclick=()=>{const n=Object.values(S.w).filter(v=>v.d).length;$('wMsg').textContent=`${n} serie registrate. Il coach le vede subito.`;S.todo[0]=true;save();todo()};

/* NUTRIZIONE */
const MC=[['Kcal',1180,2450,''],['Proteine',96,180,'g'],['Carboidrati',120,270,'g'],['Grassi',38,72,'g']];
$('mac').innerHTML=MC.map(m=>`<div><small class="src">${m[0]}</small><br><b>${m[1]}</b> <span class="src">/ ${m[2]} ${m[3]}</span><div class="bar" style="margin-top:6px"><i style="width:${Math.round(m[1]/m[2]*100)}%"></i></div></div>`).join('');
const ME=[['07:30','Colazione','Yogurt greco 0% 250 g, avena 60 g, mirtilli 100 g, 15 g noci','Alternativa: 3 uova + 2 fette pane integrale + frutto',520],['10:30','Spuntino','Whey 30 g, banana','Alternativa: 150 g fiocchi di latte + 2 gallette',260],['13:00','Pranzo','Riso basmati 90 g, petto di pollo 180 g, zucchine, olio 10 g','Alternativa: pasta 90 g + tonno 160 g',680],['17:30','Pre-allenamento','Pane 80 g, bresaola 70 g','',330],['20:30','Cena','Salmone 200 g, patate 300 g, insalata, olio 10 g','Alternativa: manzo magro 200 g',660]];
S.m=S.m||{0:1,1:1};
{const DEMO={kcal:2450,p:180,c:270,f:72,meals:ME.map(m=>({n:m[1],t:m[0],kcal:m[4],note:m[2]}))};
 const fill=P=>{const tot=P.meals.reduce((a,m)=>a+(+m.kcal||0),0)||1;return P.meals.map(m=>({...m,p:m.p??Math.round(P.p*m.kcal/tot),c:m.c??Math.round(P.c*m.kcal/tot),f:m.f??Math.round(P.f*m.kcal/tot)}))};
 const dOf=P=>P&&window.PLANS&&PLANS.dayOf?PLANS.dayOf(P):P;
 const eff=P=>{if(!P||!window.PROG)return P;const info=PROG.planInfo(P.start,P.nweeks||1);if(!(P.nweeks>1)||!Array.isArray(P.weeks))return{...P,_info:info};const k=PROG.wkSel('meal',P.start,P.nweeks),w=P.weeks[k];if(!w)return{...P,_info:info};return{...P,p:w.p,c:w.c,f:w.f,kcal:w.kcal,meals:PROG.mealsForWeek(P,w),_wk:k,_brk:w.brk,_info:info}};
 let cur=+(S.rcM??2);const plan=()=>S.myPlan&&!S.myPlan.off?eff(dOf(S.myPlan)):DEMO;const ML=()=>fill(plan());
 const mk=()=>{const L=ML();if(cur>=L.length)cur=0;const P=plan();
  $('nConn').innerHTML=S.myPlan?`<div class="c ice" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 14px;margin-bottom:10px"><b>${S.myPlan.off?'Piano concluso dal coach':P._info&&P._info.state==='future'?'Piano programmato · inizia il '+P._info.startLbl:'Collegato al tuo piano alimentare'}</b><span class="src">${S.myPlan.off?'resta nello storico del percorso':P.kcal+' kcal · '+P.p+' P · '+P.c+' C · '+P.f+' F'}${S.myPlanAt?' · aggiornato '+new Date(S.myPlanAt).toLocaleDateString('it-IT'):''}</span><span style="margin-left:auto;display:flex;gap:6px"><button type="button" class="chip" id="nUpd">Aggiorna</button><button type="button" class="chip" id="nOff">Scollega</button></span></div>`
   :`<div class="c" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;margin-bottom:10px"><button type="button" class="btn" id="nCon">Connetti al tuo Piano Alimentare</button><span class="src" style="flex:1;min-width:200px">Le kcal e i macro di ogni pasto del piano che ti ha preparato il coach diventano il target del ricettario: tutte le ricette si adattano da sole.</span></div>`;
  $('nMeal').innerHTML=L.map((m,i)=>`<button type="button" class="chip" data-i="${i}" style="${i===cur?'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)':''}">${esc(m.n)} · ${m.kcal} kcal</button>`).join('');
  if($('nCon'))$('nCon').onclick=connect;if($('nUpd'))$('nUpd').onclick=connect;if($('nOff'))$('nOff').onclick=()=>{delete S.myPlan;delete S.myPlanAt;save();mk();$('rcF').src=src();planView()}};
 const src=()=>{const L=ML(),m=L[cur]||L[0];const pl=encodeURIComponent(JSON.stringify(L.map(x=>({n:x.n,kcal:x.kcal,p:x.p,c:x.c,f:x.f}))));return `/ricettario/?embed=1&kcal=${m.kcal}&p=${m.p}&c=${m.c}&f=${m.f}&lab=${encodeURIComponent(m.n)}&plan=${pl}`};
 async function connect(){const D=window.DC;
  if(!D||!D.sb){toast('Un attimo, sto caricando il tuo account…');return}
  if(!D.me){toast('Prima entra con il tuo account cliente nella sezione Messaggi, poi torna qui.');S.wantPlan=1;save();location.hash='#messaggi';return}
  if(D.prof&&D.prof.role==='pro'){toast('Sei entrato come professionista: il piano si carica per ogni cliente da Messaggi → Piano alimentare.');return}
  const{data,error}=await D.sb.from('meal_plans').select('plan,updated_at').eq('client_id',D.me.id).maybeSingle();
  if(error){toast('Collegamento non riuscito: '+error.message);return}
  if(!data){toast('Il tuo coach non ha ancora caricato il piano alimentare. Appena lo fa, ricevi un messaggio in chat.');return}
  if(data.plan&&data.plan.off){S.myPlan=data.plan;S.myPlanAt=data.updated_at;delete S.wantPlan;save();mk();planView();toast('Il tuo piano alimentare è stato concluso dal coach');return}
  S.myPlan=data.plan;S.myPlanAt=data.updated_at;delete S.wantPlan;save();cur=0;mk();$('rcF').src=src();planView();toast(data.plan&&window.PROG&&PROG.planInfo(data.plan.start,data.plan.nweeks||1).state==='future'?'Piano collegato: parte il '+PROG.planInfo(data.plan.start,data.plan.nweeks||1).startLbl+', intanto vedi l\'anteprima':'Piano collegato: le ricette ora seguono i tuoi pasti')}
 function planView(){const off=S.myPlan&&S.myPlan.off;const P=S.myPlan&&!off?eff(dOf(S.myPlan)):null;if(P){const td=new Date().toISOString().slice(0,10);if(S.mDay!==td){S.m={};S.mDay=td;save()}}$('nDemo').hidden=!!P||!!off;
  if(off){$('mac').parentNode.hidden=true;$('nTit').textContent='Piano alimentare';if($('nWk'))$('nWk').innerHTML='';$('nSub').textContent='Al momento non hai un piano alimentare attivo: il coach ha concluso il precedente. Lo trovi nello storico del tuo percorso, nella Mappa strategica.';$('meals').innerHTML='';return}
  if(!P){$('mac').parentNode.hidden=false;$('mac').innerHTML=MC.map(m=>`<div><small class="src">${m[0]}</small><br><b>${m[1]}</b> <span class="src">/ ${m[2]} ${m[3]}</span><div class="bar" style="margin-top:6px"><i style="width:${Math.round(m[1]/m[2]*100)}%"></i></div></div>`).join('');$('nTit').textContent='Piano alimentare, giorno di allenamento';$('nSub').textContent='2.450 kcal. Spunta i pasti fatti, le alternative sono già calcolate sugli stessi macro.';meals();return}
  const L=fill(P),sk=P.show_kcal!==false,sm=P.show_macros!==false,mo=P.mode==='macros';$('nTit').textContent=mo?'I tuoi macro del giorno':'Il tuo piano alimentare';
  const wk=P._brk?'Settimana di pausa: calorie piene. ':'';if(!$('nWk')){$('nTit').insertAdjacentHTML('afterend','<div id="nWk"></div>');$('nPiano').setAttribute('data-wkarea','')}$('nWk').innerHTML=window.PROG&&P.nweeks>1?PROG.wkBar('meal',P.start,P.nweeks):'';
  const inf=P._info||{}, ph=window.PROG?PROG.mealPhase(S.myPlan,Math.max(inf.wk||0,0)):'';
  const stTxt=inf.state==='future'?`📅 Piano programmato: inizia il ${inf.startLbl} (${inf.inDays===1?'domani':'tra '+inf.inDays+' giorni'}), ${inf.n} settimane fino al ${inf.endLbl}. Qui sotto vedi l'anteprima della settimana 1. `:inf.state==='done'?`Programma concluso il ${inf.endLbl}: qui sotto l'ultima settimana. `:'';
  $('nSub').textContent=stTxt+wk+(ph?`Fase: ${ph}. `:'')+(sk||sm?[sk?`${P.kcal} kcal al giorno`:'',sm?`${P.p} g proteine, ${P.c} g carboidrati, ${P.f} g grassi`:''].filter(Boolean).join(': ')+'. ':'')+(mo?'Componi i pasti come preferisci e registrali nel Diario.':inf.state==='future'?'Puoi già guardare pasti e ricette per organizzarti.':'Spunta i pasti fatti.');
  const mc=[sk&&['Kcal',P.kcal,''],sm&&['Proteine',P.p,'g'],sm&&['Carboidrati',P.c,'g'],sm&&['Grassi',P.f,'g']].filter(Boolean);
  $('mac').parentNode.hidden=!mc.length;$('mac').innerHTML=mc.map(m=>`<div><small class="src">${m[0]}</small><br><b>${m[1]}</b> <span class="src">${m[2]} al giorno</span></div>`).join('');
  const nums=m=>[sk?`${m.kcal} kcal`:'',sm?`${m.p} P · ${m.c} C · ${m.f} F`:''].filter(Boolean).join(' · ');
  $('meals').innerHTML=(!mo&&window.PLANS&&PLANS.dayBar?PLANS.dayBar(S.myPlan):'')+(mo?`<p style="margin:0">Il coach ti ha dato i totali del giorno, senza pasti fissi. <button type="button" class="chip" id="nGoDia">Apri il Diario</button></p>`:window.LOOK?LOOK.meals(L,{done:i=>!!S.m[i],nums,body:(m,i)=>window.PLANS&&PLANS.cliMeal?PLANS.cliMeal(m,i):''}):L.map((m,i)=>`<div class="row"><button class="chk ${S.m[i]?'on':''}" data-m="${i}" aria-label="Pasto fatto"></button><div style="width:56px;font-weight:700;white-space:nowrap">${esc(m.t||'')}</div><div class="grow"><b>${esc(m.n)}</b> <span class="src">${nums(m)}</span>${window.PLANS&&PLANS.cliMeal?PLANS.cliMeal(m,i):(m.foods||[]).length?(()=>{const r=m.fk&&m.kcal&&Math.abs(m.kcal/m.fk-1)>.02?m.kcal/m.fk:1;return`<div class="mfL">${m.foods.map(x=>`<div>${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:`<span class="ic">${window.FOODICO?FOODICO(x):'🍽️'}</span>`}<span><b>${esc(x.name||x.n)}</b>${x.brand?' · '+esc(x.brand):''} <small>${Math.round(x.g*r/(r===1?1:5))*(r===1?1:5)} g</small></span></div>`).join('')}${r!==1?'<small>Grammi adattati alla settimana in corso</small>':''}</div>`})():''}${m.note?`<div>${esc(m.note)}</div>`:''}<div><button type="button" class="chip" data-rc="${i}" style="margin-top:6px">Ricette per questo pasto</button></div></div></div>`).join(''));
  if($('nGoDia'))$('nGoDia').onclick=()=>show('dia')}
 const show=n=>{$('nSeg').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.n===n));$('nPiano').hidden=n!=='piano';$('nRic').hidden=n!=='ric';if($('nDia'))$('nDia').hidden=n!=='dia';if(n==='dia')dispatchEvent(new Event('dc-diary'));if(n==='ric'){mk();if(!$('rcF').getAttribute('src'))$('rcF').src=src()}};
 $('nSeg').onclick=e=>{const b=e.target.closest('[data-n]');if(b)show(b.dataset.n)};
 $('nMeal').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;cur=+b.dataset.i;S.rcM=cur;save();mk();$('rcF').src=src()};
 $('meals').addEventListener('click',e=>{const b=e.target.closest('[data-rc]');if(!b)return;cur=+b.dataset.rc;S.rcM=cur;save();show('ric');mk();$('rcF').src=src()});
 addEventListener('dc-auth',()=>{const D=window.DC;if(S.wantPlan&&D&&D.me&&D.prof&&D.prof.role==='client'){connect()}else if(S.myPlan&&D&&D.me&&D.prof&&D.prof.role==='client'){D.sb.from('meal_plans').select('plan,updated_at').eq('client_id',D.me.id).maybeSingle().then(({data})=>{if(data&&data.updated_at!==S.myPlanAt){S.myPlan=data.plan;S.myPlanAt=data.updated_at;save();mk();planView()}})}});
 window.__planView=planView;addEventListener('dc-week',e=>{if(e.detail.key==='meal'){planView();mk()}});window.NUTRI={plan:()=>S.myPlan&&!S.myPlan.off?eff(dOf(S.myPlan)):null,meals:()=>S.myPlan&&!S.myPlan.off?fill(eff(dOf(S.myPlan))):[],eff,fill,show:n=>show(n)};
 window.__planRefresh=()=>{const D=window.DC;if(!D||!D.sb||!D.me||!D.prof||D.prof.role!=='client')return;D.sb.from('meal_plans').select('plan,updated_at').eq('client_id',D.me.id).maybeSingle().then(({data})=>{if(!data){if(S.myPlan){delete S.myPlan;delete S.myPlanAt;save();mk();planView()}return}if(data.updated_at!==S.myPlanAt){S.myPlan=data.plan;S.myPlanAt=data.updated_at;save();mk();planView()}})};setTimeout(planView,0);
}
function meals(){$('meals').innerHTML=ME.map((m,i)=>`<div class="row"><button class="chk ${S.m[i]?'on':''}" data-m="${i}" aria-label="Pasto fatto"></button><div style="width:56px;font-weight:700;white-space:nowrap">${m[0]}</div><div class="grow"><b>${m[1]}</b> <span class="src">${m[4]} kcal</span><div>${m[2]}</div>${m[3]?`<div class="src">${m[3]}</div>`:''}</div></div>`).join('')}
meals();$('meals').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;S.m[b.dataset.m]=!S.m[b.dataset.m];save();(window.__planView||meals)()});

/* INTEGRAZIONE */
const SU=[['Creatina monoidrato','5 g','ogni giorno, con un pasto',97],['Vitamina D3','2.000 UI','a colazione, rivedere con esami a marzo',90],['Omega 3 (EPA+DHA)','2 g','a cena',83],['Whey isolate','30 g','solo se non arrivi a 180 g di proteine',70],['Caffeina','200 mg','30 min prima dell\'allenamento, mai dopo le 16',100]];
S.s=S.s||{};
function supps(){$('supps').innerHTML='<h2>Oggi</h2>'+SU.map((s,i)=>`<div class="row"><button class="chk ${S.s[i]?'on':''}" data-s="${i}" aria-label="Preso"></button><div class="grow"><b>${s[0]}</b> <span class="tag">${s[1]}</span><div class="src">${s[2]}</div></div></div>`).join('')}
supps();$('supps').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;S.s[b.dataset.s]=!S.s[b.dataset.s];save();supps()});
$('adh').innerHTML=SU.map(s=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between"><span>${s[0]}</span><b>${s[3]}%</b></div><div class="bar"><i style="width:${s[3]}%"></i></div></div>`).join('');

/* PROGRESSI */
S.pr=S.pr||[[83.6,18.9],[83.2,18.6],[82.9,18.3],[82.7,18.1],[82.1,17.7],[81.9,17.4],[81.6,17.2],[81.2,16.9],[81.0,16.6],[80.8,16.3],[80.5,16.1],[80.2,15.8]];
const chart=$('chart');
function draw(){const W=chart.clientWidth,H=chart.clientHeight;if(!W)return;const p=S.pr,pl=40,pr=44,pt=14,pb=26,n=p.length;
 const w=p.map(v=>v[0]),f=p.map(v=>v[1]);const wl=Math.floor(Math.min(...w)-1),wh=Math.ceil(Math.max(...w)+1),fl=Math.floor(Math.min(...f)-1),fh=Math.ceil(Math.max(...f)+1);
 const x=i=>pl+(W-pl-pr)*i/Math.max(n-1,1),yw=v=>pt+(H-pt-pb)*(1-(v-wl)/(wh-wl)),yf=v=>pt+(H-pt-pb)*(1-(v-fl)/(fh-fl));
 let g='';for(let k=0;k<=4;k++){const yy=pt+(H-pt-pb)*k/4;g+=`<line x1="${pl}" x2="${W-pr}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${pl-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--blu2)">${(wh-(wh-wl)*k/4).toFixed(0)}</text><text x="${W-pr+6}" y="${yy+4}" font-size="12" fill="var(--mut)">${(fh-(fh-fl)*k/4).toFixed(0)}%</text>`}
 const step=W<520?3:1;for(let i=0;i<n;i+=step)g+=`<text x="${x(i)}" y="${H-6}" text-anchor="middle" font-size="12" fill="var(--mut)">S${i+1}</text>`;
 const lw=p.map((v,i)=>`${x(i)},${yw(v[0])}`).join(' '),lf=p.map((v,i)=>`${x(i)},${yf(v[1])}`).join(' ');
 chart.innerHTML=g+`<polygon points="${x(0)},${H-pb} ${lw} ${x(n-1)},${H-pb}" fill="var(--blu)" opacity=".08"/><polyline points="${lw}" fill="none" stroke="var(--blu)" stroke-width="3"/><polyline points="${lf}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>`+p.map((v,i)=>`<circle cx="${x(i)}" cy="${yw(v[0])}" r="3.5" fill="var(--blu)"/>`).join('');
 const L=p[n-1],F=p[0],lean=v=>v[0]*(1-v[1]/100);
 $('comp').innerHTML=[['Peso',L[0].toFixed(1)+' kg',(L[0]-F[0]).toFixed(1)+' kg'],['Massa grassa',L[1].toFixed(1)+' %',(L[1]-F[1]).toFixed(1)+' pt'],['Massa magra',lean(L).toFixed(1)+' kg',(lean(L)-lean(F)>=0?'+':'')+(lean(L)-lean(F)).toFixed(1)+' kg'],['Acqua corporea',L[2]!=null?L[2].toFixed(1)+(L[2]<80&&L[2]>30?' %':' kg'):S.prReal?'n.d.':'58,4 %',L[2]!=null&&F[2]!=null?(L[2]-F[2]).toFixed(1):'stabile'],['Grasso viscerale',L[3]!=null?String(L[3]):S.prReal?'n.d.':'7',L[3]!=null&&F[3]!=null?String(L[3]-F[3]):'−1']].map(k=>`<div class="kpi"><small>${k[0]}</small><b>${k[1].replace('.',',')}</b> <em class="src">${k[2].replace('.',',')} da S1</em></div>`).join('')}
const ro=new ResizeObserver(draw);ro.observe(chart);
$('addM').onclick=()=>{const a=parseFloat($('inW').value),b=parseFloat($('inF').value);if(a>30&&a<300&&b>2&&b<70){S.pr.push([a,b]);if(S.pr.length>16)S.pr.shift();save();draw()}};

/* CHECK-IN */
const Q=[['Energia durante la settimana',7],['Qualità del sonno',6],['Fame',4],['Stress',5],['Aderenza al piano alimentare',8]];
$('ckq').innerHTML=Q.map((q,i)=>`<label style="display:block;margin-bottom:12px">${q[0]}: <b id="qv${i}">${q[1]}</b>/10<input type="range" min="1" max="10" value="${q[1]}" data-q="${i}"></label>`).join('');
$('ckq').addEventListener('input',e=>{const t=e.target;if(t.dataset.q)$('qv'+t.dataset.q).textContent=t.value});
$('ckf').addEventListener('submit',e=>{e.preventDefault();$('ckMsg').textContent='Inviato. Risposta del coach entro 24 ore.';S.todo[3]=true;save();todo()});

/* DISPOSITIVI: collegamenti reali (OAuth su server) + import CSV bilance */
const APPURL='https://app-salute-davide.vercel.app';
const DV=[
 {k:'oura',ic:'OU',n:'Oura Ring',d:'Sonno e fasi, readiness, HRV, FC a riposo e notturna, SpO2, temperatura, passi, allenamenti',api:1,pat:1,portal:'cloud.ouraring.com'},
 {k:'fitbit',ic:'FB',n:'Fitbit',d:'Sonno e fasi, HRV, FC a riposo, SpO2, passi, calorie, allenamenti',api:1,portal:'dev.fitbit.com'},
 {k:'whoop',ic:'WH',n:'Whoop',d:'Recovery, strain, HRV, sonno, SpO2, temperatura',api:1,portal:'developer-dashboard.whoop.com'},
 {k:'withings',ic:'WI',n:'Withings (bilance Body e orologi)',d:'Peso, massa grassa, muscolo, acqua, ossa, viscerale, sonno, attività',api:1,portal:'developer.withings.com/dashboard'},
 {k:'polar',ic:'PO',n:'Polar',d:'Allenamenti, FC, sonno, Nightly Recharge',api:1,portal:'admin.polaraccesslink.com'},
 {k:'garmin',ic:'GA',n:'Garmin',d:'Attività, FC, sonno, Body Battery, bilancia Index',note:'Garmin concede l\'accesso ai dati solo alle app approvate nel suo programma partner (Garmin Health API): il collegamento si attiva dopo l\'approvazione. Nel frattempo i dati Garmin arrivano dal telefono (Health Connect / Apple Salute) con l\'app nativa.'},
 {k:'phone',ic:'TEL',n:'Dati salute del telefono',d:'Health Connect su Android, Apple Salute su iPhone: Oura, Garmin, Whoop, Withings, Samsung, Xiaomi e Zepp, Renpho, Eufy, Polar, Fitbit, Apple Watch',nat:1},
 {k:'apple',ic:'AW',n:'Apple Watch e Apple Salute',d:'Passi, FC, allenamenti, VO2max, e ogni bilancia che scrive in Salute',note:'Apple Salute non ha API web e il browser non può leggerla: si collega dall\'app iPhone nativa (versione App Store). Qui la voce è predisposta.'},
 {k:'hc',ic:'HC',n:'Android: Health Connect',d:'Samsung Health, Fitbit, Xiaomi, Huawei, Amazfit, Polar',note:'Health Connect vive sul telefono e il browser non può leggerlo: si collega dall\'app Android nativa. Qui la voce è predisposta.'},
 {k:'csv',ic:'CSV',n:'Qualsiasi bilancia impedenziometrica',d:'Renpho, Xiaomi e Zepp Life, Eufy, Tanita, Omron, Huawei, Garmin Index',note:'Dall\'app della bilancia esporta lo storico in CSV e caricalo qui: peso, grasso, muscolo, acqua e viscerale entrano nei Progressi e nell\'avatar.'}];
let LIVE=false,WS={};S.wd=S.wd||{};S.csv=S.csv||[];
const fmtMin=m=>m==null?'':`${Math.floor(m/60)} h ${String(m%60).padStart(2,'0')} min`;
const nf=(v,d=0)=>v==null?'':Number(v).toLocaleString('it-IT',{maximumFractionDigits:d,minimumFractionDigits:d});
const COLS=[['sleepMin','Sonno',v=>fmtMin(v)],['inBedMin','A letto',v=>fmtMin(v)],['sleepScore','Punteggio sonno',v=>v],['readiness','Readiness',v=>v],['recovery','Recovery',v=>v+'%'],['hrv','HRV',v=>v+' ms'],['rhr','FC riposo',v=>v+' bpm'],['strain','Strain',v=>nf(v,1)],['steps','Passi',v=>nf(v)],['spo2','SpO2',v=>nf(v,1)+' %'],['activeMin','Minuti attivi',v=>v],['weight','Peso',v=>nf(v,1)+' kg'],['fat','Grasso',v=>nf(v,1)+' %'],['muscle','Muscolo',v=>nf(v,1)+' kg'],['water','Acqua',v=>nf(v,1)+(v>30&&v<80?' %':' kg')],['visceral','Viscerale',v=>nf(v)]];
const fx=(v,d=0,u='')=>v==null?null:nf(v,d)+u,pc=(a,b)=>a&&b?' · '+Math.round(a/b*100)+'%':'';
const DET=[['Sonno',d=>[['Sonno effettivo',d.sleepMin!=null&&fmtMin(d.sleepMin)],['Tempo a letto',d.inBedMin!=null&&fmtMin(d.inBedMin)],['Orari',d.bedStart&&d.bedStart+' → '+d.bedEnd],['Veglia',d.awakeMin!=null&&d.awakeMin+' min'],['REM',d.remMin!=null&&fmtMin(d.remMin)+pc(d.remMin,d.sleepMin)],['Leggero',d.lightMin!=null&&fmtMin(d.lightMin)+pc(d.lightMin,d.sleepMin)],['Profondo',d.deepMin!=null&&fmtMin(d.deepMin)+pc(d.deepMin,d.sleepMin)],['Efficienza',fx(d.sleepEff,0,' %')],['FC minima notte',fx(d.sleepHrLow,0,' bpm')],['FC media notte',fx(d.sleepHrAvg,0,' bpm')]]],
 ['Cuore e parametri vitali',d=>[['HRV',fx(d.hrv,0,' ms')],['FC a riposo',fx(d.rhr,0,' bpm')],['FC media / min / max',d.hrAvg!=null&&`${nf(d.hrAvg)} / ${nf(d.hrMin)} / ${nf(d.hrMax)} bpm`],['Ossigeno (SpO2)',fx(d.spo2,1,' %')],['Respirazione',fx(d.resp,1,' atti/min')],['Temperatura cutanea',d.skinTemp!=null&&(d.skinTemp>=0?'+':'−')+nf(Math.abs(d.skinTemp),2)+' °C vs media'],['Temperatura corporea',fx(d.bodyTemp,1,' °C')],['VO2max',fx(d.vo2max,1,' ml/kg/min')],['Pressione',d.bpSys!=null&&`${nf(d.bpSys)}/${nf(d.bpDia)} mmHg`],['Glicemia',fx(d.glucose,0,' mg/dl')]]],
 ['Attività',d=>[['Passi',fx(d.steps)],['Distanza',fx(d.distKm,2,' km')],['Calorie attive',fx(d.activeKcal,0,' kcal')],['Calorie totali',fx(d.totalKcal,0,' kcal')],['Piani saliti',fx(d.floors)],['Dislivello',fx(d.elevM,0,' m')],['Allenamenti',d.workouts],['Minuti di allenamento',fx(d.exMin,0,' min')],['Calorie allenamento',fx(d.exKcal,0,' kcal')]]],
 ['Corpo e alimentazione',d=>[['Peso',fx(d.weight,1,' kg')],['Grasso',fx(d.fat,1,' %')],['Massa magra',fx(d.lean,1,' kg')],['Acqua',fx(d.water,1,' kg')],['Massa ossea',fx(d.bone,1,' kg')],['Altezza',fx(d.height,0,' cm')],['Metabolismo basale',fx(d.bmr,0,' kcal')],['Acqua bevuta',fx(d.hydrL,2,' L')],['Calorie mangiate',fx(d.kcalIn,0,' kcal')],['Proteine / carbo / grassi',d.protIn!=null&&`${nf(d.protIn)} / ${nf(d.carbIn)} / ${nf(d.fatIn)} g`]]]];
function dayDet(d){if(!d)return '';const st=d.hyp&&window.HYPSVG?window.HYPSVG(d.hyp):d.sleepMin&&(d.remMin||d.deepMin||d.lightMin)?`<div class="hbar" title="Fasi del sonno">${[['awakeMin','#f3e9e2','Veglia'],['remMin',rc('#9fd4ff'),'REM'],['lightMin',rc('#3d9be9'),'Leggero'],['deepMin',rc('#1d4f86'),'Profondo']].filter(x=>d[x[0]]).map(x=>`<i style="flex:${d[x[0]]};background:${x[1]}" title="${x[2]} ${d[x[0]]} min"></i>`).join('')}</div><div class="hleg">${[['#f3e9e2','Veglia'],[rc('#9fd4ff'),'REM'],[rc('#3d9be9'),'Leggero'],[rc('#1d4f86'),'Profondo']].map(x=>`<span><i style="background:${x[0]}"></i>${x[1]}</span>`).join('')}</div>`:'';
 return `<div class="hdet"><b>${esc(new Date(d.day+'T12:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'}))}</b>${st}${DET.map(([h,f])=>{const r=f(d).filter(x=>x[1]);return r.length?`<h4>${h}</h4><div class="hgrid">${r.map(x=>`<div><small>${x[0]}</small><span>${esc(x[1])}</span></div>`).join('')}</div>`:''}).join('')}</div>`}
let hSel=null;
function tbl(days){const ds=days.slice(-7).reverse(),cs=COLS.filter(c=>ds.some(d=>d[c[0]]!=null));if(!ds.length)return '<p class="note">Nessun dato negli ultimi 30 giorni. Apri l\'app del dispositivo per sincronizzare, poi Aggiorna.</p>';
 const rich=ds.some(d=>d.inBedMin!=null||d.hrAvg!=null||d.activeKcal!=null),sel=rich?(ds.find(d=>d.day===hSel)||ds.find(d=>d.sleepMin)||ds[0]):null;
 return `<div class="scroll"><table class="dt${rich?' hsel':''}"><tr><th>Giorno</th>${cs.map(c=>`<th class="n">${c[1]}</th>`).join('')}</tr>${ds.map(d=>`<tr${rich?` data-hd="${d.day}" class="${sel&&sel.day===d.day?'on':''}"`:''}><td>${esc(new Date(d.day+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'}))}</td>${cs.map(c=>`<td class="n">${d[c[0]]==null?'':esc(c[2](d[c[0]]))}</td>`).join('')}</tr>`).join('')}</table></div>${rich?'<p class="note" style="margin:6px 0 0">Tocca un giorno per vedere tutti i dettagli.</p>'+dayDet(sel):''}`}
/* Collegamenti server-side (Edge Function wearables): token cifrati sul server, sync automatica ogni 15 minuti.
   Senza accesso (anteprima) resta il vecchio flusso a cookie di /api/wear. */
const WEARFN='https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/wearables';
let WEAR={on:false,prov:{},busy:{}};
async function wearCall(action,extra={}){const D=window.DC;if(!D||!D.sb)throw new Error('accesso richiesto');
 const{data}=await D.sb.auth.getSession();const tok=data.session&&data.session.access_token;if(!tok)throw new Error('accesso richiesto');
 const r=await fetch(WEARFN,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tok,apikey:D.sb.supabaseKey||''},body:JSON.stringify({action,...extra})});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('errore '+r.status));return j}
function metricsToDays(rows){const by={};rows.forEach(r=>{const o=by[r.day]=by[r.day]||{day:r.day,_wk:[]};
 if(r.metric==='workout'){o._wk.push(r)}else if(r.metric==='bedStartMin'){o.bedStart=String(Math.floor(r.value/60)).padStart(2,'0')+':'+String(r.value%60).padStart(2,'0')}
 else if(r.metric==='bedEndMin'){o.bedEnd=String(Math.floor(r.value/60)).padStart(2,'0')+':'+String(r.value%60).padStart(2,'0')}
 else if(r.value!=null)o[r.metric]=+r.value});
 return Object.values(by).sort((a,b)=>a.day<b.day?-1:1).map(o=>{if(o._wk.length){o.exMin=o._wk.reduce((a,r)=>a+(+r.value||0),0)||undefined;o.exKcal=o._wk.reduce((a,r)=>a+((r.raw&&r.raw.kcal)||0),0)||undefined;o.workouts=o._wk.map(r=>((r.raw&&r.raw.activity)||'Allenamento')+(r.value?' '+r.value+' min':'')+(r.raw&&r.raw.kcal?' · '+r.raw.kcal+' kcal':'')).join('; ')}delete o._wk;return o})}
async function loadWear(){const D=window.DC;if(!D||!D.sb||!D.me)return;
 try{const st=await wearCall('status');WEAR.on=true;WEAR.prov={};st.providers.forEach(x=>WEAR.prov[x.provider]=x);
  const from=new Date(Date.now()-60*864e5).toISOString().slice(0,10);
  const{data,error}=await D.sb.from('wearable_metrics').select('provider,metric,value,day,ts,raw').eq('user_id',D.me.id).gte('day',from).order('day',{ascending:true}).limit(5000);
  if(!error&&data){const byP={};data.forEach(r=>(byP[r.provider]=byP[r.provider]||[]).push(r));Object.keys(byP).forEach(k=>S.wd[k]=metricsToDays(byP[k]));save()}
 }catch(e){/* funzione non ancora attiva: resta il flusso precedente */}
 applyLive();devs()}
addEventListener('dc-auth',()=>loadWear());
const fmtSync=t=>t?new Date(t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'mai';
function patForm(d){return `<div class="patbox"><p class="note"><b>Collega il tuo Oura in un minuto, senza registrare nessuna app:</b></p>
<ol class="note" style="margin:6px 0 10px;padding-left:18px">
<li>Apri <a href="https://cloud.ouraring.com/personal-access-tokens" target="_blank" rel="noopener">cloud.ouraring.com/personal-access-tokens</a> e accedi con il tuo account Oura.</li>
<li>Tocca <b>Create New Personal Access Token</b>, dai un nome (es. Davide Coach) e conferma.</li>
<li>Copia il token e incollalo qui sotto, poi tocca Collega.</li></ol>
<div style="display:flex;gap:8px;flex-wrap:wrap"><input type="password" id="pat-${d.k}" placeholder="Incolla il token Oura" autocomplete="off" style="flex:1;min-width:200px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg)">
<button class="btn" data-pat="${d.k}" type="button">Collega</button></div>
<p class="note" style="margin-top:8px">Il token viene cifrato sul server e non si vede più dopo il salvataggio. Puoi revocarlo quando vuoi dalla stessa pagina Oura.</p></div>`}
function devs(){$('devs').innerHTML=DV.map(d=>{let act='',body=`<p class="note">${d.note||''}</p>`;const st=WS[d.k]||{};const wp=WEAR.prov[d.k];
 if(d.api&&WEAR.on){const c=wp&&wp.connection;
  if(c&&c.status==='connected'){act=`<button class="btn ghost" data-sync="${d.k}" type="button">Sincronizza ora</button> <button class="btn ghost" data-off2="${d.k}" type="button">Scollega</button>`;
   body=`<p class="note"><b>Collegato</b> · ultima sincronizzazione: ${fmtSync(c.last_sync_at)}. Si aggiorna da solo ogni 15 minuti. <button class="lnk" data-del="${d.k}" type="button">Cancella i dati importati</button></p>`+(S.wd[d.k]?tbl(S.wd[d.k]):'<p class="note">Nessun dato ancora: apri l\'app del dispositivo per sincronizzarlo, poi Sincronizza ora.</p>')}
  else if(c&&c.status==='error'){act=`<button class="btn" data-sync="${d.k}" type="button">Riprova</button> <button class="btn ghost" data-off2="${d.k}" type="button">Scollega</button>`;
   body=`<p class="note"><b>Da ricollegare:</b> ${esc(c.last_error||'autorizzazione scaduta.')}</p>`+(d.pat?patForm(d):'')+(S.wd[d.k]?tbl(S.wd[d.k]):'')}
  else if(d.pat){act='';body=patForm(d)+(wp&&wp.configured?`<p class="note">Oppure <button class="lnk" data-oauth="${d.k}" type="button">collega con l'accesso Oura (OAuth)</button>.</p>`:'')}
  else if(wp&&wp.configured){act=`<button class="btn" data-oauth="${d.k}" type="button">Collega</button>`;body='<p class="note">Si apre la pagina di accesso di '+esc(d.n)+': autorizzi una volta e i dati arrivano da soli ogni 15 minuti.</p>'}
  else{act='<span class="tag">Da attivare</span>';body=`<p class="note">Manca la registrazione dell'app su ${esc(d.portal)} (Client ID e Secret lato server). Appena è registrata, qui compare il pulsante Collega.</p>`}}
 else if(d.api){if(!LIVE){act=`<a class="btn ghost" href="${APPURL}/#dispositivi" target="_blank" rel="noopener">Apri app online</a>`;body=`<p class="note">Collegamento reale: accedi con il tuo account e si fa da questa pagina, qui sono solo i dati salvati.</p>`+(S.wd[d.k]?tbl(S.wd[d.k]):'')}
  else if(!st.configured){act='<span class="tag">Da attivare</span>';body=`<p class="note">Manca la registrazione dell'app su ${d.portal}. Bastano Client ID e Client Secret su Vercel.</p>`}
  else if(!st.connected)act=`<a class="btn" href="/api/wear?a=connect&p=${d.k}">Collega</a>`;
  else{act=`<button class="btn ghost" data-up="${d.k}">Aggiorna</button> <button class="btn ghost" data-off="${d.k}">Scollega</button>`;body=S.wd[d.k]?tbl(S.wd[d.k]):'<p class="note">Carico i dati…</p>'}}
 else if(d.nat){const N=window.__NATIVE_APP;if(N){act=S.hcOn?`<button class="btn ghost" data-hcs>Aggiorna</button> <button class="btn ghost" data-off="phone">Scollega</button>`:`<button class="btn" data-hc>Collega</button>`;body=S.wd.phone?tbl(S.wd.phone):`<p class="note">Un tocco su Collega e scegli cosa condividere da ${esc(N.source)}. Ogni dispositivo che scrive lì entra da solo.</p>`}
  else{act='<span class="tag">Dall\'app telefono</span>';body='<p class="note">Si attiva dall\'app Davide Coach per telefono: legge in automatico tutti i dispositivi collegati al telefono, senza configurare niente.</p>'+(S.wd.phone?tbl(S.wd.phone):'')}}
 else if(d.k==='csv'){act=`<label class="btn" for="csvIn">Carica CSV</label><input type="file" id="csvIn" accept=".csv,.txt,text/csv" hidden>`;if(S.csv.length)body+=`<p class="note"><b>${S.csv.length} misurazioni importate</b>, ultima il ${esc(new Date(S.csv[S.csv.length-1].day+'T12:00').toLocaleDateString('it-IT'))}. <button class="lnk" data-off="csv">Cancella</button></p>`+tbl(S.csv)}
 else act='<span class="tag">App nativa</span>';
 return `<div class="c s6"><div class="dev"><div class="ic">${d.ic}</div><div class="grow"><b>${d.n}</b><div class="src">${d.d}</div></div><div class="act">${act}</div></div>${body}</div>`}).join('')+
 '<p class="note s12" style="grid-column:1/-1">I dati restano tuoi: i token dei dispositivi sono cifrati sul server e non tornano mai al browser. Ogni dato mostra la sua fonte; scollegando un dispositivo i dati già importati restano, finché non li cancelli tu.</p>'}
async function pull(k){try{const r=await fetch(`/api/wear?a=data&p=${k}&days=60`),j=await r.json();if(!r.ok)throw new Error(j.error||r.status);S.wd[k]=j.days;save();applyLive()}catch(e){toast(`${(DV.find(d=>d.k===k)||{}).n}: ${e.message}`);if(/collega|non collegato/.test(e.message)){WS[k].connected=false}}devs()}
const nat=m=>{try{window.ReactNativeWebView.postMessage(JSON.stringify(m))}catch(e){}};
window.__nativeHealth=m=>{if(!m)return;if(m.t==='days'){S.wd.phone=m.days||[];S.hcOn=1;save();applyLive();devs();if(m.ask!==false)toast(`${m.source}: ${S.wd.phone.length} giorni sincronizzati.`)}else if(m.t==='error'){toast(m.msg)}else if(m.t==='resume'&&S.hcOn)nat({t:'health-sync'})};
if(window.__NATIVE_APP&&S.hcOn)setTimeout(()=>nat({t:'health-sync'}),800);
$('devs').addEventListener('click',e=>{const hd=e.target.closest('[data-hd]');if(hd){hSel=hd.dataset.hd;devs();return}if(e.target.closest('[data-hc]')){e.target.closest('[data-hc]').textContent='Attendo i permessi…';nat({t:'health-connect'})}if(e.target.closest('[data-hcs]')){e.target.closest('[data-hcs]').textContent='Aggiorno…';nat({t:'health-sync'})}});
$('devs').addEventListener('click',async e=>{const u=e.target.closest('[data-up]'),o=e.target.closest('[data-off]');
 const pat=e.target.closest('[data-pat]'),oa=e.target.closest('[data-oauth]'),sy=e.target.closest('[data-sync]'),of2=e.target.closest('[data-off2]'),del=e.target.closest('[data-del]');
 const nm=k=>(DV.find(d=>d.k===k)||{}).n||k;
 if(pat){const k=pat.dataset.pat,inp=$('pat-'+k),token=inp?inp.value.trim():'';if(!token){toast('Incolla prima il token Oura.');return}pat.disabled=true;pat.textContent='Collego…';
  try{const j=await wearCall('connect_pat',{provider:k,token});toast(j.ok?`${nm(k)} collegato: ${j.sync.days} giorni importati.`:`${nm(k)} collegato, prima sincronizzazione da riprovare.`);await loadWear()}catch(err){toast(err.message);pat.disabled=false;pat.textContent='Collega'}return}
 if(oa){const k=oa.dataset.oauth;oa.disabled=true;oa.textContent='Apro l\'accesso…';try{const j=await wearCall('auth_url',{provider:k});location.href=j.url}catch(err){toast(err.message);oa.disabled=false;oa.textContent='Collega'}return}
 if(sy){const k=sy.dataset.sync;sy.disabled=true;sy.textContent='Sincronizzo…';try{const j=await wearCall('sync',{provider:k});toast(`${nm(k)}: ${j.days} giorni aggiornati.`);await loadWear()}catch(err){toast(err.message);await loadWear()}return}
 if(of2){const k=of2.dataset.off2;try{await wearCall('disconnect',{provider:k});toast(`${nm(k)} scollegato. I dati importati restano.`);await loadWear()}catch(err){toast(err.message)}return}
 if(del){const k=del.dataset.del;if(!confirm(`Cancello tutti i dati importati da ${nm(k)}?`))return;try{await wearCall('delete_data',{provider:k});delete S.wd[k];save();toast(`Dati ${nm(k)} cancellati.`);await loadWear()}catch(err){toast(err.message)}return}
 if(u){u.textContent='Aggiorno…';pull(u.dataset.up)}
 if(o){const k=o.dataset.off;if(k==='csv'){S.csv=[]}else if(k==='phone'){S.hcOn=0;delete S.wd.phone}else{await fetch(`/api/wear?a=disconnect&p=${k}`).catch(()=>{});WS[k].connected=false;delete S.wd[k]}save();applyLive();devs()}});
$('devs').addEventListener('change',async e=>{if(e.target.id!=='csvIn')return;const f=e.target.files[0];if(!f)return;const rows=parseCSV(await f.text());
 if(!rows.length){toast('Non trovo colonne di data e peso in questo file. Mandami il CSV e adatto l\'import.');return}
 const m={};S.csv.concat(rows).forEach(r=>m[r.day]=Object.assign(m[r.day]||{},r));S.csv=Object.values(m).sort((a,b)=>a.day<b.day?-1:1);save();toast(`${rows.length} misurazioni importate.`);applyLive();devs()});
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
function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,6000)}
// copia dei dati salute su Supabase (health_days) così il coach li vede nelle statistiche del cliente
let hdT=null;window.HDSYNC=()=>{clearTimeout(hdT);hdT=setTimeout(async()=>{const D=window.DC;if(!D||!D.me||!D.sb||!D.prof||D.prof.role!=='client')return;
 const L=window.HDAYS().slice(-90).map(x=>{const o=Object.assign({},x);delete o._src;delete o.day;return{client_id:D.me.id,day:x.day,data:o,updated_at:new Date().toISOString()}});if(!L.length)return;
 let H={};try{H=JSON.parse(localStorage.getItem('hdSent')||'{}')}catch(e){}const k=x=>JSON.stringify(x.data);const todo=L.filter(x=>H[x.day]!==k(x).length+':'+k(x).slice(-40));if(!todo.length)return;
 for(let i=0;i<todo.length;i+=30){const r=await D.sb.from('health_days').upsert(todo.slice(i,i+30),{onConflict:'client_id,day'});if(r.error){console.warn('health_days',r.error.message);return}}
 todo.forEach(x=>H[x.day]=k(x).length+':'+k(x).slice(-40));localStorage.setItem('hdSent',JSON.stringify(H))},1500)};
addEventListener('dc-auth',()=>window.HDSYNC());
window.HDAYS=()=>{const W={};Object.keys(S.wd||{}).forEach(k=>(S.wd[k]||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d,{_src:(W[d.day]&&W[d.day]._src?W[d.day]._src+',':'')+k})}));(S.csv||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)});return Object.values(W).sort((a,b)=>a.day<b.day?-1:1)};
/* applica i dati reali a Oggi, Progressi e avatar */
function applyLive(){if(window.HDSYNC)window.HDSYNC();const W={};Object.keys(S.wd).forEach(k=>(S.wd[k]||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)}));(S.csv||[]).forEach(d=>{W[d.day]=Object.assign(W[d.day]||{},d)});
 const days=Object.values(W).sort((a,b)=>a.day<b.day?-1:1),last=k=>{for(let i=days.length-1;i>=0;i--)if(days[i][k]!=null)return days[i];return null};
 const avg=(k,n)=>{const v=days.slice(-n-1,-1).map(d=>d[k]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
 const hasW=Object.keys(S.wd).some(k=>k!=='withings'&&(S.wd[k]||[]).length);
 if(hasW){const r=last('readiness')||last('recovery'),v=r?(r.readiness??r.recovery):null,K2=[];
  const add=(k,lab,f,dlt)=>{const d=last(k);if(!d)return;const a=avg(k,7),df=a!=null?d[k]-a:null;K2.push([lab,f(d[k]),df==null?'':dlt(df),df==null?'':(df>=0)===(k!=='rhr')?'up':'dn'])};
  add('sleepMin','Sonno',fmtMin,x=>(x>=0?'+':'−')+Math.abs(Math.round(x))+' min vs 7 gg');add('hrv','HRV notturna',v=>v+' ms',x=>(x>=0?'+':'−')+Math.abs(Math.round(x))+' vs media');add('rhr','Frequenza a riposo',v=>v+' bpm',x=>(x>=0?'+':'−')+Math.abs(Math.round(x)));
  add('strain','Strain',v=>nf(v,1),x=>(x>=0?'+':'−')+nf(Math.abs(x),1));add('steps','Passi',v=>nf(v),x=>(x>=0?'+':'−')+nf(Math.abs(Math.round(x))));add('weight','Peso',v=>nf(v,1)+' kg',x=>(x>=0?'+':'−')+nf(Math.abs(x),1));
  if(K2.length)$('kpis').innerHTML=K2.map(k=>`<div class="kpi"><small>${k[0]}</small><b>${esc(k[1])}</b> <em class="${k[3]}">${esc(k[2])}</em></div>`).join('');
  if(v!=null){ring(v,r.readiness!=null?'readiness Oura':'recovery Whoop');$('oH').textContent=`Oggi recupero ${v>=70?'buono':v>=50?'nella media':'basso'}`}
  $('oDemo').hidden=true;$('oSrc').textContent='Fonti: '+DV.filter(d=>(S.wd[d.k]||[]).length).map(d=>d.n).concat(S.csv.length?['bilancia (CSV)']:[]).join(', ')+'. Dati reali.'}
 const sc=days.filter(d=>d.weight);if(sc.length){const wk={};let lf=null;sc.forEach(d=>{const dt=new Date(d.day+'T12:00'),mo=new Date(dt-((dt.getDay()+6)%7)*864e5).toISOString().slice(0,10);if(d.fat)lf=d.fat;wk[mo]=[d.weight,d.fat||lf||(S.pr[S.pr.length-1]||[0,20])[1],d.water,d.visceral]});
  S.pr=Object.keys(wk).sort().slice(-16).map(k=>wk[k]);S.prReal=1;save();$('pDemo').hidden=true;$('pSub').textContent=`${S.pr.length} settimane dalla bilancia, ultima misurazione della settimana.`;draw();dispatchEvent(new Event('pr'))}}
(async()=>{try{const r=await fetch('/api/wear?a=status',{cache:'no-store'});const j=await r.json();if(j&&j.oura){LIVE=true;WS=j}}catch(e){}
 $('dDemo').textContent='Collegamenti reali: i dati si aggiornano da soli ogni 15 minuti';
 const m=new URLSearchParams(location.search).get('m');if(m){toast(m);history.replaceState(null,'',location.pathname+location.hash)}
 devs();applyLive();if(LIVE)DV.forEach(d=>{if(d.api&&(WS[d.k]||{}).connected)pull(d.k)});loadWear()})();

/* MAPPA STRATEGICA: periodizzazione per fasi su 4 fronti, stessa struttura delle pagine cliente di Davide */
const FR=[['all','Allenamento'],['ali','Alimentazione'],['int','Integrazione'],['vita','Stile di vita e approccio']];
const SEC=[['ob','Obiettivi'],['st','Struttura'],['co','Consigli pratici'],['pr','Previsione strategica']];
const GOALS={dimagrimento:'Dimagrimento',ricomposizione:'Ricomposizione',massa:'Aumento massa muscolare',forza:'Forza',salute:'Salute e energia'};
const TPL={
 dimagrimento:[['Analisi e adattamento',4,1,'ana'],['Primo deficit',8,.8,'hyp'],['Diet break',2,1,'man'],['Secondo deficit',8,.85,'hyp'],['Mantenimento e consolidamento',4,1,'man']],
 ricomposizione:[['Analisi e adattamento',4,1,'ana'],['Ricomposizione 1',10,.9,'hyp'],['Scarico e verifica',2,1,'man'],['Ricomposizione 2',8,.93,'hyp'],['Verifica e nuova mappa',2,1,'test']],
 massa:[['Analisi e adattamento',4,1,'ana'],['Surplus controllato 1',10,1.1,'hyp'],['Mini cut',4,.85,'man'],['Surplus controllato 2',8,1.08,'hyp']],
 forza:[['Analisi tecnica e test',4,1,'ana'],['Accumulo',6,1.03,'acc'],['Intensificazione',6,1.03,'int'],['Realizzazione',4,1.02,'real'],['Scarico e test massimali',2,1,'test'],['Nuovo blocco di accumulo',4,1.03,'acc']],
 salute:[['Analisi e abitudini',4,1,'ana'],['Basi solide',8,.95,'base'],['Progressione',8,.95,'hyp'],['Autonomia',6,1,'man']]};
const SPLIT=d=>d<=2?'full body A/B':d===3?'full body su 3 giorni':d===4?'upper/lower':d===5?'upper/lower più un giorno push, pull, legs':'push, pull, legs due volte';
function mapGen(I,TT){const lbm=I.w*(1-I.f/100),bmr=370+21.6*lbm,act=Math.min(1.9,1.25+.05*I.days+Math.max(-.1,Math.min(.15,(I.steps-6000)/1000*.02))),tdee=I.tdee>800?Math.round(I.tdee/50)*50:Math.round(bmr*act/50)*50;
 const T=TT||TPL[I.goal],ph=[];let w0=0;const r50=x=>Math.round(x/50)*50,r5=x=>Math.round(x/5)*5;
 T.forEach((t,i)=>{const [name,len,kf,tr]=t,kcal=r50(tdee*kf),def=kf<1,pr=r5(I.w*(def?2.1:1.8)),fat=r5(I.w*(def?.8:.9)),cho=Math.max(80,r5((kcal-pr*4-fat*9)/4));
  const next=T[i+1],stepT=Math.max(I.steps,def?Math.min(12000,I.steps+2500):Math.max(7000,I.steps)),sets={ana:'10-12',hyp:I.lvl==='principiante'?'10-14':'14-18',man:'8-10',acc:'14-18',int:'10-12',real:'6-8',test:'4-6',base:'8-12'}[tr];
  const rpe={ana:'7',hyp:'7-9',man:'7-8',acc:'7-8',int:'8-9',real:'9',test:'massimale',base:'6-7'}[tr],reps={ana:'8-12',hyp:'6-12 sui fondamentali, 10-20 sui complementari',man:'6-10',acc:'6-10 al 65-75%',int:'3-6 al 78-87%',real:'1-3 al 88-95%',test:'1-3, singole pesanti',base:'8-15'}[tr];
  const P={n:i+1,name,w0,w1:w0+len,kcal,tdee,pr,fat,cho,tr,lab:{all:{ana:'Test e tecnica',hyp:sets+' serie/gruppo',man:'Volume ridotto',acc:'Accumulo',int:'Intensità',real:'Picco',test:'Test',base:'Basi'}[tr],ali:kf<1?'Deficit '+Math.round((1-kf)*100)+'%':kf>1?'Surplus '+Math.round((kf-1)*100)+'%':'Mantenimento',int:i===0?'Base + esami':def?'Base + supporto deficit':'Base',vita:nf(stepT)+' passi'},fr:{}};
  P.fr.all={ob:tr==='ana'?`Capire come rispondi: carichi di riferimento su ${I.days} sedute, tecnica pulita sui fondamentali, nessuna seduta a cedimento.`:tr==='man'?'Mantenere forza e massa con meno fatica, far scendere la stanchezza accumulata.':tr==='test'?'Misurare i progressi del blocco con test confrontabili con quelli della fase 1.':tr==='base'?'Costruire l\'abitudine: allenarsi sempre, anche quando la settimana si complica.':def?'Tenere tutta la forza mentre il peso scende: se i carichi reggono, il deficit sta togliendo grasso.':'Aumentare i carichi o le ripetizioni ogni settimana sui fondamentali.',
   st:`${I.days} sedute a settimana, ${SPLIT(I.days)}. ${sets} serie allenanti per gruppo muscolare a settimana. Ripetizioni: ${reps}. RPE ${rpe}.`+(len>=6?' Scarico nell\'ultima settimana se HRV e prestazione calano insieme.':''),
   co:tr==='ana'?'Annota carico, ripetizioni e RPE di ogni serie: sono i dati su cui costruisco le fasi dopo.':def?'Prima di aggiungere cardio aumenta i passi. Il cardio intenso compete con il recupero delle gambe.':'Progressione doppia: quando chiudi tutte le serie al massimo delle ripetizioni, sali di carico la volta dopo.',
   pr:next?`Si passa a "${next[0]}" quando i carichi di riferimento sono stabili per 2 settimane. Se l\'HRV resta sotto la media per 5 giorni di fila, anticipo lo scarico.`:'A fine fase confronto i test con la fase 1 e scriviamo la mappa successiva.'};
  P.fr.ali={ob:tr==='ana'?`Mangiare a mantenimento (circa ${nf(kcal)} kcal) per due settimane e vedere come si muove il peso: è il dato che mi dice il tuo vero fabbisogno.`:def?`Perdere tra lo 0,5 e l\'1% del peso a settimana senza perdere massa magra.`:kf>1?`Prendere 0,25-0,5% di peso a settimana, con la massa grassa che sale poco.`:'Tenere il peso stabile entro ±1 kg e recuperare energia.',
   st:`${nf(kcal)} kcal nei giorni di allenamento: proteine ${pr} g, carboidrati ${cho} g, grassi ${fat} g. Nei giorni di riposo togli circa 30 g di carboidrati.`,
   co:def?'Verdura a ogni pasto principale e proteine a ogni pasto: sono le due leve contro la fame. Un pasto libero a settimana, non una giornata.':'Distribuisci le proteine su 3-5 pasti. Carboidrati soprattutto prima e dopo l\'allenamento.',
   pr:def?`Se la media settimanale del peso scende meno dello 0,3% per 2 settimane, tolgo 150 kcal o aggiungo 2.000 passi. Se scende più dell\'1,2%, aggiungo carboidrati.`:kf>1?'Se la massa grassa sale più di 1 punto in 4 settimane, riduco il surplus di 150 kcal.':`Il fabbisogno reale lo ricalcolo dalla media del peso: ora stimato ${nf(tdee)} kcal.`};
  P.fr.int={ob:i===0?'Partire dalle carenze vere: prima esami del sangue (vitamina D, ferritina, B12, profilo lipidico), poi integrazione.':'Coprire quello che la dieta non copre, niente di più.',
   st:['Creatina monoidrato 3-5 g al giorno, tutti i giorni','Omega 3 (EPA+DHA) 1-2 g se mangi pesce meno di 2 volte a settimana','Vitamina D3 in base agli esami'].concat(def?['Caffeina 3 mg/kg prima dell\'allenamento, mai dopo le 15']:[],kf>1||I.goal==='massa'?['Whey se non arrivi a '+pr+' g di proteine con il cibo']:[],I.stress>=7||I.sleep<7?['Magnesio bisglicinato 200-300 mg la sera']:[]).join('. ')+'.',
   co:'Prendi la creatina con un pasto qualsiasi: l\'orario conta poco, la costanza conta tutto.',
   pr:next?'Rivedo l\'integrazione a fine fase con i nuovi esami o se cambiano sonno e recupero.':'A fine mappa ripetiamo gli esami e confrontiamo.'};
  P.fr.vita={ob:`${nf(stepT)} passi al giorno di media, sonno di almeno ${Math.max(7,Math.min(8,I.sleep+.5)).toString().replace('.',',')} ore.`+(I.stress>=7?' Abbassare lo stress percepito, oggi a '+I.stress+'/10.':''),
   st:'Orari di sonno fissi anche nel weekend (±30 min). Schermi spenti 45 minuti prima di dormire. Check-in ogni domenica.',
   co:tr==='ana'?'In questa fase non cerchiamo la perfezione: cerchiamo dati veri. Una settimana storta è un dato utile, non un fallimento.':def?'La fame e il calo di energia nella terza o quarta settimana sono normali. Se arrivano prima, scrivimelo nel feedback.':'Quando la motivazione cala, guarda i numeri del mese, non quelli del giorno.',
   pr:next?'Se sonno e passi tengono, la fase successiva parte come previsto. Se no, la allungo di 2 settimane: meglio arrivare preparati che arrivare presto.':'Nella nuova mappa porti abitudini che ormai fai senza pensarci.'};
  ph.push(P);w0+=len});
 return{start:I.start,weeks:w0,phases:ph,I,tdee}}
function mapInputs(){const L=S.pr[S.pr.length-1]||[80,20];return Object.assign({goal:'ricomposizione',sex:'M',age:34,h:178,w:L[0],f:L[1],days:4,lvl:'intermedio',steps:8000,sleep:7,stress:5,notes:'',start:new Date().toISOString().slice(0,10)},S.mapI||{})}
let mSel=null,mEdit=false,tlX=null;
function mapForm(){const I=mapInputs(),o=(k,v,l)=>`<option value="${v}" ${String(I[k])===String(v)?'selected':''}>${l}</option>`,num=(k,l,st,u)=>`<label>${l}<input type="number" id="mi-${k}" step="${st}" value="${esc(I[k])}">${u?`<small>${u}</small>`:''}</label>`;
 $('mForm').innerHTML=`<label>Obiettivo<select id="mi-goal">${Object.keys(GOALS).map(k=>o('goal',k,GOALS[k])).join('')}</select></label>
 <label>Sesso<select id="mi-sex">${o('sex','M','Uomo')}${o('sex','F','Donna')}</select></label>${num('age','Età',1)}${num('h','Altezza (cm)',1)}${num('w','Peso (kg)',.1)}${num('f','Massa grassa (%)',.1)}
 <label>Allenamenti a settimana<select id="mi-days">${[2,3,4,5,6].map(d=>o('days',d,d)).join('')}</select></label>
 <label>Livello<select id="mi-lvl">${['principiante','intermedio','avanzato'].map(l=>o('lvl',l,l[0].toUpperCase()+l.slice(1))).join('')}</select></label>
 ${num('steps','Passi medi al giorno',500)}${num('sleep','Ore di sonno',.5)}${num('stress','Stress (1-10)',1)}<label>Inizio<input type="date" id="mi-start" value="${esc(I.start)}"></label>
 <label class="wide">Esigenze, vincoli, preferenze<textarea id="mi-notes" rows="2" placeholder="Turni, infortuni, cibi esclusi, eventi in calendario…">${esc(I.notes)}</textarea></label>`}
function mapRead(){const g=k=>$('mi-'+k).value,n=k=>parseFloat(g(k));return{goal:g('goal'),sex:g('sex'),age:n('age'),h:n('h'),w:n('w'),f:n('f'),days:+g('days'),lvl:g('lvl'),steps:n('steps'),sleep:n('sleep'),stress:n('stress'),notes:g('notes'),start:g('start')}}
const mt=(key,def)=>{const v=(S.map.ed||{})[key];return `<div class="mtx" data-mk="${key}" ${mEdit?'contenteditable="true"':''}>${esc(v??def)}</div>`};
/* piani assegnati (alimentare, integrazione, schede): alimentano timeline e scheda "Piani assegnati" della mappa.
   Si ricaricano da soli quando il coach assegna, modifica o toglie un piano (realtime in mapsync + ricarica all'apertura). */
let PLRT=null,PLRTat=0;
async function loadPlansRT(force){const D=window.DC;if(!D||!D.sb||!D.me||!D.prof||!window.PROG)return;
 const who=D.prof.role==='pro'?(window.MAPWHO?MAPWHO():null):D.me.id;
 if(!who){if(PLRT){PLRT=null;mapDraw()}return}
 if(!force&&PLRT&&PLRT.who===who&&Date.now()-PLRTat<60000)return;
 PLRTat=Date.now();
 try{const[m,s,w]=await Promise.all([D.sb.from('meal_plans').select('plan,updated_at').eq('client_id',who).maybeSingle(),D.sb.from('supp_plans').select('plan,updated_at').eq('client_id',who).maybeSingle(),D.sb.from('workouts').select('id,name,start_date,weeks,items,archived,updated_at').eq('client_id',who).order('pos').order('created_at')]);
  const L=[];
  if(m.data&&m.data.plan&&!m.data.plan.off)L.push({kind:'ali',name:m.data.plan.name||'Piano alimentare',start:m.data.plan.start,n:Math.max(1,+m.data.plan.nweeks||1),plan:m.data.plan,href:'#nutrizione'});
  if(s.data&&s.data.plan&&!s.data.plan.off)L.push({kind:'int',name:s.data.plan.name||'Protocollo di integrazione',start:s.data.plan.start,n:Math.max(1,+s.data.plan.nweeks||1),plan:s.data.plan,href:'#integrazione'});
  (w.data||[]).filter(x=>!x.archived).forEach(x=>L.push({kind:'all',name:x.name||'Scheda',start:x.start_date,n:Math.max(1,+x.weeks||1),wk:x,href:'#allenamento'}));
  PLRT={who,L};mapDraw()}catch(e){}}
window.__plansRT=loadPlansRT;
const plPhase=(p,k)=>p.kind==='ali'?PROG.mealPhase(p.plan,k):p.kind==='all'?PROG.exPhase(p.wk,k):PROG.suppPhase(p.plan,k);
const plNext=(p,i)=>{const cur=Math.max(i.wk,0),ph0=plPhase(p,cur);for(let k=cur+1;k<p.n;k++){const ph=plPhase(p,k);if(ph&&ph!==ph0){const d=p.start?new Date(new Date(p.start+'T12:00').getTime()+k*7*864e5).toLocaleDateString('it-IT',{day:'numeric',month:'short'}):'';return `prossima fase: ${ph}${d?' dal '+d:''}`}}return ''};
function plansCard(){loadPlansRT();if(!PLRT||!PLRT.L.length)return '';
 const ic={ali:'🍽️',all:'🏋️',int:'💊'};
 return `<div class="c" style="margin-top:12px"><h2 style="margin:0 0 4px">Piani assegnati</h2><p class="note" style="margin:0 0 8px">Si aggiorna da solo quando il coach assegna, modifica o toglie un piano. Tocca un piano per aprirlo.</p>${PLRT.L.map(p=>{const i=PROG.planInfo(p.start,p.n),ph=plPhase(p,Math.max(i.wk,0)),nx=plNext(p,i);
  return `<a class="plC" href="${p.href}" style="text-decoration:none"><span class="ic">${ic[p.kind]}</span><span class="g"><b>${esc(p.name)}</b><small>${esc(i.label)}${ph?' · Fase: '+esc(ph):''}${nx?' · '+esc(nx):''}</small></span><span class="plTag ${i.state==='future'?'fut':i.state==='done'?'old':''}">${i.state==='future'?'Programmato':i.state==='done'?'Concluso':'In corso'}</span></a>`}).join('')}</div>`}
function mapDraw(){const M=S.map;if(!M){$('mOut').innerHTML=plansCard();return}
 const st=new Date(M.start+'T12:00'),wkNow=Math.floor((Date.now()-st)/(7*864e5)),dOf=w=>new Date(+st+w*7*864e5).toLocaleDateString('it-IT',{day:'numeric',month:'short'});
 const cur=M.phases.findIndex(p=>wkNow>=p.w0&&wkNow<p.w1);if(mSel==null)mSel=Math.max(0,cur);
 const sta=p=>wkNow>=p.w1?'Completata':wkNow>=p.w0?'In corso':'Prevista';
 const fc=k=>FC[k].map(rc);
const FC={all:['#0b4fb0','#1572e8','#fff'],ali:['#1572e8','#5fb4ff','#fff'],int:['#1d2636','#56657e','#fff'],vita:['#7cc3ff','#c4e4ff','#0b0d12']};
  const plSpans=(PLRT&&PLRT.L?PLRT.L:[]).map(p=>{const off=p.start?(new Date(p.start+'T12:00')-st)/(7*864e5):0;return{p,off,len:p.n}}).filter(x=>x.off+x.len>0);
  const N=Math.max(M.weeks,...plSpans.map(x=>Math.ceil(x.off+x.len)),1),pc=w=>(w/N*100).toFixed(3)+'%',stc=p=>wkNow>=p.w1?'done':wkNow>=p.w0?'now':'fut',nowF=(Date.now()-st)/(7*864e5);
  const ms=[];for(let w=0;w<N;w++){const d=new Date(+st+w*7*864e5),k=d.getFullYear()*12+d.getMonth();if(!ms.length||ms[ms.length-1].k!==k)ms.push({k,w,l:d.toLocaleDateString('it-IT',{month:'long'})+(d.getMonth()===0||!ms.length?' '+d.getFullYear():'')})}
  const mrow=ms.map((m,i)=>`<span class="tm" style="left:${pc(m.w)};width:${pc((ms[i+1]?ms[i+1].w:N)-m.w)}">${m.l}</span>`).join('');
  const wrow=Array.from({length:N},(_,w)=>`<span class="tw${w===wkNow?' on':''}" style="left:${pc(w)};width:${pc(1)}">${w+1}</span>`).join('');
  const prow=M.phases.map((p,i)=>`<button type="button" class="tp ${stc(p)}${i===mSel?' sel':''}" data-ph="${i}" style="left:${pc(p.w0)};width:${pc(p.w1-p.w0)}" title="Fase ${p.n}: ${esc(p.name)}"><b>F${p.n}</b><span>${esc(p.name)}</span></button>`).join('');
  const lane=f=>{const c=fc(f[0]);return M.phases.map((p,i)=>{const s=stc(p),prg=s==='now'?Math.min(100,Math.round((nowF-p.w0)/(p.w1-p.w0)*100)):0;
   return `<button type="button" class="tb ${s}${i===mSel?' sel':''}" data-ph="${i}" style="left:calc(${pc(p.w0)} + 3px);width:calc(${pc(p.w1-p.w0)} - 6px);--c1:${c[0]};--c2:${c[1]};--ct:${c[2]}" title="${f[1]}, fase ${p.n}: ${esc(p.lab[f[0]])}">${s==='now'?`<i style="width:${prg}%"></i>`:''}${s==='done'?'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>':''}<span>${esc(p.lab[f[0]])}</span></button>`}).join('')};
  const tp=[{w:0,l:'Esami e test iniziali',ph:0,k:'big'}];M.phases.forEach((p,i)=>{for(let w=p.w0+4;w<p.w1-1;w+=4)tp.push({w,l:'Check-in mensile',ph:i,k:'sm'});tp.push({w:p.w1,l:i<M.phases.length-1?`Verifica dati: si decide la fase ${p.n+1}`:'Verifica finale e nuova mappa',ph:Math.min(i+1,M.phases.length-1),k:'big'})});
  const trow=tp.map(t=>`<button type="button" class="td ${t.k}${t.w<=wkNow?' ok':''}" data-ph="${t.ph}" style="left:${pc(t.w)}" title="Settimana ${t.w+1}: ${t.l}" aria-label="Settimana ${t.w+1}: ${t.l}"></button>`).join('');
  const nxt=tp.find(t=>t.w>wkNow&&t.k==='big'),curP=M.phases[Math.max(0,cur)],tot=Math.max(0,Math.min(100,Math.round(nowF/M.weeks*100)));
  const gantt=`<div class="tsum"><div><small>Settimana</small><b>${Math.max(1,Math.min(M.weeks,wkNow+1))} di ${M.weeks}</b></div><div><small>Fase attuale</small><b>F${curP.n} ${esc(curP.name)}</b></div><div><small>Prossima tappa</small><b>${nxt?esc(nxt.l)+' · '+dOf(nxt.w):'Percorso concluso'}</b></div><div class="tpb"><small>Percorso completato ${tot}%</small><div class="bar"><i style="width:${tot}%"></i></div></div></div>
  <div class="tl"><div class="tl-in" style="min-width:calc(var(--lb) + ${N*30}px)">
   <div class="tl-r tl-h"><div class="tl-l"></div><div class="tl-t th"><div class="tmr">${mrow}</div><div class="twr">${wrow}</div></div></div>
   <div class="tl-r"><div class="tl-l"><b>Fasi</b></div><div class="tl-t tg tph">${prow}</div></div>
   ${FR.map(f=>`<div class="tl-r"><div class="tl-l"><i style="background:linear-gradient(135deg,${fc(f[0])[0]},${fc(f[0])[1]})"></i>${f[1]}</div><div class="tl-t tg" style="background-size:calc(100% / ${N}) 100%">${lane(f)}</div></div>`).join('')}
   ${plSpans.map(x=>{const p=x.p,i=PROG.planInfo(p.start,p.n),c=fc(p.kind),off=Math.max(0,x.off),len=Math.max(.3,x.off+x.len-off),ph=plPhase(p,Math.max(i.wk,0));
    return `<div class="tl-r"><div class="tl-l"><i style="background:linear-gradient(135deg,${c[0]},${c[1]})"></i>${esc(p.name)}</div><div class="tl-t tg" style="background-size:calc(100% / ${N}) 100%"><a class="tb ${i.state==='done'?'done':i.state==='future'?'fut':'now'}" href="${p.href}" style="left:calc(${pc(off)} + 3px);width:calc(${pc(len)} - 6px);--c1:${c[0]};--c2:${c[1]};--ct:${c[2]};text-decoration:none" title="${esc(p.name)}: ${esc(i.label)}${ph?' · Fase: '+esc(ph):''}"><span>${esc(i.state==='future'?'inizia il '+i.startLbl:i.state==='done'?'concluso':'sett. '+(i.wk+1)+' di '+i.n)}${ph?' · '+esc(ph):''}</span></a></div></div>`}).join('')}
   <div class="tl-r"><div class="tl-l">Tappe</div><div class="tl-t tg tst" style="background-size:calc(100% / ${N}) 100%">${trow}</div></div>
   ${nowF>=0&&nowF<N?`<div class="tl-now" style="left:calc(var(--lb) + (100% - var(--lb)) * ${(nowF/N).toFixed(4)})"><span>Oggi</span></div>`:''}
  </div></div>
  <div class="tleg"><span><i class="lg done"></i>Completata</span><span><i class="lg now"></i>In corso</span><span><i class="lg fut"></i>Previsione</span><span><i class="lg dia"></i>Tappa di verifica</span></div>`;
  const tabs=M.phases.map((p,i)=>`<button type="button" class="pt ${i===mSel?'on':''}" data-ph="${i}"><small>Fase ${p.n} · ${sta(p)}</small><b>${esc(p.name)}</b><span>${dOf(p.w0)} → ${dOf(p.w1)} · ${p.w1-p.w0} sett.</span></button>`).join('');
 const P=M.phases[mSel],fut=mSel>Math.max(cur,0)+1;
 const phPlans=plSpans.filter(x=>x.off<P.w1&&x.off+x.len>P.w0).map(x=>{const wk=Math.min(x.len-1,Math.max(0,Math.floor(Math.max(P.w0,x.off)-x.off))),ph=plPhase(x.p,wk);return `${esc(x.p.name)}${ph?' · '+esc(ph):''} (sett. ${wk+1} di ${x.p.n})`});
 const phNote=phPlans.length?`<p class="note" style="margin:4px 0 0">Piani reali in questa fase: ${phPlans.join(' · ')}.</p>`:(PLRT&&PLRT.L.length?'<p class="note" style="margin:4px 0 0">Nessun piano assegnato copre questa fase: i valori qui sopra sono la previsione della mappa.</p>':'');
 const fb=(S.map.fb||{});
 $('mOut').innerHTML=`<div class="c" style="margin-top:16px"><div class="tlhd"><h2 style="margin:0">Timeline del percorso</h2><span class="note">${M.weeks} settimane, ${dOf(0)} → ${dOf(M.weeks)}. Tocca una barra per aprire la fase.</span></div>${gantt}</div>${plansCard()}
 <div class="ptabs scroll">${tabs}</div>
 <div class="c ice" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div><h2 style="margin:0">Fase ${P.n}: ${esc(P.name)}</h2><p class="note" style="margin:4px 0 0">${dOf(P.w0)} → ${dOf(P.w1)}.${P.kcal?` ${nf(P.kcal)} kcal${P.pr?', proteine '+P.pr+' g':''}.`:''}${M.tdee?` Fabbisogno stimato ${nf(M.tdee)} kcal.`:''}</p>${phNote}</div>
  ${fut?'<span class="tag blk">Previsione: la confermo con i dati della fase prima</span>':`<span class="tag">${sta(P)}</span>`}</div></div>
 <div class="grid" style="margin-top:12px">${FR.map(f=>`<div class="c s6 mfr"><h3>${f[1]}</h3>${SEC.map(s=>`<details ${s[0]==='ob'||s[0]==='st'?'open':''}><summary>${s[1]}</summary>${mt(`${mSel}.${f[0]}.${s[0]}`,P.fr[f[0]][s[0]])}</details>`).join('')}
  <details><summary>Feedback e comunicazione${(fb[mSel+'.'+f[0]]||[]).length?` (${fb[mSel+'.'+f[0]].length})`:''}</summary><p class="note">Domande, dubbi, curiosità, richieste di modifica: tutto quello che riguarda questa fase.</p>
  ${(fb[mSel+'.'+f[0]]||[]).map(m=>`<div class="fbm"><small>${esc(new Date(m.t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</small>${esc(m.x)}</div>`).join('')}
  <form class="fbf" data-fb="${mSel}.${f[0]}"><textarea rows="2" aria-label="Messaggio per ${f[1]}" placeholder="Scrivi al coach…"></textarea><button class="btn">Invia</button></form></details></div>`).join('')}</div>`;
 const sc=$('mOut').querySelector('.tl');if(sc){if(tlX!=null)sc.scrollLeft=tlX;else{const lb=parseFloat(getComputedStyle(sc).getPropertyValue('--lb'))||120;sc.scrollLeft=Math.max(0,(sc.scrollWidth-lb)*curP.w0/N-(sc.clientWidth-lb)*.22)}sc.onscroll=()=>{tlX=sc.scrollLeft}}
 dispatchEvent(new CustomEvent('dc-mapdraw',{detail:{sel:mSel}}))}
function mapInit(){if(!S.map)S.mapI=mapInputs();mapForm();$('mWrap').open=!S.map;mapDraw()}
$('mGen').onclick=()=>{const I=mapRead();if(!(I.w>30&&I.f>2&&I.h>100)){toast('Controlla peso, massa grassa e altezza.');return}S.mapI=I;const ed=S.map&&S.map.goal===I.goal?S.map.ed:{};S.map=Object.assign(mapGen(I),{goal:I.goal,ed:ed||{},fb:(S.map||{}).fb||{}});mSel=null;save();dispatchEvent(new Event('dc-map'));$('mWrap').open=false;mapDraw();$('mOut').scrollIntoView({behavior:'smooth',block:'start'})};
$('mEdit').onclick=()=>{mEdit=!mEdit;$('mEdit').textContent=mEdit?'Fine modifiche':'Modifica testi (coach)';$('mEdit').classList.toggle('dark',mEdit);mapDraw()};
$('mOut').addEventListener('click',e=>{const b=e.target.closest('[data-ph]');if(b){mSel=+b.dataset.ph;mapDraw()}});
window.MAPAPI={get:()=>S.map,goals:GOALS,fronts:FR,secs:SEC,tpl:TPL,gen:mapGen,inputs:mapInputs,sel:()=>mSel,open:i=>{mSel=i;mapDraw()},set:(m,keepSel)=>{S.map=m||null;if(!keepSel||!m||mSel>=m.phases.length)mSel=null;save();mapDraw()},edit:v=>{mEdit=!!v;mapDraw()}};
$('mOut').addEventListener('input',e=>{const t=e.target.closest('[data-mk]');if(!t)return;S.map.ed=S.map.ed||{};S.map.ed[t.dataset.mk]=t.innerText;save();dispatchEvent(new Event('dc-map'))});
$('mOut').addEventListener('submit',e=>{const f=e.target.closest('[data-fb]');if(!f)return;e.preventDefault();const x=f.querySelector('textarea').value.trim();if(!x)return;S.map.fb=S.map.fb||{};(S.map.fb[f.dataset.fb]=S.map.fb[f.dataset.fb]||[]).push({t:Date.now(),x});save();dispatchEvent(new Event('dc-map'));mapDraw();
 const d=$('mOut').querySelector(`[data-fb="${f.dataset.fb}"]`);if(d)d.closest('details').open=true});
mapInit();


/* CLIENTI */
const CL=[['Giulia B.','Dimagrimento','Check-in mancato 2 settimane','var(--warn)',61,'4 gg fa'],['Marco R.','Ricomposizione','Tutto in linea','var(--ok)',92,'oggi'],['Luca P.','Forza','Recupero sotto 40 da 3 giorni','var(--warn)',78,'ieri'],['Sara M.','Massa','Proteine medie 112 g su 140','var(--warn)',70,'oggi'],['Andrea T.','Salute generale','Tutto in linea','var(--ok)',88,'2 gg fa']];
if($('cl'))$('cl').innerHTML='<tr><th>Cliente</th><th class="hide">Obiettivo</th><th>Segnale</th><th class="n">Aderenza</th><th class="n hide">Ultimo dato</th></tr>'+CL.map(c=>`<tr><td><b>${c[0]}</b></td><td class="hide">${c[1]}</td><td><span class="dot" style="background:${c[3]}"></span>${c[2]}</td><td class="n">${c[4]}%</td><td class="n hide">${c[5]}</td></tr>`).join('');

/* COACH AI */
const SYS=`Sei il coach AI di Davide, coach di nutrizione e allenamento italiano. Rispondi come risponderebbe lui al suo cliente, in italiano, dando del tu.
Stile: diretto, concreto, niente giri di parole. Dai numeri precisi (grammi, kg, serie, minuti) e una sola cosa da fare per prima. Prendi posizione. Frasi brevi alternate a frasi più lunghe. Niente elenchi lunghi, niente emoji, niente frasi da chatbot, niente "è importante notare". Massimo 120 parole salvo richiesta.
Metodo: evidenze scientifiche prima delle mode (es. creatina monoidrato 3-5 g al giorno tutti i giorni, l'orario conta poco). Proteine 1,6-2,2 g/kg. Progressione dei carichi su RPE. Sonno e passi contano quanto la scheda. Usa i dati del cliente qui sotto quando sono pertinenti e citali.
Limiti: non fai diagnosi, non modifichi farmaci. Su dolore acuto, sintomi, patologie, gravidanza o disturbi alimentari dici chiaramente di sentire il medico e che avvisi Davide. Se una domanda richiede di cambiare il piano, proponi la modifica e scrivi che Davide la conferma.
Dati del cliente (Marco, 34 anni, obiettivo ricomposizione): peso 80,2 kg, massa grassa 15,8% (da 18,9% in 12 settimane), recupero Oura 78/100, HRV 68 ms (+9 sulla media), sonno 7h42, strain ieri 14,2, passi ieri 9.870. Piano: 2.450 kcal, 180 g proteine, 270 g carboidrati, 72 g grassi nei giorni di allenamento. Oggi: Spinta A, panca 3x6 a 82,5 kg. Integrazione: creatina 5 g, D3 2.000 UI, omega 3 2 g, whey al bisogno, caffeina 200 mg pre-allenamento.`;
function wearSummary(){try{const W=window.HDAYS?window.HDAYS():[];const ds=W.filter(d=>d.readiness!=null||d.recovery!=null||d.sleepMin!=null||d.hrv!=null);if(!ds.length)return '';
 const last=ds[ds.length-1],avg=(k,n)=>{const v=ds.slice(-n).map(d=>d[k]).filter(x=>x!=null);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null};
 const f=(k,u)=>last[k]!=null?last[k]+u:null;const bits=[['readiness',f('readiness','/100')],['recovery',f('recovery','%')],['sonno',last.sleepMin!=null?fmtMin(last.sleepMin):null],['HRV',f('hrv',' ms')],['FC a riposo',f('rhr',' bpm')],['SpO2',f('spo2','%')],['passi',f('steps','')]].filter(x=>x[1]!=null).map(x=>x[0]+' '+x[1]);
 const src=[...new Set(ds.map(d=>d._src).filter(Boolean))].join(', ');
 return '\nDati wearable reali del cliente (fonte: '+(src||'dispositivo')+', ultimo giorno '+last.day+'): '+bits.join(', ')+'. Medie 7 giorni: sonno '+(avg('sleepMin',7)!=null?fmtMin(Math.round(avg('sleepMin',7))):'n.d.')+', HRV '+(avg('hrv',7)??'n.d.')+' ms, FC a riposo '+(avg('rhr',7)??'n.d.')+' bpm, passi '+(avg('steps',7)??'n.d.')+'. Usali nelle risposte quando sono pertinenti.'}catch(e){return ''}}
const msgs=$('msgs');let hist=[];let sample=null;
function add(r,t){const d=document.createElement('div');d.className='m '+(r==='user'?'u':'a');if(r!=='user'){const w=document.createElement('span');w.className='who';w.textContent='Coach AI · metodo Davide';d.appendChild(w)}const s=document.createElement('span');s.textContent=t;d.appendChild(s);msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;return s}
add('assistant','Ciao Marco. Ho davanti i dati di stanotte: recupero 78, HRV sopra media. Oggi si spinge. Chiedimi quello che vuoi su allenamento, alimentazione o integratori.');
const CH=['Posso prendere la creatina la sera?','Stanotte ho dormito 5 ore, mi alleno lo stesso?','Ho sgarrato a cena, cosa faccio domani?','Perché il peso è salito di 1 kg da ieri?'];
$('chips').innerHTML=CH.map(c=>`<button class="chip" type="button">${c}</button>`).join('');
$('chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b){$('ci').value=b.textContent;ask()}});
const FB='In questo prototipo la risposta dal vivo non è disponibile. Nella versione reale qui risponde il modello addestrato sul metodo di Davide, con i tuoi dati di oggi.';
let busy=false;
async function ask(){const q=$('ci').value.trim();if(!q||busy)return;if(window.PRIVACY&&!(await window.PRIVACY.aiOk())&&!(await window.PRIVACY.ensure('ai'))){$('aiNote').textContent=(await window.PRIVACY.planOk())?'Il Coach AI resta spento finché non dai il consenso all\'uso dell\'AI (Account → Privacy e dati).':window.PRIVACY.NO_PLAN;return}busy=true;$('ci').value='';add('user',q);hist.push({role:'user',content:q});const out=add('assistant','Sto pensando…');
 try{if(!sample)sample=await window.claude?.use?.('sample').catch(()=>null);
  if(!sample){const ac=new AbortController(),to=setTimeout(()=>ac.abort(),45000);let au={};try{const D=window.DC;if(D&&D.sb){const{data}=await D.sb.auth.getSession();if(data.session)au={authorization:'Bearer '+data.session.access_token}}}catch(x){}const r=await fetch('/api/coach',{method:'POST',signal:ac.signal,headers:{'content-type':'application/json',...au},body:JSON.stringify({mode:'chat',context:SYS+wearSummary(),messages:hist})}).catch(x=>{throw{code:'api',msg:x&&x.name==='AbortError'?'nessuna risposta in 45 secondi':'rete non raggiungibile'}}).finally(()=>clearTimeout(to));const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:'api',msg:j.error};out.textContent=j.text;hist.push({role:'assistant',content:j.text});busy=false;msgs.scrollTop=msgs.scrollHeight;return}
  const m=[{role:'user',content:SYS+'\n\nPrima domanda del cliente:\n'+hist[0].content},...hist.slice(1)];
  const r=await sample(m,{cache:false,onText:({text})=>{out.textContent=text;msgs.scrollTop=msgs.scrollHeight}});
  out.textContent=r.text;hist.push({role:'assistant',content:r.text})}
 catch(e){out.textContent=e&&e.code==='rate_limited'?'Troppe domande in poco tempo, riprova tra un minuto.':FB;hist.pop();$('aiNote').textContent=e&&e.code&&e.code!=='none'?'Risposta AI non disponibile ('+(e.msg||e.code)+').':''}
 busy=false}
$('cf').addEventListener('submit',e=>{e.preventDefault();ask()});
$('ci').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();ask()}});

/* AVATAR 3D (mockup) */
(function(){const cv=$('av'),st=$('stage');if(!window.THREE){$('phN').textContent='Anteprima 3D non disponibile in questo browser.';return}
 const T=THREE;let R;try{R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true})}catch(e){$('phN').textContent='Anteprima 3D non disponibile (WebGL spento).';return}
 R.setPixelRatio(Math.min(devicePixelRatio,2));
 const sc=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,50);cam.position.set(0,1.15,4.2);cam.lookAt(0,.92,0);
 sc.add(new T.AmbientLight(rcN(0x8fb6e8),.35));
 const key=new T.SpotLight(rcN(0xe8f4ff),1.6,12,.5,.6);key.position.set(0,4.2,1.6);key.target.position.set(0,.8,0);sc.add(key,key.target);
 const rimL=new T.PointLight(rcN(0x2f8cff),1.4,6);rimL.position.set(-1.6,1.4,-1.2);const rimR=rimL.clone();rimR.position.set(1.6,1.2,-1.2);sc.add(rimL,rimR);
 const fill=new T.DirectionalLight(0xffffff,.35);fill.position.set(1,2,3);sc.add(fill);
 /* piedistallo */
 const ped=new T.Group();const metal=new T.MeshStandardMaterial({color:rcN(0x0d131d),metalness:.85,roughness:.3});
 const b1=new T.Mesh(new T.CylinderGeometry(.78,.86,.14,64),metal);b1.position.y=-.07;
 const b2=new T.Mesh(new T.CylinderGeometry(.62,.7,.06,64),metal);b2.position.y=.03;
 const glow=new T.MeshBasicMaterial({color:rcN(0x5fb4ff)});
 const r1=new T.Mesh(new T.TorusGeometry(.79,.012,8,96),glow);r1.rotation.x=Math.PI/2;
 const r2=new T.Mesh(new T.TorusGeometry(.63,.008,8,96),glow);r2.rotation.x=Math.PI/2;r2.position.y=.06;
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),rg=g.createRadialGradient(64,64,0,64,64,64);{const q=rc('#5fb4ff'),u=[1,3,5].map(i=>parseInt(q.slice(i,i+2),16)).join(',');rg.addColorStop(0,'rgba('+u+',.55)');rg.addColorStop(1,'rgba('+u+',0)')};g.fillStyle=rg;g.fillRect(0,0,128,128);
 const halo=new T.Mesh(new T.PlaneGeometry(3.2,3.2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));halo.rotation.x=-Math.PI/2;halo.position.y=-.14;
 const beam=new T.Mesh(new T.CylinderGeometry(.6,.6,2.6,48,1,true),new T.MeshBasicMaterial({color:rcN(0x5fb4ff),transparent:true,opacity:.05,side:T.DoubleSide,depthWrite:false}));beam.position.y=1.3;
 ped.add(halo,b1,b2,r1,r2,beam);sc.add(ped);
 /* corpo */
 const body=new T.Group();body.position.y=.06;sc.add(body);
 const glbG=new T.Group();glbG.position.y=.06;glbG.visible=false;sc.add(glbG);
 window.AV={show(on){glbG.visible=!!on&&glbG.children.length>0;body.visible=!glbG.visible},
  load(buf){return new Promise((ok,no)=>{if(!T.GLTFLoader)return no(new Error('loader'));new T.GLTFLoader().parse(buf,'',g=>{
   while(glbG.children.length)glbG.remove(glbG.children[0]);const o=g.scene||g.scenes[0];
   o.traverse(n=>{if(n.isMesh){const ms=Array.isArray(n.material)?n.material:[n.material];ms.forEach(m=>{if(m.map)m.map.encoding=T.LinearEncoding;if('metalness'in m)m.metalness=Math.min(m.metalness,.1);if('roughness'in m)m.roughness=Math.max(m.roughness,.6);m.needsUpdate=true})}});
   let b=new T.Box3().setFromObject(o),sz=b.getSize(new T.Vector3());
   if(sz.z>sz.y*1.4&&sz.z>sz.x){o.rotation.x=-Math.PI/2;b=new T.Box3().setFromObject(o);sz=b.getSize(new T.Vector3())}
   const k=1.78/Math.max(sz.y,.001);o.scale.multiplyScalar(k);b=new T.Box3().setFromObject(o);const c=b.getCenter(new T.Vector3());
   o.position.x-=c.x;o.position.z-=c.z;o.position.y-=b.min.y;glbG.add(o);ok()},no)})}};
 const skin=new T.MeshStandardMaterial({color:S.skin||rcN(0xd8b49a),roughness:.55,metalness:.05});
 const hairM=new T.MeshStandardMaterial({color:S.hair||rcN(0x2a1d16),roughness:.85});let faceM=null;
 const brief=new T.MeshStandardMaterial({color:rcN(0x0b0d12),roughness:.5});
 const shirt=new T.MeshStandardMaterial({color:rcN(0x1572e8),roughness:.7});
 const pants=new T.MeshStandardMaterial({color:rcN(0x1a1f29),roughness:.8});
 let clothed=0,idx=S.pr.length-1;
 const M=(geo,mat,x,y,z,sx,sy,sz,rz)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z||0);m.scale.set(sx||1,sy||1,sz||1);if(rz)m.rotation.z=rz;body.add(m);return m};
 const sph=new T.SphereGeometry(1,32,24);
 const cyl=(a,b,h)=>new T.CylinderGeometry(a,b,h,28);
 function build(){while(body.children.length){const o=body.children.pop();if(o.geometry!==sph)o.geometry.dispose()}
  const p=S.pr[Math.min(idx,S.pr.length-1)],fat=p[1],lean=p[0]*(1-p[1]/100);
  const f=Math.max(0,Math.min(1,(fat-8)/20)),m=Math.max(0,Math.min(1,(lean-55)/25));
  const waist=.25+.11*f,chest=.29+.05*m+.02*f,sh=.39+.06*m,arm=.06+.022*m+.012*f,thigh=.105+.03*f+.02*m;
  const top=clothed?shirt:skin,low=clothed?pants:skin,hip=clothed?pants:brief;
  M(sph,hip,0,.99,0,waist*1.02,.13,waist*.7);
  M(cyl(chest*.92,waist,.36),top,0,1.17,0,1,1,.72);
  M(cyl(sh*.92,chest*.95,.34),top,0,1.42,0,1,1,.5);
  M(sph,top,0,1.59,0,sh*.9,.06,.15);
  M(cyl(.05,.058,.12),skin,0,1.66);M(sph,skin,0,1.81,0,.105,.13,.115);
  if(S.hair!==undefined||faceM){const hc=M(new T.SphereGeometry(1,32,16,0,Math.PI*2,0,Math.PI*.42),hairM,0,1.835,-.008,.112,.115,.122);hc.rotation.x=-.25}
  if(faceM){const fc=M(new T.CircleGeometry(.075,40),faceM,0,1.8,.108);fc.rotation.x=-.05}
  for(const s of[-1,1]){
   M(sph,top,s*sh,1.53,0,arm*1.35,arm*1.25,arm*1.25);
   M(cyl(arm,arm*.82,.32),clothed?shirt:skin,s*(sh+.035),1.33,0,1,1,1,s*.1);
   M(cyl(arm*.78,arm*.55,.3),skin,s*(sh+.07),1.03,0,1,1,1,s*.06);
   M(sph,skin,s*(sh+.085),.84,0,.045,.07,.03);
   M(cyl(thigh,thigh*.62,.46),clothed?pants:skin,s*.12,.7,0);
   if(!clothed)M(cyl(thigh*1.02,thigh*.95,.1),brief,s*.12,.89,0);
   M(cyl(.075+.01*m,.048,.42),low,s*.12,.27,0);
   M(new T.BoxGeometry(.09,.05,.2),new T.MeshStandardMaterial({color:clothed?rcN(0xf2f5f9):rcN(0xc9a68d),roughness:.6}),s*.12,.04,.04)}
  $('wkL').textContent=`Settimana ${idx+1}: ${p[0].toFixed(1).replace('.',',')} kg, massa grassa ${p[1].toFixed(1).replace('.',',')}%`}
 build();
 const wk=$('wk');wk.max=S.pr.length-1;wk.value=idx;wk.oninput=()=>{idx=+wk.value;build()};addEventListener('pr',()=>{idx=S.pr.length-1;wk.max=idx;wk.value=idx;build()});
 $('m3d').querySelector('.seg').addEventListener('click',e=>{const b=e.target.closest('[data-cl]');if(!b)return;clothed=+b.dataset.cl;st.querySelectorAll('[data-cl]').forEach(x=>x.classList.toggle('on',x===b));build()});
 $('ph').onchange=e=>{const f=e.target.files[0];if(!f)return;const i=$('phI');i.src=URL.createObjectURL(f);i.hidden=false;
  i.onload=()=>{try{const r=readPhoto(i);if(!r){$('phN').textContent='Non trovo un volto chiaro in questa foto. Prova una foto frontale con buona luce.';return}
   skin.color.setRGB(r.s[0]/255,r.s[1]/255,r.s[2]/255);S.skin=skin.color.getHex();
   if(r.h){hairM.color.setRGB(r.h[0]/255,r.h[1]/255,r.h[2]/255);S.hair=hairM.color.getHex()}
   const tx=new T.CanvasTexture(r.face);faceM=new T.MeshStandardMaterial({map:tx,roughness:.6});save();build();
   $('phN').textContent='Applicati tono della pelle, colore dei capelli e volto ricavati dalla foto (analisi solo in questo browser, la foto non viene inviata). La forma del corpo resta quella dei dati della bilancia.'}
  catch(err){$('phN').textContent='Non riesco a leggere questa foto.'}}};
 /* analisi foto: pixel di pelle nella metà alta, capelli sopra il volto, ritaglio del viso */
 function readPhoto(img){const W=160,H=Math.round(160*img.naturalHeight/img.naturalWidth),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.drawImage(img,0,0,W,H);const d=g.getImageData(0,0,W,H).data;
  const isSkin=(r,gg,b)=>{const y=.299*r+.587*gg+.114*b,cb=128-.168736*r-.331264*gg+.5*b,cr=128+.5*r-.418688*gg-.081312*b;return y>45&&cb>=77&&cb<=127&&cr>=137&&cr<=173&&r>b};
  let n=0,sr=0,sg=0,sb=0,x0=W,x1=0,y0=H,y1=0;const lim=Math.round(H*.6);
  for(let y=0;y<lim;y++)for(let x=0;x<W;x++){const k=(y*W+x)*4;if(isSkin(d[k],d[k+1],d[k+2])){n++;sr+=d[k];sg+=d[k+1];sb+=d[k+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(n<40)return null;const s=[sr/n,sg/n,sb/n];
  let hn=0,hr=0,hg=0,hb=0;const hy0=Math.max(0,y0-Math.round((y1-y0)*.35));
  for(let y=hy0;y<y0+Math.round((y1-y0)*.08);y++)for(let x=x0;x<=x1;x++){const k=(y*W+x)*4,r=d[k],gg=d[k+1],b=d[k+2],l=(r+gg+b)/3;if(l<(s[0]+s[1]+s[2])/3*.75&&!isSkin(r,gg,b)&&!(b>r+25)){hn++;hr+=r;hg+=gg;hb+=b}}
  const hair=hn>15?[hr/hn,hg/hn,hb/hn]:null;
  const sx=img.naturalWidth/W,cx=(x0+x1)/2*sx,fy=y0*sx,fw=(x1-x0)*sx,side=Math.max(fw,(y1-y0)*sx*.75)*.95,cy=fy+side*.55;
  const fc=document.createElement('canvas');fc.width=fc.height=256;const fg=fc.getContext('2d');fg.fillStyle=`rgb(${s.map(Math.round)})`;fg.fillRect(0,0,256,256);
  fg.save();fg.beginPath();fg.arc(128,128,124,0,Math.PI*2);fg.clip();fg.drawImage(img,cx-side/2,cy-side/2,side,side,0,0,256,256);fg.restore();
  return{s,h:hair,face:fc}}
 let rot=.5,vel=0,drag=null,idle=0;const red=matchMedia('(prefers-reduced-motion: reduce)').matches;
 cv.addEventListener('pointerdown',e=>{drag=e.clientX;cv.setPointerCapture(e.pointerId);st.style.cursor='grabbing'});
 cv.addEventListener('pointermove',e=>{if(drag===null)return;const d=(e.clientX-drag)*.012;rot+=d;vel=d;drag=e.clientX;idle=0});
 const up=()=>{drag=null;st.style.cursor=''};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 const size=()=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w)return;R.setSize(w,h,false);cam.aspect=w/h;cam.position.z=w/h<1?4.9:3.9;cam.updateProjectionMatrix()};
 const ro2=new ResizeObserver(size);ro2.observe($('cvb'));size();
 let t=0;(function loop(){requestAnimationFrame(loop);if(!st.offsetParent)return;t+=.016;
  if(drag===null){vel*=.93;rot+=vel;idle++;if(!red&&idle>90)rot+=.004}
  body.rotation.y=rot;glbG.rotation.y=rot;{const H={};new T.Color(rcN(0x5fb4ff)).getHSL(H);r1.material.color.setHSL(H.h,H.s,Math.min(.92,H.l-.07+.06*Math.sin(t*2)))}R.render(sc,cam)})();
})();

/* AVATAR DA GEMINI: viste caricate, salvate in IndexedDB su questo dispositivo */
(function(){const GN=['Fronte','3/4 destra','Profilo destro','Dietro destra','Schiena','Dietro sinistra','Profilo sinistro','3/4 sinistra'];
 let G=new Array(8).fill(null),gi=0,mode=null,glb=null;G[0]=DEF;
 const idb=new Promise(ok=>{try{const q=indexedDB.open('appsalute',1);q.onupgradeneeded=()=>q.result.createObjectStore('g');q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}catch(e){ok(null)}});
 const saveG=async()=>{const d=await idb;if(d)try{d.transaction('g','readwrite').objectStore('g').put(G,'views')}catch(e){}};
 function render(){const has=G.some(Boolean);if(!mode)mode=glb?'glb':has?'g':'m';if(mode==='glb'&&!glb)mode=has?'g':'m';if(mode==='g'&&!has)mode='m';const g=mode==='g',q=mode==='glb';
  window.AV&&AV.show(q);
  $('gbox').hidden=!g;$('av').style.visibility=g?'hidden':'visible';$('m3d').hidden=g||q;$('avTag').hidden=g;$('avTag').textContent=q?'Modello 3D da una foto':'Mockup: avatar stilizzato';$('gAng').hidden=!g;
  $('vm').querySelectorAll('button').forEach(b=>{const v=b.dataset.v;b.hidden=v==='glb'?!glb:v==='g'?!has:false;b.classList.toggle('on',v===mode)});$('vm').hidden=!glb&&!has;
  const QT='Trascina per ruotare il modello 3D a 360°.';if(q)$('phN').textContent=QT;else if($('phN').textContent===QT)$('phN').textContent='Trascina per ruotare. Le proporzioni seguono peso e massa grassa della bilancia.';
  if(g){if(!G[gi])gi=G.findIndex(Boolean);$('gimg').src=G[gi];$('gAng').textContent=GN[gi]+' · '+G.filter(Boolean).length+' di 8 viste'}
  $('gth').innerHTML=g?GN.map((n,i)=>`<button type="button" data-g="${i}" class="${i===gi?'on':''}" title="${n}" aria-label="Vista ${n}">${G[i]?'':i+1}</button>`).join(''):'';
  if(g)$('gth').querySelectorAll('button').forEach(b=>{const i=+b.dataset.g;if(G[i])b.style.backgroundImage=`url(${G[i]})`});
  const GT='Trascina per ruotare. Tocca una miniatura vuota per aggiungere quella vista.';if(g)$('phN').textContent=GT;else if($('phN').textContent===GT)$('phN').textContent='Trascina per ruotare. Le proporzioni seguono peso e massa grassa della bilancia.'}
 function step(d){for(let t=1;t<=8;t++){const i=(gi+d*t+8)%8;if(G[i]){gi=i;return render()}}}
 const rd=f=>new Promise(ok=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const s=Math.min(1,1100/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*s|0;c.height=im.naturalHeight*s|0;c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.88))};im.onerror=()=>ok(null);im.src=u});
 let slot=null;
 $('gin').onchange=async e=>{const fs=[...e.target.files].sort((a,b)=>a.lastModified-b.lastModified);if(!fs.length)return;
  if(slot!==null&&fs.length===1){G[slot]=await rd(fs[0]);gi=slot}
  else{if(G[0]===DEF)G[0]=null;let i=0;for(const f of fs){while(i<8&&G[i])i++;if(i>=8)break;G[i]=await rd(f);i++}gi=G.findIndex(Boolean)}
  slot=null;mode='g';e.target.value='';saveG();render()};
 $('gth').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;const i=+b.dataset.g;if(G[i]){gi=i;render()}else{slot=i;$('gin').click()}});
 $('vm').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){mode=b.dataset.v;render()}});
 const loadGLB=async(buf,save)=>{try{await AV.load(buf.slice(0));glb=buf;mode='glb';if(save){const d=await idb;if(d)try{d.transaction('g','readwrite').objectStore('g').put(buf,'glb')}catch(e){}}}catch(e){$('phN').textContent='Non riesco a leggere questo file 3D. Serve un .glb (export GLB da TRELLIS, Hunyuan3D, Tripo o Meshy).'}render()};
 window.loadAvatarGLB=buf=>loadGLB(buf,true);
 window.viewGLB=buf=>loadGLB(buf,false);window.viewOwnGLB=async()=>{const d=await idb;if(!d)return false;const b=await new Promise(ok=>{try{const r=d.transaction('g').objectStore('g').get('glb');r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch(e){ok(null)}});if(b){await loadGLB(b,false);return true}mode='g';render();return false};
 window.setAvatarPhoto=url=>{G[0]=url;gi=0;mode='g';saveG();render()};
 $('gl').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('phN').textContent='Carico il modello 3D…';loadGLB(await f.arrayBuffer(),true)};
 let dx=null;const gb=$('gbox');
 gb.addEventListener('pointerdown',e=>{dx=e.clientX;gb.setPointerCapture(e.pointerId)});
 gb.addEventListener('pointermove',e=>{if(dx===null)return;const d=e.clientX-dx;if(Math.abs(d)>36){step(d>0?-1:1);dx=e.clientX}});
 gb.addEventListener('pointerup',()=>dx=null);gb.addEventListener('pointercancel',()=>dx=null);
 (async()=>{const d=await idb;if(d){try{const q=d.transaction('g').objectStore('g').get('views');q.onsuccess=()=>{if(Array.isArray(q.result)&&q.result.some(Boolean)){G=q.result}render()};const q2=d.transaction('g').objectStore('g').get('glb');q2.onsuccess=()=>{if(q2.result&&window.AV)loadGLB(q2.result,false)};q.onerror=render}catch(e){render()}}else render()})();
 render();
})();

route();
}
