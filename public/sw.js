/**
 * public/sw.js
 * Offline-First Service Worker — precaches 100% of built app assets (3D engine,
 * all 113 deep textbook chunks, 6 physiology labs, pathology & first aid) so the
 * entire platform works seamlessly with zero internet connection.
 */
const CACHE_NAME = 'human-body-atlas-v__CACHE_VERSION__';
const FONT_CACHE = 'human-body-atlas-fonts-v1';

async function precacheAllAppAssets() {
  const cache = await caches.open(CACHE_NAME);
  let assetUrls = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
  try {
    const resp = await fetch('./offline-manifest.json', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data.assets) && data.assets.length > 0) {
        assetUrls = data.assets;
      }
    }
  } catch {
    // Fall back to core shell if manifest fetch fails
  }

  let cachedCount = 0;
  await Promise.all(
    assetUrls.map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res && res.ok) {
          await cache.put(url, res);
          cachedCount += 1;
        }
      } catch {
        // Ignore individual failures gracefully
      }
    })
  );
  return { total: assetUrls.length, cached: cachedCount };
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAllAppAssets().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key.startsWith('human-body-atlas-v') && key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return null;
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'PRECACHE_ALL') {
    event.waitUntil(
      precacheAllAppAssets().then((stats) => {
        if (event.source && event.source.postMessage) {
          event.source.postMessage({ type: 'PRECACHE_DONE', ...stats });
        }
      })
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept standalone file downloads
  if (url.pathname.includes('/downloads/')) return;

  // Cache Google Fonts opportunistically when online so offline still looks great
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // Same-origin app assets: Cache-First with network fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(async (cached) => {
        if (cached) return cached;
        try {
          const networkRes = await fetch(req);
          if (networkRes && networkRes.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(req, networkRes.clone());
          }
          return networkRes;
        } catch {
          if (req.mode === 'navigate') {
            const fallback = await caches.match('./index.html');
            if (fallback) return fallback;
          }
          return new Response('Offline — asset not cached yet.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })
    );
  }
});
