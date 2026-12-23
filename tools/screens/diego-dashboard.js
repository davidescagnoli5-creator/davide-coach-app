// Diego 22/12: programma concluso -> Dashboard non mostra demo "Spinta A" ne' conteggio schede vecchie; telefono compatto.
// node tools/screens/diego-dashboard.js
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(x!==undefined&&!c?' → '+JSON.stringify(x):'')); if(!c)fail++};
const CL0='00000000-0000-4000-8000-000000000100';
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const start=ymd(new Date(Date.now()-70*864e5));
(async()=>{const srv=await serve(8600+Math.floor(Math.random()*90));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
 for(const [w,h,mob] of [[390,844,true],[1440,900,false]]){
  const p=await page(b,{role:'client',w,h,mobile:mob,extra:()=>({messages:[],workouts:Array.from({length:8},(_,i)=>({id:70+i,client_id:CL0,pro_id:PRO,name:'Blocco di Accumulo - Novembre 2026 · Seduta '+(i+1),items:[{ex:1,sets:3,reps:'8'}],weeks:6,start_date:start,pos:i,archived:false,created_at:new Date().toISOString(),cycle:null})),workout_logs:[{id:1,client_id:CL0,workout_id:70,name:'Seduta 1',done_at:new Date(Date.now()-10*864e5).toISOString()}],health_days:[]})});
  await p.goto(`${origin}/#oggi`); await p.waitForTimeout(4000);
  const r=await p.evaluate(()=>{const v=document.getElementById('v-oggi');const tile=[...document.querySelectorAll('#hmBox .hm-t')].find(x=>x.textContent.includes('Allenamento'));return{text:v.innerText,tile:tile?tile.innerText:'',tileH:tile?tile.getBoundingClientRect().height:0,sub:(v.querySelector('p.sub')||{}).textContent||''}});
  ok(!r.text.includes('Allenamento Spinta A'),w+': niente demo Spinta A',r.tile);
  ok(!r.tile.includes('8 schede'),w+': niente 8 schede vecchie',r.tile);
  ok(r.tile.includes('Programma concluso'),w+': programma concluso dichiarato',r.tile);
  if(mob)ok(r.tileH>0&&r.tileH<=110,w+': riquadro telefono compatto',r.tileH);
  await p.screenshot({path:`tools/screens/out/diego-dashboard-${w}.png`});
  await p.close();
 }
 await b.close(); srv.close(); console.log(fail?'FAIL '+fail:'ALL OK'); process.exit(fail?1:0);
})();
