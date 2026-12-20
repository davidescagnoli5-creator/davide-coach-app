// Orbita: volo del drone in 3D (prima persona tra i quartieri dell'azienda, poi salita in orbita)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const css=`
#fly3d{position:relative;border-radius:22px;overflow:hidden;background:#05070C;height:min(74vh,640px);min-height:420px;user-select:none;-webkit-user-select:none;touch-action:none}
#fly3d canvas{display:block;width:100%!important;height:100%!important}
#fly3d .hud{position:absolute;inset:0;pointer-events:none;color:#CFE3FF;font:600 12px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.08em}
#fly3d .vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 90% at 50% 50%,transparent 55%,rgba(0,0,0,.6) 100%),repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px)}
#fly3d .tl{position:absolute;left:14px;top:12px}#fly3d .tr{position:absolute;right:14px;top:12px;text-align:right}
#fly3d .tl b{color:#7FE3FF}
#fly3d .ret{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border:1px solid rgba(127,227,255,.35);border-radius:50%;transition:opacity .8s}
#fly3d .ret:before,#fly3d .ret:after{content:"";position:absolute;background:rgba(127,227,255,.6)}
#fly3d .ret:before{left:50%;top:-10px;bottom:-10px;width:1px}#fly3d .ret:after{top:50%;left:-10px;right:-10px;height:1px}
#fly3d .cap{position:absolute;left:14px;right:14px;bottom:16px;display:flex;justify-content:center;transition:opacity .5s}
#fly3d .cap div{background:rgba(5,9,18,.72);border:1px solid rgba(127,227,255,.3);backdrop-filter:blur(6px);border-radius:14px;padding:10px 16px;max-width:620px;font:500 14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;letter-spacing:0;color:#fff}
#fly3d .cap small{display:block;color:#7FE3FF;font:700 11px ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;margin-bottom:2px}
#fly3d .cap .l{color:#FF8E8E;font-weight:800}#fly3d .cap .g{color:#7FE3B0;font-weight:800}
#fly3d .btns{position:absolute;right:12px;bottom:12px;display:flex;gap:8px;pointer-events:auto;z-index:3}
#fly3d .btns button{background:rgba(5,9,18,.7);color:#CFE3FF;border:1px solid rgba(127,227,255,.35);border-radius:99px;padding:7px 13px;font:600 12.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;cursor:pointer}
#fly3d .chips3{position:absolute;left:12px;bottom:12px;right:12px;display:flex;gap:8px;flex-wrap:wrap;pointer-events:auto;opacity:0;transition:opacity .8s;padding-right:0}
#fly3d.orbit .chips3{opacity:1}
#fly3d .chips3 button{flex:1 1 260px;max-width:420px;text-align:left;background:rgba(5,9,18,.78);border:1px solid rgba(127,227,255,.35);border-radius:14px;color:#fff;padding:9px 13px;font:500 13.5px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;cursor:pointer}
#fly3d .chips3 small{display:block;color:#7FE3FF;font:700 10.5px ui-monospace,Menlo,monospace;letter-spacing:.1em;text-transform:uppercase}
#fly3d.orbit .btns{top:12px;bottom:auto}
#fly3d.orbit .ret{opacity:0}#fly3d.orbit .tr{display:none}
#fly3d .flash{position:absolute;inset:0;background:#7FE3FF;opacity:0;pointer-events:none;transition:opacity .25s}
#fly3d .tip{position:absolute;left:50%;top:44px;transform:translateX(-50%);font:500 12.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;color:#CFE3FF;background:rgba(5,9,18,.6);padding:5px 11px;border-radius:99px;opacity:0;transition:opacity .8s;white-space:nowrap}
#fly3d.orbit .tip{opacity:1}
#fly3d .lbls{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .8s}#fly3d.orbit .lbls{opacity:1}
#fly3d .lb{position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;background:rgba(5,9,18,.82);border:1px solid var(--lc);border-radius:10px;padding:4px 9px;text-align:center;white-space:nowrap;font:600 12.5px/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif;color:#fff;box-shadow:0 0 14px -2px var(--lc)}
#fly3d .lb b{display:block;color:var(--lc);font-size:14px}
#fly3d .lb.w{animation:lbw 1.6s infinite}@keyframes lbw{50%{box-shadow:0 0 26px 2px var(--lc)}}
@media(max-width:640px){#fly3d.orbit .tip{top:auto;bottom:10px;display:none}#fly3d .lb{font-size:11px;padding:3px 7px}#fly3d .lb b{font-size:12.5px}
#fly3d{height:78vh;min-height:520px}#fly3d .cap{bottom:64px}#fly3d .chips3 button{flex:1 1 100%;max-width:none}#fly3d .tr{display:none}}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const EU=n=>'€ '+String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const band=s=>s<45?0xFF4040:s<65?0xFFA020:0x3D8BFF;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let RT=null; // stato corrente

function webglOk(){try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch(e){return false;}}

function labelSprite(title,sub,col){
  const c=document.createElement('canvas'),x=c.getContext('2d'); c.width=512;c.height=160;
  x.fillStyle='rgba(5,9,18,.78)';x.strokeStyle=col;x.lineWidth=4;
  const r=28;x.beginPath();x.moveTo(r,4);x.arcTo(508,4,508,156,r);x.arcTo(508,156,4,156,r);x.arcTo(4,156,4,4,r);x.arcTo(4,4,508,4,r);x.closePath();x.fill();x.stroke();
  x.fillStyle='#fff';x.font='700 44px -apple-system,Segoe UI,Roboto,Arial';x.textAlign='center';
  let t=title; while(x.measureText(t).width>470&&t.length>4) t=t.slice(0,-2); if(t!==title) t+='…';
  x.fillText(t,256,68); x.fillStyle=col;x.font='800 46px -apple-system,Segoe UI,Roboto,Arial';x.fillText(sub,256,128);
  const tx=new THREE.CanvasTexture(c); tx.colorSpace=THREE.SRGBColorSpace; tx.anisotropy=4;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthWrite:false,depthTest:false})); sp.renderOrder=10; sp.scale.set(12,3.75,1); return sp;
}
function windowTex(){
  const c=document.createElement('canvas'),x=c.getContext('2d');c.width=64;c.height=128;x.fillStyle='#000';x.fillRect(0,0,64,128);
  for(let yy=4;yy<124;yy+=8)for(let xx=4;xx<60;xx+=8) if(Math.random()<.55){x.fillStyle=`rgba(255,255,255,${.35+Math.random()*.65})`;x.fillRect(xx,yy,4,4);}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;return t;
}
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

function nextAction(d){const done=d.done||{};return (d.audit.actions||[]).find(x=>!done[x.key])||null;}

function build(host,d){
  const a=d.audit, areas=a.areas.map(x=>({...x}));
  const rank=(a.notes&&a.notes.ranking)||[];
  const wpArea=(a.weak_point&&a.weak_point.area)||areas.slice().sort((p,q)=>p.score-q.score)[0].name;
  host.innerHTML='';host.className='';
  const mobile=host.clientWidth<640;
  const renderer=new THREE.WebGLRenderer({antialias:!mobile,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:2)); renderer.setSize(host.clientWidth,host.clientHeight);
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
  host.appendChild(renderer.domElement);
  const scene=new THREE.Scene(); scene.background=new THREE.Color(0x04060B); scene.fog=new THREE.FogExp2(0x060B16,0.0105);
  const cam=new THREE.PerspectiveCamera(mobile?72:62,host.clientWidth/host.clientHeight,0.1,1200);
  scene.add(new THREE.HemisphereLight(0x3D6BB0,0x05070C,0.55));
  const dl=new THREE.DirectionalLight(0x9CC3F5,0.7);dl.position.set(40,80,20);scene.add(dl);

  // terreno: piano scuro + griglia luminosa
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshStandardMaterial({color:0x070C16,roughness:.85,metalness:.2}));ground.rotation.x=-Math.PI/2;scene.add(ground);
  const grid=new THREE.GridHelper(600,150,0x1572E8,0x0D2A55);grid.material.transparent=true;grid.material.opacity=.38;grid.position.y=.02;scene.add(grid);
  // stelle
  const sg=new THREE.BufferGeometry(),sp=[];for(let i=0;i<1600;i++){const t=Math.random()*Math.PI*2,p=Math.random()*Math.PI*.45,r=500;sp.push(r*Math.sin(p)*Math.cos(t),r*Math.cos(p)+20,r*Math.sin(p)*Math.sin(t));}
  sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xBFD8FF,size:1.3,sizeAttenuation:false,fog:false})));

  // nucleo centrale (l'azienda)
  const core=new THREE.Group();scene.add(core);
  const coreM=new THREE.Mesh(new THREE.IcosahedronGeometry(4,2),new THREE.MeshStandardMaterial({color:0x0E5BC0,emissive:0x1572E8,emissiveIntensity:1.6,wireframe:true}));coreM.position.y=10;core.add(coreM);
  const coreS=new THREE.Mesh(new THREE.SphereGeometry(2.4,32,16),new THREE.MeshBasicMaterial({color:0x7FE3FF}));coreS.position.y=10;core.add(coreS);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(7,.12,8,96),new THREE.MeshBasicMaterial({color:0x4C9BFF}));ring.rotation.x=Math.PI/2;ring.position.y=10;core.add(ring);
  const pil=new THREE.Mesh(new THREE.CylinderGeometry(1.2,2.2,10,16,1,true),new THREE.MeshBasicMaterial({color:0x1572E8,transparent:true,opacity:.35,side:THREE.DoubleSide}));pil.position.y=5;core.add(pil);

  // quartieri
  const R=46, n=areas.length, wtex=windowTex(), boxG=new THREE.BoxGeometry(1,1,1); boxG.translate(0,.5,0);
  areas.forEach((ar,i)=>{
    const t=-Math.PI/2+i*2*Math.PI/n; ar.pos=new THREE.Vector3(R*Math.cos(t),0,R*Math.sin(t)); ar.ang=t;
    const col=band(ar.score), g=new THREE.Group(); g.position.copy(ar.pos); scene.add(g); ar.g=g;
    const r=rng(i*977+13), cnt=mobile?14:22, hMax=6+ar.score/100*22;
    const mat=new THREE.MeshStandardMaterial({color:0x0A101C,roughness:.6,metalness:.4,emissive:col,emissiveMap:wtex,emissiveIntensity:ar.score<45?1.5:1.1});
    const roof=new THREE.MeshBasicMaterial({color:col});
    const im=new THREE.InstancedMesh(boxG,mat,cnt), ir=new THREE.InstancedMesh(boxG,roof,cnt), M=new THREE.Matrix4();
    for(let k=0;k<cnt;k++){const ang=r()*Math.PI*2,rr=2+r()*9,w=1.6+r()*2.6,dd=1.6+r()*2.6,h=2+r()*hMax*(k===0?1:0.75);
      const x=Math.cos(ang)*rr,z=Math.sin(ang)*rr;
      M.compose(new THREE.Vector3(x,0,z),new THREE.Quaternion(),new THREE.Vector3(w,h,dd));im.setMatrixAt(k,M);
      M.compose(new THREE.Vector3(x,h,z),new THREE.Quaternion(),new THREE.Vector3(w*1.02,.18,dd*1.02));ir.setMatrixAt(k,M);}
    g.add(im,ir);
    // anello a terra
    const gr=new THREE.Mesh(new THREE.RingGeometry(12,12.5,64),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.7,side:THREE.DoubleSide}));gr.rotation.x=-Math.PI/2;gr.position.y=.05;g.add(gr);ar.ring=gr;
    // etichetta
    const lb=labelSprite(ar.name,ar.score+'/100','#'+col.toString(16).padStart(6,'0'));lb.position.set(0,hMax+9,0);g.add(lb);ar.label=lb;
    // faro sul punto debole
    if(ar.name===wpArea){const bc=new THREE.Mesh(new THREE.CylinderGeometry(1.3,4,140,24,1,true),new THREE.MeshBasicMaterial({color:0xFF4040,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));bc.position.y=70;g.add(bc);ar.beacon=bc;
      const pr=new THREE.Mesh(new THREE.RingGeometry(13,14,64),new THREE.MeshBasicMaterial({color:0xFF4040,transparent:true,side:THREE.DoubleSide}));pr.rotation.x=-Math.PI/2;pr.position.y=.1;g.add(pr);ar.pulse=pr;}
  });
  // flussi di dati: nucleo -> quartieri (particelle che scorrono, più dense dove il funnel è più grande)
  const streams=[];
  const fun=(a.funnel&&a.funnel.stages)||[]; const fmax=Math.max(...fun.map(f=>f.n),1);
  areas.forEach((ar,i)=>{
    const mid=ar.pos.clone().multiplyScalar(.5);mid.y=14;
    const cv=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,10,0),mid,ar.pos.clone().setY(3));
    const tube=new THREE.Mesh(new THREE.TubeGeometry(cv,40,.07,6,false),new THREE.MeshBasicMaterial({color:band(ar.score),transparent:true,opacity:.55}));scene.add(tube);
    const f=fun[i%Math.max(1,fun.length)], dens=f?Math.max(6,Math.round(6+Math.log10(f.n+1)/Math.log10(fmax+1)*26)):10;
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(dens*3),3));
    const pts=new THREE.Points(pg,new THREE.PointsMaterial({color:ar.score<45?0xFF8E8E:0x9FE8FF,size:mobile?.45:.4,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));scene.add(pts);
    streams.push({cv,pts,dens,off:Math.random(),spd:ar.score<45?.05:.12});
  });
  // satellite
  const sat=new THREE.Group();scene.add(sat);
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.4,1.4),new THREE.MeshStandardMaterial({color:0xE7F1FD,metalness:.8,roughness:.3,emissive:0x1572E8,emissiveIntensity:.3}));sat.add(body);
  const pm=new THREE.MeshStandardMaterial({color:0x0E3A80,emissive:0x1572E8,emissiveIntensity:.9,metalness:.5,roughness:.4,side:THREE.DoubleSide});
  [-1,1].forEach(s=>{const p=new THREE.Mesh(new THREE.PlaneGeometry(4.5,1.6),pm);p.position.x=s*3.5;sat.add(p);});
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.45,16,8),new THREE.MeshBasicMaterial({color:0x7FE3FF}));eye.position.y=-.8;sat.add(eye);
  sat.scale.setScalar(1.8); sat.visible=false;
  const beamM=new THREE.MeshBasicMaterial({color:0x7FE3FF,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.25,4.5,1,24,1,true),beamM);beam.geometry.translate(0,-.5,0);scene.add(beam);

  // post-processing
  const comp=new EffectComposer(renderer);comp.addPass(new RenderPass(scene,cam));
  const bloom=new UnrealBloomPass(new THREE.Vector2(host.clientWidth,host.clientHeight),mobile?.9:1.05,.55,.18);comp.addPass(bloom);comp.addPass(new OutputPass());

  // HUD
  const hud=document.createElement('div');hud.className='hud';hud.innerHTML=`<div class="vig"></div><div class="tl">ORBITA · DRONE 01<br><b id="hA">ALT 0004 m</b><br><span id="hS">SCANSIONE 0/${n}</span></div><div class="tr">${E(d.company?.name||'')}<br><span id="hT"></span></div><div class="ret"></div><div class="tip">Tocca un quartiere per aprire numeri e azioni</div><div class="cap"><div id="hC"><small>Decollo</small>Il drone entra nell'azienda: ${n} aree da scansionare.</div></div><div class="flash"></div>`;
  host.appendChild(hud);
  const btns=document.createElement('div');btns.className='btns';btns.innerHTML=`<button type="button" id="f3Skip">Salta il volo</button>`;host.appendChild(btns);
  const chips=document.createElement('div');chips.className='chips3';host.appendChild(chips);
  const lbls=document.createElement('div');lbls.className='lbls';host.insertBefore(lbls,btns);
  areas.forEach(ar=>{const c='#'+band(ar.score).toString(16).padStart(6,'0');const e=document.createElement('div');e.className='lb'+(ar.name===wpArea?' w':'');e.style.setProperty('--lc',c);e.innerHTML=`${E(ar.name)}<b>${ar.score}/100</b>`;e.onclick=()=>window.droneOpen&&window.droneOpen(ar.name);lbls.appendChild(e);ar.dom=e;});
  const $=s=>host.querySelector(s);

  // percorso in prima persona: ordine per urgenza
  const order=(rank.length?[...new Set(rank.map(r=>r.area))]:areas.slice().sort((p,q)=>p.score-q.score).map(x=>x.name)).map(nm=>areas.find(a=>a.name===nm)).filter(Boolean);
  areas.forEach(x=>{if(!order.includes(x)) order.push(x);});
  const pts=[new THREE.Vector3(0,40,95),new THREE.Vector3(0,14,70),new THREE.Vector3(0,7,30)];
  const stops=[];
  order.forEach((ar,i)=>{const out=ar.pos.clone().normalize();const side=new THREE.Vector3(-out.z,0,out.x);
    const p1=ar.pos.clone().addScaledVector(out,-16).addScaledVector(side,6).setY(6+i%2*3);
    const p2=ar.pos.clone().addScaledVector(side,-15).setY(9);
    pts.push(p1,p2); stops.push({ar,idx:pts.length-2});});
  const lastIn=pts[pts.length-1].clone();
  pts.push(lastIn.clone().multiplyScalar(.6).setY(26));
  const path=new THREE.CatmullRomCurve3(pts,false,'catmullrom',.35);
  const FLY=reduce?0:Math.max(16,order.length*2.7); // secondi
  const RISE=4.5;
  const orbitPos=t=>new THREE.Vector3(Math.cos(t)*(mobile?55:72),mobile?150:96,Math.sin(t)*(mobile?55:72));

  // stato
  const S={renderer,scene,cam,comp,bloom,host,areas,order,path,streams,sat,beam,core,coreM,ring,mode:'fly',t0:performance.now(),raf:0,d,wpArea,stops,FLY,RISE,orbitT:-Math.PI/2,lastCap:-1,disposed:false};
  RT=S;
  const capFor=ar=>{const rk=rank.find(r=>r.area===ar.name), w=a.weak_point||{};
    let s=`<small>${E(ar.name)} · ${ar.score}/100</small>`;
    if(ar.name===wpArea) s+=`Punto debole: ${E(w.title||'')} <span class="l">−${EU(w.loss_month||0)}/mese</span>${w.gain_month?` · se lo sistemi <span class="g">+${EU(w.gain_month)}/mese</span>`:''}`;
    else if(rk) s+=`${E(rk.title)}${rk.eur_month?` <span class="l">${EU(rk.eur_month)}/mese in gioco</span>`:''}`;
    else s+=ar.score>=65?'Regge: nessun intervento urgente.':'Da tenere d\'occhio.';
    return s;};

  function setChips(){
    const nx=nextAction(d), rep=(d.reports||[])[0];
    chips.innerHTML=(nx?`<button type="button" data-a="${E(nx.area||wpArea)}"><small>Prossima mossa · ${E(nx.area||'')}</small>${E(nx.title)}</button>`:`<button type="button" data-a="${E(wpArea)}"><small>Prossima mossa</small>Azioni dell'audit tutte fatte: il satellite controlla l'effetto.</button>`)+
      (rep?`<button type="button" data-r="1"><small>Report di oggi</small>${E(rep.today_action||rep.headline||'')}</button>`:'');
    chips.querySelectorAll('button').forEach(b=>b.onclick=()=>{ if(b.dataset.r){const t=document.querySelector('#tabs button[data-t=report]');t&&t.click();} else window.droneOpen&&window.droneOpen(b.dataset.a); });
  }
  S.setChips=setChips;
  function toOrbit(){
    S.mode='orbit';host.classList.add('orbit');sessionStorage.setItem('orbita_fly','1');
    $('#f3Skip').textContent='Rivedi il volo';$('#f3Skip').onclick=()=>{sessionStorage.removeItem('orbita_fly');window.fly3dRender(d);};
    $('#hC').parentElement.style.opacity=0;$('#hS').textContent='IN ORBITA · PRESIDIO ATTIVO';sat.visible=true;setChips();
  }
  S.toOrbit=toOrbit;
  $('#f3Skip').onclick=()=>{S.mode='rise';S.riseFrom=cam.position.clone();S.riseLook=new THREE.Vector3(0,8,0);S.t1=performance.now();};
  if(reduce||sessionStorage.getItem('orbita_fly')){ toOrbit(); }

  // tocco sui quartieri in orbita
  const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
  renderer.domElement.addEventListener('pointerup',e=>{ if(S.mode!=='orbit') return; const r=renderer.domElement.getBoundingClientRect();
    mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1); ray.setFromCamera(mv,cam);
    let best=null,bd=1e9; areas.forEach(ar=>{const p=ar.pos.clone().setY(6);const dd=ray.ray.distanceToPoint(p); if(dd<18&&dd<bd){bd=dd;best=ar;}});
    if(best&&window.droneOpen) window.droneOpen(best.name); });
  // trascinamento per ruotare l'orbita
  let drag=null; renderer.domElement.addEventListener('pointerdown',e=>{drag={x:e.clientX,t:S.orbitT};});
  addEventListener('pointerup',()=>drag=null); renderer.domElement.addEventListener('pointermove',e=>{ if(drag&&S.mode==='orbit') S.orbitT=drag.t+(e.clientX-drag.x)*.006; });

  const tmp=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  function frame(now){
    if(S.disposed) return; S.raf=requestAnimationFrame(frame);
    if(!host.offsetParent) return; // scheda nascosta: niente rendering
    const el=(now-S.t0)/1000, tt=now/1000;
    coreM.rotation.y=tt*.3;coreM.rotation.x=tt*.17;ring.rotation.z=tt*.5;ring.scale.setScalar(1+Math.sin(tt*2)*.04);
    streams.forEach(s=>{const p=s.pts.geometry.attributes.position;for(let k=0;k<s.dens;k++){const u=((k/s.dens)+tt*s.spd+s.off)%1;s.cv.getPoint(u,tmp);p.setXYZ(k,tmp.x,tmp.y,tmp.z);}p.needsUpdate=true;});
    areas.forEach(ar=>{ if(ar.pulse){const k=(tt*.6)%1;ar.pulse.scale.setScalar(1+k*1.8);ar.pulse.material.opacity=1-k;} if(ar.beacon) ar.beacon.material.opacity=.16+Math.sin(tt*3)*.08; });
    if(S.mode==='fly'){
      const u=Math.min(1,el/FLY), e=u<.08?u*u/.16:u; const uu=Math.min(.999,e);
      path.getPointAt(uu,cam.position); path.getPointAt(Math.min(1,uu+.012),tmp);
      // guarda verso il quartiere più vicino tra i prossimi
      const near=order.reduce((b,ar)=>{const dd=ar.pos.distanceTo(cam.position);return dd<b.d?{d:dd,ar}:b;},{d:1e9}).ar;
      const look=tmp.clone(); if(near&&near.pos.distanceTo(cam.position)<30){look.lerp(near.pos.clone().setY(8),.45);}
      // rollio in curva
      const t2=path.getTangentAt(uu),t3=path.getTangentAt(Math.min(1,uu+.02));const bank=THREE.MathUtils.clamp((t2.x*t3.z-t2.z*t3.x)*14,-.5,.5);
      cam.up.set(Math.sin(bank),Math.cos(bank),0).normalize(); cam.lookAt(look); cam.position.y+=Math.sin(tt*2.2)*.12;
      $('#hA').textContent='ALT '+String(Math.round(cam.position.y)).padStart(4,'0')+' m';
      if(near&&near.pos.distanceTo(cam.position)<26){const i=order.indexOf(near); if(i!==S.lastCap){S.lastCap=i;$('#hC').innerHTML=capFor(near);$('#hS').textContent=`SCANSIONE ${i+1}/${order.length}`; const f=$('.flash');f.style.opacity=.18;setTimeout(()=>f.style.opacity=0,160);}}
      if(u>=1){S.mode='rise';S.riseFrom=cam.position.clone();S.riseLook=tmp.clone();S.t1=now;$('#hC').innerHTML='<small>Salita in orbita</small>Il drone diventa satellite: da qui presidia tutta l\'azienda.';}
    } else if(S.mode==='rise'){
      const k=Math.min(1,(now-S.t1)/1000/RISE), e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
      const to=orbitPos(S.orbitT); cam.position.lerpVectors(S.riseFrom,to,e); cam.up.lerp(up,e).normalize();
      const lk=S.riseLook.clone().lerp(new THREE.Vector3(0,0,0),e); cam.lookAt(lk);
      $('#hA').textContent='ALT '+String(Math.round(cam.position.y)).padStart(4,'0')+' m';
      if(k>=1) toOrbit();
    } else {
      S.orbitT+=drag?0:.0009; if(mobile&&!S.vo){S.vo=1;cam.setViewOffset(host.clientWidth,host.clientHeight,0,host.clientHeight*.13,host.clientWidth,host.clientHeight);} const p=orbitPos(S.orbitT); cam.position.lerp(p,.08); cam.up.copy(up); cam.lookAt(0,0,0);
      $('#hA').textContent='ALT '+String(Math.round(cam.position.y)).padStart(4,'0')+' m';
    }
    scene.fog.density+=((S.mode==='fly'?0.0105:0.0016)-scene.fog.density)*.05;
    // satellite in orbita bassa sopra la città, raggio sulla prossima azione
    if(sat.visible){ const st=tt*.25; sat.position.set(Math.cos(st)*34,40,Math.sin(st)*34); sat.rotation.y=-st;
      const nx=nextAction(d), tgt=areas.find(x=>x.name===(nx&&nx.area))||areas.find(x=>x.name===wpArea);
      if(tgt){const from=sat.position.clone(),to=tgt.pos.clone().setY(1),len=from.distanceTo(to);beam.position.copy(from);beam.scale.set(1,len,1);beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),to.clone().sub(from).normalize());beamM.opacity=.35+Math.sin(tt*4)*.1;}
    } else beamM.opacity=0;
    const W=host.clientWidth,H=host.clientHeight;
    areas.forEach(ar=>{ if(ar.label) ar.label.visible=S.mode==='fly';
      if(S.mode==='orbit'){tmp.copy(ar.pos);tmp.y=4;tmp.project(cam);ar.dom.style.transform=`translate(${(tmp.x*.5+.5)*W}px,${(-tmp.y*.5+.5)*H-14}px) translate(-50%,-100%)`;} });
    comp.render();
  }
  S.raf=requestAnimationFrame(frame);
  const ro=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h);comp.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();});ro.observe(host);S.ro=ro;
  return S;
}
function dispose(){ if(!RT) return; RT.disposed=true; cancelAnimationFrame(RT.raf); RT.ro&&RT.ro.disconnect(); RT.renderer.dispose(); RT=null; }

window.fly3dRender=function(d){
  const host=document.getElementById('fly3d'), alt=document.getElementById('droneHost');
  if(!host) return;
  if(!d||!d.audit||!webglOk()||localStorage.getItem('orbita_view')==='2d'){ dispose(); host.style.display='none'; if(alt) alt.style.display=''; return; }
  dispose(); host.style.display=''; if(alt) alt.style.display='none';
  try{ build(host,d); }catch(e){ console.error(e); dispose(); host.style.display='none'; if(alt) alt.style.display=''; }
};
window.fly3dSync=function(){ if(RT&&RT.mode==='orbit') RT.setChips(); };
window.fly3dReady=true;
if(window.__orbitaData) window.fly3dRender(window.__orbitaData);
