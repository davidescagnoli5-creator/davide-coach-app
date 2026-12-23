/* "Vedi come il cliente" (Davide 16/12): dalla scheda di ogni cliente il professionista entra nell'app
   esattamente come la vede quel cliente (stesse schermate, stessi dati, bozze nascoste come per lui), in SOLA LETTURA.
   Come funziona:
   - il coach tocca «Vedi come il cliente»: la Edge Function "viewas" controlla che sia un suo cliente (o del suo team)
     e apre una sessione del cliente che il database tratta come sola lettura (SQL step 60: regole restrittive su ogni tabella);
   - l'app del cliente si apre in un riquadro (iframe /?viewas=1) sopra quella del coach, con la barra in alto
     «Stai vedendo l'app come …» e il pulsante per uscire; su computer si sceglie Telefono o Schermo intero;
   - dentro il riquadro: memoria del browser separata (il coach non perde la sua sessione né le sue preferenze),
     nessuna scrittura parte (messaggi, «letto», accessi, diario, foto…): se il coach prova a salvare compare un avviso;
   - uscendo la sessione del cliente viene revocata subito. Per il cliente non risulta nessun accesso. */
(() => {
  const qs = new URLSearchParams(location.search);
  const FRAME = qs.get('viewas') === '1' && window.top !== window;
  const KEY = 'dcViewAs';

  /* ======================= dentro il riquadro: l'app del cliente ======================= */
  if (FRAME) {
    let D = null;
    try { D = JSON.parse(window.top.sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    // memoria del browser solo per questa vista: niente tocca quella del coach (stessa origine = stesso localStorage)
    const mk = seed => { const m = new Map(Object.entries(seed || {})); const S = {
      getItem: k => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); },
      clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; return S; };
    const ls = mk({ 'dc-onb': '1', dcSignedIn: '1' }), ss = mk({ instSkip: String(Date.now() + 864e5) });
    try { Object.defineProperty(window, 'localStorage', { configurable: true, get: () => ls }); } catch (e) {}
    try { Object.defineProperty(window, 'sessionStorage', { configurable: true, get: () => ss }); } catch (e) {}
    // archivi del browser (cache dati, sfondo, avatar) con un nome a parte: alla chiusura della vista si cancellano
    try { const oo = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => oo('va-' + n, v); } catch (e) {}
    try { if (window.Notification) { Notification.requestPermission = () => Promise.resolve('denied'); } } catch (e) {}
    const safe = new Set((D && D.safe) || []);
    window.VIEWAS = D ? { client_id: D.client_id, name: D.name, at: D.access_token, rt: D.refresh_token, sid: D.session_id, frame: true } : { expired: true, frame: true };
    document.documentElement.classList.add('viewas');
    try { const st = document.createElement('style'); st.textContent = 'html.viewas #oDemo,html.viewas [data-sec="todo"],html.viewas [data-sec="nota"],html.viewas #trDemo{display:none!important}'; document.head.appendChild(st); } catch (e) {} // niente demo statica mentre i dati reali caricano

    // nessuna scrittura: le chiamate che salvano non partono, l'app riceve una risposta vuota
    let lastUser = 0, lastWarn = 0;
    ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastUser = Date.now(); }, true));
    const warn = () => {
      if (Date.now() - lastUser > 2500 || Date.now() - lastWarn < 4000) return; lastWarn = Date.now();
      try { window.top.postMessage({ va: 'blocked' }, location.origin); } catch (e) {}
    };
    const allowed = (url, method) => {
      if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
      let u; try { u = new URL(url, location.href); } catch (e) { return false; }
      const p = u.pathname;
      if (/\/auth\/v1\/(token|logout)/.test(p)) return true; // rinnovo e chiusura della sessione della vista
      const rpc = /\/rest\/v1\/rpc\/([^/?]+)/.exec(p); if (rpc) return safe.has(rpc[1]); // solo funzioni che non possono scrivere
      if (/\/storage\/v1\/object\/(sign|list)\//.test(p)) return true; // indirizzi firmati e elenchi delle foto: solo lettura
      return false; // tabelle, file, Edge Function, /api (AI, trascrizioni…), servizi esterni
    };
    const fake = url => { const u = String(url), body = /\/rest\/v1\//.test(u) ? (/\/rpc\//.test(u) ? 'null' : '[]') : '{}'; return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }); };
    const of = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      const method = String((init && init.method) || (input && typeof input === 'object' && input.method) || 'GET').toUpperCase();
      if (allowed(url, method)) return of(input, init);
      warn(); return Promise.resolve(fake(url));
    };
    try { const ob = navigator.sendBeacon && navigator.sendBeacon.bind(navigator); if (ob) navigator.sendBeacon = () => true; } catch (e) {}
    // uscita richiesta dalla barra del coach: chiude la sessione del cliente
    addEventListener('message', async e => {
      if (e.origin !== location.origin || !e.data || e.data.va !== 'end') return;
      // chiusura diretta della sessione (senza passare dai blocchi interni del client, che possono restare in attesa)
      try {
        const sb = window.DC && window.DC.sb; let at = window.VIEWAS.at;
        try { const st = JSON.parse(localStorage.getItem('dc-viewas-auth') || 'null'); if (st && st.access_token) at = st.access_token; } catch (x) {}
        if (sb && at) await of(String(sb.supabaseUrl || '').replace(/\/$/, '') + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: sb.supabaseKey, authorization: 'Bearer ' + at } }).catch(() => {});
        try { localStorage.removeItem('dc-viewas-auth'); } catch (x) {}
      } catch (x) {}
      try { window.top.postMessage({ va: 'ended' }, location.origin); } catch (x) {}
    });
    // il coach vede in alto a quale sezione è arrivato il cliente (per il tasto indietro del telefono)
    return;
  }

  /* ======================= nell'app del coach: apertura e barra ======================= */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { if (window.toast) return window.toast(m); const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._va); t._va = setTimeout(() => t.hidden = true, 3200); } };
  let cur = null; // { o, fr, sid, name }
  let warm = null; // sessione pre-riscaldata al passaggio sul pulsante: il click non aspetta la Edge Function
  function prefetch(cid) {
    const DC = window.DC; if (!cid || !DC || !DC.sb || !DC.me) return null;
    if (warm && warm.cid === cid && Date.now() - warm.at < 240000) return warm.p;
    const p = DC.sb.functions.invoke('viewas', { body: { action: 'start', client_id: cid } }).catch(e => ({ error: e }));
    warm = { cid, at: Date.now(), p }; return p;
  }
  ['pointerenter', 'focusin', 'pointerdown'].forEach(ev => document.addEventListener(ev, e => {
    const b = e.target && e.target.closest && e.target.closest('[data-a^="viewas:"]'); if (b) prefetch(b.dataset.a.slice(7));
  }, true));
  const css = `
#vaO{position:fixed;inset:0;z-index:2147483600;background:#e9f2fb;display:flex;flex-direction:column}
html.dark #vaO,body.dark #vaO{background:#10151d}
#vaO .vaBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;padding-top:calc(8px + env(safe-area-inset-top,0px));background:#0b0d12;color:#fff;font-size:14px;box-shadow:0 2px 10px rgba(0,0,0,.25)}
#vaO .vaT{flex:1;min-width:0;display:flex;align-items:center;gap:8px;line-height:1.25}
#vaO .vaT b{font-weight:800}
#vaO .vaT small{display:block;opacity:.72;font-size:12px}
#vaO .vaEye{flex:none;width:30px;height:30px;border-radius:50%;background:#1572e8;display:grid;place-items:center;font-size:16px}
#vaO .vaSeg{display:flex;background:rgba(255,255,255,.12);border-radius:999px;padding:3px}
#vaO .vaSeg button{border:0;background:none;color:#fff;font:inherit;font-size:13px;padding:6px 12px;border-radius:999px;cursor:pointer;min-height:32px}
#vaO .vaSeg button.on{background:#fff;color:#0b0d12;font-weight:700}
#vaO .vaX{border:0;background:#fff;color:#0b0d12;font:inherit;font-weight:800;padding:8px 14px;border-radius:999px;cursor:pointer;min-height:38px;white-space:nowrap}
#vaO .vaBox{flex:1;min-height:0;display:flex;align-items:stretch;justify-content:center;overflow:auto}
#vaO iframe{border:0;background:#fff;width:100%;height:100%;display:block}
#vaO.ph .vaBox{align-items:center;padding:14px}
#vaO.ph iframe{width:390px;height:min(844px,100%);border-radius:34px;box-shadow:0 0 0 10px #0b0d12,0 24px 60px rgba(0,0,0,.35)}
#vaO .vaLd{position:absolute;inset:auto 0 0 0;top:56px;display:grid;place-items:center;color:#556;font-size:15px;pointer-events:none}
#vaO .vaMsg{position:absolute;left:50%;bottom:calc(18px + var(--sab,0px));transform:translateX(-50%);background:#0b0d12;color:#fff;padding:10px 16px;border-radius:14px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:92vw;text-align:center}
@media(max-width:899px){#vaO .vaSeg{display:none}#vaO .vaBar{flex-wrap:nowrap;padding:6px 10px;padding-top:calc(6px + env(safe-area-inset-top,0px))}#vaO .vaT small{display:none}#vaO .vaT{font-size:13px}#vaO .vaX{flex:none;padding:8px 12px}}
body.vaOn{overflow:hidden}
body.vaOn #asFab,body.vaOn #fcBtn,body.vaOn .fcBub{display:none!important}`;
  function style() { if (document.getElementById('vaCss')) return; const s = document.createElement('style'); s.id = 'vaCss'; s.textContent = css; document.head.appendChild(s); }
  const wide = () => innerWidth >= 900;
  const modeOf = () => { try { return localStorage.getItem('vaMode') || 'ph'; } catch (e) { return 'ph'; } };

  async function open(cid, name, fallback, hash0) {
    const DC = window.DC; if (!DC || !DC.sb || !DC.me) return toast('Accedi di nuovo per usare questa funzione.');
    if (cur) close();
    style();
    const o = document.createElement('div'); o.id = 'vaO'; o.setAttribute('data-oc-own', ''); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Vista come il cliente');
    if (wide() && modeOf() === 'ph') o.classList.add('ph');
    o.innerHTML = `<div class="vaBar"><span class="vaEye" aria-hidden="true">👁</span><div class="vaT"><div>Stai vedendo l'app come <b>${esc(name || 'il cliente')}</b><small>Sola lettura: quello che tocchi qui non viene salvato e il cliente non riceve nulla.</small></div></div>
      <div class="vaSeg" role="group" aria-label="Dimensione"><button type="button" data-vam="ph" class="${o.classList.contains('ph') ? 'on' : ''}">📱 Telefono</button><button type="button" data-vam="full" class="${o.classList.contains('ph') ? '' : 'on'}">🖥 Schermo intero</button></div>
      <button type="button" class="vaX" data-x aria-label="Chiudi">Esci dalla vista</button></div>
      <div class="vaBox"><div class="vaLd">Apro l'app di ${esc((name || 'cliente').split(' ')[0])}…</div></div>`;
    document.body.appendChild(o); document.body.classList.add('vaOn');
    cur = { o, fr: null, sid: null, name, cid };
    try { sessionStorage.setItem('dcViewAsResume', JSON.stringify({ cid, name, hash: hash0 || '#oggi' })); } catch (e) {}
    o.querySelector('[data-x]').onclick = () => close();
    o.querySelectorAll('[data-vam]').forEach(b => b.onclick = () => {
      const m = b.dataset.vam; try { localStorage.setItem('vaMode', m); } catch (e) {}
      o.classList.toggle('ph', m === 'ph'); o.querySelectorAll('[data-vam]').forEach(x => x.classList.toggle('on', x === b));
    });
    let r;
    try { r = await (prefetch(cid) || DC.sb.functions.invoke('viewas', { body: { action: 'start', client_id: cid } })); if (warm && warm.cid === cid) warm = null; } catch (e) { r = { error: e }; }
    if (!cur || cur.o !== o) return; // chiusa nel frattempo
    let d = r && r.data, err = r && r.error;
    if (err && err.context && typeof err.context.json === 'function') { try { d = await err.context.json(); } catch (e) {} }
    if (err || !d || !d.access_token) {
      const msg = (d && d.error) || 'Non riesco ad aprire la vista del cliente adesso.';
      o.remove(); document.body.classList.remove('vaOn'); cur = null;
      toast(msg);
      if (typeof fallback === 'function' && (!d || d.code !== 'forbidden')) fallback(); // riepilogo in sola lettura di sempre
      return;
    }
    cur.sid = d.session_id;
    try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    const fr = document.createElement('iframe'); fr.title = 'App di ' + (name || 'cliente'); fr.src = '/?viewas=1' + (hash0 && /^#[\w-]+$/.test(hash0) ? hash0 : '#oggi');
    fr.setAttribute('allow', 'fullscreen');
    o.querySelector('.vaBox').appendChild(fr); cur.fr = fr;
    fr.addEventListener('load', () => { const l = o.querySelector('.vaLd'); if (l) l.remove(); }, { once: true });
    cur._iv = setInterval(() => { try { const h = fr.contentWindow && fr.contentWindow.location.hash; if (h) sessionStorage.setItem('dcViewAsResume', JSON.stringify({ cid, name, hash: h })); } catch (e) {} }, 700);
  }

  async function close() {
    const c = cur; if (!c) return; cur = null; if (c._iv) clearInterval(c._iv);
    try { sessionStorage.removeItem('dcViewAsResume'); } catch (e) {} // uscita esplicita: niente riapertura alla ricarica
    // il riquadro chiude la sua sessione (al massimo 1,5 s di attesa); in ogni caso la revoca la fa anche il server qui sotto
    const done = new Promise(res => { const t = setTimeout(res, 1500); const h = e => { if (e.origin === location.origin && e.data && e.data.va === 'ended') { clearTimeout(t); removeEventListener('message', h); res(); } }; addEventListener('message', h); });
    try { if (c.fr && c.fr.contentWindow) c.fr.contentWindow.postMessage({ va: 'end' }, location.origin); else throw 0; } catch (e) {}
    c.o.style.visibility = 'hidden'; document.body.classList.remove('vaOn');
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    await done;
    const DC = window.DC;
    if (c.sid && DC && DC.sb) DC.sb.functions.invoke('viewas', { body: { action: 'end', session_id: c.sid } }).catch(() => {});
    { c.o.remove(); if (cur) document.body.classList.add('vaOn'); } // cache va-* tenuta solo per la sessione del coach: riapertura rapida, cancellata a pagehide
  }

  addEventListener('message', e => {
    /* r204: «Torna al tuo profilo» dalla finestra account dentro la vista cliente */
    if (e.origin === location.origin && e.data && e.data.va === 'close' && !window.__vaInner) { if (cur) close(); else { try { sessionStorage.removeItem('dcViewAsResume'); } catch (x) {} } return; }
    if (e.origin !== location.origin || !e.data || !cur) return;
    if (e.data.va === 'blocked') {
      const old = cur.o.querySelector('.vaMsg'); if (old) old.remove();
      const m = document.createElement('div'); m.className = 'vaMsg'; m.textContent = 'Sei nella vista del cliente: qui non si salva niente.';
      cur.o.appendChild(m); setTimeout(() => m.remove(), 3000);
    }
  });
  // tasto indietro del telefono/browser: si muove dentro l'app del cliente; dalla sua pagina iniziale chiude la vista.
  // back.js definisce window.__nativeBack dopo questo file: lo avvolgiamo a pagina caricata.
  const wrapBack = () => {
    const prev = window.__nativeBack; if (prev && prev._va) return;
    const nb = function () {
      if (cur) {
        try { const w = cur.fr && cur.fr.contentWindow, h = w && w.location.hash; if (w && w.__nativeBack && h && h !== '#oggi') return w.__nativeBack(); } catch (e) {}
        close(); return true;
      }
      return typeof prev === 'function' ? prev.apply(this, arguments) : false;
    };
    nb._va = 1; window.__nativeBack = nb;
  };
  if (document.readyState === 'complete') wrapBack(); else addEventListener('load', wrapBack);
  addEventListener('keydown', e => { if (cur && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);
  addEventListener('pagehide', () => {
    if (cur && cur.sid && window.DC && window.DC.sb) { try { window.DC.sb.functions.invoke('viewas', { body: { action: 'end', session_id: cur.sid } }); } catch (e) {} }
    if (warm && window.DC && window.DC.sb) { const w = warm; warm = null; w.p.then(r => { const d = r && r.data; if (d && d.session_id) window.DC.sb.functions.invoke('viewas', { body: { action: 'end', session_id: d.session_id } }).catch(() => {}); }).catch(() => {}); }
    try { ['va-dc-cache', 'va-dcBg', 'va-appsalute'].forEach(n => indexedDB.deleteDatabase(n)); if (indexedDB.databases) indexedDB.databases().then(L => L.forEach(x => { if (x.name && x.name.startsWith('va-')) indexedDB.deleteDatabase(x.name); })).catch(() => {}); } catch (e) {}
  });

  window.VIEWAS_OPEN = open; window.VIEWAS_PREFETCH = prefetch;
  // r201: ricarica pagina con vista cliente aperta (es. sezione Idee): riapre la vista stessa sezione, nuova sessione (il vecchio token è revocato a pagehide)
  if (!window.__vaInner) { let tries = 0; const iv = setInterval(() => { try { const r = JSON.parse(sessionStorage.getItem('dcViewAsResume') || 'null'); if (!r || !r.cid) { clearInterval(iv); return; } if (window.DC && DC.me && DC.prof && DC.prof.role === 'pro' && !cur) { clearInterval(iv); open(r.cid, r.name, null, r.hash); } else if (++tries > 80) clearInterval(iv); } catch (e) { clearInterval(iv); } }, 500); }
  window.VIEWAS_CLOSE = close;
})();
