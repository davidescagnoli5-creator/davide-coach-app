/* r267: viewer foto universale (chat, gruppi, thread esercizio, community, bacheca, scheda cliente).
   Il thread esercizio e il dettaglio allenamento completato vivono in overlay .tr-ov fuori da #tr
   (train.js appende overlay a body): senza .tr-ov nel selettore il click cadeva su window.open(_blank) di hydrate().
   + bolle aderenti al contenuto. Foto progressi ha il suo viewer con navigazione/modifica (fotoprog.js). */
(() => {
const SEL='img.ch-fimg,img[data-gm],#tr img.tr-img,#tr .tr-med img[data-img],.tr-ov img.tr-img,.tr-ov .tr-med img[data-img],#cmBox .cmM img,img[data-pm],img[data-zoom],.cpCmp img';
const st=document.createElement('style');st.textContent=`
.ch-m{width:fit-content!important;max-width:78%!important}
.ch-pvB .ch-m{max-width:88%!important}
.ch-m.au{width:min(360px,78%)!important}
.ch-m:has(>img.ch-fimg){max-width:min(78%,244px)!important;padding:6px!important}
.ch-m:has(>img.ch-fimg) .ch-cap{max-width:220px;padding:2px 4px}
.ch-fimg{width:auto!important;height:auto!important;max-width:min(220px,100%)!important;max-height:260px!important;object-fit:contain;margin:0 auto 4px!important}
.ch-m:has(>img[data-gm]){max-width:min(78%,264px)!important;padding:6px!important}
.ch-m>img[data-gm]{width:auto!important;height:auto!important;max-width:min(240px,100%)!important;max-height:280px!important;object-fit:contain;margin:0 auto!important;cursor:zoom-in}
#tr .tr-msg,.tr-ov .tr-msg{width:fit-content;max-width:85%}
#tr .tr-msg.me,.tr-ov .tr-msg.me{margin-left:auto}
#tr .tr-msg.ot,.tr-ov .tr-msg.ot{margin-right:auto}
#tr .tr-msg:has(>img.tr-img),.tr-ov .tr-msg:has(>img.tr-img){padding:6px}
#tr img.tr-img,.tr-ov img.tr-img{width:auto;height:auto;max-width:min(220px,100%);max-height:260px;object-fit:contain;cursor:zoom-in}
.tr-ov .tr-med img[data-img]{cursor:zoom-in}
#cmBox .cmM img,img[data-pm],img[data-zoom],.cpCmp img{cursor:zoom-in}
.ch-view{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.96);display:flex;flex-direction:column}
.ch-view[hidden]{display:none}
.ch-viewH{display:flex;gap:8px;align-items:center;justify-content:flex-end;padding:10px;flex:none}
.ch-viewH button,.ch-viewH a{min-width:44px;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.45);background:rgba(255,255,255,.16);color:#fff;font:inherit;font-weight:800;cursor:pointer;display:grid;place-items:center;text-decoration:none;padding:0 12px}
.ch-viewB{flex:1;min-height:0;overflow:auto;display:grid;place-items:center;padding:0;touch-action:pinch-zoom pan-x pan-y}
.ch-viewB img{max-width:100vw;max-height:100%;object-fit:contain;cursor:zoom-in}
.ch-viewB.zoom{place-items:start}
.ch-viewB.zoom img{max-width:none;max-height:none;width:200%;cursor:zoom-out}`;
document.head.appendChild(st);
let v;
function open(u,alt){
 if(!v){v=document.createElement('div');v.className='ch-view';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label','Foto ingrandita');
 v.innerHTML='<div class="ch-viewH"><button type="button" data-v="out" aria-label="Riduci">−</button><button type="button" data-v="in" aria-label="Ingrandisci">+</button><a data-v="orig" target="_blank" rel="noopener">Originale</a><button type="button" data-v="x" aria-label="Chiudi">✕ Chiudi</button></div><div class="ch-viewB"><img alt=""></div>';
 document.body.appendChild(v);const b=v.querySelector('.ch-viewB'),im=b.querySelector('img');
 const zoom=on=>{b.classList.toggle('zoom',on);if(!on){b.scrollTop=0;b.scrollLeft=0;}};
 const close=()=>{v.hidden=true;zoom(false);};
 v.querySelector('[data-v=x]').onclick=close;
 v.querySelector('[data-v=in]').onclick=()=>zoom(true);
 v.querySelector('[data-v=out]').onclick=()=>zoom(false);
 im.onclick=()=>zoom(!b.classList.contains('zoom'));
 v.onclick=e=>{if(e.target===v||e.target===b)close();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!v.hidden)close();});}
 const im=v.querySelector('.ch-viewB img');im.src=u;im.alt=alt||'Foto';
 v.querySelector('[data-v=orig]').href=u;v.querySelector('.ch-viewB').classList.remove('zoom');
 v.hidden=false;v.querySelector('[data-v=x]').focus();
}
window.DCPhotoView=open;
document.addEventListener('click',e=>{
 const im=e.target.closest&&e.target.closest(SEL);
 if(!im||!im.src)return;
 e.preventDefault();e.stopPropagation();open(im.currentSrc||im.src,im.alt);
},true);
document.addEventListener('keydown',e=>{
 const im=document.activeElement;
 if((e.key==='Enter'||e.key===' ')&&im&&im.matches&&im.matches(SEL)&&im.src){e.preventDefault();open(im.currentSrc||im.src,im.alt);}
});
const mark=()=>document.querySelectorAll(SEL).forEach(im=>{if(im.tabIndex<0)im.tabIndex=0;im.setAttribute('role','button');im.setAttribute('aria-label','Ingrandisci foto');});
new MutationObserver(mark).observe(document.documentElement,{childList:true,subtree:true});mark();
})();
