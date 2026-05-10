/* CricScore Service Worker — Cache-first app shell, network-first for Supabase */
const CACHE_NAME = 'cricscore-v1';
const SUPABASE_ORIGIN = 'supabase.co';

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
];

/* ── Install: cache app shell ────────────────────────────────── */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

/* ── Activate: clean old caches ──────────────────────────────── */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

/* ── Fetch strategy ──────────────────────────────────────────── */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Network-first for Supabase API calls
  if (url.hostname.includes(SUPABASE_ORIGIN)) {
    event.respondWith(
      fetch(event.request)
        .then(res => res)
        .catch(() => new Response(JSON.stringify({ error: 'Offline' }), {
          headers: { 'Content-Type': 'application/json' }
        }))
    );
    return;
  }

  // Cache-first for everything else (app shell, fonts, assets)
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(res => {
        // Fallback to index.html for navigation requests if server returns error
        if (event.request.mode === 'navigate' && (!res || res.status >= 400)) {
          return caches.match('/index.html');
        }
        
        // Only cache successful GET requests
        if (event.request.method !== 'GET' || !res || res.status !== 200 || res.type === 'opaque') return res;
        const clone = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        return res;
      }).catch(err => {
        console.error('Fetch failed in SW:', err);
        // Fallback to index.html for navigation requests if fetch fails
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
        return new Response('Network error', { status: 408 });
      });
    })
  );
});
