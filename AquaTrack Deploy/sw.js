// AquaTrack Service Worker — v1.0
// Caches the therapy session screen for offline use at poolside

const CACHE_NAME = 'aquatrack-v1';

// Files to cache on install
const PRECACHE = [
  '/aquatrack-app.html',
  '/aquatrack-pro.html',
  '/manifest.json',
  'https://fonts.googleapis.com/css2?family=Heebo:wght@400;700&display=swap'
];

// ── INSTALL: pre-cache core files ──────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Cache what we can; ignore failures on external resources
      return Promise.allSettled(
        PRECACHE.map(url =>
          cache.add(url).catch(() => {
            console.warn('[SW] Could not pre-cache:', url);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ── ACTIVATE: remove old caches ────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── FETCH: cache-first for app shell, network-first for API calls ──────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Let Supabase / OpenAI API calls go straight to network (no caching)
  if (url.hostname.includes('supabase.co') || url.hostname.includes('openai.com')) {
    return; // browser handles it normally
  }

  // For the app shell (HTML, fonts, assets): cache-first
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      // Not in cache — fetch and store
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const toCache = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, toCache));
        return response;
      }).catch(() => {
        // Offline fallback — return cached app.html for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('/aquatrack-app.html');
        }
      });
    })
  );
});
