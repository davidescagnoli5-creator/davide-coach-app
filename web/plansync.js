/* r377: Invio diretto di ogni programma (allenamento, alimentazione, integrazione) a uno o più clienti,
   visibilità costante di a chi è stato assegnato ogni programma e sincronizzazione automatica delle modifiche
   verso tutti i clienti che condividono lo stesso programma (via shared_id nel JSON, zero modifiche schema DB). */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 4000); } };
  const clone = x => JSON.parse(JSON.stringify(x));
  const newSid = () => 'sh_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);

  if (!document.getElementById('psyncCss')) {
    const st = document.createElement('style'); st.id = 'psyncCss';
    st.textContent = `
.psyWho{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0 4px;padding:4px 10px;border-radius:99px;background:var(--ice,#eef5ff);border:1px solid var(--line,#dce3ee);font-size:12.5px;font-weight:600;color:inherit;cursor:pointer}
.psyWho:hover{border-color:var(--blu,#1572e8)}
.psyOv{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:2147460000;display:flex;align-items:center;justify-content:center;padding:12px}
.psyBx{background:var(--bg,#fff);color:var(--tx,#0b0d12);border-radius:18px;padding:16px;width:100%;max-width:520px;max-height:86vh;display:flex;flex-direction:column;gap:10px;overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.3);box-sizing:border-box}
.psyBx h2{margin:0;font-size:19px}
.psyList{display:grid;gap:6px;max-height:42vh;overflow:auto;border:1px solid var(--line,#dce3ee);border-radius:12px;padding:8px}
.psyList label{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;cursor:pointer;font-weight:600;font-size:14px}
.psyList label:hover{background:var(--ice,#eef5ff)}
.psyList input[type=checkbox]{width:18px;height:18px;flex:none}
.psyFt{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:flex-end;margin-top:4px}
.psyRow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--line,#dce3ee);border-radius:12px}
`;
    document.head.appendChild(st);
  }

  // Cache leggera degli assegnatari per shared_id: { workout: Map<sid, [{cid,name}]>, meal: Map, supp: Map }
  const CACHE = { workout: new Map(), meal: new Map(), supp: new Map(), names: new Map(), at: 0, loading: null };

  async function refreshCache(force) {
    const { sb, me, prof } = dc();
    if (!sb || !me || !prof || prof.role !== 'pro') return;
    if (!force && Date.now() - CACHE.at < 25000 && CACHE.at > 0) return;
    if (CACHE.loading) return CACHE.loading;
    CACHE.loading = (async () => {
      try {
        const [pr, wk, ml, sp] = await Promise.all([
          sb.from('profiles').select('id,name').eq('pro_id', me.id).eq('role', 'client'),
          sb.from('workouts').select('id,client_id,cycle,archived').eq('pro_id', me.id).or('archived.is.null,archived.eq.false').limit(1500),
          sb.from('meal_plans').select('client_id,plan').eq('pro_id', me.id).limit(500),
          sb.from('supp_plans').select('client_id,plan').eq('pro_id', me.id).limit(500)
        ]);
        CACHE.names.clear();
        ((pr && pr.data) || []).forEach(c => CACHE.names.set(c.id, c.name || 'Cliente'));
        CACHE.workout.clear(); CACHE.meal.clear(); CACHE.supp.clear();
        const add = (map, sid, cid) => {
          if (!sid || !cid) return;
          const arr = map.get(sid) || [];
          if (!arr.some(x => x.cid === cid)) arr.push({ cid, name: CACHE.names.get(cid) || 'Cliente' });
          map.set(sid, arr);
        };
        ((wk && wk.data) || []).forEach(w => { const sid = w.cycle && w.cycle.shared_id; if (sid) add(CACHE.workout, sid, w.client_id); });
        ((ml && ml.data) || []).forEach(m => { const sid = m.plan && m.plan.shared_id; if (sid) add(CACHE.meal, sid, m.client_id); });
        ((sp && sp.data) || []).forEach(s => { const sid = s.plan && s.plan.shared_id; if (sid) add(CACHE.supp, sid, s.client_id); });
        CACHE.at = Date.now();
        updateDomBadges();
      } catch (e) {}
      CACHE.loading = null;
    })();
    return CACHE.loading;
  }

  function listOf(kind, sid, fallbackName, fallbackCid) {
    const arr = (sid && CACHE[kind] && CACHE[kind].get(sid)) ? CACHE[kind].get(sid).slice() : [];
    if (fallbackName && !arr.some(x => (fallbackCid && x.cid === fallbackCid) || x.name === fallbackName)) {
      arr.unshift({ cid: fallbackCid || '', name: fallbackName });
    }
    return arr;
  }

  function formatWho(list) {
    if (!list.length) return 'Nessun cliente assegnato';
    if (list.length === 1) return list[0].name;
    if (list.length === 2) return `${list[0].name}, ${list[1].name}`;
    return `${list[0].name}, ${list[1].name} (+${list.length - 2})`;
  }

  function badgeHtml(kind, sid, fallbackName, fallbackCid, extraAttr) {
    const list = listOf(kind, sid, fallbackName, fallbackCid);
    const lbl = formatWho(list);
    const synced = sid && list.length > 1 ? ' · aggiorna tutti in automatico' : '';
    return `<button type="button" class="psyWho" data-psy-kind="${esc(kind)}" data-psy-sid="${esc(sid || '')}" data-psy-fb="${esc(fallbackName || '')}" data-psy-cid="${esc(fallbackCid || '')}" ${extraAttr || ''} title="Vedi o gestisci i clienti a cui è assegnato questo programma">👥 Assegnato a: <b>${esc(lbl)}</b>${synced ? `<small style="opacity:.75">${synced}</small>` : ''}</button>`;
  }

  function updateDomBadges() {
    document.querySelectorAll('.psyWho[data-psy-sid]').forEach(el => {
      const sid = el.dataset.psySid, kind = el.dataset.psyKind;
      if (!sid || !kind) return;
      const list = listOf(kind, sid, el.dataset.psyFb, el.dataset.psyCid);
      const synced = list.length > 1 ? ' · aggiorna tutti in automatico' : '';
      el.innerHTML = `👥 Assegnato a: <b>${esc(formatWho(list))}</b>${synced ? `<small style="opacity:.75">${synced}</small>` : ''}`;
    });
  }

  function wkSid(W) {
    const w = (W || []).find(x => x && x.cycle && x.cycle.shared_id);
    return w ? w.cycle.shared_id : '';
  }

  function wkAssignedHtml(W, whoName, gKey) {
    refreshCache(false);
    const sid = wkSid(W);
    const cid = (W && W[0] && W[0].client_id) || '';
    const nm = whoName || (cid && CACHE.names.get(cid)) || '';
    return badgeHtml('workout', sid, nm, cid, gKey ? `data-gwho="${esc(gKey)}"` : '');
  }

  function planAssignedHtml(kind, plan, clientName, cid) {
    refreshCache(false);
    const sid = (plan && plan.shared_id) || '';
    return badgeHtml(kind, sid, clientName || '', cid || '');
  }

  // Modale di selezione clienti per inviare/assegnare un programma a chiunque
  async function pickClientsModal(title, subtitle, excludeCid) {
    const { sb, me } = dc();
    const r = await sb.from('profiles').select('id,name').eq('pro_id', me.id).eq('role', 'client').order('name');
    const clients = (r.data || []).filter(c => c.id !== excludeCid);
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'psyOv'; o.setAttribute('data-keep-open', '');
      o.innerHTML = `<div class="psyBx" role="dialog" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>
        <p class="note" style="margin:0">${esc(subtitle)}</p>
        <input type="search" id="psyQ" placeholder="Cerca cliente per nome…" aria-label="Cerca cliente">
        <div class="psyList" id="psyL">${clients.length ? clients.map(c => `<label data-nm="${esc(String(c.name || '').toLowerCase())}"><input type="checkbox" value="${esc(c.id)}"><span>${esc(c.name || 'Cliente')}</span></label>`).join('') : '<p class="note">Nessun altro cliente disponibile.</p>'}</div>
        <label style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600"><input type="checkbox" id="psyDraft" checked><span>Salva in <b>Bozza</b> per i clienti scelti (non visibile finché non la invii)</span></label>
        <label style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600"><input type="checkbox" id="psySync" checked><span>Collega per <b>aggiornamento automatico</b>: ogni futura modifica arriverà anche a loro</span></label>
        <div class="psyFt"><button type="button" class="chip" data-psy-x>Annulla</button><button type="button" class="btn" id="psyGo" disabled>Assegna (0)</button></div>
      </div>`;
      document.body.appendChild(o);
      const go = o.querySelector('#psyGo'), q = o.querySelector('#psyQ'), L = o.querySelector('#psyL');
      const selected = () => [...L.querySelectorAll('input:checked')].map(i => ({ id: i.value, name: i.nextElementSibling.textContent }));
      const upd = () => { const n = selected().length; go.disabled = !n; go.textContent = `Assegna (${n})`; };
      L.addEventListener('change', upd);
      q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); L.querySelectorAll('label').forEach(lb => { lb.hidden = !!v && !lb.dataset.nm.includes(v); }); });
      const close = v => { o.remove(); res(v); };
      o.addEventListener('click', e => {
        if (e.target === o || e.target.closest('[data-psy-x]')) return close(null);
        if (e.target.closest('#psyGo')) return close({ targets: selected(), draft: o.querySelector('#psyDraft').checked, link: o.querySelector('#psySync').checked });
      });
    });
  }

  // Rimpiazza il nome del cliente nel titolo standard "... | Nome Cliente - Mese Anno" se presente
  function renameForClient(origName, oldClientName, newClientName) {
    let s = String(origName || '');
    if (oldClientName && newClientName && s.includes(oldClientName)) return s.split(oldClientName).join(newClientName);
    return s;
  }

  async function assignWorkout(g, opts) {
    const { sb, me } = dc(); if (!sb || !me || !g || !g.W || !g.W.length) return;
    const srcCid = g.W[0].client_id;
    const oldName = CACHE.names.get(srcCid) || '';
    const pick = await pickClientsModal(
      'Invia programma di allenamento',
      `Scegli uno o più clienti a cui assegnare questo programma (${g.W.length} ${g.W.length === 1 ? 'scheda' : 'schede'}).`,
      srcCid
    );
    if (!pick || !pick.targets.length) return;
    const sid = pick.link ? (wkSid(g.W) || newSid()) : '';
    try {
      // Se collegato, segna shared_id e shared_slot anche sulle schede sorgente
      if (sid) {
        for (let i = 0; i < g.W.length; i++) {
          const w = g.W[i];
          const cyc = Object.assign({}, w.cycle || {}, { shared_id: sid, shared_slot: (w.cycle && w.cycle.shared_slot != null) ? w.cycle.shared_slot : i });
          if (!w.cycle || w.cycle.shared_id !== sid || w.cycle.shared_slot !== cyc.shared_slot) {
            await sb.from('workouts').update({ cycle: cyc }).eq('id', w.id);
            w.cycle = cyc;
          }
        }
      }
      const rows = [];
      pick.targets.forEach(t => {
        g.W.forEach((w, i) => {
          const cyc = clone(w.cycle || {});
          if (sid) { cyc.shared_id = sid; cyc.shared_slot = (w.cycle && w.cycle.shared_slot != null) ? w.cycle.shared_slot : i; }
          else { delete cyc.shared_id; delete cyc.shared_slot; }
          if (pick.draft) { cyc.st = 'draft'; cyc.by = 'coach'; }
          else { cyc.st = 'sent'; }
          rows.push({
            pro_id: me.id, client_id: t.id,
            name: renameForClient(w.name, oldName, t.name),
            note: w.note || '', items: clone(w.items || []),
            weeks: w.weeks || 1, start_date: w.start_date || null,
            pos: w.pos || i, archived: !!pick.draft, cycle: cyc
          });
        });
      });
      const ins = await sb.from('workouts').insert(rows).select('id');
      if (ins.error) throw ins.error;
      await refreshCache(true);
      if (opts && opts.reload) await opts.reload();
      toast(`Programma assegnato a ${pick.targets.length} ${pick.targets.length === 1 ? 'cliente' : 'clienti'}${pick.draft ? ' (in Bozza)' : ''}${sid ? ' · aggiornamenti automatici attivi' : ''}`);
    } catch (e) {
      toast('Assegnazione non riuscita: ' + (e.message || e));
    }
  }

  async function assignPlan(kind, srcPlan, srcCid, opts) {
    const { sb, me } = dc(); if (!sb || !me || !srcPlan) return;
    const isMeal = kind === 'meal';
    const table = isMeal ? 'meal_plans' : 'supp_plans';
    const oldName = CACHE.names.get(srcCid) || '';
    const pick = await pickClientsModal(
      isMeal ? 'Invia piano alimentare' : 'Invia piano di integrazione',
      `Scegli uno o più clienti a cui assegnare «${srcPlan.name || (isMeal ? 'Piano alimentare' : 'Protocollo integrazione')}».`,
      srcCid
    );
    if (!pick || !pick.targets.length) return;
    const sid = pick.link ? (srcPlan.shared_id || newSid()) : '';
    try {
      if (sid && srcPlan.shared_id !== sid && srcCid) {
        srcPlan.shared_id = sid;
        await sb.from(table).update({ plan: srcPlan, updated_at: new Date().toISOString() }).eq('client_id', srcCid).eq('pro_id', me.id);
      }
      const now = new Date().toISOString();
      for (const t of pick.targets) {
        const copy = clone(srcPlan);
        copy.name = renameForClient(copy.name, oldName, t.name);
        if (sid) copy.shared_id = sid; else delete copy.shared_id;
        if (pick.draft) {
          // Salva in plan_drafts se disponibile, altrimenti in bozza con flag off
          const dr = await sb.from('plan_drafts').insert({ pro_id: me.id, client_id: t.id, kind, status: 'draft', by: 'coach', plan: copy });
          if (dr.error) { copy.off = 1; await sb.from(table).upsert({ client_id: t.id, pro_id: me.id, plan: copy, updated_at: now }, { onConflict: 'client_id' }); }
        } else {
          delete copy.off;
          const up = await sb.from(table).upsert({ client_id: t.id, pro_id: me.id, plan: copy, updated_at: now }, { onConflict: 'client_id' });
          if (up.error) throw up.error;
        }
      }
      await refreshCache(true);
      if (opts && opts.reload) await opts.reload();
      toast(`${isMeal ? 'Piano alimentare' : 'Protocollo integrazione'} assegnato a ${pick.targets.length} ${pick.targets.length === 1 ? 'cliente' : 'clienti'}${pick.draft ? ' (in Bozza)' : ''}${sid ? ' · aggiornamenti automatici attivi' : ''}`);
    } catch (e) {
      toast('Assegnazione non riuscita: ' + (e.message || e));
    }
  }

  // Propagazione automatica delle modifiche quando il coach modifica un programma condiviso
  async function syncWorkout(savedW) {
    const { sb, me, prof } = dc();
    if (!sb || !me || !prof || prof.role !== 'pro' || !savedW || !savedW.cycle || !savedW.cycle.shared_id) return 0;
    const sid = savedW.cycle.shared_id, slot = savedW.cycle.shared_slot;
    try {
      const r = await sb.from('workouts').select('id,client_id,name,cycle,archived').eq('pro_id', me.id).neq('id', savedW.id).limit(1000);
      if (r.error || !r.data) return 0;
      const peers = r.data.filter(x => x.cycle && x.cycle.shared_id === sid && (slot == null || x.cycle.shared_slot === slot));
      if (!peers.length) return 0;
      const now = new Date().toISOString();
      let ok = 0;
      for (const p of peers) {
        const up = {
          note: savedW.note || '',
          items: clone(savedW.items || []),
          weeks: savedW.weeks || 1,
          updated_at: now
        };
        const u = await sb.from('workouts').update(up).eq('id', p.id);
        if (!u.error) ok++;
      }
      if (ok) toast(`✓ Modifiche sincronizzate automaticamente su ${ok} ${ok === 1 ? 'altro cliente' : 'altri clienti'}`);
      return ok;
    } catch (e) { return 0; }
  }

  async function syncPlan(kind, savedPlan, srcCid) {
    const { sb, me, prof } = dc();
    if (!sb || !me || !prof || prof.role !== 'pro' || !savedPlan || !savedPlan.shared_id) return 0;
    const sid = savedPlan.shared_id, table = kind === 'meal' ? 'meal_plans' : 'supp_plans';
    const srcName = CACHE.names.get(srcCid) || '';
    try {
      const r = await sb.from(table).select('client_id,plan').eq('pro_id', me.id).neq('client_id', srcCid).limit(500);
      if (r.error || !r.data) return 0;
      const peers = r.data.filter(x => x.plan && x.plan.shared_id === sid);
      if (!peers.length) return 0;
      const now = new Date().toISOString();
      let ok = 0;
      for (const p of peers) {
        const next = clone(savedPlan);
        const targetName = CACHE.names.get(p.client_id) || '';
        next.name = renameForClient(savedPlan.name, srcName, targetName);
        if (p.plan && p.plan.off) next.off = p.plan.off;
        const u = await sb.from(table).update({ plan: next, updated_at: now }).eq('client_id', p.client_id).eq('pro_id', me.id);
        if (!u.error) ok++;
      }
      if (ok) toast(`✓ ${kind === 'meal' ? 'Piano alimentare' : 'Integrazione'} aggiornato automaticamente per altri ${ok} ${ok === 1 ? 'cliente' : 'clienti'}`);
      return ok;
    } catch (e) { return 0; }
  }

  // Finestrella che mostra tutti i clienti assegnati al programma (con opzione scollega)
  async function showAssigned(kind, sid, fallbackName, fallbackCid) {
    await refreshCache(true);
    const list = listOf(kind, sid, fallbackName, fallbackCid);
    const o = document.createElement('div'); o.className = 'psyOv'; o.setAttribute('data-keep-open', '');
    o.innerHTML = `<div class="psyBx" role="dialog" aria-label="Clienti assegnati">
      <h2>👥 Clienti assegnati (${list.length})</h2>
      <p class="note" style="margin:0">${sid && list.length > 1 ? 'Questo programma è collegato: le modifiche che salvi arrivano in automatico a tutti i clienti elencati qui sotto.' : 'Questo programma è assegnato a questo cliente. Usa «Invia a altri clienti» per condividerlo con altre persone.'}</p>
      <div style="display:grid;gap:8px">${list.map(x => `<div class="psyRow"><b>${esc(x.name)}</b>${sid && list.length > 1 && x.cid ? `<button type="button" class="chip" data-psy-unlink="${esc(x.cid)}">Scollega copia</button>` : '<span class="note">Assegnato</span>'}</div>`).join('')}</div>
      <div class="psyFt"><button type="button" class="btn" data-psy-x>Chiudi</button></div>
    </div>`;
    document.body.appendChild(o);
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-psy-x]')) return o.remove();
      const u = e.target.closest('[data-psy-unlink]');
      if (u && sid) {
        u.disabled = true;
        const cid = u.dataset.psyUnlink, { sb, me } = dc();
        try {
          if (kind === 'workout') {
            const r = await sb.from('workouts').select('id,cycle').eq('pro_id', me.id).eq('client_id', cid);
            for (const w of (r.data || []).filter(x => x.cycle && x.cycle.shared_id === sid)) {
              const cyc = clone(w.cycle); delete cyc.shared_id; delete cyc.shared_slot;
              await sb.from('workouts').update({ cycle: cyc }).eq('id', w.id);
            }
          } else {
            const tbl = kind === 'meal' ? 'meal_plans' : 'supp_plans';
            const r = await sb.from(tbl).select('plan').eq('pro_id', me.id).eq('client_id', cid).maybeSingle();
            if (r.data && r.data.plan) {
              const pl = clone(r.data.plan); delete pl.shared_id;
              await sb.from(tbl).update({ plan: pl }).eq('pro_id', me.id).eq('client_id', cid);
            }
          }
          await refreshCache(true);
          toast('Copia scollegata: le future modifiche non la aggiorneranno più');
          o.remove();
        } catch (err) { u.disabled = false; toast('Non riuscito: ' + (err.message || err)); }
      }
    });
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('.psyWho');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    showAssigned(b.dataset.psyKind, b.dataset.psySid, b.dataset.psyFb, b.dataset.psyCid);
  });

  window.PLANSYNC = { refreshCache, wkAssignedHtml, planAssignedHtml, assignWorkout, assignPlan, syncWorkout, syncPlan, showAssigned };
})();
