/* Ritmo circadiano del cliente (window.CIRC). Calcolo in circcore.js.
   Coach: tab "Ritmo circadiano" nella scheda cliente (tipo calcolato e correggibile, fonti, grafico notti + calendario + allenamenti,
          andamento, storico, suggerimenti da applicare ai piani col sì del coach, impostazioni).
   Cliente: riquadro in Progressi (tipo in parole semplici se il coach lo condivide, indicazioni, questionario, check, diario del sonno,
          condivisione degli orari del calendario senza titoli) e promemoria in Oggi.
   AI: Dave riceve solo tipo, ritmo, finestra di allenamento e indicazioni, e solo con consenso AI del cliente;
       il riquadro ha data-noai, così i valori dei dispositivi (anche Oura) non finiscono nel testo della schermata. */
(() => {
  const K = () => window.CIRCCORE;
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const DAY = 864e5;
  const iso = t => K().isoDay(t);
  const fmtD = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const fmtS = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '';
  const MISSING = e => e && /does not exist|42P01|schema cache/i.test((e.message || '') + (e.code || ''));
  const S = {}; // stato per cliente (coach)
  let me0 = null; // stato del cliente

  const css = document.createElement('style');
  css.textContent = `.crx{display:block}
.crx .crH{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px}.crx .crH h3{margin:0;flex:1;min-width:180px}
.crx .crG{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
.crx .crB{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--card,var(--bg));min-width:0}
.crx .crB h4{margin:0 0 8px;font-size:15px}
.crx .crT{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:20px;line-height:1.2}
.crx .crT i{width:14px;height:14px;border-radius:50%;flex:none}
.crx .crTag{display:inline-block;font-size:12px;border-radius:99px;padding:2px 9px;margin:4px 4px 0 0;background:var(--ice,#e7f1fd);color:var(--blu2,#0b4fb0)}
.crx .crTag.w{background:#fff1dc;color:var(--tx-warn,#8a5200)}.crx .crTag.r{background:#fde5e5;color:var(--tx-err,#9b1c1c)}
.crx .crK{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.crx .crK div{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:8px 10px;min-width:0}
.crx .crK small{display:block;font-size:12px;opacity:.75;line-height:1.3}.crx .crK b{font-size:17px;white-space:nowrap}
.crx .crConf{height:6px;border-radius:9px;background:var(--line);overflow:hidden;margin:6px 0 2px}.crx .crConf span{display:block;height:100%;background:var(--blu)}
.crx table.crSrc{width:100%;border-collapse:collapse;font-size:14px}.crx table.crSrc td{padding:6px 4px;border-top:1px solid var(--line);vertical-align:top}
.crx table.crSrc td.w{width:70px}.crx .crW{height:6px;border-radius:9px;background:var(--blu);opacity:.75}
.crx .crChart{width:100%;overflow:hidden;border:1px solid var(--line);border-radius:14px;background:var(--card,var(--bg));padding:8px 6px 4px;margin-top:12px}
.crx .crChart svg{display:block;width:100%;height:auto}
.crx .crLeg{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;opacity:.85;padding:4px 8px}.crx .crLeg span{display:inline-flex;align-items:center;gap:5px}.crx .crLeg i{width:12px;height:12px;border-radius:3px;display:inline-block}
.crx .crSug{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--bg)}
.crx .crSug b{display:block}.crx .crSug p{margin:4px 0;font-size:14px}.crx .crSug .note{font-size:13px}
.crx .crSug.on{border-color:var(--blu);background:var(--ice,#e7f1fd)}
.crx .crRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
.crx .crPrev{font-size:13px;margin:6px 0 0;padding:6px 10px;border-radius:10px;background:var(--card,var(--bg,#fff));border:1px dashed var(--line)}
.crx .crPrev div{display:flex;justify-content:space-between;gap:10px}
.crx .crHist{font-size:14px;max-height:260px;overflow:auto}.crx .crHist div{padding:5px 0;border-top:1px solid var(--line)}
.crx .crDays{display:flex;gap:6px;flex-wrap:wrap}.crx .crDays label{display:inline-flex;align-items:center;gap:4px;border:1.5px solid var(--line);border-radius:99px;padding:4px 10px;font-size:14px;cursor:pointer}
.crx .crDays input{margin:0}
.crx select,.crx input[type=time],.crx input[type=number],.crx input[type=date]{font:inherit;font-size:16px;border:1.5px solid var(--line);border-radius:10px;padding:7px 10px;background:var(--bg);color:inherit;max-width:100%}
.crx textarea{width:100%;box-sizing:border-box;min-height:70px;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;font-size:16px;background:var(--bg);color:inherit;resize:vertical}
.crx label.crL{display:block;margin:8px 0 4px;font-size:14px;font-weight:600}
.crx details{margin-top:12px}.crx details summary{cursor:pointer;font-weight:600}
.crQ{position:fixed;inset:0;z-index:2000;background:rgba(8,14,24,.45);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px calc(24px + var(--sab,0px))}
.crQ>div{background:var(--card,var(--bg,#fff));color:var(--ink);border-radius:18px;max-width:620px;width:100%;padding:18px 18px 14px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.crQ h3{margin:0 0 4px}.crQ .q{margin:14px 0}.crQ .q>b{display:block;margin-bottom:6px;font-size:15px}
.crQ .o{display:flex;flex-direction:column;gap:6px}.crQ .o label{display:flex;gap:8px;align-items:center;border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;cursor:pointer;font-size:15px}
.crQ .o label:has(input:checked){border-color:var(--blu);background:var(--ice,#e7f1fd)}
.crQ .tt{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.crQ .tt label{font-size:14px}
.crQ input[type=time],.crQ input[type=number],.crQ input[type=date]{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit;margin-top:3px}
.crQ .ft{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
#crOggi{margin-bottom:14px}#crOggi .crRow{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}`;
  document.head.appendChild(css);

  const TL = t => (K().TYPES[t] || {}).l || 'Da definire';
  const TC = t => (K().TYPES[t] || {}).c || '#9aa7ba';
  const typeBadge = (t, big) => `<span class="crT" style="${big ? '' : 'font-size:15px'}"><i style="background:${TC(t)}"></i>${esc(TL(t))}</span>`;
  const eff = (row, auto) => (row && row.type) || (auto && auto.type) || null;
  const effPat = (row, auto) => (row && row.pattern) || (auto && auto.pattern) || null;

  /* ======================= COACH ======================= */
  async function load(cid, force) {
    if (S[cid] && !force && Date.now() - S[cid].at < 60e3) return S[cid];
    const { sb } = dc(); if (!sb) return null;
    const since = iso(Date.now() - 200 * DAY), lsince = new Date(Date.now() - 120 * DAY).toISOString();
    const q = p => p.then(x => x, e => ({ error: e }));
    const [pr, hi, en, hd, wl, mp, sp, nt] = await Promise.all([
      q(sb.from('circ_profiles').select('*').eq('client_id', cid).maybeSingle()),
      q(sb.from('circ_hist').select('*').eq('client_id', cid).order('at', { ascending: false }).limit(100)),
      q(sb.from('circ_entries').select('id,day,kind,data,by_pro,created_at').eq('client_id', cid).gte('day', '2000-01-01').order('day', { ascending: false }).limit(1000)),
      q(sb.from('health_days').select('day,data').eq('client_id', cid).gte('day', since).order('day', { ascending: false }).limit(220)),
      q(sb.from('workout_logs').select('done_at,feeling,name').eq('client_id', cid).gte('done_at', lsince).order('done_at', { ascending: false }).limit(300)),
      q(sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle()),
      q(sb.from('supp_plans').select('plan').eq('client_id', cid).maybeSingle()),
      q(sb.from('client_events').select('id,body').eq('client_id', cid).eq('kind', 'clin:circ').maybeSingle())
    ]);
    if (MISSING(pr.error) || MISSING(en.error)) return { missing: true };
    const o = S[cid] = Object.assign(S[cid] || {}, { at: Date.now(), cid, row: pr.data || null, hist: hi.data || [], E: en.data || [], H: (hd.data || []).slice().reverse(), L: wl.data || [], meal: mp.data && mp.data.plan, supp: sp.data && sp.data.plan, note: nt.data || null, range: (S[cid] && S[cid].range) || 60 });
    o.cfg = Object.assign({ wdays: [1, 2, 3, 4, 5], every: 14, qEvery: 6 }, (o.row && o.row.cfg) || {});
    o.auto = K().profile({ H: o.H, E: o.E, L: o.L, cfg: o.cfg });
    o.roll = K().rolling({ H: o.H, E: o.E, cfg: o.cfg }, 180, 7);
    o.sug = K().suggest(o.auto, eff(o.row, o.auto), { meal: o.meal, supp: o.supp }, o.cfg);
    syncAuto(o).catch(() => {});
    return o;
  }

  // salva il calcolo automatico e, se il tipo o il ritmo cambiano, una riga di storico
  async function syncAuto(o) {
    const { sb, me } = dc(); if (!sb || !me || !o.auto) return;
    const a = o.auto, prev = (o.row && o.row.auto) || {};
    const slim = Object.assign({}, a); delete slim.nights; slim.parts = a.parts.map(p => ({ k: p.k, t: p.t, est: p.est, w: p.w }));
    const same = prev.type === a.type && prev.pattern === a.pattern && prev.msfsc === a.msfsc && prev.n === a.n && prev.conf === a.conf;
    if (!same && (a.type || o.row)) {
      const row = { client_id: o.cid, pro_id: me.id, auto: slim, cfg: o.cfg, updated_at: new Date().toISOString() };
      if (!o.row) Object.assign(row, { mods: [], shared: true, note: '' });
      const r = await sb.from('circ_profiles').upsert(row, { onConflict: 'client_id' }).select().maybeSingle(); if (!r.error && r.data) o.row = r.data;
    }
    const last = o.hist[0], et = eff(o.row, a), ep = effPat(o.row, a);
    if (et && (!last || last.type !== et || (last.pattern || null) !== (ep || null))) {
      const h = { client_id: o.cid, pro_id: me.id, type: et, pattern: ep, msfsc: a.msfsc, sjl: a.sjl, conf: a.conf, src: o.row && o.row.type ? 'coach' : 'auto', note: last ? 'Cambiato da ' + TL(last.type) : 'Primo calcolo' };
      const r = await sb.from('circ_hist').insert(h).select().maybeSingle(); if (!r.error && r.data) o.hist.unshift(r.data);
    }
  }

  async function saveRow(o, patch, histNote) {
    const { sb, me } = dc();
    const row = Object.assign({ client_id: o.cid, pro_id: me.id, auto: (o.row && o.row.auto) || {}, cfg: o.cfg, mods: (o.row && o.row.mods) || [], shared: o.row ? o.row.shared : true, note: (o.row && o.row.note) || '', type: o.row ? o.row.type : null, pattern: o.row ? o.row.pattern : null }, patch, { updated_at: new Date().toISOString(), updated_by: me.id });
    const r = await sb.from('circ_profiles').upsert(row, { onConflict: 'client_id' }).select().maybeSingle();
    if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    o.row = r.data || row;
    if (histNote) {
      const h = { client_id: o.cid, pro_id: me.id, type: eff(o.row, o.auto), pattern: effPat(o.row, o.auto), msfsc: o.auto.msfsc, sjl: o.auto.sjl, conf: o.auto.conf, src: 'coach', note: histNote.slice(0, 1000) };
      const x = await sb.from('circ_hist').insert(h).select().maybeSingle(); if (!x.error && x.data) o.hist.unshift(x.data);
    }
    return true;
  }

  function kv(l, v, t) { return `<div${t ? ` title="${esc(t)}"` : ''}><small>${esc(l)}</small><b>${v}</b></div>`; }
  const F = m => K().fmt(m), FD = m => K().fmtDur(m);

  function srcRows(o) {
    const a = o.auto, P = a.parts, has = k => P.find(p => p.k === k);
    const rows = P.map(p => `<tr><td><b>${esc(p.l)}</b><br><span class="note">${esc(p.d || '')}</span></td><td>${typeBadge(p.t)}<br><span class="note">metà sonno libero ${F(p.est)}</span></td><td class="w"><div class="crW" style="width:${Math.round(Math.min(1, p.w / 4) * 100)}%"></div><span class="note">peso ${String(p.w).replace('.', ',')}</span></td></tr>`);
    const miss = [];
    if (!has('notti')) miss.push(['Dispositivi o diario del sonno', 'Servono almeno 3 notti con orari: il cliente collega anello/orologio (Dispositivi) oppure segna le notti nel Diario del sonno in Progressi.']);
    if (!has('mctq') && !has('rmeq')) miss.push(['Questionario (12 domande, 2 minuti)', 'Mandalo con "Invia questionario" o compilalo insieme a lui con "Compila con il cliente".']);
    if (!has('check') && !has('peak')) miss.push(['Check brevi', `Il cliente li trova in Oggi ogni ${o.cfg.every || 14} giorni (frequenza nelle impostazioni qui sotto).`]);
    const cal = o.E.filter(e => e.kind === 'cal');
    const calTxt = cal.length ? (() => { const W = cal.filter(c => c.data && c.data.first && K().toMin(c.data.first) < 720).map(c => K().toMin(c.data.first)); return `${cal.length} giorni condivisi${W.length ? ' · primo impegno di solito alle ' + F(K().median(W)) : ''}. Decide quali giorni sono lavorativi.`; })() : 'Il cliente non ha ancora condiviso gli orari del calendario (lo fa da Progressi → Ritmo circadiano; solo orari, nessun titolo).';
    const T = a.train;
    return `<table class="crSrc">${rows.join('')}
      <tr><td><b>Calendario</b><br><span class="note">${esc(calTxt)}</span></td><td colspan="2" class="note">Non stima il tipo: separa i giorni di lavoro da quelli liberi.</td></tr>
      <tr><td><b>Allenamenti completati</b><br><span class="note">${T.total ? T.total + ' sedute negli ultimi 4 mesi' : 'Nessuna seduta registrata'}</span></td><td colspan="2" class="note">Non stima il tipo: dice in che fascia oraria si sente meglio.</td></tr>
      ${miss.map(m => `<tr><td><b style="opacity:.7">${esc(m[0])}</b><br><span class="note">${esc(m[1])}</span></td><td colspan="2"><span class="crTag w">manca</span></td></tr>`).join('')}</table>`;
  }

  function chart(o, width, win, czKey) {
    czKey = czKey || 'circ';
    const days = o.range, W = Math.max(320, Math.min(1400, width || 900)), Hh = 300, padL = 42, padR = 8, top = 34, bot = 24;
    const y0 = -240, y1 = 840; // 20:00 della sera prima -> 14:00
    const t0 = Date.now() - days * DAY; const from = iso(t0);
    /* Zoom (CHARTZOOM): finestra [d0,d1] in giorni da t0; Y (ora del giorno) fissa, X riadattata. */
    const CZ = window.CHARTZOOM, w0 = win ? win[0] : 0, w1 = win ? win[1] : days, wspan = Math.max(1, w1 - w0);
    const idx = day => (new Date(day + 'T12:00:00') - t0) / DAY;
    const inWin = day => { const i = idx(day); return i >= w0 - 1 && i <= w1 + 1; };
    const X = day => padL + (idx(day) - w0) / wspan * (W - padL - padR);
    const Y = m => top + (m - y0) / (y1 - y0) * (Hh - top - bot);
    const bw = Math.max(2, Math.min(14, (W - padL - padR) / days * .62));
    const N = K().nights(o.H.filter(h => h.day >= from), o.E.filter(e => e.kind === 'sleep' && e.day >= from), o.cfg, Object.fromEntries(o.E.filter(e => e.kind === 'cal').map(e => [e.day, e.data || {}])));
    let g = '';
    for (let m = -240; m <= 840; m += 120) g += `<line x1="${padL}" x2="${W - padR}" y1="${Y(m)}" y2="${Y(m)}" stroke="currentColor" stroke-opacity=".12"/><text x="${padL - 6}" y="${Y(m) + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".6">${F(m)}</text>`;
    // settimane
    for (let t = t0; t <= Date.now(); t += DAY) { const d = new Date(t), di = (t - t0) / DAY; if (di < w0 - 1 || di > w1 + 1) continue;
      if (wspan <= 21) { const x = X(iso(t)); g += `<line x1="${x}" x2="${x}" y1="${top}" y2="${Hh - bot}" stroke="currentColor" stroke-opacity=".06"/><text x="${x + 2}" y="${Hh - 8}" font-size="10" fill="currentColor" fill-opacity=".55">${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</text>`; }
      else if (d.getDay() === 1) { const x = X(iso(t)); g += `<line x1="${x}" x2="${x}" y1="${top}" y2="${Hh - bot}" stroke="currentColor" stroke-opacity=".06"/>${wspan <= 90 || d.getDate() <= 7 ? `<text x="${x + 2}" y="${Hh - 8}" font-size="10" fill="currentColor" fill-opacity=".55">${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</text>` : ''}`; } }
    // andamento del tipo (striscia in alto) e scelte del coach
    o.roll.filter(r => r.day >= from && inWin(r.day)).forEach((r, i, A) => { const x = X(r.day), x2 = A[i + 1] ? X(A[i + 1].day) : W - padR; g += `<rect x="${x}" y="6" width="${Math.max(1, x2 - x)}" height="12" fill="${TC(r.type)}" opacity=".85"><title>${fmtS(r.day)}: ${TL(r.type)} (stima su 4 settimane)</title></rect>`; });
    g += `<text x="${padL - 6}" y="16" text-anchor="end" font-size="10" fill="currentColor" fill-opacity=".6">tipo</text>`;
    o.hist.filter(h => h.src === 'coach' && iso(h.at) >= from && inWin(iso(h.at))).forEach(h => { const x = X(iso(h.at)); g += `<line x1="${x}" x2="${x}" y1="4" y2="${Hh - bot}" stroke="${TC(h.type)}" stroke-dasharray="3 3"/><circle cx="${x}" cy="26" r="4" fill="${TC(h.type)}"><title>${fmtS(h.at)}: il coach sceglie ${TL(h.type)}${h.note ? ' · ' + esc(h.note) : ''}</title></circle>`; });
    // notti
    N.filter(n => inWin(n.day)).forEach(n => { const x = X(n.day) - bw / 2, c = n.work ? 'var(--blu,#1572e8)' : '#8fd0ff';
      g += `<rect x="${x}" y="${Y(n.on)}" width="${bw}" height="${Math.max(2, Y(n.off) - Y(n.on))}" rx="${Math.min(4, bw / 2)}" fill="${c}" opacity="${n.src === 'd' ? .55 : .9}"><title>${fmtS(n.day)} · ${n.work ? 'prima di un giorno di lavoro' : 'prima di un giorno libero'}${n.src === 'd' ? ' (diario)' : ''}\nA letto ${F(n.on)} → sveglia ${F(n.off)} (${FD(n.dur)})</title></rect><circle cx="${x + bw / 2}" cy="${Y(n.mid)}" r="${Math.max(1.6, Math.min(3, bw / 3))}" fill="#0b0d12" opacity=".75"/>`; });
    // calendario: primo impegno del giorno
    o.E.filter(e => e.kind === 'cal' && e.day >= from && inWin(e.day) && e.data && e.data.first).forEach(e => { const m = K().toMin(e.data.first); if (m == null || m > y1) return; const x = X(e.day); g += `<line x1="${x - bw / 2 - 1}" x2="${x + bw / 2 + 1}" y1="${Y(m)}" y2="${Y(m)}" stroke="#e8772e" stroke-width="2.5"><title>${fmtS(e.day)}: primo impegno ${e.data.first}${e.data.n ? ' · ' + e.data.n + ' impegni' : ''}</title></line>`; });
    // allenamenti (ora di fine)
    o.L.filter(l => l.done_at && iso(l.done_at) >= from && inWin(iso(l.done_at))).forEach(l => { const d = new Date(l.done_at), m = d.getHours() * 60 + d.getMinutes(); if (m > y1) return; const x = X(iso(l.done_at)); g += `<path d="M${x - 4} ${Y(m) + 3} L${x + 4} ${Y(m) + 3} L${x} ${Y(m) - 4} Z" fill="#1f9d6b"><title>${fmtS(l.done_at)} ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}: ${esc(l.name || 'allenamento')}${l.feeling ? ' · sensazione ' + l.feeling + '/5' : ''}</title></path>`; });
    // finestra di allenamento applicata
    const tr = (o.row && o.row.cfg && o.row.cfg.train) || null;
    if (tr) { let a = K().toMin(tr.from), b = K().toMin(tr.to); if (a != null && b != null && b <= y1) g += `<rect x="${padL}" y="${Y(a)}" width="${W - padL - padR}" height="${Math.max(2, Y(b) - Y(a))}" fill="#1f9d6b" opacity=".08"><title>Finestra di allenamento consigliata ${tr.from}-${tr.to}</title></rect>`; }
    const svg = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Notti, impegni e allenamenti degli ultimi ${days} giorni">${g}</svg>`;
    const chartHtml = CZ ? (() => { CZ.reg(czKey, { min: 0, max: days, minSpan: 7, render: w => { const h = chart(o, width, w, czKey); const m = h.match(/<svg[\s\S]*?<\/svg>/); return m ? m[0] : h; } }); return CZ.wrap(czKey, svg); })() : svg;
    return chartHtml + `
      <div class="crLeg"><span><i style="background:var(--blu)"></i>Notte prima di un giorno di lavoro</span><span><i style="background:#8fd0ff"></i>Notte prima di un giorno libero</span><span><i style="background:#0b0d12;border-radius:50%;opacity:.75"></i>Metà del sonno</span><span><i style="background:#e8772e;height:3px"></i>Primo impegno in calendario</span><span><i style="background:#1f9d6b;clip-path:polygon(50% 0,100% 100%,0 100%)"></i>Allenamento completato</span><span>Striscia in alto: tipo stimato ogni settimana</span></div>`;
  }

  function sugHtml(o) {
    const mods = (o.row && o.row.mods) || [], done = k => mods.find(m => m.k === k);
    if (!eff(o.row, o.auto)) return '<p class="note">Arriveranno quando c\'è un tipo: servono questionario o qualche notte di dati.</p>';
    return o.sug.map(s => { const d = done(s.k);
      return `<div class="crSug ${d ? 'on' : ''}"><b>${esc(s.title)}</b>${s.text ? `<p>${esc(s.text)}</p>` : ''}<p class="note">${esc(s.why)}</p>
        ${s.preview ? `<div class="crPrev">${s.preview.map(r => `<div><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>` : ''}
        <div class="crRow">${d ? `<span class="crTag">Applicato il ${fmtS(d.at)}</span><button type="button" class="chip" data-crx="unmod:${esc(s.k)}">Togli</button>` : `<button type="button" class="btn" data-crx="apply:${esc(s.k)}" style="min-height:36px;padding:6px 14px">${{ meals: 'Applica al piano alimentare', carbs: 'Applica al piano alimentare', supp: 'Aggiungi all\'integrazione', train: 'Applica e mostra al cliente', info: 'Dai l\'indicazione al cliente' }[s.kind]}</button>`}</div></div>`; }).join('')
      + (mods.filter(m => !o.sug.find(s => s.k === m.k)).length ? `<p class="note" style="margin-top:10px">Indicazioni date in passato e ancora visibili al cliente:</p>` + mods.filter(m => !o.sug.find(s => s.k === m.k)).map(m => `<div class="crSug on"><b>${esc(m.t)}</b>${m.x ? `<p>${esc(m.x)}</p>` : ''}<div class="crRow"><span class="crTag">dal ${fmtS(m.at)}</span><button type="button" class="chip" data-crx="unmod:${esc(m.k)}">Togli</button></div></div>`).join('') : '');
  }

  function panelHtml(o, width) {
    const a = o.auto, row = o.row || {}, t = eff(row, a), pat = effPat(row, a), lvl = K().sjlLevel(a.sjl);
    const qDue = !a.quest || (o.cfg.askQ && o.cfg.askQ > a.quest);
    const T = a.train;
    return `<div class="crx" data-noai data-nosearch>
      <div class="crH"><h3>Ritmo circadiano</h3>
        <button type="button" class="chip" data-crx="askq">📨 Invia questionario</button><button type="button" class="chip" data-crx="fillq">✍️ Compila con il cliente</button><button type="button" class="chip" data-crx="night">🌙 Aggiungi notte</button><button type="button" class="chip" data-crx="re">↻ Aggiorna</button></div>
      <div class="crG">
        <div class="crB"><h4>Tipo</h4>${typeBadge(t, 1)}
          <div>${pat ? `<span class="crTag ${pat === 'regolare' ? '' : 'w'}">${esc(K().PATTERNS[pat])}</span>` : ''}${lvl ? `<span class="crTag ${lvl === 'alto' ? 'r' : lvl === 'moderato' ? 'w' : ''}">Jet lag sociale ${lvl} · ${FD(a.sjl)}</span>` : ''}${row.type ? '<span class="crTag">scelto da te</span>' : t ? '<span class="crTag">calcolato</span>' : ''}</div>
          <div class="crConf" title="Affidabilità della stima"><span style="width:${Math.round((a.conf || 0) * 100)}%"></span></div>
          <span class="note">Affidabilità della stima ${Math.round((a.conf || 0) * 100)}%${a.type ? ` · calcolato: ${esc(TL(a.type))}` : ''}${qDue ? ' · questionario da fare' : ''}</span>
          <label class="crL">Tipo che usi per i piani</label>
          <select data-crf="type"><option value="">Automatico${a.type ? ' (' + esc(TL(a.type)) + ')' : ''}</option>${K().ORDER.map(k => `<option value="${k}" ${row.type === k ? 'selected' : ''}>${esc(TL(k))}</option>`).join('')}</select>
          <label class="crL">Ritmo</label>
          <select data-crf="pattern"><option value="">Automatico${a.pattern ? ' (' + esc(K().PATTERNS[a.pattern]) + ')' : ''}</option>${Object.entries(K().PATTERNS).map(([k, l]) => `<option value="${k}" ${row.pattern === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
          <label class="crL">Nota privata (la vedi solo tu)</label><textarea data-crf="pnote" placeholder="Es. lavora su turni a rotazione da gennaio">${esc((o.note && o.note.body) || '')}</textarea>
          <label class="crL">Messaggio per il cliente (lo vede nel suo riquadro)</label><textarea data-crf="note" placeholder="Es. Questo mese lavoriamo sull'orario della sveglia nel weekend">${esc(row.note || '')}</textarea>
          <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:14px"><input type="checkbox" data-crf="shared" ${row.shared === false ? '' : 'checked'}> Il cliente vede il suo tipo in parole semplici</label>
          <div class="crRow"><button type="button" class="btn" data-crx="save">Salva</button></div></div>
        <div class="crB"><h4>Numeri</h4><div class="crK">
          ${kv('Metà del sonno nei giorni liberi (corretta)', F(a.msfsc), 'MSFsc del MCTQ: è il numero che decide il tipo')}
          ${kv('Jet lag sociale', a.sjl == null ? '–' : FD(a.sjl), 'Differenza tra la metà del sonno nei giorni liberi e in quelli di lavoro')}
          ${kv('Regolarità (scarto tra notti)', a.sd == null ? '–' : '± ' + FD(a.sd))}
          ${kv('Giorni di lavoro', a.onW == null ? '–' : F(a.onW) + ' → ' + F(a.wakeW), 'Addormentamento → risveglio')}
          ${kv('Giorni liberi', a.onF == null ? '–' : F(a.onF) + ' → ' + F(a.wakeF))}
          ${kv('Notti usate', a.n ? `${a.n} (${a.nW} + ${a.nF})` : '0', 'Ultimi 60 giorni: lavoro + liberi')}
          ${a.rmeq ? kv('rMEQ', a.rmeq.score + '/25') : ''}
          ${kv('Allenamenti', T.best ? (T.bands.find(b => b.k === T.best) || {}).l.split(' (')[0] : '–', 'Fascia con la sensazione media migliore (almeno 3 sedute)')}
        </div>${T.total ? `<p class="note" style="margin:8px 0 0">${T.bands.filter(b => b.n).map(b => `${esc(b.l)}: ${b.n}${b.feel != null ? ' · ' + String(Math.round(b.feel * 10) / 10).replace('.', ',') + '/5' : ''}`).join(' · ')}</p>` : ''}</div>
      </div>
      <div class="crChart"><div class="crHead"><b>Notti, calendario e allenamenti</b><div class="crChips">${[30, 60, 90, 180].map(d => `<button type="button" class="chip" data-crx="range:${d}" style="min-height:32px;padding:4px 12px;${o.range === d ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">${d} gg</button>`).join('')}</div></div>${chart(o, width)}</div>
      <div class="crG" style="margin-top:12px">
        <div class="crB"><h4>Fonti dei dati</h4>${srcRows(o)}</div>
        <div class="crB"><h4>Suggerimenti per i piani</h4><p class="note" style="margin:0 0 4px">Nulla cambia finché non premi. Le modifiche ai piani restano nello storico versioni.</p>${sugHtml(o)}</div>
      </div>
      <div class="crG" style="margin-top:12px">
        <div class="crB"><h4>Storico</h4><div class="crHist">${o.hist.length ? o.hist.map(h => `<div>${typeBadge(h.type)} <span class="note">${fmtD(h.at)} · ${h.src === 'coach' ? 'scelto da te' : 'calcolato'}${h.pattern ? ' · ' + esc(h.pattern) : ''}${h.sjl != null ? ' · jet lag ' + FD(+h.sjl) : ''}${h.note ? ' · ' + esc(h.note) : ''}</span></div>`).join('') : '<p class="note">Ancora vuoto.</p>'}</div></div>
        <div class="crB"><h4>Impostazioni</h4>
          <label class="crL">Giorni di lavoro abituali</label><div class="crDays">${['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((l, i) => `<label><input type="checkbox" data-crd="${i + 1}" ${o.cfg.wdays.includes(i + 1) ? 'checked' : ''}>${l}</label>`).join('')}</div>
          <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:14px"><input type="checkbox" data-crf="shift" ${o.cfg.shift ? 'checked' : ''}> Lavora a turni (ritmo alternato)</label>
          <label class="crL">Check brevi al cliente</label><select data-crf="every">${[[0, 'Spenti'], [7, 'Ogni settimana'], [14, 'Ogni 2 settimane'], [30, 'Ogni mese']].map(([v, l]) => `<option value="${v}" ${+o.cfg.every === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <label class="crL">Ripeti il questionario</label><select data-crf="qEvery">${[[3, 'Ogni 3 mesi'], [6, 'Ogni 6 mesi'], [12, 'Ogni anno'], [0, 'Solo quando lo mando io']].map(([v, l]) => `<option value="${v}" ${+o.cfg.qEvery === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <details><summary>Soglie dei tipi (metà del sonno nei giorni liberi)</summary><p class="note">Valori di partenza scelti per l'app, non tabelle ufficiali: il MCTQ non ha soglie fisse. Cambiale se i tuoi clienti sono spostati.</p>
            <div class="crK">${['Mattutino deciso sotto', 'Mattutino moderato sotto', 'Intermedio sotto', 'Serotino moderato sotto'].map((l, i) => `<div><small>${l}</small><input type="time" data-crt="${i}" value="${F((o.cfg.thr || K().THR)[i])}"></div>`).join('')}</div></details>
          <div class="crRow"><button type="button" class="btn" data-crx="savecfg">Salva impostazioni</button></div></div>
      </div>
      <details><summary>Come si calcola e fonti scientifiche</summary><div class="note" style="font-size:14px">
        <p>Ogni fonte diventa una stima della metà del sonno nei giorni liberi, corretta per il sonno arretrato dei giorni di lavoro (MSFsc, Munich ChronoType Questionnaire: Roenneberg et al. 2004, Current Biology). Le stime si mediano con un peso: le notti misurate pesano di più, il questionario rMEQ meno; i dati vecchi più di 6 mesi pesano meno. L'affidabilità cala se le fonti non sono d'accordo.</p>
        <p>rMEQ: 5 domande del questionario di Horne e Östberg (1976) nella versione ridotta di Adan e Almirall (1991), validata in italiano da Natale et al. (2006). Punteggio 4-25: 4-7 serotino deciso, 8-11 serotino moderato, 12-17 intermedio, 18-21 mattutino moderato, 22-25 mattutino deciso.</p>
        <p>Jet lag sociale: differenza tra metà del sonno nei giorni liberi e di lavoro (Wittmann et al. 2006, Chronobiology International). Ritmo variabile: scarto medio tra notti dello stesso tipo oltre 75 minuti (soglia dell'app).</p>
        <p>Giorni di lavoro: il giorno è di lavoro se il calendario ha un impegno prima delle 12, altrimenti valgono i giorni abituali scelti qui.</p></div></details>
    </div>`;
  }

  async function panel(b, cid) {
    if (!K()) { b.innerHTML = '<p class="note">Modulo non caricato.</p>'; return; }
    b.innerHTML = '<p class="note">Carico il ritmo circadiano…</p>';
    try {
      const o = await load(cid, true);
      if (!o) { b.innerHTML = '<p class="note">Dati non disponibili.</p>'; return; }
      if (o.missing) { b.innerHTML = '<div class="cpBox"><h3>Ritmo circadiano</h3><p class="note">Manca l\'aggiornamento del database (step 39): appena è fatto, qui compare il profilo.</p></div>'; return; }
      paint(b, o);
    } catch (e) { b.innerHTML = `<p class="note">Errore nel caricamento: ${esc(e.message || e)}</p>`; }
  }
  function paint(b, o) { b.dataset.crCid = o.cid; b.innerHTML = panelHtml(o, b.clientWidth - 40); }
  const hostOf = el => el.closest('[data-cr-cid]');
  function refresh(o) { o.auto = K().profile({ H: o.H, E: o.E, L: o.L, cfg: o.cfg }); o.roll = K().rolling({ H: o.H, E: o.E, cfg: o.cfg }, 180, 7); o.sug = K().suggest(o.auto, eff(o.row, o.auto), { meal: o.meal, supp: o.supp }, o.cfg); }

  async function coachAction(a, bt) {
    const host = hostOf(bt); if (!host) return; const cid = host.dataset.crCid, o = S[cid]; if (!o) return;
    const { sb, me } = dc(); const val = k => { const x = host.querySelector(`[data-crf="${k}"]`); return x ? (x.type === 'checkbox' ? x.checked : x.value) : undefined; };
    if (a === 're') { await load(cid, true); return paint(host, S[cid]); }
    if (a.startsWith('range:')) { o.range = +a.slice(6); return paint(host, o); }
    if (a === 'save') {
      bt.disabled = true;
      const type = val('type') || null, pattern = val('pattern') || null, changed = type !== ((o.row && o.row.type) || null) || pattern !== ((o.row && o.row.pattern) || null);
      const ok = await saveRow(o, { type, pattern, note: val('note').trim(), shared: !!val('shared') }, changed ? (type ? 'Scelto: ' + TL(type) : 'Torna al calcolo automatico') + (pattern ? ' · ' + K().PATTERNS[pattern] : '') : '');
      const pn = val('pnote').trim(), old = o.note;
      if (ok && pn !== ((old && old.body) || '')) {
        const r = old ? (pn ? await sb.from('client_events').update({ body: pn, day: iso(Date.now()) }).eq('id', old.id) : await sb.from('client_events').delete().eq('id', old.id))
          : await sb.from('client_events').insert({ pro_id: me.id, client_id: cid, kind: 'clin:circ', title: 'Ritmo circadiano', body: pn, day: iso(Date.now()) }).select().maybeSingle();
        if (r.error) toast('Nota non salvata: ' + r.error.message); else o.note = pn ? (r.data || Object.assign({}, old, { body: pn })) : null;
      }
      bt.disabled = false; if (ok) { toast('Ritmo circadiano salvato'); refresh(o); paint(host, o); }
      return;
    }
    if (a === 'savecfg') {
      const wd = [...host.querySelectorAll('[data-crd]')].filter(x => x.checked).map(x => +x.dataset.crd);
      const thr = [...host.querySelectorAll('[data-crt]')].map(x => K().toMin(x.value));
      const cfg = Object.assign({}, o.cfg, { wdays: wd.length ? wd : [1, 2, 3, 4, 5], shift: !!val('shift'), every: +val('every'), qEvery: +val('qEvery') });
      if (thr.every(x => x != null) && thr.every((x, i) => !i || x > thr[i - 1])) cfg.thr = thr; else toast('Soglie non valide: devono crescere da sinistra a destra');
      o.cfg = cfg; if (await saveRow(o, { cfg })) { toast('Impostazioni salvate'); refresh(o); paint(host, o); }
      return;
    }
    if (a === 'askq') {
      const cfg = Object.assign({}, o.cfg, { askQ: iso(Date.now()) }); o.cfg = cfg;
      if (!(await saveRow(o, { cfg }))) return;
      const r = await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: 'Ti ho mandato 12 domande sul tuo ritmo sonno-veglia (2 minuti): le trovi in Progressi → Ritmo circadiano. Mi servono per adattare orari di allenamento e pasti.' });
      toast(r.error ? 'Richiesta salvata, messaggio non inviato: ' + r.error.message : 'Questionario inviato: il cliente lo trova in Oggi e in Progressi');
      return paint(host, o);
    }
    if (a === 'fillq') return questForm(cid, true, async () => { await load(cid, true); paint(host, S[cid]); });
    if (a === 'night') return nightForm(cid, true, async () => { await load(cid, true); paint(host, S[cid]); });
    if (a.startsWith('unmod:')) {
      const k = a.slice(6); const mods = ((o.row && o.row.mods) || []).filter(m => m.k !== k); const patch = { mods };
      if (k === 'train') patch.cfg = Object.assign({}, o.cfg, { train: null }), o.cfg = patch.cfg;
      if (await saveRow(o, patch)) { toast('Indicazione tolta'); paint(host, o); }
      return;
    }
    if (a.startsWith('apply:')) return applySug(o, o.sug.find(s => s.k === a.slice(6)), host);
  }

  function applySug(o, s, host) {
    if (!s) return; const { sb, me } = dc();
    const ov = document.createElement('div'); ov.className = 'crQ crx'; ov.dataset.nosearch = '1';
    const what = { meals: 'Cambio gli orari dei pasti nel piano alimentare.', carbs: 'Sposto i carboidrati tra due pasti del piano alimentare.', supp: 'Aggiungo l\'integratore al protocollo di integrazione.', train: 'Il cliente vede la finestra di allenamento nel suo riquadro.', info: 'Il cliente vede l\'indicazione nel suo riquadro.' }[s.kind];
    ov.innerHTML = `<div><h3>${esc(s.title)}</h3><p class="note">${esc(what)}</p>${s.text ? `<p>${esc(s.text)}</p>` : ''}${s.preview ? `<div class="crPrev">${s.preview.map(r => `<div><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>` : ''}
      ${s.kind === 'supp' ? `<div class="tt" style="margin-top:10px"><label>Integratore<input data-s="name" value="${esc(s.data.name)}"></label><label>Dose<input data-s="dose" value="${esc(s.data.dose)}"></label><label>Quando<input data-s="timing" value="${esc(s.data.timing)}"></label></div>` : ''}
      ${s.kind === 'info' ? `<label class="crL">Testo per il cliente</label><textarea data-s="text">${esc(s.text)}</textarea>` : ''}
      ${s.kind === 'train' ? `<div class="tt" style="margin-top:10px"><label>Dalle<input type="time" data-s="from" value="${esc(K().fmt(K().toMin(s.data.from) ?? s.data.from))}"></label><label>Alle<input type="time" data-s="to" value="${esc(K().fmt(K().toMin(s.data.to) ?? s.data.to))}"></label></div>` : ''}
      <label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-size:14px"><input type="checkbox" data-s="msg" checked> Avvisa il cliente in chat</label>
      <div class="ft"><button type="button" class="chip" data-q="x">Annulla</button><button type="button" class="btn" data-q="ok">Conferma</button></div></div>`;
    document.body.appendChild(ov);
    const v = k => { const x = ov.querySelector(`[data-s="${k}"]`); return x ? (x.type === 'checkbox' ? x.checked : x.value) : undefined; };
    ov.addEventListener('click', async e => {
      const q = e.target.closest('[data-q]'); if (e.target === ov || (q && q.dataset.q === 'x')) return ov.remove(); if (!q) return;
      q.disabled = true; q.textContent = 'Applico…';
      try {
        let msg = '', modT = s.title, modX = s.text || '';
        if (s.kind === 'meals' || s.kind === 'carbs') {
          const cur = await sb.from('meal_plans').select('plan').eq('client_id', o.cid).maybeSingle(); if (cur.error || !cur.data) throw new Error(cur.error ? cur.error.message : 'piano alimentare non trovato');
          const np = s.kind === 'meals' ? K().applyMeals(cur.data.plan, s) : K().applyCarbs(cur.data.plan, s);
          const r = await sb.from('meal_plans').update({ plan: np, updated_at: new Date().toISOString() }).eq('client_id', o.cid); if (r.error) throw r.error; o.meal = np;
          msg = s.kind === 'meals' ? 'Ho adattato gli orari dei pasti al tuo ritmo sonno-veglia: li trovi nel piano alimentare.' : 'Ho spostato un po\' di carboidrati nel pasto dopo l\'allenamento: le calorie del giorno restano uguali.';
          window.dispatchEvent(new Event('dc-plan'));
        } else if (s.kind === 'supp') {
          const it = { data: { name: v('name').trim(), dose: v('dose').trim(), timing: v('timing').trim(), why: s.data.why } }; if (!it.data.name) throw new Error('scrivi il nome dell\'integratore');
          const cur = await sb.from('supp_plans').select('plan').eq('client_id', o.cid).maybeSingle(); if (cur.error) throw cur.error;
          const np = K().applySupp(cur.data && cur.data.plan, it);
          const r = await sb.from('supp_plans').upsert({ client_id: o.cid, pro_id: me.id, plan: np, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }); if (r.error) throw r.error; o.supp = np;
          msg = `Ho aggiunto ${it.data.name} (${it.data.dose}, ${it.data.timing}) al tuo protocollo di integrazione.`; modT = 'Integrazione: ' + it.data.name; modX = `${it.data.dose}, ${it.data.timing}`;
        } else if (s.kind === 'train') {
          const tr = { from: v('from'), to: v('to') }; o.cfg = Object.assign({}, o.cfg, { train: tr });
          modT = `Allenamento tra le ${tr.from} e le ${tr.to}`; modX = 'È la fascia in cui il tuo corpo rende meglio, in base al tuo ritmo.';
          msg = `In base al tuo ritmo sonno-veglia, quando puoi allenati tra le ${tr.from} e le ${tr.to}.`;
        } else { modX = v('text').trim(); msg = modT + ': ' + modX; }
        const mods = ((o.row && o.row.mods) || []).filter(m => m.k !== s.k).concat([{ k: s.k, kind: s.kind, t: modT, x: modX, at: new Date().toISOString() }]);
        if (!(await saveRow(o, { mods, cfg: o.cfg }))) throw new Error('profilo non salvato');
        if (v('msg') && msg) await sb.from('messages').insert({ client_id: o.cid, pro_id: me.id, sender: me.id, body: msg });
        ov.remove(); toast('Applicato'); refresh(o); paint(host, o);
      } catch (err) { q.disabled = false; q.textContent = 'Conferma'; toast('Non applicato: ' + (err.message || err)); }
    });
  }

  /* ======================= QUESTIONARIO, CHECK, DIARIO ======================= */
  function modal(html, onOk, live) { // live = nome della bozza: le risposte a metà si ritrovano riaprendo
    const ov = document.createElement('div'); ov.className = 'crQ crx'; if (live) { ov.dataset.live = 'circ:' + live; ov.dataset.livet = 'circ_entries'; ov.dataset.liveany = '1'; } ov.dataset.nosearch = '1'; ov.innerHTML = `<div>${html}<div class="ft"><button type="button" class="chip" data-q="x">Annulla</button><button type="button" class="btn" data-q="ok">Salva</button></div></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', async e => { const q = e.target.closest('[data-q]'); if (e.target === ov || (q && q.dataset.q === 'x')) return ov.remove(); if (!q) return; q.disabled = true; try { const ok = await onOk(ov); if (ok !== false) ov.remove(); } catch (err) { toast('Non salvato: ' + (err.message || err)); } q.disabled = false; });
    return ov;
  }
  const radio = (k, o, cur) => `<div class="o">${o.map(([l, v]) => `<label><input type="radio" name="${k}" value="${esc(v)}" ${String(cur) === String(v) ? 'checked' : ''}>${esc(l)}</label>`).join('')}</div>`;
  const picked = (ov, k) => { const x = ov.querySelector(`input[name="${k}"]:checked`); return x ? x.value : null; };
  async function saveEntry(cid, kind, day, data, byPro) {
    const { sb } = dc(); const r = await sb.from('circ_entries').upsert({ client_id: cid, kind, day, data, by_pro: !!byPro }, { onConflict: 'client_id,kind,day' });
    if (r.error) throw new Error(MISSING(r.error) ? 'il database non è ancora aggiornato (step 39)' : r.error.message);
  }
  async function questForm(cid, byPro, done) {
    const R = K().RMEQ;
    let prev = {}, prevDay = '';
    try { const r = await dc().sb.from('circ_entries').select('day,data').eq('client_id', cid).eq('kind', 'quest').order('day', { ascending: false }).limit(1); if (r.data && r.data[0]) { prev = r.data[0].data || {}; prevDay = r.data[0].day; } } catch (e) {}
    const pv = (k, d) => prev[k] != null && prev[k] !== '' ? prev[k] : d;
    modal(`<h3>Il ritmo sonno-veglia</h3><p class="note">12 domande, 2 minuti. Pensa alle ultime settimane${byPro ? ' (le compili insieme al cliente)' : ''}.${prevDay ? ' Parti dalle risposte del ' + esc(prevDay) + ': aggiorna solo ciò che è cambiato.' : ''}</p>
      <div class="q"><b>1. Quanti giorni a settimana lavori o studi con orari fissi?</b><input type="number" min="0" max="7" step="1" data-t="wd" value="${esc(pv('wd',5))}" style="max-width:120px"></div>
      <div class="q"><b>2. Nei giorni di lavoro</b><div class="tt"><label>Mi addormento verso le<input type="time" data-t="sw" value="${esc(pv('sw','23:30'))}"></label><label>Mi sveglio alle<input type="time" data-t="ww" value="${esc(pv('ww','07:00'))}"></label></div></div>
      <div class="q"><b>3. Nei giorni liberi</b><div class="tt"><label>Mi addormento verso le<input type="time" data-t="sf" value="${esc(pv('sf','00:30'))}"></label><label>Mi sveglio alle<input type="time" data-t="wf" value="${esc(pv('wf','09:00'))}"></label></div></div>
      <div class="q"><b>4. Nei giorni liberi usi la sveglia?</b>${radio('alF', [['No', 'no'], ['Sì', 'si']], pv('alF','no'))}</div>
      <div class="q"><b>5. Lavori a turni (anche di notte o a rotazione)?</b>${radio('shift', [['No', 'no'], ['Sì', 'si']], pv('shift','no'))}</div>
      ${R.map((x, i) => `<div class="q"><b>${i + 6}. ${esc(x.q)}</b>${radio(x.k, x.o.map(o => [o[0], o[1]]), prev[x.k])}</div>`).join('')}
      <div class="q"><b>11. Quante volte a settimana bevi caffè o bevande con caffeina dopo le 16?</b><input type="number" min="0" max="30" step="1" data-t="caf" value="${esc(pv('caf',0))}" style="max-width:120px"></div>
      <div class="q"><b>12. Quanti minuti al giorno passi all'aperto alla luce del giorno, in media?</b><input type="number" min="0" max="600" step="5" data-t="out" value="${esc(pv('out',30))}" style="max-width:120px"></div>`,
      async ov => {
        const t = k => (ov.querySelector(`[data-t="${k}"]`) || {}).value;
        const d = { wd: +t('wd'), sw: t('sw'), ww: t('ww'), sf: t('sf'), wf: t('wf'), alF: picked(ov, 'alF') || 'no', shift: picked(ov, 'shift') || 'no', caf: +t('caf') || 0, out: +t('out') || 0 };
        R.forEach(x => { const v = picked(ov, x.k); if (v != null) d[x.k] = +v; });
        if (R.some(x => d[x.k] == null)) { toast('Rispondi a tutte le domande da 6 a 10'); return false; }
        if (!K().mctqCalc(d.sw, d.ww, d.sf, d.wf, d.wd)) { toast('Controlla gli orari: il sonno deve durare tra 2 e 16 ore'); return false; }
        await saveEntry(cid, 'quest', iso(Date.now()), d, byPro); toast('Questionario salvato'); if (done) done();
      }, byPro ? '' : 'quest');
  }
  function checkForm(cid, done) {
    modal(`<h3>Check veloce del ritmo</h3><p class="note">3 domande sulle ultime 2 settimane.</p>
      <div class="q"><b>1. In che momento ti sei sentito più pieno di energia?</b>${radio('peak', [['Mattina', 'm'], ['Pomeriggio', 'p'], ['Sera', 's']])}</div>
      <div class="q"><b>2. Quanto è stato facile svegliarti nei giorni di lavoro?</b>${radio('ease', [['1 · Molto difficile', 1], ['2', 2], ['3', 3], ['4', 4], ['5 · Facilissimo', 5]])}</div>
      <div class="q"><b>3. Nei giorni liberi, a che ora ti sei svegliato?</b><input type="time" data-t="fw" value="08:30" style="max-width:160px"><label style="display:flex;gap:8px;align-items:center;margin-top:6px;font-size:14px"><input type="checkbox" data-t="fwa"> Ho usato la sveglia</label></div>`,
      async ov => {
        const d = { peak: picked(ov, 'peak'), ease: +picked(ov, 'ease') || null, fw: ov.querySelector('[data-t="fw"]').value, fwAlarm: ov.querySelector('[data-t="fwa"]').checked };
        if (!d.peak) { toast('Scegli il momento di massima energia'); return false; }
        await saveEntry(cid, 'check', iso(Date.now()), d, false); toast('Check salvato'); if (done) done();
      }, 'check');
  }
  function nightForm(cid, byPro, done) {
    const y = iso(Date.now());
    modal(`<h3>Diario del sonno</h3><p class="note">Una notte: il giorno è quello in cui ti sei svegliato.</p>
      <div class="tt"><label>Giorno del risveglio<input type="date" data-t="day" value="${y}" max="${y}"></label><label>Mi sono addormentato alle<input type="time" data-t="s" value="23:30"></label><label>Mi sono svegliato alle<input type="time" data-t="e" value="07:00"></label></div>
      <div class="q"><b>Hai usato la sveglia?</b>${radio('al', [['Sì', 'si'], ['No', 'no']], 'si')}</div>`,
      async ov => {
        const t = k => ov.querySelector(`[data-t="${k}"]`).value; const d = { s: t('s'), e: t('e'), alarm: picked(ov, 'al') === 'si' };
        if (!K().night(d.s, d.e)) { toast('Controlla gli orari'); return false; }
        await saveEntry(cid, 'sleep', t('day') || y, d, byPro); toast('Notte salvata'); if (done) done();
      }, byPro ? '' : 'notte');
  }

  /* ======================= CLIENTE ======================= */
  async function loadMe() {
    const { sb, me } = dc(); if (!sb || !me) return null;
    const [pr, en, hd] = await Promise.all([
      sb.from('circ_profiles').select('type,pattern,auto,note,mods,shared,cfg').eq('client_id', me.id).maybeSingle().then(x => x, e => ({ error: e })),
      sb.from('circ_entries').select('day,kind,data').eq('client_id', me.id).order('day', { ascending: false }).limit(400).then(x => x, e => ({ error: e })),
      sb.from('health_days').select('day,data').eq('client_id', me.id).gte('day', iso(Date.now() - 60 * DAY)).limit(70).then(x => x, e => ({ error: e }))
    ]);
    if (MISSING(pr.error) || MISSING(en.error)) return { missing: true };
    const E = en.data || [], row = pr.data || null, cfg = Object.assign({ every: 14, qEvery: 6 }, (row && row.cfg) || {});
    const lastQ = (E.find(e => e.kind === 'quest') || {}).day, lastC = (E.find(e => e.kind === 'check') || {}).day;
    const pref = (E.find(e => e.kind === 'pref') || {}).data || {};
    const ago = d => d ? (Date.now() - new Date(d + 'T12:00:00')) / DAY : 1e9;
    const qDue = !lastQ || (cfg.askQ && cfg.askQ > lastQ) || (+cfg.qEvery > 0 && ago(lastQ) > cfg.qEvery * 30.4);
    const cDue = +cfg.every > 0 && !!lastQ && ago(lastC && lastC > lastQ ? lastC : lastQ) >= cfg.every;
    const nights = (hd.data || []).filter(h => h.data && h.data.bedStart).length;
    me0 = { row, E, cfg, lastQ, lastC, qDue, cDue, pref, nights, asked: !!cfg.askQ };
    return me0;
  }
  function clientHtml(m) {
    const row = m.row || {}, t = row.shared === false ? null : (row.type || (row.auto && row.auto.type));
    const mods = row.mods || [];
    const due = [];
    if (m.qDue) due.push(`<button type="button" class="btn" data-crc="quest">${m.lastQ ? 'Aggiorna risposte (2 min)' : 'Rispondi a 12 domande (2 min)'}</button>`);
    if (m.cDue) due.push(`<button type="button" class="btn" data-crc="check">Check veloce (3 domande)</button>`);
    const calOk = window.CALSYNC && window.CALSYNC.linked && window.CALSYNC.linked();
    return `<div class="crx" data-noai data-nosearch><h2 style="margin:0 0 6px">Il tuo ritmo circadiano</h2>
      ${t ? `${typeBadge(t, 1)}<p style="margin:6px 0">${esc(K().CLIENT[t])}</p>${row.auto && row.auto.sjl >= 60 && row.shared !== false ? `<p class="note" style="margin:0 0 6px">Tra giorni di lavoro e giorni liberi i tuoi orari di sonno si spostano di ${esc(K().fmtDur(row.auto.sjl))}: è il "jet lag sociale".</p>` : ''}`
        : `<p class="note" style="margin:0 0 6px">Il coach usa orari del sonno, risposte e calendario per capire quando il tuo corpo rende meglio, e adatta allenamenti e pasti.</p>`}
      ${row.note ? `<div class="crSug on"><b>Dal tuo coach</b><p>${esc(row.note)}</p></div>` : ''}
      ${mods.length ? `<h4 style="margin:12px 0 4px">Indicazioni del coach</h4>${mods.map(x => `<div class="crSug"><b>${esc(x.t)}</b>${x.x ? `<p>${esc(x.x)}</p>` : ''}</div>`).join('')}` : ''}
      ${due.length ? `<div class="crRow">${due.join('')}</div>` : ''}
      <div class="crRow"><button type="button" class="chip" data-crc="night">🌙 Segna una notte</button>${!m.cDue && m.lastQ ? '<button type="button" class="chip" data-crc="check">Check veloce</button>' : ''}${!m.qDue ? `<button type="button" class="chip" data-crc="quest">Aggiorna risposte (fatto il ${fmtS(m.lastQ)})</button>` : ''}</div>
      ${m.nights < 3 ? '<p class="note" style="margin:8px 0 0">Con anello, orologio o telefono collegati (Dispositivi) gli orari del sonno arrivano da soli; altrimenti segna le notti qui.</p>' : ''}
      ${calOk ? `<label style="display:flex;gap:8px;align-items:flex-start;margin-top:10px;font-size:14px"><input type="checkbox" data-crc="cal" ${m.pref.cal ? 'checked' : ''} style="margin-top:3px"> <span>Condividi con il coach gli orari dei tuoi impegni (solo l'ora del primo e dell'ultimo impegno di ogni giorno, mai i titoli): serve a capire quali sono i tuoi giorni di lavoro.</span></label>` : ''}
    </div>`;
  }
  async function mountClient(force) {
    if (isPro() || !K()) return; const { me } = dc(); if (!me) return;
    const view = document.getElementById('v-progressi'); if (!view) return;
    let box = document.getElementById('circBox');
    if (!box) { box = document.createElement('div'); box.id = 'circBox'; box.className = 'c s12'; const st = document.getElementById('stBox'); const grid = view.querySelector('.grid'); if (st) st.before(box); else if (grid) grid.appendChild(box); else view.appendChild(box); }
    try { const m = (!force && me0) || await loadMe(); if (!m || m.missing) { box.remove(); return; } box.innerHTML = clientHtml(m); } catch (e) { box.remove(); }
    oggi();
  }
  function oggi() {
    const v = document.getElementById('v-oggi'), m = me0; if (!v || !m || isPro()) return;
    let el = document.getElementById('crOggi');
    if (!(m.qDue && (m.asked || !m.lastQ) || m.cDue)) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'crOggi'; el.className = 'c'; const h = v.querySelector('h1'); if (h && h.nextElementSibling) h.nextElementSibling.after(el); else v.prepend(el); }
    el.innerHTML = `<div class="crx" data-noai data-nosearch><b>${m.qDue ? 'Il coach vuole conoscere il tuo ritmo sonno-veglia' : 'Check veloce del tuo ritmo'}</b><p class="note" style="margin:4px 0 0">${m.qDue ? '12 domande, 2 minuti: servono ad adattare orari di allenamento e pasti.' : '3 domande sulle ultime due settimane.'}</p><div class="crRow">${m.qDue ? '<button type="button" class="btn" data-crc="quest">Rispondi</button>' : '<button type="button" class="btn" data-crc="check">Rispondi</button>'}</div></div>`;
  }
  async function clientAction(a, el) {
    const { me } = dc(); if (!me) return; const after = () => { me0 = null; mountClient(true); };
    if (a === 'quest') return questForm(me.id, false, after);
    if (a === 'check') return checkForm(me.id, after);
    if (a === 'night') return nightForm(me.id, false, after);
    if (a === 'cal') { try { await saveEntry(me.id, 'pref', '2000-01-01', Object.assign({}, (me0 && me0.pref) || {}, { cal: el.checked }), false); if (me0) me0.pref.cal = el.checked; if (el.checked) { localStorage.removeItem('crCal:' + me.id); calUpload(true); } toast(el.checked ? 'Orari del calendario condivisi' : 'Condivisione del calendario spenta'); } catch (e) { el.checked = !el.checked; toast(e.message || e); } }
  }
  // orari degli impegni (senza titoli) per giorno: ultimi 30 giorni e prossimi 14
  async function calUpload(force) {
    const { sb, me } = dc(); if (!sb || !me || isPro() || !me0 || !me0.pref.cal) return;
    const CS = window.CALSYNC; if (!CS || !CS.linked || !CS.linked()) return;
    const k = 'crCal:' + me.id; if (!force && Date.now() - (+localStorage.getItem(k) || 0) < 12 * 36e5) return;
    try {
      const ev = (await CS.events()).filter(e => !e.free); const by = {};
      const d0 = Date.now() - 30 * DAY, d1 = Date.now() + 14 * DAY;
      ev.forEach(e => { const s = e.s instanceof Date ? e.s : new Date(e.s); if (s < d0 || s > d1) return; const day = iso(s); const o = by[day] = by[day] || { n: 0 };
        if (e.allDay) { o.allDay = true; return; } o.n++; const hm = s.toTimeString().slice(0, 5), en = (e.e instanceof Date ? e.e : new Date(e.e)).toTimeString().slice(0, 5); if (!o.first || hm < o.first) o.first = hm; if (!o.last || en > o.last) o.last = en; });
      const rows = Object.entries(by).map(([day, data]) => { if (data.first) delete data.allDay; return { client_id: me.id, kind: 'cal', day, data, by_pro: false }; });
      if (rows.length) { const r = await sb.from('circ_entries').upsert(rows, { onConflict: 'client_id,kind,day' }); if (r.error) return; }
      localStorage.setItem(k, String(Date.now()));
    } catch (e) {}
  }

  /* ======================= GANCI ======================= */
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-crc]'); if (c && c.type !== 'checkbox') { clientAction(c.dataset.crc, c); return; }
    const b = e.target.closest('[data-crx]'); if (b) coachAction(b.dataset.crx, b);
  });
  document.addEventListener('change', e => { const c = e.target.closest('input[type=checkbox][data-crc]'); if (c) clientAction(c.dataset.crc, c); });

  // scheda cliente: tab "Ritmo circadiano" (dopo Dati clinici)
  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._crxHook) return !!(CP && CP._crxHook);
    CP._crxHook = 1; if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'circ')) { const k = CP.tabs.findIndex(t => t[0] === 'clin'); const j = k >= 0 ? k + 1 : CP.tabs.findIndex(t => t[0] === 'note'); CP.tabs.splice(j >= 0 ? j : CP.tabs.length, 0, ['circ', 'Ritmo circadiano']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'circ' ? panel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }

  // Riepilogo: pulsante col tipo accanto a "Dati clinici"
  const chips = new Map();
  async function chipFor(cid) {
    if (chips.has(cid)) return chips.get(cid);
    const p = (async () => { try { const r = await dc().sb.from('circ_profiles').select('type,auto').eq('client_id', cid).maybeSingle(); return r.error ? null : eff(r.data, r.data && r.data.auto); } catch (e) { return null; } })();
    chips.set(cid, p); setTimeout(() => chips.delete(cid), 60e3); return p;
  }
  new MutationObserver(() => {
    if (!isPro()) return; const prof = document.getElementById('cpxProf'); if (!prof || prof.querySelector('[data-crchip]')) return;
    const h = prof.querySelector('.pxH'); if (!h) return; const cid = prof.dataset.cid;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'chip'; btn.dataset.crchip = '1'; btn.dataset.cpx = 'tab:circ'; btn.textContent = '🌙 Ritmo circadiano';
    const ref = h.querySelector('[data-cpx="re"]'); h.insertBefore(btn, ref);
    chipFor(cid).then(t => { if (t && btn.isConnected) btn.textContent = '🌙 ' + TL(t); });
  }).observe(document.body, { childList: true, subtree: true });

  // cliente: riquadro quando apre Progressi o Oggi
  const onView = () => { if (isPro() || !dc().me) return; const v = document.querySelector('.view.on'); if (v && (v.id === 'v-progressi' || v.id === 'v-oggi')) mountClient(false); };
  addEventListener('dc-auth', () => { me0 = null; setTimeout(() => { onView(); if (!isPro() && dc().me) loadMe().then(() => { oggi(); calUpload(false); }).catch(() => {}); }, 600); });
  addEventListener('hashchange', () => setTimeout(onView, 50));
  addEventListener('dc-cal', () => calUpload(false));

  // per Dave: solo il riassunto, e solo con il consenso AI del cliente (controllato da assist.js). Nessun valore dei dispositivi.
  async function aiSummary(cid) {
    const { sb } = dc(); if (!sb) return null;
    const r = await sb.from('circ_profiles').select('type,pattern,auto,mods,cfg').eq('client_id', cid).maybeSingle(); if (r.error || !r.data) return null;
    const x = r.data, t = eff(x, x.auto), p = effPat(x, x.auto); if (!t) return null;
    return { tipo: TL(t), scelto_dal_coach: !!x.type, ritmo: p ? K().PATTERNS[p] : 'da verificare', jet_lag_sociale: x.auto && x.auto.sjl != null ? K().sjlLevel(x.auto.sjl) : 'non noto', finestra_allenamento: x.cfg && x.cfg.train ? `${x.cfg.train.from}-${x.cfg.train.to}` : 'non impostata', indicazioni_date: (x.mods || []).map(m => m.t), nota: 'Profilo circadiano del cliente: usalo per orari di allenamento, pasti e integrazione serale; ogni modifica ai piani passa dal professionista.' };
  }

  // Profilo utente (profile.js): stesso grafico notti del pannello coach, chiave zoom separata
  function chartUser(o, width) { return chart(o, width, null, 'pfcirc'); }
  window.CIRC = { panel, load, aiSummary, mountClient, calUpload, questForm, checkForm, nightForm, chartUser, effType: eff, effPattern: effPat, state: () => ({ S, me0 }) };
})();
