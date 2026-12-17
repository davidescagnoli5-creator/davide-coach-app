const R='/home/user/davide-coach-app/tools/screens/'; const { serve, page } = require(R+'mock'); const { chromium } = require('playwright');
const M=(()=>{try{return require('/tmp/s16/mirko.json')}catch(e){return {w:[],ex:[]}}})();
(async () => { const srv = await serve(9700 + Math.floor(Math.random()*200)); const port = srv.address().port; const b = await chromium.launch();
 for (const w of [393,1440]) {
  const p = await page(b, { role:'client', w, h:860, mobile:w<700, extra:(role,{PRO,CL})=>({ workouts: M.w.map(x=>Object.assign({},x,{pro_id:PRO,client_id:CL(0),archived:false})), exercises: M.ex.map(x=>Object.assign({},x,{pro_id:PRO})) }) });
  for (const s of ['oggi','allenamento']) {
   await p.goto(`http://localhost:${port}/#${s}`); await p.waitForTimeout(5000); await p.addStyleTag({ content: '.upd,[class^=pm]{display:none!important}' }); await p.waitForTimeout(300);
   await p.screenshot({ path:`/tmp/vs-${s}-${w}.png`, fullPage:true });
   console.log(w, s, await p.evaluate(()=>[document.documentElement.scrollHeight, document.body.className.match(/vs\w+/g), (document.querySelector('[data-foldk="v-oggi::sec-salute"]')||{}).className]));
  }
  // toggle off
  await p.goto(`http://localhost:${port}/#oggi`); await p.waitForTimeout(4500); await p.click('[data-vs="0"]'); await p.waitForTimeout(800);
  console.log('off', await p.evaluate(()=>[document.documentElement.scrollHeight, document.body.className.match(/vs\w+/g), localStorage.getItem('dc-simple'), (document.querySelector('[data-foldk="v-oggi::sec-salute"]')||{}).className]));
  await p.click('[data-vs="1"]'); await p.waitForTimeout(800);
  console.log('on', await p.evaluate(()=>[document.documentElement.scrollHeight, document.body.className.match(/vs\w+/g)]));
  console.log('errs', (p._errs||[]).filter(e=>!/realtime/.test(e)).slice(0,4)); await p.close();
 }
 await b.close(); srv.close(); })();
