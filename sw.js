const CACHE = 'jewbuzz-app-series-1';
const shell = ['/', '/index.html', '/editorial.css?v=series-1', '/app.js?v=series-1', '/data.js?v=series-1','/features.js?v=series-1','/magazine.css?v=series-1', '/playback.js?v=series-1', '/stream.css?v=series-1', '/catalog.json?v=series-1', '/manifest.webmanifest', '/assets/wordmark.svg', '/assets/lior-portrait.webp', '/assets/stage-3H74Ao0ShOg.webp','/assets/stage-hYitWhOR3ts.webp','/assets/type/dm-sans.woff2','/assets/type/BarlowCondensed-Bold.woff2'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('jewbuzz-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  if (request.mode !== 'navigate' && !shell.includes(url.pathname + url.search)) return;
  event.respondWith((async () => {
    try {
      return await fetch(request);
    } catch (error) {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request.mode === 'navigate' ? '/index.html' : request);
      if (cached) return cached;
      throw error;
    }
  })());
});
