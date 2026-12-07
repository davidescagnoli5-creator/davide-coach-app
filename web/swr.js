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
  addEventListener('dc-auth', () => { const D = window.DC; if (D && !D.me) clear(); });

  /* ---- service worker: file dell'app dalla cache, aggiornati in sottofondo ---- */
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && location.hostname !== 'localhost')) return;
  const t0 = Date.now(); let touched = false, pending = false;
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { touched = true; }, { once: true, capture: true }));
  const apply = () => { // mai più di una ricarica al minuto, per sicurezza
    const last = +localStorage.getItem('swReload') || 0; if (Date.now() - last < 60000) return;
    localStorage.setItem('swReload', String(Date.now())); location.reload();
  };
  navigator.serviceWorker.addEventListener('message', e => {
    if (!e.data || e.data.t !== 'sw-updated') return;
    // nuova versione appena pubblicata: se l'app è stata aperta ora e non è stata ancora toccata ricarica subito, altrimenti alla prossima riapertura
    if (!touched && Date.now() - t0 < 15000) apply(); else pending = true;
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pending) apply(); });
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); });
})();
