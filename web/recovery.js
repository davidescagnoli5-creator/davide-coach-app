/* Punteggio unico di recupero (idea presa da Bevel): unisce i dati di tutti i dispositivi in un numero da 0 a 100.
   Componenti, ognuno confrontato con la media personale degli ultimi 30 giorni:
   HRV notturna (in scala logaritmica), frequenza a riposo, sonno (durata rispetto a 7 ore e mezza, voto sonno se c'è),
   carico del giorno prima (strain Whoop o calorie attive), readiness Oura e recovery Whoop quando ci sono.
   I pesi si ridistribuiscono su quello che c'è. Con meno di 5 giorni di storico il risultato è "in calibrazione".
   window.RECOVERY.score(giorni) → {score, label, tip, parts, base, day} | null. Card in Oggi per il cliente. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const num = v => (typeof v === 'number' && isFinite(v)) ? v : (v != null && v !== '' && isFinite(+v) ? +v : null);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / Math.max(1, a.length - 1)); };
  const DAY = 864e5, iso = d => new Date(d).toISOString().slice(0, 10);

  function score(days, opts = {}) {
    const D = (days || []).filter(d => d && d.day).slice().sort((a, b) => a.day < b.day ? -1 : 1);
    const has = d => ['hrv', 'rhr', 'sleepMin', 'readiness', 'recovery', 'sleepScore'].some(k => num(d[k]) != null);
    let i = D.length - 1; while (i >= 0 && !has(D[i])) i--;
    if (i < 0) return null;
    const cur = D[i];
    const maxAge = opts.maxAgeDays ?? 2;
    if (opts.today && (new Date(opts.today) - new Date(cur.day)) / DAY > maxAge) return null;
    const from = iso(new Date(cur.day) - 30 * DAY), hist = D.slice(0, i).filter(d => d.day >= from);
    const vals = k => hist.map(d => num(d[k])).filter(v => v != null);
    const parts = [];
    let base = 0;
    // HRV: più alta della tua media = meglio
    const hrv = num(cur.hrv), hH = vals('hrv').filter(v => v > 0);
    if (hrv && hH.length >= 5) {
      const L = hH.map(Math.log), m = mean(L), s = Math.max(sd(L), 0.05), z = (Math.log(hrv) - m) / s;
      parts.push({ k: 'hrv', lab: 'HRV', val: Math.round(hrv) + ' ms', ref: 'media ' + Math.round(Math.exp(m)) + ' ms', s: clamp(62 + z * 18), w: 0.3 }); base = Math.max(base, hH.length);
    }
    // frequenza a riposo: più bassa della tua media = meglio
    const rhr = num(cur.rhr), hR = vals('rhr').filter(v => v > 25);
    if (rhr && hR.length >= 5) {
      const m = mean(hR), s = Math.max(sd(hR), 1.5), z = (rhr - m) / s;
      parts.push({ k: 'rhr', lab: 'FC a riposo', val: Math.round(rhr) + ' bpm', ref: 'media ' + Math.round(m) + ' bpm', s: clamp(62 - z * 18), w: 0.15 }); base = Math.max(base, hR.length);
    }
    // sonno: durata rispetto al bisogno (7 h 30), poi media con il voto sonno del dispositivo
    const sl = num(cur.sleepMin), ss = num(cur.sleepScore);
    if (sl || ss) {
      let s = sl ? clamp(sl / 450 * 88) : null;
      if (sl && num(cur.sleepEff) != null) s = clamp(s + (num(cur.sleepEff) - 85) * 0.6);
      if (ss != null) s = s == null ? ss : (s + ss) / 2;
      parts.push({ k: 'sleep', lab: 'Sonno', val: sl ? Math.floor(sl / 60) + ' h ' + String(Math.round(sl % 60)).padStart(2, '0') : ss + '/100', ref: sl ? 'bisogno 7 h 30' : 'voto del dispositivo', s: clamp(s), w: 0.3 });
    }
    // carico del giorno prima
    const prev = D[i - 1] && (new Date(cur.day) - new Date(D[i - 1].day)) / DAY <= 1 ? D[i - 1] : null;
    if (prev) {
      const st = num(prev.strain), ak = num(prev.activeKcal), hA = vals('activeKcal');
      if (st != null) parts.push({ k: 'load', lab: 'Carico di ieri', val: 'strain ' + st.toFixed(1).replace('.', ','), ref: 'Whoop, scala 0-21', s: clamp(100 - Math.max(0, st - 8) * 6.5), w: 0.1 });
      else if (ak != null && hA.length >= 5) { const m = mean(hA), r = ak / Math.max(m, 1); parts.push({ k: 'load', lab: 'Carico di ieri', val: Math.round(ak) + ' kcal attive', ref: 'media ' + Math.round(m), s: clamp(100 - Math.max(0, r - 1) * 60), w: 0.1 }); }
    }
    const rd = num(cur.readiness), rc = num(cur.recovery);
    if (rd != null) parts.push({ k: 'oura', lab: 'Readiness Oura', val: Math.round(rd), ref: 'voto del dispositivo', s: clamp(rd), w: 0.15 });
    if (rc != null) parts.push({ k: 'whoop', lab: 'Recovery Whoop', val: Math.round(rc) + '%', ref: 'voto del dispositivo', s: clamp(rc), w: 0.15 });
    if (!parts.length) return null;
    const W = parts.reduce((a, p) => a + p.w, 0);
    parts.forEach(p => { p.share = p.w / W; p.s = Math.round(p.s); });
    const sc = Math.round(parts.reduce((a, p) => a + p.s * p.share, 0));
    const calib = base < 5 && !parts.some(p => p.k === 'oura' || p.k === 'whoop');
    const [label, tip] = sc >= 75 ? ['Pronto a spingere', 'Giornata buona per l\'allenamento più duro della settimana o per provare a salire di carico.']
      : sc >= 55 ? ['Allenamento normale', 'Segui la scheda com\'è scritta, senza cercare record.']
      : sc >= 40 ? ['Tieni basso il volume', 'Allenati, ma togli una serie per esercizio e resta lontano dal cedimento (RPE 7).']
      : ['Giornata di recupero', 'Camminata, mobilità o riposo. Cura cena e sonno: domani il numero risale.'];
    return { score: sc, label, tip, parts, base, calib, day: cur.day };
  }

  const col = s => s >= 75 ? 'var(--blu)' : s >= 55 ? '#3d9be9' : s >= 40 ? '#d89a1e' : '#d4553a';
  function html(r, opts = {}) {
    if (!r) return `<p class="note">${opts.empty || 'Servono i dati di almeno un dispositivo (sonno, HRV o frequenza a riposo). Collegalo in Dispositivi.'}</p>`;
    const C = 2 * Math.PI * 34, off = C * (1 - r.score / 100);
    const d = new Date(r.day + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    return `<div class="rcW"><svg viewBox="0 0 80 80" class="rcG" aria-label="Recupero ${r.score} su 100"><circle cx="40" cy="40" r="34" fill="none" stroke="var(--ice)" stroke-width="8"/><circle cx="40" cy="40" r="34" fill="none" stroke="${col(r.score)}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${off}" transform="rotate(-90 40 40)"/><text x="40" y="46" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor">${r.score}</text></svg>
      <div><b class="rcL">${esc(r.label)}</b><p class="rcT">${esc(r.tip)}</p><small class="note">Dati di ${esc(d)}${r.calib ? ' · in calibrazione: il confronto con la tua media diventa affidabile dopo 5 giorni' : ''}</small></div></div>
      <div class="rcP">${r.parts.map(p => `<div><span>${esc(p.lab)}</span><i><b style="width:${p.s}%;background:${col(p.s)}"></b></i><small>${esc(p.val)} · ${esc(p.ref)} · peso ${Math.round(p.share * 100)}%</small></div>`).join('')}</div>`;
  }
  document.head.insertAdjacentHTML('beforeend', `<style>
.rcW{display:flex;gap:14px;align-items:center}.rcG{width:86px;height:86px;flex:0 0 86px}.rcL{font-size:17px}.rcT{margin:4px 0}
.rcP{display:grid;gap:8px;margin-top:12px}.rcP>div{display:grid;grid-template-columns:120px 1fr;gap:2px 10px;align-items:center}.rcP span{font-size:13.5px;font-weight:600}
.rcP i{height:8px;border-radius:6px;background:var(--ice);overflow:hidden;display:block}.rcP i b{display:block;height:100%;border-radius:6px}.rcP small{grid-column:2;color:var(--mut);font-size:12px}
#rcCard h2{margin:0 0 10px}
</style>`);

  // giorni del cliente: quelli salvati nel database (anche da altri dispositivi) più quelli del telefono non ancora inviati
  let dbDays = null, dbFor = null;
  async function days(cid) {
    const D = window.DC || {}; const mine = D.me && D.me.id === cid;
    if (dbFor !== cid || !dbDays) { dbFor = cid; const r = await D.sb.from('health_days').select('day,data').eq('client_id', cid).gte('day', iso(Date.now() - 75 * DAY)).order('day'); dbDays = (r.data || []).map(x => Object.assign({ day: x.day }, x.data || {})); }
    if (!mine || !window.HDAYS) return dbDays;
    const M = {}; dbDays.forEach(d => M[d.day] = Object.assign({}, d)); window.HDAYS().forEach(d => { M[d.day] = Object.assign(M[d.day] || {}, d); });
    return Object.values(M).sort((a, b) => a.day < b.day ? -1 : 1);
  }
  // card in Oggi (solo cliente con account)
  async function card() {
    const v = $('v-oggi'); if (!v) return;
    const D = window.DC; const client = D && D.me && D.prof && D.prof.role === 'client';
    let c = $('rcCard');
    if (!client || !window.HDAYS) { if (c) c.remove(); return; }
    let L = []; try { L = await days(D.me.id); } catch (e) { L = window.HDAYS(); }
    const r = score(L, { today: iso(Date.now()), maxAgeDays: 2 });
    if (!c) { c = document.createElement('div'); c.className = 'c'; c.id = 'rcCard'; c.dataset.sec = 'recupero'; c.dataset.secL = 'Recupero unico'; c.style.marginTop = '16px'; const g = v.querySelector('.grid'); g ? v.insertBefore(c, g) : v.appendChild(c); }
    c.innerHTML = `<h2>Recupero di oggi</h2>${html(r, { empty: 'Collega un anello, un orologio o il telefono in Dispositivi: qui compare un solo numero di recupero che unisce tutti i dati.' })}<p class="note" style="margin:10px 0 0"><a href="#salute">Dettagli e storico</a></p>`;
  }
  const hook = () => { const o = window.HDSYNC; if (!o || o._rc) return !!o; const f = (...a) => { card().catch(() => {}); return o(...a); }; f._rc = 1; window.HDSYNC = f; return true; };
  if (!hook()) setTimeout(hook, 500);
  addEventListener('dc-auth', () => { dbDays = null; setTimeout(() => card().catch(() => {}), 300); }); if (window.DC) setTimeout(() => card().catch(() => {}), 0); // l'accesso può finire prima che questo file sia caricato

  // storico degli ultimi giorni (per il grafico in Salute)
  function history(days, n = 30) {
    const D = (days || []).slice().sort((a, b) => a.day < b.day ? -1 : 1), out = [];
    for (let k = Math.max(0, D.length - n); k < D.length; k++) { const r = score(D.slice(0, k + 1)); if (r && r.day === D[k].day) out.push({ day: D[k].day, score: r.score }); }
    return out;
  }
  window.RECOVERY = { score, html, history, card, col, days };
})();
