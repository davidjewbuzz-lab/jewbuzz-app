const CACHE = 'jewbuzz-app-magazine-2';
const shell = ['/', '/index.html', '/editorial.css?v=edition-2', '/app.js?v=edition-2', '/data.js?v=edition-2','/features.js?v=edition-2','/magazine.css?v=edition-2', '/catalog.json?v=edition-2', '/manifest.webmanifest', '/assets/wordmark.svg', '/assets/lior-portrait.webp', '/assets/jewbuzz-itw-blanc.png'];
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
