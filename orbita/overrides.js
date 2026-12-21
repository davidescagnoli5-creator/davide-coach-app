// Orbita: override locali/sync. Vincono sul collettore SQUAD, con audit nel DB.
(function(){
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS='orbita_people_overrides_v1';
function local(){try{return JSON.parse(localStorage.getItem(LS)||'[]')}catch(e){return[]}}
function saveLocal(a){localStorage.setItem(LS,JSON.stringify(a))}
function contactId(p){if(p.contact_id)return p.contact_id;for(const l of p.links||[]){const m=String(l.url||'').match(/\/contacts\/detail\/([^/?#]+)/);if(m)return m[1]}return null}
window.orbitaPersonKey=p=>p.person_key||`${p.area||''}|${contactId(p)||String(p.name||'').trim().toLowerCase()}`;
window.orbitaApplyOverrides=function(d){
 if(d.__overridesApplied)return d.__overridesApplied=true;
 const remote=Array.isArray(d.overrides)?d.overrides:[];
 const by=new Map();[...remote,...local()].forEach(o=>{if(o.person_key)by.set(o.person_key,o)});
 const people=d.audit?.notes?.people||[];
 people.forEach(p=>{p.person_key=window.orbitaPersonKey(p);const o=by.get(p.person_key);if(!o)return;const f=o.fields||o;
  ['status','end_date','due_date','amount','probability','notes','next_step','stage','plan','paid','installments','owner','mode'].forEach(k=>{if(k in f)p[k]=f[k]});
  if(f.status)p.stage=f.status;
  const dt=f.end_date||f.due_date;if(dt){p.due_label=dt;p.days_left=Math.round((new Date(dt+'T12:00:00')-new Date(new Date().toDateString()))/864e5)}else if('end_date' in f||'due_date' in f){p.due_label=null;p.days_left=null}
  p.override={source:o.source||'locale',updated_at:o.updated_at,actor:o.actor};p.source=(p.source||'SQUAD')+' + override '+(o.source||'locale');});
 return true;
};
const STATI=['','Attivo','In scadenza','Call di rinnovo fissata','Rinnovato','Perso','In pausa','Pagamento dichiarato','Pagamento confermato Davide','Rata in ritardo','Chiuso'];
window.orbitaEditHTML=function(p){
 const date=(p.end_date||p.due_date||'').slice(0,10);
 return `<details class="tool" open><summary>Modifica dato ${p.override?'<span class="odBadge">override '+(E(p.override.source))+'</span>':''}</summary>
 <form class="odForm" data-od-edit>
  <label>Stato<select name="status">${STATI.map(s=>`<option ${s===(p.status||'')?'selected':''} value="${E(s)}">${E(s||'— come SQUAD —')}</option>`).join('')}</select></label>
  <label>Data scadenza<span style="display:flex;gap:6px"><input type="date" name="end_date" value="${E(date)}" style="flex:1"><button class="p sm" type="button" data-od-clear-date>Svuota</button></span></label>
  <label>Importo €<input type="number" min="0" step="0.01" name="amount" value="${p.amount??''}"></label>
  <label>Probabilità %<input type="number" min="0" max="100" step="1" name="probability" value="${p.probability??''}"></label>
  <label>Percorso<input name="plan" value="${E(p.plan||p.path||'')}"></label>
  <label>Pagato €<input type="number" min="0" step="0.01" name="paid" value="${p.paid??''}"></label>
  <label>Rate / resto<input name="installments" value="${E(p.installments||p.rate||'')}"></label>
  <label>Responsabile<input name="owner" value="${E(p.owner||'')}"></label>
  <label class="wide">Prossimo passo<input name="next_step" value="${E(p.next_step||'')}"></label>
  <label class="wide">Note<textarea name="notes" rows="3">${E(p.notes||'')}</textarea></label>
  <div class="wide odBtns"><button class="p sm" type="submit">Salva modifica</button><span class="note" data-od-msg>Override locale: vince su SQUAD finché non lo cambi.</span></div>
 </form></details>`;
};
window.orbitaWireEdit=function(d,host,ctx,render){
 const form=host.querySelector('[data-od-edit]');if(!form||!ctx.person)return;
 const clearBtn=form.querySelector('[data-od-clear-date]');if(clearBtn)clearBtn.onclick=()=>{form.elements.end_date.value='';form.elements.end_date.focus()};
 form.onsubmit=async e=>{e.preventDefault();const p=ctx.person,fd=new FormData(form),fields={};
  for(const [k,v] of fd.entries()){if(k==='end_date'){fields.end_date=v||null;fields.due_date=v||null;continue}if(v==='')continue;fields[k]=['amount','paid','probability'].includes(k)?Number(v):String(v).trim()}
  const rec={person_key:window.orbitaPersonKey(p),area:p.area,name:p.name,contact_id:contactId(p),fields,source:'locale',actor:'Davide',updated_at:new Date().toISOString()};
  const msg=form.querySelector('[data-od-msg]');msg.textContent='Salvataggio…';
  let db=false;
  try{db=await window.orbitaRpc('orbita_save_people_override',{p_key:window.orbitaKey(),p_person_key:rec.person_key,p_area:rec.area,p_name:rec.name,p_contact_id:rec.contact_id,p_fields:fields,p_source:'locale',p_actor:'Davide'});}catch(err){db=false}
  const arr=local().filter(o=>o.person_key!==rec.person_key);arr.push(rec);saveLocal(arr);
  d.overrides=[...(d.overrides||[]).filter(o=>o.person_key!==rec.person_key),rec];d.__overridesApplied=false;
  Object.assign(p,fields);if(!fields.end_date){p.due_label=null;p.days_left=null}else{p.due_label=fields.end_date;p.days_left=Math.round((new Date(fields.end_date+'T12:00:00')-new Date(new Date().toDateString()))/864e5)}if(fields.status)p.stage=fields.status;p.override={source:'locale',updated_at:rec.updated_at};
  msg.textContent=db?'Salvato nel DB Orbita con audit.':'Salvato in questo dispositivo; DB override non ancora attivo (migrazione SQL da eseguire).';
  setTimeout(()=>render(d,host,ctx),700);
 };
};
})();
