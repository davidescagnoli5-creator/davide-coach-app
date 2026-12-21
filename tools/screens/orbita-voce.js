// Orbita: agente vocale in ogni sezione + registro collegamenti + conferma modifiche.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
let fail=0;const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(x!==undefined&&!c?' → '+JSON.stringify(x):''));if(!c)fail++};
const root=path.join(__dirname,'..','..','orbita');
const types={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
(async()=>{
 const srv=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');let p=u.pathname==='/'?'/index.html':u.pathname;
  const f=path.join(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('no')}
  res.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>srv.listen(0,r));const origin='http://localhost:'+srv.address().port;
 const b=await chromium.launch();
 for(const w of [1280,390]){
  const ctx=await b.newContext({viewport:{width:w,height:844}});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('orbita_key','testkey');localStorage.setItem('orbita_voice_tts','0')});
  await page.route('**/rest/v1/rpc/**',async r=>{
   const name=r.request().url().split('/').pop();let body={};
   if(name==='orbita_dashboard')body={company:{name:'DS Multiverse'},reports:[],sources:[],channels:{},done:{},snapshots:[],audit:{health_score:41,weak_point:{area:'Rinnovi',title:'Rinnovi da presidiare',why:'Scadenze vicine',loss_month:3007,gain_month:1500},areas:[{name:'Rinnovi',score:35}],funnel:{stages:[{label:'Lead',n:10}]},actions:[{key:'a1',area:'Rinnovi',title:'Chiama rinnovi entro 15 giorni',how:'Call 20 minuti'}],notes:{kpis:[],ranking:[{area:'Rinnovi',title:'Rinnovi entro 15 giorni',urgency:96,when:'oggi',eur_month:3007,bottleneck:'Scadenze'}],people:[{name:'Francesco Pilia',area:'Incassi',stage:'Rata in ritardo',days_left:0,amount:2774,paid:1774}],others:[],method:'test'}}};
   else if(name==='orbita_my_code')body='ABCD1234';
   else body=true;
   r.fulfill({contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.goto(origin+'/');await page.waitForSelector('#ovFab');await page.waitForSelector('#dash:not(.hide)');
  ok(await page.locator('#ovFab').isVisible(),'agente visibile '+w);
  await page.click('#ovFab');ok(await page.locator('#ovPanel.on').isVisible(),'pannello agente aperto '+w);
  for(const sec of ['drone','classifica','canali','audit','report','fonti']){
   await page.click('#tabs button[data-t="'+sec+'"]');
   ok(await page.locator('#ovFab').isVisible(),'agente in sezione '+sec+' '+w);
  }
  ok(await page.locator('#ovSources .src').count()>=17,'registro collegamenti completo '+w,await page.locator('#ovSources .src').count());
  const fonti=await page.locator('#ovSources').innerText();
  ok(/Meridian/.test(fonti)&&/mancante/.test(fonti)&&/CoachPlus/.test(fonti)&&/WhatsApp/.test(fonti),'stati onesti Meridian/CoachPlus/WhatsApp '+w);
  await page.click('#tabs button[data-t="canali"]');await page.waitForSelector('#ovSocial',{timeout:5000});
  ok(await page.locator('#ovSocial').isVisible(),'social completo visibile '+w);
  const social=await page.locator('#ovSocial').textContent();
  ok(/Instagram/.test(social)&&/TikTok/.test(social)&&/YouTube/.test(social)&&/Inbox interazioni/.test(social),'matrice social e inbox '+w);
  await page.fill('#ovInput','Segna Francesco Pilia pagamento dichiarato, importo 1000 euro, scadenza domani');
  await page.click('#ovSend');await page.waitForSelector('#ovPending:not(.hide)');
  ok(/Confermi/.test(await page.locator('#ovPending').innerText()),'modifica chiede conferma '+w);
  await page.click('#ovYes');await page.waitForTimeout(300);
  ok(/aggiornato/.test(await page.locator('#ovMsgs').innerText()),'modifica confermata applicata '+w);
  ok(errors.length===0,'nessun errore JS '+w,errors);
  await ctx.close();
 }
 await b.close();srv.close();console.log(fail?'\n'+fail+' controlli falliti':'\nTutto OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
