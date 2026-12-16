/* Periodizzazione integrata della Mappa strategica (Davide, 2026-12-11).
   Sostituisce la sola «Periodizzazione dell'allenamento» (CYC.mapCard in #cyMap)
   con una timeline unica sincronizzata su tutti i domini:
   Allenamento (macrocicli/mesocicli/microcicli di cycles.js + progressioni prog.js),
   Alimentazione (piano a settimane + progressioni meal: reverse diet, ondulata
   giornaliera via giornate del piano), Integrazione (dosi a settimane),
   Stile di vita (dalla mappa). Entità esistenti collegate, nessuna parallela:
   - «Progressione integrata» = combo.js (kind 'combo' in progressions):
     applica insieme alimentazione + integrazione + allenamento settimana per settimana.
   - Periodizzazione allenamento = cycles.js (window.CYC: macro→meso→micro,
     workouts.cycle) + prog.js (window.PROG: progressioni e fasi mealPhase/exPhase/suppPhase).
   Navigazione cliccabile: fase strategica → sottofasi per dominio → dettaglio
   settimana per settimana → link al piano. Settimana selezionata/corrente
   sincronizzata con la navigazione settimane della mappa (MAPAPI.wk/goWeek).
   Nucleo puro in window.MAPPERIOD (testabile in Node); UI in #v-mappa,
   sola lettura lato cliente. Nessuna scrittura DB. */
(function () {
  'use strict';
  const S = v => String(v ?? '').trim();
  const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  const DOMS = [
    { k: 'all', n: 'Allenamento', ic: '🏋️', href: '#allenamento', c1: '#0b4fb0', c2: '#1572e8' },
    { k: 'ali', n: 'Alimentazione', ic: '🍽️', href: '#nutrizione', c1: '#1572e8', c2: '#5fb4ff' },
    { k: 'int', n: 'Integrazione', ic: '💊', href: '#integrazione', c1: '#1d2636', c2: '#56657e' },
    { k: 'vita', n: 'Stile di vita e approccio', ic: '🌿', href: '#mappa', c1: '#7cc3ff', c2: '#c4e4ff' }
  ];
  const DAY = 864e5, WKMS = 7 * DAY;
  const dNoon = s => { const d = s ? new Date(String(s).slice(0, 10) + 'T12:00:00') : null; return d && !isNaN(d) ? d : null; };
  const offOf = (start, base) => { const a = dNoon(start), b = dNoon(base); return a && b ? Math.round((a - b) / WKMS) : 0; };

  /* ---------- fasi per dominio dai dati reali dei piani ---------- */
  function mealWeekLabel(plan, k, prog) {
    if (prog && prog.mealPhase) { const l = prog.mealPhase(plan, k); if (l) return l; }
    const W = (plan && plan.weeks) || []; const w = W[Math.min(Math.max(k | 0, 0), Math.max(0, W.length - 1))];
    if (!w) return plan ? 'Mantenimento' : '';
    if (w.brk) return 'Pausa (diet break)';
    const b = W[0] || {}; if (+w.kcal > +b.kcal + 5) return 'Reverse diet / surplus'; if (+w.kcal < +b.kcal - 5) return 'Deficit'; return 'Mantenimento';
  }
  function exWeekLabel(wk, k, prog) {
    if (prog && prog.exPhase) { const l = prog.exPhase(wk, k); if (l) return l; }
    if (wk && wk.cycle && wk.cycle.meso) { const mc = (wk.cycle.micro || [])[Math.max(k | 0, 0)]; return mc && mc.deload ? 'Scarico' : wk.cycle.meso.name; }
    return 'Progressione';
  }
  function suppWeekLabel(plan, k, prog) {
    if (prog && prog.suppPhase) { const l = prog.suppPhase(plan, k); if (l) return l; }
    const items = (plan && plan.items) || [], n = Math.max(1, (plan && plan.nweeks) | 0 || 1), kk = Math.max(k | 0, 0);
    for (let j = kk; j < n; j++) {
      const ch = items.filter(i => i.weeks && i.weeks[j] && S(i.weeks[j].dose) !== S((i.weeks[j - 1] || i).dose));
      if (ch.length) return j === kk ? 'Cambio dose questa settimana' : `Cambio dose dalla settimana ${j + 1}`;
    }
    return 'Dosi di mantenimento';
  }

  /* dettaglio di una settimana per dominio (valori reali) */
  function mealWeekDetail(plan, k) {
    const W = (plan && plan.weeks) || []; const w = W[k] || null;
    const base = w || plan || {};
    const out = { kcal: num(base.kcal), p: num(base.p), c: num(base.c), f: num(base.f), brk: !!(w && w.brk), days: [] };
    // ondulata giornaliera: giornate del piano (Allenamento/Riposo...) con la stessa
    // variazione settimanale applicata (stessa regola di plans.js wkForDay)
    const D = (plan && plan.days) || [];
    if (D.length > 1) {
      const b0 = W[0] || D[0];
      out.days = D.map(d => {
        const dp = w ? (num(w.p) || 0) - (num(b0.p) || 0) : 0, dc = w ? (num(w.c) || 0) - (num(b0.c) || 0) : 0, df = w ? (num(w.f) || 0) - (num(b0.f) || 0) : 0;
        const p = Math.max(0, Math.round((num(d.p) || 0) + dp)), c = Math.max(0, Math.round((num(d.c) || 0) + dc)), f = Math.max(0, Math.round((num(d.f) || 0) + df));
        return { n: S(d.n) || 'Giornata', p, c, f, kcal: p * 4 + c * 4 + f * 9 };
      });
    }
    if (w && Array.isArray(w.pm) && w.pm.length) out.pm = w.pm.map(x => ({ n: S(x.n), d: num(x.d) || 0, foods: S(x.foods) }));
    return out;
  }
  function exWeekDetail(wk, k) {
    const items = (wk && wk.items) || [];
    let sets = 0, rpeMax = null, deload = false; const exs = [];
    items.forEach(it => {
      const w = (it.weeks && it.weeks[k]) || null; if (!w) return;
      sets += +w.sets || 0; if (+w.rpe > 0) rpeMax = Math.max(rpeMax || 0, +w.rpe); if (w.deload) deload = true;
      exs.push({ name: S(it.name || it.n || 'Esercizio'), sets: +w.sets || '', reps: S(w.reps), load: w.load === '' || w.load == null ? '' : +w.load, pct: w.pct === '' || w.pct == null ? '' : +w.pct, rpe: w.rpe === '' || w.rpe == null ? '' : +w.rpe, deload: !!w.deload, note: S(w.note) });
    });
    const mc = wk && wk.cycle && wk.cycle.micro ? wk.cycle.micro[k] : null;
    return { sets, rpeMax, deload: deload || !!(mc && mc.deload), exs, microNote: S(mc && mc.note), days: mc && mc.days ? mc.days.map(d => S(d.note || d)) : null };
  }
  function suppWeekDetail(plan, k) {
    return ((plan && plan.items) || []).map(i => {
      const w = (i.weeks && i.weeks[k]) || i;
      const prev = k > 0 ? ((i.weeks && i.weeks[k - 1]) || i) : null;
      return { name: S(i.name || 'Integratore'), dose: S(w.dose), timing: S(w.timing || i.timing), changed: !!(prev && S(prev.dose) !== S(w.dose)) };
    });
  }

  /* segmenti (sottofasi): settimane consecutive con la stessa etichetta di fase */
  function segments(labels) {
    const out = [];
    (labels || []).forEach((l, k) => {
      const last = out[out.length - 1];
      if (last && last.name === l && last.w1 === k) last.w1 = k + 1;
      else out.push({ name: l || '—', w0: k, w1: k + 1 });
    });
    return out;
  }

  /* ---------- timeline integrata ---------- */
  /* input: { map, plans:[{kind,name,start,n,plan|wk,href}], prog, today }
     output: { base, total, curWk, phases:[{n,name,w0,w1}], domains:{all|ali|int|vita:
       { subs:[{name,w0,w1,planName,href, weeks:[{w,label,detail}]}], empty } } } */
  function buildTimeline(input) {
    input = input || {};
    const map = input.map || null, plans = input.plans || [], prog = input.prog || null;
    const today = input.today ? new Date(input.today) : new Date(); today.setHours(12, 0, 0, 0);
    const starts = plans.map(p => p.start).filter(Boolean).sort();
    const base = (map && map.start) || starts[0] || today.toISOString().slice(0, 10);
    const baseD = dNoon(base);
    const curWk = baseD ? Math.floor((today - baseD) / WKMS) : 0;
    let total = map ? Math.max(1, +map.weeks || 1) : 1;
    plans.forEach(p => { total = Math.max(total, offOf(p.start, base) + Math.max(1, +p.n || 1)); });
    const phases = map && Array.isArray(map.phases) && map.phases.length
      ? map.phases.map(p => ({ n: p.n, name: S(p.name), w0: +p.w0 || 0, w1: +p.w1 || 0 }))
      : [{ n: 1, name: 'Percorso', w0: 0, w1: total }];
    const domains = {};
    DOMS.forEach(d => { domains[d.k] = { subs: [], empty: true }; });

    plans.forEach(p => {
      const off = offOf(p.start, base), n = Math.max(1, +p.n || 1);
      const labels = [], weeks = [];
      for (let k = 0; k < n; k++) {
        let label = '', detail = null;
        if (p.kind === 'ali') { label = mealWeekLabel(p.plan, k, prog); detail = mealWeekDetail(p.plan, k); }
        else if (p.kind === 'int') { label = suppWeekLabel(p.plan, k, prog); detail = suppWeekDetail(p.plan, k); }
        else if (p.kind === 'all') { label = exWeekLabel(p.wk, k, prog); detail = exWeekDetail(p.wk, k); }
        labels.push(label); weeks.push({ w: off + k, k, label, detail });
      }
      segments(labels).forEach(sg => {
        domains[p.kind].subs.push({
          name: sg.name, w0: off + sg.w0, w1: off + sg.w1, planName: S(p.name), href: p.href || '',
          weeks: weeks.slice(sg.w0, sg.w1)
        });
      });
      domains[p.kind].empty = false;
    });

    // Stile di vita: dalla mappa (etichette e testi per fase), nessuna entità parallela
    if (map && Array.isArray(map.phases)) {
      map.phases.forEach(p => {
        domains.vita.subs.push({
          name: S(p.lab && p.lab.vita) || 'Abitudini', w0: +p.w0 || 0, w1: +p.w1 || 0,
          planName: 'Mappa strategica', href: '#mappa',
          weeks: Array.from({ length: Math.max(0, (+p.w1 || 0) - (+p.w0 || 0)) }, (_, j) => ({
            w: (+p.w0 || 0) + j, k: j, label: S(p.lab && p.lab.vita) || 'Abitudini',
            detail: { ob: S(p.fr && p.fr.vita && p.fr.vita.ob), st: S(p.fr && p.fr.vita && p.fr.vita.st) }
          }))
        });
      });
      if (domains.vita.subs.length) domains.vita.empty = false;
    }
    Object.values(domains).forEach(d => d.subs.sort((a, b) => a.w0 - b.w0));
    return { base, total, curWk, phases, domains };
  }

  /* sottofase attiva di un dominio in una settimana (o null con stato) */
  function subAt(tl, dom, w) {
    const d = tl.domains[dom]; if (!d || d.empty) return { state: 'empty' };
    const s = d.subs.find(x => w >= x.w0 && w < x.w1);
    if (s) return { state: 'in', sub: s, week: s.weeks.find(x => x.w === w) || null };
    const next = d.subs.find(x => x.w0 > w);
    return next ? { state: 'before', sub: next } : { state: 'after', sub: d.subs[d.subs.length - 1] };
  }
  function phaseAt(tl, w) {
    const i = tl.phases.findIndex(p => w >= p.w0 && w < p.w1);
    return i < 0 ? Math.max(0, tl.phases.length - 1) : i;
  }
  /* coerenza domini in una settimana: reverse diet ↔ ondulata ↔ allenamento */
  function weekSync(tl, w) {
    const out = { w, phase: tl.phases[phaseAt(tl, w)], doms: {} };
    DOMS.forEach(d => { out.doms[d.k] = subAt(tl, d.k, w); });
    const ali = out.doms.ali, all = out.doms.all;
    out.links = [];
    if (ali.state === 'in' && all.state === 'in') {
      const days = ali.week && ali.week.detail ? ali.week.detail.days || [] : [];
      const ond = days.length > 1;
      out.links.push({ k: 'ali-all', txt: ond
        ? `Ondulata giornaliera attiva: ${days.map(x => x.n + ' ' + x.kcal + ' kcal').join(' · ')} in linea con «${all.sub.name}»`
        : `Alimentazione «${ali.sub.name}» allineata ad allenamento «${all.sub.name}»` });
    }
    return out;
  }

  /* ---------- generazione AI: periodizzazione integrata vincolata ---------- */
  function periodPrompt(phases) {
    const st = (phases || []).map((p, i) => `${i + 1}. "${S(p.name)}" — ${Math.round(+p.weeks)} settimane`).join('\n');
    return `PERIODIZZAZIONE INTEGRATA (obbligatoria): per ogni fase indica la sottofase di ciascun dominio, coerente tra domini (es. intensificazione allenamento con reverse diet sui carboidrati e ondulata giornaliera allenamento/riposo; integrazione con dosi a fasi). Struttura fasi vincolante:\n${st}\nNel JSON aggiungi "period": [{"phase":1,"all":{"sub":"sottofase allenamento","detail":"carico/volume/RPE"},"ali":{"sub":"sottofase alimentazione","kcal":numero,"days":[{"n":"Allenamento","kcal":numero},{"n":"Riposo","kcal":numero}]},"int":{"sub":"sottofase integrazione","items":[{"name":"…","dose":"…"}]},"vita":{"sub":"…"}}] con lo stesso numero di elementi delle fasi, nello stesso ordine.`;
  }
  function validatePeriod(period, phases) {
    const errs = [];
    if (!Array.isArray(period)) return { ok: false, errs: ['Periodizzazione integrata mancante nella risposta AI.'] };
    if (period.length !== (phases || []).length) errs.push(`Periodizzazione: l'AI ha proposto ${period.length} fasi, la struttura ne prevede ${(phases || []).length}.`);
    const n = Math.min(period.length, (phases || []).length);
    for (let i = 0; i < n; i++) {
      const p = period[i] || {};
      ['all', 'ali', 'int', 'vita'].forEach(d => {
        if (!p[d] || !S(p[d].sub)) errs.push(`Fase ${i + 1} (${phases[i].name}): manca la sottofase ${d === 'all' ? 'allenamento' : d === 'ali' ? 'alimentazione' : d === 'int' ? 'integrazione' : 'stile di vita'}.`);
      });
      if (p.ali && p.ali.kcal != null && !(+p.ali.kcal > 0)) errs.push(`Fase ${i + 1} (${phases[i].name}): kcal alimentazione non valide.`);
      if (p.ali && Array.isArray(p.ali.days) && p.ali.days.some(x => !(+x.kcal > 0))) errs.push(`Fase ${i + 1} (${phases[i].name}): ondulata giornaliera con kcal non valide.`);
    }
    return { ok: !errs.length, errs };
  }
  /* applica la periodizzazione AI validata alla mappa: etichette domini + dettaglio, struttura intatta */
  function applyPeriod(map, period) {
    const m = JSON.parse(JSON.stringify(map || {}));
    (m.phases || []).forEach((P, i) => {
      const p = (period || [])[i]; if (!p) return;
      P.period = {};
      ['all', 'ali', 'int', 'vita'].forEach(d => {
        if (!p[d]) return;
        P.period[d] = p[d];
        if (S(p[d].sub)) { P.lab = P.lab || {}; P.lab[d] = S(p[d].sub).slice(0, 80); }
      });
    });
    return m;
  }

  const MAPPERIOD = { DOMS, buildTimeline, subAt, phaseAt, weekSync, segments, mealWeekLabel, exWeekLabel, suppWeekLabel, mealWeekDetail, exWeekDetail, suppWeekDetail, periodPrompt, validatePeriod, applyPeriod, offOf };
  if (typeof window !== 'undefined') window.MAPPERIOD = MAPPERIOD;
  if (typeof module !== 'undefined' && module.exports) module.exports = MAPPERIOD;

  /* ================= UI ================= */
  if (typeof document === 'undefined') return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dc = () => window.DC || {};
  const nf = v => v == null ? '—' : Number(v).toLocaleString('it-IT');
  let sel = null; // {ph, dom, sub, w}
  let TL = null, plansCache = null, plansAt = 0;

  const st = document.createElement('style');
  st.textContent = `.mpPh{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.mpPh button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:14px;padding:8px 10px;cursor:pointer;text-align:left;font:inherit}.mpPh button.on{border-color:var(--blu);background:var(--ice)}.mpPh b{display:block;font-size:13.5px}.mpPh small{color:var(--mut);font-size:11.5px}
.mpLane{margin:10px 0}.mpLane h4{margin:0 0 4px;font-size:14px}.mpBar{display:flex;gap:3px}.mpSeg{border:0;border-radius:10px;padding:7px 8px;color:#fff;cursor:pointer;font:inherit;text-align:left;min-width:0;position:relative}.mpSeg b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mpSeg small{display:block;font-size:10.5px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mpSeg.cur{outline:2px solid #0b0d12}.mpSeg.sel{box-shadow:0 0 0 2px var(--blu) inset}.mpSeg i{position:absolute;left:6px;right:6px;bottom:4px;height:4px;border-radius:3px;background:rgba(255,255,255,.85)}
.mpDet{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:10px 0;background:var(--bg)}.mpDet table{width:100%;border-collapse:collapse;font-size:13px}.mpDet th,.mpDet td{text-align:left;padding:4px 6px;border-bottom:1px solid var(--line)}.mpDet tr.now td{background:var(--ice);font-weight:700}.mpDet tr.selw td{outline:1px solid var(--blu)}
.mpSync{background:var(--ice);border-radius:12px;padding:8px 10px;margin:8px 0;font-size:13px}.mpEmpty{border:1px dashed var(--line);border-radius:12px;padding:8px 10px;color:var(--mut);font-size:13px}`;
  document.head.appendChild(st);

  async function loadPlans(who) {
    const D = dc(); if (!D.sb || !who) return [];
    if (plansCache && plansCache.who === who && Date.now() - plansAt < 60000) return plansCache.L;
    plansAt = Date.now();
    try {
      const [m, s, w] = await Promise.all([
        D.sb.from('meal_plans').select('plan').eq('client_id', who).maybeSingle(),
        D.sb.from('supp_plans').select('plan').eq('client_id', who).maybeSingle(),
        D.sb.from('workouts').select('id,name,start_date,weeks,items,archived,cycle,pos,created_at').eq('client_id', who).order('pos').order('created_at')
      ]);
      const L = [];
      if (m.data && m.data.plan && !m.data.plan.off) L.push({ kind: 'ali', name: m.data.plan.name || 'Piano alimentare', start: m.data.plan.start, n: Math.max(1, +m.data.plan.nweeks || 1), plan: m.data.plan, href: '#nutrizione' });
      if (s.data && s.data.plan && !s.data.plan.off) L.push({ kind: 'int', name: s.data.plan.name || 'Protocollo di integrazione', start: s.data.plan.start, n: Math.max(1, +s.data.plan.nweeks || 1), plan: s.data.plan, href: '#integrazione' });
      (w.data || []).filter(x => !x.archived || (x.cycle && x.cycle.st === 'arch')).forEach(x => L.push({ kind: 'all', name: x.name || 'Scheda', start: x.start_date, n: Math.max(1, +x.weeks || 1), wk: x, href: '#allenamento', arch: !!x.archived })); // archiviati all'invio di un nuovo programma (planmsg.js): restano nella mappa
      plansCache = { who, L }; return L;
    } catch (e) { return plansCache ? plansCache.L : []; }
  }

  const dOf = w => { const b = dNoon(TL.base); return b ? new Date(+b + w * WKMS).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : ''; };
  const selWeek = () => {
    const mw = window.MAPAPI && MAPAPI.wk ? MAPAPI.wk() : null;
    return mw != null ? Math.max(0, Math.min(TL.total - 1, mw)) : Math.max(0, Math.min(TL.total - 1, TL.curWk));
  };

  function detailHtml(dom, sub, wSel) {
    if (!sub) return '';
    const rows = sub.weeks.map(x => {
      const d = x.detail || {}; let main = '';
      if (dom === 'ali') {
        main = `${nf(d.kcal)} kcal · P ${nf(d.p)} · C ${nf(d.c)} · G ${nf(d.f)}${d.brk ? ' · pausa' : ''}`;
        if (d.days && d.days.length > 1) main += `<br><small>Ondulata giornaliera: ${d.days.map(y => `${esc(y.n)} ${nf(y.kcal)} kcal (C ${nf(y.c)} g)`).join(' · ')}</small>`;
        if (d.pm && d.pm.length) main += `<br><small>${d.pm.map(y => `${esc(y.n)} ${y.d > 0 ? '+' : ''}${y.d} kcal${y.foods ? ' (' + esc(y.foods) + ')' : ''}`).join(' · ')}</small>`;
      } else if (dom === 'all') {
        main = `${d.sets ? d.sets + ' serie totali' : ''}${d.rpeMax ? ' · RPE max ' + d.rpeMax : ''}${d.deload ? ' · scarico' : ''}${d.microNote ? ' · ' + esc(d.microNote) : ''}`;
        if (d.days && d.days.length) main += `<br><small>Giorni: ${d.days.map(esc).join(' · ')}</small>`;
        if (d.exs && d.exs.length) main += `<br><small>${d.exs.slice(0, 6).map(e => `${esc(e.name)} ${e.sets}×${esc(e.reps)}${e.pct !== '' ? ' @' + e.pct + '%' : e.load !== '' ? ' ' + e.load + ' kg' : ''}${e.rpe !== '' ? ' RPE ' + e.rpe : ''}`).join(' · ')}${d.exs.length > 6 ? ' …' : ''}</small>`;
      } else if (dom === 'int') {
        main = (Array.isArray(d) ? d : []).map(i => `${esc(i.name)}: <b>${esc(i.dose || '—')}</b>${i.timing ? ' (' + esc(i.timing) + ')' : ''}${i.changed ? ' · <b>cambio dose</b>' : ''}`).join('<br>') || 'Nessun integratore.';
      } else {
        main = `${esc(d.ob || '')}${d.st ? '<br><small>' + esc(d.st) + '</small>' : ''}`;
      }
      return `<tr class="${x.w === TL.curWk ? 'now' : ''}${x.w === wSel && x.w !== TL.curWk ? ' selw' : ''}"><td>Sett. ${x.w + 1}<br><small>${dOf(x.w)}</small></td><td>${esc(x.label)}</td><td>${main}</td></tr>`;
    }).join('');
    return `<div class="mpDet"><b>${esc(sub.name)}</b> · ${esc(sub.planName)} · settimane ${sub.w0 + 1}–${sub.w1} (${dOf(sub.w0)} → ${dOf(sub.w1)})
      <table><tr><th>Settimana</th><th>Sottofase</th><th>Dettaglio</th></tr>${rows}</table>
      ${sub.href ? `<p style="margin:8px 0 0"><a class="btn ghost" href="${sub.href}">Apri il piano collegato</a></p>` : ''}</div>`;
  }

  function render() {
    const sec = $('v-mappa'); if (!sec || !TL) return;
    let box = $('mpBox');
    if (!box) {
      box = document.createElement('div'); box.id = 'mpBox'; box.className = 'c cyMap';
      const cy = $('cyMap'); const out = $('mOut');
      if (cy) cy.replaceWith(box); else if (out) out.after(box); else sec.appendChild(box);
    }
    const D = dc(), pro = D.prof && D.prof.role === 'pro';
    const wSel = selWeek();
    const phI = sel && sel.ph != null ? sel.ph : phaseAt(TL, wSel);
    const P = TL.phases[phI];
    const sync = weekSync(TL, wSel);
    const lanes = DOMS.map(d => {
      const dd = TL.domains[d.k];
      if (dd.empty) return `<div class="mpLane"><h4>${d.ic} ${d.n}</h4><div class="mpEmpty">Nessun piano assegnato in questo dominio: la periodizzazione qui segue la previsione della mappa${pro ? ' — assegna un piano per vedere le sottofasi reali' : ''}.</div></div>`;
      const segs = dd.subs.map((s, i) => {
        const cur = TL.curWk >= s.w0 && TL.curWk < s.w1;
        const isSel = sel && sel.dom === d.k && sel.sub === i;
        const prg = cur ? Math.round((TL.curWk - s.w0 + 1) / Math.max(1, s.w1 - s.w0) * 100) : 0;
        return `<button type="button" class="mpSeg${cur ? ' cur' : ''}${isSel ? ' sel' : ''}" data-mp="${d.k}:${i}" style="flex:${Math.max(1, s.w1 - s.w0)};background:linear-gradient(135deg,${d.c1},${d.c2})" title="${d.n}: ${esc(s.name)} (settimane ${s.w0 + 1}–${s.w1})"><b>${esc(s.name)}</b><small>${esc(s.planName)} · sett. ${s.w0 + 1}–${s.w1}${cur ? ' · in corso' : ''}</small>${cur ? `<i style="width:${prg}%"></i>` : ''}</button>`;
      }).join('');
      const at = sync.doms[d.k];
      const atTxt = at.state === 'in' ? `Settimana ${wSel + 1}: <b>${esc(at.sub.name)}</b>${wSel === TL.curWk ? ' (settimana in corso)' : ''}` : at.state === 'before' ? `Settimana ${wSel + 1}: prima dell'inizio — «${esc(at.sub.name)}» dalla settimana ${at.sub.w0 + 1}` : at.state === 'after' ? `Settimana ${wSel + 1}: oltre l'ultima sottofase («${esc(at.sub.name)}»)` : '';
      return `<div class="mpLane"><h4>${d.ic} ${d.n}</h4><div class="mpBar">${segs}</div><p class="note" style="margin:4px 0 0">${atTxt}</p></div>`;
    }).join('');
    const det = sel && sel.dom && TL.domains[sel.dom].subs[sel.sub] ? detailHtml(sel.dom, TL.domains[sel.dom].subs[sel.sub], wSel) : '';
    box.innerHTML = `<h2 style="margin:0 0 4px">Periodizzazione integrata</h2>
      <p class="note" style="margin:0">Allenamento, alimentazione, integrazione e stile di vita sincronizzati settimana per settimana (progressioni integrate e macrocicli esistenti). Tocca una fase, poi una sottofase per il dettaglio. Il contorno nero è la settimana in corso.</p>
      <div class="mpPh">${TL.phases.map((p, i) => `<button type="button" data-mpph="${i}" class="${i === phI ? 'on' : ''}"><b>Fase ${p.n}: ${esc(p.name)}</b><small>${dOf(p.w0)} → ${dOf(p.w1)} · ${p.w1 - p.w0} sett.${TL.curWk >= p.w0 && TL.curWk < p.w1 ? ' · in corso' : ''}</small></button>`).join('')}</div>
      ${sync.links.length ? `<div class="mpSync">${sync.links.map(l => esc(l.txt)).join('<br>')}</div>` : ''}
      ${lanes}${det}
      <div class="cyAct"><a class="btn ghost" href="#allenamento">Allenamento</a><a class="btn ghost" href="#nutrizione">Alimentazione</a><a class="btn ghost" href="#integrazione">Integrazione</a>${pro ? '<button type="button" class="btn" id="mpImp">Importa un macrociclo</button>' : ''}</div>`;
    const b = $('mpImp'); if (b) b.onclick = () => { if (window.CYC && CYC.pickStruct) CYC.pickStruct({ client: pro ? (window.MAPWHO ? MAPWHO() : null) : dc().me.id, done: () => { plansCache = null; refresh(true); } }); };
  }

  async function refresh(force) {
    const sec = $('v-mappa'); if (!sec) return;
    const D = dc(); if (!D.me || !D.prof) return;
    const pro = D.prof.role === 'pro';
    const who = pro ? (window.MAPWHO ? MAPWHO() : null) : D.me.id;
    const map = window.MAPAPI && MAPAPI.get ? MAPAPI.get() : null;
    if (!who && !map) { const b = $('mpBox'); if (b) b.hidden = true; return; }
    const plans = who ? await loadPlans(who) : [];
    TL = buildTimeline({ map, plans, prog: window.PROG || null });
    render();
  }
  let t = 0;
  const kick = () => { clearTimeout(t); t = setTimeout(() => refresh(false), 260); };
  addEventListener('dc-mapdraw', kick);
  addEventListener('dc-plan', () => { plansCache = null; if (location.hash === '#mappa') kick(); });
  addEventListener('hashchange', () => { if (location.hash === '#mappa') kick(); });
  document.addEventListener('click', e => {
    const ph = e.target.closest('[data-mpph]');
    if (ph && TL) { const i = +ph.dataset.mpph; sel = { ph: i, dom: null, sub: null }; const P = TL.phases[i]; if (window.MAPAPI && MAPAPI.goWeek) MAPAPI.goWeek(P.w0); else render(); return; }
    const sg = e.target.closest('[data-mp]');
    if (sg && TL) { const [dom, i] = sg.dataset.mp.split(':'); const s = TL.domains[dom].subs[+i]; sel = { ph: phaseAt(TL, s.w0), dom, sub: +i }; if (window.MAPAPI && MAPAPI.goWeek) MAPAPI.goWeek(Math.max(s.w0, Math.min(s.w1 - 1, selWeek()))); render(); }
  });
  kick();
})();
