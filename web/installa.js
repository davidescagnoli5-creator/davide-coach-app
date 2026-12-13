/* Riquadro "Installa l'app": dopo l'accesso, a chi usa Meridian dal browser del telefono o del PC.
   Android/Chrome/Edge: installazione con un tocco (beforeinstallprompt).
   iPhone/iPad (Safari): i due passaggi Condividi -> Aggiungi alla schermata Home.
   Non compare nell'app Android nativa, nell'app già installata, né se chiuso (torna dopo 7 giorni). */
(() => {
  const KEY = 'instOff';
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const native = () => !!(window.__NATIVE_APP || window.ReactNativeWebView);
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const iosSafari = ios && !/CriOS|FxiOS|EdgiOS|GSA\//i.test(ua);
  const mobile = ios || /Android|Mobi/i.test(ua);
  let evt = null, shown = false;
  const off = () => { try { const t = +localStorage.getItem(KEY) || 0; return Date.now() - t < 7 * 864e5; } catch (e) { return false; } };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; if (shown) draw(); else tryShow(); });
  window.addEventListener('appinstalled', () => { close(); try { localStorage.setItem(KEY, String(Date.now() + 3650 * 864e5)); } catch (e) {} });

  const st = document.createElement('style');
  st.textContent = `#instBox{position:fixed;left:12px;right:12px;bottom:calc(76px + var(--sab,0px));z-index:90;max-width:460px;margin:0 auto;background:var(--bg,#fff);color:inherit;border:1.5px solid var(--blu,#1572e8);border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:14px 14px 12px;font-size:14.5px}
@media(min-width:900px){#instBox{left:auto;right:20px;bottom:20px;width:380px}}
#instBox h3{margin:0 0 4px;font-size:16px;display:flex;gap:8px;align-items:center}#instBox h3 img{width:28px;height:28px;border-radius:7px}
#instBox ol{margin:8px 0 4px;padding-left:20px}#instBox li{margin:4px 0}#instBox svg{vertical-align:-4px}
#instBox .ib{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap}`;
  document.head.appendChild(st);

  const SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1572e8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  const PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1572e8" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  function body() {
    if (evt) return `<p style="margin:0">Mettila sulla schermata Home: si apre come un'app, a schermo intero, e ricevi le notifiche.</p>
      <div class="ib"><button class="btn ghost" type="button" data-inst="no">Non ora</button><button class="btn" type="button" data-inst="go">Installa</button></div>`;
    if (iosSafari) return `<ol><li>Tocca ${SHARE} <b>Condividi</b> nella barra di Safari</li><li>Scorri e scegli ${PLUS} <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b></li></ol>
      <p class="note" style="margin:4px 0 0">Poi apri Meridian dall'icona sulla Home: le notifiche funzionano solo da lì.</p>
      <div class="ib"><button class="btn ghost" type="button" data-inst="no">Non ora</button><button class="btn" type="button" data-inst="ok">Fatto</button></div>`;
    if (ios) return `<p style="margin:0">Su iPhone l'app si installa da <b>Safari</b>: apri questo stesso indirizzo in Safari, tocca ${SHARE} Condividi e poi <b>Aggiungi alla schermata Home</b>.</p>
      <div class="ib"><button class="btn ghost" type="button" data-inst="no">Non ora</button></div>`;
    return `<p style="margin:0">Apri il menu del browser (${mobile ? '⋮ in alto a destra' : 'icona ⊕ o ⋮ nella barra degli indirizzi'}) e scegli <b>Installa app</b> oppure <b>Aggiungi a schermata Home</b>.</p>
      <div class="ib"><button class="btn ghost" type="button" data-inst="no">Non ora</button><button class="btn" type="button" data-inst="ok">Fatto</button></div>`;
  }
  function draw() {
    let b = document.getElementById('instBox');
    if (!b) { b = document.createElement('div'); b.id = 'instBox'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', "Installa l'app"); document.body.appendChild(b); }
    b.innerHTML = `<h3><img src="/icon-192.png" alt="">Installa Meridian sul ${mobile ? 'telefono' : 'computer'}</h3>${body()}`;
    shown = true;
  }
  function close() { const b = document.getElementById('instBox'); if (b) b.remove(); shown = false; }
  function tryShow() {
    if (shown || standalone() || native() || off()) return;
    const D = window.DC || {}; if (!D.prof || !D.me) return; // solo dopo l'accesso
    if (!mobile && !evt) return; // sul PC solo se il browser permette l'installazione diretta
    draw();
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-inst]'); if (!t) return;
    const a = t.dataset.inst;
    if (a === 'go' && evt) { const p = evt; evt = null; try { p.prompt(); const r = await p.userChoice; if (r && r.outcome === 'accepted') { close(); return; } } catch (x) {} draw(); return; }
    try { localStorage.setItem(KEY, String(Date.now())); } catch (x) {}
    close();
  });
  let n = 0; const iv = setInterval(() => { tryShow(); if (shown || ++n > 90) clearInterval(iv); }, 2000); // fino a 3 minuti dopo l'apertura
  window.INSTALLA = { show: () => { try { localStorage.removeItem(KEY); } catch (e) {} draw(); } };
})();
