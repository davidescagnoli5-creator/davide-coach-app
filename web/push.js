/* Notifiche push ad app chiusa (Web Push con VAPID, e FCM nell'app Android quando il ponte nativo lo offre).
   Ognuno le attiva o disattiva da "Notifiche" nel menu account (profiles.prefs.push + riga in push_subs).
   Il numero sull'icona arriva con ogni push (service worker) e si azzera quando si apre l'app (rpc push_seen). */
(() => {
  const VAPID = 'BAxICxfcZRQuKpztEAYlX2jpc20jjjhqKDC3wSlzDfpa0rI3OwtN-DplVOs6Qrq-CZNA9-roxPIF5FE4OqRE3nQ';
  const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push';
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const toast = m => { const t = document.createElement('div'); t.className = 'pshT'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 4200); };
  const native = () => !!(window.__NATIVE_APP && window.ReactNativeWebView);
  const nativePush = () => native() && !!window.__NATIVE_APP.push;
  const webOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !native();
  const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const wantOn = () => { const p = (dc().prof || {}).prefs || {}; return p.push === true; };
  const CATS = [['piani', 'Piani e progressioni'], ['checkin', 'Check-in, questionari e feedback'], ['messaggi', 'Messaggi e risposte del coach'], ['promemoria', 'Promemoria e scadenze'], ['community', 'Community e bacheca']];
  const cats = () => ((dc().prof || {}).prefs || {}).pushCats || {};
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const k64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const css = document.createElement('style'); css.textContent = `
.pshO{position:fixed;inset:0;background:rgba(11,13,18,.45);z-index:60;display:flex;align-items:flex-end;justify-content:center}
@media(min-width:760px){.pshO{align-items:center}.pshO .bx{border-radius:18px!important}}
.pshO .bx{background:var(--bg);width:100%;max-width:460px;border-radius:18px 18px 0 0;padding:20px 20px calc(20px + var(--sab));display:grid;gap:12px}
.pshO p{margin:0;color:var(--mut);font-size:14px}.pshO .btn{width:100%}.pshO .ghost{background:var(--ice);color:var(--ink)}
.pshO .pshM{color:var(--ink);background:var(--ice);border-radius:10px;padding:8px 10px}
.pshSw{display:flex;gap:10px;align-items:center;font-weight:600;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;cursor:pointer}
.pshFb{border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:8px}.pshFb summary{font-weight:600;cursor:pointer}.pshUp{text-align:center;display:block}
.pshSw input{width:22px;height:22px;accent-color:var(--blu)}
.pshT{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);background:var(--blk);color:var(--tx-onacc,#fff);padding:10px 14px;border-radius:12px;z-index:70;font-size:14px;max-width:90vw}
.pshAsk{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);background:var(--bg);border:1.5px solid var(--line);box-shadow:0 8px 30px rgba(11,13,18,.18);border-radius:14px;padding:10px 12px;z-index:55;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:94vw;font-size:14px}
.pshAsk span{flex:1 1 180px;font-weight:600}.pshAsk .btn{padding:7px 12px}.pshAsk .ghost{background:var(--ice);color:var(--ink)}
.pshCats{display:grid;gap:8px}.pshCats .pshSw{font-weight:500;padding:9px 12px}
.pshList{display:grid;gap:8px;max-height:46vh;overflow:auto}
.pshIt{text-align:left;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--bg);cursor:pointer;display:grid;gap:2px;width:100%}
.pshIt.unread{border-color:var(--blu);background:var(--ice)}.pshIt b{font-size:14px}.pshIt span{color:var(--mut);font-size:13px}.pshIt small{color:var(--mut);font-size:12px}
.pshBd{position:absolute;top:-4px;right:-4px;background:#d33;color:var(--tx-onacc,#fff);border-radius:999px;font-size:11px;font-weight:700;min-width:18px;height:18px;display:flex;align-items:center;justify-content:center;padding:0 4px}
[data-push]{position:relative}`;
  document.head.appendChild(css);

  let reg = null;
  async function swReg() {
    if (!('serviceWorker' in navigator)) return null;
    if (reg) return reg;
    try { reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); await navigator.serviceWorker.ready; } catch (e) { reg = null; }
    return reg;
  }

  async function setPref(v) {
    const { sb, me, prof } = dc(); if (!sb || !me) return false;
    const prefs = Object.assign({}, prof.prefs || {}, { push: v });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    prof.prefs = prefs; return true;
  }
  async function setCat(k, v) {
    const { sb, me, prof } = dc(); if (!sb || !me) return false;
    const pushCats = Object.assign({}, cats(), { [k]: v });
    const prefs = Object.assign({}, prof.prefs || {}, { pushCats });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    prof.prefs = prefs; return true;
  }

  /* ---------- centro notifiche ---------- */
  let unread = 0;
  function paintBadge() {
    document.querySelectorAll('[data-push]').forEach(b => {
      let bd = b.querySelector('.pshBd');
      if (unread > 0) { if (!bd) { bd = document.createElement('span'); bd.className = 'pshBd'; b.appendChild(bd); } bd.textContent = unread > 99 ? '99+' : unread; }
      else if (bd) bd.remove();
    });
  }
  async function refreshUnread() {
    const { sb, me } = dc(); if (!sb || !me) return;
    const { count, error } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', me.id).is('read_at', null);
    if (!error) { unread = count || 0; paintBadge(); }
  }
  async function listNotifs() {
    const { sb, me } = dc(); if (!sb || !me) return [];
    const { data, error } = await sb.from('notifications').select('id,category,title,body,url,read_at,created_at').eq('user_id', me.id).order('created_at', { ascending: false }).limit(30);
    return error ? [] : (data || []);
  }
  async function markRead(ids) {
    const { sb } = dc(); if (!sb) return;
    await sb.rpc('notifications_read', { ids: ids && ids.length ? ids : null }).then(() => {}, () => {});
    refreshUnread();
  }
  const when = ts => { try { return new Date(ts).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  // upsert iscrizione: se il database non ha ancora le colonne nuove (last_seen_at/platform) ripiega senza, niente toast
  let noLS = false; try { noLS = localStorage.getItem('pushNoLS') === '1'; } catch (e) {}
  async function upSub(sb, row) {
    const slim = r => { const x = { ...r }; delete x.last_seen_at; delete x.platform; return x; };
    let r = await sb.from('push_subs').upsert(noLS ? slim(row) : row, { onConflict: 'endpoint' });
    if (r.error && /last_seen_at|platform|schema cache/i.test(r.error.message || '')) { noLS = true; try { localStorage.setItem('pushNoLS', '1'); } catch (e) {} r = await sb.from('push_subs').upsert(slim(row), { onConflict: 'endpoint' }); }
    return r;
  }

  // salva l'iscrizione di questo dispositivo; se l'indirizzo era di un altro account sullo stesso browser, ne crea uno nuovo
  async function saveSub(sub) {
    const { sb, me } = dc(); const j = sub.toJSON();
    const row = { user_id: me.id, kind: 'web', endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 180), platform: 'web', last_seen_at: new Date().toISOString() };
    let r = await upSub(sb, row);
    if (r.error) {
      await sub.unsubscribe().catch(() => {});
      const s2 = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
      const j2 = s2.toJSON(); r = await upSub(sb, { ...row, endpoint: j2.endpoint, p256dh: j2.keys.p256dh, auth: j2.keys.auth });
    }
    return !r.error ? true : (toast('Iscrizione non salvata: ' + r.error.message), false);
  }

  async function subscribeWeb() {
    if (!(await swReg())) throw new Error('Questo browser non registra il servizio notifiche');
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'bloccate' : 'non consentite');
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && k64(sub.options.applicationServerKey) !== VAPID) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
    return saveSub(sub);
  }
  async function unsubscribeWeb() {
    const { sb } = dc(); const r = await swReg(); if (!r) return;
    const sub = await r.pushManager.getSubscription(); if (!sub) return;
    await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe().catch(() => {});
  }

  // app Android: il ponte nativo restituisce il token FCM con window.__nativePush({token, kind})
  let nativeWait = null;
  window.__nativePush = async m => {
    const { sb, me } = dc(); if (!m) return;
    if (m.error) { if (nativeWait) nativeWait.rej(new Error(m.error)); nativeWait = null; return; }
    if (m.token && sb && me) {
      const r = await upSub(sb, { user_id: me.id, kind: m.kind || 'expo', endpoint: m.token, ua: m.ua || 'app', platform: m.platform || '', last_seen_at: new Date().toISOString() });
      if (nativeWait) { r.error ? nativeWait.rej(new Error(r.error.message)) : nativeWait.res(true); nativeWait = null; }
    }
  };
  const subscribeNative = () => new Promise((res, rej) => { nativeWait = { res, rej }; window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'push-on' })); setTimeout(() => { if (nativeWait) { nativeWait.rej(new Error('nessuna risposta dal telefono')); nativeWait = null; } }, 20000); });
  async function unsubscribeNative() { const { sb, me } = dc(); window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'push-off' })); if (sb && me) await sb.from('push_subs').delete().eq('user_id', me.id).in('kind', ['fcm', 'expo']); }
  // al logout l'iscrizione di QUESTO dispositivo viene rimossa (il token è un dato personale)
  let detachDone = false;
  async function detach() {
    if (detachDone) return; detachDone = true;
    try { nativePush() ? await unsubscribeNative() : await unsubscribeWeb(); } catch (e) {}
  }
  function hookSignOut() {
    const { sb } = dc(); if (!sb || !sb.auth || sb.auth.__pshHook) return;
    const orig = sb.auth.signOut.bind(sb.auth);
    sb.auth.signOut = async (...a) => { await detach(); return orig(...a); };
    sb.auth.__pshHook = true;
  }

  async function enable() {
    if (nativePush()) await subscribeNative(); else await subscribeWeb();
    await setPref(true);
  }
  async function disable() {
    try { nativePush() ? await unsubscribeNative() : await unsubscribeWeb(); } catch (e) {}
    await setPref(false); clearBadge();
  }

  async function test() {
    const { sb, me } = dc(); const { data } = await sb.auth.getSession(); const tok = data && data.session && data.session.access_token;
    const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ test: me.id }) }).then(x => x.json()).catch(e => ({ ok: false, error: e.message }));
    if (!r.ok) return 'Prova non riuscita: ' + (r.error || 'errore');
    const s = r.sent || {}; const got = (s.web || 0) + (s.fcm || 0) + (s.expo || 0);
    return got ? 'Notifica di prova inviata: dovrebbe arrivare tra pochi secondi.' : 'Nessun dispositivo iscritto ha ricevuto la prova' + (s.err && s.err.length ? ': ' + s.err[0] : '.');
  }

  function clearBadge() {
    if (window.NB) return window.NB.resync(); // numero = notifiche ancora da vedere nell'app
    try { navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) {}
    if (native()) try { window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'badge', n: 0 })); } catch (e) {}
    const { sb, me } = dc(); if (sb && me) sb.rpc('push_seen').then(() => {}, () => {});
  }

  // stato per il pannello
  async function status() {
    if (nativePush()) return { can: true, on: wantOn(), how: 'app' };
    if (native()) return { can: false, why: 'apk' };
    if (!webOk()) return { can: false, why: ios() && !standalone() ? 'ios' : 'browser' };
    if (Notification.permission === 'denied') return { can: false, why: 'denied', on: false };
    let sub = null; try { const r = await swReg(); sub = r && await r.pushManager.getSubscription(); } catch (e) {}
    return { can: true, on: wantOn() && !!sub && Notification.permission === 'granted', how: 'web' };
  }
  const WHY = {
    ios: 'Su iPhone le notifiche funzionano dall\'app sulla schermata Home: in Safari tocca Condividi, poi "Aggiungi alla schermata Home", apri l\'app da lì e torna qui.',
    browser: 'Questo browser non supporta le notifiche push. Usa Chrome, Edge, Firefox o Safari aggiornati.',
    denied: 'Le notifiche per questo sito sono bloccate nelle impostazioni del browser. Sbloccale (icona a sinistra dell\'indirizzo, Notifiche: Consenti) e torna qui.',
    apk: 'In questa versione dell\'app Android le notifiche ad app chiusa non sono ancora attive: arriveranno con il prossimo aggiornamento dell\'app. Intanto le ricevi aprendo il sito nel browser del telefono.'
  };

  const isPro = () => ((dc().prof || {}).role) === 'pro';
  let fbOpen = false;
  async function openPanel() {
    document.querySelectorAll('.accS').forEach(x => x.remove());
    const o = document.createElement('div'); o.className = 'pshO';
    const paint = async (msg) => {
      const st = await status();
      const notifs = await listNotifs();
      const cc = cats();
      o.innerHTML = `<div class="bx" role="dialog" aria-label="Notifiche"><b>Notifiche</b>
        ${notifs.length ? `<div class="pshList">${notifs.map(n => `<button type="button" class="pshIt${n.read_at ? '' : ' unread'}" data-nid="${n.id}" data-url="${esc(n.url || '/')}"><b>${esc(n.title)}</b>${n.body ? `<span>${esc(n.body)}</span>` : ''}<small>${esc(when(n.created_at))}</small></button>`).join('')}</div>
          ${notifs.some(n => !n.read_at) ? '<button type="button" class="btn ghost" id="pshAllRead">Segna tutte come lette</button>' : ''}`
        : '<p>Nessuna notifica per ora. Qui trovi piani, risposte del coach, check-in e promemoria.</p>'}
        ${st.can ? `<p>Ricevi un avviso anche ad app chiusa. Il numero sull'icona dell'app conta quelle non ancora viste. Nei testi push non ci sono dettagli sanitari: i contenuti si leggono solo in app.</p>
          <label class="pshSw"><input type="checkbox" id="pshOn" ${st.on ? 'checked' : ''}><span>${st.on ? 'Attive su questo dispositivo' : 'Disattivate'}</span></label>
          ${st.on ? `<div class="pshCats">${CATS.map(([k, lbl]) => `<label class="pshSw"><input type="checkbox" data-cat="${k}" ${cc[k] !== false ? 'checked' : ''}><span>${lbl}</span></label>`).join('')}</div>
          <button type="button" class="btn ghost" id="pshTest">Manda una notifica di prova</button>` : ''}`
        : `<p>${esc(WHY[st.why] || '')}</p>`}
        ${isPro() ? `<details class="pshFb"${fbOpen ? ' open' : ''}><summary>App Android: collega Firebase</summary><p id="pshFbSt">Controllo…</p>
          <label class="btn ghost pshUp">Carica i due file di Firebase<input type="file" id="pshFile" accept=".json,application/json" multiple hidden></label></details>` : ''}
        ${msg ? `<p class="pshM">${esc(msg)}</p>` : ''}
        <button type="button" class="btn ghost" id="pshX">Chiudi</button></div>`;
      const on = o.querySelector('#pshOn');
      if (on) on.onchange = async () => {
        on.disabled = true;
        try { if (on.checked) { await enable(); await paint('Notifiche attivate.'); } else { await disable(); await paint('Notifiche disattivate su tutti i tuoi dispositivi.'); } }
        catch (e) { await paint(/bloccate/.test(e.message) ? WHY.denied : 'Non attivate: ' + e.message); }
      };
      o.querySelectorAll('[data-cat]').forEach(cb => cb.onchange = async () => { cb.disabled = true; await setCat(cb.dataset.cat, cb.checked); cb.disabled = false; });
      o.querySelectorAll('[data-nid]').forEach(b => b.onclick = async () => {
        await markRead([+b.dataset.nid]); o.remove();
        const h = (b.dataset.url || '').split('#')[1]; if (h) location.hash = '#' + h;
      });
      const ar = o.querySelector('#pshAllRead'); if (ar) ar.onclick = async () => { await markRead(null); await paint('Tutte segnate come lette.'); };
      const t = o.querySelector('#pshTest'); if (t) t.onclick = async () => { t.disabled = true; t.textContent = 'Invio…'; await paint(await test()); };
      o.querySelector('#pshX').onclick = () => o.remove();
      const fst = o.querySelector('#pshFbSt');
      if (fst) fetch(FN).then(x => x.json()).then(d => { fst.textContent = d.fcm && d.gs ? `Firebase collegato. Telefoni Android iscritti: ${d.fcm_subs || 0}.` : `Mancano: ${[!d.gs && 'google-services.json', !d.fcm && 'chiave dell\'account di servizio'].filter(Boolean).join(' e ')}.`; }).catch(() => { fst.textContent = 'Stato non disponibile.'; });
      const fi = o.querySelector('#pshFile');
      if (fi) fi.onchange = async () => {
        const fs = [...fi.files].slice(0, 2); if (!fs.length) return; fbOpen = true;
        const txt = await Promise.all(fs.map(f => f.text()));
        const { sb } = dc(); const { data } = await sb.auth.getSession(); const tok = data && data.session && data.session.access_token;
        const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ setup: { a: txt[0], b: txt[1] } }) }).then(x => x.json()).catch(e => ({ ok: false, error: e.message }));
        await paint(r.ok ? (r.fcm && r.gs ? 'Firebase collegato. Ora preparo la nuova app Android: ti avviso quando è pronta.' : 'File salvato. Manca ancora ' + (!r.gs ? 'google-services.json.' : 'la chiave dell\'account di servizio.')) : 'Non salvato: ' + r.error);
      };
    };
    o.onclick = e => { if (e.target === o) o.remove(); };
    document.body.appendChild(o); await paint();
  }

  function addBtns() {
    if (!dc().me) return;
    document.querySelectorAll('.accS .bx').forEach(bx => { if (bx.querySelector('[data-push]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.push = 1; b.textContent = 'Notifiche'; b.onclick = openPanel; const out = bx.querySelector('[data-a="out"]'); out ? out.before(b) : bx.appendChild(b); });
    document.querySelectorAll('.acc').forEach(a => { if (a.querySelector('[data-push]')) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.push = 1; b.title = 'Notifiche'; b.setAttribute('aria-label', 'Notifiche'); b.textContent = '🔔'; b.onclick = openPanel; a.insertBefore(b, a.querySelector('button,a.lk')); });
  }
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.classList.contains('accS') || n.classList.contains('acc'))))) addBtns(); })
    .observe(document.body, { childList: true, subtree: true });

  // una sola volta dopo l'accesso: proposta di attivarle (nessuna richiesta del browser finché non si tocca "Attiva")
  function offer() {
    const { me, prof } = dc(); if (!me || !prof) return;
    const p = prof.prefs || {}; if (p.push !== undefined || localStorage.getItem('pushAsk:' + me.id)) return;
    status().then(st => {
      if (!st.can || st.on || document.querySelector('.pshAsk')) return;
      const d = document.createElement('div'); d.className = 'pshAsk';
      d.innerHTML = `<span>Vuoi ricevere le notifiche anche ad app chiusa?</span><button type="button" class="btn" data-y>Attiva</button><button type="button" class="btn ghost" data-n>Non ora</button>`;
      d.querySelector('[data-n]').onclick = () => { localStorage.setItem('pushAsk:' + me.id, 1); d.remove(); };
      d.querySelector('[data-y]').onclick = async () => { localStorage.setItem('pushAsk:' + me.id, 1); d.remove(); try { await enable(); toast('Notifiche attivate. Puoi cambiarle da "Notifiche" nel menu account.'); } catch (e) { toast(/bloccate/.test(e.message) ? 'Notifiche bloccate dal browser' : 'Non attivate: ' + e.message); } };
      document.body.appendChild(d);
    });
  }

  // all'accesso: se attive, rinnova l'iscrizione di questo dispositivo (il browser può cambiarla) e azzera il numero
  async function onAuth() {
    hookSignOut(); addBtns(); const { me } = dc(); if (!me) return;
    refreshUnread();
    if (wantOn()) {
      if (nativePush()) subscribeNative().catch(() => {});
      else if (webOk() && Notification.permission === 'granted') subscribeWeb().catch(() => {});
    }
    if (!document.hidden) clearBadge();
    setTimeout(offer, 4000);
  }
  addEventListener('dc-auth', onAuth); if (window.DC) onAuth();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dc().me) clearBadge(); });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      const m = e.data || {};
      if (m.t === 'go' && m.url) { const u = new URL(m.url); if (u.hash && u.hash !== location.hash) location.hash = u.hash; clearBadge(); }
      if (m.t === 'push') refreshUnread();
      if (m.t === 'resub' && wantOn()) subscribeWeb().catch(() => {});
    });
    if (!native() && (wantOn() || ('Notification' in window && Notification.permission === 'granted'))) swReg();
  }
  window.DCPUSH = { open: openPanel, firebase: () => { fbOpen = true; return openPanel(); }, fnUrl: FN, status, enable, disable, test, clearBadge, refreshUnread, detach };
})();
