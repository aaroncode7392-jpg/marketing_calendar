const CACHE_VERSION = 'v35';
const SHELL_CACHE = `brain-game-shell-${CACHE_VERSION}`;
const DATA_CACHE = `brain-game-data-${CACHE_VERSION}`;
const ASSET_CACHE = `brain-game-assets-${CACHE_VERSION}`;
const KEEP_CACHES = new Set([SHELL_CACHE, DATA_CACHE, ASSET_CACHE]);
const MAX_ASSET_ENTRIES = 140;

const CORE_PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pwa.js',
  './theme.css',
  './parts.css', './games.css',
  './reward.css',
  './icons.js',
  './fx_sprites.js',
  './fx.js',
  './cards.js',
  './reward_art.js',
  './reward_letters.js',
  './reward3d_models.js',
  './reward3d.js',
  './reward2d.js',
  './reward.js',
  './xmas.js',
  './benchmark.js',
  './coop.js',
  './recall.js',
  './radio.js',
  './glass.js',
  './weather.js',
  './wardrobe.js',
  './puppy_model.js',
  './puppy3d.js',
  './pet3d_props.js',
  './pet3d_people.js',
  './pet3d.js',
  './pet.js',
  './video.js',
  './clean.js',
  './why.js',
  './train.js',
  './course.js',
  './monster_models.js',
  './monster3d.js',
  './direction_scene.js',
  './direction_3d.js',
  './direction_props.js',
  './direction_opposite.js',
  './direction.js',
  './context.js',
  './news.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/pet/heads_atlas.png',
  './assets/pet/puppy.bin',
  './assets/xmas/shepherd.webp', './assets/xmas/blessing.webp', './assets/xmas/baby.webp', './assets/xmas/mary.webp',
  './assets/pet/char_610708_coat.png',
  './assets/pet/char_691105_coat.png',
  './assets/login-xmas-bg.jpg',
  './assets/login-seollal-bg.jpg',
  './assets/login-spring-bg.jpg',
  './assets/login-summer-bg.jpg',
  './assets/login-autumn-bg.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.allSettled(
      CORE_PRECACHE.map(async (relPath) => {
        const url = new URL(relPath, self.registration.scope).href;
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res && res.status === 200) {
          await cache.put(url, res);
        }
      })
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('brain-game-') && !KEEP_CACHES.has(k))
        .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  for (let i = 0; i < excess; i++) {
    await cache.delete(keys[i]);
  }
}

async function matchCached(cache, request, cacheKey, fallbackUrls = []) {
  if (cacheKey) {
    const hitByKey = await cache.match(cacheKey);
    if (hitByKey) return hitByKey;
  }
  const exact = await cache.match(request);
  if (exact) return exact;
  for (const fallback of fallbackUrls) {
    const abs = new URL(fallback, self.registration.scope).href;
    const hit = await caches.match(abs);
    if (hit) return hit;
  }
  return null;
}

async function networkFirst(request, cacheName, cacheKey, fallbackUrls = []) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res && res.status === 200) {
      await cache.put(cacheKey || request, res.clone());
      return res;
    }
    if (res && res.status >= 500) {
      const cached = await matchCached(cache, request, cacheKey, fallbackUrls);
      if (cached) return cached;
    }
    return res;
  } catch (err) {
    const cached = await matchCached(cache, request, cacheKey, fallbackUrls);
    if (cached) return cached;
    throw err;
  }
}

async function staleWhileRevalidateAsset(request, url) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then(async (res) => {
      if (res && res.status === 200) {
        await cache.put(request, res.clone());
        await trimCache(ASSET_CACHE, MAX_ASSET_ENTRIES);
      }
      return res;
    })
    .catch(() => null);

  if (cached) return cached;
  const networkRes = await fetchPromise;
  if (networkRes) return networkRes;
  const shellHit = await caches.match(url.origin + url.pathname);
  return shellHit || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  // Large video/audio files should bypass SW caching so partial range playback works cleanly.
  if (/\.(mp4|webm|mov|m4a|mp3)$/i.test(url.pathname)) return;

  const isHtmlNav =
    request.mode === 'navigate' ||
    url.pathname === scopePath ||
    url.pathname.endsWith('/index.html');

  if (isHtmlNav) {
    event.respondWith(
      networkFirst(request, SHELL_CACHE, null, ['./index.html', './'])
    );
    return;
  }

  // Dynamic daily content JSON files must stay fresh when online.
  if (/\/assets\/(news-data|youtube-data|cards-data)\.json$/i.test(url.pathname)) {
    const stableKey = url.origin + url.pathname;
    event.respondWith(networkFirst(request, DATA_CACHE, stableKey));
    return;
  }

  // App code, manifest, and quiz data: network-first so updates arrive immediately while keeping offline support.
  if (/\.(js|css|webmanifest|json)$/i.test(url.pathname)) {
    event.respondWith(
      networkFirst(request, SHELL_CACHE, url.origin + url.pathname, [request.url])
    );
    return;
  }

  // Static images/SVGs (icons, pet/outfit sprites, why cards, photos).
  if (/\.(png|jpe?g|svg|webp|ico|bin)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidateAsset(request, url));
  }
});
