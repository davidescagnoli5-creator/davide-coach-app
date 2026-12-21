// Orbita: agente interno vocale/testuale, presente in ogni sezione.
// Modifiche solo dopo conferma esplicita. Nessun invio esterno automatico.
(function(){
'use strict';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const SECTIONS={drone:'Drone',classifica:'Classifica',canali:'Canali',audit:'Audit',report:'Report giornalieri',fonti:'Fonti'};
// Stato reale al 21/12/2026: "Orbita" = dato dentro questa app; "Muse" = collegato
// all'assistente ma non ancora ingerito direttamente da Orbita.
const SOURCES=[
 {name:'SQUAD / HighLevel CRM',state:'collegato',note:'Collettore Orbita: 173 righe sanitizzate, 43 rinnovi azionabili. Aggiornamento da presidio, non stream diretto.',next:'Webhook/API diretta con ID unico e deduplica.'},
 {name:'WhatsApp via SQUAD',state:'collegato',note:'Presidio ogni 30 minuti: pagamenti/rinnovi/persi dichiarati, dedup per evento. Audio/immagini senza testo non classificati automaticamente.',next:'Trascrizione allegati e conferma Davide per accrediti.'},
 {name:'YouTube @DottDavideScagnoli',state:'limitato',note:'Lettura pubblica automatica in Canali, 78 contenuti letti. Iscritti/video totali da correggere: 1.780 e 431 dichiarati da Davide.',next:'YouTube Data API/OAuth per analytics private.'},
 {name:'LinkedIn davide-scagnoli-dsmultiverse',state:'limitato',note:'Profilo di riferimento collegato; lettura completa bloccata senza API/OAuth approvati, export manuale possibile.',next:'OAuth ufficiale o export periodico.'},
 {name:'Instagram @dott.davide_scagnoli',state:'limitato',note:'Browser Muse + keyword SQUAD; connettore contenuti collegato ad account diversi e messaggi non collegati.',next:'Collegare profilo principale + Instagram Messages in Meta Accounts Center.'},
 {name:'Facebook / Messenger / Threads',state:'limitato',note:'Connettori Muse collegati; Orbita riceve sync sanitizzato, chat private solo conteggi/triage.',next:'Collector social Muse → Orbita.'},
 {name:'TikTok @dott.davide_scagnoli',state:'limitato',note:'Export Studio/browser/vidIQ outlier; nessun connettore dedicato.',next:'TikTok API ufficiali OAuth o export periodico.'},
 {name:'Meridian',state:'mancante',note:'App live separata; Orbita non ingerisce ancora clienti, check-in, piani, messaggi o segnali.',next:'Endpoint read-only aggregato Meridian→Orbita.'},
 {name:'CoachPlus',state:'mancante',note:'Usato da Muse in sessione autenticata; nessun feed diretto in Orbita.',next:'Import periodico autorizzato o API se disponibile.'},
 {name:'Notion Content System / SOP',state:'limitato',note:'Collegato a Muse; Orbita non legge ancora code contenuti, script e SOP.',next:'Sync read-only database chiave.'},
 {name:'Google Drive',state:'limitato',note:'Collegato a Muse; Orbita non indicizza ancora video, presentazioni e documenti.',next:'Indice metadati read-only, niente copie inutili.'},
 {name:'Gmail',state:'limitato',note:'Collegata a Muse; Orbita non legge ancora inbox o segnali commerciali.',next:'Solo segnali aggregati/etichette, con privacy.'},
 {name:'Google Calendar',state:'limitato',note:'Collegato a Muse; Orbita non usa ancora agenda per priorità e capacità.',next:'Sync eventi aggregati e slot liberi.'},
 {name:'Canva',state:'limitato',note:'Collegato a Muse; Orbita non legge ancora design/pubblicazioni.',next:'Metadati design collegati ai contenuti.'},
 {name:'vidIQ',state:'limitato',note:'Collegato a Muse; Orbita usa lettura YouTube pubblica, non analytics vidIQ dirette.',next:'Sync metriche canale/video essenziali.'},
 {name:'Sito dsmultiverse.com / SEO',state:'limitato',note:'Audit e correzioni fatti fuori Orbita; nessun feed Search Console/analytics dentro Orbita.',next:'Search Console read-only e pagine/funnel.'},
 {name:'Newsletter SQUAD',state:'limitato',note:'Campagne in SQUAD seguite da Muse; Orbita non ingerisce ancora invii/aperture/click.',next:'Sync campagne e metriche aggregate.'},
 {name:'Contenuti editoriali',state:'limitato',note:'Notion/Drive/social parziali; manca vista unica idea→script→pubblicato→lead in Orbita.',next:'Join Notion + Drive + canali + SQUAD.'},
 {name:'Finanze / pagamenti',state:'limitato',note:'Rate/rinnovi SQUAD e override Orbita presenti, importi spesso mancanti. Banca mai collegata a Muse/Orbita per regola Davide.',next:'Registro conferme Davide: nome, importo, data.'}
];
window.ORBITA_SOURCES=SOURCES;
let pending=null, rec=null, listening=false, speaking=true;
try{speaking=localStorage.getItem('orbita_voice_tts')!=='0'}catch(e){}
function data(){return window.__orbitaData||null}
function section(){const b=document.querySelector('#tabs button.on');return b?b.dataset.t:'drone'}
function sectionLabel(){return SECTIONS[section()]||section()}
function people(){const d=data();if(!d)return[];if(window.orbitaApplyOverrides)try{orbitaApplyOverrides(d)}catch(e){}return d.audit?.notes?.people||[]}
function say(text,voice=true){
 addMsg('agent',text);
 if(voice&&speaking&&'speechSynthesis'in window){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.replace(/[•#*_`]/g,''));u.lang='it-IT';u.rate=1.02;const v=speechSynthesis.getVoices().find(x=>/^it/i.test(x.lang));if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
}
function addMsg(who,text){
 const box=document.getElementById('ovMsgs');if(!box)return;
 const div=document.createElement('div');div.className='ovMsg '+who;div.innerHTML='<small>'+E(who==='user'?'Tu · '+sectionLabel():'Agente Orbita · '+sectionLabel())+'</small>'+E(text);
 box.appendChild(div);box.scrollTop=box.scrollHeight;
 try{const h=JSON.parse(localStorage.getItem('orbita_voice_history')||'[]');h.push({who,text,section:section(),at:new Date().toISOString()});localStorage.setItem('orbita_voice_history',JSON.stringify(h.slice(-60)))}catch(e){}
}
function setPending(label,run){
 pending={label,run};
 const p=document.getElementById('ovPending');p.classList.remove('hide');
 p.innerHTML='<b>Confermi questa modifica?</b><span>'+E(label)+'</span><div><button type="button" class="p sm" id="ovYes">Conferma</button><button type="button" class="p sm ovGhost" id="ovNo">Annulla</button></div>';
 document.getElementById('ovYes').onclick=confirmPending;
 document.getElementById('ovNo').onclick=()=>{pending=null;p.classList.add('hide');say('Annullato. Nessuna modifica.')};
 say('Prima di modificare: '+label+'. Di’ conferma oppure tocca Conferma.');
}
async function confirmPending(){
 if(!pending)return;const x=pending;pending=null;document.getElementById('ovPending').classList.add('hide');
 try{const out=await x.run();say(out||'Fatto e verificato in Orbita.')}catch(e){say('Non riuscito: '+(e.message||e)+'. Nessuna modifica dichiarata come fatta.')}
}
function go(sec){
 const b=document.querySelector('#tabs button[data-t="'+sec+'"]');if(!b)return false;b.click();syncHead();return true;
}
function summary(){
 const d=data();if(!d)return 'Dati Orbita non ancora caricati. Entra con il codice e riprova.';
 const a=d.audit||{},r=(a.notes?.ranking||[])[0],p=people();
 const exp=p.filter(x=>x.days_left!=null&&x.days_left<=15).length;
 return 'Sezione '+sectionLabel()+'. '+(a.weak_point?'Punto debole: '+a.weak_point.title+'. ':'')+(r?'Prima priorità: '+r.title+', urgenza '+r.urgency+'/100, quando '+r.when+'. ':'')+'Persone nel payload: '+p.length+(exp?', '+exp+' entro 15 giorni.':'.');
}
function sourcesText(filter){
 const rows=filter?SOURCES.filter(s=>norm(s.name).includes(norm(filter))||norm(filter).includes(norm(s.name.split(' ')[0]))):SOURCES;
 if(!rows.length)return 'Fonte non trovata nel registro Orbita.';
 return rows.map(s=>s.name+': '+s.state+'. '+s.note+' Prossimo passo: '+s.next).join('\n');
}
function findPeople(q){
 const nq=norm(q), ps=people();
 let hits=ps.filter(p=>nq.includes(norm(p.name)));
 if(!hits.length){const words=nq.split(' ').filter(w=>w.length>2);hits=ps.filter(p=>words.some(w=>norm(p.name).includes(w)))}
 return [...new Map(hits.map(p=>[norm(p.name)+'|'+(p.area||''),p])).values()];
}
function parseDate(q){
 const n=norm(q),today=new Date();today.setHours(12,0,0,0);
 const fmt=d=>d.toISOString().slice(0,10);
 if(/\bdomani\b/.test(n)){today.setDate(today.getDate()+1);return fmt(today)}
 let m=n.match(/tra (\d+) giorni/);if(m){today.setDate(today.getDate()+Number(m[1]));return fmt(today)}
 m=q.match(/(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
 if(m){let y=m[3]?Number(m[3]):today.getFullYear();if(y<100)y+=2000;return y+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0')}
 const months={gennaio:1,febbraio:2,marzo:3,aprile:4,maggio:5,giugno:6,luglio:7,agosto:8,settembre:9,ottobre:10,novembre:11,dicembre:12};
 m=n.match(/(\d{1,2}) (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)(?: (\d{4}))?/);
 if(m)return (m[3]||today.getFullYear())+'-'+String(months[m[2]]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');
 return null;
}
function contactId(p){if(p.contact_id)return p.contact_id;for(const l of p.links||[]){const m=String(l.url||'').match(/\/contacts\/detail\/([^/?#]+)/);if(m)return m[1]}return null}
async function savePerson(p,fields,source){
 const d=data(),key=window.orbitaPersonKey?orbitaPersonKey(p):(p.area||'')+'|'+norm(p.name);
 const rec={person_key:key,area:p.area,name:p.name,contact_id:contactId(p),fields,source:source||'voce',actor:'Davide',updated_at:new Date().toISOString()};
 let db=false;
 try{db=await window.orbitaRpc('orbita_save_people_override',{p_key:window.orbitaKey(),p_person_key:key,p_area:p.area,p_name:p.name,p_contact_id:rec.contact_id,p_fields:fields,p_source:'voce',p_actor:'Davide'})}catch(e){}
 try{const arr=JSON.parse(localStorage.getItem('orbita_people_overrides_v1')||'[]').filter(o=>o.person_key!==key);arr.push(rec);localStorage.setItem('orbita_people_overrides_v1',JSON.stringify(arr))}catch(e){}
 Object.assign(p,fields);if(fields.status)p.stage=fields.status;
 const dt=fields.end_date||fields.due_date;if(dt){p.due_label=dt;p.days_left=Math.round((new Date(dt+'T12:00:00')-new Date(new Date().toDateString()))/864e5)}
 if(d){d.overrides=[...(d.overrides||[]).filter(o=>o.person_key!==key),rec];d.__overridesApplied=false;if(window.renderClassifica)renderClassifica(d)}
 return db?'Salvato nel DB Orbita con audit.':'Salvato su questo dispositivo; DB non ha confermato.';
}
function personCommand(raw){
 const q=norm(raw),hits=findPeople(raw);
 const wants=/segna|imposta|metti|cambia|aggiorna|sposta|rinvia|pagato|pagamento|rinnovato|perso|pausa|chiuso|probabilita|importo|scadenza|prossimo passo|nota/.test(q);
 if(!hits.length||!wants)return false;
 if(hits.length>1){say('Ho trovato più schede: '+hits.slice(0,6).map(p=>p.name+' ('+(p.area||'area mancante')+')').join(', ')+'. Dimmi nome e area precisi.');return true}
 const p=hits[0],fields={};let label='';
 const statuses=[['pagamento confermato','Pagamento confermato Davide'],['pagamento dichiarato','Pagamento dichiarato'],['rata in ritardo','Rata in ritardo'],['call di rinnovo','Call di rinnovo fissata'],['in scadenza','In scadenza'],['rinnovato','Rinnovato'],['perso','Perso'],['in pausa','In pausa'],['chiuso','Chiuso'],['attivo','Attivo']];
 for(const [k,v] of statuses)if(q.includes(k)){fields.status=v;label='stato '+v;break}
 const date=parseDate(raw);if(date&&/scadenza|sposta|rinvia|entro|data/.test(q)){fields.end_date=date;fields.due_date=date;label+=(label?', ':'')+'scadenza '+date}
 let m=raw.match(/(?:importo|valore|euro|€)\D{0,12}(\d+(?:[.,]\d+)?)/i)||raw.match(/(\d+(?:[.,]\d+)?)\s*(?:euro|€)/i);
 if(m&&/importo|valore|euro|€/.test(q)){fields.amount=Number(m[1].replace(',','.'));label+=(label?', ':'')+'importo € '+fields.amount}
 m=q.match(/probabilita\D{0,8}(\d{1,3})/);if(m){fields.probability=Math.max(0,Math.min(100,Number(m[1])));label+=(label?', ':'')+'probabilità '+fields.probability+'%'}
 m=raw.match(/prossimo passo\s*[:\-]?\s*(.+)$/i);if(m){fields.next_step=m[1].trim();label+=(label?', ':'')+'prossimo passo “'+fields.next_step+'”'}
 m=raw.match(/nota\s*[:\-]\s*(.+)$/i);if(m){fields.notes=((p.notes?p.notes+'\n':'')+m[1].trim());label+=(label?', ':'')+'nota aggiunta'}
 if(!Object.keys(fields).length){say('Ho trovato '+p.name+', ma non ho capito quale campo cambiare. Esempio: “Segna '+p.name+' rinnovato, scadenza 15 gennaio, importo 2890 euro”.');return true}
 setPending(p.name+': '+label,async()=>p.name+' aggiornato ('+label+'). '+await savePerson(p,fields));
 return true;
}
function actionCommand(raw){
 const q=norm(raw),d=data();if(!d||!/segna.*fatto|fatto|completa|rimanda|rinvia/.test(q))return false;
 const acts=d.audit?.actions||[],words=q.split(' ').filter(w=>w.length>3&&!['segna','fatto','completa','rimanda','rinvia','azione'].includes(w));
 const scored=acts.map(a=>[words.filter(w=>norm(a.title+' '+a.area).includes(w)).length,a]).sort((x,y)=>y[0]-x[0]);
 if(!scored.length||!scored[0][0])return false;
 const a=scored[0][1],snooze=/rimanda|rinvia/.test(q);
 setPending((snooze?'Rimandare a domani: ':'Segnare fatto: ')+a.title,async()=>{
  if(snooze){localStorage.setItem('orbita_snooze_'+a.key,new Date(Date.now()+864e5).toISOString());return 'Rimandato a domani: '+a.title}
  await window.orbitaToggle(a.key,true);if(window.renderClassifica)renderClassifica(d);return 'Segnato fatto: '+a.title;
 });
 return true;
}
async function handle(raw){
 const text=String(raw||'').trim();if(!text)return;
 addMsg('user',text);const q=norm(text);
 if(/^(conferma|confermo|si conferma|vai|ok conferma)$/.test(q)){await confirmPending();return}
 if(/^(annulla|stop|no annulla)$/.test(q)){pending=null;document.getElementById('ovPending').classList.add('hide');say('Annullato.');return}
 if(/aiuto|cosa puoi fare|comandi/.test(q)){say('Posso: riassumere la sezione, dire la priorità, aprire Drone/Classifica/Canali/Audit/Report/Fonti, aprire una persona o un canale, aggiornare YouTube/LinkedIn, segnare un’azione fatta o rimandarla, modificare stato/scadenze/importi/probabilità/prossimo passo/note di una persona. Ogni modifica chiede conferma. Esempi: “Apri Fonti”, “Segna Francesco Pilia pagamento dichiarato, resto 1000 euro entro domani”, “Qual è la priorità?”');return}
 if(/fonti|collegament|collegato|software|dati collegati/.test(q)){
  const one=SOURCES.find(s=>q.includes(norm(s.name.split('/')[0].trim()))||q.includes(norm(s.name.split(' ')[0])));
  say(one?sourcesText(one.name):sourcesText());if(/apri|mostra|vai/.test(q))go('fonti');return;
 }
 if(/priorita|punto debole|cosa faccio|riassunto|situazione/.test(q)){say(summary());return}
 const secMap=[['drone','drone'],['classifica','classifica'],['canali','canali'],['audit','audit'],['report','report'],['fonti','fonti']];
 if(/apri|vai|mostra|passa/.test(q)){
  const hits=findPeople(text);
  if(hits.length===1&&window.orbitaDetail){const p=hits[0];go('classifica');orbitaDetail(data(),{area:p.area||'Rinnovi',title:p.name,person:p});say('Aperta scheda '+p.name+'.');return}
  for(const [word,sec] of secMap)if(q.includes(word)){go(sec);say('Sezione '+SECTIONS[sec]+' aperta. '+summary());return}
  const ch=['youtube','linkedin','instagram','facebook','tiktok'].find(x=>q.includes(x));
  if(ch&&window.orbitaDetail){go('canali');orbitaDetail(data(),{area:'Contenuti e social',channel:ch,title:ch+': piano concreto dal canale'});say('Aperto canale '+ch+'.');return}
 }
 if(/aggiorna.*youtube|youtube.*aggiorna/.test(q)){go('canali');setTimeout(()=>{const b=document.getElementById('ytRefresh');if(b)b.click();else if(window.orbitaAutoChannels)orbitaAutoChannels(data())},80);say('Aggiornamento YouTube avviato in Canali.');return}
 if(/aggiorna.*linkedin|linkedin.*aggiorna/.test(q)){go('canali');setTimeout(()=>{const b=document.getElementById('liRefresh');if(b)b.click();else if(window.orbitaAutoChannels)orbitaAutoChannels(data())},80);say('Aggiornamento LinkedIn avviato in Canali, nei limiti API attuali.');return}
 if(personCommand(text))return;
 if(actionCommand(text))return;
 if(/nota|ricorda|aggiungi/.test(q)){
  const note=text.replace(/^(aggiungi|nota|ricorda)\s*[:\-]?\s*/i,'');
  setPending('Salvare nota in sezione '+sectionLabel()+': “'+note+'”',async()=>{
   const arr=JSON.parse(localStorage.getItem('orbita_voice_notes')||'[]');arr.push({note,section:section(),at:new Date().toISOString()});localStorage.setItem('orbita_voice_notes',JSON.stringify(arr));
   let db=false;try{db=await window.orbitaRpc('orbita_ingest_sync_event',{p_key:window.orbitaKey(),p_event_key:'voice-'+Date.now(),p_kind:'nota-voce',p_person_key:null,p_name:null,p_contact_id:null,p_fields:{},p_payload:{note,section:section()}})}catch(e){}
   return db?'Nota salvata in Orbita.':'Nota salvata su questo dispositivo; sync DB non confermato.';
  });return;
 }
 say('Non ho un’azione sicura per questa frase in '+sectionLabel()+'. Non invento e non invio nulla. Prova: “Qual è la priorità?”, “Apri Fonti”, “Segna [nome] rinnovato”, oppure “Aiuto”.');
}
function renderRegistry(){
 const host=document.querySelector('[data-p="fonti"]');if(!host||document.getElementById('ovSources'))return;
 const card=document.createElement('div');card.className='card';card.id='ovSources';card.style.marginTop='16px';
 const counts={collegato:0,limitato:0,mancante:0};SOURCES.forEach(s=>counts[s.state]++);
 card.innerHTML='<h2>Registro collegamenti reale</h2><p class="muted">Collegati in Orbita: '+counts.collegato+' · limitati/indiretti: '+counts.limitato+' · mancanti: '+counts.mancante+'. “Limitato” significa collegato a Muse o parziale, non ancora feed diretto completo in Orbita.</p>'+
 SOURCES.map(s=>'<div class="src"><div><b>'+E(s.name)+'</b><div class="note" style="margin:0">'+E(s.note)+'<br><b>Prossimo passo:</b> '+E(s.next)+'</div></div><span class="pill '+(s.state==='collegato'?'ok':s.state==='mancante'?'no':'')+'">'+E(s.state)+'</span></div>').join('');
 host.appendChild(card);
}
function syncHead(){const h=document.getElementById('ovSection');if(h)h.textContent='Sezione: '+sectionLabel();renderRegistry()}
function toggleListen(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition,btn=document.getElementById('ovMic'),st=document.getElementById('ovStatus');
 if(!SR){st.textContent='Microfono vocale non supportato da questo browser: usa dettatura tastiera o scrivi qui sotto.';document.getElementById('ovInput').focus();return}
 if(listening&&rec){rec.stop();return}
 rec=new SR();rec.lang='it-IT';rec.interimResults=true;rec.continuous=false;
 rec.onstart=()=>{listening=true;btn.textContent='■ Ferma';btn.classList.add('on');st.textContent='Ascolto in '+sectionLabel()+'… parla ora.'};
 rec.onresult=e=>{let final='',interim='';for(const r of e.results){if(r.isFinal)final+=r[0].transcript;else interim+=r[0].transcript}document.getElementById('ovInput').value=final||interim;if(final)handle(final)};
 rec.onerror=e=>{st.textContent='Microfono: '+(e.error==='not-allowed'?'permesso negato, abilitalo per Orbita.':e.error)+'. Puoi scrivere o dettare con tastiera.'};
 rec.onend=()=>{listening=false;btn.textContent='🎙 Parla';btn.classList.remove('on');if(st.textContent.startsWith('Ascolto'))st.textContent='Pronto in '+sectionLabel()+'.'};
 try{rec.start()}catch(e){st.textContent='Microfono non avviato: '+e.message}
}
function mount(){
 if(document.getElementById('ovFab'))return;
 const style=document.createElement('style');style.textContent=`
 #ovFab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:90;border:0;border-radius:999px;background:#0B0D12;color:#fff;padding:14px 18px;font:700 15px inherit;box-shadow:0 10px 30px rgba(11,13,18,.28);cursor:pointer}
 #ovPanel{position:fixed;right:16px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:91;width:min(430px,calc(100vw - 24px));max-height:min(720px,calc(100dvh - 100px));background:#fff;border:1px solid #DCE6F3;border-radius:20px;box-shadow:0 18px 50px rgba(11,13,18,.24);display:none;flex-direction:column;overflow:hidden}
 #ovPanel.on{display:flex}.ovHead{background:#0B0D12;color:#fff;padding:14px 16px}.ovHead b{display:block;font-size:17px}.ovHead small{color:#B9D2F2}
 #ovMsgs{padding:12px;overflow:auto;display:grid;gap:8px;background:#F5F9FE;min-height:180px}.ovMsg{background:#fff;border:1px solid #DCE6F3;border-radius:14px;padding:9px 11px;white-space:pre-wrap;font-size:14px}.ovMsg.user{background:#E7F1FD;margin-left:34px}.ovMsg.agent{margin-right:22px}.ovMsg small{display:block;color:#5B6472;font-size:11px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}
 #ovPending{margin:10px 12px 0;background:#FFF4E5;border:1px solid #F2C078;border-radius:14px;padding:11px}#ovPending span{display:block;margin:4px 0 9px}.ovGhost{background:#fff!important;color:#1572E8!important;border:1px solid #1572E8!important}
 .ovBar{padding:10px 12px 12px;border-top:1px solid #DCE6F3}.ovRow{display:flex;gap:8px}.ovRow input{flex:1;min-width:0;padding:11px;border:1px solid #DCE6F3;border-radius:12px;font:inherit}
 #ovMic.on{background:#D93636}.ovTools{display:flex;gap:8px;align-items:center;margin-top:8px}.ovTools button{border:1px solid #DCE6F3;background:#fff;border-radius:999px;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer}#ovStatus{font-size:12.5px;color:#5B6472}
 @media(max-width:640px){#ovPanel{right:12px;left:12px;width:auto}#ovFab{right:12px}}`;
 document.head.appendChild(style);
 const fab=document.createElement('button');fab.id='ovFab';fab.type='button';fab.textContent='🎙 Agente Orbita';document.body.appendChild(fab);
 const panel=document.createElement('section');panel.id='ovPanel';panel.setAttribute('aria-label','Agente vocale Orbita');
 panel.innerHTML=`<div class="ovHead"><b>Agente Orbita</b><small id="ovSection">Sezione: Drone</small><small style="display:block">Voce o testo · modifiche solo con conferma · nessun invio automatico</small></div>
 <div id="ovMsgs"></div><div id="ovPending" class="hide"></div>
 <div class="ovBar"><div class="ovRow"><button class="p sm" id="ovMic" type="button">🎙 Parla</button><input id="ovInput" placeholder="Oppure scrivi / detta qui…" autocomplete="off"><button class="p sm" id="ovSend" type="button">Invia</button></div>
 <div class="ovTools"><button id="ovTts" type="button"></button><button id="ovHelp" type="button">Comandi</button><span id="ovStatus">Pronto.</span></div></div>`;
 document.body.appendChild(panel);
 const tts=document.getElementById('ovTts');const paintTts=()=>tts.textContent=speaking?'🔊 Voce attiva':'🔇 Voce spenta';paintTts();
 tts.onclick=()=>{speaking=!speaking;localStorage.setItem('orbita_voice_tts',speaking?'1':'0');if(!speaking&&'speechSynthesis'in window)speechSynthesis.cancel();paintTts()};
 fab.onclick=()=>{panel.classList.toggle('on');syncHead();if(panel.classList.contains('on')&&!document.getElementById('ovMsgs').children.length)say('Sono l’agente interno di Orbita. Sei in '+sectionLabel()+'. Tocca Parla e dimmi cosa controllare o modificare. Ogni modifica richiede conferma.',false)};
 document.getElementById('ovMic').onclick=toggleListen;
 document.getElementById('ovHelp').onclick=()=>handle('aiuto');
 const send=()=>{const i=document.getElementById('ovInput');const v=i.value;i.value='';handle(v)};
 document.getElementById('ovSend').onclick=send;
 document.getElementById('ovInput').addEventListener('keydown',e=>{if(e.key==='Enter')send()});
 document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',()=>setTimeout(syncHead,0)));
 new MutationObserver(()=>{syncHead()}).observe(document.getElementById('dash')||document.body,{attributes:true,subtree:true,attributeFilter:['class']});
 syncHead();
}
window.orbitaVoice={handle,sources:SOURCES,summary,section:sectionLabel};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
