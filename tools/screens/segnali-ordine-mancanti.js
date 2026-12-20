// Davide 19/12: Scadenze programmi ordinate per sedute mancanti (0 in alto), non per data. Colori invariati.
const {serve,page,PRO}=require('./mock');const {chromium}=require('playwright');
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
const CL=n=>'00000000-0000-4000-8000-0000000001'+String(n).padStart(2,'0');
const iso=d=>new Date(Date.now()+d*864e5).toISOString(),day=d=>iso(d).slice(0,10);
const W=(id,c,name,weeks,start)=>({id,client_id:CL(c),pro_id:PRO,name,weeks,start_date:day(start),archived:false,items:[],pos:0});
const L=(id,c,w,d)=>({id,client_id:CL(c),pro_id:PRO,workout_id:w,name:'x',done_at:iso(d),seen_at:null,data:[]});
// cliente 0: finisce tra 21 giorni ma ha fatto tutto (mancano 0); cliente 1: finisce tra 7 giorni, mancano 6; cliente 2: finisce oggi, mancano 2.
const extra=()=>()=>({workouts:[W(70,0,'Finito · A',4,-7),W(71,1,'Indietro · A',6,-35),W(72,2,'Quasi · A',4,-14),W(73,3,'Scaduto · A',2,-30),W(74,4,'Futuro · A',4,7)],
 workout_logs:[L(200,0,70,-1),L(201,0,70,-2),L(202,0,70,-3),L(203,0,70,-4),L(204,2,72,-1),L(205,2,72,-2)]});
(async()=>{const srv=await serve(8990+Math.floor(Math.random()*40));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const [w,h,n] of [[390,844,'telefono'],[1440,900,'computer']]){
 const p=await page(b,{role:'pro',w,h,extra:extra()});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(origin+'/#segnali');await p.waitForFunction(()=>{const a=[...document.querySelectorAll('#cp-segnali [data-prog-remain]')].map(e=>+e.dataset.progRemain);return a.length>=3&&a.includes(0)},null,{timeout:15000}).catch(()=>{});await p.waitForTimeout(400);
 const rem=await p.$$eval('#cp-segnali [data-prog-remain]',a=>a.map(e=>+e.dataset.progRemain));
 ok(JSON.stringify(rem)==='[0,2,6]',n+' ordine per mancanti '+JSON.stringify(rem));
 const cls=await p.$$eval('#cp-segnali [data-prog-remain]',a=>a.map(e=>e.className.replace('progRem ','')));
 ok(JSON.stringify(cls)==='["rosso","rosso","arancio"]',n+' colori invariati (sotto 5 rosso, 5-9 arancio) '+JSON.stringify(cls));
 const txt=await p.locator('#cp-segnali').innerText();ok(/Solo i programmi attuali/.test(txt),n+' solo programmi attuali, niente scaduti/futuri');
 const el=p.locator('#cp-segnali h2.sgCH',{hasText:'Scadenze programmi'});await el.scrollIntoViewIfNeeded().catch(()=>{});await p.waitForTimeout(200);
 await p.evaluate(()=>{const h=[...document.querySelectorAll('#cp-segnali h2.sgCH')].find(e=>/Scadenze programmi/.test(e.textContent));if(h)h.scrollIntoView({block:'start'})});await p.waitForTimeout(300);
 await p.screenshot({path:`${__dirname}/out/segnali-ordine-${n}.png`});
 ok(!errs.filter(e=>!/postgres_changes/.test(e)).length,n+' nessun errore JS '+errs.slice(0,2).join(' | '));await p.close();}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
