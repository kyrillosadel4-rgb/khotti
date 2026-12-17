const CACHE_PREFIX = 'khotti-cache-';
const CACHE_NAME = 'khotti-cache-v2026-12-17-help-videos-v9';
const APP_SCOPE = self.registration.scope;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './icon-monochrome-512.png',
  './calculator.html',
  './lecture-workspace.js',
  './lecture-workspace.css',
  './help-guide.js',
  './help-guide.css',
  './help-videos.json',
  './feedback.css',
  './feedback.js',
  './theme-library.css',
  './theme-library.js',
  './navigation-refresh.css',
  './navigation-refresh.js',
  './home-redesign.css',
  './app-experience.css',
  './visual-overhaul.css',
  './focus-rewards.css',
  './social-community.js',
  './social-community.css',
  './performance.css'
];

self.addEventListener('install', (event) => {
  // If any required app asset is missing, keep the previous worker active.
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin || !requestUrl.href.startsWith(APP_SCOPE)) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const appShell = await caches.match(new URL('./index.html', APP_SCOPE).href);
          if (appShell) return appShell;
        }
        return Response.error();
      })
  );
});
