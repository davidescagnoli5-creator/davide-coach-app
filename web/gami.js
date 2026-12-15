/* Gamification condivisa nella community (step 55, supabase/gamification.sql).
   50 livelli in 5 categorie da 10 (Fondamenta, Ritmo, Costanza, Padronanza, Leggenda). Il livello di partenza lo calcola il server sulle prime
   4 settimane di dati del cliente (allenamento, salute con consenso, organizzazione, costanza; storico Coach Plus compreso), poi si sale col percorso.
   Ovunque si vede "Liv. X · partito dal Y · +Z": la crescita personale conta quanto il livello.
   Nella community: riquadro "Traguardi" in cima al feed, pannello con Novità (traguardi con complimenti e commenti), Classifica (livello,
   crescita, settimana) e Il mio percorso. Si vede solo chi sceglie di mostrarsi (profiles.prefs.gami); mai dati salute, solo traguardi.
   Avvisi: toast in tempo reale, numero sulla voce Community, centro notifiche + push lato server per complimenti, commenti e propri traguardi. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._c); t._c = setTimeout(() => t.hidden = true, 4000); } };
  const ago = d => { const s = (Date.now() - new Date(d)) / 1000; if (s < 60) return 'ora'; if (s < 3600) return Math.floor(s / 60) + ' min fa'; if (s < 86400) return Math.floor(s / 3600) + ' h fa'; if (s < 7 * 86400) return Math.floor(s / 86400) + ' g fa'; return new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); };
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

  const TIERS = [['Fondamenta', '#b07a45'], ['Ritmo', '#8796a8'], ['Costanza', '#c9971c'], ['Padronanza', '#2a9fbf'], ['Leggenda', '#7b4dff']];
  const tierOf = l => TIERS[Math.min(4, Math.floor((Math.max(1, l) - 1) / 10))];
  const xpOf = l => 20 * Math.pow(Math.max(1, l) - 1, 2);
  const EMO = ['👏', '🔥', '💪', '🎉', '❤️'];
  const BADGES = [['w1', 'Primo allenamento', '🏋️'], ['w10', '10 allenamenti', '🔟'], ['w50', '50 allenamenti', '🏆'], ['w100', '100 allenamenti', '💯'], ['w250', '250 allenamenti', '🦾'],
    ['ck1', 'Primo check-in', '📋'], ['ck25', '25 check-in', '🗂️'], ['ck100', '100 check-in', '📚'], ['st4', '4 settimane di fila', '🔥'], ['st12', '12 settimane di fila', '🌋'], ['st26', '6 mesi senza fermarsi', '☄️'],
    ['ph1', 'Prima foto dei progressi', '📸'], ['ph10', '10 foto dei progressi', '🖼️'], ['phase1', 'Prima fase completata', '🗺️'], ['half', 'Metà percorso', '⛰️'],
    ['n1', 'Ha detto la sua', '💬'], ['cm5', 'Voce della community', '🤝'], ['bn', 'Premiato dal coach', '⭐'], ['ch10', 'Motivatore: 10 complimenti fatti', '👏'], ['rc10', 'Ispirazione: 10 complimenti ricevuti', '🌟'],
    ['g5', '+5 livelli dalla partenza', '📈'], ['g10', '+10 livelli dalla partenza', '🚀'], ['g20', '+20 livelli dalla partenza', '🌠']];
  const FACT = [['perf', 'Allenamento'], ['health', 'Salute'], ['org', 'Organizzazione'], ['cons', 'Costanza']];
  const PARTS = [['workout', 'Allenamenti'], ['check', 'Check-in e questionari'], ['weeks', 'Settimane attive'], ['streak', 'Settimane di fila'], ['load', 'Carichi in aumento'], ['improve', 'Miglioramento dei fattori'], ['health', 'Dati registrati'], ['photo', 'Foto dei progressi'], ['diary', 'Diario alimentare'], ['app', 'Community, mappa e premi']];

  document.head.insertAdjacentHTML('beforeend', `<style>
.gmS{border:1px solid var(--line);border-radius:18px;background:var(--bg);padding:12px 14px;margin-bottom:12px;display:grid;gap:10px}
.gmTop{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.gmTop .tx{flex:1;min-width:180px}.gmTop b{font-size:15.5px}.gmTop small{display:block;color:var(--mut);font-size:12.5px}
.gmRing{--c:var(--blu);--p:0;width:52px;height:52px;border-radius:50%;background:conic-gradient(var(--c) calc(var(--p)*1%),var(--ice) 0);display:grid;place-items:center;flex:none}
.gmRing span{width:42px;height:42px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-weight:800;font-size:17px;color:var(--ink)}
.gmRing.big{width:92px;height:92px}.gmRing.big span{width:76px;height:76px;font-size:30px}
.gmChip{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800;color:#fff;white-space:nowrap}
.gmGrow{display:inline-flex;align-items:center;gap:3px;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:800;background:color-mix(in srgb,#22a06b 16%,transparent);color:#178a59;white-space:nowrap}
.gmRow{display:flex;gap:8px;overflow-x:auto;padding:2px 1px 4px;scrollbar-width:thin}
.gmMini{flex:none;width:200px;border:1px solid var(--line);border-radius:14px;padding:9px 10px;display:grid;gap:4px;background:var(--bg);cursor:pointer;text-align:left;color:inherit;font:inherit}
.gmMini .em{font-size:20px}.gmMini b{font-size:13px}.gmMini small{color:var(--mut);font-size:11.5px}.gmMini .t{font-size:13px;line-height:1.3}
.gmAsk{background:var(--ice);border-radius:12px;padding:9px 12px;font-size:13.5px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.gmAsk span{flex:1;min-width:200px}
.gmB{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 13px;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer;min-height:36px}
.gmB.pri{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}.gmB.on{border-color:var(--blu);background:var(--ice)}
.gmNb{background:#e53935;color:#fff;border-radius:999px;font-size:11px;font-weight:800;padding:1px 7px;margin-left:4px}
.gmO{position:fixed;inset:0;background:rgba(10,20,40,.45);z-index:1200;display:grid;place-items:center;padding:12px}
.gmO .bx{background:var(--bg);color:var(--ink);border-radius:20px;width:min(760px,100%);max-height:92vh;overflow:auto;padding:16px 18px calc(16px + var(--sab,0px));box-shadow:0 20px 60px rgba(0,0,0,.25)}
.gmO .hd{display:flex;align-items:center;gap:10px;margin-bottom:10px}.gmO .hd h2{flex:1;margin:0;font-size:19px}.gmO .x{border:0;background:none;font-size:26px;cursor:pointer;color:var(--mut);min-width:40px;min-height:40px}
.gmTabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.gmCard{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:10px}
.gmCard .h{display:flex;gap:10px;align-items:center}.gmAv{width:38px;height:38px;border-radius:50%;background:var(--ice);display:grid;place-items:center;font-weight:800;color:var(--blu2);flex:none;overflow:hidden;cursor:pointer}
.gmAv img{width:100%;height:100%;object-fit:cover}.gmCard .h small{display:block;color:var(--mut);font-size:12px}
.gmCard .ti{font-size:16px;font-weight:700;margin:8px 0 2px}.gmCard .em{font-size:26px}
.gmR{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.gmR button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:4px 10px;cursor:pointer;font-weight:700;min-height:34px;font-size:14px}
.gmR button.on{border-color:var(--blu);background:var(--ice)}.gmWho{color:var(--mut);font-size:12px;margin-top:4px}
.gmK{margin-top:8px;border-top:1px solid var(--line);padding-top:6px;display:grid;gap:4px}.gmK .k{font-size:14px}.gmK .k b{margin-right:6px}.gmK .k small{color:var(--mut);margin-left:6px}
.gmK form{display:flex;gap:6px}.gmK input{flex:1;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit;font-size:16px;min-width:0}
.gmL{display:grid;gap:6px}.gmL .r{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:8px 10px;cursor:pointer}.gmL .r.me{border-color:var(--blu);background:var(--ice2,var(--ice))}
.gmL .n{width:26px;flex:none;text-align:center;font-weight:800;color:var(--mut)}.gmL .r .tx{flex:1 1 140px;min-width:0}.gmL .r .rt{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;flex:none;max-width:100%}.gmL .r .tx b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gmL .r .tx small{color:var(--mut);font-size:12px}
.gmBar{height:9px;border-radius:99px;background:var(--ice);overflow:hidden}.gmBar i{display:block;height:100%;background:var(--blu);border-radius:99px}
.gmF{display:grid;gap:8px}.gmF .f{display:grid;grid-template-columns:120px 1fr 64px;gap:8px;align-items:center;font-size:13.5px}.gmF .two{display:grid;gap:3px}
.gmF .two .gmBar{height:7px}.gmF .two .gmBar.s i{background:color-mix(in srgb,var(--mut) 55%,transparent)}
.gmBd{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px}.gmBd div{border:1px solid var(--line);border-radius:12px;padding:8px;text-align:center;font-size:12px}.gmBd div b{display:block;font-size:24px}.gmBd div.off{opacity:.35;filter:grayscale(1)}
.gmLad{display:flex;gap:4px;margin:6px 0}.gmLad span{flex:1;border-radius:8px;padding:5px 4px;font-size:11px;font-weight:800;color:#fff;text-align:center;opacity:.45}.gmLad span.on{opacity:1;outline:2px solid var(--ink)}
.gmVs{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:6px 0 10px}.gmVs .a{font-size:13px;color:var(--mut);text-align:center}.gmVs .a b{display:block;font-size:22px;color:var(--ink)}
.gmConf{position:fixed;inset:0;z-index:1300;pointer-events:none;overflow:hidden}.gmConf i{position:absolute;top:-30px;font-style:normal;font-size:26px;animation:gmFall 2.6s linear forwards}
.gmCel{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:1301;background:var(--bg);border-radius:22px;padding:20px 26px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.3);pointer-events:auto}
@keyframes gmFall{to{transform:translateY(110vh) rotate(540deg)}}
@media(max-width:600px){.gmF .f{grid-template-columns:96px 1fr 52px}.gmMini{width:170px}.gmL .r{display:grid;grid-template-columns:22px 38px minmax(0,1fr);column-gap:10px;row-gap:6px}.gmL .r .rt{grid-column:3;justify-content:flex-start}.gmL .r .tx small{display:block}.gmL .r .tx b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}.gmO{padding:8px}.gmO .bx{padding:14px 14px calc(14px + var(--sab,0px));max-height:94vh}.gmTabs .gmB{flex:1 1 auto}}
</style>`);

  let me = null, prof = null, board = [], feed = [], cheers = [], coms = [], mine = null, chan = null, started = null, loading = null, tab = 'news', sortBy = 'lvl';
  const seenK = () => 'gmSeen:' + (me ? me.id : '');
  const seen = () => localStorage.getItem(seenK()) || '';
  const isPub = () => !!((prof && prof.prefs) || {}).gami;
  const hid = k => !!((((prof && prof.prefs) || {}).gami_hide) || {})[k];
  const comOn = () => isPro() || !!(((prof && prof.prefs) || {}).community);
  const unread = () => !me || !comOn() ? 0 : feed.filter(e => e.user_id !== me.id && !e.quiet && e.created_at > seen()).length;
  const lineOf = r => `Liv. ${r.lvl} · ${tierOf(r.lvl)[0]} · partito dal ${r.start_lvl}`;
  const chip = l => `<span class="gmChip" style="background:${tierOf(l)[1]}">Liv. ${l} · ${tierOf(l)[0]}</span>`;
  const grow = (l, s) => `<span class="gmGrow" title="Livelli guadagnati nel percorso">▲ +${Math.max(0, l - s)}</span>`;
  const av = (u, n, a) => `<span class="gmAv" data-gu="${esc(u)}">${/^https?:/.test(a || '') ? `<img src="${esc(a)}" alt="">` : esc(ini(n))}</span>`;
  const pct = (xp, l) => l >= 50 ? 100 : Math.max(0, Math.min(100, Math.round((xp - xpOf(l)) / (xpOf(l + 1) - xpOf(l)) * 100)));

  async function load() {
    const sb = dc().sb; if (!sb || !me) return;
    if (loading) return loading;
    loading = (async () => {
      try {
        if (!isPro()) await sb.rpc('gami_refresh').then(() => {}, () => {});
        const [b, f, s] = await Promise.all([sb.rpc('gami_board'), comOn() ? sb.rpc('gami_feed', { p_limit: 80 }) : { data: [] }, sb.from('gami_scores').select('*').eq('user_id', me.id).maybeSingle()]);
        if (b.error) { board = []; feed = []; return; }
        board = b.data || []; feed = f.data || []; mine = isPro() ? null : (s.data || null);
        await social(feed.map(e => e.id));
      } finally { loading = null; }
      paint(); badge();
    })();
    return loading;
  }
  async function social(ids) {
    const sb = dc().sb; if (!ids.length) { cheers = []; coms = []; return; }
    const [c, k] = await Promise.all([sb.from('gami_cheers').select('*').in('event_id', ids), sb.from('gami_comments').select('*').in('event_id', ids).order('created_at')]);
    cheers = c.data || []; coms = k.data || [];
  }
  function badge() { if (window.__cmBadge) try { window.__cmBadge(); } catch (e) {} }
  function markSeen() { const m = feed.filter(e => e.user_id !== me.id).reduce((a, e) => e.created_at > a ? e.created_at : a, ''); if (m && m > seen()) { localStorage.setItem(seenK(), m); badge(); paintStrip(); } }

  async function setPublic(v) {
    const sb = dc().sb; const prefs = Object.assign({}, prof.prefs || {}, { gami: v });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) return toast('Non salvato: ' + r.error.message);
    prof.prefs = prefs; toast(v ? 'Ora la community vede il tuo livello e i tuoi traguardi' : 'I tuoi traguardi ora li vedete solo tu e il coach'); await load(); renderPanel();
  }

  // cosa mostro alla community: livello (con categoria e crescita), punteggio, posizione in classifica
  const SHOW = [['lvl', 'Livello, categoria e crescita', 'gli altri vedono a che livello sei e quanto sei salito'], ['xp', 'Punteggio', 'i tuoi punti totali e quelli della settimana'], ['rank', 'Posizione in classifica', 'compari nella classifica della community']];
  async function setHide(k, v) {
    const sb = dc().sb, h = Object.assign({}, (prof.prefs || {}).gami_hide || {}, { [k]: v }), prefs = Object.assign({}, prof.prefs || {}, { gami_hide: h });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); renderPanel(); return; }
    prof.prefs = prefs; const t = SHOW.find(x => x[0] === k)[1]; toast(v ? t + ': ora lo vedete solo tu e il coach' : t + ': ora lo vede la community'); await load(); renderPanel();
  }
  function privHtml() {
    return `<div id="gmPriv"><h3 style="font-size:15px;margin:14px 0 6px">Cosa vede la community di te</h3>
      <div class="gmAsk"><span>${isPub() ? 'Ti mostri in community. Scegli qui sotto cosa far vedere: i badge e i traguardi restano visibili, i dati di salute e le misure mai.' : 'Ora i tuoi traguardi li vedete solo tu e il coach.'}</span><button type="button" class="gmB ${isPub() ? '' : 'pri'}" data-gm="${isPub() ? 'pub0' : 'pub1'}">${isPub() ? 'Nascondimi del tutto' : 'Mostrami alla community'}</button></div>
      ${isPub() ? `<div class="gmL gmSw">${SHOW.map(([k, t, d]) => `<label class="r" style="cursor:pointer"><span class="tx"><b style="font-weight:600">${t}</b><small>${d}</small></span><input type="checkbox" data-hide="${k}" ${hid(k) ? '' : 'checked'} aria-label="Mostra ${t}" style="width:22px;height:22px;accent-color:var(--acc,#2a7de1)"></label>`).join('')}</div>
        <p class="note" style="color:var(--mut);font-size:12.5px;margin:4px 0 0">Spunta = visibile agli altri clienti. Tu e il coach vedete sempre tutto.</p>` : ''}</div>`;
  }

  /* ---------- riquadro in cima alla community ---------- */
  function stripHtml() {
    const r = isPro() ? null : board.find(x => x.me) || (mine ? { lvl: mine.lvl, start_lvl: mine.start_lvl, xp: mine.xp } : null);
    const n = unread(), last = feed.slice(0, 10);
    const head = r ? `<span class="gmRing" style="--c:${tierOf(r.lvl)[1]};--p:${pct(r.xp, r.lvl)}"><span>${r.lvl}</span></span><div class="tx"><b>Il tuo livello: ${r.lvl} · ${tierOf(r.lvl)[0]}</b><small>Partito dal ${r.start_lvl} ${grow(r.lvl, r.start_lvl)} · ${r.lvl < 50 ? (xpOf(r.lvl + 1) - r.xp) + ' punti al ' + (r.lvl + 1) : 'livello massimo'}</small></div>`
      : `<span class="gmRing"><span>🏆</span></span><div class="tx"><b>Traguardi dei tuoi clienti</b><small>${board.filter(x => x.visible).length} su ${board.length} si mostrano in community. Fai i complimenti: arrivano a loro come notifica.</small></div>`;
    return `<div class="gmTop">${head}<button type="button" class="gmB pri" data-gm="open:news">🏆 Traguardi e classifica${n ? `<span class="gmNb">${n}</span>` : ''}</button>${!isPro() && isPub() ? '<button type="button" class="gmB" data-gm="open:priv">👁 Cosa mostro</button>' : ''}</div>
      ${!isPro() && !isPub() ? `<div class="gmAsk"><span>Vuoi mostrare il tuo livello e i tuoi traguardi alla community? Gli altri vedono solo livello, categoria e badge, mai i tuoi dati di salute o le misure.</span><button type="button" class="gmB pri" data-gm="pub1">Mostrami</button></div>` : ''}
      ${last.length ? `<div class="gmRow">${last.map(e => `<button type="button" class="gmMini" data-gm="ev:${e.id}"><span class="em">${esc(e.emoji)}</span><b>${esc(e.user_id === me.id ? 'Tu' : e.name || 'Utente')}</b><span class="t">${esc(e.title)}</span><small>${ago(e.created_at)}${cheerN(e.id) ? ' · 👏 ' + cheerN(e.id) : ''}</small></button>`).join('')}</div>` : '<small class="note" style="color:var(--mut)">Qui compaiono i traguardi di chi si mostra: nuovi livelli, categorie, badge. Il primo potrebbe essere il tuo.</small>'}`;
  }
  const cheerN = id => cheers.filter(c => c.event_id === id).length;
  function paintStrip() {
    const box = $('cmBox'); if (!box || !me || !comOn() || box.querySelector('#cmJoin')) return;
    let el = $('gmStrip');
    // sopra spazi e post (su telefono la colonna dei post è nascosta finché non si apre uno spazio)
    if (!el) { el = document.createElement('div'); el.id = 'gmStrip'; el.className = 'gmS'; const w = box.querySelector(':scope > .cmW'); if (w) box.insertBefore(el, w); else box.insertBefore(el, box.firstChild); }
    el.innerHTML = stripHtml();
  }
  function paint() { paintStrip(); if ($('gmPanel')) renderPanel(); paintMapBtn(); }
  // la barra della mappa mostra il nuovo livello
  function paintMapBtn() { const b = $('msLv'); if (!b || isPro() || !mine) return; b.textContent = `⭐ Liv. ${mine.lvl} · ${tierOf(mine.lvl)[0]} · ▲ +${Math.max(0, mine.lvl - mine.start_lvl)}`; }
  const obs = new MutationObserver(() => { if (!$('gmStrip')) paintStrip(); });
  const hook = () => { const box = $('cmBox'); if (box) obs.observe(box, { childList: true }); };
  hook();

  /* ---------- pannello ---------- */
  async function open(t) {
    const priv = t === 'priv'; if (priv) t = 'me';
    tab = t || tab; if (tab === 'me') await loadMine(); let o = $('gmPanel');
    if (!o) { o = document.createElement('div'); o.id = 'gmPanel'; o.className = 'gmO'; o.dataset.bnOverlay = ''; o.innerHTML = '<div class="bx" role="dialog" aria-label="Traguardi e classifica"></div>'; document.body.appendChild(o); wire(o); }
    if (tab === 'news') markSeen(); renderPanel();
    if (priv) setTimeout(() => { const p = document.querySelector('#gmPanel #gmPriv'); if (p) p.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
  }
  function evCard(e) {
    const C = cheers.filter(c => c.event_id === e.id), K = coms.filter(c => c.event_id === e.id), own = e.user_id === me.id;
    const names = [...new Set(C.map(c => c.user_id === me.id ? 'tu' : (c.name || '').split(' ')[0]))].filter(Boolean);
    return `<article class="gmCard" data-ev="${e.id}"><div class="h">${av(e.user_id, e.name, e.avatar)}<div style="flex:1;min-width:0"><b>${esc(own ? 'Tu' : e.name || 'Utente')}</b><small>${ago(e.created_at)}${e.start_lvl ? ' · partito dal ' + e.start_lvl : ''}</small></div>${e.lvl ? chip(e.lvl) : ''}</div>
      <div class="ti"><span class="em">${esc(e.emoji)}</span> ${esc(e.kind === 'badge' ? 'Nuovo badge: ' + e.title : e.title)}</div>
      <div class="gmR">${EMO.map(x => { const n = C.filter(c => c.emoji === x).length, on = C.some(c => c.emoji === x && c.user_id === me.id); return own ? (n ? `<button type="button" disabled>${x} ${n}</button>` : '') : `<button type="button" data-ch="${x}" class="${on ? 'on' : ''}" aria-label="Complimenti ${x}">${x}${n ? ' ' + n : ''}</button>`; }).join('')}</div>
      ${names.length ? `<div class="gmWho">${own ? 'Complimenti da ' : 'Complimenti da '}${esc(names.slice(0, 4).join(', '))}${names.length > 4 ? ' e altri ' + (names.length - 4) : ''}</div>` : ''}
      <div class="gmK">${K.map(c => `<div class="k"><b>${esc(c.user_id === me.id ? 'Tu' : c.name || 'Utente')}</b>${esc(c.body)}<small>${ago(c.created_at)}</small>${c.user_id === me.id || isPro() ? ` <button type="button" data-rk="${c.id}" style="border:0;background:none;cursor:pointer;color:var(--mut)" aria-label="Elimina commento">×</button>` : ''}</div>`).join('')}
        <form data-k><input maxlength="500" placeholder="${own ? 'Rispondi a chi ti ha scritto' : 'Scrivi un incoraggiamento'}" aria-label="Commento"><button class="gmB" type="submit">Invia</button></form></div></article>`;
  }
  function renderPanel() {
    const o = $('gmPanel'); if (!o) return; const bx = o.querySelector('.bx');
    const tabs = [['news', 'Novità' + (unread() ? ` <span class="gmNb">${unread()}</span>` : '')], ['board', 'Classifica'], [isPro() ? 'clients' : 'me', isPro() ? 'Clienti' : 'Il mio percorso']];
    let body = '';
    if (tab === 'news') {
      body = `${!isPro() && !isPub() ? `<div class="gmAsk" style="margin-bottom:10px"><span>Ti stai perdendo i complimenti: i tuoi traguardi li vedete solo tu e il coach.</span><button type="button" class="gmB pri" data-gm="pub1">Mostrami alla community</button></div>` : ''}
        ${feed.map(evCard).join('') || '<p class="note">Ancora nessun traguardo condiviso. Appena qualcuno sale di livello o sblocca un badge, compare qui.</p>'}`;
    } else if (tab === 'board' || tab === 'clients') {
      const N = v => v == null ? -1 : v;
      const key = { lvl: r => r.lvl == null ? -1e9 : r.lvl * 1e6 + N(r.xp), grow: r => r.lvl == null ? -1e9 : (r.lvl - r.start_lvl) * 1e6 + N(r.xp), week: r => r.week_xp == null ? -1e9 : r.week_xp }[sortBy];
      const L = board.filter(r => tab === 'clients' || isPro() ? true : (r.visible || r.me)).slice().sort((a, b) => key(b) - key(a));
      body = `<div class="gmTabs">${[['lvl', 'Livello'], ['grow', 'Crescita dalla partenza'], ['week', 'Questa settimana']].map(([k, t]) => `<button type="button" class="gmB ${sortBy === k ? 'on' : ''}" data-gm="sort:${k}">${t}</button>`).join('')}</div>
        <p class="note" style="margin:0 0 8px;color:var(--mut);font-size:13px">${sortBy === 'grow' ? 'Conta quanti livelli ognuno ha guadagnato dal suo punto di partenza: qui chi parte da zero vale quanto chi parte forte.' : sortBy === 'week' ? 'Punti fatti negli ultimi 7 giorni: ogni settimana si riparte.' : 'Il livello raggiunto, con accanto da dove si è partiti.'}</p>
        <div class="gmL">${L.map((r, i) => `<div class="r ${r.me ? 'me' : ''}" data-gu="${esc(r.user_id)}"><span class="n">${i + 1}</span>${av(r.user_id, r.name, r.avatar)}<span class="tx"><b>${esc(r.me ? 'Tu' : r.name || 'Utente')}</b><small>${r.lvl == null ? 'livello nascosto' : 'partito dal ' + r.start_lvl} · ${r.badges} badge${isPro() && !r.visible ? ' · non visibile in community' : ''}</small></span>
          <span class="rt">${sortBy === 'week' ? `<b>${r.week_xp == null ? 'punti nascosti' : r.week_xp + ' pt'}</b>` : ''}${r.lvl == null ? '<span class="gmChip" style="background:#8a94a6">🔒 Livello nascosto</span>' : grow(r.lvl, r.start_lvl) + chip(r.lvl)}</span></div>`).join('') || '<p class="note">Nessuno si mostra ancora in community.</p>'}</div>`;
    } else body = meHtml(mine, true);
    bx.innerHTML = `<div class="hd"><h2>🏆 Traguardi</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
      <div class="gmTabs" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="gmB ${tab === k ? 'pri' : ''}" data-gm="tab:${k}">${t}</button>`).join('')}</div>${body}`;
  }
  // scheda del percorso (mia o, per il coach, di un cliente): fattori, punti, badge
  function meHtml(s, self, earned) {
    if (!s) return '<p class="note">Il tuo livello si sta calcolando: riapri tra poco.</p>';
    const l = s.lvl, sl = s.start_lvl, P = s.parts || {}, f0 = s.f_start || {}, f1 = s.f_now || {};
    const got = new Set(earned || feedMine().map(e => e.code));
    return `<div class="gmVs"><span class="gmRing big" style="--c:${tierOf(l)[1]};--p:${pct(s.xp, l)}"><span>${l}</span></span>
        <div style="flex:1;min-width:200px"><div style="font-size:18px;font-weight:800">${chip(l)} ${grow(l, sl)}</div>
          <div class="gmBar" style="margin:8px 0 4px"><i style="width:${pct(s.xp, l)}%;background:${tierOf(l)[1]}"></i></div>
          <small style="color:var(--mut)">${s.xp} punti${l < 50 ? ' · ' + (xpOf(l + 1) - s.xp) + ' al livello ' + (l + 1) : ' · livello massimo'}</small></div>
        <div class="a">Partenza<b>${sl}</b>${s.start_override ? 'impostato dal coach' : s.start_date ? 'dal ' + new Date(s.start_date).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</div><div class="a">→</div><div class="a">Oggi<b>${l}</b>+${Math.max(0, l - sl)} livelli</div></div>
      <div class="gmLad">${TIERS.map((t, i) => `<span class="${tierOf(l)[0] === t[0] ? 'on' : ''}" style="background:${t[1]}">${t[0]}<br>${i * 10 + 1}-${i * 10 + 10}</span>`).join('')}</div>
      <h3 style="font-size:15px;margin:14px 0 6px">Come sei partito e come stai andando</h3>
      <p class="note" style="margin:0 0 8px;color:var(--mut);font-size:13px">Barra grigia: le tue prime 4 settimane. Barra colorata: le ultime 4. ${self ? 'Questi valori li vedete solo tu e il coach.' : 'Visibili solo a te come coach.'}${(P.health_consent === false) ? ' La salute non entra nel calcolo finché non dai il consenso ai dati salute.' : ''}</p>
      <div class="gmF">${FACT.map(([k, t]) => f0[k] == null && f1[k] == null ? '' : `<div class="f"><span>${t}</span><span class="two"><span class="gmBar s"><i style="width:${f0[k] || 0}%"></i></span><span class="gmBar"><i style="width:${f1[k] || 0}%"></i></span></span><b>${f1[k] ?? '–'}${f0[k] != null && f1[k] != null && f1[k] - f0[k] ? ` <small style="color:${f1[k] > f0[k] ? '#178a59' : 'var(--mut)'}">${f1[k] > f0[k] ? '+' : ''}${f1[k] - f0[k]}</small>` : ''}</b></div>`).join('')}</div>
      <h3 style="font-size:15px;margin:14px 0 6px">Da dove arrivano i tuoi punti</h3>
      <div class="gmL">${PARTS.filter(([k]) => P[k]).map(([k, t]) => `<div class="r" style="cursor:default"><span class="tx"><b style="font-weight:600">${t}</b></span><b>+${P[k]}</b></div>`).join('') || '<p class="note">Ancora nessun punto: il primo allenamento registrato vale 20.</p>'}</div>
      <h3 style="font-size:15px;margin:14px 0 6px">Badge</h3><div class="gmBd">${BADGES.map(b => `<div class="${got.has(b[0]) ? '' : 'off'}"><b>${b[2]}</b>${esc(b[1])}</div>`).join('')}</div>
      ${self && !isPro() ? `${privHtml()}
        <p class="note" style="color:var(--mut);font-size:12.5px">Come si sale: allenamento 20 punti, check-in settimanale 15, check giornaliero 2, giorno nel diario 8, foto dei progressi 10, settimana attiva 15 più un bonus se è di fila, aumento dei carichi e miglioramento dei fattori rispetto alla partenza, post e complimenti in community.</p>` : ''}`;
  }
  let myEarned = [];
  const feedMine = () => myEarned;
  async function loadMine() { const r = await dc().sb.rpc('gami_feed', { p_user: me.id, p_limit: 200 }); myEarned = (r.data || []).filter(e => e.kind === 'badge'); }

  // profilo di un'altra persona: livello, partenza, crescita, badge e traguardi (il coach vede anche fattori e può correggere/premiare)
  async function person(uid) {
    if (uid === me.id && !isPro()) { if ($('gmPerson')) $('gmPerson').remove(); return open('me'); }
    const sb = dc().sb, ev = feed.find(x => x.user_id === uid), r = board.find(x => x.user_id === uid) || (ev && { user_id: uid, name: ev.name, avatar: ev.avatar, lvl: null, start_lvl: null, xp: null, norank: true }); if (!r) return;
    const [f, s] = await Promise.all([sb.rpc('gami_feed', { p_user: uid, p_limit: 200 }), isPro() ? sb.from('gami_scores').select('*').eq('user_id', uid).maybeSingle() : { data: null }]);
    const E = f.data || [], got = E.filter(e => e.kind === 'badge').map(e => e.code), pub = E.filter(e => !e.quiet).slice(0, 15);
    await social(pub.map(e => e.id).concat(feed.map(e => e.id)));
    const o = document.createElement('div'); o.className = 'gmO'; o.id = 'gmPerson'; o.dataset.bnOverlay = '';
    const draw = () => { o.innerHTML = `<div class="bx" role="dialog"><div class="hd">${av(uid, r.name, r.avatar)}<h2>${esc(r.name || 'Utente')}</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
      ${isPro() && s.data ? meHtml(s.data, false, got) + `<h3 style="font-size:15px;margin:14px 0 6px">Livello di partenza</h3><div class="gmAsk"><span>Calcolato: ${s.data.start_auto}${s.data.start_override ? ' · impostato da te: ' + s.data.start_override : ''}. Correggilo se conosci il cliente meglio dei dati.</span><input type="number" min="1" max="50" value="${s.data.start_override || ''}" placeholder="${s.data.start_auto}" style="width:80px;border:1.5px solid var(--line);border-radius:10px;padding:7px;font-size:16px;background:var(--bg);color:inherit" data-st><button class="gmB" data-gm="st:${uid}">Salva</button>${s.data.start_override ? `<button class="gmB" data-gm="st0:${uid}">Torna automatico</button>` : ''}</div>
        <h3 style="font-size:15px;margin:14px 0 6px">Premia</h3><div class="gmAsk"><input data-why placeholder="Motivo, es. ottima costanza a dicembre" style="flex:1;min-width:180px;border:1.5px solid var(--line);border-radius:10px;padding:8px;font-size:16px;background:var(--bg);color:inherit">${[10, 25, 50, 100].map(v => `<button class="gmB" data-bon="${v}">+${v}</button>`).join('')}</div>`
      : r.lvl == null ? `<p class="note" style="color:var(--mut)">🔒 ${r.norank ? 'Ha scelto di non comparire in classifica.' : 'Ha scelto di non mostrare livello e crescita.'} Puoi comunque fargli i complimenti per i suoi traguardi.${r.xp != null ? ' Punti: ' + r.xp + '.' : ''}</p>`
      : `<div class="gmVs"><span class="gmRing big" style="--c:${tierOf(r.lvl)[1]};--p:${r.xp == null ? 0 : pct(r.xp, r.lvl)}"><span>${r.lvl}</span></span><div>${chip(r.lvl)} ${grow(r.lvl, r.start_lvl)}<div style="color:var(--mut);font-size:13px;margin-top:6px">Partito dal livello ${r.start_lvl}, oggi al ${r.lvl}: ${r.lvl - r.start_lvl > 0 ? '+' + (r.lvl - r.start_lvl) + ' livelli costruiti nel suo percorso.' : 'il suo percorso è appena iniziato.'}${r.xp != null ? ' ' + r.xp + ' punti.' : ''}</div></div></div>
        <h3 style="font-size:15px;margin:14px 0 6px">Badge (${got.length})</h3><div class="gmBd">${BADGES.filter(b => got.includes(b[0])).map(b => `<div><b>${b[2]}</b>${esc(b[1])}</div>`).join('') || '<span class="note">Ancora nessuno.</span>'}</div>`}
      <h3 style="font-size:15px;margin:14px 0 6px">Ultimi traguardi</h3>${pub.map(evCard).join('') || '<p class="note">Nessun traguardo condiviso per ora.</p>'}</div>`; };
    draw(); document.body.appendChild(o); wire(o, async () => { await social(pub.map(e => e.id).concat(feed.map(e => e.id))); draw(); });
    o.addEventListener('click', async e => {
      const b = e.target.closest('[data-bon]'); if (b) { const why = (o.querySelector('[data-why]').value.trim() || 'Bonus').slice(0, 80);
        const q = await sb.from('points').insert({ user_id: uid, pro_id: me.id, kind: 'bonus', ref: Date.now() + '|' + why, pts: +b.dataset.bon });
        if (q.error) return toast('Non assegnato: ' + q.error.message); toast('+' + b.dataset.bon + ' punti a ' + (r.name || 'cliente')); o.remove(); await load(); return; }
      const g = e.target.closest('[data-gm^="st"]'); if (g) { const [a, id] = g.dataset.gm.split(':'), v = a === 'st0' ? null : +o.querySelector('[data-st]').value || null;
        if (a === 'st' && (!v || v < 1 || v > 50)) return toast('Scrivi un livello fra 1 e 50');
        const q = await sb.rpc('gami_set_start', { u: id, l: v }); if (q.error) return toast('Non salvato: ' + q.error.message); toast(v ? 'Livello di partenza impostato a ' + v : 'Livello di partenza di nuovo automatico'); o.remove(); await load(); person(id); }
    });
  }

  // interazioni comuni (complimenti, commenti, schede) su pannello e profili
  function wire(o, after) {
    const sb = () => dc().sb, re = async () => { if (after) await after(); else { await social(feed.map(e => e.id)); renderPanel(); paintStrip(); } };
    o.addEventListener('click', async e => {
      if (e.target === o || e.target.closest('[data-x]')) { o.remove(); return; }
      const g = e.target.closest('[data-gm]'); if (g && !g.dataset.gm.startsWith('st')) { const [a, v] = g.dataset.gm.split(':');
        if (a === 'tab') { tab = v; if (v === 'me') await loadMine(); renderPanel(); if (v === 'news') markSeen(); }
        if (a === 'sort') { sortBy = v; renderPanel(); }
        if (a === 'pub1' || a === 'pub0') setPublic(a === 'pub1');
        return; }
      const u = e.target.closest('[data-gu]'); if (u && !e.target.closest('#gmPerson .hd')) { if ($('gmPerson')) $('gmPerson').remove(); person(u.dataset.gu); return; }
      const card = e.target.closest('[data-ev]'); if (!card) return; const id = +card.dataset.ev;
      const ch = e.target.closest('[data-ch]'); if (ch) { const x = ch.dataset.ch, had = cheers.some(c => c.event_id === id && c.user_id === me.id && c.emoji === x);
        ch.disabled = true;
        const r = had ? await sb().from('gami_cheers').delete().eq('event_id', id).eq('user_id', me.id).eq('emoji', x) : await sb().from('gami_cheers').insert({ event_id: id, user_id: me.id, emoji: x });
        if (r.error) { ch.disabled = false; return toast(/row-level/.test(r.error.message) ? 'Qui non puoi fare complimenti' : r.error.message); }
        if (!had) toast(x + ' Complimenti inviati'); await re(); return; }
      const rk = e.target.closest('[data-rk]'); if (rk) { const r = await sb().from('gami_comments').delete().eq('id', +rk.dataset.rk); if (r.error) return toast(r.error.message); await re(); }
    });
    o.addEventListener('change', e => { const c = e.target.closest('[data-hide]'); if (c) { c.disabled = true; setHide(c.dataset.hide, !c.checked); } });
    o.addEventListener('submit', async e => {
      const f = e.target.closest('[data-k]'); if (!f) return; e.preventDefault();
      const id = +f.closest('[data-ev]').dataset.ev, inp = f.querySelector('input'), body = inp.value.trim(); if (!body) return;
      const r = await sb().from('gami_comments').insert({ event_id: id, user_id: me.id, body }); if (r.error) return toast('Non inviato: ' + (/row-level/.test(r.error.message) ? 'qui non puoi commentare' : r.error.message));
      inp.value = ''; await re();
    });
  }
  // clic sul riquadro della community
  document.addEventListener('click', e => {
    const g = e.target.closest('#gmStrip [data-gm]'); if (!g) return; const [a, v] = g.dataset.gm.split(':');
    if (a === 'open') open(v); if (a === 'ev') { tab = 'news'; open('news'); setTimeout(() => { const c = document.querySelector(`#gmPanel [data-ev="${v}"]`); if (c) c.scrollIntoView({ block: 'center' }); }, 50); }
    if (a === 'pub1') setPublic(true);
  });

  /* ---------- festa per i propri traguardi ---------- */
  function celebrate(e) {
    const c = document.createElement('div'); c.className = 'gmConf'; c.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * .8).toFixed(2)}s">${['🎉', '⭐', '✨', '🏆', e.emoji][i % 5]}</i>`).join('');
    const m = document.createElement('div'); m.className = 'gmCel'; m.innerHTML = `<div style="font-size:44px">${esc(e.emoji)}</div><b style="font-size:20px">${esc(e.kind === 'badge' ? 'Nuovo badge' : 'Complimenti!')}</b><p style="margin:6px 0 12px">${esc(e.title)}</p><button class="gmB pri" type="button">Vedi i traguardi</button>`;
    document.body.append(c, m); m.querySelector('button').onclick = () => { m.remove(); location.hash = '#community'; open('me'); };
    setTimeout(() => c.remove(), 3600); setTimeout(() => m.remove(), 9000);
  }

  /* ---------- tempo reale ---------- */
  let rt = null;
  function sub() {
    const sb = dc().sb; if (chan) { sb.removeChannel(chan); chan = null; } if (!me) return;
    const later = () => { clearTimeout(rt); rt = setTimeout(load, 700); };
    chan = sb.channel('gami-' + me.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gami_events' }, ({ new: n }) => {
        if (!n || n.quiet) return later();
        if (n.user_id === me.id) celebrate(n);
        else { const who = (board.find(b => b.user_id === n.user_id) || {}).name || 'Qualcuno'; toast(`${n.emoji} ${who}: ${n.kind === 'badge' ? 'nuovo badge «' + n.title + '»' : n.title}. Fagli i complimenti!`); }
        later(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gami_cheers' }, ({ new: n }) => { if (n && n.user_id && n.user_id !== me.id && feed.some(e => e.id === n.event_id && e.user_id === me.id)) toast(`${n.emoji} ${n.name || 'Qualcuno'} ti fa i complimenti`); later(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gami_comments' }, ({ new: n }) => { if (n && n.user_id !== me.id && feed.some(e => e.id === n.event_id && e.user_id === me.id)) toast(`💬 ${n.name || 'Qualcuno'} ha commentato il tuo traguardo`); later(); })
      .subscribe();
  }

  async function start() {
    const d = dc(); me = d.me; prof = d.prof; if (!me || !prof) return;
    if (started === me.id) return; started = me.id; hook();
    await load(); sub();
  }
  addEventListener('hashchange', () => { if (location.hash === '#community' && me) { load().then(() => setTimeout(() => { if (location.hash === '#community' && $('gmStrip')) markSeenSoft(); }, 2500)); } });
  // entrando in community si azzera il numero dei traguardi già passati sullo schermo (quelli nel riquadro)
  function markSeenSoft() { const shown = feed.slice(0, 10).filter(e => e.user_id !== me.id); if (shown.length) markSeen(); }
  addEventListener('dc-auth', () => { started = null; start(); });
  if (window.DC && window.DC.me) start();
  window.GAMI = { open, unread, me: () => mine, reload: load, tierOf, xpOf };
})();
