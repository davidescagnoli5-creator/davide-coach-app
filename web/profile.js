/* Sezione Profilo (window.PROFILO): dati personali/antropometrici, ritmo circadiano e Dati salute.
   Il ritmo circadiano è calcolato con lo stesso motore della vista professionista (CIRCCORE.profile,
   stessi ingressi: health_days 200 giorni, circ_entries, workout_logs 120 giorni, cfg da circ_profiles):
   a parità di dati i valori lato utente e lato coach sono identici. Tipo/ritmo effettivi seguono la
   scelta del coach quando presente (come nel pannello professionista). Le categorie Dati salute sono
   rese da devices.js (renderHealthIn) con gli stessi grafici e zoom della Dashboard.
   Il nucleo puro (buildCirc/trendWindows/anthro) gira anche in Node per i test. */
(function (root) {
  const DAY = 864e5;
  const TREND_DAYS = [7, 14, 30];

  function core() { return root.CIRCCORE || (typeof require !== 'undefined' ? null : null); }

  /* Ingressi identici a CIRC.load (coach): cfg con gli stessi default, finestre 200/120 giorni. */
  function buildCirc(K, X) {
    X = X || {};
    const row = X.row || null;
    const cfg = Object.assign({ wdays: [1, 2, 3, 4, 5], every: 14, qEvery: 6 }, (row && row.cfg) || {});
    const H = X.H || [], E = X.E || [], L = X.L || [];
    const auto = K.profile({ H, E, L, cfg, now: X.now });
    const roll = K.rolling({ H, E, cfg, now: X.now }, 180, 7);
    const effType = (row && row.type) || auto.type || null;
    const effPattern = (row && row.pattern) || auto.pattern || null;
    const trend = TREND_DAYS.map(d => {
      const p = K.profile({ H, E, L, cfg: Object.assign({}, cfg, { days: d }), now: X.now });
      return { days: d, msfsc: p.msfsc, type: p.type, sd: p.sd, sjl: p.sjl, n: p.n, nW: p.nW, nF: p.nF, conf: p.conf };
    });
    const empty = auto.msfsc == null && !effType;
    return { cfg, row, auto, roll, effType, effPattern, trend, empty };
  }

  /* Dati antropometrici da profiles.info + ultimo peso dai dispositivi (solo valori reali). */
  function anthro(info, lastWeight, now) {
    info = info || {}; now = now || Date.now();
    const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
    const cm = num(info.altezza), kgInfo = num(info.peso), kgDev = num(lastWeight);
    const kg = kgDev != null ? kgDev : kgInfo;
    let eta = null;
    if (info.nascita) { const t = new Date(info.nascita); if (isFinite(t)) eta = Math.floor((now - t) / (365.25 * DAY)); }
    const bmi = cm && kg ? Math.round(kg / Math.pow(cm / 100, 2) * 10) / 10 : null;
    return { eta, cm, kg, kgSrc: kgDev != null ? 'dispositivo' : kgInfo != null ? 'profilo' : null, bmi, fat: num(info.grasso), vita: num(info.vita), missing: [!cm && 'Altezza', !eta && 'Data di nascita', !kg && 'Peso'].filter(Boolean) };
  }

  const API = { buildCirc, anthro, TREND_DAYS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  root.PROFILO = API;

  /* ===================== DOM ===================== */
  const dc = () => root.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ini = n => (String(n || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('') || '?').toUpperCase();
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const K = () => root.CIRCCORE;
  const F = m => K().fmt(m), FD = m => K().fmtDur(m);
  const MISSING = e => e && /does not exist|42P01|schema cache/i.test((e.message || '') + (e.code || ''));
  let st = null; // { circ, range, at }

  const css = document.createElement('style');
  css.textContent = `.pfH{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.pfH .pic{width:84px;height:84px;border-radius:50%;background:var(--blu) center/cover;color:var(--tx-onacc,#fff);display:grid;place-items:center;font-size:28px;font-weight:800;flex:none}
.pfH h2{margin:0}.pfK{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin:10px 0}
.pfK div{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:8px 10px;min-width:0}
.pfK small{display:block;font-size:12px;opacity:.75;line-height:1.3}.pfK b{font-size:17px;white-space:nowrap}
.pfT{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:20px;line-height:1.2}
.pfT i{width:14px;height:14px;border-radius:50%;flex:none}
.pfTag{display:inline-block;font-size:12px;border-radius:99px;padding:2px 9px;margin:4px 4px 0 0;background:var(--ice,#e7f1fd);color:var(--blu2,#0b4fb0)}
.pfTag.w{background:#fff1dc;color:var(--tx-warn,#8a5200)}.pfTag.r{background:#fde5e5;color:var(--tx-err,#9b1c1c)}
.pfConf{height:6px;border-radius:9px;background:var(--line);overflow:hidden;margin:6px 0 2px}.pfConf span{display:block;height:100%;background:var(--blu)}
.pfTrend{width:100%;border-collapse:collapse;font-size:14px}.pfTrend th,.pfTrend td{padding:6px 4px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
.pfRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.pfChart{width:100%;overflow:hidden;border:1px solid var(--line);border-radius:14px;background:var(--card,var(--bg));padding:8px 6px 4px;margin-top:12px}
.pfChart svg{display:block;width:100%;height:auto}.pfChartHead{display:flex;gap:10px;align-items:flex-start;margin:0 6px 4px}.pfChartHead b{flex:1;min-width:0;line-height:1.3}.pfRange{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-left:auto}.pfRange button{min-width:64px}
.pfSrc{width:100%;border-collapse:collapse;font-size:14px}.pfSrc td{padding:6px 4px;border-top:1px solid var(--line);vertical-align:top}
.pfSug{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--bg)}
.pfSug.on{border-color:var(--blu);background:var(--ice,#e7f1fd)}`;
  document.head.appendChild(css);

  const circCacheKey = () => { const { me } = dc(); return me ? 'pfCirc:' + me.id : null; };
  function circCacheGet() { try { const k = circCacheKey(); return k ? localStorage.getItem(k) : null; } catch (e) { return null; } }
  function circCacheSet(html) { try { const k = circCacheKey(); if (k && html) localStorage.setItem(k, html); } catch (e) {} }
  async function loadCirc(force) {
    if (st && !force && Date.now() - st.at < 60e3) return st;
    const { sb, me } = dc(); if (!sb || !me || !K()) return null;
    const since = K().isoDay(Date.now() - 200 * DAY), lsince = new Date(Date.now() - 120 * DAY).toISOString();
    /* AX r43: tetto 8 s per query (una query lenta non blocca il Profilo) e circ_entries limitate agli ultimi 200 giorni come le altre fonti */
    const q = p => Promise.race([Promise.resolve(p).then(x => x, e => ({ error: e })), new Promise(res => setTimeout(() => res({ error: { message: 'timeout' }, data: null }), 8000))]);
    const runQ = () => Promise.all([
      q(sb.from('circ_profiles').select('type,pattern,auto,note,mods,shared,cfg').eq('client_id', me.id).maybeSingle()),
      q(sb.from('circ_entries').select('id,day,kind,data,by_pro,created_at').eq('client_id', me.id).gte('day', since).order('day', { ascending: false }).limit(400)),
      q(sb.from('health_days').select('day,data').eq('client_id', me.id).gte('day', since).order('day', { ascending: false }).limit(220)),
      q(sb.from('workout_logs').select('done_at,feeling,name').eq('client_id', me.id).gte('done_at', lsince).order('done_at', { ascending: false }).limit(300)),
      q(sb.from('circ_hist').select('*').eq('client_id', me.id).order('at', { ascending: false }).limit(50))
    ]);
    let [pr, en, hd, wl, hi] = await runQ();
    const timedOut = r => r && r.error && r.error.message === 'timeout';
    if ((timedOut(pr) || timedOut(en) || timedOut(hd)) && !MISSING(pr.error) && !MISSING(en.error)) { // secondo tentativo automatico
      [pr, en, hd, wl, hi] = await runQ();
      if (timedOut(pr) || timedOut(en) || timedOut(hd)) return { failed: true };
    }
    if (MISSING(pr.error) || MISSING(en.error)) return { missing: true };
    const H = (hd.data || []).slice().reverse(), E = en.data || [], L = wl.data || [];
    const circ = buildCirc(K(), { H, E, L, row: pr.data || null });
    st = { at: Date.now(), circ, H, E, L, hist: hi.data || [], range: (st && st.range) || 30 };
    return st;
  }

  const kv = (l, v, t) => `<div${t ? ` title="${esc(t)}"` : ''}><small>${esc(l)}</small><b>${v}</b></div>`;
  const typeBadge = t => { const T = K().TYPES[t] || {}; return `<span class="pfT"><i style="background:${T.c || '#9aa7ba'}"></i>${esc(T.l || 'Da definire')}</span>`; };

  function circHtml(s) {
    const c = s.circ, a = c.auto, row = c.row || {}, t = c.effType, pat = c.effPattern, lvl = K().sjlLevel(a.sjl);
    const trainWin = row.cfg && row.cfg.train ? `${row.cfg.train.from}-${row.cfg.train.to}` : null;
    const head = `<h2 style="margin:0 0 6px">Ritmo circadiano</h2>`;
    if (c.empty) {
      return `<div data-noai data-nosearch>${head}
        <p class="note" style="margin:0 0 8px">Il ritmo circadiano si calcola dai tuoi orari di sonno e veglia: servono almeno 3 notti registrate oppure il questionario (12 domande, 2 minuti). Con più notti, anche nei giorni liberi, la stima diventa precisa.</p>
        <div class="pfRow"><button type="button" class="btn" data-pf="quest">Rispondi al questionario (2 min)</button><button type="button" class="btn ghost" data-pf="night">Segna una notte</button><button type="button" class="btn ghost" data-pf="dev">Collega un dispositivo</button></div>
        <p class="note" style="margin:8px 0 0">Con anello, orologio o telefono collegati gli orari del sonno arrivano da soli ogni giorno.</p></div>`;
    }
    const trendRows = c.trend.map(w => `<tr><td><b>Ultimi ${w.days} giorni</b><br><span class="note">${w.n} notti (${w.nW} lavoro + ${w.nF} libere)</span></td><td>${F(w.msfsc)}</td><td>${w.sd == null ? '–' : '± ' + FD(w.sd)}</td><td>${w.sjl == null ? '–' : FD(w.sjl)}</td><td>${w.type ? esc(K().TYPES[w.type].s) : '–'}</td></tr>`).join('');
    const srcRows = a.parts.map(p => `<tr><td><b>${esc(p.l)}</b><br><span class="note">${esc(p.d || '')}</span></td><td>${esc(K().TYPES[p.t] ? K().TYPES[p.t].l : '–')}<br><span class="note">metà sonno libero ${F(p.est)}</span></td></tr>`).join('');
    const mods = row.mods || [];
    return `<div data-noai data-nosearch>${head}
      ${typeBadge(t)}
      <div>${pat ? `<span class="pfTag ${pat === 'regolare' ? '' : 'w'}">${esc(K().PATTERNS[pat])}</span>` : ''}${lvl ? `<span class="pfTag ${lvl === 'alto' ? 'r' : lvl === 'moderato' ? 'w' : ''}">Jet lag sociale ${lvl} · ${FD(a.sjl)}</span>` : ''}${row.type ? '<span class="pfTag">scelto dal coach</span>' : t ? '<span class="pfTag">calcolato dai tuoi dati</span>' : ''}</div>
      ${t && K().CLIENT[t] ? `<p style="margin:8px 0 0">${esc(K().CLIENT[t])}</p>` : ''}
      <div class="pfConf" title="Affidabilità della stima"><span style="width:${Math.round((a.conf || 0) * 100)}%"></span></div>
      <span class="note">Affidabilità della stima ${Math.round((a.conf || 0) * 100)}%${a.type && row.type && a.type !== row.type ? ` · calcolato: ${esc(K().TYPES[a.type].l)}` : ''}</span>
      <div class="pfK">
        ${kv('Punto medio del sonno (giorni liberi, corretto)', F(a.msfsc), 'Metà del sonno nei giorni liberi corretta per il debito di sonno (MSFsc): è il numero che decide il cronotipo')}
        ${kv('Giorni di lavoro', a.onW == null ? '–' : F(a.onW) + ' → ' + F(a.wakeW), 'Addormentamento → risveglio')}
        ${kv('Giorni liberi', a.onF == null ? '–' : F(a.onF) + ' → ' + F(a.wakeF), 'Addormentamento → risveglio')}
        ${kv('Regolarità (scarto tra notti)', a.sd == null ? '–' : '± ' + FD(a.sd), 'Quanto si sposta la metà del sonno da una notte all\'altra, a parità di tipo di giorno')}
        ${kv('Jet lag sociale', a.sjl == null ? '–' : FD(a.sjl), 'Differenza tra metà del sonno nei giorni liberi e in quelli di lavoro')}
        ${kv('Notti usate', a.n ? `${a.n} (${a.nW} + ${a.nF})` : '0', 'Ultimi 60 giorni: prima di giorni di lavoro + prima di giorni liberi')}
        ${a.rmeq ? kv('Questionario rMEQ', a.rmeq.score + '/25') : ''}
        ${trainWin ? kv('Finestra di allenamento consigliata', trainWin) : ''}
      </div>
      <h3 style="margin:14px 0 4px">Andamento 7 · 14 · 30 giorni</h3>
      <table class="pfTrend"><tr><th>Finestra</th><th>Punto medio sonno</th><th>Regolarità</th><th>Jet lag sociale</th><th>Cronotipo</th></tr>${trendRows}</table>
      <div class="pfChart"><div class="pfChartHead"><b>Notti, calendario e allenamenti</b><div class="pfRange">${[7, 14, 30, 60].map(d => `<button type="button" class="chip" data-pfr="${d}" style="min-height:32px;padding:4px 12px;${s.range === d ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">${d} gg</button>`).join('')}</div></div><div id="pfCircChart"></div></div>
      ${srcRows ? `<h3 style="margin:14px 0 4px">Da dove viene la stima</h3><table class="pfSrc">${srcRows}</table>` : ''}
      ${row.note ? `<div class="pfSug on"><b>Dal tuo coach</b><p style="margin:4px 0 0">${esc(row.note)}</p></div>` : ''}
      ${mods.length ? `<h3 style="margin:14px 0 4px">Indicazioni del coach</h3>${mods.map(x => `<div class="pfSug"><b>${esc(x.t)}</b>${x.x ? `<p style="margin:4px 0 0">${esc(x.x)}</p>` : ''}</div>`).join('')}` : ''}
      <div class="pfRow"><button type="button" class="chip" data-pf="night">🌙 Segna una notte</button><button type="button" class="chip" data-pf="quest">Questionario ritmo</button><button type="button" class="chip" data-pf="check">Check veloce</button><button type="button" class="chip" data-pf="re">↻ Aggiorna</button></div>
      <p class="note" style="margin:8px 0 0">Stesso calcolo della vista del coach: dispositivi, diario del sonno, questionario e calendario (solo orari) pesati insieme. I valori si aggiornano con i nuovi dati.</p>
    </div>`;
  }

  /* D1: lato professionista il Profilo non è un percorso cliente: niente questionario/notte/check
     per sé; la card circadiana riassume i clienti e rimanda alle loro schede. */
  async function loadProCirc() {
    const { sb, me } = dc(); if (!sb || !me) return null;
    const q = p => Promise.race([Promise.resolve(p).then(x => x, e => ({ error: e })), new Promise(res => setTimeout(() => res({ error: { message: 'timeout' }, data: null }), 8000))]);
    const [cl, cp] = await Promise.all([
      q(sb.from('profiles').select('id,name').eq('pro_id', me.id).eq('role', 'client').order('name')),
      q(sb.from('circ_profiles').select('client_id,type,auto'))
    ]);
    if (cl.error || cp.error) return { err: true };
    const byId = {}; (cp.data || []).forEach(r => { byId[r.client_id] = r; });
    const rows = (cl.data || []).map(c => { const r = byId[c.id] || {}; const t = r.type || (r.auto && r.auto.type) || null; return { id: c.id, name: c.name || 'Cliente', type: t }; });
    return { rows, withType: rows.filter(x => x.type).length, todo: rows.filter(x => !x.type) };
  }
  function proCircHtml(s) {
    const head = `<h2 style="margin:0 0 6px">Ritmo circadiano dei clienti</h2>`;
    if (!s || s.err) return `${head}<p class="note">Riepilogo non caricato: apri la scheda di un cliente per il suo ritmo circadiano (invio questionario e compilazione assistita sono lì).</p><div class="pfRow"><button type="button" class="btn ghost" data-pf="clients">Apri Clienti</button></div>`;
    const T = K() && K().TYPES || {};
    return `${head}
      <p class="note" style="margin:0 0 8px">Il questionario circadiano lo compila il cliente (o lo compili con lui dalla sua scheda): qui vedi solo lo stato dei tuoi clienti.</p>
      <div class="pfK">${kv('Clienti con cronotipo', s.withType + ' / ' + s.rows.length)}${kv('Questionario da fare', s.todo.length)}</div>
      ${s.todo.length ? `<h3 style="margin:10px 0 4px">Da completare</h3>${s.todo.slice(0, 8).map(x => `<div class="pfRow" style="justify-content:space-between"><span>${esc(x.name)}</span><button type="button" class="chip" data-pf="circ-cl:${esc(x.id)}">Scheda → Ritmo circadiano</button></div>`).join('')}` : '<p class="note">Tutti i clienti hanno un cronotipo.</p>'}
      ${s.rows.filter(x => x.type).slice(0, 8).map(x => `<div class="pfRow" style="justify-content:space-between"><span>${esc(x.name)} · ${esc((T[x.type] || {}).l || x.type)}</span><button type="button" class="chip" data-pf="circ-cl:${esc(x.id)}">Apri scheda</button></div>`).join('')}
      <p class="note" style="margin:8px 0 0">Per vedere l'esperienza del cliente usa «Vedi come cliente» dalla sua scheda: è l'unico percorso cliente lato professionista, in sola lettura.</p>`;
  }

  function anthroHtml(prof, pro) {
    const days = typeof root.HDAYS === 'function' ? root.HDAYS() : [];
    const lastW = [...days].reverse().find(d => d.weight != null);
    const a = anthro(prof.info || {}, lastW ? lastW.weight : null);
    const tiles = [
      a.eta != null && kv('Età', a.eta + ' anni'),
      a.cm && kv('Altezza', a.cm + ' cm'),
      a.kg && kv('Peso', String(a.kg).replace('.', ',') + ' kg', a.kgSrc === 'dispositivo' ? 'Ultimo peso dal dispositivo' : 'Dal profilo'),
      a.bmi && kv('BMI', String(a.bmi).replace('.', ',')),
      a.fat && kv('Massa grassa', String(a.fat).replace('.', ',') + '%'),
      a.vita && kv('Circonferenza vita', a.vita + ' cm')
    ].filter(Boolean).join('');
    const info = typeof root.profileInfoHtml === 'function' ? root.profileInfoHtml(prof.info || {}) : '';
    return `<h2 style="margin:0 0 6px">${pro ? 'I miei dati personali (solo per te)' : 'Dati personali e antropometrici'}</h2>
      ${pro ? '<p class="note" style="margin:0 0 8px">Questi sono i tuoi dati personali da professionista: non sono il percorso di un cliente e i clienti non li vedono.</p>' : ''}
      ${tiles ? `<div class="pfK">${tiles}</div>` : ''}
      ${info}
      ${a.missing.length ? `<p class="note" style="margin:8px 0 0">Mancano: ${esc(a.missing.join(', '))} — completali con "Modifica dati"${pro ? ' per avere BMI sempre aggiornato' : ' per BMI e fabbisogni sempre aggiornati'}.</p>` : ''}
      <div class="pfRow"><button type="button" class="btn" data-pf="edit">${pro ? 'Modifica dati e foto' : 'Modifica dati, foto e icona'}</button>${pro ? '' : '<button type="button" class="btn ghost" data-pf="prog">Aggiungi un progresso</button>'}</div>`;
  }

  async function paint(box) {
    const { me, prof } = dc();
    if (!me || !prof) { box.innerHTML = '<p class="note">Entra con il tuo account per vedere il tuo profilo.</p>'; return; }
    const pro = isPro();
    /* AX r43: il Profilo si disegna subito (intestazione, dati personali, Dati salute); la card circadiana si riempie appena i dati arrivano, senza tenere fermo tutto il resto per 5–10 s. */
    const cachedCirc = pro ? null : circCacheGet(); // primo paint con l'ultimo ritmo calcolato, aggiornamento in sottofondo
    const circ = '<div id="pfCircBox">' + (cachedCirc || '<h2 style="margin:0 0 6px">Ritmo circadiano</h2><p class="note">Calcolo il ritmo circadiano dai tuoi dati…</p>') + '</div>';
    box.innerHTML = `
      <div class="c" style="margin-bottom:14px"><div class="pfH"><div class="pic" id="pfPic" data-pf="edit" role="button" tabindex="0" title="Cambia foto${pro ? '' : ' o icona'}" style="cursor:pointer">${esc(ini(prof.name))}</div>
        <div style="flex:1;min-width:200px"><h2>${esc(prof.name || 'Il mio profilo')}</h2>
        <p class="note" style="margin:2px 0 0">${esc(me.email || '')} · ${isPro() ? 'Professionista' : 'Cliente'}</p></div>
        <div class="pfRow" style="margin:0"><button type="button" class="btn ghost" data-pf="dash">Dashboard</button><button type="button" class="btn ghost" data-pf="dev">Dispositivi</button></div></div></div>
      <div class="grid">
        <div class="c s12">${anthroHtml(prof, pro)}</div>
        <div class="c s12">${circ}</div>
        <div class="c s12"><h2 style="margin:0 0 6px">${pro ? 'I miei dati salute personali (solo per te)' : 'Dati salute'}</h2><p class="note" style="margin:0 0 8px">${pro ? 'Sonno, Recupero, Cuore e parametri vitali, Attività e Corpo dai tuoi dispositivi personali. I dati salute dei clienti sono nelle loro schede.' : 'Sonno, Recupero, Cuore e parametri vitali, Attività e Corpo: gli stessi dati e grafici della Dashboard.'}</p><div id="pfHealth"><p class="note">Carico i dati dai dispositivi…</p></div></div>
        <div class="c s12"><h2 style="margin:0 0 6px">Bilancia impedenziometrica</h2><div id="pfScale"><p class="note">Carico…</p></div></div>
      </div>`;
    if (prof.avatar_path && dc().sb) {
      try { const { data } = await dc().sb.storage.from(prof.role === 'pro' ? 'media' : 'files').createSignedUrl(prof.avatar_path, 3600); const pic = box.querySelector('#pfPic'); if (data && data.signedUrl && pic) { pic.style.backgroundImage = `url("${data.signedUrl}")`; pic.textContent = ''; } } catch (e) {}
    }
    if (typeof root.renderHealthProfile === 'function') root.renderHealthProfile(); /* AX r43: Dati salute subito, prima del calcolo circadiano */
    const s = pro ? null : await loadCirc(false).catch(() => null);
    if (!box.isConnected) return;
    const cb = box.querySelector('#pfCircBox');
    if (cb) cb.innerHTML = pro ? proCircHtml(await loadProCirc().catch(() => null))
      : (!s || s.failed) ? (cachedCirc || '<h2 style="margin:0 0 6px">Ritmo circadiano</h2><p class="note">Caricamento lento: i dati non sono ancora arrivati.</p><div class="pfRow"><button type="button" class="btn ghost" data-pf="re">Riprova</button></div>')
      : s.missing ? '<h2 style="margin:0 0 6px">Ritmo circadiano</h2><p class="note">Non ancora attivo su questo account: appena il coach lo attiva, qui compaiono orari, punto medio del sonno e cronotipo calcolati dai tuoi dati.</p>'
        : circHtml(s);
    if (s && !s.missing && !s.failed && !pro) circCacheSet(circHtml(s));
    if (s && !s.missing && !s.failed && !s.circ.empty && root.CIRC && root.CIRC.chartUser) {
      try { const ch = box.querySelector('#pfCircChart'); if (ch) ch.innerHTML = root.CIRC.chartUser({ H: s.H, E: s.E, L: s.L, cfg: s.circ.cfg, row: s.circ.row, hist: s.hist, roll: s.circ.roll, range: s.range }, Math.max(320, ch.clientWidth || box.clientWidth - 60)); } catch (e) { /* il grafico non deve bloccare il resto del Profilo */ }
    }
    if (typeof root.renderHealthProfile === 'function') root.renderHealthProfile();
  }

  function mount(force) {
    const view = document.getElementById('v-profilo'); if (!view) return;
    const box = document.getElementById('pfBox'); if (!box) return;
    if (force) st = null;
    paint(box).catch(e => { box.innerHTML = `<p class="note">Profilo non caricato (${esc(e.message || e)}). Ricarica la pagina.</p>`; });
  }

  document.addEventListener('click', e => {
    const r = e.target.closest('[data-pfr]');
    if (r && st) { st.range = +r.dataset.pfr; mount(false); return; }
    const b = e.target.closest('[data-pf]'); if (!b) return;
    const { me } = dc(); const a = b.dataset.pf;
    if (a === 'edit') { if (root.openProfile) root.openProfile(); return; }
    if (a === 'clients') { location.hash = '#clienti'; return; }
    if (a.startsWith('circ-cl:')) { const id = a.slice(8); if (root.COACHAPP && root.COACHAPP.open) root.COACHAPP.open(id); else location.hash = '#clienti'; return; }
    if (a === 'dash') { location.hash = isPro() ? '#dashboard' : '#oggi'; return; }
    if (a === 'dev') { location.hash = '#dispositivi'; return; }
    if (a === 'prog') { try { sessionStorage.setItem('pgNew', '1'); } catch (x) {} location.hash = '#progressi'; return; }
    if (a === 're') { mount(true); return; }
    if (isPro()) return; // D1: il professionista non compila questionario/notte/check per sé dal Profilo
    if (!me || !root.CIRC) return;
    const after = () => mount(true);
    if (a === 'quest') root.CIRC.questForm(me.id, false, after);
    else if (a === 'check') root.CIRC.checkForm(me.id, after);
    else if (a === 'night') root.CIRC.nightForm(me.id, false, after);
  });

  addEventListener('hashchange', () => { if (location.hash === '#profilo') mount(false); });
  addEventListener('dc-auth', () => { st = null; if (location.hash === '#profilo') mount(false); });
  if (location.hash === '#profilo') mount(false);
  API.mount = mount; API.loadCirc = loadCirc;
})(typeof window !== 'undefined' ? window : globalThis);
