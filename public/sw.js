const CACHE = 'fable-shell-v4';
const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/brand/fable-mark.svg',
  '/brand/fable-brand-symbol.svg',
  '/brand/nightverse-world.webp',
  '/games/photos/mafia.webp',
  '/games/photos/outside.webp',
  '/games/photos/who.webp',
  '/games/photos/word.webp',
  '/games/photos/charades.webp',
  '/games/photos/most-likely.webp',
  '/games/photos/word-chain.webp',
  '/games/photos/draw.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok && request.destination !== 'document') {
      const copy = response.clone();
      void caches.open(CACHE).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match('/index.html'))));
});
