/* ==========================================================================
   LONG DRIVE RADIO — service worker
   --------------------------------------------------------------------------
   • The UI shell (HTML/CSS/JS/icons) is cached so the app opens offline and
     feels instant.
   • Audio is NOT cached: music streams through YouTube's official player,
     which is never proxied or cached here.
   ========================================================================== */

'use strict';

const CACHE_NAME = 'long-drive-radio-light-v17';

const PRECACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './youtube-playlist.js',
  './manifest.json',
  './assets/logo.svg',
  './assets/background.jpg',
  './assets/car-mask.svg',
  './assets/qrcode.min.js',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRECACHE.map((url) => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* network-first for the app shell, cached copy as offline fallback */
async function shellStrategy(request) {
  try {
    const fresh = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

/* cache-first for static assets */
async function assetStrategy(request) {
  const cached = await caches.match(request);
  const fetchPromise = fetch(request).then((response) => {
    if (response && response.ok) {
      caches.open(CACHE_NAME).then((c) => c.put(request, response.clone()));
    }
    return response;
  }).catch(() => null);
  if (cached) return cached;
  return fetchPromise || new Response('', { status: 404 });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // never touch cross-origin requests (YouTube player, thumbnails, oEmbed)
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(shellStrategy(request));
    return;
  }
  event.respondWith(assetStrategy(request));
});
