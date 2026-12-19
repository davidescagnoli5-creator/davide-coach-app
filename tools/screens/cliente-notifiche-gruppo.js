// Cliente: gruppo Percorso in Messaggi+Community, notifiche proprie apribili, badge senza eredità pro
const { serve, page, PRO } = require('./mock'); const { chromium } = require('playwright');
const CL0='00000000-0000-4000-8000-000000000100';
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(x!==undefined&&!c?' → '+JSON.stringify(x):'')); if(!c)fail++;};
(async()=>{const srv=await serve(8700+Math.floor(Math.random()*90));const origin=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
 const now=new Date().toISOString();
 const extra=()=>({client_groups:[{id:17,pro_id:PRO,name:'Percorso con Davide',visible:true}],
  com_posts:[{id:9,pro_id:PRO,author:PRO,author_name:'Davide Scagnoli',group_id:17,space_id:null,body:'Benvenuti nel gruppo Percorso',created_at:now}],
  com_spaces:[],com_comments:[],com_reactions:[],
  notifications:[{id:1,user_id:CL0,title:'Nuovo piano alimentare',body:'Lo trovi in Nutrizione',url:'/#nutrizione',category:'nutrizione',created_at:now,read_at:null},
   {id:2,user_id:CL0,title:'Messaggio del coach',body:'Ciao',url:'/#messaggi',category:'messaggi',created_at:now,read_at:null}]
   .concat(Array.from({length:28},(_,i)=>({id:100+i,user_id:PRO,title:'Pro '+i,url:'/#clienti',created_at:now,read_at:null}))),
  profiles:[{id:CL0,role:'client',name:'Cliente Prova',pro_id:PRO,prefs:{community:true},created_at:now},{id:PRO,role:'pro',name:'Davide Scagnoli'}]});
 const p=await page(b,{role:'client',w:390,h:844,mobile:true,extra});
 await p.addInitScript(()=>localStorage.setItem('dc-badge-cache',JSON.stringify({msg:{people:9,total:99},pr:28})));
 await p.route(/rpc\/my_groups/,r=>r.fulfill({json:[{id:17,name:'Percorso con Davide',parent_id:null}]}));
 await p.route(/rpc\/my_spaces/,r=>r.fulfill({json:[]}));
 await p.goto(origin+'/#messaggi'); await p.waitForTimeout(7000);
 let t=await p.evaluate(()=>document.body.innerText);
 ok(t.includes('Percorso con Davide')&&t.includes('Benvenuti nel gruppo'),'cliente gruppo Percorso in Messaggi',t.slice(0,500));
 const nb=await p.evaluate(()=>{const b=document.querySelector('[data-mt="notifiche"]');return{txt:b?.innerText,title:b?.title};});
 ok(!/28/.test(nb.txt||'')&&/Notifiche per te/.test(nb.title||''),'badge notifiche cliente senza 28 pro ed etichettato',nb);
 await p.click('[data-mt="notifiche"]'); await p.waitForTimeout(2500);
 t=await p.evaluate(()=>document.body.innerText);
  ok(t.includes('2 da vedere per te')&&t.includes('Davide Scagnoli · nuovo piano alimentare') && t.includes('Piano alimentare 1')&&t.includes('Messaggio 1')&&!t.includes('Pro 0'),'elenco notifiche solo cliente riconciliato',t.slice(0,500));
 await p.goto(origin+'/#community'); await p.waitForTimeout(5000);
 const cg=p.locator('[data-cg="17"]'); ok(await cg.count()>0,'gruppo Percorso tab Community');
 if(await cg.count()){await cg.first().evaluate(e=>e.click());await p.waitForTimeout(800);t=await p.evaluate(()=>document.body.innerText);
  ok(t.includes('stessa conversazione dei Messaggi')&&t.includes('Benvenuti nel gruppo'),'Community stessa conversazione gruppo',t.slice(0,500));}
 await b.close();srv.close();process.exit(fail?1:0);})();

// CI rerun r213
