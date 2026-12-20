/* Anteprima "Vedi come cliente" (sola lettura): home cliente con Dati salute per categorie.
   Dati dalla stessa fusione multi-sorgente delle Statistiche pro (STATS.data -> WEARDAYS.mergeHealthRows):
   health_days normalizzato + wearable_metrics + wearable_daily. Nessuna scrittura. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (v, d = 0) => v == null || !isFinite(v) ? '–' : (+v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const hm = v => v == null ? '–' : `${Math.floor(v / 60)} h ${String(Math.round(v % 60)).padStart(2, '0')}`;
  const dlab = k => new Date(k + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const ser = (days, ks) => { const K = Array.isArray(ks) ? ks : [ks]; return days.filter(d => K.some(k => d[k] != null)).map(d => ({ day: d.day, v: +K.map(k => d[k]).find(v => v != null) })); };
  const rc = c => c;

  /* Zoom grafici (CHARTZOOM): finestra [i0,i1] sugli indici; Y ed etichette riadattate alla finestra. */
  const czWinIdx = (n, win) => { if (!win || n < 2) return [0, n]; const w = window.CHARTZOOM ? window.CHARTZOOM.clampWin(win, 0, n, 2) : [0, n]; return [Math.max(0, Math.floor(w[0])), Math.min(n, Math.ceil(w[1]))]; };
  const czXTicks = function (ser,win,W,pad,fmtD,o){o=o||{};const n=ser.length;if(!n)return '';const bars=!!o.bars,y=o.y||89;const w0=win?win[0]:0,w1=win?win[1]:(bars?n:n-1),span=Math.max(1,w1-w0);
 /* r225 etichette asse X che non si accavallano: posizione al centro della barra, distanza minima fra le date, testo tenuto dentro il riquadro */
 const X=k=>pad+(k-w0+(bars?.5:0))*(W-2*pad)/span;const lab=k=>String(fmtD?fmtD(ser[k]):ser[k].day.slice(5));
 const k0=Math.max(0,Math.ceil(w0-(bars?.5:0)-1e-9)),k1=Math.min(n-1,Math.floor((bars?w1-.5:w1)+1e-9));if(k1<k0)return '';
 const lw=Math.max(...[k0,k1].map(k=>lab(k).length))*5.6,gap=lw+8,maxC=Math.max(2,Math.min(6,Math.floor((W-2*pad)/gap)+1)),cnt=Math.min(k1-k0+1,maxC);
 const c=[];for(let i=0;i<cnt;i++){const k=cnt<2?k0:Math.round(k0+(k1-k0)*i/(cnt-1));if(!c.includes(k))c.push(k)}
 const keep=[];c.forEach(k=>{if(!keep.length||X(k)-X(keep[keep.length-1])>=gap)keep.push(k);else if(k===k1&&keep.length>1){keep[keep.length-1]=k}});
 return keep.map(k=>{const t=lab(k),hw=t.length*2.8,x=Math.min(W-pad-hw,Math.max(pad+hw,X(k)));return `<text x="${x.toFixed(1)}" y="${y}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${t}</text>`}).join('')};
  const czReg = (key, min, max, minSpan, render) => { if (!window.CHARTZOOM || max - min < 2) return render(null); window.CHARTZOOM.reg(key, { min, max, minSpan, render }); return window.CHARTZOOM.wrap(key, render(window.CHARTZOOM.winOf(key))); };
  function line(s, unit, color, fmt, czKey) {
    if (!s.length) return ''; const W = 340, H = 102, pad = 8;
    const inner = win => {
      if (s.length === 1) { const x = s[0]; return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:4px 0"><line x1="${pad}" x2="${W - pad}" y1="${H / 2}" y2="${H / 2}" stroke="currentColor" opacity=".15"/><circle cx="${W / 2}" cy="${H / 2}" r="4" fill="${color}"><title>${x.day}: ${fmt ? fmt(x.v) : x.v}${unit || ''}</title></circle><text x="${W / 2}" y="${H / 2 - 10}" font-size="11" text-anchor="middle" fill="currentColor">${fmt ? fmt(x.v) : x.v}${unit || ''}</text><text x="${W / 2}" y="${H - 3}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${x.day}</text></svg>`; }
      const [a, b] = czWinIdx(s.length, win), vis = s.slice(a, b), w0 = win ? win[0] : 0, span = Math.max(1, (win ? win[1] : s.length - 1) - w0);
      const vs = vis.map(x => x.v); let mn = Math.min(...vs), mx = Math.max(...vs); if (mn === mx) { mn -= 1; mx += 1; }
      const X = i => pad + (i - w0) * (W - 2 * pad) / span, Y = v => H - 30 - (v - mn) * (H - 46) / (mx - mn);
      const pts = vis.map((x, j) => X(a + j).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' ');
      const dots = vis.map((x, j) => `<circle cx="${X(a + j).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="2.4" fill="${color}"><title>${x.day}: ${fmt ? fmt(x.v) : x.v}${unit || ''}</title></circle>`).join('');
      return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:4px 0"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2"/>${dots}<text x="${pad}" y="11" font-size="10" fill="currentColor" opacity=".6">${fmt ? fmt(mx) : mx}${unit || ''}</text><text x="${pad}" y="${H - 18}" font-size="10" fill="currentColor" opacity=".6">${fmt ? fmt(mn) : mn}${unit || ''}</text>${czXTicks(s, win, W, pad, null, { y: H - 2 })}</svg>`;
    };
    return czReg(czKey, 0, s.length - 1, 2, inner);
  }
  function bars(s, unit, color, fmt, czKey) {
    if (!s.length) return ''; const W = 340, H = 92, pad = 8;
    const inner = win => {
      const [a, b] = czWinIdx(s.length, win), vis = s.slice(a, b), w0 = win ? win[0] : 0, span = Math.max(1, (win ? win[1] : s.length) - w0);
      const mx = Math.max(...vis.map(x => x.v)) || 1, bw = (W - 2 * pad) / span;
      const bs = vis.map((x, j) => { const i = a + j; const h = Math.max(2, (H - 32) * x.v / mx); return `<rect x="${(pad + (i - w0) * bw + 1).toFixed(1)}" y="${(H - 16 - h).toFixed(1)}" width="${Math.max(2, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${color}"><title>${x.day}: ${fmt ? fmt(x.v) : x.v}${unit || ''}</title></rect>`; }).join('');
      const last = vis[vis.length - 1];
      return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:4px 0">${bs}<text x="${pad}" y="11" font-size="10" fill="currentColor" opacity=".6">${fmt ? fmt(mx) : mx}${unit || ''}</text><text x="${W * .46}" y="11" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${last.day.slice(5)} · ${fmt ? fmt(last.v) : last.v}${unit || ''}</text>${czXTicks(s, win, W, pad, null, { bars: 1 })}</svg>`;
    };
    return czReg(czKey, 0, s.length, 2, inner);
  }
  function stack(days, czKey) {
    const ns = days.filter(d => d.sleepMin != null && (d.remMin != null || d.deepMin != null)).slice(-14); if (!ns.length) return '';
    const W = 340, H = 100, pad = 8;
    const cols = [['deepMin', rc('#1d4f86'), 'Profondo'], ['lightMin', rc('#3d9be9'), 'Leggero'], ['remMin', rc('#9fd4ff'), 'REM'], ['awakeMin', '#e8c7b0', 'Veglia']];
    const inner = win => {
      const [a, b] = czWinIdx(ns.length, win), vis = ns.slice(a, b), w0 = win ? win[0] : 0, span = Math.max(1, (win ? win[1] : ns.length) - w0);
      const mx = Math.max(...vis.map(d => (d.deepMin || 0) + (d.lightMin || 0) + (d.remMin || 0) + (d.awakeMin || 0))) || 1, bw = (W - 2 * pad) / span;
      const bs = vis.map((d, j) => { const i = a + j; let y = H - 16; return cols.map(([k, c, nm]) => { const v = d[k] || 0; if (!v) return ''; const h = (H - 34) * v / mx; y -= h; return `<rect x="${(pad + (i - w0) * bw + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" fill="${c}"><title>${d.day} ${nm}: ${Math.round(v)} min</title></rect>`; }).join(''); }).join('');
      return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" style="display:block;max-width:560px;margin:2px 0">${bs}<text x="${pad}" y="11" font-size="10" fill="currentColor" opacity=".6">${Math.round(mx)} min</text>${czXTicks(ns, win, W, pad, null, { bars: 1, y: H - 2 })}</svg>`;
    };
    const chart = czReg(czKey, 0, ns.length, 2, inner);
    return `<p class="note" style="margin:8px 0 0"><b>Composizione delle fasi</b> (ultime ${ns.length} notti)</p>${chart}<p class="note">${cols.map(([, c, nm]) => `<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${c};margin:0 4px 0 8px"></span>${nm}`).join('')}</p>`;
  }
  const row = (label, s, unit, color, fmt) => {
    if (!s.length) return ''; const last = s[s.length - 1];
    return `<div style="margin:6px 0"><p class="note" style="margin:0"><b>${esc(label)}:</b> ${fmt ? esc(fmt(last.v)) : nf(last.v)}${unit || ''} <span style="opacity:.6">(${esc(last.day)})</span></p>${line(s.slice(-30), unit, color, fmt, 'pv:' + label)}</div>`;
  };
  const cat = (title, head, inner, open) => `<details class="hcat"${open ? ' open' : ''}><summary><b>${esc(title)}</b>${head ? ` <span class="note">${esc(head)}</span>` : ''}</summary>${inner || '<p class="note">Nessun dato in questa categoria.</p>'}</details>`;

  function healthHtml(days) {
    if (!days.length) return '<p class="note">Nessun dato salute ancora: il cliente collega Oura Ring o l\'app Salute da Dispositivi e i dati compaiono qui, organizzati per categoria.</p>';
    const last = days[days.length - 1];
    const nights = days.filter(d => d.sleepMin != null);
    const sel = [...days].reverse().find(d => d.hyp) || nights[nights.length - 1] || last;
    const tiles = [];
    const T = (l, v) => { if (v != null && v !== '') tiles.push(`<div class="kpi"><span>${esc(l)}</span><b>${esc(v)}</b></div>`); };
    const lv = ks => { const s = ser(days, ks); return s.length ? s[s.length - 1] : null; };
    const rdy = lv('readiness'), hrvL = lv('hrv'), rhrL = lv('rhr');
    T('Sonno', sel.sleepMin != null ? hm(sel.sleepMin) : null);
    T('Fasi sonno', (sel.remMin != null || sel.deepMin != null) ? `REM ${Math.round(sel.remMin || 0)}m · Prof. ${Math.round(sel.deepMin || 0)}m` : null);
    T('Readiness', rdy ? String(Math.round(rdy.v)) : null);
    T('HRV', hrvL ? Math.round(hrvL.v) + ' ms' : null);
    T('FC riposo', rhrL ? Math.round(rhrL.v) + ' bpm' : null);
    const stL = lv('steps'); T('Passi', stL ? nf(stL.v) : null);
    const wL = lv('weight'); T('Peso', wL ? nf(wL.v, 1) + ' kg' : null);

    const phaseLine = [['awakeMin', 'Veglia'], ['remMin', 'REM'], ['lightMin', 'Leggero'], ['deepMin', 'Profondo']].filter(([k]) => sel[k] != null).map(([k, n]) => `${n} ${hm(sel[k])}`).join(' · ');
    const sonnoIn = nights.length ? `<p class="note" style="margin:6px 0 2px">Notte di <b>${esc(dlab(sel.day))}</b>${sel.bedStart && sel.bedEnd ? ` · ${esc(sel.bedStart)} → ${esc(sel.bedEnd)}` : ''}${sel.sleepMin != null ? ` · sonno ${hm(sel.sleepMin)}` : ''}${sel.sleepEff != null ? ` · efficienza ${nf(sel.sleepEff)}%` : ''}</p>
      ${sel.hyp && window.HYPSVG ? window.HYPSVG(sel.hyp, { czKey: 'pv:hyp:' + sel.day }) : ''}
      ${phaseLine ? `<p class="note">${esc(phaseLine)}</p>` : ''}
      <p class="note" style="margin:10px 0 0"><b>Durata del sonno</b> (ultime ${Math.min(30, nights.length)} notti)</p>${bars(ser(days, 'sleepMin').slice(-30), '', rc('#3d9be9'), v => hm(v), 'pv:sleepDur')}${stack(days, 'pv:stack')}` : '';

    const hrvS = ser(days, 'hrv');
    const base = hrvS.length >= 4 ? Math.round(hrvS.slice(-8, -1).reduce((a, x) => a + x.v, 0) / Math.min(7, hrvS.length - 1)) : null;
    const recIn = [
      row('Readiness', ser(days, 'readiness'), '', rc('#39c98e')),
      row('Recovery', ser(days, 'recovery'), '%', rc('#39c98e')),
      row('HRV', hrvS, ' ms', rc('#3d9be9')) + (base != null && hrvS.length ? `<p class="note">Baseline HRV 7 giorni: ${base} ms · ultimo: ${hrvS[hrvS.length - 1].v} ms (${esc(hrvS[hrvS.length - 1].day)})</p>` : ''),
      row('FC a riposo', ser(days, 'rhr'), ' bpm', rc('#e06c75')),
      row('Temperatura (deviazione)', ser(days, 'skinTemp'), '°C', rc('#e8a13d'), v => (v >= 0 ? '+' : '−') + nf(Math.abs(v), 2)),
      row('SpO2', ser(days, 'spo2'), '%', rc('#3d9be9'), v => nf(v, 1)),
      row('Respirazione', ser(days, 'resp'), ' atti/min', rc('#9fd4ff'), v => nf(v, 1)),
      row('Stress', ser(days, 'stressMin'), ' min', rc('#e06c75')),
      row('Recupero', ser(days, 'recoveryMin'), ' min', rc('#39c98e'))
    ].join('');

    const cuoreIn = [
      row('HRV', hrvS, ' ms', rc('#e06c75')),
      row('FC a riposo', ser(days, 'rhr'), ' bpm', rc('#e06c75')),
      row('FC media', ser(days, 'hrAvg'), ' bpm', rc('#e06c75')),
      row('FC minima', ser(days, 'hrMin'), ' bpm', rc('#e06c75')),
      row('FC massima', ser(days, 'hrMax'), ' bpm', rc('#e06c75')),
      row('FC notte (min)', ser(days, 'sleepHrLow'), ' bpm', rc('#e06c75')),
      row('FC notte (media)', ser(days, 'sleepHrAvg'), ' bpm', rc('#e06c75')),
      row('SpO2', ser(days, 'spo2'), '%', rc('#3d9be9'), v => nf(v, 1)),
      row('Respirazione', ser(days, 'resp'), ' atti/min', rc('#9fd4ff'), v => nf(v, 1)),
      row('Temperatura', ser(days, 'skinTemp'), '°C', rc('#e8a13d'), v => (v >= 0 ? '+' : '−') + nf(Math.abs(v), 2)),
      row('VO2max', ser(days, 'vo2max'), '', rc('#39c98e'), v => nf(v, 1))
    ].join('');

    const wkDays = days.filter(d => d.workouts).slice(-5).reverse();
    const attIn = [
      `<p class="note" style="margin:6px 0 0"><b>Passi</b> (ultimi 30 giorni)</p>${bars(ser(days, 'steps').slice(-30), '', rc('#39c98e'), v => nf(v), 'pv:steps')}`,
      row('Minuti attivi', ser(days, 'activeMin'), ' min', rc('#39c98e')),
      row('Calorie attive', ser(days, 'activeKcal'), ' kcal', rc('#e8a13d')),
      row('Calorie totali', ser(days, 'totalKcal'), ' kcal', rc('#e8a13d')),
      row('Distanza', ser(days, 'distKm'), ' km', rc('#3d9be9'), v => nf(v, 1)),
      row('Strain', ser(days, 'strain'), '', rc('#e06c75'), v => nf(v, 1)),
      wkDays.length ? `<p class="note" style="margin:8px 0 0"><b>Allenamenti recenti</b></p>` + wkDays.map(d => `<p class="note">${esc(d.day)}: ${esc(d.workouts)}${d.exMin ? ' · ' + Math.round(d.exMin) + ' min' : ''}${d.exKcal ? ' · ' + Math.round(d.exKcal) + ' kcal' : ''}</p>`).join('') : ''
    ].join('');

    const corpoIn = [
      row('Peso', ser(days, 'weight'), ' kg', rc('#3d9be9'), v => nf(v, 1)),
      row('Grasso corporeo', ser(days, ['fat', 'fatPct']), '%', rc('#3d9be9'), v => nf(v, 1)),
      row('Massa magra', ser(days, ['lean', 'leanKg']), ' kg', rc('#3d9be9'), v => nf(v, 1)),
      row('Muscolo', ser(days, ['muscle', 'muscleKg']), ' kg', rc('#3d9be9'), v => nf(v, 1)),
      row('Acqua', ser(days, ['water', 'waterPct']), '%', rc('#3d9be9'), v => nf(v, 1)),
      row('Grasso viscerale', ser(days, 'visceral'), '', rc('#3d9be9')),
      row('Massa ossea', ser(days, ['bone', 'boneKg']), ' kg', rc('#3d9be9'), v => nf(v, 1))
    ].join('');

    return `<div class="kpis">${tiles.join('')}</div>
      <p class="note">Ultimo dato ${esc(last.day)} · valori con data e trend 30 giorni, come nella home del cliente.</p>
      ${cat('Sonno', sel.sleepMin != null ? hm(sel.sleepMin) + (sel.sleepEff != null ? ' · efficienza ' + nf(sel.sleepEff) + '%' : '') : '', sonnoIn, true)}
      ${cat('Recupero', rdy ? 'Readiness ' + Math.round(rdy.v) : (hrvL ? 'HRV ' + Math.round(hrvL.v) + ' ms' : ''), recIn, false)}
      ${cat('Cuore e parametri vitali', rhrL ? 'FC riposo ' + Math.round(rhrL.v) + ' bpm' : '', cuoreIn, false)}
      ${cat('Attività', stL ? nf(stL.v) + ' passi' : '', attIn, false)}
      ${cat('Corpo', wL ? nf(wL.v, 1) + ' kg' : '', corpoIn, false)}`;
  }

  async function open(cid, name) {
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Anteprima cliente" style="width:min(780px,94vw);max-height:88vh;overflow:auto">
      <b>👁️ Anteprima cliente · ${esc(name || 'cliente')}</b>
      <p class="note">Esattamente la home del cliente (sola lettura): Dati salute per categorie con valori recenti e grafici temporali. Nessun dato viene modificato.</p>
      <div data-pv-body><p class="note">Carico…</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost" type="button" data-pv-map>Apri la sua Mappa strategica</button><button class="btn" type="button" data-pv-close>Chiudi</button></div></div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.addEventListener('click', e => {
      if (e.target === o || e.target.closest('[data-pv-close]')) return close();
      if (e.target.closest('[data-pv-map]')) { close(); if (window.mapOpen) window.mapOpen(cid); location.hash = '#mappa'; }
    });
    const body = o.querySelector('[data-pv-body]');
    try {
      const D = await window.STATS.data(cid, true);
      const days = Object.values(D.H || {}).sort((a, b) => a.day < b.day ? -1 : 1);
      const P = D.plan;
      const planHtml = P ? `<p class="note" style="margin:0"><b>Piano alimentare attivo:</b> ${nf(P.kcal)} kcal · P ${nf(P.p)} C ${nf(P.c)} G ${nf(P.f)}${P.nweeks > 1 ? ' · ' + P.nweeks + ' settimane' : ''}. L'anteprima dettagliata dei piani (date, fasi, pasti) è nella sua scheda, sezione Piani.</p>` : '<p class="note" style="margin:0">Nessun piano alimentare assegnato.</p>';
      body.innerHTML = `<h3 style="margin:10px 0 6px">Dati salute</h3>${healthHtml(days)}<h3 style="margin:14px 0 6px">Piani</h3>${planHtml}`;
    } catch (e) {
      body.innerHTML = `<p class="note">Anteprima non caricata (${esc(String(e.message || e))}). Riprova tra poco.</p>`;
    }
  }
  window.CLIENTPREVIEW = open;
  /* Riuso additivo: la stessa sezione Dati salute per categorie viene mostrata anche
     nell'anteprima della scheda cliente (coachapp.js asClient), sola lettura. */
  window.CLIENTPREVIEW_HEALTH = healthHtml;
})();
