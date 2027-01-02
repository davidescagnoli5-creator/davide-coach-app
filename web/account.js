/* Area account: chi è collegato, ruolo, Esci. Barra laterale (desktop) + bottone in alto a destra (mobile). */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ini = n => (String(n || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('') || '?').toUpperCase();
  const st = document.createElement('style');
  st.textContent = `.acc{margin-top:auto;padding:12px;border-top:1px solid color-mix(in srgb,var(--blk) 80%,white);display:flex;align-items:center;gap:10px;color:color-mix(in srgb,var(--blk) 12%,white)}
.acc .av{width:36px;height:36px;min-width:36px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:700;font-size:14px}
.acc .t{flex:1;min-width:0;line-height:1.25}.acc .t b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.acc .t small{font-size:12px;color:var(--tx-onacc,color-mix(in srgb,var(--blk) 38%,white))}
.acc button,.acc a.lk{background:none;border:1px solid color-mix(in srgb,var(--blk) 70%,white);color:color-mix(in srgb,var(--blk) 12%,white);border-radius:10px;padding:7px 10px;font:inherit;font-size:13px;cursor:pointer;text-decoration:none;min-height:36px}
.acc button:hover,.acc a.lk:hover{border-color:var(--blu)}
.accM{display:none}
@media(max-width:900px){.accM{display:grid;position:fixed;top:calc(10px + env(safe-area-inset-top));right:12px;z-index:20;width:42px;height:42px;border-radius:50%;border:2px solid #fff;background:var(--blu);color:var(--tx-onacc,#fff);font-weight:700;place-items:center;box-shadow:0 4px 14px rgba(11,13,18,.25);cursor:pointer;font-size:15px}
.accM.out{background:var(--blk)}}
/* Schermi larghi con barra in basso o nascosta: navpos.js nasconde la laterale (e con lei il riquadro .acc),
   quindi il profilo deve restare raggiungibile dal pulsante flottante come sul telefono. Il pulsante sta fuori
   dalla barra (fixed in alto a destra): non può sparire per overflow delle voci personalizzate (navedit). */
@media(min-width:901px){
body.nv-b .accM,body.nv-h .accM{display:grid;position:fixed;top:calc(10px + env(safe-area-inset-top));right:12px;z-index:20;width:42px;height:42px;border-radius:50%;border:2px solid #fff;background:var(--blu);color:var(--tx-onacc,#fff);font-weight:700;place-items:center;box-shadow:0 4px 14px rgba(11,13,18,.25);cursor:pointer;font-size:15px}
body.nv-b .accM.out,body.nv-h .accM.out{background:var(--blk)}
body.nv-b .layBtn,body.nv-h .layBtn{margin-right:52px}
.accS{align-items:center}.accS .bx,.accS .qx{border-radius:18px}}
.accS{position:fixed;inset:0;background:rgba(11,13,18,.45);z-index:1400;display:flex;align-items:flex-end;justify-content:center}
.accS .bx,.accS .qx{background:var(--bg);width:100%;max-width:460px;max-height:calc(100dvh - 76px);overflow:auto;border-radius:18px 18px 0 0;padding:20px 20px calc(28px + var(--sab));display:grid;gap:12px}
.accS .row{display:flex;gap:12px;align-items:center}.accS .av{width:48px;height:48px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:700;font-size:18px}
.accS .btn{width:100%}.accS .ghost{background:var(--ice);color:var(--ink)}.accS .danger{background:var(--bg);color:var(--tx-err,#c62828);border:1.5px solid #f2c4c4}
.accS p{margin:0;color:var(--mut);font-size:14px}`;
  document.head.appendChild(st);
  let state = { me: null, prof: null }, known = false; // known: l'app ha già verificato l'accesso (evento dc-auth)
  const roleTxt = r => r === 'pro' ? 'Professionista' : 'Cliente';
  // conferma in-app: niente confirm() nativo (in alcune sessioni browser viene annullato in automatico e il tasto sembra rotto)
  function ask(title, body, okLabel) {
    return new Promise(res => {
      closeSheet();
      const o = document.createElement('div'); o.className = 'accS';
      // .qx e non .bx: i pulsanti aggiunti da altri moduli al foglio account (profilo, AI, notifiche, tema) non devono finire nella conferma
      o.innerHTML = `<div class="qx" role="alertdialog" data-nosearch aria-label="${esc(title)}"><b>${esc(title)}</b><p>${esc(body)}</p>
        <button type="button" class="btn danger" data-a="ok">${esc(okLabel)}</button>
        <button type="button" class="btn ghost" data-a="no">Annulla</button></div>`;
      document.body.appendChild(o);
      const ok = o.querySelector('[data-a="ok"]'); ok.focus();
      o.onclick = e => { const a = e.target.closest('[data-a]'); if (e.target === o) { o.remove(); return res(false); } if (!a) return; o.remove(); res(a.dataset.a === 'ok'); };
      o.onkeydown = e => { if (e.key === 'Escape') { o.remove(); res(false); } };
    });
  }
  let outBusy = false;
  async function out() {
    if (outBusy) return;
    if (!await ask('Uscire da questo account?', 'Al prossimo accesso potrai entrare con un altro account, cliente o professionista. I dati di salute salvati su questo dispositivo vengono cancellati.', 'Esci')) return;
    outBusy = true;
    if (window.AUTHGUARD) AUTHGUARD.markManualLogout('account-out');
    const dc = window.DC;
    try { if (window.SAVE) await SAVE.flush(); } catch (e) {} // prima di uscire le bozze arrivano sul server
    try { window.__svKeep = window.SAVE ? Object.keys(localStorage).filter(k => SAVE.unsynced(k)) : []; } catch (e) {}
    try { if (dc && dc.sb) await dc.sb.auth.signOut(); } catch (e) { try { await dc.sb.auth.signOut({ scope: 'local' }); } catch (x) {} }
    try { Object.keys(localStorage).forEach(k => { if (/^(trDraft:|trOld:|myPlan|coachCode|sb-.*-auth-token|dc-rest-|dc-snap:|dc-shell|dc-train:)/.test(k) && !(window.__svKeep || []).includes(k)) localStorage.removeItem(k); }); } catch (e) {}
    try { if (window.PRIVACY) await window.PRIVACY.clearLocal(window.__svKeep); } catch (e) {} // GDPR: niente dati di salute lasciati sul dispositivo
    try { sessionStorage.clear(); } catch (e) {}
    location.hash = '#messaggi'; location.reload(); // ricarica pulita: nessuna copia in memoria del vecchio account
  }
  function inVA() { try { return !!(window.VIEWAS && window.VIEWAS.frame) || (window.top !== window && /[?&]viewas=1/.test(location.search)); } catch (e) { return false; } }
  function vaBack() { closeSheet(); try { window.top.postMessage({ va: 'close' }, location.origin); } catch (e) {}
    /* se la pagina esterna non risponde entro 1,5 s: la si ricarica senza riaprire la vista */
    setTimeout(() => { try { window.top.sessionStorage.removeItem('dcViewAsResume'); window.top.sessionStorage.removeItem('dcViewAs'); window.top.location.reload(); } catch (e) {} }, 1500); }
  function login(role) { if (inVA()) return vaBack(); closeSheet(); const u = new URL(location.href); u.searchParams.delete('coach'); if (role) u.searchParams.set('ruolo', role); else u.searchParams.delete('ruolo'); u.hash = '#messaggi';
    const same = u.href.split('#')[0] === location.href.split('#')[0];
    location.href = u.toString();
    /* r199: se l'indirizzo non cambia (già su Messaggi) il tocco su Accedi non faceva nulla. Ora porta al modulo
       di accesso; se il modulo non c'è ancora (app ancora in caricamento o bloccata) ricarica la pagina. */
    /* r205: se dopo il tocco il modulo di accesso non compare a schermo (pagina vuota, WebView Android bloccata, sezione nascosta)
       si apre un modulo email/password dentro questa finestra, che entra senza passare da Messaggi. */
    setTimeout(() => { const f = formOnScreen();
      if (f) { if (same) { f.scrollIntoView({ block: 'center' }); try { f.focus({ preventScroll: true }); } catch (e) {} } }
      else quickLogin(role); }, same ? 1200 : 1500); }
  function formOnScreen() { return [...document.querySelectorAll('#v-messaggi input[type="email"]')].find(x => { const r = x.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false;
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = r.top + r.height / 2; if (cy < 0 || cy > innerHeight) { x.scrollIntoView({ block: 'center' }); const r2 = x.getBoundingClientRect(); const e2 = document.elementFromPoint(r2.left + r2.width / 2, r2.top + r2.height / 2); return e2 === x || x.contains(e2); }
    const e = document.elementFromPoint(cx, cy); return e === x || x.contains(e) || (e && e.closest && e.closest('label') && e.closest('label').contains(x)); }); }
  const SBK = 'sb-cprxonxsgbtfdvszyais-auth-token', SBU = 'https://cprxonxsgbtfdvszyais.supabase.co', SBP = 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ';
  function quickLogin(role) { if (state.me) return; closeSheet(); const o = document.createElement('div'); o.className = 'accS accQ'; o.setAttribute('data-bn-overlay', '');
    o.innerHTML = `<form class="bx" role="dialog" aria-label="Accedi" novalidate><b>Accedi</b><p>Entra con email e password del tuo account.</p>
      <input type="email" name="em" autocomplete="username" placeholder="Email" required style="width:100%;margin:6px 0;padding:12px;border-radius:12px;border:1px solid #cbd5e1;font-size:16px">
      <input type="password" name="pw" autocomplete="current-password" placeholder="Password" required style="width:100%;margin:6px 0;padding:12px;border-radius:12px;border:1px solid #cbd5e1;font-size:16px">
      <p class="accQe" role="alert" style="color:#b91c1c;min-height:1em;margin:4px 0"></p>
      <button type="submit" class="btn">Entra</button>
      ${window.RECUPERA ? '<button type="button" class="btn ghost" data-a="lost">Password dimenticata?</button>' : ''}
      <button type="button" class="btn ghost" data-a="more">${window.RECUPERA ? 'Prima volta o nuovo account' : 'Prima volta, password dimenticata o nuovo account'}</button>
      <button type="button" class="btn ghost" data-a="x">Chiudi</button></form>`;
    const fm = o.querySelector('form'), er = o.querySelector('.accQe'), bt = o.querySelector('[type="submit"]');
    o.onclick = e => { if (e.target === o) return closeSheet(); const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'x') closeSheet(); else if (a.dataset.a === 'lost') { const em = fm.em.value.trim(); closeSheet(); window.RECUPERA.ask(em); } else { const u = new URL(location.href); if (role) u.searchParams.set('ruolo', role); u.hash = '#messaggi'; location.replace(u.toString()); setTimeout(() => location.reload(), 300); } };
    fm.onsubmit = async e => { e.preventDefault(); const email = fm.em.value.trim(), password = fm.pw.value; if (!email || !password) { er.textContent = 'Scrivi email e password.'; return; }
      bt.disabled = true; bt.textContent = 'Entro…'; er.textContent = '';
      try { const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 15000);
        const r = await fetch(SBU + '/auth/v1/token?grant_type=password', { method: 'POST', signal: ac.signal, headers: { apikey: SBP, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
        clearTimeout(tm); const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.access_token) { const m = String(d.error_description || d.msg || d.message || d.error || ''); throw new Error(/invalid/i.test(m) ? 'Email o password non corretti.' : /confirm/i.test(m) ? 'Devi prima confermare l\'email (guarda la posta).' : (m || 'Accesso non riuscito.')); }
        if (!d.expires_at) d.expires_at = Math.floor(Date.now() / 1000) + (d.expires_in || 3600);
        localStorage.setItem(SBK, JSON.stringify(d)); try { localStorage.setItem('dcSignedIn', '1'); } catch (x) {}
        bt.textContent = 'Fatto, apro l\'app…'; const u = new URL(location.href); u.searchParams.delete('ruolo'); u.searchParams.delete('coach'); u.hash = '#oggi'; location.replace(u.toString()); setTimeout(() => location.reload(), 200);
      } catch (x) { bt.disabled = false; bt.textContent = 'Entra'; er.textContent = x.name === 'AbortError' ? 'La rete non risponde. Riprova tra poco.' : (x.message || 'Accesso non riuscito.'); } };
    document.body.appendChild(o); setTimeout(() => { try { fm.em.focus(); } catch (e) {} }, 50); }
  function closeSheet() { document.querySelectorAll('.accS').forEach(x => x.remove()); document.querySelectorAll('.mtAv,.accM').forEach(b => b.setAttribute('aria-expanded','false')); }
  function toggleSheet() { if (document.querySelector('.accS .bx')) { closeSheet(); return false; } sheet(); document.querySelectorAll('.mtAv,.accM').forEach(b => b.setAttribute('aria-expanded','true')); return true; }
  function sheet() {
    closeSheet();
    const { me, prof } = state; const o = document.createElement('div'); o.className = 'accS';
    /* r204: dentro «Vedi come il cliente» la finestra account porta sempre fuori dalla vista, al profilo del professionista.
       Prima mostrava «Non sei collegato» con Accedi che ricaricava solo il riquadro: si restava bloccati nella vista cliente. */
    if (inVA()) { const nm = (window.VIEWAS && window.VIEWAS.name) || (prof && prof.name) || '';
      o.innerHTML = `<div class="bx" role="dialog" aria-label="Vista del cliente"><b>Vista del cliente${nm ? ' · ' + esc(nm) : ''}</b><p>Stai vedendo l'app come la vede il cliente, in sola lettura.</p>
      <button type="button" class="btn" data-a="vaback">Torna al tuo profilo</button><button type="button" class="btn ghost" data-a="x">Chiudi</button></div>`;
      o.onclick = e => { if (e.target === o) return closeSheet(); const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'vaback') vaBack(); else closeSheet(); };
      document.body.appendChild(o); return; }
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Account">${me && prof ? `<div class="row"><span class="av">${esc(ini(prof.name))}</span><div><b>${esc(prof.name || 'Senza nome')}</b><p>${roleTxt(prof.role)} · ${esc(me.email || '')}</p></div></div>
      <p>Resti collegato su questo dispositivo finché non esci.</p>
      ${window.DCNEWS && DCNEWS.openHistory ? '<button type="button" class="btn ghost" data-a="news">📣 Novità e aggiornamenti</button>' : ''}
      <button type="button" class="btn danger" data-a="out">Esci e cambia account</button>` : `<b>${known ? 'Non sei collegato' : 'Controllo l\'accesso…'}</b><p>${known ? '' : 'Se resta così, tocca Accedi: la pagina si ricarica. '}Entra con il tuo account. Il ruolo (cliente o professionista) dipende dall'account.</p>
      <button type="button" class="btn" data-a="in">Accedi</button><button type="button" class="btn ghost" data-a="upc">Registrati come cliente</button><button type="button" class="btn ghost" data-a="upp">Registrati come professionista</button>`}
      <button type="button" class="btn ghost" data-a="x">Chiudi</button></div>`;
    o.onclick = e => { if (e.target === o) return closeSheet(); const a = e.target.closest('[data-a]'); if (!a) return; ({ out, news: () => { closeSheet(); if (window.DCNEWS && DCNEWS.openHistory) DCNEWS.openHistory(); }, in: () => login(''), upc: () => login('cliente'), upp: () => login('pro'), x: closeSheet })[a.dataset.a](); };
    o.onkeydown = e => { if (e.key === 'Escape') closeSheet(); };
    document.body.appendChild(o);
  }
  function paint() {
    const { me, prof } = state;
    const side = document.getElementById('side');
    if (side) {
      side.querySelectorAll('.who,.acc').forEach(x => x.remove());
      const d = document.createElement('div'); d.className = 'acc';
      d.innerHTML = me && prof ? `<span class="av">${esc(ini(prof.name))}</span><span class="t"><b>${esc(prof.name || 'Senza nome')}</b><small>${roleTxt(prof.role)}</small></span><button type="button" data-a="out" title="Esci e cambia account">Esci</button>`
        : `<span class="t"><b>Non collegato</b><small>Vista dimostrativa</small></span><a class="lk" href="#messaggi" data-a="in">Accedi</a>`;
      d.onclick = e => { const a = e.target.closest('[data-a]'); if (a && a.dataset.a === 'out') out(); };
      side.appendChild(d);
    }
    let m = document.querySelector('.accM');
    if (!m) { m = document.createElement('button'); m.type = 'button'; m.className = 'accM'; m.setAttribute('aria-expanded','false'); m.onclick = toggleSheet; document.body.appendChild(m); }
    m.classList.toggle('out', !(me && prof));
    m.textContent = me && prof ? ini(prof.name) : '?';
    m.setAttribute('aria-label', me && prof ? 'Account di ' + (prof.name || '') : 'Accedi');
  }
  window.ACCOUNT = { toggle: toggleSheet, open: sheet, close: closeSheet, out, quick: quickLogin };
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  addEventListener('dc-auth', () => { known = true; const dc = window.DC || {}; state = { me: dc.me, prof: dc.prof }; paint(); });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', paint); else paint();
})();
