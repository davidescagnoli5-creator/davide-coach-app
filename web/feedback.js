/* Idee e segnalazioni (sezione #idee, per clienti e coach): Proposte, Implementazioni (nuove funzioni), Correzioni e bug.
   Ogni segnalazione può avere testo, foto, video con audio, note vocali registrate e file audio, e dentro ha una conversazione
   tra chi l'ha aperta e l'amministratore (push_cfg.admin_id). Notifiche push: nuova segnalazione e messaggi dell'utente → amministratore;
   stato, risposta e messaggi dell'amministratore → autore. Tabelle feedback, feedback_msgs; allegati nel bucket privato "feedback".
   Bacheca pubblica (supabase/feedback_board.sql): tutti vedono in tempo reale feedback_pub (titolo, testo, categoria, area, lato
   cliente/professionista, stato, voti, commenti; nome solo se l'autore non ha scelto l'anonimato), votano +1/-1 (feedback_votes),
   commentano (feedback_comments → copia feedback_pub_comments). Classifica totale e per categoria/area/lato: in pagina e con
   window.FEEDBACK.ranking({kind, area, side, open, limit}) → rpc feedback_ranking, pensata anche per l'assistente AI. */
(() => {
  const $ = id => document.getElementById(id);
  const box = $('fbBox'); if (!box) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 3500); } };
  const K = [['idea', 'Proposte', 'Un\'idea per migliorare qualcosa che c\'è già'], ['feature', 'Implementazioni', 'Una funzione nuova che manca'], ['bug', 'Correzioni e bug', 'Qualcosa che non funziona o funziona male']];
  const KL = { idea: 'Proposta', feature: 'Implementazione', bug: 'Correzione / bug' };
  const ST = [['new', 'Ricevuta'], ['planned', 'In programma'], ['doing', 'In lavorazione'], ['verify', 'Risolta, da verificare'], ['done', 'Fatta'], ['rejected', 'Non prevista']];
  const STL = Object.fromEntries(ST);
  /* "Risolta, da verificare": l'amministratore la segna risolta, chi l'ha scritta riceve una notifica e la prova.
     Risolta non vuol dire chiusa: conferma (diventa Fatta) oppure la riapre (torna In lavorazione) con una nota.
     rpc feedback_verify (supabase/feedback_verify.sql) scrive anche la risposta nella conversazione, così arriva all'amministratore. */
  let stV = false; // filtro "Risolte da verificare"
  const vbox = x => `<div class="fbVf" data-vfid="${x.id}"><b>Risolta: ora verificala tu</b>
    <p>Risolta non vuol dire chiusa. Prova se adesso funziona come ti serviva e dicci com'è andata: se non va, la riapriamo.</p>
    <textarea rows="2" maxlength="2000" placeholder="Com'è andata? (facoltativo, utile se non funziona ancora)"></textarea>
    <div><button type="button" class="btn" data-vfy="1">✓ Funziona</button><button type="button" class="chip" data-vfy="0">✗ Non funziona ancora</button></div></div>`;
  const myVerify = () => { const me = (dc().me || {}).id; return rows.filter(x => x.user_id === me && x.status === 'verify'); };
  async function verify(id, ok, note) {
    const r = await dc().sb.rpc('feedback_verify', { f: +id, ok, note: note || null });
    if (r.error) { toast(/feedback_verify|function/i.test(r.error.message) ? 'Verifica non ancora attiva: manca l\'aggiornamento del database' : r.error.message); return false; }
    const st = r.data || (ok ? 'done' : 'doing'); [rows, pub].forEach(L => { const x = L.find(y => y.id === +id); if (x) Object.assign(x, { status: st, verified: ok ? 'ok' : 'ko', verified_at: new Date().toISOString() }); });
    const m = await dc().sb.from('feedback_msgs').select('*').eq('feedback_id', +id).order('created_at'); if (!m.error) msgs[+id] = m.data || [];
    toast(ok ? 'Grazie: segnata come funzionante' : 'Riaperta: Davide riceve la tua nota'); paintBadge(); return true;
  }
  document.addEventListener('click', async e => { const b = e.target.closest('[data-vfy]'); if (!b) return; const w = b.closest('[data-vfid]'); if (!w) return;
    if (b.dataset.vfy === '0' && !w.querySelector('textarea').value.trim()) { w.querySelector('textarea').focus(); return toast('Scrivi in breve cosa non va ancora'); }
    b.disabled = true; const ok = await verify(w.dataset.vfid, b.dataset.vfy === '1', w.querySelector('textarea').value.trim()); b.disabled = false;
    if (ok) { if (live && live.paint) live.paint(); const o = w.closest('.fbO'); if (o && o._repaint) o._repaint(); if (location.hash === '#idee') draw(); } });
  const MAXF = 50 * 1024 * 1024, MAXN = 6;
  const fmt = d => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const AREAS = [['allenamento', 'Allenamento'], ['nutrizione', 'Nutrizione e diario'], ['integrazione', 'Integrazione'], ['chat', 'Chat e messaggi'],
    ['community', 'Community e bacheca'], ['mappa', 'Mappa strategica'], ['notifiche', 'Notifiche'], ['wearable', 'Wearable e bilance'], ['agenda', 'Agenda e calendario'],
    ['progressi', 'Progressi e statistiche'], ['questionari', 'Questionari e check-in'], ['coachai', 'Coach AI'], ['clienti', 'Gestione clienti (coach)'],
    ['abbonamenti', 'Abbonamenti e pagamenti'], ['account', 'Account e privacy'], ['grafica', 'Grafica e facilità d\'uso'], ['velocita', 'Velocità e stabilità'],
    ['app', 'App sul telefono'], ['altro', 'Altro']];
  const AL = Object.fromEntries(AREAS);
  const PAGE2AREA = { allenamento: 'allenamento', esecuzioni: 'allenamento', nutrizione: 'nutrizione', piani: 'nutrizione', integrazione: 'integrazione', messaggi: 'chat',
    community: 'community', bacheca: 'community', mappa: 'mappa', notifiche: 'notifiche', segnali: 'notifiche', dispositivi: 'wearable', agenda: 'agenda', progressi: 'progressi',
    anamnesi: 'questionari', checkin: 'questionari', coach: 'coachai', clienti: 'clienti', archivio: 'clienti', abbonamento: 'abbonamenti', collaboratori: 'clienti' };
  let tab = localStorage.getItem('fbTab') || 'all', rows = [], msgs = {}, admin = false, err = '', msgErr = false, stF = 'open', lastPage = '', urls = {};
  let mode = localStorage.getItem('fbMode') || 'board', sort = localStorage.getItem('fbSort') || 'top', side = '', area = 'all', q = '';
  let pub = [], myVotes = {}, myComs = new Set(), boardErr = '', chan = null, live = null;
  const mySide = () => ((dc().prof || {}).role === 'pro' ? 'pro' : 'client');
  const SIDEL = { client: 'Cliente', pro: 'Professionista' };
  const seen = id => +(localStorage.getItem('fbSeen:' + ((dc().me || {}).id) + ':' + id) || 0);
  const unread = x => (msgs[x.id] || []).filter(m => m.sender !== (dc().me || {}).id && Date.parse(m.created_at) > seen(x.id)).length;

  /* ---------- numeretto sul menu "Idee e segnalazioni" ----------
     Conta le segnalazioni che chiedono attenzione: per l'amministratore quelle nuove mai aperte e quelle
     con messaggi non letti; per l'autore quelle con risposte non lette o stato cambiato da vedere.
     Si aggiorna in tempo reale (feedback + feedback_msgs) e si azzera aprendo la sezione o la segnalazione. */
  const fbNewK = x => 'fbnew:' + x.id, fbStK = x => 'fbst:' + x.id + ':' + x.status;
  const needsAttn = x => {
    if (unread(x) > 0) return true;
    if (!window.NB) return false;
    return admin ? !NB.seen(fbNewK(x)) : !NB.seen(fbStK(x));
  };
  const badgeCount = () => rows.filter(needsAttn).length;
  function paintBadge() { if (window.NB) NB.set('idee', badgeCount()); }
  function markSectionSeen() {
    if (!window.NB || location.hash !== '#idee') return;
    NB.see(rows.map(x => admin ? fbNewK(x) : fbStK(x)), 'idee'); paintBadge();
  }
  let fbChan = null;
  async function badgeLoad() {
    const { sb, me } = dc(); if (!sb || !me || location.hash === '#idee') return; // r193: in sezione carica show(), niente query duplicate che saturano il DB
    const a = await sb.rpc('is_admin'); admin = !a.error && a.data === true;
    const r = await sb.from('feedback').select('id,user_id,status,kind,title,created_at,name,role').order('created_at', { ascending: false }).limit(500);
    if (r.error) return;
    if (!rows.length || location.hash !== '#idee') { const keep = rows; rows = (r.data || []).map(x => { const old = keep.find(y => y.id === x.id); return old && old.body !== undefined ? Object.assign(old, x) : x; }); }
    const m = await sb.from('feedback_msgs').select('feedback_id,sender,created_at').order('created_at').limit(5000);
    if (!m.error) { const keepM = msgs; msgs = {}; (m.data || []).forEach(x => (msgs[x.feedback_id] = msgs[x.feedback_id] || []).push(x)); Object.keys(keepM).forEach(id => { if (keepM[id].some(y => y.body !== undefined)) msgs[id] = keepM[id]; }); }
    paintBadge();
    if (!fbChan) fbChan = sb.channel('fb-badge-' + me.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback' }, () => { badgeLoad(); if (location.hash === '#idee') load().then(draw); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feedback_msgs' }, () => { badgeLoad(); if (location.hash === '#idee') load().then(draw); })
      .subscribe();
  }
  addEventListener('dc-auth', () => badgeLoad());

  addEventListener('hashchange', e => { try { const o = new URL(e.oldURL).hash; if (o && o !== '#idee') lastPage = o.slice(1); } catch (er) {} });

  async function sign(paths) {
    const need = [...new Set(paths)].filter(p => p && !urls[p]); if (!need.length) return;
    const s = await dc().sb.storage.from('feedback').createSignedUrls(need, 3600); (s.data || []).forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; });
  }
  let loadP = null, loadedOnce = false;
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), ms || 12000))]);
  async function load() {
    if (loadP) return loadP;
    loadP = (async () => {
      const { sb, me } = dc(); if (!me || !sb) return;
      /* r193 reload diretto: essenziale in parallelo e disegno subito; messaggi, allegati,
         voti e commenti in sottofondo. Prima 6 query in fila potevano tenere l'elenco vuoto >12s. */
      const [a, r, p] = await Promise.allSettled([
        withTimeout(sb.rpc('is_admin')),
        withTimeout(sb.from('feedback').select('*').order('created_at', { ascending: false }).limit(500)),
        withTimeout(sb.from('feedback_pub').select('*').limit(3000))
      ]);
      if (a.status === 'fulfilled') admin = !a.value.error && a.value.data === true;
      if (r.status === 'fulfilled' && !r.value.error) { err = ''; rows = r.value.data || []; }
      else if (!rows.length) err = r.status === 'fulfilled' ? r.value.error.message : '';
      if (p.status === 'fulfilled' && !p.value.error) { boardErr = ''; pub = p.value.data || []; }
      else if (!pub.length) boardErr = p.status === 'fulfilled' ? p.value.error.message : 'timeout';
      if (r.status === 'fulfilled' || p.status === 'fulfilled') loadedOnce = true;
      paintBadge();
      (async () => {
        const m = await withTimeout(sb.from('feedback_msgs').select('*').order('created_at').limit(5000), 20000).catch(() => ({ error: 1, data: [] }));
        msgErr = !!m.error;
        if (!m.error) { msgs = {}; (m.data || []).forEach(x => (msgs[x.feedback_id] = msgs[x.feedback_id] || []).push(x)); }
        await sign(rows.flatMap(x => (x.files || []).map(f => f.path)).concat((m.data || []).flatMap(x => (x.files || []).map(f => f.path)))).catch(() => {});
        await loadBoard().catch(() => {});
        paintBadge(); if (location.hash === '#idee') draw();
      })();
    })().finally(() => { loadP = null; });
    return loadP;
  }
  async function loadBoard() {
    const { sb, me } = dc(); if (!me || !sb) return;
    const [p, v, c] = await Promise.all([sb.from('feedback_pub').select('*').limit(3000), sb.from('feedback_votes').select('feedback_id,v').eq('user_id', me.id).limit(5000), sb.from('feedback_comments').select('id').limit(5000)]);
    boardErr = p.error ? p.error.message : ''; pub = p.data || [];
    myVotes = {}; (v.data || []).forEach(x => myVotes[x.feedback_id] = x.v); myComs = new Set((c.data || []).map(x => x.id));
    if (!chan && !p.error) {
      chan = sb.channel('fb-board-' + me.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback_pub' }, ({ eventType, new: n, old: o }) => {
          if (eventType === 'DELETE') pub = pub.filter(x => x.id !== (o || {}).id);
          else { const i = pub.findIndex(x => x.id === n.id); if (i < 0) pub.push(n); else pub[i] = n; }
          refresh();
          if (admin && eventType !== 'DELETE' && n && !rows.some(x => x.id === n.id)) load().then(draw); // anonima nuova: entra anche in Gestione senza ricaricare
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback_pub_comments' }, ({ eventType, new: n, old: o }) => { if (live && live.onCom) live.onCom(eventType, n, o); })
        .subscribe();
    }
  }
  // ridisegna solo l'elenco (non tocca la ricerca mentre scrivi) e l'eventuale scheda aperta
  function refresh() { if (location.hash === '#idee' && mode === 'board' && box.querySelector('.fbL')) drawList(); if (live && live.paint) live.paint(); if (simHook) simHook(); }
  let simHook = null;

  /* ---------- somiglianza testuale (nessun servizio esterno: istantanea e gratuita) ---------- */
  const STOP = new Set(('il lo la i gli le un uno una di da in con su per tra fra e ed o ma che non si mi ti ci vi è sono essere avere ho hai ha hanno del della dei delle dello degli al alla ai alle allo agli dal dalla dai nel nella nei nelle sul sulla sui come più poi anche se quando dove questo questa questi quello quella mio mia miei tuo tua suo sua loro vorrei voglio vorremmo poter potere possibile possibilità fare fatto app sezione funzione funzioni cosa cose molto ogni tutto tutti tutte qualcosa sempre già ancora ora solo quindi perché cioè essere stato stata può possono deve devono avere bisogno nuova nuovo').split(' '));
  const tok = t => [...new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.length > 6 ? w.slice(0, 6) : w.length > 4 ? w.slice(0, w.length - 1) : w))];
  function similar(title, body, kind, ar) {
    const A = tok(title + ' ' + body), At = tok(title); if (!A.length) return [];
    return pub.map(x => { const B = tok(x.title + ' ' + (x.body || '')), Bt = tok(x.title); const com = A.filter(w => B.includes(w)).length; if (!com) return null;
      let sc = com / Math.sqrt(A.length * B.length) + 0.25 * At.filter(w => Bt.includes(w)).length / Math.max(1, Math.min(At.length, Bt.length));
      if (kind && x.kind === kind) sc += 0.05; if (ar && x.area === ar) sc += 0.08; return { x, sc }; })
      .filter(r => r && r.sc >= 0.3).sort((a, b) => b.sc - a.sc).slice(0, 5);
  }

  /* ---------- voti ---------- */
  async function vote(id, v) {
    const { sb, me } = dc(), cur = myVotes[id] || 0, nv = cur === v ? 0 : v, p = pub.find(x => x.id === id); if (!p) return toast('Segnalazione privata: pubblicala in bacheca per farla votare');
    const apply = (from, to) => { if (!p) return; if (from === 1) p.up--; if (from === -1) p.down--; if (to === 1) p.up++; if (to === -1) p.down++; p.score = p.up - p.down; };
    apply(cur, nv); if (nv) myVotes[id] = nv; else delete myVotes[id]; refresh();
    const r = nv ? await sb.from('feedback_votes').upsert({ feedback_id: id, user_id: me.id, v: nv }, { onConflict: 'feedback_id,user_id' }) : await sb.from('feedback_votes').delete().eq('feedback_id', id).eq('user_id', me.id);
    if (r.error) { apply(nv, cur); if (cur) myVotes[id] = cur; else delete myVotes[id]; refresh(); toast('Voto non salvato: ' + r.error.message); }
  }
  const voter = x => { const m = myVotes[x.id] || 0; return `<div class="fbV" data-noic><button type="button" data-vote="1" data-id="${x.id}" class="${m === 1 ? 'on' : ''}" aria-label="Voto positivo" title="Mi serve (${x.up})">▲</button><b title="${x.up} positivi, ${x.down} negativi">${x.score}</b><button type="button" data-vote="-1" data-id="${x.id}" class="${m === -1 ? 'on dn' : ''}" aria-label="Voto negativo" title="Non mi serve (${x.down})">▼</button></div>`; };

  /* ---------- allegati (P0.B: errore esplicito + Riprova, mai riquadri bianchi) ---------- */
  const media = L => (L || []).length ? `<div class="fbF">${L.map(f => { const u = urls[f.path]; if (!u) return `<span class="fbX" data-fb-merr="${esc(f.path || '')}">${esc(f.name || 'allegato')} · non caricato <button type="button" class="chip" data-fb-mretry="${esc(f.path || '')}" style="min-height:28px;padding:2px 8px">Riprova</button></span>`; const t = f.type || '';
    const errH = `<span class="fbX" data-fb-merr="${esc(f.path || '')}">Allegato non caricabile (${esc(f.name || 'file')}) <button type="button" class="chip" data-fb-mretry="${esc(f.path || '')}" style="min-height:28px;padding:2px 8px">Riprova</button></span>`;
    return t.startsWith('image/') ? `<a href="${esc(u)}" target="_blank" rel="noopener" data-fb-mwrap="${esc(f.path || '')}"><img src="${esc(u)}" alt="${esc(f.name || 'foto')}" onerror="this.parentElement.outerHTML='${errH.replace(/'/g, '&#39;')}'"></a>`
      : t.startsWith('video/') ? `<video src="${esc(u)}" controls playsinline preload="metadata" data-fb-mwrap="${esc(f.path || '')}" onerror="this.outerHTML='${errH.replace(/'/g, '&#39;')}'"></video>`
      : t.startsWith('audio/') ? `<div class="fbAu"><small>${f.voice ? 'Nota vocale' : esc(f.name || 'audio')}${f.dur ? ' · ' + f.dur + ' s' : ''}</small><audio src="${esc(u)}" controls preload="metadata"></audio></div>`
      : `<a class="fbX" href="${esc(u)}" target="_blank" rel="noopener">${esc(f.name || 'file')}</a>`; }).join('')}</div>` : '';
  // compositore allegati: foto/video, nota vocale registrata, file audio
  function picker(host, init) {
    const P = { files: init || [] }; let rec = null;
    const paint = () => {
      host.innerHTML = `<div class="fbAt"><label class="chip">📷 Foto o video<input type="file" accept="image/*,video/*" multiple hidden data-in></label>
        <button type="button" class="chip ${rec ? 'rec' : ''}" data-rec>${rec ? '■ Ferma (' + rec.s + ' s)' : '🎙 Nota vocale'}</button>
        <label class="chip">🎧 File audio<input type="file" accept="audio/*" multiple hidden data-in></label></div>
        ${P.files.length ? `<div class="fbPv">${P.files.map((f, i) => { const u = f._u || (f._u = URL.createObjectURL(f)), t = f.type || '';
          return `<div class="fbPi">${t.startsWith('image/') ? `<img src="${u}" alt="">` : t.startsWith('video/') ? `<video src="${u}" muted playsinline preload="metadata"></video>` : `<audio src="${u}" controls></audio>`}<button type="button" data-rm="${i}" aria-label="Togli">×</button></div>`; }).join('')}</div>` : ''}`;
      host.querySelectorAll('[data-in]').forEach(inp => inp.onchange = () => { [...inp.files].forEach(add); paint(); });
    };
    const add = f => { if (P.files.length >= MAXN) return toast('Massimo ' + MAXN + ' allegati'); if (f.size > MAXF && !(window.VIDSHRINK && VIDSHRINK.isVideo(f))) return toast(f.name + ' supera 50 MB'); P.files.push(f); };
    host.addEventListener('click', async e => {
      const rm = e.target.closest('[data-rm]'); if (rm) { P.files.splice(+rm.dataset.rm, 1); return paint(); }
      if (!e.target.closest('[data-rec]')) return;
      if (rec) { rec.stop(); return; }
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return toast('Qui non si può registrare: carica un file audio');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
        const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined), parts = [], t0 = Date.now();
        rec = { s: 0, stop: () => mr.state !== 'inactive' && mr.stop() };
        const tick = setInterval(() => { if (!rec) return; rec.s = Math.round((Date.now() - t0) / 1000); const b = host.querySelector('[data-rec]'); if (b) b.textContent = '■ Ferma (' + rec.s + ' s)'; if (rec.s >= 600) rec.stop(); }, 500);
        mr.ondataavailable = ev => ev.data.size && parts.push(ev.data);
        mr.onstop = () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); const mt = (mr.mimeType || type || 'audio/webm').split(';')[0];
          const f = new File(parts, `nota-vocale-${new Date().toISOString().slice(0, 16).replace(/\D/g, '')}.${/mp4/.test(mt) ? 'm4a' : /ogg/.test(mt) ? 'ogg' : 'webm'}`, { type: mt }); f._voice = 1; f._dur = Math.round((Date.now() - t0) / 1000);
          rec = null; if (f.size) add(f); paint(); };
        mr.start(1000); paint();
      } catch (er) { rec = null; toast(/NotAllowed|Permission/i.test(String(er && (er.name || er.message))) ? 'Serve il permesso del microfono' : 'Microfono non disponibile'); paint(); }
    });
    paint(); P.busy = () => !!rec; return P;
  }
  async function upload(list, say) {
    const { sb, me } = dc(), out = [];
    for (let i = 0; i < list.length; i++) { const f = list[i]; if (say) say(`Carico ${i + 1} di ${list.length}…`);
      const path = `${me.id}/${Date.now()}-${(f.name || 'file').replace(/[^\w.-]+/g, '_').slice(-60)}`;
      const r = await sb.storage.from('feedback').upload(path, f, { contentType: f.type || undefined });
      if (!r.error) out.push(Object.assign({ path, name: f.name, type: f.type, size: f.size }, f._voice ? { voice: 1, dur: f._dur } : {})); }
    return out;
  }

  /* ---------- elenco ---------- */
  /* Bacheca dell'amministratore: conteggi e lista includono anche le segnalazioni private
     (non pubblicate in feedback_pub), marcate "Privata", così Bacheca e Gestione coincidono.
     Per gli altri utenti la bacheca resta solo pubblica: nessuna segnalazione privata esposta. */
  function boardAll() {
    if (!admin) return pub;
    const inPub = new Set(pub.map(x => x.id));
    const extra = rows.filter(x => !inPub.has(x.id)).map(x => ({ id: x.id, kind: x.kind, area: x.area || PAGE2AREA[x.page] || 'altro', side: x.role === 'pro' ? 'pro' : 'client', status: x.status, title: x.title, body: x.body, author: x.anon ? null : (x.name || null), up: 0, down: 0, score: 0, comments: 0, created_at: x.created_at, _priv: true }));
    return pub.concat(extra);
  }
  /* Gestione admin = righe private + eventuali sole-Bacheca non ancora arrivate nelle private
     (anonime nuove via realtime): conteggi Bacheca/Gestione coincidono, nessuna richiesta invisibile. */
  function managementRows() {
    if (!admin) return rows;
    const inRows = new Set(rows.map(x => x.id));
    const extra = pub.filter(x => !inRows.has(x.id)).map(x => ({ id: x.id, kind: x.kind, area: x.area, status: x.status, title: x.title, body: x.body,
      name: x.author || 'Anonimo', role: x.side === 'pro' ? 'pro' : 'client', shared: true, anon: !x.author, files: [], created_at: x.created_at, _pubOnly: true }));
    return rows.concat(extra).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }
  const rankSort = (a, b) => b.score - a.score || b.up - a.up || b.comments - a.comments || Date.parse(a.created_at) - Date.parse(b.created_at);
  function boardRows() {
    const qt = tok(q);
    const base = boardAll().filter(x => (tab === 'all' || x.kind === tab) && (area === 'all' || (x.area || 'altro') === area) && (!stV || x.status === 'verify'));
    const bySide = base.filter(x => side === 'all' || x.side === side);
    const L = bySide.filter(x => !qt.length || (B => qt.every(w => B.some(b => b.startsWith(w) || w.startsWith(b))))(tok(x.title + ' ' + (x.body || '') + ' ' + (AL[x.area] || ''))));
    const ranked = bySide.slice().sort(rankSort); const pos = new Map(ranked.map((x, i) => [x.id, i + 1]));
    L.sort(sort === 'top' ? rankSort : (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return { base, L, pos };
  }
  function drawBoard() {
    if (!side) side = admin ? 'all' : 'client';
    const sideCnt = k => boardAll().filter(x => (tab === 'all' || x.kind === tab) && (area === 'all' || (x.area || 'altro') === area) && (k === 'all' || x.side === k)).length;
    const kCnt = k => boardAll().filter(x => (k === 'all' || x.kind === k) && (side === 'all' || x.side === side)).length;
    const aCnt = a => boardAll().filter(x => (tab === 'all' || x.kind === tab) && (side === 'all' || x.side === side) && (x.area || 'altro') === a).length;
    return `<div class="fbK">${[['all', 'Tutte']].concat(K).map(k => `<button type="button" data-k="${k[0]}" class="${tab === k[0] ? 'on' : ''}">${k[1]}${kCnt(k[0]) ? ` <span>${kCnt(k[0])}</span>` : ''}</button>`).join('')}</div>
      <div class="fbSd" role="tablist">${[['client', 'Richieste dei clienti'], ['pro', 'Richieste dei professionisti'], ['all', 'Tutte e due']].map(k => `<button type="button" data-side="${k[0]}" class="${side === k[0] ? 'on' : ''}">${k[1]} <span>${sideCnt(k[0])}</span>${k[0] === mySide() ? ' <em>il tuo lato</em>' : ''}</button>`).join('')}</div>
      <div class="fbBar"><select id="fbArea" style="width:auto;max-width:100%"><option value="all">Tutte le aree</option>${AREAS.map(a => `<option value="${a[0]}" ${area === a[0] ? 'selected' : ''}>${a[1]}${aCnt(a[0]) ? ' (' + aCnt(a[0]) + ')' : ''}</option>`).join('')}</select>
        <div class="fbSo" data-noic><button type="button" data-sort="top" class="${sort === 'top' ? 'on' : ''}">Classifica</button><button type="button" data-sort="new" class="${sort === 'new' ? 'on' : ''}">Più recenti</button></div>
        <input id="fbQ" type="search" placeholder="Cerca tra le richieste" value="${esc(q)}" style="flex:1;min-width:160px"></div>
      <p class="note fbHint">${sort === 'top' ? 'In testa le più votate: ▲ se ti serve, ▼ se non ti serve. Tocca una richiesta per leggere e commentare.' : 'Le ultime arrivate, aggiornate in tempo reale.'}</p>
      <div class="fbL"></div>`;
  }
  function focusIdea(id){
    const el=box.querySelector(`[data-open="${id}"],[data-pub="${id}"]`);
    if(el){el.classList.add('ptFocus');el.scrollIntoView({block:'center'});}
    if(rows.some(y=>String(y.id)===String(id))) detail(id);
    try{sessionStorage.removeItem('fbFocus');}catch(e){}
  }
  function drawList() {
    const el = box.querySelector('.fbL'); if (!el) return;
    if (boardErr) { el.innerHTML = '<p class="note" style="color:var(--tx-err,#c62828)">La bacheca pubblica si attiva con il prossimo aggiornamento del database.</p>'; return; }
    const { L, pos } = boardRows(), me = dc().me, mine = new Set(rows.filter(r => r.user_id === me.id).map(r => r.id));
    el.innerHTML = L.map(x => `<div class="fbC fbC2 st-${x.status}">${x._priv ? '<div class="fbV" data-noic><b title="Segnalazione privata: pubblicala in bacheca per farla votare">—</b></div>' : voter(x)}<button type="button" class="fbIn" ${x._priv ? `data-open="${x.id}"` : `data-pub="${x.id}"`}>
      <div class="fbH">${sort === 'top' && pos.get(x.id) ? `<span class="fbRk${pos.get(x.id) <= 3 ? ' top' : ''}">${pos.get(x.id)}°</span>` : ''}<span class="fbT k-${x.kind}">${KL[x.kind]}</span><span class="fbAr">${esc(AL[x.area] || 'Altro')}</span>${x._priv ? '<span class="fbS">Privata · solo tu la vedi</span>' : ''}${x.status !== 'new' ? `<span class="fbS">${STL[x.status] || x.status}</span>` : ''}</div>
      <b class="fbTi">${esc(x.title)}</b>${x.body ? `<span class="fbB">${esc(x.body.length > 160 ? x.body.slice(0, 159) + '…' : x.body)}</span>` : ''}
      <small class="fbM">${SIDEL[x.side]} · ${x.author ? esc(x.author) : 'Anonimo'}${mine.has(x.id) ? ' (tu)' : ''} · ${x.up} ▲ ${x.down} ▼ · ${x.comments} ${x.comments === 1 ? 'commento' : 'commenti'} · ${new Date(x.created_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</small></button></div>`).join('')
      || `<p class="note">${q ? 'Nessuna richiesta trovata con queste parole.' : 'Ancora nessuna richiesta qui. Scrivi la prima.'}</p>`;
  }
  function draw() {
    const { me } = dc();
    if (me && !loadedOnce && !rows.length && !pub.length) return; /* r196: mai falso vuoto/contatori 0 prima del primo carico, snapshot resta */
    if (!me) { if (document.querySelector('#v-idee .dcSnap')) return; box.innerHTML = `<h1>Idee e segnalazioni</h1><p class="sub">Entra con il tuo account per mandare proposte, richieste di nuove funzioni o segnalare un errore.</p>`; return; }
    if (err) { box.innerHTML = `<h1>Idee e segnalazioni</h1><p class="note" style="color:var(--tx-err,#c62828)">Sezione non ancora attiva: manca l'aggiornamento del database.</p>`; return; }
    const V = myVerify(), vban = V.length ? `<div class="fbVb"><b>Da verificare (${V.length})</b><span>Queste richieste risultano risolte. Provale e conferma se funzionano, oppure riaprile.</span>${V.map(x => `<button type="button" class="chip" data-open="${x.id}">${esc(x.title)}</button>`).join('')}</div>` : '';
    const nV = (admin ? managementRows() : boardAll()).filter(x => x.status === 'verify').length;
    const top = vban + `<div class="fbMo" data-noic><button type="button" data-mode="board" class="${mode === 'board' ? 'on' : ''}">Bacheca e classifica</button><button type="button" data-mode="mine" class="${mode === 'mine' ? 'on' : ''}">${admin ? 'Gestione' : 'Le mie richieste'}</button></div>`;
    if (mode === 'board') {
      box.innerHTML = `<h1>Idee e segnalazioni</h1>
        <p class="sub">Tutte le richieste di clienti e professionisti, in tempo reale. Prima di scriverne una nuova cerca se c'è già: votarla conta più di un doppione. Puoi commentare e votare ▲ o ▼ ogni richiesta.</p>
        ${top}<div class="fbBar"><button type="button" class="btn" data-new>Nuova richiesta</button><button type="button" class="chip${stV ? ' on' : ''}" data-stv>Risolte da verificare${nV ? ' (' + nV + ')' : ''}</button></div>${drawBoard()}`;
      drawList(); const on = box.querySelector('.fbK .on'); if (on && on.parentNode.scrollTo) on.parentNode.scrollTo({ left: on.offsetLeft - 20 }); return;
    }
    // P0.D: fonte unica conteggi Idee (Totali / Da gestire / Da verificare) e filtro stato sincronizzato
    const allM = managementRows();
    const isManage = x => ['new', 'planned', 'doing'].includes(x.status) || (!['done', 'rejected', 'verify'].includes(x.status));
    const nTot = allM.length, nManage = allM.filter(isManage).length;
    const matchSt = x => !admin || stF === 'all' ? true : stF === 'open' ? isManage(x) : x.status === stF;
    const L = allM.filter(x => (!stV || x.status === 'verify') && (tab === 'all' || x.kind === tab) && matchSt(x));
    const cnt = k => allM.filter(x => (k === 'all' || x.kind === k) && (!admin || matchSt(x))).length;
    const stOpts = [['open', `Da gestire (${nManage})`], ['verify', `Risolta, da verificare (${nV})`], ['all', `Tutti gli stati (${nTot})`]]
      .concat(ST.filter(s => s[0] !== 'verify').map(s => [s[0], `${s[1]} (${allM.filter(x => x.status === s[0]).length})`]));
    box.innerHTML = `<h1>Idee e segnalazioni</h1>${top}
      <p class="sub">${admin ? `Tutte le segnalazioni di clienti e coach (${nTot} totali · ${nManage} da gestire · ${nV} da verificare). Apri una segnalazione per rispondere o cambiare lo stato.` : 'Le richieste che hai mandato tu. Qui vedi gli allegati e la conversazione privata con Davide: quella non la vede nessun altro.'}</p>
      <div class="fbK">${[['all', 'Tutte']].concat(K).map(k => `<button type="button" data-k="${k[0]}" class="${tab === k[0] ? 'on' : ''}">${k[1]}${cnt(k[0]) ? ` <span>${cnt(k[0])}</span>` : ''}</button>`).join('')}</div>
      <div class="fbBar"><button type="button" class="btn" data-new>Nuova richiesta</button>
<button type="button" class="chip${stV ? ' on' : ''}" data-stv>Risolte da verificare${nV ? ' (' + nV + ')' : ''}</button>
        ${admin ? `<select id="fbSt" aria-label="Stato segnalazioni" style="width:auto">${stOpts.map(s => `<option value="${s[0]}" ${stF === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>` : ''}</div>
      <div class="fbL">${L.map(card).join('') || `<p class="note">${admin ? 'Niente in questo filtro.' : 'Non hai ancora mandato niente in questa categoria.'}</p>`}</div>`;
    const on = box.querySelector('.fbK .on'); if (on && on.parentNode.scrollTo) on.parentNode.scrollTo({ left: on.offsetLeft - 20 });
  }
  const head = x => `<div class="fbH"><span class="fbT k-${x.kind}">${KL[x.kind]}</span><span class="fbS">${STL[x.status] || x.status}</span>${x.prio ? `<span class="fbP">priorità ${esc(x.prio)}</span>` : ''}<small>${fmt(x.created_at)}</small></div>`;
  function card(x) {
    const M = msgs[x.id] || [], u = unread(x), nf = (x.files || []).length;
    return `<button type="button" class="fbC st-${x.status}${u ? ' fbU' : ''}" data-open="${x.id}">${head(x)}
      <b class="fbTi">${esc(x.title)}</b>${x.body ? `<span class="fbB">${esc(x.body.length > 180 ? x.body.slice(0, 179) + '…' : x.body)}</span>` : ''}
      <small class="fbM">${x._pubOnly ? 'In bacheca · sincronizzo in Gestione · ' : x.shared ? (x.anon ? 'In bacheca, anonima · ' : 'In bacheca col nome · ') : 'Privata · '}${admin ? `Da ${esc(x.name || 'utente')} (${x.role === 'pro' ? 'coach' : 'cliente'}) · ` : ''}${nf ? nf + (nf === 1 ? ' allegato · ' : ' allegati · ') : ''}${M.length ? M.length + (M.length === 1 ? ' messaggio' : ' messaggi') : 'nessun messaggio'}${u ? ` · <b>${u} ${u === 1 ? 'nuovo' : 'nuovi'}</b>` : ''}</small></button>`;
  }

  /* ---------- dettaglio con conversazione ---------- */
  function detail(id) {
    const x = rows.find(y => String(y.id) === String(id));
    if (!x) { if (admin && pub.some(y => String(y.id) === String(id))) { load().then(draw); return boardDetail(id); } return; }
    const me = dc().me, mine = x.user_id === me.id;
    const o = document.createElement('div'); o.className = 'fbO'; document.body.appendChild(o);
    const close = () => { o.remove(); draw(); };
    let P = null;
    const paint = () => {
      const Mraw = msgs[x.id] || [];
      const M = [...new Map(Mraw.map(m => [m.id || (m.created_at + '|' + (m.body || '')), m])).values()];
      if (M.length) localStorage.setItem('fbSeen:' + me.id + ':' + x.id, Date.parse(M[M.length - 1].created_at));
      if (window.NB) { NB.see([fbNewK(x), fbStK(x)], 'idee'); paintBadge(); }
      o.innerHTML = `<div class="bx"><div class="hd"><h2>${esc(KL[x.kind])}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        ${head(x)}<b class="fbTi">${esc(x.title)}</b>${x.body ? `<p>${esc(x.body).replace(/\n/g, '<br>')}</p>` : ''}${media(x.files)}
        <small class="fbM">${admin ? `Da ${esc(x.name || 'utente')} (${x.role === 'pro' ? 'coach' : 'cliente'})` : ''}${x.page ? `${admin ? ' · ' : ''}sezione ${esc(x.page)}` : ''}${admin && x.device ? ' · ' + esc(x.device) : ''}</small>
        ${mine && x.status === 'verify' ? vbox(x) : ''}${admin && x.status === 'verify' ? `<p class="note"><b>Checklist chiusura:</b> in attesa che ${esc(x.name || 'chi l\'ha scritta')} confermi in app${x.verify_at ? ' (richiesta il ' + fmt(x.verify_at) + ')' : ''}. Non chiudere in «Fatta» senza conferma o evidenza.</p>` : ''}${x.verified ? `<p class="note">${x.verified === 'ok' ? '✓ Verificata: funziona' : '✗ Riaperta: non funzionava ancora'}${x.verified_at ? ' · ' + fmt(x.verified_at) : ''}</p>` : ''}
        ${x.reply ? `<div class="fbR"><small>Risposta di Davide${x.replied_at ? ' · ' + fmt(x.replied_at) : ''}</small>${esc(x.reply).replace(/\n/g, '<br>')}</div>` : ''}
        ${admin ? `<div class="fbA"><label>Stato</label><select data-st>${ST.map(s => `<option value="${s[0]}" ${x.status === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>
          <button type="button" class="chip" data-share>${x.shared ? 'Togli dalla bacheca' : 'Pubblica in bacheca (anonima)'}</button></div>` : ''}
        ${x.shared ? `<p class="note">In bacheca${x.anon ? ', senza nome' : ', col nome'}: titolo e testo li vedono tutti, allegati e conversazione no. <button type="button" class="lnk" data-board>Apri in bacheca</button></p>` : `<p class="note">Privata: la vedete solo tu e ${admin ? 'chi l\'ha scritta' : 'Davide'}.</p>`}
        <h3 class="fbCh">Conversazione</h3>
        <div class="fbTh">${M.map(m => { const own = m.sender === me.id; return `<div class="fbMsg ${own ? 'me' : ''}"><small>${own ? 'Tu' : m.sender === x.user_id ? esc(x.name || 'Utente') : 'Davide'} · ${fmt(m.created_at)}</small>${m.body ? `<div>${esc(m.body).replace(/\n/g, '<br>')}</div>` : ''}${media(m.files)}</div>`; }).join('') || `<p class="note">${admin ? 'Scrivi per chiedere chiarimenti o per dire come la risolvi.' : 'Qui puoi aggiungere dettagli e rispondere alle domande di Davide.'}</p>`}</div>
        ${msgErr ? '<p class="note">La conversazione si attiva con il prossimo aggiornamento del database.</p>' : `<div class="fbW"><textarea id="fbMsg" rows="3" placeholder="${admin ? 'Scrivi a ' + esc(x.name || 'chi l\'ha inviata') : 'Aggiungi un dettaglio o rispondi'}"></textarea><div id="fbAtt"></div>
          <button type="button" class="btn" data-send style="width:100%;margin-top:8px">Invia${admin ? '' : ' a Davide'}</button></div>`}
        ${mine && x.status === 'new' && !M.length ? `<button type="button" class="lnk" data-del style="margin-top:12px">Ritira la segnalazione</button>` : ''}</div>`;
      const at = o.querySelector('#fbAtt'); if (at) P = picker(at);
      const th = o.querySelector('.fbTh'); if (th && M.length) th.scrollTop = th.scrollHeight;
    };
    paint(); o._repaint = paint;
    o.addEventListener('change', async e => { if (!e.target.matches('[data-st]')) return;
      const r = await dc().sb.from('feedback').update({ status: e.target.value, updated_at: new Date().toISOString() }).eq('id', x.id); if (r.error) return toast(/check constraint/i.test(r.error.message) ? 'Stato non ancora attivo: manca l\'aggiornamento del database' : r.error.message);
      x.status = e.target.value; toast(x.status === 'verify' && !mine ? 'Segnata come risolta: chi l\'ha scritta riceve la notifica per verificarla' : 'Stato aggiornato' + (mine ? '' : ': chi l\'ha scritta riceve una notifica')); paint(); });
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-board]')) { o.remove(); return boardDetail(x.id); }
      if (e.target.closest('[data-share]')) { const sh = !x.shared, r = await dc().sb.from('feedback').update(sh && !x.shared && x.anon == null ? { shared: sh, anon: true } : { shared: sh }).eq('id', x.id); if (r.error) return toast(r.error.message); x.shared = sh; await loadBoard(); toast(sh ? 'Pubblicata in bacheca' : 'Tolta dalla bacheca'); return paint(); }
      if (e.target.closest('[data-del]')) { if (!confirm('Ritirare questa segnalazione?')) return; const r = await dc().sb.from('feedback').delete().eq('id', x.id); if (r.error) return toast(r.error.message); rows = rows.filter(y => y !== x); return close(); }
      const s = e.target.closest('[data-send]'); if (!s) return;
      const body = o.querySelector('#fbMsg').value.trim(); if (P && P.busy()) return toast('Ferma prima la registrazione');
      if (!body && !(P && P.files.length)) return o.querySelector('#fbMsg').focus();
      s.disabled = true; const files = P && P.files.length ? await upload(P.files, t => s.textContent = t) : [];
      const r = await dc().sb.from('feedback_msgs').insert({ feedback_id: x.id, sender: me.id, name: (dc().prof || {}).name || null, body: body || null, files }).select('*').single();
      s.disabled = false; if (r.error) { s.textContent = 'Invia'; return toast('Non inviato: ' + r.error.message); }
      const lost = P && files.length < P.files.length;
      (msgs[x.id] = msgs[x.id] || []).push(r.data); await sign(files.map(f => f.path)); paint();
      toast(lost ? 'Inviato, ma qualche allegato non è stato caricato' : admin && !mine ? 'Inviato: riceve una notifica' : 'Inviato a Davide');
    });
  }

  /* ---------- scheda pubblica: voti, commenti, scelte dell'autore e dell'amministratore ---------- */
  async function boardDetail(id) {
    id = +id; const me = dc().me, sb = dc().sb; let com = [], loaded = false;
    const o = document.createElement('div'); o.className = 'fbO'; document.body.appendChild(o);
    const close = () => { o.remove(); live = null; if (location.hash === '#idee') draw(); };
    const own = () => rows.find(r => r.id === id && r.user_id === me.id);
    const paint = () => {
      const x = pub.find(y => y.id === id);
      if (!x) { o.innerHTML = `<div class="bx"><div class="hd"><h2>Richiesta</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div><p class="note">Questa richiesta non è più in bacheca (ritirata o unita a un'altra uguale).</p></div>`; return; }
      const mine = own(), m = myVotes[id] || 0, keep = (o.querySelector('#fbCo') || {}).value || '', anonC = (o.querySelector('#fbCoA') || {}).checked;
      o.innerHTML = `<div class="bx"><div class="hd"><h2>${esc(KL[x.kind])}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        <div class="fbH"><span class="fbT k-${x.kind}">${KL[x.kind]}</span><span class="fbAr">${esc(AL[x.area] || 'Altro')}</span><span class="fbS">${STL[x.status] || x.status}</span><small>${fmt(x.created_at)}</small></div>
        <b class="fbTi">${esc(x.title)}</b>${x.body ? `<p>${esc(x.body).replace(/\n/g, '<br>')}</p>` : ''}
        <small class="fbM">${SIDEL[x.side]} · ${x.author ? esc(x.author) : 'Anonimo'}${mine ? ' (tu)' : ''}</small>
        <div class="fbVB" data-noic><button type="button" data-vote="1" data-id="${id}" class="${m === 1 ? 'on' : ''}">▲ Mi serve · ${x.up}</button><button type="button" data-vote="-1" data-id="${id}" class="${m === -1 ? 'on dn' : ''}">▼ Non mi serve · ${x.down}</button><span>Punteggio <b>${x.score}</b></span></div>
        ${mine && mine.status === 'verify' ? vbox(mine) : x.status === 'verify' ? '<p class="note">Risolta, in attesa della verifica di chi l\'ha chiesta.</p>' : ''}
        ${mine ? `<div class="fbA"><label>Il tuo nome su questa richiesta</label><div class="fbSo" data-noic><button type="button" data-anon="0" class="${x.author ? 'on' : ''}">Visibile</button><button type="button" data-anon="1" class="${x.author ? '' : 'on'}">Anonimo</button></div></div>
          <button type="button" class="lnk" data-priv>Allegati e chat privata con Davide</button>` : ''}
        ${admin ? `<div class="fbA"><label>Stato</label><select data-st>${ST.map(s => `<option value="${s[0]}" ${x.status === s[0] ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>
          <button type="button" class="lnk" data-priv>Dettagli privati</button></div>
          <div class="fbA"><label>È un doppione di</label><select data-dup style="max-width:60%"><option value="">scegli…</option>${pub.filter(y => y.id !== id).sort(rankSort).map(y => `<option value="${y.id}">${esc(y.title.slice(0, 70))} (${y.score})</option>`).join('')}</select><button type="button" class="chip" data-merge>Unisci</button></div>` : ''}
        <h3 class="fbCh">Commenti${x.comments ? ' (' + x.comments + ')' : ''}</h3>
        <div class="fbTh">${!loaded ? '<p class="note">Carico…</p>' : com.map(c => `<div class="fbMsg${myComs.has(c.id) ? ' me' : ''}"><small>${c.author ? esc(c.author) : 'Anonimo'} · ${SIDEL[c.side] || ''} · ${fmt(c.created_at)}${myComs.has(c.id) || admin ? ` · <button type="button" class="lnk" data-cdel="${c.id}">elimina</button>` : ''}</small><div>${esc(c.body).replace(/\n/g, '<br>')}</div></div>`).join('') || '<p class="note">Nessun commento. Aggiungi un dettaglio, un esempio o come la useresti.</p>'}</div>
        <div class="fbW"><textarea id="fbCo" rows="2" maxlength="2000" placeholder="Scrivi un commento visibile a tutti (niente dati di salute personali)">${esc(keep)}</textarea>
          <label class="fbCk"><input type="checkbox" id="fbCoA" ${anonC ? 'checked' : ''}> Commenta senza nome</label>
          <button type="button" class="btn" data-csend style="width:100%;margin-top:8px">Pubblica il commento</button></div></div>`;
    };
    const fetchC = async () => { const r = await sb.from('feedback_pub_comments').select('*').eq('feedback_id', id).order('created_at').limit(1000); com = r.data || []; loaded = true; const x = pub.find(y => y.id === id); if (x && !r.error) x.comments = com.length; paint(); };
    live = { paint, onCom: (ev, n, old) => { if (ev === 'DELETE') com = com.filter(c => c.id !== (old || {}).id); else if (n && n.feedback_id === id && !com.some(c => c.id === n.id)) com.push(n); paint(); } };
    paint(); fetchC();
    o.addEventListener('change', async e => { if (!e.target.matches('[data-st]')) return;
      const r = await sb.from('feedback').update({ status: e.target.value, updated_at: new Date().toISOString() }).eq('id', id); if (r.error) return toast(r.error.message);
      const x = pub.find(y => y.id === id); if (x) x.status = e.target.value; const w = rows.find(y => y.id === id); if (w) w.status = e.target.value; toast(e.target.value === 'verify' ? 'Segnata come risolta: chi l\'ha chiesta riceve la notifica per verificarla' : 'Stato aggiornato, lo vedono tutti'); paint(); });
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      const vb = e.target.closest('[data-vote]'); if (vb) return vote(id, +vb.dataset.vote);
      if (e.target.closest('[data-priv]')) { o.remove(); live = null; return detail(id); }
      const an = e.target.closest('[data-anon]'); if (an) { const r = await sb.rpc('feedback_set_anon', { f: id, a: an.dataset.anon === '1' }); if (r.error) return toast(r.error.message); const w = own(); if (w) w.anon = an.dataset.anon === '1'; const x = pub.find(y => y.id === id); if (x) x.author = an.dataset.anon === '1' ? null : ((dc().prof || {}).name || x.author); toast(an.dataset.anon === '1' ? 'Ora la richiesta è anonima' : 'Ora si vede il tuo nome'); return paint(); }
      if (e.target.closest('[data-merge]')) { const to = +o.querySelector('[data-dup]').value; if (!to) return toast('Scegli la richiesta originale'); if (!confirm('Unire questa richiesta all\'altra? I voti passano all\'originale e questa sparisce dalla bacheca.')) return;
        const r = await sb.rpc('feedback_merge', { dup: id, orig: to }); if (r.error) return toast(r.error.message); pub = pub.filter(y => y.id !== id); toast('Unita'); o.remove(); live = null; return boardDetail(to); }
      const cd = e.target.closest('[data-cdel]'); if (cd) { if (!confirm('Eliminare il commento?')) return; const r = await sb.from('feedback_comments').delete().eq('id', +cd.dataset.cdel); if (r.error) return toast(r.error.message); com = com.filter(c => c.id !== +cd.dataset.cdel); return paint(); }
      const cs = e.target.closest('[data-csend]'); if (!cs) return;
      const ta = o.querySelector('#fbCo'), body = ta.value.trim(); if (!body) return ta.focus();
      cs.disabled = true; const r = await sb.from('feedback_comments').insert({ feedback_id: id, user_id: me.id, body, anon: o.querySelector('#fbCoA').checked }).select('id').single(); cs.disabled = false;
      if (r.error) return toast('Commento non pubblicato: ' + r.error.message);
      myComs.add(r.data.id); ta.value = ''; await fetchC(); toast('Commento pubblicato');
    });
  }

  /* ---------- nuova segnalazione ---------- */
  function form() {
    const { sb, me, prof } = dc(); let kind = tab === 'all' ? 'feature' : tab, prio = null, P = null, keep = { t: '', b: '' }, ar = area !== 'all' ? area : (PAGE2AREA[lastPage] || ''), anon = true;
    const o = document.createElement('div'); o.className = 'fbO'; document.body.appendChild(o);
    const close = () => { o.remove(); simHook = null; };
    const sims = () => { const el = o.querySelector('#fbSim'); if (!el) return; const t = o.querySelector('#fbTi').value, b = o.querySelector('#fbBo').value; const L = (t + b).trim().length >= 4 ? similar(t, b, kind, ar) : [];
      el.innerHTML = L.length ? `<div class="fbSim"><b>Forse c'è già: se è la stessa cosa votala invece di crearne una nuova</b>${L.map(({ x }) => `<div class="fbSi">${voter(x)}<button type="button" class="lnk" data-sopen="${x.id}"><span>${esc(x.title)}</span><small>${KL[x.kind]} · ${esc(AL[x.area] || 'Altro')} · ${STL[x.status]} · ${x.comments} commenti</small></button></div>`).join('')}</div>` : ''; };
    let tmr = 0; simHook = sims;
    const paint = () => {
      const old = P ? P.files : [];
      o.innerHTML = `<div class="bx"><div class="hd"><h2>Nuova richiesta</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        <div class="fbK">${K.map(k => `<button type="button" data-fk="${k[0]}" class="${kind === k[0] ? 'on' : ''}">${k[1]}</button>`).join('')}</div>
        <p class="note" style="margin:4px 0 0">${K.find(k => k[0] === kind)[2]}.</p>
        <label>Area dell'app</label><select id="fbAr"><option value="">scegli…</option>${AREAS.map(a => `<option value="${a[0]}" ${ar === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select>
        <label>Titolo</label><input id="fbTi" maxlength="140" value="${esc(keep.t)}" placeholder="${kind === 'bug' ? 'Es. il diario non salva la cena' : kind === 'feature' ? 'Es. promemoria per bere acqua' : 'Es. grafici più grandi su tablet'}">
        <label>${kind === 'bug' ? 'Cosa succede e cosa ti aspettavi' : 'Spiega come preferisci'}</label><textarea id="fbBo" rows="5" placeholder="${kind === 'bug' ? 'Cosa stavi facendo, cosa è successo, su quale telefono o computer' : 'Scrivi, oppure aggiungi foto, un video o una nota vocale qui sotto'}">${esc(keep.b)}</textarea>
        <div id="fbSim"></div>
        <label>Il tuo nome</label><div class="fbSo" data-noic><button type="button" data-an="0" class="${anon ? '' : 'on'}">Visibile a tutti</button><button type="button" data-an="1" class="${anon ? 'on' : ''}">Anonimo</button></div>
        <p class="note" style="margin:6px 0 0">${anon ? 'Gli altri vedono solo "Anonimo" e se sei cliente o professionista.' : 'Gli altri vedono il tuo nome.'} Puoi cambiarlo quando vuoi.</p>
        ${kind === 'bug' ? `<label>Quanto ti blocca?</label><div class="fbK">${['bassa', 'media', 'alta'].map(p => `<button type="button" data-pr="${p}" class="${prio === p ? 'on' : ''}">${p === 'bassa' ? 'Poco' : p === 'media' ? 'Abbastanza' : 'Non riesco a usare l\'app'}</button>`).join('')}</div>` : ''}
        <label>Allegati (facoltativi, li vede solo Davide): foto, video con audio, nota vocale, file audio</label><div id="fbAtt"></div>
        <p class="note fbPriv">Titolo e descrizione li vedono tutti i clienti e i professionisti dell'app, che possono votarla e commentarla. Non scrivere dati di salute o nomi di altre persone: quelli mettili negli allegati o nella chat privata con Davide.</p>
        <button type="button" class="btn" id="fbGo" style="width:100%;margin-top:10px">Pubblica la richiesta</button></div>`;
      P = picker(o.querySelector('#fbAtt'), old); sims();
    };
    paint();
    o.addEventListener('input', e => { if (e.target.id === 'fbTi' || e.target.id === 'fbBo') { clearTimeout(tmr); tmr = setTimeout(sims, 180); } });
    o.addEventListener('change', e => { if (e.target.id === 'fbAr') { ar = e.target.value; sims(); } });
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      const fk = e.target.closest('[data-fk]'); if (fk) { if (P.busy()) return toast('Ferma prima la registrazione'); keep = { t: o.querySelector('#fbTi').value, b: o.querySelector('#fbBo').value }; kind = fk.dataset.fk; prio = null; return paint(); }
      const an = e.target.closest('[data-an]'); if (an) { keep = { t: o.querySelector('#fbTi').value, b: o.querySelector('#fbBo').value }; anon = an.dataset.an === '1'; if (P.busy()) return toast('Ferma prima la registrazione'); return paint(); }
      const vb = e.target.closest('[data-vote]'); if (vb) { await vote(+vb.dataset.id, +vb.dataset.vote); return toast(myVotes[+vb.dataset.id] === 1 ? 'Votata: conta come una richiesta in più' : 'Voto aggiornato'); }
      const so = e.target.closest('[data-sopen]'); if (so) { if (P.busy()) return toast('Ferma prima la registrazione'); if ((o.querySelector('#fbTi').value + o.querySelector('#fbBo').value).trim() && !confirm('Lasci la richiesta che stavi scrivendo?')) return; close(); return boardDetail(so.dataset.sopen); }
      const pr = e.target.closest('[data-pr]'); if (pr) { prio = pr.dataset.pr; o.querySelectorAll('[data-pr]').forEach(x => x.classList.toggle('on', x === pr)); return; }
      if (e.target.id !== 'fbGo') return;
      const title = o.querySelector('#fbTi').value.trim(), body = o.querySelector('#fbBo').value.trim(); if (!title) return o.querySelector('#fbTi').focus();
      if (!ar) { toast('Scegli l\'area dell\'app'); return o.querySelector('#fbAr').focus(); }
      if (P.busy()) return toast('Ferma prima la registrazione');
      const go = e.target; go.disabled = true; go.textContent = 'Invio…';
      const up = await upload(P.files, t => go.textContent = t);
      const N = window.__NATIVE_APP, dev = (N ? 'app ' + (N.platform || 'telefono') + ' build ' + (N.build || '?') + ' · ' : '') + (/(iPhone|iPad|Android[^;)]*|Windows NT|Mac OS X|Linux)/.exec(navigator.userAgent) || [''])[0] + ' · ' + innerWidth + 'px';
      const r = await sb.from('feedback').insert({ user_id: me.id, role: prof && prof.role, name: prof && prof.name, kind, status: 'new', title, body: body || null, prio, files: up, page: lastPage || null, device: dev, shared: true, anon, area: ar }).select('*').single();
      if (r.error) { go.disabled = false; go.textContent = 'Pubblica la richiesta'; return toast('Non inviata: ' + r.error.message); }
      close(); toast(up.length < P.files.length ? 'Pubblicata, ma qualche allegato non è stato caricato' : 'Pubblicata in bacheca. Davide riceve subito una notifica.');
      tab = kind; localStorage.setItem('fbTab', tab); mode = 'board'; localStorage.setItem('fbMode', mode); side = admin ? 'all' : 'client'; sort = 'new'; localStorage.setItem('fbSort', sort); await load(); draw();
    });
  }

  box.addEventListener('click', e => {
    const vb = e.target.closest('[data-vote]'); if (vb) return vote(+vb.dataset.id, +vb.dataset.vote);
    const md = e.target.closest('[data-mode]'); if (md) { mode = md.dataset.mode; localStorage.setItem('fbMode', mode); return draw(); }
    const sd = e.target.closest('[data-side]'); if (sd) { side = sd.dataset.side; localStorage.setItem('fbSide', side); return draw(); }
    const so = e.target.closest('[data-sort]'); if (so) { sort = so.dataset.sort; localStorage.setItem('fbSort', sort); return draw(); }
    const pb = e.target.closest('[data-pub]'); if (pb) return boardDetail(pb.dataset.pub);
    const k = e.target.closest('[data-k]'); if (k) { tab = k.dataset.k; localStorage.setItem('fbTab', tab); return draw(); }
    if (e.target.closest('[data-new]')) return form();
    if (e.target.closest('[data-stv]')) { stV = !stV; if (admin) stF = stV ? 'verify' : 'open'; return draw(); }
    const c = e.target.closest('[data-open]'); if (c) return detail(c.dataset.open);
  });
  box.addEventListener('change', e => { if (e.target.id === 'fbSt') { stF = e.target.value; stV = (stF === 'verify'); draw(); } if (e.target.id === 'fbArea') { area = e.target.value; draw(); } });
  document.addEventListener('click', async e => {
    const rb = e.target.closest('[data-fb-mretry]'); if (!rb) return;
    const p = rb.dataset.fbMretry; if (!p) return;
    rb.disabled = true; rb.textContent = 'Riprovo…';
    delete urls[p];
    try {
      const { sb } = dc();
      const r = await sb.storage.from('feedback').createSignedUrl(p, 3600);
      if (r && r.data && r.data.signedUrl) { urls[p] = r.data.signedUrl; toast('Allegato ricaricato: riapri o aggiorna la vista'); rb.parentElement.innerHTML = `<a class="fbX" href="${esc(urls[p])}" target="_blank" rel="noopener">Apri allegato</a>`; }
      else { rb.disabled = false; rb.textContent = 'Riprova'; toast('Allegato non disponibile sullo storage'); }
    } catch (err) { rb.disabled = false; rb.textContent = 'Riprova'; toast('Errore caricamento allegato'); }
  });
  box.addEventListener('input', e => { if (e.target.id === 'fbQ') { q = e.target.value; drawList(); } });

  const st = document.createElement('style');
  st.textContent = `.fbK{display:flex;gap:6px;overflow-x:auto;padding:6px 0;scrollbar-width:none}.fbK::-webkit-scrollbar{display:none}
.fbK button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 13px;font-weight:700;cursor:pointer;min-height:38px;white-space:nowrap;flex:none}
.fbK button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}.fbK button span{display:inline-block;min-width:18px;padding:0 5px;border-radius:99px;background:var(--ice);color:var(--blk);font-size:12px;margin-left:2px}
.fbBar{display:flex;gap:8px;align-items:center;margin:8px 0 12px;flex-wrap:wrap}
.fbMo,.fbSo{display:inline-flex;border:1.5px solid var(--line);border-radius:99px;padding:3px;gap:2px;background:var(--bg);margin:6px 0}.fbMo button,.fbSo button{border:0;background:none;color:inherit;font:inherit;font-weight:700;padding:7px 13px;border-radius:99px;cursor:pointer;min-height:34px}
.fbMo button.on,.fbSo button.on{background:var(--blk);color:var(--tx-onacc,#fff)}
.fbSd{display:flex;gap:6px;overflow-x:auto;padding:4px 0;scrollbar-width:none}.fbSd button{flex:none;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:7px 12px;font-weight:700;cursor:pointer;white-space:nowrap}
.fbSd button.on{border-color:var(--blu);background:var(--ice);color:var(--blu2)}.fbSd span{font-weight:800}.fbSd em{font-style:normal;font-size:11px;color:var(--mut);font-weight:600}
.fbHint{margin:0 0 8px}#fbQ{border:1.5px solid var(--line);border-radius:12px;padding:9px 12px;font:inherit;background:var(--bg);color:inherit;min-height:40px}
.fbC.fbC2{display:flex;gap:12px;align-items:flex-start;padding:12px}.fbIn{flex:1;min-width:0;text-align:left;background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0}
.fbV{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:44px}.fbV button{border:1.5px solid var(--line);background:var(--bg);color:var(--mut);width:40px;height:32px;border-radius:10px;cursor:pointer;font-size:13px}
.fbV button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}.fbV button.on.dn{background:var(--blk);border-color:var(--blk)}.fbV b{font-size:17px}
.fbRk{font-weight:800;font-size:12px;padding:3px 8px;border-radius:99px;background:var(--blk);color:var(--tx-onacc,#fff)}.fbRk.top{background:linear-gradient(135deg,#5fb4ff,#1572e8)}
.fbAr{font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;border:1px dashed var(--line)}
.fbVB{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}.fbVB button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:9px 14px;font-weight:700;cursor:pointer}
.fbVB button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}.fbVB button.on.dn{background:var(--blk);border-color:var(--blk)}.fbVB span{color:var(--mut);font-size:14px}
.fbSim{margin-top:10px;border:1.5px solid var(--blu);background:var(--ice);border-radius:14px;padding:10px}.fbSim>b{display:block;font-size:13px;margin-bottom:6px;color:var(--blu2)}
.fbSi{display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line)}.fbSi .fbV{flex-direction:row;min-width:0}.fbSi .fbV button{width:34px;height:28px}.fbSi .fbV b{font-size:14px;min-width:18px;text-align:center}
.fbSi .lnk{text-align:left;flex:1;min-width:0}.fbSi .lnk span{display:block;font-weight:700}.fbSi .lnk small{display:block;color:var(--mut);font-size:12px}
.fbCk{display:flex!important;gap:6px;align-items:center;font-weight:600!important;margin:6px 0 0!important}.fbCk input{width:auto!important}
.fbPriv{background:var(--ice2,var(--ice));border-radius:10px;padding:8px 10px}
.fbL{display:grid;gap:10px}.fbC{display:block;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer;border:1px solid var(--line);border-radius:16px;padding:12px 14px;background:var(--bg)}.fbC.st-done,.fbC.st-rejected{opacity:.75}.fbC.fbU{border-color:var(--blu);box-shadow:0 0 0 1px var(--blu)}
.fbH{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.fbH small{margin-left:auto;color:var(--mut);font-size:12px}
.fbT,.fbS,.fbP{font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;background:var(--ice)}.fbT.k-bug{background:#fde3e3;color:var(--tx-err,#a11)}.fbT.k-feature{background:var(--blu);color:var(--tx-onacc,#fff)}
.fbVf,.fbVb{border:1.5px solid var(--blu);border-radius:14px;padding:10px 12px;margin:10px 0;background:color-mix(in srgb,var(--blu) 7%,var(--bg))}.fbVf p{margin:4px 0 8px;font-size:14px}.fbVf textarea{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;padding:6px 10px;font:inherit;background:var(--bg);color:inherit}.fbVf div{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.fbVb{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.fbVb b{width:100%}.fbVb span{width:100%;font-size:13px;color:var(--mut)}.st-verify .fbS{background:color-mix(in srgb,var(--blu) 12%,var(--bg));color:var(--blu);border-color:var(--blu)}.fbBar .chip.on{background:var(--blu);color:#fff;border-color:var(--blu)}
.fbS{border:1px solid var(--line);background:none}.st-done .fbS{background:#e3f6e8;color:var(--tx-ok,#1b7a3a);border-color:var(--tx-ok,#bfe5cb)}.fbP{background:none;color:var(--mut)}
.fbTi{display:block;font-size:16px}.fbB{display:block;margin:4px 0;color:var(--mut);font-size:14px}.fbM{display:block;color:var(--mut);font-size:12px;margin-top:4px}
.fbR{margin-top:8px;background:var(--ice);border-radius:12px;padding:8px 10px;font-size:14px}.fbR small{display:block;color:var(--blu2);font-weight:700;font-size:12px;margin-bottom:2px}
.fbF{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.fbF img{width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}.fbF video{width:100%;max-width:360px;max-height:320px;border-radius:10px;background:#000}
.fbAu{width:100%;max-width:360px}.fbAu small{display:block;font-size:12px;opacity:.8}.fbAu audio{width:100%}.fbX{font-size:13px;text-decoration:underline;color:inherit}
.fbA{display:flex;gap:8px;align-items:center;margin-top:10px}.fbA label{font-weight:700;font-size:13px;margin:0}.fbA select{width:auto}
.fbCh{font-size:15px;margin:16px 0 6px}.fbTh{display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow:auto;padding:2px}
.fbMsg{align-self:flex-start;max-width:88%;background:var(--ice);border-radius:14px 14px 14px 4px;padding:8px 11px;font-size:14px}.fbMsg.me{align-self:flex-end;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:14px 14px 4px 14px}
.fbMsg small{display:block;font-size:11px;opacity:.75;margin-bottom:2px}.fbMsg small .lnk{color:inherit;text-decoration:underline;font-size:11px;padding:0;background:none;border:0;cursor:pointer}.fbMsg.me .fbX{color:var(--tx-onacc,#fff)}
.fbW{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}
.fbAt{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.fbAt .chip{cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-weight:700}.fbAt .chip.rec{background:#e53935;color:var(--tx-onacc,#fff);border-color:var(--tx-err,#e53935)}
.fbPv{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.fbPi{position:relative}.fbPi img,.fbPi video{width:84px;height:84px;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block;background:#000}.fbPi audio{width:220px;display:block}
.fbPi button{position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:99px;border:0;background:var(--blk);color:var(--tx-onacc,#fff);cursor:pointer;line-height:1}
.fbO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:75;display:flex;align-items:flex-end;justify-content:center}
.fbO .bx{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:640px;max-height:94vh;overflow:auto;padding:16px 16px 24px}
@media(min-width:700px){.fbO{align-items:center}.fbO .bx{border-radius:20px}}
.fbO .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.fbO h2{margin:0;font-size:19px}.fbO .x{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit}
.fbO label{display:block;font-size:13px;font-weight:700;margin:12px 0 4px}.fbO .fbAt label{margin:0;font-size:14px}.fbO input,.fbO textarea{width:100%;box-sizing:border-box}`;
  document.head.appendChild(st);

  const show = async () => { if (location.hash !== '#idee' || !dc().me) return; if (box.querySelector('.fbL')) draw(); else if (!document.querySelector('#v-idee .dcSnap')) box.innerHTML = '<h1>Idee e segnalazioni</h1><p class="note">Carico…</p>'; try{await load();}catch(e){} draw(); if (!box.querySelector('.fbL .fbC,.fbL .fbC2')) setTimeout(()=>{if(location.hash==='#idee')show();},4000); box.dataset.ok = 1; paintBadge(); const pf=sessionStorage.getItem('fbFocus'); if(pf) setTimeout(()=>focusIdea(pf),80); setTimeout(markSectionSeen, 1500); };
  addEventListener('hashchange', show); addEventListener('dc-auth', show); show();
  // classifica per l'assistente AI e per altre sezioni: totale (nessun filtro) o per categoria/area/lato
  async function ranking(o) { o = o || {}; const { sb } = dc(); if (!sb) return [];
    const r = await sb.rpc('feedback_ranking', { p_kind: o.kind || null, p_area: o.area || null, p_side: o.side || null, p_open: !!o.open, p_limit: o.limit || 50 });
    return (r.data || []).map(x => Object.assign(x, { kind_label: KL[x.kind], area_label: AL[x.area] || 'Altro', side_label: SIDEL[x.side], status_label: STL[x.status] })); }
  async function rankingText(o) { const L = await ranking(o); return L.map(x => `${x.pos}. [${x.kind_label} · ${x.area_label} · ${x.side_label} · ${x.status_label}] ${x.title} — punteggio ${x.score} (${x.up} positivi, ${x.down} negativi, ${x.comments} commenti)`).join('\n'); }
  window.FEEDBACK = { focus: id => { try{sessionStorage.setItem('fbFocus',id);}catch(e){} mode='mine'; localStorage.setItem('fbMode',mode); if(location.hash!=='#idee')location.hash='#idee'; load().then(()=>{draw(); focusIdea(id);}); }, open: form, ranking, rankingText, areas: AREAS, kinds: K, ready: true, badgeCount, unreadList: () => rows.filter(needsAttn).map(x => ({ id: x.id, title: x.title, kind: x.kind, status: x.status, unread: unread(x), at: x.created_at, name: x.name || '' })), listAll: () => rows.slice(0, 60).map(x => ({ id: x.id, title: x.title, kind: x.kind, status: x.status, unread: unread(x), attn: needsAttn(x), at: x.created_at, name: x.name || '' })), refreshBadge: badgeLoad, markSeen: id => { const x = rows.find(y => String(y.id) === String(id)); const me = dc().me; if (!me) return; const M = msgs[id] || []; localStorage.setItem('fbSeen:' + me.id + ':' + id, M.length ? Date.parse(M[M.length - 1].created_at) : Date.now()); if (window.NB && x) NB.see([fbNewK(x), fbStK(x)], 'idee'); paintBadge(); } };
})();
