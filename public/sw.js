/*
 * Gekkabijin — service worker (Stage F, WO-03).
 *
 * Strategy: a versioned app-shell cache. During install the worker precaches
 * the shell document, the manifest, the icons and every file of the production
 * build. Navigations are answered from the cached shell; other same-origin
 * static requests are answered from the cache first. Only those static
 * application files are ever stored here — personal journal records stay in
 * IndexedDB and never enter Cache Storage. Requests to other origins are
 * never intercepted.
 *
 * Update lifecycle: a new worker installs and waits. It does not activate on
 * its own; the page tells it when the user accepts the update
 * (`SKIP_WAITING`). Activation keeps only the current cache and claims the
 * page. No user data is touched by an update.
 *
 * `BUILD_VERSION` and `BUILD_ASSETS` are replaced at build time by the
 * Vite plugin in vite.config.ts. In development the placeholders below stay
 * as they are and the worker is not registered.
 */

const BUILD_VERSION = '__BUILD_VERSION__';
const BUILD_ASSETS = /* __BUILD_ASSETS__ */ [];

const CACHE_PREFIX = 'gekkabijin-shell-';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_VERSION}`;

const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/gekkabijin.svg',
  '/icons/gekkabijin-192.png',
  '/icons/gekkabijin-512.png',
  '/icons/gekkabijin-maskable-512.png',
];

const PRECACHE_URLS = Array.from(new Set([...SHELL_URLS, ...BUILD_ASSETS]));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const MATCH_OPTIONS = { ignoreVary: true };

  if (request.mode === 'navigate') {
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.match('/index.html', MATCH_OPTIONS))
        .then((cached) => cached || fetch(request)),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, MATCH_OPTIONS);
      if (cached) return cached;
      return fetch(request);
    }),
  );
});
