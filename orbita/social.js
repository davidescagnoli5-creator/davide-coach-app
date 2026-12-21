// Orbita Social: matrice capacità reale + inbox interazioni unificata.
// I dati arrivano da channel.data.social_sync (collector Muse/API/export).
// Nessun dato inventato: se manca sync, lo stato dichiara blocker e prossimo passo.
(function(){
'use strict';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PLATFORMS=[
 {id:'instagram',name:'Instagram @dott.davide_scagnoli',state:'limitato',content:'Browser Muse + keyword SQUAD; connettore contenuti collegato ad account diversi, non al profilo principale',comments:'Keyword e commenti letti nel presidio; risposte con conferma',chat:'DM browser/SQUAD; connettore messaggi non collegato',analytics:'Export/Meta o insights se account principale collegato',publish:'Browser/programmazione Muse con pacchetto approvato',blocker:'Collegare @dott.davide_scagnoli a Instagram + Instagram Messages in Meta Accounts Center',next:'Dopo collegamento: sync contenuti, insights, commenti e triage DM aggregato'},
 {id:'youtube',name:'YouTube @DottDavideScagnoli',state:'limitato',content:'Lettura pubblica automatica Orbita, 78 contenuti letti; totale dichiarato 431 video',comments:'Commenti via vidIQ/API; keyword Long nel presidio',chat:'Non applicabile',analytics:'Pubblica + vidIQ; private con OAuth YouTube',publish:'Studio/programmazione Muse con pacchetto approvato',blocker:'Iscritti 1.780/video 431 da API; analytics private e risposte commenti richiedono OAuth',next:'YouTube Data + Analytics OAuth read-only, poi commenti'},
 {id:'tiktok',name:'TikTok @dott.davide_scagnoli',state:'limitato',content:'Pubblicazione browser quando sessione attiva; outlier vidIQ',comments:'Lettura presidio browser, nessun connettore Muse dedicato',chat:'Nessun connettore chat',analytics:'Export TikTok Studio in Orbita',publish:'Browser con pacchetto approvato; sessione da ripristinare',blocker:'TikTok Login Kit/Content Posting/Display API richiedono app approvata e OAuth',next:'Export periodico ora; API ufficiale per video/analytics/commenti se approvata'},
 {id:'facebook',name:'Facebook / Messenger',state:'limitato',content:'Connettore Muse: profilo, Pagine, post, gruppi, storie',comments:'Lettura/risposta commenti profilo e Pagine con conferma',chat:'Messenger collegato a Muse; in Orbita solo conteggi/triage, niente copia integrale chat private',analytics:'Insights Pagine/profilo professionale via connettore',publish:'Profilo/Pagine/gruppi con conferma',blocker:'Sync Orbita da collector Muse; Page token/API per autonomia server',next:'Collector Muse → payload social_sync sanitizzato'},
 {id:'threads',name:'Threads',state:'limitato',content:'Connettore Muse collegato ad account Threads esistenti',comments:'Post, risposte, attività, pending replies',chat:'Connettore messaggi separato da verificare',analytics:'Insights overview/post via connettore',publish:'Pubblicazione con conferma',blocker:'Verificare handle operativo e collegamento messaggi',next:'Collector Muse → Orbita, senza polling frequente'},
 {id:'linkedin',name:'LinkedIn davide-scagnoli-dsmultiverse',state:'limitato',content:'Profilo riferimento Orbita; contenuti browser Muse',comments:'Browser/presidio, nessuna API completa',chat:'Browser Muse, nessuna API inbox',analytics:'Export LinkedIn in Orbita',publish:'Browser con pacchetto approvato',blocker:'API/OAuth LinkedIn approvati per post, commenti, analytics',next:'Export periodico + OAuth ufficiale se disponibile'},
 {id:'whatsapp',name:'WhatsApp / SQUAD',state:'collegato',content:'Conversazioni business in SQUAD',comments:'Keyword Instagram/YouTube registrate in SQUAD',chat:'Presidio 30 minuti, pagamenti/rinnovi/persi, dedup eventi',analytics:'Pipeline, call, rate, rinnovi nel collettore Orbita',publish:'Invii solo secondo regole Davide e conferme',blocker:'Audio/immagini senza testo non classificati automaticamente',next:'Trascrizione allegati e ID unico CRM'},
 {id:'google',name:'Google recensioni / sito',state:'limitato',content:'Scheda e sito seguiti fuori Orbita',comments:'Recensioni da leggere/rispondere con conferma',chat:'Non applicabile',analytics:'Search Console/analytics non ancora in Orbita',publish:'Sito SQUAD con approvazione',blocker:'Google Business Profile/Search Console OAuth read-only',next:'Sync recensioni, query, pagine e funnel'}
];
window.ORBITA_SOCIAL_PLATFORMS=PLATFORMS;
function interactions(d){
 const out=[];
 for(const [plat,c] of Object.entries(d.channels||{})){
  const sync=c.data?.social_sync||{};
  for(const x of sync.interactions||[])out.push({platform:plat,...x});
  for(const x of c.data?.interactions||[])out.push({platform:plat,...x});
 }
 return out.sort((a,b)=>new Date(b.at||b.created_at||0)-new Date(a.at||a.created_at||0));
}
function handled(){try{return JSON.parse(localStorage.getItem('orbita_social_handled')||'{}')}catch(e){return{}}}
function renderSocial(d){
 const host=document.getElementById('chHost');if(!host||document.getElementById('ovSocial'))return;
 const items=interactions(d),done=handled();
 const counts={};items.forEach(x=>counts[x.platform]=(counts[x.platform]||0)+1);
 const card=document.createElement('div');card.className='card chD';card.id='ovSocial';
 card.innerHTML=`<div class="chH"><div><h2 style="margin:0">Social completo: contenuti, commenti, chat, interazioni</h2>
 <div class="muted" style="font-size:13px">Stato reale per piattaforma. “Limitato” non è finto collegamento: indica cosa Muse legge già, cosa Orbita riceve e quale autorizzazione manca per autonomia 100%.</div></div>
 <span class="pill">${items.length} interazioni sincronizzate</span></div>
 <div style="display:grid;gap:10px">${PLATFORMS.map(p=>{
  const sync=(d.channels||{})[p.id]?.data?.social_sync;
  return `<details class="tool" ${p.id==='instagram'?'open':''}><summary>${E(p.name)} · ${E(p.state)}${counts[p.id]?' · '+counts[p.id]+' interazioni':''}${sync?.synced_at?' · sync '+new Date(sync.synced_at).toLocaleString('it-IT'):''}</summary>
  <div class="odGrid">
   <div><small>Contenuti</small><b>${E(p.content)}</b></div>
   <div><small>Commenti</small><b>${E(p.comments)}</b></div>
   <div><small>Chat / DM</small><b>${E(p.chat)}</b></div>
   <div><small>Analytics</small><b>${E(p.analytics)}</b></div>
   <div><small>Pubblicazione</small><b>${E(p.publish)}</b></div>
   <div><small>Blocker reale</small><b>${E(p.blocker)}</b><span>Prossimo passo: ${E(p.next)}</span></div>
  </div></details>`}).join('')}</div>
 <h4>Inbox interazioni unificata</h4>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
  ${['tutte','commento','chat','menzione','recensione','keyword'].map((f,i)=>`<button type="button" class="p sm ${i?'odGhost':''}" data-soc-filter="${f}">${f}</button>`).join('')}
 </div>
 <div id="ovSocialItems">${items.length?items.slice(0,100).map((x,i)=>{
  const id=x.id||x.platform+'-'+i,type=x.type||'commento';
  return `<div class="src" data-soc-type="${E(type)}" style="align-items:flex-start"><div><b>${E(x.platform)} · ${E(type)} · ${E(x.author||x.name||'autore non nel payload')}</b>
  <div>${E(x.text||x.preview||'Testo non sincronizzato: apri originale.')}</div>
  <div class="note" style="margin:0">${x.at||x.created_at?new Date(x.at||x.created_at).toLocaleString('it-IT'):''} ${x.status?'· '+E(x.status):''} ${done[id]?'· gestita':''}</div></div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
   ${x.url?`<a class="p sm" style="text-decoration:none" target="_blank" rel="noopener" href="${E(x.url)}">Apri originale</a>`:''}
   <button type="button" class="p sm odGhost" data-soc-draft="${i}">Prepara risposta</button>
   <button type="button" class="p sm odGhost" data-soc-done="${E(id)}">${done[id]?'Riapri':'Segna gestita'}</button>
  </div></div>`}).join(''):'<p class="muted">Nessuna interazione nel payload Orbita. Il collector social deve sincronizzare commenti/keyword e solo conteggi/triage chat: le chat private non vengono copiate integralmente in Orbita.</p>'}</div>`;
 host.appendChild(card);
 card.querySelectorAll('[data-soc-filter]').forEach(b=>b.onclick=()=>{
  card.querySelectorAll('[data-soc-filter]').forEach(x=>x.classList.add('odGhost'));b.classList.remove('odGhost');
  card.querySelectorAll('[data-soc-type]').forEach(row=>row.style.display=(b.dataset.socFilter==='tutte'||row.dataset.socType===b.dataset.socFilter)?'':'none');
 });
 card.querySelectorAll('[data-soc-done]').forEach(b=>b.onclick=async()=>{
  const h=handled(),id=b.dataset.socDone;h[id]=!h[id];localStorage.setItem('orbita_social_handled',JSON.stringify(h));
  try{await window.orbitaRpc('orbita_ingest_sync_event',{p_key:window.orbitaKey(),p_event_key:'social-'+id+'-'+Date.now(),p_kind:'social-interaction',p_person_key:null,p_name:null,p_contact_id:null,p_fields:{},p_payload:{id,handled:!!h[id]}})}catch(e){}
  b.textContent=h[id]?'Riapri':'Segna gestita';
 });
 card.querySelectorAll('[data-soc-draft]').forEach(b=>b.onclick=()=>{
  const x=items[Number(b.dataset.socDraft)];
  const fab=document.getElementById('ovFab');if(fab)fab.click();
  const input=document.getElementById('ovInput');
  if(input){input.value='Prepara risposta a '+(x.author||'questa interazione')+' su '+x.platform+': '+(x.text||x.preview||'');input.focus()}
 });
}
const oldRender=window.renderCanali;
if(oldRender){window.renderCanali=function(d){oldRender(d);renderSocial(d)}}
window.orbitaRenderSocial=renderSocial;
// Fallback se renderCanali non è ancora definito/caricato: appena dati e host esistono.
let tries=0;const iv=setInterval(()=>{tries++;const d=window.__orbitaData;if(d&&document.getElementById('chHost'))renderSocial(d);if(document.getElementById('ovSocial')||tries>40)clearInterval(iv)},500);
})();
