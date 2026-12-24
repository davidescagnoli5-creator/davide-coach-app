/* "Scarica l'app Meridian": finestra a ogni entrata per chi non ha l'app, più un punto fisso nel menu.
   - Android: scarica l'app Meridian (APK pubblico della release "android") oppure installazione web con un tocco (beforeinstallprompt).
   - iPhone/iPad: i passaggi Condividi -> Aggiungi alla schermata Home (Safari; da iOS 16.4 anche Chrome).
   - Computer: QR da inquadrare col telefono + installazione sul computer se il browser la offre.
   Chi ha l'app: dentro l'app (nativa o aperta dalla Home) non compare mai e l'account viene segnato (profiles.prefs.appInst),
   così non compare più nemmeno quando la stessa persona apre Meridian dal browser.
   "Non ora" vale fino alla prossima apertura dell'app (al massimo 30 minuti). INSTALLA.show() la apre a mano. */
(() => {
  const SKIP = 'instSkip', LOC = 'instDone';
  const APK0 = 'https://github.com/davidescagnoli5-creator/davide-coach-app/releases/download/android/DavideCoach.apk';
  let apk = APK0;
  const standalone = () => !!((window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches)) || navigator.standalone === true);
  const native = () => !!(window.__NATIVE_APP || window.ReactNativeWebView);
  const inApp = () => standalone() || native();
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = !ios && /Android/i.test(ua);
  const mobile = ios || android || /Mobi/i.test(ua);
  const iosSafari = ios && !/CriOS|FxiOS|EdgiOS|GSA\/|Instagram|FBAN|FBAV/i.test(ua);
  const iosChrome = ios && /CriOS/i.test(ua);
  const social = /Instagram|FBAN|FBAV|Line\/|TikTok|WhatsApp/i.test(ua); // browser interno di un'app: non installa nulla
  let evt = null, shown = false, autoDone = false;
  const D = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  const skipped = () => { const t = +ss.get(SKIP) || 0; return Date.now() - t < 30 * 6e4; }; // "Non ora": fino alla prossima apertura (al massimo 30 minuti)
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  try { localStorage.removeItem('instOff'); } catch (e) {} // vecchio "chiudi per 7 giorni": non vale più

  fetch('/app-version.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => { if (v && /^https:\/\//.test(v.apk || '')) apk = v.apk; }).catch(() => {});

  // ---- chi ha già l'app ----
  const kindHere = () => native() ? 'android' : ios ? 'ios' : android ? 'android_web' : 'desktop';
  const inst = () => { const p = (D().prof && D().prof.prefs) || {}; return p.appInst || {}; };
  const hasPhoneApp = () => { const a = inst(); return !!(a.android || a.ios || a.android_web) || ls.get(LOC) === 'phone'; };
  let marking = false;
  function markInstalled(kind) {
    const d = D(); if (!(d.sb && d.me && d.prof) || marking) return;
    const cur = inst(); if (cur[kind]) return;
    marking = true;
    const prefs = Object.assign({}, d.prof.prefs || {}); prefs.appInst = Object.assign({}, prefs.appInst || {}, { [kind]: new Date().toISOString() });
    d.prof.prefs = prefs;
    d.sb.from('profiles').update({ prefs }).eq('id', d.me.id).then(() => { marking = false; }, () => { marking = false; });
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; paintMenu(); if (shown) draw(); else tryAuto(); });
  window.addEventListener('appinstalled', () => { ls.set(LOC, mobile ? 'phone' : 'pc'); markInstalled(mobile ? (android ? 'android_web' : 'ios') : 'desktop'); close(); paintMenu(); });

  // ---- stile ----
  const st = document.createElement('style');
  st.textContent = `.instO{position:fixed;inset:0;z-index:95;background:rgba(11,13,18,.5);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:700px){.instO{align-items:center}}
.instO .bx{background:var(--bg,#fff);color:var(--ink,#0b0d12);width:100%;max-width:440px;max-height:92%;overflow-y:auto;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + var(--sab,0px));box-shadow:0 -10px 40px rgba(0,0,0,.25);font-size:15px;line-height:1.45}
@media(min-width:700px){.instO .bx{border-radius:20px;max-width:480px}}
html.sab .instO .bx{padding-bottom:18px}
.instO h3{margin:0 0 6px;font-size:19px;display:flex;gap:10px;align-items:center}.instO h3 img{width:40px;height:40px;border-radius:10px;flex:none}
.instO p{margin:6px 0}.instO .nt{color:var(--mut,#5b6575);font-size:13.5px}
.instO ol{margin:8px 0;padding-left:22px}.instO li{margin:6px 0}.instO svg{vertical-align:-4px}
.instO .ib{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.instO .ib .btn{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;font-size:15.5px}
.instO .btn.ghost{background:var(--ice,#e7f1fd);color:var(--ink,#0b0d12)}
.instO .or{display:flex;align-items:center;gap:10px;color:var(--mut,#5b6575);font-size:12.5px;margin:12px 0 2px}.instO .or:before,.instO .or:after{content:"";flex:1;border-top:1px solid var(--line,#dde3ec)}
.instO .qr{display:flex;gap:14px;align-items:center;margin:10px 0;padding:12px;border:1px solid var(--line,#dde3ec);border-radius:14px}
.instO .qr canvas,.instO .qr img{width:132px;height:132px;flex:none;background:#fff;border-radius:8px;image-rendering:pixelated}
.instO .lnk{word-break:break-all;font-weight:700;color:var(--blu,#1572e8)}
.instNav{display:flex;align-items:center;gap:10px;margin:2px 0 8px;padding:10px 12px;border-radius:12px;background:var(--blu,#1572e8);color:#fff!important;font-weight:700;text-decoration:none;cursor:pointer;font-size:14px}
.instNav svg{width:18px;height:18px;flex:none}.instNav:hover{filter:brightness(1.08)}
.accS .bx [data-instm]{display:flex;align-items:center;justify-content:center;gap:8px}`;
  document.head.appendChild(st);

  const SV = p => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const DL = SV('<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>');
  const PHONE = SV('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>');
  const SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1572e8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  const PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1572e8" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  const appUrl = () => location.origin + '/?inst=1';

  function body() {
    if (inApp()) return `<p>Stai già usando l'app Meridian su questo dispositivo.</p><div class="ib"><button class="btn" type="button" data-inst="x">Chiudi</button></div>`;
    const later = `<button class="btn ghost" type="button" data-inst="no">Non ora</button>`;
    if (android) return `<p>Con l'app hai notifiche ad app chiusa, collegamento a Salute/Health Connect (bilancia, sonno, passi) e Meridian sempre a un tocco.</p>
      <div class="ib"><a class="btn" href="${esc(apk)}" data-inst="apk" rel="noopener">${DL} Scarica l'app Meridian</a></div>
      <ol class="nt"><li>Apri il file <b>DavideCoach.apk</b> appena scaricato (dalla notifica o da <b>Download</b>).</li><li>Se il telefono lo chiede, tocca <b>Impostazioni</b> e attiva <b>Consenti da questa fonte</b>, poi torna indietro e tocca <b>Installa</b>. Se compare un avviso di Play Protect, scegli <b>Installa comunque</b>.</li><li>Apri <b>Meridian</b> dalle app ed entra con la stessa email e password di adesso.</li></ol>
      ${evt ? `<div class="or">oppure, senza scaricare file</div><div class="ib"><button class="btn ghost" type="button" data-inst="go">${PHONE} Aggiungi alla schermata Home</button></div>` : ''}
      ${social ? `<p class="nt">Sei nel browser interno di un'altra app: se il download non parte, apri questa pagina in <b>Chrome</b> (menu ⋮ → Apri nel browser).</p>` : ''}
      <div class="ib">${later}</div>`;
    if (ios) {
      if (social) return `<p>Sei nel browser interno di un'altra app, da qui non si installa. Tocca il menu (⋯) e scegli <b>Apri in Safari</b>, poi segui i passaggi che compaiono.</p><div class="ib">${later}</div>`;
      return `<p>Su iPhone Meridian si mette sulla schermata Home come un'app: si apre a schermo intero e ricevi le notifiche.</p>
      <ol><li>Tocca ${SHARE} <b>Condividi</b> ${iosChrome ? 'in alto a destra, accanto all\'indirizzo' : 'nella barra di Safari (in basso, o in alto su iPad)'}</li><li>Scorri e scegli ${PLUS} <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b></li><li>Apri <b>Meridian</b> dall'icona sulla Home ed entra con la stessa email e password</li></ol>
      ${iosSafari || iosChrome ? '' : `<p class="nt">Se non trovi "Aggiungi alla schermata Home", apri questo indirizzo in <b>Safari</b>.</p>`}
      <div class="ib"><button class="btn" type="button" data-inst="ok">Fatto</button>${later}</div>`;
    }
    return `<p>Meridian si usa soprattutto dal telefono: inquadra il codice con la fotocamera, apri il link e segui i passaggi.</p>
      <div class="qr"><span data-qr></span><div><p class="nt" style="margin:0 0 4px">Oppure apri dal telefono:</p><span class="lnk">${esc(location.host)}</span></div></div>
      <p class="nt">Android: scarichi l'app Meridian. iPhone: la aggiungi alla schermata Home da Safari.</p>
      ${evt ? `<div class="or">anche su questo computer</div><div class="ib"><button class="btn ghost" type="button" data-inst="go">${DL} Installa sul computer</button></div>` : ''}
      <div class="ib">${later}</div>`;
  }
  let qrP = null;
  const qrLib = () => qrP || (qrP = new Promise((res, rej) => { if (window.qrcode) return res(window.qrcode); const s = document.createElement('script'); s.src = '/vendor/qrcode.js?v=1.4.4'; s.onload = () => res(window.qrcode); s.onerror = rej; document.head.appendChild(s); }));
  function drawQr(box) {
    const el = box.querySelector('[data-qr]'); if (!el) return;
    qrLib().then(q => { const c = q(0, 'M'); c.addData(appUrl()); c.make(); el.innerHTML = c.createImgTag(4, 8); const im = el.querySelector('img'); if (im) im.alt = 'Codice QR per aprire Meridian sul telefono'; }).catch(() => { el.remove(); });
  }
  function draw() {
    let o = document.querySelector('.instO');
    if (!o) { o = document.createElement('div'); o.className = 'instO'; o.onclick = e => { if (e.target === o) skip(); }; document.body.appendChild(o); }
    const title = inApp() ? 'App Meridian' : android ? 'Scarica l\'app Meridian' : ios ? 'Metti Meridian sul tuo iPhone' : 'Scarica Meridian sul telefono';
    o.innerHTML = `<div class="bx" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-nosearch><h3><img src="/icon-192.png" alt="">${esc(title)}</h3>${body()}</div>`;
    drawQr(o);
    shown = true;
  }
  function close() { document.querySelectorAll('.instO').forEach(x => x.remove()); shown = false; }
  function skip() { ss.set(SKIP, String(Date.now())); close(); }

  // ---- finestra automatica a ogni entrata ----
  function tryAuto() {
    if (shown || autoDone) return;
    const d = D(); if (!d.me || !d.prof) return; // solo dopo l'accesso
    if (inApp()) { autoDone = true; ls.set(LOC, mobile || native() ? 'phone' : 'pc'); markInstalled(kindHere()); return; }
    if (skipped()) return;
    if (hasPhoneApp() && !/[?&]inst=1/.test(location.search)) { autoDone = true; return; } // ha già l'app sul telefono
    if (document.querySelector('.accS,.pvO,.plO,[role=alertdialog]')) return; // non sopra un'altra finestra: riprova tra poco
    autoDone = true; draw();
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-inst]'); if (!t) return;
    const a = t.dataset.inst;
    if (a === 'apk') { ss.set(SKIP, String(Date.now())); setTimeout(() => { const n = document.querySelector('.instO .nt'); if (n) n.style.color = 'var(--ink,#0b0d12)'; }, 50); return; } // il link scarica; la finestra resta con i passaggi
    if (a === 'go' && evt) { const p = evt; evt = null; try { p.prompt(); const r = await p.userChoice; if (r && r.outcome === 'accepted') { close(); return; } } catch (x) {} draw(); return; }
    // "Fatto" chiude e basta: l'account si segna solo quando Meridian viene davvero aperta dall'icona sulla Home
    if (a === 'x') { close(); return; }
    skip();
  });
  addEventListener('dc-auth', () => { setTimeout(tryAuto, 1200); paintMenu(); });
  let n = 0; const iv = setInterval(() => { tryAuto(); paintMenu(); if (autoDone || ++n > 90) clearInterval(iv); }, 2000);

  // ---- punto fisso nel menu: barra laterale (computer) e foglio account (telefono) ----
  const navLabel = () => mobile ? 'Scarica l\'app' : 'Scarica l\'app sul telefono';
  function paintMenu() {
    const show = !inApp() && !!D().me;
    const side = document.getElementById('side');
    if (side) {
      let a = side.querySelector(':scope > .instNav');
      if (!show) { if (a) a.remove(); }
      else {
        if (!a) { a = document.createElement('a'); a.href = '#'; a.className = 'instNav'; a.setAttribute('role', 'button'); a.onclick = e => { e.preventDefault(); draw(); }; const ref = side.querySelector(':scope > .nsSide') || side.querySelector(':scope > .brand'); ref ? ref.after(a) : side.prepend(a); } // in cima, sotto Cerca: sempre a vista senza scorrere
        const h = DL + '<span>' + navLabel() + '</span>'; if (a._h !== h) { a._h = h; a.innerHTML = h; } // il browser riscrive l'SVG: innerHTML non è mai uguale alla stringa di partenza
      }
    }
    document.querySelectorAll('.accS .bx').forEach(bx => {
      if (!show || bx.querySelector('[data-instm]')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.instm = 1; b.innerHTML = DL + ' ' + navLabel();
      b.onclick = () => { document.querySelectorAll('.accS').forEach(x => x.remove()); draw(); };
      const first = bx.querySelector('.btn'); first ? bx.insertBefore(b, first) : bx.appendChild(b);
    });
  }
  new MutationObserver(ms => {
    if (ms.some(m => [...m.addedNodes].some(x => x.nodeType === 1 && (x.classList.contains('accS') || x.classList.contains('acc'))))) return paintMenu();
    const side = document.getElementById('side'); if (side && D().me && !inApp() && !side.querySelector(':scope > .instNav')) paintMenu(); // la barra è stata ridisegnata
  })
    .observe(document.body, { childList: true, subtree: true });

  window.INSTALLA = { show: draw, close, apk: () => apk, installed: () => inApp(), hasPhoneApp };
})();
