/* Messaggio del mattino dell'AI del coach (in Dashboard/Oggi) con immagine del Coach AI.
   Si crea alla prima apertura del giorno (dalle 00:00) dai dati osservati: piano del giorno, scheda, diario di ieri,
   peso, sonno, attività e aggregati wearable (readiness/HRV/FC Oura inclusi). Se l'AI non è
   disponibile (consenso, piano AI/BYOK, errore) la card mostra un riepilogo deterministico dai
   dati, etichettato come tale: mai un falso messaggio AI, mai errori silenziosi. */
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

  // Dati osservati del cliente (piano, diario, dispositivi incl. Oura, peso, mappa).
  // Aggregati giornalieri già presenti nell'app: vanno all'AI del coach (/api/coach) e, in
  // assenza dell'AI, alimentano il riepilogo deterministico. Nessun dato grezzo lascia l'app.
  function facts() {
    const F = [], today = iso(new Date()), yest = iso(Date.now() - 864e5);
    const P = window.NUTRI && window.NUTRI.plan();
    const hideK = P && P.show_kcal === false, hideM = P && P.show_macros === false;
    if (P) F.push({ k: 'piano', t: `Piano alimentare di oggi: ${P.mode === 'macros' ? 'solo macro, pasti liberi' : (P.meals || []).length + ' pasti'}${hideK ? '' : `; ${P.kcal} kcal`}${hideM ? '' : `, ${P.p} g proteine, ${P.c} g carboidrati, ${P.f} g grassi`}.${(hideK || hideM) ? ' Il coach NON vuole che il cliente veda ' + [hideK ? 'le calorie' : '', hideM ? 'i grammi dei macro' : ''].filter(Boolean).join(' e ') + ': non scriverli.' : ''}` });
    let diaryY = null;
    try { const R = JSON.parse(localStorage.getItem('diary:' + yest) || '[]'); if (R.length) diaryY = R; } catch (e) {}
    if (!diaryY && window.DIARY && window.DIARY.day() === yest) { const R = window.DIARY.rows(); if (R.length) diaryY = R; }
    if (diaryY) F.push({ k: 'diario', t: `Diario di ieri: ${diaryY.length} voci${hideK ? '' : `, ${Math.round(diaryY.reduce((a, r) => a + (+r.kcal || 0), 0))} kcal`}.`, n: diaryY.length });
    else F.push({ k: 'diarioVuoto', t: 'Diario di ieri: nessuna voce registrata.' });
    // dispositivi: tutti i provider, Oura per ultimo (autorevole sui suoi giorni)
    let S = {}; try { S = JSON.parse(localStorage.getItem('appsalute') || '{}'); } catch (e) {}
    const W = {};
    const merge = days => (days || []).forEach(d => { if (d && d.day) W[d.day] = Object.assign(W[d.day] || {}, d); });
    Object.keys(S.wd || {}).filter(k => k !== 'oura').forEach(k => merge(S.wd[k]));
    merge(S.csv); merge((S.wd || {}).oura);
    const d0 = W[today] || {}, d1 = W[yest] || {};
    const num = (...vs) => { for (const v of vs) if (v != null && v !== '' && isFinite(+v)) return +v; return null; };
    const sl = num(d0.sleepMin, d1.sleepMin); if (sl != null) F.push({ k: 'sonno', t: `Sonno ultima notte: ${Math.floor(sl / 60)} h ${Math.round(sl % 60)} min.`, v: sl });
    const rd = num(d0.readiness, d1.readiness, d0.recovery, d1.recovery); if (rd != null) F.push({ k: 'readiness', t: `Readiness Oura: ${Math.round(rd)} su 100.`, v: rd });
    const hv = num(d0.hrv, d1.hrv, d0.hrv_ms, d1.hrv_ms); if (hv != null) F.push({ k: 'hrv', t: `HRV: ${Math.round(hv)} ms.`, v: hv });
    const rh = num(d0.rhr, d1.rhr, d0.resting_hr, d1.resting_hr, d0.hrMin, d1.hrMin); if (rh != null) F.push({ k: 'fc', t: `FC a riposo: ${Math.round(rh)} bpm.`, v: rh });
    const lat = num(d0.latencyMin, d1.latencyMin, d0.latency_min, d1.latency_min); if (lat != null) F.push({ k: 'latenza', t: `Tempo per addormentarsi: ${Math.round(lat)} min.` });
    const stp = num(d1.steps); if (stp != null) F.push({ k: 'passi', t: `Passi ieri: ${Math.round(stp).toLocaleString('it-IT')}.`, v: stp });
    const kt = num(d1.totalKcal, d1.kcalTotal, d1.total_calories, d1.kcal, d1.calories); const ka = num(d1.activeKcal, d1.active_calories);
    if (!hideK && (kt != null || ka != null)) F.push({ k: 'kcal', t: `Consumo ieri: ${kt != null ? Math.round(kt).toLocaleString('it-IT') + ' kcal totali' : ''}${kt != null && ka != null ? ', ' : ''}${ka != null ? Math.round(ka).toLocaleString('it-IT') + ' attive' : ''}.` });
    if (d1.workouts) F.push({ k: 'allenIeri', t: `Allenamenti ieri: ${d1.workouts}.` });
    const ws = Object.values(W).filter(d => num(d.weight, d.weight_kg) != null).map(d => ({ day: d.day, w: num(d.weight, d.weight_kg) })).sort((a, b) => a.day < b.day ? -1 : 1);
    if (ws.length) { const l = ws[ws.length - 1], o = ws.find(d => d.day >= iso(Date.now() - 14 * 864e5)); F.push({ k: 'peso', t: `Peso ultimo ${l.w} kg (${l.day})${o && o !== l ? `, 2 settimane fa ${o.w} kg` : ''}.` }); }
    const M = window.MAPAPI && window.MAPAPI.get(); if (M && M.phases) { const wk = Math.floor((Date.now() - new Date(M.start + 'T12:00')) / (7 * 864e5)); const ph = M.phases.find(p => wk >= p.w0 && wk < p.w1); if (ph) F.push({ k: 'mappa', t: `Mappa: settimana ${wk + 1} di ${M.weeks}, fase ${ph.n} "${ph.name}".` }); }
    try { const cf = window.CALCLI && CALCLI.todayFact && CALCLI.todayFact(); if (cf) F.push({ k: 'calendario', t: cf }); } catch (e) {}
    return F;
  }
  function context() { return facts().map(f => f.t).join('\n'); }
  // Riepilogo deterministico dai dati (nessuna AI): usato solo quando l'AI non è disponibile.
  function fallbackText(F, wk) {
    const g = f => F.find(x => x.k === f);
    const nome = String((prof && prof.name) || '').split(' ')[0];
    const lines = [`Buongiorno${nome ? ' ' + nome : ''}. Ecco la tua situazione di oggi, dai dati registrati.`];
    if (wk) lines.push(`Allenamento in programma: ${wk}.`);
    const sl = g('sonno'), rd = g('readiness');
    if (sl) lines.push(`Hai dormito ${sl.t.replace('Sonno ultima notte: ', '').replace('.', '')}${rd ? `, readiness ${Math.round(rd.v)} su 100` : ''}.`);
    else if (rd) lines.push(`Readiness di oggi: ${Math.round(rd.v)} su 100.`);
    const pri = (sl && sl.v < 360) ? 'Priorità di oggi: recupera. Allenamento leggero o tecnica, cena presto e a letto prima del solito.'
      : (rd && rd.v < 60) ? 'Priorità di oggi: readiness bassa, tieni l\'intensità moderata e cura sonno e pasti.'
      : wk ? 'Priorità di oggi: porta a casa l\'allenamento in programma e registra i pasti nel diario.'
      : g('diarioVuoto') ? 'Priorità di oggi: registra i pasti nel diario, così il coach vede come stai andando.'
      : 'Priorità di oggi: segui il piano e registra pasti e allenamento, così i dati restano aggiornati.';
    lines.push(pri);
    const extra = ['passi', 'kcal', 'peso'].map(k => g(k)).filter(Boolean).map(f => f.t.replace(/\.$/, ''));
    if (extra.length) lines.push(extra.join(' · ') + '.');
    return lines.join(' ');
  }
  async function workoutsToday() { try { const r = await dc().sb.from('workouts').select('name').eq('client_id', me.id).limit(10); return (r.data || []).map(w => w.name).join(', '); } catch (e) { console.warn('[morning] schede non lette', e); return ''; } }

  const aiImg = async () => { if (!coach) return ''; const v = coach.avatar_ai_url || ((coach.prefs || {}).avatar_ai_url) || ''; if (!v) return ''; return /^https?:/.test(v) ? v : await signed('media', v); };
  let fallbackShown = false;
  async function paint(row, opt) {
    if (!row) { card.hidden = true; return; }
    const isAI = !(opt && opt.fallback);
    fallbackShown = !isAI;
    const nm = (coach && ((coach.ai || {}).nome || coach.name)) || 'Coach AI';
    card.hidden = false;
    const head = isAI ? `Messaggio del mattino · ${esc(nm)} · scritto dall'AI` : `Riepilogo del mattino · dai tuoi dati · messaggio AI non disponibile${opt && opt.why ? ' (' + esc(opt.why) + ')' : ''}`;
    card.innerHTML = `<div class="av" id="mnAv">${isAI ? esc(String(nm).slice(0, 1)) : '☀'}</div><div style="flex:1;min-width:0"><small>${head}</small><div class="tx">${esc(row.body)}</div>
      <div class="ac"><a class="btn lt" href="#coach" style="padding:5px 12px;font-size:13px">${isAI ? 'Rispondi al Coach AI' : 'Apri Coach AI'}</a>${isAI && coach && coach.glb_path && (coach.ai || {}).show_avatar !== false ? `<button type="button" id="mnAv3">${window.__coachGlbOn ? 'Torna al mio avatar' : 'Vedi l\'avatar del coach'}</button>` : ''}${isAI && coach && (coach.ai || {}).show_avatar !== false ? `<button type="button" id="mnAvT">${showAv() ? 'Nascondi immagine AI' : 'Mostra immagine AI'}</button>` : ''}</div></div>`;
    if (isAI && showAv()) { const u = await aiImg(); if (u) { const a = $('mnAv'); if (a) { a.style.backgroundImage = `url("${u}")`; a.textContent = ''; } } }
    const t = $('mnAvT'); if (t) t.onclick = () => { localStorage.setItem('coachAvOff', showAv() ? '1' : '0'); paint(row, opt); };
    const g = $('mnAv3'); if (g) g.onclick = async () => {
      if (window.__coachGlbOn) { window.__coachGlbOn = false; window.viewOwnGLB && await window.viewOwnGLB(); paint(row, opt); return; }
      g.disabled = true; g.textContent = 'Carico…';
      try { const u = await signed('media', coach.glb_path); const buf = await (await fetch(u)).arrayBuffer(); await window.viewGLB(buf); window.__coachGlbOn = true; $('stage') && $('stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      catch (e) { const tt = $('toast'); if (tt) { tt.textContent = 'Avatar del coach non disponibile ora'; tt.hidden = false; setTimeout(() => tt.hidden = true, 3000); } }
      paint(row, opt);
    };
  }
  let lastTry = 0;
  async function run() {
    const d = dc(); me = d.me; prof = d.prof;
    if (!me || !prof || prof.role !== 'client' || !prof.pro_id || busy) { if (!me || !prof || prof.role !== 'client') card.hidden = true; return; }
    busy = true; lastTry = Date.now();
    const fb = async why => { const F = facts(); const wk = await workoutsToday(); paint({ body: fallbackText(F, wk) }, { fallback: true, why }); };
    try {
      let c = await d.sb.from('profiles').select('id,name,ai,avatar_path,avatar_url,avatar_ai_url,prefs,glb_path').eq('id', prof.pro_id).maybeSingle();
      if (c.error && /avatar_ai_url|avatar_url|column/.test(c.error.message || '')) c = await d.sb.from('profiles').select('id,name,ai,avatar_path,prefs,glb_path').eq('id', prof.pro_id).maybeSingle();
      if (c.error) { console.warn('[morning] profilo coach non letto', c.error); return fb('dati del coach non disponibili'); }
      coach = c.data || null;
      if (coach && (coach.ai || {}).morning === false) { card.hidden = true; return; } // il coach ha disattivato il messaggio del mattino
      const today = iso(new Date());
      const r = await d.sb.from('ai_daily').select('*').eq('client_id', me.id).eq('day', today).maybeSingle();
      if (r.error) console.warn('[morning] ai_daily non letta (step 9?)', r.error);
      if (r.data) return paint(r.data);
      // Card giornaliera: compare alla prima apertura del giorno, dalle 00:00 in poi (ai_daily è per giorno: una sola generazione al giorno).
      if (window.PRIVACY && !(await window.PRIVACY.aiOk())) { console.warn('[morning] consenso AI non attivo: riepilogo dati'); return fb('consenso AI non attivo'); }
      const wk = await workoutsToday();
      const F = facts();
      const ctx = F.map(f => f.t).join('\n') + (wk ? `\nSchede di allenamento assegnate: ${wk}.` : '');
      const { data } = await d.sb.auth.getSession();
      const res = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) },
        body: JSON.stringify({ mode: 'chat', context: `È mattina. Scrivi il messaggio del buongiorno al cliente (se usi il nome scrivi {NOME}): 50-90 parole, una sola priorità per oggi basata sui dati, niente elenchi, niente saluti finali. Se un dato manca non inventarlo.\nDati di oggi:\n${ctx || 'nessun dato registrato'}`, messages: [{ role: 'user', content: 'Scrivimi il messaggio del mattino.' }] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.text) { console.warn('[morning] AI non disponibile', res.status, j && j.error); return fb('AI non attiva per il tuo piano o servizio non raggiungibile'); }
      const row = { client_id: me.id, day: today, pro_id: prof.pro_id, body: String(j.text).replace(/\{NOME\}/g, String(prof.name || '').split(' ')[0]).trim().slice(0, 2000) };
      const w = await d.sb.from('ai_daily').upsert(row, { onConflict: 'client_id,day' }).select('*').maybeSingle();
      if (w.error) console.warn('[morning] messaggio AI non salvato in ai_daily', w.error);
      paint(w.data || row);
      try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Messaggio del mattino', { body: row.body.slice(0, 120) }); } catch (e) {}
    } catch (e) { console.warn('[morning] errore', e); try { await fb('errore temporaneo'); } catch (x) { console.warn('[morning] fallback fallito', x); } } finally { busy = false; }
  }
  addEventListener('dc-auth', run); if (window.DC) run();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (card.hidden || fallbackShown) && Date.now() - lastTry > 30 * 60e3) run(); });
  window.MORNING = { run, context, facts, fallbackText };
})();
