// Davide 19/12 (r215): Segnali su PC con tasti che cambiavano di continuo e non cliccabili (loop drawSegnali → load → dc-cp-loaded);
// segnalino Notifiche che mostrava solo le mini: la soglia salvata all'apertura (bellSeen.base) non scendeva mai.
const {serve,page,PRO}=require('./mock');const {chromium}=require('playwright');
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
(async()=>{const srv=await serve(9030+Math.floor(Math.random()*40));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
// 1) Segnali stabile e cliccabile su PC
const p=await page(b,{role:'pro',w:1440,h:900});
await p.goto(origin+'/#segnali');await p.waitForSelector('#cp-segnali .sgBar',{timeout:15000});await p.waitForTimeout(2500);
await p.evaluate(()=>{window.__w=0;const h=document.querySelector('#cp-segnali');new MutationObserver(ms=>{for(const m of ms)window.__w+=m.addedNodes.length}).observe(h,{childList:true,subtree:true});});
await p.waitForTimeout(5000);
const w=await p.evaluate(()=>window.__w);ok(w===0,'Segnali fermo per 5 s senza ridisegni ('+w+' nodi aggiunti)');
await p.click('#cp-segnali [data-sf="3"]',{timeout:3000});await p.waitForTimeout(500);
ok(await p.locator('#cp-segnali [data-sf="3"].on').count()===1,'clic su «Critici» funziona');
await p.click('#cp-segnali [data-sv="tipo"]',{timeout:3000});await p.waitForTimeout(500);
ok(await p.locator('#cp-segnali [data-sv="tipo"].on').count()===1,'clic su «Per tipo» funziona');
await p.click('#cp-segnali [data-a="sig-cfg"]',{timeout:3000});await p.waitForTimeout(500);
ok(await p.locator('#sgCfg').count()===1,'clic su «Personalizza segnali» apre il pannello');
await p.evaluate(()=>{window.__cfg=document.querySelector('#sgCfg');window.__bar=document.querySelector('#cp-segnali .sgBar')});await p.waitForTimeout(4000);
ok(await p.evaluate(()=>window.__cfg.isConnected&&window.__bar.isConnected),'pannello aperto resta fermo (stessi tasti, niente ridisegni)');
// 2) segnalino: soglia vecchia più alta del totale → scende e le nuove si vedono
const q=await page(b,{role:'pro',w:1440,h:900});
await q.addInitScript(id=>{localStorage.setItem('nbBellSeen:'+id,JSON.stringify({at:Date.now(),base:59,snap:0,restored:false}))},PRO);
await q.goto(origin+'/#dashboard');await q.waitForTimeout(9000);
let st=await q.evaluate(()=>({base:NB._bell()&&NB._bell().base,raw:NB.rawBig(),big:NB.pair('notifiche').big}));
ok(st.base===st.raw&&st.base<59,'soglia scesa al totale reale '+JSON.stringify(st));
await q.evaluate(()=>{const a=document.querySelector('#side a[data-k]:not([data-k="notifiche"]):not([data-k="messaggi"]):not([data-k="segnali"])');window.__k=a.dataset.k;NB.set(a.dataset.k,(NB.count(a.dataset.k,true)||0)+2);NB.resync();});
await q.waitForTimeout(1500);
st=await q.evaluate(()=>({k:window.__k,big:NB.pair('notifiche').big,vis:[...document.querySelectorAll('#side a[data-k="notifiche"] .nb-x')].some(x=>x.style.display!=='none'&&x.textContent==='2')}));
ok(st.big===2,'2 notifiche nuove non aperte contano nel numero grande '+JSON.stringify(st));
ok(st.vis,'numero grande 2 visibile sulla voce Notifiche (non solo le mini)');
// aprire Notifiche azzera ancora (richiesta 18/12 resta)
await q.goto(origin+'/#notifiche');await q.waitForTimeout(3000);
ok(await q.evaluate(()=>NB.pair('notifiche').big)===0,'aprire Notifiche azzera ancora il numero grande');
const errs=[...(p._errs||[]),...(q._errs||[])].filter(e=>!/postgres_changes/.test(e));ok(!errs.length,'nessun errore JS '+errs.slice(0,2).join(' | '));
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
