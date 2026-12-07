(async()=>{ if(window.__st&&!/^(done|crash)/.test(window.__st.phase)) return;
window.cpget = async p => {for(let t=0;t<3;t++){const r = await fetch('https://api.coachplus.app/api'+p,{headers:{Accept:'application/json',Authorization:$nuxt.$axios.defaults.headers.common.Authorization}}); if(r.status===429){await new Promise(z=>setTimeout(z,3000));continue;} let j=null; try{j=await r.json()}catch(e){} return r.ok&&j? (j.data!==undefined?j.data:j) : {__err:r.status};} return {__err:429}};
const idb=new Promise(r=>{const o=indexedDB.open('cpdump',1); o.onupgradeneeded=()=>o.result.createObjectStore('k'); o.onsuccess=()=>r(o.result)});
window.iput = async (k,v)=>{const db=await idb; return new Promise((r,j)=>{const t=db.transaction('k','readwrite'); t.objectStore('k').put(v,k); t.oncomplete=()=>r(1); t.onerror=j})};
window.iget = async k=>{const db=await idb; return new Promise(r=>{const q=db.transaction('k').objectStore('k').get(k); q.onsuccess=()=>r(q.result)})};
window.ikeys = async ()=>{const db=await idb; return new Promise(r=>{const q=db.transaction('k').objectStore('k').getAllKeys(); q.onsuccess=()=>r(q.result)})};
const st=window.__st={phase:'start',n:0,err:0}; const have=new Set(await ikeys());
const put=async(k,v)=>{ if(v&&v.__err){st.err++; if(v.__err!==404) return;} await iput(k,v); have.add(k); st.n++;};
const pages=async(path,key)=>{let all=[],p=1; while(p){const d=await cpget(path+'?page='+p); if(d.__err){st.err++;break;} all=all.concat(d[key]||[]); p=typeof d.nextPage==='number'?d.nextPage:null;} return all;};
try{
 st.phase='lists';
 const L=async(k,f)=>{ if(!have.has('L:'+k)) await put('L:'+k, await f()); return (await iget('L:'+k))||[]; };
 const clients=await L('clients',async()=>(await cpget('/clients?page=1')).clients||[]);
 const lib={programs:await L('programs',()=>pages('/programs','programs')), mealPlans:await L('mealPlans',async()=>(await cpget('/mealPlans?page=1')).mealPlans), supplements:await L('supplements',()=>pages('/supplements','supplements')), recipes:await L('recipes',()=>pages('/recipes','recipes')), workoutTemplates:await L('workoutTemplates',()=>pages('/workout-templates','workoutTemplates')), progressions:await L('progressions',()=>pages('/progressions','progressions')), surveys:await L('surveys',async()=>(await cpget('/surveys?page=1')).surveys)};
 st.phase='clients'; st.cdone=0;
 const eps=['detail','home/profile','goals','home/latest-metrics','home/metrics-tracked','home/progress-photos-history','surveys-overview','home/assigned-programs','home/completed-workouts','home/meal-plans','home/supplements','home/nutritional-advices','home/current-macro','subscriptions','purchases','anamnesis'];
 for(const c of clients){ if(String(c.id)==='164838'||have.has('C:'+c.id)){st.cdone++;continue;} const o={};
  for(const e of eps){o[e]=await cpget('/clients/'+c.id+'/'+e);}
  const mt=o['home/metrics-tracked']; const mts=(mt&&mt.metrics)||[];
  o.mh={}; for(const m of mts.slice(0,40)){ o.mh[m.id]=await cpget('/clients/'+c.id+'/home/metrics/'+m.id+'/history');}
  await put('C:'+c.id,o); st.cdone++; }
 st.phase='details'; st.d=0;
 const need=[];
 for(const p of lib.programs) need.push(['P:'+p.id,'/programs/'+p.id]);
 for(const m of lib.mealPlans.filter(x=>x.is_model)) need.push(['M:'+m.id,'/mealPlans/'+m.id]);
 for(const s of lib.supplements.filter(x=>x.is_model)) need.push(['S:'+s.id,'/supplements/'+s.id]);
 for(const g of lib.progressions) need.push(['G:'+g.id,'/progressions/'+g.id]);
 for(const k of (await ikeys()).filter(k=>String(k).startsWith('C:'))){const c=await iget(k), cid=k.slice(2);
  ((c['home/assigned-programs']||{}).programs||[]).forEach(p=>need.push(['P:'+p.id,'/programs/'+p.id]));
  ((c['home/meal-plans']||{}).mealPlans||[]).slice(0,1).forEach(m=>need.push(['M:'+m.id,'/mealPlans/'+m.id]));
  ((c['home/supplements']||{}).supplements||[]).slice(0,1).forEach(s=>need.push(['S:'+s.id,'/supplements/'+s.id]));
  (((c['surveys-overview']||{}).completed)||[]).forEach(a=>need.push(['A:'+cid+':'+a.id,'/clients/'+cid+'/survey-answers/'+a.id]));
 }
 st.need=need.length;
 for(const [k,p] of need){ if(have.has(k)){st.d++;continue;} await put(k, await cpget(p)); st.d++; }
 st.phase='done';
}catch(e){st.phase='crash:'+e.message}
})(); 'avviato'
