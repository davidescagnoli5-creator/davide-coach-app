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
        indEl.style.cssText = 'position:fixed;right:10px;bottom:calc(64px + var(--sab,0px));z-index:9999;background:rgba(20,24,32,.85);color:#fff;font-size:12px;padding:5px 10px;border-radius:999px;opacity:0;transition:opacity .25s;pointer-events:none';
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

/* r159pf — navigazione istantanea (Davide 2026-12-17): cache SWR globale sulle letture Supabase REST.
   Prima solo home/mini/chat usavano la cache: Piani/Allenamento/Clienti aspettavano la rete a ogni
   passaggio (col database gratuito lento: «Carico…» per decine di secondi, timeout Allenamento).
   Ora ogni GET rest/v1 riusa subito l'ultimo stato (memoria + localStorage, chiave legata all'utente),
   aggiorna in sottofondo, deduplica richieste identiche, invalida la tabella dopo una scrittura,
   e in timeout ripiega sullo stato precedente invece di bloccare la pagina. Messaggi/notifiche
   esclusi dalla risposta stantia (devono essere sempre freschi): solo dedupe. */
(function () {
  'use strict';
  if (!window.fetch || window.__DC_REST_CACHE) return;
  window.__DC_REST_CACHE = 1;
  var origFetch = window.fetch.bind(window);
  var MEM = new Map(), INFLIGHT = new Map();
  /* r162: max 4 GET REST in parallelo (live prima): il Nano gratuito si satura con decine di query
     simultanee di sezioni+prefetch+revalidate e tutto va in timeout, badge inclusi. */
  var gateN=0, gateQ=[];
  var gateBg=0;
  function gate(live,fn){return new Promise(function(ok,ko){var run=function(){gateN++;if(!live)gateBg++;Promise.resolve().then(fn).then(function(v){gateN--;if(!live)gateBg--;pump();ok(v);},function(e){gateN--;if(!live)gateBg--;pump();ko(e);});};run._live=live;if(gateN<6&&(live||gateBg<2))run();else if(live)gateQ.unshift(run);else gateQ.push(run);});}
  function pump(){for(var i=0;i<gateQ.length&&gateN<6;i++){var r=gateQ[i];if(r._live||gateBg<2){gateQ.splice(i,1);i--;r();}}}
  var LS = 'dc-rest-', REVAL_AFTER = 4000, LS_MAX_BODY = 500000; // r175: nessuno stato scade a vista: ultimo stato subito, rete in sottofondo
  function hash(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
  function hdr(init, req, name) {
    try {
      var h = (init && init.headers) || (req && req.headers);
      if (!h) return '';
      if (typeof h.get === 'function') return h.get(name) || '';
      if (Array.isArray(h)) { for (var i = 0; i < h.length; i++) if (String(h[i][0]).toLowerCase() === name.toLowerCase()) return h[i][1] || ''; return ''; }
      for (var k in h) if (String(k).toLowerCase() === name.toLowerCase()) return h[k] || ''; // Authorization / authorization
      return '';
    } catch (e) { return ''; }
  }
  function parse(input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var m = url.match(/^https:\/\/[^/]+\.supabase\.co\/rest\/v1\/([^/?]+)/);
    if (!m) return null;
    var table = decodeURIComponent(m[1]);
    if (table === 'rpc') return null;
    if ((table === 'messages' || table === 'notifications' || table === 'client_reminder_log') && /[?&]id=gt\.-1(&|$)/.test(url)) return null; // r325: pop-up dei messaggi del coach (coachpop.js, planmsg.js): sempre dal server, mai un «non letto» vecchio; r328: anche gli annunci personali (news.js)
    if (table === 'client_live') return null; // savelive.js: bozze del cliente, mai una copia vecchia
    if (table === 'activity_details') return null; // r307ga: dettaglio di una singola attività, arriva dal Garmin anche ore dopo: sempre letto fresco e mai in localStorage
    if (/^trip(s$|_)/.test(table)) return null; // r343vg: Viaggi ha la sua copia per l'uso senza rete; qui una versione vecchia farebbe sembrare il viaggio «modificato altrove»
    var auth = hdr(init, input, 'authorization') + '|' + hdr(init, input, 'apikey');
    var range = hdr(init, input, 'range') + '|' + hdr(init, input, 'prefer') + '|' + hdr(init, input, 'accept');
    var who=auth;try{var tok=(auth.split('|')[0]||'').replace(/^Bearer\s+/i,'');var pl=JSON.parse(atob(tok.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(pl&&pl.sub)who='uid:'+pl.sub;}catch(e){}
    return { url: url, method: method, table: table, key: hash(who) + ':' + method + ':' + url + ':' + range };
  }
  function lsGet(key) {
    try { var o = JSON.parse(localStorage.getItem(LS + hash(key)) || 'null'); return o && o.k === key ? o : null; } catch (e) { return null; }
  }
  function lsSet(key, rec) {
    if (rec.body.length > LS_MAX_BODY) return;
    try { localStorage.setItem(LS + hash(key), JSON.stringify(rec)); }
    catch (e) { // spazio finito: libera le voci rest più vecchie e riprova una volta
      try {
        var ks = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(LS) === 0) ks.push(k); }
        ks.slice(0, Math.ceil(ks.length / 2)).forEach(function (k) { localStorage.removeItem(k); });
        localStorage.setItem(LS + hash(key), JSON.stringify(rec));
      } catch (e2) {}
    }
  }
  function getRec(key) { var r = MEM.get(key); if (!r) { r = lsGet(key); if (r) MEM.set(key, r); } return r || null; }
  function toResponse(rec) { return new Response(rec.body, { status: rec.status, headers: rec.headers }); }
  function invalidateTable(table) {
    MEM.forEach(function (r, k) { if (r.table === table) MEM.delete(k); });
    try {
      var rm = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (!k || k.indexOf(LS) !== 0) continue;
        try { var o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && o.table === table) rm.push(k); } catch (e) {}
      }
      rm.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }
  function network(input, init, info, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null, opts = init || {};
    if (ctrl && !(init && init.signal) && !(input && input.signal)) {
      opts = Object.assign({}, init, { signal: ctrl.signal });
      if (timeoutMs > 0) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs);
    }
    var p = origFetch(input, opts).then(function (res) {
      if (timer) clearTimeout(timer);
      if ((res.status === 200 || res.status === 206) && info.method === 'GET') {
        return res.clone().text().then(function (body) {
          if (body.length < 2000000) {
            var rec = { k: info.key, table: info.table, t: Date.now(), status: res.status, body: body, url: info.url,
              reqHeaders: { apikey: hdr(init, input, 'apikey'), range: hdr(init, input, 'range'), prefer: hdr(init, input, 'prefer'), accept: hdr(init, input, 'accept') },
              headers: { 'content-type': res.headers.get('content-type') || 'application/json',
                         'content-range': res.headers.get('content-range') || '' } };
            var prev=MEM.get(info.key)||lsGet(info.key);
            if (savedTok() && !userReq(init, input)) return res; // senza utente con sessione attiva: mai in cache
            var isEmpty=function(b){return /^\s*(\[\s*\]|null)?\s*$/.test(b||'');};
            if (prev && isEmpty(body) && !isEmpty(prev.body) && !prev.empt) { prev.empt = 1; MEM.set(info.key, prev); lsSet(info.key, prev); return toResponse(prev); } // primo vuoto su lista piena: aspetto conferma
            MEM.set(info.key, rec); lsSet(info.key, rec);
            if(prev&&prev.body!==body){try{dispatchEvent(new CustomEvent('dc-rest-revalidated',{detail:{table:info.table,url:info.url}}));}catch(e){}}
          }
          return res;
        }, function () { return res; });
      }
      return res;
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
    return p;
  }
  function dedupe(key, fn) {
    if (INFLIGHT.has(key)) return INFLIGHT.get(key).then(function (r) { return r.clone(); });
    var p = fn(); INFLIGHT.set(key, p);
    var done = function () { INFLIGHT.delete(key); };
    p.then(done, done);
    return p.then(function (r) { return r.clone(); });
  }
  /* r211 (Davide 18/12, lista Clienti che sparisce): i log di Supabase mostrano richieste dell'app senza
     l'utente (ruolo vuoto) mentre la sessione si rinnova: rispondono 200 con [] per le regole di accesso e
     quel vuoto sostituiva liste vere (Clienti, Messaggi, Notifiche…) e finiva anche in cache. Ora:
     1) una richiesta REST/Storage senza token utente riceve il token della sessione salvata (rinnovato se scaduto);
     2) una risposta senza utente con sessione attiva non entra mai in cache;
     3) un rinfresco in sottofondo che restituisce vuoto non cancella una lista piena alla prima volta (serve conferma). */
  function jwtRole(a) { try { var t = String(a || '').replace(/^Bearer\s+/i, ''); if (t.split('.').length !== 3) return ''; var pl = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return pl.role || (pl.sub ? 'authenticated' : ''); } catch (e) { return ''; } }
  function jwtExp(t) { try { return JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp || 0; } catch (e) { return 0; } }
  function savedTok() {
    if (window.VIEWAS && window.VIEWAS.frame) return null; // vista come il cliente: ha la sua sessione
    try { for (var j = 0; j < localStorage.length; j++) { var sk = localStorage.key(j);
      if (sk && /^sb-.*-auth-token$/.test(sk)) { var ss = JSON.parse(localStorage.getItem(sk) || 'null'); var tk = ss && (ss.access_token || (ss.currentSession && ss.currentSession.access_token)); if (tk) return tk; } } } catch (e) {}
    return null;
  }
  function userReq(init, input) { var r = jwtRole(hdr(init, input, 'authorization')); return !!r && r !== 'anon'; }
  window.__dcUserReq = userReq;
  function withAuth(input, init, tok) {
    if (typeof Request !== 'undefined' && input instanceof Request && !init) { var h0 = new Headers(input.headers); h0.set('authorization', 'Bearer ' + tok); return [new Request(input, { headers: h0 }), undefined]; }
    var h = new Headers((init && init.headers) || (input && input.headers) || {}); h.set('authorization', 'Bearer ' + tok);
    return [input, Object.assign({}, init, { headers: h })];
  }
  function fixAuth(input, init) {
    try {
      var u = typeof input === 'string' ? input : (input && input.url) || '';
      if (!/\/(rest|storage)\/v1\//.test(u) || userReq(init, input)) return null;
      var tok = savedTok(); if (!tok) return null;
      var ex = jwtExp(tok); if (!ex || ex * 1000 > Date.now() + 15000) return Promise.resolve(withAuth(input, init, tok));
      // token scaduto: aspetto il rinnovo della sessione (max 6 s), poi uso quello nuovo
      var D = window.DC, gs = D && D.sb && D.sb.auth && D.sb.auth.getSession ? D.sb.auth.getSession().catch(function () {}) : Promise.resolve();
      return Promise.race([gs, new Promise(function (r) { setTimeout(r, 6000); })]).then(function (x) {
        var t2 = (x && x.data && x.data.session && x.data.session.access_token) || savedTok();
        return t2 && (!jwtExp(t2) || jwtExp(t2) * 1000 > Date.now()) ? withAuth(input, init, t2) : [input, init];
      });
    } catch (e) { return null; }
  }
  window.fetch = function (input, init) {
    var fx = fixAuth(input, init);
    if (fx) return fx.then(function (a) { return dcFetch(a[0], a[1]); });
    return dcFetch(input, init);
  };
  var dcFetch = function (input, init) {
    var info = null;
    try { info = parse(input, init); } catch (e) {}
    if (!info) return origFetch(input, init);
    if (info.method !== 'GET') {
      return origFetch(input, init).then(function (res) {
        if (res.ok) { invalidateTable(info.table);
          /* scrittura accettata dal server: segnato.js mostra la conferma e aggiorna «Segnato oggi» (24/12) */
          try { dispatchEvent(new CustomEvent('dc-rest-written', { detail: { table: info.table, method: info.method, url: info.url, body: init && init.body, res: res.clone() } })); } catch (e) {} }
        return res;
      });
    }
    var live = /message|notif|chat/i.test(info.table);
    var rec = getRec(info.key); // r175 anche messaggi/notifiche: ultimo stato subito, freschezza in sottofondo + evento dc-rest-revalidated
    var age = rec ? Date.now() - rec.t : Infinity;
    if (rec) {
      if (age > REVAL_AFTER) dedupe(info.key, function () { return gate(false, function () { return network(input, init, info, 20000); }); }).catch(function () {});
      return Promise.resolve(toResponse(rec));
    }
    /* r193: una lettura senza nulla in cache è quella che l'utente sta aspettando a schermo: passa davanti ai rinfreschi in sottofondo (prima restava in coda dietro di loro = blocchi bianchi) */
    var attempt = function (timeoutMs) { return dedupe(info.key, function () { return gate(true, function () { return network(input, init, info, timeoutMs); }); }); };
    // r161: prima visita lenta (database gratuito sotto carico): riprove con backoff e ultimo
    // tentativo SENZA il nostro abort, così un AbortError da timeout non arriva mai alla sezione
    // (Allenamento lo scambiava per schema mancante «step4») e i dati reali arrivano appena il DB risponde.
    /* r162: UNA sola prova (25 s): i retry tripli moltiplicavano il carico sul Nano e i badge
       restavano in coda minuti. In errore la sezione riprova da sé con backoff. */
    return attempt(25000);
  };
  /* prefetch: dopo l'accesso, in idle, aggiorna in sottofondo le letture già note (sezioni principali)
     così il primo passaggio di scheda trova già dati freschi in cache. Sequenziale, max 12. */
  var warmed = false;
  function warm() {
    if (warmed) return; warmed = true;
    var idle = window.requestIdleCallback || function (cb) { return setTimeout(cb, 1000); };
    idle(function () {
      var keys = [];
      try {
        for (var i = 0; i < localStorage.length && keys.length < 24; i++) {
          var k = localStorage.key(i); if (!k || k.indexOf(LS) !== 0) continue;
          var o = JSON.parse(localStorage.getItem(k) || 'null');
          if (o && o.url && Date.now() - o.t > REVAL_AFTER) keys.push(o);
        }
      } catch (e) {}
      var next = function () {
        var o = keys.shift(); if (!o) return;
        var rh = Object.assign({}, o.reqHeaders || {});
        try { for (var j = 0; j < localStorage.length; j++) { var sk = localStorage.key(j);
          if (sk && /^sb-.*-auth-token$/.test(sk)) { var sess = JSON.parse(localStorage.getItem(sk) || 'null');
            var tok = sess && (sess.access_token || (sess.currentSession && sess.currentSession.access_token));
            if (tok) rh.authorization = 'Bearer ' + tok; break; } } } catch (e) {}
        origFetch(o.url, { headers: rh }).then(function (res) {
          if (res.status !== 200 && res.status !== 206) return;
          return res.text().then(function (body) {
            var rec = { k: o.k, table: o.table, t: Date.now(), status: res.status, body: body, url: o.url, reqHeaders: o.reqHeaders,
              headers: { 'content-type': res.headers.get('content-type') || 'application/json', 'content-range': res.headers.get('content-range') || '' } };
            MEM.set(o.k, rec); lsSet(o.k, rec);
          });
        }).catch(function () {}).then(next);
      };
      next();
    }, { timeout: 5000 });
  }
  window.addEventListener('dc-auth', function () { setTimeout(warm, 1500); });
  window.addEventListener('load', function () { setTimeout(warm, 4000); });
})();

/* r182 — istantaneo ovunque, snapshot anti-falso-vuoto. Radice r181: rich() contava
   come contenuto anche tab+«Carico…» e liste vuote, quindi restore era bloccato e
   save sovrascriveva lo snapshot buono con lo stato di caricamento/vuoto; viste
   >520KB (Allenamento/Piani/Clienti) non venivano mai salvate. Ora: stati
   caricamento/vuoto mai salvati, restore li sostituisce e li respinge finche il
   modulo non disegna contenuto vero, snapshot potato per stare nel tetto. */
(function(){
  var uid=null,lastHash=(location.hash||'#oggi').slice(1);
  var key=function(k){return 'dc-snap:'+uid+':'+k;};
  var alias={questionari:'anamnesi',questionario:'anamnesi',esecuzioni:'allenamento',training:'allenamento',plans:'piani'};var norm=function(k){k=String(k||'').split('?')[0];return alias[k]||k};var view=function(k){return document.getElementById('v-'+norm(k));};
  var BAD=/Carico[^a-zàèéìòù]*…|Caricamento|Ancora nessuna|Nessuna richiesta|Nessun cliente ancora|Nessun piano trovato|Controllo i collegamenti|Entra con il tuo account|Accedi dalla sezione|Niente da gestire|Non hai ancora mandato|Nessun questionario|database sta rispondendo/i;
  var bad=function(el){if(!el)return true;var t=el.textContent||'';
    if(BAD.test(t)&&!el.querySelector('.caL .caI,.fbL .fbC,.ntList .ntRow,table tr td,.caClientHead,.tr-tabs,.tr-tiles,.tr-list,.pcR,.ch-list [data-p]'))return true; /* r305: la lista chat piena è vera anche se un cliente ha «nessun messaggio ancora» (prima Messaggi restava su «Apro le tue chat…» fino a 20 s) */ /* r200: Allenamento con schede vere non è "vuoto" anche se una lista dice "Ancora nessuna…" */
    return t.replace(/\s+/g,' ').trim().length<60;};
  var rich=function(el){return !!el&&el.innerHTML.length>400&&!bad(el)&&
    el.textContent.replace(/\s+/g,' ').trim().length>80;};
  /* r213: gli id dentro la copia salvata rubavano getElementById ai moduli (#caCl, #caDash, #cp-…):
     la sezione vera si disegnava DENTRO la copia non cliccabile e i tasti non rispondevano per 20 s. */
  function deId(r){if(!r||!r.querySelectorAll)return r;r.querySelectorAll('[id]').forEach(function(x){x.setAttribute('data-snap-id',x.id);x.removeAttribute('id');});return r;}
  window.__snapDeId=deId;
  function prune(el){
    var c=el.cloneNode(true);
    c.querySelectorAll('.tr-vid').forEach(function(x){var d=document.createElement('div');d.className='tr-vid';d.setAttribute('style','display:grid;place-items:center;color:#fff;font-weight:700');d.textContent='▶ Video esercizio';x.replaceWith(d);});c.querySelectorAll('script,iframe,video,canvas,.layO,[role="dialog"],.ptNewBtn,.ptInvBtn,.bnBack,.ghBar,.dcSnap,.ptLine,.fbBar,.fbMo,.fbK,.fbSd,.fbSo,.layBtn').forEach(function(x){x.remove();});
    c.querySelectorAll('img').forEach(function(x){x.removeAttribute('src');x.removeAttribute('srcset');});
    deId(c); /* r213: la copia non porta gli id veri */
    var h=c.innerHTML;
    if(h.length<=520000)return h;
    /* pota le liste lunghe: prima schermata basta per l'istantaneo */
    c.querySelectorAll('.caL,.fbL,.ntList,ul,table tbody').forEach(function(l){
      while(l.children.length>25)l.lastElementChild.remove();});
    h=c.innerHTML; if(h.length<=520000)return h;
    c.querySelectorAll('[style]').forEach(function(x){if(x.getAttribute('style').length>120)x.removeAttribute('style');});
    h=c.innerHTML; if(h.length<=520000)return h;
    /* r297al: qui il ciclo rileggeva tutto l'HTML (mezzo MB) a ogni elemento tolto, ogni 1,5 s: su telefono la pagina si bloccava.
       Ora si tolgono i blocchi dal fondo contando i caratteri, senza rileggere. */
    var kids=[].slice.call(c.querySelectorAll('*')),over=h.length-520000;
    for(var i=kids.length-1;i>=0&&over>0;i--){var kd=kids[i],n=kd.outerHTML.length;if(n>20000)continue;kd.remove();over-=n;}
    h=c.innerHTML; return h.length<=520000?h:null;
  }
  /* r297al: la copia si rifà solo se la sezione è cambiata dall'ultima volta */
  var saved={},ver=1;
  function touched(ms){for(var i=0;i<ms.length;i++){var v=ms[i].target.closest?ms[i].target.closest('.view'):(ms[i].target.parentElement&&ms[i].target.parentElement.closest('.view'));if(v)v.__ver=++ver;}}
  try{new MutationObserver(touched).observe(document.querySelector('main')||document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','open','style']});}catch(e){}
  function save(k){k=norm(k);if(k==='viaggi')return; /* r343vg: Viaggi si disegna subito dalla sua copia; qui finirebbero anche note interne e un viaggio aperto al posto dell'elenco */
    if(!uid||!k)return;var el=view(k);if(el&&saved[key(k)]===(el.__ver||0)&&localStorage.getItem(key(k))!=null)return;if(!el||el.querySelector('.dcSnap')||!rich(el))return;
    if(k==='idee'&&!el.querySelector('.fbL .fbC'))return; /* r196 mai snapshot Idee vuoto/contatori 0 */
    if(k==='allenamento'&&!el.querySelector('.tr-tabs,.tr-tiles,#trBody .c'))return;
    if(k==='clienti'&&!el.querySelector('.caL .caI,.caClientHead'))return;
    try{var h=prune(el);if(!h)return;
      localStorage.setItem(key(k),JSON.stringify({t:Date.now(),h:h}));saved[key(k)]=el.__ver||0;
    }catch(e){try{var ks=[];for(var i=0;i<localStorage.length;i++){var x=localStorage.key(i);if(x&&x.indexOf('dc-snap:')===0)ks.push(x);}ks.slice(0,Math.ceil(ks.length/2)).forEach(function(x){localStorage.removeItem(x);});}catch(e2){}}
  }
  function rawSnap(k){
    try{var raw=uid?localStorage.getItem(key(k)):null;
      if(!raw){for(var i=0;i<localStorage.length;i++){var kk=localStorage.key(i);
        if(kk&&kk.indexOf('dc-snap:')===0&&kk.slice(-k.length-1)===':'+k){raw=localStorage.getItem(kk);break;}}}
      var o=JSON.parse(raw||'null');return o&&o.h?o.h:null;}catch(e){return null;}
  }
  function trueEl(el){if(!el)return null;var c=el.cloneNode(true);c.querySelectorAll('.dcSnap,.layBtn').forEach(function(x){x.remove();});
    /* r200: la riga in alto (pagetop) può contenere le schede vere della pagina (es. .tr-tabs di Allenamento):
       toglierla faceva restare per sempre la copia salvata sopra la pagina vera. Si toglie solo se è vuota di contenuto. */
    c.querySelectorAll('.ptLine').forEach(function(x){if(!x.querySelector('.tr-tabs,[role="tablist"],.caSeg,select,input,.pcBar'))x.remove();});return c;}
  /* r358: forma dell'ultima visita (classi del corpo e iniziali), usata da index.html alla riapertura */
  function shell(){try{var D=window.DC,b=document.body;if(!uid||!D||!D.prof||window.top!==window||b.classList.contains('dcBoot')||(D.prof.role==='client'&&!b.classList.contains('oggiVero')))return; /* il cliente prende la sua forma quando simple.js è partito */
    var a=document.querySelector('#mobTop .mtAv'),v=JSON.stringify({uid:uid,c:['mobPro','mobCli','oggiVero','vsOn','vsOrd'].filter(function(c){return b.classList.contains(c)}),ini:a&&a.dataset.ini||''});
    if(localStorage.getItem('dc-shell')!==v)localStorage.setItem('dc-shell',v);}catch(e){}}
  function hasTrue(el){if(document.body.classList.contains('dcBoot'))return false; /* r358: prima dell'accesso in pagina c'è solo la versione dimostrativa */var c=trueEl(el);if(!c||bad(c))return false;
    if(c.querySelector('.fbL .fbC,.fbL .fbC2,.xl .xi,.tr-tabs,.tr-list,.caL .caI,.ntList .ntRow,table tr td'))return true;
    return rich(c);}
  function restore(k){k=norm(k);
    var el=view(k);if(el&&hasTrue(el))return false;
    var h=rawSnap(k);if(!h)return false;
    if(!el){el=document.createElement('section');el.className='view on';el.id='v-'+k;document.querySelector('main').appendChild(el);}
    if(el.querySelector('.dcSnap')){deId(el.querySelector('.dcSnap'));el.querySelector('.dcSnap').style.pointerEvents='none';el.setAttribute('data-snap','1');el.classList.add('on');return true;}
    var ov=document.createElement('div');ov.className='dcSnap';ov.setAttribute('aria-hidden','true');ov.style.pointerEvents='none';ov.innerHTML=h;deId(ov);ov.querySelectorAll('.ptLine,.fbBar,.fbMo,.fbK,.fbSd,.fbSo,.layBtn').forEach(function(x){x.remove();}); /* r201 snapshot vecchi: controlli clonati morti/duplicati rimossi, overlay non blocca le schede vive */if(k==='oggi')el.append(ov);else el.prepend(ov); /* r358: in Oggi la copia sta dopo la pagina vera (nascosta): i moduli che cercano .hero o p.sub trovano quelli veri, non quelli della copia */
    el.setAttribute('data-snap','1');el.classList.add('on');return true;
  }
  function enter(k){k=norm(k);
    restore(k);
    /* guardia: se il modulo ridisegna Carico/vuoto sopra lo snapshot, rimettilo;
       si ferma appena arriva contenuto vero (che poi viene salvato) */
    var t0=performance.now(),done=false;
    var chk=function(){if(done)return;var el=view(k);
      if(norm((location.hash||'').slice(1))!==k){done=true;return;}
      if(el&&hasTrue(el)){done=true;var ov=el.querySelector('.dcSnap');if(ov)ov.remove();el.removeAttribute('data-snap');save(k);
        if(window.PERF){PERF.content=PERF.content||[];PERF.content.push({route:k,ms:Math.round(performance.now()-t0),snap:false});if(PERF.content.length>80)PERF.content.shift();}
        return;}
      if(el&&bad(el))restore(k);
      if(performance.now()-t0<20000)setTimeout(chk,150);else{var ov2=el&&el.querySelector('.dcSnap');if(ov2)ov2.remove();if(el)el.removeAttribute('data-snap');}};
    chk();
  }
  enter((location.hash||'#oggi').slice(1));
  addEventListener('dc-auth',function(){var D=window.DC;uid=D&&D.me?D.me.id:null;
    if(uid)enter((location.hash||'#oggi').slice(1));else document.querySelectorAll('.dcSnap').forEach(function(x){var v=x.closest('.view');x.remove();if(v)v.removeAttribute('data-snap');});});
  addEventListener('hashchange',function(){save(lastHash);lastHash=(location.hash||'#oggi').slice(1);enter(lastHash);});
  document.addEventListener('pointerdown',function(){document.querySelectorAll('.dcSnap').forEach(function(x){var v=x.closest('.view');if(v&&hasTrue(v)){x.remove();v.removeAttribute('data-snap');}});},true); /* r210 tap non cancella elenco prima dati veri */
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="#"]');if(a)save(lastHash);},true);
  setInterval(function(){if(!document.hidden)shell();if(!document.hidden)save((location.hash||'#oggi').slice(1));},1500);
  document.addEventListener('visibilitychange',function(){if(document.hidden)save(lastHash);});addEventListener('pagehide',function(){save((location.hash||'#oggi').slice(1));});addEventListener('beforeunload',function(){save((location.hash||'#oggi').slice(1));});
  if(window.PERF)PERF.reportContent=function(){var by={};(PERF.content||[]).forEach(function(x){(by[x.route]=by[x.route]||[]).push(x.ms);});
    return Object.keys(by).map(function(r){var v=by[r].slice().sort(function(a,b){return a-b;});return{sezione:r,campioni:v.length,medianaMs:v[Math.floor(v.length/2)],maxMs:v[v.length-1]};});};
})();
