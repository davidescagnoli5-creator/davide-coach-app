/* Popup novità Meridian separati per ruolo: professionisti solo aggiornamenti professionista,
   clienti solo aggiornamenti cliente; owner vede entrambi, etichettati.
   Ogni release aggiunge una voce con audience 'pro'|'client'|'both'; nei punti misti ogni
   punto può avere a:'pro'|'client'. Chiusura salvata per utente+ruolo in
   profiles.prefs.newsSeen (id:ruolo) + locale. */
(function(){
const NEWS=[
{id:'r297fx',t:'Novità in Meridian',audience:'both',b:[
 {a:'pro',t:'Importare sedute in un mesociclo bozza resta bozza: il cliente non le vede e non riceve notifiche finché non invii tu il programma.'},
 {a:'pro',t:'Idee e segnalazioni, Gestione: il filtro «In programma» mostra davvero le richieste in programma, in linea con Bacheca e conteggi.'},
 {a:'pro',t:'Vedi come cliente apre i dati reali del cliente, senza versione dimostrativa, e riapre più in fretta nella stessa sessione.'},
 {a:'client',t:'Le bozze del coach restano invisibili finché il programma non ti viene inviato: niente schede o avvisi in anticipo.'},
 {a:'both',t:'Popup novità separati per ruolo: il professionista vede le sue novità, il cliente le sue; l’owner le vede entrambe, etichettate.'}]},
{id:'r294ap',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Scheda cliente, Alimentazione: vedi solo il titolo del piano con calorie, macro e date. Toccalo per aprire il piano completo e i piani precedenti con inizio, fine e spostamenti.'},
 {a:'pro',t:'Scheda cliente: da Allenamento, Alimentazione e Integrazione assegni un nuovo programma o piano. Cerchi tra modelli, bozze e lavori già fatti, lo apri e lo assegni così o lo modifichi prima.'}]},
{id:'r293mk',t:'Novità in Meridian',audience:'both',b:[
 {a:'client',t:'Piano alimentare: tasti «Pasto precedente» e «Pasto successivo» leggibili per intero sul telefono.'},
 {a:'pro',t:'Dave può modificare il piano alimentare attivo esistente in blocco: varianti colazione, tutte le alternative senza troncamento, nomi e note, con backup e verifica conteggi nel database.'}]},
{id:'r292dm',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Dashboard più chiara: se il programma è concluso non mostra più schede vecchie o allenamenti dimostrativi da fare.'},
 {a:'client',t:'Su smartphone la Dashboard è più compatta e leggibile.'},
 {a:'client',t:'Barra laterale sul telefono: etichette intere e pagina mai coperta o tagliata, anche su schermi stretti.'},
 {a:'client',t:'Tasti in alto tutti uguali; nel menu trovi anche «Scarica l\'app Meridian» se usi il browser.'}]},
{id:'r290mk',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Piano alimentare: i tasti «Pasto precedente» e «Pasto successivo» ora si leggono per intero, anche sul telefono.'}]},
{id:'r289ra',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Allenamenti già svolti: toccali nello Storico (o in Oggi, tra i completati) per rientrarci e aggiungere video, note o serie che avevi lasciato indietro.'},
 {a:'client',t:'Le correzioni non cancellano niente: il coach vede la versione nuova e com’era prima.'}]},
{id:'r287fb',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Allenamento: i programmi arrivati da Coach Plus si vedono interi, con tutte le sedute della settimana.'},
 {a:'client',t:'Barra a sinistra o a destra sul telefono: non copre più la pagina.'},
 {a:'client',t:'Oggi: acqua bevuta in vista tra i riquadri in alto (se usi il promemoria) e scelta tra vista semplice e completa in cima alla pagina.'}]},
{id:'r286vu',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Video dell’allenamento e delle note esercizio: ora vedi la percentuale mentre si caricano, e se la rete cade riprovano da soli.'},
 {a:'client',t:'Se un video non parte leggi il motivo e tocchi «Riprova», senza perdere serie e note.'},
 {a:'client',t:'Hai già chiuso l’allenamento? In Storico allenamenti tocca «📹 Video» e aggiungi i file dopo.'}]},
{id:'r285rv',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Riscaldamento: ogni movimento ha il suo video anche per te, compresi i riscaldamenti dei singoli microcicli.'},
 {a:'client',t:'Anche gli esercizi sostituiti in un microciclo mostrano il loro video.'}]},
{id:'r284dv',t:'Novità in Meridian',audience:'pro',b:[
 'Dave owner non usa più quota mensile, piano o AI personale: percorso gratuito dedicato con riserve automatiche.',
 'Bozze verificate prima del successo: sedute esatte, colazioni richieste e integrazione con nome/fase.',
 'Ripresa senza cloni: una bozza incompleta viene completata sulla stessa bozza; se è mista Dave si ferma e segnala i conteggi.']},
{id:'r283ca',t:'Novità in Meridian',audience:'pro',b:[
 {a:'pro',t:'Dave attiva davvero le bozze confermate: verifica nel database che il cliente le veda prima di dire «Applicate».'},
 {a:'both',t:'Schede più leggere: programmi chiusi non caricano microcicli ed esercizi finché non li apri.'},
 {a:'pro',t:'Ricerca programmi persistente: testo e filtri restano dopo ricarica e redraw.'}]},
{id:'r282fd',t:'Novità in Meridian',audience:'client',b:[
 {a:'client',t:'Menu telefono più pulito: icone stilizzate, Impostazioni nel menu in alto a destra e un solo pulsante Esci.'},
 {a:'client',t:'Tema scuro più leggibile e barre superiore e inferiore con lo stesso sfondo.'},
 {a:'client',t:'Ricerca alimenti senza doppioni accidentali; menu a tendina che si chiudono toccando fuori senza far scorrere la pagina dietro.'},
 {a:'pro',t:'Idee e segnalazioni: anche le richieste anonime in Bacheca compaiono in Gestione.'}]},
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
function localSeen(id,role,owner){try{const d=dc(),uid=d.me&&d.me.id;return !!(uid&&localStorage.getItem('newsSeen:'+uid+':'+id+':'+role))||localStorage.getItem('newsSeen:'+id+':'+role)||(owner&&localStorage.getItem('newsSeen:owner:'+id))}catch(e){return false}}
async function seen(ids,role,owner){const d=dc(),uid=d.me&&d.me.id,roles=owner?['pro','client']:[role],keys=[];ids.forEach(id=>roles.forEach(r=>keys.push(id+':'+r)));
 try{ids.forEach(id=>{roles.forEach(r=>{localStorage.setItem('newsSeen:'+id+':'+r,'1');if(uid)localStorage.setItem('newsSeen:'+uid+':'+id+':'+r,'1')});if(owner)localStorage.setItem('newsSeen:owner:'+id,'1')})}catch(e){}
 if(d.sb&&d.me&&d.prof){const p=Object.assign({},d.prof.prefs||{});p.newsSeen=[...new Set([...(p.newsSeen||[]),...keys])];d.prof.prefs=p;const r=await d.sb.from('profiles').update({prefs:p}).eq('id',d.me.id);if(r&&r.error)console.warn('newsSeen',r.error.message||r.error)}}
function isSeen(n,role,done,owner){
 const roles=owner?['pro','client']:[role];
 if(roles.some(r=>done.has(n.id+':'+r)||localSeen(n.id,r,owner)))return true;
 /* chiusura legacy (id senza ruolo): per owner vale sempre; per gli altri solo se la voce
    era interamente del loro ruolo, così chi ha visto la parte altrui riceve la propria */
 const legacy=done.has(n.id)||(()=>{try{return !!localStorage.getItem('newsSeen:'+n.id)}catch(e){return false}})();
 return !!(legacy&&(owner||(n.audience||'both')===role||(n.audience||'both')==='both'));
}
function show(){const d=dc();if(window.VIEWAS&&window.VIEWAS.frame)return;if(!d.prof||document.getElementById('dcNews'))return;try{if(localStorage.getItem('dc-no-popups'))return}catch(e){}
 const role=roleOf(d),owner=isOwner(d);
 const done=new Set([...(((d.prof.prefs||{}).newsSeen)||[])]);
 const list=NEWS.filter(x=>visible(x,role,owner)&&!isSeen(x,role,done,owner));if(!list.length)return;
 let items='';
 if(owner){const secs=['Professionista','Cliente','Professionista e cliente'];items=secs.map(sec=>{const pts=list.flatMap(n=>pointsFor(n,role,true).filter(x=>x.sec===sec));return pts.length?`<li style="list-style:none;margin:12px 0 2px -20px;font-weight:800">${sec}</li>`+pts.map(x=>`<li>${x.t}</li>`).join(''):''}).join('')}
 else items=list.flatMap(n=>pointsFor(n,role,false)).map(x=>`<li>${x.t}</li>`).join('');
 const o=document.createElement('div');o.id='dcNews';o.className='dyO';o.style.cssText='position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:95;display:flex;align-items:flex-end;justify-content:center';
 o.innerHTML=`<div role="dialog" aria-label="Novità in Meridian" style="background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:640px;max-height:92vh;overflow:auto;padding:18px"><h2 style="margin:0 0 10px">Novità in Meridian</h2><ul style="line-height:1.6;padding-left:20px">${items}</ul><button type="button" class="btn" id="dcNewsOk" style="width:100%">Ho capito</button></div>`;
 document.body.appendChild(o);o.querySelector('#dcNewsOk').onclick=async()=>{await seen(list.map(n=>n.id),role,owner);o.remove()};}
addEventListener('dc-auth',()=>setTimeout(show,400));
window.DCNEWS={show,NEWS,pointsFor,visible,roleOf,isOwner,isSeen};
})();
