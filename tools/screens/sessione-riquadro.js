// Riquadro "Allenamento in corso" (Davide 19/12): timer staccato dal titolo, niente riga "Timer, avanzamento automatico…", Espandi/Riduci restano.
const {serve,page,PRO}=require('./mock');const {chromium}=require('playwright');
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
const CL='00000000-0000-4000-8000-000000000100';
const EXS=[1,2].map(i=>({id:i,name:i===1?'Leg press':'Stacco rumeno con manubri',cat:'Gambe',video_url:'',notes:''}));
const extra=()=>()=>({exercises:EXS,workouts:[{id:50,client_id:CL,pro_id:PRO,name:'A · Gambe',note:'',pos:0,weeks:1,start_date:null,archived:false,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),cycle:null,items:EXS.map(e=>({ex:e.id,sets:4,reps:'10',rest:120,load:'',step:0,note:''}))}],exercise_notes:[],messages:[],workout_logs:[]});
const ovl=(a,b)=>a&&b&&!(a.y+a.height<=b.y+1||b.y+b.height<=a.y+1||a.x+a.width<=b.x+1||b.x+b.width<=a.x+1);
(async()=>{const srv=await serve(8980+Math.floor(Math.random()*15));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const [w,h,tag] of [[390,844,'tel'],[1280,900,'pc']]){const p=await page(b,{role:'client',w,h,mobile:tag==='tel',extra:extra()});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(origin+'/#allenamento');await p.waitForTimeout(2200);const card=p.locator('[data-w="50"]').first();if(await card.count())await card.click();else await p.locator('[data-ow="50"]').first().click();await p.waitForTimeout(700);
const bar=p.locator('[data-guided-bar]');
for(const st of ['prima','iniziato']){
 if(st==='iniziato'){await p.locator('[data-sess-start]').click();await p.waitForTimeout(1200)}
 for(const fold of ['ridotto','aperto']){
  const want=fold==="ridotto"?"1":"0";const btn=bar.locator(`[data-sess-fold="${want}"]`);
  if(await btn.count()){await btn.click();await p.waitForTimeout(500)}
  const txt=await bar.innerText();
  ok(!/Timer, avanzamento automatico/.test(txt),`${tag} ${st} ${fold}: niente riga "Timer, avanzamento…"`);
  ok(/\d+\/\d+ serie/.test(txt),`${tag} ${st} ${fold}: conteggio serie presente`);
  const tb=await bar.locator('[data-sess-timer]').boundingBox(),ti=await bar.locator('b').first().boundingBox();
  ok(tb&&ti&&!ovl(tb,ti),`${tag} ${st} ${fold}: timer non sovrapposto al titolo`);
  ok(await bar.locator('[data-sess-fold]').isVisible(),`${tag} ${st} ${fold}: Espandi/Riduci visibile`);
  if(fold==='ridotto')ok(tb.y+tb.height<=ti.y+2||tb.x+tb.width<=ti.x+2,`${tag} ${st} ${fold}: timer sopra o a sinistra del titolo`);
  await bar.screenshot({path:`${__dirname}/out/riquadro-${tag}-${st}-${fold}.png`});
 }}
ok(!errs.filter(e=>!/postgres_changes/.test(e)).length,tag+' nessun errore JS '+errs.slice(0,2).join(' | '));await p.close()}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
