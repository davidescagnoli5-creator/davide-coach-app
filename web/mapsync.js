/* Mappa condivisa coach ↔ cliente (tabella maps), commenti e proposte per fase/fronte (map_notes) con approvazione del coach,
   notifiche, punti/livelli/badge (tabella points). Si aggancia a window.MAPAPI (app.js) e agli eventi dc-auth, dc-map, dc-mapdraw. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const API = () => window.MAPAPI;
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._m); t._m = setTimeout(() => t.hidden = true, 3800); } };
  const FRN = { all: 'Allenamento', ali: 'Alimentazione', int: 'Integrazione', vita: 'Stile di vita', gen: 'Generale' };
  const fmt = d => new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const sec = $('v-mappa'); if (!sec) return;

  const st = document.createElement('style');
  st.textContent = `#msBar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}
#msBar select{width:auto;min-width:200px;min-height:40px}
#msBar .msB{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:8px 14px;font-weight:700;cursor:pointer;min-height:40px;position:relative}
#msBar .msB:hover{border-color:var(--blu)}
#msBar .msB b.n{background:#e53935;color:var(--tx-onacc,#fff);border-radius:99px;font-size:11px;padding:1px 7px;margin-left:6px}
.msN{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--bg)}
.msN.pro{border-left:4px solid var(--blu)}
.msN small{color:var(--mut);display:block;font-size:12px;margin-bottom:4px}
.msN .tg{display:inline-block;font-size:11px;font-weight:800;border-radius:99px;padding:2px 8px;margin-right:6px;background:var(--ice);color:var(--blu2)}
.msN .tg.ok{background:#e3f6e8;color:var(--tx-ok,#1b7a3a)}.msN .tg.no{background:#fde8e8;color:var(--tx-err,#b3261e)}.msN .tg.wt{background:#fff4d6;color:var(--tx-warn,#8a5a00)}
.msN .rp{margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--ice);font-size:14px}
.msN .act{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.msN .act textarea{flex-basis:100%}
.msN .act button,.msF .row button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font-weight:700;cursor:pointer}
.msN .act .ok{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.msF{margin-top:8px}.msF .row{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}.msF .row button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.msF textarea{width:100%;box-sizing:border-box}
.msO{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:70;display:flex;align-items:center;justify-content:center;padding:12px}
.msO .bx{background:var(--bg);color:var(--ink);border-radius:20px;max-width:680px;width:100%;max-height:90vh;overflow:auto;padding:18px 18px 22px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.msO .hd{display:flex;justify-content:space-between;gap:10px;align-items:center}.msO .hd h2{margin:0;font-size:20px}
.msO .x{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit}
.msO select{width:100%;margin:6px 0}
.msLv{display:flex;gap:14px;align-items:center;margin:12px 0}.msLv .ring{width:70px;height:70px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:24px;color:var(--blu2);flex:none}
.msLv .bar{height:10px;border-radius:99px;background:var(--ice);overflow:hidden;margin-top:6px}.msLv .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--blu),var(--cry))}
.msBd{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:8px}
.msBd div{border:1px solid var(--line);border-radius:14px;padding:10px;text-align:center;font-size:13px}.msBd div.off{opacity:.38;filter:grayscale(1)}
.msBd div b{display:block;font-size:26px;margin-bottom:4px}
.msH{font-size:13px;color:var(--mut);margin-top:12px}.msH div{display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:5px 0}`;
  document.head.appendChild(st);

  // barra sopra le viste: scelta cliente (coach), commenti e proposte, livello
  const bar = document.createElement('div'); bar.id = 'msBar'; bar.hidden = true;
  const out = $('mOut'); { const an = sec.querySelector('.mvSw') || out; an.parentNode.insertBefore(bar, an); }

  let me = null, prof = null, who = null, clients = [], notes = [], pts = [], chan = null, pushT = null, lastAt = '', err = '', applying = false;
  const ownerPro = () => isPro() ? me.id : prof.pro_id;
  const cName = id => id === (me && me.id) ? 'Tu' : isPro() ? ((clients.find(c => c.id === id) || {}).name || 'Cliente') : 'Coach';
  const mine = n => n.author === me.id;
  const unseen = n => !mine(n) && (isPro() ? !n.seen_by_pro : !n.seen_by_client);

  /* ---------- notifiche ---------- */
  function navBadge() {
    const n = notes.filter(unseen).length;
    document.querySelectorAll('[data-k="mappa"]').forEach(a => { let b = a.querySelector('.ms-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge ms-nb'; a.appendChild(b); } b.textContent = n; });
  }
  function notify(title, body) {
    toast(title + (body ? ': ' + body.slice(0, 80) : ''));
    try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body: body || '', icon: '/icon-192.png' }); } catch (e) {}
  }
  const askNotif = () => { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} };
  async function markSeen() {
    if (!me || location.hash !== '#mappa' || document.hidden) return;
    const ids = notes.filter(n => unseen(n) && n.client_id === who).map(n => n.id); if (!ids.length) return;
    const col = isPro() ? 'seen_by_pro' : 'seen_by_client';
    notes.forEach(n => { if (ids.includes(n.id)) n[col] = true; }); navBadge(); paintBar();
    await dc().sb.from('map_notes').update({ [col]: true }).in('id', ids);
  }

  /* ---------- mappa condivisa ---------- */
  function safeSet(m, keep) { applying = true; try { API().set(m, keep); } catch (e) { console.error('[mapsync] disegno mappa', e); } applying = false; }
  async function loadMap() {
    if (!who || !API()) return; // AX r43: MAPAPI non ancora pronta: niente errore in barra, ci ripensa il prossimo dc-auth/dc-mapdraw
    const r = await dc().sb.from('maps').select('data,updated_at,updated_by').eq('client_id', who).maybeSingle();
    if (r.error) { err = r.error.message; paintBar(); return; }
    err = '';
    if (r.data && r.data.data && r.data.data.phases) { lastAt = r.data.updated_at; safeSet(r.data.data, true); }
    else if (isPro()) { safeSet(null); }
    else if (API().get()) push(true);
  }
  function push(now) {
    if (applying || !me || !who || !API()) return; const pid = ownerPro(); if (!pid) return;
    clearTimeout(pushT);
    pushT = setTimeout(async () => {
      let m = API().get(); if (!m) return;
      if (!isPro()) { // il cliente non genera/modifica la mappa: può solo aggiungere i suoi feedback
        const cur = await dc().sb.from('maps').select('data').eq('client_id', who).maybeSingle();
        if (!cur.data || !cur.data.data) return; // nessuna mappa del professionista: niente da scrivere
        m = Object.assign({}, cur.data.data, { fb: m.fb || {} });
      }
      const r = await dc().sb.from('maps').upsert({ client_id: who, pro_id: pid, data: m, updated_by: me.id, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }).select('updated_at').maybeSingle();
      if (r.error) { err = r.error.message; paintBar(); } else if (r.data) lastAt = r.data.updated_at;
    }, now ? 10 : 1200);
  }
  addEventListener('dc-map', () => push());

  // il coach sceglie di chi è la mappa
  const OWN = 'mapOwn', WHO = 'mapWho';
  window.MAPWHO = () => who; // usato da app.js per caricare i piani del cliente giusto nella timeline
  window.mapOpen = id => { if (location.hash !== '#mappa') location.hash = '#mappa'; if (id !== who) pick(id); }; // dalla scheda cliente del coach
  async function pick(id) {
    if (!isPro()) return;
    const was = who;
    if (!was && id) { try { localStorage.setItem(OWN, JSON.stringify(API().get() || null)); } catch (e) {} }
    who = id || null; localStorage.setItem(WHO, who || '');
    if (!who) { applying = true; let m = null; try { m = JSON.parse(localStorage.getItem(OWN) || 'null'); } catch (e) {} API().set(m); applying = false; }
    else await loadMap();
    sub(); paintBar(); markSeen();
  }

  /* ---------- note (commenti e proposte) ---------- */
  async function loadNotes() {
    const sb = dc().sb; const q = sb.from('map_notes').select('*').order('created_at', { ascending: true }).limit(1000);
    const r = await (isPro() ? q.eq('pro_id', me.id) : q.eq('client_id', me.id));
    if (r.error) { err = r.error.message; notes = []; } else notes = r.data || [];
    navBadge();
  }
  const noteList = (ph, fr) => notes.filter(n => n.client_id === who && (ph == null || n.phase === ph) && (fr == null || (n.front || 'gen') === fr));
  function noteHTML(n) {
    const stg = n.kind !== 'proposal' ? '' : n.status === 'approved' ? '<span class="tg ok">Approvata</span>' : n.status === 'rejected' ? '<span class="tg no">Non approvata</span>' : '<span class="tg wt">In attesa del coach</span>';
    const fromPro = n.author === n.pro_id;
    const canDecide = isPro() && !fromPro && n.status === 'open';
    return `<div class="msN ${fromPro ? 'pro' : ''}" data-n="${n.id}"><small>${esc(fromPro ? (isPro() ? 'Tu (coach)' : 'Coach') : cName(n.author))} · ${fmt(n.created_at)}${n.phase != null ? ' · Fase ' + (n.phase + 1) : ''} · ${FRN[n.front || 'gen'] || ''}</small>
      <span class="tg">${n.kind === 'proposal' ? 'Proposta di modifica' : 'Commento'}</span>${stg}<div style="margin-top:6px;white-space:pre-wrap">${esc(n.body)}</div>
      ${n.reply ? `<div class="rp"><b>${isPro() ? 'Tua risposta' : 'Risposta del coach'}:</b> ${esc(n.reply)}</div>` : ''}
      ${canDecide ? `<div class="act"><textarea rows="2" placeholder="${n.kind === 'proposal' ? 'Motivo o indicazioni (facoltativo)' : 'Rispondi al cliente'}"></textarea>${n.kind === 'proposal' ? '<button type="button" class="ok" data-dec="approved">Approva</button><button type="button" data-dec="rejected">Non approvare</button>' : '<button type="button" class="ok" data-dec="reply">Rispondi</button>'}</div>` : ''}
      ${mine(n) && n.status === 'open' && !n.reply ? '<div class="act"><button type="button" data-del>Elimina</button></div>' : ''}</div>`;
  }
  const formHTML = (ph, fr, withPick) => `<div class="msF" data-ph="${ph ?? ''}" data-fr="${fr || ''}">
    ${withPick ? `<select data-pf>${['gen', 'all', 'ali', 'int', 'vita'].map(k => `<option value="${k}" ${k === (fr || 'gen') ? 'selected' : ''}>${FRN[k]}</option>`).join('')}</select>` : ''}
    <div class="row" ${isPro() ? 'hidden' : ''}><button type="button" data-kind="comment" class="on">Commento</button><button type="button" data-kind="proposal">Proposta di modifica</button></div>
    <textarea rows="2" placeholder="${isPro() ? 'Scrivi al cliente su questa fase…' : 'Domande, dubbi o una proposta di modifica per il coach…'}"></textarea>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="ok" data-send style="background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)">Invia</button></div></div>`;
  async function wire(root, redraw) {
    root.querySelectorAll('.msF [data-kind]').forEach(b => b.onclick = () => { b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    root.querySelectorAll('.msF [data-send]').forEach(b => b.onclick = async () => {
      const f = b.closest('.msF'), ta = f.querySelector('textarea'), body = ta.value.trim(); if (!body) { ta.focus(); return; }
      const kind = f.querySelector('[data-kind].on').dataset.kind, sel = f.querySelector('[data-pf]');
      const front = sel ? sel.value : (f.dataset.fr || 'gen'), phase = f.dataset.ph === '' ? (API().sel() ?? 0) : +f.dataset.ph;
      b.disabled = true;
      const row = { client_id: who, pro_id: ownerPro(), author: me.id, phase, front, kind, body, status: 'open', seen_by_pro: isPro(), seen_by_client: !isPro() };
      const r = await dc().sb.from('map_notes').insert(row).select('*').single();
      b.disabled = false;
      if (r.error) { toast('Non inviato: ' + r.error.message); return; }
      if (!notes.some(n => n.id === r.data.id)) notes.push(r.data);
      ta.value = ''; toast(kind === 'proposal' ? 'Proposta inviata al coach' : 'Inviato');
      if (!isPro()) award([{ kind: 'map_note', ref: String(r.data.id), pts: 5 }]);
      askNotif(); redraw(); paintBar();
    });
    root.querySelectorAll('.msN [data-dec]').forEach(b => b.onclick = async () => {
      const box = b.closest('.msN'), id = +box.dataset.n, reply = box.querySelector('textarea').value.trim(), d = b.dataset.dec;
      const up = d === 'reply' ? { reply, seen_by_client: false } : { status: d, reply: reply || null, decided_at: new Date().toISOString(), seen_by_client: false };
      if (d === 'reply' && !reply) { box.querySelector('textarea').focus(); return; }
      b.disabled = true; const r = await dc().sb.from('map_notes').update(up).eq('id', id).select('*').single(); b.disabled = false;
      if (r.error) { toast('Non salvato: ' + r.error.message); return; }
      const i = notes.findIndex(n => n.id === id); if (i >= 0) notes[i] = r.data;
      toast(d === 'approved' ? 'Proposta approvata: aggiorna i testi della fase se serve' : d === 'rejected' ? 'Proposta non approvata' : 'Risposta inviata');
      if (d === 'approved') { const ph = r.data.phase; API().edit(true); if (ph != null) API().open(ph); }
      redraw(); paintBar();
    });
    root.querySelectorAll('.msN [data-del]').forEach(b => b.onclick = async () => {
      const id = +b.closest('.msN').dataset.n; const r = await dc().sb.from('map_notes').delete().eq('id', id);
      if (r.error) { toast(r.error.message); return; } notes = notes.filter(n => n.id !== id); redraw(); paintBar();
    });
  }
  // nel dettaglio fase (sotto ogni fronte) le note sostituiscono il feedback locale
  function inject() {
    if (!me || !who || !API().get()) return;
    const ph = API().sel() ?? 0;
    out.querySelectorAll('form.fbf[data-fb]').forEach(f => { const d = f.closest('details'); d.dataset.msfr = f.dataset.fb.split('.')[1]; });
    out.querySelectorAll('details[data-msfr]').forEach(d => {
      const fr = d.dataset.msfr, sm = d.querySelector('summary'); const L = noteList(ph, fr);
      const nn = L.filter(unseen).length;
      sm.innerHTML = `Commenti e proposte${L.length ? ` (${L.length})` : ''}${nn ? ' <b style="color:var(--tx-err,#e53935)">●</b>' : ''}`;
      [...d.children].forEach(c => { if (c !== sm) c.remove(); });
      const box = document.createElement('div'); box.innerHTML = `<p class="note">${isPro() ? 'Commenti e proposte del cliente su questo fronte. Le proposte si approvano o no, con una risposta.' : 'Domande, dubbi o proposte di modifica: il coach le legge e risponde qui.'}</p>${L.map(noteHTML).join('')}${formHTML(ph, fr)}`;
      d.appendChild(box); wire(box, () => mapRedraw(ph, fr));
    });
    out.querySelectorAll('.msF[data-fr]').forEach(f => { const d = f.closest('details'); if (d && noteList(ph, f.dataset.fr).some(unseen)) d.open = true; });
  }
  // ridisegna il fronte lasciando aperto il riquadro
  function mapRedraw(ph, fr) { inject(); const d = [...out.querySelectorAll('.msF')].find(f => f.dataset.fr === fr); if (d) d.closest('details').open = true; }
  addEventListener('dc-mapdraw', () => { inject(); markSeen(); });
  addEventListener('dc-auth', () => { loadBlock(); });

  // finestra: tutte le note della fase scelta (da Timeline, Percorso 3D e Plancia)
  function panel() {
    const M = API().get(); if (!M) { toast(isPro() ? 'Prima genera la mappa dal pannello qui sopra.' : 'La tua mappa è in preparazione: il tuo professionista la sta preparando.'); return; }
    let ph = API().sel() ?? 0;
    const o = document.createElement('div'); o.className = 'msO';
    const draw = () => {
      const L = noteList(ph, null);
      o.innerHTML = `<div class="bx"><div class="hd"><h2>Commenti e proposte</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
        <select data-ph>${M.phases.map((p, i) => `<option value="${i}" ${i === ph ? 'selected' : ''}>Fase ${p.n}: ${esc(p.name)}${noteList(i, null).some(unseen) ? ' ●' : ''}</option>`).join('')}</select>
        ${L.length ? L.map(noteHTML).join('') : '<p class="note">Ancora niente su questa fase.</p>'}
        <h3 style="margin:16px 0 4px;font-size:15px">Scrivi</h3>${formHTML(ph, 'gen', true)}</div>`;
      o.querySelector('[data-ph]').onchange = e => { ph = +e.target.value; draw(); };
      wire(o, draw);
    };
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) { o.remove(); API().open(ph); } });
    document.body.appendChild(o); draw(); markSeen();
  }

  /* ---------- punti, livelli, badge ---------- */
  const LVN = ['Partenza', 'In cammino', 'Costante', 'Determinato', 'Solido', 'Atleta', 'Esempio', 'Trascinatore', 'Maestro', 'Leggenda'];
  const lvOf = p => { const l = Math.min(10, Math.floor(Math.sqrt(p / 30)) + 1); return { l, name: LVN[l - 1], from: 30 * (l - 1) ** 2, to: l >= 10 ? null : 30 * l ** 2 }; };
  const BADGES = [
    ['🏋️', 'Primo allenamento', c => c.workout >= 1], ['🔟', '10 allenamenti', c => c.workout >= 10], ['🏆', '50 allenamenti', c => c.workout >= 50],
    ['🔥', '4 settimane di fila', c => c.streak >= 1], ['📋', 'Primo check-in', c => c.checkin >= 1], ['🗺️', 'Prima fase completata', c => c.phase1],
    ['⛰️', 'Metà percorso', c => c.half], ['💬', 'Ha detto la sua', c => c.map_note >= 1], ['🤝', 'Voce della community', c => c.community >= 5], ['⭐', 'Premiato dal coach', c => c.bonus >= 1]];
  async function loadPts(uid) {
    const r = await dc().sb.from('points').select('kind,ref,pts,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(2000);
    return r.error ? null : (r.data || []);
  }
  function stats(P) {
    const c = { total: 0 }; P.forEach(p => { c.total += p.pts; c[p.kind] = (c[p.kind] || 0) + 1; if (p.kind === 'community' && /^gc/.test(p.ref)) { c.community--; c.cheer = (c.cheer || 0) + 1; } });
    const M = API().get(); const weeks = new Set(P.filter(p => p.kind === 'map_week').map(p => +String(p.ref).replace(/\D/g, '')));
    if (M && M.phases) { c.phase1 = M.phases[0] && [...Array(M.phases[0].w1).keys()].every(w => weeks.has(w)); c.half = weeks.size >= Math.ceil(M.weeks / 2); }
    return c;
  }
  async function award(list) {
    if (!me || isPro() || !list.length) return;
    const rows = list.map(x => Object.assign({ user_id: me.id, pro_id: prof.pro_id || null }, x));
    const r = await dc().sb.from('points').upsert(rows, { onConflict: 'user_id,kind,ref', ignoreDuplicates: true });
    if (!r.error) { const P = await loadPts(me.id); if (P) { const before = lvOf(stats(pts).total).l; pts = P; const after = lvOf(stats(pts).total).l; if (after > before && !window.GAMI) notify('Livello ' + after + ' raggiunto', LVN[after - 1]); paintBar(); } } // con gami.js i livelli (1-50) li annuncia il server
  }
  /* r332: la lettura chiedeva una colonna che non esiste (created_at) e i punti di allenamenti e serie non arrivavano mai.
     Ripartono da questa data: lo storico (anche quello importato) non si trasforma in migliaia di punti tutti insieme. */
  const PTS_FROM = '2026-12-26';
  async function autoAward() {
    if (!me || isPro() || !prof.pro_id) return;
    const sb = dc().sb, L = [];
    const M = API().get();
    if (M && M.start) { const wk = Math.floor((Date.now() - new Date(M.start + 'T12:00')) / (7 * 864e5)); for (let w = 0; w < Math.min(wk, M.weeks); w++) L.push({ kind: 'map_week', ref: 'w' + w + ':' + M.start, pts: 10 }); }
    const [wl, fa] = await Promise.all([sb.from('workout_logs').select('id,done_at').eq('client_id', me.id).order('done_at', { ascending: false }).limit(2000), sb.from('form_assign').select('id,status').eq('client_id', me.id).eq('status', 'done')]);
    const logs = wl.data || []; logs.filter(l => l.done_at >= PTS_FROM).forEach(l => L.push({ kind: 'workout', ref: String(l.id), pts: 20 }));
    (fa.data || []).forEach(a => L.push({ kind: 'checkin', ref: String(a.id), pts: 15 }));
    const wkOf = d => Math.floor((new Date(d) - new Date('2024-01-01')) / (7 * 864e5)); const W = [...new Set(logs.map(l => wkOf(l.done_at)))].sort((a, b) => a - b);
    // serie: 30 punti ogni 4 settimane di fila con almeno un allenamento (la 4ª, l'8ª…), non a ogni settimana in più
    let run = 0; W.forEach((w, i) => { run = i && W[i - 1] === w - 1 ? run + 1 : 1; if (run % 4 === 0 && w >= wkOf(PTS_FROM)) L.push({ kind: 'streak', ref: 'k' + w, pts: 30 }); });
    // traguardi della mappa per la gamification (step 55): fase completata e metà percorso
    const c0 = stats(pts); if (c0.phase1) L.push({ kind: 'badge', ref: 'phase1', pts: 0 }); if (c0.half) L.push({ kind: 'badge', ref: 'half', pts: 0 });
    if (L.length) await award(L);
  }
  window.DCPOINTS = { award: (kind, ref, p) => award([{ kind, ref: String(ref), pts: p }]) };

  /* stato di blocco reale per l'ostacolo sulla mappa: requisiti in attesa (check-in/questionari) */
  async function loadBlock() {
    if (!me || isPro()) { window.MAPBLOCK = {}; return; }
    try {
      const r = await dc().sb.from('form_assign').select('kind,status,period_key,cadence').eq('client_id', me.id).neq('status', 'done').limit(20);
      const pend = (r.data || []).filter(a => a.status !== 'done' && (!window.COMPITI || window.COMPITI.isPending(a)));
      const kinds = [...new Set(pend.map(a => a.kind === 'check' ? 'il check-in' : 'il questionario'))];
      window.MAPBLOCK = { pending: pend.length, pendingTxt: kinds.join(' e ') };
    } catch (e) { window.MAPBLOCK = {}; }
    try { if (API().get()) API().set(API().get(), true); } catch (e) {}
  }

  async function levelPanel() {
    const uid = isPro() ? who : me.id; if (!uid) return;
    const P = isPro() ? (await loadPts(uid)) || [] : pts; const c = stats(P), lv = lvOf(c.total);
    const pct = lv.to ? Math.round((c.total - lv.from) / (lv.to - lv.from) * 100) : 100;
    const KN = { workout: 'Allenamento', checkin: 'Check-in', map_week: 'Settimana del percorso', map_note: 'Commento sulla mappa', community: 'Community', diary: 'Diario', streak: 'Serie di 4 settimane', badge: 'Badge', bonus: 'Bonus del coach' };
    const o = document.createElement('div'); o.className = 'msO';
    o.innerHTML = `<div class="bx"><div class="hd"><h2>${isPro() ? 'Punti di ' + esc(cName(uid)) : 'I tuoi punti'}</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
      <div class="msLv"><div class="ring" style="background:conic-gradient(var(--blu) ${pct}%,var(--ice) 0)"><span style="background:var(--bg);width:54px;height:54px;border-radius:50%;display:grid;place-items:center">${lv.l}</span></div>
      <div style="flex:1"><b style="font-size:18px">Livello ${lv.l} · ${lv.name}</b><div class="note">${c.total} punti${lv.to ? ` · ${lv.to - c.total} al livello ${lv.l + 1}` : ' · livello massimo'}</div><div class="bar"><i style="width:${pct}%"></i></div></div></div>
      <p class="note" style="margin:0">Allenamento registrato 20 · check-in 15 · settimana del percorso 10 · 4 settimane di fila 30 · commento o proposta 5 · post in community 5.</p>
      <h3 style="margin:14px 0 4px;font-size:15px">Prossimi traguardi</h3>
      <div class="msH">${(() => { const out = [];
        if (lv.to) out.push(`<div><span>⭐ Livello ${lv.l + 1} · ${LVN[lv.l]}</span><b>${lv.to - c.total} punti</b></div>`);
        const M = API().get(); if (M && M.phases) { const wk = Math.floor((Date.now() - new Date(M.start + 'T12:00')) / (7 * 864e5)); const nx = M.phases.find(p => wk < p.w1); if (nx && wk >= nx.w0) out.push(`<div><span>🗺️ Fine fase «${esc(nx.name)}»</span><b>${nx.w1 - wk} sett.</b></div>`); }
        BADGES.filter(b => !b[2](c)).slice(0, 3).forEach(b => out.push(`<div><span>${b[0]} ${b[1]}</span><b>da sbloccare</b></div>`));
        return out.join('') || '<div><span>Tutti i traguardi raggiunti: continua così.</span></div>'; })()}</div>
      <h3 style="margin:14px 0 4px;font-size:15px">Badge</h3><div class="msBd">${BADGES.map(b => `<div class="${b[2](c) ? '' : 'off'}"><b>${b[0]}</b>${b[1]}</div>`).join('')}</div>
      ${isPro() ? `<h3 style="margin:14px 0 4px;font-size:15px">Premia</h3><div class="msF"><input data-why placeholder="Motivo, es. ottima costanza a dicembre" style="width:100%;margin-bottom:6px"><div class="row">${[10, 25, 50, 100].map(v => `<button type="button" data-bon="${v}">+${v}</button>`).join('')}</div></div>` : ''}
      <div class="msH">${P.slice(0, 30).map(p => `<div><span>${KN[p.kind] || p.kind}${p.kind === 'bonus' && p.ref.includes('|') ? ': ' + esc(p.ref.split('|')[1]) : ''}</span><b>+${p.pts}</b></div>`).join('') || 'Ancora nessun punto.'}</div></div>`;
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) return o.remove();
      const b = e.target.closest('[data-bon]'); if (!b) return;
      const why = (o.querySelector('[data-why]').value.trim() || 'Bonus').slice(0, 80);
      const r = await dc().sb.from('points').insert({ user_id: uid, pro_id: me.id, kind: 'bonus', ref: Date.now() + '|' + why, pts: +b.dataset.bon });
      if (r.error) toast('Non assegnato: ' + r.error.message); else { toast('+' + b.dataset.bon + ' punti a ' + cName(uid)); o.remove(); levelPanel(); }
    });
    document.body.appendChild(o);
  }

  /* ---------- barra ---------- */
  function paintBar() {
    if (!me) { bar.hidden = true; return; }
    bar.hidden = false;
    const nn = notes.filter(n => n.client_id === who && unseen(n)).length, tot = notes.filter(n => n.client_id === who).length;
    const open = isPro() ? notes.filter(n => n.client_id === who && n.kind === 'proposal' && n.status === 'open').length : 0;
    const allUn = isPro() ? notes.filter(unseen) : [];
    const lv = lvOf(stats(pts).total);
    bar.innerHTML = `${isPro() ? `<select id="msWho" aria-label="Mappa di"><option value="">La mia mappa di prova</option>${clients.map(c => { const k = allUn.filter(n => n.client_id === c.id).length; return `<option value="${c.id}" ${c.id === who ? 'selected' : ''}>Mappa di ${esc(c.name || 'cliente')}${k ? ' (' + k + ' nuovi)' : ''}</option>`; }).join('')}</select>` : ''}
      ${who ? `<button type="button" class="msB" id="msNotes">💬 Commenti e proposte${tot ? ' (' + tot + ')' : ''}${nn ? `<b class="n">${nn}</b>` : ''}${open ? ` · ${open} da approvare` : ''}</button>` : ''}
      ${!isPro() && who ? `<button type="button" class="msB" id="msLv">⭐ Livello ${lv.l} · ${stats(pts).total} punti</button>` : ''}
      ${isPro() && who ? '<button type="button" class="msB" id="msLv">⭐ Punti e badge</button>' : ''}
      ${!isPro() && !prof.pro_id ? '<span class="note">Collegati al tuo coach per condividere la mappa.</span>' : ''}
      ${err ? `<span class="note" style="color:var(--tx-err,#c62828)">${/does not exist|schema cache|could not find the (table|function)|42p01|pgrst205|relation .* does not exist/i.test(err) ? 'Mappa condivisa non attiva: manca l\'aggiornamento del database (supabase/step8-mappa-condivisa.sql). La mappa resta visibile in locale; commenti e sincronizzazione si attivano dopo l\'aggiornamento.' : 'Sincronizzazione mappa momentaneamente non riuscita (rete o sessione): la mappa resta visibile, riprova tra poco.'}</span>` : ''}`;
    const s = $('msWho'); if (s) s.onchange = () => pick(s.value);
    const n = $('msNotes'); if (n) n.onclick = panel;
    const l = $('msLv'); if (l) l.onclick = () => (!isPro() && window.GAMI && window.GAMI.me()) ? window.GAMI.open('me') : levelPanel();
    if (l && !isPro() && window.GAMI && window.GAMI.me()) { const g = window.GAMI.me(); l.textContent = `⭐ Liv. ${g.lvl} · ${window.GAMI.tierOf(g.lvl)[0]} · ▲ +${Math.max(0, g.lvl - g.start_lvl)}`; }
    const ed = $('mEdit'); if (ed) { ed.hidden = !isPro() && !!me; if (ed.nextElementSibling) ed.nextElementSibling.hidden = ed.hidden; }
  }

  /* ---------- realtime ---------- */
  function sub() {
    const sb = dc().sb; if (chan) sb.removeChannel(chan);
    chan = sb.channel('map-' + me.id + '-' + (who || 'x'));
    if (who) chan.on('postgres_changes', { event: '*', schema: 'public', table: 'maps', filter: `client_id=eq.${who}` }, ({ new: n }) => {
      if (!n || !n.data || n.updated_by === me.id || n.updated_at === lastAt) return; lastAt = n.updated_at;
      safeSet(n.data, true); notify(isPro() ? 'Mappa aggiornata dal cliente' : 'Il coach ha aggiornato la tua mappa');
    });
    chan.on('postgres_changes', { event: '*', schema: 'public', table: 'map_notes', filter: isPro() ? `pro_id=eq.${me.id}` : `client_id=eq.${me.id}` }, ({ eventType, new: n, old: o }) => {
      if (eventType === 'DELETE') { notes = notes.filter(x => x.id !== (o && o.id)); }
      else { const i = notes.findIndex(x => x.id === n.id), prev = notes[i];
        if (i >= 0) notes[i] = n; else notes.push(n);
        if (eventType === 'INSERT' && n.author !== me.id) notify(isPro() ? `${cName(n.client_id)}: ${n.kind === 'proposal' ? 'nuova proposta sulla mappa' : 'nuovo commento sulla mappa'}` : 'Il coach ha scritto sulla tua mappa', n.body);
        if (eventType === 'UPDATE' && !isPro() && prev && prev.status !== n.status && n.status !== 'open') notify(n.status === 'approved' ? 'Il coach ha approvato la tua proposta' : 'Il coach non ha approvato la proposta', n.reply || n.body);
        else if (eventType === 'UPDATE' && !isPro() && prev && n.reply && n.reply !== prev.reply) notify('Il coach ha risposto', n.reply); }
      navBadge(); paintBar(); if (location.hash === '#mappa') { inject(); markSeen(); }
      const o2 = document.querySelector('.msO select[data-ph]'); if (o2) o2.dispatchEvent(new Event('change'));
    });
    if (!isPro()) chan.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'points', filter: `user_id=eq.${me.id}` }, async ({ new: n }) => { if (n.kind === 'bonus') { notify('Il coach ti ha dato +' + n.pts + ' punti', (n.ref.split('|')[1] || '')); const P = await loadPts(me.id); if (P) { pts = P; paintBar(); } } });
    // piani assegnati: timeline, scheda "Piani assegnati" e vista Nutrizione si aggiornano da soli quando il coach assegna/modifica/toglie un piano
    if (who) ['meal_plans', 'supp_plans', 'workouts'].forEach(tb => chan.on('postgres_changes', { event: '*', schema: 'public', table: tb, filter: `client_id=eq.${who}` }, () => {
      if (window.__plansRT) window.__plansRT(true);
      if (tb === 'meal_plans' && !isPro() && window.__planRefresh) window.__planRefresh();
      if (tb === 'supp_plans' && !isPro() && window.__suppView) window.__suppView();
    }));
    chan.subscribe();
  }

  /* ---------- avvio ---------- */
  let cur = null;
  async function start() {
    const d = dc(); me = d.me; prof = d.prof;
    if (!me || !prof) { bar.hidden = true; return; }
    if (cur === me.id) return; cur = me.id;
    if (isPro()) {
      const c = await d.sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'); clients = c.data || [];
      const w = localStorage.getItem(WHO) || ''; who = null;
      await loadNotes();
      if (w && clients.some(c => c.id === w)) await pick(w); else { sub(); paintBar(); }
    } else {
      who = prof.pro_id ? me.id : null;
      await loadNotes(); if (who) await loadMap();
      pts = (await loadPts(me.id)) || []; sub(); paintBar(); autoAward().catch(() => {});
    }
    inject();
  }
  addEventListener('dc-auth', () => { cur = null; start().catch(e => { err = (e && e.message) || String(e); paintBar(); }); });
  addEventListener('hashchange', () => { if (location.hash === '#mappa') markSeen(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) markSeen(); });
  if (window.DC) start();
})();
