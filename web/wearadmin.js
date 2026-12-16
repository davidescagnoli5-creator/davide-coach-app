/* Attivazione collegamenti wearable: pannello visibile SOLO al proprietario di Meridian (push_cfg admin_id,
   verificato anche dalla Edge Function wearables). Per ogni marca: stato, portale sviluppatore, indirizzo di
   ritorno da copiare, campi Client ID / Client Secret salvati sul server. I segreti non tornano mai al browser
   e non passano dalla chat. Appena una marca è attiva, i clienti vedono «Collega con …» con un tocco. */
(function(){
const GUIDE={
 garmin:{portal:'https://developer.garmin.com/gc-developer-program/overview',steps:['Apri il portale e tocca REQUEST NOW (accesso Starter per aziende, gratuito). Garmin risponde di solito entro 2 giorni lavorativi.','Dopo l\'approvazione entra nel Developer Portal, crea l\'app e incolla l\'indirizzo di ritorno qui sotto.','In Endpoint Configuration incolla l\'indirizzo webhook qui sotto su Dailies, Sleeps, HRV, Activities, Body Compositions, Pulse Ox, User Metrics, Deregistrations e User Permissions (modalità Push).','Copia Client ID e Client Secret dell\'app e incollali qui.']},
 polar:{portal:'https://admin.polaraccesslink.com',steps:['Entra con il tuo account Polar Flow e crea un client AccessLink (gratis, attivo subito).','Come redirect URL incolla l\'indirizzo di ritorno qui sotto.','Copia Client ID e Client Secret e incollali qui.']},
 whoop:{portal:'https://developer-dashboard.whoop.com',steps:['Entra con il tuo account Whoop, crea un Team e poi una App (gratis).','Scopi: read:recovery, read:cycles, read:sleep, read:workout, read:body_measurement, read:profile, offline.','Come Redirect URL incolla l\'indirizzo di ritorno qui sotto.','Copia Client ID e Client Secret e incollali qui.']},
 withings:{portal:'https://developer.withings.com/dashboard',steps:['Crea un\'applicazione Public API (gratis).','Come Callback URL incolla l\'indirizzo di ritorno qui sotto.','Copia Client ID e Consumer Secret e incollali qui.']},
 fitbit:{portal:'https://console.cloud.google.com/apis/credentials',steps:['In Google Cloud attiva la Google Health API e configura la schermata di consenso OAuth (tipo Esterno).','Crea credenziali ID client OAuth di tipo Applicazione web e come URI di reindirizzamento incolla l\'indirizzo di ritorno qui sotto.','Copia ID client e Client secret e incollali qui.','Finché Google non verifica l\'app possono collegarsi solo gli utenti di prova che aggiungi (massimo 100).']},
 oura:{portal:'https://developer.ouraring.com/applications',steps:['Già attivo. Senza approvazione Oura accetta al massimo 10 utenti: per averne di più chiedi la revisione dell\'app dal portale.']}};
const ORDER=['garmin','polar','whoop','withings','fitbit','oura'];
let data=null,busy=false,open=false;
const esc2=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* la serratura vera è sul server (admin_cfg risponde 403 a chiunque non sia il proprietario): qui basta il ruolo pro */
const isOwner=()=>{try{return !!(window.DC&&DC.prof&&DC.prof.role==='pro')}catch(e){return false}};
let tried=false;
function host(){let h=document.getElementById('wearAdm');const devs=document.getElementById('devs');if(!devs)return null;if(!h){h=document.createElement('div');h.id='wearAdm';h.className='c';h.style.margin='0 0 14px';devs.parentNode.insertBefore(h,devs)}return h}
function card(p){const g=GUIDE[p.provider]||{steps:[]};const on=p.configured;
 return `<details class="hcat" ${!on&&p.provider==='garmin'?'open':''}><summary><b>${esc2(p.name)}</b> <span class="tag" style="${on?'background:#dff3e4;color:#17643a':''}">${on?'Attivo: i clienti collegano con un tocco':'Da attivare'}</span></summary>
 <ol class="note" style="margin:8px 0 8px 18px;padding:0">${g.steps.map(s=>`<li style="margin:4px 0">${esc2(s)}</li>`).join('')}</ol>
 ${g.portal?`<p style="margin:6px 0"><a class="btn ghost" href="${g.portal}" target="_blank" rel="noopener">Apri il portale ${esc2(p.name)}</a></p>`:''}
 <p class="note" style="margin:8px 0 4px">Indirizzo di ritorno (redirect URI)</p><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><code style="font-size:12px;word-break:break-all;flex:1;min-width:200px">${esc2(p.redirect_uri)}</code><button class="btn ghost" type="button" data-wcopy="${esc2(p.redirect_uri)}">Copia</button></div>
 ${p.provider==='garmin'?`<p class="note" style="margin:8px 0 4px">Indirizzo webhook (Endpoint Configuration)</p><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><code style="font-size:12px;word-break:break-all;flex:1;min-width:200px">${esc2(p.webhook)}</code><button class="btn ghost" type="button" data-wcopy="${esc2(p.webhook)}">Copia</button></div>`:''}
 ${p.provider==='oura'&&on?'':`<div style="display:grid;gap:6px;margin-top:10px"><input class="in" autocomplete="off" spellcheck="false" placeholder="Client ID${on&&p.client_id_hint?' (attuale: '+esc2(p.client_id_hint)+')':''}" data-wid="${p.provider}"><input class="in" type="password" autocomplete="new-password" placeholder="Client Secret" data-wsec="${p.provider}"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-wsave="${p.provider}">${on?'Sostituisci credenziali':'Salva e attiva'}</button>${on&&!p.from_env?`<button class="btn ghost" type="button" data-wclear="${p.provider}">Disattiva</button>`:''}</div></div>`}
 </details>`}
function render(){const h=host();if(!h)return;if(!isOwner()||!data){h.hidden=true;return}h.hidden=false;
 const n=data.filter(p=>p.configured).length,ps=ORDER.map(k=>data.find(p=>p.provider===k)).filter(Boolean);
 h.innerHTML=`<details ${open?'open':''} data-wtop><summary><b>Attiva i collegamenti wearable</b> <span class="note">solo tu · ${n} di ${ps.length} marche attive</span></summary>
 <p class="note">Ogni marca si attiva una volta sola, gratis, sul portale sviluppatori del produttore. Incolli qui le credenziali (restano cifrate sul server, non passano mai dalla chat) e da quel momento ogni cliente vede «Collega con …»: un tocco apre la pagina o l'app del produttore, consente e torna su Meridian collegato per sempre, con i dati che arrivano da soli.</p>
 ${ps.map(card).join('')}</details>`}
async function load(){if(busy||tried||!isOwner()||typeof wearCall!=='function')return;busy=true;tried=true;try{const j=await wearCall('admin_cfg');data=j.providers||null}catch(e){data=null;if(!/proprietario/.test(String(e.message||'')))tried=false}finally{busy=false}render()}
document.addEventListener('click',async e=>{
 const top=e.target.closest('[data-wtop] > summary');if(top){open=!top.parentNode.open;return}
 const cp=e.target.closest('[data-wcopy]');if(cp){try{await navigator.clipboard.writeText(cp.dataset.wcopy);cp.textContent='Copiato ✓';setTimeout(()=>cp.textContent='Copia',1800)}catch(x){prompt('Copia questo indirizzo',cp.dataset.wcopy)}return}
 const sv=e.target.closest('[data-wsave]'),cl=e.target.closest('[data-wclear]');if(!sv&&!cl)return;
 const p=(sv||cl).dataset.wsave||(sv||cl).dataset.wclear;const b=sv||cl;const old=b.textContent;
 let body={provider:p};if(sv){const id=(document.querySelector(`[data-wid="${p}"]`)||{}).value||'',sec=(document.querySelector(`[data-wsec="${p}"]`)||{}).value||'';if(id.trim().length<4||sec.trim().length<4){toast('Incolla sia Client ID sia Client Secret.');return}body.client_id=id.trim();body.client_secret=sec.trim()}else{if(!confirm('Disattivo il collegamento? I clienti già collegati smettono di sincronizzare finché non lo riattivi. I dati già importati restano.'))return;body.clear=true}
 b.disabled=true;b.textContent='Salvo…';open=true;
 try{const j=await wearCall('admin_set',body);data=j.providers||data;render();toast(sv?'Fatto: i clienti ora vedono «Collega» per questa marca.':'Collegamento disattivato.');try{loadWear()}catch(x){}}
 catch(err){b.disabled=false;b.textContent=old;toast(err.message||'Salvataggio non riuscito')}});
addEventListener('dc-auth',()=>setTimeout(load,1500));
addEventListener('hashchange',()=>{if(location.hash==='#dispositivi'){if(data)render();else load()}});
window.WEARADM={load,render,get data(){return data}};
})();
