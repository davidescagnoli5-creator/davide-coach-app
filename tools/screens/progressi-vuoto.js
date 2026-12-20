// r223 Davide 19/12: in Progressi (cliente) nessun vuoto bianco tra "Peso e massa grassa" e "Composizione corporea".
// I riquadri Nuova misurazione, Bilancia e Andamento non devono finire nella riga a scorrimento in alto.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(!c&&x!==undefined?' → '+JSON.stringify(x):'')); if(!c)fail++};
(async()=>{const srv=await serve(9301+Math.floor(Math.random()*9));const o=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for(const w of [390,1440]){const p=await page(b,{role:'client',w,h:900,mobile:w<500});await p.goto(o+'/#progressi');await p.waitForTimeout(6000);
await p.evaluate(()=>{document.querySelectorAll('.pmC,.dcSnap').forEach(x=>x.remove());document.querySelectorAll('[data-snap]').forEach(x=>x.removeAttribute('data-snap'))});await p.waitForTimeout(1500);
let st=await p.evaluate(()=>{const v=document.getElementById('v-progressi');const g=[...v.querySelectorAll('.grid')].find(x=>!x.closest('.dcSnap'));
 const inLine=[...v.querySelectorAll('.ptLine .c,.ptLine .card')].map(x=>(x.querySelector('h2')||x).textContent.trim().slice(0,30));
 const card=id=>{const e=document.getElementById(id);return e&&e.closest('.c')};
 const top=e=>e?Math.round(e.getBoundingClientRect().top+scrollY):null;
 const chart=card('chart'),comp=card('comp');const lineWrap=v.querySelector('.ptLineWrap');
 return {inLine,scale:!!card('pgScale')&&card('pgScale').parentElement===g,hist:!!card('pgHist')&&card('pgHist').parentElement===g,
  formInGrid:!!card('pgForm')&&card('pgForm').parentElement===g,gap:chart&&comp?top(comp)-chart.getBoundingClientRect().bottom-scrollY:null,
  lineH:lineWrap?Math.round(lineWrap.getBoundingClientRect().height):0,lay:!!v.querySelector('.ptLine .layBtn'),nb:!!v.querySelector('.ptLine .ptNewBtn')}});
ok(!st.inLine.length,w+' nessun riquadro dentro la riga a scorrimento',st.inLine);
ok(st.formInGrid&&st.scale&&st.hist,w+' Nuova misurazione, Bilancia e Andamento nella pagina',st);
ok(st.gap!==null&&st.gap<60,w+' niente vuoto tra Peso e Composizione',st.gap);
ok(st.lineH<80,w+' riga in alto bassa (solo pulsanti)',st.lineH);
ok(st.lay&&st.nb,w+' ⚙ e «+ Nuova misurazione» restano in alto',st);
const nb=p.locator('#v-progressi .ptNewBtn').first(); await nb.click(); await p.waitForTimeout(500);
// aperto = riquadro non più chiuso (ptHide) e pulsante con «−»; la visibilità a schermo dipende anche dalla foto istantanea (data-snap) del mock
const vis=await p.waitForFunction(()=>{const f=document.getElementById('pgForm'),c=f&&f.closest('.c');const nb=document.querySelector('#v-progressi .ptNewBtn');
 return !!c&&!c.classList.contains('ptHide')&&!!document.querySelector('[data-pg="weight"]')&&!!nb&&/^−/.test(nb.textContent.trim())},null,{timeout:6000}).then(()=>true).catch(()=>false);
ok(vis,w+' «+ Nuova misurazione» apre il modulo');
ok(!(p._errs||[]).length,w+' nessun errore JS',p._errs);await p.context().close()}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'tutto OK');process.exit(fail?1:0)})();
