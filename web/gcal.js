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
.gcB{display:flex;gap:10px;align-items:center;border:1px dashed var(--line);border-radius:12px;padding:8px 12px;background:repeating-linear-gradient(135deg,transparent 0 8px,color-mix(in srgb,var(--mut) 8%,transparent) 8px 16px);margin-top:6px}
#cp-agenda.gcOn a[href^="https://calendar.google.com"]{display:none}
.gcB .t{font-weight:700;font-size:13px;min-width:92px}.gcB small{color:var(--mut)}
</style>`);
  let ST = null, busy = [], busyAt = 0, drawing = false;
  async function fn(action, extra) {
    const r = await dc().sb.functions.invoke('gcal', { body: Object.assign({ action }, extra || {}) });
    if (r.error) { let m = r.error.message; try { const j = await r.error.context.json(); m = j.error || m; } catch (e) {} throw new Error(m); } return r.data;
  }
  let stP = null;
  async function status(force) { if (ST && !force) return ST; if (stP) return stP; stP = fn('status').then(r => ST = r, e => ST = { unreachable: true, msg: e.message }).finally(() => stP = null); return stP; }
  /* window.GCAL: collegamento Google Calendar dell'utente (coach o cliente), usato da calsync.js e calview.js */
  window.GCAL = { fn, status, on: () => !!(ST && ST.connected), st: () => ST, reset: () => { ST = null; busyAt = 0; },
    connect: async () => { const r = await fn('auth_url', { origin: location.origin, hint: (dc().me || {}).email || '' }); location.href = r.url; } };
  async function loadBusy(force) {
    if (!force && Date.now() - busyAt < 60e3) return busy; const { sb, me } = dc();
    const r = await sb.from('gcal_busy').select('gid,starts_at,ends_at,summary,all_day').eq('pro_id', me.id).gte('ends_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('starts_at').limit(500);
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
    return ''; // collegamento, stato e scollega stanno nel riquadro "Il tuo calendario" (calsync.js), per coach e clienti
    if (!s.connected) return `<div class="hd"><b><span class="dot"></span>Google Calendar non collegato</b><button class="btn" data-gc="connect">Collega Google Calendar</button></div>
      <small>Gli appuntamenti dell'app finiscono nel tuo calendario Google e gli impegni di Google compaiono qui come "occupato", così i clienti non prenotano in quegli orari. Funziona nei due sensi.</small>`;
    return `<div class="hd"><b><span class="dot ${s.error ? 'err' : 'on'}"></span>Google Calendar collegato${s.email ? ' · ' + esc(s.email) : ''}</b><button class="chip" data-gc="sync">Sincronizza ora</button><button class="chip" data-gc="off">Scollega</button></div>
      <small>${s.live ? 'Aggiornamenti in tempo reale attivi.' : 'Aggiornamento ogni 10 minuti.'} Ultima sincronizzazione: ${s.last_sync ? fmtDT(s.last_sync) : 'in corso'}.</small>${s.error ? `<small style="color:#c62828">${esc(s.error)}</small>` : ''}`;
  }
  function paintBusy(host) {
    host.querySelectorAll('.gcB').forEach(x => x.remove());
    host.querySelectorAll('.cpDay[data-day]').forEach(d => {
      const day = d.dataset.day; const L = busy.filter(b => iso(new Date(b.starts_at)) === day || (b.all_day && b.starts_at.slice(0, 10) <= day && b.ends_at.slice(0, 10) > day)); if (!L.length) return;
      const free = d.querySelector(':scope > p.note'); if (free && /Libero/.test(free.textContent)) free.remove();
      d.insertAdjacentHTML('beforeend', L.map(b => `<div class="gcB"><span class="t">${b.all_day ? 'Tutto il giorno' : fmtT(b.starts_at) + '–' + fmtT(b.ends_at)}</span><div><b>${esc(b.summary)}</b><br><small>${String(b.gid).startsWith('dev:') ? 'Dal tuo calendario' : 'Da Google Calendar'} · occupato</small></div></div>`).join(''));
    });
  }
  async function decorate(force) {
    const host = $('cp-agenda'); if (!host || !isPro() || drawing) return; if (!host.querySelector('.cpWk')) return;
    if (host.querySelector('#gcBox') && !force) { if (!host.querySelector('.gcB') && busy.length) paintBusy(host); return; }
    drawing = true;
    try {
      const s = await status(force); let b = host.querySelector('#gcBox');
      const nat = window.NATIVE && NATIVE.has('cal'), quiet = !s || s.unreachable || !s.configured || (nat && !s.connected); // senza configurazione o nell'app: riquadro in fondo o nascosto
      if (!b) { b = document.createElement('div'); b.id = 'gcBox'; } const anchor = host.querySelector('.cpRow');
      if (quiet) host.appendChild(b); else if (b.previousElementSibling !== anchor) (anchor || host.firstChild).after(b);
      const h = boxHtml(s); b.innerHTML = h; b.hidden = !h || !!(nat && s && !s.connected); host.classList.toggle('gcOn', !!(s && s.connected));
      await loadBusy(force); paintBusy(host);
    } finally { drawing = false; }
  }
  document.addEventListener('click', async e => {
    const x = e.target.closest('[data-gc]'); if (!x) return; const a = x.dataset.gc; x.disabled = true;
    try {
      if (a === 'connect') { const r = await fn('auth_url', { origin: location.origin, hint: (dc().me || {}).email || '' }); location.href = r.url; return; }
      if (a === 'setup') { await fn('setup', { client_id: $('gcId').value, client_secret: $('gcSec').value }); toast('Google Calendar attivato: ora puoi collegarlo'); }
      if (a === 'sync') { const r = await fn('sync'); toast('Sincronizzato' + (r && r.n != null ? ` (${r.n} novità)` : '')); }
      if (a === 'off') { if (!confirm('Scollegare Google Calendar? Gli eventi già creati su Google restano lì.')) { x.disabled = false; return; } await fn('disconnect'); busy = []; toast('Google Calendar scollegato'); }
      ST = null; busyAt = 0; await decorate(true);
    } catch (er) { toast('Non riuscito: ' + (er.message || er)); x.disabled = false; }
  });
  // l'agenda viene ridisegnata da coachpro.js: rimetto il riquadro e gli impegni ogni volta
  const mo = new MutationObserver(() => { if (location.hash === '#agenda') decorate(false); });
  const attach = () => { const h = $('cp-agenda'); if (h && !h._gc) { h._gc = 1; mo.observe(h, { childList: true }); decorate(false); } };
  addEventListener('dc-busy', () => { busyAt = 0; if (location.hash === '#agenda') decorate(true); });
  addEventListener('dc-auth', () => { ST = null; if (dc().me) status().then(() => dispatchEvent(new Event('dc-gcal'))); busy = []; busyAt = 0; attach(); });
  addEventListener('hashchange', () => { if (location.hash === '#agenda') { attach(); setTimeout(() => decorate(false), 50); } });
  if (/[?&]gcal=|#agenda/.test(location.href)) setTimeout(attach, 300);
  attach();
})();
