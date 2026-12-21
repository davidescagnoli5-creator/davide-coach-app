/* Service worker: notifiche push ad app chiusa, numero sull'icona e aggiornamenti affidabili.
   Pagina e script arrivano dalla RETE (network-first, timeout breve con fallback alla cache):
   una versione nuova pubblicata raggiunge subito chi riapre l'app, la cache serve solo offline.
   Immagini, icone e font restano cache-first. Dati (Supabase) e funzioni /api non passano dalla cache. */
const BUILD = '20261221r258qck';
const CACHE = 'dc-files-' + BUILD;
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const SKIP = /^\/(api\/|cb\/|v\/|mcp(\/|$)|\.well-known\/|app-(version|build)\.json)/;
const NET_FIRST = /\.(js|css|html|json|webmanifest)$/;

function keyFor(u) { const v = u.searchParams.get('v'); return new Request(u.origin + u.pathname + (v ? '?v=' + v : '')); } // ?v=<build> distingue le copie: mai script della build precedente
async function netFirst(req, u, timeoutMs) {
  const key = keyFor(u);
  const target = req.mode === 'navigate' ? new Request(u.origin + '/', { credentials: 'same-origin' }) : req;
  const attempt = async ms => {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try {
      const res = await fetch(target, { cache: 'no-cache', signal: ac.signal });
      if (res && res.ok && res.type === 'basic') {
        const c = await caches.open(CACHE); await c.put(key, res.clone());
      }
      return res;
    } finally { clearTimeout(t); }
  };
  try {
    return await attempt(timeoutMs || 4000);
  } catch (e) {
    /* fallback SOLO dalla cache della build corrente: caches.match globale poteva restituire
       script di una build precedente (causa live r13: Statistiche coach con JS vecchio, senza zoom) */
    const c = await caches.open(CACHE);
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    return attempt(12000); // rete lenta ma presente: meglio attendere il file nuovo che servire il vecchio
  }
}
async function cacheFirst(req, u) {
  const key = keyFor(u);
  const hit = await (await caches.open(CACHE)).match(key, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok && res.type === 'basic') {
    const c = await caches.open(CACHE); await c.put(key, res.clone());
  }
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (SKIP.test(u.pathname)) return;
    const nav = req.mode === 'navigate';
    if (nav && u.pathname !== '/' && u.pathname !== '/index.html') return; // altre pagine (vetrina, trova, ricettario): sempre dalla rete
    /* AK perf: gli asset con ?v=<build> sono immutabili per build: cache-first immediato,
       la nuova build arriva col controllo versione esistente (app-version.json, mai in cache).
       Navigazione: cache subito se presente, rete in sottofondo (timeout breve). */
    /* file con ?v=<impronta>: immutabili (header immutable in vercel.json), li serve direttamente la cache del browser.
       Prima passavano da Cache Storage con ricerca ignoreSearch: 120 file in fila = 2-3 s di attesa anche sul PC (misura 15/12).
       Offline restano disponibili: la cache del browser li tiene un anno senza ricontrollarli. */
    if (!nav && u.searchParams.has('v')) return;
    if (nav) { // pagina: subito dalla cache della build attiva, copia nuova scaricata in sottofondo (prima si aspettava la rete fino a 2,5 s a ogni apertura)
      e.respondWith((async () => {
        const hit = await (await caches.open(CACHE)).match(new Request(u.origin + '/'));
        if (!hit) return netFirst(req, u, 2500);
        /* r172 traffico: copia nuova in sottofondo al massimo ogni 30 minuti (prima a ogni apertura:
           index.html intera riscaricata ogni volta). Le nuove build arrivano comunque subito col
           controllo app-build.json di swr.js, che ricarica la pagina se la versione cambia. */
        const c = await caches.open(CACHE);
        const meta = await c.match(new Request(u.origin + '/__nav_refresh__'));
        const last = meta ? Number(await meta.text()) || 0 : 0;
        if (Date.now() - last > 1800000) {
          await c.put(new Request(u.origin + '/__nav_refresh__'), new Response(String(Date.now())));
          e.waitUntil(netFirst(req, u, 15000).catch(() => {}));
        }
        return hit;
      })());
      return;
    }
    if (NET_FIRST.test(u.pathname)) { e.respondWith(netFirst(req, u, 4000)); return; }
    e.respondWith(cacheFirst(req, u));
    return;
  }
  if (CDN.test(req.url)) { // librerie e font con versione nel nome: basta la prima copia
    e.respondWith((async () => {
      const c = await caches.open(CACHE); const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res;
    })());
  }
});
self.addEventListener('install', e => { // copia subito pagina e script freschi, così anche offline l'app parte con l'ultima versione
  self.skipWaiting();
  /* Chrome 123+: i file con ?v= non svegliano nemmeno il service worker (static routing), vanno dritti alla cache del browser */
  try { if (e.addRoutes && self.URLPattern) e.waitUntil(e.addRoutes([{ condition: { urlPattern: new URLPattern({ search: 'v=*' }), requestMethod: 'GET' }, source: 'network' }]).catch(() => {})); } catch (x) {}
  e.waitUntil((async () => { try {
    const c = await caches.open(CACHE); const r = await fetch('/', { cache: 'no-cache' }); if (!r.ok) return;
    const html = await r.clone().text(); await c.put(new Request(self.location.origin + '/'), r);
    const src = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
    await Promise.all(src.map(u => {
      if (u[0] === '/' && /[?&]v=/.test(u)) return fetch(u).then(x => x.arrayBuffer()).catch(() => {}); // scalda la cache del browser: dopo un aggiornamento solo i file cambiati arrivano dalla rete
      if (u[0] === '/') { const p = u.split('?')[0]; return fetch(u, { cache: 'no-cache' }).then(x => x.ok && c.put(new Request(self.location.origin + p), x)).catch(() => {}); }
      if (CDN.test(u)) return fetch(new Request(u, { mode: 'no-cors' })).then(x => (x.ok || x.type === 'opaque') && c.put(u, x)).catch(() => {});
      return null;
    }));
  } catch (x) {} })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
  // nuova versione attiva: le pagine aperte si ricaricano una volta (swr.js decide il momento)
  (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage({ t: 'sw-updated', build: BUILD }));
})()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Meridian', body: e.data ? e.data.text() : '' }; }
  const n = Number(d.badge) || 0;
  e.waitUntil((async () => {
    try { if (n && self.navigator.setAppBadge) await self.navigator.setAppBadge(n); } catch (x) {}
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    open.forEach(c => c.postMessage({ t: 'push', d }));
    await self.registration.showNotification(d.title || 'Meridian', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, icon: '/icon-192.png', badge: '/badge-96.png',
      data: { url: d.url || '/' }, timestamp: Date.now()
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) { if (new URL(c.url).origin === self.location.origin) { await c.focus(); if (c.navigate) { try { await c.navigate(url); return; } catch (x) {} } c.postMessage({ t: 'go', url }); return; } }
    await self.clients.openWindow(url);
  })());
});
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ t: 'resub' }))));
});
