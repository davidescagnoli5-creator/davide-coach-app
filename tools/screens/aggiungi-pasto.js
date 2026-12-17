const R='/home/user/davide-coach-app/tools/screens/'; const { serve, page } = require(R+'mock'); const { chromium } = require('playwright');
(async () => { const srv = await serve(9700 + Math.floor(Math.random()*200)); const port = srv.address().port; const b = await chromium.launch();
 for (const w of [393,1440]) {
  const p = await page(b, { role:'client', w, h:860, mobile:w<700 });
  const posts=[]; p.on('request', r=>{ if(r.method()==='POST' && /food_diary/.test(r.url())) posts.push(r.postData()); });
  await p.goto(`http://localhost:${port}/#nutrizione`); await p.waitForTimeout(4500); await p.addStyleTag({ content: '.upd,[class^=pm]{display:none!important}' });
  console.log(w,'box', await p.evaluate(()=>!!document.querySelector('#amBox [data-am=open]')));
  await p.click('[data-am=open]'); await p.fill('[data-am-t]','una mela e 20 g di mandorle'); await p.locator('#amBox').scrollIntoViewIfNeeded(); await p.screenshot({ path:`/tmp/am-${w}.png` });
  await p.click('[data-am=save]'); await p.waitForTimeout(800);
  console.log(w,'post', posts.map(x=>x.slice(0,160)), 'chiuso', await p.evaluate(()=>!!document.querySelector('#amBox [data-am=open]')));
  // password
  await p.evaluate(()=>{ const d=document.createElement('div'); d.innerHTML='<label>Password<input id="tpw" type="password" value="abc"></label>'; document.querySelector('.view.on').prepend(d); });
  await p.waitForTimeout(300); await p.click('.pwE'); const t1=await p.evaluate(()=>[document.getElementById('tpw').type, document.querySelector('.pwE').textContent]);
  await p.click('.pwE'); console.log(w,'pw', t1, await p.evaluate(()=>document.getElementById('tpw').type));
  console.log('errs', (p._errs||[]).filter(e=>!/realtime/.test(e)).slice(0,4)); await p.close();
 }
 await b.close(); srv.close(); })();
