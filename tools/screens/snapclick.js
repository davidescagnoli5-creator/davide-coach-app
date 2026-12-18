// Snapshot mai bloccante (r203): node tools/screens/snapclick.js
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(x!==undefined&&!c?' → '+JSON.stringify(x):''));if(!c)fail++;};
(async()=>{const srv=await serve(8900+Math.floor(Math.random()*80));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
const p=await page(b,{role:'pro',w:540,h:1170});await p.goto(origin+'/#questionari');await p.waitForTimeout(3000);
const r=await p.evaluate(()=>{const v=document.querySelector('main .view.on')||document.querySelector('main .view');const ov=document.createElement('div');ov.className='dcSnap';ov.innerHTML='<button id="snapDead">Morto</button>';v.prepend(ov);v.setAttribute('data-snap','1');const cs=getComputedStyle(ov);return{pe:cs.pointerEvents};});
ok(r.pe==='none','snapshot pointer-events none',r);
await p.mouse.click(270,500);await p.waitForTimeout(300);
ok(await p.evaluate(()=>!document.querySelector('.dcSnap')),'primo tocco rimuove snapshot');
await b.close();srv.close();process.exit(fail?1:0);})();
