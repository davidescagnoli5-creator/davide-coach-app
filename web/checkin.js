/* Check-in periodico configurabile dal coach (r36, patch L2).
   Riusa il sistema questionari: il modello è un form kind='check' (voci editabili con l'editor esistente),
   la configurazione per coach sta in checkin_config (cadenza daily/weekly/monthly + form scelto).
   Ogni periodo genera UNA riga form_assign con period_key (RPC ensure_checkin lato server, snapshot delle
   domande come per le assegnazioni manuali): compilazione, salvataggio e vista coach restano quelli di extra.js.
   Senza configurazione: default identico al check-in storico (settimanale, 5 scale 1-10 + testo libero). */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  /* ---------- logica pura periodi (testata) ---------- */
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; }
  function periodOf(cadence, date) {
    const d = date instanceof Date ? date : new Date(date);
    if (cadence === 'daily') return { key: 'D:' + ymd(d), label: 'Oggi · ' + d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }), start: ymd(d), end: ymd(d) };
    if (cadence === 'monthly') { const s = new Date(d.getFullYear(), d.getMonth(), 1), e = new Date(d.getFullYear(), d.getMonth() + 1, 0); return { key: 'M:' + ymd(s).slice(0, 7), label: d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }), start: ymd(s), end: ymd(e) }; }
    const m = mondayOf(d), e = new Date(m); e.setDate(e.getDate() + 6);
    return { key: 'W:' + ymd(m), label: 'Settimana del ' + m.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }), start: ymd(m), end: ymd(e) };
  }
  const CADENCES = { daily: 'Giornaliero', weekly: 'Settimanale', monthly: 'Mensile' };
  const normCadence = c => CADENCES[c] ? c : 'weekly';
  /* voci di default = check-in storico (app.js Q + testo libero), come domande del sistema questionari */
  const DEFAULT_QUESTIONS = [
    { id: 'ck_energia', t: 'rating', q: 'Energia durante la settimana', min: 1, max: 10, disp: 'slider', req: 1 },
    { id: 'ck_sonno', t: 'rating', q: 'Qualità del sonno', min: 1, max: 10, disp: 'slider', req: 1 },
    { id: 'ck_fame', t: 'rating', q: 'Fame', min: 1, max: 10, disp: 'slider', req: 1 },
    { id: 'ck_stress', t: 'rating', q: 'Stress', min: 1, max: 10, disp: 'slider', req: 1 },
    { id: 'ck_aderenza', t: 'rating', q: 'Aderenza al piano alimentare', min: 1, max: 10, disp: 'slider', req: 1 },
    { id: 'ck_note', t: 'long', q: 'Cosa è andato storto o cosa vuoi cambiare?' }
  ];
  const DEFAULT_CONFIG = { cadence: 'weekly', form_id: null, active: true };
  function resolveConfig(row) { if (!row) return Object.assign({}, DEFAULT_CONFIG); return { cadence: normCadence(row.cadence), form_id: row.form_id ?? null, active: row.active !== false }; }
  /* stato del periodo corrente dato l'elenco assegnazioni check-in del cliente */
  function currentState(assigns, cadence, now) {
    const p = periodOf(cadence, now || new Date());
    const mine = (assigns || []).filter(a => a && a.period_key);
    const cur = mine.find(a => a.period_key === p.key) || null;
    const history = mine.filter(a => a.period_key !== p.key).sort((x, y) => String(y.created_at || y.period_key).localeCompare(String(x.created_at || x.period_key)));
    return { period: p, current: cur, due: !cur || cur.status !== 'done', history };
  }
  function periodLabel(a) {
    if (!a || !a.period_key) return '';
    const k = String(a.period_key);
    if (k.startsWith('D:')) return 'Check-in del ' + fmtD(k.slice(2));
    if (k.startsWith('M:')) return 'Check-in · ' + new Date(k.slice(2) + '-01T12:00:00').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    if (k.startsWith('W:')) return 'Check-in · settimana del ' + fmtD(k.slice(2));
    return 'Check-in';
  }

  /* ---------- UI cliente (sezione #checkin) ---------- */
  let S = { cfg: null, assigns: [], err: '' };
  async function load() {
    const { sb, me, prof } = dc(); if (!sb || !me) return;
    const proId = (prof || {}).pro_id || me.id;
    const [c, a] = await Promise.all([
      sb.from('checkin_config').select('*').eq('pro_id', proId).maybeSingle(),
      sb.from('form_assign').select('*').eq('client_id', me.id).not('period_key', 'is', null).order('created_at', { ascending: false })
    ]);
    S.err = (c.error && !/checkin_config|period_key/.test(c.error.message || '')) ? c.error.message : '';
    S.cfg = resolveConfig(c.data || null); S.assigns = a.data || [];
  }
  async function ensureCurrent() {
    const { sb } = dc(); if (!sb || !S.cfg.active) return null;
    const st = currentState(S.assigns, S.cfg.cadence);
    if (st.current) return st.current;
    const r = await sb.rpc('ensure_checkin', { p_period_key: st.period.key, p_cadence: S.cfg.cadence });
    if (r.error) { S.err = r.error.message; return null; }
    await load(); return currentState(S.assigns, S.cfg.cadence).current;
  }
  async function render() {
    const host = $('ckHost'); if (!host) return;
    const { me } = dc();
    if (!me) { host.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per compilare il check-in.</p>'; return; }
    host.innerHTML = '<p class="note">Carico il check-in…</p>';
    await load();
    if (S.err) { host.innerHTML = `<p class="note" style="color:var(--tx-err,#c62828)">Check-in non ancora attivo: manca l'aggiornamento del database (file supabase/checkin-config.sql). ${esc(S.err)}</p>`; return; }
    if (!S.cfg.active) { const st0 = currentState(S.assigns, S.cfg.cadence);
      const row0 = a => `<button type="button" class="xi" data-ck="${a.id}"><span class="ic">${a.status === 'done' ? '✓' : '📝'}</span><span class="grow"><b>${esc(periodLabel(a) || a.title)}</b><small>${a.status === 'done' ? 'Compilato ' + fmtD(a.done_at) : 'Non completato'} · ${(a.questions || []).length} domande</small></span></button>`;
      host.innerHTML = `<p class="sub">Il coach ha disattivato il check-in periodico: non c'è nulla da compilare. Lo storico resta consultabile qui sotto.</p>${st0.history.length || st0.current ? `<div class="xl">${[st0.current, ...st0.history].filter(Boolean).map(row0).join('')}</div>` : '<p class="note">Nessun check-in precedente.</p>'}`;
      host.onclick = e => { const t = e.target.closest('[data-ck]'); if (!t) return; const a = S.assigns.find(x => x.id === +t.dataset.ck); if (a && window.XFORMS) window.XFORMS.fill(a); };
      return; }
    const cur = await ensureCurrent();
    const st = currentState(S.assigns, S.cfg.cadence);
    const cad = CADENCES[S.cfg.cadence];
    const row = a => `<button type="button" class="xi" data-ck="${a.id}"><span class="ic">${a.status === 'done' ? '✓' : '📝'}</span><span class="grow"><b>${esc(periodLabel(a) || a.title)}</b><small>${a.status === 'done' ? 'Compilato ' + fmtD(a.done_at) : a.status === 'draft' ? 'Iniziato, da finire' : 'Da compilare'} · ${(a.questions || []).length} domande</small></span><span class="xtag ${a.status === 'done' ? 'ok' : ''}">${a.status === 'done' ? 'Completato' : 'Da compilare'}</span></button>`;
    host.innerHTML = `<p class="sub">Check-in ${cad.toLowerCase()} · ${esc(st.period.label)}${st.due ? ' — da compilare' : ' — già compilato, puoi rivedere le risposte'}.</p>
      <div class="xl">${cur ? row(cur) : '<p class="note">Nessun check-in per questo periodo.</p>'}</div>
      ${st.history.length ? `<h2 style="font-size:18px;margin-top:22px">Storico</h2><div class="xl">${st.history.map(row).join('')}</div>` : ''}`;
    host.onclick = e => { const t = e.target.closest('[data-ck]'); if (!t) return; const a = S.assigns.find(x => x.id === +t.dataset.ck); if (a && window.XFORMS) window.XFORMS.fill(a); };
  }
  function mount() {
    if (!$('ckHost')) return;
    render();
    window.addEventListener('hashchange', () => { if (location.hash === '#checkin') render(); });
    document.addEventListener('dc-auth', () => { if (location.hash === '#checkin') render(); });
  }
  if (typeof window !== 'undefined') window.CHECKIN = { periodOf, currentState, resolveConfig, periodLabel, DEFAULT_QUESTIONS, CADENCES, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = { periodOf, currentState, resolveConfig, periodLabel, DEFAULT_QUESTIONS, CADENCES };
  if (typeof document !== 'undefined' && document.readyState !== 'loading') mount(); else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', mount);
})();
