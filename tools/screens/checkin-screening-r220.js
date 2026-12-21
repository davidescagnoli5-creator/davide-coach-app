// r220 Davide 19/12: check-in completo rapido + screening compilato statistiche/Aggiorna.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(!c&&x!==undefined?' → '+JSON.stringify(x):'')); if(!c)fail++};
(async()=>{const srv=await serve(9011+Math.floor(Math.random()*9));const o=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
const p=await page(b,{role:'client',w:390,h:844,mobile:true});await p.goto(o+'/#checkin');await p.waitForTimeout(3000);
const q=await p.evaluate(()=>window.CHECKIN?CHECKIN.DEFAULT_QUESTIONS.map(x=>({id:x.id,t:x.t,cond:!!x.cond,req:!!x.req})) : []);
ok(q.length>=24&&q.length<=34,'check-in completo ma rapido: '+q.length+' voci',q.length);
ok(['ck_energia','ck_sonno','ck_fame','ck_stress','ck_aderenza','ck_note','ck_all_qualita','ck_dolore','ck_dolore_redflag'].every(id=>q.some(x=>x.id===id)),'check-in id storici + qualita allenamenti + dolore/red flag',q.map(x=>x.id));
ok(q.filter(x=>x.cond).length>=6,'check-in domande dolore condizionali',q.filter(x=>x.cond));
ok(q.filter(x=>['text','long'].includes(x.t)&&!x.cond).length===1,'check-in una sola domanda aperta facoltativa',q.filter(x=>['text','long'].includes(x.t)));
await p.goto(o+'/#progressi');await p.waitForTimeout(3500);await p.evaluate(()=>document.querySelectorAll('.pmC,.dcSnap').forEach(x=>x.remove()));
const txt=await p.evaluate(()=>document.body.innerText);
ok(/screening circadiano/i.test(txt),'Progressi: screening circadiano presente anche se non compilato',txt.slice(0,600));
ok(!(p._errs||[]).length,'nessun errore JS',p._errs);
await b.close();srv.close();console.log(fail?fail+' ERRORI':'tutto OK');process.exit(fail?1:0)})();
