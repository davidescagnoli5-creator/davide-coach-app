// r220 Davide 19/12: Progressi toggle, granularita, foto categorie, dispositivo pro.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(!c&&x!==undefined?' → '+JSON.stringify(x):'')); if(!c)fail++};
(async()=>{const srv=await serve(9001+Math.floor(Math.random()*9));const o=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const w of [390,1440]){const p=await page(b,{role:'client',w,h:900,mobile:w<500});await p.goto(o+'/#progressi');await p.waitForTimeout(3500);await p.evaluate(()=>document.querySelectorAll('.pmC,.dcSnap').forEach(x=>x.remove()));
let st=await p.evaluate(()=>({comp:[...document.querySelectorAll('[data-comp-view]')].map(x=>x.textContent.trim()),gran:[...document.querySelectorAll('[data-gran]')].map(x=>x.textContent.trim()),txt:document.body.innerText.slice(0,1500)}));
ok(st.comp.includes('Numeri')&&st.comp.includes('Grafico'),w+' Composizione Numeri/Grafico',st.comp);
ok(['Giorni','Settimane','Mesi'].every(x=>st.gran.includes(x)),w+' diagrammi Giorni/Settimane/Mesi',st.gran);
const g=p.locator('[data-comp-view="graph"]').first(); if(await g.count()){await g.click();await p.waitForTimeout(700)}
st=await p.evaluate(()=>({graphHidden:document.getElementById('compGraph')?.hidden,txt:document.getElementById('compGraph')?.innerText||''}));
ok(st.graphHidden===false,w+' click Grafico mostra grafico composizione',st);
await p.goto(o+'/#foto');await p.waitForTimeout(2500);
const cats=await p.evaluate(()=>[...document.querySelectorAll('select')].flatMap(s=>[...s.options].map(o=>o.textContent.trim())));
ok(['Fronte','Lato sinistro','Lato destro','Retro','Posa'].every(x=>cats.includes(x)),w+' foto categorie complete',cats);
ok(!(p._errs||[]).length,w+' nessun errore JS',p._errs);await p.context().close()}
const p=await page(b,{role:'pro',w:1440,h:900});await p.goto(o+'/#clienti');await p.waitForTimeout(3500);await p.evaluate(()=>document.querySelectorAll('.pmC,.dcSnap').forEach(x=>x.remove()));
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&/Scheda\s*›/.test(x.textContent)); if(b)b.click()}); await p.waitForTimeout(2500);
const dev=await p.evaluate(()=>document.getElementById('caDevStrip')?.innerText||'');
ok(/Dispositivo/.test(dev), 'pro scheda cliente: dispositivo sempre visibile',dev);
ok(!(p._errs||[]).length,'pro nessun errore JS',p._errs);
await b.close();srv.close();console.log(fail?fail+' ERRORI':'tutto OK');process.exit(fail?1:0)})();
