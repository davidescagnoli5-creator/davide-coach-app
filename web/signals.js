/* Segnali del coach: catalogo a categorie e sottocategorie, calcolo e raggruppamento.
   Nessun accesso al DOM: lo stesso file gira nel browser (window.SIGNALS) e nella Edge Function "notify"
   (copia in supabase/functions/notify/signals.js), così l'app e gli avvisi fuori dall'app dicono la stessa cosa.
   Impostazioni del coach in profiles.prefs.sigCfg:
     off: { kind: true }            sottocategorie spente
     sev: { kind: 1|2|3 }           gravità scelta dal coach (altrimenti quella calcolata)
     days: { kind: n }              soglia in giorni (dove ha senso)
     scope: 'all' | 'groups' | 'clients',  groups: [id], clients: [uuid]   chi tenere d'occhio
     excl: [uuid]                   clienti esclusi da tutti i segnali */
(function (root) {
  const DAY = 864e5;
  const CATS = [
    ['op', 'Segnali operativi', 'Cose da preparare o rinnovare: programmi, piani, abbonamenti.', 'Operativi'],
    ['ad', 'Segnali di aderenza', 'Quanto il cliente segue il percorso: allenamenti, diario, check, pesate.', 'Aderenza'],
    ['com', 'Comunicazione', 'Chat ferme o messaggi che aspettano te.', 'Comunicazione'],
    ['sal', 'Salute e benessere', 'Dolori, fatica, sonno, passi, peso.', 'Salute e benessere']
  ];
  // kind, categoria, etichetta, soglia in giorni (null = nessuna), descrizione della soglia
  const KINDS = [
    ['programma', 'op', 'Programma di allenamento in scadenza', 7, 'giorni prima della fine'],
    ['piano', 'op', 'Piano alimentare in scadenza', 7, 'giorni prima della fine'],
    ['integrazione', 'op', 'Protocollo di integrazione in scadenza', 7, 'giorni prima della fine'],
    ['senzaprog', 'op', 'Senza programma di allenamento', 5, 'giorni dall\'iscrizione'],
    ['senzapiano', 'op', 'Senza piano alimentare', 5, 'giorni dall\'iscrizione'],
    ['abbonamento', 'op', 'Abbonamento in scadenza', 10, 'giorni prima della scadenza'],
    ['mai', 'ad', 'Cliente mai partito', 5, 'giorni dall\'iscrizione'],
    ['sparito', 'ad', 'Cliente sparito', 7, 'giorni senza attività'],
    ['aderenza', 'ad', 'Aderenza agli allenamenti in calo', 14, 'giorni osservati (meno di 2 allenamenti)'],
    ['diario', 'ad', 'Diario alimentare non compilato', 3, 'giorni senza diario'],
    ['questionario', 'ad', 'Check e questionari in ritardo', 0, 'giorni dopo la scadenza'],
    ['pesate', 'ad', 'Pesate mancanti', 14, 'giorni senza pesata'],
    ['chat', 'com', 'Non risponde in chat', 3, 'giorni dal tuo ultimo messaggio'],
    ['attesa', 'com', 'Aspetta una tua risposta', 1, 'giorni dal suo messaggio'],
    ['dolori', 'sal', 'Dolori in allenamento', 14, 'giorni osservati'],
    ['fatica', 'sal', 'Fatica o sensazioni negative', 14, 'giorni osservati'],
    ['sonno', 'sal', 'Sonno peggiorato', null, ''],
    ['passi', 'sal', 'Passi in calo', null, ''],
    ['ritmo', 'sal', 'Ritmo sonno-veglia spostato o irregolare', 21, 'giorni osservati (jet lag sociale oltre 2 h o orari molto variabili)'],
    ['peso', 'sal', 'Peso in variazione rapida', 14, 'giorni osservati (oltre il 3%)']
  ];
  const K = {}; KINDS.forEach(([k, c, l, d, dl]) => { K[k] = { k, cat: c, label: l, days: d, dlab: dl }; });
  const SEVL = { 3: 'Critico', 2: 'Medio', 1: 'Basso' };

  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  const hv = (d, keys) => { for (const k of keys) { const v = d && (d[k] != null ? d[k] : (d.summary && d.summary[k])); const n = num(v); if (n != null) return n; } return null; };
  const iso = d => { d = new Date(d); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const ago = (d, now) => { if (!d) return 'mai'; const n = Math.floor((now - new Date(d)) / DAY); return n <= 0 ? 'oggi' : n === 1 ? 'ieri' : n + ' giorni fa'; };
  const fmtD = d => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const mins = t => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
  const PAIN = /dolor|male |fastidi|infiamm|tendin|contrattur|strapp/i;
  const planEnd = p => { if (!p) return null; const s = p.start, w = num(p.nweeks) || num(p.weeks); if (!s || !w) return null; const t = new Date(s + 'T00:00:00').getTime(); return isFinite(t) ? t + w * 7 * DAY : null; };

  const progKey = w => (w.start_date || '') + '|' + (w.weeks || '');
  const remainColor = r => r > 15 ? 'verde' : r >= 10 ? 'giallo' : r >= 5 ? 'arancio' : 'rosso';
  function progProgress(wk, logs, clientId, upto) {
    const W = (wk || []).filter(w => w.client_id === clientId && !w.archived && w.weeks > 0);
    const groups = new Map(); W.forEach(w => { const k = progKey(w); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(w); });
    return [...groups.values()].map(G => {
      const start = G[0].start_date ? new Date(G[0].start_date + 'T00:00:00').getTime() : null;
      const weeks = Math.max(...G.map(w => +w.weeks || 0));
      const end = start ? start + weeks * 7 * DAY : null;
      const total = G.reduce((a, w) => a + (+w.weeks || 0), 0);
      const ids = new Set(G.map(w => w.id));
      const done = (logs || []).filter(l => l.client_id === clientId && ids.has(l.workout_id) && (!start || new Date(l.done_at) >= start) && (!upto || new Date(l.done_at) <= upto)).length;
      const doneC = Math.min(done, total), remain = Math.max(0, total - doneC);
      return { list: G, start, end, weeks, total, done: doneC, remain, color: remainColor(remain), names: progNames(G.map(w => w.name)) };
    }).sort((a, b) => (a.end || Infinity) - (b.end || Infinity));
  }
  function cfgOf(prefs) { const c = (prefs && prefs.sigCfg) || {}; return { off: c.off || {}, sev: c.sev || {}, days: c.days || {}, scope: c.scope || 'all', groups: c.groups || [], clients: c.clients || [], excl: c.excl || [] }; }
  const dOf = (cfg, k) => { const v = num(cfg.days[k]); return v != null && v >= 0 ? v : K[k].days; };

  // clienti tenuti d'occhio secondo l'ambito scelto
  function inScope(D, cfg) {
    const ex = new Set(cfg.excl);
    if (cfg.scope === 'clients') { const s = new Set(cfg.clients); return c => s.has(c.id) && !ex.has(c.id); }
    if (cfg.scope === 'groups' && cfg.groups.length) {
      const G = new Set(cfg.groups.map(Number)); (D.groups || []).forEach(g => { if (G.has(g.parent_id)) G.add(g.id); }); (D.groups || []).forEach(g => { if (G.has(g.parent_id)) G.add(g.id); });
      const ok = new Set((D.members || []).filter(m => G.has(m.group_id)).map(m => m.client_id)); return c => ok.has(c.id) && !ex.has(c.id);
    }
    return c => !ex.has(c.id);
  }

  /* Una riga per cliente e tipo di segnale: se ci sono più schede o abbonamenti, finiscono nella stessa riga (items). */
  function compute(D, prefs, opt) {
    if (!D) return []; const cfg = cfgOf(prefs); const now = (opt && opt.now) || Date.now(); const today = iso(now);
    const meta = id => (D.cc || []).find(x => x.client_id === id) || {};
    const ok = inScope(D, cfg); const out = [];
    (D.cl || []).forEach(c => {
      if (meta(c.id).active === false || !ok(c)) return;
      const L = (D.logs || []).filter(l => l.client_id === c.id), M = (D.msg || []).filter(m => m.client_id === c.id);
      const dd = (D.diary || []).filter(d => d.client_id === c.id).map(d => d.day).sort(); const di = dd[dd.length - 1];
      const mine = M.filter(m => m.sender === c.id)[0];
      const last = Math.max(L[0] ? +new Date(L[0].done_at) : 0, di ? +new Date(di) : 0, mine ? +new Date(mine.created_at) : 0);
      const add = (k, sev, txt, since, items, meta) => { if (cfg.off[k]) return; out.push(Object.assign({ c, k, cat: K[k].cat, sev: cfg.sev[k] || sev, txt, since: since || 0, items: items || [] }, meta || {})); };
      const age = (now - new Date(c.created_at)) / DAY;
      if (!last) { if (age > dOf(cfg, 'mai')) add('mai', 3, `Iscritto ${ago(c.created_at, now)}: nessun allenamento, diario o messaggio`); }
      else { const d = (now - last) / DAY, t = dOf(cfg, 'sparito'); if (d >= t) add('sparito', d >= t * 2 ? 3 : 2, `Nessuna attività da ${Math.floor(d)} giorni`, last); }
      if (M[0] && M[0].sender !== c.id) { const d = (now - new Date(M[0].created_at)) / DAY, t = dOf(cfg, 'chat'); if (d >= t) add('chat', d >= t * 2 + 1 ? 3 : 2, `Il tuo ultimo messaggio è di ${Math.floor(d)} giorni fa, senza risposta`, +new Date(M[0].created_at)); }
      if (M[0] && M[0].sender === c.id) { const d = (now - new Date(M[0].created_at)) / DAY, t = dOf(cfg, 'attesa'); if (d >= t) add('attesa', d >= t * 3 ? 3 : 2, `Ti ha scritto ${ago(M[0].created_at, now)}${M[0].body ? ': «' + String(M[0].body).slice(0, 60) + '»' : ''}`, +new Date(M[0].created_at)); }
      const W = (D.wk || []).filter(x => x.client_id === c.id && !x.archived);
      const ad = dOf(cfg, 'aderenza'), lN = L.filter(l => now - new Date(l.done_at) < ad * DAY).length;
      if (W.length && last && (now - last) / DAY < 7 && lN < 2 && age > ad) add('aderenza', 2, `${lN} allenamenti negli ultimi ${ad} giorni`);
      const pd = dOf(cfg, 'dolori'), recent = L.filter(l => now - new Date(l.done_at) < pd * DAY);
      const pain = recent.filter(l => PAIN.test([l.note, ...(l.data || []).map(x => x && x.note)].join(' ')) || (l.feeling && l.feeling <= 1));
      if (pain.length) add('dolori', 3, `${pain.length === 1 ? 'Segnalato' : pain.length + ' volte'} in «${pain[0].name || 'allenamento'}» ${ago(pain[0].done_at, now)}`, +new Date(pain[0].done_at));
      const fd = dOf(cfg, 'fatica'), tired = L.filter(l => now - new Date(l.done_at) < fd * DAY && l.feeling != null && l.feeling <= 2 && !pain.includes(l));
      if (tired.length >= 2) add('fatica', 2, `${tired.length} allenamenti con sensazioni negative, l'ultimo ${ago(tired[0].done_at, now)}`, +new Date(tired[0].done_at));
      // programmi: una riga sola anche se il programma è diviso in più schede (sedute o settimane)
      const pt = dOf(cfg, 'programma');
      const PG = progProgress(W, L, c.id).filter(g => g.end);
      const cur = PG.filter(g => g.start <= now).pop() || PG[0];
      if (cur) {
        const d = (cur.end - now) / DAY, past = cur.end < now;
        if (d <= pt && d >= -7) add('programma', past || cur.remain < 5 ? 3 : cur.remain <= 10 ? 2 : 1,
          `Scadenza ${fmtD(cur.end)} · svolti ${cur.done}/${cur.total} · mancano ${cur.remain}${cur.list.length > 1 ? ` · ${cur.list.length} schede` : ''}`,
          cur.end, cur.names.parts, { prog: cur });
      }
      // piano alimentare e integrazione
      const lastPlan = (rows, k, label) => {
        const r = (rows || []).filter(x => x.client_id === c.id); if (!r.length) return;
        const E = r.map(x => planEnd(x.plan || x)).filter(Boolean); if (!E.length) return;
        const end = Math.max(...E), d = (end - now) / DAY; if (d <= dOf(cfg, k) && d >= -14) add(k, d < 0 ? 3 : 2, `${label} ${d < 0 ? 'finito ' + ago(end, now) : 'finisce il ' + fmtD(end)}`, end);
      };
      lastPlan(D.mp, 'piano', 'Piano'); lastPlan(D.sp, 'integrazione', 'Protocollo');
      if (age > dOf(cfg, 'senzaprog') && !W.length && D.wk) add('senzaprog', 1, `Nessuna scheda attiva, iscritto ${ago(c.created_at, now)}`);
      if (D.mp && age > dOf(cfg, 'senzapiano') && !D.mp.some(x => x.client_id === c.id)) add('senzapiano', 1, `Nessun piano alimentare, iscritto ${ago(c.created_at, now)}`);
      const S = (D.csubs || []).filter(s => s.client_id === c.id && s.status === 'active' && s.end_date).map(s => ({ s, d: (new Date(s.end_date) - now) / DAY })).filter(x => x.d <= dOf(cfg, 'abbonamento')).sort((a, b) => a.d - b.d);
      if (S.length) add('abbonamento', S[0].d < 0 ? 3 : 2, `«${S[0].s.name}» ${S[0].d < 0 ? 'scaduto il ' : 'scade il '}${fmtD(S[0].s.end_date)}`, +new Date(S[0].s.end_date), S.slice(1).map(x => x.s.name));
      // diario: solo per chi ha un piano o l'ha già usato
      if ((dd.length || (D.mp || []).some(x => x.client_id === c.id)) && age > 3) {
        const t = dOf(cfg, 'diario'), dl = di ? (now - new Date(di + 'T12:00:00')) / DAY : age;
        if (dl >= t && dl < 60) add('diario', dl >= t * 2 ? 2 : 1, di ? `Ultimo giorno compilato: ${fmtD(di)}` : 'Mai compilato', di ? +new Date(di) : 0);
      }
      const late = (D.fasg || []).filter(f => f.client_id === c.id && f.status !== 'done' && f.due_date && (now - new Date(f.due_date + 'T23:59:59')) / DAY >= dOf(cfg, 'questionario'));
      if (late.length) add('questionario', late.length > 1 ? 2 : 1, `«${late[0].title}» da compilare entro il ${fmtD(late[0].due_date)}${late.length > 1 ? ` e altri ${late.length - 1}` : ''}`, 0, late.slice(1).map(f => f.title));
      const WI = (D.wi || []).filter(x => x.client_id === c.id).sort((a, b) => a.day < b.day ? 1 : -1);
      if (WI.length) {
        const t = dOf(cfg, 'pesate'), dl = (now - new Date(WI[0].day + 'T12:00:00')) / DAY;
        if (dl >= t && dl < 90) add('pesate', 1, `Ultima pesata ${fmtD(WI[0].day)} (${num(WI[0].kg)} kg)`, +new Date(WI[0].day));
        const pw = dOf(cfg, 'peso'), old = WI.find(x => (new Date(WI[0].day) - new Date(x.day)) / DAY >= Math.min(7, pw) && (new Date(WI[0].day) - new Date(x.day)) / DAY <= pw);
        if (old && num(old.kg) && (now - new Date(WI[0].day)) / DAY < 10) { const ch = (num(WI[0].kg) - num(old.kg)) / num(old.kg); if (Math.abs(ch) >= .03) add('peso', Math.abs(ch) >= .05 ? 3 : 2, `${ch > 0 ? '+' : ''}${(num(WI[0].kg) - num(old.kg)).toFixed(1)} kg dal ${fmtD(old.day)} (${ch > 0 ? '+' : ''}${Math.round(ch * 100)}%)`, +new Date(WI[0].day)); }
      }
      const H = (D.health || []).filter(h => h.client_id === c.id).sort((a, b) => a.day < b.day ? 1 : -1);
      if (H.length >= 10) {
        const avg = (arr, keys) => { const v = arr.map(h => hv(h.data, keys)).filter(x => x != null && x > 0); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
        const SK = ['sleepMin', 'sleep_min', 'sleep', 'sleep_h', 'sonno', 'sleepMinutes', 'total_sleep'], PK = ['steps', 'passi', 'step_count'];
        const s1 = avg(H.slice(0, 7), SK), s0 = avg(H.slice(7, 21), SK), p1 = avg(H.slice(0, 7), PK), p0 = avg(H.slice(7, 21), PK);
        if (s1 && s0 && s1 < s0 * .9) add('sonno', s1 < s0 * .8 ? 3 : 2, `Ultima settimana ${Math.round((1 - s1 / s0) * 100)}% in meno rispetto alle due precedenti`);
        // ritmo: metà del sonno nelle notti prima dei giorni liberi (sab, dom) contro quelle prima dei giorni di lavoro
        const rd = dOf(cfg, 'ritmo'), NI = H.filter(h => (now - new Date(h.day + 'T12:00:00')) / DAY <= rd).map(h => { const d = h.data || {}, a = mins(d.bedStart), b = mins(d.bedEnd); if (a == null || b == null) return null; const on = a >= 720 ? a - 1440 : a; let du = b - on; if (du <= 0) du += 1440; if (du < 120 || du > 960) return null; const wd = new Date(h.day + 'T12:00:00').getDay(); return { mid: on + du / 2, free: wd === 0 || wd === 6 }; }).filter(Boolean);
        const Wn = NI.filter(n => !n.free).map(n => n.mid), Fn = NI.filter(n => n.free).map(n => n.mid);
        if (Wn.length >= 5 && Fn.length >= 3) {
          const md = a => { const x = a.slice().sort((p, q) => p - q), k = x.length >> 1; return x.length % 2 ? x[k] : (x[k - 1] + x[k]) / 2; };
          const sdv = a => { const m = a.reduce((p, q) => p + q, 0) / a.length; return Math.sqrt(a.reduce((p, q) => p + (q - m) * (q - m), 0) / (a.length - 1)); };
          const sjl = Math.abs(md(Fn) - md(Wn)), sv = Math.sqrt(((Wn.length - 1) * sdv(Wn) ** 2 + (Fn.length - 1) * sdv(Fn) ** 2) / (Wn.length + Fn.length - 2));
          const hm = m => Math.floor(m / 60) + ' h' + (Math.round(m % 60) ? ' ' + String(Math.round(m % 60)).padStart(2, '0') : '');
          if (sjl >= 120 || sv > 90) add('ritmo', sjl >= 180 || sv > 120 ? 3 : 2, [sjl >= 120 ? `Nel weekend la metà del sonno si sposta di ${hm(sjl)}` : '', sv > 90 ? `orari che cambiano in media di ${hm(sv)} da una notte all'altra` : ''].filter(Boolean).join(', '));
        }
        if (p1 && p0 && p1 < p0 * .75) add('passi', 2, `Media ${Math.round(p1).toLocaleString('it-IT')} passi, prima ${Math.round(p0).toLocaleString('it-IT')}`);
      }
    });
    const ss = D.ss || [];
    return out.filter(s => { const st = ss.find(x => x.client_id === s.c.id && x.kind === s.k); if (!st) return true; if (st.status === 'ignored') return false; if (st.until && new Date(st.until) < now) return true; return st.status === 'done' && s.since > +new Date(st.updated_at); })
      .sort((a, b) => b.sev - a.sev || String(a.c.name).localeCompare(String(b.c.name)));
  }

  /* «Blocco X · Lower», «Blocco X · Upper 2» → titolo «Blocco X», parti [Lower, Upper 2] */
  function progNames(N) {
    N = [...new Set(N.filter(Boolean).map(String))]; if (!N.length) return { title: '', parts: [] };
    const short = t => { t = t.split(' | ')[0].trim(); return t.length > 90 ? t.slice(0, 89) + '…' : t; };
    for (const sep of [' · ', ' | ', ' - ']) {
      const sp = N.map(n => n.split(sep)); if (sp.some(s => s.length < 2)) continue;
      let pre = 0; while (sp.every(s => s.length > pre + 1 && s[pre] === sp[0][pre])) pre++;
      if (pre) return { title: short(sp[0].slice(0, pre).join(sep)), parts: N.length > 1 ? sp.map(s => s.slice(pre).join(sep)) : [] };
    }
    return N.length === 1 ? { title: short(N[0]), parts: [] } : { title: '', parts: N.map(short) };
  }

  // chiave stabile di un segnale: cambia solo se il segnale si ripresenta per un fatto nuovo
  const key = s => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `sig:${s.c.id}:${s.k}:${s.since || iso(d)}`; };

  const api = { CATS, KINDS: K, ORDER: KINDS.map(x => x[0]), SEVL, compute, cfgOf, key, progNames, planEnd, progProgress, remainColor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SIGNALS = api;
})(typeof window !== 'undefined' ? window : globalThis);
