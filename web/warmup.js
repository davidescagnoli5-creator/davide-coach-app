/* Riscaldamento delle giornate di allenamento (richiesta Davide 12/12).
   Il coach lo scrive nell'editor della scheda: uguale per tutti gli allenamenti del mesociclo oppure diverso per giornata,
   e volendo diverso in un singolo microciclo. Il cliente lo vede in cima all'allenamento del giorno.
   Dati: workouts.cycle.warm = { scope: 'same'|'day', items: [{ t, d, n, ex }], note, micro: { "k": { items, note } } }
   (colonna cycle jsonb già presente, step 30/40: nessun SQL nuovo). cycle.meso resta il segnale di periodizzazione, warm non lo tocca.
   API: WARM.get(w, k) · has(w) · editorHtml(W, tv, ctx) · bindEditor(bx, W, ctx) · syncEditor(bx, W, ctx) · forNew(cyc, ses)
        clientHtml(w, k, exById) · bindClient(el, w, k, onVideo) · treeTxt(w, k) · propagate(sb, w, WK) */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const PRESETS = [
    { id: 'gen', name: 'Generale (8-10 min)', items: [{ t: 'Cyclette o camminata veloce', d: '5 min', n: 'ritmo che ti lascia parlare' }, { t: 'Mobilità articolare (caviglie, anche, spalle)', d: '2 giri', n: '10 ripetizioni per movimento' }, { t: 'Jumping jack', d: '2 × 20', n: '' }] },
    { id: 'up', name: 'Parte superiore', items: [{ t: 'Vogatore o cyclette', d: '5 min', n: '' }, { t: 'Rotazioni delle braccia e circonduzioni spalle', d: '2 × 10', n: 'avanti e indietro' }, { t: 'Band pull-apart con elastico', d: '2 × 15', n: '' }, { t: 'Rotazioni esterne con elastico', d: '2 × 12', n: 'per lato' }, { t: 'Serie di avvicinamento sul primo esercizio', d: '2-3 serie', n: '50% e 75% del carico di lavoro, poche ripetizioni' }] },
    { id: 'low', name: 'Parte inferiore', items: [{ t: 'Cyclette', d: '5 min', n: '' }, { t: 'Mobilità caviglie al muro', d: '2 × 10', n: 'per lato' }, { t: 'Ponte glutei', d: '2 × 15', n: 'pausa di 1 s in alto' }, { t: 'Squat a corpo libero', d: '2 × 10', n: 'lento in discesa' }, { t: 'Affondi camminati', d: '1 × 10', n: 'per gamba' }, { t: 'Serie di avvicinamento sul primo esercizio', d: '2-3 serie', n: '50% e 75% del carico di lavoro' }] },
    { id: 'run', name: 'Corsa / condizionamento', items: [{ t: 'Corsa leggera', d: '8 min', n: '' }, { t: 'Skip, calciata dietro, passo laterale', d: '2 × 20 m', n: '' }, { t: 'Allunghi progressivi', d: '3 × 60 m', n: 'fino all\'80% della velocità' }] }
  ];
  const empty = x => !x || (!(x.items || []).length && !String(x.note || '').trim());
  const warmOf = w => (w && w.cycle && w.cycle.warm) || null;
  // riscaldamento valido per il microciclo k (0 = primo): quello del microciclo, se il coach lo ha cambiato, altrimenti quello base
  function get(w, k) { const wm = warmOf(w); if (!wm) return null; const m = wm.micro && wm.micro[String(k | 0)]; const x = m && !empty(m) ? m : wm; return empty(x) ? null : { items: x.items || [], note: x.note || '', micro: x !== wm }; }
  const has = w => { const wm = warmOf(w); return !!wm && (!empty(wm) || Object.values(wm.micro || {}).some(m => !empty(m))); };
  // nuova scheda nello stesso mesociclo: porta il riscaldamento solo se è «uguale per tutti»
  function forNew(cyc, ses) { const c = { ...cyc, ses }; if (c.warm && c.warm.scope !== 'same') delete c.warm; return c; }
  const ensure = W => { W.cycle = W.cycle || {}; const wm = W.cycle.warm = W.cycle.warm || {}; wm.items = wm.items || []; wm.note = wm.note || ''; wm.scope = wm.scope || 'day'; wm.micro = wm.micro || {}; return wm; };
  // se il riscaldamento è vuoto lo togli, e se cycle resta vuoto torna null come prima
  function tidy(W) { const c = W.cycle; if (!c || !c.warm) return; const wm = c.warm; Object.keys(wm.micro || {}).forEach(k => { if (empty(wm.micro[k]) && !wm.micro[k].on) delete wm.micro[k]; }); if (empty(wm) && !Object.keys(wm.micro || {}).length) delete c.warm; if (!Object.keys(c).length) W.cycle = null; }
  const tgt = (W, tv) => { const wm = ensure(W); const m = wm.micro[String(tv)]; return m && m.on ? m : wm; };

  /* ---------- editor del coach (dentro la scheda) ---------- */
  // ctx: { tv(), others(): schede dello stesso mesociclo, exName(id), allWK(): schede del cliente }
  function editorHtml(W, ctx) {
    const tv = ctx.tv(), wm = warmOf(W) || {}, mm = wm.micro && wm.micro[String(tv)], onM = !!(mm && mm.on), cur = onM ? mm : wm, its = cur.items || [];
    const oth = ctx.others(), multi = W.weeks > 1, nTot = (wm.items || []).length;
    const open = ctx.isOpen();
    return `<details class="wuBox" ${open ? 'open' : ''} data-noic><summary><span class="wuF" aria-hidden="true">🔥</span><span class="g"><b>Riscaldamento</b><small>${nTot || onM ? `${(onM ? its : wm.items).length} voci${wm.scope === 'same' && oth.length ? ' · uguale per tutti gli allenamenti del mesociclo' : oth.length ? ' · solo questa giornata' : ''}${Object.values(wm.micro || {}).some(m => m.on) ? ' · cambia in alcuni microcicli' : ''}` : 'Nessun riscaldamento: tocca per crearlo'}</small></span><span class="ch">▾</span></summary><div class="in">
      ${oth.length ? `<div class="wuSc" role="radiogroup" aria-label="A quali giornate vale"><label><input type="radio" name="wuSc" value="same" ${wm.scope === 'same' ? 'checked' : ''}><span>Uguale per tutti gli allenamenti del mesociclo <small>(${oth.length + 1} giornate: ${esc([W.name || 'questa', ...oth.map(x => x.name)].slice(0, 4).join(', '))}${oth.length > 3 ? '…' : ''})</small></span></label><label><input type="radio" name="wuSc" value="day" ${wm.scope !== 'same' ? 'checked' : ''}><span>Diverso per giornata: vale solo per «${esc(W.name || 'questo allenamento')}»</span></label></div>` : ''}
      ${multi ? `<label class="wuMi"><input type="checkbox" id="wuMi" ${onM ? 'checked' : ''}><span>Diverso nel microciclo ${tv + 1} <small>(negli altri microcicli resta quello base${W.items.length ? '; cambi microciclo con le frecce sopra gli esercizi' : ''})</small></span></label>${multi && !W.items.length ? `<div class="wuTv">${[...Array(W.weeks).keys()].map(k => `<button type="button" class="chip ${k === tv ? 'on' : ''}" data-tvk="${k}">Micro ${k + 1}${wm.micro && wm.micro[k] && wm.micro[k].on ? ' 🔥' : ''}</button>`).join('')}</div>` : ''}` : ''}
      <div class="wuL">${its.map((x, i) => `<div class="wuR" data-wi="${i}">${x.ex ? `<button type="button" class="chip wuV" data-wuv="${x.ex}" title="Guarda il video" aria-label="Guarda il video">▶</button>` : '<span class="wuN">' + (i + 1) + '</span>'}<input data-wf="t" value="${esc(x.t)}" placeholder="Movimento, es. Cyclette" aria-label="Movimento"><input data-wf="d" class="wuD" value="${esc(x.d)}" placeholder="5 min / 2 × 10" aria-label="Durata o serie"><input data-wf="n" value="${esc(x.n)}" placeholder="Nota (facoltativa)" aria-label="Nota"><button type="button" class="chip" data-wup="${i}" title="Su" aria-label="Su">↑</button><button type="button" class="chip" data-wdn="${i}" title="Giù" aria-label="Giù">↓</button><button type="button" class="tr-x" data-wrm="${i}" aria-label="Togli">×</button></div>`).join('') || '<p class="note">Aggiungi i movimenti: voce libera, esercizio della libreria (con video) o un modello pronto.</p>'}</div>
      <label class="full">Nota sul riscaldamento<input id="wuNo" value="${esc(cur.note || '')}" placeholder="es. tempo totale 10 minuti, senza fiatone"></label>
      <div class="tr-row wuAct"><button type="button" class="chip" data-wua="free">+ Voce libera</button><button type="button" class="chip" data-wua="ex">+ Esercizio dalla libreria</button><select id="wuPr" aria-label="Modello pronto"><option value="">Modello pronto…</option>${PRESETS.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>${ctx.allWK().length ? `<select id="wuCp" aria-label="Copia da un altro allenamento"><option value="">Copia da un altro allenamento…</option>${ctx.allWK().map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : ''}${its.length ? '<button type="button" class="chip" data-wua="clr">Svuota</button>' : ''}</div>
    </div></details>`;
  }
  // legge i campi del pannello in W (da chiamare nel sync dell'editor)
  function syncEditor(bx, W, ctx) {
    const box = bx.querySelector('.wuBox'); if (!box) return;
    const r = box.querySelector('input[name=wuSc]:checked'); const tv = ctx.tv();
    const rows = [...box.querySelectorAll('.wuR')]; const no = box.querySelector('#wuNo');
    if (!rows.length && !(no && no.value.trim()) && !warmOf(W) && !(r && r.value === 'same')) return;
    const wm = ensure(W); if (r) wm.scope = r.value; const t = tgt(W, tv);
    rows.forEach(el => { const x = t.items[+el.dataset.wi]; if (!x) return; el.querySelectorAll('[data-wf]').forEach(f => { x[f.dataset.wf] = f.value.trim(); }); });
    t.items = t.items.filter(x => x.t || x.d || x.n || x.ex);
    if (no) t.note = no.value.trim();
    tidy(W);
  }
  // ctx in più: redraw(), label(txt), pick(onPick) per la libreria, exName(id), video(id)
  function bindEditor(bx, W, ctx) {
    const box = bx.querySelector('.wuBox'); if (!box) return;
    box.addEventListener('toggle', () => ctx.setOpen(box.open));
    const act = (label, fn) => { syncEditor(bx, W, ctx); ctx.label(label); fn(); tidy(W); ctx.redraw(); };
    box.querySelectorAll('input[name=wuSc]').forEach(x => x.onchange = () => act('Riscaldamento: a quali giornate vale', () => { ensure(W).scope = x.value; }));
    const mi = box.querySelector('#wuMi'); if (mi) mi.onchange = () => act('Riscaldamento del microciclo', () => { const wm = ensure(W), k = String(ctx.tv()); if (mi.checked) { wm.micro[k] = wm.micro[k] && (wm.micro[k].items || []).length ? { ...wm.micro[k], on: true } : { on: true, items: clone(wm.items), note: wm.note }; } else delete wm.micro[k]; });
    box.addEventListener('click', e => { const t = e.target;
      const v = t.closest('[data-wuv]'); if (v) { e.stopPropagation(); return ctx.video(+v.dataset.wuv); }
      const a = t.closest('[data-wua]'); if (a) { const k = a.dataset.wua;
        if (k === 'free') return act('Riscaldamento: nuova voce', () => { tgt(W, ctx.tv()).items.push({ t: '', d: '', n: '', _new: 1 }); });
        if (k === 'clr') return act('Riscaldamento svuotato', () => { const x = tgt(W, ctx.tv()); x.items = []; x.note = ''; });
        if (k === 'ex') { syncEditor(bx, W, ctx); return ctx.pick(id => { ctx.label('Riscaldamento: esercizio'); tgt(W, ctx.tv()).items.push({ t: ctx.exName(id), d: '', n: '', ex: id }); }); }
        return; }
      const i = t.dataset.wrm ?? t.dataset.wup ?? t.dataset.wdn; if (i == null) return;
      act('Riscaldamento: ' + (t.dataset.wrm != null ? 'togli voce' : 'sposta voce'), () => { const L = tgt(W, ctx.tv()).items, n = +i;
        if (t.dataset.wrm != null) L.splice(n, 1); else { const m = t.dataset.wup != null ? n - 1 : n + 1; if (m >= 0 && m < L.length) [L[n], L[m]] = [L[m], L[n]]; } }); });
    const pr = box.querySelector('#wuPr'); if (pr) pr.onchange = () => { const p = PRESETS.find(x => x.id === pr.value); if (!p) return; act('Riscaldamento: modello «' + p.name + '»', () => { const x = tgt(W, ctx.tv()); x.items = x.items.concat(clone(p.items)); }); };
    const cp = box.querySelector('#wuCp'); if (cp) cp.onchange = () => { const src = ctx.allWK().find(x => x.id === +cp.value); if (!src) return; const g = get(src, ctx.tv()) || get(src, 0); if (!g) { ctx.toast('«' + src.name + '» non ha un riscaldamento'); cp.value = ''; return; } act('Riscaldamento copiato da «' + src.name + '»', () => { const x = tgt(W, ctx.tv()); x.items = clone(g.items); x.note = g.note; }); };
    box.addEventListener('change', e => { if (e.target.matches('[data-wf], #wuNo')) { ctx.label('Riscaldamento'); ctx.changed(); } });
    const nw = box.querySelector('.wuR:last-child [data-wf=t]'); if (nw && !nw.value) nw.focus();
  }
  // dopo il salvataggio: «uguale per tutti» → stesso riscaldamento nelle altre giornate del mesociclo
  async function propagate(sb, w, others) {
    const wm = warmOf(w); if (!wm || wm.scope !== 'same' || !others.length) return 0; let n = 0;
    for (const x of others) { const c = { ...(x.cycle || {}), warm: clone(wm) }; const r = await sb.from('workouts').update({ cycle: c }).eq('id', x.id).select().single(); if (r.error) throw r.error; Object.assign(x, r.data || { cycle: c }); n++; }
    return n;
  }

  /* ---------- vista del cliente ---------- */
  const doneKey = (w, k) => 'wuDone:' + w.id + ':' + k + ':' + new Date().toISOString().slice(0, 10);
  const doneGet = (w, k) => { try { return JSON.parse(localStorage.getItem(doneKey(w, k)) || '[]'); } catch (e) { return []; } };
  function clientHtml(w, k, exById) {
    const g = get(w, k); if (!g) return '';
    const dn = doneGet(w, k), all = g.items.length && g.items.every((_, i) => dn.includes(i));
    let fold = false; try { fold = localStorage.getItem('wuFold:' + w.id) === '1'; } catch (e) {}
    return `<details class="wuCl${all ? ' ok' : ''}" ${fold ? '' : 'open'} data-noic><summary><span class="wuF" aria-hidden="true">🔥</span><span class="g"><b>Riscaldamento${all ? ' ✓' : ''}</b><small>${g.items.length} ${g.items.length === 1 ? 'movimento' : 'movimenti'}${g.micro ? ' · specifico di questa settimana' : ''} · prima degli esercizi</small></span><span class="ch">▾</span></summary>
      ${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}<ol>${g.items.map((x, i) => { const ex = x.ex && exById ? exById(x.ex) : null; const im = ex && window.EXLIB && EXLIB.thumb ? EXLIB.thumb(ex) : '';
        return `<li class="${dn.includes(i) ? 'on' : ''}"><button type="button" class="chk ${dn.includes(i) ? 'on' : ''}" data-wuc="${i}" aria-label="Fatto: ${esc(x.t)}"></button><span class="g"><b>${esc(x.t || (ex && ex.name) || 'Movimento')}</b>${x.d ? ` <span class="wuD">${esc(x.d)}</span>` : ''}${x.n ? `<small>${esc(x.n)}</small>` : ''}</span>${ex ? `<button type="button" class="wuV" data-wuv="${ex.id}" aria-label="Guarda il video di ${esc(ex.name)}">${im ? `<img src="${esc(im)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<i>▶</i></button>` : ''}</li>`; }).join('')}</ol></details>`;
  }
  function bindClient(el, w, k, onVideo) {
    const c = el.querySelector('.wuCl'); if (!c) return;
    c.addEventListener('toggle', () => { try { localStorage.setItem('wuFold:' + w.id, c.open ? '0' : '1'); } catch (e) {} });
    c.addEventListener('click', e => { const v = e.target.closest('[data-wuv]'); if (v) { e.preventDefault(); e.stopPropagation(); return onVideo && onVideo(+v.dataset.wuv); }
      const b = e.target.closest('[data-wuc]'); if (!b) return; e.stopPropagation(); const i = +b.dataset.wuc; let dn = doneGet(w, k); dn = dn.includes(i) ? dn.filter(x => x !== i) : dn.concat(i);
      try { localStorage.setItem(doneKey(w, k), JSON.stringify(dn)); } catch (er) {}
      b.classList.toggle('on', dn.includes(i)); b.closest('li').classList.toggle('on', dn.includes(i));
      const g = get(w, k), all = g && g.items.every((_, j) => dn.includes(j)); c.classList.toggle('ok', !!all); const h = c.querySelector('summary b'); if (h) h.textContent = 'Riscaldamento' + (all ? ' ✓' : ''); });
  }
  // riga nel programma a tendine
  function treeTxt(w, k) { const g = get(w, k); if (!g) return ''; const L = g.items.map(x => x.t).filter(Boolean); return '🔥 Riscaldamento: ' + (L.length ? L.slice(0, 4).join(', ') + (L.length > 4 ? '…' : '') : g.note); }

  const css = `.wuBox,.wuCl{border:1px solid var(--line,rgba(21,114,232,.18));border-radius:14px;background:var(--card,#fff);margin:10px 0 12px;box-shadow:0 1px 3px rgba(10,30,60,.06)}
.wuBox>summary,.wuCl>summary{list-style:none;display:flex;gap:10px;align-items:center;padding:11px 14px;cursor:pointer}.wuBox>summary::-webkit-details-marker,.wuCl>summary::-webkit-details-marker{display:none}
.wuBox summary .g,.wuCl summary .g{flex:1;display:flex;flex-direction:column;min-width:0}.wuBox summary small,.wuCl summary small{color:var(--mut,#5b6b80);font-size:12.5px}
.wuBox .ch,.wuCl .ch{transition:transform .2s}.wuBox[open] .ch,.wuCl[open] .ch{transform:rotate(180deg)}.wuF{font-size:20px}
.wuBox .in{padding:0 14px 12px;display:flex;flex-direction:column;gap:8px}.wuSc{display:flex;flex-direction:column;gap:6px;background:var(--ice,#eef5ff);border-radius:10px;padding:8px 10px}
.wuBox .wuSc label,.wuBox label.wuMi{display:flex!important;flex-direction:row;gap:8px;align-items:flex-start;font-weight:500;font-size:14px;margin:0;text-transform:none;letter-spacing:0}.wuBox .wuSc label>span,.wuBox label.wuMi>span{flex:1;min-width:0}.wuSc small,.wuMi small{color:var(--mut,#5b6b80);font-weight:400}
.wuBox .wuSc input,.wuBox .wuMi input{width:18px!important;height:18px;min-height:0!important;margin:2px 0 0!important;padding:0!important;flex:0 0 18px;display:inline-block!important;box-shadow:none}
.wuTv{display:flex;flex-wrap:wrap;gap:6px}.wuL{display:flex;flex-direction:column;gap:6px}
.wuR{display:grid;grid-template-columns:34px minmax(120px,2fr) minmax(70px,.8fr) minmax(100px,1.6fr) auto auto auto;gap:6px;align-items:center}.wuR input{margin:0;min-width:0}
.wuN{display:inline-flex;width:28px;height:28px;border-radius:50%;align-items:center;justify-content:center;background:var(--ice,#eef5ff);color:var(--blu,#1572e8);font-weight:600;font-size:13px}
@media (max-width:640px){.wuR{display:flex;flex-wrap:wrap;padding:8px;border-radius:10px;background:var(--ice,#eef5ff)}.wuR [data-wf=t]{flex:1 1 calc(100% - 44px)}.wuR [data-wf=d]{flex:1 1 90px}.wuR [data-wf=n]{flex:2 1 150px}.wuR .chip,.wuR .tr-x{flex:0 0 auto}.wuR .tr-x{margin-left:auto}}
.wuAct{flex-wrap:wrap;gap:6px}.wuAct select{width:auto;max-width:100%;margin:0}
.wuCl ol{list-style:none;margin:0;padding:0 14px 12px;display:flex;flex-direction:column;gap:6px}.wuCl>.note{margin:0 14px 8px}
.wuCl li{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:10px;background:var(--ice,#eef5ff)}.wuCl li.on{opacity:.65}.wuCl li.on b{text-decoration:line-through}
.wuCl li .g{flex:1;min-width:0;display:flex;flex-direction:column}.wuCl li small{color:var(--mut,#5b6b80)}.wuD{color:var(--blu,#1572e8);font-weight:600;font-size:13px}
.wuCl .chk{flex:0 0 auto}.wuCl.ok{border-color:var(--ok,#2e9e5b)}
.wuCl .wuV{position:relative;flex:0 0 auto;width:54px;height:40px;border-radius:8px;border:0;padding:0;overflow:hidden;background:var(--blk,#0b1220);color:#fff;cursor:pointer}.wuCl .wuV img{width:100%;height:100%;object-fit:cover}.wuCl .wuV i{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal;text-shadow:0 1px 3px #000}
.cyS small .wuT{display:block;color:var(--mut,#5b6b80)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  window.WARM = { get, has, forNew, editorHtml, syncEditor, bindEditor, propagate, clientHtml, bindClient, treeTxt, PRESETS };
})();
