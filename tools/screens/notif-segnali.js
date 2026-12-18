// Davide 18/12 tablet: filtro notifiche reale, tipo evidente, allenamento x/y colorato, Segnali scadenze ordinate, larghezza piena.
const {serve,page,PRO}=require('./mock');const {chromium}=require('playwright');
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
const CL='00000000-0000-4000-8000-000000000100',CL2='00000000-0000-4000-8000-000000000101';
const iso=d=>new Date(Date.now()+d*864e5).toISOString(),day=d=>iso(d).slice(0,10);
const extra=()=>()=>({workouts:[
 {id:50,client_id:CL,pro_id:PRO,name:'Blocco lunghissimo di Intensificazione Generalizzata · Upper 1',weeks:10,start_date:day(-35),archived:false,items:[],pos:0},
 {id:51,client_id:CL,pro_id:PRO,name:'Blocco lunghissimo di Intensificazione Generalizzata · Lower 1',weeks:10,start_date:day(-35),archived:false,items:[],pos:1},
 {id:52,client_id:CL,pro_id:PRO,name:'Blocco lunghissimo di Intensificazione Generalizzata · Upper 2',weeks:10,start_date:day(-35),archived:false,items:[],pos:2},
 {id:53,client_id:CL,pro_id:PRO,name:'Blocco lunghissimo di Intensificazione Generalizzata · Total Body',weeks:10,start_date:day(-35),archived:false,items:[],pos:3},
 {id:60,client_id:CL2,pro_id:PRO,name:'Programma lontano · A',weeks:12,start_date:day(-7),archived:false,items:[],pos:0}],
workout_logs:[50,51,52,53,50].map((w,i)=>({id:100+i,client_id:CL,pro_id:PRO,workout_id:w,name:'Blocco lunghissimo di Intensificazione Generalizzata · Upper 1',done_at:iso(-i),seen_at:null,data:[]})),
form_assign:[{id:1,form_id:1,client_id:CL,pro_id:PRO,status:'done',created_at:iso(-2),done_at:iso(-1),answers:{},seen_at:null}]});
(async()=>{const srv=await serve(8950+Math.floor(Math.random()*40));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
const p=await page(b,{role:'pro',w:1180,h:820,extra:extra()});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(origin+'/#notifiche');await p.waitForTimeout(3000);
const mw=await p.evaluate(()=>({main:document.querySelector('main').getBoundingClientRect().width,inner:innerWidth,side:document.querySelector('nav.side')?.getBoundingClientRect().width||0}));
ok(mw.main+mw.side>=mw.inner-2,'tablet contenuto tutta larghezza '+JSON.stringify(mw));
let txt=await p.locator('#cp-notifiche').innerText();ok(txt.includes('Allenamento completato')&&txt.includes('Completato allenamento Upper 1')&&txt.includes('5/40'),'notifica allenamento corta 5/40');
ok(await p.locator('.ntProg.verde').count()>0,'colore verde mancano >15');
const sel=p.locator('[data-nfilter]').first();await sel.selectOption({label:/Questionario completato/}).catch(async()=>{await sel.evaluate(e=>{e.value='Questionario completato';e.dispatchEvent(new Event('change',{bubbles:true}))})});await p.waitForTimeout(800);
txt=await p.locator('#cp-notifiche').innerText();ok(txt.includes('Questionario completato')&&!txt.includes('Completato allenamento'),'filtro notifiche filtra davvero');
await p.goto(origin+'/#segnali');await p.waitForFunction(()=>document.querySelector('#cp-segnali')?.innerText.includes('5/40 svolti'),null,{timeout:10000}).catch(()=>{});await p.waitForTimeout(500);txt=await p.locator('#cp-segnali').innerText();
ok(txt.includes('Scadenze programmi di allenamento')&&txt.includes('5/40 svolti'),'Segnali scadenza e svolti/previsti');
ok(txt.indexOf('Alessandra Pilloni')<txt.indexOf('Alessandro Tavella'),'Segnali ordine scadenza crescente, lontano in fondo');
await p.locator('[data-sk="programma"]').click();await p.waitForTimeout(500);txt=await p.locator('#cp-segnali').innerText();
ok(txt.includes('Scadenze programmi di allenamento (')&&txt.includes('5/40 svolti')&&txt.indexOf('Alessandra Pilloni')<txt.indexOf('Alessandro Tavella'),'filtro Programma: tutti i programmi in ordine scadenza, non solo segnali entro soglia');
ok(await p.locator('[data-prog-row]').count()>=2,'filtro Programma: righe programmi presenti');
await p.screenshot({path:`${__dirname}/out/notif-segnali-tablet.png`});
ok(!errs.filter(e=>!/postgres_changes/.test(e)).length,'nessun errore JS '+errs.slice(0,2).join(' | '));
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
