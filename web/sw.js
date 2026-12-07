/* Service worker: notifiche push ad app chiusa, numero sull'icona e apertura istantanea.
   I file dell'app (pagina, script, icone, font) arrivano dalla cache del telefono e si aggiornano in sottofondo:
   quando una versione nuova è pronta la pagina viene avvisata (swr.js ricarica al momento giusto).
   Dati (Supabase) e funzioni /api non passano mai dalla cache. */
const CACHE = 'dc-files-v1';
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const SKIP = /^\/(api\/|cb\/|app-version\.json)/;
let inflight = 0, changed = false, tmr = null;
function settle() {
  if (--inflight > 0 || !changed) return;
  clearTimeout(tmr); tmr = setTimeout(async () => { if (inflight || !changed) return; changed = false;
    (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage({ t: 'sw-updated' })); }, 400);
}
async function refresh(req, key, old) {
  inflight++;
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res && res.ok && res.type === 'basic') {
      const c = await caches.open(CACHE); await c.put(key, res.clone());
      const a = old && old.headers.get('etag'), b = res.headers.get('etag');
      if (a && b && a !== b) changed = true;
    }
    return res;
  } finally { settle(); }
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (SKIP.test(u.pathname)) return;
    const nav = req.mode === 'navigate';
    if (nav && u.pathname !== '/' && u.pathname !== '/index.html') return; // altre pagine (vetrina, trova, ricettario): sempre dalla rete
    const key = nav ? new Request(self.location.origin + '/') : req;
    e.respondWith((async () => {
      const old = await caches.match(key, { ignoreSearch: nav });
      const fresh = refresh(nav ? new Request(self.location.origin + '/', { credentials: 'same-origin' }) : req, key, old);
      if (old) { e.waitUntil(fresh.catch(() => {})); return old; }
      return fresh;
    })());
    return;
  }
  if (CDN.test(req.url)) { // librerie e font con versione nel nome: basta la prima copia
    e.respondWith((async () => {
      const c = await caches.open(CACHE); const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res;
    })());
  }
});
self.addEventListener('install', e => { // copia subito pagina e script, così già la prossima apertura è istantanea
  self.skipWaiting();
  e.waitUntil((async () => { try {
    const c = await caches.open(CACHE); const r = await fetch('/', { cache: 'no-cache' }); if (!r.ok) return;
    const html = await r.clone().text(); await c.put(new Request(self.location.origin + '/'), r);
    const src = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
    await Promise.all(src.map(u => u[0] === '/' ? fetch(u, { cache: 'no-cache' }).then(x => x.ok && c.put(u, x)).catch(() => {})
      : CDN.test(u) ? fetch(new Request(u, { mode: 'no-cors' })).then(x => (x.ok || x.type === 'opaque') && c.put(u, x)).catch(() => {}) : null));
  } catch (x) {} })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Davide Coach', body: e.data ? e.data.text() : '' }; }
  const n = Number(d.badge) || 0;
  e.waitUntil((async () => {
    try { if (n && self.navigator.setAppBadge) await self.navigator.setAppBadge(n); } catch (x) {}
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    open.forEach(c => c.postMessage({ t: 'push', d }));
    await self.registration.showNotification(d.title || 'Davide Coach', {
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
    for (const c of cs) { if (new URL(c.url).origin === self.location.origin) { await c.focus(); c.postMessage({ t: 'go', url }); return; } }
    await self.clients.openWindow(url);
  })());
});
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ t: 'resub' }))));
});
