const CACHE_NAME = "morse-master-cache-v3";

const urlsToCache = [
  "./",
  "./index.html",
  "./index.js",
  "./index.wasm",
  "./index.data"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(urlsToCache.map(async (url) => {
      try {
        await cache.add(url);
      } catch (error) {
        console.warn("Skipping cache entry:", url, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map((name) => {
      // Only this game's caches: other sites can share the same origin
      if (name.startsWith("morse-master-") && name !== CACHE_NAME) return caches.delete(name);
      return Promise.resolve();
    }));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  // One cache entry per file: ignoring "?v=..." stops a new copy of the game
  // piling up on every build and filling the browser's storage quota.
  const key = url.origin + url.pathname;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      // Network first, revalidating so a new upload is picked up
      const response = await fetch(event.request, { cache: "no-cache" });
      if (response.status === 200) {
        event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
      }
      return response;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      throw error;
    }
  })());
});
