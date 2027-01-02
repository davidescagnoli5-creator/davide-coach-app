/* Piani del coach: scheda cliente "Piani e storico" (attuali + versioni precedenti, apribili con un clic),
   editor del piano alimentare con gli alimenti del diario (foto, marche, Open Food Facts) e totali in tempo reale,
   editor dell'integrazione con catalogo, filtro per marca (es. Prozis), foto e link al prodotto.
   Sostituisce window.mealEditor (chat.js) e window.suppEditor (supp.js) mantenendo lo stesso formato dei dati.
   Tabelle: meal_plans, supp_plans, workouts, plan_history e supp_catalog (supabase/plans.sql, step 21). */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._p); t._p = setTimeout(() => t.hidden = true, 3200); } };
  // ogni finestra nuova sta sopra quelle già aperte (editor, scelta clienti, conferme, ricerca alimenti); gli avvisi sopra tutto
  (() => { let z = 100; const OV = /(^|\s)(plO|pshO|dyO|tr-ov|cpSh)(\s|$)/;
    new MutationObserver(L => L.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && OV.test(typeof n.className === 'string' ? n.className : '')) n.style.zIndex = String(++z); }))).observe(document.body, { childList: true });
    const st = document.createElement('style'); st.textContent = '#toast{z-index:100000!important}'; document.head.appendChild(st); })();
  const R = n => Math.round(+n || 0), R1 = n => Math.round((+n || 0) * 10) / 10;
  const num = v => Math.max(0, Math.round(+String(v ?? '').replace(',', '.') || 0));
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const fmtDT = d => d ? new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const clone = o => JSON.parse(JSON.stringify(o));
  const noted = (d, n) => Object.defineProperty(d, '_note', { value: n, enumerable: false }); // nota in testa all'editor, non viene salvata
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const css = document.createElement('style');
  css.textContent = `
/* sopra l'Archivio (90): editor, ricerca alimenti e schede si aprono anche da lì */
.plO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:95;display:flex;align-items:flex-end;justify-content:center}
.plB{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:860px;max-height:94vh;overflow:auto;padding:16px 16px 22px;box-sizing:border-box}
@media(min-width:760px){.plO{align-items:center}.plB{border-radius:20px;padding:20px 24px}}
.plB h2{margin:0 0 4px;font-size:20px}.plB h3{margin:14px 0 6px;font-size:16px}.plHd{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}
.plX{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit;flex:none}
.plCli{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;background:var(--ice2);border-radius:16px;padding:10px 14px;margin:8px 0}.plCli span{display:flex;flex-direction:column;min-width:56px}.plCli small{font-size:11px;color:var(--mut)}.plCli b{font-size:15px}.plCli .btn{margin-left:auto;min-height:38px;padding:6px 14px}
.plNg{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0}.plNg label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--mut)}
.plNr{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0}.plNr>div{background:var(--ice2);border-radius:14px;padding:8px 14px;display:flex;flex-direction:column;min-width:90px}.plNr>div.on{background:var(--blu);color:var(--tx-onacc,#fff)}.plNr>div.on small{color:var(--tx-onacc,#e7f1fd)}.plNr small{font-size:11px;color:var(--mut)}.plNr b{font-size:20px}.plNr>span{font-weight:800;color:var(--mut)}
.plNm{display:flex;gap:8px;flex-wrap:wrap}.plNm span{background:var(--ice2);border-radius:99px;padding:6px 12px;font-size:14px}
.plSc{border:1px solid var(--line);border-radius:18px;padding:12px 14px;margin-bottom:12px;background:var(--bg)}.plSc h4{margin:0 0 8px;font-size:15px}
.plSe{display:flex;justify-content:space-between;gap:8px;font-size:14px;margin-top:6px}.plSe small{color:var(--mut);font-weight:400}.plSe em,.plSd em{font-style:normal;color:var(--tx-ok,#1b7f3a);font-weight:700}.plSe em.off,.plSd em.off{color:var(--tx-err,#c62828)}
.plSc i{display:block;height:6px;border-radius:3px;background:var(--ice);margin-top:4px;overflow:hidden}.plSc i u{display:block;height:100%;background:var(--blu);border-radius:3px}.plSc i u.ov{background:#c62828}
.plSd{display:flex;gap:14px;align-items:center;margin-top:10px;font-size:14px}.plDo{width:92px;height:92px;border-radius:50%;display:grid;place-items:center;flex:none}.plDo span{width:64px;height:64px;border-radius:50%;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:15px}.plDo small{font-size:10px;color:var(--mut);font-weight:400}
.plSm{display:grid;grid-template-columns:1fr auto;gap:2px 8px;width:100%;border:0;background:var(--ice2);border-radius:12px;padding:8px 10px;margin-bottom:6px;text-align:left;font:inherit;color:inherit;cursor:pointer}.plSm span{display:flex;flex-direction:column;font-size:14px}.plSm span:nth-child(2){text-align:right;font-weight:700}.plSm small{font-size:11.5px;color:var(--mut);font-weight:400}.plSm i{grid-column:1/-1}
.plSide{display:none}.plEd.sideOn .plSide{display:block;margin-top:14px}
@media(min-width:1100px){.plO .plB.plEd{max-width:1300px;display:flex;gap:20px;align-items:flex-start}.plEd .plMain{flex:1;min-width:0}.plEd .plSide{display:block;width:340px;flex:none;position:sticky;top:0}.plSideB{display:none}}
.plFt{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px;position:sticky;bottom:-22px;background:var(--bg);padding:10px 0 4px}
.plK{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.plK span{background:var(--ice);border-radius:99px;padding:4px 10px;font-size:13px;font-weight:700}
.plM{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:10px}.plM h4{margin:0;font-size:15px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.plM h4 small{color:var(--mut);font-weight:600}
.plF{display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--line);font-size:14px}.plF:first-of-type{border-top:0}
.plF img,.plF .ic{width:44px;height:44px;border-radius:10px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:22px;box-sizing:border-box}
.plF .g{flex:1;min-width:0}.plF small{display:block;color:var(--mut)}.plF input{width:74px;min-height:36px;padding:4px 6px}.plF button{border:0;background:none;color:var(--mut);cursor:pointer;font-size:18px;padding:4px}
.plA{display:flex;gap:8px;align-items:center;padding:4px 0 4px 54px;font-size:13px}.plA img,.plA .ic{width:30px;height:30px;border-radius:8px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:16px}.plA .g{flex:1;min-width:0}.plA input{width:64px;min-height:32px;padding:3px 5px}.plA button{border:0;background:none;color:var(--mut);cursor:pointer;font-size:16px}
.plB .plA input:not([type=checkbox]){width:64px;flex:none;min-height:32px}.plB .plA .g{flex:1 1 auto;min-width:0}.plB .plA .g b{display:inline}
.plAb{border:0;background:none;color:var(--blu);font-weight:700;font-size:13px;cursor:pointer;padding:2px 0 2px 54px}
.plOp,.plDy{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.plOp button,.plDy button{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:5px 12px;font-weight:700;font-size:13px;cursor:pointer;color:inherit;min-height:34px}.plOp button.on,.plDy button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.plDyB{border:1px solid var(--line);border-radius:14px;padding:8px 12px;margin:8px 0;background:var(--ice)}
.pvSel{display:block;margin:4px 0 10px;font-size:13px;color:var(--mut)}.pvSel select{display:block;width:100%;max-width:520px;box-sizing:border-box;margin-top:4px;min-height:48px;border:1.5px solid var(--blu);border-radius:14px;background:var(--bg);color:var(--ink);font:inherit;font-size:16px;font-weight:700;padding:8px 12px;text-overflow:ellipsis;cursor:pointer}
.pvCo{position:relative;display:flex;align-items:center;gap:8px;width:fit-content;max-width:100%;min-height:44px;margin:4px 0 16px;padding:8px 14px;border:1.5px solid color-mix(in srgb,var(--blu) 35%,var(--line));border-radius:16px;background:var(--ice);color:var(--blu2,var(--blu));font:inherit;font-size:14.5px;font-weight:800;text-align:left;cursor:pointer}.pvCo::after{content:"";position:absolute;left:20px;bottom:-7px;width:11px;height:11px;background:inherit;border:solid color-mix(in srgb,var(--blu) 35%,var(--line));border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
.pvD,.pvOp{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 8px}.pvD button,.pvOp button{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:5px 12px;font-weight:700;font-size:13px;cursor:pointer;color:inherit;min-height:34px}.pvD button.on,.pvOp button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.pvG{border:0;background:none;color:inherit;font:inherit;font-size:12px;opacity:.8;cursor:pointer;padding:0 2px;text-decoration:underline dotted}.pvG.on{color:var(--blu);opacity:1;font-weight:700}.pvG s{opacity:.6;font-weight:400}.pvN{display:inline-block;border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;font:inherit;font-size:12.5px;padding:4px 10px;min-height:32px;margin:3px 0 3px 4px;cursor:pointer;white-space:nowrap}.pvGE{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:2px 0 8px 30px;font-size:13px}.pvGE input{width:84px;min-height:36px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;font:inherit;background:var(--bg);color:inherit}.pvGE button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}.pvGE .ok{background:var(--blu);border-color:var(--blu);color:#fff;font-weight:700}.pvGH{display:block;margin-top:6px;color:var(--blu)}.pvGPv{display:block;flex-basis:100%;font-size:13px;color:var(--mut)}.pvGPv b{color:inherit}.pvAsk{display:block;margin-top:8px;padding:10px 12px;border:1.5px solid var(--blu);border-radius:14px;background:color-mix(in srgb,var(--blu) 7%,var(--bg));font-size:13.5px}.pvAsk b{display:block;margin-bottom:6px}.pvAskB{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.pvAskB button{margin:0!important;min-height:42px!important}.pvCd{border-top:1px solid var(--line);padding:4px 0}.pvCd summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center;gap:8px}.pvCd summary::before{content:'›';color:var(--blu);font-size:20px;transition:transform .15s}.pvCd[open] summary::before{transform:rotate(90deg)}.pvCd p{margin:0 0 12px!important}.pvAsk button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 14px;font:inherit;font-weight:700;cursor:pointer;margin-right:6px;min-height:36px}.pvAsk button.ok{background:var(--blu);border-color:var(--blu);color:#fff}.pvDone{display:block;margin-top:8px;color:var(--blu);font-weight:600}.pvA{border:0;background:none;color:var(--blu);font-weight:700;font-size:12px;cursor:pointer;padding:0;margin-left:6px}.mfL .pvL{margin:2px 0 6px 0;display:flex;flex-direction:column;align-items:stretch;gap:4px}.pvL button{display:flex;gap:8px;align-items:center;text-align:left;border:1px solid var(--line);background:var(--bg);border-radius:10px;padding:5px 8px;cursor:pointer;color:inherit;font:inherit;font-size:13px}.pvL .pvX{justify-content:center;color:var(--mut);font-weight:700;border-style:dashed}.pvL button.on{border-color:var(--blu);background:color-mix(in srgb,var(--blu) 8%,var(--bg))}.pvL img,.pvL .ic{width:28px;height:28px;border-radius:7px;object-fit:contain;flex:none}
.plM{padding:0!important;overflow:hidden}.plM.on{border-color:var(--blu)!important}
.plMh{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:11px 14px;cursor:pointer;min-height:56px}
.plMh .t{width:46px;flex:none;font-weight:800;font-size:13px;color:var(--blu2)}.plMh .g{flex:1;min-width:0}.plMh .g b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.plMh small{display:block;color:var(--mut);font-size:12px;font-weight:400}
.plMh .k{text-align:right;font-weight:800;font-size:14px;white-space:nowrap}.plMh .ch{color:var(--mut);transition:transform .2s}.plM.on .plMh .ch{transform:rotate(180deg)}.plMb{padding:0 14px 12px;border-top:1px solid var(--line)}
.plWk{display:flex;align-items:center;gap:8px;background:var(--ice);border-radius:18px;padding:8px;margin:8px 0}.plWk>button{border:0;background:var(--bg);border-radius:12px;min-width:42px;min-height:42px;font-size:20px;font-weight:800;cursor:pointer;color:inherit}.plWk>button:disabled{opacity:.3}
.plWk .g{flex:1;min-width:0;text-align:center}.plWk small{display:block;color:var(--mut);font-size:12px}.plWkM{display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:13px;font-weight:700}.plWkM label{display:flex;align-items:center;gap:4px}.plWkM input{width:58px;min-height:32px;padding:3px 6px}
.plSw{border:1px solid var(--line);border-radius:18px;margin-top:10px;overflow:hidden}.plSw.on{border-color:var(--blu)}.plSw .plS{border:0;border-top:1px solid var(--line);border-radius:0;margin:0}
.plSh{display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;min-height:58px}.plSh img,.plSh .ic{width:42px;height:42px;border-radius:10px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:20px}
.plSh .g{flex:1;min-width:0}.plSh .g b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.plSh small{display:block;color:var(--mut);font-size:12px}.plSh .k{text-align:right;font-weight:800;font-size:14px;max-width:45%}.plSh .k input{width:110px;min-height:34px;padding:4px 8px;text-align:right}.plSh .ch{color:var(--mut)}.plSw.on .plSh .ch{transform:rotate(180deg)}
.plPg{padding:8px 10px!important;margin:6px 0!important}.plPg small{display:inline!important;margin-left:4px}.plPg .g{flex:1 1 0!important}.plPg .g b{font-size:14px}
.plWkM label{flex:0 0 auto!important;display:flex!important;flex-direction:row!important;align-items:center;gap:4px;margin:0!important}.plWkM input{width:58px!important;min-height:32px!important;padding:3px 6px!important}
@media(max-width:600px){.plB .plHd .note{display:none}.plWk small{display:none}.plWk{padding:6px;margin:6px 0}.plStk>p{display:none}.plFt{gap:6px;padding:8px 0 2px}.plFt label{font-size:13px!important}.plFt .btn,.plFt .chip{min-height:40px;padding:6px 14px}.plMh{min-height:52px;padding:9px 12px}}
.plSet{border:1px solid var(--line);border-radius:18px;padding:4px 14px;margin:12px 0}.plSet>summary{font-weight:700;color:var(--blu2);display:flex;align-items:center;gap:8px;cursor:pointer}.plSetMv{margin-left:auto;font-weight:400}
.plPg{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);background:var(--ice2);border-radius:16px;padding:10px 12px;margin:8px 0}.plPg .g{flex:1 1 200px;min-width:0}.plPg small{display:block;color:var(--mut)}
.plNt{white-space:pre-wrap;font-size:13px;color:var(--mut);margin-top:6px}
.mbP{max-width:760px;box-sizing:border-box;background:var(--ice);border-radius:14px;padding:10px 12px;margin:8px 0 10px}.mbP small{color:var(--mut)}.mbH{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;font-size:14px;margin-bottom:4px}.mbH .t{margin-left:auto;display:inline-flex;gap:8px;flex-wrap:wrap;font-size:13px}.mbO{display:block;margin:6px 0 2px;font-weight:700}
.mbF{display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--line);font-size:14px}.mbF img,.mbF .ic{width:34px;height:34px;border-radius:9px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:18px;box-sizing:border-box}.mbF .g{flex:1;min-width:0;overflow-wrap:anywhere}.mbF .g b{display:block;line-height:1.3}.mbF .g small+small:before{content:' · '}.mbP .q{flex:none;font-weight:700;white-space:nowrap}
.mbP summary{cursor:pointer;color:var(--blu);font-weight:700;font-size:13px;padding:8px 0;min-height:36px;box-sizing:border-box}.mbA{margin-left:44px}.mbA summary{padding:2px 0 8px;min-height:30px}.mbA div{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0}.mbN,.mbX{border-top:1px solid var(--line)}.mbN ul{margin:0 0 6px;padding:0;list-style:none}.mbN li{font-size:13px;line-height:1.45;padding:5px 0}.mbN li b,.mbN li span{display:block}.mbN li b+span{color:var(--mut)}
.plSec{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:12px}.plSec h3{margin:0 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.plC{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:10px 12px;margin-top:6px;cursor:pointer;font:inherit}
.plC:hover{border-color:var(--blu)}.plC .g{flex:1;min-width:0}.plC small{display:block;color:var(--mut)}.plC .ar{color:var(--mut);font-size:20px}
.plC img,.plC .ic{width:40px;height:40px;border-radius:9px;object-fit:cover;flex:none;background:var(--ice);display:inline-flex;align-items:center;justify-content:center;font-size:20px}
.plC.now{border-color:var(--blu);background:color-mix(in srgb,var(--blu) 6%,var(--bg))}.plProg{display:inline-block;border-radius:999px;padding:2px 9px;font-weight:800;font-size:13px;margin:4px 0}.plProg.verde{background:#dcf5e3;color:#116b32}.plProg.giallo{background:#fff3bf;color:#7a5b00}.plProg.arancio{background:#ffe1c2;color:#8a4500}.plProg.rosso{background:#ffd9d9;color:#9b1111}
.plTag{font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--blu);color:var(--tx-onacc,#fff);margin-left:6px;vertical-align:middle}
.plTag.old{background:var(--ice);color:var(--mut)}.plTag.del{background:#fdecea;color:var(--tx-err,#c62828)}.plTag.fut{background:#fff4d6;color:var(--tx-warn,#8a5a00)}
.plAct{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.plAct button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 12px;font-weight:700;font-size:13px;cursor:pointer;min-height:34px}.plAct button.danger{color:var(--tx-err,#c62828);border-color:var(--tx-err,#f0c4c0)}.plAct button:hover{border-color:var(--blu)}
#asQ{width:100%;margin-bottom:4px}#asL .plC{margin:6px 0}#asL .plC b,#asL .plTag{overflow-wrap:anywhere}#asL .plTag{display:inline-block}#asL h3{margin:12px 0 4px}.caAsg{margin:8px 0 0}.plMealC{padding:14px}.plMealC b{font-size:16px;overflow-wrap:anywhere}.plMealC small{font-size:14px;margin-top:3px}.plMealC .plMealGo{color:var(--blu);font-weight:700}.plMealC+.btn{margin-top:12px}
.plMealC .plTag,.plMT .plTag{white-space:nowrap;display:inline-block}@media(max-width:560px){.plMealC>.ic{display:none}.plMWb .plFt{position:static}.plMWb .plFt .btn,.plMWb .plFt .chip{flex:1 1 auto}}
.plMd{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 16px;margin:8px 0;background:var(--ice2);border-radius:14px;padding:12px 14px}.plMd dt{font-size:12.5px;color:var(--mut)}.plMd dd{margin:0;font-weight:700;font-size:14.5px;overflow-wrap:anywhere}.plMd .w{grid-column:1/-1}
.plMvR{display:flex;gap:10px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:8px 0;font-size:14px}.plMvR>span{min-width:0;overflow-wrap:anywhere}.plMvR small{display:block;color:var(--mut)}.plMvR .chip{flex:none;min-height:38px}
.plDD{border:1px solid var(--line);border-radius:14px;padding:0 14px;margin-top:8px}.plDD[open]{padding-bottom:12px}.plDD>summary{cursor:pointer;padding:12px 0;list-style-position:outside;margin-left:14px;overflow-wrap:anywhere}.plDD>summary small{display:block;flex:0 0 100%;color:var(--mut);font-size:13px}
.plHi{margin-top:4px}.plHi summary{cursor:pointer;font-weight:700;font-size:14px;color:var(--blu);padding:6px 0}
.plMi{display:block;font-size:11.5px;line-height:1.35;color:var(--mut);margin-top:2px}.plMi b{font-weight:600;color:var(--ink,#0b0d12)}.plVr{display:inline-flex;gap:4px;align-items:center;font-size:12px;color:var(--mut);margin-top:3px}.plVr select{width:auto;min-height:28px;padding:2px 6px;font-size:12px}
.plTot{margin:8px 0 6px}.plStk{position:sticky;top:-20px;z-index:2;background:var(--bg);padding:8px 0;border-bottom:1px solid var(--line)}
@media(max-width:640px){.plStk{top:-16px}.plBar b{font-size:14px}}
.plBar{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.plBar div small{font-size:12px;color:var(--mut)}.plBar b{font-size:16px;display:block}
.plBar i{display:block;height:6px;border-radius:99px;background:var(--ice);overflow:hidden;margin-top:3px}.plBar i em{display:block;height:100%;background:var(--blu)}.plBar i em.ov{background:#e53935}
.plG{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.plG label{font-size:12px;color:var(--mut);display:flex;flex-direction:column;gap:3px}.plG input{min-height:38px}
.plMe{display:grid;grid-template-columns:2fr 1fr repeat(4,1fr) auto;gap:6px;align-items:end}.plMe label{font-size:12px;color:var(--mut);display:flex;flex-direction:column;gap:3px}
.plMe input{min-width:0;min-height:36px;padding:4px 6px}.plMe input[disabled]{background:var(--ice);color:inherit;opacity:1}
.plMx{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0 2px;font-size:13px}.plMx .plMxK{background:var(--ice2);border-radius:99px;padding:4px 10px;font-weight:700}.plMx .plMxR{color:var(--mut)}.plMx .plMxR b{color:inherit}.plMx .off{color:var(--tx-err,#c62828);font-weight:700}
@media(max-width:640px){.plMe{grid-template-columns:1fr 1fr 1fr 1fr}.plMe label:first-child{grid-column:1/-2}.plG{grid-template-columns:1fr 1fr}}
.plMt{width:100%;box-sizing:border-box;min-height:52px;margin-top:6px}
.plB input:not([type=checkbox]),.plB select,.plB textarea{min-height:38px;border:1px solid var(--line);border-radius:10px;padding:6px 10px;font:inherit;box-sizing:border-box;width:100%;background:var(--bg);color:inherit}
.plB .plF input{width:74px}.plB input[disabled]{background:var(--ice);opacity:1}.plB a.chip{text-decoration:none;display:inline-flex;align-items:center}.plNmL{font-weight:700;font-size:13px!important;color:var(--tx,#14213d)!important;margin:8px 0 2px}.plNmL small{font-weight:400}.plNmL input{font-size:16px!important;font-weight:600}.plLb{display:block;font-size:12px;color:var(--mut);margin-top:8px}
.plS{display:grid;grid-template-columns:64px 1fr auto;gap:10px;align-items:start;border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:10px}
.plS .ph{width:64px;height:64px;border-radius:12px;object-fit:contain;background:#fff;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:30px;box-sizing:border-box}
.plS .fl{display:grid;grid-template-columns:1fr 1fr;gap:6px}.plS .fl label{font-size:12px;color:var(--mut);display:flex;flex-direction:column;gap:3px}.plS .fl .full{grid-column:1/-1}
.plS .lk{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px}
@media(max-width:560px){.plS{grid-template-columns:52px 1fr auto}.plS .ph{width:52px;height:52px}.plS .fl{grid-template-columns:1fr}}
.plBr{display:flex;gap:6px;overflow-x:auto;padding:4px 0 8px;scrollbar-width:thin}.plBr button{flex:none;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font-weight:700;cursor:pointer}
.plBr button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.plR{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:8px 10px;margin-top:6px;cursor:pointer;font:inherit}
.plR img,.plR .ic{width:48px;height:48px;border-radius:10px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:22px;box-sizing:border-box}
.plR .g{flex:1;min-width:0}.plR small{display:block;color:var(--mut)}
.plR .dyTh{width:48px;height:48px;border-radius:10px;flex:none}
.plSrch{margin:10px 0 4px}
.plSrchRow{display:flex;gap:6px;flex-wrap:wrap}.plSrchRow input{flex:1;min-width:200px}.plSrchRow select{width:auto;min-height:44px}
.plQSec{font-size:13px;font-weight:700;margin:12px 0 4px;color:var(--mut)}
.plQIt{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:8px 10px;margin-top:6px;cursor:pointer;font:inherit}
.plQIt .g{flex:1;min-width:0}.plQIt small{display:block;color:var(--mut)}
.plQIt img,.plQIt .dyTh{width:40px;height:40px;border-radius:8px;object-fit:cover;flex:none}
.plQIt.plQHi{border-color:var(--blu);background:color-mix(in srgb,var(--blu) 9%,var(--bg));outline:2px solid color-mix(in srgb,var(--blu) 35%,transparent)}
.plQIt .plStar{border:0;background:none;font-size:20px;cursor:pointer;color:var(--mut);padding:4px;flex:none}.plQIt .plStar.on{color:#f0a020}
.plF .plStar{border:0;background:none;font-size:18px;cursor:pointer;color:var(--mut);padding:2px}.plF .plStar.on{color:#f0a020}
.plPreB{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:3px 10px;font-size:12px;font-weight:700;cursor:pointer;color:inherit;min-height:30px}.plPreB.on{border-color:#f0a020;background:#fff8e6;color:#8a5a00}
.plQHint{font-size:12px;color:var(--mut);margin-top:4px}
@keyframes plFlashK{0%,60%{background:#fff3c4;outline:2px solid #f0b429}100%{background:transparent;outline:2px solid transparent}}
.plFlash{animation:plFlashK 2.6s ease;border-radius:10px}
.plGrp{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 2px 52px;font-size:13px;color:var(--mut)}
.plGrp select{width:auto;min-height:34px}
.plVSrch{display:flex;gap:8px;align-items:center;margin:4px 0 10px}.plVSrch input{flex:1;min-width:0}
.plVr small{display:block;color:var(--mut);font-size:11px}
.plW{border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin-top:8px;display:flex;gap:10px;align-items:flex-start}
.plW img,.plW .ic,.tr-th,.plSq{width:56px;height:42px;border-radius:8px;object-fit:cover;flex:none;background:var(--ice);display:inline-flex;align-items:center;justify-content:center;font-size:20px}
.tr-th{width:44px;height:33px;font-size:16px}
.plSq{padding:0;border:0;overflow:hidden;cursor:pointer;position:relative}.plSq video,.plSq .xvY{width:100%;height:100%}.plW .g{flex:1;min-width:0}.plW small{display:block;color:var(--mut)}
.plTb{width:100%;border-collapse:collapse;font-size:13px}.plTb th,.plTb td{border-bottom:1px solid var(--line);padding:4px 6px;text-align:left}
.mfL{display:flex;flex-direction:column;gap:4px;margin-top:6px}.mfL div{display:flex;gap:8px;align-items:center;font-size:14px}.mfL img,.mfL .ic{width:32px;height:32px;border-radius:8px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:16px;box-sizing:border-box}
.mfL small{color:var(--mut)}
.dyO{z-index:97}.tr-ov{z-index:96}`;
  document.head.appendChild(css);

  /* ---------- utilità ---------- */
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/); return m ? m[1] : ''; };
  const drId = u => { const m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/); return m ? m[1] : ''; };
  function exThumb(e) { // stessa logica di EXLIB.thumb: miniatura del video o immagine del link
    if (!e) return '';
    for (const u of [e.video_url, ...(e.videos || [])]) { if (!u) continue; const y = ytId(u); if (y) return `https://i.ytimg.com/vi/${y}/mqdefault.jpg`; const d = drId(u); if (d) return `https://drive.google.com/thumbnail?id=${d}&sz=w400`; }
    const l = (e.links || []).find(l => l && l.image); return l ? l.image : '';
  }
  const thumbEx = e => { try { return (window.EXLIB && EXLIB.thumb ? EXLIB.thumb(e) : '') || exThumb(e); } catch (x) { return exThumb(e); } };
  const foodIco = x => window.FOODICO ? FOODICO(x) : '🍽️';
  const img = (src, ico, cls) => src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer"${cls ? ` class="${cls}"` : ''} onerror="this.outerHTML='<span class=&quot;ic ${cls || ''}&quot;>${ico}</span>'">` : `<span class="ic ${cls || ''}">${ico}</span>`;
  const linkOf = i => i.link || (String(i.why || '').match(/https?:\/\/[^\s"<>]+/) || [])[0] || '';
  const whyTxt = i => String(i.why || '').replace(/(Link:\s*)?https?:\/\/[^\s"<>]+/g, '').trim();
  function overlay(html, cls, guard) { // guard: chiede conferma prima di chiudere toccando fuori (editor con modifiche)
    const o = document.createElement('div'); o.className = 'plO'; if (guard) o.__ocGuard = guard; /* outclose.js: se il modulo vede modifiche, la conferma la fa lui */ o.innerHTML = `<div class="plB ${cls || ''}">${html}</div>`; document.body.appendChild(o);
    o.addEventListener('click', async e => { const g = typeof guard === 'function' ? guard() : guard; if (e.target.closest('[data-plx]')) return o.remove(); if (e.target === o) { if (!g || await plConfirm('Modifiche non salvate', 'Ci sono modifiche non salvate: se chiudi ora, le perdi.', 'Chiudi senza salvare')) o.remove(); } }); return o;
  }
  function plConfirm(title, body, okLabel) { // conferma in-app (il confirm() nativo in alcune sessioni viene annullato in automatico)
    return new Promise(res => {
      const o = overlay(`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="plActs" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" data-c="no">Annulla</button><button type="button" class="btn" data-c="ok" style="background:#c62828;border-color:var(--tx-err,#c62828)">${esc(okLabel || 'Conferma')}</button></div>`);
      o.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (e.target === o) { o.remove(); return res(false); } if (!b) return; o.remove(); res(b.dataset.c === 'ok'); });
    });
  }
  // alimenti di un pasto; quelli importati da Coach Plus hanno solo { n, g } senza valori nutrizionali
  const foodsOf = m => { if (!m || !Array.isArray(m.foods)) return []; m.foods.forEach(x => { if (!x.name && x.n) x.name = x.n; }); return m.foods; };
  const isU = x => x && x.u && !/^(g|ml)$/i.test(x.u) && x.q != null && x.q !== ''; // quantità a unità (pz, cucchiaio…) con valori per unità
  const hasVal = x => x && (isU(x) ? x.kcal_u != null && x.kcal_u !== '' && isFinite(+x.kcal_u) : x.kcal != null && x.kcal !== '' && isFinite(+x.kcal));
  const fVal = x => { if (isU(x)) { const q = +x.q || 0; return { kcal: (+x.kcal_u || 0) * q, p: (+x.p_u || 0) * q, c: (+x.c_u || 0) * q, f: (+x.f_u || 0) * q }; } const k = (+x.g || 0) / 100; return { kcal: (+x.kcal || 0) * k, p: (+x.p || 0) * k, c: (+x.c || 0) * k, f: (+x.f || 0) * k }; };
  const fmtN = v => { const r = Math.round(v * 4) / 4; return String(r).replace('.', ','); };
  const qty = (x, r) => { r = r || 1; if (isU(x)) return fmtN((+x.q || 0) * r) + ' ' + x.u; const g = (+x.g || 0) * r; return (r === 1 ? Math.round(g) : Math.round(g / 5) * 5) + (/^ml$/i.test(x.u || '') ? ' ml' : ' g'); };
  const allVal = m => { const F = foodsOf(m); return F.length > 0 && F.every(hasVal); };
  const fTot = L => L.reduce((a, x) => { const v = fVal(x); a.kcal += v.kcal; a.p += v.p; a.c += v.c; a.f += v.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
  const fLine = x => { if (!hasVal(x)) return 'valori da completare: tocca ⇄ e scegli il prodotto'; const v = fVal(x); return `${R(v.kcal)} kcal · ${R1(v.p)} P · ${R1(v.c)} C · ${R1(v.f)} G`; };
  // varianti equivalenti: stessa quantità di kcal (o del nutriente scelto dal coach), grammi arrotondati a 0 o 5, pezzi a mezzo
  const REFS = [['kcal', 'calorie'], ['p', 'proteine'], ['c', 'carboidrati'], ['f', 'grassi'], ['fiber', 'fibre'], ['ca', 'calcio'], ['fe', 'ferro'], ['mg', 'magnesio'], ['k', 'potassio'], ['zn', 'zinco'], ['vitc', 'vitamina C'], ['vitd', 'vitamina D'], ['b12', 'vitamina B12'], ['omega3', 'omega 3'], ['phos', 'fosforo'], ['se', 'selenio'], ['cu', 'rame'], ['b1', 'vitamina B1'], ['b2', 'vitamina B2'], ['b3', 'vitamina B3 (niacina)'], ['b6', 'vitamina B6'], ['fol', 'folati'], ['vita', 'vitamina A'], ['vite', 'vitamina E'], ['sodium', 'sodio'], ['sugar', 'zuccheri']];
  // micronutrienti di ogni alimento per la quantità scelta (per 100 g dal database: CREA, Open Food Facts o alimento creato a mano)
  const MICL = [['fiber', 'Fibre', 'g'], ['sugar', 'Zuccheri', 'g'], ['satfat', 'Grassi saturi', 'g'], ['chol', 'Colesterolo', 'mg'], ['sodium', 'Sodio', 'mg'], ['salt', 'Sale', 'g'], ['k', 'Potassio', 'mg'], ['ca', 'Calcio', 'mg'], ['mg', 'Magnesio', 'mg'], ['phos', 'Fosforo', 'mg'], ['fe', 'Ferro', 'mg'], ['zn', 'Zinco', 'mg'], ['cu', 'Rame', 'mg'], ['se', 'Selenio', 'µg'],
    ['b1', 'Vit. B1', 'mg'], ['b2', 'Vit. B2', 'mg'], ['b3', 'Vit. B3', 'mg'], ['b6', 'Vit. B6', 'mg'], ['b12', 'Vit. B12', 'µg'], ['fol', 'Folati', 'µg'], ['vitc', 'Vit. C', 'mg'], ['vita', 'Vit. A', 'µg'], ['vitd', 'Vit. D', 'µg'], ['vite', 'Vit. E', 'mg'], ['omega3', 'Omega 3', 'g']];
  const fmtM = v => { const a = Math.abs(v); return String(a >= 100 ? Math.round(v) : a >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100).replace('.', ','); };
  const micLine = x => { if (!x || !hasVal(x)) return ''; const L = MICL.map(([k, l, u]) => { const v = refVal(x, k); return isFinite(v) ? `${l} <b>${fmtM(v)}</b> ${u}` : ''; }).filter(Boolean);
    return L.length ? L.join(' · ') + (x.src === 'crea' ? ' · <i>CREA</i>' : '') : '<i>micronutrienti non indicati da questo prodotto</i>'; };
  const MAC = ['kcal', 'p', 'c', 'f'];
  const per1 = (x, ref) => { if (MAC.includes(ref)) return isU(x) ? +x[ref + '_u'] : +x[ref]; const v = (x.micro || {})[ref] != null ? x.micro[ref] : x[ref]; return v == null || v === '' ? NaN : +v; };
  const refVal = (x, ref) => { if (MAC.includes(ref)) return hasVal(x) ? fVal(x)[ref] : NaN; const pv = per1(x, ref); return isFinite(pv) ? (isU(x) ? pv * (+x.q || 0) : pv * (+x.g || 0) / 100) : NaN; };
  const r5 = g => Math.max(5, Math.round(g / 5) * 5), rQ = q => Math.max(.5, Math.round(q * 2) / 2);
  function eqAlt(base, y, ref) {
    const v = refVal(base, ref), pv = per1(y, ref);
    if (!(v > 0) || !(pv > 0)) return ref !== 'kcal' ? eqAlt(base, y, 'kcal') : false;
    if (isU(y)) y.q = rQ(v / pv); else y.g = r5(v / pv * 100); return true;
  }
  function scaleOpt(o, m, ref) { // l'opzione del pasto si adegua all'opzione A sul riferimento scelto
    const sum = L => L.reduce((a, x) => a + (refVal(x, ref) || 0), 0), A = foodsOf(m), B = foodsOf(o);
    const okR = A.length && B.length && A.every(x => isFinite(refVal(x, ref))) && B.every(x => isFinite(refVal(x, ref)));
    if (!okR) return ref !== 'kcal' ? scaleOpt(o, m, 'kcal') : false;
    const ta = sum(A), tb = sum(B); if (!(ta > 0) || !(tb > 0)) return false; const f = ta / tb;
    B.forEach(x => { if (isU(x)) x.q = rQ((+x.q || 0) * f); else x.g = r5((+x.g || 0) * f); }); optTot(o); return true;
  }
  const optTot = o => { if (!allVal(o)) return o; const t = fTot(foodsOf(o)); o.kcal = R(t.kcal); o.p = R(t.p); o.c = R(t.c); o.f = R(t.f); o.fk = o.kcal; return o; };

  /* ---------- viste in sola lettura ---------- */
  const weeksHtml = P => P.nweeks > 1 && Array.isArray(P.weeks) ? `<h3>Settimane</h3><div style="overflow:auto"><table class="plTb"><tr><th>Sett.</th><th>Kcal</th><th>P</th><th>C</th><th>G</th></tr>${P.weeks.map((w, k) => `<tr><td>${k + 1}${w.brk ? ' · pausa' : ''}</td><td>${R(w.kcal)}</td><td>${R(w.p)}</td><td>${R(w.c)}</td><td>${R(w.f)}</td></tr>`).join('')}</table></div>` : '';
  function mealHtml(P) {
    if (!P) return '<p class="note">Nessun piano.</p>';
    const head = `<div class="plK"><span>${R(P.kcal)} kcal</span><span>P ${R(P.p)} g</span><span>C ${R(P.c)} g</span><span>G ${R(P.f)} g</span>${P.nweeks > 1 ? `<span>${P.nweeks} settimane${P.start ? ' dal ' + fmtD(P.start) : ''}</span>` : ''}${P.mode === 'macros' ? '<span>Solo macro</span>' : ''}${P.src === 'coachplus' ? '<span>Da Coach Plus</span>' : ''}</div>${P.note ? `<div class="plNt">${esc(P.note)}</div>` : ''}`;
    if (P.mode === 'macros') return head + '<p class="note">Il cliente vede solo i totali del giorno e compone i pasti nel Diario.</p>';
    const fRow = x => `<div class="plF">${img(x.img, foodIco(x))}<div class="g"><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${qty(x)}${hasVal(x) ? ' · ' + fLine(x) : ''}${x.ing ? ' · ' + esc(x.ing) : ''}</small></div></div>${(x.alts || []).map(y => `<div class="plA">${img(y.img, foodIco(y))}<span class="g">oppure <b>${esc(y.name)}</b>${y.brand ? ' · ' + esc(y.brand) : ''} · ${qty(y)}</span></div>`).join('')}`;
    const mealsOf = L => (L || []).map(m => { const F = foodsOf(m);
      return `<div class="plM"><h4><span>${esc(m.t ? m.t + ' · ' : '')}${esc(m.n || 'Pasto')}</span><small>${R(m.kcal)} kcal · P ${R(m.p)} · C ${R(m.c)} · G ${R(m.f)}</small></h4>
        ${(m.opts || []).length ? '<small class="note">Opzione A</small>' : ''}${F.map(fRow).join('')}
        ${m.note ? `<div class="plNt">${esc(m.note)}</div>` : ''}${(m.opts || []).map((o, k) => `<div style="margin-top:8px"><small class="note">Opzione ${'BCDEFGH'[k] || k + 2}${o.n ? ': ' + esc(o.n) : ''}${o.kcal ? ' · ' + R(o.kcal) + ' kcal' : ''}</small>${foodsOf(o).map(fRow).join('')}${o.note ? `<div class="plNt">${esc(o.note)}</div>` : ''}</div>`).join('')}</div>`; }).join('');
    const meals = Array.isArray(P.days) && P.days.length > 1 ? P.days.map(d => `<h3>${esc(d.n || 'Giornata')}${d.kcal || d.p ? ` <small class="note">${R(d.kcal || (+d.p * 4 + +d.c * 4 + +d.f * 9))} kcal · P ${R(d.p)} · C ${R(d.c)} · G ${R(d.f)}</small>` : ''}</h3>${d.note ? `<div class="plNt">${esc(d.note)}</div>` : ''}${mealsOf(d.meals)}`).join('') : mealsOf(P.meals);
    const wk = weeksHtml(P);
    return head + (meals || '<p class="note">Nessun pasto.</p>') + wk;
  }
  /* r354 (Davide 28/12): il pasto previsto dentro il diario del cliente, come nel piano alimentare: una riga per alimento con la quantità,
     alternative, altre opzioni e note chiuse finché non si toccano. o: { kcal, macro, opt (opzione scelta dal cliente) } */
  const noteLines = t => String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => { const k = /^([^:.]{2,60}):\s*(.*)$/.exec(x); return k && !/https?$/i.test(k[1]) ? `<li><b>${esc(k[1])}</b>${k[2] ? `<span>${esc(k[2])}</span>` : ''}</li>` : `<li><span>${esc(x)}</span></li>`; }).join('');
  function mealBrief(m, o) {
    o = o || {}; const L = [m, ...(m.opts || [])], on = L[o.opt || 0] ? o.opt || 0 : 0, r = m.fk && m.kcal && Math.abs(m.kcal / m.fk - 1) > .02 ? m.kcal / m.fk : 1;
    const nm = (x, k) => k ? x.n || 'Opzione ' + ('ABCDEFGHIJKLMNOP'[k] || k + 1) : 'Opzione A';
    const row = x => { const A = x.alts || [], v = hasVal(x) ? fVal(x) : null;
      return `<div class="mbF">${img(x.img, foodIco(x))}<div class="g"><b>${esc(x.name || x.n)}</b>${x.brand ? `<small>${esc(x.brand)}</small>` : ''}${o.kcal && v ? `<small>${R(v.kcal * r)} kcal</small>` : ''}</div><span class="q">${qty(x, r)}</span></div>${A.length ? `<details class="mbA"><summary>${A.length === 1 ? '1 alternativa' : A.length + ' alternative'}</summary>${A.map(y => `<div><span>${esc(y.name || y.n)}${y.brand ? ' · ' + esc(y.brand) : ''}</span><span class="q">${qty(y, r)}</span></div>`).join('')}</details>` : ''}`; };
    const body = (x, k) => foodsOf(x).map(row).join('') + (x.note ? `<details class="mbN"${foodsOf(x).length ? '' : ' open'}><summary>Note ${k ? 'dell\'opzione' : 'del pasto'}</summary><ul>${noteLines(x.note)}</ul></details>` : '');
    const tot = [o.kcal && m.kcal ? `<b>${R(m.kcal)} kcal</b>` : '', ...(o.macro ? [['P', m.p], ['C', m.c], ['G', m.f]].map(([l, v]) => `<span>${l} ${R(v)} g</span>`) : [])].filter(Boolean).join('');
    const rest = L.map((x, k) => [x, k]).filter(z => z[1] !== on);
    return `<div class="mbP"><div class="mbH"><b>Previsto dal piano</b>${o.tag ? `<small>${esc(o.tag)}</small>` : ''}<span class="t">${tot}</span></div>${rest.length ? `<small class="mbO">${esc(nm(L[on], on))}${o.chosen ? ' · scelta dal cliente' : ''}</small>` : ''}${body(L[on], on) || '<p class="note">Nessun alimento indicato in questo pasto.</p>'}${rest.length ? `<details class="mbX"><summary>${rest.length === 1 ? 'Altra opzione del piano' : 'Altre ' + rest.length + ' opzioni del piano'}</summary>${rest.map(([x, k]) => `<small class="mbO">${esc(nm(x, k))}${o.kcal && x.kcal ? ' · ' + R(x.kcal) + ' kcal' : ''}</small>${body(x, k)}`).join('')}</details>` : ''}</div>`;
  }
  function suppHtml(P) {
    if (!P) return '<p class="note">Nessun protocollo.</p>';
    return `${P.nweeks > 1 ? `<div class="plK"><span>${P.nweeks} settimane${P.start ? ' dal ' + fmtD(P.start) : ''}</span></div>` : ''}${(P.items || []).map(i => { const l = linkOf(i), w = whyTxt(i);
      return `<div class="plW">${img(i.img, '💊')}<div class="g"><b>${esc(i.name)}</b>${i.brand ? ' · ' + esc(i.brand) : ''}${i.variant ? ' · ' + esc(i.variant) : ''}<small>${esc([i.dose, i.timing].filter(Boolean).join(' · '))}</small>${w ? `<small>${esc(w)}</small>` : ''}${l ? `<a href="${esc(l)}" target="_blank" rel="noopener" class="chip" style="display:inline-block;margin-top:4px">Apri il prodotto</a>` : ''}${(i.alts || []).map(y => `<small>oppure ${esc(y.name)}${y.brand ? ' · ' + esc(y.brand) : ''}${y.link ? ` · <a href="${esc(y.link)}" target="_blank" rel="noopener">link</a>` : ''}</small>`).join('')}</div></div>`; }).join('') || '<p class="note">Protocollo vuoto.</p>'}
      ${P.note ? `<div class="plNt">${esc(P.note)}</div>` : ''}`;
  }
  function wkHtml(W, EXM) {
    if (!W) return ''; let hB = null;
    return `<div class="plK">${W.weeks > 1 ? `<span>${W.weeks} settimane</span>` : ''}${W.start_date ? `<span>dal ${fmtD(W.start_date)}</span>` : ''}<span>${(W.items || []).length} esercizi</span>${W.archived ? '<span>Archiviata</span>' : ''}</div>${W.note ? `<div class="plNt">${esc(W.note)}</div>` : ''}
      ${(W.items || []).map((i, k) => { const e = EXM[i.ex] || { name: 'Esercizio #' + i.ex }, th = thumbEx(e);
        const pm = ['load', 'rpe', 'rir', 'pct', 'tut', 'time', 'dist', 'hr', 'vel'].filter(x => i[x] !== '' && i[x] != null).map(x => ({ load: 'kg ', rpe: 'RPE ', rir: 'RIR ', pct: '% ', tut: 'TUT ', time: 'tempo ', dist: 'dist. ', hr: 'FC ', vel: 'vel. ' }[x]) + i[x]);
        return `${window.BLK ? BLK.headHtml((hB = hB || BLK.heads(W.items))[k]) : ''}<div class="plW" data-dck="ex:${e.id || i.ex}">${(window.EXLIB && EXLIB.prevHtml && EXLIB.prevHtml(e)) ? `<button type="button" class="plSq" data-xvp="${e.id}" aria-label="Guarda il video di ${esc(e.name)}" title="Guarda il video">${EXLIB.prevHtml(e)}</button>` : img(th, '🏋️')}<div class="g"><b>${k + 1}. ${esc(e.name)}</b><small>${esc(i.sets)} × ${esc(i.reps)}${i.rest ? ' · recupero ' + esc(i.rest) + ' s' : ''}${pm.length ? ' · ' + esc(pm.join(' · ')) : ''}</small>${i.note ? `<small>${esc(i.note)}</small>` : ''}</div></div>`; }).join('')}`;
  }

  /* ---------- Alimentazione nella scheda cliente (Davide 23/12): solo titolo e specifiche brevi; un clic apre la finestrella
     con il piano attuale completo e i piani precedenti (inizio, fine, spostamenti, organizzazione). Sola lettura su plan_history. ---------- */
  const dN = s => { const d = s ? new Date(/^\d{4}-\d\d-\d\d$/.test(s) ? s + 'T12:00:00' : s) : null; return d && !isNaN(d) ? d : null; };
  const dT = P => dN(P && P.start), dE = P => { const s = dT(P); return s ? new Date(s.getTime() + Math.max(1, P.nweeks | 0) * 7 * 864e5 - 864e5) : null; };
  const nWk = P => { const n = Math.max(1, P.nweeks | 0); return n + (n === 1 ? ' settimana' : ' settimane'); };
  const daysOf = P => Array.isArray(P.days) && P.days.length > 1 ? P.days : [];
  const nMeals = P => { const n = (P.meals || []).length; return n + (n === 1 ? ' pasto' : ' pasti'); };
  const mealOrg = P => P.mode === 'macros' ? 'solo macro' : daysOf(P).length ? daysOf(P).length + ' giornate' : nMeals(P);
  const mealMac = P => [P.kcal != null ? R(P.kcal) + ' kcal' : '', P.p != null ? `P ${R(P.p)} C ${R(P.c)} G ${R(P.f)}` : ''].filter(Boolean).join(' · ');
  // il nome del cliente davanti al titolo è un doppione dentro la sua scheda: si toglie solo a schermo
  const mealTitle = (P, name) => { const t = String(P.name || '').trim(), n = String(name || '').trim(); if (n && t.toLowerCase().startsWith(n.toLowerCase())) { const r = t.slice(n.length); if (/^\s*[-–—|·:]\s*\S/.test(r)) return r.replace(/^\s*[-–—|·:]\s*/, ''); } return t || 'Piano senza titolo'; };
  function mealState(P) {
    if (P.off) return ['old', 'Disattivato']; const s = dT(P); if (!s) return ['', 'Attivo'];
    const st = window.PROG && PROG.planInfo ? PROG.planInfo(P.start, P.nweeks || 1).state : 'now'; return st === 'future' ? ['fut', 'Programmato'] : st === 'done' ? ['old', 'Concluso'] : ['', 'In corso'];
  }
  function mealCard(P, name) {
    const [c, l] = mealState(P), s = dT(P);
    return `<button type="button" class="plC plMealC${P.off ? '' : ' now'}" data-mealwin><span class="ic">🍽️</span><span class="g"><b>${esc(mealTitle(P, name))}</b><span class="plTag ${c}">${l}</span><small>${esc([mealMac(P), mealOrg(P)].filter(Boolean).join(' · '))}</small>${s ? `<small>dal ${fmtD(s)} al ${fmtD(dE(P))}</small>` : ''}<small class="plMealGo">Apri piano completo e piani precedenti</small></span><span class="ar" aria-hidden="true">›</span></button>`;
  }
  // cosa è cambiato tra due versioni dello stesso piano
  function mealDiff(a, b) {
    const L = [], sa = dT(a), sb = dT(b), da = daysOf(a).map(d => d.n || 'Giornata'), db = daysOf(b).map(d => d.n || 'Giornata');
    if (!sa && sb) L.push('Inizio impostato al ' + fmtD(sb)); else if (sa && !sb) L.push('Data di inizio tolta (era ' + fmtD(sa) + ')'); else if (sa && +sa !== +sb) L.push(`Inizio spostato dal ${fmtD(sa)} al ${fmtD(sb)}`);
    if (Math.max(1, a.nweeks | 0) !== Math.max(1, b.nweeks | 0)) L.push(`Durata da ${nWk(a)} a ${nWk(b)}`);
    if (!a.off && b.off) L.push('Disattivato'); if (a.off && !b.off) L.push('Riattivato');
    if (R(a.kcal) !== R(b.kcal)) L.push(`Calorie da ${R(a.kcal)} a ${R(b.kcal)} kcal`);
    const add = db.filter(x => !da.includes(x)), rem = da.filter(x => !db.includes(x));
    if (add.length) L.push('Giornate aggiunte: ' + add.join(', ')); if (rem.length) L.push('Giornate tolte: ' + rem.join(', '));
    if (!add.length && !rem.length && !same(da, db)) L.push('Giornate riordinate');
    if (!add.length && !rem.length && !same([a.meals, a.days], [b.meals, b.days])) L.push('Pasti o alimenti modificati');
    return L.length ? L : ['Dettagli del piano aggiornati'];
  }
  // versioni in ordine di tempo → piani: versioni vicine con lo stesso titolo sono lo stesso piano
  function mealPeriods(H, cur) {
    const V = H.slice().sort((a, b) => a.id - b.id).map(x => ({ at: x.created_at, P: x.plan || {} }));
    const lastV = V[V.length - 1]; if (cur && !(lastV && same(lastV.P, cur.plan))) V.push({ at: cur.updated_at, P: cur.plan });
    const key = P => String(P.name || '').toLowerCase().replace(/\s+/g, ' ').trim(), G = []; let g = null;
    V.forEach(v => {
      if (v.P.deleted) { if (g) { g.end = v.at; g.why = 'eliminato'; } g = null; return; }
      if (!g || g.key !== key(v.P)) { if (g) { g.end = v.at; g.why = 'sostituito'; } g = { key: key(v.P), from: v.at, vers: [] }; G.push(g); }
      const pr = g.vers[g.vers.length - 1]; g.vers.push({ at: v.at, P: v.P, ch: pr ? mealDiff(pr.P, v.P) : ['Piano assegnato' + (dT(v.P) ? `, inizio ${fmtD(dT(v.P))}, ${nWk(v.P)}` : '')] }); g.P = v.P;
    });
    if (cur && g) g.cur = true;
    return G.reverse();
  }
  function mealDates(g) {
    const P = g.P, s = dT(P), e = dE(P), x = g.end ? new Date(g.end) : null, off = P.off && P.offAt ? new Date(P.offAt) : null, stop = off || x;
    const st = s ? fmtD(s) : 'non impostato, assegnato il ' + fmtD(g.from);
    const why = off ? 'disattivato' : g.why;
    if (!stop) return [st, e ? fmtD(e) + ' (prevista)' : 'senza scadenza'];
    if (s && stop < new Date(s.getFullYear(), s.getMonth(), s.getDate())) return [fmtD(s) + ' (previsto)', `mai iniziato, ${why} il ${fmtD(stop)}`];
    return [st, e && e < stop && fmtD(e) !== fmtD(stop) ? `${fmtD(e)}, poi ${why} il ${fmtD(stop)}` : `${fmtD(stop)} (${why}${e && fmtD(e) !== fmtD(stop) ? ', prevista ' + fmtD(e) : ''})`];
  }
  function mealInfo(g, gi) {
    const P = g.P, D = daysOf(P), [a, b] = mealDates(g), mv = g.vers.slice(1).reverse();
    return `<dl class="plMd"><div><dt>Inizio</dt><dd>${esc(a)}</dd></div><div><dt>Fine</dt><dd>${esc(b)}</dd></div>${dT(P) ? `<div><dt>Durata</dt><dd>${nWk(P)}</dd></div>` : ''}<div><dt>Valori</dt><dd>${esc(mealMac(P) || 'non indicati')}</dd></div>
      <div class="w"><dt>Organizzazione</dt><dd>${esc(D.length ? D.map(d => d.n || 'Giornata').join(' · ') : mealOrg(P))}</dd></div></dl>
      <details class="plHi plMv"><summary data-noic>Spostamenti e modifiche (${mv.length})</summary>${mv.concat(g.vers[0]).map(v => `<div class="plMvR"><span><b>${fmtDT(v.at)}</b><small>${v.ch.map(esc).join('<br>')}</small></span><button type="button" class="chip" data-mv="${gi}:${g.vers.indexOf(v)}">Vedi</button></div>`).join('')}</details>`;
  }
  function mealDaysHtml(P) { // contenuto completo: una riga apribile per giornata
    const D = daysOf(P); if (!D.length || P.mode === 'macros') return mealHtml(P);
    return (P.note ? `<div class="plNt">${esc(P.note)}</div>` : '') + D.map((d, k) => { const kc = R(d.kcal || (+d.p * 4 + +d.c * 4 + +d.f * 9));
      return `<details class="plDD"${k ? '' : ' open'}><summary data-noic><b>${esc(d.n || 'Giornata')}</b><small>${kc ? kc + ' kcal · ' : ''}${nMeals(d)}</small></summary>${mealHtml({ kcal: kc, p: d.p, c: d.c, f: d.f, note: d.note, meals: d.meals })}</details>`; }).join('') + weeksHtml(P);
  }
  async function mealWindow(cid, name) {
    const { sb } = dc(); if (!sb || !cid) return;
    const o = overlay(`<div class="plHd"><h2>Alimentazione · ${esc(name || 'cliente')}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div><div id="plMW"><p class="note">Carico il piano e lo storico…</p></div>`, 'plMWb');
    o.setAttribute('data-nosearch', ''); const B = o.querySelector('#plMW'); let tab = 'now', G = [], cur = null, hErr = false;
    const load = async () => {
      B.innerHTML = '<p class="note">Carico il piano e lo storico…</p>';
      let m, h; try { [m, h] = await Promise.all([sb.from('meal_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle(),
        sb.from('plan_history').select('id,plan,created_at').eq('client_id', cid).eq('kind', 'meal').order('id', { ascending: false }).limit(400)]); } catch (e) { m = { error: e }; }
      if (!o.isConnected) return;
      if (!m || m.error) { B.innerHTML = '<p class="note">Non riesco a leggere il piano adesso.</p><button type="button" class="btn" data-mw="retry">Riprova</button>'; return; }
      cur = m.data && m.data.plan ? m.data : null; hErr = !h || !!h.error; G = mealPeriods(hErr ? [] : h.data || [], cur); if (!cur) tab = 'old'; draw();
    };
    function draw() {
      const now = G.find(g => g.cur), old = G.filter(g => !g.cur), idx = g => G.indexOf(g);
      const tabs = `<div class="plDy" role="tablist" aria-label="Piani alimentari"><button type="button" role="tab" aria-selected="${tab === 'now'}" data-mw="now" class="${tab === 'now' ? 'on' : ''}">Piano attuale</button><button type="button" role="tab" aria-selected="${tab === 'old'}" data-mw="old" class="${tab === 'old' ? 'on' : ''}">Piani precedenti (${hErr ? '?' : old.length})</button></div>`;
      const st = now && mealState(now.P);
      B.innerHTML = tabs + (tab === 'now'
        ? now ? `<h3 class="plMT">${esc(mealTitle(now.P, name))}<span class="plTag ${st[0]}">${st[1]}</span></h3>${mealInfo(now, idx(now))}<h3>Contenuto del piano</h3>${mealDaysHtml(now.P)}` : '<p class="note">Nessun piano alimentare attivo.</p>'
        : hErr ? '<p class="note">Non riesco a leggere i piani precedenti adesso.</p><button type="button" class="btn" data-mw="retry">Riprova</button>'
          : old.length ? old.map(g => `<details class="plDD plOld"><summary data-noic><b>${esc(mealTitle(g.P, name))}</b><small>${esc(mealDates(g).join(' → '))}</small><small>${esc([mealMac(g.P), mealOrg(g.P)].filter(Boolean).join(' · '))}</small></summary>${mealInfo(g, idx(g))}<button type="button" class="btn ghost" data-mv="${idx(g)}:${g.vers.length - 1}">Vedi il piano completo</button></details>`).join('') : '<p class="note">Nessun piano precedente registrato in Meridian.</p>')
        + `<div class="plFt"><button type="button" class="chip" data-mw="pl">Storico completo e ripristino</button>${now && tab === 'now' ? `<button type="button" class="btn ghost" data-mv="${idx(now)}:${now.vers.length - 1}">Cerca nel piano</button>` : ''}<button type="button" class="btn" data-mw="edit">${cur ? 'Modifica piano alimentare' : 'Crea piano alimentare'}</button></div>`;
    }
    o.addEventListener('click', e => {
      const v = e.target.closest('[data-mv]'), w = e.target.closest('[data-mw]');
      if (v) { const [gi, vi] = v.dataset.mv.split(':'), g = G[+gi], x = g && g.vers[+vi]; if (!x) return; const isNow = g.cur && +vi === g.vers.length - 1;
        return view(mealTitle(x.P, name) + (isNow ? '' : ' · versione del ' + fmtDT(x.at)), mealHtml(clone(x.P)), isNow ? [] : [['Usa come base e modifica', () => { o.remove(); window.mealEditor(cid, name, clone(x.P)); }]]); }
      if (!w) return; const a = w.dataset.mw;
      if (a === 'retry') return load();
      if (a === 'now' || a === 'old') { tab = a; draw(); o.firstElementChild.scrollTop = 0; return; }
      o.remove();
      if (a === 'edit') return window.mealEditor(cid, name);
      if (a === 'pl' && window.COACHAPP) COACHAPP.open(cid, 'pl');
    });
    await load();
  }

  /* ---------- Piani e storico di un cliente ---------- */
  const EXC = {};
  async function loadEx(ids) {
    const { sb } = dc(); const need = [...new Set(ids)].filter(i => i != null && !EXC[i]);
    for (let k = 0; k < need.length; k += 200) { const r = await sb.from('exercises').select('id,name,video_url,video_path,videos,links,muscle,equipment').in('id', need.slice(k, k + 200)); (r.data || []).forEach(e => EXC[e.id] = e); }
    return EXC;
  }
  const PCACHE = {};
  async function panel(el, cid) {
    const { sb, me } = dc(); if (!sb || !me || !el || !cid) return;
    el.innerHTML = PCACHE[cid] || '<p class="note">Carico piani e storico…</p>'; // ultima versione vista: subito, poi si aggiorna
    const [m, s, w, h, pr, lg] = await Promise.all([
      sb.from('meal_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle(),
      sb.from('supp_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle(),
      sb.from('workouts').select('*').eq('client_id', cid).order('archived').order('pos').order('created_at'),
      sb.from('plan_history').select('id,kind,ref_id,name,plan,created_at').eq('client_id', cid).order('id', { ascending: false }).limit(400),
      sb.from('profiles').select('id,name').eq('id', cid).maybeSingle(),
      sb.from('workout_logs').select('id,client_id,workout_id,done_at').eq('client_id', cid).order('done_at', { ascending: false }).limit(500)
    ]);
    const name = (pr.data && pr.data.name) || 'cliente', H = h.error ? null : (h.data || []), WK = w.data || [];
    const meal = m.data, supp = s.data;
    await loadEx(WK.concat((H || []).filter(x => x.kind === 'workout').map(x => x.plan)).flatMap(x => (x.items || []).map(i => i.ex)));
    const hist = k => (H || []).filter(x => x.kind === k);
    const mealH = hist('meal').filter(x => !(meal && same(x.plan, meal.plan))), suppH = hist('supp').filter(x => !(supp && same(x.plan, supp.plan)));
    const wkH = hist('workout'), live = new Set(WK.map(x => x.id));
    const gone = {}; wkH.forEach(x => { if (!live.has(x.ref_id) && !gone[x.ref_id]) gone[x.ref_id] = x; }); // schede eliminate: ultima copia
    const mealSub = P => `${P.mode === 'macros' ? 'solo macro' : (P.meals || []).length + ' pasti'} · ${R(P.kcal)} kcal · P ${R(P.p)} C ${R(P.c)} G ${R(P.f)}${P.nweeks > 1 ? ' · ' + P.nweeks + ' sett.' : ''}`;
    const suppSub = P => (P.items || []).map(i => i.name).join(', ') || 'vuoto';
    // stato rispetto a oggi: programmato (inizio futuro), in corso, concluso, disattivato dal coach
    const pInfo = (start, n) => window.PROG && PROG.planInfo ? PROG.planInfo(start, n) : { state: 'now', label: '' };
    const stTag = (start, n, off) => off ? '<span class="plTag old">Disattivato</span>' : (() => { const i = pInfo(start, n); return i.state === 'future' ? '<span class="plTag fut">Programmato</span>' : i.state === 'done' ? '<span class="plTag old">Concluso</span>' : '<span class="plTag">In corso</span>'; })();
    const stLine = (start, n, off) => off ? 'disattivato dal coach: resta nello storico' : pInfo(start, n).label;
    const actRow = acts => `<div class="plAct">${acts.map(a => `<button type="button" data-pa="${esc(a[0])}"${a[2] ? ' class="danger"' : ''}>${esc(a[1])}</button>`).join('')}</div>`;
    const card = (a, ic, title, sub, tag, cls) => `<button type="button" class="plC ${cls || ''}" data-pa="${esc(a)}"><span class="ic">${ic}</span><span class="g"><b>${esc(title)}</b>${tag || ''}<small>${esc(sub)}</small></span><span class="ar">›</span></button>`;
    const histBox = (L, render) => L.length ? `<details class="plHi"><summary>Storico: ${L.length} ${L.length === 1 ? 'versione precedente' : 'versioni precedenti'}</summary>${L.map(render).join('')}</details>` : '';
    const wkLogs = (lg && lg.data) || [];
    const wkProg = list => window.SIGNALS && SIGNALS.progProgress ? SIGNALS.progProgress(list, wkLogs, cid) : [];
    const progChip = g => g && g.total ? `<span class="plProg ${g.color}">${g.done}/${g.total} svolti · mancano ${g.remain}${g.end ? ' · scadenza ' + fmtD(g.end) : ''}</span>` : '';
    const actWk = WK.filter(x => !x.archived);
    const wkGroupsAll = wkProg(actWk);
    const nowT = Date.now();
    const curGroup = wkGroupsAll.filter(g => !g.start || g.start <= nowT).sort((a,b)=>(b.start||0)-(a.start||0))[0] || wkGroupsAll[0] || null;
    const curIds = new Set(curGroup ? curGroup.list.map(x=>x.id) : actWk.map(x=>x.id));
    const oldActWk = actWk.filter(x => !curIds.has(x.id));
    const groupOf = x => wkGroupsAll.find(g => g.list.some(w => w.id === x.id));
    // stato persistente del programma combinato: marcatore scritto da combo.js, o componenti allineati (stessa partenza e durata)
    const comboCard = (() => {
      const mk = (meal && meal.plan.combo) || (supp && supp.plan.combo) || null;
      const act = WK.filter(x => !x.archived);
      const starts = [meal && !meal.plan.off && meal.plan.start, supp && !supp.plan.off && supp.plan.start, ...act.map(x => x.start_date)].filter(Boolean);
      const aligned = starts.length > 1 && starts.every(s => s === starts[0]);
      if (!mk && !aligned) return '';
      const start = starts[0] || (meal && meal.plan.start) || (supp && supp.plan.start), n = Math.max((meal && meal.plan.nweeks) || 1, (supp && supp.plan.nweeks) || 1, ...act.map(x => x.weeks || 1));
      const parts = [meal && !meal.plan.off && 'piano alimentare', supp && !supp.plan.off && 'integrazione', act.length && (act.length === 1 ? '1 scheda' : act.length + ' schede')].filter(Boolean).join(' · ');
      return `<div class="plPg"><span class="g">🔗 <b>Programma combinato${mk && mk.name ? ' «' + esc(mk.name) + '»' : ''}</b>${stTag(start, n, 0)}<small>Assegnato: ${esc(stLine(start, n, 0))} · componenti: ${esc(parts)}</small></span><button type="button" class="btn" data-pa="preview" style="min-height:38px;padding:6px 14px">Vedi come cliente</button></div>`;
    })();
    el.innerHTML = `${H ? '' : '<p class="note">Lo storico delle versioni si attiva con l\'aggiornamento del database (step 21). Intanto vedi i piani attuali.</p>'}
      <div class="plPg"><span class="g">👁️ <b>Anteprima cliente</b><small>esattamente cosa vede ${esc(name)}: piani, date, fasi e mappa</small></span><button type="button" class="btn" data-pa="preview" style="min-height:38px;padding:6px 14px">Vedi come cliente</button></div>
      ${comboCard}
      ${window.PLANMSG ? `<div class="plPg"><span class="g">✉️ <b>Invia con un messaggio</b><small>uno o più piani insieme, con un tuo messaggio unico: ${esc(name.split(' ')[0])} lo vede per primo aprendo l'app dalla notifica</small></span><button type="button" class="btn" data-pa="send" style="min-height:38px;padding:6px 14px">Scrivi e invia</button></div>` : ''}
      ${window.PLANTAB ? `<div class="plPg"><span class="g">📊 <b>Vista a tabella</b><small>allenamento, alimentazione e integrazione come schema, anche bozze e piani precedenti</small></span><button type="button" class="btn" data-pa="tab" style="min-height:38px;padding:6px 14px">Apri</button></div>` : ''}
      ${window.COMBO ? `<div class="plPg"><span class="g">🔗 <b>Progressione integrata</b><small>alimentazione, integrazione e allenamento insieme, settimana per settimana</small></span><button type="button" class="btn" data-pa="combo" style="min-height:38px;padding:6px 14px">Applica</button></div>` : ''}
      <div class="plSec"><h3><span>🍽️ Piano alimentare</span><button type="button" class="chip" data-pa="meal-edit">${meal ? 'Modifica' : '+ Crea piano'}</button></h3>
        ${meal ? (window.PLANSYNC ? PLANSYNC.planAssignedHtml('meal', meal.plan, name, cid) : '') + card('meal-now', '🍽️', meal.plan.name || 'Piano attuale', mealSub(meal.plan) + ' · ' + stLine(meal.plan.start, meal.plan.nweeks || 1, meal.plan.off) + ' · aggiornato ' + fmtD(meal.updated_at), stTag(meal.plan.start, meal.plan.nweeks || 1, meal.plan.off), meal.plan.off ? '' : 'now') + actRow(meal.plan.off ? [['meal-send', '👥 Invia a altri clienti'], ['meal-on', 'Riattiva'], ['meal-del', 'Elimina definitivamente', 1]] : [['meal-send', '👥 Invia a altri clienti'], ['meal-off', 'Disattiva (resta nello storico)'], ['meal-del', 'Elimina definitivamente', 1]]) : '<p class="note">Nessun piano alimentare.</p>'}
        ${histBox(mealH, x => card('meal-h:' + x.id, '🗂️', x.plan.name || 'Piano del ' + fmtD(x.created_at), (x.plan.deleted ? 'eliminato · ' : '') + mealSub(x.plan) + ' · salvato ' + fmtDT(x.created_at)))}</div>
      <div class="plSec"><h3><span>🏋️ Allenamento</span><button type="button" class="chip" data-pa="wk-new">+ Nuova scheda</button></h3>
        ${curGroup ? `<p style="margin:4px 0">${progChip(curGroup)}</p>` : ''}
        ${actWk.filter(x => curIds.has(x.id)).map(x => card('wk:' + x.id, '📋', x.name || 'Scheda', `${(x.items || []).length} esercizi${x.weeks > 1 ? ' · ' + x.weeks + ' settimane' : ''} · ${stLine(x.start_date, x.weeks || 1)} · aggiornata ${fmtD(x.updated_at)}`, stTag(x.start_date, x.weeks || 1), 'now') + actRow([['wk-arch:' + x.id, 'Archivia (resta nello storico)'], ['wk-del:' + x.id, 'Elimina definitivamente', 1]])).join('') || '<p class="note">Nessuna scheda attiva.</p>'}
        ${(() => { const A = WK.filter(x => x.archived && !(window.PSTATE && PSTATE.hidden(x))), /* bozze: non sono storico (pstate.js) */ D = Object.values(gone), V = wkH.filter(x => live.has(x.ref_id)), n = oldActWk.length + A.length + D.length + V.length;
          return n ? `<details class="plHi"><summary>Archivio programmi e schede precedenti: ${oldActWk.length ? oldActWk.length + ' precedenti' : ''}${oldActWk.length && (A.length || D.length || V.length) ? ', ' : ''}${A.length ? A.length + ' archiviate' : ''}${A.length && (D.length || V.length) ? ', ' : ''}${D.length ? D.length + ' eliminate' : ''}${D.length && V.length ? ', ' : ''}${V.length ? V.length + ' versioni salvate' : ''}</summary>
            ${oldActWk.map(x => { const g = groupOf(x); return card('wk:' + x.id, '📦', x.name || 'Scheda', `${(x.items || []).length} esercizi · programma precedente${g && g.end ? ' · scadenza ' + fmtD(g.end) : ''} · ${g ? g.done + '/' + g.total + ' svolti' : ''}`, '<span class="plTag old">Precedente</span>') + actRow([['wk-arch:' + x.id, 'Archivia (resta nello storico)'], ['wk-del:' + x.id, 'Elimina definitivamente', 1]]); }).join('')}
            ${A.map(x => card('wk:' + x.id, '📦', x.name || 'Scheda', `${(x.items || []).length} esercizi · archiviata · ${fmtD(x.updated_at)}`, '<span class="plTag old">Archiviata</span>')).join('')}
            ${D.map(x => card('wk-h:' + x.id, '🗑️', x.name || 'Scheda', `${(x.plan.items || []).length} esercizi · eliminata il ${fmtD(x.created_at)}`, '<span class="plTag del">Eliminata</span>')).join('')}
            ${V.map(x => card('wk-h:' + x.id, '🗂️', x.name || 'Scheda', `${(x.plan.items || []).length} esercizi · versione del ${fmtDT(x.created_at)}`)).join('')}</details>` : ''; })()}</div>
      <div class="plSec"><h3><span>💊 Integrazione</span><button type="button" class="chip" data-pa="supp-edit">${supp ? 'Modifica' : '+ Crea protocollo'}</button></h3>
        ${supp ? (window.PLANSYNC ? PLANSYNC.planAssignedHtml('supp', supp.plan, name, cid) : '') + card('supp-now', '💊', supp.plan.name || 'Protocollo attuale', suppSub(supp.plan) + ' · ' + stLine(supp.plan.start, supp.plan.nweeks || 1, supp.plan.off) + ' · aggiornato ' + fmtD(supp.updated_at), stTag(supp.plan.start, supp.plan.nweeks || 1, supp.plan.off), supp.plan.off ? '' : 'now') + actRow(supp.plan.off ? [['supp-send', '👥 Invia a altri clienti'], ['supp-on', 'Riattiva'], ['supp-del', 'Elimina definitivamente', 1]] : [['supp-send', '👥 Invia a altri clienti'], ['supp-off', 'Disattiva (resta nello storico)'], ['supp-del', 'Elimina definitivamente', 1]]) : '<p class="note">Nessun protocollo di integrazione.</p>'}
        ${histBox(suppH, x => card('supp-h:' + x.id, '🗂️', x.plan.name || 'Protocollo del ' + fmtD(x.created_at), (x.plan.deleted ? 'eliminato · ' : '') + suppSub(x.plan) + ' · salvato ' + fmtDT(x.created_at)))}</div>`;
    const byH = id => (H || []).find(x => x.id === +id);
    const refresh = () => panel(el, cid);
    // rimozione di un piano assegnato: di default resta nello storico (disattivato/archiviato);
    // l'eliminazione definitiva (anche dallo storico) è una scelta esplicita del coach
    const planEvt = kind => dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind } }));
    async function setOff(kind, on) {
      const cur = kind === 'meal' ? meal : supp; if (!cur) return false;
      const P = clone(cur.plan); if (on) { P.off = 1; P.offAt = new Date().toISOString(); } else { delete P.off; delete P.offAt; }
      const r = await sb.from(kind === 'meal' ? 'meal_plans' : 'supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
      if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
      toast(on ? 'Piano disattivato: il cliente non lo vede più attivo, resta nello storico' : 'Piano riattivato'); planEvt(kind); refresh();
    }
    async function delPlan(kind) {
      if (!await plConfirm('Eliminare definitivamente questo piano?', 'Sparisce dal profilo del cliente e anche dallo storico, con tutte le sue versioni. Non si può annullare. Se vuoi solo toglierlo dai piani attivi conservandolo nello storico, annulla e usa «Disattiva».', 'Elimina definitivamente')) return false;
      const r = await sb.from(kind === 'meal' ? 'meal_plans' : 'supp_plans').delete().eq('client_id', cid);
      if (r.error) { toast('Non eliminato: ' + r.error.message); return false; }
      const h = await sb.from('plan_history').delete().eq('client_id', cid).eq('kind', kind); // dopo la riga: il trigger di cancellazione lascia una copia, la tolgo anche quella
      toast(h.error ? 'Piano eliminato (storico non ripulito: ' + h.error.message + ')' : 'Piano eliminato definitivamente, anche dallo storico'); planEvt(kind); refresh();
    }
    async function wkOff(W, hard) {
      if (!hard) { const r = await sb.from('workouts').update({ archived: true }).eq('id', W.id); if (r.error) { toast(r.error.message); return false; } toast('Scheda archiviata: resta nello storico'); planEvt('workout'); refresh(); return; }
      if (!await plConfirm('Eliminare definitivamente la scheda «' + (W.name || '') + '»?', 'Sparisce dal profilo del cliente e anche dallo storico, con tutte le sue versioni. Non si può annullare. Se vuoi solo toglierla dalle schede attive conservandola nello storico, annulla e usa «Archivia».', 'Elimina definitivamente')) return false;
      const r = await sb.from('workouts').delete().eq('id', W.id); if (r.error) { toast('Non eliminata: ' + r.error.message); return false; }
      const h = await sb.from('plan_history').delete().eq('client_id', cid).eq('kind', 'workout').eq('ref_id', W.id);
      toast(h.error ? 'Scheda eliminata (storico non ripulito: ' + h.error.message + ')' : 'Scheda eliminata definitivamente, anche dallo storico'); planEvt('workout'); refresh();
    }
    async function delHist(x) {
      if (!await plConfirm('Eliminare questa versione dallo storico?', 'Non si può annullare.', 'Elimina')) return false;
      const r = await sb.from('plan_history').delete().eq('id', x.id); if (r.error) { toast('Non eliminata: ' + r.error.message); return false; }
      toast('Versione eliminata dallo storico'); refresh();
    }
    const rmNote = '<p class="note">Togliere un piano: con «Disattiva/Archivia» non è più attivo per il cliente ma resta nello storico (lo puoi ripristinare). Con «Elimina definitivamente» sparisce anche dallo storico.</p>';
    // anteprima "Vedi come cliente": stessi testi di stato, date e fasi che il cliente vede nelle sue sezioni
    function clientPreview() {
      const ph = (fn, P, k) => window.PROG && PROG[fn] ? PROG[fn](P, k) : '';
      const head = (start, n, off, phase) => { const i = pInfo(start, n);
        if (off) return '<p class="note">Al momento non hai un piano attivo: il coach ha concluso il precedente. Lo trovi nello storico del tuo percorso, nella Mappa strategica.</p>';
        if (i.state === 'future') return `<p class="note">📅 Piano programmato: inizia il ${esc(i.startLbl)} (${i.inDays === 1 ? 'domani' : 'tra ' + i.inDays + ' giorni'}), dura ${i.n} settimane, fino al ${esc(i.endLbl)}. Qui sotto vedi l'anteprima della settimana 1.${phase ? ' Fase prevista: <b>' + esc(phase) + '</b>.' : ''}</p>`;
        if (i.state === 'done') return `<p class="note">Programma concluso il ${esc(i.endLbl)} (${i.n} settimane). Il coach ti assegnerà il prossimo passo.</p>`;
        return `<p class="note">${esc(i.label)}.${phase ? ' Fase: <b>' + esc(phase) + '</b>.' : ''}</p>`; };
      const act = WK.filter(x => !x.archived);
      const body = `<p class="note">Così ${esc(name)} vede i suoi piani adesso (sola lettura). I piani con inizio futuro compaiono come programmati, con data e fase.</p>
        <div class="plSec"><h3><span>🍽️ Alimentazione</span></h3>${meal ? head(meal.plan.start, meal.plan.nweeks || 1, meal.plan.off, ph('mealPhase', meal.plan, Math.max(pInfo(meal.plan.start, meal.plan.nweeks || 1).wk, 0))) + (meal.plan.off ? '' : mealHtml(meal.plan)) : '<p class="note">Nessun piano alimentare assegnato.</p>'}</div>
        <div class="plSec"><h3><span>🏋️ Allenamento</span></h3>${act.length ? act.map(W => `<p style="margin:10px 0 2px"><b>${esc(W.name || 'Scheda')}</b>${stTag(W.start_date, W.weeks || 1, 0)}</p>` + head(W.start_date, W.weeks || 1, 0, ph('exPhase', W, Math.max(pInfo(W.start_date, W.weeks || 1).wk, 0))) + wkHtml(W, EXC)).join('') : '<p class="note">Nessuna scheda assegnata.</p>'}</div>
        <div class="plSec"><h3><span>💊 Integrazione</span></h3>${supp ? head(supp.plan.start, supp.plan.nweeks || 1, supp.plan.off, ph('suppPhase', supp.plan, Math.max(pInfo(supp.plan.start, supp.plan.nweeks || 1).wk, 0))) + (supp.plan.off ? '' : suppHtml(supp.plan)) : '<p class="note">Nessun protocollo assegnato.</p>'}</div>
        <div class="plSec"><h3><span>🗺️ Mappa strategica</span></h3><p class="note">La timeline del cliente mostra una riga per ogni piano assegnato (date, fase, stato) e la card «Piani assegnati»: si aggiorna da sola a ogni assegnazione, modifica o rimozione.</p><button type="button" class="btn" data-pvmap style="min-height:38px;padding:6px 14px">Apri la sua Mappa strategica</button></div>`;
      const o = view('Anteprima cliente · ' + name, body, []); if (o && window.EXLIB && EXLIB.live) EXLIB.live(o);
      const mb = o && o.querySelector('[data-pvmap]'); if (mb) mb.onclick = () => { o.remove(); if (window.mapOpen) window.mapOpen(cid); location.hash = '#mappa'; };
    }
    PCACHE[cid] = el.innerHTML;
    if (window.EXLIB && EXLIB.live) EXLIB.live(el);
    el.onclick = async e => {
      const xp = e.target.closest('[data-xvp]'); if (xp) { if (window.EXLIB) EXLIB.openPlayer(EXC[xp.dataset.xvp]); return; }
      const b = e.target.closest('[data-pa]'); if (!b) return;
      const [a, id] = b.dataset.pa.split(':');
      if (a === 'combo') return window.COMBO && COMBO.apply(null, cid);
      if (a === 'send') return window.PLANMSG && PLANMSG.compose({ cid, cname: name, kinds: [meal && !meal.plan.off && 'meal', supp && !supp.plan.off && 'supp', WK.some(x => !x.archived) && 'wk'].filter(Boolean) });
      if (a === 'tab') return window.PLANTAB && PLANTAB.open(cid, name, 'wk');
      if (a === 'preview') return clientPreview();
      if (a === 'meal-edit') return window.mealEditor(cid, name);
      if (a === 'supp-edit') return window.suppEditor(cid, name);
      if (a === 'wk-new') return window.wkEdit ? window.wkEdit(cid, null) : window.trainOpen && window.trainOpen(cid);
      if (a === 'meal-send') return meal && window.PLANSYNC && PLANSYNC.assignPlan('meal', meal.plan, cid, { reload: refresh });
      if (a === 'supp-send') return supp && window.PLANSYNC && PLANSYNC.assignPlan('supp', supp.plan, cid, { reload: refresh });
      if (a === 'meal-off') return setOff('meal', true);
      if (a === 'meal-on') return setOff('meal', false);
      if (a === 'meal-del') return delPlan('meal');
      if (a === 'supp-off') return setOff('supp', true);
      if (a === 'supp-on') return setOff('supp', false);
      if (a === 'supp-del') return delPlan('supp');
      if (a === 'wk-arch') { const W = WK.find(x => x.id === +id); return W && wkOff(W, false); }
      if (a === 'wk-del') { const W = WK.find(x => x.id === +id); return W && wkOff(W, true); }
      if (a === 'meal-now' || a === 'supp-now') { const isM = a === 'meal-now', cur = isM ? meal : supp; if (!cur) return;
        return view((cur.plan.name || (isM ? 'Piano alimentare' : 'Integrazione')) + ' · ' + stLine(cur.plan.start, cur.plan.nweeks || 1, cur.plan.off), (isM ? mealHtml(cur.plan) : suppHtml(cur.plan)) + rmNote, [
          ['Elimina definitivamente', () => delPlan(isM ? 'meal' : 'supp')],
          cur.plan.off ? ['Riattiva', () => setOff(isM ? 'meal' : 'supp', false)] : ['Disattiva (resta nello storico)', () => setOff(isM ? 'meal' : 'supp', true)],
          ['Modifica', () => isM ? window.mealEditor(cid, name) : window.suppEditor(cid, name)]]); }
      if (a === 'meal-h' || a === 'supp-h') { const x = byH(id); if (!x) return; const P = clone(x.plan); delete P.deleted;
        return view(`${a === 'meal-h' ? 'Piano alimentare' : 'Integrazione'} · versione del ${fmtDT(x.created_at)}`, a === 'meal-h' ? mealHtml(P) : suppHtml(P), [
          ['Elimina questa versione dallo storico', () => delHist(x)],
          ['Usa come base e modifica', () => a === 'meal-h' ? window.mealEditor(cid, name, P) : window.suppEditor(cid, name, P)],
          ['Ripristina questa versione', async () => { if (!await plConfirm('Ripristinare questa versione?', 'Il piano attuale viene sostituito da questa versione (resta comunque nello storico).', 'Ripristina')) return false;
            const r = await sb.from(a === 'meal-h' ? 'meal_plans' : 'supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
            if (r.error) { toast('Non ripristinato: ' + r.error.message); return false; } toast('Versione ripristinata'); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid } })); }]]); }
      if (a === 'wk') { const W = WK.find(x => x.id === +id); if (!W) return;
        return view((W.name || 'Scheda') + ' · ' + stLine(W.start_date, W.weeks || 1), wkHtml(W, EXC) + rmNote, [
          ['Elimina definitivamente', () => wkOff(W, true)],
          W.archived ? ['Rimetti tra le attive', async () => { const r = await sb.from('workouts').update({ archived: false }).eq('id', W.id); if (r.error) { toast(r.error.message); return false; } toast('Scheda di nuovo attiva'); planEvt('workout'); refresh(); }]
            : ['Archivia (resta nello storico)', () => wkOff(W, false)],
          ['Modifica', () => window.wkEdit ? window.wkEdit(cid, W.id) : window.trainOpen(cid)]]); }
      if (a === 'wk-h') { const x = byH(id); if (!x) return; const P = x.plan, ex = WK.find(w => w.id === x.ref_id);
        return view(`${x.name || 'Scheda'} · ${P.deleted ? 'eliminata' : 'versione del ' + fmtDT(x.created_at)}`, wkHtml(P, EXC), [['Elimina questa versione dallo storico', () => delHist(x)], [ex ? 'Ripristina questa versione' : 'Ripristina la scheda', async () => {
          const row = { name: P.name, note: P.note, items: P.items, weeks: P.weeks || 1, start_date: P.start_date || null, archived: false };
          const r = ex ? await sb.from('workouts').update(row).eq('id', ex.id) : await sb.from('workouts').insert(Object.assign({ pro_id: me.id, client_id: cid, pos: WK.length }, row));
          if (r.error) { toast('Non ripristinata: ' + r.error.message); return false; } toast('Scheda ripristinata'); refresh(); }]]); }
    };
    const onPlan = ev => { if (!el.isConnected) return removeEventListener('dc-plan', onPlan); if (!ev.detail || ev.detail.client_id === cid) refresh(); };
    if (!el._plOn) { el._plOn = 1; addEventListener('dc-plan', onPlan); }
  }
  function view(title, body, acts) {
    const o = overlay(`<div class="plHd"><h2>${esc(title)}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
      <div class="plVSrch"><input id="plVQ" placeholder="Cerca in questa vista: es. olio, omega" autocomplete="off" enterkeyhint="search" aria-label="Cerca in questa vista"><span id="plVN" class="note"></span></div>
      <div id="plVB">${body}</div>
      <div class="plFt"><button type="button" class="chip" data-plx>Chiudi</button>${acts.map((a, k) => `<button type="button" class="${k === acts.length - 1 ? 'btn' : 'btn ghost'}" data-act="${k}">${esc(a[0])}</button>`).join('')}</div>`);
    o.setAttribute('data-nosearch', ''); // una sola barra, quella in alto: niente barre iniettate
    const q = o.querySelector('#plVQ'), B = o.querySelector('#plVB'), N = o.querySelector('#plVN');
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const match = t => { const Q = norm(q.value).split(/\s+/).filter(Boolean); if (!Q.length) return true; const T = norm(t), W = T.split(/[^a-z0-9]+/).filter(Boolean);
      return Q.every(w => { const sw = w.length > 3 ? w.replace(/[aeiou]$/, '') : w; return T.includes(w) || W.some(x => x.startsWith(w) || (sw.length >= 3 && x.startsWith(sw)) || (x.length >= 3 && w.startsWith(x))); }); };
    q.oninput = () => { const s = q.value.trim();
      if (!s) { B.querySelectorAll('.plF,.plA,.plW,.plM,h3').forEach(r => r.style.display = ''); N.textContent = ''; return; }
      let shown = 0;
      B.querySelectorAll('.plF,.plA,.plW').forEach(r => { const gEl = r.querySelector('.g'); const nm = gEl ? [...gEl.childNodes].filter(n => n.nodeName !== 'SMALL').map(n => n.textContent).join(' ') : r.textContent; const ok = match(nm); r.style.display = ok ? '' : 'none'; if (ok) shown++; });
      B.querySelectorAll('.plM').forEach(m => { const h = m.querySelector('h4'), nameOk = h && match(h.textContent); const any = [...m.querySelectorAll('.plF,.plA')].some(r => r.style.display !== 'none');
        m.style.display = (nameOk || any) ? '' : 'none'; if (nameOk && !any) m.querySelectorAll('.plF,.plA').forEach(r => r.style.display = ''); });
      B.querySelectorAll('h3').forEach(h => { let n = h.nextElementSibling, any = false; while (n && n.tagName !== 'H3') { if (n.classList && n.classList.contains('plM') && n.style.display !== 'none') any = true; n = n.nextElementSibling; } h.style.display = any ? '' : 'none'; });
      N.textContent = shown ? shown + (shown === 1 ? ' corrispondenza' : ' corrispondenze') : 'Nessuna corrispondenza in questa vista'; };
    o.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => { b.disabled = true; const r = await acts[+b.dataset.act][1](); if (r === false) { b.disabled = false; return; } o.remove(); });
    return o;
  }

  /* ---------- editor piano alimentare ---------- */
  const PL_DEF = () => ({ p: 0, c: 0, f: 0, meals: ['Colazione', 'Spuntino', 'Pranzo', 'Spuntino', 'Cena'].map(n => ({ n, t: '', kcal: 0, p: 0, c: 0, f: 0, note: '' })) }); // da zero: niente obiettivi né orari, i totali crescono con gli alimenti
  function plSplit(P) { // i pasti senza alimenti si dividono i macro che restano, in proporzione alle kcal
    const fixed = P.meals.filter(allVal), free = P.meals.filter(m => !allVal(m));
    const used = fixed.reduce((a, m) => ({ p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { p: 0, c: 0, f: 0 });
    const tot = free.reduce((a, m) => a + (+m.kcal || 0), 0) || free.length || 1;
    free.forEach(m => { const r = (+m.kcal || 1) / tot; m.p = Math.max(0, R((P.p - used.p) * r)); m.c = Math.max(0, R((P.c - used.c) * r)); m.f = Math.max(0, R((P.f - used.f) * r)); m.kcal = m.p * 4 + m.c * 4 + m.f * 9; });
  }
  function mealFromFoods(m) { if (!allVal(m)) return; const F = foodsOf(m); const t = fTot(F); m.kcal = R(t.kcal); m.p = R(t.p); m.c = R(t.c); m.f = R(t.f); m.fk = m.kcal; }
  // tpl: { id?, name, folder } = modifica di un modello (nutrition_templates) invece del piano di un cliente
  /* ---------- Bozze e Approvati nell'editor (pstate.js, Davide 16/12) ---------- */
  function psHead(DR, data) {
    if (!DR || !window.PSTATE) return ''; const s = PSTATE.dState(DR);
    const t = s === 'draft' ? `<b>Bozza</b> ${esc(PSTATE.BY[DR.made_by] || '')}: il cliente non la vede${data ? ' e il suo piano attuale non cambia' : ''} finché non la invii. Le modifiche si salvano nella bozza.`
      : s === 'ok' ? '<b>Approvato</b>: il cliente lo vede solo quando lo invii.' : `<b>Approvato e inviato</b> il ${esc(fmtDT(DR.sent_at))}. Le modifiche da qui restano nella copia tra gli Approvati: per cambiare il piano del cliente usa «Invia al cliente».`;
    return `<div class="psAct ${s === 'draft' ? '' : 'ok'}"><p>${t}</p></div>`;
  }
  function psFoot(DR) {
    const s = window.PSTATE ? PSTATE.dState(DR) : 'draft', sc = window.PLANSCHED && PLANSCHED.forDraft(DR.id);
    return `<button type="button" class="chip pcDel" data-a="ddel" title="Elimina questa bozza: il piano del cliente non cambia">Elimina bozza</button>${s === 'draft' ? '<button type="button" class="btn ghost" data-a="dapp" title="L\'hai rivista: passa tra gli Approvati, il cliente non la vede ancora">✓ Approva</button>' : s === 'ok' ? '<button type="button" class="btn ghost" data-a="dback">Rimetti in bozza</button>' : ''}<button type="button" class="btn ghost" data-a="dsave">Salva bozza</button>${window.PLANSCHED && s !== 'sent' ? `<button type="button" class="btn ghost" data-a="dsched" title="Scegli data e ora: il cliente lo riceve da solo in quel momento">📅 ${sc ? 'Parte ' + esc(PLANSCHED.fmt(sc.send_at)) + ' · modifica o annulla' : 'Programma invio'}</button>` : ''}<button type="button" class="btn" data-a="dsend" title="Diventa il piano del cliente: lo vede subito, con il tuo messaggio">✈️ Invia al cliente</button>`;
  }
  async function psAct(a, b, kind, cid, cname, getP, setDR, getDR, save, close, redraw) {
    const PS = window.PSTATE; if (!PS) return; const DR = getDR();
    try {
      if (a === 'dnew') { b.disabled = true; const d = await PS.saveDraft(kind, cid, getP(), { by: 'coach' }); setDR(d); toast('Salvato tra le Bozze: il cliente non lo vede'); return redraw(); }
      if (a === 'dsched') { // invio programmato (plansched.js): dal piano aperto crea prima la bozza, il piano attuale del cliente non cambia
        if (!window.PLANSCHED || !cid) return; b.disabled = true; if (!DR) setDR(await PS.saveDraft(kind, cid, getP(), { by: 'coach' })); else await save(false);
        const d = getDR(), pl = d.plan || {}; redraw();
        await PLANSCHED.dialog({ cid, cname, kind, draft_id: d.id, title: pl.name || d.name || (kind === 'meal' ? 'Piano alimentare' : 'Integrazione'), start: pl.start, message: `Ciao {nome}, ecco il nuovo ${kind === 'meal' ? 'piano alimentare: lo trovi in Nutrizione' : 'protocollo di integrazione: lo trovi in Integrazione'}.`, beforeSave: () => save(false) });
        return redraw();
      }
      if (!DR) return;
      if (a === 'dsave') { b.disabled = true; await save(false); b.disabled = false; return toast('Bozza salvata'); }
      if (a === 'dapp' || a === 'dback') { b.disabled = true; await save(false); setDR(await PS.markDraft(DR.id, { status: a === 'dapp' ? 'ok' : 'draft' })); toast(a === 'dapp' ? 'Approvato: il cliente lo vede quando lo invii' : 'Rimesso in bozza'); return redraw(); }
      if (a === 'ddel') { if (!await plConfirm('Eliminare la bozza?', 'Il piano attuale del cliente non cambia.', 'Elimina bozza')) return; await PS.delDraft(DR.id); close(); return toast('Bozza eliminata'); }
      if (a === 'dsend') {
        if (window.PLANMSG && cid) return PLANMSG.compose({ cid, cname, kinds: [kind], save: () => save(true), onDone: () => { close(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind } })); } });
        if (!confirm('Inviare al cliente? Diventa il suo piano e lo vede subito.')) return;
        b.disabled = true; await save(true); close(); toast('Inviato al cliente'); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind } }));
      }
    } catch (x) { b.disabled = false; toast('Non salvato: ' + (x.message || x)); }
  }
  async function mealEditor(cid, cname, draft, tpl, po) {
    const { sb, me } = dc(); if (!sb || !me || (!cid && !tpl)) return;
    let DR = po && po.draft || null; // Bozze (pstate.js): si salva in plan_drafts, il piano del cliente non cambia finché non la invii
    const { data, error } = tpl ? { data: null } : await sb.from('meal_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle();
    if (error) { toast(error.message); return; }
    let P = draft ? clone(draft) : data ? clone(data.plan) : PL_DEF(); delete P.deleted; delete P.off; delete P.offAt; delete P._note; // salvando dall'editor il piano torna attivo
    if (!data && !draft) plSplit(P);
    P.meals = Array.isArray(P.meals) ? P.meals : []; P.meals.forEach(m => { mealFromFoods(m); (m.opts || []).forEach(optTot); });
    // giornate (es. allenamento / riposo): si modifica una giornata alla volta, P.meals e i target sono quelli della giornata aperta
    const dayT = d => { if (d.p == null || d.p === '') { const t = (d.meals || []).reduce((a, m) => ({ p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { p: 0, c: 0, f: 0 }); d.p = R(t.p); d.c = R(t.c); d.f = R(t.f); } };
    let dIx = 0, act = {};
    if (Array.isArray(P.days) && P.days.length) { P.days.forEach(d => { d.meals = Array.isArray(d.meals) ? d.meals : []; d.meals.forEach(m => { mealFromFoods(m); (m.opts || []).forEach(optTot); }); dayT(d); }); P.meals = P.days[0].meals; P.p = +P.days[0].p || 0; P.c = +P.days[0].c || 0; P.f = +P.days[0].f || 0; } else delete P.days;
    const syncDay = () => { if (!P.days) return; const d = P.days[dIx]; d.meals = P.meals; d.p = P.p; d.c = P.c; d.f = P.f; d.kcal = P.p * 4 + P.c * 4 + P.f * 9; };
    const loadDay = k => { dIx = k; const d = P.days[k]; P.meals = d.meals; P.p = +d.p || 0; P.c = +d.c || 0; P.f = +d.f || 0; act = {}; };
    const cur = i => { const m = P.meals[i], k = act[i] || 0; return k && m.opts && m.opts[k - 1] ? m.opts[k - 1] : m; };
    // equivalenze a cascata: variante > alimento di partenza > piano > impostazioni professionista
    let PROREF = (window.ALTREF && ALTREF.get()) || (dc().prof && dc().prof.prefs && dc().prof.prefs.altRef) || localStorage.getItem('altRefPro') || 'kcal';
    const ref = () => P.altRef || PROREF || 'kcal', refName = () => (REFS.find(r => r[0] === ref()) || REFS[0])[1];
    const refLbl = k => (REFS.find(r => r[0] === k) || REFS[0])[1];
    const effRef = (x, y) => (y && y.ref) || (x && x.altRef) || P.altRef || PROREF || 'kcal';
    const refSrc = (x, y) => y && y.ref ? 'scelta su questa variante' : x && x.altRef ? 'dall\'alimento di partenza' : P.altRef ? 'dal piano' : 'dalle impostazioni';
    const reAll = () => (P.days ? P.days.map(d => d.meals) : [P.meals]).forEach(L => (L || []).forEach(m => { const each = o => foodsOf(o).forEach(x => (x.alts || []).forEach(y => eqAlt(x, y, effRef(x, y)))); each(m); (m.opts || []).forEach(op => { each(op); scaleOpt(op, m, ref()); }); }));
    const LET = k => 'ABCDEFGH'[k] || String(k + 1), unit = x => isU(x) ? esc(x.u) : /^ml$/i.test(x.u || '') ? 'ml' : 'g';
    if (window.PROG) { try { await PROG.load(); } catch (x) {} }
    P.nweeks = Math.max(1, +P.nweeks || 1); if (!P.start) P.start = window.PROG ? PROG.nextMonday() : '';
    const recalc = keep => { if (!window.PROG) return; const pr = P.prog ? PROG.byId(P.prog) : null; if (P.prog && !pr) return; if (P.days) syncDay(); const base = P.days ? { p: +P.days[0].p || 0, c: +P.days[0].c || 0, f: +P.days[0].f || 0 } : P; const fr = PROG.applyMeal(base, pr ? pr.rule || {} : {}, P.nweeks); P.weeks = keep && Array.isArray(P.weeks) ? fr.map((x, k) => P.weeks[k] && P.weeks[k].man ? P.weeks[k] : x) : fr; };
    recalc(true); // le settimane si ricalcolano sempre dalla progressione (quelle ritoccate a mano restano)
    let hist = null, saver = null;
    let prevSaved = tpl ? null : (data ? clone(data.plan) : null); // per Annulla globale: piano com'era prima di questo salvataggio
    const autoOn = () => window.PLANHIST ? PLANHIST.resolveAuto(P.autosave) : false;
    const histTick = (label, key) => { if (!hist) return; if (hist.commit(label, key)) { if (saver) saver.schedule(); } if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); };
    const o = overlay('', 'plEd', () => !!(hist && hist.isDirty() && !(saver && saver.state() === 'saved'))), bx = o.querySelector('.plB');
    // trascinamento dei pasti con pressione prolungata (reorder.js), anche a pasti chiusi
    o._roMove = (key, from, to) => { if (key !== 'meal' || !P.meals[from]) return false; if (hist) hist.label('Sposta pasto'); act = {}; const om = [...openM].map(k => P.meals[k]); const [x] = P.meals.splice(from, 1); P.meals.splice(to, 0, x); openM.clear(); om.forEach(m => { const k = P.meals.indexOf(m); if (k >= 0) openM.add(k); }); draw(); return true; };
    const onAltRef = e => { if (!o.isConnected) { removeEventListener('dc-altref', onAltRef); return; } PROREF = e.detail || PROREF; reAll(); draw(); };
    addEventListener('dc-altref', onAltRef);
    const sumMeals = () => P.meals.reduce((a, m) => ({ kcal: a.kcal + (+m.kcal || 0), p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
    const totBar = () => { P.kcal = P.p * 4 + P.c * 4 + P.f * 9; const S = sumMeals(), T = { kcal: P.kcal, p: P.p, c: P.c, f: P.f };
      return `<div class="plBar">${[['kcal', 'Kcal'], ['p', 'Proteine'], ['c', 'Carboidrati'], ['f', 'Grassi']].map(([k, l]) => { const pc = T[k] ? S[k] / T[k] * 100 : 0, ov = pc > 105;
        return `<div><small>${l}</small><b>${R(S[k])}<small>${T[k] ? ' / ' + R(T[k]) : ''}${k === 'kcal' ? '' : ' g'}</small></b><i><em class="${ov ? 'ov' : ''}" style="width:${Math.min(100, pc)}%"></em></i></div>`; }).join('')}</div>`; };
    const foodsHtml = (m, i) => foodsOf(m).map((x, j) => `<div class="plF" data-frow="${i}:${j}">${img(x.img, foodIco(x))}<div class="g"><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small data-fl="${i}:${j}">${fLine(x)}</small><small class="plMi" data-fm="${i}:${j}">${micLine(x)}</small>${x.ing ? `<small class="plMi">Ingredienti per porzione: ${esc(x.ing)}</small>` : ''}</div><input data-fg="${i}:${j}" value="${isU(x) ? x.q : R(x.g)}" inputmode="decimal" aria-label="Quantità"> ${unit(x)}<button type="button" data-a="fsw" data-i="${i}" data-j="${j}" title="Sostituisci" aria-label="Sostituisci">⇄</button><button type="button" class="plStar${window.FOODPRE && FOODPRE.isFav(x) ? ' on' : ''}" data-a="ffav" data-i="${i}" data-j="${j}" title="Preferito: compare per primo nella ricerca" aria-label="Segna come preferito">${window.FOODPRE && FOODPRE.isFav(x) ? '★' : '☆'}</button><button type="button" data-a="fdel" data-i="${i}" data-j="${j}" aria-label="Togli">×</button></div>
      <div style="padding:0 0 4px 54px"><button type="button" class="plPreB${window.FOODPRE && FOODPRE.getFoodPreset(x) ? ' on' : ''}" data-a="fpre" data-i="${i}" data-j="${j}" title="Varianti preimpostate: si associano da sole quando inserisci questo alimento">${window.FOODPRE && FOODPRE.getFoodPreset(x) ? '★ Preset varianti attivo' : 'Preset varianti'}</button></div>
      ${(x.alts || []).length ? `<div class="plGrp"><span>Varianti di <b>${esc(x.name)}</b> equivalenti per</span><select data-grp="${i}:${j}" aria-label="Criterio di equivalenza per le varianti di ${esc(x.name)}"><option value="">Eredita: ${refLbl(P.altRef || PROREF)} (${P.altRef ? 'dal piano' : 'dalle impostazioni'})</option>${REFS.map(r => `<option value="${r[0]}" ${x.altRef === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select>${x.altRef ? '<small>scelta su questo alimento</small>' : ''}</div>` : ''}
      ${(x.alts || []).map((y, k) => `<div class="plA" data-arow="${i}:${j}:${k}">${img(y.img, foodIco(y))}<span class="g">oppure <b>${esc(y.name)}</b>${y.brand ? ' · ' + esc(y.brand) : ''}<small data-al="${i}:${j}:${k}" style="display:block;color:var(--mut)">${hasVal(y) ? fLine(y) : ''}</small><small class="plMi" data-am="${i}:${j}:${k}">${micLine(y)}</small><label class="plVr">equivalente per <select data-vr="${i}:${j}:${k}"><option value="">Eredita: ${refLbl(effRef(x, null))} (${x.altRef ? 'dall\'alimento' : P.altRef ? 'dal piano' : 'dalle impostazioni'})</option>${REFS.map(r => `<option value="${r[0]}" ${y.ref === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select>${y.ref ? '<small>scelta su questa variante</small>' : ''}</label></span><input data-ag="${i}:${j}:${k}" value="${isU(y) ? y.q : R(y.g)}" inputmode="decimal" aria-label="Quantità della variante"> ${unit(y)}<button type="button" data-a="adel" data-i="${i}" data-j="${j}" data-k="${k}" aria-label="Togli variante">×</button></div>`).join('')}<button type="button" class="plAb" data-a="ralt" data-i="${i}" data-j="${j}" style="float:right">+ Variante da ricetta</button><button type="button" class="plAb" data-a="falt" data-i="${i}" data-j="${j}">+ Variante${(x.alts || []).length ? '' : ' (alimento alternativo equivalente per kcal, proteine, carboidrati, grassi o micronutrienti)'}</button>`).join('');
    const wkHtmlE = () => !window.PROG ? '' : `<details class="plHi" ${P.nweeks > 1 ? 'open' : ''}><summary>Programma a settimane${P.nweeks > 1 ? ': ' + P.nweeks + ' settimane' : ''}</summary>
      <div class="plG" style="margin-top:6px"><label>Durata (settimane)<input data-w="n" value="${P.nweeks}" inputmode="numeric"></label><label>Inizio<input type="date" data-w="start" value="${esc(P.start || '')}"></label><label style="grid-column:span 2">Progressione<select data-w="prog"><option value="">Nessuna: stesse calorie ogni settimana</option>${PROG.list().filter(x => x.kind === 'meal').map(x => `<option value="${x.id}" ${+P.prog === +x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="new">+ Nuova progressione…</option></select></label></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${[4, 6, 8, 12].map(n => `<button type="button" class="chip" data-a="wn" data-n="${n}">${n} settimane</button>`).join('')}${P.nweeks > 1 ? '<button type="button" class="chip" data-a="wn" data-n="1">Una settimana sola</button><button type="button" class="chip" data-a="wr">Ricalcola</button>' : ''}</div>
      ${P.nweeks > 1 && Array.isArray(P.weeks) && P.weeks.length ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin:6px 0">${P.weeks.map((w, i) => `<span style="font-size:12px;border:1px solid var(--line);border-radius:99px;padding:2px 8px;${i === wv ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu);font-weight:700' : ''}">S${i + 1} ${R(w.kcal)}${w.brk ? ' pausa' : ''}</span>`).join('')}</div>${P.prog && Math.max(...P.weeks.filter(w => !w.brk).map(w => w.kcal)) - Math.min(...P.weeks.filter(w => !w.brk).map(w => w.kcal)) <= 5 ? '<p class="note" style="color:var(--tx-err,#c62828)"><b>Attenzione:</b> con questa progressione le settimane restano piatte (stesse kcal). Apri «Modifica» sulla progressione e controlla gli incrementi settimanali: i ritocchi di una sola settimana non fanno salire le successive.</p>' : ''}` : ''}
      ${P.nweeks > 1 ? '<p class="note">Valori di ogni settimana: usa le frecce in alto. Grammi e pasti si adattano in proporzione, il cliente vede la settimana in corso.</p>' : ''}</details>`;
    // dati del cliente (profilo, ultime misure) per i fabbisogni; P.need conserva i dati usati nel calcolo
    let CI = {};
    if (cid) { try { const [pf, hd, wi] = await Promise.all([sb.from('profiles').select('info').eq('id', cid).maybeSingle(), sb.from('health_days').select('day,data').eq('client_id', cid).order('day', { ascending: false }).limit(90), sb.from('weigh_ins').select('day,kg').eq('client_id', cid).order('day', { ascending: false }).limit(1)]);
      const i = (pf.data && pf.data.info) || {}, H = hd.data || [], w = H.find(d => d.data && +d.data.weight), f = H.find(d => d.data && +d.data.fat), W0 = (wi.data || [])[0];
      const kg = W0 && (!w || W0.day >= w.day) ? +W0.kg : w ? +w.data.weight : +i.cp_peso || null;
      CI = { kg, cm: +i.cp_altezza || +i.altezza || null, eta: +i.cp_eta || (i.nascita ? Math.floor((Date.now() - new Date(i.nascita)) / 31557600000) : null), bf: f ? +f.data.fat : null, sex: i.sesso || null, bmr: +i.cp_bmr || null, tdee: +i.cp_tdee || null }; } catch (x) { CI = {}; } }
    const ND = () => Object.assign({ sex: CI.sex || '', kg: CI.kg || '', cm: CI.cm || '', eta: CI.eta || '', bf: CI.bf || '', bmrF: 'mif', laf: 1.375, goal: 0, pk: 2, fk: 0.9 }, P.need || {});
    const BMRF = [['mif', 'Mifflin-St Jeor'], ['hb', 'Harris-Benedict (rivista)'], ['km', 'Katch-McArdle (usa la massa magra)'], ['cun', 'Cunningham (sportivi, massa magra)']];
    const LAFS = [[1.2, 'Sedentario (1,2)'], [1.375, 'Poco attivo: 1-3 allenamenti (1,375)'], [1.55, 'Attivo: 3-5 allenamenti (1,55)'], [1.725, 'Molto attivo: 6-7 allenamenti (1,725)'], [1.9, 'Atleta o lavoro fisico (1,9)']];
    const GOALS = [[-25, 'Dimagrimento deciso (−25%)'], [-20, 'Dimagrimento (−20%)'], [-15, 'Dimagrimento leggero (−15%)'], [-10, 'Ricomposizione (−10%)'], [0, 'Mantenimento'], [5, 'Massa pulita (+5%)'], [10, 'Massa (+10%)'], [15, 'Massa decisa (+15%)']];
    const calcNeed = n => { const kg = +n.kg, cm = +n.cm, a = +n.eta, bf = +n.bf, M = n.sex !== 'F', ffm = bf ? kg * (1 - bf / 100) : null; let bmr = null, why = '';
      if (n.bmrF === 'km' || n.bmrF === 'cun') { if (!kg || !bf) why = 'servono peso e massa grassa'; else bmr = n.bmrF === 'km' ? 370 + 21.6 * ffm : 500 + 22 * ffm; }
      else if (!kg || !cm || !a || !n.sex) why = 'servono sesso, peso, altezza ed età'; else bmr = n.bmrF === 'hb' ? (M ? 88.362 + 13.397 * kg + 4.799 * cm - 5.677 * a : 447.593 + 9.247 * kg + 3.098 * cm - 4.33 * a) : 10 * kg + 6.25 * cm - 5 * a + (M ? 5 : -161);
      if (!bmr) return { why }; const tdee = bmr * +n.laf, kcal = tdee * (1 + +n.goal / 100), p = R(kg * +n.pk), f = R(kg * +n.fk), c = R((kcal - p * 4 - f * 9) / 4);
      return { bmr: R(bmr), tdee: R(tdee), kcal: R(kcal), p, f, c, ffm: ffm ? R(ffm) : null, bmi: kg && cm ? Math.round(kg / (cm * cm / 1e4) * 10) / 10 : null }; };
    const cliHtml = () => { const n = ND(), r = calcNeed(n), bmi = n.kg && n.cm ? Math.round(n.kg / (n.cm * n.cm / 1e4) * 10) / 10 : null;
      const it = (l, v) => `<span><small>${l}</small><b>${v == null || v === '' ? '–' : v}</b></span>`;
      return `<div class="plCli">${it('Età', n.eta ? n.eta + ' anni' : '')}${it('Altezza', n.cm ? n.cm + ' cm' : '')}${it('Peso', n.kg ? n.kg + ' kg' : '')}${it('Massa grassa', n.bf ? n.bf + '%' : '')}${it('BMI', bmi)}${it('BMR', r.bmr || CI.bmr ? (r.bmr || CI.bmr) + ' kcal' : '')}${it('TDEE', r.tdee || CI.tdee ? (r.tdee || CI.tdee) + ' kcal' : '')}<button type="button" class="btn" data-a="need">🧮 Pianifica fabbisogni</button></div>`; };
    const needModal = () => { const n = ND(), m = overlay('', 'plNeed'), b = m.querySelector('.plB');
      const sel = (k, L) => `<select data-n="${k}">${L.map(([v, l]) => `<option value="${v}" ${String(n[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
      const inp = (k, l, ph) => `<label>${l}<input data-n="${k}" value="${esc(n[k] ?? '')}" inputmode="decimal" placeholder="${ph || ''}"></label>`;
      b.innerHTML = `<div class="plHd"><h2>Pianificazione dei fabbisogni</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
        <p class="note" style="margin-top:0">${cid ? 'Dati presi dal profilo e dalle ultime misure del cliente: correggili se serve, restano salvati in questo piano.' : 'Inserisci i dati della persona tipo per questo modello.'}</p>
        <div class="plNg"><label>Sesso${sel('sex', [['', 'Scegli'], ['M', 'Uomo'], ['F', 'Donna']])}</label>${inp('kg', 'Peso (kg)')}${inp('cm', 'Altezza (cm)')}${inp('eta', 'Età')}${inp('bf', 'Massa grassa (%)', 'plicometria o bilancia')}</div>
        <div class="plNg"><label>Formula BMR${sel('bmrF', BMRF)}</label><label>Livello di attività (LAF)${sel('laf', LAFS)}</label><label>Obiettivo${sel('goal', GOALS)}</label></div>
        <div class="plNg">${inp('pk', 'Proteine (g per kg)')}${inp('fk', 'Grassi (g per kg)')}<label>Carboidrati<input value="il resto delle calorie" disabled></label></div>
        <div id="ndR"></div>
        <div class="plFt"><button type="button" class="chip" data-plx>Annulla</button>${P.days ? '<button type="button" class="btn ghost" data-nd="all">Applica a tutte le giornate</button>' : ''}<button type="button" class="btn" data-nd="day">Applica${P.days ? ' a questa giornata' : ' al piano'}</button></div>`;
      const read = () => { b.querySelectorAll('[data-n]').forEach(x => { n[x.dataset.n] = x.tagName === 'SELECT' ? x.value : String(x.value).replace(',', '.'); }); return n; };
      const show = () => { const r = calcNeed(read()), o = b.querySelector('#ndR');
        o.innerHTML = r.bmr ? `<div class="plNr"><div><small>BMR</small><b>${r.bmr}</b><small>kcal</small></div><span>×</span><div><small>LAF</small><b>${String(n.laf).replace('.', ',')}</b></div><span>=</span><div><small>TDEE</small><b>${r.tdee}</b><small>kcal</small></div><span>${+n.goal ? (+n.goal > 0 ? '+' : '−') + Math.abs(n.goal) + '%' : '→'}</span><div class="on"><small>Obiettivo</small><b>${r.kcal}</b><small>kcal</small></div></div>
          <div class="plNm"><span>Proteine <b>${r.p} g</b> · ${Math.round(r.p * 4 / r.kcal * 100)}%</span><span>Carboidrati <b>${r.c} g</b> · ${Math.round(r.c * 4 / r.kcal * 100)}%</span><span>Grassi <b>${r.f} g</b> · ${Math.round(r.f * 9 / r.kcal * 100)}%</span>${r.ffm ? `<span>Massa magra <b>${r.ffm} kg</b></span>` : ''}</div>${r.c < 50 ? '<p class="note" style="color:var(--tx-err,#c62828)">Carboidrati molto bassi: riduci proteine o grassi per kg.</p>' : ''}` : `<p class="note" style="color:var(--tx-err,#c62828)">Per calcolare il BMR ${r.why}.</p>`; };
      b.addEventListener('input', show); b.addEventListener('change', show); show();
      b.addEventListener('click', e => { const t = e.target.closest('[data-nd]'); if (!t) return; const r = calcNeed(read()); if (!r.bmr) return toast('Mancano dei dati per il calcolo');
        P.need = Object.assign({}, n, { bmr: r.bmr, tdee: r.tdee, kcal: r.kcal, at: new Date().toISOString().slice(0, 10) }); ['kg', 'cm', 'eta', 'bf', 'laf', 'goal', 'pk', 'fk'].forEach(k => { if (P.need[k] !== '' && P.need[k] != null) P.need[k] = +P.need[k]; });
        if (t.dataset.nd === 'all' && P.days) { syncDay(); P.days.forEach(d => { d.p = r.p; d.c = r.c; d.f = r.f; d.kcal = r.kcal; }); }
        P.p = r.p; P.c = r.c; P.f = r.f; if (P.days) syncDay(); if (P.nweeks > 1) recalc(true); m.remove(); draw(); toast(`Obiettivi aggiornati: ${r.kcal} kcal · P ${r.p} · C ${r.c} · G ${r.f}`); }); };
    // colonna di riepilogo (a destra su PC): energia, macro, pasti, micronutrienti
    // riferimenti giornalieri LARN 2014 per adulti [uomo, donna]: PRI o AI; il sodio è l'assunzione adeguata, da non superare
    const LARN = { fiber: [25, 25], ca: [1000, 1000], fe: [10, 18], mg: [240, 240], k: [3900, 3900], zn: [12, 9], cu: [0.9, 0.9], se: [55, 55], phos: [700, 700], sodium: [1500, 1500],
      vitc: [105, 85], vitd: [15, 15], b12: [2.4, 2.4], b1: [1.2, 1.1], b2: [1.6, 1.3], b3: [18, 14], b6: [1.3, 1.3], fol: [400, 400], vita: [700, 600], vite: [13, 12] };
    const larn = k => { const v = LARN[k]; return v ? v[(P.need && P.need.sex === 'F') ? 1 : 0] : 0; };
    const sideHtml = () => { const S = sumMeals(), T = { kcal: P.p * 4 + P.c * 4 + P.f * 9, p: +P.p || 0, c: +P.c || 0, f: +P.f || 0 }, pk = S.p * 4, ck = S.c * 4, fk = S.f * 9, tk = pk + ck + fk || 1;
      const a1 = pk / tk * 100, a2 = a1 + ck / tk * 100, df = (v, t) => { const d = R(v - t); return t ? ` <em class="${Math.abs(d) > t * .05 ? 'off' : ''}">(${d > 0 ? '+' : ''}${d})</em>` : ''; };
      const bar = (v, t) => `<i><u style="width:${t ? Math.min(100, v / t * 100) : 0}%" class="${t && v > t * 1.05 ? 'ov' : ''}"></u></i>`;
      const F = P.meals.flatMap((m, i) => foodsOf(cur(i))), mic = MICL.map(([k, l, u]) => { const V = F.map(x => refVal(x, k)).filter(v => isFinite(v)); return V.length ? [k, l, V.reduce((a, v) => a + v, 0), V.length, u] : null; }).filter(Boolean);
      return `<div class="plSc"><h4>${P.days ? esc(P.days[dIx].n || 'Giornata') : 'Giornata'}</h4><div class="plSe"><span>Energia</span><b>${R(S.kcal)}${T.kcal ? '/' + R(T.kcal) : ''} kcal${df(S.kcal, T.kcal)}</b></div>${bar(S.kcal, T.kcal)}
        <div class="plSd"><div class="plDo" style="background:conic-gradient(var(--blu) 0 ${a1}%,#f0a020 ${a1}% ${a2}%,#0b0d12 ${a2}% 100%)"><span>${R(S.kcal)}<small>kcal</small></span></div><div>${[['p', 'Prot', 'var(--blu)'], ['c', 'Carb', '#c07a00'], ['f', 'Gras', '#0b0d12']].map(([k, l, c]) => `<div style="color:${c}"><b>${l}</b> ${R(S[k])}${T[k] ? '/' + R(T[k]) : ''} g${df(S[k], T[k])}</div>`).join('')}</div></div></div>
        <div class="plSc"><h4>Pasti</h4>${P.meals.map((m, i) => { const h = cur(i); return `<button type="button" class="plSm" data-a="sgo" data-i="${i}"><span><b>${esc(m.n || 'Pasto')}</b><small>${esc(m.t || '')}</small></span><span>${R(h.kcal)} kcal<small>P ${R(h.p)} · C ${R(h.c)} · G ${R(h.f)}</small></span>${bar(+h.kcal || 0, T.kcal)}</button>`; }).join('') || '<p class="note">Nessun pasto.</p>'}</div>
        <div class="plSc"><h4>Micronutrienti</h4>${mic.length ? mic.map(([k, l, v, n, u]) => `<div class="plSe"><span>${l}${n < F.length ? ` <small>(${n}/${F.length} alimenti)</small>` : ''}</span><b>${fmtM(v)} ${u}${larn(k) ? ` <small>/ ${String(larn(k)).replace('.', ',')}</small>` : ''}</b></div>${larn(k) ? bar(v, larn(k)) : ''}`).join('') + `<p class="note">Riferimenti LARN 2014, adulto ${P.need && P.need.sex === 'F' ? 'donna' : 'uomo'} (sodio: quantità adeguata da non superare). Valori degli alimenti classici: CREA. Conta solo gli alimenti che hanno il dato.</p>` : '<p class="note">Gli alimenti di questo piano non hanno ancora i micronutrienti: arrivano con gli alimenti scelti dal database (es. fibre, calcio, ferro).</p>'}</div>`; };
    // pasti a tendina (chiusi: la giornata intera in una schermata) e frecce tra le settimane
    let wv = 0, setOpen = false, wkM = null; const openM = new Set();
    // posizione della sezione "Obiettivi, nome e impostazioni del piano": preferenza strutturale del professionista (default in alto)
    let setPos = (dc().prof && dc().prof.prefs && dc().prof.prefs.plSetPos) || localStorage.getItem('plSetPos') || 'top';
    const saveSetPos = () => { localStorage.setItem('plSetPos', setPos); const d = dc(); if (d.sb && d.me && d.prof) { const prefs = Object.assign({}, d.prof.prefs || {}, { plSetPos: setPos }); d.prof.prefs = prefs; d.sb.from('profiles').update({ prefs }).eq('id', d.me.id).then(() => {}, () => {}); } };
    // ricerca nell'editor: prima gli alimenti presenti nel piano (vai alla riga), poi il database per aggiungerne di nuovi
    let qMeal = 0, qText = '', qSeq = 0, qTm = null, qDb = [], qHi = 0, qPlanHits = [];
    const normS = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const matchQ = (q, text) => { const Q = normS(q).split(/\s+/).filter(Boolean); if (!Q.length) return false; const T = normS(text), W = T.split(/[^a-z0-9]+/).filter(Boolean);
      return Q.every(w => { const sw = w.length > 3 ? w.replace(/[aeiou]$/, '') : w; return T.includes(w) || W.some(x => x.startsWith(w) || (sw.length >= 3 && x.startsWith(sw)) || (x.length >= 3 && w.startsWith(x))); }); };
    const planHits = q => { const out = [];
      const days = P.days ? P.days.map((d, k) => ({ d, k })) : [{ d: { meals: P.meals, n: '' }, k: 0 }];
      days.forEach(({ d, k }) => { const meals = (k === dIx ? P.meals : d.meals) || [];
        meals.forEach((m, i) => { const meal = m.n || ('Pasto ' + (i + 1));
          const scan = (o, opt) => foodsOf(o).forEach((x, j) => { if (matchQ(q, x.name + ' ' + (x.brand || ''))) out.push({ x, day: k, dayN: d.n || '', i, j, opt, alt: -1, meal });
            (x.alts || []).forEach((y, kk) => { if (matchQ(q, y.name + ' ' + (y.brand || ''))) out.push({ x: y, day: k, dayN: d.n || '', i, j, opt, alt: kk, meal, base: x.name }); }); });
          scan(m, 0); (m.opts || []).forEach((op, oi) => scan(op, oi + 1)); }); });
      return out; };
    const gotoHit = h => { if (P.days && h.day !== dIx) { syncDay(); loadDay(h.day); } act[h.i] = h.opt || 0; openM.add(h.i); draw();
      const row = bx.querySelector(h.alt >= 0 ? `[data-arow="${h.i}:${h.j}:${h.alt}"]` : `[data-frow="${h.i}:${h.j}"]`);
      if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('plFlash'); setTimeout(() => row.classList.remove('plFlash'), 2600); const inp = row.querySelector('input'); if (inp) setTimeout(() => inp.focus(), 350); } };
    const qPaintHi = () => { bx.querySelectorAll('[data-dq]').forEach(b => b.classList.toggle('plQHi', +b.dataset.dq === qHi)); const el = bx.querySelector(`[data-dq="${qHi}"]`); if (el) el.scrollIntoView({ block: 'nearest' }); };
    const qInsertHi = () => { const x = qDb[qHi] || qDb[0]; if (!x) { if (qPlanHits[0]) gotoHit(qPlanHits[0]); return; }
      if (hist) hist.label('Inserisci alimento dalla ricerca');
      qText = ''; qDb = []; qHi = 0;
      insertFood(qMeal, Object.assign({}, x, { g: x.serving || 100 })); };
    const runQ = async () => { const el = bx.querySelector('#plQR'); if (!el) return; const q = qText.trim(); if (!q) { el.innerHTML = ''; qDb = []; return; }
      const hits = planHits(q); qPlanHits = hits;
      el.innerHTML = `<div class="plQSec">Nel piano · ${hits.length} ${hits.length === 1 ? 'corrispondenza' : 'corrispondenze'}</div>`
        + (hits.map((h, k) => `<button type="button" class="plQIt" data-pq="${k}">${img(h.x.img, foodIco(h.x))}<span class="g"><b>${esc(h.x.name)}</b>${h.x.brand ? ' · ' + esc(h.x.brand) : ''}<small>${h.dayN ? esc(h.dayN) + ' · ' : ''}${esc(h.meal)}${h.opt ? ' · Opzione ' + LET(h.opt) : ''}${h.alt >= 0 ? ' · variante di ' + esc(h.base) : ''} · ${qty(h.x)}</small></span><span class="chip">Vai alla riga</span></button>`).join('') || '<p class="note">Nessun alimento del piano corrisponde.</p>')
        + `<div class="plQSec">Aggiungi dal database a «${esc((P.meals[qMeal] || {}).n || 'pasto')}»</div><div class="plQHint">Invio inserisce il primo risultato · frecce per scegliere · ★ preferiti per primi</div><div id="plQDb"><p class="note">Cerco…</p></div>`;
      el.querySelectorAll('[data-pq]').forEach(b => b.onclick = () => gotoHit(hits[+b.dataset.pq]));
      const renderDb = (L, more) => { const db = bx.querySelector('#plQDb'); if (!db) return;
        // stabilità: quando i confezionati arrivano in ritardo non devono scalzare il
        // risultato evidenziato (Invio deve inserire ciò che l'utente sta vedendo)
        const hiKey = qDb[qHi] ? (window.FOODPRE ? FOODPRE.foodKey(qDb[qHi]) : (qDb[qHi].name + '|' + (qDb[qHi].brand || ''))) : null;
        qDb = window.FOODPRE ? (() => { const r = FOODPRE.rank(L, q, FOODPRE.store()), seen = new Set(r); return r.concat(L.filter(x => !seen.has(x) && !FOODPRE.isPack(x)), L.filter(x => !seen.has(x) && FOODPRE.isPack(x))).slice(0, 10); })() : L.slice(0, 10);
        if (hiKey && window.FOODPRE) { const ni = qDb.findIndex(x => FOODPRE.foodKey(x) === hiKey); qHi = ni >= 0 ? ni : 0; }
        if (qHi >= qDb.length) qHi = 0;
        db.innerHTML = (qDb.map((x, k) => `<div class="plQIt${k === qHi ? ' plQHi' : ''}" data-dq="${k}" role="button" tabindex="-1">${window.FOODS && FOODS.pic ? FOODS.pic(x) : img(x.img, foodIco(x))}<span class="g"><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${R(x.kcal)} kcal per 100 g${x.tag ? ' · ' + esc(x.tag) : ''}${window.FOODPRE && FOODPRE.getFoodPreset(x) ? ' · con varianti preset' : ''}</small></span><button type="button" class="plStar${window.FOODPRE && FOODPRE.isFav(x) ? ' on' : ''}" data-favq="${k}" title="Preferito: compare per primo nella ricerca" aria-label="Segna come preferito">${window.FOODPRE && FOODPRE.isFav(x) ? '★' : '☆'}</button><span class="chip">+ Aggiungi</span></div>`).join('') || (more ? '' : '<p class="note">Niente trovato nel database.</p>')) + (more ? '<p class="note">Cerco anche tra i prodotti confezionati…</p>' : '');
        db.querySelectorAll('[data-dq]').forEach(b => b.onclick = e => { if (e.target.closest('[data-favq]')) return; qHi = +b.dataset.dq; qInsertHi(); });
        db.querySelectorAll('[data-favq]').forEach(b => b.onclick = e => { e.stopPropagation(); if (!window.FOODPRE) return; const x = qDb[+b.dataset.favq]; const on = FOODPRE.toggleFav(x); b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; toast(on ? x.name + ' tra i preferiti: comparirà per primo' : x.name + ' tolto dai preferiti'); renderDb(L, more); });
        if (window.FOODS && FOODS.live) FOODS.live(db); };
      const my = ++qSeq; let L = [];
      try { L = window.FOODS && FOODS.search ? await Promise.race([FOODS.search(q), new Promise(res => setTimeout(() => res(null), 2500))]) : null; if (L == null) L = (await FOODS.list(true)).filter(x => matchQ(q, x.name + ' ' + (x.brand || ''))); } catch (e) { L = []; }
      if (my !== qSeq || !bx.querySelector('#plQDb')) return;
      L = (L || []).filter(x => x.kcal != null).slice(0, 60); renderDb(L, q.length >= 3);
      if (q.length >= 3) { try { const r = await fetch('/api/food?q=' + encodeURIComponent(q), { signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined }).then(r => r.json()); if (my !== qSeq || !bx.querySelector('#plQDb')) return;
        const seen = new Set(L.map(x => (x.name + '|' + (x.brand || '')).toLowerCase()));
        // i prodotti in commercio sono confezionati: marcati _pack, in classifica vanno dopo i generici
        L = L.concat((r.items || []).filter(x => x.kcal != null && !seen.has((x.name + '|' + (x.brand || '')).toLowerCase())).map(x => Object.assign({}, x, { _pack: 1 }))).slice(0, 60); renderDb(L, false); } catch (e) { if (my === qSeq) renderDb(L, false); } } };
    const fD = (d, k) => { if (!d) return ''; const x = new Date(new Date(d + 'T12:00').getTime() + k * 7 * 864e5); return x.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); };
    const wkMeal = i => wkM ? wkM[i] : null;
    const wkForDay = wk => { if (!P.days || !dIx || !wk) return wk; const b0 = (P.weeks && P.weeks[0]) || P.days[0]; const o = { ...wk, p: Math.max(0, (+P.p || 0) + (wk.p - (+b0.p || 0))), c: Math.max(0, (+P.c || 0) + (wk.c - (+b0.c || 0))), f: Math.max(0, (+P.f || 0) + (wk.f - (+b0.f || 0))) }; o.kcal = o.p * 4 + o.c * 4 + o.f * 9; return o; }; // la progressione è calcolata sulla prima giornata: sulle altre si applica la stessa variazione
    bx.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('plSet')) setOpen = e.target.open; }, true);
    const wkNav = () => { if (!window.PROG || !(P.nweeks > 1) || !Array.isArray(P.weeks) || !P.weeks.length || P.mode === 'macros') return ''; if (wv >= P.weeks.length) wv = 0; const k = wv, x = P.weeks[k];
      return `<div class="plWk"><button type="button" data-a="wv" data-d="-1" ${k ? '' : 'disabled'} aria-label="Settimana prima">‹</button><div class="g"><b>Settimana ${k + 1} di ${P.nweeks}${x.brk ? ' · pausa' : ''}</b><small>${P.start ? fD(P.start, k) + ' – ' + fD(P.start, k + 1 - 1 / 7) : ''}${k ? ' · pasti riscalati per questa settimana' : ' · base del piano'}</small>
        <div class="plWkM"><span>${R(x.kcal)} kcal</span>${['p', 'c', 'f'].map(q => `<label>${{ p: 'P', c: 'C', f: 'G' }[q]}<input data-wc="${k}:${q}" value="${x[q]}" inputmode="numeric"></label>`).join('')}</div></div><button type="button" data-a="wv" data-d="1" ${k < P.weeks.length - 1 ? '' : 'disabled'} aria-label="Settimana dopo">›</button></div>`; };
    const draw = () => {
      Object.keys(mxTouched).forEach(k => delete mxTouched[k]);
      P.meals.forEach(mealFromFoods);
      wkM = wv > 0 && window.PROG && Array.isArray(P.weeks) && P.weeks[wv] ? PROG.mealsForWeek(P, wkForDay(P.weeks[wv])) : null;
      const sc = bx.scrollTop;
      const setHtml = () => `<details class="plSet"${setOpen ? ' open' : ''}><summary>Obiettivi e impostazioni del piano<button type="button" class="chip plSetMv" data-a="setmove" title="Sposta questa sezione">${setPos === 'top' ? 'Sposta in basso ↓' : 'Sposta in alto ↑'}</button></summary>
        ${P.mode === 'macros' || P.days ? '' : '<div style="margin:6px 0"><button type="button" class="chip" data-a="dadd">+ Giornata diversa (es. riposo)</button></div>'}
        <div class="plTot"><div class="plG"><label>Obiettivo proteine (g)<input data-k="p" value="${P.p}" inputmode="numeric"></label><label>Carboidrati (g)<input data-k="c" value="${P.c}" inputmode="numeric"></label><label>Grassi (g)<input data-k="f" value="${P.f}" inputmode="numeric"></label><label>Kcal obiettivo<input value="${P.p * 4 + P.c * 4 + P.f * 9}" disabled></label></div>
</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button type="button" class="chip" data-a="mode" data-m="meals" style="${P.mode !== 'macros' ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">Piano con i pasti</button><button type="button" class="chip" data-a="mode" data-m="macros" style="${P.mode === 'macros' ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">Solo i macro del giorno</button>
          <label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" data-o="show_kcal" ${P.show_kcal !== false ? 'checked' : ''} style="width:auto;min-height:0"> vede le kcal</label><label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" data-o="show_macros" ${P.show_macros !== false ? 'checked' : ''} style="width:auto;min-height:0"> vede i grammi dei macro</label></div>
        ${P.mode === 'macros' ? '' : `<label style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:14px;margin:4px 0 6px">Varianti e opzioni equivalenti per<select data-ref style="width:auto;min-height:34px"><option value="">Eredita dalle impostazioni (${refLbl(PROREF)})</option>${REFS.map(r => `<option value="${r[0]}" ${P.altRef === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select><span class="note">vale per tutto il piano; sul gruppo di un alimento e sulla singola variante puoi scegliere diversamente. Quantità arrotondate a 0 o 5 g.</span></label>`}
        <label style="display:block;font-size:12px;color:var(--mut);margin-top:10px">Nota generale per il cliente<textarea class="plMt" data-k="note" placeholder="Es. bevi almeno 2 litri d'acqua">${esc(P.note || '')}</textarea></label>

        ${wkHtmlE()}</details>`;
      bx.innerHTML = `<div class="plMain"><div class="plHd"><div><h2>${tpl ? 'Modello di piano alimentare' : 'Piano alimentare di ' + esc(cname || 'cliente')}</h2><p class="note" style="margin:0">${DR ? '' : (data ? 'Ultimo salvataggio ' + fmtDT(data.updated_at) + '. ' : '') + (draft ? (draft._note != null ? draft._note : 'Stai partendo da una versione dello storico. ') : '')}Aggiungi gli alimenti a ogni pasto: totali e macro si aggiornano subito.</p></div><button class="plX" data-a="close" aria-label="Chiudi">×</button></div>${psHead(DR, data)}
        <label class="plLb plNmL">${tpl ? 'Nome del modello <small class="note">(diventa il titolo del piano che vede il cliente)</small>' : 'Nome del piano <small class="note">(è il titolo che vede il cliente)</small>'}<input data-k="name" value="${esc(P.name || '')}" placeholder="Es. Fase 1 · ricomposizione" maxlength="200"></label><p class="note" id="plNmW" hidden style="color:var(--tx-err,#c62828);margin:2px 0 6px"></p>${tpl ? `<label class="plLb">Cartella (facoltativa)<input id="plFo" value="${esc(tpl.folder || '')}" placeholder="Es. Dimagrimento"></label>` : ''}
        ${cliHtml()}${window.PROG ? `<div class="plPg"><span class="g">📈 <b>Progressione</b> <small>${P.prog && PROG.byId(P.prog) ? esc(PROG.byId(P.prog).name) + ' · ' + P.nweeks + ' settimane' : 'nessuna: stesse calorie ogni settimana'}</small></span>${P.prog ? '<button type="button" class="chip" data-a="pgEd" title="Vedi e modifica i campi di questa progressione">Modifica</button>' : ''}<button type="button" class="btn" data-a="pgIns" style="min-height:36px;padding:4px 12px">${P.prog ? 'Cambia' : 'Inserisci'}</button>${P.prog ? '<button type="button" class="plX" data-a="pgOff" aria-label="Togli la progressione" title="Togli la progressione">×</button>' : ''}</div>` : ''}
        ${setPos === 'top' ? setHtml() : ''}
        ${P.mode === 'macros' ? '' : P.days ? `<div class="plDyB"><b style="font-size:13px">Giornate del piano</b> <span class="note">il cliente sceglie la giornata (se si chiamano come i giorni della settimana la trova già pronta)</span><div class="plDy">${P.days.map((d, k) => `<button type="button" data-a="day" data-k="${k}" class="${k === dIx ? 'on' : ''}">${esc(d.n || 'Giornata ' + (k + 1))}</button>`).join('')}<button type="button" data-a="dadd" data-k="${dIx}">+ Giornata</button></div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input data-dn="${dIx}" value="${esc(P.days[dIx].n || '')}" placeholder="Nome della giornata" aria-label="Nome della giornata" style="max-width:240px;min-height:34px"><button type="button" class="chip" data-a="dyL" data-k="${dIx}" ${dIx ? '' : 'disabled'} aria-label="Sposta giornata a sinistra" title="Sposta giornata a sinistra">←</button><button type="button" class="chip" data-a="dyR" data-k="${dIx}" ${dIx < P.days.length - 1 ? '' : 'disabled'} aria-label="Sposta giornata a destra" title="Sposta giornata a destra">→</button><button type="button" class="chip" data-a="dyDel" data-k="${dIx}">Togli questa giornata</button></div></div>` : ''}
        ${wkNav()}
          ${P.mode === 'macros' ? '' : `<div class="plStk"><p class="note" style="margin:0 0 4px">Somma dei pasti rispetto all'obiettivo</p><div id="plBar">${totBar()}</div></div>
          <div class="plSrch"><div class="plSrchRow"><input id="plQ" placeholder="Cerca nel piano o aggiungi un alimento: es. olio" autocomplete="off" enterkeyhint="search" value="${esc(qText)}" aria-label="Cerca nel piano o aggiungi un alimento"><select id="plQM" aria-label="Pasto per le aggiunte dal database">${P.meals.map((m, k) => `<option value="${k}" ${k === qMeal ? 'selected' : ''}>Aggiungi a: ${esc(m.n || 'Pasto ' + (k + 1))}</option>`).join('')}</select></div><div id="plQR"></div></div>`}
        ${P.mode === 'macros' ? '<p class="note">Il cliente vede solo i totali del giorno e compone i pasti da solo nel Diario: tu vedi cosa registra.</p>' : `
        ${P.meals.map((m, i) => { const F = foodsOf(m), h = wkMeal(i) || m, op = openM.has(i), nO = (m.opts || []).length; return `<div class="plM${op ? ' on' : ''}">
          <button type="button" class="plMh" data-a="mtog" data-i="${i}" aria-expanded="${op}"><span class="t">${esc(m.t || '')}</span><span class="g"><b>${esc(m.n || 'Pasto')}</b><small>${F.length ? F.length + (F.length === 1 ? ' alimento' : ' alimenti') : 'senza alimenti'}${nO ? ' · ' + (nO + 1) + ' opzioni' : ''}</small></span><span class="k">${R(h.kcal)} kcal<small>P ${R(h.p)} · C ${R(h.c)} · G ${R(h.f)}</small></span><span class="ch">▾</span></button>
          ${!op ? '' : `<div class="plMb">
          <div class="plMe"><label>Pasto<input data-i="${i}" data-f="n" value="${esc(m.n || '')}"></label><label>Ora<input data-i="${i}" data-f="t" value="${esc(m.t || '')}" placeholder="facoltativa"></label>
            ${['kcal', 'p', 'c', 'f'].map(q => `<label>${{ kcal: 'Kcal', p: 'P', c: 'C', f: 'G' }[q]}<input data-i="${i}" data-f="${q}" data-mm="${i}:${q}" value="${R(m.mxT && m.mxT[q] != null ? m.mxT[q] : m[q])}" inputmode="numeric" ${allVal(m) ? 'title="Scrivi il valore desiderato: i grammi degli alimenti si adattano in proporzione"' : ''}></label>`).join('')}
            <button type="button" class="plX" data-a="del" data-i="${i}" aria-label="Togli pasto" title="Togli pasto">×</button></div>
          <div class="plMx" data-mx="${i}">${mxHtml(m, i, true)}</div>
          ${(m.opts || []).length ? `<div class="plOp">${[m, ...m.opts].map((o, k) => `<button type="button" data-a="opt" data-i="${i}" data-k="${k}" class="${(act[i] || 0) === k ? 'on' : ''}">Opzione ${LET(k)}${k && o.n ? ' · ' + esc(o.n) : ''}</button>`).join('')}<button type="button" data-a="oadd" data-i="${i}">+ Opzione</button></div>${act[i] ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px"><input data-on="${i}" value="${esc(cur(i).n || '')}" placeholder="Nome dell'opzione, es. Colazione salata" style="max-width:260px;min-height:34px"><small class="note" data-ot="${i}">${allVal(cur(i)) ? `${R(cur(i).kcal)} kcal · P ${R(cur(i).p)} · C ${R(cur(i).c)} · G ${R(cur(i).f)} (opzione A: ${R(m.kcal)} kcal)` : ''}</small><button type="button" class="chip" data-a="ofit" data-i="${i}">Adegua all'opzione A</button><button type="button" class="chip" data-a="odel" data-i="${i}">Togli opzione</button></div>` : ''}` : ''}
          <div style="margin-top:6px">${foodsHtml(cur(i), i)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn" data-a="fadd" data-i="${i}" style="min-height:38px;padding:6px 14px">+ Alimento</button><button type="button" class="chip" data-a="radd" data-i="${i}" title="Inserisce tutti gli alimenti di una ricetta o di un pasto già costruito">+ Ricetta o pasto salvato</button>${F.length ? `<button type="button" class="chip" data-a="msave" data-i="${i}" title="Lo ritrovi cercandolo per nome">Salva questo pasto</button><button type="button" class="chip" data-a="mpreSave" data-i="${i}" title="Pasto completo di varianti e opzioni, riusabile in ogni piano">Salva come preset pasto</button>` : ''}${i > 0 ? `<button type="button" class="chip" data-a="up" data-i="${i}">↑</button>` : ''}<button type="button" class="chip" data-a="dup" data-i="${i}">Duplica</button>${(m.opts || []).length ? '' : `<button type="button" class="chip" data-a="oadd" data-i="${i}">+ Opzione alternativa del pasto</button>`}<button type="button" class="chip" data-a="orec" data-i="${i}" title="Una ricetta come opzione alternativa del pasto">+ Opzione da ricetta</button>${allVal(m) ? '' : `<span class="note" style="align-self:center">${F.length ? 'Alcuni alimenti non hanno i valori: macro del pasto a mano finché non li completi.' : 'Senza alimenti: macro a mano o con "Ripartisci".'}</span>`}</div>
          <textarea class="plMt" data-i="${i}" data-f="note" placeholder="Indicazioni (facoltativo), es. verdura libera">${esc(cur(i).note || '')}</textarea></div>`}</div>`; }).join('')}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button type="button" class="chip" data-a="add">+ Pasto</button><button type="button" class="chip" data-a="mpreAdd" title="Inserisce un tuo pasto preimpostato, completo di varianti">+ Pasto da preset</button><button type="button" class="chip plSideB" data-a="side">📊 Riepilogo e micronutrienti</button><button type="button" class="chip" data-a="mall">${openM.size ? 'Chiudi tutti i pasti' : 'Apri tutti i pasti'}</button><button type="button" class="chip" data-a="split">Ripartisci i macro sui pasti senza alimenti</button><button type="button" class="chip" data-a="goal">Usa la somma dei pasti come obiettivo</button></div>`}
${setPos === 'bottom' ? setHtml() : ''}
        <div class="plFt">${window.PLANHIST ? PLANHIST.barHtml(P.autosave) : ''}${tpl ? '<span class="note">Salvalo come modello oppure come piano di uno o più clienti.</span>' : '<label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" id="plN" checked style="width:auto;min-height:0"> Avvisa in chat</label>'}<button type="button" class="chip" data-a="close">Chiudi</button>${tpl ? '<button type="button" class="btn ghost" data-a="asg" title="Diventa il piano dei clienti che scegli">Salva come piano…</button>' : '<button type="button" class="btn ghost" data-a="stpl" title="Copia questo piano tra i tuoi modelli">Salva come modello</button><button type="button" class="btn ghost" data-a="asg" title="Dai questo piano anche ad altri clienti">Assegna…</button>' + (DR ? psFoot(DR) : (window.PSTATE && cid ? '<button type="button" class="btn ghost" data-a="dnew" title="Lo salvi tra le Bozze: il cliente non lo vede e il suo piano attuale non cambia">📝 Salva come bozza</button>' + (window.PLANSCHED ? '<button type="button" class="btn ghost" data-a="dsched" title="Ne fa una bozza e la invia da sola alla data e ora che scegli: fino ad allora il piano attuale del cliente non cambia">📅 Programma invio</button>' : '') : '') + (window.PLANMSG && cid ? '<button type="button" class="btn ghost ftSend" data-a="send" title="Salva e invia al cliente con un tuo messaggio: lo vede per primo quando apre il piano">✈️ Invia al cliente</button>' : ''))}${DR ? '' : `<button type="button" class="btn" data-a="save">${tpl ? 'Salva modello' : 'Salva piano'}</button>`}</div></div><aside class="plSide" id="plSide">${sideHtml()}</aside>`;
      bx.scrollTop = sc;
      if (qMeal >= P.meals.length) qMeal = 0;
      if (qText.trim()) runQ();
      // anteprime derivate ricalcolate sui dati appena disegnati (DOM ora allineato):
      // copre anche il ripristino storico Annulla/Ripeti, che passa da draw()
      P.meals.forEach((m, i) => mxPaint(i)); paintTot();
      if (window.PNAME && !tpl) PNAME.watch(bx.querySelector('[data-k="name"]'), bx.querySelector('#plNmW'), cid);
      histTick();
    };
    const paintTot = () => { const b = bx.querySelector('#plBar'); if (b) b.innerHTML = totBar(); const sd = bx.querySelector('#plSide'); if (sd) sd.innerHTML = sideHtml(); };
  // macro per pasto: campi Kcal/P/C/G editabili; i grammi si adattano in proporzione (logica in mealmacro.js)
  const mxTouched = {}; // campi toccati per pasto (indice -> {kcal,p,c,f}) finché non si applica o si ridisegna
  const mxFields = i => { const v = {}; ['kcal', 'p', 'c', 'f'].forEach(q => { const n = bx.querySelector(`[data-mm="${i}:${q}"]`); v[q] = n ? num(n.value) : null; }); return v; };
  const mxTargets = (i, domOk = true) => { const m = P.meals[i], v = domOk ? mxFields(i) : {}, t = mxTouched[i] || {}, out = {};
    // AS: l'obiettivo digitato vive sul pasto (m.mxT): sopravvive a rimozioni/aggiunte di
    // alimenti (draw azzera mxTouched) e ad Annulla/Ripeti (lo snapshot di P lo include).
    // AT2: 0 o campo vuoto = nessun obiettivo (azzeramento esplicito dell'utente):
    // mai un bersaglio 0, né da mxT né dai campi, altrimenti svuotare il campo
    // ricreerebbe un obiettivo fantasma a 0 tramite il fallback qui sotto.
    const pt = m.mxT || {}; ['kcal', 'p', 'c', 'f'].forEach(q => { if (pt[q]) out[q] = pt[q]; });
    ['kcal', 'p', 'c', 'f'].forEach(q => { if (t[q] && v[q]) out[q] = v[q]; });
    if (!Object.keys(out).length) ['kcal', 'p', 'c', 'f'].forEach(q => { if (v[q] && Math.abs(v[q] - R(m[q])) > (q === 'kcal' ? 1 : 0)) out[q] = v[q]; });
    return out; };
  const mxFmt = (a, T) => { const d = (k, u) => T && T[k] != null ? ` <span class="${Math.abs(a[k] - T[k]) > (k === 'kcal' ? Math.max(5, T[k] * .02) : Math.max(1, T[k] * .03)) ? 'off' : ''}">(${a[k] - T[k] > 0 ? '+' : ''}${R(a[k] - T[k])}${u} su ${R(T[k])})</span>` : '';
    return `<b>${R(a.kcal)} kcal</b>${d('kcal', '')} · P <b>${R(a.p)}</b>${d('p', ' g')} · C <b>${R(a.c)}</b>${d('c', ' g')} · G <b>${R(a.f)}</b>${d('f', ' g')}`; };
  function mxHtml(m, i, fromDraw = false) {
    if (!window.MEALMACRO) return '';
    const F = foodsOf(m);
    if (!allVal(m)) { const kc = MEALMACRO.kcalFromMacros(m.p, m.c, m.f); return F.length ? '<span class="plMxR">Alcuni alimenti senza valori: macro a mano, adattamento non disponibile.</span>' : `<span class="plMxK">Calorie dai macro: ${R(kc)} kcal</span><span class="plMxR">calcolate dai macro scritti (P×4 + C×4 + G×9)</span>`; }
    // da draw() il DOM contiene ancora i campi del disegno precedente: i bersagli
    // si leggono solo dai dati (mxTouched azzerato a inizio draw), mai dai campi vecchi,
    // altrimenti dopo Annulla/Ripeti l'anteprima resta sui valori pre-ripristino.
    const T = mxTargets(i, !fromDraw), keys = Object.keys(T);
    if (!keys.length) return `<span class="plMxR">Valori calcolati dagli alimenti. Scrivi Kcal o macro diversi e adatta i grammi in proporzione.</span>`;
    const v = fromDraw ? { kcal: m.kcal, p: m.p, c: m.c, f: m.f } : mxFields(i), macroTouched = ['p', 'c', 'f'].some(q => T[q] != null);
    const kcalMac = macroTouched && T.kcal == null ? `<span class="plMxK">Calorie dai macro scritti: ${R(MEALMACRO.kcalFromMacros(v.p, v.c, v.f))} kcal</span>` : '';
    const r = MEALMACRO.adapt(F, T);
    if (!r.ok) return kcalMac + `<span class="plMxR">${esc(r.note)}</span>`;
    return kcalMac + `<span class="plMxR">Dopo l'adattamento: ${mxFmt(r.achieved, T)}${r.exact ? '' : ' · valori esatti non raggiungibili con questi alimenti'}</span><button type="button" class="btn" data-a="mxapply" data-i="${i}" style="min-height:34px;padding:4px 12px">Adatta i grammi</button>`;
  }
  const mxPaint = i => { const el = bx.querySelector(`[data-mx="${i}"]`); if (el) el.innerHTML = mxHtml(P.meals[i], i); };
  const mxApply = i => { const m = P.meals[i]; if (!m || !window.MEALMACRO || !allVal(m)) return;
    const T = mxTargets(i); if (!Object.keys(T).length) return;
    const F = foodsOf(m), r = MEALMACRO.adapt(F, T); if (!r.ok) return toast(r.note);
    F.forEach((x, j) => { if (isU(x)) x.q = r.qtys[j]; else x.g = r.qtys[j]; });
    F.forEach(x => (x.alts || []).forEach(y => eqAlt(x, y, effRef(x, y)))); // le varianti seguono la stessa equivalenza di sempre
    mealFromFoods(m); (m.opts || []).forEach(op => scaleOpt(op, m, ref())); // le opzioni si adeguano all'opzione A come già avviene
    // AT2: l'obiettivo resta attivo anche dopo l'applicazione (m.mxT non si consuma):
    // la riga "Dopo l'adattamento" resta visibile con lo scarto ricalcolato e ogni
    // modifica successiva (rimozioni incluse) la ricalcola verso lo stesso obiettivo.
    // Si azzera solo svuotando il campo obiettivo (o scrivendo 0).
    delete mxTouched[i]; draw();
    toast(r.exact ? `Pasto adattato: ${R(m.kcal)} kcal · P ${R(m.p)} · C ${R(m.c)} · G ${R(m.f)}` : `Pasto adattato il più possibile: ${R(m.kcal)} kcal · P ${R(m.p)} · C ${R(m.c)} · G ${R(m.f)} (scostamenti residui dai valori richiesti)`); };

    // storico annulla/ripeti + salvataggio automatico (snapshot dell'intero piano: pasti, grammi, macro, varianti, settimane)
    const normalize = () => {
      const noGoal = d => !(+d.p) && !(+d.c) && !(+d.f), fromMeals = (d, L) => { const t = (L || []).reduce((a, m) => ({ p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { p: 0, c: 0, f: 0 }); d.p = R(t.p); d.c = R(t.c); d.f = R(t.f); };
      const keepDay = P.days ? Math.min(Math.max(dIx, 0), P.days.length - 1) : 0; if (P.days) { syncDay(); P.days.forEach(d => { d.n = String(d.n || '').trim(); d.meals.forEach(m => { mealFromFoods(m); if (!m.kcal) m.kcal = m.p * 4 + m.c * 4 + m.f * 9; (m.opts || []).forEach(optTot); }); if (noGoal(d)) fromMeals(d, d.meals); d.kcal = d.p * 4 + d.c * 4 + d.f * 9; }); loadDay(0); }
      P.meals.forEach(m => { (m.opts || []).forEach(optTot); });
      P.meals.forEach(m => { mealFromFoods(m); if (!m.kcal) m.kcal = m.p * 4 + m.c * 4 + m.f * 9; m.n = String(m.n || 'Pasto').trim(); });
      if (noGoal(P)) fromMeals(P, P.meals);
      P.kcal = P.p * 4 + P.c * 4 + P.f * 9;
      if (P.nweeks > 1) recalc(true); else { delete P.weeks; delete P.prog; }
      if (!P.name) delete P.name;
      if (P.days) loadDay(keepDay); // autosave/normalize non deve riportare la selezione alla prima giornata
    };
    const planOut = () => { const T = clone(P); if (T.days && T.days[0]) { T.meals = T.days[0].meals; T.p = +T.days[0].p || 0; T.c = +T.days[0].c || 0; T.f = +T.days[0].f || 0; T.kcal = T.p * 4 + T.c * 4 + T.f * 9; } return T; };
    const stripMxT = T => { if (!T) return T; delete T.mxT; (T.meals || []).forEach(m => delete m.mxT); (T.days || []).forEach(d => (d.meals || []).forEach(m => delete m.mxT)); return T; };
    async function doSave(notify, live) {
      normalize();
      if (DR && !live) { DR = await PSTATE.saveDraft('meal', cid, stripMxT(planOut()), { id: DR.id }); if (hist) hist.rebaseline(); return; }
      if (tpl) {
        if (!P.name) throw new Error('dai un nome al modello per salvare automaticamente');
        const foEl = bx.querySelector('#plFo'); let T = planOut(); delete T.start;
        if (tpl.kind === 'meal') T = Object.assign(clone(P.meals[0] || {}), { name: P.name });
        else if (tpl.kind === 'day') T = { name: P.name, meals: clone(P.meals) };
        if (!(await saveTpl(tpl, 'plan', stripMxT(T), foEl ? foEl.value : ''))) throw new Error('salvataggio del modello non riuscito');
      } else {
        const savedM = stripMxT(planOut());
        const { error: er } = await sb.from('meal_plans').upsert({ client_id: cid, pro_id: me.id, plan: savedM, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
        if (er) throw new Error(er.message);
        if (window.PLANSYNC) PLANSYNC.syncPlan('meal', savedM, cid);
        if (window.GHIST) { GHIST.recordPlan(sb, 'meal_plans', cid, me.id, prevSaved, planOut(), 'Piano alimentare' + (cname ? ' di ' + cname : '')); prevSaved = planOut(); }
        if (DR) DR = await PSTATE.markDraft(DR.id, { status: 'ok', sent_at: new Date().toISOString(), plan: stripMxT(planOut()), name: P.name || null }); // bozza inviata: resta tra gli Approvati
        if (notify && bx.querySelector('#plN') && bx.querySelector('#plN').checked) {
          const nf = P.meals.reduce((a, m) => a + foodsOf(m).length, 0);
          await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ho aggiornato il tuo piano alimentare${P.nweeks > 1 ? ' (programma di ' + P.nweeks + ' settimane, le calorie cambiano in automatico ogni settimana)' : ''}: ${P.kcal} kcal, ${P.p} g proteine, ${P.c} g carboidrati, ${P.f} g grassi${nf ? ', con gli alimenti di ogni pasto' : ''}. Lo trovi in Nutrizione.` });
        }
      }
      if (hist) hist.rebaseline();
    }
    if (window.PLANHIST) {
      hist = PLANHIST.createHist(
        () => { if (P.days) syncDay(); return { P: clone(P), dIx, act: clone(act) }; },
        s => { P = clone(s.P); dIx = s.dIx || 0; act = clone(s.act || {}); if (P.days && P.days[dIx]) { const d = P.days[dIx]; P.meals = d.meals; P.p = +d.p || 0; P.c = +d.c || 0; P.f = +d.f || 0; } Object.keys(mxTouched).forEach(k => delete mxTouched[k]); draw(); P.meals.forEach((m, i) => mxPaint(i)); paintTot(); },
        { dataOf: st => JSON.stringify(st.P) }); // dIx/act sono vista: non creano voci storico
      saver = PLANHIST.createSaver({ enabled: autoOn, save: () => doSave(false), onState: () => PLANHIST.paint(bx, hist, saver, autoOn()) });
      PLANHIST.bindKeys(bx, () => { const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } }, () => { const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } });
      addEventListener('dc-autosave', () => { if (o.isConnected && saver) { saver.schedule(); PLANHIST.paint(bx, hist, saver, autoOn()); } });
    }

    draw(); if (hist) { hist.rebaseline(); if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); } // lo stato appena disegnato è il punto di partenza: niente modifiche fantasma all'apertura; AY r44: ridipingi DOPO il rebaseline, altrimenti lo stato dipinto durante draw() (normalizzazioni mealFromFoods) resta «Modifiche non salvate» a video
    bx.addEventListener('input', e => { const t = e.target;
      if (t.id === 'plQ') { qText = t.value; clearTimeout(qTm); qTm = setTimeout(runQ, 120); return; }
      if (t.dataset.dn != null && P.days && P.days[+t.dataset.dn]) { const k = +t.dataset.dn; P.days[k].n = t.value; const d = bx.querySelector(`[data-a="day"][data-k="${k}"]`); if (d) d.textContent = t.value || 'Giornata ' + (k + 1); return; }
      if (t.dataset.on) { cur(+t.dataset.on).n = t.value; return; }
      if (t.dataset.ag) { const [i, j, k] = t.dataset.ag.split(':').map(Number), y = foodsOf(cur(i))[j].alts[k], v = +String(t.value).replace(',', '.') || 0; if (isU(y)) y.q = v; else y.g = v; const l = bx.querySelector(`[data-al="${i}:${j}:${k}"]`); if (l && hasVal(y)) l.textContent = fLine(y); const lm = bx.querySelector(`[data-am="${i}:${j}:${k}"]`); if (lm) lm.innerHTML = micLine(y); return; }
      if (t.dataset.fg) { const [i, j] = t.dataset.fg.split(':').map(Number), m = P.meals[i], o = cur(i), x = foodsOf(o)[j], v = +String(t.value).replace(',', '.') || 0; if (isU(x)) x.q = v; else x.g = v; mealFromFoods(m);
        const l = bx.querySelector(`[data-fl="${i}:${j}"]`); if (l) l.textContent = fLine(x); const lm = bx.querySelector(`[data-fm="${i}:${j}"]`); if (lm) lm.innerHTML = micLine(x);
        (x.alts || []).forEach((y, k) => { eqAlt(x, y, effRef(x, y)); const n = bx.querySelector(`[data-ag="${i}:${j}:${k}"]`); if (n) n.value = isU(y) ? y.q : R(y.g); const yl = bx.querySelector(`[data-al="${i}:${j}:${k}"]`); if (yl && hasVal(y)) yl.textContent = fLine(y); const ym = bx.querySelector(`[data-am="${i}:${j}:${k}"]`); if (ym) ym.innerHTML = micLine(y); });
        if (o === m) (m.opts || []).forEach(op => scaleOpt(op, m, ref()));
        if (o !== m) { optTot(o); const ot = bx.querySelector(`[data-ot="${i}"]`); if (ot && allVal(o)) ot.textContent = `${R(o.kcal)} kcal · P ${R(o.p)} · C ${R(o.c)} · G ${R(o.f)} (opzione A: ${R(m.kcal)} kcal)`; return; }
        ['kcal', 'p', 'c', 'f'].forEach(q => { const n = bx.querySelector(`[data-mm="${i}:${q}"]`); if (n) n.value = R(m.mxT && m.mxT[q] ? m.mxT[q] : m[q]); }); /* AT2: il campo continua a mostrare l'obiettivo attivo, non il valore corrente */ const hk = bx.querySelector(`.plMh[data-i="${i}"] .k`); if (hk && !wkM) hk.innerHTML = `${R(m.kcal)} kcal<small>P ${R(m.p)} · C ${R(m.c)} · G ${R(m.f)}</small>`; delete mxTouched[i]; mxPaint(i); return paintTot(); }
      if (t.dataset.f === 'note' && t.dataset.i != null) { cur(+t.dataset.i).note = t.value; return; }
      if (t.dataset.f && t.dataset.i != null) { const i2 = +t.dataset.i, m = P.meals[i2]; if (['n', 't', 'note'].includes(t.dataset.f)) m[t.dataset.f] = t.value;
        else if (allVal(m)) { const nv = num(t.value);
          // AT2: campo svuotato o 0 = obiettivo azzerato esplicitamente per quel valore
          if (!String(t.value).trim() || nv === 0) { if (m.mxT) { delete m.mxT[t.dataset.f]; if (!Object.keys(m.mxT).length) delete m.mxT; } if (mxTouched[i2]) delete mxTouched[i2][t.dataset.f]; }
          else { (mxTouched[i2] = mxTouched[i2] || {})[t.dataset.f] = true; (m.mxT = m.mxT || {})[t.dataset.f] = nv; }
          mxPaint(i2); } // con gli alimenti: anteprima in tempo reale, i grammi cambiano con "Adatta i grammi" o Invio
        else { m[t.dataset.f] = num(t.value); if (t.dataset.f !== 'kcal') m.kcal = m.p * 4 + m.c * 4 + m.f * 9; const k = bx.querySelector(`[data-mm="${i2}:kcal"]`); if (k && t.dataset.f !== 'kcal') k.value = m.kcal; paintTot(); mxPaint(i2); } return; }
      if (t.dataset.k === 'name' || t.dataset.k === 'note') { P[t.dataset.k] = t.value; return; }
      if (t.dataset.k) { P[t.dataset.k] = num(t.value); const kc = t.closest('.plG').querySelector('[disabled]'); if (kc) kc.value = P.p * 4 + P.c * 4 + P.f * 9; paintTot(); }
    });
    bx.addEventListener('keydown', e => { const t = e.target;
      if (t.id === 'plQ') {
        if (e.key === 'Enter') { e.preventDefault(); qInsertHi(); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (qDb.length) { qHi = (qHi + (e.key === 'ArrowDown' ? 1 : -1) + qDb.length) % qDb.length; qPaintHi(); } return; }
        if (e.key === 'Escape') { qText = ''; t.value = ''; const el2 = bx.querySelector('#plQR'); if (el2) el2.innerHTML = ''; qDb = []; return; }
        return; }
      if (e.key === 'Enter' && t.dataset && t.dataset.fg) { e.preventDefault(); t.blur(); const q2 = bx.querySelector('#plQ'); if (q2) { q2.focus(); q2.select(); } return; }
      if (e.key === 'Enter' && t.dataset && t.dataset.mm) { e.preventDefault(); mxApply(+t.dataset.mm.split(':')[0]); } });
    bx.addEventListener('change', e => { const t = e.target; if (!hist) return;
      if (t.dataset.phAuto != null && t.matches('select')) { if (t.value === '') delete P.autosave; else P.autosave = t.value === '1'; hist.label('Salvataggio automatico del piano'); histTick(null, 'auto'); toast('Salvataggio automatico: ' + (autoOn() ? 'attivo' : 'spento') + (P.autosave == null ? ' (dalle impostazioni)' : ' per questo piano')); return; }
      const L = t.dataset.fg ? ['Quantità alimento', 'fg:' + t.dataset.fg] : t.dataset.ag ? ['Quantità variante', 'ag:' + t.dataset.ag] : t.dataset.mm ? ['Macro del pasto', 'mm:' + t.dataset.mm] : t.dataset.f ? ['Modifica pasto', 'f:' + t.dataset.i + ':' + t.dataset.f] : t.dataset.k ? ['Impostazioni del piano', 'k:' + t.dataset.k] : t.dataset.w ? ['Settimane e progressione', 'w:' + t.dataset.w] : t.dataset.wc ? ['Valori di una settimana', 'wc:' + t.dataset.wc] : t.dataset.dn != null ? ['Nome giornata', 'dn:' + t.dataset.dn] : t.dataset.on ? ['Nome opzione', 'on:' + t.dataset.on] : null;
      if (L) { hist.label(L[0]); histTick(null, L[1]); }
    });
    bx.addEventListener('change', async e => { const t = e.target;
      if (t.id === 'plQM') { qMeal = +t.value || 0; if (qText.trim()) runQ(); return; }
      if (t.dataset.dn != null) { const k = +t.dataset.dn; if (P.days && P.days[k]) { P.days[k].n = t.value.trim(); const d = bx.querySelector(`[data-a="day"][data-k="${k}"]`); if (d) d.textContent = P.days[k].n || 'Giornata ' + (k + 1); } return; }

      if (t.dataset.grp) { const [i, j] = t.dataset.grp.split(':').map(Number), x = foodsOf(cur(i))[j]; if (!x) return; if (t.value) x.altRef = t.value; else delete x.altRef;
        (x.alts || []).forEach(y => eqAlt(x, y, effRef(x, y))); draw();
        const kept = (x.alts || []).filter(y => y.ref).length;
        return toast(`Varianti di ${x.name}: equivalenti per ${refLbl(effRef(x, null))}${x.altRef ? ' (scelta su questo alimento)' : ' (eredita)'}${kept ? ` · ${kept} con scelta propria restano` : ''}`); }
      if (t.dataset.vr) { const [i, j, k] = t.dataset.vr.split(':').map(Number), x = foodsOf(cur(i))[j], y = x && x.alts && x.alts[k]; if (!y) return; if (t.value) y.ref = t.value; else delete y.ref;
        const er = effRef(x, y), okR = isFinite(refVal(x, er)) && refVal(x, er) > 0 && per1(y, er) > 0; eqAlt(x, y, er); draw();
        return toast(okR ? `${y.name}: ${qty(y)}, equivalente per ${refLbl(er)} (${refSrc(x, y)}) a ${x.name}` : `Manca il dato di ${refLbl(er)} in uno dei due alimenti: quantità calcolata sulle calorie`); }
      if (t.dataset.ref != null && t.matches('select')) { if (t.value) P.altRef = t.value; else delete P.altRef; reAll(); draw(); return toast(`Piano: varianti e opzioni equivalenti per ${refName()}${P.altRef ? ' (scelta del piano)' : ' (dalle impostazioni)'}; gruppi e varianti con scelta propria restano`); }
      if (t.dataset.k && !['name', 'note'].includes(t.dataset.k)) { recalc(true); return draw(); }
      if (t.dataset.o) { P[t.dataset.o] = t.checked; return; }
      if (t.dataset.w) { if (t.dataset.w === 'n') { P.nweeks = Math.max(1, Math.min(52, num(t.value) || 1)); recalc(true); } else if (t.dataset.w === 'start') P.start = t.value; else { if (t.value === 'new') { const d = await PROG.editor('meal', null); P.prog = d && d.id ? d.id : ''; } else P.prog = t.value; recalc(); } return draw(); }
      if (t.dataset.wc) { const [k, q] = t.dataset.wc.split(':'); const x = P.weeks[+k]; x[q] = num(t.value); x.kcal = x.p * 4 + x.c * 4 + x.f * 9; x.man = true; return draw(); }
    });
    const focusQty = (i, j) => { const n = bx.querySelector(`[data-fg="${i}:${j}"]`); if (n) { n.focus(); n.select(); } };
    const insertFood = (i, x) => { const m = P.meals[i]; if (!m) return; const o = cur(i);
      const it = { name: x.name, brand: x.brand || '', img: x.img || '', code: x.code || x.barcode || null, g: R(x.g) || 100, kcal: R1(x.kcal), p: R1(x.p), c: R1(x.c), f: R1(x.f) };
      if (x.micro && Object.keys(x.micro).length) it.micro = x.micro; if (x.id && x.kind) it.cf = x.id; if (x.src === 'crea') it.src = 'crea';
      const nPre = window.FOODPRE ? FOODPRE.applyFoodPreset(it, eqAlt, effRef) : 0; // le varianti preimpostate si associano da sole
      if (window.FOODPRE) FOODPRE.noteUse(it);
      o.foods = foodsOf(o); o.foods.push(it); mealFromFoods(m);
      if (o !== m) { optTot(o); if (scaleOpt(o, m, ref())) toast('Opzione adeguata all\'opzione A per ' + refName()); } else (m.opts || []).forEach(op => scaleOpt(op, m, ref()));
      openM.add(i); draw(); focusQty(i, o.foods.length - 1); toast('Aggiunto a ' + (m.n || 'pasto') + ': ' + x.name + (nPre ? ` · con ${nPre} varianti preset` : '')); };
    const pickFood = (i, j, alt) => { if (!window.FOODS || !FOODS.pick) return toast('Ricerca alimenti non disponibile');
      const m = P.meals[i], o = cur(i); FOODS.pick(alt ? 'Variante di ' + (foodsOf(o)[j] || {}).name : m.n || 'Pasto', x => {
        if (!alt && j == null) return insertFood(i, x);
        const it = { name: x.name, brand: x.brand || '', img: x.img || '', code: x.code || x.barcode || null, g: R(x.g) || 100, kcal: R1(x.kcal), p: R1(x.p), c: R1(x.c), f: R1(x.f) };
        if (x.micro && Object.keys(x.micro).length) it.micro = x.micro; if (x.id && x.kind) it.cf = x.id; if (x.src === 'crea') it.src = 'crea'; o.foods = foodsOf(o);
        if (alt) { const base = o.foods[j], eq = eqAlt(base, it, effRef(base, it)); (base.alts = base.alts || []).push(it); draw(); return toast(`Variante: ${it.name} ${qty(it)}${eq ? ', equivalente per ' + refLbl(effRef(base, it)) + ' (' + refSrc(base, it) + ') a ' + base.name : ''}`); }
        if (j != null) { const old = o.foods[j]; if (old && old.alts) { it.alts = old.alts; if (old.altRef) it.altRef = old.altRef; it.alts.forEach(y => eqAlt(it, y, effRef(it, y))); } else if (window.FOODPRE) FOODPRE.applyFoodPreset(it, eqAlt, effRef); if (window.FOODPRE) FOODPRE.noteUse(it); o.foods[j] = it; } else o.foods.push(it); mealFromFoods(m);
        if (o !== m) { optTot(o); if (scaleOpt(o, m, ref())) toast('Opzione adeguata all\'opzione A per ' + refName()); } else (m.opts || []).forEach(op => scaleOpt(op, m, ref())); draw(); toast((j != null ? 'Sostituito con ' : 'Aggiunto: ') + x.name); }); };
    bx.addEventListener('click', async e => {
      const phb = e.target.closest('[data-ph]');
      if (phb && hist) { if (phb.dataset.ph === 'undo') { const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'redo') { const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'retry') saver.retry(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, i = +b.dataset.i;
      if (hist) hist.label({ fadd: 'Aggiungi alimento', fsw: 'Sostituisci alimento', fdel: 'Togli alimento', falt: 'Aggiungi variante', adel: 'Togli variante', radd: 'Inserisci ricetta o pasto', orec: 'Opzione da ricetta', ralt: 'Variante da ricetta', oadd: 'Aggiungi opzione del pasto', odel: 'Togli opzione del pasto', ofit: 'Adegua opzione all\'opzione A', mxapply: 'Adatta i grammi del pasto', fpreApply: 'Applica preset varianti', mpreAdd: 'Inserisci pasto da preset', add: 'Aggiungi pasto', dup: 'Duplica pasto', up: 'Sposta pasto', del: 'Togli pasto', split: 'Ripartisci i macro', goal: 'Obiettivo dalla somma dei pasti', mode: 'Cambia modalità piano', dadd: 'Aggiungi giornata', dyDel: 'Togli giornata', dyL: 'Sposta giornata a sinistra', dyR: 'Sposta giornata a destra', wn: 'Cambia durata in settimane', wr: 'Ricalcola settimane', pgIns: 'Inserisci progressione', pgOff: 'Togli progressione', pgEd: 'Modifica progressione' }[a] || 'Modifica');
      if (a === 'setmove') { e.preventDefault(); setPos = setPos === 'top' ? 'bottom' : 'top'; saveSetPos(); draw(); return toast(setPos === 'top' ? 'Sezione Obiettivi spostata in alto: resta così per ogni piano' : 'Sezione Obiettivi spostata in basso: resta così per ogni piano'); }
      if (a === 'close') { if (!hist || !hist.isDirty() || await plConfirm('Modifiche non salvate', 'Ci sono modifiche non salvate: se chiudi ora, le perdi.', 'Chiudi senza salvare')) o.remove(); return; }
      if (a === 'fadd') return pickFood(i);
      if (a === 'fsw') return pickFood(i, +b.dataset.j);
      if (a === 'fdel') { const o = cur(i), m = P.meals[i]; o.foods.splice(+b.dataset.j, 1); if (!o.foods.length && o === m) delete o.foods; mealFromFoods(m); if (o !== m) { optTot(o); scaleOpt(o, m, ref()); } else (m.opts || []).forEach(op => scaleOpt(op, m, ref())); return draw(); }
      if (a === 'falt') return pickFood(i, +b.dataset.j, true);
      if (a === 'radd') return recPick('Ricetta o pasto per ' + (P.meals[i].n || 'il pasto'), x => { const o = cur(i), m = P.meals[i]; const its2 = x.items.map(y => { const c = clone(y); if (window.FOODPRE && !c.alts) FOODPRE.applyFoodPreset(c, eqAlt, effRef); return c; }); o.foods = foodsOf(o).concat(its2); mealFromFoods(m); if (o !== m) { optTot(o); } else (m.opts || []).forEach(op => scaleOpt(op, m, ref())); openM.add(i); draw(); toast(`«${x.name}» inserito: ${x.items.length} ${x.items.length === 1 ? 'alimento' : 'alimenti'}, quantità modificabili`); });
      if (a === 'orec') return recPick('Opzione alternativa da ricetta', x => { const m = P.meals[i]; m.opts = m.opts || []; m.opts.push(optTot({ n: x.plain, foods: x.items, note: '' })); act[i] = m.opts.length; openM.add(i); draw(); toast(`Opzione ${LET(act[i])}: ${x.name}. Con «Adegua all'opzione A» le quantità si allineano`); });
      if (a === 'ralt') { const j = +b.dataset.j; return recPick('Variante da ricetta', x => { const base = foodsOf(cur(i))[j]; if (!base) return; const y = x.single; const eq = eqAlt(base, y, effRef(base, y)); (base.alts = base.alts || []).push(y); draw(); toast(`Variante: ${y.name} ${qty(y)}${eq ? ', equivalente per ' + refLbl(effRef(base, y)) + ' (' + refSrc(base, y) + ')' : ''}`); }); }
      if (a === 'msave') { const r = await askTpl('Salva questo pasto', cur(i).n || P.meals[i].n || '', '', true); if (!r) return; return saveMealAsRecipe(cur(i), r.name); }
      if (a === 'ffav') { const x = foodsOf(cur(i))[+b.dataset.j]; if (!x || !window.FOODPRE) return; const on = FOODPRE.toggleFav(x); b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; return toast(on ? x.name + ' tra i preferiti: comparirà per primo nella ricerca' : x.name + ' tolto dai preferiti'); }
      if (a === 'fpre') { const x = foodsOf(cur(i))[+b.dataset.j]; if (!x || !window.FOODPRE) return;
        const pre = FOODPRE.getFoodPreset(x);
        const altList = L => (L || []).map(y => `<div class="plA" style="padding-left:0">${img(y.img, foodIco(y))}<span class="g"><b>${esc(y.name)}</b>${y.brand ? ' · ' + esc(y.brand) : ''} · ${qty(y)}</span></div>`).join('') || '<p class="note">Nessuna variante.</p>';
        const ov = overlay(`<div class="plHd"><h2>Preset varianti · ${esc(x.name)}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
          <p class="note">Le varianti preimpostate si associano da sole ogni volta che inserisci «${esc(x.name)}» in un piano. Nel piano restano modificabili: il preset cambia solo se lo salvi qui.</p>
          <h3>Preset salvato</h3>${pre ? altList(pre.alts) : '<p class="note">Nessun preset per questo alimento.</p>'}
          <h3>Varianti in questo piano</h3>${altList(x.alts)}
          <div class="plFt"><button type="button" class="chip" data-plx>Chiudi</button>${pre ? '<button type="button" class="chip" data-fp="clear">Elimina preset</button><button type="button" class="btn ghost" data-fp="apply">Applica il preset qui</button>' : ''}<button type="button" class="btn" data-fp="save">Salva le varianti di questo piano come preset</button></div>`);
        ov.addEventListener('click', e => { const bb = e.target.closest('[data-fp]'); if (!bb) return; const act2 = bb.dataset.fp;
          if (act2 === 'save') { if (!(x.alts || []).length) return toast('Aggiungi prima almeno una variante a ' + x.name); FOODPRE.saveFoodPreset(x); ov.remove(); draw(); return toast('Preset salvato: «' + x.name + '» porterà queste varianti in ogni piano'); }
          if (act2 === 'clear') { FOODPRE.clearFoodPreset(x); ov.remove(); draw(); return toast('Preset eliminato per ' + x.name + ': i piani esistenti non cambiano'); }
          if (act2 === 'apply') { if (hist) hist.label('Applica preset varianti'); const n2 = FOODPRE.applyFoodPreset(x, eqAlt, effRef); ov.remove(); draw(); return toast(n2 ? `Preset applicato: ${n2} varianti su ${x.name}` : 'Nessun preset da applicare'); } });
        return; }
      if (a === 'mpreSave') { if (!window.FOODPRE) return; const r = await askTpl('Salva come preset pasto', P.meals[i].n || '', '', true); if (!r) return; FOODPRE.saveMealPreset(P.meals[i], r.name); return toast(`Preset pasto «${r.name}» salvato con alimenti, varianti e opzioni: lo inserisci con «+ Pasto da preset»`); }
      if (a === 'mpreAdd') { if (!window.FOODPRE) return; const L0 = FOODPRE.mealPresets(); if (!L0.length) return toast('Nessun preset pasto ancora: salva un pasto con «Salva come preset pasto»');
        const ov = overlay(`<div class="plHd"><h2>Pasto da preset</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div><input id="mpQ" placeholder="Cerca il preset: es. colazione" autocomplete="off" style="width:100%;box-sizing:border-box"><div id="mpR"></div>`), obx = ov.querySelector('.plB');
        const show = () => { const q = obx.querySelector('#mpQ').value.trim(); const L = q ? L0.filter(p => matchQ(q, p.name)) : L0;
          obx.querySelector('#mpR').innerHTML = L.map(p => { const F = foodsOf(p.meal); return `<div class="plQIt" data-mp="${esc(p.id)}" role="button" tabindex="-1"><span class="ic">🍽️</span><span class="g"><b>${esc(p.name)}</b><small>${R(p.meal.kcal)} kcal · P ${R(p.meal.p)} · C ${R(p.meal.c)} · G ${R(p.meal.f)} · ${F.length} alimenti${(p.meal.opts || []).length ? ' · ' + ((p.meal.opts || []).length + 1) + ' opzioni' : ''} · ${esc(F.map(x => x.name).join(', '))}</small></span><button type="button" class="plStar" data-mpd="${esc(p.id)}" title="Elimina preset" aria-label="Elimina preset">🗑</button><span class="chip">+ Inserisci</span></div>`; }).join('') || '<p class="note">Nessun preset trovato.</p>'; };
        obx.querySelector('#mpQ').oninput = show; show(); setTimeout(() => obx.querySelector('#mpQ').focus(), 50);
        obx.addEventListener('click', e => { const del = e.target.closest('[data-mpd]'); if (del) { FOODPRE.deleteMealPreset(del.dataset.mpd); L0.splice(L0.findIndex(p => p.id === del.dataset.mpd), 1); show(); return toast('Preset pasto eliminato'); }
          const bb = e.target.closest('[data-mp]'); if (!bb) return; const p = L0.find(y => y.id === bb.dataset.mp); if (!p) return;
          if (hist) hist.label('Inserisci pasto da preset');
          P.meals.push(FOODPRE.instantiateMealPreset(p)); openM.add(P.meals.length - 1); ov.remove(); draw(); toast(`Preset «${p.name}» inserito completo di varianti: modificalo liberamente, il preset non cambia`); });
        return; }
      if (a === 'adel') { const x = foodsOf(cur(i))[+b.dataset.j]; x.alts.splice(+b.dataset.k, 1); if (!x.alts.length) delete x.alts; return draw(); }
      if (a === 'opt') { act[i] = +b.dataset.k; return draw(); }
      if (a === 'oadd') { const m = P.meals[i]; m.opts = m.opts || []; m.opts.push(optTot({ n: '', foods: clone(foodsOf(m)), note: '' })); act[i] = m.opts.length; draw(); return toast('Opzione ' + LET(act[i]) + ': parte dagli alimenti dell\'opzione A, cambiali come vuoi'); }
      if (a === 'ofit') { const ok = scaleOpt(cur(i), P.meals[i], ref()); draw(); return toast(ok ? 'Quantità adeguate all\'opzione A per ' + refName() : 'Servono i valori di tutti gli alimenti per adeguare l\'opzione'); }
      if (a === 'odel') { const m = P.meals[i]; if (!confirm('Togliere questa opzione del pasto?')) return; m.opts.splice((act[i] || 1) - 1, 1); if (!m.opts.length) delete m.opts; act[i] = 0; return draw(); }
      if (a === 'mxapply') return mxApply(i);
      if (a === 'need') return needModal();
      if (a === 'side') { bx.classList.toggle('sideOn'); const sd = bx.querySelector('#plSide'); if (bx.classList.contains('sideOn') && sd) sd.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      if (a === 'sgo') { const k = +b.dataset.i; openM.add(k); draw(); const el = bx.querySelectorAll('.plM')[k]; if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      if (a === 'day') { syncDay(); loadDay(+b.dataset.k); return draw(); }
      if (a === 'dadd') { if (!P.days) { P.days = [{ n: 'Allenamento', meals: P.meals, p: P.p, c: P.c, f: P.f }]; dIx = 0; } syncDay(); const src = Math.min(Math.max(+b.dataset.k || 0, 0), P.days.length - 1), c = clone(P.days[src]); c.n = P.days.length === 1 ? 'Riposo' : 'Giornata ' + (P.days.length + 1); P.days.push(c); loadDay(P.days.length - 1); draw(); return toast('Giornata aggiunta: parte da una copia, cambia nome, macro e pasti'); }
      if (a === 'dyL' || a === 'dyR') { const src = +b.dataset.k, k = src + (a === 'dyL' ? -1 : 1); if (!P.days || !P.days[src] || k < 0 || k >= P.days.length) return; syncDay(); [P.days[src], P.days[k]] = [P.days[k], P.days[src]]; loadDay(k); draw(); return toast('Giornata spostata: ora è la ' + (k + 1) + ' di ' + P.days.length); }

      if (a === 'dyDel') { const src = +b.dataset.k; if (!P.days || !P.days[src]) return; const nm = P.days[src].n || ('Giornata ' + (src + 1)); if (!await plConfirm('Togliere la giornata «' + nm + '»?', 'Vengono tolti anche i suoi pasti da questa bozza/piano. Le altre giornate restano.', 'Togli giornata')) return; syncDay(); P.days.splice(src, 1); if (P.days.length === 1) { loadDay(0); delete P.days; } else loadDay(Math.min(src, P.days.length - 1)); draw(); return toast('Giornata «' + nm + '» tolta: restano ' + (P.days ? P.days.length : 1) + ' giornate'); }
      if (a === 'split') { plSplit(P); return draw(); }
      if (a === 'goal') { const S = sumMeals(); P.p = R(S.p); P.c = R(S.c); P.f = R(S.f); recalc(true); return draw(); }
      if (a === 'mode') { if (b.dataset.m === 'macros') P.mode = 'macros'; else delete P.mode; return draw(); }
      if (a === 'mtog') { openM.has(i) ? openM.delete(i) : openM.add(i); return draw(); }
      if (a === 'mall') { if (openM.size) openM.clear(); else P.meals.forEach((m, k) => openM.add(k)); return draw(); }
      if (a === 'wv') { wv = Math.max(0, Math.min((P.weeks || []).length - 1, wv + +b.dataset.d)); return draw(); }
      if (a === 'pgEd') { const cur = P.prog && PROG.byId(P.prog); if (!cur) return; const d = await PROG.editor('meal', cur); if (d && d.deleted) { delete P.prog; recalc(); draw(); return toast('Progressione eliminata'); } if (d && d.id) { P.prog = d.id; recalc(true); draw(); return toast('Progressione aggiornata: settimane ricalcolate'); } return; }
      if (a === 'pgIns' || a === 'pgOff') { if (dIx) { syncDay(); loadDay(0); }
        if (a === 'pgOff') { delete P.prog; recalc(); draw(); return toast('Progressione tolta: stesse calorie ogni settimana'); }
        const d = await PROG.pick('meal', 'Inserisci una progressione nel piano'); if (!d) return; P.prog = d.id; if (P.nweeks < 2) P.nweeks = 8; recalc(); draw();
        const dt = bx.querySelector('details.plHi'); if (dt) { dt.open = true; dt.scrollIntoView({ block: 'nearest' }); }
        return toast(`${d.name}: ${P.nweeks} settimane calcolate. Ritocca durata e valori qui sotto`); }
      if (a === 'wn') { P.nweeks = Math.max(1, Math.min(52, +b.dataset.n)); recalc(true); return draw(); }
      if (a === 'wr') { recalc(); return draw(); }
      if (a === 'add') { P.meals.push({ n: 'Pasto', t: '', kcal: 0, p: 0, c: 0, f: 0, note: '' }); openM.add(P.meals.length - 1); return draw(); }
      if (['dup', 'up', 'del'].includes(a)) act = {};
      if (a === 'dup') { const c = clone(P.meals[i]); c.n = (c.n || 'Pasto') + ' (alternativa)'; P.meals.splice(i + 1, 0, c); return draw(); }
      if (a === 'up') { const [x] = P.meals.splice(i, 1); P.meals.splice(i - 1, 0, x); return draw(); }
      if (a === 'del') { if (foodsOf(P.meals[i]).length && !confirm('Togliere il pasto con i suoi alimenti?')) return; P.meals.splice(i, 1); return draw(); }
      if (a === 'send' && window.PLANMSG && cid && !tpl) { normalize(); return PLANMSG.compose({ cid, cname, kinds: ['meal'], save: () => doSave(false, true), onDone: () => { o.remove(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'meal' } })); } }); }
      if (['dnew', 'dsave', 'dapp', 'dback', 'dsched', 'dsend', 'ddel'].includes(a)) { normalize(); return psAct(a, b, 'meal', cid, cname, () => stripMxT(planOut()), v => { DR = v; }, () => DR, live => doSave(false, live), () => o.remove(), draw); }
      if (a === 'save' || a === 'asg' || a === 'stpl') {
        normalize();
        if (a === 'asg') { const T = planOut(); delete T.start; return assign({ name: P.name || ('Piano ' + P.kcal + ' kcal'), data: T }, true, cid || null, () => o.remove()); }
        if (a === 'stpl') { const r = await askTpl('Salva come modello', P.name || (cname ? 'Piano di ' + cname : ''), ''); if (!r) return; const T = planOut(); delete T.start; delete T.need; T.name = r.name;
          b.disabled = true; await saveTpl({}, 'plan', T, r.folder); b.disabled = false; return; }
        if (tpl && !P.name) { const r = await askTpl('Nome del modello', '', bx.querySelector('#plFo').value); if (!r) return; P.name = r.name; const fo2 = bx.querySelector('#plFo'); if (fo2) fo2.value = r.folder; const ni = bx.querySelector('[data-k="name"]'); if (ni) ni.value = P.name; }
        b.disabled = true;
        try { await doSave(true); } catch (er) { b.disabled = false; toast('Non salvato: ' + er.message); return; }
        o.remove(); toast(tpl ? 'Modello salvato' : 'Piano salvato'); if (!tpl) dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'meal' } }));
      }
    });
  }

  /* ---------- integratori: catalogo, marche, link ---------- */
  const BRANDS = [['Prozis', 'prozis.com/it/it'], ['MyProtein', 'myprotein.it'], ['Yamamoto', 'yamamotonutrition.com'], ['Optimum Nutrition', 'optimumnutrition.com'], ['ESN', 'esn.com'], ['Foodspring', 'foodspring.it'],
    ['Bulk', 'bulk.com/it'], ['Named Sport', 'namedsport.com'], ['Enervit', 'enervit.com'], ['Scitec', 'scitecnutrition.com'], ['BioTech USA', 'biotechusa.it'], ['Solgar', 'solgar.it'], ['Now Foods', 'nowfoods.com'], ['Thorne', 'thorne.com']];
  const bkey = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
  const domOf = b => (BRANDS.find(x => bkey(x[0]) === bkey(b)) || [])[1] || '';
  const findUrl = (name, brand) => 'https://www.google.com/search?q=' + encodeURIComponent((domOf(brand) ? 'site:' + domOf(brand) + ' ' : (brand ? brand + ' ' : '')) + name);
  // catalogo base: integratori comuni sempre trovabili, anche prima che il coach li salvi in un protocollo
  const BASE_SUPPS = [
    { name: 'Zinco chelato (bisglicinato)', brand: '', dose: '15-25 mg di zinco elementare', timing: 'a stomaco pieno, lontano da calcio e ferro', base: 1 },
    { name: 'Zinco picolinato', brand: '', dose: '15-25 mg di zinco elementare', timing: 'a stomaco pieno, lontano da calcio e ferro', base: 1 },
    { name: 'Zinco + Vitamina C', brand: '', dose: '1 compressa', timing: 'al mattino', base: 1 },
    { name: 'Zinco & Selenio', brand: '', dose: '1 compressa', timing: 'al mattino', base: 1 },
    { name: 'Zinco gluconato', brand: '', dose: '15-25 mg di zinco elementare', timing: 'a stomaco pieno', base: 1 },
  ];
  let CAT = null, catErr = '';
  async function loadCat(force) {
    if (CAT && !force) return CAT; const { sb } = dc(); const r = await sb.from('supp_catalog').select('*').order('name').limit(3000);
    catErr = r.error ? r.error.message : ''; const mine = r.data || [];
    const seen = new Set(mine.map(x => bkey(x.name) + '|' + bkey(x.brand)));
    CAT = BASE_SUPPS.filter(x => !seen.has(bkey(x.name) + '|' + bkey(x.brand))).concat(mine); return CAT;
  }
  async function preview(url) {
    const { sb } = dc(); try { const r = await sb.functions.invoke('exlib', { body: { action: 'preview', url } }); if (r.error) throw r.error; return r.data || {}; } catch (e) { return {}; }
  }
  const imgQ = new Set();
  async function fillImg(x, onDone) { // foto dal link del prodotto (anteprima della pagina), salvata nel catalogo
    if (x.img || !x.link || imgQ.has(x.link)) return; imgQ.add(x.link);
    const p = await preview(x.link); if (!p.image) return; x.img = p.image;
    if (x.id) { const { sb } = dc(); sb.from('supp_catalog').update({ img: p.image }).eq('id', x.id).then(() => {}, () => {}); }
    onDone && onDone();
  }
  function suppPick(cb) {
    let brand = localStorage.getItem('spBrand') || '', tab = 'cat', q = '', seq = 0;
    const o = overlay(''), bx = o.querySelector('.plB');
    const shell = () => { const brands = [...new Set(BRANDS.map(b => b[0]).concat((CAT || []).map(x => x.brand).filter(Boolean)))];
      bx.innerHTML = `<div class="plHd"><h2>Aggiungi integratore</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
        <div class="plBr" role="group" aria-label="Marca"><button type="button" data-br="" class="${!brand ? 'on' : ''}">Tutte le marche</button>${brands.map(b => `<button type="button" data-br="${esc(b)}" class="${bkey(b) === bkey(brand) ? 'on' : ''}">${esc(b)}</button>`).join('')}</div>
        <input id="spQ" placeholder="${brand ? 'Cerca tra i prodotti ' + esc(brand) + ': es. creatina, omega 3, whey' : 'Cerca: es. creatina, omega 3, vitamina D'}" value="${esc(q)}" autocomplete="off" style="width:100%;box-sizing:border-box">
        <div class="seg" style="display:flex;gap:6px;margin:8px 0;flex-wrap:wrap">${[['cat', 'Il mio catalogo'], ['off', 'Prodotti in commercio'], ['man', 'A mano o da link']].map(t => `<button type="button" class="chip ${tab === t[0] ? 'on' : ''}" data-tb="${t[0]}" style="${tab === t[0] ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">${t[1]}</button>`).join('')}</div>
        <div id="spR"></div>`;
      const qi = bx.querySelector('#spQ'); let t = null; qi.oninput = () => { q = qi.value; clearTimeout(t); t = setTimeout(list, 300); }; if (tab !== 'man') qi.focus(); list(); };
    const row = (x, k) => `<button type="button" class="plR" data-k="${k}">${img(x.img, '💊')}<span class="g"><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${esc([x.dose, x.timing].filter(Boolean).join(' · ') || (x.kcal != null && x.kcal > 0 ? R(x.kcal) + ' kcal · ' + R1(x.p) + ' P per 100 g' : ''))}${x.link ? ' · link prodotto ✓' : ''}</small></span><span class="chip">+ Aggiungi</span></button>`;
    async function list() {
      const out = bx.querySelector('#spR'); if (!out) return; const my = ++seq;
      if (tab === 'man') {
        out.innerHTML = `<label style="font-size:12px;color:var(--mut)">Link del prodotto (facoltativo): incollalo e prendo nome e foto</label><input id="spL" placeholder="https://www.prozis.com/it/it/prozis/…" style="width:100%;box-sizing:border-box">
          <label style="font-size:12px;color:var(--mut)">Nome</label><input id="spN" value="${esc(q)}" style="width:100%;box-sizing:border-box"><label style="font-size:12px;color:var(--mut)">Marca</label><input id="spB" value="${esc(brand)}" style="width:100%;box-sizing:border-box">
          <div id="spP" style="margin-top:8px"></div><div class="plFt"><button type="button" class="btn" id="spOk">Aggiungi</button></div>`;
        let pv = {};
        out.querySelector('#spL').onchange = async e => { const u = e.target.value.trim(); if (!/^https?:\/\//.test(u)) return; out.querySelector('#spP').innerHTML = '<p class="note">Leggo la pagina del prodotto…</p>'; pv = await preview(u);
          const nm = out.querySelector('#spN'); if (!nm.value && pv.title) nm.value = String(pv.title).split(/\s[|–-]\s/)[0].trim();
          const br = out.querySelector('#spB'); if (!br.value) { const h = BRANDS.find(b => u.includes(b[1].split('/')[0])); if (h) br.value = h[0]; }
          out.querySelector('#spP').innerHTML = pv.image ? `<div class="plR" style="cursor:default">${img(pv.image, '💊')}<span class="g"><b>${esc(pv.title || '')}</b><small>${esc(pv.site || '')}</small></span></div>` : '<p class="note">Non riesco a leggere la foto da questo link: il link resta comunque collegato.</p>'; };
        out.querySelector('#spOk').onclick = () => { const n = out.querySelector('#spN').value.trim(); if (!n) return out.querySelector('#spN').focus(); const u = out.querySelector('#spL').value.trim();
          cb({ name: n, brand: out.querySelector('#spB').value.trim(), link: /^https?:\/\//.test(u) ? u : '', img: pv.image || '' }); o.remove(); };
        return;
      }
      if (tab === 'cat') {
        await loadCat(); if (my !== seq) return;
        let L = CAT.filter(x => !brand || bkey(x.brand) === bkey(brand)); if (q.trim()) L = window.SMART ? SMART.filter(L, q, x => x.name + ' ' + (x.brand || ''), x => x.name) : L.filter(x => bkey(x.name + x.brand).includes(bkey(q)));
        L = L.slice(0, 80);
        out.innerHTML = (catErr ? '<p class="note">Il catalogo si attiva con l\'aggiornamento del database (step 21). Usa "Prodotti in commercio" o "A mano".</p>' : '')
          + (L.map(row).join('') || `<p class="note">${CAT.length ? 'Nessun integratore trovato nel tuo catalogo' + (brand ? ' per ' + esc(brand) : '') + '.' : 'Catalogo vuoto.'} Prova "Prodotti in commercio" o aggiungilo dal link del prodotto.</p>`)
          + '<p class="note">Il catalogo si riempie da solo con gli integratori che salvi nei protocolli, con foto e link.</p>';
        out.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { cb(Object.assign({}, L[+b.dataset.k])); o.remove(); });
        L.slice(0, 24).forEach(x => fillImg(x, () => { if (my === seq) list(); }));
        return;
      }
      if (!q.trim() && !brand) { out.innerHTML = '<p class="note">Scrivi cosa cerchi o scegli una marca.</p>'; return; }
      out.innerHTML = '<p class="note">Cerco tra i prodotti in commercio…</p>';
      try { const r = await fetch('/api/food?supp=1&q=' + encodeURIComponent(q.trim()) + (brand ? '&brand=' + encodeURIComponent(brand) : '')).then(r => r.json()); if (my !== seq) return;
        const L = (r.items || []).map(x => ({ name: x.name, brand: x.brand ? x.brand.replace(/^\w/, c => c.toUpperCase()) : brand, img: x.img, code: x.code, kcal: x.kcal, p: x.p }));
        out.innerHTML = (L.map(row).join('') || '<p class="note">Nessun prodotto trovato. Prova con un\'altra parola o aggiungilo dal link.</p>')
          + `<p class="note">Fonte: Open Food Facts (database aperto e gratuito: non tutti gli integratori ci sono, e non ha i link dei negozi). ${brand || q ? `<a href="${esc(findUrl(q || 'integratori', brand))}" target="_blank" rel="noopener">Cerca "${esc(q || brand)}" sul sito ${esc(brand || '')}</a>, copia il link del prodotto e incollalo in "A mano o da link".` : ''}</p>`;
        out.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { cb(Object.assign({}, L[+b.dataset.k])); o.remove(); });
      } catch (e) { if (my === seq) out.innerHTML = '<p class="note">Ricerca non disponibile ora: controlla la connessione.</p>'; }
    }
    bx.addEventListener('click', e => { const b = e.target.closest('[data-br],[data-tb]'); if (!b) return;
      if (b.dataset.tb) { tab = b.dataset.tb; return shell(); }
      brand = b.dataset.br; localStorage.setItem('spBrand', brand); shell(); });
    loadCat().then(shell, shell);
  }
  async function saveCat(items) {
    const { sb, me } = dc(); await loadCat(); if (catErr) return;
    for (const i of items) { const name = String(i.name || '').trim(); if (!name) continue; const link = linkOf(i);
      const ex = CAT.find(x => bkey(x.name) === bkey(name) && bkey(x.brand) === bkey(i.brand));
      const row = { name, brand: i.brand || null, link: link || (ex && ex.link) || null, img: i.img || (ex && ex.img) || null, dose: i.dose || null, timing: i.timing || null, updated_at: new Date().toISOString() };
      if (ex) await sb.from('supp_catalog').update(row).eq('id', ex.id); else await sb.from('supp_catalog').insert(Object.assign({ owner: me.id }, row));
    }
    loadCat(true);
  }
  function suppRecalc(P, keep) {
    if (!window.PROG) return; P.items.forEach(i => { const rule = i.prog ? (PROG.byId(i.prog) || {}).rule : null; const fr = PROG.applySupp(i, rule || {}, P.nweeks); i.weeks = keep && Array.isArray(i.weeks) ? fr.map((x, k) => i.weeks[k] && i.weeks[k].man ? i.weeks[k] : x) : fr; });
  }
  async function suppEditor(cid, cname, draft, tpl, po) {
    const { sb, me } = dc(); if (!sb || !me || (!cid && !tpl)) return;
    let DR = po && po.draft || null; // Bozze (pstate.js)
    if (window.PROG) { try { await PROG.load(); } catch (x) {} }
    const { data, error } = tpl ? { data: null } : await sb.from('supp_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle();
    let prevSavedS = tpl ? null : (data ? clone(data.plan) : null);
    if (error && !draft) { toast(error.message); return; }
    const P = draft ? clone(draft) : data ? clone(data.plan) : { items: [], note: '' }; delete P.deleted; delete P.off; delete P.offAt; delete P._note; // salvando dall'editor il protocollo torna attivo
    P.nweeks = Math.max(1, +P.nweeks || 1); if (!P.start && window.PROG) P.start = PROG.nextMonday(); P.items = P.items || [];
    P.items.forEach(i => { const l = linkOf(i); if (l && !i.link) { i.link = l; i.why = whyTxt(i); } if (!i.brand && l) { const h = BRANDS.find(b => l.includes(b[1].split('/')[0])); if (h) i.brand = h[0]; } });
    suppRecalc(P, true);
    let hist = null, saver = null;
    const autoOn = () => window.PLANHIST ? PLANHIST.resolveAuto(P.autosave) : false;
    const histTick = (label, key) => { if (!hist) return; if (hist.commit(label, key)) { if (saver) saver.schedule(); } if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); };
    const o = overlay('', '', () => !!(hist && hist.isDirty() && !(saver && saver.state() === 'saved'))), bx = o.querySelector('.plB');
    let sv = 0; const openS = new Set(P.items.length === 1 ? [0] : []);
    // trascinamento degli integratori con pressione prolungata (reorder.js), anche chiusi
    o._roMove = (key, from, to) => { if (key !== 'supp' || !P.items[from]) return false; sync(); if (hist) hist.label('Sposta integratore'); const op = [...openS].map(k => P.items[k]); const [x] = P.items.splice(from, 1); P.items.splice(to, 0, x); openS.clear(); op.forEach(i => { const k = P.items.indexOf(i); if (k >= 0) openS.add(k); }); draw(); return true; };
    // ricerca nell'editor: prima gli integratori presenti nel protocollo (vai alla riga), poi il catalogo
    let sqText = '', sqSeq = 0, sqTm = null;
    const normS2 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const matchQ2 = (q, text) => { const Q = normS2(q).split(/\s+/).filter(Boolean); if (!Q.length) return false; const T = normS2(text), W = T.split(/[^a-z0-9]+/).filter(Boolean);
      return Q.every(w => { const sw = w.length > 3 ? w.replace(/[aeiou]$/, '') : w; return T.includes(w) || W.some(x => x.startsWith(w) || (sw.length >= 3 && x.startsWith(sw)) || (x.length >= 3 && w.startsWith(x))); }); };
    const runSQ = async () => { const el = bx.querySelector('#spQR'); if (!el) return; const q = sqText.trim(); if (!q) { el.innerHTML = ''; return; }
      const hits = P.items.map((x, k) => ({ x, k })).filter(({ x }) => matchQ2(q, x.name + ' ' + (x.brand || '') + ' ' + (x.variant || '')));
      el.innerHTML = `<div class="plQSec">Nel protocollo · ${hits.length} ${hits.length === 1 ? 'corrispondenza' : 'corrispondenze'}</div>`
        + (hits.map(({ x, k }) => `<button type="button" class="plQIt" data-sq="${k}">${img(x.img, '💊')}<span class="g"><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${esc(x.dose || '')}${x.timing ? ' · ' + esc(x.timing) : ''}</small></span><span class="chip">Vai alla riga</span></button>`).join('') || '<p class="note">Nessun integratore del protocollo corrisponde.</p>')
        + `<div class="plQSec">Aggiungi dal catalogo</div><div id="spQDb"><p class="note">Cerco…</p></div>`;
      el.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => { sync(); const k = +b.dataset.sq; openS.add(k); draw(); const row = bx.querySelector(`[data-srow="${k}"]`); if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('plFlash'); setTimeout(() => row.classList.remove('plFlash'), 2600); } });
      const my = ++sqSeq; const C = await loadCat().catch(() => []); if (my !== sqSeq || !bx.querySelector('#spQDb')) return;
      const L = (C || []).filter(x => matchQ2(q, x.name + ' ' + (x.brand || ''))).slice(0, 10);
      const db = bx.querySelector('#spQDb'); db.innerHTML = L.map((x, k) => `<button type="button" class="plQIt" data-cq="${k}">${img(x.img, '💊')}<span class="g"><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${esc(x.dose || '')}${x.timing ? ' · ' + esc(x.timing) : ''}</small></span><span class="chip">+ Aggiungi</span></button>`).join('') || '<p class="note">Niente nel catalogo: usa "+ Integratore" per i prodotti in commercio o l\'inserimento a mano.</p>';
      db.querySelectorAll('[data-cq]').forEach(b => b.onclick = () => { sync(); add(L[+b.dataset.cq]); toast('Aggiunto: ' + L[+b.dataset.cq].name); }); };
    const sNav = () => { if (!(P.nweeks > 1) || !P.items.length) return ''; if (sv >= P.nweeks) sv = 0; const d = P.start ? new Date(new Date(P.start + 'T12:00').getTime() + sv * 7 * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '';
      return `<div class="plWk"><button type="button" data-a="sv" data-d="-1" ${sv ? '' : 'disabled'} aria-label="Settimana prima">‹</button><div class="g"><b>Settimana ${sv + 1} di ${P.nweeks}</b><small>${d ? 'dal ' + d + ' · ' : ''}${sv ? 'tocca la dose per cambiarla' : 'dosi di partenza'}</small></div><button type="button" data-a="sv" data-d="1" ${sv < P.nweeks - 1 ? '' : 'disabled'} aria-label="Settimana dopo">›</button></div>`; };
    const opts = sel => !window.PROG ? '' : `<option value="">Stessa dose ogni settimana</option>${PROG.list().filter(p => p.kind === 'supp').map(p => `<option value="${p.id}" ${+sel === +p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="new">+ Nuova progressione…</option>`;
    const draw = () => {
      const sc = bx.scrollTop;
      bx.innerHTML = `<div class="plHd"><div><h2>${tpl ? 'Modello di integrazione' : 'Integrazione di ' + esc(cname || 'cliente')}</h2><p class="note" style="margin:0">${DR ? '' : (data ? 'Ultimo salvataggio ' + fmtDT(data.updated_at) + '. ' : '') + (draft && draft._note ? draft._note : '')}Scegli dal catalogo o dai prodotti in commercio, filtra per marca: foto e link arrivano al cliente.</p></div><button class="plX" data-a="x" aria-label="Chiudi">×</button></div>${psHead(DR, data)}
        <label class="plLb plNmL">${tpl ? 'Nome del modello <small class="note">(diventa il titolo del protocollo che vede il cliente)</small>' : 'Nome del piano di integrazione <small class="note">(è il titolo che vede il cliente)</small>'}<input id="spNm" value="${esc(P.name || '')}" placeholder="Es. Fase ipocalorica" maxlength="200"></label><p class="note" id="spNmW" hidden style="color:var(--tx-err,#c62828);margin:2px 0 6px"></p>${tpl ? `<label class="plLb">Cartella (facoltativa)<input id="spFo" value="${esc(tpl.folder || '')}" placeholder="Es. Energia"></label>` : ''}
        <div class="plSrch"><div class="plSrchRow"><input id="spQ" placeholder="Cerca nel protocollo o aggiungi dal catalogo: es. omega" autocomplete="off" enterkeyhint="search" value="${esc(sqText)}" aria-label="Cerca nel protocollo o aggiungi dal catalogo"></div><div id="spQR"></div></div>
        ${sNav()}${P.items.map((i, k) => { const w = (sv && i.weeks && i.weeks[sv]) || i, op = openS.has(k); return `<div class="plSw${op ? ' on' : ''}" data-srow="${k}"><div class="plSh" data-a="stog" data-k="${k}" role="button" tabindex="0" aria-expanded="${op}">${img(i.img, '💊')}<span class="g"><b>${esc(i.name || 'Integratore')}</b><small>${[i.brand, i.variant].filter(Boolean).map(esc).join(' · ')}</small></span><span class="k">${sv && i.weeks && i.weeks[sv] ? `<input data-c="${k}:${sv}" value="${esc(w.dose || '')}" aria-label="Dose della settimana ${sv + 1}">` : esc(w.dose || '')}<small>${esc(w.timing || i.timing || '')}</small></span><span class="ch">▾</span></div>${!op ? '' : `<div class="plS">${i.img ? `<img class="ph" src="${esc(i.img)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=ph>💊</span>'">` : '<span class="ph">💊</span>'}
          <div class="fl"><label class="full">Integratore<input data-k="${k}" data-f="name" value="${esc(i.name)}"></label><label>Marca<input data-k="${k}" data-f="brand" value="${esc(i.brand || '')}" list="spBl"></label><label>Dose<input data-k="${k}" data-f="dose" value="${esc(i.dose || '')}" placeholder="5 g"></label>
            <label class="full">Quando<input data-k="${k}" data-f="timing" value="${esc(i.timing || '')}" placeholder="ogni giorno, con un pasto"></label><label class="full">Perché (lo legge il cliente)<input data-k="${k}" data-f="why" value="${esc(i.why || '')}"></label>
            <label class="full">Link del prodotto<input data-k="${k}" data-f="link" value="${esc(i.link || '')}" placeholder="https://…"></label>
            <div class="full lk">${i.link ? `<a class="chip" href="${esc(i.link)}" target="_blank" rel="noopener">Apri il prodotto</a>` : `<a class="chip" href="${esc(findUrl(i.name, i.brand))}" target="_blank" rel="noopener">Trova il link${i.brand ? ' su ' + esc(i.brand) : ''}</a><span class="note">poi incollalo qui sopra</span>`}<button type="button" class="chip" data-sw="${k}">Cambia prodotto</button></div>
            <label class="full">Foto del prodotto <span class="note">(link dell'immagine dal sito: tasto destro sulla foto → copia indirizzo immagine)</span><input data-k="${k}" data-f="img" value="${esc(i.img || '')}" placeholder="https://…jpg" inputmode="url"></label>
            <div class="full"><label class="chip" style="cursor:pointer;display:inline-flex">📷 Carica una foto<input type="file" accept="image/*" data-upi="${k}" hidden></label></div>
            <label class="full">Variante (gusto, formato…)<input data-k="${k}" data-f="variant" value="${esc(i.variant || '')}" placeholder="Es. cioccolato, 1 kg"></label>
            <div class="full">${(i.alts || []).map((y, j) => `<div class="plA" style="padding-left:0">${img(y.img, '💊')}<span class="g">oppure <b>${esc(y.name)}</b>${y.brand ? ' · ' + esc(y.brand) : ''}${y.dose ? ' · ' + esc(y.dose) : ''}${y.link ? ` · <a href="${esc(y.link)}" target="_blank" rel="noopener">link</a>` : ''}</span><button type="button" data-ad="${k}:${j}" aria-label="Togli alternativa">×</button></div>`).join('')}<button type="button" class="plAb" style="padding-left:0" data-al="${k}">+ Prodotto alternativo (il cliente può scegliere)</button></div>
            ${window.PROG ? `<label class="full">Progressione nelle settimane<select data-pk="${k}">${opts(i.prog)}</select></label>` : ''}</div>
          <div style="display:flex;flex-direction:column;gap:4px"><button type="button" class="plX" data-rm="${k}" aria-label="Togli">×</button>${k > 0 ? `<button type="button" class="plX" data-up="${k}" aria-label="Su">↑</button>` : ''}</div></div>`}</div>`; }).join('') || '<p class="note">Nessun integratore ancora.</p>'}
        <datalist id="spBl">${BRANDS.map(b => `<option value="${esc(b[0])}">`).join('')}</datalist>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn" data-a="add">+ Integratore</button>${window.PROG && P.items.length ? '<button type="button" class="chip" data-a="pgIns">📈 Inserisci progressione</button>' : ''}</div>
        <label style="display:block;font-size:12px;color:var(--mut);margin-top:10px">Nota generale<textarea class="plMt" id="spNo" placeholder="Es. codice sconto, indicazioni generali">${esc(P.note || '')}</textarea></label>
        <details class="plHi" ${P.nweeks > 1 ? 'open' : ''}><summary>Durata e settimane${P.nweeks > 1 ? ': ' + P.nweeks : ''}</summary>
          <div class="plG"><label>Durata (settimane)<input id="spW" value="${P.nweeks}" inputmode="numeric"></label><label>Inizio<input type="date" id="spS" value="${esc(P.start || '')}"></label></div>
          ${P.nweeks > 1 ? '<p class="note">Dose di ogni settimana: frecce in alto, poi la scrivi nel riquadro dell\'integratore.</p>' : ''}</details>
        <div class="plFt">${window.PLANHIST ? PLANHIST.barHtml(P.autosave) : ''}${tpl ? '<span class="note">Salvalo come modello oppure come protocollo di uno o più clienti.</span>' : '<label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" id="spM" checked style="width:auto;min-height:0"> Avvisa in chat</label>'}<button type="button" class="chip" data-a="x">Chiudi</button>${tpl ? '<button type="button" class="btn ghost" data-a="asg" title="Diventa il protocollo dei clienti che scegli">Salva come protocollo…</button>' : '<button type="button" class="btn ghost" data-a="stpl" title="Copia questo protocollo tra i tuoi modelli">Salva come modello</button><button type="button" class="btn ghost" data-a="asg" title="Dai questo protocollo anche ad altri clienti">Assegna…</button>' + (DR ? psFoot(DR) : (window.PSTATE && cid ? '<button type="button" class="btn ghost" data-a="dnew" title="Lo salvi tra le Bozze: il cliente non lo vede e il suo protocollo attuale non cambia">📝 Salva come bozza</button>' + (window.PLANSCHED ? '<button type="button" class="btn ghost" data-a="dsched" title="Ne fa una bozza e la invia da sola alla data e ora che scegli: fino ad allora il piano attuale del cliente non cambia">📅 Programma invio</button>' : '') : '') + (window.PLANMSG && cid ? '<button type="button" class="btn ghost ftSend" data-a="send" title="Salva e invia al cliente con un tuo messaggio: lo vede per primo quando apre il protocollo">✈️ Invia al cliente</button>' : ''))}${DR ? '' : `<button type="button" class="btn" data-a="save">${tpl ? 'Salva modello' : 'Salva protocollo'}</button>`}</div>`;
      bx.scrollTop = sc;
      if (sqText.trim()) runSQ();
      if (window.PNAME && !tpl) PNAME.watch(bx.querySelector('#spNm'), bx.querySelector('#spNmW'), cid);
      histTick();
    };
    const sync = () => {
      bx.querySelectorAll('[data-f]').forEach(x => { const i = P.items[+x.dataset.k]; if (i) i[x.dataset.f] = x.value.trim(); });
      const g = id => bx.querySelector(id); if (g('#spNo')) P.note = g('#spNo').value; if (g('#spNm')) P.name = g('#spNm').value.trim();
      if (g('#spS')) P.start = g('#spS').value || P.start; if (g('#spW')) P.nweeks = Math.max(1, Math.min(52, parseInt(g('#spW').value) || 1)); suppRecalc(P, true);
    };
    const add = (x, k) => { const it = { name: x.name, brand: x.brand || '', img: x.img || '', link: x.link || '', dose: x.dose || '', timing: x.timing || '', why: k != null ? P.items[k].why || '' : '' };
      if (k != null) { const old = P.items[k]; it.dose = it.dose || old.dose; it.timing = it.timing || old.timing; it.prog = old.prog; if (old.alts) it.alts = old.alts; P.items[k] = it; } else P.items.push(it); suppRecalc(P, true); draw();
      if (!it.img && it.link) fillImg(it, draw); };
    async function doSave(notify, live) {
      sync(); P.items = P.items.filter(i => i.name);
      if (!P.items.length) throw new Error('aggiungi almeno un integratore');
      P.items.forEach(i => { ['brand', 'img', 'link', 'why', 'variant'].forEach(f => { if (!i[f]) delete i[f]; }); }); if (!P.name && !tpl) delete P.name;
      if (tpl) {
        if (!P.name) throw new Error('dai un nome al modello per salvare automaticamente');
        const foEl = bx.querySelector('#spFo'); const T = clone(P); delete T.start; saveCat(P.items).catch(() => {});
        if (!(await saveTpl(tpl, 'supp', T, foEl ? foEl.value : ''))) throw new Error('salvataggio del modello non riuscito');
      } else {
        if (DR && !live) { DR = await PSTATE.saveDraft('supp', cid, clone(P), { id: DR.id }); if (hist) hist.rebaseline(); return; }
        const { error: er } = await sb.from('supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
        if (er) throw new Error(er.message);
        if (window.PLANSYNC) PLANSYNC.syncPlan('supp', P, cid);
        if (window.GHIST) { GHIST.recordPlan(sb, 'supp_plans', cid, me.id, prevSavedS, clone(P), 'Protocollo integrazione' + (cname ? ' di ' + cname : '')); prevSavedS = clone(P); }
        if (DR) DR = await PSTATE.markDraft(DR.id, { status: 'ok', sent_at: new Date().toISOString(), plan: clone(P), name: P.name || null });
        if (notify && bx.querySelector('#spM') && bx.querySelector('#spM').checked) await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho aggiornato il protocollo di integrazione${P.nweeks > 1 ? ' (' + P.nweeks + ' settimane)' : ''}: ${P.items.map(i => i.name + (i.brand ? ' ' + i.brand : '')).join(', ')}. Lo trovi nella sezione Integrazione, con i link ai prodotti.` });
        saveCat(P.items).catch(() => {});
      }
      if (hist) hist.rebaseline();
    }
    if (window.PLANHIST) {
      hist = PLANHIST.createHist(
        () => ({ P: clone(P), sv, openS: [...openS] }),
        s => { Object.keys(P).forEach(k => delete P[k]); Object.assign(P, clone(s.P)); sv = s.sv || 0; openS.clear(); (s.openS || []).forEach(k => openS.add(k)); draw(); },
        { dataOf: st => JSON.stringify(st.P) }); // sv/openS sono vista: espandere una riga non è una modifica
      saver = PLANHIST.createSaver({ enabled: autoOn, save: () => doSave(false), onState: () => PLANHIST.paint(bx, hist, saver, autoOn()) });
      PLANHIST.bindKeys(bx, () => { sync(); const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } }, () => { sync(); const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } });
      addEventListener('dc-autosave', () => { if (o.isConnected && saver) { saver.schedule(); PLANHIST.paint(bx, hist, saver, autoOn()); } });
    }
    draw(); if (hist) { hist.rebaseline(); if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); } /* AY r44: ridipingi dopo il rebaseline (come editor alimentare) */
    bx.addEventListener('input', e => { const t = e.target; if (t.id === 'spQ') { sqText = t.value; clearTimeout(sqTm); sqTm = setTimeout(runSQ, 200); return; }
      if (!hist) return;
      if (t.dataset.f) { const i = P.items[+t.dataset.k]; if (i) { i[t.dataset.f] = t.value; hist.label('Modifica integratore'); histTick(null, 'f:' + t.dataset.k + ':' + t.dataset.f); } return; }
      if (t.dataset.c) { const [r, k] = t.dataset.c.split(':').map(Number); if (P.items[r] && P.items[r].weeks && P.items[r].weeks[k]) { P.items[r].weeks[k] = Object.assign({}, P.items[r].weeks[k], { dose: t.value, man: true }); hist.label('Dose di una settimana'); histTick(null, 'c:' + t.dataset.c); } return; }
      if (t.id === 'spNm') { P.name = t.value; hist.label('Nome del protocollo'); histTick(null, 'spNm'); return; }
      if (t.id === 'spNo') { P.note = t.value; hist.label('Nota generale'); histTick(null, 'spNo'); return; } });
    bx.addEventListener('change', e => { const t = e.target; if (!hist) return;
      if (t.dataset.phAuto != null && t.matches('select')) { sync(); if (t.value === '') delete P.autosave; else P.autosave = t.value === '1'; hist.label('Salvataggio automatico del piano'); histTick(null, 'auto'); toast('Salvataggio automatico: ' + (autoOn() ? 'attivo' : 'spento') + (P.autosave == null ? ' (dalle impostazioni)' : ' per questo piano')); return; }
      const L = t.dataset.pk ? ['Progressione integratore', 'pk:' + t.dataset.pk] : t.dataset.c ? ['Dose di una settimana', 'c:' + t.dataset.c] : t.dataset.f ? ['Modifica integratore', 'f:' + t.dataset.k + ':' + t.dataset.f] : t.dataset.upi != null ? ['Foto integratore', 'upi'] : (t.id === 'spW' || t.id === 'spS') ? ['Durata e inizio', 'dur'] : t.id === 'spNm' ? ['Nome del protocollo', 'spNm'] : t.id === 'spNo' ? ['Nota generale', 'spNo'] : null;
      if (L) { hist.label(L[0]); sync(); histTick(null, L[1]); }
    });
    bx.addEventListener('change', async e => { const t = e.target;
      if (t.dataset.pk) { sync(); const i = P.items[+t.dataset.pk]; if (t.value === 'new') { const d = await PROG.editor('supp', null); i.prog = d && d.id ? d.id : ''; } else i.prog = t.value; i.weeks = null; suppRecalc(P); return draw(); }
      if (t.dataset.c) { const [r, k] = t.dataset.c.split(':').map(Number); P.items[r].weeks[k] = Object.assign({}, P.items[r].weeks[k], { dose: t.value, man: true }); return; }
      if (t.dataset.f === 'link') { sync(); const i = P.items[+t.dataset.k]; if (/^https?:\/\//.test(i.link)) { if (!i.brand) { const h = BRANDS.find(b => i.link.includes(b[1].split('/')[0])); if (h) i.brand = h[0]; } i.img = ''; imgQ.delete(i.link); fillImg(i, draw); } return draw(); }
      if (t.dataset.f === 'brand' || t.dataset.f === 'name' || t.dataset.f === 'img') { sync(); return draw(); }
      if (t.dataset.upi != null && t.files && t.files[0]) { sync(); const it = P.items[+t.dataset.upi], fl = t.files[0]; if (fl.size > 8e6) return toast('Foto troppo grande (max 8 MB)');
        const { sb, me } = dc(), ext = (fl.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg', path = `${me.id}/supp/${Date.now()}.${ext}`;
        toast('Carico la foto…'); const up = await sb.storage.from('showcase').upload(path, fl, { contentType: fl.type || 'image/jpeg', upsert: false });
        if (up.error) return toast('Foto non caricata: ' + (window.ERRIT ? ERRIT(up.error) : up.error.message)); it.img = sb.storage.from('showcase').getPublicUrl(path).data.publicUrl; draw(); return toast('Foto caricata'); }
      if (t.id === 'spW' || t.id === 'spS') { sync(); draw(); }
    });
    bx.addEventListener('click', async e => {
      const phb = e.target.closest('[data-ph]');
      if (phb && hist) { sync(); if (phb.dataset.ph === 'undo') { const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'redo') { const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'retry') saver.retry(); return; }
      const b = e.target.closest('[data-a],[data-rm],[data-up],[data-sw],[data-al],[data-ad]'); if (!b) return;
      if (hist) hist.label(b.dataset.rm ? 'Togli integratore' : b.dataset.up ? 'Sposta integratore' : b.dataset.sw ? 'Cambia prodotto' : b.dataset.al ? 'Aggiungi alternativa' : b.dataset.ad ? 'Togli alternativa' : { add: 'Aggiungi integratore', pgIns: 'Inserisci progressione' }[b.dataset.a] || ''); // stog/sv/x sono vista: nessuna etichetta
      if (b.dataset.rm) { sync(); P.items.splice(+b.dataset.rm, 1); return draw(); }
      if (b.dataset.up) { sync(); const k = +b.dataset.up, [x] = P.items.splice(k, 1); P.items.splice(k - 1, 0, x); return draw(); }
      if (b.dataset.sw) { sync(); const k = +b.dataset.sw; return suppPick(x => add(x, k)); }
      if (b.dataset.al) { sync(); const it = P.items[+b.dataset.al]; return suppPick(x => { const y = { name: x.name, brand: x.brand || '', img: x.img || '', link: x.link || '', dose: x.dose || it.dose || '' }; Object.keys(y).forEach(f => { if (!y[f]) delete y[f]; }); (it.alts = it.alts || []).push(y); draw(); if (!y.img && y.link) fillImg(y, draw); toast('Alternativa aggiunta: ' + x.name); }); }
      if (b.dataset.ad) { sync(); const [k, j] = b.dataset.ad.split(':').map(Number); P.items[k].alts.splice(j, 1); if (!P.items[k].alts.length) delete P.items[k].alts; return draw(); }
      const a = b.dataset.a;
      if (a === 'stog') { if (e.target.closest('input')) return; sync(); const k = +b.dataset.k; openS.has(k) ? openS.delete(k) : openS.add(k); return draw(); }
      if (a === 'sv') { sync(); sv = Math.max(0, Math.min(P.nweeks - 1, sv + +b.dataset.d)); return draw(); }
      if (a === 'x') { sync(); if (!hist || !hist.isDirty() || await plConfirm('Modifiche non salvate', 'Ci sono modifiche non salvate: se chiudi ora, le perdi.', 'Chiudi senza salvare')) o.remove(); return; }
      if (a === 'pgIns') { sync(); const d = await PROG.pick('supp', 'Inserisci una progressione nel protocollo'); if (!d) return;
        const w = P.items.length === 1 ? { id: 0 } : await pickTpl('A quale integratore?', [{ id: 'all', name: 'Tutti gli integratori', folder: '' }, ...P.items.map((x, k) => ({ id: k, name: x.name || 'Integratore ' + (k + 1), folder: '' }))], x => x.id === 'all' ? 'stessa progressione per ognuno' : (P.items[x.id].dose || '')); if (!w) return;
        const ks = w.id === 'all' ? P.items.map((x, k) => k) : [+w.id]; const mx = Math.max(0, ...((d.rule || {}).steps || []).map(x => +x.w || 0));
        ks.forEach(k => { P.items[k].prog = d.id; P.items[k].weeks = null; }); if (P.nweeks < Math.max(2, mx)) P.nweeks = Math.max(4, mx); suppRecalc(P); draw();
        const dt = bx.querySelector('details.plHi'); if (dt) dt.open = true; return toast(`${d.name} inserita: ${P.nweeks} settimane, dosi calcolate settimana per settimana`); }
      if (a === 'add') { sync(); return suppPick(x => { openS.add(P.items.length); add(x); }); }
      if (['dnew', 'dsave', 'dapp', 'dback', 'dsched', 'dsend', 'ddel'].includes(a)) { sync(); if (!P.items.some(i => i.name)) return toast('Aggiungi almeno un integratore'); return psAct(a, b, 'supp', cid, cname, () => clone(P), v => { DR = v; }, () => DR, live => doSave(false, live), () => o.remove(), draw); }
      if (a === 'send' && window.PLANMSG && cid && !tpl) { sync(); if (!P.items.some(i => i.name)) return toast('Aggiungi almeno un integratore'); return PLANMSG.compose({ cid, cname, kinds: ['supp'], save: () => doSave(false, true), onDone: () => { o.remove(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'supp' } })); } }); }
      if (a === 'save' || a === 'asg' || a === 'stpl') {
        sync(); P.items = P.items.filter(i => i.name); if (!P.items.length) return toast('Aggiungi almeno un integratore');
        P.items.forEach(i => { ['brand', 'img', 'link', 'why', 'variant'].forEach(f => { if (!i[f]) delete i[f]; }); }); if (!P.name && !tpl) delete P.name;
        if (a === 'asg') { const T = clone(P); delete T.start; saveCat(P.items).catch(() => {}); return assign({ name: P.name || 'Protocollo di integrazione', data: T }, false, cid || null, () => o.remove()); }
        if (a === 'stpl') { const r = await askTpl('Salva come modello', P.name || (cname ? 'Integrazione di ' + cname : ''), ''); if (!r) return; const T = clone(P); delete T.start; T.name = r.name;
          b.disabled = true; saveCat(P.items).catch(() => {}); await saveTpl({}, 'supp', T, r.folder); b.disabled = false; return; }
        if (tpl && !P.name) { const r = await askTpl('Nome del modello', '', bx.querySelector('#spFo').value); if (!r) return; P.name = r.name; const fo2 = bx.querySelector('#spFo'); if (fo2) fo2.value = r.folder; const ni = bx.querySelector('#spNm'); if (ni) ni.value = P.name; }
        b.disabled = true;
        try { await doSave(true); } catch (er) { b.disabled = false; toast('Non salvato: ' + er.message); return; }
        o.remove(); toast(tpl ? 'Modello salvato' : 'Protocollo salvato'); if (!tpl) dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'supp' } }));
      }
    });
  }

  /* ---------- nuovi piani e modelli (sezione Piani) ---------- */
  // nome e cartella di un modello (o di un pasto salvato): finestrella sempre visibile, anche dal telefono
  function askTpl(title, name, folder, noFolder) {
    return new Promise(res => {
      const o = overlay(`<div class="plHd"><h2>${esc(title)}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
        <label class="plLb">Nome<input id="atN" value="${esc(name || '')}" maxlength="200" placeholder="Es. Fase 1 · ricomposizione"></label>${noFolder ? '' : `<label class="plLb">Cartella (facoltativa)<input id="atF" value="${esc(folder || '')}" maxlength="60" placeholder="Es. Dimagrimento"></label>`}
        <div class="plFt"><button type="button" class="chip" data-plx>Annulla</button><button type="button" class="btn" id="atOk">Salva</button></div>`);
      const n = o.querySelector('#atN'); setTimeout(() => n.focus(), 50); let done = false;
      const ok = () => { const v = n.value.trim(); if (!v) { toast('Scrivi il nome'); return n.focus(); } done = true; const f = o.querySelector('#atF'); o.remove(); res({ name: v, folder: f ? f.value.trim() : '' }); };
      o.querySelector('#atOk').onclick = ok; n.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      new MutationObserver((L, mo) => { if (!o.isConnected) { mo.disconnect(); if (!done) res(null); } }).observe(document.body, { childList: true });
    });
  }
  // ricette e pasti già costruiti: ricette del coach (anche quelle da Coach Plus, con gli ingredienti) e ricette del Ricettario dell'app
  let RIC = null;
  async function ricettario() {
    if (RIC) return RIC;
    try { const t = await fetch('/ricettario/data.js').then(r => r.text()); RIC = new Function(t + ';return INITIAL_RECIPES;')() || []; } catch (e) { RIC = []; } return RIC;
  }
  async function recList() {
    const [cf, rc] = await Promise.all([window.FOODS && FOODS.list ? FOODS.list(true).catch(() => []) : [], ricettario()]);
    const ingL = x => Array.isArray(x.ingredients) ? x.ingredients : (x.ingredients && x.ingredients.items) || [];
    const mine = (cf || []).filter(x => x.kind === 'recipe' && ingL(x).length).map(x => { const por = Math.max(1, +(x.ingredients || {}).portions || 1), its = ingL(x).map(y => Object.assign({}, y, { g: R1((+y.g || 0) / por) }));
      const items = its.map(y => { const it = { name: y.name || y.n, brand: y.brand || '', img: y.img || '', g: R(y.g) || 0, kcal: R1(y.kcal), p: R1(y.p), c: R1(y.c), f: R1(y.f) }; if (y.micro) it.micro = y.micro; if (y.src) it.src = y.src; return it; });
      const tot = fTot(items), tg = items.reduce((a, y) => a + (+y.g || 0), 0) || 100, single = { name: x.name, brand: x.brand || '', g: R(tg), kcal: R1(tot.kcal / tg * 100), p: R1(tot.p / tg * 100), c: R1(tot.c / tg * 100), f: R1(tot.f / tg * 100), cf: x.id };
      return { key: 'cf' + x.id, name: x.name, cf: x, src: x.clientOwned ? 'Ricette dei clienti' : x.src === 'coachplus' ? 'Le tue ricette (Coach Plus)' : x.src === 'pasto' ? 'Pasti salvati' : 'Le tue ricette', items, single, tot, sub: items.map(y => y.name + ' ' + R(y.g) + ' g').join(', '), plain: x.name }; });
    const app = (rc || []).map(r => { const sv = Math.max(1, +r.servings || 1), m = r.macros || {}, ing = (r.ingredients || []).map(i => i.name.replace(/\s*\(.*?\)/g, '') + ' ' + R1(i.qty / sv) + ' ' + (i.unit || '')).join(', '), single = { name: r.title, u: 'porzione', q: 1, kcal_u: R1(r.kcal), p_u: R1(m.p), c_u: R1(m.c), f_u: R1(m.f), rid: r.id, ing }; // kcal e macro del ricettario sono per una porzione
      return { key: 'rc' + r.id, name: (r.emoji ? r.emoji + ' ' : '') + r.title, src: 'Ricettario dell\'app', items: [single], single, tot: { kcal: single.kcal_u, p: single.p_u, c: single.c_u, f: single.f_u }, sub: ing, plain: r.title }; });
    return mine.concat(app);
  }
  function recPick(title, cb) {
    const o = overlay(`<div class="plHd"><h2>${esc(title)}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div><input id="rpQ" placeholder="Cerca per nome: es. pancake, colazione salata, tiramisù" autocomplete="off" style="width:100%;box-sizing:border-box"><div id="rpR"><p class="note">Carico le ricette…</p></div>`), bx = o.querySelector('.plB');
    let L = []; const q = bx.querySelector('#rpQ');
    const show = () => { const s = q.value.trim(); const F = s ? (window.SMART ? SMART.filter(L, s, x => x.name, x => x.name) : L.filter(x => (x.name + ' ' + x.sub).toLowerCase().includes(s.toLowerCase()))) : L;
      const groups = [...new Set(F.map(x => x.src))];
      bx.querySelector('#rpR').innerHTML = groups.map(g => `<h3 style="font-size:14px;margin:10px 0 4px">${esc(g)}</h3>` + F.filter(x => x.src === g).slice(0, 80).map(x => `<button type="button" class="plR" data-rk="${esc(x.key)}">${x.cf && window.FOODS && FOODS.pic ? `<span data-rv2="${esc(x.key)}" title="Guarda foto e video">${FOODS.pic(x.cf)}</span>` : '<span class="ic">🍲</span>'}<span class="g"><b>${esc(x.name)}</b><small>${R(x.tot.kcal)} kcal · P ${R1(x.tot.p)} · C ${R1(x.tot.c)} · G ${R1(x.tot.f)}${x.sub ? ' · ' + esc(x.sub) : ''}</small></span><span class="chip">+ Inserisci</span></button>`).join('')).join('') || '<p class="note">Nessuna ricetta trovata.</p>';
      if (window.FOODS && FOODS.live) FOODS.live(bx); };
    q.oninput = show; setTimeout(() => q.focus(), 50);
    recList().then(x => { L = x; show(); });
    bx.addEventListener('click', e => { const th = e.target.closest('[data-rv2]'); if (th) { const x = L.find(y => y.key === th.dataset.rv2); if (x && x.cf && window.FOODS && FOODS.player) { FOODS.player(x.cf); return; } }
      const b = e.target.closest('[data-rk]'); if (!b) return; const x = L.find(y => y.key === b.dataset.rk); if (!x) return; o.remove(); cb(clone(x)); });
  }
  async function saveMealAsRecipe(m, name) { // il pasto costruito diventa una ricetta con i suoi alimenti: si ritrova cercandola per nome
    const { sb, me } = dc(), F = foodsOf(m).filter(x => hasVal(x) && !isU(x)); if (!F.length) { toast('Servono alimenti in grammi con i valori'); return false; }
    const items = F.map(x => { const y = { name: x.name, g: R(x.g), kcal: x.kcal, p: x.p, c: x.c, f: x.f }; ['brand', 'img', 'micro', 'src', 'code'].forEach(k => { if (x[k]) y[k] = x[k]; }); return y; });
    const t = fTot(items), tg = items.reduce((a, y) => a + (+y.g || 0), 0) || 100;
    const row = { owner: me.id, kind: 'recipe', name, kcal: R1(t.kcal / tg * 100), p: R1(t.p / tg * 100), c: R1(t.c / tg * 100), f: R1(t.f / tg * 100), micro: {}, serving: R(tg), ingredients: { items, cooked: null, portions: 1 }, src: 'pasto' };
    const r = await sb.from('custom_foods').insert(row); if (r.error) { toast('Pasto non salvato: ' + r.error.message); return false; }
    if (window.FOODS && FOODS.list) FOODS.list(true).catch(() => {}); toast(`Pasto «${name}» salvato: lo ritrovi con «+ Ricetta o pasto salvato»`); return true;
  }
  async function saveTpl(tpl, kind, data, folder) {
    const { sb, me } = dc(); const row = { name: data.name, folder: String(folder || '').trim(), data };
    const r = tpl.id ? await sb.from('nutrition_templates').update(row).eq('id', tpl.id) : await sb.from('nutrition_templates').insert(Object.assign({ pro_id: me.id, kind }, row));
    if (r.error) { toast('Modello non salvato: ' + r.error.message); return false; }
    toast(tpl.id ? 'Modello aggiornato' : 'Modello salvato: lo trovi in Piani → Modelli'); dispatchEvent(new CustomEvent('dc-tpl', { detail: { kind } })); return true;
  }
  async function loadTpl(kind) { const { sb, me } = dc(); const r = await sb.from('nutrition_templates').select('*').eq('pro_id', me.id).eq('kind', kind).order('folder').order('name'); return r.error ? null : r.data || []; }
  async function clients() { const { sb, me } = dc(); const r = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'); return r.data || []; }
  // + Nuovo piano alimentare / di integrazione: per un cliente o come modello, da zero o da un modello
  async function newPlan(kind) {
    const meal = kind === 'meal', [C, T] = await Promise.all([clients(), loadTpl(meal ? 'plan' : 'supp')]);
    let to = C.length ? 'client' : 'tpl';
    const o = overlay(''), bx = o.querySelector('.plB');
    const draw = () => { bx.innerHTML = `<div class="plHd"><h2>${meal ? 'Nuovo piano alimentare' : 'Nuovo piano di integrazione'}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
      <h3>Per chi è</h3><div class="plBr">${C.length ? `<button type="button" data-to="client" class="${to === 'client' ? 'on' : ''}">Per un cliente</button>` : ''}<button type="button" data-to="tpl" class="${to === 'tpl' ? 'on' : ''}">Modello da assegnare a più clienti</button></div>
      ${to === 'client' ? `<label class="plLb">Cliente<select id="npC">${C.map(c => `<option value="${c.id}">${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label><p class="note" id="npW"></p>` : '<p class="note">Lo prepari una volta e lo assegni a uno o più clienti quando serve. Assegnandolo, ogni cliente riceve la sua copia da ritoccare.</p>'}
      <h3>Da dove parto</h3><label class="plLb">Punto di partenza<select id="npF"><option value="">Da zero</option>${T && T.length ? `<optgroup label="I tuoi modelli">${T.map(t => `<option value="${t.id}">${esc((t.folder ? t.folder + ' › ' : '') + t.name)}</option>`).join('')}</optgroup>` : ''}</select></label>
      <div class="plFt"><button type="button" class="chip" data-plx>Annulla</button><button type="button" class="btn" id="npGo">Apri l'editor</button></div>`;
      const cs = bx.querySelector('#npC'), w = bx.querySelector('#npW');
      const chk = async () => { if (!cs) return; const { sb } = dc(); const r = await sb.from(meal ? 'meal_plans' : 'supp_plans').select('updated_at').eq('client_id', cs.value).maybeSingle();
        w.textContent = r.data ? `Ha già un ${meal ? 'piano alimentare' : 'protocollo'} (aggiornato ${fmtD(r.data.updated_at)}): salvando lo sostituisci, quello di adesso resta nello storico.` : ''; };
      if (cs) { cs.onchange = chk; chk(); } };
    draw();
    bx.addEventListener('click', e => { const t = e.target.closest('[data-to]'); if (t) { to = t.dataset.to; return draw(); }
      if (!e.target.closest('#npGo')) return;
      const from = (T || []).find(t => t.id === +bx.querySelector('#npF').value), d = from ? clone(from.data || {}) : (meal ? Object.assign(PL_DEF(), { name: '' }) : { items: [], note: '' });
      if (!from && meal) plSplit(d);
      noted(d, from ? `Parti dal modello «${from.name}»: le modifiche non toccano il modello. ` : 'Parti da zero. ');
      if (to === 'tpl') { o.remove(); if (from) d.name = from.name + ' (copia)'; return (meal ? mealEditor : suppEditor)(null, '', d, { folder: from ? from.folder : '' }); }
      const cid = bx.querySelector('#npC').value, c = C.find(x => x.id === cid); o.remove(); (meal ? mealEditor : suppEditor)(cid, c && c.name, d);
    });
  }
  // elenco dei modelli di piano alimentare / integrazione: apri, modifica, duplica, assegna, elimina
  async function tplList(el, kind) {
    const meal = kind === 'meal', T = await loadTpl(meal ? 'plan' : 'supp');
    if (T === null) { el.innerHTML = '<p class="note">I modelli non sono disponibili su questo database.</p>'; return; }
    const sub = t => { const d = t.data || {}; return meal ? `${d.mode === 'macros' ? 'solo macro' : (d.meals || []).length + ' pasti'}${d.kcal ? ' · ' + R(d.kcal) + ' kcal' : ''}${d.p ? ` · P ${R(d.p)} C ${R(d.c)} G ${R(d.f)}` : ''}${d.nweeks > 1 ? ' · ' + d.nweeks + ' settimane' : ''}` : `${(d.items || []).length} ${(d.items || []).length === 1 ? 'integratore' : 'integratori'}: ${(d.items || []).map(x => x.name).join(', ')}`; };
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let gF = '';
    const render = q => { const PC0 = window.PCAT, pk0 = meal ? 'meal' : 'supp';
      const catT = t => PC0 ? PC0.catTxtOf(pk0, 't:' + t.id, tplInfo(t)) : '';
      const F = T.filter(t => (!PC0 || PC0.inGroup(pk0, 't:' + t.id, tplInfo(t), gF)) && (!q || norm(t.name + ' ' + (t.folder || '') + ' ' + catT(t) + ' ' + sub(t)).includes(norm(q))));
      const folders = [...new Set(F.map(t => t.folder || ''))];
      const row = t => `<div class="plC" style="cursor:default;flex-wrap:wrap"><span class="ic">${meal ? '🍽️' : '💊'}</span><span class="g" style="flex:1 1 200px"><b>${esc(t.name)}</b><small>${esc(sub(t))}</small></span>
        <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-left:auto"><button type="button" class="chip" data-tv="${t.id}">Vedi</button><button type="button" class="chip" data-te="${t.id}">Modifica</button><button type="button" class="btn" data-ta="${t.id}" style="min-height:36px;padding:6px 14px">Assegna</button></span></div>`;
      // «Raggruppa per» e categorie (web/plancat.js): cartella come prima, oppure data, nome, categoria
      const PC = window.PCAT, pk = meal ? 'meal' : 'supp', mode = PC ? PC.sortOf('tpl' + pk, 'folder') : 'folder';
      if (PC) { const bar = PC.bar('tpl' + pk, { kind: pk, def: 'folder', modes: ['folder', 'new', 'old', 'who', 'cat'], labels: { folder: 'Cartella', who: 'Nome (A-Z)' } });
        if (mode !== 'folder') { el.querySelector('#tlL').innerHTML = bar + (F.length ? PC.group(pk, F.map(t => ({ ref: 't:' + t.id, info: tplInfo(t), date: t.updated_at || t.created_at, who: t.name, html: row(t) })), mode) : `<p class="note">${q ? 'Nessun modello corrisponde alla ricerca.' : 'Nessun modello ancora.'}</p>`); return; }
        el.querySelector('#tlL').innerHTML = bar + (F.length ? folders.map(f => `<h3 style="font-size:15px;margin:12px 0 4px">${f ? '📁 ' + esc(f) : 'Senza cartella'}</h3><div class="pcL" style="display:grid;gap:8px">${F.filter(t => (t.folder || '') === f).map(t => `<div class="pcR">${row(t)}${PC.chip(pk, 't:' + t.id, tplInfo(t))}</div>`).join('')}</div>`).join('') : `<p class="note">${q ? 'Nessun modello corrisponde alla ricerca.' : 'Nessun modello ancora: creane uno da zero, oppure salva come modello il piano di un cliente.'}</p>`); return; }
      el.querySelector('#tlL').innerHTML = folders.map(f => `<h3 style="font-size:15px;margin:12px 0 4px">${f ? '📁 ' + esc(f) : 'Senza cartella'}</h3>${F.filter(t => (t.folder || '') === f).map(t => `<div class="plC" style="cursor:default;flex-wrap:wrap"><span class="ic">${meal ? '🍽️' : '💊'}</span><span class="g" style="flex:1 1 200px"><b>${esc(t.name)}</b><small>${esc(sub(t))}</small></span>
        <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-left:auto"><button type="button" class="chip" data-tv="${t.id}">Vedi</button><button type="button" class="chip" data-te="${t.id}">Modifica</button><button type="button" class="btn" data-ta="${t.id}" style="min-height:36px;padding:6px 14px">Assegna</button></span></div>`).join('')}`).join('') || `<p class="note">${q ? 'Nessun modello corrisponde alla ricerca.' : 'Nessun modello ancora: creane uno da zero, oppure salva come modello il piano di un cliente.'}</p>`; };
    const tplInfo = t => { const d = t.data || {}; return { name: t.name, wks: Array.isArray(d.weeks) ? d.weeks.map(w => w && !w.brk && w.kcal != null ? +w.kcal : null) : null, items: (d.items || []).map(x => x && x.name).filter(Boolean) }; };
    el.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px"><button type="button" class="btn" data-tn="1">+ Nuovo modello di ${meal ? 'piano alimentare' : 'integrazione'}</button>${window.PCAT ? window.PCAT.groupSel(meal ? 'meal' : 'supp', '') : ''}<input id="tlQ" placeholder="Cerca un modello: nome, gruppo, cartella, integratori" autocomplete="off" style="flex:1;min-width:200px" aria-label="Cerca un modello"></div><div id="tlL"></div>`;
    render('');
    el.querySelector('#tlQ').oninput = e => render(e.target.value.trim());
    const gs = el.querySelector('[data-pcgrp]'); if (gs) gs.onchange = () => { gF = gs.value; render(el.querySelector('#tlQ').value.trim()); };
    if (window.PCAT) window.PCAT.bind(el, () => render(el.querySelector('#tlQ').value.trim()), (k, ref) => { const t = T.find(x => 't:' + x.id === ref); return t ? tplInfo(t) : {}; });
    const byId = id => T.find(t => t.id === +id);
    const openEd = t => { const d = noted(Object.assign({ name: t.name }, clone(t.data || {})), ''); return (meal ? mealEditor : suppEditor)(null, '', d, { id: t.id, folder: t.folder }); };
    el.onclick = async e => { const b = e.target.closest('[data-tn],[data-tv],[data-te],[data-ta]'); if (!b) return;
      if (b.dataset.tn) return (meal ? mealEditor : suppEditor)(null, '', noted(meal ? (() => { const d = Object.assign(PL_DEF(), { name: '' }); plSplit(d); return d; })() : { items: [], note: '' }, ''), { folder: '' });
      const t = byId(b.dataset.tv || b.dataset.te || b.dataset.ta); if (!t) return; const d = noted(Object.assign({ name: t.name }, clone(t.data || {})), '');
      if (b.dataset.te) return openEd(t);
      if (b.dataset.tv) return view((meal ? 'Modello: ' : 'Modello di integrazione: ') + t.name, meal ? mealHtml(d) : suppHtml(d), [
        ['Duplica', async () => { const { sb, me } = dc(); const r = await sb.from('nutrition_templates').insert({ pro_id: me.id, kind: t.kind, name: t.name + ' (copia)', folder: t.folder || '', data: Object.assign(clone(t.data || {}), { name: t.name + ' (copia)' }) }); if (r.error) { toast(r.error.message); return false; } toast('Modello duplicato'); tplList(el, kind); }],
        ['Elimina', async () => { if (!await plConfirm('Eliminare il modello «' + t.name + '»?', 'I piani già assegnati ai clienti restano. Non si può annullare.', 'Elimina')) return false; const { sb } = dc(); const r = await sb.from('nutrition_templates').delete().eq('id', t.id); if (r.error) { toast(r.error.message); return false; } toast('Modello eliminato'); tplList(el, kind); }],
        ['Modifica', () => openEd(t)]]);
      if (b.dataset.ta) return assign(t, meal);
    };
    if (!el._tplOn) { el._tplOn = 1; const on = () => { if (!el.isConnected) return removeEventListener('dc-tpl', on); tplList(el, kind); }; addEventListener('dc-tpl', on); }
  }
  // scelta di un modello da una tabella (nutrition_templates o workout_templates): restituisce il modello o null
  function pickTpl(title, rows, sub, kind) {
    return new Promise(res => {
      const folders = [...new Set(rows.map(t => t.folder || ''))].sort();
      const o = overlay(`<div class="plHd"><h2>${esc(title)}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${kind && window.PCAT ? window.PCAT.groupSel(kind, '') : ''}<input id="ptQ" placeholder="Cerca un modello: nome o gruppo" style="flex:1;min-width:180px"></div>
        <div id="ptL">${folders.map(f => `<div class="ptF"><h3 style="font-size:14px;margin:10px 0 2px">${f ? '📁 ' + esc(f) : 'Senza cartella'}</h3>${rows.filter(t => (t.folder || '') === f).map(t => `<button type="button" class="plC" data-pt="${t.id}" data-s="${esc((t.name + ' ' + f + ' ' + (kind && window.PCAT ? window.PCAT.catTxtOf(kind, 't:' + t.id, { name: t.name, items: ((t.data || {}).items || []).map(x => x && x.name).filter(Boolean) }) : '')).toLowerCase())}" data-g="${kind && window.PCAT ? esc((window.PCAT.of(kind, 't:' + t.id, { name: t.name }).cat || {}).id || '') : ''}"><span class="g"><b>${esc(t.name)}</b><small>${esc(sub(t))}</small></span><span class="ar">›</span></button>`).join('')}</div>`).join('') || '<p class="note">Nessun modello ancora. Lo crei con "+ Nuovo" e scegli "Modello", oppure salvi come modello il piano di un cliente.</p>'}</div>`);
      const close = o.remove.bind(o); o.remove = () => { close(); res(null); };
      const ptF = () => { const q = o.querySelector('#ptQ').value.trim().toLowerCase(), gs2 = o.querySelector('[data-pcgrp]'), gv = gs2 ? gs2.value : '';
        o.querySelectorAll('[data-pt]').forEach(b => { const gOk = !gv || (gv === '__none' ? !b.dataset.g : b.dataset.g === gv || (window.PCAT && (() => { const C = window.PCAT.cats(kind); let x = C.find(c => c.id === b.dataset.g); for (let n = 0; x && n < 6; n++) { if (x.id === gv) return true; x = x.p ? C.find(c => c.id === x.p) : null; } return false; })()));
          b.style.display = gOk && (!q || b.dataset.s.includes(q)) ? '' : 'none'; });
        o.querySelectorAll('.ptF').forEach(f => { f.style.display = [...f.querySelectorAll('[data-pt]')].some(b => b.style.display !== 'none') ? '' : 'none'; }); };
      o.querySelector('#ptQ').oninput = ptF; const gs3 = o.querySelector('[data-pcgrp]'); if (gs3) gs3.onchange = ptF;
      o.querySelector('#ptL').onclick = e => { const b = e.target.closest('[data-pt]'); if (!b) return; close(); res(rows.find(t => String(t.id) === b.dataset.pt)); };
    });
  }
  const tplSub = (meal, t) => { const d = t.data || {}; return meal ? `${d.mode === 'macros' ? 'solo macro' : (d.meals || []).length + ' pasti'}${d.kcal ? ' · ' + R(d.kcal) + ' kcal' : ''}` : `${(d.items || []).map(x => x.name).join(', ')}`; };
  // "Assegna un modello" dalla sezione Piani: scegli il modello, poi clienti o gruppi
  async function assignFrom(kind, sel) {
    const meal = kind === 'meal', T = await loadTpl(meal ? 'plan' : 'supp'); if (T === null) return toast('Modelli non disponibili');
    const t = await pickTpl(meal ? 'Assegna un piano alimentare' : 'Assegna un protocollo di integrazione', T, x => tplSub(meal, x), meal ? 'meal' : 'supp'); if (t) assign(t, meal, sel);
  }
  // "Assegna un programma" da Allenamento: modelli di workout_templates, assegnati con WTPL
  async function assignWk(sel, done) {
    const { sb, me } = dc(), CP = window.COACHPRO; const r = await sb.from('workout_templates').select('*').eq('pro_id', me.id).order('folder').order('name');
    if (r.error) return toast('Modelli non disponibili: ' + r.error.message);
    const t = await pickTpl('Assegna un programma o un workout', (r.data || []).filter(x => !(x.data && x.data.cyc)), x => { const d = x.data || {}; return x.kind === 'program' ? `Programma · ${(d.workouts || []).length} workout${d.weeks > 1 ? ' · ' + d.weeks + ' settimane' : ''}` : `Workout · ${(d.items || []).length} esercizi`; }, 'wk');
    if (!t || !window.WTPL || !WTPL.assign || !CP) return; try { await CP.load(); } catch (e) {}
    WTPL.assign(t, { sendMsg: CP.sendMsg, pickClients: (ti, ok, o) => CP.pickClients(ti, async (ids, chat) => { await ok(ids, chat); done && done(ids); }, Object.assign({ sel: sel ? [sel] : [] }, o)) });
  }
  // ricalcola le settimane di un piano assegnato con nuova durata (le settimane ritoccate a mano restano)
  async function reWeeks(plan, meal, W) {
    if (!window.PROG) return; try { await PROG.load(); } catch (x) {}
    if (meal) { const pr = plan.prog ? PROG.byId(plan.prog) : null; if (plan.prog && !pr) return;
      const base = plan.days && plan.days[0] ? { p: +plan.days[0].p || 0, c: +plan.days[0].c || 0, f: +plan.days[0].f || 0 } : plan;
      const fr = PROG.applyMeal(base, pr ? pr.rule || {} : {}, W);
      plan.weeks = fr.map((x, k) => plan.weeks && plan.weeks[k] && plan.weeks[k].man ? plan.weeks[k] : x); }
    else (plan.items || []).forEach(i => { const pr = i.prog ? PROG.byId(i.prog) : null; if (i.prog && !pr) return;
      const fr = PROG.applySupp(i, pr ? pr.rule || {} : {}, W); i.weeks = fr.map((x, k) => i.weeks && i.weeks[k] && i.weeks[k].man ? i.weeks[k] : x); });
  }
  // scelta di inizio e durata al momento dell'assegnazione: il cliente vede il piano da subito, anche se parte in futuro
  function chooseWhen(t, meal, ask) { // ask: assegnazione a un solo cliente già scelto, qui si decide se avvisarlo in chat
    return new Promise(res => {
      const d = t.data || {}, W0 = Math.max(1, +d.nweeks || 1), S0 = d.start || (window.PROG ? PROG.nextMonday() : '');
      const o = overlay(`<div class="plHd"><h2>Quando parte «${esc(t.name)}»</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>
        <p class="note">Il cliente vede il piano subito nel suo profilo e nella mappa strategica, con data di inizio e fasi. Se parte in futuro lo vede come programmato, con l'anteprima della prima settimana.</p>
        <div class="plG"><label>Data di inizio<input type="date" id="cwS" value="${esc(S0)}"></label><label>Durata (settimane)<input id="cwW" value="${W0}" inputmode="numeric"></label></div>
        ${ask ? '<label style="display:flex;gap:8px;align-items:center;padding:8px 0"><input type="checkbox" id="cwC" checked style="width:20px;min-height:0;height:20px"> Avvisa il cliente in chat</label>' : ''}
        <div class="plFt"><button type="button" class="chip" data-plx>Annulla</button><button type="button" class="btn" id="cwOk">Assegna</button></div>`);
      const close = o.remove.bind(o); o.remove = () => { close(); res(null); };
      o.querySelector('#cwOk').onclick = () => { const s = o.querySelector('#cwS').value, w = Math.max(1, Math.min(52, parseInt(o.querySelector('#cwW').value) || 1)), c = o.querySelector('#cwC'); close(); res({ start: s || S0, weeks: w, chat: !!(c && c.checked) }); };
    });
  }
  async function assign(t, meal, sel, after, one) { // one: solo il cliente sel, senza elenco clienti; restituisce true se assegnato
    const CP = window.COACHPRO, { sb, me } = dc();
    const run = async (ids, chat) => {
      const when = await chooseWhen(t, meal, one); if (!when) return; if (one) chat = when.chat;
      for (const id of ids) { const plan = Object.assign(clone(t.data || {}), { name: (t.data || {}).name || t.name }); delete plan.off; delete plan.offAt; delete plan.combo;
        plan.start = when.start; if (when.weeks !== (plan.nweeks || 1) || !Array.isArray(plan.weeks)) { plan.nweeks = when.weeks; if (when.weeks > 1) await reWeeks(plan, meal, when.weeks); else if (meal) delete plan.weeks; } else plan.nweeks = when.weeks;
        const prevR = await sb.from(meal ? 'meal_plans' : 'supp_plans').select('plan').eq('client_id', id).maybeSingle();
        const r = await sb.from(meal ? 'meal_plans' : 'supp_plans').upsert({ client_id: id, pro_id: me.id, plan, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
        if (r.error) { toast('Non assegnato: ' + r.error.message); return; }
        if (window.GHIST) GHIST.recordPlan(sb, meal ? 'meal_plans' : 'supp_plans', id, me.id, prevR.data ? prevR.data.plan : null, clone(plan), 'Assegnazione «' + t.name + '»');
        if (chat) await sb.from('messages').insert({ client_id: id, pro_id: me.id, sender: me.id, body: meal ? 'Ho preparato il tuo nuovo piano alimentare: lo trovi in Nutrizione.' : 'Ho preparato il tuo nuovo protocollo di integrazione: lo trovi nella sezione Integrazione, con i link ai prodotti.' }); }
      dispatchEvent(new CustomEvent('dc-plan')); toast(`Assegnato a ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}: il piano di prima resta nello storico`); after && after(ids); return true;
    };
    if (one) return run([sel], false);
    if (CP && CP.pickClients) { try { await CP.load(); } catch (e) {} return CP.pickClients('Assegna «' + t.name + '»', run, { sel: sel ? [sel] : [] }); }
    const C = await clients(); const o = overlay(`<div class="plHd"><h2>Assegna «${esc(t.name)}»</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div>${C.map(c => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" value="${c.id}" style="width:auto;min-height:0"> ${esc(c.name || 'Senza nome')}</label>`).join('')}
      <div class="plFt"><button type="button" class="chip" data-plx>Annulla</button><button type="button" class="btn" id="asOk">Assegna</button></div>`);
    o.querySelector('#asOk').onclick = async () => { const ids = [...o.querySelectorAll('input:checked')].map(x => x.value); if (!ids.length) return toast('Scegli almeno un cliente'); o.remove(); await run(ids, true); };
  }

  /* ---------- Assegna dalla scheda cliente (Davide 23/12): «Assegna nuovo programma / piano / integrazione» in Allenamento, Alimentazione
     e Integrazione. Una finestra con ricerca: modelli, bozze del cliente, programmi e piani già fatti (copia). Si apre il contenuto
     e poi «Assegna così» oppure «Modifica prima di assegnare» (nasce in bozza: il piano attuale del cliente non cambia). ---------- */
  const AK = { wk: ['Assegna nuovo programma', 'Programmi dei clienti'], meal: ['Assegna nuovo piano', 'Piani dei clienti'], supp: ['Assegna nuova integrazione', 'Protocolli dei clienti'] };
  const nW = n => n + (n === 1 ? ' settimana' : ' settimane'), nS = n => n + (n === 1 ? ' seduta' : ' sedute');
  // titolo di un piano copiato: via il nome del cliente di partenza
  const cleanName = (t, who) => { t = mealTitle({ name: t }, who); const w = String(who || '').trim(); if (w.length > 3) { const i = t.toLowerCase().indexOf(w.toLowerCase()); if (i >= 0) { const r = (t.slice(0, i) + t.slice(i + w.length)).replace(/\s*[-–—|·:]\s*(?=[-–—|·:]|$)/g, '').replace(/^\s*[-–—|·:]\s*/, '').replace(/\s+/g, ' ').trim(); if (r) return r; } } return t; };
  const DAY1 = 864e5, dayN = s => Math.round(new Date(s + 'T12:00:00Z') / DAY1);
  // schede → programmi: macrociclo; pezzi Coach Plus con lo stesso nome (l'import li ha divisi); altrimenti stessa data e durata
  function wkPrograms(W, nmOf) {
    const hid = w => !!w.archived && /^(draft|ok)$/.test(w.st || ''), M = new Map();
    W.forEach(w => { const p = String(w.name || '').split(' · ')[0], cp = w.src === 'coachplus' && String(w.name || '').includes(' · ') && w.start_date;
      const k = [w.client_id, hid(w), w.macro && w.macro.id ? 'm' + w.macro.id : cp ? 'c' + p : 's' + (w.start_date || '') + '/' + (w.weeks || 1) + (hid(w) ? '/' + (w.prog || '') : '')].join('|'); if (!M.has(k)) M.set(k, []); M.get(k).push(w); });
    const G = []; M.forEach((L, k) => { if (k.split('|')[2][0] !== 'c') return G.push(L); // stesso nome riassegnato mesi dopo: è un altro programma
      L.sort((a, b) => a.start_date.localeCompare(b.start_date)); let g = null, end = 0; L.forEach(w => { const s = dayN(w.start_date); if (!g || s > end + 14) { g = []; G.push(g); end = 0; } g.push(w); end = Math.max(end, s + (w.weeks || 1) * 7); }); });
    return G.map(L => { const who = nmOf(L[0].client_id), S = L.map(w => w.start_date).filter(Boolean).sort(), s0 = S[0] || null, off = w => s0 && w.start_date ? dayN(w.start_date) - dayN(s0) : 0;
      const raw = (L.find(w => w.macro && w.macro.name) || { macro: {} }).macro.name; const full = L.map(w => Object.assign({ cycle: { prog: w.prog, meso: w.meso } }, w));
      return { t: 'wk', cid: L[0].client_id, who, name: L.map(w => w.prog).find(Boolean) || raw || (window.PNAME ? PNAME.wk(full) : String(L[0].name || 'Programma')), ids: L.map(w => w.id), start: s0, draft: hid(L[0]), st: L[0].st, live: L.some(w => !w.archived),
        weeks: Math.max(...L.map(w => Math.ceil(off(w) / 7) + (w.weeks || 1))), n: new Set(L.map(w => w.name)).size, at: L.reduce((m, w) => (w.created_at > m ? w.created_at : m), ''), txt: [...new Set(L.map(w => w.name))].join(' ') }; });
  }
  async function wkLight(cid) {
    const { sb, me } = dc(), out = [];
    for (let f = 0; f < 20000; f += 1000) { let r = sb.from('workouts').select('id,client_id,name,weeks,start_date,archived,created_at,src,macro:cycle->macro,meso:cycle->meso,prog:cycle->>prog,st:cycle->>st').eq('pro_id', me.id); if (cid) r = r.eq('client_id', cid);
      r = await r.order('id').range(f, f + 999); if (r.error) throw r.error; out.push(...(r.data || [])); if ((r.data || []).length < 1000) break; }
    return out.map(w => w.cycle && !('st' in w) ? Object.assign({ macro: w.cycle.macro, meso: w.cycle.meso, prog: w.cycle.prog, st: w.cycle.st }, w) : w);
  }
  const wkDrafts = async cid => wkPrograms(await wkLight(cid), () => '').filter(p => p.draft);
  async function assignRows(kind, cid) { // tre fonti, caricate leggere: il contenuto si legge solo quando lo apri
    const { sb, me } = dc(), wk = kind === 'wk', meal = kind === 'meal', P = 'kcal,p,c,f,mode,nweeks,start,off,deleted'.split(',').map(k => `${k}:plan->${k}`).join(',');
    const need = async q => { const r = await q; if (r.error) throw r.error; return r.data || []; };
    const [C, T, X, D] = await Promise.all([clients(),
      wk ? need(sb.from('workout_templates').select('*').eq('pro_id', me.id).order('folder').order('name')) : need(sb.from('nutrition_templates').select(meal ? 'id,name,folder,kcal:data->kcal,p:data->p,c:data->c,f:data->f,mode:data->mode,nweeks:data->nweeks' : '*').eq('pro_id', me.id).eq('kind', meal ? 'plan' : 'supp').order('folder').order('name')),
      wk ? wkLight() : need(sb.from(meal ? 'meal_plans' : 'supp_plans').select(meal ? 'client_id,updated_at,name:plan->>name,' + P : 'client_id,updated_at,plan').eq('pro_id', me.id)),
      wk || !window.PSTATE ? [] : PSTATE.drafts(true)]);
    const nmOf = id => (C.find(c => c.id === id) || {}).name || 'Cliente', R0 = [];
    const mSub = x => [mealMac(x), x.nweeks > 1 ? nW(+x.nweeks) : ''].filter(Boolean).join(' · '), sSub = p => (p && p.items || []).map(i => i.name).filter(Boolean).join(', ');
    const flat = x => meal && x.kcal === undefined && (x.plan || x.data) ? Object.assign({}, x.plan || x.data, x, { name: x.name || (x.plan || {}).name }) : x;
    T.forEach(t0 => { const t = flat(t0), d = t.data || {}; if (wk && (d.cyc || d.warm)) return;
      const prog = t.kind === 'program', ws = d.workouts || [];
      R0.push({ g: 'tpl', name: t.name, tag: t.folder || '', sub: wk ? (prog ? `Programma · ${nS(ws.length)} · ${nW(+d.weeks || 1)}` : `Seduta singola · ${(d.items || []).length === 1 ? '1 esercizio' : (d.items || []).length + ' esercizi'}`) : meal ? mSub(t) : sSub(d), txt: [t.folder, t.level, ws.map(w => w.name).join(' '), wk || meal ? '' : sSub(d)].join(' '), id: t.id, t: t0 }); });
    if (wk) wkPrograms(X, nmOf).sort((a, b) => (b.at || '').localeCompare(a.at || '')).forEach(p => { const mine = p.cid === cid;
      R0.push({ g: mine && p.draft ? 'draft' : 'cli', name: p.name, tag: mine && p.draft ? (p.st === 'ok' ? 'Approvato, da inviare' : 'Bozza') : p.who + (p.live ? '' : p.draft ? ' · bozza' : ' · archivio'), sub: `${nS(p.n)} · ${nW(p.weeks)}${p.start ? ' · dal ' + fmtD(dN(p.start)) : ''}`, txt: p.txt, p }); });
    else {
      D.filter(d => d.kind === kind && d.client_id === cid && !d.sent_at).forEach(d => R0.push({ g: 'draft', name: d.name || (meal ? 'Piano alimentare' : 'Integrazione'), tag: d.status === 'ok' ? 'Approvato, da inviare' : 'Bozza', sub: meal ? mSub(d.plan || {}) : sSub(d.plan), txt: '', d }));
      X.map(flat).filter(x => x.client_id !== cid && !x.deleted && !(x.plan && x.plan.deleted)).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).forEach(x => { const who = nmOf(x.client_id), nm = x.name || (x.plan && x.plan.name);
        R0.push({ g: 'cli', name: nm ? mealTitle({ name: nm }, who) : meal ? 'Piano senza titolo' : 'Integrazione', tag: who, sub: meal ? mSub(x) : sSub(x.plan), txt: meal ? '' : sSub(x.plan), x }); });
    }
    return R0.map((r, i) => Object.assign(r, { i }));
  }
  async function assignTo(kind, cid, name, tab0) {
    const { sb, me } = dc(); if (!sb || !me || !cid || !AK[kind]) return; const wk = kind === 'wk', meal = kind === 'meal', nm1 = String(name || 'il cliente').trim().split(' ')[0];
    const o = overlay(`<div class="plHd"><h2>${AK[kind][0]} · ${esc(name || 'cliente')}</h2><button class="plX" data-plx aria-label="Chiudi">×</button></div><div id="plAS"><p class="note">Carico l'elenco…</p></div>`, 'plASb');
    o.setAttribute('data-nosearch', ''); const B = o.querySelector('#plAS'); let L = [], tab = tab0 || 'all', q = '', max = 60;
    const GR = () => [['draft', 'Bozze di ' + nm1], ['tpl', 'I tuoi modelli'], ['cli', AK[kind][1]]];
    const load = async () => { B.innerHTML = '<p class="note">Carico l\'elenco…</p>'; try { L = await assignRows(kind, cid); } catch (e) { if (o.isConnected) { B.innerHTML = `<p class="note">Elenco non caricato: ${esc(e.message || e)}</p><button type="button" class="btn" data-as="retry">Riprova</button>`; } return; }
      if (!o.isConnected) return; const n = g => L.filter(r => r.g === g).length; if (tab !== 'all' && !n(tab)) tab = 'all';
      B.innerHTML = `<input id="asQ" type="search" placeholder="Cerca per nome, cartella o cliente" aria-label="Cerca nell'elenco" autocomplete="off" enterkeyhint="search"><div class="plDy" role="group" aria-label="Mostra">${[['all', 'Tutti', L.length]].concat(GR().map(([g, t]) => [g, t, n(g)])).filter(x => x[2] || x[0] === 'all').map(([g, t, c]) => `<button type="button" data-as="tab:${g}">${esc(t)} (${c})</button>`).join('')}</div><div id="asL"></div>`;
      B.querySelector('#asQ').oninput = e => { q = e.target.value; max = 60; list(); }; list(); };
    function list() {
      B.querySelectorAll('[data-as^="tab:"]').forEach(b => { const on = b.dataset.as === 'tab:' + tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      let V = tab === 'all' ? L : L.filter(r => r.g === tab); const tx = r => [r.name, r.tag, r.sub, r.txt].join(' ');
      if (q.trim()) V = window.PCAT ? PCAT.smartFind(V, q, tx) : V.filter(r => tx(r).toLowerCase().includes(q.trim().toLowerCase()));
      let left = max; const h = GR().map(([g, t]) => { const G = V.filter(r => r.g === g), S = G.slice(0, left); left -= S.length; return S.length ? `<h3>${esc(t)}</h3>` + S.map(r => `<button type="button" class="plC" data-as="row:${r.i}"><span class="g"><b>${esc(r.name)}</b>${r.tag ? `<span class="plTag ${r.g === 'draft' ? 'fut' : ''}">${esc(r.tag)}</span>` : ''}<small>${esc(r.sub)}</small></span><span class="ar" aria-hidden="true">›</span></button>`).join('') : ''; }).join('');
      B.querySelector('#asL').innerHTML = (h || `<p class="note">${q.trim() ? 'Nessun risultato per «' + esc(q.trim()) + '».' : 'Ancora niente da assegnare: salva un modello o un piano e lo trovi qui.'}</p>`) + (V.length > max ? `<button type="button" class="btn ghost" data-as="more">Mostra altri (${V.length - max})</button>` : '');
    }
    // contenuto completo della riga → { title, body, tpl } (tpl nel formato dei modelli)
    async function full(r) {
      if (wk && r.p) { const x = await sb.from('workouts').select('id,client_id,name,note,items,weeks,start_date,pos,cycle').in('id', r.p.ids); if (x.error) throw x.error;
        const W = (x.data || []).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || String(a.start_date).localeCompare(String(b.start_date)) || a.id - b.id); if (W.length !== r.p.ids.length) throw new Error('alcune sedute non si leggono, riprova');
        const s0 = W.map(w => w.start_date).filter(Boolean).sort()[0], own = r.p.cid === cid, title = own ? r.name : cleanName(r.name, r.p.who), mid = 'mc' + Date.now().toString(36);
        const ws = W.map(w => { const c = Object.assign({}, w.cycle || {}); ['st', 'stAt', 'sentAt', 'archAt', 'by'].forEach(k => delete c[k]); if (c.macro) c.macro = Object.assign({}, c.macro, { id: mid }); c.prog = title;
          return { name: window.PNAME ? PNAME.sess(w, W) : w.name, items: w.items || [], note: w.note || '', weeks: w.weeks || 1, off: s0 && w.start_date ? dayN(w.start_date) - dayN(s0) : 0, cycle: c }; });
        return { title, W: ws, tpl: { kind: 'program', copy: true, name: title, data: { weeks: r.p.weeks, workouts: ws } } }; }
      if (wk) { const d = r.t.data || {}; return { title: r.t.name, note: d.note, W: r.t.kind === 'program' ? (d.workouts || []).map(w => Object.assign({ weeks: d.weeks }, w)) : [{ name: r.t.name, items: d.items || [], weeks: 1 }], tpl: r.t }; }
      if (r.d) return { title: r.name, P: r.d.plan };
      if (r.t) { const x = meal ? await sb.from('nutrition_templates').select('*').eq('id', r.t.id).maybeSingle() : { data: r.t }; if (x.error || !x.data) throw x.error || new Error('modello non trovato'); return { title: x.data.name, P: x.data.data || {}, tpl: x.data }; }
      const x = await sb.from(meal ? 'meal_plans' : 'supp_plans').select('plan').eq('client_id', r.x.client_id).maybeSingle(); if (x.error || !x.data) throw x.error || new Error('piano non trovato');
      const P = clone(x.data.plan), title = P.name ? cleanName(P.name, r.tag) : r.name; ['start', 'off', 'offAt', 'combo', 'idem', '_note', 'deleted'].forEach(k => delete P[k]); P.name = title; return { title, P, tpl: { name: title, data: P } };
    }
    async function show(r) {
      const F = await full(r), warn = r.g === 'cli' && !(r.p && r.p.cid === cid) ? `<p class="note">Copia dal cliente ${esc(r.p ? r.p.who : r.tag)}: controlla ${wk ? 'carichi e note' : 'quantità e note'} prima di assegnare. L'originale non cambia.</p>` : '';
      let body; if (wk) { const EX = await loadEx(F.W.flatMap(w => (w.items || []).map(i => i.ex))); body = (F.note ? `<div class="plNt">${esc(F.note)}</div>` : '') + F.W.map(w => `<h3>${esc(w.name || 'Seduta')}</h3>${wkHtml(w, EX)}`).join(''); } else body = meal ? mealHtml(clone(F.P)) : suppHtml(F.P);
      if (!o.isConnected) return; const end = () => o.remove(), safe = f => async () => { try { return await f(); } catch (e) { toast('Non riuscito: ' + (e.message || e)); return false; } };
      if (r.g === 'draft') return view(F.title, '<p class="note">In bozza: il cliente non la vede. Aprila per modificarla e inviarla.</p>' + body, [['Apri, modifica e invia', safe(async () => { end(); if (wk) return window.progOpen(cid, r.p.ids); return (meal ? mealEditor : suppEditor)(cid, name, r.d.plan, null, { draft: r.d }); })]]);
      const wkGo = draft => WTPL.assign(F.tpl, { draft, chatAsk: true, sendMsg: window.COACHPRO && COACHPRO.sendMsg, pickClients: (ti, ok) => ok([cid], false), done: (id, ids) => { end(); if (draft) setTimeout(() => window.progOpen(cid, ids), 0); } });
      const V = view(F.title, warn + body, [['Modifica prima di assegnare', safe(async () => { if (wk) return await wkGo(true);
          const P = Object.assign(clone(F.P), { name: F.P.name || F.title }); ['off', 'offAt', 'combo'].forEach(k => delete P[k]); if (!P.start && window.PROG) P.start = PROG.nextMonday();
          const d = await PSTATE.saveDraft(kind, cid, P, { by: 'coach' }); end(); toast('In bozza: il piano attuale di ' + nm1 + ' non cambia finché non invii'); (meal ? mealEditor : suppEditor)(cid, name, d.plan, null, { draft: d }); })],
        ['Assegna così', safe(async () => { if (wk) return await wkGo(false); const k = await assign(F.tpl, meal, cid, null, true); if (!k) return false; end(); })]]);
      if (wk) V.querySelector('#plVQ').placeholder = 'Cerca un esercizio'; return V;
    }
    o.addEventListener('click', async e => { const b = e.target.closest('[data-as]'); if (!b) return; const [a, x] = b.dataset.as.split(':');
      if (a === 'retry') return load(); if (a === 'tab') { tab = x; max = 60; return list(); } if (a === 'more') { max += 100; return list(); }
      if (a === 'row') { b.disabled = true; try { await show(L[+x]); } catch (er) { toast('Non riesco ad aprirlo: ' + (er.message || er)); } b.disabled = false; } });
    await load();
  }

  /* ---------- vista del cliente: giornata, opzione del pasto, variante dell'alimento ---------- */
  // la scelta del cliente resta sul suo dispositivo (localStorage plSel:<utente>), il piano del coach non cambia
  const DAYN = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'];
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const selK = () => 'plSel:' + ((dc().me || {}).id || '');
  const getSel = () => { try { return JSON.parse(localStorage.getItem(selK())) || {}; } catch (e) { return {}; } };
  const putSel = v => { try { localStorage.setItem(selK(), JSON.stringify(v)); } catch (e) {} };
  const today = () => { const z = new Date(); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); }; // giorno del telefono, come nel Diario (prima UTC: tra mezzanotte e l'una valevano i grammi di ieri)
  function dayIdx(P) {
    const D = P && P.days; if (!Array.isArray(D) || D.length < 2) return -1; const v = getSel();
    if (v.dDate === today() && D[v.d]) return v.d;
    const w = DAYN[new Date().getDay()], k = D.findIndex(d => norm(d.n).includes(w)); if (k >= 0) return k;
    return D[v.d] ? v.d : 0;
  }
  // pasti senza kcal (dati importati) ricavati dagli alimenti, su copie: il piano salvato non cambia
  const normM = L => (L || []).map(m => { if (m && (m.kcal == null || m.kcal === '' || !isFinite(+m.kcal)) && allVal(m)) { const t = fTot(foodsOf(m)); return Object.assign({}, m, { kcal: R(t.kcal), p: R(t.p), c: R(t.c), f: R(t.f), fk: R(t.kcal) }); } return m; });
  function dayOf(P) { const Q = dayOf0(P); return Q && Array.isArray(Q.meals) ? Object.assign({}, Q, { meals: normM(Q.meals) }) : Q; }
  // giornata j del piano (null = piano a giornata unica), senza guardare la scelta fatta sul dispositivo: serve alla tabella (plantab.js)
  function dayAt(P, j) { const Q = j == null ? P : dayOf0(P, j); return Object.assign({}, Q, { meals: normM(Q.meals) }); }
  function dayOf0(P, k0) {
    const k = k0 != null ? k0 : dayIdx(P); if (k < 0) return P; const d = P.days[k], d0 = P.days[0];
    const t = q => d[q] != null && d[q] !== '' ? +d[q] : (d.meals || []).reduce((a, m) => a + (+m[q] || 0), 0);
    const p = R(t('p')), c = R(t('c')), f = R(t('f')), rt = (q, v) => (+d0[q] ? v / +d0[q] : 1);
    return Object.assign({}, P, { meals: d.meals || [], p, c, f, kcal: R(d.kcal || p * 4 + c * 4 + f * 9), _day: k,
      weeks: Array.isArray(P.weeks) ? P.weeks.map(w => { const wp = R(w.p * rt('p', p)), wc = R(w.c * rt('c', c)), wf = R(w.f * rt('f', f)); return Object.assign({}, w, { p: wp, c: wc, f: wf, kcal: wp * 4 + wc * 4 + wf * 9 }); }) : P.weeks });
  }
  // da 3 giornate in su: menù a tendina, i nomi lunghi occupavano mezzo schermo (Mirko 29/12, r361)
  function dayBar(P) {
    const k = dayIdx(P), D = (P && P.days) || [], nm = (d, j) => esc(d.n || 'Giornata ' + (j + 1));
    const h = k < 0 ? '' : D.length > 2 ? `<label class="pvSel">Giornata di oggi<select data-pvdsel aria-label="Giornata di oggi">${D.map((d, j) => `<option value="${j}"${j === k ? ' selected' : ''}>${nm(d, j)}</option>`).join('')}</select></label>`
      : `<div class="pvD" role="group" aria-label="Giornata">${D.map((d, j) => `<button type="button" data-pvd="${j}" class="${j === k ? 'on' : ''}">${nm(d, j)}</button>`).join('')}</div>`;
    return h + (coachNotes(P).length ? coachBtn('data-pvco') : '');
  }
  /* «Il coach consiglia»: nota generale del piano, nota della giornata scelta e note dei suoi pasti in una finestrella (Mirko 29/12, r361) */
  const coachBtn = a => `<button type="button" class="pvCo" ${a} data-noelcolor><span aria-hidden="true">💬</span>Il coach consiglia</button>`;
  const plain = t => { const x = document.createElement('textarea'); x.innerHTML = String(t || '').replace(/</g, '&lt;'); return x.value.trim(); }; // note importate con &#039;
  function coachNotes(P) {
    if (!P) return []; const k = dayIdx(P), D = P.days || [], d = k >= 0 ? D[k] : D.length === 1 ? D[0] : null, out = [], seen = new Set();
    const add = (t, n, meal) => { n = plain(n); if (n && !seen.has(n)) { seen.add(n); out.push({ t, n, meal }); } };
    add('Per tutto il piano', P.note); if (d) add(D.length > 1 ? d.n || 'Giornata' : 'Per la giornata', d.note);
    const E = window.NUTRI && NUTRI.meals ? NUTRI.meals() || [] : []; E.forEach((m, i) => add(m.n || 'Pasto', cliNote(m, i), 1));
    return out;
  }
  function coachWin() {
    const S = JSON.parse(JSON.stringify(coachNotes(window.__planRaw && window.__planRaw()) || [])); if (!S.length || !window.MEALTRACK) return;
    MEALTRACK.win('Il coach consiglia', S.map(x => x.meal ? `<details class="pvCd"${S.length === 1 ? ' open' : ''}><summary data-noic>${esc(x.t)}</summary><p>${esc(x.n)}</p></details>` : `<div class="d"><b>${esc(x.t)}</b><p style="margin-top:4px">${esc(x.n)}</p></div>`).join(''));
  }
  document.addEventListener('change', e => { const s = e.target; if (!s.dataset || (s.dataset.pvdsel == null && s.dataset.pvosel == null)) return; const v = getSel();
    if (s.dataset.pvdsel != null) { v.d = +s.value; v.dDate = today(); } else (v.o = v.o || {})[s.dataset.pvosel] = +s.value;
    putSel(v); if (window.__planView) window.__planView(); if (s.dataset.pvosel != null) dispatchEvent(new CustomEvent('dc-plsel', { detail: { key: s.dataset.pvosel + ':' + s.value } })); });
  document.addEventListener('click', e => { if (e.target.closest('[data-pvco]')) coachWin(); });
  const pvOpen = new Set();
  document.addEventListener('keydown', e => { const x = e.target.closest && e.target.closest('[data-pvgi]'); if (x && e.key === 'Enter') { e.preventDefault(); const b = document.querySelector(`[data-pvgs="${x.dataset.pvgi}"]`); if (b) b.click(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pvOpen.size) { pvOpen.clear(); if (window.__planView) window.__planView(); } });
  /* grammi davvero mangiati (segnalazione #11): il cliente tocca la quantità e scrive i suoi grammi.
     Valgono solo per oggi (salvati nella scelta del dispositivo, come le varianti) e finiscono nel Diario con la spunta.
     Sotto il pasto un suggerimento facoltativo: kcal in meno o in più da compensare nel pasto dopo. Il piano del coach non cambia. */
  const pvGOpen = new Set();
  const gOf = (v, key) => { const G = v.g && v.g.d === today() ? v.g.k || {} : {}; return G[key]; };
  const gUnit = y => /^ml$/i.test(y.u || '') ? 'ml' : 'g';
  /* r144 (#11, Mirko): alimenti con misura casalinga dal piano (es. "4 Uova Medie", campo hm) si scrivono in unità,
     non in grammi (i grammi si calcolano dal piano: 220 g / 4 = 55 g a uovo). "Non l'ho mangiato" toglie l'alimento
     per oggi (0 g, riga barrata) e si rimette con "Come da piano". */
  function hmOf(y) {
    const m = /^\s*(\d+(?:[.,]\d+)?|\d+\/\d+)\s+(.+?)\s*$/.exec(String(y && y.hm || '')); if (!m || !(+y.g > 0)) return null;
    const n = m[1].includes('/') ? m[1].split('/')[0] / m[1].split('/')[1] : parseFloat(m[1].replace(',', '.'));
    return n > 0 ? { n, lab: m[2], per: +y.g / n } : null;
  }
  const uOf = (v, key) => { const U = v.g && v.g.d === today() ? v.g.u || {} : {}; return U[key]; };
  function gq(y, r, key) {
    const q = qty(y, r); if (isU(y)) return `<small>${q}</small>`;
    const v = getSel(), e = gOf(v, key), hu = hmOf(y), pq = hu ? `${fmtN(hu.n * (r || 1))} ${esc(hu.lab)} · ${q}` : q;
    if (e === 0) return `<button type="button" class="pvG on" data-pvg="${key}" title="Rimetti o cambia la quantità"><s>${pq}</s> non mangiato ✎</button><button type="button" class="pvN" data-pvgr="${key}" title="L'ho mangiato: rimetti la quantità del piano">↩ Rimetti</button>`;
    const u = uOf(v, key);
    return e != null ? `<button type="button" class="pvG on" data-pvg="${key}" title="Cambia la quantità"><s>${pq}</s> ${u != null && hu ? fmtN(u) + ' ' + esc(hu.lab) + ' · ' : ''}${e} ${gUnit(y)} ✎</button>` : `<button type="button" class="pvG" data-pvg="${key}" title="Hai mangiato una quantità diversa o non l'hai mangiato? Tocca">${pq} ✎</button><button type="button" class="pvN" data-pvg0="${key}" title="Segna che oggi non hai mangiato questo alimento">✕ Non mangiato</button>`;
  }
  function gEd(y, r, key) {
    if (!pvGOpen.has(key) || isU(y)) return ''; const v = getSel(), e = gOf(v, key), pl = Math.round((+y.g || 0) * (r || 1)), hu = hmOf(y);
    const back = e != null ? `<button type="button" data-pvgr="${key}">Come da piano (${hu ? fmtN(hu.n * (r || 1)) + ' ' + esc(hu.lab) : pl + ' ' + gUnit(y)})</button>` : '';
    const none = e === 0 ? '' : `<button type="button" data-pvg0="${key}">Non l'ho mangiato</button>`;
    const beforeV = hasVal(y) ? fVal(Object.assign({}, y, { g: pl })) : null;
    const afterV = hasVal(y) && e != null ? fVal(Object.assign({}, y, { g: e })) : beforeV;
    const baHtml = beforeV ? `<div class="note" style="width:100%;margin-top:4px;font-size:12.5px"><b>Prima (piano):</b> ${R(beforeV.kcal)} kcal · P ${R(beforeV.p)} C ${R(beforeV.c)} G ${R(beforeV.f)}${e != null && afterV ? ` → <b>Dopo (${e} ${gUnit(y)}):</b> ${R(afterV.kcal)} kcal · P ${R(afterV.p)} C ${R(afterV.c)} G ${R(afterV.f)}` : ''} · <i>il piano del coach non cambia</i></div>` : '';
    if (hu) { const u = uOf(v, key), cur = e != null && e > 0 ? (u != null ? u : Math.round(e / hu.per * 2) / 2) : hu.n * (r || 1);
      return `<div class="pvGE"><label>Quante (${esc(hu.lab)}) hai mangiato? <input type="number" inputmode="decimal" min="0" max="50" step="0.5" value="${String(cur).replace(',', '.')}" data-pvgi="${key}" data-pvgm="u"></label><button type="button" class="ok" data-pvgs="${key}">Salva</button>${none}${back}<button type="button" data-pvgx="${key}">Annulla</button><span class="pvGPv" data-pvgpv="${key}"></span>${baHtml}</div>`; }
    return `<div class="pvGE"><label>Quanti ${gUnit(y) === 'ml' ? 'ml' : 'grammi'} hai mangiato? <input type="number" inputmode="decimal" min="0" max="5000" step="5" value="${e != null && e > 0 ? e : pl}" data-pvgi="${key}"></label><button type="button" class="ok" data-pvgs="${key}">Salva</button>${none}${back}<button type="button" data-pvgx="${key}">Annulla</button><span class="pvGPv" data-pvgpv="${key}"></span>${baHtml}</div>`;
  }
  function gHint(F, v, dk, oi, r) {
    let d = 0; F.forEach((x, j) => { const key = dk + ':' + oi + ':' + j, ai = x.alts && x.alts.length ? ((v.a || {})[key] || 0) : 0, y = ai && x.alts[ai - 1] ? x.alts[ai - 1] : x;
      const e = gOf(v, key); if (e == null || isU(y) || !hasVal(y)) return; d += fVal(Object.assign({}, y, { g: e })).kcal - fVal(Object.assign({}, y, { g: (+y.g || 0) * (r || 1) })).kcal; });
    d = Math.round(d); if (Math.abs(d) < 30) return '';
    return `<small class="pvGH">${d < 0 ? `Hai mangiato circa ${-d} kcal meno del piano: se vuoi recuperale nel prossimo pasto.` : `Hai mangiato circa ${d} kcal più del piano: se vuoi alleggerisci un po' il prossimo pasto.`}</small>`;
  }

  /* r193 (Mirko, follow-up 16/12): cambio peso alimento -> kcal/macro del pasto subito nell'editor,
     e domanda se ricalcolare i pasti successivi per mantenere kcal e macro della giornata.
     Il ricalcolo scrive solo le quantità di oggi nella scelta del dispositivo (come i grammi cambiati):
     il piano del coach non cambia. */
  let pvAsk = null, pvDone = null;
  const pvFmt = t => `${R(t.kcal)} kcal · ${R1(t.p)} P · ${R1(t.c)} C · ${R1(t.f)} F`;
  function pvMealTot(key, grams) {
    const i = +String(key).split(':')[1], ms = (window.NUTRI && NUTRI.meals && NUTRI.meals()) || [], m = ms[i];
    if (!m) return null;
    const raw0 = localStorage.getItem(selK());
    try { const v = getSel(); if (!v.g || v.g.d !== today()) v.g = { d: today(), k: {} };
      v.g.k = v.g.k || {}; v.g.k[key] = grams; putSel(v); return { m, i, t: cliTot(m, i) }; }
    finally { try { raw0 == null ? localStorage.removeItem(selK()) : localStorage.setItem(selK(), raw0); } catch (e) {} }
  }
  function pvPaint(inp) {
    if (!inp) return; const key = inp.dataset.pvgi, y = foodAt(key); if (!y) return;
    const raw = parseFloat(String(inp.value || '').replace(',', '.'));
    const hu = inp.dataset.pvgm === 'u' ? hmOf(y) : null;
    const grams = hu ? Math.round((isFinite(raw) ? raw : 0) * hu.per) : Math.round(isFinite(raw) ? raw : 0);
    const box = inp.closest('.pvGE'), pv = box && box.querySelector('[data-pvgpv]'); if (!pv) return;
    const r = pvMealTot(key, grams); if (!r) return;
    const fv = hasVal(y) ? fVal(Object.assign({}, y, { g: grams })) : null;
    pv.innerHTML = `${fv ? `Alimento: <b>${pvFmt(fv)}</b> · ` : ''}Pasto con questa quantità: <b>${pvFmt(r.t)}</b>${r.m.kcal ? ` <small>(piano ${pvFmt(r.m)})</small>` : ''}`;
  }
  document.addEventListener('input', e => { const x = e.target.closest && e.target.closest('[data-pvgi]'); if (x) pvPaint(x); });
  function pvDelta(i) {
    const ms = (window.NUTRI && NUTRI.meals && NUTRI.meals()) || [], D = { kcal: 0, p: 0, c: 0, f: 0 };
    for (let j = 0; j <= i && j < ms.length; j++) { const x = exOf(ms[j]), t = x && x.part ? x.part : x && exRep(j, x) ? { kcal: 0, p: 0, c: 0, f: 0 } : cliTot(ms[j], j);
      ['kcal', 'p', 'c', 'f'].forEach(q => D[q] += (+t[q] || 0) + (x ? +x[q] || 0 : 0) - (+ms[j][q] || 0)); }
    return D;
  }
  /* r361 (Mirko 29/12): anche gli alimenti aggiunti a un pasto contano, e si può chiedere di riadattare i pasti successivi.
     Pasto non ancora segnato: è il cliente a dire se l'aggiunta è in più o al posto del pasto (v.g.m, solo per oggi). */
  const exOf = m => { try { return window.MEALTRACK && MEALTRACK.extra ? MEALTRACK.extra(m) : null; } catch (e) { return null; } };
  const dkOf = i => { const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}; return (P._day > 0 ? P._day : 0) + ':' + i; };
  const gDay = v => { if (!v.g || v.g.d !== today()) v.g = { d: today(), k: {} }; v.g.k = v.g.k || {}; v.g.u = v.g.u || {}; return v.g; };
  const exMode = i => { const g = getSel().g; return g && g.d === today() ? (g.m || {})[dkOf(i)] : null; };
  const exRep = (i, x) => !x.marked && x.n > 0 && (exMode(i) ? exMode(i) === 'rep' : x.ai);
  const small = D => Math.abs(D.kcal) < 30 && Math.abs(D.p) < 3 && Math.abs(D.c) < 3 && Math.abs(D.f) < 3;
  const nextOf = (ms, i) => ms.map((m, j) => j).filter(j => j > i && !(exOf(ms[j]) || {}).marked); // i pasti già segnati non si toccano
  function pvTxt(D) { const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, sg = (v, u) => (v > 0 ? '+' : '') + R1(v) + u;
    return [P.show_kcal !== false && sg(D.kcal, ' kcal'), ...(P.show_macros !== false ? [sg(D.p, ' P'), sg(D.c, ' C'), sg(D.f, ' F')] : [])].filter(Boolean).join(' · '); }
  function askExtra(i) { const P = window.NUTRI && NUTRI.plan && NUTRI.plan(); if (!P || P._ro) return; pvMaybeAsk(dkOf(i)); if (window.__planView) window.__planView(); }
  function cliAsk(m, i) {
    const b = (md, t, ok) => `<button type="button" class="${ok ? 'ok' : ''}" data-pvrc="${i}" data-pvm="${md}">${t}</button>`;
    return (pvAsk && pvAsk.i === i ? `<div class="pvAsk"><b>${pvAsk.back ? 'Rimetto le quantità del piano?' : 'Ricalcolo i pasti successivi?'}</b>${esc(pvAsk.txt)}<div class="pvAskB">${pvAsk.two ? b('add', 'Sì, è in più al pasto', 1) + b('rep', 'Sì, è al posto del pasto', 1) : b('', pvAsk.back ? 'Sì, rimetti' : 'Sì, ricalcola', 1)}<button type="button" data-pvrcx="${i}">No, lascia così</button></div></div>` : '')
      + (pvDone && pvDone.i === i ? `<small class="pvDone">${esc(pvDone.txt)}</small>` : '');
  }
  function pvMaybeAsk(key) {
    const i = +String(key).split(':')[1], ms = (window.NUTRI && NUTRI.meals && NUTRI.meals()) || [];
    pvDone = null;
    if (!isFinite(i) || i >= ms.length - 1) { pvAsk = null; return; }
    if (!nextOf(ms, i).length) { pvAsk = null; return; }
    const x = exOf(ms[i]), g = getSel().g || {}, rc = g.d === today() && g.rc;
    if (x && x.n > 0 && !x.marked && !small(x)) { const tx = pvTxt(x);
      pvAsk = { i, two: 1, txt: `Hai aggiunto a questo pasto${tx ? ': ' + tx : ' altri alimenti'}. Se vuoi cambio le quantità dei pasti che ti restano, così la giornata resta vicina al piano. Quello che hai aggiunto è in più o al posto del pasto?` }; return; }
    const D = pvDelta(i), tx = pvTxt(D);
    if (small(D)) { pvAsk = rc ? { i, back: 1, txt: 'Ora sei di nuovo in linea con il piano, ma i pasti successivi hanno ancora le quantità ricalcolate prima.' } : null; return; }
    pvAsk = { i, txt: `${tx ? `Finora sei a ${tx} rispetto al piano` : 'Finora la giornata è diversa dal piano'}. Vuoi che ricalcoli le quantità dei pasti successivi per mantenere kcal e macro della giornata?` };
  }
  function pvRecalc(i, md) {
    const ms = (window.NUTRI && NUTRI.meals && NUTRI.meals()) || [], v = getSel(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, back = !!(pvAsk && pvAsk.back);
    gDay(v); if (md) { (v.g.m = v.g.m || {})[dkOf(i)] = md; putSel(v); }
    const D = pvDelta(i), sub = nextOf(ms, i); if (back) delete v.g.rc; else v.g.rc = 1; let cut = false;
    // mai sotto la metà né sopra una volta e mezza il pasto del piano: un extra grosso non deve svuotare la cena
    const lim = (pl, d) => { const t = pl - d, lo = pl * .5, hi = pl * 1.5; if (t < lo - 1 || t > hi + 1) cut = true; return Math.max(lo, Math.min(hi, t)); };
    const subK = sub.reduce((a, j) => a + (+ms[j].kcal || 0), 0);
    let changed = 0;
    sub.forEach(j => {
      const m = ms[j], dk = (P._day > 0 ? P._day : 0) + ':' + j;
      const oi = (m.opts || []).length ? ((v.o || {})[dk] || 0) : 0, base = oi && m.opts[oi - 1] ? m.opts[oi - 1] : m;
      const r = m.fk && m.kcal && Math.abs(m.kcal / m.fk - 1) > .02 ? m.kcal / m.fk : 1;
      const share = subK > 0 ? (+m.kcal || 0) / subK : 1 / sub.length;
      if (back) { const pre = dk + ':' + oi + ':'; Object.keys(v.g.k).forEach(q => { if (q.startsWith(pre)) { delete v.g.k[q]; delete v.g.u[q]; changed++; } }); return; }
      const tgt = { kcal: lim(+m.kcal || 0, D.kcal * share), p: lim(+m.p || 0, D.p * share), c: lim(+m.c || 0, D.c * share), f: lim(+m.f || 0, D.f * share) };
      const items = foodsOf(base).map((x, q) => { const key = dk + ':' + oi + ':' + q;
        const ai = x.alts && x.alts.length ? ((v.a || {})[key] || 0) : 0, y = ai && x.alts[ai - 1] ? x.alts[ai - 1] : x;
        return { x, y, key }; }).filter(z => hasVal(z.y));
      const unit = items.filter(z => isU(z.y)).reduce((a, z) => { const w = fVal(Object.assign({}, z.y, { q: (+z.y.q || 0) * r }));
        a.kcal += w.kcal; a.p += w.p; a.c += w.c; a.f += w.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
      const gram = items.filter(z => !isU(z.y));
      if (!gram.length) return;
      const foods = gram.map(z => Object.assign({}, z.y, { g: gOf(v, z.key) != null ? gOf(v, z.key) : (+z.y.g || 0) * r }));
      const t2 = { p: Math.max(0, tgt.p - unit.p), c: Math.max(0, tgt.c - unit.c), f: Math.max(0, tgt.f - unit.f) };
      let qtys = null;
      if (window.MEALMACRO && MEALMACRO.adapt) { const a = MEALMACRO.adapt(foods, t2); if (a && a.ok) qtys = a.qtys; }
      if (!qtys) { const cur = foods.reduce((a, y) => a + fVal(y).kcal, 0), k = cur > 0 ? Math.max(0, tgt.kcal - unit.kcal) / cur : 1;
        qtys = foods.map(y => Math.max(0, Math.round((+y.g || 0) * k))); }
      gram.forEach((z, q) => { const n = Math.round(qtys[q]), planG = Math.round((+z.y.g || 0) * r);
        if (Math.abs(n - planG) <= 2) { delete v.g.k[z.key]; delete v.g.u[z.key]; }
        else { v.g.k[z.key] = n; delete v.g.u[z.key]; changed++; } });
    });
    putSel(v); pvAsk = null;
    const D2 = pvTxt(pvDelta(ms.length - 1));
    pvDone = { i, txt: back ? 'Quantità del piano rimesse nei pasti successivi.' : changed ? `Pasti successivi ricalcolati per oggi (${changed} quantità cambiate, le vedi nei prossimi pasti).${D2 ? ` Giornata ora: ${D2} rispetto al piano.` : ''}${cut ? ' Non scendo sotto la metà di un pasto e non vado oltre una volta e mezza.' : ''} Il piano del coach non è cambiato.`
      : 'Nessuna quantità da cambiare nei pasti successivi: restano come da piano.' };
    if (window.__planView) window.__planView();
    sub.forEach(j => dispatchEvent(new CustomEvent('dc-plsel', { detail: { key: (P._day > 0 ? P._day : 0) + ':' + j + ':0:0' } })));
    toast('Pasti successivi ricalcolati per mantenere la giornata');
  }
  // nota del pasto o dell'opzione scelta: nel pasto sta chiusa dietro «Indicazioni del coach» (mealtrack.js)
  function cliNote(m, i) { const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, oi = (m.opts || []).length ? ((getSel().o || {})[(P._day > 0 ? P._day : 0) + ':' + i] || 0) : 0, o = oi && m.opts[oi - 1]; return [o && o.note, m.note].filter(Boolean).join('\n\n'); }
  function cliMeal(m, i, nt) { // nt: comandi e indicazioni li mette chi chiama (look.js)
    const v = getSel(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, dk = (P._day > 0 ? P._day : 0) + ':' + i;
    const oi = (m.opts || []).length ? ((v.o || {})[dk] || 0) : 0, base = oi && m.opts[oi - 1] ? m.opts[oi - 1] : m;
    const r = m.fk && m.kcal && Math.abs(m.kcal / m.fk - 1) > .02 ? m.kcal / m.fk : 1, F = foodsOf(base);
    const tabs = ((m.opts || []).length > 3 ? `<label class="pvSel">Scegli tra ${m.opts.length + 1} opzioni<select data-pvosel="${dk}" aria-label="Opzione del pasto">${[m, ...m.opts].map((o, k) => `<option value="${k}"${k === oi ? ' selected' : ''}>${k ? esc(o.n || 'Opzione ' + (k < 26 ? String.fromCharCode(65 + k) : k + 1)) : 'Opzione A'}</option>`).join('')}</select></label>` : (m.opts || []).length ? `<div class="pvOp">${[m, ...m.opts].map((o, k) => `<button type="button" data-pvo="${dk}:${k}" class="${k === oi ? 'on' : ''}">${k ? esc(o.n || 'Opzione ' + 'ABCDEFGH'[k]) : 'Opzione A'}</button>`).join('')}</div>` : '') + (nt && F.length && cliNote(m, i) ? coachBtn(`data-mtkn="${i}"`) : '');
    if (!F.length) return tabs + (oi && base.note ? `<div>${esc(base.note)}</div>` : '') + (nt ? '' : track(m, i));
    const rows = F.map((x, j) => { const key = dk + ':' + oi + ':' + j, ai = x.alts && x.alts.length ? ((v.a || {})[key] || 0) : 0, y = ai && x.alts[ai - 1] ? x.alts[ai - 1] : x;
      const ico = z => z.img ? `<img src="${esc(z.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="ic">${foodIco(z)}</span>`;
      return `<div>${ico(y)}<span><b>${esc(y.name || y.n)}</b>${y.brand ? ' · ' + esc(y.brand) : ''} ${gq(y, r, key)}${(x.alts || []).length ? `<button type="button" class="pvA" data-pva="${key}">⇄ ${x.alts.length + 1} scelte</button>` : ''}</span></div>${gEd(y, r, key)}${pvOpen.has(key) ? `<div class="pvL">${[x, ...x.alts].map((z, k) => `<button type="button" data-pvc="${key}:${k}" class="${k === ai ? 'on' : ''}">${ico(z)}<span><b>${esc(z.name || z.n)}</b>${z.brand ? ' · ' + esc(z.brand) : ''} · ${qty(z, r)}</span></button>`).join('')}<button type="button" class="pvX" data-pvx="${key}" aria-label="Chiudi le scelte">× Chiudi</button></div>` : ''}`; }).join('');
    return tabs + `<div class="mfL">${rows}${r !== 1 ? '<small>Quantità adattate alla settimana in corso</small>' : ''}${gHint(F, v, dk, oi, r)}${nt ? '' : cliAsk(m, i)}</div>` + (nt ? '' : (oi && base.note ? `<div>${esc(base.note)}</div>` : '') + track(m, i));
  }
  // scelta registrabile (mealtrack.js): spunta, storico delle scelte, "ho mangiato altro"
  const track = (m, i) => { try { return window.MEALTRACK ? MEALTRACK.html(m, i) : ''; } catch (e) { return ''; } };
  // alimento mostrato per la chiave giorno:pasto:opzione:riga (con la variante scelta)
  function foodAt(key) {
    const [, i, oi, j] = String(key).split(':').map(Number), ms = (window.NUTRI && NUTRI.meals && NUTRI.meals()) || [], m = ms[i]; if (!m) return null;
    const base = oi && m.opts && m.opts[oi - 1] ? m.opts[oi - 1] : m, x = foodsOf(base)[j]; if (!x) return null;
    const ai = x.alts && x.alts.length ? ((getSel().a || {})[key] || 0) : 0; return ai && x.alts[ai - 1] ? x.alts[ai - 1] : x;
  }
  /* r334 (Mirko 26/12, app e Chrome sullo stesso telefono): opzione, varianti e grammi di un pasto già segnato oggi si riprendono dal Diario,
     così si vedono su ogni dispositivo e cambiarne uno altrove non riscrive il pasto con le scelte del piano.
     Una riga si riprende una volta per ogni sua versione (v.rs); touched = chiavi toccate qui e non ancora salvate: vince la scelta appena fatta. */
  const selSig = x => { const d = x.data || {}; return JSON.stringify([d.di || 0, d.mi, d.opt || 0, (d.foods || []).map(f => [f.name, f.eaten || ''])]); };
  function selSeen(x) { const v = getSel(); (v.rs = v.rs || {})[x.id] = selSig(x); putSel(v); }
  function selRestore(rows, touched) {
    const P = window.NUTRI && NUTRI.plan && NUTRI.plan(); if (!P || P._ro || !rows.length) return false;
    const v = getSel(), old = v.rs || {}, rs = {}, T = touched || new Set(); let ch = false;
    rows.forEach(x => {
      const d = x.data || {}, sig = selSig(x); rs[x.id] = sig; if (old[x.id] === sig || !Array.isArray(d.foods) || d.mi == null) return;
      const di = d.di || 0, dk = di + ':' + d.mi, m = ((P.days && P.days[di] ? P.days[di].meals : P.meals) || [])[d.mi];
      if (!m || (m.n || '') !== (x.meal || '') || [...T].some(k => k.startsWith(dk + ':') && k.split(':').length === 3)) return;
      const oi = d.opt || 0, base = oi ? (m.opts || [])[oi - 1] : m, F = base ? foodsOf(base) : [], alts = d.alts || {};
      const pick = (f, j) => alts[j] ? (f.alts || [])[alts[j] - 1] : f;
      if (!F.length || F.length !== d.foods.length || !F.every((f, j) => { const y = pick(f, j); return y && String(y.name || y.n || '') === d.foods[j].name; })) return; // il coach ha cambiato il piano: non si indovina
      if ((m.opts || []).length) (v.o = v.o || {})[dk] = oi;
      if (!v.g || v.g.d !== today()) v.g = { d: today(), k: {} }; v.g.k = v.g.k || {}; v.g.u = v.g.u || {}; v.a = v.a || {};
      F.forEach((f, j) => {
        const key = dk + ':' + oi + ':' + j; if (T.has(key)) return; const e = d.foods[j].eaten;
        if (alts[j]) v.a[key] = alts[j]; else delete v.a[key];
        delete v.g.k[key]; delete v.g.u[key]; if (!e) return;
        if (d.foods[j].skip) { v.g.k[key] = 0; return; }
        const g = /(\d+) (?:g|ml)\)?$/.exec(e), u = /^(\d+(?:[.,]\d+)?) .*\(/.exec(e); if (g) { v.g.k[key] = +g[1]; if (u) v.g.u[key] = parseFloat(u[1].replace(',', '.')); }
      });
      if (P.days && P.days[di] && v.dDate !== today()) { v.d = di; v.dDate = today(); }
      ch = true;
    });
    if (ch || JSON.stringify(old) !== JSON.stringify(rs)) { v.rs = rs; putSel(v); }
    return ch;
  }
  // cosa ha scelto il cliente per il pasto i: opzione e alimenti (con le varianti al posto degli originali)
  function cliChoice(m, i) {
    const v = getSel(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, dk = (P._day > 0 ? P._day : 0) + ':' + i;
    const oi = (m.opts || []).length ? ((v.o || {})[dk] || 0) : 0, base = oi && m.opts[oi - 1] ? m.opts[oi - 1] : m;
    const r = m.fk && m.kcal && Math.abs(m.kcal / m.fk - 1) > .02 ? m.kcal / m.fk : 1, alts = {};
    const foods = foodsOf(base).map((x, j) => { const key = dk + ':' + oi + ':' + j, ai = x.alts && x.alts.length ? ((v.a || {})[key] || 0) : 0, y = ai && x.alts[ai - 1] ? x.alts[ai - 1] : x;
      if (ai) alts[j] = ai; const e = isU(y) ? null : gOf(v, key), hu = hmOf(y), u = uOf(v, key); return Object.assign({ name: String(y.name || y.n || ''), qty: hu ? fmtN(hu.n * (r || 1)) + ' ' + hu.lab + ' (' + qty(y, r) + ')' : qty(y, r), of: ai ? String(x.name || x.n || '') : '' }, e === 0 ? { eaten: 'non mangiato', skip: true } : e != null ? { eaten: (u != null && hu ? fmtN(u) + ' ' + hu.lab + ' (' + e + ' ' + gUnit(y) + ')' : e + ' ' + gUnit(y)) } : {}); });
    return { day: P._day > 0 ? P._day : 0, dayName: P.days && P.days[P._day] ? P.days[P._day].n || '' : '', opt: oi, optName: (m.opts || []).length ? (oi ? (base.n || 'Opzione ' + 'ABCDEFGH'[oi]) : 'Opzione A') : '', alts, foods };
  }
  /* r149 (Mirko): calorie e macro di quello che il cliente ha DAVVERO mangiato nel pasto i (opzione, varianti, grammi cambiati,
     "non l'ho mangiato"). Servono al Diario e al conteggio "Mangiato oggi". Se un alimento non ha valori si usano quelli del piano. */
  function cliTot(m, i) {
    const v = getSel(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, dk = (P._day > 0 ? P._day : 0) + ':' + i;
    const oi = (m.opts || []).length ? ((v.o || {})[dk] || 0) : 0, base = oi && m.opts[oi - 1] ? m.opts[oi - 1] : m;
    const r = m.fk && m.kcal && Math.abs(m.kcal / m.fk - 1) > .02 ? m.kcal / m.fk : 1, F = foodsOf(base);
    const plan = () => { const src = base !== m && base.kcal != null && base.kcal !== '' ? base : m, k = base !== m && src === base ? r : 1;
      return { kcal: R((+src.kcal || 0) * k), p: R1((+src.p || 0) * k), c: R1((+src.c || 0) * k), f: R1((+src.f || 0) * k), real: false }; };
    if (!F.length) return plan();
    const Y = F.map((x, j) => { const key = dk + ':' + oi + ':' + j, ai = x.alts && x.alts.length ? ((v.a || {})[key] || 0) : 0; return { y: ai && x.alts[ai - 1] ? x.alts[ai - 1] : x, key }; });
    if (!Y.every(z => hasVal(z.y))) return plan();
    const t = { kcal: 0, p: 0, c: 0, f: 0 };
    Y.forEach(({ y, key }) => { const e = isU(y) ? null : gOf(v, key);
      const val = isU(y) ? fVal(Object.assign({}, y, { q: (+y.q || 0) * r })) : fVal(Object.assign({}, y, { g: e != null ? e : (+y.g || 0) * r }));
      t.kcal += val.kcal; t.p += val.p; t.c += val.c; t.f += val.f; });
    return { kcal: Math.round(t.kcal), p: R1(t.p), c: R1(t.c), f: R1(t.f), real: true };
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pvd],[data-pvo],[data-pva],[data-pvc],[data-pvx]');
    // lista delle scelte aperta: si chiude con «× Chiudi» o toccando fuori dalla lista
    const rc = e.target.closest('[data-pvrc],[data-pvrcx]');
    if (rc) { if (rc.dataset.pvrc != null) pvRecalc(+rc.dataset.pvrc, rc.dataset.pvm); else { pvAsk = null; if (window.__planView) window.__planView(); } return; }
    const g = e.target.closest('[data-pvg],[data-pvgs],[data-pvgr],[data-pvgx],[data-pvg0]');
    if (g) { const ds = g.dataset, key = ds.pvg || ds.pvgs || ds.pvgr || ds.pvgx || ds.pvg0, v = getSel(), done = () => { putSel(v); pvMaybeAsk(key); pvGOpen.delete(key); if (window.__planView) window.__planView(); dispatchEvent(new CustomEvent('dc-plsel', { detail: { key } })); };
      if (ds.pvg != null) { pvGOpen.has(key) ? pvGOpen.delete(key) : pvGOpen.add(key); if (window.__planView) window.__planView(); setTimeout(() => { const x = document.querySelector(`[data-pvgi="${key}"]`); if (x) { pvPaint(x); x.focus(); x.select(); } }, 30); return; }
      if (ds.pvgx != null) { pvGOpen.delete(key); if (window.__planView) window.__planView(); return; }
      if (!v.g || v.g.d !== today()) v.g = { d: today(), k: {} };
      v.g.u = v.g.u || {};
      if (ds.pvgr != null) { delete v.g.k[key]; delete v.g.u[key]; return done(); }
      if (ds.pvg0 != null) { v.g.k[key] = 0; delete v.g.u[key]; return done(); }
      const x = document.querySelector(`[data-pvgi="${key}"]`), raw = parseFloat(String(x && x.value || '').replace(',', '.'));
      if (x && x.dataset.pvgm === 'u') { // unità (uova, fette…): grammi dal peso di un'unità nel piano
        const y = foodAt(key); const hu = y && hmOf(y);
        if (!hu || !isFinite(raw) || raw < 0 || raw > 50) { x.focus(); return; }
        const un = Math.round(raw * 2) / 2; v.g.k[key] = Math.round(un * hu.per); if (un > 0) v.g.u[key] = un; else delete v.g.u[key]; return done(); }
      const n = Math.round(raw);
      if (!isFinite(n) || n < 0 || n > 5000) { if (x) x.focus(); return; } v.g.k[key] = n; delete v.g.u[key]; return done(); }
    if (b && b.dataset.pvx != null) { pvOpen.delete(b.dataset.pvx); if (window.__planView) window.__planView(); return; }
    if (!b) { if (pvOpen.size && !e.target.closest('.pvL')) { pvOpen.clear(); if (window.__planView) window.__planView(); } return; } const v = getSel(), re = () => { putSel(v); if (window.__planView) window.__planView(); if (b.dataset.pvo || b.dataset.pvc) dispatchEvent(new CustomEvent('dc-plsel', { detail: { key: b.dataset.pvo || b.dataset.pvc } })); };
    if (b.dataset.pvd) { v.d = +b.dataset.pvd; v.dDate = today(); return re(); }
    if (b.dataset.pvo) { const p = b.dataset.pvo.split(':'); (v.o = v.o || {})[p[0] + ':' + p[1]] = +p[2]; return re(); }
    if (b.dataset.pva) { const k = b.dataset.pva; pvOpen.has(k) ? pvOpen.delete(k) : pvOpen.add(k); return re(); }
    if (b.dataset.pvc) { const p = b.dataset.pvc.split(':'), key = p.slice(0, 4).join(':'); (v.a = v.a || {})[key] = +p[4]; pvOpen.delete(key); return re(); }
  });

  /* ---------- collegamenti con il resto dell'app ---------- */
  window.mealEditor = (id, name, draft, tpl, po) => mealEditor(id, name, draft, tpl, po);
  window.suppEditor = (id, name, draft, tpl, po) => suppEditor(id, name, draft, tpl, po);
  window.PLANS = { mealCard, mealWindow, assignTo, wkDrafts, askTpl, recPick, panel, mealEditor, suppEditor, newPlan, tplList, assignFrom, assignWk, pickTpl, dayOf, dayAt, dayBar, cliMeal, cliAsk, askExtra, exMode, cliNote: (m, i) => plain(cliNote(m, i)), cliChoice, cliTot, mealBrief, selRestore, selSeen, qty, isU, suppPick, mealHtml, suppHtml, wkHtml, exThumb, foodsOf };
  // scheda cliente: tab "Piani e storico" (prima tra quelle aggiunte da coachpro)
  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._plHook) return !!(CP && CP._plHook);
    CP._plHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'pl')) CP.tabs.unshift(['pl', 'Piani e storico']);
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'pl' ? panel(b, cid) : orig(tab, cid, b); return true;
  };
  if (window.__planView) setTimeout(() => { try { window.__planView(); } catch (e) {} }, 0); // icone degli alimenti nel piano del cliente
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }
})();
