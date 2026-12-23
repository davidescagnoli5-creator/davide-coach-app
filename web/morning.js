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
#mnCard .hi{font-weight:700;margin-bottom:2px}#mnCard ul.tx{white-space:normal;margin:4px 0 0;padding-left:20px}#mnCard ul.tx li{margin:4px 0}#mnCard ul.tx li b{font-weight:700}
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
    // media dei 7 giorni prima (wearable): per dire se oggi HRV e prontezza sono sopra o sotto il solito
    { const prev = Object.values(W).filter(d => d.day < yest && d.day >= iso(Date.now() - 8 * 864e5)), avg = f => { const v = prev.map(f).filter(x => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
      const ha = avg(d => num(d.hrv, d.hrv_ms)), ra = avg(d => num(d.readiness, d.recovery));
      if (hv != null && ha != null) F.push({ k: 'hrvAvg', t: `HRV media dei 7 giorni prima: ${Math.round(ha)} ms.`, v: ha });
      if (rd != null && ra != null) F.push({ k: 'rdAvg', t: `Readiness media dei 7 giorni prima: ${Math.round(ra)}.`, v: ra }); }
    const wk0 = d0.bedEnd; /* solo la sveglia di oggi, mai quella di ieri */ if (wk0 && /^\d{1,2}:\d{2}$/.test(wk0)) F.push({ k: 'sveglia', t: `Orario di sveglia: ${wk0}.`, v: wk0 });
    const lat = num(d0.latencyMin, d1.latencyMin, d0.latency_min, d1.latency_min); if (lat != null) F.push({ k: 'latenza', t: `Tempo per addormentarsi: ${Math.round(lat)} min.` });
    const stp = num(d1.steps); if (stp != null) F.push({ k: 'passi', t: `Passi ieri: ${Math.round(stp).toLocaleString('it-IT')}.`, v: stp });
    const kt = num(d1.totalKcal, d1.kcalTotal, d1.total_calories); const ka = num(d1.activeKcal, d1.active_calories);
    if (!hideK && (kt != null || ka != null)) F.push({ k: 'kcal', t: `Consumo ieri: ${kt != null ? Math.round(kt).toLocaleString('it-IT') + ' kcal totali' : ''}${kt != null && ka != null ? ', ' : ''}${ka != null ? Math.round(ka).toLocaleString('it-IT') + ' attive' : ''}.` });
    if (d1.workouts) F.push({ k: 'allenIeri', t: `Allenamenti ieri: ${d1.workouts}.` });
    const ws = Object.values(W).filter(d => num(d.weight, d.weight_kg) != null).map(d => ({ day: d.day, w: num(d.weight, d.weight_kg) })).sort((a, b) => a.day < b.day ? -1 : 1);
    if (ws.length) { const l = ws[ws.length - 1], o = ws.find(d => d.day >= iso(Date.now() - 14 * 864e5)); F.push({ k: 'peso', t: `Peso ultimo ${l.w} kg (${l.day})${o && o !== l ? `, 2 settimane fa ${o.w} kg` : ''}.` }); }
    const M = window.MAPAPI && window.MAPAPI.get(); if (M && M.phases) { const wk = Math.floor((Date.now() - new Date(M.start + 'T12:00')) / (7 * 864e5)); const ph = M.phases.find(p => wk >= p.w0 && wk < p.w1); if (ph) F.push({ k: 'mappa', t: `Mappa: settimana ${wk + 1} di ${M.weeks}, fase ${ph.n} "${ph.name}".` }); }
    try { const cf = window.CALCLI && CALCLI.todayFact && CALCLI.todayFact(); if (cf) F.push({ k: 'calendario', t: cf }); } catch (e) {}
    return F;
  }
  function context() { return facts().map(f => f.t).join('\n'); }
  // 20/12 Davide: saluto rivolto alla persona (solo nome proprio) secondo l'ora locale del cliente, che cambia da un giorno
  // all'altro: mattina buongiorno, 12-17 buon pomeriggio, 17-23 buonasera, dopo le 23 «felice di vederti anche a quest'ora».
  // Lo scrive l'app al momento dell'apertura (il testo AI si genera una volta al giorno e non sa a che ora lo leggerai).
  const GREET = {
    mattina: ['Buongiorno {n}, com\'è partita la giornata?', 'Buongiorno {n}! Come ti senti stamattina?', 'Ciao {n}, buongiorno. Come stai oggi?', 'Buongiorno {n}, pront{o} per la giornata?', 'Buongiorno {n}, dormito bene?'],
    pomeriggio: ['Buon pomeriggio {n}, come sta andando la giornata?', 'Ciao {n}, buon pomeriggio! Tutto bene finora?', 'Buon pomeriggio {n}, come procede oggi?', 'Buon pomeriggio {n}, come ti senti a metà giornata?'],
    sera: ['Buonasera {n}, com\'è andata la giornata?', 'Ciao {n}, buonasera! Come ti senti a fine giornata?', 'Buonasera {n}, come è andata oggi?', 'Buonasera {n}, giornata intensa?'],
    notte: ['Ciao {n}, felice di vederti qui anche a quest\'ora tarda. Non sei ancora stanc{o}?', 'Ciao {n}, che piacere vederti anche a quest\'ora. Non hai ancora sonno?', 'Ciao {n}, ancora svegli{o}? Felice di vederti qui anche a tarda sera.', 'Ciao {n}, felice di vederti anche a quest\'ora tarda. Com\'è andata oggi?']
  };
  const slotOf = h => h >= 23 || h < 5 ? 'notte' : h < 12 ? 'mattina' : h < 17 ? 'pomeriggio' : 'sera';
  const sexOf = pr => { const i = (pr && pr.info) || {}, v = String(i.sesso || i.cp_sesso || i.sex || i.gender || '').toLowerCase(); return /^(f|donna|femmina|female)/.test(v) ? 'f' : /^(m|uomo|maschio|male)/.test(v) ? 'm' : ''; };
  const firstName = pr => String((pr && pr.name) || '').trim().split(/\s+/)[0] || '';
  function greet(date, pr, seed) {
    const d = date || new Date(), slot = slotOf(d.getHours()), sx = sexOf(pr), n = firstName(pr);
    const pool = GREET[slot].filter(x => sx || !x.includes('{o}')); // sesso non noto: solo frasi senza maschile/femminile
    let hsh = 0; for (const c of String(seed != null ? seed : iso(d) + slot)) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
    const t = pool[hsh % pool.length];
    return t.replace(/\{o\}/g, sx === 'f' ? 'a' : 'o').replace(n ? /\{n\}/g : / \{n\}/g, n);
  }
  // Mai studi, fonti, PMID, DOI o link nel messaggio al cliente (la letteratura serve all'AI, non a chi legge), e niente
  // saluto scritto dall'AI: il saluto per fascia oraria lo mette l'app.
  function cleanBody(t) {
    let L = String(t || '').split('\n');
    const cut = L.findIndex(x => /^\s*(\*\*)?(fonti|bibliografia|riferimenti|references|sources)\b/i.test(x)); if (cut >= 0) L = L.slice(0, cut);
    L = L.map(x => x.replace(/\[S\d+\][^\n]*?(PMID|DOI)[^\n]*/gi, '').replace(/\[S\d+(?:\s*[,;]\s*S?\d+)*\]/g, '').replace(/\(?\s*(PMID|DOI)\s*:?\s*[^\s;,)]+\s*\)?[;,]?/gi, '').replace(/https?:\/\/\S+/g, '').replace(/\b10\.\d{4,}\/\S+/g, '').replace(/\s{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').trimEnd());
    L = L.filter(x => x.trim() && !/^[\s.;,:-]*$/.test(x));
    if (L.length) { L[0] = L[0].replace(/^\s*(buongiorno|buon pomeriggio|buonasera|buona sera|buona giornata|ciao|salve|hey|ehi)\b[^,.!?\n]*[,.!?]\s*/i, ''); if (!L[0].trim()) L.shift(); }
    return L.join('\n').trim();
  }
  // Riepilogo deterministico dai dati (nessuna AI): usato solo quando l'AI non è disponibile.
  // 19/12 Davide: elenco puntato delle cose principali, una frase breve per punto. Allenamento = solo il nome della seduta
  // (niente nome del programma), poi alimentazione, integrazione e com'è la giornata (calendario condiviso, se c'è).
  function fallbackText(F, wk, sp) {
    const g = f => F.find(x => x.k === f), L = [];
    if (wk && typeof wk === 'object') L.push(wk.done ? 'Allenamento: settimana completata, oggi recupero.' : `Allenamento: ${wk.name}.`);
    else if (wk) L.push(`Allenamento: ${wk}.`);
    const P = window.NUTRI && window.NUTRI.plan();
    if (P) { const hk = P.show_kcal === false, n = (P.meals || []).length; L.push(`Alimentazione: ${P.mode === 'macros' ? 'pasti liberi sui macro' : n + (n === 1 ? ' pasto' : ' pasti')}${hk ? '' : ', ' + P.kcal + ' kcal'}. Segnali nel diario.`); }
    else if (g('diarioVuoto')) L.push('Alimentazione: registra i pasti nel diario.');
    if (sp && sp.length) L.push(`Integrazione: ${sp.slice(0, 4).join(', ')}${sp.length > 4 ? ' e altri ' + (sp.length - 4) : ''}.`);
    const cal = g('calendario');
    if (cal) { const m = /impegni ([^.(]+)/.exec(cal.t); L.push(m ? `Giornata: impegni ${m[1].trim()}. Organizza allenamento e pasti attorno.` : 'Giornata: nessun impegno in calendario.'); }
    // wearable: un punto solo, direzionale (cosa fare oggi), con HRV/prontezza rispetto al solito
    const sl = g('sonno'), rd = g('readiness'), hv = g('hrv'), ha = g('hrvAvg'), ra = g('rdAvg');
    const low = (sl && sl.v < 360) || (rd && rd.v < 60) || (hv && ha && hv.v < ha.v * 0.9) || (rd && ra && rd.v < ra.v - 8);
    const high = !low && ((hv && ha && hv.v > ha.v * 1.08) || (rd && ra && rd.v > ra.v + 5) || (rd && rd.v >= 85));
    const dat = [hv ? `HRV ${Math.round(hv.v)}${ha ? (hv.v < ha.v * 0.95 ? ' (sotto la media ' + Math.round(ha.v) + ')' : hv.v > ha.v * 1.05 ? ' (sopra la media ' + Math.round(ha.v) + ')' : ' (nella media)') : ''}` : '', rd ? `prontezza ${Math.round(rd.v)}${ra && Math.abs(rd.v - ra.v) >= 5 ? (rd.v > ra.v ? ' ↑' : ' ↓') : ''}` : '', sl ? 'sonno ' + Math.floor(sl.v / 60) + ' h ' + Math.round(sl.v % 60) : '', g('sveglia') ? 'sveglia alle ' + g('sveglia').v : ''].filter(Boolean);
    if (dat.length) L.unshift(`Corpo: ${dat.join(', ')}. ${low ? 'Oggi intensità moderata, cura sonno e pasti.' : high ? 'Giornata buona per spingere.' : 'Allenati come da programma.'}`);
    if (!L.length) L.push('Segui il piano e registra pasti e allenamento.');
    const intro = !dat.length ? 'Ecco cosa ti aspetta oggi:' : low ? 'Dai tuoi dati vedo che oggi il recupero è sotto il solito: andiamo con criterio.' : high ? 'Dai tuoi dati oggi sei in gran forma, sfruttiamola.' : 'Dai tuoi dati oggi sei nella norma, si va come da programma.';
    return intro + '\n' + L.map(x => '- ' + x).join('\n');
  }
  // seduta da fare oggi: programma in corso (CYC.nowSplit, come in Allenamento) e prima seduta della settimana non ancora fatta
  async function workoutsToday() {
    try {
      const sb = dc().sb;
      const r = await sb.from('workouts').select('id,client_id,pro_id,name,items,weeks,start_date,pos,archived,created_at,cycle,src').eq('client_id', me.id).or('archived.is.null,archived.eq.false').order('pos').order('created_at');
      const WK = (r.data || []).filter(w => !(w.cycle && (w.cycle.st === 'draft' || w.cycle.st === 'ok')));
      if (!WK.length) return null;
      const sess = (w, ws) => window.PNAME ? PNAME.sess(w, ws) : String(w.name || '').split(' · ').pop();
      const S = window.CYC && CYC.nowSplit ? CYC.nowSplit(WK) : null;
      if (!S || !S.g) return { name: sess(WK[0], WK) };
      const G = S.g, n = G.start ? Math.floor((new Date(iso(new Date()) + 'T12:00:00') - new Date(G.start + 'T12:00:00')) / (7 * 864e5)) : 0;
      if (n < 0 || n >= G.weeks) return null; // programma non ancora iniziato o concluso: niente seduta di oggi
      const d0 = G.start ? iso(new Date(G.start + 'T12:00:00').getTime() + n * 7 * 864e5) : iso(Date.now() - 6 * 864e5);
      const W = G.W.filter(w => CYC.gOn(G, w, n) && !(G.off && !(w.items || []).length));
      const lg = await sb.from('workout_logs').select('workout_id,done_at').eq('client_id', me.id).gte('done_at', d0).limit(50);
      const done = new Set((lg.data || []).map(l => l.workout_id));
      const nx = W.find(w => !done.has(w.id));
      return nx ? { name: sess(nx, G.W) } : (W.length ? { done: true } : null);
    } catch (e) { console.warn('[morning] schede non lette', e); return null; }
  }
  // integratori della settimana in corso (nomi, senza dosi: il dettaglio è in Integrazione)
  async function suppsToday() {
    try { const r = await dc().sb.from('supp_plans').select('plan').eq('client_id', me.id).maybeSingle(); const P = r.data && r.data.plan; if (!P || P.off) return [];
      return (P.items || []).map(i => String(i.name || '').replace(/\s*\(.*?\)\s*/g, ' ').trim()).filter(Boolean); } catch (e) { return []; }
  }
  const wkTxt = wk => !wk ? '' : wk.done ? 'settimana di allenamento già completata' : wk.name;
  // testo con righe «- …» → elenco puntato; altrimenti testo normale (messaggi AI dei giorni passati)
  function bodyHtml(t0, hi) {
    const t = cleanBody(t0), H = hi ? `<div class="hi">${esc(hi)}</div>` : '';
    const L = String(t || '').split('\n').map(x => x.trim()).filter(Boolean), isB = x => /^[-•*]\s+/.test(x);
    if (L.filter(isB).length < 2) return `${H}<div class="tx">${esc(t)}</div>`;
    const head = L.filter(x => !isB(x)), items = L.filter(isB).map(x => x.replace(/^[-•*]\s+/, ''));
    const li = x => { const m = /^([^:]{2,22}):\s*(.+)$/.exec(x); return `<li>${m ? `<b>${esc(m[1])}:</b> ${esc(m[2])}` : esc(x)}</li>`; };
    return `${H}${head.length ? `<div style="font-weight:${H ? 400 : 600}">${esc(head.join(' '))}</div>` : ''}<ul class="tx">${items.map(li).join('')}</ul>`;
  }

  const aiImg = async () => { if (!coach) return ''; const v = coach.avatar_ai_url || ((coach.prefs || {}).avatar_ai_url) || ''; if (!v) return ''; return /^https?:/.test(v) ? v : await signed('media', v); };
  let fallbackShown = false;
  async function paint(row, opt) {
    if (!row) { card.hidden = true; return; }
    const isAI = !(opt && opt.fallback);
    fallbackShown = !isAI;
    const nm = (coach && ((coach.ai || {}).nome || coach.name)) || 'Coach AI';
    card.hidden = false;
    const head = isAI ? `Messaggio del mattino · ${esc(nm)} · scritto dall'AI` : `<span title="Messaggio AI non disponibile${opt && opt.why ? ': ' + esc(opt.why) : ''}">Riepilogo del mattino · dai tuoi dati</span>`;
    card.innerHTML = `<div class="av" id="mnAv">${isAI ? esc(String(nm).slice(0, 1)) : '☀'}</div><div style="flex:1;min-width:0"><small>${head}</small>${bodyHtml(row.body, greet(new Date(), prof))}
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
    const fb = async why => { const F = facts(); const [wk, sp] = await Promise.all([workoutsToday(), suppsToday()]); paint({ body: fallbackText(F, wk, sp) }, { fallback: true, why }); };
    try {
      let c = await d.sb.from('profiles').select('id,name,ai,avatar_path,avatar_url,avatar_ai_url,prefs,glb_path').eq('id', prof.pro_id).maybeSingle();
      if (c.error && /avatar_ai_url|avatar_url|column/.test(c.error.message || '')) c = await d.sb.from('profiles').select('id,name,ai,avatar_path,prefs,glb_path').eq('id', prof.pro_id).maybeSingle();
      if (c.error) c = await d.sb.from('profiles').select('id,name,ai,prefs').eq('id', prof.pro_id).maybeSingle(); // colonne opzionali mancanti: bastano nome e impostazioni AI
      if (c.error) { console.warn('[morning] profilo coach non letto', c.error); return fb('dati del coach non disponibili'); }
      coach = c.data || null;
      if (coach && (coach.ai || {}).morning === false) { card.hidden = true; return; } // il coach ha disattivato il messaggio del mattino
      const today = iso(new Date());
      const r = await d.sb.from('ai_daily').select('*').eq('client_id', me.id).eq('day', today).maybeSingle();
      if (r.error) console.warn('[morning] ai_daily non letta (step 9?)', r.error);
      if (r.data && !/PMID|DOI|pubmed|\[S\d+\]/i.test(r.data.body || '')) return paint(r.data); // messaggio con studi (r238-r240): si riscrive
      // Card giornaliera: compare alla prima apertura del giorno, dalle 00:00 in poi (ai_daily è per giorno: una sola generazione al giorno).
      if (window.PRIVACY && !(await window.PRIVACY.aiOk())) { console.warn('[morning] consenso AI non attivo: riepilogo dati'); return fb('consenso AI non attivo'); }
      const [wk, sp] = await Promise.all([workoutsToday(), suppsToday()]);
      const F = facts();
      const ctx = F.map(f => f.t).join('\n') + (wk ? `\nAllenamento di oggi (nome della seduta, senza nome del programma): ${wkTxt(wk)}.` : '') + (sp.length ? `\nIntegratori del piano: ${sp.join(', ')}.` : '');
      const { data } = await d.sb.auth.getSession();
      const res = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) },
        body: JSON.stringify({ mode: 'chat', purpose: 'morning', science: false, context: `Scrivi il messaggio che il cliente legge quando entra nell'app oggi, rivolto direttamente a lui con il tu, come se gli parlassi. NON scrivere il saluto né il suo nome: il saluto per l'ora del giorno lo aggiunge l'app. Prima riga: una o due frasi brevi e colloquiali che partono dai suoi dati di oggi (es. "Vedo dai tuoi dati che hai dormito 7 ore e la prontezza è un po' sotto il solito: oggi andiamo con criterio."). Poi un elenco puntato, ogni punto su una riga che inizia con "- ", da 3 a 6 punti, frasi brevi (massimo 18 parole), pratiche e operative: Corpo (stato attuale dal wearable: HRV, prontezza, sonno, orario di sveglia, differenze rispetto ai giorni prima e cosa ne segue), Allenamento (solo il nome della seduta, mai il nome del programma, e come affrontarla), Alimentazione, Integrazione, Giornata (in base al calendario, se c'è). Inizia ogni punto con la parola chiave e i due punti, es. "- Allenamento: Upper A.". Niente studi, fonti, citazioni, PMID, DOI o link: al cliente non interessano. Niente saluti finali. Se un dato manca salta il punto, non inventarlo.\nDati di oggi:\n${ctx || 'nessun dato registrato'}`, messages: [{ role: 'user', content: 'Scrivimi il messaggio del mattino.' }] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.text) { console.warn('[morning] AI non disponibile', res.status, j && j.error); return fb('AI non attiva per il tuo piano o servizio non raggiungibile'); }
      const row = { client_id: me.id, day: today, pro_id: prof.pro_id, body: cleanBody(String(j.text).replace(/\{NOME\}/g, firstName(prof))).slice(0, 2000) };
      const w = await d.sb.from('ai_daily').upsert(row, { onConflict: 'client_id,day' }).select('*').maybeSingle();
      if (w.error) console.warn('[morning] messaggio AI non salvato in ai_daily', w.error);
      paint(w.data || row);
      try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Messaggio del mattino', { body: row.body.slice(0, 120) }); } catch (e) {}
    } catch (e) { console.warn('[morning] errore', e); try { await fb('errore temporaneo'); } catch (x) { console.warn('[morning] fallback fallito', x); } } finally { busy = false; }
  }
  addEventListener('dc-auth', run); if (window.DC) run();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (card.hidden || fallbackShown) && Date.now() - lastTry > 30 * 60e3) run(); });
  window.MORNING = { run, context, facts, fallbackText, greet, cleanBody, slotOf };
})();
