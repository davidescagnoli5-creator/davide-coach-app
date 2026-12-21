// Orbita: Classifica colli di bottiglia + Canali (YouTube automatico, LinkedIn profilo automatico limitato, altri via export) + presidio
(function(){
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const N=n=>n==null?'–':String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const EU=n=>'€ '+String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const med=a=>{a=a.filter(x=>x!=null&&!isNaN(x));if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const pct=(a,b)=>(a==null||!b)?null:Math.round((a-b)/b*100);
const ago=t=>{if(!t)return'';const h=(Date.now()-new Date(t))/36e5;return h<1?'meno di un\'ora fa':h<24?Math.round(h)+' ore fa':Math.round(h/24)+' giorni fa';};
const PL={youtube:'YouTube',instagram:'Instagram',tiktok:'TikTok',facebook:'Facebook',linkedin:'LinkedIn',x:'X',threads:'Threads',google:'Google recensioni'};
const PCOL={youtube:'#FF3B30',instagram:'#C13584',tiktok:'#0B0D12',facebook:'#1877F2',linkedin:'#0A66C2',google:'#14915A',x:'#0B0D12',threads:'#0B0D12'};

// ---------- CLASSIFICA ----------
function fallbackRanking(a){
  return (a.areas||[]).slice().sort((p,q)=>p.score-q.score).map(x=>({area:x.name,title:x.name+': punteggio '+x.score+'/100',bottleneck:'',eur_month:null,when:'',urgency:100-x.score,tools:[]}));
}
window.renderClassifica=function(d){
  const host=document.getElementById('rankHost'); if(!host) return;
  const a=d.audit; if(!a){host.innerHTML='<div class="card"><p class="muted">La classifica arriva col primo audit.</p></div>';return;}
  const R=(a.notes&&a.notes.ranking)||fallbackRanking(a), T=(a.notes&&a.notes.tools)||{}, done=d.done||{};
  const tot=R.reduce((s,x)=>s+(x.eur_month||0),0);
  const acts=a.actions||[];
  const actsFor=area=>acts.filter(x=>x.area===area);
  host.innerHTML=`
  ${presidioCard(d)}
  <div class="card rkHead"><h2>Colli di bottiglia, dal più urgente</h2>
   <p class="muted" style="margin:0">${R.length} fronti analizzati. In gioco ${tot?`almeno <b style="color:var(--rosso)">${EU(tot)}/mese</b> sui fronti con un valore misurato`:'su ogni fronte'}. Ogni voce ha uno strumento pronto da copiare e usare oggi.</p></div>
  <div class="rkList">${R.map((x,i)=>{
    const u=x.urgency||0, col=u>=75?'var(--rosso)':u>=50?'var(--ambra)':'var(--blu)';
    const ac=actsFor(x.area);
    return `<div class="card rk" style="--c:${col}" data-od='${E(JSON.stringify({area:x.area,title:x.title,why:x.bottleneck,urgency:x.urgency,when:x.when,eur_month:x.eur_month,tools:x.tools||[]}))}'>
      <div class="rkTop"><div class="rkN">${i+1}</div>
        <div class="rkMain"><div class="rkMeta"><span class="pill">${E(x.area)}</span>${x.when?`<span class="rkWhen">${E(x.when)}</span>`:''}</div>
        <h3>${E(x.title)}</h3>${x.bottleneck?`<p class="rkB">${E(x.bottleneck)}</p>`:''}</div>
        <div class="rkU"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="#E7F1FD" stroke-width="5"/><circle cx="22" cy="22" r="18" fill="none" stroke="${col.replace('var(--rosso)','#D93636').replace('var(--ambra)','#C77700').replace('var(--blu)','#1572E8')}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${113*u/100} 113" transform="rotate(-90 22 22)"/><text x="22" y="27" text-anchor="middle" font-size="13" font-weight="800">${u}</text></svg><small>urgenza</small></div>
      </div>
      ${x.eur_month?`<div class="rkEur">In gioco: <b>${EU(x.eur_month)}/mese</b></div>`:''}
      ${ac.length?`<div class="rkActs">${ac.map(y=>`<label class="act ${done[y.key]?'done':''}" data-k="${E(y.key)}"><input type="checkbox" ${done[y.key]?'checked':''}><div><div class="t">${E(y.title)}</div></div></label>`).join('')}</div>`:''}
      <button class="p sm detailBtn" type="button" data-od-open data-od='${E(JSON.stringify({area:x.area,title:x.title,why:x.bottleneck,urgency:x.urgency,when:x.when,eur_month:x.eur_month,tools:x.tools||[]}))}'>Apri piano concreto: chi, quando, probabilità, script</button>
      ${(x.tools||[]).filter(k=>T[k]).map(k=>`<details class="tool"><summary>Strumento pronto: ${E(T[k].title)}</summary><pre>${E(T[k].body)}</pre><button class="p cp" type="button" data-k="${E(k)}">Copia</button></details>`).join('')}
    </div>`;}).join('')}</div>`;
  if(window.orbitaWireDetails) orbitaWireDetails(d);
  host.querySelectorAll('.cp').forEach(b=>b.onclick=async()=>{const t=T[b.dataset.k].body;try{await navigator.clipboard.writeText(t);}catch(e){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}b.textContent='Copiato';setTimeout(()=>b.textContent='Copia',1600);});
  host.querySelectorAll('.rkActs input').forEach(cb=>cb.onchange=()=>window.orbitaToggle&&window.orbitaToggle(cb.closest('.act').dataset.k,cb.checked));
};

function presidioCard(d){
  const ch=d.channels||{}, a=d.audit, rep=(d.reports||[])[0];
  const rows=[
    ['Audit completo', a?.created_at?ago(a.created_at):'mai', 'ogni lunedì mattina'],
    ['Report giornaliero', rep?.created_at?ago(rep.created_at):'in arrivo', 'ogni giorno alle 7:35'],
    ...Object.entries(ch).map(([p,c])=>[PL[p]||p, ago(c.fetched_at), c.data?.status==='riferimento_limitato'?'profilo collegato, lettura limitata':c.source==='auto'?'lettura automatica':c.source==='export'?'da file caricato':'da profilo pubblico'])
  ];
  return `<div class="card presidio" data-od='${E(JSON.stringify({area:'Dati e controllo',title:'Presidio attivo: cosa controlla il drone',why:'Audit, report e canali collegati con ultimo aggiornamento.'}))}'><div class="pz"><span class="dot"></span><h2 style="margin:0;color:#9CC3F5">Presidio attivo</h2></div>
  <div class="pzRows">${rows.map(r=>`<div><small>${E(r[0])}</small><b>${E(r[1])}</b><span>${E(r[2])}</span></div>`).join('')}</div></div>`;
}

// ---------- CANALI ----------
const STYLE=[
  ['Parla a un\'età precisa (40, 50, 60)',/over ?\d0|dopo i \d0|\d0 anni|\b[456]0enn/i],
  ['Numero o lista nel titolo',/^\s*\d|\b\d+\s+(errori|abitudini|cose|segnali|tecniche|integratori|principi|problemi|strumenti|domande|fattori|variabili|esami|imprenditori)/i],
  ['Domanda nel titolo',/\?/],
  ['Storia o caso reale',/storia|caso reale|ho allenato|ho trasformato|prima e dopo|la mia/i],
  ['Smonta un mito o un errore',/mito|errore|fuffa|non ti dicono|verità|non è normale|non sgrassa|ingann/i],
  ['Hashtag nel titolo',/#/],
];
function styleRows(list){
  return STYLE.map(([l,re])=>{const y=list.filter(v=>re.test(v.title||'')),n=list.filter(v=>!re.test(v.title||''));
    if(y.length<2||n.length<2) return null; const my=med(y.map(v=>v.views)),mn=med(n.map(v=>v.views)); return {l,ny:y.length,my,mn,d:pct(my,mn)};}).filter(Boolean).sort((a,b)=>b.d-a.d);
}
function seriesChart(list,median,label,link){
  // list in ordine cronologico (vecchio -> nuovo)
  if(list.length<3) return '';
  const W=640,H=150,pb=18,mx=Math.max(...list.map(v=>v.views||0),1),bw=W/list.length;
  const y=v=>H-pb-(Math.sqrt((v||0)/mx))*(H-pb-6);
  const bars=list.map((v,i)=>{const c=v.views>=median*1.5?'#14915A':v.views<median*.5?'#D93636':'#1572E8';
    return `<a href="${link(v)}" target="_blank" rel="noopener"><rect x="${i*bw+bw*.15}" y="${y(v.views)}" width="${Math.max(1,bw*.7)}" height="${H-pb-y(v.views)}" rx="${Math.min(3,bw*.3)}" fill="${c}"><title>${E(v.title)}: ${N(v.views)}</title></rect></a>`;}).join('');
  return `<div class="ser"><div class="serL">${E(label)}: ogni barra è un contenuto, dal più vecchio (sinistra) al più nuovo (destra). Verde = sopra 1,5 volte la mediana, rosso = sotto metà.</div>
  <div style="position:relative"><span class="serM" style="top:calc(${(y(median)/H*100).toFixed(1)}% - 17px)">mediana ${N(median)}</span><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="serS">${bars}<line x1="0" x2="${W}" y1="${y(median)}" y2="${y(median)}" stroke="#0B0D12" stroke-dasharray="4 4" opacity=".45" vector-effect="non-scaling-stroke"/></svg></div></div>`;
}
function groupBlock(key,g,list,plat,link){
  const lab={long:'Video lunghi',short:'Shorts',post:'Post'}[key]||key;
  const tr=g.trend, dl=tr?pct(tr.newest,Math.max(tr.oldest,tr.middle)):null, dm=tr?pct(tr.newest,tr.middle):null;
  const ord=list.slice().sort((a,b)=>(b.ord??0)-(a.ord??0)); // per YouTube ord 0 = più recente
  const chron=plat==='youtube'?ord:list.slice().sort((a,b)=>new Date(a.published||0)-new Date(b.published||0));
  const st=styleRows(list);
  const bl=g.by_length&&Object.keys(g.by_length).length?Object.entries(g.by_length).sort((a,b)=>b[1].median-a[1].median):null;
  let verdict='';
  if(tr){ verdict = dl<=-30?`<div class="al bad">Stanno perdendo: gli ultimi ${tr.n} fanno ${N(tr.newest)} visualizzazioni mediane, prima ${N(tr.middle)} e all'inizio ${N(tr.oldest)} (${dl}% sul periodo migliore).</div>`
    : dl>=20?`<div class="al good">Stanno crescendo: ultimi ${tr.n} a ${N(tr.newest)} contro ${N(tr.oldest)} (+${dl}%).</div>`
    : `<div class="al">Stabili: ultimi ${tr.n} a ${N(tr.newest)}, prima ${N(tr.middle)}, all'inizio ${N(tr.oldest)}.</div>`; }
  return `<div class="grp"><h3>${lab} <span class="muted" style="font-weight:500;font-size:14px">${g.count} analizzati${g.per_month?` · ${g.per_month} negli ultimi 30 giorni`:''}</span></h3>
  <div class="kpis" style="margin:10px 0">
    <div class="kpi"><small>Mediana</small><b>${N(g.median)}</b></div>
    <div class="kpi"><small>Ultimi</small><b>${N(tr?tr.newest:g.recent_median)}</b>${dm!=null?`<div class="dl ${dm<0?'dn':'up'}">${dm>0?'+':''}${dm}% sul periodo prima</div>`:''}</div>
    <div class="kpi"><small>Migliore</small><b>${N(g.top?.[0]?.views)}</b></div>
    ${g.eng!=null?`<div class="kpi"><small>Interazioni mediane</small><b>${(g.eng*100).toFixed(1).replace('.',',')}%</b></div>`:`<div class="kpi"><small>Peggiore</small><b>${N(g.bottom?.[0]?.views)}</b></div>`}
  </div>
  ${verdict}
  ${seriesChart(chron,g.median,lab,link)}
  <div class="grid g2" style="margin-top:12px">
   <div><h4>Quando performano</h4>${(g.top||[]).map(v=>`<a class="vid" href="${link(v)}" target="_blank" rel="noopener"><b>${N(v.views)}</b><span>${E(v.title)}</span></a>`).join('')}</div>
   <div><h4>Quando perdono</h4>${(g.bottom||[]).map(v=>`<a class="vid low" href="${link(v)}" target="_blank" rel="noopener"><b>${N(v.views)}</b><span>${E(v.title)}</span></a>`).join('')}</div>
  </div>
  ${st.length?`<h4>Modalità comunicativa: cosa cambia le visualizzazioni</h4><div class="sty">${st.map(s=>`<div class="styR"><span>${E(s.l)} <small class="muted">(${s.ny})</small></span><b class="${s.d>=0?'up':'dn'}">${s.d>0?'+':''}${s.d}%</b><small class="muted">${N(s.my)} contro ${N(s.mn)}</small></div>`).join('')}</div>`:''}
  ${bl?`<h4>Durata</h4><div class="sty">${bl.map(([k,v])=>`<div class="styR"><span>${E(k)} <small class="muted">(${v.n})</small></span><b>${N(v.median)}</b><small class="muted">mediana</small></div>`).join('')}</div>`:''}
  </div>`;
}
function ytAdvice(an){
  const out=[], L=an.long, S=an.short;
  if(S?.trend&&pct(S.trend.newest,S.trend.middle)<=-30) out.push(`Shorts: torna al formato che rendeva (età + problema concreto). Gli ultimi ${S.trend.n} sono a ${N(S.trend.newest)} contro ${N(S.trend.middle)} del periodo prima.`);
  if(L?.trend&&pct(L.trend.newest,L.trend.oldest)<=-30) out.push(`Video lunghi: ${L.per_month||'molti'} in 30 giorni con mediana ${N(L.trend.newest)}. Meno video con titoli più specifici: i migliori parlano di un problema fisico preciso.`);
  if(L?.by_length){const b=Object.entries(L.by_length).sort((a,b)=>b[1].median-a[1].median)[0]; if(b) out.push(`Durata che rende di più nei lunghi: ${b[0]} (${N(b[1].median)} mediana su ${b[1].n} video).`);}
  if(an.weekday){const w=Object.entries(an.weekday).filter(x=>x[1].n>=2).sort((a,b)=>b[1].median-a[1].median); if(w.length>1) out.push(`Giorno migliore per pubblicare (ultimi 15 con data): ${w[0][0]} (${N(w[0][1].median)}), peggiore ${w[w.length-1][0]} (${N(w[w.length-1][1].median)}).`);}
  if(an.title_words_top?.length) out.push(`Parole presenti solo nei titoli migliori: ${an.title_words_top.slice(0,6).join(', ')}. Solo nei peggiori: ${(an.title_words_bottom||[]).slice(0,5).join(', ')}.`);
  return out;
}
function genericAdvice(g,plat){
  const out=[]; if(!g) return out;
  if(g.trend){const d=pct(g.trend.newest,g.trend.oldest); out.push(d<=-30?`${PL[plat]}: gli ultimi contenuti rendono il ${-d}% in meno dei primi del file.`:d>=20?`${PL[plat]}: in crescita del ${d}%.`:`${PL[plat]}: andamento stabile.`);}
  const st=styleRows(g._list||[]); if(st[0]&&st[0].d>15) out.push(`Funziona di più: ${st[0].l.toLowerCase()} (+${st[0].d}%).`);
  if(st.length&&st[st.length-1].d<-15) out.push(`Rende di meno: ${st[st.length-1].l.toLowerCase()} (${st[st.length-1].d}%).`);
  return out;
}

const EXPORT_STEPS={
  instagram:['Dal computer apri business.facebook.com e scegli il tuo profilo.','Menu a sinistra: Insights, poi Contenuti.','In alto a destra: Esporta dati, formato CSV, periodo ultimi 90 giorni.','Torna qui e carica il file scaricato.'],
  facebook:['Dal computer apri business.facebook.com e scegli la pagina.','Insights, poi Contenuti, filtro "Facebook".','Esporta dati, CSV, ultimi 90 giorni.','Carica qui il file.'],
  tiktok:['Dal computer apri tiktok.com/tiktokstudio.','Menu a sinistra: Analisi (Analytics).','In alto a destra: Scarica dati (Download data), ultimi 60 giorni.','Carica qui il file (CSV o Excel).'],
  linkedin:['Apri linkedin.com dal computer e vai sul tuo profilo.','Nella sezione Analisi tocca "Impressioni dei post".','In alto a destra: Esporta, periodo ultimi 365 giorni.','Carica qui il file Excel.'],
};

window.renderCanali=function(d){
  const host=document.getElementById('chHost'); if(!host) return;
  const ch=d.channels||{};
  const yt=ch.youtube;
  let html='';
  // griglia canali
  const plats=['youtube','instagram','tiktok','facebook','linkedin','google'];
  html+=`<div class="chGrid">${plats.map(p=>{const c=ch[p], dt=c&&c.data||{}; const fol=dt.channel?.subs||dt.followers; const st=!c?'da collegare':dt.status==='riferimento_limitato'?'collegato · limitato':c.source==='auto'?'automatico':c.source==='export'?'da file':'profilo pubblico';
    return `<button class="chC ${c?'':'off'}" data-pl="${p}" style="--pc:${PCOL[p]}"><i></i><b>${PL[p]}</b><span>${fol?E(typeof fol==='number'?N(fol):fol)+' '+(p==='google'?'recensioni':'follower'):'&nbsp;'}</span><small>${st}${c?.fetched_at?' · '+ago(c.fetched_at):''}</small></button>`;}).join('')}</div>`;
  // YouTube
  if(yt&&yt.data&&yt.data.analysis){
    const D=yt.data, an=D.analysis, vids=D.videos||[];
    const link=v=>'https://www.youtube.com/'+(v.type==='short'||(!v.type&&false)?'shorts/':'watch?v=')+v.id;
    const linkL=v=>'https://www.youtube.com/watch?v='+v.id, linkS=v=>'https://www.youtube.com/shorts/'+v.id;
    const adv=ytAdvice(an);
    html+=`<div class="card chD" id="ch-youtube" data-od='${E(JSON.stringify({area:'Contenuti e social',channel:'youtube',title:'YouTube: piano contenuti dal canale collegato'}))}'><div class="chH"><div><h2 style="margin:0">YouTube · ${E(D.channel?.title||yt.handle)}</h2><div class="muted" style="font-size:13px">${D.channel?.subs?E(D.channel.subs)+' iscritti':'iscritti non letti'}${D.channel?.videos_total?' · '+N(D.channel.videos_total)+' video totali':''}${D.channel?.views_total?' · '+N(D.channel.views_total)+' visualizzazioni totali':''} · ${D.count} contenuti letti · aggiornato ${ago(yt.fetched_at)}</div></div><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="p sm" id="ytRefresh" type="button">Aggiorna ora</button><button class="p sm detailBtn" type="button" data-od-open data-od='${E(JSON.stringify({area:'Contenuti e social',channel:'youtube',title:'YouTube: piano contenuti dal canale collegato'}))}'>Apri piano concreto</button></span></div>
    ${adv.length?`<div class="adv"><h4 style="margin-top:0">Cosa fare, in pratica</h4><ul>${adv.map(x=>`<li>${E(x)}</li>`).join('')}</ul></div>`:''}
    ${an.long?groupBlock('long',an.long,vids.filter(v=>v.type==='long'&&v.views!=null),'youtube',linkL):''}
    ${an.short?groupBlock('short',an.short,vids.filter(v=>v.type==='short'&&v.views!=null),'youtube',linkS):''}
    </div>`;
  } else {
    if(yt&&yt.handle) html+=`<div class="card chD"><h2>YouTube · ${E(yt.handle)}</h2><p class="muted" id="ytOut">Il drone sta leggendo il canale: ci vogliono pochi secondi.</p><button class="p sm" id="ytRefresh" type="button">Leggi adesso</button></div>`; else
    html+=`<div class="card chD"><h2>YouTube</h2><p class="muted">Scrivi il nome del canale (quello dopo la @): il drone lo legge da solo e lo ricontrolla ogni 12 ore.</p><div style="display:flex;gap:8px"><input class="f" id="ytH" placeholder="@nomecanale" style="margin:0"><button class="p" id="ytGo" type="button">Collega</button></div><div id="ytOut" class="muted" style="margin-top:6px"></div></div>`;
  }
  // altri canali con export
  for(const p of ['instagram','tiktok','facebook','linkedin']){
    const c=ch[p], dt=c&&c.data||{};
    const ex=c&&c.source==='export'&&dt.analysis?.post;
    html+=`<div class="card chD" id="ch-${p}" data-od='${E(JSON.stringify({area:'Contenuti e social',channel:p,title:PL[p]+': piano concreto dal canale'}))}'><div class="chH"><div><h2 style="margin:0">${PL[p]}${c?.handle?' · '+E(c.handle):''}</h2><div class="muted" style="font-size:13px">${ex?`${dt.analysis.post.count} post dal file ${E(dt.file||'')} · ${ago(c.fetched_at)}`:c?`Profilo pubblico: ${E(dt.followers?N(dt.followers)+' follower':'')}${dt.note?' · '+E(dt.note):''}`:'Non ancora collegato'}</div></div>
      <span style="display:flex;gap:8px;flex-wrap:wrap">${p==='linkedin'&&c?'<button class="p sm" id="liRefresh" type="button">Aggiorna ora</button>':''}<label class="p sm up">Carica export<input type="file" accept=".csv,.xlsx,.xls,.txt" data-pl="${p}" hidden></label><button class="p sm detailBtn" type="button" data-od-open data-od='${E(JSON.stringify({area:'Contenuti e social',channel:p,title:PL[p]+': piano concreto dal canale'}))}'>Apri piano concreto</button></span></div>
      ${p==='linkedin'&&c?`<p class="muted" style="font-size:13px">${dt.profile?.url?`<a href="${E(dt.profile.url)}" target="_blank" rel="noopener">Apri il profilo LinkedIn collegato</a> · `:''}${dt.status==='riferimento_limitato'?'Collegamento automatico al profilo attuale attivo. LinkedIn non consente la lettura completa dal server senza API/OAuth approvati: follower e identità restano quelli verificati, post e analytics arrivano dall’export o da OAuth ufficiale.':'Profilo LinkedIn collegato in automatico.'}</p>`:''}
      ${ex?(()=>{const g=dt.analysis.post; g._list=dt.posts||[]; const a=genericAdvice(g,p); return (a.length?`<div class="adv"><ul>${a.map(x=>`<li>${E(x)}</li>`).join('')}</ul></div>`:'')+groupBlock('post',g,dt.posts||[],p,v=>v.link||'#');})():''}
      <details class="steps" ${ex?'':'open'}><summary>Come scaricare i dati da ${PL[p]} (2 minuti)</summary><ol>${EXPORT_STEPS[p].map(s=>`<li>${E(s)}</li>`).join('')}</ol><p class="muted" style="font-size:13px;margin:0">Le API ufficiali di ${PL[p]} richiedono l'approvazione dell'app da parte della piattaforma: finché non arriva, il file di export dà al drone gli stessi numeri (visualizzazioni, interazioni, date) post per post.</p></details>
      <div class="upOut muted" data-pl="${p}"></div></div>`;
  }
  host.innerHTML=html;
  if(window.orbitaWireDetails) orbitaWireDetails(d);
  host.querySelectorAll('.chC').forEach(b=>b.onclick=()=>{const p=b.dataset.pl; if(window.orbitaDetail) orbitaDetail(d,{area:'Contenuti e social',channel:p,title:PL[p]+': piano concreto dal canale',why:(d.channels||{})[p]?'':'Canale non ancora collegato: qui sotto trovi priorità, modalità e prossimo passo concreto per collegarlo o usarlo.'});});
  const rf=host.querySelector('#ytRefresh'); if(rf) rf.onclick=()=>ytFetch(d,yt.handle,rf);
  const go=host.querySelector('#ytGo'); if(go) go.onclick=()=>{const h=host.querySelector('#ytH').value.trim().replace(/^@/,''); if(h) ytFetch(d,h,go);};
  const lr=host.querySelector('#liRefresh'); if(lr) lr.onclick=()=>liFetch(d,lr);
  host.querySelectorAll('input[type=file]').forEach(inp=>inp.onchange=()=>inp.files[0]&&handleUpload(d,inp.dataset.pl,inp.files[0]));
};

// ---------- YouTube automatico ----------
let ytBusy=false;
async function ytFetch(d,handle,btn){
  if(ytBusy) return; ytBusy=true; handle=String(handle||'').replace(/^@/,'');
  if(btn){btn.disabled=true;btn.textContent='Il drone sta leggendo…';}
  try{
    const r=await fetch('/api/yt?h='+encodeURIComponent(handle)); const j=await r.json();
    if(!j.ok) throw new Error(j.error||'lettura non riuscita');
    const data={channel:j.channel,count:j.count,analysis:j.analysis,videos:j.videos};
    await rpc('orbita_save_channel',{p_key:KEY,p_platform:'youtube',p_handle:'@'+handle,p_source:'auto',p_data:data});
    d.channels=d.channels||{}; d.channels.youtube={handle:'@'+handle,source:'auto',data,fetched_at:new Date().toISOString()};
    window.renderCanali(d); window.renderClassifica&&window.renderClassifica(d);
  }catch(e){ if(btn){btn.disabled=false;btn.textContent='Riprova';} const o=document.getElementById('ytOut'); if(o) o.textContent='Non riesco a leggere il canale: '+e.message; }
  ytBusy=false;
}
// Profilo attuale di Davide: collegamento automatico solo nella sua azienda Orbita,
// mai copiato in altre aziende. YouTube lettura reale; LinkedIn riferimento verificato
// con lettura limitata finché manca OAuth/API ufficiale approvata.
const DAVIDE_PROFILES={youtube:'DottDavideScagnoli',linkedin:'davide-scagnoli-dsmultiverse'};
const isDavideCompany=d=>/davide scagnoli|ds multiverse/i.test(d.company?.name||'');
let liBusy=false;
async function liFetch(d,btn){
  if(liBusy||!isDavideCompany(d)) return; liBusy=true;
  if(btn){btn.disabled=true;btn.textContent='Il drone sta controllando…';}
  const slug=DAVIDE_PROFILES.linkedin, prev=(d.channels||{}).linkedin||{}, prevData=prev.data||{};
  try{
    const r=await fetch('/api/li?slug='+encodeURIComponent(slug)); const j=await r.json();
    if(!j.ok) throw new Error(j.error||'controllo non riuscito');
    const data={...prevData,
      profile:{name:j.profile?.name||prevData.profile?.name||'Davide Scagnoli - DS Multiverse',slug,url:j.profile?.url||('https://www.linkedin.com/in/'+slug+'/')},
      followers:j.followers??prevData.followers??287, followers_verified_at:j.followers?'':(prevData.followers_verified_at||'2026-12-20'),
      status:j.status||'riferimento_limitato',
      note:j.note||prevData.note||'Profilo collegato in automatico; lettura completa da export o OAuth ufficiale.',
      oauth:{provider:'linkedin',mode:'official_api_or_oauth',active:false},
      checked_at:new Date().toISOString()};
    const source=prevData.analysis?'export':'auto';
    await rpc('orbita_save_channel',{p_key:KEY,p_platform:'linkedin',p_handle:slug,p_source:source,p_data:data});
    d.channels=d.channels||{}; d.channels.linkedin={handle:slug,source,data,fetched_at:new Date().toISOString()};
    window.renderCanali(d); window.renderClassifica&&window.renderClassifica(d);
    if(window.renderSources) renderSources(d.sources,d.channels);
  }catch(e){ if(btn){btn.disabled=false;btn.textContent='Riprova';} }
  liBusy=false;
}
window.orbitaAutoChannels=function(d){
  const yt=d.channels&&d.channels.youtube, li=d.channels&&d.channels.linkedin;
  const stale=c=>!c||!c.fetched_at||Date.now()-new Date(c.fetched_at)>12*36e5;
  if(isDavideCompany(d)){
    if(!yt||String(yt.handle||'').replace(/^@/,'').toLowerCase()!==DAVIDE_PROFILES.youtube.toLowerCase()||stale(yt)||!yt.data?.channel?.subs) ytFetch(d,DAVIDE_PROFILES.youtube,null);
    if(!li||li.handle!==DAVIDE_PROFILES.linkedin||stale(li)) liFetch(d,null);
  }else if(yt&&yt.handle&&stale(yt)) ytFetch(d,yt.handle,null);
};

// ---------- Upload export ----------
function parseCSV(t){
  t=t.replace(/^﻿/,''); const first=t.split(/\r?\n/)[0]||''; const sep=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){ if(c==='"'){ if(t[i+1]==='"'){f+='"';i++;} else q=false; } else f+=c; }
    else if(c==='"') q=true; else if(c===sep){row.push(f);f='';} else if(c==='\n'||c==='\r'){ if(c==='\r'&&t[i+1]==='\n') i++; row.push(f);rows.push(row);row=[];f=''; } else f+=c; }
  if(f||row.length){row.push(f);rows.push(row);} return rows.filter(r=>r.some(x=>String(x).trim()));
}
async function loadXLSX(){ if(window.XLSX) return window.XLSX; await new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=ok;s.onerror=()=>ko(new Error('impossibile aprire i file Excel, prova col CSV'));document.head.appendChild(s);}); return window.XLSX; }
const COLS={
  date:/^(data|date|ora di pubblicazione|orario di pubblicazione|publish time|post time|created|post publish date|video post time|data di pubblicazione|pubblicat)/i,
  views:/(visualizzazioni|views|video views|riproduzioni|plays|impression|copertura|reach|persone raggiunte)/i,
  likes:/(mi piace|likes|reazioni|reactions)/i,
  comments:/(commenti|comments)/i,
  shares:/(condivisioni|shares|repost)/i,
  saves:/(salvataggi|saves)/i,
  title:/(descrizione|description|titolo|title|caption|testo|post title|video title|contenuto)/i,
  link:/(permalink|link|url)/i,
};
function pickTable(rows){
  // trova la riga di intestazione con più colonne riconosciute
  let best={score:0};
  for(let i=0;i<Math.min(rows.length,15);i++){ const h=rows[i].map(x=>String(x||'').trim()); let m={},sc=0;
    for(const k in COLS){ const j=h.findIndex((x,ji)=>COLS[k].test(x)&&!Object.values(m).includes(ji)); if(j>=0){m[k]=j;sc++;} }
    if(m.views!=null&&sc>best.score) best={score:sc,i,m}; }
  return best.score?best:null;
}
const toNum=v=>{ if(typeof v==='number') return v; v=String(v||'').trim().replace(/\s/g,''); if(!v) return null; if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v=v.replace(/\./g,'').replace(',','.'); else v=v.replace(/,(?=\d{3}\b)/g,'').replace(',','.'); const n=parseFloat(v.replace(/[^\d.\-]/g,'')); return isNaN(n)?null:n; };
const toDate=v=>{ if(v instanceof Date) return v; if(typeof v==='number'&&v>20000&&v<80000) return new Date(Math.round((v-25569)*864e5)); const s=String(v||'').trim(); let m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/); if(m){const y=+m[3]<100?2000+ +m[3]:+m[3]; return new Date(y,+m[2]-1,+m[1]);} const d=new Date(s); return isNaN(d)?null:d; };
function analyzePosts(posts){
  const v=posts.filter(p=>p.views!=null); if(!v.length) return null;
  const sorted=[...v].sort((a,b)=>b.views-a.views), dated=v.filter(p=>p.published).sort((a,b)=>new Date(b.published)-new Date(a.published));
  let trend=null; if(dated.length>=9){const t=Math.floor(dated.length/3); trend={newest:Math.round(med(dated.slice(0,t).map(p=>p.views))),middle:Math.round(med(dated.slice(t,2*t).map(p=>p.views))),oldest:Math.round(med(dated.slice(2*t).map(p=>p.views))),n:t};}
  const engs=v.filter(p=>p.views>0&&(p.likes!=null||p.comments!=null)).map(p=>((p.likes||0)+(p.comments||0)+(p.shares||0)+(p.saves||0))/p.views);
  const last30=dated.filter(p=>Date.now()-new Date(p.published)<30*864e5).length;
  const wd=['dom','lun','mar','mer','gio','ven','sab'],by={}; dated.forEach(p=>{const k=wd[new Date(p.published).getDay()];(by[k]=by[k]||[]).push(p.views);});
  const sm=p=>({title:(p.title||'').slice(0,140),views:p.views,link:p.link||null});
  return {post:{count:v.length,median:Math.round(med(v.map(p=>p.views))),top:sorted.slice(0,5).map(sm),bottom:sorted.slice(-5).reverse().map(sm),trend,per_month:last30||null,eng:engs.length?med(engs):null},
    weekday:Object.fromEntries(Object.entries(by).map(([k,a])=>[k,{n:a.length,median:Math.round(med(a))}]))};
}
async function handleUpload(d,plat,file){
  const out=document.querySelector(`.upOut[data-pl=${plat}]`); out.textContent='Il drone sta leggendo il file…';
  try{
    let tables=[];
    if(/\.(xlsx|xls)$/i.test(file.name)){ const X=await loadXLSX(); const wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true}); tables=wb.SheetNames.map(n=>X.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''})); }
    else tables=[parseCSV(await file.text())];
    let best=null,rows=null; for(const t of tables){const b=pickTable(t); if(b&&(!best||t.length-b.i>rows.length-best.i||b.score>best.score)){best=b;rows=t;}}
    if(!best) throw new Error('non trovo una colonna di visualizzazioni o copertura in questo file. Controlla di aver scaricato i dati dei contenuti (post per post).');
    const m=best.m, posts=rows.slice(best.i+1).map(r=>{const dt=m.date!=null?toDate(r[m.date]):null; return {title:m.title!=null?String(r[m.title]||''):'',views:toNum(r[m.views]),likes:m.likes!=null?toNum(r[m.likes]):null,comments:m.comments!=null?toNum(r[m.comments]):null,shares:m.shares!=null?toNum(r[m.shares]):null,saves:m.saves!=null?toNum(r[m.saves]):null,published:dt?dt.toISOString():null,link:m.link!=null&&/^https?:/.test(String(r[m.link]))?String(r[m.link]):null};}).filter(p=>p.views!=null);
    if(posts.length<3) throw new Error('nel file ci sono meno di 3 contenuti con numeri.');
    const analysis=analyzePosts(posts);
    const prev=(d.channels||{})[plat]||{};
    const data={...(prev.data||{}),file:file.name,columns:Object.keys(m),analysis,posts:posts.slice(0,300).map(p=>({...p,title:p.title.slice(0,160)}))};
    await rpc('orbita_save_channel',{p_key:KEY,p_platform:plat,p_handle:prev.handle||null,p_source:'export',p_data:data});
    d.channels=d.channels||{}; d.channels[plat]={handle:prev.handle||null,source:'export',data,fetched_at:new Date().toISOString()};
    window.renderCanali(d); const t=document.getElementById('ch-'+plat); t&&t.scrollIntoView({block:'start'});
  }catch(e){ out.textContent='Non sono riuscito a leggerlo: '+e.message; }
}
window.orbitaParse={parseCSV,pickTable,analyzePosts,toNum,toDate};
})();
