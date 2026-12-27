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
  const webOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const wantOn = () => { const p = (dc().prof || {}).prefs || {}; return p.push !== false; }; // attive di default: spente solo se l'utente le ha disattivate
  /* Catalogo completo degli avvisi: [chiave, titolo, descrizione, sezioni del numero rosso, ruoli].
     Di base tutto attivo; l'utente spegne le singole voci (push e numero rosso separati). */
  const CATS = [
    ['messaggi', 'Messaggi in chat', 'Nuovi messaggi, vocali e allegati in chat', ['messaggi'], 'both'],
    ['idee', 'Idee e segnalazioni', 'Nuove segnalazioni, risposte e cambi di stato', ['idee'], 'both'],
    ['clienti_nuovi', 'Nuovi clienti', 'Quando un cliente si collega al tuo codice coach', ['clienti'], 'pro'],
    ['questionari', 'Questionari e check-in', 'Questionari assegnati e compilati, check-in', ['anamnesi'], 'both'],
    ['allenamenti', 'Allenamenti completati', 'Quando un cliente chiude un allenamento o fa un\'attività, segnata a mano o arrivata da Garmin, telefono e altri dispositivi', ['allenamento', 'esecuzioni'], 'pro'],
    ['progressi', 'Diario, foto, peso e misure', 'Quando un cliente compila il diario alimentare o aggiorna foto progressi, peso e misure', [], 'pro'],
    ['risposte', 'Risposte e commenti dei clienti', 'Note sugli esercizi, commenti sulle mappe e risposte', ['allenamento', 'mappa'], 'pro'],
    ['dolore', 'Dolore e malessere', 'Segnalazioni di dolore, fastidio o malessere dai clienti', ['segnali', 'allenamento'], 'pro'],
    ['agenda', 'Appuntamenti', 'Richieste, conferme e modifiche degli appuntamenti', ['agenda'], 'both'],
    ['pagamenti', 'Pagamenti e abbonamenti', 'Nuovi abbonamenti, rinnovi e pagamenti', ['abbonamento'], 'both'],
    ['wearable', 'Wearable e dati di salute', 'Nuovi dati da Oura e altri dispositivi collegati', ['dispositivi', 'progressi'], 'both'],
    ['ai', 'Generazioni AI completate', 'Quando una generazione o automazione AI finisce', ['coach', 'automazioni'], 'both'],
    ['piani', 'Piani e progressioni', 'Nuove schede, piani alimentari e integrazione', ['allenamento', 'nutrizione', 'integrazione', 'piani'], 'both'],
    ['promemoria', 'Promemoria e scadenze', 'Scadenze di questionari, check-in e piani in partenza', ['anamnesi', 'agenda'], 'both'],
    ['community', 'Community e bacheca', 'Post, commenti e avvisi in bacheca', ['community', 'bacheca'], 'both'],
    ['sistema', 'Aggiornamenti di sistema', 'Novità e avvisi generali dell\'app', [], 'both']
  ];
  const LEGACY = { questionari: 'checkin', allenamenti: 'checkin', dolore: 'checkin', risposte: 'messaggi' };
  const cats = () => ((dc().prof || {}).prefs || {}).pushCats || {};
  const catOn = k => { const c = cats(); if (c[k] === false) return false; if (c[k] === undefined && LEGACY[k] && c[LEGACY[k]] === false) return false; return true; };
  const badgeSecs = () => ((((dc().prof || {}).prefs || {}).notify || {}).badge || {}).sections || {};
  const badgeOn = secs => !secs.length || secs.some(k => badgeSecs()[k] !== false);
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const k64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const css = document.createElement('style'); css.textContent = `
.pshO{position:fixed;inset:0;background:rgba(11,13,18,.45);z-index:60;display:flex;align-items:flex-end;justify-content:center}
@media(min-width:760px){.pshO{align-items:center}.pshO .bx{border-radius:18px!important}}
.pshO .bx{background:var(--bg);width:100%;max-width:460px;border-radius:18px 18px 0 0;padding:0 20px calc(20px + var(--sab));display:grid;gap:12px;max-height:calc(100dvh - 24px - env(safe-area-inset-top));overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
@media(min-width:760px){.pshO{padding:16px}.pshO .bx{max-height:calc(100dvh - 32px)}}
.pshH{position:sticky;top:0;z-index:1;background:var(--bg);display:flex;align-items:center;gap:8px;padding:16px 0 8px;border-bottom:1px solid var(--line)}.pshH b{flex:1;font-size:17px}
.pshH button{border:0;background:var(--ice);color:var(--ink);border-radius:999px;min-width:36px;height:36px;font-size:18px;cursor:pointer}
.pshO p{margin:0;color:var(--mut);font-size:14px}.pshO .btn{width:100%}.pshO .ghost{background:var(--ice);color:var(--ink)}
.pshO .pshM{color:var(--ink);background:var(--ice);border-radius:10px;padding:8px 10px}
.pshSw{display:flex;gap:10px;align-items:center;font-weight:600;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;cursor:pointer}
.pshFb{border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:8px}.pshFb summary{font-weight:600;cursor:pointer}.pshUp{text-align:center;display:block}
#pshQk>:not(summary){margin:10px 0 0}#pshQk>small{display:block}.pshQl{display:grid;gap:5px;font-weight:600;font-size:14px}.pshQl input,.pshQl textarea{width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit;font-weight:400;font-size:16px;padding:9px 11px;resize:vertical}.pshFb small{color:var(--mut)}
.pshSw input{width:22px;height:22px;accent-color:var(--blu)}
.pshT{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);background:var(--blk);color:var(--tx-onacc,#fff);padding:10px 14px;border-radius:12px;z-index:70;font-size:14px;max-width:90vw}
.pshAsk{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);background:var(--bg);border:1.5px solid var(--line);box-shadow:0 8px 30px rgba(11,13,18,.18);border-radius:14px;padding:10px 12px;z-index:55;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:94vw;font-size:14px}
.pshAsk span{flex:1 1 180px;font-weight:600}.pshAsk .btn{padding:7px 12px}.pshAsk .ghost{background:var(--ice);color:var(--ink)}
.pshCats{display:grid;gap:8px}
.pshCat{display:flex;gap:10px;align-items:center;border:1.5px solid var(--line);border-radius:12px;padding:9px 12px}
.pshCatT{flex:1;min-width:0}.pshCatT small{display:block;color:var(--mut);font-size:12px}
.pshTgl{display:flex;gap:5px;align-items:center;font-size:13px;font-weight:600;white-space:nowrap}.pshTgl input{width:20px;height:20px;accent-color:var(--blu)}
.pshList{display:grid;gap:8px;max-height:min(46vh,420px);overflow:auto;overscroll-behavior:contain}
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
  async function setKeep(v) { // telefono del professionista legato al profilo pro (prefs.pushKeep, attivo di default)
    const { sb, me, prof } = dc(); if (!sb || !me) return false;
    const prefs = Object.assign({}, prof.prefs || {}, { pushKeep: v });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    prof.prefs = prefs;
    if (v) { if (nativePush()) await subscribeNative().catch(() => {}); }
    else { const k = keepGet(); let q = sb.from('push_keep').delete().eq('user_id', me.id); if (k && k.endpoint) q = q.eq('endpoint', k.endpoint); await q; try { localStorage.removeItem(KEEP); } catch (e) {} }
    return true;
  }
  async function setDetail(v) { // contenuto nella push (testo del messaggio, dati dell'attività…): prefs.pushDetail, attivo di default
    const { sb, me, prof } = dc(); if (!sb || !me) return false;
    const prefs = Object.assign({}, prof.prefs || {}, { pushDetail: v });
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

  /* risposte rapide nella notifica (step 75): emoji e frasi della persona, prima di quelle proposte. prefs.quick {emo, msg, att, off} */
  const quick = () => ((dc().prof || {}).prefs || {}).quick || {};
  async function setQuick(v) {
    const { sb, me, prof } = dc(); if (!sb || !me) return false;
    const prefs = Object.assign({}, prof.prefs || {}, { quick: Object.assign({}, quick(), v) });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    prof.prefs = prefs; return true;
  }
  const emoOf = s => { let L; try { L = [...new Intl.Segmenter('it', { granularity: 'grapheme' }).segment(s)].map(x => x.segment); } catch (e) { L = [...s]; } return [...new Set(L.filter(x => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x)))].slice(0, 6); };
  const quickHtml = () => { const c = quick(), ta = (k, l, ph) => `<label class="pshQl">${l}<textarea data-pq="${k}" rows="3" placeholder="${esc(ph)}">${esc((c[k] || []).join('\n'))}</textarea></label>`;
    return `<details class="pshFb" id="pshQk"><summary>Risposte rapide dalla notifica</summary>
      <p>Rispondi senza aprire l'app: emoji, frasi pronte o testo scritto. Sull'app Android e su Chrome o Edge dalla finestrella, su iPhone con un tocco dalla barra che si apre. Parte solo quello che tocchi.</p>
      <label class="pshSw"><input type="checkbox" id="pshQon" ${c.off ? '' : 'checked'}><span>Mostra le risposte rapide</span></label>
      <label class="pshQl">Le tue emoji, fino a 6<input data-pq="emo" value="${esc((c.emo || []).join(' '))}" placeholder="👍 💪 🔥 👏 ❤️"></label>
      ${isPro() ? ta('att', 'Le tue frasi per allenamenti e attività, una per riga', 'Grande {nome}, continua così') : ''}
      ${ta('msg', 'Le tue frasi per i messaggi, una per riga', 'Ti rispondo tra poco')}
      <small>Fino a 6 frasi di 90 caratteri. Scrivi {nome} dove vuoi il nome di chi legge. Le tue compaiono per prime, poi quelle proposte sui dati dell'attività.</small>
      <button type="button" class="btn" id="pshQs">Salva</button></details>`; };

  async function setBadgeSecs(secs, v) {
    const { sb, me, prof } = dc(); if (!sb || !me || !secs.length) return false;
    const notify = Object.assign({}, prof.prefs && prof.prefs.notify || {});
    const badge = Object.assign({}, notify.badge || {}); const sections = Object.assign({}, badge.sections || {});
    secs.forEach(k => { if (v) delete sections[k]; else sections[k] = false; });
    badge.sections = sections; notify.badge = badge;
    const prefs = Object.assign({}, prof.prefs || {}, { notify });
    const r = await sb.from('profiles').update({ prefs }).eq('id', me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    prof.prefs = prefs; if (window.NB) NB.resync(); return true;
  }

  /* ---------- centro notifiche ---------- */
  let unread = 0;
  // la campanella mostra la somma dei numeri delle sezioni (stesso totale del menu e dell'icona)
  function paintBadge() {
    const n = window.NB ? NB.total() : unread;
    document.querySelectorAll('[data-push]').forEach(b => {
      let bd = b.querySelector('.pshBd');
      if (n > 0) { if (!bd) { bd = document.createElement('span'); bd.className = 'pshBd'; b.appendChild(bd); } const t = n > 99 ? '99+' : String(n); if (bd.textContent !== t) bd.textContent = t; }
      else if (bd) bd.remove();
    });
  }
  addEventListener('dc-nb', paintBadge);
  async function refreshUnread() {
    const { sb, me } = dc(); if (!sb || !me) return;
    const { count, error } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', me.id).is('read_at', null);
    if (!error) { unread = count || 0; paintBadge(); }
  }
  async function listNotifs() {
    const { sb, me } = dc(); if (!sb || !me) return [];
    const { data, error } = await sb.from('notifications').select('id,category,title,body,url,ref,read_at,created_at').eq('user_id', me.id).order('created_at', { ascending: false }).limit(30);
    if (error) return []; const RO = window.REMOCC, Lg = window.REMIND && REMIND.log ? REMIND.log() : [];
    // promemoria: solo quelli di oggi ancora senza risposta; scaduti e confermati stanno in Notifiche, ognuno col suo giorno
    return (data || []).filter(n => { const o = RO && !isPro() && RO.parse(n.ref); return !o || (o.day === RO.today() && !Lg.some(l => l.reminder_id === o.rid && l.slot === o.slot && (l.status === 'done' || l.status === 'skip'))); });
  }
  async function markRead(ids) {
    if (!window.NB || !NB.markRead) return;
    if (!(await NB.markRead(ids && ids.length ? ids : null))) toast('Non riesco a segnarle come lette. Riprova tra poco.');
    refreshUnread(); if (window.NB && NB.notifySync) NB.notifySync();
  }
  const when = ts => { try { return new Date(ts).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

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

  /* Telefono del professionista (Davide 16/12): nell'app Android il dispositivo resta legato al profilo pro anche quando
     si esce o si entra con un altro account (per esempio un account cliente di prova). Gli avvisi del profilo pro
     continuano ad arrivare come push su quel telefono. Riga in push_keep (user_id = pro, endpoint = token del telefono),
     che il logout non cancella; si toglie da Notifiche ("Ricevi sempre qui gli avvisi del profilo professionista") o spegnendo le notifiche. */
  const KEEP = 'pushKeepPro';
  const keepGet = () => { try { return JSON.parse(localStorage.getItem(KEEP) || 'null'); } catch (e) { return null; } };
  const keepOn = () => ((dc().prof || {}).prefs || {}).pushKeep !== false;
  const keepOther = () => { const k = keepGet(), me = dc().me; return !!(k && k.uid && native() && me && k.uid !== me.id); };
  async function keepSave(sb, me, m) {
    if (!isPro() || !keepOn() || !m.token) return;
    const r = await sb.from('push_keep').upsert({ user_id: me.id, endpoint: m.token, kind: m.kind || 'fcm', ua: m.ua || 'app', platform: m.platform || '', last_seen_at: new Date().toISOString() }, { onConflict: 'user_id,endpoint' });
    if (!r.error) try { localStorage.setItem(KEEP, JSON.stringify({ uid: me.id, endpoint: m.token })); } catch (e) {}
  }
  // app Android: il ponte nativo restituisce il token FCM con window.__nativePush({token, kind})
  let nativeWait = null;
  window.__nativePush = async m => {
    const { sb, me } = dc(); if (!m) return;
    if (m.error) { if (nativeWait) nativeWait.rej(new Error(m.error)); nativeWait = null; return; }
    if (m.token && sb && me) {
      const r = await upSub(sb, { user_id: me.id, kind: m.kind || 'expo', endpoint: m.token, ua: m.ua || 'app', platform: m.platform || '', last_seen_at: new Date().toISOString() });
      await keepSave(sb, me, m).catch(() => {});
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
    try { const { sb, me } = dc(); if (sb && me && isPro()) { await sb.from('push_keep').delete().eq('user_id', me.id); localStorage.removeItem(KEEP); } } catch (e) {}
    await setPref(false); clearBadge();
  }

  let testWait = null;
  async function test() {
    const { sb, me } = dc();
    try { await enable(); } catch (e) { return /bloccate/.test(e.message) ? WHY.denied : 'Prova non riuscita: ' + e.message; }
    const { data } = await sb.auth.getSession(); const tok = data && data.session && data.session.access_token;
    const arrived = new Promise(res => { testWait = res; setTimeout(() => { if (testWait === res) { testWait = null; res(false); } }, 12000); });
    const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ test: me.id }) }).then(x => x.json()).catch(e => ({ ok: false, error: e.message }));
    if (!r.ok) { testWait = null; return 'Prova non riuscita: ' + (r.error || 'errore'); }
    const s = r.sent || {}; const got = (s.web || 0) + (s.fcm || 0) + (s.expo || 0);
    if (!got) { testWait = null; return 'Nessun dispositivo iscritto ha ricevuto la prova' + (s.err && s.err.length ? ': ' + s.err[0] : '. Controlla che le notifiche siano consentite in questo browser.'); }
    const here = await arrived;
    return here ? 'Prova riuscita: la notifica è arrivata su questo dispositivo.' : 'Notifica di prova inviata a ' + got + (got === 1 ? ' dispositivo' : ' dispositivi') + ': controlla la tendina delle notifiche.';
  }

  function clearBadge() {
    if (window.NB) return window.NB.resync(); // numero = notifiche ancora da vedere nell'app
    try { navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) {}
    if (native() && !keepOther()) try { window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'badge', n: 0 })); } catch (e) {} // con un altro account aperto non si cancellano gli avvisi del profilo pro
    const { sb, me } = dc(); if (sb && me) sb.rpc('push_seen').then(() => {}, () => {});
  }

  // stato per il pannello
  async function status() {
    if (nativePush()) return { can: true, on: wantOn(), how: 'app' };
    // Web Push standard (VAPID) ovunque il browser la supporta: telefono, tablet e desktop, senza servizi aggiuntivi da collegare
    if (!webOk()) return { can: false, why: ios() && !standalone() ? 'ios' : native() ? 'webview' : 'browser' };
    if (Notification.permission === 'denied') return { can: false, why: 'denied', on: false };
    let sub = null; try { const r = await swReg(); sub = r && await r.pushManager.getSubscription(); } catch (e) {}
    return { can: true, on: wantOn() && !!sub && Notification.permission === 'granted', how: 'web' };
  }
  const WHY = {
    ios: 'Su iPhone le notifiche funzionano dall\'app sulla schermata Home: in Safari tocca Condividi, poi "Aggiungi alla schermata Home", apri l\'app da lì e torna qui.',
    browser: 'Questo browser non supporta le notifiche push. Usa Chrome, Edge, Firefox o Safari aggiornati.',
    denied: 'Le notifiche per questo sito sono bloccate nelle impostazioni del browser. Sbloccale (icona a sinistra dell\'indirizzo, Notifiche: Consenti) e torna qui.',
    webview: 'In questa finestra dell\'app il browser non offre le notifiche push. Apri Meridian da Chrome (o installala come app web dalla schermata Home): le notifiche si attivano da sole, senza collegare nessun servizio esterno.'
  };

  const isPro = () => ((dc().prof || {}).role) === 'pro';
  async function openPanel() {
    document.querySelectorAll('.accS').forEach(x => x.remove());
    const o = document.createElement('div'); o.className = 'pshO'; o.setAttribute('data-bn-overlay', '');
    const paint = async (msg) => {
      const st = await status();
      const notifs = await listNotifs();
      const cc = cats();
      const nbN = window.NB ? NB.total() : 0;
      o.innerHTML = `<div class="bx" role="dialog" aria-label="Notifiche"><div class="pshH"><b>Notifiche</b><button type="button" id="pshX2" aria-label="Chiudi">✕</button></div>
        ${isPro() ? `<p>Nel segnalino: <b>${nbN}</b>. <button type="button" class="chip" id="pshBell">Scegli cosa conta nel segnalino</button></p>` : ''}
        ${notifs.length ? `<div class="pshList">${notifs.map(n => `<button type="button" class="pshIt${n.read_at ? '' : ' unread'}" data-nid="${n.id}" data-url="${esc(n.url || '/')}" data-ref="${esc(n.ref || '')}"><b>${esc((window.REMOCC && REMOCC.title(n)) || n.title)}</b>${n.body ? `<span>${esc(n.body)}</span>` : ''}<small>${esc(when(n.created_at))}</small></button>`).join('')}</div>
          ${!isPro() && window.REMOCC ? '<button type="button" class="btn ghost" id="pshRem">Promemoria scaduti e storico</button>' : ''}${notifs.some(n => !n.read_at) ? '<button type="button" class="btn ghost" id="pshAllRead">Segna tutte come lette</button>' : ''}`
        : '<p>Nessuna notifica per ora. Qui trovi piani, risposte del coach, check-in e promemoria.</p>'}
        ${st.can ? `<p>Le notifiche sono attive di default su telefono, tablet e desktop: ricevi un avviso anche ad app chiusa. Il numero sull'icona conta quelle non ancora viste. Di base la notifica mostra anche il contenuto (testo, dati dell'attività): se non vuoi che si legga a telefono bloccato, spegni «Mostra il contenuto nella notifica».</p>
          <label class="pshSw"><input type="checkbox" id="pshOn" ${st.on ? 'checked' : ''}><span>${st.on ? 'Attive su questo dispositivo' : 'Disattivate'}</span></label>
          ${isPro() && nativePush() ? `<label class="pshSw"><input type="checkbox" id="pshKeep" ${keepOn() ? 'checked' : ''}><span>Ricevi sempre su questo telefono gli avvisi del profilo professionista, anche se esci o entri con un altro account</span></label>` : ''}
          <label class="pshSw"><input type="checkbox" id="pshDetail" ${((dc().prof || {}).prefs || {}).pushDetail !== false ? 'checked' : ''}><span>Mostra il contenuto nella notifica: testo dei messaggi, durata, distanza e calorie delle attività, serie degli allenamenti</span></label>
          ${quickHtml()}
          <button type="button" class="btn ghost" id="pshTest">Manda una notifica di prova</button>
          <p><b>Cosa vuoi ricevere</b><br><small>Per ogni tipo di avviso scegli la notifica push e il numero rosso sul menu. Di base è tutto attivo.</small></p>
          <div class="pshCats">${CATS.filter(([, , , , role]) => role === 'both' || (role === 'pro') === isPro()).map(([k, lbl, dsc, secs]) => `<div class="pshCat"><span class="pshCatT"><b>${lbl}</b><small>${dsc}</small></span><label class="pshTgl"><input type="checkbox" data-cat="${k}" ${catOn(k) ? 'checked' : ''}> Push</label>${secs.length ? `<label class="pshTgl"><input type="checkbox" data-bcat="${k}" ${badgeOn(secs) ? 'checked' : ''}> Numero</label>` : ''}</div>`).join('')}</div>`
        : `<p>${esc(WHY[st.why] || '')}</p>${st.why === 'denied' ? '<button type="button" class="btn ghost" id="pshTest">Ho sbloccato le notifiche: riprova</button>' : ''}`}
        ${msg ? `<p class="pshM">${esc(msg)}</p>` : ''}
        <button type="button" class="btn ghost" id="pshX">Chiudi</button></div>`;
      const on = o.querySelector('#pshOn');
      if (on) on.onchange = async () => {
        on.disabled = true;
        try { if (on.checked) { await enable(); await paint('Notifiche attivate.'); } else { await disable(); await paint('Notifiche disattivate su tutti i tuoi dispositivi.'); } }
        catch (e) { await paint(/bloccate/.test(e.message) ? WHY.denied : 'Non attivate: ' + e.message); }
      };
      const dt = o.querySelector('#pshDetail');
      if (dt) dt.onchange = async () => { dt.disabled = true; await setDetail(dt.checked); dt.disabled = false; };
      const qo = o.querySelector('#pshQon'), qs = o.querySelector('#pshQs');
      if (qo) qo.onchange = async () => { qo.disabled = true; if (!await setQuick({ off: !qo.checked })) qo.checked = !qo.checked; qo.disabled = false; };
      if (qs) qs.onclick = async () => { const v = {}; o.querySelectorAll('[data-pq]').forEach(x => { const k = x.dataset.pq; v[k] = k === 'emo' ? emoOf(x.value) : x.value.split('\n').map(s => s.trim().slice(0, 90)).filter(Boolean).slice(0, 6); }); qs.disabled = true; const okk = await setQuick(v); qs.disabled = false; if (okk) { qs.textContent = 'Salvato ✓'; setTimeout(() => { qs.textContent = 'Salva'; }, 2000); } };
      const kp = o.querySelector('#pshKeep');
      if (kp) kp.onchange = async () => { kp.disabled = true; await setKeep(kp.checked); await paint(kp.checked ? 'Questo telefono riceve sempre gli avvisi del profilo professionista.' : 'Fatto: dopo l\'uscita dal profilo professionista questo telefono non riceve più i suoi avvisi.'); };
      o.querySelectorAll('[data-cat]').forEach(cb => cb.onchange = async () => { cb.disabled = true; await setCat(cb.dataset.cat, cb.checked); cb.disabled = false; });
      o.querySelectorAll('[data-bcat]').forEach(cb => cb.onchange = async () => { cb.disabled = true; const c = CATS.find(x => x[0] === cb.dataset.bcat); if (c) await setBadgeSecs(c[3], cb.checked); cb.disabled = false; });
      o.querySelectorAll('[data-nid]').forEach(b => b.onclick = async () => {
        await markRead([+b.dataset.nid]); o.remove();
        const raw = (b.dataset.url || '').split('#')[1] || '', h = raw.split(/[?&]/)[0]; /* r209: notifica di un questionario preciso → apre quel questionario */
        { const xf = /[?&]xf=(\d+)/.exec(b.dataset.url || '') || /^formdone:(\d+)/.exec(b.dataset.ref || ''); if (xf) { try { sessionStorage.setItem('xfOpen', xf[1]); } catch (e) {} if (h === 'anamnesi' && location.hash === '#anamnesi' && window.XFORMS) { sessionStorage.removeItem('xfOpen'); XFORMS.open(xf[1]); } } }
        { const r = window.REMOCC && !isPro() && REMOCC.parse(b.dataset.ref); if (r && window.REMIND) return REMIND.sheet(r.rid, r.slot, r.day); } // proprio quel giorno e quell'ora
        if (window.NLINK) return NLINK.open(b.dataset.url || ('/#' + h), b.dataset.ref || ''); /* r213: dentro l'elemento preciso */
        if (h) location.hash = '#' + h;
      });
      const rh = o.querySelector('#pshRem'); if (rh) rh.onclick = () => { o.remove(); try { sessionStorage.setItem('roGo', '1'); } catch (e) {} location.hash = '#notifiche'; };
      const ar = o.querySelector('#pshAllRead'); if (ar) ar.onclick = async () => { await markRead(null); await paint('Tutte segnate come lette.'); };
      const t = o.querySelector('#pshTest'); if (t) t.onclick = async () => { t.disabled = true; t.textContent = 'Invio…'; await paint(await test()); };
      o.querySelector('#pshX').onclick = () => o.remove();
      o.querySelector('#pshX2').onclick = () => o.remove();
      const bl = o.querySelector('#pshBell'); if (bl) bl.onclick = () => { o.remove(); if (window.NOTIF && NOTIF.open) NOTIF.open('badge'); else location.hash = '#notifiche'; };
    };
    o.onclick = e => { if (e.target === o) o.remove(); };
    document.body.appendChild(o); await paint();
    if (window.NB) NB.openNotifiche(); // aprire la campanella azzera il numero; il puntino resta sulle singole finché non si aprono
  }

  function addBtns() {
    if (!dc().me) return;
    document.querySelectorAll('.accS .bx').forEach(bx => { if (bx.querySelector('[data-push]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.push = 1; b.textContent = 'Notifiche'; b.onclick = openPanel; const out = bx.querySelector('[data-a="out"]'); out ? out.before(b) : bx.appendChild(b); });
    document.querySelectorAll('.acc').forEach(a => { if (a.querySelector('[data-push]')) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.push = 1; b.title = 'Notifiche'; b.setAttribute('aria-label', 'Notifiche'); b.textContent = '🔔'; b.onclick = openPanel; a.insertBefore(b, a.querySelector('button,a.lk')); });
  }
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.classList.contains('accS') || n.classList.contains('acc'))))) addBtns(); })
    .observe(document.body, { childList: true, subtree: true });

  // attive di default: se manca solo il permesso del browser, la proposta resta finché non viene deciso (chiuderla vale per questa sessione)
  let askOff = false;
  function offer() {
    const { me, prof } = dc(); if (!me || !prof || askOff) return;
    if (!wantOn()) return;
    status().then(st => {
      if (!st.can || st.on || document.querySelector('.pshAsk')) return;
      const d = document.createElement('div'); d.className = 'pshAsk';
      d.innerHTML = `<span>Attiva le notifiche per ricevere gli avvisi anche ad app chiusa.</span><button type="button" class="btn" data-y>Attiva</button><button type="button" class="btn ghost" data-n>Non ora</button>`;
      d.querySelector('[data-n]').onclick = () => { askOff = true; d.remove(); };
      d.querySelector('[data-y]').onclick = async () => { d.remove(); try { await enable(); toast('Notifiche attivate. Puoi cambiarle da "Notifiche" nel menu account.'); } catch (e) { toast(/bloccate/.test(e.message) ? 'Notifiche bloccate dal browser: sbloccale dall\'icona accanto all\'indirizzo.' : 'Non attivate: ' + e.message); } };
      document.body.appendChild(d);
    });
  }

  // all'accesso: notifiche attive di default — iscrizione automatica appena il permesso c'è (o nell'app installata lo chiediamo subito)
  let rtChan = null;
  async function onAuth() {
    hookSignOut(); addBtns(); const { me, sb } = dc(); if (!me) return;
    refreshUnread();
    if (wantOn()) {
      if (nativePush()) subscribeNative().catch(() => {});
      else if (webOk() && Notification.permission === 'granted') subscribeWeb().catch(() => {});
      else if (webOk() && Notification.permission === 'default' && standalone()) enable().catch(() => {});
    }
    if (sb && !rtChan) {
      rtChan = sb.channel('push-notif-' + me.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` }, m => { refreshUnread(); if (window.NB && NB.notifySync) NB.notifySync(); if (m && m.eventType === 'INSERT') dispatchEvent(new Event('dc-notif')); dispatchEvent(new Event('dc-notif-any')); })
        .subscribe();
    }
    if (!document.hidden) clearBadge();
    setTimeout(offer, 2500);
  }
  addEventListener('dc-auth', onAuth); if (window.DC) onAuth();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dc().me) clearBadge(); });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      const m = e.data || {};
      if (m.t === 'go' && m.url) { const u = new URL(m.url); const xf = u.searchParams.get('xf'); if (xf) { try { sessionStorage.setItem('xfOpen', xf); } catch (e) {} if (u.hash === location.hash && window.XFORMS) { sessionStorage.removeItem('xfOpen'); XFORMS.open(xf); } } if (u.hash && u.hash !== location.hash) location.hash = u.hash; else if (/[?&](n|ref)=/.test(u.hash)) { const q = new URLSearchParams(u.hash.split('?')[1] || ''); try { sessionStorage.setItem('nlGo', JSON.stringify({ sec: u.hash.slice(1).split('?')[0], n: q.get('n') || '', ref: q.get('ref') || '', t: Date.now() })); } catch (e) {} if (window.NLINK) NLINK.check(); } clearBadge(); }
      if (m.t === 'push') { refreshUnread(); if (window.NB && NB.notifySync) NB.notifySync(); if (testWait && m.d && m.d.tag === 'test') { const w = testWait; testWait = null; w(true); } }
      if (m.t === 'resub' && wantOn()) subscribeWeb().catch(() => {});
    });
    if (!native() && (wantOn() || ('Notification' in window && Notification.permission === 'granted'))) swReg();
  }
  window.DCPUSH = { open: openPanel, firebase: openPanel, fnUrl: FN, status, enable, disable, test, clearBadge, refreshUnread, detach, cats: CATS, catOn, keepOther };
})();
