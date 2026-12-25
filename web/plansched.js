/* Invio programmato dei piani (Davide 22/12 e 24/12): il coach prepara in anticipo allenamento, alimentazione e integrazione
   e sceglie data e ora. Fino a quel momento il cliente non vede niente. Prima dell'invio il coach può cambiare data, messaggio
   e contenuto, oppure annullare. L'invio lo fa il server (supabase/plan-schedules.sql, pg_cron ogni minuto) anche ad app chiusa:
   rende visibile il piano, scrive il messaggio in chat, avvisa il cliente e conferma al coach. Generico per tutti i coach.
   window.PLANSCHED: list, forDraft, forWorkouts, forClient, tag, dialog, cancel, save, panel, fmt. */
(function () {
  if (typeof window === 'undefined' || window.PLANSCHED) return;
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => (window.toast ? window.toast(m) : alert(m));
  const KIND = { wk: ['🏋️', 'Allenamento'], meal: ['🍽️', 'Alimentazione'], supp: ['💊', 'Integrazione'] };
  const isPro = () => (dc().prof || {}).role === 'pro';
  let L = null, ok = null; // elenco del coach; ok = false se la tabella non c'è

  const css = `.schO{position:fixed;inset:0;z-index:9500;background:rgba(11,13,18,.55);display:flex;align-items:center;justify-content:center;padding:12px}
.schB{background:var(--card,#fff);color:var(--tx,#14213d);border-radius:16px;max-width:560px;width:100%;max-height:calc(100dvh - 24px);overflow:auto;padding:18px 16px calc(14px + var(--sab,0px));box-sizing:border-box}
.schB h2{margin:0 0 6px;font-size:20px}.schB>label{display:block;margin:12px 0 0;font-size:13px;font-weight:600;color:var(--mut,#5b6b82)}
.schB input[type=datetime-local],.schB select,.schB textarea{display:block;width:100%;box-sizing:border-box;margin-top:4px;font:inherit;font-size:16px;padding:10px;min-height:44px;border-radius:10px;border:1px solid var(--line,#d6e2f0);background:var(--card,#fff);color:var(--tx,#14213d)}
.schB textarea{min-height:120px;line-height:1.45;resize:vertical}.schQ{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.schB label.schA{display:flex;gap:10px;align-items:flex-start;font-weight:400;color:var(--tx,#14213d);font-size:14px}.schB label.schA input{width:auto;min-height:0;margin:3px 0 0;flex:none}
.schF{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px;padding:10px 0;position:sticky;bottom:calc(-14px - var(--sab,0px));background:var(--card,#fff)}.schF .del{margin-right:auto;color:var(--tx-err,#c62828)}
.schP{margin:0 0 12px;border:1px solid var(--line,#d6e2f0);border-radius:14px;background:var(--card,#fff);padding:0 12px}.schP>summary{cursor:pointer;padding:12px 0;font-weight:700;min-height:44px;box-sizing:border-box}.schP>summary small{font-weight:500;color:var(--mut,#5b6b82)}
.schR{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:10px 0;border-top:1px solid var(--line,#d6e2f0)}.schR .g{flex:1 1 200px;min-width:0}.schR b,.schR small{display:block;overflow-wrap:anywhere}.schR small{color:var(--mut,#5b6b82);font-size:13px}.schR .er{color:var(--tx-err,#c62828)}`;
  const addCss = () => { if (document.getElementById('schCss')) return; const s = document.createElement('style'); s.id = 'schCss'; s.textContent = css; document.head.appendChild(s); };

  const fmt = x => new Date(x).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', ...(new Date(x).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  const pad = n => String(n).padStart(2, '0');
  const local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const at = (day, off, h) => { const d = day ? new Date(day + 'T12:00:00') : new Date(); d.setDate(d.getDate() + off); d.setHours(h, 0, 0, 0); return d; };

  async function list(force) {
    const { sb, me } = dc(); if (!sb || !me || !isPro()) return [];
    if (L && !force) return L;
    const r = await sb.from('plan_schedules').select('*').eq('pro_id', me.id).order('send_at', { ascending: false }).limit(300);
    if (r.error) { ok = false; L = L || []; return L; }
    ok = true; L = r.data || []; return L;
  }
  const active = x => !!x && ['scheduled', 'sending', 'failed'].includes(x.status);
  const forDraft = id => (L || []).find(x => active(x) && x.draft_id != null && +x.draft_id === +id) || null;
  // stesso programma = almeno una scheda in comune (il coach può aggiungere o togliere sedute dopo aver programmato)
  const forWorkouts = ids => { const S = new Set((ids || []).map(Number)); return (L || []).find(x => active(x) && x.kind === 'wk' && (x.workout_ids || []).some(i => S.has(+i))) || null; };
  const forClient = id => (L || []).filter(x => active(x) && x.client_id === id);
  const tag = x => x ? `<span class="psTag ok" title="Il cliente non vede il piano finché non parte l'invio">📅 ${x.status === 'failed' ? 'Invio da verificare' : 'Parte ' + esc(fmt(x.send_at))}</span>` : '';
  const changed = row => dispatchEvent(new CustomEvent('dc-plan-schedule', { detail: row || null }));

  async function save(row) {
    const { sb, me } = dc(); await list(true);
    const cur = row.id ? { id: row.id } : row.kind === 'wk' ? forWorkouts(row.workout_ids) : forDraft(row.draft_id);
    const data = { ...row, pro_id: me.id, status: 'scheduled', attempts: 0, next_try_at: null, last_error: null, reminded_at: null, updated_at: new Date().toISOString() }; delete data.id;
    const T = sb.from('plan_schedules'); const r = await (cur ? T.update(data).eq('id', cur.id) : T.insert(data)).select().single();
    if (r.error) throw new Error(r.error.message);
    await list(true); changed(r.data); return r.data;
  }
  async function sendNow(id) { // anticipa: send_at=ora, il tick server (ogni minuto) invia una volta sola
    const { sb } = dc(); const r = await sb.from('plan_schedules').update({ send_at: new Date().toISOString(), status: 'scheduled', next_try_at: null, updated_at: new Date().toISOString() }).eq('id', id).in('status', ['scheduled', 'failed']).select().single();
    if (r.error) throw new Error(r.error.message); await list(true); changed(r.data); return r.data;
  }
  async function cancel(id) {
    const { sb } = dc(); const r = await sb.from('plan_schedules').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (r.error) throw new Error(r.error.message); await list(true); changed(r.data); return r.data;
  }
  // sedute aggiunte al programma dopo averlo programmato: partono anche loro. Solo aggiunte: quelle tolte le ignora il server
  const syncing = new Set();
  function sync(s, ids) {
    if (!s || s.status !== 'scheduled' || syncing.has(s.id)) return; const have = (s.workout_ids || []).map(Number), add = (ids || []).map(Number).filter(i => i && !have.includes(i)); if (!add.length) return;
    syncing.add(s.id); const all = have.concat(add);
    dc().sb.from('plan_schedules').update({ workout_ids: all, updated_at: new Date().toISOString() }).eq('id', s.id).then(r => { if (!r.error) s.workout_ids = all; }, () => {}).then(() => syncing.delete(s.id));
  }

  /* o: { cid, cname, kind, draft_id | workout_ids, title, start (AAAA-MM-GG), message, beforeSave, onDone, schedule } → true se qualcosa è cambiato */
  function dialog(o) {
    addCss();
    return new Promise(async done => {
      await list(true);
      if (ok === false) { toast('Invio programmato non raggiungibile: controlla la connessione e riprova'); return done(false); }
      const cur = o.schedule || (o.kind === 'wk' ? forWorkouts(o.workout_ids) : forDraft(o.draft_id));
      const nm = (o.cname || '').split(' ')[0], now = new Date();
      const Q = [['Domani alle 9', at('', 1, 9)], ...(o.start ? [['Il giorno prima dell\'inizio, 18:00', at(o.start, -1, 18)], ['Il giorno di inizio, 7:00', at(o.start, 0, 7)]] : [['Tra una settimana', at('', 7, 9)]])].filter(x => x[1] > now);
      const def = cur ? new Date(cur.send_at) : (Q.find(x => /giorno prima/.test(x[0])) || Q[0])[1];
      const rh = cur ? (cur.remind_at ? Math.round((new Date(cur.send_at) - new Date(cur.remind_at)) / 36e5) : 0) : 24;
      const RH = [[0, 'Nessuno'], [1, '1 ora prima'], [6, '6 ore prima'], [24, '24 ore prima'], [72, '3 giorni prima']]; if (!RH.some(x => x[0] === rh)) RH.push([rh, rh + ' ore prima']);
      const el = document.createElement('div'); el.className = 'schO'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Programma invio');
      const msg0 = cur ? cur.message : (o.message || '');
      el.innerHTML = `<div class="schB" data-nosearch><h2>${cur ? 'Modifica invio programmato' : 'Programma invio'}</h2>
        <p class="note" style="margin:0"><b>${esc(o.title || 'Piano')}</b>${o.cname ? ' · ' + esc(o.cname) : ''}. ${esc(nm || 'Il cliente')} non lo vede fino all'invio. Se modifichi il piano prima, parte la versione aggiornata.</p>
        ${cur && cur.status === 'failed' ? `<p class="note" style="color:var(--tx-err,#c62828)">Ultimo tentativo non riuscito: ${esc(cur.last_error || 'errore')}. Salva di nuovo per riprovare o annulla.</p>` : ''}
        <label>Data e ora di invio<input type="datetime-local" id="psWhen" min="${local(now)}" value="${local(def)}"></label>
        <div class="schQ">${Q.map(x => `<button type="button" class="chip" data-when="${local(x[1])}">${esc(x[0])}</button>`).join('')}</div>
        <label>Promemoria a te prima dell'invio<select id="psRemind">${RH.map(([v, l]) => `<option value="${v}" ${v === rh ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        ${o.kind === 'wk' ? `<label class="schA"><input type="checkbox" id="psArch" ${!cur || cur.archive_prev ? 'checked' : ''}><span>Al momento dell'invio metti in archivio i programmi precedenti (non i mesocicli dello stesso macrociclo)</span></label>` : ''}
        <label>Messaggio al cliente<textarea id="psMsg" maxlength="4000" data-mvars data-dict data-dictfmt placeholder="Es. Ciao {nome}, ecco il nuovo piano: cosa cambia e da dove iniziare">${esc(msg0)}</textarea></label>
        <div class="schF">${cur ? '<button type="button" class="chip del" id="psCancel">Annulla l\'invio</button>' : ''}<button type="button" class="chip" id="psX">Chiudi</button><button type="button" class="btn" id="psSave">${cur ? 'Salva modifiche' : 'Programma invio'}</button></div></div>`;
      document.body.appendChild(el);
      const g = id => el.querySelector('#' + id), close = v => { el.remove(); done(v); };
      el.__ocGuard = () => g('psMsg').value !== msg0;
      if (window.MVARS && MVARS.attach) try { MVARS.attach(g('psMsg')); } catch (e) {}
      if (window.DICT && DICT.attach) try { DICT.attach(g('psMsg')); } catch (e) {}
      el.addEventListener('click', async e => {
        const t = e.target; if (t.dataset && t.dataset.when) { g('psWhen').value = t.dataset.when; return; }
        if (t.id === 'psX') return close(false);
        if (t.id === 'psCancel') {
          t.disabled = true;
          try { await cancel(cur.id); toast('Invio annullato: il piano resta tra le bozze'); close(true); if (o.onDone) o.onDone(null); } catch (x) { t.disabled = false; toast('Non annullato: ' + (x.message || x)); }
          return;
        }
        if (t.id !== 'psSave') return;
        const when = new Date(g('psWhen').value), msg = g('psMsg').value.trim(), h = +g('psRemind').value;
        if (isNaN(when) || when <= new Date()) return toast('Scegli una data e un\'ora future');
        if (!msg) { toast('Scrivi il messaggio per il cliente'); return g('psMsg').focus(); }
        const rem = h ? new Date(when - h * 36e5) : null, arch = g('psArch');
        t.disabled = true; t.textContent = 'Salvo…';
        try {
          if (o.beforeSave) await o.beforeSave();
          const row = await save({ ...(cur ? { id: cur.id } : {}), client_id: o.cid, kind: o.kind, draft_id: o.kind === 'wk' ? null : o.draft_id, workout_ids: o.kind === 'wk' ? o.workout_ids.map(Number) : [],
            title: String(o.title || '').slice(0, 200), message: msg.slice(0, 4000), send_at: when.toISOString(), remind_at: rem && rem > new Date() ? rem.toISOString() : null, archive_prev: arch ? arch.checked : true });
          toast(`Programmato: ${o.title || 'il piano'} parte ${fmt(row.send_at)}`); close(true); if (o.onDone) o.onDone(row);
        } catch (x) { t.disabled = false; t.textContent = cur ? 'Salva modifiche' : 'Programma invio'; toast('Non programmato: ' + (x.message || x)); }
      });
    });
  }

  /* elenco di tutti gli invii (sezione Piani): in arrivo, da verificare, ultimi partiti */
  let open = false;
  async function panel(el, nameOf) {
    if (!el) return; addCss(); await list(); if (!el.isConnected) return;
    const A = (L || []).filter(active).sort((a, b) => a.send_at.localeCompare(b.send_at)), S = (L || []).filter(x => x.status === 'sent').sort((a, b) => String(b.sent_at).localeCompare(String(a.sent_at))).slice(0, 10);
    const row = x => `<div class="schR"><span aria-hidden="true">${KIND[x.kind][0]}</span><span class="g"><b>${esc(x.title || KIND[x.kind][1])}</b><small>${esc(nameOf(x.client_id) || 'Cliente')} · ${KIND[x.kind][1]} · ${x.status === 'sent' ? 'inviato ' + esc(fmt(x.sent_at)) : 'parte ' + esc(fmt(x.send_at))}</small>${x.status === 'failed' ? `<small class="er">Non riuscito: ${esc(x.last_error || '')}${x.next_try_at ? ' · riprova da solo ' + esc(fmt(x.next_try_at)) : ''}</small>` : active(x) && new Date(x.send_at) <= new Date() ? '<small>In partenza: il server controlla ogni minuto, oppure tocca «Invia ora».</small>' : ''}</span>${active(x) ? `<button type="button" class="chip" data-sched-now="${esc(x.id)}">Invia ora</button><button type="button" class="chip" data-sched="${esc(x.id)}">Modifica o annulla</button>` : ''}</div>`;
    el.innerHTML = `<details class="schP" ${open ? 'open' : ''}><summary>📅 Invii programmati <small>${A.length ? A.length + (A.length === 1 ? ' in arrivo' : ' in arrivo') + ', il primo ' + esc(fmt(A[0].send_at)) : 'nessuno in arrivo'}</small></summary>
      ${ok === false ? '<p class="note">Elenco non raggiungibile, riprova tra poco.</p>' : A.map(row).join('') || '<p class="note">Apri una bozza di allenamento, alimentazione o integrazione e tocca «📅 Programma invio».</p>'}
      ${S.length ? `<p class="note" style="margin:12px 0 0"><b>Ultimi partiti</b></p>${S.map(row).join('')}` : ''}</details>`;
    const d = el.firstElementChild; d.addEventListener('toggle', () => { open = d.open; });
    d.addEventListener('click', async e => { const nb = e.target.closest('[data-sched-now]'); if (nb) { nb.disabled = true; try { await sendNow(nb.dataset.schedNow); toast('Invio anticipato: parte entro un minuto'); panel(el, nameOf); } catch (x) { nb.disabled = false; toast('Non anticipato: ' + (x.message || x)); } return; }
      const b = e.target.closest('[data-sched]'); if (!b) return; const x = L.find(y => y.id === b.dataset.sched); if (x) dialog({ schedule: x, cid: x.client_id, cname: nameOf(x.client_id), kind: x.kind, draft_id: x.draft_id, workout_ids: x.workout_ids, title: x.title }); });
  }

  /* invio a mano di un piano già programmato: la programmazione non serve più (il server farebbe comunque lo stesso controllo) */
  const PS = window.PSTATE;
  if (PS) {
    const drop = s => (s ? cancel(s.id).catch(() => {}) : null), W = PS.setWk, M = PS.markDraft, X = PS.delDraft;
    PS.setWk = async (ws, s, send) => { const r = await W(ws, s, send); if (send) { await list(); await drop(forWorkouts(ws.map(w => w.id))); } return r; };
    PS.markDraft = async (id, p) => { const r = await M(id, p); if (p && p.sent_at) { await list(); await drop(forDraft(id)); } return r; };
    PS.delDraft = async id => { const r = await X(id); if (forDraft(id)) { await list(true); changed(null); } return r; };
  }
  let who = null; // un altro account: elenco da capo; stesso account (rinnovo sessione): si ridisegna solo se è cambiato qualcosa
  const boot = async () => { const id = (dc().me || {}).id || null; if (id !== who) { who = id; L = null; } if (!id || !isPro()) return; const was = JSON.stringify(L || []); await list(true); if (JSON.stringify(L) !== was) changed(null); };
  addEventListener('dc-auth', () => boot().catch(() => {})); if (dc().me) boot().catch(() => {});
  window.PLANSCHED = { list, forDraft, forWorkouts, forClient, tag, dialog, cancel, sendNow, save, sync, panel, fmt };
})();
