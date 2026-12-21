// r220+r260+r269 Davide: check-in completo rapido, 30 voci totali (22 subito + 8 condizionali dolore),
// periodo corrente esplicito, una sola aperta facoltativa + screening compilato statistiche/Aggiorna.
const { serve, page } = require('./mock'); const { chromium } = require('playwright');
const CHECKIN = require('../../web/checkin.js');
let fail=0; const ok=(c,m,x)=>{console.log((c?'OK  ':'ERR ')+m+(!c&&x!==undefined?' → '+JSON.stringify(x):'')); if(!c)fail++};
const monday = (() => { const d = new Date(); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return d.toISOString().slice(0, 10); })();
// Snapshot vecchio da 32 voci con tre aperte: il periodo corrente non compilato deve aprirsi a 30 voci.
const oldQuestions = JSON.parse(JSON.stringify(CHECKIN.DEFAULT_QUESTIONS));
oldQuestions.splice(oldQuestions.length - 2, 0,
  { id: 'ck_bene', t: 'text', q: 'Una cosa andata bene questa settimana (facoltativo)' },
  { id: 'ck_difficolta', t: 'text', q: 'La difficoltà principale (facoltativo)' });
const prevMonday = (() => { const d=new Date(monday+'T12:00:00'); d.setDate(d.getDate()-7); return d.toISOString().slice(0,10); })();
const extra = (role, { PRO, CL }) => ({ form_assign: [{ id:302, form_id:null, client_id:CL(0), pro_id:PRO, title:'Check-in settimanale', kind:'check', intro:'Vecchia', questions:oldQuestions, answers:{}, status:'sent', created_at:new Date(Date.now()-7*864e5).toISOString(), done_at:null, seen_at:null, period_key:'W:'+prevMonday, cadence:'weekly' },{
  id: 301, form_id: null, client_id: CL(0), pro_id: PRO, title: 'Check-in settimanale', kind: 'check',
  intro: 'Vecchia introduzione', questions: oldQuestions, answers: {}, status: 'sent',
  created_at: new Date().toISOString(), done_at: null, seen_at: null, period_key: 'W:' + monday, cadence: 'weekly'
}] });
(async()=>{const srv=await serve(9011+Math.floor(Math.random()*9));const o=`http://localhost:${srv.address().port}`;const b=await chromium.launch();
for (const [w,h,n,mobile] of [[390,844,'telefono',true],[1440,900,'computer',false]]) {
const p=await page(b,{role:'client',w,h,mobile,extra});await p.goto(o+'/#checkin');await p.waitForTimeout(3000);
const q=await p.evaluate(()=>window.CHECKIN?CHECKIN.DEFAULT_QUESTIONS.map(x=>({id:x.id,t:x.t,cond:!!x.cond,req:!!x.req})) : []);
ok(q.length===30,n+' check-in 30 voci totali',q.length);
ok(['ck_energia','ck_sonno','ck_fame','ck_stress','ck_aderenza','ck_note','ck_all_qualita','ck_dolore','ck_dolore_redflag'].every(id=>q.some(x=>x.id===id)),n+' check-in id storici + qualita allenamenti + dolore/red flag',q.map(x=>x.id));
ok(q.filter(x=>x.cond).length===8&&q.filter(x=>!x.cond).length===22,n+' check-in 22 visibili subito + 8 condizionali dolore',q.filter(x=>x.cond));
ok(q.filter(x=>['text','long'].includes(x.t)&&!x.cond).length===1,n+' check-in una sola domanda aperta facoltativa',q.filter(x=>['text','long'].includes(x.t)));
const home=await p.evaluate(()=>document.querySelector('#ckHost').innerText);
ok(!/Invalid Date/.test(home)&&/Check-in settimanale/.test(home)&&/Circa 2-3 minuti/.test(home)&&/Periodo corrente/.test(home)&&/Periodo chiuso · non completato/.test(home)&&/30 voci totali · 22 visibili subito · 8 condizionali se servono/.test(home),n+' titolo/intro leggibili, periodo corrente e chiuso, conteggi cliente',home);
await p.locator('[data-ck="301"]').first().evaluate(e=>e.click());await p.waitForTimeout(800);
const opened=await p.evaluate(()=>({t:document.querySelector('.xb').innerText,prog:document.querySelector('#xProg').textContent,
  visible:[...document.querySelectorAll('.xb .xq')].filter(x=>x.style.display!=='none').length,
  total:document.querySelectorAll('.xb .xq').length}));
ok(opened.total===30&&opened.visible===22&&/30 voci totali/.test(opened.prog)&&/8 condizionali compaiono solo se servono/.test(opened.prog),n+' apertura: 22 visibili su 30 totali dichiarate',opened);
await p.evaluate(()=>{const q=[...document.querySelectorAll('.xb .xq')].find(x=>/Dolore questa settimana/.test(x.innerText));q.querySelector('[data-qv="Nuovo o cambiato"]').click();});
await p.waitForTimeout(500);
const pain=await p.evaluate(()=>({prog:document.querySelector('#xProg').textContent,
  visible:[...document.querySelectorAll('.xb .xq')].filter(x=>x.style.display!=='none').length}));
ok(pain.visible===29&&/1 condizionali compaiono solo se servono/.test(pain.prog),n+' dolore nuovo: condizionali compaiono, conteggio aggiornato',pain);
const mob=await p.evaluate(()=>{const xo=document.querySelector('.xo'),xb=document.querySelector('.xb'),ft=document.querySelector('.xb .xft'),tabs=document.querySelector('#tabs'),back=document.querySelector('.xb .xback');const r=e=>e&&e.getBoundingClientRect();return {back:back&&back.textContent.trim(),xoBottom:r(xo)?.bottom,tabTop:r(tabs)?.top,ftBottom:r(ft)?.bottom,xbRight:r(xb)?.right,win:innerWidth,scrollGutter:getComputedStyle(xb).scrollbarGutter};});
ok(/Torna/.test(mob.back||'')&&(!mobile||mob.xoBottom<=mob.tabTop+1)&&mob.ftBottom<=mob.xoBottom+1&&mob.xbRight<=mob.win+1,n+' mobile Torna visibile, azioni sopra nav, scrollbar contenuta',mob);
await p.evaluate(()=>document.querySelector('.xb .xback').click());await p.waitForTimeout(300);
await p.locator('[data-ck="302"]').first().evaluate(e=>e.click());await p.waitForTimeout(500);
const closed=await p.evaluate(()=>({t:document.querySelector('.xb').innerText,send:!!document.querySelector('#xSend'),draft:!!document.querySelector('#xDr')}));
ok(/Periodo chiuso/.test(closed.t)&&/non modificarle/.test(closed.t)&&!closed.send&&!closed.draft,n+' periodo chiuso consultabile non modificabile',closed);
await p.evaluate(()=>document.querySelector('.xb .xback').click());await p.waitForTimeout(300);
await p.goto(o+'/#progressi');await p.waitForTimeout(3500);await p.evaluate(()=>document.querySelectorAll('.pmC,.dcSnap').forEach(x=>x.remove()));
const txt=await p.evaluate(()=>document.body.innerText);
ok(/screening circadiano/i.test(txt),n+' Progressi: screening circadiano presente anche se non compilato',txt.slice(0,600));
ok(!(p._errs||[]).length,n+' nessun errore JS',p._errs);
await p.context().close();
}
await b.close();srv.close();console.log(fail?fail+' ERRORI':'tutto OK');process.exit(fail?1:0)})();
