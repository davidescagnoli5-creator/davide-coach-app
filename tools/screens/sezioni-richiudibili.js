const R='/home/user/davide-coach-app/tools/screens/'; const { serve, page } = require(R+'mock'); const { chromium } = require('playwright');
(async () => { const srv = await serve(9700 + Math.floor(Math.random()*200)); const port = srv.address().port; const b = await chromium.launch();
 for (const w of [393,1440]) {
  const p = await page(b, { role:'client', w, h:860, mobile:w<700 });
  for (const s of ['integrazione','mappa']) {
   await p.goto(`http://localhost:${port}/#${s}`); await p.waitForTimeout(4000); await p.addStyleTag({ content: '.upd,[class^=pm]{display:none!important}' });
   const h0=await p.evaluate(()=>document.querySelector('.view.on').scrollHeight);
   await p.evaluate(()=>document.querySelector('.view.on [data-foldh]').click()); await p.waitForTimeout(300);
   const h1=await p.evaluate(()=>document.querySelector('.view.on').scrollHeight);
   await p.screenshot({ path:`/tmp/fd-${s}-${w}.png` });
   await p.reload(); await p.waitForTimeout(4000);
   const h2=await p.evaluate(()=>[document.querySelector('.view.on').scrollHeight, document.querySelectorAll('.view.on .folded').length]);
   await p.evaluate(()=>document.querySelector('.view.on [data-foldh]').click()); await p.waitForTimeout(300);
   console.log(w,s,'aperto',h0,'chiuso',h1,'dopo ricarica',h2, 'riaperto', await p.evaluate(()=>document.querySelector('.view.on').scrollHeight));
  }
  console.log('errs', (p._errs||[]).filter(e=>!/realtime/.test(e)).slice(0,4)); await p.close();
 }
 await b.close(); srv.close(); })();
