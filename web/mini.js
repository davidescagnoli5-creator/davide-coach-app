/* Mini notifiche: piccoli eventi dei clienti che il professionista vede in Notifiche > Mini notifiche.
   Lato cliente registra in public.mini_events (supabase/mini-notifiche.sql):
     in      entrata nell'app (accesso con password, app aperta, ritorno dopo una pausa)
     out     uscita (tasto Esci, app chiusa o messa in secondo piano); se torna entro 2 minuti l'uscita viene tolta
     sec     sezione aperta (una volta per sezione per ogni entrata)
     install app installata sul dispositivo
   "Dispositivo nuovo" lo ricava il coach dalle entrate (prima volta di un dispositivo diverso dai precedenti),
   "Messaggio letto" dai read_at dei messaggi già caricati: nessuna scrittura in più.
   Lato coach: elenco per gruppi con orario esatto, filtri, scelta di cosa mostrare e di cosa conta nel numero rosso.
   Le mini notifiche non mandano push e di base non toccano il numero rosso: solo se il coach lo sceglie.
   Preferenze in profiles.prefs.notify.mini = { g: { acc: { off, badge }, ... }, seen: ms } */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const CP = () => window.COACHPRO || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const AWAY_MS = 2 * 60e3; // sotto i 2 minuti fuori dall'app non è un'uscita
  const isPro = () => ((dc().prof || {}).role) === 'pro';

  /* ---------------- dispositivo ---------------- */
  function device() {
    const N = window.__NATIVE_APP, ua = navigator.userAgent || '';
    const os = /iPhone|iPad|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'altro';
    const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'browser';
    let standalone = false; try { standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    const app = N ? 'app ' + (N.os === 'ios' ? 'iPhone' : 'Android') : standalone ? 'app installata' : 'browser';
    const mob = /Mobi|Android|iPhone|iPad/.test(ua);
    return { app, os, br, mob, label: N ? `App Meridian ${N.os === 'ios' ? 'iPhone' : 'Android'}` : standalone ? `App installata (${os})` : `${br} su ${os}${mob ? ' (telefono)' : ''}` };
  }

  /* ---------------- registrazione lato cliente ---------------- */
  let on = false, uid = null, tok = null, url = '', key = '', S = null, hadNoUser = false, authHooked = false;
  const sk = () => 'miniS:' + uid;
  const loadS = () => { try { return JSON.parse(localStorage.getItem(sk()) || 'null') || {}; } catch (e) { return {}; } };
  const saveS = () => { try { localStorage.setItem(sk(), JSON.stringify(S)); } catch (e) {} };
  const hdr = extra => Object.assign({ apikey: key, authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, extra || {});

  // insert con fetch keepalive: arriva anche se la pagina si sta chiudendo
  function send(kind, meta, cb) {
    if (!on || !tok || !url) return;
    try {
      const p = fetch(url + '/rest/v1/mini_events', { method: 'POST', keepalive: true, headers: hdr({ prefer: cb ? 'return=representation' : 'return=minimal' }), body: JSON.stringify({ kind, meta: meta || {} }) });
      if (cb) p.then(r => r.ok ? r.json() : []).then(j => cb((j && j[0]) || null)).catch(() => cb(null)); else p.catch(() => {});
    } catch (e) {}
  }
  function unsend(id) {
    if (!id || !tok || !url) return;
    try { fetch(url + '/rest/v1/mini_events?id=eq.' + encodeURIComponent(id), { method: 'DELETE', keepalive: true, headers: hdr() }).catch(() => {}); } catch (e) {}
  }
  const secLabel = k => { const a = document.querySelector(`#side a[data-k="${k}"]`) || document.querySelector(`[data-k="${k}"]`); return a ? (a.getAttribute('aria-label') || a.textContent || '').replace(/\d+\s*$/, '').trim().slice(0, 40) : ''; };

  function enter(how) {
    S.away = 0; S.outId = null; S.start = Date.now(); S.secs = []; saveS();
    const d = device();
    send('in', { how, dev: d.label, app: d.app });
    section();
  }
  function leave(how) {
    if (!S || S.away) return;
    S.away = Date.now(); const dur = S.start ? Math.round((Date.now() - S.start) / 1000) : 0; saveS();
    send('out', { how, dur }, row => { if (row && S && S.away) { S.outId = row.id; saveS(); } });
  }
  function back() {
    if (!S || !S.away) return;
    if (Date.now() - S.away < AWAY_MS) { // pausa breve: l'uscita non conta
      const id = S.outId; S.away = 0; S.outId = null; saveS();
      if (id) unsend(id); else setTimeout(() => { if (S && S.outId && !S.away) { unsend(S.outId); S.outId = null; saveS(); } }, 3000);
      return;
    }
    enter('ritorno nell\'app');
  }
  function section() {
    if (!S || S.away) return; const k = (location.hash || '').slice(1).split(/[?&/]/)[0] || 'oggi';
    if ((S.secs || []).includes(k)) return; S.secs = (S.secs || []).concat(k); saveS();
    send('sec', { s: k, l: secLabel(k) });
  }

  function startClient() {
    const d = dc(); const me = d.me, p = d.prof;
    if (!me || !p || p.role === 'pro' || !p.pro_id) return;
    if (on && uid === me.id) return; // dc-auth arriva più volte (profilo in memoria, poi aggiornato)
    on = true; uid = me.id; url = (d.sb && d.sb.supabaseUrl) || ''; key = (d.sb && d.sb.supabaseKey) || '';
    S = loadS();
    d.sb.auth.getSession().then(({ data }) => {
      tok = data && data.session && data.session.access_token; if (!tok) return;
      // riaperta subito dopo una chiusura breve: è la stessa visita
      if (S.away && Date.now() - S.away < AWAY_MS && S.outId) { unsend(S.outId); S.away = 0; S.outId = null; saveS(); return; }
      enter(hadNoUser ? 'accesso con password' : 'app aperta');
    });
    if (!authHooked) {
      authHooked = true;
      d.sb.auth.onAuthStateChange((ev, s) => { if (s && s.access_token) tok = s.access_token; });
      // Esci: l'uscita parte prima di perdere la sessione
      const orig = d.sb.auth.signOut.bind(d.sb.auth);
      d.sb.auth.signOut = async (...a) => { try { if (on && S && !S.away) { const dur = S.start ? Math.round((Date.now() - S.start) / 1000) : 0; S.away = Date.now(); S.outId = null; saveS(); await Promise.race([fetch(url + '/rest/v1/mini_events', { method: 'POST', keepalive: true, headers: hdr({ prefer: 'return=minimal' }), body: JSON.stringify({ kind: 'out', meta: { how: 'tasto Esci', dur } }) }), new Promise(r => setTimeout(r, 1500))]); S.away = 0; saveS(); } } catch (e) {} on = false; return orig(...a); };
    }
  }
  addEventListener('dc-auth', () => {
    const d = dc();
    if (!d.me) { hadNoUser = true; on = false; uid = null; S = null; return; }
    startClient(); startCoach();
  });
  document.addEventListener('visibilitychange', () => { if (!on) return; document.hidden ? leave('app chiusa o in secondo piano') : back(); });
  addEventListener('pagehide', () => { if (on) leave('app chiusa'); });
  addEventListener('pageshow', e => { if (on && e.persisted) back(); });
  addEventListener('hashchange', () => { if (on) section(); });
  addEventListener('appinstalled', () => { if (on) send('install', { dev: device().label }); });

  /* ---------------- lato professionista ---------------- */
  const GR = [
    ['acc', 'Accessi e uscite', 'Ogni volta che un cliente entra o esce dall\'app, con l\'orario esatto e quanto è rimasto', ['in', 'out']],
    ['sec', 'Sezioni aperte', 'Quali sezioni apre (piano, allenamento, mappa…), una volta per visita', ['sec']],
    ['let', 'Messaggi letti', 'Quando legge un tuo messaggio in chat', ['read']],
    ['dev', 'Dispositivi e app', 'Primo accesso da un telefono o computer nuovo, app installata', ['dev', 'install']]
  ];
  const GOF = {}; GR.forEach(g => g[3].forEach(k => GOF[k] = g[0]));
  const MP = () => ((((dc().prof || {}).prefs || {}).notify || {}).mini) || {};
  const gcfg = g => Object.assign({ off: false, badge: false }, ((MP().g || {})[g]) || {});
  let EV = [], loadedAt = 0, loading = null, rt = null, coachUid = null, flt = { g: {}, c: 'all', p: '1' }, cfgOpen = false;

  const D = () => (CP().data && CP().data()) || null;
  const names = () => { const m = {}; ((D() || {}).cl || []).forEach(c => m[c.id] = c.name); return m; };
  const readEvents = () => { // messaggi del coach letti dal cliente: già in memoria, nessuna query in più
    const d = D(); if (!d) return [];
    return (d.msg || []).filter(m => m.read_at && m.sender && m.sender !== m.client_id).map(m => ({ id: 'r' + m.id, user_id: m.client_id, kind: 'read', at: m.read_at, meta: { sent: m.created_at } }));
  };
  const devEvents = () => { // prima entrata da un dispositivo diverso da quelli già usati
    const seen = {}, out = [];
    EV.filter(e => e.kind === 'in' && e.meta && e.meta.dev).slice().reverse().forEach(e => {
      const L = seen[e.user_id] = seen[e.user_id] || [];
      if (!L.includes(e.meta.dev)) { if (L.length) out.push({ id: 'd' + e.id, user_id: e.user_id, kind: 'dev', at: e.at, meta: { dev: e.meta.dev } }); L.push(e.meta.dev); }
    });
    return out;
  };
  async function load(force) {
    if (!isPro()) return [];
    if (!force && loadedAt && Date.now() - loadedAt < 60e3) return EV;
    if (loading) return loading;
    const { sb } = dc();
    loading = sb.from('mini_events').select('id,user_id,kind,at,meta').gte('at', new Date(Date.now() - 30 * 864e5).toISOString()).order('at', { ascending: false }).limit(2000)
      .then(({ data, error }) => { loading = null; if (error) { if (!EV.length) EV.err = error.message; return EV; } EV = data || []; loadedAt = Date.now(); if (window.SWR && coachUid) window.SWR.set('mini:' + coachUid, EV); return EV; }, () => { loading = null; return EV; });
    return loading;
  }
  const all = () => EV.concat(readEvents(), devEvents()).sort((a, b) => new Date(b.at) - new Date(a.at));
  const seenAt = () => +MP().seen || 0;
  // r164: «da vedere» = nuove di oggi non ancora viste (come elenco Mini, periodo Oggi di default).
  // Prima contava tutti gli eventi 30 giorni mai segnati visti (402) e, prima del caricamento, solo i messaggi letti in memoria (1).
  const floorAt = () => Math.max(seenAt(), new Date(new Date().toDateString()).getTime());
  // quante mini notifiche nuove contano nel numero rosso (solo i gruppi scelti dal coach)
  function count(from) {
    if (!isPro() || !GR.some(g => gcfg(g[0]).badge && !gcfg(g[0]).off)) return 0;
    const s = Math.max(floorAt(), from || 0); return all().filter(e => { const g = GOF[e.kind]; return g && !gcfg(g).off && gcfg(g).badge && new Date(e.at) > s; }).length;
  }
  // mini notifiche nuove nei gruppi visibili, a prescindere dal numero rosso: è il numeretto dentro la sezione Mini notifiche
  function unseen(from) { // from: solo quelle arrivate dopo l'ultima apertura della campanella (nbadge.js)
    if (!isPro()) return 0;
    if (from) { const s = Math.max(floorAt(), from); return all().filter(e => { const g = GOF[e.kind]; return g && !gcfg(g).off && new Date(e.at) > s; }).length; }
    if (!loadedAt && !EV.length) return +localStorage.getItem('miniUnseen:' + (coachUid || '')) || 0; const s = floorAt(); const n = all().filter(e => { const g = GOF[e.kind]; return g && !gcfg(g).off && new Date(e.at) > s; }).length; try { localStorage.setItem('miniUnseen:' + (coachUid || ''), n); } catch (e) {} return n;
  }
  const poke = () => { if (window.NB && NB.poke) NB.poke(); };
  function startCoach() {
    const d = dc(); if (!d.me || !isPro() || coachUid === d.me.id) return;
    coachUid = d.me.id; EV = []; loadedAt = 0;
    // ultime mini notifiche viste: subito dal telefono/PC (IndexedDB), le nuove arrivano in sottofondo
    if (window.SWR) { const u = coachUid; window.SWR.get('mini:' + u).then(c => { if (c && c.length && coachUid === u && !loadedAt && !EV.length) { EV = c; poke(); redrawIfOpen(); } }).catch(() => {}); }
    if (window.NB) { NB.extra = f => count(f); NB.miniCount = f => unseen(f); }
    load(true).then(poke);
    if (!rt) rt = d.sb.channel('mini-' + d.me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mini_events', filter: `pro_id=eq.${d.me.id}` }, p => { if (p.new && !EV.some(e => e.id === p.new.id)) { EV.unshift(p.new); poke(); redrawIfOpen(); } })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'mini_events' }, p => { const id = p.old && p.old.id; if (id && EV.some(e => e.id === id)) { EV = EV.filter(e => e.id !== id); poke(); redrawIfOpen(); } })
      .subscribe();
  }

  /* ---------------- disegno ---------------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
.mnTop{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0 10px}
.mnNow{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:8px 0;background:var(--bg);font-size:14px}.mnNow i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#1e9e4a;margin-right:6px;vertical-align:middle}
.mnGrp{border:1.5px solid var(--line);border-radius:999px;padding:5px 12px;background:var(--bg);color:var(--ink);cursor:pointer;font-size:13px;min-height:34px}.mnGrp.on{border-color:var(--blu,#1a73e8);background:var(--ice)}.mnGrp b{margin-left:4px}
.mnDay{font-size:13px;color:var(--blu2,#1a73e8);margin:14px 0 4px;font-weight:700;text-transform:capitalize}
.mnR{display:flex;gap:10px;align-items:baseline;padding:7px 4px;border-bottom:1px solid var(--line);font-size:14px}.mnR:last-child{border-bottom:0}
.mnR time{font-variant-numeric:tabular-nums;color:var(--mut);font-size:13px;min-width:62px}.mnR .x{flex:1;min-width:0}.mnR small{display:block;color:var(--mut);font-size:12px}
.mnR .tg{font-size:11px;border-radius:999px;padding:1px 7px;background:var(--ice);color:var(--mut);white-space:nowrap}
.mnR.nw{background:linear-gradient(90deg,rgba(26,115,232,.08),transparent)}
.mnCfg td{padding:6px 4px;border-bottom:1px solid var(--line);font-size:14px}.mnCfg td small{display:block;color:var(--mut);font-size:12px}.mnCfg input{width:20px;height:20px}
</style>`);
  const T = d => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const DAY = d => { const x = new Date(d), t = new Date(); const y = new Date(t - 864e5); return x.toDateString() === t.toDateString() ? 'Oggi' : x.toDateString() === y.toDateString() ? 'Ieri' : x.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const DUR = s => { s = +s || 0; if (s < 60) return s + ' s'; const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); };
  function text(e, nm) {
    const m = e.meta || {}, n = `<b>${esc(nm)}</b>`;
    if (e.kind === 'in') return [`${n} ha aperto l'app`, [m.how, m.dev].filter(Boolean).join(' · ')];
    if (e.kind === 'out') return [`${n} ha chiuso l'app`, [m.how, m.dur ? 'rimasto ' + DUR(m.dur) : ''].filter(Boolean).join(' · ')];
    if (e.kind === 'sec') return [`${n} ha aperto ${esc(m.l || m.s || 'una sezione')}`, ''];
    if (e.kind === 'read') return [`${n} ha letto il tuo messaggio`, m.sent ? 'inviato ' + (DAY(m.sent) === 'Oggi' ? 'alle ' : DAY(m.sent).toLowerCase() + ' alle ') + T(m.sent).slice(0, 5) : ''];
    if (e.kind === 'dev') return [`${n} ha usato un dispositivo nuovo`, m.dev || ''];
    if (e.kind === 'install') return [`${n} ha installato l'app`, m.dev || ''];
    return [`${n}: ${esc(e.kind)}`, ''];
  }
  function online(L, nm) {
    const last = {}; L.forEach(e => { if ((e.kind === 'in' || e.kind === 'out') && !last[e.user_id]) last[e.user_id] = e; });
    const now = Object.values(last).filter(e => e.kind === 'in' && Date.now() - new Date(e.at) < 3 * 3600e3);
    return now.length ? `<div class="mnNow"><i></i>Nell'app adesso: ${now.map(e => `<b>${esc(nm[e.user_id] || 'Cliente')}</b> <small style="color:var(--mut)">dalle ${T(e.at).slice(0, 5)}</small>`).join(', ')}</div>` : '';
  }
  function body() {
    const nm = names(), sAt = seenAt(), act = GR.filter(g => !gcfg(g[0]).off);
    const per = { '1': 1, '7': 7, '30': 30 }[flt.p] || 1, from = flt.p === '1' ? new Date(new Date().toDateString()) : new Date(Date.now() - per * 864e5);
    const A = all().filter(e => GOF[e.kind] && !gcfg(GOF[e.kind]).off && new Date(e.at) >= from && (flt.c === 'all' || e.user_id === flt.c));
    const anyG = Object.values(flt.g).some(Boolean);
    const L = A.filter(e => !anyG || flt.g[GOF[e.kind]]);
    const cIds = [...new Set(all().map(e => e.user_id))].filter(id => nm[id] || true).sort((a, b) => String(nm[a] || '').localeCompare(String(nm[b] || '')));
    let rows = '', day = '';
    L.slice(0, 400).forEach(e => {
      const dd = DAY(e.at); if (dd !== day) { day = dd; rows += `<div class="mnDay">${esc(dd)}</div>`; }
      const [t, s] = text(e, nm[e.user_id] || 'Cliente'), g = GR.find(x => x[0] === GOF[e.kind]);
      rows += `<div class="mnR${new Date(e.at) > sAt && sAt ? ' nw' : ''}"><time datetime="${esc(e.at)}">${T(e.at)}</time><div class="x">${t}${s ? `<small>${esc(s)}</small>` : ''}</div><span class="tg">${esc(g[1])}</span></div>`;
    });
    const cfg = `<details class="ntBx" id="mnCfg" ${cfgOpen ? 'open' : ''}><summary style="cursor:pointer;font-weight:700">Cosa mostrare e cosa conta nel numero rosso</summary>
      <p class="note">Le mini notifiche non mandano mai push, email o messaggi. Di base non fanno salire il numero rosso: accendilo solo per i gruppi che vuoi tenere d'occhio.</p>
      <table class="mnCfg" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;font-size:12px;color:var(--mut)">Gruppo</th><th style="font-size:12px;color:var(--mut)">Mostra</th><th style="font-size:12px;color:var(--mut)">Numero rosso</th></tr></thead><tbody>
      ${GR.map(([g, l, d]) => { const c = gcfg(g); return `<tr><td><b>${esc(l)}</b><small>${esc(d)}</small></td><td style="text-align:center"><input type="checkbox" data-mns="${g}" ${c.off ? '' : 'checked'} aria-label="Mostra ${esc(l)}"></td><td style="text-align:center"><input type="checkbox" data-mnb="${g}" ${c.badge ? 'checked' : ''} aria-label="${esc(l)} nel numero rosso"></td></tr>`; }).join('')}
      </tbody></table><div class="cpRow"><button class="btn" data-mnact="save">Salva</button></div></details>`;
    return `<p class="sub">Le cose piccole che fanno i tuoi clienti nell'app, con l'orario esatto. Non mandano notifiche: le trovi solo qui.</p>
      ${online(all(), nm)}
      <div class="mnTop">${act.map(([g, l]) => `<button type="button" class="mnGrp ${flt.g[g] ? 'on' : ''}" data-mng="${g}">${esc(l)}<b>${A.filter(e => GOF[e.kind] === g).length}</b></button>`).join('')}</div>
      <div class="mnTop"><select data-mnc style="max-width:240px" aria-label="Cliente"><option value="all">Tutti i clienti</option>${cIds.map(id => `<option value="${esc(id)}" ${flt.c === id ? 'selected' : ''}>${esc(nm[id] || 'Cliente')}</option>`).join('')}</select>
      <select data-mnp style="max-width:180px" aria-label="Periodo">${[['1', 'Oggi'], ['7', 'Ultimi 7 giorni'], ['30', 'Ultimi 30 giorni']].map(([v, l]) => `<option value="${v}" ${flt.p === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button type="button" class="chip" data-mnact="reload">Aggiorna</button></div>
      ${EV.err ? `<p class="note">Non riesco a leggere le mini notifiche: ${esc(EV.err)}</p>` : ''}
      <div class="ntBx">${rows || `<p class="note">Nessuna mini notifica ${flt.p === '1' ? 'oggi' : 'in questo periodo'}${anyG || flt.c !== 'all' ? ' con questi filtri' : ''}.</p>`}</div>${cfg}`;
  }
  let host = null, seenT = null;
  async function draw(box, head) {
    host = box; box._mnHead = head;
    if (!loadedAt && EV.length) paint(box); else if (!loadedAt) box.innerHTML = head + '<p class="note">Carico le mini notifiche…</p>';
    await load();
    if (host !== box || !box.isConnected) return;
    paint(box);
    // aprire la scheda le segna viste (dopo 2 s, così le nuove restano evidenziate durante la visita)
    clearTimeout(seenT); seenT = setTimeout(markSeen, 2000);
  }
  function paint(box) {
    const html = (box._mnHead || '') + body();
    if (html === box._mnHtml && box.querySelector('.mnTop')) return; // niente è cambiato: non ridisegno
    const y = scrollY; box._mnHtml = html; box.innerHTML = html; if (Math.abs(scrollY - y) > 2) scrollTo(0, y);
  }
  function redrawIfOpen() { if (host && host.isConnected && host.querySelector('.mnTop') && !host.contains(document.activeElement && document.activeElement.tagName === 'SELECT' ? document.activeElement : null)) paint(host); }
  async function markSeen() {
    const L = all(); if (!L.length) return; const last = new Date(L[0].at).getTime(); if (last <= seenAt()) return;
    const m = Object.assign({}, MP(), { seen: last });
    if (CP().savePrefs) await CP().savePrefs({ notify: Object.assign({}, ((dc().prof || {}).prefs || {}).notify || {}, { mini: m }) });
    // numeretto sulla scheda Mini notifiche: viste, lo tolgo senza ridisegnare la pagina
    if (host && !unseen()) host.querySelectorAll('[data-ntab="mini"] .n').forEach(n => n.remove());
    poke();
  }
  document.addEventListener('click', async e => {
    const box = e.target.closest('#cp-notifiche'); if (!box || !box.querySelector('.mnTop, #mnCfg')) return;
    const g = e.target.closest('[data-mng]'); if (g) { flt.g[g.dataset.mng] = !flt.g[g.dataset.mng]; return paint(box); }
    const sm = e.target.closest('#mnCfg > summary'); if (sm) { cfgOpen = !box.querySelector('#mnCfg').open; return; }
    const a = e.target.closest('[data-mnact]'); if (!a) return;
    if (a.dataset.mnact === 'reload') { await load(true); return paint(box); }
    if (a.dataset.mnact === 'save') {
      const gg = {}; GR.forEach(([k]) => { const s = box.querySelector(`[data-mns="${k}"]`), b = box.querySelector(`[data-mnb="${k}"]`); gg[k] = { off: !s.checked, badge: b.checked }; });
      const m = Object.assign({}, MP(), { g: gg });
      const ok = CP().savePrefs ? await CP().savePrefs({ notify: Object.assign({}, ((dc().prof || {}).prefs || {}).notify || {}, { mini: m }) }) : false;
      if (ok) { const t = $('toast'); if (t) { t.textContent = 'Mini notifiche aggiornate'; t.hidden = false; setTimeout(() => t.hidden = true, 3000); } cfgOpen = true; poke(); paint(box); }
    }
  });
  document.addEventListener('change', e => {
    const box = e.target.closest('#cp-notifiche'); if (!box || !box.querySelector('.mnTop')) return;
    if (e.target.matches('[data-mnc]')) { flt.c = e.target.value; paint(box); }
    else if (e.target.matches('[data-mnp]')) { flt.p = e.target.value; paint(box); }
  });

  window.MINI = { draw, count, unseen, lastAt: () => { const e = all()[0]; return e ? new Date(e.at).getTime() : 0; }, load, device, _state: () => ({ on, S, EV }) };
})();
