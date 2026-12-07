/* Macro adattivi settimanali (idea presa da MacroFactor).
   Ogni settimana stima il dispendio reale dal peso e da quello che il cliente ha segnato nel diario:
     dispendio = calorie medie mangiate − variazione del peso × 7.700 kcal/kg
   Il peso è quello della bilancia collegata (health_days), oppure le pesate a mano (weigh_ins).
   Poi propone le calorie per il ritmo scelto (% del peso a settimana) e i macro (proteine g/kg, grassi % kcal, il resto carboidrati).
   La proposta la conferma il coach; il cliente senza coach la conferma da solo. Applicarla aggiorna il piano alimentare
   (meal_plans: totali e grammi dei pasti in proporzione; nei piani a settimane cambia dalla settimana in corso in poi).
   Tabelle: adapt_cfg, macro_checks, weigh_ins, rpc adapt_inputs (step 25).
   Cliente: Salute → Macro adattivi. Coach: sezione "Macro adattivi" (tutti i clienti) e scheda cliente → Salute. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const DAY = 864e5;
  const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const monday = (d = new Date()) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return iso(x); };
  const nf = (v, d = 0) => (v == null || !isFinite(v)) ? '–' : Number(v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sgn = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v), d);
  const R10 = v => Math.round(v / 10) * 10;
  const GOALS = { cut: 'Perdere grasso', maintain: 'Mantenere', gain: 'Aumentare massa' };
  const CFG0 = { goal: 'cut', rate: 0.5, protein: 2.0, fat_pct: 27, on_off: true };

  /* ---------- calcolo ---------- */
  // days: {'2026-12-01': [kcal, peso]}; cur: {kcal,p,c,f} del piano; prev: dispendio della settimana prima
  function compute(days, cfg, cur, prev, today = new Date()) {
    cfg = Object.assign({}, CFG0, cfg || {});
    const end = iso(today), from = iso(new Date(today) - 21 * DAY);
    const keys = Object.keys(days || {}).filter(k => k >= from && k < end).sort();
    const W = keys.filter(k => days[k][1] != null && +days[k][1] > 0).map(k => ({ t: (new Date(k) - new Date(from)) / DAY, w: +days[k][1], day: k }));
    const I = keys.filter(k => +days[k][0] >= 800).map(k => +days[k][0]);
    const need = [];
    if (W.length < 4 || (W.length && W[W.length - 1].t - W[0].t < 10)) need.push(`almeno 4 pesate distribuite su 10 giorni (ora ${W.length})`);
    if (I.length < 7) need.push(`almeno 7 giorni di diario completi (ora ${I.length})`);
    if (need.length) return { ok: false, need, weighins: W.length, tracked: I.length };
    // retta dei minimi quadrati sui pesi: pendenza in kg al giorno, peso di tendenza a fine periodo
    const n = W.length, mt = W.reduce((a, x) => a + x.t, 0) / n, mw = W.reduce((a, x) => a + x.w, 0) / n;
    const sxx = W.reduce((a, x) => a + (x.t - mt) ** 2, 0) || 1, slope = W.reduce((a, x) => a + (x.t - mt) * (x.w - mw), 0) / sxx;
    const tEnd = (new Date(end) - new Date(from)) / DAY - 1, trend = mw + slope * (tEnd - mt), trendStart = mw + slope * (W[0].t - mt);
    const intake = I.reduce((a, b) => a + b, 0) / I.length;
    let tdee = intake - slope * 7700;
    const raw = tdee;
    if (prev && isFinite(prev)) tdee = 0.5 * tdee + 0.5 * prev; // media con la settimana prima: niente salti per una settimana storta
    tdee = Math.max(1200, Math.min(5000, tdee));
    const sign = cfg.goal === 'cut' ? -1 : cfg.goal === 'gain' ? 1 : 0;
    const wkKg = sign * (+cfg.rate || 0) / 100 * trend;
    let kcal = tdee + wkKg * 7700 / 7, capped = false;
    if (cur && +cur.kcal > 0 && Math.abs(kcal - cur.kcal) > 200) { kcal = cur.kcal + Math.sign(kcal - cur.kcal) * 200; capped = true; }
    kcal = Math.max(1200, R10(kcal));
    const p = Math.round((+cfg.protein || 2) * trend), f = Math.max(Math.round(kcal * (+cfg.fat_pct || 27) / 100 / 9), Math.round(0.6 * trend));
    const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
    const slope7 = slope * 7;
    const reason = `Negli ultimi 21 giorni hai mangiato in media ${nf(intake)} kcal (${I.length} giorni di diario) e il peso di tendenza è passato da ${nf(trendStart, 1)} a ${nf(trend, 1)} kg (${sgn(slope7, 2)} kg a settimana). `
      + `Il dispendio stimato è ${nf(R10(tdee))} kcal al giorno. `
      + (sign ? `Per ${sign < 0 ? 'perdere' : 'prendere'} lo ${nf(cfg.rate, 2)}% del peso a settimana (${nf(Math.abs(wkKg), 2)} kg) ${sign < 0 ? 'servono' : 'servono'} circa ${nf(R10(tdee + wkKg * 7700 / 7))} kcal` : `Per mantenere servono circa ${nf(R10(tdee))} kcal`)
      + (capped ? `: cambio limitato a 200 kcal per settimana, quindi ${nf(kcal)}.` : '.');
    return { ok: true, kcal, p, c, f, data: { tdee: Math.round(tdee), tdee_raw: Math.round(raw), trend: +trend.toFixed(2), slope7: +slope7.toFixed(3), intake: Math.round(intake), tracked: I.length, weighins: W.length, from, to: end, goal: cfg.goal, rate: +cfg.rate, capped, reason } };
  }

  /* ---------- dati ---------- */
  async function loadOne(cid) {
    const { sb } = dc(); const from = iso(Date.now() - 35 * DAY);
    const [inp, plan, cfg, checks] = await Promise.all([
      sb.rpc('adapt_inputs', { p_from: from, p_client: cid }),
      sb.from('meal_plans').select('plan,updated_at,pro_id').eq('client_id', cid).maybeSingle(),
      sb.from('adapt_cfg').select('*').eq('client_id', cid).maybeSingle(),
      sb.from('macro_checks').select('*').eq('client_id', cid).order('week', { ascending: false }).limit(12)
    ]);
    const err = [inp, cfg, checks].map(r => r.error && r.error.message).find(Boolean);
    if (err) throw new Error(err);
    const days = ((inp.data || [])[0] || {}).days || {};
    // cliente: aggiungo i pesi del telefono non ancora sincronizzati
    if (!isPro() && window.HDAYS) window.HDAYS().forEach(d => { if (d.day >= from && d.weight) { const x = days[d.day] || [0, null]; if (x[1] == null) x[1] = d.weight; days[d.day] = x; } });
    return { days, plan: plan.data, cfg: cfg.data, checks: checks.data || [] };
  }
  const effPlan = P => { if (!P) return null; if (P.nweeks > 1 && Array.isArray(P.weeks) && window.PROG) { const k = PROG.weekIdx(P.start, P.nweeks), w = P.weeks[k]; if (w) return { kcal: w.kcal, p: w.p, c: w.c, f: w.f, _wk: k }; } return { kcal: +P.kcal, p: +P.p, c: +P.c, f: +P.f }; };

  // proposta della settimana: la crea chi apre per primo (cliente o coach), se non c'è già
  async function ensureWeek(cid, X) {
    const wk = monday();
    const have = X.checks.find(c => c.week === wk);
    if (have) return have;
    const cfg = X.cfg || CFG0; if (cfg.on_off === false) return null;
    const prevC = X.checks.find(c => c.week < wk && c.status !== 'dismissed');
    const r = compute(X.days, cfg, effPlan(X.plan && X.plan.plan), prevC && prevC.data && prevC.data.tdee);
    if (!r.ok) return { pending: r };
    const cur = effPlan(X.plan && X.plan.plan);
    const row = { client_id: cid, week: wk, kcal: r.kcal, p: r.p, c: r.c, f: r.f, prev_kcal: cur ? Math.round(cur.kcal) : null, data: r.data, status: 'proposed' };
    const { data, error } = await dc().sb.from('macro_checks').insert(row).select().single();
    if (error) { if (/duplicate|unique/i.test(error.message)) { const z = await dc().sb.from('macro_checks').select('*').eq('client_id', cid).eq('week', wk).maybeSingle(); return z.data; } throw new Error(error.message); }
    X.checks.unshift(data); return data;
  }

  // applica al piano alimentare
  function applyToPlan(P, ch) {
    P = JSON.parse(JSON.stringify(P || {}));
    if (!P.meals && !P.mode) P.mode = 'macros';
    if (P.nweeks > 1 && Array.isArray(P.weeks) && window.PROG) {
      const k = PROG.weekIdx(P.start, P.nweeks), w0 = P.weeks[k] || P.weeks[0], dk = ch.kcal - (+w0.kcal || ch.kcal), rf = (+w0.f || ch.f) ? ch.f / (+w0.f || ch.f) : 1;
      for (let i = k; i < P.weeks.length; i++) { const w = P.weeks[i]; w.kcal = Math.max(1200, Math.round((+w.kcal || 0) + dk)); w.p = ch.p; w.f = Math.round((+w.f || ch.f) * rf); w.c = Math.max(0, Math.round((w.kcal - w.p * 4 - w.f * 9) / 4)); w.man = true; }
    } else {
      const fa = (+P.kcal > 0) ? ch.kcal / +P.kcal : 1;
      (P.meals || []).forEach(m => {
        ['kcal', 'p', 'c', 'f'].forEach(q => { if (m[q] != null && isFinite(+m[q])) m[q] = Math.round(+m[q] * fa); });
        if (m.fk != null) m.fk = m.kcal;
        (Array.isArray(m.foods) ? m.foods : []).forEach(x => { if (x.g != null && isFinite(+x.g)) x.g = Math.round(+x.g * fa / 5) * 5 || Math.round(+x.g * fa); });
      });
      P.kcal = ch.kcal; P.p = ch.p; P.c = ch.c; P.f = ch.f;
    }
    P.adapt = { week: ch.week, at: new Date().toISOString() };
    return P;
  }
  async function decide(cid, ch, status, X) {
    const { sb, me } = dc();
    if (status === 'applied' && isPro()) {
      const base = X.plan && X.plan.plan;
      const P = applyToPlan(base || { mode: 'macros', note: 'Calorie e macro dai macro adattivi.' }, ch);
      const { error } = await sb.from('meal_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() }, { onConflict: 'client_id' });
      if (error) throw new Error(error.message);
      await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body: `Ho aggiornato il tuo piano con i macro adattivi di questa settimana: ${ch.kcal} kcal, proteine ${ch.p} g, carboidrati ${ch.c} g, grassi ${ch.f} g. Il calcolo parte dal tuo peso reale e dal diario: più pesate e giorni di diario segni, più è preciso.` }).then(() => {}, () => {});
      dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'meal' } }));
    }
    const { error } = await sb.from('macro_checks').update({ status, decided_by: me.id, decided_at: new Date().toISOString() }).eq('id', ch.id);
    if (error) throw new Error(error.message);
  }

  /* ---------- grafico peso ---------- */
  function chart(days, ch) {
    const ks = Object.keys(days).sort().slice(-28), pts = ks.filter(k => days[k][1]).map(k => [k, +days[k][1]]);
    if (pts.length < 2) return '';
    const t0 = new Date(ks[0]), span = Math.max(1, (new Date(ks[ks.length - 1]) - t0) / DAY);
    const ws = pts.map(p => p[1]), lo = Math.min(...ws) - 0.4, hi = Math.max(...ws) + 0.4;
    const X = k => 8 + (new Date(k) - t0) / DAY / span * 284, Y = w => 8 + (hi - w) / (hi - lo) * 104;
    const kc = ks.map(k => +days[k][0] || 0), mk = Math.max(...kc, 1);
    let line = '';
    if (ch && ch.data && ch.data.trend != null) { const e = ch.data.to, s = ch.data.from; const a = ch.data.trend - ch.data.slope7 / 7 * ((new Date(e) - new Date(s)) / DAY - 1); line = `<line x1="${X(s)}" y1="${Y(a)}" x2="${X(e)}" y2="${Y(ch.data.trend)}" stroke="var(--blk,#0b0d12)" stroke-width="2" stroke-dasharray="5 4"/>`; }
    return `<svg viewBox="0 0 300 150" class="adCh" aria-label="Peso e calorie degli ultimi 28 giorni">
      ${ks.map(k => +days[k][0] ? `<rect x="${X(k) - 3}" y="${148 - (+days[k][0]) / mk * 26}" width="6" height="${(+days[k][0]) / mk * 26}" fill="var(--ice)" />` : '').join('')}
      ${line}${pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.2" fill="var(--blu)"><title>${p[0]}: ${nf(p[1], 1)} kg</title></circle>`).join('')}
      <text x="4" y="12" font-size="9" fill="currentColor" opacity=".6">${nf(hi - 0.4, 1)} kg</text><text x="4" y="118" font-size="9" fill="currentColor" opacity=".6">${nf(lo + 0.4, 1)} kg</text></svg>
      <p class="note" style="margin:2px 0 0"><span class="dot" style="background:var(--blu)"></span> pesate · tratteggio: tendenza · barre chiare: calorie del diario</p>`;
  }

  /* ---------- pannello (cliente o coach) ---------- */
  async function panel(box, cid, opts = {}) {
    box.innerHTML = '<p class="note">Carico…</p>';
    let X; try { X = await loadOne(cid); } catch (e) { box.innerHTML = `<p class="note">I macro adattivi si attivano a breve (${esc(e.message || e)}).</p>`; return; }
    let ch = null; try { ch = await ensureWeek(cid, X); } catch (e) { ch = null; }
    const pro = isPro(), solo = !pro && !(dc().prof || {}).pro_id;
    const cfg = Object.assign({}, CFG0, X.cfg || {}), cur = effPlan(X.plan && X.plan.plan);
    const pend = ch && ch.pending;
    const row = ch && !pend ? ch : null;
    const canDecide = row && row.status === 'proposed' && (pro || solo);
    const old = X.checks.filter(c => c !== row && c.week !== (row && row.week)).slice(0, 8);
    const todayW = (X.days[iso(new Date())] || [])[1];
    box.innerHTML = `<div class="adG">
      <div class="adC"><h3>Settimana del ${new Date(monday() + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}</h3>
        ${cfg.on_off === false ? '<p class="note">Macro adattivi spenti per questo cliente.</p>'
          : pend ? `<p>Per la prima stima mancano: ${pend.need.map(esc).join(' e ')}.</p><p class="note">${pro ? 'Chiedi al cliente di pesarsi a digiuno almeno 4 volte a settimana e di segnare tutto nel diario.' : 'Pesati la mattina a digiuno (o collega la bilancia) e segna tutto quello che mangi nel Diario. La stima parte da sola.'}</p>`
          : row ? `<div class="adK"><div><small>Proposta</small><b>${nf(row.kcal)} kcal</b><span>P ${row.p} · C ${row.c} · G ${row.f}</span></div><div><small>Piano attuale</small><b>${cur ? nf(cur.kcal) + ' kcal' : '–'}</b><span>${cur ? `P ${nf(cur.p)} · C ${nf(cur.c)} · G ${nf(cur.f)}` : 'nessun piano'}</span></div><div><small>Dispendio stimato</small><b>${nf(row.data.tdee)} kcal</b><span>${sgn(row.data.slope7, 2)} kg/sett.</span></div></div>
            <p class="adR">${esc(row.data.reason || '')}</p>
            <p class="note">Stato: <b>${row.status === 'applied' ? 'applicata al piano' : row.status === 'dismissed' ? 'ignorata' : pro || solo ? 'da confermare' : 'in attesa del coach'}</b>${row.decided_at ? ' il ' + new Date(row.decided_at).toLocaleDateString('it-IT') : ''}</p>
            ${canDecide ? `<div class="adA"><button class="btn" data-a="apply">${pro ? 'Applica al piano' : 'Usa questi macro'}</button><button class="btn ghost" data-a="dismiss">Ignora questa settimana</button>${pro ? '<button class="btn ghost" data-a="recalc">Ricalcola</button>' : ''}</div>` : ''}` : '<p class="note">Nessuna proposta.</p>'}
        ${chart(X.days, row)}
      </div>
      <div class="adC"><h3>Impostazioni</h3>
        <div class="adF"><label>Obiettivo<select data-c="goal">${Object.entries(GOALS).map(([k, v]) => `<option value="${k}" ${cfg.goal === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Ritmo (% del peso a settimana)<input data-c="rate" inputmode="decimal" value="${nf(cfg.rate, 2)}"></label>
        <label>Proteine (g per kg)<input data-c="protein" inputmode="decimal" value="${nf(cfg.protein, 1)}"></label>
        <label>Grassi (% delle calorie)<input data-c="fat_pct" inputmode="numeric" value="${nf(cfg.fat_pct)}"></label>
        <label class="adS"><input type="checkbox" data-c="on_off" ${cfg.on_off !== false ? 'checked' : ''}> Proposta automatica ogni lunedì</label></div>
        <button class="btn ghost" data-a="cfg">Salva impostazioni</button>
        <p class="note">Ritmi tipici: dimagrimento 0,5-1% a settimana, massa 0,25-0,5%. Il cambio massimo è 200 kcal a settimana.</p>
        ${!pro ? `<h3 style="margin-top:14px">Pesata di oggi</h3><div class="adRow"><input data-a="kg" inputmode="decimal" placeholder="kg a digiuno" value="${todayW ? nf(todayW, 1) : ''}" aria-label="Peso di oggi"><button class="btn" data-a="wsave">Salva</button></div><p class="note">Serve solo se non hai una bilancia collegata.</p>` : ''}
      </div>
      ${old.length ? `<div class="adC adWide"><h3>Settimane precedenti</h3><table class="adT"><tr><th>Settimana</th><th>Dispendio</th><th>Tendenza</th><th>Proposta</th><th>Esito</th></tr>${old.map(c => `<tr><td>${new Date(c.week + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</td><td>${nf(c.data && c.data.tdee)}</td><td>${c.data ? sgn(c.data.slope7, 2) + ' kg' : ''}</td><td>${nf(c.kcal)} kcal</td><td>${c.status === 'applied' ? 'applicata' : c.status === 'dismissed' ? 'ignorata' : 'aperta'}</td></tr>`).join('')}</table></div>` : ''}
    </div>`;
    box.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a || a.tagName === 'INPUT') return; const k = a.dataset.a;
      try {
        if (k === 'apply' || k === 'dismiss') { a.disabled = true; await decide(cid, row, k === 'apply' ? 'applied' : 'dismissed', X); toast(k === 'apply' ? (pro ? 'Piano aggiornato e cliente avvisato' : 'Nuovi macro attivi') : 'Proposta ignorata'); return panel(box, cid, opts); }
        if (k === 'recalc') { const prevC = X.checks.find(c => c.week < row.week && c.status !== 'dismissed'); const r = compute(X.days, cfg, cur, prevC && prevC.data && prevC.data.tdee); if (!r.ok) return toast('Dati insufficienti: ' + r.need.join(', ')); const { error } = await dc().sb.from('macro_checks').update({ kcal: r.kcal, p: r.p, c: r.c, f: r.f, data: r.data }).eq('id', row.id); if (error) throw new Error(error.message); toast('Ricalcolata'); return panel(box, cid, opts); }
        if (k === 'cfg') {
          const v = q => box.querySelector(`[data-c="${q}"]`), n = q => parseFloat(String(v(q).value).replace(',', '.'));
          const C = { client_id: cid, goal: v('goal').value, rate: Math.min(1.5, Math.max(0, n('rate') || 0)), protein: Math.min(3.5, Math.max(1, n('protein') || 2)), fat_pct: Math.min(45, Math.max(15, n('fat_pct') || 27)), on_off: v('on_off').checked, updated_by: dc().me.id, updated_at: new Date().toISOString() };
          if (C.goal === 'maintain') C.rate = 0;
          const { error } = await dc().sb.from('adapt_cfg').upsert(C, { onConflict: 'client_id' }); if (error) throw new Error(error.message);
          if (row && row.status === 'proposed' && (pro || solo)) { const prevC = X.checks.find(c => c.week < row.week && c.status !== 'dismissed'); const r = compute(X.days, C, cur, prevC && prevC.data && prevC.data.tdee); if (r.ok) await dc().sb.from('macro_checks').update({ kcal: r.kcal, p: r.p, c: r.c, f: r.f, data: r.data }).eq('id', row.id); }
          toast('Impostazioni salvate'); return panel(box, cid, opts);
        }
        if (k === 'wsave') { const kg = parseFloat(String(box.querySelector('[data-a="kg"]').value).replace(',', '.')); if (!(kg >= 25 && kg <= 400)) return toast('Scrivi il peso in kg'); const { error } = await dc().sb.from('weigh_ins').upsert({ client_id: cid, day: iso(new Date()), kg }, { onConflict: 'client_id,day' }); if (error) throw new Error(error.message); toast('Pesata salvata'); return panel(box, cid, opts); }
      } catch (er) { a.disabled = false; toast('Errore: ' + (er.message || er)); }
    };
  }

  document.head.insertAdjacentHTML('beforeend', `<style>
.adG{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:14px;align-items:start}@media(max-width:900px){.adG{grid-template-columns:1fr}}
.adC{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:8px}.adC h3{margin:0;font-size:16px}.adWide{grid-column:1/-1}
.adK{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.adK>div{background:var(--ice);border-radius:12px;padding:10px;display:grid;gap:2px}.adK small{color:var(--mut);font-size:12px}.adK b{font-size:19px}.adK span{font-size:12.5px}
@media(max-width:520px){.adK{grid-template-columns:1fr 1fr}}
.adR{margin:0;line-height:1.45}.adA,.adRow{display:flex;gap:8px;flex-wrap:wrap}.adRow input{flex:1 1 120px}
.adF{display:grid;grid-template-columns:1fr 1fr;gap:8px}.adF label{display:grid;gap:4px;font-size:13px;font-weight:600;color:var(--mut)}.adF .adS{grid-column:1/-1;display:flex;align-items:center;gap:8px;color:inherit}
.adF :is(input:not([type=checkbox]),select),.adRow input{border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;font-size:16px;min-height:42px;width:100%;box-sizing:border-box;background:var(--bg);color:inherit}
.adCh{width:100%;height:auto;max-height:220px}.adT{width:100%;border-collapse:collapse;font-size:14px}.adT td,.adT th{padding:6px 4px;border-bottom:1px solid var(--line);text-align:left}
.adL{display:grid;gap:8px}.adI{border:1px solid var(--line);border-radius:14px;padding:12px;display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center}.adI .g{display:grid;gap:2px}.adI small{color:var(--mut)}.adI .adA{grid-column:1/-1}
.adI.new{border-color:var(--blu);background:var(--ice)}
</style>`);

  /* ---------- sezione coach: tutti i clienti ---------- */
  const main = document.querySelector('main');
  if (main) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-adattivi"><div id="adBox"><h1>Macro adattivi</h1><p class="sub">Entra come professionista.</p></div></section>');
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l5-5 4 3 8-9M15 6h5v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  [$('side'), $('tabs')].forEach(nav => { if (!nav || nav.querySelector('a[data-k="adattivi"]')) return; const a = document.createElement('a'); a.href = '#adattivi'; a.dataset.k = 'adattivi'; a.innerHTML = ICON + 'Macro adattivi'; a.hidden = true; const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a); });

  async function section() {
    const box = $('adBox'); const { sb, me } = dc(); if (!me) return;
    if (!isPro()) { box.innerHTML = '<h1>Macro adattivi</h1><p class="sub">Li trovi in Salute.</p>'; return; }
    box.innerHTML = '<h1>Macro adattivi</h1><p class="note">Carico…</p>';
    const from = iso(Date.now() - 35 * DAY), wk = monday();
    const [cl, inp, plans, cfgs, checks] = await Promise.all([
      sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'),
      sb.rpc('adapt_inputs', { p_from: from }),
      sb.from('meal_plans').select('client_id,plan').eq('pro_id', me.id),
      sb.from('adapt_cfg').select('*'),
      sb.from('macro_checks').select('*').gte('week', iso(Date.now() - 21 * DAY)).order('week', { ascending: false })
    ]);
    const err = [cl, inp, cfgs, checks].map(r => r.error && r.error.message).find(Boolean);
    if (err) { box.innerHTML = `<h1>Macro adattivi</h1><p class="sub">La sezione si attiva a breve (${esc(err)}).</p>`; return; }
    const IN = Object.fromEntries((inp.data || []).map(r => [r.client_id, r.days || {}]));
    const PL = Object.fromEntries((plans.data || []).map(r => [r.client_id, r]));
    const CF = Object.fromEntries((cfgs.data || []).map(r => [r.client_id, r]));
    const rows = [];
    for (const c of cl.data || []) {
      const X = { days: IN[c.id] || {}, plan: PL[c.id], cfg: CF[c.id], checks: (checks.data || []).filter(x => x.client_id === c.id) };
      let ch = null; try { ch = await ensureWeek(c.id, X); } catch (e) {}
      rows.push({ c, X, ch });
    }
    const st = r => !r.ch ? 3 : r.ch.pending ? 2 : r.ch.status === 'proposed' ? 0 : 1;
    rows.sort((a, b) => st(a) - st(b) || String(a.c.name).localeCompare(b.c.name));
    const nP = rows.filter(r => st(r) === 0).length;
    box.innerHTML = `<h1>Macro adattivi</h1><p class="sub">Ogni lunedì l'app stima il dispendio reale di ogni cliente dal peso e dal diario e propone le calorie della settimana. Tu confermi, il piano si aggiorna e il cliente riceve un messaggio.</p>
      <p><b>${nP}</b> ${nP === 1 ? 'proposta da confermare' : 'proposte da confermare'} · settimana del ${new Date(wk + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}</p>
      <div class="adL">${rows.map((r, i) => { const ch = r.ch, cur = effPlan(r.X.plan && r.X.plan.plan);
        const line = !ch ? (r.X.cfg && r.X.cfg.on_off === false ? 'Spenti' : 'Nessun dato') : ch.pending ? 'Mancano ' + ch.pending.need.join(' e ') : `${cur ? nf(cur.kcal) + ' → ' : ''}<b>${nf(ch.kcal)} kcal</b> · P ${ch.p} C ${ch.c} G ${ch.f} · dispendio ${nf(ch.data.tdee)} · ${sgn(ch.data.slope7, 2)} kg/sett.`;
        return `<div class="adI ${st(r) === 0 ? 'new' : ''}"><div class="g"><b>${esc(r.c.name || 'Cliente')}</b><small>${line}</small>${ch && !ch.pending ? `<small>${ch.status === 'applied' ? 'Applicata' : ch.status === 'dismissed' ? 'Ignorata' : 'Da confermare'}</small>` : ''}</div>
          <button class="btn ghost" data-o="${i}">Dettagli</button>
          ${ch && !ch.pending && ch.status === 'proposed' ? `<div class="adA"><button class="btn" data-ap="${i}">Applica</button><button class="btn ghost" data-di="${i}">Ignora</button></div>` : ''}</div>`; }).join('') || '<p class="note">Nessun cliente.</p>'}</div>`;
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const r = rows[+(b.dataset.o ?? b.dataset.ap ?? b.dataset.di)]; if (!r) return;
      if (b.dataset.o != null) { if (window.COACHAPP) window.COACHAPP.open(r.c.id, 'sa'); return; }
      b.disabled = true;
      try { await decide(r.c.id, r.ch, b.dataset.ap != null ? 'applied' : 'dismissed', r.X); toast(b.dataset.ap != null ? 'Piano di ' + (r.c.name || 'cliente') + ' aggiornato' : 'Ignorata'); section(); } catch (er) { b.disabled = false; toast('Errore: ' + (er.message || er)); }
    };
  }
  function show() {
    if (location.hash !== '#adattivi') return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-adattivi'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'adattivi'));
    section().catch(e => { $('adBox').innerHTML = `<h1>Macro adattivi</h1><p class="sub">Errore: ${esc(e.message || e)}</p>`; });
  }
  const onAuth = () => { document.querySelectorAll('a[data-k="adattivi"]').forEach(x => x.hidden = !isPro()); if (window.DC && window.COACHAPP && !onAuth.p) { onAuth.p = 1; try { window.COACHAPP.paint(); } catch (e) {} } show(); };
  addEventListener('hashchange', show); addEventListener('dc-auth', onAuth); if (window.DC) setTimeout(onAuth, 0); // l'accesso può finire prima che questo file sia caricato
  window.ADAPT = { compute, panel, applyToPlan, monday, loadOne };
})();
