const CACHE_NAME = 'kawil-offline-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/data/modules.js',
  './js/storage.js',
  './js/audio.js',
  './js/assets.js',
  './js/certificate.js',
  './js/app.js',
  './assets/images/guide.jpg',
  './assets/images/poster.jpg',
  './assets/images/map.jpg',
  './assets/images/instruction.jpg',
  './assets/images/hint.jpg',
  './assets/images/correct.jpg',
  './assets/images/retry.jpg',
  './assets/images/intro.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => cached || caches.match('./index.html'));
    })
  );
});
