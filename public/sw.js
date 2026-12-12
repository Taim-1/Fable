const CACHE = 'fable-shell-v2';
const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/brand/fable-mark.svg',
  '/brand/fable-brand-symbol.svg',
  '/brand/nightverse-world.jpg',
  '/games/photos/mafia.jpg',
  '/games/photos/outside.jpg',
  '/games/photos/who.jpg',
  '/games/photos/word.jpg',
  '/games/photos/charades.jpg',
  '/games/photos/most-likely.jpg',
  '/games/photos/word-chain.jpg',
  '/games/photos/draw.jpg'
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
