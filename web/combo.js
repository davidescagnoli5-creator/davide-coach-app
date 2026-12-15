/* Progressioni integrate: alimentazione + integrazione + allenamento nello stesso percorso a settimane.
   Salvate in progressions con kind 'combo' (step 27). rule = { weeks, meal:{prog,tpl}, supp:{tpl,prog,items:{nome:prog}}, wk:{tpl,prog}, note }.
   "Applica" scrive piano alimentare, protocollo e schede del cliente; poi il coach li ritocca dagli editor di sempre. */
(function () {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o ?? null));
  const toast = m => (window.toast ? window.toast(m) : alert(m));
  const key = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const P = () => window.PROG;
  const list = () => (P() ? P().list() : []).filter(p => p.kind === 'combo');
  let TPL = null;
  async function tpls(force) {
    if (TPL && !force) return TPL; const { sb, me } = dc(); if (!sb || !me) return { plan: [], supp: [], wk: [] };
    const [n, w] = await Promise.all([sb.from('nutrition_templates').select('id,kind,name,folder,data').eq('pro_id', me.id).in('kind', ['plan', 'supp']).order('name'), sb.from('workout_templates').select('id,kind,name,folder,data').eq('pro_id', me.id).order('name')]); if (w && w.data) w.data = w.data.filter(x => !(x.data && x.data.cyc));
    const N = n.data || []; TPL = { plan: N.filter(t => t.kind === 'plan'), supp: N.filter(t => t.kind === 'supp'), wk: w.data || [] }; return TPL;
  }
  const tName = (L, id) => { const t = (L || []).find(x => +x.id === +id); return t ? t.name : 'modello scelto'; };
  const pName = id => { if (typeof id === 'string' && id.startsWith('pre:')) return ''; const p = id && P() ? P().byId(id) : null; return p ? p.name : ''; };
  const pN = (kind, id) => { if (typeof id === 'string' && id.startsWith('pre:')) return ((P().PRESETS[kind] || [])[+id.slice(4)] || {}).name || ''; return pName(id); };
  function describe(r, T) {
    r = r || {}; const m = r.meal || {}, s = r.supp || {}, w = r.wk || {}; T = T || TPL || {};
    return [`${r.weeks || 8} settimane`,
      `alimentazione: ${pN('meal', m.prog) || 'stesse calorie'}${m.tpl ? ' su «' + tName(T.plan, m.tpl) + '»' : ''}`,
      `integrazione: ${s.tpl ? '«' + tName(T.supp, s.tpl) + '»' : 'protocollo attuale'}${pN('supp', s.prog) ? ', ' + pN('supp', s.prog) : ''}${Object.keys(s.items || {}).length ? ', ' + Object.keys(s.items).length + ' con progressione propria' : ''}${(s.add || []).length ? ', + ' + s.add.map(x => x.name).join(', ') : ''}`,
      `allenamento: ${w.tpl ? '«' + tName(T.wk, w.tpl) + '»' : 'schede attuali'}${pN('exercise', w.prog) ? ', ' + pN('exercise', w.prog) : ''}`].join(' · ');
  }

  /* ---------- editor ---------- */
  function editor(p) {
    return new Promise(async done => {
      const T = await tpls(true); try { await P().load(true); } catch (x) {}
      const C = p ? clone(p) : { kind: 'combo', name: '', rule: { weeks: 8, meal: {}, supp: {}, wk: {} } };
      const R = C.rule; R.meal = R.meal || {}; R.supp = R.supp || {}; R.wk = R.wk || {}; R.supp.items = R.supp.items || {};
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      const progSel = (kind, path, val, none) => { const L = P().list().filter(x => x.kind === kind), PR = (P().PRESETS[kind] || []).filter(x => !L.some(y => y.name === x.name));
        return `<select data-c="${path}"><option value="">${esc(none)}</option>${L.length ? `<optgroup label="Le tue progressioni">${L.map(x => `<option value="${x.id}" ${+val === +x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>` : ''}${PR.length ? `<optgroup label="Pronte da usare">${PR.map(x => `<option value="pre:${(P().PRESETS[kind] || []).indexOf(x)}" ${val === 'pre:' + (P().PRESETS[kind] || []).indexOf(x) ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>` : ''}</select>`; };
      const mk = (kind, path) => `<button type="button" class="chip cbMk" data-mk="${kind}|${path}">+ Crea da zero</button>`;
      const addH = () => (R.supp.add || []).map((x, k) => `<div class="cbI"><div class="cbIh">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="ic">💊</span>'}<label style="flex:1;min-width:0">Integratore${x.brand ? ' · ' + esc(x.brand) : ''}<input type="text" data-ai="${k}:name" value="${esc(x.name)}" placeholder="es. Vitamina D3"></label><button type="button" class="chip" data-apk="${k}">🔎 ${x.name ? 'Cambia' : 'Scegli'}</button><button type="button" class="tr-x" data-ard="${k}" aria-label="Togli">×</button></div><div class="tr-row"><label style="flex:1 1 90px">Dose<input type="text" data-ai="${k}:dose" value="${esc(x.dose || '')}" placeholder="2000 UI"></label><label style="flex:1 1 140px">Quando<input type="text" data-ai="${k}:timing" value="${esc(x.timing || '')}" placeholder="a colazione"></label></div>
          ${(x.steps || []).map((st, j) => `<div class="tr-row cbSt"><label style="flex:0 1 110px">Dalla settimana<input type="text" data-as="${k}:${j}:w" value="${esc(st.w)}" inputmode="numeric"></label><label style="flex:1 1 100px">Dose<input type="text" data-as="${k}:${j}:dose" value="${esc(st.dose || '')}"></label><button type="button" class="tr-x" data-asr="${k}:${j}" aria-label="Togli">×</button></div>`).join('')}<button type="button" class="lnk" data-asa="${k}">+ Cambio di dose in una settimana</button></div>`).join('');
      const tplSel = (L, path, val, none) => `<select data-c="${path}"><option value="">${esc(none)}</option>${L.map(t => `<option value="${t.id}" ${+val === +t.id ? 'selected' : ''}>${esc(t.name)}${t.folder ? ' · ' + esc(t.folder) : ''}</option>`).join('')}</select>`;
      const draw = () => { const sc = o.querySelector('.tr-bx'), y = sc ? sc.scrollTop : 0, oy = o.scrollTop; draw0(); const s2 = o.querySelector('.tr-bx'); if (s2) s2.scrollTop = y; o.scrollTop = oy; };
      const draw0 = () => {
        const st = R.supp.tpl ? (T.supp.find(t => +t.id === +R.supp.tpl) || {}).data : null;
        o.innerHTML = `<div class="tr-bx cbEd"><h2>${p ? 'Modifica' : 'Nuova'} progressione integrata</h2>
          <p class="note" style="margin-top:0">Alimentazione, integrazione e allenamento partono insieme e cambiano settimana per settimana. Quando la applichi a un cliente scrive il suo piano, il protocollo e le schede: poi li ritocchi per lui.</p>
          <div class="tr-row"><label style="flex:2 1 220px">Nome<input type="text" data-c="name" value="${esc(C.name)}" placeholder="es. Reverse diet + base energia + forza 8 settimane"></label><label style="flex:1 1 120px">Settimane<input type="text" data-c="weeks" value="${esc(R.weeks)}" inputmode="numeric"></label></div>
          <div class="cbS"><h3>🍽️ Alimentazione</h3><div class="tr-row"><label style="flex:1 1 240px">Progressione${progSel('meal', 'meal.prog', R.meal.prog, 'Nessuna: stesse calorie ogni settimana')}${mk('meal', 'meal.prog')}</label><label style="flex:1 1 240px">Piano di partenza${tplSel(T.plan, 'meal.tpl', R.meal.tpl, 'Il piano attuale del cliente')}</label></div></div>
          <div class="cbS"><h3>💊 Integrazione</h3><div class="tr-row"><label style="flex:1 1 240px">Protocollo${tplSel(T.supp, 'supp.tpl', R.supp.tpl, 'Il protocollo attuale del cliente')}</label><label style="flex:1 1 240px">Progressione per tutti gli integratori${progSel('supp', 'supp.prog', R.supp.prog, 'Nessuna: dosi del protocollo')}${mk('supp', 'supp.prog')}</label></div>
            <p class="note" style="margin:10px 0 2px"><b>Integratori aggiunti qui</b> · si sommano al protocollo (o lo diventano se il cliente non ne ha)</p>${addH()}<div class="tr-row">${window.PLANS && PLANS.suppPick ? '<button type="button" class="btn" data-acat>+ Aggiungi integratore</button>' : ''}<button type="button" class="chip" data-aadd>+ Scrivi a mano</button></div>
            ${st && (st.items || []).length ? `<p class="note" style="margin:6px 0 2px">Progressione per singolo integratore (vuoto = come sopra)</p>${st.items.map(i => `<div class="tr-row"><label style="flex:1 1 100%">${esc(i.name)}${i.dose ? ' · ' + esc(i.dose) : ''}${progSel('supp', 'it:' + key(i.name), R.supp.items[key(i.name)], 'Come sopra')}</label></div>`).join('')}` : ''}</div>
          <div class="cbS"><h3>🏋️ Allenamento</h3><div class="tr-row"><label style="flex:1 1 240px">Programma${tplSel(T.wk, 'wk.tpl', R.wk.tpl, 'Le schede attuali del cliente')}</label><label style="flex:1 1 240px">Progressione degli esercizi${progSel('exercise', 'wk.prog', R.wk.prog, 'Quella di ogni esercizio')}${mk('exercise', 'wk.prog')}</label></div></div>
          <label>Nota (solo per te)<input type="text" data-c="note" value="${esc(R.note || '')}" placeholder="es. per chi esce da un dimagrimento lungo"></label>
          <p class="note" id="cbD">${esc(describe(R, T))}</p>
          <div class="tr-ft">${p ? '<button type="button" class="chip" id="cbDel" style="color:var(--tx-err,#c62828)">Elimina</button><span style="flex:1"></span>' : ''}<button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="cbS">Salva</button></div></div>`;
      };
      const set = (path, v) => { if (path === 'name') return C.name = v; if (path === 'note') return v ? R.note = v : delete R.note; if (path === 'weeks') return R.weeks = Math.max(1, Math.min(52, parseInt(v) || 8));
        if (path.startsWith('it:')) { const k = path.slice(3); if (v) R.supp.items[k] = v; else delete R.supp.items[k]; return; }
        const [a, b] = path.split('.'); if (v) R[a][b] = /^\d+$/.test(v) ? +v : v; else delete R[a][b]; };
      draw();
      o.addEventListener('input', e => { const t = e.target;
        if (t.dataset.ai) { const [k, f] = t.dataset.ai.split(':'); R.supp.add[+k][f] = t.value; return; }
        if (t.dataset.as) { const [k, j, f] = t.dataset.as.split(':'); R.supp.add[+k].steps[+j][f] = f === 'w' ? (parseInt(t.value) || 1) : t.value; return; } });
      o.addEventListener('input', e => { const x = e.target.closest('[data-c]'); if (!x || x.tagName === 'SELECT') return; set(x.dataset.c, x.value.trim()); o.querySelector('#cbD').textContent = describe(R, T); });
      o.addEventListener('change', e => { const x = e.target.closest('select[data-c]'); if (!x) return; set(x.dataset.c, x.value); if (x.dataset.c === 'supp.tpl') { R.supp.items = {}; draw(); } else o.querySelector('#cbD').textContent = describe(R, T); });
      o.addEventListener('click', async e => {
        const t = e.target;
        if (t === o || t.closest('[data-x]')) { o.remove(); return done(null); }
        if (t.dataset.mk) { const [kind, path] = t.dataset.mk.split('|'); const d = await P().editor(kind, null); if (d && d.id) { set(path, String(d.id)); } return draw(); }
        if (t.dataset.aadd !== undefined) { (R.supp.add = R.supp.add || []).push({ name: '', dose: '', timing: '', steps: [] }); return draw(); }
        const pk = t.closest('[data-apk]'); if (pk) { const x = R.supp.add[+pk.dataset.apk]; return PLANS.suppPick(y => { Object.assign(x, { name: y.name, brand: y.brand || '', img: y.img || '', link: y.link || '' }); if (!x.dose && y.dose) x.dose = y.dose; if (!x.timing && y.timing) x.timing = y.timing; draw(); }); }
        if (t.closest('[data-acat]')) return PLANS.suppPick(x => { (R.supp.add = R.supp.add || []).push({ name: x.name, brand: x.brand || '', img: x.img || '', link: x.link || '', dose: x.dose || '', timing: x.timing || '', steps: [] }); draw(); });
        if (t.dataset.ard) { R.supp.add.splice(+t.dataset.ard, 1); if (!R.supp.add.length) delete R.supp.add; return draw(); }
        if (t.dataset.asa) { const x = R.supp.add[+t.dataset.asa]; x.steps = x.steps || []; x.steps.push({ w: (x.steps.length ? +x.steps[x.steps.length - 1].w + 1 : 2), dose: x.dose || '' }); return draw(); }
        if (t.dataset.asr) { const [k, j] = t.dataset.asr.split(':').map(Number); R.supp.add[k].steps.splice(j, 1); return draw(); }
        if (t.id === 'cbDel') { if (!confirm('Eliminare la progressione integrata? I piani già applicati ai clienti restano.')) return; try { await P().del(p.id); o.remove(); done({ deleted: true }); } catch (x) { alert(x.message || x); } return; }
        if (t.id !== 'cbS') return;
        if (!C.name.trim()) return alert('Dai un nome alla progressione integrata');
        t.disabled = true;
        try {
          // le progressioni "pronte" scelte qui diventano progressioni salvate, così restano modificabili
          const fix = async (kind, v) => { if (typeof v !== 'string' || !v.startsWith('pre:')) return v; const ps = P().PRESETS[kind][+v.slice(4)]; const d = await P().save({ kind, name: ps.name, rule: clone(ps.rule) }); return d.id; };
          if (R.meal.prog) R.meal.prog = await fix('meal', R.meal.prog); if (R.supp.prog) R.supp.prog = await fix('supp', R.supp.prog); if (R.wk.prog) R.wk.prog = await fix('exercise', R.wk.prog);
          for (const k of Object.keys(R.supp.items)) R.supp.items[k] = await fix('supp', R.supp.items[k]);
          if (R.supp.add) { R.supp.add = R.supp.add.filter(x => String(x.name || '').trim()); if (!R.supp.add.length) delete R.supp.add; }
          const d = await P().save({ id: C.id, kind: 'combo', name: C.name.trim(), rule: R }); o.remove(); done(d);
        } catch (x) { t.disabled = false; alert(/check constraint|kind_check/i.test(x.message || '') ? 'Per salvare le progressioni integrate serve un piccolo aggiornamento del database (step 27). Chiedilo a Claude.' : 'Non salvata: ' + (x.message || x)); }
      });
    });
  }

  /* ---------- applicazione ai clienti ---------- */
  async function applyTo(p, ids, chat, when) {
    const { sb, me } = dc(), R = p.rule || {}, W = Math.max(1, +(when && when.weeks) || +R.weeks || 8), start = (when && when.start) || P().nextMonday(), T = await tpls(), now = new Date().toISOString(), rep = [];
    const rule = id => (id && P().byId(id) || {}).rule || {};
    for (const cid of ids) {
      const done = [];
      // alimentazione
      let mp = R.meal && R.meal.tpl ? (() => { const t = T.plan.find(x => +x.id === +R.meal.tpl); return t ? Object.assign(clone(t.data), { name: (t.data || {}).name || t.name }) : null; })() : null;
      if (!mp) { const r = await sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle(); mp = r.data && r.data.plan ? clone(r.data.plan) : null; }
      if (mp) { delete mp.off; delete mp.offAt; mp.combo = { id: p.id, name: p.name, at: now }; mp.nweeks = W; mp.start = start; if (R.meal && R.meal.prog) mp.prog = R.meal.prog; else delete mp.prog; mp.weeks = P().applyMeal(mp, rule(mp.prog), W);
        const r = await sb.from('meal_plans').upsert({ client_id: cid, pro_id: me.id, plan: mp, updated_at: now }, { onConflict: 'client_id' }); if (r.error) throw r.error; done.push('piano alimentare'); }
      // integrazione
      let sp = R.supp && R.supp.tpl ? (() => { const t = T.supp.find(x => +x.id === +R.supp.tpl); return t ? Object.assign(clone(t.data), { name: (t.data || {}).name || t.name }) : null; })() : null;
      if (!sp) { const r = await sb.from('supp_plans').select('plan').eq('client_id', cid).maybeSingle(); sp = r.data && r.data.plan ? clone(r.data.plan) : null; }
      const ad = ((R.supp || {}).add || []).map(x => { const i = clone(x); if (!(i.steps || []).length) delete i.steps; return i; });
      if (ad.length) { sp = sp || { items: [], note: '' }; sp.items = (sp.items || []).filter(i => !ad.some(a => key(a.name) === key(i.name))).concat(ad); }
      if (sp && (sp.items || []).length) { delete sp.off; delete sp.offAt; sp.combo = { id: p.id, name: p.name, at: now }; const its = (R.supp || {}).items || {};
        sp.items.forEach(i => { const pr = its[key(i.name)] || (i.steps ? null : (R.supp || {}).prog) || i.prog; if (pr) i.prog = pr; });
        const rOf = i => i.steps ? { steps: [{ w: 1, dose: i.dose, timing: i.timing }].concat(i.steps.map(x => ({ w: +x.w || 1, dose: x.dose, timing: x.timing || i.timing }))) } : rule(i.prog);
        const mx = Math.max(W, ...sp.items.map(i => Math.max(0, ...((rOf(i).steps) || []).map(s => +s.w || 0))));
        sp.nweeks = mx; sp.start = start; sp.items.forEach(i => { i.weeks = P().applySupp(i, rOf(i), mx); if (i.steps) { i.weeks.forEach(w => { w.man = true; }); delete i.steps; } });
        const r = await sb.from('supp_plans').upsert({ client_id: cid, pro_id: me.id, plan: sp, updated_at: now }, { onConflict: 'client_id' }); if (r.error) throw r.error; done.push('integrazione'); }
      // allenamento
      const wp = (R.wk || {}).prog, items = L => (L || []).map(i => { const it = clone(i); if (wp) it.prog = wp; it.weeks = P().applyEx(it, rule(it.prog), W); return it; });
      if (R.wk && R.wk.tpl) { const t = T.wk.find(x => +x.id === +R.wk.tpl);
        if (t) { const d = t.data || {}, ws = t.kind === 'program' ? (d.workouts || []).map(w => ({ name: t.name + ' · ' + w.name, items: w.items || [], note: d.note || '' })) : [{ name: t.name, items: d.items || [], note: '' }];
          // le schede precedenti escono dalle attive ma restano nello storico (il coach può rimetterle o eliminarle da Piani e storico)
          const old = await sb.from('workouts').select('id').eq('client_id', cid).eq('pro_id', me.id).or('archived.is.null,archived.eq.false');
          if ((old.data || []).length) { const a = await sb.from('workouts').update({ archived: true }).eq('client_id', cid).eq('pro_id', me.id).or('archived.is.null,archived.eq.false'); if (a.error) throw a.error; done.push(old.data.length === 1 ? 'scheda precedente archiviata' : old.data.length + ' schede precedenti archiviate'); }
          const r = await sb.from('workouts').insert(ws.map((w, k) => ({ pro_id: me.id, client_id: cid, name: w.name.slice(0, 200), note: w.note, items: items(w.items), weeks: W, start_date: start, pos: k }))); if (r.error) throw r.error; done.push(ws.length === 1 ? 'una scheda' : ws.length + ' schede'); } }
      else if (wp) { const r = await sb.from('workouts').select('id,items').eq('client_id', cid).eq('pro_id', me.id).or('archived.is.null,archived.eq.false');
        for (const w of r.data || []) { const u = await sb.from('workouts').update({ items: items(w.items), weeks: W, start_date: start }).eq('id', w.id); if (u.error) throw u.error; }
        if ((r.data || []).length) done.push((r.data.length === 1 ? 'la scheda' : r.data.length + ' schede') + ' con la progressione'); }
      if (chat && done.length) await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ti ho preparato un percorso di ${W} settimane che parte lunedì ${new Date(start + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}: ${done.join(', ')}. Ogni settimana l'app ti mostra i valori aggiornati.` });
      rep.push({ cid, done });
    }
    dispatchEvent(new CustomEvent('dc-plan')); return { rep, start, W };
  }
  async function apply(p, sel) {
    if (!p) { const L = list(); if (!L.length) { const d = await editor(null); if (!d || !d.id) return; p = d; } else { const ch = await choose(L); if (!ch) return; if (ch === 'new') { const d = await editor(null); if (!d || !d.id) return; p = d; } else p = ch; } }
    const CP = window.COACHPRO; if (!CP || !CP.pickClients) return toast('Apri prima la sezione Clienti');
    try { await CP.load(); } catch (e) {}
    CP.pickClients('Applica «' + p.name + '»', async (ids, chat) => {
      const when = await chooseWhen(p); if (!when) return;
      const { rep, start, W } = await applyTo(p, ids, chat, when);
      const ok = rep.filter(x => x.done.length), names = Object.fromEntries((((CP.data && CP.data()) || {}).cl || []).map(c => [c.id, c.name]));
      toast(`Applicata a ${ok.length} ${ok.length === 1 ? 'cliente' : 'clienti'}: ${W} settimane dal ${new Date(start + 'T12:00').toLocaleDateString('it-IT')}`);
      if (ids.length === 1) tweak(ids[0], names[ids[0]] || 'il cliente', rep[0]);
      if (ids.length === 1 && !chat && rep[0] && rep[0].done.length && window.PLANMSG) { // messaggio unico per tutti i piani applicati (se non è già partito quello automatico)
        const d = rep[0].done.join(' '), L = [/piano alimentare/.test(d) && 'meal', /integrazione/.test(d) && 'supp', /scheda|schede/.test(d) && 'wk'].filter(Boolean);
        PLANMSG.compose({ cid: ids[0], cname: names[ids[0]] || '', kinds: L }); }
    }, { sel: sel ? [sel] : [], btn: 'Applica' });
  }
  function chooseWhen(p) { // data di inizio e durata scelti dal coach (il cliente vede subito il piano come programmato)
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      o.innerHTML = `<div class="tr-bx"><h2>Quando parte?</h2><p class="note" style="margin-top:0">Data di inizio e durata del programma. Le schede precedenti del cliente vengono archiviate (restano nello storico).</p>
        <label style="display:block;margin:8px 0 4px;font-weight:600">Data di inizio<input type="date" data-d value="${P().nextMonday()}" style="display:block;width:100%;min-height:44px;margin-top:4px;border:1.5px solid var(--line);border-radius:10px;padding:8px 11px;font-size:16px;background:var(--bg);color:inherit"></label>
        <label style="display:block;margin:8px 0 4px;font-weight:600">Durata (settimane)<input type="number" data-w min="1" max="52" value="${Math.max(1, +(p.rule || {}).weeks || 8)}" style="display:block;width:100%;min-height:44px;margin-top:4px;border:1.5px solid var(--line);border-radius:10px;padding:8px 11px;font-size:16px;background:var(--bg);color:inherit"></label>
        <div class="tr-ft"><button type="button" class="chip" data-x>Annulla</button><span style="flex:1"></span><button type="button" class="btn" data-ok>Applica</button></div></div>`;
      o.onclick = e => { if (e.target === o || e.target.closest('[data-x]')) { o.remove(); return res(null); } if (!e.target.closest('[data-ok]')) return; const start = o.querySelector('[data-d]').value || P().nextMonday(), weeks = Math.min(52, Math.max(1, +o.querySelector('[data-w]').value || 1)); o.remove(); res({ start, weeks }); };
    });
  }
  function choose(L) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
      o.innerHTML = `<div class="tr-bx"><h2>Progressione integrata</h2><div class="tr-list">${L.map(p => `<button type="button" class="tr-it" data-cb="${p.id}"><span class="tr-ic">🔗</span><span class="grow"><b>${esc(p.name)}</b><small>${esc(describe(p.rule))}</small></span></button>`).join('')}</div>
        <div class="tr-ft"><button type="button" class="chip" data-cb="new">+ Nuova</button><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button></div></div>`;
      o.onclick = e => { if (e.target === o || e.target.closest('[data-x]')) { o.remove(); return res(null); } const b = e.target.closest('[data-cb]'); if (!b) return; o.remove(); res(b.dataset.cb === 'new' ? 'new' : L.find(p => String(p.id) === b.dataset.cb)); };
    });
  }
  // dopo l'applicazione: scorciatoie per ritoccare piano, protocollo e schede del cliente
  function tweak(cid, name, r) {
    const o = document.createElement('div'); o.className = 'tr-ov'; document.body.appendChild(o);
    o.innerHTML = `<div class="tr-bx"><h2>Fatto: ora adattalo a ${esc(name)}</h2><p class="note" style="margin-top:0">${r.done.length ? 'Scritti: ' + esc(r.done.join(', ')) + '.' : 'Non c\'era niente da aggiornare: il cliente non ha piano, protocollo o schede e la progressione non usa modelli.'} Apri quello che vuoi ritoccare.</p>
      <div class="tr-list"><button type="button" class="tr-it" data-t="meal"><span class="tr-ic">🍽️</span><span class="grow"><b>Piano alimentare</b><small>settimane, kcal e alimenti</small></span></button><button type="button" class="tr-it" data-t="supp"><span class="tr-ic">💊</span><span class="grow"><b>Integrazione</b><small>prodotti e dosi settimana per settimana</small></span></button><button type="button" class="tr-it" data-t="wk"><span class="tr-ic">🏋️</span><span class="grow"><b>Allenamento</b><small>schede e progressioni degli esercizi</small></span></button></div>
      <div class="tr-ft"><span style="flex:1"></span><button type="button" class="btn" data-x>Chiudi</button></div></div>`;
    o.onclick = e => { if (e.target === o || e.target.closest('[data-x]')) return o.remove(); const b = e.target.closest('[data-t]'); if (!b) return; o.remove();
      if (b.dataset.t === 'meal') return window.PLANS ? PLANS.mealEditor(cid, name) : window.mealEditor(cid, name);
      if (b.dataset.t === 'supp') return window.PLANS ? PLANS.suppEditor(cid, name) : window.suppEditor(cid, name);
      if (window.trainOpen) window.trainOpen(cid); else location.hash = '#allenamento'; };
  }

  /* ---------- sezione nella pagina Progressioni ---------- */
  function section() {
    const L = list();
    return `<h2 style="font-size:18px;margin:18px 0 4px">Integrate · alimentazione + integrazione + allenamento</h2><p class="note" style="margin:0 0 8px">Il tuo abbinamento abituale già pronto, es. reverse diet con il suo protocollo e il suo programma. Lo applichi a un cliente e poi lo adatti.</p>
      <div class="tr-list">${L.map(p => `<div class="tr-it" style="cursor:default"><span class="tr-ic">🔗</span><span class="grow"><b>${esc(p.name)}</b><small>${esc(describe(p.rule))}</small></span><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button type="button" class="btn" data-cba="${p.id}" style="min-height:38px;padding:6px 14px">Applica</button><button type="button" class="chip" data-cbe="${p.id}">Modifica</button></span></div>`).join('') || '<p class="note">Nessuna progressione integrata ancora.</p>'}</div>
      <div class="tr-row"><button type="button" class="btn" data-cbn>+ Nuova integrata</button></div>`;
  }
  async function onClick(e, redraw) {
    const b = e.target.closest('[data-cba],[data-cbe],[data-cbn]'); if (!b) return false;
    if (b.dataset.cba) apply(P().byId(b.dataset.cba));
    else { await editor(b.dataset.cbe ? P().byId(b.dataset.cbe) : null); redraw && redraw(); }
    return true;
  }
  const st = document.createElement('style'); st.textContent = '.cbS{border:1px solid var(--line);border-radius:18px;padding:12px 14px;margin:12px 0;background:var(--ice2)}.cbS h3{margin:0 0 6px;font-size:16px}.cbEd .tr-row{display:flex;gap:10px;flex-wrap:wrap}.cbEd label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--mut)}.cbMk{align-self:flex-start;margin-top:6px;font-size:13px;min-height:34px}.cbI{border:1px solid var(--line);border-radius:16px;padding:8px 10px;margin:6px 0;background:var(--bg)}.cbI .tr-row{align-items:flex-end}.cbSt{padding-left:14px}.cbIh{display:flex;gap:10px;align-items:flex-end;margin-bottom:6px}.cbIh img,.cbIh .ic{width:46px;height:46px;border-radius:12px;object-fit:contain;background:#fff;border:1px solid var(--line);flex:none;display:grid;place-items:center;font-size:22px}.cbIh .chip{min-height:42px;white-space:nowrap}'; document.head.appendChild(st);
  window.COMBO = { editor, apply, applyTo, describe, list, section, onClick, tpls };
})();
