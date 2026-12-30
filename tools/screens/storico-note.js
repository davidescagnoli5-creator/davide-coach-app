// Mirko 27/12 (chiesto da Davide per tutti i clienti): storico dell'esercizio che scorre con tutte le serie, numeri chiari,
// nota dell'ultima volta rimostrata nell'esercizio e nello storico; lo scorrimento non cambia più settimana; storico dell'esercizio con note anche per il coach.
const {serve,page,PRO,filt}=require('./mock');const {chromium}=require('playwright');
let fail=0;const ok=(c,m)=>{console.log((c?'OK  ':'ERR ')+m);if(!c)fail++};
const CL='00000000-0000-4000-8000-000000000100';const ago=d=>new Date(Date.now()-d*864e5).toISOString();
const EXS=[{id:364,name:'Piegamenti sulle braccia a terra',cat:'Petto',video_url:'',notes:'Mani a terra.'},{id:477,name:'Dips su sedia o panca',cat:'Tricipiti',video_url:'',notes:''},{id:194,name:'Hollow Hold',cat:'Core',video_url:'',notes:''},{id:5,name:'Panca piana',cat:'Petto',video_url:'',notes:''}];
const it=(ex,reps)=>({ex,pm:[],load:'',reps,rest:90,sets:3,step:0,note:'',weeks:[{sets:2,reps,rest:90,load:'',rpe:'',note:'',deload:true},{sets:3,reps,rest:90,load:'',rpe:'',note:''}]});
const e=(ex,sets,note='',swapped=false)=>({ex,name:(EXS.find(x=>x.id===ex)||{}).name,note,swapped,sets:sets.map(x=>Array.isArray(x)?{load:x[0],reps:x[1],done:x[2]!==false}:{load:0,reps:x,done:true})});
const log=(id,d,data)=>({id,client_id:CL,pro_id:PRO,workout_id:9,name:'Full Body',done_at:ago(d),seen_at:ago(d),note:'',feeling:null,data});
const NOTA='Piedi ad altezza viso, mani su sedia\ngambe tese <b>x</b>';
const logs=[log(200,5,[e(364,[['','',false],['','',false]]),e(477,[20,17]),e(194,[20,20])]),log(199,26,[e(364,[15,15,15]),e(477,[12],NOTA)]),log(198,37,[e(364,[9,9,10],'',true),e(5,[[62.5,8],[60,10],[60,9,false]],'presa stretta')]),
 ...Array.from({length:60},(_,i)=>log(100-i,40+i,[e(5,[[50,10]])])),log(1,300,[e(364,[12,9,9],'le peggio! a 9 mi son fermato')])];
const extra=()=>({exercises:EXS,exercise_notes:[],messages:[],workouts:[{id:50,client_id:CL,pro_id:PRO,name:'A · Spinta',note:'',pos:0,weeks:2,start_date:ago(1).slice(0,10),archived:false,created_at:ago(1),updated_at:ago(1),cycle:null,items:[it(364,'6-10'),it(477,'8-12'),it(194,'20"'),it(5,'8-10')]}],workout_logs:logs});
(async()=>{const srv=await serve(8900+Math.floor(Math.random()*40));const O=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const [w,h,tag] of [[320,640,'tel320'],[393,851,'tel'],[1280,900,'pc']]){const mobile=w<700;const p=await page(b,{role:'client',w,h,mobile,extra});
 await p.route(/rest\/v1\/workout_logs/,r=>{const q=new URL(r.request().url()).searchParams,o=+(q.get('offset')||0);return r.request().method()==='GET'?r.fulfill({json:filt(logs,new URLSearchParams([...q].filter(([k])=>k!=='limit'))).slice(o,o+ +(q.get('limit')||1000))}):r.fulfill({status:201,json:[]})});
 await p.goto(O+'/#allenamento');await p.waitForTimeout(2300);await p.locator('[data-w="50"],[data-ow="50"]').first().click();await p.waitForTimeout(500);await p.locator('[data-ek="0"]').click();await p.waitForTimeout(900);
 const ex=k=>p.locator(`.tr-ex[data-k="${k}"]`),H=ex(0).locator('.tr-hist'),T=H.locator('[data-ht]'),cnt=()=>H.locator('[data-hc]').innerText(),sl=()=>T.evaluate(x=>x.scrollLeft);
 ok(await T.locator('article').count()===3,tag+': 3 volte nello storico (anche oltre le ultime 60, anche fatte come alternativa; le vuote no)');
 ok(/Ultima volta/.test(await T.locator('article').first().innerText())&&/Serie 3: 15 ripetizioni/.test(await T.locator('article').first().innerText()),tag+': ultima volta con tutte e 3 le serie scritte per esteso');
 ok(await cnt()==='1 di 3',tag+': contatore 1 di 3');
 await T.evaluate(x=>x.scrollIntoView({block:'center'}));await p.waitForTimeout(300);
 if(mobile){const bb=await T.boundingBox(),y=bb.y+bb.height/2,c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:w-70,y}]});for(let i=1;i<=12;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:w-70-i*17,y}]});await p.waitForTimeout(16)}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
 else await H.locator('[data-hp$="|1"]').click();
 await p.waitForTimeout(1000);ok(await sl()>150&&await cnt()==='2 di 3',tag+': '+(mobile?'il dito':'la freccia')+' porta alla volta precedente ('+await cnt()+')');
 ok(await p.locator('.tr-wkoff').count()===0,tag+': scorrere lo storico non cambia la settimana del programma');
 await p.screenshot({path:`${__dirname}/out/storico-${tag}.png`});
 await H.locator('[data-hp$="|1"]').click();await p.waitForTimeout(1000);
 const last=T.locator('article').nth(2);const lb=await last.boundingBox(),tb=await T.boundingBox();ok(await cnt()==='3 di 3'&&lb.x>=tb.x-3&&lb.x+lb.width<=tb.x+tb.width+3,tag+': freccia, la terza volta si vede intera');
 ok(/a 9 mi son fermato/.test(await last.innerText()),tag+': la nota di quella volta è nello storico');
 ok(await H.locator('[data-hp$="|1"]').isDisabled(),tag+': in fondo la freccia si spegne');
 ok(/Da fare oggi: 2 serie da 6-10 ripetizioni/.test(await ex(0).locator('.tr-today').innerText())&&/scarico/.test(await ex(0).locator('.tr-today').innerText())&&/numero grigio \(10\)/.test(await ex(0).locator('.tr-today').innerText()),tag+': spiega serie di oggi, scarico e numero grigio');
 await ex(0).locator('[data-add]').click();await p.waitForTimeout(400);ok(await cnt()==='3 di 3'&&await sl()>300,tag+': il ridisegno non riporta lo storico all\'inizio');
 ok(/a 9 mi son fermato/.test(await ex(0).locator('.tr-lastn').innerText())&&/La tua ultima nota/.test(await ex(0).locator('.tr-lastn').innerText()),tag+': nota più vecchia rimostrata con la sua data');
 await ex(0).locator('[data-go="1"]').last().click();await p.waitForTimeout(700);const ln=ex(1).locator('.tr-lastn');
 ok(await ln.isVisible()&&/altezza viso/.test(await ln.innerText())&&/<b>x<\/b>/.test(await ln.innerText()),tag+': nota precedente visibile anche se l\'ultima volta era vuota, testo sicuro');
 await ln.evaluate(x=>x.scrollIntoView({block:'start'}));await p.evaluate(()=>scrollBy(0,-80));await p.waitForTimeout(200);await p.screenshot({path:`${__dirname}/out/storico-nota-${tag}.png`});
 ok(await ex(1).locator('textarea[data-f="note"]').inputValue()==='',tag+': la nota di oggi resta vuota, non viene rispedita da sola');
 ok(/20 secondi/.test(await ex(2).locator('.tr-hist').evaluate(x=>x.textContent))&&/Secondi/.test(await ex(2).locator('table.tr-sets').evaluate(x=>x.textContent)),tag+': esercizi a tempo in secondi');
 const pt=await ex(3).locator('.tr-hist').evaluate(x=>x.textContent);ok(/62,5 kg × 8 ripetizioni/.test(pt)&&/60 kg × 9 ripetizioni · non spuntata/.test(pt)&&/ultime 40 volte su 61/.test(pt),tag+': carichi, serie non spuntata, elenco lungo');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),tag+': niente scorrimento orizzontale della pagina');
 // settimana diversa da oggi: avviso e ritorno
 await p.locator('.wkbar [data-d="1"]').first().click();await p.waitForTimeout(400);const off=p.locator('.tr-wkoff');ok(/settimana 2/.test(await off.innerText())&&/Oggi sei alla settimana 1 di 2/.test(await off.innerText()),tag+': avviso quando si guarda un\'altra settimana');await p.screenshot({path:`${__dirname}/out/storico-sett-${tag}.png`});await off.locator('button').click();await p.waitForTimeout(400);ok(await off.count()===0,tag+': torna alla settimana di oggi');
 ok(!(p._errs||[]).filter(x=>!/postgres_changes/.test(x)).length,tag+': nessun errore JS '+(p._errs||[]).slice(0,2));await p.close()}
// coach: nello storico pesi della scheda cliente ogni volta porta la sua nota
{const p=await page(b,{role:'pro',w:393,h:851,mobile:true,extra});await p.goto(O+'/#clienti');await p.waitForTimeout(2500);await p.evaluate(id=>COACHAPP.open(id,'pesi'),CL);await p.waitForTimeout(1800);await p.evaluate(()=>{const x=document.querySelector('.caClientTabs [data-t="pesi"]');if(x&&!x.classList.contains('on'))x.click()});await p.waitForTimeout(2500);
 const F=p.locator('#caCB details.cpExF').filter({hasText:'Dips'});if(await F.count()){await F.locator('summary').click();await p.waitForTimeout(500)}ok(await F.count()===1&&/altezza viso/.test(await F.innerText())&&/<b>x<\/b>/.test(await F.innerText()),'coach: nota del cliente nello storico pesi');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'coach: niente scorrimento orizzontale');await p.screenshot({path:`${__dirname}/out/storico-coach.png`});await p.close()}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'TUTTO OK');process.exit(fail?1:0)})();
