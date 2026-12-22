/* Popup novità Meridian separati per ruolo: professionisti solo aggiornamenti professionista,
   clienti solo aggiornamenti cliente; owner vede entrambi, etichettati.
   Ogni release aggiunge una voce con audience 'pro'|'client'|'both'; nei punti misti ogni
   punto può avere a:'pro'|'client'. Chiusura salvata per utente+ruolo in
   profiles.prefs.newsSeen (id:ruolo) + locale. */
(function(){
const NEWS=[
{id:'r284ps',t:'Novità in Meridian',audience:'both',b:[
 {a:'client',t:'Nella Mappa Strategica vedi in anticipo fasi e specifiche previste: il dettaglio dei piani futuri arriva solo quando il coach li invia.'},
 {a:'pro',t:'Il coach può preparare un piano e programmarne invio a data e ora, modificarlo o annullarlo, con preavviso.'},
 {a:'pro',t:'Invio programmato senza duplicati: un solo piano e un solo messaggio.'},
 {a:'both',t:'Gli aggiornamenti in app ora sono separati: professionisti e clienti vedono solo le novità della propria parte.'}]},
{id:'r281dv',t:'Novità in Meridian',audience:'pro',b:[
 'Dave per il professionista owner: fallback automatico tra modelli gratuiti se uno esaurisce la quota.',
 'Creazione bozze senza duplicati: se una fase esiste già viene riusata.',
 'Programmi incompleti non vengono più salvati a metà.']},
{id:'r280fd',t:'Novità in Meridian',audience:'client',b:[
 'Timeline su smartphone più leggibile: non inclinata, pannello dettaglio dentro lo schermo.',
 'Nutrizione: dettaglio alimenti più leggibile; barra di ricerca posizionabile in alto, in basso, laterale o entrambe.',
 'Progressi: icona «i» sui riquadri con dettagli.',
 'Menu ricerca: non copre più messaggi e notifiche.',
 'Apertura app più stabile e dashboard coerente in modalità chiara e scura.']}];
const dc=()=>window.DC||{};
const OWNER_EMAILS=['dsmultiverse26@gmail.com','back2bro25@gmail.com'];
function roleOf(d){return d&&d.prof&&d.prof.role==='pro'?'pro':'client'}
function isOwner(d){return !!(d&&((d.prof&&d.prof.is_owner)||(d.me&&OWNER_EMAILS.includes(String(d.me.email||'').toLowerCase()))))}
/* punti visibili per un ruolo; owner: entrambi con etichetta di sezione */
function pointsFor(n,role,owner){
 const pts=(n.b||[]).map(x=>typeof x==='string'?{a:n.audience||'both',t:x}:x);
 if(owner)return pts.map(x=>({sec:x.a==='pro'?'Professionista':x.a==='client'?'Cliente':'Professionista e cliente',t:x.t}));
 return pts.filter(x=>x.a==='both'||x.a===role).map(x=>({sec:null,t:x.t}));
}
function visible(n,role,owner){return pointsFor(n,role,owner).length>0}
async function seen(id,role){const d=dc();const k=id+':'+role;try{localStorage.setItem('newsSeen:'+k,'1')}catch(e){} if(d.sb&&d.me&&d.prof){const p=Object.assign({},d.prof.prefs||{});p.newsSeen=[...new Set([...(p.newsSeen||[]),k])];d.prof.prefs=p;await d.sb.from('profiles').update({prefs:p}).eq('id',d.me.id)}}
function isSeen(n,role,done){
 if(done.has(n.id+':'+role))return true;
 try{if(localStorage.getItem('newsSeen:'+n.id+':'+role))return true}catch(e){}
 /* chiusura legacy (id senza ruolo): vale solo se la voce era interamente di quel ruolo,
    così chi ha visto per errore la parte altrui riceve comunque la propria */
 if((n.audience||'both')===role&&(done.has(n.id)||(()=>{try{return !!localStorage.getItem('newsSeen:'+n.id)}catch(e){return false}})()))return true;
 return false;
}
function show(){const d=dc();if(!d.prof||document.getElementById('dcNews'))return;try{if(localStorage.getItem('dc-no-popups'))return}catch(e){}
 const role=roleOf(d),owner=isOwner(d);
 const done=new Set([...(((d.prof.prefs||{}).newsSeen)||[])]);
 const n=NEWS.find(x=>visible(x,role,owner)&&!isSeen(x,role,done));if(!n)return;
 const pts=pointsFor(n,role,owner);
 let lastSec=null;const items=pts.map(x=>{const h=owner&&x.sec!==lastSec?`<li style="list-style:none;margin:10px 0 2px -20px;font-weight:700">${x.sec}</li>`:'';lastSec=x.sec;return h+`<li>${x.t}</li>`}).join('');
 const o=document.createElement('div');o.id='dcNews';o.className='dyO';o.style.cssText='position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:95;display:flex;align-items:flex-end;justify-content:center';
 o.innerHTML=`<div role="dialog" aria-label="${n.t}" style="background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:640px;max-height:92vh;overflow:auto;padding:18px"><h2 style="margin:0 0 10px">${n.t}</h2><ul style="line-height:1.6;padding-left:20px">${items}</ul><button type="button" class="btn" id="dcNewsOk" style="width:100%">Ho capito</button></div>`;
 document.body.appendChild(o);o.querySelector('#dcNewsOk').onclick=async()=>{await seen(n.id,role);o.remove()};}
addEventListener('dc-auth',()=>setTimeout(show,400));
window.DCNEWS={show,NEWS,pointsFor,visible,roleOf,isOwner};
})();
