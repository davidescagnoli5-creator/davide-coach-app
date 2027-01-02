/* P0.A — Stabilità sessione, protezione ruolo, refresh single-flight cross-tab/PWA e logging diagnostico (r378).
   - Non chiama mai signOut per errori transitori di rete/refresh/401 singolo: mostra "Sessione in verifica…" e ritenta con backoff.
   - Coordina i refresh tra schede/PWA con Web Locks (navigator.locks) + BroadcastChannel('dc-auth-sync').
   - Impedisce cambi ruolo silenziosi tra Cliente e Professionista su stessa origine (avviso esplicito prima di cambiare).
   - Registra log diagnostico in localStorage (dcAuthLog, max 40 voci) SENZA mai salvare token o credenziali. */
(() => {
  const LOG_KEY = 'dcAuthLog';
  const BUILD = (() => {
    const s = document.querySelector('script[src*="/train.js?v="]');
    const m = s && s.getAttribute('src').match(/v=([^&]+)/);
    return m ? m[1] : 'unknown';
  })();

  let manualLogoutAt = 0;
  let lockedUid = null;
  let lockedRole = null;
  let verifying = false;
  let bc = null;
  try { if (typeof BroadcastChannel === 'function') bc = new BroadcastChannel('dc-auth-sync'); } catch (e) {}

  function authKeyPresent() {
    try {
      return Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k) && !/viewas/.test(k) && !!localStorage.getItem(k));
    } catch (e) { return false; }
  }

  function swState() {
    try {
      if (!('serviceWorker' in navigator)) return 'unsupported';
      const c = navigator.serviceWorker.controller;
      return c ? (c.state || 'controlled') : 'none';
    } catch (e) { return 'err'; }
  }

  function log(ev, extra) {
    try {
      const entry = Object.assign({
        ts: new Date().toISOString(),
        ev: String(ev || ''),
        build: BUILD,
        sw: swState(),
        hasKey: authKeyPresent(),
        role: lockedRole || ((window.DC && window.DC.prof && window.DC.prof.role) || null),
        uid: lockedUid ? String(lockedUid).slice(0, 8) : null
      }, extra || {});
      // Sicurezza: mai salvare token
      delete entry.access_token; delete entry.refresh_token; delete entry.token;
      const arr = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
      arr.push(entry);
      if (arr.length > 40) arr.splice(0, arr.length - 40);
      localStorage.setItem(LOG_KEY, JSON.stringify(arr));
    } catch (e) {}
  }

  function showBanner(text, kind) {
    let b = document.getElementById('dcAuthBanner');
    if (!text) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div');
      b.id = 'dcAuthBanner';
      b.setAttribute('role', 'status');
      b.setAttribute('aria-live', 'polite');
      b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2147475000;background:var(--blk,#0b1324);color:#fff;padding:10px 14px;border-radius:14px;font:600 13.5px/1.35 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px)';
      document.body.appendChild(b);
    }
    b.style.background = kind === 'warn' ? '#9a3412' : 'var(--blk,#0b1324)';
    b.textContent = text;
  }

  function showRoleSwitchNotice(newUid, newRole, onAccept) {
    if (document.getElementById('dcRoleSwitchOv')) return;
    const roleLbl = r => r === 'pro' ? 'Professionista' : 'Cliente';
    const o = document.createElement('div');
    o.id = 'dcRoleSwitchOv';
    o.setAttribute('data-keep-open', '');
    o.style.cssText = 'position:fixed;inset:0;z-index:2147476000;background:rgba(11,13,18,.6);display:flex;align-items:center;justify-content:center;padding:14px';
    o.innerHTML = `<div role="alertdialog" aria-label="Cambio account rilevato" style="background:var(--bg,#fff);color:var(--tx,#0b0d12);border-radius:18px;padding:18px;max-width:440px;width:100%;box-shadow:0 18px 50px rgba(0,0,0,.35)">
      <h2 style="margin:0 0 8px;font-size:19px">Account cambiato in un'altra scheda</h2>
      <p style="margin:0 0 12px;font-size:14.5px;line-height:1.45">In questa scheda eri collegato come <b>${roleLbl(lockedRole)}</b>, mentre in un'altra scheda sulla stessa origine è stato aperto un altro accesso${newRole ? ` (<b>${roleLbl(newRole)}</b>)` : ''}. Per evitare cambi di ruolo silenziosi scegli come procedere:</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
        <button type="button" class="chip" data-rs="stay">Resta in sola lettura qui</button>
        <button type="button" class="btn" data-rs="go">Passa al nuovo account</button>
      </div>
    </div>`;
    document.body.appendChild(o);
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-rs]'); if (!b) return;
      o.remove();
      if (b.dataset.rs === 'go') {
        log('role-switch-accepted', { fromUid: String(lockedUid || '').slice(0, 8), toUid: String(newUid || '').slice(0, 8), newRole });
        lockedUid = newUid || null; lockedRole = newRole || null;
        if (onAccept) onAccept();
      } else {
        log('role-switch-declined', { keepRole: lockedRole });
      }
    });
  }

  // Refresh single-flight con Web Locks (e fallback in-memory) + notifica BroadcastChannel
  async function singleFlightRefresh(sb) {
    const run = async () => {
      const keyBefore = authKeyPresent();
      try {
        const cur = await sb.auth.getSession();
        const s0 = cur && cur.data && cur.data.session;
        // Se un'altra scheda ha già appena rinfrescato il token (> 120s residui), non ruotare di nuovo!
        if (s0 && s0.expires_at && (s0.expires_at * 1000 - Date.now()) > 120000) {
          log('refresh-reused-fresh', { hasKeyBefore: keyBefore, hasKeyAfter: authKeyPresent() });
          return { ok: true, session: s0 };
        }
        const r = await sb.auth.refreshSession();
        const s = r && r.data && r.data.session;
        const err = r && r.error;
        log('refresh-attempt', { status: err ? (err.status || err.code || err.message) : 'ok', hasKeyBefore: keyBefore, hasKeyAfter: authKeyPresent() });
        if (s && s.user) {
          if (bc) try { bc.postMessage({ t: 'refreshed', uid: s.user.id, at: Date.now() }); } catch (e) {}
          return { ok: true, session: s };
        }
        const msg = String((err && (err.message || err.code)) || '');
        const fatal = /invalid_grant|refresh_token_not_found|session_not_found|token.*revoked|already used/i.test(msg);
        return { ok: false, fatal, error: msg || 'no-session' };
      } catch (e) {
        log('refresh-network-err', { status: String(e && e.message || e), hasKeyBefore: keyBefore, hasKeyAfter: authKeyPresent() });
        return { ok: false, fatal: false, error: String(e && e.message || e) };
      }
    };
    if (navigator.locks && navigator.locks.request) {
      return navigator.locks.request('dc-supabase-refresh', { mode: 'exclusive' }, run);
    }
    return run();
  }

  // Gestisce un evento di possibile disconnessione: ritenta con backoff prima di deloggare
  async function verifyBeforeSignOut(sb, onRecovered, onConfirmedOut) {
    if (verifying) return;
    const keyBefore = authKeyPresent();
    if (Date.now() - manualLogoutAt < 8000) {
      log('signout-manual', { hasKeyBefore: keyBefore, hasKeyAfter: authKeyPresent() });
      lockedUid = null; lockedRole = null;
      return onConfirmedOut('Disconnessione completata.');
    }
    verifying = true;
    showBanner('Sessione in verifica…');
    log('signout-verify-start', { hasKeyBefore: keyBefore });
    const delays = [900, 2200, 4500];
    let lastErr = '';
    for (let i = 0; i < delays.length; i++) {
      const res = await singleFlightRefresh(sb);
      if (res.ok && res.session && res.session.user) {
        verifying = false;
        showBanner('');
        log('signout-recovered', { attempt: i + 1 });
        return onRecovered(res.session.user);
      }
      lastErr = res.error || '';
      if (res.fatal) break;
      await new Promise(r => setTimeout(r, delays[i]));
    }
    verifying = false;
    showBanner('');
    log('signout-confirmed', { reason: lastErr || 'session-invalid', hasKeyBefore: keyBefore, hasKeyAfter: authKeyPresent() });
    lockedUid = null; lockedRole = null;
    const reason = /invalid_grant|revoked|not_found/i.test(lastErr)
      ? 'Sessione scaduta o revocata: accedi di nuovo per continuare.'
      : 'Sessione non più attiva sul dispositivo: accedi di nuovo.';
    showBanner(reason, 'warn');
    setTimeout(() => showBanner(''), 6500);
    onConfirmedOut(reason);
  }

  function lockIdentity(uid, role) {
    if (uid) lockedUid = uid;
    if (role) lockedRole = role;
  }

  function markManualLogout(reason) {
    manualLogoutAt = Date.now();
    log('manual-logout', { reason: reason || 'user-click' });
    if (bc) try { bc.postMessage({ t: 'manual-logout', uid: lockedUid, at: manualLogoutAt }); } catch (e) {}
  }

  function isManualLogout() { return Date.now() - manualLogoutAt < 8000; }

  function checkCrossTabSwitch(newUser, onAccept) {
    if (!newUser || !lockedUid || newUser.id === lockedUid) return false;
    log('cross-tab-account-change', { fromUid: String(lockedUid).slice(0, 8), toUid: String(newUser.id).slice(0, 8) });
    showRoleSwitchNotice(newUser.id, (newUser.user_metadata && newUser.user_metadata.role) || '', onAccept);
    return true;
  }

  if (bc) {
    bc.onmessage = e => {
      const d = e.data || {};
      if (d.t === 'manual-logout' && d.uid && d.uid === lockedUid) {
        manualLogoutAt = Date.now();
        log('cross-tab-manual-logout', {});
      }
    };
  }

  // Intercetta eventuali errori tecnici grezzi come AbortError nei toast/alert
  window.AUTHGUARD = {
    log,
    dump: () => { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { return []; } },
    lockIdentity,
    markManualLogout,
    isManualLogout,
    singleFlightRefresh,
    verifyBeforeSignOut,
    checkCrossTabSwitch,
    getLockedRole: () => lockedRole,
    getLockedUid: () => lockedUid
  };
})();
