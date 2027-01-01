// Önce internetten en yeni sürüm; internet yoksa son açılan sürüm.
const DEPO = 'okey-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const depo = await caches.open(DEPO), anahtar = u.origin + u.pathname;
    try {
      const y = await fetch(e.request.url, { cache: 'no-cache' });
      if (y.ok) await depo.put(anahtar, y.clone());
      return y;
    } catch (hata) {
      return (await depo.match(anahtar)) || Promise.reject(hata);
    }
  })());
});
