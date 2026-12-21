/* r262: foto allegati thread ingrandibili in viewer fullscreen + bolle aderenti */
(() => {
const st=document.createElement('style');st.textContent=`
.ch-m:has(>.ch-fimg){width:fit-content!important;max-width:min(78%,244px)!important;padding:6px!important}
.ch-m:has(>.ch-fimg) .ch-cap{max-width:220px;padding:2px 4px}
.ch-fimg{width:auto!important;height:auto!important;max-width:min(220px,100%)!important;max-height:260px!important;object-fit:contain;margin:0 auto 4px!important}
.ch-m:has(>img[data-gm]){width:fit-content!important;max-width:min(78%,264px)!important;padding:6px!important}
.ch-m>img[data-gm]{width:auto!important;height:auto!important;max-width:min(240px,100%)!important;max-height:280px!important;object-fit:contain;margin:0 auto!important;cursor:zoom-in}
.ch-view{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.94);display:flex;flex-direction:column}
.ch-view[hidden]{display:none}
.ch-viewH{display:flex;gap:8px;align-items:center;justify-content:flex-end;padding:10px}
.ch-viewH button,.ch-viewH a{min-width:44px;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;font:inherit;font-weight:800;cursor:pointer;display:grid;place-items:center;text-decoration:none;padding:0 12px}
.ch-viewB{flex:1;overflow:auto;display:grid;place-items:center;padding:8px;touch-action:pinch-zoom pan-x pan-y}
.ch-viewB img{max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in}
.ch-viewB.zoom{place-items:start}
.ch-viewB.zoom img{max-width:none;max-height:none;width:200%;cursor:zoom-out}`;
document.head.appendChild(st);
let v;
function open(u,alt){
 if(!v){v=document.createElement('div');v.className='ch-view';v.setAttribute('role','dialog');v.setAttribute('aria-label','Foto ingrandita');
 v.innerHTML='<div class="ch-viewH"><button type="button" data-v="out" aria-label="Riduci">−</button><button type="button" data-v="in" aria-label="Ingrandisci">+</button><a data-v="orig" target="_blank" rel="noopener">Originale</a><button type="button" data-v="x" aria-label="Chiudi">✕</button></div><div class="ch-viewB"><img alt=""></div>';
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
document.addEventListener('click',e=>{
 const im=e.target.closest&&e.target.closest('img.ch-fimg,img[data-gm]');
 if(!im||!im.src)return;
 e.preventDefault();e.stopPropagation();open(im.currentSrc||im.src,im.alt);
},true);
document.addEventListener('keydown',e=>{
 const im=document.activeElement;
 if((e.key==='Enter'||e.key===' ')&&im&&im.matches&&im.matches('img.ch-fimg,img[data-gm]')&&im.src){e.preventDefault();open(im.currentSrc||im.src,im.alt);}
});
const mark=()=>document.querySelectorAll('img.ch-fimg,img[data-gm]').forEach(im=>{im.tabIndex=0;im.setAttribute('role','button');im.setAttribute('aria-label','Ingrandisci foto');});
new MutationObserver(mark).observe(document.documentElement,{childList:true,subtree:true});mark();
})();
