/* Contatori delle notifiche, uguali per coach e cliente.
   Ogni sezione mette il suo numero sulla voce di menu [data-k] con uno span .ch-badge (chat, community, anamnesi, ...).
   Qui: totali dei gruppi (coach), numero sull'icona dell'app = somma delle voci, memoria "visto / tieni come nuovo"
   condivisa fra dispositivi (profiles.prefs.nbSeen) per le sezioni che non hanno una colonna letto nel database
   (Segnali, Agenda). "Tieni come nuovo" vale finché non si riapre la sezione. */
(() => {
  const dc = () => window.DC || {};
  document.head.insertAdjacentHTML('beforeend', `<style>
.tabs a{position:relative}
.tabs a .ch-badge,.cpSub a .ch-badge{position:absolute;top:2px;right:6px;margin:0;background:#e53935;color:var(--tx-onacc,#fff);font-size:10px;line-height:16px;padding:0 5px;border-radius:999px;font-weight:800}
.cpSub a{position:relative}
.cpSh .bx a .ch-badge{margin-left:auto;background:#e53935}
.nbKeep{font-size:12px;padding:4px 9px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer;min-height:30px}
.nbKeep:hover{background:var(--ice)}
[data-k].nbOff .ch-badge{display:none!important}
[data-k="notifiche"] .ch-badge{background:var(--blu,#1a73e8)!important;color:var(--tx-onacc,#fff);box-shadow:0 0 0 1.5px #fff}
.ch-badge.nbSm{font-size:9px!important;line-height:13px!important;padding:0 4px!important;margin-left:3px!important;opacity:.75;font-weight:700!important}
.tabs a .ch-badge.nbSm,.cpSub a .ch-badge.nbSm{position:absolute;top:auto;bottom:2px;right:6px;margin:0;background:#fff;color:#c62828;opacity:1;box-shadow:0 1px 3px rgba(0,0,0,.35)}
</style>`);

  /* ---------- memoria visto ---------- */
  let S = {}, uid = null, saveT = null;
  const lk = () => 'nbSeen:' + uid;
  function loadS() {
    const me = dc().me; uid = me ? me.id : null; S = {};
    if (!uid) return;
    try { S = JSON.parse(localStorage.getItem(lk()) || '{}') || {}; } catch (e) { S = {}; }
    const p = (dc().prof || {}).prefs || {};
    if (p.nbSeen && typeof p.nbSeen === 'object') Object.keys(p.nbSeen).forEach(k => { if (!(k in S) || p.nbSeen[k] > S[k]) S[k] = p.nbSeen[k]; });
  }
  function saveS() {
    if (!uid) return;
    // tengo solo gli ultimi 400 segni, per non gonfiare il profilo
    const ks = Object.keys(S); if (ks.length > 400) ks.sort((a, b) => S[a] - S[b]).slice(0, ks.length - 400).forEach(k => delete S[k]);
    try { localStorage.setItem(lk(), JSON.stringify(S)); } catch (e) {}
    clearTimeout(saveT); saveT = setTimeout(() => {
      const d = dc(); if (!d.sb || !d.me || !d.prof || d.me.id !== uid) return;
      const prefs = Object.assign({}, d.prof.prefs || {}, { nbSeen: S }); d.prof.prefs = prefs;
      d.sb.from('profiles').update({ prefs }).eq('id', uid).then(() => {}, () => {});
    }, 1500);
  }
  /* scelta del coach su cosa conta nel segnalino dei suoi clienti (letta dal profilo del coach, copia locale per l'avvio) */
  let coachBell = null;
  async function loadCoachBell() {
    const d = dc(), p = d.prof; coachBell = null; if (!d.sb || !p || p.role === 'pro' || !p.pro_id) return;
    const lkc = 'nbCoachBell:' + p.pro_id; try { coachBell = JSON.parse(localStorage.getItem(lkc) || 'null'); } catch (e) {}
    try {
      const r = await d.sb.from('profiles').select('prefs').eq('id', p.pro_id).maybeSingle(); if (r.error || !r.data) return;
      const x = ((((r.data.prefs || {}).notify || {}).cliBell || {}).x) || null;
      if (JSON.stringify(x) !== JSON.stringify(coachBell)) { coachBell = x; try { localStorage.setItem(lkc, JSON.stringify(x)); } catch (e) {} if (window.NB) NB.resync(); }
    } catch (e) {}
  }
  addEventListener('dc-auth', () => { loadCoachBell(); });
  const keep = {}; // sezione -> Set di chiavi tenute come nuove fino alla prossima apertura
  addEventListener('hashchange', () => { const k = location.hash.slice(1); if (keep[k]) keep[k].clear(); });
  addEventListener('dc-auth', () => { loadS(); tick(); });

  /* r175 watermark Notifiche principali (Davide 2026-12-18): aprire Notifiche azzera il numero;
     «Segna come non lette» rimette in blocco lo snapshot (es. 12), le nuove successive si sommano.
     Persistente per utente: localStorage + profiles.prefs.notify.bellSeen (dispositivi).
     Mini separate: si azzerano aprendo la scheda Mini (mini.js), qui non toccate. */
  let bellSeen = null, bellSaveT = null;
  const bellKey = () => 'nbBellSeen:' + uid;
  function loadBell() {
    bellSeen = null; if (!uid) return;
    try { bellSeen = JSON.parse(localStorage.getItem(bellKey()) || 'null'); } catch (e) {}
    const p = (((dc().prof || {}).prefs || {}).notify || {}).bellSeen;
    if (p && (!bellSeen || (p.at || 0) > (bellSeen.at || 0))) bellSeen = p;
  }
  function saveBell() {
    if (!uid || !bellSeen) return;
    try { localStorage.setItem(bellKey(), JSON.stringify(bellSeen)); } catch (e) {}
    clearTimeout(bellSaveT); bellSaveT = setTimeout(() => {
      const d = dc(); if (!d.sb || !d.me || !d.prof || d.me.id !== uid) return;
      const notify = Object.assign({}, (d.prof.prefs || {}).notify || {}, { bellSeen });
      const prefs = Object.assign({}, d.prof.prefs || {}, { notify }); d.prof.prefs = prefs;
      d.sb.from('profiles').update({ prefs }).eq('id', uid).then(() => {}, () => {});
    }, 800);
  }
  addEventListener('dc-auth', () => { loadBell(); if (location.hash === '#notifiche') setTimeout(() => NB.openNotifiche(), 600); });
  /* r305 (Davide 24/12, un cliente: 51 sul segnalino e 2 notifiche dentro).
     1) Le notifiche non risultavano mai lette: l'app chiamava notifications_read, che nel database non c'è, e l'errore passava in silenzio.
        Ora read_at si scrive direttamente sulla riga (permesso già previsto per le proprie notifiche).
     2) Lato cliente il numero conta le notifiche arrivate dopo l'ultima apertura della campanella (bellSeen.ts), la stessa regola
        che la funzione push usa per il numero sull'icona del telefono. */
  let cliRows = null;   // [{created_at}] non lette del cliente
  let pendingOpen = false; // Notifiche aperta prima che i conteggi fossero pronti: si azzera appena arrivano
  const cliNew = () => { const from = Date.parse(bellSeen.ts || '') || bellSeen.at || 0; return cliRows.filter(n => Date.parse(n.created_at) > from).length; };
  const miniNow = () => { try { return NB.miniCount ? (+NB.miniCount() || 0) : NB.extra && NB.inBell('mini') ? (+NB.extra() || 0) : 0; } catch (e) { return 0; } };
  const extraNow = from => { try { return NB.extra && NB.inBell('mini') ? (+NB.extra(from) || 0) : 0; } catch (e) { return 0; } };
  /* r354 (Davide 28/12: «clicco il segnalino e devono scomparire tutte, non deve più apparire a meno che non le segno come non lette»).
     La soglia era solo una quantità: se all'avvio un conteggio arrivava in ritardo la soglia scendeva, e le notifiche già viste tornavano nel numero.
     Ora l'apertura salva anche fin dove si era arrivati (ts, orario del server): il numero non supera mai le notifiche davvero arrivate dopo.
     Le sezioni senza una riga in Notifiche (Segnali, Dashboard…) non hanno un orario: per loro vale quanto contavano all'apertura (und). */
  let proRows = null, absorb = 0; // proRows: [{url,ref,type,created_at}] non lette del professionista
  const DATED = new Set(['messaggi', 'community', 'anamnesi', 'allenamento', 'agenda', 'clienti', 'idee', 'mappa', 'piani', 'abbonamento', 'dispositivi', 'automazioni', 'progressi']);
  const newest = () => [(proRows || [])[0], ...NB.exNotes, NB.msgLast && { created_at: NB.msgLast }].filter(Boolean).reduce((a, n) => Date.parse(n.created_at) > Date.parse(a || 0) ? n.created_at : a, '');
  function undated() { const side = document.getElementById('side'); if (!side) return 0; const s = new Set(); side.querySelectorAll('a[data-k]').forEach(a => { const k = a.dataset.k; if (k !== 'notifiche' && !DATED.has(k) && NB.inBell(k)) s.add(k); }); return [...s].reduce((t, k) => t + NB.count(k), 0); }
  const after = () => { const t = Date.parse(bellSeen.ts), f = n => !n.read_at && Date.parse(n.created_at) > t; return proRows.filter(f).length + NB.exNotes.filter(f).length + (NB.msgDates || []).filter(d => Date.parse(d) > t).length; };
  const cap = n => !bellSeen || !bellSeen.ts || !proRows ? n : Math.min(n, after() + Math.max(0, undated() - (bellSeen.und || 0)));
  // aperta prima che i conteggi fossero pronti e poi app chiusa: alla riapertura si completa (entro 10 minuti)
  const pendKey = () => 'nbPend:' + uid, setPend = on => { pendingOpen = on; try { on ? localStorage.setItem(pendKey(), Date.now()) : localStorage.removeItem(pendKey()); } catch (e) {} };
  // soglia salvata prima di r329: non comprendeva pasti, misure, foto e report. Quelli già arrivati allora non devono risultare nuovi
  const legacy = () => bellSeen && !bellSeen.cen && bellSeen.at ? NB.centerUnread(bellSeen.at) : 0;
  const lastSet = {}; // ultimo numero impostato per sezione: se la barra si ridisegna e perde i badge, il conteggio resta
  const NB = window.NB = {
    seen: k => { if (!uid) loadS(); return !!S[k]; },
    // segna viste le chiavi (salta quelle tenute come nuove)
    see(keys, scope) {
      if (!uid) loadS(); if (!uid) return; const K = keep[scope]; let ch = false; const t = Date.now();
      keys.forEach(k => { if (!S[k] && !(K && K.has(k))) { S[k] = t; ch = true; } });
      if (ch) saveS();
    },
    keepNew(k, scope) { if (!uid) loadS(); delete S[k]; (keep[scope] = keep[scope] || new Set()).add(k); saveS(); },
    // numero su una voce di menu (per le sezioni senza un loro contatore)
    set(k, n) {
      lastSet[k] = n;
      const LAB={messaggi:'Messaggi da leggere',notifiche:'Notifiche per te da vedere',community:'Post Community nuovi',piani:'Avvisi sui piani',allenamento:'Allenamenti da vedere',anamnesi:'Questionari da leggere',oggi:'Novità Dashboard',agenda:'Appuntamenti da confermare',segnali:'Segnali nuovi',clienti:'Novità clienti',idee:'Idee e risposte nuove'};
      document.querySelectorAll(`[data-k="${k}"]`).forEach(a => {
        let b = a.querySelector('.nb-x');
        const pr0 = k === 'notifiche' ? NB.pair(k) : null; // r161: mini presenti => piccolo resta anche se totale rosso = 0
        if (!n && !(pr0 && (pr0.big || pr0.small))) { b && b.remove(); const s0 = a.querySelector('.nbSm'); s0 && s0.remove(); return; }
        if (!b) { b = document.createElement('span'); b.className = 'ch-badge nb-x'; a.appendChild(b); }
        // Notifiche (Davide 2026-12-17): grande = principali, piccolo = mini
        const pr = k === 'notifiche' ? NB.pair(k) : null;
        const big = pr ? pr.big : n;
        const bigT = big > 99 ? '99+' : String(big); b.title=(LAB[k]||k)+': '+big; b.setAttribute('aria-label',b.title); if (big) { if (b.textContent !== bigT) b.textContent = bigT; b.style.display = ''; } else b.style.display = 'none';
        let s = a.querySelector('.nbSm');
        if (pr && pr.small) { if (!s) { s = document.createElement('span'); s.className = 'ch-badge nbSm'; a.appendChild(s); } const smT = pr.small > 99 ? '99+' : String(pr.small); if (s.textContent !== smT) s.textContent = smT; }
        else if (s) s.remove();
      });
    },
    // Coppia grande/piccolo (Davide 2026-12-17): messaggi = persone/totale, notifiche = principali/mini
    pair(k) {
      if (k === 'messaggi') { const p = NB.msgPair; if (p && (p.people || p.total)) return { big: p.people || 0, small: p.total || 0 };
        const a = document.querySelector('#side a[data-k="messaggi"]');
        const rd = s => { const e = a && a.querySelector(s); return e ? (parseInt(e.textContent, 10) || 0) : 0; };
        const big = rd('.ch-nb'), small = rd('.nbSm');
        return { big: big || (small ? 1 : 0), small }; }
      if (k === 'notifiche') {
        let miniBell = 0, miniAll = 0;
        try { miniBell = NB.extra && NB.inBell('mini') ? (+NB.extra() || 0) : 0; } catch (e) {}
        try { miniAll = NB.miniCount ? (+NB.miniCount() || 0) : miniBell; } catch (e) {}
        // r163: UNA sola definizione di principali = totale segnalino (somma voci inBell, come pagina Notifiche)
        // meno le mini se contano nel segnalino. Prima il grande contava le righe non lette della tabella
        // notifications (88) mentre la pagina dichiarava il totale segnalino (28): numeri diversi, stessa icona.
        const raw = NB.rawBig();
        const big = NB.effBig(raw);
        const isCli = ((dc().prof || {}).role) !== 'pro';
        if (pendingOpen) return { big: 0, small: 0 };
        return { big, small: isCli || !NB.inBell('mini') /* r354: mini tolte dal segnalino: il loro numero resta sulla scheda Mini notifiche, non sulla campanella */ ? 0 : bellSeen && bellSeen.mAt ? NB.miniCount ? +NB.miniCount(bellSeen.mAt) || 0 : 0 : Math.max(0, miniAll - ((bellSeen && bellSeen.mini) || 0)) }; // aprire Notifiche toglie anche il numero piccolo; torna con le mini nuove
      }
      return { big: NB.count(k), small: 0 };
    },
    // sezioni che il coach ha tolto dal numero rosso (Notifiche > Numero rosso); di base contano tutte
    off: k => { const b = ((((dc().prof || {}).prefs || {}).notify || {}).badge || {}).sections || {}; return b[k] === false; },
    // numero letto dalla barra laterale (sempre presente, anche quando la voce è nascosta in un gruppo); raw = anche se escluso
    count(k, raw) {
      if (!raw && NB.off(k)) return 0;
      if (k === 'messaggi' && NB.msgPair) return NB.msgPair.total || 0; // totale interno invariato (gruppi/icona app)
      const side = document.getElementById('side'); const a = side && side.querySelector(`a[data-k="${k}"]`);
      if (a && !a.hidden) { const dom = [...a.querySelectorAll('.ch-badge:not(.nbSm)')].reduce((s, b) => s + (parseInt(b.textContent, 10) || 0), 0); if (dom) return dom; }
      return lastSet[k] || 0; // badge perso nel ridisegno della barra: vale l'ultimo conteggio vero
    },
    /* Segnalino = totale su campanella, voce Notifiche e icona dell'app. Ogni sezione (e le mini notifiche, chiave 'mini')
       può restarne fuori pur tenendo il suo numero sulla propria voce. Professionista: prefs.notify.bell.x {k:false}.
       Cliente: decide il suo coach (prefs.notify.cliBell.x sul profilo del coach); una scelta del cliente stesso, se c'è, vince. */
    inBell(k) {
      const p = dc().prof || {}, own = ((((p.prefs || {}).notify || {}).bell || {}).x) || {};
      if (own[k] === false) return false; if (own[k] === true) return true;
      if (p.role !== 'pro' && coachBell && coachBell[k] === false) return false;
      return true;
    },
    rawTotal() {
      const side = document.getElementById('side'); if (!side) return 0; const seen = new Set();
      let x = 0; try { x = NB.extra && NB.inBell('mini') ? (+NB.extra() || 0) : 0; } catch (e) {}
      if (NB.inBell('attivita')) x += NB.actUnread(); // attività dei clienti: contano qui, non hanno una voce di menu propria
      x += NB.centerUnread(); // pasti, misure, foto e altri avvisi senza un numero proprio nel menu
      return x + [...side.querySelectorAll('a[data-k]')].reduce((s, a) => { const k = a.dataset.k; if (seen.has(k) || k === 'notifiche') return s; seen.add(k); return NB.inBell(k) ? s + NB.count(k) : s; }, 0);
    },
    rawBig() {
      if (((dc().prof || {}).role) !== 'pro' && dc().prof) return NB.ready ? (NB.clientNotif || 0) : (NB.cachedBig || 0);
      let miniBell = 0; try { miniBell = NB.extra && NB.inBell('mini') ? (+NB.extra() || 0) : 0; } catch (e) {}
      const tot = NB.rawTotal();
      return tot ? Math.max(0, tot - miniBell) : (NB.ready ? 0 : (NB.cachedBig || 0));
    },
    effBig(raw) {
      raw = Math.max(0, raw - legacy());
      /* r222 cliente (Davide 19/12): aprire la campanella azzera il numero (soglia bellSeen.base come il pro);
         le righe restano «Da vedere» nella lista. «Segna come non lette» / «Non letta» rimettono il numero reale (clientUnread: base 0). */
      if (!bellSeen) return raw;
      if (((dc().prof || {}).role) !== 'pro' && dc().prof) return bellSeen.restored || !NB.ready || !cliRows ? Math.max(0, raw - (bellSeen.base || 0)) : cliNew();
      const df = raw - (bellSeen.base || 0), plus = df > 0 ? cap(df) : df;
      return Math.max(0, bellSeen.restored ? (bellSeen.snap || 0) + plus : plus);
    },
    bellSnap() { return bellSeen ? { snap: bellSeen.snap || 0, restored: !!bellSeen.restored, eff: NB.effBig(NB.rawBig()) } : { snap: 0, restored: false, eff: NB.rawBig() }; },
    openNotifiche() {
      if (!uid) loadS(); if (!uid) return;
      if (!NB.dataReady()) { setPend(true); NB.resync(); if (!NB.ready) return; } // conteggi ancora parziali: si completa in settleOpen
      loadBell();
      const raw = NB.rawBig(), eff = NB.effBig(raw);
      const mini = miniNow(), extra = extraNow();
      const pro = ((dc().prof || {}).role) === 'pro', mark = pro ? { ts: newest() || (bellSeen && bellSeen.ts) || '', und: undated(), mAt: Math.max(Date.now(), (window.MINI && MINI.lastAt && MINI.lastAt()) || 0) } : {}; /* mAt: mini viste fin qui */ if (pro) { absorb = Date.now() + 4000; NB.notifySync(); }
      if (!eff && bellSeen && !bellSeen.restored && mini <= (bellSeen.mini || 0) && extra <= (bellSeen.extra || 0)) { // già azzerato: snapshot resta per «Segna come non lette», si aggiorna solo fin dove si è visto
        if (pro && (bellSeen.ts !== mark.ts || bellSeen.und !== mark.und || raw > (bellSeen.base || 0) || !bellSeen.mAt || extraNow(bellSeen.mAt) || (NB.miniCount && NB.miniCount(bellSeen.mAt)))) { bellSeen = Object.assign({}, bellSeen, mark, { at: Date.now(), base: raw }); saveBell(); NB.resync(); }
        return; }
      bellSeen = { at: Date.now(), base: raw, snap: eff || (bellSeen && !bellSeen.restored && bellSeen.snap) || 0, restored: false, mini, extra, cen: 1, ...mark };
      if (cliRows && cliRows.length) bellSeen.ts = cliRows[0].created_at; // orario del server: non dipende dall'orologio del telefono
      saveBell(); NB.resync();
      dispatchEvent(new CustomEvent('dc-nb-open'));
    },
    clientUnread(n) { NB.clientNotif = Math.max(0, +n || 0); NB.ready = true; if (uid) { bellSeen = { at: Date.now(), base: 0, snap: NB.clientNotif, restored: true }; saveBell(); } NB.resync(); },
    restoreNotifiche() {
      if (!uid || !bellSeen || bellSeen.restored || !(bellSeen.snap > 0)) return false;
      bellSeen = Object.assign({}, bellSeen, { at: Date.now(), restored: true });
      saveBell(); NB.resync();
      dispatchEvent(new CustomEvent('dc-nb-open'));
      return true;
    },
    total() {
      if (pendingOpen) return 0;
      return NB.effBig(NB.rawBig()) + (bellSeen && bellSeen.mAt ? extraNow(bellSeen.mAt) : Math.max(0, extraNow() - ((bellSeen && bellSeen.extra) || 0)));
    },
    // attività dei clienti (a mano o da Garmin, telefono e altri dispositivi): righe del centro notifiche, con lo stato letta/non letta vero
    acts: [], actUnread: () => ((dc().prof || {}).role) === 'pro' ? NB.acts.filter(n => !n.read_at).length : 0,
    /* r329 (Davide 25/12: push del pranzo di un cliente arrivata, ma niente in Notifiche): tutte le righe del centro notifiche degli
       ultimi 30 giorni, di ogni tipo. notif.js mostra quelle che non hanno già una voce propria; un pasto scritto in più volte è una voce sola. */
    center: [], exNotes: [],
    centerGroups() {
      const by = new Map();
      NB.center.forEach(n => { const k = n.type === 'diary' ? 'd|' + n.url + '|' + n.title : 'n|' + n.id; const g = by.get(k); if (g) { g.ids.push(n.id); g.times++; if (!n.read_at) g.unread = true; } else by.set(k, { n, ids: [n.id], times: 1, unread: !n.read_at }); });
      return [...by.values()];
    },
    // chiave del segnalino per gli avvisi che non hanno già un numero nella barra laterale ('' = già contati altrove)
    centerKey(n) {
      if (['diary', 'progress', 'photos'].includes(n.type)) return 'diario';
      const h = String(n.url || '').split('#')[1] || '', k = h.split(/[?&]/)[0];
      return k === 'dave-report' || (h !== k && ['nutrizione', 'integrazione', 'progressi', 'abbonamento', 'dispositivi', 'automazioni'].includes(k)) ? k : '';
    },
    centerUnread(until) { return ((dc().prof || {}).role) !== 'pro' ? 0 : NB.centerGroups().filter(g => { const k = g.unread && NB.centerKey(g.n); return k && NB.inBell(k) && (!until || Date.parse(g.n.created_at) <= until); }).length; },
    /* segna lette: ids = elenco, null = tutte. Restituisce true se riuscito */
    async markRead(ids) {
      const { sb, me } = dc(); if (!sb || !me || (ids && !ids.length)) return false;
      const at = new Date().toISOString();
      let q = sb.from('notifications').update({ read_at: at }).eq('user_id', me.id).is('read_at', null); if (ids) q = q.in('id', ids);
      const r = await q.then(x => x, e => ({ error: e })); if (r && r.error) { console.warn('notifiche non segnate lette', r.error.message || r.error); return false; }
      new Set([...NB.acts, ...NB.center]).forEach(n => { if (!n.read_at && (!ids || ids.includes(n.id))) n.read_at = at; });
      NB.notifySync(); return true;
    },
    // notifica aperta da push, icona o campanella: tag come nell'indirizzo (n=act-12), ref come nella riga (act:12)
    async markOpened(tag, ref) {
      const { sb, me } = dc(); if (!sb || !me || (!tag && !ref)) return;
      let q = sb.from('notifications').select('id').eq('user_id', me.id).is('read_at', null);
      q = tag ? q.like('url', '%n=' + encodeURIComponent(tag)) : q.eq('ref', ref);
      const { data } = await q.limit(200); await NB.markRead((data || []).map(x => x.id));
    }
  };

  /* ---------- contatore dal centro notifiche ----------
     Le sezioni senza un contatore proprio (clienti, mappa, piani, abbonamento, dispositivi, ...)
     prendono il numero dalle notifiche non lette con la loro destinazione: così ogni voce di menu
     con elementi non letti mostra il numeretto, aggiornato in tempo reale, e si azzera aprendo la sezione. */
  const LIVE = new Set(['messaggi', 'community', 'anamnesi', 'bacheca', 'segnali', 'agenda']);
  const genSecs = () => {
    const pro = ((dc().prof || {}).role) === 'pro';
    const base = ['mappa', 'piani', 'nutrizione', 'integrazione', 'progressi', 'checkin', 'coach', 'abbonamento', 'dispositivi', 'archivio', 'automazioni', 'vetrina', 'modelli', 'oggi'];
    if (!pro) base.push('allenamento', 'clienti');
    if (!(window.FEEDBACK && window.FEEDBACK.ready)) base.push('idee');
    return base;
  };
  let genT = null;
  NB.notifySync = () => { clearTimeout(genT); genT = setTimeout(genSync, 250); };
  /* r347 (Tiziano 27/12): i promemoria di acqua e integratori dei giorni passati non sono più cose da fare: stanno tra gli scaduti, con il loro
     numero, e non nel numero rosso. Stessa regola nella funzione push per il numero sull'icona. */
  const past = ref => { const o = /^rem:\d+:(\d{4}-\d\d-\d\d):/.exec(ref || ''); return !!o && o[1] < new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }); }; // qui e non in remocc.js: con la rete lenta il conto parte prima che quel file arrivi
  const live = L => L.filter(n => !past(n.ref) && !(window.REMOCC && REMOCC.closed(n.ref)) && !(answered[n.ref] > Date.now() - 15000));
  const answered = {}; // appena risposte qui: fuori dal numero subito, anche se la lettura arriva prima della scrittura
  NB.answered = ref => { answered[ref] = Date.now(); if (((dc().prof || {}).role) !== 'pro' && cliRows) { cliRows = live(cliRows); NB.clientNotif = cliRows.length; NB.resync(); NB.set('notifiche', NB.total()); dispatchEvent(new CustomEvent('dc-nb', { detail: { total: NB.total() } })); } NB.notifySync(); setTimeout(() => NB.notifySync(), 2500); };
  NB.unanswered = ref => { delete answered[ref]; NB.notifySync(); };
  async function genSync() {
    const { sb, me } = dc(); if (!sb || !me) return;
    const { data: all, error } = await sb.from('notifications').select('url,ref,type,created_at').eq('user_id', me.id).is('read_at', null).order('created_at', { ascending: false }).limit(500);
    if (error) { setTimeout(() => NB.notifySync(), 3000); return; }
    const data = live(all || []);
    if (((dc().prof || {}).role) === 'pro') {
      const from = new Date(Date.now() - 30 * 864e5).toISOString();
      // i messaggi restano fuori: hanno la loro voce per conversazione
      const [a, e] = await Promise.all([sb.from('notifications').select('id,type,title,body,url,ref,read_at,created_at').eq('user_id', me.id).neq('type', 'message').gte('created_at', from).order('created_at', { ascending: false }).limit(400),
        sb.from('exercise_notes').select('id,client_id,exercise_id,sender,body,file_type,created_at,read_at').eq('pro_id', me.id).neq('sender', me.id).gte('created_at', from).order('created_at', { ascending: false }).limit(200)]);
      if (!dc().me || dc().me.id !== me.id) return;
      const s0 = JSON.stringify([NB.center, NB.exNotes]);
      if (!a.error) { NB.center = (a.data || []).filter(n => n.type !== 'message'); NB.acts = NB.center.filter(n => /^act:/.test(n.ref || '')).slice(0, 60); }
      if (!e.error) NB.exNotes = (e.data || []).filter(n => n.sender !== me.id);
      if (JSON.stringify([NB.center, NB.exNotes]) !== s0) lastSig = '';
      proRows = data.filter(n => n.type !== 'message' && !/^msg:/.test(n.ref || '')); // i messaggi si contano dalla chat
      if (absorb > Date.now() && bellSeen && !bellSeen.restored) { const n = newest(); if (n && !(Date.parse(bellSeen.ts) >= Date.parse(n))) { bellSeen = Object.assign({}, bellSeen, { ts: n }); saveBell(); } } // arrivate mentre si apriva: viste anche loro
      absorb = 0;
    } else cliRows = data || [];
    if (!dc().me || dc().me.id !== me.id) return;
    NB.ready = true; NB.clientNotif = (data || []).length; // r213 notifiche cliente = solo righe indirizzate a lui: da qui il badge segue solo i numeri reali
    const cnt = {};
    (data || []).forEach(n => { const k = String(n.url || '').split('#')[1]; if (k) cnt[k] = (cnt[k] || 0) + 1; });
    genSecs().forEach(k => { if (!LIVE.has(k)) NB.set(k, cnt[k] || 0); });
    tick();
  }
  // aprire una sezione segna lette le sue notifiche: il numeretto si azzera
  // (non per Oggi: è la pagina iniziale, passarci non vuol dire aver aperto i suoi avvisi)
  NB.readSection = async (k, force) => {
    const { sb, me } = dc(); if (!sb || !me || !k || k === 'oggi') return;
    if (LIVE.has(k) && !force) return;
    const { data } = await sb.from('notifications').select('id,url').eq('user_id', me.id).is('read_at', null).like('url', '/#' + k + '%').limit(500);
    // r329: passare dall'elenco Clienti non vuol dire aver visto il pasto o le misure di un cliente: quelle restano da vedere finché non si aprono
    const one = ((dc().prof || {}).role) === 'pro' && k === 'clienti' ? x => !/[?&]n=/.test(x.url || '') : () => true;
    const ids = (data || []).filter(one).map(x => x.id); if (!ids.length) return;
    await NB.markRead(ids);
  };
  let rtNb = null;
  addEventListener('dc-auth', () => {
    const { sb, me } = dc(); if (!sb || !me) return;
    NB.notifySync();
    if (!rtNb) rtNb = sb.channel('nb-notif-' + me.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` }, () => NB.notifySync())
      .subscribe();
  });
  addEventListener('hashchange', () => { const k = location.hash.slice(1);
    if (k === 'notifiche') setTimeout(() => { if (location.hash === '#notifiche' && !document.hidden) NB.openNotifiche(); }, 350);
    setTimeout(() => { if (location.hash === '#' + k && !document.hidden) NB.readSection(k); }, 900); });

  /* ---------- numero sull'icona dell'app ---------- */
  let last = -1, lastSig = '', tT = null;
  NB.resync = () => { last = -1; lastSig = ''; tick(); };
  NB.poke = () => tick(); // ricontrolla i numeri senza forzare (mini notifiche)
  function tick() { clearTimeout(tT); tT = setTimeout(sync, 400); }
  // Messaggi: conteggi veri dal database (persone/totale), senza dover aprire la chat:
  // prima arrivavano solo da chat.js dopo il caricamento contatti, e con la barra ridisegnata sparivano.
  function paintMsg() {
    const p = NB.msgPair; if (!p) return;
    document.querySelectorAll('[data-k="messaggi"]').forEach(a => {
      let b = a.querySelector('.ch-nb'), s = a.querySelector('.nbSm');
      if (!p.total) { b && b.remove(); s && s.remove(); return; }
      if (!b) { b = document.createElement('span'); b.className = 'ch-badge ch-nb'; a.appendChild(b); }
      const pT = p.people > 99 ? '99+' : String(p.people || 1); if (b.textContent !== pT) b.textContent = pT;
      if (!s) { s = document.createElement('span'); s.className = 'ch-badge nbSm'; a.appendChild(s); }
      const nT = p.total > 99 ? '99+' : String(p.total); if (s.textContent !== nT) s.textContent = nT;
    });
  }
  let msgT = null, rtMsg = null;
  // r162: ultimi conteggi noti dipinti subito all'apertura, poi aggiornati dal DB
  let badgeUid = null;
  const loadBadgeCache = () => { const me = dc().me; const id = me ? me.id : null; if (id === badgeUid) return; badgeUid = id;
    NB.msgPair = null; NB.cachedBig = null; NB.clientNotif = 0; NB.ready = false; cliRows = null; proRows = null; absorb = 0; NB.msgDates = []; NB.msgLast = ''; NB.acts = []; NB.center = []; NB.exNotes = []; pendingOpen = false; try { if (id && Date.now() - (+localStorage.getItem('nbPend:' + id) || 0) < 6e5) pendingOpen = true; } catch (e) {} Object.keys(lastSet).forEach(k => delete lastSet[k]);
    document.querySelectorAll('.ch-badge,.nbSm').forEach(b => b.remove()); // r213 numeri dell'altro account mai ereditati
    if (!id) return;
    try { const c = JSON.parse(localStorage.getItem('dc-badge-cache:' + id) || 'null'); if (c && c.msg) NB.msgPair = c.msg; if (c && c.pr != null) NB.cachedBig = c.pr; } catch (e) {} };
  const saveBadgeCache = () => { const me = dc().me; if (!me) return; try { localStorage.setItem('dc-badge-cache:' + me.id, JSON.stringify({ msg: NB.msgPair || null, pr: NB.cachedBig != null ? NB.cachedBig : null })); } catch (e) {} };
  addEventListener('dc-auth', loadBadgeCache);
  async function msgSync() {
    const { sb, me, prof } = dc(); if (!sb || !me || !prof) return;
    let q = sb.from('messages').select('client_id,pro_id,created_at').is('read_at', null).neq('sender', me.id).limit(1000);
    q = prof.role === 'pro' ? q.eq('pro_id', me.id) : q.eq('client_id', me.id);
    const { data, error } = await q; if (error || !data) { setTimeout(() => NB.msgSync(), 3000); return; } // r161: riprova, badge mai assenti per un timeout
    const key = prof.role === 'pro' ? 'client_id' : 'pro_id';
    NB.msgDates = data.map(m => m.created_at).filter(Boolean); NB.msgLast = NB.msgDates.reduce((a, d) => Date.parse(d) > Date.parse(a || 0) ? d : a, NB.msgLast || '');
    NB.msgPair = { people: new Set(data.map(m => m[key])).size, total: data.length }; saveBadgeCache();
    paintMsg(); tick();
    if (!data.length && location.hash === '#messaggi' && !document.hidden) NB.readSection('messaggi', true); // chat lette tutte: anche i loro avvisi sono visti
  }
  NB.msgSync = () => { clearTimeout(msgT); msgT = setTimeout(msgSync, 250); };
  addEventListener('dc-auth', () => {
    NB.msgSync();
    const { sb, me } = dc(); if (!sb || !me || rtMsg) return;
    const prof = dc().prof || {}; const col = prof.role === 'pro' ? 'pro_id' : 'client_id';
    rtMsg = sb.channel('nb-msg-' + me.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: col + '=eq.' + me.id }, () => NB.msgSync())
      .subscribe();
  });
  setInterval(() => { if (!document.hidden) NB.msgSync(); }, 120000); // r175 realtime resta la via fresca
  function sync() {
    paintMsg();
    Object.keys(lastSet).forEach(k => { if (k !== 'notifiche' && lastSet[k]) NB.set(k, lastSet[k]); }); // badge rimessi dopo ridisegno barra/menu
    document.querySelectorAll('[data-k]').forEach(a => { const o = NB.off(a.dataset.k); if (a.classList.contains('nbOff') !== o) a.classList.toggle('nbOff', o); });
    settleOpen(); bellFollow();
    const n = NB.total();
    if (n || NB.ready) { NB.cachedBig = NB.rawBig(); saveBadgeCache(); } // r175 cache grezza: watermark applicato sopra // principali persistenti subito alla prossima apertura
    NB.set('notifiche', n);
    // avvisa le altre parti (pagina Notifiche, campanella, gruppi) solo se un numero è cambiato davvero:
    // prima partiva a ogni giro e la pagina Notifiche si ridisegnava ogni 400 ms (la casella Cerca spariva e ricompariva, la pagina saliva e scendeva)
    const side = document.getElementById('side');
    const sig = n + '|' + (side ? [...side.querySelectorAll('a[data-k]')].map(a => a.dataset.k + ':' + NB.count(a.dataset.k, true) + (a.hidden ? 'h' : '') + (a.classList.contains('nbOff') ? 'o' : '')).join(',') + '|' + side.childElementCount + ':' + side.querySelectorAll('.n,.ch-badge,.pshBd').length : ''); // anche la struttura: se la barra si ridisegna, i numeri dei gruppi vanno rimessi
    if (sig !== lastSig) { lastSig = sig; dispatchEvent(new CustomEvent('dc-nb', { detail: { total: n } })); }
    if (n === last) return; last = n;
    try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {}
    // app Android con un altro account aperto sul telefono del professionista: il numero sull'icona resta quello del profilo pro (push_keep)
    try { if (window.ReactNativeWebView && !(window.DCPUSH && DCPUSH.keepOther && DCPUSH.keepOther())) window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'badge', n })); } catch (e) {}
    const { sb, me } = dc();
    // il server riparte da questo numero quando arriva una nuova notifica push
    if (sb && me) sb.rpc('push_seen', { n }).then(r => { if (r && r.error) sb.rpc('push_seen').then(() => {}, () => {}); }, () => {});
  }
  /* r215 (Davide 19/12: il segnalino mostrava solo le mini). La soglia salvata all'apertura di Notifiche (bellSeen.base)
     non scendeva mai: aprendo messaggi, questionari, allenamenti il totale calava sotto la soglia e le notifiche nuove
     non aperte restavano nascoste finché non si tornava sopra (base 59 nel profilo di Davide: numero grande sempre 0).
     Ora la soglia segue il totale quando scende, così ogni notifica nuova non aperta si somma subito.
     Solo con i dati caricati davvero (niente conteggi parziali all'avvio) e dopo 2 letture uguali. */
  let cpReadyAt = 0, lowRaw = null;
  addEventListener('dc-cp-loaded', () => { if (!cpReadyAt) cpReadyAt = Date.now(); });
  addEventListener('dc-auth', () => { cpReadyAt = 0; lowRaw = null; });
  NB.dataReady = () => { if (!NB.ready) return false; if (((dc().prof || {}).role) !== 'pro') return true; return !!cpReadyAt && Date.now() - cpReadyAt > 3000; };
  function settleOpen() { if (pendingOpen && NB.dataReady()) { setPend(false); NB.openNotifiche(); } }
  // la campanella azzera anche se si è già dentro Notifiche (nessun cambio di sezione)
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-mt="notifiche"],[data-st="notifiche"],a[data-k="notifiche"],a[href="#notifiche"]'); if (b && location.hash === '#notifiche') NB.openNotifiche(); });
  function bellFollow() {
    if (bellSeen && NB.ready && ((bellSeen.mini || 0) > miniNow() || (bellSeen.extra || 0) > extraNow())) bellSeen = Object.assign({}, bellSeen, { mini: Math.min(bellSeen.mini || 0, miniNow()), extra: Math.min(bellSeen.extra || 0, extraNow()) }); // mini viste o giorno nuovo: la soglia scende
    if (!bellSeen || !NB.dataReady()) { lowRaw = null; return; }
    const raw = Math.max(0, NB.rawBig() - legacy());
    if (raw >= (bellSeen.base || 0)) { lowRaw = null; return; }
    if (lowRaw !== raw) { lowRaw = raw; setTimeout(tick, 1500); return; } // conferma alla lettura successiva
    bellSeen = Object.assign({}, bellSeen, { base: raw }); lowRaw = null; saveBell();
  }
  NB._bellFollow = bellFollow; NB._bell = () => bellSeen;
  function watch() {
    const side = document.getElementById('side'); if (!side) return setTimeout(watch, 300);
    new MutationObserver(tick).observe(side, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    tick();
  }
  watch();
  // r161: barra in basso, fisarmonica e menu si ridisegnano perdendo i badge: rimettiti ogni 2 s
  // (paintMsg/NB.set toccano il DOM solo se il numero cambia o manca) e riconta senza aprire le sezioni.
  setInterval(() => { if (document.hidden) return; paintMsg(); settleOpen(); bellFollow(); /* r297al: non dipende più dai ridisegni a vuoto della barra */ const pr = NB.pair('notifiche'); if (pr.big || pr.small) NB.set('notifiche', NB.total()); }, 2000);
  setInterval(() => { if (!document.hidden) NB.notifySync(); }, 120000);
  addEventListener('dc-rest-revalidated', e => { const t = e.detail && e.detail.table; if (t === 'messages') NB.msgSync(); if (t === 'notifications') NB.notifySync(); });
})();
