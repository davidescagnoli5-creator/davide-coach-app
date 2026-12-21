/* Orbita: scena drone -> satellite, collegata ai dati dell'audit */
(function(){
const NS='http://www.w3.org/2000/svg';
const css=`
#droneHost{position:relative}
.dw{position:relative;border-radius:22px;overflow:hidden;background:radial-gradient(120% 90% at 50% 45%,#13294A 0%,#0B1424 55%,#070A11 100%);color:#fff;user-select:none;-webkit-user-select:none}
.dw svg.sc{display:block;width:100%;height:auto}
.dw .stars circle{fill:#fff}
.dw .node{cursor:pointer;-webkit-tap-highlight-color:transparent}
.dw .node .hit{fill:transparent}
.dw .node .glow{transition:opacity .6s}
.dw .node .core{transition:fill .6s,stroke .6s}
.dw .node text{font:600 15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;fill:#C9D9EE;pointer-events:none}
.dw .node text.sv{font-size:22px;font-weight:800;fill:#fff}
.dw .node:hover .core{stroke-width:4}
.dw .rot{transform-box:fill-box;transform-origin:center;animation:dspin .18s linear infinite}
@keyframes dspin{to{transform:rotate(360deg)}}
.dw .pulse{transform-box:fill-box;transform-origin:center;animation:dpulse 1.6s ease-out infinite}
@keyframes dpulse{0%{transform:scale(.6);opacity:.9}100%{transform:scale(2.3);opacity:0}}
.dw .hud{position:absolute;left:14px;right:14px;top:12px;display:flex;gap:8px;align-items:flex-start;justify-content:space-between;pointer-events:none}
.dw .hud .st{background:rgba(7,10,17,.62);border:1px solid rgba(156,195,245,.25);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border-radius:12px;padding:8px 12px;font-size:13px;line-height:1.35;max-width:70%}
.dw .hud .st small{display:block;color:#9CC3F5;font-size:11px;text-transform:uppercase;letter-spacing:.09em;font-weight:700}
.dw .hud button{pointer-events:auto;background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:99px;padding:7px 12px;font:inherit;font-size:12.5px;font-weight:650;cursor:pointer}
.dw .alertc{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#0B0D12;border-radius:14px;padding:10px 12px;box-shadow:0 10px 30px rgba(0,0,0,.45);font-size:13px;line-height:1.3;width:max-content;max-width:240px;opacity:0;transition:opacity .5s,transform .5s;pointer-events:auto;cursor:pointer}
.dw .alertc.st2{position:static;transform:none;width:auto;max-width:none;margin:0 12px 10px;display:none}.dw .alertc.st2.on{display:block;transform:none}
.dw .alertc.on{opacity:1;transform:translate(-50%,calc(-100% - 10px))}
.dw .alertc b{display:block;font-size:12px;color:#D93636;text-transform:uppercase;letter-spacing:.06em}
.dw .alertc .l{font-size:20px;font-weight:800;color:#D93636}
.dw .alertc .g{font-size:13px;font-weight:700;color:#14915A}
.dw .bar2{display:flex;gap:8px;flex-wrap:wrap}
.dw .chip{background:rgba(7,10,17,.7);border:1px solid rgba(156,195,245,.3);color:#fff;border-radius:12px;padding:9px 12px;font:inherit;font-size:13.5px;text-align:left;cursor:pointer;flex:1 1 220px;opacity:0;transform:translateY(8px);transition:opacity .5s,transform .5s}
.dw .chip.on{opacity:1;transform:none}
.dw .chip small{display:block;color:#9CC3F5;font-size:11px;text-transform:uppercase;letter-spacing:.08em;font-weight:700}
.dw .bar2{position:static;padding:0 12px 14px;margin-top:-4px}
@media(max-width:640px){.dw .hud{position:static;padding:12px 12px 0}.dw .hud .st{max-width:72%}}
.dw svg.m .node text{font-size:23px}.dw svg.m .node text.sv{font-size:32px}.dw svg.m text.hs{font-size:40px}
.dleg{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--grigio);margin:10px 4px 0}
.dleg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
#dSheet{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:rgba(7,10,17,.5);opacity:0;pointer-events:none;transition:opacity .25s}
#dSheet.on{opacity:1;pointer-events:auto}
#dSheet .sh{background:#fff;color:#0B0D12;width:100%;max-width:600px;max-height:86vh;overflow:auto;border-radius:22px 22px 0 0;padding:10px 20px calc(22px + env(safe-area-inset-bottom));transform:translateY(30px);transition:transform .3s}
#dSheet.on .sh{transform:none}
#dSheet .grab{width:44px;height:5px;border-radius:9px;background:#DCE6F3;margin:4px auto 12px}
#dSheet h3{font-size:20px;margin:0 0 2px}
#dSheet .sc2{display:flex;align-items:center;gap:12px;margin:8px 0 14px}
#dSheet .sc2 .bar{flex:1}
#dSheet .money2{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 14px}
#dSheet .money2 div{flex:1 1 150px;border-radius:12px;padding:10px 12px;background:#FDECEC}
#dSheet .money2 div.g{background:#E3F6EC}
#dSheet .money2 small{display:block;font-size:11.5px;text-transform:uppercase;letter-spacing:.06em;color:#5B6472}
#dSheet .money2 b{font-size:20px}
#dSheet h4{font-size:12.5px;text-transform:uppercase;letter-spacing:.08em;color:#5B6472;margin:16px 0 4px}
#dSheet .why{font-size:14px;color:#2A313C}
#dSheet .rl{font-size:14px;color:#2A313C;margin:4px 0;padding-left:14px;position:relative}
#dSheet .rl:before{content:"";position:absolute;left:0;top:8px;width:6px;height:6px;border-radius:50%;background:#1572E8}
#dSheet .close{float:right;border:0;background:#E7F1FD;color:#0E5BC0;border-radius:99px;padding:6px 12px;font:inherit;font-weight:700;cursor:pointer}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

const SYN=[
 [/rinnov|scadenz|retention/i,['rinnov','scadenz','scade']],
 [/setting|appuntament/i,['setting','analisi','appuntament','prenot','discovery']],
 [/vendit|call/i,['vendit','chius','sales','call']],
 [/incass|rate|pagament/i,['rate','incass','pagament','ritardo']],
 [/contenut|social/i,['reel','youtube','instagram','tiktok','social','contenut','video','follower']],
 [/acquisizion|lead|contatt/i,['lead','prospect','contatt','briefing','pubblicit','ads']],
 [/dati|controllo/i,['tracker','kpi','dati','registrat','controllo']]
];
const kwFor=name=>{for(const [re,k] of SYN) if(re.test(name)) return k; return name.toLowerCase().split(/\W+/).filter(w=>w.length>4);};
const hits=(txt,name)=>{const t=String(txt||'').toLowerCase();return kwFor(name).some(k=>t.includes(k));};
const colOf=s=>s<45?'#FF5C5C':s<65?'#FFB020':'#4C9BFF';
const eur=n=>'€ '+String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const el=(t,a={},p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;};
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

let S=null; // stato scena

function areaOf(item, areas){
  if(item.area && areas.some(a=>a.name===item.area)) return item.area;
  const txt=(item.key||'')+' '+(item.title||'')+' '+(item.how||item.text||'');
  const a=areas.find(a=>hits(txt,a.name)); return a?a.name:null;
}

window.droneRender=function(d){
  const host=document.getElementById('droneHost'); if(!host) return;
  if(S&&S.raf) cancelAnimationFrame(S.raf);
  const a=d.audit;
  if(!a){ host.innerHTML='<div class="card"><h3>Il drone è pronto al decollo</h3><p class="muted">Collega almeno CRM e calendario: la prima scansione parte da lì.</p></div>'; return; }
  const mobile=host.clientWidth<640;
  const W=mobile?600:1000, H=mobile?860:620, cx=W/2, cy=mobile?440:330;
  const rx=mobile?215:380, ry=mobile?290:200, orx=mobile?270:450, ory=mobile?370:268;
  const areas=a.areas.map((x,i)=>({...x}));
  const n=areas.length;
  areas.forEach((ar,i)=>{const t=-Math.PI/2+i*2*Math.PI/n; ar.x=cx+rx*Math.cos(t); ar.y=cy+ry*Math.sin(t);});
  const wpArea=(a.weak_point&&(a.weak_point.area||areaOf({title:a.weak_point.title+' '+a.weak_point.key},areas)))||areas.slice().sort((p,q)=>p.score-q.score)[0].name;
  const weak=areas.find(x=>x.name===wpArea)||areas[0];

  host.innerHTML='';
  const wrap=document.createElement('div');wrap.className='dw';host.appendChild(wrap);
  const stg=document.createElement('div');stg.style.position='relative';wrap.appendChild(stg);
  const svg=el('svg',{viewBox:`0 0 ${W} ${H}`,class:'sc'+(mobile?' m':'')},stg); const R=mobile?42:32;
  const defs=el('defs',{},svg);
  defs.innerHTML=`<radialGradient id="dgPlanet" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#4C9BFF"/><stop offset=".55" stop-color="#1572E8"/><stop offset="1" stop-color="#0B2E66"/></radialGradient>
  <radialGradient id="dgHalo"><stop offset="0" stop-color="#1572E8" stop-opacity=".45"/><stop offset="1" stop-color="#1572E8" stop-opacity="0"/></radialGradient>
  <linearGradient id="dgCone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FE3FF" stop-opacity=".55"/><stop offset="1" stop-color="#7FE3FF" stop-opacity="0"/></linearGradient>
  <linearGradient id="dgBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7FE3FF" stop-opacity=".9"/><stop offset="1" stop-color="#7FE3FF" stop-opacity=".1"/></linearGradient>
  <filter id="dgBlur"><feGaussianBlur stdDeviation="6"/></filter>`;
  // stelle
  const stars=el('g',{class:'stars'},svg);
  for(let i=0;i<(mobile?70:110);i++){const r=Math.random();el('circle',{cx:Math.random()*W,cy:Math.random()*H,r:r<.9?.9:1.6,opacity:(.2+Math.random()*.6).toFixed(2)},stars);}
  // orbita satellite
  el('ellipse',{cx,cy,rx:orx,ry:ory,fill:'none',stroke:'#9CC3F5','stroke-opacity':.18,'stroke-dasharray':'3 9'},svg);
  // pianeta azienda
  el('circle',{cx,cy,r:mobile?120:115,fill:'url(#dgHalo)'},svg);
  el('circle',{cx,cy,r:mobile?62:58,fill:'url(#dgPlanet)'},svg);
  el('ellipse',{cx,cy,rx:mobile?92:88,ry:mobile?20:18,fill:'none',stroke:'#9CC3F5','stroke-opacity':.5,'stroke-width':2,transform:`rotate(-18 ${cx} ${cy})`},svg);
  const hs=el('text',{x:cx,y:cy+(mobile?13:8),class:'hs','text-anchor':'middle','font-size':30,'font-weight':800,fill:'#fff'},svg);hs.textContent='—';
  const hl=el('text',{x:cx,y:cy+(mobile?92:88),'text-anchor':'middle','font-size':mobile?18:13,fill:'#9CC3F5','letter-spacing':'.1em'},svg);hl.textContent='SALUTE AZIENDA';
  // percorso tra aree
  const path=el('path',{d:'M'+areas.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' L')+' Z',fill:'none',stroke:'#9CC3F5','stroke-opacity':.16,'stroke-width':1.5},svg);
  // nodi
  const gN=el('g',{},svg);
  areas.forEach(ar=>{
    const g=el('g',{class:'node',transform:`translate(${ar.x.toFixed(1)} ${ar.y.toFixed(1)})`,role:'button',tabindex:0},gN);
    el('circle',{r:R+18,class:'hit'},g);
    ar.glow=el('circle',{r:R+12,fill:'#4C9BFF',opacity:0,filter:'url(#dgBlur)',class:'glow'},g);
    ar.pulse=el('circle',{r:R,fill:'none',stroke:'#FF5C5C','stroke-width':3,opacity:0},g);
    ar.core=el('circle',{r:R,fill:'#12233F',stroke:'#3A4D6B','stroke-width':2.5,class:'core'},g);
    ar.sv=el('text',{y:mobile?11:8,'text-anchor':'middle',class:'sv'},g); ar.sv.textContent='?';
    const lab=el('text',{y:R+(mobile?30:26),'text-anchor':'middle'},g);
    const words=ar.name.split(' '); if(mobile&&ar.name.length>14){const m=Math.ceil(words.length/2);el('tspan',{x:0},lab).textContent=words.slice(0,m).join(' ');el('tspan',{x:0,dy:25},lab).textContent=words.slice(m).join(' ');} else lab.textContent=ar.name;
    const open=()=>openSheet(ar.name); g.addEventListener('click',open); g.addEventListener('keydown',e=>{if(e.key==='Enter')open();});
  });
  // raggio satellite
  const beam=el('line',{stroke:'url(#dgBeam)','stroke-width':3,'stroke-dasharray':'6 6',opacity:0},svg);
  // drone
  const dr=el('g',{},svg); const drS=mobile?1.4:1;
  const cone=el('path',{d:'M-10 8 L10 8 L46 120 L-46 120 Z',fill:'url(#dgCone)',opacity:0},dr);
  const drone=el('g',{},dr);
  drone.innerHTML=`<line x1="-17" y1="-11" x2="17" y2="11" stroke="#DCE6F3" stroke-width="3.5" stroke-linecap="round"/><line x1="-17" y1="11" x2="17" y2="-11" stroke="#DCE6F3" stroke-width="3.5" stroke-linecap="round"/>
  ${[[-17,-11],[17,-11],[-17,11],[17,11]].map(([x,y])=>`<g transform="translate(${x} ${y})"><circle r="9" fill="#7FE3FF" fill-opacity=".14" stroke="#7FE3FF" stroke-opacity=".5"/><g class="rot"><rect x="-9" y="-1.2" width="18" height="2.4" rx="1.2" fill="#fff"/></g></g>`).join('')}
  <rect x="-9" y="-6" width="18" height="12" rx="4" fill="#fff"/><circle r="3" fill="#1572E8"/><circle cx="0" cy="7" r="2" fill="#FF5C5C"/>`;
  const sat=el('g',{opacity:0},dr);
  sat.innerHTML=`<rect x="-34" y="-8" width="22" height="16" rx="2" fill="#1572E8" stroke="#9CC3F5"/><line x1="-27" y1="-8" x2="-27" y2="8" stroke="#9CC3F5"/><line x1="-19" y1="-8" x2="-19" y2="8" stroke="#9CC3F5"/>
  <rect x="12" y="-8" width="22" height="16" rx="2" fill="#1572E8" stroke="#9CC3F5"/><line x1="19" y1="-8" x2="19" y2="8" stroke="#9CC3F5"/><line x1="27" y1="-8" x2="27" y2="8" stroke="#9CC3F5"/>
  <line x1="-12" y1="0" x2="12" y2="0" stroke="#DCE6F3" stroke-width="2"/><rect x="-9" y="-10" width="18" height="20" rx="5" fill="#fff"/><circle r="4" fill="#0B0D12"/><circle r="1.6" fill="#7FE3FF"/>
  <line x1="0" y1="-10" x2="0" y2="-18" stroke="#DCE6F3" stroke-width="1.5"/><circle cy="-19" r="2" fill="#FF5C5C" class="pulse"/>`;

  // HUD
  const hud=document.createElement('div');hud.className='hud';
  hud.innerHTML='<div class="st"><small id="dPh">Decollo</small><span id="dTx">Il drone parte dalla tua azienda…</span></div><button type="button" id="dSkip">Salta</button>';
  wrap.insertBefore(hud,stg);
  const alertc=document.createElement('div');alertc.className='alertc'+(mobile?' st2':'');(mobile?wrap:stg).appendChild(alertc);
  const w=a.weak_point||{};
  alertc.innerHTML=`<b>Punto debole n.1 · ${esc(weak.name)}</b><div class="l">−${eur(w.loss_month||0)}/mese</div><div class="g">+${eur(w.gain_month||0)}/mese se lo sistemi</div>`;
  if(!mobile){ alertc.style.left=(weak.x/W*100)+'%'; alertc.style.top=((weak.y-40)/H*100)+'%'; }
  alertc.onclick=()=>openSheet(weak.name);
  const bar=document.createElement('div');bar.className='bar2';wrap.appendChild(bar);
  const leg=document.createElement('div');leg.className='dleg';
  leg.innerHTML='<span><i style="background:#FF5C5C"></i>sotto 45: perde soldi</span><span><i style="background:#FFB020"></i>45-64: da sistemare</span><span><i style="background:#4C9BFF"></i>65+: regge</span><span>Tocca un\'area per il dettaglio e le azioni</span>';
  host.appendChild(leg);

  S={d,a,areas,weak,W,H,cx,cy,orx,ory,dr,drone,sat,cone,beam,alertc,bar,hs,raf:0,mode:'scan'};
  const ph=t=>document.getElementById('dPh').textContent=t, tx=t=>document.getElementById('dTx').textContent=t;

  function reveal(ar){
    const c=colOf(ar.score); ar.core.setAttribute('stroke',c); ar.core.setAttribute('fill',c+'33'); ar.glow.setAttribute('fill',c); ar.glow.setAttribute('opacity',.35); ar.sv.textContent=ar.score; ar.done=true;
  }
  function setDrone(x,y,rot){ dr.setAttribute('transform',`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot||0}) scale(${drS})`); S.px=x;S.py=y; }
  function chips(){
    const nx=nextAction();
    const rep=(d.reports||[])[0];
    bar.innerHTML='';
    if(nx){const b=document.createElement('button');b.className='chip';b.innerHTML=`<small>Prossima mossa · ${esc(nx.area||'')}</small>${esc(nx.title)}`;b.onclick=()=>openSheet(nx.area||weak.name);bar.appendChild(b);}
    if(rep){const b=document.createElement('button');b.className='chip';b.innerHTML=`<small>Report di oggi</small>${esc(rep.today_action||rep.headline)}`;b.onclick=()=>{const t=document.querySelector('#tabs button[data-t=report]');t&&t.click();};bar.appendChild(b);}
    requestAnimationFrame(()=>bar.querySelectorAll('.chip').forEach((c,i)=>setTimeout(()=>c.classList.add('on'),i*150)));
  }
  function finish(){
    areas.forEach(reveal); hs.textContent=a.health_score??'—';
    weak.pulse.setAttribute('opacity',1); weak.pulse.classList.add('pulse');
    alertc.classList.add('on'); drone.setAttribute('opacity',0); sat.setAttribute('opacity',1); cone.setAttribute('opacity',0);
    S.mode='orbit'; S.t0=performance.now(); ph('In orbita'); tx(`Controllo continuo. Ogni mattina alle 7:35 il satellite rilegge i dati e aggiorna il report.`);
    document.getElementById('dSkip').textContent='Rilancia scansione'; document.getElementById('dSkip').onclick=()=>{sessionStorage.removeItem('orbita_scan');droneRender(d);};
    chips(); orbit();
  }
  function orbit(){
    const loop=now=>{
      const T=((now-S.t0)/26000)%1, ang=-Math.PI/2+T*2*Math.PI;
      const x=cx+orx*Math.cos(ang), y=cy+ory*Math.sin(ang);
      setDrone(x,y,Math.sin(ang)*8);
      const nx=nextAction(), tg=areas.find(z=>z.name===(nx&&nx.area))||weak;
      beam.setAttribute('x1',x);beam.setAttribute('y1',y);beam.setAttribute('x2',tg.x);beam.setAttribute('y2',tg.y);
      beam.setAttribute('opacity',.55+.35*Math.sin(now/300)); beam.setAttribute('stroke-dashoffset',-(now/40)%12);
      S.raf=requestAnimationFrame(loop);
    }; S.raf=requestAnimationFrame(loop);
  }
  // timeline scansione
  const seq=[...areas]; const hop=reduce?0:700, scan=reduce?0:650;
  const start={x:-60,y:mobile?120:80};
  if(reduce||sessionStorage.getItem('orbita_scan')){ finish(); return; }
  document.getElementById('dSkip').onclick=()=>{cancelAnimationFrame(S.raf);sessionStorage.setItem('orbita_scan','1');finish();};
  let i=0, from=start, t0=performance.now(), stage='fly';
  ph('Scansione'); tx('Il drone parte dalla tua azienda…');
  const step=now=>{
    const tgt=i<seq.length?seq[i]:{x:weak.x,y:weak.y-70};
    if(stage==='fly'){
      const k=Math.min(1,(now-t0)/hop), e=ease(k);
      const mx=(from.x+tgt.x)/2, my=Math.min(from.y,tgt.y)-60;
      const x=(1-e)*(1-e)*from.x+2*(1-e)*e*mx+e*e*tgt.x, y=(1-e)*(1-e)*from.y+2*(1-e)*e*my+e*e*(tgt.y-70);
      setDrone(x,y+Math.sin(now/120)*2,(tgt.x-from.x)>0?8:-8);
      if(k>=1){ if(i>=seq.length){ stage='rise'; t0=now; ph('Punto debole trovato'); tx(`${weak.name}: ${weak.score}/100. Qui perdi più soldi.`); alertc.classList.add('on'); weak.pulse.setAttribute('opacity',1); weak.pulse.classList.add('pulse'); }
        else { stage='scan'; t0=now; cone.setAttribute('opacity',1); ph(`Scansione ${i+1}/${seq.length}`); tx(`${tgt.name}…`);} }
    } else if(stage==='scan'){
      const k=Math.min(1,(now-t0)/scan); setDrone(tgt.x,tgt.y-70+Math.sin(now/120)*2,0);
      cone.setAttribute('opacity',(.5+.5*Math.sin(now/60)).toFixed(2));
      tgt.sv.textContent=Math.round(tgt.score*k);
      if(k>=1){ reveal(tgt); cone.setAttribute('opacity',0); tx(`${tgt.name}: ${tgt.score}/100`); hs.textContent=Math.round((a.health_score||0)*(i+1)/seq.length); from={x:tgt.x,y:tgt.y}; i++; stage='fly'; t0=now; }
    } else if(stage==='rise'){
      const k=Math.min(1,(now-t0)/(reduce?0:2200));
      if(k<.45){ setDrone(weak.x,weak.y-70+Math.sin(now/120)*2,0); }
      else { const e=ease((k-.45)/.55); const ex=cx, ey=cy-ory; setDrone(weak.x+(ex-weak.x)*e,(weak.y-70)+(ey-(weak.y-70))*e,0); drone.setAttribute('opacity',(1-e).toFixed(2)); sat.setAttribute('opacity',e.toFixed(2)); if(k>.5) tx('Il drone sale in orbita e diventa il tuo satellite.'); }
      if(k>=1){ sessionStorage.setItem('orbita_scan','1'); finish(); return; }
    }
    S.raf=requestAnimationFrame(step);
  };
  S.raf=requestAnimationFrame(step);
};

function nextAction(){
  if(!S) return null; const done=S.d.done||{};
  const x=(S.a.actions||[]).find(x=>!done[x.key]); if(!x) return null;
  return {...x, area:areaOf(x,S.areas)};
}

function openSheet(name){
  if(!S) return; const {a,d,areas,weak}=S; const ar=areas.find(x=>x.name===name)||weak;
  let sh=document.getElementById('dSheet');
  if(!sh){ sh=document.createElement('div'); sh.id='dSheet'; document.body.appendChild(sh); sh.addEventListener('click',e=>{if(e.target===sh)sh.classList.remove('on');}); }
  const done=d.done||{}, isW=ar===weak, w=a.weak_point||{};
  const acts=(a.actions||[]).filter(x=>areaOf(x,areas)===ar.name);
  const oth=((a.notes&&a.notes.others)||[]).filter(x=>areaOf(x,areas)===ar.name);
  const fun=((a.funnel&&a.funnel.stages)||[]).filter(x=>hits(x.label,ar.name));
  const rep=(d.reports||[])[0]; const rl=rep?[rep.today_action,...(rep.changes||[]),...(rep.alerts||[])].filter(t=>t&&hits(t,ar.name)):[];
  const c=ar.score<45?'low':ar.score<65?'mid':'';
  sh.innerHTML=`<div class="sh"><div class="grab"></div><button class="close" type="button">Chiudi</button>
  <h3>${esc(ar.name)}</h3>
  <div class="sc2"><div class="bar"><i class="${c}" style="width:${ar.score}%"></i></div><b>${ar.score}/100</b></div>
  ${isW?`<div class="why"><b>${esc(w.title)}</b></div><div class="money2"><div><small>Perdita stimata</small><b style="color:#D93636">−${eur(w.loss_month||0)}/mese</b></div><div class="g"><small>Se lo sistemi</small><b style="color:#14915A">+${eur(w.gain_month||0)}/mese</b></div></div><div class="why">${esc(w.why)}</div>`:''}
  ${acts.length?`<h4>Azioni</h4>`+acts.map(x=>`<div class="act ${done[x.key]?'done':''}" data-k="${esc(x.key)}"><input type="checkbox" ${done[x.key]?'checked':''}><div><div class="t">${esc(x.title)}</div><div class="d">${esc(x.how)}</div>${x.value?`<div class="v">${esc(x.value)}</div>`:''}</div></div>`).join(''):''}
  ${oth.length?`<h4>Cosa ha visto il drone</h4>`+oth.map(o=>`<div class="act" style="padding-left:0"><div><div class="t">${esc(o.title)} ${o.value?`<span class="pill">${esc(o.value)}</span>`:''}</div><div class="d">${esc(o.text)}</div></div></div>`).join(''):''}
  ${fun.length?`<h4>Numeri</h4>`+fun.map(f=>`<div class="rl">${esc(f.label)}: <b>${f.n.toLocaleString('it-IT')}</b></div>`).join(''):''}
  ${rl.length?`<h4>Dal report di oggi</h4>`+rl.map(t=>`<div class="rl">${esc(t)}</div>`).join(''):''}
  ${!acts.length&&!oth.length&&!isW?`<p class="muted" style="font-size:14px">Nessuna azione aperta qui: quest'area per ora regge.</p>`:''}
  <button class="p" type="button" id="dGoDetail" style="margin-top:16px;width:100%">Apri piano concreto: chi, quando, probabilità, script</button><button class="p" type="button" id="dGoAudit" style="margin-top:8px;width:100%">Vedi l'audit completo</button></div>`;
  sh.querySelector('.close').onclick=()=>sh.classList.remove('on');
  sh.querySelector('#dGoDetail').onclick=()=>{sh.classList.remove('on');window.orbitaDetail&&orbitaDetail(d,{area:ar.name,title:ar.name+' · '+ar.score+'/100',urgency:100-ar.score,why:isW?w.why:''});};
  sh.querySelector('#dGoAudit').onclick=()=>{sh.classList.remove('on');const t=document.querySelector('#tabs button[data-t=audit]');t&&t.click();scrollTo(0,0);};
  sh.querySelectorAll('.act input').forEach(cb=>cb.onchange=()=>window.orbitaToggle&&window.orbitaToggle(cb.closest('.act').dataset.k,cb.checked,cb));
  requestAnimationFrame(()=>sh.classList.add('on'));
}
window.droneOpen=openSheet;
window.droneSync=function(){ // dopo una spunta: aggiorna chip e raggio
  if(!S||S.mode!=='orbit') return;
  const nx=nextAction(), b=S.bar.querySelector('.chip');
  if(b&&nx){ b.innerHTML=`<small>Prossima mossa · ${esc(nx.area||'')}</small>${esc(nx.title)}`; b.onclick=()=>openSheet(nx.area||S.weak.name); }
  else if(b&&!nx){ b.innerHTML='<small>Prossima mossa</small>Tutte le azioni dell\'audit sono fatte. Il satellite controlla l\'effetto nei prossimi report.'; }
};
let rT; addEventListener('resize',()=>{clearTimeout(rT);rT=setTimeout(()=>{if(S&&S.mode==='orbit'){const m=document.getElementById('droneHost');if(m&&m.offsetParent){const was=(S.W===600);if(was!==(m.clientWidth<640))droneRender(S.d);}}},250);});
})();
