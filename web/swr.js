/* Apertura istantanea: i dati dell'ultima visita restano sul telefono (IndexedDB) e si mostrano subito,
   mentre quelli nuovi arrivano in sottofondo. Registra anche il service worker che tiene in cache i file dell'app. */
(function () {
  const DB = 'dc-cache', ST = 'kv'; let dbp = null; const mem = {};
  const open = () => dbp || (dbp = new Promise(ok => {
    try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); }
  }));
  async function get(k) {
    if (k in mem) return mem[k];
    const db = await open(); if (!db) return null;
    return new Promise(ok => { try { const r = db.transaction(ST).objectStore(ST).get(k); r.onsuccess = () => ok(mem[k] = r.result == null ? null : r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
  }
  async function set(k, v) {
    mem[k] = v; const db = await open(); if (!db) return;
    try { db.transaction(ST, 'readwrite').objectStore(ST).put(v, k); } catch (e) { /* dati non clonabili o spazio finito: resta solo in memoria */ }
  }
  async function clear() { for (const k in mem) delete mem[k]; const db = await open(); if (db) try { db.transaction(ST, 'readwrite').objectStore(ST).clear(); } catch (e) {} }
  const same = (a, b) => { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } };
  // un elemento è "occupato" se l'utente ci sta scrivendo dentro: allora non lo ridisegniamo sotto le dita
  const busy = el => { const a = document.activeElement; return !!(el && a && el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  window.SWR = { get, set, clear, same, busy };
  /* three.js + GLTFLoader (700 KB) solo quando serve una vista 3D: prima bloccavano l'apertura dell'app per ~1 s su tablet */
  let p3 = null;
  const js = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('3D non scaricato')); document.head.appendChild(s); });
  window.load3D = () => window.THREE && window.THREE.GLTFLoader ? Promise.resolve(window.THREE) : (p3 || (p3 = js('/vendor/three.min.js?v=20261212r58').then(() => js('/vendor/GLTFLoader.js?v=20261212r58')).then(() => window.THREE, e => { p3 = null; throw e; })));
  addEventListener('dc-auth', () => { const D = window.DC; if (D && !D.me) clear(); });

  /* Indirizzi firmati delle foto (profilo, chat, progressi, video…): ogni sezione chiedeva al server un indirizzo nuovo
     a ogni apertura (oggi la stessa foto profilo 146 volte in 30 minuti) e il browser riscaricava l'immagine perché
     l'indirizzo cambiava. Qui li teniamo finché valgono (meno 10 minuti di margine), anche riaprendo l'app:
     meno richieste al server e immagini dalla cache del browser. Solo se chi chiama non passa opzioni (download, ridimensiona). */
  window.SIGCACHE = sb => {
    try {
      if (!sb || !sb.storage || sb.storage.__sig) return sb;
      const KEY = 'dcSig'; let S = {};
      try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; const n = Date.now(); for (const k in S) if (!(S[k] && S[k].e > n)) delete S[k]; } catch (e) { S = {}; }
      let tw = 0; const save = () => { clearTimeout(tw); tw = setTimeout(() => { try { const ks = Object.keys(S); if (ks.length > 600) ks.sort((a, b) => S[a].e - S[b].e).slice(0, ks.length - 600).forEach(k => delete S[k]); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 300); };
      const hit = k => { const v = S[k]; return v && v.e > Date.now() ? v.u : ''; };
      const keep = (k, u, sec) => { if (!u) return; S[k] = { u, e: Date.now() + Math.max(0, (+sec || 3600) - 600) * 1000 }; save(); };
      const inflight = {};
      const of = sb.storage.from.bind(sb.storage);
      sb.storage.from = bucket => {
        const api = of(bucket);
        const one = api.createSignedUrl && api.createSignedUrl.bind(api), many = api.createSignedUrls && api.createSignedUrls.bind(api);
        if (one) api.createSignedUrl = (path, sec, opt) => {
          if (opt) return one(path, sec, opt);
          const k = bucket + '/' + path, u = hit(k); if (u) return Promise.resolve({ data: { signedUrl: u }, error: null });
          if (inflight[k]) return inflight[k];
          const pr = one(path, sec).then(r => { if (r && r.data && r.data.signedUrl) keep(k, r.data.signedUrl, sec); return r; }).finally(() => { delete inflight[k]; });
          return (inflight[k] = pr);
        };
        if (many) api.createSignedUrls = (paths, sec, opt) => {
          if (opt || !Array.isArray(paths)) return many(paths, sec, opt);
          const need = [...new Set(paths.filter(p => p && !hit(bucket + '/' + p)))];
          const done = () => ({ data: paths.map(p => { const u = hit(bucket + '/' + p); return { path: p, signedUrl: u || null, error: u ? null : 'not found' }; }), error: null });
          if (!need.length) return Promise.resolve(done());
          return many(need, sec).then(r => {
            if (!r || r.error || !Array.isArray(r.data)) return r; // errore: risposta originale, come prima
            r.data.forEach(x => { if (x && x.path && x.signedUrl) keep(bucket + '/' + x.path, x.signedUrl, sec); });
            const byP = {}; r.data.forEach(x => { if (x && x.path) byP[x.path] = x; });
            return { data: paths.map(p => byP[p] || (hit(bucket + '/' + p) ? { path: p, signedUrl: hit(bucket + '/' + p), error: null } : { path: p, signedUrl: null, error: 'not found' })), error: null };
          });
        };
        return api;
      };
      sb.storage.__sig = true;
      addEventListener('dc-auth', () => { const D = window.DC; if (D && !D.me) { S = {}; try { localStorage.removeItem(KEY); } catch (e) {} } });
    } catch (e) {}
    return sb;
  };

  /* ---- service worker: file dell'app dalla rete (network-first in sw.js), cache solo offline ---- */
  const SWOK = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost');
  let pending = false;
  const typing = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && String(a.value || '').length); };
  const apply = build => { // una sola ricarica per build pubblicata, mai in loop
    try {
      if (build && sessionStorage.getItem('dcSwBuild') === build) return;
      const last = +sessionStorage.getItem('dcSwReloadAt') || 0; if (Date.now() - last < 8000) return;
      if (build) sessionStorage.setItem('dcSwBuild', build);
      sessionStorage.setItem('dcSwReloadAt', String(Date.now()));
    } catch (e) {}
    try { window.NLINK && NLINK.keep && NLINK.keep(); } catch (e) {} // il link aperto un attimo fa si riapre dopo la ricarica
    /* versione vecchia rimasta sul dispositivo (Davide 16/12, tablet ancora con la build di ieri): via le copie in cache,
       così la pagina ricaricata arriva sicuramente dalla rete */
    if (build && build.startsWith('x:') && window.caches) { caches.keys().then(K => Promise.all(K.map(k => caches.delete(k)))).catch(() => {}).then(() => location.reload()); return; }
    location.reload();
  };
  /* Versione nuova: mai ricaricare sotto le dita mentre si usa l'app (oggi 8 pubblicazioni = 8 ricariche da 1-3 s).
     Si ricarica quando l'app va in sottofondo (invisibile, al ritorno è già aggiornata), oppure dopo 2 minuti senza
     tocchi né scrittura, oppure entro 1 secondo dall'apertura se non è ancora stata toccata. */
  let lastAct = Date.now(); const bootAt = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(t => addEventListener(t, () => { lastAct = Date.now(); }, { capture: true, passive: true }));
  const tryApply = () => {
    if (!pending) return;
    const b = pending;
    const idle = Date.now() - lastAct > 120000, fresh = Date.now() - bootAt < (String(b).startsWith('x:') ? 10000 : 1500) && lastAct === bootAt;
    if ((document.visibilityState === 'hidden' || idle || fresh) && !typing()) { pending = false; apply(b === true ? null : b); }
  };
  /* controllo di riserva, indipendente dal service worker: la pagina conosce la sua versione (data-build, scritta in fase di build)
     e la confronta con quella pubblicata (app-build.json, mai in cache). Se il service worker non si è aggiornato
     (app Android in WebView, tablet lasciato aperto) la ricarica avviene comunque, una volta per versione, con le stesse regole: mai sotto le dita. */
  const myB = document.documentElement.getAttribute('data-build') || '';
  let lastChk = 0;
  const chk = () => {
    if (!myB || myB === 'dev' || (window.VIEWAS && window.VIEWAS.frame) || Date.now() - lastChk < 60000) return; lastChk = Date.now();
    fetch('/app-build.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => {
      if (!v || !v.b || v.b === myB) return;
      if (!pending) pending = 'x:' + v.b;
      tryApply();
    }).catch(() => {});
  };
  document.addEventListener('visibilitychange', tryApply);
  setInterval(tryApply, 30000);
  addEventListener('load', () => setTimeout(chk, 1200));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') chk(); });
  setInterval(chk, 10 * 60 * 1000);
  if (!SWOK) return;
  navigator.serviceWorker.addEventListener('message', e => {
    if (!e.data || e.data.t !== 'sw-updated') return;
    pending = e.data.build || true; tryApply();
  });
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(reg => {
      reg.update().catch(() => {});
      setInterval(() => reg.update().catch(() => {}), 5 * 60 * 1000);
      // app ripresa dallo sfondo (telefono): sul telefono i timer sono fermi, quindi controlliamo subito se c'è una versione nuova
      let lastUp = Date.now();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastUp > 60000) { lastUp = Date.now(); reg.update().catch(() => {}); } });
    }).catch(() => {});
  });
})();
