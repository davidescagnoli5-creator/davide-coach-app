/* Messaggio del mattino dell'AI del coach (in Oggi) e avatar del coach visibile al cliente.
   Il messaggio si crea alla prima apertura dell'app dopo le 5: piano del giorno, scheda, diario di ieri, peso, sonno e attività.
   I dati Oura non vanno all'AI: né quelli dal collegamento Oura né i giorni che Health Connect ha ricevuto dall'app Oura. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const view = $('v-oggi'); if (!view) return;
  const st = document.createElement('style');
  st.textContent = `#mnCard{display:flex;gap:12px;align-items:flex-start;margin:0 0 16px;padding:14px 16px}
#mnCard .av{width:48px;height:48px;border-radius:50%;background:var(--ice) center/cover;flex:none;display:grid;place-items:center;font-weight:800;color:var(--blu2)}
#mnCard small{color:var(--mut);display:block;font-size:12px;margin-bottom:4px}#mnCard .tx{white-space:pre-wrap;line-height:1.45}
#mnCard .ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#mnCard .ac button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 12px;font-weight:700;cursor:pointer;font-size:13px}
#mnCoachAv{position:absolute;right:10px;bottom:62px;z-index:3}`;
  document.head.appendChild(st);
  const card = document.createElement('div'); card.id = 'mnCard'; card.className = 'c ice'; card.dataset.sec = 'morning'; card.dataset.secL = 'Messaggio del mattino'; card.hidden = true;
  const sub = view.querySelector('.sub'); (sub || $('oH')).after(card);

  let coach = null, me = null, prof = null, busy = false;
  const signed = async (bucket, path) => { if (!path) return ''; const r = await dc().sb.storage.from(bucket).createSignedUrl(path, 3600); return (r.data && r.data.signedUrl) || ''; };
  const showAv = () => coach && (coach.ai || {}).show_avatar !== false && localStorage.getItem('coachAvOff') !== '1';

  // dati del giorno per l'AI, senza dati Oura
  function context() {
    const L = [], today = iso(new Date()), yest = iso(Date.now() - 864e5);
    const P = window.NUTRI && window.NUTRI.plan();
    if (P) { const hide = P.show_kcal === false || P.show_macros === false;
      L.push(`Piano alimentare di oggi: ${P.mode === 'macros' ? 'solo macro, pasti liberi' : (P.meals || []).length + ' pasti'}; ${P.kcal} kcal, ${P.p} g proteine, ${P.c} g carboidrati, ${P.f} g grassi.${hide ? ' Il coach NON vuole che il cliente veda ' + [P.show_kcal === false ? 'le calorie' : '', P.show_macros === false ? 'i grammi dei macro' : ''].filter(Boolean).join(' e ') + ': non scriverli.' : ''}`); }
    try { const R = JSON.parse(localStorage.getItem('diary:' + yest) || '[]'); if (R.length) L.push(`Diario di ieri: ${R.length} voci, ${Math.round(R.reduce((a, r) => a + (+r.kcal || 0), 0))} kcal.`); } catch (e) {}
    if (window.DIARY && window.DIARY.day() === yest) { const R = window.DIARY.rows(); if (R.length) L.push(`Diario di ieri: ${R.length} voci, ${Math.round(R.reduce((a, r) => a + (+r.kcal || 0), 0))} kcal.`); }
    // dispositivi: tolgo il collegamento Oura e i giorni con dati dall'app Oura (Health Connect)
    let S = {}; try { S = JSON.parse(localStorage.getItem('appsalute') || '{}'); } catch (e) {}
    const W = {}; Object.keys(S.wd || {}).filter(k => k !== 'oura').forEach(k => (S.wd[k] || []).forEach(d => { if (!d.fromOura) W[d.day] = Object.assign(W[d.day] || {}, d); }));
    (S.csv || []).forEach(d => { W[d.day] = Object.assign(W[d.day] || {}, d); });
    const d0 = W[today] || {}, d1 = W[yest] || {};
    const f = [];
    const sl = d0.sleepMin ?? d1.sleepMin; if (sl != null) f.push(`sonno ${Math.floor(sl / 60)} h ${Math.round(sl % 60)} min`);
    const hv = d0.hrv ?? d1.hrv; if (hv != null) f.push(`HRV ${hv} ms`);
    const rh = d0.rhr ?? d1.rhr; if (rh != null) f.push(`FC a riposo ${rh}`);
    if (d0.recovery != null) f.push(`recovery Whoop ${d0.recovery}%`);
    if (d1.steps != null) f.push(`passi ieri ${d1.steps}`);
    if (d1.workouts) f.push(`allenamenti ieri: ${d1.workouts}`);
    if (f.length) L.push('Dispositivi: ' + f.join(', ') + '.');
    const ws = Object.values(W).filter(d => d.weight).sort((a, b) => a.day < b.day ? -1 : 1);
    if (ws.length) { const l = ws[ws.length - 1], o = ws.find(d => d.day >= iso(Date.now() - 14 * 864e5)); L.push(`Peso ultimo ${l.weight} kg (${l.day})${o && o !== l ? `, 2 settimane fa ${o.weight} kg` : ''}.`); }
    const M = window.MAPAPI && window.MAPAPI.get(); if (M && M.phases) { const wk = Math.floor((Date.now() - new Date(M.start + 'T12:00')) / (7 * 864e5)); const ph = M.phases.find(p => wk >= p.w0 && wk < p.w1); if (ph) L.push(`Mappa: settimana ${wk + 1} di ${M.weeks}, fase ${ph.n} "${ph.name}".`); }
    return L.join('\n');
  }
  async function workoutsToday() { try { const r = await dc().sb.from('workouts').select('name').eq('client_id', me.id).limit(10); return (r.data || []).map(w => w.name).join(', '); } catch (e) { return ''; } }

  async function paint(row) {
    if (!row) { card.hidden = true; return; }
    const nm = (coach && ((coach.ai || {}).nome || coach.name)) || 'Coach AI';
    card.hidden = false;
    card.innerHTML = `<div class="av" id="mnAv">${esc(String(coach && coach.name || 'C').slice(0, 1))}</div><div style="flex:1;min-width:0"><small>Messaggio del mattino · ${esc(nm)} · scritto dall'AI</small><div class="tx">${esc(row.body)}</div>
      <div class="ac"><a class="btn lt" href="#coach" style="padding:5px 12px;font-size:13px">Rispondi al Coach AI</a>${coach && coach.glb_path && (coach.ai || {}).show_avatar !== false ? `<button type="button" id="mnAv3">${window.__coachGlbOn ? 'Torna al mio avatar' : 'Vedi l\'avatar del coach'}</button>` : ''}${coach && (coach.ai || {}).show_avatar !== false ? `<button type="button" id="mnAvT">${showAv() ? 'Nascondi foto del coach' : 'Mostra foto del coach'}</button>` : ''}</div></div>`;
    if (showAv() && coach.avatar_path) { const u = await signed('media', coach.avatar_path); if (u) { const a = $('mnAv'); if (a) { a.style.backgroundImage = `url("${u}")`; a.textContent = ''; } } }
    const t = $('mnAvT'); if (t) t.onclick = () => { localStorage.setItem('coachAvOff', showAv() ? '1' : '0'); paint(row); };
    const g = $('mnAv3'); if (g) g.onclick = async () => {
      if (window.__coachGlbOn) { window.__coachGlbOn = false; window.viewOwnGLB && await window.viewOwnGLB(); paint(row); return; }
      g.disabled = true; g.textContent = 'Carico…';
      try { const u = await signed('media', coach.glb_path); const buf = await (await fetch(u)).arrayBuffer(); await window.viewGLB(buf); window.__coachGlbOn = true; $('stage') && $('stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      catch (e) { const tt = $('toast'); if (tt) { tt.textContent = 'Avatar del coach non disponibile ora'; tt.hidden = false; setTimeout(() => tt.hidden = true, 3000); } }
      paint(row);
    };
  }
  async function run() {
    const d = dc(); me = d.me; prof = d.prof;
    if (!me || !prof || prof.role !== 'client' || !prof.pro_id || busy) { card.hidden = true; return; }
    busy = true;
    try {
      const c = await d.sb.from('profiles').select('id,name,ai,avatar_path,glb_path').eq('id', prof.pro_id).maybeSingle(); coach = c.data || null;
      if (coach && (coach.ai || {}).morning === false) { card.hidden = true; return; }
      const today = iso(new Date());
      const r = await d.sb.from('ai_daily').select('*').eq('client_id', me.id).eq('day', today).maybeSingle();
      if (r.error) { card.hidden = true; return; } // manca step 9
      if (r.data) return paint(r.data);
      if (new Date().getHours() < 5) return;
      if (window.PRIVACY && !(await window.PRIVACY.aiOk())) return; // GDPR: niente AI senza il consenso del cliente
      const wk = await workoutsToday();
      const ctx = context() + (wk ? `\nSchede di allenamento assegnate: ${wk}.` : '');
      const { data } = await d.sb.auth.getSession();
      const res = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) },
        body: JSON.stringify({ mode: 'chat', context: `È mattina. Scrivi il messaggio del buongiorno al cliente (se usi il nome scrivi {NOME}): 50-90 parole, una sola priorità per oggi basata sui dati, niente elenchi, niente saluti finali. Se un dato manca non inventarlo.\nDati di oggi:\n${ctx || 'nessun dato registrato'}`, messages: [{ role: 'user', content: 'Scrivimi il messaggio del mattino.' }] }) });
      const j = await res.json().catch(() => ({})); if (!j.text) return;
      const row = { client_id: me.id, day: today, pro_id: prof.pro_id, body: String(j.text).replace(/\{NOME\}/g, String(prof.name || '').split(' ')[0]).trim().slice(0, 2000) };
      const w = await d.sb.from('ai_daily').upsert(row, { onConflict: 'client_id,day' }).select('*').maybeSingle();
      paint(w.data || row);
      try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Messaggio del mattino', { body: row.body.slice(0, 120) }); } catch (e) {}
    } catch (e) {} finally { busy = false; }
  }
  addEventListener('dc-auth', run); if (window.DC) run();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && card.hidden) run(); });
  window.MORNING = { run, context };
})();
