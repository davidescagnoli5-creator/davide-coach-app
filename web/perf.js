/* perf.js — caricamenti istantanei (Davide, 2026-12-11) — r28: unione AK (cache SWR/DCACHE, DPERF) + AJ (PERF mark/report, warm dc-auth)
   Cache dati stale-while-revalidate: la schermata si mostra subito dai dati in cache,
   i dati freschi arrivano in background senza bloccare l'interfaccia.
   - memoria (sessione) + localStorage per gli snapshot leggeri (con tetto dimensione)
   - invalidazione esplicita dopo le scritture dell'utente (DCACHE.invalidate('prefisso'))
   - prefetch in idle delle sezioni probabili
   - misura click -> prima visualizzazione / dati completi (log locale, nessuna telemetria)
   - immagini: loading=lazy + decoding=async applicati a quelle senza attributo */
(function () {
  'use strict';
  var MEM = new Map();
  var LS_PREFIX = 'dc-cache-';
  var LS_MAX = 700000; // ~700 KB per snapshot: oltre, solo memoria
  var inflight = new Map();

  function now() { return Date.now(); }
  var NOW = function () { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); };
  function lsGet(key) {
    try {
      var raw = localStorage.getItem(LS_PREFIX + key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o.t !== 'number' || !('v' in o)) return null;
      return o;
    } catch (e) { return null; }
  }
  function lsSet(key, v) {
    try {
      var raw = JSON.stringify({ t: now(), v: v });
      if (raw.length > LS_MAX) return false;
      localStorage.setItem(LS_PREFIX + key, raw);
      return true;
    } catch (e) { return false; }
  }
  function lsDel(key) { try { localStorage.removeItem(LS_PREFIX + key); } catch (e) {} }

  /* get(key, ttlMs, fetcher, opts) -> Promise<valore>
     - cache fresca (< ttl): restituisce subito, nessuna rete
     - cache stantia: restituisce subito il valore in cache e aggiorna in background;
       opts.onFresh(nuovoValore) viene chiamato quando i dati freschi arrivano
     - nessuna cache: attende la rete (prima visita) */
  function get(key, ttlMs, fetcher, opts) {
    opts = opts || {};
    var hit = MEM.get(key);
    if (!hit) {
      var ls = lsGet(key);
      if (ls) { hit = ls; MEM.set(key, ls); }
    }
    var fresh = hit && (now() - hit.t) < (ttlMs || 60000);
    var revalidate = function () {
      if (inflight.has(key)) return inflight.get(key);
      var p = Promise.resolve().then(fetcher).then(function (v) {
        var rec = { t: now(), v: v };
        MEM.set(key, rec);
        if (opts.persist !== false) lsSet(key, v);
        inflight.delete(key);
        if (opts.onFresh) { try { opts.onFresh(v); } catch (e) {} }
        return v;
      }, function (e) { inflight.delete(key); throw e; });
      inflight.set(key, p);
      return p;
    };
    if (hit) {
      if (!fresh && opts.revalidate !== false) revalidate().catch(function () {});
      return Promise.resolve(hit.v);
    }
    return revalidate();
  }

  /* AW: purga le cache di altri utenti (chiavi senza l'uid corrente) al cambio account */
  function purgeForeign(uid) {
    if (!uid) return 0; var n = 0;
    MEM.forEach(function (_, k) { if (k.indexOf(uid) === -1) { MEM.delete(k); n++; } });
    try { var rm = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(LS_PREFIX) === 0 && k.indexOf(uid) === -1) rm.push(k); } rm.forEach(function (k) { localStorage.removeItem(k); n++; }); } catch (e) {}
    return n;
  }
  function set(key, v, persist) {
    MEM.set(key, { t: now(), v: v });
    if (persist !== false) lsSet(key, v);
  }
  function peek(key) {
    var hit = MEM.get(key);
    if (!hit) { var ls = lsGet(key); if (ls) { hit = ls; MEM.set(key, ls); } }
    return hit ? hit.v : null;
  }
  function age(key) {
    var hit = MEM.get(key) || lsGet(key);
    return hit ? now() - hit.t : Infinity;
  }
  /* invalidate('coach') rimuove tutte le chiavi che iniziano col prefisso */
  function invalidate(prefix) {
    var n = 0;
    MEM.forEach(function (_, k) { if (!prefix || k.indexOf(prefix) === 0) { MEM.delete(k); n++; } });
    try {
      var rm = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(LS_PREFIX) === 0 && (!prefix || k.indexOf(LS_PREFIX + prefix) === 0)) rm.push(k);
      }
      rm.forEach(function (k) { localStorage.removeItem(k); n++; });
    } catch (e) {}
    return n;
  }

  /* ---- misura navigazione: click -> prima visualizzazione / dati completi ---- */
  var PERF_KEY = 'dc-perf-log';
  var navMark = null;
  function perfLog(entry) {
    try {
      var log = JSON.parse(localStorage.getItem(PERF_KEY) || '[]');
      log.push(entry);
      if (log.length > 120) log = log.slice(-120);
      localStorage.setItem(PERF_KEY, JSON.stringify(log));
    } catch (e) {}
  }
  var paintLog = [];
  function navStart(section) {
    navMark = { section: section, t0: NOW(), painted: false };
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (navMark && navMark.section === section && !navMark.painted) {
          navMark.painted = true;
          navMark.paintMs = Math.round(NOW() - navMark.t0);
          paintLog.push({ route: section, ms: navMark.paintMs, at: new Date().toISOString() });
          if (paintLog.length > 100) paintLog.shift();
          try { console.debug('[PERF]', section, navMark.paintMs + 'ms'); } catch (e) {}
        }
      });
    });
  }
  /* PERF (compat AJ): mark/report per rotta sul primo paint */
  function perfMark(hash) { navStart(hash || (location.hash.slice(1).split('&')[0] || 'oggi')); }
  function perfReportRoutes() {
    var by = {};
    paintLog.forEach(function (x) { (by[x.route] = by[x.route] || []).push(x.ms); });
    return Object.keys(by).map(function (r) {
      var v = by[r].slice().sort(function (a, b) { return a - b; });
      return { route: r, n: v.length, min: v[0], med: v[Math.floor(v.length / 2)], max: v[v.length - 1] };
    });
  }
  function navData(section) {
    if (!navMark || navMark.section !== section) return;
    var ms = Math.round(NOW() - navMark.t0);
    perfLog({ s: section, paint: navMark.paintMs != null ? navMark.paintMs : ms, data: ms, at: new Date().toISOString() });
    navMark = null;
  }
  function perfReport() {
    try {
      var log = JSON.parse(localStorage.getItem(PERF_KEY) || '[]');
      var by = {};
      log.forEach(function (e) { (by[e.s] = by[e.s] || []).push(e); });
      return Object.keys(by).map(function (s) {
        var a = by[s];
        var med = function (f) { var v = a.map(f).sort(function (x, y) { return x - y; }); return v[Math.floor(v.length / 2)]; };
        return { sezione: s, campioni: a.length, primaVisualizzazioneMs: med(function (e) { return e.paint; }), datiCompletiMs: med(function (e) { return e.data; }) };
      });
    } catch (e) { return []; }
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[data-k],a[href^="#"]');
    if (!a) return;
    var k = a.getAttribute('data-k') || (a.getAttribute('href') || '').slice(1);
    if (k) navStart(k);
  }, true);
  window.addEventListener('hashchange', function () { navStart(location.hash.slice(1) || 'oggi'); });

  /* ---- prefetch in idle: sezioni probabili dopo l'atterraggio ---- */
  var prefetchQueue = [];
  function prefetch(fn) { if (typeof fn === 'function') prefetchQueue.push(fn); }
  function runPrefetch() {
    var idle = window.requestIdleCallback || function (cb) { return setTimeout(cb, 800); };
    idle(function () {
      var fn = prefetchQueue.shift();
      if (!fn) return;
      try { Promise.resolve(fn()).catch(function () {}).then(runPrefetch); } catch (e) { runPrefetch(); }
    }, { timeout: 4000 });
  }
  window.addEventListener('load', function () { setTimeout(runPrefetch, 1200); });
  window.addEventListener('dc-auth', function () { var D = window.DC; if (D && D.me) runPrefetch(); });

  /* ---- immagini: lazy + decoding asincrono dove mancano ---- */
  function lazyImg(root) {
    try {
      (root || document).querySelectorAll('img:not([loading])').forEach(function (im) {
        im.setAttribute('loading', 'lazy');
        if (!im.getAttribute('decoding')) im.setAttribute('decoding', 'async');
      });
    } catch (e) {}
  }
  if (typeof MutationObserver !== 'undefined') {
    var moT = null;
    new MutationObserver(function () { clearTimeout(moT); moT = setTimeout(function () { lazyImg(document); }, 250); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }
  document.addEventListener('DOMContentLoaded', function () { lazyImg(document); });

  /* indicatore discreto di aggiornamento in background */
  var indEl = null, indT = null;
  function refreshing(on) {
    try {
      if (!indEl) {
        indEl = document.createElement('div');
        indEl.textContent = 'Aggiorno…';
        indEl.style.cssText = 'position:fixed;right:10px;bottom:calc(64px + env(safe-area-inset-bottom,0px));z-index:9999;background:rgba(20,24,32,.85);color:#fff;font-size:12px;padding:5px 10px;border-radius:999px;opacity:0;transition:opacity .25s;pointer-events:none';
        document.body.appendChild(indEl);
      }
      clearTimeout(indT);
      indEl.style.opacity = on ? '1' : '0';
      if (on) indT = setTimeout(function () { indEl.style.opacity = '0'; }, 6000);
    } catch (e) {}
  }

  window.DCACHE = { get: get, set: set, peek: peek, age: age, invalidate: invalidate, prefetch: prefetch, refreshing: refreshing, purgeForeign: purgeForeign };
  window.DPERF = { navStart: navStart, navData: navData, report: perfReport };
  window.PERF = { log: paintLog, mark: perfMark, prefetch: prefetch, report: perfReportRoutes, last: function () { return paintLog[paintLog.length - 1] || null; } };
})();
