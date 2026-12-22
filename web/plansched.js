/* Invio programmato piani (Davide 22/12): bozza invisibile fino a data/ora, modifica/annulla, preavviso coach.
   Esecuzione server-side in supabase/plan-schedules.sql (pg_cron ogni minuto, claim atomico, messaggio unico). */
(function () {
  if (typeof window === 'undefined' || window.PLANSCHED) return;
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast ? window.toast(m) : alert(m);
  let L = null, ready = null;
  const fmt = x => new Date(x).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const local = x => { const d = x ? new Date(x) : new Date(Date.now() + 864e5); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  async function list(force) {
    const { sb, me } = dc(); if (!sb || !me) return [];
    if (L && !force) return L;
    const r = await sb.from('plan_schedules').select('*').eq('pro_id', me.id).order('send_at');
    if (r.error) { ready = false; L = []; return L; }
    ready = true; L = r.data || []; return L;
  }
  const active = x => x && ['scheduled', 'sending', 'failed'].includes(x.status);
  const forDraft = id => (L || []).find(x => active(x) && +x.draft_id === +id) || null;
  const forWorkouts = ids => { const k = [...ids].map(Number).sort((a,b)=>a-b).join(','); return (L || []).find(x => active(x) && x.kind === 'wk' && [...(x.workout_ids||[])].map(Number).sort((a,b)=>a-b).join(',') === k) || null; };
  const tag = x => x ? `<span class="psTag ok" title="Il cliente non vede il piano finché non parte l'invio programmato">📅 Invio ${esc(fmt(x.send_at))}</span>` : '';
  async function save(row) {
    const { sb, me } = dc();
    const old = row.id ? null : row.kind === 'wk' ? forWorkouts(row.workout_ids) : forDraft(row.draft_id);
    const data = { ...row, pro_id: me.id, status: 'scheduled', next_try_at: null, last_error: null, reminded_at: null, updated_at: new Date().toISOString() };
    delete data.id;
    const r = row.id || old ? await sb.from('plan_schedules').update(data).eq('id', row.id || old.id).select().single()
      : await sb.from('plan_schedules').insert(data).select().single();
    if (r.error) throw new Error(/plan_schedules/.test(r.error.message || '') ? 'invio programmato da attivare con SQL plan-schedules.sql' : r.error.message);
    await list(true); dispatchEvent(new CustomEvent('dc-plan-schedule', { detail: r.data })); return r.data;
  }
  async function cancel(id) {
    const { sb } = dc(); const r = await sb.from('plan_schedules').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (r.error) throw r.error; await list(true); dispatchEvent(new CustomEvent('dc-plan-schedule', { detail: r.data })); return r.data;
  }
  function dialog(o) {
    return new Promise(async done => {
      await list();
      const cur = o.schedule || (o.kind === 'wk' ? forWorkouts(o.workout_ids || []) : forDraft(o.draft_id));
      const el = document.createElement('div'); el.className = 'tr-ov pmOv'; document.body.appendChild(el);
      const close = v => { el.remove(); done(v); };
      const remindH = cur && cur.remind_at ? Math.max(0, Math.round((new Date(cur.send_at) - new Date(cur.remind_at)) / 36e5)) : 24;
      el.innerHTML = `<div class="tr-bx pmBx" data-nosearch><h2>${cur ? 'Modifica invio programmato' : 'Programma invio'}</h2>
        <p class="note" style="margin-top:0"><b>${esc(o.title || 'Piano')}</b>${o.cname ? ' · ' + esc(o.cname) : ''}. Resta invisibile al cliente fino all'invio. Puoi modificarlo o annullarlo prima.</p>
        <label>Data e ora di invio<input type="datetime-local" id="psWhen" value="${local(cur && cur.send_at)}"></label>
        <label>Preavviso a te<select id="psRemind">${[[0,'Nessuno'],[1,'1 ora prima'],[6,'6 ore prima'],[24,'24 ore prima'],[72,'3 giorni prima']].map(([v,l])=>`<option value="${v}" ${v===remindH?'selected':''}>${l}</option>`).join('')}</select></label>
        ${o.kind==='wk'?`<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="psArch" ${!cur||cur.archive_prev?'checked':''} style="width:auto"> <span>Metti in archivio i programmi precedenti all'invio</span></label>`:''}
        <label>Messaggio al cliente<textarea id="psMsg" rows="5" placeholder="Ciao {nome}, ecco il nuovo piano…">${esc(cur ? cur.message : (o.message || ''))}</textarea></label>
        ${cur&&cur.status==='failed'?`<p class="note" style="color:var(--tx-err,#c62828)">Ultimo tentativo non riuscito: ${esc(cur.last_error||'errore')}. Modifica o annulla; il sistema riprova da solo.</p>`:''}
        <div class="tr-ft">${cur?'<button type="button" class="chip" id="psCancel" style="color:var(--tx-err,#c62828)">Annulla programmazione</button>':''}<span style="flex:1"></span><button type="button" class="chip" id="psX">Chiudi</button><button type="button" class="btn" id="psSave">${cur?'Salva modifiche':'Programma invio'}</button></div></div>`;
      el.addEventListener('click', async e => {
        if (e.target === el || e.target.id === 'psX') return close(false);
        if (e.target.id === 'psCancel') { e.target.disabled = true; try { await cancel(cur.id); toast('Invio programmato annullato: il piano resta in bozza'); close(true); o.onDone && o.onDone(); } catch (x) { e.target.disabled=false; toast(x.message || x); } return; }
        if (e.target.id !== 'psSave') return;
        const when = new Date(el.querySelector('#psWhen').value), msg = el.querySelector('#psMsg').value.trim();
        if (!when || isNaN(when) || when <= new Date()) return toast('Scegli una data e ora future');
        if (!msg) return toast('Scrivi il messaggio per il cliente');
        const rh = +el.querySelector('#psRemind').value;
        e.target.disabled = true; e.target.textContent = 'Salvo…';
        try {
          if (o.beforeSave) await o.beforeSave();
          const row = await save({ id: cur && cur.id, client_id: o.cid, kind: o.kind, draft_id: o.kind === 'wk' ? null : o.draft_id,
            workout_ids: o.kind === 'wk' ? (o.workout_ids || []).map(Number) : [], title: o.title || '', message: msg.slice(0,4000),
            send_at: when.toISOString(), remind_at: rh ? new Date(when - rh*36e5).toISOString() : null,
            archive_prev: o.kind === 'wk' ? el.querySelector('#psArch').checked : true });
          toast('Invio programmato per ' + fmt(row.send_at) + ': il cliente non vede ancora il piano'); close(true); o.onDone && o.onDone(row);
        } catch (x) { e.target.disabled=false; e.target.textContent=cur?'Salva modifiche':'Programma invio'; toast('Non programmato: ' + (x.message || x)); }
      });
    });
  }
  addEventListener('dc-auth', () => list(true));
  window.PLANSCHED = { list, forDraft, forWorkouts, tag, dialog, cancel, save, fmt, ready: () => ready };
})();
