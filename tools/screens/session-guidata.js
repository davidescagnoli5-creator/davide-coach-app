// Sessione guidata cliente (Mirko 18/12): Inizia, timer, correzione fissata, Avanti, Termina report Registrato.
const {serve,page,PRO}=require('./mock');const {chromium}=require('playwright');const fs=require('fs');
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
const CL='00000000-0000-4000-8000-000000000100';const VID=fs.readFileSync(require('path').join(__dirname,'fixtures/t.webm'));
const EXS=[1,2].map(i=>({id:i,name:i===1?'Planche Lean':'Hollow Hold',cat:'Core',video_url:`https://drive.google.com/file/d/DRV${i}aaaaaaaaaaaaaaaaaaaa/view`,notes:'Tecnica controllata.'}));
const extra=()=>()=>({exercises:EXS,workouts:[{id:50,client_id:CL,pro_id:PRO,name:'A · Core',note:'',pos:0,weeks:1,start_date:null,archived:false,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),cycle:null,items:EXS.map(e=>({ex:e.id,sets:2,reps:'8-10',rest:30,load:'',step:0,note:''}))}],
exercise_notes:[{id:9,client_id:CL,pro_id:PRO,exercise_id:1,sender:PRO,body:'Spingi il pavimento e blocca le scapole.',workout_id:50,created_at:new Date(Date.now()-864e5).toISOString(),read_at:null}],
messages:[],workout_logs:[{id:7,client_id:CL,pro_id:PRO,workout_id:50,name:'A · Core',done_at:new Date(Date.now()-864e5).toISOString(),data:[{ex:1,name:'Planche Lean',sets:[{load:10,reps:10,done:true},{load:10,reps:9,done:true}]}]}]});
(async()=>{const srv=await serve(8900+Math.floor(Math.random()*80));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const [w,h,tag] of [[390,844,'tel'],[1280,900,'pc']]){const p=await page(b,{role:'client',w,h,mobile:tag==='tel',extra:extra()});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.context().route(/\/v\/DRV/,r=>r.fulfill({status:200,contentType:'video/webm',body:VID}));await p.context().route(/drive\.google\.com\/thumbnail/,r=>r.fulfill({status:404,body:''}));
await p.goto(origin+'/#allenamento');await p.waitForTimeout(2200);const card=p.locator('[data-w="50"]').first();if(await card.count())await card.click();else await p.locator('[data-ow="50"]').first().click();await p.waitForTimeout(700);
await p.waitForTimeout(1500);ok(await p.locator('[data-note-badge="1"]').first().isVisible().catch(()=>false),tag+' badge note/allegati esterno esercizio');ok(await p.locator('[data-sess-start]').isVisible(),tag+' Inizia allenamento visibile');await p.locator('[data-sess-start]').click();await p.waitForTimeout(1600);
ok(await p.locator('[data-sess-timer]').isVisible()&&await p.locator('[data-correction="9"]').isVisible(),tag+' timer e Correzione Davide fissata');
ok((await p.locator('.tr-ex[data-k="0"]').innerText()).includes('Storico esercizio'),tag+' storico esercizio inline');
await p.locator('.tr-ex[data-k="0"] [data-done]').first().click();await p.waitForTimeout(900);
ok(await p.locator('[data-guided-bar]').innerText().then(x=>x.includes('1/4')),tag+' serie fatta e avanzamento 1/4');
await p.locator('[data-sess-next]').click();await p.waitForTimeout(900);ok(await p.locator('.tr-ex[data-k="0"]').isVisible(),tag+' Avanti resta su serie successiva');
ok(await p.locator('[data-sess-fold]').isVisible(),tag+' sessione riducibile');await p.locator('[data-sess-fold]').click();await p.waitForTimeout(400);ok((await p.locator('[data-guided-bar]').innerText()).includes('Espandi'),tag+' sessione ridotta non fissa');await p.locator('[data-sess-fold]').click();await p.waitForTimeout(400);
await p.locator('[data-sess-pause]').click();await p.waitForTimeout(400);ok((await p.locator('[data-guided-bar]').innerText()).includes('in pausa'),tag+' pausa visibile');await p.locator('[data-sess-pause]').click();await p.waitForTimeout(400);ok((await p.locator('[data-guided-bar]').innerText()).includes('ripreso'),tag+' ripresa con tempi');
ok((await p.locator('#trSN').getAttribute('placeholder')).includes('report generale'),tag+' note intera sessione evidenti');await p.locator('#trSN').fill('Report generale test');
await p.locator('#trEnd').scrollIntoViewIfNeeded();await p.locator('#trEnd').click();await p.waitForTimeout(700);
const rep=await p.locator('#trReport').innerText().catch(()=> '');ok(rep.includes('Report sessione')&&rep.includes('Registrato'),tag+' Termina report Registrato: '+rep.replace(/\n/g,' | '));
await p.screenshot({path:`${__dirname}/out/session-${tag}.png`});ok(!errs.filter(e=>!/postgres_changes/.test(e)).length,tag+' nessun errore JS '+errs.slice(0,2).join(' | '));await p.close()}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
