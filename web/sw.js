/* Service worker: notifiche push ad app chiusa e numero sull'icona. Non mette in cache le pagine (il sito resta sempre aggiornato). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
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
