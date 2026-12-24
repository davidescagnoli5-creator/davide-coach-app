/* Protocollo di integrazione per cliente (tabella supp_plans), anche su più settimane con progressioni.
   Coach: window.suppEditor(clientId, nome, bozza?) dalla chat o dall'Assistente. Cliente: sezione Integrazione. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3000); } };

  function recalc(P, keep) {
    P.items.forEach(i => { const rule = i.prog ? (PROG.byId(i.prog) || {}).rule : null; const fr = PROG.applySupp(i, rule || {}, P.nweeks); i.weeks = keep && Array.isArray(i.weeks) ? fr.map((x, k) => i.weeks[k] && i.weeks[k].man ? i.weeks[k] : x) : fr; });
  }
  async function suppEditor(cid, cname, draft) {
    const { sb, me } = dc(); if (!sb || !me) return;
    try { await PROG.load(); } catch (x) {}
    const { data, error } = await sb.from('supp_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle();
    if (error && !draft) { toast(/supp_plans/.test(error.message) ? 'Va eseguito lo SQL step 5 per attivare l\'integrazione.' : error.message); return; }
    const P = draft ? JSON.parse(JSON.stringify(draft)) : data ? JSON.parse(JSON.stringify(data.plan)) : { items: [{ name: 'Creatina monoidrato', dose: '5 g', timing: 'ogni giorno, con un pasto', why: '' }], note: '' };
    delete P.off; delete P.offAt; // salvare dall'editor riattiva il protocollo
    P.nweeks = Math.max(1, +P.nweeks || 1); if (!P.start) P.start = PROG.nextMonday(); P.items = P.items || [];
    recalc(P, true);
    const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
    const opts = sel => `<option value="">Stessa dose ogni settimana</option>${PROG.list().filter(p => p.kind === 'supp').map(p => `<option value="${p.id}" ${+sel === +p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="new">+ Nuova progressione…</option>`;
    const draw = () => {
      o.innerHTML = `<div class="tr-bx"><h2>Integrazione di ${esc(cname || 'cliente')}</h2>
        ${P.items.map((i, k) => `<div class="tr-it2" style="grid-template-columns:repeat(3,1fr)"><div class="w"><span style="flex:1">${k + 1}.</span><button type="button" class="tr-x" data-rm="${k}" aria-label="Togli">×</button></div>
          <label>Integratore<input data-k="${k}" data-f="name" value="${esc(i.name)}"></label><label>Dose<input data-k="${k}" data-f="dose" value="${esc(i.dose)}" placeholder="es. 2 gocce (1000 UI a goccia)"></label><label>Quando<input data-k="${k}" data-f="timing" value="${esc(i.timing)}"></label>
          <label>Quantità<input data-k="${k}" data-f="qty" inputmode="decimal" value="${esc(i.qty||'')}" placeholder="es. 2"></label><label>Unità<select data-k="${k}" data-f="unit">${['','g','mg','mcg','UI (unità)','gocce','capsule','compresse','ml','cucchiaini','misurini'].map(u=>`<option ${i.unit===u?'selected':''} value="${u}">${u||'— scegli —'}</option>`).join('')}</select></label><label>Per unità (es. UI a goccia)<input data-k="${k}" data-f="per" inputmode="decimal" value="${esc(i.per||'')}" placeholder="es. 1000"></label>
          <label class="full">Perché (lo legge il cliente)<input data-k="${k}" data-f="why" value="${esc(i.why || '')}"></label>
          <label class="full">Progressione nelle settimane<select data-pk="${k}">${opts(i.prog)}</select></label></div>`).join('')}
        <div class="tr-row"><button type="button" class="chip" data-a="add">+ Integratore</button></div>
        <label>Nota generale</label><input type="text" id="spN" value="${esc(P.note || '')}">
        <div class="tr-row"><label style="flex:0 1 150px">Durata (settimane)<input id="spW" value="${P.nweeks}" inputmode="numeric"></label><label style="flex:0 1 180px">Inizio<input type="date" id="spS" value="${esc(P.start)}"></label><button type="button" class="chip" data-a="wm">− settimana</button><button type="button" class="chip" data-a="wp">+ settimana</button></div>
        ${P.nweeks > 1 && P.items.length ? `<div class="tr-wk"><table><tr><th>Integratore</th>${[...Array(P.nweeks).keys()].map(k => `<th>Sett. ${k + 1}</th>`).join('')}</tr>${P.items.map((i, r) => `<tr><td>${esc(i.name)}</td>${i.weeks.map((x, k) => `<td><input data-c="${r}:${k}" value="${esc(x.dose)}" title="${esc(x.timing)}"></td>`).join('')}</tr>`).join('')}</table></div>` : ''}
        <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:10px"><input type="checkbox" id="spM" checked style="width:auto;min-height:0"> Avvisa il cliente in chat</label>
        <div class="tr-ft"><button type="button" class="chip" data-a="x">Annulla</button><button type="button" class="btn" data-a="save">Salva protocollo</button></div></div>`;
    };
    const sync = () => {
      o.querySelectorAll('[data-f]').forEach(x => { P.items[+x.dataset.k][x.dataset.f] = x.value; });
      P.items.forEach(i => { if (i.qty && i.unit) { const tot = i.per && +i.qty && +i.per ? ` = ${(+i.qty * +i.per).toLocaleString('it-IT')} UI` : ''; i.dose = `${i.qty} ${i.unit}${i.per ? ` (${(+i.per).toLocaleString('it-IT')} UI a ${i.unit === 'gocce' ? 'goccia' : 'unità'})` : ''}${tot}`; } });
      P.note = o.querySelector('#spN').value; P.start = o.querySelector('#spS').value || P.start;
      const nw = Math.max(1, Math.min(52, parseInt(o.querySelector('#spW').value) || 1)); if (nw !== P.nweeks) P.nweeks = nw;
      recalc(P, true);
    };
    draw();
    o.addEventListener('change', async e => {
      const t = e.target;
      if (t.dataset.pk) { sync(); const i = P.items[+t.dataset.pk]; if (t.value === 'new') { const d = await PROG.editor('supp', null); i.prog = d && d.id ? d.id : ''; } else i.prog = t.value; i.weeks = null; recalc(P); return draw(); }
      if (t.dataset.c) { const [r, k] = t.dataset.c.split(':').map(Number); P.items[r].weeks[k] = { ...P.items[r].weeks[k], dose: t.value, man: true }; return; }
      if (t.id === 'spW') { sync(); draw(); }
    });
    o.addEventListener('click', async e => {
      const b = e.target.closest('[data-a],[data-rm]'); if (e.target === o) return o.remove(); if (!b) return;
      if (b.dataset.rm) { sync(); P.items.splice(+b.dataset.rm, 1); return draw(); }
      const a = b.dataset.a;
      if (a === 'x') return o.remove();
      if (a === 'add') { sync(); P.items.push({ name: '', dose: '', timing: '', why: '' }); recalc(P, true); return draw(); }
      if (a === 'wp' || a === 'wm') { sync(); P.nweeks = Math.max(1, P.nweeks + (a === 'wp' ? 1 : -1)); recalc(P, true); return draw(); }
      if (a === 'save') {
        sync(); P.items = P.items.filter(i => i.name.trim()); if (!P.items.length) return toast('Aggiungi almeno un integratore');
        b.disabled = true;
        const { error: er } = await sb.from('supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
        if (er) { b.disabled = false; toast('Non salvato: ' + er.message); return; }
        if (o.querySelector('#spM').checked) await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho aggiornato il protocollo di integrazione${P.nweeks > 1 ? ' (' + P.nweeks + ' settimane)' : ''}: ${P.items.map(i => i.name).join(', ')}. Lo trovi nella sezione Integrazione.` });
        o.remove(); toast('Protocollo salvato'); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid } }));
      }
    });
  }
  window.suppEditor = suppEditor;

  /* ---- vista cliente ---- */
  const box = $('supps'); const view = $('v-integrazione');
  let orig = null;
  async function client() {
    const { sb, me, prof } = dc();
    if (!box || !view) return;
    if (orig == null) orig = box.innerHTML;
    if (!me || !prof || prof.role !== 'client') { if (window.PLANTAB) PLANTAB.unsw(box); box.innerHTML = orig; const dm = view.querySelector('.demo'); if (dm) dm.hidden = false; return; }
    const { data } = await sb.from('supp_plans').select('plan,updated_at').eq('client_id', me.id).maybeSingle();
    if (window.PLANTAB) PLANTAB.sw(box, { kind: 'supp', cid: me.id, ver: (data || {}).updated_at || '' }); // «Elenco | Tabella» (plantab.js)
    if (!data) return;
    const P = data.plan, k = PROG.wkSel('supp', P.start, P.nweeks || 1);
    const dm = view.querySelector('.demo'); if (dm) dm.hidden = true;
    if (P.off) { last = null; box.innerHTML = '<h2>Integrazione</h2><p class="note">Al momento non hai un protocollo attivo: il coach ha concluso il precedente. Lo trovi nello storico del tuo percorso, nella Mappa strategica.</p>'; return; }
    if (window.LOOK) { last = data; return paint(); }
    box.innerHTML = `<h2>${esc(String(P.name || '').trim() || 'Il tuo protocollo')}</h2>${stLine(P)}${P.nweeks > 1 ? PROG.wkBar('supp', P.start, P.nweeks) : ''}
      ${(P.items || []).map(i => { const w = (i.weeks && i.weeks[k]) || i; const nx = i.weeks && i.weeks[k + 1] && i.weeks[k + 1].dose !== w.dose ? i.weeks[k + 1] : null; const lk = i.link || (String(i.why || '').match(/https?:\/\/[^\s"<>]+/) || [])[0] || '', wy = String(i.why || '').replace(/(Link:\s*)?https?:\/\/[^\s"<>]+/g, '').trim();
        return `<div style="padding:12px 0;border-bottom:1px solid var(--line);display:flex;gap:12px;align-items:flex-start">${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="width:76px;height:76px;border-radius:12px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none" onerror="this.remove()">` : ''}<div style="flex:1;min-width:0"><b>${esc(i.name)}</b>${i.brand ? ' · ' + esc(i.brand) : ''}${i.variant ? ' · ' + esc(i.variant) : ''} · ${esc(w.dose)}<br><span class="note">${esc(w.timing || i.timing || '')}</span>${wy ? `<br><small>${esc(wy)}</small>` : ''}${lk ? `<br><a class="chip" href="${esc(lk)}" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px">Vedi il prodotto</a>` : ''}${(i.alts || []).length ? `<div style="margin-top:6px"><small class="note">Puoi usare anche:</small>${i.alts.map(y => `<div style="display:flex;gap:8px;align-items:center;margin-top:4px">${y.img ? `<img src="${esc(y.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="width:32px;height:32px;border-radius:8px;object-fit:contain;background:#fff;border:1px solid var(--line)" onerror="this.remove()">` : ''}<span style="font-size:14px"><b>${esc(y.name)}</b>${y.brand ? ' · ' + esc(y.brand) : ''}${y.dose ? ' · ' + esc(y.dose) : ''}${y.link ? ` · <a href="${esc(y.link)}" target="_blank" rel="noopener">Vedi il prodotto</a>` : ''}</span></div>`).join('')}</div>` : ''}${nx ? `<br><small style="color:var(--blu)">Dalla prossima settimana: ${esc(nx.dose)}</small>` : ''}</div></div>`; }).join('')}
      ${P.note ? `<p class="note">${esc(P.note)}</p>` : ''}`;
  }
  let last = null;
  // riga di stato: programmato (inizio futuro), in corso con fase, concluso
  const stLine = P => { if (!window.PROG || !PROG.planInfo) return ''; const i = PROG.planInfo(P.start, P.nweeks || 1), ph = PROG.suppPhase(P, Math.max(i.wk, 0));
    return `<p class="note" style="margin:2px 0 8px">${i.state === 'future' ? `📅 Protocollo programmato: inizia il ${i.startLbl} (${i.inDays === 1 ? 'domani' : 'tra ' + i.inDays + ' giorni'}), ${i.n} settimane. Qui sotto l'anteprima della settimana 1.` : i.state === 'done' ? `Programma concluso il ${i.endLbl}: qui sotto l'ultima settimana.` : `${i.label}${ph ? ' · Fase: ' + ph : ''}`}</p>`; };
  // vista a finestrelle (look.js): integratori della settimana scelta, modalità scelta dal cliente
  function paint() {
    if (!last || !box) return; const P = last.plan, k = PROG.wkSel('supp', P.start, P.nweeks || 1);
    const I = (P.items || []).map(i => { const w = (i.weeks && i.weeks[k]) || i; const nx = i.weeks && i.weeks[k + 1] && i.weeks[k + 1].dose !== w.dose ? i.weeks[k + 1] : null; return { i, w, nx }; });
    const side = box.parentElement && box.parentElement.querySelector('#adh'); if (side) { side.closest('.c').hidden = true; box.classList.remove('s7'); box.classList.add('s12', 'lkBare'); }
    box.innerHTML = LOOK.supps(I, `<h2 style="margin-bottom:6px">${esc(String(P.name || '').trim() || 'Il tuo protocollo')}</h2>${stLine(P)}${P.nweeks > 1 ? PROG.wkBar('supp', P.start, P.nweeks) : ''}`) + (P.note ? `<p class="note">${esc(P.note)}</p>` : '');
  }
  window.__suppView = () => { client().catch(() => {}); }; // ricarica dal database: assegnazioni e rimozioni del coach arrivano subito
  addEventListener('dc-auth', () => { client().catch(() => {}); });
  addEventListener('dc-week', e => { if (e.detail.key === 'supp') client().catch(() => {}); });
  if (box) box.setAttribute('data-wkarea', '');
  if (window.DC) client().catch(() => {});
})();
