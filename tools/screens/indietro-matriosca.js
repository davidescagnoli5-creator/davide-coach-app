// r220 Davide 19/12: indietro esatto Piano -> pasto -> Ricette -> pasto.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(!c&&x!==undefined?' → '+JSON.stringify(x):'')); if(!c)fail++};
(async()=>{const srv=await serve(8991+Math.floor(Math.random()*9));const o=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
const p=await page(b,{role:'client',w:390,h:844,mobile:true});await p.goto(o+'/#nutrizione');await p.waitForTimeout(3200);await p.evaluate(()=>document.querySelectorAll('.pmC').forEach(x=>x.remove()));
let meal=p.locator('button').filter({hasText:'Colazione'}).first(); if(await meal.count()){await meal.click();await p.waitForTimeout(1000)}
let ric=p.locator('button,a').filter({hasText:'Ricette per questo pasto'}).first(); ok(await ric.count()>0,'Ricette per questo pasto presente');
if(await ric.count()){await ric.click();await p.waitForTimeout(1500)}
let state=await p.evaluate(()=>({hash:location.hash,txt:document.body.innerText.slice(0,800),pill:[...document.querySelectorAll('button,a')].map(x=>x.textContent.trim()).filter(t=>/Colazione|Pasto|Piano|Oggi/.test(t)).slice(0,12)}));
ok(!state.pill.some(t=>t==='‹ Oggi'||t==='Oggi'),'indietro da Ricette non dice Oggi',state);
await p.evaluate(()=>{if(window.BACKNAV)BACKNAV.back()});await p.waitForTimeout(1200);
state=await p.evaluate(()=>({hash:location.hash,txt:document.body.innerText.slice(0,1200)}));
ok(/Colazione/.test(state.txt)&&/Cerca alimento/.test(state.txt),'BACKNAV da Ricette torna al pasto esatto',state);
ok(!(p._errs||[]).length,'nessun errore JS',p._errs);
await b.close();srv.close();console.log(fail?fail+' ERRORI':'tutto OK');process.exit(fail?1:0)})();
