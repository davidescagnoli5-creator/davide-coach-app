// «Salta esercizio» (Mirko 28/12): dopo il salto la guida va avanti e non riporta indietro, il coach vede cosa è stato saltato.
const {serve,page,PRO}=require('./mock');const {chromium}=require('playwright');const path=require('path');
const OUT=process.argv[2]||path.join(__dirname,'out');require('fs').mkdirSync(OUT,{recursive:true});
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
const CL='00000000-0000-4000-8000-000000000100',now=new Date().toISOString();
const EXS=['Pistol squat','Trazioni','Hollow hold'].map((name,i)=>({id:i+1,name,cat:'Gambe',notes:''}));
const extra=()=>({exercises:EXS,workouts:[{id:50,client_id:CL,pro_id:PRO,name:'A · Gambe',note:'',pos:0,weeks:1,start_date:null,archived:false,created_at:now,updated_at:now,cycle:null,items:EXS.map(e=>({ex:e.id,sets:2,reps:'8',rest:0,load:''}))}],exercise_notes:[],messages:[],workout_logs:[]});
(async()=>{const srv=await serve(8900+Math.floor(Math.random()*80)),origin=`http://localhost:${srv.address().port}`,b=await chromium.launch();
for(const [w,h,tag] of [[390,844,'tel'],[1280,900,'pc']]){const p=await page(b,{role:'client',w,h,mobile:tag==='tel',extra});const errs=[],sent=[];p.on('pageerror',e=>errs.push(e.message));
p.on('request',r=>{if(/workout_logs/.test(r.url())&&/POST|PATCH/.test(r.method()))sent.push(r.postData()||'')});
p.setDefaultTimeout(6000);const ex=k=>p.locator(`.tr-ex[data-k="${k}"]`),wait=ms=>p.waitForTimeout(ms);
await p.goto(origin+'/#allenamento');await wait(2200);const card=p.locator('[data-w="50"]').first();if(await card.count())await card.click();else await p.locator('[data-ow="50"]').first().click();await wait(700);
await p.locator('[data-sess-start]').click();await wait(1200);
ok(await ex(0).locator('[data-skip="0"]').isVisible(),tag+' tasto «Salta esercizio» sulla scheda aperta');
await ex(0).locator('[data-skip="0"]').scrollIntoViewIfNeeded();await p.screenshot({path:`${OUT}/salta-tasto-${tag}.png`});
await ex(0).locator('[data-skip="0"]').click();await wait(900);
ok(await ex(1).isVisible(),tag+' dopo il salto si apre l\'esercizio successivo');
ok(await p.locator('[data-guided-bar]').innerText().then(x=>/0\/4/.test(x)),tag+' le serie saltate escono dal conto');
for(let i=0;i<2;i++){await ex(1).locator('[data-done]').nth(i).click();await wait(1000)}
ok(await ex(2).isVisible(),tag+' finito il secondo si va al terzo, non a quello saltato');
await ex(2).locator('[data-go="-1"]').click();await wait(600);
ok(/Saltato/.test(await p.locator('.tr-tile.sk').first().innerText().catch(()=>'')),tag+' nell\'elenco si legge «Saltato»');
await p.screenshot({path:`${OUT}/salta-elenco-${tag}.png`});
await p.locator('.tr-tile[data-ek="0"]').first().evaluate(e=>e.click());await wait(600);
ok(await ex(0).locator('[data-unskip="0"]').isVisible(),tag+' l\'esercizio saltato si può riprendere');
await ex(0).locator('[data-unskip="0"]').click();await wait(600);ok(await ex(0).locator('[data-skip="0"]').isVisible(),tag+' ripreso, il tasto torna');
await ex(0).locator('[data-skip="0"]').click();await wait(900);
ok(!(await ex(0).isVisible().catch(()=>false)),tag+' saltato di nuovo, si va avanti');
if(!(await ex(2).isVisible().catch(()=>false))){await p.locator('.tr-tile[data-ek="2"]').first().evaluate(e=>e.click());await wait(600)}
for(let i=0;i<2;i++){await ex(2).locator('[data-done]').nth(i).click();await wait(1000)}
ok(await p.locator('#trReport').isVisible().catch(()=>false),tag+' finiti gli altri si arriva al report');
ok(/altato/.test(await p.locator('#trReport').innerText().catch(()=>'')),tag+' il report riporta il salto');
await p.reload();await wait(2200);
await p.locator('#trEnd').scrollIntoViewIfNeeded().catch(()=>{});
if(!(await p.locator('#trEnd').isVisible().catch(()=>false))){const c=p.locator('[data-w="50"],[data-ow="50"]').first();await c.click().catch(()=>{});await wait(700)}
if(await p.locator('#trAll').isVisible().catch(()=>false)){await p.locator('#trAll').click();await wait(600)}
ok(await p.locator('.tr-tile.sk').count().then(n=>n===1),tag+' il salto resta dopo la riapertura');
await p.locator('#trEnd').click();await wait(900);
const send=p.locator('#trSend');if(await send.isVisible().catch(()=>false)){await send.click();await wait(1200)}
const all=sent.join('\n');ok(/"skipped":true/.test(all),tag+' il registro inviato al coach segna l\'esercizio saltato');ok(/Saltati?: Pistol squat/.test(all),tag+' la nota del registro lo dice a parole');
ok((all.match(/"skipped":true/g)||[]).length===sent.filter(x=>/skipped/.test(x)).length,tag+' segnato solo quello saltato');
await p.screenshot({path:`${OUT}/salta-report-${tag}.png`});
ok(!errs.filter(e=>!/postgres_changes/.test(e)).length,tag+' nessun errore JS '+errs.slice(0,2).join(' | '));await p.close()}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
