// Orbita: drill-down concreto da ogni elemento azionabile.
// Dati nominativi solo se già presenti nel payload autenticato (audit.notes.people/drilldowns):
// mai inventati. Se mancano, il pannello mostra conteggi, blocker e azione per ottenerli.
(function(){
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=n=>n==null||isNaN(n)?'—':String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const EU=n=>n==null||isNaN(n)?'dato mancante':'€ '+N(Math.abs(n));
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const areaKey=a=>{a=norm(a);return /rinnov/.test(a)?'rinnovi':/incass|rate|pagament/.test(a)?'incassi':/contenut|social|youtube|linkedin|instagram|tiktok/.test(a)?'contenuti':/acquisiz|lead|briefing/.test(a)?'acquisizione':/setting|appuntament/.test(a)?'setting':/vendita|call/.test(a)?'vendita':/dati|controllo|crm/.test(a)?'dati':a;};
const PLAN={
 rinnovi:{owner:'Davide',mode:'Call 20 minuti, messaggio solo per fissarla',steps:['Ordina per giorni alla scadenza: entro 15 giorni oggi, entro 60 questa settimana.','Prima della call prepara risultati misurati, Roadmap e fase successiva a 6 mesi.','In call: risultati, cosa è cambiato, previsione successiva, costo di fermarsi, proposta e silenzio.','Se esita: chiedi cosa deve vedere per dire sì; fissa richiamo datato, niente sconto immediato.','Registra esito, prossima data e importo nel CRM lo stesso giorno.']},
 incassi:{owner:'Davide / amministrazione',mode:'Messaggio cortese, poi call se non risponde in 48 ore',steps:['Verifica importo, data e se il pagamento è già arrivato.','Invia promemoria con data/importo e richiesta ricevuta se già pagato.','Senza risposta in 48 ore: secondo messaggio breve e proposta call amministrativa.','Aggiorna CRM con importo, esito e prossima scadenza.']},
 contenuti:{owner:'Davide / Apollo Contenuti',mode:'Dal prossimo contenuto',steps:['Usa formato e titolo dei contenuti migliori del canale, non argomenti generici.','Una CTA sola verso il passo successivo reale.','Misura a 7 giorni visualizzazioni mediane e contatti generati, non solo like.']},
 acquisizione:{owner:'Elena/Chiara + Davide',mode:'Messaggio personale, poi Analisi di Selezione',steps:['Parti da chi ha già chiesto materiale o interagito, in ordine di calore.','Messaggio breve con dettaglio concreto e una domanda.','Motivazione alta: proponi slot reali; registra esito e follow-up nel CRM.']},
 setting:{owner:'Setter / Elena',mode:'Slot fissi settimanali',steps:['Blocca slot reali in calendario e proteggili.','Ogni lead caldo riceve proposta entro 24 ore.','Controlla ogni venerdì outbound, discovery e Analisi fatte.']},
 vendita:{owner:'Davide',mode:'Call di vendita',steps:['Prima della call leggi storia, tentativi e trigger.','Diagnosi, costo di restare fermo, piano e proposta con passo immediato.','Obiezione: appuntamento datato di rientro, mai chiusura vaga.']},
 dati:{owner:'Davide / team',mode:'Controllo venerdì, 10 minuti',steps:['Segna vendite vinte con importo.','Compila importi e scadenze rate.','Aggiorna tracker setting e titoli calendario.','Verifica che il report successivo cambi davvero.']}
};
function peopleFor(d,key){ if(window.orbitaApplyOverrides) window.orbitaApplyOverrides(d);
 const n=d.audit?.notes||{};
 const pools=[n.people,n.drilldowns,n.clients,n.renewals,n.payments,n.leads].filter(Boolean);
 let out=[];
 for(const p of pools){ if(Array.isArray(p)) out.push(...p); else if(typeof p==='object') out.push(...(p[key]||[])); }
 return out.filter(x=>!x.area||areaKey(x.area)===key||areaKey(x.kind||x.type)===key)
  .sort((a,b)=>(a.days_left??a.days??999)-(b.days_left??b.days??999)||(b.urgency||0)-(a.urgency||0));
}
function probability(p){
 if(p.probability!=null) return {v:p.probability,conf:p.confidence||'dichiarata',signals:p.signals||[]};
 const s=p.signals||[]; if(!s.length) return null;
 let v=35; const used=[];
 for(const x of s){const t=norm(typeof x==='string'?x:x.label||x.name); const w=typeof x==='object'&&x.weight!=null?x.weight:/risultat|aderenz|progress|risponde|call fissata|pagat/.test(t)?15:/ritardo|assente|silenz|insoddisf|problema/.test(t)?-15:5; v+=w; used.push((w>=0?'+':'')+w+' '+t);}
 return {v:Math.max(5,Math.min(95,v)),conf:s.length>=4?'media':s.length>=2?'bassa':'molto bassa',signals:used};
}
function personRow(p,i){
 const pr=probability(p), days=p.days_left??p.days;
 return `<button class="odPerson" type="button" data-person="${i}"><span><b>${E(p.name||'Cliente senza nome nel dato')}</b><small>${E(p.status||p.stage||p.due_label||'fase mancante')}${p.override?' · modificato':''}${p.end_date||p.due_date?' · scade '+E(p.end_date||p.due_date):p.due_label&&p.due_label!==p.stage?' · '+E(p.due_label):''}${days!=null?' · entro '+days+' giorni':''}${p.amount!=null||p.value!=null?' · '+EU(p.amount??p.value):' · importo mancante'}</small></span><span class="odUrg">${p.urgency!=null?'urgenza '+p.urgency:days!=null&&days<=15?'oggi':days!=null&&days<=60?'questa settimana':'da pianificare'}${pr?'<br>prob. stimata '+pr.v+'%':''}</span></button>`;
}
function detailHTML(d,ctx){
 const a=d.audit||{}, notes=a.notes||{}, ranking=notes.ranking||[], tools=notes.tools||{};
 const area=ctx.area||ctx.title||a.weak_point?.area||'';
 const key=areaKey(area);
 const rank=ranking.find(x=>areaKey(x.area)===key)||ranking[ctx.rank]||null;
 const acts=(a.actions||[]).filter(x=>areaKey(x.area)===key);
 const act=ctx.actionKey?(a.actions||[]).find(x=>x.key===ctx.actionKey):acts[0];
 const others=(notes.others||[]).filter(x=>areaKey(x.area)===key);
 const plan=PLAN[key]||{owner:'Davide',mode:'Azione diretta',steps:['Apri il dato sorgente e verifica chi è coinvolto.','Definisci prossimo passo, data e responsabile.','Registra esito e aggiorna il CRM.']};
 const people=peopleFor(d,key);
 const urgency=rank?.urgency??ctx.urgency;
 const when=rank?.when||ctx.when||(urgency>=85?'oggi':urgency>=65?'entro 7 giorni':'da pianificare');
 const value=rank?.eur_month??ctx.eur_month;
 const title=ctx.title||rank?.title||act?.title||area;
 const why=ctx.why||rank?.bottleneck||act?.how||others[0]?.text||'';
 const toolKeys=[...(rank?.tools||[]),...(ctx.tools||[])].filter((v,i,arr)=>arr.indexOf(v)===i&&tools[v]);
 let who='';
 if(ctx.person){
   const p=ctx.person, pr=probability(p), days=p.days_left??p.days;
   who=`<div class="odGrid">
     <div><small>Chi</small><b>${E(p.name||'Nome mancante')}</b></div>
     <div><small>Scadenza</small><b>${E(p.end_date||p.due_date||p.due_label||'data esatta mancante in SQUAD')}${days!=null?' · entro '+days+' giorni':''}</b>${p.stage_since?'<span>in questa fase dal '+E(p.stage_since)+'</span>':''}</div>
     <div><small>Fase SQUAD</small><b>${E(p.stage||'fase mancante')}</b>${p.stages?.length>1?'<span>anche: '+p.stages.filter(s=>s!==p.stage).map(E).join(', ')+'</span>':''}</div>
     <div><small>Percorso / pagato / rate</small><b>${E(p.plan||p.path||'percorso mancante')} · ${p.paid!=null?EU(p.paid)+' pagati':'pagato mancante'} · ${E(p.installments||p.rate||'rate mancanti')}</b></div>
     <div><small>Prossimo passo</small><b>${E(p.next_step||'da definire')}</b>${p.last_contact?'<span>ultimo aggiornamento scheda '+E(p.last_contact)+'</span>':''}${p.source?'<span>fonte: '+E(p.source)+'</span>':''}</div>
     <div><small>Valore</small><b>${p.amount!=null||p.value!=null?EU(p.amount??p.value):'importo mancante: recuperalo dal CRM prima della proposta'}</b></div>
     <div><small>Urgenza</small><b>${p.urgency!=null?p.urgency+'/100':days!=null&&days<=15?'alta: entro 15 giorni':days!=null&&days<=60?'media-alta: entro 60 giorni':'da data'}</b></div>
     <div><small>Probabilità stimata</small><b>${pr?pr.v+'% stimata · confidence '+E(pr.conf):'non stimabile: mancano segnali'}</b>${pr?.signals?.length?'<span>'+pr.signals.map(E).join('<br>')+'</span>':'<span>Segnali da raccogliere: risultati, aderenza, risposte, pagamenti, obiezioni.</span>'}</div>
   </div>
   ${(p.links||p.link)?`<p>${(Array.isArray(p.links)?p.links:[{label:'Apri scheda/CRM',url:p.link}]).filter(l=>/^https?:/.test(l.url||'')).map(l=>`<a href="${E(l.url)}" target="_blank" rel="noopener">${E(l.label||'Apri link')}</a>`).join(' · ')}</p>`:''}${window.orbitaEditHTML?window.orbitaEditHTML(p):''}`;
 } else if(people.length){
   who=`<h4>Chi, in ordine di priorità (${people.length})</h4><div class="odPeople">${people.map(personRow).join('')}</div>`;
 } else if(key==='rinnovi'){
   who=`<div class="odWarn"><b>Nominativi non ancora dentro Orbita.</b> Il drone ha i conteggi dalle scadenze, ma l'elenco clienti con data fine, importo e segnali non è nel payload autenticato. Non invento nomi o probabilità.</div>
   <div class="odGrid"><div><small>Entro 15 giorni</small><b>azione oggi</b><span>Call di rinnovo immediata</span></div>
   <div><small>Entro 2 mesi</small><b>questa settimana</b><span>Messaggio per fissare call a 60 giorni</span></div>
   <div><small>Entro 90 giorni</small><b>pipeline completa</b><span>Ordina per data fine crescente</span></div></div>
   <p><b>Per sbloccare l'elenco nominativo:</b> esporta/importa da SQUAD Pipeline Pagamenti e contratti: nome, data fine, percorso, pagato, rate residue, ultimo contatto, risultati/aderenza. Appena questi campi sono in <code>audit.notes.people</code>, qui compaiono persone cliccabili con probabilità stimata dai segnali.</p>`;
 } else {
   who=`<div class="odWarn">Elenco nominativo non presente nel payload Orbita per questo fronte. Qui sotto hai priorità, valore, modalità e prossimo passo; per i nomi serve importare la lista sorgente nel prossimo giro drone.</div>`;
 }
 const channel=ctx.channel?(d.channels||{})[ctx.channel]:null;
 const channelHTML=channel?`<div class="odGrid"><div><small>Canale</small><b>${E(ctx.channel)} · ${E(channel.handle||'')}</b></div><div><small>Stato</small><b>${channel.data?.status==='riferimento_limitato'?'collegato, lettura limitata':E(channel.source||'collegato')}</b></div><div><small>Aggiornato</small><b>${channel.fetched_at?new Date(channel.fetched_at).toLocaleString('it-IT'):'—'}</b></div><div><small>Dati letti</small><b>${channel.data?.count!=null?channel.data.count+' contenuti':channel.data?.followers!=null?N(channel.data.followers)+' follower':'profilo'}</b></div></div>`:'';
 return `<div class="odHead"><button class="odBack" type="button">← Indietro</button><span class="pill">${E(area||'Orbita')}</span>${urgency!=null?`<span class="pill ${urgency>=75?'no':'ok'}">priorità drone ${urgency}/100</span>`:''}</div>
 <h3>${E(title)}</h3>${why?`<p>${E(why)}</p>`:''}
 <div class="odGrid">
  <div><small>Quando</small><b>${E(when)}</b></div>
  <div><small>Valore in gioco</small><b>${value!=null?EU(value)+'/mese stimati':E(act?.value||ctx.value||'non misurato')}</b><span>${E(rank?.eur_month!=null?'Fonte: analisi drone/audit, ipotesi nel metodo.':'Fonte: audit Orbita; importo da misurare nella sorgente.')}</span></div>
  <div><small>Modalità consigliata</small><b>${E(ctx.mode||plan.mode)}</b></div>
  <div><small>Responsabile</small><b>${E(ctx.owner||plan.owner)}</b></div>
 </div>
 ${channelHTML}${who}
 <h4>Come gestirlo, passo passo</h4><ol>${plan.steps.map(s=>`<li>${E(s)}</li>`).join('')}</ol>
 ${act?`<div class="odNext"><small>Prossimo passo immediato</small><b>${E(act.title)}</b><span>${E(act.how||'')}</span>
 <div class="odBtns"><button class="p sm" type="button" data-od-done="${E(act.key)}">${d.done?.[act.key]?'Segna da rifare':'Segna fatto'}</button>
 <button class="p sm odGhost" type="button" data-od-snooze="${E(act.key)}">Rimanda a domani</button></div></div>`:''}
 ${others.length?`<h4>Altri segnali del drone</h4>${others.map(o=>`<p><b>${E(o.title)}</b> — ${E(o.text)}</p>`).join('')}`:''}
 ${toolKeys.length?`<h4>Script e strumenti pronti</h4>${toolKeys.map(k=>`<details class="tool" open><summary>${E(tools[k].title)}</summary><pre>${E(tools[k].body)}</pre><button class="p sm" type="button" data-od-copy="${E(k)}">Copia</button></details>`).join('')}`:''}
 <p class="note">Fonte audit: ${E(notes.method||'analisi drone Orbita')}${a.created_at?' · scansione '+new Date(a.created_at).toLocaleString('it-IT'):''}</p>`;
}
let stack=[];
window.orbitaDetail=function(d,ctx){
 let host=document.getElementById('odHost');
 if(!host){host=document.createElement('div');host.id='odHost';document.body.appendChild(host);}
 stack.push(ctx); render(d,host,ctx);
 host.classList.add('on'); document.body.style.overflow='hidden';
};
function render(d,host,ctx){
 host.innerHTML=`<div class="odSheet" role="dialog" aria-modal="true">${detailHTML(d,ctx)}</div>`;
 host.querySelector('.odBack').onclick=()=>{stack.pop(); const prev=stack[stack.length-1]; if(prev) render(d,host,prev); else {host.classList.remove('on');document.body.style.overflow='';}};
 host.onclick=e=>{if(e.target===host){stack=[];host.classList.remove('on');document.body.style.overflow='';}};
 const people=peopleFor(d,areaKey(ctx.area||ctx.title||''));
 host.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>window.orbitaDetail(d,{...ctx,person:people[+b.dataset.person],title:people[+b.dataset.person]?.name||ctx.title}));
 if(window.orbitaWireEdit) window.orbitaWireEdit(d,host,ctx,render);
 host.querySelectorAll('[data-od-copy]').forEach(b=>b.onclick=async()=>{const t=d.audit?.notes?.tools?.[b.dataset.odCopy]?.body||''; try{await navigator.clipboard.writeText(t);}catch(e){} b.textContent='Copiato';});
 host.querySelectorAll('[data-od-done]').forEach(b=>b.onclick=async()=>{const k=b.dataset.odDone, v=!d.done?.[k]; d.done=d.done||{}; d.done[k]=v; if(window.orbitaToggle) await orbitaToggle(k,v); render(d,host,ctx); if(window.renderClassifica)renderClassifica(d);});
 host.querySelectorAll('[data-od-snooze]').forEach(b=>b.onclick=()=>{localStorage.setItem('orbita_snooze_'+b.dataset.odSnooze,new Date(Date.now()+864e5).toISOString()); b.textContent='Rimandato a domani';});
}
window.orbitaWireDetails=function(d){
 document.querySelectorAll('[data-od]').forEach(el=>{
  if(el.dataset.odWired)return; el.dataset.odWired='1'; el.classList.add('odClick'); el.setAttribute('tabindex','0'); el.setAttribute('role','button');
  const open=e=>{e.stopPropagation();if(e.target.closest('input,button,a,label,details')&&!e.target.closest('[data-od-open]'))return; try{window.orbitaDetail(d,JSON.parse(el.dataset.od));}catch(err){}};
  el.addEventListener('click',open); el.addEventListener('keydown',e=>{if(e.key==='Enter')open(e);});
 });
};
})();
