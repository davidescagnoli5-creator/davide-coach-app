// r220 Davide 19/12: schede Piano scorribili, Cerca/Scansiona immediati, settimane progressione.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(!c&&x!==undefined?' → '+JSON.stringify(x):'')); if(!c)fail++};
(async()=>{const srv=await serve(8981+Math.floor(Math.random()*9));const o=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const w of [390,1440]){const p=await page(b,{role:'client',w,h:900,mobile:w<500});await p.goto(o+'/#nutrizione');await p.waitForTimeout(3200);await p.evaluate(()=>document.querySelectorAll('.pmC').forEach(x=>x.remove()));
const tabs=await p.evaluate(()=>[...document.querySelectorAll('#nSeg button')].map(x=>x.textContent.trim()));
ok(tabs.join('|')==='Piano di oggi|Ricettario|Diario|Spesa',w+' quattro schede Piano/Ricettario/Diario/Spesa',tabs);
const meal=p.locator('button').filter({hasText:'Colazione'}).first(); if(await meal.count()){await meal.click();await p.waitForTimeout(1200)}
const pair=await p.evaluate(()=>[...document.querySelectorAll('button')].filter(x=>['Cerca alimento','Scansiona'].includes(x.textContent.trim())).map(x=>({t:x.textContent.trim(),w:Math.round(x.getBoundingClientRect().width),y:Math.round(x.getBoundingClientRect().y)})));
ok(pair.length>=2&&Math.abs(pair[0].w-pair[1].w)<=2&&pair[0].y===pair[1].y,w+' Cerca alimento e Scansiona immediati stessa larghezza',pair);
const txt=await p.evaluate(()=>document.body.innerText);
ok(/Ho mangiato altro/.test(txt),w+' pasto: Ho mangiato altro visibile nel Piano');
 ok(/Segna come fatto/.test(txt)&&/Pasto 1 di 2/.test(txt)&&/Tutti i pasti/.test(txt)&&/Prossimo:/.test(txt),w+' pasto: segna fatto e navigazione leggibile');
ok(!(p._errs||[]).length,w+' nessun errore JS',p._errs);await p.context().close()}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'tutto OK');process.exit(fail?1:0)})();
