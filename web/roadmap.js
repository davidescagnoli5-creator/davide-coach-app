/* Roadmap completa cliente (Davide 23/12/2026).
   Stratificazione unica coach/cliente: fasi numerate dalla prima in assoluto,
   programmazioni numerate per categoria dalla prima, date previste nei titoli.
   Coach: dettaglio piani e stato bozza/programmato/inviato/attivo.
   Cliente: solo roadmap + specifiche, mai dettaglio piani futuri.
   Generazione: job deterministici/idempotenti per fase+categoria, validazione
   conteggi prima di dichiarare completo. Nessuna cancellazione automatica. */
(function (root) {
  'use strict';
  const KINDS = [
    { kind: 'wk', label: 'Allenamento', icon: '🏋️' },
    { kind: 'meal', label: 'Alimentazione', icon: '🥗' },
    { kind: 'supp', label: 'Integrazione', icon: '💊' },
  ];
  const KIND = Object.fromEntries(KINDS.map(k => [k.kind, k]));
  const STATUSES = ['bozza', 'programmato', 'inviato', 'attivo', 'concluso', 'mancante', 'incompleto', 'duplicato'];
  // Ordine visioni mappa (Davide 23/12): 1) 3D (prima visione, cliente e professionista)
  // 2) Timeline 3) Plancia dall'alto. Chiave nuova: la vecchia scelta non ruba la prima visione.
  const VIEW_ORDER = [
    { k: '3d', label: '⛰ Percorso 3D' },
    { k: 'tl', label: '▤ Timeline' },
    { k: 'bd', label: '🗺 Plancia' },
  ];
  const DEFAULT_VIEW = '3d', VIEW_KEY = 'mapView2';
  const resolveView = stored => VIEW_ORDER.some(v => v.k === stored) ? stored : DEFAULT_VIEW;
  const PLAN_HREF = { wk: '#allenamento', meal: '#nutrizione', supp: '#integrazione' };
  const iso = d => {
    if (!d) return null;
    const s = String(d).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) ? s : null;
  };
  const fmtDate = d => {
    const s = iso(d); if (!s) return 'data da definire';
    return new Date(s + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'fase';
  // Chiave idempotenza stabile: stesso cliente+fase+categoria = stesso job, mai clone.
  const idemKey = (clientId, phase, kind) =>
    ['roadmap', clientId || 'cliente', phase && (phase.id || slug(phase.name)), iso(phase && phase.start) || 'nodata', kind].join(':');

  function normalizePhases(phases) {
    return (Array.isArray(phases) ? phases : [])
      .map((p, i) => ({
        id: p.id || slug(p.name || ('fase-' + (i + 1))),
        name: String(p.name || p.title || ('Fase ' + (i + 1))).trim(),
        start: iso(p.start || p.from || p.date), end: iso(p.end || p.to),
        specs: p.specs || p.specifiche || p.md || p.description || '',
        expected: p.expected || {}, raw: p,
      }))
      .sort((a, b) => String(a.start || '9999').localeCompare(String(b.start || '9999')) || a.name.localeCompare(b.name))
      .map((p, i) => ({ ...p, n: i + 1 }));
  }

  function planStatus(plan, schedule, today) {
    if (!plan) return 'mancante';
    if (plan.duplicate) return 'duplicato';
    if (plan.incomplete) return 'incompleto';
    if (schedule && ['scheduled', 'sending', 'failed'].includes(schedule.status)) return 'programmato';
    const t = iso(today) || new Date().toISOString().slice(0, 10);
    if (plan.active || plan.sentAt || plan.sent_at) {
      if (plan.end && iso(plan.end) < t) return 'concluso';
      if (plan.start && iso(plan.start) > t) return 'inviato';
      return 'attivo';
    }
    return 'bozza';
  }

  // plans: [{kind, phaseId|phaseName|start, title, status?, active, sentAt, start,end,
  //          sessions, breakfasts, variants, detail, schedule}]
  function stratify(input) {
    const { clientId, phases, plans = [], schedules = [], today } = input || {};
    const ph = normalizePhases(phases);
    const counters = { wk: 0, meal: 0, supp: 0 };
    const used = new Set();
    const rows = ph.map(phase => {
      const items = KINDS.map(({ kind, label, icon }) => {
        counters[kind] += 1;
        const n = counters[kind];
        const matches = plans.filter(p => p && p.kind === kind &&
          (p.phaseId === phase.id || p.phaseName === phase.name ||
           (iso(p.start) && iso(p.start) === phase.start) ||
           // piano assegnato dentro la finestra della fase (date reali != data fase)
           (iso(p.start) && phase.start && iso(p.start) >= phase.start && (!phase.end || iso(p.start) < phase.end)) ||
           (p.idem && p.idem === idemKey(clientId, phase, kind))));
        matches.forEach(m => used.add(m));
        const plan = matches[0] || null;
        const schedule = schedules.find(s => s && ['scheduled', 'sending', 'failed'].includes(s.status || 'scheduled') && (
          (plan && (s.draft_id === plan.id || s.planId === plan.id ||
            (Array.isArray(s.workout_ids) && Array.isArray(plan.workoutIds) &&
             s.workout_ids.map(Number).sort().join() === plan.workoutIds.map(Number).sort().join()))) ||
          // assegnazione automatica programmata senza piano ancora visibile al cliente
          ((s.kind === kind || s.plan_kind === kind) &&
            (s.phaseId === phase.id || s.phase_id === phase.id || s.phaseName === phase.name ||
             (iso(s.send_at || s.sendAt || s.start) && phase.start &&
              iso(s.send_at || s.sendAt || s.start) >= phase.start &&
              (!phase.end || iso(s.send_at || s.sendAt || s.start) < phase.end)))))) || null;
        const status = matches.length > 1 ? 'duplicato' : (!plan && schedule ? 'programmato' : planStatus(plan, schedule, today));
        return {
          kind, label, icon, n, phaseN: phase.n,
          title: `${label} n.${n} · Fase n.${phase.n} ${phase.name} · ${fmtDate(phase.start)}${phase.end ? ' – ' + fmtDate(phase.end) : ''}`,
          start: phase.start, end: phase.end, status,
          sendAt: schedule ? schedule.send_at || schedule.sendAt : phase.start,
          duplicates: Math.max(0, matches.length - 1),
          plan, schedule,
          counts: plan ? { sessions: plan.sessions ?? null, breakfasts: plan.breakfasts ?? null, variants: plan.variants ?? null } : null,
        };
      });
      return { ...phase, title: `Fase n.${phase.n} · ${phase.name} · ${fmtDate(phase.start)}${phase.end ? ' – ' + fmtDate(phase.end) : ''}`, items };
    });
    const orphanPlans = plans.filter(p => p && !used.has(p));
    const totals = {};
    for (const { kind } of KINDS) {
      const items = rows.flatMap(r => r.items.filter(i => i.kind === kind));
      totals[kind] = {
        previste: items.length,
        presenti: items.filter(i => i.plan).length,
        mancanti: items.filter(i => i.status === 'mancante').length,
        incompleti: items.filter(i => i.status === 'incompleto').length,
        duplicati: items.reduce((a, i) => a + i.duplicates, 0),
        bozze: items.filter(i => i.status === 'bozza').length,
        programmati: items.filter(i => i.status === 'programmato').length,
        attivi: items.filter(i => i.status === 'attivo').length,
      };
    }
    return { clientId, phases: rows, totals, orphanPlans,
      complete: rows.length > 0 && Object.values(totals).every(t => !t.mancanti && !t.incompleti && !t.duplicati) };
  }

  // Tasto piano dentro la mappa: cambia stato da solo.
  // assegnato (attivo/inviato/concluso) = cliccabile; programmato = data assegnazione
  // automatica, non ancora apribile; bozza/mancante = cliente vede solo "non ancora
  // assegnato" (mai che esiste una bozza). Coach vede lo stato vero.
  function planButton(item, coach) {
    const st = item && item.status, when = item && (item.sendAt || item.start);
    if (['attivo', 'inviato', 'concluso'].includes(st))
      return { state: 'assegnato', clickable: true, href: PLAN_HREF[item.kind] || '#mappa',
        label: (st === 'concluso' ? 'Apri piano concluso' : 'Apri piano') + ' · ' + item.label + ' n.' + item.n };
    if (st === 'programmato')
      return { state: 'programmato', clickable: false, href: null,
        label: 'Assegnazione programmata il ' + fmtDate(when) + ' · ' + item.label + ' n.' + item.n };
    if (coach)
      return { state: st || 'mancante', clickable: false, href: null,
        label: ({ bozza: 'Bozza da inviare', mancante: 'Piano mancante', incompleto: 'Bozza incompleta', duplicato: 'Duplicati da decidere' }[st] || 'Non assegnato') + ' · ' + item.label + ' n.' + item.n };
    return { state: 'previsto', clickable: false, href: null,
      label: 'Non ancora assegnato · ' + item.label + ' n.' + item.n };
  }

  // Adattatore mappa esistente (MAPAPI: start, weeks, phases[{n,name,w0,w1,lab,fr,kcal,pr}], ed)
  // -> fasi roadmap datate. Whitelist specifiche cliente: etichette fronti, kcal/proteine,
  // obiettivi/struttura/consigli/previsione della mappa. Mai dettaglio piano.
  const FR_LAB = { all: 'Allenamento', ali: 'Alimentazione', int: 'Integrazione', vita: 'Stile di vita' };
  const SEC_LAB = { ob: 'Obiettivi', st: 'Struttura', co: 'Consigli pratici', pr: 'Previsione strategica' };
  function fromMap(M) {
    if (!M || !M.start || !Array.isArray(M.phases)) return [];
    const d0 = new Date(M.start + 'T12:00:00');
    const dOf = w => new Date(+d0 + w * 7 * 864e5).toISOString().slice(0, 10);
    return M.phases.map((P, i) => {
      const lines = [];
      if (P.kcal) lines.push(Math.round(P.kcal) + ' kcal' + (P.pr ? ' · Proteine ' + P.pr + ' g' : ''));
      for (const f of Object.keys(FR_LAB)) {
        if (P.lab && P.lab[f]) lines.push(FR_LAB[f] + ': ' + P.lab[f]);
        for (const sec of Object.keys(SEC_LAB)) {
          const e = (M.ed || {})[i + '.' + f + '.' + sec];
          const t = e != null ? e : ((P.fr || {})[f] || {})[sec];
          if (t) lines.push(FR_LAB[f] + ' — ' + SEC_LAB[sec] + ': ' + t);
        }
      }
      return { id: 'fase-' + (P.n || i + 1), name: P.name || ('Fase ' + (i + 1)),
        start: dOf(P.w0 || 0), end: dOf(P.w1 || 0), specs: lines.join('\n') };
    });
  }

  // Piani reali -> righe stratify, whitelist: solo nome/date/stato/conteggi.
  // meal/supp: riga corrente (off = concluso/disattivato, non assegnato attivo);
  // wk: schede raggruppate per data inizio programma (una programmazione, N sedute).
  // Schedule: cliente SOLO via RPC my_plan_schedules (whitelist kind/send_at/client_id
  // propri, stati attivi filtrati server-side; mai draft_id/message/title/note coach),
  // coach via tabella (RLS solo-coach) con le sole colonne che servono a stratify.
  // opts={coach:true|false}; senza opts l'identità si deduce dalla sessione e, se
  // ignota, si resta sul percorso cliente (privacy). RPC/tabella assenti o errore -> [].
  async function loadPlans(sb, cid, opts) {
    if (!sb || !cid) return { plans: [], schedules: [] };
    const q = async (t, sel) => { try { const r = await sb.from(t).select(sel).eq('client_id', cid); return r.error ? [] : (r.data || []); } catch (e) { return []; } };
    const loadSched = async () => {
      let coach = opts === true || !!(opts && opts.coach);
      if (!coach && opts == null) {
        try {
          const r = await sb.auth.getSession();
          const uid = r && r.data && r.data.session && r.data.session.user && r.data.session.user.id;
          coach = !!uid && uid !== cid;
        } catch (e) { /* identità ignota: percorso cliente */ }
      }
      if (coach) return q('plan_schedules', 'kind,send_at,client_id,status,draft_id,workout_ids');
      try {
        const r = await sb.rpc('my_plan_schedules');
        if (!r || r.error || !Array.isArray(r.data)) return [];
        // Whitelist anche lato client, difesa in profondità se la RPC cambiasse.
        return r.data.filter(s => s && s.client_id === cid && KIND[s.kind] && s.send_at)
          .map(s => ({ kind: s.kind, send_at: s.send_at, client_id: s.client_id }));
      } catch (e) { return []; }
    };
    const [wk, meal, supp, sched] = await Promise.all([
      q('workouts', 'id,name,start_date,weeks,archived'),
      q('meal_plans', 'plan,updated_at'), q('supp_plans', 'plan,updated_at'),
      loadSched(),
    ]);
    const plans = [];
    const groups = {};
    for (const w of wk) {
      if (!w.start_date) continue;
      const k = w.start_date;
      groups[k] = groups[k] || { id: 'wk-' + k, kind: 'wk', start: k, weeks: w.weeks || 1,
        active: false, sessions: 0, workoutIds: [] };
      groups[k].sessions += 1; groups[k].workoutIds.push(w.id);
      if (!w.archived) groups[k].active = true;
      groups[k].weeks = Math.max(groups[k].weeks, w.weeks || 1);
    }
    for (const g of Object.values(groups)) {
      g.end = new Date(new Date(g.start + 'T12:00:00').getTime() + g.weeks * 7 * 864e5).toISOString().slice(0, 10);
      if (!g.active) g.sentAt = g.start; // programma concluso/archiviato: assegnato in passato
      plans.push(g);
    }
    for (const [kind, rows] of [['meal', meal], ['supp', supp]]) {
      const P = rows[0] && rows[0].plan; if (!P || !P.start) continue;
      plans.push({ id: kind + '-corrente', kind, start: P.start,
        end: new Date(new Date(P.start + 'T12:00:00').getTime() + (P.nweeks || 1) * 7 * 864e5).toISOString().slice(0, 10),
        active: !P.off, sentAt: P.off ? P.start : undefined });
    }
    return { plans, schedules: sched };
  }

  // Vista cliente: whitelist. Mai plan/detail/alimenti/esercizi/dosi futuri.
  function clientProjection(stratified) {
    return {
      phases: (stratified.phases || []).map(p => ({
        n: p.n, title: p.title, name: p.name, start: p.start, end: p.end,
        specs: typeof p.specs === 'string' ? p.specs : '',
        items: p.items.map(i => ({
          kind: i.kind, label: i.label, icon: i.icon, n: i.n, title: i.title,
          start: i.start, end: i.end,
          state: i.status === 'attivo' ? 'in corso' : i.status === 'concluso' ? 'concluso'
            : i.status === 'programmato' ? 'assegnazione programmata' : 'previsto',
          button: planButton(i, false),
        })),
      })),
    };
  }

  function validateItem(item, expected) {
    const errors = [];
    if (!item || !item.plan) return ['piano mancante'];
    const e = expected || {};
    if (e.sessions != null && Number(item.counts.sessions) !== Number(e.sessions))
      errors.push(`sedute ${item.counts.sessions ?? 0}/${e.sessions}`);
    if (e.breakfasts != null && Number(item.counts.breakfasts) < Number(e.breakfasts))
      errors.push(`colazioni ${item.counts.breakfasts ?? 0}/${e.breakfasts}`);
    if (e.variants != null && Number(item.counts.variants) < Number(e.variants))
      errors.push(`varianti ${item.counts.variants ?? 0}/${e.variants}`);
    if (item.duplicates) errors.push(`duplicati ${item.duplicates} da decidere, non cancellati`);
    return errors;
  }

  // Algoritmo generazione: un job per fase+categoria mancante/incompleta.
  // Esistente completo = riuso; duplicato = stop segnalato, mai clone/cancellazione.
  function generationJobs(stratified) {
    const jobs = [], blocked = [];
    for (const phase of stratified.phases || []) {
      for (const item of phase.items) {
        const expected = (phase.expected && phase.expected[item.kind]) || {};
        const errors = validateItem(item, expected);
        if (!errors.length) continue;
        const job = {
          idem: idemKey(stratified.clientId, phase, item.kind),
          clientId: stratified.clientId, phaseId: phase.id, phaseN: phase.n,
          kind: item.kind, n: item.n, title: item.title,
          start: phase.start, end: phase.end, sendAt: phase.start,
          mode: item.plan ? 'completa-in-place' : 'crea-bozza-invisibile',
          expected, errors, specs: phase.specs || '',
        };
        if (item.duplicates) blocked.push({ ...job, reason: 'duplicati presenti: decisione Davide prima di generare' });
        else jobs.push(job);
      }
    }
    return { jobs, blocked, total: jobs.length + blocked.length };
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Stratificazione responsive: stessa gerarchia PC/tablet/smartphone.
  // coach=true mostra stato/conteggi; cliente usa clientProjection (niente dettaglio).
  function renderHTML(stratified, opts) {
    const coach = !!(opts && opts.coach);
    const data = coach ? stratified : clientProjection(stratified);
    const css = `<style>
      .rmWrap{display:grid;gap:12px}.rmPhase{border:1px solid var(--line,#d8dee9);border-radius:16px;padding:12px;background:var(--card,#fff)}
      .rmPhase>summary{cursor:pointer;font-weight:800;line-height:1.35}.rmSpecs{white-space:pre-wrap;margin:10px 0;color:var(--muted,#5b6472)}
      .rmGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.rmItem{border:1px solid var(--line,#d8dee9);border-radius:12px;padding:10px;min-width:0}
      .rmItem b{display:block;line-height:1.35;overflow-wrap:anywhere}.rmState{display:inline-block;margin-top:6px;padding:2px 8px;border-radius:999px;background:var(--soft,#eef3ff);font-size:.85em}
      .rmBtn{display:inline-flex;align-items:center;min-height:40px;margin-top:8px;padding:6px 12px;border-radius:999px;border:1.5px solid var(--line,#d8dee9);font-weight:700;font-size:.92em;text-decoration:none;color:inherit;background:var(--card,#fff)}
      a.rmBtn{background:var(--blu,#1572e8);border-color:var(--blu,#1572e8);color:#fff}button.rmBtn[disabled]{opacity:.65;cursor:default}
      @media(max-width:900px){.rmGrid{grid-template-columns:1fr 1fr}}@media(max-width:560px){.rmGrid{grid-template-columns:1fr}.rmPhase{padding:10px}}
    </style>`;
    return css + `<section class="rmWrap" aria-label="Roadmap completa">${(data.phases || []).map(p => `
      <details class="rmPhase" data-rm-phase="${p.n}" ${p.n === 1 ? 'open' : ''}>
        <summary>${esc(p.title)}</summary>
        ${p.specs ? `<div class="rmSpecs">${esc(p.specs)}</div>` : ''}
        <div class="rmGrid">${p.items.map(i => `<article class="rmItem">
          <b>${esc(i.icon)} ${esc(i.title)}</b>
          <span class="rmState">${esc(coach ? i.status : i.state)}</span>
          ${coach && i.counts ? `<div>${i.counts.sessions != null ? `Sedute: ${esc(i.counts.sessions)} · ` : ''}${i.counts.breakfasts != null ? `Colazioni: ${esc(i.counts.breakfasts)} · ` : ''}${i.counts.variants != null ? `Varianti: ${esc(i.counts.variants)}` : ''}</div>` : ''}
          ${coach && i.duplicates ? `<div>Duplicati: ${esc(i.duplicates)} (decisione Davide, non cancellati)</div>` : ''}
          ${(() => { const b = coach ? planButton(i, true) : i.button; return b.clickable
            ? `<a class="rmBtn" data-rm-plan="${esc(i.kind)}" href="${esc(b.href)}">${esc(b.label)}</a>`
            : `<button type="button" class="rmBtn" data-rm-plan="${esc(i.kind)}" data-rm-state="${esc(b.state)}" disabled>${esc(b.label)}</button>`; })()}
        </article>`).join('')}</div>
      </details>`).join('')}</section>`;
  }

  const api = { KINDS, STATUSES, VIEW_ORDER, DEFAULT_VIEW, VIEW_KEY, resolveView, PLAN_HREF, fmtDate, idemKey, normalizePhases, stratify, planButton, fromMap, loadPlans, clientProjection, validateItem, generationJobs, renderHTML };
  root.ROADMAP = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
