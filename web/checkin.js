/* Check-in periodico configurabile dal coach (r36, patch L2).
   Riusa il sistema questionari: il modello è un form kind='check' (voci editabili con l'editor esistente),
   la configurazione per coach sta in checkin_config (cadenza daily/weekly/monthly + form scelto).
   Ogni periodo genera UNA riga form_assign con period_key (RPC ensure_checkin lato server, snapshot delle
   domande come per le assegnazioni manuali): compilazione, salvataggio e vista coach restano quelli di extra.js.
   Senza configurazione: default completo ma rapido (2-3 minuti, cinque universi, id storici preservati). */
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
    const d0 = date instanceof Date ? date : (date ? new Date(date) : new Date()); const d = isNaN(d0) ? new Date() : d0;
    if (cadence === 'daily') return { key: 'D:' + ymd(d), label: 'Oggi · ' + d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }), start: ymd(d), end: ymd(d) };
    if (cadence === 'monthly') { const s = new Date(d.getFullYear(), d.getMonth(), 1), e = new Date(d.getFullYear(), d.getMonth() + 1, 0); return { key: 'M:' + ymd(s).slice(0, 7), label: d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }), start: ymd(s), end: ymd(e) }; }
    const m = mondayOf(d), e = new Date(m); e.setDate(e.getDate() + 6);
    return { key: 'W:' + ymd(m), label: 'Settimana del ' + m.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }), start: ymd(m), end: ymd(e) };
  }
  const CADENCES = { daily: 'Giornaliero', weekly: 'Settimanale', monthly: 'Mensile' };
  const normCadence = c => CADENCES[c] ? c : 'weekly';
  /* voci di default r220/r260 (30 totali: 22 subito visibili + 8 condizionali sul dolore): complete, rapide, id storici ck_energia/ck_sonno/ck_fame/ck_stress/ck_aderenza/ck_note preservati, come domande del sistema questionari */
  const DEFAULT_QUESTIONS = [
    {
        "id": "ck_identita",
        "t": "rating",
        "q": "Quanto ti senti alla guida del tuo sistema questa settimana? (1 poco, 5 molto)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_peso",
        "t": "number",
        "q": "Peso di questa settimana, se lo hai misurato (kg)",
        "unit": "kg"
    },
    {
        "id": "ck_all_svolti",
        "t": "choice",
        "q": "Allenamenti svolti",
        "opts": [
            "0",
            "1",
            "2",
            "3",
            "4 o più"
        ],
        "req": 1
    },
    {
        "id": "ck_all_aderenza",
        "t": "rating",
        "q": "Aderenza agli allenamenti previsti (1 bassa, 5 completa)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_all_qualita",
        "t": "rating",
        "q": "Qualità degli allenamenti (1 scarsa, 5 ottima)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_recupero",
        "t": "rating",
        "q": "Recupero tra gli allenamenti (1 scarso, 5 ottimo)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_doms",
        "t": "choice",
        "q": "Indolenzimento muscolare (DOMS)",
        "opts": [
            "Nessuno",
            "Lieve",
            "Moderato",
            "Forte"
        ],
        "req": 1
    },
    {
        "id": "ck_dolore",
        "t": "choice",
        "q": "Dolore questa settimana",
        "opts": [
            "Nessuno",
            "Noto, uguale al solito",
            "Nuovo o cambiato"
        ],
        "req": 1
    },
    {
        "id": "ck_dolore_noto",
        "t": "rating",
        "q": "Dolore noto: intensità massima (0-10)",
        "min": 0,
        "max": 10,
        "disp": "slider",
        "req": 1,
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Noto, uguale al solito"
        }
    },
    {
        "id": "ck_dolore_sede",
        "t": "text",
        "q": "Dove senti il dolore nuovo o cambiato?",
        "req": 1,
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_dolore_intensita",
        "t": "rating",
        "q": "Intensità massima del dolore (0-10)",
        "min": 0,
        "max": 10,
        "disp": "slider",
        "req": 1,
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_dolore_da",
        "t": "choice",
        "q": "Da quando è presente?",
        "opts": [
            "Oggi",
            "Da 2-3 giorni",
            "Da circa una settimana",
            "Da più di una settimana"
        ],
        "req": 1,
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_dolore_andamento",
        "t": "choice",
        "q": "Come sta andando?",
        "opts": [
            "Migliora",
            "Uguale",
            "Peggiora",
            "Va e viene"
        ],
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_dolore_quando",
        "t": "multi",
        "q": "Quando lo senti?",
        "opts": [
            "A riposo",
            "Durante un esercizio",
            "Dopo l’allenamento",
            "Di notte",
            "Nei movimenti quotidiani"
        ],
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_dolore_redflag",
        "t": "multi",
        "q": "Hai notato anche una di queste cose?",
        "opts": [
            "Formicolio o perdita di forza",
            "Gonfiore o livido importante",
            "Febbre",
            "Dolore che ti sveglia di notte",
            "Problemi a vescica o intestino",
            "Nessuna di queste"
        ],
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_dolore_info",
        "t": "info",
        "q": "Non caricare la zona dolorante finché non lo valutiamo insieme; puoi continuare il resto del percorso. Se peggiora o hai uno dei segnali sopra, contatta anche medico o fisioterapista e scrivimi in chat.",
        "cond": {
            "qid": "ck_dolore",
            "op": "eq",
            "val": "Nuovo o cambiato"
        }
    },
    {
        "id": "ck_aderenza",
        "t": "rating",
        "q": "Aderenza al piano alimentare (1-10)",
        "min": 1,
        "max": 10,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_fame",
        "t": "rating",
        "q": "Fame (1 poca, 10 molta)",
        "min": 1,
        "max": 10,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_sazieta",
        "t": "rating",
        "q": "Sazietà dopo i pasti (1 bassa, 5 ottima)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_digestione",
        "t": "rating",
        "q": "Digestione e gonfiore (1 male, 5 bene)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_energia",
        "t": "rating",
        "q": "Energia durante la settimana (1-10)",
        "min": 1,
        "max": 10,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_lucidita",
        "t": "rating",
        "q": "Lucidità mentale (1 bassa, 5 ottima)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_sonno",
        "t": "rating",
        "q": "Qualità del sonno (1-10)",
        "min": 1,
        "max": 10,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_sonno_ore",
        "t": "choice",
        "q": "Ore di sonno in media",
        "opts": [
            "Meno di 5",
            "5-6",
            "6-7",
            "7-8",
            "Più di 8"
        ],
        "req": 1
    },
    {
        "id": "ck_stress",
        "t": "rating",
        "q": "Stress (1 basso, 10 alto)",
        "min": 1,
        "max": 10,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_umore",
        "t": "rating",
        "q": "Umore (1 basso, 5 ottimo)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_passi",
        "t": "choice",
        "q": "Passi medi al giorno",
        "opts": [
            "Meno di 4.000",
            "4.000-7.000",
            "7.000-10.000",
            "Più di 10.000",
            "Non lo so"
        ],
        "req": 1
    },
    {
        "id": "ck_routine",
        "t": "rating",
        "q": "Routine e ambiente a supporto (1 poco, 5 molto)",
        "min": 1,
        "max": 5,
        "disp": "slider",
        "req": 1
    },
    {
        "id": "ck_richiesta",
        "t": "choice",
        "q": "Cosa chiedi al coach?",
        "opts": [
            "Niente",
            "Un confronto",
            "Modificare allenamento",
            "Modificare alimentazione",
            "Altro, ti scrivo in chat"
        ],
        "req": 1
    },
    {
        "id": "ck_note",
        "t": "long",
        "q": "Una cosa da segnalare al coach? (facoltativo)"
    }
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
  function periodStart(a) { const k=String((a&&a.period_key)||''); const d=k.slice(2); if(k.startsWith('M:')) return d+'-01'; return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:''; }
  function periodState(a,cadence,now) { const p=periodOf(cadence||'weekly',now||new Date()); if(!a||!a.period_key) return {key:'none',label:a&&a.status==='done'?'Completato':'Da compilare',closed:false,current:false};
    if(a.period_key===p.key) return {key:'current',label:a.status==='done'?'Completato · periodo corrente':a.status==='draft'?'Iniziato · periodo corrente':'Da compilare · periodo corrente',closed:false,current:true};
    const start=periodStart(a); if(start && start<p.start) return {key:'closed',label:a.status==='done'?'Completato · periodo chiuso':'Periodo chiuso · non completato',closed:true,current:false};
    return {key:'future',label:'Periodo futuro',closed:false,current:false}; }
  function isOldBase(qs,title) { const list=qs||[]; const ids=list.map(x=>x&&x.id); const ck=ids.filter(id=>String(id||'').startsWith('ck_')).length;
    return ids.some(id=>id==='ck_bene'||id==='ck_difficolta') || (ck>=5 && list.length!==30) || (/check.?in (base|settimanale|giornaliero|mensile)/i.test(title||'') && ck>=5 && list.length<30); }
  function periodLabel(a) {
    if (!a || !a.period_key) return '';
    const k = String(a.period_key);
    if (k.startsWith('D:')) return 'Check-in del ' + fmtD(k.slice(2));
    if (k.startsWith('M:')) return 'Check-in · ' + new Date(k.slice(2) + '-01T12:00:00').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    if (k.startsWith('W:')) return 'Check-in · settimana del ' + fmtD(k.slice(2));
    return 'Check-in';
  }

  function questionCounts(qs) {
    const list = qs || [];
    const conditional = list.filter(x => x && (x.cond || (Array.isArray(x.conds) && x.conds.length))).length;
    return { total: list.length, conditional, visible: list.length - conditional,
      open: list.filter(x => x && ['text', 'long'].includes(x.t) && !(x.cond || (Array.isArray(x.conds) && x.conds.length))).length };
  }
  function countsLabel(qs) {
    const c = questionCounts(qs);
    return `${c.total} voci totali · ${c.visible} visibili subito${c.conditional ? ` · ${c.conditional} condizionali se servono` : ''}`;
  }
  function periodRange(p) {
    if (!p) return '';
    if (p.start === p.end) return fmtD(p.start);
    return `${fmtD(p.start)} – ${fmtD(p.end)}`;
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
  /* Davide 19/12: snapshot vecchi (6 domande) o form base non aggiornato in produzione:
     il check-in corrente non compilato si apre sempre con le voci complete r220, risposte già date preservate per id.
     Lo snapshot salvato si aggiorna insieme alle risposte all'invio (questions nella riga), coach vede le stesse voci. */
  function upgrade(a) {
    if (!a || a.status === 'done') return a;
    const qs = a.questions || [];
    const ids = qs.map(x => x && x.id);
    const exactDefault = ids.length === DEFAULT_QUESTIONS.length && ids.every((id, i) => id === DEFAULT_QUESTIONS[i].id);
    const oldDefault = isOldBase(qs,a.title);
    /* Il base senza form scelto deve essere sempre quello corrente da 30 voci.
       Un questionario scelto/modificato dal coach (form_id presente) resta invece quello snapshotato. */
    if (exactDefault || (a.form_id != null && !oldDefault && qs.length >= 24 && qs.some(x => x.id === 'ck_all_qualita'))) return a;
    if (a.form_id != null && !oldDefault && qs.length) return a;
    /* r273: anche se la configurazione punta ancora al vecchio form base (6/32 voci), il cliente
       vede sempre il base corrente da 30; un questionario davvero personalizzato resta intatto. */
    const cadenceTitle = { D: 'Check-in giornaliero', W: 'Check-in settimanale', M: 'Check-in mensile' }[String(a.period_key || 'W')[0]] || 'Check-in settimanale';
    return Object.assign({}, a, { title: cadenceTitle, intro: 'Circa 2-3 minuti. 30 voci totali: 22 subito visibili e 8 sul dolore che compaiono solo se servono. Rispondi d’istinto: il coach lo legge insieme ai dati dei dispositivi.', questions: JSON.parse(JSON.stringify(DEFAULT_QUESTIONS)) });
  }
  async function render() {
    const host = $('ckHost'); if (!host) return;
    const { me } = dc();
    if (!me) { host.innerHTML = '<p class="sub">Accedi dalla sezione Messaggi per compilare il check-in.</p>'; return; }
    host.innerHTML = '<p class="note">Carico il check-in…</p>';
    await load();
    if (S.err) { host.innerHTML = `<p class="note" style="color:var(--tx-err,#c62828)">Check-in non ancora attivo: manca l'aggiornamento del database (file supabase/checkin-config.sql). ${esc(S.err)}</p>`; return; }
    if (!S.cfg.active) { const st0 = currentState(S.assigns, S.cfg.cadence);
      const row0 = a => { const u = upgrade(a); const ps=periodState(a,S.cfg.cadence); return `<button type="button" class="xi" data-ck="${a.id}"><span class="ic">${a.status === 'done' ? '✓' : ps.closed ? '🔒' : '📝'}</span><span class="grow"><b>${esc(periodLabel(a) || a.title)}</b><small>${esc(ps.label)}${a.status === 'done' && a.done_at ? ' · ' + fmtD(a.done_at) : ''} · ${countsLabel(u.questions)}</small></span><span class="xtag ${a.status === 'done' ? 'ok' : ''}">${ps.closed ? 'Chiuso' : a.status === 'done' ? 'Completato' : 'Da compilare'}</span></button>`; };
      host.innerHTML = `<h2 style="font-size:24px;line-height:1.2;margin:0 0 6px;color:var(--ink)">Check-in</h2><p style="font-size:16px;line-height:1.5;margin:0 0 14px;color:var(--ink);font-weight:600">Circa 2-3 minuti. 30 voci totali: 22 subito visibili e 8 sul dolore che compaiono solo se servono.</p><p class="note" style="color:var(--ink);font-size:16px;font-weight:700;opacity:1">Il coach ha disattivato il check-in periodico: non c'è nulla da compilare nel periodo corrente (${esc(st0.period.label)} · ${esc(periodRange(st0.period))}). Lo storico resta consultabile qui sotto.</p>${st0.history.length || st0.current ? `<div class="xl">${[st0.current, ...st0.history].filter(Boolean).map(row0).join('')}</div>` : '<p class="note">Nessun check-in precedente.</p>'}`;
      host.onclick = e => { const t = e.target.closest('[data-ck]'); if (!t) return; const a = S.assigns.find(x => x.id === +t.dataset.ck); if (a && window.XFORMS) window.XFORMS.fill(upgrade(a)); };
      return; }
    const cur = await ensureCurrent();
    const st = currentState(S.assigns, S.cfg.cadence);
    const cad = CADENCES[S.cfg.cadence];
    const row = a => { const u = upgrade(a); const ps=periodState(a,S.cfg.cadence); return `<button type="button" class="xi" data-ck="${a.id}"><span class="ic">${a.status === 'done' ? '✓' : ps.closed ? '🔒' : '📝'}</span><span class="grow"><b>${esc(periodLabel(a) || a.title)}</b><small>${esc(ps.label)}${a.status === 'done' && a.done_at ? ' · ' + fmtD(a.done_at) : ''} · ${countsLabel(u.questions)}</small></span><span class="xtag ${a.status === 'done' ? 'ok' : ''}">${ps.closed ? 'Chiuso' : a.status === 'done' ? 'Completato' : a.status === 'draft' ? 'Iniziato' : 'Da compilare'}</span></button>`; };
    host.innerHTML = `<h2 style="font-size:24px;line-height:1.2;margin:0 0 6px;color:var(--ink)">Check-in ${cad.toLowerCase()}</h2><p style="font-size:16px;line-height:1.5;margin:0 0 14px;color:var(--ink);font-weight:600">Circa 2-3 minuti. 30 voci totali: 22 subito visibili e 8 sul dolore che compaiono solo se servono. Rispondi d’istinto: il coach lo legge insieme ai dati dei dispositivi.</p><p class="note" style="color:var(--ink);font-size:16px;font-weight:700;opacity:1">Periodo corrente · Check-in ${cad.toLowerCase()} · ${esc(st.period.label)} (${esc(periodRange(st.period))})${st.due ? ' — da compilare' : ' — già compilato, puoi rivedere le risposte'}.</p>
      <div class="xl">${cur ? row(cur) : `<div role="alert" style="border:1.5px solid var(--line);border-radius:14px;padding:14px;background:var(--ice);color:var(--ink);font-size:16px;font-weight:700;line-height:1.45">Il check-in del periodo corrente non è ancora disponibile.${S.err ? `<br><span style="font-weight:600">Motivo: ${esc(S.err)}</span>` : ''}<br><button type="button" class="chip" data-ck-retry="1" style="margin-top:10px">Riprova</button></div>`}</div>
      ${st.history.length ? `<h2 style="font-size:18px;margin-top:22px">Storico</h2><div class="xl">${st.history.map(row).join('')}</div>` : ''}`;
    host.onclick = e => { if (e.target.closest('[data-ck-retry]')) return render(); const t = e.target.closest('[data-ck]'); if (!t) return; const a = S.assigns.find(x => x.id === +t.dataset.ck); if (a && window.XFORMS) window.XFORMS.fill(upgrade(a)); };
  }
  function mount() {
    if (!$('ckHost')) return;
    render();
    window.addEventListener('hashchange', () => { if (location.hash === '#checkin') render(); });
    document.addEventListener('dc-auth', () => { if (location.hash === '#checkin') render(); });
  }
  if (typeof window !== 'undefined') window.CHECKIN = { periodOf, currentState, resolveConfig, periodLabel, periodRange, periodState, isOldBase, questionCounts, countsLabel, upgrade, DEFAULT_QUESTIONS, CADENCES, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = { periodOf, currentState, resolveConfig, periodLabel, periodRange, periodState, isOldBase, questionCounts, countsLabel, upgrade, DEFAULT_QUESTIONS, CADENCES };
  if (typeof document !== 'undefined' && document.readyState !== 'loading') mount(); else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', mount);
})();
