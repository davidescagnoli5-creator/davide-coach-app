/* Aspetto a finestrelle: schede con bordi arrotondati e spazi ariosi in tutta l'app, modalità di vista scelta da chi guarda.
   LOOK.bar(key, modi) disegna il selettore, LOOK.mode(key) legge la scelta (localStorage lk:<key>).
   LOOK.meals(...) e LOOK.supps(...) sono le viste del cliente per Nutrizione e Integrazione, sul modello delle schede di allenamento. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `
.c{border-radius:22px;padding:20px}
.kpi,.tr-it,.plC,.caI,.plSec,.tr-ex,.hdet,.ex{border-radius:18px}
/* Finestrelle in rilievo (richiesta Davide 9/12): fondo pieno, bordo chiaro, ombra blu sotto (--sh1 in index.html).
   Le voci dentro un'altra finestrella hanno l'ombra corta (--sh0), così non si sommano. Nuove finestrelle: aggiungere la classe qui. */
:is(.c,.kpi,.chat,.hdet,.lkTile,.lkCard,table.lkCards tr,.trAcc,.xi,.xpost,.bzC,.bzMc,.cvW,.caI,.cg-card,.cpI,.cpBox,.cbS,.cbI,.cmS,.cmC,.cyC,.cyM,.fbC,.flC,.hm-t,.mvBox,.plSc,.plM,.plSec,.plC,.plS,.plR,.plW,.pshIt,.shC,.shG,.stCh,.tr-it,.tr-tile,.tr-wk,.vtC,.vtIt,.xl-it,.xl-side,.msN,.cc,.ex,.pt){box-shadow:var(--sh1)!important}
:is(.c,.kpi,.hdet,.lkTile,.lkCard,.trAcc,.cpBox,.cyC,.plSec,.plS,.shC,.stCh,.vtC,.cvW,.mvBox,.xpost,.cmC,.bzC,.fbC,.flC,.cg-card) :is(.c,.kpi,.hdet,.lkTile,.lkCard,table.lkCards tr,.trAcc,.xi,.xpost,.cvW,.caI,.cg-card,.cpI,.cpBox,.cbI,.cyM,.fbC,.flC,.hm-t,.plSc,.plM,.plSec,.plC,.plS,.plR,.plW,.pshIt,.shG,.stCh,.tr-it,.tr-tile,.tr-wk,.vtIt,.xl-it,.msN,.cc,.ex,.pt){box-shadow:var(--sh0)!important}
:is(.xi,.caI,.cpI,.tr-it,.tr-tile,.lkTile,table.lkCards tr,.xl-it,.vtIt,.plC,.cbI,.hm-t,.pt):is(button,a,[data-cid],[data-id],[role=button]):hover{box-shadow:var(--sh2)!important}
.c.ice{border:1px solid color-mix(in srgb,var(--blu) 16%,transparent)}
.tr-list{gap:12px}
.row{border-bottom:0;padding:12px 14px;margin:0 0 10px;background:var(--ice2);border-radius:16px}
.row:last-child{margin-bottom:0}
table.caT,table.cpT,table.dt,table.cl,table.plTb,.arc table{border-collapse:separate!important;border-spacing:0 8px}
table.caT td,table.cpT td,table.dt td,table.cl td,table.plTb td,.arc table td{background:var(--ice2);border:0!important;padding:11px 12px}
table.caT th,table.cpT th,table.dt th,table.cl th,table.plTb th,.arc table th{border:0!important;padding:4px 12px;font-size:12px;color:var(--mut);font-weight:700;background:none}
table.caT td:first-child,table.cpT td:first-child,table.dt td:first-child,table.cl td:first-child,table.plTb td:first-child,.arc table td:first-child{border-radius:14px 0 0 14px}
table.caT td:last-child,table.cpT td:last-child,table.dt td:last-child,table.cl td:last-child,table.plTb td:last-child,.arc table td:last-child{border-radius:0 14px 14px 0}
table.caT tr:hover td{background:color-mix(in srgb,var(--blu) 7%,var(--ice2))}
.lkM{display:inline-flex;gap:2px;background:var(--ice);border-radius:12px;padding:3px;margin:0 0 12px;flex-wrap:wrap}
.lkM button{border:0;background:none;color:inherit;font:inherit;font-size:13px;font-weight:700;border-radius:9px;padding:7px 12px;min-height:36px;cursor:pointer}
.lkM button.on{background:var(--bg);color:var(--blu2);box-shadow:0 1px 3px rgba(11,13,18,.12)}
.lkHd{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
table.lkCards,table.lkCards tbody{display:block}
table.lkCards tbody{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
table.lkCards tr:has(th){display:none}
table.lkCards tr{display:flex;flex-direction:column;gap:2px;background:var(--bg);border:1px solid var(--line);border-radius:18px;padding:12px 14px;box-shadow:0 1px 2px rgba(11,13,18,.04);cursor:pointer}
table.lkCards td{display:flex!important;justify-content:space-between;gap:10px;background:none!important;padding:3px 0!important;border-radius:0!important;white-space:normal!important;text-align:right}
table.lkCards td::before{content:attr(data-l);color:var(--mut);font-size:12px;text-align:left}
table.lkCards td:first-child{font-size:16px;font-weight:800;text-align:left;margin-bottom:4px}
table.lkCards td:first-child::before{content:none}
table.lkCards .hide{display:flex!important}
.lkT{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin:4px 0 8px}
.lkTile{position:relative;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:20px;overflow:hidden;background:var(--bg);cursor:pointer;text-align:left;color:inherit;padding:0;font:inherit;min-width:0;box-shadow:0 1px 2px rgba(11,13,18,.04),0 6px 18px color-mix(in srgb,var(--blu) 6%,transparent)}
.lkTile:hover{border-color:var(--blu)}
.lkTile .im{position:relative;aspect-ratio:16/11;background:linear-gradient(150deg,var(--ice),var(--ice2));display:grid;place-items:center;font-size:40px;overflow:hidden}
.lkTile .im.ph{background:#fff}.lkTile .im .mos:empty{display:none}
.lkTile .im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lkTile .im.ph img{object-fit:contain;padding:10px}
.lkTile .im .mos{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;gap:2px}
.lkTile .im .mos img{position:static;width:100%;height:100%;object-fit:cover}
.lkTile .bd{position:absolute;left:8px;top:8px;min-width:28px;height:28px;padding:0 9px;border-radius:14px;background:var(--blk);color:var(--tx-onacc,#fff);font-size:13px;font-weight:800;display:grid;place-items:center;z-index:1}
.lkTile .tx{padding:10px 12px 12px;display:flex;flex-direction:column;gap:3px;min-width:0}
.lkTile b{font-size:15px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.lkTile small{color:var(--mut);font-size:12.5px;line-height:1.35}
.lkTile.ok{border-color:var(--tx-ok,#2e7d32)}.lkTile.ok .bd{background:#2e7d32}
.lkNav{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;margin:4px 0 12px}.lkNav .g{min-width:0;white-space:nowrap;text-align:center;color:var(--mut);font-size:14px;font-weight:700}.lkNav .lkNext{max-width:min(46vw,340px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lkNav2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}.lkNav2 .chip{min-height:44px;font-weight:700;color:var(--ink);white-space:normal}@media(max-width:600px){.lkNav{grid-template-columns:auto minmax(0,1fr)}.lkNav .lkNext{grid-column:1/-1;max-width:none;width:100%;min-height:44px}}
.lkCard{border:1px solid var(--line);border-radius:22px;padding:16px;background:var(--bg);margin-bottom:12px;box-shadow:0 1px 2px rgba(11,13,18,.04);scroll-margin-top:12px}
.lkCard h3{margin:0;font-size:19px}.lkCard .mt{color:var(--mut);font-size:14px;margin:2px 0 8px}
.lkCard .mfL div{background:var(--ice2);border-radius:14px;padding:8px 10px}
.lkCard .mfL img,.lkCard .mfL .ic{width:46px;height:46px;border-radius:12px}
.lkStrip{display:flex;gap:6px;overflow-x:auto;margin:-4px 0 10px}.lkStrip img{width:84px;height:84px;border-radius:16px;object-fit:cover;flex:none;background:var(--ice)}
.lkAct{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.lkDone{border:1.5px solid var(--blu);background:var(--bg);color:var(--blu);border-radius:12px;font-weight:700;padding:9px 16px;min-height:42px;cursor:pointer}
.lkAct .mtkPa{min-height:42px;font-weight:700}.lkAct .lkDone{flex:1 1 170px}.lkAct .mtkPa{flex:0 1 auto}
.lkDone.on{background:#2e7d32;border-color:var(--tx-ok,#2e7d32);color:var(--tx-onacc,#fff)}
.lkC{display:flex;align-items:center;gap:12px;background:var(--ice2);border-radius:16px;padding:10px 12px;margin-bottom:8px;cursor:pointer;border:0;width:100%;text-align:left;color:inherit;font:inherit}
.lkC img,.lkC .ic{width:44px;height:44px;border-radius:12px;object-fit:cover;flex:none;background:var(--bg);display:grid;place-items:center;font-size:22px}
.lkC .g{flex:1;min-width:0}.lkC small{display:block;color:var(--mut);font-size:13px}.lkC.ok{background:color-mix(in srgb,#2e7d32 10%,var(--ice2))}
.lkSp{display:flex;gap:14px;align-items:flex-start}.lkSp>img{width:120px;height:120px;border-radius:18px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none}
.lkSp .dose{font-size:22px;font-weight:800;margin:4px 0}
.lkGrp{font-size:13px;font-weight:800;color:var(--blu2);text-transform:uppercase;letter-spacing:.04em;margin:14px 0 8px}
.c:has(>table.lkCards),#meals:has(.lkM),.c.lkBare{background:none;border:0;box-shadow:none!important;padding:0}
.trAcc{border:1px solid var(--line);border-radius:18px;margin:8px 0;overflow:hidden;background:var(--bg)}.trAcc.on{border-color:var(--blu)}
.trAh{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer;min-height:56px}.trAh .g{flex:1;min-width:0}.trAh .g b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px}.trAh small{display:block;color:var(--mut);font-size:12px}
.trAh .tr-th{width:44px;height:44px;border-radius:10px;object-fit:cover;flex:none;background:var(--ice);display:inline-grid;place-items:center}.trAh .ch{color:var(--mut)}.trAcc.on .trAh .ch{transform:rotate(180deg)}
.trAh .trAc{width:128px;min-height:36px;padding:4px 8px;font-size:14px;text-align:center}.trAh .trAc.de{background:#fff7e8}.trAcc .tr-it2{border:0!important;border-top:1px solid var(--line)!important;border-radius:0!important;margin:0!important}
@media(max-width:600px){.trAh .trAc{width:104px}}
.trWkT{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 10px}.trWkT button{border:1px solid var(--line);background:var(--bg);color:inherit;font:inherit;font-size:13px;font-weight:700;border-radius:99px;padding:6px 12px;min-height:34px;cursor:pointer}.trWkT button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}.trWkT .cp{margin-left:auto;border-style:dashed}
.trDur{font-weight:700;font-size:13px;color:var(--blu2);background:var(--ice);border-radius:99px;padding:3px 10px;margin-left:6px}
.trQ{display:none}
@media(min-width:900px){.tr-bx:has(#wN){max-width:1120px}.trQ{display:flex;gap:6px}.trQ label{display:flex;flex-direction:column;font-size:11px;color:var(--mut);gap:2px}.trQ input{width:62px;min-height:34px;padding:4px 6px;font-size:14px;text-align:center}.trAh .g{min-width:180px}}
.trSw{position:relative;border:0;padding:0;background:none;cursor:pointer;flex:none;border-radius:10px;line-height:0}.trSw .trSwI{position:absolute;right:-4px;bottom:-4px;width:20px;height:20px;border-radius:10px;background:var(--blu);color:var(--tx-onacc,#fff);font-size:12px;line-height:20px;text-align:center;box-shadow:0 0 0 2px var(--bg)}
@media(max-width:600px){.lkT{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.c{padding:16px;border-radius:20px}.lkSp{flex-direction:column}.lkSp>img{width:100%;height:200px}}`;
  document.head.appendChild(css);

  const get = (k, d) => { try { return localStorage.getItem('lk:' + k) || d; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem('lk:' + k, v); } catch (e) {} };
  const bar = (key, modes, def) => { const m = get(key, def || modes[0][0]); return `<div class="lkM" role="group" aria-label="Modalità di vista">${modes.map(([v, t]) => `<button type="button" data-lkk="${key}" data-lkv="${v}" class="${m === v ? 'on' : ''}" aria-pressed="${m === v}">${t}</button>`).join('')}</div>`; };
  const open = {}; // pasto o integratore aperto, per pagina
  const rerun = key => { if (key === 'meal' && window.__planView) window.__planView(); if (key === 'supp' && window.__suppView) window.__suppView(); if (key === 'caT') tables(true); };
  // Dopo un tap di apertura: in vista Compatta (pasti) o Per momento (integratori) la scheda aperta sta IN FONDO alla lista,
  // quindi si scorre giù fino a lei; nelle altre viste (Finestre, chiusura) si scorre all'inizio della sezione come prima.
  // Il re-render può essere asincrono (planView attende i dati): si riprova finché la scheda compare, poi fallback alla sezione.
  const lkScrollOpen = k => {
    const v = document.getElementById(k === 'meal' ? 'meals' : 'supps'); if (!v) return;
    const md = get(k, 'fin'), wantCard = open[k] != null && (md === 'comp' || md === 'mom');
    let tries = 0;
    const go = () => {
      const card = wantCard ? v.querySelector('.lkCard') : null;
      if (card) { card.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      if (wantCard && ++tries < 40) { setTimeout(go, 50); return; }
      v.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };
    requestAnimationFrame(go);
  };
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-lkk]'); if (m) { set(m.dataset.lkk, m.dataset.lkv); open[m.dataset.lkk] = null; return rerun(m.dataset.lkk); }
    const t = e.target.closest('[data-lkt]'); if (t) { const i = +t.dataset.lkt, L = taken(); const j = L.indexOf(i); if (j >= 0) L.splice(j, 1); else L.push(i); putTaken(L); return rerun('supp'); }
    if (e.target.closest('[data-m],a')) return;
    const o = e.target.closest('[data-lko]'); if (o) { const [k, i] = o.dataset.lko.split(':'); open[k] = i === '' ? null : +i; try { sessionStorage.setItem('lkO:' + k, open[k] == null ? '' : open[k]); } catch (x) {} rerun(k); lkScrollOpen(k); return; }
  });
  const opened = k => { if (open[k] === undefined) { try { const v = sessionStorage.getItem('lkO:' + k); open[k] = v === null || v === '' ? null : +v; } catch (e) { open[k] = null; } } return open[k]; };

  /* ---------- Nutrizione (cliente) ---------- */
  const ICO = n => { n = String(n || '').toLowerCase(); return /colaz/.test(n) ? '☕' : /pranzo/.test(n) ? '🍝' : /cena/.test(n) ? '🍽️' : /pre|post|allen/.test(n) ? '💪' : /spunt|merend/.test(n) ? '🍎' : '🥗'; };
  const fOf = m => (m && (m.foods || []).length ? m.foods : []);
  function pics(m) { return fOf(m).map(x => x.img).filter(Boolean).slice(0, 4); }
  function tileIm(m) { const P = pics(m); if (P.length >= 4) return `<span class="mos">${P.map(s => `<img src="${esc(s)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join('')}</span>`;
    if (P.length) return `<img src="${esc(P[0])}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`; return ''; }
  // L = pasti già calcolati, x = { done(i), nums(m), body(m,i) }
  function meals(L, x) {
    const tag = (m, i) => x.tag ? x.tag(m, i) : ''; const mode = get('meal', 'fin'), N = L.length, k = opened('meal'), modes = [['fin', 'Finestre'], ['lista', 'Elenco'], ['comp', 'Compatta']];
    const card = (m, i, det) => { const P = pics(m); return `<div class="lkCard">${det && P.length > 1 ? `<div class="lkStrip">${P.map(s => `<img src="${esc(s)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join('')}</div>` : ''}
      <h3>${ICO(m.n)} ${esc(m.n)}</h3><div class="mt">${m.t ? esc(m.t) + ' · ' : ''}${x.nums(m)}</div>${x.body(m, i)}${m.note && (!x.after || !fOf(m).length) ? `<div class="note" style="margin-top:8px;white-space:pre-line">${esc(m.note)}</div>` : ''}${x.after ? x.after(m, i) + (x.ask ? x.ask(m, i) : '') : ''}
      <div class="lkAct"><button type="button" class="lkDone ${x.done(i) ? 'on' : ''}" data-m="${i}">${x.done(i) ? (x.part && x.part(m) ? '✓ Fatto in parte' : '✓ Fatto') : 'Segna come fatto'}</button>${x.after ? x.half(m, i) : `<button type="button" class="chip" data-rc="${i}">Ricette per questo pasto</button>`}</div>${x.foot ? x.foot(m, i) : ''}${det ? `<div class="lkNav" data-pt-keep="1" style="margin:12px 0 0"><button type="button" class="chip" data-lko="meal:">‹ Tutti i pasti</button><span class="g">Pasto ${i + 1} di ${N}</span>${i < N - 1 ? `<button type="button" class="chip lkNext" data-lko="meal:${i + 1}" title="Prossimo pasto: ${esc(L[i + 1].n)}" aria-label="Prossimo pasto: ${esc(L[i + 1].n)}">Prossimo: ${esc(L[i + 1].n)} ›</button>` : ''}</div>` : ''}</div>`; };
    let h = bar('meal', modes, 'fin');
    if (mode === 'lista') return h + L.map((m, i) => card(m, i, false)).join('');
    if (mode === 'comp') return h + L.map((m, i) => `<div class="lkC ${x.done(i) ? 'ok' : ''}" data-lko="meal:${i}" role="button" tabindex="0"><span class="ic">${pics(m)[0] ? `<img src="${esc(pics(m)[0])}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ICO(m.n)}</span><span class="g"><b>${esc(m.n)}</b><small>${m.t ? esc(m.t) + ' · ' : ''}${x.nums(m)}</small>${tag(m, i)}</span><button type="button" class="chk ${x.done(i) ? 'on' : ''}" data-m="${i}" aria-label="Pasto fatto"></button></div>`).join('') + (k != null && L[k] ? card(L[k], k, true) : '');
    if (k != null && L[k]) return h + `<div class="lkNav" data-pt-keep="1"><button type="button" class="chip" data-lko="meal:">‹ Tutti i pasti</button><span class="g">Pasto ${k + 1} di ${N}</span></div><div class="lkNav2" data-pt-keep="1"><button type="button" class="chip" data-lko="meal:${k - 1}" ${k ? '' : 'disabled'} aria-label="Pasto precedente">‹ Pasto precedente</button><button type="button" class="chip" data-lko="meal:${k + 1}" ${k < N - 1 ? '' : 'disabled'} aria-label="Pasto successivo">Pasto successivo ›</button></div>` + card(L[k], k, true);
    return h + `<div class="lkT">${L.map((m, i) => { const im = tileIm(m), n = fOf(m).length, ok = x.done(i); return `<button type="button" class="lkTile ${ok ? 'ok' : ''}" data-lko="meal:${i}"><span class="im"><span>${ICO(m.n)}</span>${im}<span class="bd">${ok ? '✓' : esc(m.t || i + 1)}</span></span><span class="tx"><b>${esc(m.n)}</b><small>${x.nums(m)}</small><small>${n ? n + (n === 1 ? ' alimento' : ' alimenti') : ''}${(m.opts || []).length ? (n ? ' · ' : '') + ((m.opts.length + 1) + ' opzioni') : ''}</small>${tag(m, i)}</span></button>`; }).join('')}</div><p class="note" style="margin:4px 0 0">Tocca un pasto per vedere alimenti, grammi e alternative.</p>`;
  }

  /* ---------- Integrazione (cliente) ---------- */
  const uid = () => ((window.DC || {}).me || {}).id || '';
  const day = () => new Date().toISOString().slice(0, 10);
  const taken = () => { try { const v = JSON.parse(localStorage.getItem('suppTk:' + uid()) || '{}'); return v.d === day() ? v.L || [] : []; } catch (e) { return []; } };
  const putTaken = L => { try { localStorage.setItem('suppTk:' + uid(), JSON.stringify({ d: day(), L })); } catch (e) {} };
  const lnk = i => i.link || (String(i.why || '').match(/https?:\/\/[^\s"<>]+/) || [])[0] || '';
  const why = i => String(i.why || '').replace(/(Link:\s*)?https?:\/\/[^\s"<>]+/g, '').trim();
  const MOM = t => { t = String(t || '').toLowerCase(); return /sveglia|matt|colaz|digiuno/.test(t) ? 'Mattina' : /pre.?allen|prima dell.allen|allenamento/.test(t) ? 'Allenamento' : /pranzo/.test(t) ? 'Pranzo' : /pomer|merend|spunt/.test(t) ? 'Pomeriggio' : /cena/.test(t) ? 'Cena' : /sera|dorm|notte|letto/.test(t) ? 'Sera' : 'Quando vuoi'; };
  const ORD = ['Mattina', 'Allenamento', 'Pranzo', 'Pomeriggio', 'Cena', 'Sera', 'Quando vuoi'];
  // I = integratori della settimana: [{ i, w (dose e momento), nx (dose della settimana dopo) }]
  function supps(I, head) {
    const mode = get('supp', 'fin'), k = opened('supp'), T = taken(), N = I.length;
    const img = (i, cls) => i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" ${cls || ''} onerror="this.remove()">` : '';
    const detail = (r, n) => { const i = r.i, w = r.w, l = lnk(i), y = why(i);
      return `<div class="lkCard"><div class="lkSp">${img(i)}<div style="flex:1;min-width:0"><h3>${esc(i.name)}</h3><div class="mt">${[i.brand, i.variant].filter(Boolean).map(esc).join(' · ')}</div><div class="dose">${esc(w.dose || '')}</div><div>${esc(w.timing || i.timing || '')}</div>
        ${r.nx ? `<div style="color:var(--blu);font-size:14px;margin-top:4px">Dalla prossima settimana: ${esc(r.nx.dose)}</div>` : ''}${y ? `<p class="note">${esc(y)}</p>` : ''}
        <div class="lkAct"><button type="button" class="lkDone ${T.includes(n) ? 'on' : ''}" data-lkt="${n}">${T.includes(n) ? '✓ Preso oggi' : 'Segna preso oggi'}</button>${l ? `<a class="chip" href="${esc(l)}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;align-items:center">Vedi il prodotto</a>` : ''}</div>
        ${(i.alts || []).length ? `<div style="margin-top:12px"><small class="note">Puoi usare anche:</small>${i.alts.map(a => `<div class="lkC" style="cursor:default;margin-top:6px">${a.img ? `<img src="${esc(a.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="object-fit:contain;background:#fff">` : '<span class="ic">💊</span>'}<span class="g"><b>${esc(a.name)}</b><small>${[a.brand, a.dose].filter(Boolean).map(esc).join(' · ')}</small></span>${a.link ? `<a class="chip" href="${esc(a.link)}" target="_blank" rel="noopener" style="text-decoration:none">Vedi</a>` : ''}</div>`).join('')}</div>` : ''}</div></div></div>`; };
    const row = (r, n) => `<div class="lkC ${T.includes(n) ? 'ok' : ''}" data-lko="supp:${n}" role="button" tabindex="0">${r.i.img ? `<img src="${esc(r.i.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="object-fit:contain;background:#fff" onerror="this.outerHTML='<span class=ic>💊</span>'">` : '<span class="ic">💊</span>'}<span class="g"><b>${esc(r.i.name)}</b><small>${esc(r.w.dose || '')}${r.w.timing || r.i.timing ? ' · ' + esc(r.w.timing || r.i.timing) : ''}</small></span><button type="button" class="chk ${T.includes(n) ? 'on' : ''}" data-lkt="${n}" aria-label="Preso oggi"></button></div>`;
    let h = head + `<div class="lkHd">${bar('supp', [['fin', 'Finestre'], ['mom', 'Per momento'], ['lista', 'Elenco']], 'fin')}<small class="note" style="margin:0 0 12px">${T.length}/${N} presi oggi</small></div>`;
    if (mode === 'lista') return h + I.map(detail).join('');
    if (mode === 'mom') { const G = {}; I.forEach((r, n) => (G[MOM(r.w.timing || r.i.timing)] = G[MOM(r.w.timing || r.i.timing)] || []).push(n));
      return h + ORD.filter(g => G[g]).map(g => `<div class="lkGrp">${g}</div>` + G[g].map(n => row(I[n], n)).join('')).join('') + (k != null && I[k] ? detail(I[k], k) : ''); }
    if (k != null && I[k]) return h + `<div class="lkNav" data-pt-keep="1"><button type="button" class="chip" data-lko="supp:">‹ Tutti</button><span class="g">${k + 1} di ${N}</span></div><div class="lkNav2" data-pt-keep="1"><button type="button" class="chip" data-lko="supp:${k - 1}" ${k ? '' : 'disabled'} aria-label="Precedente">‹ Precedente</button><button type="button" class="chip" data-lko="supp:${k + 1}" ${k < N - 1 ? '' : 'disabled'} aria-label="Successivo">Successivo ›</button></div>` + detail(I[k], k);
    return h + `<div class="lkT">${I.map((r, n) => `<button type="button" class="lkTile ${T.includes(n) ? 'ok' : ''}" data-lko="supp:${n}"><span class="im ${r.i.img ? 'ph' : ''}"><span>💊</span>${img(r.i)}${T.includes(n) ? '<span class="bd">✓</span>' : ''}</span><span class="tx"><b>${esc(r.i.name)}</b><small>${esc(r.w.dose || '')}</small><small>${esc(r.w.timing || r.i.timing || '')}</small></span></button>`).join('')}</div><p class="note" style="margin:4px 0 0">Tocca un integratore per dose, motivo, link e alternative.</p>`;
  }

  /* ---------- tabelle del coach: finestre o tabella ---------- */
  let tq = 0;
  function tables(force) {
    const m = get('caT', 'fin');
    document.querySelectorAll('table.caT').forEach(t => {
      if (!t.dataset.lk || force) { const H = [...t.querySelectorAll('tr:first-child th')].map(th => th.textContent.trim());
        t.querySelectorAll('tr').forEach(tr => [...tr.children].forEach((td, j) => { if (td.tagName === 'TD' && H[j] && td.dataset.l !== H[j]) td.dataset.l = H[j]; })); t.dataset.lk = '1'; }
      t.classList.toggle('lkCards', m === 'fin');
      const box = t.closest('.c') || t.parentElement; const prev = box.previousElementSibling;
      if (!(prev && prev.classList && prev.classList.contains('lkM'))) box.insertAdjacentHTML('beforebegin', bar('caT', [['fin', 'Finestre'], ['tab', 'Tabella']], 'fin'));
      else if (force) prev.outerHTML = bar('caT', [['fin', 'Finestre'], ['tab', 'Tabella']], 'fin');
    });
  }
  new MutationObserver(() => { if (tq) return; tq = requestAnimationFrame(() => { tq = 0; if (document.querySelector('table.caT:not([data-lk])')) tables(); }); }).observe(document.body, { childList: true, subtree: true });

  /* ---------- liste di scelta lunghe: ricerca invece dello scorrimento ----------
     Ogni <select> con più di 5 voci apre un foglio con la casella di ricerca (salvo data-nosearch). */
  const lkS = document.createElement('style');
  lkS.textContent = `.lkSo{position:fixed;inset:0;z-index:9999;background:rgba(11,13,18,.45);display:flex;align-items:flex-end;justify-content:center}
.lkSb{background:var(--bg);color:var(--ink);width:min(560px,100%);max-height:86vh;border-radius:22px 22px 0 0;padding:14px 14px calc(14px + var(--sab));display:flex;flex-direction:column;gap:8px;box-shadow:0 -10px 40px rgba(0,0,0,.25)}
@media(min-width:700px){.lkSo{align-items:center}.lkSb{border-radius:22px}}
.lkSb h3{margin:2px 4px 0;font-size:16px}.lkSb input{min-height:46px}
.lkSl{overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding-bottom:4px}
.lkSl small{color:var(--mut);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;margin:8px 4px 0}
.lkSl button{border:0;background:var(--ice2);border-radius:14px;padding:11px 14px;text-align:left;font:inherit;color:inherit;cursor:pointer;min-height:46px}
.lkSl button.on{background:var(--blu);color:var(--tx-onacc,#fff)}.lkSl button:hover:not(.on){background:var(--ice)}`;
  document.head.appendChild(lkS);
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function sheet(sel) {
    const lab = (sel.closest('label') && sel.closest('label').firstChild && sel.closest('label').firstChild.textContent || sel.getAttribute('aria-label') || 'Scegli').trim();
    const rows = []; [...sel.children].forEach(c => { if (c.tagName === 'OPTGROUP') { rows.push({ g: c.label }); [...c.children].forEach(o => rows.push({ o })); } else rows.push({ o: c }); });
    const o = document.createElement('div'); o.className = 'lkSo';
    o.innerHTML = `<div class="lkSb" role="dialog" aria-label="${esc(lab)}"><h3>${esc(lab)}</h3><input type="text" placeholder="Cerca…" autocomplete="off" aria-label="Cerca"><div class="lkSl">${rows.map(r => r.g ? `<small>${esc(r.g)}</small>` : `<button type="button" data-v="${esc(r.o.value)}" data-s="${esc(norm(r.o.textContent))}" class="${r.o.selected ? 'on' : ''}" ${r.o.disabled ? 'disabled' : ''}>${esc(r.o.textContent)}</button>`).join('')}</div></div>`;
    document.body.appendChild(o); const q = o.querySelector('input'), L = o.querySelector('.lkSl');
    setTimeout(() => { if (matchMedia('(pointer:fine)').matches) q.focus(); const on = L.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' }); }, 30);
    q.oninput = () => { const w = norm(q.value).split(/\s+/).filter(Boolean); L.querySelectorAll('button').forEach(b => { b.hidden = !w.every(x => b.dataset.s.includes(x)); }); L.querySelectorAll('small').forEach(h => { let n = h.nextElementSibling, any = false; while (n && n.tagName === 'BUTTON') { if (!n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; }); };
    q.onkeydown = e => { if (e.key === 'Enter') { const b = L.querySelector('button:not([hidden])'); if (b) b.click(); } if (e.key === 'Escape') o.remove(); };
    o.onclick = e => { if (e.target === o) return o.remove(); const b = e.target.closest('button[data-v]'); if (!b) return; o.remove();
      if (sel.value !== b.dataset.v) { sel.value = b.dataset.v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } };
  }
  const big = s => s && s.tagName === 'SELECT' && !s.multiple && !s.disabled && !s.hasAttribute('data-nosearch') && s.options.length > 5;
  let tS = null;
  document.addEventListener('touchstart', e => { const s = e.target.closest && e.target.closest('select'); tS = big(s) ? { s, x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true, capture: true });
  document.addEventListener('touchend', e => { if (!tS) return; const t = e.changedTouches[0], m = Math.abs(t.clientX - tS.x) + Math.abs(t.clientY - tS.y), s = tS.s; tS = null; if (m < 12 && e.cancelable) { e.preventDefault(); sheet(s); } }, { passive: false, capture: true });
  document.addEventListener('mousedown', e => { const s = e.target.closest('select'); if (big(s)) { e.preventDefault(); s.focus(); sheet(s); } }, true);
  document.addEventListener('keydown', e => { const s = e.target; if (big(s) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sheet(s); } }, true);

  /* fogli sovrapposti: l'ultimo aperto sta sempre sopra (es. catalogo integratori aperto dentro la progressione integrata) */
  const OV = '.plO,.tr-ov,.dyO,.arO,.shrO,.pshO';
  new MutationObserver(R => { R.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.matches && n.matches(OV) && !n.style.zIndex) { let z = 100; document.querySelectorAll(OV).forEach(e => { if (e !== n) z = Math.max(z, (+e.style.zIndex || 0) + 1); }); n.style.zIndex = z; } })); }).observe(document.body, { childList: true });
  window.LOOK = { bar, mode: get, meals, supps, tables, sheet };
})();
