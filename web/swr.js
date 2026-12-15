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

  /* ---- service worker: file dell'app dalla rete (network-first in sw.js), cache solo offline ---- */
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && location.hostname !== 'localhost')) return;
  let pending = false;
  const typing = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && String(a.value || '').length); };
  const apply = build => { // una sola ricarica per build pubblicata, mai in loop
    try {
      if (build && sessionStorage.getItem('dcSwBuild') === build) return;
      const last = +sessionStorage.getItem('dcSwReloadAt') || 0; if (Date.now() - last < 8000) return;
      if (build) sessionStorage.setItem('dcSwBuild', build);
      sessionStorage.setItem('dcSwReloadAt', String(Date.now()));
    } catch (e) {}
    location.reload();
  };
  navigator.serviceWorker.addEventListener('message', e => {
    if (!e.data || e.data.t !== 'sw-updated') return;
    // nuova versione attiva: ricarica subito, salvo se l'utente sta scrivendo (allora alla prossima riapertura/focus)
    if (typing()) pending = e.data.build || true; else apply(e.data.build);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pending) { const b = pending; pending = false; apply(b === true ? null : b); } });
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
