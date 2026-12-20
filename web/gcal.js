/* Agenda ↔ Google Calendar (step 20 + Edge Function "gcal"). Nella sezione Agenda del coach: riquadro di collegamento,
   impegni di Google mostrati come "occupato" nei giorni della settimana. Se l'app Google non è ancora configurata,
   l'amministratore vede il modulo per incollare ID client e secret; gli altri coach vedono un avviso. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const fmtT = d => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const fmtDT = d => new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  document.head.insertAdjacentHTML('beforeend', `<style>
#gcBox{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0 14px;background:var(--bg);display:grid;gap:8px}
#gcBox .hd{display:flex;gap:10px;align-items:center;flex-wrap:wrap}#gcBox .hd b{flex:1;min-width:180px}#gcBox small{color:var(--mut)}
#gcBox .dot{width:9px;height:9px;border-radius:50%;display:inline-block;margin-right:6px;background:#9aa3ad}#gcBox .dot.on{background:#22a06b}#gcBox .dot.err{background:#e5484d}
#gcBox ol{margin:0;padding-left:20px;font-size:14px;display:grid;gap:4px}#gcBox code{background:var(--ice);border-radius:6px;padding:1px 5px;word-break:break-all;font-size:12.5px}
#gcBox input{border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;background:var(--bg);color:inherit;font-size:16px;width:100%;box-sizing:border-box}
.gcB{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:var(--bg);color:var(--ink);opacity:1;margin-top:6px}
#cp-agenda .cpI{background:var(--bg);color:var(--ink);opacity:1}
#cp-agenda .cpI small{color:var(--mut)}
#cp-agenda.gcOn a[href^="https://calendar.google.com"]{display:none}
.gcB .t{font-weight:700;font-size:13px;min-width:92px}.gcB small{color:var(--mut)}
</style>`);
  let ST = null, busy = [], busyAt = 0, drawing = false;
  async function fn(action, extra) {
    const r = await dc().sb.functions.invoke('gcal', { body: Object.assign({ action }, extra || {}) });
    if (r.error) { let m = r.error.message; try { const j = await r.error.context.json(); m = j.error || m; } catch (e) {} throw new Error(m); } return r.data;
  }
  async function status(force) { if (ST && !force) return ST; try { ST = await fn('status'); } catch (e) { ST = { unreachable: true, msg: e.message }; } return ST; }
  async function loadBusy(force) {
    if (!force && Date.now() - busyAt < 60e3) return busy; const { sb, me } = dc();
    let r = await sb.from('gcal_busy').select('gid,calendar_id,starts_at,ends_at,summary,all_day,color,color_id,location').eq('pro_id', me.id).gte('ends_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('starts_at').limit(800);
    if (r.error) r = await sb.from('gcal_busy').select('gid,starts_at,ends_at,summary,all_day').eq('pro_id', me.id).gte('ends_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('starts_at').limit(500); // prima di gcal2.sql
    busy = r.error ? [] : (r.data || []); busyAt = Date.now(); return busy;
  }
  function boxHtml(s) {
    if (!s || s.unreachable) return `<div class="hd"><b><span class="dot"></span>Google Calendar</b></div><small>Collegamento non disponibile in questo momento${s && s.msg ? ' (' + esc(s.msg) + ')' : ''}. Riprova più tardi.</small>`;
    if (!s.configured) {
      if (!s.admin) return '';
      return `<details><summary><b>Avanzato: Google Calendar diretto dal computer</b> <small>(non serve nell'app: usa "Collega il calendario")</small></summary><div style="display:grid;gap:8px;margin-top:8px">
        <small>Serve una volta sola, per tutti i coach dell'app. Crea il client in Google Cloud e incolla qui i due valori. URI di reindirizzamento da inserire nel client:</small><code>${esc(s.redirect)}</code>
        <input id="gcId" placeholder="ID client (…apps.googleusercontent.com)" autocomplete="off"><input id="gcSec" placeholder="Client secret" autocomplete="off" type="password">
        <div class="hd"><button class="btn" data-gc="setup">Salva e attiva</button></div></div></details>`;
    }
    if (!s.connected) return `<div class="hd"><b><span class="dot"></span>Google Calendar non collegato</b><button class="btn" data-gc="connect">Collega Google Calendar</button></div>
      <small>Collegalo per avere il tuo Google Calendar dentro l'app: tutti i calendari con i loro colori, modificabili da qui (crea, sposta, cancella) con sincronizzazione nei due sensi. Gli appuntamenti dell'app finiscono nel calendario Google e i clienti non prenotano quando sei occupato.</small>`;
    return `<div class="hd"><b><span class="dot ${s.error ? 'err' : 'on'}"></span>Google Calendar collegato${s.email ? ' · ' + esc(s.email) : ''}</b><button class="chip" data-gc="sync">Sincronizza ora</button><button class="chip" data-gc="off">Scollega</button></div>
      <small>Il calendario qui sotto è il tuo Google Calendar: tocchi un evento per modificarlo, trascini per spostarlo, tocchi un orario vuoto per crearne uno. ${s.live ? 'Aggiornamenti in tempo reale attivi.' : 'Aggiornamento ogni 10 minuti.'} Ultima sincronizzazione: ${s.last_sync ? fmtDT(s.last_sync) : 'in corso'}.</small>${s.error ? `<small style="color:var(--tx-err,#c62828)">${esc(s.error)}</small>` : ''}`;
  }
  function paintBusy(host) {
    host.querySelectorAll('.gcB').forEach(x => x.remove());
    const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    host.querySelectorAll('.cpDay[data-day]').forEach(d => {
      const day = d.dataset.day;
      // niente doppioni: stessa copia da dispositivo (dev:) e da Google → una sola, vince Google;
      // e niente copia Google di un appuntamento già mostrato come card dell'app (cpI) nello stesso giorno
      const seen = new Map();
      busy.filter(b => iso(new Date(b.starts_at)) === day || (b.all_day && b.starts_at.slice(0, 10) <= day && b.ends_at.slice(0, 10) > day)).forEach(b => {
        const k = norm(b.summary) + '|' + b.starts_at + '|' + b.ends_at;
        const o = seen.get(k); if (!o || (String(o.gid).startsWith('dev:') && !String(b.gid).startsWith('dev:'))) seen.set(k, b);
      });
      const ap = [...d.querySelectorAll('.cpI')].map(x => { const t = x.querySelector('.av'); const b = x.querySelector('b'); return { hm: t ? t.textContent.trim() : '', ti: norm(b ? b.textContent.split(' · ')[0] : '') }; }).filter(x => x.hm && x.ti);
      const L = [...seen.values()].filter(b => !ap.some(a => a.hm === fmtT(b.starts_at) && (norm(b.summary).startsWith(a.ti) || a.ti.startsWith(norm(b.summary).split(' · ')[0]))));
      if (!L.length) return;
      const free = d.querySelector(':scope > p.note'); if (free && /Libero/.test(free.textContent)) free.remove();
      d.insertAdjacentHTML('beforeend', L.map(b => `<div class="gcB" data-dck="gc:${esc(b.gid)}" ${b.color ? `style="border-left:6px solid ${esc(b.color)}"` : ''}><span class="t">${b.all_day ? 'Tutto il giorno' : fmtT(b.starts_at) + '–' + fmtT(b.ends_at)}</span><div><b>${esc(b.summary)}</b><br><small>${String(b.gid).startsWith('dev:') ? 'Dal tuo calendario' : 'Da Google Calendar'} · occupato${b.location ? ' · ' + esc(b.location) : ''}</small></div></div>`).join(''));
    });
  }
  async function decorate(force) {
    const host = $('cp-agenda'); if (!host || !isPro() || drawing) return; if (!host.querySelector('.cpWk')) return;
    if (host.querySelector('#gcBox') && !force) { if (!host.querySelector('.gcB') && busy.length) paintBusy(host); return; }
    drawing = true;
    try {
      const s = await status(force); let b = host.querySelector('#gcBox');
      const nat = window.NATIVE && NATIVE.has('cal'), natEdit = window.NATIVE && NATIVE.has && NATIVE.has('calEdit');
      const quiet = !s || s.unreachable || !s.configured; // il riquadro resta visibile: senza collegamento il calendario non è modificabile da web/tablet
      if (!b) { b = document.createElement('div'); b.id = 'gcBox'; } const anchor = host.querySelector('.cpRow');
      if (quiet) host.appendChild(b); else if (b.previousElementSibling !== anchor) (anchor || host.firstChild).after(b);
      const h = boxHtml(s); b.innerHTML = h; b.hidden = !h || !!(nat && natEdit && s && !s.connected && !s.configured); host.classList.toggle('gcOn', !!(s && s.connected));
      await loadBusy(force); paintBusy(host);
    } finally { drawing = false; }
  }
  document.addEventListener('click', async e => {
    const x = e.target.closest('[data-gc]'); if (!x) return; const a = x.dataset.gc; x.disabled = true;
    try {
      if (a === 'connect') { const r = await fn('auth_url', { origin: location.origin, hint: (dc().me || {}).email || '' }); if (!r || !r.url) throw new Error('il server non ha restituito il link di autorizzazione Google'); location.href = r.url; return; }
      if (a === 'setup') { await fn('setup', { client_id: $('gcId').value, client_secret: $('gcSec').value }); toast('Google Calendar attivato: ora puoi collegarlo'); }
      if (a === 'sync') { const r = await fn('sync'); toast('Sincronizzato' + (r && r.n != null ? ` (${r.n} novità)` : '')); }
      if (a === 'off') { if (!confirm('Scollegare Google Calendar? Gli eventi già creati su Google restano lì.')) { x.disabled = false; return; } await fn('disconnect'); busy = []; toast('Google Calendar scollegato'); }
      ST = null; busyAt = 0; await decorate(true);
    } catch (er) { toast('Non riuscito: ' + (er.message || er)); x.disabled = false; }
  });
  /* ---------- API per il calendario completo (calview.js): Google dentro l'app, nei due sensi ---------- */
  let CALC = null, CALat = 0, EVC = null, EVat = 0;
  const changed = () => { busyAt = 0; EVC = null; dispatchEvent(new Event('dc-gcal')); dispatchEvent(new Event('dc-busy')); };
  window.GCAL = {
    status: async force => { const s = await status(force); return s; },
    connected: async () => { const s = await status(); return !!(s && s.connected && s.configured); },
    connect: async () => { const r = await fn('auth_url', { origin: location.origin, hint: (dc().me || {}).email || '' }); if (!r || !r.url) throw new Error('il server non ha restituito il link di autorizzazione Google'); location.href = r.url; },
    calendars: async force => { if (!force && CALC && Date.now() - CALat < 300e3) return CALC; const r = await fn('calendars'); CALC = r; CALat = Date.now(); return r; },
    events: async (from, to, force) => { const k = from + '|' + to; if (!force && EVC && EVC.k === k && Date.now() - EVat < 30e3) return EVC; const r = await fn('events', { timeMin: from, timeMax: to }); EVC = { k, events: r.events || [], calendars: r.calendars || [] }; EVat = Date.now(); if (r.calendars) { CALC = { calendars: r.calendars, colors: (CALC || {}).colors || { calendar: {}, event: {} } }; CALat = Date.now(); } return EVC; },
    create: async (calendarId, event) => { const r = await fn('event_create', { calendarId, event }); changed(); return r.event; },
    patch: async (calendarId, eventId, event, opts) => { const r = await fn('event_patch', Object.assign({ calendarId, eventId, event }, opts || {})); changed(); return r.event; },
    remove: async (calendarId, eventId, opts) => { const r = await fn('event_delete', Object.assign({ calendarId, eventId }, opts || {})); changed(); return r; },
    move: async (calendarId, eventId, destinationId) => { const r = await fn('event_move', { calendarId, eventId, destinationId }); changed(); return r.event; },
    sync: async () => { const r = await fn('sync'); ST = null; changed(); return r; },
    // r241: stesso calendario completo, ma sul Google Calendar di un cliente (serve il suo permesso: client_cal.coach_edit)
    for: (cid, by) => { const x = o => Object.assign({ client_id: cid }, by ? { by } : {}, o || {}); const ch = () => dispatchEvent(new CustomEvent('dc-ccal', { detail: cid }));
      return { cid,
        status: async () => fn('status', x()),
        connected: async () => { try { const s = await fn('status', x()); return !!(s && s.connected && s.configured && s.allowed); } catch (e) { return false; } },
        calendars: async () => fn('calendars', x()),
        events: async (from, to) => { const r = await fn('events', x({ timeMin: from, timeMax: to })); return { events: r.events || [], calendars: r.calendars || [] }; },
        create: async (calendarId, event, kind) => { const r = await fn('event_create', x({ calendarId, event, kind })); ch(); return r.event; },
        patch: async (calendarId, eventId, event, opts) => { const r = await fn('event_patch', x(Object.assign({ calendarId, eventId, event }, opts || {}))); ch(); return r.event; },
        remove: async (calendarId, eventId, opts) => { const r = await fn('event_delete', x(Object.assign({ calendarId, eventId }, opts || {}))); ch(); return r; },
        move: async (calendarId, eventId, destinationId) => { const r = await fn('event_move', x({ calendarId, eventId, destinationId })); ch(); return r.event; },
        sync: async () => { const r = await fn('sync', x()); ch(); return r; } }; }
  };
  addEventListener('dc-gcal', () => { if (location.hash === '#agenda') decorate(true); });

  // l'agenda viene ridisegnata da coachpro.js: rimetto il riquadro e gli impegni ogni volta
  const mo = new MutationObserver(() => { if (location.hash === '#agenda') decorate(false); });
  const attach = () => { const h = $('cp-agenda'); if (h && !h._gc) { h._gc = 1; mo.observe(h, { childList: true }); decorate(false); } };
  addEventListener('dc-busy', () => { busyAt = 0; if (location.hash === '#agenda') decorate(true); });
  addEventListener('dc-auth', () => { ST = null; busy = []; busyAt = 0; attach(); });
  addEventListener('hashchange', () => { if (location.hash === '#agenda') { attach(); setTimeout(() => decorate(false), 50); } });
  if (/[?&]gcal=|#agenda/.test(location.href)) setTimeout(attach, 300);
  attach();
})();
